import {sha256Hex} from '../../document-assembly/digest.js';
import {FINANCE_R3_ASSETS,FINANCE_R3_THEMES} from './publication-r3-contract.js';
import {FINANCE_R3_CSS} from './publication-r3-style.js';
import {escapeR3 as E,r3Pick,r3Format,r3Icon,r3Bars,r3Donut,r3Coverage,r3Radar,r3Point} from './publication-r3-charts.js';
import {financialR3Appendices} from './publication-r3-appendices.js';
const words={CASH:['现金','Cash'],BANK_ACCOUNT:['银行储蓄','Bank savings'],FIXED_DEPOSIT:['定期存款','Fixed deposits'],LISTED_SECURITY:['证券资产','Listed securities'],PROPERTY:['物业','Property'],ESSENTIAL:['必要支出','Essential spending'],LIFESTYLE:['日常安排','Lifestyle'],OTHER:['其他已登记项目','Other records'],HOUSING:['住房','Housing'],EDUCATION:['教育','Education'],TRANSPORT:['交通','Transport'],INSURANCE:['保费','Premiums'],OTHER_LOAN:['贷款','Loan'],PERSONAL_LOAN:['个人贷款','Personal loan'],MORTGAGE:['住房贷款','Mortgage'],CREDIT_CARD:['信用卡','Credit card'],HOUSING_LOAN:['住房贷款','Housing loan'],CAR_LOAN:['车辆贷款','Vehicle loan'],RENTAL:['物业出租','Rental'],TRAVEL:['旅行目标','Travel goal']};
export function renderFinancialPublicationR3(p,{assets={},synthetic=false,includeAppendices=true,evidence,reportId,goalScenario}={}){
 const pick=(zh,en)=>r3Pick(p,zh,en),f=(v,unit='money')=>r3Format(p,v,{unit}),m=p.metrics;
 const name=row=>row.label||words[row.type]?.[p.language==='en'?1:0]||pick('已登记项目','Recorded item');
 const value=row=>row.currency===p.currency?row.value:null;
 const moneyRows=rows=>rows.slice(0,5).map(row=>({label:name(row),value:value(row),kind:row.kind}));
 const assetRows=moneyRows(p.assetChartRows||p.assets),expenseRows=moneyRows(p.expenseChartRows||p.expenses.filter(r=>r.frequency==='MONTHLY'));
 const badge=(text,cls='')=>`<span class="r3-badge ${cls}">${E(text)}</span>`;
 const panel=(title,body,caption='')=>`<section class="r3-panel"><h2>${E(title)}</h2>${body}${caption?`<p class="r3-caption">${E(caption)}</p>`:''}</section>`;
 const kpi=(label,metric,unit='money')=>`<div class="r3-kpi ${metric?.value===null?'r3-unknown':typeof metric?.value==='number'&&metric.value<0?'r3-negative':''} ${metric?.kind==='APPROXIMATE'?'r3-estimate':''}" data-value-state="${E(metric?.kind||'UNKNOWN')}"><small>${E(label)}</small><strong>${E(f(metric,unit))}</strong>${metric?.kind==='APPROXIMATE'?`<span class="r3-unit">${pick('估算','Estimated')}</span>`:metric?.kind==='RANGE'?`<span class="r3-unit">${pick('区间，未取中点','Range; no midpoint')}</span>`:''}</div>`;
 const pillars=()=>`<div class="r3-pillars">${['analysis','resources','risk','strategy'].map(t=>`<div class="r3-pillar">${r3Icon(FINANCE_R3_THEMES[t].icon,17)}${E(FINANCE_R3_THEMES[t][p.language==='en'?'en':'zh'])}</div>`).join('')}</div>`;
 const flowRows=[{label:pick('到手收入','Net income'),value:m.income},{label:pick('支出与已登记还款','Spending incl. debt'),value:m.expenses},{label:pick('结余／缺口','Surplus / shortfall'),value:m.surplus}];
 const good=m.surplus.value!==null,shortfall=p.state==='SHORTFALL';
 const interpretation=page=>{
  const map={overview:good?(shortfall?pick('本次资料显示每月存在资金缺口。先核对收入和支出是否属于同一期间，再查看已登记还款和到期付款。','This snapshot shows a monthly shortfall. First align the income and spending periods, then review recorded repayments and upcoming payments.'):pick('本次资料显示正向或持平结余。结余已按系统口径扣除已登记付款；未登记的承诺仍需补齐。','The snapshot shows a positive or balanced surplus after recorded payments under the system calculation basis. Unrecorded commitments still need review.')):pick('已有资料可显示部分轮廓，但无法形成完整结余。未知金额没有补零，补齐后可保存新版本再比较。','Available records show a partial picture, but do not establish complete surplus. Unknown amounts remain unknown; save a new version after completing the records.'),income:pick('月度比较使用到手收入口径与系统去重后的支出。年化数字只是本月口径乘以十二，不是已发生的全年收入或预测。','Monthly comparisons use net income and reconciled spending. Annualized amounts multiply this monthly basis by twelve; they are neither actual full-year totals nor forecasts.'),flow:pick('偿债已包含在总支出中，不再重复扣除。支出分类只反映登记类别，不自动把“其他”判断成可削减支出。','Debt payments are already included in total spending and are not deducted again. Recorded categories do not automatically establish which costs can be reduced.'),stability:pick('本次仅有一个保存日期，不能判断多年变化或波动水平。只有明确保存的比较情景或后续版本才可作为第二个观察点。','One saved date cannot establish multi-year change or volatility. Only explicit saved scenarios or subsequent versions can provide a comparison.'),allocation:pick('配置图使用你已声明权益的金额，不推定共有份额。缺少金额或币种不相容时，不绘制看似完整的百分比分配。','Allocation uses declared interest values without inferring joint ownership shares. Missing amounts or incompatible currencies do not produce a complete-looking percentage split.'),reserves:pick('覆盖月数沿用流动资产除以已核对月度总支出的系统口径。必要支出覆盖另列；动用限制、所有权及已指定目标资金仍需核对。','Coverage follows the system basis of liquid assets divided by reconciled monthly outflow. Essential-cost coverage is shown separately; access restrictions, ownership and earmarked funds still need review.'),goals:pick('只有明确指定、币种一致且不重复占用的资金才能计入准备金额。未绑定资金保持未知，不等于尚未准备任何资金。','Only explicit, compatible and non-overlapping allocations count as assigned funding. Unlinked funding remains unknown; it does not mean no funds exist.'),liabilities:pick('本金余额与每月付款分别列示，偿债比率使用系统到手收入口径。本页不根据一个比率断言贷款适合或风险足够低。','Balances and monthly payments are shown separately. Debt service uses the system net-income basis. A ratio alone does not establish loan suitability or low risk.'),shock:shortfall?pick('当前月度缺口已经出现。请先明确缺口对应期间和资金来源；这不是额外编造的压力预测。','A monthly shortfall is already present. Confirm its period and funding source; this is not an invented stress forecast.'):pick('本页展示当前资金缓冲，不自动假设失业、医疗费用或收入下降比例。压力比较必须先有你明确给定的条件。','This page describes the current buffer. Job loss, medical costs and income reductions are not assumed; stress comparisons require conditions you explicitly provide.'),protection:pick('图中实点表示该维度有可计算资料，空点表示仍缺依据；它不是高低风险评分。保单金额不能直接替代按个人及风险事件界定的保障需求。','Filled points mean the dimension has computable evidence; open points mean evidence is incomplete. This is not a risk score. Policy amounts cannot substitute for needs defined by insured person and risk event.'),priorities:pick('优先事项随结余状态和资料缺项变化，旨在帮助整理与复核。它们不构成具体投资、保险、税务或法律产品建议。','Priorities respond to surplus and missing information. They support organization and review, not specific investment, insurance, tax or legal product recommendations.'),roadmap:pick('顺序表示资料与决策之间的依赖，不是收益承诺或强制期限。具体目标日期只采用已声明的记录。','The sequence shows dependencies between evidence and decisions, not promised outcomes or imposed deadlines. Goal dates are used only when declared.'),checklist:pick('“已有资料”不等于“已独立核实”。复核时请核对凭证、金额日期和账户归属，再明确下一项行动。','Available information is not independent verification. Review documents, effective dates and ownership before deciding the next action.'),executive:pick('摘要只引用本次保存版本与系统结果。对尚未建立的目标缺口、历史趋势和保障需求，保持明确的待确认状态。','This summary uses the saved version and system results. Goal gaps, historical trends and protection needs remain open where their basis is not established.')};
  return map[page.id]||map.overview;
 };
 const why={
  'complete-records':[pick('补齐关键金额','Complete key amounts'),pick('收入、支出或还款缺失时，完整结余仍不能确定。','Missing income, spending or repayments prevent a complete surplus result.')],
  'confirm-basis':[pick('核对计算口径','Confirm calculation basis'),pick('确认到手／税前收入、期间与偿债关联，避免重复扣除。','Confirm gross/net classification, periods and repayment links to avoid double deductions.')],
  'reconcile-shortfall':[pick('核对月度缺口','Reconcile the shortfall'),pick('本次已显示支出超过到手收入，先明确对应期间与资金来源。','Recorded outflow exceeds net income; identify the period and funding source first.')],
  'review-commitments':[pick('整理到期付款','Review upcoming payments'),pick('把固定承诺与近期付款单独列出，核对哪些已包含在支出内。','List fixed and upcoming commitments and check which are already included in spending.')],
  'confirm-reserves':[pick('确认备用资金','Confirm accessible reserves'),pick('核对资金能否动用、属于谁，以及是否已指定给其他目标。','Check access, ownership and whether funds are already assigned to other goals.')],
  'review-goals':[pick('连接目标与资金','Link goals and funds'),pick('为已声明的目标补齐日期与资金引用，避免同一资金重复分配。','Add dates and funding references to declared goals without allocating funds twice.')],
  'check-protection':[pick('核对保障资料','Check protection records'),pick('分别记录受保障对象、风险事件、期限及保单事实。','Record insured persons, risk events, terms and policy facts separately.')],
  'set-review':[pick('约定下次复核','Set the next review'),pick('保存本次版本，待收入、责任或目标变化时再核对。','Retain this version and review it when income, responsibilities or goals change.')]
 };
 const numbered=()=>`<ol class="r3-findings">${[
  [pick('收支结果','Cash-flow position'),good?`${pick('每月结余／缺口：','Monthly surplus / shortfall: ')}${f(m.surplus)}`:pick('完整结余尚不能确定，先补齐期间与金额。','Complete surplus is not established; complete amounts and periods first.')],
  [pick('资产与负债','Assets and debts'),`${pick('净资产：','Net assets: ')}${f(m.netWorth)}`],
  [pick('备用资金','Reserve coverage'),`${pick('按总支出口径覆盖：','Coverage on the total-outflow basis: ')}${f(m.coverage,'months')}`],
  [pick('需要继续核对','What still needs review'),pick('目标资金、保障需求与比较基准必须各自有明确依据。','Goal funding, protection needs and comparisons each need their own explicit basis.')]
 ].map(([title,text],i)=>`<li><span class="r3-number">0${i+1}</span><div><strong>${E(title)}</strong><p>${E(text)}</p></div></li>`).join('')}</ol>`;
 const checkRows=[['income',pick('收入及到手口径','Income and net-income basis'),pick('核对工资、其他收入和收款期间。','Check payroll, other income and receipt periods.')],['expenses',pick('生活费用及付款','Living costs and payments'),pick('补齐分类，核对偿债是否已经包括。','Complete categories and check repayment inclusion.')],['liquid',pick('储备的动用限制','Access to reserves'),pick('核对持有人、锁定期及指定用途。','Check ownership, lock-in periods and earmarking.')],['protectionGap',pick('保障需求的依据','Basis for protection needs'),pick('按受保障人和风险事件整理资料。','Organize evidence by insured person and risk event.')]];
 const goals=()=>p.goals.length?p.goals.slice(0,3).map(g=>`<div class="r3-goal"><h3>${E(g.label||words[g.type]?.[p.language==='en'?1:0]||pick('已声明目标','Declared goal'))}</h3><p>${E((g.targetDate||pick('期限待确认','Date to confirm'))+' · '+({NEAR:pick('近期（两年内）','Near term (within two years)'),MEDIUM:pick('中期（二至五年）','Medium term (two to five years)'),LONG:pick('长期（五年以上）','Long term (over five years)'),PAST:pick('日期已过','Date has passed'),UNKNOWN:pick('期限待确认','Timing to confirm')})[g.horizon])} · ${E(pick('申报目标金额：','Declared target: ')+f(g.target))}</p>${g.funding.value!==null&&typeof g.target.value==='number'&&g.target.value>0?`<div class="r3-progress-track"><i style="width:${Math.min(100,Math.max(0,g.funding.value/g.target.value*100))}%"></i></div>`:`<div class="r3-progress-track" style="background:repeating-linear-gradient(135deg,#e8e0cf,#e8e0cf 4px,#fffcf4 4px,#fffcf4 8px)"></div>`}<p>${E(pick('已指定：','Assigned: ')+f(g.funding))} · ${E(pick('差额：','Gap: ')+f(g.gap))}</p>${g.sharedFunds?`<p class="r3-negative">${pick('资金重复关联，暂不计算差额。','Shared funding reference: gap not calculated.')}</p>`:''}</div>`).join(''):`<div class="r3-roadmap">${[pick('目标金额','Target amount'),pick('指定资金','Assigned funds'),pick('差额与日期','Gap and date')].map((x,i)=>`<div class="r3-stage"><b>${i+1}</b><h3>${E(x)}</h3><p>${pick('资料待补，不以零替代。','Information needed; not replaced with zero.')}</p></div>`).join('')}</div>`;
 function body(page){switch(page.id){
 case 'overview':return `<div class="r3-kpis">${kpi(pick('年化到手收入','Annualized net income'),m.annualIncome)}${kpi(pick('年化总支出','Annualized outflow'),m.annualExpenses)}${kpi(pick('年化净现金流','Annualized net cash flow'),m.annualSurplus)}${kpi(pick('本次净资产','Net assets at this date'),m.netWorth)}</div>${panel(pick('当月财务快照','Current monthly snapshot'),r3Donut(p,shortfall?[{label:pick('当月到手收入','Monthly net income'),value:m.income.value},{label:pick('支出超过收入的部分','Outflow above income'),value:m.deficit.value,negative:true}]:[{label:pick('总支出（含偿债）','Outflow incl. debt'),value:typeof m.expenses.value==='number'?m.expenses.value:null},{label:pick('非负结余部分','Non-negative surplus'),value:typeof m.surplus.value==='number'&&m.surplus.value>=0?m.surplus.value:null}],{title:pick('当月支出与结余构成','Monthly outflow and surplus composition'),centerLabel:shortfall?pick('总支出对照','Outflow comparison'):undefined,comparison:[{label:pick('到手收入','Net income'),value:m.income.value},{label:pick('总支出','Outflow'),value:m.expenses.value}]}),pick('上方前三项是当前月度口径年化，净资产是本次日期余额。','The first three KPIs annualize this monthly basis. Net assets are a balance at the saved date.'))}${pillars()}`;
 case 'executive':return `<div class="r3-grid">${panel(pick('四项关键发现','Four key findings'),numbered())}<div style="display:grid;gap:12px">${kpi(pick('月度净现金流','Monthly net cash flow'),m.surplus)}${kpi(pick('流动资产','Liquid assets'),m.liquid)}${kpi(pick('偿债占到手收入','Debt service / net income'),m.debtRatio,'ratio')}</div></div>${panel(pick('这份摘要如何使用','How to use this summary'),`<p>${pick('先看当前结果，再看背后的资料完整度。暂时缺项可以继续整理，不会自动转成负面结论。','Read the current result alongside its evidence completeness. Missing information can be completed; it does not automatically become an adverse conclusion.')}</p>`)}`;
 case 'income':return `${panel(pick('月度收入与支出','Monthly income and outflow'),r3Bars(p,flowRows,{title:page.title[p.language]}))}<div class="r3-grid">${panel(pick('同一口径年化','Annualized on the same basis'),r3Bars(p,[{label:pick('净现金流','Net cash flow'),value:m.annualSurplus}],{title:pick('年化净现金流','Annualized net cash flow')}),pick('当前月度口径 × 十二；非实际全年。','Current monthly basis × twelve; not an actual year.'))}${panel(pick('读取重点','Reading the result'),`<p>${pick('收入使用系统计算的到手金额。支出包括已核对关联的贷款付款。','Income uses the system net-income value. Outflow includes reconciled loan payments.')}</p><p>${good?E(shortfall?pick('本次存在缺口。','A shortfall is present.'):pick('本次结余非负。','Surplus is non-negative.')):pick('尚不能确定完整结余。','Complete surplus is not established.')}</p>${badge(good?pick('可计算','Computable'):pick('需补充资料','More information needed'),good?'':'unknown')}`)}</div>`;
 case 'flow':return `${panel(pick('登记支出的分类构成','Recorded spending composition'),r3Donut(p,expenseRows,{title:page.title[p.language]}),pick('仅比较同一币种的月度分类；年度费用须按原期间另核对。','Only monthly categories in the same currency are compared; annual costs retain their original period.'))}<div class="r3-grid">${panel(pick('已登记偿债','Recorded debt service'),kpi(pick('每月付款','Monthly payment'),m.debtPayments))}${panel(pick('承诺与可调整项目','Commitments and adjustability'),`<p>${pick('必要支出按客户登记的分类表达；其他项目是否可调整，须由客户确认。','Essential costs follow declared categories. Whether other items can change requires customer confirmation.')}</p>${badge(pick('不自动推定可削减','No assumed cuts'))}`)}</div>`;
 case 'stability':return `${panel(pick('当前日期与比较基准','Saved date and comparison basis'),r3Point(p))}<div class="r3-grid">${panel(pick('历史记录','Historical observations'),`<p>${pick('当前报告只引用一个保存日期。','This report cites one saved date.')}</p>${badge(pick('波动水平未建立','Volatility not established'),'unknown')}`)}${panel(pick('明确情景','Explicit scenarios'),p.scenarios.loan?.comparison?`<p>${pick('已保存贷款额外还款比较。完整模型见附录。','A loan extra-payment comparison is saved. See the appendix for the model.')}</p>${r3Bars(p,[{label:pick('基准利息','Baseline interest'),value:Number(p.scenarios.loan.comparison.baselineInterest)},{label:pick('情景利息','Scenario interest'),value:Number(p.scenarios.loan.totalInterest)}])}`:`<p>${pick('未保存可比较情景；不绘制虚构变化。','No comparable scenario is saved; no change is invented.')}</p>${badge(pick('比较条件待提供','Comparison conditions needed'),'unknown')}`)}</div>`;
 case 'allocation':return `${panel(pick('已申报权益的资产构成','Allocation of declared asset interests'),r3Donut(p,assetRows,{title:page.title[p.language]}))}<div class="r3-grid">${panel(pick('资产总额','Total assets'),kpi(pick('本次日期的余额','Balance at this date'),m.assets))}${panel(pick('分类核对','Category review'),`<p>${pick('净资产另扣除已登记负债。资产份额、估值日期和动用限制分别核对。','Net assets deduct recorded debts separately. Check ownership interest, valuation dates and access restrictions.')}</p><p>${E(pick('已声明目标数量：','Declared goals: ')+p.goals.length)}</p>`)}</div>`;
 case 'reserves':return `${panel(pick('当前覆盖月数','Current coverage'),r3Coverage(p,m.coverage))}<div class="r3-kpis" style="grid-template-columns:repeat(3,1fr)">${kpi(pick('流动资产','Liquid assets'),m.liquid)}${kpi(pick('每月总支出','Monthly outflow'),m.expenses)}${kpi(pick('必要支出覆盖','Essential-cost coverage'),m.essentialCoverage,'months')}</div>${panel(pick('储蓄结构','Savings structure'),r3Bars(p,moneyRows(p.assets.filter(r=>['BANK_ACCOUNT','CASH','FIXED_DEPOSIT'].includes(r.type))),{title:pick('储蓄项目','Savings records')}))}`;
 case 'goals':return `${panel(pick('目标与已指定资金','Goals and assigned funding'),goals())}${panel(pick('资金配置准备度','Allocation readiness'),`<div class="r3-state-strip">${badge(p.goals.length?pick('已有目标记录','Goals recorded'):pick('目标待补','Goals needed'),p.goals.length?'':'unknown')}${badge(p.goals.some(g=>g.funding.value!==null)?pick('部分资金已明确关联','Some funding explicitly linked'):pick('资金关联待确认','Funding links to confirm'),'unknown')}</div><p>${pick('目标时间表只采用客户已经声明的日期，不自动添加增长率或通胀。','The timeline uses declared dates only; growth and inflation rates are not added automatically.')}</p>`)}`;
 case 'liabilities':return `${panel(pick('负债与每月付款','Debts and monthly payments'),`<table class="r3-table"><thead><tr><th>${pick('项目','Record')}</th><th>${pick('未偿余额','Balance')}</th><th>${pick('每月付款','Monthly payment')}</th></tr></thead><tbody>${p.debts.slice(0,5).map(r=>`<tr><td>${E(name(r))}</td><td>${E(f(value(r)))}</td><td>${E(f(value(r.payment)))}</td></tr>`).join('')||`<tr><td colspan="3">${pick('尚无可列示明细','No item details available')}</td></tr>`}</tbody></table>`)}<div class="r3-kpis" style="grid-template-columns:repeat(3,1fr)">${kpi(pick('负债总额','Total liabilities'),m.debts)}${kpi(pick('负债／资产','Debt / assets'),m.debtToAsset,'ratio')}${kpi(pick('偿债／到手收入','Debt service / net income'),m.debtRatio,'ratio')}</div>${panel(pick('余额对照','Balance comparison'),r3Bars(p,[{label:pick('资产','Assets'),value:m.assets},{label:pick('负债','Debts'),value:m.debts}]))}`;
 case 'shock':return `${panel(pick('资金缓冲','Financial buffer'),r3Coverage(p,m.coverage))}<div class="r3-grid">${panel(pick('当前结余或缺口','Current surplus or shortfall'),kpi(pick('每月金额','Monthly amount'),m.surplus))}${panel(pick('明确目标下的备用资金','Reserve under an explicit target'),kpi(pick('目标差额','Target shortfall'),m.reserveGap),pick('未声明目标月数时，目标差额保持未知。','Without declared target months, a target gap remains unknown.'))}</div>${panel(pick('应变条件','Shock assumptions'),`<p>${pick('目前未预设收入减少比例或突发支出。可先整理需要检验的变化条件，再保存独立情景。','No income-reduction percentage or shock expense is assumed. Specify conditions to test, then save a separate scenario.')}</p>`)}`;
 case 'protection':return `${panel(pick('风险维度的资料可评估性','Evidence available across risk dimensions'),r3Radar(p),pick('实点：有计算依据；空点：待补依据。没有合成风险等级。','Filled: computable evidence. Open: evidence needed. No combined risk rating.'))}<div class="r3-grid">${panel(pick('保障需求差额','Protection needs gap'),kpi(pick('按个人与事件的需求模型','Person- and event-specific needs'),m.protectionGap))}${panel(pick('已登记保障','Recorded protection'),`<ul class="r3-small-list">${p.policies.slice(0,2).map(r=>`<li><span>${E(name(r))}</span><strong>${E(f(value(r)))}</strong></li>`).join('')||`<li>${pick('保单资料待确认','Policy records to confirm')}</li>`}</ul>`)}</div>`;
 case 'priorities':return `<div class="r3-priorities">${p.priorities.slice(0,4).map((key,i)=>`<section class="r3-priority">${r3Icon(['check','shield','wallet','arrow'][i],25)}<span class="r3-kicker" style="float:right">0${i+1}</span><h2>${E(why[key][0])}</h2><p>${E(why[key][1])}</p></section>`).join('')}</div>${panel(pick('为什么是这些事项','Why these priorities'),`<p>${E(p.state==='MISSING'?pick('资料缺项优先，因为它们影响后续结余与覆盖判断。','Missing records come first because they affect surplus and coverage.'):shortfall?pick('当前缺口优先，再看付款安排与可动用资金。','The present shortfall comes first, followed by commitments and accessible funds.'):pick('先核对储备与目标关联，再整理保障依据和复核日期。','Check reserves and goal links first, then protection evidence and the next review.'))}</p>`)}`;
 case 'roadmap':return `${panel(pick('从资料到安排，再到复核','From records to plans to review'),`<div class="r3-roadmap">${[[pick('接下来','Next'),pick('完成关键资料','Complete key records'),pick('确认金额、日期、币种与收入口径。','Confirm amounts, dates, currencies and income basis.')],[pick('资料确认后','Once confirmed'),pick('连接目标与资源','Link goals and resources'),pick('明确目标日期、资金引用与责任。','Confirm goal dates, funding links and responsibilities.')],[pick('有变化时','When things change'),pick('保存并继续比较','Save and compare again'),pick('更新版本，保留原报告作为比较背景。','Save a new version and retain the original report as context.')]].map(([stage,title,text],i)=>`<section class="r3-stage"><b>${i+1}</b><div class="r3-kicker">${E(stage)}</div><h3>${E(title)}</h3><p>${E(text)}</p></section>`).join('')}</div>`)}${panel(pick('先后依赖','Dependencies'),`<ul class="r3-small-list"><li>${pick('收支口径明确 → 才能解释完整结余','Confirm cash-flow basis → explain complete surplus')}</li><li>${pick('资金明确指定 → 才能比较目标差额','Assign funding explicitly → compare goal gaps')}</li><li>${pick('取得第二个保存日期 → 才能比较实际变化','Obtain another saved date → compare actual changes')}</li></ul>`)}`;
 case 'checklist':return `${panel(pick('本次复核清单','This review checklist'),`<table class="r3-table"><thead><tr><th style="width:30%">${pick('事项','Item')}</th><th style="width:23%">${pick('资料状态','Evidence state')}</th><th>${pick('下一步','Next move')}</th></tr></thead><tbody>${checkRows.map(([key,title,next])=>`<tr><td>${r3Icon('check',15)} ${E(title)}</td><td>${badge(m[key].value===null?pick('待补资料','Details needed'):pick('已有资料，待核对','Recorded; to review'),m[key].value===null?'unknown':'')}</td><td>${E(next)}</td></tr>`).join('')}</tbody></table>`)}${panel(pick('讨论时可以带上','Bring to the discussion'),`<div class="r3-state-strip">${[pick('本次保存版本','This saved version'),pick('金额凭证','Amount evidence'),pick('目标日期','Goal dates'),pick('具体问题','Specific questions')].map(x=>badge(x)).join('')}</div><p>${pick('清单为报告内容，不会自动将账户任务标记为完成。','This checklist is report content and does not automatically mark account tasks complete.')}</p>`)}`;
 case 'notes':return `${panel(pick('资料完整度','Evidence completeness'),`<div class="r3-state-strip">${badge(pick('已知金额','Known amounts'))}${badge(pick('估算：虚线标记','Estimate: dashed marker'))}${badge(pick('区间：保留上下限','Range: both bounds'))}${badge(pick('未知：斜线／空心','Unknown: hatch / open'),'unknown')}${badge(pick('缺口：红色／负号','Shortfall: red / minus'),'bad')}</div><p>${pick('已声明零值显示零；未知不会替代为零。所有图表与解释对应同一保存版本。','Declared zero is shown as zero; unknown is never replaced with zero. Charts and explanations use the same saved version.')}</p>`)}<div class="r3-note-grid">${[
 [pick('计算方法','Calculation basis'),pick('沿用现有到手收入与偿债去重计算。年化值为当月口径乘以十二，不是历史全年合计。','Existing net-income and debt-deduplication rules apply. Annualized values are this monthly basis times twelve, not actual annual totals.')],
 [pick('日期与假设','Date and assumptions'),`${p.asOfDate} · ${p.currency}. `+pick('不补默认预测。备用资金目标、情景变化及目标关联只采用明确声明。','No default forecast is inserted. Reserve targets, scenario changes and goal links require explicit declarations.')],
 [pick('专业边界','Scope boundaries'),pick('资料整理不等于投资、保险、税务或法律建议；申报不等于独立核实。','Preparation is not investment, insurance, tax or legal advice. Declarations are not independent verification.')],
 [pick('继续与提问','Continue and ask'),p.tier==='FREE'?pick('免费版使用规则说明，不调用模型。付费完整版为双语 RM69，约定后续四个问题。','The free edition uses rule-based explanations without model calls. The RM69 full bilingual edition includes four follow-up questions.'):pick('同一报告可重开下载。双语 RM69 约定后续四个问题；本轮为零调用候选，真实付费生成尚未开放。','Reopen and download this report. The RM69 bilingual product includes four follow-up questions; this zero-call candidate does not enable paid generation.')]
 ].map(([title,text])=>`<section><h2>${E(title)}</h2><p>${E(text)}</p></section>`).join('')}</div><div class="r3-source">${pick('资料版本','Saved version')} ${E(p.source.version)} · ${pick('资料摘要','Evidence digest')} ${E(p.evidenceDigest)}<br>${pick('计算摘要','Calculation digest')} ${E(p.calculationDigest)}</div>`;
 default:throw Error('FINANCE_R3_PAGE_UNKNOWN');
 }}
 const cover=page=>p.tier==='PAID'?`<img class="r3-background" alt="${E(pick('指定双语出版封面；装饰图不是客户数据','Approved bilingual publication cover; artwork is not customer data'))}" data-r3-asset="cover" src="${E(assets.cover||FINANCE_R3_ASSETS.cover.localPath)}"><div class="r3-cover-flag">${E(synthetic?pick('合成资料 · 版式审核','Synthetic data · layout review'):pick('保存版本报告','Saved-version report'))}</div><div class="r3-cover-meta"><strong>${E(p.displayName||pick('财务准备报告','Financial preparation report'))}</strong><span>${E(p.asOfDate)} · ${E(p.currency)}</span><span>${pick('第三版 · 中文正文','Edition 3 · English text')}</span><span>${pick('资料版本','Saved version')} ${E(p.source.version)}</span><span style="grid-column:1/-1;font-size:9px">${pick('封面为正式双语插图；个人结果见内页。','Cover is approved bilingual artwork; personal results appear inside.')}</span></div>`:`<img class="r3-background" data-r3-asset="body" alt="" src="${E(assets.body||FINANCE_R3_ASSETS.body.localPath)}"><div class="r3-content"><div class="r3-free-mark">PHIOS · ${pick('免费财务快照','FREE FINANCIAL SNAPSHOT')}</div><h1>${pick('先看清，<br>再安排。','A clearer picture.<br>A considered next step.')}</h1><p class="r3-lead">${pick('收入、资源、风险与行动路径的基础轮廓。使用已保存资料与现有系统计算，不调用模型。','A first view of cash flow, resources, risks and next steps. Based on saved information and existing calculations, without model calls.')}</p>${pillars()}<div class="r3-cover-meta"><strong>${E(p.displayName||pick('合成样本','Synthetic sample'))}</strong><span>${E(p.asOfDate)} · ${E(p.currency)}</span><span>${pick('第三版 · 中文','Edition 3 · English')}</span><span>${pick('资料版本','Saved version')} ${E(p.source.version)}</span></div></div>`;
 // Preserve the numbered analytical pages and appendices. Only the R3 job
 // supplies all three digest-verified sheets. Older editions keep their cover.
 const front=assets.title&&assets.summary&&assets.guide;
 const edition=p.tier==='FREE'?pick('免费财务快照','Basic Financial Snapshot'):pick('完整财务报告','Financial Full Report');
 const titleSheet=()=>`<img class="r3-background" src="${E(assets.title)}" alt="${pick('个人与家庭财务报告','Personal and Household Financial Report')}">
  <div class="r3-title-details"><h1>${E(edition)}</h1>
  <strong>${E(p.displayName||pick('本人保存的资料','My saved records'))}</strong>
  <p>${E(p.asOfDate)} · ${E(p.currency)} · ${pick('中文','English')} · ${pick('保存版本','Version')} ${E(p.source.version)}</p>
  ${synthetic?`<small>${pick('合成资料 · 版式审核','Synthetic data · layout review')}</small>`:''}
  ${p.tier==='FREE'?`<p>${pick('收入、资源、风险与行动路径的基础轮廓。使用已保存资料与现有系统计算，不调用模型。','A first view of cash flow, resources, risks and next steps. Based on saved information and existing calculations, without model calls.')}</p>${pillars()}`:''}</div>`;
 const introduction=()=>`<section class="r3-page" data-front="overview">
  <img class="r3-background" src="${E(assets.summary)}" alt="${pick('财务概览','Financial overview')}">
  ${['income','expenses','surplus','netWorth'].map((key,i)=>{
    const label=[pick('收入','Income'),pick('支出','Expenses'),pick('净现金流','Net cash flow'),pick('净资产','Net worth')][i];
    const value=f(m[key]);
    return `<strong class="r3-amount" style="left:${i%2?54:7}%;top:${i<2?24:38}%;font-size:${value.length>40?11:value.length>22?15:21}px" aria-label="${label} ${E(value)}">${E(value)}</strong>`;
  }).join('')}
  <p class="r3-front-text" style="top:53%">${E(interpretation({id:'overview'}))}</p>
  <p class="r3-front-text" style="top:70%">${pick('核对同月收支与负债，再查看备用资金。检查遗漏或重复的付款。','Check income, expenses and debt for the same month. Review reserves and look for missing or duplicate payments.')}</p>
  <p class="r3-front-text" style="top:86%">${E(p.asOfDate)} · ${E(p.currency)} · ${pick('保存版本','Saved version')} ${E(p.source.version)} · ${pick('未提供的金额不按零处理。','Missing amounts remain unknown.')}</p>
 </section><section class="r3-page" data-front="guide">
  <img class="r3-background" src="${E(assets.guide)}" alt="${pick('从现金流、资源、风险和行动四个角度阅读，先了解，再连接，最后复核。区分已记录、计算、估计与待核实的资料。','Read cash flow, resources, risks and actions together. Understand, connect, then review. Distinguish recorded facts, calculations, estimates and missing information.')}">
 </section>`;
 const htmlPages=p.pages.map(page=>{const theme=FINANCE_R3_THEMES[page.theme],title=page.title[p.language];return `<section class="r3-page ${page.id==='cover'&&p.tier==='FREE'?'r3-free-cover':''}" id="report-${page.id}" data-finance-page="${page.page}" data-page-id="${page.id}" data-theme="${page.theme}" style="--theme:${theme.color}">${page.id==='cover'?(front?titleSheet():cover(page)):`<img class="r3-background" alt="" data-r3-asset="body" src="${E(assets.body||FINANCE_R3_ASSETS.body.localPath)}"><div class="r3-running"><span>PHIOS · ${pick('财务准备报告','FINANCIAL PREPARATION')}</span><span>${E(synthetic?pick('合成资料审核','SYNTHETIC REVIEW'):p.asOfDate)}</span></div><div class="r3-content"><header class="r3-heading">${r3Icon(theme.icon,32)}<div><p class="r3-kicker">${E(theme[p.language==='en'?'en':'zh'])}</p><h1>${E(title)}</h1><p class="r3-subtitle">${E(p.asOfDate)} · ${E(p.currency)} · ${pick('同一保存版本，逐项核对','One saved version, reviewed one theme at a time')}</p></div></header>${body(page)}${page.id!=='notes'?`<aside class="r3-interpretation" ${page.interpretationSlot?`data-deepening-slot="${E(page.interpretationSlot.slotId)}"`:''}><h2>${pick('如何理解本页','Reading this page')}</h2><p>${E(interpretation(page))}</p></aside>`:''}</div>`}<footer class="r3-footer"><span>${E(p.displayName||'PHIOS')} · ${E(p.asOfDate)} · ${pick('保存版本','Saved version')} ${E(p.source.version)}</span><span>${p.tier==='FREE'?pick('免费版','Free edition'):pick('完整版','Full edition')} · ${page.page} / ${p.corePageCount}</span></footer></section>${front&&page.id==='cover'?introduction():''}`;}).join('');
 const extra=includeAppendices?financialR3Appendices(p):[];
 const appendixHtml=extra.map((page,index)=>`<section class="r3-page" data-finance-appendix="${index+1}" data-theme="${page.theme}" style="--theme:${FINANCE_R3_THEMES[page.theme].color}"><img class="r3-background" data-r3-asset="body" alt="" src="${E(assets.body||FINANCE_R3_ASSETS.body.localPath)}"><div class="r3-content"><header class="r3-heading">${r3Icon(FINANCE_R3_THEMES[page.theme].icon,32)}<div><p class="r3-kicker">${pick('专项附录','SPECIALIST APPENDIX')}</p><h1>${E(page.title)}</h1><p class="r3-subtitle">${E(p.asOfDate)} · ${E(p.currency)}</p></div></header><div class="r3-panel">${page.body}</div></div><footer class="r3-footer"><span>${E(p.displayName)} · ${E(p.asOfDate)} · ${pick('保存版本','Saved version')} ${E(p.source.version)}</span><span>${pick('附录','Appendix')} ${index+1} / ${extra.length}</span></footer></section>`).join('');
 return `<!doctype html><html lang="${p.language}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${E(pick('个人与家庭财务准备报告','Personal & Household Financial Preparation Report'))}</title><style>${FINANCE_R3_CSS}</style></head><body data-publication-version="${p.publicationVersion}" data-report-tier="${p.tier}"><main>${evidence?.recordedSource?`<nav class="ledger-nav">${p.pages.map(page=>`<a href="#report-${page.id}">${E(page.title[p.language])}</a>`).join("")}<a href="#ledger-cash">${pick("账本核对","Ledger reconciliation")}</a></nav>`:""}${htmlPages}${recordedReview(p,evidence,reportId)}${synthetic&&p.tier==="PAID"&&goalScenario?goalReview(p,goalScenario):""}${appendixHtml}</main></body></html>`;
}

