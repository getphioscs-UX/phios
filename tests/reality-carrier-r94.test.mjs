import test from 'node:test';
import assert from 'node:assert/strict';
import {fixture,invoke,navigationBody} from '../scripts/lib/reading-r94-acceptance.mjs';
import {onRequestPost as read} from '../functions/api/read-runtime.js';
import {onRequestPost as navigate} from '../functions/api/navigate-runtime.js';
import {reconstructRuntime} from '../functions/runtime/reconstruction/rule-reconstruction.js';
import {CARRIER_CONFIGURATION_LAYERS as layers} from '../functions/runtime/formation/book-1-runtime-model.js';
import {SCHEMA_IDS} from '../functions/runtime/shared/schema-registry.js';

globalThis.BroadcastChannel=undefined;
globalThis.document={addEventListener(){},documentElement:{lang:'en',dataset:{}},querySelector(){return null},querySelectorAll(){return []}};
globalThis.window={addEventListener(){},location:{search:'',href:'https://fiction.invalid/'}};
globalThis.location=window.location;
globalThis.localStorage=globalThis.sessionStorage={getItem(){return null},setItem(){throw Error('No persistence')}};
const {createReadingInput}=await import('../assets/js/modules/reconstruction-reading.js');
const {createNavigationInput}=await import('../assets/js/modules/reading-navigation.js');
const ids=layers.map(x=>x.id);
const reported=['I received the draft','I had a quiet room','I read on paper','I used notes','I felt tired','I paused to review'];
const sources=ids.map((id,i)=>({id,sourceId:'ref-'+i,version:1,subject:'demo',entryId:'entry',
  kind:'self_report',statement:reported[i],extra:'NEVER_FORWARD'}));
const entry={schemaVersion:SCHEMA_IDS.RUNTIME_ENTRY,runtimeEntryId:'entry',runtimeEntityId:'demo',
  entryVersion:1,evidenceVersion:1,realityChange:{rawStatement:'The team changed the project workflow on Monday.'},
  knownReality:['On Monday I delivered one draft independently.','On Friday the team started the review.'],
  emergingTension:{summary:'I felt worried about the review.'},desiredTransition:{summary:'Review time'},
  reconstructionEvidence:['runtime_conditions','carrier_coordinates','identity_style','agency_style']
    .map(target=>({target,statement:target==='carrier_coordinates'?'My workload increased':'Demo '+target}))};
function prepare(count=6) {
  const reconstruction=reconstructRuntime(entry,{language:'en',carrierSources:sources});
  const built=createReadingInput({runtimeEntry:{...entry,carrierSources:sources},reconstruction});
  // A separately controlled, reviewed reconstruction. Never promote a warning in production.
  const originalGate=built.reconstruction.readingGate;
  const scope=fixture(built);
  built.reconstruction.readingGate=structuredClone(scope.input.reconstruction.readingGate);
  scope.input.reconstruction.carrierConfiguration=reconstruction.carrierConfiguration;
  scope.carrier={subject:'demo',entryId:'entry',scope:'individual',purpose:'COMPARE',revision:'carrier-1',
    evidenceVersion:1,reconstructionVersion:1,expiresAt:scope.expiresAt-1000,required:ids.slice(0,count),
    grants:sources.map(({id,sourceId,version})=>({id,sourceId,version,allowed:true,revoked:false}))};
  return {scope,built,reconstruction,originalGate};
}
const reading=(scope,built)=>invoke(read,scope,{readingInput:built});
for (const [id,count] of [['C39',6],['C40',2],['C40-zero',0]]) {
  test(id+' only current, necessary and permitted fields reach comparison',async()=>{
    const {scope,built,reconstruction}=prepare(count);
    if (count===2) scope.carrier.grants[4].allowed=false;
    const res=await reading(scope,built);
    const r=res.reading;
    assert.equal(res.http,200,JSON.stringify(res.validationErrors));
    assert.ok(r.navigationReadiness.ready);
    const n=createNavigationInput(res);
    const out=await invoke(navigate,scope,{navigationInput:n});
    assert.equal(out.http,200,JSON.stringify(out.validationErrors));
    assert.ok(out.navigation.availablePaths.length);
    assert.equal(r.evidenceBoundary.events.length,2);
    assert.doesNotMatch(JSON.stringify([built,n,res,out]),/NEVER_FORWARD/);
    for (const text of reported) assert.ok(!JSON.stringify([built,n]).includes(text));
    for (const text of reported.slice(count)) assert.ok(!JSON.stringify([res,out]).includes(text));
    const expected=ids.slice(0,count);
    const chain=[res.readingInput.reconstruction.carrierConfiguration,r.carrierConfiguration,
      r.navigationHandoff.carrierConfiguration,out.navigation.carrierChecks];
    console.log(JSON.stringify({id,generated:reconstruction.carrierConfiguration.map(x=>[x.id,x.sourceId,x.version]),
      required:expected,allowed:scope.carrier.grants.filter(g=>g.allowed).map(g=>g.id),
      received:chain.map(xs=>xs?.map(x=>x.id)),used:out.navigation.carrierChecks}));
    for (const xs of chain) {
      assert.deepEqual(xs.map(x=>x.id),expected);
      for (const [i,x] of xs.entries()) {
        assert.equal(x.sourceId,sources[i].sourceId);
        assert.equal(x.version,1);
        assert.equal(x.subject,'demo');
      }
    }
    for (const [i,x] of r.carrierConfiguration.entries()) {
      assert.equal(x.evidence,reported[i]);
      assert.equal(x.evidenceClass,'reported_experience');
      assert.equal(x.status,'provisional');
    }
    if (count) {
      assert.equal(res.readingInput.persistence.storageAllowed,false);
      assert.equal(n.persistence.storageAllowed,false);
      assert.ok(out.navigation.carrierChecks.every(x=>x.prompt.includes('?')));
      const dropped=structuredClone(n);
      dropped.reading.navigationHandoff.carrierRefs.pop();
      assert.equal((await invoke(navigate,scope,{navigationInput:dropped})).http,403);
      assert.equal(n.reading.navigationHandoff.carrierRevision,scope.carrier.revision);
      assert.ok(out.navigation.carrierChecks.every(x=>x.use==='verify_condition'));
    }
  });
}

