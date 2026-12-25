import {test} from 'node:test';
import assert from 'node:assert/strict';
import {room,compileBoard,timeWindow} from '../scripts/lib/reality-simulator/engine.mjs';
import {catalogue,validate,charter,fictionalChallenge,teachingIndex} from '../scripts/lib/reality-simulator/rulebooks.mjs';

function setup(options={},until=100) {
  const host=room(options);
  const a=host.join('A',200);
  const b=options.participation==='solo'?null:host.join('B',until);
  act(a,'start');
  return {host,a,b};
}
function command(handle,type,data={}) {
  const {spec,branchId,revision:rev}=handle.view();
  return {runId:spec.runId,branchId,rev,id:'c-'+rev,type,...data};
}
const act=(seat,type,data)=>seat.send(command(seat,type,data));
const plan=(route='full',count=2)=>({route,slots:Array.from({length:count},(_,i)=>i+1)});

for (const [route,count,second,end] of [
  ['stay',0,35000,33500],['short',0,35880,35260],['full',0,36600,36700],
  ['full',3,36840,37180],['full',2,36760,37020]
]) test('F01 '+route+' '+count+' → RM'+end,()=>{
  const {a,b}=setup();
  assert.equal(act(a,'fast').cash,3250000);
  const terms=plan(route,count);
  const before=b.view();
  const trial=b.fork('trial',route,terms.slots);
  assert.equal(trial.cash,end*100);
  assert.deepEqual(b.view(),before);
  assert.throws(()=>a.branch('trial'));
  act(a,'offer',terms);
  assert.equal(b.view().study.status,'NEEDS_CONSENT');
  assert.throws(()=>act(a,'fast'));
  act(b,'accept');
  a.save('checkpoint');
  assert.equal(a.restore('checkpoint').revision,a.view().revision);
  assert.equal(act(a,'step').cash,second*100);
  const result=act(a,'step');
  assert.equal(result.cash,end*100);
  assert.deepEqual(result.months,trial.months);
  assert.deepEqual(b.view().events,trial.events);
  assert.equal(b.view().study.minutes,480-count*60);
  assert.equal(b.view().study.possible,count<=2);
  assert.equal(result.phase,'CLOSED');
  assert.equal(result.review.change,(end-30000)*100);
  assert.equal(a.restore('checkpoint').month,1);
  assert.equal(a.view().month,3);
  b.save('close');
  assert.deepEqual(b.restore('close').events,b.view().events);
  assert.equal(new Set(result.events.map(e=>e.eventId)).size,result.events.length);
});

test('F02 no salary or overdraft, carry once',()=>{
  const {a}=setup({scenario:'F02'});
  const {months}=act(a,'fast');
  assert.deepEqual(months.slice(2).map(m=>[m.end,m.unpaid]),[[750000,0],[0,0],[0,750000],[0,1500000]]);
  assert.equal(months[5].carry,750000);
  assert.equal(months[5].paid,0);
  assert.throws(()=>act(a,'step'));
});

test('conflict, duplicate, stale, rejected and replaced terms',()=>{
  const {a,b}=setup();
  act(a,'step');
  for (const slots of [[1,1],[0],[11],[1.1],plan('full',9).slots])
    assert.throws(()=>act(a,'offer',{route:'full',slots}),/TIME_CONFLICT/);
  const offer=command(a,'offer',plan());
  a.send(offer);
  assert.throws(()=>act(a,'accept'));
  const approve=command(b,'accept');
  const reject=command(b,'reject',{id:'competing'});
  b.send(approve);
  assert.throws(()=>b.send(reject),/STALE/);
  assert.equal(b.send(approve).revision,approve.rev+1);
  assert.throws(()=>a.send({...offer,slots:[3]}),/ID_CONFLICT/);
  act(a,'offer',plan('short',1));
  b.send(approve);
  assert.throws(()=>act(a,'step'));
  act(b,'reject');
  assert.equal(a.view().proposal,null);
  act(a,'offer',plan());
  act(b,'counter',plan('full',1));
  assert.throws(()=>act(b,'accept'));
  act(a,'accept');
  act(b,'cancel');
  assert.throws(()=>act(a,'fast'));
  act(a,'offer',plan('stay',0));
  act(b,'accept');
  const fast=command(a,'fast');
  assert.equal(a.send(fast).cash,3350000);
  assert.equal(a.send(fast).months.length,3);
});

test('private fields stay out of peer history, saved views, events and forks',()=>{
  const {host,a,b}=setup();
  for (const role of ['host','manager','family','A']) assert.throws(()=>host.join(role,300));
  act(a,'step');
  act(a,'offer',plan('full',3));
  act(b,'accept',{reason:'PRIVATE_GOAL'});
  a.save('copy');
  assert.throws(()=>b.restore('copy'));
  for(const v of [a.view(),a.restore('copy'),a.fork('alt','full',[1,2]),act(a,'fast')])
    assert.doesNotMatch(JSON.stringify(v),/PRIVATE_GOAL|income|study|wallet|questionnaire|salary/i);
  assert.match(JSON.stringify(b.view()),/PRIVATE_GOAL/);
  const response=a.view();
  response.months[0].end=0;
  assert.equal(a.view().months[0].end,3250000);
  assert.equal(b.fork('learn','full',[1,2],9000).comparison,'NEW_SCENARIO');
});

test('expiry while paused, fresh join, leave, revocation and saved references',()=>{
  const {host,a,b}=setup({},5);
  act(a,'step');
  act(a,'offer',plan());
  act(b,'pause');
  assert.throws(()=>act(a,'resume'));
  assert.throws(()=>act(a,'step'));
  act(b,'resume');
  assert.equal(a.view().phase,'WAITING_CONSENT');
  act(b,'accept');
  host.advanceClock(5);
  assert.throws(()=>b.view());
  assert.throws(()=>act(a,'fast'));
  assert.equal(a.view().cash,3250000);
  const joined=host.join('B',10);
  assert.throws(()=>b.view());
  assert.throws(()=>act(a,'fast'));
  joined.leave();
  const fresh=host.join('B',20);
  const retry=command(a,'offer',plan());
  a.send(retry);
  fresh.save('save');
  fresh.fork('test','short',[]);
  a.save('other');
  host.revoke('B');
  for(const access of [fresh.view,()=>fresh.branch('test'),()=>fresh.restore('save'),
    ()=>host.join('B',100),()=>a.send(retry),()=>a.restore('other')]) assert.throws(access);
  assert.equal(a.view().proposal,null);
});

test('locked synthetic inputs, no substitute trust adapter',()=>{
  for(const mode of ['HYBRID','REALITY_BASED']) {
    // Scalar values from entirely synthetic examples only, no authority or adapter.
    const assumedHours=mode==='HYBRID'?3:null;
    const availableHours=6;
    const weekly=timeWindow(availableHours*60, (assumedHours??0)*60, 240);
    assert.equal(weekly.possible,mode==='REALITY_BASED');
    assert.equal(weekly.missing,mode==='HYBRID'?60:0);
    assert.throws(()=>timeWindow(availableHours*60,361,240));
    assert.throws(()=>compileBoard({mode}));
  }
  for(const forbidden of [{profile:{}},{mode:'REAL'},{child:true},{seed:NaN},{scenario:'RB-08'}])
    assert.throws(()=>room(forbidden));
  const {a}=setup();
  for(const injected of [{cash:1},{role:'A'},{currency:'USD'},{writeReality:true},{branchId:'other'},{runId:'else'}])
    assert.throws(()=>act(a,'step',injected));
  act(a,'skip');
  assert.equal(act(a,'end').review.change,0);
});

