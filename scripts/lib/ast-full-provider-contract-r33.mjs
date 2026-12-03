import {createHash} from 'node:crypto';
import {buildAstThreeCallRequests,validateAstThreeCallResult} from '../../functions/ast-full-production/ast-three-call-manuscript.js';
import {reportGenerationCeiling} from '../../functions/pws/commercial/commerce-economics-policy.js';
import {runBudgetedReportCall} from '../../functions/personal-reading/report-generation-budget.js';
const hash=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex'),fail=c=>{throw Error(c);};
import {astBatchOutputSchemaR33,validateAstLanguageAssemblyR33} from '../../functions/ast-full-production/ast-provider-pure-contract-r6.js';
export {astBatchOutputSchemaR33,validateAstLanguageAssemblyR33};
export function repriceAstProviderContractR33(contract,pricing){
 const batches=contract.batches.map(b=>{const outputSchema=astBatchOutputSchemaR33(b),bound=Buffer.byteLength(JSON.stringify({request:b.request,outputSchema}),'utf8')+4096;return {...b,outputSchema,projectedInputUpperBound:bound,maxWireEnvelopeOverheadTokens:4096,projectedMaximumUsd:(bound*pricing.input+b.maxOutputTokens*pricing.output)/1e6};});
 const maximumUsd=batches.reduce((n,b)=>n+b.projectedMaximumUsd,0);return {...contract,batches,maximumUsd,budgetReady:maximumUsd<=contract.generationCeilingUsd,providerCallsAuthorized:false,authorizedBatchCount:0,draftBilingualBatchCount:batches.length,batchCountPolicyStatus:'BILINGUAL_DRAFT_NOT_REAL_CALL_ADMISSION',inputBoundPolicy:'UTF8_BYTES_OF_REQUEST_AND_SCHEMA_PLUS_BOUNDED_WIRE_ENVELOPE'};
}
export function prepareAstProviderContractR33({packs,job,pricing,maxOutputTokens=8000,allowOfflineQa=false}){
 if(!job.personId||!job.orderId||!job.authorityDigest||!job.inputDigest||job.productId!=='COM-REPORT-ASTROLOGY-FULL')fail('AST_PAID_AUTHORING_BINDING_REQUIRED');
 if(!Number.isFinite(pricing?.input)||!Number.isFinite(pricing?.output)||pricing.input<0||pricing.output<0||!Number.isSafeInteger(maxOutputTokens)||maxOutputTokens<=0)fail('AST_PROVIDER_PRICING_AND_OUTPUT_BOUND_REQUIRED');
 const batches=[];for(const locale of ['zh-Hans','en']){const pack=packs[locale];if(pack.referenceCaseId!==job.personId||pack.canonicalProjectionDigest!==job.calculationDigest||!pack.authoringPackDigest)fail('AST_AUTHORING_CURRENT_SUBJECT_REQUIRED');for(const request of buildAstThreeCallRequests(pack,{locale})){const inputUpperBound=Buffer.byteLength(JSON.stringify(request),'utf8')+4096,maxUsd=(inputUpperBound*pricing.input+maxOutputTokens*pricing.output)/1e6;batches.push({locale,request,requestId:hash([job.orderId,job.personId,job.authorityDigest,pack.authoringPackDigest,locale,request.callId]),projectedInputUpperBound:inputUpperBound,maxWireEnvelopeOverheadTokens:4096,projectedMaximumUsd:maxUsd,maxOutputTokens,authorityDigest:job.authorityDigest,inputDigest:job.inputDigest,jobId:job.jobId});}}
 const generationCeilingUsd=reportGenerationCeiling(job.productId),prepared=repriceAstProviderContractR33({version:'AST-FULL-AUTHORING-R33-1',job,batches,generationCeilingUsd,offlineQaMayProceed:true,pricingStatus:'PINNED_LOCAL_POLICY_NOT_CURRENT_LIVE_PRICING_VERIFICATION',existingSingleLanguagePartitionCount:3,timingAuthority:null,realityContext:null,automaticRetry:false,automaticRepair:false},pricing);if(!prepared.budgetReady&&!allowOfflineQa)fail('AST_BILINGUAL_GENERATION_BUDGET_EXCEEDED');return prepared;
}
// Reuse the durable report budget and the caller's EXISTING paid transport.
// Unknown usage retains its reservation; retries use identical batch identity.
// This module never directly calls OpenAI or creates a second cost ledger.
export async function runAstProviderBatchR33({contract,batch,mode,offlineOutput,env,store,binding,invokeExistingTransport,usageCost,wireBudgetProof}){
 const expected=contract.batches.find(b=>b.requestId===batch.requestId);if(!expected||hash(expected)!==hash(batch)||binding?.authorityDigest!==contract.job.authorityDigest||binding.orderId!==contract.job.orderId||binding.ownerAccountId!==contract.job.ownerAccountId)fail('AST_PROVIDER_BATCH_OWNER_MISMATCH');
 const validate=response=>{const output=response.output||response;if(output.authoringPackDigest!==batch.request.sourceBinding.authoringPackDigest||output.locale!==batch.locale||output.customerRef!==contract.job.personId)fail('AST_PROVIDER_OUTPUT_SOURCE_MISMATCH');if(JSON.stringify(output.sectionManuscripts?.map(s=>s.sectionId))!==JSON.stringify(batch.request.sectionOwnership))fail('AST_PROVIDER_OUTPUT_BATCH_SCOPE_MISMATCH');return output;};
 if(mode==='ISOLATED_QA_REPLAY'){if(env?.PHIOS_ENVIRONMENT!=='local'||env.REPORT_ZERO_COST_REPLAY!=='true')fail('AST_QA_REPLAY_LOCAL_ONLY');return {output:validate(offlineOutput),providerCalls:0,usd:0,fixture:true};}
 if(mode!=='AUTHORIZED_PROVIDER'||env?.REPORT_PROVIDER_LIVE_ALLOWED!=='true'||env?.REPORT_ZERO_COST_REPLAY==='true'||contract.providerCallsAuthorized!==true)fail('AST_PROVIDER_EXECUTION_NOT_AUTHORIZED');
 if(contract.authorizedBatchCount!==contract.batches.length)fail('AST_PROVIDER_BATCH_COUNT_NOT_ADMITTED');
 if(contract.budgetReady!==true||!Number.isFinite(wireBudgetProof?.inputTokenUpperBound)||wireBudgetProof.inputTokenUpperBound>batch.projectedInputUpperBound||wireBudgetProof.maxOutputTokens!==batch.maxOutputTokens||wireBudgetProof.requestSHA256!==hash(batch.request))fail('AST_PROVIDER_WIRE_BUDGET_PROOF_REQUIRED');
 return runBudgetedReportCall({store,key:'AST_SHARED_AUTHORING_BUDGET',binding,request:{requestId:batch.requestId,phase:'PRIMARY',projectedMaximumUsd:batch.projectedMaximumUsd,jobId:batch.jobId,methodCode:'AST',stage:batch.request.callId,unitScope:batch.request.sectionOwnership},invoke:()=>invokeExistingTransport(batch),validateOutput:validate,usageCost});
}
