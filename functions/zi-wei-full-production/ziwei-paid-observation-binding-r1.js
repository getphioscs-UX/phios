import {resolveReportObservationTime,toMethodTargetContext} from '../method-production-activation/report-observation-time.js';
import {resolveZiweiLiveTargetContext} from './ziwei-live-target-context-runtime.js';
// Pure method adapter over the existing shared temporal owner. The caller must
// supply a server-owned generatedAt; this module never reads a clock or guesses
// a birth timezone. The returned targetContext is the existing immutable order
// input. No readiness, payment, Provider or publication permission is issued.
export function bindZiweiPaidObservationRequest({observationRequest,generatedAt}={}){
 if(!observationRequest||!['NOW','CUSTOM'].includes(observationRequest.mode))throw Object.assign(Error('ZWR_EXPLICIT_OBSERVATION_REQUEST_REQUIRED'),{code:'ZWR_EXPLICIT_OBSERVATION_REQUEST_REQUIRED',status:422});
 if(String(observationRequest.requestedTarget?.question||'').trim())throw Object.assign(Error('ZWR_OBSERVATION_QUESTION_BINDING_REQUIRED'),{code:'ZWR_OBSERVATION_QUESTION_BINDING_REQUIRED',status:422});
 const snapshot=resolveReportObservationTime({...observationRequest,generatedAt});
 const targetContext=resolveZiweiLiveTargetContext({...toMethodTargetContext(snapshot),source:observationRequest.mode==='CUSTOM'?'CUSTOMER_EDITED':'DEVICE_DEFAULT'});
 return Object.freeze({methodInputs:Object.freeze({targetContext}),observationSnapshot:snapshot,providerCalls:0,commercialAdmission:false});
}
