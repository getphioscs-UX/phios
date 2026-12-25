import assert from 'node:assert/strict';import {test} from 'node:test';import {DatabaseSync} from 'node:sqlite';
import {createSqliteD1Adapter,loadRuntimeMigrations} from '../../scripts/runtime-migration-loader.mjs';
import {commerceProduct} from '../../functions/pws/commercial/stripe-product-registry.js';import {commerceStripeProduct} from '../../functions/commerce/commerce-environment.js';
import {ownedAcademyCourses,academyPrivateVideo,academyCheckoutBinding} from '../../functions/academy/paid-course-access.js';
import {verifyCommerceQaPrice} from '../../functions/commerce/stripe-client.js';
test('new Academy price binding is exact for course, language, currency and billing; generic shared price is insufficient',async()=>{
 const base={...commerceProduct('COM-ACADEMY-AST-BASIC'),qaProductId:'prod_SYNTHETICQA',courseLocalePriceBindings:{QA:{}}};
 for(const locale of ['en','zh-Hans']){base.courseLocalePriceBindings.QA[locale]={};for(const currency of ['USD','MYR'])base.courseLocalePriceBindings.QA[locale][currency]=[{environment:'QA',currency,amountMinor:currency==='USD'?1500:4900,priceId:'price_SYNTHETIC'+locale.replace('-','')+currency,stripeProductId:base.qaProductId,billingType:'ONE_TIME',verified:true,activeForNewPurchases:true,courseId:base.courseId,purchasedLocale:locale,languagePolicyVersion:'MULTILINGUAL-COMMERCIAL-ENTITLEMENT-R1'}];}
 const env={STRIPE_ENVIRONMENT:'QA',STRIPE_SECRET_KEY:'sk_test_synthetic_no_network'};
 for(const locale of ['en','zh-Hans'])for(const currency of ['USD','MYR']){const p=commerceStripeProduct(base,'QA',currency,{locale});assert.equal(p.purchasedCourseLocale,locale);const price={id:p.qaPriceId,product:p.qaProductId,currency:currency.toLowerCase(),unit_amount:p.amountMinor,active:true,livemode:false,type:'one_time',recurring:null,metadata:{commerce_product_id:p.productId,course_id:p.courseId,purchased_locale:locale}};await verifyCommerceQaPrice(env,p,async()=>Response.json(price));await assert.rejects(verifyCommerceQaPrice(env,p,async()=>Response.json({...price,metadata:{...price.metadata,purchased_locale:locale==='en'?'zh-Hans':'en'}})),/LANGUAGE_MISMATCH/);}
 assert.notEqual(commerceStripeProduct(base,'QA','USD',{locale:'en'}).qaPriceId,commerceStripeProduct(base,'QA','USD',{locale:'zh-Hans'}).qaPriceId);
 assert.throws(()=>commerceStripeProduct(base,'QA','USD',{locale:'fr'}),/LANGUAGE_PRICE_BINDING_REQUIRED/);
 assert.throws(()=>commerceStripeProduct({...commerceProduct(base.productId),courseLocalePriceBindings:{}},'LIVE','USD',{locale:'en'}),/LANGUAGE_PRICE_BINDING_REQUIRED/);
 await assert.rejects(academyCheckoutBinding({STRIPE_ENVIRONMENT:'QA'},base.courseId,'en',{currency:'USD'}),/VIDEO_RELEASE_REQUIRED/);
});
test('persistent Academy language rights merge separate purchases, retain legacy bilingual, and revoke only refunded purchase',async()=>{
 const sql=new DatabaseSync(':memory:');try{for(const m of loadRuntimeMigrations(process.cwd()).migrations)sql.exec(m.sql);const env={RUNTIME_DB:createSqliteD1Adapter(sql),STRIPE_ENVIRONMENT:'QA'},now=new Date().toISOString();
 const course='AC-AST-BASIC',product='COM-ACADEMY-AST-BASIC',entitlement='ACADEMY_AST_BASIC_VIDEO';
 sql.prepare("INSERT INTO commerce_products(product_id,product_version,title,language,format,currency,amount_minor,source_object_key,created_at,updated_at) VALUES(?,'fixture','Synthetic Academy','bilingual','PRIVATE_VIDEO_ACCESS','MYR',4900,'',?,?)").run(product,now,now);
 function add(id,locales,mode='SINGLE'){const grant={version:'ACADEMY_PURCHASE_ACCESS_V1',courseId:course,mode,locales,assetId:course+'-VIDEO-v1'};sql.prepare("INSERT INTO commerce_checkout_attempts(checkout_attempt_id,product_id,idempotency_key_hash,status,locale,created_at,updated_at,customer_id,order_state,amount_minor,currency,environment,context_json) VALUES(?,?,?,'paid',?,?,?,'owner','FULFILLED',4900,'MYR','QA',?)").run('ord_'+id,product,id,locales[0],now,now,JSON.stringify({academyAccess:grant}));sql.prepare("INSERT INTO commerce_purchases(purchase_id,product_id,checkout_attempt_id,stripe_checkout_session_id,currency,amount_minor,purchase_state,customer_id,created_at,updated_at) VALUES(?,?,?,?,'MYR',4900,'purchased','owner',?,?)").run('pur_'+id,product,'ord_'+id,'cs_test_'+id,now,now);sql.prepare("INSERT INTO digital_entitlements(entitlement_id,purchase_id,product_id,subject_hash,customer_id,entitlement_code,entitlement_status,granted_at,created_at,updated_at) VALUES(?,?,?,'fixture','owner',?,'active',?,?,?)").run('ent_'+id,'pur_'+id,product,entitlement,now,now,now);}
 const context=(who='owner',locale='en')=>({request:new Request('https://phios.test/api/academy-video?course='+course+'&locale='+locale),env,data:{symbolicAccountIdentity:{userId:who,providerId:'EXPLICIT_SYNTHETIC_TRUSTED_SERVER_UNIT_FIXTURE_NOT_AUTH0',authenticated:true,verified:true}}});
 add('en',['en']);assert.deepEqual((await ownedAcademyCourses(context()))[0].locales,['en']);await assert.rejects(academyPrivateVideo(context('owner','zh-Hans')),/NOT_OWNED/);assert.deepEqual(await ownedAcademyCourses(context('other')),[]);
 add('zh',['zh-Hans']);assert.deepEqual((await ownedAcademyCourses(context()))[0].locales,['en','zh-Hans']);sql.prepare("UPDATE digital_entitlements SET entitlement_status='refunded' WHERE purchase_id='pur_en'").run();sql.prepare("UPDATE commerce_purchases SET purchase_state='refunded' WHERE purchase_id='pur_en'").run();assert.deepEqual((await ownedAcademyCourses(context()))[0].locales,['zh-Hans']);await assert.rejects(academyPrivateVideo(context('owner','en')),/NOT_OWNED/);
 add('legacy',['en','zh-Hans'],'PUBLISHED_BILINGUAL');assert.deepEqual((await ownedAcademyCourses(context()))[0].locales,['en','zh-Hans']);assert.equal(sql.prepare("SELECT COUNT(*) n FROM commerce_purchases WHERE currency='MYR'").get().n,3);
 }finally{sql.close();}
});

