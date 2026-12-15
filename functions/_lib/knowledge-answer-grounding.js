import {publicKnowledgeQuestionTerms} from './public-knowledge-api.js';
import {safeSources,safeGroundingBundle,customerSourceLabel,customerText,NO_SUPPORT_COPY} from './knowledge-source-eligibility.js';
import {resolveSelectedArticle} from '../contextual-ask/contextual-ask-runtime.js';
import { handleKnowledgeAccessRequest } from './knowledge-access-api.js';
import { queryTerms } from '../knowledge-runtime/manuscript-source-runtime.js';
import {matchApprovedTerminology,bindTerminologyToEvidence} from '../knowledge-runtime/approved-terminology-context.js';
import {normalizeAtlasRetrievalScope,retrieveAtlasScope} from './atlas-retrieval-scope.js';
import {atlasUrlFromState} from '../../assets/js/pages/civilization-atlas/atlas-url-state.js';
import {normalizeFormationScope,retrieveFormationScope} from './formation-retrieval-scope.js';
import {classifyStructuredIntent,structuredIntentRelevant} from './structured-ask-policy.js';
import { applyPtrcQualityToCoverage, evaluatePtrcKnowledgeQuality, filterPtrcSourcesByPolicy } from './ptrc-knowledge-quality.js';

const SUPPORTED_LOCALES = new Set(['zh-Hans', 'en']);
const MAX_QUERY_LENGTH = 500;
const DEFAULT_SOURCE_MODE = 'hybrid';
const DEFAULT_RETRIEVAL_MODE = 'auto';
const MAX_NODE_MATCHES = 8;
const MAX_RELATIONSHIPS = 8;
const MAX_MECHANISM_FACETS = 12;

const canonicalText = value => String(value ?? '').normalize('NFKC').trim().replace(/\s+/g, ' ');
const searchText = value => canonicalText(value).toLocaleLowerCase();
const unique = values => [...new Set(values.filter(Boolean))];

const RELEVANCE_STOP_LATIN = new Set(['what','why','how','who','when','where','which','is','are','was','were','be','been','being','do','does','did','can','could','would','should','the','a','an','my','me','i','we','our','you','your','it','this','that','these','those','so','very','please','explain','tell','about']);
const RELEVANCE_STOP_CJK = new Set(['为什','什么','为何','怎么','怎样','如何','是否','是不是','这个','那个','这些','那些','我的','我们','自己','可以','能够','需要','没有','那么','一下','请问','告诉','解释']);
function relevanceTerms(tokens = []) {
  return unique(tokens.map(searchText).filter(term => {
    if (!term) return false;
    if (/^[a-z0-9-]+$/i.test(term)) return term.length >= 3 && !RELEVANCE_STOP_LATIN.has(term);
    return term.length >= 2 && !RELEVANCE_STOP_CJK.has(term);
  }));
}
export function evaluateKapQuestionSourceRelevance(bundle = {}) {
  const sources = Array.isArray(bundle?.sources) ? bundle.sources : [];
  const publicOnly=sources.length>0&&sources.every(s=>s.sourceType==='PUBLISHED_CANONICAL_ARTICLE'&&s.bookId!=='BOOK-7');
  const terms = publicOnly?publicKnowledgeQuestionTerms(bundle?.question?.text||''):relevanceTerms(bundle?.normalization?.tokens || []);
  if (!sources.length) return Object.freeze({state:'NO_SOURCES',established:false,informativeTerms:terms,matchedTerms:[]});
  if (!terms.length) return Object.freeze({state:'NOT_ENOUGH_QUERY_TERMS_TO_GATE',established:false,informativeTerms:[],matchedTerms:[],matchRatio:0});
  const corpus = sources.map(source => searchText((source?.text || '')+(source.sourceScopeAdmissionDigest?' '+(source.sourceConceptAliases||[]).join(' '):''))).join('\n');
  const corpusTerms=publicOnly?new Set(publicKnowledgeQuestionTerms(corpus)):null;
  const matched = terms.filter(term => publicOnly?corpusTerms.has(term):corpus.includes(term));
  const scoped = sources.some(source=>source?.scopeMatch===true);
  // Two independent lexical anchors are required outside an explicit retrieval scope.
  // CJK tokenization emits overlapping bigrams, so percentage thresholds otherwise
  // reject a directly relevant sentence simply because the question is longer.
  const required = terms.length === 1 ? 1 : 2;
  const established = scoped ? matched.length >= 1 : matched.length >= required;
  return Object.freeze({state:established?'QUESTION_SOURCE_RELEVANCE_ESTABLISHED':'QUESTION_SOURCE_RELEVANCE_NOT_ESTABLISHED',established,informativeTerms:terms,matchedTerms:matched,matchRatio:Number((matched.length/terms.length).toFixed(3)),requiredMatches:scoped?1:required,structuredScopeMatch:scoped});
}

function compactObject(value = {}, allowed = []) {
  const output = {};
  for (const key of allowed) {
    const current = value?.[key];
    if (current !== undefined && current !== null && current !== '') output[key] = current;
  }
  return output;
}

