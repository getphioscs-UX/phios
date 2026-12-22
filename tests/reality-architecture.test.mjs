import test from 'node:test';
import assert from 'node:assert/strict';
import { authorize, validateRun } from '../scripts/lib/reality-architecture-v1.mjs';
import { authorizeSubject, readSubjectWorkspace } from '../functions/profile/subject-context-r1.js';

const now = 50;
const live = {active:true, revoked:false, from:10, until:90};
function fixture(type, subject, kind='condition', operation='REALITY_READ', actor='alex', role='OWNER', purpose='DISPLAY') {
  const resource = subject+'_'+kind;
  const request = {actor,subject,resource,revision:'v1',operation,purpose};
  const record = {type,subject,resource,revision:'v1',kind,restricted:false,requiresGuardianAuthority:false,
    visibility:type === 'PERSONAL' ? 'PRIVATE' : 'SHARED',sharedExplicitly:true,owner:actor};
  const state = {
    record, session:{...live,actor,verified:true}, member:{...live,actor,subject,role},
    grant:{...live,...request,role,consentRef:'permit',recipient:'recipient'},consent:{...live,...request,ref:'permit',recipient:'recipient'},entitled:true
  };
  return {request,state};
}
const allow = ({request,state}, change={}) => authorize({...request,...change},()=>state,now);
const deny = (...args) => assert.throws(()=>allow(...args),/RA_V1_DENIED/);

test('A personal profile and separate report scope',()=>{
  for(const [kind,op] of [['profile','PROFILE_READ'],['report','REPORT_READ']]){
    const f=fixture('PERSONAL','self',kind,op);
    allow(f); deny(f,{actor:'bea'}); deny(f,{operation:'EXPORT'});
  }
});
test('B independent families',()=>{
  const a=fixture('FAMILY','east'), b=fixture('FAMILY','west','condition','REALITY_READ','bea');
  allow(a); allow(b); deny(a,{subject:'west'}); deny(b,{actor:'alex'});
});
test('C same person, distinct grants',()=>{
  const a=fixture('FAMILY','east'), b=fixture('FAMILY','west');
  allow(a); allow(b); deny({...a,state:{...a.state,consent:b.state.consent}});
});
test('D budget requires exact management scope',()=>{
  const f=fixture('FAMILY','east','budget','BUDGET_MANAGE');
  allow(f); deny(f,{purpose:'SIMULATE'}); deny(f,{operation:'REALITY_READ'});
});
test('E share a common wish only',()=>{
  const f=fixture('FAMILY','east','wish','SHARE');
  allow(f); f.state.grant.recipient='different'; deny(f); f.state.grant.recipient='recipient';
  f.state.record.sharedExplicitly=false; deny(f);
  f.state.record.visibility='PRIVATE'; deny(f);
});
test('F employee privacy even for manager',()=>{
  const f=fixture('BUSINESS','shop','membership','MEMBER_MANAGE');
  allow(f); deny(f,{actor:'staff'});
  for(const kind of ['questionnaire','personality','wish','raw_finance','reflection','simulation','report']){
    const p=fixture('BUSINESS','shop',kind);
    Object.assign(p.state.record,{owner:'staff',visibility:'PRIVATE'}); deny(p);
  }
});
test('G family membership cannot serve the company',()=>{
  const a=fixture('FAMILY','east'), b=fixture('BUSINESS','shop');
  allow(a); allow(b); deny({...b,state:{...b.state,member:a.state.member}});
});
test('H team collaboration stops at team boundary',()=>{
  const f=fixture('TEAM','lab','condition','REALITY_WRITE','staff','EDITOR');
  allow(f); deny(f,{subject:'shop'}); f.state.member.active=false; deny(f);
});
test('I sole proprietor has separate personal resources',()=>{
  const f=fixture('BUSINESS','sole','condition','EXPORT');
  allow(f); deny(f,{resource:'self_condition'}); deny(f,{subject:'self'});
});
test('J institution restriction takes precedence',()=>{
  const f=fixture('INSTITUTION','school');
  allow(f); f.state.record.restricted=true; deny(f);
});
test('K public World observation only',()=>{
  const f=fixture('COUNTRY','xx','world','REALITY_READ','guest','VIEWER','OBSERVE');
  Object.assign(f.state.record,{owner:'WORLD',visibility:'PUBLIC',admitted:true});
  f.state={record:f.state.record}; allow(f); deny(f,{operation:'REALITY_WRITE'});
  f.state.record.admitted=false; deny(f);
});
test('L guardian block remains absolute',()=>{
  const f=fixture('PERSONAL','self');
  allow(f); f.state.record.requiresGuardianAuthority=true; deny(f);
});
test('M expired or withdrawn authority denies subsequent access',()=>{
  for(const key of ['grant','member','session','consent']){
    const f=fixture('FAMILY','west'); allow(f);
    f.state[key].until=now; deny(f);
    Object.assign(f.state[key],{until:90,revoked:true}); deny(f);
  }
});

