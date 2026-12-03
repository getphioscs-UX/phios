// Independent C4-review candidate. No route, environment activation or raw write DB.
// Only a C4 server-minted finite capability can commit this fixed SQL plan.
import {authenticate,digest,requireSameOrigin} from '../account/oidc-auth.js';
import {loadCanonicalPerson,listCanonicalPersons} from '../account/canonical-person-store.js';
import {profileEvidenceApi} from '../account/profile-evidence-store.js';
import {draftApi} from '../account/financial-will-draft-store.js';
import {requireFinancialGrant,FINANCIAL_REPORT_SCOPES} from '../professional/consent/financial-purpose-grants.js';
import {admitPersonUse} from '../account/person-use-policy.js';
import {createUniversalRegistry} from '../pws/registry/universal-registry.js';
import {authorizeSubject,readSubjectWorkspace,listSubjectWorkspaces} from '../profile/subject-context-r1.js';
import {readC3NativeOwnedSource} from './c3-native-owner-reader-r1.js';

const contract='PHIOS-C3-SELF-NATIVE-SOURCE-BINDINGS-v1';
const kinds={PROFILE_REPORT:'PROFILE_ACCOUNT_OBJECT',FINANCIAL_REPORT:'FINANCIAL',WILL_PREPARATION:'WILL'};
const fail=(code,status=409)=>{throw Object.assign(Error(code),{code,status});};
const need=(v,c,s)=>{if(!v)fail(c,s);};
const id=v=>typeof v==='string'&&v.trim()===v&&v.length>0&&v.length<=200;
const integer=v=>Number.isInteger(v)&&v>0;
const sha=v=>typeof v==='string'&&/^[a-f0-9]{64}$/.test(v);
const only=(v,allowed)=>need(v&&typeof v==='object'&&!Array.isArray(v)&&Object.keys(v).every(k=>allowed.includes(k)),'SELF_SERVICE_FIELDS_ONLY',400);
const json=v=>JSON.stringify(v);

function catalogueBindings(payload,subjectId,version,actorId){
 const set=payload.selfNativeSourceBindings;if(set===undefined)return [];
 need(set?.schemaVersion===contract&&set.subjectId===subjectId&&set.subjectVersion===version&&Array.isArray(set.bindings)&&set.bindings.length<=6,'SELF_CATALOGUE_BINDING_SET_INVALID');
 return set.bindings.map(b=>{
  need(id(b?.bindingId)&&kinds[b.operation]&&['en','zh-Hans'].includes(b.locale)&&id(b.person?.personId)&&id(b.source?.id)&&integer(b.source.version)&&sha(b.source.digest)&&b.selectedByAccountRef===actorId&&Number.isFinite(Date.parse(b.expiresAt))&&(b.withdrawnAt===null||Number.isFinite(Date.parse(b.withdrawnAt))),'SELF_CATALOGUE_BINDING_INVALID');
  return {bindingId:b.bindingId,operation:b.operation,locale:b.locale,personId:b.person.personId,source:{id:b.source.id,version:b.source.version,digest:b.source.digest},expiresAt:b.expiresAt,withdrawnAt:b.withdrawnAt};
 });
}

