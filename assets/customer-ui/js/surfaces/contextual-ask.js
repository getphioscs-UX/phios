import {currentWorldQuestion} from '../../../js/pages/civilization-atlas/world-journey-state-r3.js';
import {installScamAskControls,renderScamAskReview} from './scam-ask-controls.js';
import {installAskServiceStatus} from './public-service-status.js';
import {publicEntryAnswer} from '../../../js/pages/public-entry-answer.js';
import {installAskReportHandoff} from '../report-context-ui.js';
import {accountRequest} from './secure-drafts.js';
import {normalizeAskContext} from '../ask-context-contract.js';
import {renderStructuredAnswer} from './structured-answer.js';
import {arr,esc,locale,postJson,reRenderOnLocale,setStatus,tr} from './runtime-ui.js';
import {handoffToMyReality} from '../handoff.js';
import {installCapabilityOverview,renderEntryResult} from '../../../js/ask-entry-ui.js';

function worldSelectionFromURL(){try{const raw=new URL(location.href).searchParams.get('worldScope');if(!raw||raw.length>4000)return null;const s=JSON.parse(raw);return s&&typeof s==='object'&&!Array.isArray(s)?s:null;}catch{return null;}}
let view=null, seedLoading=false, seedFailed=false, followUp=null;
const empty=message=>`<div class="cx-p1-empty">${esc(message)}</div>`;
const CX_R31_HANDOFF_ROUTES=Object.freeze({RELATIONSHIP:'/perspectives/relationship/',PROFILE:'/perspectives/profile/',FINANCIAL:'/professional/financial/',SPECIALIST:'/perspectives/',PROFESSIONAL:'/professional/'});
const emitCxR31=(name,detail={})=>document.dispatchEvent(new CustomEvent('phi:cx-r31',{detail:{name,...detail}}));

const sourceClassLabel=value=>({
  OFFICIAL_REFERENCE:tr('Official reference','官方参考'),
  GOVERNED_KNOWLEDGE:tr('PHI OS knowledge','PHI OS 知识'),
  CURRENT_PUBLIC_FACT:tr('Current public information','当前公共信息'),
  DATED_PUBLIC_REFERENCE:tr('Dated public source','注明时期的公共来源'),
  CURRENT_REALITY:tr('Current situation','当前处境'),
  SELF_REPORTED_CURRENT_REALITY:tr('Your current situation','你提供的当前处境'),
  SYMBOLIC_INTERPRETIVE:tr('Interpretive reading','解释性读取'),
  EXTERNAL_PROFILE:tr('External profile result','外部侧写结果'),
  SELF_REPORTED:tr('Your self-assessment','你的自我评估'),
  MEASURED_TASK_BASED:tr('Task performance','任务表现'),
  CONTINUITY:tr('Continuity context','持续情境'),
  PROFESSIONAL_EVIDENCE:tr('Professional material','专业资料'),
  GOVERNED_SOURCE:tr('PHI OS source','PHI OS 来源')
})[value]||tr('Source','来源');

const participantLabel=value=>({
  SELF:tr('You','你'),PUBLIC:tr('Public','公共'),A_AND_B:tr('You + Person B','你 + 对方'),
  CASE_PARTICIPANTS:tr('Case participants','个案参与者')
})[value]||value||'';

const scopeLabel=value=>{
  if(!value)return '';
  if(String(value).startsWith('RELATIONSHIP:'))return tr('This relationship','这段关系');
  return ({QUESTION:tr('This question','这个问题'),SOURCE:tr('Selected source','所选来源'),READING:tr('This reading','这份读取'),RELATIONSHIP:tr('This relationship','这段关系'),PROFILE:tr('This profile','这份侧写'),REALITY:tr('My Reality','我的现实'),PROFESSIONAL_CASE:tr('Professional case','专业个案'),NONE:''})[value]||value;
};

const systemLabel=value=>({
  AVAILABLE:tr('Available','可使用'),
  DATED_REFERENCE_AVAILABLE:tr('Approved for the stated date only','仅限已批准的指定日期'),
  DATED_REFERENCE_ONLY:tr('Locked date; not current','锁定日期，不代表当前'),
  CURRENT:tr('Current at retrieval','取得时为当前资料'),
  FRESH:tr('Recently retrieved','近期取得'),
  STALE:tr('May be out of date','可能已经过时'),
  CURRENT_SESSION:tr('For this question','仅用于这个问题'),
  VERSIONED:tr('Versioned reference','版本化参考'),
  NOT_USED:tr('Not used','未使用'),
  NOT_REQUIRED:tr('Not required','不需要'),
  BOUNDED_PROVIDER:tr('Coverage depends on the available source','覆盖范围取决于当前可用来源'),
  SELF_REPORTED_CONTEXT_NOT_CANONICAL_REALITY:tr('Provided by you for this question; not treated as a verified fact','由你为这个问题提供；不会被当作已验证事实')
})[value]||String(value||'').replaceAll('_',' ').toLowerCase();

const list=items=>arr(items).length
  ?`<ul class="cx-p1-list">${items.map(x=>`<li>${esc(typeof x==='string'?systemLabel(x):x?.description||x?.title||x?.label||'')}</li>`).join('')}</ul>`
  :empty(tr('Nothing additional is available here.','这里没有额外内容。'));

function selectedKnowledgeContext(form){
  const input=form.querySelector('[data-cx-seeded-context][data-context-type="KNOWLEDGE"]:checked');
  if(!input)return null;
  let retrievalScope=null;try{retrievalScope=JSON.parse(input.dataset.retrievalScope||'null')}catch{}
  return {sourceVersion:input.dataset.sourceVersion||null,contextRef:input.dataset.contextRef,contextLabel:input.dataset.contextLabel||tr('Selected knowledge source','已选择知识来源'),contextRoute:input.dataset.contextRoute||'/knowledge/',contextSummary:input.dataset.contextSummary||null,readingPath:input.dataset.readingPath||null,relatedKnowledgeRef:input.dataset.relatedKnowledgeRef||null,retrievalScope};
}

