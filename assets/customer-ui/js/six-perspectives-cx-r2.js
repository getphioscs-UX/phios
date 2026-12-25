import {icon} from './surfaces/financial-r6.js';
function refineSubject(page){
 const subjects=['personal','family','team','business','institution','country'];
 const subject=subjects.indexOf(page.dataset.sixPerspective);
 if(subject<0)return;
 for(const figure of page.querySelectorAll('.visual-section > .feature-figure,.service-example > .feature-figure')){
  const block=figure.parentElement;
  if([...block.children].every(n=>n===figure||n.matches('.visual-copy'))&&!block.querySelector('form,canvas,table,[data-field-open],[data-case]'))block.remove();
 }
 const badges=[3,0,9,1,4,7];
 page.querySelectorAll('.sow-tool,.hero-actions a,#subject-reality a.button,.connections .card').forEach((el,i)=>{
  const destination=el.querySelector('h3')||el;
  if(destination.querySelector('.r6-icon'))return;
  destination.insertAdjacentHTML('afterbegin',icon(i?i%10:badges[subject]));
 });
}
// Accepted customer presentation on the original routes. No account, storage,
// scoring, model call or replacement institutional network.
const root=document.querySelector('main.spx-r2');
if(root){
 integratePerspectives();
 refineSubject(root);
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

// Owner Six Perspectives Integrated CX R2. Only public questions and destination links.
function integratePerspectives(){
 const id=root.dataset.sixPerspective;
 const names={
 "personal": ["Personal", "个人"],
 "family": ["Family", "家庭"],
 "team": ["Team", "团队"],
 "business": ["Business", "企业"],
 "institution": ["Institution", "机构"],
 "country": ["Country", "国家"]
};
 const copy={
 "personal": {
  "hero": [
   ["Understand your life.", "理解自己的生活。"],
   ["Start with yourself — your priorities, circumstances, relationships and choices.", "从自己出发，理解当下的处境、需要、关系与选择。"],
   ["Explore My Profile", "了解我的个人画像"],
   ["Start with a question", "从一个问题开始"]
  ],
  "review": ["My Reality · Personal", "我的现实 · 个人"],
  "intro": ["Bring one actual situation into a structured review. You decide what to record and what to leave out.", "从一个实际处境开始，整理已知情况、选择与后续观察；由你决定记录哪些内容。"]
 },
 "family": {
  "hero": [
   ["Build a life together.", "一起生活，共同承担。"],
   ["Understand the connections between people, care, shared resources and responsibilities.", "理解家人之间的关系、照顾、共同资源与责任。"],
   ["Explore relationships", "了解关系"],
   ["Start with a question", "从一个问题开始"]
  ],
  "review": ["My Reality · Family", "我的现实 · 家庭"],
  "intro": ["Bring one actual situation into a structured review. You decide what to record and what to leave out.", "从一个实际处境开始，整理已知情况、选择与后续观察；由你决定记录哪些内容。"]
 },
 "team": {
  "hero": [
   ["Work toward a shared goal.", "共事，共同达成目标。"],
   ["Connect individual contributions, decisions and handoffs to the result people actually share.", "将个人贡献、决定与任务交接连接到团队真正需要达成的结果。"],
   ["Explore a collaboration situation", "梳理一个具体协作处境"],
   ["Start with a question", "从一个问题开始"]
  ],
  "review": ["My Reality · Team", "我的现实 · 团队"],
  "intro": ["Bring one actual situation into a structured review. You decide what to record and what to leave out.", "从一个实际处境开始，整理已知情况、选择与后续观察；由你决定记录哪些内容。"],
  "guide": [
   ["Start with work people actually share", "从真正需要共同完成的事情开始"],
   ["Begin with a situation, not a label about the team. The examples below are everyday illustrations, not assessments or customer case records.", "先说清具体处境，不急着给团队贴标签。以下是日常协作示例，不是评估结果或客户案例。"],
   ["A release crosses several roles", "一次发布需要跨角色完成"],
   ["Design hands approved material to development; customer support needs the final changes before launch. If each person finishes their task but the release still stalls, examine the receiving point between tasks.", "设计把确认稿交给开发，客服需要在上线前了解最终变化。即使每个人都完成了自己的任务，发布仍可能卡住；可以先检查任务之间是否有人接收。"],
   ["A shift ends before the work does", "轮班结束，工作还在继续"],
   ["A service request passes to the next shift with an unresolved dependency. Ask what is known, what remains open, and who will acknowledge the handoff before the first shift leaves.", "一项服务请求带着未解决的依赖转到下一班。交班前，先说明已知情况、未解决事项，以及由谁确认接收。"],
   ["Agree on the shared result", "说清共同目标"],
   ["What must be delivered, for whom, and by when? Describe what a usable result looks like. Finishing individual tasks does not by itself show that the shared goal was reached.", "要为谁、在什么时候交付什么？先描述怎样才算可以使用的成果。个人任务完成，不等于共同目标已经达成。"],
   ["Make responsibility visible", "明确角色与责任"],
   ["Who prepares the work, who can make the decision, and who accepts the result? Name the responsibility attached to each role rather than ranking people or inferring their abilities.", "由谁准备、谁有权决定、谁接收结果？说明每个角色承担的责任，不给个人排名，也不推断他人的能力。"],
   ["Confirm the handoff", "让交接有接收点"],
   ["State the input, expected output, receiving person, timing and unresolved risk. Ask the receiver to confirm what they can continue with; sending a message alone is not a completed handoff.", "说明输入、交付内容、接收者、时间和未解决风险。请接收者确认能够据此继续；发出一条消息，并不等于交接完成。"],
   ["Review evidence of the outcome", "检视成果证据"],
   ["Compare the actual delivery with the original goal. What was accepted, returned or still missing? Separate observations and records from assumptions about effort or intention.", "把实际交付与原目标对照：哪些已接收，哪些被退回，哪些仍缺失？把观察和记录，与对他人努力或意图的猜测分开。"],
   ["Choose the next adjustment", "选择下一次怎样调整"],
   ["Identify one unclear responsibility, input or checkpoint to improve next time. Discuss it with the people involved; this page does not score the team or save a shared work record.", "选择一项需要改进的责任、输入或检视点，与相关人员讨论下次如何调整。本页不进行团队评分，也不保存团队协作记录。"]
  ],
  "learn": ["Continue with the knowledge and learning resources connected to this perspective.", "继续阅读与这个视角相关的知识，并选择合适的学习入口。"],
  "readings": [
   [
    ["All articles", "全部文章"],
    "/articles/"
   ],
   [
    ["Sustainable Continuity: Why Systems That Truly Last Must Be Able to Change Themselves", "可持续连续：真正长期存在的系统为什么必须能够改变自己"],
    "/articles/book3-article-035"
   ],
   [
    ["How Shared Operation Continues Through Change: Coordination Continuity, Shared Maintenance, and Continuity Formation", "共同运行如何穿过变化：协调连续、共同维持与连续性形成"],
    "/articles/book3-article-047"
   ],
   [
    ["Books", "图书"],
    "/books/reality-continuity/"
   ],
   [
    ["Academy", "学院"],
    "/academy/"
   ]
  ],
  "more": [
   ["Responsibility is not the same as authority.", "承担责任，不等于拥有决定权。"],
   ["For a shared task, establish who prepares, who decides and whose agreement is required before work moves on.", "对于一项共同工作，分清谁准备与执行、谁决定，以及继续之前需要取得谁的同意。"],
   ["Prepare", "准备与执行"],
   ["Who provides inputs, completes work and raises missing information?", "谁提供资料、完成工作并指出缺少的信息？"],
   ["Decide", "决定"],
   ["Who has the authority to approve, change or stop the work?", "谁有权批准、改变或暂停工作？"],
   ["Agree & verify", "共识与核对"],
   ["Who needs to agree, receive the handoff or confirm the outcome?", "谁需要同意、接收交接或确认实际结果？"]
  ]
 },
 "business": {
  "hero": [
   ["Keep operations working.", "让企业持续运转。"],
   ["See value, people, cash, obligations and delivery as connected conditions of everyday operations.", "把价值、人员、现金、义务及交付放在日常经营的共同结构中理解。"],
   ["Read business service scope", "阅读经营服务范围"],
   ["Start with a question", "从一个问题开始"]
  ],
  "review": ["My Reality · Business", "我的现实 · 企业"],
  "intro": ["Bring one actual situation into a structured review. You decide what to record and what to leave out.", "从一个实际处境开始，整理已知情况、选择与后续观察；由你决定记录哪些内容。"],
  "more": [
   ["Business Intelligence", "企业经营分析"],
   ["Choose the depth that fits your question. Existing financial analysis and professional services remain the delivery channels.", "按经营问题选择分析深度；沿用现有企业财务分析与专业服务交付渠道。"],
   ["Business Snapshot", "企业概览"],
   ["An initial view of business finances and operating conditions.", "初步理解企业财务状况及经营条件。"],
   ["Business Intelligence", "企业经营洞察"],
   ["A deeper review of financial evidence and operational relationships.", "深入阅读财务证据及经营关系。"],
   ["Business Strategic Review", "企业战略审阅"],
   ["A wider review of continuity, constraints and strategic choices.", "综合理解经营连续性、限制与战略选择。"]
  ]
 },
 "institution": {
  "hero": [
   ["Make services and trust endure.", "让服务与信任持续。"],
   ["Understand how roles, rules, resources and public-facing services continue across people and time.", "理解角色、规则、资源与公共服务，如何跨越人员更替与时间持续发挥作用。"],
   ["Follow a service from need to outcome", "从服务需要看到实际结果"],
   ["Start with a question", "从一个问题开始"]
  ],
  "review": ["My Reality · Institution", "我的现实 · 机构"],
  "intro": ["Bring one actual situation into a structured review. You decide what to record and what to leave out.", "从一个实际处境开始，整理已知情况、选择与后续观察；由你决定记录哪些内容。"],
  "guide": [
   ["Follow a need through to an actual service outcome", "从服务需要，一直看到实际结果"],
   ["A school, clinic or community association must connect a person’s need to responsibilities, rules and resources that keep working when staff change. Consider one service at a time. This is a reading guide, not an institutional assessment.", "学校、诊所或社区组织，需要把人的需要与责任、规则、资源连接起来，并在人员更替后持续运作。可以先看一项具体服务；以下是理解问题的线索，不是机构评估。"],
   ["Who needs the service?", "服务对象与需要"],
   ["Who is the service intended for, and who has difficulty reaching it? Distinguish the stated purpose from the needs people actually describe; do not infer a person’s eligibility from a country average.", "服务面向谁，哪些人难以获得服务？把机构宣称的目的，与人们实际描述的需要分开；不能根据国家平均值推断个人是否符合资格。"],
   ["Who carries responsibility?", "机构责任与授权"],
   ["Who accepts a request, decides it, and explains the decision? Identify the responsible role and a correction or complaint route, including what happens when the usual person is absent.", "由谁受理、谁作决定、谁解释决定？明确负责角色、修正或申诉路径，以及通常负责人不在时怎样继续。"],
   ["Which rules govern access?", "规则与服务边界"],
   ["Which published conditions, documents, consent and limits apply? Explain the basis for a decision and how an exception is handled; this page does not establish legal eligibility or grant accreditation.", "适用哪些公开条件、文件、同意要求与限制？说明决定依据及例外如何处理；本页不判定法定资格，也不授予认证。"],
   ["How does a request move?", "服务流程与交接"],
   ["Trace enquiry, application, review, delivery and follow-up. At each step, identify what the person receives next and who can respond if the request stops moving.", "沿着咨询、申请、审核、交付与跟进逐步查看。每一步都说明服务对象接下来会得到什么，以及停滞时可以向谁询问。"],
   ["What resources sustain it?", "人员、资源与持续服务"],
   ["Consider staffing, time, facilities, funding and reliable information. Note constraints and service interruptions separately; national resources are background, not evidence that this institution can deliver.", "考虑人员、时间、设施、资金与可靠信息。分别记录限制与服务中断；国家资源只是背景，不能证明某机构具备交付能力。"],
   ["What changed for the people served?", "实际成果与检视"],
   ["Separate activity counts, delivered services and outcomes. Use the institution’s own appropriately disclosed records and feedback with dates and scope; missing evidence stays unknown. Do not turn national indicators into a performance score.", "把活动次数、已交付服务与实际成果分开。使用机构适当公开且注明日期与范围的记录和反馈；缺失证据保持未知。不能把国家指标换算成机构绩效分数。"]
  ],
  "learn": ["Continue with the knowledge and learning resources connected to this perspective.", "继续阅读与这个视角相关的知识，并选择合适的学习入口。"],
  "readings": [
   [
    ["All articles", "全部文章"],
    "/articles/"
   ],
   [
    ["Why Civilization Requires Composite Carriers and Institutional Continuity Across Participants", "文明为什么需要复合载体与跨参与者制度连续"],
    "/articles/book4-article-038"
   ],
   [
    ["Why civilizations are not states", "文明为什么不能等同于国家"],
    "/articles/book5-civilizations-and-states"
   ],
   [
    ["Books", "图书"],
    "/books/reality-expansion/"
   ],
   [
    ["Academy", "学院"],
    "/academy/"
   ]
  ]
 },
 "country": {
  "hero": [
   ["Understand the society we share.", "理解我们共同生活的社会。"],
   ["Connect people, livelihoods, public institutions, resources and social conditions with comparable evidence.", "用可比较的证据理解人口、生计、公共机构、资源与社会条件之间的关系。"],
   ["Explore World", "进入 World"],
   ["Research in My Reality", "在我的现实中梳理问题"]
  ],
  "review": ["Research notes", "公共研究笔记"],
  "intro": ["Start from one public question. Keep the evidence, comparison limits and next check together.", "从一个公共研究问题开始，整理证据、比较范围及下次核对事项。"],
  "more": [
   ["Compare with evidence", "以证据比较国家"],
   ["Explore the themes below through World; establish the country, source, period, unit and comparability before interpreting an indicator.", "通过 World 探索以下领域；解释指标前先核对国家、来源、时期、单位及可比性。"],
   ["Infrastructure & environment", "基础设施与环境"],
   ["Transport, housing, energy, water and environmental conditions.", "交通、住房、能源、水资源及环境条件。"],
   ["International connections", "国际联系"],
   ["Trade, migration and cooperation in their public context.", "在公共证据背景下理解贸易、迁移及合作。"],
   ["Comparable indicators", "可比较的指标"],
   ["Use source definitions and dates rather than assuming two figures measure the same thing.", "依据指标定义与日期，不假设两个数值具有相同含义。"]
  ]
 }
};
 const home='/#six-perspectives',financial='/professional/financial/#',appointment='/professional/appointments/?service=';
 function node(tag,pair,cls){
  const el=document.createElement(tag);
  if(cls)el.className=cls;
  if(pair)label(el,pair);
  return el;
 }
 function label(el,[en,zh]){
  el.dataset.cxEn=en;el.dataset.cxZh=zh;
  el.textContent=document.documentElement.lang.startsWith('zh')?zh:en;
 }
 function link(pair,path,cls){
  const a=node('a',pair,cls);
  a.dataset.route=path;a.href=path;
  return a;
 }
 const nav=node('nav',null,'wrap section');
 nav.style.cssText='display:flex;flex-wrap:wrap;gap:12px 20px;padding-block:18px';
 nav.append(link(['All perspectives','全部视角'],home));
 for(const [key,pair] of Object.entries(names)){
  const a=link(pair,'/subjects/'+key+'/');
  if(key===id){a.setAttribute('aria-current','page');a.style.fontWeight='bold';}
  nav.append(a);
 }
 const main=root.querySelector('.main-content');
 main.prepend(nav);
 const actions=root.querySelector('.hero-actions');
 const hero=copy[id].hero;
 label(root.querySelector('h1'),hero[0]);
 label(root.querySelector('.hero h1 + p'),hero[1]);
 const primary=actions.querySelector('a');
 label(primary,hero[2]);
 if(id==='business'){
  primary.href=primary.dataset.route=financial+'business-finance-review';
  actions.querySelectorAll('a')[1].href='#subject-choices';
 }
 const start=link(hero[3],'#subject-reality','button outline');
 delete start.dataset.route;actions.append(start);
 function panel(title,text,key){
  const section=node('section',null,'wrap section');
  if(key)section.id=key;
  section.append(node('h2',title),node('p',text));
  const grid=node('div',null,'sow-tool-grid');section.append(grid);
  return {section,grid};
 }
 function card(grid,title,text,path){
  const box=node('article',null,'sow-tool'),h=node('h3');
  h.append(path?link(title,path):node('span',title));box.append(h);
  if(text)box.append(node('p',text));
  grid.append(box);
 }
 function guide(rows,key){
  const {section,grid}=panel(rows[0],rows[1],key);
  for(let i=2;i<rows.length;i+=2)card(grid,rows[i],rows[i+1]);
  return section;
 }
 if(copy[id].guide){
  const section=guide(copy[id].guide,'subject-guide');
  nav.after(section);
  primary.dataset.jump=section.id;
  primary.href='#subject-guide';
 }
 const connections=main.querySelector('.connections');
 const learn=main.querySelector('.further');
 const more=copy[id].more;
 if(more){
  const section=guide(more,'subject-choices');
  if(id==='country')section.append(link(['Compare in World','在世界中比较'],'/world/?intent=compare&atlas=comparison','button gold'));
  if(id==='business'){
   for(const h of section.querySelectorAll('h3')){
    const {cxEn,cxZh}=h.firstChild.dataset;
    h.replaceChildren(link([cxEn+' →',cxZh+' →'],financial+'business-finance-review'));
   }
   section.append(node('p',['Review the available scopes in Business Assessment. Automated purchases and paid analysis remain closed.','可在企业评估中了解分析范围。自动购买与付费分析仍未开放。']));
  }
  (learn||connections).before(section);
 }
 if(!learn){
  const {section,grid}=panel(['Explore. Learn. Take action.','探索、学习、行动。'],copy[id].learn);
  for(const [pair,path] of copy[id].readings)card(grid,pair,null,path);
  connections.before(section);
 }
 const review=panel(copy[id].review,copy[id].intro,'subject-reality');
 const {section,grid}=review;
 card(grid,['Reality Reading','现实解读'],['Distinguish what you observed from what someone said. Record the source and date. Profile and Methods are optional.','区分实际证据与当事人陈述，注明来源与时间。画像和方法均为可选视角。']);
 card(grid,['Reality Navigation','现实导航'],['What remains unknown? What else could explain it? Identify a choice and a way to check it.','哪些仍然未知？还有哪些可能的解释？找出一个选择和验证办法。']);
 card(grid,['Reality Review','现实复盘'],['Use only an authorised profile. This link neither selects a private record nor grants access. Simulation is unavailable here.','仅使用已获授权的主体。本入口不会选择私人记录或授予权限。此处暂不提供模拟。']);
 const links=node('div',null,'hero-actions');
 links.style.maxWidth='none';
 links.append(link(['Open My Reality','进入我的现实'],'/reality/?perspective='+id,'button gold'),link(['Ask PHI OS','提问 PHI OS'],'/knowledge/ask/?task=KNOWLEDGE_BASIC','button gold'));
 section.append(links);
 const services=node('div',null,'sow-tool-grid');
 const add=(en,zh,path)=>card(services,[en,zh],null,path);
 if(id==='personal'||id==='family'){
  add('Basic Financial Snapshot','基础财务快照',financial+'financial-records');
  add('Financial Full Report','完整财务报告',financial+'financial-preparation');
  add('Free Will Preparation','免费遗嘱准备',financial+'estate-planning');
  add('Family Legacy Planning','家庭传承规划',appointment+'family-legacy');
  add('Financial Consultation','财务咨询',appointment+'financial-consultation');
  add('Professional Will Writing · request a quote','专业遗嘱撰写 · 申请报价',appointment+'professional-will-writing');
 }else if(id==='business'){
  add('Business Assessment','企业评估',financial+'business-finance-review');
  add('Business & Organisation Consultation','企业与组织咨询',appointment+'business-organisation');
  add('Business Succession Planning','企业传承规划',appointment+'business-succession');
 }else{
  if(id==='team'||id==='institution')add('Business & Organisation Consultation','企业与组织咨询',appointment+'business-organisation');
  if(id==='country')add('World · public evidence','世界 · 公共证据','/world/');
  add('Professional services','专业服务','/professional/');
 }
 section.append(services);connections.before(section);
 for(const a of root.querySelectorAll('a[data-route="/reality/"]'))a.dataset.route='/reality/?perspective='+id;
}
