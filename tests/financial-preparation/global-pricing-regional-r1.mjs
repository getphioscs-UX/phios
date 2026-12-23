import assert from 'node:assert/strict';
import {test} from 'node:test';
import {GLOBAL_FIXED_MYR_USD,fixedUsdMinor,productSalesPrices} from '../../functions/pws/commercial/global-pricing-r1.js';
import {commerceStripeProduct,requireSalesCurrencyStorage} from '../../functions/commerce/commerce-environment.js';
import {commerceOrderProduct,commerceOrderEntitlements,commerceProduct} from '../../functions/pws/commercial/stripe-product-registry.js';
import {verifyMonthlyLivePrice,verifyCommerceQaPrice} from '../../functions/commerce/stripe-client.js';
import {requireBusinessProcessingRegion} from '../../functions/profile/business-data-processing-region-r1.js';
test('R3 monthly subscription preserves historical orders and rejects mismatched renewals',async()=>{
 const p=commerceProduct('COM-SUBSCRIPTION-MONTHLY');
 assert.equal(p.liveProductId,'prod_VUHoL62yNPfzV3');
 assert.deepEqual(p.currencyPrices,{USD:900,MYR:2900});
 assert(p.includedCapabilities.includes('REALITY_NAVIGATION'));
 for(const environment of ['QA','LIVE'])for(const currency of ['USD','MYR']){
  const sale=commerceStripeProduct(p,environment,currency);
  const order={environment,currency,product_id:p.productId,qa_price_id:sale.qaPriceId,amount_minor:sale.amountMinor};
  for(const amount_minor of [currency==='USD'?500:1900,sale.amountMinor]){
   const stored={...order,amount_minor};
   if(environment==='QA'&&amount_minor!==sale.amountMinor){
    assert.throws(()=>commerceOrderProduct(stored),/MISMATCH/);
    stored.qa_price_id=currency==='USD'?'price_1UnF0aBEKXJyHMkKYcOyEYee':'price_1UGr3lBEKXJyHMkKOuDD7NVR';
    assert.throws(()=>commerceOrderProduct({...stored,amount_minor:sale.amountMinor}),/MISMATCH/);
   }
   assert.equal(commerceOrderProduct(stored).amountMinor,amount_minor);
   assert.deepEqual(commerceOrderEntitlements(stored),[{productId:p.productId,entitlementCode:'PHIOS_MEMBERSHIP'}]);
  }
  assert.throws(()=>commerceOrderProduct({...order,qa_price_id:'price_wrong'}),/MISMATCH/);
  assert.throws(()=>commerceOrderProduct({...order,amount_minor:currency==='USD'?1900:6900}),/MISMATCH/);
  if(environment!=='LIVE')continue;
  const env={STRIPE_ENVIRONMENT:'LIVE',STRIPE_SECRET_KEY:'sk_live_synthetic_no_network',PHIOS_COMMERCE_LIVE_ENABLED:'true'};
  const live={id:sale.qaPriceId,product:p.liveProductId,active:true,livemode:true,currency:currency.toLowerCase(),unit_amount:sale.amountMinor,type:'recurring',recurring:{interval:'month',interval_count:1}};
  await verifyMonthlyLivePrice(env,sale,async()=>Response.json(live));
  for(const bad of [{active:false},{product:'prod_wrong'},{unit_amount:currency==='USD'?500:1900},{recurring:{interval:'year',interval_count:1}},{recurring:{interval:'month',interval_count:2}}])
   await assert.rejects(verifyMonthlyLivePrice(env,sale,async()=>Response.json({...live,...bad})),/MISMATCH/);
 }
 for(const sku of ['COM-REPORT-ECR-FULL','COM-ACADEMY-ECR-BASIC'])assert.equal(commerceProduct(sku).checkoutBlockedReason,'COMMERCE_PRODUCT_RETIRED');
});
test('fixed currencies preserve product identity and independently verify actual QA Price',async()=>{
 for(const [myr,usd] of Object.entries(GLOBAL_FIXED_MYR_USD))assert.equal(fixedUsdMinor(Number(myr)*100),usd*100);
 assert.equal(fixedUsdMinor(0),0);assert.throws(()=>fixedUsdMinor(9900),/GLOBAL_PRICE_MAPPING_REQUIRED/);
 const original=commerceProduct('COM-SUBSCRIPTION-MONTHLY'),usd=commerceStripeProduct(original,'QA','USD');
 assert.equal(usd.productId,original.productId);assert.equal(original.amountMinor,2900);assert.equal(usd.amountMinor,900);assert.equal(usd.currency,'USD');
 assert.deepEqual(commerceStripeProduct(usd,'QA','USD'),usd);const myr=commerceStripeProduct(usd,'QA','MYR');assert.equal(myr.amountMinor,2900);assert.equal(myr.qaPriceId,original.qaPriceId);
 const actual={id:usd.qaPriceId,product:usd.qaProductId,livemode:false,active:true,currency:'usd',unit_amount:900,type:'recurring',recurring:{interval:'month',interval_count:1}};
 const env={STRIPE_ENVIRONMENT:'QA',STRIPE_SECRET_KEY:'sk_test_synthetic_no_network'};let requests=0;
 const fetcher=async()=>{requests++;return Response.json(actual);};assert.equal((await verifyCommerceQaPrice(env,usd,fetcher)).currency,'usd');
 for(const patch of [{currency:'myr'},{unit_amount:500},{unit_amount:1900},{product:'prod_wrong'},{livemode:true},{recurring:{interval:'year'}},{active:false}])await assert.rejects(verifyCommerceQaPrice(env,usd,async()=>Response.json({...actual,...patch})),/binding/);
 assert.equal(requests,1);assert.equal(commerceStripeProduct(original,'LIVE','USD').amountMinor,900);
 assert.throws(()=>commerceStripeProduct(original,'QA','EUR'),/UNSUPPORTED/);
 assert.equal(productSalesPrices({...original,amountMinor:9900}).USD,null);
 assert.equal(commerceProduct('COM-WILL-WRITING').checkoutBlockedReason,'COMMERCE_PRODUCT_RETIRED');
});
test('candidate EU/US do not admit unverified global file processing',()=>{
 const now=Date.parse('2026-12-16T12:00:00Z'),head='a'.repeat(40),components=Object.fromEntries(['storage','execution','ocr','llm','database','queues','logs','cache','backups','thirdParties'].map(k=>[k,{status:'VERIFIED_IN_REGION',region:'EU',evidenceRef:'synthetic-evidence-only'}]));
 const record={schemaVersion:'BUSINESS_REGION_CHAIN_R1',region:'EU',approvedForProduction:true,ownerApprovalRef:'synthetic-owner-ref',legalBasisEvidenceRef:'synthetic-legal-ref',safeguardsEvidenceRef:'synthetic-safeguards-ref',verifiedAt:'2026-12-16T00:00:00Z',expiresAt:'2026-12-17T00:00:00Z',customerContentTrainingAllowed:false,erasureAfterExpiryAllowed:true,finalHead:head,components};
 const context=r=>({request:new Request('https://getphios.com/api/account-business-workspace'),env:{CF_PAGES_COMMIT_SHA:head,PHIOS_BUSINESS_REGION_CHAIN_JSON:JSON.stringify(r)}});
 assert.equal(requireBusinessProcessingRegion(context(record),{now}).region,'EU');
 for(const patch of [{region:'GLOBAL'},{approvedForProduction:false},{customerContentTrainingAllowed:true},{finalHead:'b'.repeat(40)},{expiresAt:'2026-12-15T00:00:00Z'},{components:{...components,backups:{...components.backups,region:'US'}}}])assert.throws(()=>requireBusinessProcessingRegion(context({...record,...patch}),{now}),/NOT_VERIFIED/);
 const expired={...record,expiresAt:'2026-12-15T00:00:00Z'};assert.equal(requireBusinessProcessingRegion(context(expired),{now,erasureOnly:true}).region,'EU');
 assert.throws(()=>requireBusinessProcessingRegion({request:new Request('https://getphios.com/'),env:{PHIOS_BUSINESS_LOCAL_SYNTHETIC_VALIDATION:'true',PHIOS_ENVIRONMENT:'local-test'}},{now}),/NOT_VERIFIED/);
});
import fs from 'node:fs';
import {DatabaseSync} from 'node:sqlite';
import {createSqliteD1Adapter,loadRuntimeMigrations} from '../../scripts/runtime-migration-loader.mjs';
import {createCommerceOrder,fulfillCommerceOrder,refundCommerceOrder} from '../../functions/commerce/book-commerce-store.js';
import {grantContinuityQuota,readContinuityQuota} from '../../functions/personal-reading/continuity/continuity-quota-d1.js';
import {createCommerceCheckoutSession} from '../../functions/commerce/stripe-client.js';
test('USD and legacy MYR purchases persist their own currency and same original period cap',async()=>{
 const sql=new DatabaseSync(':memory:');try{
 for(const m of loadRuntimeMigrations(process.cwd()).migrations)sql.exec(m.sql);
 sql.exec(fs.readFileSync('db/migration-candidates/0018_continuity_quota_units.sql','utf8'));
 sql.exec(fs.readFileSync('db/migration-candidates/0022_continuity_source_revocation.sql','utf8'));sql.prepare('INSERT INTO runtime_migration_history(version,name,file_name,checksum,applied_at) VALUES(?,?,?,?,?)').run(22,'continuity_source_revocation','db/migration-candidates/0022_continuity_source_revocation.sql','f226fc9f7243d95caf33051bff3f98a4c06f3c553d88f5aa725f20e44501c65d',new Date().toISOString());
 const env={RUNTIME_DB:createSqliteD1Adapter(sql),STRIPE_ENVIRONMENT:'QA',STRIPE_SECRET_KEY:'sk_test_synthetic_no_network',PHIOS_CONTINUITY_SOURCE_REVOCATION_VERSION:'CONTINUITY_SOURCE_REVOCATION_V22'};await assert.rejects(requireSalesCurrencyStorage(env,'USD'),/MIGRATION_REQUIRED/);await requireSalesCurrencyStorage(env,'MYR');const now=Date.now(),clock=()=>now,end=Math.floor(now/1000)+86400,start=end-90000,ts=new Date(now).toISOString();
 for(const currency of ['MYR','USD']){
  if(currency==='USD'){sql.exec('BEGIN IMMEDIATE');try{sql.exec(fs.readFileSync('db/migration-candidates/0024_global_sales_currency_r1.sql','utf8'));sql.exec('COMMIT');}catch(e){sql.exec('ROLLBACK');throw e;}assert.deepEqual(sql.prepare('PRAGMA foreign_key_check').all(),[]);assert.equal(sql.prepare("SELECT COUNT(*) n FROM commerce_purchases WHERE currency='MYR'").get().n,1);await requireSalesCurrencyStorage(env,'USD');}
  const owner='owner-'+currency,canonical=commerceProduct('COM-SUBSCRIPTION-MONTHLY'),selected=commerceStripeProduct(canonical,'QA',currency);
  const order=await createCommerceOrder({env,customerId:owner,productId:canonical.productId,selectedProducts:[],idempotencyKeyHash:'key-'+currency,requestHash:'request-'+currency,locale:'en',currency,clock});
  assert.equal(order.currency,currency);assert.equal(order.amount_minor,currency==='USD'?900:2900);assert.equal(order.qa_price_id,selected.qaPriceId);
  let body;await createCommerceCheckoutSession({env,product:selected,order,customerId:'cus_'+currency,origin:'https://phios.test',locale:'en',idempotencyKey:'checkout-'+currency,fetcher:async(url,opts)=>{body=new URLSearchParams(opts.body);return Response.json({id:'cs_test_'+currency,livemode:false});}});
  assert.equal(body.get('line_items[0][price]'),selected.qaPriceId);assert.equal(body.get('mode'),'subscription');
  await fulfillCommerceOrder({env,order,session:{id:'cs_test_'+currency,payment_status:'paid',payment_intent:null,customer:'cus_'+currency},clock});
  const purchase=sql.prepare('SELECT * FROM commerce_purchases WHERE checkout_attempt_id=?').get(order.checkout_attempt_id);assert.equal(purchase.currency,currency);assert.equal(purchase.amount_minor,selected.amountMinor);
  sql.prepare("UPDATE commerce_checkout_attempts SET order_state='FULFILLED' WHERE checkout_attempt_id=?").run(order.checkout_attempt_id);
  sql.prepare("INSERT INTO commerce_subscriptions(stripe_subscription_id,customer_id,order_id,stripe_customer_id,subscription_status,current_period_end,paid_until,cancel_at_period_end,last_invoice_id,updated_at) VALUES(?,?,?,?,'ACTIVE',?,?,0,?,?)").run('sub_'+currency,owner,order.checkout_attempt_id,'cus_'+currency,end,end,'in_'+currency,ts);
  const grant={ownerAccountId:owner,subscriptionId:'sub_'+currency,sourceId:'in_'+currency,kind:'INVOICE',purchaseId:purchase.purchase_id,periodStart:start,periodEnd:end};
  await grantContinuityQuota(env,grant,clock);await grantContinuityQuota(env,grant,clock);
  const quota=await readContinuityQuota(env,owner,clock);assert.equal(quota.units.length,1);assert.equal(quota.units[0].maximum_micro_usd,3000000);
  const charge={id:'ch_'+currency,payment_intent:'pi_'+currency,invoice:'in_'+currency,customer:'cus_'+currency,currency:currency.toLowerCase(),amount:selected.amountMinor,amount_refunded:selected.amountMinor,refunded:true};
  const refunded=await refundCommerceOrder(env,charge,{fetcher:async()=>{throw Error('UNEXPECTED_NETWORK');}});assert.equal(refunded.sourceRevoked,true);assert.equal((await readContinuityQuota(env,owner,clock)).units.length,0);assert.equal((await refundCommerceOrder(env,charge)).replay,true);

 }
 assert.equal(sql.prepare('SELECT COUNT(*) n FROM provider_product_cost_entries').get().n,0);
 }finally{sql.close();}
});