function selectedRequest(form){
  const navigationRecordId=new URL(location.href).searchParams.get('navigationRecordId');
  if(navigationRecordId)return {navigationHandoff:{recordId:navigationRecordId},contexts:[],questionOnly:true};
  const contexts=[];
  if(form.elements.questionOnly.checked)return {questionOnly:true,contexts:[],knowledgeContext:null};
  if(form.elements.contextKnowledge.checked)contexts.push({contextType:'KNOWLEDGE'});
  if(form.elements.contextReality.checked)contexts.push({contextType:'CURRENT_REALITY'});
  form.querySelectorAll('[data-cx-seeded-context]:checked').forEach(input=>contexts.push({contextType:input.dataset.contextType,contextRef:input.dataset.contextRef}));
  return {questionOnly:false,contexts,knowledgeContext:selectedKnowledgeContext(form)};
}

function guidedContext(form){
  return {
    whatIsHappening:String(form.elements.whatIsHappening?.value||'').trim(),
    howLong:String(form.elements.howLong?.value||'').trim(),
    whatChanged:String(form.elements.whatChanged?.value||'').trim(),
    whatMattersMostNow:String(form.elements.whatMattersMostNow?.value||'').trim()
  };
}

function syncLocalizedInputs(form){
  if(form?.elements?.question)form.elements.question.placeholder=tr('What feels uncertain, current, or important?','什么让你感到不确定、正在变化，或现在最重要？');
  const routing=form?.querySelector('[data-routing-label]');if(routing)routing.textContent=tr('How would you like to continue? ','你想如何继续？ ');
  const options=form?.elements?.guidedRoutingMode?.options;if(options){options[0].textContent=tr('Answer or clarify','回答或澄清');options[1].textContent=tr('Help me choose a method','帮助我选择方法');}
}

function syncSelection(form){
  const scamMode=form.elements.askTask?.value==='SCAM_CHECK';
  const contextPanel=document.querySelector('[data-cx-add-context]');if(contextPanel)contextPanel.hidden=scamMode;
  if(scamMode){
    document.querySelector('[data-cx-current-reality-fields]').hidden=true;
    document.querySelector('[data-cx-context-disclosure-title]').textContent=tr('Using: Your reported request and selected country references','使用：你描述的请求与所选国家参考');
    document.querySelector('[data-cx-context-disclosure] p').textContent=tr('No account context is read. No model, live database lookup, automatic saving or reporting.','不读取账户情境，不调用模型或实时数据库，不自动保存或报案。');
    syncLocalizedInputs(form);return;
  }
  const none=form.elements.questionOnly,knowledge=form.elements.contextKnowledge,reality=form.elements.contextReality;
  if(none.checked){knowledge.checked=false;reality.checked=false;form.querySelectorAll('[data-cx-seeded-context]').forEach(x=>x.checked=false);}
  if((knowledge.checked||reality.checked||[...form.querySelectorAll('[data-cx-seeded-context]')].some(x=>x.checked))&&none.checked)none.checked=false;
  document.querySelector('[data-cx-current-reality-fields]').hidden=!reality.checked;
  const selected=[];
  if(knowledge.checked)selected.push(tr('PHI OS knowledge','PHI OS 知识'));
  if(reality.checked)selected.push(tr('My current situation','我的当前处境'));
  form.querySelectorAll('[data-cx-seeded-context]:checked').forEach(x=>selected.push(x.dataset.contextLabel||x.dataset.contextType));
  const title=document.querySelector('[data-cx-context-disclosure-title]');
  if(title)title.textContent=none.checked?tr('Using: Question only','使用：仅问题'):selected.length?tr(`Using: ${selected.join(' · ')}`,`使用：${selected.join(' · ')}`):tr('Using: Nothing selected','使用：尚未选择');
  const p=document.querySelector('[data-cx-context-disclosure] p');
  if(p){
    p.textContent=none.checked
      ?tr('Question only. No personal information will be added automatically, and nothing is saved here.','只问问题。不会自动加入个人资料，这里也不会自动保存内容。')
      :selected.length
        ?tr(`Using: ${selected.join(' · ')}. Nothing is saved automatically.`,`参考：${selected.join(' · ')}。不会自动保存。`)
        :tr('Nothing is selected yet. No personal information will be added automatically.','尚未选择参考内容，也不会自动加入个人资料。');
  }
  syncLocalizedInputs(form);
}

function sourceMeta(s){
  const values=[sourceClassLabel(s.sourceClass)];
  const participant=participantLabel(s.participant),scope=scopeLabel(s.caseScope);
  if(participant)values.push(participant);
  if(scope)values.push(scope);
  if(s.scope)values.push(s.scope);
  if(s.reviewedAt)values.push(tr('Reference reviewed: ','参考复核日期：')+s.reviewedAt);
  return values.join(' · ');
}

function sourceLink(s){
  if(!s.href)return '';
  const external=/^https:\/\//i.test(s.href);
  return `<a href="${esc(s.href)}"${external?' target="_blank" rel="noopener"':''}>${esc(tr('Open source','打开来源'))}</a>`;
}

function sourceCard(s){
  const limits=arr(s.limitations).map(systemLabel).filter(Boolean);
  return `<article class="cx-contextual-ask__source"><strong>${esc(s.label||tr('Source','来源'))}</strong><div class="cx-meta">${esc(sourceMeta(s))}</div>${s.excerpt?`<p>${esc(String(s.excerpt).length>180?String(s.excerpt).slice(0,180)+'…':s.excerpt)}</p>`:''}${sourceLink(s)}${s.retrievedAt?`<div class="cx-meta">${esc(tr('Date','日期'))}: ${esc(s.retrievedAt)}${s.freshness?` · ${esc(systemLabel(s.freshness))}`:''}</div>`:''}${limits.length?`<div class="cx-meta">${esc(tr('Keep in mind','需要注意'))}: ${esc(limits.join(' · '))}</div>`:''}</article>`;
}