test('R3 distinct Live course parents are pinned per locale and closed pending admission',()=>{
 const ids=new Set(),parents=new Set();
 for(const code of ['CROSS','ICHING','TAROT','HD','NUM','ZWR','BZR','AST']){
  const p=commerceProduct('COM-ACADEMY-'+code+'-BASIC');
  for(const locale of ['en','zh-Hans'])for(const currency of ['USD','MYR']){
   const entry=p.courseLocalePriceBindings.LIVE[locale][currency];
   const exact=commerceStripeProduct(p,'LIVE',currency,{locale});
   assert.equal(exact.qaPriceId,entry.priceId);
   assert.throws(()=>commerceStripeProduct({...p,courseLocalePriceBindings:{}},'LIVE',currency,{locale}),/LANGUAGE_PRICE_BINDING_REQUIRED/);
   assert.throws(()=>commerceStripeProduct({...p,courseLocaleParents:{LIVE:{en:p.liveProductId,'zh-Hans':p.liveProductId}}},'LIVE',currency,{locale}),/PARENT_CONFLICT/);
   const sale=commerceStripeProduct(p,'LIVE',currency,{locale,priceId:entry.priceId});
   assert.equal(sale.qaProductId,p.courseLocaleParents.LIVE[locale]);
   assert.equal(sale.amountMinor,p.currencyPrices[currency]);assert.equal(sale.billingType,'ONE_TIME');
   assert.throws(()=>commerceStripeProduct(p,'LIVE',currency,{locale:locale==='en'?'zh-Hans':'en',priceId:entry.priceId}),/LANGUAGE_PRICE_BINDING_REQUIRED/);
   assert.throws(()=>commerceStripeProduct(p,'QA',currency,{locale,priceId:entry.priceId}),/LANGUAGE_PRICE_BINDING_REQUIRED/);
   ids.add(entry.priceId);parents.add(sale.qaProductId);
  }
 }
 assert.equal(ids.size,32);assert.equal(parents.size,16);
});
