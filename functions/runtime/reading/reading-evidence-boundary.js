/*
 * PHI OS Reading Evidence Boundary
 * File: functions/runtime/reading/reading-evidence-boundary.js
 * Version: 1.0.0
 */
import {
  READING_EVIDENCE_CLASSES,
  evidencePermission
} from './reading-evidence-contract.js';

function list(value) {
  return Array.isArray(value) ? value : [];
}

function cleanText(value) {
  return typeof value === 'string'
    ? value.replace(/<[^>]*>/g, '').replace(/\s+/g, ' ').trim()
    : '';
}

function uniqueText(values) {
  const output = [];
  const seen = new Set();

  for (const value of list(values)) {
    const text = cleanText(value);
    const key = text.toLocaleLowerCase();
    if (!text || seen.has(key)) continue;
    seen.add(key);
    output.push(text);
  }

  return output;
}

// Text can veto a proposed classification. It cannot establish an event,
// its identity or the independence of two sources. Keep ambiguous scope intact.
function classify(text, proposed) {
  const negated = /从未|没|未|并非|不曾|不再|不批准|不允许|无变化|没有|\b(no|never|not|nothing|without|neither|nobody)\b|n['’]t\b/i.test(text);
  if (/不确定|不清楚|未必|并非没有|不是没有|可能|\b(uncertain|unsure|perhaps|maybe|might|not sure)\b|[?？]/i.test(text)
    || (negated && /但是?|然而|却|不过|\b(but|yet|however)\b/i.test(text))) return 'uncertain';
  if (/(没|未|不曾).{0,4}(看见|看到|观察到|听到)|(?:never|not|n['’]t|no)\s+(?:see|saw|observe|observed|witness|record|evidence)/i.test(text)) return 'unobserved';
  if (negated) return 'negative';
  if (/模拟|仿真|\bsimulat/i.test(text)) return 'simulation';
  if (/如果|假如|假设|要是|\b(if|would|could|hypothetical)\b/i.test(text)) return 'hypothesis';
  if (/希望|想要|愿望|\b(wish|hope|want)\b/i.test(text)) return 'wish';
  if (/计划|打算|准备|决定|\b(plan|intend|decided|planning)\b/i.test(text)) return 'plan';
  if (/将会|预计|预测|明天|下周|\b(will|expect|tomorrow|predict)\b/i.test(text)) return 'prediction';
  return proposed || 'uncertain';
}

function day(value) {
  if (!/^\d{4}-\d\d-\d\d$/.test(value)) return false;
  const date = new Date(value);
  return Number.isFinite(+date) && date.toISOString().startsWith(value);
}

function project(value) {
  const raw = list(value.statements);
  const rows = raw.length ? raw : list(value.observedEvidence).map(text => ({text}));
  const statements = [], byId = new Map(), invalid = new Set();
  const window = value.window ? {from: cleanText(value.window.from), to: cleanText(value.window.to),
    opportunities: value.window.opportunities, complete: value.window.complete === true} : null;
  for (const input of rows) {
    const s = {};
    for (const key of ['statementId','eventId','sourceId','rootId','period','subject','object','unit','supersedes','text']) {
      s[key] = cleanText(input?.[key]);
    }
    s.kind = classify(s.text, cleanText(input?.kind));
    // Existing direct records have no sourceKind. Explicit non-event
    // provenance cannot become evidence, even with an asserted confirmation.
    s.sourceKind = cleanText(input?.sourceKind ?? 'direct');
    s.confirmed = input?.confirmed === true &&
      ['direct','witness','record'].includes(s.sourceKind) &&
      !input?.methodRef && !input?.simulationRef && !input?.modelGenerated;
    s.dependsOn = list(input?.dependsOn).map(cleanText);
    if (s.statementId && byId.has(s.statementId)) {
      if (JSON.stringify(byId.get(s.statementId)) === JSON.stringify(s)) continue;
      invalid.add(s.statementId);
    }
    statements.push(s);
    byId.set(s.statementId,s);
    if (s.supersedes && s.confirmed) invalid.add(s.supersedes);
    if (!s.confirmed || !s.statementId || !s.eventId || !s.sourceId || !s.rootId ||
        !s.subject || !s.object || !s.unit || !s.text || !day(s.period) ||
        (window && (!day(window.from) || !day(window.to) || s.period < window.from || s.period > window.to)) ||
        !['action','outcome','observation'].includes(s.kind)) invalid.add(s.statementId);
  }

  // Resolve only acyclic chains whose entire support is still present.
  const accepted = new Set(), groups = new Map();
  for (const s of statements) {
    if (invalid.has(s.statementId)) continue;
    const group = groups.get(s.eventId) || [];
    group.push(s);
    groups.set(s.eventId,group);
  }
  for (const group of groups.values()) {
    if (group.some(s => ['period','subject','object','unit','kind'].some(k => s[k] !== group[0][k]))) {
      for (const s of group) invalid.add(s.statementId);
    }
  }
  const waiting = new Map(), remaining = new Map(), queue = [];
  for (const s of statements) {
    if (invalid.has(s.statementId)) continue;
    remaining.set(s,s.dependsOn.length);
    if (!s.dependsOn.length) queue.push(s);
    for (const key of s.dependsOn) {
      if (!waiting.has(key)) waiting.set(key,[]);
      waiting.get(key).push(s);
    }
  }
  for (const s of queue) {
    accepted.add(s.statementId);
    for (const child of waiting.get(s.statementId) || []) {
      remaining.set(child,remaining.get(child)-1);
      if (!remaining.get(child)) queue.push(child);
    }
  }
  const events = [];
  for (const group of groups.values()) {
    const live = group.filter(s => accepted.has(s.statementId));
    if (!live.length) continue;
    const {eventId,subject,object,period,unit,kind,text} = live[0];
    events.push({eventId,subject,object,period,unit,kind,text,
      statements:live.map(s => s.statementId), roots:[...new Set(live.map(s => s.rootId))]});
  }
  const counterEvidence = uniqueText(value.counterEvidence);
  const conflict = list(value.counterEvidence).length > 0 || value.conflict === true ||
    statements.some(s => s.kind === 'counterexample');
  const comparable = !conflict && events.length >= 2 &&
    events.every(e => ['subject','object','unit','kind'].every(k => e[k] === events[0][k])) &&
    new Set(events.map(e => e.period)).size === events.length;
  return {statements,events,window,counterEvidence,conflict,comparable,
    observedEvidence:events.map(e => e.text)};
}

export function normalizeReadingEvidenceBoundary(value = {}) {
  return {
    ...project(value),
    reportedExperience: uniqueText(value.reportedExperience),
    interpretation: uniqueText(value.interpretation),
    professionalAssessment: uniqueText(value.professionalAssessment),
    aiInterpretation: uniqueText(value.aiInterpretation),
    unknownReality: uniqueText(value.unknownReality)
  };
}

export function allowedEvidenceFor(boundary, operation) {
  const source = normalizeReadingEvidenceBoundary(boundary);
  const fieldMap = {
    observedEvidence: READING_EVIDENCE_CLASSES.OBSERVED,
    reportedExperience: READING_EVIDENCE_CLASSES.EXPERIENCE,
    interpretation: READING_EVIDENCE_CLASSES.INTERPRETATION,
    professionalAssessment: READING_EVIDENCE_CLASSES.PROFESSIONAL,
    aiInterpretation: READING_EVIDENCE_CLASSES.AI_INTERPRETATION,
    unknownReality: READING_EVIDENCE_CLASSES.UNKNOWN
  };

  return Object.entries(fieldMap).flatMap(([field, evidenceClass]) => {
    const permission = evidencePermission(evidenceClass);
    if (permission[operation] !== true) return [];

    return source[field].map(statement => ({
      statement,
      evidenceClass,
      source: field
    }));
  });
}

export function buildReadingEvidenceAudit(boundary) {
  const source = normalizeReadingEvidenceBoundary(boundary);

  return {
    counts: {
      observedEvidence: source.observedEvidence.length,
      reportedExperience: source.reportedExperience.length,
      interpretation: source.interpretation.length,
      professionalAssessment: source.professionalAssessment.length,
      aiInterpretation: source.aiInterpretation.length,
      unknownReality: source.unknownReality.length
    },
    patternSources: allowedEvidenceFor(source, 'maySupportPattern'),
    regionSources: allowedEvidenceFor(source, 'maySupportRegion'),
    configurationSources: allowedEvidenceFor(
      source,
      'maySupportConfiguration'
    ),
    navigationSources: source.events.map(({eventId,roots,text})=>({
      eventId, roots, statement:text, evidenceClass:READING_EVIDENCE_CLASSES.OBSERVED
    })),
    excludedFromInference: [
      ...source.interpretation.map(statement => ({
        statement,
        evidenceClass: READING_EVIDENCE_CLASSES.INTERPRETATION
      })),
      ...source.professionalAssessment.map(statement => ({
        statement,
        evidenceClass: READING_EVIDENCE_CLASSES.PROFESSIONAL
      })),
      ...source.aiInterpretation.map(statement => ({
        statement,
        evidenceClass: READING_EVIDENCE_CLASSES.AI_INTERPRETATION
      })),
      ...source.unknownReality.map(statement => ({
        statement,
        evidenceClass: READING_EVIDENCE_CLASSES.UNKNOWN
      }))
    ]
  };
}

export default {
  normalizeReadingEvidenceBoundary,
  allowedEvidenceFor,
  buildReadingEvidenceAudit
};
