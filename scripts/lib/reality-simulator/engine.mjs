import { check, catalogue } from './rulebooks.mjs';

import {lifeFields,lifeOptions,applyLife,lifeView} from './life.mjs';

import {edition,commands,journeySpec,opening,draft,applyJourney,journeyView}
  from './generations.mjs';

const four=spec=>spec.scenario==='FOUR_GENERATIONS';
const lifeVersion='R13C.1';
const lifeKey=(seat,owner)=>seat+':'+owner;
const lifeRoll=spec=>(key,sides)=>die(spec.seed,'life-'+key,sides);

const routes = {stay:[0,0], short:[20,4], full:[40,10]};
const version = 'R13B.1';
const standardPrice = 8000;
const quotes = [6000,standardPrice,10000];
const household = scenario => scenario==='F01' || scenario==='F03';
const id = value => typeof value === 'string' && /^[a-zA-Z0-9_-]{1,48}$/.test(value);
const integer = n => Number.isSafeInteger(n) && n >= 0;
const copy = structuredClone;
function fields(obj, names) {
  check(obj && Object.getPrototypeOf(obj) === Object.prototype &&
    Object.keys(obj).every(k=>names.includes(k)), 'FIELDS');
}

function die(seed, key, sides=6) {
  let n = seed;
  for (const ch of key) n = Math.imul(n ^ ch.charCodeAt(0), 16777619) >>> 0;
  return 1 + n % sides;
}

export function compileBoard(options = {}) {
  fields(options, ['runId','scenario','seed','depth','mode','participation']);
  const {runId='demo',scenario='F01',seed=1,depth='full',mode='FICTIONAL',participation='pair'} = options;
  check(id(runId) && integer(seed) && seed <= 0xffffffff && mode === 'FICTIONAL' &&
    ['quick','theme','full'].includes(depth) && ['solo','pair'].includes(participation) &&
    ['F01','F02','F03','LIFE','FOUR_GENERATIONS'].includes(scenario), 'FIXTURES_ONLY');
  if (scenario==='FOUR_GENERATIONS') return journeySpec({runId,scenario,seed,depth,mode,participation,
    currency:'MYR',unit:'sen',source:'SYNTHETIC',algorithm:'keyed-fnv1'});
  if (scenario==='LIFE') {
    return Object.freeze({version:lifeVersion,runId,scenario,seed,depth,mode,participation,
      templates:Object.freeze(['LIFE@1']),currency:'MYR',unit:'sen',horizon:36,
      source:'SYNTHETIC',algorithm:'keyed-fnv1'});
  }
  const templates = catalogue().filter(b=>b.identity.runnable &&
    (household(scenario) || b.identity.id==='RB-06')).map(b=>b.identity.id + '@' + b.identity.version);
  return Object.freeze({version,runId,scenario,seed,depth,mode,participation,
    templates:Object.freeze(templates), currency:'MYR', unit:'sen', start:3000000,
    horizon:household(scenario)?3:6, source:'SYNTHETIC', algorithm:'keyed-fnv1'});
}

function initial(spec) {
  return {spec,...(four(spec)?{j:opening()}:{}), lives:{}, branchId:'main', revision:0, month:0, cash:spec.start, arrears:0,
    phase:'READY', plan:null, pausedBy:null, log:[], ledger:[], events:[],
    queue:household(spec.scenario) ? [{month:3,rule:'income-interruption',cause:spec.scenario}] : []};
}

// Prices are per uncovered shift, in MYR sen. Only a private learning
// experiment outside the fixed F01 benchmark can override its default.
function schedule(s,cmd) {
  const price=Object.hasOwn(cmd,'price') ? cmd.price
    : cmd.type==='counter' && s.plan ? s.plan.price : standardPrice;
  if (s.spec.scenario==='F03') check(quotes.includes(price),'QUOTE');
  else if (s.branchId==='main') check(price===standardPrice,'QUOTE');
  else check(integer(price) && price>0 && price<=100000,'QUOTE');
  const {route,slots} = cmd;
  check(typeof route === 'string' && Object.hasOwn(routes,route), 'ROUTE');
  const [increase,gap] = routes[route];
  check(Array.isArray(slots) && Object.keys(slots).length===slots.length && slots.length<=8 && new Set(slots).size===slots.length &&
    slots.every(n=>integer(n) && n>=1 && n<=gap), 'TIME_CONFLICT');
  return {route,slots:[...slots].sort((a,b)=>a-b),increase,price,transport:(gap-slots.length)*price};
}

