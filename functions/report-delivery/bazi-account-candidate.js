import {commercialReportsEnabled,requireCommercialReportRelease,resolveCommercialReportWorkerOwner} from './report-commercial-admission-r1.js';
import {assertQaReportPaidJobAdmission} from './qa-report-purchase-scope-r1.js';
import {assertPaidReportWorkerFence} from './paid-report-worker-fence.js';
import {personIdentity,loadCanonicalPersonSubject} from '../account/canonical-person-store.js';
import {ownedReportPresentation} from '../commerce/book-commerce-store.js';
import {requireP9Owner} from './p9-canary-admission.js';
import {executeAndProjectMcd5CurrentRequest} from '../method-client-delivery/canonical-projection-runtime-current.js';
import {reportBirthInputFingerprint} from '../canonical-presentation-runtime/report-cover-subject.js';
import {sha256Stable} from '../interpretation-runtime/mir7-utils.js';
const fail=(code,status)=>{throw Object.assign(new Error(code),{code,status});};

const frozenSourceHash=/^[a-f0-9]{64}$/;
async function readBaziFrozenNativeSource(context,{grant,job,subject}){
 const deny=()=>fail('BAZI_FROZEN_SOURCE_NOT_VERIFIED',409);
 const store=context.env.PRIVATE_REPORTS;
 if(!store?.get||!store?.put||!frozenSourceHash.test(grant.sourceManifestDigest||'')||typeof grant.sourceManifestKey!=='string'||!grant.sourceManifestKey.startsWith('qa/c1-source-preparation/')||!grant.sourceManifestKey.endsWith('/manifest.json'))deny();
 const object=await store.get(grant.sourceManifestKey);if(!object)deny();
 const {manifestDigest,...manifest}=await object.json();
 if(manifestDigest!==grant.sourceManifestDigest||await sha256Stable(manifest)!==manifestDigest||manifest.schemaVersion!=='QA_THREE_METHOD_PRIVATE_SOURCE_V1'||manifest.manifestKey!==grant.sourceManifestKey||manifest.ownerAccountId!==job.ownerAccountId||manifest.personId!==job.personId||manifest.personVersion!==job.personVersion||manifest.providerCalls!==0||manifest.commercialAdmission!==false||manifest.customerPublicationAllowed!==false||!Array.isArray(manifest.sources)||manifest.sources.length!==3||manifest.sources.map(s=>s.methodCode).join(',')!=='BZR,ZWR,AST')deny();
 const subjectView={person:subject.person,personVersion:subject.personVersion,canonicalBirthInput:subject.canonicalBirthInput,calculationSex:subject.calculationSex,methodConsent:subject.methodConsent,reportConsent:subject.reportConsent,birthSourceRef:subject.birthSourceRef};
 if(manifest.subjectFingerprint!==await sha256Stable(subjectView))deny();
 const source=manifest.sources[0],keys=['ownerAccountId','personId','personVersion','inputDigest','authorityDigest'];
 if(source.productId!=='COM-REPORT-BAZI-FULL'||keys.some(k=>source.subjectBinding?.[k]!==job[k])||source.methodConsentId!==subject.methodConsent.consentId||source.reportConsentId!==subject.reportConsent.consentId||['prepared','pack','source'].some(k=>source[k+'Digest']!==grant[k+'Digest'])||source.preparedKey!==grant.preparedKey)deny();
 const root=grant.sourceManifestKey.slice(0,-'manifest.json'.length),values={};
 for(const kind of ['prepared','pack','source']){
  const key=source[kind+'Key'],digest=source[kind+'Digest'];if(!frozenSourceHash.test(digest||'')||typeof key!=='string'||!key.startsWith(root+'BZR/')||key!==root+'BZR/'+kind+'-'+digest+'.json')deny();
  const item=await store.get(key);if(!item)deny();const value=await item.json();if(await sha256Stable(value)!==digest)deny();values[kind]=value;
 }
 const {prepared,pack,source:raw}=values,native=prepared.nativeMaterial;
 if(prepared.schemaVersion!=='BZR_CURRENT_NATIVE_SOURCE_PREPARATION_V1'||prepared.reportLocale!=='bilingual'||prepared.providerCalls!==0||prepared.customerPublicationAllowed!==false||prepared.commercialAdmission!==false||prepared.authorityDigest!==job.authorityDigest||keys.some(k=>prepared.subjectBinding?.[k]!==job[k])||prepared.reportConsentRef!==subject.reportConsent.consentId||raw.schemaVersion!=='ORIGINAL_NATIVE_REPORT_SOURCE_PREPARATION_V1'||raw.origin!=='ORIGINAL_CURRENT_NATIVE_PREPARED_SOURCE'||raw.methodCode!=='BZR'||raw.productId!==grant.productId||keys.some(k=>raw.subjectBinding?.[k]!==job[k])||raw.methodConsentId!==subject.methodConsent.consentId||raw.reportConsentId!==subject.reportConsent.consentId||raw.providerCalls!==0||raw.customerPublicationAllowed!==false||raw.commercialAdmission!==false)deny();
 if(!native||Object.keys(native).sort().join(',')!==['pack','inputSnapshot','calculationSnapshot','personVersion','calculationDigest','canonicalBirthInputFingerprint'].sort().join(',')||await sha256Stable(prepared.authoringPack)!==source.packDigest||await sha256Stable(native.pack)!==source.packDigest||await sha256Stable(raw.nativeSource)!==await sha256Stable(native)||pack.digest!==job.authorityDigest||pack.subject?.subjectId!==job.personId||native.personVersion!==job.personVersion||native.canonicalBirthInputFingerprint!==job.inputDigest||await reportBirthInputFingerprint(subject.canonicalBirthInput)!==job.inputDigest||await sha256Stable(native.inputSnapshot)!==await sha256Stable(subject.canonicalBirthInput)||await sha256Stable(native.calculationSnapshot)!==native.calculationDigest||native.calculationSnapshot?.method?.publicMethodCode!=='BAZI_PROJECTION'||native.calculationSnapshot?.calculation?.status!=='COMPLETE')deny();
 return {nativeMaterial:structuredClone(native)};
}

