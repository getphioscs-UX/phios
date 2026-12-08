import {sha256Stable} from '../interpretation-runtime/mir7-utils.js';
import {assembleFullCustomerManuscriptR2} from './full-customer-manuscript-input-r1.js';
const ids=Array.from({length:17},(_,i)=>'SEC'+String(i+1).padStart(2,'0'));
const deny=(code)=>{throw Object.assign(Error(code),{code,status:409});};
const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
const only=(x,keys)=>x&&typeof x==='object'&&!Array.isArray(x)&&Object.keys(x).every(k=>keys.includes(k));
const textHash=async text=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(text))),n=>n.toString(16).padStart(2,'0')).join('');
const noAuthority=()=>({publicationAccepted:false,customerPublishable:false,commercialAdmission:false,pdfPublicationAllowed:false,providerCalls:0});

// Original selection metadata only: this does not create a Publisher blueprint,
// register, new prose, or authority for another customer.
export async function planHdOriginalSelectionSlots({referenceSelection,expectedReferenceDigest}={}){
 if(!expectedReferenceDigest||await sha256Stable(referenceSelection)!==expectedReferenceDigest)deny('HD_BINDING_REFERENCE_CHANGED');
 if(!same(referenceSelection.sections?.map(s=>s.id),ids))deny('HD_BINDING_REFERENCE_STRUCTURE_REQUIRED');
 const seen=new Set(),sections=referenceSelection.sections.map(s=>{
  if(!s.title||!Array.isArray(s.paragraphs)||!s.paragraphs.length)deny('HD_BINDING_REFERENCE_SECTION_REQUIRED');
  const slots=s.paragraphs.map(p=>{
   if(!p.id||seen.has(p.id)||p.sectionId!==s.id||!p.subsectionId||!p.title||!['en','zh-Hans'].includes(p.language))deny('HD_BINDING_REFERENCE_SLOT_INVALID');
   seen.add(p.id);return{paragraphId:p.id,sectionId:s.id,coverageUnitId:p.subsectionId,title:p.title,language:p.language,sourceRecordId:p.sourceRecordId??null,sourceRecordState:p.sourceRecordId?'REFERENCE_BINDING_ONLY_NOT_CURRENT_ADMISSION':'CURRENT_SUBJECT_RECORD_NOT_CREATED'};
  });return{sectionId:s.id,title:structuredClone(s.title),slots};
 });
 return{version:'HD-ORIGINAL-SELECTION-SLOT-PLAN-R1',scope:'PLANNING_NOT_PUBLISHER_AUTHORITY',referenceDigest:expectedReferenceDigest,sections,proseIncluded:false,registerCreated:false,...noAuthority()};
}

