import knowledge from '../../content/interpretation/symbolic/c5-owner-commercial-coordinate-addendum-v1.json';
import {prepareSymbolicReportReview, FORMAL_SYMBOLIC_REVIEW_PROMPT, symbolicReportOutputInstructions} from './symbolic-formal-report-r1.js';

const entries = new Map(knowledge.entries.map(entry => [entry.coordinate, entry]));

function selectedEntries(pack) {
  const projection = pack.confirmedProjection;
  if (pack.method === 'TAROT') {
    return (projection.cards || []).map(card => ({
      entry:entries.get(card.cardId), position:card.position, orientation:card.orientation
    })).filter(selection => selection.entry);
  }
  if (pack.method !== 'I_CHING') return [];
  const primary = projection.primary?.hexagramId;
  const relating = projection.relating?.hexagramId;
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
    unit.evidenceRef === entry.reference && unit.role === role &&
    (unit.linePosition ?? null) === (linePosition ?? null));
  if (!canonical) return undefined;
  return pack.sourceUnits.find(unit => unit.evidenceRef === entry.coordinate &&
    (unit.role ?? 'PRIMARY') === role &&
    (unit.linePosition ?? null) === (linePosition ?? null)) || canonical;
}

// The caller supplies a server-resolved pack. This path grants no execution or publication permission.
export async function prepareCommercialSymbolicReportReview(intake, trustedSourcePack, {prioritizeApprovedKnowledge = false} = {}) {
  const pack = structuredClone(trustedSourcePack);
  const prioritized = new Set();
  for (const selection of selectedEntries(pack)) {
    const {entry} = selection;
    const unit = boundUnit(pack, selection);
    const explanation = entry.localeProjections[pack.language];
    if (!unit || !explanation || (pack.method === 'TAROT' && !unit.sourceText)) {
      throw Error('SYMBOLIC_ENRICHMENT_TRUSTED_BINDING_REQUIRED');
    }
    unit.ownerCommercialKnowledge = {
      version:knowledge.schemaVersion,
      coordinate:entry.coordinate,
      reference:entry.reference,
      originalSource:entry.locator,
      ...(prioritizeApprovedKnowledge ? admittedExplanation(entry, explanation, pack.language) : explanation)
    };
    prioritized.add(unit);
  }
  if (prioritizeApprovedKnowledge && prioritized.size) {
    for (const unit of prioritized) scopeLegacyReadingText(unit);
    pack.narrativePriority = {
      version:'C5-SYMBOLIC-COMMERCIAL-NARRATIVE-1'
    };
  }
  return prepareSymbolicReportReview(intake, pack);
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

function admittedExplanation(entry, explanation, locale) {
  if (!entry.locator.legge) return explanation;
  const {legge, ...locator} = entry.locator;
  if (entry.coordinate !== 'HEXAGRAM-26:L4') return {...explanation, originalSource:locator};
  const comparison = leggeComparison[locale];
  if (!explanation.symbolicMeaning.endsWith(comparison)) {
    throw Error('SYMBOLIC_ENRICHMENT_COMPARATOR_BINDING_DRIFT');
  }
  return {...explanation, originalSource:locator,
    symbolicMeaning:explanation.symbolicMeaning.slice(0, -comparison.length)
  };
}

function commercialNarrativeInstructions(method) {
  const shared = [
    'Answer the customer-confirmed concern as stated, in the order locale. Do not turn it into a generic observation or decision exercise. Preserve the original question exactly, even if it uses another language.',
    'For enriched coordinates, use ownerCommercialKnowledge first for distinctive symbolism, personal meaning and interpretation. Use other admitted commentary where relevant, while keeping source facts, historical interpretation and modern application distinct.',
    'Keep safety, privacy, source, uncertainty and factual limits. Avoid repeatedly listing observations, dates, practical checks or disclaimers. Place concrete choices and action in their own existing chapters.',
    'Write naturally for a customer. Save source provenance and engineering terms for the evidence display. Do not say admitted judgment, canonical witness, or supplied editorial layer in the customer prose.'
  ];
  if (method === 'TAROT') return [...shared,
    'T05 gives each actual card its own imagery, meaning and actual position. T06 synthesizes the spread, T07 addresses the central concern, T08 finds resources, T09 considers choice and acceptance, and T10 offers direction and a personal closing.'
  ];
  return [...shared,
    'I05 explains the primary figure, I07 interprets each actual moving line with its image, I08 explains the relating figure, and I09 synthesizes the transformation. Use I10 for readiness, I11 for trade-offs, and I12 for growth, inner balance and a personal closing.'
  ];
}
export function commercialSymbolicReportOutputInstructions(review) {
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
  return [focused, keyed, ...commercialNarrativeInstructions(method)].filter(Boolean).join('\n');
}
