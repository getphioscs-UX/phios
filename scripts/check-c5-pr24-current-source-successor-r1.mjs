import fs from 'node:fs';import assert from 'node:assert/strict';import {createHash} from 'node:crypto';
import {readC5CurrentSourceReception,c5HistoricalInput,c5VerifiedPhysicalPredecessor,assertC5CurrentPhysical} from './lib/c5-pr24-current-source-successor-r1.mjs';
import {post38dSourcePredecessor} from './lib/pr24-post38d-exact-source-reception-r1.mjs';
const hash=b=>createHash('sha256').update(b).digest('hex'),record=readC5CurrentSourceReception();let positive=0,negative=0;
for(const row of record.rows){const current=fs.readFileSync(row.path),before=Buffer.from(row.beforeBytesBase64,'base64');assert.equal(hash(c5VerifiedPhysicalPredecessor(row.path,current)),row.beforeSHA256);assert.equal(hash(c5HistoricalInput(row.path,current)),row.beforeSHA256);assert.equal(c5HistoricalInput(row.path,before),before);positive++;
 for(const physical of[before,Buffer.concat([current,Buffer.from('UNREGISTERED_DELTA')])]){assert.throws(()=>c5VerifiedPhysicalPredecessor(row.path,physical),/C5_CURRENT_PHYSICAL_SOURCE_DRIFT/);negative++;}
 const intermediate=Buffer.from('UNTRUSTED_INTERMEDIATE');assert.equal(c5HistoricalInput(row.path,intermediate),intermediate);assert.throws(()=>post38dSourcePredecessor(row.path,intermediate));negative++;
}
assert.throws(()=>readC5CurrentSourceReception(p=>p.endsWith('C5-PR24-CURRENT-EXACT-SOURCE-SUCCESSOR-R1.json')?Buffer.from('{}'):fs.readFileSync(p)),/C5_CURRENT_RECEPTION_RECORD_DRIFT/);negative++;
assert.throws(()=>readC5CurrentSourceReception(p=>p===record.rows[0].originalRecord?Buffer.from('{}'):fs.readFileSync(p)),/C5_CURRENT_ORIGINAL_RECORD_DRIFT/);negative++;
const unrelated='UNREGISTERED_NONFILE_TEST_PATH',value=Buffer.from('NOT_AUTHORITY');assertC5CurrentPhysical(unrelated,()=>{throw Error('UNRELATED_PATH_MUST_NOT_BE_READ');});assert.equal(post38dSourcePredecessor(unrelated,value),value);
console.log(JSON.stringify({status:'C5_EXACT_CURRENT_SOURCE_INHERITANCE_PASS',positive,negative,unknownIntermediateAdmitted:false,unrelatedPathBehaviorPreserved:true,releaseAuthorityInherited:false,providerCalls:0}));
