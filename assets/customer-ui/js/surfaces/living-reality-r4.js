import {locale,tr,esc,arr,reRenderOnLocale} from './runtime-ui.js';
import './profile-visitor-r1.js';

// Only the approved vector paths are shared with the design reference.
const iconPaths={report:'<path d="M6 3h9l4 4v14H6a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2Z"/><path d="M14 3v5h5M8 17v-4m4 4v-7m4 7v-3"/>',calendar:'<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M7 2v6m10-6v6M3 10h18m-13 5 3 3 5-6"/>',shield:'<path d="M12 2 21 6v6c0 4.5-4 7.8-9 10-5-2.2-9-5.5-9-10V6l9-4Z"/><path d="M12 7v10m3-8H11a2 2 0 1 0 0 4h2a2 2 0 1 1 0 4H9"/>',academy:'<path d="m2 9 10-5 10 5-10 5-10-5Zm4 2.5V17c3 3 9 3 12 0v-5.5M22 9v7"/>',globe:'<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c5 5 5 13 0 18-5-5-5-13 0-18Z"/>',user:'<circle cx="12" cy="8" r="3"/><path d="M5 21v-3a7 7 0 0 1 14 0v3"/>',chat:'<path d="M4 4h16v12H10l-6 5V4Z"/><path d="M8 8h8M8 12h5"/>',people:'<circle cx="12" cy="7" r="3"/><circle cx="4" cy="10" r="2"/><circle cx="20" cy="10" r="2"/><path d="M6 21v-3a6 6 0 0 1 12 0v3M1 19v-2a4 4 0 0 1 4-4m18 6v-2a4 4 0 0 0-4-4"/>',mountain:'<path d="m2 20 7-12 4 6 3-9 6 15H2Z"/><path d="m7 12 2 2 2-2"/>',sprout:'<path d="M12 22V13m0 0C5 13 3 8 3 4c6 0 9 4 9 9Zm0 0c1-6 4-9 9-9 0 5-3 9-9 9Z"/><path d="M7 22h10"/>',compass:'<circle cx="12" cy="12" r="9"/><path d="m15 8-2 6-6 2 2-6 6-2Z"/>',bolt:'<path d="m13 2-9 12h7l-1 8 10-13h-8l1-7Z"/>',clipboard:'<rect x="5" y="3" width="14" height="18" rx="2"/><path d="M9 3V2h6v1M8 9h8M8 13h8m-8 4 2 2 4-4"/>',star:'<circle cx="12" cy="12" r="10"/><path d="m12 4 2.5 5.5 6 .5-4.5 4 1 6-5-3-5 3 1-6-4.5-4 6-.5 2.5-5.5Z"/>',pie:'<circle cx="12" cy="12" r="10"/><path d="M12 2v10l9 4M12 12l-6 8"/>',network:'<circle cx="12" cy="12" r="3"/><circle cx="4" cy="4" r="2"/><circle cx="20" cy="4" r="2"/><circle cx="4" cy="20" r="2"/><circle cx="20" cy="20" r="2"/><path d="m6 6 4 4m4 0 4-4M6 18l4-4m4 0 4 4"/>',download:'<rect x="5" y="2" width="14" height="20" rx="2"/><path d="M12 6v10m-4-4 4 4 4-4M8 19h8"/>',book:'<path d="M12 5C8 2 4 2 2 3v16c4-1 7 0 10 2 3-2 6-3 10-2V3c-2-1-6-1-10 2Zm0 0v16"/>',arrow:'<path d="M4 12h15m-6-6 6 6-6 6"/>'};
const icon=(id,tone)=>'<span class="lr-icon lr-'+tone+'" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round">'+iconPaths[id]+'</svg></span>';
const services=[
 ['/professional/reports/','report','sand','My Reports','我的报告','Financial, business and method reports','财务、企业及方法报告'],
 ['/professional/appointments/','calendar','mint','Professional & Booking','专业服务与预约','Requests and follow-up','预约申请与回访'],
 ['/professional/financial/','shield','blue','Financial & Will','财务与遗嘱','Records and will preparation','财务记录与遗嘱准备'],
 ['/academy/','academy','lilac','Academy','学院','Learning and course access','学习与课程权益'],
 ['/books/','book','rose','PHI OS Books','PHI OS 原著','Explore the eight volumes','探索八册书系'],
 ['/world/','globe','sage','World','世界','Public conditions and sources','公共现实与依据']
];
const evidenceIcons=[['bolt','sand'],['clipboard','mint'],['star','lilac'],['compass','mint'],['pie','rose'],['network','lilac'],['download','sand']];
const link=(url,hash='')=>url+'?locale='+locale()+hash;
const card=(url,glyph,tone,label,detail)=>'<a class="lr-card" href="'+esc(url)+'">'+icon(glyph,tone)+'<span><strong>'+esc(label)+'</strong><small>'+esc(detail)+'</small></span><span aria-hidden="true">↗</span></a>';
const tab=(id,en,zh)=>'<button type="button" data-lr-tab="'+id+'">'+tr(en,zh)+'</button>';
const text=item=>typeof item==='string'?item:item?.statement||item?.summary||item?.label||item?.title||'';


