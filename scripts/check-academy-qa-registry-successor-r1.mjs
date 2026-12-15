import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {STRIPE_PRODUCT_REGISTRY} from '../functions/pws/commercial/stripe-product-registry.js';
import {assertIsolatedCommerceRegistry,isolatedCommerceProduct} from '../functions/_lib/isolated-commerce-checkout-scope-r1.js';
import {ensureCommerceProducts} from '../functions/commerce/book-commerce-store.js';
const legacy=STRIPE_PRODUCT_REGISTRY.filter(p=>p.category!=='ACADEMY'),courses=STRIPE_PRODUCT_REGISTRY.filter(p=>p.category==='ACADEMY');
assert.equal(legacy.length,35);assert.equal(courses.length,9);
assert.equal(createHash('sha256').update(JSON.stringify(legacy)).digest('hex'),'043cb89604deaf26002f8fb766af99235c03afdbae45e926f208b58109d07a04');
await assertIsolatedCommerceRegistry();
for(const p of courses){assert.equal(p.qaProductId,null);assert.equal(p.qaPriceId,null);assert.equal(p.checkoutBlockedReason,'ACADEMY_VIDEO_RELEASE_REQUIRED');assert.equal(p.catalogVisible,false);assert.throws(()=>isolatedCommerceProduct({PHIOS_ISOLATED_COMMERCE_SKU_BINDINGS_JSON:JSON.stringify({[p.productId]:{productId:p.liveProductId,priceId:p.livePriceId,amountMinor:p.amountMinor}})},p.productId),e=>e.code==='QA_COMMERCE_PRODUCT_NOT_ADMITTED');}
const batches=[],RUNTIME_DB={prepare:sql=>({bind:(...values)=>({sql,values})}),batch:async rows=>{batches.push(rows);return rows.map(()=>({success:true}));}};
await ensureCommerceProducts({RUNTIME_DB,STRIPE_ENVIRONMENT:'QA'});assert.equal(batches[0].length,35);assert(batches[0].every(r=>!String(r.values[0]).startsWith('COM-ACADEMY-')));
await ensureCommerceProducts({RUNTIME_DB,STRIPE_ENVIRONMENT:'LIVE'});for(const p of courses)assert(batches[1].some(r=>r.values[0]===p.productId&&r.values[7]===p.livePriceId&&r.values[8]===p.liveProductId));
console.log(JSON.stringify({scope:'EXACT_REGISTRY_PARTITION_AND_EXISTING_SQL_PREPARATION_ONLY',legacy35Unchanged:true,closedLiveCourses:9,qaCourseRefusals:9,qaCatalogRows:35,qaAcademyRows:0,liveBindingsRetained:true,realD1Writes:0,realStripeCalls:0,providerCalls:0}));
