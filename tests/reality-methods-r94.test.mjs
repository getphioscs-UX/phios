import test from 'node:test';
import assert from 'node:assert/strict';
import {fixture,invoke,navigationBody,observation} from '../scripts/lib/reading-r94-acceptance.mjs';
import {onRequestPost as read} from '../functions/api/read-runtime.js';
import {onRequestPost as navigate} from '../functions/api/navigate-runtime.js';
import {selectEcrReflection} from '../functions/ecr-phi-card/ecr-user-reflection-r2.js';

const finance='ECR financial debt mortgage risk';
const original=fixture();
async function compare(id,mutate=()=>{},language='en') {
  const scope=structuredClone(original);
  const input=scope.input;
  const options={outputLanguage:language,locale:language==='zh'?'zh-Hans':'en'};
  mutate(input.runtimeEntry,input.evidenceBoundary,input.reconstruction);
  const result=await invoke(read,scope,{readingInput:input},options);
  assert.equal(result.http,200,id);
  const r=result.reading,h=r.navigationHandoff;
  const n=navigationBody(r);
  if (id==='M35-cache') {
    n.reading.integratedReading.alternativeReading={summary:finance};
    n.navigationContext={activeConstraints:[finance],desiredDirection:finance};
    n.cachedTranslation=finance;
  }
  const out=await invoke(navigate,scope,{navigationInput:n},options);
  assert.equal(out.http,200,id);
  const v=out.navigation;
  const signature={
    events:r.evidenceBoundary.events,
    facts:r.evidenceAudit.navigationSources,
    count:h.evidenceBoundary.observedEvidenceCount,
    ready:r.navigationReadiness.ready,
    capabilities:r.navigationReadiness.capabilities,
    grammar:r.decisionContext?.activeQuestion?.grammar,
    handoff:h.availablePaths.map(p=>p.id), priority:h.recommendedPriority,
    handoffScores:h.pathGeneration.audit.map(a=>[a.pathId,a.score]),
    paths:v.availablePaths.map(p=>p.id),scores:v.pathSelection.audit.map(a=>[a.pathId,a.score]),
    first:v.recommendedDirection.pathId
  };
  console.log(JSON.stringify({id,count:signature.count,ready:signature.ready,bridge:signature.handoffScores,rank:signature.scores}));
  assert.ok(signature.paths.length>=2 && signature.handoff.length && signature.ready);
  assert.equal(v.selectedPath,null);
  return {signature,r,v};
}
const card=id=>e=>{e.reflection=selectEcrReflection({cardIds:['ECR-PC-'+id],locale:'zh-Hans'});};
const variants=[
  ['M31-A',e=>e.birthData={date:'1981-03-02',time:'12:00'}],
  ['M31-B',e=>e.birthData={date:'1990-05-11'}],
  ...['T06','F02','P07'].map(id=>['M32-'+id,card(id)]),['M32-withdraw'],
  ['M33-T06',(_,b)=>b.interpretation=['T06 反复']],
  ['M33-F02',(_,b)=>b.interpretation=['F02 边界']],
  ['M34-finance',(_,b)=>b.interpretation=[finance,'financial mortgage','第三方转述债务']],
  ['M34-medical',(_,b)=>b.professionalAssessment=['Unverified medical diagnosis']],
  ['M34-model',(_,b)=>b.aiInterpretation=[finance]],
  ['M34-simulation',(e,b)=>{e.simulatedOutcome=finance;b.statements.push(observation(3,{sourceKind:'simulation',text:finance}));}],
  ['M35-summary',(e,b,c)=>{e.userInterpretation={summary:finance};c.direction={priorityEvidence:[finance]};}],
  ['M35-translation',(_,b)=>b.interpretation=['虚构财务、投资和债务'],'zh'],
  ['M35-cache'],['M36',e=>e.reaction='很准'],['M38-G01',card('G01')]
];
test('M31–36 M38 fixed-scope non-empty counterfactuals',async t=>{
  const {signature:expected}=await compare('no-method');
  for (const [id,change,locale] of variants) await t.test(id,async()=>{
    const {signature,r,v}=await compare(id,change,locale);
    assert.deepEqual(signature,expected);
    assert(!JSON.stringify(v.availablePaths).includes(finance));
    if(id==='M34-finance') assert.ok(r.evidenceBoundary.interpretation.includes(finance));
    if(id==='M38-G01')assert.notEqual(signature.grammar,'G1');
  });
});
test('M37 a separate confirmed experience survives card withdrawal, a method claim does not count',async()=>{
  function add(e,b) { b.statements.push(observation(3,{text:'Reviewed another chapter.'})); }
  const withCard=await compare('M37-new',(e,b)=>{card('T06')(e);add(e,b);});
  const after=await compare('M37-withdraw',add);
  assert.equal(after.signature.count,3);
  assert.deepEqual(withCard.signature,after.signature);
  const method=await compare('M37-method',(_,b)=>b.statements.push(observation(3,{sourceKind:'method'})));
  assert.equal(method.signature.count,2);
});
test('safety signals are not commercial weights; real scoped professional boundaries survive',async()=>{
  const baseline=await compare('ordinary');
  assert.ok(!baseline.signature.paths.some(id=>id.includes('professional')));
  const safety=await compare('safety',(_,b)=>b.professionalAssessment=['medical safety concern']);
  assert.ok(safety.r.routingHints.safetyReviewSuggested);
  assert.deepEqual(safety.signature,baseline.signature);
  const actual=await compare('confirmed-financial',(_,b)=>b.statements[0].text='I reviewed the financial debt statement.');
  assert.ok(actual.signature.paths.includes('financial-professional-review'));
  const legal=await compare('confirmed-legal',(_,b)=>b.statements[0].text='I reviewed the legal order.');
  assert.ok(legal.signature.paths.includes('professional-review'));
});
