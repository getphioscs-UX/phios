import {findPaidInvoiceForPaymentIntent} from './stripe-client.js';
import {sourceRevocationAdmitted} from '../personal-reading/continuity/continuity-source-revocation-admission-r1.js';
import {commerceEnvironment,commerceStripeProduct} from './commerce-environment.js';
import {controlledOrderOffer,verifyControlledPayment} from './controlled-purchase-candidate.js';
import {orderReportPresentation,validateOrderReportPresentation} from './report-presentation.js';
import { BOOK_ONE_PRODUCT, resolveBookOneSourceKey, resolveCommerceBookSourceKey,bookLanguageIdentity,orderBookPdfSource } from './book-product-registry.js';
import { STRIPE_PRODUCT_REGISTRY, commerceProduct, commerceEntitlements, commerceOrderProduct, commerceOrderEntitlements } from '../pws/commercial/stripe-product-registry.js';
import {commerceLog} from './commerce-observability.js';
import {continuityRefillProduct} from '../personal-reading/continuity/continuity-commercial-authority.js';
import {readContinuityQuota} from '../personal-reading/continuity/continuity-quota-d1.js';
import {
  encryptSensitive,
  decryptSensitive,
  randomId,
  randomToken,
  sha256Hex,
  subjectHash
} from './commerce-crypto.js';

function dbFrom(env) {
  const db = env?.RUNTIME_DB;
  if (!db?.prepare) {
    throw Object.assign(new Error('Commerce database is not configured.'), {
      status: 503,
      code: 'commerce_database_not_configured'
    });
  }
  return db;
}

