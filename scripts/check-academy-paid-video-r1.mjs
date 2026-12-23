import {commerceProductName} from '../assets/customer-ui/js/surfaces/commerce-product-visuals.js';
import preparation from '../content/academy/academy-learning-runtime/registries/academy-commerce-proposals-v1.json';
import fs from 'node:fs';import path from 'node:path';import assert from 'node:assert/strict';import{DatabaseSync}from'node:sqlite';import{spawnSync}from'node:child_process';import{EncryptJWT}from'jose';
import catalog from '../content/academy/academy-learning-runtime/registries/video-catalog-presentation-v1.json';
import{createSqliteD1Adapter,loadRuntimeMigrations}from'./runtime-migration-loader.mjs';import{applyRuntimeMigrations}from'../functions/runtime/migrations/migration-runner.js';
import{createCommerceOrder,attachCommerceCheckout,bindCommerceCustomer}from'../functions/commerce/book-commerce-store.js';
import{STRIPE_PRODUCT_REGISTRY,commerceProduct}from'../functions/pws/commercial/stripe-product-registry.js';import{commerceApi}from'../functions/commerce/commerce-stripe-api.js';import{onRequestPost as webhook}from'../functions/api/stripe-webhook.js';import{createStripeTestSignature}from'../functions/commerce/stripe-client.js';import{authenticate,digest}from'../functions/account/oidc-auth.js';import{ownedAcademyCourses,academyPrivateVideo,academyCheckoutBinding}from'../functions/academy/paid-course-access.js';import{onRequest as videoApi}from'../functions/api/academy-video.js';import{onRequest as learningApi}from'../functions/api/academy-learning.js';
const out=process.env.PHIOS_ACADEMY_TEST_OUTPUT||'artifacts/academy-paid-r1-local';fs.mkdirSync(out,{recursive:true});const file=path.resolve(out,'synthetic-only.sqlite');if(!process.argv.includes('--read-existing')){for(const suffix of['','-wal','-shm']){if(fs.existsSync(file+suffix))fs.unlinkSync(file+suffix);}}
const sqlite=new DatabaseSync(file),db=createSqliteD1Adapter(sqlite);const env={RUNTIME_DB:db,STRIPE_ENVIRONMENT:'LIVE',STRIPE_SECRET_KEY:'sk_live_SYNTHETIC_NOT_A_REAL_KEY',PHIOS_COMMERCE_LIVE_ENABLED:'true',STRIPE_WEBHOOK_SECRET:'whsec_SYNTHETIC_NOT_A_REAL_SECRET',AUTH_PROVIDER:'auth0',AUTH_CLIENT_ID:'SYNTHETIC_LOCAL_ONLY',AUTH_CLIENT_SECRET:'SYNTHETIC_LOCAL_ONLY',AUTH_SESSION_SECRET:'SYNTHETIC_LOCAL_ONLY_32_CHARACTERS_MINIMUM',AUTH_ISSUER:'https://identity.synthetic.test/'};
const now=Math.floor(Date.now()/1000),encoder=new TextEncoder();async function context(uid='synthetic_learner_a',query='',method='GET',extra={}){const key=new Uint8Array(await crypto.subtle.digest('SHA-256',encoder.encode(`session\0${env.AUTH_ISSUER}\0${env.AUTH_CLIENT_ID}\0https://phios.test\0${env.AUTH_SESSION_SECRET}`))),token=await new EncryptJWT({uid,sid:'synthetic-session-'+uid}).setProtectedHeader({alg:'dir',enc:'A256GCM'}).setIssuer(env.AUTH_ISSUER).setAudience('https://phios.test').setIssuedAt().setExpirationTime(now+3600).encrypt(key),c={env,request:new Request('https://phios.test/api/academy-video'+query,{method,headers:{cookie:'__Host-phios-session='+token,...extra}}),data:{}};const identity=await authenticate(c);if(identity)c.data.symbolicAccountIdentity=identity;return c;}
if(process.argv.includes('--read-existing')){const rows=await ownedAcademyCourses(await context());assert.equal(rows.length,9);console.log(JSON.stringify({newProcess:true,persistentPurchasedCourses:rows.length,grantsCreated:0}));sqlite.close();process.exit(0);}
await applyRuntimeMigrations({db,migrations:loadRuntimeMigrations(process.cwd()).migrations});for(const uid of['synthetic_learner_a','synthetic_learner_b']){sqlite.prepare("INSERT INTO users(user_id,status,created_at,updated_at) VALUES(?,'active',?,?)").run(uid,new Date().toISOString(),new Date().toISOString());sqlite.prepare('INSERT INTO account_verified_sessions(session_hash,user_id,issuer,expires_at,created_at)VALUES(?,?,?,?,?)').run(await digest('synthetic-session-'+uid),uid,env.AUTH_ISSUER,now+3600,now);}
const checks=[],sessions=new Map();let fixtureReads=0,externalCalls=0,eventSeq=0;globalThis.fetch=async()=>{externalCalls++;throw Error('EXTERNAL_NETWORK_FORBIDDEN');};
const fetcher=async(url)=>{fixtureReads++;const name=new URL(url).pathname.split('/').at(-1),s=sessions.get(name);assert(s,'UNEXPECTED_SYNTHETIC_STRIPE_READ');return Response.json(s);};async function send(type,s,eventId='evt_Academy'+(++eventSeq)){const body=JSON.stringify({id:eventId,type,livemode:true,data:{object:s}}),signature=await createStripeTestSignature(body,env.STRIPE_WEBHOOK_SECRET,Math.floor(Date.now()/1000));return webhook({env,fetch:fetcher,request:new Request('https://phios.test/api/stripe-webhook',{method:'POST',headers:{'stripe-signature':signature},body})});}
const paid=catalog.items.filter(c=>c.access==='PAID');assert.equal(paid.length,9);assert.equal(catalog.items.filter(c=>c.access==='FREE').length,61);const prior=JSON.parse(fs.readFileSync('content/academy/academy-learning-runtime/registries/academy-commerce-proposals-v1.json','utf8'));
// The original registration is hidden. The later bilingual projection lists
// courses without granting language rights or enabling checkout.
const registration=fs.readFileSync('functions/pws/commercial/stripe-product-registry.js','utf8');
const originalRows=JSON.parse(registration.split('// Catalog visibility and sale remain closed')[1].split('rows.push(...')[1].split(']);')[0]+']');
assert.equal(originalRows.length,9);
for(const c of paid){const p=commerceProduct(c.commerceProductCode),r=prior.proposals.find(r=>r.courseId===c.id);assert.equal(p.category,'ACADEMY');assert.equal(commerceProductName({productId:p.productId,title:p.productId},'en'),c.titleEn);assert.equal(commerceProductName({productId:p.productId,title:p.productId},'zh-Hans'),c.titleZh);assert.equal(p.liveProductId,r.liveProductId);assert.equal(p.livePriceId,r.livePriceId);assert.equal(p.amountMinor,c.salesAmountMinor);assert.equal(p.billingType,'ONE_TIME');assert.equal(p.qaPriceId,null);assert.equal(originalRows.find(row=>row.productId===p.productId).catalogVisible,false);
 assert.equal(p.catalogVisible,p.productId!=='COM-ACADEMY-ECR-BASIC');
 assert.equal(p.title,c.titleEn);
 assert.equal(p.titleZh,c.titleZh);
 assert.equal(c.checkoutEnabled,false);
 assert.equal(p.checkoutBlockedReason,p.productId==='COM-ACADEMY-ECR-BASIC'?'COMMERCE_PRODUCT_RETIRED':'ACADEMY_VIDEO_RELEASE_REQUIRED');}
