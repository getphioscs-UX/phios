// R13C fictional rule data only. All amounts are invented MYR sen, all time is in minutes.
// No account, assessment, profile, live wage or country data is read here.
import {check, fictionalChallenge} from './rulebooks.mjs';

// Monthly pay, shock loss %, work opportunity, time, skill, bonus, alternative, challenge pair.
const careers = {
  nurse:             [420000, 5,'mentorShift',  840,2,42000,'wardAssistant','shiftHandover','supplyList'],
  teacher:           [380000,10,'workshop',     960,2,36000,'classHelper','classCover','displayBoard'],
  freelanceDesigner: [450000,40,'milestone',   1200,3,80000,'studioHelper','clientRevision','portfolio'],
  shopkeeper:        [400000,30,'bulkOrder',   1320,2,54000,'shopAssistant','orderDispatch','windowDisplay'],
  deliveryDriver:    [350000,25,'extraRoute',   900,1,33000,'dispatchHelper','closingRoute','returnLabels'],
  businessOperator:  [510000,20,'supplierDeal',1440,3,95000,'officeAssistant','capacityCheck','archive']
};
// Recurring obligations, required time, possible monthly help, support source.
const homes = {
  independent:  [    0, 180,  0,'none'],
  caregiver:    [95000,1320,240,'careExchange'],
  dualIncome:   [40000, 600,360,'partnerRotation'],
  generations:  [70000, 960,480,'weekendRelief'],
  separated:    [80000,1080,120,'remoteHelp']
};
const places = {town:[150000,120], city:[220000,300], remote:[125000,420]};
const resources = {limited:100000, modest:500000, buffered:1200000};
const educationLevels = {foundation:0, diploma:1, degree:2};
const goals = ['reserve','skill','time'];
export const lifeFields = Object.freeze({
  form:['career','family','education','location','resources','support','world','goal','skill','age'],
  challenge:['first','units','handoff'], train:['first','handoff'], transition:['career'], advance:['choice'], goal:['goal']
});
Object.values(lifeFields).forEach(Object.freeze);
const has=(dict,key)=>typeof key==='string' && Object.hasOwn(dict,key);
const within=(n,min,max)=>Number.isInteger(n) && n>=min && n<=max;
const paidCourse=60000;
const freeTime=p=>2400-p.duty-p.commute+p.help;
const expenses=p=>p.living+p.obligation;

function form(cmd,roll) {
  const {career,family=Object.keys(homes)[roll('home',5)-1],education='foundation',
    location='town',resources:fund='modest',support='available',world='stable',goal='reserve',
    skill=1,age=24}=cmd;
  check(has(careers,career) && has(homes,family) && has(places,location) && has(resources,fund) &&
    has(educationLevels,education) && goals.includes(goal) && ['stable','downturn'].includes(world) &&
    ['available','none'].includes(support) && within(age,18,80) && within(skill,0,5),'FICTIONAL_PACKAGE');
  const [obligation,duty,possible,source]=homes[family];
  const [living,commute]=places[location];
  const help=support==='available'?possible:0;
  return {family,education,location,world,goal,skill,startAge:age,month:0,
    living,commute,obligation,duty,help,support:help?source:'none',
    opening:resources[fund],cash:resources[fund],arrears:0,ledger:[],
    target:career,career:null,phase:'CHALLENGE',attempts:[],qualifications:[],training:0};
}

// Priority follows the earlier deadline. Each scheduled unit fills one of 30
// requested blocks. The receiving team has one compatible handoff window.
function task(p,roll) {
  const [,,,,,,,urgent,later]=careers[p.target];
  const key=p.target+'-'+p.attempts.length;
  const requests=[{job:urgent,due:1},{job:later,due:2}];
  if (roll('order-'+key)>3) requests.reverse();
  return {career:p.target,requests,requestedUnits:30,windows:[1,2,3],
    availableWindow:1+(roll('handoff-'+key)-1)%3,points:{priority:40,perUnit:1,handoff:30}};
}

function challenge(p,cmd,roll) {
  const problem=task(p,roll);
  const request=problem.requests.find(r=>r.job===cmd.first);
  check(request && within(cmd.units,0,30) && problem.windows.includes(cmd.handoff),'INCOMPLETE_OR_INVALID_TASK');
  const priority=request.due===1?40:0;
  const handoff=cmd.handoff===problem.availableWindow?30:0;
  const score=priority+cmd.units+handoff;
  const eligible=fictionalChallenge(score,100)==='FICTIONAL_PASS';
  p.attempts.push({month:p.month,problem,first:cmd.first,units:cmd.units,window:cmd.handoff,
    breakdown:{priority,scheduled:cmd.units,handoff},score,eligible});
  if (eligible) {
    p.career=p.target;
    if (!p.qualifications.includes(p.target)) p.qualifications.push(p.target);
    p.phase='WORKING';
  } else {
    p.career=careers[p.target][6];
    p.phase='PRACTICE';
  }
}