// Only server-assembled evidence may supply the recorded ledger.
function recordedReview(p,evidence,reportId){
 const r=evidence?.recordedSource;
 if(!r)return '';
 const {evidenceDigest,...body}=evidence;
 if(sha256Hex(body)!==evidenceDigest||evidence.evidenceDigest!==p.evidenceDigest||r.asOfDate!==p.asOfDate||r.currency!==p.currency||
    evidence.source.version!==p.source.version||evidence.source.contentDigest!==p.source.contentDigest)
   throw Error('FINANCE_RECORDED_SOURCE_MISMATCH');
 const t=(zh,en)=>r3Pick(p,zh,en),locale=p.language;
 const money=n=>Number.isSafeInteger(n)?new Intl.NumberFormat(locale,{style:'currency',currency:r.currency}).format(n/(r.currency==='JPY'?1:100)):t('未知','Unknown');
 const rows=r.sourceRows.filter(x=>x.kind==='EXPENSE'),summary=r.sourceMode==='MONTHLY_SUMMARY';
 const counts=t('已关联凭证的支出笔数','Expenses with receipt references');
 const table=items=>'<table><tbody>'+items.map(([label,n])=>'<tr><th scope="row">'+E(label)+'</th><td>'+E(money(n))+'</td></tr>').join('')+'</tbody></table>';
 const section=(id,label,body)=>'<section id="ledger-'+id+'"><h2>'+label+'</h2>'+body+'</section>';
 const basis=[r.period,r.currency,t('保存版本','Saved version')+' '+p.source.version,
   summary?t('月汇总','Monthly summary'):t('逐笔记录','Transactions'),
   r.reviewState==='REVIEWED'?t('已复核','Reviewed'):t('资料未齐','Partial records'),reportId];
 const cash=[[t('收入','Income'),r.incomeMinor],[t('支出','Spending'),r.expenseMinor],[t('净现金流','Net cash flow'),r.surplusMinor]];
 const prior=r.previousExpenseMinor,current=r.expenseMinor;
 const change=prior==null||current==null?null:current-prior;
 const compare=[[r.previousPeriod,prior],[r.period,current],[t('记录差额','Recorded change'),change]];
 const peak=Math.max(prior??0,current??0);
 const chart=change!==null&&peak>0?compare.slice(0,2).map(([date,n])=>'<label>'+E(date)+' <meter max="'+peak+'" value="'+n+'"></meter></label>').join(''):'';
 const stock=r.balances;
 const unknown=t('未提供','Not supplied');
 const ratio=(a,b)=>Number.isSafeInteger(a)&&b>0?new Intl.NumberFormat(locale,{style:'percent',maximumFractionDigits:2}).format(a/b):unknown;
 const coverage=stock.liquidMinor!=null&&r.expenseMinor>0?
  new Intl.NumberFormat(locale,{maximumFractionDigits:2}).format(stock.liquidMinor/r.expenseMinor):unknown;
 const items=list=>list.length?'<ul>'+list.map(x=>'<li>'+E(x)+'</li>').join('')+'</ul>':'<p>'+unknown+'</p>';
 const holdings=[stock.liquidMinor,stock.investmentMinor,stock.propertyMinor];
 const total=holdings.every(Number.isSafeInteger)?holdings.reduce((a,b)=>a+b,0):null;
 if(total!==null&&!Number.isSafeInteger(total))throw Error('FINANCIAL_TOTAL_OVERFLOW');
 const net=total!=null&&stock.liabilityMinor!=null?total-stock.liabilityMinor:null;
 const stockTable=table([[t('可用现金','Accessible cash'),stock.liquidMinor],[t('投资','Investments'),stock.investmentMinor],
  [t('房产','Property'),stock.propertyMinor],[t('负债','Liabilities'),stock.liabilityMinor],[t('净资产','Net assets'),net]]);
 const note=s=>'<p>'+E(s)+'</p>';
 const details=section('data-basis',t('报告依据','Report basis'),note(p.asOfDate+' · '+r.period+' · '+r.currency+' · '+t('版本 ','Version ')+p.source.version)+
   note(t('仅计入截至报告日的同币种记录。内部划转不列为收入或支出。','Only same-currency records through the report date are included. Internal transfers are excluded.')))+
  section('overview',t('结余与流动性','Surplus and liquidity'),note(t('月结余 ÷ 收入','Monthly surplus ÷ income')+' = '+ratio(r.surplusMinor,r.incomeMinor))+
   note(t('可用现金 ÷ 已记录月支出（月）','Accessible cash ÷ recorded monthly spending (months)')+' = '+coverage))+
  section('spending',t('支出分布','Spending breakdown'),summary?note(t('汇总资料无分类明细。','Summary only. Categories unavailable.')):
   items(r.expenseCategories.map(x=>((Object.hasOwn(words,x.category)?words[x.category][locale==='en'?1:0]:x.category))+' · '+money(x.minor)+' · '+ratio(x.minor,r.expenseMinor))))+
  section('position',t('截至日资产与负债','Assets and liabilities at close'),stockTable+
   note(t('每项资产或债务仅采用最新余额。缺少类别时不推算净资产。','Latest balance per holding. Net assets require all asset and debt categories.')))+
  section('obligations',t('计划与实际付款','Planned and actual payments'),
   items(r.paymentPlans.map(x=>x.date+' · '+x.label+' · '+money(x.minor)+' / '+(x.actualRecordIds.length?money(x.actualPaidMinor):t('未关联付款','No linked payment'))))+
   note(t('计划金额不重复扣减。','Planned amounts are not deducted again.')));
 const extended=p.tier==='PAID'?section('liquidity',t('储备依据','Reserve basis'),
  note(t('已记录支出不等于必要支出。请先确认可动用余额和已指定用途。','Recorded spending may include discretionary items. Confirm accessible balances and existing commitments.'))+
  items(r.balanceSources.filter(x=>x.kind==='LIQUID').map(x=>x.date+' · '+money(x.minor))))+
  section('family',t('家庭责任与目标','Household commitments and goals'),items(r.goals.map(x=>x.date+' · '+x.label+' · '+money(x.minor)))+
   note(t('目标金额不等于已拨款。家庭成员资料须另获授权。','Targets do not establish funding. Other household members require separate authorization.')))+
  section('estate',t('传承资料清单','Estate inventory review'),items(r.balanceSources.map(x=>x.date+' · '+x.label+' · '+money(x.minor)))+
   note(t('逐项核实权属、担保、提名和受益人。请由专业人士复核权利归属。','Verify title, guarantees, nominations and beneficiaries with a professional.')))+
  section('action',t('下一次复核','Next review'),items([
    r.reviewState==='REVIEWED'?t('下月结账时复核新增交易。','Reconcile new transactions at next month end.'):t('先核对本期收支。','Reconcile this period first.'),
    net===null?t('补录缺失的资产或债务类别。','Complete missing asset or debt categories.'):t('确认每项余额的日期。','Check the date of each balance.'),
    ...(r.plans.length?[t('下一付款日 ','Next due date ')+r.plans.map(x=>x.date).sort()[0]]:[])]))+
  section('risk-capacity',t('风险承担能力','Capacity for risk'),note(t('当前结余','Current surplus')+' · '+money(r.surplusMinor))+
   note(t('结余不能替代风险意愿评估。先确认受限资产、必要开支和家庭责任。','Surplus does not measure willingness to take risk. Confirm restricted assets, essential costs and dependants first.')))+
  section('decision-review',t('决定前复核','Before committing funds'),note(
   r.surplusMinor==null?t('收支不全，暂不计算可分配额。','Incomplete flow. No allocation calculated.'):
   r.surplusMinor<0?t('本期支出高于收入。先核查到期款项和可动用储备。','Spending exceeds income. Review payments due and accessible reserves first.'):
   t('先核对尚未支付的计划，再确认结余中可分配的部分。','Check unpaid commitments before allocating any surplus.'))+
   note(t('尚无关联付款的计划数','Plans without a linked payment')+' · '+r.paymentPlans.filter(x=>!x.actualRecordIds.length).length))+
  section('method',t('计算依据','Calculation basis'),note(t('结余 = 收入 − 支出。净资产 = 现金 + 投资 + 房产 − 负债。分母缺失或为零时不计算比率。','Surplus = income − expenses. Net assets = cash + investments + property − liabilities. Ratios require a known positive denominator.'))):'';
 const paid=p.tier==='PAID'?section('behaviour',t('两个月的支出记录','Spending across two months'),
   table(compare)+chart+'<p>'+t('请核对两个月的记录是否完整，再判断变化原因。','Check completeness for both months before attributing the change.')+'</p>'):'';
 return '<article class="ledger-review"><h1>'+t('账本核对','Ledger reconciliation')+'</h1><p>'+basis.filter(Boolean).map(E).join(' · ')+'</p>'+
 details+section('cash',t('期间收支','Period cash flow'),table(cash))+
 section('tax',t('税务凭证','Tax records'),'<p>'+(summary?t('月汇总没有逐笔凭证资料。','Monthly summaries have no transaction-level receipt details.'):counts+' '+rows.filter(x=>x.receiptRef).length+' / '+rows.length)+' '+t('凭证关联不代表可抵税。','A reference does not establish tax eligibility.')+'</p>')+
 section('continuity',t('家庭连续性','Household continuity'),'<p>'+t('未来付款计划数','Upcoming payment plans')+' '+r.plans.length+' · '+t('目标数','Goals')+' '+r.goals.length+'</p><p>'+t('请核对共同权属与未偿债务。免费遗嘱草稿可独立填写，导入财务版本需另行同意。','Review joint ownership and outstanding debts. Start a free will independently or consent separately to import a financial version.')+'</p>')+paid+extended+'</article>';
}


