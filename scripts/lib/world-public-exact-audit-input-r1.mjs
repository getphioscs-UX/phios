import fs from 'node:fs';import assert from 'node:assert/strict';import {createHash} from 'node:crypto';import {execFileSync} from 'node:child_process';
const sha=b=>createHash('sha256').update(b).digest('hex');
const FILE="content/production-closure/live-customer-commercial-convergence/final-unified-production-r1/WORLD-PUBLIC-FINITE-AUDIT-RECEPTION-R1.json",HASH="8f5e8dfa7ce7c0715b59113591b8ace438c91df6e3bed64c5a8bea275dc21449";const raw=fs.readFileSync(FILE);assert.equal(sha(raw),HASH,'WORLD_AUDIT_RECORD_DRIFT');const record=JSON.parse(raw);
assert.equal(record.auditOnly,true);assert.equal(record.runtimeAuthorityGranted,false);assert.equal(record.providerOrCostAuthorityGranted,false);assert.equal(record.base,'96b3868aa7abcf980fd56de7ae194ae8f4890e33');assert.equal(new Set(record.rows.map(r=>r.path)).size,record.rows.length);
const rows=new Map(record.rows.map(r=>[r.path,r])),archive=new Map();
// Audit-only finite source transition. Attest real current bytes on every use.
// Only the exact received bytes map to Main. Intermediate legacy inputs are
// untouched and still face the original downstream hash/hunk assertions.
export function worldPublicAuditPredecessor(path,bytes,{readPhysical=p=>fs.readFileSync(p)}={}){
 const row=rows.get(path);if(!row)return bytes;assert.equal(sha(readPhysical(path)),row.currentSHA256,'WORLD_PUBLIC_PHYSICAL_SOURCE_DRIFT:'+path);
 if(![row.currentSHA256,row.acceptedC2SHA256,row.beforeSHA256].includes(sha(bytes)))return bytes;
 if(!archive.has(path)){const old=execFileSync('git',['show',record.base+':'+path],{maxBuffer:32*1024*1024});assert.equal(sha(old),row.beforeSHA256,'WORLD_PUBLIC_BASELINE_DRIFT:'+path);archive.set(path,old);}return archive.get(path);
}
