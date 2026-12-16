import {commerceCatalogUrl} from '../sales-currency.js';
import {resolveCustomerAssetFromRegistry} from '../assets.js';
/* Academy presentation only. Existing public NAV video owner is authoritative.
 * No Stripe checkout, new entitlement, private video URL or fake release state. */
const root=document.querySelector('[data-phios-video-catalog]');
const manifestUrl='/content/academy/academy-learning-runtime/registries/video-catalog-presentation-v1.json';
const isZh=()=>document.documentElement.lang.startsWith('zh');
const t=(en,zh)=>isZh()?zh:en;
const txt=(el,value)=>{el.textContent=String(value??'');return el;};
const el=(tag,cls,value)=>{const e=document.createElement(tag);if(cls)e.className=cls;if(value!==undefined)txt(e,value);return e;};
const featured=['AC-FND-03','AC-NAV-01','AC-BOOK-00','AC-FIN-01','AC-AST-BASIC','AC-PERS-01','AC-MET-AST'];
const state={access:'ALL',series:'ALL',query:'',page:1,detail:null,catalogScroll:0};
const academyHero=document.querySelector('[data-approved-visual="PHIOS-HERO-ACADEMY-v1.webp"]')?.cloneNode(true);
let salesProducts=[];
let manifest=null,nativeItems=new Map(),coverOverride=null,preview=false,coverAssets=null;
function getTitle(r){return isZh()?r.titleZh:r.titleEn;}
function getCover(r){
 const locale=isZh()?'zh-Hans':'en';if(coverOverride?.[r.id]?.[locale])return coverOverride[r.id][locale];
 try{const asset=resolveCustomerAssetFromRegistry(coverAssets,r.id+'-COVER-'+locale);
  if(asset.courseId!==r.id||asset.locale!==locale)throw Error('cover identity');
  const key=asset.expectedR2ObjectKey;
  if(coverAssets.r2PublicBase==='https://pub-1967bc5812ee4164b19a806fb1427021.r2.dev'&&/^images\/academy\/video-covers\/[a-z0-9-]+-(?:en|zh)\.webp$/.test(key))return coverAssets.r2PublicBase+'/'+key;
  const u=new URL(asset.publicUrl,location.origin);if(u.origin===location.origin&&u.pathname.startsWith('/assets/academy/video-covers/'))return asset.publicUrl;
 }catch{}return r.cover[locale];
}
function setCover(img,r){const locale=isZh()?'zh-Hans':'en',local=r.cover[locale],formal=r.access==='PAID';img.src=getCover(r);img.dataset.courseCover=r.id;img.dataset.coverSource=formal?'formal-r2':img.getAttribute('src')===local?'local':'r2';img.addEventListener('error',()=>{if(formal){img.hidden=true;const note=el('p','av-media-status',t('Course cover is temporarily unavailable. Please reload.','课程封面暂时无法读取，请刷新页面。'));note.setAttribute('role','status');img.after(note);}else if(img.getAttribute('src')!==local){img.dataset.coverSource='local-fallback';img.src=local;}},{once:true});}
function courseUrl(id){const u=new URL('/academy/',location.origin);u.searchParams.set('course',id);u.searchParams.set('locale',isZh()?'zh-Hans':'en');return u.pathname+u.search;}
function syncCourseUrl(id){if(preview)return;const u=new URL(location.href);if(id)u.searchParams.set('course',id);else u.searchParams.delete('course');u.searchParams.set('locale',isZh()?'zh-Hans':'en');history.pushState({},'',u.pathname+u.search+u.hash);}
function nativeVideo(r){
 const v=nativeItems.get(r.videoIdentity);
 if(r.sourceKind!=='EXISTING_NAV_TOPIC'||r.access!=='FREE'||!r.videoIdentity||v?.status!=='AVAILABLE'||v.videoIdentity!==r.videoIdentity||v.moduleId!==r.sourceRef)return null;
 const m=String(v.youtubeVideoId||'');
 if(!/^[A-Za-z0-9_-]{11}$/.test(m)||v.embedUrl!=='https://www.youtube-nocookie.com/embed/'+m||v.youtubeUrl!=='https://www.youtube.com/watch?v='+m)return null;
 return v;
}
function price(r){if(r.access==='FREE')return t('Free','免费');const p=salesProducts.find(p=>p.category==='ACADEMY'&&p.courseId===r.id);return p&&Number.isSafeInteger(p.amountMinor)?new Intl.NumberFormat(isZh()?'zh-MY':'en-MY',{style:'currency',currency:p.currency}).format(p.amountMinor/100):t('Price unavailable','价格暂未公布');}
function status(r){return nativeVideo(r)?t('Watch now','可观看'):r.access==='PAID'?t('Coming soon','即将上线'):t('Video in preparation','影片筹备中');}
function safeRoute(route){if(typeof route!=='string'||!/^\/(?:academy|books|knowledge|account|subjects|perspectives|professional|reality)(?:\/|\?)/.test(route)||route.startsWith('//'))return null;return preview?'https://getphios.com'+route:route;}
function button(label,on,cls=''){const b=el('button',cls,label);b.type='button';b.addEventListener('click',on);return b;}
function openDetail(r){state.catalogScroll=scrollY;state.detail=r.id;syncCourseUrl(r.id);render();scrollTo(0,0);root.querySelector('h1')?.focus({preventScroll:true});}
function routeLink(label,route,cls='av-link'){const href=safeRoute(route);if(!href)return null;const a=el('a',cls,label);const u=new URL(href,location.origin);u.searchParams.set('locale',isZh()?'zh-Hans':'en');a.href=u.pathname+u.search+u.hash;return a;}
function backToCatalog(){state.detail=null;syncCourseUrl(null);render();scrollTo(0,state.catalogScroll);}
function renderDetail(r){
 const host=el('section','av-detail');host.dataset.videoDetail='';host.setAttribute('aria-live','polite');root.append(host);
 const crumb=el('nav','av-crumb');crumb.setAttribute('aria-label',t('Breadcrumb','当前位置'));const back=button('← '+t('Back to courses','返回课程目录'),backToCatalog,'av-back');crumb.append(back,el('span','',getTitle(r)));host.append(crumb);
 const card=el('article','av-detail-card'),media=el('div','av-detail-media'),cover=el('img','av-detail-cover');setCover(cover,r);cover.alt=getTitle(r);cover.width=1280;cover.height=720;media.append(cover);
 const v=nativeVideo(r);
 if(v){const player=el('div','av-player');const play=button(t('Play public video','播放免费视频'),()=>{const frame=el('iframe');frame.title=getTitle(r);frame.src=v.embedUrl;frame.loading='lazy';frame.allow='fullscreen; picture-in-picture';frame.allowFullscreen=true;frame.referrerPolicy='strict-origin-when-cross-origin';player.replaceChildren(frame);},'av-primary');player.append(play);media.append(player);const same=el('a','av-link',t('Watch the same video on YouTube','在 YouTube 观看同一视频'));same.href=v.youtubeUrl;same.target='_blank';same.rel='noopener noreferrer';media.append(same);}
 else{const note=el('div','av-media-status');note.append(el('strong','',status(r)),el('p','',t('The cover and learning goal are available. Video playback is not yet open.','可浏览封面和学习目标；影片暂未开放播放。')));media.append(note);}
 const text=el('div','av-detail-text'),h=el('h1','av-detail-title',getTitle(r));h.tabIndex=-1;text.append(el('p','av-kicker',isZh()?r.seriesZh:r.seriesEn),h);
 const facts=el('div','av-detail-facts');facts.append(el('span','av-fact',price(r)),el('span','av-fact',t('English & Chinese course information','中英文课程资料')));text.append(facts);
 const goals=el('section','av-goal-box');goals.append(el('h2','',t('What you will learn','学习目标')),el('p','',isZh()?r.summaryZh:r.summaryEn));text.append(goals);
 if(r.access==='PAID'){const access=el('section','av-goal-box');access.append(el('h2','',t('Course access','课程权益')),el('p','',t('One-time course price. Video and checkout are not yet open. Course purchase is separate from reports, membership and books.','一次性单课销售价。影片及购买尚未开放。课程与报告、会员、书籍权益分别计算。')));text.append(access);}
 const actions=el('div','av-detail-actions');if(r.access==='PAID'){const learning=routeLink(t('My learning','我的学习'),'/account/#my-learning','av-secondary');if(learning)actions.append(learning);}const related=routeLink(t('Explore related material','查看相关资料与工具'),r.route,'av-primary');if(related)actions.append(related);
 const copyStatus=el('p','av-copy-status');copyStatus.setAttribute('role','status');const copy=button(t('Copy course link','复制课程链接'),async()=>{const u=new URL(courseUrl(r.id),'https://getphios.com');try{await navigator.clipboard.writeText(u.href);copyStatus.textContent=t('Course link copied.','已复制课程链接。');}catch{copyStatus.replaceChildren();const input=el('input');input.readOnly=true;input.value=u.href;input.setAttribute('aria-label',t('Course URL','课程网址'));copyStatus.append(input);input.select();}},'av-secondary');actions.append(copy);const ask=routeLink(t('Open Ask','打开 Ask'),'/knowledge/ask/','av-secondary');if(ask)actions.append(ask);text.append(actions,copyStatus);card.append(media,text);host.append(card);
 const rows=manifest.items.filter(x=>x.id!==r.id&&(x.route===r.route||x.series===r.series)).slice(0,4);if(rows.length){const relatedHost=el('section','av-related');relatedHost.append(el('h2','',t('You may also like','相关课程')));const grid=el('div','av-grid');rows.forEach(x=>grid.append(renderCourseCard(x)));relatedHost.append(grid);host.append(relatedHost);}
 document.title=getTitle(r)+' · PHI OS Academy';void showOwnedLearning();
}
function renderCourseCard(r){
 const article=el('article','av-card');article.dataset.courseId=r.id;const wrap=el('div','av-cover-wrap'),cover=el('img','av-cover');setCover(cover,r);cover.alt=getTitle(r);cover.loading='lazy';cover.decoding='async';cover.width=1280;cover.height=720;wrap.append(cover,el('span','av-access-tag',r.access==='FREE'?t('Free','免费'):t('Practical Lesson','实操课')));
 const body=el('div','av-card-body');body.append(el('p','av-category',isZh()?r.seriesZh:r.seriesEn),el('h3','av-title',getTitle(r)),el('p','av-summary',isZh()?r.summaryZh:r.summaryEn));if(r.access==='PAID')body.append(el('p','av-price',t('One-time price','一次性价格')+' · '+price(r)));
 const foot=el('div','av-card-footer'),action=el('a','av-action',nativeVideo(r)?t('Watch lesson','观看课程'):t('View course','查看课程'));action.href=courseUrl(r.id);action.addEventListener('click',event=>{if(event.metaKey||event.ctrlKey||event.shiftKey||event.altKey)return;event.preventDefault();openDetail(r);});foot.append(el('span','av-card-meta',status(r)),action);body.append(foot);article.append(wrap,body);return article;
}
function filtered(){
 const q=state.query.trim().toLowerCase();
 return manifest.items.filter(r=>(state.access==='ALL'||state.access===r.access)&&(state.series==='ALL'||r.series===state.series)&&(!q||[r.titleZh,r.titleEn,r.summaryZh,r.summaryEn,r.sourceTitle?.en,r.sourceTitle?.['zh-Hans'],r.seriesZh,r.seriesEn].join(' ').toLowerCase().includes(q))).sort((a,b)=>{
   if(state.series!=='ALL'||state.query.trim())return manifest.items.indexOf(a)-manifest.items.indexOf(b);
   const fa=featured.indexOf(a.id),fb=featured.indexOf(b.id);if(fa>=0||fb>=0)return (fa<0?100:fa)-(fb<0?100:fb);return (nativeVideo(b)?1:0)-(nativeVideo(a)?1:0)||a.priority-b.priority;
 });
}
function render(){
 if(!root||!manifest)return;root.replaceChildren();if(state.detail){const r=manifest.items.find(x=>x.id===state.detail);if(r){renderDetail(r);return;}}
 document.title=t('Academy — PHI OS','学院 — PHI OS');const hero=el('section','av-hero'),figure=el('figure','av-hero-media');figure.dataset.vr2Role='HERO';if(academyHero)figure.append(academyHero.cloneNode(true));hero.append(figure);
 const content=el('div','av-hero-content');content.append(el('p','av-kicker','PHI OS · ACADEMY'),el('h1','',t('Learn at your own pace','按自己的步调学习')),el('p','av-lead',t('Understand the world, explore your own reality, and learn practical skills — one course at a time.','认识世界，探索自己的现实，并学习实际技能——从感兴趣的课程开始。')));
 const actions=el('div','av-hero-actions');for(const [key,en,zh]of [['FREE','Explore free learning','探索免费学习'],['PAID','Explore practical workshops','探索实操课程']])actions.append(button(t(en,zh),()=>{state.access=key;state.series=key==='PAID'?'workshops':'ALL';state.query='';state.page=1;render();root.querySelector('.av-toolbar')?.scrollIntoView({block:'start'});},key==='FREE'?'av-gold':'av-secondary'));content.append(actions);
 const metrics=el('div','av-metrics');metrics.append(el('span','',t('81 courses','81 门课程')),el('span','',t('72 free learning courses','72 门免费课')),el('span','',t('9 paid workshops','9 门付费实操课')));content.append(metrics);hero.append(content);root.append(hero);
 const catalog=el('div','av-catalog'),intro=el('div','av-heading');intro.append(el('h2','',t('Find your learning path.','找到适合自己的学习方向。')),el('p','',t('Choose a topic to see all its courses.','选择主题，浏览该分类的全部课程。')));catalog.append(intro);
 const groups=el('div','av-category-grid');for(const g of manifest.series){const n=manifest.items.filter(x=>x.series===g.id).length;const b=button('',()=>{state.series=state.series===g.id?'ALL':g.id;state.access='ALL';state.query='';state.page=1;render();root.querySelector('.av-toolbar')?.scrollIntoView({block:'start'});},'av-category-card');b.dataset.category=g.id;b.setAttribute('aria-pressed',String(state.series===g.id));b.append(el('strong','',isZh()?g.titleZh:g.titleEn),el('span','',n+' '+t('courses','门课程')+' →'));groups.append(b);}catalog.append(groups);
 const title=el('div','av-catalog-heading');title.append(el('h2','',state.series==='ALL'?t('All courses','全部课程'):(isZh()?manifest.series.find(x=>x.id===state.series)?.titleZh:manifest.series.find(x=>x.id===state.series)?.titleEn)),el('p','av-note',t('Browse course covers and learning goals. Videos marked in preparation are not yet available.','浏览课程封面与学习目标。标示筹备中的影片尚未开放。')));catalog.append(title);
 const toolbar=el('div','av-toolbar'),access=el('div','av-filters');for(const [key,en,zh]of [['ALL','All courses','全部课程'],['FREE','Free learning','免费学习'],['PAID','Practical Lessons','实操课程']]){const b=button(t(en,zh),()=>{state.access=key;if(key==='PAID')state.series='workshops';else if(key==='ALL'||state.series==='workshops')state.series='ALL';state.page=1;render();root.querySelector('.av-toolbar')?.scrollIntoView({block:'start'});},'av-pill');b.dataset.access=key;b.setAttribute('aria-pressed',String(state.access===key));access.append(b);}const field=el('label','av-search');field.append(el('span','av-sr',t('Search courses','搜索课程')));const search=el('input');search.type='search';search.placeholder=t('Search titles, topics or learning goals','搜索课程标题、主题或学习目标');search.value=state.query;search.addEventListener('input',()=>{state.query=search.value;state.page=1;renderResults();});field.append(search);toolbar.append(access,field);catalog.append(toolbar);
 const results=el('div','av-results');results.dataset.videoResults='';catalog.append(results);root.append(catalog);renderResults();
 const resources=el('section','av-resources');resources.append(el('h2','',t('Continue learning beyond the video.','在影片之外继续学习。')));const grid=el('div','av-resource-grid');for(const [url,en,zh,desc,cn]of [['/books/','Books & Reader','书籍与阅读器','Read the eight-volume overview and available free previews.','浏览八册书籍介绍及已开放的免费试读。'],['/reality/?view=navigation#reality-workspace','Reality Navigation','现实导航','Connect a learning goal to a real decision or situation.','将学习目标联系到真实决定与处境。'],['/knowledge/','Knowledge & articles','知识与文章','Continue with published knowledge and its connected sources.','继续探索已发布知识及其关联来源。']]){const a=routeLink('',url,'av-resource-card');if(a){a.append(el('h3','',t(en,zh)),el('p','',t(desc,cn)),el('strong','',t('Explore','探索')+' →'));grid.append(a);}}resources.append(grid);root.append(resources);
}
function renderResults(){
 const host=root.querySelector('[data-video-results]');if(!host)return;host.replaceChildren();const list=filtered(),pageSize=12,pageCount=Math.max(1,Math.ceil(list.length/pageSize));state.page=Math.min(state.page,pageCount);
 const row=el('div','av-result-line'),count=el('p','av-count',list.length+' '+t('courses','门课')+' · '+list.filter(x=>x.access==='FREE').length+' '+t('free','门免费')+' · '+list.filter(x=>x.access==='PAID').length+' '+t('paid','门付费'));count.setAttribute('role','status');row.append(count);if(state.query||state.access!=='ALL'||state.series!=='ALL')row.append(button(t('Clear filters','清除筛选'),()=>{Object.assign(state,{query:'',series:'ALL',access:'ALL',page:1});render();},'av-reset'));host.append(row);
 const grid=el('div','av-grid');for(const r of list.slice((state.page-1)*pageSize,state.page*pageSize))grid.append(renderCourseCard(r));if(!list.length)host.append(el('p','av-empty',t('No matching courses. Try another search.','没有符合条件的课程，可以换一个关键词。')));else host.append(grid);
 if(pageCount>1){const nav=el('nav','av-pages');nav.setAttribute('aria-label',t('Course pages','课程分页'));for(let n=0;n<=pageCount+1;n++){const page=n===0?state.page-1:n===pageCount+1?state.page+1:n;const b=button(n===0?t('Previous','上一页'):n===pageCount+1?t('Next','下一页'):String(n),()=>{state.page=page;renderResults();root.querySelector('.av-count')?.scrollIntoView({block:'nearest'});});b.disabled=page<1||page>pageCount;if(n===state.page)b.setAttribute('aria-current','page');nav.append(b);}host.append(nav);}
}
async function boot(){if(!root)return;try{
 // Inline data is exclusively for the standalone offline review. The repo page has no inline data.
 const inline=document.getElementById('phios-academy-review-data');
 if(inline){const p=JSON.parse(inline.textContent);manifest=p.manifest;coverOverride=p.covers||null;preview=true;}
 else{const r=await fetch(manifestUrl,{cache:'no-store',credentials:'same-origin'});if(!r.ok)throw Error('catalog');manifest=await r.json();}
 if(manifest.schemaVersion!=='PHIOS_ACADEMY_VIDEO_CATALOG_PRESENTATION_R1'||!Array.isArray(manifest.items)||manifest.items.length!==81||manifest.series.length!==7||manifest.items.length!==new Set(manifest.items.map(x=>x.id)).size)throw Error('catalog');
 if(!preview){try{const a=await fetch('/content/academy/academy-learning-runtime/registries/video-cover-assets-v1.json',{cache:'no-store'});if(a.ok)coverAssets=await a.json();}catch{}const selected=new URL(location.href).searchParams.get('course');if(manifest.items.some(x=>x.id===selected))state.detail=selected;if(new URL(location.href).searchParams.get('access')==='PAID'){state.access='PAID';state.series='workshops';}}
 render();
 window.addEventListener('popstate',()=>{const selected=new URL(location.href).searchParams.get('course');state.detail=manifest.items.some(x=>x.id===selected)?selected:null;render();});
 new MutationObserver(()=>{if(!preview&&state.detail){const u=new URL(location.href);u.searchParams.set('locale',isZh()?'zh-Hans':'en');history.replaceState({},'',u.pathname+u.search+u.hash);}render();}).observe(document.documentElement,{attributes:true,attributeFilter:['lang']});
 if(!preview){try{const res=await fetch('/api/academy-navigation',{cache:'no-store',credentials:'same-origin'});if(res.ok){const nav=await res.json();if(nav.ok===true&&Array.isArray(nav.items))nativeItems=new Map(nav.items.map(v=>[v.videoIdentity,v]));if(state.detail)render();else renderResults();}}catch{/* Preserve honest awaiting-upload status when public media cannot be verified. */}}
 }catch{const notice=el('p','av-notice',t('The course catalogue could not load. Please reload the page.','课程目录暂时无法加载，请刷新页面。'));notice.setAttribute('role','status');const loading=root.querySelector('[data-video-loading]');if(loading)loading.replaceWith(notice);else root.append(notice);}}
