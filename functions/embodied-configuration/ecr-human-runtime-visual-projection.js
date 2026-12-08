import {ECR_V41_AUTHORITIES} from './ecr-v41-authorities.generated.js';
const bridge=ECR_V41_AUTHORITIES['content/embodied-configuration/ecr-p64-environment-bridge-v1.json'];
const environments=ECR_V41_AUTHORITIES['content/embodied-configuration/ecr-environment-first-configuration-v1.json'];
// Each layer consumes the same calculated activation identities; no legacy selector.
export function projectEcrCurrentLayerEvidence(ir){
 const source=new Map(ir.initialization.activations.map(a=>[a.layer+':'+a.bodyCode,a]));
 const rows=ir.driverField.drivers.flatMap(d=>[...d.personalityActivation,...d.designActivation].filter(a=>a.status==='CALCULATED').map(a=>{
  const n=source.get(a.layer+':'+a.bodyCode);
  if(!n||n.status!=='CALCULATED'||n.eclipticLongitude!==a.eclipticLongitude||n.p64.gate!==a.p64.gate||n.p64.line!==a.p64.line||a.environment?.p64?.gate!==n.p64.gate)throw Error('ECR_VISUAL_ACTIVATION_LINEAGE_MISMATCH');
  return {activationId:a.layer+':'+a.bodyCode,layer:a.layer,bodyCode:a.bodyCode,driverId:d.driverId,environment:a.environment,activationStage:n.p64.activationStage};
 }));
 const semantic=(prefix)=>(ir.semanticDepth||[]).filter(s=>s.customerSurfaceAllowed===true).flatMap(s=>(s.semanticCoordinates||[]).filter(c=>new RegExp('^'+prefix+'[0-9]+$').test(c)).map(value=>({value,sourceRef:s.semanticUnitId,layer:s.snapshotType,bodyCode:s.bodyCode})));
 const mechanical=(key)=>rows.map(r=>({value:key==='driverId'?r.driverId:key==='activationStage'?r.activationStage:r.environment[key],sourceRef:r.activationId,layer:r.layer,bodyCode:r.bodyCode})).filter(r=>r.value!=null);
 return [['CC12',[],'V41_CONTEXT_PERSONAL_SELECTOR_NOT_EMITTED'],['G16',semantic('G'),'ADMITTED_COMPOSITION_NOT_AVAILABLE'],['Q16',semantic('Q'),'ADMITTED_COMPOSITION_NOT_AVAILABLE'],['R9',semantic('R'),'ADMITTED_COMPOSITION_NOT_AVAILABLE'],['D12',mechanical('driverId'),null],['M8',mechanical('environmentPriorityMotionId'),null],['H64',mechanical('ecrConfigurationRef'),null],['A8',mechanical('activationStage'),null]].map(([layerId,evidence,reason])=>({layerId,status:evidence.length?'SOURCE_BOUND':'UNKNOWN',evidence,unknownReason:evidence.length?null:reason,sourceConfigurationId:ir.configurationId,calculationDigest:ir.initialization.calculationDigest,personalConclusionCreated:false}));
}
export function projectEcrHumanRuntimeVisual(ir,locale='en'){
 if(ir?.schemaVersion!=='PHI-OS-ECR-HUMAN-RUNTIME-CONFIGURATION-v4.1')throw Error('ECR_V41_IR_REQUIRED');
 const labels=locale==='zh-Hans'?['载体','体验','表达','行动','身份','反馈']:['Carrier','Experience','Expression','Agency','Identity','Feedback'];
 return {schemaVersion:'PHI-OS-ECR-MANDALA-PROJECTION-v4.1',locale,projectionId:ir.configurationId,calculationDigest:ir.initialization.calculationDigest,layerEvidence:projectEcrCurrentLayerEvidence(ir),sectors:bridge.entries.map(s=>{const e=environments.entries.find(e=>e.configurationId===s.ecrConfigurationRef);return {...s,label:locale==='zh-Hans'?e.chineseNameZhHans:e.canonicalName};}),markers:ir.initialization.activations.filter(a=>a.status==='CALCULATED').map(a=>({longitude:a.eclipticLongitude,layer:a.layer,bodyCode:a.bodyCode,gate:a.p64.gate,line:a.p64.line,activationStage:a.p64.activationStage})),pipeline:labels,continuity:locale==='zh-Hans'?['稳定','适应','维护','恢复','漂移','重组']:['Stability','Adaptation','Maintenance','Recovery','Drift','Reorganization'],currentReality:ir.currentReality.status,drivers:ir.driverField.drivers.map(d=>({driverId:d.driverId,status:d.status,bodies:d.bodyBinding})),boundaries:{rendererRecalculates:false,rendererCreatesMeaning:false,currentStateInferred:false}};
}
