import test from 'node:test'
import assert from 'node:assert/strict'
import {normalizeReadingEvidenceBoundary as project} from '../functions/runtime/reading/reading-evidence-boundary.js'
import {assessPatternThreshold} from '../functions/runtime/reading/pattern-threshold.js'
const observation = (n, extra = {}) => ({
  statementId: 's'+n, eventId: 'e'+n, sourceId: 'w'+n, rootId: 'root'+n,
  period: '2026-01-0'+n, unit: 'review', subject: 'demo', object: 'book',
  kind: 'action', confirmed: true, text: 'Reviewed the draft.', ...extra
})

const run = (...statements) => project({statements})
test('E01 E05 E11 no sentence, assertion or length inflation', () => {
  for (const text of ['甲完成核对。甲重新检查图版。','I checked it. I checked it.', '389 assertions passed']) {
    assert.equal(assessPatternThreshold({observedEvidence:[text]},{}).counts.observedEvidence,0)
    assert.equal(project({observedEvidence:[text]}).statements[0].confirmed,false)
  }
})
test('E02 E03 E04 E10 events, witnesses and source roots are distinct', () => {
  const a = observation(1)
  const b = {...a,statementId:'other',sourceId:'course',text:'转述同一次核对'}
  const c = {...b,statementId:'third',rootId:'witness'}
  const p = run(a,a,b,c,observation(2))
  assert.equal(p.events.length,2)
  assert.equal(p.statements.length,4)
  assert.equal(p.events[0].roots.length,2)
  assert.equal(p.observedEvidence.length,2)
  assert.equal(assessPatternThreshold({...p,reportedExperience:['ok']},{confidence:1}).established,false)
  assert.equal(run(a,{...b,period:'2026-02-04'}).events.length,0)
  assert.equal(run(a,observation(2,{period:a.period})).comparable,false)
})
test('E06 E07 E08 E09 E14 separate negative scope, non-observation, intent and outcomes', () => {
  for (const [text,kind] of [['没有发生变化','negative'],['Nothing changed.','negative'],['I did not see him approve','unobserved'],['我没看到他批准','unobserved'],['我希望交付','wish'],['I plan to deliver','plan'],['如果交付','hypothesis'],['Simulated delivery','simulation'],['It will happen','prediction'],['我不确定','uncertain'],['我没有离开，但任务已经完成','uncertain']]) {
    const p=run(observation(1,{text}))
    assert.equal(p.events.length,0,text)
    assert.equal(p.statements[0].kind,kind,text)
  }
  const p=run(observation(1,{text:'我没有离开'}),observation(2,{text:'任务已经完成',kind:'outcome'}))
  assert.equal(p.events.length,1)
  assert.equal(p.events[0].kind,'outcome')
})
test('E12 E13 revision, dependency, window, counterexample and comparison unit', () => {
  const a=observation(1), b=observation(2,{dependsOn:['s1']})
  assert.equal(run(a,b,observation(3,{supersedes:'s1',text:'没有发生变化'})).events.length,0)
  assert.equal(run(b).events.length,0)
  assert.equal(run(a,observation(2,{unit:'team'})).comparable,false)
  assert.equal(project({statements:[a,b],window:{from:'2026-01-02',to:'2026-02-01'}}).events.length,0)
  assert.equal(project({statements:[a,b],counterEvidence:['contradiction']}).comparable,false)
  assert.equal(run(a,b).comparable,true)
})

test('Only complete comparable windows support a bounded pattern. Cycles never count', () => {
  const statements = [1,2,3].map(n=>observation(n))
  const p = {statements, reportedExperience:['Review took time.'],
    window:{from:'2026-01-01',to:'2026-01-03',opportunities:3,complete:true}}
  assert.equal(assessPatternThreshold(p,{confidence:1}).established,true)
  p.window.opportunities=4
  assert.equal(assessPatternThreshold(p,{confidence:1}).established,false)
  assert.equal(run(observation(1,{dependsOn:['s2']}),observation(2,{dependsOn:['s1']})).events.length,0)
})