test('single player computer and quick path use identical settlement',()=>{
  const run=depth=>{
    const {a}=setup({participation:'solo',depth});
    assert.equal(a.view().partner,'COMPUTER');
    act(a,'fast');
    act(a,'offer',plan('full',0));
    return act(a,'fast');
  };
  assert.deepEqual(run('quick').events,run('full').events);
  assert.equal(run('theme').cash,3670000);
});

test('ten complete books, eighteen principles, no unreviewed teaching or formal scoring',()=>{
  const list=catalogue();
  assert.equal(Object.keys(charter).length,18);
  assert.equal(list.filter(b=>b.identity.runnable).length,2);
  assert.ok(list.every(b=>Object.keys(b).length===18));
  for(const change of [b=>delete b.goal,b=>b.choices='pay',b=>b.identity.version++,b=>b.identity.id='RB-02']){
    const mutated=catalogue();
    change(mutated[0]);
    assert.throws(()=>validate(mutated));
  }
  const cells=teachingIndex();
  assert.equal(cells.length,480);
  assert.equal(cells.filter(c=>c.review==='UNREVIEWED').length,478);
  assert.equal(cells.filter(c=>c.enabled).length,0);
  assert.equal(fictionalChallenge(0,0),'UNKNOWN');
  assert.equal(fictionalChallenge(70,100),'PRACTICE');
  assert.equal(fictionalChallenge(71,100),'FICTIONAL_PASS');
});

test('paused release survives replay, no automatic spend or stale receipt',()=>{
  const {host,a,b}=setup({},4);
  act(a,'step');
  act(a,'offer',plan());
  act(b,'pause');
  host.advanceClock(4);
  assert.equal(a.view().phase,'PAUSED');
  assert.equal(a.view().proposal,null);
  const next=host.join('B',8);
  next.save('paused');
  assert.equal(next.restore('paused').phase,'PAUSED');
  act(next,'resume');
  const offer=command(a,'offer',plan());
  const {receipt}=a.send(offer);
  act(next,'accept');
  assert.equal(a.send(offer).receipt,receipt);
  assert.equal(act(a,'fast').cash,3702000);
  assert.equal(next.fork('third','full',[1,2,3]).delta,16000);
});

test('fixed seed, separate streams and input references',()=>{
  const {a,b}=setup({seed:7});
  act(a,'step');
  const v=a.fork('original','stay',[]);
  const other=a.fork('different','full',[1]);
  const rolls=state=>state.events.filter(e=>e.rule==='calendar').map(e=>e.effects.roll);
  assert.deepEqual(rolls(v),rolls(other));
  assert.ok(rolls(v).every(n=>n>=1 && n<=6));
  const proposal=command(a,'offer',plan());
  a.send(proposal);
  proposal.slots.push(3);
  assert.deepEqual(b.view().proposal.slots,[1,2]);
  assert.throws(()=>a.send(proposal),/ID_CONFLICT/);
});

test('local restart requires new handles and preserves the last confirmed prefix',()=>{
  const {host,a,b}=setup();
  act(a,'step');
  act(a,'offer',plan());
  b.save('waiting');
  host.restart();
  assert.throws(()=>a.view());
  assert.throws(()=>b.restore('waiting'));
  const x=host.join('A',50);
  assert.throws(()=>act(x,'fast'));
  const y=host.join('B',50);
  assert.equal(y.restore('waiting').phase,'WAITING_CONSENT');
  act(y,'accept');
  const tick=command(x,'step');
  const result=x.send(tick);
  host.restart();
  const next=host.join('A',55);
  host.join('B',55);
  assert.equal(next.send(tick).receipt,result.receipt);
  assert.equal(next.view().month,2);
  assert.equal(act(next,'fast').cash,3702000);
  host.revoke('B');
  host.restart();
  assert.throws(()=>host.join('B',60));
});

function admitted(host,who,seat,until) {
  return host.join(seat,until,host.authorizeFixture(who,seat,until));
}

test('replacement after expiry cannot inherit reasons, causes, saves, receipts or private alternatives',()=>{
  const host=room();
  const original=host.participant(), successor=host.participant();
  const a=host.join('A',100), b=admitted(host,original,'B',5);
  act(a,'start');
  const old=command(b,'skip',{reason:'B_PRIVATE_MARKER'});
  const {receipt}=b.send(old);
  act(a,'step');
  act(a,'offer',plan('full',3));
  const approval=act(b,'accept',{reason:'B_PRIVATE_APPROVAL'});
  b.save('old');
  b.fork('alternative','stay',[]);
  act(a,'fast');
  assert.match(JSON.stringify(b.view()),/B_PRIVATE_MARKER/);
  assert.ok(b.view().events.some(e=>e.rule==='study'));
  function isolated(v) {
    const json=JSON.stringify(v);
    for (const marker of ['B_PRIVATE_MARKER','B_PRIVATE_APPROVAL',receipt,approval.receipt])
      assert.ok(!json.includes('"'+marker+'"'));
    assert.ok(v.events.every(e=>e.causeIds.every(c=>!c.startsWith('decision-'))));
  }
  isolated(a.view());
  host.advanceClock(5);
  for (const read of [b.view,()=>b.send(old),()=>b.restore('old'),()=>b.branch('alternative')])
    assert.throws(read,/INACTIVE/);
  const replacement=admitted(host,successor,'B',10);
  const shared=replacement.view();
  assert.equal(shared.cash,3718000);
  assert.deepEqual(shared.journal,[]);
  assert.ok(!('study' in shared));
  assert.ok(shared.events.every(e=>e.visibility==='shared'));
  assert.deepEqual(shared.months,a.view().months);
  isolated(shared);
  assert.throws(()=>replacement.restore('old'),/SAVE/);
  assert.throws(()=>replacement.branch('alternative'),/BRANCH/);
  assert.throws(()=>replacement.send(old),/STALE/);
  replacement.save('new');
  isolated(replacement.restore('new'));
  isolated(replacement.fork('mine','full',[1,2]));
  host.restart();
  assert.throws(replacement.view);
  host.join('A',90);
  const guest=host.join('B',11);
  isolated(guest.view());
  assert.throws(()=>guest.restore('new'));
  guest.leave();
  const returning=admitted(host,original,'B',20);
  assert.match(JSON.stringify(returning.view()),/B_PRIVATE_APPROVAL/);
  assert.equal(returning.view().study.minutes,300);
  assert.throws(()=>returning.send(old),/STALE/);
});

test('legacy anonymous joins are fresh participants, even after restart or an unused command',()=>{
  const {host,a,b}=setup({},5);
  const first=command(b,'skip',{reason:'anonymous-private'});
  b.send(first);
  const unused=command(b,'skip',{id:'never-sent',reason:'old-draft'});
  host.advanceClock(5);
  const next=host.join('B',20);
  assert.equal(next.view().journal.length,0);
  assert.throws(()=>next.send(unused),/STALE/);
  assert.throws(()=>next.send(first),/STALE/);
  const accepted=act(next,'skip',{id:first.id,reason:'replacement-private'});
  assert.equal(accepted.journal.length,1);
  assert.doesNotMatch(JSON.stringify(accepted),/anonymous-private/);
  next.save('mine');
  host.restart();
  assert.throws(a.view);
  host.join('A',100);
  const fresh=host.join('B',25);
  assert.equal(fresh.view().journal.length,0);
  assert.throws(()=>fresh.restore('mine'));
  assert.doesNotMatch(JSON.stringify(fresh.view()),/replacement-private/);
});

