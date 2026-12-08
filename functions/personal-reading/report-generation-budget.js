import {NUM5_VERSION,NUM5_APPROVAL_SHA256,num5CapabilityDetails} from '../provider-cost/num-approved-request-preflight-r1.js';
import {canonicalJson} from '../document-assembly/canonical-json.js';
import {sha256Hex} from '../commerce/commerce-crypto.js';
import {COMMERCE_ECONOMICS_VERSION,reportEconomicsVersion,reportEconomics,reportFollowupReserve,reportGenerationCeiling} from '../pws/commercial/commerce-economics-policy.js';
import {isAuditedNumNoDispatch} from '../provider-cost/num-no-dispatch-audit-r1.js';
const fail=code=>{throw Object.assign(Error(code),{code,status:409});};
const validAmount=n=>Number.isFinite(n)&&n>=0;
// Generation/cache state projection; the shared SQL ProductCostEnvelope remains
// the sole monetary reservation authority used by paid-report-transport.
// Use only server-loaded payment/entitlement records. Never expose this as a
// request-body authority. The durable store must supply an exclusive lock.
export function createReportBudget({productId,orderId,reportId,ownerAccountId,verifiedPayment,authorityDigest,economicsVersion}) {
 const version=reportEconomicsVersion(productId,economicsVersion===undefined?undefined:{version:economicsVersion});
 const policy=reportEconomics(productId,{version});
 if(verifiedPayment!==true||![orderId,reportId,ownerAccountId,authorityDigest].every(x=>typeof x==='string'&&x.length))fail('PAID_REPORT_BUDGET_BINDING_REQUIRED');
 return {version,productId:policy.productId,orderId,reportId,ownerAccountId,authorityDigest,hardCapUsd:policy.providerCapUsd,followupReserveUsd:reportFollowupReserve(productId,{version}),includedFollowups:4,requests:{},delivered:false};
}
export function inspectReportBudget(ledger,noDispatchAudit=null) {
 const policy=reportEconomics(ledger?.productId,{version:ledger?.version});
 if(!ledger?.version||ledger.hardCapUsd!==policy.providerCapUsd||ledger.followupReserveUsd!==reportFollowupReserve(ledger.productId,{version:ledger.version})||ledger.includedFollowups!==4)fail('REPORT_BUDGET_POLICY_MISMATCH');
 const requests=Object.values(ledger.requests||{});let spentUsd=0,reservedUsd=0,generationUsd=0,followupUsd=0;
 for(const r of requests){if(!validAmount(r.reservedUsd)||!['RESERVED','RECORDED','UNKNOWN'].includes(r.state))fail('REPORT_BUDGET_LEDGER_INVALID');
  const amount=r.state==='RECORDED'?r.actualUsd:ledger.version===NUM5_VERSION?Math.ceil(r.reservedUsd*1e6)/1e6:r.reservedUsd;if(!validAmount(amount))fail('REPORT_BUDGET_LEDGER_INVALID');
  if(r.state==='RECORDED')spentUsd+=amount;else reservedUsd+=amount;
  if(r.phase==='FOLLOWUP')followupUsd+=amount;else generationUsd+=amount;
 }
 return {spentUsd,reservedUsd,totalCommittedUsd:spentUsd+reservedUsd,generationUsd,followupUsd,unknownUsage:Object.entries(ledger.requests||{}).some(([id,r])=>r.state==='UNKNOWN'&&!isAuditedNumNoDispatch(noDispatchAudit,ledger,id)),inFlight:requests.some(r=>r.state==='RESERVED'),followupsUsed:requests.filter(r=>r.phase==='FOLLOWUP'&&(r.state!=='RECORDED'||r.output!==undefined)).length};
}
export function reserveReportCall(ledger,{requestId,phase,projectedMaximumUsd,repairUnit=null,jobId=null,methodCode=null,stage=null,attempt=null,unitScope=null,numSlotId=null},noDispatchAudit=null) {
 if(!['PRIMARY','REPAIR','FOLLOWUP'].includes(phase)||typeof requestId!=='string'||!requestId||!validAmount(projectedMaximumUsd))fail('REPORT_BUDGET_REQUEST_INVALID');
 if(ledger.requests?.[requestId]){
  const prior=ledger.requests[requestId];
  if(prior.phase!==phase||prior.reservedUsd!==projectedMaximumUsd||prior.repairUnit!==repairUnit||ledger.version===NUM5_VERSION&&prior.numSlotId!==numSlotId||jobId!==null&&prior.jobId!==jobId)fail('REPORT_BUDGET_REQUEST_CONFLICT');
  return {replay:true,request:prior};
 }
 if(ledger.version===NUM5_VERSION){
  const priorIds=ledger.numPolicyReception?.baselineRequestIds;if(ledger.numPolicyReception?.approvalSHA256!==NUM5_APPROVAL_SHA256||!Array.isArray(priorIds))fail('NUM5_POLICY_RECEPTION_REQUIRED');
  const next=Object.entries(ledger.requests||{}).filter(([id])=>!priorIds.includes(id));
  if(!Number.isInteger(numSlotId)||numSlotId<1||numSlotId>9||(numSlotId===5?'REPAIR':numSlotId>=6?'FOLLOWUP':'PRIMARY')!==phase)fail('NUM5_SLOT_REQUIRED');
  if(next.length>=9||next.some(([,r])=>r.numSlotId===numSlotId))fail('NUM5_SLOT_ALREADY_USED_OR_CALL_LIMIT');
 }
 const state=inspectReportBudget(ledger,noDispatchAudit);
 if(state.unknownUsage||state.inFlight)fail('REPORT_USAGE_RECONCILIATION_REQUIRED');
 if(phase==='FOLLOWUP'){
  if(!ledger.delivered)fail('REPORT_COMPLETE_DELIVERY_REQUIRED');
  if(state.followupsUsed>=4)fail('REPORT_FOUR_FOLLOWUPS_EXHAUSTED');
  // Preserve a funded share for every remaining included answer.
  const allowance=(ledger.hardCapUsd-state.totalCommittedUsd)/(4-state.followupsUsed);
  if(projectedMaximumUsd>allowance+1e-10)fail('REPORT_FOLLOWUP_RESERVE_EXCEEDED');
 }else{
  if(state.generationUsd+projectedMaximumUsd>reportGenerationCeiling(ledger.productId,{version:ledger.version})+1e-10)fail('REPORT_GENERATION_AND_REPAIR_BUDGET_EXCEEDED');
  if(phase==='REPAIR'){
   if(typeof repairUnit!=='string'||!repairUnit)fail('REPORT_TARGETED_REPAIR_UNIT_REQUIRED');
   if(Object.values(ledger.requests).some(r=>r.phase==='REPAIR'&&r.repairUnit===repairUnit))fail('REPORT_REPEATED_AUTOMATIC_REPAIR_DENIED');
  }
 }
 if(state.totalCommittedUsd+projectedMaximumUsd>ledger.hardCapUsd+1e-10)fail('REPORT_TOTAL_COST_CAP_EXCEEDED');
 const request={requestId,phase,repairUnit,...(numSlotId===null?{}:{numSlotId}),reservedUsd:projectedMaximumUsd,state:'RESERVED',...(jobId?{jobId,methodCode,stage,attempt,unitScope}:{})};ledger.requests[requestId]=request;return {replay:false,request};
}
export function settleReportCall(ledger,requestId,actualUsd) {
 const request=ledger.requests?.[requestId];if(!request||request.state!=='RESERVED')fail('REPORT_CALL_RESERVATION_REQUIRED');
 if(!validAmount(actualUsd)){request.state='UNKNOWN';return request;}
 request.state='RECORDED';request.actualUsd=actualUsd;
 if(actualUsd>request.reservedUsd+1e-10||inspectReportBudget(ledger).totalCommittedUsd>ledger.hardCapUsd+1e-10)fail('REPORT_PROVIDER_USAGE_EXCEEDED_RESERVATION');
 return request;
}
export function markReportBudgetDelivered(ledger,{generationComplete,publicationComplete},noDispatchAudit=null) {
 const s=inspectReportBudget(ledger,noDispatchAudit);if(!generationComplete||!publicationComplete||s.unknownUsage||s.inFlight)fail('REPORT_COMPLETE_DELIVERY_REQUIRED');ledger.delivered=true;return ledger;
}
// Atomic reserve -> persist -> transport -> settle -> persist. Unknown/error
// usage holds the reservation and blocks retries; rerender/cache never calls it.
export async function runBudgetedReportCall({store,key,binding,request,invoke,validateOutput,usageCost,noDispatchAudit=null}) {
 if(!store?.withLock||!store.get||!store.put||!store.putIfAbsent||typeof invoke!=='function'||typeof usageCost!=='function')fail('REPORT_DURABLE_BUDGET_STORE_REQUIRED');
 return store.withLock(key,async()=>{
  const ledger=await store.get(key)||createReportBudget(binding);
  for(const k of ['productId','orderId','reportId','ownerAccountId','authorityDigest'])if(ledger[k]!==binding[k])fail('REPORT_BUDGET_OWNER_MISMATCH');
  if(binding.economicsVersion!==undefined&&ledger.version!==binding.economicsVersion)fail('REPORT_BUDGET_POLICY_RECEPTION_REQUIRED');
  const reservation=reserveReportCall(ledger,request,noDispatchAudit);
  if(reservation.replay){if(reservation.request.state!=='RECORDED'||reservation.request.output===undefined)fail('REPORT_USAGE_RECONCILIATION_REQUIRED');return {output:reservation.request.output,cacheHit:true,providerCalls:0};}
  await store.put(key,ledger);
  let response;
  try{response=await invoke();}catch(e){settleReportCall(ledger,request.requestId,usageCost(e));await store.put(key,ledger);throw e;}
  try{settleReportCall(ledger,request.requestId,usageCost(response));}finally{await store.put(key,ledger);}
  if(ledger.requests[request.requestId].state!=='RECORDED')fail('REPORT_USAGE_RECONCILIATION_REQUIRED');
  const output=await validateOutput(response);ledger.requests[request.requestId].output=output;await store.put(key,ledger);
  return {output,cacheHit:false,providerCalls:1};
 });
}

