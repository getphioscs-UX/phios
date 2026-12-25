import {requireStripeCommerce,commerceEnvironment,commerceStripeProduct,STRIPE_LIVE_ACCOUNT,commerceCheckoutAvailable,liveCommerceProductAvailable} from './commerce-environment.js';
import {validateOrderReportPresentation} from './report-presentation.js';
import {
  rawHmacHex,
  sha256Hex,
  verifyRawHmacHex
} from './commerce-crypto.js';

const STRIPE_API = 'https://api.stripe.com/v1';

function stripeSecret(env) {
  const secret = String(env?.STRIPE_SECRET_KEY || '').trim();
  if (!/^(sk|rk)_/.test(secret)) {
    throw Object.assign(new Error('Stripe is not configured.'), {
      status: 503,
      code: 'stripe_not_configured'
    });
  }
  return secret;
}

async function stripeRequest(env, path, options = {}) {
  const response = await (options.fetcher || fetch)(
    `${STRIPE_API}${path}`,
    {
      method: options.method || 'GET',
      headers: {
        authorization: `Bearer ${stripeSecret(env)}`,
        ...(options.apiVersion ? {'Stripe-Version':options.apiVersion} : {}),
        ...(options.idempotencyKey
          ? { 'idempotency-key': options.idempotencyKey }
          : {}),
        ...(options.body
          ? { 'content-type': 'application/x-www-form-urlencoded' }
          : {})
      },
      body: options.body
    }
  );

  let payload = {};
  try {
    payload = await response.json();
  } catch {
    // The normalized error below does not expose Stripe's response body.
  }

  if (!response.ok) {
    throw Object.assign(new Error('Stripe rejected the request.'), {
      status: response.status >= 400 && response.status < 500
        ? 400
        : 502,
      code: 'stripe_request_failed',
      stripeRequestId: response.headers.get('request-id') || ''
    });
  }
  return payload;
}