function renderBasis(){
  const groups=arr(view?.answerStructure?.basedOnGroups);
  document.querySelector('[data-cx-basis-statement]').textContent=view?.basedOn?.statement||'';
  document.querySelector('[data-cx-basis-groups]').innerHTML=groups.length
    ?`<details><summary>${esc(tr('View sources','查看来源'))}</summary><div class="cx-contextual-ask__source-groups">${groups.map(g=>`<section class="cx-contextual-ask__source-group"><h3>${esc(sourceClassLabel(g.sourceClass))}</h3>${arr(g.sources).slice(0,5).map(sourceCard).join('')}</section>`).join('')}</div></details>`
    :empty(tr('No selected source supported this answer.','没有所选来源支持这个回答。'));
}

function temporalCard(label,items,current=false){
  return `<article><small>${esc(label)}</small>${arr(items).length?`<ul class="cx-p1-list">${items.map(item=>`<li><strong>${esc(item.label||tr('Source','来源'))}</strong>${item.freshness?`<span class="cx-meta"> · ${esc(systemLabel(item.freshness))}</span>`:''}</li>`).join('')}</ul>`:empty(current?tr('No time-sensitive context was used.','没有使用时间敏感的情境。'):tr('No reference or earlier-generated context was selected.','没有选择参考资料或较早生成的情境。'))}</article>`;
}

function renderTemporal(){
  if(view?.publicDatedObservations?.length){document.querySelector('[data-cx-current-vs-stable]').innerHTML='<div class="cx-p1-callout"><strong>'+esc(tr('Dated public observations','注明时期的公共观察'))+'</strong>'+view.publicDatedObservations.map(r=>'<p>'+esc(r.country)+' · '+esc(r.title)+' · '+esc(r.period)+'</p>').join('')+'<p>'+esc(tr('Statistical periods and source retrieval dates are different. These observations are not live quotes or personal findings.','统计期间与来源读取日期不同；这些观察不是实时报价或对个人的判断。'))+'</p></div>';const n=document.querySelector('[data-cx-current-facts-disclosure]');if(n)n.innerHTML='';return;}
  const temporal=view?.answerStructure?.currentVsStable||{};
  document.querySelector('[data-cx-current-vs-stable]').innerHTML=temporalCard(tr('Current / time-sensitive','当前／时间敏感'),temporal.current,true)+temporalCard(tr('Reference / generated earlier','参考／较早生成'),temporal.stable,false);
  const facts=view?.currentFacts||{};
  const node=document.querySelector('[data-cx-current-facts-disclosure]');
  if(!node)return;
  if(!facts.state||facts.state==='NOT_USED'||facts.state==='NOT_REQUIRED'){node.innerHTML='';return;}
  const dated=facts.state==='DATED_REFERENCE_AVAILABLE';
  const limitations=arr(facts.limitations).map(systemLabel).filter(Boolean);
  node.innerHTML=`<div class="cx-p1-callout"><strong>${esc(dated?tr('Dated public reference','公共日期参考'):tr('Current public information','当前公共信息'))}: ${esc(systemLabel(facts.state))}</strong>${facts.retrievedAt?`<p>${esc(tr('Retrieved','取得时间'))}: ${esc(facts.retrievedAt)}</p>`:''}${facts.freshness?`<p>${esc(tr('Status at retrieval','取得时状态'))}: ${esc(systemLabel(facts.freshness))}</p>`:''}${limitations.length?`<p>${esc(tr('Keep in mind','需要注意'))}: ${esc(limitations.join(' · '))}</p>`:''}<p>${esc(dated?tr('This locked observation does not establish a live quote or today’s policy status.','这份锁定记录不证明实时报价或今天的政策状态。'):tr('Time-sensitive public information is kept separate from PHI OS reference knowledge.','时间敏感的公共信息会与 PHI OS 的参考知识分开显示。'))}</p></div>`;
}

function renderProvenance(){
  const groups=arr(view?.provenance?.groups);
  document.querySelector('[data-cx-ask-provenance]').innerHTML=groups.length?groups.map(g=>`<section><h3 class="cx-heading">${esc(sourceClassLabel(g.sourceClass))}</h3>${arr(g.sources).map(s=>{
    const participant=participantLabel(s.participant)||tr('Not applicable','不适用');
    const scope=scopeLabel(s.caseScope)||tr('This question','这个问题');
    return `<dl><dt>${esc(tr('Source','来源'))}</dt><dd>${esc(s.label||'')}</dd><dt>${esc(tr('Source type','来源类型'))}</dt><dd>${esc(sourceClassLabel(s.sourceClass))}</dd><dt>${esc(tr('Person','对象'))}</dt><dd>${esc(participant)}</dd><dt>${esc(tr('Used for','使用范围'))}</dt><dd>${esc(scope)}</dd>${s.retrievedAt?`<dt>${esc(tr('Date','日期'))}</dt><dd>${esc(s.retrievedAt)}</dd>`:''}${s.freshness?`<dt>${esc(tr('Time status','时间状态'))}</dt><dd>${esc(systemLabel(s.freshness))}</dd>`:''}</dl>`;
  }).join('')}</section>`).join(''):empty(tr('No source details are available.','没有可显示的来源细节。'));
}

function nextStepCandidates(){
  const supplied=arr(view?.nextSteps).map(item=>({kind:String(item?.kind||item?.destination||'').toUpperCase(),label:item?.label||'',href:item?.href||null}));
  if(supplied.length)return supplied.slice(0,2);
  const legacy=view?.possibleNextStep;
  return legacy?[{kind:String(legacy.kind||'').toUpperCase(),label:legacy.label||'',href:null}]:[];
}