function stableHash(value) {
  let hash = 0x811c9dc5;
  for (const char of String(value)) {
    hash ^= char.codePointAt(0);
    hash = Math.imul(hash, 0x01000193) >>> 0;
  }
  return hash.toString(16).padStart(8, '0');
}

export function createKapQuestionIntake(input = {}) {
  const rawQuestion = typeof input === 'string' ? input : input.question;
  const question = canonicalText(rawQuestion);
  const locale = typeof input === 'string' ? 'zh-Hans' : (input.locale || 'zh-Hans');
  if (!question || question.length > MAX_QUERY_LENGTH) throw new Error('KAP_QUESTION_INVALID');
  if (!SUPPORTED_LOCALES.has(locale)) throw new Error('KAP_LOCALE_UNSUPPORTED');
  const surfaceContext = compactObject(typeof input === 'string' ? {} : input.surfaceContext, [
    'surfaceType', 'articleSlug', 'bookCode', 'nodeCode'
  ]);
  const sessionRef = canonicalText(typeof input === 'string' ? '' : input.sessionRef).slice(0, 128) || null;
  const requestContract = typeof input === 'string' ? null : (input.requestContract || null);
  const retrievalScope = normalizeAtlasRetrievalScope(requestContract?.retrievalScope?.atlasScope || (typeof input === 'string' ? null : input.retrievalScope)) || normalizeFormationScope(requestContract?.retrievalScope?.structuredScope);
  return {
    schemaVersion: 'PHI-OS-KAP-QUESTION-INTAKE-v1.0.0',
    capability: 'ASK_PHIOS',
    question: {
      originalText: String(rawQuestion ?? ''),
      canonicalText: question
    },
    locale,
    sessionRef,
    surfaceContext,
    ...(retrievalScope?{retrievalScope}:{}),
    ...(requestContract?{requestContract}:{}),
    governance: {
      createsCanonicalKnowledge: false,
      createsPublication: false,
      createsRealityReading: false,
      createsPersistentCase: false,
      requiresBirthInput: false,
      requiresMethodExecution: false
    }
  };
}

function questionTypeFor(text, locale) {
  const v = searchText(text);
  if (locale === 'zh-Hans') {
    if (/为什么|为何/.test(v)) return 'CAUSAL';
    if (/如何|怎么|怎样/.test(v)) return 'HOW';
    if (/什么是|何谓|是什么意思/.test(v)) return 'DEFINITION';
    if (/区别|差异|比较|不同/.test(v)) return 'COMPARISON';
  } else {
    if (/\bwhy\b/.test(v)) return 'CAUSAL';
    if (/\bhow\b/.test(v)) return 'HOW';
    if (/\bwhat is\b|\bwhat does\b.*\bmean\b/.test(v)) return 'DEFINITION';
    if (/\bdifference\b|\bcompare\b|\bversus\b|\bvs\b/.test(v)) return 'COMPARISON';
  }
  return 'OTHER';
}

function subjectHintFor(text, locale) {
  const v = searchText(text);
  if (locale === 'zh-Hans') {
    if (/我|我的|我们|自己/.test(v)) return 'SELF';
    if (/团队|公司|组织|家庭|伴侣|关系/.test(v)) return 'GROUP_OR_RELATIONSHIP';
  } else {
    if (/\b(i|me|my|mine|myself)\b/.test(v)) return 'SELF';
    if (/\b(team|company|organization|family|partner|relationship)\b/.test(v)) return 'GROUP_OR_RELATIONSHIP';
  }
  return 'GENERAL';
}

function timeScopeFor(text, locale) {
  const v = searchText(text);
  if (locale === 'zh-Hans') {
    if (/最近|近期|这几天|这段时间/.test(v)) return 'RECENT';
    if (/长期|一直|多年|这些年/.test(v)) return 'LONG_TERM';
  } else {
    if (/\brecent(ly)?\b|\blately\b|\bthese days\b/.test(v)) return 'RECENT';
    if (/\blong[- ]term\b|\bfor years\b|\balways\b/.test(v)) return 'LONG_TERM';
  }
  return 'UNSPECIFIED';
}

export function normalizeKapQuestion(intake) {
  if (!intake?.question?.canonicalText) throw new Error('KAP_INTAKE_REQUIRED');
  const text = canonicalText(intake.question.canonicalText);
  return {
    schemaVersion: 'PHI-OS-KAP-NORMALIZED-QUESTION-v1.0.0',
    capability: 'ASK_PHIOS',
    locale: intake.locale,
    originalText: intake.question.originalText,
    canonicalText: text,
    searchText: searchText(text),
    tokens: queryTerms(text),
    approvedTerminology:matchApprovedTerminology(text,intake.locale),
    hints: {
      intent: 'UNDERSTAND_KNOWLEDGE',
      questionType: questionTypeFor(text, intake.locale),
      subject: subjectHintFor(text, intake.locale),
      timeScope: timeScopeFor(text, intake.locale),
      containsPersonalContextHint: subjectHintFor(text, intake.locale) !== 'GENERAL'
    },
    authority: {
      hintsAreMeaningAuthority: false,
      hintsAreRealityEvidence: false,
      normalizationCreatesKnowledge: false,
      normalizationCreatesReading: false
    }
  };
}