// Optional same-invocation server grant. Neither DTOs nor environment booleans
// can issue this capability; its original issuer retains revocation/DB identity.
const frozenBaziSources=new WeakMap(),frozenBaziPrepared=new WeakMap();
const frozenFields=['ownerAccountId','personId','personVersion','inputDigest','authorityDigest','jobId','purchaseId','orderId','reportId'];
export function registerBaziFrozenCandidateSource(context,opaqueAdmission,job){
 const grant=assertQaReportPaidJobAdmission(opaqueAdmission,{env:context.env,job});
 if(grant.phase!=='SIGNED_PAID_JOB_ADMISSION'||grant.methodCode!=='BZR'||grant.productId!=='COM-REPORT-BAZI-FULL'||frozenFields.filter(k=>k!=='reportId').some(k=>grant[k]!==job[k]))fail('BAZI_FROZEN_SERVER_GRANT_REQUIRED',409);
 const old=frozenBaziSources.get(context.env.RUNTIME_DB);
 if(old&&(old.job.jobId!==job.jobId||old.job.ownerAccountId!==job.ownerAccountId))fail('BAZI_FROZEN_SERVER_REGISTRATION_CONFLICT',409);
 frozenBaziSources.set(context.env.RUNTIME_DB,{opaqueAdmission,job:Object.freeze(structuredClone(job))});
 return Object.freeze({registered:true,sourceWritten:false,executionAuthorized:false});
}
export function hasBaziFrozenCandidateSource(context){
 const saved=frozenBaziSources.get(context.env?.RUNTIME_DB);if(!saved)return false;
 assertQaReportPaidJobAdmission(saved.opaqueAdmission,{env:context.env,job:saved.job});return true;
}
// A service execution owner is not an Account identity. Only the existing
// original signed-job capability may resolve it; never write identity into data.
async function verifyBaziPaidServiceOwner(context,saved,references={}){
 if(!saved||context.env.PHIOS_ENVIRONMENT!=='qa'||context.env.STRIPE_ENVIRONMENT!=='QA'||context.env.PHIOS_ISOLATED_D1_DATABASE_ID!=='c2c6e313-9bc8-4fd4-89b1-36f3d764dad8')fail('BAZI_SERVICE_PAID_JOB_REQUIRED',403);
 const job=saved.job,grant=assertQaReportPaidJobAdmission(saved.opaqueAdmission,{env:context.env,job});
 if(grant.phase!=='SIGNED_PAID_JOB_ADMISSION'||grant.methodCode!=='BZR'||grant.productId!=='COM-REPORT-BAZI-FULL'||frozenFields.filter(k=>k!=='reportId').some(k=>grant[k]!==job[k])||Object.keys(references).some(k=>!['allowService','personId','reportId','purchaseId'].includes(k))||['personId','reportId','purchaseId'].some(k=>references[k]!=null&&references[k]!==job[k]))fail('BAZI_SERVICE_PAID_JOB_BINDING_MISMATCH',403);
 const fence=await assertPaidReportWorkerFence(context.env);if(!fence||fence.jobId!==job.jobId||fence.ownerAccountId!==job.ownerAccountId)fail('BAZI_SERVICE_ACTIVE_WORKER_REQUIRED',403);
 const row=await context.env.RUNTIME_DB.prepare('SELECT * FROM paid_report_jobs WHERE job_id=? AND owner_account_id=?').bind(job.jobId,job.ownerAccountId).first();
 let actual;try{actual=JSON.parse(row?.record_json);}catch{fail('BAZI_SERVICE_ACTUAL_JOB_REQUIRED',409);}
 if(row.method_code!=='BZR'||row.product_id!=='COM-REPORT-BAZI-FULL'||row.purchase_id!==job.purchaseId||row.order_id!==job.orderId||row.person_id!==job.personId||row.report_id!==job.reportId||frozenFields.some(k=>actual[k]!==job[k]))fail('BAZI_SERVICE_ACTUAL_JOB_REQUIRED',409);
 const subject=await loadCanonicalPersonSubject(context.env,job.ownerAccountId,job.personId),right=await ownedReportPresentation(context.env,job.ownerAccountId,job.productId,Date.now,{purchaseId:job.purchaseId});
 if(!right||right.purchase_id!==job.purchaseId||subject.personVersion!==job.personVersion)fail('BAZI_SERVICE_CURRENT_PERSON_RIGHT_REQUIRED',403);
 const order=await context.env.RUNTIME_DB.prepare("SELECT o.checkout_attempt_id FROM commerce_checkout_attempts o JOIN commerce_purchases p ON p.checkout_attempt_id=o.checkout_attempt_id WHERE p.purchase_id=? AND p.customer_id=? AND p.product_id=? AND p.purchase_state='purchased' AND o.checkout_attempt_id=? AND o.customer_id=p.customer_id AND o.environment='QA' AND o.order_state='FULFILLED' AND o.review_required=0").bind(job.purchaseId,job.ownerAccountId,job.productId,job.orderId).first();
 if(!order)fail('BAZI_SERVICE_EXACT_FULFILLED_ORDER_REQUIRED',403);
 const source=await readBaziFrozenNativeSource(context,{grant,job,subject});
 const current=await loadCanonicalPersonSubject(context.env,job.ownerAccountId,job.personId);
 if(current.personVersion!==subject.personVersion||current.methodConsent.consentId!==subject.methodConsent.consentId||current.reportConsent.consentId!==subject.reportConsent.consentId)fail('BAZI_SERVICE_CONSENT_CHANGED',403);
 assertQaReportPaidJobAdmission(saved.opaqueAdmission,{env:context.env,job});await assertPaidReportWorkerFence(context.env);
 return {ownerAccountId:job.ownerAccountId,source};
}
export async function resolveBaziPaidOperationOwner(context,references={}){
 // Malformed/present Native identity must fail in its original owner; there is
 // no downgrade from a wrong browser identity to a privileged service role.
 if(context.data?.symbolicAccountIdentity!=null)return personIdentity(context).userId;
 const saved=frozenBaziSources.get(context.env?.RUNTIME_DB);
 if(!saved){if(commercialReportsEnabled(context.env))return resolveCommercialReportWorkerOwner(context,references);return personIdentity(context).userId;}
 return (await verifyBaziPaidServiceOwner(context,saved,references)).ownerAccountId;
}

