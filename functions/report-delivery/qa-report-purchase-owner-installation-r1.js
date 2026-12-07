import {registerIsolatedPaidReportFollowupDatabase} from '../_lib/isolated-paid-report-followup-scope-r1.js';
import {registerIsolatedPaidReportExecutionDatabase} from '../_lib/isolated-paid-report-execution-scope-r1.js';
import {createQaReportPurchaseOwner,installQaReportPurchaseOwner,hasQaReportPurchaseOwner} from './qa-report-purchase-scope-r1.js';
import {sha256Stable} from '../interpretation-runtime/mir7-utils.js';
import {authenticate,requireSameOrigin} from '../account/oidc-auth.js';
import {isolatedCustomerScope} from '../_lib/isolated-customer-scope-r1.js';
const ORIGIN='https://qa.phios-github.pages.dev';
const DB='c2c6e313-9bc8-4fd4-89b1-36f3d764dad8';
const HASH=/^[a-f0-9]{64}$/;
const MAX_PDF=36*1024*1024;
const cache=new WeakMap();
const fail=code=>{throw Object.assign(Error(code),{code,status:503});};
const sha=async value=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',value)),b=>b.toString(16).padStart(2,'0')).join('');
function privateKey(key,prefix){
 if(typeof key!=='string'||!key.startsWith(prefix)||key.includes('..')||key.includes('\\')||key.includes('?')||key.includes('#'))fail('QA_REPORT_INSTALLATION_PRIVATE_KEY_REQUIRED');
 return key;
}
async function rawObject(env,key,max){
 const object=await env.PRIVATE_REPORTS.get(key);
 if(!object||!Number.isSafeInteger(object.size)||object.size<1||object.size>max)fail('QA_REPORT_INSTALLATION_PRIVATE_OBJECT_REQUIRED');
 const value=await object.arrayBuffer();
 if(value.byteLength!==object.size||value.byteLength>max)fail('QA_REPORT_INSTALLATION_PRIVATE_SIZE_MISMATCH');
 return value;
}
async function receipt(env,reference){
 if(!reference||Object.keys(reference).sort().join(',')!=='digest,key'||!HASH.test(reference.digest||''))fail('QA_REPORT_INSTALLATION_RECEIPT_REQUIRED');
 const key=privateKey(reference.key,'qa/');
 const value=JSON.parse(new TextDecoder().decode(await rawObject(env,key,2*1024*1024)));
 const {receiptDigest,...body}=value;
 if(receiptDigest!==reference.digest||await sha256Stable(body)!==reference.digest)fail('QA_REPORT_INSTALLATION_RECEIPT_CHANGED');
 return value;
}
async function sourceObject(env,key,expected,root){
 privateKey(key,root);
 if(!HASH.test(expected||''))fail('QA_REPORT_INSTALLATION_SOURCE_DIGEST_REQUIRED');
 const value=JSON.parse(new TextDecoder().decode(await rawObject(env,key,8*1024*1024)));
 if(await sha256Stable(value)!==expected)fail('QA_REPORT_INSTALLATION_SOURCE_CHANGED');
 return value;
}
// The original private Renderer protocol; no public URL, model call, codec stub
// or application-supplied receipt is accepted. Streaming avoids a second PDF Blob.
export function originalQaReportPdfFinalizer(service){
 if(typeof service?.fetch!=='function')fail('QA_REPORT_INSTALLATION_RENDERER_REQUIRED');
 return async function finalize({bytes,binding,bindingDigest,inputSHA256,version}){
  if(!(bytes instanceof Uint8Array)||bytes.length<1000||bytes.length>MAX_PDF)fail('QA_REPORT_FINALIZER_INPUT_INVALID');
  const boundary='phios-'+crypto.randomUUID();
  const metadata=JSON.stringify({version,binding,bindingDigest,inputSHA256});
  const encoder=new TextEncoder();
  const chunks=[encoder.encode('--'+boundary+'\r\nContent-Disposition: form-data; name="metadata"; filename="metadata.json"\r\nContent-Type: application/json\r\n\r\n'+metadata+'\r\n--'+boundary+'\r\nContent-Disposition: form-data; name="pdf"; filename="source.pdf"\r\nContent-Type: application/pdf\r\n\r\n'),bytes,encoder.encode('\r\n--'+boundary+'--\r\n')];
  let index=0;
  const body=new ReadableStream({pull(controller){if(index===chunks.length)controller.close();else controller.enqueue(chunks[index++]);}});
  const response=await service.fetch(new Request('https://report-pdf-finalizer.internal/finalize',{method:'POST',headers:{'content-type':'multipart/form-data; boundary='+boundary},body,duplex:'half'}));
  if(!response?.ok||!response.headers.get('content-type')?.startsWith('multipart/form-data')||!response.body)fail('QA_REPORT_FINALIZER_SERVICE_REJECTED');
  let received=0;
  const bounded=response.body.pipeThrough(new TransformStream({transform(chunk,controller){received+=chunk.byteLength;if(received>MAX_PDF+100000)fail('QA_REPORT_FINALIZER_RESPONSE_TOO_LARGE');controller.enqueue(chunk);}}));
  const form=await new Response(bounded,{headers:{'content-type':response.headers.get('content-type')}}).formData();
  if([...form.keys()].sort().join(',')!=='pdf,receipt')fail('QA_REPORT_FINALIZER_TRANSFER_INVALID');
  const pdf=form.get('pdf'),proof=form.get('receipt');
  if(!pdf||typeof pdf==='string'||pdf.type!=='application/pdf'||pdf.size<1000||pdf.size>MAX_PDF||!proof||typeof proof==='string'||proof.size>64000)fail('QA_REPORT_FINALIZER_TRANSFER_INVALID');
  return {bytes:new Uint8Array(await pdf.arrayBuffer()),receipt:JSON.parse(await proof.text())};
 };
}
async function verifyBaziRenderer(env,proof){
 const response=await env.METHOD_REPORT_RENDERER?.fetch(new Request('https://method-report-renderer.internal/health'));
 if(!response?.ok)fail('QA_REPORT_INSTALLATION_RENDERER_UNAVAILABLE');
 const health=await response.json();
 if(health.ok!==true||health.pdfTransferProtocol!=='BZR-PDF-MULTIPART-1'||health.protocol!=='REPORT-PDF-FINALIZATION-R1'||!health.profiles?.includes('BACKGROUND_JPEG_Q87_444_NO_RESIZE')||health.finalizationMode!=='QA_IDENTITY_RETENTION_NOT_LEGACY_OPTIMIZER'||health.maxPdfBytes!==MAX_PDF||proof.finalizerProtocol!==health.protocol||proof.finalizerMode!==health.finalizationMode||proof.finalizerProfile!=='BACKGROUND_JPEG_Q87_444_NO_RESIZE')fail('QA_REPORT_INSTALLATION_REAL_PUBLISHER_NOT_READY');
}
async function verifyPriorCostAttribution(env,approval,binding,reference){
 const basis=await receipt(env,reference);
 if(basis.purpose!=='C1_R6_PRIOR_COST_ATTRIBUTION'||basis.databaseId!==DB||basis.ownerAccountId!==approval.ownerAccountId||basis.productId!==approval.productId||basis.personId!==approval.personId||basis.personVersion!==approval.personVersion||basis.sourceManifestDigest!==binding.sourceManifestDigest||basis.originalR6NoDispatch!==true||!HASH.test(basis.originalR6FreezeSHA256||'')||basis.coverage!=='ALL_QA_OWNER_PRODUCT_ROWS_PLUS_ORIGINAL_R6_NO_DISPATCH_RANGE'||basis.expiresAt<=Date.now()||!Number.isFinite(basis.expiresAt)||approval.priorCostAttributionReceiptDigest!==basis.receiptDigest)fail('QA_REPORT_EXECUTION_PRIOR_COST_ATTRIBUTION_REQUIRED');
 const envelopes=await env.RUNTIME_DB.prepare("SELECT envelope_id,owner_account_id,purchase_id,product_id,maximum_cost_micro_usd,authority_version FROM provider_product_cost_envelopes WHERE owner_account_id=? AND product_id=? ORDER BY product_id,envelope_id").bind(approval.ownerAccountId,approval.productId).all();
 const lifecycles=await env.RUNTIME_DB.prepare("SELECT namespace,value_json FROM report_generation_state WHERE state_key='lifecycle' AND json_extract(value_json,'$.ownerAccountId')=? AND json_extract(value_json,'$.productId')=? ORDER BY namespace").bind(approval.ownerAccountId,approval.productId).all();
 if(!Array.isArray(envelopes?.results)||!Array.isArray(lifecycles?.results)||envelopes.success===false||lifecycles.success===false)fail('QA_REPORT_EXECUTION_PRIOR_COST_READ_FAILED');
 // This initial R6 receipt is issued only after the actual original QA owner
 // has no prior envelope/lifecycle and the old frozen R6 range had no dispatch.
 // Any later existing row requires original Cost Owner reconciliation, never a
 // new-purchase reset or automatic reinterpretation of Spent/HELD.
 if(envelopes.results.length||lifecycles.results.length||basis.priorSpentMicroUsd!==0||basis.priorHeldMicroUsd!==0||basis.snapshotDigest!==await sha256Stable({envelopes:[],lifecycles:[]}))fail('QA_REPORT_EXECUTION_COST_SNAPSHOT_CHANGED_RECONCILIATION_REQUIRED');
 const amount=n=>Number.isFinite(n)&&n>=0?Math.ceil(n*1e6):NaN;
 if(!Number.isSafeInteger(amount(approval.reportMaximumUsd))||!Number.isSafeInteger(amount(approval.followupReserveUsd))||amount(approval.reportMaximumUsd)+amount(approval.followupReserveUsd)>amount(approval.productCapUsd))fail('QA_REPORT_EXECUTION_TOTAL_PRODUCT_BUDGET_EXCEEDED');
}
async function verifyFourFollowupContract(env,approval,binding,reference){
 const contract=await receipt(env,reference);
 let profile;try{profile=JSON.parse(env.REPORT_FOLLOWUP_MODEL_PROFILE);}catch{fail('QA_REPORT_EXECUTION_FOLLOWUP_PROFILE_REQUIRED');}
 if(contract.purpose!=='C1_R6_FOUR_FOLLOWUP_EXECUTION_CONTRACT'||contract.ownerAccountId!==approval.ownerAccountId||contract.productId!==approval.productId||contract.personId!==approval.personId||contract.personVersion!==approval.personVersion||contract.sourceManifestDigest!==binding.sourceManifestDigest||contract.includedQuestions!==4||contract.automaticRetry!==false||contract.exactWirePreflightAfterImmutableBody!==true||contract.sameOriginalLedger!==true||contract.savedAnswerReplayNoProvider!==true||contract.requiresDeliveredLifecycle!==true||contract.remainingAllowancePolicy!=='ORIGINAL_EQUAL_SHARE_OF_REMAINING_FOUR_INCLUDED'||contract.fundedReserveUsd<.4||contract.fundedReserveUsd>approval.followupReserveUsd||contract.expiresAt<=Date.now()||!Number.isFinite(contract.expiresAt)||approval.followupContractReceiptDigest!==contract.receiptDigest||contract.modelProfileDigest!==await sha256Stable(profile)||profile.modelId!==approval.modelId||env.PHIOS_REPORT_FOLLOWUP_QA_ENABLED!=='true'||env.PHIOS_REPORT_FOLLOWUP_GENERATION_ENABLED!=='true')fail('QA_REPORT_EXECUTION_FOUR_FOLLOWUP_CONTRACT_REQUIRED');
 // Validate the installed original model profile only. This empty-input probe
 // is not a customer question WIRE or a quote for the four future requests.
 const {preflightReportQuestionCost}=await import('../account/paid-report-question-generation.js');
 preflightReportQuestionCost(profile,{model:profile.modelId,max_output_tokens:profile.maxOutputTokens,input:[]});
}
async function verifyCurrentModelEvidence(env,records,approval,head){
   const availability=await receipt(env,records.modelAvailability),pricing=await receipt(env,records.currentPricing);
   const now=Date.now();
   if(approval.modelAvailabilityReceiptDigest!==availability.receiptDigest||approval.currentPricingReceiptDigest!==pricing.receiptDigest||availability.purpose!=='ACTUAL_ACCOUNT_MODEL_AVAILABILITY'||availability.modelId!=='gpt-5.6-sol'||availability.available!==true||availability.expiresAt<=now||!Number.isFinite(availability.expiresAt)||availability.verifiedAt>now||!Number.isFinite(availability.verifiedAt)||availability.finalHead!==head||!HASH.test(availability.responseDigest||''))fail('QA_REPORT_EXECUTION_MODEL_AVAILABILITY_REQUIRED');
   if(pricing.purpose!=='CURRENT_MODEL_PRICING'||pricing.modelId!=='gpt-5.6-sol'||pricing.finalHead!==head||pricing.verifiedAt>now||!Number.isFinite(pricing.verifiedAt)||pricing.reviewAfter<=now||!Number.isFinite(pricing.reviewAfter)||pricing.source!=='https://developers.openai.com/api/docs/models/gpt-5.6-sol.md'||pricing.inputPricePerMillion!==5||pricing.cachedInputPricePerMillion!==.5||pricing.outputPricePerMillion!==30||pricing.cacheWriteTTL!=='30m'||pricing.cacheWriteInputPricePerMillion!==6.25||pricing.longContextInputThresholdTokens!==272000||pricing.longContextPricing?.input!==10||pricing.longContextPricing?.output!==45||pricing.longContextPricing?.cacheWriteInputPricePerMillion!==12.5)fail('QA_REPORT_EXECUTION_CURRENT_PRICING_REQUIRED');
   // Metadata GET is a real account/model availability check, not an inference
   // from public documentation or a paid generation request. Never print keys.
   if(typeof env.OPENAI_API_KEY!=='string'||!env.OPENAI_API_KEY)fail('QA_REPORT_EXECUTION_SERVER_MODEL_KEY_REQUIRED');
   const response=await fetch('https://api.openai.com/v1/models/gpt-5.6-sol',{headers:{authorization:'Bearer '+env.OPENAI_API_KEY},redirect:'manual',signal:AbortSignal.timeout(10000)});
   if(!response.ok||Number(response.headers.get('content-length')||0)>64000)fail('QA_REPORT_EXECUTION_ACCOUNT_MODEL_UNAVAILABLE');
   const raw=await response.text();
   if(new TextEncoder().encode(raw).length>64000)fail('QA_REPORT_EXECUTION_MODEL_METADATA_TOO_LARGE');
   const model=JSON.parse(raw);
   if(model.id!=='gpt-5.6-sol'||await sha256Stable(model)!==availability.responseDigest)fail('QA_REPORT_EXECUTION_MODEL_METADATA_CHANGED');
}
// Only a server environment selects these immutable private receipts. Their
// contents are not request DTOs or generic authority callbacks. Existing owners
// still perform current Person/Consent, same-Head CI, paid job and Worker checks.
export async function installQaReportOwnerFromPrivateSource(context){
 const original=context.env;
 if(original?.PHIOS_ISOLATED_REPORT_PURCHASE_ENABLED!=='true')return original;
 // Preserve an already installed original in-process owner. A JSON object or
 // client field cannot create the module's existing branded WeakMap entry.
 if(hasQaReportPurchaseOwner(original,'COM-REPORT-BAZI-FULL'))return original;
 if(original.PHIOS_ENVIRONMENT!=='qa'||original.STRIPE_ENVIRONMENT!=='QA'||original.PHIOS_D1_MAINTENANCE_MODE!=='READ_ONLY'||original.PHIOS_ISOLATED_CUSTOMER_ACCEPTANCE!=='true'||original.PHIOS_ISOLATED_D1_DATABASE_ID!==DB||original.PHIOS_ISOLATED_TEST_ORIGIN!==ORIGIN||!original.RUNTIME_DB?.prepare||!original.PRIVATE_REPORTS?.get)fail('QA_REPORT_INSTALLATION_ENVIRONMENT_REQUIRED');
 const raw=original.PHIOS_ISOLATED_REPORT_OWNER_INSTALLATION_JSON;
 if(typeof raw!=='string'||new TextEncoder().encode(raw).length>1024)fail('QA_REPORT_INSTALLATION_SERVER_CONFIGURATION_REQUIRED');
 const ref=JSON.parse(raw);
 privateKey(ref.key,'qa/method-delivery/owner-installation/');
 const head=String(original.CF_PAGES_COMMIT_SHA||original.PHIOS_DEPLOYED_SHA||'');
 if(!/^[a-f0-9]{40}$/.test(head))fail('QA_REPORT_INSTALLATION_CURRENT_HEAD_REQUIRED');
 const identity=raw+'\0'+head;
 const cached=cache.get(original);
 if(cached?.identity===identity&&cached.expiresAt>Date.now())return cached.env;
 const record=await receipt(original,ref),manifest=record.manifest;
 if(record.schemaVersion!=='QA_REPORT_PURCHASE_OWNER_INSTALLATION_V1'||record.expiresAt<=Date.now()||!Number.isFinite(record.expiresAt)||manifest?.finalHead!==head||manifest.expiresAt>record.expiresAt)fail('QA_REPORT_INSTALLATION_CURRENT_MANIFEST_REQUIRED');
 const records=record.records;
 if(!records?.fullCi||!records.purchaseApprovalByMethod||!records.publicationPreflightByMethod)fail('QA_REPORT_INSTALLATION_ORIGINAL_RECEIPTS_REQUIRED');
 const env={...original,REPORT_PDF_FINALIZER:originalQaReportPdfFinalizer(original.METHOD_REPORT_RENDERER)};
 const readers={
  readFullCi:async()=>receipt(env,records.fullCi),
  readOwnerApproval:async(_,{method})=>receipt(env,records.purchaseApprovalByMethod[method]),
  async readExecutionApproval(_,{method,job}={}){
   const approval=await receipt(env,records.executionApprovalByMethod?.[method||job?.methodCode]);
   const selectedMethod=method||job?.methodCode;
   await verifyPriorCostAttribution(env,approval,manifest.methods[selectedMethod],records.costAttributionByMethod?.[selectedMethod]);
   await verifyFourFollowupContract(env,approval,manifest.methods[selectedMethod],records.followupContractByMethod?.[selectedMethod]);
   await verifyCurrentModelEvidence(env,records,approval,head);
   return approval;
  },
  async readDeliveredFollowupAdmission(_,{method,job,material,binding}){
   const approval=await receipt(env,records.deliveredFollowupAdmissionByReport?.[job.reportId]);
   if(approval.reportId!==job.reportId||approval.artifactDigest!==material.artifact.artifactDigest||approval.purpose!=='C1_R6_DELIVERED_FOLLOWUP_ADMISSION')fail('QA_FOLLOWUP_DELIVERED_ADMISSION_REQUIRED');
   await verifyFourFollowupContract(env,approval,binding,records.followupContractByMethod?.[method]);
   await verifyCurrentModelEvidence(env,records,approval,head);return approval;
  },
  async preflightOriginalPublisher(_,{method}){
   if(method!=='BZR')fail('QA_REPORT_METHOD_PUBLISHER_NOT_INSTALLED');
   const proof=await receipt(env,records.publicationPreflightByMethod[method]);
   await verifyBaziRenderer(env,proof);return proof;
  },
  async readPreparedSource(_,{method,binding,subject}){
   if(method!=='BZR')fail('QA_REPORT_METHOD_SOURCE_OWNER_NOT_INSTALLED');
   const key=privateKey(binding.sourceManifestKey,'qa/c1-source-preparation/');
   if(!key.endsWith('/manifest.json')||!HASH.test(binding.sourceManifestDigest||''))fail('QA_REPORT_INSTALLATION_SOURCE_MANIFEST_REQUIRED');
   const stored=JSON.parse(new TextDecoder().decode(await rawObject(env,key,2*1024*1024)));
   const {manifestDigest,...body}=stored;
   if(manifestDigest!==binding.sourceManifestDigest||await sha256Stable(body)!==manifestDigest||stored.manifestKey!==key||stored.schemaVersion!=='QA_THREE_METHOD_PRIVATE_SOURCE_V1'||stored.personId!==manifest.personId||stored.personVersion!==manifest.personVersion||stored.ownerAccountId!==manifest.ownerAccountId||stored.providerCalls!==0||stored.commercialAdmission!==false||stored.customerPublicationAllowed!==false)fail('QA_REPORT_INSTALLATION_SOURCE_MANIFEST_CHANGED');
   const source=stored.sources?.find(s=>s.methodCode===method),root=key.slice(0,-'manifest.json'.length);
   const view={person:subject.person,personVersion:subject.personVersion,canonicalBirthInput:subject.canonicalBirthInput,calculationSex:subject.calculationSex,methodConsent:subject.methodConsent,reportConsent:subject.reportConsent,birthSourceRef:subject.birthSourceRef};
   if(stored.sources?.length!==3||stored.sources.map(s=>s.methodCode).join(',')!=='BZR,ZWR,AST'||stored.subjectFingerprint!==await sha256Stable(view))fail('QA_REPORT_INSTALLATION_CURRENT_SUBJECT_CHANGED');
   if(!source||['prepared','source','pack'].some(k=>source[k+'Digest']!==binding[k+'Digest'])||source.preparedKey!==binding.preparedKey||source.methodConsentId!==subject.methodConsent.consentId||source.reportConsentId!==subject.reportConsent.consentId)fail('QA_REPORT_INSTALLATION_SOURCE_BINDING_CHANGED');
   const prepared=await sourceObject(env,source.preparedKey,binding.preparedDigest,root+method+'/');
   const nativeSource=await sourceObject(env,source.sourceKey,binding.sourceDigest,root+method+'/');
   const authorityPack=await sourceObject(env,source.packKey,binding.packDigest,root+method+'/');
   if(!Array.isArray(binding.wireKeys)||binding.wireKeys.length!==binding.wireSha256.length)fail('QA_REPORT_INSTALLATION_COMPLETE_WIRES_REQUIRED');
   for(let i=0;i<binding.wireKeys.length;i++){
    const bytes=await rawObject(env,privateKey(binding.wireKeys[i],'qa/method-delivery/frozen-wires/'),2*1024*1024);
    if(await sha(bytes)!==binding.wireSha256[i])fail('QA_REPORT_INSTALLATION_FROZEN_WIRE_CHANGED');
   }
   return {origin:'ORIGINAL_CURRENT_NATIVE_PREPARED_SOURCE',preparedKey:source.preparedKey,preparedDigest:binding.preparedDigest,sourceDigest:binding.sourceDigest,packDigest:binding.packDigest,prepared,source:nativeSource,authorityPack,subjectBinding:source.subjectBinding,methodConsentId:source.methodConsentId,reportConsentId:source.reportConsentId,wireSha256:[...binding.wireSha256]};
  },
  async adapterForMethod(c,{method,opaqueAdmission,job}){
   if(method!=='BZR')fail('QA_REPORT_METHOD_SERVER_OWNER_NOT_INSTALLED');
   const {PAID_REPORT_METHODS}=await import('./paid-report-method-registry.js');
   if(opaqueAdmission&&job){const {registerBaziFrozenInputsForPaidJob}=await import('../account/bazi-account-delivery.js');await registerBaziFrozenInputsForPaidJob(c,opaqueAdmission,job);}
   return PAID_REPORT_METHODS.BZR;
  }
 };
 const owner=createQaReportPurchaseOwner({manifest,readers});
 installQaReportPurchaseOwner(env,owner);
 registerIsolatedPaidReportExecutionDatabase(env);
 registerIsolatedPaidReportFollowupDatabase(env,owner);
 cache.set(original,{identity,env,expiresAt:Math.min(record.expiresAt,manifest.expiresAt)});
 return env;
}