export function buildKapRetrievalRequest(normalized, options = {}) {
  if (!normalized?.canonicalText) throw new Error('KAP_NORMALIZED_QUESTION_REQUIRED');
  const source = options.source || DEFAULT_SOURCE_MODE;
  const mode = options.mode || DEFAULT_RETRIEVAL_MODE;
  return {
    authority: 'KSAR_KNOWLEDGE_ACCESS',
    endpoint: '/api/knowledge-access',
    method: 'GET',
    approvedTerminology:normalized.approvedTerminology||[],
    params: {
      q: normalized.canonicalText,
      locale: normalized.locale,
      mode,
      source
    },
    governance: {
      directCanonicalRegistryScanAllowed: false,
      rawFullBookRequested: false,
      answerCompositionRequested: false,
      aiRequested: false,
      publicationRequested: false,
      realityReadingRequested: false
    }
  };
}

// Published source projections join the existing grounding pipeline. No account data
// or URL-supplied prose enters this lookup; only registered metadata and bodies do.
export async function retrievePublishedBookSources({env,bookCode,locale='zh-Hans',question=''}) {
  const empty={sources:[],articles:[],chain:[]};
  if(bookCode!=='BOOK-5'||!env?.ASSETS?.fetch)return empty;
  const read=async path=>{const r=await env.ASSETS.fetch(new Request('https://assets.local'+path));if(!r.ok)throw Error('BOOK_SOURCE_UNAVAILABLE');return r.json();};
  const manifest=await read('/content/knowledge/public/successors/book5-publication-v1/visual-article-release.json');
  const rows=manifest.records.filter(r=>r.locale===locale&&r.status==='published');
  const text=searchText(question);
  const years=new Set(text.match(/\b\d{3,4}\b/g)||text.match(/\d{3,4}/g)||[]);
  const explicitSnapshots=manifest.atlasDiscovery.filter(r=>r.locale===locale&&/^WS-\d+$/.test(r.slug)&&years.has(r.slug.slice(3)));
  const terms=unique([...(text.match(/[a-z0-9]{3,}/g)||[]),...(text.match(/[\u3400-\u9fff]+/g)||[]).flatMap(run=>Array.from({length:Math.max(0,run.length-1)},(_,i)=>run.slice(i,i+2)))]).filter(t=>!['为什么','为什','什么','文明','不能','不是','没有','以后','之后','简单','理解','同一','不同','所有','一种','形成','怎么','如何','为何','可以','世界','一个','后来','the','why','how','and','does','did','was','were'].includes(t));
  const weights=new Map(terms.map(t=>[t,Math.log(1+rows.length/(1+rows.filter(r=>searchText(r.searchText).includes(t)).length))]));
  const rank=(value)=>terms.reduce((sum,t)=>sum+(searchText(value).includes(t)?weights.get(t):0),0);
  const ranked=rows.map(r=>({...r,score:rank(r.title)*3+rank(r.searchText)+(r.searchAliases||[]).filter(alias=>text.includes(searchText(alias))).reduce((n,alias)=>n+alias.length*2,0)})).filter(r=>r.score>0&&(!explicitSnapshots.length||r.connections.relatedAtlasEntries.some(link=>explicitSnapshots.some(s=>link.href.includes('snapshot='+s.slug))))).sort((a,b)=>b.score-a.score).slice(0,3);
  if(!ranked.length)return empty;
  while(ranked.length>1&&ranked.at(-1).score<ranked[0].score*.55)ranked.pop();
  const anchors=terms.filter(t=>searchText(ranked[0].title).includes(t)&&rows.filter(r=>searchText(r.searchText).includes(t)).length<=2);
  const onTopic=value=>!anchors.length||anchors.some(t=>searchText(value).includes(t));
  const articles=await Promise.all(ranked.map(r=>resolveSelectedArticle(env,r.slug,locale)));
  const valid=articles.filter(Boolean),sources=valid.flatMap((a,i)=>{const relevant=a.sources.filter(s=>onTopic(s.text));return i===0&&!relevant.length?a.sources:relevant;});
  sources.sort((a,b)=>rank(b.text)-rank(a.text));
  for(const article of valid.slice(0,2)){
    if(!article.sourceReading?.path?.startsWith('/content/knowledge/public/successors/book5-publication-v1/source-readings/'))continue;
    const source=await read(article.sourceReading.path);
    const paragraphs=source.pages.flatMap(p=>p.paragraphs.flatMap(text=>(text.match(/[^。！？.!?]+[。！？.!?]?/gu)||[]).filter(text=>text.trim().length>20&&onTopic(text)).map(text=>({text,page:p.page}))));
    paragraphs.sort((a,b)=>rank(b.text)-rank(a.text));
    for(const [i,p] of paragraphs.slice(0,2).entries())sources.push({sourceId:`MANUSCRIPT:${article.slug}:${p.page}:${i}`,sourceType:'COMPLETED_MANUSCRIPT',authorityClass:'COMPLETED_MANUSCRIPT',bookCode:'BOOK-5',partCode:'PART-12',nodeCode:article.nodeCode,title:article.title,locale:'zh-Hans',text:p.text.slice(0,2500),href:article.href+'#article-body',scopeMatch:true,selected:true,sourcePdfSha256:source.sourcePdfSha256});
  }
  const links=[...new Map([...explicitSnapshots.map(r=>({href:r.href,label:r.title})),...valid.flatMap(a=>a.atlasLinks)].map(link=>[link.href,link])).values()].slice(0,6);
  for(const link of links){
    const u=new URL(link.href,'https://assets.local');
    const scope={bookCode:'BOOK-5',partCode:'PART-12',activeLayer:u.searchParams.get('atlas'),primaryCaseId:u.searchParams.get('case'),snapshotId:u.searchParams.get('snapshot'),transitionWindowId:u.searchParams.get('tw'),lossTypeId:u.searchParams.get('lossType'),comparisonFamilyId:u.searchParams.get('family'),trajectoryIds:(u.searchParams.get('trajectories')||'').split(',').filter(Boolean)};
    const related=await retrieveAtlasScope({env,scope,locale,question});
    const deep=atlasUrlFromState('/books/reality-differentiation/',scope);
    sources.push(...related.sources.map(s=>{
      const explicit=explicitSnapshots.find(r=>r.slug===s.atlasEntityId);
      return {...s,...(explicit?{text:explicit.title+'：'+explicit.summary,explicitQuestionEntity:true}:{}),href:deep.pathname+deep.search+deep.hash,title:link.label};
    }));
  }
  const ordered=sources.map((s,i)=>({...s,selected:true,selectedRelevanceRank:i,retrievalTier:s.explicitQuestionEntity?0:s.sourceType==='PUBLISHED_CANONICAL_ARTICLE'?(explicitSnapshots.length||s.articleSlug!==ranked[0].slug?1:0):s.sourceType==='COMPLETED_MANUSCRIPT'?1:2})).sort((a,b)=>a.retrievalTier-b.retrievalTier);
  return {sources:ordered,articles:ranked.map(r=>({nodeCode:r.nodeCode,slug:r.slug,title:r.title,href:r.href,score:r.score,bookCode:'BOOK-5'})),chain:[...(explicitSnapshots.length?[{stage:'EXPLICIT_SNAPSHOT',status:'QUESTION_IDENTIFIED',count:explicitSnapshots.length}]:[]),{stage:'BOOK_ARTICLE',status:'MATCHED',count:valid.length},{stage:'FINAL_MANUSCRIPT',status:'SOURCE_GROUNDED'},{stage:'RELATED_ATLAS',status:links.length?'RELATED_ENTITIES':'NO_EXPLICIT_RELATION'},{stage:'BROADER_KNOWLEDGE',status:'FALLBACK'}]};
}