import {commerceApi} from '../../functions/commerce/commerce-stripe-api.js';
test('USD catalogue exposes fixed prices but preserves unready storage and product gates',async()=>{
 const response=await commerceApi({request:new Request('https://getphios.com/api/commerce-catalog?currency=USD'),env:{STRIPE_ENVIRONMENT:'QA'}},'catalog');
 assert.equal(response.status,200);const data=await response.json();assert.equal(data.salesCurrency,'USD');
 const member=data.products.find(p=>p.productId==='COM-SUBSCRIPTION-MONTHLY');assert.equal(member.currency,'USD');assert.equal(member.amountMinor,900);assert.equal(member.checkoutAvailable,false);
 assert.equal(data.products.some(p=>Object.hasOwn(p,'currencyPriceBindings')),false);assert.equal(data.products.filter(p=>p.category==='ACADEMY').length,8);assert(!data.products.some(p=>['COM-REPORT-ECR-FULL','COM-ACADEMY-ECR-BASIC'].includes(p.productId)));for(const p of data.products.filter(p=>p.category==='ACADEMY')){assert.equal(p.academyLanguageOffers.length,2);assert(p.titleZh);assert.equal(p.academyLanguageOffers.every(o=>o.checkoutAvailable===false),true);}
 for(const p of data.products)assert.equal(p.checkoutAvailable,false);
});
import {commerceReportQuote,validateOrderReportPresentation} from '../../functions/commerce/report-presentation.js';
import {quoteReportPresentation} from '../../functions/pws/commercial/report-successor-contract.js';
test('Financial optional language quotes and exact Checkout wire: USD19/22 and MYR69/79',async()=>{
 const canonical=commerceProduct('COM-REPORT-FINANCIAL-FULL');
 const qaUSD=commerceStripeProduct(canonical,'QA','USD');assert.equal(qaUSD.qaPriceId,'price_1UnIfiBEKXJyHMkKFnic8PlY');assert.equal(qaUSD.qaProductId,'prod_VHPtDLeg1UajcN');assert.equal(qaUSD.amountMinor,1900);
 const legacy=quoteReportPresentation('FINANCIAL_FULL_REPORT',{reportLanguageMode:'BILINGUAL',reportLocale:'bilingual'},[],'FINANCE-RM69-2026-10-20',true);assert.equal(legacy.amountMinor,6900);assert.equal(legacy.reportLanguageMode,'BILINGUAL');assert.deepEqual(validateOrderReportPresentation(canonical,{currency:'MYR',amount_minor:6900,context_json:JSON.stringify({reportPresentation:legacy}),selected_products_json:'[]'}),legacy);
 for(const currency of ['USD','MYR'])for(const bilingual of [false,true]){
  const product=commerceStripeProduct(canonical,'LIVE',currency),input={currency,reportLocale:bilingual?'bilingual':'en',reportLanguageMode:bilingual?'BILINGUAL':'SINGLE'},quote=commerceReportQuote(product,input);
  const expected=currency==='USD'?(bilingual?2200:1900):(bilingual?7900:6900);assert.equal(quote.amountMinor,expected);assert.equal(quote.surchargeAmountMinor,bilingual?(currency==='USD'?300:1000):0);
  const order={checkout_attempt_id:'ord_abcdef0123456789',customer_id:'synthetic-owner',selected_products_json:'[]',context_json:JSON.stringify({reportPresentation:quote}),currency,amount_minor:expected};assert.deepEqual(validateOrderReportPresentation(product,order),quote);
  let wire;await createCommerceCheckoutSession({env:{STRIPE_ENVIRONMENT:'LIVE',STRIPE_SECRET_KEY:'sk_live_synthetic_no_network',PHIOS_COMMERCE_LIVE_ENABLED:'true',PHIOS_D1_MAINTENANCE_MODE:'OFF',PHIOS_COMMERCE_LIVE_PRODUCTS_JSON:JSON.stringify([canonical.productId])},product,order,customerId:'cus_synthetic',origin:'https://phios.test',locale:'en',idempotencyKey:'synthetic-'+currency+bilingual,fetcher:async(url,options)=>{wire=new URLSearchParams(options.body);return Response.json({id:'cs_synthetic',livemode:true});}});
  assert.equal(wire.get('line_items[0][price]'),product.qaPriceId);assert.equal(wire.get('line_items[1][price_data][unit_amount]'),bilingual?String(currency==='USD'?300:1000):null);assert.equal(wire.get('line_items[1][price_data][currency]'),bilingual?currency.toLowerCase():null);assert.equal(wire.get('adaptive_pricing[enabled]'),'false');
  assert.throws(()=>validateOrderReportPresentation(product,{...order,amount_minor:expected+1}),/mismatch/);
 }
});

