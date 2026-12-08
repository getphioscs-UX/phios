import acceptedEditorialDelta from './ecr-accepted-personal-editorial-delta-r1.js';
import acceptedGeneral from './ecr-accepted-general-reference-r1.js';
import acceptedPersonal from './ecr-accepted-personal-applications-r2.js';
import {resolveEcrCoordinateFromSolarLongitude} from '../embodied-configuration/ecr-calculation-runtime.js';
import {sha256Stable} from '../interpretation-runtime/mir7-utils.js';
const fail=code=>{throw Object.assign(Error(code),{code,status:409});};
// Preparation-only rule successor. No personal semantic admission is created.
export async function prepareEcrPersonalApplicabilityRules({ir,generalContext,locale}={}){
 if(!['en','zh-Hans'].includes(locale))fail('ECR_PERSONAL_RULE_LANGUAGE_REQUIRED');
 const {digest,...body}=generalContext||{};
 if(!digest||await sha256Stable(body)!==digest||generalContext.locale!==locale||generalContext.sourceAcceptanceSHA256!==acceptedGeneral.acceptance.recordSHA256||generalContext.sourceConfigurationSHA256!==await sha256Stable(ir)||generalContext.sourceCalculationDigest!==ir?.initialization?.calculationDigest)fail('ECR_PERSONAL_RULE_SOURCE_BINDING_REQUIRED');
 const a=ir.initialization.activations;
 if(!Array.isArray(a)||a.length!==26||generalContext.positions?.length!==26)fail('ECR_PERSONAL_RULE_NATIVE_POSITION_SET_REQUIRED');
 const suns=a.filter(x=>x.layer==='PERSONALITY'&&x.bodyCode==='SUN');
 if(suns.length!==1||suns[0].status!=='CALCULATED'||!Number.isFinite(suns[0].eclipticLongitude)||suns[0].eclipticLongitude<0||suns[0].eclipticLongitude>=360)fail('ECR_PERSONAL_RULE_SOLAR_ANCHOR_REQUIRED');
 const anchor=suns[0],coordinate=resolveEcrCoordinateFromSolarLongitude(anchor.eclipticLongitude);
 const ordinal=coordinate.position.grammarIndex,id='GQR'+String(ordinal).padStart(2,'0');
 const record=acceptedGeneral.records.find(r=>r.id===id&&r.family==='GQR');
 if(!record?.text?.[locale]||!record.textSHA256?.[locale])fail('ECR_PERSONAL_RULE_ACCEPTED_TEXT_REQUIRED');
 const text=record.text[locale],textSHA256=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(text))),b=>b.toString(16).padStart(2,'0')).join('');
 if(textSHA256!==record.textSHA256[locale])fail('ECR_PERSONAL_RULE_ACCEPTED_TEXT_CHANGED');
 const gqr={ruleId:'ECR-PERSONAL-SOLAR-GQR-BASELINE-R1',referenceId:id,anchor:{activationId:'PERSONALITY:SUN',instantUTC:anchor.instantUTC,longitude:anchor.eclipticLongitude,calculationDigest:ir.initialization.calculationDigest},grammar:coordinate.grammar,question:coordinate.question,capability:{primary:coordinate.capability.primary,supporting:coordinate.capability.supporting},sourceRefs:record.sourceRefs,text,locale,textSHA256,scope:'SOLAR_ANCHOR_BASELINE_NOT_FULL_26_POSITION_GRAMMAR',conditions:['Exact same subject native Personality Sun and original16-sector resolver','Original primary/supporting capability mapping only; no rank promotion','Owner-accepted baseline symbolic reading, not observed capability or current reality'],forbidden:['Gate/Line substituted for G/Q','Historical Driver affinity imported as personal priority','Solar baseline presented as complete V4.1 personal grammar'],personalUse:{status:'OWNER_ACCEPTED_SOLAR_BASELINE_AND_EXACT_HMA',acceptanceRecord:'ECR-PERSONAL-SOLAR-GQR-BASELINE-HMA-OWNER-ACCEPTANCE-R1-20261207',acceptanceSHA256:'35b2764306f780732ae8daa1ede61c966c2c9d61c05294de4e547bf28761ad15'}};
 const hma=generalContext.positions.map(p=>({ruleId:'ECR-PERSONAL-BASELINE-HMA-R1',activationId:p.activationId,driverId:p.driverId,layer:p.layer,gate:p.gate,line:p.line,A8:p.A8,H:p.configurationId,environmentM:p.environmentMotion,responseM:p.responseMotion,referenceIds:p.referenceIds,pairEditorialState:p.pairEditorialState,calculationDigest:ir.initialization.calculationDigest,sourcePositionRef:'initialization.activations#'+a.findIndex(x=>x.layer+':'+x.bodyCode===p.activationId),instantUTC:a.find(x=>x.layer+':'+x.bodyCode===p.activationId).instantUTC,conditions:['Exact per-position P64→existing environment identity binding','Activation describes baseline subdivision, never current life stage','Only exact accepted pair example; no missing pair composed from similar terms'],personalUse:{status:'OWNER_ACCEPTED_SOLAR_BASELINE_AND_EXACT_HMA',acceptanceRecord:'ECR-PERSONAL-SOLAR-GQR-BASELINE-HMA-OWNER-ACCEPTANCE-R1-20261207',acceptanceSHA256:'35b2764306f780732ae8daa1ede61c966c2c9d61c05294de4e547bf28761ad15'}}));
 const unresolved=[{kind:'FOUR_FACTOR_AND_CROSS_POSITION',state:'UNKNOWN',reason:'No exact qualified factor-to-personal-theme comparison and source-use binding supplied by this port; no inference from same Gate/role labels.'},{kind:'C1_C5_CONTINUITY',state:'UNKNOWN',reason:'Birth configuration is not dated authorized current-reality/continuity evidence. No personal Runtime Owner or current state is assigned.'}];
 const result={version:'ECR-PERSONAL-APPLICABILITY-CONTEXT-R2',locale,sourceConfigurationId:ir.configurationId,sourceConfigurationSHA256:generalContext.sourceConfigurationSHA256,sourceCalculationDigest:ir.initialization.calculationDigest,generalSourceAcceptance:generalContext.sourceAcceptanceSHA256,gqr,hma,references:generalContext.references,unresolved,reviewScope:{solarBaselineAndExactHmaUseAccepted:true,unimplementedRelationsStillRequireQualifiedSourceAndReview:true,accepted41TextsRewritten:false,sourceTextAcceptanceNotPersonalApplicability:true},boundaries:{customerPublicationAllowed:false,paidFullReportContextAdmitted:false,completePaidManuscript:false,personalRealityInferred:false,thirdPartyRightsExpanded:false,originalFiniteModuleGateUnchanged:true},wire:null,providerCalls:0};
 return {...result,digest:await sha256Stable(result)};
}