// Discovery is not authorization. Every mutation reopens the selected original
// Owner source. No private body is returned by this projection.
export async function readC3SelfSourceCatalogue(context,{locale='en'}={}){
 need(['en','zh-Hans'].includes(locale),'SELF_CATALOGUE_LOCALE_INVALID',400);
 const actor=await authenticate(context);need(actor?.verified&&actor.authenticated,'SELF_CATALOGUE_ACCOUNT_REQUIRED',401);
 const c={...context,data:{...context.data,symbolicAccountIdentity:actor}};
 const get=url=>({...c,request:new Request(new URL(url,context.request.url),{headers:context.request.headers})});
 const unpack=async response=>{const body=await response.json();need(response.ok,body.code||'SELF_CATALOGUE_OWNER_UNAVAILABLE',response.status);return body;};
 const label=(en,zh,n)=>`${locale==='en'?en:zh} ${n}`;
 const people=[],subjects=[],sources=[],unavailable=[];let grantLimitReached=false;
 const skip=e=>{if(!e.code)throw e;unavailable.push({code:e.code});};
 const listedPeople=await listCanonicalPersons(c);
 for(const p of listedPeople){
  if(p.subjectClass!=='SELF'||p.consentState!=='ACTIVE')continue;
  try{await selfPerson(c,actor,p.personId,p.version);const row=await c.env.RUNTIME_DB.prepare(C3_SELF_BINDING_SQL.PERSON).bind(actor.userId,p.personId).first();need(row?.version===p.version,'SELF_CATALOGUE_PERSON_CHANGED');people.push({id:p.personId,version:p.version,digest:row.digest,label:label('Self','本人',people.length+1),purpose:'REPORT',expiresAt:p.reportConsent.expiresAt});}catch(e){skip(e);}
 }
 const registry=createUniversalRegistry({db:c.env.RUNTIME_DB});
 const listed=await listSubjectWorkspaces(registry,actor.userId,{locale});
 for(const s of listed.items){if(s.subjectType!=='PERSONAL'||s.role!=='OWNER')continue;
  try{const w=await subject(c,actor,{subjectId:s.subjectId,expectedSubjectVersion:s.version,expectedPayloadDigest:(await registry.versionStore.list(s.subjectId))[0]?.checksum,locale});subjects.push({id:s.subjectId,version:w.v.version_number,digest:w.v.checksum,label:label('Personal workspace','个人工作区',subjects.length+1),bindings:catalogueBindings(w.v.payload,s.subjectId,w.v.version_number,actor.userId)});}catch(e){skip(e);}
 }
 let profiles=[];try{profiles=(await unpack(await profileEvidenceApi(get('/api/account-profile-evidence')))).objects||[];}catch(e){skip(e);}
 for(const p of profiles)try{const native=await readC3NativeOwnedSource({...c,data:{...c.data,c3NativeSourceSelection:{operation:'PROFILE_REPORT',locale,objectId:p.objectId}}});sources.push({id:p.objectId,version:native.sourceVersion,digest:native.contentDigest,label:label('Personal evidence','个人证据',sources.length+1),operation:'PROFILE_REPORT',purpose:'REPORT',locale,expiresAt:native.expiresAt});}catch(e){skip(e);}
 let drafts=[];try{drafts=(await unpack(await draftApi(get('/api/account-financial-will-drafts')))).drafts||[];}catch(e){skip(e);}
 for(const d of drafts){
  if(!['FINANCIAL','WILL'].includes(d.draftType))continue;
  const operation=d.draftType==='FINANCIAL'?'FINANCIAL_REPORT':'WILL_PREPARATION';
  // Original grant owner has no catalogue export. This finite owner-bound
  // SELECT discovers IDs only; requireFinancialGrant/native Owner validate each.
  const grants=d.draftType==='FINANCIAL'?(await c.env.RUNTIME_DB.prepare("SELECT grant_id FROM financial_purpose_grants WHERE owner_id=? AND source_ref=? AND source_digest=? AND purpose='REPORT' AND revoked_at IS NULL AND expires_at>? ORDER BY grant_id LIMIT 100").bind(actor.userId,`ACCOUNT_DRAFT:${d.draftId}:${d.version}`,d.digest,Date.now()).all()).results:[null];
  if(grants.length===100)grantLimitReached=true;
  for(const g of grants)try{
   const native=await readC3NativeOwnedSource({...c,data:{...c.data,c3NativeSourceSelection:{operation,locale,draftId:d.draftId,expectedVersion:d.version},c3NativeFinancialGrantSelection:g?{grantId:g.grant_id}:undefined}});
   let financial={};if(g){const grant=await requireFinancialGrant(c,{grantId:g.grant_id,source:native.savedDraftRef,purpose:'REPORT',scopes:FINANCIAL_REPORT_SCOPES,language:locale});need(native.input?.inventory?.people?.length===1&&id(native.input.inventory.people[0].personId),'SELF_CATALOGUE_SINGLE_SELF_ROW_REQUIRED',403);financial={financialPersonRef:native.input.inventory.people[0].personId,grant:{id:g.grant_id,purpose:'REPORT',locale,expiresAt:new Date(grant.expires_at).toISOString()}};}
   sources.push({id:d.draftId,version:native.sourceVersion,digest:native.contentDigest,label:label(g?'Financial draft':'Will preparation',g?'财务草稿':'遗产意向草稿',sources.length+1),operation,purpose:g?'REPORT':'WILL_PREPARATION',locale,expiresAt:native.expiresAt,...financial});
  }catch(e){skip(e);}
 }
 const end=await authenticate(context);need(end?.verified&&end.authenticated&&end.userId===actor.userId&&end.sessionId===actor.sessionId,'SELF_CATALOGUE_SESSION_CHANGED',403);
 return {schemaVersion:'C3_SELF_SOURCE_CATALOGUE_R1',people,subjects,sources,unavailable,bounded:true,mayHaveMore:listed.hasMore||listedPeople.length===100||grantLimitReached||profiles.length===50||drafts.length===100,selectionRequiresFreshOwnerValidation:true,personSourceMapping:'EXPLICIT_SELECTION_REQUIRED_NOT_INFERRED',productAuthorized:false,writesPerformed:0,providerCalls:0};
}

