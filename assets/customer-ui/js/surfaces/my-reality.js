import {installSelfSourcePicker} from './self-source-picker-r1.js';
import '../account-session-signal.js';
import './profile-account-bridge.js';
import {installSubjectWorkspace} from './subject-workspace-r1.js';
import {externalConditionsHtml} from './external-reality.js';
import {installNavigationHandoff} from '../navigation-handoff.js';
import {arr,esc,installTabs,locale,postJson,reRenderOnLocale,setStatus,tr,valueText} from './runtime-ui.js';
import {renderRealityNavigationNetwork,renderNavigationFormationConcept} from '../reality-navigation-network.js';
let currentView=null;
let restoreWorkspaceTab=()=>{};
let personalSignal=null,personalRequest=null;
let pendingRead=null;
let submission=0;
const inPersonal=()=>personalSignal && !personalSignal.aborted && !new URL(location.href).searchParams.has('subjectId');
let currentLoadState="loading";
const sessionObservations=[];
const empty=message=>`<div class="cx-p1-empty">${esc(message)}</div>`;
const textOf=item=>typeof item==='string'?item:item?.statement||item?.summary||item?.label||item?.title||item?.content||'';
const listHtml=items=>arr(items).length?`<ul class="cx-p1-list">${arr(items).map(item=>`<li>${esc(textOf(item))}</li>`).join('')}</ul>`:empty(tr('Nothing has been added here yet.','这里还没有加入任何内容。'));
const countText=(count,enOne,enMany,zh)=>locale()==='zh-Hans'?`${count} ${zh}`:`${count} ${count===1?enOne:enMany}`;

function normalizeWorkspace(input){
  if(input?.schemaVersion==='PHI-OS-CX-R10-MY-REALITY-WORKSPACE-v2.0.0')return input;
  const reality=input||{};
  const current=reality.currentReality||{};
  return {
    schemaVersion:'PHI-OS-CX-R10-MY-REALITY-WORKSPACE-COMPAT',state:reality.state||'EMPTY',locale:reality.locale||locale(),
    contextSummary:{whatIsHappeningNow:reality.overview?.summary||null,whatHasBeenEstablished:[...arr(current.importantFacts),...arr(current.externalEvidence),...arr(current.findings),...arr(current.calculations)],whatRemainsUnknown:arr(current.unknown),currentStage:reality.continuation?.stage||null,possibleNextDirections:arr(reality.navigation?.options),nextStages:arr(reality.continuation?.nextStages)},
    currentReality:{currentSituation:arr(current.reportedContext),importantFacts:arr(current.importantFacts),constraints:arr(current.constraints),openQuestions:arr(current.openQuestions),evidence:arr(current.externalEvidence),findings:arr(current.findings),calculations:arr(current.calculations),unknowns:arr(current.unknown),financialState:current.financialState||null},
    perspectives:{items:arr(reality.perspectives?.items)},reading:{state:reality.reading?.state||'UNKNOWN',whatStandsOut:reality.reading?.summary?[reality.reading.summary]:[],patterns:[],tensions:[],dependencies:[],other:[],unknowns:arr(reality.reading?.unknown),sources:[]},
    navigation:{state:reality.navigation?.state||'NOT_ESTABLISHED',currentPosition:null,possibleDirections:arr(reality.navigation?.options),selectedId:null,systemSelected:false},actions:{items:[]},review:reality.review||{state:'NOT_ESTABLISHED'},history:{items:arr(reality.history?.items)},reports:{items:arr(reality.reports?.items)},sideContext:{knowledge:arr(reality.knowledge?.items),evidenceCount:arr(current.externalEvidence).length,unknownCount:arr(current.unknown).length},continuity:{state:'NOT_ESTABLISHED',stage:reality.continuation?.stage||null,nextStages:arr(reality.continuation?.nextStages),available:false,href:null,requiresExplicitConsent:true},governance:{workspaceCompositionOnly:true}
  };
}

function setStateBadge(state){
  const node=document.querySelector('[data-cx-reality-state]');if(!node)return;
  const value=state||'EMPTY';node.textContent=value==='EMPTY'?tr('Start with a situation','从一个处境开始'):value==='READY'?tr('Workspace ready','工作区已就绪'):tr('Workspace in progress','工作区正在形成');node.className='cx-status '+(value==='READY'?'cx-status--available':'cx-status--unknown');
}

