import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {postPr26HistoricalInput} from '../../scripts/lib/post-pr26-29b-exact-audit-input-r1.mjs';
import {postPr26CurrentSourcePredecessor,postPr26VerifiedSourceReader} from '../../scripts/lib/post-pr26-publication-visual-audit-input-r1.mjs';

test('approved six-file successor preserves exact predecessors and rejects physical tampering',()=>{
 const r=JSON.parse(fs.readFileSync('content/production-closure/live-customer-commercial-convergence/final-unified-production-r1/POST-PR26-29B-EXACT-AUDIT-INPUT-R1.json'));
 for(const row of r.rows){
  const current=fs.readFileSync(row.path);
  const normalized=postPr26CurrentSourcePredecessor(row.path,current);
  const before=postPr26HistoricalInput(row.path,normalized,{readPhysical:postPr26VerifiedSourceReader()});
  assert(before.equals(row.beforeExists?Buffer.from(row.beforeBytesBase64,'base64'):normalized));
  const corrupt=p=>p===row.path?Buffer.concat([current,Buffer.from(' ')]):fs.readFileSync(p);
  assert.throws(()=>postPr26HistoricalInput(row.path,current,{readPhysical:postPr26VerifiedSourceReader(corrupt)}),/POST_PR26.*PHYSICAL_SOURCE_DRIFT/);
 }
 const unknown=Buffer.from('unrelated');
 assert.equal(postPr26HistoricalInput('unrelated',unknown),unknown);
});

test('finite publication and visual receptions cannot conceal physical or unregistered input drift',()=>{
 const base='content/production-closure/live-customer-commercial-convergence/final-unified-production-r1/';
 const rows=new Map(['POST_PR26_PUBLICATION_EXACT_AUDIT_INPUT_R1.json','POST_PR26_VISUAL_EXACT_AUDIT_INPUT_R1.json','POST_D9_CI_ONLY_EXACT_AUDIT_INPUT_R1.json','POST_C69_BOOKS_OWNER_PREVIEW_EXACT_AUDIT_INPUT_R1.json'].flatMap(file=>JSON.parse(fs.readFileSync(base+file)).rows).map(row=>[row.path,row]));
 for(const [path] of rows){
  const current=fs.readFileSync(path),altered=Buffer.concat([current,Buffer.from('\nUNREGISTERED')]);
  assert.throws(()=>postPr26CurrentSourcePredecessor(path,current,{readPhysical:p=>p===path?altered:fs.readFileSync(p)}),/POST_PR26_PHYSICAL_SOURCE_DRIFT/);
  assert.equal(postPr26CurrentSourcePredecessor(path,altered),altered,'Unknown input must remain visible to the original assertion');
 }
});

test('production authentication diagnostics and safe Account returns preserve the security contract',async()=>{
 await import('../../scripts/check-auth-private-config-diagnostics-r1.mjs');
});

test('canonical book assets use verified Owner covers and only the authorized bilingual previews',async()=>{
 await import('../../scripts/check-canonical-book-assets-r1.mjs');
});