// Exact statements for C4 Root review. Plans contain IDs/typed parameters, not SQL.
export const C3_SELF_BINDING_SQL=Object.freeze({
 SESSION:"SELECT s.user_id FROM account_verified_sessions s JOIN users u ON u.user_id=s.user_id WHERE s.session_hash=? AND s.user_id=? AND s.issuer=? AND s.expires_at>unixepoch() AND s.revoked_at IS NULL AND u.status='active'",
 SUBJECT:"SELECT metadata_json,status FROM pws_registry_objects WHERE object_id=?",
 VERSION:"SELECT version_number,checksum,status FROM pws_registry_versions WHERE object_id=? ORDER BY version_number DESC LIMIT 1",
 ACCESS:"SELECT source_object_id,target_object_id,relationship_type,status,attributes_json,valid_from,valid_to FROM pws_registry_relationships WHERE relationship_id=? AND status='active' AND julianday(valid_from)<=julianday('now') AND (valid_to IS NULL OR julianday(valid_to)>julianday('now'))",
 ACCESS_ACCOUNT:"SELECT object_id,object_type,owner_module,status,metadata_json FROM pws_registry_objects WHERE object_id=?",
 RESTRICTIONS:"SELECT restriction_id,scope_json,status,valid_from,valid_to FROM pws_registry_restrictions WHERE object_id=? AND status='active' AND julianday(valid_from)<=julianday('now') AND (valid_to IS NULL OR julianday(valid_to)>julianday('now')) ORDER BY restriction_id",
 PERSON:"SELECT version,digest FROM account_person_versions WHERE owner_account_id=? AND person_id=? ORDER BY version DESC LIMIT 1",
 DRAFT:"SELECT object_version,digest,expires_at FROM account_financial_will_drafts WHERE user_id=? AND draft_id=? ORDER BY object_version DESC LIMIT 1",
 PROFILE:"SELECT a.payload,r.status FROM runtime_artifacts a JOIN runtimes r ON r.runtime_id=a.runtime_id WHERE a.artifact_id=? AND a.artifact_type='PROFILE_PERSONAL_EVIDENCE_OBJECT' AND r.user_id=? AND r.status='active'",
 MEMBER:"SELECT s.stripe_subscription_id,s.subscription_status,s.paid_until,s.current_period_end,o.environment,o.review_required FROM commerce_subscriptions s JOIN commerce_checkout_attempts o ON o.checkout_attempt_id=s.order_id WHERE s.stripe_subscription_id=? AND s.customer_id=? AND o.customer_id=? AND o.product_id='COM-SUBSCRIPTION-MONTHLY' AND o.environment=? AND o.review_required=0 AND s.subscription_status IN ('ACTIVE','CANCEL_AT_PERIOD_END') AND s.paid_until>unixepoch() AND s.current_period_end>unixepoch()",
 LEGACY:"SELECT e.entitlement_id,e.entitlement_status,e.purchase_id,e.expires_at,o.environment FROM digital_entitlements e JOIN commerce_purchases p ON p.purchase_id=e.purchase_id JOIN commerce_checkout_attempts o ON o.checkout_attempt_id=p.checkout_attempt_id WHERE e.purchase_id=? AND e.customer_id=? AND e.product_id='COM-REPORT-PROFILE-FULL' AND e.entitlement_status='active' AND (e.expires_at IS NULL OR e.expires_at>strftime('%Y-%m-%dT%H:%M:%fZ','now')) AND p.purchase_state='purchased' AND o.customer_id=e.customer_id AND o.review_required=0 AND o.order_state IN ('FULFILLED','FULFILLMENT_PENDING') AND o.environment=?",
 FINANCIAL_GRANT:"SELECT grant_id,owner_id,purpose,source_ref,source_digest,data_scopes,recipient_ref,jurisdiction_scope,service_scope,expires_at,revoked_at FROM financial_purpose_grants WHERE grant_id=? AND owner_id=? AND revoked_at IS NULL AND expires_at>unixepoch()*1000",
 ACCOUNT_REFERENCE:"SELECT object_id,object_code,metadata_json,status FROM pws_registry_objects WHERE object_type='ACCOUNT_REFERENCE' AND owner_module='ACCOUNT' AND status='active' AND json_extract(metadata_json,'$.canonicalAccountId')=? ORDER BY object_id LIMIT 2",
 EXISTING_SELF:"SELECT object_id,metadata_json,status FROM pws_registry_objects WHERE object_type='SUBJECT_CONTEXT_REF' AND status='active' AND json_extract(metadata_json,'$.subjectType')='PERSONAL' AND json_extract(metadata_json,'$.selfProvision.accountRef')=? AND json_extract(metadata_json,'$.selfProvision.personId')=? ORDER BY object_id LIMIT 2",
 CREATE_OBJECT:"INSERT INTO pws_registry_objects(object_id,object_code,object_type,canonical_name,owner_module,schema_version,status,metadata_json,created_at,updated_at) VALUES(?,?,?,?,?,?,'active',?,?,?)",
 INITIAL_VERSION:"INSERT INTO pws_registry_versions(version_id,object_id,version_number,schema_version,payload_json,checksum,status,created_by,created_at) VALUES(?,?,1,?,?,?,'active',?,?)",
 OUTBOX:"INSERT INTO pws_registry_outbox(event_id,aggregate_id,event_type,event_version,payload_json,occurred_at) VALUES(?,?,?,1,?,?)",
 APPEND_VERSION:"INSERT INTO pws_registry_versions(version_id,object_id,version_number,schema_version,payload_json,checksum,status,created_by,created_at) SELECT ?,?,?,?,?,?,'active',?,? WHERE EXISTS(SELECT 1 FROM pws_registry_objects WHERE object_id=? AND metadata_json=? AND status='active') AND (SELECT MAX(version_number) FROM pws_registry_versions WHERE object_id=?)=?",
 UPDATE_METADATA:"UPDATE pws_registry_objects SET metadata_json=?,updated_at=? WHERE object_id=? AND metadata_json=? AND status='active'",
 SELF_ACCESS:"INSERT INTO pws_registry_relationships(relationship_id,source_object_id,target_object_id,relationship_type,status,attributes_json,valid_from,valid_to,created_by,created_at) VALUES(?,?,?,'SUBJECT_CONTEXT_ACCESS','active',?,?,?,?,?)",
 AUDIT:"INSERT INTO pws_registry_audit(audit_id,object_id,operation,actor_id,correlation_id,before_json,after_json,occurred_at) VALUES(?,?,?,?,?,?,?,?)"
});