export async function verifyMonthlyLivePrice(env,product,fetcher){
 if(commerceEnvironment(env)!=='LIVE'||product.productId!=='COM-SUBSCRIPTION-MONTHLY'||product.billingType!=='RECURRING')throw Error('MONTHLY_SCOPE_INVALID');
 requireStripeCommerce(env);
 const p=await stripeRequest(env,'/prices/'+encodeURIComponent(product.qaPriceId),{fetcher});
 if(p.id!==product.qaPriceId||p.product!==product.liveProductId||p.livemode!==true||p.active!==true||
    p.currency!==product.currency.toLowerCase()||p.unit_amount!==product.amountMinor||
    p.type!=='recurring'||p.recurring?.interval!=='month'||p.recurring.interval_count!==1)
   throw Object.assign(Error('MONTHLY_LIVE_PRICE_MISMATCH'),{code:'MONTHLY_LIVE_PRICE_MISMATCH',status:503});
}
export async function verifyCommerceQaPrice(env,product,fetcher){
 if(commerceEnvironment(env)!=='QA')throw Object.assign(Error('QA price verification only.'),{status:503,code:'stripe_qa_required'});
 requireStripeCommerce(env);
 // Existing language PDFs use canonical inline RM89 price_data in checkout,
 // not a fabricated fixed Price ID. Verify the real registered Test Product;
 // book/language/edition are bound separately in the immutable order metadata.
 if(product?.currency==='MYR'&&product?.category==='BOOK'&&product.deliveryFormat==='FULL_PDF_DOWNLOAD'&&/^COM-BOOK-0[1-4]-(ZH|EN)$/.test(product.productId||'')){
  if(product.amountMinor!==8900||product.currency!=='MYR'||!/^prod_[A-Za-z0-9]+$/.test(product.qaProductId||''))throw Object.assign(Error('Sandbox book product binding is required.'),{status:503,code:'stripe_qa_book_product_binding_required'});
  const p=await stripeRequest(env,'/products/'+encodeURIComponent(product.qaProductId),{fetcher});
  if(p.id!==product.qaProductId||p.livemode!==false||p.active!==true)throw Object.assign(Error('Sandbox book product does not match its binding.'),{status:503,code:'stripe_qa_book_product_binding_mismatch'});
  return{productId:p.id,amountMinor:8900,currency:'myr',priceMode:'INLINE_PRICE_DATA',verified:true};
 }
 if(!/^price_[A-Za-z0-9]+$/.test(product?.qaPriceId||'')||!/^prod_[A-Za-z0-9]+$/.test(product?.qaProductId||''))throw Object.assign(Error('Sandbox price binding is required.'),{status:503,code:'stripe_qa_price_binding_required'});
 const p=await stripeRequest(env,`/prices/${encodeURIComponent(product.qaPriceId)}`,{fetcher});
 if(!['MYR','USD'].includes(product.currency)||p.id!==product.qaPriceId||p.product!==product.qaProductId||p.livemode!==false||p.active!==true||p.currency!==product.currency.toLowerCase()||p.unit_amount!==product.amountMinor||Boolean(p.recurring)!==(product.billingType==='RECURRING')||(p.type!==undefined&&p.type!==(product.billingType==='RECURRING'?'recurring':'one_time'))||(product.billingType==='RECURRING'&&(p.recurring.interval!=='month'||(p.recurring.interval_count??1)!==1)))throw Object.assign(Error('Sandbox price does not match its confirmed binding.'),{status:503,code:'stripe_qa_price_binding_mismatch'});
 if(product.category==='ACADEMY'&&product.purchasedCourseLocale&&(p.metadata?.commerce_product_id!==product.productId||p.metadata?.course_id!==product.courseId||p.metadata?.purchased_locale!==product.purchasedCourseLocale))throw Object.assign(Error('ACADEMY_PRICE_LANGUAGE_MISMATCH'),{code:'ACADEMY_PRICE_LANGUAGE_MISMATCH',status:503});
 if(product.category==='BOOK'&&product.baseProductId&&(!p.metadata||p.metadata.commerce_product_id!==product.productId||p.metadata.language!==product.language||p.metadata.publication_book_code!=='BOOK-'+product.publicationVolume))throw Object.assign(Error('Sandbox book language identity does not match.'),{status:503,code:'stripe_qa_book_language_mismatch'});
 return{priceId:p.id,amountMinor:p.unit_amount,currency:p.currency,verified:true};
}
export async function createCheckoutSession({
  env,
  product,
  checkoutAttemptId,
  purchaseId,
  origin,
  locale,
  idempotencyKey,
  fetcher
}) {
  const parameters = new URLSearchParams();
  parameters.set('mode', 'payment');
  parameters.set('customer_creation', 'always');
  parameters.set('billing_address_collection', 'auto');
  parameters.set('line_items[0][quantity]', '1');
  parameters.set('line_items[0][price_data][currency]', 'myr');
  parameters.set(
    'line_items[0][price_data][unit_amount]',
    String(product.amountMinor)
  );
  parameters.set(
    'line_items[0][price_data][product_data][name]',
    product.title
  );
  parameters.set(
    'line_items[0][price_data][product_data][description]',
    `${product.subtitle} · ${product.format} · ${product.pageCount} pages`
  );
  parameters.set(
    'success_url',
    `${origin}/payment-success?session_id={CHECKOUT_SESSION_ID}`
  );
  parameters.set(
    'cancel_url',
    `${origin}/payment-failure?reason=cancelled`
  );
  parameters.set('locale', locale === 'zh-Hans' ? 'zh' : 'en');
  parameters.set('metadata[product_id]', product.productId);
  parameters.set('metadata[product_version]', product.productVersion);
  parameters.set('metadata[checkout_attempt_id]', checkoutAttemptId);
  parameters.set('metadata[purchase_id]', purchaseId);
  parameters.set('metadata[amount_minor]', String(product.amountMinor));
  parameters.set('metadata[currency]', product.currency);

  return stripeRequest(env, '/checkout/sessions', {
    method: 'POST',
    body: parameters,
    idempotencyKey,
    fetcher
  });
}

