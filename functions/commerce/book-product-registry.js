import {requireBookPublicationTransportReadiness} from './book-publication-transport-r1.js';
import {
  DEFAULT_PRODUCT_DEFINITIONS
} from '../pws/registry/product-offer-registry.js';

export const BOOK_PRODUCT_REGISTRY_VERSION = 'phi-os.book-products.v1';

const CANONICAL_BOOK_ONE = DEFAULT_PRODUCT_DEFINITIONS.find(
  product => product.product_code === 'phios-book-one-zh-pdf'
);

if (!CANONICAL_BOOK_ONE) {
  throw new Error('Canonical Book I Product is not registered.');
}

export const BOOK_ONE_PRODUCT = Object.freeze({
  productId: CANONICAL_BOOK_ONE.product_code,
  legacyProductId: CANONICAL_BOOK_ONE.legacy_product_ids[0],
  productVersion: '1.0.0',
  title: '《世界如何形成》第一册',
  subtitle: '现实形成与体验',
  language: 'zh-Hans',
  format: 'watermarked-pdf',
  pageCount: 462,
  currency: CANONICAL_BOOK_ONE.offer.currency,
  amountMinor: CANONICAL_BOOK_ONE.offer.amount_minor,
  displayPrice: `RM${CANONICAL_BOOK_ONE.offer.amount_minor / 100}`,
  license: 'single-purchaser-personal-use',
  sourceObjectKey: 'private/books/book-one/zh-Hans/book-one-v1.pdf',
  paymentMethods: Object.freeze(['card', 'fpx']),
  downloadTokenLifetimeSeconds: 900,
  downloadTokenMaxUses: 2,
  emailTokenLifetimeSeconds: 259200,
  emailTokenMaxUses: 3,
  active: true
});

export const BOOK_PRODUCTS = Object.freeze([BOOK_ONE_PRODUCT]);

// Additional private source keys are deployment configuration, never browser input.
// No Book V–VII preview or unverified R2 path is invented here.
export function resolveCommerceBookSourceKey(env,productId){
  if(bookLanguageIdentity(productId))return resolveBookPdfSource(env,productId).objectKey;
  if(productId==='COM-BOOK-01') return resolveBookOneSourceKey(env);
  let mappings={};try{mappings=JSON.parse(env.COMMERCE_BOOK_SOURCE_KEYS_JSON||'{}');}catch{}
  const key=String(mappings[productId]||'');
  if(!/^(?:COM-BOOK-0[2-7]|COM-BOOK-CONFIGURATION)$/.test(productId)||!key||key.includes('..')||key.startsWith('/')||/^https?:/.test(key)) throw Object.assign(new Error('Private book source mapping is not configured.'),{status:503,code:'commerce_book_source_unconfigured'});
  return key;
}

