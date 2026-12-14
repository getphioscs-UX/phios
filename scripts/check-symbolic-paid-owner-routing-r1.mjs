import fs from 'node:fs';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {DatabaseSync} from 'node:sqlite';
import {fileURLToPath,pathToFileURL} from 'node:url';
const root=fileURLToPath(new URL('../',import.meta.url)).replace(/\\/g,'/').replace(/\/$/,'');
const require=createRequire(root+'/package.json'),{build}=require('esbuild'),{EncryptJWT}=require('jose');
const bundle=await build({stdin:{contents:`
 export {onRequestPost} from './functions/api/customer-current-reality.js';
 export {readPurchasedSymbolicContext} from './functions/report-context/report-context-store.js';
 export {bindPurchasedSymbolicReportOwner,assertPurchasedSymbolicReportOwner} from './functions/account/symbolic-paid-report-owner-r1.js';
 export {createServerPaidReportContext} from './functions/personal-reading/paid-report-context.js';
 export {isLanguageReport,requiresPersonReportSetup,commerceReportQuote} from './functions/commerce/report-presentation.js';
 export {commerceProduct} from './functions/pws/commercial/stripe-product-registry.js';
 export {reportDeliveryMethod} from './functions/report-delivery/report-delivery-contract.js';
 export {authenticate,digest} from './functions/account/oidc-auth.js';
 export {requireSymbolicCheckoutBinding} from './functions/commerce/symbolic-reading-checkout-binding-r2.js';
 export {createSymbolicReadingD1StoreV2} from './functions/symbolic-method-persistence/symbolic-reading-store-d1-v2.js';
 export {createSymbolicReadingPersistenceEnvelope} from './functions/symbolic-method-persistence/symbolic-reading-envelope-v1.js';
`,resolveDir:root},bundle:true,platform:'node',format:'esm',write:false,plugins:[]});
const A=await import('data:text/javascript;base64,'+Buffer.from(bundle.outputFiles[0].contents).toString('base64'));
const {createStrictSqliteD1TestAdapter}=await import(pathToFileURL(root+'/scripts/lib/sqlite-d1-test-adapter.mjs'));
const sqlite=new DatabaseSync(':memory:');
for(const f of fs.readdirSync(root+'/db/migrations').filter(x=>x.endsWith('.sql')).sort())sqlite.exec(fs.readFileSync(root+'/db/migrations/'+f,'utf8'));
const RUNTIME_DB=createStrictSqliteD1TestAdapter(sqlite), bucket=new Map(),origin='https://localhost';
const env={RUNTIME_DB,REPORT_CONTEXT_ENCRYPTION_KEY:'ab'.repeat(32),PHIOS_ENVIRONMENT:'local',PHIOS_SYMBOLIC_ONLINE_STRUCTURAL_QA:'true',REPORT_ZERO_COST_REPLAY:'true',PHIOS_SYMBOLIC_PAID_CONTEXT_ENABLED:'true',STRIPE_ENVIRONMENT:'QA',
 AUTH_PROVIDER:'auth0',AUTH_ISSUER:'https://fixture.example.invalid/',AUTH_CLIENT_ID:'fixture',AUTH_CLIENT_SECRET:'fixture-only',AUTH_SESSION_SECRET:'fixture-only-context-session-secret-123456',
 PRIVATE_REPORTS:{async put(k,v){bucket.set(k,v);},async get(k){return bucket.has(k)?{text:async()=>bucket.get(k)}:null;}}};