// QA successor uses this existing adapter. Live mapping is intentionally absent.
export function requireStripeQa(env) {
  if (env?.STRIPE_ENVIRONMENT !== 'QA' || !/^(sk|rk)_test_/.test(String(env.STRIPE_SECRET_KEY || ''))) {
    throw Object.assign(new Error('QA Stripe configuration required.'), {status:503,code:'stripe_qa_required'});
  }
}
export async function stripeQaRequest(env, path, options = {}) {
  const environment=requireStripeCommerce(env);
  const payload=await stripeRequest(env,path,{...options,apiVersion:'2026-07-29.dahlia'});
  if ((payload.livemode!==undefined&&payload.livemode!==(environment==='LIVE')) || payload.data?.some(item=>item.livemode!==undefined&&item.livemode!==(environment==='LIVE'))) throw Object.assign(new Error('Live object rejected.'),{status:502,code:'stripe_live_object_rejected'});
  return payload;
}
export async function verifyStripeQaAccount(env, fetcher) {
  const account=await stripeQaRequest(env,'/account',{fetcher});
  if(account.id!==(commerceEnvironment(env)==='LIVE'?STRIPE_LIVE_ACCOUNT:'acct_1UFr0TBEKXJyHMkK')) throw Object.assign(new Error('Wrong Stripe account.'),{status:503,code:'stripe_qa_account_mismatch'});
}
export function createCanonicalStripeCustomer(env, customerId, idempotencyKey, fetcher) {
  return stripeQaRequest(env,'/customers',{method:'POST',body:new URLSearchParams({'metadata[customer_id]':customerId,'metadata[environment]':commerceEnvironment(env)}),idempotencyKey,fetcher});
}
export async function createCommerceCheckoutSession({env,product,order,customerId,origin,locale,idempotencyKey,fetcher}) {
  if(commerceEnvironment(env)==='LIVE'&&(!commerceCheckoutAvailable(env)||!liveCommerceProductAvailable(env,product.productId)))throw Object.assign(Error('This offering is not open for purchase.'),{status:503,code:'COMMERCE_PRODUCT_NOT_OPEN'});
  product=commerceStripeProduct(product,commerceEnvironment(env));
  const mode=product.billingType==='RECURRING'?'subscription':'payment';
  const metadata={order_id:order.checkout_attempt_id,commerce_product_id:product.productId,customer_id:order.customer_id,environment:commerceEnvironment(env),schema_version:'COM-STRIPE-R1',selected_reports:order.selected_products_json};
  const academy=JSON.parse(order.context_json||'{}').academyAccess;
  if(academy?.version==='ACADEMY_PURCHASE_ACCESS_V2'){
   if(academy.courseId!==product.courseId||academy.purchasedLocale!==product.purchasedCourseLocale||academy.priceId!==product.qaPriceId||academy.stripeProductId!==product.qaProductId||academy.currency!==product.currency||academy.amountMinor!==product.amountMinor)throw Error('ACADEMY_ORDER_LANGUAGE_PRICE_MISMATCH');
   Object.assign(metadata,{course_id:academy.courseId,purchased_locale:academy.purchasedLocale,academy_price_id:academy.priceId,language_policy_version:academy.languagePolicyVersion});
  }
  const body=new URLSearchParams({mode,customer:customerId,'line_items[0][price]':product.qaPriceId,'line_items[0][quantity]':'1',success_url:`${origin}/account?commerce_order=${encodeURIComponent(order.checkout_attempt_id)}`,cancel_url:`${origin}/account?commerce_order=${encodeURIComponent(order.checkout_attempt_id)}&checkout=cancelled`,locale:locale==='zh-Hans'?'zh':'en'});
  // Fixed Owner prices must not be converted again by session-local Adaptive Pricing.
  body.set('adaptive_pricing[enabled]','false');
  if(product.deliveryFormat==='FULL_PDF_DOWNLOAD'){const b=JSON.parse(order.context_json||'{}').bookPdf;if(!b||b.productId!==product.productId||b.language!==product.language)throw Error('BOOK_PDF_METADATA_REQUIRED');Object.assign(metadata,{book_code:b.bookCode,book_language:b.language,book_source_sha256:b.sourceSha256});body.set('custom_text[submit][message]',`Full PDF · ${b.bookCode} · ${b.language==='en'?'English':'中文'} · ${(product.currency==='USD'?'USD':'RM')+(product.amountMinor/100)}. Other languages sold separately.`);}
    if(product.deliveryFormat==='FULL_PDF_DOWNLOAD'&&product.currency==='MYR'&&!product.qaPriceId){
      body.delete('line_items[0][price]');body.set('line_items[0][price_data][currency]','myr');body.set('line_items[0][price_data][product]',product.qaProductId);body.set('line_items[0][price_data][unit_amount]','8900');
    }
    if(product.fulfillmentType==='CONTINUITY_QUOTA_REFILL'){
    body.delete('line_items[0][price]');
    body.set('line_items[0][price_data][currency]','myr');
    body.set('line_items[0][price_data][product]',product.qaProductId);
    body.set('line_items[0][price_data][unit_amount]','1900');
  }
  const presentation=validateOrderReportPresentation(product,order);
  const controlled=JSON.parse(order.context_json||'{}').controlledPurchase;
  if(controlled){
    body.set('discounts[0][coupon]',controlled.couponId);
    metadata.controlled_campaign_id=controlled.campaignId;
    body.set('expires_at',String(Math.min(Math.floor(Date.parse(controlled.expiresAt)/1000),Math.floor(Date.now()/1000)+86400)));
  }
  if(presentation){
    for(const key of ['reportLanguageMode','reportLocale','pricingVersion','modifierRule','surchargeAmountMinor'])metadata[key]=String(presentation[key]);
    if(presentation.surchargeAmountMinor){
      body.set('line_items[1][price_data][currency]',product.currency.toLowerCase());
      body.set('line_items[1][price_data][product]',product.qaProductId);
      body.set('line_items[1][price_data][unit_amount]',String(presentation.surchargeAmountMinor));
      body.set('line_items[1][quantity]','1');
    }
  }
  const suffix=order.checkout_attempt_id.replace('ord_','').slice(0,8).split('').map(c=>String.fromCharCode(97+parseInt(c,16))).join('');
  body.set('integration_identifier',`phios_commerce_${commerceEnvironment(env).toLowerCase()}_${suffix}`);
  for(const [key,value] of Object.entries(metadata)){
    body.set(`metadata[${key}]`,value);
    body.set(`${mode==='subscription'?'subscription_data':'payment_intent_data'}[metadata][${key}]`,value);
  }
  // Dynamic payment methods; never force FPX for subscriptions.
  return stripeQaRequest(env,'/checkout/sessions',{method:'POST',body,idempotencyKey,fetcher});
}
export function retrieveCommerceSession(env,id,fetcher){
  if(!(commerceEnvironment(env)==='LIVE'?/^cs_(?:live_)?[A-Za-z0-9]+$/:/^cs_test_[A-Za-z0-9]+$/).test(id)) throw Object.assign(new Error('Invalid QA session.'),{status:400,code:'qa_session_invalid'});
  return stripeQaRequest(env,`/checkout/sessions/${encodeURIComponent(id)}?expand[]=line_items&expand[]=subscription`,{fetcher});
}
export function retrieveCommerceSubscription(env,id,fetcher){
  if(!/^sub_[A-Za-z0-9]+$/.test(id)) throw Object.assign(new Error('Invalid subscription.'),{status:400,code:'subscription_invalid'});
  return stripeQaRequest(env,`/subscriptions/${encodeURIComponent(id)}`,{fetcher});
}
export function createCommercePortal(env,customerId,origin,fetcher){
  return stripeQaRequest(env,'/billing_portal/sessions',{method:'POST',body:new URLSearchParams({customer:customerId,return_url:`${origin}/account`}),fetcher});
}