function renderContextSummary(view){
  const summary=view.contextSummary||{};
  const happening=summary.whatIsHappeningNow||tr('Not established yet','尚未建立');
  document.querySelector('[data-cx-summary-happening]').textContent=happening;
  document.querySelector('[data-cx-summary-established]').textContent=countText(arr(summary.whatHasBeenEstablished).length,'item','items','项内容');
  document.querySelector('[data-cx-summary-unknown]').textContent=countText(arr(summary.whatRemainsUnknown).length,'open item','open items','项未决');
  document.querySelector('[data-cx-summary-stage]').textContent=summary.currentStage||tr('Not established','尚未建立');
  const nextCount=arr(summary.possibleNextDirections).length+arr(summary.nextStages).length;
  document.querySelector('[data-cx-summary-next]').textContent=nextCount?countText(nextCount,'direction','directions','个可能方向'):tr('None established','尚未建立');
}

function renderOverview(view){
  setStateBadge(view.state);
  const summary=view.contextSummary||{};
  document.querySelector('[data-cx-reality-summary]').textContent=summary.whatIsHappeningNow||tr('Start with what is happening now, or bring in a governed perspective, reading or report.','从现在正在发生的事情开始，或把受治理的视角、读取或报告带进来。');
  const rows=[
    [tr('What is happening now','现在正在发生什么'),summary.whatIsHappeningNow||tr('Not established yet','尚未建立')],
    [tr('What has been established','已经建立了什么'),countText(arr(summary.whatHasBeenEstablished).length,'structured item','structured items','项已建立内容')],
    [tr('What remains unknown','仍然未知什么'),countText(arr(summary.whatRemainsUnknown).length,'open item','open items','项未决')],
    [tr('Current stage','当前阶段'),summary.currentStage||tr('Not established','尚未建立')],
    [tr('What may be useful next','接下来可能有用的方向'),arr(summary.possibleNextDirections).length||arr(summary.nextStages).length?tr('Compare the available directions before choosing.','先比较现有方向，再由你选择。'):tr('No next direction has been established.','尚未建立下一方向。')]
  ];
  document.querySelector('[data-cx-overview-cards]').innerHTML=rows.map(([label,value])=>`<article class="cx-my-reality__overview-card"><small>${esc(label)}</small><strong>${esc(value)}</strong></article>`).join('');
  const cards=document.querySelector('[data-cx-overview-cards]'),learning=document.createElement('a');learning.className='cx-my-reality__overview-card';learning.href='/account/?locale='+encodeURIComponent(locale())+'#my-learning';learning.textContent=tr('My learning · reopen purchased courses','我的学习 · 重开已购课程');cards.append(learning);
}

function block(title,items,emptyText){return `<section class="cx-my-reality__block"><h3 class="cx-heading">${esc(title)}</h3>${arr(items).length?listHtml(items):empty(emptyText)}</section>`}
function renderCurrent(view){
  const r=view.currentReality||{};
  const parts=[
    block(tr('Current situation','当前处境'),r.currentSituation,tr('No current situation has been added.','尚未加入当前处境。')),
    block(tr('Important facts','重要事实'),r.importantFacts,tr('No explicit Reality facts have been established.','尚未建立明确的 Reality 事实。')),
    block(tr('Constraints','限制条件'),r.constraints,tr('No explicit constraints have been established.','尚未建立明确限制条件。')),
    block(tr('Open questions','开放问题'),r.openQuestions,tr('No explicit open questions have been added.','尚未加入明确的开放问题。'))
  ];
  if(view.publicExternalReference)parts.push('<section class="cx-my-reality__block" data-world-reference><h3>'+esc(tr('Selected World reference','已选择的 World 引用'))+'</h3><p>'+esc(tr('Public context only. Current source evidence, jurisdiction and case applicability are not established; no private history was written.','仅公共背景。当前来源证据、辖区及个案适用性尚未建立；未写入私人历史。'))+'</p><a href="/world/">'+esc(tr('Open original context','打开原始背景'))+'</a></section>');
  parts.push(externalConditionsHtml(view.externalReality));
  if(arr(r.evidence).filter(e=>!e.eventId).length)parts.push(`<section class="cx-my-reality__block"><h3 class="cx-heading">${esc(tr('Evidence','证据'))}</h3>${r.evidence.filter(e=>!e.eventId).map(e=>`<article class="cx-p1-source"><strong>${esc(e.statement||'')}</strong>${e.authorityClass?`<div class="cx-meta">${esc(e.authorityClass)}</div>`:''}${e.sourceUrl?`<a href="${esc(e.sourceUrl)}" target="_blank" rel="noopener">${esc(tr('Open source','打开来源'))}</a>`:''}</article>`).join('')}</section>`);
  if(arr(r.findings).length)parts.push(block(tr('Established findings','已建立发现'),r.findings,tr('No findings have been established.','尚未建立发现。')));
  if(arr(r.calculations).length)parts.push(block(tr('Calculations','计算'),r.calculations.map(x=>`${x.code}: ${valueText(x.value)}${x.unit?` ${x.unit}`:''}`),tr('No calculations are present.','当前没有计算。')));
  parts.push(block(tr('Unknowns','未知'),r.unknowns,tr('No explicit unknown has been recorded.','尚未记录明确未知。')));
  document.querySelector('[data-cx-current-reality]').innerHTML=`<div class="cx-my-reality__reality-grid">${parts.join('')}</div>`;
}

