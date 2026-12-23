import {maintenanceMode} from '../_lib/d1-maintenance-guard.js';
import {GLOBAL_PRICING_VERSION,validateGlobalPriceBinding,salesCurrency} from '../pws/commercial/global-pricing-r1.js';
export const STRIPE_LIVE_ACCOUNT='acct_1Pkdz8B2F823WiPt';
export function commerceEnvironment(env={}){return env.STRIPE_ENVIRONMENT==='LIVE'?'LIVE':'QA';}
export async function requireSalesCurrencyStorage(env,currency){
 salesCurrency(currency);if(currency==='MYR')return;
 const schema=await env?.RUNTIME_DB?.prepare("SELECT sql FROM sqlite_master WHERE type='table' AND name='commerce_purchases'").first();
 // Refuse before creating Checkout: old production schema accepts MYR only.
 // This is storage readiness, not a replacement for product/price/entitlement gates.
 if(!/CHECK\s*\(\s*currency\s+IN\s*\(\s*'MYR'\s*,\s*'USD'\s*\)\s*\)/i.test(schema?.sql||''))throw Object.assign(Error('USD_SALES_STORAGE_MIGRATION_REQUIRED'),{code:'USD_SALES_STORAGE_MIGRATION_REQUIRED',status:503});
}
export function commerceStripeProduct(product,environment,currency=product.currency||'MYR',{locale=product.purchasedCourseLocale,priceId}={}){
 salesCurrency(currency);
 if(product.category==='ACADEMY'&&locale!==undefined){
  const canonical={...product,currency:'MYR',amountMinor:product.baseMyrAmountMinor??product.amountMinor,qaProductId:product.canonicalQaProductId??product.qaProductId};
  const registered=canonical.courseLocalePriceBindings?.[environment]?.[locale]?.[currency],entries=Array.isArray(registered)?registered:registered?[registered]:[],candidates=entries.filter(b=>priceId?b.priceId===priceId:b.activeForNewPurchases===true);
  if(!['en','zh-Hans'].includes(locale)||candidates.length!==1||candidates[0].courseId!==product.courseId||candidates[0].purchasedLocale!==locale||candidates[0].languagePolicyVersion!=='MULTILINGUAL-COMMERCIAL-ENTITLEMENT-R1')throw Object.assign(Error('ACADEMY_LANGUAGE_PRICE_BINDING_REQUIRED'),{code:'ACADEMY_LANGUAGE_PRICE_BINDING_REQUIRED',status:503});
  const parents=canonical.courseLocaleParents?.[environment];
  if(parents){
   if(!parents[locale]||parents.en===parents['zh-Hans'])throw Error('ACADEMY_LANGUAGE_PARENT_CONFLICT');
   canonical[environment==='LIVE'?'liveProductId':'qaProductId']=parents[locale];
  }
  const bound=validateGlobalPriceBinding(canonical,candidates[0],{currency,environment});
  return {...product,currency,amountMinor:bound.amountMinor,qaProductId:bound.stripeProductId,qaPriceId:bound.priceId,baseMyrAmountMinor:canonical.amountMinor,canonicalQaProductId:canonical.qaProductId,canonicalQaPriceId:product.canonicalQaPriceId??product.qaPriceId,purchasedCourseLocale:locale,salesPricingVersion:GLOBAL_PRICING_VERSION};
 }
 if(currency==='USD'){

  const canonical={...product,currency:'MYR',amountMinor:product.baseMyrAmountMinor??product.amountMinor,qaProductId:product.canonicalQaProductId??product.qaProductId};
  const slot=product.fulfillmentType==='CONTINUITY_QUOTA_REFILL'?'USD_REFILL':'USD',registered=canonical.currencyPriceBindings?.[environment]?.[slot],entries=Array.isArray(registered)?registered:registered?[registered]:[],matches=entries.filter(b=>priceId?b.priceId===priceId:b.activeForNewPurchases!==false);
  if(matches.length!==1)throw Object.assign(Error('SALES_CURRENCY_PRICE_NOT_BOUND'),{code:'SALES_CURRENCY_PRICE_NOT_BOUND',status:503});const binding=matches[0];
  const previousTest=environment==='QA'&&canonical.productId==='COM-SUBSCRIPTION-MONTHLY'&&slot==='USD'&&binding.amountMinor===500;
  const verified=validateGlobalPriceBinding(previousTest?{...canonical,amountMinor:1900}:canonical,binding,{currency,environment});
  if(previousTest){
   if(canonical.amountMinor!==2900||canonical.currencyPrices?.USD!==900)throw Error('MONTHLY_TEST_QUOTE_INVALID');
   return {...product,currency,amountMinor:canonical.currencyPrices.USD,qaProductId:verified.stripeProductId,qaPriceId:verified.priceId,
    baseMyrAmountMinor:canonical.amountMinor,canonicalQaProductId:canonical.qaProductId,canonicalQaPriceId:product.canonicalQaPriceId??product.qaPriceId,
    salesPricingVersion:GLOBAL_PRICING_VERSION,requiresTestPriceVerification:true};
  }
  return {...product,currency,amountMinor:verified.amountMinor,qaProductId:verified.stripeProductId,qaPriceId:verified.priceId,baseMyrAmountMinor:canonical.amountMinor,canonicalQaProductId:canonical.qaProductId,canonicalQaPriceId:product.canonicalQaPriceId??product.qaPriceId,salesPricingVersion:GLOBAL_PRICING_VERSION};
 }
 if(product.currency==='USD')product={...product,currency:'MYR',amountMinor:product.baseMyrAmountMinor,qaProductId:product.canonicalQaProductId,qaPriceId:product.canonicalQaPriceId};
 if(environment!=='LIVE')return product;
 if(!product.liveProductId||!product.livePriceId)throw Object.assign(Error('Live product binding not configured.'),{status:503,code:'stripe_live_product_unbound'});
 // Existing storage columns retain their historical names; environment is
 // separately bound in the server order, Stripe metadata and webhook checks.
 return {...product,qaProductId:product.liveProductId,qaPriceId:product.livePriceId};
}
export function requireStripeCommerce(env={}){
 const environment=commerceEnvironment(env),live=environment==='LIVE';
 const valid=live?/^(sk|rk)_live_/:/^(sk|rk)_test_/;
 if(!valid.test(env.STRIPE_SECRET_KEY||'')||(live&&env.PHIOS_COMMERCE_LIVE_ENABLED!=='true'))throw Object.assign(Error('Stripe environment is not admitted.'),{status:503,code:live?'stripe_live_gate_closed':'stripe_qa_required'});
 return environment;
}
export function commerceCheckoutAvailable(env={}){
 try{const mode=requireStripeCommerce(env);return mode==='LIVE'?env.PHIOS_COMMERCE_LIVE_ENABLED==='true'&&maintenanceMode(env.PHIOS_D1_MAINTENANCE_MODE)==='OFF':env.PHIOS_COMMERCE_QA_ENABLED==='true';}catch{return false;}
}
// A deployment's sale selection is not a customer entitlement. Keep new sales
// closed by default in LIVE, while existing order, webhook, library and portal
// paths retain their original persistent permissions. No wildcard activation.
export function liveCommerceProductAvailable(env,productId){
 if(commerceEnvironment(env)!=='LIVE')return true;
 try{const raw=env.PHIOS_COMMERCE_LIVE_PRODUCTS_JSON;if(typeof raw!=='string'||raw.length>8192)return false;const ids=JSON.parse(raw);return Array.isArray(ids)&&ids.length<=64&&new Set(ids).size===ids.length&&ids.every(id=>typeof id==='string'&&/^COM-[A-Z0-9-]{1,120}$/.test(id))&&ids.includes(productId);}catch{return false;}
}