// All quantities must refer to the same simulated period. No calendar conversion.
export function timeWindow(availableMinutes, committedMinutes, required) {
  check([availableMinutes,committedMinutes,required].every(integer) &&
    committedMinutes<=availableMinutes,'TIME_CONFLICT');
  const minutes=availableMinutes-committedMinutes;
  return {minutes,required,possible:minutes>=required,missing:Math.max(0,required-minutes)};
}

function study(plan) {
  const window=timeWindow(480,60*plan.slots.length,360);
  return {...window,releaseSlots:Math.ceil(window.missing/60)};
}

// One economic posting rule for the joint account and each private life.
// Only the trusted reducer can select an account. Carry arrears exactly once.
function post(account,income,due) {
  const {cash:start,arrears:carry}=account;
  const planned=due+carry;
  const paid=Math.min(start+income,planned);
  const end=start+income-paid;
  check([start,carry,income,due,planned,paid,end].every(integer),'AMOUNT');
  account.cash=end;
  account.arrears=planned-paid;
  return {start,income,carry,planned,paid,end,unpaid:account.arrears};
}

// One tick, in stable external → schedule → settlement → goal order.
function settle(s) {
  const month = ++s.month;
  const event = (rule,ownerBoard,effects,causeIds,visibility='shared') => {
    const eventId = month + '-' + rule;
    check(!s.events.some(e=>e.eventId===eventId),'DUPLICATE');
    s.events.push({eventId,rule,ownerBoard,effects,causeIds,visibility,month,source:'SIMULATED'});
    return eventId;
  };
  const due = s.queue.filter(q=>q.month===month);
  s.queue = s.queue.filter(q=>q.month!==month);
  const causes = due.map(q=>event(q.rule,'RB-06',{active:true},[q.cause],
    q.rule==='start-arrangement'?'shared':'internal'));
  const stress = s.spec.scenario==='F02';
  const work = s.plan;
  check(stress || month===1 || work?.accepted,'CONSENT_PENDING');
  if (!stress) {
    const roll = die(s.spec.seed,month + '-location');
    causes.push(event('calendar','RB-02',{roll,location:roll<=3?'port':'station',
      slots:work?.slots ?? []},work?[work.ref]:[s.spec.scenario]));
  }
  const interruption = due.some(q=>q.rule==='income-interruption');
  const income = stress ? 0 : 600000*(100+(work?.increase ?? 0))/100 + (interruption?0:400000);
  const transport = work?.transport ?? 0;
  const totals=post(s,income,750000+transport);
  const {end,paid,unpaid}=totals;
  const posting=event('settle','RB-06',{end,paid,unpaid},[s.spec.scenario,...causes]);
  s.ledger.push({month,posting,price:work?.price ?? null,essential:750000,transport,...totals});
  if (work) event('study','RB-02',study(work),[posting],work.studyOwner);
  if (month===s.spec.horizon) s.phase='CLOSED';
}

