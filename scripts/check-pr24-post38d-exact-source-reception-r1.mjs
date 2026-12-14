import fs from 'node:fs';import assert from 'node:assert/strict';import {execFileSync} from 'node:child_process';import {createHash} from 'node:crypto';import {readPost38dSourceRecords,post38dSourcePredecessor,post38dCurrentInputPredecessor,validatePost38dSourceCurrent} from './lib/pr24-post38d-exact-source-reception-r1.mjs';
const sha=b=>createHash('sha256').update(b).digest('hex'),records=readPost38dSourceRecords(),rows=validatePost38dSourceCurrent();let inverse=0,refusals=0;
for(const row of rows){const current=fs.readFileSync(row.path);if(row.beforeSHA256!==null){const original=execFileSync('git',['show','38d79b5bd509487c6179731b2d76537cdb7c8073:'+row.path],{maxBuffer:20e6});assert.equal(sha(post38dSourcePredecessor(row.path,current)),sha(original));inverse++;}assert.throws(()=>post38dSourcePredecessor(row.path,Buffer.concat([current,Buffer.from('\nUNKNOWN_POST38D_DELTA')])));refusals++;assert.throws(()=>validatePost38dSourceCurrent({readCurrent:p=>p===row.path?Buffer.from('changed'):fs.readFileSync(p)}));refusals++;}
for(const pin of ['PR24-POST38D-EXACT-SOURCE-RECEPTION-R9.json','PR24-POST38D-EXACT-CHECKER-RECEPTION-R4.json'])assert.throws(()=>readPost38dSourceRecords(p=>p.endsWith(pin)?Buffer.from('{}'):fs.readFileSync(p)));
console.log(JSON.stringify({status:'POST38D_EXACT_SOURCE_AND_CHECKER_RECEPTION_PASS',currentRows:rows.length,inverse,refusals,recordRefusals:2,providerCalls:0,releaseAuthorityInherited:false}));

const inputRow=rows.find(r=>r.path==='functions/_middleware.js'),arbitrary=Buffer.from('UNTRUSTED_INTERMEDIATE_NOT_ADMITTED');assert.equal(post38dCurrentInputPredecessor(inputRow.path,arbitrary),arbitrary);for(const physical of [Buffer.from('UNKNOWN_PHYSICAL'),Buffer.from(inputRow.beforeBytesBase64,'base64')])assert.throws(()=>post38dCurrentInputPredecessor(inputRow.path,arbitrary,{readPhysical:()=>physical}));console.log(JSON.stringify({physicalSourceSplitChecks:3,intermediateAuthorityGranted:false}));

await import('./check-c5-pr24-current-source-successor-r1.mjs');

await import('./check-pr26-customer-ui-exact-source-reception-r1.mjs');

await import('./check-c5-formal-delivery-exact-source-reception-r1.mjs');

// New Account return route is an exact registered current successor, not a waiver.
const accountReturnPath="assets/customer-ui/js/surfaces/account-hub-r5.js",accountReturnBytes=fs.readFileSync(accountReturnPath);assert(post38dCurrentInputPredecessor(accountReturnPath,accountReturnBytes) instanceof Buffer);for(const physical of [Buffer.from("UNKNOWN_ACCOUNT_RETURN_DELTA"),Buffer.concat([accountReturnBytes,Buffer.from("UNREVIEWED")])])assert.throws(()=>post38dCurrentInputPredecessor(accountReturnPath,accountReturnBytes,{readPhysical:()=>physical}));assert.equal(post38dCurrentInputPredecessor(accountReturnPath,arbitrary),arbitrary);console.log(JSON.stringify({accountReturnSuccessorChecks:4,physicalDriftRejected:true,intermediateAuthorityGranted:false}));
