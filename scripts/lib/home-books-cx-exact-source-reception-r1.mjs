// Audit-only exact predecessor view. No product imports or runtime authority.
import {parseHTML} from 'linkedom';import fs from 'node:fs';import assert from 'node:assert/strict';import {createHash} from 'node:crypto';
const hash=b=>createHash('sha256').update(b).digest('hex');
const raw=fs.readFileSync('content/production-closure/live-customer-commercial-convergence/final-unified-production-r1/HOME-BOOKS-CX-EXACT-SOURCE-RECEPTION-R1.json');assert.equal(hash(raw),'536bad97e8153b0c2ddc86d02ab2ed2f758bf8aba4bb03afec16a8dcf151f696','ACCEPTED_CX_RECORD_DRIFT');
const record=JSON.parse(raw);assert.equal(record.authorityGranted,false);assert.equal(record.baselineCommit,'cef8d76971349229558ee280bc9aec7b9f31dc30');
for(const row of record.rows)assert.equal(hash(fs.readFileSync(row.path)),row.afterSHA256,'ACCEPTED_CX_SOURCE_DRIFT:'+row.path);
for(const row of record.knowledgePins)assert.equal(hash(fs.readFileSync(row.path)),row.sha256,'ACCEPTED_CX_KNOWLEDGE_BODY_DRIFT:'+row.path);
export function acceptedCxHistoricalInput(path,bytes){const row=record.rows.find(r=>r.path===path);return row?.beforeBase64&&hash(bytes)===row.afterSHA256?Buffer.from(row.beforeBase64,'base64'):bytes;}
export function validateAcceptedCustomerCx(){
 const doc=parseHTML(fs.readFileSync('index.html','utf8')).document;
 assert.equal(doc.querySelectorAll('main h1').length,1);assert.equal(doc.querySelectorAll('#methodGrid a').length,8);assert(doc.querySelector('main.cx-home-r2 #six-perspectives'));for(const id of ['subjects','tools','bookGrid','academyGrid','question'])assert(doc.getElementById(id));
 const sample=JSON.parse(fs.readFileSync('content/web-production/registries/book-public-samples-v1.json'));const editions=sample.books.flatMap(b=>Object.values(b.editions||{}));assert.equal(editions.length,14);assert.equal(editions.reduce((n,e)=>n+e.pages.length,0),460);assert(editions.every(e=>!e.eISBN));
 for(const [v,topics,articles] of [[5,11,42],[6,7,28]]){const manifest=JSON.parse(fs.readFileSync(`content/knowledge/public/successors/book${v}-publication-v1/visual-article-release.json`));assert.equal(manifest.parts.length,topics);for(const locale of ['en','zh-Hans'])assert.equal(manifest.records.filter(r=>r.locale===locale).length,articles);}
 return {sourceFiles:record.rows.length,unchangedKnowledgeBodies:record.knowledgePins.length,authorityGranted:false};}
