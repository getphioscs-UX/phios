// Audit-only exact predecessor view. No product imports or runtime authority.
import {parseHTML} from 'linkedom';import fs from 'node:fs';import assert from 'node:assert/strict';import {createHash} from 'node:crypto';
import {worldPublicAuditPredecessor} from './world-public-exact-audit-input-r1.mjs';
const hash=b=>createHash('sha256').update(b).digest('hex');
const historicalCxRead=(p,encoding)=>{const bytes=worldPublicAuditPredecessor(p,fs.readFileSync(p));return encoding?bytes.toString(encoding):bytes;};
const raw=historicalCxRead('content/production-closure/live-customer-commercial-convergence/final-unified-production-r1/HOME-BOOKS-CX-EXACT-SOURCE-RECEPTION-R1.json');assert.equal(hash(raw),'58a824458cef8833ff05b0bb4e224f07866b7a666f81b1130ba032b60c4aee44','ACCEPTED_CX_RECORD_DRIFT');
const record=JSON.parse(raw);assert.equal(record.authorityGranted,false);assert.equal(record.baselineCommit,'cef8d76971349229558ee280bc9aec7b9f31dc30');
// Exact Articles successor. The original receipt and every unrelated physical pin remain in force.
const articleSuccessorRaw=fs.readFileSync('content/production-closure/live-customer-commercial-convergence/final-unified-production-r1/ARTICLES-CX-EXACT-SOURCE-SUCCESSOR-R1.json');
assert.equal(hash(articleSuccessorRaw),'a7f78ed369e3b2516d38f214a2bcbb33cd09dde2d7fcf2609ba175b3308aa5a3','ARTICLES_CX_SUCCESSOR_RECORD_DRIFT');
const articleSuccessor=JSON.parse(articleSuccessorRaw);
assert.equal(articleSuccessor.authorityGranted,false);
assert.equal(hash(fs.readFileSync('content/knowledge/public/successors/book5-publication-v1/human-acceptance-successor-v1.json')),articleSuccessor.bookVAcceptanceSHA256,'ARTICLES_CX_BOOK_V_ACCEPTANCE_DRIFT');
const articleSurface='assets/customer-ui/js/surfaces/article.js';
const articlePins=new Map([[articleSurface,record.rows.find(row=>row.path===articleSurface).afterSHA256],...record.knowledgePins.map(row=>[row.path,row.sha256])]);
const articleRows=new Map(articleSuccessor.rows.map(row=>[row.path,row]));
assert.equal(articleSuccessor.rows.length,141);
assert.equal(articleRows.size,articlePins.size);
for(const [path,sha] of articlePins)assert.equal(articleRows.get(path)?.beforeSHA256,sha,'ARTICLES_CX_PREDECESSOR_DRIFT:'+path);
const articleBefore=Buffer.from(articleRows.get(articleSurface).beforeBase64,'base64');
assert.equal(hash(articleBefore),articlePins.get(articleSurface));
function verifiedArticleSuccessorInput(path,bytes){
 const successor=articleRows.get(path);
 if(!successor)return bytes;
 assert.equal(hash(bytes),successor.afterSHA256,'ARTICLES_CX_PHYSICAL_SUCCESSOR_DRIFT:'+path);
 return path===articleSurface?articleBefore:bytes;
}
for(const row of record.rows)assert.equal(hash(row.path===articleSurface?verifiedArticleSuccessorInput(row.path,fs.readFileSync(row.path)):historicalCxRead(row.path)),row.afterSHA256,'ACCEPTED_CX_SOURCE_DRIFT:'+row.path);
for(const row of record.knowledgePins)assert.equal(hash(fs.readFileSync(row.path)),articleRows.get(row.path).afterSHA256,'ACCEPTED_CX_KNOWLEDGE_BODY_DRIFT:'+row.path);
export function acceptedCxHistoricalInput(path,bytes){if(path!==articleSurface)bytes=worldPublicAuditPredecessor(path,bytes);if(path===articleSurface && hash(bytes)===articleRows.get(path).afterSHA256)bytes=verifiedArticleSuccessorInput(path,bytes);const row=record.rows.find(r=>r.path===path);return row?.beforeBase64&&hash(bytes)===row.afterSHA256?Buffer.from(row.beforeBase64,'base64'):bytes;}
export function validateAcceptedCustomerCx(){
 const doc=parseHTML(historicalCxRead('index.html','utf8')).document;
 assert.equal(doc.querySelectorAll('main h1').length,1);assert.equal(doc.querySelectorAll('#methodGrid a').length,8);assert(doc.querySelector('main.cx-home-r2 #six-perspectives'));for(const id of ['subjects','tools','bookGrid','academyGrid','question'])assert(doc.getElementById(id));
 const sample=JSON.parse(historicalCxRead('content/web-production/registries/book-public-samples-v1.json'));const editions=sample.books.flatMap(b=>Object.values(b.editions||{}));assert.equal(editions.length,14);assert.equal(editions.reduce((n,e)=>n+e.pages.length,0),460);assert(editions.every(e=>!e.eISBN));
 for(const [v,topics,articles] of [[5,11,42],[6,7,28]]){const manifest=JSON.parse(historicalCxRead(`content/knowledge/public/successors/book${v}-publication-v1/visual-article-release.json`));assert.equal(manifest.parts.length,topics);for(const locale of ['en','zh-Hans'])assert.equal(manifest.records.filter(r=>r.locale===locale).length,articles);}
 validateAcademyLearningCx();
 return {sourceFiles:record.rows.length,unchangedKnowledgeBodies:record.knowledgePins.length,authorityGranted:false};}

