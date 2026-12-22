import {reviewAssets} from '../../scripts/financial-merged-p21-review.mjs';
import {r32Fixture} from '../../scripts/financial-r3-2-fixtures.mjs';import {freezeR32Preview} from '../../scripts/financial-r3-2-local-preview.mjs';
import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';import {createHash} from 'node:crypto';import {renderMergedReport,buildMergedAppendices} from '../../functions/financial/holistic-planning-product/publication-merged-renderer.js';import {coreDiagram,coreSupplement,money} from '../../functions/financial/holistic-planning-product/publication-merged-diagrams.js';import {financialR31Appendices} from '../../functions/financial/holistic-planning-product/publication-r3-1-appendices.js';
const read=p=>JSON.parse(fs.readFileSync(p));const c=read('content/financial/reports/publication-bilingual-merged-22.json');const p=read('tools/review/financial-publication-r3-1/complete-en.projection.json'),env=read('tools/review/financial-publication-r3-2/complete.snapshot.json');const assets=reviewAssets(p,env);const split=h=>[...h.matchAll(/<section class="sheet[^\"]*"[\s\S]*?<\/section>/g)].map(m=>m[0]);
test('merged exact 22 core identities and approved fixed first five, no alternating language pages',()=>{const r=renderMergedReport(p,env,c,assets,{appendices:false});assert.equal(r.totalPages,22);assert.equal((r.html.match(/data-language="BILINGUAL"/g)||[]).length,22);assert.deepEqual(c.pages.slice(0,5).map(s=>s.title.en),['Cover','Report Intro','Data Basis','PHIOS Financial Lens','How to Read']);assert.equal(c.pages[20].title.en,'Method & Boundaries');assert.equal(c.pages[21].title.en,'Special Appendices');});
test('merged all eight R2 assets are exact pinned bytes; old cover/body unchanged',()=>{assert.equal(c.assets.length,8);for(const a of c.assets)assert.equal(createHash('sha256').update(fs.readFileSync(a.path)).digest('hex'),a.sha256);for(const name of ['RPT-FINANCIAL-P01-COVER-v1.webp','VIS-REPORT-FINANCIAL-BODY.webp'])assert(fs.readFileSync('assets/reports/financial/merged/'+name).equals(fs.readFileSync('assets/reports/financial/r3/'+name)));});
test('merged dynamic core has a single common diagram with both language labels',()=>{const r=renderMergedReport(p,env,c,assets,{appendices:false});for(const n of [6,7,10,13,17,18,19]){const html=split(r.html)[n-1];assert.equal((html.match(/<svg /g)||[]).length,1);assert(html.includes(c.pages[n-1].title.en.replaceAll('&','&amp;')));assert(html.includes(c.pages[n-1].title['zh-Hans']));}assert.equal(new Set([6,7,10,13,17,18,19].map(n=>coreDiagram(p,n).match(/data-diagram="([^"]+)/)[1])).size,7);});
test('merged Method V2 fixes artwork and outside-slot content across authorized states',()=>{
 const normalize=page=>page.replace(/<span>[^<]*<\/span>/g,'');
 const pages=['complete','shortfall','missing'].map(stem=>{
  const p=read('tools/review/financial-publication-r3-1/'+stem+'-en.projection.json');
  const e=read('tools/review/financial-publication-r3-2/'+stem+'.snapshot.json');
  const page=split(renderMergedReport(p,e,c,reviewAssets(p,e)).html)[20];
  assert(page.includes(assets[c.pages[20].asset]));
  assert.equal(page.match(/data-slot=/g).length,8);
  assert(!page.includes('<svg')&&!page.includes(p.source.contentDigest));
  assert(page.includes('<span>'+p.asOfDate+'</span>'));
  assert(!normalize(page).includes(p.asOfDate));
  return page;
 });
 assert.equal(new Set(pages.map(normalize)).size,1);
 assert.equal(new Set(pages).size,3);
});
test('merged appendix catalog exact approved twelve, accurate ranges and no-annex state',()=>{const r=renderMergedReport(p,env,c,assets);assert.equal(r.catalog.length,12);// P22 has twelve status fields. Only included appendices carry a check mark.
 const checkCatalog=report=>{
  const sheet=split(report.html)[21];
  assert.equal((sheet.match(/class="catalog-status"/g)||[]).length,12);
  assert.equal((sheet.match(/class="catalog-tick"/g)||[]).length,report.catalog.filter(x=>x.included).length);
  for(const item of report.catalog){
   assert(sheet.includes('data-category="'+item.id+'" data-status="'+item.status+'"'));
   const pages=report.appendixManifest.filter(row=>row.category===item.id).map(row=>row.page);
   assert.equal(item.included,pages.length>0);
   assert.equal(item.start,pages[0]??null);assert.equal(item.end,pages.at(-1)??null);
   if(item.included)assert(sheet.includes('href="#page-'+item.start+'"'));
  }
 };
 checkCatalog(r);assert.equal(c.appendixCatalog[1].title.en,'Rental Property Cash Flow');assert.equal(c.appendixCatalog[11].title.en,'Goals & Scenario Analysis');assert.equal(r.catalog.filter(x=>x.included).reduce((sum,x)=>sum+x.end-x.start+1,0)+r.provenancePages.length,r.appendixPages);for(const x of r.catalog.filter(x=>x.included)){assert(x.start>=23);assert(x.end<=r.totalPages);}const core=renderMergedReport(p,env,c,assets,{appendices:false});checkCatalog(core);assert(core.catalog.every(x=>!x.included&&x.start===null&&x.status==='NOT_SELECTED'));});
