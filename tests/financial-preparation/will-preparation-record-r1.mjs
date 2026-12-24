import assert from 'node:assert/strict';import {localAccount} from './local-account.mjs';
import {draftApi} from '../../functions/account/financial-will-draft-store.js';import {willInformationDelivery} from '../../functions/account/will-information-delivery.js';
const a=localAccount();const payload={dataDate:'2026-12-16',jurisdiction:'MY',currency:'MYR',sections:{identity:{status:'KNOWN',items:[{personId:'P1',label:'Synthetic Owner'}]},family:{status:'KNOWN',items:[{personId:'P2',label:'Synthetic First'},{personId:'P3',label:'Synthetic Second'}]},executors:{status:'KNOWN',items:[{personId:'P2',role:'PRIMARY'},{personId:'P3',role:'SUBSTITUTE'}]},beneficiaries:{status:'KNOWN',items:[{personId:'P2'},{personId:'P3'}]},gifts:{status:'KNOWN',items:[{category:'RESIDUE_SHARE',beneficiaryPersonId:'P2',percentage:60},{category:'RESIDUE_SHARE',beneficiaryPersonId:'P3',percentage:40}]}}};
async function save(p){const response=await draftApi(a.context({action:'save',draftType:'WILL',purpose:'WILL_ASSEMBLY',saveConsent:true,retentionConsent:true,expiresAt:new Date(Date.now()+86400000).toISOString(),payload:p}));assert.equal(response.status,200);return response.json();}
const download=(s,mode='SIMPLE_PREPARATION_RECORD',owner='synthetic-owner')=>willInformationDelivery(a.context({draftId:s.draftId,expectedVersion:s.version,reviewConsent:true,...(mode?{preparationMode:mode}:{})},{owner,url:'/api/account-will-information-report'}));
try{
 const saved=await save(payload),response=await download(saved);assert.equal(response.status,200);const html=await response.text();assert(html.includes('60%')&&html.includes('40%'));assert(html.includes('lang="zh-Hans"')&&html.includes('lang="en"'));assert(html.includes('NOT AN EXECUTED WILL'));assert(!html.includes('Membership'));
 assert(html.includes('Reference Will draft / 参考遗嘱草稿')&&html.includes('Synthetic First · 60%')&&html.includes('Synthetic Second · 40%'));
 assert(html.includes('Substitute / 替补人选 · Synthetic Second')&&html.includes('No jurisdiction-specific legal review'));
 assert.equal(response.headers.get('cache-control'),'private, no-store');
 assert(!(await (await download(saved,null)).text()).includes('Reference Will draft'));
 assert.equal((await download({...saved,version:99})).status,409);
 const orphan=structuredClone(payload);orphan.sections.beneficiaries.items.pop();
 assert.equal((await download(await save(orphan))).status,422);
 const wrong=structuredClone(payload);wrong.sections.gifts.items[1].percentage=30;const ws=await save(wrong);assert.equal((await download(ws)).status,422);assert.equal((await download(ws,null)).status,200,'incomplete information record is still free and is not a simple preparation draft');
 const unnamed=structuredClone(payload);unnamed.sections.family.items[0].label='';assert.equal((await download(await save(unnamed))).status,422);
 const precision=structuredClone(payload);precision.sections.gifts.items[0].percentage=33.33;precision.sections.gifts.items[1].percentage=66.67;assert.equal((await download(await save(precision))).status,200);
 const complex=structuredClone(payload);complex.sections.trusts={status:'PARTIAL',items:[{label:'Special arrangement to review'}]};const cs=await save(complex);assert.equal((await download(cs)).status,422);assert.equal((await download(cs,null)).status,200);
 assert.equal((await download(saved,'SIMPLE_PREPARATION_RECORD','synthetic-other')).status,404);
 const original=await download(saved);assert.equal(original.status,200,'independent immutable saved version remains accessible');
 console.log('PASS original encrypted Will draft → real bilingual private HTML: 60/40 and 33.33/66.67; invalid total/empty name/complex arrangement refused as simple preparation; information record remains free; cross-account denied; no Member/Stripe/Provider required. Local synthetic account only, not legal or Production acceptance.');
}finally{a.sql.close();}
