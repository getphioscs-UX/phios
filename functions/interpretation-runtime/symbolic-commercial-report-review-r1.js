import {applyIChingSpecialUse} from './iching-special-use-r1.js';
import editorialStandard from '../../content/production/symbolic-method/c5-r3-editorial-quality-standard-v1.json';
import {prepareBaselineQaPack} from './symbolic-source-bound-qa-r1.js';
import {canonicalJson} from '../document-assembly/canonical-json.js';
import {sha256Hex} from '../commerce/commerce-crypto.js';
import {prepareSymbolicNarrativePack, upgradeSymbolicNarrativePack} from './symbolic-personalized-narrative-r2.js';
import {symbolicReportDraftSchema} from './symbolic-formal-report-r1.js';
import {tarotKeyedResponseSchema} from './symbolic-tarot-keyed-output-contract-r1.js';
import knowledge from '../../content/interpretation/symbolic/c5-owner-commercial-coordinate-addendum-v1.json';
import {prepareSymbolicReportReview, FORMAL_SYMBOLIC_REVIEW_PROMPT, symbolicReportOutputInstructions} from './symbolic-formal-report-r1.js';

const entries = new Map(knowledge.entries.map(entry => [entry.coordinate, entry]));

// Newly reviewed positive-orientation text cannot silently become a reversed meaning.
// Historical six-coordinate decisions retain their original scope.
function permittedTarotEntry(card) {
  const entry = entries.get(card.cardId);
  const orientations = entry?.c4Admission?.orientationScope;
  return orientations && !orientations.includes(card.orientation) ? undefined : entry;
}

function selectedEntries(pack, {omitUnchangedRelating = false} = {}) {
  const projection = pack.confirmedProjection;
  if (pack.method === 'TAROT') {
    return (projection.cards || []).map(card => ({
      entry:permittedTarotEntry(card), position:card.position, orientation:card.orientation
    })).filter(selection => selection.entry);
  }
  if (pack.method !== 'I_CHING') return [];
  const primary = projection.primary?.hexagramId;
  const relating = omitUnchangedRelating && !projection.changingLines?.length
    ? null : projection.relating?.hexagramId;
  return [
    {entry:entries.get(primary), role:'PRIMARY'},
    ...(projection.changingLines || []).map(linePosition => ({
      entry:entries.get(primary + ':L' + linePosition), role:'PRIMARY', linePosition
    })),
    {entry:entries.get(relating), role:'RELATING'}
  ].filter(selection => selection.entry);
}

function boundUnit(pack, {entry,position,orientation,role,linePosition}) {
  if (position) return pack.sourceUnits.find(unit =>
    unit.evidenceRef === entry.coordinate && unit.position?.positionId === position.positionId &&
    unit.position.order === position.order && unit.orientation === orientation);
  const canonical = pack.sourceUnits.find(unit =>
    unit.evidenceRef === (entry.versionedSource?.archivalReference || entry.reference) && unit.role === role &&
    (unit.linePosition ?? null) === (linePosition ?? null));
  if (!canonical) return undefined;
  return pack.sourceUnits.find(unit => unit.evidenceRef === entry.coordinate &&
    (unit.role ?? 'PRIMARY') === role &&
    (unit.linePosition ?? null) === (linePosition ?? null)) || canonical;
}

