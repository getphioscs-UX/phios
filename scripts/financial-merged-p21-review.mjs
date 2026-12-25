// Synthetic, local-only. No checkout or provider. The existing QA issuer owns numbering.
import fs from 'node:fs';
import {DatabaseSync} from 'node:sqlite';
import {sha256Hex} from '../functions/document-assembly/digest.js';
import {reservationStatements,assertReservationIdentity,issuanceStatement} from '../functions/commerce/report-reference-candidate.js';
import {renderMergedReport} from '../functions/financial/holistic-planning-product/publication-merged-renderer.js';
import {reopenR32Preview} from './financial-r3-2-local-preview.mjs';
import {longFixture} from './financial-merged-correction-fixtures.mjs';
import {pathToFileURL} from 'node:url';

const read=path=>JSON.parse(fs.readFileSync(path));
export const contract=read('content/financial/reports/publication-bilingual-merged-22.json');
const mapPath=contract.assetAdmission.methodEmptySlot.mappingPath;
const pinned=Object.fromEntries(contract.assets.map(a=>{
 const bytes=fs.readFileSync(a.path);
 if(sha256Hex(bytes)!==a.sha256)throw Error('MERGED_ORIGINAL_MISMATCH');
 return [a.path,'data:image/webp;base64,'+bytes.toString('base64')];
}));
const db=new DatabaseSync(':memory:');
db.exec(`PRAGMA foreign_keys=ON;
 CREATE TABLE commerce_checkout_attempts(checkout_attempt_id TEXT PRIMARY KEY);
 CREATE TABLE commerce_purchases(purchase_id TEXT PRIMARY KEY,checkout_attempt_id TEXT,customer_id TEXT,purchase_state TEXT,revoked_at TEXT,refunded_amount_minor INTEGER);
 CREATE TABLE commerce_receipts(receipt_number TEXT UNIQUE,purchase_id TEXT);`);
db.exec(fs.readFileSync('docs/commerce/report-reference-r1/migration-candidate.sql','utf8'));
const select=key=>db.prepare("SELECT * FROM report_public_references WHERE environment='QA' AND emission_key=?").get(key);
const run=s=>db.prepare(s.sql).run(...s.params);
const grants=new Map();
export function reviewAssets(p,e){
 if(p.source.ownerRef!=='synthetic-owner'||p.displayName!=='TEST_ONLY')throw Error('QA_ONLY');
 const {contentDigest,...body}=p;
 if(sha256Hex(body)!==contentDigest)throw Error('QA_PROJECTION_DIGEST');
 const {context}=e.sourceSnapshot;
 reopenR32Preview(e,p,{currentConsent:context.currentConsent,admittedSubjects:context.admittedSubjects});
 const envelope=sha256Hex(e),key=sha256Hex({contentDigest,envelope});
 const now=new Date(),createdAt=now.toISOString();
 const request={environment:'QA',productId:'COM-REPORT-FINANCIAL-FULL',year:now.getUTCFullYear(),
  ownerRef:p.source.ownerRef,nature:'DRAFT',createdAt,emissionKey:key};
 db.exec('BEGIN IMMEDIATE');
 try{
  for(const s of reservationStatements(request))run(s);
  const row=select(key);
  assertReservationIdentity(row,request);
  if(row.state==='REPORT_RESERVED'){
   const artifact=Object.freeze({frozen:true,reportId:contentDigest,artifactId:envelope,version:String(p.source.version),
    sourceDigest:p.source.contentDigest,ownerRef:request.ownerRef,productId:request.productId});
   if(run(issuanceStatement(row,{artifact,issuedAt:createdAt})).changes!==1)throw Error('QA_ISSUE_FAILED');
  }
  db.exec('COMMIT');
 }catch(err){db.exec('ROLLBACK');throw err}
 if(!grants.has(key))grants.set(key,{expiresAt:now.getTime()+3600000,revoked:false});
 const grant=grants.get(key);
 return {...pinned,[mapPath]:fs.readFileSync(mapPath),reviewAuthority:{
  revoke(){grant.revoked=true},
  read(){
   const row=select(key);
   return {...row,...grant};
  }
 }};
}
export function sample(stem){
 if(stem==='long-appendix'){const {p,envelope:e}=longFixture();return {p,e}}
 const name=stem==='core-only'?'complete':stem;
 if(!['complete','shortfall','missing'].includes(name))throw Error('UNKNOWN_QA_STATE');
 return {p:read('tools/review/financial-publication-r3-1/'+name+'-en.projection.json'),
  e:read('tools/review/financial-publication-r3-2/'+name+'.snapshot.json')};
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 const out='.tmp/p21-v2';
 fs.mkdirSync(out,{recursive:true});
 for(const stem of ['complete','shortfall','missing','long-appendix','core-only']){
  const {p,e}=sample(stem);
  const {html,...record}=renderMergedReport(p,e,contract,reviewAssets(p,e),{appendices:stem!=='core-only'});
  fs.writeFileSync(out+'/'+stem+'.html',html);
  fs.writeFileSync(out+'/'+stem+'.json',JSON.stringify(record,null,2));
  console.log(stem,record.totalPages,record.provenancePages);
 }
}
