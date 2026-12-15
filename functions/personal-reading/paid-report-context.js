import {NUM5_PRODUCT,NUM5_VERSION,loadNum5Authority,assertNum5PolicyInstalled,assertNum5RequestProof} from '../provider-cost/num-approved-request-preflight-r1.js';
import {assertPurchasedSymbolicReportOwner} from '../account/symbolic-paid-report-owner-r1.js';
import {reportEconomics,reportEconomicsVersion} from '../pws/commercial/commerce-economics-policy.js';
import {inspectReportBudget} from './report-generation-budget.js';
import {commerceEnvironment} from '../commerce/commerce-environment.js';
import {createReportGenerationStore} from './report-generation-store.js';
import {createPaidProductCostAuthority} from './paid-product-cost-authority.js';
import {createPaidReportTransport} from './paid-report-transport.js';
import {assertPaidReportWorkerFence} from '../report-delivery/paid-report-worker-fence.js';
import {loadNumNoDispatchAudit} from '../provider-cost/num-no-dispatch-audit-r1.js';
// Server caller supplies identity from authentication and canonical report
// ownership. SQL verifies purchase, environment and order before any transport.
export async function createServerPaidReportContext({env,binding,request,model,validateProviderOutput,beforeProviderDispatch=null}){
 if(beforeProviderDispatch!==null){if(typeof beforeProviderDispatch!=='function')throw Error('PAID_REPORT_AUTHORITY_GUARD_REQUIRED');await beforeProviderDispatch({phase:'CONTEXT'});}
 if(request.phase!=='FOLLOWUP')await assertPaidReportWorkerFence(env);
 if(env.REPORT_ACCESS_TIER==='FREE')throw Error('FREE_REPORT_PROVIDER_FORBIDDEN');
 const environment=commerceEnvironment(env);
 const row=await env.RUNTIME_DB.prepare(`SELECT p.purchase_id FROM commerce_purchases p
  JOIN commerce_checkout_attempts o ON o.checkout_attempt_id=p.checkout_attempt_id
  WHERE p.purchase_id=? AND p.customer_id=? AND o.customer_id=?
  AND o.checkout_attempt_id=? AND o.environment=? AND p.purchase_state='purchased'
  AND o.review_required=0 AND o.order_state IN ('PAID','FULFILLMENT_PENDING','FULFILLED')`).bind(binding.purchaseId,binding.ownerAccountId,binding.ownerAccountId,binding.orderId,environment).first();
 if(!row)throw Error('PAID_REPORT_ORDER_ENVIRONMENT_MISMATCH');
 const readingOwner=await assertPurchasedSymbolicReportOwner(env,binding,request);
 if(['COM-READING-TAROT-FULL','COM-READING-ICHING-FULL'].includes(binding.productId)&&!readingOwner)throw Object.assign(Error('SYMBOLIC_PAID_OWNER_REQUIRED'),{code:'SYMBOLIC_PAID_OWNER_REQUIRED',status:403});
 if(env.PHIOS_SHARED_PAID_REPORT_ENABLED==='true'&&!readingOwner){
  const job=await env.RUNTIME_DB.prepare("SELECT job_id,method_code,record_json,state FROM paid_report_jobs WHERE environment=? AND owner_account_id=? AND purchase_id=? AND product_id=?").bind(environment,binding.ownerAccountId,binding.purchaseId,binding.productId).first();
  if(!job||['REFUND_REQUIRED','REFUND_PENDING','REFUND_RECONCILIATION_REQUIRED','REFUNDED'].includes(job.state)||job.state==='DELIVERED'&&request.phase!=='FOLLOWUP')throw Error('PAID_REPORT_ACTIVE_JOB_REQUIRED');
  const state=JSON.parse(job.record_json);request={...request,jobId:job.job_id,methodCode:job.method_code,stage:request.phase,attempt:state.attempts,unitScope:request.repairUnit||request.requestId};
 }
 const initial={...binding,environment,verifiedPayment:true};
 const store=await createReportGenerationStore(env,initial);
 const existing=await store.withLock('lifecycle',()=>store.get('lifecycle'));
 const num5=binding.productId===NUM5_PRODUCT?await loadNum5Authority(env,binding):null;
 const currentVersion=num5?await assertNum5PolicyInstalled(num5,binding):reportEconomicsVersion(binding.productId);
 if(existing?.version===NUM5_VERSION&&!num5)throw Error('NUM5_OPAQUE_AUTHORITY_REQUIRED');
 if(num5){
  const saved=request.phase==='FOLLOWUP'&&request.projectedMaximumUsd===0?await env.RUNTIME_DB.prepare("SELECT request_id FROM account_report_followup_questions WHERE request_id=? AND owner_account_id=? AND report_id=? AND history_state='COMPLETE' AND answer_object_key IS NOT NULL AND answer_digest IS NOT NULL").bind(request.requestId,binding.ownerAccountId,binding.reportId).first():null;
  if(!saved){const proof=assertNum5RequestProof(request.numPreflightProof,num5,request);request={...request,numSlotId:proof.slotId};}
 }

 let economicsVersion=currentVersion;
 if(existing){
  inspectReportBudget(existing);
  for(const k of ['productId','orderId','reportId','ownerAccountId','authorityDigest'])if(existing[k]!==initial[k])throw Error('REPORT_BUDGET_OWNER_MISMATCH');
  if(request.phase!=='FOLLOWUP'&&existing.version!==currentVersion)throw Error('REPORT_BUDGET_POLICY_RECEPTION_REQUIRED');
  economicsVersion=existing.version;
 }
 reportEconomics(binding.productId,{version:economicsVersion});
 const verified={...initial,economicsVersion};
 const originalCostAuthority=await createPaidProductCostAuthority(env,verified);
 const productCostAuthority=readingOwner?Object.freeze({...originalCostAuthority,async reserve(call){
  // Called by the original transport while its durable lifecycle SQL lock is held.
  // A finite QA cap only reduces this original authority; no second wallet exists.
  await assertPurchasedSymbolicReportOwner(env,binding,call);return originalCostAuthority.reserve(call);
 }}):originalCostAuthority;
 const key='lifecycle';
 const noDispatchAudit=await loadNumNoDispatchAudit(env,verified);
 const originalTransport=createPaidReportTransport({store,key,binding:verified,request,model,validateProviderOutput,productCostAuthority,noDispatchAudit,beforeProviderDispatch});
 const transport=readingOwner?Object.freeze({...originalTransport,async invokeBudgeted(invoke){
  // Recheck the original paid reading and Context at the actual dispatch edge.
  // A close/revoke after preflight cannot send a model request.
  return originalTransport.invokeBudgeted(async()=>{await assertPurchasedSymbolicReportOwner(env,binding,request);return invoke();});
 }}):originalTransport;
 return {transport,store,key,binding:verified};
}
