import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {postPr26HistoricalInput} from '../../scripts/lib/post-pr26-29b-exact-audit-input-r1.mjs';

test('approved six-file successor preserves exact predecessors and rejects physical tampering',()=>{
 const r=JSON.parse(fs.readFileSync('content/production-closure/live-customer-commercial-convergence/final-unified-production-r1/POST-PR26-29B-EXACT-AUDIT-INPUT-R1.json'));
 for(const row of r.rows){
  const current=fs.readFileSync(row.path);
  const before=postPr26HistoricalInput(row.path,current);
  assert(before.equals(row.beforeExists?Buffer.from(row.beforeBytesBase64,'base64'):current));
  assert.throws(()=>postPr26HistoricalInput(row.path,current,{readPhysical:p=>p===row.path?Buffer.concat([current,Buffer.from(' ')]):fs.readFileSync(p)}),/POST_PR26_29B_PHYSICAL_SOURCE_DRIFT/);
 }
 const unknown=Buffer.from('unrelated');
 assert.equal(postPr26HistoricalInput('unrelated',unknown),unknown);
});