test('fresh fixture grants bind participant, room, seat, expiry and assignment, never a client field',()=>{
  const host=room(), other=room();
  const person=host.participant();
  const grant=host.authorizeFixture(person,'A',10);
  assert.throws(()=>other.join('A',10,grant));
  assert.throws(()=>host.join('B',10,grant));
  assert.throws(()=>host.join('A',11,grant));
  assert.throws(()=>host.join('A',10,{...grant}));
  const a=host.join('A',10,grant);
  assert.throws(()=>admitted(host,person,'B',15));
  const b=host.join('B',30);
  act(a,'start',{reason:'A-first'});
  assert.throws(()=>act(a,'skip',{owner:'A'}),/FIELDS/);
  assert.doesNotMatch(JSON.stringify(b.view()),/A-first/);
  a.save('first');
  host.restart();
  assert.throws(()=>host.join('A',10,grant));
  const returned=admitted(host,person,'A',20);
  assert.match(JSON.stringify(returned.view()),/A-first/);
  assert.throws(()=>returned.restore('first'));
  host.join('B',25);
  returned.leave();
  const outsider=host.join('A',22);
  assert.doesNotMatch(JSON.stringify(outsider.view()),/A-first/);
  const stale=host.authorizeFixture(person,'A',24);
  host.revoke('A');
  host.restart();
  assert.throws(()=>host.join('A',24,stale));
  assert.throws(()=>outsider.restore('first'));
});

test('restart cannot probe a private save name or silently inherit an approved budget',()=>{
  const {host,a,b}=setup();
  act(a,'step');
  act(a,'offer',plan());
  b.save('previous-private-name');
  host.restart();
  const nextA=host.join('A',100), nextB=host.join('B',100);
  assert.throws(()=>nextB.restore('previous-private-name'),/SAVE/);
  assert.equal(nextB.restore('waiting').phase,'WAITING_CONSENT');
  assert.equal(nextB.view().study,undefined);
  act(nextB,'accept');
  host.restart();
  const replacement=host.join('A',200);
  host.join('B',200);
  assert.equal(replacement.view().proposal,null);
  assert.throws(()=>act(replacement,'fast'));
  assert.equal(replacement.view().cash,3250000);
});

test('a new seat grant cannot carry study events across roles or replay another seat command',()=>{
  const host=room(), who=host.participant();
  const a=host.join('A',30), b=admitted(host,who,'B',10);
  act(a,'start');
  const draft=command(b,'skip',{reason:'private-draft'});
  assert.throws(()=>a.send(draft),/STALE/);
  act(a,'step');
  act(a,'offer',plan('full',3));
  act(b,'accept',{reason:'private-B'});
  act(a,'fast');
  assert.ok(b.view().events.some(e=>e.visibility==='private'));
  a.leave();
  b.leave();
  const switched=admitted(host,who,'A',40);
  host.join('B',40);
  assert.doesNotMatch(JSON.stringify(switched.view()),/private-B|study|private-draft/);
  assert.equal(switched.view().cash,3718000);
});

function quoteRoom() {
  const pair=setup({scenario:'F03',seed:42});
  const opened=act(pair.a,'fast');
  assert.deepEqual(opened.spec.templates,['RB-02@1','RB-06@1']);
  assert.equal(opened.cash,3250000);
  assert.equal(opened.month,1);
  return pair;
}

test('F03 a revised quote invalidates prior consent, receipts and unsettled spending',()=>{
  const {a,b}=quoteRoom();
  act(a,'offer',{...plan(),price:8000});
  const approved=command(b,'accept');
  b.send(approved);
  b.save('original');
  const stale=command(a,'fast');
  const update=command(a,'offer',{...plan(),price:10000,id:'updated'});
  const pending=a.send(update);
  assert.equal(pending.phase,'WAITING_CONSENT');
  assert.equal(pending.proposal.transport,80000);
  assert.equal(pending.cash,3250000);
  assert.equal(pending.months.length,1);
  assert.equal(a.send(update).revision,pending.revision);
  assert.throws(()=>a.send({...update,price:6000}),/ID_CONFLICT/);
  assert.throws(()=>a.send(stale),/STALE/);
  assert.equal(b.send(approved).proposal.status,'NEEDS_CONSENT');
  assert.equal(b.restore('original').proposal.price,8000);
  assert.equal(b.view().proposal.price,10000);
  assert.throws(()=>act(a,'fast'));
  act(b,'accept');
  const result=act(a,'fast');
  assert.equal(result.cash,3670000);
  assert.deepEqual(result.months.map(m=>m.price),[null,10000,10000]);
  assert.equal(result.events.filter(e=>e.rule==='start-arrangement').length,1);
  assert.equal(result.events.filter(e=>e.rule==='settle').length,3);
  assert.equal(result.journal.find(e=>e.ref===pending.receipt).before.terms.price,8000);
  a.save('repriced');
  assert.deepEqual(a.restore('repriced').months,result.months);
});

test('F03 fixed fixtures and quote types fail closed, counteroffers need fresh agreement',()=>{
  const {a:fixed}=setup();
  act(fixed,'step');
  assert.throws(()=>act(fixed,'offer',{...plan(),price:6000}),/QUOTE/);
  act(fixed,'offer',{...plan(),price:8000});
  const {a,b}=quoteRoom();
  const original=a.view();
  for (const price of [0,-1,60,6000.5,7000,9000,'8000',null,NaN,Infinity]) {
    assert.throws(()=>act(a,'offer',{...plan(),price}),/QUOTE/);
    assert.throws(()=>a.fork('invalid','full',[],price));
  }
  assert.deepEqual(a.view(),original);
  act(a,'offer',{...plan(),price:6000});
  act(b,'reject');
  assert.throws(()=>act(b,'accept'));
  assert.throws(()=>act(a,'fast'));
  act(a,'offer',{...plan(),price:6000});
  assert.equal(act(b,'counter',plan('full',3)).proposal.price,6000);
  assert.throws(()=>act(b,'accept'));
  assert.throws(()=>act(a,'fast'));
  act(a,'accept');
  assert.equal(act(a,'fast').cash,3746000);
});

test('F03 every quote and legal monthly cover preserves postings, replay and private time thresholds',()=>{
  const targets=new Map([[6000,[3734000,3746000]],[8000,[3702000,3718000]],[10000,[3670000,3690000]]]);
  for (const [price,balances] of targets) {
    for(let count=0;count<=8;count++) {
      const {a,b}=quoteRoom();
      const terms={...plan('full',count),price};
      act(a,'offer',terms);
      assert.equal(b.view().study.minutes,480-60*count);
      assert.equal(b.view().study.status,'NEEDS_CONSENT');
      act(b,'accept',{reason:'my-private-threshold'});
      const trial=b.fork('compare','full',terms.slots);
      assert.equal(trial.comparison,'SAME_CONDITIONS');
      assert.equal(trial.price,price);
      act(a,'step');
      const joint=act(a,'step');
      const mine=b.view();
      assert.equal(joint.cash,3830000-2*(10-count)*price);
      if(count===2 || count===3) assert.equal(joint.cash,balances[count-2]);
      assert.deepEqual(trial.months,joint.months);
      assert.deepEqual(trial.events,mine.events);
      assert.ok(joint.events.filter(e=>e.rule==='settle').every(e=>e.ownerBoard==='RB-06'));
      assert.deepEqual(joint.months.map(m=>m.transport),[0,(10-count)*price,(10-count)*price]);
      assert.equal(mine.study.possible,count<=2);
      assert.equal(mine.review.timeTradeoff.extraTransportForThreshold,2*price*Math.max(0,count-2));
      assert.doesNotMatch(JSON.stringify(joint),/study|timeTradeoff|my-private-threshold|ECR-PC/);
      b.save('closed');
      assert.deepEqual(b.restore('closed').review,mine.review);
      assert.deepEqual(b.restore('closed').events,mine.events);
    }
    assert.equal(balances[1]-balances[0],2*price);
  }
});

