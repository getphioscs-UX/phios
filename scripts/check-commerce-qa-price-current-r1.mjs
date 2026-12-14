import assert from 'node:assert/strict';
import {verifyCommerceQaPrice} from '../functions/commerce/stripe-client.js';
import {commerceApi} from '../functions/commerce/commerce-stripe-api.js';
import {commerceProduct} from '../functions/pws/commercial/stripe-product-registry.js';

// Provider-shaped fixtures bind the actual read-only Sandbox identities. No live call.
const env={STRIPE_ENVIRONMENT:'QA',STRIPE_SECRET_KEY:'rk_test_explicit_unit_fixture',PHIOS_COMMERCE_QA_ENABLED:'true'};
const bzr=commerceProduct('COM-REPORT-BAZI-FULL');
const base={id:'price_1UOUHhBEKXJyHMkKSC3iujbJ',product:'prod_VHPthmjwXsFaSG',unit_amount:8900,currency:'myr',active:true,livemode:false,type:'one_time',recurring:null};
let checks=0,fetches=0,writes=0;
const read=value=>async(url,options)=>{fetches++;assert.equal(new URL(url).pathname,'/v1/prices/'+value.id);assert.equal(options.method,'GET');return Response.json(value)};
assert.equal((await verifyCommerceQaPrice(env,bzr,read(base))).verified,true);checks++;
for(const change of [{product:'prod_wrong'},{unit_amount:3900},{currency:'usd'},{active:false},{livemode:true},{type:'recurring'},{recurring:{interval:'month',interval_count:1}}]){
 await assert.rejects(()=>verifyCommerceQaPrice(env,bzr,read({...base,...change})),e=>e.code==='stripe_qa_price_binding_mismatch');checks++;
}
const monthly=commerceProduct('COM-SUBSCRIPTION-MONTHLY');
const subscription={id:'price_1UGr3lBEKXJyHMkKOuDD7NVR',product:'prod_VHPt9J27xVQl7q',unit_amount:1900,currency:'myr',active:true,livemode:false,type:'recurring',recurring:{interval:'month',interval_count:1}};
assert.equal((await verifyCommerceQaPrice(env,monthly,read(subscription))).verified,true);checks++;
for(const change of [{interval:'year',interval_count:1},{interval:'month',interval_count:12},{interval:'week',interval_count:1}]){
 await assert.rejects(()=>verifyCommerceQaPrice(env,monthly,read({...subscription,recurring:change})),e=>e.code==='stripe_qa_price_binding_mismatch');checks++;
}
const before=fetches;
await assert.rejects(()=>verifyCommerceQaPrice(env,{...bzr,qaPriceId:null},read(base)),e=>e.code==='stripe_qa_price_binding_required');checks++;
await assert.rejects(()=>verifyCommerceQaPrice(env,{...bzr,qaPriceId:'price_x?live=true'},read(base)),e=>e.code==='stripe_qa_price_binding_required');checks++;
await assert.rejects(()=>verifyCommerceQaPrice({...env,STRIPE_SECRET_KEY:'rk_live_not_authorised'},bzr,read(base)),e=>e.code==='stripe_qa_required');checks++;
await assert.rejects(()=>verifyCommerceQaPrice({...env,STRIPE_ENVIRONMENT:'LIVE'},bzr,read(base)),e=>e.code==='stripe_qa_required');checks++;
assert.equal(fetches,before);
// A valid Price is neither a sale authorisation nor a complete-delivery grant.
const context=productId=>({request:new Request('https://qa.example/api/commerce-checkout',{method:'POST',headers:{origin:'https://qa.example','content-type':'application/json','idempotency-key':'explicit-unit-no-purchase'},body:JSON.stringify({productId,acceptDigitalPolicy:true})}),env:{...env,RUNTIME_DB:{prepare(){writes++;throw Error('NO_ORDER_OR_ENTITLEMENT_WRITE')}}},data:{symbolicAccountIdentity:{userId:'EXPLICIT_SYNTHETIC_PRICE_TEST',providerId:'UNIT_NOT_REAL_LOGIN',verified:true,authenticated:true}},fetch:async()=>{throw Error('NO_STRIPE_MUTATION')}});
const profile=await commerceApi(context('COM-REPORT-PROFILE-FULL'),'checkout');assert(profile.status>=400);assert.equal(writes,0);assert.equal(commerceProduct('COM-REPORT-PROFILE-FULL').checkoutBlockedReason,'PERSONAL_EVIDENCE_MEMBERSHIP_NOT_STANDALONE');checks++;
assert.throws(()=>commerceProduct('COM-BOOK-07'),e=>e.code==='commerce_product_invalid');checks++;
assert.equal(commerceProduct('COM-BOOK-01-EN').qaPriceId,null);assert.equal(commerceProduct('COM-BOOK-01-ZH').qaPriceId,null);checks++;
// Retain the explicit fixed-Price language-metadata contract as a separate
// legacy-format fixture. Actual current language PDFs use canonical inline price_data.
const book={...commerceProduct('COM-BOOK-01-EN'),deliveryFormat:'LEGACY_FIXED_PRICE_UNIT_FIXTURE',qaPriceId:'price_explicitLanguageFixture'};
const bookPrice={id:book.qaPriceId,product:book.qaProductId,unit_amount:8900,currency:'myr',active:true,livemode:false,type:'one_time',metadata:{commerce_product_id:book.productId,language:'en',publication_book_code:'BOOK-1'}};
assert.equal((await verifyCommerceQaPrice(env,book,read(bookPrice))).verified,true);checks++;
for(const metadata of [undefined,{...bookPrice.metadata,language:'zh-Hans'},{...bookPrice.metadata,commerce_product_id:'COM-BOOK-01-ZH'},{...bookPrice.metadata,publication_book_code:'BOOK-2'}]){await assert.rejects(()=>verifyCommerceQaPrice(env,book,read({...bookPrice,metadata})),e=>e.code==='stripe_qa_book_language_mismatch');checks++;}
console.log(JSON.stringify({status:'PASS',checks,providerCalls:0,stripeWrites:0,orderWrites:writes,realStripePayment:false}));

const currentBook=commerceProduct('COM-BOOK-01-EN'),inlineRead=async(url,options)=>{fetches++;assert.equal(new URL(url).pathname,'/v1/products/'+currentBook.qaProductId);assert.equal(options.method,'GET');return Response.json({id:currentBook.qaProductId,active:true,livemode:false});};const currentInline=await verifyCommerceQaPrice(env,currentBook,inlineRead);assert.equal(currentInline.priceMode,'INLINE_PRICE_DATA');assert.equal(currentInline.amountMinor,8900);assert.equal(currentBook.qaPriceId,null);assert.equal(writes,0);console.log(JSON.stringify({currentCanonicalInlineBookProductChecks:1,legacyFixedPriceMetadataAssertionsRetained:true,realStripeCalls:0}));