checks.push('nine exact Live bindings / QA IDs not borrowed / 61 free courses after 11 approved retirements');
const fresh=await context();assert.equal(fresh.data.symbolicAccountIdentity.authenticated,true);assert.equal((await learningApi({...fresh,data:{}})).status,401);assert.equal((await videoApi({...fresh,data:{}})).status,401);checks.push('actual Native JWE plus SQL session authentication; anonymous endpoints reject');
for(const c of paid){const before=sqlite.prepare('SELECT total_changes() n').get().n;
 assert.equal(c.languageEntitlementStatus,'OWNER_CONFIRMED');
 assert.equal(c.languageEntitlementMode,'SINGLE');
 assert.deepEqual([...c.includedVideoLocales].sort(),['en','zh-Hans']);
 for(const locale of c.includedVideoLocales){
  await assert.rejects(academyCheckoutBinding(env,c.id,locale),e=>e.code==='ACADEMY_VIDEO_RELEASE_REQUIRED'&&e.status===503);
 }
 const savedStatus=c.languageEntitlementStatus;
 try{
  c.languageEntitlementStatus='UNCONFIRMED';
  await assert.rejects(academyCheckoutBinding(env,c.id,'en'),e=>e.code==='ACADEMY_LANGUAGE_RIGHTS_NOT_CONFIRMED');
 }finally{c.languageEntitlementStatus=savedStatus;}
 const body={productId:c.commerceProductCode,acceptDigitalPolicy:true,courseLocale:'en',locale:'en'},res=await commerceApi({...fresh,request:new Request('https://phios.test/api/commerce-checkout',{method:'POST',headers:{origin:'https://phios.test','content-type':'application/json','idempotency-key':'synthetic-key-'+c.id},body:JSON.stringify(body)}),fetch:fetcher},'checkout');assert.equal(res.status,c.commerceProductCode==='COM-ACADEMY-ECR-BASIC'?410:503);assert.equal(sqlite.prepare('SELECT total_changes() n').get().n,before);}
