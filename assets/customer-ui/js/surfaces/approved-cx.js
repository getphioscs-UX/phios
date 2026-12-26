// Presentation only. The original input nodes, APIs, account gates and report viewers retain ownership.
import {layouts,marks,images,icons,products} from './approved-layouts.js';
const main=document.getElementById('main');
const $=(s,r=main)=>r.querySelector(s), all=(s,r=main)=>[...r.querySelectorAll(s)];
const zh=()=>document.documentElement.lang.startsWith('zh'), lang=()=>zh()?'zh':'en';
const tr=(cn,en)=>zh()?cn:en;
const route=location.pathname.replace(/index\.html$/,'').replace(/\/$/,'');
const slug=route.split('/').pop(), key=slug==='numerology'?'numeric':slug;
function local(path){
 const url=new URL(path,location.origin);
 url.searchParams.set('locale',zh()?'zh-Hans':'en');
 const c=new URL(location.href).searchParams.get('currency');
 if(c==='USD'||c==='MYR')url.searchParams.set('currency',c);
 return url.pathname+url.search+url.hash;
}
function box(cls,html=''){
 const div=document.createElement('div');div.className=cls;
 div.innerHTML=html.replace(/\{\{([\w-]+)\}\}/g,(_,k)=>marks[k]||'');
 for(const a of all('a[href^="/"]',div))a.href=local(a.getAttribute('href'));
 return div;
}
function retire(selector,root=main){
 for(const el of all(selector,root)){el.classList.add('vf-retired');el.hidden=true;}
}
function moveTo(el){el?.scrollIntoView({block:'start',behavior:'instant'});}
function methodsHome(){
 if($('.vf-home'))return;
 const d=layouts['0'+lang()],home=d['methods-home'];
 const host=box('vf-method vf-home','<div class="wrap">'+home.top+d.home[0]+d.home[1]+home.bottom+d.home[2]+'</div>');
 $('.hero-image',host).src=images['methods-home'];
 $('.reality img',host).src=images.account;
 for(const card of all('[data-method-card]',host)){
  const name=card.dataset.methodCard;
  $('.method-photo',card).src=images[name];$('.official-method-icon',card).src=icons[name];
  for(const a of all('a',card))a.href=local('/perspectives/personal/'+(name==='numeric'?'numerology':name)+'/');
 }
 for(const img of all('.question img',host))img.src=icons[img.dataset.asset.split('-')[0]];
 const chosen=new Set();
 function update(){
  const selected=all('[data-method-card]',host).filter(card=>{
   const pressed=chosen.has(card.dataset.methodCard);card.classList.toggle('selected',pressed);
   const btn=$('button',card);btn.setAttribute('aria-pressed',String(pressed));
   btn.textContent=pressed?tr('取消选择','Remove'):tr('加入比较','Add to comparison');return pressed;
  });
  for(const [sel,field,empty] of [['#selected-list','h3',tr('尚未选择方法','No methods selected')],['#field-list','.req',tr('选择后自动显示资料要求','Select methods to see requirements')]]){
   const list=$(sel,host);list.replaceChildren();
   if(!selected.length)list.textContent=empty;
   for(const card of selected){const span=document.createElement('span');span.textContent=$(field,card).textContent;list.append(span)}
  }
  $('#clear-selection',host).hidden=!selected.length;
  $('#open-combined',host).disabled=chosen.size<2;
  $('#compare-status',host).textContent=chosen.size<2?tr('至少选择两种方法。','Choose at least two methods.'):tr('请在现有入口确认资料及可用范围。','Confirm details and availability at the existing entry.');
 }
 host.addEventListener('click',e=>{
  const item=e.target.closest('[data-select]')?.dataset.select;
  if(item){if(chosen.has(item))chosen.delete(item);else chosen.add(item);update()}
  if(e.target.closest('#clear-selection')){chosen.clear();update()}
  if(e.target.closest('#open-combined')&&chosen.size>=2){location.hash='cx-personal-method-first';showDirectory()}
 });
 retire(':scope>#explore-five-methods,:scope>.cx-p1-hero,:scope>.cx-r5-jumpbar,:scope>.figure-editorial,#personal-method-choice,#cx-r5-methods');
 const additional=all(':scope>section:not(.vf-retired)'),directory=$('#cx-personal-method-first');
 const fold=document.createElement('details');fold.className='vf-continuity';
 const title=document.createElement('summary');title.textContent=tr('其他读取入口与资料说明','Further reading and data permissions');fold.append(title);
 const prior=$('.vf-continuity');
 if(!prior){for(const el of additional)fold.append(el);main.append(fold)}
 function showDirectory(){const panel=$('.vf-continuity');if(panel)panel.open=true;moveTo(directory)}
 main.prepend(host);update();
 if(location.hash==='#cx-personal-method-first')showDirectory();
}
const configs={
 astrology:['ast','.ast-wrap','#ast-chart','#ast-report','.ast-hero,.ast-section-nav,#ast-introduction,#ast-history,#ast-structure,#ast-phi-reading'],
 bazi:['bz','#main','#method-input','#report','#top,.bz-nav,#method,#origin,#read,#lens'],
 ziwei:['zw','#main','#method-input','#report','#top,.pe5-method-menu,.anchor-strip,#method,#origin,#read,#lens'],
 'human-design':['hd','.hd-wrap','#hd-start','#hd-p6','.hd-hero,.hd-nav,#hd-p2,#hd-p3,#hd-p4,#hd-p5,#hd-interactive'],
 numeric:['num','#main','#method-input','#report','#top,.pe5-method-menu,#method,#origin,#read,#lens,#roles']
};
const selection=new Map();
let activateHash=()=>{};
function method({guides,palaces}){
 const [prefix,parent,start,report,old]=configs[key],root=parent==='#main'?main:$(parent);
 if(!root||$('.vf-intro',root))return;
 const input=$(start,root),order=$(report,root);if(!input||!order)return;
 const d=layouts['0'+lang()][key],idx=zh()?0:1;
 const groups=Object.entries(guides).filter(([,x])=>x.prefix===prefix);
 const intro=box('vf-method vf-intro','<div class="wrap">'+d.top+'</div>');
 $('.hero-image',intro).src=images[key];$('.hero-method-icon',intro).src=icons[key];
 $('.breadcrumb a',intro).href=local('/perspectives/personal/');
 const structure=prefix==='ast'?'ast-learning':prefix+'-structure';
 for(const a of all('a[href^="#"]',intro)){
  const id=a.hash.slice(1);if(id===prefix+'-chart')a.href='#'+prefix+'-start';if(id===prefix+'-structure')a.href='#'+structure;
  if(id===prefix+'-report')a.href=report;
 }
 const tabs=groups.map(([id,g])=>'<button type="button" data-guide="'+id+'" aria-controls="vf-reading"><span class="icon-tile">'+marks[g.icon]+'</span><span><strong>'+g.tab[0][idx]+'</strong><small>'+g.tab[1][idx]+'</small></span>'+marks.arrow+'</button>').join('');
 const host=box('vf-method vf-education','<div class="wrap"><section class="module anchor" id="'+structure+'">'+d.lead+'<div class="ast-teach"><div class="teaching-tabs" role="group">'+tabs+'</div></div><div class="r7-reading" id="vf-reading"></div></section></div>');
 const bottom=box('vf-method vf-return','<div class="wrap">'+d.bottom+'</div>');
 $('.reality img',bottom).src=images.account;
 for(const a of all('a[href="#birth-methods"]',bottom))a.href=local('/perspectives/personal/#birth-methods');
 retire(old,root);
 for(const oldPanel of all('.vf-retired[id]',root)){oldPanel.dataset.originalAnchor=oldPanel.id;oldPanel.removeAttribute('id')}
 const modes=box('vf-method vf-start','<div class="wrap"><section class="module">'+layouts['0'+lang()].modes[key]+'</section></div>');
 modes.id=prefix+'-start';
 modes.onclick=e=>{
  const choice=e.target.closest('.astro-mode');if(!choice)return;
  const buttons=all('.astro-mode',modes),alternate=choice===buttons[1];
  for(const btn of buttons)btn.setAttribute('aria-pressed',String(btn===choice));
  if(key==='human-design'){$(alternate?'[data-hd-open-direct]':'[data-hd-open-upload]',input)?.click();moveTo(input);return}
  const ready=$('[data-native-open]:not([hidden])',input);if(ready)ready.click();
  if(alternate){
   const focus=()=>{const field=$('[data-bazi-local-draft],textarea[name=intent],textarea',input);if(field?.offsetWidth){field.focus();return true}return false};
   if(!focus()){
    const wait=new MutationObserver(()=>{if(focus())wait.disconnect()});
    wait.observe(input,{childList:true,subtree:true});
    setTimeout(()=>{wait.disconnect();if(!input.contains(document.activeElement))moveTo(input)},2000);
   }
  }
  moveTo(input);
 };
 root.prepend(intro);intro.after(modes);modes.after(input);input.after(host);root.append(bottom);
 if(!all('img',order).some(img=>img.src===products[key])){
  const photo=document.createElement('img');photo.className='vf-product';photo.alt='';photo.loading='lazy';photo.src=products[key];order.prepend(photo);
 }
 const reading=$('#vf-reading',host);
 const aliases={method:0,origin:1,lens:key==='ziwei'?3:2,read:['bazi','human-design'].includes(key)?3:2,roles:3,'hd-p2':0,'hd-p3':1,'hd-p4':2,'hd-p5':3,'hd-interactive':3,'zw-palace-guide':3};
 function choose(id,index){
  const g=guides[id],[title,lead,topics,source]=g.meta[idx],zw=id==='zw-lens';
  const content=zw?palaces[idx?'en':'zh-Hans'].palaces.map((n,j)=>[n,'<p>'+palaces[idx?'en':'zh-Hans'].hints[j]+'</p>']):topics;
  const j=Number.isInteger(index)&&content[index]?index:0;
  selection.set(id,j);selection.set(key,id);
  const style=n=>'r8-tone-'+n%6;
  for(const t of all('[data-guide]',host))t.setAttribute('aria-pressed',String(t.dataset.guide===id));
  const focus=reading.contains(document.activeElement);
  reading.innerHTML='<section class="r7-panel" id="'+id+'"><h3 class="r8-guide-title">'+title+'</h3><p class="r8-guide-lead">'+lead+'</p><div class="'+(zw?'zw-palace-grid':'r8-topic-grid')+'">'+content.map(([name],n)=>'<button type="button" data-topic="'+n+'" class="'+(zw?'zw-palace':'r8-topic '+style(n))+'" aria-pressed="'+(j===n)+'" aria-controls="vf-topic">'+(zw?'':'<span class="icon-tile">'+marks[g.icons[n]]+'</span>')+'<strong>'+name+'</strong>'+(zw?'':marks.arrow)+'</button>').join('')+'</div><article id="vf-topic" class="r8-read-card '+style(j)+'" aria-live="polite"><div class="r8-read-heading">'+(zw?'':'<span class="icon-tile">'+marks[g.icons[j]]+'</span>')+'<h4>'+content[j][0]+'</h4></div><div class="r8-read-body">'+content[j][1]+'</div></article>'+source+'</section>';
  if(focus)$('[aria-pressed=true]',reading).focus({preventScroll:true});
 }
 host.onclick=e=>{
  const id=e.target.closest('[data-guide]')?.dataset.guide;
  if(id){history.pushState(history.state,'','#'+id);choose(id,selection.get(id));moveTo(host)}
  const topic=e.target.closest('[data-topic]');if(topic)choose(selection.get(key),Number(topic.dataset.topic));
 };
 activateHash=(scroll=true)=>{
  const hash=location.hash.slice(1);
  let n=groups.findIndex(([id])=>id===hash);
  if(n<0&&Object.hasOwn(aliases,hash))n=aliases[hash];
  if(n<0&&hash==='ast-structure')n=3;
  const id=groups[n]?.[0]||selection.get(key)||groups[0][0];
  choose(id,selection.get(id));
  if(scroll&&hash)moveTo(n>=0||hash===structure?host:hash===prefix+'-chart'||hash==='method-input'?input:hash===prefix+'-report'?order:document.getElementById(hash));
 };
 activateHash();
}
function finance(){
 const nav=$('#financial-workspace'),hero=$('.cx-p1-hero'),intro=$('#finance-overview');
 if(!nav||!hero||!intro||$('.vf-finance'))return;
 const d=layouts['1'+lang()];
 const lead=box('vf-finance'),overview=box('vf-finance','<section class="section r6-overview">'+d.overview+'</section>');
 $('.r6-overview img',overview).src=images.family;
 retire('.cx-p1-hero,#estate-planning .r5-context-guide:has(img[src*="HERO-WILL"])');
 nav.after(lead);intro.before(overview);
 intro.classList.add('vf-original-intro');
 const view={financial:'everyday',reports:'reports',business:'business',will:'will'};
 function jump(e){
  const a=e.target.closest('[data-view],[data-jump],[data-mode-jump],a[href="#estate-builder"]');
  if(!a)return;
  e.preventDefault();
  if(a.dataset.anchor==='tax'||a.dataset.modeJump){location.hash=a.dataset.anchor==='tax'?'receipts-tax':a.dataset.modeJump==='daily'?'money-log':'financial-records';return}
  const mode=view[a.dataset.view];
  if(mode){$('[data-financial-workspace="'+mode+'"]',nav).click();moveTo(lead);return}
  moveTo($(a.matches('a')?'#estate-planning':a.dataset.jump.startsWith('business')?'#business-finance-review':'#financial-preparation'));
 }
 lead.onclick=overview.onclick=jump;
 function navLabels(){
  for(const button of all('[data-financial-workspace]',nav)){
   const name=button.dataset.financialWorkspace;
   if(button.querySelector('.r6-icon'))continue;
   button.dataset.vfLabel=lang();
   const label=$('button',box('',d.nav[name==='everyday'?'financial':name]));
   if(label.querySelector('.r6-icon'))button.replaceChildren(...label.childNodes);
  }
 }
 let current;
 function render(){
  navLabels();
  const active=$('[aria-current=page]',nav)?.dataset.financialWorkspace||'overview';
  if(current===active)return;
  current=active;overview.hidden=active!=='overview';
  lead.replaceChildren(...box('',d[(active==='everyday'?'financial':active)+'Hero']).childNodes);
  const img=$('img',lead);
  if(img){img.loading='eager';img.src=images[active]||images.finance}
 }
 const observer=new MutationObserver(()=>{if(!nav.isConnected||!lead.isConnected)observer.disconnect();else render()});
 observer.observe(nav,{childList:true,attributes:true,attributeFilter:['aria-current'],subtree:true});render();
}
function booking(){
 const form=$('form:has([name=serviceType])');
 if(!form||form.closest('.vf-booking'))return;
 const section=form.closest('.cx-section'),container=form.parentElement;
 const intro=$(':scope>.cx-section');
 if(!section||!intro||section===intro)return;
 const heading=$('h1',intro),review=$('.r6-review',form);
 if(!heading||!review)return;
 section.classList.add('vf-pro','vf-booking');
 const wrap=box('wrap section','<div class="eyebrow"><a href="'+local('/professional/')+'">'+tr('专业服务','Professional services')+'</a> › '+tr('预约','Booking')+'</div>');
 heading.classList.remove('cx-display');
 heading.dataset.cxEn='Request a session';heading.dataset.cxZh='申请真人服务';
 heading.textContent=tr('申请真人服务','Request a session');
 const crumb=$('.eyebrow a',wrap);crumb.dataset.cxEn='Professional services';crumb.dataset.cxZh='专业服务';
 wrap.append(heading);
 section.prepend(wrap);
 const layout=box('booking-layout'),panel=box('panel'),side=document.createElement('aside');
 wrap.append(layout);layout.append(panel,side);
 const steps=box('booking-steps');
 const targets=[$('[name=serviceType]',form),$('[name=question]',form),review];
 const labels=zh()?['服务','偏好','复核']:['Service','Preferences','Review'];
 function highlight(i){for(const [j,el] of [...steps.children].entries()){
  el.classList.toggle('on',i===j);
  if(i===j)el.setAttribute('aria-current','step');else el.removeAttribute('aria-current');
 }}
 for(const [i,target] of targets.entries()){
  const btn=document.createElement('button');btn.className='step';btn.type='button';
  btn.innerHTML='<span>'+(i+1)+'</span><b data-cx-en="'+['Service','Preferences','Review'][i]+'" data-cx-zh="'+['服务','偏好','复核'][i]+'">'+labels[i]+'</b>';
  btn.onclick=()=>{highlight(i);moveTo(target);target.focus({preventScroll:true})};steps.append(btn);
 }
 review.tabIndex=-1;
 form.addEventListener('focusin',e=>highlight(review.contains(e.target)||e.target.type==='submit'?2:targets[1]===e.target||(targets[1].compareDocumentPosition(e.target)&4)?1:0));
 highlight(0);panel.append(steps);
 const h=$('h2',container);h.dataset.cxEn='Plan your session';h.dataset.cxZh='安排你的服务';h.textContent=tr('安排你的服务','Plan your session');h.classList.remove('cx-heading-2');
 panel.append(container);
 const figure=$('figure',form);
 if(figure)side.append(figure);
 side.append(intro);
 const note=$(':scope>.pis-editorial');if(note)side.append(note);
}
function professional(){
 const directory=$('#professional-directory'),services=$('#services');
 if(!directory||!services||!$('.r6-filters',directory))return;
 const d=layouts['2'+lang()];
 if(!$('.vf-pro-top')){
  const top=box('vf-pro vf-pro-top',d.hero);
  $('.hero',top).style.backgroundImage='url("'+images.professional+'")';
  $('a',top).href='#services';$('button',top).onclick=()=>location.assign(local('/reality/'));
  retire(':scope>.vr2-hero');services.before(top);
 }
 if($('.vf-pro-categories',directory))return;
 services.classList.remove('vr2-hero-surface');
 services.classList.add('vf-services');
 retire(':scope>figure,:scope>.pm-wrap>figure',services);
 const buttons=box('vf-pro vf-pro-categories','<div class="sectionhead">'+d.title+'</div>'+d.categories);
 const filter=$('.r6-filters select',directory);
 buttons.onclick=e=>{
  const btn=e.target.closest('[data-cat]');if(!btn)return;
  filter.value=filter.value===btn.dataset.cat?'':btn.dataset.cat;
  filter.dispatchEvent(new Event('change',{bubbles:true}));
 };
 function sync(){for(const btn of all('[data-cat]',buttons))btn.setAttribute('aria-pressed',String(filter.value===btn.dataset.cat))}
 filter.addEventListener('change',sync);sync();directory.prepend(buttons);
 const photos={'personal-reality':images['methods-home'],'financial-consultation':images.finance,'business-organisation':images.business,'professional-will-writing':images.will,'family-legacy':images.family,'business-succession':images.business};
 all('[data-category]',directory).forEach((group,i)=>{
  const label=$('h2',group);
  if(!label||!d.groups[i])return;
  const head=box('vf-pro',d.groups[i]);label.replaceWith(head);
  for(const card of all('article',group)){
   const service=new URL($('a',card).href).searchParams.get('service');
   const image=photos[service];if(image){const img=document.createElement('img');img.src=image;img.loading='lazy';img.alt='';img.onerror=()=>img.remove();card.prepend(img)}
   for(const link of all('a',card))link.href=local(link.getAttribute('href'));
  }
 });
}
function reality(){
 const hero=$('.cx-my-reality__hero'),tabs=$('[data-reality-target]')?.parentElement;
 if(!hero||!tabs||$('.vf-reality'))return;
 const d=layouts['3'+lang()],top=box('vf-reality','<div class="wrap">'+d.hero+'</div>');
 $('img',top).src=images.account;
 for(const btn of all('button',top))btn.onclick=()=>{const items=all('button,a',tabs);items[btn.dataset.tab==='permissions'?4:1]?.click()};
 hero.before(top);hero.hidden=true;hero.classList.add('vf-retired');
 tabs.classList.add('vf-tabs');tabs.style.removeProperty('display');
 for(const [j,el] of all('button,a',tabs).entries()){
  if(!d.tabs[j])continue;
  const markup=$('button',box('',d.tabs[j]));
  el.replaceChildren(...markup.childNodes);
 }
}
// Only enhance images admitted by the existing public front-matter handler.
function publicReader(){
 const section=$('[data-free-front-matter]');
 if(!section||$('.vf-reader',section))return;
 const pages=all('details',section).filter(x=>$('img',x)&&$('summary',x));
 if(!pages.length)return;
 const viewer=box('vf-reader','<div><button type="button" data-prev>‹</button><output aria-live="polite"></output><button type="button" data-next>›</button><button type="button" data-zoom></button></div><dialog><button type="button"></button></dialog>');
 const label=$('output',viewer),dialog=$('dialog',viewer);
 $('[data-zoom]',viewer).textContent=tr('放大','Enlarge');
 $('button',dialog).textContent=tr('关闭','Close');
 $('button',dialog).onclick=()=>dialog.close();
 let index=0;
 function turn(n){
  index=Math.min(pages.length-1,Math.max(n,0));
  for(const [j,item] of pages.entries())item.open=j===index;
  label.textContent=(index+1)+' / '+pages.length;
  for(const [name,offset,cn,en] of [['prev',-1,'上一页','Previous'],['next',1,'下一页','Next']]){
   const btn=$('[data-'+name+']',viewer);btn.textContent=tr(cn,en);
   btn.disabled=!pages[index+offset];btn.onclick=()=>turn(index+offset);
  }
 }
 $('[data-zoom]',viewer).onclick=()=>{
  const image=$('img',pages[index]);if(!image.naturalWidth)return;
  $('img',dialog)?.remove();dialog.append(image.cloneNode());dialog.showModal();
 };
 for(const [j,item] of pages.entries())item.addEventListener('toggle',()=>{if(item.open&&index!==j)turn(j)});
 pages[0].before(viewer);turn(0);
}
const pathMethods=route.startsWith('/perspectives/personal/')&&Object.hasOwn(configs,key);
const page=route==='/perspectives/personal'?'home':pathMethods?'method':route==='/professional/financial'?'finance':route==='/professional'?'pro':route==='/professional/appointments'?'booking':route==='/reality'?'reality':'subject';
const style=document.createElement('link');style.rel='stylesheet';style.href=new URL('./approved-cx.css',import.meta.url).href;document.head.append(style);
let guideModule;
function mount(){
 if(!main)return;
 main.dataset.fidelity=page;
 if(page==='home')methodsHome();
 if(pathMethods&&guideModule){method(guideModule);publicReader()}
 if(page==='finance')finance();
 if(page==='pro')professional();
 if(page==='booking')booking();
 if(page==='reality')reality();
}
async function install(){
 if(pathMethods)guideModule=await import('./method-guides-r8.js');
 mount();
 const watch=new MutationObserver(()=>{if(!main.isConnected)watch.disconnect();else mount()});
 if(main&&page!=='subject')watch.observe(main,{childList:true,subtree:true});
 window.addEventListener('hashchange',()=>activateHash());
 window.addEventListener('phios:localechange',()=>queueMicrotask(()=>{
  for(const x of all('.vf-home,.vf-start,.vf-intro,.vf-return,.vf-education,.vf-finance,.vf-pro-top,.vf-reality'))x.remove();
  mount();
 }));
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',install,{once:true});
else install();
