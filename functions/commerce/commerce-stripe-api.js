import {salesCurrency} from '../pws/commercial/global-pricing-r1.js';
import {academyCheckoutBinding} from '../academy/paid-course-access.js';
import {commercialReportsEnabled,commercialReportOrderBinding} from '../report-delivery/report-commercial-admission-r1.js';
import {checkOwnedBookDelivery} from './book-delivery.js';
import {qaReportPurchaseDescriptor} from '../report-delivery/qa-report-purchase-scope-r1.js';
import {fiveMethodReportCapability,requireFiveMethodReportSetup} from '../report-delivery/paid-report-production-capabilities.js';
import {requireSymbolicCheckoutBinding} from './symbolic-reading-checkout-binding-r2.js';
import {requirePaidReportCheckout,paidReportSubjectSnapshot} from '../report-delivery/paid-report-readiness.js';
import {paidReportMethodForProduct} from '../report-delivery/paid-report-method-registry.js';
import {requireP9Payment} from '../report-delivery/p9-canary-admission.js';
import {MONTHLY_MEMBERSHIP} from '../pws/commercial/commerce-economics-policy.js';
import {commerceEnvironment,commerceCheckoutAvailable,requireStripeCommerce,liveCommerceProductAvailable,commerceStripeProduct,requireSalesCurrencyStorage} from './commerce-environment.js';
import {isLanguageReport,isSymbolicReadingProduct,requiresPersonReportSetup,commerceReportQuote,orderReportPresentation,requirePublicReleaseReportAdmission} from './report-presentation.js';
import { normalizeVerifiedSymbolicAccountIdentity } from '../symbolic-method-persistence/symbolic-account-identity-v1.js';
import { commerceProduct, commerceSelection, STRIPE_PRODUCT_REGISTRY, standardBundleProducts } from '../pws/commercial/stripe-product-registry.js';
import { createCommerceOrder, commerceOrder, commerceCustomerBinding, bindCommerceCustomer, attachCommerceCheckout, commerceAccountProjection,ownedCommerceBook,issueDownloadToken } from './book-commerce-store.js';
import { verifyMonthlyLivePrice, verifyStripeQaAccount, createCanonicalStripeCustomer, createCommerceCheckoutSession, createCommercePortal, requireStripeQa,verifyCommerceQaPrice,verifySymbolicCommercePrice,verifyAcademyCommercePrice } from './stripe-client.js';
import { sha256Hex } from './commerce-crypto.js';
import { json,commerceError,readJsonBody,localeFrom } from './commerce-http.js';
import {commerceLog} from './commerce-observability.js';
import {resolveCommerceBookSourceKey,bookLanguageIdentity,requireBookPdfReadiness,requireCommerceBookDeliveryReadiness} from './book-product-registry.js';
import {controlledPurchaseOffer} from './controlled-purchase-candidate.js';
import {readContinuityQuota} from '../personal-reading/continuity/continuity-quota-d1.js';
import {continuityRefillProduct,CONTINUITY_COMMERCIAL_AUTHORITY as continuityAuthority} from '../personal-reading/continuity/continuity-commercial-authority.js';
import {membershipCheckoutReady,requireMembershipCheckoutReadiness} from '../personal-reading/continuity/membership-storage-contract.js';