// Additive exact-text port. Original solar/HMA and finite14 contracts stay intact.
// The example's date/digest is evidence, not a requirement to share a birthday.
export async function selectAcceptedEcrPersonalApplications({ir,personalContext,locale}={}){
 const {digest,...body}=personalContext||{};
 if(!['en','zh-Hans'].includes(locale)||!digest||await sha256Stable(body)!==digest||personalContext.locale!==locale||personalContext.sourceConfigurationSHA256!==await sha256Stable(ir)||personalContext.sourceCalculationDigest!==ir?.initialization?.calculationDigest)fail('ECR_ACCEPTED_PERSONAL_CONTEXT_CHANGED');
 if(acceptedPersonal.acceptance?.scope!=='EXACT_FACT_BOUND_CONDITIONAL_PERSONAL_READING_ONLY'||!acceptedPersonal.acceptance.sha256)fail('ECR_ACCEPTED_PERSONAL_SOURCE_REQUIRED');
 const positions=personalContext.hma,raw=ir.initialization.activations;
 if(positions?.length!==26||raw?.length!==26||new Set(positions.map(p=>p.activationId)).size!==26||new Set(raw.map(p=>p.layer+':'+p.bodyCode)).size!==26||personalContext.generalSourceAcceptance!==acceptedGeneral.acceptance.recordSHA256)fail('ECR_ACCEPTED_PERSONAL_NATIVE_POSITIONS_REQUIRED');
 for(const p of positions){
  const a=raw.find(x=>x.layer+':'+x.bodyCode===p.activationId),driver=ir.driverField?.drivers?.find(d=>d.driverId===p.driverId),bound=[...(driver?.personalityActivation||[]),...(driver?.designActivation||[])].find(x=>x.layer+':'+x.bodyCode===p.activationId),environment=bound?.environment;
  if(!a||a.status!=='CALCULATED'||p.layer!==a.layer||p.gate!==a.p64.gate||p.line!==a.p64.line||p.A8!==a.p64.activationStage||p.instantUTC!==a.instantUTC||!environment||p.H!==environment.ecrConfigurationRef||p.environmentM!==environment.environmentPriorityMotionId||p.responseM!==environment.embodiedResponseMotionId)fail('ECR_ACCEPTED_PERSONAL_POSITION_TRACE_CHANGED');
 }
 const selected=[],unmatched=[];
 for(const record of acceptedPersonal.records){
  const missing=[];
  for(const condition of record.factConditions){
   const position=positions.find(p=>p.activationId===condition.activationId),activation=raw.find(a=>a.layer+':'+a.bodyCode===condition.activationId);
   if(!position||!activation||activation.status!=='CALCULATED'||activation.p64.mappingVersion!==condition.mappingVersion||Object.entries(condition).some(([key,value])=>!['mappingVersion','bodyCode'].includes(key)&&position[key]!==value)||activation.bodyCode!==condition.bodyCode)missing.push(condition.activationId);
  }
  if(missing.length){unmatched.push({id:record.id,reason:'EXACT_POSITION_OR_HMA_CONDITION_NOT_MET',positions:[...new Set(missing)]});continue;}
  const title=record.title[locale],text=record.text[locale],hmRoleClarification=record.hmRoleClarification[locale];
  const binding=JSON.stringify({title,text,hmRoleClarification}),actual=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(binding))),b=>b.toString(16).padStart(2,'0')).join('');
  if(actual!==record.languageBindingSHA256[locale])fail('ECR_ACCEPTED_PERSONAL_LANGUAGE_CHANGED');
  selected.push({id:record.id,sectionId:record.sectionId,title,text,hmRoleClarification,languageBindingSHA256:actual,sourceRefs:record.sourceRefs,conditions:record.conditions,prohibitedInferences:record.prohibitedInferences,
   actualEvidence:record.factConditions.map(c=>({...positions.find(p=>p.activationId===c.activationId),mappingVersion:c.mappingVersion})),acceptance:acceptedPersonal.acceptance,meaningClass:'OWNER_ACCEPTED_EXACT_CONDITIONAL_COMPOSITION',currentRealityEstablished:false});
 }
 const covered=new Set(selected.flatMap(r=>r.actualEvidence.map(p=>p.activationId)));
 const separateQualifiedFactors=positions.filter(p=>!covered.has(p.activationId)).map(p=>({...p,driverRoleRef:'content/embodied-configuration/v4-1/semantic-admission-r2/driver-role-canon-r7-v1.json#'+p.driverId,layerRoleRef:'content/embodied-configuration/v4-1/semantic-admission-r2/personality-design-layer-canon-r7-v1.json#'+p.layer,meaningRefs:p.referenceIds,combinedPersonalConclusion:null}));
 const result={version:'ECR-ACCEPTED-EXACT-PERSONAL-APPLICATION-CONTEXT-R1',locale,sourceConfigurationSHA256:personalContext.sourceConfigurationSHA256,sourceCalculationDigest:personalContext.sourceCalculationDigest,acceptance:acceptedPersonal.acceptance,selected,unmatched,separateQualifiedFactors,qualifiedReferenceUnits:personalContext.references,
  openObservationQuestion:locale==='en'?'In a situation you choose to examine, what actual evidence supports these different responsibilities, and what does not fit?':'在你愿意核对的一件事中，这些不同职责分别有何实际依据？也可以记录不符合的部分。',
  boundaries:{acceptedExactPersonalUse:true,parametricUnmatchedMeaningAdmitted:false,gateLinePersonalityProseCreated:false,currentRuntimeStateAssigned:false,completeTenChapterBody:false,fullPaidPublicationAllowed:false,originalFinite14GateUnchanged:true},wire:null,providerCalls:0};
 return {...result,digest:await sha256Stable(result)};
}