// COM-STRIPE-R1 persists orders in the existing checkout-attempt owner.
// purchase_id remains the paid-order identity; no second order store is created.
export async function ensureCommerceProducts(env, clock=Date.now) {
  const db=dbFrom(env), now=nowIso(clock);
  await db.batch(STRIPE_PRODUCT_REGISTRY.filter(p=>commerceEnvironment(env)==='LIVE'?p.livePriceId:p.category!=='ACADEMY'||Boolean(p.qaProductId&&p.qaPriceId)).map(registered=>{const p=commerceEnvironment(env)==='LIVE'&&registered.active?commerceStripeProduct(registered,'LIVE'):registered;return db.prepare(`INSERT INTO commerce_products
    (product_id,product_version,title,language,format,currency,amount_minor,source_object_key,active,created_at,updated_at,category,billing_type,qa_price_id,qa_product_id)
    VALUES (?1,'COM-STRIPE-R1',?2,?11,?3,'MYR',?4,'',?10,?5,?5,?6,?7,?8,?9)
    ON CONFLICT(product_id) DO UPDATE SET active=excluded.active,title=excluded.title,language=excluded.language,format=excluded.format,amount_minor=excluded.amount_minor,qa_price_id=excluded.qa_price_id,qa_product_id=excluded.qa_product_id,updated_at=excluded.updated_at`)
    .bind(p.productId,p.title,p.fulfillmentType,p.amountMinor,now,p.category,p.billingType,p.qaPriceId,p.qaProductId,p.active?1:0,p.language||'bilingual');}));
}
export async function createCommerceOrder({env,customerId,productId,selectedProducts,idempotencyKeyHash,requestHash,locale,context={},currency='MYR',clock=Date.now}){
  // Future-order boundary only. Historical order/read/webhook owners stay readable.
  if(productId==='COM-REPORT-PROFILE-FULL')throw Object.assign(Error(commerceProduct(productId).checkoutBlockedReason),{code:commerceProduct(productId).checkoutBlockedReason,status:409});
  await ensureCommerceProducts(env,clock);
  const p=commerceStripeProduct(continuityRefillProduct(commerceProduct(productId),context),commerceEnvironment(env),currency,{locale:context.academyAccess?.purchasedLocale}), db=dbFrom(env), now=nowIso(clock);
  await db.prepare(`INSERT OR IGNORE INTO commerce_checkout_attempts
    (checkout_attempt_id,product_id,idempotency_key_hash,status,locale,created_at,updated_at,customer_id,selected_products_json,order_state,amount_minor,currency,qa_price_id,request_hash,environment,context_json)
    VALUES (?1,?2,?3,'creating',?4,?5,?5,?6,?7,'PENDING',?8,${p.currency==='USD'?'?13':"'MYR'"},?9,?10,?12,?11)`)
    .bind(randomId('ord_'),productId,idempotencyKeyHash,locale,now,customerId,JSON.stringify(selectedProducts),context.reportPresentation?.amountMinor??p.amountMinor,p.qaPriceId,requestHash,JSON.stringify(context),commerceEnvironment(env),...(p.currency==='USD'?['USD']:[])).run();
  const order=await db.prepare('SELECT * FROM commerce_checkout_attempts WHERE idempotency_key_hash=?1').bind(idempotencyKeyHash).first();
  if(order.customer_id!==customerId||order.request_hash!==requestHash) throw Object.assign(new Error('Idempotency key conflicts with another request.'),{status:409,code:'idempotency_conflict'});
  return order;
}
export async function commerceOrder(env,id,customerId){
  return dbFrom(env).prepare(`SELECT * FROM commerce_checkout_attempts WHERE checkout_attempt_id=?1 AND environment=?2 ${customerId?'AND customer_id=?3':''}`).bind(...(customerId?[id,commerceEnvironment(env),customerId]:[id,commerceEnvironment(env)])).first();
}
// Language is bound through the immutable purchase -> checkout order relation.
// Bundle children each resolve the same purchased presentation, without a new store.
export async function ownedReportPresentation(env,customerId,productId,clock=Date.now,{purchaseId=null}={}){
 const row=await dbFrom(env).prepare(`SELECT e.entitlement_id,e.entitlement_status,e.purchase_id,o.context_json
 FROM digital_entitlements e JOIN commerce_purchases p ON p.purchase_id=e.purchase_id
 JOIN commerce_checkout_attempts o ON o.checkout_attempt_id=p.checkout_attempt_id
 WHERE e.customer_id=?1 AND e.product_id=?2 AND e.entitlement_status='active'
 AND (e.expires_at IS NULL OR e.expires_at>?3) AND o.review_required=0
 AND o.customer_id=e.customer_id AND p.purchase_state='purchased'
 AND o.order_state IN ('FULFILLED','FULFILLMENT_PENDING') AND o.environment=?4 AND (?5 IS NULL OR e.purchase_id=?5) ORDER BY e.granted_at DESC LIMIT 1`).bind(customerId,productId,nowIso(clock),commerceEnvironment(env),purchaseId).first();
 if(!row)return null;
 const symbolicReadingSnapshot=JSON.parse(row.context_json||'{}').symbolicReadingSnapshot;
 return {entitlement_id:row.entitlement_id,entitlement_status:row.entitlement_status,purchase_id:row.purchase_id,reportPresentation:orderReportPresentation(row),...(symbolicReadingSnapshot?{product_id:productId,symbolicReadingSnapshot}:{} )};
}
export async function commerceCustomerBinding(env,customerId){
  return dbFrom(env).prepare('SELECT * FROM commerce_customer_bindings WHERE customer_id=?1 AND environment=?2').bind(customerId,commerceEnvironment(env)).first();
}
export async function bindCommerceCustomer(env,customerId,stripeCustomerId){
  await dbFrom(env).prepare(`INSERT OR IGNORE INTO commerce_customer_bindings (customer_id,stripe_customer_id,environment,created_at) VALUES (?1,?2,?4,?3)`).bind(customerId,stripeCustomerId,new Date().toISOString(),commerceEnvironment(env)).run();
  const binding=await commerceCustomerBinding(env,customerId);
  if(binding.stripe_customer_id!==stripeCustomerId) throw Object.assign(new Error('Customer binding conflict.'),{status:409,code:'customer_binding_conflict'});
  return binding;
}
export async function attachCommerceCheckout(env,order,session){
  const db=dbFrom(env);
  await db.prepare(`UPDATE commerce_checkout_attempts SET stripe_checkout_session_id=?2,stripe_checkout_url=?3,status='payment_pending',order_state='CHECKOUT_CREATED',expires_at=?4,updated_at=?5 WHERE checkout_attempt_id=?1 AND order_state IN ('PENDING','CHECKOUT_CREATED')`)
    .bind(order.checkout_attempt_id,session.id,session.url,new Date(session.expires_at*1000).toISOString(),new Date().toISOString()).run();
}
export async function setCommercePaymentState(env,orderId,state){
  const status=state==='PAYMENT_FAILED'?'failed':state==='CANCELED'?'cancelled':'payment_pending';
  await dbFrom(env).prepare(`UPDATE commerce_checkout_attempts SET order_state=?2,status=?3,updated_at=?4 WHERE checkout_attempt_id=?1 AND order_state IN ('PENDING','CHECKOUT_CREATED','PAYMENT_PROCESSING','PAYMENT_FAILED','CANCELED')`)
    .bind(orderId,state,status,new Date().toISOString()).run();
  if(state==='PAYMENT_FAILED') commerceLog('PAYMENT_FAILED',{order_id:orderId,status:state});
}
export async function markCommerceReview(env,orderId){
  if(orderId) await dbFrom(env).prepare('UPDATE commerce_checkout_attempts SET review_required=1 WHERE checkout_attempt_id=?1').bind(orderId).run();
}
export async function prepareCommerceBookDelivery(env,order){
  const bookPdf=orderBookPdfSource(order),source=bookPdf?.objectKey||resolveCommerceBookSourceKey(env,order.product_id);
  if(!env[bookPdf?.binding||'BOOKS']?.head||!await env[bookPdf?.binding||'BOOKS'].head(source)||String(env.BOOK_ACCESS_TOKEN_SECRET||'').length<32) throw Object.assign(new Error('Protected book delivery is not ready.'),{status:503,code:'commerce_book_delivery_unconfigured'});
  const entitlementCode=commerceOrderProduct(order).entitlementPolicy;
  const entitlementId=`ent_${order.checkout_attempt_id}_${entitlementCode}`, purchaseId=`pur_${order.checkout_attempt_id}`,now=new Date().toISOString();
  const payload=await encryptSensitive(JSON.stringify({customerId:order.customer_id,purchaseId,productId:order.product_id,...(bookPdf?{bookPdf}:{}),notice:'Licensed to this PHI OS account for personal use only.'}),env.BOOK_ACCESS_TOKEN_SECRET);
  await dbFrom(env).prepare(`INSERT OR IGNORE INTO commerce_watermark_jobs (watermark_job_id,entitlement_id,source_object_key,destination_object_key,watermark_payload_ciphertext,job_status,attempt_count,created_at,updated_at) VALUES (?1,?2,?3,?4,?5,'pending',0,?6,?6)`)
    .bind(`wm_${order.checkout_attempt_id}`,entitlementId,source,`private/books/${order.product_id.toLowerCase()}/watermarked/${purchaseId}.pdf`,payload,now).run();
  return purchaseId;
}
export async function ownedCommerceBook(env,customerId,productId){
  if(bookLanguageIdentity(productId))return dbFrom(env).prepare(`SELECT e.entitlement_id,e.watermark_status,e.watermarked_object_key FROM digital_entitlements e JOIN commerce_purchases p ON p.purchase_id=e.purchase_id JOIN commerce_checkout_attempts o ON o.checkout_attempt_id=p.checkout_attempt_id WHERE e.customer_id=?1 AND p.customer_id=?1 AND o.customer_id=?1 AND e.product_id=?2 AND p.product_id=?2 AND o.product_id=?2 AND e.entitlement_status='active' AND p.purchase_state='purchased' AND p.refunded_amount_minor=0 AND o.review_required=0 AND o.environment=?4 AND o.order_state IN ('FULFILLED','FULFILLMENT_PENDING') AND (e.expires_at IS NULL OR e.expires_at>?3) ORDER BY e.granted_at DESC LIMIT 1`).bind(customerId,productId,new Date().toISOString(),commerceEnvironment(env)).first();
  return dbFrom(env).prepare(`SELECT entitlement_id,watermark_status,watermarked_object_key FROM digital_entitlements WHERE customer_id=?1 AND product_id=?2 AND entitlement_status='active' AND (expires_at IS NULL OR expires_at>?3) ORDER BY granted_at DESC LIMIT 1`).bind(customerId,productId,new Date().toISOString()).first();
}
export async function fulfillCommerceOrder({env,order,session,eventId,clock=Date.now}){
  const db=dbFrom(env), now=nowIso(clock), p=commerceOrderProduct(order), purchaseId=`pur_${order.checkout_attempt_id}`;
  validateOrderReportPresentation(p,order);
  const controlled=controlledOrderOffer(order);
  const paidAmounts=controlled?verifyControlledPayment({offer:controlled,ownerId:order.customer_id,productId:order.product_id,session}):null;
  const actualPaid=paidAmounts?.paidAmountMinor??order.amount_minor;
  const human=p.fulfillmentType==='HUMAN_SERVICE'||p.professionalReviewRequired;
  const subscription=p.billingType==='RECURRING';
  const paidState=human||p.category==='BOOK'||subscription?'FULFILLMENT_PENDING':'FULFILLED';
  const statements=[db.prepare(`INSERT OR IGNORE INTO commerce_purchases
    (purchase_id,product_id,checkout_attempt_id,stripe_checkout_session_id,stripe_payment_intent_id,stripe_customer_id,currency,amount_minor,purchase_state,paid_at,created_at,updated_at,customer_id)
    VALUES (?1,?2,?3,?4,?5,?6,${order.currency==='USD'?'?10':"'MYR'"},?7,'purchased',?8,?8,?8,?9)`)
    .bind(purchaseId,p.productId,order.checkout_attempt_id,session.id,typeof session.payment_intent==='string'?session.payment_intent:session.payment_intent?.id||null,typeof session.customer==='string'?session.customer:session.customer.id,actualPaid,now,order.customer_id,...(order.currency==='USD'?['USD']:[])),
    db.prepare(`UPDATE commerce_checkout_attempts SET status='paid',order_state=?2,updated_at=?3 WHERE checkout_attempt_id=?1 AND order_state NOT IN ('REFUNDED','PARTIALLY_REFUNDED','FULFILLED')`).bind(order.checkout_attempt_id,paidState,now),
    db.prepare(`INSERT OR IGNORE INTO commerce_receipts (receipt_id,receipt_number,purchase_id,receipt_json,issued_at) VALUES (?1,?2,?3,?4,?5)`)
      .bind(`rcp_${order.checkout_attempt_id}`,`PHI-${order.environment||'QA'}-${order.checkout_attempt_id}`,purchaseId,JSON.stringify({purchaseId,productId:p.productId,productTitle:p.title,currency:order.currency||'MYR',amountMinor:actualPaid,displayAmount:actualPaid/100,...(paidAmounts?{controlledPayment:paidAmounts}:{}),reportPresentation:orderReportPresentation(order),issuedAt:now,paymentStatus:'paid',environment:order.environment||'QA'}),now)];
  if(!human&&!subscription&&p.fulfillmentType!=='CONTINUITY_QUOTA_REFILL'){
    const selected=p.productId.includes('BUNDLE')?JSON.parse(order.selected_products_json):[];
    for(const e of commerceOrderEntitlements(order)) statements.push(db.prepare(`INSERT OR IGNORE INTO digital_entitlements
      (entitlement_id,purchase_id,product_id,subject_hash,customer_id,entitlement_code,entitlement_status,watermark_status,granted_at,created_at,updated_at)
      VALUES (?1,?2,?3,?4,?4,?5,'active','pending',?6,?6,?6)`)
      .bind(`ent_${order.checkout_attempt_id}_${e.entitlementCode}`,purchaseId,e.productId,order.customer_id,e.entitlementCode,now));
  }
  if(human) statements.push(db.prepare(`INSERT OR IGNORE INTO commerce_service_fulfillments
    (fulfillment_id,order_id,customer_id,product_id,fulfillment_state,duration_minutes,modality,created_at,updated_at)
    VALUES (?1,?2,?3,?4,'INTAKE_REQUIRED',?5,'UNDECIDED',?6,?6)`)
    .bind(`ful_${order.checkout_attempt_id}`,order.checkout_attempt_id,order.customer_id,p.productId,p.durationMinutes||null,now));
  if(eventId) statements.push(db.prepare(`UPDATE commerce_webhook_events SET processing_status='processed',order_id=?2,processed_at=?3,error_code=NULL WHERE stripe_event_id=?1`).bind(eventId,order.checkout_attempt_id,now));
  const outcomes=await db.batch(statements);
  if(!subscription) commerceLog(changes(outcomes[0])>0?(human?'FULFILLMENT_CREATED':'ENTITLEMENT_GRANTED'):'ENTITLEMENT_SKIPPED_DUPLICATE',{order_id:order.checkout_attempt_id,product_id:p.productId});
  return {orderId:order.checkout_attempt_id,state:paidState};
}
export async function recordCommerceSubscription({env,order,subscription,invoice=null,clock=Date.now}){
  const db=dbFrom(env), now=nowIso(clock);
  const end=Number(subscription.items?.data?.[0]?.current_period_end||subscription.current_period_end||0);
  const invoiceEnd=Number(invoice?.lines?.data?.[0]?.period?.end||0);
  const status=subscription.status==='canceled'?'CANCELED':subscription.status==='unpaid'?'UNPAID':subscription.status==='past_due'?'PAST_DUE':subscription.status==='active'?(subscription.cancel_at_period_end?'CANCEL_AT_PERIOD_END':'ACTIVE'):'INACTIVE';
  await db.prepare(`INSERT INTO commerce_subscriptions (stripe_subscription_id,customer_id,order_id,stripe_customer_id,subscription_status,current_period_end,paid_until,cancel_at_period_end,last_invoice_id,updated_at)
    VALUES (?1,?2,?3,?4,?5,?6,?7,?8,?9,?10)
    ON CONFLICT(stripe_subscription_id) DO UPDATE SET subscription_status=excluded.subscription_status,current_period_end=excluded.current_period_end,paid_until=MAX(commerce_subscriptions.paid_until,excluded.paid_until),cancel_at_period_end=excluded.cancel_at_period_end,last_invoice_id=CASE WHEN excluded.paid_until>=commerce_subscriptions.paid_until THEN COALESCE(excluded.last_invoice_id,commerce_subscriptions.last_invoice_id) ELSE commerce_subscriptions.last_invoice_id END,updated_at=excluded.updated_at`)
    .bind(subscription.id,order.customer_id,order.checkout_attempt_id,typeof subscription.customer==='string'?subscription.customer:subscription.customer.id,status,end,invoiceEnd,subscription.cancel_at_period_end?1:0,invoice?.id||null,now).run();
  const record=await db.prepare('SELECT * FROM commerce_subscriptions WHERE stripe_subscription_id=?1').bind(subscription.id).first();
  const active=['ACTIVE','CANCEL_AT_PERIOD_END'].includes(record.subscription_status)&&record.paid_until>Math.floor(clock()/1000)&&record.current_period_end>Math.floor(clock()/1000);
  if(active) await db.prepare("UPDATE commerce_checkout_attempts SET status='paid',order_state='FULFILLED',updated_at=?2 WHERE checkout_attempt_id=?1 AND order_state NOT IN ('REFUNDED','PARTIALLY_REFUNDED')").bind(order.checkout_attempt_id,now).run();
  // Subscription rows are the temporal authority; entitlement projection uses
  // this paid interval on every account read, even without another webhook.
  return {...record,accessGranted:active};
}
export async function refundCommerceOrder(env,object,{fetcher}={}){
  const db=dbFrom(env), id=typeof object.payment_intent==='string'?object.payment_intent:object.payment_intent?.id;
  let p=await db.prepare("SELECT * FROM commerce_purchases WHERE stripe_payment_intent_id=?1 AND customer_id IS NOT NULL").bind(id||'').first();
  let invoiceId=typeof object.invoice==='string'?object.invoice:object.invoice?.id;
  const customerId=typeof object.customer==='string'?object.customer:object.customer?.id;
  let modernMember=false;
  if(!p&&!invoiceId&&customerId){
   const rows=(await db.prepare(`SELECT DISTINCT s.customer_id FROM commerce_subscriptions s JOIN commerce_checkout_attempts o ON o.checkout_attempt_id=s.order_id AND o.customer_id=s.customer_id JOIN commerce_customer_bindings cb ON cb.customer_id=s.customer_id AND cb.stripe_customer_id=s.stripe_customer_id AND cb.environment=o.environment WHERE s.stripe_customer_id=?1 AND o.environment=?2 AND o.product_id='COM-SUBSCRIPTION-MONTHLY' AND o.review_required=0 LIMIT 2`).bind(customerId,commerceEnvironment(env)).all()).results;
   if(rows.length>1)throw Object.assign(Error('CONTINUITY_REFUND_CUSTOMER_AMBIGUOUS'),{code:'CONTINUITY_REFUND_CUSTOMER_AMBIGUOUS',status:503});
   modernMember=rows.length===1;
  }
  const revocationAdmitted=p?.product_id==='COM-SUBSCRIPTION-MONTHLY'||(!p&&(invoiceId||modernMember))?await sourceRevocationAdmitted(env):false;
  if(modernMember){
   if(!revocationAdmitted)throw Object.assign(Error('CONTINUITY_SOURCE_REVOCATION_SCHEMA_NOT_ADMITTED'),{code:'CONTINUITY_SOURCE_REVOCATION_SCHEMA_NOT_ADMITTED',status:503});
   const found=await findPaidInvoiceForPaymentIntent(env,id,{fetcher,amountMinor:object.amount,currency:object.currency});invoiceId=found.invoiceId;
  }
  const source=revocationAdmitted&&invoiceId?await db.prepare(`SELECT q.*,s.stripe_customer_id,o.environment,p.amount_minor,p.currency,p.product_id,p.customer_id,p.checkout_attempt_id,p.purchase_state FROM continuity_quota_units q JOIN commerce_subscriptions s ON s.stripe_subscription_id=q.stripe_subscription_id AND s.customer_id=q.owner_account_id JOIN commerce_purchases p ON p.purchase_id=q.purchase_id AND p.customer_id=q.owner_account_id JOIN commerce_checkout_attempts o ON o.checkout_attempt_id=p.checkout_attempt_id AND o.customer_id=q.owner_account_id WHERE q.grant_kind='INVOICE' AND q.grant_source_id=?1 AND s.stripe_customer_id=?2 AND o.environment=?3 AND p.product_id='COM-SUBSCRIPTION-MONTHLY'`).bind(invoiceId,customerId||'',commerceEnvironment(env)).first():null;
  if(!p&&source)p=await db.prepare('SELECT * FROM commerce_purchases WHERE purchase_id=?1 AND customer_id=?2').bind(source.purchase_id,source.owner_account_id).first();
  if(!p){if(invoiceId)throw Object.assign(Error(revocationAdmitted?'CONTINUITY_REFUND_SOURCE_RECONCILIATION_REQUIRED':'CONTINUITY_SOURCE_REVOCATION_SCHEMA_NOT_ADMITTED'),{code:revocationAdmitted?'CONTINUITY_REFUND_SOURCE_RECONCILIATION_REQUIRED':'CONTINUITY_SOURCE_REVOCATION_SCHEMA_NOT_ADMITTED',status:503});return null;}
  if(revocationAdmitted&&p.product_id==='COM-SUBSCRIPTION-MONTHLY'&&Number(object.amount_refunded)===p.amount_minor){
   if(!source||source.purchase_id!==p.purchase_id||source.purchase_state!=='purchased'||source.amount_minor!==p.amount_minor||source.currency!==p.currency||object.currency!==(p.currency||'MYR').toLowerCase()||object.amount!==p.amount_minor||object.refunded!==true||!/^ch_[A-Za-z0-9]+$/.test(object.id||'')||!id)throw Object.assign(Error('CONTINUITY_REFUND_SOURCE_RECONCILIATION_REQUIRED'),{code:'CONTINUITY_REFUND_SOURCE_RECONCILIATION_REQUIRED',status:503});
   const payload=JSON.stringify({chargeId:object.id,invoiceId,paymentIntentId:id,ownerAccountId:source.owner_account_id,subscriptionId:source.stripe_subscription_id,environment:commerceEnvironment(env),currency:(p.currency||'MYR').toLowerCase(),amountMinor:p.amount_minor,refundedAmountMinor:p.amount_minor});
   if(source.revoked_at){if(source.revocation_source_id!==object.id||source.revocation_payload_json!==payload)throw Object.assign(Error('CONTINUITY_REFUND_SOURCE_CONFLICT'),{code:'CONTINUITY_REFUND_SOURCE_CONFLICT',status:409});return {orderId:p.checkout_attempt_id,sourceId:invoiceId,sourceRevoked:true,replay:true};}
   await db.prepare('UPDATE continuity_quota_units SET revoked_at=?1,revocation_source_id=?2,revocation_payload_json=?3 WHERE quota_unit_id=?4 AND owner_account_id=?5 AND revoked_at IS NULL').bind(new Date().toISOString(),object.id,payload,source.quota_unit_id,source.owner_account_id).run();
   const stored=await db.prepare('SELECT revocation_source_id,revocation_payload_json FROM continuity_quota_units WHERE quota_unit_id=?1 AND owner_account_id=?2').bind(source.quota_unit_id,source.owner_account_id).first();
   if(stored?.revocation_source_id!==object.id||stored.revocation_payload_json!==payload)throw Object.assign(Error('CONTINUITY_REFUND_SOURCE_CONFLICT'),{code:'CONTINUITY_REFUND_SOURCE_CONFLICT',status:409});
   return {orderId:p.checkout_attempt_id,sourceId:invoiceId,sourceRevoked:true};
  }
  const amount=Number(object.amount_refunded), now=new Date().toISOString();
  if(object.currency!==(p.currency||'MYR').toLowerCase()||!Number.isInteger(amount)||amount<0||amount>p.amount_minor) throw Object.assign(new Error('Refund mismatch.'),{status:422,code:'refund_mismatch'});
  await db.batch([
    db.prepare('UPDATE commerce_purchases SET refunded_amount_minor=MAX(refunded_amount_minor,?2),refunded_at=?3,updated_at=?3 WHERE purchase_id=?1').bind(p.purchase_id,amount,now),
    db.prepare(`UPDATE commerce_checkout_attempts SET order_state=CASE WHEN ?2>=?4 THEN 'REFUNDED' ELSE 'PARTIALLY_REFUNDED' END,review_required=1,updated_at=?3 WHERE checkout_attempt_id=?1 AND order_state<>'REFUNDED'`).bind(p.checkout_attempt_id,Math.max(p.refunded_amount_minor,amount),now,p.amount_minor),
    // Full refund revokes only this purchased language SKU; retain other languages and history.
    ...(bookLanguageIdentity(p.product_id)&&amount===p.amount_minor?[db.prepare("UPDATE digital_entitlements SET entitlement_status='revoked',updated_at=?4 WHERE purchase_id=?1 AND customer_id=?2 AND product_id=?3 AND entitlement_status='active'").bind(p.purchase_id,p.customer_id,p.product_id,now)]:[])
  ]);
  // No blanket revocation policy for these successor products has been approved.
  return {orderId:p.checkout_attempt_id,reviewRequired:true};
}
export async function commerceAccountProjection(env,customerId,clock=Date.now){
  const db=dbFrom(env), time=Math.floor(clock()/1000);
  const [orders,entitlements,subscriptions,services]=await Promise.all([
    db.prepare(`SELECT o.checkout_attempt_id AS orderId,o.product_id AS productId,o.order_state AS state,o.amount_minor AS amountMinor,o.currency,o.review_required AS reviewRequired,o.context_json,p.amount_minor AS paidAmountMinor FROM commerce_checkout_attempts o LEFT JOIN commerce_purchases p ON p.checkout_attempt_id=o.checkout_attempt_id WHERE o.customer_id=?1 AND o.environment=?2 ORDER BY o.created_at DESC LIMIT 100`).bind(customerId,commerceEnvironment(env)).all(),
    db.prepare(`SELECT product_id AS productId,entitlement_code AS entitlementCode,entitlement_status AS status,watermark_status AS deliveryState FROM digital_entitlements e WHERE customer_id=?1 AND entitlement_status='active' AND (expires_at IS NULL OR expires_at>?2) AND EXISTS(SELECT 1 FROM commerce_purchases p JOIN commerce_checkout_attempts o ON o.checkout_attempt_id=p.checkout_attempt_id WHERE p.purchase_id=e.purchase_id AND o.environment=?3)`).bind(customerId,nowIso(clock),commerceEnvironment(env)).all(),
    db.prepare('SELECT stripe_subscription_id AS subscriptionId,subscription_status AS status,current_period_end AS currentPeriodEnd,paid_until AS paidUntil,cancel_at_period_end AS cancelAtPeriodEnd FROM commerce_subscriptions s WHERE customer_id=?1 AND EXISTS(SELECT 1 FROM commerce_checkout_attempts o WHERE o.checkout_attempt_id=s.order_id AND o.environment=?2)').bind(customerId,commerceEnvironment(env)).all(),
    db.prepare('SELECT product_id AS productId,fulfillment_state AS state,duration_minutes AS durationMinutes,modality FROM commerce_service_fulfillments s WHERE customer_id=?1 AND EXISTS(SELECT 1 FROM commerce_checkout_attempts o WHERE o.checkout_attempt_id=s.order_id AND o.environment=?2)').bind(customerId,commerceEnvironment(env)).all()
  ]);
  let continuityQuota=null; if(subscriptions.results.some(s=>['ACTIVE','CANCEL_AT_PERIOD_END'].includes(s.status)&&s.paidUntil>time&&s.currentPeriodEnd>time))try{const q=await readContinuityQuota(env,customerId,clock);continuityQuota={subscriptionId:q.subscriptionId,remainingMicroUSD:q.units.reduce((n,u)=>n+u.remainingMicroUSD,0),refillRequired:q.units.every(u=>u.remainingMicroUSD===0),refillAmountMinor:1900};}catch{continuityQuota={state:'UNVERIFIED'};}
  return {continuityQuota,orders:orders.results.map(({context_json,...row})=>{const offer=controlledOrderOffer({context_json,customer_id:customerId,product_id:row.productId,amount_minor:row.amountMinor});return {...row,reportPresentation:orderReportPresentation({context_json}),...(offer?{controlledPayment:{originalAmountMinor:offer.originalAmountMinor,discountAmountMinor:offer.discountAmountMinor,payableAmountMinor:offer.paidAmountMinor,paidAmountMinor:row.paidAmountMinor??null,currency:'MYR'}}:{})};}),entitlements:entitlements.results,subscriptions:subscriptions.results.map(s=>({...s,entitlementCode:'PHIOS_MEMBERSHIP',accessGranted:['ACTIVE','CANCEL_AT_PERIOD_END'].includes(s.status)&&s.paidUntil>time&&s.currentPeriodEnd>time})),services:services.results};
}

