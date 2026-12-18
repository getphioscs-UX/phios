// Owner Business Reality Intelligence Commercial Integration Master, 2026-12-16.
// Consumed by the existing Commerce registry/economics; never an entitlement ledger.
export const BUSINESS_POLICY_VERSION='BUSINESS-COST-R1';
import {fixedUsdMinor} from './global-pricing-r1.js';
const rows=[
 ['BUSINESS_SNAPSHOT',14900,3900,10,100,40,100,5000,50000,20,1,2.7,.7,.6,4,1,6,1],
 ['BUSINESS_INTELLIGENCE',29900,7900,25,300,100,250,20000,200000,40,2,5.4,1.4,1.2,8,2,12,3],
 ['BUSINESS_STRATEGIC_REVIEW',59900,15900,50,800,250,500,50000,500000,80,5,11,3.6,2.4,17,4,26,5]
];
export const BUSINESS_PRODUCTS=Object.freeze(rows.map(([key,myr,usd,files,pages,ocrPages,totalMB,spreadsheetRows,cells,questions,ocr,main,review,followup,llm,infrastructure,technology,scenarios])=>Object.freeze({
 key,productId:'COM-'+key.replaceAll('_','-'),policyVersion:BUSINESS_POLICY_VERSION,
 prices:Object.freeze({MYR:myr,USD:fixedUsdMinor(myr)}),companyCount:1,maxFiles:files,maxDocumentPages:pages,maxOcrPages:ocrPages,maxFileBytes:25000000,maxUploadBytes:totalMB*1000000,maxSpreadsheetRows:spreadsheetRows,maxSpreadsheetCells:cells,
 includedFollowups:questions,followupValidityDays:30,maxFollowupOutputTokens:1500,maxFollowupMicroUsd:25000,targetFollowupMicroUsd:15000,followupPolicyVersion:'BUSINESS-FOLLOWUP-R2',normalFollowupBudgetMicroUsd:questions*25000,extraFollowupBudgetMicroUsd:questions*5000,scenarioCount:scenarios,
 capsMicroUsd:Object.freeze(Object.fromEntries(Object.entries({OCR:ocr,MAIN:main,REVIEW:review,FOLLOWUP:followup,LLM:llm,INFRASTRUCTURE:infrastructure,TECHNOLOGY:technology}).map(([k,v])=>[k,Math.round(v*1000000)])))
})));
export function businessProduct(reference){return BUSINESS_PRODUCTS.find(p=>p.key===reference||p.productId===reference)||null;}
export const BUSINESS_DOCUMENT_GOVERNANCE=Object.freeze({version:'BUSINESS-DOCUMENT-GOVERNANCE-R1',visibility:'UPLOADER_ONLY',sharing:false,retentionDays:Object.freeze([1,7,30,90]),defaultRetentionDays:30,publicKnowledgeAllowed:false,trainingAllowed:false,crossAccountDeduplicationAllowed:false,freeRawDocumentPersistenceAllowed:false});
// Integer MYR cents, conservative round-up; tax collected is excluded by caller.
export function businessContribution(reference,{netRevenueMinor,currency='MYR',usdToMyrMilli=5000,paymentMinor,riskMinor}={}){
 const p=businessProduct(reference);if(!p||!['MYR','USD'].includes(currency)||![netRevenueMinor,usdToMyrMilli].every(v=>Number.isSafeInteger(v)&&v>0))throw Error('BUSINESS_ECONOMICS_INPUT_REQUIRED');
 const revenue=BigInt(netRevenueMinor),fx=BigInt(usdToMyrMilli),ceil=(a,b)=>(a+b-1n)/b;
 const revenueMyr=currency==='MYR'?revenue:revenue*fx/1000n;
 const payment=paymentMinor===undefined?ceil(revenueMyr*6n,100n)+100n:BigInt(paymentMinor);
 const risk=riskMinor===undefined?ceil(revenueMyr*5n,100n):BigInt(riskMinor);
 if(payment<0n||risk<0n)throw Error('BUSINESS_ECONOMICS_INPUT_REQUIRED');
 const technology=ceil(BigInt(p.capsMicroUsd.TECHNOLOGY)*fx,10000000n),contribution=revenueMyr-payment-risk-technology;
 return {policyVersion:BUSINESS_POLICY_VERSION,currency:'MYR',netRevenueMinor:Number(revenueMyr),paymentReserveMinor:Number(payment),riskReserveMinor:Number(risk),technologyReserveMinor:Number(technology),contributionMinor:Number(contribution),marginBasisPoints:Number(contribution*10000n/revenueMyr),minimumMet:contribution*100n>=revenueMyr*65n,targetMet:contribution*100n>=revenueMyr*75n,stressTest:true,liveExchangeRate:false};
}
