import {onLocaleChange} from '../../../js/i18n.js';
import {customerAssetRegistry,resolveCustomerAssetFromRegistry} from '../assets.js';
import {resolveSevenVolumeBookCover,loadSevenVolumeBooks,bookRoute} from '../../../js/web-production/public-surface-data-seven.js';
import {openEntryTarget} from '../../../js/entry-context-handoff.js';
const $=s=>document.querySelector('main.cx-home-r2 '+s), $$=s=>[...document.querySelectorAll('main.cx-home-r2 '+s)];
const base=location.origin;
let lang=document.documentElement.lang==='zh-Hans'?'zh':'en';
function renderStaticCopy(){
 lang=document.documentElement.lang==='zh-Hans'?'zh':'en';
 $$('[data-en][data-zh]').forEach(e=>e.textContent=e.dataset[lang]);
 $$('.route').forEach(e=>e.href=route(e.dataset.path));
 $('#headline').innerHTML=lang==='en'?'One Real World.<br><em>Six Perspectives.</em>':'一个真实世界。<br><em>六种观察视角。</em>';
 $('#question').placeholder=lang==='en'?(matchMedia('(max-width:640px)').matches?'Ask a question…':'What would you like to understand?'):'你想了解什么？';
 $('#question').setAttribute('aria-label',lang==='en'?'Your question':'你的问题');
}
$('#askForm').onsubmit=e=>{e.preventDefault();const question=$('#question').value.trim();if(!question){location.href=route('/knowledge/ask/');return;}if(!openEntryTarget('/knowledge/ask/',question)){let status=$('#ask-status');if(!status){status=document.createElement('p');status.id='ask-status';status.setAttribute('role','status');$('#askForm').after(status);}status.textContent=lang==='en'?'Allow the Ask window to open, or open Ask and copy your question.':'请允许打开提问窗口，或进入提问页并复制你的问题。';}};
renderStaticCopy();
const disposeEarlyLocale=onLocaleChange(renderStaticCopy);
const assets={};
const registry=await customerAssetRegistry();
for(const id of ['personal','family','team','business','institution','country']) assets[id]=resolveCustomerAssetFromRegistry(registry,'PHIOS-SUBJECT-'+id.toUpperCase()+'-HERO-R2-D').publicUrl;
for(const id of ['ASTROLOGY','BAZI','ZIWEI','NUMEROLOGY','HUMAN-DESIGN','ECR','TAROT','I-CHING']) assets['method'+id]=resolveCustomerAssetFromRegistry(registry,'CXICON-METHOD-'+id).publicUrl;
assets.hero=document.querySelector('meta[property="og:image"]').content;
assets.heroMobile=assets.hero.replace('-D-v1','-M-v1');
await Promise.all(Array.from({length:8},async(_,i)=>{for(const [suffix,locale] of [['EN','en'],['ZH','zh-Hans']]){const a=await resolveSevenVolumeBookCover('book-'+(i+1),{locale});if(a)assets['book'+(i+1)+suffix]=a.src;}}));
const academyResponse=await fetch('/content/academy/academy-learning-runtime/registries/video-catalog-presentation-v1.json');
if(!academyResponse.ok)throw Error('ACADEMY_CATALOG_UNAVAILABLE');
const academyRegistry=await academyResponse.json();
const labels=[
 {id:'personal',en:'Personal',zh:'个人',de:'Identity, patterns and life choices',dz:'认识自己、生活与选择'},
 {id:'family',en:'Family',zh:'家庭',de:'Relationships, care and shared responsibilities',dz:'关系、照顾与共同责任'},
 {id:'team',en:'Team',zh:'团队',de:'Roles, collaboration and shared goals',dz:'角色、合作与共同目标'},
 {id:'business',en:'Business',zh:'企业',de:'Cash flow, operations and decisions',dz:'现金流、运营与经营决策'},
 {id:'institution',en:'Institution',zh:'机构',de:'Rules, responsibilities and services',dz:'规则、责任与社会服务'},
 {id:'country',en:'Country',zh:'国家',de:'Society, economy and public resources',dz:'社会、经济与公共资源'}
];
const cards=[
 {type:'world',en:'World',zh:'世界',de:'Explore countries, economies, companies, history and public evidence.',dz:'探索国家、经济、企业、历史和公共资料。',links:[['World explorer','探索世界','/world/'],['Compare countries','比较国家','/world/?intent=compare&atlas=comparison']]},
 {type:'book',en:'Books',zh:'图书',de:'Read the foundations of reality, its formation, operation and change.',dz:'阅读世界形成、运行、变化等基础著作。',links:[['Browse books','浏览图书','/books/'],['Volume I','第一册','/books/reality-formation/']]},
 {type:'academy',en:'Academy',zh:'学院',de:'Find courses by topic, language and learning goal.',dz:'按主题、语言和学习目标找寻课程。',metric:['81 courses in the catalog','81 门课程目录'],links:[['View catalog','查看课程','/academy/']]},
 {type:'methods',en:'Methods & Reports',zh:'方法与报告',de:'Explore Astrology, BaZi, Zi Wei, Numerology, Human Design, Tarot and I Ching.',dz:'探索占星、八字、紫微、数字学、人类图、塔罗和易经。',links:[['Methods','全部方法','/perspectives/personal/'],['Tarot','塔罗','/perspectives/tarot/'],['I Ching','易经','/perspectives/iching/']]},
 {type:'financial',en:'Financial & Will',zh:'财务与遗嘱',de:'Organize income, spending, financial records and estate preparation.',dz:'整理收支、财务记录与遗产规划资料。',links:[['Financial tools','财务工具','/professional/financial/'],['Will preparation','遗嘱准备','/professional/financial/#estate-planning']]},
 {type:'professional',en:'Professional services',zh:'专业服务',de:'Explore appropriate human-led support and professional service boundaries.',dz:'了解适合自己的专业人士服务及其服务范围。',links:[['Find support','了解服务','/professional/'],['Service scope','服务范围','/professional/authority/']]}
];

