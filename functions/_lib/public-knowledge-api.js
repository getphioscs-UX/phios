import {countryIdentity,readCountryEvidence,projectCountryEvidence} from './world-country-evidence.js';
import {countryReadingContext} from './knowledge-country-reading.js';
import {DIMENSIONS} from '../profile/subject-context-r1.js';
import {resolveSelectedArticle,PUBLIC_ARTICLE_MANIFEST_PATHS} from '../contextual-ask/contextual-ask-runtime.js';
import {loadBookViiPublishedAdmission,appendBookViiProjection} from './book-vii-published-admission.js';
const SUPPORTED_LOCALES = new Set(['zh-Hans', 'en']);
const SUPPORTED_MODES = new Set(['auto', 'overview', 'focused', 'full_article', 'continuity']);
const MAX_QUERY_LENGTH = 500;

const jsonResponse = (body, status = 200, cache = 'no-store') => Response.json(body, {
  status,
  headers: {
    'Cache-Control': cache,
    'Content-Type': 'application/json; charset=utf-8',
    'X-Content-Type-Options': 'nosniff'
  }
});

const normalize = value => String(value ?? '')
  .normalize('NFKC')
  .trim()
  .toLocaleLowerCase()
  .replace(/\s+/g, ' ');

const stopWords = new Set('the a an is are was were be been being do does did what which who why how when where and or but of for to in on at by with from as it its that this those these my your our their me we you they can could would should will may might have has had than then into about please explain tell between difference information needed each'.split(' '));
const tokens = value => articleTerms(value);

async function readProjection(env, name) {
  if (!env?.ASSETS?.fetch) throw new Error('PUBLIC_KNOWLEDGE_ASSETS_UNAVAILABLE');
  const response = await env.ASSETS.fetch(new Request(`https://assets.local/content/knowledge/public/retrieval/${name}.json`));
  if (!response.ok) throw new Error(`PUBLIC_KNOWLEDGE_PROJECTION_UNAVAILABLE:${name}`);
  const original=await response.json();
  if(name==='published-retrieval-index')return original;
  const release=await loadBookViiPublishedAdmission(async path=>{const r=await env.ASSETS.fetch(new Request(`https://assets.local/${path}`));if(!r.ok)return null;return r.json();});
  return appendBookViiProjection(original,name,release);
}

// Parse a comparison's two named subjects, without supplying their meanings.
// The same source still has to support the subjects and the eventual answer.
export function publicComparisonSubjects(question){
 const q=normalize(question).replace(/^(?:请问|请比较|请解释)\s*/u,'');
 const zh=q.match(/^([^，。？！?]{1,30}?)(?:与|和|跟)([^，。？！?]{1,30}?)(?=在|有什么|有何|的区别|区别|差异|不同)/u);
 if(zh&&/区别|差异|不同|比较/u.test(q))return [zh[1],zh[2]].map(x=>x.trim());
 const en=q.match(/(?:^how do |^how does |difference between |differences between |^compare |^distinguish )(.{1,40}?) (?:and|versus|vs\.?) (.{1,40}?)(?= differ| compare| when| in |[?.]|$)/iu);
 return en?[en[1],en[2]].map(x=>x.trim()):[];
}

