import {execFileSync} from 'node:child_process';
import {contract,sample,reviewAssets} from './financial-merged-p21-review.mjs';
const {p,e}=sample('complete'),qa=reviewAssets(p,e),row=qa.reviewAuthority.read();
const issued={synthetic:true,generatedAt:row.issued_at,publicReportNumber:row.public_report_number};
function frozen(path,encoding){
 if(fs.existsSync(path))return fs.readFileSync(path,encoding);
 const bytes=execFileSync('git',['show','HEAD:'+path],{maxBuffer:160*1024*1024});
 return encoding?bytes.toString(encoding):bytes;
}
import fs from 'node:fs';import crypto from 'node:crypto';import assert from 'node:assert/strict';
import {coverFields,assertApprovedMethodAsset,FIXED_ASSET_POLICY} from '../functions/financial/holistic-planning-product/publication-fixed-asset-reuse.js';
import {renderMergedReport} from '../functions/financial/holistic-planning-product/publication-merged-renderer.js';
const root='tools/review/financial-publication-merged',out='.tmp/p21-v2/asset-reuse-r4',hash=b=>crypto.createHash('sha256').update(b).digest('hex');fs.mkdirSync(out,{recursive:true});const assets=JSON.parse(frozen(root+'/approved-assets.json','utf8').replace(/^\uFEFF/,''));let tests=[];function test(name,fn){fn();tests.push({name,status:'PASS'});}
test('All 8 pinned assets match frozen SHA256',()=>assets.forEach(a=>assert.equal(hash(fs.readFileSync(a.path)),a.sha256)));
test('P03 frozen approved object retained',()=>assert.equal(assets[2].sha256,'a80fa75654d79b592f314da99f1bb8d921ad5a2b7bab6a0ab94096a5464b09ab'));
test('P21 fail closed without approved empty-slot source',()=>assert.throws(assertApprovedMethodAsset,/P21_APPROVED_EMPTY_SLOT_SOURCE_REQUIRED/));
test('Actual report entry fails closed before rendering even synthetic inputs',()=>assert.throws(()=>renderMergedReport(),/P21_APPROVED_EMPTY_SLOT_SOURCE_REQUIRED/));
test('Cover exact saved values and escaped customer text',()=>{const h=coverFields({name:'TEST_ONLY<&',...issued,extra:'FORBIDDEN'});assert(h.includes('TEST_ONLY&lt;&amp;'));assert(h.includes(issued.generatedAt.slice(0,10)));assert(h.includes(issued.publicReportNumber));assert(!h.includes('FORBIDDEN'));});
test('Missing cover fields rejected, no invented zero',()=>assert.throws(()=>coverFields({name:'TEST_ONLY',reportDate:'2026-10-23'}),/COVER_REQUIRED/));
test('New P21 has exactly eight measured slots',()=>assert.equal(assertApprovedMethodAsset(contract,qa).slots.length,8));
const current=renderMergedReport(p,e,contract,qa);
test('Issued synthetic review only',()=>assert.equal((current.html.match(/class="method-slot"/g)||[]).length,8));
const renderer=fs.readFileSync('functions/financial/holistic-planning-product/publication-merged-renderer.js','utf8');
test('No native R4 import and no P21 mask output',()=>{assert(!/import.*publication-fixed-r4/.test(renderer));assert(!renderer.includes('return sheet(s,`<div class="method-neutral">'));assert(!renderer.includes('approved empty-slot artwork pending; no client judgment here.'));});
const state=JSON.parse(frozen(root+'/build-state.json','utf8'));const complete=state.outputs.find(o=>o.stem==='complete');const old=frozen(root+'/complete-merged.html','utf8');let p22=old.match(/<section\b[^>]*\bid="page-22"[\s\S]*?<\/section>/)?.[0];assert(p22);const catalog=complete.catalog;
test('P22 actual generated catalog has 12 entries and matching states/ranges',()=>{assert.equal(catalog.length,12);for(const c of catalog){assert(p22.includes(`data-category="${c.id}" data-status="${c.status}"`));if(c.included){assert(p22.includes(`href="#page-${c.start}"`));assert(complete.appendixManifest.some(p=>p.category===c.id&&p.page===c.start));assert(complete.appendixManifest.some(p=>p.category===c.id&&p.page===c.end));}}});
const img=i=>'data:image/webp;base64,'+fs.readFileSync(assets[i].path).toString('base64');
// Extract only the existing runtime P22 overlays; its original source is explicitly pinned below.
p22=p22.replace(/<img\b[^>]*>/,'<img class="art" alt="Approved P22" src="'+img(6)+'">');
const pages=[0,1,2,3,4].map((i)=>`<section class="sheet" data-source-sha256="${assets[i].sha256}"><img class="art" alt="Approved P${i+1}" src="${img(i)}">${i===0?coverFields({name:'TEST_ONLY',...issued}):''}</section>`).join('');
const css=old.match(/<style>([\s\S]*?)<\/style>/)[1];fs.writeFileSync(out+'/asset-preview.html',`<!doctype html><meta charset="utf-8"><title>R4 exact asset reuse verification</title><style>${css} .review-notice{max-width:794px;margin:auto;padding:20px;background:white}</style><div class="review-notice">合成字段核验 / Synthetic overlay verification only. P01–P05、P22 原图；P21 另见双语审阅件。P22 沿用已保存 complete 候选的实际目录；附录页码指向历史报告，不是此核验册页码。</div>${pages}<div class="review-notice"><a href="../complete.html#page-21">P21 V2</a></div>${p22}`);
test('P02–P05 proof has one exact original image and no overlays',()=>{const html=fs.readFileSync(out+'/asset-preview.html','utf8');for(let i=1;i<5;i++){assert(html.includes(`data-source-sha256="${assets[i].sha256}"><img class="art" alt="Approved P${i+1}" src="${img(i)}"></section>`));}});
const protectedBefore=JSON.parse(frozen(root+'/asset-reuse-r4/protected-before.json','utf8'));test('All historical PDFs byte unchanged',()=>Object.entries(protectedBefore).forEach(([p,h])=>assert.equal(hash(frozen(p)),h)));
test('Obsolete native review controls disabled in existing Master',()=>{const h=frozen(root+'/MASTER-HUMAN-REVIEW.html','utf8');assert(h.includes('id="asset-reuse-r4"'));assert(/id="r4-export"[^>]*disabled/.test(h));});
fs.writeFileSync(out+'/RESULTS.json',JSON.stringify({policy:FIXED_ASSET_POLICY,providerCalls:0,providerUSD:0,productionPass:false,tests,blocked:['Customer PDF generation blocked; no replacement report emitted'],visualApproval:'NOT_CLAIMED',historicalPDFsChecked:Object.keys(protectedBefore).length,sourceCatalog:catalog,changes:['Exact-asset policy and cover field allowlist added','P21 mask removed from report output and conditional synthetic review only','P02–P05 added fixed folio overlays removed','Existing Master foregrounds asset reuse; native review controls disabled'],untouched:['financial calculation engine','dynamic body diagrams','appendix builder and P22 generation','R2 objects','old PDFs and receipts']},null,2));console.log(JSON.stringify({passed:tests.length,failed:0,historicalPDFs:Object.keys(protectedBefore).length,providerCalls:0,p21:'QA_ONLY'}));