export async function retrieveKapKnowledge({ request, env = {}, normalized, options = {} }) {
  const retrievalRequest = buildKapRetrievalRequest(normalized, options);
  const baseUrl = request?.url || 'https://kap.local/';
  const url = new URL('/api/knowledge-access', baseUrl);
  url.search = new URLSearchParams(retrievalRequest.params).toString();
  if (/^BOOK-[1-7]$/.test(options.selectedBook || '')) url.searchParams.set('bookCode', options.selectedBook);
  if (['BOOK-1','BOOK-2','BOOK-3','BOOK-4','BOOK-5','BOOK-6','BOOK-7'].includes(options.selectedBook) && !options.selectedArticle) url.searchParams.set('source','manuscript');
  const response = await handleKnowledgeAccessRequest(new Request(url, { method: 'GET' }), env, {retrievalScope:options.retrievalScope});
  const payload = await response.json();
  if(options.selectedArticle){
    const selected=await resolveSelectedArticle(env,options.selectedArticle,normalized.locale);
    if(!selected)throw Object.assign(new Error('SELECTED_SOURCE_UNAVAILABLE'),{status:422});
    const terms=relevanceTerms(normalized.tokens);
    const fragments=selected.sources.flatMap(source=>(source.text.match(/[^。！？.!?]+[。！？.!?]?/gu)||[]).filter(text=>text.trim().length>15).map((text,i)=>({...source,text:text.trim(),sourceId:source.sourceId+':S'+i,fragmentCode:source.fragmentCode+'-S'+i})));
    const rank=s=>terms.filter(term=>searchText(s.text).includes(term)).length;
    fragments.sort((a,b)=>rank(b)-rank(a));
    payload.answerGrounding={sources:fragments.map((s,i)=>({...s,selectedRelevanceRank:i}))};
    // A general corpus miss cannot veto separately revalidated published article bytes.
    // This is still candidate evidence: the existing question relevance/coverage gate below decides support.
    payload.answerAssessment={state:'SELECTED_ARTICLE_REQUIRES_QUESTION_SUPPORT',retrievalDoesNotProveAnswer:true,sourceVersion:selected.sourceVersion};
    payload.published={...(payload.published||{}),results:(payload.published?.results||[]).filter(r=>r.slug===selected.slug)};
    payload.manuscript={status:'not_requested',records:[],errors:[]};
  }
  // Explicit book context requests the admitted manuscript. An empty locale or
  // scope must not silently fall through to another publication consumer.
  // Published articles remain available through their actual article context.
  if (options.selectedBook === 'BOOK-5' && options.allowPublishedBookFallback === true && !options.selectedArticle && options.retrievalScope?.scopeType !== 'CIVILIZATION_ATLAS' && !(payload.manuscript?.records?.length)) {
    const selected = await retrievePublishedBookSources({env,bookCode:'BOOK-5',locale:normalized.locale,question:normalized.originalQuestion||normalized.searchText});
    if (selected.sources.length) {
      payload.answerGrounding={...(payload.answerGrounding||{}),sources:[...selected.sources,...(payload.answerGrounding?.sources||[])]};
      payload.published={...(payload.published||{}),results:[...selected.articles,...(payload.published?.results||[])]};
      payload.retrievalChain=[...selected.chain,...(payload.retrievalChain||[])];
    }
  }
  const formation = await retrieveFormationScope({env,scope:options.retrievalScope,locale:normalized.locale});
  if(options.retrievalScope?.scopeType==='STRUCTURED_KNOWLEDGE'){
    const intent=classifyStructuredIntent(normalized.searchText||normalized.originalQuestion||normalized.question);
    formation.sources=formation.sources.filter(s=>structuredIntentRelevant(intent,{...s,structuredTags:s.structuredTags||s.text}));
    payload.answerGrounding={...(payload.answerGrounding||{}),sources:(payload.answerGrounding?.sources||[]).filter(s=>formation.sources.length&&formation.nodeCodes.includes(s.nodeCode))};
  }
  if(formation.sources.length){
    const existing=payload.answerGrounding?.sources||[];
    const scoped=existing.filter(s=>formation.nodeCodes.includes(s.nodeCode));
    const broader=existing.filter(s=>!formation.nodeCodes.includes(s.nodeCode));
    payload.answerGrounding={...(payload.answerGrounding||{}),sources:[...formation.sources,...scoped,...broader]};
    payload.retrievalChain=[...formation.chain,...(payload.retrievalChain||[])];
  }
  if (!response.ok || !payload?.ok) {
    return {
      ok: false,
      status: response.status,
      error: payload?.error || { code: 'KAP_KNOWLEDGE_RETRIEVAL_FAILED' },
      retrievalRequest,
      upstreamGroundedAnswerConsumed: false
    };
  }
  return {
    ok: true,
    status: response.status,
    authority: 'KSAR_KNOWLEDGE_ACCESS',
    retrievalRequest,
    query: payload.query,
    coverage: payload.coverage,
    published: payload.published ? {
      coverage: payload.published.coverage,
      results: payload.published.results || [],
      projection: payload.published.projection,
      readingPath: payload.published.readingPath,
      indexDigest: payload.published.indexDigest
    } : null,
    manuscript: payload.manuscript || { status: 'not_requested', records: [], errors: [] },
    groundingSources: payload.answerGrounding?.sources || [],
    retrievalScope: payload.retrievalScope || null,
    retrievalChain: payload.retrievalChain || [],
    authorityBoundary: payload.authorityBoundary || {},
    upstreamGroundedAnswerPresent: Boolean(payload.groundedAnswer),
    groundedAnswer: payload.groundedAnswer || null,
    answerAssessment: payload.answerAssessment || null,
    upstreamGroundedAnswerConsumed: false,
    governance: {
      rawFullBookAvailable: payload.manuscript?.exposure?.rawFullBookAvailable === true,
      rawSectionBodyAvailable: payload.manuscript?.exposure?.rawSectionBodyAvailable === true,
      answerComposedByKapPhase2: false,
      canonicalAuthorityCreated: false
    }
  };
}

