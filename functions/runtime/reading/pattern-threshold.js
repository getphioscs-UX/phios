/*
 * PHI OS Reading Pattern Threshold
 * File: functions/runtime/reading/pattern-threshold.js
 * Version: 1.0.0
 */

function list(value) {
  return Array.isArray(value) ? value : [];
}

function clamp(value) {
  return Math.max(0, Math.min(1, Number(value) || 0));
}

import { normalizeReadingEvidenceBoundary } from './reading-evidence-boundary.js';

export const PATTERN_THRESHOLD = Object.freeze({
  minimumObservedEvidence: 2,
  minimumReportedExperience: 1,
  minimumGrammarConfidence: 0.55
});

export function assessPatternThreshold(boundary, grammar) {
  const evidence = normalizeReadingEvidenceBoundary(boundary);
  const observedCount = evidence.events.length;
  const experienceCount = list(boundary?.reportedExperience).length;
  const grammarConfidence = clamp(grammar?.confidence);
  const blockers = [];

  if (observedCount < PATTERN_THRESHOLD.minimumObservedEvidence) {
    blockers.push('insufficient_observed_evidence');
  }

  if (experienceCount < PATTERN_THRESHOLD.minimumReportedExperience) {
    blockers.push('insufficient_reported_experience');
  }

  if (!grammar || grammarConfidence < PATTERN_THRESHOLD.minimumGrammarConfidence) {
    blockers.push('insufficient_grammar_confidence');
  }

  // A comparison is not a claim of stability across opportunities.
  const window = evidence.window;
  if (!evidence.comparable || observedCount <= 2 || !window?.complete ||
      window.opportunities !== observedCount || evidence.events.some(event => event.roots.length === 0)) {
    blockers.push('longitudinal_support_unverified');
  }
  return {
    comparable: evidence.comparable,
    established: blockers.length === 0,
    classification: blockers.length === 0
      ? 'primary_pattern'
      : 'possible_reading',
    blockers,
    counts: {
      observedEvidence: observedCount,
      reportedExperience: experienceCount
    },
    grammarConfidence,
    threshold: PATTERN_THRESHOLD
  };
}

export default assessPatternThreshold;
