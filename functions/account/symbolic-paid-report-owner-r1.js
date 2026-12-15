import specialUseKnowledge from '../../content/interpretation/symbolic/c5-iching-special-use-v1.json';
import {createReportGenerationStore} from '../personal-reading/report-generation-store.js';
import {failReportQuestion} from './report-followup-store.js';
import {digest} from './oidc-auth.js';
import sourceKnowledge from '../../content/interpretation/symbolic/c5-owner-commercial-coordinate-addendum-v1.json';
import editorialStandard from '../../content/production/symbolic-method/c5-r3-editorial-quality-standard-v1.json';
import {verifyCustomerReportArtifact} from '../report-delivery/customer-report-artifact.js';
import {personIdentity} from './canonical-person-store.js';
import {readPurchasedSymbolicContext} from '../report-context/report-context-store.js';
import {canonicalJson} from '../document-assembly/canonical-json.js';
import {sha256Hex} from '../commerce/commerce-crypto.js';
import {commerceEnvironment} from '../commerce/commerce-environment.js';

const scopes=new WeakMap();
const products=new Set(['COM-READING-TAROT-FULL','COM-READING-ICHING-FULL']);
const fail=code=>{throw Object.assign(Error(code),{code,status:403});};
const sha=value=>sha256Hex(canonicalJson(value));
const equal=(a,b)=>canonicalJson(a)===canonicalJson(b);

// Internal authenticated owner, not an HTTP grant constructor. Every binding is
// re-read through the original encrypted Context, saved reading and Commerce owner.
// No Person, report job, publication permission or monetary ledger is minted here.
export async function bindPurchasedSymbolicReportOwner(context,{selection,reference}={}){
 if(context.env.PHIOS_SYMBOLIC_PAID_OWNER_ENABLED!=='true')fail('SYMBOLIC_PAID_OWNER_NOT_ADMITTED');
 const owner=personIdentity(context).userId;
 const input=await readPurchasedSymbolicContext(context,{selection,reference});
 const g=input.paidContextGrant;
 if(!products.has(g.productId)||g.ownerAccountId!==owner)fail('SYMBOLIC_PAID_OWNER_MISMATCH');
 const reportId=(symbolicPaidCodePathFixture(context)?'symbolic-online-codepath-qa-':context.env.PHIOS_ENVIRONMENT==='qa'&&context.env.PHIOS_SYMBOLIC_QA_VALIDATION_ENABLED==='true'?'symbolic-online-validation-qa-':'symbolic-online-')+await sha([owner,g.orderId,g.purchaseId,g.productId,g.readingId,g.snapshotBindingDigest]);
 const binding=Object.freeze({ownerAccountId:owner,purchaseId:g.purchaseId,orderId:g.orderId,
  productId:g.productId,reportId,authorityDigest:g.authorityDigest});
 const primaryRequestId='symbolic-primary-'+await sha(binding);
 const env={...context.env};
 const state={context:{...context,env},db:env.RUNTIME_DB,binding,input,selection:structuredClone(selection),
  reference:structuredClone(reference),primaryRequestId,closed:false};
 scopes.set(env,state);
 return Object.freeze({context:state.context,input,binding,primaryRequestId,
  close(){state.closed=true;}});
}

// The existing paid transport uses this only for these two reading SKUs. A copied
// env, JSON descriptor, another purchase or revoked Context cannot skip job admission.
export async function assertPurchasedSymbolicReportOwner(env,binding,request){
 const state=scopes.get(env);
 if(!state)return false;
 const {environment,...identity}=binding||{};
 if(state.closed||state.db!==env.RUNTIME_DB||env.PHIOS_SYMBOLIC_PAID_OWNER_ENABLED!=='true'||
    !equal(state.binding,identity)||environment!==undefined&&environment!==commerceEnvironment(env)||
    !products.has(binding.productId))fail('SYMBOLIC_PAID_OWNER_MISMATCH');
 if(!['PRIMARY','FOLLOWUP'].includes(request?.phase)||
    request.phase==='PRIMARY'&&request.requestId!==state.primaryRequestId||
    request.phase==='FOLLOWUP'&&!/^[-a-zA-Z0-9_]{16,100}$/.test(request.requestId||''))fail('SYMBOLIC_PAID_OWNER_REQUEST_REJECTED');
 const current=await readPurchasedSymbolicContext(state.context,{selection:state.selection,reference:state.reference});
 if(personIdentity(state.context).userId!==binding.ownerAccountId||
    !equal(current.paidContextGrant,state.input.paidContextGrant)||
    !equal(current.verifiedSnapshot,state.input.verifiedSnapshot))fail('SYMBOLIC_PAID_OWNER_SOURCE_CHANGED');
 if(env.PHIOS_SYMBOLIC_QA_VALIDATION_ENABLED==='true'){
  const policy=await loadSymbolicPaidReleaseAdmission(state.context,state.input.paidContextGrant.methodCode,state.input.paidContextGrant.reportPresentation.reportLocale);
  await assertSymbolicQaRequest(state,binding,request,policy);
 }
 return true;
}

