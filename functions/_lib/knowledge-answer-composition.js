import {isVerifiedPublicKnowledgeFollowUp} from './client-knowledge-ask.js';
import {publicKnowledgeQuestionTerms,publicComparisonSubjects} from './public-knowledge-api.js';
import {createFreeAskPublicProvider,freeAskPublicSources} from '../public/free-ask-provider-consumer-r1.js';
import {safeSources,safeGroundingBundle,customerSourceLabel,customerText,NO_SUPPORT_COPY} from './knowledge-source-eligibility.js';
import {deriveEpistemicReading,isBookViiManuscriptRequest,excludeProtectedBookViiSources} from './knowledge-epistemic-reading.js';
import {runKirR2ProductionProjection} from './kir-r2-production.js';
import {publicAskExecutionPolicy} from '../public/ask-task-policy.js';
import {structuredAnswerShape} from './structured-ask-policy.js';
import { runKapGroundingPipeline } from './knowledge-answer-grounding.js';
import { buildPtrcRetrievalStages } from './ptrc-knowledge-quality.js';
import { createPtrcAskTrace } from './ptrc-ask-contract.js';

const DEPTHS = Object.freeze({
  QUICK: Object.freeze({ directSentences: 1, mechanismItems: 1, whyItems: 0, relatedItems: 2, sourceItems: 3 }),
  STANDARD: Object.freeze({ directSentences: 1, mechanismItems: 3, whyItems: 1, relatedItems: 4, sourceItems: 6 }),
  DEEP: Object.freeze({ directSentences: 2, mechanismItems: 4, whyItems: 2, relatedItems: 6, sourceItems: 10 })
});
const DEFAULT_DEPTH = 'STANDARD';
const SUPPORTED_DEPTHS = new Set(Object.keys(DEPTHS));

const canonicalText = value => String(value ?? '').normalize('NFKC').trim().replace(/\s+/g, ' ');
const unique = values => [...new Set(values.map(canonicalText).filter(Boolean))];

function stableHash(value) {
  let hash = 0x811c9dc5;
  for (const char of String(value)) {
    hash ^= char.codePointAt(0);
    hash = Math.imul(hash, 0x01000193) >>> 0;
  }
  return hash.toString(16).padStart(8, '0');
}

function splitSentences(text) {
  const source = canonicalText(text);
  if (!source) return [];
  return unique(source.match(/(?:[^。！？.!?]|(?<=\d)\.(?=\d))+[。！？.!?]?/g) || [source]);
}

function localeCopy(locale) {
  if (locale === 'zh-Hans') {
    return Object.freeze({
      insufficient: NO_SUPPORT_COPY['zh-Hans'],
      outOfScope: '这个问题目前超出 PHI OS 已治理的知识范围。',
      questionScopedBoundary: '这是基于受治理 PHI OS Knowledge 的问题范围回答，不是 Published Article，也不是 Reality Reading。',
      personalBoundary: '一般知识机制不能证明这就是你现实里正在发生的情况；个人结论需要额外证据。',
      observe: '如果这个问题与你本人有关，可以先观察上述机制是否真的出现在你的情境中，而不要把一般机制直接当作个人结论。',
      pendingBinding: '有相关手稿内容仍在等待 Canonical binding，因此没有被提升为 Canonical Node 结论。',
      unpublishedRelated: '存在相关知识关系，但目标知识尚未在当前语言发布，因此没有被注入本次回答。',
      sourceUnavailable: '当前没有可用于回答的受治理来源。',
      bookVManuscriptUnavailable: '当前基线没有可供检索的第五册正文手稿来源；本次回答不会伪造第五册段落或引文。',
      bookVArticleUnavailable: '当前基线没有第五册 Production Article 正文；本次回答只使用已注册的文明图谱证据与其他获准的受治理知识。',
      partial: '现有知识可以回答一部分，但仍有重要边界或未知需要保留。'
    });
  }
  return Object.freeze({
    insufficient: NO_SUPPORT_COPY.en,
    outOfScope: 'This question is currently outside the governed PHI OS knowledge scope.',
    questionScopedBoundary: 'This is a question-scoped answer grounded in governed PHI OS Knowledge; it is not a Published Article or a Reality Reading.',
    personalBoundary: 'A general knowledge mechanism does not establish that it is what is happening in your reality; a personal conclusion requires additional evidence.',
    observe: 'If this question is personal, observe whether the mechanisms above are actually present in your situation rather than treating a general mechanism as a personal conclusion.',
    pendingBinding: 'Relevant manuscript material still has a pending Canonical binding, so it was not promoted into a Canonical Node claim.',
    unpublishedRelated: 'A governed knowledge relationship exists, but the target is not published in this locale and was not injected into this answer.',
    sourceUnavailable: 'No governed source is currently available for this answer.',
    bookVManuscriptUnavailable: 'This baseline has no retrievable Book V manuscript source; this answer will not fabricate Book V passages or quotations.',
    bookVArticleUnavailable: 'This baseline has no Book V Production Article body; the answer uses only registered Civilization Atlas evidence and other permitted governed knowledge.',
    partial: 'The available knowledge can answer part of the question, but important boundaries or unknowns remain.'
  });
}