function scoreNode({ query, node, aliases, questions, fragments,termWeights=new Map() }) {
  const q = normalize(query);
  const qTokens = new Set(tokens(query));
  let score = 0;
  const evidence = [];
  const add = (points, type, value) => { score += points; evidence.push({ type, value }); };
  if (normalize(node.title) === q) add(1000, 'exact_title', node.title);
  for (const item of questions) {
    if (normalize(item.question) === q) add(item.questionType === 'canonical' ? 950 : 700, 'exact_question', item.question);
  }
  for (const item of aliases) {
    if (normalize(item.value) === q || normalize(item.normalized) === q) add(900, 'exact_alias', item.value);
  }
  // A term counts once per field. Repeating paragraphs/aliases must not turn a
  // tangential article into direct support for a multi-entity question.
  const overlap = value => {
    const valueTokens = new Set(tokens(value));
    return [...qTokens].filter(token => valueTokens.has(token)).reduce((sum,token)=>sum+(termWeights.get(token)||1),0);
  };
  const candidates = [node.title, node.summary, ...questions.map(x => x.question), ...aliases.map(x => x.value)];
  const primaryMatches = Math.max(0,...candidates.map(overlap));
  const fragmentMatches = Math.max(0,...fragments.map(f=>overlap(f.text)));
  const subjects=publicComparisonSubjects(query);
  if(subjects.length===2){const primary=normalize(node.title),body=normalize(fragments.map(f=>f.text).join(' '));const primaryCount=subjects.filter(t=>primary.includes(t)).length,bodyCount=subjects.filter(t=>body.includes(t)).length;if(bodyCount===2){add(primaryCount*100+40,'comparison_subjects_in_source',node.nodeCode);if(fragments.some(f=>subjects.every(t=>normalize(f.text).includes(t))&&/并不|不是|而是|意味着|不同|\b(?:not|whereas|while|differs|although)\b/i.test(f.text)))add(300,'bounded_comparison_passage',node.nodeCode);}}
  if(primaryMatches) add(primaryMatches*25,'token_match',node.nodeCode);
  if(fragmentMatches) add(fragmentMatches*5,'fragment_match',node.nodeCode);
  const count=value=>{const valueTokens=new Set(tokens(value));return [...qTokens].filter(t=>valueTokens.has(t)).length;};
  const directSupport = qTokens.size>=2 && Math.max(0,...candidates.map(count))/qTokens.size>=0.8 && Math.max(0,...fragments.map(f=>count(f.text)))/qTokens.size>=0.8;
  return { score, evidence, directSupport };
}

function coverageFor(score, exact, directSupport) {
  if (exact) return 'exact';
  if (directSupport) return 'strong';
  if (score >= 100) return 'partial';
  if (score > 0) return 'limited';
  return 'none';
}

function selectFragments(mode, fragments, query) {
  const ordered = [...fragments].sort((a,b) => a.ordinal-b.ordinal);
  if (mode === 'full_article') return ordered;
  if (mode === 'continuity') return ordered.length <= 3 ? ordered : [ordered[0], ...ordered.slice(-2)];
  if (mode === 'overview') return ordered.length <= 3 ? ordered : [ordered[0], ordered[1], ordered.at(-1)];
  if (mode === 'focused') {
    const qTokens = new Set(tokens(query));
    let bestIndex = 0, bestScore = -1;
    ordered.forEach((fragment,index) => {
      const fTokens = new Set(tokens(fragment.text));
      const subjects=publicComparisonSubjects(query),prose=normalize(fragment.text);
      const score = [...qTokens].filter(token => fTokens.has(token)).length+100*subjects.filter(t=>prose.includes(t)).length;
      if (score > bestScore) { bestScore=score; bestIndex=index; }
    });
    const subjects=publicComparisonSubjects(query);
    const ranked=ordered.map((fragment,index)=>({index,score:[...qTokens].filter(t=>new Set(tokens(fragment.text)).has(t)).length+100*subjects.filter(t=>normalize(fragment.text).includes(t)).length,kind:fragment.kind})).filter(x=>x.score>0&&x.kind!=='heading').sort((a,b)=>b.score-a.score||a.index-b.index);
    const chosen=new Set(ranked.slice(0,3).map(x=>x.index));
    if(!chosen.size)chosen.add(bestIndex);
    return ordered.filter((_,index) => chosen.has(index)||index===0);
  }
  return ordered.length <= 5 ? ordered : [ordered[0], ordered[1], ordered[2], ordered.at(-1)];
}

