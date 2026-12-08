import {deepFreeze,sha256Stable} from '../interpretation-runtime/mir7-utils.js';
import {buildAstThreeCallRequests} from './ast-three-call-manuscript.js';
import {astBatchOutputSchemaR33,validateAstLanguageAssemblyR33} from './ast-provider-pure-contract-r6.js';
import {prepareOpenAIStructuredRequest,invokeOpenAIStructured} from '../personal-reading/narrative/narrative-provider.js';
import {createServerPaidReportContext} from '../personal-reading/paid-report-context.js';
import {createReportGenerationStore} from '../personal-reading/report-generation-store.js';
import {assertPaidReportWorkerFence} from '../report-delivery/paid-report-worker-fence.js';
import {reportEconomics,reportEconomicsVersion,reportGenerationCeiling,reportFollowupReserve} from '../pws/commercial/commerce-economics-policy.js';
import {commerceEnvironment} from '../commerce/commerce-environment.js';
const PRODUCT='COM-REPORT-ASTROLOGY-FULL',MODEL='gpt-5.6-sol',SCOPE='AST_R6_ONE_SHOT_SIX_BATCHES';
const fail=code=>{throw Object.assign(Error(code),{code,status:409});};
function currentModel(m){
 const now=Date.now();
 if(m?.modelId!==MODEL||m.pricingVerified!==true||m.accountAvailabilityEvidence!=='METADATA_ACCESS_200'||!m.source||!Number.isFinite(Date.parse(m.verifiedAt))||Date.parse(m.verifiedAt)>now||!Number.isFinite(Date.parse(m.reviewAfter))||Date.parse(m.reviewAfter)<=now)fail('AST_R6_CURRENT_MODEL_REQUIRED');
 if(m.contextTokens!==1050000||m.maxOutputTokens!==128000||m.longContextInputThresholdTokens!==272000||m.cacheWritesBilled!==true||m.cacheWriteTTL!=='30m')fail('AST_R6_CAPACITY_CACHE_POLICY_REQUIRED');
 for(const [k,r]of [['standardContextPricing',[5,.5,30,6.25,12.5]],['longContextPricing',[10,1,45,12.5,25]]])if(!m[k]||['input','cachedInput','output','cacheWriteInputPricePerMillion','cacheWrite12hInputPricePerMillion'].some((f,i)=>m[k][f]!==r[i]))fail('AST_R6_VERIFIED_TARIFF_REQUIRED');
 return {...m,inputPricePerMillion:5,cachedInputPricePerMillion:.5,outputPricePerMillion:30,cacheWriteInputPricePerMillion:6.25,cacheWrite12hInputPricePerMillion:12.5};
}
async function requireWorker(context,job){
 const f=await assertPaidReportWorkerFence(context.env);if(!f||f.jobId!==job.jobId||f.ownerAccountId!==job.ownerAccountId)fail('AST_R6_PAID_WORKER_REQUIRED');
 const row=await context.env.RUNTIME_DB.prepare('SELECT * FROM paid_report_jobs WHERE job_id=? AND owner_account_id=?').bind(job.jobId,job.ownerAccountId).first();
 if(!row||row.method_code!=='AST'||row.product_id!==PRODUCT||row.purchase_id!==job.purchaseId||row.order_id!==job.orderId||row.person_id!==job.personId||row.report_id!==job.reportId||row.environment!==commerceEnvironment(context.env)||row.state==='DELIVERED')fail('AST_R6_PAID_JOB_BINDING_REQUIRED');
 const frozen=JSON.parse(row.record_json);for(const k of ['authorityDigest','inputDigest','personVersion'])if(frozen[k]!==job[k])fail('AST_R6_JOB_SOURCE_MISMATCH');
 if(job.productId!==PRODUCT||job.methodCode!=='AST'||job.presentation?.reportLocale!=='bilingual'||!job.reportId)fail('AST_R6_PRODUCT_PRESENTATION_REQUIRED');
}
function parseOutput(body){
 const text=body?.output_text||body?.output?.filter(x=>x.type==='message').flatMap(x=>x.content||[]).filter(x=>x.type==='output_text').map(x=>x.text).join('');
 if(typeof text!=='string')fail('AST_R6_OUTPUT_REQUIRED');return JSON.parse(text);
}
function validateBatch(output,b){
 if(output?.customerRef!==b.personId||output.locale!==b.locale||output.authoringPackDigest!==b.request.sourceBinding.authoringPackDigest||JSON.stringify(output.sectionManuscripts?.map(s=>s.sectionId))!==JSON.stringify(b.request.sectionOwnership))fail('AST_R6_OUTPUT_SOURCE_SCOPE_MISMATCH');
}
// Constructor dependencies are server-owner capabilities, never HTTP/body fields.
// admitServerValidation must verify final CI/Owner scope/source admission and
// return the exact immutable wire allowlist and current original pricing profile.
export function createAstPaidSixBatchExecutorR6({admitServerValidation,fetcher=globalThis.fetch}={}){
 if(typeof admitServerValidation!=='function')fail('AST_R6_SERVER_ADMISSION_OWNER_REQUIRED');
 const issued=new WeakMap();
 async function issue(context,job,prepared){
  await requireWorker(context,job);
  const sb=prepared?.subjectBinding;if(prepared?.reportLocale!=='bilingual'||prepared.authorityDigest!==job.authorityDigest||sb?.ownerAccountId!==job.ownerAccountId||sb.personId!==job.personId||sb.personVersion!==job.personVersion||sb.inputDigest!==job.inputDigest)fail('AST_R6_CURRENT_SUBJECT_REQUIRED');
  const grant=await admitServerValidation(context,job,prepared);
  const version=reportEconomicsVersion(PRODUCT),policy=reportEconomics(PRODUCT);
  if(grant?.scope!==SCOPE||grant.economicsVersion!==version||grant.jobId!==job.jobId||grant.ownerAccountId!==job.ownerAccountId||grant.personId!==job.personId||grant.authorityDigest!==job.authorityDigest||grant.packDigest!==await sha256Stable(prepared.authoringPack)||typeof grant.finalHead!=='string'||!/^[a-f0-9]{40}$/.test(grant.finalHead)||typeof grant.fullCiReceiptDigest!=='string'||!/^[a-f0-9]{64}$/.test(grant.fullCiReceiptDigest))fail('AST_R6_SERVER_SCOPE_REQUIRED');
  if(policy.providerCapUsd!==4||reportGenerationCeiling(PRODUCT)!==3.6||reportFollowupReserve(PRODUCT)!==.4)fail('AST_R6_ECONOMICS_REQUIRED');
  const model=currentModel(grant.modelProfile),requests=['zh-Hans','en'].flatMap(locale=>buildAstThreeCallRequests(prepared.authoringPack,{locale}));
  if(!Array.isArray(grant.wireSha256)||grant.wireSha256.length!==6)fail('AST_R6_SIX_WIRE_ALLOWLIST_REQUIRED');
  const batches=[];
  for(let i=0;i<requests.length;i++){
   const r=requests[i],schema=astBatchOutputSchemaR33({request:r,locale:r.locale}),schemaName='ast_current_'+(r.locale==='zh-Hans'?'zh':'en')+'_'+(i+1);
   const parts={model:MODEL,systemPrompt:r.instructions,userPayload:r,schema,schemaName,maxOutputTokens:6000},raw=JSON.stringify(prepareOpenAIStructuredRequest(parts)),wireSha256=await sha256Stable(JSON.parse(raw));
   // sha256Stable is canonical identity; raw wire digest below preserves exact bytes.
   const rawDigest=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(raw)))).map(x=>x.toString(16).padStart(2,'0')).join('');
   if(rawDigest!==grant.wireSha256[i])fail('AST_R6_FROZEN_WIRE_MISMATCH');
   const inputBound=new TextEncoder().encode(raw).length+4096;if(inputBound+6000>model.contextTokens)fail('AST_R6_CONTEXT_LIMIT');
   const rates=inputBound>model.longContextInputThresholdTokens?model.longContextPricing:model.standardContextPricing;
   const maximumMicro=Math.ceil(inputBound*rates.cacheWriteInputPricePerMillion+6000*rates.output);
   const requestId='AST-R6:'+await sha256Stable({jobId:job.jobId,reportId:job.reportId,authorityDigest:job.authorityDigest,economicsVersion:version,index:i,rawDigest});
   batches.push({parts,request:r,personId:job.personId,locale:r.locale,raw,rawDigest,wireSha256,inputBound,maximumMicro,requestId});
  }
  const maximumMicro=batches.reduce((s,b)=>s+b.maximumMicro,0);if(batches.length!==6||maximumMicro>3600000)fail('AST_R6_SIX_BATCH_BUDGET_EXCEEDED');
  const binding={environment:commerceEnvironment(context.env),ownerAccountId:job.ownerAccountId,purchaseId:job.purchaseId,orderId:job.orderId,reportId:job.reportId,productId:PRODUCT,authorityDigest:job.authorityDigest,economicsVersion:version};
  const plan=deepFreeze({version:'AST_PAID_SIX_BATCH_EXECUTOR_R6_1',methodCode:'AST',economicsVersion:version,model:MODEL,batches:batches.map(b=>({requestId:b.requestId,wireSha256:b.rawDigest,inputTokenUpperBound:b.inputBound,maxOutputTokens:6000,maximumUsd:b.maximumMicro/1e6})),maximumUsd:maximumMicro/1e6,automaticRetry:false,automaticRepair:false});
  issued.set(plan,{job:structuredClone(job),prepared:structuredClone(prepared),grantDigest:await sha256Stable(grant),batches,model:deepFreeze(structuredClone(model)),binding,used:false});return plan;
 }
 async function execute(context,job,plan){
  const proof=issued.get(plan);if(!proof||proof.used)fail('AST_R6_OPAQUE_UNUSED_PLAN_REQUIRED');
  if(await sha256Stable(job)!==await sha256Stable(proof.job))fail('AST_R6_PLAN_JOB_MISMATCH');
  await requireWorker(context,job);currentModel(proof.model);
  if(await sha256Stable(await admitServerValidation(context,job,proof.prepared))!==proof.grantDigest||reportEconomicsVersion(PRODUCT)!==plan.economicsVersion)fail('AST_R6_ADMISSION_CHANGED');
  if(fetcher!==globalThis.fetch&&context.env.PHIOS_ENVIRONMENT!=='local')fail('AST_R6_CUSTOM_TRANSPORT_LOCAL_ONLY');
  if(context.env.REPORT_ACCESS_TIER==='FREE')fail('FREE_REPORT_PROVIDER_FORBIDDEN');
  if(context.env.REPORT_PROVIDER_LIVE_ALLOWED!=='true'||context.env.REPORT_ZERO_COST_REPLAY==='true'||(typeof process!=='undefined'&&process.env.REPORT_ZERO_COST_REPLAY==='true')||!context.env.OPENAI_API_KEY)fail('AST_R6_LIVE_TRANSPORT_NOT_ADMITTED');
  proof.used=true;
  const state=await createReportGenerationStore(context.env,proof.binding);
  await state.withLock(SCOPE,async()=>{if(!await state.putIfAbsent(SCOPE,{state:'STARTED_NO_RESUME',jobId:job.jobId,economicsVersion:plan.economicsVersion,wireSha256:plan.batches.map(b=>b.wireSha256)}))fail('AST_R6_ONE_SHOT_ALREADY_CLAIMED');});
  const outputs=[];
  try{
   for(const b of proof.batches){
    await requireWorker(context,job);currentModel(proof.model);
    if(await sha256Stable(await admitServerValidation(context,job,proof.prepared))!==proof.grantDigest)fail('AST_R6_ADMISSION_CHANGED');
    const request={requestId:b.requestId,phase:'PRIMARY',projectedMaximumUsd:b.maximumMicro/1e6};
    const paid=await createServerPaidReportContext({env:context.env,binding:proof.binding,request,model:proof.model,validateProviderOutput:body=>{validateBatch(parseOutput(body),b);if(body.usage?.input_tokens>b.inputBound||body.usage?.output_tokens>6000)fail('AST_R6_ACTUAL_USAGE_SCOPE_EXCEEDED');}});
    let dispatched=false;
    const single=async(url,options)=>{if(dispatched||url!=='https://api.openai.com/v1/responses'||options?.method!=='POST'||options.body!==b.raw)fail('AST_R6_SINGLE_EXACT_DISPATCH_REQUIRED');dispatched=true;return fetcher(url,options);};
    const result=await invokeOpenAIStructured({...b.parts,env:{...context.env,OPENAI_NARRATIVE_MODEL:MODEL,REPORT_PAID_GENERATION_CONTEXT:paid.transport},fetcher:single});
    outputs.push(result.output);
   }
   const manuscripts=Object.fromEntries(['zh-Hans','en'].map((locale,i)=>[locale,validateAstLanguageAssemblyR33({...proof.prepared.authoringPack,locale},outputs.slice(i*3,i*3+3))]));
   await state.withLock(SCOPE,()=>state.put(SCOPE,{state:'BODY_GENERATED_AWAITING_PUBLISHER',jobId:job.jobId,economicsVersion:plan.economicsVersion,providerCalls:6}));
   return {manuscripts,paidReportBinding:proof.binding,providerCalls:6,maximumUsd:plan.maximumUsd,publicationAccepted:false,customerDeliveryAccepted:false};
  }catch(error){
   try{await state.withLock(SCOPE,()=>state.put(SCOPE,{state:'STOPPED_NO_RETRY',jobId:job.jobId,economicsVersion:plan.economicsVersion}));}catch{}throw error;
  }
 }
 return Object.freeze({issue,execute});
}
