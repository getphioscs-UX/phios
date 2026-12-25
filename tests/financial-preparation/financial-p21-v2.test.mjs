import fs from 'node:fs';
import test from 'node:test';
import assert from 'node:assert/strict';
import {sample,contract,reviewAssets} from '../../scripts/financial-merged-p21-review.mjs';
import {assertApprovedMethodAsset,methodOverlay,verifyMergedSource} from '../../functions/financial/holistic-planning-product/publication-fixed-asset-reuse.js';
import {renderMergedReport} from '../../functions/financial/holistic-planning-product/publication-merged-renderer.js';

const {p,e}=sample('complete'), assets=reviewAssets(p,e);
const mapPath=contract.assetAdmission.methodEmptySlot.mappingPath,art=contract.pages[20].asset;
const map=assertApprovedMethodAsset(contract,assets);
test('P21 requires the exact V2 artwork and original measured R2 bytes',()=>{
 for(const change of [
  {[art]:undefined},{[art]:assets[contract.pages[0].asset]},
  {[art]:assets[art].slice(0,-4)+'AAAA'},{[mapPath]:undefined},
  {[mapPath]:Buffer.concat([assets[mapPath],Buffer.from(' ')])}
 ])assert.throws(()=>renderMergedReport(p,e,contract,{...assets,...change}),/P21_(ARTWORK|MAPPING)/);
 const old=fs.readFileSync(contract.assetAdmission.methodEmptySlot.supersedes.path);
 assert.throws(()=>assertApprovedMethodAsset(contract,{...assets,[art]:'data:image/webp;base64,'+old.toString('base64')}),/ARTWORK_DIGEST/);
 for(const rect of [map.slots[1].rectPercent,{x:-1},{y:101},{width:0}]){
 const bad=structuredClone(map);bad.slots[0].rectPercent=rect;
 assert.throws(()=>assertApprovedMethodAsset(contract,{...assets,[mapPath]:Buffer.from(JSON.stringify(bad))}),/MAPPING_DIGEST/);
 }
 for(const mutate of [c=>delete c.assetAdmission,c=>c.pages[20].asset=c.pages[0].asset,c=>c.assetAdmission.methodEmptySlot.mappingSha256='0']){
  const invalid=structuredClone(contract);mutate(invalid);
  assert.throws(()=>assertApprovedMethodAsset(invalid,assets),/P21_APPROVED/);
 }
});
test('P21 rejects tampered saved version, owner, model, language, consent and subject set',()=>{
 for(const mutate of [
  a=>a.source.version++,a=>a.source.ownerRef='another',a=>a.source.subjectRef='another',
  a=>a.asOfDate='',a=>a.currency='',a=>a.priorities=['<script>'],
  (_,b)=>b.result.models.pop(),(_,b)=>b.commercial.artifactLanguage='en',
  (_,b)=>b.sourceSnapshot.context.currentConsent=false,
  (_,b)=>b.sourceSnapshot.context.admittedSubjects.push('SELF'),
  (_,b)=>b.sourceSnapshot.input.subjects.push('FOREIGN')
 ]){
  const a=structuredClone(p),b=structuredClone(e);mutate(a,b);
  assert.throws(()=>verifyMergedSource(a,b,assets.reviewAuthority),/P21_|MERGED_/);
 }
});
test('P21 rejects absent, expired, reversed, stale and withdrawn QA authority',()=>{
 const row=assets.reviewAuthority.read();
 for(const patch of [{owner_ref:'other'},{expiresAt:Date.now()-1},{reversed:1},{saved_version:'wrong'},
  {report_artifact_id:'wrong'},{environment:'PRODUCTION'},{state:'REPORT_RESERVED'},{nature:'FINAL'},{product_id:'other'}])
  assert.throws(()=>verifyMergedSource(p,e,{read:()=>({...row,...patch})}),/CURRENT_REVIEW/);
 assert.throws(()=>verifyMergedSource(p,e),/CURRENT_REVIEW/);
 const grant=reviewAssets(p,e);grant.reviewAuthority.revoke();
 assert.throws(()=>renderMergedReport(p,e,contract,reviewAssets(p,e)),/CURRENT_REVIEW/);
 assert.throws(()=>renderMergedReport(p,e,contract,grant),/CURRENT_REVIEW/);
});
test('P21 follows physical order, never invents missing actions or accepts free text',()=>{
 for(let count=0;count<=3;count++){
  const priorities=['confirm-reserves','review-goals','set-review'].slice(0,count);
  const h=methodOverlay(map,{...p,priorities},e,['cover','insert','P21']);
  assert.equal(h.match(/class="method-slot"/g).length,8);
  assert.equal((h.match(/"><\/div>/g)||[]).length,3-count);
  assert.ok(h.endsWith('<span>3</span></div>'));
 }
 for(const ids of [[],['P21','P21']])assert.throws(()=>methodOverlay(map,p,e,ids),/FOLIO/);
 assert.throws(()=>methodOverlay(map,{...p,priorities:['<script>']},e,['P21']),/UNKNOWN_PRIORITY/);
});
