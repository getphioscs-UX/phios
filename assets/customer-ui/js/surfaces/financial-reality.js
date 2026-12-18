import {installBusinessFinancialReview} from './business-financial-review.js';
import {installFinancialWorkspaceNavigation} from './financial-workspace-navigation.js';
import {installSecureDrafts,getSecureDraft} from './secure-drafts.js';
import {installRecordedFinancialData} from './financial-recorded-data.js';
import {installFinancialTools} from './financial-tools.js';
import {installFinancialPreparationActions} from './financial-preparation-actions.js';
import {hydrateCustomerAssets} from '../assets.js';
import {addReportPrintButton} from './financial-report-print.js';
import {installEstatePlanning} from './estate-planning.js';
import {installFinancialInventory,renderFinancialNavigation} from './financial-inventory.js';
import {arr,esc,locale,money,postJson,reRenderOnLocale,setStatus,tr,valueText} from './runtime-ui.js';
import {handoffToMyReality} from '../handoff.js';
let view=null;
let intakeStage=0;
let resultTab='overview';
function sourceSnapshotCopy(){const source=view?.sourceEvidence;return source?.sourceKind==='SAVED_INTAKE'?tr(`Calculated from saved version ${source.version}. Your saved source was not changed.`,`根据已保存版本 ${source.version} 计算，没有改写已保存来源。`):tr('This snapshot is temporary unless you explicitly continue it elsewhere.','这个快照是临时的，除非你明确选择把它继续带入其他地方。');}
function financialDisplay(item,currency,{monetary=false}={}){const v=item.value;if(v===null||v===undefined)return tr('Unknown','未知');const moneyValue=n=>item.unit===currency||monetary?money(n,currency):String(n);const value=v&&typeof v==='object'&&Number.isFinite(v.min)&&Number.isFinite(v.max)?`${moneyValue(v.min)} – ${moneyValue(v.max)}`:typeof v==='number'?moneyValue(v):valueText(v);return (item.representation==='APPROXIMATE'?tr('Approximately ','约 '):'')+value+(item.unit==='months'?' '+tr('months','个月'):item.unit==='ratio'?' '+tr('ratio (0–1)','比率（0–1）'):'');}
const empty=message=>`<div class="cx-p1-empty">${esc(message)}</div>`;
const evidenceLabel=state=>({REPORTED:tr('Reported','已申报'),VERIFIED:tr('Verified','已验证'),ASSUMED:tr('Assumed','假设'),MISSING:tr('Missing','缺失'),OUTDATED:tr('Outdated','已过时')})[String(state||'MISSING').toUpperCase()]||tr('Reported','已申报');
const findingTypeLabel=type=>({STRENGTH:tr('Strength','优势'),SURPLUS:tr('Strength','优势'),GAP:tr('Gap','缺口'),CONCENTRATION:tr('Exposure','暴露'),EXPOSURE:tr('Exposure','暴露'),DEPENDENCY:tr('Dependency','依赖'),MISMATCH:tr('Mismatch','不匹配'),CONTRADICTION:tr('Mismatch','不匹配'),SHORTFALL:tr('Shortfall','不足'),MISSING_EVIDENCE:tr('Missing evidence','缺少证据'),UNKNOWN:tr('Unknown','未知'),TREND:tr('Trend','趋势'),SCENARIO_SENSITIVITY:tr('Scenario sensitivity','情境敏感度')})[String(type||'UNKNOWN').toUpperCase()]||tr('Finding','发现');
function rows(items,currency,{monetary=true}={}){return arr(items).length?`<table class="cx-p1-financial-table"><thead><tr><th>${esc(tr('Item','项目'))}</th><th>${esc(tr('Value','数值'))}</th><th>${esc(tr('Status','状态'))}</th></tr></thead><tbody>${items.map(i=>`<tr><td>${esc(i.label)}</td><td>${esc(financialDisplay(i,currency,{monetary}))}</td><td><span class="cx-p1-evidence-badge" data-state="${esc(i.evidenceState||'MISSING')}">${esc(evidenceLabel(i.evidenceState))}</span></td></tr>`).join('')}</tbody></table>`:empty(tr('No item is available.','没有可用项目。'))}
function textItems(items){return arr(items).length?`<ul class="cx-p1-list">${items.map(item=>`<li>${esc(item?.label||item?.summary||item)}</li>`).join('')}</ul>`:empty(tr('Nothing has been established here yet.','这里尚未建立内容。'))}
function overviewCopy(){const overview=view?.overview||{},strength=arr(overview.strengths)[0],attention=arr(overview.attention)[0],where=overview.whereYouAre||{},currency=view?.snapshot?.baseCurrency||'';const whereText=where.asOfDate?`${where.asOfDate}${currency?` · ${currency}`:''}${typeof where.netWorth==='number'?` · ${tr('Net worth','净资产')} ${money(where.netWorth,currency)}`:''}`:tr('No dated position has been established.','尚未建立有日期的财务位置。');const strongText=strength?.summary||tr('No explicit strength finding was established from the current analysis.','当前分析没有建立明确的优势发现。');const attentionText=attention?.summary||tr('No explicit gap, exposure, dependency, mismatch or shortfall was established.','当前没有建立明确的缺口、暴露、依赖、不匹配或不足。');const unknownCount=Number(overview.unknownCount||0);const unknownText=unknownCount?tr(`${unknownCount} open or missing item${unknownCount===1?'':'s'} remain visible.`,`${unknownCount} 项开放或缺失内容仍保持可见。`):tr('No explicit missing item was counted in this temporary view.','这个临时视图没有计入明确缺失项。');return [[tr('Where you are','你在哪里'),whereText],[tr('What is strong','什么较稳固'),strongText],[tr('What requires attention','什么需要留意'),attentionText],[tr('What is unknown','什么仍未知'),unknownText]]}
function renderOverview(){document.querySelector('[data-cx-financial-overview]').innerHTML=overviewCopy().map(([label,copy])=>`<article class="cx-r13-overview-card"><small>${esc(label)}</small><strong>${esc(copy)}</strong></article>`).join('')}
function renderCalculations(currency){const items=arr(view?.calculations).filter(item=>item.value!==null&&item.value!==undefined);document.querySelector('[data-cx-financial-calculations]').innerHTML=items.length?`<div class="cx-r13-metric-grid">${items.map(item=>`<details class="cx-r13-metric"><summary>${esc(item.label)}</summary><strong>${esc(financialDisplay(item,currency))}</strong><span class="cx-p1-evidence-badge">${esc(evidenceLabel(item.evidenceState))}</span><p class="cx-meta">${esc(tr('Calculated value from the information you provided. A calculation does not become a recommendation.','来自你提供的资料的计算值。计算不会自动变成建议。'))}</p></details>`).join('')}</div>`:empty(tr('No calculated value is available from the current input.','当前输入没有可用的计算值。'))}
function renderFindings(){const items=arr(view?.findings);document.querySelector('[data-cx-financial-findings]').innerHTML=items.length?`<div class="cx-r13-finding-list">${items.map(f=>`<article class="cx-r13-finding"><div class="cx-r13-finding__meta"><span class="cx-p1-evidence-badge">${esc(findingTypeLabel(f.findingType))}</span><span class="cx-meta">${esc(f.domain||'')}</span><span class="cx-p1-evidence-badge">${esc(evidenceLabel(f.evidenceState))}</span></div><strong>${esc(f.summary||f.findingCode)}</strong>${f.confidence?`<p class="cx-meta">${esc(tr('Confidence','置信度'))}: ${esc(f.confidence)}</p>`:''}${arr(f.limitations).length?`<ul class="cx-p1-list">${f.limitations.map(x=>`<li>${esc(x)}</li>`).join('')}</ul>`:''}</article>`).join('')}</div>`:empty(tr('No additional structural finding was produced from the current input. This does not mean the financial situation is complete or risk-free.','当前输入没有产生额外结构性发现。这不代表财务状况已经完整或没有风险。'))}
function planningBlock(label,section){return `<section class="cx-r13-boundary-card"><h3>${esc(label)}</h3>${section?.state&&section.state!=='NOT_CREATED_BY_ADAPTER'?textItems(section.items):empty(tr('Not established by the current confirmed plan.','当前已确认的规划尚未建立这一项。'))}</section>`}
function renderPlanning(){const p=view?.planning||{};const node=document.querySelector('[data-cx-financial-planning]');if(p.state==='NOT_ESTABLISHED'||!p.state){node.innerHTML=`<div class="cx-r13-boundary-card"><h3>${esc(tr('Planning has not been established','规划尚未建立'))}</h3><p>${esc(tr('This temporary Financial Reality can show facts, calculations and bounded findings. It will not turn those results into priorities, planning options or an action sequence unless a confirmed plan supplies them.','这个临时 Financial Reality 可以显示事实、计算与边界化发现；除非已确认的规划真正提供，否则不会把这些结果自动变成优先级、规划选项或行动顺序。'))}</p></div>`;return}node.innerHTML=`<div class="cx-r13-planning-grid">${planningBlock(tr('Priorities','优先级'),p.priorities)}${planningBlock(tr('Planning options','规划选项'),p.options)}${planningBlock(tr('Action sequence','行动顺序'),p.actionSequence)}${planningBlock(tr('Assumptions','假设'),p.assumptions)}</div>`}
function renderReview(){const layers=view?.authorityLayers||{};document.querySelector('[data-cx-financial-layers]').innerHTML=[['systemAnalysis',tr('System analysis','系统分析'),tr('Bounded system findings may appear here. They are not professional judgment.','这里可以出现有边界的系统发现，但它们不是专业判断。')],['professionalReview',tr('Professional review','专业复核'),tr('Only an attributable professional review can establish this layer.','只有可归属的专业人士复核才能建立这一层。')],['professionalRecommendation',tr('Professional recommendation','专业建议'),tr('A recommendation can only come from the professional authority, never from this customer page.','专业建议只能来自专业权威，本客户页面不会自行产生。')]].map(([key,label,copy])=>`<article class="cx-p1-layer" data-state="${layers[key]?.present?'active':'inactive'}"><small>${esc(layers[key]?.present?tr('Present','已建立'):tr('Not established','尚未建立'))}</small><strong>${esc(label)}</strong><p>${esc(copy)}</p></article>`).join('')}
function renderReport(){const r=view?.report||{};const node=document.querySelector('[data-cx-financial-report]');if(r.state==='RELEASED'){node.innerHTML=`<article class="cx-r13-boundary-card"><h3>${esc(r.title||tr('Released Financial Report','已发布财务报告'))}</h3><p class="cx-meta">${esc([r.version,r.date].filter(Boolean).join(' · '))}</p>${r.href?`<a class="cx-button" href="${esc(r.href)}">${esc(tr('Open released report','打开已发布报告'))}</a>`:''}</article>`;return}node.innerHTML=`<div class="cx-r13-boundary-card"><h3>${esc(tr('No released report is attached to this view','这个视图尚未连接已发布报告'))}</h3><p>${esc(tr('Financial reports are assembled and released through the report preparation and review process. This page does not compose a report from the visible numbers.','财务报告必须经过报告整理与审核流程进行组装与发布；本页不会根据可见数字自行拼出报告。'))}</p></div>`}
function renderDetails(currency){document.querySelector('[data-cx-financial-household]').innerHTML=rows(view.household,currency,{monetary:false});document.querySelector('[data-cx-financial-assets]').innerHTML=rows(view.assets,currency);document.querySelector('[data-cx-financial-liabilities]').innerHTML=rows(view.liabilities,currency);document.querySelector('[data-cx-financial-protection]').innerHTML=rows(view.protection,currency,{monetary:false});document.querySelector('[data-cx-financial-goals]').innerHTML=`<div class="cx-stack"><h4>${esc(tr('Goals','目标'))}</h4>${rows(view.goals,currency,{monetary:false})}<h4>${esc(tr('Constraints','限制'))}</h4>${rows(view.constraints,currency,{monetary:false})}</div>`;document.querySelector('[data-cx-financial-documents]').innerHTML=`<div class="cx-stack"><h4>${esc(tr('Documents','文件'))}</h4>${rows(view.documents,currency,{monetary:false})}<h4>${esc(tr('Unknowns','未知项'))}</h4>${rows(view.unknowns,currency,{monetary:false})}</div>`}
function setResultTab(id){resultTab=id;document.querySelectorAll('[data-cx-financial-result-tab]').forEach(button=>button.setAttribute('aria-selected',String(button.dataset.cxFinancialResultTab===id)));document.querySelectorAll('[data-cx-financial-result-panel]').forEach(panel=>{panel.hidden=panel.dataset.cxFinancialResultPanel!==id})}
function render(){if(!view)return;const currency=view?.snapshot?.baseCurrency||'';document.querySelector('[data-cx-financial-results]').hidden=false;renderOverview();document.querySelector('[data-cx-financial-position]').innerHTML=`<div class="cx-p1-callout"><strong>${esc(`${view?.snapshot?.asOfDate||'—'}${currency?` · ${currency}`:''}`)}</strong><p>${esc(sourceSnapshotCopy())}</p></div><div class="cx-p1-divider"></div>${rows(view.currentPosition,currency)}`;document.querySelector('[data-cx-financial-cashflow]').innerHTML=rows(view.cashflow,currency,{monetary:false});renderCalculations(currency);renderFindings();renderPlanning();renderReview();renderReport();if(view.navigation)document.querySelector('[data-cx-financial-report]').insertAdjacentHTML('beforeend',renderFinancialNavigation(view.navigation));hydrateCustomerAssets(document.querySelector('[data-cx-financial-report]'));addReportPrintButton(document.querySelector('[data-cx-financial-report]'));renderDetails(currency);document.querySelector('[data-cx-financial-handoff]').disabled=!view?.handoff?.available;setResultTab(resultTab)}
function localDate(){const d=new Date(),pad=value=>String(value).padStart(2,'0');return `${d.getFullYear()}-${pad(d.getMonth()+1)}-${pad(d.getDate())}`}
function currentStageNode(){return document.querySelector(`[data-cx-financial-stage-index="${intakeStage}"]`)}
document.addEventListener('phios:financial-stage-request',event=>{const index=event.detail?.index;if(Number.isInteger(index)&&index>=0&&index<=8)setIntakeStage(index,{focus:false});});
function stageCanAdvance(){const stage=currentStageNode();if(!stage)return true;for(const field of stage.querySelectorAll('input,select,textarea'))if(!field.checkValidity()){field.reportValidity();return false}return true}
function setIntakeStage(index,{focus=true}={}){const stages=[...document.querySelectorAll('[data-cx-financial-stage-index]')];intakeStage=Math.max(0,Math.min(stages.length-1,index));stages.forEach((stage,i)=>{stage.hidden=i!==intakeStage});document.querySelectorAll('[data-cx-financial-stage-go]').forEach(button=>button.setAttribute('aria-current',button.dataset.cxFinancialStageGo===String(intakeStage)?'step':'false'));const prev=document.querySelector('[data-cx-financial-stage-prev]'),next=document.querySelector('[data-cx-financial-stage-next]'),submit=document.querySelector('[data-cx-financial-submit]');if(prev)prev.disabled=intakeStage===0;if(next)next.hidden=intakeStage===stages.length-1;if(submit)submit.hidden=intakeStage!==stages.length-1;const status=document.querySelector('[data-cx-financial-stage-status]');if(status)status.textContent=tr(`Step ${intakeStage+1} of ${stages.length}`,`第 ${intakeStage+1} / ${stages.length} 步`);if(focus)currentStageNode()?.querySelector('input,select,textarea')?.focus()}
function installStatementRows(form, readInventory){
  let rows=[], applied=false, generation=0;
  const panel=document.createElement('fieldset');
  panel.className='cx-p1-fields';
  form.prepend(panel);
  panel.innerHTML='<legend></legend><p data-format></p><label data-date><span></span><input type="date"></label><label data-amount><span></span><input type="text" inputmode="decimal"></label><button type="button" data-add></button><label data-import><span></span><input type="file" accept=".csv,text/csv"></label><ol></ol><button type="button" data-apply></button><p role="status"></p>';
  const find=selector=>panel.querySelector(selector);
  const notice=(en,zh)=>{find('[role=status]').textContent=tr(en,zh);};
  const amount=minor=>(minor/100).toFixed(2);
  const minor=value=>{
    if(!/^\d{1,8}(?:\.\d{1,2})?$/.test(value))throw Error('amount');
    const [whole,decimals='']=value.split('.');
    return Number(whole)*100+Number(decimals.padEnd(2,'0'));
  };
  const category=node=>node.value==='LOAN'?'CURRENT_LOAN':null;
  const sums=()=>rows.reduce((sum,row)=>({...sum,[row.category]:sum[row.category]+row.minor}),{LIVING:0,LOAN:0});
  function render(){
    find('legend').textContent=tr('Monthly transaction review','月度逐笔核对');
    find('[data-format]').textContent=tr('MYR only. Import a UTF-8 CSV with row_id,date,amount,category. Use YYYY-MM-DD, positive amounts, and LIVING or LOAN. Review before replacing monthly expenses.','仅限 MYR。导入 UTF-8 CSV，表头为 row_id,date,amount,category。日期格式 YYYY-MM-DD，金额为正数，分类填 LIVING 或 LOAN。核对后才替换月支出。');
    const labels={'[data-date] span':['Date','日期'],'[data-amount] span':['Amount (RM)','金额（RM）'],'[data-add]':['Add expense','记一笔支出'],'[data-import] span':['Import supported CSV','导入支持的 CSV'],'[data-apply]':['Use reviewed month','采用已核对的月份']};
    for(const [selector,text] of Object.entries(labels))find(selector).textContent=tr(...text);
    find('ol').replaceChildren(...rows.map((row,index)=>{
      const li=document.createElement('li'),select=document.createElement('select'),remove=document.createElement('button');
      const label=document.createElement('label');
      label.textContent=row.source+' '+row.id+' · '+row.date+' · RM'+amount(row.minor)+' · '+tr('original: ','原分类：')+row.originalCategory+' ';
      select.add(new Option(tr('Living expense','生活支出'),'LIVING'));
      select.add(new Option(tr('Repayment of current loan','现有贷款还款'),'LOAN'));
      select.value=row.category;label.append(select);
      select.addEventListener('change',()=>{row.category=select.value;row.loanRef=category(select);applied=false;render();});
      remove.type='button';remove.textContent=tr('Remove','移除');
      remove.addEventListener('click',()=>{rows.splice(index,1);applied=false;render();});
      li.append(label,remove);return li;
    }));
    if(rows.length){
      const sum=sums(),total=amount(sum.LIVING+sum.LOAN);
      notice('Reviewed rows: RM'+total+' outflow, including RM'+amount(sum.LOAN)+' loan repayment'+(applied?' · applied':''),'逐笔流出 RM'+total+'，其中还贷 RM'+amount(sum.LOAN)+(applied?' · 已采用':''));
    }else notice('No rows added.','尚无逐笔记录。');
  }
  function makeRow(source,id,date,value,kind){
    const n=minor(value);
    if(!/^[A-Za-z0-9_-]{1,48}$/.test(id)||!/^\d{4}-\d\d-\d\d$/.test(date)||new Date(date).toJSON()?.slice(0,10)!==date||n<=0||!['LIVING','LOAN'].includes(kind))throw Error('row');
    return {source,id,date,minor:n,originalCategory:kind,category:kind,loanRef:kind==='LOAN'?'CURRENT_LOAN':null};
  }
  function merge(batch){
    const merged=new Map(rows.map(row=>[row.source+':'+row.id,row]));
    for(const row of batch){
      const key=row.source+':'+row.id,old=merged.get(key);
      if(old&&(old.date!==row.date||old.minor!==row.minor))throw Error('duplicate');
      if(!old)merged.set(key,row);
    }
    if(merged.size>100)throw Error('limit');
    rows=[...merged.values()];applied=false;render();
  }
  find('[data-add]').onclick=()=>{
    try{merge([makeRow('MANUAL',crypto.randomUUID(),find('[data-date] input').value,find('[data-amount] input').value.trim(),'LIVING')]);find('[data-amount] input').value='';}
    catch{notice('Enter a valid date and positive amount. Up to 100 rows can be reviewed.','请输入有效日期和正金额。最多可核对 100 行。');}
  };
  find('[data-import] input').onchange=async event=>{
    const {files}=event.target, file=files[0], epoch=++generation;
    try{
      if(!file||file.size>24000)throw Error('size');
      const lines=new TextDecoder('utf-8',{fatal:true}).decode(await file.arrayBuffer()).trimEnd().split(/\r?\n/);
      if(epoch!==generation)return;
      if(lines.shift()!=='row_id,date,amount,category'||!lines.length||lines.length>100)throw Error('format');
      merge(lines.map(line=>{const columns=line.split(',');if(columns.length!==4)throw Error('columns');return makeRow('CSV',...columns);}));
    }catch{if(epoch===generation)notice('The CSV could not be imported. Check the supported header, row IDs, dates, amounts and categories.','无法导入。请核对支持的表头、行 ID、日期、金额和分类。');}
    finally{if(epoch===generation)event.target.value='';}
  };
  const ready=()=>{
    const {asOfDate,baseCurrency,monthlyDebtRepayment,liabilities}=form.elements;
    const sum=sums(),inventory=readInventory();
    const subjectOnly=!inventory||(inventory.people?.length===1&&Object.entries(inventory).every(([group,items])=>group==='people'||group==='disclosure'||(Array.isArray(items)&&!items.length)));
    return rows.length>0&&baseCurrency.value==='MYR'&&!!asOfDate.value&&subjectOnly&&
      rows.every(row=>row.date.slice(0,7)===asOfDate.value.slice(0,7)&&row.date<=asOfDate.value)&&
      sum.LOAN===minor(monthlyDebtRepayment?.value||'0')&&(!sum.LOAN||Number(liabilities.value)>0);
  };
  find('[data-apply]').onclick=()=>{
    try{
      if(!ready())throw Error('scope');
      form.elements.monthlyExpenses.value=amount(sums().LIVING);applied=true;render();
    }catch{notice('Check the MYR month, existing loan amount and repayment. Keep only your own person row if you use the structured form; other detailed rows cannot be combined with this reviewed month.','请核对 MYR 月份、已有贷款余额及月供。若使用详细表单，请只保留一条本人资料；其他清单记录不能与本次月度流水混用。');}
  };
  render();reRenderOnLocale(render);
  return {
    capture(){return rows.length?(applied?structuredClone(rows):[]):undefined;},
    hasRows(){return rows.length>0;},
    ready(){return !rows.length||(applied&&ready()&&minor(form.elements.monthlyExpenses.value)===sums().LIVING);},
    restore(value){
      generation++;rows=structuredClone(value||[]);applied=rows.length>0;
      for(const input of panel.querySelectorAll('input'))input.value='';
      render();
    }
  };
}