test('F03 changed private assumptions do not change shared quote or grant access after withdrawal',()=>{
  const {host,a,b}=quoteRoom();
  act(a,'offer',{...plan(),price:8000});
  act(b,'accept');
  const before=a.view();
  const trial=a.fork('test','full',[1,2,3],10000);
  const mine=b.fork('test','full',[1,2,3],10000);
  assert.equal(mine.comparison,'NEW_SCENARIO');
  assert.equal(mine.referencePrice,8000);
  assert.equal(trial.cash,3690000);
  assert.equal(mine.cash,trial.cash);
  assert.equal(mine.study.minutes,300);
  assert.equal(mine.study.possible,false);
  assert.doesNotMatch(JSON.stringify(trial),/study|timeTradeoff|ECR-PC/);
  assert.deepEqual(a.view(),before);
  assert.equal(act(a,'fast').cash,3702000);
  b.save('final');
  host.revoke('B');
  host.restart();
  assert.throws(()=>b.restore('final'));
  assert.throws(()=>b.branch('test'));
  assert.throws(()=>host.join('B',200));
});

test('R13B editorial priority never grants runtime or assessment access',()=>{
  const index=teachingIndex();
  assert.equal(new Set(index.map(c=>c.id+'-'+c.cardId)).size,480);
  assert.ok(index.every(c=>c.approval==='PENDING' && !c.enabled));
  for (const [priority,total] of [['FIRST',12],['CONDITIONAL',78],['STANDARD',390]])
    assert.equal(index.filter(c=>c.priority===priority).length,total);
  assert.ok(index.filter(c=>c.priority==='FIRST').every(c=>['RB-02','RB-06'].includes(c.id)));
});

test('F03 renewed participants replay the last confirmed quote, and a replacement needs a new agreement',()=>{
  const host=room({scenario:'F03'});
  const first=host.participant(), second=host.participant();
  const a=admitted(host,first,'A',100), b=admitted(host,second,'B',50);
  act(a,'start');
  act(a,'step');
  act(a,'offer',{...plan(),price:10000});
  act(b,'accept');
  act(a,'offer',{...plan(),price:6000});
  const approval=command(b,'accept',{reason:'B-quote-private'});
  b.send(approval);
  host.restart();
  const x=admitted(host,first,'A',100), y=admitted(host,second,'B',10);
  assert.throws(()=>y.send(approval),/STALE/);
  assert.equal(x.view().proposal.price,6000);
  assert.equal(x.view().proposal.status,'APPROVED');
  assert.equal(y.fork('prior','full',[1,2]).cash,3734000);
  assert.equal(y.fork('standard','full',[1,2],8000).comparison,'NEW_SCENARIO');
  host.advanceClock(10);
  const next=host.join('B',20);
  assert.equal(next.view().proposal,null);
  assert.throws(()=>next.branch('prior'));
  assert.throws(()=>next.send(approval),/STALE/);
  assert.throws(()=>act(x,'fast'));
  act(x,'offer',{...plan(),price:6000});
  act(next,'accept');
  assert.equal(act(x,'fast').cash,3734000);
  assert.doesNotMatch(JSON.stringify(next.view()),/B-quote-private/);
});

const lifeRoom={scenario:'LIFE',seed:47};
function beginLife(data={},seed=47) {
  const {a}=setup({...lifeRoom,seed,participation:'solo'});
  act(a,'form',{career:'teacher',family:'independent',...data});
  return a;
}
function priority(task) {
  return {first:task.requests.find(r=>r.due===1).job,handoff:task.availableWindow};
}
const qualify=a=>act(a,'challenge',{...priority(a.view().card.task),units:1}).card;
const practice=a=>act(a,'train',priority(a.view().card.drill)).card;
const moveLife=(a,choice='regular')=>act(a,'advance',{choice}).card;

test('F04 six occupations x five homes settle distinct obligations without changing eligibility',()=>{
  for (const [career,pay,event] of [
    ['nurse',420000,'mentorShift'],['teacher',380000,'workshop'],
    ['freelanceDesigner',450000,'milestone'],['shopkeeper',400000,'bulkOrder'],
    ['deliveryDriver',350000,'extraRoute'],['businessOperator',510000,'supplierDeal']
  ]) for (const [family,cost,free] of [
    ['independent',0,2100],['caregiver',95000,1200],['dualIncome',40000,2040],
    ['generations',70000,1800],['separated',80000,1320]
  ]) {
    const a=beginLife({career,family});
    const p=qualify(a);
    assert.deepEqual([p.career,p.attempts[0].score,p.next.salary,p.next.opportunity.event,p.free],
      [career,71,pay,event,free]);
    const first=moveLife(a);
    assert.deepEqual([first.cash,first.ledger[0].paid,first.arrears],[350000+pay-cost,150000+cost,0]);
  }
});

test('F04 incomplete, injected, conflicting and duplicate answers cannot advance twice',()=>{
  const a=beginLife();
  const valid={...priority(a.view().card.task),units:0};
  const before=a.view();
  for (const data of [{},{first:valid.first,units:1},{...valid,first:'other'},{...valid,handoff:0},
    ...[-1,1.5,31,'1',null].map(units=>({...valid,units})),{...valid,score:100}]) {
    assert.throws(()=>act(a,'challenge',data));
    assert.deepEqual(a.view(),before);
  }
  const c=command(a,'challenge',valid);
  const result=a.send(c);
  assert.deepEqual(a.send(c),result);
  assert.throws(()=>a.send({...c,units:1}),/ID_CONFLICT/);
  assert.deepEqual(result.card.attempts.map(t=>[t.score,t.eligible]),[[70,false]]);
  assert.equal(result.card.career,'classHelper');
  assert.throws(()=>act(a,'challenge',valid),/DENIED/);
  assert.equal(a.view().card.attempts.length,1);
});

test('F04 69, alternative employment, remedial exercise, retry at 71 and debt settlement',()=>{
  const a=beginLife({career:'nurse',family:'caregiver',location:'city',resources:'limited'});
  const answer=priority(a.view().card.task);
  const p=act(a,'challenge',{...answer,handoff:answer.handoff%3+1,units:29}).card;
  assert.deepEqual([p.attempts[0].score,p.career,p.phase],[69,'wardAssistant','PRACTICE']);
  assert.throws(()=>act(a,'train',{...priority(p.drill),first:'bad'}),/REVIEW/);
  assert.deepEqual(a.view().card,p);
  const q=practice(a);
  assert.deepEqual([q.month,q.skill,q.cash,q.arrears,q.ledger[0].earned],[1,2,0,5000,210000]);
  const r=qualify(a);
  assert.deepEqual(r.attempts[1].breakdown,{priority:40,scheduled:1,handoff:30});
  assert.deepEqual([r.career,r.attempts[1].score,r.month],['nurse',71,1]);
  const end=moveLife(a);
  assert.deepEqual([end.cash,end.ledger[1].carry,end.arrears],[100000,5000,0]);
});

test('F05 same age and world produce occupation-specific actions and postings',()=>{
  for (const [career,event,other,end] of [['teacher','workshop','mentorShift',766000],
    ['nurse','mentorShift','workshop',812000]]) {
    const a=beginLife({career,education:'degree'});
    const p=qualify(a);
    assert.deepEqual([p.age,p.world,p.next.choices],[24,'stable',['regular',event,'study']]);
    assert.throws(()=>moveLife(a,other),/UNAVAILABLE/);
    assert.equal(moveLife(a,event).cash,end);
  }
});

