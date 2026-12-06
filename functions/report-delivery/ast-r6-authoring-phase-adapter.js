import {personIdentity,loadCanonicalPersonSubject} from '../account/canonical-person-store.js';
import {sha256Stable,deepFreeze} from '../interpretation-runtime/mir7-utils.js';
import {prepareAstPaidAuthoringHandoffR1} from '../ast-full-production/ast-paid-authoring-handoff-r1.js';
import {assertPaidReportWorkerFence} from './paid-report-worker-fence.js';
import {requireFullPublicationOwnerR32} from './full-publication-owner-gate-r32.js';
import {verifyCustomerReportSource} from './paid-report-customer-source-contract.js';
import {reportEconomicsVersion,reportEconomics,reportGenerationCeiling,reportFollowupReserve} from '../pws/commercial/commerce-economics-policy.js';
import {commerceEnvironment} from '../commerce/commerce-environment.js';
const adapters=new WeakSet(),PRODUCT='COM-REPORT-ASTROLOGY-FULL',SCOPE='AST_R6_PHASED_AUTHORING_ONCE';
const fields=['ownerAccountId','personId','personVersion','inputDigest','authorityDigest'];
const chapters=Array.from({length:10},(_,i)=>'SEC-'+String(i+1).padStart(2,'0'));
const fail=code=>{throw Object.assign(Error(code),{code,status:409});};
export const isAstR6AuthoringAdapter=adapter=>!!adapter&&adapters.has(adapter);
const requireEnvironment=env=>{if(env?.REPORT_ACCESS_TIER==='FREE')fail('FREE_REPORT_PROVIDER_FORBIDDEN');if(!['local','qa','preview'].includes(env?.PHIOS_ENVIRONMENT)||commerceEnvironment(env)!=='QA')fail('AST_R6_VALIDATION_ENVIRONMENT_REQUIRED');};
// All dependencies are original server-owner capabilities, never request fields.
// This factory is opt-in only; it does not register a sellable/commercial method.
export function createAstR6AuthoringPhaseAdapter({publicationVersion,authorizePhase,executor,nativeOwner,loadFullSource,assertPublicationAdmission,prepareAuthoring=prepareAstPaidAuthoringHandoffR1,loadFrozenPrepared=async(_c,_j,fresh)=>fresh,resolveServiceContext=null}={}){
 if(!publicationVersion||typeof authorizePhase!=='function'||typeof loadFullSource!=='function'||typeof assertPublicationAdmission!=='function'||!executor||!['issue','execute'].every(k=>typeof executor[k]==='function')||!nativeOwner||!['compile','render','release','reconcile','verifyDelivered'].every(k=>typeof nativeOwner[k]==='function'))fail('AST_R6_PHASE_OWNER_DEPENDENCIES_REQUIRED');
 async function currentSubject(env,owner,selection){
  const s=await loadCanonicalPersonSubject(env,owner,selection.personId),inputDigest=await sha256Stable(s.canonicalBirthInput);
  if(selection.personVersion!==undefined&&selection.personVersion!==s.personVersion||selection.inputDigest!==undefined&&selection.inputDigest!==inputDigest)fail('AST_R6_CURRENT_SUBJECT_VERSION_MISMATCH');return {subject:s,inputDigest};
 }
 async function admission(env,selection,prepared,stage){
  requireEnvironment(env);const g=await authorizePhase({env,selection,prepared,stage});
  if(g?.scope!==SCOPE||g.ownerAccountId!==selection.ownerAccountId||g.personId!==selection.personId||g.personVersion!==selection.personVersion||g.inputDigest!==selection.inputDigest||g.authorityDigest!==selection.authorityDigest||g.economicsVersion!==reportEconomicsVersion(PRODUCT)||!Number.isFinite(g.expiresAt)||g.expiresAt<=Date.now()||!/^[a-f0-9]{40}$/.test(g.finalHead||'')||!/^[a-f0-9]{64}$/.test(g.fullCiReceiptDigest||'')||!Array.isArray(g.wireSha256)||g.wireSha256.length!==6||g.wireSha256.some(h=>!/^[a-f0-9]{64}$/.test(h)))fail('AST_R6_SERVER_PHASE_ADMISSION_REQUIRED');
  if(reportEconomics(PRODUCT).providerCapUsd!==4||reportGenerationCeiling(PRODUCT)!==3.6||reportFollowupReserve(PRODUCT)!==.4)fail('AST_R6_PHASE_ECONOMICS_REQUIRED');
  return g;
 }
 async function native(context,selection){
  requireEnvironment(context.env);const service=typeof resolveServiceContext==='function'?await resolveServiceContext(context,selection):null,owner=service?service.ownerAccountId:personIdentity(context).userId;
  if(selection.ownerAccountId!==owner||selection.productId&&selection.productId!==PRODUCT||selection.presentation?.reportLocale!=='bilingual')fail('AST_R6_PHASE_OWNER_OR_LANGUAGE_MISMATCH');
  const {subject,inputDigest}=await currentSubject(context.env,owner,selection);
  const fresh=service?await loadFrozenPrepared(context,selection):await prepareAuthoring(context,{personId:selection.personId,reportLocale:'bilingual'}),s=fresh.subjectBinding;
  if(s?.ownerAccountId!==owner||s.personId!==selection.personId||s.personVersion!==subject.personVersion||s.inputDigest!==inputDigest||!fresh.authorityDigest)fail('AST_R6_NATIVE_CURRENT_SUBJECT_REQUIRED');
  if(selection.authorityDigest!==undefined&&selection.authorityDigest!==fresh.authorityDigest)fail('AST_R6_AUTHORITY_MISMATCH');
  const bound={...selection,ownerAccountId:owner,productId:PRODUCT,personVersion:subject.personVersion,inputDigest,authorityDigest:fresh.authorityDigest};
  const grant=await admission(context.env,bound,fresh,'READINESS');return {fresh,bound,grant};
 }
 async function worker(context,job,requireFence=true,requireAuthoring=true){
  const f=requireFence?await assertPaidReportWorkerFence(context.env):null;if(requireFence&&(!f||f.jobId!==job.jobId||f.ownerAccountId!==job.ownerAccountId))fail('AST_R6_PHASE_WORKER_REQUIRED');
  if(job.methodCode!=='AST'||job.productId!==PRODUCT||job.authoringPhase!==SCOPE)fail('AST_R6_ACTUAL_AUTHORING_JOB_REQUIRED');
  const actual=await context.env.RUNTIME_DB.prepare('SELECT record_json FROM paid_report_jobs WHERE job_id=? AND owner_account_id=?').bind(job.jobId,job.ownerAccountId).first();
  const saved=actual?JSON.parse(actual.record_json):null;if(!saved||[...fields,'purchaseId','orderId','reportId','authoringPhase'].some(k=>saved[k]!==job[k]))fail('AST_R6_ACTUAL_JOB_SOURCE_MISMATCH');
  const row=await context.env.RUNTIME_DB.prepare("SELECT p.purchase_id FROM commerce_purchases p JOIN commerce_checkout_attempts o ON o.checkout_attempt_id=p.checkout_attempt_id JOIN digital_entitlements e ON e.purchase_id=p.purchase_id WHERE p.purchase_id=? AND p.customer_id=? AND p.product_id=? AND p.purchase_state='purchased' AND o.checkout_attempt_id=? AND o.customer_id=p.customer_id AND o.environment=? AND o.order_state='FULFILLED' AND o.review_required=0 AND e.customer_id=p.customer_id AND e.product_id=p.product_id AND e.entitlement_status='active' AND (e.expires_at IS NULL OR e.expires_at>?)").bind(job.purchaseId,job.ownerAccountId,PRODUCT,job.orderId,commerceEnvironment(context.env),new Date().toISOString()).first();if(!row)fail('AST_R6_PHASE_PAID_ENTITLEMENT_REQUIRED');
  if(!requireAuthoring){requireEnvironment(context.env);const service=typeof resolveServiceContext==='function'?await resolveServiceContext(context,job):null;if((service?service.ownerAccountId:personIdentity(context).userId)!==job.ownerAccountId)fail('AST_R6_PHASE_OWNER_OR_LANGUAGE_MISMATCH');await currentSubject(context.env,job.ownerAccountId,job);return {};}
  return native(context,job);
 }
 const key=job=>'ast-r6-authoring/'+job.jobId+'/body.json';
 async function body(context,job){
  const object=await context.env.PRIVATE_REPORTS?.get(key(job));if(!object)fail('AST_R6_BODY_CHECKPOINT_REQUIRED');const value=await object.json();const {digest,...record}=value;
  if(await sha256Stable(record)!==digest||fields.some(k=>record.jobBinding[k]!==job[k])||['jobId','reportId','orderId','purchaseId'].some(k=>record.jobBinding[k]!==job[k]))fail('AST_R6_BODY_CHECKPOINT_BINDING_MISMATCH');
  return value;
 }
 async function finalSource(context,job,stage){
  await worker(context,job,stage!=='verifyDelivered',false);const checkpoint=await body(context,job),source=await loadFullSource(context,job,checkpoint);
  requireFullPublicationOwnerR32('AST',source,job);
  await verifyCustomerReportSource({source,binding:{...Object.fromEntries(fields.map(k=>[k,job[k]])),methodCode:'AST',productId:PRODUCT,publicationVersion,locale:'bilingual'},sourceFamily:'AST_NATIVE_CALCULATION',requiredSectionIds:chapters});
  // Existing Publisher/renderer/D12/one-time private-release owner remains the
  // only admission authority; a complete-looking source cannot grant release.
  const receipt=await assertPublicationAdmission(context,job,{source,stage});
  if(receipt?.scope!=='R6_ONE_TIME_PRIVATE_PUBLICATION'||receipt.jobId!==job.jobId||receipt.ownerAccountId!==job.ownerAccountId||receipt.reportId!==job.reportId||receipt.publicationVersion!==publicationVersion||receipt.sourceDigest!==source.contentDigest||!Array.isArray(receipt.allowedStages)||!receipt.allowedStages.includes(stage)||!/^[a-f0-9]{64}$/.test(receipt.receiptDigest||''))fail('AST_R6_FINAL_PUBLICATION_ADMISSION_REQUIRED');return source;
 }
 const adapter={methodCode:'AST',productId:PRODUCT,version:publicationVersion,p8Admitted:false,admissionScope:'SERVER_R6_ONE_TIME_AUTHORING_NOT_PUBLIC_CHECKOUT',supportedPresentations:Object.freeze(['bilingual']),recoveryPolicy:Object.freeze({maximumAttempts:0,rescue:false}),recoveryEligible:()=>false,
  async readiness(context,r){const {bound,grant}=await native(context,r);return {...Object.fromEntries(fields.map(k=>[k,bound[k]])),inputValid:true,calculationReady:true,authorityReady:true,authoringReady:true,authoringPhase:SCOPE,authoringGrantDigest:await sha256Stable(grant),publicationPreflightReady:false,rendererReady:false,productionConfigReady:false,commercialProductReady:false};},
  async admitAuthoringPaidJob(env,order,r){
   requireEnvironment(env);await currentSubject(env,order.customer_id,r);
   if(r.ownerAccountId!==order.customer_id||r.productId!==PRODUCT||r.presentation?.reportLocale!=='bilingual'||r.authoringPhase!==SCOPE)fail('AST_R6_PAID_JOB_PHASE_MISMATCH');await admission(env,r,null,'PAID_JOB');return true;
  },
  async prepare(context,job){await worker(context,job);return {personId:job.personId,locale:'bilingual'};},
  async generate(context,job){
   const {fresh,bound}=await worker(context,job);const frozen=await loadFrozenPrepared(context,job,fresh);
   if(fields.some(k=>(k==='authorityDigest'?frozen.authorityDigest:frozen.subjectBinding?.[k])!==bound[k]))fail('AST_R6_FROZEN_SUBJECT_MISMATCH');
   await admission(context.env,job,frozen,'GENERATE');if(!context.env.PRIVATE_REPORTS?.put||!context.env.PRIVATE_REPORTS?.get)fail('AST_R6_PRIVATE_BODY_STORE_REQUIRED');
   if(await context.env.PRIVATE_REPORTS.get(key(job)))fail('AST_R6_BODY_ALREADY_EXISTS_NO_REGENERATION');
   const plan=await executor.issue(context,job,frozen),execution=await executor.execute(context,job,plan);
   if(execution?.providerCalls!==6||execution.publicationAccepted!==false||execution.customerDeliveryAccepted!==false||['ownerAccountId','purchaseId','orderId','reportId','productId','authorityDigest'].some(k=>execution.paidReportBinding?.[k]!==job[k]))fail('AST_R6_EXECUTION_BINDING_REQUIRED');
   const record={version:'AST_R6_AUTHORING_BODY_CHECKPOINT_1',jobBinding:Object.fromEntries([...fields,'jobId','reportId','orderId','purchaseId'].map(k=>[k,job[k]])),prepared:frozen,execution};
   await context.env.PRIVATE_REPORTS.put(key(job),JSON.stringify({...record,digest:await sha256Stable(record)}));return {reportId:job.reportId,checkpointRef:key(job)};
  },
  async validate(context,job,output){await worker(context,job);await body(context,job);if(output?.reportId!==job.reportId||output.checkpointRef!==key(job))fail('AST_R6_BODY_OUTPUT_MISMATCH');return output;},
  async compile(context,job,output){const source=await finalSource(context,job,'compile');return nativeOwner.compile(context,job,output,source);},
  async render(context,job,output){await finalSource(context,job,'render');return nativeOwner.render(context,job,output);},
  async release(context,job,output){await finalSource(context,job,'release');return nativeOwner.release(context,job,output);},
  async reconcile(context,job){await worker(context,job);if(!await context.env.PRIVATE_REPORTS?.get(key(job)))return null;await finalSource(context,job,'reconcile');return nativeOwner.reconcile(context,job);},
  async verifyDelivered(context,job,output){await finalSource(context,job,'verifyDelivered');return nativeOwner.verifyDelivered(context,job,output);},
  async resumeFrom(){fail('AST_R6_AUTOMATIC_RESUME_FORBIDDEN');},async recoverCheckpoint(){fail('AST_R6_AUTOMATIC_RESUME_FORBIDDEN');}
 };
 adapters.add(adapter);return Object.freeze(adapter);
}
