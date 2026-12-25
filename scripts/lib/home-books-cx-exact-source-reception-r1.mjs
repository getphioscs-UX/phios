// Audit-only exact predecessor view. No product imports or runtime authority.
import {parseHTML} from 'linkedom';import fs from 'node:fs';import assert from 'node:assert/strict';import {createHash} from 'node:crypto';
import {worldPublicAuditPredecessor} from './world-public-exact-audit-input-r1.mjs';
const hash=b=>createHash('sha256').update(b).digest('hex');
import {execFileSync as runAcademyGit} from 'node:child_process';

// A successor is recognized only by exact path AND byte digest. Unknown inputs
// still reach the original physical drift checks without translation.
const academyBase='9a14314485d876d7d5a07b950dcf68f5afb35775';
const academyPins=new Map(Object.entries({
  "assets/customer-ui/js/surfaces/academy-video-catalog-r1.js": "7851c60cafbd99b59ca5e0e0475394e0ec09cd2474aa14b9120d8743faf12d51",
  "assets/customer-ui/surfaces/academy-video-catalog-r1.css": "32a59913a424408950320c9f719122e8370fe488e3f9fffb44cbc0dca8552189",
  "content/academy/academy-learning-runtime/registries/video-catalog-presentation-v1.json": "0addf22265d3c16417e7deb6b02b4be61a44153c1aa5fb727dcd0945a825bc2b",
  "content/academy/academy-learning-runtime/registries/video-cover-assets-v1.json": "1aa595ca6e7b01051c19a5d1eef741c56c65ac42b035f8e8d3e2c7b08d4d48d4",
  "scripts/check-academy-paid-video-r1.mjs": "3e63d2c361e9f5fa05fac119b9dc61c609da7b955a2fcd50735ecd738d8b33fa",
  "scripts/check-academy-cx-r2.mjs": "7b5f375a65caa2124f824e485ad4cab0f7ec427bf46af13516b791f5005635e8",
  "scripts/check-academy-qa-registry-successor-r1.mjs": "4b6dfd46e103ba712a2a27759943831a8e249fc97f88ebaef4047a93b23cbd53",
  "content/web-production/registries/book-public-samples-v1.json": "fbb35c95c6c191f23b44ee690fad53cfc664f3757a3fe2487fcc7fabe7447dff"
}));
const previousAcademy=new Map();
function academyAcceptance(path,bytes){
 if(path!=='scripts/check-academy-paid-video-r1.mjs')return bytes;
 assert.equal(hash(bytes),'6b174342a41bf33637f506ad70fc795781bce894ca69976daf016faea709564d','ACADEMY_ACCEPTANCE_DRIFT');
 const previous=runAcademyGit('git',['show','f21202d41b72f6aac27035c713f08ff67bb7e732:'+path]);
 assert.equal(hash(previous),'fe05801efa648896476878515c3fa5c30b482322997def1893ba1c43a5096e0a');
 const original=runAcademyGit('git',['show','ea0fdf52a15b37fedaf672d889c5cdc0c274f9a1:'+path]);
 assert.equal(hash(original),academyPins.get(path));
 return original;
}
export function academyR3Prior(path,bytes){
 if(path==='scripts/check-academy-paid-video-r1.mjs'&&hash(bytes)==='6b174342a41bf33637f506ad70fc795781bce894ca69976daf016faea709564d')bytes=academyAcceptance(path,bytes);
 const digest=academyPins.get(path);
 if(!digest||hash(bytes)!==digest)return bytes;
 if(!previousAcademy.has(path))previousAcademy.set(path,runAcademyGit('git',['show',academyBase+':'+path]));
 return previousAcademy.get(path);
}
let retiredCovers;
function historicalCover(path){
 if(!retiredCovers){
  const pins=record.academyCoverPins;
  assert.equal(pins.length,162);
  const names=pins.map(x=>x.path);
  for(const name of names){
   assert.match(name,/^assets\/academy\/video-covers\/[a-z0-9-]+\.webp$/);
   assert(!fs.existsSync(name),'Retired local cover restored: '+name);
  }
  const data=runAcademyGit('git',['cat-file','--batch'],{
   input:names.map(p=>academyBase+':'+p+'\n').join(''),maxBuffer:32*1024*1024
  });
  const result=new Map();
  let offset=0;
  for(const pin of pins){
   const end=data.indexOf(10,offset);
   const header=data.toString('ascii',offset,end).match(/^[a-f0-9]{40} blob (\d+)$/);
   assert(header,pin.path);
   const bytes=data.subarray(end+1,end+1+Number(header[1]));
   assert.equal(hash(bytes),pin.sha256,pin.path);
   result.set(pin.path,bytes);
   offset=end+2+bytes.length;
  }
  assert.equal(result.size,162);
  assert.equal(offset,data.length);
  retiredCovers=result;
 }
 assert(retiredCovers.has(path));
 return retiredCovers.get(path);
}
// Owner-confirmed replacements only. Replay the exact metadata delta on
// the pinned previous book registry; no other rendition or title may change.
function validateAcademyFigureRevision(){
 const path='content/web-production/registries/book-public-samples-v1.json';
 const raw=fs.readFileSync(path);
 const prior=academyR3Prior(path,raw);
 assert.equal(hash(prior),'d1ab1fc452dbbd8e7f121366dbc489d60fbf26ab4173ce6d81f428bee80da744');
 const expected=JSON.parse(prior);
 const replacements=[
  ["BOOK-1", "3A", "zh-Hans", "6ae5103ddb44fb5f77c6b319f11114c739ba2ad9ed7b6bd3352c35f58a01ecd1", 1078276, 1408, 2000],
  ["BOOK-1", "3A", "en", "b03e18939139ec4c244e89df727e4894768a93e3f4d36f2fee5759c830976166", 2311244, 1408, 2000],
  ["BOOK-2", "5B", "zh-Hans", "5ec0ec322a7ff65d3b8bdaa2eeb5638abe9de37da33857f1708ab34172952e87", 485140, 1052, 1494],
  ["BOOK-3", "8B", "zh-Hans", "8384fbc1b3def6091079a27a22fa88385f03b2dd70e322b1b11596892f927bec", 253038, 1055, 1448]
 ];
 for(const [book,id,locale,sha256,bytes,width,height] of replacements){
  const canonical=expected.summaryFigureAuthority.records.find(x=>x.volumeId===book&&x.figureId===id).variants[locale];
  const display=expected.books.find(b=>b.bookId===book.toLowerCase()).figures.find(f=>f.number===id).variants[locale];
  assert.deepEqual(display,canonical);
  assert.equal(canonical.format,'webp');
  assert.notEqual(canonical.sha256,sha256);
  const embeddedLanguage=book==='BOOK-1'&&locale==='zh-Hans'?'BILINGUAL_ZH_EN_VISUALLY_OBSERVED':'EN_VISUALLY_OBSERVED';
  for(const entry of [canonical,display])Object.assign(entry,{sha256,bytes,width,height,embeddedLanguage});
 }
 // R3 corrects the two English-only uploads after reconstructing R2.
 // The corrected 5B bytes match main, but must differ from R2.
 const corrections=[
  ['BOOK-2','5B','a86bbac0f4cb9adfe8e37220f14c18c440c93ff0d2b24b10aa1f44ed72061012',527000,1386,1969],
  ['BOOK-3','8B','09a5e9573717b21f45111daaa2c36e0094782e9ea18064309e503464ce49fdbf',255238,1408,2000]
 ];
 for(const [book,id,sha256,bytes,width,height] of corrections){
  const canonical=expected.summaryFigureAuthority.records.find(x=>x.volumeId===book&&x.figureId===id).variants['zh-Hans'];
  const display=expected.books.find(b=>b.bookId===book.toLowerCase()).figures.find(f=>f.number===id).variants['zh-Hans'];
  assert.deepEqual(display,canonical);
  assert.equal(canonical.embeddedLanguage,'EN_VISUALLY_OBSERVED');
  assert.notEqual(canonical.sha256,sha256);
  for(const entry of [canonical,display])Object.assign(entry,{sha256,bytes,width,height,embeddedLanguage:'BILINGUAL_ZH_EN_VISUALLY_OBSERVED'});
 }
 // Owner restored C3 Expression Configuration Architecture at the EN key.
 const english5B=expected.summaryFigureAuthority.records.find(x=>x.volumeId==='BOOK-2'&&x.figureId==='5B').variants.en;
 const display5B=expected.books.find(b=>b.bookId==='book-2').figures.find(f=>f.number==='5B').variants.en;
 assert.deepEqual(display5B,english5B);
 assert.equal(english5B.objectKey,'images/figures/books/book-2/en/5B.webp');
 assert.equal(english5B.sha256,'209e22e69f5596d8420e55f7237522f8f96285a34de688f68b99a6e11161ed2c');
 for(const entry of [english5B,display5B])Object.assign(entry,{
  sha256:'5ec0ec322a7ff65d3b8bdaa2eeb5638abe9de37da33857f1708ab34172952e87',
  bytes:485140,width:1052,height:1494,embeddedLanguage:'EN_VISUALLY_OBSERVED'
 });
 // Book VIII Part 15 is a separate release. Its previous PNG and WebP
 // identities are retained by the baseline and cannot satisfy this check.
 const titles={
   "15A": {
     "zh-Hans": "人生现实形成路径",
     "en": "Formation of Personal Reality"
   },
   "15B": {
     "zh-Hans": "继续当前现实的代价",
     "en": "The Cost of Continuation"
   },
   "15C": {
     "zh-Hans": "改变中需要保留的现实",
     "en": "Value and Preservation"
   },
   "15D": {
     "zh-Hans": "未来可达性图谱",
     "en": "Future Reachability"
   },
   "15E": {
     "zh-Hans": "干预与现实重新形成",
     "en": "Intervention and Reality Formation"
   },
   "15F": {
     "zh-Hans": "行动、后果与恢复",
     "en": "Action, Consequence and Recovery"
   },
   "15G": {
     "zh-Hans": "共同未来的形成",
     "en": "Shared Future Formation"
   },
   "15H": {
     "zh-Hans": "现实反馈与重新定位",
     "en": "Reality Feedback and Revision"
   },
   "15I": {
     "zh-Hans": "现实如何继续形成",
     "en": "The Continuation of Reality"
   }
 };
 const part15=[
  ["15A", "zh-Hans", "48e89ea462d9444e13caf037a84c94136bd0db20474331f28fe967093cd3a643", 1515706, 1448, 1086],
  ["15A", "en", "54032a97acac073802e0e8cc56b63b4056a6eca704108ab6aa180429adba1c36", 667204, 3200, 2400],
  ["15B", "zh-Hans", "465b677a4ea8a3a0c3292bfdaf8c009b7e195fce87a4452d2410b38fd9cc018f", 1442354, 1448, 1086],
  ["15B", "en", "c53a406fcca93d7111aae2491fde433ccb009e552b66f5fb9cb6a5874aa06a50", 640312, 3200, 2400],
  ["15C", "zh-Hans", "b57c33c430f725871d988b242f033c16265409d9508e3a6baef3c858cac323f5", 1812144, 1448, 1086],
  ["15C", "en", "8fcc6a35d2dc2c220fce4fdef84cff41bab215a7b6f216d644e005b3e87a57bb", 654298, 3200, 2400],
  ["15D", "zh-Hans", "1a09485606defe6b810b5a5a8f329e7a107bd3946952eba3082fac2efde02645", 2014120, 3200, 2400],
  ["15D", "en", "526371dae969919df62be0c094ea43e33b5ce3ef5c99a6f9f82c4adca710b5af", 647274, 3200, 2400],
  ["15E", "zh-Hans", "027256eb8ce4bba33a461cd77b8b6cc60dcc8cf07a567f8190f03c73c872dd10", 2581466, 3200, 2400],
  ["15E", "en", "e87067b95998c1a77aa9fc31f2632442db6364383315836a5aeec32d64029b6e", 518720, 3200, 2400],
  ["15F", "zh-Hans", "ced2d41f048ef73159f4653cea4502f4e427d2e44ca4bfbb09fcfedd00c3c543", 2393106, 3200, 2400],
  ["15F", "en", "e920c99213040ce2248a2bc283ba29ca22f430ce930f53b960cb51eff9d4bbf0", 661066, 3200, 2400],
  ["15G", "zh-Hans", "3a8cf16a7fab66a6d828b1cac9b3968fc67d5687450d9ae0530bc047d831f255", 2637974, 3200, 2400],
  ["15G", "en", "75cebfffbe73371137827878851bbff01e9678b2b6d138befe5f2486465a695a", 608268, 3200, 2400],
  ["15H", "zh-Hans", "644f2f0cd728bfaef0b739e15493f02d6719266863531658e2c716655f0716ed", 3254640, 3200, 2400],
  ["15H", "en", "78e8d1e45253e4ac08d5000faef5acde72ae9b95a46cd7f5d3858e7eb4386209", 690512, 3200, 2400],
  ["15I", "zh-Hans", "73eac21a423bc519c7ddaf311d1363dcaf12195ed7d6b22316150b7f0bccef74", 3201964, 3200, 2400],
  ["15I", "en", "9cd3f4b95d518439f7199f3b393b95628b7078aa944a9b269d8a65addecdb6d6", 820726, 3200, 2400]
 ];
 const book=expected.books.find(b=>b.bookId==='book-8');
 assert.deepEqual(book.figures.map(f=>f.number),Object.keys(titles));
 assert.equal(new Set(part15.map(([id,l])=>id+'/'+l)).size,18);
 for(const [id,locale,sha256,bytes,width,height] of part15){
  const record=expected.summaryFigureAuthority.records.find(x=>x.volumeId==='BOOK-8'&&x.figureId===id);
  const figure=book.figures.find(f=>f.number===id);
  figure.title=record.title=titles[id];
  const old=record.variants[locale];
  assert.deepEqual(figure.variants[locale],old);
  assert.notEqual(old.sha256,sha256);
  const objectKey='images/figures/books/book-8/'+(locale==='en'?'en/':'')+id+'.webp';
  const publicUrl='https://pub-1967bc5812ee4164b19a806fb1427021.r2.dev/'+objectKey;
  for(const entry of [old,figure.variants[locale]])Object.assign(entry,{objectKey,publicUrl,format:'webp',sha256,bytes,width,height});
  if(locale==='zh-Hans')figure.url=publicUrl;
  record.sourcePackage='Owner Book VIII Part 15 R2 update 2026-12-20';
 }
 // Preserve all R3 figure assertions and its exact original registry.
 assert.equal(hash(JSON.stringify(expected,null,2)+'\n'),'b5752f14650b3d4bfd802be64113d7066ee6f60aa0cd4700d21d2a864e8a1c26');
 const current=JSON.parse(raw);
 let received=0;
 for(const book of expected.books){
  for(const [locale,edition] of Object.entries(book.editions||{})){
   for(const page of edition.pages){
    if(book.bookId!=='book-1'&&page.page!==3)continue;
    const update=current.books.find(b=>b.bookId===book.bookId).editions[locale].pages[page.page-1];
    const url=new URL(update.url);
    assert.equal(url.origin+url.pathname,new URL(page.url).origin+'/'+page.objectKey);
    assert.match(url.search,/^\?v=[a-f0-9]{32}$/);
    assert.match(update.sha256,/^[a-f0-9]{64}$/);
    assert.notEqual(update.sha256,page.sha256);
    for(const key of ['width','height','bytes'])assert(Number.isSafeInteger(update[key])&&update[key]>0);
    for(const key of ['url','sha256','bytes','width','height'])page[key]=update[key];
    received++;
   }
  }
 }
 assert.equal(received,112);
 expected.ownerPreviewRevision='2026-12-22-R2-112-VERIFIED-PAGES';
 assert.deepEqual(JSON.parse(raw),expected,'UNAPPROVED_FIGURE_REGISTRY_CHANGE');
}
export function validateAcademyR3(){
 validateAcademyFigureRevision();
 const [controller,styles,list,assets]=[...academyPins.keys()].map(path=>{
  const raw=academyAcceptance(path,fs.readFileSync(path));
  assert.equal(hash(raw),academyPins.get(path),'ACADEMY_R3_SOURCE_DRIFT:'+path);
  return raw.toString('utf8');
 });
 const {items,series}=JSON.parse(list),{entries}=JSON.parse(assets);
 const baseline=JSON.parse(academyR3Prior([...academyPins.keys()][2],Buffer.from(list)));
 const retired=new Set(['FND-01','FND-02','FND-03','FND-04','FND-05','NAV-25','NAV-26','NAV-27','NAV-28','NAV-29','NAV-30'].map(s=>'AC-'+s));
 assert.equal(baseline.items.length,81);
 assert.equal(baseline.items.filter(x=>x.access==='FREE').length,72);
 assert.equal(items.length,70);
 assert.equal(items.filter(x=>x.access==='FREE').length,61);
 assert.equal(items.filter(x=>x.access==='PAID').length,9);
 assert.deepEqual(items.map(x=>x.id).sort(),baseline.items.map(x=>x.id).filter(id=>!retired.has(id)).sort());
 assert.equal(series.length,6);
 assert.equal(entries.length,140);
 assert.equal(new Set(entries.map(x=>x.publicUrl)).size,140);
 for(const course of items){
  const old=baseline.items.find(x=>x.id===course.id);
  for(const field of ['access','currency','salesAmountMinor','stripe','checkoutEnabled','publicationStatus','route','privateMediaRef','commerceProductCode'])assert.deepEqual(course[field],old[field],course.id+':'+field);
  assert.equal(course.checkoutEnabled,false);
  if(course.series==='navigation')assert.equal(course.videoIdentity,null);
  for(const locale of ['zh-Hans','en']){
   const asset=entries.find(x=>x.assetId===course.id+'-COVER-'+locale);
   const key='images/academy/video-covers/'+course.id.toLowerCase()+(locale==='en'?'-en':'-zh')+'.webp';
   assert.equal(asset.courseId,course.id);
   assert.equal(asset.locale,locale);
   assert.equal(asset.expectedR2ObjectKey,key);
   assert.equal(asset.publicUrl,'https://pub-1967bc5812ee4164b19a806fb1427021.r2.dev/'+key);
   assert.equal(course.cover[locale],asset.publicUrl);
   assert.equal(asset.available,true);
   assert.equal(asset.fallbackUrl,null);
   assert.match(asset.sourceSHA256,/^[a-f0-9]{64}$/);
  }
 }
 assert(!/assets\/academy\/|local-fallback|coverOverride/.test([controller,styles,list,assets].join('\n')));
 assert(!controller.includes('/api/checkout'));
 assert(controller.includes("if(r.series==='navigation')return null;"));
}

