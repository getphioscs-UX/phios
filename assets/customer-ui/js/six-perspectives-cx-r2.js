// Accepted customer presentation on the original routes. No account, storage,
// scoring, model call or replacement institutional network.
const root=document.querySelector('main.spx-r2');
if(root){
 const zh=()=>document.documentElement.lang.startsWith('zh'),locale=()=>zh()?'zh-Hans':'en';
 function localize(){
  const heading=root.querySelector('h1');if(heading){document.title=heading.textContent+' — PHI OS';document.querySelector('meta[property="og:title"]')?.setAttribute('content',document.title);}
  for(const n of root.querySelectorAll('[data-spx-alt-en]'))n.alt=zh()?n.dataset.spxAltZh:n.dataset.spxAltEn;
  for(const n of root.querySelectorAll('[data-view]')){n.dataset.cxFigureTitle=zh()?n.dataset.titleZh:n.dataset.titleEn;n.setAttribute('aria-label',n.dataset.cxFigureTitle||'');}
  for(const a of root.querySelectorAll('[data-route]')){let path=a.dataset.route;if(a.dataset.askSlug){const params=new URLSearchParams({contextType:'KNOWLEDGE',contextRef:'ARTICLE:'+a.dataset.askSlug,contextLabel:zh()?a.dataset.readingZh:a.dataset.readingEn,contextRoute:'/articles/'+a.dataset.askSlug,locale:locale()});path='/knowledge/ask/?'+params;}const u=new URL(path,location.origin);if(u.origin!==location.origin)continue;u.searchParams.set('locale',locale());a.href=u.pathname+u.search+u.hash;}
  const group=root.querySelector('.case-tabs');group?.setAttribute('aria-label',zh()?'协作情境':'Team situations');
  const field=new URL(location.href).searchParams.get('field');for(const detail of root.querySelectorAll('[data-domain-context]')){detail.hidden=detail.dataset.domainContext!==field;if(detail.hidden)detail.open=false;}
  for(const b of root.querySelectorAll('[data-field-open]'))b.setAttribute('aria-pressed',String(b.dataset.fieldOpen===field));
 }
 root.addEventListener('click',event=>{
  const tab=event.target.closest('[data-case]');if(tab){for(const b of root.querySelectorAll('[data-case]'))b.setAttribute('aria-pressed',String(b===tab));for(const p of root.querySelectorAll('[data-case-panel]'))p.hidden=p.dataset.casePanel!==tab.dataset.case;return;}
  const field=event.target.closest('[data-field-open]');if(field){const u=new URL(location.href);u.searchParams.set('field',field.dataset.fieldOpen);u.searchParams.set('map','r41');u.searchParams.set('view','overview');for(const key of ['institution','relation','article','figure','q','page'])u.searchParams.delete(key);history.pushState({},'',u.pathname+u.search+'#institution-explore');window.dispatchEvent(new PopStateEvent('popstate'));root.querySelector('#institution-explore')?.scrollIntoView({block:'start',behavior:'instant'});localize();return;}
  const jump=event.target.closest('[data-jump]');if(jump){event.preventDefault();document.getElementById(jump.dataset.jump)?.scrollIntoView({block:'start'});}
 });
 window.addEventListener('phios:localechange',localize);window.addEventListener('popstate',localize);localize();
}