// D1 batch assertions: a zero-row UPDATE is not an error. These fixed SELECT
// statements deliberately throw a SQLite JSON-path error on a failed condition,
// inside the same batch, so D1 rolls back every preceding dependent write.
const abort="json_extract('{}','C3_SELF_BINDING_ATOMIC_CONFLICT')";
const projections={
 SESSION:'s.user_id',SUBJECT:'metadata_json,status',VERSION:'version_number,checksum,status',ACCESS:'source_object_id,target_object_id,relationship_type,status,attributes_json,valid_from,valid_to',ACCESS_ACCOUNT:'object_id,object_type,owner_module,status,metadata_json',RESTRICTIONS:'restriction_id,scope_json,status,valid_from,valid_to',PERSON:'version,digest',DRAFT:'object_version,digest,expires_at',PROFILE:'a.payload,r.status',MEMBER:'s.stripe_subscription_id,s.subscription_status,s.paid_until,s.current_period_end,o.environment,o.review_required',LEGACY:'e.entitlement_id,e.entitlement_status,e.purchase_id,e.expires_at,o.environment',FINANCIAL_GRANT:'grant_id,owner_id,purpose,source_ref,source_digest,data_scopes,recipient_ref,jurisdiction_scope,service_scope,expires_at,revoked_at',ACCOUNT_REFERENCE:'object_id,object_code,metadata_json,status',EXISTING_SELF:'object_id,metadata_json,status'
};
const assertions=Object.fromEntries(Object.entries(projections).map(([id,columns])=>{
 const rowSql=C3_SELF_BINDING_SQL[id].replace(/^SELECT [\s\S]*? FROM /,`SELECT json_array(${columns}) AS snapshot FROM `);
 return ['ASSERT_'+id,`SELECT CASE WHEN (SELECT json_group_array(json(snapshot)) FROM (${rowSql}))=json(?) THEN 1 ELSE ${abort} END AS ok`];
}));
export const C3_SELF_BINDING_D1_SQL=Object.freeze({...C3_SELF_BINDING_SQL,...assertions,
 ASSERT_CLOCK:`SELECT CASE WHEN ? IS NULL OR (CAST(strftime('%s','now') AS INTEGER)*1000+CAST(substr(strftime('%f','now'),4,3) AS INTEGER))<? THEN 1 ELSE ${abort} END AS ok`,
 ASSERT_NEW_VERSION:`SELECT CASE WHEN EXISTS(SELECT 1 FROM pws_registry_versions WHERE version_id=? AND object_id=? AND version_number=? AND payload_json=? AND checksum=? AND created_by=? AND status='active') THEN 1 ELSE ${abort} END AS ok`,
 ASSERT_NEW_METADATA:`SELECT CASE WHEN EXISTS(SELECT 1 FROM pws_registry_objects WHERE object_id=? AND metadata_json=? AND status='active') THEN 1 ELSE ${abort} END AS ok`,
 ASSERT_NEW_OBJECT:`SELECT CASE WHEN EXISTS(SELECT 1 FROM pws_registry_objects WHERE object_id=? AND object_type=? AND owner_module=? AND metadata_json=? AND status='active') THEN 1 ELSE ${abort} END AS ok`,
 ASSERT_NEW_ACCESS:`SELECT CASE WHEN EXISTS(SELECT 1 FROM pws_registry_relationships WHERE relationship_id=? AND source_object_id=? AND target_object_id=? AND attributes_json=? AND created_by=? AND relationship_type='SUBJECT_CONTEXT_ACCESS' AND status='active') THEN 1 ELSE ${abort} END AS ok`,
 ASSERT_NEW_AUDIT:`SELECT CASE WHEN EXISTS(SELECT 1 FROM pws_registry_audit WHERE audit_id=? AND object_id=? AND actor_id=? AND before_json IS ? AND after_json IS ?) THEN 1 ELSE ${abort} END AS ok`,
 ASSERT_NEW_OUTBOX:`SELECT CASE WHEN EXISTS(SELECT 1 FROM pws_registry_outbox WHERE event_id=? AND aggregate_id=? AND event_type=? AND payload_json=?) THEN 1 ELSE ${abort} END AS ok`
});
export function buildC3SelfBindingD1Batch(plan){
 need(plan.schemaVersion==='C3_SELF_BINDING_FINITE_WRITE_PLAN_R1','SELF_SERVICE_PLAN_INVALID');
 const batch=[],clock=()=>batch.push({statementId:'ASSERT_CLOCK',params:[plan.hardExpiresAt,plan.hardExpiresAt]});
 const guard=g=>{need(projections[g.statementId],'SELF_SERVICE_GUARD_ID_INVALID');const columns=projections[g.statementId].split(',').map(c=>c.split('.').at(-1));const project=v=>columns.map(c=>{need(Object.hasOwn(v,c),'SELF_SERVICE_GUARD_COLUMN_MISSING');return v[c];});const rows=g.all?g.expected.map(project):g.expected?[project(g.expected)]:[];return {statementId:'ASSERT_'+g.statementId,params:[...g.params,json(rows)]};};
 clock();batch.push(...plan.guards.map(guard));
 for(const w of plan.writes){
  const p=w.params;batch.push(w);
  if(w.statementId==='APPEND_VERSION')batch.push({statementId:'ASSERT_NEW_VERSION',params:[p[0],p[1],p[2],p[4],p[5],p[6]]});
  else if(w.statementId==='INITIAL_VERSION')batch.push({statementId:'ASSERT_NEW_VERSION',params:[p[0],p[1],1,p[3],p[4],p[5]]});
  else if(w.statementId==='UPDATE_METADATA')batch.push({statementId:'ASSERT_NEW_METADATA',params:[p[2],p[0]]});
  else if(w.statementId==='CREATE_OBJECT')batch.push({statementId:'ASSERT_NEW_OBJECT',params:[p[0],p[2],p[4],p[6]]});
  else if(w.statementId==='SELF_ACCESS')batch.push({statementId:'ASSERT_NEW_ACCESS',params:[p[0],p[1],p[2],p[3],p[6]]});
  else if(w.statementId==='AUDIT')batch.push({statementId:'ASSERT_NEW_AUDIT',params:[p[0],p[1],p[3],p[5],p[6]]});
  else if(w.statementId==='OUTBOX')batch.push({statementId:'ASSERT_NEW_OUTBOX',params:[p[0],p[1],p[2],p[3]]});
  else fail('SELF_SERVICE_WRITE_ID_INVALID');
 }
 // Our own writes change Subject/version/account discovery, but do not change
 // sessions, persons, sources, purpose rights, the prior ACL or restrictions.
 const unchanged=new Set(['SESSION','PERSON','DRAFT','PROFILE','MEMBER','LEGACY','FINANCIAL_GRANT','ACCESS','ACCESS_ACCOUNT','RESTRICTIONS']);
 batch.push(...plan.guards.filter(g=>unchanged.has(g.statementId)).map(guard));clock();return batch;
}

