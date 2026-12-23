/*
 * PHI OS Reading Navigation Readiness Boundary
 * File: functions/runtime/reading/navigation-readiness.js
 * Version: 1.1.0
 */

function cleanText(value) {
  return typeof value === 'string'
    ? value.replace(/<[^>]*>/g, '').replace(/\s+/g, ' ').trim()
    : '';
}

function list(value) {
  return Array.isArray(value) ? value : [];
}

import { normalizeReadingEvidenceBoundary } from './reading-evidence-boundary.js';

function hasDirection(readingInput) {
  const entry = readingInput?.runtimeEntry || {};
  const direction = entry.desiredTransition || entry.desiredDirection || {};

  return Boolean(cleanText(
    direction.summary ||
    direction.statement ||
    direction.rawStatement ||
    readingInput?.reconstruction?.direction?.summary ||
    readingInput?.reconstruction?.direction?.nextDirection
  ));
}

function hasBoundedFocus(readingInput) {
  return hasDirection(readingInput) || Boolean(cleanText(
    readingInput?.reconstruction?.primaryArc ||
    readingInput?.primaryArc
  ));
}


// Scope resolution is a request-local server dependency. No HTTP field can
// supply it. Real cases stay closed pending permission, method and carrier review.
const resolved = new WeakSet();
const positiveVersion = n => Number.isSafeInteger(n) && n > 0;

export function stopped(input) {
  return input?.consent?.revoked === true || input?.consent?.stop === true ||
    input?.consent?.allowed === false || input?.permissionStatus === 'REVOKED' ||
    (input?.permissionExpiresAt != null && !(new Date(input.permissionExpiresAt).getTime() > Date.now()));
}

export async function resolveComparison(data, request, input) {
  if (stopped(input) || stopped(input?.reading) || typeof data?.resolveReadingScope !== 'function') return null;
  const {runtimeEntityId, runtimeEntryId} = input;
  let scope;
  try {
    scope = await data.resolveReadingScope({request,runtimeEntityId,runtimeEntryId,purpose:'COMPARE'});
  } catch { return null; }
  const canonical = scope?.input;
  const rec = canonical?.reconstruction;
  const gate = rec?.readingGate;
  const entry = canonical?.runtimeEntry;
  const boundary = canonical?.evidenceBoundary;
  const focus = entry?.desiredTransition?.summary || entry?.desiredDirection?.summary;
  if (!scope || scope.allowed !== true || scope.revoked !== false || scope.fictional !== true ||
      scope.purpose !== 'COMPARE' || !cleanText(scope.revision) ||
      !Number.isSafeInteger(scope.expiresAt) || scope.expiresAt <= Date.now() ||
      scope.gateSource !== 'reconstruction' || gate?.allowed !== true || gate.status !== 'ready' ||
      canonical.schemaVersion !== 'phi-os.reading-input.v1' || stopped(canonical) ||
      runtimeEntityId !== canonical.runtimeEntityId || runtimeEntryId !== canonical.runtimeEntryId ||
      !positiveVersion(rec.reconstructionVersion) || rec.reconstructionVersion !== gate.reconstruction_version ||
      !positiveVersion(rec.evidenceVersion) || rec.evidenceVersion !== entry?.evidenceVersion ||
      !cleanText(focus) || focus !== scope.focus || !boundary?.window ||
      !Array.isArray(boundary.statements) || boundary.statements.some(s => s?.subject !== runtimeEntityId) ||
      list(rec.counterEvidence).length || list(entry.counterEvidence).length) return null;

  if (canonical.interpretationPolicy?.evidenceBeforeInterpretation !== true ||
      canonical.interpretationPolicy?.preserveUnknownReality !== true ||
      (gate.expiresAt != null && !(new Date(gate.expiresAt).getTime() > Date.now()))) return null;
  if (input.reading) {
    const r = input.reading, h = r.navigationHandoff;
    if (r.runtimeEntityId !== runtimeEntityId || r.runtimeEntryId !== runtimeEntryId ||
        stopped(r) || r.status === 'stale_dependency' || r.navigationReadiness?.ready !== true ||
        (r.expiresAt != null && !(new Date(r.expiresAt).getTime() > Date.now())) ||
        h?.runtimeEntityId !== runtimeEntityId || h.runtimeEntryId !== runtimeEntryId ||
        h.navigationReady !== true || h.revision !== scope.revision || h.expiresAt <= Date.now() ||
        !Number.isSafeInteger(h.expiresAt) || h.expiresAt > scope.expiresAt ||
        h.evidenceVersion !== rec.evidenceVersion || h.reconstructionVersion !== rec.reconstructionVersion ||
        h.desiredDirection !== focus) return null;
  } else if (input.reconstruction?.readingGate?.allowed !== true ||
      input.reconstruction.readingGate.status !== 'ready' ||
      input.reconstruction.reconstructionVersion !== rec.reconstructionVersion ||
      input.reconstruction.evidenceVersion !== rec.evidenceVersion ||
      input.reconstruction.readingGate.reconstruction_version !== rec.reconstructionVersion ||
      input.runtimeEntry?.evidenceVersion !== rec.evidenceVersion ||
      (input.runtimeEntry?.desiredTransition?.summary || input.runtimeEntry?.desiredDirection?.summary) !== focus) {
    return null;
  }
  const result = {input:canonical,revision:scope.revision,expiresAt:scope.expiresAt,
    evidenceVersion:rec.evidenceVersion,reconstructionVersion:rec.reconstructionVersion};
  resolved.add(result);
  return result;
}

