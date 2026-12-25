import {publishAccountView} from '../account-view-state.js';
import {notifyAccountLogout,notifySessionCheck} from '../account-session-signal.js';
const host=document.createElement('section');host.dataset.r5AccountAuth='';
host.className='cx-card cx-stack';host.setAttribute('aria-live','polite');
const authSlot=document.querySelector('[data-account-auth-slot]');if(authSlot)authSlot.append(host);else document.querySelector('#main .cx-container')?.prepend(host);
let session=null,sessionEpoch=0;
const dashboard=!!document.querySelector('[data-account-r51]');
const zh=()=>document.documentElement.lang==='zh-Hans';
function render(){
 queueMicrotask(()=>document.dispatchEvent(new Event("phios:account-rendered")));
  delete host.dataset.r6AccountPermissionGate;
  const z=zh(),login=`/api/auth/login?locale=${z?'zh-Hans':'en'}`;
  if(!session){publishAccountView('auth',{state:'unavailable'});host.innerHTML=`<p>${z?'暂时无法核实账户登录状态。购买与私人资料尚未确认。':'Account sign-in status could not be verified. Purchases and private records are unconfirmed.'}</p><button type="button" class="cx-button" data-auth-retry>${z?'重新检查账户访问':'Check account access again'}</button>`;return;}
  const state=session.authenticated?'AUTHENTICATED':'GUEST';
  publishAccountView('auth',{state:session.authenticated?'signed-in':session.providerConfigured?'guest':'unavailable'});
  if(session.authenticated===false)host.dataset.r6AccountPermissionGate='true';
  document.body.dataset.cxAccountState=state;
  for(const badge of document.querySelectorAll('.cx-account-state')){
    badge.dataset.cxAccountState=state;
    badge.dataset.cxEn=session.authenticated?'Authenticated':'Guest';
    badge.dataset.cxZh=session.authenticated?'已登录':'访客';
    badge.textContent=z?badge.dataset.cxZh:badge.dataset.cxEn;
  }
  host.innerHTML=session.authenticated?`${dashboard?'':`<h2 class="cx-heading-2">${z?'已登录并验证':'Signed in and verified'}</h2>`}<form action="/api/auth/logout" method="post"><button class="cx-button" type="submit">${z?'退出登录':'Sign out'}</button></form>`:session.providerConfigured?`<h2 class="cx-heading-2">${z?'登录你的账户':'Sign in to your account'}</h2><div class="cx-cluster"><a class="cx-button" href="${login}">${z?'登录':'Sign in'}</a><a class="cx-button" href="${login}&mode=signup">${z?'注册':'Create account'}</a></div><p>${z?'请在登录页面使用密码找回功能；邮箱验证后方可使用账户功能。':'Use account recovery on the sign-in page. Verify your email before using account features.'}</p>`:`<p>${z?'账户登录服务暂不可用。购买与私人资料尚未确认，公开内容仍可访问。':'Account sign-in provider is unavailable. Purchases and private records are unconfirmed; public content remains accessible.'}</p><button type="button" class="cx-button" data-auth-retry>${z?'重新检查账户访问':'Check account access again'}</button>`;
}
host.addEventListener('click',event=>{const button=event.target.closest('[data-auth-retry]');if(button){button.disabled=true;void loadSession();}});
host.addEventListener('submit',async event=>{
 const form=event.target;if(!(form instanceof HTMLFormElement)||form.getAttribute('action')!=='/api/auth/logout')return;
 event.preventDefault();const button=form.querySelector('button');button.disabled=true;
 try{
  const r=await fetch('/api/auth/logout',{method:'POST',credentials:'same-origin',cache:'no-store',headers:{Accept:'application/json'}});
  const data=await r.json();if(!r.ok||data.ok!==true||new URL(data.logoutUrl).protocol!=='https:')throw new Error('LOGOUT_FAILED');
  session={authenticated:false,providerConfigured:true};notifyAccountLogout();render();location.assign(data.logoutUrl);
 }catch{
  button.disabled=false;let status=form.querySelector('[role="status"]');if(!status){status=document.createElement('p');status.setAttribute('role','status');form.append(status);}
  status.textContent=zh()?'暂时无法完成退出，请重试。':'Sign-out could not finish. Please try again.';
 }
});
async function loadSession(){const generation=++sessionEpoch;try{const r=await fetch('/api/auth/session',{cache:'no-store',credentials:'same-origin'}),next=r.ok?await r.json():null;if(generation!==sessionEpoch)return;session=next&&typeof next.authenticated==='boolean'?next:null;if(session?.verified===true)notifySessionCheck();render();}catch{if(generation===sessionEpoch){session=null;render();}}}
loadSession();window.addEventListener('pageshow',e=>{if(e.persisted)loadSession();});
window.addEventListener('phios:localechange',render);

window.addEventListener('phios:account-logout',()=>{sessionEpoch++;session={authenticated:false,providerConfigured:session?.providerConfigured===true};render();});