export function retrieveCheckoutSession(env, sessionId, fetcher) {
  if (!/^cs_(?:test_|live_)?[A-Za-z0-9]+$/.test(String(sessionId || ''))) {
    throw Object.assign(new Error('Checkout Session ID is invalid.'), {
      status: 400,
      code: 'checkout_session_id_invalid'
    });
  }
  return stripeRequest(
    env,
    `/checkout/sessions/${encodeURIComponent(sessionId)}` +
      '?expand[]=payment_intent&expand[]=customer',
    { fetcher }
  );
}

function signatureParts(header) {
  const parts = {};
  for (const segment of String(header || '').split(',')) {
    const separator = segment.indexOf('=');
    if (separator === -1) continue;
    const key = segment.slice(0, separator).trim();
    const value = segment.slice(separator + 1).trim();
    if (!parts[key]) parts[key] = [];
    parts[key].push(value);
  }
  return parts;
}

export async function verifyStripeWebhook({
  rawBody,
  signatureHeader,
  secret,
  nowSeconds = Math.floor(Date.now() / 1000),
  toleranceSeconds = 300
}) {
  const parts = signatureParts(signatureHeader);
  const timestamp = Number(parts.t?.[0]);
  if (!Number.isInteger(timestamp) || !parts.v1?.length) {
    throw Object.assign(new Error('Stripe signature header is invalid.'), {
      status: 400,
      code: 'stripe_signature_invalid'
    });
  }
  if (Math.abs(nowSeconds - timestamp) > toleranceSeconds) {
    throw Object.assign(new Error('Stripe signature timestamp is stale.'), {
      status: 400,
      code: 'stripe_signature_stale'
    });
  }

  const signedPayload = `${timestamp}.${rawBody}`;
  const valid = (
    await Promise.all(parts.v1.map(signature =>
      verifyRawHmacHex(secret, signedPayload, signature)
    ))
  ).some(Boolean);

  if (!valid) {
    throw Object.assign(new Error('Stripe signature verification failed.'), {
      status: 400,
      code: 'stripe_signature_invalid'
    });
  }
  return {
    timestamp,
    payloadSha256: await sha256Hex(rawBody)
  };
}

