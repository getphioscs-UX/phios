import {resolveCustomerAssetFromRegistry} from '../assets.js';
/* Academy presentation only. Existing public NAV video owner is authoritative.
 * No Stripe checkout, new entitlement, private video URL or fake release state. */
const root=document.querySelector('[data-phios-video-catalog]');
const manifestUrl='/content/academy/academy-learning-runtime/registries/video-catalog-presentation-v1.json';
const isZh=()=>document.documentElement.lang.startsWith('zh');
const t=(en,zh)=>isZh()?zh:en;
const txt=(el,value)=>{el.textContent=String(value??'');return el;};
const el=(tag,cls,value)=>{const e=document.createElement(tag);if(cls)e.className=cls;if(value!==undefined)txt(e,value);return e;};
const featured=['AC-AST-BASIC','AC-FIN-01','AC-BOOK-00','AC-FND-03'];
const state={access:'ALL',series:'ALL',query:'',page:1,detail:null};
let manifest=null,nativeItems=new Map(),coverOverride=null,preview=false,coverAssets=null;
function getTitle(r){return isZh()?r.titleZh:r.titleEn;}
function getCover(r){const locale=isZh()?'zh-Hans':'en';if(coverOverride?.[r.id]?.[locale])return coverOverride[r.id][locale];try{const asset=resolveCustomerAssetFromRegistry(coverAssets,r.id+'-COVER-'+locale);const u=new URL(asset.publicUrl,location.origin);if(u.origin===location.origin&&u.pathname.startsWith('/assets/academy/video-covers/')||u.origin==='https://pub-1967bc5812ee4164b19a806fb1427021.r2.dev'&&u.pathname.startsWith('/images/academy/video-covers/'))return asset.publicUrl;}catch{}return r.cover[locale];}
function setCover(img,r){img.src=getCover(r);img.addEventListener('error',()=>{const local=r.cover[isZh()?'zh-Hans':'en'];if(img.getAttribute('src')!==local)img.src=local;},{once:true});}
function courseUrl(id){const u=new URL('/academy/',location.origin);u.searchParams.set('course',id);u.searchParams.set('locale',isZh()?'zh-Hans':'en');return u.pathname+u.search;}
function syncCourseUrl(id){if(preview)return;const u=new URL(location.href);if(id)u.searchParams.set('course',id);else u.searchParams.delete('course');u.searchParams.set('locale',isZh()?'zh-Hans':'en');history.pushState({},'',u.pathname+u.search+u.hash);}
function nativeVideo(r){
 const v=nativeItems.get(r.videoIdentity);
 if(r.sourceKind!=='EXISTING_NAV_TOPIC'||r.access!=='FREE'||!r.videoIdentity||v?.status!=='AVAILABLE'||v.videoIdentity!==r.videoIdentity||v.moduleId!==r.sourceRef)return null;
 const m=String(v.youtubeVideoId||'');
 if(!/^[A-Za-z0-9_-]{11}$/.test(m)||v.embedUrl!=='https://www.youtube-nocookie.com/embed/'+m||v.youtubeUrl!=='https://www.youtube.com/watch?v='+m)return null;
 return v;
}
function price(r){return r.access==='FREE'?t('Free','免费'):`${t('Proposed','建议价')} RM${(r.proposedAmountMinor/100).toFixed(0)}`;}
function status(r){return nativeVideo(r)?t('Watch now','可观看'):t('Video in preparation','影片筹备中');}
function safeRoute(route){if(typeof route!=='string'||!/^\/(?:academy|books|subjects|perspectives|professional|reality)(?:\/|\?)/.test(route)||route.startsWith('//'))return null;return preview?'https://getphios.com'+route:route;}
function button(label,on,cls=''){const b=el('button',cls,label);b.type='button';b.addEventListener('click',on);return b;}
function openDetail(r){state.detail=r.id;syncCourseUrl(r.id);renderDetail(r);root.querySelector('[data-video-detail]').scrollIntoView({block:'nearest',behavior:'smooth'});}
function renderDetail(r){
 const host=root.querySelector('[data-video-detail]');host.replaceChildren();host.hidden=false;
 const close=button(t('Close','关闭'),()=>{state.detail=null;syncCourseUrl(null);host.hidden=true;host.replaceChildren();root.querySelector('[data-course-id="'+r.id+'"] .av-action')?.focus();},'av-close');host.append(close);
 const h=el('h2','av-detail-title',getTitle(r));h.tabIndex=-1;host.append(h,el('p','av-meta',price(r)+' · '+status(r)),el('h3','av-goal-title',t('What you will learn','学习目标')),el('p','av-description',isZh()?r.summaryZh:r.summaryEn));
 if(r.access==='PAID')host.append(el('p','av-notice',t('This is a planned one-time course price. Full video and payment are not available yet. Membership and report purchases are separate.','这是建议的单课一次购买价格。完整影片及付款尚未开放；会员、个人报告与课程分别计算。')));
 const v=nativeVideo(r);
 if(v){
   const media=el('div','av-player');
   const play=button(t('Play public video','播放免费视频'),()=>{const f=el('iframe');f.title=getTitle(r);f.src=v.embedUrl;f.loading='lazy';f.allow='fullscreen; picture-in-picture';f.allowFullscreen=true;f.referrerPolicy='strict-origin-when-cross-origin';media.replaceChildren(f);},'av-primary');media.append(play);host.append(media);
   const a=el('a','av-link',t('Watch the same video on YouTube','在 YouTube 观看同一视频'));a.href=v.youtubeUrl;a.target='_blank';a.rel='noopener noreferrer';host.append(a);
 }else{
   const cover=el('img','av-detail-cover');setCover(cover,r);cover.alt=getTitle(r);cover.width=1280;cover.height=720;host.append(cover);
   host.append(el('p','av-notice',t('The cover and learning goal are ready. The video is still being prepared.','可以浏览封面与学习目标；影片仍在筹备。')));
 }
 const route=safeRoute(r.route);if(route){const a=el('a','av-link',t('Explore related material','查看相关资料与工具'));a.href=route;host.append(a);}
 h.focus({preventScroll:true});
}
function filtered(){
 const q=state.query.trim().toLowerCase();
 return manifest.items.filter(r=>(state.access==='ALL'||state.access===r.access)&&(state.series==='ALL'||r.series===state.series)&&(!q||[r.titleZh,r.titleEn,r.summaryZh,r.summaryEn,r.sourceTitle?.en,r.sourceTitle?.['zh-Hans'],r.seriesZh,r.seriesEn].join(' ').toLowerCase().includes(q))).sort((a,b)=>{
   const fa=featured.indexOf(a.id),fb=featured.indexOf(b.id);if(fa>=0||fb>=0)return (fa<0?100:fa)-(fb<0?100:fb);return (nativeVideo(b)?1:0)-(nativeVideo(a)?1:0)||a.priority-b.priority;
 });
}
function render(){
 if(!root||!manifest)return;
 const header=el('div','av-heading');header.append(el('p','av-kicker','PHI OS ACADEMY'),el('h1','',t('Learn at your own pace','按自己的步调学习')),el('p','av-lead',t('Explore useful ideas for free and practise specific skills with individual video courses.','免费认识有用的知识，按需要选择单片实操课程，把学习运用到生活。')));
 const note=el('p','av-note',t('Browse all courses and learning goals. Videos marked in preparation are not yet available; workshop prices await confirmation.','可浏览全部课程与学习目标。标示筹备中的影片尚未开放，实操课程价格待确认。'));
 header.append(note);root.replaceChildren(header);
 const toolbar=el('div','av-toolbar');
 const access=el('div','av-filters');
 for(const [key,en,zh] of [['ALL','All','全部'],['FREE','Free learning','免费学习'],['PAID','Practical courses','实操课程']]){const b=button(t(en,zh),()=>{state.access=key;state.page=1;state.detail=null;render();},'av-pill');b.setAttribute('aria-pressed',String(state.access===key));access.append(b);}
 const field=el('label','av-search');field.append(el('span','av-sr',t('Search courses','搜索课程')));const search=el('input');search.type='search';search.placeholder=t('Search courses…','搜索课程…');search.value=state.query;search.addEventListener('input',()=>{state.query=search.value;state.page=1;state.detail=null;renderResults();});field.append(search);toolbar.append(access,field);root.append(toolbar);
 const groups=el('div','av-filters av-series');const choices=[{id:'ALL',titleEn:'All topics',titleZh:'全部主题'},...manifest.series];for(const g of choices){const b=button(isZh()?g.titleZh:g.titleEn,()=>{state.series=g.id;state.page=1;state.detail=null;render();},'av-pill');b.setAttribute('aria-pressed',String(state.series===g.id));groups.append(b);}root.append(groups);
 const detail=el('section','av-detail');detail.dataset.videoDetail='';detail.hidden=true;detail.setAttribute('aria-live','polite');root.append(detail);
 const results=el('div','av-results');results.dataset.videoResults='';root.append(results);renderResults();if(state.detail){const r=manifest.items.find(x=>x.id===state.detail);if(r)renderDetail(r);}
}
function renderResults(){
 const host=root.querySelector('[data-video-results]'),detail=root.querySelector('[data-video-detail]');if(!host)return;host.replaceChildren();if(!state.detail&&detail){detail.hidden=true;detail.replaceChildren();if(!preview){const u=new URL(location.href);if(u.searchParams.has('course')){u.searchParams.delete('course');history.replaceState({},'',u.pathname+u.search+u.hash);}}}
 const list=filtered(),pageSize=12,pageCount=Math.max(1,Math.ceil(list.length/pageSize));state.page=Math.min(state.page,pageCount);
 const count=el('p','av-count',`${list.length} ${t('courses',' 个课程')} · ${list.filter(x=>x.access==='FREE').length} ${t('free','免费')} · ${list.filter(x=>x.access==='PAID').length} ${t('paid','付费')}`);count.setAttribute('role','status');host.append(count);
 const grid=el('div','av-grid');
 for(const r of list.slice((state.page-1)*pageSize,state.page*pageSize)){
   const article=el('article','av-card');article.dataset.courseId=r.id;
   const cover=el('img','av-cover');setCover(cover,r);cover.alt=getTitle(r);cover.loading='lazy';cover.decoding='async';cover.width=1280;cover.height=720;
   const body=el('div','av-card-body');body.append(el('p','av-category',isZh()?r.seriesZh:r.seriesEn),el('h2','av-title',getTitle(r)),el('p','av-card-meta',price(r)+' · '+status(r)),el('p','av-summary',isZh()?r.summaryZh:r.summaryEn));
   const action=el('a','av-action',nativeVideo(r)?t('Watch lesson','观看课程'):t('View learning goal','查看学习目标'));action.href=courseUrl(r.id);action.addEventListener('click',event=>{if(event.metaKey||event.ctrlKey||event.shiftKey||event.altKey)return;event.preventDefault();openDetail(r);});body.append(action);article.append(cover,body);grid.append(article);
 }
 if(!list.length)host.append(el('p','av-empty',t('No matching courses. Try another search.','没有符合条件的课程，可以换一个关键词。')));else host.append(grid);
 if(pageCount>1){const nav=el('nav','av-pages');nav.setAttribute('aria-label',t('Course pages','课程分页'));const prev=button(t('Previous','上一页'),()=>{state.page--;renderResults();root.querySelector('.av-count')?.scrollIntoView({block:'nearest'});});prev.disabled=state.page===1;const next=button(t('Next','下一页'),()=>{state.page++;renderResults();root.querySelector('.av-count')?.scrollIntoView({block:'nearest'});});next.disabled=state.page===pageCount;nav.append(prev,el('span','',`${state.page} / ${pageCount}`),next);host.append(nav);}
}
async function boot(){if(!root)return;try{
 // Inline data is exclusively for the standalone offline review. The repo page has no inline data.
 const inline=document.getElementById('phios-academy-review-data');
 if(inline){const p=JSON.parse(inline.textContent);manifest=p.manifest;coverOverride=p.covers||null;preview=true;}
 else{const r=await fetch(manifestUrl,{cache:'no-store',credentials:'same-origin'});if(!r.ok)throw Error('catalog');manifest=await r.json();}
 if(manifest.schemaVersion!=='PHIOS_ACADEMY_VIDEO_CATALOG_PRESENTATION_R1'||!Array.isArray(manifest.items)||manifest.items.length!==new Set(manifest.items.map(x=>x.id)).size)throw Error('catalog');
 if(!preview){try{const a=await fetch('/content/academy/academy-learning-runtime/registries/video-cover-assets-v1.json',{cache:'no-store'});if(a.ok)coverAssets=await a.json();}catch{}const selected=new URL(location.href).searchParams.get('course');if(manifest.items.some(x=>x.id===selected))state.detail=selected;}
 render();
 if(!preview){try{const res=await fetch('/api/academy-navigation',{cache:'no-store',credentials:'same-origin'});if(res.ok){const nav=await res.json();if(nav.ok===true&&Array.isArray(nav.items))nativeItems=new Map(nav.items.map(v=>[v.videoIdentity,v]));render();}}catch{/* Preserve honest awaiting-upload status when public media cannot be verified. */}}
 window.addEventListener('popstate',()=>{const selected=new URL(location.href).searchParams.get('course');state.detail=manifest.items.some(x=>x.id===selected)?selected:null;render();});
 new MutationObserver(()=>{if(!preview&&state.detail){const u=new URL(location.href);u.searchParams.set('locale',isZh()?'zh-Hans':'en');history.replaceState({},'',u.pathname+u.search+u.hash);}render();}).observe(document.documentElement,{attributes:true,attributeFilter:['lang']});
 }catch{root.replaceChildren(el('p','av-notice',t('The course catalogue could not load. Please reload the page.','课程目录暂时无法加载，请刷新页面。')));}}
boot();