// The caller supplies a server-resolved pack. This path grants no execution or publication permission.
export async function prepareCommercialSymbolicReportReview(intake, trustedSourcePack, {prioritizeApprovedKnowledge = false,excludeLicensedCourses = false} = {}) {
  const pack = structuredClone(trustedSourcePack);
  const prioritized = new Set();
  for (const selection of selectedEntries(pack,{omitUnchangedRelating:prioritizeApprovedKnowledge})) {
    const {entry} = selection;
    const unit = boundUnit(pack, selection);
    const explanation = entry.localeProjections[pack.language];
    if (!unit || !explanation || (pack.method === 'TAROT' && !unit.sourceText)) {
      throw Error('SYMBOLIC_ENRICHMENT_TRUSTED_BINDING_REQUIRED');
    }
    const versioned = entry.versionedSource;
    if (versioned?.replaceModelQuotation) {
      // Work only on this request's clone. The canonical digital witness and saved reading remain immutable.
      const matching = pack.sourceUnits.filter(source =>
        (source.role ?? 'PRIMARY') === (selection.role ?? 'PRIMARY') &&
        (source.linePosition ?? null) === (selection.linePosition ?? null) &&
        [versioned.archivalReference, entry.coordinate].includes(source.evidenceRef));
      for (const source of matching) {
        source.sourceText = versioned.preferredText;
        source.sourceId = versioned.preferredSourceId;
        source.provenance = {edition:versioned.parallelWitness.edition,
          volume:versioned.parallelWitness.volume, sourceUrl:versioned.parallelWitness.sourceUrl,
          witnessSha256:versioned.parallelWitness.witnessSha256,
          archivalWitnessReference:versioned.archivalReference, sourceCorrectionRevision:versioned.revision};
        if (source.evidenceRef === versioned.archivalReference) source.evidenceRef = entry.reference;
        // The old depth prose is not permission to carry its damaged quotation into this request.
        if (source.content) source.content = {symbolicMeaning:explanation.symbolicMeaning};
        if (source.sourceBindings) source.sourceBindings = {reference:entry.reference, sourceId:versioned.preferredSourceId};
      }
    }
    unit.ownerCommercialKnowledge = {
      version:knowledge.schemaVersion,
      coordinate:entry.coordinate,
      reference:entry.reference,
      originalSource:entry.locator,
      ...(prioritizeApprovedKnowledge ? admittedExplanation(entry, explanation, pack.language) : explanation)
    };
    if(excludeLicensedCourses){delete unit.ownerCommercialKnowledge.licensedCourseInterpretation;delete unit.ownerCommercialKnowledge.courseUse;}
    prioritized.add(unit);
  }
  if (prioritizeApprovedKnowledge && prioritized.size) {
    for (const unit of prioritized) scopeLegacyReadingText(unit);
    pack.narrativePriority = {
      version:'C5-SYMBOLIC-COMMERCIAL-NARRATIVE-1'
    };
  }
  return prepareSymbolicReportReview(intake, applyIChingSpecialUse(pack));
}
function scopeLegacyReadingText(unit) {
  // The stored SourcePack remains the archival witness; this clone is the model input.
  if (unit.position) delete unit.positionPrompt;
  if (unit.content && typeof unit.content === 'object') {
    for (const field of ['constructiveExpressionOrMovement','whatToObserve','reflectionQuestions']) {
      delete unit.content[field];
    }
  }
}

const leggeComparison = {
  en:" Legge's note reads it as early precaution before the horns develop.",
  'zh-Hans':'Legge 的注以尚未长成的角与早期防护解释此象。'
};
// Existing 2026-12-04 Owner permission, received by C4 with the six-coordinate
// manifest. Possession/labels alone do not admit another course or coordinate.
const coursePermissions=Object.freeze({
 lesson8:{coordinate:'HEXAGRAM-26',id:'16eE17BqJJNUWTU0HOfkapHrsmfaxAL76',sha256:'098ee651ada6a0dc3460998881ce129e6668af12ddda4fd7eaf2a28b1077f13f'},
 lesson5:{coordinate:'HEXAGRAM-14',id:'16gXoQb-s85_Yw0TGLwHSDKtySStUE98d',sha256:'7f9512015bd9344f60f10fd02dd48b8927f16b4c35e14f38be25845574cb64a2'}
});

function admittedExplanation(entry, explanation, locale) {
  const {licensedCourseInterpretation:_course,...classicalExplanation}=explanation;
  const {legge,course:_courseLocator,...locator}=entry.locator;
  const permission=coursePermissions[_courseLocator],source=knowledge.courses?.[_courseLocator];
  const courseAllowed=permission?.coordinate===entry.coordinate&&source?.id===permission.id&&source?.sha256===permission.sha256;
  const admitted=courseAllowed?{...classicalExplanation,licensedCourseInterpretation:_course,
   courseUse:{approvalRef:'OWNER_2026_12_04_SIX_COORDINATE_SPECIFIC_COURSE_USE',sourceId:source.id,sha256:source.sha256,coordinate:entry.coordinate,
    scope:'SPECIFIED_EDITORIAL_EXTRACTION_PRIVATE_READING_AND_DELIVERED_FOLLOWUP_ONLY',publicCoursePdfAllowed:false}}:classicalExplanation;
  if (!legge||entry.coordinate !== 'HEXAGRAM-26:L4') return {...admitted,originalSource:locator};
  const comparison = leggeComparison[locale];
  if (!explanation.symbolicMeaning.endsWith(comparison)) {
    throw Error('SYMBOLIC_ENRICHMENT_COMPARATOR_BINDING_DRIFT');
  }
  return {...admitted, originalSource:locator,
    symbolicMeaning:explanation.symbolicMeaning.slice(0, -comparison.length)
  };
}

