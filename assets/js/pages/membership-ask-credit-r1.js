import {presentMembershipAnswer} from './membership-answer-presenter.js';
const copy={en:{title:'Ask with PHI OS sources',intro:'Monthly membership shares its allowance across included services. Saved answers remain available. New quota refill purchases are not open.',boundary:'New reports, private book downloads and professional services are separate. Your included report questions remain available through the report.',question:'What would you like to understand?',book:'Sources',all:'Search across available books',confirm:'I agree to a maximum of 5 Credits for this task. Only a delivered answer is charged at its actual cost.',preview:'Check sources and budget',execute:'Ask',replay:'Try the isolated preview',loading:'Checking your membership and relevant sources…',running:'Your answer is being prepared. Keep this task ID to reopen it.',closed:'Answer generation is not open yet. You can still use free search.',login:'Sign in to use membership Ask.',member:'An active membership is required. Your saved balance and answers are retained.',balance:'Your current membership allowance is insufficient for this task. Saved answers remain available; new quota purchases are not open.',fault:'The service is temporarily unavailable. Please retry.',insufficient:'The available sources do not support a substantive answer to this question.',ready:'Relevant sources found. Maximum allowance: 5 Credits; unused reservation is released.',complete:'Answer saved',partial:'Partial answer saved',failed:'This task could not be delivered. Check its saved status before trying again.',pending:'This task is still being processed. Reopen the same task; do not submit again.',saved:'Saved task ID',reopen:'Reopen saved answer',free:'Free search',allowance:'Available allowance',choose:'First check sources and confirm the budget.',retry:'Retry'},'zh-Hans':{title:'依据 PHI OS 来源提问',intro:'月度会员在所含服务之间共享使用额度，历史答案保留，暂不提供额外额度购买。',boundary:'新报告、私有书籍下载及人工服务另行购买。报告原附带问题继续从报告入口使用。',question:'你想理解什么？',book:'来源范围',all:'检索当前可用书册',confirm:'我同意本任务最高预留 5 Credits。仅对已交付答案按实际费用结算。',preview:'核对来源与预算',execute:'提问',replay:'体验隔离预览',loading:'正在核对会员状态与相关来源…',running:'正在准备答案，请保留任务编号以便重开。',closed:'答案生成尚未开放，仍可使用免费搜索。',login:'请登录后使用会员 Ask。',member:'需要有效会员。已有余额与答案仍然保留。',balance:'当前会员额度不足以执行本任务。历史答案仍可查看，暂不提供额外额度购买。',fault:'服务暂时不可用，请重试。',insufficient:'当前可用来源不足以形成实质性回答。',ready:'已找到相关来源。本任务最高预留 5 Credits，未使用部分会释放。',complete:'答案已保存',partial:'部分回答已保存',failed:'本次未能交付，请先核对已保存的任务状态再操作。',pending:'任务仍在处理中，请重开同一任务，不要重复提交。',saved:'已保存任务编号',reopen:'重新打开答案',free:'免费搜索',allowance:'可用额度',choose:'请先核对来源并确认预算。',retry:'重试'}};
export function mountMembershipAsk(root,{locale='zh-Hans',fetcher=fetch}={}){
 const t=copy[locale]||copy.en,en=locale==='en';root.replaceChildren();root.style.cssText='max-width:760px;margin-inline:auto;overflow-wrap:anywhere;padding:16px;box-sizing:border-box;display:grid;gap:12px';
 const el=(tag,text)=>{const n=document.createElement(tag);if(text)n.textContent=text;return n;};root.append(el('h2',t.title),el('p',t.intro),el('p',t.boundary));
 const priceLabel=el('p',en?'Current membership price…':'正在读取会员价格…');root.prepend(priceLabel);root.__membershipPriceDispose?.();if(typeof window!=='undefined')import('../../customer-ui/js/commerce-price-label.js').then(({installCatalogPriceLabel})=>{if(priceLabel.isConnected)root.__membershipPriceDispose=installCatalogPriceLabel(priceLabel,'COM-SUBSCRIPTION-MONTHLY',{format:p=>new Intl.NumberFormat(en?'en':'zh-CN',{style:'currency',currency:p.currency}).format(p.amountMinor/100)+(en?' / month':'／月'),unavailable:en?'Current membership price unavailable':'暂时无法读取会员价格'});});
 const free=el('a',t.free);free.href='/ask/';root.append(free);const allowance=el('p');root.append(allowance);
 const params=new URLSearchParams(globalThis.location?.search);
 const articleSlug=params.get('articleSlug'),articleMode=params.get('articleMode');
 if(/^[a-zA-Z0-9_-]{1,120}$/.test(articleSlug||'')&&['KNOWLEDGE','INSTITUTION'].includes(articleMode)){
  const button=el('button',en?'Check selected article':'核对所选文章');
  button.type='button';
  const status=el('p',en?'Article source preview · no credits used':'文章来源预览 · 不使用额度');
  status.role='status';
  const link=el('a');
  const form=el('form'), label=el('label',t.question), question=el('textarea');
  question.required=true;question.maxLength=2000;question.rows=4;
  label.append(question);
  const consent=el('label'),confirm=el('input');confirm.type='checkbox';confirm.required=true;
  consent.append(confirm,document.createTextNode(t.confirm));
  const submit=el('button',t.execute);submit.type='submit';
  form.append(label,consent,submit);form.hidden=true;
  const answerRoot=el('div'),taskLabel=el('label',t.saved),taskInput=el('input'),reopen=el('button',t.reopen);
  taskLabel.append(taskInput);reopen.type='button';
  root.append(button,status,link,form,taskLabel,reopen,answerRoot);
  let sourceVersion=null,identity=null;
  const display=(result,taskId)=>{
   answerRoot.replaceChildren();
   if(result.answer?.answer){
    presentMembershipAnswer(answerRoot,result.answer,{locale,taskId});
    status.textContent=result.answer.answerCompleteness==='PARTIAL'?t.partial:t.complete;
   }else status.textContent=['RUNNING','RESERVED'].includes(result.state||result.executionState)?t.pending:t.failed;
  };
  button.addEventListener('click',async()=>{
   button.disabled=true;
   form.hidden=true;sourceVersion=null;
   link.removeAttribute('href');link.textContent='';
   status.textContent=t.loading;
   try{
    const response=await fetcher('/api/membership-ask',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action:'PREVIEW',mode:articleMode,articleSlug,locale})});
    if(response.status===401){status.textContent=t.login;return;}
    if(response.status===409){status.textContent=t.member;return;}
    if(!response.ok){status.textContent=t.fault;return;}
    const {pack,articleExecutionAvailable}=await response.json();
    if(!pack?.href?.startsWith('/articles/')||!pack.sourceVersion){status.textContent=t.fault;return;}
    link.href=pack.href;link.textContent=pack.title;
    sourceVersion=pack.sourceVersion;form.hidden=articleExecutionAvailable!==true;
    status.textContent=(en?'Source version: ':'来源版本：')+sourceVersion+(form.hidden?' · '+t.closed:'');
   }catch{status.textContent=t.fault;}finally{button.disabled=false;}
  });
  form.addEventListener('submit',async event=>{
   event.preventDefault();if(form.hidden||!sourceVersion||!confirm.checked)return;
   const value=question.value.trim();if(!value)return;
   const key=JSON.stringify([value,sourceVersion]);
   if(identity?.key!==key)identity={key,taskId:'article-ask-'+crypto.randomUUID()};
   const taskId=identity.taskId;taskInput.value=taskId;submit.disabled=true;button.disabled=true;
   status.textContent=t.running;answerRoot.replaceChildren();
   try{
    const response=await fetcher('/api/membership-ask',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action:'EXECUTE',mode:articleMode,articleSlug,locale,question:value,taskId,expectedSourceVersion:sourceVersion,confirmed:true})});
    const result=await response.json();
    if(!response.ok){
     if(result.code==='ARTICLE_CONTEXT_VERSION_CHANGED'){form.hidden=true;status.textContent=en?'The source changed. Check the article again.':'来源版本已变更，请重新核对文章。';}
     else if(result.code==='ARTICLE_SOURCE_INSUFFICIENT')status.textContent=t.insufficient;
     else if(result.code==='ARTICLE_EXECUTION_CLOSED'){form.hidden=true;status.textContent=t.closed;}
     else status.textContent=t.fault;
     return;
    }
    display(result,taskId);
   }catch{status.textContent=t.fault;}finally{submit.disabled=false;button.disabled=false;}
  });
  reopen.addEventListener('click',async()=>{
   const taskId=taskInput.value.trim();if(!taskId)return;
   try{
    const response=await fetcher('/api/membership-ask?taskId='+encodeURIComponent(taskId));
    const result=await response.json();if(!response.ok){status.textContent=t.fault;return;}
    display(result.task,taskId);
   }catch{status.textContent=t.fault;}
  });
  return {button,status,link,question,confirm,submit,taskInput,reopen};
 }
 const form=el('form');form.style.cssText='display:grid;gap:16px;width:100%';
 const label=el('label',t.question),question=el('textarea');question.required=true;question.maxLength=2000;question.rows=4;question.style.cssText='display:block;width:100%;box-sizing:border-box;padding:12px';label.append(question);form.append(label);
 const bookLabel=el('label',t.book),book=el('select');for(const [value,name]of [['',t.all],...Array.from({length:7},(_,i)=>['BOOK-'+(i+1),en?'Book '+(i+1):'第'+(i+1)+'册'])]){const o=el('option',name);o.value=value;book.append(o);}book.style.cssText='display:block;width:100%;padding:12px';bookLabel.append(book);form.append(bookLabel);
 const confirmLabel=el('label'),confirm=el('input');confirm.type='checkbox';confirmLabel.append(confirm,document.createTextNode(t.confirm));form.append(confirmLabel);
 const button=el('button',t.preview);button.type='submit';form.append(button);root.append(form);
 const status=el('p',t.closed);status.role='status';status.setAttribute('aria-live','polite');const result=el('div'),execute=el('button',t.execute);execute.type='button';execute.disabled=true;root.append(status,result,execute);
 const reopenLabel=el('label',t.saved),taskInput=el('input');taskInput.style.cssText='display:block;width:100%;box-sizing:border-box';reopenLabel.append(taskInput);const reopen=el('button',t.reopen),answerRoot=el('div');answerRoot.style.cssText='display:grid;gap:12px';reopen.type='button';root.append(reopenLabel,reopen,answerRoot);
 let scope='CLOSED',lastPreview=null,identity=null;
 const errorText=code=>/AUTH|SIGN_IN|LOGIN|ACCOUNT_IDENTITY/.test(code||'')?t.login:/ACTIVE_SUBSCRIPTION|MEMBERSHIP_REQUIRED/.test(code||'')?t.member:/BALANCE|CREDIT.*INSUFFICIENT|QUOTA_REFILL/.test(code||'')?t.balance:/NOT_ACTIVATED|EXECUTION_CLOSED|NOT_AUTHORIZED/.test(code||'')?t.closed:t.fault;
 const display=body=>{const task=body.task||body,answer=task.answer;taskInput.value=task.taskId||taskInput.value;if(answer?.answer){presentMembershipAnswer(answerRoot,answer,{locale,taskId:taskInput.value});status.textContent=answer.answerCompleteness==='PARTIAL'?t.partial:answer.answerCompleteness==='SOURCE_INSUFFICIENT'?t.insufficient:t.complete;}else status.textContent=['RUNNING','RESERVED'].includes(task.state||task.executionState)?t.pending:t.failed;};
 const refreshBalance=async()=>{try{const r=await fetcher('/api/membership-ask'),b=await r.json();if(!r.ok){status.textContent=errorText(b.code);return;}scope=b.executionScope||'CLOSED';execute.textContent=scope==='OFFLINE_REPLAY_ONLY'?t.replay:t.execute;allowance.textContent=(en?'Available this billing period: ':'本订阅周期可用：')+(typeof b.balance.executionAvailableCredits==='string'?b.balance.executionAvailableCredits:(en?'not verified':'尚未核实'))+' PHI Credits · '+(en?'Saved allowance: ':'保留额度：')+b.balance.credits+' PHI Credits';if(!b.balance.active)status.textContent=t.member;}catch{status.textContent=t.fault;}};refreshBalance();
 const invalidate=()=>{lastPreview=null;execute.disabled=true;identity=null;};question.addEventListener('input',invalidate);book.addEventListener('change',invalidate);
 form.addEventListener('submit',async event=>{event.preventDefault();result.replaceChildren();lastPreview=null;execute.disabled=true;button.disabled=true;status.textContent=t.loading;try{const r=await fetcher('/api/membership-ask',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action:'PREVIEW',mode:'KNOWLEDGE',question:question.value,bookCode:book.value,locale,depth:'ORDINARY'})}),b=await r.json();if(!r.ok){status.textContent=errorText(b.code);return;}lastPreview=b;const sources=b.pack.sources||[];status.textContent=sources.length?t.ready:t.insufficient;for(const source of sources){const p=el('p',(en?'Book / chapter: ':'书册／章节：')+(en?'Book ':'第')+(/BOOK-(\d)/.exec(source.sourceCode||'')?.[1]||'')+(en?'':'册')+' · '+source.chapterId);result.append(p);}execute.disabled=scope==='CLOSED';if(scope==='CLOSED')result.append(el('p',t.closed));}catch{status.textContent=t.fault;}finally{button.disabled=false;}});
 execute.addEventListener('click',async()=>{if(!lastPreview||!confirm.checked){status.textContent=t.choose;return;}const key=JSON.stringify([question.value,locale,book.value]);if(identity?.key!==key)identity={key,taskId:(lastPreview.pack.sources.length?'ask-':'ZERO-ask-')+crypto.randomUUID()};taskInput.value=identity.taskId;execute.disabled=true;status.textContent=t.running;try{const r=await fetcher('/api/membership-ask',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action:'EXECUTE',mode:'KNOWLEDGE',depth:'ORDINARY',question:question.value,bookCode:book.value,locale,taskId:identity.taskId,confirmed:true})}),b=await r.json();if(!r.ok){status.textContent=errorText(b.code);return;}display(b);await refreshBalance();}catch{status.textContent=t.fault;}finally{execute.disabled=scope==='CLOSED';}});
 reopen.addEventListener('click',async()=>{status.textContent=t.loading;try{const r=await fetcher('/api/membership-ask?taskId='+encodeURIComponent(taskInput.value)),b=await r.json();if(!r.ok){status.textContent=errorText(b.code);return;}display(b);}catch{status.textContent=t.fault;}});
 return {question,book,confirm,button,status,taskInput,reopen,answerRoot,execute};
}
for(const root of document.querySelectorAll('[data-membership-credit-preview]'))mountMembershipAsk(root,{locale:document.documentElement.lang==='zh-Hans'?'zh-Hans':'en'});
