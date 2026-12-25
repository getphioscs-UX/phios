import fs from 'node:fs';import assert from 'node:assert/strict';import {build} from 'esbuild';import {m,env,context,sql} from './check-navigation-handoff-r1.mjs';
const result=await build({entryPoints:['functions/professional/appointments/appointment-request-store.js'],bundle:true,platform:'node',format:'esm',write:false});const owner=await import('data:text/javascript;base64,'+Buffer.from(result.outputFiles[0].text).toString('base64'));sql.exec(fs.readFileSync('db/migrations/0002_initial_runtime.sql','utf8'));env.APPOINTMENT_REQUEST_ENCRYPTION_KEY='controlled-qa-only-not-production-key-32';env.RUNTIME_DB.batch=async statements=>{sql.exec('BEGIN');try{const r=[];for(const s of statements)r.push(await s.run());sql.exec('COMMIT');return r;}catch(e){sql.exec('ROLLBACK');throw e;}};
const c=context('QA-A');c.request=new Request('https://phios.test/api/account-appointment-requests',{method:'POST',headers:{origin:'https://phios.test','Content-Type':'application/json'},body:JSON.stringify({serviceType:'financial_discovery_meeting',question:'Synthetic QA service question',timezone:'Asia/Kuala_Lumpur',modality:'ONLINE',consent:true,retentionConsent:true,requestToken:crypto.randomUUID(),expiresAt:new Date(Date.now()+86400000).toISOString()})});const response=await owner.appointmentRequestApi(c),body=await response.json();assert.equal(response.status,201,JSON.stringify(body));const selection={productFamily:'APPOINTMENT',objectId:body.request.appointmentRequestId,currentRealityConsent:{processing:true,persistence:true,retention:true},retentionDays:7};const handoff=await m.saveCanonicalNavigationHandoff(context('QA-A'),selection);const reopened=await m.reopenCanonicalNavigationHandoff(context('QA-A'),handoff.recordId);assert.equal(reopened.snapshot.source.appointmentState,'REQUESTED');assert.equal(reopened.sourceVersion,body.request.inputDigest);assert.equal(reopened.direction,null);await assert.rejects(()=>m.createCanonicalNavigationHandoff(context('QA-B'),selection));fs.writeFileSync('artifacts/navigation-handoff-r1/APPOINTMENT-ADAPTER-CHECKS.json',JSON.stringify({state:'PASS_LOCAL',scope:'ACTUAL_REQUEST_OWNER_CREATE_TO_HANDOFF_ENCRYPTED_SAVE_REOPEN_CONTROLLED_QA_SQLITE',appointmentRequestId:body.request.appointmentRequestId,requestState:'REQUESTED',confirmed:false,crossAccount:'DENY',providerCalls:0},null,2));console.log('PASS native request owner -> REQUESTED handoff -> saved context -> reauth reopen -> cross-account denial');

// Accepted R3 terms must survive encryption and never imply booking or payment.
const token=crypto.randomUUID();
async function submit(changes={},expected=201){
 const c=context('QA-A');
 const payload={serviceType:'professional_runtime_consultation',serviceId:'cash-flow-game',
   termsVersion:'R3',country:'MY',language:'zh-Hans',quantity:6,modality:'ONLINE',
   timezone:'Asia/Kuala_Lumpur',question:'Synthetic group',consent:true,retentionConsent:true,
   requestToken:crypto.randomUUID(),expiresAt:expiry,...changes};
 c.request=new Request('https://phios.test/api/account-appointment-requests',{method:'POST',
   headers:{origin:'https://phios.test','Content-Type':'application/json'},body:JSON.stringify(payload)});
 const response=await owner.appointmentRequestApi(c),value=await response.json();
 assert.equal(response.status,expected,JSON.stringify(value));return value.request;
}
const expiry=new Date(Date.now()+86400000).toISOString();
const group=await submit({requestToken:token,price:1});
assert.deepEqual(group.terms.estimateMinor,{USD:21000,MYR:60000});
assert.equal(group.terms.durationMinutes,120);
assert.equal(group.terms.sharing,false);
assert.equal(group.confirmed,false);
assert.equal(group.paymentRecordId,null);
assert.equal((await submit({requestToken:token},200)).appointmentRequestId,group.appointmentRequestId);
await submit({requestToken:token,quantity:5},409);
await submit({quantity:7},400);
await submit({quantity:1.5},400);
await submit({consent:false},403);
await submit({serviceId:'quantum-hypnosis',quantity:3,adultConsent:true},400);
await submit({serviceId:'reiki',quantity:1},403);
assert.equal((await submit({serviceId:'reiki',quantity:1,adultConsent:true})).terms.durationMinutes,60);
assert.equal((await submit({serviceId:'quantum-hypnosis',quantity:3,adultConsent:true,modality:'IN_PERSON'})).terms.durationMinutes,180);
assert.equal((await submit({privateGroup:true,quantity:null})).terms.estimateMinor,null);
assert.equal((await submit({serviceId:'business-organisation',quantity:null})).terms.estimateMinor,null);
for(const [serviceId,serviceType] of [['financial-consultation','financial_discovery_meeting'],
 ['personal-reality','professional_runtime_consultation'],['family-legacy','estate_planning_preparation'],
 ['business-succession','professional_runtime_consultation']]){
 assert.equal((await submit({serviceId,serviceType,quantity:2})).terms.estimateMinor.MYR,20000);
 await submit({serviceId,serviceType,quantity:4},400);
}
for(const user of ['QA-A','QA-B']){
 const c=context(user);c.request=new Request('https://phios.test/api/account-appointment-requests?id='+group.appointmentRequestId);
 const response=await owner.appointmentRequestApi(c);
 if(user==='QA-A')assert.deepEqual((await response.json()).request,group);
 else assert.equal(response.status,404);
}
console.log('PASS R3 eight services, server estimates, consent, format, quotes, retry and isolation');

