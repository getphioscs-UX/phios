// Run with the repository JSON preload. Browser evidence belongs in the local handover.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import {worldPublicAuditPredecessor} from './lib/world-public-exact-audit-input-r1.mjs';
import {guides,palaces} from '../assets/customer-ui/js/surfaces/method-guides-r8.js';
import {layouts,products,marks,icons,images} from '../assets/customer-ui/js/surfaces/approved-layouts.js';
const shell='assets/customer-ui/js/shell.js';
const current=readFileSync(shell),prior=execFileSync('git',['show','7d3f65f529a0fb8ce4b8789ff7053bd3dc6f48f9:'+shell]);
assert(current.subarray(0,prior.length).equals(prior));
const historical=worldPublicAuditPredecessor(shell,current);
assert(historical.equals(worldPublicAuditPredecessor(shell,prior)));
for(const bad of [prior,Buffer.concat([current,Buffer.from(' ')]),current.subarray(1)]){
 assert.throws(()=>worldPublicAuditPredecessor(shell,current,{readPhysical:()=>bad}),/R8_SHELL_PHYSICAL_SOURCE_DRIFT/);
}
const unknown=Buffer.from('UNKNOWN');assert.deepEqual(worldPublicAuditPredecessor(shell,unknown),unknown);
assert.equal(Object.keys(guides).length,20);
for(const prefix of ['ast','bz','zw','hd','num'])assert.equal(Object.values(guides).filter(g=>g.prefix===prefix).length,4);
for(const [i,locale] of ['zh-Hans','en'].entries()){
 const z=palaces[locale];assert.equal(z.palaces.length,12);assert.equal(z.hints.length,12);
 let count=0;
 for(const [id,g] of Object.entries(guides)){
  assert(marks[g.icon]);assert.equal(g.meta.length,2);
  const [title,lead,topics]=g.meta[i];assert(title&&lead,id);assert.equal(topics.length,g.icons.length);
  for(const [j,[label,body]] of topics.entries()){assert(label&&body&&marks[g.icons[j]],id);count++}
 }
 assert.equal(count,86);assert.equal(guides['zw-origin'].meta[i][2].length,5);
 const table=guides['bz-read'].meta[i][2].map(t=>t[1]).join('').match(/<table[\s\S]*?<\/table>/)[0];
 assert.equal((table.match(/<tr/g)||[]).length,4);
 for(const line of table.match(/<tr[\s\S]*?<\/tr>/g))assert.equal((line.match(/<t[hd]\b/g)||[]).length,5);
 if(!i){assert(!/Layer|Hidden stems/i.test(table));assert(table.includes('日主'))}
}
for(const k of ['astrology','bazi','ziwei','human-design','numeric']){
 assert(images[k]&&products[k]&&icons[k]);assert(!products[k].endsWith('.svg'));
 for(const l of ['zh','en'])assert(layouts['0'+l][k].top.includes('hero-image'));
}
assert(products.numeric.endsWith('/COM-REPORT-NUMEROLOGY-FULL.webp'));
assert.match(layouts['2en'].hero,/Understand your reality/);
assert.notEqual(layouts['2en'].categories,layouts['2zh'].categories);
assert(!/data:image|qa\.phios|<script|\sonclick=|javascript:/i.test(JSON.stringify([layouts,guides,marks])));
console.log('PASS R8 · 20 guides, 86 topics per locale, 12 palaces, 5 products, shell predecessor and 3 physical rejections');