const actions = ['start','offer','counter','accept','reject','cancel','pause','resume','step','fast','end','skip'];
function validateCommand(s,c) {
  if (four(s.spec)) {
    check(typeof c.type==='string' && Object.hasOwn(commands,c.type) &&
      c.version===edition && id(c.id) && integer(c.rev) && c.runId===s.spec.runId &&
      c.branchId===s.branchId,'COMMAND');
    fields(c,['runId','branchId','version','rev','id','type',...commands[c.type]]);
    return;
  }
  const isLife=s.spec.scenario==='LIFE' && typeof c.type==='string' && Object.hasOwn(lifeFields,c.type);
  const proposal = ['offer','counter'].includes(c.type);
  fields(c,['runId','branchId','rev','id','type','reason',...(isLife?lifeFields[c.type]:proposal?['route','slots','price']:[])]);
  check(id(c.id) && integer(c.rev) && c.runId===s.spec.runId && c.branchId===s.branchId &&
    (isLife || actions.includes(c.type)) && (c.reason===undefined || typeof c.reason==='string' && c.reason.length<=200),'COMMAND');
  if (proposal) schedule(s,c);
}

function options(s,seat,owner) {
  if (s.phase==='CLOSED') return [];
  if (s.phase==='PAUSED') return s.pausedBy===seat ? ['resume','end'] : ['end'];
  const choices = ['pause','end','skip'];
  if (s.phase==='READY') return seat==='A' ? ['start','end'] : ['end'];
  if (s.spec.scenario==='LIFE')
    return [...choices,...lifeOptions(s.lives[lifeKey(seat,owner)],s.spec.horizon)];
  if (seat==='A' && s.phase==='ACTIVE' && (s.month!==1 || s.spec.scenario==='F02' || s.plan?.accepted))
    choices.push('step','fast');
  if (s.month===1 && household(s.spec.scenario)) {
    if (seat==='A') choices.push('offer');
    if (s.plan) {
      choices.push('cancel');
      if (!s.plan.accepted && s.plan.by!==seat) {
        choices.push('accept','reject');
        if (seat==='B') choices.push('counter');
      }
    }
  }
  return choices;
}

function resolve(prev,seat,cmd,scope) {
  const {owner,assignment,studyOwner}=scope;
  validateCommand(prev,cmd);
  const old=prev.log.find(e=>e.seat===seat && e.scope.assignment===assignment && e.cmd.id===cmd.id);
  if (old) {
    check(JSON.stringify(Object.entries(old.cmd).sort())===JSON.stringify(Object.entries(cmd).sort()),'ID_CONFLICT');
    return prev;
  }
  check(cmd.rev===prev.revision,'STALE_REVISION');
  if (four(prev.spec)) {
    const s=draft(prev);
    const ref='decision-'+(++s.revision);
    applyJourney(s,seat,cmd,scope,die,post);
    s.log.push({ref,seat,scope,cmd:copy(cmd),after:{month:s.month,generation:s.j.gen}});
    return s;
  }
  const choices=options(prev,seat,owner);
  const release = cmd.type==='cancel' && cmd.id.startsWith('system-') && prev.plan && prev.month===1;
  check(release || choices.includes(cmd.type),'DENIED');
  const s=copy(prev);
  const ref=(s.branchId==='main'?'decision-':'trial-'+s.branchId+'-')+(++s.revision);
  const key=lifeKey(seat,owner);
  const life=s.spec.scenario==='LIFE';
  const summary=()=>({month:s.lives[key]?.month ?? 0,career:s.lives[key]?.career ?? null,
    phase:s.lives[key]?.phase ?? s.phase,cash:s.lives[key]?.cash ?? null,goal:s.lives[key]?.goal ?? null});
  const before=life?{...summary(),choices}:{month:s.month,cash:s.cash,phase:s.phase,choices,
    terms:s.plan && {route:s.plan.route,slots:s.plan.slots,price:s.plan.price,transport:s.plan.transport},
    excluded:actions.filter(a=>!choices.includes(a)).map(action=>({action,
      reason:s.phase==='PAUSED'?'PAUSED':s.phase==='WAITING_CONSENT'?'CONSENT_PENDING':'ROLE_OR_TURN'})),
    pending:s.plan?.transport ?? null};
  const from=s.events.length;
  switch(cmd.type) {
    case 'start': s.phase='ACTIVE'; break;
    case 'skip': break;
    case 'pause': s.pausedBy=seat; s.phase='PAUSED'; break;
    case 'resume': s.pausedBy=null; s.phase=s.plan&&!s.plan.accepted?'WAITING_CONSENT':'ACTIVE'; break;
    case 'end': s.phase='CLOSED'; break;
    case 'offer':
    case 'counter':
      s.plan={...schedule(s,cmd),by:seat,accepted:false,ref,studyOwner};
      s.phase='WAITING_CONSENT';
      break;
    case 'reject':
    case 'cancel':
      s.plan=null;
      if (!s.pausedBy) s.phase='ACTIVE';
      break;
    case 'accept':
      check(s.cash>=2*s.plan.transport,'BUDGET');
      s.plan.accepted=true;
      s.plan.studyOwner=studyOwner;
      s.queue.push({month:2,rule:'start-arrangement',cause:ref});
      s.phase='ACTIVE';
      break;
    case 'step':
    case 'fast':
      do {
        settle(s);
        if (s.month===1 && household(s.spec.scenario)) break;
      } while (cmd.type==='fast' && s.phase==='ACTIVE');
      break;
    default:
      check(life,'ACTION');
      s.lives[key]=applyLife(s.lives[key],cmd,lifeRoll(s.spec),post);
  }
  if (['offer','counter','cancel','reject'].includes(cmd.type))
    s.queue=s.queue.filter(q=>q.rule!=='start-arrangement');
  const origin=cmd.id.startsWith('system-')?'SYSTEM':cmd.type==='reject'?'REFUSAL':'CHOICE';
  s.log.push({seat,scope:{owner,assignment,studyOwner},cmd:copy(cmd),ref,before,origin,after:life?summary():{price:s.plan?.price,phase:s.phase,cash:s.cash,month:s.month},
    effects:s.events.slice(from).filter(e=>e.visibility==='shared').map(e=>e.eventId),
    delayed:s.queue.filter(q=>q.cause===ref).map(q=>q.month)});
  return s;
}

