import {sha256Hex} from '../commerce/commerce-crypto.js';
import {commerceApi} from '../commerce/commerce-stripe-api.js';
import {authenticate,requireSameOrigin} from '../account/oidc-auth.js';
import {ISOLATED_D1_ID,isolatedCustomerScope,sealIsolatedAuthBinding} from './isolated-customer-scope-r1.js';
import {guardD1Binding} from './d1-maintenance-guard.js';
import {commerceProduct,STRIPE_PRODUCT_REGISTRY} from '../pws/commercial/stripe-product-registry.js';
import {requireBookPdfReadiness,bookLanguageIdentity} from '../commerce/book-product-registry.js';
import {verifyCommerceQaPrice,verifyStripeQaAccount} from '../commerce/stripe-client.js';
const ORIGIN='https://qa.phios-github.pages.dev',ACCOUNT='acct_1UFr0TBEKXJyHMkK',MEMBER='COM-SUBSCRIPTION-MONTHLY';
const bindings=new WeakMap(),norm=q=>q.trim().replace(/\s+/g,' '),fail=(code,status=503)=>{throw Object.assign(Error(code),{code,status});};
export async function assertIsolatedCommerceRegistry(){if(await sha256Hex(JSON.stringify(STRIPE_PRODUCT_REGISTRY))!=='e2b5a96a77c175bb4a7b4be53b8e946ab8dd41a6277e983b02551351ffe3a394')fail('QA_COMMERCE_REGISTRY_DRIFT');}
export function isolatedCommerceProduct(env,id){
 if(id!==MEMBER&&!bookLanguageIdentity(id))fail('QA_COMMERCE_PRODUCT_NOT_ADMITTED',403);
 let rows;try{rows=JSON.parse(env.PHIOS_ISOLATED_COMMERCE_SKU_BINDINGS_JSON||'null');}catch{}
 const p=commerceProduct(id),r=rows?.[id];
 if(!r||Object.keys(r).sort().join(',')!=='amountMinor,priceId,productId'||r.amountMinor!==p.amountMinor||r.priceId!==p.qaPriceId||r.productId!==p.qaProductId||!/^price_[A-Za-z0-9]+$/.test(r.priceId)||!/^prod_[A-Za-z0-9]+$/.test(r.productId)||p.qaPriceRebindRequired||p.checkoutBlockedReason)fail('QA_COMMERCE_SKU_BINDING_REQUIRED');
 return p;
}
async function limitedText(stream,max,deadline){if(!stream)return '';const reader=stream.getReader(),chunks=[];let size=0;try{for(;;){let timer;const x=await Promise.race([reader.read(),new Promise((_,reject)=>{timer=setTimeout(()=>reject(Object.assign(Error('QA_CHECKOUT_STREAM_TIMEOUT'),{code:'QA_CHECKOUT_STREAM_TIMEOUT',status:503})),Math.max(1,deadline-Date.now()));})]).finally(()=>clearTimeout(timer));if(x.done)break;size+=x.value.byteLength;if(size>max)fail('QA_CHECKOUT_BODY_TOO_LARGE',413);chunks.push(x.value);}}finally{try{reader.cancel().catch(()=>{});}catch{}}const bytes=new Uint8Array(size);let n=0;for(const b of chunks){bytes.set(b,n);n+=b.byteLength;}return new TextDecoder('utf-8',{fatal:true}).decode(bytes);}
function configured(e){return e?.PHIOS_ISOLATED_COMMERCE_CHECKOUT_ENABLED==='true'&&e.PHIOS_ISOLATED_CUSTOMER_ACCEPTANCE==='true'&&e.PHIOS_ENVIRONMENT==='qa'&&e.STRIPE_ENVIRONMENT==='QA'&&e.PHIOS_D1_MAINTENANCE_MODE==='READ_ONLY'&&e.PHIOS_ISOLATED_D1_DATABASE_ID===ISOLATED_D1_ID&&e.PHIOS_ISOLATED_TEST_ORIGIN===ORIGIN&&e.PHIOS_ISOLATED_COMMERCE_ACCOUNT_ID===ACCOUNT;}
export function sealIsolatedCommerceCheckoutBinding(env){
 if(!configured(env)||bindings.has(env))return;
 const db=env.ISOLATED_AUTH_DB;if(!db?.prepare||!db?.batch||!env.RUNTIME_DB?.prepare)return;
 sealIsolatedAuthBinding(env);const readOnly=guardD1Binding(env.RUNTIME_DB,'READ_ONLY');
 Object.defineProperty(env,'RUNTIME_DB',{value:readOnly,writable:false,configurable:false,enumerable:true});bindings.set(env,db);
}
export function requireIsolatedBookService(env){
 let u;try{u=new URL(env.PHIOS_ISOLATED_BOOK_WATERMARK_SERVICE_URL);}catch{fail('QA_BOOK_SERVICE_NOT_ADMITTED');}
 if(u.protocol!=='https:'||u.username||u.password||u.search||u.hash||u.pathname!=='/'||u.origin!==String(env.BOOK_WATERMARK_SERVICE_URL||'').replace(/\/+$/,'')||!env.BOOK_WATERMARK_SERVICE_TOKEN)fail('QA_BOOK_SERVICE_NOT_ADMITTED');
 return u.origin;
}
const SQL={
 catalog:"INSERT INTO commerce_products (product_id,product_version,title,language,format,currency,amount_minor,source_object_key,active,created_at,updated_at,category,billing_type,qa_price_id,qa_product_id) VALUES (?1,'COM-STRIPE-R1',?2,?11,?3,'MYR',?4,'',?10,?5,?5,?6,?7,?8,?9) ON CONFLICT(product_id) DO UPDATE SET active=excluded.active,title=excluded.title,language=excluded.language,format=excluded.format,amount_minor=excluded.amount_minor,qa_price_id=excluded.qa_price_id,qa_product_id=excluded.qa_product_id,updated_at=excluded.updated_at",
 order:"INSERT OR IGNORE INTO commerce_checkout_attempts (checkout_attempt_id,product_id,idempotency_key_hash,status,locale,created_at,updated_at,customer_id,selected_products_json,order_state,amount_minor,currency,qa_price_id,request_hash,environment,context_json) VALUES (?1,?2,?3,'creating',?4,?5,?5,?6,?7,'PENDING',?8,'MYR',?9,?10,?12,?11)",
 read:'SELECT * FROM commerce_checkout_attempts WHERE idempotency_key_hash=?1',
 customer:'SELECT * FROM commerce_customer_bindings WHERE customer_id=?1 AND environment=?2',
 bind:'INSERT OR IGNORE INTO commerce_customer_bindings (customer_id,stripe_customer_id,environment,created_at) VALUES (?1,?2,?4,?3)',
 attach:"UPDATE commerce_checkout_attempts SET stripe_checkout_session_id=?2,stripe_checkout_url=?3,status='payment_pending',order_state='CHECKOUT_CREATED',expires_at=?4,updated_at=?5 WHERE checkout_attempt_id=?1 AND order_state IN ('PENDING','CHECKOUT_CREATED')"
};
function capability(db,s){
 const entries=new WeakMap();function check(k,v){s.alive();if(v.length>12||v.some(x=>x!==null&&typeof x!=='string'&&!(typeof x==='number'&&Number.isFinite(x))))fail('QA_CHECKOUT_SQL_BINDING');
  if(k==='catalog'){const p=STRIPE_PRODUCT_REGISTRY.find(x=>x.productId===v[0]);if(!p||v.length!==11||[p.title,p.fulfillmentType,p.amountMinor,p.category,p.billingType,p.qaPriceId,p.qaProductId,p.active?1:0,p.language||'bilingual'].some((x,i)=>x!==v[[1,2,3,5,6,7,8,9,10][i]])||!Number.isFinite(Date.parse(v[4])))fail('QA_CHECKOUT_CATALOG_BINDING');}
  else if(k==='order'){if(v.length!==12||v[1]!==s.product.productId||v[5]!==s.actor.userId||v[6]!==JSON.stringify([s.product.productId])||v[7]!==s.product.amountMinor||v[8]!==s.product.qaPriceId||v[11]!=='QA'||!/^ord_[A-Za-z0-9]+$/.test(v[0])||!/^[a-f0-9]{64}$/.test(v[2])||!/^[a-f0-9]{64}$/.test(v[9]))fail('QA_CHECKOUT_ORDER_BINDING');const c=JSON.parse(v[10]);if(s.book){if(JSON.stringify(c)!==JSON.stringify({bookPdf:s.book}))fail('QA_CHECKOUT_SOURCE_CHANGED');}else if(v[10]!=='{}')fail('QA_CHECKOUT_CONTEXT_DENIED');s.key=v[2];}
  else if(k==='read'){if(v[0]!==s.key||v.length!==1)fail('QA_CHECKOUT_OWNER_SCOPE');}
  else if(k==='customer'){if(v[0]!==s.actor.userId||v[1]!=='QA'||v.length!==2)fail('QA_CHECKOUT_OWNER_SCOPE');}
  else if(k==='bind'){if(v[0]!==s.actor.userId||v[1]!==s.customer||v[3]!=='QA'||v.length!==4)fail('QA_CHECKOUT_CUSTOMER_SCOPE');}
  else if(k==='attach'){if(v[0]!==s.order?.checkout_attempt_id||v[1]!==s.session?.id||v[2]!==s.session?.url||v[3]!==new Date(s.session.expires_at*1000).toISOString()||v.length!==5)fail('QA_CHECKOUT_SESSION_SCOPE');}
 }
 function project(k,st,v=[]){const p=Object.create(null);p.bind=(...v)=>{check(k,v);return project(k,st.bind(...v),v);};p.first=async()=>{check(k,v);if(!['read','customer'].includes(k))fail('QA_CHECKOUT_SQL_METHOD');const r=await st.first();s.alive();if(r&&k==='read'){if(r.customer_id!==s.actor.userId||r.product_id!==s.product.productId||r.environment!=='QA'||r.amount_minor!==s.product.amountMinor||r.qa_price_id!==s.product.qaPriceId)fail('QA_CHECKOUT_ORDER_SCOPE');s.order=r;}if(r&&k==='customer')s.customer=r.stripe_customer_id;return r;};p.run=async()=>{await s.actorCurrent();check(k,v);if(!['order','bind','attach'].includes(k))fail('QA_CHECKOUT_SQL_METHOD');return st.run();};entries.set(p,{k,st,v});return Object.freeze(p);}
 const cap=Object.create(null);cap.prepare=q=>{s.alive();const k=Object.keys(SQL).find(k=>SQL[k]===norm(q));if(!k)fail('QA_CHECKOUT_SQL_UNKNOWN');return project(k,db.prepare(q));};cap.batch=async ss=>{await s.actorCurrent();s.alive();if(!Array.isArray(ss)||ss.length!==STRIPE_PRODUCT_REGISTRY.length)fail('QA_CHECKOUT_SQL_BATCH');const rows=ss.map(x=>entries.get(x));if(rows.some(r=>!r||r.k!=='catalog')||new Set(rows.map(r=>r.v[0])).size!==STRIPE_PRODUCT_REGISTRY.length)fail('QA_CHECKOUT_SQL_BATCH');for(const r of rows)check(r.k,r.v);return db.batch(rows.map(r=>r.st));};for(const k of ['exec','dump','withSession'])cap[k]=()=>fail('QA_CHECKOUT_SQL_METHOD');return Object.freeze(cap);
}
export async function receiveIsolatedCommerceCheckout(context){
 const env=context.env||{},url=new URL(context.request.url);if(env.PHIOS_ISOLATED_COMMERCE_CHECKOUT_ENABLED!=='true'||url.pathname!=='/api/commerce-checkout')return null;
 let s;try{
  if(!configured(env)||!isolatedCustomerScope(context)||url.origin!==ORIGIN||url.search||context.request.method!=='POST')fail('QA_CHECKOUT_SCOPE_REQUIRED',403);
  requireSameOrigin(context.request);if(context.request.headers.get('content-type')?.split(';')[0].trim()!=='application/json')fail('QA_CHECKOUT_JSON_REQUIRED',415);
  const actor=await authenticate(context);if(!actor?.verified||!actor.authenticated)fail('QA_CHECKOUT_NATIVE_ACCOUNT_REQUIRED',401);
  const raw=await limitedText(context.request.body,8192,Date.now()+5000);if(new TextEncoder().encode(raw).length>8192)fail('QA_CHECKOUT_INPUT_TOO_LARGE',413);const body=JSON.parse(raw);
  if(!body||Object.keys(body).some(k=>!['productId','locale','acceptDigitalPolicy'].includes(k))||body.acceptDigitalPolicy!==true||!['en','zh-Hans'].includes(body.locale))fail('QA_CHECKOUT_SELECTORS_ONLY',422);
  if(!/^[A-Za-z0-9._:-]{16,120}$/.test(context.request.headers.get('idempotency-key')||''))fail('QA_CHECKOUT_IDEMPOTENCY_REQUIRED',422);
  await assertIsolatedCommerceRegistry();const product=isolatedCommerceProduct(env,body.productId),db=bindings.get(env);if(!db)fail('QA_CHECKOUT_BINDING_REQUIRED');let active=true;
  s={actor,product,async actorCurrent(){const current=await authenticate(context);if(current?.userId!==actor.userId||current.sessionId!==actor.sessionId)fail('QA_CHECKOUT_SESSION_REVOKED');},book:null,order:null,customer:null,session:null,key:null,expires:Math.min(Date.now()+20000,context.data.isolatedTestAccess.expiresAt*1000),alive(){if(!active||Date.now()>this.expires||!configured(env)||!isolatedCustomerScope(context))fail('QA_CHECKOUT_SCOPE_REVOKED');},close(){active=false;}};
  if(bookLanguageIdentity(product.productId)){requireIsolatedBookService(env);s.book=await requireBookPdfReadiness(env,product.productId);}
  const cache=new Map();let accountVerified=false,priceVerified=false;
  const scopedFetch=async(target,options={})=>{
   s.alive();const current=await authenticate(context);if(current?.userId!==actor.userId||current.sessionId!==actor.sessionId)fail('QA_CHECKOUT_SESSION_REVOKED');
   const u=new URL(target),method=options.method||'GET';if(u.origin!=='https://api.stripe.com'||u.search)fail('QA_CHECKOUT_NETWORK_DENIED');let kind;
   if(method==='GET'&&u.pathname==='/v1/account')kind='account';else if(accountVerified&&method==='GET'&&u.pathname==='/v1/prices/'+product.qaPriceId)kind='price';
   else if(accountVerified&&priceVerified&&method==='POST'&&u.pathname==='/v1/customers'&&!s.customer){kind='customer';const form=new URLSearchParams(options.body);if(options.headers?.['idempotency-key']!==await sha256Hex(`COM-STRIPE-R1/customer/${actor.userId}`)||form.size!==2||form.get('metadata[customer_id]')!==actor.userId||form.get('metadata[environment]')!=='QA')fail('QA_CHECKOUT_CUSTOMER_SCOPE');}
   else if(accountVerified&&priceVerified&&method==='POST'&&u.pathname==='/v1/checkout/sessions'&&s.order&&s.customer){kind='session';const f=new URLSearchParams(options.body),o=s.order;const expected={mode:product.productId===MEMBER?'subscription':'payment',customer:s.customer,'line_items[0][quantity]':'1',success_url:ORIGIN+'/account?commerce_order='+encodeURIComponent(o.checkout_attempt_id),cancel_url:ORIGIN+'/account?commerce_order='+encodeURIComponent(o.checkout_attempt_id)+'&checkout=cancelled',locale:o.locale==='zh-Hans'?'zh':'en'};const m={order_id:o.checkout_attempt_id,commerce_product_id:product.productId,customer_id:actor.userId,environment:'QA',schema_version:'COM-STRIPE-R1',selected_reports:JSON.stringify([product.productId])};if(s.book){Object.assign(m,{book_code:s.book.bookCode,book_language:s.book.language,book_source_sha256:s.book.sourceSha256});Object.assign(expected,{'line_items[0][price_data][currency]':'myr','line_items[0][price_data][product]':product.qaProductId,'line_items[0][price_data][unit_amount]':'8900','custom_text[submit][message]':`Full PDF · ${s.book.bookCode} · ${s.book.language==='en'?'English':'中文'} · RM89. Other languages sold separately.`});}else expected['line_items[0][price]']=product.qaPriceId;for(const [k,v] of Object.entries(m)){expected['metadata['+k+']']=v;expected[(product.productId===MEMBER?'subscription_data':'payment_intent_data')+'[metadata]['+k+']']=v;}const integration=f.get('integration_identifier');if(!/^phios_commerce_qa_[a-z]{8}$/.test(integration||''))fail('QA_CHECKOUT_SESSION_SCOPE');expected.integration_identifier=integration;if(f.size!==Object.keys(expected).length||Object.entries(expected).some(([k,v])=>f.get(k)!==v)||options.headers?.['idempotency-key']!=='checkout-'+s.key)fail('QA_CHECKOUT_SESSION_SCOPE');}
   else fail('QA_CHECKOUT_NETWORK_DENIED');
   const key=method+' '+u.href;if(cache.has(key)){const c=cache.get(key);return new Response(c.text,{status:c.status,headers:{'content-type':'application/json'}});}const r=await(context.fetch||fetch)(u.href,{...options,redirect:'manual',signal:AbortSignal.timeout(Math.max(1,s.expires-Date.now()))});const text=await limitedText(r.body,262144,Math.min(s.expires,Date.now()+5000));if(text.length>262144)fail('QA_CHECKOUT_PROVIDER_RESPONSE');s.alive();let p;try{p=JSON.parse(text);}catch{fail('QA_CHECKOUT_PROVIDER_RESPONSE');}if(!r.ok)fail('QA_CHECKOUT_PROVIDER_REJECTED',502);
   if(kind==='account'){if(p.id!==ACCOUNT)fail('QA_CHECKOUT_ACCOUNT_MISMATCH');accountVerified=true;}else if(kind==='price')priceVerified=true;else if(kind==='customer'){if(!/^cus_[A-Za-z0-9]+$/.test(p.id)||p.livemode!==false||p.metadata?.customer_id!==actor.userId||p.metadata?.environment!=='QA')fail('QA_CHECKOUT_CUSTOMER_SCOPE');s.customer=p.id;}else{if(!/^cs_test_[A-Za-z0-9]+$/.test(p.id)||p.livemode!==false||!/^https:\/\/checkout\.stripe\.com\//.test(p.url||'')||!Number.isSafeInteger(p.expires_at))fail('QA_CHECKOUT_SESSION_SCOPE');s.session=p;}
   cache.set(key,{text,status:r.status});return new Response(text,{status:r.status,headers:{'content-type':'application/json'}});
  };
  const scopedEnv={...env,RUNTIME_DB:capability(db,s),ISOLATED_AUTH_DB:undefined,PHIOS_COMMERCE_QA_ENABLED:'true',PHIOS_COMMERCE_LIVE_ENABLED:'false',PHIOS_P9_CHECKOUT_ENABLED:'false',OPENAI_API_KEY:undefined,REPORT_PROVIDER_LIVE_ALLOWED:'false',PHIOS_SHARED_PAID_REPORT_ENABLED:'false',PHIOS_CONTINUITY_PROVIDER_ENABLED:'false',PHIOS_MEMBERSHIP_KNOWLEDGE_EXECUTION_ENABLED:'false'};
  await verifyStripeQaAccount(scopedEnv,scopedFetch);await verifyCommerceQaPrice(scopedEnv,product,scopedFetch);
  const request=new Request(context.request.url,{method:'POST',headers:context.request.headers,body:raw});return await commerceApi({...context,request,env:scopedEnv,fetch:scopedFetch,data:{...context.data,symbolicAccountIdentity:actor}},'checkout');
 }catch(e){return Response.json({success:false,code:e.code||'QA_CHECKOUT_REJECTED'},{status:Number.isInteger(e.status)?e.status:503,headers:{'Cache-Control':'no-store'}});}finally{s?.close();}
}