async function currentFrozenBaziSource(context,saved,subject,right){
 if(context.data?.symbolicAccountIdentity==null){const checked=await verifyBaziPaidServiceOwner(context,saved,{personId:subject.person.personId,purchaseId:right.purchase_id});return checked.source;}
 const job=saved.job,grant=assertQaReportPaidJobAdmission(saved.opaqueAdmission,{env:context.env,job});
 if(personIdentity(context).userId!==job.ownerAccountId||subject.person.personId!==job.personId||subject.personVersion!==job.personVersion||right.purchase_id!==job.purchaseId||frozenFields.filter(k=>k!=='reportId').some(k=>grant[k]!==job[k]))fail('BAZI_FROZEN_SUBJECT_OR_PURCHASE_MISMATCH',409);
 const fence=await assertPaidReportWorkerFence(context.env);
 if(!fence||fence.jobId!==job.jobId||fence.ownerAccountId!==job.ownerAccountId)fail('BAZI_FROZEN_PAID_WORKER_REQUIRED',409);
 const row=await context.env.RUNTIME_DB.prepare('SELECT * FROM paid_report_jobs WHERE job_id=? AND owner_account_id=?').bind(job.jobId,job.ownerAccountId).first();
 let actual;try{actual=JSON.parse(row?.record_json);}catch{fail('BAZI_FROZEN_ACTUAL_JOB_REQUIRED',409);}
 if(row.method_code!=='BZR'||row.product_id!=='COM-REPORT-BAZI-FULL'||row.purchase_id!==job.purchaseId||row.order_id!==job.orderId||row.person_id!==job.personId||row.report_id!==job.reportId||frozenFields.some(k=>actual[k]!==job[k]))fail('BAZI_FROZEN_ACTUAL_JOB_REQUIRED',409);
 const result=await readBaziFrozenNativeSource(context,{grant,job,subject});
 if(result?.nativeMaterial?.pack?.subject?.subjectId!==job.personId||result.nativeMaterial.personVersion!==job.personVersion||result.nativeMaterial.canonicalBirthInputFingerprint!==job.inputDigest||result.nativeMaterial.pack.digest!==job.authorityDigest)fail('BAZI_FROZEN_NATIVE_SOURCE_MISMATCH',409);
 return result;
}
export async function readBaziFrozenPreparedInputs(context,prepared){
 const saved=frozenBaziPrepared.get(prepared);if(!saved)return null;
 const subject=await loadCanonicalPersonSubject(context.env,saved.job.ownerAccountId,saved.job.personId);
 const right=await ownedReportPresentation(context.env,saved.job.ownerAccountId,'COM-REPORT-BAZI-FULL',Date.now,{purchaseId:saved.job.purchaseId});
 if(!right)fail('BAZI_ENTITLEMENT_REQUIRED',403);
 const source=await currentFrozenBaziSource(context,saved,subject,right);
 if(source.nativeMaterial.calculationDigest!==prepared.calculationDigest)fail('BAZI_FROZEN_CALCULATION_CHANGED',409);
 return source.nativeMaterial;
}