export function deriveKapNodeMatches(retrieval) {
  if (!retrieval?.ok) return {
    primaryNodes: [], supportingNodes: [], matchedNodeCodes: [], pendingManuscriptSections: [], canonicalAuthorityCreated: false
  };
  const byCode = new Map();
  const pendingManuscriptSections = [];
  for (const [index, result] of (retrieval.published?.results || []).entries()) {
    const record = byCode.get(result.nodeCode) || {
      nodeCode: result.nodeCode,
      title: result.title || null,
      score: Number(result.score || 0),
      sources: [],
      published: true,
      approvedManuscriptBinding: false,
      relationshipExpansionEligible: true
    };
    record.score = Math.max(record.score, Number(result.score || 0));
    record.sources.push({ sourceType: 'PUBLISHED_RETRIEVAL', rank: index + 1, href: result.href || null });
    byCode.set(result.nodeCode, record);
  }
  for (const record of retrieval.manuscript?.records || []) {
    const binding = record.canonicalBinding || { status: 'PENDING', nodeCodes: [] };
    if (binding.status !== 'APPROVED' || !Array.isArray(binding.nodeCodes) || !binding.nodeCodes.length) {
      pendingManuscriptSections.push({ sectionCode: record.sectionCode, canonicalBindingStatus: binding.status || 'PENDING' });
      continue;
    }
    for (const nodeCode of binding.nodeCodes) {
      const node = byCode.get(nodeCode) || {
        nodeCode,
        title: null,
        score: Number(record.score || 0),
        sources: [],
        published: false,
        approvedManuscriptBinding: true,
        relationshipExpansionEligible: false
      };
      node.score = Math.max(node.score, Number(record.score || 0));
      node.approvedManuscriptBinding = true;
      node.sources.push({ sourceType: 'APPROVED_MANUSCRIPT_BINDING', sectionCode: record.sectionCode, mappingCodes: binding.mappingCodes || [] });
      byCode.set(nodeCode, node);
    }
  }
  const ranked = [...byCode.values()]
    .sort((a, b) => b.score - a.score || Number(b.published) - Number(a.published) || a.nodeCode.localeCompare(b.nodeCode))
    .slice(0, MAX_NODE_MATCHES);
  return {
    primaryNodes: ranked.length ? [{ ...ranked[0], matchRole: 'PRIMARY' }] : [],
    supportingNodes: ranked.slice(1).map(node => ({ ...node, matchRole: 'SUPPORTING' })),
    matchedNodeCodes: ranked.map(node => node.nodeCode),
    pendingManuscriptSections,
    canonicalAuthorityCreated: false,
    automaticSemanticBindingUsed: false
  };
}

