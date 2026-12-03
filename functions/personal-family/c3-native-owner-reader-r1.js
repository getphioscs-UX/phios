// C3 read-only successor proposal. No grant issuance, provisioning or storage.
// Source selectors are supplied by C4's server-side route, never authority flags.
import {authenticate,digest} from '../account/oidc-auth.js';
import {normalizeVerifiedSymbolicAccountIdentity} from '../symbolic-method-persistence/symbolic-account-identity-v1.js';
import {profileEvidenceApi} from '../account/profile-evidence-store.js';
import {dossierEligibility} from '../profile/personal-evidence-membership.js';
import {loadOwnedDraft} from '../account/financial-will-draft-store.js';
import {requireFinancialGrant,FINANCIAL_REPORT_SCOPES} from '../professional/consent/financial-purpose-grants.js';
import {prepareSavedWill} from '../account/will-preparation-lifecycle.js';
import {createUniversalRegistry} from '../pws/registry/universal-registry.js';
import {readSubjectWorkspace} from '../profile/subject-context-r1.js';

const need=(v,code,status=409)=>{if(!v)throw Object.assign(Error(code),{code,status});};
const operations=new Set(['PROFILE_REPORT','FINANCIAL_REPORT','WILL_PREPARATION']);
function selection(context){
 const s=context.data?.c3NativeSourceSelection;
 need(s&&typeof s==='object'&&!Array.isArray(s),'C3_NATIVE_SERVER_SELECTION_REQUIRED');
 need(Object.keys(s).every(k=>['operation','locale','subjectId','objectId','draftId','expectedRef','expectedVersion'].includes(k)),'C3_NATIVE_SELECTOR_FIELDS_ONLY');
 // grantId is intentionally not a client selector: the current grant is
 // obtained by C4's already verified server selection, bound separately below.
 need(operations.has(s.operation)&&['en','zh-Hans'].includes(s.locale),'C3_NATIVE_OPERATION_UNAVAILABLE');
 return s;
}
async function identity(context){
 const who=await authenticate(context);
 need(who?.authenticated&&who.verified&&who.userId,'C3_NATIVE_ACCOUNT_REQUIRED',401);
 const bound=normalizeVerifiedSymbolicAccountIdentity(context.data?.symbolicAccountIdentity);
 need(bound&&bound.userId===who.userId&&bound.providerId===who.providerId&&bound.sessionId===who.sessionId,'C3_NATIVE_SERVER_IDENTITY_MISMATCH',403);
 return who;
}
function freshContext(context,who,url){return {...context,data:{...context.data,symbolicAccountIdentity:who},request:new Request(url||context.request.url,{method:'GET',headers:context.request.headers})};}
function pinned(s,version,ref){
 if(s.expectedVersion!==undefined)need(s.expectedVersion===version,'C3_NATIVE_SOURCE_VERSION_CHANGED');
 if(s.expectedRef)need(ref&&Object.keys(ref).every(k=>s.expectedRef[k]===ref[k]),'C3_NATIVE_SOURCE_REFERENCE_CHANGED');
}