for (const [name,change,code] of [
  ['loss',(p,c)=>c.pop(),'missing'],['duplicate',(p,c)=>c.push(c[0]),'missing'],
  ['unauthorized',p=>p.grants[0].allowed=false,'denied'],['field expired',p=>p.grants[0].expiresAt=1,'denied'],['revoked',p=>p.grants[0].revoked=true,'denied'],
  ['wrong source',p=>p.grants[0].sourceId='other','missing'],['wrong version',p=>p.grants[0].version=2,'missing'],
  ['subject',p=>p.subject='other','denied'],['purpose',p=>p.purpose='PROFILE','denied'],
  ['group',(p,c,s)=>s.input.scope='family','denied'],['expired',p=>p.expiresAt=0,'denied'],
  ['revised',p=>p.evidenceVersion=2,'denied'],['unknown',p=>p.required.push('ecr'),'denied']
]) test('C41 '+name+' blocks dependent comparison only',async()=>{
  const {scope,built}=prepare();
  change(scope.carrier,scope.input.reconstruction.carrierConfiguration,scope);
  const res=await reading(scope,built);
  assert.equal(res.http,200);
  const r=res.reading;
  assert.ok(r.navigationReadiness.blockers.includes('carrier_'+code));
  assert.ok(r.navigationReadiness.capabilities.generalObservation);
  assert.equal(r.navigationReadiness.ready,false);
  assert.deepEqual(r.navigationHandoff.availablePaths,[]);
  assert.ok(!JSON.stringify(res).includes(reported[0]));
  assert.notEqual((await invoke(navigate,scope,{navigationInput:navigationBody(r)})).http,200);
});

test('C42 no attribution from workload, inference or third-party observations',()=>{
  for (const override of [null,{kind:'inference'},{subject:'other'},{entryId:'other'}]) {
    const carrierSources=override?[{...sources[4],...override}]:[];
    const c=reconstructRuntime(entry,{language:'en',carrierSources}).carrierConfiguration[4];
    assert.equal(c.status,'not_established');
    assert.equal(c.evidence,'');
  }
});
test('C43 server re-resolves field rights, subject, expiry and revision for every comparison',async()=>{
  const {scope,built}=prepare(2);
  const res=await reading(scope,built);
  const n=createNavigationInput(res);
  for (const change of [p=>p.revision='carrier-2',p=>p.grants[1].revoked=true,p=>p.expiresAt=1,
    p=>p.subject='other',p=>p.required.pop()]) {
    const next=structuredClone(scope);
    change(next.carrier);
    assert.equal((await invoke(navigate,next,{navigationInput:n})).http,403);
  }
  delete scope.carrier;
  assert.equal((await invoke(navigate,scope,{navigationInput:n})).http,403);
});
test('C40 no authority via legacy copies or browser assertions',async()=>{
  const {built,scope}=prepare();
  delete scope.carrier;
  built.runtimeEntry.carrierSources=sources;
  built.reconstruction.carrierConfiguration=sources;
  const res=await reading(scope,built);
  assert.deepEqual(res.reading.carrierConfiguration,[]);
  const request=new Request('https://fiction.invalid/api/read-runtime',{method:'POST',headers:{'content-type':'application/json'},
    body:JSON.stringify({readingInput:built,options:{provider:'rule_engine'}})});
  const legacy=await (await read({request,env:{}})).json();
  assert.deepEqual(legacy.reading.carrierConfiguration,[]);
  assert.ok(!JSON.stringify([legacy,res]).includes('NEVER_FORWARD'));
});

test('C39 native unreviewed reconstruction warnings remain insufficient',async()=>{
  const {scope,built,originalGate}=prepare();
  assert.equal(originalGate.status,'ready_with_warnings');
  built.reconstruction.readingGate=originalGate;
  assert.equal((await reading(scope,built)).http,403);
});