export function expandKapRelationships({ nodeMatches, relationshipRecords = [], mechanismExpansions = [], locale, limits = {} }) {
  const maxRelationships = Math.min(Number(limits.maximumRelationships || MAX_RELATIONSHIPS), MAX_RELATIONSHIPS);
  const maxFacets = Math.min(Number(limits.maximumMechanismFacets || MAX_MECHANISM_FACETS), MAX_MECHANISM_FACETS);
  const eligibleSourceNodes = new Set([
    ...(nodeMatches?.primaryNodes || []),
    ...(nodeMatches?.supportingNodes || [])
  ].filter(node => node.relationshipExpansionEligible && node.published).map(node => node.nodeCode));
  const selectedRelationships = relationshipRecords
    .filter(row => row.locale === locale && eligibleSourceNodes.has(row.sourceNodeCode))
    .slice(0, maxRelationships);
  const relatedPublishedNodes = unique(selectedRelationships.filter(row => row.targetPublished).map(row => row.targetNodeCode));
  const blockedContinuations = selectedRelationships.filter(row => !row.targetPublished).map(row => ({
    relationshipCode: row.relationshipCode,
    sourceNodeCode: row.sourceNodeCode,
    targetNodeCode: row.targetNodeCode,
    type: row.type,
    reason: 'TARGET_NOT_PUBLISHED_IN_REQUESTED_LOCALE',
    groundingEligible: false
  }));
  const mechanismFacets = [];
  for (const expansion of mechanismExpansions) {
    if (expansion.locale !== locale || !eligibleSourceNodes.has(expansion.nodeCode)) continue;
    if (expansion.providerUsed || expansion.unsupportedInferenceAllowed) continue;
    for (const facet of expansion.mechanismFacets || []) {
      mechanismFacets.push({
        nodeCode: expansion.nodeCode,
        facetCode: facet.facetCode,
        facetKind: facet.facetKind,
        evidenceMode: facet.evidenceMode,
        evidenceFragmentCodes: facet.evidenceFragmentCodes || [],
        groundingEligible: true
      });
      if (mechanismFacets.length >= maxFacets) break;
    }
    if (mechanismFacets.length >= maxFacets) break;
  }
  return {
    depth: 1,
    authority: 'PUBLISHED_GRAPH_ONLY_WITH_CONTROLLED_EVIDENCE_BACKED_MECHANISM_FACETS',
    relatedPublishedNodes,
    relationships: selectedRelationships.filter(row => row.targetPublished).map(row => ({ ...row, groundingEligible: true })),
    blockedContinuations,
    mechanismFacets,
    providerUsed: false,
    unsupportedInferenceUsed: false,
    unpublishedTargetContentInjected: false,
    transitiveExpansionUsed: false
  };
}

async function readAssetJson(env, path) {
  if (!env?.ASSETS?.fetch) return null;
  const response = await env.ASSETS.fetch(new Request(`https://assets.local/${path}`));
  if (!response.ok) return null;
  return response.json();
}

export async function loadKapRelationshipAuthority(env = {}) {
  const [relationships, expansions] = await Promise.all([
    readAssetJson(env, 'content/knowledge/public/retrieval/relationships.json'),
    readAssetJson(env, 'content/knowledge/intelligence/expansion/relationship-mechanism-expansion.json')
  ]);
  return {
    relationshipRecords: relationships?.records || [],
    mechanismExpansions: expansions?.records || [],
    relationshipProjectionDigest: relationships?.digest || null,
    mechanismExpansionDigest: expansions?.digest || null
  };
}