function sourcePriority(source) {
  if (source?.sourceType === 'CIVILIZATION_ATLAS_ENTITY') return 0;
  if (source?.sourceType === 'CIVILIZATION_ATLAS_EVIDENCE') return 1;
  if (source?.sourceType === 'PUBLISHED_CANONICAL_ARTICLE') return 0;
  if (source?.sourceType === 'COMPLETED_MANUSCRIPT') return 2;
  return 3;
}

function groundedSentences(bundle) {
  const questionTerms=new Set(publicKnowledgeQuestionTerms(bundle?.question?.text||''));
  const subjects=publicComparisonSubjects(bundle?.question?.text||'');
  const sources=(bundle?.sources || []).slice().sort((a,b)=>(a.retrievalTier??3)-(b.retrievalTier??3) || (a.selected===true&&b.selected===true?a.selectedRelevanceRank-b.selectedRelevanceRank:0) || sourcePriority(a)-sourcePriority(b) || String(a.sourceId).localeCompare(String(b.sourceId)));
  const groups=sources.filter(source=>!/^#{1,6}\s+/.test(canonicalText(source.text))).map(source=>{
    const sentences=splitSentences(source.text).map((text,ordinal)=>({text,source,ordinal}));
    if(source.sourceType!=='PUBLISHED_CANONICAL_ARTICLE'||source.scopeMatch)return {sentences,score:null};
    const score=item=>{const terms=new Set(publicKnowledgeQuestionTerms(item.text)),prose=item.text.toLocaleLowerCase();return [...questionTerms].filter(term=>terms.has(term)).length+8*subjects.filter(t=>prose.includes(t)).length;};
    // Select a contiguous passage rather than reorder statements and detach a
    // conclusion from its preceding condition, negation or qualification.
    let best=0,bestScore=-1;
    for(let i=0;i<sentences.length;i++){
      const window=sentences.slice(i,i+3),terms=new Set(window.flatMap(x=>publicKnowledgeQuestionTerms(x.text)));
      const relevance=[...questionTerms].filter(t=>terms.has(t)).length+window.reduce((n,x)=>n+score(x),0)/Math.max(1,window.length);
      if(relevance>bestScore){bestScore=relevance;best=i;}
    }
    return {sentences:[...sentences.slice(best,best+3),...sentences.slice(0,best),...sentences.slice(best+3)],score:bestScore};
  });
  if(groups.every(g=>g.score!==null))groups.sort((a,b)=>b.score-a.score);
  return groups.flatMap(g=>g.sentences);
}

function facetBackedSentences(bundle, allSentences) {
  const fragmentCodes = new Set(
    (bundle?.relationships?.mechanismFacets || [])
      .filter(facet => facet.groundingEligible)
      .flatMap(facet => facet.evidenceFragmentCodes || [])
  );
  return allSentences.filter(item => item.source?.fragmentCode && fragmentCodes.has(item.source.fragmentCode));
}

function mapUnknowns(bundle, locale) {
  const copy = localeCopy(locale);
  return unique((bundle?.unknowns || []).map(item => {
    switch (item.code) {
      case 'CANONICAL_BINDING_PENDING': return copy.pendingBinding;
      case 'RELATED_TARGET_NOT_PUBLISHED': return copy.unpublishedRelated;
      case 'NO_GROUNDED_SOURCE_MATCH': return copy.sourceUnavailable;
      case 'BOOK_V_MANUSCRIPT_SOURCE_UNAVAILABLE': return copy.bookVManuscriptUnavailable;
      case 'BOOK_V_PRODUCTION_ARTICLE_BODY_UNAVAILABLE': return copy.bookVArticleUnavailable;
      default: return canonicalText(item.code).replaceAll('_', ' ').toLowerCase();
    }
  }));
}

function relatedKnowledge(bundle, maximum) {
  const candidates = [
    ...(bundle?.nodeMatches?.supportingNodes || []).map(node => node.title || node.nodeCode),
    ...(bundle?.nodeMatches?.relatedPublishedNodeCodes || [])
  ];
  return unique(candidates).slice(0, maximum);
}

