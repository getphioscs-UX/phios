import {guardD1Binding} from './d1-maintenance-guard.js';
import {hasQaReportPurchaseOwner,qaReportExecutionDescriptor} from '../report-delivery/qa-report-purchase-scope-r1.js';
import {digest} from '../account/oidc-auth.js';
import {PAID_REPORT_POLICY,JOB_TRANSITIONS} from '../report-delivery/paid-report-policy.js';
const handles=new WeakMap(),facades=new WeakMap(),norm=q=>q.trim().replace(/\s+/g,' ');
const fail=code=>{throw Object.assign(Error(code),{code,status:409});};
// Exact existing SQL, including the original atomic policy/Worker predicates.
// No new query language, migration, cash ledger or broad writable binding.
const SQL=[
  "UPDATE paid_report_jobs SET claimed_by=?,lease_expires_at=?,version=version+1 WHERE job_id=? AND owner_account_id=? AND version=? AND (claimed_by IS NULL OR lease_expires_at<=?) AND state NOT IN ('DELIVERED','REFUNDED')",
  "UPDATE paid_report_jobs SET lease_expires_at=MAX(lease_expires_at,?) WHERE job_id=? AND owner_account_id=? AND version=? AND claimed_by=? AND lease_expires_at>? AND state NOT IN ('DELIVERED','REFUNDED') AND created_at>?",
  "UPDATE paid_report_jobs SET state=?,record_json=?,due_at=?,updated_at=?,version=version+1 WHERE job_id=? AND owner_account_id=? AND version=? AND claimed_by=? AND lease_expires_at>?",
  "UPDATE paid_report_jobs SET claimed_by=NULL,lease_expires_at=NULL WHERE job_id=? AND claimed_by=?",
  "INSERT INTO paid_report_incidents SELECT ?,?,?,'OPEN',?,?,?,1 WHERE EXISTS(SELECT 1 FROM paid_report_jobs WHERE job_id=? AND owner_account_id=? AND version=? AND claimed_by=? AND lease_expires_at>?) ON CONFLICT(dedup_key) DO UPDATE SET state='OPEN',record_json=excluded.record_json,last_seen_at=excluded.last_seen_at,attempt_count=paid_report_incidents.attempt_count+1",
  "UPDATE paid_report_incidents SET state='RESOLVED' WHERE owner_account_id=? AND substr(dedup_key,1,?)=? AND EXISTS(SELECT 1 FROM paid_report_jobs WHERE job_id=? AND owner_account_id=? AND version=? AND claimed_by=? AND lease_expires_at>?)",
  "INSERT OR IGNORE INTO report_generation_locks(namespace,lock_token,acquired_at) SELECT ?,?,? WHERE EXISTS(SELECT 1 FROM paid_report_jobs WHERE job_id=? AND owner_account_id=? AND claimed_by=? AND lease_expires_at>? AND state NOT IN ('DELIVERED','REFUNDED'))",
  "DELETE FROM report_generation_locks WHERE namespace=? AND lock_token=?",
  "INSERT INTO report_generation_state(namespace,state_key,value_json,updated_at) SELECT ?,?,?,? WHERE EXISTS(SELECT 1 FROM report_generation_locks WHERE namespace=? AND lock_token=?) AND EXISTS(SELECT 1 FROM paid_report_jobs WHERE job_id=? AND owner_account_id=? AND claimed_by=? AND lease_expires_at>? AND state NOT IN ('DELIVERED','REFUNDED')) ON CONFLICT(namespace,state_key) DO UPDATE SET value_json=excluded.value_json,updated_at=excluded.updated_at",
  "INSERT OR IGNORE INTO report_generation_state(namespace,state_key,value_json,updated_at) SELECT ?,?,?,? WHERE EXISTS(SELECT 1 FROM report_generation_locks WHERE namespace=? AND lock_token=?) AND EXISTS(SELECT 1 FROM paid_report_jobs WHERE job_id=? AND owner_account_id=? AND claimed_by=? AND lease_expires_at>? AND state NOT IN ('DELIVERED','REFUNDED'))",
  "INSERT INTO provider_product_cost_envelopes (envelope_id,owner_account_id,purchase_id,product_id,maximum_cost_micro_usd,authority_version,created_at) SELECT ?1,?2,?3,?4,?5,?6,?7 FROM commerce_purchases p JOIN commerce_checkout_attempts o ON o.checkout_attempt_id=p.checkout_attempt_id JOIN digital_entitlements e ON e.purchase_id=p.purchase_id WHERE p.purchase_id=?3 AND p.purchase_state='purchased' AND o.customer_id=?2 AND o.review_required=0 AND o.order_state IN ('PAID','FULFILLMENT_PENDING','FULFILLED') AND e.customer_id=?2 AND e.product_id=?4 AND e.entitlement_status='active' AND (e.expires_at IS NULL OR e.expires_at>?7) ON CONFLICT DO NOTHING",
  "INSERT OR IGNORE INTO provider_product_cost_entries (request_id,envelope_id,cost_class,context_id,reserved_micro_usd,state,cost_basis,payload_json,created_at) SELECT ?1,a.envelope_id,?4,?5,?6,'RESERVED','CONSERVATIVE_PRECALL_BOUND',?7,?8 FROM provider_product_cost_envelopes a WHERE a.envelope_id=?2 AND a.owner_account_id=?3 AND EXISTS(SELECT 1 FROM commerce_purchases p JOIN commerce_checkout_attempts o ON o.checkout_attempt_id=p.checkout_attempt_id JOIN digital_entitlements e ON e.purchase_id=p.purchase_id WHERE p.purchase_id=a.purchase_id AND p.purchase_state='purchased' AND o.customer_id=a.owner_account_id AND o.review_required=0 AND o.order_state IN ('PAID','FULFILLMENT_PENDING','FULFILLED') AND e.customer_id=a.owner_account_id AND e.product_id=a.product_id AND e.entitlement_status='active' AND (e.expires_at IS NULL OR e.expires_at>?8)) AND (?9 IS NULL AND ?10 IS NULL) AND NOT EXISTS(SELECT 1 FROM provider_product_cost_entries WHERE envelope_id=?2 AND state='USAGE_UNKNOWN' AND (?11 IS NULL OR request_id<>?11)) AND COALESCE((SELECT SUM(COALESCE(measured_micro_usd,reserved_micro_usd)) FROM provider_product_cost_entries WHERE envelope_id=?2),0)+?6<=a.maximum_cost_micro_usd",
  "UPDATE provider_product_cost_entries SET measured_micro_usd=?,state=?,cost_basis=?,payload_json=? WHERE request_id=? AND state='RESERVED'",
  "INSERT INTO account_method_report_materials SELECT ?,?,?,?,?,?,?,?,?,? WHERE EXISTS(SELECT 1 FROM paid_report_jobs WHERE job_id=? AND owner_account_id=? AND claimed_by=? AND lease_expires_at>? AND state NOT IN ('DELIVERED','REFUNDED')) ON CONFLICT(report_id) DO NOTHING",
  "INSERT INTO account_report_followup_grants (report_id,owner_account_id,purchase_id,product_id,snapshot_id,material_digest,included_questions,granted_at) SELECT m.report_id,m.owner_account_id,p.purchase_id,e.product_id,m.snapshot_id,m.output_digest,4,?5 FROM account_method_report_materials m JOIN digital_entitlements e ON e.customer_id=m.owner_account_id JOIN commerce_purchases p ON p.purchase_id=e.purchase_id JOIN commerce_checkout_attempts o ON o.checkout_attempt_id=p.checkout_attempt_id WHERE m.report_id=?1 AND m.owner_account_id=?2 AND p.purchase_id=?3 AND e.product_id=?4 AND m.method_code=?6 AND CASE WHEN json_valid(m.verifier_receipt) THEN COALESCE(json_extract(m.verifier_receipt,'$.status'),'') ELSE '' END <> 'STRUCTURAL_QA_NOT_CUSTOMER_RELEASE' AND e.entitlement_status='active' AND (e.expires_at IS NULL OR e.expires_at>?5) AND p.purchase_state='purchased' AND o.customer_id=m.owner_account_id AND o.order_state='FULFILLED' AND o.review_required=0 AND EXISTS(SELECT 1 FROM paid_report_jobs WHERE job_id=?7 AND owner_account_id=?8 AND claimed_by=?9 AND lease_expires_at>?10 AND state NOT IN ('DELIVERED','REFUNDED')) ON CONFLICT DO NOTHING"
];
export function registerIsolatedPaidReportExecutionDatabase(env){
 if(!hasQaReportPurchaseOwner(env,'COM-REPORT-BAZI-FULL')||!env.RUNTIME_DB?.prepare||env.PHIOS_ENVIRONMENT!=='qa'||env.PHIOS_D1_MAINTENANCE_MODE!=='READ_ONLY')fail('QA_EXECUTION_DATABASE_SERVER_OWNER_REQUIRED');
 if(handles.has(env))return;
 // Called by the original private Owner installer before Root installs its
 // read-only projection. Never return, serialize or attach the raw handle.
 handles.set(env,{database:env.RUNTIME_DB,readOnly:guardD1Binding(env.RUNTIME_DB,'READ_ONLY')});
}
export function hasIsolatedPaidReportExecutionDatabase(env){return handles.has(env);}
export async function isolatedPaidReportExecutionPlan(job,requestIds,economicsVersion){
 const namespaces=await Promise.all(['budget','manuscript','delivery'].map(scope=>digest(JSON.stringify({environment:'QA',owner:job.ownerAccountId,order:job.orderId,report:job.reportId,product:job.productId,scope}))));
 const contextId=await digest(JSON.stringify({reportId:job.reportId,authorityDigest:job.authorityDigest}));
 const requestMap=await Promise.all((requestIds||[]).map(async requestId=>[await digest(JSON.stringify({ownerAccountId:job.ownerAccountId,purchaseId:job.purchaseId,productId:job.productId,reportId:job.reportId,authorityDigest:job.authorityDigest,requestId})),requestId]));
 return Object.freeze({namespaces,contextId,requestMap,economicsVersion});
}
export function trackIsolatedPaidReportExecutionEnvironment(env,descriptor){const f=facades.get(env.RUNTIME_DB);if(!f||f.descriptor!==descriptor||qaReportExecutionDescriptor({env})!==descriptor)fail('QA_EXECUTION_DATABASE_VERIFIED_SCOPE_REQUIRED');f.alive();f.boundEnvs.add(env);}
export function bindIsolatedPaidReportExecutionDatabase(parent,child,{descriptor,job,plan,alive,checkCurrent,requestAdmitted,expiresAt}){
 const original=handles.get(parent),selected=qaReportExecutionDescriptor({env:child});
 if(!original||selected!==descriptor||!job||job.methodCode!=='BZR'||descriptor.jobId!==job.jobId||descriptor.reportId!==job.reportId||descriptor.ownerAccountId!==job.ownerAccountId||typeof alive!=='function'||typeof checkCurrent!=='function'||typeof requestAdmitted!=='function')fail('QA_EXECUTION_DATABASE_VERIFIED_SCOPE_REQUIRED');
 const boundEnvs=new Set([child]);const db=original.database,reads=original.readOnly,allowed=new Set(SQL),namespaces=new Set(plan.namespaces),requestMap=new Map(plan.requestMap),entries=new WeakMap();
 let claimToken=null,leaseUntil=null,envelopeId=null,writeQueue=Promise.resolve();const originalParentDatabase=parent.RUNTIME_DB;
 const identityKeys=['jobId','environment','ownerAccountId','purchaseId','orderId','productId','methodCode','personId','personVersion','readinessId','reportId','inputDigest','authorityDigest'];
 const maxMicro=5000000;
 function live(){alive();for(const e of boundEnvs)if(e.RUNTIME_DB!==projection||e.CF_PAGES_COMMIT_SHA!==undefined&&e.CF_PAGES_COMMIT_SHA!==descriptor.finalHead||e.PHIOS_DEPLOYED_SHA!==undefined&&e.PHIOS_DEPLOYED_SHA!==descriptor.finalHead)fail('QA_EXECUTION_DATABASE_SCOPE_REVOKED');if(parent.RUNTIME_DB!==originalParentDatabase||claimToken&&leaseUntil<=Date.now())fail('QA_EXECUTION_DATABASE_SCOPE_REVOKED');if(qaReportExecutionDescriptor({env:child})!==descriptor||child.CF_PAGES_COMMIT_SHA!==undefined&&child.CF_PAGES_COMMIT_SHA!==descriptor.finalHead||child.PHIOS_DEPLOYED_SHA!==undefined&&child.PHIOS_DEPLOYED_SHA!==descriptor.finalHead||Date.now()>=expiresAt||child.RUNTIME_DB!==projection)fail('QA_EXECUTION_DATABASE_SCOPE_REVOKED');}
 const equal=(a,b)=>{if(a!==b)fail('QA_EXECUTION_SQL_BINDING_MISMATCH');};
 const json=value=>{try{return JSON.parse(value);}catch{fail('QA_EXECUTION_SQL_JSON_INVALID');}};
 function jobIdentity(value){for(const key of identityKeys)equal(value[key],job[key]);}
 async function row(){const r=await db.prepare('SELECT * FROM paid_report_jobs WHERE job_id=? AND owner_account_id=?').bind(job.jobId,job.ownerAccountId).first();if(!r)fail('QA_EXECUTION_SQL_JOB_MISSING');jobIdentity(json(r.record_json));return r;}
 async function worker({allowDelivered=false}={}){const r=await row();if(!claimToken||r.claimed_by!==claimToken||r.lease_expires_at<=Date.now()||r.state==='REFUNDED'||r.state==='DELIVERED'&&!allowDelivered)fail('QA_EXECUTION_SQL_WORKER_LOST');return r;}
 function fence(v,start,{version=false}={}){equal(v[start],job.jobId);equal(v[start+1],job.ownerAccountId);equal(v[start+(version?3:2)],claimToken);if(!Number.isFinite(v[start+(version?4:3)]))fail('QA_EXECUTION_SQL_CLOCK_REQUIRED');}
 async function envelope(id){const r=await db.prepare('SELECT * FROM provider_product_cost_envelopes WHERE envelope_id=? AND owner_account_id=?').bind(id,job.ownerAccountId).first();if(!r||r.purchase_id!==job.purchaseId||r.product_id!==job.productId||r.maximum_cost_micro_usd!==maxMicro||r.authority_version!==plan.economicsVersion)fail('QA_EXECUTION_COST_ENVELOPE_MISMATCH');if(envelopeId&&envelopeId!==id)fail('QA_EXECUTION_COST_ENVELOPE_CHANGED');envelopeId=id;return r;}
 function admitted(id){const raw=requestMap.get(id);if(!raw||!requestAdmitted(raw))fail('QA_EXECUTION_COST_REQUEST_NOT_ADMITTED');}

 async function publicationContext(){
  live();const actual=await worker();
  const selected=[...boundEnvs].find(e=>e.RUNTIME_DB===projection&&e.PAID_REPORT_WORKER_FENCE?.jobId===job.jobId&&e.PAID_REPORT_WORKER_FENCE?.ownerAccountId===job.ownerAccountId&&e.PAID_REPORT_WORKER_FENCE?.claimToken===claimToken&&e.PAID_REPORT_WORKER_FENCE.clock()<=actual.lease_expires_at);
  if(!selected)fail('QA_EXECUTION_PUBLICATION_WORKER_REQUIRED');
  return {env:selected,data:{}};
 }
 async function verifyMaterial(v){
  const saved=json(v[9]),{integritySeal,...body}=saved;
  if(body.schemaVersion!=='BAZI_ACCOUNT_MATERIAL_V1'||!/^[a-f0-9]{64}$/.test(integritySeal||'')||!child.AUTH_SESSION_SECRET)fail('QA_EXECUTION_MATERIAL_SEAL_REQUIRED');
  const key=await crypto.subtle.importKey('raw',new TextEncoder().encode(child.AUTH_SESSION_SECRET),{name:'HMAC',hash:'SHA-256'},false,['verify']);
  if(!await crypto.subtle.verify('HMAC',key,Uint8Array.from(integritySeal.match(/../g),h=>parseInt(h,16)),new TextEncoder().encode(JSON.stringify(body))))fail('QA_EXECUTION_MATERIAL_SEAL_INVALID');
  const candidate=body.candidate;if(candidate?.customerId!==job.ownerAccountId||candidate.personId!==job.personId||candidate.purchaseId!==job.purchaseId||candidate.locale!=='bilingual'||body.personVersion!==job.personVersion||body.canonicalBirthInputFingerprint!==job.inputDigest||candidate.snapshot?.semanticSnapshotId!==v[5]||candidate.paidReportBinding?.authorityDigest!==job.authorityDigest)fail('QA_EXECUTION_MATERIAL_IDENTITY_REQUIRED');
  const verification=body.verification;if(verification?.passed!==true||verification.outputDigest!==v[7]||verification.manuscriptDigest!==v[5]||verification.pageCount!==48||verification.diagramCount!==15||verification.browserReady!==true||verification.pdfReady!==true||verification.printReady!==true)fail('QA_EXECUTION_MATERIAL_VERIFICATION_REQUIRED');
  const htmlObject=await child.PRIVATE_REPORTS.get(v[6]);if(!htmlObject||await digest(await htmlObject.text())!==v[7])fail('QA_EXECUTION_MATERIAL_HTML_REQUIRED');
  const object=await child.PRIVATE_REPORTS.get(body.artifactKey);if(!object)fail('QA_EXECUTION_MATERIAL_ARTIFACT_REQUIRED');
  const {verifyCustomerReportArtifact}=await import('../report-delivery/customer-report-artifact.js');const artifact=await verifyCustomerReportArtifact(JSON.parse(await object.text()),{customerId:job.ownerAccountId,reportArtifactId:job.reportId});
  if(artifact.artifactDigest!==body.artifactDigest||artifact.personId!==job.personId||artifact.inputDigest!==job.inputDigest||artifact.methodCode!=='BZR'||artifact.productCode!==job.productId||artifact.localeMode!=='bilingual'||artifact.htmlSnapshotOrRenderState.objectKey!==v[6]||artifact.htmlSnapshotOrRenderState.outputDigest!==v[7]||artifact.publicationIR.digest!==verification.publicationDigest)fail('QA_EXECUTION_MATERIAL_ARTIFACT_BINDING');
  const {hasAccountBaziPdf}=await import('../account/bazi-pdf-delivery.js');if(!await hasAccountBaziPdf(await publicationContext(),{candidate,artifact,pdfRef:body.pdfRef,verification,row:{report_id:job.reportId,owner_account_id:job.ownerAccountId,person_id:job.personId,locale:'bilingual',output_digest:v[7]}}))fail('QA_EXECUTION_MATERIAL_ISSUED_PDF_REQUIRED');
 }
 async function validate(q,v){
  live();if(!allowed.has(q)||v.some(x=>x!==null&&typeof x!=='string'&&!(typeof x==='number'&&Number.isFinite(x))))fail('QA_EXECUTION_SQL_NOT_ALLOWED');
  await checkCurrent();live();
  if(q.startsWith('UPDATE paid_report_jobs SET claimed_by=?')){
   equal(v[2],job.jobId);equal(v[3],job.ownerAccountId);const r=await row();equal(v[4],r.version);if(claimToken||r.state!=='DELIVERY_JOB_CREATED'||json(r.record_json).r6ExecutionStarted||json(r.record_json).r6ExecutionStopped||!/^[a-f0-9-]{36}$/.test(v[0]||'')||v[1]!==v[5]+PAID_REPORT_POLICY.generationLease||Math.abs(v[5]-Date.now())>5000||v[1]<=Date.now())fail('QA_EXECUTION_SQL_CLAIM_DENIED');return;
  }
  // Original unclaim is permitted after terminal delivery, still only this
  // invocation's persisted claim. No release/reclaim of another invocation.
  if(q.startsWith('UPDATE paid_report_jobs SET claimed_by=NULL')){equal(v[0],job.jobId);equal(v[1],claimToken);return;}
  const actual=await worker({allowDelivered:q===SQL[5]});
  if(q.startsWith('UPDATE paid_report_jobs SET lease_expires_at=')){equal(v[1],job.jobId);equal(v[2],job.ownerAccountId);equal(v[3],actual.version);equal(v[4],claimToken);if(v[0]!==v[5]+PAID_REPORT_POLICY.generationLease||Math.abs(v[5]-Date.now())>5000)fail('QA_EXECUTION_SQL_LEASE_BOUND');return;}
  if(q.startsWith('UPDATE paid_report_jobs SET state=')){
   equal(v[4],job.jobId);equal(v[5],job.ownerAccountId);equal(v[6],actual.version);equal(v[7],claimToken);const next=json(v[1]);jobIdentity(next);equal(next.state,v[0]);if(next.state!==actual.state&&!JOB_TRANSITIONS[actual.state]?.includes(next.state))fail('QA_EXECUTION_SQL_TRANSITION_DENIED');const before=json(actual.record_json);if(before.r6ExecutionStarted&&!next.r6ExecutionStarted||before.r6ExecutionStopped&&!next.r6ExecutionStopped)fail('QA_EXECUTION_SQL_ONCE_FLAG_IMMUTABLE');return;
  }
  if(q.startsWith('INSERT INTO paid_report_incidents')){equal(v[2],job.ownerAccountId);const body=json(v[3]);equal(body.jobId,job.jobId);equal(body.ownerAccountId,job.ownerAccountId);equal(body.productId,job.productId);if(!v[1].startsWith(job.ownerAccountId+':'+job.jobId+':')||v[0]!=='incident:'+v[1])fail('QA_EXECUTION_SQL_INCIDENT_SCOPE');fence(v,6,{version:true});equal(v[8],actual.version);return;}
  if(q.startsWith('UPDATE paid_report_incidents')){const prefix=job.ownerAccountId+':'+job.jobId+':';equal(v[0],job.ownerAccountId);equal(v[1],prefix.length);equal(v[2],prefix);fence(v,3,{version:true});equal(v[5],actual.version);return;}
  if(q.includes('report_generation_locks')){
   if(!namespaces.has(v[0]))fail('QA_EXECUTION_SQL_NAMESPACE_REQUIRED');
   if(q.startsWith('INSERT OR IGNORE INTO report_generation_locks')){if(!v[1])fail('QA_EXECUTION_SQL_LOCK_TOKEN_REQUIRED');fence(v,3);return;}
   if(q.startsWith('DELETE FROM report_generation_locks')){const lock=await db.prepare('SELECT lock_token FROM report_generation_locks WHERE namespace=?').bind(v[0]).first();equal(v[1],lock?.lock_token);const owner=await db.prepare("SELECT value_json FROM report_generation_state WHERE namespace=? AND state_key='P8_LOCK_OWNER'").bind(v[0]).first();if(!owner||json(owner.value_json).claimToken!==claimToken||json(owner.value_json).jobId!==job.jobId)fail('QA_EXECUTION_SQL_LOCK_OWNER_REQUIRED');return;}
   // State writes include an original lock subquery and original Worker fence.
   if(q.startsWith('INSERT INTO report_generation_state')||q.startsWith('INSERT OR IGNORE INTO report_generation_state')){
    equal(v[0],v[4]);if(typeof v[1]!=='string'||!v[1]||v[1].length>512)fail('QA_EXECUTION_SQL_STATE_KEY_REQUIRED');fence(v,6);
    const value=json(v[2]);if(v[1]==='P8_LOCK_OWNER'){equal(value.jobId,job.jobId);equal(value.ownerAccountId,job.ownerAccountId);equal(value.claimToken,claimToken);equal(value.lockToken,v[5]);}
    if(v[1]==='lifecycle'){for(const k of ['ownerAccountId','orderId','reportId','productId','authorityDigest'])equal(value[k],job[k]);equal(value.hardCapUsd,5);equal(value.version,plan.economicsVersion);equal(value.includedFollowups,4);if(value.followupReserveUsd<.4)fail('QA_EXECUTION_SQL_FOLLOWUP_RESERVE');for(const [id,r]of Object.entries(value.requests||{})){if(!plan.requestMap.some(([,raw])=>raw===id)||r.phase!=='PRIMARY'||!requestAdmitted(id))fail('QA_EXECUTION_SQL_LIFECYCLE_REQUEST_DENIED');}}
    return;
   }
  }
  if(q.startsWith('INSERT INTO provider_product_cost_envelopes')){equal(v[1],job.ownerAccountId);equal(v[2],job.purchaseId);equal(v[3],job.productId);equal(v[4],maxMicro);equal(v[5],plan.economicsVersion);return;}
  if(q.startsWith('INSERT OR IGNORE INTO provider_product_cost_entries')){
   admitted(v[0]);await envelope(v[1]);equal(v[2],job.ownerAccountId);equal(v[3],'MODEL');equal(v[4],plan.contextId);if(!Number.isSafeInteger(v[5])||v[5]<1||v[5]>4600000||v[8]!==null||v[9]!==null||v[10]!==null)fail('QA_EXECUTION_COST_BOUND_REQUIRED');const committed=await db.prepare('SELECT COALESCE(SUM(COALESCE(measured_micro_usd,reserved_micro_usd)),0) AS total FROM provider_product_cost_entries WHERE envelope_id=?').bind(v[1]).first();const existing=await db.prepare('SELECT request_id FROM provider_product_cost_entries WHERE request_id=?').bind(v[0]).first();if(!existing&&Number(committed?.total||0)+v[5]>plan.reportMaximumMicroUsd)fail('QA_EXECUTION_REPORT_MAXIMUM_EXCEEDED');const meta=json(v[6]);equal(meta.spendStage,'PRIMARY');equal(meta.sourceVersion,job.authorityDigest);return;
  }
  if(q.startsWith('UPDATE provider_product_cost_entries')){
   admitted(v[4]);const entry=await db.prepare('SELECT * FROM provider_product_cost_entries WHERE request_id=?').bind(v[4]).first();if(!entry)fail('QA_EXECUTION_COST_RESERVATION_REQUIRED');await envelope(entry.envelope_id);if(!['METERED','USAGE_UNKNOWN'].includes(v[1])||v[0]!==null&&(!Number.isSafeInteger(v[0])||v[0]<0))fail('QA_EXECUTION_COST_SETTLEMENT_INVALID');const meta=json(v[3]);equal(meta.sourceVersion,job.authorityDigest);equal(meta.spendStage,'PRIMARY');return;
  }
  if(q.startsWith('INSERT INTO account_method_report_materials')){equal(v[0],job.reportId);equal(v[1],job.ownerAccountId);equal(v[2],job.personId);equal(v[3],'BZR');equal(v[4],'bilingual');const proof=json(v[9]);if(proof.status==='STRUCTURAL_QA_NOT_CUSTOMER_RELEASE'||typeof v[6]!=='string'||!v[6].includes(job.reportId)||!/^[a-f0-9]{64}$/.test(v[5]||'')||!/^[a-f0-9]{64}$/.test(v[7]||''))fail('QA_EXECUTION_MATERIAL_VERIFICATION_REQUIRED');fence(v,10);await verifyMaterial(v);return;}
  if(q.startsWith('INSERT INTO account_report_followup_grants')){equal(v[0],job.reportId);equal(v[1],job.ownerAccountId);equal(v[2],job.purchaseId);equal(v[3],job.productId);equal(v[5],'BZR');fence(v,6);const material=await db.prepare('SELECT output_digest FROM account_method_report_materials WHERE report_id=? AND owner_account_id=?').bind(job.reportId,job.ownerAccountId).first();if(!material)fail('QA_EXECUTION_FOLLOWUP_MATERIAL_REQUIRED');const {openAccountBaziMaterial}=await import('../account/bazi-account-delivery.js');await openAccountBaziMaterial(await publicationContext(),job.reportId);const ledger=await db.prepare("SELECT value_json FROM report_generation_state WHERE namespace=? AND state_key='lifecycle'").bind(plan.namespaces[0]).first();if(!ledger||json(ledger.value_json).delivered!==true)fail('QA_EXECUTION_FOLLOWUP_DELIVERED_LEDGER_REQUIRED');return;}
  fail('QA_EXECUTION_SQL_NOT_ALLOWED');
 }
 function statement(q,v=[]){live();const read=/^SELECT\b/.test(q);if(!read&&!allowed.has(q))fail('QA_EXECUTION_SQL_NOT_ALLOWED');const s=Object.create(null);s.bind=(...args)=>statement(q,args);
  for(const method of ['first','all','raw'])s[method]=(...args)=>{live();if(!read)fail('QA_EXECUTION_SQL_READ_ONLY_METHOD');return reads.prepare(q).bind(...v)[method](...args);};
  s.run=()=>{const perform=async()=>{await validate(q,v);const result=await db.prepare(q).bind(...v).run();if(q.startsWith('UPDATE paid_report_jobs SET claimed_by=?')&&result.meta?.changes===1)claimToken=v[0],leaseUntil=v[1];if(q.startsWith('UPDATE paid_report_jobs SET lease_expires_at=')&&result.meta?.changes===1)leaseUntil=Math.max(leaseUntil,v[0]);if(q.startsWith('INSERT INTO provider_product_cost_envelopes')&&result.meta?.changes===1)envelopeId=v[0];return result;};const pending=writeQueue.then(perform);writeQueue=pending.catch(()=>{});return pending;};entries.set(s,{q,v});return Object.freeze(s);
 }
 const projection=Object.create(null);projection.prepare=q=>{live();if(typeof q!=='string')fail('QA_EXECUTION_SQL_NOT_ALLOWED');return statement(norm(q));};
 for(const method of ['exec','batch','withSession','dump'])projection[method]=()=>fail('QA_EXECUTION_SQL_BULK_DENIED');
 facades.set(projection,{original,parent,descriptor,alive,boundEnvs});return Object.freeze(projection);
}
