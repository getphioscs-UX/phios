// Proposed field on the EXISTING PWS version payload; read-only and unregistered.
// A validated proposal is not a product authorization or a new consent grant.
import {authenticate,digest} from '../account/oidc-auth.js';
import {loadCanonicalPerson} from '../account/canonical-person-store.js';
import {admitPersonUse} from '../account/person-use-policy.js';
import {createUniversalRegistry} from '../pws/registry/universal-registry.js';
import {authorizeSubject,readSubjectWorkspace} from '../profile/subject-context-r1.js';
import {readC3NativeOwnedSource} from './c3-native-owner-reader-r1.js';

export const SELF_BINDING_PROPOSED_CONTRACT='PHIOS-C3-SELF-NATIVE-SOURCE-BINDINGS-v1';
const operations={PROFILE_REPORT:'PROFILE_ACCOUNT_OBJECT',FINANCIAL_REPORT:'FINANCIAL',WILL_PREPARATION:'WILL'};
const need=(v,code,status=409)=>{if(!v)throw Object.assign(Error(code),{code,status});};
const plain=v=>v&&typeof v==='object'&&!Array.isArray(v);
const keys=(v,allowed)=>need(plain(v)&&Object.keys(v).every(k=>allowed.includes(k)),'SELF_BINDING_FIELDS_INVALID');
const id=v=>typeof v==='string'&&v.trim()===v&&v.length>0&&v.length<=200;
const version=v=>Number.isInteger(v)&&v>0;
const hash=v=>typeof v==='string'&&/^[a-f0-9]{64}$/.test(v);
async function who(context){const a=await authenticate(context);need(a?.verified&&a.authenticated&&a.userId,'SELF_BINDING_NATIVE_ACCOUNT_REQUIRED',401);return a;}
async function snapshot(context,query,actor){
 const r=createUniversalRegistry({db:context.env.RUNTIME_DB});
 const auth=await authorizeSubject(r,query.subjectId,actor.userId,{operation:'profile:read'});
 need(auth.object.metadata.subjectType==='PERSONAL','SELF_BINDING_PERSONAL_ONLY',403);
 need(auth.role==='OWNER'&&auth.grant,'SELF_BINDING_SELF_OWNER_REQUIRED',403);
 const workspace=await readSubjectWorkspace(r,query.subjectId,actor.userId,{locale:query.locale});
 const v=(await r.versionStore.list(query.subjectId))[0];
 need(v?.status==='active'&&v.version_number===workspace.profileVersion&&v.checksum===workspace.sourceVersion&&auth.grant.version===workspace.profileVersion,'SELF_BINDING_SUBJECT_VERSION_CHANGED');
 // readSubjectWorkspace already rehashes the original version payload. The
 // second version read must still have exactly those same bytes.
 need(await digest(JSON.stringify(v.payload))===workspace.sourceVersion,'SELF_BINDING_PAYLOAD_CHANGED');
 const c=v.payload.selfNativeSourceBindings;
 need(c,'SELF_BINDING_SELECTION_MISSING');
 keys(c,['schemaVersion','subjectId','subjectVersion','bindings']);
 need(c.schemaVersion===SELF_BINDING_PROPOSED_CONTRACT&&c.subjectId===query.subjectId&&c.subjectVersion===workspace.profileVersion,'SELF_BINDING_CONTRACT_OR_SUBJECT_MISMATCH');
 need(Array.isArray(c.bindings)&&c.bindings.length<=6,'SELF_BINDING_SET_INVALID');
 need(c.bindings.every(b=>plain(b)&&id(b.bindingId))&&new Set(c.bindings.map(b=>b.bindingId)).size===c.bindings.length,'SELF_BINDING_SET_INVALID');
 const found=c.bindings.filter(b=>b.operation===query.operation&&b.locale===query.locale);
 need(found.length===1,'SELF_BINDING_EXACT_OPERATION_SELECTION_REQUIRED');
 const b=found[0];
 keys(b,['bindingId','operation','locale','person','nativeParticipantRef','source','financialPersonRef','financialGrantId','selectedByAccountRef','selectedAt','expiresAt','withdrawnAt']);
 keys(b.person,['personId','personVersion','reportConsentId','reportConsentVersion']);
 keys(b.source,['kind','id','ref','version','digest']);
 need(id(b.person.personId)&&version(b.person.personVersion)&&id(b.person.reportConsentId)&&version(b.person.reportConsentVersion),'SELF_BINDING_PERSON_REFERENCE_INVALID');
 need(b.source.kind===operations[query.operation]&&id(b.source.id)&&id(b.source.ref)&&version(b.source.version)&&hash(b.source.digest),'SELF_BINDING_SOURCE_REFERENCE_INVALID');
 need(b.selectedByAccountRef===actor.userId&&b.nativeParticipantRef===actor.userId,'SELF_BINDING_PARTICIPANT_MAPPING_REQUIRED',403);
 need(Number.isFinite(Date.parse(b.selectedAt))&&Date.parse(b.selectedAt)<=Date.now()&&Date.parse(b.expiresAt)>Date.now(),'SELF_BINDING_SELECTION_EXPIRED',403);
 need(b.withdrawnAt===null,'SELF_BINDING_SELECTION_WITHDRAWN',403);
 if(query.operation==='FINANCIAL_REPORT')need(id(b.financialPersonRef)&&id(b.financialGrantId),'SELF_BINDING_FINANCIAL_SELECTION_REQUIRED');
 else need(b.financialPersonRef===undefined&&b.financialGrantId===undefined,'SELF_BINDING_PURPOSE_FIELDS_MISMATCH');
 return {workspace,auth,binding:b,payloadDigest:workspace.sourceVersion};
}
async function person(context,actor,b){
 const p=await loadCanonicalPerson(context.env,actor.userId,b.person.personId);
 need(p.subjectClass==='SELF'&&p.ownerAccountId===actor.userId&&p.consentState==='ACTIVE','SELF_BINDING_SELF_PERSON_REQUIRED',403);
 need(p.version===b.person.personVersion&&p.reportConsent?.consentId===b.person.reportConsentId&&p.reportConsent?.consentVersion===b.person.reportConsentVersion,'SELF_BINDING_PERSON_VERSION_OR_CONSENT_CHANGED');
 admitPersonUse({userId:actor.userId,person:{personId:p.personId,accountOwnerUserId:p.ownerAccountId,displayName:p.name,subjectClass:p.subjectClass},consent:p.reportConsent,purpose:'REPORT'});
 return p;
}
function nativeContext(context,actor,b,query){
 const selection={operation:query.operation,locale:query.locale,subjectId:query.subjectId,expectedVersion:b.source.version};
 if(query.operation==='PROFILE_REPORT')selection.objectId=b.source.id;else selection.draftId=b.source.id;
 return {...context,data:{...context.data,symbolicAccountIdentity:actor,c3NativeSourceSelection:selection,c3NativeFinancialGrantSelection:query.operation==='FINANCIAL_REPORT'?{grantId:b.financialGrantId}:undefined}};
}
function join(native,b,query){
 need(native.accountOwnerId===b.nativeParticipantRef&&native.participantRef===b.nativeParticipantRef,'SELF_BINDING_NATIVE_PARTICIPANT_MISMATCH');
 need(native.sourceRef===b.source.ref&&native.sourceVersion===b.source.version&&native.contentDigest===b.source.digest,'SELF_BINDING_NATIVE_SOURCE_CHANGED');
 if(query.operation==='FINANCIAL_REPORT'){
  // Explicit inventory-row-to-SELF mapping, not label guessing or member
  // discovery. Multiparty inventories require the existing Family authority.
  const people=native.input?.inventory?.people;
  need(Array.isArray(people)&&people.length===1&&people[0].personId===b.financialPersonRef,'SELF_BINDING_SINGLE_SELF_FINANCIAL_ROW_REQUIRED',403);
 }
}