function outlook(p) {
  const month=p.month+1;
  const shock=p.world==='downturn' && month===3;
  const [pay,exposure,event,minutes,required,bonus]=careers[p.target];
  const working=p.phase==='WORKING';
  const salary=working?pay:210000;
  const loss=shock?salary*(working?exposure:15)/100:0;
  const essentials=expenses(p);
  const surcharge=shock?essentials/10:0;
  const free=freeTime(p);
  const skill=p.skill+educationLevels[p.education];
  const blocked=[];
  if (free<minutes) blocked.push('TIME');
  if (skill<required) blocked.push('SKILL');
  if (shock && exposure>=30) blocked.push('DEMAND');
  const choices=['regular'];
  if (working && !blocked.length) choices.push(event);
  if (working && p.skill<5 && free>=600 && p.cash>=paidCourse && !p.arrears) choices.push('study');
  return {month,shock,salary,loss,essentials,surcharge,free,choices,
    opportunity:working?{event,minutes,required,bonus,blocked}:null};
}

export function lifeOptions(p,horizon) {
  if (!p) return ['form'];
  if (p.month>=horizon) return p.phase==='CHALLENGE'?['challenge']:[];
  const options=['goal'];
  if (p.phase==='CHALLENGE') return [...options,'challenge'];
  if (p.phase==='PRACTICE' || p.phase==='TRANSITION') return [...options,'train'];
  if (p.month+1<horizon && p.cash>=paidCourse && !p.arrears) options.push('transition');
  return [...options,'advance'];
}

// The engine owns settlement and time. A transition explicitly consumes one
// month of study without salary. A failed challenge provides paid practice.
function month(p,choice,post) {
  const view=outlook(p);
  const switching=p.phase==='TRANSITION';
  const training=switching || p.phase==='PRACTICE';
  check(training || view.choices.includes(choice),'UNAVAILABLE_CHOICE');
  const learning=training || choice==='study';
  const extra=!training && choice===view.opportunity.event;
  const minutes=learning?600:extra?view.opportunity.minutes:0;
  const bonus=extra?view.opportunity.bonus:0;
  const tuition=switching || choice==='study'?paidCourse:0;
  check(minutes<=view.free && tuition<=p.cash,'RESOURCE_LIMIT');
  const earned=switching?0:view.salary-view.loss;
  const totals=post(p,earned+bonus,view.essentials+view.surcharge+tuition);
  p.month=view.month;
  p.ledger.push({month:p.month,career:p.career,target:p.target,choice,
    event:view.shock?'downturn':'normal',earned,bonus,tuition,minutes,
    free:view.free-minutes,opportunity:view.opportunity,loss:switching?0:view.loss,
    essentials:view.essentials,surcharge:view.surcharge,...totals});
  if (learning) {
    p.training++;
    p.skill=Math.min(5,p.skill+1);
    if (training) p.phase='CHALLENGE';
  }
}

// Invoked only after the room checks the active assignment and command revision.
export function applyLife(p,cmd,roll,post) {
  switch(cmd.type) {
    case 'form': return form(cmd,roll);
    case 'goal':
      check(goals.includes(cmd.goal),'GOAL');
      p.goal=cmd.goal;
      break;
    case 'challenge': challenge(p,cmd,roll); break;
    case 'transition':
      check(has(careers,cmd.career) && cmd.career!==p.career,'TARGET');
      p.target=cmd.career;
      p.phase='TRANSITION';
      break;
    case 'train': {
      const drill=task(p,k=>roll('practice-'+k));
      check(cmd.first===drill.requests.find(r=>r.due===1).job &&
        cmd.handoff===drill.availableWindow,'REVIEW_PRIORITY_AND_HANDOFF');
      month(p,p.phase==='TRANSITION'?'retrain':'practice',post);
      break;
    }
    case 'advance': month(p,cmd.choice,post);break;
    default: check(false,'ACTION');
  }
  return p;
}

export function lifeView(p,roll,horizon) {
  if (!p) return null;
  const atEnd=p.month>=horizon && p.phase!=='CHALLENGE';
  const next=!atEnd && p.phase==='WORKING'?outlook(p):null;
  const available=p.ledger.at(-1)?.free ?? freeTime(p);
  const progress={reserve:[p.cash-p.arrears,3*expenses(p)],skill:[p.skill,4],time:[available,1200]};
  const [current,target]=progress[p.goal];
  return {source:'SYNTHETIC',assumptions:'Fictional MYR sen and minutes only',age:p.startAge+Math.floor(p.month/12),
    month:p.month,family:p.family,education:p.education,location:p.location,world:p.world,
    support:p.support,help:p.help,duty:p.duty,commute:p.commute,free:freeTime(p),
    living:p.living,obligation:p.obligation,opening:p.opening,cash:p.cash,arrears:p.arrears,
    career:p.career,target:p.target,phase:atEnd?'COMPLETE':p.phase,skill:p.skill,training:p.training,
    attempts:p.attempts,qualifications:p.qualifications,ledger:p.ledger,
    goal:{id:p.goal,current,target,reached:current>=target},next,
    task:p.phase==='CHALLENGE'?task(p,roll):null,
    drill:!atEnd && ['TRANSITION','PRACTICE'].includes(p.phase)?task(p,k=>roll('practice-'+k)):null,
    links:{boards:['RB-07','RB-08','RB-06'],teaching:[],assessment:'UNKNOWN',
      reflection:p.goal,mission:next?.opportunity?.event ?? null}};
}
