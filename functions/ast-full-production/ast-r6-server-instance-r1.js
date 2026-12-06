import {personIdentity,loadCanonicalPersonSubject} from '../account/canonical-person-store.js';
import {sha256Stable,deepFreeze} from '../interpretation-runtime/mir7-utils.js';
import {digest} from '../account/oidc-auth.js';
import {commerceEnvironment} from '../commerce/commerce-environment.js';
import {assertPaidReportWorkerFence} from '../report-delivery/paid-report-worker-fence.js';
import {createAstR6AuthoringPhaseAdapter} from '../report-delivery/ast-r6-authoring-phase-adapter.js';
import {createAstPaidSixBatchExecutorR6} from './ast-paid-six-batch-executor-r6.js';
import {prepareAstPaidPublicationSourceR6,receiveAstPaidPublisherSourceR6} from './ast-paid-publication-source-r6.js';
import {buildAstThreeCallRequests} from './ast-three-call-manuscript.js';
import {astBatchOutputSchemaR33} from './ast-provider-pure-contract-r6.js';
import {prepareOpenAIStructuredRequest} from '../personal-reading/narrative/narrative-provider.js';
import {reportEconomicsVersion} from '../pws/commercial/commerce-economics-policy.js';
import {assertQaReportPaidJobAdmission} from '../report-delivery/qa-report-purchase-scope-r1.js';

const PRODUCT='COM-REPORT-ASTROLOGY-FULL';
const KEYS=['ownerAccountId','personId','personVersion','inputDigest','authorityDigest'];
const WIRES=Object.freeze([
 'b6bdd9655e2a3b9966ff30a1c62c3951c06512077975ee977a882430b7c68feb',
 '6a2a1db539c870f897bf892b1aa819541418f9c18ef840eb36354b9f26ea4027',
 '1e36d9274a5cb5c4e4d010c118726ccb15be810342f201b11abbcc9864161f26',
 'ad031b2e0334b630d480af96ccc73ae3512eb7664a8415d4e8697721c9d85b7e',
 '9a32a4679e1a1c615160a351fa13d87b5b9b2ea983828f5756ea4b72cdabe83b',
 '70e3c319a375217fd7dd79004c104ddfcf6d165efa37c335312408e599e6d063'
]);
const HASH=/^[a-f0-9]{64}$/;
const fail=code=>{throw Object.assign(Error(code),{code,status:409});};
const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
const requiredReaders=['readFullCi','readExecutionApproval','preflightOriginalNodeLayout','readModelProfile','readFollowupContract','readPublicationInputs','loadOriginalPublisherSource','assertPublicationAdmission'];
const nativeMethods=['compile','render','release','reconcile','verifyDelivered'];