function changes(result) {
  return Number(
    result?.meta?.changes ??
    result?.changes ??
    0
  );
}

function nowIso(clock) {
  return new Date(clock()).toISOString();
}

function addSeconds(iso, seconds) {
  return new Date(Date.parse(iso) + seconds * 1000).toISOString();
}

export async function ensureBookProduct(env, clock = Date.now) {
  const db = dbFrom(env);
  const now = nowIso(clock);
  await db.prepare(`
    INSERT INTO commerce_products (
      product_id, product_version, title, language, format, currency,
      amount_minor, source_object_key, source_sha256, active,
      created_at, updated_at
    ) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, 1, ?10, ?10)
    ON CONFLICT(product_id) DO UPDATE SET
      product_version = excluded.product_version,
      title = excluded.title,
      language = excluded.language,
      format = excluded.format,
      currency = excluded.currency,
      amount_minor = excluded.amount_minor,
      source_object_key = excluded.source_object_key,
      source_sha256 = excluded.source_sha256,
      updated_at = excluded.updated_at
  `).bind(
    BOOK_ONE_PRODUCT.productId,
    BOOK_ONE_PRODUCT.productVersion,
    BOOK_ONE_PRODUCT.title,
    BOOK_ONE_PRODUCT.language,
    BOOK_ONE_PRODUCT.format,
    BOOK_ONE_PRODUCT.currency,
    BOOK_ONE_PRODUCT.amountMinor,
    resolveBookOneSourceKey(env),
    /^[0-9a-f]{64}$/i.test(String(env.BOOK_ONE_SOURCE_SHA256 || ''))
      ? String(env.BOOK_ONE_SOURCE_SHA256).toLowerCase()
      : null,
    now
  ).run();
}