function project(s,seat,member) {
  const {spec,branchId,revision,month,cash,arrears,phase,plan}=s;
  if (four(spec)) return journeyView(s,seat,member,die);
  const visible=s.events.filter(e=>e.visibility==='shared'||(seat==='B' && e.visibility===member.owner));
  const causes=new Set([spec.scenario,...visible.map(e=>e.eventId)]);
  const own=s.log.filter(e=>e.seat===seat && e.scope.owner===member.owner);
  if (spec.scenario==='LIFE') {
    const card=lifeView(s.lives[lifeKey(seat,member.owner)],lifeRoll(spec),spec.horizon);
    if (card && phase!=='ACTIVE') card.next=card.task=card.drill=card.links.mission=null;
    return copy({spec,branchId,revision:revision+member.offset,phase,
      label:'虚构人生模拟 / Fictional life simulation',prediction:false,
      choices:options(s,seat,member.owner),card,
      journal:own.map(({ref,cmd,before,after})=>({ref,action:cmd.type,reason:cmd.reason,before,after}))});
  }
  const view={spec,branchId,revision:revision+member.offset,month,cash,arrears,phase,choices:options(s,seat),
    label:'模拟结果 / Simulation outcome',prediction:false,unknowns:['tax','interest','exchange'],
    proposal:plan && {route:plan.route,slots:plan.slots,price:plan.price,transport:plan.transport,by:plan.by,
      status:plan.accepted?'APPROVED':'NEEDS_CONSENT'},
    months:s.ledger.map(({month,posting,price,transport,paid,end,unpaid,carry,planned})=>
      ({month,posting,price,transport,paid,end,unpaid,carry,planned})),
    events:visible.map(({eventId,rule,ownerBoard,effects,causeIds,month,source,visibility})=>({
      eventId,rule,ownerBoard,effects,month,source,
      visibility:visibility==='shared'?'shared':'private',causeIds:causeIds.filter(id=>causes.has(id))
    })),
    journal:own.map(({ref,seat:by,cmd,before,after,effects,delayed,origin})=>({
      ref,by,action:cmd.type,after,effects,delayed,origin,affected:household(spec.scenario)?['RB-02','RB-06']:['RB-06'],source:'SYNTHETIC',
      before,reason:cmd.reason,route:cmd.route,slots:cmd.slots
    }))};
  if (seat==='B' && plan?.studyOwner===member.owner) view.study={...study(plan),status:!plan.accepted?'NEEDS_CONSENT':
    study(plan).possible?'AVAILABLE':month>=2?'WINDOW_MISSED':'MISSING_TIME'};
  if (phase==='CLOSED') view.review={unpaid:arrears,change:cash-spec.start,
    outstanding:plan&&!plan.accepted?'UNRESOLVED':'NONE',
    optionalAction:household(spec.scenario)?'Discuss cover':'Review reserves'};
  if (phase==='CLOSED' && view.study && plan.accepted && month===spec.horizon) {
    const {minutes,required,missing,releaseSlots}=view.study;
    view.review.timeTradeoff={minutes,required,missing,releaseSlots,
      extraTransportForThreshold:releaseSlots*plan.price*(month-1)};
  }
  return copy(view);
}