export function normalizeAnswerDepth(value) {
  const depth = canonicalText(value || DEFAULT_DEPTH).toUpperCase();
  if (!SUPPORTED_DEPTHS.has(depth)) throw new Error('KAP_ANSWER_DEPTH_UNSUPPORTED');
  return depth;
}

export function evaluateKapAiEligibility({ bundle, coverageDecision, depth = DEFAULT_DEPTH }) {
  const normalizedDepth = normalizeAnswerDepth(depth);
  const sourceCount = bundle?.sources?.length || 0;
  const nodeCount = (bundle?.nodeMatches?.primaryNodes?.length || 0) + (bundle?.nodeMatches?.supportingNodes?.length || 0);
  const relationshipCount = bundle?.relationships?.relationships?.length || 0;
  let status = 'AI_NOT_REQUIRED';
  const reasonCodes = [];
  if (!coverageDecision?.answerCompositionEligible) {
    reasonCodes.push('NO_COMPOSITION_BENEFIT_WITHOUT_GROUNDED_COVERAGE');
  } else if (normalizedDepth === 'DEEP' && (sourceCount > 5 || nodeCount > 3 || relationshipCount > 3)) {
    status = 'AI_RECOMMENDED';
    reasonCodes.push('DEEP_MULTI_SOURCE_SYNTHESIS');
  } else if (sourceCount > 3 || nodeCount > 1 || relationshipCount > 1) {
    status = 'AI_OPTIONAL';
    reasonCodes.push('MULTI_SOURCE_OR_MULTI_NODE_SYNTHESIS');
  } else {
    reasonCodes.push('DETERMINISTIC_COMPOSITION_SUFFICIENT');
  }
  return {
    schemaVersion: 'PHI-OS-KAP-AI-ELIGIBILITY-DECISION-v1.0.0',
    status,
    reasonCodes,
    aiRequired: false,
    aiIsKnowledgeAuthority: false,
    providerInvocationAuthorizedByPhase3: false,
    deterministicFallbackRequired: true
  };
}

export function routeKapAiCost({ eligibility }) {
  const requestedTier = eligibility?.status === 'AI_RECOMMENDED'
    ? 'TIER_2_ADVANCED_SYNTHESIS'
    : eligibility?.status === 'AI_OPTIONAL'
      ? 'TIER_1_LOW_COST_SYNTHESIS'
      : 'TIER_0_DETERMINISTIC';
  return {
    schemaVersion: 'PHI-OS-KAP-AI-COST-ROUTING-v1.0.0',
    requestedTier,
    activeTier: 'TIER_0_DETERMINISTIC',
    providerInvoked: false,
    paidProviderRequired: false,
    fallbackReason: requestedTier === 'TIER_0_DETERMINISTIC' ? null : 'PHASE3_PROVIDER_INVOCATION_NOT_ACTIVATED',
    answerMayStillBeDelivered: true
  };
}

export function projectKapSources(bundle, depth = DEFAULT_DEPTH) {
  bundle=safeGroundingBundle(bundle);
  const profile = DEPTHS[normalizeAnswerDepth(depth)];
  const hrefByNode = new Map();
  for (const node of [...(bundle?.nodeMatches?.primaryNodes || []), ...(bundle?.nodeMatches?.supportingNodes || [])]) {
    const href = (node.sources || []).find(source => source.href)?.href || null;
    if (href) hrefByNode.set(node.nodeCode, href);
  }
  return (bundle?.sources || []).slice(0, profile.sourceItems).map(source => Object.freeze({
    sourceId: source.sourceId,
    sourceType: source.sourceType,
    ...(source.selected===true&&Number.isInteger(source.selectedRelevanceRank)?{selected:true,selectedRelevanceRank:source.selectedRelevanceRank}:{}),
    sourceBinaryDigest: source.sourceBinaryDigest,
    sourceSha256: source.sourceSha256,
    sourceDigest: source.sourceDigest,
    supportRange: source.supportRange,
    projectionKind: source.projectionKind,
    title: source.title || null,
    authorityLabel: customerSourceLabel(source.sourceType,bundle.question?.locale),
    nodeCode: source.nodeCode || null,
    fragmentCode: source.fragmentCode || null,
    sectionCode: source.sectionCode || null,
    bookCode: source.bookCode || null,
    partCode: source.partCode || null,
    pageRange: source.pageRange || null,
    href: source.href || (source.nodeCode ? (hrefByNode.get(source.nodeCode) || null) : null),
    questionScopedExcerpt: canonicalText(source.text),
    rawFullSourceExposed: false
  }));
}