function route(path){const u=new URL(path,base); u.searchParams.set('locale',lang==='en'?'en':'zh-Hans');return u.toString()}
function a(label,path,cls=''){const el=document.createElement('a');el.textContent=label;el.href=route(path);if(cls)el.className=cls;return el}
function loc(o){return lang==='en'?o.en:o.zh}function desc(o){return lang==='en'?o.de:o.dz}
function renderSubjects(){const grid=$('#subjects');grid.replaceChildren();for(const s of labels){const item=a('', '/subjects/'+s.id+'/', 'subject');const img=document.createElement('img');img.src=assets[s.id];img.alt=loc(s);img.width=640;img.height=360;const body=document.createElement('div');body.className='subject-body';const h=document.createElement('h3');h.textContent=loc(s);const p=document.createElement('p');p.textContent=desc(s);const link=document.createElement('span');link.className='linkword';link.textContent=lang==='en'?'Explore':'进入';body.append(h,p,link);item.append(img,body);grid.append(item)}}
function renderTools(){const grid=$('#tools');grid.replaceChildren();for(const c of cards.filter(c=>['world','financial','professional'].includes(c.type))){let item=document.createElement('article');item.className='tool '+c.type;
 const h=document.createElement('h3');h.textContent=loc(c);let p=document.createElement('p');p.textContent=desc(c);
 if(c.type==='world'){const icon=document.createElement('span');icon.className='link-icon';icon.setAttribute('aria-hidden','true');item.append(icon,h,p)}
 else if(c.type==='book'){let top=document.createElement('div');top.className='book-top';let cp=document.createElement('div');cp.className='book-copy';cp.append(h,p);let stack=document.createElement('div');stack.className='book-stack';for(let i=1;i<=3;i++){const img=document.createElement('img');img.src=assets['book'+i+(lang==='en'?'EN':'ZH')];img.alt=(lang==='en'?'Volume ':'第')+i+(lang==='en'?'':'册');stack.append(img)}top.append(cp,stack);item.append(top)}else {item.append(h);if(c.metric){let metric=document.createElement('div');metric.className='metric-line';metric.textContent=c.metric[lang==='en'?0:1];item.append(metric)}item.append(p)}
 const links=document.createElement('div');links.className='links';for(const l of c.links)links.append(a(l[lang==='en'?0:1],l[2]));item.append(links);grid.append(item)}}