export async function createStripeTestSignature(
  rawBody,
  secret,
  timestamp
) {
  const signature = await rawHmacHex(
    secret,
    `${timestamp}.${rawBody}`
  );
  return `t=${timestamp},v1=${signature}`;
}

// Read-only, exact-payment lookup. No account-wide listing, invoice guess or refund write.
export async function findPaidInvoiceForPaymentIntent(env,paymentIntentId,{fetcher,amountMinor,currency='myr'}={}){
 const fail=code=>{throw Object.assign(Error(code),{code,status:503});};
 if(!/^pi_[A-Za-z0-9]+$/.test(paymentIntentId||'')||!Number.isSafeInteger(amountMinor)||amountMinor<=0||!['myr','usd'].includes(currency))fail('CONTINUITY_INVOICE_PAYMENT_LOOKUP_INVALID');
 const query=new URLSearchParams({'payment[type]':'payment_intent','payment[payment_intent]':paymentIntentId,limit:'2'});
 const list=await stripeQaRequest(env,'/invoice_payments?'+query.toString(),{fetcher});
 if(list?.object!=='list'||!Array.isArray(list.data)||list.has_more!==false||list.data.length>1)fail('CONTINUITY_INVOICE_PAYMENT_LOOKUP_AMBIGUOUS');
 if(list.data.length===0)fail('CONTINUITY_INVOICE_PAYMENT_LOOKUP_NOT_READY');
 const row=list.data[0],id=value=>typeof value==='string'?value:value?.id,invoiceId=id(row.invoice);
 if(row.object!=='invoice_payment'||!/^inpay_[A-Za-z0-9]+$/.test(row.id||'')||row.status!=='paid'||row.payment?.type!=='payment_intent'||id(row.payment.payment_intent)!==paymentIntentId||row.livemode!==(commerceEnvironment(env)==='LIVE')||row.currency!==currency||row.amount_paid!==amountMinor||row.amount_requested!==amountMinor||!/^in_[A-Za-z0-9]+$/.test(invoiceId||''))fail('CONTINUITY_INVOICE_PAYMENT_LOOKUP_MISMATCH');
 return Object.freeze({invoiceId,invoicePaymentId:row.id,paymentIntentId});
}

