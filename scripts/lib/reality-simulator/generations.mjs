// FOUR_GENERATIONS@1. All quantities are fictional integer sen or minutes.
// This module supplies rules to the existing room reducer, never credentials.
import {check} from './rulebooks.mjs';
import {lifeFields,applyLife,lifeView} from './life.mjs';
import {port,order,cancelOrder,collect,market} from './port.mjs';

export const edition='R13D.1';
const chapters=['industry','internet','supplyDisruption','automation'];
const stations=['departure','workshop','market','station','academy','neighbourhood',
  'square','port','clinic','garden','studio','lighthouse'];
const fees=[0,600,300,400,800,200,100,900,700,0,500,100];
const roles=s=>s.spec.participation==='solo'?['A']:['A','B'];
const identity=(seat,owner)=>seat+'-'+owner;
const key=(s,seat)=>identity(seat,s.j.people[seat]);
const person=(s,seat)=>s.j.characters[key(s,seat)];
const all=(s,predicate)=>roles(s).every(predicate);
const ring=s=>Math.floor(s.j.local/12)%12;
const moveLimit=d=>Math.min(5,d);
const gate=(s,k)=>s.spec.version+'-'+s.spec.runId+'-'+s.j.gen+'-'+k;
const label=d=>d<=2?'industry':d<=4?'community':'learning';
const careerChoice=p=>p.life.career==='nurse'?'swapShift':
  p.life.career==='freelanceDesigner'?'reschedule':'adjust';
const chance=(s,p)=>s.j.gen+'-'+ring(s)+'-'+label(s.j.face)+'-'+p.life.career;
const due=s=>s.j.local===s.spec.span;
const handTypes=['relative','apprentice','community'];
export const commands={
  start:[],pause:[],resume:[],end:[],rejoin:[],form:lifeFields.form.filter(f=>!['age','world'].includes(f)),
  challenge:lifeFields.challenge,roll:[],plan:['steps'],tick:[],travel:[],act:['choice'],respond:['choice'],
  give:['mode','via'],receive:['mode'],inspect:['choice'],
  bid:['route','slot','price'],select:['route'],agree:['contract'],decline:[],
  release:['contract'],dispatch:['contract'],detach:[]
};

Object.values(commands).forEach(Object.freeze);
Object.freeze(commands);

export function journeySpec(base,fixture={}) {
  const {span=480,dice=[],stops=[]}=fixture;
  check(Number.isInteger(span) && span>=12 && span<=480 &&
    Array.isArray(dice) && Array.isArray(stops) &&
    Array.from(dice).every(d=>Number.isInteger(d)&&d>=1&&d<=6) &&
    Array.from(stops).every(m=>Number.isInteger(m)&&m>=1&&m<=span) &&
    new Set(stops).size===stops.length,'SAMPLE');
  return Object.freeze({...base,version:edition,templates:Object.freeze(['FOUR_GENERATIONS@1']),
    horizon:4*span,span,dice:Object.freeze([...dice]),stops:Object.freeze([...stops])});
}

export function opening() {
  return {gen:1,local:0,stage:'FORM',people:{},characters:{},turn:0,face:null,left:0,
    votes:{},done:{},gifts:{},received:{},chains:{},events:[],trade:null,complete:false};
}

// Append-only histories stay outside mutable working data. An unsuccessful command
// discards the entire draft including its transfers, votes and provisional receipts.
export function draft(s) {
  const {log,ledger,...rest}=s;
  return {...structuredClone(rest),log:log.slice(),ledger:ledger.slice()};
}

export function choices(s,seat,owner) {
  const j=s.j;
  if (s.phase==='CLOSED') return [];
  if (s.phase==='READY') return seat==='A'?['start','end']:['end'];
  if (s.phase==='PAUSED') return seat===s.pausedBy?['resume','end']:['end'];
  if (seat==='shop') return j.stage==='PORT'?['select','agree','dispatch','decline']:[];
  const base=['pause','end'];
  const p=j.people[seat]===owner?person(s,seat):null;
  if (!p) return [...base,j.characters[identity(seat,owner)]?'rejoin':'form'];
  if (p.life.phase==='CHALLENGE') return [...base,'challenge'];
  switch (j.stage) {
    case 'ROLL': if (seat==='A') base.push('roll'); break;
    case 'PLAN': if (!j.votes[seat]) base.push('plan'); break;
    case 'MOVE': if (seat==='A') base.push('travel','tick'); break;
    case 'LAND': if (!j.done[seat]) base.push('act'); break;
    case 'STOP': if (!j.done[seat]) base.push('respond'); break;
    case 'PORT': base.push('bid','release','agree','decline'); break;
    case 'RETIRE':
      if (!j.gifts[seat]) base.push('give');
      else if (!j.received[seat]) base.push('receive');
      break;
  }
  if (j.gen===4 && !p.inspection && j.stage==='ROLL' && j.local===0) base.push('inspect');
  return base;
}