// Server composition only: never accept this configuration from an HTTP body.
// Existing encrypted Person, SQL purchase/job, private object store, phase,
// executor, transport and publication-source owners are called directly.
// Readers below are only the missing C4 CI/Owner/Node capabilities; absence
// remains an explicit installation failure, not a permissive empty callback.
export function createAstR6ServerInstanceR1({publicationVersion,frozenBinding,readers={},nativeOwner={}}={}){
 if(!publicationVersion||!frozenBinding||KEYS.some(k=>frozenBinding[k]===undefined)||!HASH.test(frozenBinding.preparedDigest||'')||typeof frozenBinding.preparedKey!=='string'||!frozenBinding.preparedKey||!HASH.test(frozenBinding.packDigest||''))fail('AST_R6_FROZEN_SERVER_BINDING_REQUIRED');
 const binding=deepFreeze(structuredClone(frozenBinding));
 const successorMode=Object.hasOwn(binding,'identitySuccessorRef');
 if(successorMode&&(typeof binding.identitySuccessorRef!=='string'||!binding.identitySuccessorRef||!HASH.test(binding.identitySuccessorDigest||'')))fail('AST_R6_IDENTITY_SUCCESSOR_PIN_REQUIRED');
 const capabilities=Object.freeze({...readers});
 const owner=Object.freeze({...nativeOwner});
 const serviceContexts=new WeakMap();
 const missingCapabilities=Object.freeze([
  ...requiredReaders.filter(k=>typeof capabilities[k]!=='function').map(k=>'C4.'+k),
  ...(successorMode&&typeof capabilities.readIdentitySuccessor!=='function'?['C4.readIdentitySuccessor']:[]),
  ...nativeMethods.filter(k=>typeof owner[k]!=='function').map(k=>'OriginalPublisher.'+k)
 ]);
 const requireCapability=name=>{if(typeof capabilities[name]!=='function')fail('AST_R6_MISSING_SERVER_CAPABILITY_'+name);return capabilities[name];};
 function serviceJob(context,selection){
  // A genuine Native identity never borrows another context's service grant.
  if(context.data?.symbolicAccountIdentity)return null;
  const saved=serviceContexts.get(context.env?.RUNTIME_DB);if(!saved)return null;
  const grant=assertQaReportPaidJobAdmission(saved.opaqueAdmission,{env:context.env,job:saved.job});
  if([...KEYS,'packDigest','preparedDigest','preparedKey'].some(k=>grant[k]!==binding[k])||grant.publicationVersion!==publicationVersion||!HASH.test(binding.sourceDigest||'')||grant.sourceDigest!==binding.sourceDigest||!HASH.test(binding.publicationPreflightDigest||'')||grant.publicationPreflightDigest!==binding.publicationPreflightDigest||selection&&KEYS.some(k=>selection[k]!==undefined&&selection[k]!==binding[k]))fail('AST_R6_SIGNED_JOB_SOURCE_MISMATCH');
  if(selection?.jobId!==undefined&&['jobId','purchaseId','orderId','reportId'].some(k=>selection[k]!==saved.job[k]))fail('AST_R6_SIGNED_JOB_IDENTITY_MISMATCH');
  return {grant,...saved};
 }
 function readerContext(context){const service=serviceJob(context);return service?{...context,data:{...context.data,qaReportPaidJobAdmission:service.opaqueAdmission,qaReportPaidJob:service.job}}:context;}
 // A successor is read from the original private store, never accepted as a
 // caller's JSON admission. Its locator is returned by the installed C4 owner
 // reader AND pinned in the immutable server binding. This metadata does not
 // grant payment, execution, manuscript or publication authority.
 async function identityPins(context){
  if(!successorMode)return {wireSha256:WIRES,maximumFollowupUsd:.493722,layout:{finalSvgSHA256:'c381e75fba7e1307f565f9e40fb5552c2f17a2085ec52543c08b24eea0f7dba6',geometryProofSHA256:'a993a418e87fad83a8a21e5ede6c844df3a69870aa1f0093c236069f4fec2af0',sourceDataSHA256:'04d2f3718912a38c34d30dd54870e096346e49d1a8ff7aafc0b901bb29eed2c1',subject:{personId:binding.personId,inputDigest:binding.inputDigest,calculationDigest:'72b154ed9a1dc3f61aa44dca180c8b2e06280b54c6de9cd02b440989d139c8d9'}}};
  const locator=await requireCapability('readIdentitySuccessor')(context,binding);
  if(locator?.key!==binding.identitySuccessorRef||locator.canonicalDigest!==binding.identitySuccessorDigest)fail('AST_R6_IDENTITY_SUCCESSOR_LOCATOR_REQUIRED');
  const object=await context.env.PRIVATE_REPORTS?.get(locator.key);
  if(!object)fail('AST_R6_PRIVATE_IDENTITY_SUCCESSOR_REQUIRED');
  const record=await object.json(),layout=record?.layout;
  if(await sha256Stable(record)!==binding.identitySuccessorDigest)fail('AST_R6_IDENTITY_SUCCESSOR_CHANGED');
  if(record.schemaVersion!=='AST_R6_REAL_IDENTITY_SUCCESSOR_V1'||record.state!=='OWNER_ACCEPTED_IDENTITY_BINDING'||!record.approvalRef||record.originalWireManifestSHA256!=='bdb1715daefe7d994844173936b860c7377edae7fde6c185135191025d854e37'||!record.binding||[...KEYS,'packDigest','preparedDigest','preparedKey'].some(k=>record.binding[k]!==binding[k])||!Array.isArray(record.wireSha256)||record.wireSha256.length!==6||record.wireSha256.some(x=>!HASH.test(x))||!(/^[a-f0-9]{40}$/).test(record.finalHead||'')||!Number.isSafeInteger(record.maximumGenerationMicro)||record.maximumGenerationMicro<=0||record.maximumGenerationMicro>3600000)fail('AST_R6_IDENTITY_SUCCESSOR_BINDING_REQUIRED');
  if(!layout?.approvalRef||!HASH.test(layout.ownerRecordSHA256||'')||['finalSvgSHA256','geometryProofSHA256','sourceDataSHA256'].some(k=>!HASH.test(layout[k]||''))||layout.subject?.personId!==binding.personId||layout.subject?.inputDigest!==binding.inputDigest||!HASH.test(layout.subject?.calculationDigest||''))fail('AST_R6_IDENTITY_SUCCESSOR_LAYOUT_REQUIRED');
  return deepFreeze({...record,maximumFollowupUsd:(4000000-record.maximumGenerationMicro)/1e6});
 }
 async function subject(context,selection){
  if(context.env?.REPORT_ACCESS_TIER==='FREE')fail('FREE_REPORT_PROVIDER_FORBIDDEN');
  if(!['local','qa','preview'].includes(context.env?.PHIOS_ENVIRONMENT)||commerceEnvironment(context.env)!=='QA')fail('AST_R6_VALIDATION_ENVIRONMENT_REQUIRED');
  const service=serviceJob(context,selection);
  if((service?service.grant.ownerAccountId:personIdentity(context).userId)!==binding.ownerAccountId||KEYS.some(k=>selection[k]!==undefined&&selection[k]!==binding[k]))fail('AST_R6_FROZEN_OWNER_SUBJECT_MISMATCH');
  const actual=await loadCanonicalPersonSubject(context.env,binding.ownerAccountId,binding.personId);
  if(actual.personVersion!==binding.personVersion||await sha256Stable(actual.canonicalBirthInput)!==binding.inputDigest)fail('AST_R6_CURRENT_SUBJECT_VERSION_MISMATCH');
  return actual;
 }
 async function frozen(context,selection){
  await subject(context,selection);
  const object=await context.env.PRIVATE_REPORTS?.get(binding.preparedKey);
  if(!object)fail('AST_R6_ORIGINAL_FROZEN_SNAPSHOT_REQUIRED');
  const prepared=await object.json();
  if(await sha256Stable(prepared)!==binding.preparedDigest||prepared.reportLocale!=='bilingual'||KEYS.some(k=>(k==='authorityDigest'?prepared.authorityDigest:prepared.subjectBinding?.[k])!==binding[k])||KEYS.filter(k=>k!=='authorityDigest').some(k=>prepared.authoringPack?.subjectBinding?.[k]!==binding[k])||await sha256Stable(prepared.authoringPack)!==binding.packDigest)fail('AST_R6_FROZEN_SNAPSHOT_INTEGRITY_MISMATCH');
  const requests=['zh-Hans','en'].flatMap(locale=>buildAstThreeCallRequests(prepared.authoringPack,{locale}));
  if(requests.length!==6)fail('AST_R6_SIX_ORIGINAL_WIRES_REQUIRED');
  const pins=await identityPins(context);let maximumMicro=0;
  for(let i=0;i<requests.length;i++){
   const r=requests[i],raw=JSON.stringify(prepareOpenAIStructuredRequest({model:'gpt-5.6-sol',systemPrompt:r.instructions,userPayload:r,schema:astBatchOutputSchemaR33({request:r,locale:r.locale}),schemaName:'ast_current_'+(r.locale==='zh-Hans'?'zh':'en')+'_'+(i+1),maxOutputTokens:6000}));
   if(await digest(raw)!==pins.wireSha256[i])fail('AST_R6_FROZEN_WIRE_MISMATCH');
   if(successorMode){const bound=new TextEncoder().encode(raw).length+4096,long=bound>272000;maximumMicro+=Math.ceil(bound*(long?12.5:6.25)+6000*(long?45:30));}
  }
  if(successorMode&&maximumMicro!==pins.maximumGenerationMicro)fail('AST_R6_IDENTITY_SUCCESSOR_COST_MISMATCH');
  return prepared;
 }
 async function paid(context,job,{worker=true}={}){
  await subject(context,job);
  if(worker){const f=await assertPaidReportWorkerFence(context.env);if(f?.jobId!==job.jobId||f.ownerAccountId!==binding.ownerAccountId)fail('AST_R6_PAID_WORKER_REQUIRED');}
  const row=await context.env.RUNTIME_DB.prepare('SELECT * FROM paid_report_jobs WHERE job_id=? AND owner_account_id=?').bind(job.jobId,binding.ownerAccountId).first();
  const actual=row?JSON.parse(row.record_json):null;
  if(!actual||[...KEYS,'jobId','purchaseId','orderId','reportId','productId','methodCode','authoringPhase'].some(k=>actual[k]!==job[k])||row.product_id!==PRODUCT||row.method_code!=='AST'||row.person_id!==job.personId||row.report_id!==job.reportId||row.purchase_id!==job.purchaseId||row.order_id!==job.orderId||row.environment!==commerceEnvironment(context.env)||job.productId!==PRODUCT||job.methodCode!=='AST'||job.authoringPhase!=='AST_R6_PHASED_AUTHORING_ONCE')fail('AST_R6_ACTUAL_PAID_JOB_REQUIRED');
  const purchase=await context.env.RUNTIME_DB.prepare("SELECT p.purchase_id FROM commerce_purchases p JOIN commerce_checkout_attempts o ON o.checkout_attempt_id=p.checkout_attempt_id JOIN digital_entitlements e ON e.purchase_id=p.purchase_id WHERE p.purchase_id=? AND p.customer_id=? AND p.product_id=? AND p.purchase_state='purchased' AND o.checkout_attempt_id=? AND o.customer_id=p.customer_id AND o.product_id=p.product_id AND o.environment=? AND o.order_state='FULFILLED' AND o.review_required=0 AND e.customer_id=p.customer_id AND e.product_id=p.product_id AND e.entitlement_status='active' AND (e.expires_at IS NULL OR e.expires_at>?)").bind(job.purchaseId,binding.ownerAccountId,PRODUCT,job.orderId,commerceEnvironment(context.env),new Date().toISOString()).first();
  if(!purchase)fail('AST_R6_VERIFIED_PAID_ENTITLEMENT_REQUIRED');
 }
 async function authoringAdmission(context,selection,prepared){
  context=readerContext(context);
  if(missingCapabilities.length)fail('AST_R6_SERVER_INSTALLATION_INCOMPLETE:'+missingCapabilities.join(','));
  await subject(context,selection);
  const snapshot=await frozen(context,selection);
  const pins=await identityPins(context);
  if(prepared&&await sha256Stable(prepared)!==binding.preparedDigest)fail('AST_R6_FROZEN_SNAPSHOT_INTEGRITY_MISMATCH');
  const ci=await requireCapability('readFullCi')(context,binding);
  if(!/^[a-f0-9]{40}$/.test(ci?.finalHead||'')||!HASH.test(ci?.fullCiReceiptDigest||'')||!ci.evidenceRef||!Array.isArray(ci.checks)||ci.checks.length!==4||new Set(ci.checks.map(x=>x.name)).size!==4||ci.checks.some(x=>x.headSha!==ci.finalHead||x.conclusion!=='success')||!same(ci.wireSha256,pins.wireSha256)||successorMode&&ci.finalHead!==pins.finalHead)fail('AST_R6_SAME_HEAD_FULL_CI_REQUIRED');
  const service=serviceJob(context,selection);if(service&&(service.grant.finalHead!==ci.finalHead||service.grant.fullCiReceiptDigest!==ci.fullCiReceiptDigest||!same(service.grant.wireSha256,pins.wireSha256)))fail('AST_R6_SIGNED_JOB_CI_MISMATCH');
  const approval=await requireCapability('readExecutionApproval')(context,{binding,ci});
  if(approval?.scope!=='AST_R6_ONE_SHOT_SIX_BATCHES'||!approval.approvalRef||KEYS.some(k=>approval[k]!==binding[k])||approval.finalHead!==ci.finalHead||approval.fullCiReceiptDigest!==ci.fullCiReceiptDigest||!same(approval.wireSha256,pins.wireSha256)||approval.maximumCalls!==6||approval.automaticRetry!==false||approval.automaticRepair!==false||approval.productCapUsd!==4||approval.generationCeilingUsd!==3.6||approval.followupReserveUsd!==.4||approval.economicsVersion!==reportEconomicsVersion(PRODUCT)||!Number.isFinite(approval.expiresAt)||approval.expiresAt<=Date.now()||successorMode&&(approval.identitySuccessorRef!==binding.identitySuccessorRef||approval.identitySuccessorDigest!==binding.identitySuccessorDigest||approval.maximumGenerationMicro!==pins.maximumGenerationMicro))fail('AST_R6_ORIGINAL_ONE_TIME_EXECUTION_APPROVAL_REQUIRED');
  const model=await requireCapability('readModelProfile')(context,binding);
  if(model?.modelId!=='gpt-5.6-sol'||model.pricingVerified!==true||model.accountAvailabilityEvidence!=='METADATA_ACCESS_200'||!model.source||!Number.isFinite(Date.parse(model.verifiedAt))||Date.parse(model.verifiedAt)>Date.now()||!Number.isFinite(Date.parse(model.reviewAfter))||Date.parse(model.reviewAfter)<=Date.now()||model.cacheWriteTTL!=='30m'||model.cacheWritesBilled!==true)fail('AST_R6_CURRENT_MODEL_PROFILE_REQUIRED');
  for(const [key,rates] of [['standardContextPricing',[5,.5,30,6.25,12.5]],['longContextPricing',[10,1,45,12.5,25]]])if(['input','cachedInput','output','cacheWriteInputPricePerMillion','cacheWrite12hInputPricePerMillion'].some((k,i)=>model[key]?.[k]!==rates[i]))fail('AST_R6_CURRENT_MODEL_TARIFF_REQUIRED');
  const questions=await requireCapability('readFollowupContract')(context,{binding,ci,approval});
  if(!questions?.contractRef||questions.productId!==PRODUCT||questions.economicsVersion!==approval.economicsVersion||questions.questionCount!==4||questions.bilingual!==true||questions.exactWiresRequiredAfterBody!==true||!Number.isFinite(questions.maximumTotalUsd)||questions.maximumTotalUsd<0||questions.maximumTotalUsd>pins.maximumFollowupUsd||questions.automaticRetry!==false||!questions.modelId||!HASH.test(questions.pricingProfileDigest||'')||!Number.isSafeInteger(questions.inputTokenCeiling)||questions.inputTokenCeiling<=0||!Number.isSafeInteger(questions.outputTokenCeiling)||questions.outputTokenCeiling<=0)fail('AST_R6_FOUR_QUESTION_COST_CONTRACT_REQUIRED');
  // The original Node resolver must evaluate the real layout record against
  // actual diagram data before any charge. No Node/fs import in this Worker.
  const layout=await requireCapability('preflightOriginalNodeLayout')(context,{prepared:snapshot,binding,ci});
  if(!layout?.approvalRef||['finalSvgSHA256','geometryProofSHA256','sourceDataSHA256'].some(k=>layout[k]!==pins.layout[k])||layout.subject?.personId!==binding.personId||layout.subject?.inputDigest!==binding.inputDigest||layout.subject?.calculationDigest!==pins.layout.subject.calculationDigest||successorMode&&(layout.ownerRecordSHA256!==pins.layout.ownerRecordSHA256||layout.approvalRef!==pins.layout.approvalRef))fail('AST_R6_ORIGINAL_NODE_D12_PREFLIGHT_REQUIRED');
  return {ci,approval,snapshot,model,pins};
 }
 async function authorizePhase({env,selection,prepared}){
  // Retain the actual verified account context, not a synthesized identity.
  // The original Worker fence clones env; the DB binding survives that clone.
  const verified=contexts.get(env.RUNTIME_DB);if(!verified)fail('AST_R6_SERVER_CONTEXT_NOT_BOUND');
  const context={...verified,env};
  const {ci,approval,pins}=await authoringAdmission(context,selection,prepared);
  return {scope:'AST_R6_PHASED_AUTHORING_ONCE',...Object.fromEntries(KEYS.map(k=>[k,binding[k]])),economicsVersion:reportEconomicsVersion(PRODUCT),finalHead:ci.finalHead,fullCiReceiptDigest:ci.fullCiReceiptDigest,wireSha256:[...pins.wireSha256],expiresAt:approval.expiresAt};
 }
 const contexts=new WeakMap();
 const executor=createAstPaidSixBatchExecutorR6({admitServerValidation:async(context,job,prepared)=>{
  await paid(context,job);const {ci,model,pins}=await authoringAdmission(context,job,prepared);
  return {scope:'AST_R6_ONE_SHOT_SIX_BATCHES',economicsVersion:reportEconomicsVersion(PRODUCT),jobId:job.jobId,ownerAccountId:binding.ownerAccountId,personId:binding.personId,authorityDigest:binding.authorityDigest,packDigest:binding.packDigest,finalHead:ci.finalHead,fullCiReceiptDigest:ci.fullCiReceiptDigest,wireSha256:[...pins.wireSha256],modelProfile:model};
 }});
 const native=Object.fromEntries(nativeMethods.map(k=>[k,async(context,...args)=>{if(typeof owner[k]!=='function')fail('AST_R6_MISSING_ORIGINAL_PUBLISHER_'+k);return owner[k](readerContext(context),...args);} ]));
 async function loadFullSource(context,job,checkpoint){
  await paid(context,job,{worker:job.state!=='DELIVERED'});
  const prepared=await frozen(context,job);
  if(await sha256Stable(checkpoint.prepared)!==binding.preparedDigest)fail('AST_R6_CHECKPOINT_FROZEN_SOURCE_MISMATCH');
  context=readerContext(context);
  const publicationInputs=await requireCapability('readPublicationInputs')(context,{job,binding});
  const draft=await prepareAstPaidPublicationSourceR6({job,prepared,execution:checkpoint.execution,publicationVersion,publicationInputs});
  return receiveAstPaidPublisherSourceR6({draft,job,loadOwnerSource:args=>requireCapability('loadOriginalPublisherSource')(context,args)});
 }
 const phase=createAstR6AuthoringPhaseAdapter({publicationVersion,authorizePhase,executor,nativeOwner:native,loadFullSource,
  resolveServiceContext:async(context,selection)=>{const service=serviceJob(context,selection);return service?{ownerAccountId:service.grant.ownerAccountId}:null;},
  loadFrozenPrepared:async(context,job)=>frozen(context,job),
  assertPublicationAdmission:async(context,job,args)=>requireCapability('assertPublicationAdmission')(readerContext(context),job,args)
 });
 // Preserve the original WeakSet-branded adapter object. A spread/wrapper
 // would silently break the original readiness/core brand check.
 function bindContext(context){
  if(personIdentity(context).userId!==binding.ownerAccountId)fail('AST_R6_FROZEN_OWNER_SUBJECT_MISMATCH');
  if(!context.env?.RUNTIME_DB?.prepare)fail('AST_R6_RUNTIME_DATABASE_REQUIRED');
  contexts.set(context.env.RUNTIME_DB,context);return phase;
 }
 return Object.freeze({
  methodCode:'AST',publicationVersion,missingCapabilities,
  capabilitiesBound:missingCapabilities.length===0,
  adapterForContext:bindContext,
  // Selection is a non-authorizing reference used before SQL job insertion.
  // Every adapter operation retains its original Native/service/SQL guards.
  adapterForPurchaseSelection(){return phase;},
  async adapterForVerifiedPaidJob(context,opaqueAdmission,job){
   const grant=assertQaReportPaidJobAdmission(opaqueAdmission,{env:context.env,job});
   if(context.data?.symbolicAccountIdentity||grant.phase!=='SIGNED_PAID_JOB_ADMISSION'||job.methodCode!=='AST'||job.productId!==PRODUCT)fail('AST_R6_SIGNED_JOB_CONTEXT_REQUIRED');
   const database=context.env.RUNTIME_DB,prior=serviceContexts.get(database),priorContext=contexts.get(database);
   serviceContexts.set(database,{opaqueAdmission,job:deepFreeze(structuredClone(job))});contexts.set(database,context);
   try{await paid(context,job,{worker:false});await authoringAdmission(context,job,null);return phase;}
   catch(error){if(prior)serviceContexts.set(database,prior);else serviceContexts.delete(database);if(priorContext)contexts.set(database,priorContext);else contexts.delete(database);throw error;}
  },
  async inspectFrozenSource(context,selection=binding){return deepFreeze(structuredClone(await frozen(context,selection)));},
  async inspectPaidJob(context,job){await paid(context,job);return {status:'VERIFIED_SQL_BINDING_ONLY_NOT_EXECUTION_APPROVAL',providerCalls:0};},
  async preflight(context,selection=binding){bindContext(context);if(missingCapabilities.length)fail('AST_R6_SERVER_INSTALLATION_INCOMPLETE:'+missingCapabilities.join(','));const {pins}=await authoringAdmission(context,selection,null);return {status:'AUTHORING_PREFLIGHT_ONLY_NOT_PAID_JOB_OR_PUBLICATION_ACCEPTANCE',providerCalls:0,wireSha256:[...pins.wireSha256]};}
 });
}