export function projectKapUnknownBoundary({ bundle, coverageDecision, locale }) {
  const copy = localeCopy(locale);
  const unknowns = mapUnknowns(bundle, locale);
  const status = coverageDecision?.status || 'INSUFFICIENT_COVERAGE';
  const knowledgeStatus = status === 'STRONG_COVERAGE'
    ? 'KNOWN_WITH_DECLARED_BOUNDARIES'
    : status === 'PARTIAL_COVERAGE'
      ? 'PARTIALLY_KNOWN'
      : status === 'OUT_OF_SCOPE'
        ? 'OUT_OF_SCOPE'
        : 'INSUFFICIENT';
  const limits = [copy.questionScopedBoundary];
  if (bundle?.normalization?.hints?.containsPersonalContextHint) limits.push(copy.personalBoundary);
  if (status === 'PARTIAL_COVERAGE') limits.push(copy.partial);
  return {
    schemaVersion: 'PHI-OS-KAP-UNKNOWN-BOUNDARY-PROJECTION-v1.0.0',
    knowledgeStatus,
    coverageStatus: status,
    knownSourceCount: bundle?.sources?.length || 0,
    unknowns,
    limits: unique(limits),
    guidedReadingRoutingActivated: false,
    realityJourneyRoutingActivated: false
  };
}

