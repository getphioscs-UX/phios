import {compileFinancialPublicationR3} from '../../functions/financial/holistic-planning-product/publication-r3-projection.js';
import assert from 'node:assert/strict';import fs from 'node:fs';import path from 'node:path';
import {localAccount} from './local-account.mjs';import {draftApi} from '../../functions/account/financial-will-draft-store.js';import {createFinancialGrant,revokeFinancialGrant} from '../../functions/professional/consent/financial-purpose-grants.js';import {onRequestPost as reportApi} from '../../functions/api/account-financial-report.js';import {buildFinancialReportEvidence} from '../../functions/financial/holistic-planning-product/factual-report-job.js';
const directory=fs.mkdtempSync(path.resolve('.tmp/financial-recorded-private-')),a=localAccount({databasePath:path.join(directory,'isolated.sqlite'),privateDirectory:path.join(directory,'private')});
const previous=a.env.ASSETS.fetch;a.env.ASSETS.fetch=async request=>new URL(request.url).pathname.startsWith('/assets/reports/')?new Response(fs.readFileSync('.'+new URL(request.url).pathname)):previous(request);
a.env.PHIOS_ENVIRONMENT='production'; // Original free-vs-paid gate only; this is a LOCAL synthetic account.
const payload={asOfDate:'2026-12-31',baseCurrency:'MYR',monthlyIncome:'999999',monthlyExpenses:'1',recordedData:{version:'FINANCIAL_RECORDED_DATA_R1',scope:'PERSONAL',currency:'MYR',period:'2026-12',entries:[{id:'income',date:'2026-12-01',currency:'MYR',kind:'INCOME',minor:1200000,category:'SALARY',label:'Synthetic salary',reviewed:true},{id:'expense',date:'2026-12-02',currency:'MYR',kind:'EXPENSE',minor:1000000,category:'OTHER',label:'Synthetic living',reviewed:true}],summaries:[],plans:[],balances:[],goals:[],reviewedPeriods:['MYR:2026-12']}};
try{
 const saved=await(await draftApi(a.context({action:'save',draftType:'FINANCIAL',purpose:'FINANCIAL_PLANNING',saveConsent:true,retentionConsent:true,expiresAt:new Date(Date.now()+86400000).toISOString(),payload}))).json();assert(saved.savedDraftRef);
 const grant=await createFinancialGrant(a.context({}),{source:saved.savedDraftRef,purpose:'REPORT',language:'en',scopes:['people','incomeStreams','expenses','assets','liabilities','guarantees','policies','goals','assumptions'],expiresAt:saved.expiresAt});
 const request={savedDraftRef:saved.savedDraftRef,grantId:grant.grantId,language:'en',publicationVersion:'FINANCE_PUBLICATION_R3',reportTier:'FREE'};
 const evidence=await buildFinancialReportEvidence(a.context({}),request);assert.equal(evidence.metrics.monthlyIncome,12000);assert.equal(evidence.metrics.monthlyExpenses,10000);assert.equal(evidence.metrics.cashFlowSurplus,2000);
 // Both language projections consume this one precomputed evidence object; neither reruns FDR/FCR.
 const beforeEvidence=JSON.stringify(evidence),en=compileFinancialPublicationR3(evidence,{tier:'PAID',language:'en'}),zh=compileFinancialPublicationR3(evidence,{tier:'PAID',language:'zh-Hans'});
 for(const key of ['evidenceDigest','source','asOfDate','currency','metrics','goals','assumptions'])assert.deepEqual(en[key],zh[key],`bilingual factual parity: ${key}`);
 assert.equal(JSON.stringify(evidence),beforeEvidence);assert.equal(en.language,'en');assert.equal(zh.language,'zh-Hans');
 let response=await reportApi(a.context({...request,action:'prepare'}));assert.equal(response.status,200,await response.clone().text());const job=await response.json();assert.equal(job.providerCalls,0);
 const open=()=>reportApi(a.context({...request,action:'open',jobId:job.jobId}));const first=await(await open()).text();assert.equal((first.match(/data-finance-page=/g)||[]).length,8);assert(!first.includes('999999')&&!first.includes('999,999'));
 assert(fs.readdirSync(path.join(directory,'private')).length>0,'private artifact must be written to the actual isolated filesystem');assert.equal(await(await open()).text(),first);
 // Preview quotation is not an issued report or a payment. Reuse the saved version and consent.
 for(const currency of ['USD','MYR'])for(const reportLocale of ['en','zh-Hans','bilingual']){
  const preview=await reportApi(a.context({...request,action:'preview',reportTier:'PAID',currency,reportLocale}));
  assert.equal(preview.status,200,await preview.clone().text());const value=await preview.json();
  assert.equal(value.price.amountMinor,currency==='USD'?(reportLocale==='bilingual'?2200:1900):(reportLocale==='bilingual'?7900:6900));
  assert.equal(value.price.reportLocale,reportLocale);assert.equal(value.price.bilingual,reportLocale==='bilingual');
  assert.equal(value.price.includedFollowups,4);assert.equal(value.price.wholeOrderProviderCapUSD,5);assert.equal(value.price.quotationOnly,true);assert.equal(value.providerCalls,0);
  assert.deepEqual(value.savedDraftRef,evidence.source);
 }
 const paid=await reportApi(a.context({...request,action:'prepare',reportTier:'PAID'}));assert.equal(paid.status,409);assert.equal((await paid.json()).providerCalls,0);
 const foreign=a.context({...request,action:'open',jobId:job.jobId},{owner:'synthetic-other'});assert.notEqual((await reportApi(foreign)).status,200);
 await revokeFinancialGrant(a.context({}),grant.grantId);assert.notEqual((await open()).status,200);
 console.log('PASS actual encrypted recorded revision → original REPORT consent → FDR/FCR → original free report Handler → filesystem private artifact → exact reopen; stale scalar excluded; paid gate, cross-owner and withdrawal preserved. Local synthetic fixture, no Provider/payment/Production writes.');
}finally{a.sql.close();}
