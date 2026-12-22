// Synthetic local-only fixture. All browser traffic is intercepted, including public resources.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {loadWorldPlaywright,worldBrowserLaunchOptions} from '../scripts/lib/world-browser-runtime.mjs';
import {subjectDefinitions} from '../functions/profile/subject-context-r1.js';
import {projectMyRealityWorkspace} from '../functions/customer-projection/my-reality-workspace-projection.js';
import {checkCurrentSurface,resolveCommand,frozenText} from '../scripts/lib/reality-acceptance-r2.mjs';

const read=p=>fs.readFileSync(p,'utf8');
const html=read('reality/index.html'),js=read('assets/customer-ui/js/surfaces/my-reality.js');
checkCurrentSurface(html,js);
for(const token of ['data-cx-tab="reading"','data-cx-panel="navigation"','data-cx-tab="review"','ILL-010'])
  assert.throws(()=>checkCurrentSurface(html.replace(token,''),js));
assert.throws(()=>checkCurrentSurface(html,js+'\nsetSession()'));
const scripts=JSON.parse(read('package.json')).scripts;
const commands=JSON.parse(read('config/reports/zero-cost-check-commands.json'));
for(const suffix of ['w0-w4','w5-w9','w10-w14','w0-w14']){
  const key='check:rne-'+suffix,expected=commands[key];
  for(const bad of [scripts[key]+' --skip','node other.mjs',scripts[key]+' && exit 0'])
    assert.throws(()=>resolveCommand(key,{...scripts,[key]:bad},commands));
  for(const bad of [expected+' --skip',expected.includes(' && ')?expected.split(' && ').reverse().join(' && '):'npm run other'])
    assert.throws(()=>assert.equal(resolveCommand(key,scripts,{...commands,[key]:bad}),expected));
  if(expected.startsWith('node ')){
    const file=expected.slice(5);
    assert.throws(()=>frozenText(file,read(file).replace('verifiedRneCommands','other')));
  }
}
console.log('PASS acceptance negatives');