function requireIdentity(context){
  const identity=normalizeVerifiedSymbolicAccountIdentity(context.data?.symbolicAccountIdentity);
  if(!identity) throw Object.assign(new Error('Sign in with your verified PHI OS account.'),{status:401,code:'commerce_authentication_required'});
  return identity.userId;
}
function sameOrigin(request){
  const origin=new URL(request.url).origin;
  if(request.headers.get('origin')!==origin) throw Object.assign(new Error('Same-origin request required.'),{status:403,code:'commerce_origin_invalid'});
  return origin;
}
export async function commerceApi(context,action){
  const {request,env={},fetch:fetcher}=context;
  try{
    const requestedCurrency=action==='catalog'?salesCurrency(new URL(request.url).searchParams.get('currency')||'MYR'):null;
    let currencyStorageBlock=null;if(requestedCurrency==='USD')try{await requireSalesCurrencyStorage(env,'USD');}catch(error){currencyStorageBlock=error.code||'USD_SALES_STORAGE_MIGRATION_REQUIRED';}
    const academyCatalog=new Map();
    if(action==='catalog')for(const p of STRIPE_PRODUCT_REGISTRY.filter(p=>p.active&&p.category==='ACADEMY')){
      const offers=[];for(const locale of ['en','zh-Hans']){let sale,reason=null;try{sale=commerceStripeProduct(p,commerceEnvironment(env),requestedCurrency,{locale});await requireSalesCurrencyStorage(env,requestedCurrency);await academyCheckoutBinding(env,p.courseId,locale,{currency:requestedCurrency});}catch(error){reason=error.code||'ACADEMY_VIDEO_RELEASE_REQUIRED';}
      offers.push({courseId:p.courseId,purchasedLocale:locale,currency:requestedCurrency,amountMinor:sale?.amountMinor??p.currencyPrices?.[requestedCurrency]??null,checkoutAvailable:!reason&&commerceCheckoutAvailable(env)&&liveCommerceProductAvailable(env,p.productId),blockedReason:reason});}academyCatalog.set(p.productId,offers);
    }
    const symbolicCatalog=new Map();
    const memberReady=action==='catalog'?await membershipCheckoutReady(env):null;
    const bookReady=new Map();
    if(action==='catalog')await Promise.all(STRIPE_PRODUCT_REGISTRY.filter(p=>p.active&&p.catalogVisible!==false&&p.category==='BOOK'&&!p.checkoutBlockedReason).map(async p=>{try{await requireCommerceBookDeliveryReadiness(env,p.productId);bookReady.set(p.productId,true);}catch{bookReady.set(p.productId,false);}}));
    if(action==='catalog'&&env.PHIOS_SYMBOLIC_PAID_ONLINE_ENABLED==='true'){
      const {loadSymbolicPaidReleaseAdmission}=await import('../account/symbolic-paid-report-owner-r1.js');
      for(const p of STRIPE_PRODUCT_REGISTRY.filter(isSymbolicReadingProduct)){
        const allowed=[];for(const locale of ['zh-Hans','en'])try{const policy=await loadSymbolicPaidReleaseAdmission(context,p.productId==='COM-READING-TAROT-FULL'?'TAROT':'I_CHING',locale,{generation:true,checkoutOnly:true});if(!policy.qaValidation||policy.qa.prepaymentCases.some(c=>c.productId===p.productId&&c.locale===locale))allowed.push(locale);}catch{}
        if(allowed.length)symbolicCatalog.set(p.productId,allowed);
      }
    }
    if(action==='catalog') return json({success:true,salesCurrency:requestedCurrency,environment:commerceEnvironment(env),liveEnabled:commerceEnvironment(env)==='LIVE'&&commerceCheckoutAvailable(env),checkoutAvailable:commerceCheckoutAvailable(env),products:STRIPE_PRODUCT_REGISTRY.filter(p=>p.active&&p.catalogVisible!==false&&(p.category!=='BOOK'||p.baseProductId)).map(registered=>{
      const {qaPriceId,qaProductId,livePriceId,liveProductId,currencyPriceBindings,courseLocaleParents,courseLocalePriceBindings,...publicProduct}=registered;
      let currencyBlock=null,selected=registered;
      if(requestedCurrency==='USD')try{selected=commerceStripeProduct(registered,commerceEnvironment(env),'USD');}catch(error){currencyBlock=error.code||'SALES_CURRENCY_PRICE_NOT_BOUND';selected={...registered,currency:'USD',amountMinor:registered.currencyPrices?.USD??null};}
      const academyLanguageOffers=academyCatalog.get(registered.productId);if(academyLanguageOffers)currencyBlock=academyLanguageOffers.some(o=>o.checkoutAvailable)?null:academyLanguageOffers[0]?.blockedReason;
      currencyBlock=currencyBlock||currencyStorageBlock;
      const p={...publicProduct,currency:selected.currency,amountMinor:selected.amountMinor};
      let reportPresentationOptions=null,reportPurchaseState=null;
      const symbolicLocales=symbolicCatalog.get(p.productId),originalBlock=p.checkoutBlockedReason==='SYMBOLIC_PAID_LLM_REVIEW_REQUIRED'&&symbolicLocales||p.checkoutBlockedReason==='ACADEMY_VIDEO_RELEASE_REQUIRED'&&academyLanguageOffers?.some(o=>o.checkoutAvailable)?null:p.checkoutBlockedReason;
      let publicReportBlock=null;try{requirePublicReleaseReportAdmission(p,env);}catch(error){publicReportBlock=error.code;}
      const effectiveBlock=originalBlock||publicReportBlock||currencyBlock||(!liveCommerceProductAvailable(env,p.productId)?'COMMERCE_PRODUCT_NOT_OPEN':p.productId==='COM-SUBSCRIPTION-MONTHLY'&&!memberReady?'MEMBERSHIP_SERVICE_NOT_READY':p.category==='BOOK'&&!bookReady.get(p.productId)?'BOOK_DELIVERY_NOT_READY':null);
      if(isLanguageReport(p)){
        try{
          reportPresentationOptions=(isSymbolicReadingProduct(p)?symbolicLocales||['zh-Hans','en']:p.bilingualOnly?['bilingual']:['zh-Hans','en','bilingual']).map(reportLocale=>{try{return commerceReportQuote(p,{reportLocale,reportLanguageMode:reportLocale==='bilingual'?'BILINGUAL':'SINGLE'},p.productId.includes('BUNDLE')?standardBundleProducts().slice(0,p.productId.endsWith('-2')?2:p.productId.endsWith('-3')?3:5):[]);}catch(error){if(error.code==='GLOBAL_PRICE_MAPPING_REQUIRED')return {reportLocale,reportLanguageMode:reportLocale==='bilingual'?'BILINGUAL':'SINGLE',currency:'USD',amountMinor:null,quoteAvailable:false,reason:error.code};throw error;}});
          reportPurchaseState='AVAILABLE';
        }catch(error){
          if(error?.message==='PWS_REPORT_LEGACY_NEW_PURCHASE_DISABLED'){
            reportPresentationOptions=[];
            reportPurchaseState='LEGACY_READABLE_NEW_PURCHASE_DISABLED';
          }else throw error;
        }
      }
      const setup=env.PHIOS_SHARED_PAID_REPORT_ENABLED==='true'&&requiresPersonReportSetup(p)&&!p.productId.includes('BUNDLE')?{methodCode:paidReportMethodForProduct(p.productId)?.methodCode||null,admitted:paidReportMethodForProduct(p.productId)?.p8Admitted===true}:null;
      const fullReportCapability=fiveMethodReportCapability(p.productId,env);
      return {...p,...(academyLanguageOffers?{academyLanguageOffers}:{}),checkoutBlockedReason:effectiveBlock,paidReportSetup:setup,fullReportCapability,checkoutAvailable:(!fullReportCapability||fullReportCapability.setupAvailable)&&!effectiveBlock&&(!p.requiresBookPdfReadiness||env.PHIOS_BOOK_PDF_CHECKOUT_ENABLED==='true')&&commerceCheckoutAvailable(env)&&!(commerceEnvironment(env)==='QA'&&p.qaPriceRebindRequired&&!academyLanguageOffers?.some(o=>o.checkoutAvailable))&&(commerceEnvironment(env)!=='LIVE'||Boolean(academyLanguageOffers?academyLanguageOffers.some(o=>o.checkoutAvailable):requestedCurrency==='USD'?selected.qaPriceId&&selected.qaProductId&&!currencyBlock:livePriceId&&liveProductId)),...(p.productId==='COM-SUBSCRIPTION-MONTHLY'?{continuityTerms:{amountMinor:p.amountMinor,currency:p.currency,billingInterval:MONTHLY_MEMBERSHIP.interval,unitMaximumMicroUSD:MONTHLY_MEMBERSHIP.periodCapMicroUSD,defaultModel:'gpt-5.6-luna',fullReportRegeneration:false},refillCheckoutAvailable:false,refillReviewRequired:'R12_MONTHLY_PROVIDER_CAP_RECONCILIATION'}:{}),reportPresentationOptions,reportPurchaseState};
    }),eligibleBundleProducts:standardBundleProducts()});
    const customerId=requireIdentity(context);
    if(action==='account') return json({success:true,...await commerceAccountProjection(env,customerId)});
    if(action==='status'){
      const order=await commerceOrder(env,new URL(request.url).searchParams.get('order_id'),customerId);
      if(!order) return json({success:false,code:'order_not_found'},404);
      // Read-only: redirects and polling can never create entitlements.
      return json({success:true,order:{orderId:order.checkout_attempt_id,productId:order.product_id,state:order.order_state,amountMinor:order.amount_minor,currency:order.currency,reviewRequired:Boolean(order.review_required),reportPresentation:orderReportPresentation(order)}});
    }
    const origin=sameOrigin(request);
    if(action==='book-download'){
      const body=await readJsonBody(request);if(Object.keys(body).some(k=>!['productId','checkDelivery'].includes(k))||('checkDelivery' in body&&body.checkDelivery!==true))return json({success:false,error:'book_download_input_invalid'},422);const p=commerceProduct(body.productId);
      if(p.category!=='BOOK') return json({success:false,error:'book_required'},422);
      if(body.checkDelivery===true){const delivery=await checkOwnedBookDelivery({env,customerId,productId:p.productId,origin});return json({success:true,delivery:{status:delivery.status}});}
      const record=await ownedCommerceBook(env,customerId,p.productId);
      if(!record) return json({success:false,error:'book_access_required'},403);
      if(record.watermark_status!=='ready'||!record.watermarked_object_key) return json({success:false,error:'watermarked_book_not_ready'},409);
      const token=await issueDownloadToken({env,entitlementId:record.entitlement_id});
      return json({success:true,downloadUrl:`/api/book-one-download?token=${encodeURIComponent(token.rawToken)}`,expiresAt:token.expiresAt});
    }
    requireStripeCommerce(env);
    if(!commerceCheckoutAvailable(env)) throw Object.assign(new Error('QA checkout is not enabled.'),{status:503,code:'commerce_qa_gate_closed'});
    const body=await readJsonBody(request);
    if(action==='portal'){
      if(Object.keys(body).some(k=>k!=='locale')) throw Object.assign(new Error('Portal customer is server owned.'),{status:422,code:'portal_input_invalid'});
      const binding=await commerceCustomerBinding(env,customerId);
      if(!binding) return json({success:false,code:'stripe_customer_not_bound'},409);
      await verifyStripeQaAccount(env,fetcher);
      const portal=await createCommercePortal(env,binding.stripe_customer_id,origin,fetcher);
      return json({success:true,url:portal.url});
    }
    // Client amount hints are ignored. Only the canonical product/language quote
    // below is persisted and sent to Stripe; unknown identity/price IDs still fail.
    const allowed=new Set(['productId','selectedProducts','locale','context','acceptDigitalPolicy','reportLanguageMode','reportLocale','amount','surcharge','total','purchaseKind','subscriptionId','currency','courseLocale']);
    if(Object.keys(body).some(k=>!allowed.has(k))) throw Object.assign(new Error('Only canonical product input is accepted.'),{status:422,code:'checkout_input_invalid'});
    let product=commerceProduct(body.productId);
    if(product.checkoutBlockedReason==='COMMERCE_PRODUCT_RETIRED')throw Object.assign(Error('COMMERCE_PRODUCT_RETIRED'),{status:410,code:'COMMERCE_PRODUCT_RETIRED'});
    const academyAccess=product.category==='ACADEMY'?await academyCheckoutBinding(env,product.courseId,body.courseLocale,{currency:body.currency??'MYR'}):null;const symbolicDeferred=isSymbolicReadingProduct(product)&&env.PHIOS_SYMBOLIC_PAID_ONLINE_ENABLED==='true'&&product.checkoutBlockedReason==='SYMBOLIC_PAID_LLM_REVIEW_REQUIRED';if(product.checkoutBlockedReason&&!symbolicDeferred&&!(product.checkoutBlockedReason==='ACADEMY_VIDEO_RELEASE_REQUIRED'&&academyAccess))throw Object.assign(Error(product.checkoutBlockedReason),{status:product.checkoutBlockedReason==='COMMERCE_PRODUCT_RETIRED'?410:503,code:product.checkoutBlockedReason});const selected=commerceSelection(product.productId,body.selectedProducts||[]);if(commerceEnvironment(env)==='QA'&&product.qaPriceRebindRequired&&!academyAccess)throw Object.assign(Error('QA price requires price-ID rebinding and verification.'),{status:503,code:'stripe_qa_price_rebinding_required'});
    if(!liveCommerceProductAvailable(env,product.productId))throw Object.assign(Error('This offering is not open for purchase.'),{status:503,code:'COMMERCE_PRODUCT_NOT_OPEN'});
    if(product.productId==='COM-SUBSCRIPTION-MONTHLY')await requireMembershipCheckoutReadiness(env);
    // A registered price does not establish that the private book can be delivered.
    let bookPdf=null;if(product.category==='BOOK')bookPdf=await requireCommerceBookDeliveryReadiness(env,product.productId);
    if(body.acceptDigitalPolicy!==true) throw Object.assign(new Error('Accept purchase terms.'),{status:422,code:'digital_policy_acceptance_required'});
    const supplied=request.headers.get('idempotency-key')||'';
    if(!/^[A-Za-z0-9._:-]{16,120}$/.test(supplied)) throw Object.assign(new Error('Idempotency key required.'),{status:422,code:'idempotency_key_required'});
    // Context stores only an opaque existing report reference, never raw intake.
    const reference=body.context?.readingId;
    if(body.context&&(Object.keys(body.context).some(k=>!['readingId','reportIntentId'].includes(k))||(reference!==undefined&&(typeof reference!=='string'||!/^[A-Za-z0-9_-]{1,128}$/.test(reference)))||(body.context.reportIntentId!==undefined&&(typeof body.context.reportIntentId!=='string'||!/^[A-Za-z0-9_-]{1,128}$/.test(body.context.reportIntentId))))) throw Object.assign(new Error('Invalid report reference.'),{status:422,code:'checkout_context_invalid'});
    if(product.category!=='ACADEMY'&&body.courseLocale!==undefined)throw Object.assign(Error('ACADEMY_LANGUAGE_NOT_APPLICABLE'),{code:'ACADEMY_LANGUAGE_NOT_APPLICABLE',status:422});
    product=commerceStripeProduct(product,commerceEnvironment(env),body.currency??'MYR',{locale:academyAccess?.purchasedLocale});
    await requireSalesCurrencyStorage(env,product.currency);
    const purchasedPresentation=isLanguageReport(product)?commerceReportQuote(product,body,selected):null;
    if(purchasedPresentation?.reportLanguageMode==='BILINGUAL'&&product.bilingualDeliveryReady===false)throw Object.assign(Error('REPORT_BILINGUAL_DELIVERY_ADMISSION_REQUIRED'),{code:'REPORT_BILINGUAL_DELIVERY_ADMISSION_REQUIRED',status:503});
    const symbolicBinding=await requireSymbolicCheckoutBinding(context,product.productId,reference,purchasedPresentation||undefined);
    let symbolicRelease=null,qaCheckoutCase=null;
    if(isSymbolicReadingProduct(product)){
      const {loadSymbolicPaidReleaseAdmission}=await import('../account/symbolic-paid-report-owner-r1.js');
      symbolicRelease=await loadSymbolicPaidReleaseAdmission(context,product.productId==='COM-READING-TAROT-FULL'?'TAROT':'I_CHING',purchasedPresentation.reportLocale,{generation:true,checkoutOnly:true});
      if(symbolicBinding?.symbolicReadingSnapshot?.ownerAccountId!==customerId)throw Object.assign(Error('SYMBOLIC_CHECKOUT_OWNER_MISMATCH'),{code:'SYMBOLIC_CHECKOUT_OWNER_MISMATCH',status:403});
      if(symbolicRelease.qaValidation){qaCheckoutCase=symbolicRelease.qa.prepaymentCases.find(c=>c.readingId===reference&&c.productId===product.productId&&c.locale===purchasedPresentation.reportLocale);if(!qaCheckoutCase)throw Object.assign(Error('SYMBOLIC_QA_PREPAYMENT_CASE_REQUIRED'),{code:'SYMBOLIC_QA_PREPAYMENT_CASE_REQUIRED',status:403});}
    }
    const contextSnapshot=reference?{readingId:reference}:{};if(product.currency==='USD')contextSnapshot.salesPricing={version:product.salesPricingVersion,currency:'USD',baseMyrAmountMinor:product.baseMyrAmountMinor,priceId:product.qaPriceId,stripeProductId:product.qaProductId};if(symbolicBinding?.symbolicReadingSnapshot)contextSnapshot.symbolicReadingSnapshot=symbolicBinding.symbolicReadingSnapshot;if(bookPdf)contextSnapshot.bookPdf=bookPdf;if(academyAccess)contextSnapshot.academyAccess=academyAccess;
    if(symbolicRelease)contextSnapshot.symbolicReleaseAdmission={version:'SYMBOLIC_PURCHASE_RELEASE_V1',releaseIdentityDigest:symbolicRelease.releaseIdentityDigest,sourceRegisterDigest:symbolicRelease.sourceRegisterDigest,editorialStandardDigest:symbolicRelease.editorialStandardDigest,qualityReceiptDigest:symbolicRelease.liveQualityAcceptance.receiptDigest||null,qaScopeId:symbolicRelease.qaValidation?symbolicRelease.qa.scopeId:null,qaCaseId:qaCheckoutCase?.caseId||null,recordDigest:symbolicRelease.receiptDigest,finalHead:symbolicRelease.finalHead};
    // R1.2 leaves purchased refill units intact; new sales require reconciliation
    // with the explicit account-period $3 cap. No paid refill can expand that cap.
    if(body.purchaseKind!==undefined)throw Object.assign(Error('CONTINUITY_REFILL_R12_COMMERCIAL_REVIEW_REQUIRED'),{code:'CONTINUITY_REFILL_R12_COMMERCIAL_REVIEW_REQUIRED',status:409});
    if(body.subscriptionId!==undefined)throw Object.assign(Error('CONTINUITY_REFILL_KIND_REQUIRED'),{status:422});
    if(isLanguageReport(product))contextSnapshot.reportPresentation=purchasedPresentation;
    else if(body.reportLanguageMode||body.reportLocale)throw Object.assign(new Error('Report language is not applicable.'),{status:422,code:'REPORT_PRESENTATION_NOT_APPLICABLE'});
    // Identity, origin, input and canonical quote are validated above. Preserve
    // the QA price-binding contract before report admission, with no writes.
    if(product.productId===MONTHLY_MEMBERSHIP.productId&&product.billingType==='RECURRING'&&commerceEnvironment(env)==='LIVE')await verifyMonthlyLivePrice(env,product,fetcher);
    else if(symbolicRelease)await verifySymbolicCommercePrice(env,product,fetcher);else if(academyAccess)await verifyAcademyCommercePrice(env,product,fetcher);else if(commerceEnvironment(env)==='QA')await verifyCommerceQaPrice(env,product,fetcher);
    if(!symbolicRelease)requirePublicReleaseReportAdmission(product,env);
    const fullReportCapability=requireFiveMethodReportSetup(product.productId,env);
    if(fullReportCapability||env.PHIOS_SHARED_PAID_REPORT_ENABLED==='true'&&requiresPersonReportSetup(product)&&!product.productId.includes('BUNDLE')){const readiness=await requirePaidReportCheckout(context,{productId:product.productId,readinessId:body.context?.reportIntentId,presentation:contextSnapshot.reportPresentation});contextSnapshot.reportIntentId=readiness.readinessId;contextSnapshot.reportSubject=paidReportSubjectSnapshot(readiness);}
    const privateQaPurchase=qaReportPurchaseDescriptor(env,product.productId);if(privateQaPurchase)contextSnapshot.qaReportPurchase={version:'QA_THREE_REPORT_PURCHASE_V1',preparedDigest:privateQaPurchase.preparedDigest,sourceDigest:privateQaPurchase.sourceDigest,finalHead:privateQaPurchase.finalHead,fullCiReceiptDigest:privateQaPurchase.fullCiReceiptDigest,publicationPreflightDigest:privateQaPurchase.publicationPreflightDigest};
    if(!symbolicRelease&&commerceEnvironment(env)==='LIVE'&&(requiresPersonReportSetup(product)||product.category==='REPORT')){if(commercialReportsEnabled(env))contextSnapshot.reportCommercialRelease=commercialReportOrderBinding(env,product.productId,contextSnapshot.reportPresentation);else contextSnapshot.p9Canary=await requireP9Payment(context,{productId:product.productId,readinessId:contextSnapshot.reportIntentId,presentation:contextSnapshot.reportPresentation});}
    const controlled=controlledPurchaseOffer(env,{ownerId:customerId,productId:product.productId,originalAmountMinor:contextSnapshot.reportPresentation?.amountMinor??product.amountMinor});
    if(controlled){
      if(product.billingType==='RECURRING'||!isLanguageReport(product))throw Object.assign(Error('Controlled report purchase only.'),{status:403,code:'controlled_product_denied'});
      contextSnapshot.controlledPurchase=controlled;
    }
    const checkoutIdempotency=qaCheckoutCase?'symbolic-qa-'+await sha256Hex(JSON.stringify([customerId,symbolicRelease.qa.scopeId,qaCheckoutCase.caseId])):supplied;
    const requestHash=await sha256Hex(JSON.stringify({productId:product.productId,selected,context:contextSnapshot}));
    // One persisted attempt across all products for this campaign/account.
    const key=await sha256Hex(contextSnapshot.p9Canary?`P9-CANARY/${contextSnapshot.p9Canary.releaseCandidateDigest}/${contextSnapshot.p9Canary.ownerOpaqueRef}`:controlled?`COM-STRIPE-R1/${commerceEnvironment(env)}/${controlled.reservationKey}`:`COM-STRIPE-R1/${commerceEnvironment(env)}/${customerId}/${checkoutIdempotency}`);
    const order=await createCommerceOrder({env,customerId,productId:product.productId,selectedProducts:selected,idempotencyKeyHash:key,requestHash,locale:localeFrom(body.locale),context:contextSnapshot,currency:product.currency});
    if(order.stripe_checkout_url&&order.order_state==='CHECKOUT_CREATED'&&Date.parse(order.expires_at)>Date.now()) return json({success:true,orderId:order.checkout_attempt_id,checkoutUrl:order.stripe_checkout_url,replay:true});
    if(order.order_state!=='PENDING') throw Object.assign(new Error('This checkout attempt is no longer open. Start a new purchase.'),{status:409,code:'checkout_attempt_closed'});
    await verifyStripeQaAccount(env,fetcher);
    let binding=await commerceCustomerBinding(env,customerId);
    if(!binding){
      const customer=await createCanonicalStripeCustomer(env,customerId,await sha256Hex(`COM-STRIPE-R1/customer/${customerId}`),fetcher);
      binding=await bindCommerceCustomer(env,customerId,customer.id);
    }
    const session=await createCommerceCheckoutSession({env,product,order,customerId:binding.stripe_customer_id,origin,locale:order.locale,idempotencyKey:`checkout-${key}`,fetcher});
    if(!(commerceEnvironment(env)==='LIVE'?/^cs_(?!test_)/:/^cs_test_/).test(session.id)||!/^https:\/\/checkout\.stripe\.com\//.test(session.url||'')||!Number.isFinite(session.expires_at)) throw Object.assign(new Error('Invalid QA checkout response.'),{status:502,code:'checkout_response_invalid'});
    await attachCommerceCheckout(env,order,session);
    commerceLog('CHECKOUT_CREATED',{order_id:order.checkout_attempt_id,checkout_session_id:session.id,product_id:product.productId,amount_minor:order.amount_minor,currency:order.currency});
    return json({success:true,orderId:order.checkout_attempt_id,checkoutUrl:session.url},201);
  }catch(error){
    if(error.message==='PWS_REPORT_LEGACY_NEW_PURCHASE_DISABLED')Object.assign(error,{status:422,code:'PWS_REPORT_LEGACY_NEW_PURCHASE_DISABLED'});
    return commerceError(error,'commerce_request_failed');
  }
}
