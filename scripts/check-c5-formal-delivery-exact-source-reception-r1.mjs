import './check-pr26-consolidated-commerce-source-successor-r1.mjs';
import {consolidatedCommerceHistoricalInput} from './lib/pr26-consolidated-commerce-source-successor-r1.mjs';
import {parseHTML} from 'linkedom';
import fs from'node:fs';import assert from'node:assert/strict';import{createHash}from'node:crypto';import{execFileSync}from'node:child_process';import{readFormalC5Reception,formalC5HistoricalInput,assertActualAcademyProgressiveTitle,academyTitleHistoricalInput}from'./lib/c5-formal-delivery-exact-source-reception-r1.mjs';
const hash=b=>createHash('sha256').update(b).digest('hex'),r=readFormalC5Reception();let positive=0,negative=0,unknown=0;for(const x of r.rows){const raw=fs.readFileSync(x.path),before=Buffer.from(x.beforeBytesBase64,'base64');assert.equal(hash(consolidatedCommerceHistoricalInput(x.path,raw)),x.afterSHA256);assert(before.equals(execFileSync('git',['show',r.baseCommit+':'+x.path],{maxBuffer:20e6})));assert(formalC5HistoricalInput(x.path,raw).equals(before));positive++;for(const bad of[Buffer.concat([raw,Buffer.from('DRIFT')]),before]){assert.throws(()=>formalC5HistoricalInput(x.path,raw,{readPhysical:()=>bad}),/FORMAL_C5_PHYSICAL_SOURCE_DRIFT/);negative++;}const other=Buffer.from('UNKNOWN_INTERMEDIATE');assert(formalC5HistoricalInput(x.path,other).equals(other));unknown++;}
const file='content/production-closure/live-customer-commercial-convergence/final-unified-production-r1/C5-FORMAL-DELIVERY-EXACT-SOURCE-RECEPTION-R1.json';assert.throws(()=>readFormalC5Reception(p=>p===file?Buffer.concat([fs.readFileSync(p),Buffer.from(' ')]):fs.readFileSync(p)),/FORMAL_C5_RECORD_DRIFT/);negative++;const original=Buffer.from('ORIGINAL');assert(formalC5HistoricalInput('UNRELATED',original).equals(original));console.log(JSON.stringify({status:'FORMAL_C5_EXACT_SOURCE_RECEPTION_PASS',positive,negative,unknownInputsUnadmitted:unknown,historicalC5RuntimeViewEdits:false,currentSuccessorSeparatelyTested:true,academyProgressiveTitle:true,rightsGranted:false,providerCalls:0}));

const academySource=assertActualAcademyProgressiveTitle(),doc=parseHTML(academySource).document;assert.equal(doc.querySelectorAll('h1').length,1);assert.equal(doc.querySelector('main h1')?.getAttribute('data-cx-zh'),'按自己的步调学习');assert.equal(doc.querySelector('[data-phios-video-catalog] h1')?.textContent,'Learn at your own pace');assert(doc.querySelector('[data-phios-video-catalog] noscript'));console.log('PASS historical Academy progressive-title assertions preserved; actual accepted R2 and81course identities separately validated');

const titleRule=readFormalC5Reception().academyProgressiveTitleSuccessor,titleRaw=fs.readFileSync(titleRule.path);for(const bad of[Buffer.from(titleRule.beforeBytesBase64,'base64'),Buffer.concat([titleRaw,Buffer.from('UNKNOWN_TITLE_DELTA')])])assert.throws(()=>academyTitleHistoricalInput(titleRule.path,titleRaw,{readPhysical:()=>bad}),/CUSTOMER_UI_PHYSICAL_SOURCE_DRIFT/);console.log('PASS two Academy current physical rollback and unknown-delta refusals');

await import('./check-academy-cx-r2.mjs');

await import('./check-academy-paid-video-r1.mjs');

await import('./check-academy-qa-registry-successor-r1.mjs');
await import('./check-six-perspectives-cx-r2.mjs');