const will={serviceId:'professional-will-writing',serviceType:'estate_planning_preparation',
  quantity:null,termsVersion:'R4.1',jurisdiction:'Kuala Lumpur'};
const pending=await submit(will);
assert.equal(pending.status,'REQUESTED');
assert.equal(pending.terms.quoteRequired,true);
assert.equal(pending.terms.qualificationReviewRequired,true);
assert.equal(pending.terms.sharing,false);
assert.equal(pending.confirmed,false);
for(const value of [pending.paymentRecordId,pending.terms.estimateMinor,pending.terms.durationMinutes,pending.terms.sku])assert.equal(value,null);
for(const invalid of [{quantity:1},{termsVersion:'R3'},{jurisdiction:' '},{serviceType:'professional_runtime_consultation'},
  {sharing:true},{reportId:'other'},{grantId:'other'},{quoteId:'other'},{confirmed:true},{paymentRecordId:'other'},
  {serviceId:'will-writing'},{serviceId:'free-will-preparation'}])await submit({...will,...invalid},400);
const hypnosis={termsVersion:'R4.1',jurisdiction:'MY',serviceId:'quantum-hypnosis',quantity:3,adultConsent:true,modality:'IN_PERSON'};
assert.deepEqual((await submit(hypnosis)).terms.estimateMinor,{USD:10500,MYR:30000});
await submit({...hypnosis,quantity:1},400);
await submit({...hypnosis,adultConsent:false},403);
console.log('PASS R4.1 will quote only, qualification review, no implicit grants or payment, fixed three-hour session');
async function change(user,patch,expected){
 const c=context(user);
 c.request=new Request('https://phios.test/api/account-appointment-requests',{method:'POST',
   headers:{origin:'https://phios.test','Content-Type':'application/json'},
   body:JSON.stringify({action:'cancel',appointmentRequestId:pending.appointmentRequestId,version:1,acknowledged:true,...patch})});
 const response=await owner.appointmentRequestApi(c),body=await response.json();
 assert.equal(response.status,expected,JSON.stringify(body));return body.request;
}
await change('QA-B',{},404);
await change('QA-A',{acknowledged:false},403);
await change('QA-A',{action:'confirm'},400);
await change('QA-A',{confirmed:true},400);
await change('QA-A',{action:'reschedule',preferences:' '},400);
const moved=await change('QA-A',{action:'reschedule',preferences:'Next Tuesday'},200);
assert.equal(moved.status,'RESCHEDULE_REQUESTED');
assert.equal(moved.scheduledStart,null);
assert.equal(moved.confirmed,false);
assert.notEqual(moved.inputDigest,pending.inputDigest);
assert.deepEqual(moved.terms,pending.terms);
await change('QA-A',{},409);
const withdrawn=await change('QA-A',{version:2},200);
assert.equal(withdrawn.status,'CANCELLED');
assert.equal(withdrawn.paymentRecordId,null);
await change('QA-A',{version:3,action:'reschedule',preferences:'Friday'},409);
console.log('PASS pending change, owner isolation, explicit confirmation, stale version and terminal cancellation');

const business={termsVersion:'R4.1',jurisdiction:'MY',serviceId:'business-organisation',quantity:null};
await submit(business,400);
for(const businessScope of ['financial-review','operations','workshop']){
 const {terms}=await submit({...business,businessScope});
 assert.equal(terms.businessScope,businessScope);
 assert.equal(terms.quoteRequired,true);
 assert.equal(terms.estimateMinor,null);
}
await submit({...will,businessScope:'operations'},400);
console.log('PASS three separate business scopes with quote gate');