async function selfPerson(context,actor,personId,expectedVersion){
 need(id(personId)&&integer(expectedVersion),'SELF_SERVICE_PERSON_SELECTION_REQUIRED',400);
 const p=await loadCanonicalPerson(context.env,actor.userId,personId);
 need(p.ownerAccountId===actor.userId&&p.subjectClass==='SELF'&&p.consentState==='ACTIVE'&&p.version===expectedVersion,'SELF_SERVICE_PERSON_CHANGED_OR_NOT_SELF',403);
 admitPersonUse({userId:actor.userId,person:{personId:p.personId,accountOwnerUserId:p.ownerAccountId,displayName:p.name,subjectClass:p.subjectClass},consent:p.reportConsent,purpose:'REPORT'});
 return p;
}

async function createPersonalSelf(context,input){
 only(input,['action','personId','expectedPersonVersion','confirmCreateSelfSubject','expiresAt']);
 need(input.confirmCreateSelfSubject===true,'SELF_SERVICE_EXPLICIT_SELF_CREATE_REQUIRED',403);
 const actor=await authenticate(context);need(actor?.verified&&actor.authenticated,'SELF_SERVICE_NATIVE_ACCOUNT_REQUIRED',401);
 const cap=context.data?.c3SelfBindingMutationCapability;
 need(cap&&typeof cap.createPersonalSelfSubject==='function','SELF_SERVICE_C4_CREATE_CAPABILITY_REQUIRED',503);
 const p=await selfPerson(context,actor,input.personId,input.expectedPersonVersion);
 const expiry=input.expiresAt?Date.parse(input.expiresAt):Date.parse(p.reportConsent.expiresAt);
 need(Number.isFinite(expiry)&&expiry>Date.now()&&expiry<=Date.parse(p.reportConsent.expiresAt),'SELF_SERVICE_CHOICE_EXPIRY_INVALID',400);
 const guards=[];
 async function guard(statementId,params,all=false){const q=context.env.RUNTIME_DB.prepare(C3_SELF_BINDING_SQL[statementId]).bind(...params),expected=all?(await q.all()).results:await q.first();need(all||expected,'SELF_SERVICE_SOURCE_GUARD_UNAVAILABLE');guards.push({statementId,params,all,expected});return expected;}
 await guard('SESSION',[actor.sessionId,actor.userId,actor.providerId]);
 const personRow=await guard('PERSON',[actor.userId,p.personId]);
 need(personRow.version===p.version&&personRow.digest===await digest(JSON.stringify(p)),'SELF_SERVICE_PERSON_CHANGED_DURING_PREPARE');
 const accounts=await guard('ACCOUNT_REFERENCE',[actor.userId],true);need(accounts.length<=1,'SELF_SERVICE_ACCOUNT_REFERENCE_AMBIGUOUS');
 const old=await guard('EXISTING_SELF',[actor.userId,p.personId],true);need(old.length===0,'SELF_SERVICE_SELF_SUBJECT_ALREADY_EXISTS');
 const timestamp=new Date().toISOString(),subjectId='SELF-SUBJECT-'+crypto.randomUUID(),accountRef=accounts[0]?.object_id||'SELF-ACCOUNT-REF-'+await digest(actor.userId),subjectCode=subjectId,auditId=crypto.randomUUID();
 const payload={dimensions:{identity:[],expression:[],relationships:[],environment:[],growth:[],potential:[]},evidence:[],worldContext:[],selfNativeSourceBindings:{schemaVersion:contract,subjectId,subjectVersion:1,bindings:[]}};
 const payloadJson=json(payload),payloadDigest=await digest(payloadJson);
 const metadata={contractVersion:'SUBJECT-CONTEXT-R1',subjectType:'PERSONAL',visibility:'PRIVATE',version:1,currentPayloadDigest:payloadDigest,selfProvision:{policyVersion:'C3_SELF_ISOLATED_QA_R1',accountRef:actor.userId,personId:p.personId,personVersionAtCreation:p.version,reportConsentIdAtCreation:p.reportConsent.consentId,reportConsentVersionAtCreation:p.reportConsent.consentVersion}};
 const writes=[];
 const registration=(objectId,objectCode,type,ownerModule,canonicalName,meta)=>{
  writes.push({statementId:'CREATE_OBJECT',params:[objectId,objectCode,type,canonicalName,ownerModule,'pws-v1',json(meta),timestamp,timestamp]});
  writes.push({statementId:'AUDIT',params:[crypto.randomUUID(),objectId,'registry.object.registered',actor.userId,auditId,null,json({object_id:objectId,object_code:objectCode,object_type:type,owner_module:ownerModule,metadata:meta}),timestamp]});
  writes.push({statementId:'OUTBOX',params:[crypto.randomUUID(),objectId,'pws.registry.object.registered',json({object_id:objectId,object_code:objectCode}),timestamp]});
 };
 if(!accounts.length)registration(accountRef,accountRef,'ACCOUNT_REFERENCE','ACCOUNT','Existing account reference',{canonicalAccountId:actor.userId});
 registration(subjectId,subjectCode,'SUBJECT_CONTEXT_REF','PROFILE','Private personal context',metadata);
 writes.push({statementId:'INITIAL_VERSION',params:[crypto.randomUUID(),subjectId,'pws-v1',payloadJson,payloadDigest,actor.userId,timestamp]});
 writes.push({statementId:'SELF_ACCESS',params:[crypto.randomUUID(),accountRef,subjectId,json({purpose:'SUBJECT_PROFILE_DISPLAY',subjectVersion:1,role:'OWNER',scopes:['profile:read','profile:write']}),timestamp,new Date(expiry).toISOString(),actor.userId,timestamp]});
 const fresh=await selfPerson(context,actor,input.personId,input.expectedPersonVersion);need(await digest(JSON.stringify(fresh))===personRow.digest,'SELF_SERVICE_PERSON_CHANGED_DURING_PREPARE');
 const plan={schemaVersion:'C3_SELF_BINDING_FINITE_WRITE_PLAN_R1',actorId:actor.userId,subjectId,action:'CREATE_PERSONAL_SELF',expectedVersion:0,newVersion:1,payloadDigest,accountReferenceId:accountRef,reusedAccountReference:accounts.length===1,auditId,hardExpiresAt:expiry,guards,writes};
 plan.d1Batch=buildC3SelfBindingD1Batch(plan);
 const result=await cap.createPersonalSelfSubject(plan);
 need(result?.committed===true&&result.subjectId===subjectId&&result.version===1&&result.payloadDigest===payloadDigest,'SELF_SERVICE_COMMIT_RECEIPT_MISMATCH');
 return {state:'PROPOSED_PRIVATE_SELF_SUBJECT_CREATED_LOCAL_CAPABILITY',subjectId,subjectVersion:1,payloadDigest,accountReferenceId:accountRef,reusedAccountReference:accounts.length===1,personId:p.personId,personVersion:p.version,auditId,authIdentityCreated:false,contractAdmission:'PENDING_C4_ROOT_AND_QA_SAVE_REVIEW',authorized:false,productAuthorized:false,providerCalls:0};
}