const owner='fixture-owner',other='fixture-other';
async function session(uid){
 const sid='fixture-session-'+uid;
 const now=new Date().toISOString();
 const expires=Math.floor(Date.now()/1000)+1200;
 sqlite.prepare("INSERT INTO users(user_id,status,created_at,updated_at) VALUES(?,'active',?,?)").run(uid,now,now);
 sqlite.prepare('INSERT INTO account_verified_sessions(session_hash,user_id,issuer,expires_at,created_at) VALUES(?,?,?,?,?)').run(await A.digest(sid),uid,env.AUTH_ISSUER,expires,new Date().toISOString());
 const key=new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(['session',env.AUTH_ISSUER,env.AUTH_CLIENT_ID,origin,env.AUTH_SESSION_SECRET].join('\0'))));
 const token=await new EncryptJWT({sid,uid}).setProtectedHeader({alg:'dir',enc:'A256GCM'}).setIssuer(env.AUTH_ISSUER).setAudience(origin).setIssuedAt().setExpirationTime(expires).encrypt(key);
 return '__Host-phios-session='+token;
}
try{
 const cookie=await session(owner),otherCookie=await session(other);
 const context=(body,c=cookie,o=origin)=>({request:new Request(origin+'/api/customer-current-reality',{method:'POST',headers:{cookie:c,origin:o,'content-type':'application/json'},body:JSON.stringify(body)}),env,data:{},fetch:()=>{throw Error('NO_EXTERNAL_CALLS');}});
 const action=async(b,c,o)=>{const r=await A.onRequestPost(context(b,c,o));return {status:r.status,...await r.json()};};
 for(const [method,file,productId,locale,count] of [
  ['TAROT','tarot-free-fixture.json','COM-READING-TAROT-FULL','zh-Hans',11],
  ['I_CHING','final-iching-fixture.json','COM-READING-ICHING-FULL','en',14]
 ]){
  env.PHIOS_SYMBOLIC_PAID_OWNER_ENABLED='false';
  const fixed=JSON.parse(fs.readFileSync(root+'/tests/fixtures/symbolic-paid-owner/'+file));
  const envelope=A.createSymbolicReadingPersistenceEnvelope({reading:fixed.publicView});
  const reading={...envelope,retention:{...envelope.retention,expiresAt:'2099-01-01T00:00:00Z'}};
  const orderId='order_'+method,purchaseId='purchase_'+method;
  const when=new Date().toISOString(),selection={orderId,purchaseId,productId};
  const who=await A.authenticate(context({}));assert.equal(who.userId,owner); const {recordId:readingId}=await A.createSymbolicReadingD1StoreV2({db:RUNTIME_DB}).save({identity:who,envelope:reading});
  const reportPresentation={reportLanguageMode:'SINGLE',reportLocale:locale};
  const {symbolicReadingSnapshot}=await A.requireSymbolicCheckoutBinding({...context({}),data:{symbolicAccountIdentity:who}},productId,readingId,reportPresentation);
  sqlite.prepare("INSERT INTO commerce_products(product_id,product_version,title,language,format,currency,amount_minor,source_object_key,active,created_at,updated_at) VALUES(?,'fixture','fixture',?,'reading','MYR',1900,'',1,?,?)").run(productId,locale,when,when);
  sqlite.prepare("INSERT INTO commerce_checkout_attempts(checkout_attempt_id,product_id,idempotency_key_hash,status,locale,created_at,updated_at,customer_id,environment,order_state,context_json,review_required) VALUES(?,?,?,'paid',?,?,?,?,'QA','FULFILLED',?,0)").run(orderId,productId,orderId,locale,when,when,owner,JSON.stringify({reportPresentation,symbolicReadingSnapshot}));
  sqlite.prepare("INSERT INTO commerce_purchases(purchase_id,product_id,checkout_attempt_id,stripe_checkout_session_id,currency,amount_minor,purchase_state,paid_at,created_at,updated_at,customer_id) VALUES(?,?,?,?,'MYR',1900,'purchased',?,?,?,?)").run(purchaseId,productId,orderId,orderId,when,when,when,owner);
  sqlite.prepare("INSERT INTO digital_entitlements(entitlement_id,purchase_id,product_id,customer_id,subject_hash,entitlement_status,granted_at,created_at,updated_at) VALUES(?,?,?,?,?,'active',?,?,?)").run('right_'+method,purchaseId,productId,owner,owner,when,when,when);


  const written=await action({action:'REPORT_CONTEXT_SYMBOLIC_PAID_SAVE',selection,expectedVersion:0,
   context:{originalQuestion:reading.question,confirmedQuestion:reading.question,topic:'DIRECTION',concern:'Keeping commitments',facts:{choices:'Try once or wait'}},
   confirmation:{contextConfirmed:true,privacyConsent:true,reportPurpose:'SYMBOLIC_PAID_PERSONAL_READING',reportPurposeConsentRef:'paid-owner-integration'},
   retention:{expiresAt:new Date(Date.now()+120000).toISOString(),confirmed:true}});
  assert.equal(written.status,200,JSON.stringify(written));
  const authenticated=context({});authenticated.data.symbolicAccountIdentity=who;
  const product=A.commerceProduct(productId);
  assert.equal(A.isLanguageReport(product),true);assert.equal(A.requiresPersonReportSetup(product),false);
  const quote=A.commerceReportQuote(product,reportPresentation);
  assert.equal(quote.reportLocale,locale);assert.equal(quote.amountMinor,method==='TAROT'?1900:3900);
  assert.equal(A.reportDeliveryMethod(method).commerceProductId,productId);
  assert.equal(product.checkoutBlockedReason,'SYMBOLIC_PAID_LLM_REVIEW_REQUIRED');
  await assert.rejects(()=>A.bindPurchasedSymbolicReportOwner(authenticated,{selection,reference:written.reference}),/SYMBOLIC_PAID_OWNER_NOT_ADMITTED/);
  env.PHIOS_SYMBOLIC_PAID_OWNER_ENABLED='true';env.PHIOS_SHARED_PAID_REPORT_ENABLED='true';
  const scope=await A.bindPurchasedSymbolicReportOwner(authenticated,{selection,reference:written.reference});
  assert.equal(scope.binding.ownerAccountId,owner);assert.ok(!('personId' in scope.binding));
  assert.equal((await RUNTIME_DB.prepare('SELECT COUNT(*) AS n FROM paid_report_jobs').first()).n,0);
  const request={requestId:scope.primaryRequestId,phase:'PRIMARY',projectedMaximumUsd:.01};
  const model={pricingVerified:true,inputPricePerMillion:.2,cachedInputPricePerMillion:.02,outputPricePerMillion:1.2};
  assert.equal(await A.assertPurchasedSymbolicReportOwner(scope.context.env,{environment:'QA',...scope.binding},{requestId:'followup-request-0001',phase:'FOLLOWUP'}),true);
  await assert.rejects(()=>A.assertPurchasedSymbolicReportOwner(scope.context.env,{environment:'LIVE',...scope.binding},request),/SYMBOLIC_PAID_OWNER_MISMATCH/);
  const paid=await A.createServerPaidReportContext({env:scope.context.env,binding:scope.binding,request,model,validateProviderOutput:()=>{}});
  assert.ok(paid.transport);assert.equal((await RUNTIME_DB.prepare('SELECT COUNT(*) AS n FROM paid_report_jobs').first()).n,0);
  assert.equal(await A.assertPurchasedSymbolicReportOwner({...scope.context.env},scope.binding,request),false);
  await assert.rejects(()=>A.assertPurchasedSymbolicReportOwner(scope.context.env,{...scope.binding,productId:'COM-REPORT-BAZI-FULL'},request),/SYMBOLIC_PAID_OWNER_MISMATCH/);
  await assert.rejects(()=>A.assertPurchasedSymbolicReportOwner(scope.context.env,scope.binding,{...request,phase:'REPAIR'}),/SYMBOLIC_PAID_OWNER_REQUEST_REJECTED/);
  await assert.rejects(()=>A.assertPurchasedSymbolicReportOwner(scope.context.env,scope.binding,{...request,requestId:'another-primary-request'}),/SYMBOLIC_PAID_OWNER_REQUEST_REJECTED/);
  await assert.rejects(()=>A.createServerPaidReportContext({env:{...scope.context.env},binding:scope.binding,request,model,validateProviderOutput:()=>{}}),{code:'SYMBOLIC_PAID_OWNER_REQUIRED',status:403});
  let sends=0;const closedAtDispatch=await A.bindPurchasedSymbolicReportOwner(authenticated,{selection,reference:written.reference});
  const edge=await A.createServerPaidReportContext({env:closedAtDispatch.context.env,binding:closedAtDispatch.binding,request:{...request,requestId:closedAtDispatch.primaryRequestId},model,validateProviderOutput:()=>{}});
  closedAtDispatch.close();await assert.rejects(()=>edge.transport.invokeBudgeted(async()=>{sends++;throw Error('MUST_NOT_SEND');}), {code:'SYMBOLIC_PAID_OWNER_MISMATCH'});assert.equal(sends,0);
  assert.equal((await RUNTIME_DB.prepare("SELECT COUNT(*) AS n FROM provider_product_cost_entries WHERE state='USAGE_UNKNOWN'").first()).n,0);
  sqlite.prepare("UPDATE commerce_checkout_attempts SET order_state='REFUNDED',review_required=1 WHERE checkout_attempt_id=?").run(orderId);
  await assert.rejects(()=>A.assertPurchasedSymbolicReportOwner(scope.context.env,scope.binding,request));
  scope.close();await assert.rejects(()=>A.assertPurchasedSymbolicReportOwner(scope.context.env,scope.binding,request),/SYMBOLIC_PAID_OWNER_MISMATCH/);
  console.log(JSON.stringify({method,readingLanguageQuote:true,accountProductMapping:true,authenticatedReadingWithoutPersonOrJob:true,realProviderOrReservation:false,closedDispatchCreatedNoUnknownUsage:true,cloneRepairWrongSkuRefundClosedRejected:true,productionCheckoutStillBlocked:true}));
 }
}finally{sqlite.close();}
