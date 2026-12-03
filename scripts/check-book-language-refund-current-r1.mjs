import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {pathToFileURL} from 'node:url';
const root=process.env.ROOT||process.cwd();
const {refundCommerceOrder,ownedCommerceBook,commerceAccountProjection}=await import(pathToFileURL(root+'/functions/commerce/book-commerce-store.js'));
const sql=new DatabaseSync(':memory:');let batches=0;
sql.exec(`CREATE TABLE commerce_purchases(purchase_id TEXT PRIMARY KEY,product_id TEXT,checkout_attempt_id TEXT,stripe_payment_intent_id TEXT,customer_id TEXT,amount_minor INTEGER,refunded_amount_minor INTEGER DEFAULT 0,refunded_at TEXT,updated_at TEXT,purchase_state TEXT);
CREATE TABLE commerce_checkout_attempts(checkout_attempt_id TEXT PRIMARY KEY,customer_id TEXT,product_id TEXT,order_state TEXT,review_required INTEGER DEFAULT 0,updated_at TEXT,environment TEXT,amount_minor INTEGER,currency TEXT,context_json TEXT,created_at TEXT);
CREATE TABLE digital_entitlements(entitlement_id TEXT PRIMARY KEY,purchase_id TEXT,customer_id TEXT,product_id TEXT,entitlement_code TEXT,entitlement_status TEXT,watermark_status TEXT,watermarked_object_key TEXT,expires_at TEXT,granted_at TEXT,updated_at TEXT);
CREATE TABLE commerce_subscriptions(stripe_subscription_id TEXT,subscription_status TEXT,current_period_end INTEGER,paid_until INTEGER,cancel_at_period_end INTEGER,customer_id TEXT,order_id TEXT);
CREATE TABLE commerce_service_fulfillments(product_id TEXT,fulfillment_state TEXT,duration_minutes INTEGER,modality TEXT,customer_id TEXT,order_id TEXT);`);
const db={prepare(text){const order=[];const statement=sql.prepare(text.replace(/\?(\d+)/g,(_,n)=>{order.push(Number(n)-1);return '?';}));return {bind(...values){const args=order.map(n=>values[n]);return {first:async()=>statement.get(...args)||null,all:async()=>({results:statement.all(...args)}),run:async()=>({meta:statement.run(...args)}),execute(){return statement.run(...args)}}}}},async batch(statements){batches++;sql.exec('BEGIN');try{const result=statements.map(s=>({meta:s.execute()}));sql.exec('COMMIT');return result}catch(e){sql.exec('ROLLBACK');throw e}}};
function seed(id,owner,product){sql.prepare('INSERT INTO commerce_purchases VALUES(?,?,?,?,?,?,0,NULL,NULL,?)').run(id,product,'ord_'+id,'pi_'+id,owner,8900,'purchased');sql.prepare('INSERT INTO commerce_checkout_attempts VALUES(?,?,?,?,0,NULL,?,?,?,?,?)').run('ord_'+id,owner,product,'FULFILLED','QA',8900,'MYR',null,'2026-12-01');sql.prepare('INSERT INTO digital_entitlements VALUES(?,?,?,?,?,?,?,?,NULL,?,NULL)').run('ent_'+id,id,owner,product,'RIGHT_'+product,'active','ready','private/'+id+'.pdf','2026-12-01');}
seed('en','syntheticA','COM-BOOK-01-EN');seed('zh','syntheticA','COM-BOOK-01-ZH');seed('foreign','syntheticB','COM-BOOK-01-EN');seed('legacy','syntheticA','COM-BOOK-01');
const env={RUNTIME_DB:db,STRIPE_ENVIRONMENT:'QA'};
const charge=(id,amount=8900,currency='myr')=>({id:'ch_'+id,payment_intent:'pi_'+id,customer:'cus_synthetic',amount:8900,amount_refunded:amount,currency,refunded:amount===8900});
const state=id=>sql.prepare('SELECT * FROM digital_entitlements WHERE entitlement_id=?').get('ent_'+id);
let network=0;const oldFetch=globalThis.fetch;globalThis.fetch=async()=>{network++;throw Error('NETWORK_FORBIDDEN')};
const checks=[];
try{
 assert.ok(await ownedCommerceBook(env,'syntheticA','COM-BOOK-01-EN'));
 await refundCommerceOrder(env,charge('en'));
 assert.equal(state('en').entitlement_status,'revoked');assert.equal(state('zh').entitlement_status,'active');assert.equal(state('foreign').entitlement_status,'active');
 assert.equal(await ownedCommerceBook(env,'syntheticA','COM-BOOK-01-EN'),null);assert.ok(await ownedCommerceBook(env,'syntheticA','COM-BOOK-01-ZH'));assert.ok(await ownedCommerceBook(env,'syntheticB','COM-BOOK-01-EN'));
 checks.push('Full refund revokes exact purchase/language; other language and account retained; original private access rejects');
 const account=await commerceAccountProjection(env,'syntheticA');assert.equal(account.entitlements.some(e=>e.productId==='COM-BOOK-01-EN'),false);assert.equal(account.entitlements.some(e=>e.productId==='COM-BOOK-01-ZH'),true);assert.equal(account.orders.find(o=>o.orderId==='ord_en').state,'REFUNDED');
 checks.push('Original Account removes revoked language right and preserves refunded order history');
 await refundCommerceOrder(env,charge('en'));assert.equal(sql.prepare("SELECT count(*) n FROM digital_entitlements WHERE entitlement_status='revoked'").get().n,1);assert.equal(sql.prepare("SELECT refunded_amount_minor n FROM commerce_purchases WHERE purchase_id='en'").get().n,8900);
 checks.push('Replay does not create or revoke additional entitlements');
 await refundCommerceOrder(env,charge('zh',100));assert.equal(state('zh').entitlement_status,'active');assert.equal(sql.prepare("SELECT order_state s FROM commerce_checkout_attempts WHERE checkout_attempt_id='ord_zh'").get().s,'PARTIALLY_REFUNDED');assert.equal(await ownedCommerceBook(env,'syntheticA','COM-BOOK-01-ZH'),null);
 checks.push('Partial refund retains original review policy and denies access without inventing blanket revocation');
 await refundCommerceOrder(env,charge('legacy'));assert.equal(state('legacy').entitlement_status,'active');
 checks.push('Non-language legacy product policy remains unchanged');
 const before=JSON.stringify(sql.prepare('SELECT * FROM commerce_purchases ORDER BY purchase_id').all());await assert.rejects(refundCommerceOrder(env,charge('foreign',8900,'usd')),{code:'refund_mismatch'});assert.equal(JSON.stringify(sql.prepare('SELECT * FROM commerce_purchases ORDER BY purchase_id').all()),before);assert.equal(state('foreign').entitlement_status,'active');assert.equal(network,0);
 checks.push('Invalid currency rejects before writes; no network or Provider request');
 assert.equal(checks.length,6);console.log(JSON.stringify({check:'book-language-refund-current-r1',status:'PASS_LOCAL_SYNTHETIC',root,checks,batches,realD1Writes:0,network,providerCalls:0},null,2));
}finally{globalThis.fetch=oldFetch;sql.close();}