const historicalCxRead=(p,encoding)=>{const bytes=worldPublicAuditPredecessor(p,p.startsWith('assets/academy/video-covers/')?historicalCover(p):academyR3Prior(p,fs.readFileSync(p)));return encoding?bytes.toString(encoding):bytes;};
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
validateAcademyR3();
for(const row of record.rows)assert.equal(hash(row.path===articleSurface?verifiedArticleSuccessorInput(row.path,fs.readFileSync(row.path)):historicalCxRead(row.path)),row.afterSHA256,'ACCEPTED_CX_SOURCE_DRIFT:'+row.path);
for(const row of record.knowledgePins)assert.equal(hash(fs.readFileSync(row.path)),articleRows.get(row.path).afterSHA256,'ACCEPTED_CX_KNOWLEDGE_BODY_DRIFT:'+row.path);
export function acceptedCxHistoricalInput(path,bytes){if(path!==articleSurface)bytes=worldPublicAuditPredecessor(path,academyR3Prior(path,bytes));if(path===articleSurface && hash(bytes)===articleRows.get(path).afterSHA256)bytes=verifiedArticleSuccessorInput(path,bytes);const row=record.rows.find(r=>r.path===path);return row?.beforeBase64&&hash(bytes)===row.afterSHA256?Buffer.from(row.beforeBase64,'base64'):bytes;}
export function validateAcceptedCustomerCx(){
 const doc=parseHTML(historicalCxRead('index.html','utf8')).document;
 assert.equal(doc.querySelectorAll('main h1').length,1);assert.equal(doc.querySelectorAll('#methodGrid a').length,8);assert(doc.querySelector('main.cx-home-r2 #six-perspectives'));for(const id of ['subjects','tools','bookGrid','academyGrid','question'])assert(doc.getElementById(id));
 const sample=JSON.parse(historicalCxRead('content/web-production/registries/book-public-samples-v1.json'));const editions=sample.books.flatMap(b=>Object.values(b.editions||{}));assert.equal(editions.length,14);assert.equal(editions.reduce((n,e)=>n+e.pages.length,0),460);assert(editions.every(e=>!e.eISBN));
 for(const [v,topics,articles] of [[5,11,42],[6,7,28]]){const manifest=JSON.parse(historicalCxRead(`content/knowledge/public/successors/book${v}-publication-v1/visual-article-release.json`));assert.equal(manifest.parts.length,topics);for(const locale of ['en','zh-Hans'])assert.equal(manifest.records.filter(r=>r.locale===locale).length,articles);}
 validateAcademyLearningCx();
 return {sourceFiles:record.rows.length,unchangedKnowledgeBodies:record.knowledgePins.length,authorityGranted:false};}

export function acceptedCxVerifiedPhysicalInput(path,bytes){if(academyPins.has(path))assert.equal(hash(academyAcceptance(path,bytes)),academyPins.get(path),'CUSTOMER_UI_PHYSICAL_SOURCE_DRIFT:'+path);if(path!==articleSurface)bytes=worldPublicAuditPredecessor(path,academyR3Prior(path,bytes));const row=record.rows.find(r=>r.path===path);if(path===articleSurface)verifiedArticleSuccessorInput(path,bytes);else if(row)assert.equal(hash(bytes),row.afterSHA256,'CUSTOMER_UI_PHYSICAL_SOURCE_DRIFT:'+path);return acceptedCxHistoricalInput(path,bytes);}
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