// Explicit original Account POST only. A status GET, refresh, download or locale
// switch never reaches the execution path. The operation supplies no authority.
export async function receiveQaApprovedReportExecution(context){
 const env=context.env,url=new URL(context.request.url);
 if(context.request.method!=='POST'||url.pathname!=='/api/account-paid-report-setup'||env?.PHIOS_ISOLATED_REPORT_PURCHASE_ENABLED!=='true')return null;
 const headers={'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff'};
 try{
  if(context.request.headers.get('content-type')?.split(';')[0].trim()!=='application/json')return null;
  const reader=context.request.clone().body?.getReader();if(!reader)return null;
  const parts=[];let size=0;
  for(;;){const {value,done}=await reader.read();if(done)break;size+=value.byteLength;if(size>2048){await reader.cancel();fail('QA_REPORT_EXECUTION_REQUEST_TOO_LARGE');}parts.push(value);}
  const bytes=new Uint8Array(size);let offset=0;for(const part of parts){bytes.set(part,offset);offset+=part.byteLength;}
  const selection=JSON.parse(new TextDecoder().decode(bytes));
  if(selection?.operation!=='EXECUTE_APPROVED_QA_JOB')return null;
  if(Object.keys(selection).sort().join(',')!=='jobId,operation'||!HASH.test(selection.jobId||'')||url.origin!==ORIGIN||url.search||!isolatedCustomerScope(context)||env.PHIOS_ISOLATED_REPORT_EXECUTION_ENABLED!=='true'||env.PHIOS_QA_PAID_REPORT_WATCHDOG_ENABLED!=='true'||env.REPORT_PROVIDER_LIVE_ALLOWED!=='true')fail('QA_REPORT_EXECUTION_SERVER_SCOPE_REQUIRED');
  requireSameOrigin(context.request);
  const actor=await authenticate(context);
  if(!actor?.authenticated||!actor.verified)fail('QA_REPORT_EXECUTION_NATIVE_ACTOR_REQUIRED');
  const {listQaReportExecutionJobs}=await import('./qa-report-purchase-scope-r1.js');
  const jobs=await listQaReportExecutionJobs(env);
  const selected=jobs.find(job=>job.jobId===selection.jobId&&job.ownerAccountId===actor.userId);
  if(!selected)fail('QA_REPORT_EXECUTION_OWN_APPROVED_JOB_REQUIRED');
  const {runSandboxPaidReportTick}=await import('./paid-report-watchdog.js');
  const result=await runSandboxPaidReportTick(env,{selectedJobId:selected.jobId});
  const blocked=result.results?.find(item=>item.jobId===selected.jobId&&item.state==='BLOCKED');
  if(blocked)throw Object.assign(Error('QA_REPORT_EXECUTION_BLOCKED'),{code:/^[A-Z0-9_]+$/.test(blocked.code||'')?blocked.code:'QA_REPORT_EXECUTION_BLOCKED',status:409});
  const {paidReportStateStore}=await import('./paid-report-state-store.js');
  const current=await paidReportStateStore(env).job(selected.jobId,actor.userId);
  if(!current)fail('QA_REPORT_EXECUTION_JOB_UNAVAILABLE');
  const delivered=current.state==='DELIVERED';
  return Response.json({ok:delivered,execution:{jobId:current.jobId,reportId:current.reportId,methodCode:current.methodCode,state:current.state,stopped:current.r6ExecutionStopped===true,delivered,retryAutomatically:false},...(!delivered?{code:'QA_REPORT_EXECUTION_NOT_DELIVERED'}:{})}, {headers,status:delivered?200:409});
 }catch(error){return Response.json({ok:false,code:/^[A-Z0-9_]+$/.test(error.code||'')?error.code:'QA_REPORT_EXECUTION_REJECTED'},{status:error.status||503,headers});}
}