checks.push('all nine refuse before order/Stripe when language and video are unready');
// Current public catalog and direct POST requests use the actual API with
// synthetic identities. No real provider, session, database or network.
const publicResponse=await commerceApi({...fresh,request:new Request('https://phios.test/api/commerce-catalog?currency=MYR')},'catalog');
assert.equal(publicResponse.status,200);
const projection=await publicResponse.json();
const visible=projection.products.filter(p=>p.category==='ACADEMY');
assert.deepEqual(visible.map(p=>p.productId).sort(),paid.map(c=>c.commerceProductCode).filter(id=>id!=='COM-ACADEMY-ECR-BASIC').sort());
for(const p of visible){
 assert.equal(p.checkoutAvailable,false);
 assert.equal(p.academyLanguageOffers.length,2);
 assert(p.academyLanguageOffers.every(o=>o.checkoutAvailable===false));
}
const hidden=STRIPE_PRODUCT_REGISTRY.filter(p=>p.catalogVisible===false&&p.active);
for(const id of ['COM-BOOK-8-EN','COM-BOOK-8-ZH']){
 assert(!projection.products.some(p=>p.productId===id));
 assert.throws(()=>commerceProduct(id),e=>e.code==='commerce_product_invalid');
}
assert.equal(hidden.filter(p=>!['COM-REPORT-ECR-FULL','COM-ACADEMY-ECR-BASIC'].includes(p.productId)).length,9);
assert.equal(hidden.length,11);
for(const p of hidden)assert(!projection.products.some(x=>x.productId===p.productId));
const noOrder=async (body,allowed,anonymous=false)=>{
 const writes=sqlite.prepare('SELECT total_changes() n').get().n,reads=fixtureReads;
 const request=new Request('https://phios.test/api/commerce-checkout',{method:'POST',
  headers:{origin:'https://phios.test','content-type':'application/json','idempotency-key':'synthetic-deny-'+body.productId},
  body:JSON.stringify({acceptDigitalPolicy:true,locale:'en',...body})});
 const res=await commerceApi({...fresh,request,data:anonymous?{}:fresh.data,fetch:fetcher},'checkout');
 assert(allowed.includes(res.status),body.productId+' unexpected status '+res.status);
 assert.equal(sqlite.prepare('SELECT total_changes() n').get().n,writes);
 assert.equal(fixtureReads,reads);
};
await noOrder({productId:'COM-ACADEMY-UNREGISTERED'},[422]);
await noOrder({productId:paid[0].commerceProductCode,courseLocale:'en'},[401],true);
await noOrder({productId:paid[0].commerceProductCode,courseLocale:'en',priceId:'price_SYNTHETIC_UNAUTHORIZED'},[422]);
for(const c of paid)await noOrder({productId:c.commerceProductCode,courseLocale:'zh-Hans'},[c.commerceProductCode==='COM-ACADEMY-ECR-BASIC'?410:503]);
for(const p of hidden){
 assert(p.checkoutBlockedReason);
 await noOrder({productId:p.productId},[p.checkoutBlockedReason==='COMMERCE_PRODUCT_RETIRED'?410:503]);
}
checks.push('R3 public catalog, hidden SKU exclusion and direct unauthorized POST refusal without writes or Stripe reads');
await bindCommerceCustomer(env,'synthetic_learner_a','cus_SyntheticAcademy');const orders=[];
for(const c of paid){const grant={version:'ACADEMY_PURCHASE_ACCESS_V1',courseId:c.id,mode:'SINGLE',locales:['en'],assetId:c.id+'-VIDEO-v1'},order=await createCommerceOrder({env,customerId:'synthetic_learner_a',productId:c.commerceProductCode,selectedProducts:[c.commerceProductCode],idempotencyKeyHash:'fixture-only-'+c.id,requestHash:'fixture-only-'+c.id,locale:'en',context:{academyAccess:grant}});const p=commerceProduct(c.commerceProductCode),session={id:'cs_Synthetic'+c.id.replaceAll('-',''),url:'https://checkout.stripe.com/SYNTHETIC',expires_at:now+3600,customer:'cus_SyntheticAcademy',livemode:true,payment_status:'unpaid',mode:'payment',currency:'myr',amount_total:p.amountMinor,payment_intent:'pi_Synthetic'+c.id.replaceAll('-',''),metadata:{order_id:order.checkout_attempt_id,commerce_product_id:p.productId,customer_id:order.customer_id,environment:'LIVE',schema_version:'COM-STRIPE-R1',selected_reports:order.selected_products_json},line_items:{has_more:false,data:[{quantity:1,price:{id:p.livePriceId}}]}};sessions.set(session.id,session);await attachCommerceCheckout(env,order,session);assert.equal((await send('checkout.session.completed',session)).status,200);assert.equal((await ownedAcademyCourses(await context())).some(r=>r.courseId===c.id),false);session.payment_status='paid';const event='evt_Paid'+c.id.replaceAll('-','');assert.equal((await send('checkout.session.async_payment_succeeded',session,event)).status,200);assert.equal((await send('checkout.session.async_payment_succeeded',session,event)).status,200);await Promise.all([send('checkout.session.completed',session),send('checkout.session.completed',session)]);orders.push({course:c,order,session});}
assert.equal(sqlite.prepare('SELECT count(*) n FROM digital_entitlements').get().n,9);assert.equal((await ownedAcademyCourses(await context())).length,9);assert.equal((await ownedAcademyCourses(await context('synthetic_learner_b'))).length,0);assert.equal(sqlite.prepare("SELECT count(*) n FROM digital_entitlements WHERE entitlement_code NOT LIKE 'ACADEMY_%'").get().n,0);checks.push('existing signed Webhook / delayed paid event / duplicate and concurrent events grant exactly nine course-only SQL rights');
const child=spawnSync(process.execPath,['--import','./scripts/lib/pages-json-import-preload.mjs','scripts/check-academy-paid-video-r1.mjs','--read-existing'],{encoding:'utf8',env:{...process.env,PHIOS_ACADEMY_TEST_OUTPUT:out}});assert.equal(child.status,0,child.stderr||child.stdout);checks.push('new process plus new Native session reopens nine persistent course rights');
const c=paid[0],saved=structuredClone(c),metadata={courseId:c.id,assetId:c.id+'-VIDEO-v1',publicationDecision:'OWNER_ACCEPTED_PRIVATE_VIDEO',versions:{en:{locale:'en',objectKey:'academy/'+c.id+'/en/v1/full.mp4',version:'v1',contentType:'video/mp4',sha256:'a'.repeat(64),bytes:16,durationSeconds:3,published:true}}};let r2reads=0;env.PHIOS_ACADEMY_PRIVATE_VIDEO_MANIFEST=JSON.stringify({[c.id]:metadata});env.MANUSCRIPTS={head:async key=>{assert.equal(key,metadata.versions.en.objectKey);return{size:16,etag:'synthetic-etag',httpMetadata:{contentType:'video/mp4'},customMetadata:{sha256:'a'.repeat(64),courseId:c.id,locale:'en'}};},get:async(key,opt)=>{r2reads++;assert.deepEqual(opt.onlyIf,{etagMatches:'synthetic-etag'});const bytes=new Uint8Array(16).fill(1),range=opt.range;return{body:range?bytes.slice(range.offset,range.offset+range.length):bytes};}};
const offer=preparation.proposals.find(p=>p.courseId===c.id),savedTax=offer.taxStatus;
try{offer.taxStatus='OWNER_CONFIRMED';Object.assign(c,{checkoutEnabled:true,languageEntitlementStatus:'OWNER_CONFIRMED',languageEntitlementMode:'SINGLE',includedVideoLocales:['en'],videoPublicationDecision:'OWNER_ACCEPTED_PRIVATE_VIDEO',privateMediaRef:metadata.assetId});const query='?course='+c.id+'&locale=en';
await assert.rejects(academyCheckoutBinding({...env,STRIPE_ENVIRONMENT:'QA'},c.id,'en'),e=>e.code==='ACADEMY_LANGUAGE_PRICE_BINDING_REQUIRED');
const {registerHooks}=await import('node:module');
const fixtureUrl=new URL('../functions/academy/paid-course-access.js?synthetic-qa',import.meta.url).href;
const product=commerceProduct(c.commerceProductCode);
const price={environment:'QA',currency:'MYR',amountMinor:product.amountMinor,
 priceId:'price_SYNTHETICENMYR',stripeProductId:'prod_SYNTHETICQA',billingType:'ONE_TIME',
 verified:true,activeForNewPurchases:true,courseId:c.id,purchasedLocale:'en',
 languagePolicyVersion:'MULTILINGUAL-COMMERCIAL-ENTITLEMENT-R1'};
const fixtureProduct={...product,qaProductId:price.stripeProductId,courseLocalePriceBindings:{QA:{en:{MYR:[price]}}}};
const hook=registerHooks({resolve(spec,ctx,next){
 if(ctx.parentURL===fixtureUrl&&spec==='../pws/commercial/stripe-product-registry.js'){
  const code='const p='+JSON.stringify(fixtureProduct)+';export const commerceProduct=id=>{if(id!==p.productId)throw Error("fixture identity");return p}';
  return {shortCircuit:true,url:'data:text/javascript,'+encodeURIComponent(code)};
 }
 return next(spec,ctx);
}});
try{
 const qa=await import(fixtureUrl);
 const binding=await qa.academyCheckoutBinding({...env,STRIPE_ENVIRONMENT:'QA'},c.id,'en');
 assert.deepEqual(binding.locales,['en']);
 assert.equal(binding.priceId,price.priceId);
 assert.equal(binding.courseId,c.id);
 assert.equal(binding.currency,'MYR');
}finally{hook.deregister();}
const response=await academyPrivateVideo(await context(undefined,query,'GET',{range:'bytes=2-5'}));assert.equal(response.status,206);assert.equal(response.headers.get('content-range'),'bytes 2-5/16');assert.equal((await response.arrayBuffer()).byteLength,4);const suffix=await academyPrivateVideo(await context(undefined,query,'GET',{range:'bytes=-3'}));assert.equal(suffix.headers.get('content-range'),'bytes 13-15/16');assert.equal((await suffix.arrayBuffer()).byteLength,3);const clamped=await academyPrivateVideo(await context(undefined,query,'GET',{range:'bytes=0-9999'}));assert.equal(clamped.headers.get('content-range'),'bytes 0-15/16');assert.equal((await clamped.arrayBuffer()).byteLength,16);assert.equal(response.headers.get('cache-control'),'private, no-store');assert.equal((await academyPrivateVideo(await context(undefined,query,'HEAD'))).status,200);await assert.rejects(academyPrivateVideo(await context('synthetic_learner_b',query)),e=>e.code==='ACADEMY_VIDEO_NOT_OWNED');await assert.rejects(academyPrivateVideo(await context(undefined,query.replace('locale=en','locale=zh-Hans'))),e=>e.code==='ACADEMY_VIDEO_NOT_OWNED');await assert.rejects(academyPrivateVideo(await context(undefined,query,'GET',{range:'bytes=0-2,4-6'})),e=>e.status===416);await assert.rejects(academyPrivateVideo(await context(undefined,query+'&objectKey=public.mp4')),e=>e.status===422);checks.push('private binding / bounded, suffix and clamped Range / HEAD / wrong account / wrong language / arbitrary key / multi-range refusal');
const head=env.MANUSCRIPTS.head;env.MANUSCRIPTS.head=async()=>null;await assert.rejects(academyPrivateVideo(await context(undefined,query)),e=>e.code==='ACADEMY_MEDIA_NOT_READY');env.MANUSCRIPTS.head=head;metadata.versions.en.objectKey='https://public.test/video.mp4';env.PHIOS_ACADEMY_PRIVATE_VIDEO_MANIFEST=JSON.stringify({[c.id]:metadata});await assert.rejects(academyPrivateVideo(await context(undefined,query)),e=>e.code==='ACADEMY_MEDIA_NOT_READY');checks.push('missing object and public URL never provide paid playback');
}finally{offer.taxStatus=savedTax;Object.assign(c,saved);delete env.MANUSCRIPTS;delete env.PHIOS_ACADEMY_PRIVATE_VIDEO_MANIFEST;}
const first=orders[0];const refund={id:'ch_SyntheticRefund',livemode:true,payment_intent:first.session.payment_intent,amount:first.session.amount_total,amount_refunded:first.session.amount_total,refunded:true};assert.equal((await send('charge.refunded',refund)).status,200);assert.equal((await ownedAcademyCourses(await context())).length,8);sqlite.prepare("UPDATE digital_entitlements SET entitlement_status='revoked' WHERE product_id=?").run(paid[1].commerceProductCode);assert.equal((await ownedAcademyCourses(await context())).length,7);sqlite.prepare("UPDATE digital_entitlements SET expires_at='2000-01-01' WHERE product_id=?").run(paid[2].commerceProductCode);assert.equal((await ownedAcademyCourses(await context())).length,6);checks.push('original refund and persistent revoke/expiry remove access');
sqlite.prepare('UPDATE account_verified_sessions SET revoked_at=? WHERE user_id=?').run(now,'synthetic_learner_a');assert.equal((await learningApi(await context())).status,401);checks.push('revoked original session cannot reopen My Learning');assert.equal(externalCalls,0);sqlite.close();const result={checks,passed:checks.length,syntheticOnly:true,realVideoPlaybackValidated:false,realStripeOperations:0,providerCalls:0,externalNetworkCalls:externalCalls,fixtureStripeReadbacks:fixtureReads,privateR2RangeFixtureReads:r2reads,checkoutOpened:false,languageRightsAssumed:false};fs.writeFileSync(path.join(out,'RESULT.json'),JSON.stringify(result,null,2));console.log(JSON.stringify(result));
