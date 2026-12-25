import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {pathToFileURL} from 'node:url';
import {DatabaseSync} from 'node:sqlite';
const ROOT=path.resolve(process.env.ROOT||process.cwd()),requireRoot=createRequire(path.join(ROOT,'package.json'));
const {build}=requireRoot('esbuild');
const L=await import(pathToFileURL(path.join(ROOT,'scripts/runtime-migration-loader.mjs')));
const modules={
 'functions/_middleware.js':['onRequest'],
 'functions/_lib/isolated-stripe-webhook-scope-r1.js':['isIsolatedStripeWebhookSqlAllowed'],
 'functions/commerce/stripe-client.js':['createStripeTestSignature'],
 'functions/runtime/migrations/migration-runner.js':['applyRuntimeMigrations'],
 'functions/commerce/book-commerce-store.js':['ensureCommerceProducts','bindCommerceCustomer'],
 'functions/pws/commercial/stripe-product-registry.js':['commerceProduct']
};
const temp=fs.mkdtempSync(path.join(os.tmpdir(),'isolated-webhook-scope-'));
await build({stdin:{contents:Object.entries(modules).map(([p,n])=>'export {'+n.join(',')+'} from '+JSON.stringify(path.join(ROOT,p))+';').join('\n'),resolveDir:ROOT,sourcefile:'isolated-webhook-scope-entry.js'},bundle:true,platform:'node',format:'cjs',outfile:path.join(temp,'root.cjs')});
const A=createRequire(path.join(temp,'loader.cjs'))('./root.cjs');
const sqlite=new DatabaseSync(':memory:');sqlite.exec('PRAGMA foreign_keys=ON');
const native=L.createSqliteD1Adapter(sqlite),statementOwners=new WeakMap();let writeAttempts=0;
function wrap(sql,statement){const p={bind(...v){return wrap(sql,statement.bind(...v));},first:(...v)=>statement.first(...v),all:(...v)=>statement.all(...v),run(...v){if(!/^(SELECT|PRAGMA)/.test(sql.trim()))writeAttempts++;return statement.run(...v);}};statementOwners.set(p,statement);return p;}
const paidLookups=[];
const db={prepare:sql=>{
 if(sql.includes('p.amount_minor AS purchased_amount_minor'))paidLookups.push(sql);
 return wrap(sql,native.prepare(sql));
},exec:sql=>native.exec(sql),batch:list=>{writeAttempts+=list.length;return native.batch(list.map(x=>statementOwners.get(x)||x));}};
const {registry,migrations}=L.loadRuntimeMigrations(ROOT),candidates=registry.candidates.filter(m=>[19,20,21,22].includes(m.version)).map(m=>({...m,schema_id:m.schema_id||'local-webhook-scope-fixture.'+m.name,immutable:true,sql:fs.readFileSync(path.join(ROOT,m.file),'utf8')}));
// Fixture-only hydration; original registry remains inactive and unchanged.
assert.deepEqual(candidates.map(m=>m.version),[19,20,21,22]);
await A.applyRuntimeMigrations({db,migrations:[...migrations,...candidates.filter(m=>m.version<22)]});
const ORIGIN='https://qa.phios-github.pages.dev',ACCOUNT='acct_1UFr0TBEKXJyHMkK',D1='c2c6e313-9bc8-4fd4-89b1-36f3d764dad8';
const now=Math.floor(Date.now()/1000),end=now+2592000,oldCreated=now-86400,secret='whsec_SYNTHETIC_ONLY',stamp=new Date().toISOString();
const env={PHIOS_ISOLATED_STRIPE_WEBHOOK_ENABLED:'true',PHIOS_ISOLATED_STRIPE_WEBHOOK_ACCOUNT_ID:ACCOUNT,PHIOS_ISOLATED_CUSTOMER_ACCEPTANCE:'true',PHIOS_ENVIRONMENT:'qa',STRIPE_ENVIRONMENT:'QA',PHIOS_D1_MAINTENANCE_MODE:'READ_ONLY',PHIOS_ISOLATED_D1_DATABASE_ID:D1,PHIOS_ISOLATED_TEST_ORIGIN:ORIGIN,STRIPE_SECRET_KEY:'sk_test_SYNTHETIC_NOT_A_SECRET',STRIPE_WEBHOOK_SECRET:secret,PHIOS_COMMERCE_QA_ENABLED:'false',PHIOS_P9_CHECKOUT_ENABLED:'false',REPORT_PROVIDER_LIVE_ALLOWED:'false',PHIOS_CONTINUITY_QUOTA_ENABLED:'true',PHIOS_ISOLATED_AUTH_WRITES:'true',PHIOS_ISOLATED_PERSON_WRITES:'true',PHIOS_ISOLATED_SELF_SUBJECT_WRITES:'true',RUNTIME_DB:db,ISOLATED_AUTH_DB:{prepare:q=>db.prepare(q),batch:ss=>db.batch(ss)}};
await A.ensureCommerceProducts(env);await A.bindCommerceCustomer(env,'WebhookR2Owner','cus_WebhookR2');
const current=process.argv.includes('--current-usd')||process.argv.includes('--current-myr');
const usd=process.argv.includes('--current-usd');
const currency=usd?'usd':'myr',amount=current?(usd?900:2900):1900;
const registryProduct=A.commerceProduct('COM-SUBSCRIPTION-MONTHLY');
const product=current?registryProduct:{...A.commerceProduct('COM-SUBSCRIPTION-MONTHLY'),qaPriceId:'price_1UGr3lBEKXJyHMkKOuDD7NVR'};
const priceId=usd?product.currencyPriceBindings.QA.USD.priceId:product.qaPriceId;
const expanded=current?{id:priceId,product:product.qaProductId,currency,unit_amount:amount,recurring:{interval:'month',interval_count:1}}:priceId;
if(usd)sqlite.exec(fs.readFileSync(path.join(ROOT,'db/migration-candidates/0024_global_sales_currency_r1.sql'),'utf8'));
sqlite.prepare("INSERT INTO commerce_checkout_attempts(checkout_attempt_id,customer_id,product_id,idempotency_key_hash,stripe_checkout_session_id,order_state,amount_minor,currency,qa_price_id,review_required,environment,context_json,status,locale,created_at,updated_at) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)").run('ord_WebhookR2','WebhookR2Owner',product.productId,'scope-r2','cs_test_WebhookR2','CHECKOUT_CREATED',amount,currency.toUpperCase(),priceId,0,'QA','{}','payment_pending','en',stamp,stamp);
const metadata={order_id:'ord_WebhookR2',schema_version:'COM-STRIPE-R1',environment:'QA',customer_id:'WebhookR2Owner',commerce_product_id:product.productId};
const sub={id:'sub_WebhookR2',customer:'cus_WebhookR2',status:'active',livemode:false,current_period_end:end,metadata,items:{data:[{price:expanded,quantity:1,current_period_end:end}]}};
const session={id:'cs_test_WebhookR2',customer:sub.customer,subscription:sub.id,payment_intent:null,payment_status:'paid',livemode:false,metadata,mode:'subscription',currency,amount_total:amount,line_items:{data:[{price:expanded,quantity:1}]}};
const invoice=(id,start,periodEnd)=>current?({id,parent:{subscription_details:{subscription:sub.id}},customer:sub.customer,status:'paid',livemode:false,currency,amount_paid:amount,lines:{data:[{pricing:{price_details:{price:priceId}},quantity:1,period:{start,end:periodEnd}}]}}):({id,subscription:sub.id,customer:sub.customer,status:'paid',paid:true,livemode:false,currency,amount_paid:amount,lines:{data:[{price:expanded,quantity:1,period:{start,end:periodEnd}}]}});
let syntheticGets=0;
const fetcher=async(url,options)=>{syntheticGets++;assert.equal(options.method||'GET','GET');const u=new URL(url);assert.equal(u.origin,'https://api.stripe.com');if(u.pathname==='/v1/account')return Response.json({id:ACCOUNT});if(u.pathname==='/v1/checkout/sessions/cs_test_WebhookR2')return Response.json(session);if(u.pathname==='/v1/subscriptions/sub_WebhookR2')return Response.json(sub);if(u.pathname==='/v1/invoice_payments'){assert.equal(u.searchParams.get('payment[payment_intent]'),'pi_WebhookR2');return Response.json({object:'list',has_more:false,data:[{id:'inpay_WebhookR2',object:'invoice_payment',status:'paid',payment:{type:'payment_intent',payment_intent:'pi_WebhookR2'},invoice:'in_WebhookR2Current',livemode:false,currency,amount_paid:amount,amount_requested:amount}]});}throw Error('UNEXPECTED_NETWORK_PATH');};
globalThis.fetch=()=>{throw Error('REAL_NETWORK_FORBIDDEN');};
const event=(id,type,object,created=oldCreated)=>({id,type,livemode:false,created,data:{object}});
async function send(e,timestamp=Math.floor(Date.now()/1000)){
 const raw=JSON.stringify(e),sig=await A.createStripeTestSignature(raw,secret,timestamp);
 return A.onRequest({env,request:new Request(ORIGIN+'/api/stripe-webhook',{method:'POST',headers:{'content-type':'application/json','stripe-signature':sig},body:raw}),data:{},fetch:fetcher,next:()=>new Response('unexpected')});
}
const checks=[];const test=async(name,fn)=>{await fn();checks.push({name,status:'PASS_LOCAL_SYNTHETIC'});};
await test('old event.created with freshly signed delivery reaches original Member checkout handler',async()=>{
 const r=await send(event('evt_WebhookR2Checkout','checkout.session.completed',session));assert.equal(r.status,200,await r.clone().text());assert.equal(sqlite.prepare('SELECT COUNT(*) n FROM commerce_purchases').get().n,1);assert.equal(sqlite.prepare('SELECT COUNT(*) n FROM commerce_receipts').get().n,1);assert.equal(sqlite.prepare('SELECT COUNT(*) n FROM continuity_quota_units').get().n,0);
 assert.equal(env.PHIOS_COMMERCE_QA_ENABLED,'false');assert.equal(env.PHIOS_P9_CHECKOUT_ENABLED,'false');assert.equal(env.REPORT_PROVIDER_LIVE_ALLOWED,'false');assert.equal(env.PHIOS_D1_MAINTENANCE_MODE,'READ_ONLY');
});
await test('stale delivery signature rejects before writes; unknown SQL remains denied',async()=>{
 const before=writeAttempts,gets=syntheticGets;const r=await send(event('evt_WebhookR2Stale','checkout.session.completed',session),Math.floor(Date.now()/1000)-301);assert(r.status>=400);assert.equal((await r.clone().json()).code,'stripe_signature_stale');assert.equal(writeAttempts,before);assert.equal(syntheticGets,gets);const future=await send(event('evt_WebhookR2Future','checkout.session.completed',session,Math.floor(Date.now()/1000)+400));assert(future.status>=400);assert.equal(writeAttempts,before);assert.equal(syntheticGets,gets);assert.equal(A.isIsolatedStripeWebhookSqlAllowed('UPDATE users SET role=\'admin\''),false);
});
await test('altered signatures and LIVE events cannot reach isolated QA writes',async()=>{
 const before=writeAttempts,gets=syntheticGets;
 const raw=JSON.stringify(event('evt_WebhookR2Tampered','checkout.session.completed',session));
 const signature=await A.createStripeTestSignature(raw,secret,Math.floor(Date.now()/1000));
 const bad=await A.onRequest({env,request:new Request(ORIGIN+'/api/stripe-webhook',{method:'POST',headers:{'content-type':'application/json','stripe-signature':signature},body:raw+' '}),data:{},fetch:fetcher,next:()=>new Response('unexpected')});
 assert.ok(bad.status>=400&&bad.status<500);
 const live=await send({...event('evt_WebhookR2Live','checkout.session.completed',session),livemode:true});
 assert.ok(live.status>=400&&live.status<500);
 assert.equal(writeAttempts,before);
 assert.equal(syntheticGets,gets);
});
await test('replayed signed checkout does not duplicate ownership, receipts or credits',async()=>{
 const replay=await send(event('evt_WebhookR2Checkout','checkout.session.completed',session));
 assert.equal(replay.status,200);
 assert.equal((await replay.json()).replay,true);
 assert.equal(sqlite.prepare('SELECT COUNT(*) n FROM commerce_purchases').get().n,1);
 assert.equal(sqlite.prepare('SELECT COUNT(*) n FROM commerce_receipts').get().n,1);
 assert.equal(sqlite.prepare('SELECT COUNT(*) n FROM continuity_quota_units').get().n,0);
});
const refund=event('evt_WebhookR2Refund','charge.refunded',{id:'ch_WebhookR2',customer:sub.customer,payment_intent:'pi_WebhookR2',amount:amount,amount_refunded:amount,refunded:true,currency,livemode:false});
await test('refund without admitted22 is typed503 before commercial writes or avoidable network; invoice default remains valid',async()=>{
 for(const selected of [undefined,'CONTINUITY_SOURCE_REVOCATION_V22']){if(selected)env.PHIOS_CONTINUITY_SOURCE_REVOCATION_VERSION=selected;else delete env.PHIOS_CONTINUITY_SOURCE_REVOCATION_VERSION;const before=writeAttempts,gets=syntheticGets,r=await send(refund);assert.equal(r.status,503);assert(['QA_WEBHOOK_REFUND_SCHEMA_REQUIRED','CONTINUITY_SOURCE_REVOCATION_SCHEMA_NOT_ADMITTED'].includes((await r.clone().json()).code));assert.equal(writeAttempts,before);assert.equal(syntheticGets,gets);assert.equal(sqlite.prepare('SELECT review_required FROM commerce_checkout_attempts').get().review_required,0);}
 delete env.PHIOS_CONTINUITY_SOURCE_REVOCATION_VERSION;
 const r=await send(event('evt_WebhookR2Invoice','invoice.paid',invoice('in_WebhookR2Current',now,end)));assert.equal(r.status,200,await r.clone().text());assert.equal(sqlite.prepare('SELECT COUNT(*) n FROM continuity_quota_units').get().n,1);
});
await test('paid membership lookup preserves owner, environment and currency; duplicate invoice is idempotent',async()=>{
 const lookup=paidLookups.at(-1);
 assert.ok(lookup);
 assert.equal(A.isIsolatedStripeWebhookSqlAllowed(lookup),true);
 for(const clause of ['p.customer_id=?2','o.customer_id=?2','o.environment=?3','o.review_required=0']){
  assert.ok(lookup.includes(clause));
  assert.equal(A.isIsolatedStripeWebhookSqlAllowed(lookup.replace(clause,'1=1')),false);
 }
 const lookupPaid=(...args)=>native.prepare(lookup).bind(...args).first();
 const purchase='pur_ord_WebhookR2';
 assert.equal(await lookupPaid(purchase,'another-owner','QA'),null);
 assert.equal(await lookupPaid(purchase,metadata.customer_id,'LIVE'),null);
 assert.equal(await lookupPaid('pur_other',metadata.customer_id,'QA'),null);
 const paid=await lookupPaid(purchase,metadata.customer_id,'QA');
 if(current)assert.equal(paid.currency,currency.toUpperCase());else assert.equal(paid.currency,'MYR');
 assert.equal(paid.purchased_currency,paid.currency);
 assert.equal(paid.purchased_amount_minor,paid.amount_minor);
 const replay=await send(event('evt_WebhookR2Invoice','invoice.paid',invoice('in_WebhookR2Current',now,end)));
 assert.equal(replay.status,200);
 assert.equal((await replay.json()).replay,true);
 assert.equal(sqlite.prepare('SELECT COUNT(*) n FROM continuity_quota_units').get().n,1);
});
await test('admitted FULL refund preserves other period; rollback flag removal blocks zero-write; original replay stays idempotent',async()=>{
 await A.applyRuntimeMigrations({db,migrations:[...migrations,...candidates]});env.PHIOS_CONTINUITY_SOURCE_REVOCATION_VERSION='CONTINUITY_SOURCE_REVOCATION_V22';
 const old=await send(event('evt_WebhookR2OldInvoice','invoice.paid',invoice('in_WebhookR2Previous',now-2592000,now)));assert.equal(old.status,200,await old.clone().text());assert.equal(sqlite.prepare('SELECT COUNT(*) n FROM continuity_quota_units').get().n,2);
 delete env.PHIOS_CONTINUITY_SOURCE_REVOCATION_VERSION;const before=writeAttempts,gets=syntheticGets,blocked=await send(refund);assert.equal(blocked.status,503);assert.equal((await blocked.clone().json()).code,'CONTINUITY_SOURCE_REVOCATION_SCHEMA_NOT_ADMITTED');assert.equal(writeAttempts,before);assert.equal(syntheticGets,gets);
 env.PHIOS_CONTINUITY_SOURCE_REVOCATION_VERSION='CONTINUITY_SOURCE_REVOCATION_V22';const r=await send(refund);assert.equal(r.status,200,await r.clone().text());assert(sqlite.prepare('SELECT revoked_at FROM continuity_quota_units WHERE grant_source_id=?').get('in_WebhookR2Current').revoked_at);assert.equal(sqlite.prepare('SELECT revoked_at FROM continuity_quota_units WHERE grant_source_id=?').get('in_WebhookR2Previous').revoked_at,null);assert.equal(sqlite.prepare('SELECT review_required FROM commerce_checkout_attempts').get().review_required,0);
 const replay=await send(refund);assert.equal(replay.status,200);assert.equal((await replay.json()).replay,true);assert.equal(sqlite.prepare('SELECT COUNT(*) n FROM continuity_quota_units').get().n,2);assert.equal(sqlite.prepare('SELECT COUNT(*) n FROM provider_product_cost_entries').get().n,0);
 assert.throws(()=>env.RUNTIME_DB.prepare('UPDATE commerce_checkout_attempts SET review_required=0'));
});
if(usd)await test('Dahlia cross-currency Price reference rejected with no quota change',async()=>{
  const before=sqlite.prepare('SELECT * FROM continuity_quota_units ORDER BY rowid').all();
  const wrong=invoice('in_WebhookOther',now,end);
  wrong.lines.data[0].pricing.price_details.price=registryProduct.qaPriceId;
  await send(event('evt_WebhookWrongPrice','invoice.paid',wrong));
  assert.deepEqual(sqlite.prepare('SELECT * FROM continuity_quota_units ORDER BY rowid').all(),before);
  assert.equal(sqlite.prepare("SELECT processing_status FROM commerce_webhook_events WHERE stripe_event_id='evt_WebhookWrongPrice'").get().processing_status,'failed_terminal');
 });
assert.deepEqual(sqlite.prepare('PRAGMA foreign_key_check').all(),[]);
console.log(JSON.stringify({check:'isolated-stripe-webhook-scope-r1',scopeRevision:'R2',status:'PASS',root:ROOT,overlayLoaded:false,checks,syntheticStripeGETs:syntheticGets,realStripeCalls:0,providerCalls:0,realD1Writes:0,productionMigrationExecuted:false},null,2));
sqlite.close();