function boot(){const form=document.querySelector('[data-cx-financial-form]'),status=document.querySelector('[data-cx-financial-status]');const readInventory=installFinancialInventory(form);const recorded=installRecordedFinancialData(form);const reviewRows=installStatementRows(form,readInventory);const tools=installFinancialTools(form);const preparation=installFinancialPreparationActions(form);const draftHost=document.createElement('div');form.after(draftHost);const draftFields=['asOfDate','baseCurrency','household','monthlyIncome','monthlyIncomeBasis','monthlyExpenses','liquidAssets','investments','property','liabilities','monthlyDebtRepayment','protection','goals','constraints','documents','unknowns'];installSecureDrafts({host:draftHost,kind:'FINANCIAL',capture:()=>{const p=Object.fromEntries(draftFields.filter(k=>form.elements[k]).map(k=>[k,form.elements[k].value]));const inventory=readInventory();if(inventory)p.inventory=inventory;const statementRows=reviewRows.capture();if(statementRows)p.statementRows=statementRows;p.toolScenarios=tools.capture();p.jurisdictionProfile=preparation.capture();const recordedData=recorded.capture();if(recordedData){p.recordedData=recordedData;p.asOfDate=recorded.asOfDate();p.baseCurrency=recordedData.currency;}return p;},restore:p=>{form.reset();for(const k of draftFields)if(form.elements[k])form.elements[k].value=p[k]??'';readInventory.restore(p.inventory);reviewRows.restore(p.statementRows);tools.restore(p.toolScenarios);preparation.restore(p.jurisdictionProfile);recorded.restore(p.recordedData);form.elements.consent.checked=false;}});installEstatePlanning({form,readFinancialInventory:readInventory});installBusinessFinancialReview(form);installFinancialWorkspaceNavigation(form,draftHost);if(form?.elements?.asOfDate&&!form.elements.asOfDate.value)form.elements.asOfDate.value=localDate();setIntakeStage(0,{focus:false});document.addEventListener('phios:financial-field-request',event=>{const group=event.detail?.group;if(!['people','incomeStreams','expenses','assets','liabilities','guarantees','policies','goals','assumptions'].includes(group))return;const section=form.querySelector('[data-inventory-group="'+group+'"]'),stage=section?.closest('[data-cx-financial-stage-index]');if(stage)setIntakeStage(Number(stage.dataset.cxFinancialStageIndex),{focus:false});});document.querySelector('[data-cx-financial-stage-prev]')?.addEventListener('click',()=>setIntakeStage(intakeStage-1));document.querySelector('[data-cx-financial-stage-next]')?.addEventListener('click',()=>{if(stageCanAdvance())setIntakeStage(intakeStage+1)});document.querySelectorAll('[data-cx-financial-stage-go]').forEach(button=>button.addEventListener('click',()=>{const target=Number(button.dataset.cxFinancialStageGo);if(target<=intakeStage||stageCanAdvance())setIntakeStage(target)}));document.querySelectorAll('[data-cx-financial-result-tab]').forEach(button=>button.addEventListener('click',()=>setResultTab(button.dataset.cxFinancialResultTab)));form?.addEventListener('submit',async event=>{event.preventDefault();if(!form.elements.consent.checked)return;try{if(!reviewRows.ready())throw Error();}catch{setStatus(status,tr('Review and apply the transaction rows before calculating.','请先核对并采用逐笔记录，再计算。'),'error');return;}const body=Object.fromEntries(new FormData(form).entries());body.consent=true;body.locale=locale();const inventory=readInventory();if(inventory&&!reviewRows.hasRows())body.inventory=inventory;setStatus(status,tr('Preparing your Financial Reality…','正在准备你的 Financial Reality…'));try{const saved=getSecureDraft('FINANCIAL');const exact=saved?.savedRef&&!saved.dirty;const payload=await postJson(exact?'/api/account-financial-summary':'/api/customer-financial-reality',exact?{savedDraftRef:saved.savedRef,consent:true,locale:locale()}:body);if(payload.recordedSnapshot){view=null;document.querySelector('[data-cx-financial-results]').hidden=true;recorded.showSnapshot(payload);setStatus(status,tr('Snapshot opened from your saved source version.','已从保存的来源版本打开快照。'),'success');return;}view=payload.view;view.sourceEvidence=exact?payload.savedDraftRef:{sourceKind:'EPHEMERAL'};resultTab='overview';render();setStatus(status,tr('Financial Reality ready. Saved-version summaries use your exact saved revision; unsaved edits remain temporary.','Financial Reality 已建立。已保存摘要绑定精确版本；未保存编辑仅为临时预览。'),'success');document.querySelector('[data-cx-financial-results]').scrollIntoView({behavior:'smooth',block:'start'})}catch(error){view=null;document.querySelector('[data-cx-financial-results]').hidden=true;setStatus(status,error?.httpStatus===503?tr('This submission is unavailable in the current read-only environment. Your form remains here; no new result was created.','当前只读环境暂不能接受此提交。表单仍保留在此，没有生成新结果。'):tr('Financial Reality could not be built with the current information.','目前无法使用这些资料建立 Financial Reality。'),'error')}});form?.addEventListener('reset',()=>{reviewRows.restore();recorded.restore();view=null;document.querySelector('[data-cx-financial-results]').hidden=true;setStatus(status,'');setTimeout(()=>{if(form.elements.asOfDate&&!form.elements.asOfDate.value)form.elements.asOfDate.value=localDate();setIntakeStage(0,{focus:false})},0)});const dialog=document.getElementById('cx-financial-handoff-dialog');document.querySelector('[data-cx-financial-handoff]')?.addEventListener('click',()=>dialog?.showModal());document.querySelector('[data-cx-financial-handoff-confirm]')?.addEventListener('click',async()=>{const consent=document.querySelector('[data-cx-financial-handoff-consent]'),s=document.querySelector('[data-cx-financial-handoff-status]');if(!consent?.checked){setStatus(s,tr('Choose the consent box before continuing.','继续前请勾选同意选项。'),'error');return}try{setStatus(s,tr('Preparing My Reality…','正在准备 My Reality…'));await handoffToMyReality({sourceType:'FINANCIAL_REALITY',viewModel:view,statusNode:s});setStatus(s,tr('My Reality opened.','My Reality 已打开。'),'success')}catch{setStatus(s,tr('The handoff could not be completed right now.','目前无法完成带入。'),'error')}});reRenderOnLocale(()=>{setIntakeStage(intakeStage,{focus:false});render()})}
boot();