test('metadata-admitted Numerology and bundles add USD3 once, without folding the surcharge into the global base map',()=>{
 for(const [id,base,selected] of [['COM-REPORT-NUMEROLOGY-FULL',1900,[]],['COM-REPORT-BUNDLE-2',3900,['COM-REPORT-BAZI-FULL','COM-REPORT-ZIWEI-FULL']],['COM-REPORT-BUNDLE-3',5900,['COM-REPORT-BAZI-FULL','COM-REPORT-ZIWEI-FULL','COM-REPORT-ASTROLOGY-FULL']]]){
  const p=commerceProduct(id),q=commerceReportQuote(p,{currency:'USD',reportLanguageMode:'BILINGUAL',reportLocale:'bilingual'},selected);assert.equal(q.baseAmountMinor,base);assert.equal(q.surchargeAmountMinor,300);assert.equal(q.amountMinor,base+300);assert.equal(q.baseMyrPresentation.surchargeAmountMinor,1000);
 }
});

import {ownedReportPresentation} from '../../functions/commerce/book-commerce-store.js';
test('Financial four QA prices persist exact language rights and refund only the corresponding order', async()=>{
 const sql=new DatabaseSync(':memory:');
 try {
  for(const m of loadRuntimeMigrations(process.cwd()).migrations) sql.exec(m.sql);
  sql.exec('BEGIN IMMEDIATE');sql.exec(fs.readFileSync('db/migration-candidates/0024_global_sales_currency_r1.sql','utf8'));sql.exec('COMMIT');
  const env={RUNTIME_DB:createSqliteD1Adapter(sql),STRIPE_ENVIRONMENT:'QA',STRIPE_SECRET_KEY:'sk_test_synthetic_no_network'};
  const canonical=commerceProduct('COM-REPORT-FINANCIAL-FULL');
  for(const currency of ['USD','MYR']) for(const bilingual of [false,true]){
   const key=currency+(bilingual?'bi':'en'), customerId='qa-owner-'+key;
   const product=commerceStripeProduct(canonical,'QA',currency);
   const reportPresentation=commerceReportQuote(product,{currency,reportLocale:bilingual?'bilingual':'en',reportLanguageMode:bilingual?'BILINGUAL':'SINGLE'});
   const order=await createCommerceOrder({env,customerId,productId:canonical.productId,selectedProducts:[],idempotencyKeyHash:key,requestHash:key,locale:'en',currency,context:{reportPresentation}});
   const amount=currency==='USD'?(bilingual?2200:1900):(bilingual?7900:6900);
   assert.equal(order.amount_minor,amount);assert.equal(order.qa_price_id,product.qaPriceId);
   const session={id:'cs_test_fin_'+key,payment_status:'paid',payment_intent:'pi_test_fin_'+key,customer:'cus_test_fin_'+key};
   await assert.rejects(fulfillCommerceOrder({env,order:{...order,amount_minor:amount+1},session}), /[Mm]ismatch/);
   await fulfillCommerceOrder({env,order,session});await fulfillCommerceOrder({env,order,session});
   const grant=await ownedReportPresentation(env,customerId,canonical.productId);
   assert.deepEqual(grant.reportPresentation,reportPresentation);
   assert.equal(await ownedReportPresentation(env,'another-account',canonical.productId),null);
   assert.equal(sql.prepare('SELECT count(*) n FROM commerce_purchases WHERE checkout_attempt_id=?').get(order.checkout_attempt_id).n,1);
   const charge={id:'ch_test_fin_'+key,payment_intent:session.payment_intent,customer:session.customer,currency:currency.toLowerCase(),amount,amount_refunded:amount,refunded:true};
   await refundCommerceOrder(env,charge,{fetcher:async()=>{throw Error('UNEXPECTED_NETWORK');}});
   assert.equal(await ownedReportPresentation(env,customerId,canonical.productId),null);
  }
 }finally{sql.close();}
});

