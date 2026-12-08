// Cloudflare-safe projection of the canonical PAI registry for Zi Wei R5.
// R5 deliberately requests the canonical DEEP model because professional
// synthesis is a governed long-form task rather than light paraphrase.
export const ZIWEI_R5_PAI_REGISTRY=Object.freeze({
 version:'ZIWEI-R5-PAI-PRICING-20261203-v3',
 source:'content/ai-economics/providers/ai-provider-cost-registry-v1.json',
 models:Object.freeze([
  Object.freeze({
   providerId:'OPENAI',
   modelId:'gpt-5.6-sol',
   routingCode:'SOL',
   capabilityClass:'DEEP',
   inputPricePerMillion:5,
   cachedInputPricePerMillion:0.5,
   outputPricePerMillion:30,
   cacheWritesBilled:true,
   cacheWriteTTL:'30m',
   cacheWriteInputPricePerMillion:6.25,
   cacheWrite12hInputPricePerMillion:12.5,
   longContextInputThresholdTokens:272000,
   longContextPricing:Object.freeze({input:10,cachedInput:1,output:45,cacheWriteInputPricePerMillion:12.5,cacheWrite12hInputPricePerMillion:25}),
   contextTokens:1050000,
   maxOutputTokens:128000,
   pricingVerified:true,
   verifiedAt:'2026-12-07',
   reviewAfter:'2026-12-08',
   pricingScope:'STANDARD_NO_TOOLS_OR_RESIDENCY_UPLIFT_BASE_RATES;30M_INPUT_CACHE_WRITE_MULTIPLIER_1_25_RESERVED_BY_PAID_CONTEXT',
   accountAvailabilityVerified:true,
   accountAvailabilityEvidence:'METADATA_ACCESS_200',
   accountAvailabilityReceipt:'PR24-R6-MODEL-METADATA-20261203.json',
   responsesGenerationActuallyVerified:false,
   effectiveFrom:'2026-12-03',
   effectiveTo:null,
   source:'https://developers.openai.com/api/docs/models/gpt-5.6-sol',
   status:'AVAILABLE',
   planningCostRank:3
  })
 ])
});
// Select the full-request price tier; keep the existing PAI cost/usage owner.
export function ziweiR5PricingForInput(model,inputTokens){
 if(!Number.isSafeInteger(inputTokens)||inputTokens<0)throw Error('ZWR_PRICING_INPUT_TOKENS_INVALID');
 const standardContextPricing=model.standardContextPricing||Object.freeze({input:model.inputPricePerMillion,cachedInput:model.cachedInputPricePerMillion,output:model.outputPricePerMillion,cacheWriteInputPricePerMillion:model.cacheWriteInputPricePerMillion,cacheWrite12hInputPricePerMillion:model.cacheWrite12hInputPricePerMillion});
 if(inputTokens<=model.longContextInputThresholdTokens)return Object.freeze({...model,standardContextPricing,inputPricePerMillion:standardContextPricing.input,cachedInputPricePerMillion:standardContextPricing.cachedInput,outputPricePerMillion:standardContextPricing.output,cacheWriteInputPricePerMillion:standardContextPricing.cacheWriteInputPricePerMillion,cacheWrite12hInputPricePerMillion:standardContextPricing.cacheWrite12hInputPricePerMillion,pricingTier:'STANDARD'});
 const rates=model.longContextPricing;
 if(!rates)throw Error('ZWR_LONG_CONTEXT_PRICING_REQUIRED');
 return Object.freeze({...model,standardContextPricing,inputPricePerMillion:rates.input,cachedInputPricePerMillion:rates.cachedInput,outputPricePerMillion:rates.output,cacheWriteInputPricePerMillion:rates.input*1.25,cacheWrite12hInputPricePerMillion:rates.input*2.5,pricingTier:'LONG_CONTEXT'});
}
export default ZIWEI_R5_PAI_REGISTRY;