function chain(mode='HYBRID'){
  const base={version:1,actor:'alex',subject:'self',run:'sample',mode};
  const input={resource:'self_condition',revision:'v1',field:'availableHours',hours:6};
  return [
    {kind:'SimulationParticipation',scenario:'self_scenario',revision:'v1'},
    {kind:'SimulationInputSnapshot',inputs:mode==='FICTIONAL'?[]:[input],assumedHours:mode==='REALITY_BASED'?null:3},
    {kind:'SimulationOutcome',simulatedHours:4},
    {kind:'RealityActionProposal',target:'self_condition',revision:'v1',proposedHours:2},
    {kind:'ConfirmedAction',confirmationRef:'confirm',confirmedAt:30},
    {kind:'ActualObservation',observationRef:'observed',effectiveAt:35,recordedAt:40}
  ].map(e=>({...base,...e}));
}
const policy=[
  fixture('PERSONAL','self','scenario','SIMULATION_USE','alex','OWNER','SIMULATE'),
  fixture('PERSONAL','self','condition','REALITY_READ','alex','OWNER','SIMULATE'),
  ...['PLAN','OBSERVE'].map(p=>fixture('PERSONAL','self','condition','REALITY_WRITE','alex','OWNER',p))
];
const resolve=q=>policy.find(f=>f.request.operation===q.operation && f.request.purpose===q.purpose)?.state;
const run=(events,attest=()=>true)=>validateRun(events,resolve,now,attest);
test('N bounded input and simulation-only outcome',()=>{
  for(const mode of ['FICTIONAL','HYBRID','REALITY_BASED']){
    const events=chain(mode).slice(0,3);
    assert.equal(run(events),'SimulationOutcome');
    events[2].writeReality=true; assert.throws(()=>run(events));
  }
  for(const patch of [{privateReport:'x'},{resource:'west_condition'},{field:'raw'},{hours:-1}]){
    const events=chain(); Object.assign(events[1].inputs[0],patch); assert.throws(()=>run(events));
  }
  assert.throws(()=>run(chain(),()=>false));
});
test('O purchase alone confers no access',()=>{
  const f=structuredClone(policy[0]); allow(f);
  f.state.entitled=false; deny(f); f.state.entitled=true; f.state.grant=null; deny(f);
});
test('P proposal, human confirmation and independent observation are distinct',()=>{
  const events=chain();
  for(const n of [4,5,6]) assert.equal(run(events.slice(0,n)),events[n-1].kind);
  for(const missing of ['EXPLICIT_CONFIRMATION','INDEPENDENT_OBSERVATION'])
    assert.throws(()=>run(events,(_,kind)=>kind!==missing));
  assert.throws(()=>run([...events.slice(0,4),events[5]]));
  events[5].effectiveAt=29; assert.throws(()=>run(events)); events[5].effectiveAt=35;
  events[4].run='other'; assert.throws(()=>run(events));
});

test('native PWS display grant rechecks actor, version, guardian and revocation',async()=>{
  const metadata={contractVersion:'SUBJECT-CONTEXT-R1',subjectType:'FAMILY',version:1};
  const grant={status:'active',valid_from:'2020-01-01',relationship_type:'SUBJECT_CONTEXT_ACCESS',
    target_object_id:'east',source_object_id:'ref',attributes_json:JSON.stringify({
      purpose:'SUBJECT_PROFILE_DISPLAY',subjectVersion:1,role:'VIEWER',scopes:['profile:read']})};
  const registry={query:{
    getObjectView:async()=>({object:{object_type:'SUBJECT_CONTEXT_REF',status:'active',metadata},relationships:[grant]}),
    getObject:async()=>({status:'active',object_type:'ACCOUNT_REFERENCE',owner_module:'ACCOUNT',metadata:{canonicalAccountId:'alex'}})
  }};
  const payload={
    evidence:['east','self'].map(ownerSubjectId=>({id:ownerSubjectId,ownerSubjectId,version:'v1',
      position:'p1',kind:'SCENARIO',statement:ownerSubjectId+'-only'})),
    dimensions:{identity:['east','self']},financial:{metrics:{raw:100}},reports:['private-report'],history:['private-event']
  };
  const {createHash}=await import('node:crypto');
  const checksum=createHash('sha256').update(JSON.stringify(payload)).digest('hex');
  metadata.currentPayloadDigest=checksum;
  registry.versionStore={list:async()=>[{status:'active',checksum,payload}]};
  const view=await readSubjectWorkspace(registry,'east','alex');
  assert.deepEqual(view.evidence.map(e=>e.id),['east']);
  assert.deepEqual(view.financial.metrics,[]);
  assert.doesNotMatch(JSON.stringify(view),/self-only|private-report|private-event/);
  await assert.rejects(readSubjectWorkspace(registry,'east','bea'));
  const read=(actor='alex')=>authorizeSubject(registry,'east',actor);
  assert.equal((await read()).role,'VIEWER');
  await assert.rejects(read('bea')); metadata.version++; await assert.rejects(read()); metadata.version--;
  metadata.requiresGuardianAuthority=true; await assert.rejects(read(),/GUARDIAN/);
  metadata.requiresGuardianAuthority=false; grant.status='revoked'; await assert.rejects(read());
});