function renderPerspectives(view){
  const items=arr(view.perspectives?.items);
  document.querySelector('[data-cx-reality-perspectives]').innerHTML=items.length?items.map(x=>`<article class="cx-p1-method"><header><strong>${esc(x.label)}</strong><span class="cx-p1-evidence-badge">${esc(x.realityFact?tr('Reality fact','Reality 事实'):tr('Perspective','视角'))}</span></header>${x.projectionId?`<code>${esc(x.projectionId)}</code>`:''}</article>`).join(''):empty(tr('No perspective has been brought into this workspace.','这个工作区尚未带入任何视角。'));
}

function readingLane(title,items){return arr(items).length?block(title,items,''):''}
function renderReading(view){
  const r=view.reading||{};
  const parts=[readingLane(tr('What stands out','最值得注意的地方'),r.whatStandsOut),readingLane(tr('Patterns','模式'),r.patterns),readingLane(tr('Tensions','张力'),r.tensions),readingLane(tr('Dependencies','依赖条件'),r.dependencies),readingLane(tr('Unknowns','未知'),r.unknowns)].filter(Boolean);
  if(arr(r.other).length)parts.push(`<section class="cx-my-reality__block"><h3 class="cx-heading">${esc(tr('Other reading sections','其他读取部分'))}</h3>${r.other.map(x=>`<article class="cx-p1-source"><strong>${esc(x.label||tr('Reading section','读取部分'))}</strong>${x.content?`<p>${esc(x.content)}</p>`:''}</article>`).join('')}</section>`);
  document.querySelector('[data-cx-reality-reading]').innerHTML=parts.length?`<div class="cx-my-reality__reality-grid">${parts.join('')}</div>`:empty(tr('A Reading has not been established for this Reality.','这个 Reality 尚未建立读取。'));
}

function directionDetails(item){
  const rows=[];
  if(item.tradeOff)rows.push([tr('Trade-off','取舍'),item.tradeOff]);
  if(arr(item.risks).length)rows.push([tr('Risks','风险'),arr(item.risks).join(' · ')]);
  if(arr(item.dependencies).length)rows.push([tr('Dependencies','依赖条件'),arr(item.dependencies).join(' · ')]);
  if(item.reversibility)rows.push([tr('Reversibility','可逆性'),item.reversibility]);
  if(arr(item.observationPoints).length)rows.push([tr('Observation points','观察点'),arr(item.observationPoints).join(' · ')]);
  return rows.length?`<dl>${rows.map(([k,v])=>`<dt>${esc(k)}</dt><dd>${esc(v)}</dd>`).join('')}</dl>`:'';
}
function renderNavigation(view){
  const n=view.navigation||{};const items=arr(n.possibleDirections);
  const current=n.currentPosition?`<div class="cx-p1-callout"><strong>${esc(tr('Current position','当前位置'))}</strong><p>${esc(n.currentPosition)}</p></div>`:'';
  const directions=items.length?items.map(item=>`<article class="cx-my-reality__direction"><header><div><strong>${esc(item.label)}</strong>${item.description?`<p class="cx-muted">${esc(item.description)}</p>`:''}</div>${item.state?`<span class="cx-p1-evidence-badge">${esc(item.state)}</span>`:''}</header>${directionDetails(item)}${item.href?`<a href="${esc(item.href)}">${esc(tr('Explore this direction','查看这个方向'))}</a>`:''}</article>`).join(''):empty(tr('No navigation directions have been established yet.','尚未建立导航方向。'));
  const accepted=n.acceptedEvaluation;
  const readiness=accepted?`<section data-cx-accepted-navigation><h3>${esc(tr('Navigation · confirmed Reality first','导航 · 先确认现实资料'))}</h3><p>${esc(tr('Accepted NAV-01–30 evaluation runs separately from the illustration. Missing conditions remain unknown; no direction is chosen or saved automatically.','已接受的 NAV-01–30 评估独立于结构示意图运行。条件不足时保留未知；系统不会自动选择或保存方向。'))}</p><p>${esc(accepted.applicable?tr('Current owner-bound input admitted','当前本人绑定资料已准入'):tr('Owner-confirmed current decision input is not established','尚未建立本人确认的当前决策输入'))}</p><details><summary>${esc(tr('View evaluation readiness and sources','查看评估准备状态与来源'))}</summary>${arr(accepted.modules).map(m=>`<article><strong>${esc(m.moduleId)} · ${esc(m.title)}</strong><p>${esc(m.state)}</p>${arr(m.known).map(k=>`<p>${esc(k.description)}<small>${esc(k.sourceRef)} · ${esc(k.sourceVersion)} · ${esc(k.asOf)} · ${esc(k.currentness)}</small></p>`).join('')}${arr(m.unknown).map(x=>`<p>${esc(x)}</p>`).join('')}<small>${esc(tr('Contract version','契约版本'))}: ${esc(m.contractVersion)}</small></article>`).join('')}</details><p>${esc(tr('Saved: no. Processing this view does not authorize persistence.','保存状态：未保存。处理此视图不代表授权持久保存。'))}</p></section>`:'';
  document.querySelector('[data-cx-reality-navigation]').innerHTML=current+directions+readiness;
}