// Search the existing publication owners without creating canonical node identities.
const articleTerms=value=>[...new Set([...normalize(value).replace(/请解释|为什么|为何|如何|怎样|怎么|看起来|仍然|是否/g,' ').matchAll(/[a-z]{3,}|[\u3400-\u9fff]{2,}/g)].flatMap(m=>/[\u3400-\u9fff]/.test(m[0])?Array.from({length:m[0].length-1},(_,i)=>m[0].slice(i,i+2)):[m[0].replace(/ies$/,'y').replace(/s$/,'')]).filter(t=>!stopWords.has(t)))];
async function publishedArticleMatch(env,query,locale,selectedSlug=null){
 if(!env?.ASSETS?.fetch)return null;const terms=articleTerms(query);if(!selectedSlug&&terms.length<2)return null;const read=async path=>{const r=await env.ASSETS.fetch(new Request('https://assets.local'+path));return r.ok?r.json():null;};const manifests=await Promise.all(PUBLIC_ARTICLE_MANIFEST_PATHS.map(read)),candidates=manifests.flatMap((m,i)=>(m?.records||[]).filter(r=>r.locale===locale&&r.status==='published').map(r=>({...r,manifestPath:PUBLIC_ARTICLE_MANIFEST_PATHS[i]}))).map(row=>{const title=new Set(articleTerms(row.title+' '+(row.searchAliases||[]).join(' '))),matched=terms.filter(t=>title.has(t)).length;return{row,score:matched/terms.length};}).filter(x=>selectedSlug?x.row.slug===selectedSlug:x.score>0&&x.score*terms.length>=1).sort((a,b)=>b.score-a.score);for(const c of candidates.slice(0,8)){const article=await resolveSelectedArticle(env,c.row.slug,locale);if(!article)continue;const body=new Set(articleTerms(article.sources.map(s=>s.text).join(' '))),support=terms.filter(t=>body.has(t)).length/terms.length;if(!selectedSlug&&support<.65)continue;const r=await env.ASSETS.fetch(new Request('https://assets.local'+c.row.path));if(!r.ok)continue;const digest=[...new Uint8Array(await crypto.subtle.digest('SHA-256',await r.arrayBuffer()))].map(x=>x.toString(16).padStart(2,'0')).join('');return{article,row:c.row,digest,score:c.score,bodyCoverage:support};}return null;
}

// A public, source-bound reader. The caller cannot choose a consumer or a subject.
async function countryKnowledgeResponse(request, env, url) {
  const allowed = new Set(['country', 'dimension', 'locale']);
  if ([...url.searchParams.keys()].some(key => !allowed.has(key) || url.searchParams.getAll(key).length !== 1)) return jsonResponse({ok:false,error:{code:'COUNTRY_KNOWLEDGE_FIELDS_ONLY'}},400);
  const country = url.searchParams.get('country');
  const dimension = url.searchParams.get('dimension') || 'identity';
  const locale = url.searchParams.get('locale') || 'en';
  if (!/^[A-Z]{3}$/.test(country || '')) return jsonResponse({ok:false,error:{code:'COUNTRY_INVALID'}},400);
  if (!countryIdentity(country)) return jsonResponse({ok:false,error:{code:'COUNTRY_IDENTITY_UNKNOWN'}},404);
  if (!DIMENSIONS.includes(dimension)) return jsonResponse({ok:false,error:{code:'DIMENSION_INVALID'}},400);
  if (!SUPPORTED_LOCALES.has(locale)) return jsonResponse({ok:false,error:{code:'LOCALE_UNSUPPORTED'}},400);
  try {
    const snapshot = await readCountryEvidence(env, request.url,{countries:[country]});
    const projection = projectCountryEvidence(snapshot, country);
    const readingContext = countryReadingContext(projection.identity, dimension, projection.rows.filter(row => row.dimensionIds.includes(dimension)), {
      locale, sourceVersion:projection.sourceVersion, historyConsumer:'KNOWLEDGE_COUNTRY_CONTEXT'
    });
    return jsonResponse({ok:true,kind:'PUBLIC_COUNTRY_KNOWLEDGE_R1',consumer:'KNOWLEDGE_COUNTRY_CONTEXT',query:{country,dimension,locale},subject:projection.identity,readingContext,
      sourceVersion:projection.sourceVersion,sourceMeta:snapshot.runtimeSourceMeta,privateDataUsed:false,persistence:false,paidProviderCalls:0,productionAdmissionGranted:false});
  } catch (error) {
    const known = new Set(['PUBLIC_COUNTRY_LATEST_SOURCE_UNAVAILABLE','COUNTRY_SOURCE_POINTER_INVALID','LATEST_SOURCE_CHECK_FAILED_ARCHIVE_NOT_LATEST','PUBLIC_COUNTRY_SOURCE_UNAVAILABLE','COUNTRY_SOURCE_DIGEST_MISMATCH','COUNTRY_SOURCE_VERSION_INVALID']);
    return jsonResponse({ok:false,error:{code:known.has(error?.message)?error.message:'COUNTRY_KNOWLEDGE_UNAVAILABLE'}},503);
  }
}

