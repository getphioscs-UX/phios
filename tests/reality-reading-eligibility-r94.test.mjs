import test from 'node:test'
import assert from 'node:assert/strict'
import {onRequestPost as read} from '../functions/api/read-runtime.js'
import {onRequestPost as navigate} from '../functions/api/navigate-runtime.js'
import {onRequest as middleware} from '../functions/api/_middleware.js'
import {validateReadingNavigationContract as valid} from '../functions/runtime/navigation/reading-navigation-contract.js'
const observation = (n, extra = {}) => ({
  statementId: 's'+n, eventId: 'e'+n, sourceId: 'w'+n, rootId: 'root'+n,
  period: '2026-01-0'+n, unit: 'review', subject: 'demo', object: 'book',
  kind: 'action', confirmed: true, text: 'Reviewed the draft.', ...extra
})

const base = () => ({
  schemaVersion:'phi-os.reading-input.v1',runtimeEntityId:'demo',runtimeEntryId:'entry',
  runtimeEntry:{evidenceVersion:1,desiredDirection:{summary:'Review time'}},
  reconstruction:{primaryArc:'formation',grammarStates:[{code:'G7',confidence:.8}],
    evidenceVersion:1,reconstructionVersion:1,
    readingGate:{allowed:true,status:'ready',reconstruction_version:1}},
  evidenceBoundary:{statements:[observation(1),observation(2)], reportedExperience:['I reviewed it'],
    window:{from:'2026-01-01',to:'2026-01-10'}},
  interpretationPolicy:{evidenceBeforeInterpretation:true,preserveUnknownReality:true}
})
function scope(input=base()){
  return {input,fictional:true,allowed:true,focus:'Review time',purpose:'COMPARE',
    revision:'case-1',expiresAt:Date.now()+60000,revoked:false,gateSource:'reconstruction'}
}
const data = current=>({resolveReadingScope:async()=>current})
const request = body => new Request('https://fiction.invalid/api/'+(body.readingInput?'read':'navigate')+'-runtime',
  {method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(body)})
const post=async (fn,body,s)=> {
  const res=await fn({request:request(body),env:{},data:s?data(s):{}})
  return {status:res.status,...await res.json()}
}
const reading=(s,input=s?.input||base())=>post(read,{readingInput:input,options:{provider:'rule_engine'}},s)
const nav = r => ({schemaVersion:'phi-os.navigation-input.v1',runtimeEntityId:'demo',runtimeEntryId:'entry',
  reading:r, evidenceBoundary:r.evidenceBoundary,interpretationPolicy:base().interpretationPolicy,
  navigationPolicy:{userChoiceRequired:true,automaticPathSelectionAllowed:false}})
const direct=(r,s,extra={})=>post(navigate,{navigationInput:{...nav(r),...extra}},s)

test('G15–19 untrusted confirmations, missing gate and spoofed ready cannot rank',async()=>{
  for(const facts of [[],[observation(1)],base().evidenceBoundary.statements]){
    const i=base()
    delete i.reconstruction.readingGate
    i.evidenceBoundary.statements=facts
    const {reading:r}=await reading(null,i)
    assert.equal(r.navigationReadiness.ready,false)
    assert.deepEqual(r.navigationHandoff.availablePaths,[])
    r.navigationReadiness.ready=true
    assert.equal((await direct(r,null,{permissionStatus:'AUTHORIZED'})).status,403)
  }
  assert.equal(valid({...(await reading()).reading.navigationHandoff,readingSchemaVersion:''}).valid,false)
})
test('G15–22 server evidence, scope, focus and current reconstruction gate are all required',async()=>{
  for(const change of [
    i=>i.evidenceBoundary.statements=[], i=>i.evidenceBoundary.statements.pop(),
    i=>i.evidenceBoundary.statements[1]=observation(1,{statementId:'new'}),
    i=>i.evidenceBoundary.statements[0].confirmed=false,
    i=>delete i.runtimeEntry.desiredDirection, i=>delete i.reconstruction.readingGate,
    i=>i.evidenceBoundary.counterEvidence=['review disputed']
  ]){
    const s=scope()
    change(s.input)
    const x=await reading(s)
    assert.ok(x.status===403||x.reading?.navigationReadiness.ready===false)
    if(x.reading)assert.equal((await direct(x.reading,s)).status,403)
  }
})
test('G22 G23 genuine fictional comparison survives both endpoints without automatic actions',async()=>{
  const s=scope()
  s.input.evidenceBoundary.unknownReality=['Cup color']
  const {reading:r}=await reading(s)
  assert.equal(r.navigationReadiness.ready,true)
  assert.equal(r.navigationHandoff.evidenceBoundary.observedEvidenceCount,2)
  assert.ok(r.navigationHandoff.availablePaths.length)
  const x=await direct(r,s)
  assert.equal(x.status,200)
  assert.ok(x.navigation.availablePaths.length)
  assert.equal(x.navigation.selectedPath,null)
  assert.equal(x.persistence.performed,false)
  assert.equal(r.navigationReadiness.capabilities.execute,false)
})
test('G19 G20 G24 G25 G28 replay, unauthorised, revoked, stop and expiry fail closed',async()=>{
  const s=scope(), r=(await reading(s)).reading
  for(const change of [{allowed:false},{purpose:'OTHER'},{revoked:true},{expiresAt:1},{revision:'different'},{fictional:false},{gateSource:'client'}])
    assert.equal((await direct(r,{...s,...change})).status,403)
  assert.equal((await direct(r,s,{consent:{stop:true}})).status,403)
  assert.equal((await direct({...r,schemaVersion:'invalid'},s)).status,422)
  assert.equal((await direct({...r,runtimeEntryId:'prior'},s)).status,403)
  assert.equal((await direct({...r,expiresAt:1},s)).status,403)
})
test('G27 mismatched session fails before a protected downstream call',async()=>{
  const req=request({navigationInput:{}})
  req.headers.set('X-PHIOS-Reality-Context','a'.repeat(64))
  let calls=0
  const res=await middleware({request:req,env:{},data:{},next(){calls++}})
  assert.deepEqual([res.status,calls],[409,0])
})

test('non-empty control, immutable sources and current permission checked on every replay',async()=>{
  const s=scope(), r=(await reading(s)).reading
  const expected=await direct(r,s)
  assert.equal(expected.status,200)
  const altered=structuredClone(r)
  altered.integratedReading.alternativeReading={summary:'invented financial review'}
  const replay=await direct(altered,s)
  assert.deepEqual(replay.navigation.pathSelection.audit, expected.navigation.pathSelection.audit)
  s.input.reconstruction.evidenceVersion=2
  assert.equal((await direct(r,s)).status,403)
  s.input.reconstruction.evidenceVersion=1
  s.input.reconstruction.readingGate.expiresAt=1
  assert.equal((await direct(r,s)).status,403)
})