function renderActions(view){
  const items=arr(view.actions?.items);
  document.querySelector('[data-cx-reality-actions]').innerHTML=items.length?items.map(item=>`<article class="cx-p1-source"><strong>${esc(item.label)}</strong><div class="cx-meta">${esc(item.confirmedBy||item.confirmationState||tr('Confirmed upstream','上游已确认'))}</div></article>`).join(''):empty(tr('No customer- or professional-confirmed action is available yet.','尚无由客户或专业人士确认的行动。'));
}

function renderObservations(){
  const node=document.querySelector('[data-cx-observations]');if(!node)return;
  node.innerHTML=sessionObservations.length?sessionObservations.map((item,index)=>`<article class="cx-my-reality__observation"><strong>${esc(`${tr('Session observation','本次会话观察')} ${index+1}`)}</strong><p><b>${esc(tr('What happened','发生了什么'))}:</b> ${esc(item.whatHappened)}</p>${item.newEvidence?`<p><b>${esc(tr('New evidence','新证据'))}:</b> ${esc(item.newEvidence)}</p>`:''}${item.change?`<p><b>${esc(tr('Change','变化'))}:</b> ${esc(item.change)}</p>`:''}<small class="cx-meta">${esc(tr('Session only · not saved','仅本次会话 · 未保存'))}</small></article>`).join(''):empty(tr('No session observation has been added.','本次会话尚未加入观察。'));
}

function reviewCell(label,value){return `<article class="cx-my-reality__block"><small class="cx-meta">${esc(label)}</small>${value?`<p>${esc(value)}</p>`:empty(tr('Not established','尚未建立'))}</article>`}
function renderReview(view){
  const r=view.review||{};
  if(r.state==='NOT_ESTABLISHED'&&!r.summary&&!r.previous&&!r.current&&!r.whatChanged&&!r.whatRemains){document.querySelector('[data-cx-reality-review]').innerHTML=empty(tr('Review begins after something has been tried or observed.','在发生行动或观察之后才进入复核。'));return}
  document.querySelector('[data-cx-reality-review]').innerHTML=`${r.summary?`<div class="cx-p1-callout"><strong>${esc(r.state||tr('Review','复核'))}</strong><p>${esc(r.summary)}</p></div>`:''}<div class="cx-my-reality__review-grid">${reviewCell(tr('Previous','之前'),r.previous)}${reviewCell(tr('Current','现在'),r.current)}${reviewCell(tr('What changed','发生了什么变化'),r.whatChanged)}${reviewCell(tr('What remains','仍然保留什么'),r.whatRemains)}</div>`;
}