function commercialNarrativeInstructions(method) {
  const shared = [
    'Answer the customer-confirmed concern as stated, in the order locale. Do not turn it into a generic observation or decision exercise. Preserve the original question exactly, even if it uses another language.',
    'For enriched coordinates, use ownerCommercialKnowledge first for distinctive symbolism, personal meaning and interpretation. Use other admitted commentary where relevant, while keeping source facts, historical interpretation and modern application distinct.',
    'Keep safety, privacy, source, uncertainty and factual limits. Avoid repeatedly listing observations, dates, practical checks or disclaimers. Place concrete choices and action in their own existing chapters.',
    'Give the shared symbolic/factual boundary once. Preserve a necessary uncertainty where it changes the interpretation, but do not restart every chapter with source validation, missing-fact inventories or a bounded-experiment checklist. Do not infer biography, intentions or future events.',
    'Develop the actual admitted image and meaning before personal application. A generic role, stage label, capacity check or open question cannot replace the supplied card or line interpretation. Do not invent imagery or commentary absent from the supplied sources.',
    'Write naturally for a customer. Save source provenance and engineering terms for the evidence display. Do not say admitted judgment, canonical witness, or supplied editorial layer in the customer prose.'
  ];
  if (method === 'TAROT') return [...shared,
    'T03 answers the confirmed question directly. T05 gives each actual card its own admitted imagery, meaning and actual position. T06 explains how these specific cards work together instead of repeating T05. T07 develops the central symbolic tension; T08 develops a distinct blind spot or resource supported by the cards. T09 compares the stated choices and trade-offs. T10 gives a personal closing and a proportionate next step without repeating the chapter summaries.'
  ];
  return [...shared,
    'I03 answers the confirmed question directly. I05 develops the primary figure and its supplied judgment/image; I06 explains the actual inner/outer trigram relation. I07 interprets every actual moving line through its concrete admitted line image and commentary before applying its position to this question: a generic six-stage label is not a line reading. I08 explains the actual relating figure without treating it as a predicted outcome. I09 synthesizes the specific change without repeating I05-I08. I10 addresses timing/readiness only as supported, without inventing dates. I11 compares the stated choices and trade-offs. I12 develops growth, inner balance and a personal closing, rather than another observation checklist.'
  ];
}
export function commercialSymbolicReportOutputInstructions(review) {
  if(review.snapshot.specialUseRule)return symbolicReportOutputInstructions(review)+"\nSPECIAL USE: I07 interprets only "+review.snapshot.specialUseRule.coordinate+" as the principal reading under the named approved rule. Preserve all six lines as structural evidence, not six independent principal conclusions. I05/I06/I08 preserve primary, trigrams and relating figure; I09-I12 connect the special rule to confirmed facts without forecasts.";
  if (review.snapshot.narrativePriority?.version !== 'C5-SYMBOLIC-COMMERCIAL-NARRATIVE-1') {
    return symbolicReportOutputInstructions(review);
  }
  const method = review.snapshot.method;
  const formal = method === 'TAROT'
    ? FORMAL_SYMBOLIC_REVIEW_PROMPT.split('\n').filter(line => !line.startsWith('Use itemKeys')).join('\n')
    : symbolicReportOutputInstructions(review);
  const focused = formal.replace(
    'In each interpretation distinguish supplied fact, source-backed symbolic meaning, conditional application and neutral questions.',
    'Distinguish supplied facts, source-backed symbolism and conditional personal application. Use focused questions only when they deepen understanding.'
  );
  const keyed = method === 'TAROT'
    ? 'Use the required keyed section object and T05 card slots from the strict schema. The server supplies section IDs and ordered itemKeys.'
    : '';
  return [focused,keyed,...commercialNarrativeInstructions(method),'Owner-accepted editorial standard '+editorialStandard.approvalRef+' is a quality reference, never a fixed answer. Generate independently from this customer question, immutable draw and confirmed facts.',...editorialStandard.rules,...Object.entries(editorialStandard.contracts[method].duties).map(([id,duty])=>id+': '+duty)].filter(Boolean).join('\n');
}
const purchasedMethods = {
  'COM-READING-TAROT-FULL':'TAROT',
  'COM-READING-ICHING-FULL':'I_CHING'
};
const contextFields = ['situation','people','events','choices','constraints','deadline'];
const isDigest = value => typeof value === 'string' && /^[a-f0-9]{64}$/.test(value);
const supplied = value => typeof value === 'string' && value.trim().length > 0;
const expired = value => !Number.isFinite(Date.parse(value)) || Date.parse(value) <= Date.now();
const refuse = code => { throw Object.assign(new TypeError(code), {code, status:403}); };