// Release admission belongs to the original private source/quality owner. This
// request binding never replaces the persisted purchase, Context or quota.
const codePathFixtures=new WeakSet();
export function createSymbolicPaidOnlineCodePathFixture({fetcher}={}){
 if(typeof fetcher!=='function')fail('SYMBOLIC_CODE_PATH_FIXTURE_REQUIRED');
 const fixture=Object.freeze({fetcher});codePathFixtures.add(fixture);return fixture;
}
export function symbolicPaidCodePathFixture(context){
 const f=context.data?.symbolicPaidOnlineCodePathFixture;
 return context.env.PHIOS_ENVIRONMENT==='local'&&context.env.REPORT_ZERO_COST_REPLAY==='true'&&
  context.env.PHIOS_SYMBOLIC_PAID_CODE_PATH_QA==='true'&&
  ['localhost','127.0.0.1','[::1]'].includes(new URL(context.request.url).hostname)&&codePathFixtures.has(f)?f:null;
}
export async function symbolicSourceRegisterDigest(){return sha({ordinary:sourceKnowledge,special:specialUseKnowledge});}
export async function symbolicEditorialStandardDigest(){return sha(editorialStandard);}
export async function loadSymbolicPaidReleaseAdmission(context,method,locale,{generation=false,checkoutOnly=false}={}){
 const env=context.env,test=symbolicPaidCodePathFixture(context);
 if(env.PHIOS_SYMBOLIC_PAID_ONLINE_ENABLED!=='true'||!['TAROT','I_CHING'].includes(method)||!['en','zh-Hans'].includes(locale))fail('SYMBOLIC_ONLINE_RELEASE_NOT_ADMITTED');
 let manifest;try{manifest=JSON.parse(env.PHIOS_SYMBOLIC_PAID_RELEASE_MANIFEST)}catch{fail('SYMBOLIC_RELEASE_MANIFEST_REQUIRED');}
 const ref=manifest?.records?.[method];
 if(manifest?.version!=='SYMBOLIC_PAID_RELEASE_MANIFEST_V1'||!ref?.key?.startsWith('symbolic-release-admissions/')||!/^[a-f0-9]{64}$/.test(ref.sha256||''))fail('SYMBOLIC_RELEASE_MANIFEST_REQUIRED');
 const object=await env.PRIVATE_REPORTS.get(ref.key);if(!object)fail('SYMBOLIC_RELEASE_ADMISSION_REQUIRED');
 const raw=await object.text();if(raw.length>150000||await sha256Hex(raw)!==ref.sha256)fail('SYMBOLIC_RELEASE_ADMISSION_INTEGRITY');
 const p=JSON.parse(raw),now=Date.now(),qaValidation=pendingQa(p),product=method==='TAROT'?'COM-READING-TAROT-FULL':'COM-READING-ICHING-FULL';
 if(p.version!=='SYMBOLIC_PAID_RELEASE_ADMISSION_V1'||p.methodCode!==method||p.productId!==product||
    p.environment!==env.PHIOS_ENVIRONMENT||p.status!==(qaValidation?'BOUNDED_QA_GENERATION_AND_PRIVATE_REVIEW_ONLY':'GENERATION_AND_PRIVATE_RELEASE_ACCEPTED')||
    !p.ownerReleaseApprovalRef||p.ownerReleaseApprovalRef===editorialStandard.approvalRef||
    p.editorialStandardDigest!==await symbolicEditorialStandardDigest()||
    p.sourceRegisterDigest!==await symbolicSourceRegisterDigest()||!p.allowedLocales?.includes(locale)||
    p.includedQuestions!==4||p.reportLanguageMode!=='SINGLE'||
    !Number.isFinite(Date.parse(p.expiresAt))||Date.parse(p.expiresAt)<=now||
    !/^[a-f0-9]{40}$/.test(p.finalHead||'')||
    ![env.PHIOS_DEPLOYED_SHA,env.CF_PAGES_COMMIT_SHA].some(Boolean)||
    [env.PHIOS_DEPLOYED_SHA,env.CF_PAGES_COMMIT_SHA].filter(Boolean).some(h=>h!==p.finalHead))fail('SYMBOLIC_RELEASE_ADMISSION_BINDING');
 if(p.codePathTest===true){
  if(!test||p.publicationAccepted!==false||p.liveQualityAcceptance?.status!=='LOCAL_SYNTHETIC_CODE_PATH_ONLY')fail('SYMBOLIC_TEST_ADMISSION_NOT_PRODUCTION');
 }else if(qaValidation){
  if(env.PHIOS_ENVIRONMENT!=='qa'||commerceEnvironment(env)!=='QA'||env.PHIOS_SYMBOLIC_QA_VALIDATION_ENABLED!=='true'||
     new URL(context.request.url).hostname!==p.qa?.host||personIdentity(context).userId!==p.qa?.ownerAccountId||
     p.publicationAccepted!==false||p.liveQualityAcceptance?.status!=='QA_VALIDATION_PENDING_NOT_COMMERCIAL')fail('SYMBOLIC_QA_VALIDATION_SCOPE_REQUIRED');
 }else if(test||p.publicationAccepted!==true||p.liveQualityAcceptance?.status!=='LIVE_GENERATION_AND_FOLLOWUP_ACCEPTED'||
    !p.liveQualityAcceptance.receiptDigest||!p.liveQualityAcceptance.ownerApprovalRef)fail('SYMBOLIC_LIVE_QUALITY_ACCEPTANCE_REQUIRED');
 if(!p.codePathTest&&!qaValidation){
  const q=p.liveQualityAcceptance;
  if(!q.receiptKey?.startsWith('symbolic-live-quality/')||!/^[a-f0-9]{64}$/.test(q.receiptDigest||'')||
     p.modelProfile?.syntheticProfile||p.followupModelProfile?.syntheticProfile||
     p.modelProfile?.cacheWritesBilled!==true||p.followupModelProfile?.cacheWritesBilled!==true||
     p.followupModelProfile?.modelId!==p.modelProfile?.modelId)fail('SYMBOLIC_LIVE_QUALITY_ACCEPTANCE_REQUIRED');
  const proofObject=await env.PRIVATE_REPORTS.get(q.receiptKey);if(!proofObject)fail('SYMBOLIC_LIVE_QUALITY_ACCEPTANCE_REQUIRED');
  const proofRaw=await proofObject.text();if(proofRaw.length>150000||await sha256Hex(proofRaw)!==q.receiptDigest)fail('SYMBOLIC_LIVE_QUALITY_ACCEPTANCE_REQUIRED');
  const proof=JSON.parse(proofRaw);
  if(proof.status!=='LIVE_GENERATION_AND_FOLLOWUP_ACCEPTED'||proof.ownerApprovalRef!==q.ownerApprovalRef||
     proof.methodCode!==method||proof.productId!==product||proof.modelId!==p.modelProfile.modelId||
     proof.sourceRegisterDigest!==p.sourceRegisterDigest||!proof.acceptedLocales?.includes(locale)||
     proof.editorialStandardDigest!==p.editorialStandardDigest)fail('SYMBOLIC_LIVE_QUALITY_ACCEPTANCE_REQUIRED');
 }
 if(qaValidation){
  if(env.PHIOS_SYMBOLIC_QA_VALIDATION_ENABLED!=='true')fail('SYMBOLIC_QA_VALIDATION_SCOPE_REQUIRED');
  const q=p.qa;
  if(!q||!q.scopeId||!q.approvalRef||q.approvalRef===editorialStandard.approvalRef||q.ownerAccountId!==personIdentity(context).userId||
     !Array.isArray(q.bindings)||q.bindings.length<(checkoutOnly?0:1)||q.bindings.length>4||q.maximumRequests!==(q.prepaymentCases?.length||q.bindings.length)*5||
     !Number.isSafeInteger(q.maximumMicroUSD)||q.maximumMicroUSD>243000||q.maximumMicroUSD<1||
     !q.bodyApprovalIndexKey?.startsWith('symbolic-qa-body-acceptance-index/')||
     !Number.isFinite(Date.parse(q.startsAt))||Date.parse(q.startsAt)>now||!(Date.parse(q.maximumWindowExpiresAt)>now)||
     Date.parse(p.expiresAt)>Date.parse(q.maximumWindowExpiresAt)||Date.parse(q.maximumWindowExpiresAt)-Date.parse(q.startsAt)>86400000||
     new Set(q.bindings.map(c=>c.reportId)).size!==q.bindings.length||
     q.bindings.some(c=>!Number.isSafeInteger(c.maximumMicroUSD)||c.maximumMicroUSD<1||c.maximumMicroUSD>60750||
       !Array.isArray(c.questions)||c.questions.length!==4||new Set(c.questions.map(x=>x.requestId)).size!==4||c.questions.some(x=>!/^[-a-zA-Z0-9_]{16,100}$/.test(x.requestId||'')||!/^[a-f0-9]{64}$/.test(x.questionDigest||'')))||
     q.bindings.reduce((n,c)=>n+c.maximumMicroUSD,0)>q.maximumMicroUSD)fail('SYMBOLIC_QA_VALIDATION_SCOPE_REQUIRED');
 }
 if((p.codePathTest||qaValidation)&&commerceEnvironment(env)!=='QA')fail('SYMBOLIC_QA_COMMERCE_MODE_REQUIRED');
 if(checkoutOnly&&qaValidation){
  const cases=p.qa.prepaymentCases;
  if(!Array.isArray(cases)||cases.length<1||cases.length>4||new Set(cases.map(c=>c.caseId)).size!==cases.length||
     cases.some(c=>!c.caseId||!c.readingId||!['en','zh-Hans'].includes(c.locale)||!products.has(c.productId))||
     p.qa.bindings.some(c=>!cases.some(x=>x.caseId===c.caseId&&x.readingId===c.readingId&&x.productId===c.productId&&x.locale===c.locale)))fail('SYMBOLIC_QA_PREPAYMENT_CASE_REQUIRED');
 }
 const uses=qaValidation&&!p.codePathTest?['QA_PRIVATE_READING','QA_DELIVERED_FOLLOWUP','QA_ACCOUNT_SAVE_REOPEN']:['PAID_PRIVATE_READING','DELIVERED_FOLLOWUP','ACCOUNT_SAVE_REOPEN'];
 if(!p.rights?.reviewId||uses.some(use=>!p.rights.allowedUses?.includes(use))||!p.rights.locales?.includes(locale)||
    p.rights.sourceRegisterDigest!==p.sourceRegisterDigest)fail('SYMBOLIC_COMMERCIAL_SOURCE_RIGHTS_REQUIRED');
 const country=test?'ZZ':context.request.cf?.country;
 if(!country||!(p.rights.regionMode==='GLOBAL'&&p.rights.globalOperatorAttestationRef||
    p.rights.regionMode==='ALLOWLIST'&&p.rights.regions?.includes(country)))fail('SYMBOLIC_REGION_NOT_ADMITTED');
 if(!p.codePathTest&&env.PHIOS_ENVIRONMENT==='production'&&commerceEnvironment(env)!=='LIVE')fail('SYMBOLIC_PRODUCTION_COMMERCE_MODE_REQUIRED');
 if(generation&&!test){
  for(const model of [p.modelProfile,p.followupModelProfile]){
   if(model?.modelId!=='gpt-5.6-luna'||model.pricingVerified!==true||!Number.isFinite(Date.parse(model.pricingVerifiedAt))||Date.parse(model.pricingVerifiedAt)>now||!(Date.parse(model.pricingReviewAfter||model.reviewAfter)>now)||(model.serviceTier||'default')!=='default')fail('SYMBOLIC_CURRENT_PRICING_REQUIRED');
  }
 }
 if(generation&&!test){
  const a=p.modelAvailability,key=env.OPENAI_API_KEY;
  if(!key||!Number.isFinite(Date.parse(a?.verifiedAt))||a?.modelId!==p.modelProfile?.modelId||a.finalHead!==p.finalHead||a.keyFingerprint!==await sha256Hex(key)||
     Date.parse(a.verifiedAt)>now||!(Date.parse(a.expiresAt)>now)||!a.evidenceDigest)fail('SYMBOLIC_MODEL_AVAILABILITY_REQUIRED');
 }
 const releaseIdentityDigest=await sha({methodCode:method,productId:product,environment:p.environment,
  ownerReleaseApprovalRef:p.ownerReleaseApprovalRef,editorialStandardDigest:p.editorialStandardDigest,sourceRegisterDigest:p.sourceRegisterDigest,
  liveQualityAcceptance:p.liveQualityAcceptance,rights:p.rights,codePathTest:p.codePathTest===true,qaValidation,qa:p.qa||null});
 return Object.freeze({...p,qaValidation,releaseIdentityDigest,receiptKey:ref.key,receiptDigest:ref.sha256});
}
export async function assertSymbolicProviderDispatch(context){
 const test=symbolicPaidCodePathFixture(context);
 if(test)return test.fetcher;
 if(context.env.REPORT_PROVIDER_LIVE_ALLOWED!=='true'||context.env.REPORT_ZERO_COST_REPLAY==='true'||
    typeof process!=='undefined'&&process.env.REPORT_ZERO_COST_REPLAY==='true')fail('REPORT_PROVIDER_LIVE_OPT_IN_REQUIRED');
 if(!context.env.OPENAI_API_KEY)fail('OPENAI_API_KEY_NOT_CONFIGURED');
 return globalThis.fetch;
}
export function symbolicCurrentOwnerScope(env){
 const s=scopes.get(env);if(!s||s.closed||s.db!==env.RUNTIME_DB)fail('SYMBOLIC_PAID_OWNER_MISMATCH');return s;
}
export async function assertSymbolicDeliveredGrant(env,{reportId,ownerAccountId,purchaseId,methodCode}){
 const s=symbolicCurrentOwnerScope(env);
 await assertPurchasedSymbolicReportOwner(env,s.binding,{phase:'PRIMARY',requestId:s.primaryRequestId});
 if(s.binding.reportId!==reportId||s.binding.ownerAccountId!==ownerAccountId||s.binding.purchaseId!==purchaseId||s.input.paidContextGrant.methodCode!==methodCode)fail('SYMBOLIC_FOLLOWUP_DELIVERY_BINDING');
 const row=await env.RUNTIME_DB.prepare('SELECT * FROM account_method_report_materials WHERE owner_account_id=? AND report_id=?').bind(ownerAccountId,reportId).first();
 if(!row)fail('SYMBOLIC_FOLLOWUP_DELIVERY_REQUIRED');
 const receipt=JSON.parse(row.verifier_receipt),policy=await loadSymbolicPaidReleaseAdmission(s.context,methodCode,row.locale);
 if(receipt.kind!=='SYMBOLIC_PAID_ONLINE'||(receipt.releaseIdentityDigest?receipt.releaseIdentityDigest!==policy.releaseIdentityDigest:receipt.releasePolicyDigest!==policy.receiptDigest)||
    receipt.status!==(policy.qaValidation?'QA_VALIDATION_PRIVATE_COPY_NOT_CUSTOMER_RELEASE':policy.codePathTest?'LOCAL_CODE_PATH_QA_NOT_CUSTOMER_RELEASE':'PRIVATE_ONLINE_RELEASED')||
    receipt.selection.purchaseId!==purchaseId||receipt.outputDigest!==row.output_digest||receipt.sourceDigest!==row.snapshot_id)fail('SYMBOLIC_FOLLOWUP_DELIVERY_REQUIRED');
 const object=await env.PRIVATE_REPORTS.get(receipt.materialKey);if(!object)fail('SYMBOLIC_FOLLOWUP_DELIVERY_REQUIRED');
 const raw=await object.text();if(await sha256Hex(raw)!==receipt.materialDigest)fail('SYMBOLIC_FOLLOWUP_DELIVERY_REQUIRED');
 if(policy.qaValidation&&!await readSymbolicQaBodyApproval(s.context,policy,receipt))fail('QA_BODY_OWNER_ACCEPTANCE_REQUIRED');
 const material=JSON.parse(raw);await verifyCustomerReportArtifact(material.artifact,{customerId:ownerAccountId,reportArtifactId:reportId});
 if(material.artifact.artifactDigest!==receipt.artifactDigest||material.artifact.contentDigest!==receipt.contentDigest)fail('SYMBOLIC_FOLLOWUP_DELIVERY_REQUIRED');
 return policy;
}