// Only explicit topic labels and admitted source classes group records.
// A topic, a record count or a report listing grants no authority to reuse it.
const domains=[
 ['health','sprout','Health & daily life','健康与生活状态','Daily routines, care arrangements, effects on daily life or a follow-up. Keep private medical files separate.','生活状态、照护安排、日常影响或回访意愿。私人健康原件请另行管理。','/health-reality'],
 ['relationship','people','Relationships & family','关系与家庭','Describe what you observed yourself. The other person confirms their own account independently.','只描述你的观察。另一方须独立陈述和授权。','/perspectives/relationship/'],
 ['work','mountain','Work & career','工作与职业','Experience, responsibilities, time commitments, an ambition or a question. You can quote a selected CV experience as your own unverified summary. CV upload and OCR are unavailable here.','职业经历、职责、工时与承诺、发展意愿或待核实问题。可摘录一段简历经历，作为本人待核实的陈述。这里暂不支持简历上传或 OCR。','/professional/appointments/'],
 ['finance','pie','Finances & assets','财务与资产','Describe an obligation or review a financial record you already have.','描述一项责任，或查看你已有的财务记录。','/professional/financial/','#financial-start'],
 ['business','network','Business & organisation','企业与组织','Record your role, decisions or constraints without disclosing private company files.','记录你的角色、决定或限制条件，无需披露企业私有文件。','/professional/financial/','#financial-start'],
 ['learning','academy','Learning & growth','学习与成长','An outside course, qualification, reading, research, workplace or life experience. How did you apply it?','外部课程、专业资格、阅读研究、职场学习或生活实践。你如何将它用到现实中？','/academy/'],
 ['environment','globe','Environment & access to services','环境与服务取得','Which local conditions or services affect your choices?','哪些当地条件或服务影响你的选择？','/world/'],
 ['will','shield','Will & legacy','遗嘱与传承','Record a wish or responsibility. Use Will Preparation for your private arrangements.','记录一项意愿或责任。私人安排请进入遗嘱准备。','/professional/financial/','#estate-planning']
];
const kinds=[['My observation','本人观察'],['My intention','本人意愿'],['My question','本人问题'],['To verify','待核实条件'],['Change','现实变化'],['Action or follow-up','行动及回访']];
const topic=d=>tr(d[2],d[3]);
const domainOf=i=>domains.find(d=>d[0]===i.domain||d[0]===i.domainId||
 [d[2],d[3]].some(label=>text(i).startsWith('['+label+']')))||
 (i.sourceClass==='CUSTOMER_CONSENTED_INTAKE_DRAFT'?domains.find(d=>d[0]===({WILL:'will',FINANCIAL:'finance'})[String(i.label).split(' ')[0]]):null)||
 (i.state==='EXPLICIT_SAVED_PUBLIC_SOURCE_CONTEXT'?domains[6]:null);