export function bookLanguageIdentity(productId){
 const m=/^COM-BOOK-0([1-4])-(ZH|EN)$/.exec(String(productId||''))||/^COM-BOOK-([5-8])-(ZH|EN)$/.exec(String(productId||''));
 return m?{productId,bookCode:'BOOK-'+m[1],volume:Number(m[1]),language:m[2]==='EN'?'en':'zh-Hans'}:null;
}
export function resolveBookPdfSource(env,productId){
 const identity=bookLanguageIdentity(productId);if(!identity)throw Object.assign(Error('Choose one book language.'),{status:422,code:'book_language_required'});
 let rows;try{rows=JSON.parse(env.COMMERCE_BOOK_SOURCE_VERSIONS_JSON||'{}');}catch{}
 if(identity.volume===8)throw Object.assign(Error('Private publication required.'),{status:503,code:'PRIVATE_PUBLICATION_REQUIRED'});
 const row=rows?.[productId]??additionalSources[productId];
 if(!row||!['BOOKS','MANUSCRIPTS'].includes(row.binding)||(identity.language==='en'&&row.binding!=='MANUSCRIPTS')||typeof row.objectKey!=='string'||!row.objectKey||row.objectKey.includes('..')||row.objectKey.startsWith('/')||row.objectKey.includes(':')||!Number.isSafeInteger(row.pageCount)||row.pageCount<1||!Number.isSafeInteger(row.byteSize)||row.byteSize<100||!/^[a-f0-9]{64}$/.test(row.sourceSha256||''))throw Object.assign(Error('Verified private PDF source is not configured.'),{status:503,code:'book_pdf_source_unconfigured'});
  if(row.bookCode!==identity.bookCode||row.language!==identity.language||typeof row.edition!=='string'||!row.edition.trim())throw Object.assign(Error('Book PDF identity and edition are required.'),{status:503,code:'book_pdf_source_identity_unconfigured'});
  return {...identity,binding:row.binding,objectKey:row.objectKey,pageCount:row.pageCount,byteSize:row.byteSize,sourceSha256:row.sourceSha256,edition:row.edition};
}
// Owner-confirmed I-IV language editions; actual R2 bytes and ETags verified
// 2026-12-03. Empty object metadata is never identity authority. This finite
// successor stays inside the existing Books registry and grants no checkout.
const VERIFIED_BOOK_SOURCE_RECEIPT='e68497b85297588df04ec4847db359e6542616a7f105b160cbf38bd83838690c';
const additionalReceipt='71c12bd3de048e7238f4056417dc7cd9c439f452f2f68939bc03c855c526b0ea';
const additionalSources=Object.freeze(Object.fromEntries(Object.entries({"COM-BOOK-5-EN":{"bookCode":"BOOK-5","language":"en","edition":"r2-sha256:f7ed4b6547b70af2d9902c8dcd05333bd61c6d83ee590f15d8779e96c804fc37","binding":"MANUSCRIPTS","objectKey":"books/book-5/en/PHI-OS-Book-5-en-v1.pdf","byteSize":172415841,"pageCount":307,"sourceSha256":"f7ed4b6547b70af2d9902c8dcd05333bd61c6d83ee590f15d8779e96c804fc37","sourceETag":"43ae8042f545bfe7526345915bb23695"},"COM-BOOK-5-ZH":{"bookCode":"BOOK-5","language":"zh-Hans","edition":"r2-sha256:011996e36225e6ec1d7bba8b368d3b5d2c3b8c1567dab7ea5cd6f51f1ac069be","binding":"MANUSCRIPTS","objectKey":"books/book-5/source/PHI-OS-Book-5-v1.pdf","byteSize":221716490,"pageCount":410,"sourceSha256":"011996e36225e6ec1d7bba8b368d3b5d2c3b8c1567dab7ea5cd6f51f1ac069be","sourceETag":"817e7986b77b1c85c01ca8ee119e1383"},"COM-BOOK-6-EN":{"bookCode":"BOOK-6","language":"en","edition":"r2-sha256:c7a34132aba3efd11ddcbc0a43d9a4cc2dfe0c9dcadcc935461ef03925c3230a","binding":"MANUSCRIPTS","objectKey":"books/book-6/en/PHI-OS-Book-6-en-v1.pdf","byteSize":138383257,"pageCount":242,"sourceSha256":"c7a34132aba3efd11ddcbc0a43d9a4cc2dfe0c9dcadcc935461ef03925c3230a","sourceETag":"1b5f84896dfb273f4926c32d0a8a1ca5"},"COM-BOOK-6-ZH":{"bookCode":"BOOK-6","language":"zh-Hans","edition":"r2-sha256:15d80720d10c8a16115b06237043da5acc381f87f632175f40da99db9745c68a","binding":"MANUSCRIPTS","objectKey":"books/book-6/source/PHI-OS-Book-6-v1.pdf","byteSize":165631467,"pageCount":343,"sourceSha256":"15d80720d10c8a16115b06237043da5acc381f87f632175f40da99db9745c68a","sourceETag":"45314a2d821cb7691c3213a3d9e016d1"},"COM-BOOK-7-EN":{"bookCode":"BOOK-7","language":"en","edition":"r2-sha256:8e07ccb2afee6f6da7c5d115360ec2fe9226641d47d2183da49e685690a77366","binding":"MANUSCRIPTS","objectKey":"books/book-7/en/PHI-OS-Book-7-en-v1.pdf","byteSize":81586183,"pageCount":235,"sourceSha256":"8e07ccb2afee6f6da7c5d115360ec2fe9226641d47d2183da49e685690a77366","sourceETag":"373cdea81b0ba07730c236b8df4ea576"},"COM-BOOK-7-ZH":{"bookCode":"BOOK-7","language":"zh-Hans","edition":"r2-sha256:e19b662d8928df7608f4f1814f14f83d0397e3822d4d289f5ab2fd41f9b60c1d","binding":"MANUSCRIPTS","objectKey":"books/book-7/source/PHI-OS-Book-7-v2.pdf","byteSize":133607378,"pageCount":377,"sourceSha256":"e19b662d8928df7608f4f1814f14f83d0397e3822d4d289f5ab2fd41f9b60c1d","sourceETag":"d333801255e74abeb8b64b0b72b12337"}}).map(([id,row])=>[id,Object.freeze(row)])));
const verifiedLanguageSources=Object.freeze(Object.fromEntries(Object.entries({"COM-BOOK-01-EN":{"bookCode":"BOOK-1","language":"en","edition":"r2-sha256:e8a897419f77bf520a59913a3e14e153f59cb81af4990b661ff9598042f07c3d","binding":"MANUSCRIPTS","objectKey":"books/book-1/en/PHI-OS-Book-I-en-v1.pdf","byteSize":158974339,"pageCount":290,"sourceSha256":"e8a897419f77bf520a59913a3e14e153f59cb81af4990b661ff9598042f07c3d","sourceETag":"caf3f57d280201fd96fc00a09c2e76ea"},"COM-BOOK-01-ZH":{"bookCode":"BOOK-1","language":"zh-Hans","edition":"v3-revision-20261011-33c91cd60d5f","binding":"MANUSCRIPTS","objectKey":"books/book-1/source/PHI-OS-Book-I-v3.pdf","byteSize":234009032,"pageCount":442,"sourceSha256":"33c91cd60d5fe560688038608571a7f385072dad245b4e65a648b70f7a97764a","sourceETag":"83c501891dc502e0dd0aa96c538159b4"},"COM-BOOK-02-EN":{"bookCode":"BOOK-2","language":"en","edition":"COMPLETED-MANUSCRIPT-BOOK-2-EN-v1","binding":"MANUSCRIPTS","objectKey":"books/book-2/en/PHI-OS-Book-2-en-v1.pdf","byteSize":115568391,"pageCount":295,"sourceSha256":"0a2dc36302c44f5f82c47f74480ab603e5a394895422eef34aa97a5419e5d58c","sourceETag":"62b70442729f79604ddd994899161444"},"COM-BOOK-02-ZH":{"bookCode":"BOOK-2","language":"zh-Hans","edition":"r2-sha256:312076cd9acf0bb5b1a87c88acfe26fa1c71a803029d56399300d3300458b260","binding":"MANUSCRIPTS","objectKey":"books/book-2/source/PHI-OS-Book-2-v1.pdf","byteSize":232656639,"pageCount":394,"sourceSha256":"312076cd9acf0bb5b1a87c88acfe26fa1c71a803029d56399300d3300458b260","sourceETag":"a745ae6322f77684b2ab2df985167249"},"COM-BOOK-03-EN":{"bookCode":"BOOK-3","language":"en","edition":"r2-sha256:871805a46df701d78a121cbb5cff606df80e2097def38684e88a89c609ad796e","binding":"MANUSCRIPTS","objectKey":"books/book-3/en/PHI-OS-Book-3-en-v1.pdf","byteSize":75712797,"pageCount":264,"sourceSha256":"871805a46df701d78a121cbb5cff606df80e2097def38684e88a89c609ad796e","sourceETag":"51aba196dff37d3796724591e5e5d7c3"},"COM-BOOK-03-ZH":{"bookCode":"BOOK-3","language":"zh-Hans","edition":"owner-final-20261011-efbfdd21fa21","binding":"MANUSCRIPTS","objectKey":"books/book-3/source/PHI-OS-Book-3-v1.pdf","byteSize":127136089,"pageCount":397,"sourceSha256":"efbfdd21fa21c7e482bbe73ab6559eea8d2e9cb0610663b09f3a19df46f521b7","sourceETag":"1649ce60dc6b8ce7f1c2465f57f70421"},"COM-BOOK-04-EN":{"bookCode":"BOOK-4","language":"en","edition":"r2-sha256:f34059d090e589ac24b4633b430194f6b2ff99a48519c34fbf5d8b42b9b8d22f","binding":"MANUSCRIPTS","objectKey":"books/book-4/en/PHI-OS-Book-4-en-v1.pdf","byteSize":96584519,"pageCount":353,"sourceSha256":"f34059d090e589ac24b4633b430194f6b2ff99a48519c34fbf5d8b42b9b8d22f","sourceETag":"74791227b3cfc560a6e11bc68f84aef9"},"COM-BOOK-04-ZH":{"bookCode":"BOOK-4","language":"zh-Hans","edition":"owner-final-20261011-ab265b9004da","binding":"MANUSCRIPTS","objectKey":"books/book-4/source/PHI-OS-Book-4-v1.pdf","byteSize":149782456,"pageCount":428,"sourceSha256":"ab265b9004dafd286b8b58f536f81e6c30bf3deec27f6431b8224d5c1816e07c","sourceETag":"4b55681605fd476c86fbcc3e561e05dc"}}).map(([id,row])=>[id,Object.freeze(row)])));
export function verifiedBookSourceHead(productId,source,head){
 const pin=verifiedLanguageSources[productId]??additionalSources[productId];
 if(!pin||!head||['bookCode','language','edition','binding','objectKey','byteSize','pageCount','sourceSha256'].some(k=>source?.[k]!==pin[k]))return false;
 const etag=String(head.etag||head.httpEtag||'').replace(/^"|"$/g,'');
 if(etag!==pin.sourceETag||Number(head.size)!==pin.byteSize||head.httpMetadata?.contentType!=='application/pdf')return false;
 const metadata=head.customMetadata||{};
 for(const k of ['bookCode','language','edition','sourceSha256'])if(metadata[k]!==undefined&&metadata[k]!==pin[k])return false;
 if(metadata.pageCount!==undefined&&Number(metadata.pageCount)!==pin.pageCount)return false;
 return true;
}
export async function requireBookPdfReadiness(env,productId){
 const source=resolveBookPdfSource(env,productId),head=await env[source.binding]?.head?.(source.objectKey);
  const metadata=head?.customMetadata;
  const metadataVerified=metadata?.sourceSha256===source.sourceSha256&&metadata.bookCode===source.bookCode&&metadata.language===source.language&&metadata.edition===source.edition&&Number(metadata.pageCount)===source.pageCount;
  const ownerVerified=verifiedBookSourceHead(productId,source,head);
  if(env.PHIOS_BOOK_PDF_CHECKOUT_ENABLED!=='true'||!head||Number(head.size)!==source.byteSize||((Object.hasOwn(verifiedLanguageSources,productId)||Object.hasOwn(additionalSources,productId))?!ownerVerified:!metadataVerified)||!env.BOOKS?.get||!env.BOOKS?.head||String(env.BOOK_ACCESS_TOKEN_SECRET||'').length<32||(!env.BOOK_WATERMARK_SERVICE_URL&&env.PHIOS_BOOK_PUBLICATION_TRANSPORT!=='QUEUE_BROWSER_R1')||(!env.BOOK_WATERMARK_SERVICE_TOKEN&&env.PHIOS_BOOK_PUBLICATION_TRANSPORT!=='QUEUE_BROWSER_R1'))throw Object.assign(Error('Private PDF delivery is not ready.'),{status:503,code:'book_pdf_delivery_not_ready'});
 await requireBookPublicationTransportReadiness(env);
 return ownerVerified?{...source,sourceETag:(verifiedLanguageSources[productId]??additionalSources[productId]).sourceETag,sourceAdmissionReceipt:additionalSources[productId]?additionalReceipt:VERIFIED_BOOK_SOURCE_RECEIPT}:source;
}
// The existing post-payment preparation uses these same private bindings.
// Check them before payment as well; do not create an order for a missing file
// or watermark/download service. Historical entitlements/readers are unchanged.
export async function requireCommerceBookDeliveryReadiness(env,productId){
 if(bookLanguageIdentity(productId))return requireBookPdfReadiness(env,productId);
 throw Object.assign(Error('An admitted independent language edition is required for new purchases.'),{status:503,code:'BOOK_LANGUAGE_VERSION_REQUIRED'});
}

