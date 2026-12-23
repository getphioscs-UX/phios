import {originalBookScope} from './lib/book-language-successor-r3.mjs';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {DatabaseSync} from 'node:sqlite';
import {spawnSync} from 'node:child_process';
import {fileURLToPath,pathToFileURL} from 'node:url';
import path from 'node:path';
import {createSqliteD1Adapter,loadRuntimeMigrations} from './runtime-migration-loader.mjs';
import {applyRuntimeMigrations} from '../functions/runtime/migrations/migration-runner.js';
import {STRIPE_PRODUCT_REGISTRY as ACTUAL_STRIPE_PRODUCT_REGISTRY,commerceSelection,standardBundleProducts,assertReportPriceParity,commerceOrderProduct} from '../functions/pws/commercial/stripe-product-registry.js';
import {isLanguageReport,validateOrderReportPresentation,reportContractId} from '../functions/commerce/report-presentation.js';
import {quoteReportPresentation,resolveReportProduct} from '../functions/pws/commercial/report-successor-contract.js';
import {commerceApi} from '../functions/commerce/commerce-stripe-api.js';
import {createStripeTestSignature,verifyCommerceQaPrice} from '../functions/commerce/stripe-client.js';
import {onRequestPost as webhook} from '../functions/api/stripe-webhook.js';
import {ownedReportPresentation,commerceAccountProjection,registerWebhookEvent,ensureBookProduct} from '../functions/commerce/book-commerce-store.js';
import {sha256Hex} from '../functions/commerce/commerce-crypto.js';
import {fiveMethodReportCapability} from '../functions/report-delivery/paid-report-production-capabilities.js';

