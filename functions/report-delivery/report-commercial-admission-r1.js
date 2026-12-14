import {createHash} from 'node:crypto';
import {reportEconomics,reportEconomicsVersion} from '../pws/commercial/commerce-economics-policy.js';
import {assertPaidReportWorkerFence} from './paid-report-worker-fence.js';
import {loadCanonicalPersonSubject} from '../account/canonical-person-store.js';
const VERSION='REPORT_COMMERCIAL_RELEASE_V1',SHA=/^[a-f0-9]{64}$/,HEAD=/^[a-f0-9]{40}$/;
const fail=(code='REPORT_PUBLICATION_AND_CLOUD_ADMISSION_REQUIRED',status=409)=>{throw Object.assign(Error(code),{code,status});};
const hash=s=>createHash('sha256').update(s).digest('hex'),services=new WeakMap();
export const commercialReportsEnabled=env=>env?.PHIOS_REPORT_PUBLIC_RELEASE_ENABLED==='true';
// A deployment release record authorises a method/version, never an account or
// purchase. Original SQL remains the authority for each customer's rights.
export function requireCommercialReportRelease(env,productId,{clock=Date.now,allowExpired=false,generation=false}={}){
 if(!commercialReportsEnabled(env)||env.PHIOS_ENVIRONMENT!=='production'||env.STRIPE_ENVIRONMENT!=='LIVE'||env.PHIOS_SHARED_PAID_REPORT_ENABLED!=='true')fail();
 const raw=env.PHIOS_REPORT_COMMERCIAL_RELEASE_RECORD,digest=env.PHIOS_REPORT_COMMERCIAL_RELEASE_DIGEST,head=env.CF_PAGES_COMMIT_SHA||env.PHIOS_DEPLOYED_SHA;
 if(typeof raw!=='string'||raw.length>64000||!SHA.test(digest||'')||hash(raw)!==digest||!HEAD.test(head||'')||[env.CF_PAGES_COMMIT_SHA,env.PHIOS_DEPLOYED_SHA].some(x=>x&&x!==head))fail('REPORT_RELEASE_VERSION_REQUIRED');
 let r;try{r=JSON.parse(raw);}catch{fail('REPORT_RELEASE_RECORD_INVALID');}
 const refs=['fullCiReceiptDigest','commercialRightsReceiptDigest','publicationReceiptDigest','sourceUseReceiptDigest'];
 if(r.version!==VERSION||r.environment!=='LIVE'||r.finalHead!==head||typeof r.approvalRef!=='string'||!r.approvalRef||r.customerPublicationAllowed!==true||r.globalCommercialRights!==true||!Array.isArray(r.purposes)||r.purposes.slice().sort().join(',')!=='ACCOUNT_SAVE_REOPEN,DELIVERED_FOLLOWUP,PAID_PRIVATE_READING'||refs.some(k=>!SHA.test(r[k]||''))||!Array.isArray(r.products)||!r.products.length||r.products.length>7||new Set(r.products.map(p=>p.productId)).size!==r.products.length||!Number.isFinite(r.startsAt)||!Number.isFinite(r.expiresAt)||r.startsAt>clock()||r.expiresAt<=r.startsAt||r.expiresAt-r.startsAt>31*86400000||!allowExpired&&r.expiresAt<=clock())fail('REPORT_RELEASE_RECORD_INVALID');
 const product=productId?r.products.find(p=>p.productId===productId):null;
 for(const p of r.products){let economics;try{economics=reportEconomics(p.productId);}catch{fail('REPORT_RELEASE_PRODUCT_INVALID');}
  if(economics.productId!==p.productId||!['AST','BZR','ZWR','NUM','HD','ECR','CROSS'].includes(p.methodCode)||economics.methodId!==p.methodCode||p.economicsVersion!==reportEconomicsVersion(p.productId)||typeof p.adapterVersion!=='string'||!p.adapterVersion||typeof p.sourcePolicyVersion!=='string'||!p.sourcePolicyVersion||!SHA.test(p.qualityReceiptDigest||'')||!SHA.test(p.producerConfigDigest||'')||!Array.isArray(p.locales)||!p.locales.length||new Set(p.locales).size!==p.locales.length||p.locales.some(l=>!['en','zh-Hans','bilingual'].includes(l))||!Array.isArray(p.readableReleaseDigests)||p.readableReleaseDigests.some(d=>!SHA.test(d)))fail('REPORT_RELEASE_PRODUCT_INVALID');
 }
 if(productId&&!product)fail('REPORT_PRODUCT_RELEASE_NOT_ADMITTED');
 if(generation){if(!product||env.REPORT_PROVIDER_LIVE_ALLOWED!=='true'||typeof env.OPENAI_API_KEY!=='string'||env.OPENAI_API_KEY.length<32)fail('REPORT_PROVIDER_ACCOUNT_NOT_READY');let admission;try{admission=JSON.parse(env.PHIOS_REPORT_MODEL_ADMISSIONS)?.[product.modelId];}catch{fail('REPORT_PROVIDER_ACCOUNT_NOT_READY');}const verified=Date.parse(admission?.verifiedAt),expires=Date.parse(admission?.expiresAt),priced=Date.parse(admission?.pricing?.verifiedAt),review=Date.parse(admission?.pricing?.reviewAfter);if(!admission||admission.state!=='ACCOUNT_MODEL_VERIFIED'||admission.modelId!==product.modelId||admission.keySha256!==hash(env.OPENAI_API_KEY)||admission.deploymentSha!==head||typeof admission.evidenceRef!=='string'||!admission.evidenceRef||!SHA.test(product.modelAdmissionReceiptDigest||'')||!SHA.test(product.currentPricingReceiptDigest||'')||!Number.isFinite(verified)||!Number.isFinite(expires)||verified>clock()||expires<=clock()||expires-verified>31*86400000||!Number.isFinite(priced)||!Number.isFinite(review)||priced>clock()||review<=clock()||review-priced>31*86400000||!/^https:\/\//.test(admission.pricing.source||'')||!admission.pricing.rates)fail('REPORT_PROVIDER_ACCOUNT_NOT_READY');}

 return Object.freeze({record:r,product,digest,head});
}
export function commercialReportOrderBinding(env,productId,presentation,options={}){
 const p=requireCommercialReportRelease(env,productId,{...options,generation:true});
 if(!p.product.locales.includes(presentation?.reportLocale)||presentation.reportLanguageMode!==(presentation.reportLocale==='bilingual'?'BILINGUAL':'SINGLE'))fail('REPORT_RELEASE_LANGUAGE_NOT_ADMITTED');
 return Object.freeze({version:VERSION,releaseDigest:p.digest,approvalRef:p.record.approvalRef,methodCode:p.product.methodCode,productId,adapterVersion:p.product.adapterVersion,sourcePolicyVersion:p.product.sourcePolicyVersion});
}
export function requireCommercialReportOrder(env,order,{clock=Date.now,allowHistorical=false,allowExpired=false}={}){
 const policy=requireCommercialReportRelease(env,order.product_id,{clock,allowExpired});let context;try{context=JSON.parse(order.context_json);}catch{fail('REPORT_PAID_RELEASE_BINDING_REQUIRED');}
 const b=context.reportCommercialRelease,p=context.reportPresentation;
 if(order.environment!=='LIVE'||!b||b.version!==VERSION||b.productId!==order.product_id||b.methodCode!==policy.product.methodCode||typeof b.approvalRef!=='string'||!b.approvalRef||(!allowHistorical||!policy.product.readableReleaseDigests.includes(b.releaseDigest))&&b.releaseDigest!==policy.digest||!policy.product.locales.includes(p?.reportLocale)||p.reportLanguageMode!==(p.reportLocale==='bilingual'?'BILINGUAL':'SINGLE')||b.releaseDigest===policy.digest&&(b.adapterVersion!==policy.product.adapterVersion||b.sourcePolicyVersion!==policy.product.sourcePolicyVersion||b.approvalRef!==policy.record.approvalRef))fail('REPORT_PAID_RELEASE_BINDING_REQUIRED');
 return {policy,binding:b,context};
}
export function requireCommercialReportJob(env,job,options={}){
 const p=requireCommercialReportRelease(env,job?.productId,options),b=job?.reportCommercialRelease;
 if(job?.environment!=='LIVE'||job.methodCode!==p.product.methodCode||!b||b.releaseDigest!==p.digest||b.productId!==job.productId||b.methodCode!==job.methodCode||b.adapterVersion!==p.product.adapterVersion||b.sourcePolicyVersion!==p.product.sourcePolicyVersion||b.approvalRef!==p.record.approvalRef||!job.ownerAccountId||!job.personId||!job.orderId||!job.purchaseId||!job.inputDigest||!job.authorityDigest)fail('REPORT_COMMERCIAL_JOB_BINDING_REQUIRED');return p;
}
export function commercialReportServiceContext(env,ownerAccountId){requireCommercialReportRelease(env);if(typeof ownerAccountId!=='string'||!ownerAccountId)fail();const context={env,data:{},request:new Request('https://paid-report-watchdog.internal/commercial')};services.set(context,{env,ownerAccountId});return context;}
export function commercialReportServiceOwner(context){const saved=services.get(context);if(!saved)return null;if(saved.env!==context.env)fail('REPORT_COMMERCIAL_SERVICE_CONTEXT_INVALID');requireCommercialReportRelease(context.env);return saved.ownerAccountId;}
export async function assertCommercialReportPaidJob(env,job,{allowRefund=false}={}){
 const policy=requireCommercialReportJob(env,job,{allowExpired:allowRefund});
 const row=await env.RUNTIME_DB.prepare('SELECT * FROM paid_report_jobs WHERE job_id=? AND owner_account_id=?').bind(job.jobId,job.ownerAccountId).first();let saved;try{saved=JSON.parse(row?.record_json);}catch{fail('REPORT_COMMERCIAL_PERSISTED_JOB_REQUIRED');}
 if(['purchaseId','orderId','reportId','personId','personVersion','productId','methodCode','inputDigest','authorityDigest'].some(k=>saved[k]!==job[k])||row.purchase_id!==job.purchaseId||row.order_id!==job.orderId||row.product_id!==job.productId||row.person_id!==job.personId||row.report_id!==job.reportId||row.method_code!==job.methodCode||JSON.stringify(saved.reportCommercialRelease)!==JSON.stringify(job.reportCommercialRelease))fail('REPORT_COMMERCIAL_PERSISTED_JOB_REQUIRED');
 const refund=allowRefund&&/^REFUND/.test(job.state);if(allowRefund&&!refund)fail('REPORT_COMMERCIAL_REFUND_STATE_REQUIRED');
 const order=await env.RUNTIME_DB.prepare("SELECT o.* FROM commerce_checkout_attempts o JOIN commerce_purchases p ON p.checkout_attempt_id=o.checkout_attempt_id JOIN digital_entitlements e ON e.purchase_id=p.purchase_id WHERE o.checkout_attempt_id=? AND o.customer_id=? AND p.customer_id=o.customer_id AND e.customer_id=o.customer_id AND p.purchase_id=? AND p.product_id=? AND e.product_id=p.product_id AND o.product_id=p.product_id AND o.environment='LIVE' AND o.review_required=0 AND o.order_state='FULFILLED' AND ((?=1 AND p.purchase_state IN ('purchased','refunded')) OR (p.purchase_state='purchased' AND p.refunded_amount_minor=0 AND e.entitlement_status='active' AND (e.expires_at IS NULL OR e.expires_at>?))) LIMIT 1").bind(job.orderId,job.ownerAccountId,job.purchaseId,job.productId,refund?1:0,new Date().toISOString()).first();
 if(!order)fail('REPORT_COMMERCIAL_CURRENT_PURCHASE_REQUIRED',403);const bound=requireCommercialReportOrder(env,order,{allowExpired:allowRefund});
 if(JSON.stringify(bound.binding)!==JSON.stringify(job.reportCommercialRelease)||bound.context.reportSubject?.personId!==job.personId||bound.context.reportSubject?.personVersion!==job.personVersion||bound.context.reportSubject?.inputDigest!==job.inputDigest||bound.context.reportSubject?.authorityDigest!==job.authorityDigest||JSON.stringify(bound.context.reportPresentation)!==JSON.stringify(job.presentation))fail('REPORT_COMMERCIAL_IMMUTABLE_ORDER_REQUIRED');
 const subject=refund?null:await loadCanonicalPersonSubject(env,job.ownerAccountId,job.personId);if(!refund&&subject.personVersion!==job.personVersion)fail('REPORT_COMMERCIAL_CURRENT_PERSON_REQUIRED',403);return {policy,subject,job:saved};
}
export async function resolveCommercialReportWorkerOwner(context,references={}){
 const f=await assertPaidReportWorkerFence(context.env);if(!f)fail('REPORT_COMMERCIAL_WORKER_REQUIRED',403);
 const row=await context.env.RUNTIME_DB.prepare('SELECT record_json FROM paid_report_jobs WHERE job_id=? AND owner_account_id=?').bind(f.jobId,f.ownerAccountId).first();let job;try{job=JSON.parse(row?.record_json);}catch{fail('REPORT_COMMERCIAL_PERSISTED_JOB_REQUIRED');}
 if(job.methodCode!=='BZR'||['personId','reportId','purchaseId'].some(k=>references[k]!=null&&references[k]!==job[k]))fail('REPORT_COMMERCIAL_WORKER_BINDING_REQUIRED');
 await assertCommercialReportPaidJob(context.env,job,{allowRefund:/^REFUND/.test(job.state)});await assertPaidReportWorkerFence(context.env);return job.ownerAccountId;
}
