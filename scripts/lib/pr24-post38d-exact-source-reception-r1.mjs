import {consolidatedCommerceHistoricalInput} from './pr26-consolidated-commerce-source-successor-r1.mjs';
import {formalC5HistoricalInput} from './c5-formal-delivery-exact-source-reception-r1.mjs';
import {customerUiHistoricalInput,customerUiVerifiedPhysicalPredecessor} from './pr26-customer-ui-exact-source-reception-r1.mjs';
import {c5HistoricalInput,c5VerifiedPhysicalPredecessor,assertC5CurrentPhysical} from './c5-pr24-current-source-successor-r1.mjs';
import fs from 'node:fs';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
const hash=b=>createHash('sha256').update(b).digest('hex');
const records=[{path:"content/production-closure/live-customer-commercial-convergence/final-unified-production-r1/PR24-POST38D-EXACT-SOURCE-RECEPTION-R9.json",sha:"b801ac11b0c6f847d2163a14d310520b9423fcb38a9126aa027b68b4ab555911",schema:'PR24_POST38D_EXACT_ENGINEERING_SOURCE_RECEPTION_R9'},{path:"content/production-closure/live-customer-commercial-convergence/final-unified-production-r1/PR24-POST38D-EXACT-CHECKER-RECEPTION-R4.json",sha:"31b716b4b076900be62248fcdf2e2d72f06ee97ee60738a1c3fcf614ae5c00fa",schema:'PR24_POST38D_EXACT_CHECKER_RECEPTION_R4'}];
export function readPost38dSourceRecords(read=p=>fs.readFileSync(p)){return records.map(pin=>{const bytes=read(pin.path);assert.equal(hash(bytes),pin.sha,'POST38D_RECORD_DRIFT');const r=JSON.parse(bytes);assert.equal(r.schema,pin.schema);for(const v of Object.values(r.boundaries))assert.equal(v,false,'POST38D_NO_INHERITED_AUTHORITY');assert.equal(new Set(r.rows.map(x=>x.path)).size,r.rows.length);for(const row of r.rows)if(row.beforeSHA256!==null)assert.equal(hash(Buffer.from(row.beforeBytesBase64,'base64')),row.beforeSHA256,'POST38D_PREDECESSOR_DRIFT');for(const row of r.rows)if(row.historicalMainSHA256)assert.equal(hash(Buffer.from(row.historicalMainBytesBase64,'base64')),row.historicalMainSHA256,'POST38D_MAIN_VIEW_DRIFT');for(const row of r.rows)for(const view of row.historicalViews||[]){assert.equal(hash(Buffer.from(view.bytesBase64,'base64')),view.sha256,'POST38D_RECEIVER_VIEW_DRIFT');assert.equal(hash(read(view.sourceRecord)),view.sourceRecordSHA256,'POST38D_VIEW_AUTHORITY_DRIFT');}if(r.sourceSetSHA256)assert.equal(hash(r.rows.map(x=>x.path+'\t'+x.afterSHA256+'\n').join('')),r.sourceSetSHA256);return r;});}
// Only immutable hash-verified rows are cached. Current-source validation still
// rereads and verifies both physical records; unknown byte deltas always refuse.
const trustedPost38dRows=new Map(readPost38dSourceRecords().flatMap(r=>r.rows).map(r=>[r.path,Object.freeze({...r})]));
export function post38dSourcePredecessor(path,bytes){bytes=formalC5HistoricalInput(path,bytes);bytes=customerUiHistoricalInput(path,bytes);assertC5CurrentPhysical(path);bytes=c5HistoricalInput(path,bytes);const row=trustedPost38dRows.get(path);if(!row)return bytes;const actual=hash(bytes);if(actual===row.beforeSHA256||row.historicalMainSHA256&&actual===row.historicalMainSHA256||(row.historicalViews||[]).some(v=>actual===v.sha256))return bytes;assert.equal(actual,row.afterSHA256,'POST38D_UNKNOWN_SOURCE_DELTA:'+path);return row.beforeSHA256===null?bytes:Buffer.from(row.beforeBytesBase64,'base64');}
export function validatePost38dSourceCurrent({readCurrent=p=>fs.readFileSync(p)}={}){const rows=readPost38dSourceRecords().flatMap(r=>r.rows);for(const row of rows)assert.equal(hash(c5VerifiedPhysicalPredecessor(row.path,customerUiVerifiedPhysicalPredecessor(row.path,readCurrent(row.path)))),row.afterSHA256,'POST38D_CURRENT_SOURCE_DRIFT:'+row.path);return rows;}

// A historical reader may call a newer physical reader more than once. Verify
// the CURRENT on-disk receiver first; transform only those exact current bytes.
// Intermediate input bytes are untouched and remain subject to the original
// caller's immutable hash/hunk checks. This function never admits such input.
export function post38dCurrentInputPredecessor(path,bytes,{readPhysical=p=>fs.readFileSync(p)}={}){
 bytes=formalC5HistoricalInput(path,bytes,{readPhysical});
 bytes=customerUiHistoricalInput(path,bytes,{readPhysical});
 const row=trustedPost38dRows.get(path);if(!row)return bytes;
 const physical=c5VerifiedPhysicalPredecessor(path,consolidatedCommerceHistoricalInput(path,readPhysical(path),{readPhysical}));assert.equal(hash(physical),row.afterSHA256,'POST38D_PHYSICAL_CURRENT_SOURCE_DRIFT:'+path);
 const input=c5HistoricalInput(path,bytes);return hash(input)===row.afterSHA256?post38dSourcePredecessor(path,input):bytes;
}