function renderNext(){
  const next=document.querySelector('[data-cx-next-step]');
  if(!next)return;
  const steps=nextStepCandidates().slice(0,2);
  next.innerHTML=steps.length?`<div class="cx-contextual-ask__next-list">${steps.map((step,index)=>{
    if(step.kind==='REALITY_ESCALATION'||step.kind==='REALITY')return `<button class="cx-button ${index===0?'cx-button--primary':''}" type="button" data-cx-ask-reality>${esc(step.label||tr('Continue with My Reality','在 我的现实继续'))}</button>`;
    if(step.kind==='RELATED_KNOWLEDGE'&&view?.relatedKnowledge?.[0]?.href)return `<a class="cx-button" href="${esc(view.relatedKnowledge[0].href)}" data-cx-r31-handoff="RELATED_KNOWLEDGE">${esc(step.label||tr('Explore related knowledge','查看相关知识'))}</a>`;
    const destination=step.kind.replace('_HANDOFF','');
    const route=CX_R31_HANDOFF_ROUTES[destination];
    return route?`<a class="cx-button" href="${route}" data-cx-r31-handoff="${esc(destination)}">${esc(step.label||tr('Continue','继续'))}</a>`:`<span class="cx-meta">${esc(step.label||'')}</span>`;
  }).join('')}</div>`:empty(tr('No additional next step is required.','目前不需要额外下一步。'));
  next.querySelector('[data-cx-ask-reality]')?.addEventListener('click',()=>{emitCxR31('handoffAccepted',{destination:'REALITY'});document.getElementById('cx-ask-handoff-dialog')?.showModal();});
  next.querySelectorAll('[data-cx-r31-handoff]').forEach(link=>link.addEventListener('click',()=>emitCxR31('handoffAccepted',{destination:link.dataset.cxR31Handoff})));
  emitCxR31('handoffOffered',{count:steps.length,destinations:steps.map(x=>x.kind).slice(0,2)});
}

function paidUpgradeNode(){return document.querySelector('[data-cx-paid-upgrade]')}
function hidePaidUpgrade(){const node=paidUpgradeNode();if(node)node.hidden=true}
function showPaidUpgrade(detail={}){
  const node=paidUpgradeNode();if(!node)return;
  const value=node.querySelector('[data-cx-paid-upgrade-value]'),cost=node.querySelector('[data-cx-paid-upgrade-cost]');
  const additions=arr(detail.adds).slice(0,5).map(String).filter(Boolean);
  if(value&&additions.length)value.textContent=tr(`A deeper layer adds: ${additions.join(' · ')}. It does not change the underlying truth.`,`更深一层新增：${additions.join(' · ')}。它不会改变底层事实。`);
  if(cost&&detail.creditRequirement!=null)cost.textContent=tr(`Credit requirement: ${detail.creditRequirement}. You can also review eligible plan or one-off options.`,`所需点数：${detail.creditRequirement}。你也可以查看符合条件的方案或单次选项。`);
  node.hidden=false;emitCxR31('paidUpgradeViewed',{reason:detail.reason||'ENTITLEMENT_BOUNDARY'});
}


function render(){
  if(!view)return;
  document.querySelector('[data-cx-contextual-ask-result]').hidden=false;
  const answerNode=document.querySelector('[data-cx-answer-text]'),answerText=view.scamReview?.assessment||view?.answer?.text||'';
  answerNode.textContent=answerText.length>240?answerText.slice(0,240)+'…':answerText;
  document.querySelector('[data-cx-answer-full]')?.remove();
  if(answerText.length>240){const more=document.createElement('details');more.dataset.cxAnswerFull='';const summary=document.createElement('summary');summary.textContent=tr('Read the full answer','展开完整回答');const body=document.createElement('p');body.textContent=answerText;more.append(summary,body);answerNode.after(more);}
  document.querySelector('[data-cx-answer-supporting]').innerHTML=view?.answer?.structuredAnswer?renderStructuredAnswer(view.answer.structuredAnswer,document.documentElement.lang):arr(view?.answer?.supporting).length?list(view.answer.supporting):'';
  let scamReview=document.querySelector('[data-scam-ask-review]');if(!scamReview){scamReview=document.createElement('section');scamReview.dataset.scamAskReview='';answerNode.after(scamReview);}renderScamAskReview(scamReview,view.scamReview);
  renderBasis();
  renderTemporal();
  document.querySelector('[data-cx-answer-limits]').innerHTML=list(view?.limits?.items);
  document.querySelector('[data-cx-related-knowledge]').innerHTML=arr(view?.relatedKnowledge).length?view.relatedKnowledge.map(k=>`<article class="cx-p1-source"><strong>${esc(k.title)}</strong>${k.description?`<p>${esc(k.description)}</p>`:''}${k.href?`<a href="${esc(k.href)}">${esc(tr('Explore','查看'))}</a>`:''}</article>`).join(''):empty(tr('No related knowledge or reading is available yet.','目前没有相关知识或读取。'));
  renderNext();
  renderProvenance();
  for(const selector of ['[data-cx-basis-groups]','[data-cx-current-vs-stable]','[data-cx-answer-limits]']){const card=document.querySelector(selector)?.closest('.cx-card');if(card)card.hidden=view.state==='NAVIGATION';}
  if(view?.paidUpgrade?.available===true)showPaidUpgrade(view.paidUpgrade);else hidePaidUpgrade();
}