// A positive result means only that the existing account source is readable.
// It is deliberately not a Canonical Subject or multiparty authorization.
export async function readC3NativeOwnedSource(context){
 const s=selection(context),who=await identity(context),c=freshContext(context,who);
 let source;
 if(s.operation==='PROFILE_REPORT'){
  need(typeof s.objectId==='string'&&s.objectId.length>0&&s.objectId.length<=128,'C3_NATIVE_PROFILE_OBJECT_REQUIRED');
  const eligibility=await dossierEligibility(c.env,who.userId);
  const url=new URL('/api/account-profile-evidence',c.request.url);url.searchParams.set('id',s.objectId);
  const response=await profileEvidenceApi(freshContext(c,who,url));const data=await response.json();
  need(response.ok,data.code||'C3_NATIVE_PROFILE_SOURCE_UNAVAILABLE',response.status);
  need(data.accountObject?.objectId===s.objectId&&data.accountObject.version===1&&data.view?.participantRef===who.userId&&data.view.semanticDigest,'C3_NATIVE_PROFILE_LINEAGE_MISMATCH');
  pinned(s,data.accountObject.version);
  // API owner has already verified the encrypted envelope and its digest.
  source={sourceRef:data.accountObject.objectId,sourceVersion:data.accountObject.version,contentDigest:await digest(JSON.stringify(data)),participantRef:data.view.participantRef,profileView:data.view,eligibility,expiresAt:data.accountObject.expiresAt};
 }else{
  need(typeof s.draftId==='string'&&s.draftId.length>0,'C3_NATIVE_DRAFT_SELECTION_REQUIRED');
  const kind=s.operation==='FINANCIAL_REPORT'?'FINANCIAL':'WILL';
  // Always read the current version first. A valid old encrypted row does not
  // silently pin a new product request to an obsolete source version.
  const saved=await loadOwnedDraft(c,{draftId:s.draftId,kind});pinned(s,saved.version,saved.savedDraftRef);
  source={sourceRef:saved.savedDraftRef.sourceRef,sourceVersion:saved.version,contentDigest:saved.savedDraftRef.contentDigest,savedDraftRef:saved.savedDraftRef,expiresAt:saved.expiresAt,participantRef:saved.savedDraftRef.subjectRef};
  if(kind==='FINANCIAL'){
   const existing=context.data?.c3NativeFinancialGrantSelection;
   need(existing&&Object.keys(existing).every(k=>['grantId'].includes(k))&&typeof existing.grantId==='string','C3_NATIVE_EXISTING_FINANCIAL_GRANT_REQUIRED',403);
   const grant=await requireFinancialGrant(c,{grantId:existing.grantId,source:saved.savedDraftRef,purpose:'REPORT',scopes:FINANCIAL_REPORT_SCOPES,language:s.locale});
   source={...source,input:saved.payload,authorizationRef:grant.grant_id,grantExpiresAt:grant.expires_at};
  }else{
   const preparation=await prepareSavedWill(c,{willRef:saved.savedDraftRef,language:s.locale,signatureMethod:null,intendedSigningDate:null});
   need(preparation.executedWillCreated===false&&preparation.signingExportAllowed===false,'C3_NATIVE_WILL_LEGAL_BOUNDARY_REQUIRED');
   source={...source,willRef:saved.savedDraftRef,preparation};
  }
 }
 const latest=await identity(context);need(latest.sessionId===who.sessionId,'C3_NATIVE_SESSION_CHANGED',403);
 return {schemaVersion:'PHIOS-C3-NATIVE-OWNED-SOURCE-R1',operation:s.operation,locale:s.locale,accountOwnerId:who.userId,...source,nativeSourceAvailable:true,productAuthorized:false,canonicalSubjectMapping:'NOT_ESTABLISHED_BY_ACCOUNT_OWNERSHIP',writesPerformed:0,providerCalls:0};
}

// Exact callback shape expected by the frozen two-file consumer. Until the
// existing Subject/PWS owner admits a concrete source join, fail closed after
// actually exercising native reads and the actual Subject owner. Do not invent
// a canonical Subject from an account ID or use a context "verified" flag.
export async function readAuthorizedSource(context,query={}){
 const s=selection(context);
 need(Object.keys(query).every(k=>['subjectId','locale','operation','selectedEvidenceRefs','directions'].includes(k)),'C3_NATIVE_QUERY_SELECTORS_ONLY');
 need(query.subjectId&&query.subjectId===s.subjectId&&query.operation===s.operation&&query.locale===s.locale,'C3_NATIVE_SUBJECT_SELECTOR_MISMATCH');
 const who=await identity(context);
 const workspace=await readSubjectWorkspace(createUniversalRegistry({db:context.env.RUNTIME_DB}),query.subjectId,who.userId,{locale:s.locale});
 need(workspace.subjectType==='PERSONAL','C3_NATIVE_FAMILY_SHARED_OWNER_NOT_BOUND',403);
 const native=await readC3NativeOwnedSource(context);
 // W's Subject R2 itself reports FORMAL_OWNER_NOT_BOUND. canonicalSubjectRef
 // and a generic profile:read grant are not a product/source purpose grant.
 throw Object.assign(Error('C3_NATIVE_SUBJECT_SOURCE_MAPPING_NOT_ADMITTED'),{code:'C3_NATIVE_SUBJECT_SOURCE_MAPPING_NOT_ADMITTED',status:409,nativeSourceAvailable:native.nativeSourceAvailable,subjectId:workspace.subjectId,subjectVersion:workspace.profileVersion});
}