test('merged meaningful R32 deep dives retained; sparse facts consolidated into source evidence',()=>{const a=buildMergedAppendices(p,env);assert.equal(a.filter(a=>a.kind==='MODEL').length,5);assert(a.filter(a=>a.kind==='MODEL').every(a=>a.category.startsWith('A')));const m=read('tools/review/financial-publication-r3-2/missing.snapshot.json');assert.equal(buildMergedAppendices(p,m).filter(a=>a.kind==='MODEL').length,0);});
test('merged preserves all selected legacy annex outputs and owner identity',()=>{const a=read('tools/review/financial-publication-r3-1/appendices-en.projection.json');const original=financialR31Appendices(a);const adapted=buildMergedAppendices(a,env).filter(a=>a.kind==='LEGACY');assert.equal(adapted.length,original.length);assert.deepEqual(adapted.map(a=>a.data.id).sort(),original.map(a=>a.id).sort());assert(adapted.some(a=>a.category==='A02'));const f=r32Fixture(a,'complete'),same=freezeR32Preview(a,f.context,f.input);const html=renderMergedReport(a,same,c,reviewAssets(a,same)).html;assert(!html.includes('LEGACY_ROW_PARITY'));});
test('merged unknown and range are not replaced by zero or midpoint',()=>{assert.equal(money(p,{kind:'UNKNOWN',value:null}),'待补 / Needed');assert(money(p,{kind:'RANGE',min:20,max:40}).includes('20–40'));const q=structuredClone(p);q.metrics.expenses={kind:'RANGE',value:{min:5000,max:7000}};q.metrics.surplus={kind:'RANGE',value:{min:2000,max:4000}};const h=coreDiagram(q,8);assert(h.includes('−')||h.includes('-7,000'));assert(!h.includes('3,000 MYR'));});
test('merged no expense scenario is relabelled as an income-shock projection',()=>{const q=read('tools/review/financial-publication-r3-1/scenario-en.projection.json');assert(q.savedScenarios.length);assert(coreDiagram(q,16).includes('Not calculated'));assert(coreSupplement(q,16).includes('Not provided; no trend or stress result'));});
test('merged rendering is read-only and retains source/calculation/scenario digests',()=>{const before=JSON.stringify({p,env});renderMergedReport(p,env,c,assets);assert.equal(JSON.stringify({p,env}),before);assert.equal(env.baseSourceDigest,p.source.contentDigest);});
test('merged declared rates retain dimensionless units and no language-split exception',()=>{const r=renderMergedReport(p,env,c,assets);assert.deepEqual(r.languageSplitExceptions,[]);assert(!r.html.includes('0.03 MYR'));assert.equal(c.commercial.priceMYR,69);assert.equal(c.commercial.includedQuestions,4);assert.equal(c.commercial.providerWholeOrderCapUSD,5);assert.equal(c.commercial.providerCalls,0);});
