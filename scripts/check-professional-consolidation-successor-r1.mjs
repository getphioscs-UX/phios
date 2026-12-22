import assert from 'node:assert/strict';
import fs from 'node:fs';
import {tmpdir} from 'node:os';
import path from 'node:path';
import {createHash} from 'node:crypto';
import {parseHTML} from 'linkedom';
import {validateFinancialServiceMarkup,professionalConsolidationBytes,financialServiceScopeBytes} from './lib/professional-consolidation-successor-r1.mjs';
import {historicalPisBytes} from './lib/page-consolidation-successor-r1.mjs';
const record=JSON.parse(fs.readFileSync('content/web/index-surfaces/professional-service-scope-successor-r1.json'));
const hash=bytes=>createHash('sha256').update(bytes).digest('hex');
assert.equal(hash(professionalConsolidationBytes(record.file,record.previousSha256)),record.previousSha256);
const consolidation=JSON.parse(fs.readFileSync('content/web/index-surfaces/page-consolidation-configuration-profile-successor-r1.json'));
assert.equal(hash(historicalPisBytes(record.file)),consolidation.surfaces.find(s=>s.file===record.file).previousSha256);
const financial=JSON.parse(fs.readFileSync('content/web/index-surfaces/pis-financial-service-scope-successor-v7.json'));
assert.equal(hash(financialServiceScopeBytes(financial.file,financial.previousSha256).before),financial.previousSha256);
historicalPisBytes(financial.file);
const root=process.cwd(),professionalRecord='content/web/index-surfaces/professional-service-scope-successor-r1.json',financialRecord='content/web/index-surfaces/pis-financial-service-scope-successor-v7.json';
const files=['content/production-closure/live-customer-commercial-convergence/final-unified-production-r1/AUDIT-R2-PUBLIC34-RECEIVER-R2.json',professionalRecord,financialRecord,record.file,record.previousPath,record.predecessor.path,financial.file,financial.previousPath,financial.predecessor.path];
const temp=fs.mkdtempSync(path.join(tmpdir(),'pis-service-scope-negative-'));
try{
  for(const file of files){const destination=path.join(temp,file);fs.mkdirSync(path.dirname(destination),{recursive:true});fs.copyFileSync(file,destination);}
  process.chdir(temp);
  const professionalBytes=fs.readFileSync(record.file);
  const altered=parseHTML(professionalBytes.toString()).document;altered.querySelector('h1').textContent='Altered approved title';
  const alteredBytes=Buffer.from(altered.toString());fs.writeFileSync(record.file,alteredBytes);fs.writeFileSync(professionalRecord,JSON.stringify({...record,sha256:hash(alteredBytes)}));
  assert.throws(()=>professionalConsolidationBytes(record.file,record.previousSha256),/content\/visual\/runtime changed/);
  fs.writeFileSync(record.file,professionalBytes);fs.writeFileSync(professionalRecord,JSON.stringify({...record,humanAcceptanceGranted:true}));
  assert.throws(()=>professionalConsolidationBytes(record.file,record.previousSha256));
  const financialDocument=parseHTML(fs.readFileSync(financial.file,'utf8')).document,section=financialDocument.getElementById('business-services');section.appendChild(financialDocument.createElement('form'));
  const privateInputBytes=Buffer.from(financialDocument.toString());fs.writeFileSync(financial.file,privateInputBytes);
  const alteredRecord={...financial,sha256:hash(privateInputBytes),businessSectionSha256:hash(Buffer.from(section.outerHTML))};
  fs.writeFileSync(financialRecord,JSON.stringify(alteredRecord));
  assert.throws(()=>financialServiceScopeBytes(financial.file,financial.previousSha256),/WORLD_PUBLIC_PHYSICAL_SOURCE_DRIFT:professional\/financial\/index\.html/);
  assert.throws(()=>validateFinancialServiceMarkup(privateInputBytes,fs.readFileSync(financial.previousPath),alteredRecord),/cannot collect private records/);
}finally{process.chdir(root);assert.ok(path.resolve(temp).startsWith(path.resolve(tmpdir())+path.sep));fs.rmSync(temp,{recursive:true,force:true});}
console.log('PASS professional/financial PIS lineage; exact declared deltas; unauthorized copy, private forms and acceptance escalation rejected.');

import {professionalJourneyPredecessor} from './lib/final-r6-visual-successor.mjs';
const route='reality/index.html',page=fs.readFileSync(route);
const previous=professionalJourneyPredecessor(route,page);
assert.equal(hash(previous),'f922c5f42104553f717c4379a03e202badec2a00e7afb97164eccdd5c8905907');
for(const mutation of [previous,Buffer.concat([page,Buffer.from(' ')]),
  Buffer.from(page.toString().replace('data-load-journey','data-unknown'))]){
  assert.throws(()=>professionalJourneyPredecessor(route,mutation),/journey source drift/);
}
console.log('PASS R4.1 exact journey predecessor, rollback and drift denial');