function availabilityHelp(item,specificKnowledge){
  if(item.availability==='UNAVAILABLE')return tr('This topic has no usable explanation in this language yet. Read its sources or explicitly choose general Knowledge.','此主题尚无本语言可用的解释，请阅读来源，或明确选择通用知识提问。');
  if(specificKnowledge)return tr('Selected from the page you came from. You can remove it before asking.','来自你刚才选择的页面；提问前可以取消使用。');
  if(item.availability==='AVAILABLE_FROM_SOURCE'){
    const who=participantLabel(item.participant),scope=scopeLabel(item.caseScope);
    return [tr('Opened from the original source and ready to use.','已从原始来源带入，可以使用。'),who,scope].filter(Boolean).join(' · ');
  }
  if(item.availability==='REQUIRES_SERVER_AUTHORIZED_CONTEXT')return tr('This source is not connected to this question. It remains unavailable until the server resolves access and consent.','此来源尚未接入本次提问；服务端完成访问与同意验证前不可使用。');
  return tr('Available for this question.','可用于这个问题。');
}

async function loadSeededContexts(){
  const {contextType,contextRef,contextLabel,contextRoute,contextSummary,readingPath,relatedKnowledgeRef,retrievalScope}=normalizeAskContext(new URLSearchParams(location.search));
  const node=document.querySelector('[data-cx-seeded-contexts]');
  if(!node)return;
  delete node.dataset.r6SourceLoadFailure;
  if(!contextType){node.innerHTML='';return;}
  seedLoading=true;seedFailed=false;
  let visualSourceLoadFailure=false;
  try{
    const response=await fetch(`/api/customer-contextual-ask?locale=${encodeURIComponent(locale())}&contextType=${encodeURIComponent(contextType)}&contextRef=${encodeURIComponent(contextRef||'')}`,{cache:'no-store',credentials:'same-origin',signal:AbortSignal.timeout(12000)});
    visualSourceLoadFailure=response.status>=500||response.status===429;
    if(!response.ok)throw Error('SELECTED_SOURCE_UNAVAILABLE');
    const payload=await response.json();
    const seeded=arr(payload?.availability).filter(x=>x.requestedContextRef||x.contextType===contextType).filter(x=>x.contextType!=='CURRENT_REALITY');
    if(seeded.some(x=>x.requestedContextRef&&x.availability==='UNAVAILABLE')){seedFailed=true;const general=document.querySelector('[name="contextKnowledge"]');if(general)general.checked=false;const panel=node.closest('details');if(panel)panel.open=true;}
    node.innerHTML=seeded.map(x=>{
      const specificKnowledge=x.contextType==='KNOWLEDGE'&&x.requestedContextRef;
      const label=specificKnowledge?(x.sourceLabel||contextLabel||tr('Selected knowledge source','已选择知识来源')):x.label;
      const available=x.availability==='AVAILABLE'||x.availability==='AVAILABLE_FROM_SOURCE';
      const checked=available&&(specificKnowledge||x.availability==='AVAILABLE_FROM_SOURCE');
      return `<label class="cx-context-choice" data-availability="${esc(x.availability)}"><input type="checkbox" data-cx-seeded-context data-context-type="${esc(x.contextType)}" data-context-ref="${esc(x.requestedContextRef||'')}" data-source-version="${esc(x.sourceVersion||'')}" data-context-label="${esc(label)}" data-context-route="${esc(contextRoute||'/knowledge/')}" data-context-summary="${esc(contextSummary||'')}" data-reading-path="${esc(readingPath||'')}" data-related-knowledge-ref="${esc(relatedKnowledgeRef||'')}" data-retrieval-scope="${esc(retrievalScope||'')}" ${checked?'checked':''} ${available?'':'disabled'}><span><strong>${esc(label)}</strong><small>${esc(availabilityHelp(x,specificKnowledge))}</small></span></label>`;
    }).join('');
    if(node.querySelector('[data-context-type="KNOWLEDGE"]:checked')&&document.querySelector('[name="contextKnowledge"]'))document.querySelector('[name="contextKnowledge"]').checked=false;
  }catch(error){
    seedFailed=true;
    if(visualSourceLoadFailure||error instanceof TypeError||['AbortError','TimeoutError'].includes(error?.name)){node.dataset.r6SourceLoadFailure='true';const panel=node.closest('details');if(panel)panel.open=true;}
    node.innerHTML=`<div class="cx-p1-callout">${esc(tr('The selected source could not be loaded. Retry, or explicitly choose Knowledge only.','所选来源暂时无法载入。请重试，或明确选择只使用知识提问。'))}</div>`;
  }finally{seedLoading=false;queueMicrotask(()=>document.dispatchEvent(new Event('phios:ask-source-rendered')));}
}