export function composeDeterministicKapAnswer({ bundle, coverageDecision, depth = DEFAULT_DEPTH, now = new Date() }) {
  bundle=safeGroundingBundle(bundle);
  coverageDecision=coverageDecision&&typeof coverageDecision==='object'?coverageDecision:{status:'INSUFFICIENT_COVERAGE',answerCompositionEligible:false};
  if(!bundle.sources.length)coverageDecision={...coverageDecision,status:'INSUFFICIENT_COVERAGE',answerCompositionEligible:false,shortSupportedAnswerEligible:false};
  if (!bundle?.bundleId) throw new Error('KAP_GROUNDING_BUNDLE_REQUIRED');
  bundle=excludeProtectedBookViiSources(bundle);
  if(isBookViiManuscriptRequest(bundle.question?.text)) bundle={bundleId:bundle.bundleId,question:bundle.question,sources:[],unknowns:[{code:'PROTECTED_MANUSCRIPT_ACCESS_DENIED'}]};
  const normalizedDepth = normalizeAnswerDepth(depth);
  const profile = DEPTHS[normalizedDepth];
  const locale = bundle.question?.locale || 'zh-Hans';
  const copy = localeCopy(locale);
  const manuscriptDenied = isBookViiManuscriptRequest(bundle.question?.text);
  const all = manuscriptDenied ? [] : groundedSentences(bundle);
  const publicExtract=all[0]?.source?.sourceType==='PUBLISHED_CANONICAL_ARTICLE'&&!all[0].source.scopeMatch&&!bundle.normalization?.hints?.containsPersonalContextHint;
  const direct = all.slice(0, publicExtract&&normalizedDepth!=='QUICK'?Math.max(2,profile.directSentences):profile.directSentences);
  const directTexts = new Set(direct.map(item => item.text));
  const mechanismPool = unique([
    ...facetBackedSentences(bundle, all).map(item => item.text),
    ...all.map(item => item.text)
  ]).filter(text => !directTexts.has(text));
  const mechanisms = mechanismPool.slice(0, profile.mechanismItems);
  const used = new Set([...directTexts, ...mechanisms]);
  const remaining = all.map(item => item.text).filter(text => !used.has(text));
  const whyItMatters = remaining.slice(0, profile.whyItems);
  const unknowns = mapUnknowns(bundle, locale);
  const boundaries = [copy.questionScopedBoundary];
  if (bundle?.normalization?.hints?.containsPersonalContextHint) boundaries.push(copy.personalBoundary);
  const eligible = bundle.sources.length>0 && !manuscriptDenied && (!bundle.bookViiProtectedSourceRejected || bundle.sources.length>0) && coverageDecision?.answerCompositionEligible === true;
  const ptrcOutcome = coverageDecision?.ptrcQuality?.outcome || null;
  const partialSupported = !manuscriptDenied && ptrcOutcome === 'PARTIAL' && coverageDecision?.shortSupportedAnswerEligible === true && direct.length > 0;
  const relevanceRejected = (coverageDecision?.reasonCodes || []).includes('QUESTION_SOURCE_RELEVANCE_NOT_ESTABLISHED');
  const directAnswer = manuscriptDenied ? (locale==='zh-Hans' ? '不能通过 Ask PHI OS 提取受保护的完整书页或手稿；知识访问不等于手稿访问。' : 'Ask PHI OS cannot extract protected book pages or manuscript; knowledge access is not manuscript access.') : eligible
    ? direct.map(item => item.text).join(locale === 'zh-Hans' ? '' : ' ')
    : partialSupported
      ? `${direct[0].text}${locale === 'zh-Hans' ? '' : ' '}${copy.partial}`
      : coverageDecision?.status === 'OUT_OF_SCOPE' ? copy.outOfScope : copy.insufficient;
  const whatToObserve = eligible && bundle?.normalization?.hints?.containsPersonalContextHint && normalizedDepth !== 'QUICK'
    ? [copy.observe]
    : [];
  const primaryNodeCodes = (bundle?.nodeMatches?.primaryNodes || []).map(node => node.nodeCode);
  const supportingNodeCodes = (bundle?.nodeMatches?.supportingNodes || []).map(node => node.nodeCode);
  const relatedNodeCodes = bundle?.nodeMatches?.relatedPublishedNodeCodes || [];
  const manuscriptRefs = (bundle?.sources || []).filter(source => source.sourceType === 'COMPLETED_MANUSCRIPT').map(source => source.sectionCode).filter(Boolean);
  const publishedRefs = (bundle?.sources || []).filter(source => source.sourceType === 'PUBLISHED_CANONICAL_ARTICLE').map(source => source.fragmentCode || source.nodeCode).filter(Boolean);
  const answerIdKey = `${bundle.bundleId}|${normalizedDepth}|${coverageDecision?.status || 'UNKNOWN'}`;
  const epistemicReading = deriveEpistemicReading(bundle,coverageDecision);
  return {
    schemaVersion: 'PHI-OS-QUESTION-SCOPED-KNOWLEDGE-ANSWER-v1.0.0',
    answerId: `KAP-A-v1-${stableHash(answerIdKey)}`,
    question: bundle.question?.text || '',
    normalizedQuestion: bundle.normalization?.searchText || bundle.question?.text || '',
    locale,
    answerMode: 'KNOWLEDGE_ANSWER',
    authorityClass: 'QUESTION_SCOPED_NON_AUTHORITATIVE_PROJECTION',
    coverageStatus: coverageDecision?.status || 'INSUFFICIENT_COVERAGE',
    ...(ptrcOutcome ? {qualityOutcome: ptrcOutcome} : {}),
    groundingBundleId: bundle.bundleId,
    ...(epistemicReading ? {epistemicReading} : {}),
    knowledgeRefs: {
      primaryNodeCodes,
      supportingNodeCodes,
      relatedNodeCodes,
      manuscriptRefs,
      publishedRefs
    },
    content: {
      directAnswer,
      ...((eligible || partialSupported) && structuredAnswerShape(bundle,directAnswer) ? {structuredAnswer:structuredAnswerShape(bundle,directAnswer)} : {}),
      mechanism: eligible ? mechanisms : [],
      whyItMatters: eligible ? whyItMatters : [],
      whatToObserve,
      boundaries: unique(boundaries),
      unknowns,
      relatedKnowledge: relevanceRejected ? [] : relatedKnowledge(bundle, profile.relatedItems)
    },
    generation: {
      generationMode: 'DETERMINISTIC',
      generativeModelUsed: false,
      modelRef: null
    },
    lifecycle: {
      createdAt: now.toISOString(),
      expiresAt: null,
      persistentCaseCreated: false
    },
    governance: {
      publicationStatus: 'NOT_PUBLICATION',
      canonicalAuthorityStatus: 'NONE',
      realityReadingStatus: 'NOT_REALITY_READING'
    }
  };
}