export function renderBusinessReview(p,index,language){
 if((p.documentTier!==undefined&&index!==p.documentTier)||p.source.synthetic!==true||!['en','zh-Hans'].includes(language)||![0,1,2,3].includes(index))throw Error('BUSINESS_LOCAL_REVIEW_ONLY');
 const {source:s,y,income,ca,cl,assets,liabilities,operating,financing}=p;
 const {closing:b,management:m,flows:f,prior,budget}=s;
 const policy=p.policies[index-1],t=(en,zh)=>language==='en'?en:zh;
 const title=t(['Business Assessment','Business Snapshot','Business Intelligence','Business Strategic Review'],['企业自评','企业财务快照','企业财务洞察','企业战略复核'])[index];
 const num=new Intl.NumberFormat(language,{maximumFractionDigits:2});
 const fmt=x=>x==null?t('Unknown','未知'):typeof x==='number'?num.format(x):E(x);
 const table=(heads,rows)=>'<table><thead><tr>'+heads.split('|').map(h=>'<th>'+E(h)+'</th>').join('')+'</tr></thead><tbody>'+rows.map(row=>'<tr>'+row.map(v=>'<td>'+fmt(v)+'</td>').join('')+'</tr>').join('')+'</tbody></table>';
 function bars(rows){
  const max=Math.max(...rows.map(r=>r[1]));
  if(!(max>0)||rows.some(r=>!Number.isFinite(r[1])||r[1]<0))return '';
  return rows.map(([label,x])=>'<div>'+E(label)+' <meter max="'+max+'" value="'+x+'"></meter> '+fmt(x)+'</div>').join('');
 }
 const blocks=[];
 function add(id,en,zh,ref,body){
  if(p.evidence){
   const dependencies={strategy:'F01 F02 F03 M05','strategy-options':'F01 F02 F03 M05',resilience:'F02 M01 M05',
    'six-applied':'F01 F02 M01 M05',scenarios:'F01 F02 M01 M05',overview:'F01 F02 F03',cash:'F01 F02 F03','cash-outlook':'F02 M05',
    risk:'F02 M01 M05',questions:'F01 F02 F03',capital:'F01 F02 F03',professional:'F01 F02 F03',
    evidence:'F01 F02 F03 M01 M04 M05 M06',actions:'F02 M06'};
   const keys=dependencies[id]?.split(' ')||ref.match(/[FM]0[1-6]/g)||[];
   if(keys.length)ref=keys.map(k=>{
    const r=p.evidence[k];
    if(!r)throw Error('BUSINESS_REFERENCE_REQUIRED');
    return k+' · '+t('File ','文件 ')+r.file+' '+(r.page?t('p. ','页 ')+r.page:t('row ','行 ')+r.row)+' · '+r.digest.slice(0,10);
   }).join(' / ');
  }
  blocks.push({id,title:t(en,zh),ref:E(ref),body});
 }
 const consult='<a href="/professional/appointments/?service=business-organisation">'+t('Request a business consultation','申请企业咨询')+'</a>';
 const profit=table(t('Year|Sales|Gross profit|EBIT|Net profit','年度|收入|毛利|营业利润|净利'),income.map(r=>[r.year,r.sales,r.gross,r.ebit,r.net]));
 const cash=t('Operating cash less profit','经营现金流减净利润')+' '+fmt(operating-y.net);
 if(!index){
  add('assessment','Self-assessment','企业自评','F01 · F03',table(t('Sales|Net profit|Operating cash','收入|净利|经营现金流'),[[y.sales,y.net,operating]])+cash);
  add('readiness','Record readiness','资料准备','F01 · F02 · F03',t('Check the period, currency, closing balances and supporting bank records. Figures are self-reported.','核对期间、币种、期末余额及银行凭证。数字为自行申报。'));
  add('free-next','Next review','下一步','F03',t('Explain the difference using non-cash charges and movements in trade balances.','根据非现金费用及往来款变化核对差额。')+consult);
 }else{
  add('overview','Executive review','经营摘要','F01 · F03',profit+cash);
  add('lens','How to read the figures','证据指南','F01–03 · M01',t('F identifies financial statements. M identifies management inputs. Scenarios change stated inputs only. No audit opinion is inferred.','F 为财务报表，M 为管理资料。情景只改变列明的输入，不推断审计意见。'));
  add('profit','Profit bridge','损益勾稽','F01',table(t('Sales|Cost|Operating expense|Interest|Tax|Net','收入|成本|营运费用|利息|税|净利'),[[y.sales,y.cost,y.expense,y.interest,y.tax,y.net]])+bars(income.map(r=>[String(r.year),r.sales])));
  const [sales,cost,expense,interest]=budget;
  add('performance','Actual less budget','实际减预算','F01 · M04',table(t('Item|Actual|Budget|Variance','项目|实际|预算|差额'),[[t('Sales','收入'),y.sales,sales],[t('EBIT','营业利润'),y.ebit,sales-cost-expense],[t('Pre-tax','税前利润'),y.ebit-y.interest,sales-cost-expense-interest]].map(r=>[...r,r[1]-r[2]])));
  add('liquidity','Balance sheet','资产负债','F02',table(t('Assets|Liabilities|Equity|Current assets|Current liabilities|Ratio','资产|负债|权益|流动资产|流动负债|流动比率'),[[assets,liabilities,b.eq,ca,cl,p.current]]));
  add('cash','Cash reconciliation','现金勾稽','F02 · F03',table(t('Opening|Operations|Investing|Financing|Closing','期初|经营|投资|筹资|期末'),[[prior.cash,operating,f.capex,financing,b.cash]]));
  add('working-capital','Cash cycle in days','周转天数','F01 · F02',table('DSO|DIO|DPO|CCC',[[p.dso,p.dio,p.dpo,p.cycle]])+t('Average opening and closing balances × 365 divided by sales for receivables or cost of sales for inventory and payables. CCC = DSO + DIO − DPO.','期初期末平均余额 × 365，应收除以收入，存货及应付除以销售成本。CCC = DSO + DIO − DPO。'));
  add('ageing','Trade balances by age','往来账龄','M06 · F02',table(t('Days overdue|Receivables|Payables','逾期天数|应收|应付'),s.ageing.map((r,i)=>[[t('Not due','未到期'),'1–30','31–60','>60'][i],...r])));
  add('debt','Debt service','债务偿付','F01 · F02',table(t('Short debt|Long debt|EBIT|Interest|Cover','短债|长债|营业利润|利息|覆盖倍数'),[[b.std,b.ltd,y.ebit,y.interest,p.cover]])+t('Confirm maturity dates and covenants before assessing capacity.','评估偿付能力前核对到期日和贷款条款。'));
  if(index>1){
   add('cash-outlook','13-week conditional cash schedule','13 周条件现金表','M05',table(t('Week|Opening|Receipts|Payments|Closing','周|期初|收入|支付|期末'),p.weeks)+t('Lowest week','最低周次')+' '+p.low[0]+' · '+p.low[4]+' / '+t('Reference','参考线')+' '+m.floor+bars(p.weeks.map(w=>['W'+w[0],w[4]])));
   add('business-model','Value creation','价值创造','F01',t('Confirm product mix and unit contribution before attributing the gross profit change.','归因毛利变化前核实产品组合与单位贡献。')+bars(income.map(r=>[String(r.year),r.gross])));
   add('operations','Operating leverage','营运杠杆','F01',bars([[t('Cost of sales','销售成本'),y.cost],[t('Operating expenses','营运费用'),y.expense]])+t('Separate variable purchases from fixed commitments.','分拆变动采购和固定承诺。'));
   add('market','Revenue concentration (%)','收入集中度 (%)','M01',bars([[t('Largest customer','最大客户'),m.largest],[t('Top three','前三客户'),m.topThree]])+t('Check renewal dates and payment terms.','核对续约日期与付款条件。'));
   add('team','Team and authority','团队与权限','M01',t('Employees','员工人数')+' '+m.employees+' · '+t('Document a backup approver and test payment access.','记录备用审批人并测试付款权限。'));
   add('external','External evidence','外部证据','—',t('No dated public evidence supplied. Industry and country comparisons remain open.','尚无注明日期的公共证据，行业和国家比较待核实。'));
   add('six-applied','Six review perspectives','六项复核','F01 · M01 · M05',t('Connect margin, collections, capacity, customer mix, authority and external conditions. Verify supplier terms and external evidence separately.','联查毛利、收款、产能、客户组合、权限及外部环境。另核供应商条款与外部证据。'));
   add('risk','Cash exposure','现金风险','M05',t('Minimum less reference','最低值减参考线')+' '+fmt(p.low[4]-m.floor)+' · '+t('Review receipt timing before considering funding.','考虑融资前先核对回款时间。'));
  }
  const labels=t(['Collections +15 days','Sales −10%','Gross margin −3 pp','Capex +200','Sales −10%, margin −3 pp, collections +15 days'],['收款延迟 15 天','销售下降 10%','毛利率降 3 个百分点','资本支出增加 200','销售降 10%、毛利率降 3 个百分点、收款延迟 15 天']);
  add('scenarios','Conditional changes','条件情景','F01',table(t('Change|EBIT|Extra receivables|Extra capex','变化|营业利润|新增应收占用|额外资本支出'),p.scenarios.slice(0,policy.scenarioCount).map((r,i)=>[labels[i],...r]))+t('Fixed operating expenses. Extra receivables use scenario sales × 15 / 365 and do not predict closing cash.','营运费用固定。新增应收占用按情景收入 × 15 / 365 计算，不能推断期末现金。'));
  if(index===3){
   add('capital','Capital discipline','资本纪律','F03',t('Operating cash after recorded capital expenditure','经营现金扣除已记录资本支出')+' '+fmt(operating+f.capex));
   add('strategy-options','Compare options','方案比较','F03 · M05',t('Compare staged equipment payments with deferral. Obtain delivery dates, margins and cancellation costs before committing.','比较分期采购和延期采购，先核实交付时间、毛利与取消成本。'));
   add('resilience','Continuity stress','韧性压力','M01 · M05',t('Re-run the weekly schedule with confirmed collection delays from the largest customer.','根据最大客户确认的延迟回款时间重算周表。'));
   add('ownership','Ownership and governance','权属及治理','F02 · M01',t('Equity alone cannot establish voting rights. Review the shareholder register and signing mandate.','权益余额无法证明投票权，需核对股东名册与签字授权。'));
   add('succession','Succession','企业接班','M01',t('Identify interim management authority separately from share inheritance. Obtain local professional review.','区分临时经营权限与股份继承，交当地专业人士复核。'));
   add('roadmap','Twelve-month review','十二个月计划','M05 · M01',t('Q1 Finance verifies collections. Q2 Operations tests backup approval. Q3 Directors review investment gates. Q4 Owners rehearse succession.','第一季度财务核对收款，第二季度营运测试备用审批，第三季度董事复核投资条件，第四季度股东演练接班。'));
  }else add('actions','Priority actions','优先行动','F02',t('Finance should reconcile overdue invoices before the next payment run.','财务人员在下一轮付款前核对逾期发票。'));
  if(index>1){
   add('questions','Evidence questions','证据问答','F03',t('How much cash did operations generate?','经营产生多少现金？')+' '+fmt(operating)+' · '+cash);
   add('professional','Professional review','专业复核','F01–03',consult);
  }
  add('evidence','Source register','来源索引','F01–03 · M01',p.evidence?t('Synthetic files. Verify each cited page before relying on these figures.','合成文件。使用前请逐页核对所引资料。')+' '+E(s.version):t('Income, balance sheet, cash flow and management declarations. Synthetic version only. Original document pages and independent verification unavailable.','损益、资产负债、现金流及管理层申报。仅合成版本，无原件页码及独立核验。')+' '+E(s.version)+' '+E(p.digest));
 }
 const quote=policy?'USD '+policy.prices.USD/100+' · RM '+policy.prices.MYR/100+' · '+policy.includedFollowups+t(' questions / ',' 次追问 / ')+policy.followupValidityDays+t(' days',' 天'):t('Free','免费');
 return '<!doctype html><html lang="'+language+'"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><style>'+FINANCE_R3_CSS+'</style><main class="ledger-review" style="border-top:8px solid '+['#00756c','#00756c','#204faa','#a17b28'][index]+'"><h1>'+title+'</h1><p>'+E(s.company)+' · FY'+s.year+' · MYR × 1,000 · '+quote+'</p><p>'+t('Synthetic review only. Questions and purchases inactive.','仅合成审阅。追问与购买未开通。')+'</p>'+consult+'<nav>'+blocks.map(x=>'<a href="#'+x.id+'">'+x.title+'</a>').join(' · ')+'</nav>'+blocks.map(x=>'<section id="'+x.id+'"><h2>'+x.title+'</h2><small>'+x.ref+'</small><div>'+x.body+'</div></section>').join('')+'</main></html>';
}