function errorMessage(code,httpStatus){
  if(String(code)==='ASK_SELECTED_METHOD_INVALID')return tr('The selected method is not recognized. Reopen its original method page.','无法识别所选方法，请从原方法页面重新进入。');
  const value=String(code||'');
  if(value==='PUBLIC_ASK_FOLLOWUP_EXPIRED_OR_CHANGED'||value==='PUBLIC_ASK_FOLLOWUP_SCOPE_MISMATCH')return tr('This conversation reference has expired or changed. Your question is kept; send it again to start a new public-source question.','这次对话的来源引用已到期或变更。已保留你的问题，请重新发送以开始新的公开来源提问。');
  if(/temporarily_unavailable|READ_ONLY|MAINTENANCE/i.test(value)||httpStatus===503&&value==='REQUEST_FAILED')return tr('Ask is temporarily unavailable. Public readings remain available; changing sources or signing in does not remove this maintenance restriction.','提问服务暂不可用，公开阅读仍可使用；更换来源或登录不会解除当前维护限制。');
  if(httpStatus===401||/ACCOUNT_REQUIRED|AUTHENTICATION_REQUIRED/.test(value))return tr('Sign in to access this account feature. Signing in does not activate unavailable generation.','请登录以访问此账户功能；登录不会启用尚未开放的生成服务。');
  if(/QUOTA|ALLOWANCE|CREDIT|BUDGET/.test(value))return tr('The available allowance or budget is insufficient. No new answer was completed.','当前额度或预算不足，没有完成新答案。');
  if(/PROVIDER|MODEL_NOT|GENERATION_DISABLED/.test(value))return tr('This answering capability is not currently activated. You can continue with public readings.','此回答能力目前未激活，可继续浏览公开阅读。');
  if(httpStatus===403)return tr('This operation is not authorized for the current account and access scope.','当前账户及访问范围未获准执行此操作。');
  if(value==='SELECTED_SOURCE_VERSION_CHANGED'||value==='SELECTED_SOURCE_SCOPE_INVALID'||value==='PRIVATE_DOCTRINE_NOT_PUBLIC_SOURCE')return tr('The selected source is unavailable or has changed. Reopen the original source and choose it again.','所选来源不可用或已变更。请重新打开原始来源后再选择。');if(value==='SELECTED_SOURCE_UNAVAILABLE')return tr('The selected source could not be loaded. Retry, open the original source, or explicitly choose Knowledge only.','所选来源暂时无法载入。请重试、打开原始来源，或明确选择只使用知识提问。');
  if(value.includes('CONSENT_REQUIRED'))return tr('Please confirm the consent box for the context you selected.','请先确认你所选择情境的同意选项。');
  if(value.includes('ENTITLEMENT_REQUIRED'))return tr('That saved source is not currently available for this Ask session. Open it again from its original page if access is available.','这份已保存来源目前无法用于本次提问。若仍有访问权限，请从原始页面重新打开。');
  if(value.includes('NOT_AUTHORIZED')||value.includes('SERVER_AUTHORIZATION_REQUIRED'))return tr('This source must be opened from its original reading, relationship or profile page before Ask can use it.','这项资料必须从原本的读取、关系或 侧写页面打开后，提问才能使用。');
  if(value.includes('CURRENT_REALITY_CONTEXT_INPUT_REQUIRED'))return tr('Add a little about what is happening now, or turn off My current reality.','请补充一点现在正在发生什么，或取消「我的当前现实」。');
  return tr('This question could not be completed with the selected context. Try removing one source or asking with Knowledge only.','目前无法使用所选情境完成这个问题。你可以移除一个来源，或只使用知识再试一次。');
}

function isPaidBoundary(code){return /(ENTITLEMENT|CREDIT|ALLOWANCE|QUOTA|PAID|UPGRADE)/i.test(String(code||''))}