export function composeKapAnswerProjection({ bundle, coverageDecision, depth = DEFAULT_DEPTH, now = new Date() }) {
  bundle=safeGroundingBundle(bundle);
  coverageDecision=coverageDecision&&typeof coverageDecision==='object'?coverageDecision:{status:'INSUFFICIENT_COVERAGE',answerCompositionEligible:false};
  if(!bundle.sources.length)coverageDecision={...coverageDecision,status:'INSUFFICIENT_COVERAGE',answerCompositionEligible:false,shortSupportedAnswerEligible:false};
  bundle=excludeProtectedBookViiSources(bundle);
  if(bundle.bookViiProtectedSourceRejected && !bundle.sources.length) coverageDecision={...coverageDecision,status:'INSUFFICIENT_COVERAGE',answerCompositionEligible:false,shortSupportedAnswerEligible:false,reasonCodes:[...(coverageDecision?.reasonCodes||[]),'PROTECTED_BOOK_VII_SOURCE_REJECTED']};
  if(isBookViiManuscriptRequest(bundle.question?.text)) {
    bundle={bundleId:bundle.bundleId,question:bundle.question,sources:[],unknowns:[{code:'PROTECTED_MANUSCRIPT_ACCESS_DENIED'}]};
    coverageDecision={status:'INSUFFICIENT_COVERAGE',answerCompositionEligible:false,reasonCodes:['PROTECTED_MANUSCRIPT_ACCESS_DENIED']};
  }
  const normalizedDepth = normalizeAnswerDepth(depth);
  const aiEligibility = evaluateKapAiEligibility({ bundle, coverageDecision, depth: normalizedDepth });
  const aiRouting = routeKapAiCost({ eligibility: aiEligibility });
  const answer = composeDeterministicKapAnswer({ bundle, coverageDecision, depth: normalizedDepth, now });
  const relevanceRejected = (coverageDecision?.reasonCodes || []).includes('QUESTION_SOURCE_RELEVANCE_NOT_ESTABLISHED');
  const sources = relevanceRejected || isBookViiManuscriptRequest(bundle.question?.text) ? [] : projectKapSources(bundle, normalizedDepth);
  const boundary = projectKapUnknownBoundary({ bundle, coverageDecision, locale: answer.locale });
  return {
    schemaVersion: 'PHI-OS-ASK-PHIOS-RESPONSE-v1.0.0',
    capability: 'ASK_PHIOS',
    answerDepth: normalizedDepth,
    answer,
    sources,
    boundary,
    coverage: coverageDecision,
    ai: {
      eligibility: aiEligibility,
      routing: aiRouting,
      providerInvoked: false,
      generativeModelUsed: false
    },
    production: {
      independentlyDeliverable: true,
      requiresMcd: false,
      requiresGuidedReading: false,
      requiresRealityJourney: false,
      deterministicFallbackAvailable: true
    },
    governance: {
      knowledgeAuthorityUnchanged: true,
      publicationAuthorityUnchanged: true,
      realityReadingAuthorityUnchanged: true,
      persistentCaseCreated: false,
      upstreamGroundedAnswerConsumed: false
    }
  };
}

