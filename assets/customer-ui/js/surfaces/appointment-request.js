import {icon} from './financial-r6.js';
import {installNavigationHandoff} from '../navigation-handoff.js';
// CX R4.1 public service copy only. The server validates all request terms.
const categories=[["consult","Consultation & Review","咨询与复核"],["estate","Estate & Continuity","传承与延续"],["simulation","Experiential Learning","体验式学习"],["spiritual","Complementary & Spiritual Practices","补充性及灵性实践"]];
const references=[{"id":"lawyer","en":"Lawyer","zh":"律师"},{"id":"accountant","en":"Accountant","zh":"会计师"},{"id":"tax-professional","en":"Tax Professional","zh":"税务专业人士"},{"id":"auditor","en":"Auditor","zh":"审计师"},{"id":"cross-border-estate","en":"Cross-border Estate Planner","zh":"跨境遗产规划人员"},{"id":"trustee","en":"Trustee","zh":"受托机构"},{"id":"licensed-financial-adviser","en":"Licensed Financial Adviser","zh":"持牌财务顾问"},{"id":"healthcare-professional","en":"Healthcare Professional","zh":"医疗健康专业人士"},{"id":"education-specialist","en":"Education Specialist","zh":"教育专业人士"},{"id":"counselling-referral","en":"Professional Counselling Referral","zh":"专业心理辅导转介"}];
const catalog=[
  {
    "id": "personal-reality",
    "category": "consult",
    "en": "Personal Reality Consultation",
    "zh": "个人现实咨询",
    "desc": "Bring a real situation, question or existing Reality Reading to a human practitioner. Review evidence, alternatives and what you could explore next.",
    "zhdesc": "带着真实处境、问题或已有的现实解读与真人交流，复核依据、其他可能解释及下一步探索方向。",
    "scope": "Start with a real question; no purchase, birth data, questionnaire or method is required. Readings retain uncertainty and alternatives. Non-clinical support; no medical, legal or regulated financial advice.",
    "zhs": "从真实问题开始，无须购买报告、出生资料、问卷或方法。现实解读保留不确定性及其他可能解释。非临床支持；不替代医疗、法律或受监管金融建议。",
    "hours": [
      1,
      2,
      3
    ],
    "recommended": 2,
    "unit": "hour",
    "usd": 35,
    "myr": 100
  },
  {
    "id": "financial-consultation",
    "category": "consult",
    "en": "Financial Consultation",
    "zh": "财务咨询",
    "desc": "Review your existing financial snapshot, report and authorised records; connect household choices to circumstances and next steps.",
    "zhdesc": "复核现有财务快照、报告及获授权记录，将家庭财务选择与现实处境和下一步行动连接。",
    "scope": "Review and education within the provider’s verified authority; product-specific advice, transactions or implementation require appropriate authorisation and a separate agreed process.",
    "zhs": "按服务者已核实的授权范围提供教育与复核；涉及特定产品的建议、交易或执行须符合授权并另行确认。",
    "hours": [
      1,
      2,
      3
    ],
    "recommended": 2,
    "unit": "hour",
    "usd": 35,
    "myr": 100
  },
  {
    "id": "business-organisation",
    "category": "consult",
    "en": "Business & Organisation Consultation",
    "zh": "企业与组织咨询",
    "desc": "Bring existing Business Snapshot, Intelligence or Strategic Review and authorised evidence into a human review. Three consultation scopes, one quotation process.",
    "zhdesc": "将既有企业快照、企业智能、战略复核及获授权资料带入真人复核。三种咨询范围，共用一个报价流程。",
    "scope": "Human consultation is separate from digital products. Not a statutory audit or assurance opinion. Use only item-specific authorised business evidence. No repeat upload, OCR or private staff profiles by default.",
    "zhs": "真人咨询与数字产品分别计价。不提供法定审计或鉴证意见；仅使用逐项授权的企业资料，不默认重复上传、调用 OCR 或使用员工私人资料。",
    "hours": [],
    "recommended": null,
    "unit": "quote",
    "usd": null,
    "myr": null
  },
  {
    "id": "family-legacy",
    "category": "estate",
    "en": "Family Legacy Planning",
    "zh": "家庭传承规划",
    "desc": "Review family continuity, estate preparation and trust needs directly with a qualified estate planner, subject to local authorization, within the confirmed service scope.",
    "zhdesc": "在已确认的服务范围内，直接与具备当地资格及授权的遗产规划人员复核家庭延续、遗产准备及信托需求。",
    "scope": "Estate planning and trust consultation within verified provider authority and applicable jurisdiction. Formal will writing and trust execution follow separate confirmed provider terms; free self-service preparation is available without booking.",
    "zhs": "在已确认的服务方授权与适用地区范围内进行遗产规划及信托咨询。正式遗嘱服务及信托执行按另行确认的服务方条款办理；免费自助准备无需预约。",
    "hours": [
      1,
      2,
      3
    ],
    "recommended": 2,
    "unit": "hour",
    "usd": 35,
    "myr": 100
  },
  {
    "id": "professional-will-writing",
    "category": "estate",
    "en": "Professional Will Writing",
    "zh": "专业遗嘱服务",
    "desc": "Discuss your will requirements directly with a qualified estate planner, subject to local authorization. Confirm the applicable jurisdiction, scope and provider terms before accepting a quotation.",
    "zhdesc": "直接与具备当地资格及授权的遗产规划人员讨论遗嘱需求，先确认适用地区、服务范围及服务方条款，再接受报价。",
    "scope": "A direct professional estate-planning service request, not an external referral. Formal drafting and execution follow confirmed provider terms and applicable jurisdiction. No standard price or automatic payment is assumed.",
    "zhs": "直接申请专业遗产规划服务，不作外部转介。正式文件起草与执行须遵循已确认的服务方条款及适用地区要求；不预设统一价格，也不自动付款。",
    "hours": [],
    "recommended": null,
    "unit": "quote",
    "usd": null,
    "myr": null
  },
  {
    "id": "business-succession",
    "category": "estate",
    "en": "Business Succession Planning",
    "zh": "企业传承规划",
    "desc": "Understand owner responsibilities, succession questions and appropriate specialists.",
    "zhdesc": "梳理所有者责任、传承问题与适当专业角色。",
    "scope": "Planning and preparation only within verified authority; drafting, trustee appointment, structuring or execution require separate professional terms.",
    "zhs": "在已核实授权范围内提供规划与准备；文件起草、受托人任命、结构安排或正式执行须另行确认专业条款。",
    "hours": [
      1,
      2,
      3
    ],
    "recommended": 2,
    "unit": "hour",
    "usd": 35,
    "myr": 100
  },
  {
    "id": "cash-flow-game",
    "category": "simulation",
    "en": "Life & Cash Flow Simulation — Guided Session",
    "zh": "人生与现金流模拟 · 真人引导",
    "desc": "Experience your choices. Understand the consequences. Shape your reality. Two hours of facilitated simulation and reflection; independent digital simulation is a separate optional path.",
    "zhdesc": "体验你的选择，理解后果，塑造你的现实。两小时真人引导及复盘；自主数字模拟是另外的可选路径。",
    "scope": "Educational simulation only; no real money trading or guaranteed returns. Online availability depends on original materials and facilitator readiness.",
    "zhs": "仅作教育模拟，不涉及真实交易或保证回报。线上交付取决于原创素材及教练准备情况。",
    "hours": [
      2
    ],
    "recommended": 2,
    "unit": "participant",
    "usd": 35,
    "myr": 100
  },
  {
    "id": "reiki",
    "category": "spiritual",
    "en": "Reiki Session",
    "zh": "灵气疗愈体验",
    "desc": "A one-hour practitioner-led Reiki spiritual experience, with a quiet space for relaxation and awareness.",
    "zhdesc": "一小时真人灵气实践体验，提供安静的放松与自我觉察空间。",
    "scope": "Non-clinical spiritual practice; efficacy for health conditions and an energy-transfer mechanism are not established. Not a substitute for medical care. Consent and jurisdiction review required.",
    "zhs": "非临床灵性实践；健康疗效与能量传递机制未获可靠证实，不替代医疗。需确认地区和知情同意。",
    "hours": [
      1
    ],
    "recommended": 1,
    "unit": "hour",
    "usd": 35,
    "myr": 100
  },
  {
    "id": "quantum-hypnosis",
    "category": "spiritual",
    "en": "Quantum Hypnosis Session",
    "zh": "量子催眠探索",
    "desc": "A three-hour guided non-clinical hypnosis and imagery experience for personal or spiritual exploration.",
    "zhdesc": "三小时非临床引导式催眠与意象体验，用于个人或灵性探索。",
    "scope": "Adults only; no diagnosis, treatment, trauma processing, memory recovery or verified past-life claims. Quantum is a method label, not a validated physics mechanism. No recording by default. Online subject to separate approval.",
    "zhs": "仅限成年人；不诊断、治疗、创伤处理、恢复记忆或证实前世；量子是方法称谓，并非获验证的物理机制。默认不录音录像，线上需另行获准。",
    "hours": [
      3
    ],
    "recommended": 3,
    "unit": "hour",
    "usd": 35,
    "myr": 100
  }
];
const local=(en,cn)=>document.documentElement.lang.startsWith('zh')?cn:en;
const make=(tag,text,css)=>{
  const node=document.createElement(tag);
  if(css)node.className=css;
  if(text)node.textContent=text;
  return node;
};
const freeWill='/professional/financial/#estate-planning';
export function installProfessionalDirectory(host){
  const directory=make('div',null,'cx-stack');
  directory.id='professional-directory';
  host.prepend(directory);
  function draw(){
    const content=document.createDocumentFragment();
    const filters=make('div',null,'r6-filters');
    const search=make('input'),filter=make('select'),count=make('output');
    search.type='search';search.placeholder=local('Search services','搜索服务');search.setAttribute('aria-label',search.placeholder);
    filter.setAttribute('aria-label',local('Service category','服务类别'));
    filter.add(new Option(local('All services','全部服务'),''));
    for(const [id,en,cn] of categories)filter.add(new Option(local(en,cn),id));
    count.setAttribute('aria-live','polite');filters.append(search,filter);content.append(filters,count);
    function apply(){
      let visible=0;
      for(const group of directory.querySelectorAll('[data-category]')){
        let found=0;
        for(const card of group.querySelectorAll('article')){
          card.hidden=!!((filter.value&&filter.value!==group.dataset.category)||!card.textContent.toLowerCase().includes(search.value.trim().toLowerCase()));
          if(!card.hidden)found++;
        }
        group.hidden=!found;visible+=found;
      }
      count.textContent=visible+local(' services',' 项服务');
    }
    filter.onchange=search.oninput=apply;
    for(const [id,en,cn] of categories){
      const group=make('section',null,'cx-stack');
      group.dataset.category=id;
      group.append(make('h2',local(en,cn),'cx-heading-2'));
      const grid=make('div');
      grid.style.cssText='display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,17rem),1fr));gap:1rem';
      for(const item of catalog.filter(s=>s.category===id)){
        const card=make('article',null,'cx-card cx-stack');
        const link=make('a',local(item.en,item.zh));
        link.href='/professional/appointments/?service='+item.id;
        const title=make('h3');title.append(link);
        const price=item.unit==='quote'?local('Quote required','须先报价'):
          item.unit==='participant'?local('USD 35 / MYR 100 per person · 2 hours','每人 USD 35 / MYR 100 · 2 小时'):
          local('USD 35 / MYR 100 per hour','每小时 USD 35 / MYR 100')+
          (item.hours.length===1?' · '+item.hours[0]+local(' h',' 小时'):'')+
          (item.id==='quantum-hypnosis'?local(' · Total USD 105 / MYR 300',' · 总计 USD 105 / MYR 300'):'');
        card.append(title,make('p',local(item.desc,item.zhdesc)),make('strong',price));
        const badge=make('span');badge.innerHTML=icon(categories.findIndex(x=>x[0]===id));
        const action=make('a',item.unit==='quote'?local('Request a quote','申请报价'):local('Request an appointment','申请预约'),'cx-button');
        link.href+='&locale='+local('en','zh-Hans');action.href=link.href;card.prepend(badge);card.append(action);
        grid.append(card);
      }
      group.append(grid);
      if(id==='estate'){
        const free=make('a',local('Free Will Preparation · self-service, no appointment','免费遗嘱准备 · 自助使用，无需预约'));
        free.href=freeWill;group.append(free);
      }
      content.append(group);
    }
    const referrals=make('section',null,'cx-card cx-stack');
    referrals.append(make('h2',local('Professional referrals','专业转介')),
      make('p',local('Ask about availability first. Contact details and records are never sent automatically.',
      '请先查询转介是否可用。系统不会自动发送联系方式或资料。')));
    const list=make('ul');
    for(const ref of references){
      const row=make('li'),link=make('a',local(ref.en,ref.zh));
      link.href='mailto:getphios.cs@gmail.com?subject='+encodeURIComponent(local('Referral enquiry · ','转介查询 · ')+link.textContent);
      row.append(link);list.append(row);
    }
    referrals.append(list);content.append(referrals);
    directory.replaceChildren(content);apply();
  }
  draw();
  new MutationObserver(draw).observe(document.documentElement,{attributes:true,attributeFilter:['lang']});
}
const journey=document.querySelector('[data-professional-journey]');
if(journey){
  const output=journey.querySelector('[role=status]');
  let epoch=0;
  function clear(){epoch++;output.replaceChildren();}
  for(const event of ['pagehide','phios:account-logout'])window.addEventListener(event,clear);
  document.addEventListener('visibilitychange',()=>{if(document.hidden)clear();});
  for(const button of journey.querySelectorAll('[data-reality-target]')){
    button.onclick=()=>{
      const tab=document.querySelector('[data-cx-tab="'+button.dataset.realityTarget+'"]');
      clear();
      if(!tab||tab.disabled){output.textContent=local('This view is currently unavailable.','当前视图尚不可用。');return;}
      tab.click();tab.scrollIntoView({block:'center'});tab.focus({preventScroll:true});
    };
  }
  journey.querySelector('[data-load-journey]').onclick=async()=>{
    clear();
    const id=epoch;
    output.textContent=local('Loading…','读取中…');
    try{
      const results=await Promise.all(['/api/account-appointment-requests','/api/account-reports'].map(async path=>{
        const response=await fetch(path,{cache:'no-store',credentials:'same-origin'});
        if(!response.ok)throw Error();
        const data=await response.json();
        if(!data.ok)throw Error();
        return data;
      }));
      if(id!==epoch)return;
      const list=make('ul');
      for(const r of results[0].requests){
        const s=catalog.find(item=>item.id===r.terms?.serviceId);
        list.append(make('li',[s?local(s.en,s.zh):r.serviceType,r.status,r.createdAt].join(' · ')));
      }
      for(const report of results[1].reports){
        if(report.releaseStatus==='ACTIVE'&&!report.acceptanceFixture)
          list.append(make('li',[local('Report','报告'),report.reportId,report.releasedAt].join(' · ')));
      }
      output.replaceChildren(list.childElementCount?list:local('No requests or released reports.','暂无申请或已发布报告。'));
    }catch{
      if(id===epoch)output.textContent=local('Records unavailable. Check your sign-in and retry.','无法读取记录，请确认登录状态后重试。');
    }
  };
}
const form=document.querySelector('[data-appointment-request-form]');
if(form){
  const status=form.querySelector('[role="status"]'),list=document.querySelector('[data-appointment-request-list]');
  const zh=()=>document.documentElement.lang.startsWith('zh');
  const message=(en,cn)=>{status.textContent=zh()?cn:en;};
  const fields=form.elements,choose=fields.serviceType,units=fields.quantity;
  const current=()=>catalog.find(item=>item.id===choose.value);
  const copy=(en,cn)=>zh()?cn:en;
  const type=()=>choose.value==='financial-consultation'?'financial_discovery_meeting':
    ['family-legacy','professional-will-writing'].includes(choose.value)?'estate_planning_preparation':'professional_runtime_consultation';
  const quote=()=>current().unit==='quote'||fields.privateGroup.checked;
  const requested=new URLSearchParams(location.search).get('service');
  if(catalog.some(item=>item.id===requested))choose.value=requested;
  fields.language.value=zh()?'zh-Hans':'en';
  function showField(selector,visible){
    const label=form.querySelector(selector);
    label.hidden=!visible;
    label.querySelector('input,select').disabled=!visible;
    if(visible)label.style.removeProperty('display');
    else label.style.setProperty('display','none','important');
  }
  const review=make('section',null,'r6-review');
  const timeLabel=make('label',copy('Preferred local time (optional)','首选当地时间（可选）'));
  const slot=make('input');slot.type='datetime-local';slot.className='cx-input';
  timeLabel.append(slot);fields.preferences.closest('label').before(timeLabel);
  form.querySelector('[type="submit"]').before(review);
  function summary(){
    const service=current();if(!service)return;
    const option=el=>el.selectedOptions?.[0]?.textContent||el.value;
    const info=[local(service.en,service.zh),form.querySelector('[data-estimate]').textContent,option(fields.modality),fields.country.value,option(fields.language),slot.value,fields.timezone.value].filter(Boolean);
    review.replaceChildren(make('strong',copy('Review your request','核对预约申请')),make('p',info.join(' · ')),make('p',copy('This is a request. Time and scope require confirmation. Nothing is paid or shared automatically.','这是预约申请。时间及范围仍待确认，不会自动付款或共享资料。')));
  }
  form.addEventListener('input',e=>{if(e.target.type!=='checkbox')fields.consent.checked=fields.retentionConsent.checked=false;summary();});
  form.addEventListener('change',summary);
  slot.onchange=()=>{
    if(slot.value){
      const at=new Date(slot.value);
      slot.setCustomValidity(at.getTime()<=Date.now()?copy('Choose a future time.','请选择未来时间。'):'');
    }else slot.setCustomValidity('');
    summary();
  };
  function estimate(){
    const item=current(),q=Number(units.value);
    showField('[data-units]',!quote());
    form.querySelector('[data-estimate]').textContent=quote()?copy('Quote after review','审核后报价'):
      copy('Estimate','预计费用')+' · USD '+item.usd*q+' / MYR '+item.myr*q+
      (item.unit==='participant'?copy(' · 120 minutes',' · 120 分钟'):'');
    summary();
  }
  function details(reset){
    const item=current(),group=item.unit==='participant',practice=['reiki','quantum-hypnosis'].includes(item.id);
    if(reset){
      fields.privateGroup.checked=fields.adultConsent.checked=fields.consent.checked=fields.retentionConsent.checked=false;
      units.replaceChildren(...(group?[1,2,3,4,5,6]:item.hours).map(n=>new Option(String(n),String(n))));
      if(item.unit==='hour')units.value=String(item.recommended);
    }
    const info=form.querySelector('[data-service-info]');
    info.replaceChildren(...[copy(item.desc,item.zhdesc),copy(item.scope,item.zhs)].map(text=>{
      const p=document.createElement('p');p.textContent=text;return p;
    }));
    form.querySelector('[data-units] span').textContent=group?copy('Participants','人数'):copy('Hours','小时');
    showField('[data-business-scope]',item.id==='business-organisation');
    showField('[data-private]',group);
    showField('[data-practice]',practice);
    fields.adultConsent.required=practice;
    const online=fields.modality.querySelector('[value=ONLINE]');
    if(online.disabled&&item.id!=='quantum-hypnosis')fields.modality.value='ONLINE';
    online.disabled=item.id==='quantum-hypnosis';
    if(item.id==='quantum-hypnosis')fields.modality.value='IN_PERSON';
    estimate();
  }
  form.addEventListener('change',event=>{
    if(!['consent','retentionConsent','adultConsent'].includes(event.target.name)){
      fields.consent.checked=fields.retentionConsent.checked=false;
    }
  });
  choose.onchange=()=>details(true);
  units.onchange=fields.privateGroup.onchange=estimate;
  details(true);
  new MutationObserver(()=>details(false)).observe(document.documentElement,{attributes:true,attributeFilter:['lang']});
  let token=crypto.randomUUID(),expiresAt=new Date(Date.now()+30*86400000).toISOString();
  form.elements.timezone.value=Intl.DateTimeFormat().resolvedOptions().timeZone;
  let generation=0;
  for(const event of ['phios:account-logout','pagehide'])window.addEventListener(event,()=>{
    generation++;token=crypto.randomUUID();expiresAt=new Date(Date.now()+30*86400000).toISOString();
    list.replaceChildren();form.reset();status.textContent='';details(true);
    fields.timezone.value=Intl.DateTimeFormat().resolvedOptions().timeZone;
  });
  window.addEventListener('pageshow',event=>{if(event.persisted)location.reload();});
  const render=request=>{
    const article=document.createElement('article');article.className='cx-card';
    const title=document.createElement('h3');title.textContent=Array.from(choose.options).find(o=>o.value===request.terms?.serviceId)?.textContent||request.serviceType;
    if(request.terms){
      const t=request.terms;
      title.textContent+=' · '+(t.estimateMinor?'USD '+t.estimateMinor.USD/100+' / MYR '+t.estimateMinor.MYR/100:copy('Quote','报价'));
    }
    const detail=document.createElement('p');detail.textContent=`${request.appointmentRequestId} · ${request.status} · ${request.createdAt}`;
    if(request.terms){
      const t=request.terms;
      detail.textContent+=' · '+[t.country,t.jurisdiction,t.businessScope,t.language,request.timezone,request.modality,
        t.durationMinutes?t.durationMinutes+copy(' min',' 分钟'):'',
        t.unit==='participant'?t.quantity+copy(' participants',' 人'):''].filter(Boolean).join(' · ');
    }
    const note=document.createElement('p');note.textContent=request.question;
    if(request.preferences)detail.textContent+=' · '+request.preferences;
    const reopen=document.createElement('button');reopen.type='button';reopen.className='cx-button';reopen.textContent=zh()?'重新读取申请':'Reopen request';
    reopen.onclick=async()=>{const id=++generation;try{const response=await fetch('/api/account-appointment-requests?id='+encodeURIComponent(request.appointmentRequestId));const body=await response.json();if(id!==generation)return;if(response.ok){list.replaceChildren();render(body.request);message('Request retrieved from your account.','已从账户重新读取申请。');}else{list.replaceChildren();message(body.code,body.code);}
    }catch{if(id!==generation)return;list.replaceChildren();message('Sign in again to reopen.','请重新登录后读取。');}};
    article.append(title,detail,note,reopen);article.style.overflowWrap='anywhere';list.append(article);
    if(['REQUESTED','RESCHEDULE_REQUESTED'].includes(request.status)&&!request.confirmed&&!request.scheduledStart){
      const controls=make('details');
      controls.append(make('summary',copy('Change or withdraw request','更改或撤回申请')));
      const label=make('label',copy('New preferred times in ','新的意向时间，时区为 ')+request.timezone);
      const preferences=make('textarea');preferences.maxLength=500;label.append(preferences);
      const confirmLabel=make('label',copy('I confirm this change to my pending request.','我确认更改这项待处理申请。'));
      const acknowledged=make('input');acknowledged.type='checkbox';confirmLabel.prepend(acknowledged);
      controls.append(label,confirmLabel);
      for(const action of ['reschedule','cancel']){
        const button=make('button',action==='cancel'?copy('Withdraw request','撤回申请'):copy('Request new times','申请改期'),'cx-button');
        button.type='button';
        button.onclick=async()=>{
          if(!acknowledged.checked||(action==='reschedule'&&!preferences.value.trim())){
            message('Confirm the change and enter times for a reschedule.','请确认更改，改期时须填写意向时间。');return;
          }
          const id=++generation;
          acknowledged.checked=false;
          try{
            const response=await fetch('/api/account-appointment-requests',{method:'POST',headers:{'Content-Type':'application/json'},
              body:JSON.stringify({action,appointmentRequestId:request.appointmentRequestId,version:request.version,
                acknowledged:true,...(action==='reschedule'?{preferences:preferences.value}:{})})});
            const body=await response.json();
            if(id!==generation)return;
            if(!response.ok)throw Error();
            list.replaceChildren();render(body.request);
            message(action==='cancel'?'Request withdrawn.':'New times requested. Await confirmation.',
              action==='cancel'?'申请已撤回。':'已申请改期，请等待确认。');
          }catch{
            if(id!==generation)return;
            list.replaceChildren();message('Reload your requests to check the current status.','请重新读取申请以核对状态。');
          }
        };
        controls.append(button);
      }
      article.append(controls);
    }
    if(request.status!=='CANCELLED')installNavigationHandoff(article,{productFamily:'APPOINTMENT',objectId:request.appointmentRequestId});
  };
  form.addEventListener('submit',async event=>{
    event.preventDefault();slot.onchange();if(!form.reportValidity())return;
    if([slot.value,fields.preferences.value].filter(Boolean).join(' · ').length>500){message('Shorten your time preferences.','请缩短时间偏好说明。');return;}
    const button=form.querySelector('[type="submit"]');button.disabled=true;const id=++generation;
    try{
      const response=await fetch('/api/account-appointment-requests',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({serviceType:type(),serviceId:choose.value,termsVersion:'R4.1',jurisdiction:fields.jurisdiction.value,
        ...(choose.value==='business-organisation'?{businessScope:fields.businessScope.value}:{}),
        quantity:quote()?null:Number(units.value),privateGroup:fields.privateGroup.checked,
        country:fields.country.value.toUpperCase(),language:fields.language.value,adultConsent:fields.adultConsent.checked,
        question:form.elements.question.value,timezone:form.elements.timezone.value,preferences:[slot.value,form.elements.preferences.value].filter(Boolean).join(' · '),modality:form.elements.modality.value,consent:form.elements.consent.checked,retentionConsent:form.elements.retentionConsent.checked,requestToken:token,expiresAt})});
      const body=await response.json();if(id!==generation)return;if(!response.ok){list.replaceChildren();message(response.status===401?'Sign in to save a request.':response.status===503?'Account request storage is not enabled in this environment.':body.code,response.status===401?'请登录后保存申请。':response.status===503?'本环境尚未启用账户申请存储。':body.code);return;}
      token=crypto.randomUUID();expiresAt=new Date(Date.now()+30*86400000).toISOString();
      fields.consent.checked=fields.retentionConsent.checked=fields.adultConsent.checked=false;
      list.replaceChildren();render(body.request);message('Request saved. Availability and confirmation require review.','申请已保存。可预约时间与确认仍需审核。');
    }catch{if(id!==generation)return;message('Could not confirm saving. Reopen your account requests before retrying.','无法确认保存结果。重试前请先重新读取账户申请。');}finally{button.disabled=false;}
  });
  document.querySelector('[data-appointment-load]').addEventListener('click',async()=>{const id=++generation;list.replaceChildren();try{const response=await fetch('/api/account-appointment-requests');const body=await response.json();if(id!==generation)return;if(!response.ok){message(body.code,body.code);return;}list.replaceChildren();body.requests.forEach(render);if(!body.requests.length){message('No saved requests.','暂无已保存申请。');return;}message('Saved account requests loaded.','已读取账户申请。');}catch{if(id!==generation)return;message('Could not load account requests.','暂时无法读取账户申请。');}});
}
