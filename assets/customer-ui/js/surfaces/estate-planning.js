import {installWillReview} from './will-review-r6.js';
import {installSecureDrafts,getSecureDraft,accountRequest,draftError} from './secure-drafts.js';
import {addReportPrintButton} from './financial-report-print.js';
import {privateImportDiff} from './financial-private-preview.js';
const clearPrivateEstateOutputs=()=>{for(const selector of ['[data-estate-report]','[data-estate-import-review]'])document.querySelectorAll(selector).forEach(node=>{node.replaceChildren();if(node.matches('[data-estate-import-review]'))node.hidden=true;});};
window.addEventListener('phios:account-logout',clearPrivateEstateOutputs);window.addEventListener('pagehide',clearPrivateEstateOutputs);
import {esc,tr,locale,postJson,setStatus} from './runtime-ui.js';
const sections=[['identity','About you','本人资料'],['family','Family & declared people','家庭及相关人士'],['executors','Executors & substitutes','执行人及替补'],['guardians','Guardians & substitutes','监护人及替补'],['beneficiaries','Beneficiaries','受益人'],['assets','Personal estate inventory','个人遗产清单'],['liabilities','Liabilities','负债'],['guarantees','Contingent guarantees (not current debt)','或有担保（不是当前债务）'],['trusts','Trust / minor beneficiary intentions','信托／未成年受益人意愿'],['gifts','Gifts & residuary distribution','赠与及剩余遗产分配'],['exclusions','Exclusions','排除安排'],['digital_assets','Digital access instructions','数字资产访问指示'],['funeral_wishes','Funeral / personal wishes','殡葬／个人意愿'],['advisors','Advisors & contacts','顾问及联系人'],['documents','Document locations','文件位置']];
const categories=[['SAFE_DEPOSIT','Safe deposit & valuables','保管箱与贵重物品'],['BANK_ACCOUNT','Bank accounts','银行账户'],['PROPERTY','Property','房地产'],['INSURANCE','Insurance','保险'],['LISTED_SECURITY','Investments','投资'],['BUSINESS_INTEREST','Business interests','企业权益'],['EPF','Retirement assets','退休资产'],['VEHICLE','Vehicles','车辆'],['DIGITAL_ASSET','Digital assets','数字资产'],['INTELLECTUAL_PROPERTY','Intellectual property','知识产权'],['OTHER','Other assets','其他资产']];
const text=(en,zh)=>`<span data-cx-en="${esc(en)}" data-cx-zh="${esc(zh)}">${esc(tr(en,zh))}</span>`;
const options=xs=>xs.map(([v,en,zh])=>`<option value="${esc(v)}" data-cx-en="${esc(en)}" data-cx-zh="${esc(zh)}">${esc(tr(en,zh))}</option>`).join('');
const input=(key,en,zh,type='text')=>`<label class="cx-p1-field">${text(en,zh)}<input data-estate-field="${key}" type="${type}" ${type==='number'?'min="0" step="0.01"':'maxlength="600"'}></label>`;
const select=(key,en,zh,choices)=>`<label class="cx-p1-field">${text(en,zh)}<select data-estate-field="${key}">${options(choices)}</select></label>`;
export function installEstatePlanning({form,readFinancialInventory}){
 const host=document.createElement('section');host.className='cx-section--tight';host.id='estate-planning';host.innerHTML=`<div class="cx-container"><div class="cx-card"><h2>${text('Free Will Preparation','免费遗嘱准备')}</h2><p><a href="/professional/appointments/?service=professional-will-writing">${text('Professional Will Writing · request a quote','专业遗嘱服务 · 申请报价')}</a></p><p><a href="/professional/appointments/?service=family-legacy">${text('Complex Will or trust? Request family legacy planning or a qualified local referral.','复杂遗嘱或信托问题可申请家庭传承咨询或转介当地合资格人士。')}</a></p><p>${text('Organize your information and intentions for professional review. This does not create an executed Will. Never enter passwords, seed phrases, full identity or account numbers.','整理资料与意愿，供专业审核。本功能不会制作已签署生效的遗嘱。请勿输入密码、助记词、完整证件或账户号码。')}</p><button class="cx-button" type="button" data-estate-start>${text('Start separately','单独开始')}</button> <button class="cx-button cx-button--secondary" type="button" data-estate-import>${text('Review my financial inventory for this purpose','审核用于此用途的财务清单')}</button><div data-estate-import-review hidden></div><form data-estate-form hidden><div class="cx-p1-fields">${input('dataDate','Information date','资料日期','date')}${input('jurisdiction','Jurisdiction','司法管辖区')}${input('currency','Currency','币种')}</div><p>${text('Executor: manages estate administration. Guardian: relevant for minor children. A substitute acts if the primary person cannot. All role selections require jurisdictional review.','执行人负责遗产管理；监护人与未成年子女有关；主要人选无法履职时可由替补接替。所有人选均须按适用司法管辖区审核。')}</p>${sections.map(([id,en,zh])=>`<details data-estate-section="${id}"><summary>${text(en,zh)}</summary>${select('status','Completeness','完整程度',[['UNSET','Not provided','未提供'],['PARTIAL','Partially confirmed','部分确认'],['KNOWN','Confirmed by me','由我确认'],['UNKNOWN','Unknown','未知'],['NOT_APPLICABLE','Not applicable','不适用']])}<div data-estate-rows></div><button type="button" class="cx-button cx-button--secondary" data-estate-add>${text('Add item','新增项目')}</button></details>`).join('')}<label><input type="checkbox" data-estate-consent>${text('I confirm these inputs for temporary informational review. Nothing is saved automatically.','我确认这些输入用于临时资料整理审核。系统不会自动保存资料。')}</label><p>${text('No entries means information is missing. To confirm no liabilities, add a zero-value item and confirm the section. Uncertain estate inclusion prevents a complete estate total.','未填写代表缺少资料。确认无负债时，请新增一项金额为零的项目并确认该节。遗产纳入范围未明确时，不计算完整遗产总额。')}</p><button class="cx-button" type="submit">${text('Prepare information report','整理资料报告')}</button></form><p data-estate-status role="status" aria-live="polite"></p><div data-estate-report></div></div></div>`;
 document.querySelector('main').append(host);
 queueMicrotask(()=>document.dispatchEvent(new Event('phios:estate-rendered')));
 const estateForm=host.querySelector('[data-estate-form]'),status=host.querySelector('[data-estate-status]');let imported=false,financialSource=null;
 function start(){if(!estateForm.hidden){estateForm.scrollIntoView();return;}estateForm.hidden=false;estateForm.querySelector('[data-estate-field="dataDate"]').value=form.elements.asOfDate.value;estateForm.querySelector('[data-estate-field="currency"]').value=form.elements.baseCurrency.value;estateForm.querySelector('input')?.focus();}
 const people=()=>[...host.querySelectorAll('[data-estate-section="identity"] [data-estate-row],[data-estate-section="family"] [data-estate-row]')].map(r=>[r.dataset.personId,r.querySelector('[data-estate-field="label"]').value]);
 function refreshPeople(){for(const el of host.querySelectorAll('[data-estate-person-select]')){const v=el.value;el.innerHTML=`<option value="">${esc(tr('Choose a declared person','选择已登记人士'))}</option>`+people().map(([id,name])=>`<option value="${esc(id)}">${esc(name||tr('Unnamed person','未命名人士'))}</option>`).join('');el.value=v;}}
 function add(id,seed={}){
  const section=host.querySelector(`[data-estate-section="${id}"]`),row=document.createElement('fieldset');row.dataset.estateRow='';row.className='fw-inventory-row';row.dataset.personId=seed.personId||crypto.randomUUID();
  let fields=input('label','Name / description','姓名／描述');
  if(['identity','family'].includes(id))fields+=input('relationship','Relationship','关系')+select('minor','Minor dependant declared by you','由你申报的未成年受养人',[['UNKNOWN','Not confirmed','未确认'],['YES','Yes','是'],['NO','No','否']]);
  if(['executors','guardians','beneficiaries','gifts','trusts'].includes(id)){const key=['gifts','trusts'].includes(id)?'beneficiaryPersonId':'personId';fields+=`<label class="cx-p1-field">${text('Declared person','已登记人士')}<select data-estate-person-select data-estate-field="${key}"></select></label>`;}
  if(['executors','guardians'].includes(id))fields+=select('role','Role','角色',[['PRIMARY','Primary','主要人选'],['SUBSTITUTE','Substitute','替补人选']]);
  if(id==='assets')fields+=select('category','Category','分类',categories)+select('estateInclusion','Estate inclusion for review','供审核的遗产纳入状态',[['UNKNOWN','Unknown / needs review','未知／待审核'],['INCLUDED','Declared included; requires legal review','申报纳入；待法律审核'],['EXCLUDED','Declared excluded; requires legal review','申报排除；待法律审核']])+input('ownership','Ownership / share evidence','所有权／份额证据')+input('institution','Institution / provider','机构／服务商')+input('nomination','Nomination / estate treatment still to confirm','提名／仍待确认的遗产处理')+input('businessSuccession','Business continuity / succession instructions','企业持续经营／传承指示');
  if(['assets','liabilities','guarantees'].includes(id))fields+=input('value','Declared value','申报价值','number')+input('currency','Currency (blank uses report currency)','币种（留空使用报告币种）');
  if(id==='gifts')fields+=select('category','Distribution type','分配类别',[['RESIDUE_SHARE','Residue share','剩余遗产份额'],['SPECIFIC_GIFT','Specific gift','特定赠与'],['PERCENTAGE_GIFT','Percentage gift','百分比赠与'],['EQUAL_SHARE_GIFT','Equal share','平均份额'],['PER_ASSET_DISTRIBUTION','Per-asset distribution','按资产分配'],['CLASS_DISTRIBUTION','Class distribution','按类别分配'],['SUBSTITUTE_BENEFICIARY','Substitute beneficiary','替补受益人'],['SURVIVORSHIP_CONDITION','Survivorship condition','生存条件'],['AGE_CONDITION','Age condition','年龄条件'],['TRUST_CONDITION','Trust condition','信托条件']])+input('percentage','Percentage (not automatically rebalanced)','百分比（不会自动调整）','number');
  {
   const prompt={
    identity:['Earlier wills and jurisdictions to review','既有遗嘱与待复核的司法辖区'],
    documents:['Cross-border matters and other review notes','跨境事项及其他复核说明'],
    executors:['Order of appointment and intended trustee role','任用顺序与拟任受托职责'],
    guardians:['Dependant and backup arrangements','受养人与替代安排'],
    beneficiaries:['Alternative beneficiary and conditions','替代受益人及条件'],
    digital_assets:['Category and location guidance only — no credentials','仅填类别和存放指引，禁止填写凭据']
   };
   fields+=input('instruction',...(prompt[id]||['Your intention for review','供复核的意愿']));
  }
  if(id==='digital_assets')fields+=input('institution','Provider (no passwords or keys)','服务商（不要填写密码或密钥）');
  fields+=input('documentLocation','Document / access instruction location','文件／访问指示存放位置');
  row.innerHTML=`<div class="cx-p1-fields">${fields}</div><button type="button" class="cx-button cx-button--secondary" data-remove>${text('Remove item','移除项目')}</button>`;row.querySelector('[data-remove]').addEventListener('click',()=>{row.remove();refreshPeople();});section.querySelector('[data-estate-rows]').append(row);refreshPeople();for(const [key,v] of Object.entries(seed)){const el=row.querySelector(`[data-estate-field="${key}"]`);if(el)el.value=v??'';}return row;
 }
 for(const [id] of sections)host.querySelector(`[data-estate-section="${id}"] [data-estate-add]`).addEventListener('click',()=>add(id).querySelector('input')?.focus());
 host.addEventListener('change',e=>{if(e.target.matches('[data-estate-section="identity"] input,[data-estate-section="family"] input'))refreshPeople();});
 host.querySelector('[data-estate-start]').addEventListener('click',start);
 host.querySelector('[data-estate-import]').addEventListener('click',()=>{
  const financial=getSecureDraft('FINANCIAL'),will=getSecureDraft('WILL');
  if(!financial?.savedRef||financial.dirty){setStatus(status,tr('Save your financial changes before importing a saved version.','请先保存财务修改，再导入已保存版本。'));return;}
  if(estateForm.querySelector('[data-estate-row]')&&(!will?.savedRef||will.dirty)){setStatus(status,tr('Save your current Will intentions first. They will be preserved.','请先保存当前遗嘱意愿，导入时会保留原意愿。'));return;}
  const node=host.querySelector('[data-estate-import-review]');node.hidden=false;
  node.innerHTML='<p>'+esc(tr('Use the exact saved financial version for Will preparation. Review changes before confirming. Roles and wishes are preserved.','使用精确的已保存财务版本整理遗嘱。确认前核对差异；人选与意愿保持不变。'))+'</p><label><input type="checkbox" data-import-consent>'+esc(tr('I grant assets, liabilities and guarantees for WILL_ASSEMBLY only, and explicitly save the confirmed result for 30 days.','我仅为遗嘱整理授权资产、负债及担保资料，并明确同意保存确认后的结果30天。'))+'</label><button type="button" class="cx-button" data-import-preview-server>'+esc(tr('Preview changes','预览差异'))+'</button><div data-import-diff></div>';
  node.querySelector('[data-import-preview-server]').addEventListener('click',async event=>{
   if(!node.querySelector('[data-import-consent]').checked)return;event.target.disabled=true;
   try{
    const source=financial.savedRef;if(financial.dirty)throw Error('UNSAVED_FINANCIAL_CHANGES');
    const scopes=['assets','liabilities','guarantees'],expiresAt=new Date(Date.now()+30*86400000).toISOString();
    const {grant}=await accountRequest('/api/account-financial-consent',{confirmed:true,savedDraftRef:source,purpose:'WILL_ASSEMBLY',scopes,expiresAt});
    const request={savedDraftRef:source,willRef:will?.savedRef||null,grantId:grant.grantId,scopes,expiresAt};
    const {preview}=await accountRequest('/api/account-will-financial-import',{...request,action:'preview'});
    const diff=node.querySelector('[data-import-diff]');diff.innerHTML='<p>'+esc(tr('Financial version ','财务版本 ')+source.version)+'</p>'+preview.changes.map(privateImportDiff).join('')+'<button type="button" class="cx-button" data-import-confirm>'+esc(tr('Confirm and save a new Will version','确认并保存新的遗嘱版本'))+'</button>';
    diff.querySelector('[data-import-confirm]').addEventListener('click',async e=>{e.target.disabled=true;try{if(financial.dirty||will?.dirty&&request.willRef)throw Error('UNSAVED_CHANGES');const result=await accountRequest('/api/account-will-financial-import',{...request,action:'confirm',mappingDigest:preview.mappingDigest,confirmed:true});await will.reopen(result.draftId);node.hidden=true;setStatus(status,tr('New Will version saved. Previous intentions and saved history were preserved.','新遗嘱版本已保存，原有意愿及历史版本已保留。'),'success');}catch(error){setStatus(status,draftError(error),'error');}finally{e.target.disabled=false;}});
   }catch(error){setStatus(status,draftError(error),'error');}finally{event.target.disabled=false;}
  });
 });

 const draftHost=document.createElement('div');estateForm.after(draftHost);
 // The same versioned account download handles both information and simple drafts.
 draftHost.addEventListener('click',event=>{
  if(!event.target.closest('[data-will-download]')||!draftHost.querySelector('[data-will-delivery-consent]')?.checked)return;
  if(!window.confirm(tr(
   'This download is for Will preparation and reference only. It does not establish legal review in your jurisdiction, valid signing, witnessing or a final legal Will. Continue?',
   '本文件仅供遗嘱准备与参考，不代表已获适用司法管辖区的法律审核，也不应视为已有效签署、见证或正式成立的最终遗嘱。确认继续下载？'
  ))){event.preventDefault();event.stopImmediatePropagation();}
 },true);
 const draftHint=document.createElement('p');
 draftHint.innerHTML=text('Download a free editable review draft, even for complex arrangements. Saving a version to your account is optional.','可免费下载可编辑的复核草稿，复杂安排亦可整理。是否保存至账户由你决定。');
 draftHost.before(draftHint);
 const captureWill=()=>{
  const p={financialImport:imported,financialImportConsent:imported,sections:{},...(financialSource?{financialSource}:{})};for(const k of ['dataDate','jurisdiction','currency'])p[k]=estateForm.querySelector(`[data-estate-field="${k}"]`).value;
  for(const [id] of sections){const s=host.querySelector(`[data-estate-section="${id}"]`);p.sections[id]={status:s.querySelector('[data-estate-field="status"]').value,items:[...s.querySelectorAll('[data-estate-row]')].map(row=>({...Object.fromEntries([...row.querySelectorAll('[data-estate-field]')].map(el=>[el.dataset.estateField,el.value])),...(['identity','family'].includes(id)?{personId:row.dataset.personId}:{})}))};}return p;
 };
 const invalidateReview=installWillReview(estateForm,captureWill,sections);
 installSecureDrafts({host:draftHost,kind:'WILL',capture:captureWill,restore:p=>{
  invalidateReview();
  estateForm.hidden=false;estateForm.reset();imported=p.financialImport===true&&p.financialImportConsent===true;financialSource=p.financialSource||null;host.querySelector('[data-estate-report]').replaceChildren();
  for(const k of ['dataDate','jurisdiction','currency'])estateForm.querySelector(`[data-estate-field="${k}"]`).value=p[k]??'';
  for(const [id] of sections){const s=host.querySelector(`[data-estate-section="${id}"]`);s.querySelector('[data-estate-rows]').replaceChildren();s.querySelector('[data-estate-field="status"]').value=p.sections?.[id]?.status||'UNSET';for(const seed of p.sections?.[id]?.items||[])add(id,seed);}refreshPeople();host.querySelector('[data-estate-consent]').checked=false;
 }});
 estateForm.addEventListener('submit',async event=>{event.preventDefault();if(!host.querySelector('[data-estate-consent]').checked){setStatus(status,tr('Confirm the review consent before continuing.','继续前请确认审核同意。'));return;}
  const body={locale:locale(),consent:true,confirmedForReview:true,financialImport:imported,financialImportConsent:imported,sections:{}};
  for(const key of ['dataDate','jurisdiction','currency'])body[key]=estateForm.querySelector(`[data-estate-field="${key}"]`).value;
  for(const [id] of sections){const s=host.querySelector(`[data-estate-section="${id}"]`);body.sections[id]={status:s.querySelector('[data-estate-field="status"]').value,items:[...s.querySelectorAll('[data-estate-row]')].map(row=>({...Object.fromEntries([...row.querySelectorAll('[data-estate-field]')].map(el=>[el.dataset.estateField,el.value])),...(['identity','family'].includes(id)?{personId:row.dataset.personId}:{})}))};}
  try{const {view}=await postJson('/api/customer-estate-planning',body);const fmt=(n,currency=view.currency)=>new Intl.NumberFormat(locale()==='en'?'en-MY':'zh-CN',{style:'currency',currency}).format(n);host.querySelector('[data-estate-report]').innerHTML=`<article class="fw-navigation"><header><h2>${esc(view.title)}</h2><p>${esc(view.date)} · ${esc(view.currency)}</p><p>${esc(view.boundary)}</p></header><p>${esc(view.calculation?tr('Indicative net estate before tax, fees and distribution: ','税费及分配前参考净遗产：')+fmt(view.calculation.netEstateBeforeTaxFeesAndDistribution):tr('Estate totals remain unknown until values and estate inclusion are confirmed.','金额与遗产纳入范围确认前，遗产总额保持未知。'))}</p><p>${esc(view.distribution.requiresReview?tr('Distribution needs confirmation or professional review. Percentages were not changed.','分配仍须确认或专业审核。百分比未作调整。'):tr('Declared residue percentages reconcile; this does not establish legal validity.','申报的剩余遗产份额已核对；这不代表法律有效。'))}</p><ul>${(view.reviewQuestions||[]).map(q=>`<li>${esc(q)}</li>`).join('')}</ul>${view.sections.map(s=>`<section><h3>${esc(s.title)}</h3>${s.message?`<p>${esc(s.message)}</p>`:``}${s.requiresConfirmation?`<p>${esc(tr('Additional confirmation is required.','需要进一步确认。'))}</p>`:''}<ul>${s.items.map(p=>`<li><strong>${esc(p.label)}</strong>${p.role?` · ${esc(p.role)}`:``}${p.value!==null?` · ${esc(fmt(p.value,p.currency))}`:''}${p.percentage!==null?` · ${esc(p.percentage)}%`:''}${p.instruction?`<p>${esc(p.instruction)}</p>`:''}${(p.details||[]).map(d=>`<p>${esc(d.label)}: ${esc(d.value)}</p>`).join('')}${p.documentLocation?`<p>${esc(p.documentLocation)}</p>`:''}</li>`).join('')}</ul></section>`).join('')}</article>`;addReportPrintButton(host.querySelector('[data-estate-report]'),{expiresAt:view.expiresAt});setStatus(status,tr('Information report prepared. Professional and legal review remain required. Nothing was saved.','资料报告已整理，仍需专业及法律审核。未保存任何资料。'),'success');}catch{setStatus(status,tr('Check the date, currency, jurisdiction, declared people, section status and amounts.','请检查日期、币种、司法管辖区、已登记人士、章节状态和金额。'),'error');}
 });
}