function pendingQa(policy){return policy.validationMode==='BOUNDED_LIVE_QA';}
// Optional, separately approved live-QA mode. It is not a commercial acceptance.
// The existing SQL ProductCostEnvelope remains the monetary owner.
export async function assertSymbolicQaRequest(state,binding,request,policy){
 if(!policy.qaValidation)return;
 const q=policy.qa,g=state.input.paidContextGrant;
 const c=q.bindings.find(c=>c.reportId===binding.reportId);
 if(!c||['ownerAccountId','purchaseId','orderId','productId','reportId','authorityDigest'].some(k=>c[k]!==binding[k])||
    c.readingId!==g.readingId||c.snapshotBindingDigest!==g.snapshotBindingDigest||c.contextDigest!==g.contextReference.digest||c.locale!==g.reportPresentation.reportLocale)fail('SYMBOLIC_QA_CASE_NOT_APPROVED');
 if(request.phase==='FOLLOWUP'){
  const allowed=c.questions.find(q=>q.requestId===request.requestId);
  if(!allowed||request.questionDigest!==allowed.questionDigest)fail('SYMBOLIC_QA_QUESTION_NOT_APPROVED');
 }
 if(request.projectedMaximumUsd===undefined)return;
 if(!Number.isFinite(request.projectedMaximumUsd)||request.projectedMaximumUsd<0)fail('SYMBOLIC_QA_COST_REQUIRED');
 const entries=(await state.db.prepare(`SELECT e.* FROM provider_product_cost_entries e JOIN provider_product_cost_envelopes p ON p.envelope_id=e.envelope_id WHERE p.owner_account_id=? AND p.purchase_id=? AND p.product_id=?`).bind(binding.ownerAccountId,binding.purchaseId,binding.productId).all()).results||[];
 const requestKey=await sha256Hex(JSON.stringify({ownerAccountId:binding.ownerAccountId,purchaseId:binding.purchaseId,productId:binding.productId,reportId:binding.reportId,authorityDigest:binding.authorityDigest,requestId:request.requestId}));
 const prior=entries.find(e=>e.request_id===requestKey),used=entries.reduce((n,e)=>n+(e.state==='METERED'?e.measured_micro_usd:e.reserved_micro_usd),0);
 if(!Number.isSafeInteger(used)||used<0||used+(prior?0:Math.ceil(request.projectedMaximumUsd*1e6))>c.maximumMicroUSD||entries.length+(prior?0:1)>5)fail('SYMBOLIC_QA_CASE_BUDGET_EXCEEDED');
}
export async function readSymbolicQaBodyApproval(context,policy,receipt){
 if(!policy.qaValidation)return true;
 const object=await context.env.PRIVATE_REPORTS.get(policy.qa.bodyApprovalIndexKey);if(!object)return false;
 const raw=await object.text();if(raw.length>150000)fail('SYMBOLIC_QA_BODY_APPROVAL_INTEGRITY');const index=JSON.parse(raw);
 if(index.version!=='SYMBOLIC_QA_BODY_APPROVAL_INDEX_V1'||index.ownerAccountId!==policy.qa.ownerAccountId||index.scopeId!==policy.qa.scopeId||index.finalHead!==policy.finalHead)fail('SYMBOLIC_QA_BODY_APPROVAL_INTEGRITY');
 const ref=index.records?.[receipt.reportId];if(!ref)return false;
 if(!ref.key?.startsWith('symbolic-qa-body-acceptance/')||!/^[a-f0-9]{64}$/.test(ref.sha256||''))fail('SYMBOLIC_QA_BODY_APPROVAL_INTEGRITY');
 const proofObject=await context.env.PRIVATE_REPORTS.get(ref.key);if(!proofObject)fail('SYMBOLIC_QA_BODY_APPROVAL_INTEGRITY');
 const proofRaw=await proofObject.text();if(proofRaw.length>150000||await sha256Hex(proofRaw)!==ref.sha256)fail('SYMBOLIC_QA_BODY_APPROVAL_INTEGRITY');const p=JSON.parse(proofRaw);
 if(p.status!==(policy.codePathTest?'LOCAL_CODE_PATH_BODY_ACCEPTED':'OWNER_QA_BODY_ACCEPTED_FOR_FOUR_QUESTIONS')||
    !p.approvalRef||p.approvalRef===editorialStandard.approvalRef||p.approvalRef===policy.qa.approvalRef||
    p.scopeId!==policy.qa.scopeId||p.ownerAccountId!==policy.qa.ownerAccountId||p.reportId!==receipt.reportId||
    p.orderId!==receipt.selection.orderId||p.purchaseId!==receipt.selection.purchaseId||
    p.contentDigest!==receipt.contentDigest||p.sourceDigest!==receipt.sourceDigest||p.contextDigest!==receipt.reference.digest)fail('SYMBOLIC_QA_BODY_APPROVAL_INTEGRITY');
 return true;
}