export function orderBookPdfSource(order){
 const identity=bookLanguageIdentity(order?.product_id);if(!identity)return null;
 let source;try{source=JSON.parse(order.context_json||'{}').bookPdf;}catch{}
 if(!source||source.productId!==identity.productId||source.bookCode!==identity.bookCode||source.language!==identity.language)throw Object.assign(Error('Purchased book/language does not match delivery.'),{status:422,code:'book_pdf_order_mismatch'});
 return source;
}

export function getBookProduct(productId) {
  return BOOK_PRODUCTS.find(product =>
    product.productId === productId ||
    product.legacyProductId === productId
  ) || null;
}

export function publicProduct(product = BOOK_ONE_PRODUCT) {
  return Object.freeze({
    registryVersion: BOOK_PRODUCT_REGISTRY_VERSION,
    productId: product.productId,
    productVersion: product.productVersion,
    title: product.title,
    subtitle: product.subtitle,
    language: product.language,
    format: product.format,
    pageCount: product.pageCount,
    currency: product.currency,
    amountMinor: product.amountMinor,
    displayPrice: product.displayPrice,
    license: product.license,
    paymentMethods: product.paymentMethods,
    clientMaySetPrice: false,
    requiresVerifiedPurchase: true,
    requiresPurchaserWatermark: true
  });
}

// Shared source authority for readiness, catalog persistence and watermark jobs.
export function resolveBookOneSourceKey(env = {}) {
  return String(env.BOOK_ONE_SOURCE_KEY || "").trim() || BOOK_ONE_PRODUCT.sourceObjectKey;
}
