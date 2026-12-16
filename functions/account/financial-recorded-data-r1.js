// Versioned account-draft content; this module creates no store or authority.
const fail=code=>{throw Object.assign(Error(code),{code,status:422});};
const plain=v=>v&&typeof v==='object'&&!Array.isArray(v);
const date=v=>typeof v==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(v)&&Number.isFinite(Date.parse(v))&&new Date(v).toISOString().slice(0,10)===v;
const month=v=>typeof v==='string'&&/^\d{4}-(0[1-9]|1[0-2])$/.test(v);
const currencies=new Set(['MYR','USD','SGD','GBP','EUR','AUD','CNY','HKD','JPY']);
const keys=(v,allowed)=>{if(!plain(v)||Object.keys(v).some(k=>!allowed.includes(k)))fail('FINANCIAL_RECORD_FIELD_INVALID');};
const text=(v,max=200)=>typeof v==='string'&&v.length<=max&&!/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/.test(v);
const money=v=>Number.isSafeInteger(v)&&v>=0&&v<=999999999999;
function rows(value,allowed,check){
 if(!Array.isArray(value)||value.length>300)fail('FINANCIAL_RECORD_LIMIT');
 const seen=new Set();for(const row of value){keys(row,allowed);if(typeof row.id!=='string'||!/^[A-Za-z0-9_-]{1,64}$/.test(row.id)||seen.has(row.id))fail('FINANCIAL_RECORD_ID_INVALID');seen.add(row.id);check(row);}
}
export function validateRecordedData(value){
 keys(value,['version','scope','currency','period','entries','summaries','plans','balances','goals','reviewedPeriods']);
 // Family/business records require their existing subject authorization seam;
 // a client scope selector cannot grant that access through an owner draft.
 if(value.version!=='FINANCIAL_RECORDED_DATA_R1'||value.scope!=='PERSONAL'||!currencies.has(value.currency)||!month(value.period))fail('FINANCIAL_RECORD_SELECTION_INVALID');
 const common=r=>{if(!currencies.has(r.currency)||!text(r.label)||!r.label.trim())fail('FINANCIAL_RECORD_VALUE_INVALID');};
 rows(value.entries,['id','date','currency','kind','minor','category','label','reviewed','receiptRef','planRef'],r=>{
  common(r);if(!date(r.date)||!['INCOME','EXPENSE','TRANSFER'].includes(r.kind)||!money(r.minor)||r.minor===0||!text(r.category,80)||typeof r.reviewed!=='boolean')fail('FINANCIAL_RECORD_VALUE_INVALID');
  // Receipt IDs are references only, never URLs or caller-selected storage keys.
  for(const k of ['receiptRef','planRef'])if(r[k]!==undefined&&r[k]!==null&&(typeof r[k]!=='string'||!/^[A-Za-z0-9_-]{1,128}$/.test(r[k])))fail('FINANCIAL_RECORD_REFERENCE_INVALID');
 });
 rows(value.summaries,['id','period','currency','incomeMinor','expenseMinor','label','reviewed'],r=>{common(r);if(!month(r.period)||!money(r.incomeMinor)||!money(r.expenseMinor)||typeof r.reviewed!=='boolean')fail('FINANCIAL_RECORD_VALUE_INVALID');});
 rows(value.plans,['id','date','currency','minor','label'],r=>{common(r);if(!date(r.date)||!money(r.minor))fail('FINANCIAL_RECORD_VALUE_INVALID');});
 rows(value.balances,['id','holdingRef','date','currency','kind','minor','label'],r=>{common(r);if(typeof r.holdingRef!=='string'||!/^[A-Za-z0-9_-]{1,64}$/.test(r.holdingRef)||!date(r.date)||!['LIQUID','INVESTMENT','PROPERTY','LIABILITY'].includes(r.kind)||!money(r.minor))fail('FINANCIAL_RECORD_VALUE_INVALID');});
 rows(value.goals,['id','date','currency','minor','label'],r=>{common(r);if(!date(r.date)||!money(r.minor))fail('FINANCIAL_RECORD_VALUE_INVALID');});
 if(!Array.isArray(value.reviewedPeriods)||value.reviewedPeriods.length>120||value.reviewedPeriods.some(x=>typeof x!=='string'||!currencies.has(x.slice(0,3))||x[3]!==':'||!month(x.slice(4)))||new Set(value.reviewedPeriods).size!==value.reviewedPeriods.length)fail('FINANCIAL_REVIEW_PERIOD_INVALID');
 const plans=new Map(value.plans.map(r=>[r.id,r]));if(value.entries.some(r=>r.planRef&&(!plans.has(r.planRef)||plans.get(r.planRef).currency!==r.currency)))fail('FINANCIAL_PLAN_REFERENCE_MISSING');
 for(const currency of currencies){const summaries=value.summaries.filter(r=>r.currency===currency),periods=new Set();for(const r of summaries){if(periods.has(r.period)||value.entries.some(e=>e.currency===currency&&e.date.startsWith(r.period)&&e.kind!=='TRANSFER'))fail('FINANCIAL_PERIOD_SOURCE_OVERLAP');periods.add(r.period);}}
 return structuredClone(value);
}
export function recordedFinancialSnapshot(value,{asOfDate}={}){
 const data=validateRecordedData(value);
 if(!date(asOfDate)||asOfDate.slice(0,7)!==data.period)fail('FINANCIAL_SNAPSHOT_DATE_INVALID');
 const inCurrency=r=>r.currency===data.currency,entries=data.entries.filter(r=>inCurrency(r)&&r.date.startsWith(data.period)&&r.date<=asOfDate),summary=data.summaries.find(r=>inCurrency(r)&&r.period===data.period);
 if(summary&&asOfDate!==new Date(Date.UTC(Number(data.period.slice(0,4)),Number(data.period.slice(5)),0)).toISOString().slice(0,10))fail('FINANCIAL_SUMMARY_REQUIRES_PERIOD_END');
 const sum=rows=>rows.reduce((n,r)=>{const next=n+r.minor;if(!Number.isSafeInteger(next))fail('FINANCIAL_TOTAL_OVERFLOW');return next;},0);
 const actual=entries.filter(r=>r.kind!=='TRANSFER'),income=actual.filter(r=>r.kind==='INCOME'),expenses=actual.filter(r=>r.kind==='EXPENSE');
 const complete=data.reviewedPeriods.includes(data.currency+':'+data.period)&&entries.every(r=>r.reviewed)&&(!summary||summary.reviewed)&&asOfDate===new Date(Date.UTC(Number(data.period.slice(0,4)),Number(data.period.slice(5)),0)).toISOString().slice(0,10);
 const incomeMinor=summary?.incomeMinor??(income.length||complete?sum(income):null);
 const expenseMinor=summary?.expenseMinor??(expenses.length||complete?sum(expenses):null);
 // Each named balance is a dated stock: use only its latest observation, never
 // sum successive observations of the same holding or include future values.
 const balances=new Map();for(const r of data.balances.filter(r=>inCurrency(r)&&r.date<=asOfDate)){const key=r.holdingRef,prior=balances.get(key);if(prior&&(prior.date===r.date||prior.kind!==r.kind))fail('FINANCIAL_BALANCE_DATE_CONFLICT');if(!prior||prior.date<r.date)balances.set(key,r);}
 const selectedBalances=[...balances.values()],stock=kind=>{const rs=selectedBalances.filter(r=>r.kind===kind);return rs.length?sum(rs):null;};
 const expenseCategories=Object.entries(Object.groupBy(expenses,r=>r.category)).map(([category,rs])=>({category,minor:sum(rs),recordIds:rs.map(r=>r.id)}));
 const previousPeriod=new Date(Date.UTC(Number(data.period.slice(0,4)),Number(data.period.slice(5))-2,1)).toISOString().slice(0,7);
 const previousSummary=data.summaries.find(r=>inCurrency(r)&&r.period===previousPeriod),previousExpenses=data.entries.filter(r=>inCurrency(r)&&r.kind==='EXPENSE'&&r.date.startsWith(previousPeriod));
 const previousExpenseMinor=previousSummary?.expenseMinor??(previousExpenses.length||data.reviewedPeriods.includes(data.currency+':'+previousPeriod)?sum(previousExpenses):null);
 const paymentPlans=data.plans.filter(inCurrency).map(plan=>({...plan,actualPaidMinor:sum(data.entries.filter(r=>r.currency===plan.currency&&r.kind==='EXPENSE'&&r.planRef===plan.id&&r.date<=asOfDate)),actualRecordIds:data.entries.filter(r=>r.currency===plan.currency&&r.kind==='EXPENSE'&&r.planRef===plan.id&&r.date<=asOfDate).map(r=>r.id)}));
 return {version:'FINANCIAL_RECORDED_SNAPSHOT_R1',scope:data.scope,currency:data.currency,period:data.period,asOfDate,sourceMode:summary?'MONTHLY_SUMMARY':'TRANSACTIONS',reviewState:complete?'REVIEWED':'PARTIAL',incomeMinor,expenseMinor,surplusMinor:incomeMinor!==null&&expenseMinor!==null?incomeMinor-expenseMinor:null,expenseCategories,previousPeriod,previousExpenseMinor,balances:{liquidMinor:stock('LIQUID'),investmentMinor:stock('INVESTMENT'),propertyMinor:stock('PROPERTY'),liabilityMinor:stock('LIABILITY')},sourceRows:summary?[summary]:actual,transfers:entries.filter(r=>r.kind==='TRANSFER'),balanceSources:selectedBalances,plans:data.plans.filter(r=>inCurrency(r)&&r.date>asOfDate),paymentPlans,goals:data.goals.filter(inCurrency),providerCalls:0};
}
