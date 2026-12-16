import {recordedFinancialSnapshot} from '../../account/financial-recorded-data-r1.js';
import {sha256} from '../calculation-runtime/stable-digest.js';
const fail=code=>{throw Object.assign(Error(code),{code,status:422});};
export function adaptRecordedFinancialSource(payload,{purpose='REPORT'}={}){
 if(!['REPORT','WILL_IMPORT'].includes(purpose))fail('FINANCIAL_RECORDED_PURPOSE_INVALID');
 if(!payload.recordedData)return {input:payload,recorded:null};
 const recorded=recordedFinancialSnapshot(payload.recordedData,{asOfDate:payload.asOfDate}),input=structuredClone(payload),old=input.inventory||{};
 if((old.people||[]).length>1)fail('FINANCIAL_RECORDED_SELF_SCOPE_REVIEW_REQUIRED');
 const divisor=recorded.currency==='JPY'?1:100,person=old.people?.[0]?.personId;
 const inv={people:old.people||[],incomeStreams:[],expenses:[],assets:[],liabilities:[],guarantees:old.guarantees||[],policies:old.policies||[],goals:old.goals||[],assumptions:old.assumptions||[],disclosure:{...old.disclosure}};
 for(const group of ['incomeStreams','expenses','assets','liabilities'])delete inv.disclosure[group];
 const fact=(minor,label,extra={})=>({label,currency:recorded.currency,representation:minor===null?'UNKNOWN':'EXACT',disclosureState:minor===null?'NOT_YET_PROVIDED':'SELF_REPORTED',...(minor!==null?{value:minor/divisor}:{}),...extra});
 const recordedGoalIds=new Set(recorded.goals.map(g=>g.id));inv.goals=[...inv.goals.filter(g=>!recordedGoalIds.has(g.goalId||g.recordId)),...recorded.goals.map(g=>{const prior=old.goals?.find(r=>(r.goalId||r.recordId)===g.id);return {...prior,...fact(g.minor,g.label,{recordId:g.id,goalId:g.id,type:prior?.type||'OTHER',targetDate:g.date})};})];
 if(recordedGoalIds.size)delete inv.disclosure.goals;
 // Partial actual receipts remain available to the recorded cash-flow policy,
 // but are not promoted to a recurring salary for long-horizon projections.
 inv.incomeStreams=[fact(recorded.reviewState==='REVIEWED'?recorded.incomeMinor:null,'Recorded receipts',{recordId:'RECORDED_INCOME',frequency:'MONTHLY',grossOrNet:'NET',ownerReferences:person?[person]:[]})];
 const cats=recorded.sourceMode==='MONTHLY_SUMMARY'?[{category:'RECORDED_TOTAL',minor:recorded.expenseMinor}]:recorded.expenseCategories;
 if(cats.length>100)fail('FINANCIAL_RECORDED_CATEGORY_REVIEW_REQUIRED');
 inv.expenses=cats.length?cats.map((r,i)=>fact(r.minor,r.category,{recordId:'RECORDED_EXPENSE_'+i,frequency:'MONTHLY',type:'OTHER',ownerReferences:person?[person]:[]})):[fact(null,'Recorded outflow',{recordId:'RECORDED_EXPENSE_0',frequency:'MONTHLY'})];
 for(const row of recorded.balanceSources){const current=row.date===recorded.asOfDate,previous=(row.kind==='LIABILITY'?old.liabilities:old.assets)?.find(r=>(r.assetId||r.liabilityId||r.recordId)===row.holdingRef);const item=fact(current?row.minor:null,row.label,{recordId:row.holdingRef,documentReference:'RECORDED:'+row.id,valuationDate:row.date});
  if(row.kind==='LIABILITY')inv.liabilities.push({...item,liabilityId:row.holdingRef,ownerReferences:previous?.ownerReferences||[],repayment:{representation:'UNKNOWN',disclosureState:'NOT_YET_PROVIDED'}});
  else inv.assets.push({...item,assetId:row.holdingRef,type:{LIQUID:'BANK_ACCOUNT',INVESTMENT:'LISTED_SECURITY',PROPERTY:'PROPERTY'}[row.kind],ownershipMode:previous?.ownershipMode||'UNKNOWN',ownerReferences:previous?.ownerReferences||[],estateInclusion:previous?.estateInclusion||'UNKNOWN'});
 }
 const assetIds=new Set(inv.assets.map(r=>r.assetId)),debtIds=new Set(inv.liabilities.map(r=>r.liabilityId));
 if(purpose==='REPORT'&&(inv.goals.some(g=>(g.relatedAssetRefs||[]).some(id=>!assetIds.has(id)))||inv.guarantees.some(g=>(g.relatedLiabilityRefs||[]).some(id=>!debtIds.has(id)))))fail('FINANCIAL_RECORDED_FUNDING_REFERENCE_REVIEW_REQUIRED');
 const meta=input.publicationFacts||{schemaVersion:'FINANCE_PUBLICATION_FACTS_V1'};
 if(purpose==='REPORT'&&meta.scenarios?.length)fail('FINANCIAL_RECORDED_SCENARIO_REBIND_REQUIRED');
 const previousAssetMeta=meta.assets||[];meta.assets=inv.assets.map(r=>({...previousAssetMeta.find(a=>a.ref===r.assetId),ref:r.assetId,valuationDate:r.valuationDate}));
 meta.income=[{ref:'RECORDED_INCOME',...(person?{personRef:person}:{})}];meta.expenses=inv.expenses.map(r=>({ref:r.recordId,paymentState:'PAID',internalTransfer:false,...(person?{personRef:person}:{})}));
 input.inventory=inv;input.publicationFacts=meta;input.baseCurrency=recorded.currency;
 // Legacy scalar amounts never override authoritative recorded entries.
 for(const k of ['monthlyIncome','monthlyExpenses','monthlyDebtRepayment','liquidAssets','investments','property','liabilities'])delete input[k];
 return {input,recorded};
}
export async function bindRecordedFinancialSnapshot(snapshot,recorded){
 if(!recorded)return snapshot;
 const body=structuredClone(snapshot.snapshotPayload);delete body.digest;
 const debtRows=recorded.sourceRows.filter(r=>r.kind==='EXPENSE'&&['LOAN','DEBT_PAYMENT'].includes(r.category));
 body.recordedFlow={version:'RECORDED_ACTUAL_FLOW_R1',period:recorded.period,currency:recorded.currency,reviewState:recorded.reviewState,incomeMinor:recorded.incomeMinor,expenseMinor:recorded.expenseMinor,debtMinor:recorded.reviewState==='REVIEWED'&&recorded.sourceMode==='TRANSACTIONS'?debtRows.reduce((n,r)=>n+r.minor,0):null,sourceRefs:recorded.sourceRows.map(r=>'RECORDED:'+r.id),minorScale:recorded.currency==='JPY'?1:100};
 body.digest=await sha256(body);const core={...snapshot,snapshotPayload:body,snapshotId:'FRS-'+body.digest.slice(0,24).toUpperCase()};delete core.digest;return {...core,digest:await sha256(core)};
}