function renderHistory(view){
  let handoffHost=document.querySelector('[data-canonical-navigation-handoffs]');
  const historyHost=document.querySelector('[data-cx-reality-history]');
  if(!handoffHost&&historyHost){handoffHost=document.createElement('section');handoffHost.dataset.canonicalNavigationHandoffs='';historyHost.after(handoffHost);}
  if(handoffHost){handoffHost.replaceChildren();for(const record of arr(view.canonicalNavigationHandoffs?.items)){const card=document.createElement('article'),title=document.createElement('h3'),note=document.createElement('p');title.textContent=record.snapshot.source.title;note.textContent=record.sourceVersion+' · '+tr('Direction and position not established; source history not supplied','方向和位置尚未确定；来源历史未提供');card.append(title,note);for(const target of arr(record.handoffTargets)){const link=document.createElement('a');link.href=target.href;link.textContent=target.label;card.append(link);}handoffHost.append(card);}}
  const items=arr(view.history?.items);
  const sourceLabel=code=>({PROFESSIONAL_RELEASED_REPORT:tr('Released report','已交付报告'),PURCHASED_METHOD_REPORT:tr('Purchased report','已购报告'),PURCHASED_REPORT_CONTEXT:tr('Report question','报告提问'),ACCOUNT_EXPLICIT_SAVED_READING:tr('Saved reading','已保存读取'),CUSTOMER_CONSENTED_INTAKE_DRAFT:tr('Saved draft','已保存草稿'),CUSTOMER_SELF_REPORTED_REALITY_BRIEF:tr('Your confirmed situation','你确认的处境'),SYNTHETIC_QA_REPORT:tr('QA sample','QA 测试资料')}[code]||tr('Saved source','已保存来源'));
  const status=view.savedSources?.lanes||{};
  const unavailable=Object.values(status).some(x=>!['AVAILABLE','EMPTY'].includes(x.state));
  const note=unavailable?`<p class="cx-p1-note">${esc(tr('Some saved sources need consent or are unavailable. Missing history has not been reconstructed.','部分已保存来源需要授权或暂不可用；没有重建缺失历史。'))}</p>`:'';
  document.querySelector('[data-cx-reality-history]').innerHTML=note+(items.length?items.map(item=>`<article class="cx-p1-source"><strong>${esc(item.label||item.id||'')}</strong>${item.occurredAt?`<div class="cx-meta">${esc(item.occurredAt)}</div>`:''}${item.sourceClass?`<div class="cx-meta">${esc(sourceLabel(item.sourceClass))}</div>`:''}${item.answer?`<details><summary>${esc(tr('Saved answer','已保存答案'))}</summary><p>${esc(typeof item.answer==='string'?item.answer:item.answer.text||item.answer.directAnswer||JSON.stringify(item.answer))}</p></details>`:''}${item.sourceClass==='PUBLIC_WORLD_SOURCE_BOOKMARK'&&String(item.href||'').startsWith('/world?')?`<p><a href="${esc(item.href)}">${esc(tr('Open saved World source','打开已保存世界来源'))}</a> · ${esc(tr('Public source, not a personal fact','公共来源，不是个人事实'))}</p>`:''}${arr(item.observations).length?`<details><summary>${esc(tr('What you confirmed','你确认过的内容'))}</summary>${listHtml(item.observations.map(x=>x.statement))}<p>${esc(tr('This is your self report, not an independently verified fact.','这是你的自述，不是独立核实的事实。'))}</p></details>`:''}</article>`).join(''):empty(tr('No retained history is available here yet.','这里尚无已保留的历史。')));
}
function renderReports(view){
  const readings=arr(view.history?.items).filter(r=>r.methodCode==='TAROT'&&r.readingId);
  const target=document.querySelector('[data-canonical-navigation-handoffs]');
  if(target)for(const reading of readings){const card=document.createElement('article'),title=document.createElement('h3');title.textContent=reading.label;card.append(title);target.append(card);installNavigationHandoff(card,{productFamily:'TAROT',objectId:reading.readingId},personalRequest);}
  const items=arr(view.reports?.items);
  document.querySelector('[data-cx-reality-reports]').innerHTML=items.length?items.map(r=>`<article class="cx-p1-source"><strong>${esc(r.title||r.label||tr('Report','报告'))}</strong>${r.state?`<div class="cx-meta">${esc(r.state)}</div>`:''}${r.downloadHref||r.href?`<a href="${esc(r.downloadHref||r.href)}">${esc(tr('Open report','打开报告'))}</a>`:''}</article>`).join(''):empty(tr('No released report is connected here yet.','这里尚未连接已发布报告。'));
}
function renderContinuity(view){
  const c=view.continuity||{};const next=arr(c.nextStages);
  const lines=[];
  lines.push(`<div class="cx-p1-callout"><strong>${esc(tr('Current stage','当前阶段'))}</strong><p>${esc(c.stage||tr('Not established','尚未建立'))}</p></div>`);
  lines.push(`<section class="cx-my-reality__block"><h3 class="cx-heading">${esc(tr('Available next stages','可用下一阶段'))}</h3>${next.length?listHtml(next):empty(tr('No next stage has been established.','尚未建立下一阶段。'))}</section>`);
  if(c.nextReviewAt)lines.push(`<section class="cx-my-reality__block"><h3 class="cx-heading">${esc(tr('Next review','下一次复核'))}</h3><p>${esc(c.nextReviewAt)}</p></section>`);
  lines.push(`<p class="cx-p1-note">${esc(c.requiresExplicitConsent?tr('Persistent continuation requires explicit consent.','持续保存需要明确同意。'):tr('Continuation follows the upstream Journey authority.','持续过程服从上游 Journey authority。'))}</p>`);
  document.querySelector('[data-cx-reality-continuity]').innerHTML=lines.join('');
}
function renderSide(view){
  const c=view.continuity||{},side=view.sideContext||{};
  document.querySelector('[data-cx-stage]').textContent=c.stage||tr('Not established','尚未建立');
  const progress=document.querySelector('[data-cx-progress]');const stages=[c.stage,...arr(c.nextStages)].filter(Boolean);progress.innerHTML=stages.length?stages.map((_,i)=>`<span data-state="${i===0?'current':'next'}" aria-hidden="true"></span>`).join(''):'';
  document.querySelector('[data-cx-next-stages]').innerHTML=arr(c.nextStages).length?listHtml(c.nextStages):empty(tr('No next stage established.','尚未建立下一阶段。'));
  document.querySelector('[data-cx-side-evidence]').textContent=String(side.evidenceCount||0);document.querySelector('[data-cx-side-unknown]').textContent=String(side.unknownCount||0);document.querySelector('[data-cx-side-knowledge]').textContent=String(arr(side.knowledge).length);document.querySelector('[data-cx-side-reports]').textContent=String(arr(view.reports?.items).length);
  const cta=document.querySelector('[data-cx-continuation-cta]'),state=document.querySelector('[data-cx-continuation-state]');
  if(c.available&&c.href){cta.href=c.href;cta.hidden=false;state.textContent=c.requiresExplicitConsent?tr('Explicit consent is required before persistent continuation.','持续保存前需要明确同意。'):''}else{cta.hidden=true;state.textContent=tr('No continuation route is currently established.','当前尚未建立持续路径。')}
}

