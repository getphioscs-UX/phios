import {maintenanceMode} from '../_lib/d1-maintenance-guard.js';
export const STRIPE_LIVE_ACCOUNT='acct_1Pkdz8B2F823WiPt';
export function commerceEnvironment(env={}){return env.STRIPE_ENVIRONMENT==='LIVE'?'LIVE':'QA';}
export function commerceStripeProduct(product,environment){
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
