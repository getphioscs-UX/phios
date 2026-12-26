export const CX_NAVIGATION = Object.freeze({
  primary: Object.freeze([
Object.freeze({id:'SUBJECTS',href:'/#six-perspectives',en:'Six Perspectives',zh:'六种视角'}),
Object.freeze({id:'WORLD',href:'/world/',en:'World',zh:'世界'}),
Object.freeze({id:'METHODS',href:'/perspectives/personal/',en:'Methods',zh:'方法'}),
Object.freeze({id:'PROFESSIONAL',href:'/professional/',en:'Professional',zh:'专业服务'})
]),
  utilities: Object.freeze([
    Object.freeze({ id: 'SEARCH', mode: 'dialog', dialogId: 'cx-shell-search', en: 'Search', zh: '搜索' }),
    Object.freeze({ id: 'ACCOUNT', mode: 'link', href: '/account/', en: 'Account', zh: '账户' })
  ])
});

export function installNavigationToggle(header, scope = document) {
  const button = header?.querySelector('[data-cx-menu]');
  const drawerId = button?.getAttribute('aria-controls');
  const drawer = drawerId ? scope.getElementById(drawerId) : null;
  if (!button || !(drawer instanceof HTMLDialogElement)) return;

  const set = open => {
    header.dataset.open = String(open);
    button.setAttribute('aria-expanded', String(open));
  };

  scope.querySelectorAll('.cx-subject-menu').forEach(menu => menu.addEventListener('keydown', event => {
    if(event.key === 'Escape' && menu.open){event.preventDefault();menu.open=false;menu.querySelector('summary')?.focus();}
  }));
  button.addEventListener('click', () => set(true));
  drawer.addEventListener('close', () => set(false));
  drawer.querySelectorAll('[data-cx-nav-link]').forEach(link => link.addEventListener('click', () => drawer.close('navigate')));
}

// Retire only the two discovery surfaces. Ask and contextual source routes stay independent.
export function discoveryTarget(url){
 const concepts=/^\/(?:knowledge\/concepts(?:\/index\.html|\/)?|glossary(?:\.html|\/)?)$/.test(url.pathname);
 if(!concepts&&!/^\/knowledge(?:\/index\.html|\/|\.html)?$/.test(url.pathname))return null;
 const to=new URL('/search/',url.origin);
 for(const name of ['locale','lang','q','type','source','sourceId','sourceType','book','bookCode','article','slug','part','chapter','figure','concept','id','nodeCode','contextType','contextId']){
  const value=url.searchParams.get(name);
  if(value&&value.length<=240&&!/[\x00-\x1f]/.test(value))to.searchParams.set(name,value);
 }
 if(concepts){
  const term=url.hash.match(/^#term-([a-z0-9_.%-]{1,160})$/i);
  let id=to.searchParams.get('concept')||to.searchParams.get('id');
  if(term)try{id=decodeURIComponent(term[1]);}catch{}
  if(id)to.searchParams.set('q',id);
  to.searchParams.set('type','CONCEPT');
 }
 return to;
}
function integrateDiscoveryLinks(scope){
 for(const link of scope.querySelectorAll('a[href^="/knowledge"],a[href^="/glossary"]')){
  const url=new URL(link.href,location.href),to=discoveryTarget(url);
  if(!to||url.origin!==location.origin)continue;
  if(!to.searchParams.has('locale'))to.searchParams.set('locale',document.documentElement.lang==='zh-Hans'?'zh-Hans':'en');
  if(to.searchParams.get('type')!=='CONCEPT'&&/^(Knowledge( library| home)?|知识库?|相关知识|知识主页)$/i.test(link.textContent.trim())){
   for(const key of ['en','cxEn'])if(key in link.dataset)link.dataset[key]='Search';
   for(const key of ['zh','cxZh'])if(key in link.dataset)link.dataset[key]='搜索';
   link.textContent=document.documentElement.lang==='zh-Hans'?'搜索':'Search';
  }
  link.href=to.pathname+to.search;
  if(link.dataset.route)link.dataset.route=to.pathname+to.search;
 }
}
if(typeof document!=='undefined'&&typeof location!=='undefined'){
 const destination=discoveryTarget(new URL(location.href));
 if(location.pathname==='/search/'&&/^#term-[a-z0-9_.%-]+$/i.test(location.hash)){
  const from=new URL(location.href);from.pathname='/knowledge/concepts/';
  history.replaceState(history.state,'',discoveryTarget(from).href);
 }
 if(destination)location.replace(destination.href);
 else{
  const refresh=()=>integrateDiscoveryLinks(document);
  refresh();document.addEventListener('DOMContentLoaded',refresh,{once:true});
  window.addEventListener('phios:localechange',()=>queueMicrotask(refresh));
  new MutationObserver(changes=>{
   for(const change of changes){
    if(change.type==='attributes'){if(change.target.matches('a[href^="/knowledge/"],a[href^="/glossary"]')&&!change.target.pathname.startsWith('/knowledge/ask'))integrateDiscoveryLinks(change.target.parentElement||document);}
    else for(const node of change.addedNodes)if(node.nodeType===1)integrateDiscoveryLinks(node.matches('a')?node.parentElement||node:node);
   }
  }).observe(document.body,{childList:true,subtree:true,attributes:true,attributeFilter:['href']});
 }
}