test('F06 equal pay, care time, support and foregone workshop',()=>{
  for (const [family,support,free,end] of [['independent','none',1920,660000],
    ['caregiver','none',780,565000],['caregiver','available',1020,565000]]) {
    const a=beginLife({family,support,education:'diploma',location:'city'});
    const p=qualify(a);
    assert.deepEqual([p.next.salary,p.free,p.next.opportunity.blocked],[380000,free,free<960?['TIME']:[]]);
    if (free<960) assert.throws(()=>moveLife(a,'workshop'));
    assert.equal(moveLife(a).cash,end);
    if (free>=960) assert.equal(moveLife(a,'workshop').cash,2*end-500000+36000);
  }
});

test('F07 twelve months of education, skill and choice differences in one family',()=>{
  for (const [education,skill,study,bonus,end] of [['foundation',1,0,0,4100000],
    ['degree',1,0,12,5060000],['foundation',1,2,10,4780000],['foundation',3,0,12,5060000]]) {
    const a=beginLife({career:'freelanceDesigner',education,skill});
    let p=qualify(a);
    if (p.skill===1 && education==='foundation') assert.deepEqual(p.next.opportunity.blocked,['SKILL']);
    for(let i=0;i<12;i++) p=moveLife(a,i<study?'study':bonus?'milestone':'regular');
    assert.deepEqual([p.age,p.cash,p.training,p.skill],[25,end,study,skill+study]);
    assert.deepEqual(act(a,'goal',{goal:'skill'}).card.goal,{id:'skill',current:skill+study,target:4,reached:false});
  }
});

test('F08 same downturn reaches income, essentials and reserves through different paths',()=>{
  for (const [career,family,location,resources,loss,surcharge,cash] of [
    ['nurse','independent','town','buffered',21000,15000,1974000],
    ['shopkeeper','caregiver','city','limited',120000,31500,203500],
    ['shopkeeper','caregiver','city','buffered',120000,31500,1303500]
  ]) {
    const a=beginLife({career,family,location,resources,world:'downturn',education:'degree'});
    qualify(a);
    assert.equal(moveLife(a).next.shock,false);
    const forecast=moveLife(a).next;
    assert.equal(forecast.opportunity.blocked.includes('DEMAND'),career==='shopkeeper');
    const p=moveLife(a);
    const row=p.ledger[2];
    assert.deepEqual([row.loss,row.surcharge,p.cash,p.next.shock],[loss,surcharge,cash,false]);
  }
});

test('F09 career transition preserves ledger and qualifications across unpaid training',()=>{
  const a=beginLife();
  qualify(a);
  const first=moveLife(a);
  assert.throws(()=>act(a,'transition',{career:'teacher'}));
  act(a,'transition',{career:'freelanceDesigner'});
  assert.throws(()=>moveLife(a));
  const p=practice(a);
  assert.deepEqual([p.ledger[1].earned,p.ledger[1].tuition,p.cash],[0,60000,520000]);
  qualify(a);
  const q=moveLife(a);
  assert.deepEqual(q.qualifications,['teacher','freelanceDesigner']);
  assert.deepEqual(q.ledger[0],first.ledger[0]);
  assert.deepEqual([q.month,q.cash,q.skill,q.attempts.length],[3,820000,2,2]);
  while (a.view().card.month<36) moveLife(a);
  assert.equal(a.view().card.phase,'COMPLETE');
  assert.throws(()=>moveLife(a),/DENIED/);
});

test('F10 private identity, scores, history, replay and assignment replacement',()=>{
  const host=room(lifeRoom), owner=host.participant();
  const a=host.join('A',100), b=admitted(host,owner,'B',5);
  act(a,'start');
  act(b,'form',{career:'businessOperator',skill:4,reason:'private-formation'});
  qualify(b);
  moveLife(b,'regular');
  b.save('identity');
  const old=b.view();
  const pending=command(b,'advance',{choice:'regular'});
  assert.deepEqual(b.restore('identity').card,old.card);
  assert.throws(()=>b.fork('x','stay',[]));
  assert.equal(a.view().card,null);
  assert.doesNotMatch(JSON.stringify(a.view()),/private-formation|businessOperator|capacityCheck|score/);
  host.advanceClock(5);
  assert.throws(()=>b.view(),/INACTIVE/);
  const other=host.join('B',30);
  assert.throws(()=>other.send(pending),/STALE/);
  assert.throws(()=>other.restore('identity'),/SAVE/);
  assert.deepEqual([other.view().card,other.view().journal],[null,[]]);
  const receipt=act(other,'form',{career:'teacher'});
  assert.doesNotMatch(JSON.stringify(receipt),/private-formation|businessOperator|capacityCheck/);
  assert.deepEqual(receipt.card.attempts,[]);
  host.restart();
  assert.throws(()=>other.view());
  const returned=admitted(host,owner,'B',40);
  assert.deepEqual(returned.view().card,old.card);
  assert.deepEqual(returned.view().journal,old.journal);
  assert.throws(()=>returned.restore('identity'));
});

test('F10 reproducible generated family, task and history, no profile or teaching activation',()=>{
  function run(seed) {
    const {a}=setup({...lifeRoom,seed});
    for(const key of ['profile','iq','personality','gender','subject','account','owner'])
      assert.throws(()=>act(a,'form',{career:'nurse',[key]:1}),/FIELDS/);
    act(a,'form',{career:'nurse',location:'remote'});
    qualify(a);
    moveLife(a);
    return a.view();
  }
  const x=run(47);
  assert.deepEqual(run(47),x);
  assert.equal(x.spec.version,'R13C.1');
  assert.equal(x.card.living,125000);
  assert.equal(new Set(Array.from({length:32},(_,i)=>run(i).card.family)).size,5);
  assert.deepEqual(x.card.links.teaching,[]);
  assert.equal(x.card.links.assessment,'UNKNOWN');
  assert.equal(teachingIndex().filter(c=>c.enabled).length,0);
  for(const mode of ['HYBRID','REALITY_BASED']) assert.throws(()=>room({...lifeRoom,mode}));
});

import {generationFixture} from '../scripts/lib/reality-simulator/engine.mjs';

function wire(a,type,data={}) {
  return {...command(a,type,data),version:'R13D.1'};
}
const play=(a,type,data)=>a.send(wire(a,type,data));
const shop=(g,type,data)=>g.host.merchant({...wire(g.a,type,data),rev:g.host.merchantRevision()});
function character(a,career='nurse',extra={}) {
  play(a,'form',{career,family:'independent',...extra});
  return play(a,'challenge',{...priority(a.view().card.task),units:1});
}
function game(sample={},pair=false,seed=9) {
  const host=generationFixture({participation:pair?'pair':'solo',seed},sample);
  const who=host.participant(), second=host.participant();
  const a=admitted(host,who,'A',100), b=pair?admitted(host,second,'B',50):null;
  play(a,'start');
  character(a);
  if (b) character(b,'freelanceDesigner',{goal:'skill'});
  return {host,a,b,who,second};
}
function walk(g,steps=1,manual=false) {
  const {a,b}=g;
  play(a,'roll');
  play(a,'plan',{steps});
  if (b) play(b,'plan',{steps});
  do play(a,manual?'tick':'travel'); while(a.view().stage==='MOVE');
  return a.view();
}
function land(g,choice='rest') {
  play(g.a,'act',{choice});
  if (g.b) play(g.b,'act',{choice});
}
function pass(g,mode='keep',answer='accept',via='community') {
  for (const a of [g.a,g.b].filter(Boolean)) {
    play(a,'give',{mode,via});
    play(a,'receive',{mode:answer});
  }
  character(g.a);
  if (g.b) character(g.b,'freelanceDesigner',{goal:'skill'});
}