export async function readC3SelfSourceBindingCandidate(context,query={}){
 keys(query,['subjectId','operation','locale']);
 need(id(query.subjectId)&&operations[query.operation]&&['en','zh-Hans'].includes(query.locale),'SELF_BINDING_OPERATION_UNAVAILABLE');
 const actor=await who(context),first=await snapshot(context,query,actor),b=first.binding;
 const p=await person(context,actor,b),nctx=nativeContext(context,actor,b,query);
 const native=await readC3NativeOwnedSource(nctx);join(native,b,query);
 // All authorities remain upstream. A source, person or selection changed
 // during the awaited native read cannot silently reuse the earlier join.
 const finalSnapshot=await snapshot(context,query,actor);
 need(finalSnapshot.payloadDigest===first.payloadDigest&&finalSnapshot.auth.grant.id===first.auth.grant.id,'SELF_BINDING_SELECTION_CHANGED_DURING_READ');
 await person(context,actor,b);
 const finalNative=await readC3NativeOwnedSource(nctx);join(finalNative,b,query);
 const finalActor=await who(context);need(finalActor.sessionId===actor.sessionId&&finalActor.userId===actor.userId,'SELF_BINDING_SESSION_CHANGED',403);
 const lineage={subjectId:query.subjectId,subjectVersion:first.workspace.profileVersion,subjectPayloadDigest:first.payloadDigest,subjectAccessRef:first.auth.grant.id,personId:p.personId,personVersion:p.version,reportConsentId:p.reportConsent.consentId,reportConsentVersion:p.reportConsent.consentVersion,nativeParticipantRef:native.participantRef,nativeSourceRef:native.sourceRef,nativeSourceVersion:native.sourceVersion,nativeContentDigest:native.contentDigest,operation:query.operation,locale:query.locale,bindingId:b.bindingId,bindingDigest:await digest(JSON.stringify(b)),financialGrantRef:native.authorizationRef||null,willAssemblyContextDigest:native.preparation?.assemblyContextDigest||null,withdrawnAt:b.withdrawnAt};
 const bindingSnapshotDigest=await digest(JSON.stringify(lineage));
 return {schemaVersion:'PHIOS-C3-SELF-SOURCE-BINDING-CANDIDATE-v1',state:'EXISTING_OWNERS_JOIN_VALIDATED_PROPOSED_CONTRACT',contractAdmission:'PENDING_C4_REVIEW_AND_SAVE_ROUTE',authorized:false,productAuthorized:false,lineage,bindingSnapshotDigest,candidateSource:{...native,subjectId:query.subjectId,subjectVersion:first.workspace.profileVersion,subjectType:'PERSONAL',participantRef:native.participantRef,operation:query.operation,authorizationRef:first.auth.grant.id,contentDigest:bindingSnapshotDigest,nativeContentDigest:native.contentDigest,admittedPersonIds:query.operation==='FINANCIAL_REPORT'?[b.financialPersonRef]:undefined,authorized:false,productAuthorized:false,sourceBindingContractAdmitted:false},writesPerformed:0,providerCalls:0};
}