export async function handlePublicKnowledgeRequest(request, env = {}) {
  if (request.method !== 'GET') return jsonResponse({ ok:false, error:{ code:'METHOD_NOT_ALLOWED' } },405);
  const url = new URL(request.url);
  if (url.searchParams.has('consumer')) return jsonResponse({ok:false,error:{code:'CLIENT_CONSUMER_FORBIDDEN'}},400);
  if (url.searchParams.has('country')) return countryKnowledgeResponse(request, env, url);
  const selectedSlug=url.searchParams.get('article');
  if(selectedSlug&&!/^[a-zA-Z0-9_-]{1,150}$/.test(selectedSlug))return jsonResponse({ok:false,error:{code:'ARTICLE_INVALID'}},400);
  const query = (url.searchParams.get('q') || selectedSlug || '').trim();
  const locale = url.searchParams.get('locale') || 'en';
  const requestedMode = url.searchParams.get('mode') || 'auto';
  if (!query || query.length > MAX_QUERY_LENGTH) return jsonResponse({ ok:false,error:{code:'QUERY_INVALID'} },400);
  if (!SUPPORTED_LOCALES.has(locale)) return jsonResponse({ ok:false,error:{code:'LOCALE_UNSUPPORTED'} },400);
  if (!SUPPORTED_MODES.has(requestedMode)) return jsonResponse({ ok:false,error:{code:'MODE_UNSUPPORTED'} },400);

  const [nodesP,aliasesP,questionsP,fragmentsP,relationshipsP,localeP,index] = await Promise.all([
    readProjection(env,'nodes'), readProjection(env,'aliases'), readProjection(env,'questions'),
    readProjection(env,'fragments'), readProjection(env,'relationships'), readProjection(env,'locale-availability'),
    readProjection(env,'published-retrieval-index')
  ]);
  const nodes = nodesP.records.filter(x=>x.locale===locale);
  const words=String(query).match(/[A-Za-z]+/g)||[],titleStyle=words.length>3&&words.filter(w=>/^[A-Z]/.test(w)).length/words.length>.65;
  const namedSubjects=titleStyle?[]:[...String(query).matchAll(/\b[A-Z][a-z]+(?:\s+[A-Z][a-z]+){1,3}\b/g)].map(m=>normalize(m[0])).slice(0,8);
  // Document frequency weights general vocabulary below distinctive source
  // anchors. Each term counts once per article, never once per repetition.
  const queryTokens=new Set(tokens(query)),frequency=new Map([...queryTokens].map(t=>[t,0]));
  for(const node of nodes){const corpus=new Set(tokens([node.title,node.summary,...aliasesP.records.filter(x=>x.locale===locale&&x.nodeCode===node.nodeCode).map(x=>x.value),...questionsP.records.filter(x=>x.locale===locale&&x.nodeCode===node.nodeCode).map(x=>x.question),...fragmentsP.records.filter(x=>x.locale===locale&&x.nodeCode===node.nodeCode).map(x=>x.text)].join(' ')));for(const t of queryTokens)if(corpus.has(t))frequency.set(t,frequency.get(t)+1);}
  const termWeights=new Map([...frequency].map(([term,count])=>[term,1+Math.log((nodes.length+1)/(count+1))]));
  const ranked = nodes.map(node => {
    const aliases=aliasesP.records.filter(x=>x.locale===locale&&x.nodeCode===node.nodeCode);
    const questions=questionsP.records.filter(x=>x.locale===locale&&x.nodeCode===node.nodeCode);
    const fragments=fragmentsP.records.filter(x=>x.locale===locale&&x.nodeCode===node.nodeCode&&(!x.questionScope||x.questionScope.some(q=>normalize(q)===normalize(query))));
    const scored=scoreNode({query,node,aliases,questions,fragments,termWeights});
    return {node,aliases,questions,fragments,...scored};
  }).filter(x=>x.score>0&&(x.evidence.some(e=>e.type.startsWith('exact_'))||namedSubjects.every(subject=>normalize([x.node.title,x.node.summary,...x.aliases.map(a=>a.value),...x.fragments.map(f=>f.text)].join(' ')).includes(subject)))).sort((a,b)=>b.score-a.score||a.node.nodeCode.localeCompare(b.node.nodeCode));
  const publication=selectedSlug?await publishedArticleMatch(env,query,locale,selectedSlug):(!ranked[0]||(!ranked[0].directSupport&&!ranked[0].evidence.some(e=>e.type.startsWith('exact_'))))?await publishedArticleMatch(env,query,locale):null;if(publication){const {article,row,digest}=publication;return jsonResponse({ok:true,query:{text:query,locale,mode:requestedMode},coverage:{level:'strong',basis:'EXISTING_PUBLISHED_ARTICLE_BODY_MATCH_NOT_SEMANTIC_PROOF',answerGenerationAllowed:false},results:[{nodeCode:row.nodeCode,articleId:row.articleId,identityClass:row.identityClass||'PUBLICATION_ARTICLE_NOT_CANONICAL_NODE',locale,title:article.title,summary:null,href:article.href,score:publication.score}],projection:{nodeCode:row.nodeCode,locale,sourceClass:'PUBLISHED_ARTICLE_AUTHORITY',mode:'SOURCE_BOUND_EXCERPTS',fragments:await Promise.all(article.sources.map(async(f,i)=>({fragmentCode:f.fragmentCode,nodeCode:row.nodeCode,ordinal:i+1,kind:'paragraph',text:f.text,digest:[...new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(f.text)))].map(b=>b.toString(16).padStart(2,'0')).join(''),sourceVersion:article.sourceVersion,href:f.href})))},publicationProvenance:{manifestPath:row.manifestPath,articlePath:row.path,articleSHA256:digest,canonicalRegistryAltered:false},readingPath:{steps:[{type:'published_article',href:article.href,title:article.title}]},indexDigest:'PUBLICATION:'+digest,baseIndexDigest:index.indexDigest},200,'public,max-age=60');}
  if(selectedSlug)return jsonResponse({ok:false,error:{code:'SELECTED_SOURCE_UNAVAILABLE'}},404);
  if (!ranked.length) return jsonResponse({
    ok:true, query:{text:query,locale,mode:requestedMode}, coverage:{level:'none',answerGenerationAllowed:false},
    results:[], projection:null, readingPath:null, indexDigest:index.indexDigest
  },200,'public, max-age=60, stale-while-revalidate=300');

  const top=ranked[0];
  const exact=top.evidence.some(x=>x.type.startsWith('exact_'));
  const coverage=coverageFor(top.score,exact,top.directSupport);
  const mode=requestedMode==='auto' ? 'focused' : requestedMode;
  const selected=selectFragments(mode,top.fragments,query);
  if(top.node.bookCode==='BOOK-7'&&exact){
    const support=relationshipsP.records.filter(r=>r.sourceNodeCode===top.node.nodeCode&&r.locale===locale&&r.targetPublished&&r.includeInGrounding);
    for(const relationship of support)selected.push(...fragmentsP.records.filter(f=>f.nodeCode===relationship.targetNodeCode&&f.locale===locale&&(!f.questionScope||f.questionScope.some(q=>normalize(q)===normalize(query)))));
  }
  const localeAvailability=localeP.records.find(x=>x.nodeCode===top.node.nodeCode);
  const relationships=relationshipsP.records.filter(x=>x.locale===locale&&x.sourceNodeCode===top.node.nodeCode);
  const steps=[{type:'entry',nodeCode:top.node.nodeCode,locale,href:top.node.href,title:top.node.title}];
  const blockedContinuations=relationships.filter(x=>!x.targetPublished).map(x=>({
    targetNodeCode:x.targetNodeCode,type:x.type,reason:'target_not_published_in_requested_locale',navigable:false
  }));
  const localeSwitches=(localeAvailability?.locales||[]).filter(x=>x.available&&x.locale!==locale).map(x=>({
    nodeCode:top.node.nodeCode,locale:x.locale,available:true
  }));
  return jsonResponse({
    ok:true,
    query:{text:query,locale,mode:requestedMode},
    coverage:{level:coverage,score:top.score,answerGenerationAllowed:false},
    results:ranked.slice(0,5).map(x=>({nodeCode:x.node.nodeCode,locale,title:x.node.title,summary:x.node.summary,href:x.node.href,score:x.score})),
    projection:{nodeCode:top.node.nodeCode,locale,mode,fragments:selected.map(({fragmentCode,ordinal,kind,text,digest,...metadata})=>({fragmentCode,ordinal,kind,text,digest,...metadata,...(metadata.bookId==='BOOK-7'?{scopeMatch:exact,bookCode:'BOOK-7',partCode:'PART-14'}:{})}))},
    readingPath:{steps,localeSwitches,blockedContinuations},
    indexDigest:index.indexDigest
  },200,'public, max-age=60, stale-while-revalidate=300');
}

export { normalize, selectFragments, tokens as publicKnowledgeQuestionTerms };