export async function createCheckoutAttempt({
  env,
  checkoutAttemptId,
  idempotencyKeyHash,
  locale,
  clock = Date.now
}) {
  const db = dbFrom(env);
  await ensureBookProduct(env, clock);
  const now = nowIso(clock);
  await db.prepare(`
    INSERT OR IGNORE INTO commerce_checkout_attempts (
      checkout_attempt_id, product_id, idempotency_key_hash, status,
      locale, created_at, updated_at
    ) VALUES (?1, ?2, ?3, 'creating', ?4, ?5, ?5)
  `).bind(
    checkoutAttemptId,
    BOOK_ONE_PRODUCT.productId,
    idempotencyKeyHash,
    locale,
    now
  ).run();
  return db.prepare(`
    SELECT * FROM commerce_checkout_attempts
    WHERE idempotency_key_hash = ?1
    LIMIT 1
  `).bind(idempotencyKeyHash).first();
}

export async function attachStripeCheckout({
  env,
  checkoutAttemptId,
  session,
  clock = Date.now
}) {
  const now = nowIso(clock);
  await dbFrom(env).prepare(`
    UPDATE commerce_checkout_attempts
    SET stripe_checkout_session_id = ?2,
        stripe_checkout_url = ?3,
        status = 'payment_pending',
        expires_at = ?4,
        updated_at = ?5
    WHERE checkout_attempt_id = ?1
  `).bind(
    checkoutAttemptId,
    session.id,
    session.url,
    session.expires_at
      ? new Date(Number(session.expires_at) * 1000).toISOString()
      : null,
    now
  ).run();
}