// Server-only reconciliation into the EXISTING cost row/lifecycle/question slot.
// A client tuple, timeout or elapsed time never proves zero usage. No retry is dispatched.
export async function reconcileSymbolicFailedFollowup(context,{selection,reference,requestId}){
 const scope=await bindPurchasedSymbolicReportOwner(context,{selection,reference});
 try{
  context=scope.context;const {binding}=scope;
  await assertPurchasedSymbolicReportOwner(context.env,binding,{phase:'FOLLOWUP',requestId});
  const policy=await loadSymbolicPaidReleaseAdmission(context,scope.input.paidContextGrant.methodCode,scope.input.paidContextGrant.reportPresentation.reportLocale);
  let index;try{index=JSON.parse(context.env.PHIOS_SYMBOLIC_FOLLOWUP_RECOVERY_MANIFEST);}catch{fail('SYMBOLIC_RECOVERY_PROOF_REQUIRED');}
  const pin=index?.records?.[binding.reportId+'/'+requestId];
  if(index?.version!=='SYMBOLIC_FOLLOWUP_RECOVERY_MANIFEST_V1'||index.finalHead!==policy.finalHead||!pin?.key?.startsWith('symbolic-followup-reconciliation/')||!/^[a-f0-9]{64}$/.test(pin.sha256||''))fail('SYMBOLIC_RECOVERY_PROOF_REQUIRED');
  const object=await context.env.PRIVATE_REPORTS.get(pin.key);if(!object)fail('SYMBOLIC_RECOVERY_PROOF_REQUIRED');
  const raw=await object.text();if(raw.length>50000||await sha256Hex(raw)!==pin.sha256)fail('SYMBOLIC_RECOVERY_PROOF_INTEGRITY');
  const proof=JSON.parse(raw);
  if(proof.version!=='SYMBOLIC_FAILED_FOLLOWUP_RECONCILIATION_V1'||proof.status!=='VERIFIED_KNOWN_FAILURE_NO_VALID_ANSWER'||
   Object.entries(binding).some(([k,v])=>proof[k]!==v)||proof.requestId!==requestId||proof.finalHead!==policy.finalHead||
   !proof.reviewRef||!proof.evidence?.key?.startsWith('provider-reconciliation-evidence/')||!/^[a-f0-9]{64}$/.test(proof.evidence.sha256||'')||
   !Number.isFinite(Date.parse(proof.verifiedAt))||Date.parse(proof.verifiedAt)>Date.now()||!(Date.parse(proof.expiresAt)>Date.now())||
   !Number.isSafeInteger(proof.measuredMicroUSD)||proof.measuredMicroUSD<0||proof.codePathTest!==policy.codePathTest)fail('SYMBOLIC_RECOVERY_PROOF_BINDING');
  const evidence=await context.env.PRIVATE_REPORTS.get(proof.evidence.key);
  if(!evidence||await sha256Hex(await evidence.text())!==proof.evidence.sha256)fail('SYMBOLIC_RECOVERY_EVIDENCE_REQUIRED');
  const store=await createReportGenerationStore(context.env,{...binding,environment:commerceEnvironment(context.env)});
  return await store.withLock('lifecycle',async()=>{
   await assertPurchasedSymbolicReportOwner(context.env,binding,{phase:'FOLLOWUP',requestId});
   const ledger=await store.get('lifecycle'),entry=ledger?.requests?.[requestId];
   if(!entry||entry.phase!=='FOLLOWUP'||entry.output!==undefined||!['UNKNOWN','RESERVED','RECORDED'].includes(entry.state)||
      Object.entries(binding).filter(([k])=>k!=='purchaseId').some(([k,v])=>ledger[k]!==v)||
      proof.measuredMicroUSD>Math.ceil(entry.reservedUsd*1e6)||proof.expectedReservationMicroUSD!==Math.ceil(entry.reservedUsd*1e6))fail('SYMBOLIC_RECOVERY_LEDGER_MISMATCH');
   const costId=await digest(JSON.stringify({ownerAccountId:binding.ownerAccountId,purchaseId:binding.purchaseId,productId:binding.productId,reportId:binding.reportId,authorityDigest:binding.authorityDigest,requestId}));
   const row=await context.env.RUNTIME_DB.prepare('SELECT x.* FROM provider_product_cost_entries x JOIN provider_product_cost_envelopes a ON a.envelope_id=x.envelope_id WHERE x.request_id=? AND a.owner_account_id=? AND a.purchase_id=? AND a.product_id=?').bind(costId,binding.ownerAccountId,binding.purchaseId,binding.productId).first();
   const contextId=await digest(JSON.stringify({reportId:binding.reportId,authorityDigest:binding.authorityDigest}));
   if(!row||row.context_id!==contextId||row.reserved_micro_usd!==proof.expectedReservationMicroUSD||!['RESERVED','USAGE_UNKNOWN','METERED'].includes(row.state))fail('SYMBOLIC_RECOVERY_COST_MISMATCH');
   const metadata=JSON.parse(row.payload_json);
   if(row.state==='METERED'){if(row.measured_micro_usd!==proof.measuredMicroUSD||metadata.reconciliationDigest!==pin.sha256)fail('SYMBOLIC_RECOVERY_ALREADY_SETTLED_DIFFERENTLY');}
   else{
    const updated=await context.env.RUNTIME_DB.prepare("UPDATE provider_product_cost_entries SET measured_micro_usd=?,state='METERED',cost_basis='VERIFIED_PROVIDER_RECONCILIATION',payload_json=? WHERE request_id=? AND state IN ('RESERVED','USAGE_UNKNOWN')").bind(proof.measuredMicroUSD,JSON.stringify({...metadata,reconciliationDigest:pin.sha256}),costId).run();
    if(updated.meta?.changes!==1)fail('SYMBOLIC_RECOVERY_COST_CHANGED');
   }
   // Crash after cost settlement can safely resume from the same immutable proof.
   if(entry.state==='RECORDED'&&(entry.actualUsd!==proof.measuredMicroUSD/1e6||entry.reconciliationDigest!==pin.sha256))fail('SYMBOLIC_RECOVERY_LEDGER_CHANGED');
   entry.state='RECORDED';entry.actualUsd=proof.measuredMicroUSD/1e6;entry.reconciliationDigest=pin.sha256;
   await store.put('lifecycle',ledger);await failReportQuestion(context.env,{ownerAccountId:binding.ownerAccountId,requestId});
   return {requestId,reconciled:true,answerSlotReleased:true,measuredMicroUSD:proof.measuredMicroUSD,providerCalls:0,automaticRetry:false};
  });
 }finally{scope.close();}
}
