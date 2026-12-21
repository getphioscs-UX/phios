import './profile-visitor-r1.js';
import {readRealitySession,realityRequests} from '../account-session-signal.js';
import {locale,tr} from './runtime-ui.js';
function createWheel(options){let result;document.dispatchEvent(new CustomEvent('phios:request-six-lens-wheel',{detail:{version:'SUBJECT-CONTEXT-R1',options,receive:v=>{result=v;}}}));if(!result)throw Error('PROFILE_PRESENTATION_UNAVAILABLE');return result;}
const node=(tag,text,cls)=>{const e=document.createElement(tag);if(text!==undefined)e.textContent=text;if(cls)e.className=cls;return e;};
const types={PERSONAL:['Personal','个人'],FAMILY:['Family','家庭'],TEAM:['Team','团队'],BUSINESS:['Business','企业'],INSTITUTION:['Institution','机构'],COUNTRY:['Country observation','国家观察']};
const ids={identity:'IDENTITY',expression:'EXPRESSION',relationships:'RELATIONSHIPS',environment:'ENVIRONMENT',growth:'GROWTH',potential:'POTENTIAL'};
const metricLabels={revenue:['Revenue','营业收入'],costOfSales:['Cost of sales','销售成本'],cashPosition:['Cash position','现金余额'],currentAssets:['Current assets','流动资产'],currentLiabilities:['Current liabilities','流动负债'],grossProfit:['Gross profit','毛利'],grossMargin:['Gross margin','毛利率'],workingCapital:['Working capital','营运资本'],budgetBalance:['Public budget balance','公共财政收支差额']};
export async function installSubjectWorkspace(personalView) {

 if(document.body.dataset.cxSurface!=='MY_REALITY')return; // Server validates isolated QA, Access, native OIDC and per-subject grants.
 let selection="identity",sequence=0;
 for(const href of ['/assets/customer-ui/surfaces/profile-visitor-r1.css','/assets/customer-ui/surfaces/subject-workspace-r1.css'])if(!document.querySelector(`link[href="${href}"]`)){const l=node('link');l.rel='stylesheet';l.href=href;document.head.append(l);}
 const section=node('section',undefined,'cx-container subject-workspace');section.dataset.subjectWorkspace='true';section.setAttribute('aria-label',tr('Choose a profile','选择主体画像'));
 const title=node('h2',tr('Whose reality are you exploring?','你正在了解谁的现实？')),label=node('label',tr('Profile','主体画像')),select=node('select');select.id='subject-profile-select';label.htmlFor=select.id;
 const personal=node('option',tr('My personal workspace','我的个人工作空间'));personal.value='';select.append(personal);
 const status=node('p');status.setAttribute('role','status');status.setAttribute('aria-live','polite');const content=node('div');content.dataset.subjectReading='true';
 const refresh=node('button',tr('Refresh available profiles','刷新可用画像'));refresh.type='button';refresh.addEventListener('click',()=>location.reload());
 section.append(title,label,select,refresh,status,content);document.querySelector('.cx-my-reality__hero')?.after(section);
  function paintSwitcher(){section.setAttribute('aria-label',tr('Choose a profile','选择主体画像'));title.textContent=tr('Whose reality are you exploring?','你正在了解谁的现实？');label.textContent=tr('Profile','主体画像');personal.textContent=tr('My personal workspace','我的个人工作空间');refresh.textContent=tr('Refresh available profiles','刷新可用画像');}
 const personalParts=[...document.querySelectorAll('.cx-my-reality__context,.cx-my-reality__workspace,.pm-reality-help,[data-cx-start-reality],[data-reality-structure-start],.pis-visual-story,[data-reality-load-feedback],[data-reality-network],#cx-reality-intake')];
 function money(m,f){if(m.value===null)return tr('Not provided','未提供');if(m.unit==='RATIO')return new Intl.NumberFormat(locale(),{style:'percent',maximumFractionDigits:1}).format(m.value);return new Intl.NumberFormat(locale(),{style:'currency',currency:f.currency}).format(m.value/100);}
 function render(w){
  content.replaceChildren();
  content.append(node('h3',w.displayName),node('p',types[w.subjectType][locale()==='zh-Hans'?1:0]+' · '+(w.role==='PUBLIC_OBSERVER'?tr('Public observation','公共观察'):tr('Authorized profile','已授权的画像'))));
  if(w.dataNature==='SYNTHETIC_EXAMPLE')content.append(node('p',tr('Illustrative data','示例资料'),'subject-data-label'));
  if(w.subjectType==='BUSINESS'&&w.legalForm==='SOLE_PROPRIETORSHIP')content.append(node('p',tr('Sole proprietorship · the operating view does not create a separate legal person.','独资经营 · 经营分析范围不代表独立法人身份。')));
  const grid=node('div',undefined,'subject-overview'),detail=node('div',undefined,'subject-dimension-detail');detail.setAttribute('aria-live','polite');
  const show=id=>{selection=id;detail.replaceChildren();const d=w.dimensions.find(d=>d.id===id);detail.append(node('h4',d.label),node('p',d.definition));if(!d.observations.length)detail.append(node('p',tr('No supporting information has been added for this dimension.','这个维度尚未加入可支持的资料。')));for(const o of d.observations){detail.append(node('p',o.statement));const p=node('p',o.period?`${o.publisher} · ${o.period} · ${o.unit}`:o.position,'subject-source');detail.append(p);if(o.sourceUrl){const a=node('a',tr('Read source','查看来源'));a.href=o.sourceUrl;a.target='_blank';a.rel='noopener noreferrer';detail.append(a);}if(o.limitation)detail.append(node('p',o.limitation,'subject-source'));}};
  const items=w.dimensions.map(d=>({id:d.id,icon:ids[d.id],en:d.label,zh:d.label,de:d.definition,dz:d.definition}));
  const wheel=createWheel({items,centerLabel:w.displayName,groupLabel:tr('Six dimensions for this profile','当前主体的六个维度'),onSelect:show});grid.append(wheel.host,detail);content.append(grid);
  if(selection!=='identity')wheel.host.querySelector(`[data-prf-lens="${selection}"]`)?.click();
  const financial=node('section');financial.append(node('h4',tr('Financial overview','财务概况')));
  if(w.financial.metrics?.length){financial.append(node('p',w.financial.period+' · '+w.financial.currency));const dl=node('dl');for(const m of [...w.financial.metrics,...(w.financial.derived||[])]){const label=metricLabels[m.id]?.[locale()==='zh-Hans'?1:0]||m.id;dl.append(node('dt',label),node('dd',money(m,w.financial)));}financial.append(dl,node('p',tr('Profit, receivables and available cash are different measures.','利润、应收款和可用现金是不同指标。')));}else financial.append(node('p',tr('No financial figures are available in this authorized view.','当前获授权视图没有可用财务数值。')));
  if(w.subjectType==='COUNTRY')financial.append(node('p',tr('GDP describes an economy; government revenue and expenditure describe public finances. None is inferred from population.','GDP 描述经济规模；政府收入和支出属于公共财政。不能从人口资料推算这些数值。')));
  content.append(financial);
  if(w.worldContext.length){const world=node('section');world.append(node('h4',tr('World context','外部现实背景')));for(const e of w.worldContext.slice(-2))world.append(node('p',`${e.publisher} · ${e.period} · ${e.statement}`));world.append(node('p',tr('Dated background does not establish an individual or business outcome.','有日期的背景资料不能直接证明个人或企业的实际结果。')));const link=node('a',tr('Explore World','进入 World'));link.href='/world/';world.append(link);content.append(world);}
  if(w.worldTrend?.state==='TIME_SERIES_TREND'){
   const trend=node('details'),summary=node('summary',tr('Read the archived 12-month CPI sequence','查看存档的12个月消费价格指数序列')),table=node('table');table.append(node('caption',w.worldTrend.periods.join(' — ')+' · '+w.worldTrend.unit));
   const head=node('tr');head.append(node('th',tr('Observed month','观察月份')),node('th',tr('Index','指数')));table.append(head);
   for(const point of w.worldTrend.points){const row=node('tr');row.append(node('td',point.period),node('td',String(point.value)));table.append(row);}trend.append(summary,table,node('p',tr('This describes the archived sequence, without forecasting or identifying causes.','这里只描述存档序列，不预测未来，也不据此判定原因。')));content.append(trend);
  }
  const nav=node('section');nav.append(node('h4',tr('Choose a next step','选择下一步')));const option=node('select');option.id='subject-next-option';const ol=node('label',tr('What would you like to examine?','你想继续核对什么？'));ol.htmlFor=option.id;for(const o of w.navigation.options){const v=node('option',o.label);v.value=o.id;option.append(v);}nav.append(ol,option,node('p',tr('Nothing is selected or saved on your behalf.','系统不会代你作出决定或自动保存。')));content.append(nav);
  document.dispatchEvent(new CustomEvent('phios:subject-view-ready',{detail:{subjectId:w.subjectId,sourceVersion:w.sourceVersion,subjectType:w.subjectType,optionId:w.navigation.options[0]?.id}}));
 }
 // The URL is a request, never proof of access. Each transition owns its reads.
 const channel=typeof BroadcastChannel==='function'?new BroadcastChannel('phios-reality-access'):null;
 const requested=()=>{
   const values=new URL(location.href).searchParams.getAll('subjectId');
   if(!values.length)return '';
   return values.length===1 && values[0].trim() && values[0].length<=200 ? values[0] : null;
 };
 let controller,renewal,selectedId,ended=false,suspended=false,changing=false;
 let session=null,checking=null;
 function scheduleCheck(signal){
   clearTimeout(renewal);
   const delay=Math.min(60000,Math.max(0,session.expiresAt-Date.now()));
   renewal=setTimeout(()=>{
     if(signal.aborted)return;
     if(Date.now()>=session.expiresAt){logout();return;}
     if(selectedId)void enter();else void recheck();
   },delay);
 }
 function unavailable(){
   logout();
   status.textContent=tr('Cannot verify this session. Reconnect or refresh access.','无法验证当前会话，请重新连接或刷新权限。');
 }
 async function recheck(){
   if(suspended)return;
   if(ended){ended=false;return enter();}
   if(!controller||!session)return;
   const {signal}=controller;
   if(checking===signal)return;
   checking=signal;
   try{
     const next=await readRealitySession(signal);
     if(signal.aborted)return;
     if(next.ref!==session.ref){
       if(next.ref==='anonymous')logout();
       else {navigate('');void enter();}
       return;
     }
     session=next;
     scheduleCheck(signal);
   }catch{if(!signal.aborted)unavailable();}
   finally{if(checking===signal)checking=null;}
 }
 function navigate(id,push=false){
   const url=new URL(location.href);
   for(const key of [...url.searchParams.keys()]){
     if(!['locale','lang','view','externalContextRef'].includes(key))url.searchParams.delete(key);
   }
   if(url.searchParams.get('externalContextRef')!=='WORLD_PUBLIC_CONTEXT')url.searchParams.delete('externalContextRef');
   if(id)url.searchParams.set('subjectId',id);
   if(!/^#reality-tab=[a-z]+$/.test(url.hash))url.hash='';
   changing=true;
   try{history[push?'pushState':'replaceState'](null,'',url);}finally{changing=false;}
 }
 function clear(){
   ++sequence;
   controller?.abort();
   clearTimeout(renewal);
   selection='identity';
   content.replaceChildren();
   select.replaceChildren(personal);
   select.disabled=true;
   status.textContent='';
   personalView.clear();
   for(const part of personalParts){part.hidden=true;part.inert=true;}
 }
 function deny(){
   selectedId='';
   navigate('');
   section.hidden=false;
   select.selectedIndex=-1;
   status.textContent=tr('This profile is unavailable. Refresh access or choose another profile.','此画像无法访问，请刷新权限或选择其他画像。');
 }
 async function read(url,signal,request){
   const response=await request(url,{signal});
   if(response.status===401&&!signal.aborted)logout();
   if(!response.ok)throw new Error('Access unavailable');
   const result=await response.json();
   if(!result.ok)throw new Error('Access unavailable');
   return result;
 }
 async function enter(){
   if(suspended||ended)return;
   let id=requested();
   selectedId=id;
   clear();
   const current=sequence;
   controller=new AbortController();
   const {signal}=controller;
   const valid=()=>current===sequence && !signal.aborted && requested()===id;
   let next;
   try{next=await readRealitySession(signal);}
   catch{if(valid())unavailable();return;}
   if(!valid())return;
   if(session && next.ref!==session.ref){
     if(next.ref==='anonymous'){logout();return;}
     id=selectedId='';
     navigate('');
   }
   session=next;
   scheduleCheck(signal);
   const request=realityRequests(next,signal,logout);
   section.hidden=id==='';
   paintSwitcher();
   if(id===''){
     for(const part of personalParts){part.hidden=false;part.inert=false;}
     personalView.open(signal,request,next.ref!=='anonymous');
   }else status.textContent=tr('Checking profile access…','正在核实画像访问权限…');
   const api='/api/customer-subject-workspace';
   try{
     const list=await read(api,signal,request);
     if(!valid())return;
     if(!Array.isArray(list.items))throw new Error('Invalid catalogue');
     const items=list.items.filter(i=>(next.ref!=='anonymous'||i.role==='PUBLIC_OBSERVER') && i.subjectId && Object.hasOwn(types,i.subjectType));
     for(const item of items){
       const label=item.displayNames?.[locale()]||item.displayName;
       const option=node('option',label+' · '+types[item.subjectType][locale()==='zh-Hans'?1:0]);
       option.value=item.subjectId;
       select.append(option);
     }
     select.disabled=false;
     section.hidden=!items.length && id==='';
     if(id==='')return;
     const target=items.find(i=>i.subjectId===id);
     if(!target){deny();return;}
     select.value=id;
     const {workspace:w}=await read(api+'?subjectId='+encodeURIComponent(id)+'&locale='+encodeURIComponent(locale()),signal,request);
     if(!valid())return;
     if(w?.subjectId!==id || w.subjectType!==target.subjectType ||
        (target.version!=null && target.version!==w.version))throw new Error('Stale profile');
     status.textContent='';
     render(w);

   }catch{
     if(!valid())return;
     if(id===''){section.hidden=true;return;}
     content.replaceChildren();
     select.replaceChildren(personal);
     select.disabled=false;
     deny();
   }
 }
 select.addEventListener('change',()=>{
   navigate(select.value,true);
   void enter();
 });
 function reconcile(){
   if(changing||suspended)return;
   if(ended){navigate('');return;}
   if(requested()!==selectedId)void enter();
 }
 window.addEventListener('popstate',reconcile);
 window.navigation?.addEventListener('currententrychange',reconcile);
 new MutationObserver(()=>{
   paintSwitcher();
   if(selectedId)void enter();
 }).observe(document.documentElement,{attributes:true,attributeFilter:['lang']});
 function invalidate(){
   if(ended||suspended)return;
   navigate(requested());
   void enter();
 }
 document.addEventListener('phios:subject-access-changed',()=>{
   channel?.postMessage('refresh');
   invalidate();
 });
 channel?.addEventListener('message',event=>{if(event.data==='refresh')invalidate();});
 function logout(){
   ended=true;
   session=null;
   selectedId='';
   clear();
   navigate('');
   section.hidden=false;
   status.textContent=tr('Your session ended. Refresh access before continuing.','会话已结束，请刷新权限后继续。');
 }
 window.addEventListener('phios:account-logout',logout);
 window.addEventListener('offline',unavailable);
 window.addEventListener('online',recheck);
 window.addEventListener('phios:session-recheck',recheck);
 window.addEventListener('focus',recheck);
 document.addEventListener('visibilitychange',()=>{if(!document.hidden)void recheck();});
 window.addEventListener('pagehide',()=>{suspended=true;clear();});
 window.addEventListener('pageshow',event=>{
   if(!event.persisted)return;
   suspended=false;
   if(ended){navigate('');ended=false;}
   void enter();
 });
 await enter();
}
