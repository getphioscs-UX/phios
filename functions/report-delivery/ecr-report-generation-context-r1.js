import {selectAcceptedEcrEditorialDelta} from './ecr-personal-applicability-r1.js';
import {prepareEcrPersonalApplicabilityRules,selectAcceptedEcrPersonalApplications} from './ecr-personal-applicability-r1.js';
import acceptedGeneral from './ecr-accepted-general-reference-r1.js';
import environmentGeneral from '../../content/embodied-configuration/ecr-environment-first-configuration-v1.json';
import driverBindingGeneral from '../../content/embodied-configuration/ecr-planetary-driver-binding-v1.json';
import accepted from './ecr-accepted-editorial-source-r1.js';
import policy from '../../content/embodied-configuration/v4-1/semantic-admission-r2/composition-policy.json';
import evidence from '../../content/embodied-configuration/v4-1/semantic-admission-r2/operational-tag-evidence-r7-v1.json';
import {resolveEcrReusableModules} from '../embodied-configuration/ecr-semantic-composition-r2.js';
import {buildEcrDeepReadingR2} from '../ecr-full-report/ecr-deep-reading-r2.js';
import {sha256Stable} from '../interpretation-runtime/mir7-utils.js';
import {prepareOpenAIStructuredRequest} from '../personal-reading/narrative/narrative-provider.js';
const fail=code=>{throw Object.assign(Error(code),{code,status:409});};

// Source preparation only, using the original resolver and request builder.
// This does not dispatch, create an order, change a gate or admit a paid body.
export async function buildEcrReportGenerationContext({ir,subjectBinding,locale,sectionIds,explicitBackground=null}={}){
 if(!['zh-Hans','en'].includes(locale))fail('ECR_REPORT_LANGUAGE_REQUIRED');
 if(!subjectBinding?.ownerAccountId||!subjectBinding.personId||!Number.isSafeInteger(subjectBinding.personVersion)||subjectBinding.personVersion<1||!subjectBinding.inputDigest)fail('ECR_REPORT_SUBJECT_BINDING_REQUIRED');
 if(!Array.isArray(sectionIds)||!sectionIds.length||new Set(sectionIds).size!==sectionIds.length||sectionIds.some(id=>!/^SEC-(0[1-9]|10)$/.test(id)))fail('ECR_REPORT_SECTION_SCOPE_REQUIRED');
 const resolved=await resolveEcrReusableModules({ir,modules:accepted.modules,policy,tagEvidence:Array.isArray(evidence)?evidence:evidence.entries||evidence.evidence||evidence.records,locale,context:'BASELINE_CONFIGURATION_READING'});
 const native=buildEcrDeepReadingR2({ir,locale,reviewMode:true});
 const sections=sectionIds.map(sectionId=>{
  const section=native.sections.find(s=>s.id===sectionId.slice(4)&&!s.interactive);if(!section)fail('ECR_REPORT_NATIVE_SECTION_REQUIRED');
  const editorial=resolved.selected.filter(s=>accepted.modules.find(m=>m.moduleId===s.moduleId).sectionId===section.id).map(s=>{
   const m=accepted.modules.find(m=>m.moduleId===s.moduleId);
   return {...s,calculationDependencies:m.calculationDependencies,referenceUse:m.referenceUse,rightsScope:m.rightsScope,applicabilityConditions:m.applicabilityConditions};
  });
  // Missing applicable combination is a technical/source-scope result, not a
  // request for the Human to resubmit already supplied material.
  if(Number(section.id)>=4&&!editorial.length)fail('ECR_REPORT_APPROVED_MODULE_NOT_APPLICABLE_'+sectionId);
  return {sectionId,nativeSource:{semanticStatus:section.semanticStatus,content:section.semanticStatus==='SOURCE_PROJECTION'?section.content:null,sourceSections:section.predecessors},approvedConditionalEditorial:editorial,
   basisState:editorial.length?'FINITE_ACCEPTED_CONDITIONAL_EDITORIAL':'EXISTING_STRUCTURAL_SOURCE',nativeGateChanged:false};
 });
 const pack={version:'ECR-REPORT-CONDITIONAL-SOURCE-CONTEXT-R1',subjectBinding,locale,sourceConfigurationId:ir.configurationId,sourceCalculationDigest:ir.initialization.calculationDigest,
  sourceConfigurationSHA256:await sha256Stable(ir),acceptedModulePackSHA256:await sha256Stable(accepted),interpretationContext:'BASELINE_CONFIGURATION_READING',sections,explicitBackground,
  boundaries:{originalGateLineAuthorshipClaimed:false,personalFactsInferred:false,customerPublishable:false,completePaidManuscript:false,paidFullReportContextAdmitted:false},providerCalls:0};
 return {...pack,digest:await sha256Stable(pack)};
}