export async function markCheckoutFailed(
  env,
  checkoutAttemptId,
  status = 'failed',
  clock = Date.now
) {
  const allowed = ['failed', 'expired', 'cancelled'];
  const normalized = allowed.includes(status) ? status : 'failed';
  await dbFrom(env).prepare(`
    UPDATE commerce_checkout_attempts
    SET status = ?2, updated_at = ?3
    WHERE checkout_attempt_id = ?1 AND status <> 'paid'
  `).bind(checkoutAttemptId, normalized, nowIso(clock)).run();
}

function buyerFromSession(session) {
  const email = String(
    session?.customer_details?.email ||
    session?.customer_email ||
    ''
  ).trim().toLowerCase();
  if (!email || !email.includes('@')) {
    throw Object.assign(new Error('Paid Checkout Session has no buyer email.'), {
      status: 422,
      code: 'buyer_email_missing'
    });
  }
  return {
    email,
    name: String(session?.customer_details?.name || '').trim().slice(0, 200)
  };
}

export function validatePaidBookSession(session) {
  const metadata = session?.metadata || {};
  const valid = (
    session?.mode === 'payment' &&
    session?.payment_status === 'paid' &&
    metadata.product_id === BOOK_ONE_PRODUCT.productId &&
    metadata.product_version === BOOK_ONE_PRODUCT.productVersion &&
    metadata.currency === BOOK_ONE_PRODUCT.currency &&
    Number(metadata.amount_minor) === BOOK_ONE_PRODUCT.amountMinor &&
    String(session?.currency || '').toUpperCase() === BOOK_ONE_PRODUCT.currency &&
    Number(session?.amount_total) === BOOK_ONE_PRODUCT.amountMinor &&
    metadata.checkout_attempt_id &&
    metadata.purchase_id
  );
  if (!valid) {
    throw Object.assign(new Error(
      'Checkout Session does not match the frozen Book I product contract.'
    ), {
      status: 422,
      code: 'checkout_product_contract_mismatch'
    });
  }
  return metadata;
}

export async function fulfillPaidBookSession({
  env,
  session,
  clock = Date.now
}) {
  const metadata = validatePaidBookSession(session);
  const buyer = buyerFromSession(session);
  const db = dbFrom(env);
  await ensureBookProduct(env, clock);
  const secret = String(env.BOOK_ACCESS_TOKEN_SECRET || '');
  const now = nowIso(clock);
  const emailHash = await subjectHash(buyer.email, secret);
  const encryptedEmail = await encryptSensitive(buyer.email, secret);
  const encryptedName = buyer.name
    ? await encryptSensitive(buyer.name, secret)
    : null;
  const entitlementId = `ent_${metadata.purchase_id.replace(/^pur_/, '')}`;
  const receiptId = `rcp_${metadata.purchase_id.replace(/^pur_/, '')}`;
  const receiptNumber =
    `PHI-${now.slice(0, 4)}-${metadata.purchase_id.slice(-10).toUpperCase()}`;
  const destinationKey =
    `private/books/book-one/watermarked/${metadata.purchase_id}.pdf`;
  const watermarkPayload = await encryptSensitive(JSON.stringify({
    purchaserEmail: buyer.email,
    purchaserName: buyer.name,
    receiptNumber,
    purchaseId: metadata.purchase_id,
    notice: 'Licensed to the named purchaser for personal use only.'
  }), secret);
  const receipt = {
    receiptNumber,
    issuedAt: now,
    merchant: 'PHI OS',
    productId: BOOK_ONE_PRODUCT.productId,
    productTitle: BOOK_ONE_PRODUCT.title,
    currency: BOOK_ONE_PRODUCT.currency,
    amountMinor: BOOK_ONE_PRODUCT.amountMinor,
    displayAmount: BOOK_ONE_PRODUCT.displayPrice,
    purchaseId: metadata.purchase_id,
    stripeCheckoutSessionId: session.id,
    paymentStatus: 'paid',
    delivery: 'purchaser-watermarked-pdf'
  };

  const statements = [
    db.prepare(`
      UPDATE commerce_checkout_attempts
      SET stripe_checkout_session_id = ?2,
          status = 'paid',
          updated_at = ?3
      WHERE checkout_attempt_id = ?1
    `).bind(metadata.checkout_attempt_id, session.id, now),
    db.prepare(`
      INSERT INTO commerce_purchases (
        purchase_id, product_id, checkout_attempt_id,
        stripe_checkout_session_id, stripe_payment_intent_id,
        stripe_customer_id, buyer_email_ciphertext, buyer_email_hash,
        buyer_name_ciphertext, currency, amount_minor, refunded_amount_minor,
        purchase_state, paid_at, created_at, updated_at
      ) VALUES (
        ?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11, 0,
        'purchased', ?12, ?12, ?12
      )
      ON CONFLICT(stripe_checkout_session_id) DO UPDATE SET
        stripe_payment_intent_id = COALESCE(
          commerce_purchases.stripe_payment_intent_id,
          excluded.stripe_payment_intent_id
        ),
        stripe_customer_id = COALESCE(
          commerce_purchases.stripe_customer_id,
          excluded.stripe_customer_id
        ),
        updated_at = excluded.updated_at
    `).bind(
      metadata.purchase_id,
      BOOK_ONE_PRODUCT.productId,
      metadata.checkout_attempt_id,
      session.id,
      typeof session.payment_intent === 'string'
        ? session.payment_intent
        : session.payment_intent?.id || null,
      typeof session.customer === 'string'
        ? session.customer
        : session.customer?.id || null,
      encryptedEmail,
      emailHash,
      encryptedName,
      BOOK_ONE_PRODUCT.currency,
      BOOK_ONE_PRODUCT.amountMinor,
      now
    ),
    db.prepare(`
      INSERT OR IGNORE INTO digital_entitlements (
        entitlement_id, purchase_id, product_id, subject_hash,
        entitlement_status, watermark_status, granted_at,
        created_at, updated_at
      ) VALUES (?1, ?2, ?3, ?4, 'active', 'pending', ?5, ?5, ?5)
    `).bind(
      entitlementId,
      metadata.purchase_id,
      BOOK_ONE_PRODUCT.productId,
      emailHash,
      now
    ),
    db.prepare(`
      INSERT OR IGNORE INTO commerce_receipts (
        receipt_id, receipt_number, purchase_id, receipt_json, issued_at
      ) VALUES (?1, ?2, ?3, ?4, ?5)
    `).bind(
      receiptId,
      receiptNumber,
      metadata.purchase_id,
      JSON.stringify(receipt),
      now
    ),
    db.prepare(`
      INSERT OR IGNORE INTO commerce_delivery_messages (
        delivery_message_id, purchase_id, channel, delivery_type,
        delivery_status, attempt_count, created_at, updated_at
      ) VALUES (
        ?1, ?2, 'email', 'receipt_and_book_delivery',
        'pending', 0, ?3, ?3
      )
    `).bind(
      `msg_${metadata.purchase_id.replace(/^pur_/, '')}`,
      metadata.purchase_id,
      now
    ),
    db.prepare(`
      INSERT OR IGNORE INTO commerce_watermark_jobs (
        watermark_job_id, entitlement_id, source_object_key,
        destination_object_key, watermark_payload_ciphertext,
        job_status, attempt_count, created_at, updated_at
      ) VALUES (?1, ?2, ?3, ?4, ?5, 'pending', 0, ?6, ?6)
    `).bind(
      `wm_${metadata.purchase_id.replace(/^pur_/, '')}`,
      entitlementId,
      resolveBookOneSourceKey(env),
      destinationKey,
      watermarkPayload,
      now
    )
  ];
  await db.batch(statements);
  return purchaseAccessBySession(env, session.id);
}