// verifiedSnapshot and paidContextGrant are issued by the authenticated server order and Context owners.
export async function preparePurchasedSymbolicReportReview(input, {excludeLicensedCourses=false}={}) {
  return preparePurchasedReview(input, false, {excludeLicensedCourses});
}

export async function preparePurchasedSymbolicSourceBoundQaReview(input) {
  return preparePurchasedReview(input, true);
}

async function preparePurchasedReview({
  verifiedSnapshot:snapshot, savedRecord, paidContextGrant:grant, trustedDepthSupplement = null, ...unexpected
} = {}, sourceBoundQa, {excludeLicensedCourses=false}={}) {
  if (Object.keys(unexpected).length) refuse('C5_PURCHASED_SERVER_INPUT_ONLY');
  const reading = savedRecord?.reading;
  const method = purchasedMethods[snapshot?.productId];
  const locale = snapshot?.reportPresentation?.reportLocale;
  if (snapshot?.version !== 'C5_SYMBOLIC_ORDER_SNAPSHOT_V1' || !method ||
      !['en','zh-Hans'].includes(locale) || snapshot.reportPresentation.reportLanguageMode !== 'SINGLE' ||
      ![snapshot.ownerAccountId,snapshot.readingId,snapshot.artifactId].every(supplied) ||
      !isDigest(snapshot.bindingDigest) || !isDigest(snapshot.evidenceDigest) ||
      (snapshot.retentionExpiresAt != null && expired(snapshot.retentionExpiresAt)) ||
      !reading || savedRecord.readingId !== snapshot.readingId || savedRecord.artifactId !== snapshot.artifactId ||
      savedRecord.methodCode !== method || reading.methodCode !== method) {
    refuse('C5_PURCHASED_SNAPSHOT_REQUIRED');
  }
  const {bindingDigest,...binding} = snapshot;
  const evidence = {
    schemaVersion:reading.schemaVersion,methodCode:method,question:reading.question,
    drawEvidence:reading.drawEvidence,projection:reading.projection,sourceVersions:reading.sourceVersions||{},
    readingIrProjection:reading.readingIrProjection||null,publicReadingView:reading.publicReadingView||null,
    contextConsent:reading.contextConsent||null
  };
  if (await sha256Hex(canonicalJson(binding)) !== bindingDigest ||
      await sha256Hex(canonicalJson(evidence)) !== snapshot.evidenceDigest) {
    refuse('C5_PURCHASED_SNAPSHOT_EVIDENCE_MISMATCH');
  }
  if (grant?.schemaVersion !== 'C5_PAID_SYMBOLIC_CONTEXT_V1' ||
      grant.purpose !== 'SYMBOLIC_PAID_PERSONAL_READING' ||
      ![grant.purchaseId,grant.orderId,grant.authorityRef,grant.contextReference?.recordId].every(supplied) ||
      !isDigest(grant.authorityDigest) || !isDigest(grant.contextReference?.digest) ||
      !Number.isSafeInteger(grant.contextReference.version) || grant.contextReference.version < 1 ||
      grant.methodCode !== method || grant.snapshotBindingDigest !== bindingDigest ||
      !['ownerAccountId','productId','readingId','artifactId'].every(field => grant[field] === snapshot[field]) ||
      grant.reportPresentation?.reportLocale !== locale || grant.reportPresentation?.reportLanguageMode !== 'SINGLE' ||
      grant.confirmation?.contextConfirmed !== true || grant.confirmation.privacyConsent !== true ||
      !supplied(grant.confirmation.reportPurposeConsentRef) ||
      grant.retention?.revocationState !== 'ACTIVE' || expired(grant.retention.expiresAt) ||
      grant.originalQuestion !== reading.question || !supplied(grant.confirmedQuestion) ||
      !supplied(grant.topic) || !supplied(grant.concern) ||
      !grant.facts || typeof grant.facts !== 'object' || Array.isArray(grant.facts) ||
      Object.entries(grant.facts).some(([field,value]) => !contextFields.includes(field) || typeof value !== 'string')) {
    refuse('C5_PAID_CONTEXT_GRANT_REQUIRED');
  }
  const view = reading.publicReadingView;
  if (method === 'I_CHING') requirePurchasedDepth(view, reading.projection, trustedDepthSupplement, locale);
  else if (trustedDepthSupplement !== null) refuse('C5_PURCHASED_DEPTH_MISMATCH');
  const basePack = await prepareSymbolicNarrativePack({method,publicView:view,depthSupplement:trustedDepthSupplement},{locale});
  if (basePack.question !== reading.question ||
      canonicalJson(basePack.confirmedEvidence) !== canonicalJson(reading.drawEvidence) ||
      canonicalJson(basePack.confirmedProjection) !== canonicalJson(reading.projection)) {
    refuse('C5_PURCHASED_SAVED_VIEW_MISMATCH');
  }
  const projection = basePack.confirmedProjection;
  const expected = method === 'TAROT'
    ? projection.cards.length : 1 + projection.changingLines.length + Number(projection.changingLines.length > 0);
  if (!sourceBoundQa && (selectedEntries(basePack,{omitUnchangedRelating:true}).length !== expected || expected < 1)) {
    refuse('C5_PURCHASED_SOURCEPACK_NOT_ADMITTED');
  }
  const intake = {
    topic:grant.topic,concern:grant.concern,locale,originalQuestion:grant.originalQuestion,
    confirmedQuestion:grant.confirmedQuestion,confirmed:true,privacyConsent:true,...grant.facts
  };
  const qa = sourceBoundQa ? await prepareBaselineQaPack(basePack) : null;
  const pack = await upgradeSymbolicNarrativePack({...qa?.pack ?? basePack,question:grant.confirmedQuestion.normalize('NFC').trim()});
  const review = sourceBoundQa ? await prepareSymbolicReportReview(intake,pack) : await prepareCommercialSymbolicReportReview(intake,pack,{prioritizeApprovedKnowledge:true,excludeLicensedCourses});
  const originalSchema = symbolicReportDraftSchema(review);
  const schema = method === 'TAROT' ? tarotKeyedResponseSchema(review,originalSchema,{cardSlots:true}) : originalSchema;
  return {review,schema,...(qa?{sourceUse:qa.sourceUse,providerExecutionAuthorized:false}:{}),instructions:commercialSymbolicReportOutputInstructions(review),
    binding:{orderId:grant.orderId,purchaseId:grant.purchaseId,snapshotBindingDigest:bindingDigest,
      contextReference:structuredClone(grant.contextReference),authorityDigest:grant.authorityDigest},
    publicationAllowed:false};
}