export async function runAskPhiosPipeline({ input, request, env = {}, depth = DEFAULT_DEPTH, retrievalOptions = {}, scopeDisposition = 'KNOWLEDGE_QUERY', now = new Date(), freeAskTransportActor = null }) {
  if(isBookViiManuscriptRequest(input?.question)) {
    const bundle={bundleId:'KAP-BOOK-VII-MANUSCRIPT-DENIED',question:{text:input.question,locale:input.locale||'zh-Hans'},sources:[],unknowns:[{code:'PROTECTED_MANUSCRIPT_ACCESS_DENIED'}],retrieval:{}};
    return {...composeKapAnswerProjection({bundle,coverageDecision:{status:'INSUFFICIENT_COVERAGE',answerCompositionEligible:false,reasonCodes:['PROTECTED_MANUSCRIPT_ACCESS_DENIED']},depth,now}),kirR2:{status:'KIR_R2_NOT_APPLIED',applied:false}};
  }
  const grounding = await runKapGroundingPipeline({ input, request, env, retrievalOptions, scopeDisposition });
  const manuscriptAnswerBlocked = (retrievalOptions.source === 'manuscript' || env.PHIOS_MANUSCRIPT_DERIVATIVE_QA === 'true' || env.PHIOS_MANUSCRIPT_TEXT_SCOPE_ENABLED === 'true') && ['UNSUPPORTED_PREDICTION', 'NEEDS_CLARIFICATION', 'COMPARATIVE_EXPLANATION_UNIT_REQUIRED', 'NO_SUPPORTED_ANSWER'].includes(grounding.retrieval?.answerAssessment?.state);
  if (manuscriptAnswerBlocked) grounding.coverageDecision = {...grounding.coverageDecision, status: 'INSUFFICIENT_COVERAGE', answerCompositionEligible: false, shortSupportedAnswerEligible: false, reasonCodes: [...(grounding.coverageDecision.reasonCodes || []), grounding.retrieval.answerAssessment.state]};
  const projection = composeKapAnswerProjection({
    bundle: grounding.groundingBundle,
    coverageDecision: grounding.coverageDecision,
    depth,
    now
  });
  if (grounding.retrieval?.answerAssessment?.state === 'UNSUPPORTED_PREDICTION') {
    projection.answer = {...projection.answer, content:{...projection.answer.content, directAnswer: input?.locale === 'en' ? 'These sources cannot support a guaranteed prediction of a future event. Additional personal information would not establish that certainty.' : '这些来源不能支持对未来事件的确定预测。补充个人资料也不能使这种确定性成立。'}};
  }
  const sourceNativeAnswer = grounding.retrieval?.groundedAnswer;
  const serverIdentityQA=env.PHIOS_ENVIRONMENT==='qa'&&env.PHIOS_MANUSCRIPT_DERIVATIVE_QA==='true';
  const acceptedSourceNativeUnit = (retrievalOptions.source === 'manuscript' || env.PHIOS_MANUSCRIPT_DERIVATIVE_QA === 'true' || env.PHIOS_MANUSCRIPT_TEXT_SCOPE_ENABLED === 'true') && grounding.groundingBundle.sources.length > 0 && grounding.groundingBundle.sources.every(source => source.sourceType === 'COMPLETED_MANUSCRIPT' && (/^[a-f0-9]{64}$/.test(source.sourceAcceptanceDigest || '') || /^[a-f0-9]{64}$/.test(source.sourceScopeAdmissionDigest || '') || (serverIdentityQA&&/^[a-f0-9]{64}$/.test(source.sourceBinaryDigest||'')))) && (grounding.coverageDecision.answerCompositionEligible === true || grounding.coverageDecision.shortSupportedAnswerEligible === true);
  if (acceptedSourceNativeUnit && sourceNativeAnswer?.generativeModelUsed === false && sourceNativeAnswer.text) {
    projection.answer = {...projection.answer, content: {...projection.answer.content, directAnswer: sourceNativeAnswer.text}, generation: {...projection.answer.generation, sourceNativeExtractiveUnitConsumed: true}};
    projection.governance = {...projection.governance, upstreamGroundedAnswerConsumed: true};
  }
  const relevanceEstablished=grounding.coverageDecision?.answerCompositionEligible===true && !projection.answer?.epistemicReading && !grounding.groundingBundle?.sources?.some(s=>s.sourceType==='STRUCTURED_KNOWLEDGE_OBJECT'||s.bookId==='BOOK-7'||s.bookCode==='BOOK-7'||/^KN-B7-/.test(s.nodeCode||''));
  // Facts/source-native units stay deterministic. Only a server-admitted public
  // organization request may consume the shared monthly Free ledger.
  const {kir,freeAskReceipt}=await composePublicEvidenceAnswer({env,question:input?.question||'',locale:input?.locale||'zh-Hans',bundle:grounding.groundingBundle,projection,coverageDecision:grounding.coverageDecision,transportActor:freeAskTransportActor,sourceNativeAnswered:acceptedSourceNativeUnit,eligible:relevanceEstablished,publicFollowUpContext:isVerifiedPublicKnowledgeFollowUp(input?.publicFollowUpContext)?input.publicFollowUpContext:null});
  const kirApplied = kir?.applied === true && kir?.result?.answer?.providerInvoked === true;
  const kirAnswer = kirApplied ? kir.result.answer.text : null;
  const ptrcContract = grounding.intake?.requestContract || null;
  const ptrcStages = ptrcContract ? buildPtrcRetrievalStages(grounding.groundingBundle, ptrcContract) : [];
  const ptrcTrace = ptrcContract ? createPtrcAskTrace({
    contract: ptrcContract,
    route: 'CKA',
    retrievalStages: ptrcStages,
    gateResult: grounding.ptrcQuality,
    answerMode: grounding.ptrcQuality?.outcome === 'SUFFICIENT' ? 'LONG_FORM_ALLOWED' : grounding.ptrcQuality?.outcome === 'PARTIAL' ? 'SHORT_SUPPORTED_ONLY' : 'ABSTAIN_OR_CLARIFY'
  }) : null;
  const answer = kirApplied ? {
    ...projection.answer,
    content: {...projection.answer.content,directAnswer:kirAnswer},
    generation: {...projection.answer.generation,generationMode:kir.result.answer.providerInvoked?'KIR_R2_GROUNDED_AI':'KIR_R2_GROUNDED_DETERMINISTIC',generativeModelUsed:kir.result.answer.providerInvoked,modelRef:kir.result.answer.providerInvoked?freeAskReceipt.model:null}
  } : projection.answer;
  return {
    ...projection,
    answer,
    freeAsk:freeAskReceipt,
    ...(ptrcContract ? {ptrc: {requestContract: ptrcContract, quality: grounding.ptrcQuality, retrievalStages: ptrcStages, trace: ptrcTrace}} : {}),
    kirR2: kirApplied ? {
      status: kir.status,
      schemaVersion: kir.result.schemaVersion,
      evidencePack: kir.result.evidencePack,
      model: kir.result.model,
      guard: kir.result.guard,
      usage: kir.result.usage,
      governance: {
        knowledgeEvidencePackConsumed: kir.result.answer.knowledgeEvidencePackConsumed,
        upstreamGroundedAnswerPresent: kir.result.answer.upstreamGroundedAnswerPresent,
        upstreamGroundedAnswerConsumed: kir.result.answer.upstreamGroundedAnswerConsumed,
        createsKnowledgeAuthority: false
      }
    } : {status:kir?.status||'KIR_R2_NOT_APPLIED',applied:false},
    grounding: {
      answerAssessment: grounding.retrieval?.answerAssessment || null,
      manuscriptScope: retrievalOptions.source === 'manuscript' || env.PHIOS_MANUSCRIPT_DERIVATIVE_QA === 'true' || env.PHIOS_MANUSCRIPT_TEXT_SCOPE_ENABLED === 'true',
      sourceEvidence: (grounding.retrieval?.answerGrounding?.sources || grounding.groundingBundle.sources || []).filter(s=>s.sourceType==='COMPLETED_MANUSCRIPT'||s.projectionKind==='ACCEPTED_KNOWLEDGE_UNIT_NOT_NATIVE_PDF_EXCERPT').map(s=>({sectionCode:s.sectionCode,heading:s.heading||null,bookCode:s.bookCode,sourceVersion:s.sourceVersion,sourceSha256:s.sourceBinaryDigest,sourceAcceptanceSha256:s.sourceAcceptanceDigest,pageRange:s.pageRange,supportRange:s.supportRange||null,projectionKind:s.projectionKind||null})),
      bundleId: grounding.groundingBundle.bundleId,
      retrievalAuthority: grounding.retrieval?.authority || 'KSAR_KNOWLEDGE_ACCESS',
      sourceCount: grounding.groundingBundle.sources.length,
      upstreamGroundedAnswerPresent: grounding.groundingBundle.retrieval.upstreamGroundedAnswerPresent,
      upstreamGroundedAnswerConsumed: projection.answer?.generation?.sourceNativeExtractiveUnitConsumed === true || (kirApplied ? kir.result.answer.upstreamGroundedAnswerConsumed : false),
      groundedEvidencePackConsumed: kirApplied ? kir.result.answer.knowledgeEvidencePackConsumed : false
    },
    governance: {
      ...projection.governance,
      upstreamGroundedAnswerConsumed: projection.answer?.generation?.sourceNativeExtractiveUnitConsumed === true || (kirApplied ? kir.result.answer.upstreamGroundedAnswerConsumed : false),
      groundedEvidencePackConsumed: kirApplied ? kir.result.answer.knowledgeEvidencePackConsumed : false,
      kirR2Applied: kirApplied
    }
  };
}