import {compileR32} from '../calculation-runtime/publication-paths-r3-2.js';
import {exact} from '../calculation-runtime/range-arithmetic.js';

// Local synthetic goal declarations are separate from saved customer facts.
function goalReview(p,scenario){
 const {context,input}=scenario;
 if(!context.localPreview||!context.currentConsent||context.sourceDigest!==p.source.contentDigest||
    context.sourceDraftRef!==p.source.sourceRef||context.asOfDate!==p.asOfDate||input.currency!==p.currency||
    input.assets.some(a=>!p.assets.some(r=>r.id===a.ref&&r.currency===a.currency&&r.value===a.ownedValue.value)))
  throw Error('GOAL_SOURCE_MISMATCH');
 const t=(en,zh)=>r3Pick(p,zh,en);
 const run=data=>compileR32(context,data);
 const result=run(input);
 if(!result.allocationAudit.eligible||result.models.slice(0,4).some(x=>!x.eligible))
  throw Error('GOAL_DECLARATIONS_REQUIRED');
 const [,ret,,edu]=result.models;
 const format=new Intl.NumberFormat(p.language,{minimumFractionDigits:2,maximumFractionDigits:2});
 const fmt=v=>Number.isFinite(v)?format.format(v):'—';
 const table=(head,rows)=>'<table><thead><tr>'+head.split('|').map(h=>'<th>'+h+'</th>').join('')+'</tr></thead><tbody>'+rows.map(row=>'<tr>'+row.map(v=>'<td>'+E(v)+'</td>').join('')+'</tr>').join('')+'</tbody></table>';
 const chapter=(id,title,body)=>'<section class="goal-block" id="'+id+'"><h2>'+title+'</h2>'+body+'</section>';
 const funding=[input.educationFunding,input.retirementFunding];
 const titles=[t('Education','教育'),t('Retirement','退休')];
 const personal=funding.map(f=>f.contribution.value/(f.frequency==='MONTHLY'?1:12));
 const available=p.metrics.surplus.value;
 const residual=typeof available==='number'?available-personal[0]-personal[1]:null;
 const profile=funding.map((f,i)=>[titles[i],fmt(input.allocations.filter(a=>a.target===f.target).reduce((sum,a)=>sum+a.amount.value,0)),
  fmt(personal[i]),fmt(f.returnAssumption.value.value*100),fmt(f.feeAssumption.value.value*100),String(f.contributionEndYear)]);
 let body=chapter('goal-design',t('Funding assumptions','资金假设'),table(t('Goal|Assigned|Monthly equivalent|Return %|Fee %|Last deposit year','目标|指定资金|月均个人供款|回报 %|费用 %|供款截止年'),profile));
 body+=chapter('combined-goals',t('Competing goals','多目标分配'),t('Surplus after equivalent personal contributions, assuming both are additional to recorded spending','假设两项个人供款均未计入账本支出，扣除月均供款后的结余')+' '+fmt(residual));
 if(scenario.stress){
  const {incomeBps,expenseBps,essentialMinor}=scenario.stress;
  if(![incomeBps,expenseBps,essentialMinor].every(Number.isSafeInteger)||incomeBps<0||incomeBps>10000||
     expenseBps<0||expenseBps>100000||essentialMinor<=0)throw Error('GOAL_STRESS_INPUT');
  const scale=p.currency==='JPY'?1:100;
  const cents=n=>typeof n==='number'&&Number.isSafeInteger(Math.round(n*scale))?BigInt(Math.round(n*scale)):null;
  const income=cents(p.metrics.income.value),expenses=cents(p.metrics.expenses.value);
  const change=(n,bps)=>n===null?null:Number((n*BigInt(bps)+5000n)/10000n)/scale;
  const a=change(income,10000-incomeBps),b=change(expenses,10000+expenseBps);
  body+=chapter('resilience',t('Conditional cash flow','条件现金流'),table(t('Income decline %|Expense rise %|Income|Expenses|Balance','收入下降 %|开支增加 %|收入|支出|结余'),[[incomeBps/100,expenseBps/100,fmt(a),fmt(b),fmt(a===null||b===null?null:a-b)]]));
  const liquidIds=p.assets.filter(r=>r.currency===p.currency&&['CASH','BANK_ACCOUNT'].includes(r.type)).map(r=>r.id);
  const liquid=p.assets.filter(r=>liquidIds.includes(r.id));
  const gross=liquid.length&&liquid.every(r=>Number.isFinite(r.value))?liquid.reduce((sum,r)=>sum+r.value,0):null;
  const assigned=input.allocations.filter(r=>liquidIds.includes(r.assetRef)).reduce((sum,r)=>sum+r.amount.value,0);
  const denominator=essentialMinor/scale;
  body+=chapter('liquidity',t('Cash and bank coverage','现金与银行储备'),table(t('Essential costs / month|Gross|Assigned|Gross months|Unassigned months','每月必要开支|总额|已指定|总月数|未指定月数'),[[fmt(denominator),fmt(gross),fmt(assigned),fmt(gross===null?null:gross/denominator),fmt(gross===null?null:(gross-assigned)/denominator)]]));
 }
 const annual=t('Year|Open|Added|Growth|Need|Draw|Gap|Close','年份|期初|缴存|增长|需求|提款|不足|期末');
 function schedule(id,title,rows){
  const peak=Math.max(...rows.map(r=>r.closing.value));
  const chart=peak>0?rows.map(r=>'<div>'+r.year+' <meter max="'+peak+'" value="'+r.closing.value+'"></meter> '+fmt(r.closing.value)+'</div>').join(''):'';
  return chapter(id,title,table(annual,rows.map(r=>[r.year,...[r.opening.value,r.contributions.value,r.investmentGrowth.value,r.need.value,Math.min(r.available.value,r.need.value),r.gap.value,r.closing.value].map(fmt)]))+chart);
 }
 body+=schedule('education',titles[0],edu.rows);
 const first=input.retirement.retirementYear;
 body+=schedule('retirement-accumulation',t('Pre-retirement','退休前累积'),ret.rows.filter(r=>r.year<first));
 const spend=ret.rows.filter(r=>r.year>=first);
 for(let j=0;j<spend.length;j+=10)body+=schedule('retirement-spend-'+(1+j/10),t('Retirement withdrawals','退休支用')+' '+spend[j].year,spend.slice(j,j+10));
 const variants=[[t('Base','基准'),result]];
 for(const [name,zero,fee] of [[t('Zero return','零回报'),true,false],[t('Fee +1 pp','费用增加一个百分点'),false,true],[t('Combined','组合压力'),true,true]]){
  const copy=structuredClone(input);
  for(const f of [copy.educationFunding,copy.retirementFunding]){
   if(zero)f.returnAssumption.value=exact(0);
   if(fee)f.feeAssumption.value=exact(f.feeAssumption.value.value+.01);
  }
  variants.push([name,run(copy)]);
 }
 for(const [i,id] of [[3,'education-compare'],[1,'retirement-compare']]){
  body+=chapter(id,(i===3?titles[0]:titles[1])+t(' sensitivity','敏感性'),table(t('Scenario|First shortfall|Nominal unmet|Final balance','情景|首个不足年|名义不足|期末余额'),variants.map(([name,v])=>{
   const model=v.models[i];return [name,model.rows.find(r=>r.gap.value>0)?.year??'—',fmt(model.totalUnmet?.value),fmt(model.remaining?.value)];
  })));
 }
 const stages=input.education.stages;
 if(stages.length===2&&stages[0].subject!==stages[1].subject){
  const alternate=structuredClone(input);
  alternate.education.stages[1].startYear=stages[0].startYear;
  const path=run(alternate).models[3];
  body+=chapter('education-two-child',t('Two children starting together','两名子女同年入学'),t('Replacement scenario only. Total unmet if both start in ','仅替代基准情景。两人同时入学年份及名义不足 ')+stages[0].startYear+' · '+fmt(path.totalUnmet?.value));
 }
 body+=chapter('lifetime-cashflow',t('Separate goal accounts','专项资金时间线'),table(t('Year|Education need|Education gap|Retirement need|Retirement gap','年份|教育需求|教育不足|退休需求|退休不足'),ret.rows.map(r=>{
  const a=edu.rows.find(x=>x.year===r.year);return [r.year,fmt(a?.need.value),fmt(a?.gap.value),fmt(r.need.value),fmt(r.gap.value)];
 })));
 body+=chapter('risk-capacity',t('Willingness and capacity','意愿与承担能力'),t('Risk willingness is unrecorded. Review the cash left after contributions and the first unmet year separately from personal preferences.','风险意愿未记录。分别核对调拨后的剩余现金、首次不足年份和个人意愿。'));
 body+=chapter('action',t('Review plan','复核计划'),table(t('When|Responsible role|Check','时间|责任角色|复核内容'),[
  [t('Before the next deposit','下次供款前'),t('Account holder','账户持有人'),t('Check spending for duplicate transfers','核对支出与调拨是否重复')],
  [String(stages[0].startYear),t('Family','家庭'),t('Confirm fees and available capital','确认费用及可动用资金')],
  [String(first),t('Account holder','账户持有人'),t('Refresh spending and withdrawal assumptions','更新开支及提款假设')]]));
 body+=chapter('family',t('Family responsibilities','家庭责任'),t('Confirm who pays each education stage and who could take over if contributions stop.','核对各教育阶段的承担人和供款中断时的替代安排。')+table(t('Start|Years|Annual tuition|Living|Other|Inflation %','开始|年数|学费|生活费|其他|通胀 %'),stages.map(a=>[a.startYear,a.years,fmt(a.tuition.value),fmt(a.living.value),fmt(a.other.value),fmt(a.inflation.value.value*100)])));
 body+=chapter('estate',t('Estate preparation','遗产准备'),t('Review joint interests, debts, nominations, guardians and executor intentions separately. Assigned funding does not establish inheritance rights.','分别核对共有权益、债务、受益人、监护及执行人意向。专项拨款不代表继承权。'));
 body+=chapter('decision-review',t('Decision review','选择复核'),t('Compare the first shortfall dates before changing contributions. Check the effect on accessible reserves.','改变供款前先比较首个不足年份，再核对可动用储备的变化。'));
 body+=chapter('method',t('Method and limits','计算与边界'),t('Period-end deposits. Net factor = (1 + return) × (1 − fee), converted to the contribution period. Opening includes newly released capital. Withdrawals are capped at available funds. Nominal gaps are not present capital requirements. Annual spending and inflation %','期末缴款。净增长因子 = (1 + 回报率) × (1 − 费用率)，按缴款期换算。期初含新解限资本。提款以可用资金为限。名义缺口不代表今日所需本金。年度支出与通胀 %')+' '+fmt(input.retirement.annualSpending.value)+' · '+fmt(input.retirement.inflation.value.value*100));
 return '<article class="ledger-review goal-review"><h1>'+t('Synthetic funding scenarios','合成资金情景')+'</h1><p>'+E(p.asOfDate)+' · '+E(p.currency)+' · '+E(p.source.contentDigest)+'</p>'+body+'</article>';
}