function groundingSourceId(source) {
  if (source.sourceId) return source.sourceId;
  if (source.sourceType === 'PUBLISHED_CANONICAL_ARTICLE') return `PUBLISHED:${source.nodeCode}:${source.fragmentCode}`;
  return `MANUSCRIPT:${source.sectionCode}`;
}

export function buildKnowledgeGroundingBundle(options = {}) {
  let {intake,normalized,retrieval,nodeMatches,expansion}=options&&typeof options==='object'?options:{};
  intake=intake&&typeof intake==='object'?intake:{};
  normalized=normalized&&typeof normalized==='object'?normalized:{locale:'en',canonicalText:'',tokens:[],hints:{}};
  const candidates = (Array.isArray(retrieval?.groundingSources) ? retrieval.groundingSources : []).map(source => ({
    ...source, sourceId: groundingSourceId(source || {})
  }));
  const sourceOrder = new Map(candidates.map((source, index) => [source.sourceId, index]));
  const rawSources = safeSources(candidates).sort((a, b) => sourceOrder.get(a.sourceId) - sourceOrder.get(b.sourceId));
  const sources = filterPtrcSourcesByPolicy(rawSources, intake?.requestContract || null).filter(source => !(intake?.retrievalScope?.scopeType === 'CIVILIZATION_ATLAS' && source?.sourceType === 'COMPLETED_MANUSCRIPT' && source?.bookCode === 'BOOK-5'));
  const unknowns = [];
  if (intake?.retrievalScope?.bookCode === 'BOOK-5'&&!sources.some(s=>s.bookCode==='BOOK-5'&&s.sourceType==='COMPLETED_MANUSCRIPT')) {
    unknowns.push({ code: 'BOOK_V_MANUSCRIPT_SOURCE_UNAVAILABLE' });
    unknowns.push({ code: 'BOOK_V_PRODUCTION_ARTICLE_BODY_UNAVAILABLE' });
  }
  for (const item of nodeMatches?.pendingManuscriptSections || []) unknowns.push({ code: 'CANONICAL_BINDING_PENDING', ...item });
  for (const item of expansion?.blockedContinuations || []) unknowns.push({
    code: 'RELATED_TARGET_NOT_PUBLISHED',
    targetNodeCode: item.targetNodeCode,
    relationshipCode: item.relationshipCode
  });
  for (const error of retrieval?.manuscript?.errors || []) unknowns.push({ code: error });
  if (!sources.length) unknowns.push({ code: 'NO_GROUNDED_SOURCE_MATCH' });
  const key = `${normalized.locale}|${normalized.searchText}|${sources.map(source => source.sourceId).join('|')}`;
  return {
    schemaVersion: 'PHI-OS-KNOWLEDGE-GROUNDING-BUNDLE-v1.0.0',
    objectType: 'KnowledgeGroundingBundle',
    bundleId: `KGB-v1-${stableHash(key)}`,
    authorityClass: 'GROUNDED_NON_AUTHORITATIVE_INPUT',
    question: {
      capability: intake.capability,
      text: normalized.canonicalText,
      locale: normalized.locale
    },
    normalization: {
      searchText: normalized.searchText,
      tokens: normalized.tokens,
      hints: normalized.hints,
      hintsAreMeaningAuthority: false
    },
    retrieval: {
      authority: retrieval?.authority || 'KSAR_KNOWLEDGE_ACCESS',
      sourceMode: retrieval?.retrievalRequest?.params?.source || DEFAULT_SOURCE_MODE,
      upstreamCoverage: retrieval?.coverage || null,
      upstreamGroundedAnswerPresent: Boolean(retrieval?.upstreamGroundedAnswerPresent),
      upstreamGroundedAnswerConsumed: false
    },
    ...(intake.retrievalScope?{retrievalScope:intake.retrievalScope}:{}),
    retrievalScope: intake.retrievalScope || null,
    requestContract: intake.requestContract || null,
    retrievalChain: retrieval?.retrievalChain || [],
    nodeMatches: {
      primaryNodes: nodeMatches?.primaryNodes || [],
      supportingNodes: nodeMatches?.supportingNodes || [],
      relatedPublishedNodeCodes: expansion?.relatedPublishedNodes || [],
      canonicalAuthorityCreated: false,
      automaticSemanticBindingUsed: false
    },
    relationships: expansion || {
      depth: 0, relationships: [], blockedContinuations: [], mechanismFacets: [], providerUsed: false,
      unsupportedInferenceUsed: false, unpublishedTargetContentInjected: false, transitiveExpansionUsed: false
    },
    sources,
    unknowns,
    excludedMaterial: [
      'RAW_FULL_BOOK',
      'RAW_SECTION_BODY',
      'UNPUBLISHED_RELATIONSHIP_TARGET_CONTENT',
      'UPSTREAM_GROUNDED_ANSWER_TEXT',
      'CLIENT_REALITY_EVIDENCE',
      'METHOD_CALCULATION_RESULT',
      'AI_GENERATED_KNOWLEDGE'
    ],
    governance: {
      answerComposed: false,
      aiUsed: false,
      canonicalAuthorityCreated: false,
      publicationCreated: false,
      realityReadingCreated: false,
      persistentCaseCreated: false,
      rawFullBookExposed: false,
      unpublishedTargetContentInjected: false
    }
  };
}