export function acceptedCxVerifiedPhysicalInput(path,bytes){if(path!==articleSurface)bytes=worldPublicAuditPredecessor(path,bytes);const row=record.rows.find(r=>r.path===path);if(path===articleSurface)verifiedArticleSuccessorInput(path,bytes);else if(row)assert.equal(hash(bytes),row.afterSHA256,'CUSTOMER_UI_PHYSICAL_SOURCE_DRIFT:'+path);return acceptedCxHistoricalInput(path,bytes);}
export function paidAcademyPriorInput(path,bytes){bytes=sixPerspectivesPriorInput(path,bytes);const row=record.paidAcademySuccessor?.rows.find(x=>x.path===path);return row?.beforeBase64&&hash(bytes)===row.afterSHA256?Buffer.from(row.beforeBase64,'base64'):bytes;}
export function validatePaidAcademyPhysicalSource(){const s=record.paidAcademySuccessor;assert.equal(s.ownerDecision,'OWNER_ACADEMY_PAID_VIDEO_COMMERCIAL_INTEGRATION_R1_20261216');assert.equal(s.checkoutOpened,false);assert.equal(s.languageRightsAssumed,false);for(const r of s.rows)assert.equal(hash(sixPerspectivesPriorInput(r.path,historicalCxRead(r.path))),r.afterSHA256,'ACADEMY_PAID_SOURCE_DRIFT:'+r.path);}
export function validateAcademyLearningCx(){
 validatePaidAcademyPhysicalSource();
 const scope=record.academySuccessor;assert.equal(scope.ownerDecision,'OWNER_ACADEMY_LEARNING_CX_R2_20261215');assert.equal(scope.mainBaseline,'cef8d76971349229558ee280bc9aec7b9f31dc30');assert.equal(scope.authorityGranted,false);assert.equal(scope.checkoutOpened,false);assert.equal(scope.languagePurchaseRightsExpanded,false);assert.equal(scope.paths.length,7);
 for(const p of scope.paths){const row=record.rows.find(x=>x.path===p);assert(row);assert.equal(hash(historicalCxRead(p)),row.afterSHA256,'ACADEMY_R2_PHYSICAL_SOURCE_DRIFT:'+p);if(row.beforeBase64)assert.equal(hash(Buffer.from(row.beforeBase64,'base64')),row.beforeSHA256);}
 for(const row of [...record.academyCoverPins,...record.academyRuntimePins])assert.equal(hash(paidAcademyPriorInput(row.path,historicalCxRead(row.path))),row.sha256,'ACADEMY_R2_FROZEN_DEPENDENCY_DRIFT:'+row.path);assert.equal(record.academyCoverPins.length,162);
 const path='content/academy/academy-learning-runtime/registries/video-catalog-presentation-v1.json',catalog=JSON.parse(paidAcademyPriorInput(path,historicalCxRead(path))),old=JSON.parse(Buffer.from(record.rows.find(x=>x.path===path).beforeBase64,'base64'));assert.equal(catalog.schemaVersion,old.schemaVersion);assert.deepEqual(catalog.series,old.series);assert.equal(catalog.series.length,7);assert.equal(catalog.items.length,81);assert.equal(new Set(catalog.items.map(x=>x.id)).size,81);assert.deepEqual(catalog.items.map(x=>x.id),old.items.map(x=>x.id));assert.equal(catalog.items.filter(x=>x.access==='FREE').length,72);
 const amounts={'AC-AST-BASIC':4900,'AC-BZR-BASIC':4900,'AC-ZWR-BASIC':4900,'AC-NUM-BASIC':2900,'AC-HD-BASIC':4900,'AC-ECR-BASIC':4900,'AC-TAROT-BASIC':2900,'AC-ICHING-BASIC':2900,'AC-CROSS-BASIC':6900};assert.deepEqual(catalog.items.filter(x=>x.access==='PAID').map(x=>x.id).sort(),Object.keys(amounts).sort());
 for(let i=0;i<catalog.items.length;i++){const row=catalog.items[i],before=old.items[i];assert.equal(row.checkoutEnabled,false);if(row.access==='FREE'){assert.deepEqual(row,before);continue;}const{salesAmountMinor,pricingStatus,priceApprovalRef,...rest}=row;const{pricingStatus:previous,...oldRest}=before;assert.deepEqual(rest,oldRest,'ACADEMY_COURSE_OR_ENTITLEMENT_IDENTITY_CHANGED:'+row.id);assert.equal(salesAmountMinor,amounts[row.id]);assert.equal(pricingStatus,'OWNER_APPROVED_SALES_PRICE');assert.equal(priceApprovalRef,scope.ownerDecision);assert.equal(row.currency,'MYR');}
 const html=historicalCxRead('academy/index.html','utf8'),{document}=parseHTML(html);assert.equal(document.querySelectorAll('main h1').length,1);assert.equal(document.querySelectorAll('[data-phios-video-catalog]').length,1);assert.equal(document.querySelectorAll('[data-phios-video-catalog] [data-approved-visual="PHIOS-HERO-ACADEMY-v1.webp"]').length,1);assert.equal(document.querySelectorAll('script[src="/assets/customer-ui/js/shell.js"]').length,1);assert.equal(document.querySelectorAll('[data-cx-header]').length,1);assert.equal(document.querySelectorAll('[data-cx-footer]').length,1);assert.equal(document.querySelectorAll('[data-cx-academy-paths]').length,1);assert.equal(document.querySelectorAll('[data-r42-academy-figures]').length,1);
 const covers=JSON.parse(paidAcademyPriorInput('content/academy/academy-learning-runtime/registries/video-cover-assets-v1.json',historicalCxRead('content/academy/academy-learning-runtime/registries/video-cover-assets-v1.json')));assert.equal(covers.entries.length,162);assert.equal(covers.r2PublicBase,'https://pub-1967bc5812ee4164b19a806fb1427021.r2.dev');for(const item of catalog.items)for(const locale of ['en','zh-Hans']){const a=covers.entries.find(x=>x.assetId===item.id+'-COVER-'+locale);assert(a);assert.equal(a.courseId,item.id);assert.equal(a.locale,locale);assert.equal(a.fallbackUrl,item.cover[locale]);assert.equal(a.expectedR2ObjectKey,item.cover[locale].replace('/assets/','images/'));}
 const controller=historicalCxRead('assets/customer-ui/js/surfaces/academy-video-catalog-r1.js','utf8');for(const marker of ['expectedR2ObjectKey','local-fallback','/api/academy-navigation','navigator.clipboard.writeText','av-category-grid','av-hero','av-detail-card','salesAmountMinor'])assert(controller.includes(marker),'ACADEMY_R2_RUNTIME_BINDING_MISSING:'+marker);assert(!controller.includes("t('Proposed','建议价')"));assert(!controller.includes('/api/checkout'));
 const css=historicalCxRead('assets/customer-ui/surfaces/academy-video-catalog-r1.css','utf8');assert(css.includes('aspect-ratio:16/9'));assert(css.includes('grid-template-columns:repeat(2,minmax(0,1fr))'));return html;
}

export function sixPerspectivesPriorInput(path,bytes){const row=record.sixPerspectivesSuccessor?.rows.find(x=>x.path===path);return row?.beforeBase64&&hash(bytes)===row.afterSHA256?Buffer.from(row.beforeBase64,'base64'):bytes;}
export function validateSixPerspectivesPhysicalSource(){const s=record.sixPerspectivesSuccessor;assert.equal(s.ownerDecision,'OWNER_SIX_PERSPECTIVES_CX_R2_20261216');assert.equal(s.runtimePermissionsExpanded,false);assert.equal(s.newPrivateSystem,false);assert.equal(s.commercialActivation,false);for(const row of s.rows)assert.equal(hash(historicalCxRead(row.path)),row.afterSHA256,'SIX_PERSPECTIVES_SOURCE_DRIFT:'+row.path);assert.equal(hash(historicalCxRead('data/institution/public-network.json')),s.networkDataSHA256,'INSTITUTION_DATA_CHANGED');return s;}
