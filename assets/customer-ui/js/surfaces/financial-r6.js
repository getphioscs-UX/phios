import {tr,esc,reRenderOnLocale} from './runtime-ui.js';
const style=document.createElement('link');style.rel='stylesheet';style.href=new URL('./financial-r6.css',import.meta.url).href;document.head.append(style);
const paths=[
'M3 9h18v12H3zM5 9V5l12-3v7M15 13h6v4h-6z',
'M3 20h18M5 16v-4m6 4V8m6 8V4M4 8l6-5 4 2 6-3',
'M4 21V5h10v16M14 10h6v11M7 9h3m-3 4h3m-3 4h3M2 21h20',
'M3 11l9-8 9 8M5 10v11h14V10M12 18l-3-3a2 2 0 013-3 2 2 0 013 3z',
'M3 6h18v15H3zM3 11h18M7 3v5m10-5v5M7 15h3m4 0h3',
'M3 7h18l-4-4M21 17H3l4 4',
'M4 4h16v16H4zM8 9h8M8 14h3m3 0h2',
'M12 3a9 9 0 1 0 9 9h-9zM15 2v7h7a9 9 0 0 0-7-7z',
'M5 3h14v18l-4-2-3 2-3-2-4 2zM9 8h6m-6 4h6m-6 4h3',
'M12 6Q6 3 2 5v14q5-2 10 1 5-3 10-1V5q-4-2-10 1v14'
];
export const icon=i=>'<span class="r6-icon" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="'+paths[i%paths.length]+'"/></svg></span>';
const overview=[
 ['financial-records','My everyday finances','我的日常财务','Track money in, money out and what is due.','看清收支，安排每笔固定付款。'],
 ['financial-preparation','Understand my finances','理解我的财务','Start with a free snapshot or review a full report.','从免费快照开始，按需查看完整报告。'],
 ['business-services','Business finances & operations','企业财务与经营分析','Review cash flow and trading periods separately.','单独分析企业现金流与经营周期。'],
 ['estate-planning','Will & family legacy','遗嘱与家庭传承','Prepare a free draft for professional review.','免费整理意愿，下载草稿供专业复核。']
];
const areas=[
 ['financial-records','Monthly overview','月度概览','SUMMARY'],
 ['money-log','Income & spending','收支记录','EXPENSE'],
 ['fixed-payments','Fixed payments','固定付款','PLAN'],
 ['assets-goals','Assets & goals','资产与目标','LIQUID'],
 ['receipts-tax','Receipts & tax','收据与报税','EXPENSE'],
 ['financial-learning','Financial learning','财务学习','']
];
function cards(data,offset){
 return data.map(([hash,en,zh,desc,cn],i)=>'<a href="#'+hash+'" class="r6-tile">'+icon(i+offset)+'<strong>'+esc(tr(en,zh))+'</strong>'+(cn?'<small>'+esc(tr(desc,cn))+'</small>':'')+'</a>').join('');
}
export function installR6(main,nav,records,groups){
 const intro=document.createElement('section'),tasks=document.createElement('section'),tools=main.querySelector('#financial-tools'),note=document.createElement('div');
 intro.id='finance-overview';intro.className=tasks.className='cx-container r6-zone';tasks.id='daily-finances';
 nav.after(intro,tasks);tasks.append(note);
 const grid=document.createElement('div');grid.className='r6-grid r6-daily';tasks.prepend(grid);
 groups.overview=[intro];groups.everyday.push(tasks,tools);
 const hero=main.querySelector('.cx-p1-hero');
 const oldNav=main.querySelector('#everyday-finance-tasks');if(oldNav)groups.reports.push(oldNav);
 tasks.after(groups.will[0]);
 const top=hero.nextElementSibling;
 for(const section of main.querySelectorAll(':scope > section')){
  if(section===hero||section===top||Object.values(groups).flat().some(x=>x===section||section.contains(x)))continue;
  if(section.querySelector('#financial-preparation,[data-cx-financial-form]'))continue;
  if(section.classList.contains('cx-section--tight')||section.classList.contains('pis-editorial'))groups.reports.push(section);
 }
 let area=0;
 function render(){
  intro.innerHTML='<h2>'+tr('Manage today. Prepare for tomorrow.','管理当下，准备未来。')+'</h2><div class="r6-grid">'+cards(overview,0)+'</div>';
  grid.innerHTML=cards(areas,4);grid.querySelectorAll('a').forEach((a,i)=>{if(i===area)a.setAttribute('aria-current','location');});
  const hints=[
   ['Choose a month and currency. A missing amount stays unknown.','选择月份与币种。未提供金额保持未知。'],
   ['Record actual transactions. Internal transfers stay separate.','记录实际收支。内部转账独立保留。'],
   ['A plan is not a payment. Record money paid only once.','付款计划并非实付。实际支出只记录一次。'],
   ['Choose a balance, liability or goal. Keep the date and currency.','按日期和币种整理资产、负债或目标。'],
   ['Review expenses against your receipts and export your records. Private receipt uploads and tax filing are unavailable.','用收据核对支出并导出记录。私人收据上传与报税尚未开放。'],
   ['Explore money, planning and family decisions.','了解财务、规划与家庭决策。']
  ];
  note.innerHTML='<h3>'+tr(...areas[area].slice(1,3))+'</h3><p>'+tr(...hints[area])+'</p>'+(area===5?'<a class="cx-button" href="/knowledge/articles/?locale='+tr('en','zh-Hans')+'">'+tr('Read articles','阅读文章')+'</a>':'');
 }
 function sync(reset){
  if(!records.isConnected)return;
  records.hidden=area===5;
  if(tools)tools.hidden=area!==2;
  const form=records.querySelector('[data-record-form]');
  if(!form)return;
  const labels=['entries summaries','entries','plans','balances goals','entries',''];
  for(const row of records.querySelectorAll('tbody tr')){
   const group=row.querySelector('[data-edit]')?.dataset.group;
   const skip=!!(group&&area!==0&&!labels[area].split(' ').includes(group));
   row.dataset.outside=String(skip);row.hidden=skip;
  }
  const finder=records.querySelector('[data-r6-search]');if(finder)finder.value='';
  const kind=form.elements.kind;
  const supported=[['SUMMARY'],['INCOME','EXPENSE','TRANSFER'],['PLAN'],['LIQUID','INVESTMENT','PROPERTY','LIABILITY','GOAL'],['EXPENSE']];
  for(const option of kind.options)option.hidden=!!(supported[area]&&!supported[area].includes(option.value)&&!form.elements.label.value);
  const income=form.elements.income.closest('label');if(income)income.hidden=area!==0&&!form.elements.label.value;
  const category=form.elements.category.closest('label');if(category)category.hidden=area!==1&&area!==4&&!form.elements.label.value;
  form.hidden=area===4&&!form.elements.label.value;
  if(reset&&areas[area][3]&&!form.querySelector('[name=label]').value)form.elements.kind.value=areas[area][3];
  for(const key of ['[data-year-history]','[data-snapshot]','[data-record-snapshot]']){const el=records.querySelector(key);if(el)el.hidden=area!==0&&area!==4;}
  const table=records.querySelector('table');
  if(table&&!records.querySelector('[data-r6-search]')){
   const search=document.createElement('input');search.type='search';search.dataset.r6Search='';search.placeholder=tr('Find a record','搜索记录');search.setAttribute('aria-label',search.placeholder);search.className='cx-input';table.parentElement.before(search);
   search.oninput=()=>{for(const row of table.querySelectorAll('tbody tr'))row.hidden=row.dataset.outside==='true'||!row.textContent.toLowerCase().includes(search.value.trim().toLowerCase());};
  }
 }
 records.addEventListener('click',event=>{
  if(event.target.closest('[data-edit]'))queueMicrotask(()=>sync(false));
 });
 new MutationObserver(()=>sync(true)).observe(records,{childList:true});
 reRenderOnLocale(render);
 return hash=>{
  const index=areas.findIndex(x=>x[0]===hash);
  const tool=tools?.contains(document.getElementById(hash));
  area=tool?2:Math.max(0,index);
  render();sync(true);return index>=0||hash==='daily-finances';
 };
}
