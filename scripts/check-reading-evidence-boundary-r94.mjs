import assert from 'node:assert/strict';
import {checkHistorical,fixture} from './lib/reading-r94-acceptance.mjs';
import {readRuntimeRuleFirst} from '../functions/runtime/reading/rule-reading.js';
import {resolveComparison} from '../functions/runtime/reading/navigation-readiness.js';

// Run every original assertion with its unmodified dependencies first.
checkHistorical('scripts/check-reading-evidence-boundary.mjs');
async function inspect(observedEvidence,extra={},modify=()=>{}){
 const scope=fixture({locale:'en',evidenceBoundary:{observedEvidence,...extra}});
 if(observedEvidence.length===3)Object.assign(scope.input.evidenceBoundary.window,{to:'2026-01-03',opportunities:3,complete:true});
 modify(scope);
 const comparison=await resolveComparison({resolveReadingScope:()=>scope},null,scope.input);
 return readRuntimeRuleFirst(scope.input,{comparison,outputLanguage:'en'});
}
const events=['Reviewed the draft.','Reviewed the draft again.','Reviewed the edited draft.'];
const established=await inspect(events);
assert.equal(established.navigationReadiness.ready,true);
assert.equal(established.patternAssessment.established,true);
assert.deepEqual(established.patternAssessment.counts,{observedEvidence:3,reportedExperience:1});
assert.equal(established.integratedReading.primaryPattern.classification,'primary_pattern');
assert.equal(established.evidenceAudit.patternSources.length,events.length+1);
const unknowns=['触发条件仍未建立。','反向证据仍未建立。','依赖关系仍未建立。','期望转变仍未建立。'];
const localized=await inspect(events,{unknownReality:unknowns,aiInterpretation:['An AI-generated causal explanation.']});
assert.deepEqual(localized.evidenceBoundary.unknownReality,[
 'Trigger condition remains unestablished.','Counter-evidence remains unestablished.',
 'Dependency remains unestablished.','Desired transition remains unestablished.'
]);
assert.equal(localized.integratedReading.unknownReality.some(x=>/[\u3400-\u9fff]/u.test(x)),false);
assert.equal(localized.navigationReadiness.ready,true);
assert(!localized.evidenceAudit.patternSources.some(x=>['unknown_reality','ai_interpretation'].includes(x.evidenceClass)));
const interpretation=await inspect([],{reportedExperience:[],interpretation:['I may be failing.'],unknownReality:['Actual financial position is unknown.']});
assert.equal(interpretation.patternAssessment.established,false);
assert.equal(interpretation.evidenceAudit.patternSources.length,0);
assert(interpretation.runtimeRegions.every(r=>r.status==='not_established'));
const noFocus=await inspect(events,{},scope=>{delete scope.input.runtimeEntry.desiredDirection;});
assert.equal(noFocus.navigationReadiness.requirements.directionRequired,true);
assert(noFocus.navigationReadiness.advisories.includes('direction_not_established'));
const single=await inspect(events.slice(0,1),{reportedExperience:[]});
for(const note of ['pattern_not_established','insufficient_reported_experience'])assert(single.navigationReadiness.advisories.includes(note));
for(const result of [interpretation,noFocus,single,await inspect(events,{},scope=>{scope.revoked=true;})]){
 assert.equal(result.navigationReadiness.ready,false);
 assert.equal(result.navigationReadiness.capabilities.generalObservation,true);
 assert.equal(result.navigationReadiness.capabilities.compare,false);
 assert.deepEqual(result.navigationHandoff.availablePaths,[]);
}
console.log('PASS R9.4C reading sources, interpretation, translation, limited observation, missing focus and revocation');