// Exact author-text preparation only. Original14 and exact16 matchers are unchanged.
export async function selectAcceptedEcrEditorialDelta({ir,personalContext,locale}={}){
 const prior=await selectAcceptedEcrPersonalApplications({ir,personalContext,locale});
 if(acceptedEditorialDelta.acceptance.scope!=='EXACT_CONDITIONAL_AUTHOR_MANUSCRIPT_PREPARATION_NOT_FULL_PUBLICATION'||!acceptedEditorialDelta.acceptance.sha256)fail('ECR_EDITORIAL_DELTA_USE_REQUIRED');
 const positions=personalContext.hma,raw=ir.initialization.activations,selected=[],unmatched=[];
 for(const record of acceptedEditorialDelta.records){
  const missing=record.dependencies.filter(d=>{const p=positions.find(x=>x.activationId===d.activationId),a=raw.find(x=>x.layer+':'+x.bodyCode===d.activationId);return !p||!a||a.p64.mappingVersion!==d.mappingVersion||a.bodyCode!==d.bodyCode||['driverId','layer','gate','line','H','environmentM','responseM','A8'].some(k=>p[k]!==d[k]);});
  if(missing.length){unmatched.push({id:record.id,reason:'EXACT_SEMANTIC_OR_LITERAL_DEPENDENCY_NOT_MET',positions:missing.map(x=>x.activationId)});continue;}
  const family=acceptedEditorialDelta.families.find(f=>f.id===record.relationFamily);if(!family)fail('ECR_EDITORIAL_RELATION_SOURCE_REQUIRED');
  const text=record.text[locale],hash=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(text))),b=>b.toString(16).padStart(2,'0')).join('');
  if(hash!==record.textSHA256[locale])fail('ECR_EDITORIAL_DELTA_TEXT_CHANGED');
  selected.push({id:record.id,relationFamily:family.id,title:record.title[locale],text,textSHA256:hash,proposedSections:record.proposedSections,sourceRefs:record.sourceRefs,applicability:record.scope,relationForm:family.relationReading[locale],reuseCondition:family.reuseCondition,actualEvidence:record.dependencies.map(d=>({...positions.find(p=>p.activationId===d.activationId),mappingVersion:d.mappingVersion,bodyCode:d.bodyCode})),acceptance:acceptedEditorialDelta.acceptance,meaningClass:'BOUNDED_ORIGINAL_AUTHOR_COMPOSITION_PREPARATION',currentRealityEstablished:false});
 }
 const covered=new Set([...prior.selected,...selected].flatMap(r=>r.actualEvidence.map(p=>p.activationId)));
 const result={version:'ECR-COMBINED-EXACT-AUTHOR-PREPARATION-R1',locale,sourceConfigurationSHA256:prior.sourceConfigurationSHA256,sourceCalculationDigest:prior.sourceCalculationDigest,previousExact16:prior.selected,selected,unmatched,separateQualifiedFactors:prior.separateQualifiedFactors.filter(p=>!covered.has(p.activationId)),openObservationQuestion:prior.openObservationQuestion,qualifiedReferenceUnits:prior.qualifiedReferenceUnits,acceptance:acceptedEditorialDelta.acceptance,boundaries:{original14Unchanged:true,original16Unchanged:true,arbitraryParametricRelationAllowed:false,full65ReadingDutiesPassed:false,fullPaidPublicationAllowed:false,currentRuntimeStateAssigned:false},wire:null,providerCalls:0};
 return {...result,digest:await sha256Stable(result)};
}
