import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import {createRequire} from 'node:module';
import {pathToFileURL} from 'node:url';
import {DatabaseSync} from 'node:sqlite';
import {spawnSync} from 'node:child_process';

// Repository sources only. ROOT is a whole-root selection, never an overlay.
const ROOT=path.resolve(process.env.ROOT||process.cwd());
const requireRoot=createRequire(path.join(ROOT,'package.json'));
const {build}=requireRoot('esbuild');
const {createSqliteD1Adapter,loadRuntimeMigrations}=await import(pathToFileURL(path.join(ROOT,'scripts/runtime-migration-loader.mjs')));
const modules={
 'functions/commerce/commerce-stripe-events.js':['processCommerceStripeEvent'],
 'functions/commerce/book-commerce-store.js':['refundCommerceOrder','ensureCommerceProducts','bindCommerceCustomer'],
 'functions/personal-reading/continuity/continuity-quota-d1.js':['grantContinuityQuota','readContinuityQuota'],
 'functions/personal-reading/continuity/continuity-credit-d1.js':['reserveCreditTask','claimCreditTask','finishCreditTask','assertCreditTaskSourcesCurrent','readCreditBalance'],
 'functions/personal-reading/continuity/membership-period-budget.js':['membershipBudgetPeriod'],
 'functions/personal-reading/continuity/continuity-source-revocation-admission-r1.js':['sourceRevocationAdmitted','SOURCE_REVOCATION_SCHEMA_VERSION'],
 'functions/commerce/continuity-paid-invoice-proof-r1.js':['issueContinuityPaidInvoiceProof','isContinuityPaidInvoiceProof'],
 'functions/provider-cost/product-cost-envelope.js':['reserveProductCost'],
 'functions/pws/commercial/stripe-product-registry.js':['commerceProduct'],
 'functions/runtime/migrations/migration-runner.js':['applyRuntimeMigrations']
};
const entry=Object.entries(modules).map(([file,names])=>'export {'+names.join(',')+'} from '+JSON.stringify(path.join(ROOT,file))+';').join('\n');
const temp=fs.mkdtempSync(path.join(os.tmpdir(),'membership-source-lifecycle-'));
await build({stdin:{contents:entry,resolveDir:ROOT,sourcefile:'membership-source-lifecycle-entry.js'},bundle:true,platform:'node',format:'cjs',outfile:path.join(temp,'actual-root.cjs')});
const A=createRequire(path.join(temp,'loader.cjs'))('./actual-root.cjs');
const sqlite=new DatabaseSync(':memory:');sqlite.exec('PRAGMA foreign_keys=ON');
const db=createSqliteD1Adapter(sqlite),loaded=loadRuntimeMigrations(ROOT),registry=loaded.registry;
// Candidate hydration metadata is local-fixture-only; the registry stays inactive and unchanged.
const candidates=registry.candidates.filter(m=>[19,20,21,22].includes(m.version)).map(m=>({...m,schema_id:m.schema_id||'local-source-lifecycle-fixture.'+m.name,immutable:true,sql:fs.readFileSync(path.join(ROOT,m.file),'utf8')}));
assert.deepEqual(candidates.map(m=>m.version),[19,20,21,22]);
await A.applyRuntimeMigrations({db,migrations:[...loaded.migrations,...candidates.filter(m=>m.version<22)]});
const now=Math.floor(Date.now()/1000),clock=()=>now*1000,end=now+2592000,stamp=new Date(clock()).toISOString();
const env={RUNTIME_DB:db,STRIPE_ENVIRONMENT:'QA',STRIPE_SECRET_KEY:'sk_test_SYNTHETIC_NOT_A_SECRET',PHIOS_CONTINUITY_QUOTA_ENABLED:'true',PHIOS_CONTINUITY_DISPATCHER:'CREDIT_V1'};
await A.ensureCommerceProducts(env,clock);await A.bindCommerceCustomer(env,'lifecycle-owner','cus_lifecycle');
const product={...A.commerceProduct('COM-SUBSCRIPTION-MONTHLY')};if(process.argv.includes('--legacy-monthly'))product.qaPriceId='price_1UGr3lBEKXJyHMkKOuDD7NVR';
const monthlyAmount=process.argv.includes('--legacy-monthly')?1900:2900;
assert.equal(product.amountMinor,2900);
function seedOrder(id,productId,locale='en'){
 const p={...A.commerceProduct(productId)};if(productId===product.productId&&monthlyAmount===1900)p.qaPriceId='price_1UGr3lBEKXJyHMkKOuDD7NVR';
 // Replay both original and current monthly invoices against their recorded orders.
 const recordedAmount=productId===product.productId?monthlyAmount:p.amountMinor;
 sqlite.prepare("INSERT INTO commerce_checkout_attempts(checkout_attempt_id,customer_id,product_id,idempotency_key_hash,order_state,amount_minor,currency,qa_price_id,review_required,environment,context_json,status,locale,created_at,updated_at) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)").run(id,'lifecycle-owner',productId,id,'FULFILLED',recordedAmount,'MYR',p.qaPriceId,0,'QA','{}','paid',locale,stamp,stamp);
 sqlite.prepare("INSERT INTO commerce_purchases(purchase_id,customer_id,product_id,checkout_attempt_id,stripe_checkout_session_id,stripe_payment_intent_id,stripe_customer_id,currency,amount_minor,purchase_state,created_at,updated_at) VALUES(?,?,?,?,?,?,?,?,?,?,?,?)").run('pur_'+id,'lifecycle-owner',productId,id,'cs_test_'+id,'pi_'+id,'cus_lifecycle','MYR',recordedAmount,'purchased',stamp,stamp);
}
seedOrder('ord_Lifecycle',product.productId);
const sub={id:'sub_lifecycle',customer:'cus_lifecycle',status:'active',livemode:false,current_period_end:end,items:{data:[{price:product.qaPriceId,quantity:1,current_period_end:end}]},metadata:{order_id:'ord_Lifecycle',schema_version:'COM-STRIPE-R1',environment:'QA',customer_id:'lifecycle-owner',commerce_product_id:product.productId}};
const invoice=(id,start,periodEnd)=>({id,subscription:sub.id,customer:sub.customer,livemode:false,status:'paid',paid:true,amount_paid:monthlyAmount,currency:'myr',lines:{data:[{price:product.qaPriceId,quantity:1,period:{start,end:periodEnd}}]}});
let syntheticGets=0,modernGets=0,modernMode='happy';
const fetcher=async url=>{
 const u=new URL(url);if(u.pathname==='/v1/subscriptions/sub_lifecycle'){syntheticGets++;return Response.json(sub);}
 assert.equal(u.pathname,'/v1/invoice_payments');assert.equal(u.searchParams.get('payment[type]'),'payment_intent');assert.equal(u.searchParams.get('limit'),'2');modernGets++;
 const pi=u.searchParams.get('payment[payment_intent]'),row={id:'inpay_Modern1',object:'invoice_payment',status:'paid',payment:{type:'payment_intent',payment_intent:modernMode==='wrongPI'?'pi_Wrong':pi},invoice:modernMode==='happy'?'in_ModernCurrent':'in_ModernOld',livemode:false,currency:'myr',amount_paid:monthlyAmount,amount_requested:monthlyAmount};
 const data=modernMode==='empty'?[]:modernMode==='many'?[row,{...row,id:'inpay_Modern2'}]:[row];return Response.json({object:'list',data,has_more:modernMode==='more'});
};
globalThis.fetch=()=>{throw Error('NETWORK_NOT_ALLOWED_IN_SOURCE_LIFECYCLE_CHECK');};
async function event(id,type,object){
 sqlite.prepare("INSERT OR IGNORE INTO commerce_webhook_events(stripe_event_id,event_type,livemode,payload_sha256,processing_status,received_at) VALUES(?,?,0,?,'received',?)").run(id,type,'0'.repeat(64),stamp);
 return A.processCommerceStripeEvent({env,event:{id,type,livemode:false,data:{object}},fetcher,origin:'https://fixture.invalid',clock});
}
const checks=[];const check=async(name,fn)=>{await fn();checks.push({name,status:'PASS_LOCAL_SYNTHETIC'});};
async function modernProtocolCases(){
 await event('evt_moderncurrent','invoice.paid',invoice('in_ModernCurrent',now,end));await event('evt_modernold','invoice.paid',invoice('in_ModernOld',now-2592000,now));
 await A.applyRuntimeMigrations({db,migrations:[...loaded.migrations,...candidates]});env.PHIOS_CONTINUITY_SOURCE_REVOCATION_VERSION=A.SOURCE_REVOCATION_SCHEMA_VERSION;
 const charge={id:'ch_Modern1',customer:sub.customer,payment_intent:'pi_Modern1',livemode:false,currency:'myr',amount:monthlyAmount,amount_refunded:monthlyAmount,refunded:true},signed=JSON.stringify(charge);
 await check('modern no-invoice exact PI lookup gated by admitted schema and isolated source',async()=>{
  delete env.PHIOS_CONTINUITY_SOURCE_REVOCATION_VERSION;await assert.rejects(()=>A.refundCommerceOrder(env,charge,{fetcher}),/SCHEMA_NOT_ADMITTED/);assert.equal(modernGets,0);env.PHIOS_CONTINUITY_SOURCE_REVOCATION_VERSION=A.SOURCE_REVOCATION_SCHEMA_VERSION;
  await event('evt_modernrefund','charge.refunded',charge);assert.equal(JSON.stringify(charge),signed);assert(!Object.hasOwn(charge,'invoice'));
  assert(sqlite.prepare('SELECT revoked_at FROM continuity_quota_units WHERE grant_source_id=?').get('in_ModernCurrent').revoked_at);assert.equal(sqlite.prepare('SELECT revoked_at FROM continuity_quota_units WHERE grant_source_id=?').get('in_ModernOld').revoked_at,null);
 });
 await check('modern wrong PI and unknown customer never revoke or enumerate account-wide payments',async()=>{
  modernMode='wrongPI';await assert.rejects(()=>A.refundCommerceOrder(env,{...charge,id:'ch_ModernWrong',payment_intent:'pi_ModernWrong'},{fetcher}),/LOOKUP_MISMATCH/);
  const n=modernGets;await assert.rejects(()=>A.refundCommerceOrder(env,{...charge,payment_intent:null},{fetcher}),/LOOKUP_INVALID/);assert.equal(await A.refundCommerceOrder(env,{...charge,customer:'cus_foreign',payment_intent:'pi_Foreign'},{fetcher}),null);assert.equal(modernGets,n);
 });
 await check('modern multiple, has_more and empty payment lookup stay pending without guessed invoice',async()=>{
  for(const mode of ['many','more','empty']){modernMode=mode;await assert.rejects(()=>A.refundCommerceOrder(env,{...charge,id:'ch_ModernPending',payment_intent:'pi_ModernPending'},{fetcher}),e=>e.code===(mode==='empty'?'CONTINUITY_INVOICE_PAYMENT_LOOKUP_NOT_READY':'CONTINUITY_INVOICE_PAYMENT_LOOKUP_AMBIGUOUS'));}
  assert.equal(sqlite.prepare('SELECT revoked_at FROM continuity_quota_units WHERE grant_source_id=?').get('in_ModernOld').revoked_at,null);
 });
}
if(process.argv.includes('--modern-protocol-only')){
 await modernProtocolCases();assert.deepEqual(sqlite.prepare('PRAGMA foreign_key_check').all(),[]);
 console.log(JSON.stringify({check:'membership-source-lifecycle-current-r1',mode:'MODERN_PROTOCOL_ONLY',status:'PASS',root:ROOT,overlayLoaded:false,checks,syntheticStripeGETs:syntheticGets,syntheticInvoicePaymentGETs:modernGets,realStripeCalls:0,providerCalls:0,realD1Writes:0,productionMigrationExecuted:false},null,2));sqlite.close();process.exit(0);
}
await check('legacy flag-OFF end-only invoice preserved; credit-enabled missing start rejects before subscription/grant writes',async()=>{
 const legacy=invoice('in_legacy',now,end);delete legacy.lines.data[0].period.start;
 env.PHIOS_CONTINUITY_QUOTA_ENABLED='false';assert.equal((await event('evt_legacy','invoice.paid',legacy)).status,'processed');
 assert.equal(sqlite.prepare('SELECT COUNT(*) n FROM continuity_quota_units').get().n,0);
 const before=JSON.stringify(sqlite.prepare('SELECT * FROM commerce_subscriptions').all());env.PHIOS_CONTINUITY_QUOTA_ENABLED='true';
 assert.equal((await event('evt_badperiod','invoice.paid',{...legacy,id:'in_badperiod'})).status,'review_required');
 assert.equal(JSON.stringify(sqlite.prepare('SELECT * FROM commerce_subscriptions').all()),before);
 assert.equal(sqlite.prepare('SELECT COUNT(*) n FROM continuity_quota_units').get().n,0);
 // Fixture reset of the normal mismatch review flag; no production write is involved.
 sqlite.prepare('UPDATE commerce_checkout_attempts SET review_required=0 WHERE checkout_attempt_id=?').run('ord_Lifecycle');
});
await check('late paid period grants once without replacing current paid identity; proof belongs to exact DB',async()=>{
 await event('evt_current','invoice.paid',invoice('in_current',now,end));
 await event('evt_late','invoice.paid',invoice('in_late',now-2592000,now));
 await event('evt_late_duplicate','invoice.paid',invoice('in_late',now-2592000,now));
 assert.equal(sqlite.prepare('SELECT COUNT(*) n FROM continuity_quota_units').get().n,2);
 const row=sqlite.prepare('SELECT * FROM commerce_subscriptions').get();assert.equal(row.paid_until,end);assert.equal(row.last_invoice_id,'in_current');
 const binding={ownerAccountId:'lifecycle-owner',subscriptionId:sub.id,sourceId:'in_proof',purchaseId:'pur_ord_Lifecycle',periodStart:now-100,periodEnd:now};
 const proof=A.issueContinuityPaidInvoiceProof(env,binding);assert(A.isContinuityPaidInvoiceProof(env,proof,binding));
 assert(!A.isContinuityPaidInvoiceProof({...env,RUNTIME_DB:{}},proof,binding));assert(!A.isContinuityPaidInvoiceProof(env,{},binding));
});
await check('unmigrated default queries remain usable; original migration22 admits exact schema and preserves rows',async()=>{
 assert.equal(await A.sourceRevocationAdmitted(env),false);assert.equal((await A.readCreditBalance(env,'lifecycle-owner',clock)).credits,'600');
 const old=sqlite.prepare('SELECT * FROM continuity_quota_units ORDER BY quota_unit_id').all();
 await A.applyRuntimeMigrations({db,migrations:[...loaded.migrations,...candidates]});
 for(const row of old){const after=sqlite.prepare('SELECT * FROM continuity_quota_units WHERE quota_unit_id=?').get(row.quota_unit_id);for(const [key,value]of Object.entries(row))assert.equal(after[key],value);assert.equal(after.revoked_at,null);}
 env.PHIOS_CONTINUITY_SOURCE_REVOCATION_VERSION=A.SOURCE_REVOCATION_SCHEMA_VERSION;assert.equal(await A.sourceRevocationAdmitted(env),true);
});
const task=id=>({ownerAccountId:'lifecycle-owner',taskId:id,requestDigest:id,contextDigest:'ctx',mode:'KNOWLEDGE',depth:'ORDINARY',maximumMicroUSD:1000,modelMicroUSD:1000});
await check('original reserve/claim succeeds before revocation without a second wallet',async()=>{
 await A.reserveCreditTask(env,task('pending'),clock);await A.reserveCreditTask(env,task('running'),clock);await A.claimCreditTask(env,{ownerAccountId:'lifecycle-owner',taskId:'running'},clock);
});
const allocation=sqlite.prepare('SELECT a.*,q.grant_source_id,q.envelope_id FROM continuity_ask_allocations a JOIN continuity_quota_units q ON q.quota_unit_id=a.quota_unit_id WHERE a.task_id=?').get('running');
assert.equal(allocation.grant_source_id,'in_current');
const quotaBefore=sqlite.prepare('SELECT * FROM continuity_quota_units ORDER BY quota_unit_id').all();
const charge={id:'ch_lifecycle',invoice:allocation.grant_source_id,customer:sub.customer,payment_intent:'pi_renewal_only',livemode:false,currency:'myr',amount:monthlyAmount,amount_refunded:monthlyAmount,refunded:true};
const pendingBefore=JSON.stringify(sqlite.prepare('SELECT * FROM continuity_ask_allocations WHERE task_id=?').all('pending'));
sqlite.prepare("INSERT INTO provider_product_cost_entries(request_id,envelope_id,cost_class,context_id,reserved_micro_usd,measured_micro_usd,state,cost_basis,payload_json,created_at) VALUES(?,?,'MODEL','historical',100,50,'METERED','SYNTHETIC_PRIOR_RECEIPT','{}',?)").run('prior_spent',allocation.envelope_id,stamp);
const spentBefore=JSON.stringify(sqlite.prepare('SELECT * FROM provider_product_cost_entries WHERE request_id=?').get('prior_spent'));
await check('FULL renewal refund revokes exact source only; replay/conflict/refund-first handled without deleting history',async()=>{
 await event('evt_refund','charge.refunded',charge);assert.equal((await A.refundCommerceOrder(env,charge)).replay,true);
 await assert.rejects(()=>A.refundCommerceOrder(env,{...charge,id:'ch_conflict'}),/SOURCE_CONFLICT/);
 await assert.rejects(()=>event('evt_refundfirst','charge.refunded',{...charge,id:'ch_first',invoice:'in_not_received',payment_intent:'pi_not_received'}),e=>e.status===503);
 const after=sqlite.prepare('SELECT * FROM continuity_quota_units ORDER BY quota_unit_id').all();assert.equal(after.length,quotaBefore.length);
 for(const q of after){assert.equal(q.maximum_micro_usd,3000000);assert.equal(Boolean(q.revoked_at),q.quota_unit_id===allocation.quota_unit_id);}
 assert.equal(sqlite.prepare('SELECT review_required FROM commerce_checkout_attempts WHERE checkout_attempt_id=?').get('ord_Lifecycle').review_required,0);
 assert.equal(JSON.stringify(sqlite.prepare('SELECT * FROM provider_product_cost_entries WHERE request_id=?').get('prior_spent')),spentBefore);
 await assert.rejects(()=>A.membershipBudgetPeriod(env,'lifecycle-owner',clock),/VERIFIED_BILLING_PERIOD_REQUIRED/);
 assert.equal((await A.readCreditBalance(env,'lifecycle-owner',clock)).modelCallsAllowed,false);
});
await check('revoked reserve/claim/pre-dispatch refuse; running UNKNOWN reconciles without reallocating or erasing spent',async()=>{
 await assert.rejects(()=>A.reserveCreditTask(env,task('after_refund'),clock));assert.equal(sqlite.prepare('SELECT task_id FROM continuity_ask_tasks WHERE task_id=?').get('after_refund'),undefined);
 await assert.rejects(()=>A.claimCreditTask(env,{ownerAccountId:'lifecycle-owner',taskId:'pending'},clock));
 assert.equal(JSON.stringify(sqlite.prepare('SELECT * FROM continuity_ask_allocations WHERE task_id=?').all('pending')),pendingBefore);
 let callbacks=0;await assert.rejects(async()=>{await A.assertCreditTaskSourcesCurrent(env,{ownerAccountId:'lifecycle-owner',taskId:'running'},clock);callbacks++;});assert.equal(callbacks,0);
 await assert.rejects(()=>A.reserveProductCost(env,{ownerAccountId:'lifecycle-owner',envelopeId:allocation.envelope_id,requestId:'legacy_after_refund',contextId:'x',costClass:'MODEL',conservativeMaximumUSD:.001,payload:{quotaUnit:allocation.quota_unit_id,billingPeriodStart:stamp,billingPeriodEnd:new Date(end*1000).toISOString()}},clock));
 const finished=await A.finishCreditTask(env,{ownerAccountId:'lifecycle-owner',taskId:'running',delivered:false,actualMicroUSD:null,platformEntry:{envelopeId:allocation.envelope_id,payload:{fixture:'UNKNOWN_AFTER_REFUND'}}},clock);
 assert.equal(finished.state,'RECONCILIATION');assert.equal(sqlite.prepare('SELECT state FROM provider_product_cost_entries WHERE request_id=?').get('running').state,'USAGE_UNKNOWN');
 assert.equal(sqlite.prepare('SELECT reserved_micro_usd FROM continuity_ask_allocations WHERE task_id=?').get('running').reserved_micro_usd,1000);
 assert.equal(JSON.stringify(sqlite.prepare('SELECT * FROM provider_product_cost_entries WHERE request_id=?').get('prior_spent')),spentBefore);
});
await check('removing schema config cannot resurrect revoked credit; unrelated language order remains valid',async()=>{
 delete env.PHIOS_CONTINUITY_SOURCE_REVOCATION_VERSION;await assert.rejects(()=>A.readCreditBalance(env,'lifecycle-owner',clock),/SCHEMA_NOT_ADMITTED/);
 env.PHIOS_CONTINUITY_SOURCE_REVOCATION_VERSION=A.SOURCE_REVOCATION_SCHEMA_VERSION;
 seedOrder('ord_English','COM-BOOK-01-EN','en');seedOrder('ord_Chinese','COM-BOOK-01-ZH','zh-Hans');
 await A.refundCommerceOrder(env,{payment_intent:'pi_ord_English',currency:'myr',amount_refunded:8900});
 assert.equal(sqlite.prepare('SELECT review_required FROM commerce_checkout_attempts WHERE checkout_attempt_id=?').get('ord_English').review_required,1);
 assert.equal(sqlite.prepare('SELECT review_required FROM commerce_checkout_attempts WHERE checkout_attempt_id=?').get('ord_Chinese').review_required,0);
 const other=sqlite.prepare('SELECT COUNT(*) n FROM continuity_quota_units WHERE revoked_at IS NULL').get().n;assert.equal(other,1);
});
assert.deepEqual(sqlite.prepare('PRAGMA foreign_key_check').all(),[]);
// New protocol cases run in a fresh in-memory fixture; default registration includes both scopes.
const child=spawnSync(process.execPath,[path.join(ROOT,'scripts/check-membership-source-lifecycle-current-r1.mjs'),'--modern-protocol-only'],{cwd:ROOT,env:{...process.env,ROOT},encoding:'utf8',timeout:30000});
assert.equal(child.status,0,child.stderr||child.stdout);const childText=child.stdout.replace(/\r\n/g,'\n'),modernReport=JSON.parse(childText.slice(childText.lastIndexOf('{\n  "check":')));assert.equal(modernReport.status,'PASS');checks.push(...modernReport.checks);syntheticGets+=modernReport.syntheticStripeGETs;modernGets+=modernReport.syntheticInvoicePaymentGETs;
console.log(JSON.stringify({check:'membership-source-lifecycle-current-r1',status:'PASS',root:ROOT,overlayLoaded:false,checks,syntheticStripeGETs:syntheticGets,syntheticInvoicePaymentGETs:modernGets,realStripeCalls:0,providerCalls:0,realD1Writes:0,productionMigrationExecuted:false},null,2));
sqlite.close();
