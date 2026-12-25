import {commerceStripeProduct} from '../commerce/commerce-environment.js';
import {bindSandboxBillingProbe} from '../personal-reading/continuity/membership-storage-contract.js';
import {bindMembershipCheckoutReadiness} from '../personal-reading/continuity/membership-production-gate.js';
import {onRequest as accountPaidReportSetupApi} from '../api/account-paid-report-setup.js';
import {hasQaReportPurchaseOwner,bindQaReportPurchaseCheckout,bindQaReportSourceReadiness} from '../report-delivery/qa-report-purchase-scope-r1.js';
import {commerceReportQuote} from '../commerce/report-presentation.js';
import {paidReportSubjectSnapshot} from '../report-delivery/paid-report-readiness.js';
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
const registryBeforeWillRetirement='e2b5a96a77c175bb4a7b4be53b8e946ab8dd41a6277e983b02551351ffe3a394';
const registryAfterWillRetirement='043cb89604deaf26002f8fb766af99235c03afdbae45e926f208b58109d07a04';
// Admit this exact registered catalog, then replay the historical checks
// on copies only. Catalog visibility never confers checkout capability.
const globalCatalogDigest='033e2677285b1032a6ca1c8d24049b2dc198ebc9045e328715c00c523b062bf6';
const previousCourseTitles=[
 'Cross-Perspective Reading','Basic I Ching Reading','Basic Tarot Reading',
 'PHI Configuration Reading','Human Design Chart Reading','Numerology Calculation & Reading',
 'Zi Wei Dou Shu Chart Reading','Bazi Chart Reading','Astrology Chart Reading'
];
async function previousIsolatedCatalog(){
 // Verify the exact current registry first, then reconstruct both admitted
 // predecessors for their original isolated-catalogue assertions.
 // Freeze the complete R3 set before verifying each historical projection.
 if(await sha256Hex(JSON.stringify(STRIPE_PRODUCT_REGISTRY))!=='a56eaac8f820f3dd1af51bbe61f8c2e70a9df8b611adc55ab21fd9ab283744fd')fail('QA_COMMERCE_REGISTRY_DRIFT');
 const originalLocaleCatalog=STRIPE_PRODUCT_REGISTRY.filter(p=>!(p.baseProductId&&p.publicationVolume>4)).map(p=>{
  if(p.productId===MEMBER){
   const bindings=p.currencyPriceBindings;
   return {...p,qaPriceId:'price_1UGr3lBEKXJyHMkKOuDD7NVR',currencyPriceBindings:{...bindings,QA:{USD:{
    ...bindings.QA.USD,priceId:'price_1UnF0aBEKXJyHMkKYcOyEYee',amountMinor:500,evidenceRef:'GLOBAL_QA_MEMBERSHIP_USD_PRICE_20261216'}}}};
  }
  if(p.category==='BOOK'&&p.baseProductId){
   const {liveCommerceCode,currencyPriceBindings,...row}=p;
   return {...row,liveProductId:null,livePriceId:null};
  }
  if(!p.courseLocalePriceBindings)return p;
  const prior=JSON.parse(JSON.stringify(p.courseLocalePriceBindings));
  if(p.courseId==='AC-BZR-BASIC')delete prior.LIVE['zh-Hans'].USD;
  for(const locale of Object.values(prior.LIVE))for(const entry of Object.values(locale))entry.activeForNewPurchases=false;
  return {...p,courseLocalePriceBindings:prior};
 });
 if(await sha256Hex(JSON.stringify(originalLocaleCatalog))!=='0908d39b2b85c6443f6d2642980b016459c78079479f08010bd3ac1e0f3884e9')fail('QA_COMMERCE_REGISTRY_DRIFT');
 const monthly=originalLocaleCatalog.map(({courseLocaleParents,courseLocalePriceBindings,...row})=>row);
 if(await sha256Hex(JSON.stringify(monthly))!=='09b499a8314d0a0d16cbafd23ea5a7a4b09dd2b9cf92297ee1290cef45caa032')fail('QA_COMMERCE_REGISTRY_DRIFT');
 const closure=monthly.map(p=>{
  if(p.productId==='COM-REPORT-ECR-FULL'){
   const {checkoutBlockedReason,catalogVisible,...row}=p;return row;
  }
  if(p.productId==='COM-ACADEMY-ECR-BASIC')return {...p,catalogVisible:true,checkoutBlockedReason:'ACADEMY_VIDEO_RELEASE_REQUIRED'};
  if(p.productId!==MEMBER)return p;
  const {pricingVersion,interval,intervalCount,includedCapabilities,...row}=p;
  const bindings=row.currencyPriceBindings;
  return {...row,amountMinor:1900,currencyPrices:{MYR:1900,USD:500},currencyPriceBindings:{...bindings,LIVE:{USD:{
   ...bindings.LIVE.USD,amountMinor:500,evidenceRef:'GLOBAL_MULTILINGUAL_COMPLETE_CATALOGUE_READBACK_20261216'}}}};
 });
 if(await sha256Hex(JSON.stringify(closure))!=='eb7bac7e9967f750b5a99106ca8120878d586bd3fc12594785eabce39b984210')fail('QA_COMMERCE_REGISTRY_DRIFT');
 const catalog=closure.map(p=>{
  if(p.currencyPriceBindings?.LIVE?.USD?.evidenceRef!=='R3_CATALOGUE_READBACK_20261222')return p;
  const {currencyPriceBindings,...row}=p;return row;
 });
 if(await sha256Hex(JSON.stringify(catalog))!==globalCatalogDigest)fail('QA_COMMERCE_REGISTRY_DRIFT');
 const business=catalog.filter(p=>p.category==='BUSINESS_ANALYSIS');
 if(business.length!==3||business.some(p=>p.catalogVisible!==false||p.qaPriceId!==null||p.qaProductId!==null||
  p.checkoutBlockedReason!=='BUSINESS_DOCUMENT_PROVIDER_AND_DELIVERY_ADMISSION_REQUIRED'))fail('QA_COMMERCE_REGISTRY_DRIFT');
 let course=0;
 return catalog.filter(p=>p.category!=='BUSINESS_ANALYSIS').map(product=>{
  const {currencyPriceBindings,currencyPrices,salesPricingVersion,primarySalesCurrency,
   multilingualPricingVersion,bilingualDeliveryReady,...prior}=product;
  if(['COM-SERVICE-NATURAL-HEALER','COM-SERVICE-CASH-FLOW-GAME','COM-SERVICE-FINANCIAL-CONSULTATION'].includes(product.productId)){
   prior.liveProductId=null;
   prior.livePriceId=null;
  }
  if(product.productId==='COM-REPORT-FINANCIAL-FULL'){
   if(product.checkoutBlockedReason!=='FINANCE_RM69_DELIVERY_ADMISSION_REQUIRED'||bilingualDeliveryReady!==false||
      currencyPriceBindings?.QA?.USD?.environment!=='QA'||currencyPriceBindings.QA.USD.amountMinor!==1900)fail('QA_COMMERCE_REGISTRY_DRIFT');
   delete prior.livePriceVerificationRequired;
   delete prior.financialPriceReadVerification;
   prior.livePriceId=null;
   prior.bilingualOnly=true;
   prior.checkoutBlockedReason='FINANCE_RM69_PRICE_AND_DELIVERY_BINDING_REQUIRED';
  }
  if(product.category==='ACADEMY'){
   delete prior.titleZh;
   prior.title='PHI OS Academy — '+previousCourseTitles[course++];
   prior.catalogVisible=false;
  }
  return prior;
 });
}
export async function assertIsolatedCommerceRegistry(){
 const previousCatalog=await previousIsolatedCatalog();
 const academy=previousCatalog.filter(row=>row.category==='ACADEMY');
 if(await sha256Hex(JSON.stringify(previousCatalog))!=='5a5e6926a1ee4202f512650d37445c7fc2388fb6f1cdc81ccac9e0db1859e912'||academy.length!==9||academy.some(p=>p.catalogVisible!==false||p.checkoutBlockedReason!=='ACADEMY_VIDEO_RELEASE_REQUIRED'||p.qaProductId!==null||p.qaPriceId!==null))fail('QA_COMMERCE_REGISTRY_DRIFT');
 const rows=previousCatalog.filter(row=>row.category!=='ACADEMY');
 if(await sha256Hex(JSON.stringify(rows))!==registryAfterWillRetirement)fail('QA_COMMERCE_REGISTRY_DRIFT');
 const previous=rows.map(row=>{
  if(row.productId!=='COM-WILL-WRITING')return row;
  const {catalogVisible,checkoutBlockedReason,...prior}=row;
  if(catalogVisible!==false||checkoutBlockedReason!=='COMMERCE_PRODUCT_RETIRED')fail('QA_COMMERCE_REGISTRY_DRIFT');
  return prior;
 });
 if(await sha256Hex(JSON.stringify(previous))!==registryBeforeWillRetirement)fail('QA_COMMERCE_REGISTRY_DRIFT');
}
export function isolatedCommerceProduct(env,id){
 if(id!==MEMBER&&!bookLanguageIdentity(id)&&!hasQaReportPurchaseOwner(env,id))fail('QA_COMMERCE_PRODUCT_NOT_ADMITTED',403);
 let rows;try{rows=JSON.parse(env.PHIOS_ISOLATED_COMMERCE_SKU_BINDINGS_JSON||'null');}catch{}
 const p=commerceProduct(id),r=rows?.[id],inlineBook=!!bookLanguageIdentity(id)&&p.deliveryFormat==='FULL_PDF_DOWNLOAD'&&p.qaPriceId===null&&p.amountMinor===8900;
 if(!r||Object.keys(r).sort().join(',')!=='amountMinor,priceId,productId'||r.amountMinor!==p.amountMinor||r.priceId!==p.qaPriceId||r.productId!==p.qaProductId||!(inlineBook?r.priceId===null:/^price_[A-Za-z0-9]+$/.test(r.priceId))||!/^prod_[A-Za-z0-9]+$/.test(r.productId)||p.qaPriceRebindRequired||p.checkoutBlockedReason)fail('QA_COMMERCE_SKU_BINDING_REQUIRED');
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
 if(env.PHIOS_BOOK_PUBLICATION_TRANSPORT==='QUEUE_BROWSER_R1'){if(!env.BOOK_PUBLICATION_QUEUE?.send||!env.METHOD_REPORT_RENDERER?.fetch||env.PHIOS_BOOK_PUBLICATION_GATEWAY_ENABLED!=='true'||env.PHIOS_BOOK_PUBLICATION_COMPLETION_ENABLED!=='true')fail('QA_BOOK_SERVICE_NOT_ADMITTED');return 'QUEUE_BROWSER_R1';}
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
 readiness:'SELECT * FROM paid_report_readiness WHERE readiness_id=? AND owner_account_id=?',
 person:'SELECT * FROM account_person_versions WHERE owner_account_id=? AND person_id=? ORDER BY version DESC LIMIT 1',
 attach:"UPDATE commerce_checkout_attempts SET stripe_checkout_session_id=?2,stripe_checkout_url=?3,status='payment_pending',order_state='CHECKOUT_CREATED',expires_at=?4,updated_at=?5 WHERE checkout_attempt_id=?1 AND order_state IN ('PENDING','CHECKOUT_CREATED')"
};
function capability(db,s){
 const usd=s.probe&&s.product.currency==='USD';
 const membershipReads=new Map([
  ...(usd?[["SELECT sql FROM sqlite_master WHERE type='table' AND name='commerce_purchases'",0]]:[]),
  ["SELECT name FROM sqlite_master WHERE type='table'",0],
  ['SELECT version,name,file_name,checksum FROM runtime_migration_history WHERE version=?',1],
  ['SELECT version FROM runtime_migration_history WHERE version=?',1],
  ['PRAGMA table_info(continuity_quota_units)',0],
  [`SELECT name,type,"notnull" FROM pragma_table_info('continuity_quota_units')`,0]
 ]);
 function metadata(q){
  const count=membershipReads.get(norm(q));let values=[];
  const verify=()=>{s.alive();if((s.product.productId!==MEMBER&&!(s.book&&norm(q)==="SELECT name FROM sqlite_master WHERE type='table'"))||values.length!==count||(count===1&&values[0]!==22))fail('QA_CHECKOUT_MEMBERSHIP_METADATA_SCOPE');};
  const entry=Object.freeze({bind:(...v)=>{values=v;verify();return entry;},async first(){verify();const row=await db.prepare(q).bind(...values).first();s.alive();return row;},async all(){verify();const rows=await db.prepare(q).bind(...values).all();s.alive();return rows;}});return entry;
 }
 const entries=new WeakMap();function check(k,v){s.alive();if(v.length>(usd&&k==='order'?13:12)||v.some(x=>x!==null&&typeof x!=='string'&&!(typeof x==='number'&&Number.isFinite(x))))fail('QA_CHECKOUT_SQL_BINDING');
  if(k==='catalog'){const p=STRIPE_PRODUCT_REGISTRY.find(x=>x.productId===v[0]);if(!p||p.category==='ACADEMY'||v.length!==11||[p.title,p.fulfillmentType,p.amountMinor,p.category,p.billingType,p.qaPriceId,p.qaProductId,p.active?1:0,p.language||'bilingual'].some((x,i)=>x!==v[[1,2,3,5,6,7,8,9,10][i]])||!Number.isFinite(Date.parse(v[4])))fail('QA_CHECKOUT_CATALOG_BINDING');}
  else if(k==='order'){if((usd?v.length!==13||v[12]!=='USD':v.length!==12)||v[1]!==s.product.productId||v[5]!==s.actor.userId||v[6]!==JSON.stringify([s.product.productId])||v[7]!==(s.presentation?.amountMinor??s.product.amountMinor)||v[8]!==s.product.qaPriceId||v[11]!=='QA'||!/^ord_[A-Za-z0-9]+$/.test(v[0])||!/^[a-f0-9]{64}$/.test(v[2])||!/^[a-f0-9]{64}$/.test(v[9]))fail('QA_CHECKOUT_ORDER_BINDING');const c=JSON.parse(v[10]);if(s.book){if(JSON.stringify(c)!==JSON.stringify({bookPdf:s.book}))fail('QA_CHECKOUT_SOURCE_CHANGED');}else if(s.report){const d=s.report,subject=paidReportSubjectSnapshot(d),expected={reportPresentation:s.presentation,reportIntentId:d.readinessId,reportSubject:subject,qaReportPurchase:{version:'QA_THREE_REPORT_PURCHASE_V1',preparedDigest:d.preparedDigest,sourceDigest:d.sourceDigest,finalHead:d.finalHead,fullCiReceiptDigest:d.fullCiReceiptDigest,publicationPreflightDigest:d.publicationPreflightDigest}};if(JSON.stringify(c)!==JSON.stringify(expected))fail('QA_CHECKOUT_REPORT_SOURCE_CHANGED');}else if(usd){
    const p=s.product;
    if(v[10]!==JSON.stringify({salesPricing:{version:p.salesPricingVersion,currency:'USD',baseMyrAmountMinor:p.baseMyrAmountMinor,priceId:p.qaPriceId,stripeProductId:p.qaProductId}}))fail('QA_CHECKOUT_CONTEXT_DENIED');
   }else if(v[10]!=='{}')fail('QA_CHECKOUT_CONTEXT_DENIED');s.key=v[2];}
  else if(k==='read'){if(v[0]!==s.key||v.length!==1)fail('QA_CHECKOUT_OWNER_SCOPE');}
  else if(k==='customer'){if(v[0]!==s.actor.userId||v[1]!=='QA'||v.length!==2)fail('QA_CHECKOUT_OWNER_SCOPE');}
  else if(k==='bind'){if(v[0]!==s.actor.userId||v[1]!==s.customer||v[3]!=='QA'||v.length!==4)fail('QA_CHECKOUT_CUSTOMER_SCOPE');}
  else if(k==='readiness'){if(!s.report||v[0]!==s.report.readinessId||v[1]!==s.actor.userId||v.length!==2)fail('QA_CHECKOUT_REPORT_SOURCE_SCOPE');}
  else if(k==='person'){if(!s.report||v[0]!==s.actor.userId||v[1]!==s.report.personId||v.length!==2)fail('QA_CHECKOUT_REPORT_SOURCE_SCOPE');}
  else if(k==='attach'){if(v[0]!==s.order?.checkout_attempt_id||v[1]!==s.session?.id||v[2]!==s.session?.url||v[3]!==new Date(s.session.expires_at*1000).toISOString()||v.length!==5)fail('QA_CHECKOUT_SESSION_SCOPE');}
 }
 function project(k,st,v=[]){const p=Object.create(null);p.bind=(...v)=>{check(k,v);return project(k,st.bind(...v),v);};p.first=async()=>{check(k,v);if(!['read','customer','readiness','person'].includes(k))fail('QA_CHECKOUT_SQL_METHOD');const r=await st.first();s.alive();if(!r&&k==='read'&&s.report)fail('QA_REPORT_ONE_TIME_PURCHASE_ALREADY_BOUND');if(r&&k==='read'){if((s.probe&&r.currency!==s.product.currency)||r.customer_id!==s.actor.userId||r.product_id!==s.product.productId||r.environment!=='QA'||r.amount_minor!==(s.presentation?.amountMinor??s.product.amountMinor)||r.qa_price_id!==s.product.qaPriceId)fail('QA_CHECKOUT_ORDER_SCOPE');s.order=r;}if(r&&k==='customer')s.customer=r.stripe_customer_id;return r;};p.run=async()=>{await s.actorCurrent();check(k,v);if(k==='order'&&s.report){const q=SQL.order.replace("VALUES (?1,?2,?3,'creating',?4,?5,?5,?6,?7,'PENDING',?8,'MYR',?9,?10,?12,?11)","SELECT ?1,?2,?3,'creating',?4,?5,?5,?6,?7,'PENDING',?8,'MYR',?9,?10,?12,?11 WHERE NOT EXISTS(SELECT 1 FROM commerce_checkout_attempts WHERE customer_id=?6 AND product_id=?2 AND environment='QA' AND json_extract(context_json,'$.reportIntentId')=?13)");return db.prepare(q).bind(...v,s.report.readinessId).run();}if(!['order','bind','attach'].includes(k))fail('QA_CHECKOUT_SQL_METHOD');return st.run();};entries.set(p,{k,st,v});return Object.freeze(p);}
 const cap=Object.create(null);cap.prepare=q=>{s.alive();if(membershipReads.has(norm(q)))return metadata(q);const k=Object.keys(SQL).find(k=>(usd&&k==='order'?SQL.order.replace("'PENDING',?8,'MYR',?9","'PENDING',?8,?13,?9"):SQL[k])===norm(q));if(!k)fail('QA_CHECKOUT_SQL_UNKNOWN');return project(k,db.prepare(q));};cap.batch=async ss=>{await s.actorCurrent();s.alive();if(!Array.isArray(ss)||ss.length!==STRIPE_PRODUCT_REGISTRY.filter(p=>p.category!=='ACADEMY').length)fail('QA_CHECKOUT_SQL_BATCH');const rows=ss.map(x=>entries.get(x));if(rows.some(r=>!r||r.k!=='catalog')||new Set(rows.map(r=>r.v[0])).size!==STRIPE_PRODUCT_REGISTRY.filter(p=>p.category!=='ACADEMY').length)fail('QA_CHECKOUT_SQL_BATCH');for(const r of rows)check(r.k,r.v);return db.batch(rows.map(r=>r.st));};for(const k of ['exec','dump','withSession'])cap[k]=()=>fail('QA_CHECKOUT_SQL_METHOD');return Object.freeze(cap);
}
export async function receiveIsolatedCommerceCheckout(context){
 const env=context.env||{},url=new URL(context.request.url);if(env.PHIOS_ISOLATED_COMMERCE_CHECKOUT_ENABLED!=='true'||url.pathname!=='/api/commerce-checkout')return null;
 let s,reportLease;try{
  if(!configured(env)||!isolatedCustomerScope(context)||url.origin!==ORIGIN||url.search||context.request.method!=='POST')fail('QA_CHECKOUT_SCOPE_REQUIRED',403);
  requireSameOrigin(context.request);if(context.request.headers.get('content-type')?.split(';')[0].trim()!=='application/json')fail('QA_CHECKOUT_JSON_REQUIRED',415);
  const actor=await authenticate(context);if(!actor?.verified||!actor.authenticated)fail('QA_CHECKOUT_NATIVE_ACCOUNT_REQUIRED',401);
  const raw=await limitedText(context.request.body,8192,Date.now()+5000);if(new TextEncoder().encode(raw).length>8192)fail('QA_CHECKOUT_INPUT_TOO_LARGE',413);const body=JSON.parse(raw);
  // A bounded billing exercise cannot issue a production readiness receipt.
  const probe=env.PHIOS_ISOLATED_MEMBER_TEST;
  if(probe){
   if(body?.productId!==MEMBER||!['USD','MYR'].includes(body.currency)||
      !/^[a-f0-9]{32}$/.test(probe.run)||context.request.headers.get('idempotency-key')!=='qa-'+probe.run+'-'+body.currency||
      !Number.isSafeInteger(probe.until)||probe.until<=Date.now()||probe.until>Date.now()+7200000||
      probe.subject!==await sha256Hex(actor.userId)||!/^([sr]k)_test_/.test(env.STRIPE_SECRET_KEY||'')||
      env.PHIOS_COMMERCE_LIVE_ENABLED!=='false'||env.OPENAI_API_KEY||env.MANUSCRIPTS||
      env.PHIOS_CONTINUITY_PROVIDER_ENABLED!=='false'||env.REPORT_PROVIDER_LIVE_ALLOWED!=='false')fail('QA_MEMBER_PROBE_DENIED',403);
  }
  if(!body||Object.keys(body).some(k=>!(hasQaReportPurchaseOwner(env,body.productId)?['productId','locale','acceptDigitalPolicy','context','reportLocale','reportLanguageMode']:['productId','locale','acceptDigitalPolicy',...(probe?['currency']:[])]).includes(k))||body.acceptDigitalPolicy!==true||!['en','zh-Hans'].includes(body.locale))fail('QA_CHECKOUT_SELECTORS_ONLY',422);
  if(!/^[A-Za-z0-9._:-]{16,120}$/.test(context.request.headers.get('idempotency-key')||''))fail('QA_CHECKOUT_IDEMPOTENCY_REQUIRED',422);
  await assertIsolatedCommerceRegistry();const registered=isolatedCommerceProduct(env,body.productId),product=probe?commerceStripeProduct(registered,'QA',body.currency):registered,db=bindings.get(env);if(!db)fail('QA_CHECKOUT_BINDING_REQUIRED');if(hasQaReportPurchaseOwner(env,product.productId))reportLease=await bindQaReportPurchaseCheckout(context,body);let active=true;
  s={actor,product,probe,report:reportLease?.descriptor||null,presentation:reportLease?commerceReportQuote(product,body):null,async actorCurrent(){const current=await authenticate(context);if(current?.userId!==actor.userId||current.sessionId!==actor.sessionId)fail('QA_CHECKOUT_SESSION_REVOKED');},book:null,order:null,customer:null,session:null,key:null,expires:Math.min(probe?.until??Infinity,Date.now()+20000,context.data.isolatedTestAccess.expiresAt*1000),alive(){if(!active||Date.now()>this.expires||!configured(env)||!isolatedCustomerScope(context))fail('QA_CHECKOUT_SCOPE_REVOKED');},close(){active=false;}};
  if(bookLanguageIdentity(product.productId)){requireIsolatedBookService(env);s.book=await requireBookPdfReadiness(env,product.productId);}
  const cache=new Map();let accountVerified=false,priceVerified=false;
  const scopedFetch=async(target,options={})=>{
   s.alive();const current=await authenticate(context);if(current?.userId!==actor.userId||current.sessionId!==actor.sessionId)fail('QA_CHECKOUT_SESSION_REVOKED');
   const u=new URL(target),method=options.method||'GET';if(u.origin!=='https://api.stripe.com'||u.search)fail('QA_CHECKOUT_NETWORK_DENIED');let kind;
   if(method==='GET'&&u.pathname==='/v1/account')kind='account';else if(accountVerified&&method==='GET'&&(s.book?u.pathname==='/v1/products/'+product.qaProductId:u.pathname==='/v1/prices/'+product.qaPriceId))kind='price';
   else if(accountVerified&&priceVerified&&method==='POST'&&u.pathname==='/v1/customers'&&!s.customer){kind='customer';const form=new URLSearchParams(options.body);if(options.headers?.['idempotency-key']!==await sha256Hex(`COM-STRIPE-R1/customer/${actor.userId}`)||form.size!==2||form.get('metadata[customer_id]')!==actor.userId||form.get('metadata[environment]')!=='QA')fail('QA_CHECKOUT_CUSTOMER_SCOPE');}
   else if(accountVerified&&priceVerified&&method==='POST'&&u.pathname==='/v1/checkout/sessions'&&s.order&&s.customer){kind='session';const f=new URLSearchParams(options.body),o=s.order;const expected={'adaptive_pricing[enabled]':'false',mode:product.productId===MEMBER?'subscription':'payment',customer:s.customer,'line_items[0][quantity]':'1',success_url:ORIGIN+'/account?commerce_order='+encodeURIComponent(o.checkout_attempt_id),cancel_url:ORIGIN+'/account?commerce_order='+encodeURIComponent(o.checkout_attempt_id)+'&checkout=cancelled',locale:o.locale==='zh-Hans'?'zh':'en'};const m={order_id:o.checkout_attempt_id,commerce_product_id:product.productId,customer_id:actor.userId,environment:'QA',schema_version:'COM-STRIPE-R1',selected_reports:JSON.stringify([product.productId])};if(s.book){Object.assign(m,{book_code:s.book.bookCode,book_language:s.book.language,book_source_sha256:s.book.sourceSha256});Object.assign(expected,{'line_items[0][price_data][currency]':'myr','line_items[0][price_data][product]':product.qaProductId,'line_items[0][price_data][unit_amount]':'8900','custom_text[submit][message]':`Full PDF · ${s.book.bookCode} · ${s.book.language==='en'?'English':'中文'} · RM89. Other languages sold separately.`});}else expected['line_items[0][price]']=product.qaPriceId;if(s.report){for(const key of ['reportLanguageMode','reportLocale','pricingVersion','modifierRule','surchargeAmountMinor'])m[key]=String(s.presentation[key]);if(s.presentation.surchargeAmountMinor)Object.assign(expected,{'line_items[1][price_data][currency]':'myr','line_items[1][price_data][product]':product.qaProductId,'line_items[1][price_data][unit_amount]':String(s.presentation.surchargeAmountMinor),'line_items[1][quantity]':'1'});}for(const [k,v] of Object.entries(m)){expected['metadata['+k+']']=v;expected[(product.productId===MEMBER?'subscription_data':'payment_intent_data')+'[metadata]['+k+']']=v;}const integration=f.get('integration_identifier');if(!/^phios_commerce_qa_[a-z]{8}$/.test(integration||''))fail('QA_CHECKOUT_SESSION_SCOPE');expected.integration_identifier=integration;if(f.size!==Object.keys(expected).length||Object.entries(expected).some(([k,v])=>f.get(k)!==v)||options.headers?.['idempotency-key']!=='checkout-'+s.key)fail('QA_CHECKOUT_SESSION_SCOPE');}
   else fail('QA_CHECKOUT_NETWORK_DENIED');
   const key=method+' '+u.href;if(cache.has(key)){const c=cache.get(key);return new Response(c.text,{status:c.status,headers:{'content-type':'application/json'}});}const r=await(context.fetch||fetch)(u.href,{...options,redirect:'manual',signal:AbortSignal.timeout(Math.max(1,s.expires-Date.now()))});const text=await limitedText(r.body,262144,Math.min(s.expires,Date.now()+5000));if(text.length>262144)fail('QA_CHECKOUT_PROVIDER_RESPONSE');s.alive();let p;try{p=JSON.parse(text);}catch{fail('QA_CHECKOUT_PROVIDER_RESPONSE');}if(!r.ok)fail('QA_CHECKOUT_PROVIDER_REJECTED',502);
   if(kind==='account'){if(p.id!==ACCOUNT)fail('QA_CHECKOUT_ACCOUNT_MISMATCH');accountVerified=true;}else if(kind==='price')priceVerified=true;else if(kind==='customer'){if(!/^cus_[A-Za-z0-9]+$/.test(p.id)||p.livemode!==false||p.metadata?.customer_id!==actor.userId||p.metadata?.environment!=='QA')fail('QA_CHECKOUT_CUSTOMER_SCOPE');s.customer=p.id;}else{if(!/^cs_test_[A-Za-z0-9]+$/.test(p.id)||p.livemode!==false||!/^https:\/\/checkout\.stripe\.com\//.test(p.url||'')||!Number.isSafeInteger(p.expires_at))fail('QA_CHECKOUT_SESSION_SCOPE');s.session=p;}
   cache.set(key,{text,status:r.status});return new Response(text,{status:r.status,headers:{'content-type':'application/json'}});
  };
  const scopedEnv={...env,RUNTIME_DB:capability(db,s),ISOLATED_AUTH_DB:undefined,PHIOS_COMMERCE_QA_ENABLED:'true',PHIOS_COMMERCE_LIVE_ENABLED:'false',PHIOS_P9_CHECKOUT_ENABLED:'false',OPENAI_API_KEY:undefined,REPORT_PROVIDER_LIVE_ALLOWED:'false',PHIOS_SHARED_PAID_REPORT_ENABLED:reportLease?'true':'false',PHIOS_CONTINUITY_PROVIDER_ENABLED:'false',PHIOS_MEMBERSHIP_KNOWLEDGE_EXECUTION_ENABLED:'false'};
  reportLease?.bindEnv(scopedEnv);
  if(probe)bindSandboxBillingProbe(scopedEnv,()=>s.alive());
  else if(product.productId===MEMBER)await bindMembershipCheckoutReadiness(env,scopedEnv,()=>s.alive());
  await verifyStripeQaAccount(scopedEnv,scopedFetch);await verifyCommerceQaPrice(scopedEnv,product,scopedFetch);
  const request=new Request(context.request.url,{method:'POST',headers:context.request.headers,body:raw});return await commerceApi({...context,request,env:scopedEnv,fetch:scopedFetch,data:{...context.data,symbolicAccountIdentity:actor}},'checkout');
 }catch(e){return Response.json({success:false,code:e.code||'QA_CHECKOUT_REJECTED'},{status:Number.isInteger(e.status)?e.status:503,headers:{'Cache-Control':'no-store'}});}finally{s?.close();reportLease?.close();}
}

// Reuse this module's private same-Sandbox binding. Only one exact source-bound
// readiness row can be written; every other SQL mutation remains READ_ONLY.
const sourceReadinessSql='INSERT INTO paid_report_readiness VALUES(?,?,?,?,?,?,?,?,?) ON CONFLICT(readiness_id) DO UPDATE SET state=excluded.state,record_json=excluded.record_json,expires_at=excluded.expires_at,updated_at=excluded.updated_at WHERE paid_report_readiness.owner_account_id=excluded.owner_account_id';
function sourceReadinessDatabase(db,lease,context){
 const readOnly=guardD1Binding(db,'READ_ONLY'),d=lease.descriptor;
 const cap=Object.create(null);
 cap.prepare=q=>{
  lease.alive();if(norm(q)!==sourceReadinessSql)return readOnly.prepare(q);
  const project=values=>Object.freeze({bind:(...v)=>project(v),async run(){
   lease.alive();if(values.length!==9)fail('QA_REPORT_READINESS_SQL_BINDING');
   const [id,owner,product,method,person,state,text,expires,updated]=values;let row;try{row=JSON.parse(text);}catch{fail('QA_REPORT_READINESS_SQL_BINDING');}
   const keys=['ownerAccountId','personId','personVersion','productId','methodCode','readinessId','inputDigest','authorityDigest','preparedDigest','sourceDigest','packDigest','finalHead','fullCiReceiptDigest','publicationPreflightDigest'];
   const allowed=[...keys,'presentation','createdAt','updatedAt','expiresAt','attempts','inputValid','calculationReady','authorityReady','publicationPreflightReady','rendererReady','productionConfigReady','commercialProductReady','state','blockerCode','blockerClass','responsibilityOwner'];
   if(id!==d.readinessId||owner!==d.ownerAccountId||product!==d.productId||method!=='BZR'||person!==d.personId||state!=='READY_TO_PAY'||row.state!==state||keys.some(k=>row[k]!==d[k])||Object.keys(row).some(k=>!allowed.includes(k))||JSON.stringify(row.presentation)!==JSON.stringify({reportLocale:'bilingual',reportLanguageMode:'BILINGUAL'})||row.updatedAt!==updated||row.expiresAt!==expires||!Number.isFinite(expires)||expires<=Date.now()||expires>d.expiresAt||!Number.isSafeInteger(row.attempts)||row.attempts<1||['inputValid','calculationReady','authorityReady','publicationPreflightReady','rendererReady','productionConfigReady','commercialProductReady'].some(k=>row[k]!==true))fail('QA_REPORT_READINESS_SQL_BINDING');
   await lease.readinessSource(context,row);lease.alive();
   // Atomically refuse an existing row with a different source identity rather
   // than overwriting its JSON under the same readiness identifier.
   const identity=['ownerAccountId','readinessId','productId','methodCode','personId','personVersion','inputDigest','authorityDigest','preparedDigest','sourceDigest','packDigest','finalHead','fullCiReceiptDigest','publicationPreflightDigest'];
   const guarded=sourceReadinessSql+' AND paid_report_readiness.product_id=? AND paid_report_readiness.method_code=? AND paid_report_readiness.person_id=?'+identity.map(k=>` AND json_extract(paid_report_readiness.record_json,'$.${k}')=?`).join('');
   const result=await db.prepare(guarded).bind(...values,d.productId,d.methodCode,d.personId,...identity.map(k=>d[k])).run();
   if(result.meta?.changes!==1)fail('QA_REPORT_READINESS_IMMUTABLE_SOURCE_CONFLICT');return result;
  },first:()=>fail('QA_REPORT_READINESS_SQL_METHOD'),all:()=>fail('QA_REPORT_READINESS_SQL_METHOD'),raw:()=>fail('QA_REPORT_READINESS_SQL_METHOD')});
  return project([]);
 };
 for(const k of ['batch','exec','dump','withSession'])cap[k]=()=>fail('QA_REPORT_READINESS_SQL_METHOD');return Object.freeze(cap);
}
export async function receiveIsolatedReportSourceReadiness(context){
 const env=context.env||{},url=new URL(context.request.url);
 if(url.pathname!=='/api/account-paid-report-setup'||context.request.method!=='POST'||env.PHIOS_ISOLATED_REPORT_PURCHASE_ENABLED!=='true'||!hasQaReportPurchaseOwner(env,'COM-REPORT-BAZI-FULL'))return null;
 let lease;const headers={'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff'};
 try{
  if(!configured(env)||!isolatedCustomerScope(context)||url.origin!==ORIGIN||url.search)fail('QA_REPORT_SOURCE_READINESS_ROUTE_REQUIRED',403);
  requireSameOrigin(context.request);if(context.request.headers.get('content-type')?.split(';')[0].trim()!=='application/json')fail('QA_REPORT_READINESS_JSON_REQUIRED',415);
  const raw=await limitedText(context.request.clone().body,2048,Date.now()+5000),selection=JSON.parse(raw);
  // The separate, already-accepted native-source operation keeps its own route.
  if(selection?.operation==='PREPARE_NATIVE_SOURCES')return null;
  if(!selection||selection.methodCode!=='BZR')return null;
  const actor=await authenticate(context);if(!actor?.verified||!actor.authenticated)fail('QA_REPORT_PURCHASE_NATIVE_ACTOR_REQUIRED',401);
  const native={...context,data:{...context.data,symbolicAccountIdentity:actor}};
  lease=await bindQaReportSourceReadiness(native,selection);const db=bindings.get(env);if(!db)fail('QA_CHECKOUT_BINDING_REQUIRED');
  const scopedEnv={...env,RUNTIME_DB:sourceReadinessDatabase(db,lease,native),ISOLATED_AUTH_DB:undefined,REPORT_PROVIDER_LIVE_ALLOWED:'false',PHIOS_SHARED_PAID_REPORT_ENABLED:'false',PHIOS_CONTINUITY_PROVIDER_ENABLED:'false',PHIOS_MEMBERSHIP_KNOWLEDGE_EXECUTION_ENABLED:'false'};
  for(const key of Object.keys(scopedEnv))if(/^(OPENAI|ANTHROPIC|DEEPSEEK|GEMINI|GOOGLE_AI|OPENROUTER).*(API_KEY|ACCESS_TOKEN|SECRET)$/.test(key))delete scopedEnv[key];
  lease.bindEnv(scopedEnv);
  return await accountPaidReportSetupApi({...native,env:scopedEnv});
 }catch(e){return Response.json({ok:false,code:e.code||'QA_REPORT_SOURCE_READINESS_REJECTED'},{status:Number.isInteger(e.status)?e.status:503,headers});}
 finally{lease?.close();}
}