// Pure source-owner preparation. All trusted* inputs must be loaded by the
// existing server owner, never copied from HTTP/model JSON. No new records are
// minted: already registered exact prose is required before assembly.
export async function mapHdDraftToExistingPublisherAssembly({modelDraft,job,subject,trustedBlueprint,trustedSelection,trustedSourceRegister,trustedAuthorityPack,expectedDigests}={}){
 if(!trustedSourceRegister?.version||!Array.isArray(trustedSourceRegister.records)||!trustedSourceRegister.records.length)deny('HD_BINDING_CURRENT_SUBJECT_REGISTER_REQUIRED');
 if(!expectedDigests||await sha256Stable(trustedBlueprint)!==expectedDigests.blueprint||await sha256Stable(trustedSelection)!==expectedDigests.selection||await sha256Stable(trustedSourceRegister)!==expectedDigests.sourceRegister)deny('HD_BINDING_TRUSTED_INPUT_CHANGED');
 const {digest,...packBody}=trustedAuthorityPack||{};
 if(!digest||await sha256Stable(packBody)!==digest)deny('HD_BINDING_AUTHORITY_PACK_CHANGED');
 if(['ownerAccountId','personId','personVersion','inputDigest'].some(k=>!job?.[k]||trustedAuthorityPack.subjectBinding?.[k]!==job[k]))deny('HD_BINDING_SUBJECT_MISMATCH');
 if(job.methodCode!=='HD'||job.productId!=='COM-REPORT-HD-FULL'||!job.orderId||!job.purchaseId)deny('HD_BINDING_JOB_REQUIRED');
 const locale=job.presentation?.reportLocale;
 if(!['en','zh-Hans'].includes(locale))deny('HD_BINDING_SINGLE_LANGUAGE_DRAFT_REQUIRED');
 if(trustedBlueprint?.methodCode!=='HD'||!same(trustedBlueprint.sections?.map(s=>s.sectionId),ids)||!same(trustedSelection?.sections?.map(s=>s.sectionId),ids))deny('HD_BINDING_PUBLISHER_BLUEPRINT_REQUIRED');
 if(!only(modelDraft,['sections'])||!same(modelDraft.sections?.map(s=>s.sectionId),ids))deny('HD_BINDING_MODEL_SECTION_ORDER_REQUIRED');
 const sourceIds=new Set(trustedAuthorityPack.sourceUnits?.map(u=>u.sourceUnitId)||[]); if(!sourceIds.size)deny('HD_BINDING_SOURCE_UNITS_REQUIRED');
 const suppliedText=new Map(),claimIR=[];
 for(let i=0;i<ids.length;i++){
  const section=modelDraft.sections[i],blueprint=trustedBlueprint.sections[i],selection=trustedSelection.sections[i],canonicalTitle=typeof blueprint.title==='string'?blueprint.title:blueprint.title?.[locale]??blueprint.title?.[locale==='en'?'en':'zhHans'];
  if(!only(section,['sectionId','title','paragraphs','unknowns'])||!canonicalTitle||section.title!==canonicalTitle)deny('HD_BINDING_MODEL_TITLE_NOT_CANONICAL');
  if(!Array.isArray(section.paragraphs)||!section.paragraphs.length||section.paragraphs.length!==selection.paragraphs?.length)deny('HD_BINDING_MODEL_SLOT_COUNT_REQUIRED');
  const required=blueprint.requiredUnits?.[locale];
  if(!Array.isArray(required)||!required.length||required.some(id=>!selection.paragraphs.some(p=>p.coverageUnitId===id)))deny('HD_BINDING_BLUEPRINT_COVERAGE_REQUIRED');
  const allowed=new Set(trustedAuthorityPack.sectionRows?.find(s=>s.sectionId===ids[i])?.sourceUnitIds||[]);
  for(let n=0;n<section.paragraphs.length;n++){
   const p=section.paragraphs[n],slot=selection.paragraphs[n];
   if(!only(p,['text','supportRefs'])||typeof p.text!=='string'||!p.text.trim()||!Array.isArray(p.supportRefs)||!p.supportRefs.length||p.supportRefs.some(ref=>typeof ref!=='string'||(!allowed.has(ref)||!sourceIds.has(ref))))deny('HD_BINDING_MODEL_TEXT_OR_SOURCE_REF_INVALID');
   const records=trustedSourceRegister.records.filter(r=>r.recordId===slot.sourceRecordId),record=records[0];
   if(records.length!==1||!slot.paragraphId||!slot.coverageUnitId||record.sectionId!==ids[i]||record.coverageUnitId!==slot.coverageUnitId||record.language!==locale||!record.title)deny('HD_BINDING_EXISTING_SLOT_RECORD_REQUIRED');
   if(record.textSHA256!==await textHash(p.text)||suppliedText.has(record.recordId))deny('HD_BINDING_REGISTERED_TEXT_MISMATCH');
   suppliedText.set(record.recordId,p.text);claimIR.push({paragraphId:slot.paragraphId,sectionId:ids[i],coverageUnitId:record.coverageUnitId,sourceRecordId:record.recordId,title:record.title,language:record.language,supportRefs:[...p.supportRefs],semanticAdmissionCreated:false});
  }
 }
 const assemblyInput=await assembleFullCustomerManuscriptR2({method:'HD',job,subject,blueprint:trustedBlueprint,sourceRegister:trustedSourceRegister,selection:trustedSelection,readParagraph:async record=>suppliedText.get(record.recordId)});
 return{version:'HD-DRAFT-EXISTING-PUBLISHER-BINDING-R1',scope:'TRUSTED_REGISTER_MAPPING_ONLY_NOT_GENERATION_OR_PUBLICATION',assemblyInput,claimIR,registerChanged:false,modelIdentityFieldsUsed:false,...noAuthority()};
}