function stamp(s,event,data={}) {
  const id=s.month+'-'+event;
  check(!s.j.events.some(e=>e.id===id),'DUPLICATE_EVENT');
  s.j.events.push({id,event,month:s.month,...data});
}

function retire(s) {
  const j=s.j;
  j.left=0;
  stamp(s,'retire',{generation:j.gen});
  if (j.gen===4) {
    j.stage='FINISHED';
    j.complete=true;
    s.phase='CLOSED';
    stamp(s,'finish');
  } else j.stage='RETIRE';
}

function nextTurn(s) {
  const j=s.j;
  j.done={};
  j.face=null;
  j.left=0;
  if (due(s)) retire(s);
  else j.stage='ROLL';
}

// Cash flows, prior invoice, fixed world events, required decisions, then retirement.
// The sole tick function is used unchanged for manual travel and fast travel.
function tick(s,post) {
  const j=s.j;
  s.month++;
  j.local++;
  j.left--;
  for (const seat of roles(s)) {
    const p=person(s,seat);
    const life=p.life;
    p.time=2160+p.support;
    const income=p.salary;
    const obligation=life.living+life.obligation;
    const totals=post(life,income,obligation);
    s.ledger.push({month:s.month,generation:j.gen,local:j.local,subject:key(s,seat),obligation,...totals});
    life.month=j.local;
  }
  if (j.gen===3) {
    collect(j.trade,j.local);
    if (j.local===19 && j.trade?.status==='COLLECTED') stamp(s,'invoice-paid');
    if (j.local===18) {
      j.trade=port();
      stamp(s,'east-port-closed',{procurement:'local',opportunity:'first-order'});
      j.stage='PORT';
      j.left=0;
      return;
    }
  }
  if (s.spec.stops.includes(s.month)) {
    stamp(s,'mandatory-review');
    j.stage='STOP';
    j.left=0;
  } else if (due(s)) retire(s);
  else if (!j.left) j.stage='LAND';
}

function lesson(p,choice) {
  const l=p.lesson;
  if (choice==='enrol') {
    check(!l.enrolled,'ONCE');
    l.cash-=60000;
    l.enrolled=true;
  } else if (choice==='help') {
    check(!l.helped,'ONCE');
    l.helped=true;
    l.coupons++;
  } else if (choice==='apply') {
    check(l.periods.length===2 && !l.applied,'TRAINING');
    l.applied=true;
  } else {
    check(l.enrolled && l.periods.length<2,'PERIOD');
    const gap=1800-(2160-720);
    if (choice==='coupon') {
      check(l.coupons>0,'SUPPORT');
      l.coupons--;
    } else {
      check(choice==='outsource' && l.cash>=12000,'BUDGET');
      l.cash-=12000;
    }
    l.periods.push({method:choice,gap,minutes:2160-720+gap});
  }
}

function actions(s,p) {
  const i=ring(s), l=p.lesson;
  const list=['rest'];
  if (i===1 && !l.enrolled) list.push('enrol');
  if (i===4 && !l.helped) list.push('help');
  if ([4,8,9,10].includes(i) && l.enrolled && l.periods.length<2) {
    if (l.coupons) list.push('coupon');
    if (l.cash>=12000) list.push('outsource');
  }
  if (i===10 && l.periods.length===2 && !l.applied) list.push('apply');
  if (!p.claimed.includes(chance(s,p)) && p.energy>=10 && p.life.cash>=fees[i])
    list.push(careerChoice(p));
  return list;
}

function action(s,p,choice) {
  const available=actions(s,p);
  check(available.includes(choice),'ACTION');
  const l=p.lesson;
  const previous=[p.life.cash,l.cash,p.energy,p.life.skill];
  if (choice==='rest') p.energy=Math.min(100,p.energy+10);
  else if (choice===careerChoice(p)) {
    const cost=choice==='swapShift'?120:choice==='reschedule'?240:180;
    check(p.time>=cost,'TIME');
    p.time-=cost;
    p.life.cash-=fees[ring(s)];
    p.energy-=10;
    p.claimed.push(chance(s,p));
    if (s.j.face>=5) p.life.skill=Math.min(5,p.life.skill+1);
    else if (s.j.face>=3) p.support+=120;
    else p.life.cash+=3000;
  } else lesson(p,choice);
  p.decisions.push({choice,month:s.month,station:stations[ring(s)],affected:p.life.career,
    cash:p.life.cash-previous[0],budget:l.cash-previous[1],energy:p.energy-previous[2],
    skill:p.life.skill-previous[3],nextReview:Math.min(s.month+12,s.spec.horizon),
    alternative:available.find(x=>x!==choice)??'end'});
}

