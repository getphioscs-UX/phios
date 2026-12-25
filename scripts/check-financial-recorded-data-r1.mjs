import assert from 'node:assert/strict';
import {validateRecordedData,recordedFinancialSnapshot} from '../functions/account/financial-recorded-data-r1.js';
import {parseRecordedFinancialCsv,recordedFinancialCsv} from '../assets/customer-ui/js/surfaces/financial-recorded-csv.js';
import {renderRecordedFinancialSnapshot} from '../assets/customer-ui/js/surfaces/financial-recorded-snapshot.js';
const base={version:'FINANCIAL_RECORDED_DATA_R1',scope:'PERSONAL',currency:'MYR',period:'2026-12',entries:[],summaries:[],plans:[],balances:[],goals:[],reviewedPeriods:[]};
const row=(id,kind,minor,extra={})=>({id,date:'2026-12-10',currency:'MYR',kind,minor,category:'OTHER',label:id,reviewed:false,...extra});
const data=structuredClone(base);data.entries=[row('salary','INCOME',1200000),row('daily','EXPENSE',8000),row('housing','EXPENSE',792000),row('other','EXPENSE',200000),row('own-transfer','TRANSFER',999999)];
data.plans=[{id:'next-loan',date:'2027-01-01',currency:'MYR',minor:792000,label:'Next month loan'}];
data.balances=[{id:'cash-old',holdingRef:'bank',date:'2026-11-30',currency:'MYR',kind:'LIQUID',minor:2800000,label:'Bank'},{id:'cash-now',holdingRef:'bank',date:'2026-12-20',currency:'MYR',kind:'LIQUID',minor:3000000,label:'Bank'},{id:'future',holdingRef:'bank',date:'2027-01-01',currency:'MYR',kind:'LIQUID',minor:9000000,label:'Bank'}];
const snapshot=recordedFinancialSnapshot(data,{asOfDate:'2026-12-31'});
assert.equal(snapshot.expenseMinor,1000000);assert.equal(snapshot.surplusMinor,200000);assert.equal(snapshot.balances.liquidMinor,3000000);assert.equal(snapshot.sourceRows.length,4);assert.equal(snapshot.transfers.length,1);assert.equal(snapshot.plans.length,1);assert.equal(snapshot.providerCalls,0);
const old=structuredClone(snapshot);data.entries[1].minor=10000;assert.equal(recordedFinancialSnapshot(data,{asOfDate:'2026-12-31'}).expenseMinor,1002000);assert.equal(old.expenseMinor,1000000,'previous delivered content is not mutated');
const unknown=recordedFinancialSnapshot(base,{asOfDate:'2026-12-31'});assert.equal(unknown.incomeMinor,null);assert.equal(unknown.expenseMinor,null);assert.equal(unknown.balances.liquidMinor,null);
const other=structuredClone(data);other.entries.push(row('usd','EXPENSE',999999,{currency:'USD'}));assert.equal(recordedFinancialSnapshot(other,{asOfDate:'2026-12-31'}).expenseMinor,1002000);
const summary=structuredClone(base);summary.summaries=[{id:'month',period:'2026-12',currency:'MYR',incomeMinor:1200000,expenseMinor:1000000,label:'Reviewed month',reviewed:true}];assert.equal(recordedFinancialSnapshot(summary,{asOfDate:'2026-12-31'}).surplusMinor,200000);assert.throws(()=>recordedFinancialSnapshot(summary,{asOfDate:'2026-12-15'}),/PERIOD_END/);
summary.entries=[row('overlap','EXPENSE',100)];assert.throws(()=>validateRecordedData(summary),/SOURCE_OVERLAP/);
for(const edit of [x=>x.scope='FAMILY',x=>x.entries.push({...x.entries[0]}),x=>x.entries[0].minor=-1,x=>x.entries[0].date='2026-02-30',x=>x.entries[0].receiptRef='https://private.invalid/object',x=>x.entries[0].planRef='missing',x=>x.accountId='forged']){const x=structuredClone(data);edit(x);assert.throws(()=>validateRecordedData(x));}
const duplicateBalance=structuredClone(data);duplicateBalance.balances.push({...data.balances[1],id:'same-date'});assert.throws(()=>recordedFinancialSnapshot(duplicateBalance,{asOfDate:'2026-12-31'}),/BALANCE_DATE_CONFLICT/);
const csv='row_id,date,type,amount,currency,category,description\r\nsalary,2026-12-01,INCOME,12000.00,MYR,SALARY,"Salary, synthetic"\r\nliving,2026-12-02,EXPENSE,10000.00,MYR,OTHER,"Known \"\"quoted\"\" expense"\r\n';
const imported=parseRecordedFinancialCsv(csv);assert.equal(imported[1].label,'Known "quoted" expense');assert.equal(imported[0].minor,1200000);assert.deepEqual(parseRecordedFinancialCsv(recordedFinancialCsv(imported)),imported);
assert.throws(()=>parseRecordedFinancialCsv(csv+csv.split('\r\n')[1]+'\r\n'),/CSV_ROW/);assert.throws(()=>parseRecordedFinancialCsv(csv.replace('10000.00','-10000')),/CSV_ROW/);assert.throws(()=>parseRecordedFinancialCsv(csv.replace('2026-12-02','2026-02-30')),/CSV_ROW/);
assert(recordedFinancialCsv([{...imported[0],label:'=HYPERLINK("untrusted")'}]).includes("'=HYPERLINK"));
const expenseOnly=structuredClone(base);expenseOnly.entries=[row('only','EXPENSE',1)];assert.equal(recordedFinancialSnapshot(expenseOnly,{asOfDate:'2026-12-31'}).incomeMinor,null);expenseOnly.reviewedPeriods=['MYR:2026-12'];assert.equal(recordedFinancialSnapshot(expenseOnly,{asOfDate:'2026-12-31'}).reviewState,'PARTIAL');expenseOnly.entries[0].reviewed=true;assert.equal(recordedFinancialSnapshot(expenseOnly,{asOfDate:'2026-12-31'}).incomeMinor,0);
globalThis.document={documentElement:{lang:'en'}};const cents=structuredClone(base);cents.entries=[row('one','INCOME',10000),row('two','EXPENSE',9999)];const rendered=renderRecordedFinancialSnapshot(recordedFinancialSnapshot(cents,{asOfDate:'2026-12-31'}),{version:1});assert(rendered.includes('99.99')&&rendered.includes('0.01'),'customer display must preserve actual minor units');for(const lang of ['en','zh-Hans']){
 globalThis.document.documentElement.lang=lang;
 const html=renderRecordedFinancialSnapshot(recordedFinancialSnapshot(cents,{asOfDate:'2026-12-31'}),{version:3});
 assert(html.includes('?service=financial-consultation')&&html.includes(lang==='en'?'Saved version':'已保存版本'));
}
delete globalThis.document;
console.log('PASS recorded financial sources: RM10000 outflow, RM2000 surplus, dated RM30000 stock, transfer/plan/currency isolation, immutable prior view, unknowns, summary overlap, references and scope rejection. No storage or Provider calls.');