export function evaluateKapCoverage({ bundle, retrieval, scopeDisposition = 'KNOWLEDGE_QUERY' }) {
  const sourceCount = bundle?.sources?.length || 0;
  const publishedLevel = retrieval?.published?.coverage?.level || retrieval?.coverage?.published || 'none';
  const manuscriptCount = (retrieval?.manuscript?.records || []).length;
  const questionSourceRelevance = evaluateKapQuestionSourceRelevance(bundle);
  let status;
  const reasonCodes = [];
  if (scopeDisposition === 'OUT_OF_SCOPE') {
    status = 'OUT_OF_SCOPE';
    reasonCodes.push('EXPLICIT_SCOPE_DISPOSITION_OUT_OF_SCOPE');
  } else if (!sourceCount) {
    status = 'INSUFFICIENT_COVERAGE';
    reasonCodes.push('NO_GROUNDED_SOURCE_MATCH');
  } else if (!questionSourceRelevance.established) {
    status = 'INSUFFICIENT_COVERAGE';
    reasonCodes.push('QUESTION_SOURCE_RELEVANCE_NOT_ESTABLISHED');
  } else if (['exact', 'strong'].includes(publishedLevel)) {
    status = 'STRONG_COVERAGE';
    reasonCodes.push('PUBLISHED_MATCH_STRONG_OR_EXACT');
  } else if (retrieval?.coverage?.level === 'hybrid' && manuscriptCount > 0 && publishedLevel !== 'none' && publishedLevel !== 'not_requested') {
    status = 'STRONG_COVERAGE';
    reasonCodes.push('HYBRID_GROUNDED_COVERAGE');
  } else {
    status = 'PARTIAL_COVERAGE';
    reasonCodes.push(manuscriptCount > 0 ? 'MANUSCRIPT_GROUNDING_AVAILABLE' : 'LIMITED_PUBLISHED_GROUNDING_AVAILABLE');
  }
  return {
    schemaVersion: 'PHI-OS-KAP-COVERAGE-DECISION-v1.0.0',
    status,
    reasonCodes,
    sourceCount,
    publishedCoverage: publishedLevel,
    manuscriptResultCount: manuscriptCount,
    answerCompositionEligible: status === 'STRONG_COVERAGE' || status === 'PARTIAL_COVERAGE',
    unknownDisclosureRequired: status !== 'STRONG_COVERAGE' || Boolean(bundle?.unknowns?.length),
    realityJourneyRequired: false,
    guidedReadingRequired: false,
    aiRequired: false,
    createsAuthority: false
  };
}

export async function runKapGroundingPipeline({ input, request, env = {}, retrievalOptions = {}, scopeDisposition = 'KNOWLEDGE_QUERY' }) {
  const intake = createKapQuestionIntake(input);
  const normalized = normalizeKapQuestion(intake);
  const retrieval = await retrieveKapKnowledge({ request, env, normalized, options: {...retrievalOptions,retrievalScope:intake.retrievalScope,selectedArticle:intake.surfaceContext?.articleSlug,selectedBook:intake.surfaceContext?.bookCode} });
  const nodeMatches = deriveKapNodeMatches(retrieval);
  retrieval.sourceBoundTerminology=bindTerminologyToEvidence(normalized.approvedTerminology||[],retrieval.groundingSources||[],normalized.locale);
  const relationshipAuthority = await loadKapRelationshipAuthority(env);
  const expansion = expandKapRelationships({ nodeMatches, locale: normalized.locale, ...relationshipAuthority });
  const groundingBundle = buildKnowledgeGroundingBundle({ intake, normalized, retrieval, nodeMatches, expansion });
  const legacyCoverageDecision = evaluateKapCoverage({ bundle: groundingBundle, retrieval, scopeDisposition });
  const ptrcQuality = intake.requestContract ? evaluatePtrcKnowledgeQuality({ bundle: groundingBundle, contract: intake.requestContract }) : null;
  const coverageDecision = ptrcQuality ? applyPtrcQualityToCoverage(legacyCoverageDecision, ptrcQuality) : legacyCoverageDecision;
  return {
    phase: 'KAP-W4-W10',
    answerCompositionPerformed: false,
    intake,
    normalized,
    retrieval,
    nodeMatches,
    relationshipExpansion: expansion,
    groundingBundle,
    ptrcQuality,
    coverageDecision
  };
}

export const KAP_GROUNDING_LIMITS = Object.freeze({
  maximumQueryLength: MAX_QUERY_LENGTH,
  maximumNodeMatches: MAX_NODE_MATCHES,
  maximumRelationships: MAX_RELATIONSHIPS,
  maximumMechanismFacets: MAX_MECHANISM_FACETS
});
