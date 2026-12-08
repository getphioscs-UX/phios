const fail=()=>{throw Object.assign(new Error('FINANCIAL_STATEMENT_ROWS_INVALID'),{code:'FINANCIAL_STATEMENT_ROWS_INVALID',status:422});};
const validDate=value=>typeof value==='string'&&/^\d{4}-\d\d-\d\d$/.test(value)&&new Date(value).toJSON()?.slice(0,10)===value;
const asMinor=value=>{
 const text=String(value);
 if(!/^\d{1,8}(?:\.\d{1,2})?$/.test(text))fail();
 const [units,fraction='']=text.split('.');
 return Number(units)*100+Number(fraction.padEnd(2,'0'));
};
function isSubjectOnlyInventory(inventory) {
 if(!inventory)return true;
 if(typeof inventory!=='object'||Array.isArray(inventory)||!Array.isArray(inventory.people)||inventory.people.length!==1)return false;
 return Object.entries(inventory).every(([group,rows])=>group==='people'||group==='disclosure'||(Array.isArray(rows)&&rows.length===0));
}
export function financialStatementPeriod(input) {
 const rows=input.statementRows;
 if(rows===undefined)return null;
 if(input.baseCurrency!=='MYR'||!validDate(input.asOfDate)||!Array.isArray(rows)||!rows.length||rows.length>100||!isSubjectOnlyInventory(input.inventory))fail();
 const period=input.asOfDate.slice(0,7), seen=new Set();
 const totals={LIVING:0,LOAN:0};
 for(const row of rows){
  if(!row||typeof row!=='object'||Object.keys(row).length!==7||!['MANUAL','CSV'].includes(row.source)||
     typeof row.id!=='string'||!/^[A-Za-z0-9_-]{1,48}$/.test(row.id)||seen.has(row.source+':'+row.id)||
     !validDate(row.date)||row.date.slice(0,7)!==period||row.date>input.asOfDate||
     !Number.isSafeInteger(row.minor)||row.minor<=0||row.minor>9999999999||
     !Object.hasOwn(totals,row.category)||!Object.hasOwn(totals,row.originalCategory)||
     (row.category==='LOAN'?row.loanRef!=='CURRENT_LOAN':row.loanRef!==null))fail();
  seen.add(row.source+':'+row.id);
  totals[row.category]+=row.minor;
 }
 if(totals.LIVING!==asMinor(input.monthlyExpenses)||totals.LOAN!==asMinor(input.monthlyDebtRepayment||0)||
    (totals.LOAN>0&&asMinor(input.liabilities||0)===0))fail();
 return {period,currency:'MYR',livingMinor:totals.LIVING,loanMinor:totals.LOAN,outflowMinor:totals.LIVING+totals.LOAN,rows};
}