// Rebuild only from the local trusted command store, never from a client state dump.
function replay(spec,rows) {
  check(spec.version===(four(spec)?edition:spec.scenario==='LIFE'?lifeVersion:version),'VERSION');
  let state=initial(spec);
  for (const {seat,cmd,scope} of rows) {
    check(scope && integer(scope.owner) && integer(scope.assignment),'MISSING_OWNER');
    state=resolve(state,seat,cmd,scope);
  }
  return state;
}

// Test harness owns the two synthetic handles, clock and save slots. Hand out one handle per seat.
// Local fixture membership has no account, subject or server authority.
export function room(options) {
  return openRoom(compileBoard(options));
}

// Only the trusted local fixture harness may provide a short calendar or die tape.
export function generationFixture(options={},sample={}) {
  fields(sample,['span','dice','stops']);
  return openRoom(journeySpec(compileBoard({...options,scenario:'FOUR_GENERATIONS'}),sample));
}

function openRoom(spec) {
  let state=initial(spec), now=0, generation=0;
  const members=new Map(), saves=new Map(), branches=new Map();
  const solo=spec.participation==='solo';
  // Only the fixture harness can mint a participant or grant. Object identity is
  // local to this room. No caller-supplied ID, role, seat or save proves ownership.
  const participants=new WeakMap();
  let tickets=new WeakMap();
  let serial=0;
  function participant() {
    const token=Object.freeze({});
    participants.set(token,++serial);
    return token;
  }
  function authorizeFixture(token,seat,until) {
    check(participants.has(token) && ['A','B'].includes(seat) && integer(until) && until>now,'GRANT');
    const ticket=Object.freeze({});
    tickets.set(ticket,{owner:participants.get(token),seat,until,generation});
    return ticket;
  }
  // Wire revisions belong to one assignment. They never determine ownership.
  // The ledger and replay keep a common, monotonically increasing revision.
  const stride=2**32;
  let nextOffset=0;
  const scopeFor=seat=>{
    const {owner,assignment}=members.get(seat);
    return {owner,assignment,...(four(spec)?{roster:{A:members.get('A')?.owner,B:members.get('B')?.owner}}:{}),
      studyOwner:members.get('B')?.owner ?? 0};
  };
  const history=()=>state.log.map(({seat,cmd,scope})=>({seat,cmd,scope}));
  const system={owner:0,assignment:0,studyOwner:0};
  const active=seat=>members.get(seat)?.until>now && !members.get(seat).rejoin;
  const both=()=>active('A') && active('B');
  const invalidate=()=>{
    generation++;
    branches.clear();
    saves.clear();
    if (state.phase==='CLOSED') return;
    if (four(spec)) {
      state=resolve(state,'system',{...automatic(state,'detach'),version:edition},system);
      return;
    }
    if (state.month===1 && state.plan) {
      state=resolve(state,'A',automatic(state,'cancel'),system);
    }
  };
  function automatic(s,type,extra={}) {
    return {id:'system-'+s.revision,rev:s.revision,runId:spec.runId,branchId:s.branchId,type,...extra};
  }
  function join(seat,until,ticket) {
    check(['A','B'].includes(seat) && !(solo && seat==='B') && integer(until) && until>now &&
      !active(seat) && !members.get(seat)?.revoked,'SEAT');
    const prior=members.get(seat);
    const grant=tickets.get(ticket);
    if (ticket!==undefined) {
      check(grant && grant.seat===seat && grant.until===until && grant.generation===generation,'GRANT');
      tickets.delete(ticket);
    }
    const owner=grant?.owner ?? ++serial;
    check(![...members.entries()].some(([other,m])=>other!==seat && active(other) && m.owner===owner),'SEAT');
    const assignment=++serial;
    // Separate wire revisions from the deterministic reducer revision. Old,
    // even unsubmitted commands cannot be executed by a replacement handle.
    const offset=nextOffset;
    check(Number.isSafeInteger(offset+stride),'ASSIGNMENT_LIMIT');
    nextOffset+=stride;
    if (prior?.rejoin && prior.owner!==owner && state.month===1 && state.plan?.accepted)
      invalidate();
    const member={owner,assignment,until,offset,guest:!grant};
    const recovery=prior?.rejoin && prior.guest && prior.until>now && member.guest;
    const keyFor=name=>assignment+':'+name;
    members.set(seat,member);
    function guard() {
      check(active(seat) && members.get(seat)===member,'INACTIVE');
    }
    function view() {
      guard();
      return {...project(state,seat,member),connected:both(),partner:solo?'COMPUTER':'SYNTHETIC'};
    }
    function send(cmd) {
      guard();
      check(both(),'ABSENT');
      const intent=copy(cmd);
      guard();
      check(both() && typeof intent.id==='string' && !intent.id.startsWith('system-'),'ID');
      validateCommand(state,intent);
      // A pure clock tick has a shared posting receipt. After a simulated restart
      // an already settled tick may be acknowledged, never applied again.
      if (intent.rev<offset && recovery && seat==='A' && intent.type==='step' && intent.reason===undefined) {
        const last=state.log.at(-1);
        check(last?.scope.assignment===prior.assignment && last.cmd.type==='step' &&
          last.cmd.reason===undefined && last.cmd.rev+prior.offset===intent.rev &&
          last.cmd.id===intent.id,'STALE_REVISION');
        return {...view(),receipt:state.ledger.at(-1).posting};
      }
      check(intent.rev>=offset && intent.rev<offset+stride && state.revision<stride-1,'STALE_REVISION');
      intent.rev-=offset;
      const next=resolve(state,seat,intent,scopeFor(seat));
      const row=next.log.find(e=>e.scope.assignment===assignment && e.cmd.id===intent.id);
      const receipt=intent.type==='step' && intent.reason===undefined
        ? next.ledger[row.after.month-1].posting : row.ref;
      if (next!==state && solo && intent.type==='offer' && intent.slots.length===0) {
        state=resolve(next,'B',automatic(next,'accept'),scopeFor('B'));
      } else state=next;
      return {...view(),receipt};
    }
    function audit() {
      guard();
      return copy(state.ledger.filter(r=>r.subject===seat+'-'+owner)
        .map(({subject,...row})=>row));
    }
    function compare(choice) {
      guard();
      check(both() && state.j.stage==='LAND','PREVIEW');
      const c={...automatic(state,'act',{choice}),version:edition};
      const trial=resolve(state,seat,c,scopeFor(seat));
      return {...project(trial,seat,member),assumption:'PRIVATE_HYPOTHESIS'};
    }
    function save(name) {
      guard();
      check(id(name),'SAVE');
      saves.set(keyFor(name),{version:spec.version,rows:copy(history()),generation,owner,assignment});
    }
    function restore(name) {
      guard();
      check(id(name),'SAVE');
      const saved=saves.get(keyFor(name));
      // "waiting" also names the current shared consent screen. This path
      // never looks up whether a previous participant saved anything.
      if (!saved && recovery && name==='waiting' && state.phase==='WAITING_CONSENT')
        return project(state,seat,member);
      check(saved?.version===spec.version && saved.generation===generation && saved.owner===owner && saved.assignment===assignment,'SAVE');
      // A stale checkpoint can be reviewed, never rolled back over another seat's choices.
      const restored=replay(spec,JSON.parse(JSON.stringify(saved.rows)));
      if (state.revision===restored.revision) state=restored;
      return project(restored,seat,member);
    }
    function fork(name,route,slots,price=state.plan?.price ?? standardPrice) {
      guard();
      check(id(name),'BRANCH');
      const key=keyFor(name);
      check(name!=='main' && !branches.has(key) && household(spec.scenario) &&
        state.month>=1 && state.phase!=='PAUSED' && both() &&
        integer(price) && price>0 && price<=100000,'BRANCH');
      slots=copy(slots);
      guard();
      check(both(),'ABSENT');
      const checkpoint=state.log.findIndex(e=>e.after.month===1);
      let trial=replay(spec,state.log.slice(0,checkpoint+1));
      trial.branchId=name;
      const referencePrice=state.plan?.price ?? standardPrice;
      // No synthetic counterparty decision is copied into the shared log.
      const hypothetical={owner,assignment,studyOwner:seat==='B'?owner:0};
      trial=resolve(trial,'A',automatic(trial,'offer',{route,slots,price}),hypothetical);
      trial=resolve(trial,'B',automatic(trial,'accept'),hypothetical);
      trial=resolve(trial,'A',automatic(trial,'fast'),hypothetical);
      const baseline=state.ledger.find(m=>m.month===trial.month);
      branches.set(key,{...project(trial,seat,member),price,delta:baseline?trial.cash-baseline.end:null,assumption:'Both agree in this fictional branch',
        referencePrice,comparison:price===referencePrice?'SAME_CONDITIONS':'NEW_SCENARIO'});
      return branch(name);
    }
    function branch(name) {
      guard();
      check(id(name) && branches.has(keyFor(name)),'BRANCH');
      return copy(branches.get(keyFor(name)));
    }
    function leave() {
      guard();
      member.until=now;
      invalidate();
    }
    return Object.freeze({view,send,save,restore,fork,branch,leave,...(four(spec)?{audit,compare}:{})});
  }
  if (solo) members.set('B',{until:Infinity,owner:0,assignment:0});
  // A third, fixture-only role controls purchase commitment. No driver handle
  // can mint this role or grant it through a field in a command.
  const merchant=cmd=>{
    const c=copy(cmd);
    check(both() && ['select','agree','dispatch','decline'].includes(c.type) && id(c.id) &&
      !c.id.startsWith('system-'),'MERCHANT');
    const scope={...scopeFor('A'),owner:0,assignment:0};
    state=resolve(state,'shop',c,scope);
    return {revision:state.revision};
  };
  return Object.freeze({join,participant,authorizeFixture,...(four(spec)?{merchant,merchantRevision:()=>state.revision}:{}),
    // Simulated restart of the reducer, keeping trusted fixture storage and revocations.
    // Rejoining always creates fresh handles and never advances simulated time.
    restart() {
      tickets=new WeakMap();
      saves.clear();
      branches.clear();
      if (four(spec)) invalidate();
      const rows=history();
      state=replay(spec,JSON.parse(JSON.stringify(rows)));
      for (const [seat,member] of members)
        if (!member.revoked && !(solo && seat==='B')) members.set(seat,{...member,rejoin:true});
    },
    advanceClock(t) {
      check(integer(t) && t>=now,'CLOCK');
      const expired=[...members.values()].some(m=>m.until>now && m.until<=t);
      now=t;
      if (expired) invalidate();
    },
    revoke(seat) {
      check(members.has(seat),'SEAT');
      members.set(seat,{...members.get(seat),revoked:true,until:now});
      invalidate();
    }
  });
}
