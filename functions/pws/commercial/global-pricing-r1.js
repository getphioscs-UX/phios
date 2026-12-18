// Fixed Owner sales policy, consumed by the existing canonical Product Registry.
// This is not FX conversion, a product registry, an entitlement or a cost pool.
export const GLOBAL_PRICING_VERSION='PHIOS-GLOBAL-PRICING-R1';
export const PRIMARY_SALES_CURRENCY='USD';
export const SECONDARY_SALES_CURRENCY='MYR';
export const GLOBAL_FIXED_MYR_USD=Object.freeze({19:5,29:9,39:15,49:15,59:19,69:19,89:29,100:35,109:35,129:35,149:39,159:39,219:59,299:79,399:109,599:159});
const fail=code=>{throw Object.assign(Error(code),{code,status:409});};
export function fixedUsdMinor(myrMinor){
 if(!Number.isSafeInteger(myrMinor)||myrMinor<0)fail('GLOBAL_PRICE_INPUT_INVALID');
 if(myrMinor===0)return 0;const dollars=GLOBAL_FIXED_MYR_USD[myrMinor/100];if(dollars===undefined)fail('GLOBAL_PRICE_MAPPING_REQUIRED');return dollars*100;
}
export function salesCurrency(value=PRIMARY_SALES_CURRENCY){if(!['USD','MYR'].includes(value))fail('SALES_CURRENCY_UNSUPPORTED');return value;}
export function globalSaleAmount(myrMinor,currency=PRIMARY_SALES_CURRENCY){salesCurrency(currency);if(!Number.isSafeInteger(myrMinor)||myrMinor<0)fail('GLOBAL_PRICE_INPUT_INVALID');return currency==='MYR'?myrMinor:fixedUsdMinor(myrMinor);}
export function productSalesPrices(product){
 if(product.currency!=='MYR')fail('CANONICAL_MYR_SOURCE_REQUIRED');
 let usd=null;try{usd=fixedUsdMinor(product.amountMinor);}catch(error){if(error.code!=='GLOBAL_PRICE_MAPPING_REQUIRED')throw error;}
 return Object.freeze({MYR:product.amountMinor,USD:usd});
}
export function validateGlobalPriceBinding(product,binding,{currency,environment}={}){
 salesCurrency(currency);if(!['QA','LIVE'].includes(environment))fail('SALES_ENVIRONMENT_INVALID');
 const expectedProduct=environment==='LIVE'?product.liveProductId:product.qaProductId;
 if(!binding||binding.verified!==true||binding.environment!==environment||binding.currency!==currency||binding.amountMinor!==globalSaleAmount(product.amountMinor,currency)||binding.stripeProductId!==expectedProduct||!/^prod_[A-Za-z0-9]+$/.test(binding.stripeProductId||'')||!/^price_[A-Za-z0-9]+$/.test(binding.priceId||'')||binding.billingType!==product.billingType||product.billingType==='RECURRING'&&(binding.interval!=='month'||binding.intervalCount!==1))fail('SALES_CURRENCY_PRICE_NOT_BOUND');
 return binding;
}