async function subject(context,actor,input){
 const r=createUniversalRegistry({db:context.env.RUNTIME_DB});
 const auth=await authorizeSubject(r,input.subjectId,actor.userId,{operation:'profile:write'});
 need(auth.role==='OWNER'&&auth.object.metadata.subjectType==='PERSONAL','SELF_SERVICE_SELF_OWNER_ONLY',403);
 need(auth.object.metadata.visibility==='PRIVATE','SELF_SERVICE_PRIVATE_SUBJECT_REQUIRED',403);
 const workspace=await readSubjectWorkspace(r,input.subjectId,actor.userId,{locale:input.locale||'en'});
 const v=(await r.versionStore.list(input.subjectId))[0];
 need(v?.version_number===input.expectedSubjectVersion&&workspace.profileVersion===input.expectedSubjectVersion&&v.checksum===input.expectedPayloadDigest&&workspace.sourceVersion===v.checksum&&await digest(JSON.stringify(v.payload))===v.checksum,'SELF_SERVICE_SUBJECT_CAS_CONFLICT');
 const view=await r.query.getObjectView(input.subjectId),access=view.relationships.find(a=>a.relationship_id===auth.grant.id),attrs=JSON.parse(access.attributes_json);
 // Do not replace a case-backed authority with a direct grant. Its original
 // PWS owner must provide the corresponding finite write contract separately.
 need(!attrs.dependencyOwner,'SELF_SERVICE_CASE_OWNER_CAPABILITY_REQUIRED',403);
 return {auth,workspace,v,access,attrs};
}
async function selected(context,actor,input){
 need(id(input.personId)&&integer(input.expectedPersonVersion)&&kinds[input.operation]&&['en','zh-Hans'].includes(input.locale)&&id(input.sourceId)&&integer(input.expectedSourceVersion)&&sha(input.expectedSourceDigest),'SELF_SERVICE_SELECTION_REQUIRED',400);
 const p=await selfPerson(context,actor,input.personId,input.expectedPersonVersion);
 const selection={operation:input.operation,locale:input.locale,subjectId:input.subjectId,expectedVersion:input.expectedSourceVersion};
 if(input.operation==='PROFILE_REPORT')selection.objectId=input.sourceId;else selection.draftId=input.sourceId;
 const c={...context,data:{...context.data,symbolicAccountIdentity:actor,c3NativeSourceSelection:selection,c3NativeFinancialGrantSelection:input.operation==='FINANCIAL_REPORT'?{grantId:input.financialGrantId}:undefined}};
 const native=await readC3NativeOwnedSource(c);
 need(native.contentDigest===input.expectedSourceDigest&&native.participantRef===actor.userId,'SELF_SERVICE_SOURCE_CHANGED');
 if(input.operation==='FINANCIAL_REPORT')need(id(input.financialGrantId)&&id(input.financialPersonRef)&&native.input?.inventory?.people?.length===1&&native.input.inventory.people[0].personId===input.financialPersonRef,'SELF_SERVICE_SINGLE_SELF_FINANCIAL_ROW_REQUIRED',403);
 else need(input.financialGrantId===undefined&&input.financialPersonRef===undefined,'SELF_SERVICE_PURPOSE_FIELDS_INVALID',400);
 const expiry=Date.parse(input.expiresAt),maxExpiry=Math.min(Date.parse(p.reportConsent.expiresAt),Date.parse(native.expiresAt),native.grantExpiresAt||Infinity,native.eligibility?.expiresAt?native.eligibility.expiresAt*1000:Infinity);
 need(Number.isFinite(expiry)&&expiry>Date.now()&&expiry<=maxExpiry,'SELF_SERVICE_CHOICE_EXPIRY_INVALID',400);
 return {p,native,c,expiry};
}