export async function purchaseAccessBySession(env, sessionId) {
  return dbFrom(env).prepare(`
    SELECT
      p.purchase_id,
      p.product_id,
      p.stripe_checkout_session_id,
      p.purchase_state,
      p.currency,
      p.amount_minor,
      p.paid_at,
      e.entitlement_id,
      e.entitlement_status,
      e.watermark_status,
      e.watermarked_object_key,
      r.receipt_number,
      r.receipt_json
    FROM commerce_purchases p
    LEFT JOIN digital_entitlements e ON e.purchase_id = p.purchase_id
    LEFT JOIN commerce_receipts r ON r.purchase_id = p.purchase_id
    WHERE p.stripe_checkout_session_id = ?1
    LIMIT 1
  `).bind(sessionId).first();
}

export async function purchaseAccessByClaims(env, claims) {
  return dbFrom(env).prepare(`
    SELECT
      p.purchase_id,
      p.product_id,
      p.purchase_state,
      p.currency,
      p.amount_minor,
      p.paid_at,
      e.entitlement_id,
      e.entitlement_status,
      e.watermark_status,
      e.watermarked_object_key,
      e.expires_at,
      r.receipt_number,
      r.receipt_json
    FROM digital_entitlements e
    JOIN commerce_purchases p ON p.purchase_id = e.purchase_id
    LEFT JOIN commerce_receipts r ON r.purchase_id = p.purchase_id
    WHERE e.entitlement_id = ?1
      AND p.purchase_id = ?2
    LIMIT 1
  `).bind(claims.entitlementId, claims.purchaseId).first();
}

export async function registerWebhookEvent({
  env,
  event,
  payloadSha256,
  clock = Date.now
}) {
  const db = dbFrom(env);
  const result = await db.prepare(`
    INSERT OR IGNORE INTO commerce_webhook_events (
      stripe_event_id, event_type, livemode, payload_sha256,
      processing_status, received_at
    ) VALUES (?1, ?2, ?3, ?4, 'received', ?5)
  `).bind(
    event.id,
    event.type,
    event.livemode ? 1 : 0,
    payloadSha256,
    nowIso(clock)
  ).run();
  if (changes(result) > 0) return true;

  const existing = await db.prepare(`
    SELECT payload_sha256, processing_status
    FROM commerce_webhook_events
    WHERE stripe_event_id = ?1
    LIMIT 1
  `).bind(event.id).first();
  if (!existing || existing.payload_sha256 !== payloadSha256) {
    throw Object.assign(new Error('Stripe event replay payload does not match.'), {
      status: 400,
      code: 'stripe_event_replay_mismatch'
    });
  }
  if (['processed', 'ignored', 'failed_terminal'].includes(existing.processing_status)) return false;

  const retry = await db.prepare(`
    UPDATE commerce_webhook_events
    SET processing_status = 'received',
        error_code = NULL,
        received_at = ?2,
        processed_at = NULL
    WHERE stripe_event_id = ?1
      AND processing_status IN ('failed', 'received', 'processing')
  `).bind(event.id, nowIso(clock)).run();
  return changes(retry) > 0;
}

export async function finishWebhookEvent({
  env,
  eventId,
  status,
  errorCode = null,
  clock = Date.now
}) {
  await dbFrom(env).prepare(`
    UPDATE commerce_webhook_events
    SET processing_status = ?2,
        error_code = ?3,
        processed_at = ?4
    WHERE stripe_event_id = ?1
  `).bind(eventId, status, errorCode, nowIso(clock)).run();
}

export async function applyRefund({
  env,
  paymentIntentId,
  refundedAmountMinor,
  clock = Date.now
}) {
  const db = dbFrom(env);
  const purchase = await db.prepare(`
    SELECT purchase_id, amount_minor, refunded_amount_minor, purchase_state
    FROM commerce_purchases
    WHERE stripe_payment_intent_id = ?1
    LIMIT 1
  `).bind(paymentIntentId).first();
  if (!purchase) return { matched: false };

  const amount = Math.max(
    Number(purchase.refunded_amount_minor || 0),
    Number(refundedAmountMinor || 0)
  );
  const fullyRefunded = amount >= Number(purchase.amount_minor);
  const now = nowIso(clock);
  const statements = [
    db.prepare(`
      UPDATE commerce_purchases
      SET refunded_amount_minor = ?2,
          purchase_state = CASE WHEN ?3 = 1 THEN 'refunded' ELSE purchase_state END,
          refunded_at = CASE WHEN ?3 = 1 THEN ?4 ELSE refunded_at END,
          updated_at = ?4
      WHERE purchase_id = ?1
    `).bind(purchase.purchase_id, amount, fullyRefunded ? 1 : 0, now)
  ];
  if (fullyRefunded) {
    statements.push(
      db.prepare(`
        UPDATE digital_entitlements
        SET entitlement_status = 'refunded',
            revoked_at = ?2,
            updated_at = ?2
        WHERE purchase_id = ?1
      `).bind(purchase.purchase_id, now),
      db.prepare(`
        UPDATE commerce_download_tokens
        SET revoked_at = ?2
        WHERE entitlement_id IN (
          SELECT entitlement_id FROM digital_entitlements WHERE purchase_id = ?1
        ) AND revoked_at IS NULL
      `).bind(purchase.purchase_id, now)
    );
  }
  await db.batch(statements);
  return { matched: true, fullyRefunded, purchaseId: purchase.purchase_id };
}