export function render(input){
  if(!inPersonal())return;
  paint(input);
}
function paint(input){
  renderRealityNavigationNetwork(document.querySelector('[data-reality-network]'),input?.graphProjection,{locale:locale()});
  renderNavigationFormationConcept(document.querySelector('[data-network-formation]'),{locale:locale()});
  const view=normalizeWorkspace(input);currentView=view;setWorkspaceLoadState('ready');restoreWorkspaceTab();renderContextSummary(view);renderOverview(view);renderCurrent(view);renderPerspectives(view);renderReading(view);renderNavigation(view);renderActions(view);renderObservations();renderReview(view);renderHistory(view);renderReports(view);renderContinuity(view);renderSide(view);
}
let refreshLivingReality;
function setWorkspaceLoadState(state){
 currentLoadState=state;document.body.dataset.realityLoadState=state;
 const loading=state==='loading',blocked=!currentView&&state!=='ready';
 const status=document.querySelector('[data-reality-load-status]'),retry=document.querySelector('[data-reality-load-retry]');
 if(status){status.textContent=loading?tr('Loading your current view…','正在读取当前视图……'):state==='error'?tr('Your view could not be loaded. Your information has not been cleared. Retry when you are ready.','当前视图读取失败，原有资料没有被清除。请重试。'):'';status.hidden=state==='ready';}
 if(retry){retry.hidden=state!=='error';retry.disabled=loading;}
 for(const e of document.querySelectorAll('[data-cx-tab],[data-reality-structure-tab]')){e.disabled=blocked;e.setAttribute('aria-busy',String(loading));}
 document.querySelector('[data-cx-workspace]')?.setAttribute('aria-busy',String(loading));
 refreshLivingReality?.();
}
async function loadCurrent(){
 if(!inPersonal()||pendingRead)return;
 const signal=personalSignal;
 const request={};
 pendingRead=request;
 setWorkspaceLoadState('loading');
 try{
  const response=await personalRequest(`/api/customer-my-reality?locale=${encodeURIComponent(locale())}${new URLSearchParams(location.search).get('externalContextRef')==='WORLD_PUBLIC_CONTEXT'?'&externalContextRef=WORLD_PUBLIC_CONTEXT':''}`,{signal,cache:'no-store',credentials:'same-origin'});
  if(response.status===401 && request===pendingRead && !signal.aborted){
    window.dispatchEvent(new Event('phios:account-logout'));
    return;
  }
  const payload=await response.json();if(!response.ok||!payload?.ok)throw Error('REALITY_LOAD_FAILED');
  if(request===pendingRead&&!signal.aborted)render(payload.workspace||payload.view);
 }catch{if(request===pendingRead&&!signal.aborted)setWorkspaceLoadState('error');}
 finally{if(request===pendingRead)pendingRead=null;}
}
function boot(){
  installTabs();
  let restoringTab=false;
  const restoreTab=()=>{const url=new URL(location.href),hashId=url.hash.match(/^#reality-tab=([a-z]+)$/)?.[1],queryId=url.searchParams.get('view'),id=hashId||(['current','navigation','review'].includes(queryId)?queryId:'overview');const button=document.querySelector('[data-cx-tab="'+id+'"]');if(button&&button.getAttribute('aria-selected')!=='true'){restoringTab=true;try{button.click();}finally{restoringTab=false;}}};
  for(const button of document.querySelectorAll('[data-cx-tab]')){button.addEventListener('click',()=>{if(restoringTab)return;const next=new URL(location.href);next.searchParams.delete('view');next.hash='reality-tab='+button.dataset.cxTab;if(next.href!==location.href)history.pushState(null,'',next);});}
  restoreWorkspaceTab=restoreTab;setWorkspaceLoadState('loading');
  document.querySelector('[data-reality-load-retry]')?.addEventListener('click',()=>void loadCurrent());
  document.querySelector('[data-cx-start-reality]')?.removeAttribute('disabled');
  window.addEventListener('hashchange',restoreTab);window.addEventListener('popstate',restoreTab);restoreTab();
  const dialog=document.getElementById('cx-reality-intake');
  document.querySelector('[data-cx-start-reality]')?.addEventListener('click',()=>dialog?.showModal());
  document.querySelector('[data-cx-reality-form]')?.addEventListener('submit',async event=>{event.preventDefault();if(!inPersonal())return;const form=event.currentTarget,status=form.querySelector('[data-cx-reality-form-status]');if(!form.elements.consent.checked)return;const version=++submission;pendingRead=null;setStatus(status,tr('Building your temporary current view…','正在建立你的临时当前视图…'));const data=Object.fromEntries(new FormData(form).entries());try{const payload=await postJson('/api/customer-my-reality',{...data,locale:locale(),consent:true},{request:personalRequest});if(version!==submission)return;render(payload.workspace||payload.view);setStatus(status,tr('Current view ready. Nothing was saved automatically.','当前视图已建立，没有任何内容被自动保存。'),'success');setTimeout(()=>{if(version===submission)dialog?.close();},450)}catch{if(version!==submission)return;setStatus(status,tr('This view could not be created right now.','目前无法建立这个视图。'),'error')}});
  document.querySelector('[data-cx-observe-form]')?.addEventListener('submit',event=>{event.preventDefault();if(!inPersonal())return;const data=Object.fromEntries(new FormData(event.currentTarget).entries());const whatHappened=String(data.whatHappened||'').trim();if(!whatHappened)return;sessionObservations.push({whatHappened,newEvidence:String(data.newEvidence||'').trim(),change:String(data.change||'').trim()});event.currentTarget.reset();renderObservations()});
  let handoffRequested=new URLSearchParams(location.search).get('handoff')==='1' && !new URL(location.href).searchParams.has('subjectId');
  const nonce=location.hash.slice(1);let received=false;
  window.addEventListener('phios:reality-handoff-request',()=>{if(received&&currentView)window.dispatchEvent(new CustomEvent('phios:reality-handoff-received',{detail:{workspace:currentView}}));});
  const receive=event=>{if(!inPersonal()||received||!window.opener||event.source!==window.opener||event.origin!==location.origin||event.data?.type!=='PHIOS_CX_REALITY_HANDOFF'||event.data?.nonce!==nonce||!event.data?.viewModel)return;received=true;render(event.data.viewModel);window.opener.postMessage({type:'PHIOS_CX_MY_REALITY_RECEIVED',nonce},location.origin);window.removeEventListener('message',receive);window.dispatchEvent(new CustomEvent('phios:reality-handoff-received',{detail:{workspace:event.data.viewModel}}));history.replaceState(null,'',location.pathname+location.search);};
  function open(signal,request,verified){
    personalRequest=request;
    personalSignal=signal;
    setWorkspaceLoadState('loading');
    if(verified)void installSelfSourcePicker(signal,request);
    if(handoffRequested&&window.opener&&/^[0-9a-f-]{36}$/i.test(nonce)){window.addEventListener('message',receive);window.opener.postMessage({type:'PHIOS_CX_MY_REALITY_READY',nonce},location.origin);}
    else void loadCurrent();
    handoffRequested=false;
  }
  function clear(){
    personalSignal=null;
    personalRequest=null;
    pendingRead=null;
    ++submission;
    received=false;
    window.removeEventListener('message',receive);
    sessionObservations.length=0;
    dialog?.close();
    for(const form of document.querySelectorAll('[data-cx-reality-form],[data-cx-observe-form]')){
      form.autocomplete='off';
      form.reset();
    }
    setStatus(document.querySelector('[data-cx-reality-form-status]'),'');
    // Rewrite every personal projection, including inactive panels and graph handlers.
    paint({});
    currentView=null;
    document.querySelector('[data-cx-continuation-cta]')?.removeAttribute('href');
    setWorkspaceLoadState('loading');
  }
  void installSubjectWorkspace({open,clear});
  reRenderOnLocale(()=>{const loadState=currentLoadState;if(currentView)render(currentView);setWorkspaceLoadState(loadState)})
}
boot();

// Presentation navigation only: reuse the existing intake and workspace tabs.
document.querySelector('[data-reality-structure-start]')?.addEventListener('click',()=>document.getElementById('cx-reality-intake')?.showModal());
for(const button of document.querySelectorAll('[data-reality-structure-tab]'))button.addEventListener('click',()=>{const tab=document.querySelector('[data-cx-tab="'+button.dataset.realityStructureTab+'"]');tab?.click();document.querySelector('[data-cx-workspace]')?.scrollIntoView({behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth',block:'start'});tab?.focus({preventScroll:true});});

document.addEventListener('click',event=>{const button=event.target.closest('[data-external-ignore]');if(!button||!currentView?.externalReality)return;const id=button.dataset.externalIgnore;const graph=currentView.graphProjection;const graphProjection=graph?{...graph,G1:{...graph.G1,nodes:graph.G1.nodes.filter(n=>!(n.type==='EXTERNAL_CURRENT'&&n.id.endsWith(':external:'+id)))}}:graph;currentView={...currentView,graphProjection,externalReality:{...currentView.externalReality,items:currentView.externalReality.items.filter(i=>i.eventId!==id)},currentReality:{...currentView.currentReality,evidence:arr(currentView.currentReality?.evidence).filter(i=>i.eventId!==id)}};render(currentView);});

// A public perspective only supplies a reading prompt. Never select an account or subject from it.
{
 const prompts={
 "personal": [
  ["Personal", "个人"],
  ["What matters to me now?", "现在对我最重要的是什么？"]
 ],
 "family": [
  ["Family", "家庭"],
  ["What needs to be discussed together?", "有哪些事情需要一起讨论？"]
 ],
 "team": [
  ["Team", "团队"],
  ["What must be delivered, for whom, and by when? Describe what a usable result looks like. Finishing individual tasks does not by itself show that the shared goal was reached.", "要为谁、在什么时候交付什么？先描述怎样才算可以使用的成果。个人任务完成，不等于共同目标已经达成。"]
 ],
 "business": [
  ["Business", "企业"],
  ["Where does value actually come from?", "价值从哪里产生？"]
 ],
 "institution": [
  ["Institution", "机构"],
  ["Who needs the service?", "服务对象与需要"]
 ],
 "country": [
  ["Country", "国家"],
  ["Which country and year are we discussing?", "正在讨论哪个国家与年份？"]
 ]
};
 const key=new URL(location.href).searchParams.get('perspective');
 const journey=document.querySelector('[data-professional-journey]');
 if(journey&&Object.hasOwn(prompts,key)){
  const [name,question]=prompts[key];
  const panel=document.createElement('aside');
  panel.dataset.perspectivePrompt=key;
  const back=document.createElement('a'),prompt=document.createElement('p'),scope=document.createElement('p');
  function renderPrompt(){
   back.href='/subjects/'+key+'/?locale='+locale();
   back.textContent='← '+tr(...name);
   prompt.textContent=tr(...question);
   scope.textContent=tr('This question is for reflection. Your workspace and permissions stay unchanged. Only use information you may access.','此问题仅供思考。当前工作区和权限保持不变，请仅使用获授权的资料。');
  }
  panel.append(back,prompt,scope);journey.prepend(panel);
  renderPrompt();reRenderOnLocale(renderPrompt);
 }
}

import {installLivingReality} from './living-reality-r4.js';
refreshLivingReality=installLivingReality(inPersonal,()=>currentView,()=>currentLoadState==='ready');
