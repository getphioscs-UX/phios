import {assertSymbolicDeliveredGrant} from './symbolic-paid-report-owner-r1.js';
import {digest} from './oidc-auth.js';
import {reportDeliveryMethod} from '../report-delivery/report-delivery-contract.js';
import {assertPaidReportWorkerFence} from '../report-delivery/paid-report-worker-fence.js';
const fail=(code,status=403)=>{throw Object.assign(new Error(code),{code,status});};
const structuralScope='STRUCTURAL_QA_NOT_CUSTOMER_RELEASE', deliveredScope='DELIVERED_REPORT';
const structuralId=id=>typeof id==='string'&&id.startsWith('symbolic-online-qa-');
const matchesScope=(grant,scope)=>!!grant&&structuralId(grant.report_id)===(scope===structuralScope)&&
 (grant.grant_scope??deliveredScope)===scope;
const db=env=>{if(!env?.RUNTIME_DB?.prepare)fail('FOLLOWUP_DATABASE_REQUIRED',503);return env.RUNTIME_DB;};
// Grant is minted only from existing paid Commerce and immutable delivered SQL
// owners. A browser cannot supply an entitlement, allowance or material identity.
export async function grantDeliveredReportFollowups(env,{reportId,ownerAccountId,purchaseId,methodCode},clock=Date.now){
 if(structuralId(reportId))fail('PAID_REPORT_FOLLOWUP_GRANT_REJECTED');
 if(['TAROT','I_CHING'].includes(methodCode))await assertSymbolicDeliveredGrant(env,{reportId,ownerAccountId,purchaseId,methodCode});
 const fence=await assertPaidReportWorkerFence(env);
 const productId=reportDeliveryMethod(methodCode)?.commerceProductId;
 if(!productId||!purchaseId||!ownerAccountId)fail('PAID_REPORT_FOLLOWUP_GRANT_REJECTED');
 await db(env).prepare(`INSERT INTO account_report_followup_grants
 (report_id,owner_account_id,purchase_id,product_id,snapshot_id,material_digest,included_questions,granted_at)
 SELECT m.report_id,m.owner_account_id,p.purchase_id,e.product_id,m.snapshot_id,m.output_digest,4,?5
 FROM account_method_report_materials m JOIN digital_entitlements e ON e.customer_id=m.owner_account_id
 JOIN commerce_purchases p ON p.purchase_id=e.purchase_id
 JOIN commerce_checkout_attempts o ON o.checkout_attempt_id=p.checkout_attempt_id
 WHERE m.report_id=?1 AND m.owner_account_id=?2 AND p.purchase_id=?3 AND e.product_id=?4 AND m.method_code=?6
 AND CASE WHEN json_valid(m.verifier_receipt) THEN COALESCE(json_extract(m.verifier_receipt,'$.status'),'') ELSE '' END <> 'STRUCTURAL_QA_NOT_CUSTOMER_RELEASE'
 AND e.entitlement_status='active' AND (e.expires_at IS NULL OR e.expires_at>?5)
 AND p.purchase_state='purchased' AND o.customer_id=m.owner_account_id
 AND o.order_state='FULFILLED' AND o.review_required=0
 AND ${fence?"EXISTS(SELECT 1 FROM paid_report_jobs WHERE job_id=?7 AND owner_account_id=?8 AND claimed_by=?9 AND lease_expires_at>?10 AND state NOT IN ('DELIVERED','REFUNDED'))":'1=1'}
 ON CONFLICT DO NOTHING`).bind(reportId,ownerAccountId,purchaseId,productId,new Date(clock()).toISOString(),methodCode,...(fence?[fence.jobId,fence.ownerAccountId,fence.claimToken,fence.clock()]:[])).run();
 await assertPaidReportWorkerFence(env);
 const grant=await db(env).prepare('SELECT * FROM account_report_followup_grants WHERE report_id=? AND owner_account_id=? AND purchase_id=? AND product_id=?').bind(reportId,ownerAccountId,purchaseId,productId).first();
 if(!matchesScope(grant,deliveredScope))fail('PAID_REPORT_FOLLOWUP_GRANT_REJECTED');
 const {grant_scope,...originalGrant}=grant;return originalGrant;
}
export async function reserveReportQuestion(env,input,clock=Date.now){
 return reserveScopedReportQuestion(env,input,clock,deliveredScope);
}
async function reserveScopedReportQuestion(env,{ownerAccountId,reportId,requestId,question,consentVersion,includedOnly=false},clock,scope){
 if(!ownerAccountId||!reportId||!/^[-a-zA-Z0-9_]{16,100}$/.test(requestId||'')||typeof question!=='string'||!question.trim()||question.length>2000||!consentVersion)fail('FOLLOWUP_REQUEST_INVALID',400);
 const grant=await db(env).prepare('SELECT * FROM account_report_followup_grants WHERE report_id=? AND owner_account_id=?').bind(reportId,ownerAccountId).first();
 if(!matchesScope(grant,scope))fail('PAID_DELIVERED_REPORT_REQUIRED');
 const questionDigest=await digest(question),lookup=()=>db(env).prepare('SELECT * FROM account_report_followup_questions WHERE request_id=? AND owner_account_id=? AND report_id=?').bind(requestId,ownerAccountId,reportId).first();
 const prior=await lookup();if(prior){if(prior.question_digest!==questionDigest||prior.consent_version!==consentVersion)fail('FOLLOWUP_IDEMPOTENCY_CONFLICT',409);return {row:prior,newReservation:false};}
 const paid=await db(env).prepare(`SELECT 1 AS allowed FROM account_report_followup_grants g WHERE g.report_id=?1 AND g.owner_account_id=?2 AND EXISTS(SELECT 1 FROM commerce_purchases p JOIN commerce_checkout_attempts o ON o.checkout_attempt_id=p.checkout_attempt_id JOIN digital_entitlements e ON e.purchase_id=p.purchase_id WHERE p.purchase_id=g.purchase_id AND p.purchase_state='purchased' AND o.customer_id=g.owner_account_id AND o.order_state='FULFILLED' AND o.review_required=0 AND e.customer_id=g.owner_account_id AND e.product_id=g.product_id AND e.entitlement_status='active' AND (e.expires_at IS NULL OR e.expires_at>?3))`).bind(reportId,ownerAccountId,new Date(clock()).toISOString()).first();
 if(!paid)fail('PAID_DELIVERED_REPORT_NOT_CURRENTLY_ADMITTED');
 const available=await db(env).prepare(`SELECT 1 AS allowed WHERE
 (SELECT COUNT(*) FROM account_report_followup_questions WHERE report_id=?1 AND history_state IN ('RESERVED','COMPLETE') AND included_slot IS NOT NULL)<4
 OR (?4=0 AND EXISTS(SELECT 1 FROM commerce_subscriptions s JOIN commerce_checkout_attempts o ON o.checkout_attempt_id=s.order_id WHERE s.customer_id=?2 AND o.customer_id=?2 AND o.product_id='COM-SUBSCRIPTION-MONTHLY' AND o.review_required=0 AND s.subscription_status IN ('ACTIVE','CANCEL_AT_PERIOD_END') AND s.paid_until>?3 AND s.current_period_end>?3))`).bind(reportId,ownerAccountId,Math.floor(clock()/1000),includedOnly?1:0).first();
 if(!available)fail('REPORT_QUESTIONS_EXHAUSTED_MEMBERSHIP_REQUIRED',402);
 if(!env.PRIVATE_REPORTS?.put)fail('PRIVATE_FOLLOWUP_STORAGE_REQUIRED',503);
 const key=`report-questions/${await digest(ownerAccountId)}/${requestId}/${questionDigest}.json`;
 await env.PRIVATE_REPORTS.put(key,JSON.stringify({question,consentVersion,sourceClass:'PURCHASED_REPORT_CONTEXT',sourceVersion:grant.snapshot_id}),{httpMetadata:{contentType:'application/json',cacheControl:'private, no-store'}});
 // One atomic insert picks the first unused slot. The unique partial index is
 // a second concurrency guard; RESERVED consumes capacity until settled.
 const inserted=await db(env).prepare(`INSERT OR IGNORE INTO account_report_followup_questions
 (request_id,owner_account_id,report_id,question_digest,question_object_key,consent_version,source_class,source_version,history_state,included_slot,access_basis,created_at)
 SELECT ?1,?2,?3,?4,?5,?6,'PURCHASED_REPORT_CONTEXT',g.snapshot_id,'RESERVED',
 (SELECT MIN(slot) FROM (SELECT 1 AS slot UNION ALL SELECT 2 UNION ALL SELECT 3 UNION ALL SELECT 4)
 WHERE slot NOT IN (SELECT included_slot FROM account_report_followup_questions WHERE report_id=?3 AND history_state IN ('RESERVED','COMPLETE') AND included_slot IS NOT NULL)),
 CASE WHEN EXISTS(SELECT 1 FROM account_report_followup_questions WHERE report_id=?3 AND history_state IN ('RESERVED','COMPLETE') AND included_slot=4)
 AND (SELECT COUNT(*) FROM account_report_followup_questions WHERE report_id=?3 AND history_state IN ('RESERVED','COMPLETE') AND included_slot IS NOT NULL)=4
 THEN 'PHIOS_MEMBERSHIP' ELSE 'INCLUDED_REPORT_QUESTION' END,?7
 FROM account_report_followup_grants g WHERE g.report_id=?3 AND g.owner_account_id=?2
 AND EXISTS(SELECT 1 FROM commerce_purchases p JOIN commerce_checkout_attempts o ON o.checkout_attempt_id=p.checkout_attempt_id JOIN digital_entitlements e ON e.purchase_id=p.purchase_id WHERE p.purchase_id=g.purchase_id AND p.purchase_state='purchased' AND o.customer_id=g.owner_account_id AND o.order_state='FULFILLED' AND o.review_required=0 AND e.customer_id=g.owner_account_id AND e.product_id=g.product_id AND e.entitlement_status='active' AND (e.expires_at IS NULL OR e.expires_at>?7))
 AND ((SELECT COUNT(*) FROM account_report_followup_questions WHERE report_id=?3 AND history_state IN ('RESERVED','COMPLETE') AND included_slot IS NOT NULL)<4
 OR (?9=0 AND EXISTS(SELECT 1 FROM commerce_subscriptions s JOIN commerce_checkout_attempts o ON o.checkout_attempt_id=s.order_id WHERE s.customer_id=?2 AND o.customer_id=?2 AND o.product_id='COM-SUBSCRIPTION-MONTHLY' AND o.review_required=0 AND s.subscription_status IN ('ACTIVE','CANCEL_AT_PERIOD_END') AND s.paid_until>?8 AND s.current_period_end>?8)))`)
 .bind(requestId,ownerAccountId,reportId,questionDigest,key,consentVersion,new Date(clock()).toISOString(),Math.floor(clock()/1000),includedOnly?1:0).run();
 const row=await lookup();if(!row)fail('REPORT_QUESTIONS_EXHAUSTED_MEMBERSHIP_REQUIRED',402);
 if(row.question_digest!==questionDigest||row.consent_version!==consentVersion)fail('FOLLOWUP_IDEMPOTENCY_CONFLICT',409);
 return {row,newReservation:inserted.meta?.changes===1};
}
export async function completeReportQuestion(env,input,clock=Date.now){
 return completeScopedReportQuestion(env,input,clock,deliveredScope);
}
async function completeScopedReportQuestion(env,{ownerAccountId,requestId,answer},clock,scope){
 const row=await db(env).prepare('SELECT * FROM account_report_followup_questions WHERE request_id=? AND owner_account_id=?').bind(requestId,ownerAccountId).first();
 if(!row||row.history_state!=='RESERVED'||structuralId(row.report_id)!==(scope===structuralScope))fail('FOLLOWUP_RESERVATION_REQUIRED',409);
 const grant=await db(env).prepare('SELECT * FROM account_report_followup_grants WHERE report_id=? AND owner_account_id=?').bind(row.report_id,ownerAccountId).first();
 if(!matchesScope(grant,scope))fail('FOLLOWUP_RESERVATION_REQUIRED',409);
 if(!answer||typeof answer!=='object')fail('FOLLOWUP_ANSWER_INVALID',422);
 const raw=JSON.stringify(answer),hash=await digest(raw),key=`${row.question_object_key.replace(/\.json$/,'')}/answers/${hash}.json`;
 await env.PRIVATE_REPORTS.put(key,raw,{httpMetadata:{contentType:'application/json',cacheControl:'private, no-store'}});
 // Immutable first answer; a racing completion cannot replace saved history.
 const result=await db(env).prepare("UPDATE account_report_followup_questions SET answer_object_key=?,answer_digest=?,history_state='COMPLETE',completed_at=? WHERE request_id=? AND owner_account_id=? AND history_state='RESERVED'").bind(key,hash,new Date(clock()).toISOString(),requestId,ownerAccountId).run();
 if(result.meta?.changes!==1)fail('FOLLOWUP_ALREADY_SETTLED',409);
}
export async function failReportQuestion(env,input){
 return failScopedReportQuestion(env,input,deliveredScope);
}
async function failScopedReportQuestion(env,{ownerAccountId,requestId},scope){
 const row=await db(env).prepare('SELECT report_id FROM account_report_followup_questions WHERE request_id=? AND owner_account_id=?').bind(requestId,ownerAccountId).first();
 if(!row||structuralId(row.report_id)!==(scope===structuralScope))return;
 const grant=await db(env).prepare('SELECT * FROM account_report_followup_grants WHERE report_id=? AND owner_account_id=?').bind(row.report_id,ownerAccountId).first();
 if(!matchesScope(grant,scope))return;
 await db(env).prepare("UPDATE account_report_followup_questions SET history_state='FAILED' WHERE request_id=? AND owner_account_id=? AND history_state='RESERVED'").bind(requestId,ownerAccountId).run();
}
export async function readReportQuestionHistory(env,input){
 return readScopedReportQuestionHistory(env,input,deliveredScope);
}
async function readScopedReportQuestionHistory(env,{ownerAccountId,reportId},scope){
 if(!ownerAccountId||!reportId)fail('FOLLOWUP_OWNER_REQUIRED');
 const grant=await db(env).prepare('SELECT * FROM account_report_followup_grants WHERE owner_account_id=? AND report_id=?').bind(ownerAccountId,reportId).first();if(!matchesScope(grant,scope))fail('REPORT_UNAVAILABLE',404);
 const rows=(await db(env).prepare('SELECT * FROM account_report_followup_questions WHERE owner_account_id=? AND report_id=? ORDER BY created_at,request_id').bind(ownerAccountId,reportId).all()).results;
 // Reading saved material never depends on current membership status.
 const {grant_scope,...originalGrant}=grant;
 return {grant:originalGrant,rows,includedRemaining:4-rows.filter(r=>r.included_slot!=null&&['RESERVED','COMPLETE'].includes(r.history_state)).length};
}