// Server-only preparation, not a release adapter. No API route or production
// registration is added. Existing Commerce and person owners remain mandatory.
export async function prepareAccountBaziCandidate(context,selection){
 const owner=await resolveBaziPaidOperationOwner(context,{personId:selection?.personId});
 if(!['local','qa','preview'].includes(context.env?.PHIOS_ENVIRONMENT)){if(commercialReportsEnabled(context.env))requireCommercialReportRelease(context.env,'COM-REPORT-BAZI-FULL');else requireP9Owner(context.env,owner,{allowExpired:true});}
 if(!selection||Object.keys(selection).some(k=>k!=='personId')||typeof selection.personId!=='string'||!selection.personId)fail('BAZI_SUBJECT_SELECTION_REQUIRED',400);
 const fence=await assertPaidReportWorkerFence(context.env);let purchaseId=null;if(fence){const job=await context.env.RUNTIME_DB.prepare("SELECT purchase_id FROM paid_report_jobs WHERE job_id=? AND owner_account_id=? AND method_code='BZR' AND product_id='COM-REPORT-BAZI-FULL'").bind(fence.jobId,owner).first();if(!job)fail('BAZI_JOB_PURCHASE_REQUIRED',403);purchaseId=job.purchase_id;}
 const right=await ownedReportPresentation(context.env,owner,'COM-REPORT-BAZI-FULL',Date.now,{purchaseId});
 if(!right)fail('BAZI_ENTITLEMENT_REQUIRED',403);
 const subject=await loadCanonicalPersonSubject(context.env,owner,selection.personId);
 const request={schemaVersion:'PHI-OS-MCD-METHOD-EXECUTION-REQUEST-v1.0.0',methodCode:'BAZI',methodVersion:'0.1.0',capability:'CALCULATION',purposeCode:'PERSONAL_RUNTIME_METHOD_PROJECTION',canonicalInput:subject.canonicalBirthInput,executionParameters:{traditionalCalculationSex:subject.calculationSex},consentRecordId:subject.methodConsent.consentId,requestId:`BAZI-CANDIDATE:${subject.person.personId}:v${subject.personVersion}`};
 const saved=frozenBaziSources.get(context.env.RUNTIME_DB);
 const frozen=saved?await currentFrozenBaziSource(context,saved,subject,right):null;
 const execution=frozen?Object.freeze({canonicalProjection:frozen.nativeMaterial.calculationSnapshot}):await executeAndProjectMcd5CurrentRequest(request);
 const projection=execution.canonicalProjection;
 if(!projection||projection.method?.publicMethodCode!=='BAZI_PROJECTION')fail('BAZI_CALCULATION_UNAVAILABLE',409);
 const candidate=Object.freeze({schemaVersion:'PHI-OS-BAZI-ACCOUNT-CANDIDATE-v1',scope:commercialReportsEnabled(context.env)?'COMMERCIAL_CURRENT_SUBJECT_PREPARATION':'LOCAL_QA_PREPARATION_ONLY',customerId:owner,personId:subject.person.personId,personVersion:subject.personVersion,birthSourceRef:subject.birthSourceRef,purchaseId:right.purchase_id,presentation:right.reportPresentation,canonicalBirthInputFingerprint:await reportBirthInputFingerprint(subject.canonicalBirthInput),calculationDigest:await sha256Stable(projection),execution,
  state:projection.calculation?.status==='COMPLETE'?'RELEASE_PENDING':'INPUT_REQUIRED',
  downstream:{composition:'SUBJECT_BOUND_ADMITTED_SNAPSHOT_REQUIRED',verification:'BAZI_METHOD_RENDER_ADAPTER_NOT_ADMITTED',release:'BLOCKED',accountVisibility:'NO_RELEASE_CREATED',download:'DENIED_WITHOUT_NATIVE_RELEASE',versionHistory:'NATIVE_IMMUTABLE_RELEASE_STORE_REQUIRED'},
  providerCalls:0,productionAdmitted:false,released:false});
 if(saved)frozenBaziPrepared.set(candidate,saved);
 return candidate;
}
