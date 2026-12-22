import {r32Fixture} from '../../scripts/financial-r3-2-fixtures.mjs';
import {compileFinancialPublicationR3} from '../../functions/financial/holistic-planning-product/publication-r3-projection.js';
import assert from 'node:assert/strict';import fs from 'node:fs';import path from 'node:path';
import {localAccount} from './local-account.mjs';import {draftApi} from '../../functions/account/financial-will-draft-store.js';import {createFinancialGrant,revokeFinancialGrant} from '../../functions/professional/consent/financial-purpose-grants.js';import {onRequestPost as reportApi} from '../../functions/api/account-financial-report.js';import {buildFinancialReportEvidence} from '../../functions/financial/holistic-planning-product/factual-report-job.js';
const directory=fs.mkdtempSync(path.resolve('.tmp/financial-recorded-private-')),a=localAccount({databasePath:path.join(directory,'isolated.sqlite'),privateDirectory:path.join(directory,'private')});
const previous=a.env.ASSETS.fetch;a.env.ASSETS.fetch=async request=>new URL(request.url).pathname.startsWith('/assets/reports/')?new Response(fs.readFileSync('.'+new URL(request.url).pathname)):previous(request);
a.env.PHIOS_ENVIRONMENT='production'; // Original free-vs-paid gate only; this is a LOCAL synthetic account.
const payload={asOfDate:'2026-12-31',baseCurrency:'MYR',monthlyIncome:'999999',monthlyExpenses:'1',recordedData:{version:'FINANCIAL_RECORDED_DATA_R1',scope:'PERSONAL',currency:'MYR',period:'2026-12',entries:[{id:'income',date:'2026-12-01',currency:'MYR',kind:'INCOME',minor:1200000,category:'SALARY',label:'Synthetic salary',reviewed:true},{id:'expense',date:'2026-12-02',currency:'MYR',kind:'EXPENSE',minor:1000000,category:'OTHER',label:'Synthetic living',reviewed:true}],summaries:[{id:'last',period:'2026-11',incomeMinor:1100000,expenseMinor:900000,currency:'MYR',label:'Prior month',reviewed:true}],plans:[{id:'next',date:'2027-01-09',currency:'MYR',minor:32000,label:'QA rent'}],balances:[['bank','LIQUID',4800000],['investments','INVESTMENT',5740000]].map(([holdingRef,kind,minor])=>({id:'b_'+holdingRef,holdingRef,kind,minor,date:'2026-12-31',currency:'MYR',label:holdingRef})),goals:[{id:'goal',date:'2028-02-01',currency:'MYR',minor:600000,label:'QA goal'}],reviewedPeriods:['MYR:2026-12']}};
try{
 const saved=await(await draftApi(a.context({action:'save',draftType:'FINANCIAL',purpose:'FINANCIAL_PLANNING',saveConsent:true,retentionConsent:true,expiresAt:new Date(Date.now()+86400000).toISOString(),payload}))).json();assert(saved.savedDraftRef);
 const grant=await createFinancialGrant(a.context({}),{source:saved.savedDraftRef,purpose:'REPORT',language:'en',scopes:['people','incomeStreams','expenses','assets','liabilities','guarantees','policies','goals','assumptions'],expiresAt:saved.expiresAt});
 const request={savedDraftRef:saved.savedDraftRef,grantId:grant.grantId,language:'en',publicationVersion:'FINANCE_PUBLICATION_R3',reportTier:'FREE'};
 const evidence=await buildFinancialReportEvidence(a.context({}),request);assert.equal(evidence.metrics.monthlyIncome,12000);assert.equal(evidence.metrics.monthlyExpenses,10000);assert.equal(evidence.metrics.cashFlowSurplus,2000);
 // Both language projections consume this one precomputed evidence object; neither reruns FDR/FCR.
 const beforeEvidence=JSON.stringify(evidence),en=compileFinancialPublicationR3(evidence,{tier:'PAID',language:'en'}),zh=compileFinancialPublicationR3(evidence,{tier:'PAID',language:'zh-Hans'});
 for(const key of ['evidenceDigest','source','asOfDate','currency','metrics','goals','assumptions'])assert.deepEqual(en[key],zh[key],`bilingual factual parity: ${key}`);
 assert.equal(JSON.stringify(evidence),beforeEvidence);assert.equal(en.language,'en');assert.equal(zh.language,'zh-Hans');
 const {renderFinancialPublicationR3}=await import('../../functions/financial/holistic-planning-product/publication-r3-renderer.js');
 const {loadFinancialR3Assets}=await import('../../functions/financial/holistic-planning-product/publication-r3-assets.js');
 const assets=await loadFinancialR3Assets(a.context({}),{front:true});
 for(const language of ['en','zh-Hans'])for(const tier of ['FREE','PAID']){
  const projection=compileFinancialPublicationR3(evidence,{language,tier});
  const goalScenario=r32Fixture(projection);
  goalScenario.stress={incomeBps:2000,expenseBps:1000,essentialMinor:550000};
  const html=renderFinancialPublicationR3(projection,{assets,synthetic:true,evidence,reportId:'QA',goalScenario});
  assert.equal(html.includes('id="retirement-spend-2"'),tier==='PAID');
  if(tier==='PAID'){
   assert(html.includes('id="resilience"')&&html.includes('-1,400.00'));
   const denied=structuredClone(goalScenario);denied.context.currentConsent=false;
   assert.throws(()=>renderFinancialPublicationR3(projection,{assets,synthetic:true,goalScenario:denied}),/GOAL_SOURCE/);
  }
  assert(html.includes('id="ledger-tax"')&&html.includes('href="#ledger-cash"'));
  for(const key of ['behaviour','liquidity','family','estate','action','method','decision-review','risk-capacity'])
   assert.equal(html.includes('id="ledger-'+key+'"'),tier==='PAID');
  for(const key of ['data-basis','overview','cash','spending','position','obligations','tax','continuity'])
   assert(html.includes('id="ledger-'+key+'"'));
  assert(html.includes('QA rent')&&html.includes('16.67%')&&html.includes('4.8'));
  assert.equal(html.includes('QA goal'),tier==='PAID');
  assert(!html.includes('method-sheet'));
  const changed=structuredClone(evidence);changed.recordedSource.incomeMinor++;
  assert.throws(()=>renderFinancialPublicationR3(projection,{assets,evidence:changed}),/SOURCE_MISMATCH/);
  assert.throws(()=>renderFinancialPublicationR3(projection,{assets,evidence:{...evidence,evidenceDigest:'wrong'}}),/SOURCE_MISMATCH/);
  assert.equal((html.match(/data-finance-page=/g)||[]).length,projection.pages.length);
  assert(html.includes('12,000 MYR')&&html.includes('2,000 MYR'));
  assert(html.includes(language==='en'?'Missing amounts remain unknown':'未提供的金额不按零处理'));
  if(process.env.PHIOS_REPORT_PRINT_QA==='1'&&process.send)await new Promise((resolve,reject)=>process.send({language,tier,html},e=>e?reject(e):resolve()));
 }
 let response=await reportApi(a.context({...request,action:'prepare'}));assert.equal(response.status,200,await response.clone().text());const job=await response.json();assert.equal(job.providerCalls,0);
 const open=()=>reportApi(a.context({...request,action:'open',jobId:job.jobId}));const first=await(await open()).text();assert.equal((first.match(/data-finance-page=/g)||[]).length,8);assert(!first.includes('999999')&&!first.includes('999,999'));
 assert.equal((first.match(/data-front=/g)||[]).length,2);
 assert(first.includes('12,000 MYR')&&first.includes('10,000 MYR')&&first.includes('2,000 MYR'));
 assert(!first.includes('src="/assets/'),'private artifact must be self contained');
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


// Small independent integer identities exercise the local projection without shipping the R2 ledger.
import {businessEvidencePreview} from '../../functions/financial/holistic-planning-product/factual-report-job.js';
import {renderBusinessReview} from '../../functions/financial/holistic-planning-product/publication-r3-renderer.js';
import {businessStageCostPredicate} from '../../functions/provider-cost/business-stage-cost-r1.js';
{
 const env={PHIOS_ENVIRONMENT:'local-test',syntheticOwner:'owner',syntheticCompany:'Review <demo>'};
 const balance={cash:10,ar:0,inv:0,ppe:0,ap:0,std:0,ltd:0,eq:10};
 const source={synthetic:true,owner:env.syntheticOwner,company:env.syntheticCompany,version:'test-1',currency:'MYR',
  unit:1000,consent:true,year:2025,years:[2023,2024,2025].map(year=>[year,10,6,4,0,0]),
  prior:balance,closing:balance,flows:{dep:0,capex:0,debt:0,distribution:0},budget:[10,6,4,0],
  ageing:Array.from({length:4},()=>[0,0]),management:{employees:1,floor:5,largest:50,topThree:100},
  receipts:Array(13).fill(1),payments:Array(13).fill(1)};
 await documentAcceptance(source);
 const p=businessEvidencePreview(env,source);
 assert.equal(p.current,null);assert.equal(p.cover,null);assert.equal(p.y.net,0);assert.equal(p.weeks[12][4],10);
 for(const change of [{owner:'other'},{company:'other'},{consent:false},{payments:[]},{closing:{...balance,ar:null}},
  {closing:{...balance,eq:9}},{flows:{...source.flows,dep:1}},{ageing:[[1,0],...source.ageing.slice(1)]}])
  assert.throws(()=>businessEvidencePreview(env,{...source,...change}),/BUSINESS_/);
 assert.throws(()=>businessEvidencePreview({...env,PHIOS_ENVIRONMENT:'production'},source),/PREVIEW_SCOPE/);
 for(const [i,r] of p.policies.entries()){
  assert.deepEqual([r.prices.USD,r.prices.MYR,r.includedFollowups,r.followupValidityDays,r.scenarioCount],
   [[3900,14900,20,30,1],[7900,29900,40,30,3],[15900,59900,80,30,5]][i]);
  assert.throws(()=>businessStageCostPredicate(r.productId,{costClass:'MODEL',bound:1,
   payload:{sourceVersion:r.policyVersion,spendStage:'FOLLOWUP',maxOutputTokens:r.maxFollowupOutputTokens+1,followupPolicyVersion:r.followupPolicyVersion}}));
 }
 for(const language of ['en','zh-Hans'])for(const [i,count] of [3,12,22,27].entries()){
  const html=renderBusinessReview(p,i,language);
  assert.equal(html.match(/<section id=/g)?.length,count);
  assert(!html.includes('<demo>')&&!html.includes('capsMicroUsd'));
  assert.equal(html.includes('id="scenarios"'),i>0);
  assert.equal(html.includes('id="cash-outlook"'),i>1);
  assert.equal(html.includes('id="succession"'),i===3);
 }
 console.log('PASS synthetic Business tiers, scope, statement reconciliation, policy, token ceiling and locale sections.');
}

import {registerHooks} from 'node:module';
import {createHash,randomBytes} from 'node:crypto';
import {PDFDocument} from 'pdf-lib';
import {preflightBusinessDocument,businessCsvRows} from '../../assets/customer-ui/js/surfaces/business-document-preflight.js';
import {businessDocumentReview,checkBusinessDocumentLimits} from '../../functions/financial/holistic-planning-product/factual-report-job.js';

export async function documentAcceptance(source,emit=()=>{}){
 const folder=fs.mkdtempSync(path.resolve('.tmp/financial-recorded-private-'));
 const account=localAccount({privateDirectory:folder});
 const owner='synthetic-owner',ctx=account.context({});
 Object.assign(account.env,{syntheticOwner:owner,syntheticCompany:source.company,
   REPORT_CONTEXT_ENCRYPTION_KEY:randomBytes(32).toString('hex')});
 account.sql.exec(fs.readFileSync('db/migrations/0012_report_context_admission.sql','utf8'));
 account.env.PRIVATE_REPORTS.delete=async key=>fs.unlinkSync(path.join(folder,createHash('sha256').update(key).digest('hex')+'.json'));
 // Resolve the browser's PDF parser to its local Node distribution only for this test.
 const hooks=registerHooks({resolve(spec,context,next){
  return next(spec==='/assets/vendor/pdfjs/pdf.worker.mjs'?'pdfjs-dist/legacy/build/pdf.worker.mjs':spec==='/assets/vendor/pdfjs/pdf.mjs'?'pdfjs-dist/legacy/build/pdf.mjs':spec,context);
 }});
 try{
 const csv=(code,...fields)=>[source.company,source.version,source.year,source.currency,source.unit,code,
  ...fields.map(v=>JSON.stringify(v))].map(x=>'"'+String(x).replaceAll('"','""')+'"').join(',');
 const pdf=async pages=>{
  const doc=await PDFDocument.create();
  for(const text of pages){
   const page=doc.addPage([2100,600]);if(text)page.drawText(text,{x:10,y:400,size:8});
  }
  return new File([await doc.save()],'statements.pdf',{type:'application/pdf'});
 };
 const statements=await pdf([csv('F01',source.years),csv('F02',source.prior,source.closing),csv('F03',source.flows)]);
 const schedule=(a=source.ageing)=>new File([[csv('M01',source.management),csv('M04',source.budget),
  csv('M05',source.receipts,source.payments),csv('M06',a)].join('\n')],'schedules.csv');
 const start=Date.now(),day=86400000;
 let now=start;
 const g={...Object.fromEntries(['company','version','year','currency','unit'].map(k=>[k,source[k]])),
  id:crypto.randomUUID(),owner,synthetic:true,state:'QA_ISSUED',issuedAt:start,expiresAt:start+100*day,
  consent:true,retentionDays:90};
 const api=businessDocumentReview(ctx,{readGrant:()=>g,preflight:preflightBusinessDocument,parseCsv:businessCsvRows,clock:()=>now});
 await assert.rejects(api.upload([statements]),/ENTITLEMENT/);
 const base=businessEvidencePreview(account.env,{...source,owner});
 assert.equal(fs.readdirSync(folder).length,0);
 for(const [tier,policy] of base.policies.entries()){
  Object.assign(g,{id:crypto.randomUUID(),productId:policy.productId,questions:new Map(),record:null,deleted:false,revoked:false});
  const limits={files:policy.maxFiles,pages:policy.maxDocumentPages,ocr:policy.maxOcrPages,
    rows:policy.maxSpreadsheetRows,cells:policy.maxSpreadsheetCells,bytes:policy.maxUploadBytes};
  checkBusinessDocumentLimits(policy,limits);
  for(const key in limits)assert.throws(()=>checkBusinessDocumentLimits(policy,{...limits,[key]:limits[key]+1}),/LIMIT/);
  if(!tier){
   await assert.rejects(api.upload([new File(['bad'],'bad.pdf')]),/FILE_TYPE/);
   await assert.rejects(api.upload([await pdf([''])]),/OCR_REVIEW_REQUIRED/);
   await assert.rejects(api.upload([statements,statements]),/DUPLICATE/);
   const invalid=structuredClone(source.ageing);invalid[0][0]++;
   await assert.rejects(api.upload([statements,schedule(invalid)]),/AGEING_MISMATCH/);
   assert.equal(fs.readdirSync(folder).length,0);
  }
  const receipt=await api.upload([statements,schedule()]);
  assert.equal(receipt.digest,base.digest);
  assert.equal(receipt.evidence.F03.page,3);assert.equal(receipt.evidence.M06.row,4);
  const [stored]=fs.readdirSync(folder);assert(stored);
  assert(!fs.readFileSync(path.join(folder,stored),'utf8').includes(g.company));
  for(const lang of ['en','zh-Hans']){
   const html=await api.render(lang);
   assert.equal(html.match(/<section id=/g).length,[12,22,27][tier]);
   assert(html.includes(receipt.evidence.F03.digest.slice(0,10)));
   await emit(tier+1,lang,html,receipt);
  }
  ctx.data.symbolicAccountIdentity.userId='synthetic-other';
  await assert.rejects(api.render('en'),/OWNER/);ctx.data.symbolicAccountIdentity.userId=owner;
  g.version+='x';await assert.rejects(api.render('en'),/STALE/);g.version=source.version;
  await assert.rejects(api.consultation(),/CONSULTATION_CONSENT/);
  g.consultation={id:crypto.randomUUID(),owner,version:g.version,purpose:'BUSINESS_CONSULTATION',
    active:true,digest:base.digest,expiresAt:start+day};
  assert.equal((await api.consultation()).shared,false);
  g.consultation.active=false;await assert.rejects(api.consultation(),/CONSULTATION_CONSENT/);
  if(!tier)await assert.rejects(api.followup('low','lowWeek'),/QUESTION_SCOPE/);
  const first=await api.followup('q0','cash');
  assert.equal(first.value,base.operating);assert.deepEqual(await api.followup('q0','cash'),first);
  await assert.rejects(api.followup('q0','profit'),/QUESTION_CONFLICT/);
  now=start+30*day;await assert.rejects(api.followup('q1','cash'),/EXPIRED/);
  now--;for(let i=1;i<policy.includedFollowups;i++)await api.followup('q'+i,'profit');
  await assert.rejects(api.followup('over','cash'),/QUESTION_LIMIT/);
  now=start+90*day;await assert.rejects(api.render('en'),/STALE/);now=start;
  g.revoked=true;await assert.rejects(api.render('en'),/CONSENT/);
  await api.erase();assert.equal(fs.readdirSync(folder).length,0);await assert.rejects(api.render('en'),/ENTITLEMENT/);
  console.log('PASS local PDF pages + CSV rows, encrypted reopen, consent, consultation reference, expiry, deletion, questions',policy.productId,policy.includedFollowups);
 }
 }finally{hooks.deregister();account.sql.close()}
}