test('R3 six fixed USD quotes preserve base, independent language fee and server verification',()=>{
 for(const [key,usd,myr] of [['BAZI',29,89],['ZIWEI',29,89],['ASTROLOGY',29,89],['HD',35,129],['ECR',35,129],['CROSS',109,399]]){
  const canonical=commerceProduct('COM-REPORT-'+key+'-FULL');
  for(const currency of ['USD','MYR'])for(const reportLocale of ['en','zh-Hans','bilingual']){
   const product=commerceStripeProduct(canonical,'LIVE',currency);
   const reportLanguageMode=reportLocale==='bilingual'?'BILINGUAL':'SINGLE';
   const quote=commerceReportQuote(product,{currency,reportLocale,reportLanguageMode,amountMinor:1,surchargeAmountMinor:0});
   const base=(currency==='USD'?usd:myr)*100;
   const fee=reportLocale==='bilingual'?(currency==='USD'?300:1000):0;
   assert.equal(product.qaProductId,canonical.liveProductId);
   assert.equal(product.amountMinor,base);
   assert.equal(quote.baseAmountMinor,base);
   assert.equal(quote.surchargeAmountMinor,fee);
   assert.equal(quote.amountMinor,base+fee);
   const order={currency,amount_minor:quote.amountMinor,context_json:JSON.stringify({reportPresentation:quote}),selected_products_json:'[]'};
   assert.deepEqual(validateOrderReportPresentation(product,order),quote);
   assert.throws(()=>validateOrderReportPresentation(product,{...order,amount_minor:1}),/mismatch/);
   for(const patch of [{surchargeAmountMinor:fee+1},{reportLocale:'invalid'},{amountMinor:1}]){
    const altered={...order,context_json:JSON.stringify({reportPresentation:{...quote,...patch}})};
    assert.throws(()=>validateOrderReportPresentation(product,altered));
   }
  }
 }
});