export const KAP_ANSWER_DEPTHS = Object.freeze(Object.keys(DEPTHS));


// Shared public evidence composition seam. World and Knowledge reuse the same
// KIR gateway, transport actor, admission reader and single monthly SQL ledger.
export async function composePublicEvidenceAnswer({env={},question='',locale='en',bundle={},projection={},coverageDecision={},transportActor=null,sourceNativeAnswered=false,eligible=true,publicFollowUpContext=null,providerOptions={}}={}){
 const executionPolicy=publicAskExecutionPolicy({env});let provider=null;
 if(executionPolicy.providerAllowed&&eligible){try{provider=await createFreeAskPublicProvider({...providerOptions,env,question,locale,bundle,projection,coverageDecision,transportActor,sourceNativeAnswered,publicFollowUpContext});}catch{}}
 const kir=provider?await runKirR2ProductionProjection({question,locale,env,upstreamGroundedAnswer:projection?.answer?.content?.directAnswer||null,upstreamGroundingBundle:{...bundle,sources:freeAskPublicSources(bundle)},provider}):{status:executionPolicy.providerAllowed?'FREE_ASK_DIRECT_OR_UNAVAILABLE':'KNOWLEDGE_BASIC_PROVIDER_PROHIBITED',applied:false};
 return {kir,freeAskReceipt:provider?.freeAskReceipt?.()||{providerCalls:0,providerInvoked:false,model:null,usageState:'NOT_INVOKED'}};
}
