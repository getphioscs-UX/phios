import {sha256Stable} from '../../interpretation-runtime/mir7-utils.js';
import {commercialReportsEnabled,requireCommercialReportRelease,resolveCommercialReportWorkerOwner} from '../../report-delivery/report-commercial-admission-r1.js';
import {hasQaReportExecutionBinding,assertQaReportExecutionProviderRequest} from '../../report-delivery/qa-report-purchase-scope-r1.js';
import {generateBaziDeepManuscript} from './bazi-deep-manuscript-runtime.js';
import {invokeBaziDeepManuscript} from './bazi-deep-manuscript-provider.js';
import {requireP9Provider} from '../../report-delivery/p9-canary-admission.js';
import {createServerPaidReportContext} from '../paid-report-context.js';
import {createReportGenerationStore} from '../report-generation-store.js';
import {commerceEnvironment} from '../../commerce/commerce-environment.js';
import {baziPricingTier,buildBaziProviderWire} from './bazi-deep-manuscript-budget.js';
// Producer adapter only. No HTTP route or production admission is enabled here.
// Publishing/material receipts remain the existing renderer owner's job.
export async function generatePaidBaziManuscript({binding,validateProviderOutput,...args}){
 const assertLiveAuthority=async()=>{if(commerceEnvironment(args.env)==='LIVE'){if(commercialReportsEnabled(args.env)){const release=requireCommercialReportRelease(args.env,binding?.productId,{generation:true});if(release.product.modelId!==args.model?.modelId)throw Error('REPORT_PROVIDER_MODEL_MISMATCH');const admission=JSON.parse(args.env.PHIOS_REPORT_MODEL_ADMISSIONS)[release.product.modelId];if(await sha256Stable({model:args.model,policy:args.policy,approval:args.approval})!==release.product.producerConfigDigest)throw Error('REPORT_PRODUCER_CONFIG_VERSION_REQUIRED');if(await sha256Stable(admission.pricing.rates)!==await sha256Stable(args.model.pricing))throw Error('REPORT_PROVIDER_PRICING_MISMATCH');const owner=await resolveCommercialReportWorkerOwner({env:args.env},{reportId:binding?.reportId,purchaseId:binding?.purchaseId});if(owner!==binding?.ownerAccountId)throw Error('REPORT_PROVIDER_OWNER_MISMATCH');}else requireP9Provider(args.env,binding?.ownerAccountId);}};
 await assertLiveAuthority();
 if(typeof validateProviderOutput!=='function')throw Error('PAID_REPORT_DOMAIN_VALIDATOR_REQUIRED');
 if(!args.env?.OPENAI_API_KEY)throw Error('OPENAI_API_KEY_NOT_CONFIGURED');
 if(binding?.productId!=='COM-REPORT-BAZI-FULL'||binding.orderId!==args.order?.orderId||binding.authorityDigest!==args.pack?.digest)throw Error('BAZI_PAID_BINDING_MISMATCH');
 const store=await createReportGenerationStore(args.env,{...binding,environment:commerceEnvironment(args.env)},{scope:'manuscript'});
 return generateBaziDeepManuscript({...args,mode:'PRODUCTION',fixture:false,store,invoke:async({env,request})=>{
  await assertLiveAuthority();
  if(hasQaReportExecutionBinding(env,binding))await assertQaReportExecutionProviderRequest(env,binding,{phase:request.reportBudget?.phase,requestId:request.reportBudget?.requestId,wire:JSON.stringify(buildBaziProviderWire(request))});
  const {rates}=baziPricingTier(args.model,request.plan.plannedInputTokens);
  const tier=p=>({...p,cacheWriteInputPricePerMillion:p.input*1.25,cacheWrite12hInputPricePerMillion:p.input*2.5});
  const contextualPricing=args.model.pricing?.short&&args.model.pricing?.long?{standardContextPricing:tier(args.model.pricing.short),longContextPricing:tier(args.model.pricing.long),longContextInputThresholdTokens:args.model.pricing.longContextInputThresholdTokens}:{};
  const model={...contextualPricing,pricingVerified:args.model.pricingVerified,inputPricePerMillion:rates.input,cachedInputPricePerMillion:rates.cachedInput,outputPricePerMillion:rates.output,cacheWritesBilled:true,cacheWriteTTL:'30m',cacheWriteInputPricePerMillion:rates.input*1.25,cacheWrite12hInputPricePerMillion:rates.input*2.5};
  const context=await createServerPaidReportContext({env,binding,request:request.reportBudget,model,beforeProviderDispatch:commercialReportsEnabled(env)?assertLiveAuthority:null,validateProviderOutput:body=>validateProviderOutput(body,request)});
  return invokeBaziDeepManuscript({env:{...env,REPORT_PAID_GENERATION_CONTEXT:context.transport},request});
 }});
}
