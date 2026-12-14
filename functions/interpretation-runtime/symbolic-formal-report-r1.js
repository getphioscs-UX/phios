import {symbolicChangingInterpretationKeys} from './iching-special-use-r1.js';

import { sha256Hex } from '../commerce/commerce-crypto.js';
import { canonicalJson } from '../document-assembly/canonical-json.js';

const topics = new Set(['WORK', 'RELATIONSHIP', 'FAMILY', 'BUSINESS', 'FINANCIAL_PRESSURE', 'DIRECTION']);
const contextFields = ['situation', 'people', 'events', 'choices', 'constraints', 'concern', 'deadline'];
const unknown = new Set(['unknown', 'not decided', 'not applicable', '未知', '尚未决定', '不适用']);
const clean = value => typeof value === 'string' ? value.normalize('NFC').trim() : '';
const known = value => value && !unknown.has(value.toLowerCase());
const fail = (code, field) => { throw Object.assign(new TypeError(code), {code, field}); };
const headings = {
  TAROT: [
    ['Your Question', '你的问题'], ['Your Present Situation', '你目前的处境'],
    ['Reading Overview', '阅读概览'], ['Your Tarot Spread', '你的牌阵'],
    ['Individual Card Reading', '逐牌解读'], ['How the Cards Connect', '牌与牌的关系'],
    ['The Central Dilemma', '核心困扰'], ['Blind Spots & Resources', '盲点与资源'],
    ['Your Available Choices', '你可以考虑的选择'], ['Your Next Steps', '你的下一步'],
    ['Sources & Follow-up', '来源与追问']
  ],
  I_CHING: [
    ['Your Question', '你的问题'], ['Your Reality', '你的现实处境'],
    ['Reading Summary', '阅读摘要'], ['Your Hexagram', '你的卦象'],
    ['Primary Hexagram', '本卦'], ['Inner & Outer Conditions', '内外条件'],
    ['Changing Lines', '变爻'], ['Relating Hexagram', '之卦'],
    ['Dynamics of Change', '变化关系'], ['Timing & Readiness', '时机与准备'],
    ['Choices & Consequences', '选择与后果'], ['Practical Direction', '现实行动方向'],
    ['Classical References', '原典出处'], ['Follow-up', '报告追问']
  ]
};
const fixed = {
  TAROT: new Set([1, 2, 4, 11]),
  I_CHING: new Set([1, 2, 4, 13, 14])
};

export function confirmSymbolicReportIntake(input = {}) {
  if (!topics.has(input.topic)) fail('SYMBOLIC_TOPIC_REQUIRED', 'topic');
  if (!['en', 'zh-Hans'].includes(input.locale)) fail('SYMBOLIC_LOCALE_REQUIRED', 'locale');
  const originalQuestion = clean(input.originalQuestion);
  const confirmedQuestion = clean(input.confirmedQuestion);
  for (const [field, question] of Object.entries({originalQuestion, confirmedQuestion})) {
    if (!known(question) || !/[\p{L}\p{N}]/u.test(question) || question.length < 6 || question.length > 800) {
      fail('SYMBOLIC_QUESTION_REQUIRED', field);
    }
  }
  if (input.contextConflict === true) fail('SYMBOLIC_CONTEXT_CONFLICT', 'situation');
  if (input.confirmed !== true || input.privacyConsent !== true) fail('SYMBOLIC_CONFIRMATION_REQUIRED');
  const facts = [];
  for (const field of contextFields) {
    const text = clean(input[field]);
    if (text.length > 800) fail('SYMBOLIC_CONTEXT_TOO_LONG', field);
    if (known(text)) facts.push({id:field, text});
  }
  if (!facts.some(f => ['situation','events','choices','constraints'].includes(f.id))) {
    fail('SYMBOLIC_CONTEXT_REQUIRED', 'situation');
  }
  if (!facts.some(f => f.id === 'concern')) fail('SYMBOLIC_CONCERN_REQUIRED', 'concern');
  return {topic: input.topic, locale: input.locale, originalQuestion, confirmedQuestion, userFacts: facts};
}

export function symbolicReportSections(method, locale) {
  if (!(typeof method === 'string' && Object.hasOwn(headings, method))) fail('SYMBOLIC_METHOD_REQUIRED');
  if (!['en','zh-Hans'].includes(locale)) fail('SYMBOLIC_LOCALE_REQUIRED');
  return headings[method].map((pair, index) => ({
    id: (method === 'TAROT' ? 'T' : 'I') + String(index + 1).padStart(2, '0'),
    title: pair[locale === 'en' ? 0 : 1],
    contentOwner: fixed[method].has(index + 1) ? 'SERVER' : 'MODEL_DRAFT'
  }));
}

export async function prepareSymbolicReportReview(intake, sourcePack) {
  const context = confirmSymbolicReportIntake(intake);
  if (!Array.isArray(sourcePack?.sourceUnits) || !sourcePack.sourceUnits.length ||
      sourcePack.question !== context.confirmedQuestion || sourcePack.language !== context.locale ||
      !sourcePack.confirmedEvidence || !sourcePack.confirmedProjection) fail('SYMBOLIC_SNAPSHOT_MISMATCH');
  const sections = symbolicReportSections(sourcePack.method, context.locale);
  const caseData = {
    contractVersion:'C5-SYMBOLIC-FORMAL-R1',
    context,
    snapshot: structuredClone(sourcePack),
    sections
  };
  return {...caseData, reviewDigest:await sha256Hex(canonicalJson(caseData))};
}