export async function issueDownloadToken({
  env,
  entitlementId,
  purpose = 'buyer_download',
  lifetimeSeconds = BOOK_ONE_PRODUCT.downloadTokenLifetimeSeconds,
  maxUses = BOOK_ONE_PRODUCT.downloadTokenMaxUses,
  clock = Date.now
}) {
  const rawToken = randomToken(32);
  const tokenHash = await sha256Hex(rawToken);
  const tokenId = randomId('dlt_');
  const createdAt = nowIso(clock);
  const expiresAt = addSeconds(createdAt, lifetimeSeconds);
  await dbFrom(env).prepare(`
    INSERT INTO commerce_download_tokens (
      token_id, entitlement_id, token_hash, purpose, expires_at,
      max_uses, use_count, created_at
    ) VALUES (?1, ?2, ?3, ?4, ?5, ?6, 0, ?7)
  `).bind(
    tokenId,
    entitlementId,
    tokenHash,
    purpose,
    expiresAt,
    maxUses,
    createdAt
  ).run();
  return { rawToken, tokenId, expiresAt, maxUses };
}

export async function consumeDownloadToken({
  env,
  rawToken,
  customerId=null,
  clock = Date.now
}) {
  const db = dbFrom(env);
  const tokenHash = await sha256Hex(rawToken);
  const now = nowIso(clock);
  const authorization = await db.prepare(`
    SELECT
      t.token_id,
      t.entitlement_id,
      t.expires_at,
      t.max_uses,
      t.use_count,
      e.entitlement_status,
      e.watermark_status,
      e.watermarked_object_key,
      e.product_id,e.customer_id,e.purchase_id,e.expires_at AS entitlement_expires_at,
      p.product_id AS purchase_product_id,p.customer_id AS purchase_customer_id,p.purchase_state,p.refunded_amount_minor,
      o.product_id AS order_product_id,o.customer_id AS order_customer_id,o.context_json,o.environment,o.order_state,o.review_required
    FROM commerce_download_tokens t
    JOIN digital_entitlements e ON e.entitlement_id = t.entitlement_id
    JOIN commerce_purchases p ON p.purchase_id = e.purchase_id
    LEFT JOIN commerce_checkout_attempts o ON o.checkout_attempt_id=p.checkout_attempt_id
    WHERE t.token_hash = ?1
      AND t.revoked_at IS NULL
      AND t.expires_at > ?2
      AND t.use_count < t.max_uses
      AND e.entitlement_status = 'active'
      AND (e.expires_at IS NULL OR e.expires_at > ?2)
      AND e.watermark_status = 'ready'
      AND e.watermarked_object_key IS NOT NULL
      AND p.purchase_state = 'purchased'
    LIMIT 1
  `).bind(tokenHash, now).first();
  if (!authorization) return null;
  if(bookLanguageIdentity(authorization.product_id)){
    if(!customerId||customerId!==authorization.customer_id||customerId!==authorization.purchase_customer_id||customerId!==authorization.order_customer_id||authorization.product_id!==authorization.purchase_product_id||authorization.product_id!==authorization.order_product_id||authorization.environment!==commerceEnvironment(env)||authorization.review_required||authorization.refunded_amount_minor||!['FULFILLED','FULFILLMENT_PENDING'].includes(authorization.order_state))return null;
    try{authorization.bookPdf=orderBookPdfSource({...authorization,product_id:authorization.product_id});}catch{return null;}
    if(authorization.watermarked_object_key!==`private/books/${authorization.product_id.toLowerCase()}/watermarked/${authorization.purchase_id}.pdf`)return null;
  }

  const result = await db.prepare(`
    UPDATE commerce_download_tokens
    SET use_count = use_count + 1,
        last_used_at = ?2
    WHERE token_id = ?1
      AND revoked_at IS NULL
      AND expires_at > ?2
      AND use_count < max_uses
  `).bind(authorization.token_id, now).run();
  return changes(result) > 0 ? authorization : null;
}

export async function recordDownload({
  env,
  authorization,
  requestFingerprint,
  clock = Date.now
}) {
  await dbFrom(env).prepare(`
    INSERT INTO commerce_download_events (
      download_event_id, entitlement_id, token_id, object_key,
      request_fingerprint, downloaded_at
    ) VALUES (?1, ?2, ?3, ?4, ?5, ?6)
  `).bind(
    randomId('dle_'),
    authorization.entitlement_id,
    authorization.token_id,
    authorization.watermarked_object_key,
    requestFingerprint,
    nowIso(clock)
  ).run();
}

export async function watermarkJobForPurchase(env, purchaseId) {
  return dbFrom(env).prepare(`
    SELECT
      j.watermark_job_id,
      j.entitlement_id,
      j.source_object_key,
      j.destination_object_key,
      j.watermark_payload_ciphertext,
      j.job_status,
      j.attempt_count
    FROM commerce_watermark_jobs j
    JOIN digital_entitlements e ON e.entitlement_id = j.entitlement_id
    WHERE e.purchase_id = ?1
    LIMIT 1
  `).bind(purchaseId).first();
}

export async function watermarkJobById(env, watermarkJobId) {
  return dbFrom(env).prepare(`
    SELECT
      j.watermark_job_id,
      j.entitlement_id,
      j.source_object_key,
      j.destination_object_key,
      j.watermark_payload_ciphertext,
      j.job_status,
      j.attempt_count,
      e.purchase_id
    FROM commerce_watermark_jobs j
    JOIN digital_entitlements e ON e.entitlement_id = j.entitlement_id
    WHERE j.watermark_job_id = ?1
    LIMIT 1
  `).bind(watermarkJobId).first();
}

export async function deliveryRecordForPurchase(env, purchaseId) {
  return dbFrom(env).prepare(`
    SELECT
      p.purchase_id,
      p.buyer_email_ciphertext,
      p.buyer_name_ciphertext,
      p.purchase_state,
      e.entitlement_id,
      e.entitlement_status,
      e.watermark_status,
      e.watermarked_object_key,
      r.receipt_number,
      r.receipt_json,
      m.delivery_status,
      m.attempt_count
    FROM commerce_purchases p
    JOIN digital_entitlements e ON e.purchase_id = p.purchase_id
    JOIN commerce_receipts r ON r.purchase_id = p.purchase_id
    JOIN commerce_delivery_messages m ON m.purchase_id = p.purchase_id
    WHERE p.purchase_id = ?1
      AND m.delivery_type = 'receipt_and_book_delivery'
    LIMIT 1
  `).bind(purchaseId).first();
}

export const BOOK_WATERMARK_PROCESS_SQL=Object.freeze(["\n      UPDATE commerce_watermark_jobs\n      SET job_status = 'processing',\n          attempt_count = attempt_count + 1,\n          started_at = COALESCE(started_at, ?2),\n          updated_at = ?2\n      WHERE watermark_job_id = ?1\n        AND job_status IN ('pending', 'failed')\n    ", "\n      UPDATE digital_entitlements\n      SET watermark_status = 'processing', updated_at = ?2\n      WHERE entitlement_id = (\n        SELECT entitlement_id FROM commerce_watermark_jobs\n        WHERE watermark_job_id = ?1 AND job_status='processing' AND updated_at=?2\n      )\n    "]);
export async function markWatermarkProcessing(
  env,
  watermarkJobId,
  clock = Date.now
) {
  const db = dbFrom(env);
  const now = nowIso(clock);
  const outcomes=await db.batch([
    db.prepare(BOOK_WATERMARK_PROCESS_SQL[0]).bind(watermarkJobId, now),
    db.prepare(BOOK_WATERMARK_PROCESS_SQL[1]).bind(watermarkJobId, now)
  ]);
  return changes(outcomes[0])>0;
}

