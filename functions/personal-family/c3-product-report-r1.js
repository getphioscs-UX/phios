// C3 product presentation only. Does not replace the shared renderer or issue
// entitlements. Receives a fresh result from c3-product-consumers-r1.
import {evidenceLabel,evidenceValueRows} from '../../assets/customer-ui/js/visuals/personal-evidence-copy.js';
const esc=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const list=v=>Array.isArray(v)?v:[];
const text=v=>typeof v==='object'?JSON.stringify(v):String(v??'');
export function renderC3ProductReport(p,{presentation}={}){
 if(presentation!==undefined&&presentation!=='QA_REPORT_PREPARATION_ONLY')throw Error('C3_PRESENTATION_UNAVAILABLE');
 const qaPreparation=presentation==='QA_REPORT_PREPARATION_ONLY';
 if(p?.schemaVersion!=='PHIOS-C3-PRODUCT-CANDIDATE-R1'||p.customerReleaseGranted!==false)throw Error('C3_FRESH_CANDIDATE_REQUIRED');
 const zh=p.locale==='zh-Hans',L=(en,cn)=>zh?cn:en;
 const myRealityHref=qaPreparation?'/reality/?lang='+(zh?'zh-Hans':'en'):'/account-my-reality.html';
 const titles={PROFILE:L('Personal Evidence','个人现实证据'),CROSS:L('Cross-method perspectives','跨方法综合视角'),RELATIONSHIP:L('Shared relationship evidence','关系共享证据'),FINANCIAL:L('Financial reality','财务现实'),WILL:L('Estate intentions and preparation','遗产意向与资料准备')};
 const unknown=L('Unknown / not supplied','未知／未提供');
 const value=v=>v===null||v===undefined?unknown:esc(text(v));
 const para=t=>`<p>${esc(t)}</p>`;
 const visualLabel=t=>({AST:L('Astrology','占星'),BZR:L('BaZi','八字'),ZWR:L('Zi Wei','紫微斗数'),NUM:L('Numerology','数字学'),ECR:L('PHI Configuration','PHI 构型')})[t]||(!zh&&/^[A-Z]+(?:_[A-Z]+)*$/.test(t||'')?t.charAt(0)+t.slice(1).toLowerCase().replaceAll('_',' '):t);
 const section=(title,body)=>`<section><h2>${esc(title)}</h2>${body}</section>`;
 const reference=(ref,version,cls)=>`<small>${esc(cls||'')} · ${esc(ref)} · v${esc(version)}</small>`;
 const metricLabels={netWorth:['Net worth','净资产'],grossAssets:['Declared assets','申报资产'],totalLiabilities:['Declared liabilities','申报负债'],monthlyIncome:['Monthly declared income','申报月收入'],monthlyExpenses:['Monthly spending','月度支出'],cashFlowSurplus:['Monthly surplus','每月结余'],cashFlowDeficit:['Monthly shortfall','每月缺口'],liquidityMonths:['Liquidity coverage','流动资金覆盖期'],debtServiceRatio:['Debt service ratio','偿债比率']};
 const metricLabel=k=>metricLabels[k]?L(...metricLabels[k]):k;
 const fieldLabel=k=>({observation:L('Shared observation','共享观察'),intentions:L('Estate intentions','遗产意向'),distribution:L('Distribution intentions','分配意向'),executors:L('Proposed executors','拟指定执行人'),guardians:L('Guardian intentions','监护意向'),documents:L('Document locations','文件保管位置')})[k]||k;
 const willBlocker=k=>({WILL_LEGAL_IDENTITY_AND_CASE_ASSESSMENT_BINDING_REQUIRED:L('Legal identity and case assessment require professional verification.','法律身份与个案评估仍需专业核验。'),WILL_JURISDICTION_LEGAL_APPROVAL_REQUIRED:L('The applicable jurisdiction and legal requirements need approval.','适用地区与法律要求仍需核准。'),WILL_TEMPLATE_NOT_APPROVED:L('The document template has not been approved for execution.','文稿模板尚未获准用于正式签署。'),WILL_APPROVED_CLAUSE_TEXT_REQUIRED:L('Approved clause wording is required before assembly.','正式组稿前需要已核准的条款文字。'),WILL_SIGNING_CONTEXT_NOT_DECLARED:L('Signing arrangements have not been established.','尚未确定签署安排。')})[k]||L('Further professional verification is required.','仍需进一步专业核验。');
 let body='';
 if(p.kind==='PROFILE'){
  for(const c of p.reading.chapters)body+=section(c.title,list(c.units).map(u=>para(u.text)).join(''));
  body+=section(L('Selected source values','所选来源原值'),p.sourceCards.map(c=>`<article><h3>${esc(evidenceLabel(c.domainId,p.locale))}</h3>${reference(c.signalRef,c.assessmentDate,c.sourceClass)}<dl>${evidenceValueRows(c.nativeValue??c.value,p.locale).map(([k,v])=>`<dt>${esc(k)}</dt><dd>${value(v)}</dd>`).join('')}</dl>${list(c.precisionBoundary).map(para).join('')}</article>`).join(''));
  body+=section(L('Continue in My Reality','在 My Reality 继续'),p.handoff?para(L('Only explicitly selected references are handed off. Saving requires the existing Account and Consent owners.','仅交接明确选择的引用；保存仍由现有 Account 与 Consent 准入。'))+p.handoff.selectedEvidenceRefs.map(para).join(''):para(L('Choose evidence before continuing; the complete dossier is not transferred automatically.','先选择证据再继续；不自动转移完整档案。')));
 }
 if(p.kind==='CROSS'){
  // The existing visual projection owns grouping, labels and claim scope.
  const renderedInsights=new Set();
  for(const page of p.visual.pages){
   // Full source contributions have one owner below; sampled evidence pages
   // from the review projection must not repeat that same body a second time.
   if(page.pageId.startsWith('VRPT-CROSS-EVIDENCE_'))continue;
   const insights=list(page.insights).filter(i=>{if(renderedInsights.has(i.text))return false;renderedInsights.add(i.text);return true;});
   body+=section(page.title,para(page.question)+`<div class="c3-grid">${list(page.visual.nodes).map(n=>`<article><h3 style="overflow-wrap:anywhere">${esc(visualLabel(n.label))}</h3>${n.role?para(visualLabel(n.role)):''}${n.secondary?para(n.secondary):''}<small>${list(n.sourceRefs).map(esc).join(' · ')}</small></article>`).join('')}</div>`+insights.map(i=>para(i.text)).join(''));
  }
  const composed=new Set(p.reading.claims.flatMap(c=>c.claimRefs));
  body+=section(L('Complete source contributions','完整来源贡献'),p.crossInput.methodInputs.flatMap(m=>m.claims).filter(c=>composed.has(c.claimId)).map(c=>`<article><h3>${esc(c.headline)}</h3>${para(c.structuralMeaning)}${reference(c.claimId,null,'METHOD_INTERPRETATION')}${list(c.boundaryRefs).map(para).join('')}</article>`).join(''));
  body+=section(L('Evidence boundary','证据边界'),para(L('Method agreement does not prove a fact. Tensions, conditions and unknowns remain visible.','方法的一致不证明事实；张力、条件和未知均保留。')));
 }
 if(p.kind==='RELATIONSHIP'){
  body+=para(L('Each adult controls the selected fields they share in each direction. A reverse direction is not implied.','每位成人分别控制每个方向共享的指定字段；不会推定反向授权。'));
  for(const d of p.directions)body+=section(`${d.from} → ${d.to}`,p.selected.filter(v=>v.from===d.from&&v.to===d.to).map(v=>`<article><h3>${esc(fieldLabel(v.field))}</h3><p>${value(v.value)}</p>${reference(v.sourceRef,v.sourceVersion,v.sourceClass)}</article>`).join(''));
  body+=section(L('Withdrawal and limitations','撤回与边界'),para(L('The existing owner rechecks permission and source versions on every open or export. Withdrawal blocks new reads; downloaded copies cannot be recalled. Shared accounts do not reveal another person’s hidden thoughts.','每次打开或导出均由现有 Owner 重查权限与来源版本。撤回阻止新读取，无法远程收回已下载副本。共享自述不揭示另一人的隐秘想法。')));
 }
 if(p.kind==='FINANCIAL'){
  // Preserve the existing sixteen-chapter publication verbatim, adding only
  // the actual engine scenarios and explicit unavailable protection state.
  const unit=k=>k==='liquidityMonths'?L('months','月'):k==='debtServiceRatio'?L('ratio','比率'):p.result.snapshot.baseCurrency;
  for(const sc of p.scenarios)body+=section(sc.label||sc.id,para(L('Explicit scenario; not a forecast or recommendation.','明确情景，不是预测或建议。'))+`<table><thead><tr><th>${L('Metric','指标')}</th><th>${L('Baseline','基线')}</th><th>${L('Scenario','情景')}</th></tr></thead><tbody>${Object.keys(sc.baseline).map(k=>`<tr><th>${esc(metricLabel(k))} (${esc(unit(k))})</th><td>${value(sc.baseline[k])}</td><td>${value(sc.adjusted[k])}</td></tr>`).join('')}</tbody></table>`+reference(sc.calculationDigest,null,sc.assumptionSource));
  body+=section(L('Protection needs remain uncalculated','保障需求尚未计算'),para(L('The existing engine requires a separately admitted insured person, risk event and needs model. Policy sums are not a needs gap.','现有引擎需要分别准入受保人、风险事件和需求模型；保单保额不等于保障缺口。')));
  // Keep the actual existing publication and its print CSS intact.
  const financialHtml=qaPreparation?p.html.replace('<main>',`<main><header data-c3-qa-preparation><p>${esc(L('Private report preparation — not a released report','私有报告准备，尚非正式交付'))}</p><a href="${myRealityHref}">${L('My Reality','我的现实')}</a></header>`):p.html;
  return financialHtml.replace('</main>',`<style>[data-c3-financial-appendix] table{width:100%;border-collapse:collapse;font-size:11px}[data-c3-financial-appendix] th,[data-c3-financial-appendix] td{text-align:left;border-bottom:1px solid #b7c6bc;padding:6px;overflow-wrap:anywhere}[data-c3-financial-appendix] tr{break-inside:avoid}[data-c3-financial-appendix] thead{display:table-header-group}[data-c3-financial-appendix] section{break-inside:avoid}</style><section class="page" style="height:auto" data-c3-financial-appendix><h1>${esc(L('Calculation and scenario appendix','计算与情景附录'))}</h1>${body}<footer>${reference(p.binding.sourceRef,p.binding.sourceVersion,'SELF_REPORTED_FINANCIAL_VALUES')}<small>${esc(p.productDigest)}</small></footer></section></main>`);
 }
 if(p.kind==='WILL'){
  body+=para(L('Preparation of intentions only. This is not an executed or legally effective will.','仅整理遗产意向；不是已签署或法律生效的遗嘱。'));
  for(const [key,v]of Object.entries(p.preparation.preparation?.sections||{}))body+=section(fieldLabel(key),para(text(v)));
  body+=section(L('Professional review','专业复核'),list(p.preparation.blockers).map(k=>para(willBlocker(k))+`<small>${esc(k)}</small>`).join('')+`<a href="${esc(p.professionalRoute)}">${L('Existing professional services','现有专业服务')}</a>`);
 }
 return `<!doctype html><html lang="${p.locale}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(titles[p.kind])}</title><style>
 @page{size:A4;margin:17mm}*{box-sizing:border-box}body{margin:0;background:#f5f1e7;color:#193b43;font:17px/1.7 system-ui,"Microsoft YaHei",sans-serif}main{max-width:1060px;margin:auto;padding:28px}h1,h2,h3{line-height:1.35;color:#174a50}h1{font-size:34px}h2{font-size:25px}h3{font-size:20px}p,dd,td,th,small{overflow-wrap:anywhere}small{display:block;color:#425b60;font-size:13px}section{border-top:1px solid #9aaba6;padding:24px 0}article{padding:14px;background:#fffdf7;border:1px solid #9aaba6;border-radius:8px}.c3-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(220px,100%),1fr));gap:12px}article+article{margin-top:14px}dt,th{font-weight:650}dd{margin:0 0 14px}a,button{color:#fffdf7;background:#174a50;border:2px solid #174a50;padding:10px 16px;border-radius:6px;display:inline-block;font:inherit}a:focus-visible,button:focus-visible{outline:3px solid #925c14;outline-offset:3px}table{width:100%;border-collapse:collapse;font-size:14px}th,td{text-align:left;vertical-align:top;padding:8px;border:1px solid #8d9c98}nav{display:flex;gap:12px;flex-wrap:wrap}.candidate{border-left:4px solid #8a631d;padding-left:14px}@media(max-width:420px){main{padding:16px}h1{font-size:28px}table{font-size:12px}}@media print{body{background:#fff;font-size:11pt}main{padding:0;max-width:none}nav{display:none}h1,h2,h3{break-after:avoid}p{orphans:3;widows:3}section{padding:14px 0}.c3-grid{display:block}article{break-inside:avoid;margin-bottom:12px}small{font-size:9pt}table{font-size:9pt}tr{break-inside:avoid}}
 </style></head><body><main><header><p>PHI OS</p><h1>${esc(titles[p.kind])}</h1><p class="candidate">${qaPreparation?L('Private report preparation — not a released report','私有报告准备，尚非正式交付'):L('Synthetic/local product candidate — not released','合成／本地产品候选，尚未发行')}</p><nav><a href="${myRealityHref}">${L('My Reality','我的现实')}</a>${qaPreparation?'':`<button onclick="window.print()">${L('Print / save PDF','打印／保存 PDF')}</button>`}</nav></header>${body}<footer>${reference(p.binding.sourceRef,p.binding.sourceVersion,p.kind)}<small>${esc(p.productDigest)}</small></footer></main></body></html>`;
}
