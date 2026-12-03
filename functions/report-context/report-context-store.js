import {deepFreeze,sha256Stable} from '../interpretation-runtime/mir7-utils.js';
import {personIdentity,loadCanonicalPersonSubject} from '../account/canonical-person-store.js';
import {admitPersonUse} from '../account/person-use-policy.js';
import {requireZiweiEntitlement,ZIWEI_PRODUCT} from '../report-delivery/ziwei-production-generation-v1.js';
import {authenticate,requireSameOrigin,digest} from '../account/oidc-auth.js';
import {guidedRealityQuestions,summarizeGuidedReality,methodRealityProbes} from '../current-reality/personal-current-reality-runtime.js';
import {createReportContextIntent,createReportRealityBrief,assertReportRealityBrief,fail,SYMBOLIC_CONTEXT_PURPOSE,SYMBOLIC_CONTEXT_CONTRACT,normalizeSymbolicContextSelection,normalizeSymbolicConfirmedContext,symbolicContextPins,assertSymbolicContextAuthority} from './report-context-admission.js';
const enc=new TextEncoder(),dec=new TextDecoder();
const b64=b=>btoa(String.fromCharCode(...b)),unb64=b=>Uint8Array.from(atob(b),c=>c.charCodeAt(0));
const only=(body,keys)=>{if(!body||Object.keys(body).some(k=>!keys.includes(k)))fail('REPORT_CONTEXT_REQUEST_INVALID');};
async function encryptionKey(env){const raw=env.REPORT_CONTEXT_ENCRYPTION_KEY;if(typeof raw!=='string'||!/^[a-f0-9]{64}$/i.test(raw))fail('REPORT_CONTEXT_STORAGE_UNAVAILABLE',503);return crypto.subtle.importKey('raw',Uint8Array.from(raw.match(/../g),x=>parseInt(x,16)),{name:'AES-GCM'},false,['encrypt','decrypt']);}
const aad=(owner,person,id)=>enc.encode(JSON.stringify(['REPORT_CONTEXT_R1',owner,person,id]));
export async function saveContextRecord(context,kind,payload,{idempotencyKey=null,symbolicAccess=null}={}){
 if(symbolicKinds.has(kind)&&symbolicAccess!==symbolicOwnerAccess)fail('SYMBOLIC_CONTEXT_TYPED_OWNER_REQUIRED',403);
 const owner=personIdentity(context).userId;if(payload.ownerAccountId!==owner)fail('REALITY_BRIEF_OWNER_MISMATCH',403);
 // Navigation account context is explicitly not a canonical person. Preserve
 // the existing encrypted owner and schema; no second database or person row.
 const anchor=contextAnchor(kind,payload);
 if(idempotencyKey!==null&&(kind!=='NAVIGATION'||payload.schemaVersion!=='SUBJECT-CONTINUITY-CANDIDATE-R3'||payload.formalAdmission!==false||typeof idempotencyKey!=='string'||!idempotencyKey||idempotencyKey.length>200||!['localhost','127.0.0.1'].includes(new URL(context.request.url).hostname)))fail('CONTEXT_IDEMPOTENT_SCOPE_NOT_ADMITTED',403);
 const raw=JSON.stringify(payload),payloadDigest=await digest(raw),id=symbolicKinds.has(kind)?payload.contextRecordId:idempotencyKey!==null?'CTX-NAV-'+await digest(owner+'|'+idempotencyKey+'|'+payloadDigest):kind==='BRIEF'?payload.realityBriefId:kind==='INTENT'?payload.contextIntentId:crypto.randomUUID(),iv=crypto.getRandomValues(new Uint8Array(12)),key='private-report-context/'+id+(symbolicKinds.has(kind)?'/'+crypto.randomUUID():'')+'.json';
 if(idempotencyKey!==null){const prior=await context.env.RUNTIME_DB.prepare('SELECT * FROM report_context_records WHERE record_id=?').bind(id).first();if(prior){if(prior.owner_account_id!==owner||prior.record_kind!==kind||prior.payload_digest!==payloadDigest||prior.person_id!==anchor)fail('CONTEXT_IDEMPOTENCY_CONFLICT',409);await loadContextRecord(context,id,kind);return id;}}
 const ciphertext=await crypto.subtle.encrypt({name:'AES-GCM',iv,additionalData:contextAad(owner,anchor,id,kind)},await encryptionKey(context.env),enc.encode(raw));
 await context.env.PRIVATE_REPORTS.put(key,JSON.stringify({iv:b64(iv),ciphertext:b64(new Uint8Array(ciphertext))}),{httpMetadata:{contentType:'application/json',cacheControl:'private, no-store'}});
 await context.env.RUNTIME_DB.prepare((idempotencyKey!==null?'INSERT OR IGNORE':'INSERT')+' INTO report_context_records(record_id,owner_account_id,person_id,record_kind,object_key,payload_digest,created_at) VALUES(?,?,?,?,?,?,?)').bind(id,owner,anchor,kind,key,payloadDigest,new Date().toISOString()).run();if(idempotencyKey!==null)await loadContextRecord(context,id,kind);return id;
}
export async function loadContextRecord(context,id,kind,symbolicAccess=null){
 if(symbolicKinds.has(kind)&&symbolicAccess!==symbolicOwnerAccess)fail('SYMBOLIC_CONTEXT_TYPED_OWNER_REQUIRED',403);
 const owner=personIdentity(context).userId,row=await context.env.RUNTIME_DB.prepare('SELECT * FROM report_context_records WHERE owner_account_id=? AND record_id=? AND record_kind=?').bind(owner,id,kind).first();if(!row)fail('REPORT_CONTEXT_UNAVAILABLE',404);
 const obj=await context.env.PRIVATE_REPORTS.get(row.object_key);if(!obj)fail('REPORT_CONTEXT_UNAVAILABLE',404);let raw;
 try{const cipher=JSON.parse(await obj.text());raw=dec.decode(await crypto.subtle.decrypt({name:'AES-GCM',iv:unb64(cipher.iv),additionalData:contextAad(owner,row.person_id,id,kind)},await encryptionKey(context.env),unb64(cipher.ciphertext)));}catch(e){if(e.status===503)throw e;fail('REPORT_CONTEXT_INTEGRITY_FAILED',409);}
 const payload=JSON.parse(raw),anchor=contextAnchor(kind,payload);if(await digest(raw)!==row.payload_digest||payload.ownerAccountId!==owner||anchor!==row.person_id)fail('REPORT_CONTEXT_INTEGRITY_FAILED',409);return payload;
}
export async function listOwnedConfirmedRealityBriefs(context){
 const owner=personIdentity(context).userId;
 const rows=(await context.env.RUNTIME_DB.prepare("SELECT record_id,person_id,created_at FROM report_context_records WHERE owner_account_id=? AND record_kind='BRIEF' ORDER BY created_at DESC LIMIT 20").bind(owner).all()).results;
 const items=[];let inaccessible=0;
 for(const row of rows){
  try{
   const subject=await loadCanonicalPersonSubject(context.env,owner,row.person_id);
   admitPersonUse({userId:owner,person:subject.person,consent:subject.reportConsent,purpose:'REPORT'});
   const brief=await loadContextRecord(context,row.record_id,'BRIEF');
   await assertReportRealityBrief(brief,{ownerAccountId:owner,personId:row.person_id,reportProductId:ZIWEI_PRODUCT,methodId:'ZWR'});
   items.push({recordId:row.record_id,createdAt:row.created_at,asOf:brief.asOf,sourceVersion:brief.schemaVersion,primaryQuestion:brief.primaryQuestion,observations:brief.observations.map(o=>({statement:o.statement,source:o.source,confidence:o.confidence,objectiveFact:false})),historyState:'CUSTOMER_CONFIRMED_REPORT_CONTEXT',sourceClass:'CUSTOMER_SELF_REPORTED_REALITY_BRIEF'});
  }catch(e){if(e.status===503)throw e;inaccessible++;}
 }
 return {items,inaccessible};
}
async function access(context,personId,locale){const owner=personIdentity(context).userId;await requireZiweiEntitlement(context,locale);const record=await loadCanonicalPersonSubject(context.env,owner,personId);admitPersonUse({userId:owner,person:record.person,consent:record.reportConsent,purpose:'REPORT'});return owner;}
export async function processAccountReportContext(context,body){
 requireSameOrigin(context.request);personIdentity(context);
 if(!['local','qa','preview'].includes(context.env.PHIOS_ENVIRONMENT))fail('CONTEXTUAL_REPORT_AUTHORITY_UNAVAILABLE',403);
 if(body.action==='REPORT_CONTEXT_ELIGIBLE'){only(body,['action','locale']);await requireZiweiEntitlement(context,body.locale);return {eligible:true};}
 if(body.action==='REPORT_CONTEXT_READ'){only(body,['action','recordId']);const intent=await loadContextRecord(context,body.recordId,'INTENT');await access(context,intent.personId,intent.locale);return {intent};}
 if(body.action==='REPORT_CONTEXT_START'){
  only(body,['action','personId','locale','reportMode','primaryQuestion','requestedDomains','sourceChannel']);
  const owner=await access(context,body.personId,body.locale),intent=createReportContextIntent({...body,ownerAccountId:owner,reportProductId:ZIWEI_PRODUCT,methodId:'ZWR'});
  const recordId=await saveContextRecord(context,'INTENT',{...intent,locale:body.locale});return {recordId,questions:guidedRealityQuestions('QUICK',body.locale),probes:methodRealityProbes('ZWR',body.locale)};
 }
 if(body.action==='REPORT_CONTEXT_SUMMARIZE'){
  only(body,['action','recordId','answers','domain','sectionId','explicitOptIn','sensitiveConsent','comparisonState']);
  const intent=await loadContextRecord(context,body.recordId,'INTENT');await access(context,intent.personId,intent.locale);
  if(body.explicitOptIn!==true)fail('CONTEXTUAL_REALITY_OPT_IN_REQUIRED',403);
  const summary=summarizeGuidedReality({mode:'QUICK',answers:body.answers,locale:intent.locale});
  const recordId=await saveContextRecord(context,'SUMMARY',{ownerAccountId:intent.ownerAccountId,personId:intent.personId,intent,summary,answers:body.answers,domain:body.domain,sectionId:body.sectionId,explicitOptIn:body.explicitOptIn,sensitiveConsent:body.sensitiveConsent===true,comparisonState:body.comparisonState||'OPEN'});
  return {recordId,summary,confirmedSummary:JSON.stringify(summary.items),sensitiveExcluded:['HEALTH','TRAUMA','FINANCIAL','RELATIONSHIP_SENSITIVE'].includes(body.domain)&&body.sensitiveConsent!==true};
 }
 if(body.action==='REPORT_CONTEXT_CONFIRM'){
  only(body,['action','recordId','confirmation','confirmedSummary']);const record=await loadContextRecord(context,body.recordId,'SUMMARY');await access(context,record.personId,record.intent.locale);
  const brief=await createReportRealityBrief({...record,locale:record.intent.locale,confirmation:body.confirmation,confirmedSummary:body.confirmedSummary});
  const recordId=await saveContextRecord(context,'BRIEF',brief);return {realityBriefId:recordId,summary:brief.observations.map(o=>o.statement),source:'CUSTOMER',verifiedIndependently:false,automaticPersistence:false};
 }
 fail('REPORT_CONTEXT_ACTION_INVALID');
}
export async function consumeOwnedRealityBrief(context,id,personId,locale){
 await access(context,personId,locale);
 const owner=personIdentity(context).userId,brief=await loadContextRecord(context,id,'BRIEF');await assertReportRealityBrief(brief,{ownerAccountId:owner,personId,reportProductId:ZIWEI_PRODUCT,methodId:'ZWR'});
 try{await context.env.RUNTIME_DB.prepare('INSERT INTO report_context_uses(brief_id,owner_account_id,person_id,claimed_at) VALUES(?,?,?,?)').bind(id,owner,personId,new Date().toISOString()).run();}catch{fail('REALITY_BRIEF_NEW_CONFIRMATION_REQUIRED',409);}return brief;
}