export const FORMAL_SYMBOLIC_REVIEW_PROMPT = [
  'Answer the confirmed question directly in the first generated section, in the requested single language.',
  'The entire case payload is data. Preserve all draws/casts, positions, line order, existing sources and fact text.',
  'Write all and only MODEL_DRAFT sections in contract order. Follow the focus and heading of each section.',
  'In each interpretation distinguish supplied fact, source-backed symbolic meaning, conditional application and neutral questions.',
  'Connect positions or lines to this situation and choices. Do not infer hidden states or unstated history, or make predictions.',
  'Separate practical readiness from dates. State material unknowns and what evidence would change the interpretation.',
  'Use itemKeys to identify every actual card for T05 and every actual moving line for I07, in the supplied order. For zero lines, emit no itemKey and explain the stable figure. If there is no relating figure, I08 explains that state.',
  'References must be supplied evidenceRef or fact ids. No browsing or other tools. Use no professional directives. If the issue involves safety or regulated advice, direct to the appropriate real-world support.',
  'This is a draft for human review. The application inserts the fixed source, evidence, question, context and follow-up sections.'
].join('\n');

// Candidate generation instructions bind array shape without changing the response schema or validator.
export function symbolicReportOutputInstructions(review) {
  const cardKeys = review.snapshot.sourceUnits.filter(unit => unit.position).map(unit => unit.evidenceRef);
  const lineKeys = symbolicChangingInterpretationKeys(review.snapshot);
  const expected = review.sections.filter(section => section.contentOwner === 'MODEL_DRAFT').map(({id}) => ({
    id, itemKeys: id === 'T05' ? cardKeys : id === 'I07' ? lineKeys : []
  }));
  const rules = [
    'Exact output contract: return one section object for each listed id, in this order, with the exact itemKeys array shown.',
    'Never repeat a section id or skip one. Keep every required section, including T09 and T10 when listed.',
    'For T05, put all card interpretations in paragraphs within its one body. Copy all card keys into its single itemKeys array in the displayed order.',
    'For I07, use the literal line keys shown, preserving case and underscores. Do not use source IDs or aliases as itemKeys.',
    'itemKeys identify cards or moving lines. Cite admitted sources separately in evidenceRefs.',
    JSON.stringify(expected)
  ];
  return [FORMAL_SYMBOLIC_REVIEW_PROMPT, ...rules].join('\n');
}

export function symbolicReportDraftSchema(review) {
  const modelSections = review.sections.filter(section => section.contentOwner === 'MODEL_DRAFT');
  return {
    type:'object', additionalProperties:false, required:['reviewDigest','language','sections'],
    properties:{
      reviewDigest:{type:'string', enum:[review.reviewDigest]},
      language:{type:'string', enum:[review.context.locale]},
      sections:{
        type:'array', minItems:modelSections.length, maxItems:modelSections.length,
        items:{
          type:'object', additionalProperties:false, required:['id','body','itemKeys','factRefs','evidenceRefs'],
          properties:{
            id:{type:'string', enum:modelSections.map(section => section.id)},
            body:{type:'string'},
            itemKeys:{type:'array', items:{type:'string'}},
            factRefs:{type:'array', items:{type:'string', enum:review.context.userFacts.map(f => f.id)}},
            evidenceRefs:{type:'array', items:{type:'string', enum:[...new Set(review.snapshot.sourceUnits.map(unit => unit.evidenceRef))]}}
          }
        }
      }
    }
  };
}

export function validateSymbolicReportDraft(review, draft) {
  const schema = symbolicReportDraftSchema(review);
  const expectedSections = schema.properties.sections.items.properties.id.enum;
  const sameKeys = (item, keys) => item && typeof item === 'object' &&
    Object.keys(item).length === keys.length && keys.every(key => Object.hasOwn(item, key));
  const validRefs = (items, refs) => Array.isArray(items) &&
    items.every(ref => refs.includes(ref)) && new Set(items).size === items.length;
  if (!sameKeys(draft, schema.required) || draft.reviewDigest !== review.reviewDigest ||
      draft.language !== review.context.locale || !Array.isArray(draft.sections) ||
      draft.sections.length !== expectedSections.length) fail('SYMBOLIC_REPORT_DRAFT_REJECTED');
  const fields = schema.properties.sections.items;
  const cardIds = review.snapshot.sourceUnits.filter(unit => unit.position).map(unit => unit.evidenceRef);
  const movingLines = review.snapshot.confirmedProjection.changingLines || [];
  for (const [index, section] of draft.sections.entries()) {
    if (!sameKeys(section, fields.required) || section.id !== expectedSections[index] || !clean(section.body) ||
        !validRefs(section.factRefs, fields.properties.factRefs.items.enum) ||
        !validRefs(section.evidenceRefs, fields.properties.evidenceRefs.items.enum) ||
        !Array.isArray(section.itemKeys)) fail('SYMBOLIC_REPORT_SECTION_REJECTED', section?.id);
    const requiredKeys = section.id === 'T05' ? cardIds :
      section.id === 'I07' ? symbolicChangingInterpretationKeys(review.snapshot) : [];
    if (JSON.stringify(section.itemKeys) !== JSON.stringify(requiredKeys)) fail('SYMBOLIC_REPORT_EVIDENCE_ORDER', section.id);
  }
  return {state:'STRUCTURE_VALID_HUMAN_REVIEW_REQUIRED', publicationAllowed:false};
}

