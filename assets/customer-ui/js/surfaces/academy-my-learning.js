const host=document.querySelector('[data-academy-owned-learning]');
if(host){
 const status=host.querySelector('[data-academy-learning-status]'),items=host.querySelector('[data-academy-learning-items]');let epoch=0,current=null;
 const zh=()=>document.documentElement.lang.startsWith('zh'),t=(en,cn)=>zh()?cn:en;
 function render(){items.replaceChildren();const x=current;if(!x){status.textContent=t('Sign in to reopen purchased courses.','登录后可重新打开已购课程。');return;}if(x.error){status.textContent=t('We could not check your courses. Your purchases remain recorded; please try again.','暂时无法核实课程；购买记录仍保留，请稍后重试。');return;}status.textContent=x.courses.length?t('Your purchased courses','你的已购课程'):t('No purchased courses are available for this account. You can browse the Academy.','当前账户暂无可重开的已购课程，可先浏览学院。');for(const c of x.courses){const a=document.createElement('a');a.className='cx-button cx-button--secondary';a.href='/academy/?course='+encodeURIComponent(c.courseId)+'&locale='+(zh()?'zh-Hans':'en');a.textContent=c.title?.[zh()?'zh-Hans':'en']||t('Open purchased course','打开已购课程');items.append(a);}}
 async function load(){const generation=++epoch;try{const r=await fetch('/api/academy-learning',{cache:'no-store',credentials:'same-origin'}),data=await r.json();if(generation!==epoch)return;current=r.status===401?null:r.ok&&data.ok===true&&Array.isArray(data.courses)?data:{error:true};render();}catch{if(generation!==epoch)return;current={error:true};render();}}
 function clear(){epoch++;current=null;render();}
 window.addEventListener('phios:account-logout',clear);window.addEventListener('pagehide',clear);window.addEventListener('pageshow',e=>{if(e.persisted)load();});window.addEventListener('phios:localechange',render);load();
}