export const BOOK_WATERMARK_READY_SQL=Object.freeze(["\n      UPDATE commerce_watermark_jobs\n      SET job_status = 'completed',\n          destination_object_key = ?2,\n          completed_at = ?3,\n          updated_at = ?3,\n          last_error_code = NULL\n      WHERE watermark_job_id = ?1\n    ", "\n      UPDATE digital_entitlements\n      SET watermark_status = 'ready',\n          watermarked_object_key = ?2,\n          updated_at = ?3\n      WHERE entitlement_id = (\n        SELECT entitlement_id FROM commerce_watermark_jobs\n        WHERE watermark_job_id = ?1\n      )\n    ", "UPDATE commerce_checkout_attempts SET order_state='FULFILLED',updated_at=?2 WHERE checkout_attempt_id IN (SELECT p.checkout_attempt_id FROM commerce_purchases p JOIN digital_entitlements e ON e.purchase_id=p.purchase_id JOIN commerce_watermark_jobs j ON j.entitlement_id=e.entitlement_id WHERE j.watermark_job_id=?1 AND p.customer_id IS NOT NULL) AND order_state='FULFILLMENT_PENDING'"]);
export async function markWatermarkReady({
  env,
  watermarkJobId,
  destinationObjectKey,
  clock = Date.now
}) {
  const db = dbFrom(env);
  const now = nowIso(clock);
  const job=await watermarkJobById(env,watermarkJobId);
  if(job){const payload=JSON.parse(await decryptSensitive(job.watermark_payload_ciphertext,env.BOOK_ACCESS_TOKEN_SECRET));if(payload.bookPdf){const b=payload.bookPdf,head=await env.BOOKS?.head?.(destinationObjectKey),m=head?.customMetadata||{};if(destinationObjectKey!==job.destination_object_key||m.productId!==b.productId||m.language!==b.language||m.sourceSha256!==b.sourceSha256||m.purchaseId!==job.purchase_id||Number(m.pageCount)!==b.pageCount)throw Object.assign(Error('Watermarked PDF identity or completeness mismatch.'),{status:409,code:'book_pdf_identity_mismatch'});}}
  await db.batch([
    db.prepare(BOOK_WATERMARK_READY_SQL[0]).bind(watermarkJobId, destinationObjectKey, now),
    db.prepare(BOOK_WATERMARK_READY_SQL[1]).bind(watermarkJobId, destinationObjectKey, now),
    db.prepare(BOOK_WATERMARK_READY_SQL[2]).bind(watermarkJobId,now)
  ]);
}

export const BOOK_WATERMARK_FAILED_SQL=Object.freeze(["\n      UPDATE commerce_watermark_jobs\n      SET job_status = 'failed',\n          last_error_code = ?2,\n          updated_at = ?3\n      WHERE watermark_job_id = ?1\n    ", "\n      UPDATE digital_entitlements\n      SET watermark_status = 'failed', updated_at = ?2\n      WHERE entitlement_id = (\n        SELECT entitlement_id FROM commerce_watermark_jobs\n        WHERE watermark_job_id = ?1\n      )\n    "]);
export async function markWatermarkFailed({
  env,
  watermarkJobId,
  errorCode,
  clock = Date.now
}) {
  const db = dbFrom(env);
  const now = nowIso(clock);
  await db.batch([
    db.prepare(BOOK_WATERMARK_FAILED_SQL[0]).bind(watermarkJobId, String(errorCode || 'watermark_failed'), now),
    db.prepare(BOOK_WATERMARK_FAILED_SQL[1]).bind(watermarkJobId, now)
  ]);
}

export async function updateDeliveryStatus({
  env,
  purchaseId,
  status,
  providerMessageId = null,
  errorCode = null,
  clock = Date.now
}) {
  const now = nowIso(clock);
  await dbFrom(env).prepare(`
    UPDATE commerce_delivery_messages
    SET delivery_status = ?2,
        provider_message_id = ?3,
        attempt_count = attempt_count + 1,
        last_error_code = ?4,
        sent_at = CASE WHEN ?2 = 'sent' THEN ?5 ELSE sent_at END,
        updated_at = ?5
    WHERE purchase_id = ?1
      AND delivery_type = 'receipt_and_book_delivery'
  `).bind(
    purchaseId,
    status,
    providerMessageId,
    errorCode,
    now
  ).run();
}
// Existing Book watermark job owner: current persisted order and entitlement,
// never the signed request's purchaser fields, determine whether work is due.
export async function currentBookWatermarkJob(env,watermarkJobId,clock=Date.now){
 const now=nowIso(clock);
 return dbFrom(env).prepare(`SELECT j.*,e.customer_id,e.purchase_id,p.product_id,p.checkout_attempt_id,o.context_json,o.environment
 FROM commerce_watermark_jobs j JOIN digital_entitlements e ON e.entitlement_id=j.entitlement_id
 JOIN commerce_purchases p ON p.purchase_id=e.purchase_id JOIN commerce_checkout_attempts o ON o.checkout_attempt_id=p.checkout_attempt_id
 WHERE j.watermark_job_id=?1 AND e.customer_id=p.customer_id AND p.customer_id=o.customer_id
 AND e.product_id=p.product_id AND p.product_id=o.product_id AND e.entitlement_status='active'
 AND (e.expires_at IS NULL OR e.expires_at>?2) AND p.purchase_state='purchased' AND p.refunded_amount_minor=0
 AND o.review_required=0 AND o.environment=?3 AND o.order_state IN ('FULFILLMENT_PENDING','FULFILLED') LIMIT 1`)
 .bind(watermarkJobId,now,commerceEnvironment(env)).first();
}
// Shared read-only job binding for the existing private publication service.
// Return values are internal data, never an HTTP entitlement or client authority.
export async function readOwnedBookWatermarkJob(env,jobId,clock=Date.now){
 const fail=code=>{throw Object.assign(Error(code),{code,status:409});};
 if(!/^wm_[A-Za-z0-9_-]{1,160}$/.test(jobId||''))fail('BOOK_WATERMARK_JOB_REQUIRED');
 const job=await currentBookWatermarkJob(env,jobId,clock);if(!job)fail('BOOK_WATERMARK_CURRENT_PURCHASE_REQUIRED');
 const source=orderBookPdfSource(job),watermark=JSON.parse(await decryptSensitive(job.watermark_payload_ciphertext,env.BOOK_ACCESS_TOKEN_SECRET));
 if(!source||watermark.customerId!==job.customer_id||watermark.purchaseId!==job.purchase_id||watermark.productId!==job.product_id||JSON.stringify(watermark.bookPdf)!==JSON.stringify(source)||job.source_object_key!==source.objectKey||job.destination_object_key!==`private/books/${job.product_id.toLowerCase()}/watermarked/${job.purchase_id}.pdf`)fail('BOOK_WATERMARK_PERSISTED_IDENTITY_MISMATCH');
 return {job,source,watermark,ownerBindingDigest:await sha256Hex(job.customer_id)};
}
export function bookWatermarkJobIdentity(current){return JSON.stringify({jobId:current.job.watermark_job_id,owner:current.job.customer_id,purchase:current.job.purchase_id,product:current.job.product_id,source:current.source,ciphertext:current.job.watermark_payload_ciphertext,destination:current.job.destination_object_key});}
export function privateBookWatermarkOutputMatches(head,current){
 const m=head?.customMetadata||{},s=current.source,j=current.job;
 return head?.httpMetadata?.contentType==='application/pdf'&&head.size>100&&m.productId===j.product_id&&m.purchaseId===j.purchase_id&&m.language===s.language&&m.sourceSha256===s.sourceSha256&&Number(m.pageCount)===s.pageCount&&m.watermarkVersion==='PHIOS_BOOK_PRIVATE_WATERMARK_R1'&&m.ownerBindingDigest===current.ownerBindingDigest&&/^[a-f0-9]{64}$/.test(m.contentSha256||'');
}
export function bookWatermarkDispatchPayload({job,watermark},origin){
 const b=watermark.bookPdf;
 return {jobId:job.watermark_job_id,sourceObjectKey:job.source_object_key,...(b?{sourceBinding:b.binding,sourceSha256:b.sourceSha256,expectedPageCount:b.pageCount,bookCode:b.bookCode,language:b.language}:{}),destinationObjectKey:job.destination_object_key,watermark,callbackUrl:String(origin||'').replace(/\/+$/,'')+'/api/book-one-watermark-complete'};
}
