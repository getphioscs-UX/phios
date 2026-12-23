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
const list=(title,items)=>'<div><strong>'+title+'</strong><ul>'+arr(items).map(text).filter(Boolean).slice(0,3).map(x=>'<li>'+esc(x)+'</li>').join('')+'</ul></div>';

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
 root.className='cx-container lr-four';root.dataset.livingReality='';journey.after(root);
 function paint(){
  const profile=link('/perspectives/profile/','#profile-modes');
  root.innerHTML=`
   <section class="lr-question">
    <h2>${tr('What matters to you now?','现在，你想理解什么？')}</h2>
    <p>${tr('A question is enough to begin. You can add context over time.','从一个关心的问题开始，日后再逐渐补充。无需先完成测评。')}</p>
    <button type="button" data-lr-start>${tr('Describe my situation','描述我的处境')}</button>
    <span role="status"></span>
   </section>
   <div class="lr-grid lr-pair">
    ${card(link('/knowledge/ask/'),'book','sand',tr('Ask PHI OS','向 PHI OS 提问'),tr('Ask in your own words. Add context only if useful.','用自己的话提问，按需选择上下文。'))}
    ${card(link('/perspectives/relationship/'),'people','mint',tr('Relationships','关系观察'),tr('Begin with your own observations. Another person’s data needs their separate permission.','从自己的观察开始。使用对方资料须取得对方独立授权。'))}
   </div>
   <section class="lr-panel">
    <h2>${tr('Current reality','当前现实')}</h2><div data-lr-time></div>
    <details><summary>${tr('Changes and connected conditions','现实变化与条件关系')}</summary>
     <div data-lr-conditions></div>
     <div class="lr-tools">${tab('current','View evidence','查看证据')}${tab('review','Review changes','回顾变化')}${tab('navigation','Compare directions','比较方向')}</div>
    </details>
   </section>
   <section><h2>${tr('Six ways to understand yourself','从六个角度理解不断变化的自己')}</h2>
    <p>${tr('Use these lenses for reflection. They do not establish facts, predict outcomes or score your options.','这些角度仅供自我观察，不会成为事实、预测结果或参与方向评分。')}</p>
    <div class="lr-grid">${lenses.map(l=>`<a class="lr-lens" href="${esc(link('/perspectives/profile/','#profile-lens-'+l.id))}"><img src="${esc(PHOTO_BASE+photoFiles[l.id])}" alt="" loading="lazy"><span><strong>${esc(tr(l.en,l.zh))}</strong><small>${esc(tr(l.de,l.dz))}</small></span></a>`).join('')}</div>
   </section>
   <section><h2>${tr('Choose the evidence you want to add','选择你想加入的证据')}</h2>
    <p>${tr('Assessments are optional. Check the source and limits before choosing what to share.','测评自愿参与。请先查看来源和解释边界，再选择是否引用。')}</p>
    <div class="lr-grid">${modes.map((m,i)=>card(link('/perspectives/profile/','#profile-mode-'+m.id),...evidenceIcons[i],tr(m.en,m.zh),tr(m.de,m.dz))).join('')}</div>
    <a href="${profile}">${tr('Explore all assessments','查看全部测评')}</a>
   </section>
   <details class="lr-panel"><summary>${tr('Reports, sources and permissions','报告、来源与权限')}</summary>
    <p>${tr('A delivered report needs separate permission for reference. Sharing with a professional requires another explicit choice.','报告交付后仍需单独授权引用。向专业人员共享资料还需另行确认。')}</p>
    <div class="lr-tools">${tab('reports','View reports','查看报告')}<a href="${link('/account/','#account-profile-evidence')}">${tr('Manage sources and permissions','管理来源与权限')}</a></div>
   </details>
   <section class="lr-panel"><h2>${tr('Follow your journey','跟进我的历程')}</h2>
    <div class="lr-tools">${tab('actions','Actions','行动')}${tab('observe','Feedback in this session','本次会话反馈')}${tab('history','History','历史')}${tab('review','Review and revise','回顾与修订')}</div>

   </section>
   <section><h2>${tr('Continue with PHI OS','继续使用 PHI OS')}</h2>
    <div class="lr-grid" data-lr-services>${services.map(([path,glyph,tone,en,zh,de,dz])=>card(link(path),glyph,tone,tr(en,zh),tr(de,dz))).join('')}</div>
   </section>`;
  update();
 }
 function update(){
  const active=Boolean(personal());
  const model=active&&ready()?view():null;
  const history=arr(model?.history?.items).filter(i=>i?.label&&i.occurredAt&&Number.isFinite(Date.parse(i.occurredAt)))
   .sort((a,b)=>Date.parse(b.occurredAt)-Date.parse(a.occurredAt)).slice(0,4);
  const timeline=root.querySelector('[data-lr-time]');
  timeline.innerHTML=history.length?'<ol>'+history.map(i=>'<li><time>'+esc(i.occurredAt)+'</time><strong>'+esc(i.label)+'</strong></li>').join('')+'</ol>':'<p>'+tr('No dated entries available here.','目前没有可显示的带日期记录。')+'</p>';
  const r=model?.currentReality;
  root.querySelector('[data-lr-conditions]').innerHTML=r?
   list(tr('Current situation','当前处境'),r.currentSituation)+list(tr('Constraints','限制条件'),r.constraints)+list(tr('Unknowns','未知事项'),r.unknowns):
   '<p>'+tr('No authorised conditions available.','暂无可用的授权资料。')+'</p>';
  root.querySelectorAll('[data-lr-tab]').forEach(b=>{b.disabled=!model||document.querySelector('[data-cx-tab="'+b.dataset.lrTab+'"]')?.disabled!==false;});
  root.querySelector('[data-lr-start]').disabled=!active;
  root.querySelector('.lr-question [role=status]').textContent=active?'':tr('Open your personal workspace to add a situation.','请先进入个人工作区，再添加处境。');
 }
 root.addEventListener('click',e=>{
  const button=e.target.closest('button');
  if(!button||button.disabled||!personal())return;
  if(button.hasAttribute('data-lr-start')){
   document.querySelector('[data-cx-start-reality]')?.click();
   document.querySelector('#cx-reality-intake [name=whatIsHappening]')?.focus();return;
  }
  const target=document.querySelector('[data-cx-tab="'+button.dataset.lrTab+'"]');
  if(ready()&&target&&!target.disabled){target.click();target.focus();target.scrollIntoView({block:'center'});}
 });
 paint();reRenderOnLocale(paint);
 return update;
}
