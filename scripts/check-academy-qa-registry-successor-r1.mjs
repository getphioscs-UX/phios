import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {STRIPE_PRODUCT_REGISTRY} from '../functions/pws/commercial/stripe-product-registry.js';
import {assertIsolatedCommerceRegistry,isolatedCommerceProduct} from '../functions/_lib/isolated-commerce-checkout-scope-r1.js';
import {ensureCommerceProducts} from '../functions/commerce/book-commerce-store.js';
// QA R1 is retained at Main 9a14314485d876d7d5a07b950dcf68f5afb35775.
// Validate both the pinned pre-business projection and the current full registry.
const digest=rows=>createHash('sha256').update(JSON.stringify(rows)).digest('hex');
const businessIds=['COM-BUSINESS-INTELLIGENCE','COM-BUSINESS-SNAPSHOT','COM-BUSINESS-STRATEGIC-REVIEW'];
const titles=['Cross-Perspective Reading','Basic I Ching Reading','Basic Tarot Reading','PHI Configuration Reading',
 'Human Design Chart Reading','Numerology Calculation & Reading','Zi Wei Dou Shu Chart Reading','Bazi Chart Reading','Astrology Chart Reading'];
const business=STRIPE_PRODUCT_REGISTRY.filter(p=>p.category==='BUSINESS_ANALYSIS');
assert.deepEqual(business.map(p=>p.productId).sort(),businessIds);
await assertIsolatedCommerceRegistry();
let courseIndex=0;
const historical=STRIPE_PRODUCT_REGISTRY.filter(p=>!businessIds.includes(p.productId)).map(row=>{
 const {currencyPriceBindings,currencyPrices,salesPricingVersion,primarySalesCurrency,multilingualPricingVersion,bilingualDeliveryReady,...prior}=row;
 if(['COM-SERVICE-NATURAL-HEALER','COM-SERVICE-CASH-FLOW-GAME','COM-SERVICE-FINANCIAL-CONSULTATION'].includes(row.productId)){
  prior.liveProductId=null;
  prior.livePriceId=null;
 }
 if(row.productId==='COM-REPORT-FINANCIAL-FULL'){
  delete prior.livePriceVerificationRequired;
  delete prior.financialPriceReadVerification;
  Object.assign(prior,{livePriceId:null,bilingualOnly:true,checkoutBlockedReason:'FINANCE_RM69_PRICE_AND_DELIVERY_BINDING_REQUIRED'});
 }
 if(row.category==='ACADEMY'){
  delete prior.titleZh;
  prior.title='PHI OS Academy — '+titles[courseIndex++];
  prior.catalogVisible=false;
 }
 return prior;
});
assert.equal(digest(historical),'5a5e6926a1ee4202f512650d37445c7fc2388fb6f1cdc81ccac9e0db1859e912');
const legacy=historical.filter(p=>p.category!=='ACADEMY'),courses=historical.filter(p=>p.category==='ACADEMY');
assert.equal(legacy.length,35);assert.equal(courses.length,9);
assert.equal(createHash('sha256').update(JSON.stringify(legacy)).digest('hex'),'043cb89604deaf26002f8fb766af99235c03afdbae45e926f208b58109d07a04');
for(const p of courses){assert.equal(p.qaProductId,null);assert.equal(p.qaPriceId,null);assert.equal(p.checkoutBlockedReason,'ACADEMY_VIDEO_RELEASE_REQUIRED');assert.equal(p.catalogVisible,false);assert.throws(()=>isolatedCommerceProduct({PHIOS_ISOLATED_COMMERCE_SKU_BINDINGS_JSON:JSON.stringify({[p.productId]:{productId:p.liveProductId,priceId:p.livePriceId,amountMinor:p.amountMinor}})},p.productId),e=>e.code==='QA_COMMERCE_PRODUCT_NOT_ADMITTED');}

// R3: compare full objects (including product IDs, prices, flags and entitlements).
const nonAcademy=STRIPE_PRODUCT_REGISTRY.filter(p=>p.category!=='ACADEMY');
function assertCurrent(rows){
 assert.equal(rows.length,38);
 assert.equal(new Set(rows.map(p=>p.productId)).size,38);
 assert.deepEqual(rows.map(p=>p.productId).sort(),[...legacy.map(p=>p.productId),...businessIds].sort());
 assert.equal(digest(rows),'dd741d761def44de075b5845e7c85188ae1293fcb943da79ded320572a879205');
}
assertCurrent(nonAcademy);
for(const field of ['productId','liveProductId','livePriceId','qaPriceId','entitlementPolicy','checkoutBlockedReason']){
 const altered=structuredClone(nonAcademy);
 altered[0][field]='NOT_REGISTERED';
 assert.throws(()=>assertCurrent(altered),assert.AssertionError);
}
const current=STRIPE_PRODUCT_REGISTRY.filter(p=>p.category==='ACADEMY');
assert.deepEqual(current.map(p=>p.productId),courses.map(p=>p.productId));
for(const p of current){
 const before=courses.find(c=>c.productId===p.productId);
 for(const field of ['livePriceId','liveProductId','qaPriceId','qaProductId','checkoutBlockedReason','entitlementPolicy','courseId'])assert.equal(p[field],before[field]);
 assert.equal(p.catalogVisible,true);
 assert.equal(p.checkoutBlockedReason,'ACADEMY_VIDEO_RELEASE_REQUIRED');
 assert.throws(()=>isolatedCommerceProduct({},p.productId),e=>e.code==='QA_COMMERCE_PRODUCT_NOT_ADMITTED');
}
const batches=[],RUNTIME_DB={prepare:sql=>({bind:(...values)=>({sql,values})}),batch:async rows=>{batches.push(rows);return rows.map(()=>({success:true}));}};
await ensureCommerceProducts({RUNTIME_DB,STRIPE_ENVIRONMENT:'QA'});
assert.equal(batches[0].length,38);
assert.equal(batches[0].filter(r=>legacy.some(p=>p.productId===r.values[0])).length,35);
assert(batches[0].every(r=>!String(r.values[0]).startsWith('COM-ACADEMY-')));
for(const p of nonAcademy)assert(batches[0].some(r=>r.values[0]===p.productId&&r.values[7]===p.qaPriceId&&r.values[8]===p.qaProductId));
await ensureCommerceProducts({RUNTIME_DB,STRIPE_ENVIRONMENT:'LIVE'});
for(const p of courses)assert(batches[1].some(r=>r.values[0]===p.productId&&r.values[7]===p.livePriceId&&r.values[8]===p.liveProductId));
console.log(JSON.stringify({contract:'ACADEMY_QA_R1_AND_R3',historical:35,current:38,closedAcademy:9,qaAcademyRows:0,mutationsRejected:6,realStripeCalls:0,realD1Writes:0}));