// Exact reading SKUs only. Price/account mode is checked before an order/session is created.
export async function verifySymbolicCommercePrice(env,product,fetcher){
 if(!['COM-READING-TAROT-FULL','COM-READING-ICHING-FULL'].includes(product?.productId))throw Object.assign(Error('SYMBOLIC_PRICE_PRODUCT_REQUIRED'),{status:403,code:'SYMBOLIC_PRICE_PRODUCT_REQUIRED'});
 if(commerceEnvironment(env)==='QA')return verifyCommerceQaPrice(env,product,fetcher);
 requireStripeCommerce(env);
 const selected=commerceStripeProduct(product,'LIVE');
 if(!/^price_[A-Za-z0-9]+$/.test(selected.qaPriceId||'')||!/^prod_[A-Za-z0-9]+$/.test(selected.qaProductId||''))throw Object.assign(Error('SYMBOLIC_LIVE_PRICE_REQUIRED'),{status:503,code:'SYMBOLIC_LIVE_PRICE_REQUIRED'});
 const price=await stripeRequest(env,'/prices/'+encodeURIComponent(selected.qaPriceId),{fetcher});
 if(price.id!==selected.qaPriceId||price.product!==selected.qaProductId||price.livemode!==true||price.active!==true||price.currency!==selected.currency.toLowerCase()||price.unit_amount!==selected.amountMinor||price.recurring||price.type&&price.type!=='one_time')throw Object.assign(Error('SYMBOLIC_LIVE_PRICE_MISMATCH'),{status:503,code:'SYMBOLIC_LIVE_PRICE_MISMATCH'});
 return {priceId:price.id,amountMinor:price.unit_amount,currency:price.currency,verified:true};
}
// Academy keeps its own course/video/locale admission before this shared price check.
// A verified Price alone never opens a course or grants a private asset.
export async function verifyAcademyCommercePrice(env,product,fetcher){
 if(product?.category!=='ACADEMY'||!product.courseId)throw Object.assign(Error('ACADEMY_PRICE_PRODUCT_REQUIRED'),{status:403,code:'ACADEMY_PRICE_PRODUCT_REQUIRED'});
 if(commerceEnvironment(env)==='QA')return verifyCommerceQaPrice(env,product,fetcher);
 requireStripeCommerce(env);const selected=commerceStripeProduct(product,'LIVE');
 const price=await stripeRequest(env,'/prices/'+encodeURIComponent(selected.qaPriceId),{fetcher});
 if(price.id!==selected.qaPriceId||price.product!==selected.qaProductId||price.livemode!==true||price.active!==true||price.currency!==selected.currency.toLowerCase()||price.unit_amount!==selected.amountMinor||price.recurring||price.type&&price.type!=='one_time')throw Object.assign(Error('ACADEMY_LIVE_PRICE_MISMATCH'),{status:503,code:'ACADEMY_LIVE_PRICE_MISMATCH'});
 if(selected.purchasedCourseLocale&&(price.metadata?.commerce_product_id!==selected.productId||price.metadata?.course_id!==selected.courseId||price.metadata?.purchased_locale!==selected.purchasedCourseLocale))throw Object.assign(Error('ACADEMY_PRICE_LANGUAGE_MISMATCH'),{code:'ACADEMY_PRICE_LANGUAGE_MISMATCH',status:503});
 return {priceId:price.id,amountMinor:price.unit_amount,currency:price.currency,verified:true};
}
