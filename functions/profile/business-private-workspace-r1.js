import {authenticate,requireSameOrigin,digest} from '../account/oidc-auth.js';
import {createUniversalRegistry} from '../pws/registry/universal-registry.js';
import {authorizeSubject,SUBJECT_CONTEXT_VERSION} from './subject-context-r1.js';
import {saveContextRecord,loadContextRecord} from '../report-context/report-context-store.js';
import {reviewBusinessManualInput} from '../financial/product-activation/business-manual-review-r5.js';
import {BUSINESS_DOCUMENT_GOVERNANCE} from '../pws/commercial/business-commercial-policy-r1.js';
import {requireBusinessProcessingRegion} from './business-data-processing-region-r1.js';
export const BUSINESS_PRIVATE_PROFILE='BUSINESS_PRIVATE_PROFILE_R1';
const fail=(code,status=403)=>{throw Object.assign(Error(code),{code,status});};
const subjectId=id=>typeof id==='string'&&/^business-private:[a-f0-9]{64}$/.test(id);
const active=(row,now)=>row.status==='active'&&Date.parse(row.valid_from)<=now&&(!row.valid_to||Date.parse(row.valid_to)>now);
async function ownerContext(context,{erasureOnly=false}={}){
 if(context.env.PHIOS_BUSINESS_WORKSPACE_ENABLED!=='true')fail('BUSINESS_PRIVATE_WORKSPACE_NOT_ENABLED',503);
 requireBusinessProcessingRegion(context,{erasureOnly});
 const identity=await authenticate(context);if(!identity?.authenticated||!identity.verified)fail('ACCOUNT_REQUIRED',401);
 if(!context.env.RUNTIME_DB?.prepare||!context.env.PRIVATE_REPORTS?.get||!context.env.PRIVATE_REPORTS?.put||!context.env.PRIVATE_REPORTS?.delete||!/^[a-f0-9]{64}$/i.test(context.env.REPORT_CONTEXT_ENCRYPTION_KEY||''))fail('BUSINESS_PRIVATE_STORAGE_NOT_CONFIGURED',503);
 return {...context,data:{...context.data,symbolicAccountIdentity:identity}};
}
const registryFor=(context,clock)=>createUniversalRegistry({db:context.env.RUNTIME_DB,clock:()=>new Date(clock()).toISOString()});
async function ownedSubject(registry,id,owner,{draft=false}={}){
 if(!subjectId(id))fail('BUSINESS_PROFILE_UNAVAILABLE',404);const object=await registry.query.getObject(id);
 if(!object||object.object_type!=='SUBJECT_CONTEXT_REF'||object.owner_module!=='PROFILE'||object.metadata.businessPrivateProfileVersion!==BUSINESS_PRIVATE_PROFILE||object.metadata.canonicalAccountOwnerRef!==owner||!['active',...(draft?['draft','archived']:[])].includes(object.status))fail('BUSINESS_PROFILE_UNAVAILABLE',404);return object;
}
async function hold(registry,id,now){return (await registry.restrictionStore.list(id,true)).some(r=>active(r,now)&&r.restriction_type==='LEGAL_HOLD');}
async function publishReference(context,registry,id,owner,version,now){
 const object=await registry.query.getObject(id),metadata={...object.metadata,version:version.version_number,profileId:id,currentPayloadDigest:version.checksum};
 await context.env.RUNTIME_DB.prepare("UPDATE pws_registry_objects SET metadata_json=?,updated_at=? WHERE object_id=? AND object_type='SUBJECT_CONTEXT_REF' AND owner_module='PROFILE' AND json_extract(metadata_json,'$.canonicalAccountOwnerRef')=? AND COALESCE(json_extract(metadata_json,'$.version'),0)<=?").bind(JSON.stringify(metadata),new Date(now).toISOString(),id,owner,version.version_number).run();
}
async function ensureOwnerGrant(registry,id,owner,expiresAt,requestDigest,now,version){
 const accountId='account-business-ref:'+await digest(owner);
 if(!await registry.query.getObject(accountId)){
  try{await registry.registerObject({object_id:accountId,object_code:accountId,object_type:'ACCOUNT_REFERENCE',canonical_name:'Existing customer account reference',owner_module:'ACCOUNT',metadata:{canonicalAccountId:owner,createsAuthenticationAccount:false}},{actor_id:owner,correlation_id:'BUSINESS-PRIVATE-PROFILE-R1'});}catch(e){const existing=await registry.query.getObject(accountId);if(existing?.metadata.canonicalAccountId!==owner)throw e;}
 }
 const rows=await registry.relationshipStore.listForObject(id);
 if(!rows.some(r=>r.source_object_id===accountId&&r.target_object_id===id&&r.relationship_type==='SUBJECT_CONTEXT_ACCESS'&&r.attributes?.businessPrivateRequestDigest===requestDigest&&active(r,now)))await registry.relationshipStore.create({source_object_id:accountId,target_object_id:id,relationship_type:'SUBJECT_CONTEXT_ACCESS',attributes:{purpose:'SUBJECT_PROFILE_DISPLAY',subjectVersion:version,role:'OWNER',scopes:['profile:read','profile:write'],businessPrivateRequestDigest:requestDigest,confersOrganizationMandate:false,confersDocumentAccess:false},valid_to:expiresAt,created_by:owner});
}
async function sourceRows(context,id){return (await context.env.RUNTIME_DB.prepare("SELECT * FROM report_context_records WHERE owner_account_id=? AND person_id=? AND record_kind=?").bind(context.data.symbolicAccountIdentity.userId,'BUSINESS_CONTEXT:'+id,BUSINESS_PRIVATE_PROFILE).all()).results||[];}
async function deleteContextObject(env,owner,id,contextId){const row=await env.RUNTIME_DB.prepare('SELECT object_key FROM report_context_records WHERE record_id=? AND owner_account_id=? AND person_id=? AND record_kind=?').bind(contextId,owner,'BUSINESS_CONTEXT:'+id,BUSINESS_PRIVATE_PROFILE).first();if(row){if(row.object_key!=='private-business-context/'+contextId+'.json')fail('BUSINESS_SOURCE_OBJECT_BINDING_INVALID',409);await env.PRIVATE_REPORTS.delete(row.object_key);}}
async function deleteVersionSource(env,registry,object,version,reason,now){
 if(await hold(registry,object.object_id,now))return {retainedForLegalHold:true};
 if(version?.schema_version!==BUSINESS_PRIVATE_PROFILE)return {deleted:false};
 await deleteContextObject(env,object.metadata.canonicalAccountOwnerRef,object.object_id,version.payload.contextRecordId);
 await env.RUNTIME_DB.prepare("UPDATE pws_registry_versions SET status='withdrawn' WHERE version_id=? AND object_id=? AND schema_version=?").bind(version.version_id,object.object_id,BUSINESS_PRIVATE_PROFILE).run();
 await registry.auditStore.append({object_id:object.object_id,operation:reason,actor_id:object.metadata.canonicalAccountOwnerRef,correlation_id:'BUSINESS-PRIVATE-SOURCE-RETENTION-R1',after:{version:version.version_number,sourceObjectDeleted:true,customerTextRetainedInAudit:false}});
 return {deleted:true};
}
export async function businessPrivateWorkspace(context,body,{clock=Date.now}={}){
 context=await ownerContext(context,{erasureOnly:body?.action==='DELETE'});requireSameOrigin(context.request);const owner=context.data.symbolicAccountIdentity.userId,registry=registryFor(context,clock),now=clock();
 if(!body||Array.isArray(body)||Object.keys(body).some(k=>!['action','businessSubjectId','version','expectedVersion','requestId','input','retentionDays','processingConsent','retentionConsent','permissionToUseData','confirmed'].includes(k)))fail('BUSINESS_PROFILE_FIELDS_INVALID',400);
 if(body.action==='LIST'){
  const rows=(await context.env.RUNTIME_DB.prepare("SELECT object_id FROM pws_registry_objects WHERE object_type='SUBJECT_CONTEXT_REF' AND owner_module='PROFILE' AND status IN ('active','draft') AND json_extract(metadata_json,'$.businessPrivateProfileVersion')=? AND json_extract(metadata_json,'$.canonicalAccountOwnerRef')=? ORDER BY created_at DESC LIMIT 100").bind(BUSINESS_PRIVATE_PROFILE,owner).all()).results||[];
  const items=[];for(const row of rows){try{const result=await businessPrivateWorkspace(context,{action:'READ',businessSubjectId:row.object_id},{clock});items.push({businessSubjectId:row.object_id,version:result.version,companyLabel:result.input.companyLabel,expiresAt:result.expiresAt,sourceDigest:result.sourceDigest});}catch(e){if(![403,404,410].includes(e.status))throw e;}}return {ok:true,items,visibility:'UPLOADER_ONLY',providerCalls:0};
 }
 if(body.action==='SAVE'){
  if(body.processingConsent!==true||body.retentionConsent!==true||body.permissionToUseData!==true||!BUSINESS_DOCUMENT_GOVERNANCE.retentionDays.includes(body.retentionDays)||!Number.isSafeInteger(body.expectedVersion)||body.expectedVersion<0||typeof body.requestId!=='string'||!/^[-A-Za-z0-9_]{16,128}$/.test(body.requestId))fail('BUSINESS_PROFILE_EXPLICIT_SAVE_REQUIRED',400);
  reviewBusinessManualInput(body.input);const input=JSON.parse(JSON.stringify(body.input)),inputDigest=await digest(JSON.stringify({input,retentionDays:body.retentionDays})),requestDigest=await digest(JSON.stringify([owner,body.requestId])),id=body.businessSubjectId||'business-private:'+await digest(JSON.stringify([owner,body.requestId]));
  const processing=requireBusinessProcessingRegion(context,{now});if(processing.expiresAt&&now+body.retentionDays*86400000>Date.parse(processing.expiresAt))fail('BUSINESS_REGION_RETENTION_WINDOW_NOT_ADMITTED',503);
  let object=await registry.query.getObject(id);
  if(!object){if(body.expectedVersion!==0||body.businessSubjectId)fail('BUSINESS_PROFILE_UNAVAILABLE',404);try{await registry.registerObject({object_id:id,object_code:id,object_type:'SUBJECT_CONTEXT_REF',canonical_name:'Private customer business context',owner_module:'PROFILE',status:'draft',metadata:{contractVersion:SUBJECT_CONTEXT_VERSION,subjectType:'BUSINESS',version:1,visibility:'PRIVATE',businessPrivateProfileVersion:BUSINESS_PRIVATE_PROFILE,canonicalAccountOwnerRef:owner,dataNature:'CUSTOMER_DECLARATION_NOT_INDEPENDENTLY_VERIFIED',canonicalSubjectRef:{owner:'PWS',id},canonicalPersonRef:null}},{actor_id:owner,correlation_id:'BUSINESS-PRIVATE-PROFILE-R1'});}catch(e){if(!await registry.query.getObject(id))throw e;}}
  object=await ownedSubject(registry,id,owner,{draft:true});if(await hold(registry,id,now))fail('BUSINESS_SOURCE_RIGHTS_REVIEW_REQUIRED',409);
  const versions=await registry.versionStore.list(id),prior=versions.find(v=>v.payload?.requestDigest===requestDigest);
  if(prior){if(prior.status!=='active'||prior.payload.inputDigest!==inputDigest||Date.parse(prior.payload.expiresAt)<=now)fail('BUSINESS_SOURCE_REQUEST_CONFLICT',409);await publishReference(context,registry,id,owner,prior,now);await ensureOwnerGrant(registry,id,owner,prior.payload.expiresAt,requestDigest,now,prior.version_number);if(object.status!=='active')await registry.updateStatus(id,'active',{actor_id:owner,correlation_id:'BUSINESS-PRIVATE-PROFILE-R1'});return {ok:true,businessSubjectId:id,version:prior.version_number,sourceDigest:inputDigest,expiresAt:prior.payload.expiresAt,idempotentReplay:true,providerCalls:0};}
  if((versions[0]?.version_number||0)!==body.expectedVersion)fail('BUSINESS_SOURCE_VERSION_CONFLICT',409);
  if(object.status==='active')await authorizeSubject(registry,id,owner,{operation:'profile:write',now});
  const expiresAt=new Date(now+body.retentionDays*86400000).toISOString(),payload={schemaVersion:BUSINESS_PRIVATE_PROFILE,ownerAccountId:owner,businessSubjectId:id,expiresAt,input,sourceClass:'CUSTOMER_DECLARATION',independentlyVerified:false,rawDocumentsIncluded:false};
  const contextRecordId=await saveContextRecord(context,BUSINESS_PRIVATE_PROFILE,payload),reference={contextRecordId,inputDigest,requestDigest,expiresAt,retentionDays:body.retentionDays,sourceClass:'CUSTOMER_DECLARATION',displayNames:{en:'Private business context','zh-Hans':'私人企业资料'}};let version;
  try{version=await registry.versionStore.append({object_id:id,schema_version:BUSINESS_PRIVATE_PROFILE,payload:reference,checksum:await digest(JSON.stringify(reference)),expected_version:body.expectedVersion,created_by:owner});}catch(e){await deleteContextObject(context.env,owner,id,contextRecordId);throw e;}
  await publishReference(context,registry,id,owner,version,now);await ensureOwnerGrant(registry,id,owner,expiresAt,requestDigest,now,version.version_number);if(object.status!=='active')await registry.updateStatus(id,'active',{actor_id:owner,correlation_id:'BUSINESS-PRIVATE-PROFILE-R1'});
  return {ok:true,businessSubjectId:id,version:version.version_number,sourceDigest:inputDigest,expiresAt,visibility:'UPLOADER_ONLY',independentlyVerified:false,providerCalls:0};
 }
 const object=await ownedSubject(registry,body.businessSubjectId,owner,{draft:body.action==='DELETE'}),versions=await registry.versionStore.list(object.object_id);
 if(body.action==='DELETE'){
  if(body.confirmed!==true)fail('BUSINESS_SOURCE_DELETE_CONFIRMATION_REQUIRED',400);if(await hold(registry,object.object_id,now))fail('BUSINESS_SOURCE_LEGAL_HOLD_REVIEW_REQUIRED',409);
  await registry.updateStatus(object.object_id,'archived',{actor_id:owner,correlation_id:'BUSINESS-PRIVATE-SOURCE-DELETE-R1'});
  for(const v of versions)await deleteVersionSource(context.env,registry,object,v,'business.source.deleted',now);
  // Include encrypted pending writes from interrupted saves, never another source kind.
  for(const row of await sourceRows(context,object.object_id))await deleteContextObject(context.env,owner,object.object_id,row.record_id);
  return {ok:true,deleted:true,sourceObjectsDeleted:true,auditContainsCustomerText:false,providerCalls:0};
 }
 if(body.action!=='READ')fail('BUSINESS_PROFILE_ACTION_INVALID',400);
 const version=body.version===undefined?versions[0]:versions.find(v=>v.version_number===body.version);if(!version||version.schema_version!==BUSINESS_PRIVATE_PROFILE)fail('BUSINESS_SOURCE_VERSION_UNAVAILABLE',404);
 if(version.status!=='active'||Date.parse(version.payload.expiresAt)<=now){await deleteVersionSource(context.env,registry,object,version,'business.source.expired',now);fail('BUSINESS_SOURCE_EXPIRED',410);}
 await authorizeSubject(registry,object.object_id,owner,{operation:'profile:read',now});
 if(await digest(JSON.stringify(version.payload))!==version.checksum)fail('BUSINESS_SOURCE_REFERENCE_INTEGRITY',409);
 const source=await loadContextRecord(context,version.payload.contextRecordId,BUSINESS_PRIVATE_PROFILE);if(source.businessSubjectId!==object.object_id||source.expiresAt!==version.payload.expiresAt||await digest(JSON.stringify({input:source.input,retentionDays:version.payload.retentionDays}))!==version.payload.inputDigest)fail('BUSINESS_SOURCE_INTEGRITY',409);
 return {ok:true,businessSubjectId:object.object_id,version:version.version_number,sourceDigest:version.payload.inputDigest,expiresAt:source.expiresAt,input:source.input,assessment:reviewBusinessManualInput(source.input),visibility:'UPLOADER_ONLY',rawDocumentsIncluded:false,providerCalls:0};
}
// Same private storage and PWS metadata. No customer text is decrypted by cleanup.
// Called by the existing scheduler only when its separately governed flag/bindings
// and the full regional processing record are ready. No new cron/runtime is made.
export async function purgeExpiredBusinessPrivateSources(env,{clock=Date.now,maximum=25}={}){
 if(env.PHIOS_BUSINESS_SOURCE_RETENTION_ENABLED!=='true')return {state:'SAFE_NO_OP',deletedVersions:0};
 if(env.PHIOS_D1_MAINTENANCE_MODE!=='OFF'||!env.RUNTIME_DB?.prepare||!env.PRIVATE_REPORTS?.delete)fail('BUSINESS_RETENTION_BINDINGS_REQUIRED',503);
 if(!Number.isInteger(maximum)||maximum<1||maximum>100)fail('BUSINESS_RETENTION_BATCH_INVALID',400);
 const now=clock(),request=new Request(env.PHIOS_ENVIRONMENT==='local-test'?'https://127.0.0.1/__business-retention-synthetic':'https://business-source-maintenance.internal/scheduled');requireBusinessProcessingRegion({env,request},{now,erasureOnly:true});
 const registry=registryFor({env},clock),rows=(await env.RUNTIME_DB.prepare("SELECT v.version_id,v.object_id FROM pws_registry_versions v JOIN pws_registry_objects o ON o.object_id=v.object_id WHERE o.object_type='SUBJECT_CONTEXT_REF' AND o.owner_module='PROFILE' AND v.schema_version=? AND v.status='active' AND json_extract(o.metadata_json,'$.businessPrivateProfileVersion')=? AND json_extract(v.payload_json,'$.expiresAt')<=? ORDER BY v.created_at ASC LIMIT ?").bind(BUSINESS_PRIVATE_PROFILE,BUSINESS_PRIVATE_PROFILE,new Date(now).toISOString(),maximum).all()).results||[];let deletedVersions=0,retainedForLegalHold=0;
 for(const row of rows){const object=await registry.query.getObject(row.object_id),version=(await registry.versionStore.list(row.object_id)).find(v=>v.version_id===row.version_id);if(!object||!version||await digest(JSON.stringify(version.payload))!==version.checksum)fail('BUSINESS_RETENTION_REFERENCE_INTEGRITY',409);const result=await deleteVersionSource(env,registry,object,version,'business.source.expired.scheduled',now);if(result.deleted)deletedVersions++;if(result.retainedForLegalHold)retainedForLegalHold++;}
 return {state:'EXPIRED_PRIVATE_SOURCES_CHECKED',deletedVersions,retainedForLegalHold,decryptedCustomerRecords:0,providerCalls:0};
}