function boot(){
 installAskReportHandoff(document.querySelector('[data-cx-contextual-ask-form]'),{request:accountRequest,locale});
  const form=document.querySelector('[data-cx-contextual-ask-form]'),status=document.querySelector('[data-cx-contextual-ask-status]');
  if(!form)return;
  const task=document.createElement('label');task.className='ask-r1-task';task.innerHTML='<span data-cx-en="What would you like to do?" data-cx-zh="你想怎样继续？">'+tr('What would you like to do?','你想怎样继续？')+'</span><select name="askTask"><option value="ENTRY" data-cx-en="Find an entrance" data-cx-zh="找到入口">'+tr('Find an entrance','找到入口')+'</option><option value="KNOWLEDGE_BASIC" data-cx-en="Understand knowledge" data-cx-zh="理解知识">'+tr('Understand knowledge','理解知识')+'</option><option value="REALITY_NAVIGATION" data-cx-en="Continue my reality" data-cx-zh="继续我的现实">'+tr('Continue my reality','继续我的现实')+'</option></select>';form.prepend(task);
  const taskParams=new URLSearchParams(location.search),incomingContext=normalizeAskContext(taskParams),selectedMethod=incomingContext.selectedMethod||null;
  form.elements.askTask.value=taskParams.get('task')==='ENTRY'?'ENTRY':taskParams.has('contextRef')||taskParams.get('task')==='KNOWLEDGE_BASIC'||selectedMethod?'KNOWLEDGE_BASIC':'ENTRY';
  const scamControls=installScamAskControls(form);
  if(taskParams.get('task')==='SCAM_CHECK'){form.elements.askTask.value='SCAM_CHECK';scamControls.sync();}
  const methodNotice=selectedMethod?document.createElement('p'):null;
  if(methodNotice){methodNotice.dataset.askSelectedMethod=selectedMethod;methodNotice.textContent=tr('Selected method: ','已选择方法：')+selectedMethod;task.after(methodNotice);}
  if(form.elements.askTask.value==='KNOWLEDGE_BASIC'&&!taskParams.has('contextRef')){form.elements.questionOnly.checked=false;form.elements.contextKnowledge.checked=true;}
  const entryResult=document.createElement('section');entryResult.dataset.askR1Result='';entryResult.hidden=true;form.after(entryResult);installCapabilityOverview(entryResult.parentElement);
  const routing=document.createElement('label');routing.innerHTML='<span data-routing-label>'+tr('How would you like to continue? ','你想如何继续？ ')+'</span><select name="guidedRoutingMode"><option value="AUTO">'+tr('Answer or clarify','回答或澄清')+'</option><option value="GUIDE">'+tr('Help me choose a method','帮助我选择方法')+'</option></select>';form.prepend(routing);scamControls.sync();
  installAskServiceStatus(form);
  let lastSubmissionError=null;
  window.addEventListener('phios:localechange',()=>{if(lastSubmissionError)setStatus(status,errorMessage(lastSubmissionError.code,lastSubmissionError.httpStatus),'error');});
  form.dataset.askState=navigator.onLine===false?'OFFLINE':'IDLE';
  form.elements.question.addEventListener('input',()=>{if(form.getAttribute('aria-busy')!=='true')form.dataset.askState=navigator.onLine===false?'OFFLINE':form.elements.question.value.trim()?'COMPOSING':'IDLE';});
  window.addEventListener('offline',()=>{form.dataset.askState='OFFLINE';setStatus(status,tr('You are offline. Reconnect and try again.','目前离线，请联网后重试。'),'error');});
  window.addEventListener('online',()=>{if(form.getAttribute('aria-busy')!=='true'){form.dataset.askState='IDLE';setStatus(status,'');}});
  form.addEventListener('change',event=>{
    const target=event.target;
    if(target?.name==='askTask'||target?.name?.startsWith('context')||target?.name==='questionOnly'||target?.matches?.('[data-cx-seeded-context]'))followUp=null;
    if(target?.name==='askTask'&&target.value==='KNOWLEDGE_BASIC'&&form.elements.questionOnly.checked){form.elements.questionOnly.checked=false;form.elements.contextKnowledge.checked=true;}
    if(target?.matches?.('[data-cx-seeded-context][data-context-type="KNOWLEDGE"]')&&target.checked){form.elements.contextKnowledge.checked=false;form.elements.questionOnly.checked=false;}
    if(target?.matches?.('[data-cx-seeded-context]')&&target.checked)form.elements.questionOnly.checked=false;
    syncSelection(form);
  });
  form.elements.questionOnly.addEventListener('change',()=>{seedFailed=false;if(form.elements.questionOnly.checked){form.elements.contextKnowledge.checked=false;form.elements.contextReality.checked=false;}syncSelection(form);});
  form.elements.contextKnowledge.addEventListener('change',()=>{seedFailed=false;if(form.elements.contextKnowledge.checked){form.elements.questionOnly.checked=false;form.querySelectorAll('[data-cx-seeded-context][data-context-type="KNOWLEDGE"]').forEach(x=>x.checked=false);}syncSelection(form);});
  form.elements.contextReality.addEventListener('change',()=>{if(form.elements.contextReality.checked)form.elements.questionOnly.checked=false;syncSelection(form);});
  form.addEventListener('submit',async event=>{
    event.preventDefault();lastSubmissionError=null;
    const question=String(form.elements.question.value||'').trim();
    if(!question||form.getAttribute('aria-busy')==='true')return;
    if(form.elements.askTask.value==='ENTRY'&&!selectedMethod){
      form.setAttribute('aria-busy','true');
      try{const response=await fetch('/api/client-intent-route',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({question,locale:locale()}),cache:'no-store',signal:AbortSignal.timeout(10000),referrerPolicy:'no-referrer'});if(!response.ok)throw Error('ENTRY_UNAVAILABLE');const p=await response.json();p.route=await publicEntryAnswer(question,locale(),p.route);renderEntryResult(entryResult,p.route,{retry:()=>form.requestSubmit(),clarify:()=>form.elements.question.focus()});if(['BOUNDED_GENERAL_GUIDANCE','BASIC_SAFETY_GUIDANCE'].includes(p.route?.outcome)){const title=entryResult.querySelector('h2');if(title)title.textContent=p.route.outcome==='BASIC_SAFETY_GUIDANCE'?tr('Basic safety guidance','基础安全指导'):tr('General guidance and its limits','一般建议与适用边界');if(!p.route.publicAnswer?.sources?.length)entryResult.querySelector('[data-public-source-answer] details')?.remove();}setStatus(status,'');}
      catch{setStatus(status,'');renderEntryResult(entryResult,{outcome:'SERVICE_FAILURE',primaryAction:{kind:'RETRY',label:tr('Retry','重试')}},{retry:()=>form.requestSubmit(),clarify:()=>form.elements.question.focus()});const publicAnswer=document.createElement('button');publicAnswer.type='button';publicAnswer.dataset.entryPublicKnowledge='';publicAnswer.textContent=tr('Continue with public sources only — no account data','仅使用公开来源继续，不读取账户资料');publicAnswer.addEventListener('click',()=>{form.elements.questionOnly.checked=false;form.elements.contextKnowledge.checked=true;form.elements.contextReality.checked=false;form.elements.currentRealityConsent.checked=false;form.querySelectorAll('[data-cx-seeded-context]').forEach(x=>x.checked=false);form.elements.guidedRoutingMode.selectedIndex=0;form.elements.askTask.value='KNOWLEDGE_BASIC';form.elements.askTask.dispatchEvent(new Event('change',{bubbles:true}));form.requestSubmit();});entryResult.append(publicAnswer);}
      finally{form.setAttribute('aria-busy','false');}return;
    }
    if(navigator.onLine===false){form.dataset.askState='OFFLINE';setStatus(status,scamControls.request()?tr('You are offline. Pause further payments and disclosures. If money, credentials or devices are exposed, use a trusted device to contact your bank or affected service through independently verified details.','目前离线。暂停进一步付款及资料披露。如资金、凭证或设备已暴露，使用可信设备，通过独立核实的渠道联系银行或受影响服务。'):tr('You are offline. Reconnect and try again.','目前离线，请联网后重试。'),'error');return;}
    if(form.elements.askTask.value!=='SCAM_CHECK'&&(seedLoading||seedFailed)){setStatus(status,tr('The selected source is still unavailable. Reload to retry, or explicitly choose Knowledge only.','所选来源尚未载入。请刷新重试，或明确选择只使用知识提问。'),'error');return;}
    const selection=selectedRequest(form),guided=form.elements.contextReality.checked?guidedContext(form):{};
    if(form.elements.askTask.value!=='SCAM_CHECK'&&form.elements.contextReality.checked&&!form.elements.currentRealityConsent.checked){setStatus(status,tr('Confirm that the situation you entered may be used for this question.','请确认你填写的当前处境可以用于这个问题。'),'error');return;}
    setStatus(status,tr('Connecting your question to the selected sources…','正在把你的问题与所选来源连接起来…'));
    form.setAttribute('aria-busy','true');const submit=form.querySelector('[type=submit]');if(submit)submit.disabled=true;
    form.dataset.askState='RETRIEVING';
    try{
      entryResult.hidden=true;
      const worldSelection=followUp?.worldPublicContext||(new URL(location.href).searchParams.has('worldContext')?worldSelectionFromURL()||currentWorldQuestion()?.publicEvidenceSelection||currentWorldQuestion():null);const worldContext=worldSelection?{countries:worldSelection.countries||[worldSelection.resolvedCountryCode].filter(Boolean),indicators:worldSelection.indicators||[],period:worldSelection.period||worldSelection.requestedPeriod||null}:null;
      const payload=await postJson('/api/customer-contextual-ask',{...(worldContext?{worldPublicContext:worldContext,worldPreviousContext:worldContext}:{}),question,task:form.elements.askTask.value,followUpContext:followUp?.publicReceipt?{publicReceipt:followUp.publicReceipt||null,parentAnswerId:followUp.answerContext?.answerId,groundingBundleId:followUp.knowledgeContext?.groundingBundleId,followUpDepth:followUp.depth+1}:null,locale:locale(),guidedRouting:true,methodGuidanceRequested:form.elements.guidedRoutingMode.value==='GUIDE',...selection,...(selectedMethod?{selectedMethod}:{}),guidedContext:guided,contextConsent:{CURRENT_REALITY:form.elements.currentRealityConsent.checked===true},...(scamControls.request()||{})},{timeoutMs:25000});
      view=payload.scam?{...payload.view,scamReview:payload.scam}:payload.view;followUp=payload.followUp||null;
      form.dataset.askState=['SUFFICIENT','PARTIAL','INSUFFICIENT','AMBIGUOUS','CONTRADICTORY'].includes(view?.qualityOutcome)?view.qualityOutcome:(view?.state||'IDLE');
      render();
      setStatus(status,'','success');
      document.querySelector('[data-cx-contextual-ask-result]').scrollIntoView({behavior:'smooth',block:'start'});
    }catch(error){
      form.dataset.askState=navigator.onLine===false?'OFFLINE':error?.code==='SELECTED_SOURCE_UNAVAILABLE'?'SOURCE_UNAVAILABLE':'ERROR';
      lastSubmissionError=error;
      if(['PUBLIC_ASK_FOLLOWUP_EXPIRED_OR_CHANGED','PUBLIC_ASK_FOLLOWUP_SCOPE_MISMATCH'].includes(error?.code)||followUp?.publicReceipt&&error?.code==='SELECTED_SOURCE_VERSION_CHANGED')followUp=null;
      setStatus(status,scamControls.request()?tr('The check is unavailable. Pause further payments and disclosures. If money, credentials or devices are exposed, use a trusted device to contact your bank or affected service through independently verified details. No safety result has been established.','核对暂不可用。暂停进一步付款及资料披露。如资金、凭证或设备已暴露，使用可信设备，通过独立核实的渠道联系银行或受影响服务；目前没有安全结论。'):error?.code==='REQUEST_TIMEOUT'?tr('This is taking longer than expected. Please try again, or browse articles.','这次等待较久，请重试，或先浏览文章。'):errorMessage(error?.code,error?.httpStatus),'error');
      let fallback=document.querySelector('[data-ask-public-fallback]');if(!fallback){fallback=document.createElement('nav');fallback.dataset.askPublicFallback='';status.after(fallback);}fallback.replaceChildren();if(error?.httpStatus===503&&form.elements.askTask.value!=='SCAM_CHECK'){for(const [href,label]of[['/search/?'+new URLSearchParams({q:question,locale:locale()}),tr('Search public sources','搜索公开来源')],['/knowledge/?locale='+locale(),tr('Read published knowledge','阅读公开知识')]]){const a=document.createElement('a');a.href=href;a.textContent=label;a.style.marginInlineEnd='16px';fallback.append(a);}}
      if(isPaidBoundary(error?.code))showPaidUpgrade({reason:String(error?.code||'ENTITLEMENT_BOUNDARY'),adds:['new structure','new combination','new timing','new context','new continuity']});
    }finally{form.setAttribute('aria-busy','false');if(submit)submit.disabled=false;}
  });
  document.querySelector('[data-cx-ask-handoff-confirm]')?.addEventListener('click',async()=>{
    const consent=document.querySelector('[data-cx-ask-handoff-consent]'),s=document.querySelector('[data-cx-ask-handoff-status]');
    if(!consent?.checked){setStatus(s,tr('Confirm that you want to continue this question in My Reality.','请确认你要把这个问题带到 我的现实继续。'),'error');return;}
    try{
      setStatus(s,tr('Preparing My Reality…','正在准备我的现实…'));
      await handoffToMyReality({sourceType:'ASK',viewModel:view,statusNode:s});
      setStatus(s,tr('My Reality opened.','我的现实已打开。'),'success');
    }catch{setStatus(s,tr('The handoff could not be completed right now.','目前无法完成带入。'),'error');}
  });
  document.querySelector('[data-cx-paid-continue-knowledge]')?.addEventListener('click',()=>{
    form.elements.contextKnowledge.checked=true;
    form.elements.contextReality.checked=false;
    form.elements.questionOnly.checked=false;
    form.querySelectorAll('[data-cx-seeded-context]').forEach(x=>x.checked=false);
    const panel=document.querySelector('[data-cx-add-context]');if(panel)panel.open=false;
    hidePaidUpgrade();syncSelection(form);form.elements.question.focus();
    emitCxR31('paidUpgradeContinueKnowledge');
  });
  const initial=new URLSearchParams(location.search).get('q');
  if(initial&&!form.elements.question.value)form.elements.question.value=initial.slice(0,500);
  loadSeededContexts().finally(()=>syncSelection(form));
  syncSelection(form);
  reRenderOnLocale(()=>{if(methodNotice)methodNotice.textContent=tr('Selected method: ','已选择方法：')+selectedMethod;loadSeededContexts().finally(()=>syncSelection(form));if(view)render();});
}

boot();