const browser=await loadWorldPlaywright().chromium.launch(worldBrowserLaunchOptions());
const base='http://127.0.0.1:49812',url=base+'/reality/?locale=en';
const select='#subject-profile-select',box='[data-subject-reading]';
const ids={east:'FAMILY',west:'FAMILY',shop:'BUSINESS',lab:'TEAM',college:'INSTITUTION',world:'COUNTRY'};
let actor='A',login=1,sessionFault='',checks=0,denied=new Set(),fault='',waiting=null,personalReads=0;
const details=[],errors=[],passed=new Set();
function pass(n,label){assert(!passed.has(n));passed.add(n);console.log('PASS',n,label);}
const ref=()=>actor?(actor==='A'?'a':'b').repeat(62)+String(login).padStart(2,'0'):'anonymous';
const names=id=>id==='world'?'Public World':actor+'-profile-'+id;
function workspace(){
  const secret='private-'+actor+'-';
  return {...projectMyRealityWorkspace(),contextSummary:{whatIsHappeningNow:secret+'reflection'},
    currentReality:{currentSituation:[secret+'wish'],importantFacts:[secret+'evidence']},
    reports:{items:[{title:secret+'report'}]},
    history:{items:['financial-draft','saved-source','history','external'].map(k=>({label:secret+k}))},
    canonicalNavigationHandoffs:{items:[{snapshot:{source:{title:secret+'handoff'}},sourceVersion:'one'}]}};
}
function delay(id){
  const seen=Promise.withResolvers(),done=Promise.withResolvers();
  waiting={id,seen,done};
  return {started:seen.promise,release:done.resolve};
}
try{
  const context=await browser.newContext({serviceWorkers:'block',viewport:{width:360,height:800}});
  context.setDefaultTimeout(6000);
  context.on('page',p=>p.on('pageerror',e=>{console.error(e.message);errors.push(e.message);}));
  await context.route('**/*',async route=>{
    const u=new URL(route.request().url()),p=u.pathname;
    if(u.origin!==base)return route.abort();
    const reply=(json,status=200)=>route.fulfill({json,status,headers:{'Cache-Control':'no-store'}});
    if(['/api/customer-my-reality','/api/account-self-source-bindings','/api/customer-subject-workspace'].includes(p)){
      const expected=route.request().headers()['x-phios-reality-context'];
      if(expected!==ref())return reply({ok:false,code:'SESSION_CONTEXT_CHANGED'},409);
    }
    if(p==='/api/customer-subject-workspace'){
      if(sessionFault==='authority')return reply({ok:false,code:'AUTH_UNAVAILABLE'},503);
      if(!actor)return reply({ok:true,items:[]});
      const id=u.searchParams.get('subjectId');
      const items=Object.entries(ids).filter(([k])=>!denied.has(k)).map(([subjectId,subjectType])=>({
        subjectId,subjectType,displayName:names(subjectId),role:subjectId==='world'?'PUBLIC_OBSERVER':'VIEWER',version:1}));
      if(!id)return reply({ok:true,items});
      details.push(id);
      if(fault===id)return route.abort();
      const target=items.find(i=>i.subjectId===id);
      if(!target)return reply({ok:false},403);
      if(waiting?.id===id){
        const block=waiting;waiting=null;block.seen.resolve();await block.done.promise;
      }
      return reply({ok:true,workspace:{...target,dimensions:subjectDefinitions(target.subjectType,u.searchParams.get('locale'))
        .map(d=>({...d,observations:[]})),worldContext:[],navigation:{options:[]},financial:{metrics:[]}}});
    }
    if(p==='/api/auth/session'){
      checks++;
      if(sessionFault==='network')return route.abort();
      const sessionContext=actor?{version:1,ref:sessionFault==='invalid'?'invalid':ref(),expiresAt:Date.now()+300000}:null;
      return reply({ok:true,authenticated:!!actor,verified:!!actor && sessionFault!=='unverified',sessionContext});
    }
    if(p==='/api/customer-my-reality'){
      personalReads++;
      const data=workspace();
      if(waiting?.id==='personal'){
        const block=waiting;waiting=null;block.seen.resolve();await block.done.promise;
      }
      return actor?reply({ok:true,workspace:data}):reply({ok:true,view:{state:'EMPTY'}});
    }
    if(p==='/api/account-self-source-bindings')return actor?reply({ok:true,catalogue:{
      people:[{id:'self',label:'private-'+actor+'-person',expiresAt:'2099-01-01'}],subjects:[],sources:[]}}):reply({ok:false},401);
    if(p.startsWith('/api/'))return reply({ok:false},403);
    if(p==='/reality/')return route.fulfill({path:'reality/index.html',contentType:'text/html'});
    if(/^\/(assets|content)\/[\w./-]+\.(js|css|json|svg|png|webp|woff2)$/.test(p)&&fs.existsSync('.'+p))
      return route.fulfill({path:'.'+p});
    return route.fulfill({status:404,body:''});
  });
  const page=await context.newPage();
  const marker=async(p=page)=>p.evaluate(()=>document.body.innerHTML+' '+[...document.querySelectorAll('input,textarea')].map(x=>x.value).join(' '));
  const noPrivate=async(p=page)=>{
    assert.doesNotMatch(await marker(p),/private-[AB]-/);
    assert.doesNotMatch(await p.locator('body').innerText(),/private-[AB]-/);
    assert.doesNotMatch(await p.evaluate(()=>JSON.stringify([localStorage,sessionStorage,history.state])),/private-[AB]-/);
  };
  const personal=async(p=page)=>{
    await p.waitForFunction(a=>document.body.textContent.includes('private-'+a+'-report')&&
      document.body.textContent.includes('private-'+a+'-person'),actor);
    assert(!new URL(p.url()).searchParams.has('subjectId'));
  };
  const ready=async(id,p=page)=>{
    await p.locator(box+' h3').filter({hasText:names(id)}).waitFor();
    assert.equal(await p.locator(select).inputValue(),id);
    assert.equal(new URL(p.url()).searchParams.get('subjectId'),id);
    await noPrivate(p);
  };
  const pick=async id=>{await page.selectOption(select,id);if(id)await ready(id);else await personal();};
  const change=()=>page.evaluate(()=>document.dispatchEvent(new Event('phios:subject-access-changed')));
  const blocked=async()=>{
    await page.waitForFunction(()=>!new URL(location.href).searchParams.has('subjectId')&&
      document.querySelector('[data-subject-workspace] [role=status]')?.textContent);
    assert.equal(await page.locator(box).textContent(),'');await noPrivate();
  };
  await page.goto(url);await personal();
  await page.evaluate(()=>{
    localStorage.setItem('unrelated','keep');
    const form=document.querySelector('[data-cx-observe-form]');
    form.elements.whatHappened.value='private-A-observation';form.requestSubmit();
  });
  const before=await marker();
  for(const key of ['financial-draft','saved-source','report','history','observation','handoff','reflection','wish','evidence','external'])
    assert.ok(before.includes('private-A-'+key),key);
  await pick('east');pass(1,'Personal to Family');
  pass(22,'hidden DOM, form values, storage and history state');
  pass(27,'report removed');pass(28,'financial draft removed');pass(29,'saved sources removed');
  await pick('');pass(2,'Family to Personal');
  assert.doesNotMatch(await marker(),/private-A-observation/);pass(30,'session observation removed');
  await pick('east');await pick('west');pass(3,'two families');
  await pick('');await pick('shop');pass(4,'Personal to Business');
  await pick('lab');pass(5,'Business to Team');
  await pick('shop');await pick('');pass(6,'Business to Personal');
  const late=delay('east');await page.selectOption(select,'east');await late.started;
  await pick('west');pass(7,'rapid switch');late.release();
  await page.waitForLoadState('networkidle');await ready('west');pass(8,'late result');
  await page.goBack();await ready('east');pass(9,'back');
  await page.goForward();await ready('west');pass(10,'forward');
  await page.reload();await ready('west');pass(11,'refresh');
  const reads=personalReads;
  for(const [n,id] of [[12,'missing'],[13,'college']]){
    denied.add(id);await page.goto(url+'&subjectId='+id+'&navigationRef=old');await blocked();
    assert(!details.includes(id));assert.equal(personalReads,reads);assert(!page.url().includes('navigationRef'));
    pass(n,'invalid or unauthorized '+id);
  }
  await page.setViewportSize({width:768,height:900});
  for(const [n,id,reason] of [[14,'east','revocation'],[15,'lab','exit'],[16,'shop','expiry']]){
    await pick(id);denied.add(id);await change();await blocked();
    assert(!(await marker()).includes(names(id)));pass(n,reason+' via access change');
  }
  denied.clear();await page.reload();await personal();await pick('east');
  const stale=delay('west');await page.selectOption(select,'west');await stale.started;
  denied.add('west');await change();await blocked();stale.release();
  await page.waitForLoadState('networkidle');await blocked();assert.doesNotMatch(await marker(),/A-profile-west/);
  pass(23,'revoked in flight');
  await pick('east');await page.evaluate(()=>document.documentElement.lang='zh-Hans');
  await page.locator(box+' h4').filter({hasText:'身份'}).waitFor();await ready('east');
  await page.evaluate(()=>document.documentElement.lang='en');await page.locator(box+' h4').filter({hasText:'Identity'}).waitFor();
  pass(20,'both languages');
  fault='shop';await page.selectOption(select,'shop');await blocked();fault='';pass(21,'network failure');
  await page.goto(url+'&externalContextRef=WORLD_PUBLIC_CONTEXT');await personal();
  await pick('world');await pick('east');pass(26,'World to Family');
  await page.evaluate(()=>window.dispatchEvent(new PageTransitionEvent('pagehide',{persisted:true})));
  assert.doesNotMatch(await marker(),/A-profile-east/);
  await page.evaluate(()=>window.dispatchEvent(new PageTransitionEvent('pageshow',{persisted:true})));
  await ready('east');pass(24,'persisted page lifecycle events');
  actor='';await change();await blocked();assert.doesNotMatch(await marker(),/A-profile/);
  pass(17,'session expired on recheck');
  actor='A';await page.setViewportSize({width:1440,height:960});
  await page.goto(url+'&subjectId=east&navigationRef=old&handoff=1&externalContextRef=WORLD_PUBLIC_CONTEXT');
  await ready('east');
  const other=await context.newPage();await other.goto(url);await personal(other);
  actor='';
  await page.evaluate(async()=>{const m=await import('/assets/customer-ui/js/account-session-signal.js');m.notifyAccountLogout();});
  await blocked();assert.doesNotMatch(page.url(),/navigationRef|subjectId|handoff/);
  assert.match(page.url(),/locale=en/);assert.match(page.url(),/WORLD_PUBLIC_CONTEXT/);
  assert.equal(await page.evaluate(()=>localStorage.getItem('unrelated')),'keep');
  pass(18,'logout preserves public context');
  await other.waitForFunction(()=>!document.body.textContent.includes('private-A-report'));await noPrivate(other);
  pass(25,'cross-tab logout');await other.close();
  actor='B';await page.reload();await personal();assert.doesNotMatch(await marker(),/private-A-|A-profile/);
  pass(19,'account change');
  const old=delay('personal');
  await page.reload();await old.started;
  await pick('east');old.release();await page.waitForLoadState('networkidle');await ready('east');
  console.log('PASS delayed personal projection');
  await page.evaluate(()=>history.replaceState(null,'','?subjectId=shop'));
  await ready('shop');
  const nonce='11111111-1111-1111-1111-111111111111';
  const popupReady=page.waitForEvent('popup');
  await page.evaluate(({url,nonce})=>{
    window.addEventListener('message',e=>{
      if(e.origin===location.origin && e.data.type==='PHIOS_CX_MY_REALITY_READY')
        e.source.postMessage({type:'PHIOS_CX_REALITY_HANDOFF',nonce,viewModel:{overview:{summary:'private-B-transfer'}}},location.origin);
    });
    window.open(url+'&handoff=1#'+nonce);
  },{url,nonce});
  const popup=await popupReady;
  await popup.waitForFunction(()=>document.body?.textContent.includes('private-B-transfer'));
  await popup.selectOption(select,'east');await ready('east',popup);await popup.close();
  console.log('PASS query-only navigation and same-origin personal handoff isolation');
  const hint=p=>p.evaluate(()=>window.dispatchEvent(new Event('phios:session-recheck')));
  const observe=async p=>p.evaluate(()=>{
    const form=document.querySelector('[data-cx-observe-form]');
    form.elements.whatHappened.value='private-B-note';form.requestSubmit();
  });
  const empty=async p=>{
    await p.waitForFunction(()=>document.querySelector('[data-subject-workspace] [role=status]')?.textContent
      && !document.body.textContent.includes('private-'));
    await noPrivate(p);
  };
  await pick('');
  await observe(page);
  assert.match(await marker(),/private-B-note/);
  login++;await hint(page);
  await page.waitForFunction(()=>!document.body.textContent.includes('private-B-note'));
  await personal();assert.doesNotMatch(await marker(),/private-B-note/);
  const peer=await context.newPage();await peer.goto(url);await personal(peer);
  await page.evaluate(()=>Object.defineProperty(document,'visibilityState',{configurable:true,value:'hidden'}));
  actor='A';
  await peer.evaluate(async()=>{
    const m=await import('/assets/customer-ui/js/account-session-signal.js');
    m.notifySessionCheck();
  });
  await personal();assert.doesNotMatch(await marker(),/private-B-/);
  await page.evaluate(()=>{delete document.visibilityState;});
  await hint(peer);await personal(peer);
  const total=checks;
  await page.evaluate(()=>{for(let i=0;i<12;i++)window.dispatchEvent(new Event('phios:session-recheck'));});
  await page.waitForLoadState('networkidle');
  await page.waitForFunction(()=>document.body.textContent.includes('private-A-report'));
  assert.ok(checks>total && checks-total<=2,'no broadcast feedback loop');
  await peer.close();
  console.log('PASS 07–09,15,28 same-account renewal, cross-tab account switch and deduplication');
  const stalePersonal=delay('personal');
  await page.reload();await stalePersonal.started;
  actor='B';await hint(page);await personal();stalePersonal.release();
  await page.waitForLoadState('networkidle');
  assert.doesNotMatch(await marker(),/private-A-/);
  sessionFault='authority';
  await page.evaluate(()=>document.dispatchEvent(new Event('phios:subject-access-changed')));
  await empty(page);sessionFault='';await hint(page);await personal();
  for(const fault of ['network','invalid','unverified']){
    sessionFault=fault;
    await hint(page);await empty(page);
    sessionFault='';
    await page.evaluate(()=>window.dispatchEvent(new Event('online')));
    await personal();
  }
  console.log('PASS 03,18–22,27 stale private response, offline, invalid session and recovery');
  actor='';await hint(page);await empty(page);
  await page.goto(url+'&externalContextRef=WORLD_PUBLIC_CONTEXT');
  await page.waitForFunction(()=>document.body.dataset.realityLoadState==='ready');
  await noPrivate();assert.match(page.url(),/WORLD_PUBLIC_CONTEXT/);
  actor='A';await hint(page);await personal();
  await pick('east');
  await page.evaluate(()=>window.dispatchEvent(new PageTransitionEvent('pagehide',{persisted:true})));
  actor='B';
  await page.evaluate(()=>window.dispatchEvent(new PageTransitionEvent('pageshow',{persisted:true})));
  await personal();assert.doesNotMatch(await marker(),/A-profile|private-A-/);
  const privateState=await page.evaluate(()=>JSON.stringify([history.state,localStorage,sessionStorage]));
  assert(!privateState.includes(ref()));
  console.log('PASS 01,02,05,06,14,16,17,23,24,27 anonymous, login and restored account isolation');
  assert.equal(passed.size,30);assert.deepEqual(errors,[]);
  console.log('PASS 30/30 local Chromium fixtures');
}finally{await browser.close();}