const methods=[
['Astrology','占星','ASTROLOGY','/perspectives/personal/astrology/'],
['BaZi','八字','BAZI','/perspectives/personal/bazi/'],
['Zi Wei Dou Shu','紫微斗数','ZIWEI','/perspectives/personal/ziwei/'],
['Numerology','数字学','NUMEROLOGY','/perspectives/personal/numerology/'],
['Human Design','人类图','HUMAN-DESIGN','/perspectives/personal/human-design/'],
['PHI Configuration','PHI 构型','ECR','/perspectives/phi-configuration/'],
['Tarot','塔罗','TAROT','/perspectives/tarot/'],
['I Ching','易经','I-CHING','/perspectives/iching/']
];
const bookSeries=(await loadSevenVolumeBooks()).books.map(b=>[['I','II','III','IV','V','VI','VII','VIII'][Number(b.volume)-1],b.title.en,b.title['zh-Hans'],bookRoute(b.book_id)]);
const academy=academyRegistry.series.map(group=>{const rows=academyRegistry.items.filter(x=>x.series===group.id);const key={foundation:'foundations',financial:'finance'}[group.id]||group.id;for(const suffix of ['EN','ZH'])assets['academy'+key+suffix]=rows[0]?.cover?.[suffix==='EN'?'en':'zh-Hans'];return {key,en:group.titleEn,zh:group.titleZh,count:rows.length,free:rows.every(x=>x.access==='FREE'),courses:rows.slice(0,3).map(x=>[x.id,x.titleEn,x.titleZh])};});
let selectedCategory=null;
function renderCatalog(){
 const mg=$('#methodGrid');mg.replaceChildren();
 methods.forEach(m=>{const el=a('',m[3],'method-item');const icon=document.createElement('img');icon.src=assets['method'+m[2]];icon.alt='';const t=document.createElement('span');t.textContent=m[lang==='en'?0:1];el.append(icon,t);mg.append(el)});
 const bg=$('#bookGrid');bg.replaceChildren();
 bookSeries.forEach((b,i)=>{
  const el=a('',b[3],'volume-item');const cover=document.createElement('div');cover.className='volume-cover';
  if(i<8){const im=document.createElement('img');im.src=assets['book'+(i+1)+(lang==='en'?'EN':'ZH')];im.alt=b[lang==='en'?1:2];cover.append(im)}
  else{cover.className+=' operating';const n=document.createElement('span');n.className='roman';n.textContent='VIII';const title=document.createElement('span');title.textContent=lang==='en'?'Reality Navigation':'世界导航';const small=document.createElement('small');small.textContent=lang==='en'?'Operating volume':'运行卷';cover.append(n,title,small)}
  const meta=document.createElement('div');meta.className='volume-meta';const v=document.createElement('span');v.className='vol-no';v.textContent=lang==='en'?'Volume '+b[0]:'第'+['一','二','三','四','五','六','七','八'][i]+'册';const name=document.createElement('strong');name.textContent=b[lang==='en'?1:2];meta.append(v,name);
  if(i===7){const note=document.createElement('span');note.className='volume-note';note.textContent=lang==='en'?'Not for public sale':'不公开销售';meta.append(note)}
  el.append(cover,meta);bg.append(el)
 });
 const ag=$('#academyGrid');ag.replaceChildren();
 academy.forEach(c=>{const el=document.createElement('button');el.type='button';el.className='category-item';el.dataset.category=c.key;el.setAttribute('aria-expanded',String(selectedCategory===c.key));el.setAttribute('aria-controls','academyDetail');if(selectedCategory===c.key)el.classList.add('selected');
 const im=document.createElement('img');im.src=assets['academy'+c.key+(lang==='en'?'EN':'ZH')];im.alt='';const text=document.createElement('span');text.className='category-meta';const name=document.createElement('strong');name.textContent=loc(c);const count=document.createElement('small');count.textContent=lang==='en'?c.count+' '+(c.free?'free':'practical')+' courses':c.count+' 门'+(c.free?'免费':'实操')+'课程';text.append(name,count);el.append(im,text);el.onclick=()=>{selectedCategory=selectedCategory===c.key?null:c.key;renderCatalog(); if(selectedCategory&&innerWidth<640)$('#academyDetail').scrollIntoView({behavior:'smooth',block:'nearest'});};ag.append(el)});
 const panel=$('#academyDetail');panel.replaceChildren();panel.hidden=!selectedCategory;
 if(selectedCategory){const c=academy.find(o=>o.key===selectedCategory);const heading=document.createElement('div');heading.className='category-detail-head';const title=document.createElement('strong');title.textContent=loc(c)+(lang==='en'?' · Example courses':' · 代表课程');const status=document.createElement('span');status.textContent=lang==='en'?'Videos in preparation':'影片筹备中';heading.append(title,status);panel.append(heading);
  const list=document.createElement('div');list.className='course-links';
  c.courses.forEach(co=>list.append(a(co[lang==='en'?1:2],'/academy/?course='+co[0],'course-link')));
  panel.append(list,a(lang==='en'?'Open full academy catalog':'打开学院完整目录','/academy/','section-link'))
 }
}