export function isCurrentComparison(scope,input) {
  return resolved.has(scope) && scope.input === input && scope.expiresAt > Date.now();
}

export function assessNavigationReadiness({
  comparison,
  readingInput,
  boundary,
  patternAssessment,
  primaryRegion,
  confidence,
  language = 'en'
}) {
  const blockers = [];
  const advisories = [];
  const evidence = normalizeReadingEvidenceBoundary(boundary);
  const observedCount = evidence.events.length;
  const experienceCount = list(boundary?.reportedExperience).length;
  const directionEstablished = hasDirection(readingInput);
  const boundedFocusEstablished = hasBoundedFocus(readingInput);

  if (!patternAssessment?.established) {
    advisories.push('pattern_not_established');
  }

  if (observedCount < 2) {
    blockers.push('insufficient_observed_evidence');
  }

  if (!evidence.comparable) blockers.push('comparison_unverified');

  if (experienceCount < 1) {
    advisories.push('insufficient_reported_experience');
  }

  if (!boundedFocusEstablished) {
    blockers.push('navigation_focus_not_established');
  } else if (!directionEstablished) {
    advisories.push('direction_not_established');
  }

  if (!primaryRegion) {
    advisories.push('runtime_region_not_established');
  }

  if (!directionEstablished) blockers.push('explicit_direction_required');
  if (!isCurrentComparison(comparison,readingInput)) blockers.push('comparison_scope_required');
  const ready = blockers.length === 0;
  const score = Math.max(0, Math.min(1,
    (Number(confidence) || 0) * 0.55 +
    (patternAssessment?.established ? 0.2 : 0) +
    (directionEstablished ? 0.15 : 0) +
    (primaryRegion ? 0.1 : 0)
  ));

  const reason = ready
    ? language === 'zh'
      ? advisories.length
        ? '本次读取已达到最低证据门槛；现实导航可以先采用观察路径，同时保留尚未确认的方向或 Runtime 区域。'
        : '本次读取已达到最低证据门槛，并建立了明确方向；可以进入有边界的现实导航。'
      : advisories.length
        ? 'The Reading meets the minimum evidence threshold. Navigation may begin with an observation-first path while the direction or Runtime Region remains unresolved.'
        : 'The Reading meets the minimum evidence threshold and has an explicit direction, so bounded Navigation may begin.'
    : language === 'zh'
      ? '本次读取尚未达到进入现实导航所需的证据与方向门槛。'
      : 'The Reading does not yet meet the evidence and direction thresholds required for Navigation.';

  return {
    ready,
    observationPrompt: language === 'zh'
      ? '最近一次实际发生了什么？有哪些情况仍未核实？'
      : 'What happened on the last occasion, and what remains unverified?',
    capabilities: {
      clarify:true, limitedReading:evidence.statements.length > 0, generalObservation:true,
      compare:ready, confirmPlan:false, execute:false, recordObservation:false
    },
    ...(ready ? {revision:comparison.revision, expiresAt:comparison.expiresAt,
      evidenceVersion:comparison.evidenceVersion,reconstructionVersion:comparison.reconstructionVersion} : {}),
    score: Number(score.toFixed(2)),
    reason,
    blockers,
    advisories,
    requirements: {
      minimumObservedEvidence: 2,
      minimumReportedExperience: 1,
      patternEstablished: patternAssessment?.established === true,
      patternRequiredForObservation: false,
      reportedExperienceEstablished: experienceCount >= 1,
      reportedExperienceRequiredForObservation: false,
      boundedFocusEstablished,
      directionEstablished,
      directionRequired: true,
      runtimeRegionEstablished: Boolean(primaryRegion),
      runtimeRegionRequired: false
    },
    navigationMode: ready
      ? advisories.length > 0
        ? 'observation_first'
        : 'bounded_transition'
      : 'blocked'
  };
}

export default assessNavigationReadiness;