let learningEpoch=0;
async function showOwnedLearning(){const generation=++learningEpoch;if(!state.detail)return;const course=manifest?.items.find(c=>c.id===state.detail);if(course?.access!=='PAID')return;try{const res=await fetch('/api/academy-learning',{cache:'no-store',credentials:'same-origin'}),data=await res.json();if(generation!==learningEpoch||state.detail!==course.id||!res.ok||data.ok!==true)return;const right=data.courses?.find(c=>c.courseId===course.id);if(!right)return;const locale=isZh()?'zh-Hans':'en',box=root.querySelector('.av-media-status');if(!box)return;box.replaceChildren(el('strong','',t('Purchased course','已购课程')));if(!right.locales.includes(locale)){box.append(el('p','',t('This purchase does not include the selected video language.','此项购买不包含当前视频语言。')));return;}if(!right.playbackLocales?.includes(locale)){box.append(el('p','',t('Your purchase is recorded. This video is not available for playback yet.','购买记录已保存，此影片尚未开放播放。')));return;}const play=button(t('Open purchased video','打开已购视频'),()=>{const video=el('video','av-private-video');video.controls=true;video.preload='metadata';video.playsInline=true;video.src='/api/academy-video?course='+encodeURIComponent(course.id)+'&locale='+encodeURIComponent(locale);video.addEventListener('error',()=>{video.removeAttribute('src');video.load();box.replaceChildren(el('p','',t('The video is unavailable. Your purchase remains recorded; reopen from My Learning or contact support.','影片暂不可用，购买记录仍保留；请从我的学习重开或联系支持。')));},{once:true});box.replaceChildren(video);},'av-secondary');box.append(play);}catch{/* Keep the public course description when signed-out or unavailable. */}}
window.addEventListener('phios:account-logout',()=>{learningEpoch++;root?.querySelectorAll('video').forEach(v=>{v.pause();v.removeAttribute('src');v.load();v.remove();});if(manifest)render();});
boot();

async function loadSalesPrices(){if(!root)return;try{const r=await fetch(commerceCatalogUrl(),{cache:'no-store'});if(!r.ok)throw Error();const data=await r.json();salesProducts=data.products||[];}catch{salesProducts=[];}if(manifest)render();}
window.addEventListener('phios:salescurrencychange',loadSalesPrices);loadSalesPrices();