const recordKind=i=>{
 const typed=kinds.find(pair=>pair.some(t=>text(i).includes('['+t+']')));
 if(typed)return tr(...typed);
 if(i.reportId||i.readingId||/REPORT|DRAFT/.test(i.sourceClass||''))return tr('Report or document','报告及资料');
 if(i.personalFact===false)return tr('Public source','公共资料');
 if(i.type==='FACT')return tr('Recorded fact','已记录事实');
 return tr('Recorded event','已记录事项');
};
const safeHistory=m=>arr(m?.history?.items).filter(i=>i?.label&&Number.isFinite(Date.parse(i.occurredAt))&&
 (!i.expiresAt||Date.parse(i.expiresAt)>Date.now())&&!i.revokedAt&&!['REVOKED','EXPIRED','REMOVED','SUPERSEDED'].includes(i.state))
 .sort((a,b)=>Date.parse(b.occurredAt)-Date.parse(a.occurredAt));
const localLink=(url,hash,label)=>'<a href="'+esc(link(url,hash))+'">'+label+'</a>';
const permissions=()=>localLink('/account/','#account-profile-evidence',tr('Manage permissions','管理授权'));
function timeRow(i){
 const d=domainOf(i);
 const date=new Intl.DateTimeFormat(locale(),{dateStyle:'medium'}).format(new Date(i.occurredAt));
 return '<li class="r8-row r8-color-'+(d?.[0]||'environment')+'"><time datetime="'+esc(i.occurredAt)+'">'+esc(date)+'</time>'+
 icon(d?.[1]||'calendar','mint')+'<div><strong>'+esc(text(i))+'</strong><small>'+esc(recordKind(i))+' · '+
 esc(d?topic(d):tr('My Journey','我的历程'))+(i.sourceVersion?' · '+esc(tr('Version','版本')+' '+i.sourceVersion):'')+'</small></div></li>';
}
function nodeButton(d,n){
 return '<button type="button" class="r8-node r8-color-'+d[0]+'" data-r8-node="'+d[0]+'" aria-controls="r8-detail" aria-expanded="false">'+icon(d[1],'mint')+
 '<span>'+esc(topic(d))+(n?'<small>'+n+tr(n===1?' record':' records',' 项记录')+'</small>':'')+'</span><span aria-hidden="true">›</span></button>';
}
function drawMap(root,m){
 const history=safeHistory(m);
 const own=arr(m?.currentReality?.currentSituation).filter(i=>text(i));
 const grouped=domains.map(d=>({d,items:[...own,...history].filter(i=>domainOf(i)===d)}))
  .sort((a,b)=>b.items.length-a.items.length);
 const active=grouped.filter(x=>x.items.length);
 const more=grouped.filter(x=>!x.items.length);
 const side=rows=>'<div class="r8-side">'+rows.map(x=>nodeButton(x.d,x.items.length)).join('')+'</div>';
 const half=Math.ceil(active.length/2);
 const host=root.querySelector('[data-r8-domains]');
 host.innerHTML='<div class="r8-canvas">'+side(active.slice(0,half))+
 '<div class="r8-orb">'+icon('compass','mint')+'<strong>'+tr('My Reality','我的现实')+'</strong></div>'+side(active.slice(half))+'</div>'+
 '<p>'+ (active.length?tr('Grouped by topic. Counts do not indicate importance or causation.','按主题归组。数量不代表重要性或因果关系。'):tr('Start with one question or observation. You can leave any area blank.','从一个问题或一次观察开始。任何领域都可以暂时留白。'))+'</p>'+
 (more.length?'<details class="r8-more"><summary>'+tr('Other conditions to explore','其他可探索的现实条件')+'</summary><div class="lr-grid">'+more.map(x=>nodeButton(x.d,0)).join('')+'</div></details>':'');
 root.querySelector('[data-r8-relationship]').innerHTML='<div class="r8-pair"><div>'+icon('user','rose')+tr('Me · My own observations','我 · 本人观察')+'</div>'+
 nodeButton(domains[1],grouped.find(x=>x.d===domains[1]).items.length)+'<div>'+icon('people','rose')+
 tr('Other person · Separate statement and consent','另一方 · 独立陈述与授权')+'</div></div><p>'+tr('Check shared conditions together in the relationship workspace. Your account alone cannot confirm their view.','在关系工具中共同核对条件。你的单方记录不能代表另一方。')+'</p>'+
 localLink('/perspectives/relationship/','',tr('Open relationship tools','使用关系工具'));
 const detail=root.querySelector('#r8-detail');
 detail.replaceChildren();detail.hidden=true;
 const time=root.querySelector('[data-lr-time]');
 time.innerHTML=history.length?'<ol>'+history.slice(0,4).map(timeRow).join('')+'</ol>'+
 (history.length>4?'<details><summary>'+tr('Earlier entries','较早记录')+'</summary><ol>'+history.slice(4).map(timeRow).join('')+'</ol></details>':''):
 '<p>'+tr('Dated records you have authorised will appear here.','已授权且带日期的记录会在此显示。')+'</p>';
 return grouped;
}
export function installLivingReality(personal,view,ready){
 const journey=document.querySelector('[data-professional-journey]');
 if(!journey||document.querySelector('[data-living-reality]'))return;
 let display;
 document.dispatchEvent(new CustomEvent('phios:profile-display',{detail:{
  version:'RR-07.2-R4',receive:value=>{display??=value;}
 }}));
 if(!display)return;
 const {lenses,modes,photoFiles,PHOTO_BASE}=display;
 const style=document.createElement('link');
 style.rel='stylesheet';style.href='/assets/customer-ui/surfaces/living-reality-r4.css';document.head.append(style);
 const root=document.createElement('section');
 root.className='cx-container lr-four';root.dataset.livingReality='';
 const main=journey.closest('main');
 const hero=main.querySelector('.cx-my-reality__hero');
 const network=main.querySelector('[data-reality-network]')?.closest('section');
 const workspace=main.querySelector('[data-cx-workspace]')?.closest('section');
 const summary=main.querySelector('[data-cx-context-summary]');
 const intake=document.querySelector('#cx-reality-intake');
 const form=intake.querySelector('[data-cx-reality-form]');
 const more=document.createElement('details');
 more.className='cx-container r8-context';
 const moreLabel=document.createElement('summary');more.append(moreLabel);
 for(const old of main.querySelectorAll(':scope > .vr2-story,:scope > .pis-editorial,:scope > .knowledge-shell,:scope > .pm-reality-help'))more.append(old);
 const primary=journey.querySelector('[data-reality-target="current"]');
 primary.dataset.realityTarget='overview';
 // Keep late-loading explanations accessible without another landing section.
 function foldHelp(){
  for(const item of main.querySelectorAll(':scope > .jm-block,:scope > .phios-figure-deck,:scope > #navigation-network-principles'))more.append(item);
 }
 foldHelp();
 new MutationObserver(foldHelp).observe(main,{childList:true});
 const explore=journey.querySelector('[data-reality-target="navigation"]');
 const legacyLinks=journey.querySelector(':scope > p');
 function rename(el,en,zh){
  el.dataset.cxEn=en;el.dataset.cxZh=zh;el.textContent=tr(en,zh);
 }
 if(hero)hero.after(journey);
 function openLinkedSection(){
  if(location.hash==='#my-profile')root.querySelector('#my-profile')?.scrollIntoView();
  if(['#navigation-network-principles','#understanding-reality'].includes(location.hash)){
   const target=document.getElementById(location.hash.slice(1));
   if(target){
    for(let p=target.parentElement;p;p=p.parentElement)if(p.tagName==='DETAILS')p.open=true;
    target.scrollIntoView();
   }
  }
 }
 window.addEventListener('hashchange',openLinkedSection);
 journey.after(root);
 const extra=document.createElement('div');
 extra.className='lr-tools r8-stage';extra.hidden=true;extra.dataset.r8Stage='';
 root.after(extra);
 if(workspace)extra.after(workspace);
 if(workspace)workspace.hidden=true;
 const tablist=workspace?.querySelector('[data-cx-tablist]');
 if(tablist)tablist.hidden=true;
 const panel=id=>document.querySelector('[data-cx-tab="'+id+'"]');
 const go=id=>{
  const target=panel(id);
  if(!personal()||!ready()||!target||target.disabled)return;
  target.click();extra.scrollIntoView({block:'start'});extra.focus({preventScroll:true});
 };
 extra.tabIndex=-1;
 // Reuse the existing network and its own layer handlers. No second graph
 // or stored tab selection. Unknown control sets keep their native behaviour.
 function placeGraph(id){
  if(!network)return;
  const controls=network.querySelectorAll('.cx-network-controls button');
  const layers=[['Current','当前'],['Direction & position','方向与位置'],['Changes','变化']];
  const index=id==='navigation'?1:id==='review'?2:0;
  if(index)extra.after(network);
  else root.querySelector('[data-r8-network]').append(network);
  if(!layers.every((labels,i)=>labels.includes(controls[i]?.textContent)))return;
  layers.forEach((_,i)=>{controls[i].hidden=true;});
  const name=controls[index].textContent;
  network.querySelector('h2').textContent=index?name:tr('Source network','来源网络');
  network.querySelector('svg')?.setAttribute('aria-label',name);
  controls[index].click();
 }
 function stage(id){
  if(!workspace)return;
  const show=!!(personal()&&ready()&&id&&id!=='overview');
  extra.hidden=!show;
  workspace.hidden=!personal()||!ready();
  if(show)extra.after(workspace);
  else root.querySelector('[data-r8-network]')?.append(workspace);
  placeGraph(show?id:'overview');
  if(!show){extra.replaceChildren();return;}
  const group=['navigation','actions'].includes(id)?[
   ['navigation','Direction & position','方向与位置'],['actions','Actions','行动']
  ]:['history','observe','review','continuity'].includes(id)?[
   ['history','History','历史'],['continuity','Continuity','持续记录'],['review','Reality changes','现实变化'],['observe','Feedback & follow-up','反馈与回访']
  ]:[['current','Sources','资料来源'],['reading','Reading','理解'],['perspectives','Perspectives','观察角度'],['reports','Reports','报告']];
  extra.innerHTML=group.map(args=>tab(...args)).join('')+'<button type="button" data-r8-back>'+tr('Back to map','回到地图')+'</button>';
  extra.querySelector('[data-lr-tab="'+id+'"]')?.setAttribute('aria-pressed','true');
 }
 for(const b of document.querySelectorAll('[data-cx-tab]'))b.addEventListener('click',()=>stage(b.dataset.cxTab));
 function showHome(){
  if(personal()&&ready())panel('overview')?.click();
  stage('overview');root.scrollIntoView({block:'start'});
 }
 extra.addEventListener('click',e=>{
  const b=e.target.closest('button');if(!b)return;
  if(b.hasAttribute('data-r8-back'))showHome();else go(b.dataset.lrTab);
 });
 journey.addEventListener('click',e=>{
  if(e.target.closest('[data-load-journey]')){
   if(personal()&&ready())panel('history')?.click();
   return;
  }
  const button=e.target.closest('[data-reality-target]');
  if(!button)return;
  // Let the appointment runtime clear pending account reads and activate the original tab.
  if(button===primary)root.scrollIntoView({block:'start'});
  else if(personal()&&ready())extra.scrollIntoView({block:'start'});
  else root.querySelector('[data-lr-start]')?.scrollIntoView({block:'center'});
 });
 function paint(){
  rename(primary,'My Reality','我的现实');
  rename(explore,'Explore What Can Change','探索什么可以改变');
  rename(journey.querySelector('a[href*="account-profile-evidence"]'),'My Information & Permissions','我的资料及授权');
  moreLabel.textContent=tr('Explore related ideas','延伸阅读');
  const profile=link('/perspectives/profile/','#profile-modes');
  root.innerHTML=`
   <section class="lr-question">
    <h2>${tr('What matters to you now?','现在，你想理解什么？')}</h2>
    <p>${tr('Start with one question. You can add context over time.','从一个问题开始，日后再逐渐补充。')}</p>
    <div class="lr-tools"><button type="button" data-lr-start>${tr('Describe my situation','描述我的处境')}</button>
    ${localLink('/knowledge/ask/','',tr('Ask PHI OS','向 PHI OS 提问'))}</div>
    <span role="status"></span>
   </section>
   <section class="lr-panel r8-map" id="r8-map">
    <div class="r8-head"><h2>${tr('My map','我的地图')}</h2>
     <div class="r8-switch" role="group" aria-label="${tr('Map view','地图视图')}">
     <button type="button" data-r8-view="domains" aria-pressed="true">${tr('Reality Map','现实地图')}</button>
     <button type="button" data-r8-view="relationship" aria-pressed="false">${tr('Relationship Map','关系地图')}</button>
     </div>
    </div>
    <div data-r8-domains></div><div data-r8-relationship hidden></div>
    <div id="r8-detail" tabindex="-1" hidden></div>
    <details data-r8-network><summary>${tr('Inspect connections & sources','查看关联与来源')}</summary>
     <div class="lr-tools">${tab('current','Review evidence','复核证据')}${permissions()}</div>
    </details>
   </section>
   <section class="lr-panel"><h2>${tr('My current reality','我的当下现实')}</h2>
    <div data-lr-time></div>

   </section>
   <section><h2>${tr('Six perspectives on your changing self','从六个角度理解不断变化的自己')}</h2>
    <p>${tr('Use these lenses for reflection. They do not establish facts, predict outcomes or score your options.','这些角度仅供自我观察，不会成为事实、预测结果或参与方向评分。')}</p>
    <div class="lr-grid">${lenses.map(l=>`<a class="lr-lens" href="${esc(link('/perspectives/profile/','#profile-lens-'+l.id))}"><img src="${esc(PHOTO_BASE+photoFiles[l.id])}" alt="" loading="lazy"><span><strong>${esc(tr(l.en,l.zh))}</strong><small>${esc(tr(l.de,l.dz))}</small></span></a>`).join('')}</div>
   </section>
   <section><h2>${tr('Choose the evidence you want to add','选择你想加入的证据')}</h2>
    <p>${tr('Assessments are optional. Check the source and limits before choosing what to share.','测评自愿参与。请先查看来源和解释边界，再选择是否引用。')}</p>
    <div class="lr-grid">${modes.map((m,i)=>card(link('/perspectives/profile/','#profile-mode-'+m.id),...evidenceIcons[i],tr(m.en,m.zh),tr(m.de,m.dz))).join('')}</div>
    <a href="${profile}">${tr('Explore all assessments','查看全部测评')}</a>
   </section>
   <details class="lr-panel" data-r8-account><summary>${tr('My reports, appointments & membership','我的报告、预约及会员')}</summary>
    <p>${tr('Choose which sources to reference. Sharing with a professional requires separate consent.','报告引用须另行授权。向专业人员共享资料还需要独立许可。')}</p>
    <div class="lr-tools">${tab('reports','My reports','我的报告')}${localLink('/account/','',tr('Membership & permissions','会员及授权'))}</div>
   </details>
   <details class="lr-panel"><summary>${tr('Continue with PHI OS','继续使用 PHI OS')}</summary>
    <div class="lr-grid" data-lr-services>${services.map(([path,glyph,tone,en,zh,de,dz])=>card(link(path),glyph,tone,tr(en,zh),tr(de,dz))).join('')}</div>
   </details>`;
  root.querySelector('.lr-lens')?.parentElement.parentElement.setAttribute('id','my-profile');
  root.querySelector('.lr-lens')?.parentElement.previousElementSibling?.setAttribute('data-r8-profile','');

  const connections=root.querySelector('[data-r8-network]');
  if(network)connections.append(network);
  if(workspace)connections.append(workspace);
  if(summary)connections.append(summary);
  if(legacyLinks)root.querySelector('[data-r8-account]').append(legacyLinks);
  root.lastElementChild.append(more);
  update();
 }
 function update(){
  const active=Boolean(personal());
  const model=active&&ready()?view():null;
  drawMap(root,model);
  root.querySelectorAll('[data-lr-tab]').forEach(b=>{b.disabled=!model||!panel(b.dataset.lrTab)||panel(b.dataset.lrTab).disabled});
  root.querySelector('[data-lr-start]').disabled=!active;
  root.querySelector('.lr-question [role=status]').textContent=active?'':tr('Open your personal workspace to add information.','请进入本人的工作空间添加资料。');
  stage(model?document.querySelector('[data-cx-tab][aria-selected="true"]')?.dataset.cxTab:null);
 }
 const prompt=document.createElement('div');
 prompt.className='r8-prompt';prompt.hidden=true;
 form.prepend(prompt);
 function clearPrompt(){
  prompt.replaceChildren();prompt.hidden=true;
 }
 intake.addEventListener('close',clearPrompt);
 window.addEventListener('phios:account-logout',clearPrompt);
 function start(d){
  if(!personal())return;
  clearPrompt();form.reset();form.elements.consent.checked=false;
  if(d){
   prompt.hidden=false;
   prompt.innerHTML='<strong>'+esc(topic(d))+'</strong><p>'+esc(tr(d[4],d[5]))+'</p><label>'+
    tr('Kind of entry','记录性质')+'<select>'+kinds.map(k=>'<option>'+esc(tr(...k))+'</option>').join('')+
    (d[0]==='work'?'<option>'+tr('Selected CV experience · self-reported, unverified','简历经历摘录 · 本人陈述，待核实')+'</option>':'')+'</select></label>';
   prompt.dataset.domain=d[0];
  }
  document.querySelector('[data-cx-start-reality]')?.click();
  form.elements.whatIsHappening.focus();
 }
 // The existing consent form and its account-bound request are the only
 // submission path. FormData adds the explicit topic, never private files.
 form.addEventListener('formdata',e=>{
  if(prompt.hidden||!personal())return;
  const d=domains.find(d=>d[0]===prompt.dataset.domain);
  if(!d)return;
  const value=String(e.formData.get('whatIsHappening')||'').trim();
  if(value)e.formData.set('whatIsHappening','['+topic(d)+'] ['+prompt.querySelector('select').value+'] '+value);
 });
 function openNode(button){
  const d=domains.find(d=>d[0]===button.dataset.r8Node);
  if(!d)return;
  const detail=root.querySelector('#r8-detail');
  const expanded=button.getAttribute('aria-expanded')==='true';
  root.querySelectorAll('[data-r8-node]').forEach(b=>b.setAttribute('aria-expanded','false'));
  detail.replaceChildren();detail.hidden=expanded;if(expanded)return;
  button.setAttribute('aria-expanded','true');
  const model=personal()&&ready()?view():null;
  const items=[...arr(model?.currentReality?.currentSituation),...safeHistory(model)].filter(i=>i&&domainOf(i)===d);
  detail.className='r8-color-'+d[0];
  detail.innerHTML='<h3>'+esc(topic(d))+'</h3><p>'+esc(tr(d[4],d[5]))+'</p>'+
   items.map(i=>'<div class="r8-record"><strong>'+esc(text(i))+'</strong><small>'+
    (i.occurredAt?esc(i.occurredAt)+' · '+esc(recordKind(i)):tr('My statement · current view','本人陈述 · 本次视图'))+'</small></div>').join('')+
   '<p>'+tr('Your entry is used for this view with your consent. It will not overwrite a saved version.','确认后仅用于本次视图，不会覆盖已保存版本。')+'</p>'+
   '<div class="lr-tools"><button type="button" data-r8-add="'+d[0]+'" '+(personal()?'':'disabled')+'>'+tr('Add my entry','加入我的记录')+'</button>'+
   localLink(d[6],d[7]||'',tr('Open related service','进入相关服务'))+
   (model?tab('current','Sources & review','来源与复核')+tab('reports','My reports','已有报告'):'')+permissions()+'</div>';
  detail.focus({preventScroll:true});detail.scrollIntoView({block:'nearest'});
 }
 root.addEventListener('click',event=>{
  const b=event.target.closest('button');if(!b||b.disabled)return;
  if(b.dataset.r8View){
   const relation=b.dataset.r8View==='relationship';
   root.querySelectorAll('[data-r8-view]').forEach(v=>v.setAttribute('aria-pressed',String(v===b)));
   root.querySelector('[data-r8-domains]').hidden=relation;
   root.querySelector('[data-r8-relationship]').hidden=!relation;
   root.querySelectorAll('[data-r8-node]').forEach(n=>n.setAttribute('aria-expanded','false'));
   const detail=root.querySelector('#r8-detail');detail.hidden=true;detail.replaceChildren();
  }else if(b.dataset.r8Node)openNode(b);
  else if(b.dataset.r8Add)start(domains.find(d=>d[0]===b.dataset.r8Add));
  else if(b.hasAttribute('data-lr-start'))start();
  else if(b.dataset.lrTab)go(b.dataset.lrTab);
 });
 paint();requestAnimationFrame(openLinkedSection);reRenderOnLocale(paint);
 return update;
}