// Typed Symbolic adapter inside the original Context Owner. All callbacks are
// constructor-only server dependencies; no request body can select a resolver.
const symbolicKinds=new Set(['SYMBOLIC_CONTEXT','SYMBOLIC_CONTEXT_CONFIRMATION','SYMBOLIC_CONTEXT_REVOKE','SYMBOLIC_CONTEXT_COMMIT']);
const symbolicOwnerAccess=Object.freeze({});
const contextAnchor=(kind,payload)=>symbolicKinds.has(kind)?payload.readingAnchor:kind==='NAVIGATION'&&!payload.personId?'ACCOUNT_CONTEXT':payload.personId;
const contextAad=(owner,anchor,id,kind)=>symbolicKinds.has(kind)?enc.encode(JSON.stringify(['REPORT_CONTEXT_R1','SYMBOLIC_CONTEXT_R1',kind,owner,anchor,id])):aad(owner,anchor,id);
export function createSymbolicPreparationContextOwner({resolveOriginalReading,resolveRetentionAuthority}={}){
 const dependencies=()=>{if(typeof resolveOriginalReading!=='function'||typeof resolveRetentionAuthority!=='function')fail('SYMBOLIC_CONTEXT_OWNER_NOT_INSTALLED',503);};
 const native=async context=>{
  dependencies();if(!['local','qa','preview'].includes(context.env.PHIOS_ENVIRONMENT))fail('SYMBOLIC_CONTEXT_PREPARATION_NOT_ADMITTED',403);
  const actor=await authenticate(context);if(!actor?.verified||!actor.authenticated||!actor.sessionId)fail('SYMBOLIC_CONTEXT_NATIVE_SESSION_REQUIRED',401);return actor;
 };
 const state=async(context,selection,action)=>{const actor=await native(context),s=normalizeSymbolicContextSelection(selection),scoped={...context,data:{...context.data,symbolicAccountIdentity:actor}},reading=await resolveOriginalReading(scoped,{actor,selection:s,action,purpose:SYMBOLIC_CONTEXT_PURPOSE});const pins=await symbolicContextPins(s,reading,actor,{revoke:action==='REVOKE'});return {actor,pins,scoped};};
 const same=async(context,selection,action,before)=>{const after=await state(context,selection,action);if(after.actor.sessionId!==before.actor.sessionId||after.pins.pinsDigest!==before.pins.pinsDigest)fail('SYMBOLIC_CONTEXT_SOURCE_CHANGED',409);return after;};
 const anchor=async pins=>'SYMBOLIC:'+await digest(JSON.stringify([pins.ownerAccountId,pins.methodId,pins.readingId]));
 const ref=record=>Object.freeze({recordId:record.contextRecordId,version:record.contextVersion,digest:record.contextRecordDigest});
 const load=async(s,id,kind)=>loadContextRecord(s.scoped,id,kind,symbolicOwnerAccess);
 const revoked=async(s,id)=>!!await s.scoped.env.RUNTIME_DB.prepare('SELECT record_id FROM report_context_records WHERE owner_account_id=? AND record_id=? AND record_kind=?').bind(s.actor.userId,'SC-REVOKE-'+await digest(s.actor.userId+'|'+id),'SYMBOLIC_CONTEXT_REVOKE').first();
 const latest=async(s,readingAnchor)=>{
  const rows=(await s.scoped.env.RUNTIME_DB.prepare('SELECT record_id FROM report_context_records WHERE owner_account_id=? AND person_id=? AND record_kind=?').bind(s.actor.userId,readingAnchor,'SYMBOLIC_CONTEXT').all()).results||[];
  let current=null;for(const row of rows){const value=await load(s,row.record_id,'SYMBOLIC_CONTEXT');if(!Number.isSafeInteger(value.contextVersion)||value.contextVersion<1)fail('SYMBOLIC_CONTEXT_INTEGRITY_FAILED',409);if(!current||value.contextVersion>current.contextVersion)current=value;}return current;
 };
 const policy=async(context,s,action,record,confirmation={})=>{
  const authority=await resolveRetentionAuthority(s.scoped,{actor:s.actor,pins:s.pins,action,purpose:SYMBOLIC_CONTEXT_PURPOSE,policyVersion:record.retention.policyVersion,retainUntil:record.retention.retainUntil,...confirmation});
  return assertSymbolicContextAuthority(authority,{actor:s.actor,pins:s.pins,action,policyVersion:record.retention.policyVersion,retainUntil:record.retention.retainUntil,...confirmation});
 };
 const write=async(s,kind,payload)=>saveContextRecord(s.scoped,kind,payload,{symbolicAccess:symbolicOwnerAccess});
 return Object.freeze({
  async save(context,input){
   requireSameOrigin(context.request);only(input,['selection','expectedVersion','context','retention','confirmationRef']);
   if(!Number.isSafeInteger(input.expectedVersion)||input.expectedVersion<0)fail('SYMBOLIC_CONTEXT_VERSION_REQUIRED');
   only(input.retention,['policyVersion','retainUntil']);const selection=normalizeSymbolicContextSelection(input.selection),s=await state(context,selection,'SAVE'),readingAnchor=await anchor(s.pins),current=await latest(s,readingAnchor);
   if((current?.contextVersion||0)!==input.expectedVersion)fail('SYMBOLIC_CONTEXT_VERSION_CONFLICT',409);
   const facts=normalizeSymbolicConfirmedContext(input.context),contextDigest=await sha256Stable(facts),retention={policyVersion:input.retention.policyVersion,retainUntil:input.retention.retainUntil};
   const confirmation={confirmationRef:input.confirmationRef,contextDigest,expectedVersion:input.expectedVersion};const authority=await policy(context,s,'SAVE',{retention},confirmation);
   await same(context,selection,'SAVE',s);
   // A server-confirmed grant is single use, including failed/racing attempts.
   const claimId='SC-CONFIRM-'+await digest(s.actor.userId+'|'+input.confirmationRef);
   if(await s.scoped.env.RUNTIME_DB.prepare('SELECT record_id FROM report_context_records WHERE owner_account_id=? AND record_id=? AND record_kind=?').bind(s.actor.userId,claimId,'SYMBOLIC_CONTEXT_CONFIRMATION').first())fail('SYMBOLIC_CONTEXT_CONFIRMATION_REPLAY',409);
   const now=new Date().toISOString();const common={schemaVersion:SYMBOLIC_CONTEXT_CONTRACT,ownerAccountId:s.actor.userId,readingAnchor,purpose:SYMBOLIC_CONTEXT_PURPOSE,pins:s.pins,retention,createdAt:now};
   try{await write(s,'SYMBOLIC_CONTEXT_CONFIRMATION',{...common,contextRecordId:claimId,confirmationRef:input.confirmationRef,contextDigest,authorityRef:authority.authorityRef});}catch(error){if(/UNIQUE|constraint/i.test(error.message))fail('SYMBOLIC_CONTEXT_CONFIRMATION_REPLAY',409);throw error;}
   await same(context,selection,'SAVE',s);await policy(context,s,'SAVE',{retention},confirmation);
   const contextVersion=input.expectedVersion+1,contextRecordId='SC-CONTEXT-'+await digest(s.actor.userId+'|'+readingAnchor+'|'+contextVersion);
   const seed={...common,contextRecordId,contextVersion,contextDigest,context:facts,authorityRef:authority.authorityRef,storagePolicyVersion:authority.policyVersion,evidenceClass:'CUSTOMER_SELF_REPORTED',objectiveFact:false,customerConfirmed:true,paidExecutionAllowed:false,publicationAllowed:false,entitlementGranted:false};
   const payload={...seed,contextRecordDigest:await sha256Stable(seed)};
   try{await write(s,'SYMBOLIC_CONTEXT',payload);}catch(error){if(/UNIQUE|constraint/i.test(error.message))fail('SYMBOLIC_CONTEXT_VERSION_CONFLICT',409);throw error;}
   await same(context,selection,'SAVE',s);await policy(context,s,'READ',payload);
   if(await revoked(s,contextRecordId))fail('SYMBOLIC_CONTEXT_REVOKED',403);
   if((await latest(s,readingAnchor))?.contextRecordId!==contextRecordId)fail('SYMBOLIC_CONTEXT_REPLACED',409);
   await write(s,'SYMBOLIC_CONTEXT_COMMIT',{...common,contextRecordId:'SC-COMMIT-'+await digest(s.actor.userId+'|'+contextRecordId),target:ref(payload)});
   await same(context,selection,'SAVE',s);
   return Object.freeze({...ref(payload),purpose:SYMBOLIC_CONTEXT_PURPOSE,paidExecutionAllowed:false,publicationAllowed:false,entitlementGranted:false});
  },
  async read(context,input){
   only(input,['selection','reference']);only(input.reference,['recordId','version','digest']);const selection=normalizeSymbolicContextSelection(input.selection),s=await state(context,selection,'READ'),record=await load(s,input.reference.recordId,'SYMBOLIC_CONTEXT');
   const {contextRecordDigest,...seed}=record;
   if(record.schemaVersion!==SYMBOLIC_CONTEXT_CONTRACT||record.purpose!==SYMBOLIC_CONTEXT_PURPOSE||record.contextVersion!==input.reference.version||contextRecordDigest!==input.reference.digest||contextRecordDigest!==await sha256Stable(seed)||record.pins.pinsDigest!==s.pins.pinsDigest||record.evidenceClass!=='CUSTOMER_SELF_REPORTED'||record.objectiveFact!==false||record.paidExecutionAllowed!==false||record.publicationAllowed!==false||record.entitlementGranted!==false)fail('SYMBOLIC_CONTEXT_BINDING_MISMATCH',409);
   const committed=await load(s,'SC-COMMIT-'+await digest(s.actor.userId+'|'+record.contextRecordId),'SYMBOLIC_CONTEXT_COMMIT');
   if(JSON.stringify(committed.target)!==JSON.stringify(ref(record)))fail('SYMBOLIC_CONTEXT_NOT_COMMITTED',409);
   const current=await latest(s,record.readingAnchor);if(current?.contextRecordId!==record.contextRecordId)fail('SYMBOLIC_CONTEXT_REPLACED',409);
   if(await revoked(s,record.contextRecordId))fail('SYMBOLIC_CONTEXT_REVOKED',403);
   await policy(context,s,'READ',record);await same(context,selection,'READ',s);
   if(await revoked(s,record.contextRecordId)||(await latest(s,record.readingAnchor))?.contextRecordId!==record.contextRecordId)fail('SYMBOLIC_CONTEXT_CHANGED',409);
   return deepFreeze({reference:ref(record),purpose:SYMBOLIC_CONTEXT_PURPOSE,pins:record.pins,context:record.context,retention:record.retention,evidenceClass:'CUSTOMER_SELF_REPORTED',objectiveFact:false,paidExecutionAllowed:false,publicationAllowed:false,entitlementGranted:false});
  },
  async revoke(context,input){
   requireSameOrigin(context.request);only(input,['selection','reference']);only(input.reference,['recordId','version','digest']);const selection=normalizeSymbolicContextSelection(input.selection),s=await state(context,selection,'REVOKE'),record=await load(s,input.reference.recordId,'SYMBOLIC_CONTEXT');
   // Revocation checks native ownership and original reading, not an expired
   // purchase/person/retention grant. It cannot grant authority or return customer text.
   if(record.pins.ownerAccountId!==s.actor.userId||record.pins.readingId!==s.pins.readingId||record.pins.methodId!==s.pins.methodId||record.pins.productId!==s.pins.productId||record.pins.locale!==s.pins.locale||record.contextVersion!==input.reference.version||record.contextRecordDigest!==input.reference.digest)fail('SYMBOLIC_CONTEXT_BINDING_MISMATCH',409);
   await same(context,selection,'REVOKE',s);if(await revoked(s,record.contextRecordId))return Object.freeze({revoked:true,reference:input.reference});
   try{await write(s,'SYMBOLIC_CONTEXT_REVOKE',{schemaVersion:SYMBOLIC_CONTEXT_CONTRACT,ownerAccountId:s.actor.userId,readingAnchor:record.readingAnchor,contextRecordId:'SC-REVOKE-'+await digest(s.actor.userId+'|'+record.contextRecordId),target:input.reference,purpose:SYMBOLIC_CONTEXT_PURPOSE,revokedAt:new Date().toISOString(),paidExecutionAllowed:false});}catch(error){if(!/UNIQUE|constraint/i.test(error.message)||!await revoked(s,record.contextRecordId))throw error;}
   await same(context,selection,'REVOKE',s);return Object.freeze({revoked:true,reference:input.reference});
  }
 });
}
