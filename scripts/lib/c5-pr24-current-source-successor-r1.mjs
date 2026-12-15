import {consolidatedCommerceHistoricalInput} from './pr26-consolidated-commerce-source-successor-r1.mjs';
import fs from 'node:fs';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
const hash=b=>createHash('sha256').update(b).digest('hex');
const FILE='content/production-closure/live-customer-commercial-convergence/final-unified-production-r1/C5-PR24-CURRENT-EXACT-SOURCE-SUCCESSOR-R1.json',SHA='4c21a72cb08c3761b47e6612e1cd9c66b0241732406981e12417cb4f575aa1d8';
export function readC5CurrentSourceReception(read=p=>fs.readFileSync(p)){
 const raw=read(FILE);assert.equal(hash(raw),SHA,'C5_CURRENT_RECEPTION_RECORD_DRIFT');const r=JSON.parse(raw);
 assert.equal(r.schema,'C5_PR24_CURRENT_EXACT_SOURCE_SUCCESSOR_R1');assert.equal(new Set(r.rows.map(x=>x.path)).size,r.rows.length);
 for(const v of Object.values(r.boundaries))assert.equal(v,false,'C5_CURRENT_NO_INHERITED_AUTHORITY');
 for(const x of r.rows){assert.equal(hash(Buffer.from(x.beforeBytesBase64,'base64')),x.beforeSHA256,'C5_CURRENT_PREDECESSOR_DRIFT');assert.equal(hash(read(x.originalRecord)),x.originalRecordSHA256,'C5_CURRENT_ORIGINAL_RECORD_DRIFT');const old=JSON.parse(read(x.originalRecord)).rows.find(y=>y.path===x.path);assert.equal(old?.afterSHA256,x.beforeSHA256,'C5_CURRENT_ORIGINAL_ROW_MISMATCH');}
 return r;
}
const rows=new Map(readC5CurrentSourceReception().rows.map(x=>[x.path,Object.freeze(x)]));
export function c5HistoricalInput(path,bytes){bytes=consolidatedCommerceHistoricalInput(path,bytes,{diagnostic:"C5_CURRENT_PHYSICAL_SOURCE_DRIFT"});const x=rows.get(path);return x&&hash(bytes)===x.afterSHA256?Buffer.from(x.beforeBytesBase64,'base64'):bytes;}
export function c5VerifiedPhysicalPredecessor(path,bytes){bytes=consolidatedCommerceHistoricalInput(path,bytes,{diagnostic:"C5_CURRENT_PHYSICAL_SOURCE_DRIFT"});const x=rows.get(path);if(!x)return bytes;assert.equal(hash(bytes),x.afterSHA256,'C5_CURRENT_PHYSICAL_SOURCE_DRIFT:'+path);return Buffer.from(x.beforeBytesBase64,'base64');}

export function assertC5CurrentPhysical(path,read=p=>fs.readFileSync(p)){if(rows.has(path))c5VerifiedPhysicalPredecessor(path,read(path));}