function render(){
 renderStaticCopy();
 renderSubjects();renderPerspectiveOverview();renderTools();renderCatalog();
}
$('#heroImage').src=assets.hero;$('#mobileHeroSource').srcset=assets.heroMobile;

disposeEarlyLocale();onLocaleChange(render);render();

// Keep the six official routes and shared home catalog. No embedded artwork.
function renderPerspectiveOverview(){
 const overview=$('#six-perspectives');
 const [heading,intro,figureTitle,explanation,alt,caption,open,example,detail]=[
 ["One Real World. Six Perspectives.", "一个真实世界，六种观察视角。"],
 ["Explore the same world through six interconnected perspectives.", "从六个相互连接的视角，探索同一个真实世界。"],
 ["One situation, different viewpoints", "同一现实，不同观察视角"],
 ["Each perspective reads different facts and responsibilities. They complement one another; none is a higher level or a ranking.", "不同视角理解的事实与责任不同。它们相互补充，并不是等级或排名。"],
 ["One situation and its connected perspectives", "一个处境与相互连接的视角"],
 ["Six perspectives can reveal different conditions without replacing the facts of the situation.", "六种视角帮助理解不同条件，而不能取代现实事实。"],
 ["View original figure ↗", "查看原图 ↗"],
 ["One situation. Six questions.", "同一现实，六种问题。"],
 ["Example: relocating for work may affect several realities at once. Explore the relevant lens without assuming the answer is the same for everyone.", "例如跨境工作可能同时改变多个现实条件。选择不同观察视角，但不假设每个人的答案都一样。"]
];
 const copy=pair=>pair[lang==='en'?0:1];
 overview.querySelector('h2').textContent=copy(heading);
 overview.querySelector('p').textContent=copy(intro);
 const panel=document.createElement('details');
 panel.dataset.perspectiveOverview='';
 panel.style.cssText='padding:1.2rem 0;line-height:1.6';
 const summary=document.createElement('summary');
 summary.style.cssText='cursor:pointer;font-size:1.2rem;font-weight:600';
 summary.textContent=copy(figureTitle);
 const note=document.createElement('p');note.textContent=copy(explanation);
 const picture=document.createElement('a');
 const image=document.createElement('img');
 picture.href=image.src=resolveCustomerAssetFromRegistry(registry,'PLAN-CROSS-01').publicUrl;
 picture.target='_blank';picture.rel='noopener';
 image.alt=copy(alt);image.loading='lazy';image.width=1586;image.height=992;
 image.style.cssText='display:block;width:100%;max-width:900px;height:auto;margin:auto';
 picture.append(image,copy(open));
 const description=document.createElement('p');description.textContent=copy(caption);
 const title=document.createElement('h3');title.textContent=copy(example);
 const explanationText=document.createElement('p');explanationText.textContent=copy(detail);
 const choices=document.createElement('div');choices.className='subject-grid';
 for(const [key,name,scope] of [
 [
  "personal",
  ["Personal", "个人"],
  ["Career, time, income and personal choices", "职业、时间、收入与个人选择"]
 ],
 [
  "family",
  ["Family", "家庭"],
  ["Household commitments, care and shared resources", "家庭承诺、照顾与共同资源"]
 ],
 [
  "team",
  ["Team", "团队"],
  ["Work handoffs, roles and decision authority", "协作交接、职责及决定权"]
 ],
 [
  "business",
  ["Business", "企业"],
  ["Operating costs, people and value creation", "经营成本、人员与价值创造"]
 ],
 [
  "institution",
  ["Institution", "机构"],
  ["Services, access requirements and responsibilities", "服务、准入条件与职责"]
 ],
 [
  "country",
  ["Country", "国家"],
  ["Public evidence, employment and social conditions", "公共证据、就业与社会条件"]
 ]
]){
  const item=a('','/subjects/'+key+'/','subject');
  const body=document.createElement('div');body.className='subject-body';
  const h=document.createElement('h3');h.textContent=copy(name)+' →';
  const p=document.createElement('p');p.textContent=copy(scope);
  body.append(h,p);item.append(body);choices.append(item);
 }
 panel.append(summary,note,picture,description,title,explanationText,choices);
 const prior=overview.querySelector('[data-perspective-overview]');
 if(prior){panel.open=prior.open;prior.replaceWith(panel);}else overview.append(panel);
}