// Fixed server context only. A JSON request cannot supply this commit function.
// The capability is independently minted/limited by C4 Root; no global DB OFF.
export async function handleC3SelfSourceBindingMutation(context,input){
 need(context.request.method==='POST','SELF_SERVICE_POST_REQUIRED',405);requireSameOrigin(context.request);
 if(input?.action==='CREATE_PERSONAL_SELF')return createPersonalSelf(context,input);
 const common=['action','subjectId','expectedSubjectVersion','expectedPayloadDigest','bindingId'];
 const selectionFields=['personId','expectedPersonVersion','operation','locale','sourceId','expectedSourceVersion','expectedSourceDigest','financialGrantId','financialPersonRef','expiresAt'];
 only(input,input?.action==='withdraw'?common:[...common,...selectionFields]);
 need(['select','replace','withdraw'].includes(input.action)&&id(input.subjectId)&&integer(input.expectedSubjectVersion)&&sha(input.expectedPayloadDigest),'SELF_SERVICE_EXISTING_SUBJECT_REQUIRED',400);
 const actor=await authenticate(context);need(actor?.verified&&actor.authenticated,'SELF_SERVICE_NATIVE_ACCOUNT_REQUIRED',401);
 const cap=context.data?.c3SelfBindingMutationCapability;
 need(cap&&typeof cap.commitSelfSourceBinding==='function','SELF_SERVICE_C4_WRITE_CAPABILITY_REQUIRED',503);
 const s=await subject(context,actor,input),oldPayload=s.v.payload,payload=structuredClone(oldPayload);
 const existing=payload.selfNativeSourceBindings;
 if(existing)need(existing.schemaVersion===contract&&existing.subjectId===input.subjectId&&existing.subjectVersion===input.expectedSubjectVersion&&Array.isArray(existing.bindings),'SELF_SERVICE_EXISTING_CONTRACT_MISMATCH');
 const bindings=structuredClone(existing?.bindings||[]),at=bindings.findIndex(b=>b.bindingId===input.bindingId),timestamp=new Date().toISOString();let b,source;
 need(bindings.every(b=>b.selectedByAccountRef===actor.userId&&b.nativeParticipantRef===actor.userId),'SELF_SERVICE_FOREIGN_SELECTION_IN_SELF_SUBJECT',403);
 if(input.action==='withdraw'){
  need(id(input.bindingId)&&at>=0&&bindings[at].selectedByAccountRef===actor.userId&&bindings[at].nativeParticipantRef===actor.userId,'SELF_SERVICE_OWN_SELECTION_REQUIRED',403);
  need(bindings[at].withdrawnAt===null,'SELF_SERVICE_ALREADY_WITHDRAWN');
  // Withdrawal only removes this own choice; upstream source entitlement may
  // already be revoked. No source content is read or newly authorized here.
  b={...bindings[at],withdrawnAt:timestamp};bindings[at]=b;
 }else{
  source=await selected(context,actor,input);
  const anchor=s.auth.object.metadata.selfProvision;
  if(anchor)need(anchor.accountRef===actor.userId&&anchor.personId===source.p.personId,'SELF_SERVICE_SELF_ANCHOR_CONFLICT',403);
  need(bindings.every(b=>b.withdrawnAt!==null||b.person?.personId===source.p.personId),'SELF_SERVICE_PERSON_BINDING_CONFLICT');
  const slot=bindings.findIndex(b=>b.operation===input.operation&&b.locale===input.locale);
  if(input.action==='select')need(slot<0&&input.bindingId===undefined,'SELF_SERVICE_EXPLICIT_REPLACE_REQUIRED');
  else need(id(input.bindingId)&&at>=0&&slot===at,'SELF_SERVICE_REPLACE_SLOT_MISMATCH');
  b={bindingId:input.action==='replace'?input.bindingId:crypto.randomUUID(),operation:input.operation,locale:input.locale,person:{personId:source.p.personId,personVersion:source.p.version,reportConsentId:source.p.reportConsent.consentId,reportConsentVersion:source.p.reportConsent.consentVersion},nativeParticipantRef:actor.userId,source:{kind:kinds[input.operation],id:input.sourceId,ref:source.native.sourceRef,version:source.native.sourceVersion,digest:source.native.contentDigest},...(input.operation==='FINANCIAL_REPORT'?{financialPersonRef:input.financialPersonRef,financialGrantId:input.financialGrantId}:{}),selectedByAccountRef:actor.userId,selectedAt:timestamp,expiresAt:input.expiresAt,withdrawnAt:null};
  if(input.action==='select')bindings.push(b);else bindings[at]=b;
 }
 need(bindings.length<=6&&new Set(bindings.map(b=>b.bindingId)).size===bindings.length&&new Set(bindings.map(b=>b.operation+'|'+b.locale)).size===bindings.length,'SELF_SERVICE_BINDINGS_INVALID');
 const version=input.expectedSubjectVersion+1;payload.selfNativeSourceBindings={schemaVersion:contract,subjectId:input.subjectId,subjectVersion:version,bindings};
 const payloadJson=json(payload),payloadDigest=await digest(payloadJson),metadata={...s.auth.object.metadata,version,currentPayloadDigest:payloadDigest},auditId=crypto.randomUUID(),newAccessId=crypto.randomUUID();
 const guards=[];
 async function guard(statementId,params,all=false){const q=context.env.RUNTIME_DB.prepare(C3_SELF_BINDING_SQL[statementId]).bind(...params),expected=all?(await q.all()).results:await q.first();need(all||expected,'SELF_SERVICE_SOURCE_GUARD_UNAVAILABLE');guards.push({statementId,params,all,expected});}
 await guard('SESSION',[actor.sessionId,actor.userId,actor.providerId]);await guard('SUBJECT',[input.subjectId]);await guard('VERSION',[input.subjectId]);await guard('ACCESS',[s.auth.grant.id]);await guard('ACCESS_ACCOUNT',[s.access.source_object_id]);await guard('RESTRICTIONS',[input.subjectId],true);
 if(source){
  await guard('PERSON',[actor.userId,source.p.personId]);
  if(input.operation==='PROFILE_REPORT'){
   await guard('PROFILE',[input.sourceId,actor.userId]);const e=source.native.eligibility;
   if(e.basis==='ACTIVE_RM19_MEMBERSHIP')await guard('MEMBER',[e.subscriptionId,actor.userId,actor.userId,context.env.STRIPE_ENVIRONMENT==='LIVE'?'LIVE':'QA']);
   else await guard('LEGACY',[e.purchaseId,actor.userId,context.env.STRIPE_ENVIRONMENT==='LIVE'?'LIVE':'QA']);
  }else{await guard('DRAFT',[actor.userId,input.sourceId]);if(input.operation==='FINANCIAL_REPORT')await guard('FINANCIAL_GRANT',[input.financialGrantId,actor.userId]);}
  // Match the captured guard rows to another real Owner read; a change while
  // guards were being collected cannot validate stale native/person data.
  const fresh=await selected(context,actor,input);need(fresh.native.contentDigest===source.native.contentDigest&&await digest(JSON.stringify(fresh.p))===await digest(JSON.stringify(source.p)),'SELF_SERVICE_SOURCE_CHANGED_DURING_PREPARE');
 }
 const unchanged=await subject(context,actor,input);need(unchanged.v.checksum===s.v.checksum&&unchanged.auth.grant.id===s.auth.grant.id&&unchanged.access.attributes_json===s.access.attributes_json&&unchanged.access.valid_to===s.access.valid_to&&unchanged.auth.object.metadata_json===s.auth.object.metadata_json,'SELF_SERVICE_CAS_CHANGED_DURING_PREPARE');
 const afterAccess={...s.attrs,subjectVersion:version,role:'OWNER',scopes:[...s.attrs.scopes]};
 const auditBefore={subjectVersion:input.expectedSubjectVersion,payloadDigest:s.v.checksum,bindingId:input.action==='select'?null:b.bindingId,sourceRef:at>=0?existing.bindings[at].source:null,accessRef:s.auth.grant.id};
 const auditAfter={subjectVersion:version,payloadDigest,bindingId:b.bindingId,action:input.action,personRef:b.person,sourceRef:b.source,operation:b.operation,locale:b.locale,withdrawnAt:b.withdrawnAt,accessRef:newAccessId};
 const writes=[
  {statementId:'APPEND_VERSION',params:[crypto.randomUUID(),input.subjectId,version,s.v.schema_version,payloadJson,payloadDigest,actor.userId,timestamp,input.subjectId,s.auth.object.metadata_json,input.subjectId,input.expectedSubjectVersion]},
  {statementId:'UPDATE_METADATA',params:[json(metadata),timestamp,input.subjectId,s.auth.object.metadata_json]},
  {statementId:'SELF_ACCESS',params:[newAccessId,s.access.source_object_id,input.subjectId,json(afterAccess),timestamp,s.access.valid_to,actor.userId,timestamp]},
  {statementId:'AUDIT',params:[auditId,input.subjectId,'c3.self.source.'+input.action,actor.userId,auditId,json(auditBefore),json(auditAfter),timestamp]}
 ];
 const plan={schemaVersion:'C3_SELF_BINDING_FINITE_WRITE_PLAN_R1',actorId:actor.userId,subjectId:input.subjectId,action:input.action,expectedVersion:input.expectedSubjectVersion,newVersion:version,expectedPayloadDigest:s.v.checksum,payloadDigest,choiceBindingId:b.bindingId,auditId,hardExpiresAt:source?source.expiry:null,guards,writes};
 plan.externalWitnesses=source?.native.preparation?.assemblyContextDigest?[{kind:'WILL_PREPARATION_IMMUTABLE_REGISTRIES',assemblyContextDigest:source.native.preparation.assemblyContextDigest,templateDigest:source.native.preparation.assemblyContext.templateDigest,clauseRegistryDigest:source.native.preparation.assemblyContext.clauseRegistryDigest,jurisdictionRegistryDigest:source.native.preparation.assemblyContext.jurisdictionRegistryDigest,legalExecutionAuthorized:false}]:[];
 plan.d1Batch=buildC3SelfBindingD1Batch(plan);
 const result=await cap.commitSelfSourceBinding(plan);
 need(result?.committed===true&&result.subjectId===input.subjectId&&result.version===version&&result.payloadDigest===payloadDigest,'SELF_SERVICE_COMMIT_RECEIPT_MISMATCH');
 return {state:'PROPOSED_SELF_SELECTION_SAVED_LOCAL_CAPABILITY',subjectId:input.subjectId,subjectVersion:version,payloadDigest,bindingId:b.bindingId,auditId,sourceRef:b.source.ref,sourceVersion:b.source.version,sourceDigest:b.source.digest,withdrawnAt:b.withdrawnAt,contractAdmission:'PENDING_C4_ROOT_AND_QA_SAVE_REVIEW',authorized:false,productAuthorized:false,providerCalls:0};
}