test('F11 every 6x6 move, injected dice and malformed versions',()=>{
  for(let face=1;face<=6;face++) for(let steps=1;steps<=6;steps++) {
    const {a}=game({dice:[face]});
    const roll=play(a,'roll');
    assert.equal(roll.category,['industry','community','learning'][Math.floor((face-1)/2)]);
    if (steps<=Math.min(5,face)) assert.equal(play(a,'plan',{steps}).remaining,steps*12);
    else assert.throws(()=>play(a,'plan',{steps}),/STEPS/);
  }
  const {a}=game();
  assert.throws(()=>room({scenario:'FOUR_GENERATIONS',dice:[6]}));
  assert.throws(()=>room({scenario:'FOUR_GENERATIONS',mode:'HYBRID'}));
  assert.throws(()=>play(a,'roll',{face:6}));
  assert.throws(()=>a.send({...wire(a,'roll'),version:'R13C.1'}));
  for(const d of [-1,0,7,NaN,1.5,'1']) assert.throws(()=>generationFixture({},{dice:[d]}));
  play(a,'roll');
  const before=a.view();
  for(const steps of [-1,0,7,NaN,1.5,'1',Number.MAX_SAFE_INTEGER])
    assert.throws(()=>play(a,'plan',{steps}));
  assert.deepEqual(a.view(),before);
});

test('F12 18/30 stops cancel residual steps, preserve calendar remainder, and require both votes',()=>{
  const g=game({dice:[6,4,1],stops:[30,18]},true);
  for(const m of [18,30]) {
    const v=walk(g,4);
    assert.deepEqual([v.month,v.remainder,v.remaining,v.position,v.stage],[m,6,0,Math.floor(m/12),'STOP']);
    play(g.a,'respond',{choice:'refuse'});
    assert.throws(()=>play(g.a,'roll'));
    g.b.save('review');
    play(g.b,'pause');
    g.host.advanceClock(4);
    assert.equal(g.b.view().month,m);
    assert.throws(()=>play(g.a,'travel'));
    play(g.b,'resume');
    assert.equal(g.b.restore('review').stage,'STOP');
    play(g.b,'respond',{choice:'assist'});
    assert.equal(g.a.audit().length,m);
  }
  assert.equal(walk(g).month,42);
  assert.deepEqual(g.a.view().events.map(e=>e.month),[18,30]);
});

test('F13 same clock and world, different career costs, private comparisons have no effect',()=>{
  const g=game({dice:[1,2]},true);
  const before=walk(g);
  const b=g.b.view();
  assert.deepEqual([b.ageMonths,b.chapter],[before.ageMonths,before.chapter]);
  assert.throws(()=>g.a.compare('reschedule'));
  const preview=g.a.compare('swapShift');
  assert.equal(preview.assumption,'PRIVATE_HYPOTHESIS');
  assert.equal(preview.card.time,2040);
  assert.deepEqual(g.a.view(),before);
  assert.deepEqual(g.b.view(),b);
  play(g.a,'act',{choice:'swapShift'});
  assert.throws(()=>play(g.a,'act',{choice:'rest'}));
  play(g.b,'act',{choice:'reschedule'});
  assert.equal(g.b.view().card.time,1920);
  assert.equal(g.a.view().card.decisions[0].cash,2400);
  assert.equal(g.a.view().card.decisions[0].alternative,'rest');
  assert.equal(play(g.a,'roll').face,2);
});

test('F14–F15 tuition is isolated and charged once, confirmed support or outsourcing closes 360 minutes',()=>{
  const g=game({dice:[5,4,6]});
  const salary=walk(g).card.cash;
  const request=wire(g.a,'act',{choice:'enrol'});
  const result=g.a.send(request);
  assert.deepEqual(g.a.send(request),result);
  assert.equal(result.card.lesson.cash,240000);
  assert.equal(result.card.cash,salary);
  assert.throws(()=>g.a.send({...request,choice:'rest'}),/ID_CONFLICT/);
  walk(g,3);
  land(g,'coupon');
  walk(g,5);
  const trial=g.a.compare('outsource');
  assert.deepEqual(trial.card.lesson.periods.map(p=>[p.gap,p.minutes]),[[360,1800],[360,1800]]);
  assert.equal(trial.card.lesson.cash,228000);
  land(g,'rest');
  assert.equal(g.a.view().card.lesson.cash,240000);
});

test('F16 roll checkpoint, restart, expiry, stale grants, board wrap and opportunity deduplication',()=>{
  const g=game({dice:Array(15).fill(1)});
  const roll=wire(g.a,'roll');
  g.a.send(roll);
  g.a.save('after');
  assert.equal(g.a.restore('after').face,1);
  assert.equal(g.a.restore('after').turn,1);
  assert.throws(()=>play(g.a,'roll'));
  g.host.restart();
  assert.throws(()=>g.a.audit());
  g.a=admitted(g.host,g.who,'A',120);
  assert.equal(g.a.view().face,1);
  assert.throws(()=>g.a.send(roll));
  play(g.a,'plan',{steps:1});
  play(g.a,'travel');
  land(g,'swapShift');
  for(let i=0;i<11;i++){walk(g); land(g);}
  const again=walk(g);
  assert.deepEqual([again.position,again.chapterMonth],[1,156]);
  assert.ok(!again.card.actions.includes('swapShift'));
  g.host.advanceClock(120);
  assert.throws(()=>g.a.compare('rest'));
  assert.throws(()=>g.a.view());
});

test('F17 joint movement waits, early stop stays incomplete, monthly retirement postings settle once',()=>{
  const g=game({span:18,dice:[5]},true);
  play(g.a,'roll');
  play(g.a,'plan',{steps:2});
  assert.throws(()=>play(g.b,'plan',{steps:1}));
  assert.throws(()=>play(g.a,'travel'));
  play(g.b,'plan',{steps:2});
  const last=play(g.a,'travel');
  assert.equal(last.stage,'RETIRE');
  g.a.save('retire');
  play(g.a,'give',{mode:'keep',via:'relative'});
  play(g.a,'receive',{mode:'accept'});
  assert.equal(g.a.restore('retire').month,18);
  assert.equal(g.a.audit().length,18);
  assert.equal(g.a.view().generation,1);
  assert.throws(()=>play(g.a,'roll'));
  assert.equal(play(g.b,'end').complete,false);
  assert.throws(()=>play(g.a,'travel'));
});

test('F18–F19 same dice, distinct routes and a single action at age thirty',()=>{
  for(const [steps,actions,budget,applied] of [
    [[1,3,5,1],['enrol','coupon','outsource','apply'],228000,true],
    [[1,3,4,1,1],['enrol','help','coupon','coupon','apply'],240000,true],
    [[1,3,5,1],['enrol','help','coupon','coupon'],240000,false]
  ]) {
    const g=game({dice:[5,4,6,2,1]});
    steps.forEach((n,i)=>{walk(g,n);land(g,actions[i]);});
    const v=g.a.view(), l=v.card.lesson;
    assert.deepEqual([v.ageMonths,l.periods.length,l.cash,l.applied,l.admitted],[360,2,budget,applied,false]);
    assert.throws(()=>play(g.a,'act',{choice:'apply'}));
  }
});