function transfer(s,seat,c) {
  const j=s.j,p=person(s,seat);
  if (c.type==='give') {
    check(handTypes.includes(c.via) && ['keep','adapt','abandon','unverified'].includes(c.mode),'GIFT');
    j.gifts[seat]={mode:c.mode,via:c.via,source:key(s,seat),generation:j.gen};
    return;
  }
  check(['accept','adapt','refuse'].includes(c.mode),'RECEIVE');
  const gift=j.gifts[seat];
  check(gift.source===key(s,seat),'SOURCE');
  const book=p.book;
  const sent=!!book && gift.mode!=='abandon' && c.mode!=='refuse';
  const record={mode:gift.mode,via:gift.via,generation:j.gen,from:j.gen,to:j.gen+1,answer:c.mode,quantity:sent?1:0,
    asset:book?.id??null,destination:sent?'successor':'retained'};
  if (sent) {
    p.book=null;
    j.chains[key(s,seat)]={id:book.id,complete:book.complete && gift.mode!=='adapt' && c.mode!=='adapt',
      verified:book.verified && gift.mode!=='unverified',history:[...book.history,record]};
  } else delete j.chains[key(s,seat)];
  p.transfer=record;
  j.received[seat]=true;
  if (all(s,r=>j.received[r])) {
    stamp(s,'handover',{from:j.gen,to:j.gen+1});
    Object.assign(j,{gen:j.gen+1,local:0,people:{},characters:{},stage:'FORM',face:null,
      gifts:{},received:{},done:{},votes:{}});
  }
}

function inspect(p,choice) {
  const b=p.book;
  const assisted=b?.complete && b.verified && b.history.length===3 &&
    b.history.every((h,i)=>h.asset===b.id && h.quantity===1 && h.generation===i+1 && h.to===i+2);
  const prices={verify:[0,60],sample:[6000,180],ask:[2000,120]};
  check(typeof choice==='string' && Object.hasOwn(prices,choice) && (choice!=='verify'||assisted),'NO_EVIDENCE');
  const [cost,minutes]=prices[choice];
  check(p.life.cash>=cost && p.time>=minutes,'RESOURCES');
  p.life.cash-=cost;
  p.time-=minutes;
  p.inspection={choice,cost,minutes,evidence:choice==='verify'?b.id:null,pocket:'left'};
}