function requirePurchasedDepth(view, projection, supplement, locale) {
  const saved = view?.hierarchy?.find(layer => layer.id === 'SYMBOLIC_INTERPRETATION')?.data?.depthInterpretation;
  const primary = projection?.primary?.hexagramId;
  const positions = projection?.changingLines;
  const depth = supplement?.depth;
  if (!primary || !Array.isArray(positions) || saved?.status !== 'AVAILABLE' ||
      supplement?.status !== 'AVAILABLE' || supplement.locale !== locale ||
      supplement.readingProjectionCode !== projection.projectionCode ||
      depth?.hexagram?.coordinate !== primary || !Array.isArray(depth.lines) ||
      depth.lines.length !== positions.length || !Array.isArray(saved.lines) || saved.lines.length !== positions.length) {
    refuse('C5_PURCHASED_DEPTH_MISMATCH');
  }
  const matches = (fresh,prior,coordinate) => fresh?.coordinate === coordinate && prior?.coordinate === coordinate &&
    supplied(fresh.interpretationId) && fresh.interpretationId === prior.interpretationId &&
    fresh.content && prior.humanApproved === true &&
    Array.isArray(fresh.provenance?.sourceClaimRefs) && fresh.provenance.sourceClaimRefs.length > 0 &&
    canonicalJson(fresh.provenance) === canonicalJson(prior.provenance);
  if (!matches(depth.hexagram,saved.hexagram,primary) ||
      !positions.every((position,index) => depth.lines[index]?.linePosition === position &&
        matches(depth.lines[index],saved.lines.find(line => line.linePosition === position),primary+':L'+position))) {
    refuse('C5_PURCHASED_DEPTH_MISMATCH');
  }
}
