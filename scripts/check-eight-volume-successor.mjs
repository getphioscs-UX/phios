import {originalBookScope} from './lib/book-language-successor-r3.mjs';
import {releaseR5Predecessor,validateReleaseR5} from './lib/pr22-release-r5-exact-successor-r1.mjs';
import {postPr26CurrentSourcePredecessor} from './lib/post-pr26-publication-visual-audit-input-r1.mjs';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import Ajv2020 from 'ajv/dist/2020.js';
import {parseHTML} from 'linkedom';
import {historicalPisBytes,assertCurrentConsolidatedSurface} from './lib/page-consolidation-successor-r1.mjs';
import {isConvergenceCurrent,assertConvergenceHome} from './lib/public-customer-report-convergence-successor-r1.mjs';
import {STRIPE_PRODUCT_REGISTRY,commerceProduct,commerceEntitlements} from '../functions/pws/commercial/stripe-product-registry.js';
import {resolveCommerceBookSourceKey} from '../functions/commerce/book-product-registry.js';
import {isPublicKnowledgeContextRef} from '../functions/contextual-ask/contextual-ask-runtime.js';
const text=p=>fs.readFileSync(p,'utf8'),json=p=>JSON.parse(text(p));
const pointer=json('content/registry/current-book-architecture.json');
assert.equal(pointer.architecture,'eight-volume');assert.equal(pointer.historicalPredecessor.mutable,false);
const books=json(pointer.books.slice(1)).books,parts=json(pointer.parts.slice(1)).parts;
assert.equal(books.length,8);assert.equal(parts.length,15);
assert.deepEqual(books.map(b=>b.parts),[[1,2,3,4],[5,6,7],[8,9],[10,11],[12],[13],[14],[15]]);
assert.equal(books[5].title.en,'Reality Reconfiguration');assert.equal(books[5].title['zh-Hans'],'世界如何重组');
assert.equal(books[5].content_status,'completed');
const validate=new Ajv2020({strict:false}).compile(json('data/schemas/book-publication-successor.schema.json'));
for(const n of [6,7,8]){const manifest=json(`content/registry/successors/eight-volume-v1/book-${n}-manifest.json`);assert(validate(manifest),JSON.stringify(validate.errors));assert.equal(manifest.volume,n);assert.equal(manifest.bookCode,`BOOK-${n}`);}
for(const p of parts)assert(books.find(b=>b.book_id===p.book)?.parts.includes(p.number));
const previous=json('content/registry/successors/seven-volume-v1/books.json');
assert.equal(previous.books[5].title.en,'Reality Observation');assert.deepEqual(previous.books[6].parts,[14,15]);
assert.equal(json('content/registry/books.json').books.length,5);
const root='content/web-production/registries/';
const projection=json(root+'wpr-eight-volume-book-production-projection-v1.json');
const context=json(root+'wpr-eight-volume-publication-context-registry-v1.json');
// Preserve the original registry assertions on its exact registered witness.
// Current Hero/edition-cover/Preview boundaries are separately executed below.
const assetPath=root+'wpr-eight-volume-r2-public-assets-v1.json';
const assets=JSON.parse(postPr26CurrentSourcePredecessor(assetPath,fs.readFileSync(assetPath)));
assert.equal(projection.books.length,8);
for(const b of projection.books){
 const html=text(b.route.slice(1)+'index.html');
 assert(html.includes(`data-book-id="${b.bookId}"`),b.route);
 if(b.bookId==='book-8'){
  // Current owner boundary: preserve the public identity page, not a public
  // full-text/checkout projection of the internal operating volume.
  assert.equal(b.route,'/books/reality-navigation/');
  assert(!html.includes('/assets/js/pages/book-volume-seven.js'));
  assert(!html.includes('data-wpr-book-volume'));
  assert(html.includes('Not for public sale')&&html.includes('不对外出售'));
  for(const route of ['reality-continuity','reality-expansion','reality-observation'])assert(html.includes(`/books/${route}/`));
 }else{
  assert(html.includes('/assets/js/pages/book-volume-seven.js'),b.route);
  assert(html.includes('data-wpr-book-volume'),b.route);
 }
 assert(text('sitemap.xml').includes(b.route));
}
assert.equal(context.partOwnership.find(p=>p.partNumber===13).publicationBookCode,'BOOK-6');
assert.equal(context.partOwnership.find(p=>p.partNumber===14).publicationBookCode,'BOOK-7');
assert.equal(context.partOwnership.find(p=>p.partNumber===15).publicationBookCode,'BOOK-8');
for(const n of [1,2,3,4,5])assert.equal(assets.assets.find(a=>a.assetId===`BOOK-${n}-HARDCOVER`).available,true);
for(const id of ['HERO-8V-SYSTEM',...[6,7,8].flatMap(n=>[`BOOK-${n}-HARDCOVER`,`BOOK-${n}-BRANDING`])]){
 const a=assets.assets.find(a=>a.assetId===id);
 if(!a.available){assert.equal(a.publicUrl,null);continue;}
 const proof=json(a.evidence).results.find(r=>r.key===a.objectKey);
 assert(proof?.httpImagePass);assert.equal(proof.url,a.publicUrl);assert.match(a.sha256,/^[a-f0-9]{64}$/);
 assert(!/BOOK-6-REALITY-OBSERVATION|BOOK-7-REALITY-NAVIGATION/.test(a.objectKey),'Historical numbered covers cannot represent successor books');
}
await import('./check-canonical-book-assets-r1.mjs');
validateReleaseR5();const currentHome=releaseR5Predecessor('index.html',Buffer.from(text('index.html'))).toString('utf8');
const {document:homeDocument}=parseHTML(currentHome);
if(assertCurrentConsolidatedSurface(homeDocument,'index.html')){
 if(isConvergenceCurrent('index.html')){
  assertConvergenceHome(homeDocument);
  const booksEntry=homeDocument.querySelector('section.r3-continuity .r3-small-links a[href="/books/"]');
  assert(booksEntry,'Registered R3 homepage must retain its canonical Books continuation');
  assert.equal(booksEntry.getAttribute('data-cx-en'),'Books');
  assert.equal(booksEntry.getAttribute('data-cx-zh'),'书籍');
 }else{
 const booksEntry=homeDocument.querySelector('#world-knowledge a[href="/books/"]');
 assert(booksEntry,'Current homepage must retain the canonical books entry');
 assert.equal(booksEntry.getAttribute('data-cx-en'),'Eight-volume foundations');
 assert.equal(booksEntry.getAttribute('data-cx-zh'),'八册思想基础');
 }
}
const home=historicalPisBytes('index.html').toString('utf8');assert(home.includes('EIGHT BOOKS'));
for(let n=1;n<=8;n++)assert.equal(home.split(`data-cx-seven-volume-asset="BOOK-${n}-HARDCOVER"`).length-1,1);
assert.equal((home.match(/data-cx-home-section="H\d{2}"/g)||[]).length,9);
for(const p of ['books/index.html','knowledge/index.html','library.html','explore/index.html'])assert(!/\bseven books\b|七册书/i.test(text(p)),p);
assert(isPublicKnowledgeContextRef('BOOK:BOOK-8'));assert(!isPublicKnowledgeContextRef('BOOK:BOOK-9'));
const allBookProducts=originalBookScope(STRIPE_PRODUCT_REGISTRY).filter(p=>p.category==='BOOK');
const products=allBookProducts.filter(p=>!p.baseProductId);
assert.equal(products.length,8);assert.equal(new Set(products.map(p=>p.publicationBookCode)).size,8);
const languageProducts=allBookProducts.filter(p=>p.baseProductId);
assert.equal(allBookProducts.length,16);assert.equal(languageProducts.length,8);
for(let volume=1;volume<=4;volume++){
 const base=products.find(p=>p.publicationVolume===volume);
 assert.ok(base);assert.equal(base.catalogVisible,false);assert.equal(base.checkoutBlockedReason,'BOOK_LANGUAGE_VERSION_REQUIRED');
 const variants=languageProducts.filter(p=>p.baseProductId===base.productId);
 assert.deepEqual(variants.map(p=>p.language).sort(),['en','zh-Hans']);
 for(const [suffix,language] of [['EN','en'],['ZH','zh-Hans']]){
  const p=variants.find(p=>p.language===language);
  assert.equal(p.productId,base.productId+'-'+suffix);assert.equal(p.publicationBookCode,base.publicationBookCode);
  assert.equal(p.publicationVolume,volume);assert.equal(p.amountMinor,8900);
  assert.equal(p.entitlementPolicy,`BOOK_${String(volume).padStart(2,'0')}_${suffix}_PDF`);
  assert.equal(p.fulfillmentType,'WATERMARKED_PDF');assert.equal(p.deliveryFormat,'FULL_PDF_DOWNLOAD');
  assert.equal(p.requiresBookPdfReadiness,true);assert.equal(p.webReaderRequired,false);
  assert.equal(p.pricingVersion,'BOOK-PDF-PER-LANGUAGE-RM89-2026-10-21');
  assert.deepEqual(commerceEntitlements(p.productId),[{productId:p.productId,entitlementCode:p.entitlementPolicy}]);
 }
}
const config=products.find(p=>p.publicationBookCode==='BOOK-6');assert.equal(config.productId,'COM-BOOK-CONFIGURATION');assert.equal(config.amountMinor,10900);
for(const [id,volume,code] of [['COM-BOOK-06',7,'BOOK_06_FULL_ACCESS'],['COM-BOOK-07',8,'BOOK_07_FULL_ACCESS']]){
 const p=products.find(p=>p.productId===id);assert.equal(p.publicationVolume,volume);
 assert.equal(p.entitlementPolicy,code);assert.notEqual(code,config.entitlementPolicy);
 if(volume===8){
  assert.equal(p.active,false);
  assert.throws(()=>commerceProduct(id),e=>e.code==='commerce_product_invalid');
  assert.throws(()=>commerceEntitlements(id),e=>e.code==='commerce_product_invalid');
 }else assert.equal(commerceEntitlements(id)[0].entitlementCode,code);
}
const env={COMMERCE_BOOK_SOURCE_KEYS_JSON:JSON.stringify({'COM-BOOK-06':'private/observation.pdf','COM-BOOK-07':'private/navigation.pdf','COM-BOOK-CONFIGURATION':'private/configuration.pdf'})};
assert.equal(resolveCommerceBookSourceKey(env,'COM-BOOK-06'),'private/observation.pdf');assert.equal(resolveCommerceBookSourceKey(env,'COM-BOOK-07'),'private/navigation.pdf');assert.equal(resolveCommerceBookSourceKey(env,config.productId),'private/configuration.pdf');
assert.throws(()=>resolveCommerceBookSourceKey({COMMERCE_BOOK_SOURCE_KEYS_JSON:JSON.stringify({'COM-BOOK-06':'private/observation.pdf'})},config.productId),/not configured/);
const price=json('docs/qa/commerce-stripe-r1/eight-volume-price-readback.json');assert.equal(price.account,'acct_1UFr0TBEKXJyHMkK');assert.equal(price.price.livemode,false);assert.equal(price.price.id,config.qaPriceId);assert.equal(price.price.product,config.qaProductId);assert.equal(price.price.unit_amount,10900);
console.log('COM-8V-STRIPE-R1A machine PASS: eight volumes, preserved Part/Node and purchased-work identities, QA RM109 price, explicit source/visual gaps. Human acceptance and real payment E2E NOT_RUN.');