const approvedBusinessIds=['COM-BUSINESS-SNAPSHOT','COM-BUSINESS-INTELLIGENCE','COM-BUSINESS-STRATEGIC-REVIEW'];assert.deepEqual(ACTUAL_STRIPE_PRODUCT_REGISTRY.filter(p=>approvedBusinessIds.includes(p.productId)).map(p=>p.productId).sort(),[...approvedBusinessIds].sort());
const subscription='COM-SUBSCRIPTION-MONTHLY';
const qaMonthly={id:'price_1UpflmBEKXJyHMkK8b14voI5',product:'prod_VHPt9J27xVQl7q',unit_amount:2900,currency:'myr',active:true,livemode:false,type:'recurring',recurring:{interval:'month',interval_count:1}};
const originalProducts=originalBookScope(ACTUAL_STRIPE_PRODUCT_REGISTRY);
const additions=ACTUAL_STRIPE_PRODUCT_REGISTRY.filter(p=>!originalProducts.includes(p));
const STRIPE_PRODUCT_REGISTRY=originalProducts.filter(p=>p.category!=='ACADEMY'&&!approvedBusinessIds.includes(p.productId));assert.equal(ACTUAL_STRIPE_PRODUCT_REGISTRY.filter(p=>p.category==='ACADEMY').length,9);assert(ACTUAL_STRIPE_PRODUCT_REGISTRY.filter(p=>p.category==='ACADEMY').every(p=>p.productId==='COM-ACADEMY-ECR-BASIC'?p.checkoutBlockedReason==='COMMERCE_PRODUCT_RETIRED'&&p.catalogVisible===false:p.checkoutBlockedReason==='ACADEMY_VIDEO_RELEASE_REQUIRED'));
const cases=[];async function test(name,fn){await fn();cases.push({name,status:'PASS',evidence:'local SQLite D1 adapter / injected Stripe HTTP fixture; not provider end-to-end'});}
const isolatedCheckoutFixture=process.argv.includes('--isolated-checkout-fixture');
if(isolatedCheckoutFixture&&!STRIPE_PRODUCT_REGISTRY.some(p=>p.offlineCheckoutFixture))throw Error('COMMERCE_FIXTURE_PRELOAD_REQUIRED');
const sqlite=new DatabaseSync(':memory:');sqlite.exec('PRAGMA foreign_keys=ON');
const db=createSqliteD1Adapter(sqlite), migrations=loadRuntimeMigrations(process.cwd()).migrations;
const env={RUNTIME_DB:db,STRIPE_ENVIRONMENT:'QA',STRIPE_SECRET_KEY:'sk_test_fixture_only',STRIPE_WEBHOOK_SECRET:'whsec_fixture_only',PHIOS_COMMERCE_QA_ENABLED:'true'};
Object.assign(env,{BOOKS:{head:async()=>({size:2048,httpMetadata:{contentType:'application/pdf'}}),get:async()=>null},BOOK_ACCESS_TOKEN_SECRET:'fixture-only-book-secret-at-least-32-characters',BOOK_WATERMARK_SERVICE_URL:'https://watermark.test',BOOK_WATERMARK_SERVICE_TOKEN:'fixture-only',COMMERCE_BOOK_SOURCE_KEYS_JSON:JSON.stringify({...Object.fromEntries([2,3,4,5,6,7].map(n=>[`COM-BOOK-0${n}`,`private/fixture-book-${n}.pdf`])), 'COM-BOOK-CONFIGURATION':'private/fixture-configuration.pdf'})});
await test('migration preserves existing book purchases, rights and download tokens',async()=>{
  await applyRuntimeMigrations({db,migrations:migrations.slice(0,5)});await ensureBookProduct(env);
  const product=sqlite.prepare('SELECT product_id FROM commerce_products').get().product_id;
  sqlite.prepare("INSERT INTO commerce_checkout_attempts(checkout_attempt_id,product_id,idempotency_key_hash,status,created_at,updated_at) VALUES('legacy',?,'legacy','paid','2026','2026')").run(product);
  sqlite.prepare("INSERT INTO commerce_purchases(purchase_id,product_id,checkout_attempt_id,stripe_checkout_session_id,buyer_email_ciphertext,buyer_email_hash,currency,amount_minor,purchase_state,created_at,updated_at) VALUES('legacy',?,'legacy','cs_test_legacy','cipher','hash','MYR',8900,'purchased','2026','2026')").run(product);
  sqlite.prepare("INSERT INTO digital_entitlements(entitlement_id,purchase_id,product_id,subject_hash,granted_at,created_at,updated_at) VALUES('legacy','legacy',?,'hash','2026','2026','2026')").run(product);
  sqlite.exec("INSERT INTO commerce_download_tokens(token_id,entitlement_id,token_hash,expires_at,max_uses,created_at) VALUES('legacy','legacy','hash','2030',3,'2026')");
  await applyRuntimeMigrations({db,migrations});
  // Explicit in-memory successor schema for the current Membership prepay
  // contract. The active production registry remains1-18; no real activation.
  const proposed=loadRuntimeMigrations(process.cwd()).registry.candidates.map(x=>({...x,schema_id:'phi-os.proposed.'+x.name+'.v1',sql:fs.readFileSync(x.file,'utf8')}));
  await applyRuntimeMigrations({db,migrations:[...migrations,...proposed]});
  const checked=Date.now(),head='f'.repeat(40),modelKey='synthetic-offline-model-key';
  Object.assign(env,{PHIOS_CONTINUITY_QUOTA_ENABLED:'true',PHIOS_CONTINUITY_SOURCE_REVOCATION_VERSION:'CONTINUITY_SOURCE_REVOCATION_V22',PHIOS_MEMBERSHIP_ASK_CREDIT_ENABLED:'true',PHIOS_MEMBERSHIP_KNOWLEDGE_EXECUTION_ENABLED:'true',PHIOS_CONTINUITY_DISPATCHER:'CREDIT_V1',PHIOS_MEMBERSHIP_MODEL_CALIBRATION:'COMPACT_REVIEW_V3_ACCEPTED',PHIOS_MEMBERSHIP_COST_PROFILE:'LUNA_METER_V1_ACCEPTED',OPENAI_API_KEY:modelKey,CF_PAGES_COMMIT_SHA:head,PHIOS_MEMBERSHIP_MODEL_ADMISSION:JSON.stringify({state:'ACCOUNT_MODEL_VERIFIED',modelId:'gpt-5.6-luna',keySha256:await sha256Hex(modelKey),deploymentSha:head,verifiedAt:new Date(checked-1000).toISOString(),expiresAt:new Date(checked+3600000).toISOString(),evidenceRef:'SYNTHETIC_EXISTING_COMMERCE_REGRESSION_ONLY',pricing:{inputNanoUsdPerToken:200,cachedInputNanoUsdPerToken:20,cacheWriteNanoUsdPerToken:50,outputNanoUsdPerToken:1200,serviceTier:'default',source:'https://example.invalid/synthetic',verifiedAt:new Date(checked-1000).toISOString(),reviewAfter:new Date(checked+3600000).toISOString()}})});
  assert.equal(sqlite.prepare('SELECT COUNT(*) n FROM commerce_download_tokens').get().n,1);
  assert.equal(sqlite.prepare('SELECT COUNT(*) n FROM digital_entitlements').get().n,1);
  assert.deepEqual(sqlite.prepare('PRAGMA foreign_key_check').all(),[]);
});
await test('current QA prices, retained history and explicit LIVE bindings agree',async()=>{
  const languageBooks=STRIPE_PRODUCT_REGISTRY.filter(p=>p.category==='BOOK'&&p.baseProductId);
  assert.equal(STRIPE_PRODUCT_REGISTRY.length,35);assert.equal(languageBooks.length,8);
  assert.equal(new Set(STRIPE_PRODUCT_REGISTRY.map(p=>p.productId)).size,35);
  const boundPrices=STRIPE_PRODUCT_REGISTRY.map(p=>p.qaPriceId).filter(Boolean);
  assert.equal(boundPrices.length,27);assert.equal(new Set(boundPrices).size,boundPrices.length);assertReportPriceParity();
  assert.deepEqual(languageBooks.map(p=>p.productId).sort(),[1,2,3,4].flatMap(n=>[`COM-BOOK-0${n}-EN`,`COM-BOOK-0${n}-ZH`]).sort());
  // Oct27 owner prices; historical provider readbacks below remain immutable.
  const approved={'COM-REPORT-BAZI-FULL':8900,'COM-REPORT-ZIWEI-FULL':8900,'COM-REPORT-ASTROLOGY-FULL':8900,'COM-REPORT-NUMEROLOGY-FULL':5900,'COM-REPORT-BUNDLE-2':15900,'COM-REPORT-BUNDLE-3':21900,'COM-REPORT-FINANCIAL-FULL':6900,'COM-BOOK-01':8900,'COM-BOOK-02':8900,'COM-BOOK-03':8900,'COM-BOOK-04':8900,'COM-BOOK-05':10900,'COM-BOOK-CONFIGURATION':10900,'COM-BOOK-06':5900,'COM-BOOK-07':5900,'COM-SUBSCRIPTION-MONTHLY':1900,'COM-WILL-WRITING':8900,'COM-SERVICE-FINANCIAL-CONSULTATION':10000,'COM-SERVICE-CASH-FLOW-GAME':10000,'COM-SERVICE-NATURAL-HEALER':10000};
  const current=STRIPE_PRODUCT_REGISTRY.find(p=>p.productId===subscription);
  assert.equal(current.qaPriceId,qaMonthly.id);
  assert.equal(current.amountMinor,2900);
  assert.deepEqual(current.currencyPrices,{MYR:2900,USD:900});
  const archived=JSON.parse(fs.readFileSync('docs/commerce/economics-20261009/stripe-qa-price-readback.json','utf8')).prices.find(p=>p.id==='price_1UGr3lBEKXJyHMkKOuDD7NVR');
  assert.equal(archived.product,current.qaProductId);
  for(const [id,amount] of Object.entries(approved))assert.equal(id===subscription?archived.unit_amount:STRIPE_PRODUCT_REGISTRY.find(p=>p.productId===id).amountMinor,amount);
  const provider=JSON.parse(fs.readFileSync('docs/commerce/economics-20261009/stripe-qa-price-readback.json','utf8'));
  provider.prices.push(qaMonthly);
  // Synthetic provider prices exist only in the network-disabled child process.
  for(const p of STRIPE_PRODUCT_REGISTRY.filter(p=>p.offlineCheckoutFixture))provider.prices.push({id:p.qaPriceId,product:p.qaProductId,unit_amount:p.amountMinor,currency:'myr',livemode:false});
  for(const p of STRIPE_PRODUCT_REGISTRY){
    if(p.baseProductId){
      const base=STRIPE_PRODUCT_REGISTRY.find(x=>x.productId===p.baseProductId);
      assert.ok(base);assert.equal(base.catalogVisible,false);assert.equal(base.checkoutBlockedReason,'BOOK_LANGUAGE_VERSION_REQUIRED');
      assert.equal(p.amountMinor,8900);assert.equal(p.qaPriceId,null);
      assert.equal(p.requiresBookPdfReadiness,true);assert.equal(p.deliveryFormat,'FULL_PDF_DOWNLOAD');
      assert.equal(p.entitlementPolicy,`BOOK_${String(p.publicationVolume).padStart(2,'0')}_${p.language==='en'?'EN':'ZH'}_PDF`);
      continue;
    }
    if(p.productId==='COM-REPORT-FINANCIAL-FULL'){
      assert.equal(p.pricingVersion,'FINANCE-RM69-2026-10-20');
      const publication=JSON.parse(fs.readFileSync('content/financial/reports/publication-bilingual-merged-22.json','utf8'));
      assert.equal(publication.version,'FINANCE_BILINGUAL_MERGED_22_CANDIDATE');
      assert.equal(p.publicationVersion,publication.version);
      assert.equal(publication.status,'HUMAN_REVIEW_CANDIDATE');
      assert.equal(publication.corePages,22);assert.equal(publication.pages.length,22);
      assert.deepEqual(publication.pages.map(page=>page.page),Array.from({length:22},(_,i)=>i+1));
      assert.ok(publication.pages.every(page=>page.language==='SAME_PAGE_BILINGUAL'));
      assert.equal(p.qaPriceId,'price_1UGr3gBEKXJyHMkKAmHkIrmz');assert.equal(p.qaPriceVerificationRequired,true);assert.equal(p.livePriceId,'price_1UOUSMB2F823WiPtpl7bImdp');assert.equal(p.livePriceVerificationRequired,true);
      assert.equal(p.checkoutBlockedReason,'FINANCE_RM69_DELIVERY_ADMISSION_REQUIRED');
      const historical=provider.prices.filter(q=>q.product===p.qaProductId&&q.unit_amount===15900&&q.currency==='myr'&&q.livemode===false);
      assert.equal(historical.length,1,'Historical RM159 QA price must remain identifiable');
      const old=commerceOrderProduct({product_id:p.productId,environment:'QA',currency:'MYR',amount_minor:15900,qa_price_id:historical[0].id});
      assert.equal(old.amountMinor,15900);assert.equal(old.qaPriceId,historical[0].id);
      continue;
    }
    if(p.productId==='COM-REPORT-CROSS-FULL'){
      assert.equal(p.pricingVersion,'PHIOS-CROSS-RM399-USD20-2026-12-03');assert.equal(p.amountMinor,39900);
      assert.equal(p.qaProductId,'prod_VHPtFwBBbFdgNN');
      const realQaPriceId='price_1UGr3WBEKXJyHMkKMzKNaaEm',offlineQaPriceId='price_offlinefixtureCOMREPORTCROSSFULL';
      if(p.offlineCheckoutFixture){
        assert.equal(process.env.REPORT_ZERO_COST_REPLAY,'true');assert.equal(isolatedCheckoutFixture,true);
        assert.equal(p.qaPriceId,offlineQaPriceId);assert.equal(p.qaPriceRebindRequired,false);
      }else assert.equal(p.qaPriceId,realQaPriceId);
      const realBinding={...p,qaPriceId:realQaPriceId,offlineCheckoutFixture:false};
      assert.equal(p.liveProductId,'prod_VPJ4aV0LP68Jxa');assert.equal(p.livePriceId,'price_1UOUSGB2F823WiPtatkNT3Xh');
      assert.equal(p.qaPriceVerificationRequired,true);assert.equal(p.checkoutBlockedReason,null);
      const q=provider.prices.find(q=>q.id===realQaPriceId);assert(q);
      assert.equal(q.unit_amount,29900,'Immutable October QA readback remains RM299, not current-price proof');
      assert.equal(q.product,p.qaProductId);assert.equal(q.currency,'myr');assert.equal(q.livemode,false);
      // Local HTTP fixture reproduces the exact 2026-12-03 GetPricesPrice readback,
      // independently verified for QA and LIVE; it never rewrites the October artifact.
      const currentQa={id:'price_1UGr3WBEKXJyHMkKMzKNaaEm',product:'prod_VHPtFwBBbFdgNN',unit_amount:39900,currency:'myr',active:true,livemode:false,type:'one_time',recurring:null};
      const priceFixture=value=>async()=>new Response(JSON.stringify(value),{headers:{'content-type':'application/json'}});
      assert.deepEqual(await verifyCommerceQaPrice(env,realBinding,priceFixture(currentQa)),{priceId:realQaPriceId,amountMinor:39900,currency:'myr',verified:true});
      for(const change of [{unit_amount:29900},{livemode:true},{id:'price_wrong'},{product:'prod_wrong'},{currency:'usd'},{active:false}])await assert.rejects(()=>verifyCommerceQaPrice(env,realBinding,priceFixture({...currentQa,...change})),/confirmed binding/);
      if(p.offlineCheckoutFixture){
        const synthetic=provider.prices.find(q=>q.id===offlineQaPriceId);assert(synthetic);
        assert.equal(synthetic.unit_amount,39900);assert.equal(synthetic.product,p.qaProductId);assert.equal(synthetic.currency,'myr');assert.equal(synthetic.livemode,false);
        const offlineQa={...currentQa,id:offlineQaPriceId};
        assert.deepEqual(await verifyCommerceQaPrice(env,p,priceFixture(offlineQa)),{priceId:offlineQaPriceId,amountMinor:39900,currency:'myr',verified:true});
        await assert.rejects(()=>verifyCommerceQaPrice(env,realBinding,priceFixture(offlineQa)),/confirmed binding/);
        await assert.rejects(()=>verifyCommerceQaPrice(env,p,priceFixture(currentQa)),/confirmed binding/);
      }
      const input={reportLanguageMode:'SINGLE',reportLocale:'en'},oldQuote=quoteReportPresentation('CROSS_FULL_REPORT',input,[],'PHIOS-COMMERCE-2026-10-27',true);
      assert.equal(oldQuote.amountMinor,29900);assert.equal(oldQuote.pricingVersion,'PHIOS-COMMERCE-2026-10-27');
      for(const environment of ['QA','LIVE']){
        const oldOrder={product_id:p.productId,environment,qa_price_id:environment==='QA'?realQaPriceId:p.livePriceId,amount_minor:29900,selected_products_json:'[]',context_json:JSON.stringify({reportPresentation:oldQuote})};
        const old=commerceOrderProduct(oldOrder);assert.equal(old.amountMinor,29900);assert.deepEqual(validateOrderReportPresentation(old,oldOrder),oldQuote);
        assert.throws(()=>validateOrderReportPresentation(old,{...oldOrder,amount_minor:39900}),/Stored presentation mismatch/);
      }
      const currentQuote=quoteReportPresentation('CROSS_FULL_REPORT',input);assert.equal(currentQuote.amountMinor,39900);assert.equal(currentQuote.pricingVersion,p.pricingVersion);
      continue;
    }
    const q=provider.prices.find(q=>q.id===p.qaPriceId);assert(q);assert.equal(q.product,p.qaProductId);
    if(p.qaPriceRebindRequired||(p.qaPriceVerificationRequired&&!p.offlineCheckoutFixture)){assert.equal(p.pricingVersion,'PHIOS-COMMERCE-2026-10-27');assert.notEqual(q.unit_amount,p.amountMinor,'Historical QA price must not masquerade as the new binding');}
    else assert.equal(q.unit_amount,p.amountMinor);
    assert.equal(q.currency,'myr');assert.equal(q.livemode,false);assert.equal(Boolean(p.livePriceId),Boolean(p.liveProductId));assert.equal(Boolean(q.recurring),p.billingType==='RECURRING');if(q.recurring){assert.equal(q.recurring.interval,'month');assert.equal(q.recurring.interval_count,1);}}
});
await test('bundle eligibility/count/uniqueness server policy',()=>{
  const eligible=standardBundleProducts();assert.equal(eligible.length,3);assert(!eligible.includes('COM-REPORT-PROFILE-FULL'));assert.throws(()=>commerceSelection('COM-REPORT-BUNDLE-2',[eligible[0],'COM-REPORT-PROFILE-FULL']));
  assert.equal(commerceSelection('COM-REPORT-BUNDLE-2',eligible.slice(0,2)).length,2);
  assert.equal(commerceSelection('COM-REPORT-BUNDLE-3',eligible.slice(0,3)).length,3);
  assert.throws(()=>commerceSelection('COM-REPORT-BUNDLE-5PLUS',eligible));
  for(const bad of [[],eligible.slice(0,1),[eligible[0],eligible[0]],[eligible[0],'COM-REPORT-HD-FULL'],[eligible[0],'COM-REPORT-CROSS-FULL'],[eligible[0],'COM-REPORT-FINANCIAL-FULL']])assert.throws(()=>commerceSelection('COM-REPORT-BUNDLE-2',bad));
  assert.throws(()=>commerceSelection('COM-REPORT-BUNDLE-5PLUS',eligible.slice(0,4)));
});
let sequence=0;const sessions=new Map(),subscriptions=new Map(),stripeCalls=[];
const respond=object=>new Response(JSON.stringify(object),{headers:{'content-type':'application/json'}});
const fetcher=async(url,options={})=>{
  const pathname=new URL(url).pathname,body=new URLSearchParams(options.body);stripeCalls.push({pathname,body:Object.fromEntries(body)});
  if(new URL(url).host==='watermark.test')return respond({status:'completed',destinationObjectKey:JSON.parse(options.body).destinationObjectKey});
  if(pathname==='/v1/account')return respond({id:'acct_1UFr0TBEKXJyHMkK'});
  if(pathname.startsWith('/v1/prices/')){const id=pathname.split('/').at(-1),p=STRIPE_PRODUCT_REGISTRY.find(p=>p.qaPriceId===id);assert(p);const prior=id===qaMonthly.id?qaMonthly:JSON.parse(fs.readFileSync('docs/commerce/economics-20261009/stripe-qa-price-readback.json','utf8')).prices.find(x=>x.id===id);return respond(p.offlineCheckoutFixture?{id,product:p.qaProductId,unit_amount:p.amountMinor,currency:'myr',active:true,livemode:false}:prior);}
  if(pathname==='/v1/customers')return respond({id:'cus_fixture',livemode:false});
  if(pathname==='/v1/billing_portal/sessions')return respond({url:'https://billing.stripe.com/p/session/test_fixture'});
  if(pathname==='/v1/checkout/sessions'){
    assert(![...body.keys()].some(k=>k.includes('payment_method_types')));
    const metadata=Object.fromEntries([...body].filter(([k])=>/^metadata\[/.test(k)).map(([k,v])=>[k.slice(9,-1),v]));
    const product=STRIPE_PRODUCT_REGISTRY.find(p=>p.qaPriceId===body.get('line_items[0][price]'));assert(product);
    const session={id:`cs_test_fixture${++sequence}`,url:`https://checkout.stripe.com/c/pay/cs_test_fixture${sequence}`,expires_at:Math.floor(Date.now()/1000)+1800,livemode:false,mode:body.get('mode'),metadata,customer:body.get('customer'),payment_status:'unpaid',currency:'myr',amount_total:product.amountMinor,payment_intent:`pi_fixture${sequence}`,line_items:{data:[{price:{id:product.qaPriceId},quantity:1}]}};
    const surcharge=Number(body.get('line_items[1][price_data][unit_amount]')||0);if(surcharge){assert.equal(body.get('line_items[1][price_data][product]'),product.qaProductId);session.amount_total+=surcharge;session.line_items.data.push({quantity:1,price:{id:'price_fixture_modifier',unit_amount:surcharge,currency:'myr',product:product.qaProductId}});}
    if(session.mode==='subscription'){
      session.subscription=`sub_fixture${sequence}`;subscriptions.set(session.subscription,{id:session.subscription,metadata,customer:session.customer,livemode:false,status:'active',cancel_at_period_end:false,items:{data:[{price:{id:product.qaPriceId},quantity:1,current_period_end:Math.floor(Date.now()/1000)+2592000}]}});
    }
    sessions.set(session.id,session);return respond(session);
  }
  if(pathname.startsWith('/v1/checkout/sessions/'))return respond(sessions.get(pathname.split('/').at(-1)));
  if(pathname.startsWith('/v1/subscriptions/'))return respond(subscriptions.get(pathname.split('/').at(-1)));
  throw new Error('Unexpected fixture request '+pathname);
};
const identity={userId:'user_owner',providerId:'QA_TEST_FIXTURE',authenticated:true,verified:true};
const context=(body={},overrides={})=>({env,data:{symbolicAccountIdentity:identity},fetch:fetcher,request:new Request('https://phios.test/api/commerce-checkout',{method:'POST',headers:{origin:'https://phios.test','content-type':'application/json','idempotency-key':'test-key-'+String(++sequence).padStart(16,'0')},body:JSON.stringify({acceptDigitalPolicy:true,...(STRIPE_PRODUCT_REGISTRY.some(p=>p.productId===body.productId&&isLanguageReport(p))?(STRIPE_PRODUCT_REGISTRY.find(p=>p.productId===body.productId)?.bilingualOnly?{reportLanguageMode:'BILINGUAL',reportLocale:'bilingual'}:{reportLanguageMode:'SINGLE',reportLocale:'en'}):{}),...body})}),...overrides});
let eventSeq=0;
async function send(type,object,eventId=`evt_fixture${++eventSeq}`,override={}){
  const event={id:eventId,type,livemode:false,data:{object:object.livemode===undefined?{...object,livemode:false}:object},...override},raw=JSON.stringify(event);
  const signature=await createStripeTestSignature(raw,env.STRIPE_WEBHOOK_SECRET,Math.floor(Date.now()/1000));
  return webhook({env,fetch:fetcher,request:new Request('https://phios.test/api/stripe-webhook',{method:'POST',headers:{'stripe-signature':signature},body:raw})});
}
let bundleOrder,bundleSession;
await test('checkout authenticated, tamper rejected, live keys fail closed, origin protected',async()=>{
  const productId='COM-REPORT-BAZI-FULL';
  assert.equal((await commerceApi(context({productId},{data:{}}),'checkout')).status,401);
  for(const key of ['priceId','customerId'])assert.equal((await commerceApi(context({productId,[key]:'tamper'}),'checkout')).status,422);
  const invalidCurrency=await commerceApi(context({productId,currency:'tamper'}),'checkout');assert.equal(invalidCurrency.status,409);assert.equal((await invalidCurrency.json()).error,'SALES_CURRENCY_UNSUPPORTED');
  assert.equal((await commerceApi(context({productId},{env:{...env,STRIPE_SECRET_KEY:'sk_live_fixture'}}),'checkout')).status,503);
  const ctx=context({productId});ctx.request.headers.set('origin','https://attacker.test');assert.equal((await commerceApi(ctx,'checkout')).status,403);
  const beforeOrders=sqlite.prepare('SELECT COUNT(*) n FROM commerce_checkout_attempts').get().n;
  const beforeCalls=stripeCalls.length;
  const noConfigurationSource={...env,COMMERCE_BOOK_SOURCE_KEYS_JSON:JSON.stringify({'COM-BOOK-06':'private/observation.pdf'})};
  const unavailable=await commerceApi(context({productId:'COM-BOOK-CONFIGURATION'},{env:noConfigurationSource}),'checkout');
  assert.equal(unavailable.status,503);assert.equal((await unavailable.json()).error,'BOOK_LANGUAGE_VERSION_REQUIRED');
  assert.equal(sqlite.prepare('SELECT COUNT(*) n FROM commerce_checkout_attempts').get().n,beforeOrders);
  assert.equal(stripeCalls.length,beforeCalls,'missing Configuration manuscript must not create any provider operation');
});
await test('owner-confirmed QA bindings still verify exact provider price before use',async()=>{
 const p=STRIPE_PRODUCT_REGISTRY.find(p=>p.productId==='COM-REPORT-BAZI-FULL'),valid={id:p.qaPriceId,product:p.qaProductId,unit_amount:p.amountMinor,currency:'myr',active:true,livemode:false};let calls=0;
 const read=object=>async(url,options)=>{calls++;assert.equal(options.method,'GET');assert.equal(new URL(url).pathname,'/v1/prices/'+p.qaPriceId);return respond(object);};
 assert.equal((await verifyCommerceQaPrice(env,p,read(valid))).verified,true);
 for(const patch of [{id:'price_wrong'},{product:'prod_wrong'},{unit_amount:p.amountMinor-100},{currency:'usd'},{active:false},{livemode:true},{recurring:{interval:'month'}}])await assert.rejects(()=>verifyCommerceQaPrice(env,p,read({...valid,...patch})),e=>e.code==='stripe_qa_price_binding_mismatch');
 const before=calls;await assert.rejects(()=>verifyCommerceQaPrice({...env,STRIPE_ENVIRONMENT:'LIVE'},p,read(valid)));assert.equal(calls,before,'QA verification never makes a Live request');
});
await test('bundle checkout idempotency, collision protection, customer reuse',async()=>{
  const pending=STRIPE_PRODUCT_REGISTRY.filter(p=>(p.qaPriceRebindRequired||p.qaPriceVerificationRequired)&&!p.offlineCheckoutFixture&&!p.checkoutBlockedReason);
  if(pending.length){
    for(const p of pending){const beforeCalls=stripeCalls.length,beforeOrders=sqlite.prepare('SELECT COUNT(*) n FROM commerce_checkout_attempts').get().n;
      const response=await commerceApi(context({productId:p.productId,selectedProducts:p.productId.includes('BUNDLE')?standardBundleProducts().slice(0,p.productId.endsWith('-2')?2:3):[]}), 'checkout');
      assert.equal(response.status,503,p.productId);assert.equal((await response.json()).error,p.qaPriceVerificationRequired?'stripe_qa_price_binding_mismatch':'stripe_qa_price_rebinding_required',p.productId);
      assert.equal(stripeCalls.length,beforeCalls+(p.qaPriceVerificationRequired?1:0));assert.equal(sqlite.prepare('SELECT COUNT(*) n FROM commerce_checkout_attempts').get().n,beforeOrders);
    }
    fs.mkdirSync('docs/qa/commerce-stripe-r1',{recursive:true});
    fs.writeFileSync('docs/qa/commerce-stripe-r1/configuration-boundary.json',JSON.stringify({status:'PASS_REJECTS_MISMATCHED_PRICE',realQaReadiness:'OWNER_CONFIRMED_SANDBOX_READBACK_NOT_RUN',pending:pending.map(p=>p.productId),verified:'Deliberately stale historical Price fixtures produce503 after read-only GET, before orders or customer/checkout mutations',cases,realStripeCalls:0},null,2));
    sqlite.close();
    const preload=pathToFileURL(path.resolve('scripts/lib/commerce-stripe-local-fixture-preload.mjs')).href;
    const child=spawnSync(process.execPath,[...process.execArgv,'--import',preload,fileURLToPath(import.meta.url),'--isolated-checkout-fixture'],{stdio:'inherit',env:{...process.env,REPORT_ZERO_COST_REPLAY:'true'}});
    if(child.error)throw child.error;
    process.exit(child.status??1);
  }
  const ctx=context({productId:'COM-REPORT-BUNDLE-2',selectedProducts:standardBundleProducts().slice(0,2)});
  const copy={...ctx,request:ctx.request.clone()},response=await commerceApi(ctx,'checkout');assert.equal(response.status,201);
  bundleOrder=(await response.json()).orderId;const replay=await commerceApi(copy,'checkout');assert.equal((await replay.json()).replay,true);
  bundleSession=[...sessions.values()].at(-1);
  const bad=context({productId:'COM-REPORT-HD-FULL'});bad.request.headers.set('idempotency-key',ctx.request.headers.get('idempotency-key'));assert.equal((await commerceApi(bad,'checkout')).status,409);
});
await test('success poll creates no rights, another account cannot read order',async()=>{
  const request=new Request(`https://phios.test/api/commerce-order-status?order_id=${bundleOrder}`);
  const response=await commerceApi(context({}, {request}),'status');assert.equal((await response.json()).order.state,'CHECKOUT_CREATED');
  assert.equal((await commerceAccountProjection(env,identity.userId)).entitlements.length,0);
  assert.equal((await commerceApi(context({}, {request,data:{symbolicAccountIdentity:{...identity,userId:'other'}}}),'status')).status,404);
});
await test('unpaid completed does not grant; paid replay and concurrent deliveries grant only selected rights',async()=>{
  assert.equal((await send('checkout.session.completed',bundleSession)).status,200);
  assert.equal((await commerceAccountProjection(env,identity.userId)).entitlements.length,0);
  bundleSession.payment_status='paid';
  assert.equal((await send('checkout.session.async_payment_succeeded',bundleSession,'evt_duplicate')).status,200);
  assert.equal((await send('checkout.session.async_payment_succeeded',bundleSession,'evt_duplicate')).status,200);
  await Promise.all([send('checkout.session.completed',bundleSession),send('checkout.session.completed',bundleSession)]);
  const paidAccount=await commerceAccountProjection(env,identity.userId);
  assert.equal(paidAccount.orders.find(o=>o.orderId===bundleOrder).state,'FULFILLED','Existing Commerce fulfillment means access granted; actual report material is a separate authority');
  const rights=paidAccount.entitlements;assert.equal(rights.length,2);assert(!rights.some(x=>/CROSS|BUNDLE/.test(x.entitlementCode)));
  await send('payment_intent.succeeded',{id:bundleSession.payment_intent,customer:bundleSession.customer,metadata:bundleSession.metadata});assert.equal((await commerceAccountProjection(env,identity.userId)).entitlements.length,2);
});
await test('invalid signature and live event do not mutate; RECEIVED replay recovers',async()=>{
  const before=sqlite.prepare('SELECT COUNT(*) n FROM commerce_webhook_events').get().n;
  assert.equal((await webhook({env,request:new Request('https://phios.test/api/stripe-webhook',{method:'POST',body:'{}'})})).status,400);
  assert.equal((await send('checkout.session.completed',bundleSession,'evt_live',{livemode:true})).status,400);
  assert.equal((await send('checkout.session.completed',{...bundleSession,livemode:true},'evt_liveobject')).status,400);
  assert.equal(sqlite.prepare('SELECT COUNT(*) n FROM commerce_webhook_events').get().n,before);
  const event={id:'evt_received',type:'checkout.session.completed',livemode:false,data:{object:bundleSession}};
  await registerWebhookEvent({env,event,payloadSha256:await sha256Hex(JSON.stringify(event))});
  assert.equal((await send(event.type,bundleSession,event.id)).status,200);
  assert.equal(sqlite.prepare("SELECT processing_status FROM commerce_webhook_events WHERE stripe_event_id='evt_received'").get().processing_status,'processed');
});
await test('active single products fulfill after verified payment',async()=>{
  for(const product of [...STRIPE_PRODUCT_REGISTRY,...additions].filter(p=>p.active&&!p.productId.includes('BUNDLE'))){
    const beforeCalls=stripeCalls.length,beforeOrders=sqlite.prepare('SELECT COUNT(*) n FROM commerce_checkout_attempts').get().n;
    const response=await commerceApi(context({productId:product.productId}),'checkout');
    if(['COM-READING-TAROT-FULL','COM-READING-ICHING-FULL'].includes(product.productId)){
      assert.equal(product.checkoutBlockedReason,'SYMBOLIC_PAID_LLM_REVIEW_REQUIRED');
      assert.equal(product.currency,'MYR');
      assert.equal(product.amountMinor,product.productId==='COM-READING-TAROT-FULL'?1900:3900);
      assert.equal(response.status,503,product.productId);
      assert.equal((await response.json()).error,'SYMBOLIC_PAID_LLM_REVIEW_REQUIRED');
      assert.equal(stripeCalls.length,beforeCalls,'Unadmitted Symbolic product must not call Stripe');
      assert.equal(sqlite.prepare('SELECT COUNT(*) n FROM commerce_checkout_attempts').get().n,beforeOrders,'Unadmitted Symbolic product must not create an order');
      continue;
    }
    if(product.checkoutBlockedReason==='BOOK_LANGUAGE_VERSION_REQUIRED'||product.requiresBookPdfReadiness||product.category==='BOOK'&&!product.baseProductId){
      assert.equal(response.status,503,product.productId);
      const error=(await response.json()).error;
      assert.equal(error,additions.includes(product)?'book_pdf_delivery_not_ready':product.requiresBookPdfReadiness?'book_pdf_source_unconfigured':'BOOK_LANGUAGE_VERSION_REQUIRED');
      assert.equal(stripeCalls.length,beforeCalls,'Unavailable language PDF must not call Stripe');
      assert.equal(sqlite.prepare('SELECT COUNT(*) n FROM commerce_checkout_attempts').get().n,beforeOrders);
      continue;
    }
    if(product.productId==='COM-REPORT-FINANCIAL-FULL'){
      assert.equal(response.status,503);
      assert.equal((await response.json()).error,'FINANCE_RM69_DELIVERY_ADMISSION_REQUIRED');
      assert.equal(stripeCalls.length,beforeCalls,'Unbound RM69 product must not call Stripe');
      assert.equal(sqlite.prepare('SELECT COUNT(*) n FROM commerce_checkout_attempts').get().n,beforeOrders,'Unbound RM69 product must not create an order');
      continue;
    }
    if(product.productId==='COM-REPORT-PROFILE-FULL'){
      assert.equal(product.catalogVisible,false);
      assert.equal(product.commercialState,'LEGACY_HISTORY_ONLY');
      assert.equal(product.checkoutBlockedReason,'PERSONAL_EVIDENCE_MEMBERSHIP_NOT_STANDALONE');
      assert.equal(response.status,503,product.productId);
      assert.equal((await response.json()).error,'PERSONAL_EVIDENCE_MEMBERSHIP_NOT_STANDALONE');
      assert.equal(stripeCalls.length,beforeCalls,'Standalone Profile must not call Stripe');
      assert.equal(sqlite.prepare('SELECT COUNT(*) n FROM commerce_checkout_attempts').get().n,beforeOrders,'Standalone Profile must not create an order');
      continue;
    }
    if(product.productId==='COM-REPORT-ECR-FULL'){
      assert.equal(product.checkoutBlockedReason,'COMMERCE_PRODUCT_RETIRED');
      assert.equal(product.catalogVisible,false);
      assert.equal(response.status,410);
      assert.equal((await response.json()).error,'COMMERCE_PRODUCT_RETIRED');
      assert.equal(stripeCalls.length,beforeCalls);
      assert.equal(sqlite.prepare('SELECT COUNT(*) n FROM commerce_checkout_attempts').get().n,beforeOrders);
      continue;
    }
    if(product.checkoutBlockedReason==='COMMERCE_PRODUCT_RETIRED'){
      assert.equal(product.productId,'COM-WILL-WRITING');
      assert.equal(product.catalogVisible,false);
      assert.equal(response.status,410,product.productId);
      assert.equal((await response.json()).error,'COMMERCE_PRODUCT_RETIRED');
      assert.equal(stripeCalls.length,beforeCalls,'Retired Will must not call Stripe');
      assert.equal(sqlite.prepare('SELECT COUNT(*) n FROM commerce_checkout_attempts').get().n,beforeOrders,'Retired Will must not create an order');
      continue;
    }
    if(isLanguageReport(product)&&resolveReportProduct(reportContractId(product.productId)).newPurchaseDefault===false){
      assert.equal(response.status,422,product.productId);assert.equal((await response.json()).error,'PWS_REPORT_LEGACY_NEW_PURCHASE_DISABLED');
      assert.equal(stripeCalls.length,beforeCalls);assert.equal(sqlite.prepare('SELECT COUNT(*) n FROM commerce_checkout_attempts').get().n,beforeOrders);
      continue;
    }
    const reportCapability=fiveMethodReportCapability(product.productId,env);
    if(reportCapability){
      assert.equal(reportCapability.setupAvailable,false,'offline fixture must not admit report sales');
      assert.equal(response.status,409,product.productId);
      assert.equal((await response.json()).error,reportCapability.blockedReason);
      assert.equal(stripeCalls.length,beforeCalls+1,'every QA checkout verifies its exact Price before report capability rejection');assert.equal(stripeCalls.at(-1).pathname,'/v1/prices/'+product.qaPriceId,'unadmitted report permits only its registered Price read');
      assert.equal(sqlite.prepare('SELECT COUNT(*) n FROM commerce_checkout_attempts').get().n,beforeOrders,'unadmitted report must not create an order');
      continue;
    }
    assert.equal(response.status,201,product.productId);
    const session=[...sessions.values()].at(-1);session.payment_status='paid';assert.equal((await send('checkout.session.completed',session)).status,200);
  }
  assert.equal(stripeCalls.filter(x=>x.pathname==='/v1/customers').length,1);
  const account=await commerceAccountProjection(env,identity.userId);
  assert.deepEqual(account.services.map(s=>s.productId).sort(),[
    'COM-SERVICE-NATURAL-HEALER','COM-SERVICE-CASH-FLOW-GAME',
    'COM-SERVICE-FINANCIAL-CONSULTATION'
  ].sort());assert(account.services.every(s=>s.state==='INTAKE_REQUIRED'));
  assert.equal(account.services.find(s=>s.productId.includes('CASH-FLOW')).durationMinutes,120);
  assert.equal(account.services.find(s=>s.productId.includes('NATURAL')).modality,'UNDECIDED');
  assert.equal(account.subscriptions[0].accessGranted,false);
});
await test('subscription created is not entitlement; invoice activates; cancellation retains only paid interval; terminal status denies',async()=>{
  const sub=[...subscriptions.values()][0],price=sub.items.data[0].price;
  const invoice={id:'in_fixture',subscription:sub.id,customer:sub.customer,status:'paid',paid:true,amount_paid:qaMonthly.unit_amount,currency:'myr',lines:{data:[{price,quantity:1,period:{start:sub.items.data[0].current_period_end-2592000,end:sub.items.data[0].current_period_end}}]}};
  assert.equal((await send('invoice.paid',invoice)).status,200);
  assert.equal((await commerceAccountProjection(env,identity.userId)).subscriptions[0].accessGranted,true);
  sub.cancel_at_period_end=true;await send('customer.subscription.updated',sub);
  assert.equal((await commerceAccountProjection(env,identity.userId)).subscriptions[0].accessGranted,true);
  assert.equal((await commerceAccountProjection(env,identity.userId,()=>Date.now()+3000000000)).subscriptions[0].accessGranted,false);
  for(const status of ['past_due','unpaid','canceled']){sub.status=status;await send('customer.subscription.updated',sub);assert.equal((await commerceAccountProjection(env,identity.userId)).subscriptions[0].accessGranted,false);}
});
await test('partial/full refunds recorded with review; permanent rights not silently revoked',async()=>{
  for(const amount of [1000,bundleSession.amount_total]){
    assert.equal((await send('charge.refunded',{payment_intent:bundleSession.payment_intent,amount_refunded:amount,currency:'myr'})).status,200);
    const current=(await commerceAccountProjection(env,identity.userId)).orders.find(o=>o.orderId===bundleOrder);
    assert.equal(current.state,amount<bundleSession.amount_total?'PARTIALLY_REFUNDED':'REFUNDED');
  }
  const account=await commerceAccountProjection(env,identity.userId);assert.equal(account.orders.find(o=>o.orderId===bundleOrder).state,'REFUNDED');assert(account.entitlements.some(x=>x.entitlementCode==='REPORT_BAZI_FULL'));
});
await test('provider price mismatch is review-required without grants; portal cannot select another customer',async()=>{
  const response=await commerceApi(context({productId:'COM-REPORT-BUNDLE-3',selectedProducts:standardBundleProducts().slice(0,3)}),'checkout');assert.equal(response.status,201);
  const session=[...sessions.values()].at(-1);session.payment_status='paid';session.line_items.data[0].price.id='price_wrong';
  const before=(await commerceAccountProjection(env,identity.userId)).entitlements.length;
  assert.equal((await (await send('checkout.session.completed',session)).json()).eventStatus,'review_required');
  assert.equal((await commerceAccountProjection(env,identity.userId)).entitlements.length,before);
  assert.equal((await commerceApi(context({customer:'cus_other'}),'portal')).status,422);
});
await test('temporary DB failure returns 503; failed event retry succeeds without duplicate rights',async()=>{
  // Exercise settlement retry on an eligible fixture, without admitting HD sales.
  assert.equal((await commerceApi(context({productId:'COM-REPORT-CROSS-FULL'}),'checkout')).status,201);
  const session=[...sessions.values()].at(-1);session.payment_status='paid';let fail=true;
  env.RUNTIME_DB={...db,prepare(sql){if(fail&&sql.includes('INSERT OR IGNORE INTO commerce_purchases')){fail=false;throw new Error('fixture temporary database error');}return db.prepare(sql);}};
  try{assert.equal((await send('checkout.session.completed',session,'evt_retrydb')).status,503);assert.equal(sqlite.prepare("SELECT processing_status FROM commerce_webhook_events WHERE stripe_event_id='evt_retrydb'").get().processing_status,'failed');assert.equal((await send('checkout.session.completed',session,'evt_retrydb')).status,200);}finally{env.RUNTIME_DB=db;}
  const count=sqlite.prepare('SELECT COUNT(*) n FROM digital_entitlements WHERE purchase_id=?').get('pur_'+session.metadata.order_id).n;assert.equal(count,1);
});
await test('expiration/payment failure do not grant; protected book access is account-bound',async()=>{
  assert.equal((await commerceApi(context({productId:'COM-REPORT-CROSS-FULL'}),'checkout')).status,201);
  const session=[...sessions.values()].at(-1);await send('checkout.session.expired',session);await send('checkout.session.async_payment_failed',session);
  assert.equal(sqlite.prepare('SELECT COUNT(*) n FROM digital_entitlements WHERE purchase_id=?').get('pur_'+session.metadata.order_id).n,0);
  // Reopen an explicitly historical paid fixture, rather than buying a retired
  // work-only SKU through today's guarded Checkout. All three persisted owners
  // are bound consistently; this never issues a production entitlement.
  sqlite.prepare("UPDATE commerce_checkout_attempts SET product_id='COM-BOOK-05',customer_id=?,environment='QA',order_state='FULFILLED' WHERE checkout_attempt_id='legacy'").run(identity.userId);
  sqlite.prepare("UPDATE commerce_purchases SET product_id='COM-BOOK-05',customer_id=? WHERE purchase_id='legacy'").run(identity.userId);
  sqlite.prepare("UPDATE digital_entitlements SET product_id='COM-BOOK-05',customer_id=?,watermark_status='ready',watermarked_object_key='private/legacy-book-owner.pdf' WHERE entitlement_id='legacy'").run(identity.userId);
  const download=(productId,userId=identity.userId)=>commerceApi(context({}, {
    data:{symbolicAccountIdentity:{...identity,userId}},
    request:new Request('https://phios.test/api/commerce-book-download',{method:'POST',headers:{origin:'https://phios.test','content-type':'application/json'},body:JSON.stringify({productId})})
  }),'book-download');
  assert.equal((await download('COM-BOOK-05','other')).status,403);
  assert.equal((await download('COM-BOOK-05')).status,200);
  assert.equal((await download('COM-BOOK-01')).status,403,'No new work-only Book I entitlement was purchased');
});
await test('unknown order or absent metadata records terminal review without granting',async()=>{
  const before=(await commerceAccountProjection(env,identity.userId)).entitlements.length;
  const response=await send('checkout.session.completed',{id:'cs_test_unknown',livemode:false,metadata:{}});
  assert.equal(response.status,200);assert.equal((await response.json()).eventStatus,'review_required');
  assert.equal((await commerceAccountProjection(env,identity.userId)).entitlements.length,before);
});
await test('bilingual bundle settlement persists one language across every child and blocks tampered provider price',async()=>{
 for(const [productId,count,total] of [['COM-REPORT-BUNDLE-2',2,16900],['COM-REPORT-BUNDLE-3',3,22900]]){
  const selectedProducts=standardBundleProducts().slice(0,count);
  const r=await commerceApi(context({productId,selectedProducts,reportLanguageMode:'BILINGUAL',reportLocale:'bilingual'}),'checkout');assert.equal(r.status,201);const result=await r.json();
  const session=[...sessions.values()].find(s=>s.metadata.order_id===result.orderId);assert.equal(session.amount_total,total);session.payment_status='paid';
  assert.equal((await send('checkout.session.completed',session)).status,200);
  for(const child of selectedProducts){const owned=await ownedReportPresentation(env,identity.userId,child);assert.equal(owned.reportPresentation.reportLocale,'bilingual');}
  assert.equal(sqlite.prepare('SELECT amount_minor FROM commerce_purchases WHERE checkout_attempt_id=?').get(result.orderId).amount_minor,total);
 }
 const r=await commerceApi(context({productId:'COM-REPORT-BUNDLE-2',selectedProducts:standardBundleProducts().slice(0,2),reportLanguageMode:'BILINGUAL',reportLocale:'bilingual'}),'checkout');assert.equal(r.status,201);const result=await r.json();const session=[...sessions.values()].find(s=>s.metadata.order_id===result.orderId);session.line_items.data[1].price.unit_amount=1;session.payment_status='paid';
 const invalid=await send('checkout.session.completed',session);assert.equal((await invalid.json()).eventStatus,'review_required');
 assert.equal(sqlite.prepare('SELECT COUNT(*) n FROM commerce_purchases WHERE checkout_attempt_id=?').get(result.orderId).n,0);
});
await test('bundle language policy: six totals, order-level modifier, browser totals ignored',async()=>{
 for(const [suffix,count,base,total] of [['2',2,15900,16900],['3',3,21900,22900]])for(const bilingual of [false,true]){
  const productId=`COM-REPORT-BUNDLE-${suffix}`,selectedProducts=standardBundleProducts().slice(0,count);
  const response=await commerceApi(context({productId,selectedProducts,reportLanguageMode:bilingual?'BILINGUAL':'SINGLE',reportLocale:bilingual?'bilingual':'en',amount:1,surcharge:1,total:16900}),'checkout');
  assert.equal(response.status,201);const {orderId}=await response.json();
  const order=sqlite.prepare('SELECT * FROM commerce_checkout_attempts WHERE checkout_attempt_id=?').get(orderId);
  const quote=JSON.parse(order.context_json).reportPresentation;
  assert.equal(quote.baseAmountMinor,base);assert.equal(quote.amountMinor,bilingual?total:base);assert.equal(order.amount_minor,quote.amountMinor);
  assert.equal(quote.surchargeAmountMinor,bilingual?total-base:0);assert.deepEqual(JSON.parse(order.selected_products_json),[...selectedProducts].sort());
  const session=[...sessions.values()].find(s=>s.metadata.order_id===orderId);assert.equal(session.amount_total,quote.amountMinor);
  assert.equal(session.line_items.data.length,bilingual?2:1);if(bilingual)assert.equal(session.line_items.data[1].quantity,1);
 }
 assert.throws(()=>quoteReportPresentation('BUNDLE_5PLUS',{reportLanguageMode:'BILINGUAL',reportLocale:'bilingual'},['BAZI_FULL_REPORT','ZIWEI_FULL_REPORT','ASTROLOGY_FULL_REPORT','PROFILE_FULL_REPORT','NUMEROLOGY_FULL_REPORT','ECR_FULL_REPORT']),/PWS_REPORT_SELECTION_COUNT|PWS_REPORT_SELECTION_INELIGIBLE|PWS_REPORT_PRODUCT_NOT_FOUND/);
 const legacy=quoteReportPresentation('BUNDLE_2',{reportLanguageMode:'BILINGUAL',reportLocale:'bilingual'},['BAZI_FULL_REPORT','ZIWEI_FULL_REPORT'],'REPORT-LANGUAGE-R2-2026-09-20-CORRECTED');
 const product=STRIPE_PRODUCT_REGISTRY.find(p=>p.productId==='COM-REPORT-BUNDLE-2');
 const legacyOrder={context_json:JSON.stringify({reportPresentation:legacy}),selected_products_json:JSON.stringify(['COM-REPORT-BAZI-FULL','COM-REPORT-ZIWEI-FULL']),amount_minor:6900};
 assert.equal(validateOrderReportPresentation(product,legacyOrder).amountMinor,6900);
 const altered={...legacy,pricingVersion:'UNKNOWN'};assert.throws(()=>validateOrderReportPresentation(product,{...legacyOrder,context_json:JSON.stringify({reportPresentation:altered})}));
});
fs.mkdirSync('docs/qa/commerce-stripe-r1',{recursive:true});
fs.writeFileSync('docs/qa/commerce-stripe-r1/machine-results.json',JSON.stringify({work:'COM-STRIPE-R1',status:'PASS',cases,executionScope:isolatedCheckoutFixture?'LOCAL_SYNTHETIC_PRICE_BINDINGS_NETWORK_DISABLED':'LOCAL_FIXTURES',realQaReadiness:isolatedCheckoutFixture?'OWNER_CONFIRMED_SANDBOX_READBACK_NOT_RUN':'NOT_VERIFIED',providerEndToEnd:'NOT_RUN',humanReview:'PENDING',liveOperations:'NOT_EXECUTED'},null,2)+'\n');
sqlite.close();console.log(`COM-STRIPE-R1: ${cases.length} machine groups PASS (local fixtures; provider E2E NOT_RUN).`);