export const ECR_REPORT_WRITER_PROMPT=`Write only the requested ECR report sections in the supplied language. Use only the current subject's calculated configuration, original structural source and selected accepted conditional editorial modules. Preserve Gate, Line, Driver, Layer, calculation dependencies, source coordinates and scope. Canon identity tags are not original Gate/Line author prose. Do not invent a missing meaning, expand a finite editorial acceptance into unrestricted PAID_FULL_REPORT authority, or transfer another subject's body. Explain the specific supplied configuration with connected paragraphs and explicit supportRefs. Separate calculation from symbolic interpretation, conditional applications and user-provided background. Do not infer personal experiences, emotions, motives, relationships, diagnoses or guaranteed results. Titles obey the same limits. Unknown remains Unknown with a concrete reason. Return the requested JSON only. No tools, searches, automatic retries or calculations.`;

export async function prepareEcrReportRequest({authorityPack,model,maxOutputTokens,schema}={}){
 const {digest,...body}=authorityPack||{};
 if(!digest||digest!==await sha256Stable(body))fail('ECR_REPORT_AUTHORITY_PACK_CHANGED');
 if(!model||typeof model!=='string'||!Number.isSafeInteger(maxOutputTokens)||maxOutputTokens<1||!schema)fail('ECR_REPORT_EXPLICIT_MODEL_PLAN_REQUIRED');
 return prepareOpenAIStructuredRequest({model,systemPrompt:ECR_REPORT_WRITER_PROMPT,userPayload:{authorityPack},schema,schemaName:'ecr_report_sections',maxOutputTokens});
}

