import {deepFreeze,sha256Stable} from '../interpretation-runtime/mir7-utils.js';
import {reportEconomics,reportFollowupReserve,reportGenerationCeiling,reportEconomicsVersion} from '../pws/commercial/commerce-economics-policy.js';
import {prepareOpenAIStructuredRequest} from '../personal-reading/narrative/narrative-provider.js';
import {ZIWEI_R5_PAI_REGISTRY,ziweiR5PricingForInput} from '../personal-reading/narrative/ziwei-r5-provider-registry.js';
import {selectPaiRoute,estimatePaiProviderCost} from '../_lib/pai-r1-economics.js';
import {ZWR_VFR_FIVE_CALL_BATCHES} from '../personal-reading/visual-first/ziwei-vfr-five-call-manuscript.js';
const issued=new WeakMap(),productId='COM-REPORT-ZIWEI-FULL',framing=4096;
const fail=code=>{throw Object.assign(Error(code),{code,status:503});};
const finite=n=>typeof n==='number'&&Number.isFinite(n)&&n>=0;
function requireModel(model,now){
 const clock=Date.parse(now);if(typeof now!=='string'||!Number.isFinite(clock))fail('ZWR_PAID_PLAN_TIME_REQUIRED');
 if(!model||model.providerId!=='OPENAI'||!model.modelId||model.status!=='AVAILABLE'||model.accountAvailabilityVerified!==true)fail('ZWR_PAID_MODEL_NOT_APPROVED');
 if(model.pricingVerified!==true||!model.source||!['inputPricePerMillion','cachedInputPricePerMillion','outputPricePerMillion'].every(k=>finite(model[k])))fail('ZWR_PAID_PRICING_UNKNOWN');
 const verified=Date.parse(model.verifiedAt),review=Date.parse(model.reviewAfter);
 if(!Number.isFinite(verified)||!Number.isFinite(review)||verified>clock||review<=clock||model.effectiveFrom&&(!Number.isFinite(Date.parse(model.effectiveFrom))||Date.parse(model.effectiveFrom)>clock)||model.effectiveTo&&(!Number.isFinite(Date.parse(model.effectiveTo))||Date.parse(model.effectiveTo)<=clock))fail('ZWR_PAID_PRICING_EXPIRED_OR_UNVERIFIED');
 if(!Number.isSafeInteger(model.longContextInputThresholdTokens)||model.longContextInputThresholdTokens<1||!model.longContextPricing||!['input','cachedInput','output'].every(k=>finite(model.longContextPricing[k])))fail('ZWR_PAID_PRICING_UNKNOWN');
 if(!Number.isSafeInteger(model.contextTokens)||!Number.isSafeInteger(model.maxOutputTokens)||model.contextTokens<1||model.maxOutputTokens<1)fail('ZWR_PAID_MODEL_CAPACITY_UNKNOWN');
}
export function selectZwrPaidProductModel(){
 const route=selectPaiRoute({aiExecutionClass:'T3_DEEP_COMPOSITION',deterministicFallbackAvailable:false},ZIWEI_R5_PAI_REGISTRY);
 return ZIWEI_R5_PAI_REGISTRY.models.find(m=>m.providerId===route.selectedProvider&&m.modelId===route.selectedModel);
}
function wires(pack,requests,model){
 if(pack?.schemaVersion!=='ZWR-VFR-R1-COMPACT-AUTHORING-PACK-v1'||pack.methodId!=='ZWR'||!pack.authorityDigest||!pack.subjectBinding)fail('ZWR_PAID_PACK_REQUIRED');
 if(!Array.isArray(requests)||requests.length!==5)fail('ZWR_PAID_FIVE_REQUESTS_REQUIRED');
 return requests.map((r,i)=>{
  if(JSON.stringify(r.sectionIds)!==JSON.stringify(ZWR_VFR_FIVE_CALL_BATCHES[i])||typeof r.systemPrompt!=='string'||!r.systemPrompt||r.schemaName!=='zwr_vfr_five_call_batch_'+String(i+1)||r.maxOutputTokens!==8000||!r.schema||r.userPayload?.compactBatch?.authorityDigest!==pack.authorityDigest||JSON.stringify(r.userPayload.compactBatch.subjectBinding)!==JSON.stringify(pack.subjectBinding))fail('ZWR_PAID_REQUEST_BINDING_INVALID');
  return JSON.stringify(prepareOpenAIStructuredRequest({model:model.modelId,systemPrompt:r.systemPrompt,userPayload:r.userPayload,schema:r.schema,schemaName:r.schemaName,maxOutputTokens:r.maxOutputTokens}));
 });
}
// Pure budget preflight. No payment grant, cache claim, ledger or Provider call.
// WeakMap identity is an internal capability: JSON/client booleans cannot mint it.
export async function planZwrPaidProductGeneration({pack,requests,model,now}={}){
 requireModel(model,now);const raw=wires(pack,requests,model),policy=reportEconomics(productId),ceiling=reportGenerationCeiling(productId);
 const rows=raw.map((body,i)=>{const wireBytes=new TextEncoder().encode(body).length,inputTokens=wireBytes+framing,maxOutputTokens=requests[i].maxOutputTokens;
  if(maxOutputTokens>model.maxOutputTokens||inputTokens+maxOutputTokens>model.contextTokens)fail('ZWR_PAID_MODEL_CAPACITY_EXCEEDED');
  const rates=ziweiR5PricingForInput(model,inputTokens),maximum=Math.ceil(Number(estimatePaiProviderCost({...rates,inputPricePerMillion:rates.inputPricePerMillion*1.25},{inputTokens,cachedInputTokens:0,outputTokens:maxOutputTokens}))*1e6)/1e6;if(!finite(maximum))fail('ZWR_PAID_COST_UNKNOWN');
  return {index:i+1,sectionIds:[...requests[i].sectionIds],serializedUtf8Bytes:wireBytes,framingTokens:framing,inputTokens,maxOutputTokens,estimatedMaxCost:maximum};});
 const maximum=Number(rows.reduce((n,r)=>n+r.estimatedMaxCost,0).toFixed(8));
 const plan=deepFreeze({schemaVersion:'ZWR_PAID_PRODUCT_FIVE_CALL_PLAN_R1',methodCode:'ZWR',productId,economicsVersion:reportEconomicsVersion(productId),cacheWriteTTL:'30m',cacheWriteInputMultiplier:1.25,provider:model.providerId,model:model.modelId,providerCallsPlanned:5,semanticReviewCallsPlanned:0,packageCapUsd:policy.providerCapUsd,followupReserveUsd:reportFollowupReserve(productId),generationCeilingUsd:ceiling,budgetLimitUsd:ceiling,authorityDigest:pack.authorityDigest,packDigest:await sha256Stable(pack),pricingDigest:await sha256Stable(model),estimatedMaxTotalCost:maximum,allowed:maximum<=ceiling+1e-10,batches:rows,inputBoundPolicy:'FULL_SERIALIZED_WIRE_UTF8_BYTES_PLUS_4096_FRAMING_30M_ALL_INPUT_WRITE_CEILING_NO_CACHE_DISCOUNT',providerCallsAuthorized:false});
 issued.set(plan,{raw,model:deepFreeze(structuredClone(model)),packDigest:plan.packDigest});return plan;
}
export async function requireZwrPaidProductPlan(plan,{pack,requests,now}={}){
 const proof=plan&&typeof plan==='object'?issued.get(plan):null;if(!proof)fail('ZWR_PAID_PLAN_PROOF_REQUIRED');
 requireModel(proof.model,now);
 if(plan.economicsVersion!==reportEconomicsVersion(productId)||!plan.allowed||plan.methodCode!=='ZWR'||plan.productId!==productId||plan.generationCeilingUsd!==reportGenerationCeiling(productId)||plan.packageCapUsd!==reportEconomics(productId).providerCapUsd||plan.followupReserveUsd!==reportFollowupReserve(productId))fail('ZWR_PAID_PLAN_NOT_ALLOWED');
 if(await sha256Stable(pack)!==proof.packDigest||JSON.stringify(wires(pack,requests,proof.model))!==JSON.stringify(proof.raw))fail('ZWR_PAID_PLAN_SOURCE_OR_WIRE_MISMATCH');
 return proof.model;
}