function toPort(span=24) {
  const g=game({span,dice:[5,5,5,2,2]},true);
  for(let i=0;i<2;i++) {
    assert.equal(walk(g,2).stage,'RETIRE');
    pass(g);
  }
  const v=walk(g,2);
  assert.deepEqual([v.generation,v.chapterMonth,v.stage,v.events.at(-1).procurement],[3,18,'PORT','local']);
  return g;
}
function tender(g,route,price,slot=1) {
  play(g[route==='B'?'b':'a'],'bid',{route,price,slot});
  shop(g,'select',{route});
  return {contract:g.a.view().market.contract.version};
}
function sign(g,terms,driver) {
  play(driver,'release',terms);
  play(driver,'agree',terms);
}
test('East Coast: bids, isolated six accounts, private training windows and delayed invoice',()=>{
  for(const [route,price,shop18,shop19,aa,bb,ta,tb] of [
    ['A',18000,62000,104000,26000,20000,1800,2040],
    ['B',16000,64000,106000,20000,24000,2160,1680],
    ['relay',20000,60000,102000,24000,24000,1980,1860]
  ]) {
    const g=toPort();
    const {a,b}=g;
    assert.deepEqual([a.view().card.goal.id,b.view().card.goal.id],['reserve','skill']);
    const privateCash=a.view().card.cash;
    const terms=tender(g,route,price);
    assert.throws(()=>shop(g,'dispatch',terms));
    shop(g,'agree',terms);
    for(const driver of route==='relay'?[a,b]:route==='A'?[a]:[b]) {
      assert.throws(()=>play(driver,'agree',terms),/OLD_COMMITMENT/);
      assert.throws(()=>shop(g,'dispatch',terms));
      sign(g,terms,driver);
    }
    assert.throws(()=>play(a,'dispatch',terms));
    const dispatch=wire(a,'dispatch',terms);
    g.host.merchant(dispatch);
    const v=a.view(), w=b.view();
    g.host.merchant(dispatch);
    assert.deepEqual(a.view(),v);
    assert.deepEqual(v.market.cash,{shop:shop18,A:aa,B:bb,customer:42000,supplier:20000,fuel:12000});
    assert.equal(v.market.receivable,42000);
    assert.equal(v.card.cash,privateCash);
    assert.deepEqual([v.card.trainingWindow.left,w.card.trainingWindow.left],[ta,tb]);
    assert.equal(w.card.trainingWindow.canApply,tb>=1800);
    assert.equal(w.card.trainingWindow.admitted,false);
    assert.doesNotMatch(JSON.stringify([v.events,v.market]),/trainingWindow|canApply|1680|1800(?!0)/);
    a.save('shipment');
    play(a,'roll');play(a,'plan',{steps:1});play(b,'plan',{steps:1});
    const m=play(a,'tick').market;
    assert.deepEqual([m.cash.shop,m.cash.customer,m.receivable],[shop19,0,0]);
    assert.equal(Object.values(m.cash).reduce((n,x)=>n+x),182000);
    assert.equal(a.restore('shipment').market.receivable,42000);
    assert.deepEqual(play(a,'tick').market,m);
    assert.equal(a.view().events.filter(e=>e.event==='invoice-paid').length,1);
    assert.equal(a.view().market.records.filter(r=>r.from==='customer').length,1);
  }
});

test('East Coast: refusals, competition, revised terms, expiry, rollback and no deal',()=>{
  const g=toPort();
  const {a,b}=g;
  const opening=a.view().market.cash;
  for (const driver of [a,b]) play(driver,'decline');
  const first=tender(g,'relay',20000);
  sign(g,first,a);
  play(b,'decline');
  assert.throws(()=>shop(g,'dispatch',first));
  play(a,'bid',{route:'A',price:18000,slot:1});
  play(b,'bid',{route:'B',price:16000,slot:1});
  assert.deepEqual(Object.keys(a.view().market.offers),['A','B']);
  shop(g,'select',{route:'A'});
  const selected={contract:a.view().market.contract.version};
  sign(g,selected,a);
  shop(g,'select',{route:'B'});
  assert.throws(()=>shop(g,'dispatch',selected));
  const revised=tender(g,'B',17000,2);
  play(b,'agree',revised);
  const changed=tender(g,'B',17000,1);
  assert.throws(()=>play(b,'agree',revised));
  assert.throws(()=>play(b,'agree',changed));
  sign(g,changed,b);
  const costly=tender(g,'relay',100000);
  shop(g,'agree',costly);
  sign(g,costly,a);sign(g,costly,b);
  const before=a.view();
  assert.throws(()=>shop(g,'dispatch',costly),/FUNDS/);
  assert.deepEqual(a.view(),before);
  assert.deepEqual(a.view().market.cash,opening);
  g.host.advanceClock(50);
  assert.throws(()=>shop(g,'dispatch',costly));
  assert.throws(()=>b.view());
  g.b=admitted(g.host,g.second,'B',80);
  assert.equal(g.b.view().market.contract,null);
  assert.throws(()=>shop(g,'dispatch',costly));
  shop(g,'decline');
  assert.deepEqual(walk(g).market.cash,opening);
});

test('East Coast: retirement before chapter month 19 leaves the invoice explicitly pending',()=>{
  const g=toPort(18);
  const terms=tender(g,'A',18000);
  sign(g,terms,g.a);
  shop(g,'agree',terms);
  shop(g,'dispatch',terms);
  assert.equal(g.a.view().stage,'RETIRE');
  assert.equal(g.a.view().pending.invoice,42000);
  pass(g);
  assert.equal(g.a.view().market.cash.shop,62000);
  walk(g,2);
  assert.equal(g.a.view().pending.invoice,42000);
});

test('four generations: verified chain, refusal, adaptation, lapse and alternative inspection costs',()=>{
  for(const mode of ['keep','abandon','unverified','adapt','refuse']) {
    const g=game({span:12,dice:[1,1,1,1]});
    for(let i=0;i<3;i++) {
      walk(g);
      const middle=i===1;
      pass(g,middle && mode!=='refuse'?mode:'keep',middle && mode==='refuse'?'refuse':'accept',
        ['relative','apprentice','community'][i]);
    }
    const a=g.a, p=a.view().card;
    assert.equal(p.inspection,undefined);
    assert.equal(p.lesson.cash,300000);
    if (mode==='keep') {
      assert.equal(p.book.history.length,3);
      assert.equal(play(a,'inspect',{choice:'verify'}).card.inspection.evidence,p.book.id);
    } else {
      assert.throws(()=>play(a,'inspect',{choice:'verify'}),/NO_EVIDENCE/);
      const choice=mode==='adapt'?'ask':'sample';
      assert.equal(play(a,'inspect',{choice}).card.cash,p.cash-(choice==='ask'?2000:6000));
    }
    assert.throws(()=>play(a,'inspect',{choice:'ask'}));
    assert.equal(walk(g).complete,true);
  }
});

test('four generations: replacement cannot inherit card, book, checkpoint, votes or ledger',()=>{
  const g=game({span:12},true);
  walk(g);
  const b=g.b;
  const oldBook=b.view().card.book.id;
  b.save('old');
  const stale=wire(b,'give',{mode:'keep',via:'relative'});
  play(g.a,'give',{mode:'keep',via:'apprentice'});
  g.host.advanceClock(50);
  assert.throws(()=>play(g.a,'receive',{mode:'accept'}));
  const replacement=g.host.join('B',90);
  assert.deepEqual([replacement.view().card,replacement.audit()],[null,[]]);
  assert.throws(()=>replacement.restore('old'));
  assert.throws(()=>replacement.send(stale));
  assert.throws(()=>b.audit());
  character(replacement,'teacher');
  assert.ok(oldBook);
  assert.equal(replacement.view().card.book,null);
  assert.equal(replacement.view().card.cash,500000);
  assert.deepEqual(replacement.audit(),[]);
  g.host.revoke('B');
  assert.throws(()=>replacement.view());
  assert.throws(()=>play(g.a,'give',{mode:'keep',via:'community'}));
});