// Additive source-preparation port. Existing finite chapter resolver above is
// unchanged; these general references never stand in for a complete chapter.
export async function buildEcrAcceptedGeneralReferenceContext(options={}){
 const allowed=['ir','expectedConfigurationSHA256','locale','generalGuideIds','sourceUseReceiptSHA256'];
 if(Object.keys(options).some(k=>!allowed.includes(k)))fail('ECR_GENERAL_REFERENCE_UNKNOWN_OPTION');
 const {ir,expectedConfigurationSHA256,locale,generalGuideIds=[],sourceUseReceiptSHA256}=options;
 if(!['en','zh-Hans'].includes(locale))fail('ECR_GENERAL_REFERENCE_LANGUAGE_REQUIRED');
 if(sourceUseReceiptSHA256!==acceptedGeneral.acceptance.recordSHA256)fail('ECR_GENERAL_REFERENCE_USE_NOT_ACCEPTED');
 if(ir?.schemaVersion!=='PHI-OS-ECR-HUMAN-RUNTIME-CONFIGURATION-v4.1'||ir.methodId!=='ECR'||!ir.configurationId||!ir.initialization?.calculationDigest||!expectedConfigurationSHA256||await sha256Stable(ir)!==expectedConfigurationSHA256)fail('ECR_GENERAL_REFERENCE_CONFIGURATION_CHANGED');
 if(!Array.isArray(generalGuideIds)||new Set(generalGuideIds).size!==generalGuideIds.length)fail('ECR_GENERAL_REFERENCE_GUIDE_SCOPE_REQUIRED');
 const records=acceptedGeneral.records,byId=new Map(records.map(r=>[r.id,r]));
 const guides=generalGuideIds.map(id=>{const r=byId.get(id);if(!r||r.selection.mode!=='GENERAL_GUIDE_ONLY')fail('ECR_GENERAL_REFERENCE_GUIDE_NOT_ADMITTED');return r;});
 const init=ir.initialization.activations;
 if(!Array.isArray(init)||init.length!==26||new Set(init.map(a=>a.layer+':'+a.bodyCode)).size!==26||!Array.isArray(ir.driverField?.drivers)||ir.driverField.drivers.length!==12)fail('ECR_GENERAL_REFERENCE_COMPLETE_NATIVE_INPUT_REQUIRED');
 if(new Set(ir.driverField.drivers.map(d=>d.driverId)).size!==12)fail('ECR_GENERAL_REFERENCE_DRIVER_MISMATCH');
 const seen=new Set(),positions=[];
 for(const driver of ir.driverField.drivers){
  const binding=driverBindingGeneral.entries.find(b=>b.driverId===driver.driverId);
  if(!binding||JSON.stringify(driver.bodyBinding)!==JSON.stringify(binding.mechanicalSourceBodies)||driver.personalityActivation?.length!==binding.mechanicalSourceBodies.length||driver.designActivation?.length!==binding.mechanicalSourceBodies.length)fail('ECR_GENERAL_REFERENCE_DRIVER_MISMATCH');
  for(const a of [...driver.personalityActivation,...driver.designActivation]){
   const id=a.layer+':'+a.bodyCode,original=init.find(x=>x.layer===a.layer&&x.bodyCode===a.bodyCode);
   if(!binding.mechanicalSourceBodies.includes(a.bodyCode)||!original||original.status!=='CALCULATED'||seen.has(id)||!['PERSONALITY','DESIGN'].includes(a.layer)||JSON.stringify(a.p64)!==JSON.stringify(original.p64)||a.eclipticLongitude!==original.eclipticLongitude||a.instantUTC!==original.instantUTC)fail('ECR_GENERAL_REFERENCE_POSITION_MISMATCH');
   seen.add(id);
   const env=a.environment,h=environmentGeneral.entries.find(h=>h.configurationId===env?.ecrConfigurationRef);
   if(!h||env.rule!=='P64_GATE_TO_EXISTING_HEXAGRAM_IDENTITY'||h.hexagramRef!==env.hexagramRef||h.environmentPriorityMotionId!==env.environmentPriorityMotionId||h.embodiedResponseMotionId!==env.embodiedResponseMotionId||h.upperTrigramRef!==env.upperTrigramRef||h.lowerTrigramRef!==env.lowerTrigramRef||JSON.stringify(env.p64)!==JSON.stringify(original.p64))fail('ECR_GENERAL_REFERENCE_ENVIRONMENT_MISMATCH');
   const A=byId.get(original.p64.activationStage),Menv=byId.get(h.environmentPriorityMotionId),Mresponse=byId.get(h.embodiedResponseMotionId),pair=byId.get(h.configurationId);
   if(A?.family!=='A'||Menv?.family!=='M'||Mresponse?.family!=='M')fail('ECR_GENERAL_REFERENCE_BASELINE_SOURCE_REQUIRED');
   const selected=[Menv,Mresponse,A,...(pair?[pair]:[])];
   positions.push({activationId:id,driverId:driver.driverId,layer:a.layer,bodyCode:a.bodyCode,gate:original.p64.gate,line:original.p64.line,A8:original.p64.activationStage,configurationId:h.configurationId,environmentMotion:h.environmentPriorityMotionId,responseMotion:h.embodiedResponseMotionId,referenceIds:[...new Set(selected.map(r=>r.id))],pairEditorialState:pair?'EXACT_ACCEPTED_PAIR_EXAMPLE':'NO_EXACT_PAIR_EXAMPLE_NOT_FABRICATED',scope:'BASELINE_SYMBOLIC_REFERENCE_NOT_CURRENT_REALITY',currentLifeStageInferred:false});
  }
 }
 if(positions.length!==26)fail('ECR_GENERAL_REFERENCE_COMPLETE_NATIVE_INPUT_REQUIRED');
 const selectedIds=[...new Set([...guides.map(r=>r.id),...positions.flatMap(p=>p.referenceIds)])];
 const references=await Promise.all(selectedIds.map(async id=>{const r=byId.get(id),text=r.text[locale],digest=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(text))),b=>b.toString(16).padStart(2,'0')).join('');if(digest!==r.textSHA256[locale])fail('ECR_GENERAL_REFERENCE_ACCEPTED_TEXT_CHANGED');return {referenceId:id,family:r.family,text,locale,textSHA256:digest,sourceRefs:r.sourceRefs,useScope:r.useScope};}));
 const result={version:'ECR-ACCEPTED-GENERAL-REFERENCE-CONTEXT-R1',locale,sourceConfigurationId:ir.configurationId,sourceCalculationDigest:ir.initialization.calculationDigest,sourceConfigurationSHA256:expectedConfigurationSHA256,sourceVersion:acceptedGeneral.version,sourceAcceptanceSHA256:sourceUseReceiptSHA256,generalGuideIds,positions,references,selectionBoundary:{gqrDerivedFromGate:false,personalGqrSelected:false,personalRuntimeOwnerAssigned:false,gateLineMeaningCreated:false,pairExampleCoverageComplete:false},boundaries:{generalGuideUseAccepted:true,personalApplication:'ONLY_EXACT_SUPPORTED_BASELINE_HMA_FIELDS_NOT_REALITY_INFERENCE',completePaidManuscript:false,paidFullReportContextAdmitted:false,customerPublicationAllowed:false,commercialAdmission:false},providerCalls:0};
 return {...result,digest:await sha256Stable(result)};
}

// Named review-only port; original paid chapter resolver is unchanged.
export async function buildEcrPersonalApplicabilityReviewContext(options={}){
 const generalContext=await buildEcrAcceptedGeneralReferenceContext(options);
 return prepareEcrPersonalApplicabilityRules({ir:options.ir,generalContext,locale:options.locale});
}

// Named accepted-source preparation; default finite chapter resolver is unchanged.
export async function buildEcrAcceptedPersonalApplicationContext(options={}){
 const personalContext=await buildEcrPersonalApplicabilityReviewContext(options);
 return selectAcceptedEcrPersonalApplications({ir:options.ir,personalContext,locale:options.locale});
}

export async function buildEcrAcceptedEditorialManuscriptPreparation(options={}){
 const personalContext=await buildEcrPersonalApplicabilityReviewContext(options);
 return selectAcceptedEcrEditorialDelta({ir:options.ir,personalContext,locale:options.locale});
}