export function applyJourney(s,seat,c,scope,die,post) {
  const j=s.j;
  if (c.type==='detach') {
    check(seat==='system','INTERNAL');
    cancelOrder(j.trade,'membership changed');
    j.votes={};
    for (const r of roles(s)) if (!j.received[r]) delete j.gifts[r];
    return;
  }
  check(choices(s,seat,scope.owner).includes(c.type),'DENIED');
  const roll=(k,n)=>die(s.spec.seed,gate(s,'personal-'+seat+'-'+k),n);
  const p=person(s,seat);
  if (!['form','rejoin','challenge','start','pause','resume','end'].includes(c.type)) {
    check(all(s,r=>j.people[r]===scope.roster[r] && person(s,r)?.salary),'PARTICIPANT');
  }
  switch (c.type) {
    case 'start': s.phase='ACTIVE';break;
    case 'pause': s.phase='PAUSED';s.pausedBy=seat;break;
    case 'resume': s.phase='ACTIVE';s.pausedBy=null;break;
    case 'end': s.phase='CLOSED';break;
    case 'rejoin':
      j.people[seat]=scope.owner;
      person(s,seat).life.month=j.local;
      break;
    case 'form': {
      j.people[seat]=scope.owner;
      const id=key(s,seat);
      const life=applyLife(null,{...c,age:20},roll,post);
      check(!j.characters[id],'EXISTING_CHARACTER');
      life.month=j.local;
      const book=j.gen===1 && j.local===0?{id:'pattern-'+seat+'-'+s.revision,verified:true,complete:true,history:[]}:
        j.chains[id]?.history.at(-1).to===j.gen?j.chains[id]:null;
      delete j.chains[id];
      j.characters[id]={life,book,energy:100,time:2160,support:0,claimed:[],decisions:[],
        lesson:{cash:300000,coupons:1,enrolled:false,helped:false,periods:[],applied:false,admitted:false}};
      break;
    }
    case 'challenge': {
      applyLife(p.life,c,roll,post);
      p.salary=lifeView(p.life,roll,s.spec.span+1).next?.salary??210000;
      if (j.stage==='FORM' && all(s,r=>person(s,r)?.salary)) j.stage='ROLL';
      break;
    }
    case 'roll':
      j.face=s.spec.dice[j.turn]??die(s.spec.seed,gate(s,'die-'+j.turn));
      j.turn++;
      j.stage='PLAN';
      break;
    case 'plan':
      check(Number.isInteger(c.steps) && c.steps>=1 && c.steps<=moveLimit(j.face),'STEPS');
      check(Object.values(j.votes).every(n=>n===c.steps),'PLAN_CONFLICT');
      j.votes[seat]=c.steps;
      if (all(s,r=>j.votes[r])) {
        j.left=c.steps*12;
        j.stage='MOVE';
        j.votes={};
      }
      break;
    case 'tick':
    case 'travel':
      do tick(s,post); while (c.type==='travel' && j.stage==='MOVE');
      break;
    case 'respond':
      check(['refuse','assist'].includes(c.choice),'REVIEW');
      if (c.choice==='assist') {
        check(p.energy>=5,'ENERGY');
        p.energy-=5;
      }
      p.decisions.push({month:s.month,choice:c.choice,affected:p.life.career,
        energy:c.choice==='assist'?-5:0,nextReview:s.month+1,
        alternative:c.choice==='assist'?'refuse':'assist'});
      j.done[seat]=true;
      if (all(s,r=>j.done[r])) nextTurn(s);
      break;
    case 'act':
      action(s,p,c.choice);
      j.done[seat]=true;
      if (all(s,r=>j.done[r])) nextTurn(s);
      break;
    case 'give':
    case 'receive': transfer(s,seat,c);break;
    case 'inspect': inspect(p,c.choice);break;
    default:
      order(j.trade,seat,c,scope.assignment);
      if (j.trade.status!=='LOCAL_TENDER') {
        const delivered=j.trade.status==='DELIVERED';
        for (const r of roles(s)) {
          const driver=person(s,r);
          const available=r==='A'?2160:2040;
          const route=j.trade.contract?.roles??[];
          const minutes=route.includes(r)?360/route.length:0;
          driver.trainingWindow={available,used:minutes,left:available-minutes,
            canApply:available-minutes>=1800,admitted:false};
        }
        stamp(s,delivered?'delivery':'no-deal');
        nextTurn(s);
      }
  }
}

export function journeyView(s,seat,member,die) {
  const j=s.j;
  const p=j.people[seat]===member.owner?person(s,seat):null;
  const allowed=choices(s,seat,member.owner);
  const roll=(k,n)=>die(s.spec.seed,gate(s,'personal-'+seat+'-'+k),n);
  const card=p?lifeView(p.life,roll,s.spec.span+1):null;
  if (card) {
    // LIFE outlook belongs to its independent clock, never expose its actions here.
    delete card.next;
    delete card.drill;
    delete card.ledger;
    delete card.links;
    Object.assign(card,{world:chapters[j.gen-1],energy:p.energy,time:p.time,support:p.support,lesson:p.lesson,
      decisions:p.decisions,book:p.book,inspection:p.inspection,transfer:p.transfer,
      trainingWindow:p.trainingWindow,actions:allowed.includes('act')?actions(s,p):[]});
  }
  const {dice,stops,...spec}=s.spec;
  return structuredClone({spec,phase:s.phase,branchId:s.branchId,revision:s.revision+member.offset,
    choices:allowed,month:s.month,generation:j.gen,chapter:chapters[j.gen-1],chapterMonth:j.local,
    ageMonths:240+j.local,position:ring(s),remainder:j.local%12,stage:j.stage,
    station:stations[ring(s)],fee:fees[ring(s)],turn:j.turn,face:j.face,
    category:j.face?label(j.face):null,limit:j.face?moveLimit(j.face):0,remaining:j.left,
    proposal:Object.values(j.votes)[0]??null,complete:j.complete,events:j.events,market:market(j.trade),
    pending:{months:j.left,invoice:j.trade?.receivable??0,decision:['STOP','RETIRE','PORT','LAND','PLAN'].includes(j.stage)},
    card,prediction:false});
}