async function openStructuralQuestionMaterial(context,reportId){
 const {openSymbolicOnlineQuestionFixture}=await import('./method-report-material.js');
 return openSymbolicOnlineQuestionFixture(context,reportId);
}
async function ensureStructuralFollowupGrant(context,material){
 const {opened:{row},receipt}=material;
 const {orderId,purchaseId,productId}=receipt.selection;
 const dbh=db(context.env), now=new Date().toISOString();
 try{await dbh.prepare(`INSERT INTO account_report_followup_grants
  (report_id,owner_account_id,purchase_id,product_id,snapshot_id,material_digest,included_questions,granted_at,grant_scope)
  SELECT m.report_id,m.owner_account_id,p.purchase_id,e.product_id,m.snapshot_id,m.output_digest,4,?7,?8
  FROM account_method_report_materials m JOIN commerce_checkout_attempts o ON o.customer_id=m.owner_account_id
  JOIN commerce_purchases p ON p.checkout_attempt_id=o.checkout_attempt_id AND p.customer_id=m.owner_account_id
  JOIN digital_entitlements e ON e.purchase_id=p.purchase_id AND e.customer_id=m.owner_account_id
  WHERE m.report_id=?1 AND m.owner_account_id=?2 AND m.snapshot_id=?3 AND m.output_digest=?4
    AND o.checkout_attempt_id=?5 AND p.purchase_id=?6 AND e.product_id=?9 AND p.product_id=?9 AND o.product_id=?9
    AND p.purchase_state='purchased' AND p.refunded_amount_minor=0 AND o.order_state='FULFILLED' AND o.review_required=0
    AND e.entitlement_status='active' AND (e.expires_at IS NULL OR e.expires_at>?7)
    AND CASE WHEN json_valid(m.verifier_receipt) THEN json_extract(m.verifier_receipt,'$.status') ELSE NULL END=?8
    AND CASE WHEN json_valid(m.verifier_receipt) THEN json_extract(m.verifier_receipt,'$.format') ELSE NULL END='ONLINE'
  ON CONFLICT DO NOTHING`).bind(row.report_id,row.owner_account_id,row.snapshot_id,row.output_digest,orderId,purchaseId,now,structuralScope,productId).run();}catch(error){
  if(/grant_scope.*column|column.*grant_scope/i.test(error.message))fail('SYMBOLIC_ONLINE_FIXTURE_FOLLOWUP_SCHEMA_REQUIRED',503);
  throw error;
 }
 const grant=await dbh.prepare('SELECT * FROM account_report_followup_grants WHERE report_id=? AND owner_account_id=?').bind(row.report_id,row.owner_account_id).first();
 if(!matchesScope(grant,structuralScope)||grant.purchase_id!==purchaseId||grant.product_id!==productId||
    grant.snapshot_id!==row.snapshot_id||grant.material_digest!==row.output_digest)fail('SYMBOLIC_ONLINE_FIXTURE_QUESTION_GRANT_DENIED');
 return {reportId:row.report_id,ownerAccountId:row.owner_account_id};
}
async function openStructuralAnswer(context,row){
 if(row.history_state!=='COMPLETE')fail('SYMBOLIC_ONLINE_FIXTURE_QUESTION_NOT_SETTLED',409);
 const object=await context.env.PRIVATE_REPORTS.get(row.answer_object_key);
 if(!object)fail('HISTORY_OBJECT_UNAVAILABLE',409);
 const raw=await object.text();
 if(await digest(raw)!==row.answer_digest)fail('HISTORY_DIGEST_MISMATCH',409);
 return JSON.parse(raw);
}
// Returns null for all original report IDs. Reserved fixture IDs never fall through.
export async function readSymbolicOnlineFixtureQuestionHistory(context,reportId){
 if(!structuralId(reportId))return null;
 const {opened:{row:material}}=await openStructuralQuestionMaterial(context,reportId);
 const ownerAccountId=material.owner_account_id;
 const grant=await db(context.env).prepare('SELECT * FROM account_report_followup_grants WHERE owner_account_id=? AND report_id=?').bind(ownerAccountId,reportId).first();
 if(!grant)return {reportId,scope:structuralScope,includedRemaining:4,items:[],providerCalls:0,publicationAllowed:false};
 const history=await readScopedReportQuestionHistory(context.env,{ownerAccountId,reportId},structuralScope);
 await openStructuralQuestionMaterial(context,reportId);
 const items=[];
 for(const row of history.rows){
  const object=await context.env.PRIVATE_REPORTS.get(row.question_object_key);
  if(!object)fail('HISTORY_OBJECT_UNAVAILABLE',409);
  const {question}=JSON.parse(await object.text());
  if(await digest(question)!==row.question_digest)fail('HISTORY_DIGEST_MISMATCH',409);
  items.push({requestId:row.request_id,question,answer:row.history_state==='COMPLETE'?await openStructuralAnswer(context,row):null,
   sourceVersion:row.source_version,historyState:row.history_state,includedSlot:row.included_slot});
 }
 return {reportId,scope:structuralScope,includedRemaining:history.includedRemaining,items,providerCalls:0,publicationAllowed:false};
}
export async function replaySymbolicOnlineFixtureQuestion(context,body){
 if(!structuralId(body?.reportId))return null;
 const {reportId,requestId,question,consentVersion}=body;
 if(!/^[-a-zA-Z0-9_]{16,100}$/.test(requestId||'')||typeof question!=='string'||!question.trim()||question.length>2000||
    typeof consentVersion!=='string'||!consentVersion.trim()||consentVersion.length>160)fail('FOLLOWUP_REQUEST_INVALID',400);
 const material=await openStructuralQuestionMaterial(context,reportId);
 const ids=await ensureStructuralFollowupGrant(context,material);
 const request={...ids,requestId,question,consentVersion,includedOnly:true};
 const {row,newReservation}=await reserveScopedReportQuestion(context.env,request,Date.now,structuralScope);
 const current=()=>openStructuralQuestionMaterial(context,reportId);
 if(!newReservation){
  await current();
  return {reportId,requestId,answer:await openStructuralAnswer(context,row),includedSlot:row.included_slot,scope:structuralScope,replayed:true,providerCalls:0};
 }
 try{
  const {opened,replayQuestion}=await current();
  const sections=opened.artifact.sections;
  const reply=await replayQuestion({question,requestId,locale:opened.row.locale,sections,contentDigest:opened.artifact.contentDigest});
  if(!reply||typeof reply.text!=='string'||!reply.text.trim()||reply.text.length>4000||
    !Array.isArray(reply.supportRefs)||!reply.supportRefs.length||new Set(reply.supportRefs).size!==reply.supportRefs.length||
    reply.supportRefs.some(ref=>!sections.some(section=>section.id===ref)))fail('SYMBOLIC_ONLINE_FIXTURE_ANSWER_INVALID',422);
  const answer={scope:structuralScope,locale:opened.row.locale,text:reply.text,supportRefs:reply.supportRefs,
   sourceVersion:row.source_version,contentDigest:opened.artifact.contentDigest};
  await current();
  await completeScopedReportQuestion(context.env,{ownerAccountId:ids.ownerAccountId,requestId,answer},Date.now,structuralScope);
  await current();
  return {reportId,requestId,answer,includedSlot:row.included_slot,scope:structuralScope,replayed:false,providerCalls:0};
 }catch(error){
  await failScopedReportQuestion(context.env,{ownerAccountId:ids.ownerAccountId,requestId},structuralScope);
  throw error;
 }
}