// Explicit original CostOwner reception; not an automatic ledger upgrade.
export async function receiveNumFiveDollarBudgetPolicy({store,binding,capability,expectedLedgerDigest}){
 const c=num5CapabilityDetails(capability,binding);if(store?.namespace!==c.namespace||!expectedLedgerDigest)fail('NUM5_POLICY_OWNER_SCOPE_REQUIRED');
 return store.withLock('lifecycle',async()=>{const ledger=await store.get('lifecycle');if(!ledger)fail('NUM5_POLICY_ORIGINAL_LEDGER_REQUIRED');
  if(ledger.version===NUM5_VERSION){inspectReportBudget(ledger,c.audit);if(ledger.numPolicyReception?.approvalSHA256!==NUM5_APPROVAL_SHA256||ledger.numPolicyReception.beforeLedgerDigest!==expectedLedgerDigest)fail('NUM5_POLICY_RECEPTION_CHANGED');return ledger;}
  if(ledger.version!==COMMERCE_ECONOMICS_VERSION||ledger.hardCapUsd!==2||ledger.followupReserveUsd!==.2||await sha256Hex(canonicalJson(ledger))!==expectedLedgerDigest||inspectReportBudget(ledger,c.audit).unknownUsage||inspectReportBudget(ledger,c.audit).inFlight)fail('NUM5_POLICY_ORIGINAL_LEDGER_CHANGED');
  for(const k of ['productId','orderId','reportId','ownerAccountId','authorityDigest'])if(ledger[k]!==c.binding[k])fail('NUM5_POLICY_OWNER_SCOPE_REQUIRED');
  const prior=JSON.parse(JSON.stringify(ledger)),next={...ledger,version:NUM5_VERSION,hardCapUsd:5,followupReserveUsd:2.079552,numPolicyReception:{approvalSHA256:NUM5_APPROVAL_SHA256,beforeLedgerDigest:expectedLedgerDigest,baselineRequestIds:Object.keys(ledger.requests)}};
  const audit={version:NUM5_VERSION,approvalSHA256:NUM5_APPROVAL_SHA256,beforeLedgerDigest:expectedLedgerDigest,priorLedger:prior,requestsDigest:await sha256Hex(canonicalJson(ledger.requests))};
  const old=await store.get('NUM5_POLICY_RECEPTION');if(old&&canonicalJson(old)!==canonicalJson(audit))fail('NUM5_POLICY_RECEPTION_CONFLICT');if(!old&&!await store.putIfAbsent('NUM5_POLICY_RECEPTION',audit))fail('NUM5_POLICY_RECEPTION_CONFLICT');
  await store.put('lifecycle',next);return next;
 });
}