function journeyRun(seed,policy,manual=false) {
  const g=game({},false,seed), a=g.a;
  let count=0,energy=0,goals=0,balances=0,pending=0;
  while(!a.view().complete) {
    const face=play(a,'roll').limit;
    const v=a.view();
    const steps=policy==='min'?1:policy==='max'?face:Math.min(face,12-v.position);
    play(a,'plan',{steps});
    do {
      const now=play(a,manual?'tick':'travel');
      if (manual && [35,36,37].includes(now.month)) assert.equal(now.card.month,now.month);
    } while (a.view().stage==='MOVE');
    if (a.view().stage==='LAND') {
      const options=a.view().card.actions;
      land(g,options.includes('swapShift')?'swapShift':'rest');
      count++;
    }
    if (a.view().stage==='PORT') shop(g,'decline');
    const state=a.view();
    if (state.stage==='RETIRE'||state.complete) {
      assert.equal(state.ageMonths,720);
      energy+=state.card.energy;
      balances+=state.card.cash;
      goals+=Number(state.card.goal.reached);
      pending+=Number(state.pending.invoice>0);
      if (!state.complete) pass(g);
    }
  }
  return {ledger:a.audit(),view:a.view(),summary:{seed,policy,count,balances,energy,goals,pending}};
}
test('1920 months use the same postings, event order and private result under monthly and fast travel',()=>{
  const fast=journeyRun(47,'max'), slow=journeyRun(47,'max',true);
  assert.equal(fast.ledger.length,1920);
  assert.ok(fast.ledger.every((r,i)=>r.month===i+1 && r.end===r.start+r.income-r.paid));
  assert.deepEqual(fast.ledger,slow.ledger);
  const result=({revision,...visible})=>visible;
  assert.deepEqual(result(fast.view),result(slow.view));
  assert.deepEqual(['retire','handover','finish'].map(key=>fast.view.events.filter(e=>e.event===key).length),[4,3,1]);
  assert.deepEqual([fast.view.month,fast.view.generation,fast.view.remaining],[1920,4,0]);
});
test('same seeds, three movement policies, four retirement summaries',()=>{
  for(const seed of [7,47,101]) {
    const results=['min','max','target'].map(strategy=>journeyRun(seed,strategy).summary);
    assert.ok(results[0].count>results[1].count);
    assert.ok(results.every(r=>r.pending===0 && r.energy>=0 && r.goals===4));
    console.log('R13D balance',JSON.stringify(results));
  }
});

test('only the trusted harness can advance a tender and every contract revision needs fresh votes',()=>{
  const g=toPort();
  const {a,b}=g;
  for (const price of [0,-200,1.5,20001,Number.MAX_SAFE_INTEGER,'20000'])
    assert.throws(()=>play(a,'bid',{route:'relay',price,slot:1}));
  play(a,'decline');
  play(b,'decline');
  const one=tender(g,'relay',20000);
  sign(g,one,a);
  sign(g,one,b);
  shop(g,'agree',one);
  const two=tender(g,'relay',22000);
  assert.throws(()=>shop(g,'dispatch',one));
  assert.deepEqual(a.view().market.contract.agreed,[]);
  assert.throws(()=>shop(g,'dispatch',two));
  const three=tender(g,'relay',20000,2);
  play(a,'agree',three);
  play(b,'agree',three);
  assert.throws(()=>shop(g,'dispatch',three));
  shop(g,'agree',three);
  shop(g,'dispatch',three);
  assert.equal(a.view().market.cash.shop,60000);
  a.save('closed-order');
  g.host.restart();
  assert.throws(()=>b.view());
  g.a=admitted(g.host,g.who,'A',110);
  g.b=admitted(g.host,g.second,'B',90);
  assert.throws(()=>g.a.restore('closed-order'));
  assert.deepEqual(g.a.view().card.trainingWindow,{available:2160,used:180,left:1980,canApply:true,admitted:false});
  assert.doesNotMatch(JSON.stringify(g.a.view()),/1860|freelanceDesigner/);
  assert.doesNotMatch(JSON.stringify(g.b.view()),/1980|nurse/);
  walk(g);
  assert.equal(g.b.view().market.cash.shop,102000);
});

test('independent successor does not receive debt, prior skill, scores or a personal ledger',()=>{
  const host=generationFixture({participation:'solo'},{span:12});
  const a=host.join('A',100);
  play(a,'start');
  play(a,'form',{career:'nurse',skill:5,location:'city',family:'caregiver',resources:'limited'});
  play(a,'challenge',{...priority(a.view().card.task),units:0});
  walk({a});
  assert.equal(a.view().card.arrears,1160000);
  play(a,'give',{mode:'keep',via:'relative'});
  play(a,'receive',{mode:'accept'});
  const v=play(a,'form',{career:'teacher',goal:'time'});
  assert.deepEqual([v.card.skill,v.card.cash,v.card.arrears,v.card.attempts,v.card.decisions],[1,500000,0,[],[]]);
  assert.equal(v.card.goal.id,'time');
  assert.equal(a.audit().at(-1).unpaid,1160000);
  assert.throws(()=>play(a,'receive',{mode:'accept'}));
});

test('same-world previews, alternate step counts and a restart cannot move the closure',()=>{
  for(const steps of [1,2]) {
    const g=game({span:24,dice:Array(8).fill(2)},true);
    for(let gen=1;gen<=3;gen++) {
      const v=walk(g,steps);
      if (steps===1) {
        g.a.compare('rest');
        land(g);
        walk(g);
      }
      if(gen<3) pass(g);
      else {
        assert.equal(g.a.view().events.at(-1).month,66);
        assert.equal(g.a.view().stage,'PORT');
        const pending=tender(g,'A',18000);
        shop(g,'agree',pending);
        sign(g,pending,g.a);
        g.host.restart();
        g.a=admitted(g.host,g.who,'A',120);
        g.b=admitted(g.host,g.second,'B',120);
        assert.equal(g.a.view().market.contract,null);
        assert.throws(()=>shop(g,'dispatch',pending));
        shop(g,'decline');
        assert.equal(g.a.view().market.cash.shop,100000);
      }
    }
  }
});

test('normal room: no sample injection, no legacy path, deterministic full save after all handovers',()=>{
  const host=room({scenario:'FOUR_GENERATIONS',participation:'solo',seed:99});
  const who=host.participant(), a=admitted(host,who,'A',100);
  play(a,'start');
  character(a);
  assert.equal(a.view().spec.templates[0],'FOUR_GENERATIONS@1');
  assert.throws(()=>a.fork('borrow','full',[]));
  const g={host,a};
  while(!a.view().complete) {
    const limit=play(a,'roll').limit;
    play(a,'plan',{steps:limit});
    const v=play(a,'travel');
    if (v.stage==='LAND') land(g);
    if (v.stage==='PORT') shop(g,'decline');
    if (a.view().stage==='RETIRE') pass(g);
  }
  a.save('final');
  const v=a.view(), ledger=a.audit();
  assert.deepEqual(a.restore('final').events,v.events);
  host.restart();
  const again=admitted(host,who,'A',150);
  assert.deepEqual(again.audit(),ledger);
  assert.deepEqual(again.view().card,v.card);
  assert.deepEqual(again.view().events,v.events);
  assert.equal(again.view().month,1920);
  assert.throws(()=>play(again,'roll'));
});

test('crossing the same mandatory event at retirement never double-posts',()=>{
  const g=game({span:18,stops:[18],dice:[4]});
  const v=walk(g,3);
  assert.equal(v.stage,'STOP');
  assert.equal(v.remaining,0);
  g.a.save('pending');
  const c=wire(g.a,'respond',{choice:'refuse'});
  g.a.send(c);
  g.a.send(c);
  assert.equal(g.a.restore('pending').stage,'STOP');
  assert.equal(g.a.view().stage,'RETIRE');
  assert.equal(g.a.audit().length,18);
  assert.deepEqual(g.a.view().events.map(e=>e.event),['mandatory-review','retire']);
});
