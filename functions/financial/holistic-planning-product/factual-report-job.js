import {loadOwnedDraft} from '../../account/financial-will-draft-store.js';
import {adaptRecordedFinancialSource} from '../product-activation/recorded-financial-source-r1.js';
import {requireFinancialGrant,grantOwner} from '../../professional/consent/financial-purpose-grants.js';
import {runFinancialProduct} from '../product-activation/financial-product-runtime.js';
import {calculateLoan,calculateRental,calculateRentalPortfolio} from '../calculation-runtime/customer-finance-tools.js';
import {sha256Hex} from '../../document-assembly/digest.js';
import {createReportGenerationStore} from '../../personal-reading/report-generation-store.js';
import {createCustomerReportArtifact} from '../../report-delivery/customer-report-artifact.js';
import {persistCustomerArtifactInHeldStore,createCustomerArtifactStore} from '../../report-delivery/customer-artifact-store.js';
import {syntheticFactualCandidate,validateFactualCandidate,compileFactualNarrative,factualNarrativeReference} from './factual-report-narrative.js';
import {assembleReport,createReportCandidate,reviewReportCandidate,approveReportCandidate,buildCanonicalReport} from '../../../scripts/lib/customer-report-runtime/report-runtime-v2.mjs';
import {FINANCE_PUBLICATION_VERSION,FINANCE_LAYOUT_VERSION,compileFinancePublication,renderFinancePublication} from './report-publication-v2.js';
import {FINANCE_R3_VERSION,FINANCE_R3_LAYOUT} from './publication-r3-contract.js';
import {compileFinancialPublicationR3,prepareFinancialR3Deepening} from './publication-r3-projection.js';
import {renderFinancialPublicationR3} from './publication-r3-renderer.js';
import {loadFinancialR3Assets} from './publication-r3-assets.js';
import {calculatePublicationAccessibility} from '../calculation-runtime/publication-accessibility-r3-1.js';
import {r31Source} from './publication-r3-1-facts.js';
import {FINANCE_R31_VERSION,FINANCE_R31_LAYOUT,compileFinancialPublicationR31,prepareFinancialR31Deepening} from './publication-r3-1-projection.js';
import {renderFinancialPublicationR31} from './publication-r3-1-renderer.js';
const fail=code=>{throw Object.assign(new Error(code),{code,status:409});};
const esc=v=>String(v).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
export async function buildFinancialReportEvidence(context,{savedDraftRef,grantId,language,publicationVersion}){
 if(!['en','zh-Hans'].includes(language)||!Number.isInteger(savedDraftRef?.version))fail('FINANCE_REPORT_SCOPE_INVALID');
 await requireFinancialGrant(context,{grantId,source:savedDraftRef,purpose:'REPORT',language,scopes:['people','incomeStreams','expenses','assets','liabilities','guarantees','policies','goals','assumptions']});
 const source=await loadOwnedDraft(context,{draftId:savedDraftRef.draftId,version:savedDraftRef.version,expectedRef:savedDraftRef,kind:'FINANCIAL'});
 const response=await context.env.ASSETS.fetch(new Request(new URL('/content/financial/analysis-runtime/policies/financial-analysis-policy-set-base-v1.json',context.request.url)));if(!response.ok)fail('FAR_POLICY_UNAVAILABLE');
 const enriched=publicationVersion===FINANCE_R31_VERSION;
 const recordedSource=adaptRecordedFinancialSource(source.payload);
 const safe=enriched?r31Source(recordedSource.input,{admittedSubjectIds:context.env.PHIOS_ENVIRONMENT==='local-test'?(context.data?.syntheticAdmittedSubjectIds||[]):[]}):null;
 const input=safe?.payload||recordedSource.input;
 const runtime=await runFinancialProduct({input,calculationPolicy:'CUSTOMER_NET_DEBT_V2',includeOwnerEvidence:true,analysisPolicySet:await response.json()});
 const scenarios=Object.fromEntries(Object.entries(source.payload.toolScenarios||{}).filter(([kind])=>kind!=='rental'||!source.payload.toolScenarios.rentalPortfolio).map(([kind,input])=>[kind,kind==='rentalPortfolio'?calculateRentalPortfolio(input.properties):(kind==='loan'?calculateLoan:calculateRental)(input)]));
 const publicationScenarios=[];
 if(enriched)for(const sc of input.publicationFacts?.scenarios||[]){if(!sc.accepted||sc.basedOnVersion!==savedDraftRef.version||!['CUSTOMER_DECLARED','SYNTHETIC_TEST'].includes(sc.author))continue;const index=Number(sc.expenseRef?.replace('expenses-',''))-1;if(!Number.isInteger(index)||!input.inventory.expenses[index]||!['EXACT','APPROXIMATE'].includes(sc.afterState))continue;const after=structuredClone(input);after.inventory.expenses[index]={...after.inventory.expenses[index],value:sc.after,representation:sc.afterState,disclosureState:'SELF_REPORTED'};const result=await runFinancialProduct({input:after,calculationPolicy:'CUSTOMER_NET_DEBT_V2',includeOwnerEvidence:true,analysisPolicySet:await (await context.env.ASSETS.fetch(new Request(new URL('/content/financial/analysis-runtime/policies/financial-analysis-policy-set-base-v1.json',context.request.url)))).json()});publicationScenarios.push({ref:sc.ref,author:sc.author,expenseRef:sc.expenseRef,before:input.inventory.expenses[index].value??null,after:sc.after,sourceVersion:savedDraftRef.version,calculationDigest:result.calculation.resultDigest,baseline:runtime.ownerEvidence.fcrResult.engines.CASH_FLOW.metrics.surplus.value,adjusted:result.ownerEvidence.fcrResult.engines.CASH_FLOW.metrics.surplus.value});}
 const body={...(recordedSource.recorded?{recordedSource:recordedSource.recorded}:{}),...(enriched?{...(safe.flowOverrides?.length?{flowOverrides:safe.flowOverrides}:{}),publicationFacts:input.publicationFacts||{},allowedSubjectIds:safe.allowedSubjectIds,hiddenSubjectCount:safe.hiddenSubjectCount,publicationScenarios,accessibilityMetrics:calculatePublicationAccessibility(runtime.ownerEvidence.fdrSnapshot,input.publicationFacts||{},runtime.ownerEvidence.fcrResult.engines.CASH_FLOW)}:{}),schemaVersion:'FINANCIAL_REPORT_EVIDENCE_V1',source:source.savedDraftRef,currency:source.payload.baseCurrency,asOfDate:source.payload.asOfDate,snapshot:runtime.snapshot,ownerEvidence:runtime.ownerEvidence,calculationDigest:runtime.calculation.resultDigest,metrics:runtime.calculation.metrics,typedMetrics:runtime.calculation.typedMetrics,scenarios,findings:runtime.findings,unknowns:runtime.scenario,language,serviceScope:'FACTUAL_ONLY',registryVersions:{contract:'FINANCE-PREPARATION-R1',math:'MINOR_UNIT_HALF_UP_v1'}};
 return {...body,evidenceDigest:sha256Hex(body)};
}
function reportBinding(owner,id,environment){return {environment,ownerAccountId:owner,orderId:`NONCOMMERCIAL_PREPARATION:${id}`,reportId:id,productId:'FINANCIAL_FACTUAL_R1'};}
export async function runFinancialReportJob(context,request,{synthetic=false,renderFailure=false}={}){
 const publicationR31=request.publicationVersion===FINANCE_R31_VERSION;
 const local=synthetic&&context.env.PHIOS_ENVIRONMENT==='local-test',publicationR3=request.publicationVersion===FINANCE_R3_VERSION,freeR3=publicationR3&&request.reportTier==='FREE';
 // This release does not admit a real financial provider, budget or sale.
 if(!local&&!freeR3)return {state:'BLOCKED',code:'FINANCE_PROVIDER_BUDGET_AND_PUBLICATION_NOT_AUTHORIZED',providerCalls:0,costUSD:0};
 if(request.publicationVersion&&![FINANCE_PUBLICATION_VERSION,FINANCE_R3_VERSION,FINANCE_R31_VERSION].includes(request.publicationVersion))fail('FINANCE_PUBLICATION_VERSION_INVALID');
 if(publicationR31&&request.reportTier&&request.reportTier!=='PAID')fail('FINANCE_R31_PAID_CANDIDATE_ONLY');
 if(publicationR3&&request.reportTier&&!['FREE','PAID'].includes(request.reportTier))fail('FINANCE_REPORT_TIER_INVALID');
 const publicationV2=request.publicationVersion===FINANCE_PUBLICATION_VERSION;
 const evidence=await buildFinancialReportEvidence(context,request),owner=grantOwner(context),jobId='finance_'+sha256Hex({owner,source:evidence.source,grantId:request.grantId,language:request.language,evidenceDigest:evidence.evidenceDigest,...(publicationV2?{publicationVersion:FINANCE_PUBLICATION_VERSION}:{}),...((publicationR3||publicationR31)?{publicationVersion:request.publicationVersion,reportTier:freeR3?'FREE':'PAID',environment:local?'QA':'LIVE'}:{})}).slice(0,32),binding=reportBinding(owner,jobId,local?'QA':'LIVE');
 const state=await createReportGenerationStore(context.env,binding,{scope:'delivery'});
 return state.withLock('finance-job',async()=>{
  let job=await state.get('FINANCE_JOB');if(job?.state==='DISPATCHED_OUTCOME_UNKNOWN')fail('FINANCE_PROVIDER_RECONCILIATION_REQUIRED');
  if(job?.state==='DISPATCHED')fail('FINANCE_PROVIDER_OUTCOME_UNKNOWN_NO_RETRY');
  if(!job){job={jobId,state:'PREPARED',evidenceDigest:evidence.evidenceDigest,source:evidence.source,grantId:request.grantId,language:request.language,history:['PREPARED'],synthetic:local,providerCalls:0,...(publicationR3?{publicationVersion:FINANCE_R3_VERSION,reportTier:freeR3?'FREE':'PAID'}:{})};await state.put('FINANCE_JOB',job);}
  if(job.evidenceDigest!==evidence.evidenceDigest)fail('FINANCE_JOB_EVIDENCE_DRIFT');
  const advance=async next=>{job={...job,state:next,history:[...job.history,next]};await state.put('FINANCE_JOB',job);};
  const authorize=()=>requireFinancialGrant(context,{grantId:request.grantId,source:evidence.source,purpose:'REPORT',language:request.language,scopes:['people','incomeStreams','expenses','assets','liabilities','guarantees','policies','goals','assumptions']});
  if(job.state==='ACCOUNT_AVAILABLE'){await authorize();return {...job,cacheHit:true};}
  let candidateRef=await state.get('FINANCE_CANDIDATE');
  if(!candidateRef){
   await authorize();await advance('QUEUED');await advance('DISPATCHED');
   const candidate=syntheticFactualCandidate(evidence,request.language),key=`financial-candidates/${jobId}/${sha256Hex(candidate)}.json`;
   // A production dispatcher must reconcile an uncertain outcome before retry.
   await context.env.PRIVATE_REPORTS.put(key,JSON.stringify(candidate));candidateRef={key,digest:sha256Hex(candidate)};await state.putIfAbsent('FINANCE_CANDIDATE',candidateRef);await advance('CANDIDATE_STORED');
  }
  const object=await context.env.PRIVATE_REPORTS.get(candidateRef.key);if(!object)fail('FINANCE_CANDIDATE_MISSING');const candidate=JSON.parse(await object.text());if(sha256Hex(candidate)!==candidateRef.digest)fail('FINANCE_CANDIDATE_DIGEST_MISMATCH');
  try{validateFactualCandidate(candidate,evidence);}catch(e){await advance('VALIDATION_FAILED');throw e;}await advance('VALIDATED');
  const narrative=compileFactualNarrative(candidate,evidence);await advance('COMPILED');
  const source=factualNarrativeReference(narrative),registry={sections:[{sectionCode:'FINANCIAL_NARRATIVE',acceptedDataTypes:['FINANCIAL_NARRATIVE_RECORD'],acceptedAuthorities:['HFP_FINANCIAL_NARRATIVE']}]};
  const assembly=assembleReport({reportCode:jobId,case:evidence.source.sourceRef,customer:owner,locale:request.language,serviceContract:{reference:'FINANCIAL-NARRATIVE-SOURCE-R1',requiredSectionTypes:['FINANCIAL_NARRATIVE'],optionalSectionTypes:[],allowedLocales:['en','zh-Hans'],allowedChannels:['HTML','PDF','WORKSPACE'],requiresConsent:true},consentReferences:[request.grantId],sections:[{sectionCode:'FINANCIAL_NARRATIVE',sourceReferences:[source]}]},registry);
  const rrCandidate=createReportCandidate(assembly),review=reviewReportCandidate(assembly,rrCandidate),approval=approveReportCandidate(assembly,rrCandidate,review),report=buildCanonicalReport(assembly,rrCandidate,review,approval);
  if(renderFailure){await advance('RETRYABLE');return {...job,code:'SYNTHETIC_RENDER_FAILURE_CANDIDATE_RETAINED'};}
  const publication=publicationR31?compileFinancialPublicationR31(evidence):publicationR3?compileFinancialPublicationR3(evidence,{tier:freeR3?'FREE':'PAID',language:request.language}):publicationV2?compileFinancePublication(evidence,request.language):null;
  const html=publicationR31?renderFinancialPublicationR31(publication,{synthetic:local,assets:await loadFinancialR3Assets(context)}):publicationR3?renderFinancialPublicationR3(publication,{evidence,reportId:jobId,synthetic:local,assets:await loadFinancialR3Assets(context,{front:true})}):publicationV2?renderFinancePublication(publication,{synthetic:true}):`<!doctype html><html lang="${esc(request.language)}"><meta charset="utf-8"><title>Financial information report</title><style>body{font:16px/1.6 system-ui;max-width:900px;margin:auto;padding:24px;overflow-wrap:anywhere}section{break-inside:avoid}h1{font-size:26px}h2{font-size:20px}footer{font-size:10px;line-height:1.3;overflow-wrap:anywhere;break-inside:avoid}@page{size:A4;margin:18mm}@media print{body{padding:0;font-size:14px;line-height:1.5}h2{font-size:18px;margin:16px 0 8px}p{margin:8px 0}section{orphans:3;widows:3}}</style><main><p>LOCAL SYNTHETIC REVIEW — NOT A PAID OR PROFESSIONAL REPORT / 本地合成审核</p><h1>Financial information / 财务资料</h1>${narrative.sections.map(s=>`<section><h2>${esc(s.title)}</h2>${s.paragraphs.map(p=>`<p>${esc(p)}</p>`).join('')}</section>`).join('')}<footer>${request.language==="zh-Hans"?"保存财务版本":"Saved financial version"} ${esc(evidence.source.version)} · ${esc(evidence.asOfDate)} · ${esc(evidence.source.contentDigest)}</footer></main></html>`;
  const htmlKey=`financial-artifacts/${jobId}/${(publicationR3||publicationR31)?publication.contentDigest:narrative.contentDigest}.html`;await context.env.PRIVATE_REPORTS.put(htmlKey,html);await advance('RENDERED');
  const artifact=await createCustomerReportArtifact({reportArtifactId:jobId,customerId:owner,personId:evidence.source.subjectRef,methodCode:'FINANCIAL_FACTUAL',productCode:'FINANCIAL_FACTUAL_R1',entitlementId:freeR3?'FREE_SAVED_VERSION_NO_PURCHASE':'QA_NONCOMMERCIAL_NO_ENTITLEMENT',inputDigest:evidence.source.contentDigest,authorityPackVersion:'FINANCIAL-NARRATIVE-SOURCE-R1',reportContentVersion:publicationR31?FINANCE_R31_VERSION:publicationR3?FINANCE_R3_VERSION:publicationV2?FINANCE_PUBLICATION_VERSION:'1.0.0',rendererVersion:publicationR31?FINANCE_R31_LAYOUT:publicationR3?FINANCE_R3_LAYOUT:publicationV2?FINANCE_LAYOUT_VERSION:'FINANCE_HTML_v1.1.0',inputSnapshot:evidence.source,calculationSnapshot:evidence,publicationIR:{report,narrative,...(publication?{publication}:{}),...(publicationR31?{deepening:prepareFinancialR31Deepening(publication)}:{}),...(publicationR3&&!freeR3?{deepening:prepareFinancialR3Deepening(publication)}:{})},generatedSections:publication?publication.pages:narrative.sections,htmlSnapshotOrRenderState:{objectKey:htmlKey}});
  await authorize();await persistCustomerArtifactInHeldStore(context.env,binding,state,artifact);await advance('ARTIFACT_SAVED');await advance('ACCOUNT_AVAILABLE');return {...job,artifactDigest:artifact.artifactDigest,contentDigest:narrative.contentDigest,cacheHit:false};
 });
}
export async function openFinancialReport(context,{jobId,grantId,savedDraftRef,language}){
 const owner=grantOwner(context);await requireFinancialGrant(context,{grantId,source:savedDraftRef,purpose:'REPORT',language,scopes:['people','incomeStreams','expenses','assets','liabilities','guarantees','policies','goals','assumptions']});
 await loadOwnedDraft(context,{draftId:savedDraftRef.draftId,version:savedDraftRef.version,expectedRef:savedDraftRef,kind:'FINANCIAL'});
 const binding=reportBinding(owner,jobId,context.env.PHIOS_ENVIRONMENT==='local-test'?'QA':'LIVE'),state=await createReportGenerationStore(context.env,binding,{scope:'delivery'});
 const job=await state.inspectState('FINANCE_JOB');if(!job||job.grantId!==grantId||job.source.contentDigest!==savedDraftRef.contentDigest||job.state!=='ACCOUNT_AVAILABLE')fail('FINANCE_REPORT_UNAVAILABLE');
 const store=await createCustomerArtifactStore(context.env,binding),{artifact}=await store.open();const object=await context.env.PRIVATE_REPORTS.get(artifact.htmlSnapshotOrRenderState.objectKey);if(!object)fail('FINANCE_RENDER_MISSING_REPAIR_REQUIRED');return {artifact,html:await object.text(),providerCalls:0};
}


// Synthetic report QA only. No HTTP entry point, entitlement, reservation or object write.
import {BUSINESS_PRODUCTS} from '../../pws/commercial/business-commercial-policy-r1.js';
import {reviewBusinessManualInput} from '../product-activation/business-manual-review-r5.js';

export function businessEvidencePreview(env,source){
 if(env.PHIOS_ENVIRONMENT!=='local-test'||source.synthetic!==true||source.consent!==true||
    source.owner!==env.syntheticOwner||!env.syntheticOwner||source.company!==env.syntheticCompany||
    typeof source.company!=='string'||!source.company||!Number.isInteger(source.year)||!source.version||source.currency!=='MYR'||source.unit!==1000)
   throw Error('BUSINESS_PREVIEW_SCOPE');
 const {years,prior,closing:b,flows:f,budget,ageing,receipts,payments,management:m}=source;
 function requireValues(list,length){
  if(!Array.isArray(list)||list.length!==length||!Array.from(list).every(n=>Number.isSafeInteger(n)&&Math.abs(n)<=100000000))
   throw Error('BUSINESS_INCOMPLETE_EVIDENCE');
 }
 if(years.length!==3||ageing.length!==4)throw Error('BUSINESS_PERIOD_REQUIRED');
 const income=years.map((row,i)=>{
  requireValues(row,6);
  const [year,sales,cost,expense,interest,tax]=row;
  if(year!==source.year-2+i)throw Error('BUSINESS_PERIOD_MISMATCH');
  const gross=sales-cost,ebit=gross-expense;
  return {year,sales,cost,expense,interest,tax,gross,ebit,net:ebit-interest-tax};
 });
 const y=income[2];
 for(const a of [prior,b]){
  requireValues([a.cash,a.ar,a.inv,a.ppe,a.ap,a.std,a.ltd,a.eq],8);
  if(a.cash+a.ar+a.inv+a.ppe!==a.ap+a.std+a.ltd+a.eq)throw Error('BUSINESS_BALANCE_MISMATCH');
 }
 requireValues([f.dep,f.capex,f.debt,f.distribution,m.floor,m.employees,m.topThree,m.largest],8);
 requireValues(budget,4);
 for(const row of ageing)requireValues(row,2);
 for(const [i,amount] of [b.ar,b.ap].entries())
  if(ageing.reduce((s,r)=>s+r[i],0)!==amount)throw Error('BUSINESS_AGEING_MISMATCH');
 const operating=y.net+f.dep+prior.ar-b.ar+prior.inv-b.inv+b.ap-prior.ap;
 const financing=f.debt+f.distribution;
 if(prior.cash+operating+f.capex+financing!==b.cash)throw Error('BUSINESS_CASH_MISMATCH');
 requireValues(receipts,13);requireValues(payments,13);
 let balance=b.cash;
 const weeks=receipts.map((v,i)=>{
  const opening=balance;
  balance+=v-payments[i];
  return [i+1,opening,v,payments[i],balance];
 });
 const low=weeks.reduce((a,w)=>a[4]<=w[4]?a:w);
 const ca=b.cash+b.ar+b.inv,cl=b.ap+b.std,assets=ca+b.ppe,liabilities=cl+b.ltd;
 const review=reviewBusinessManualInput({scope:'BUSINESS_OPERATIONS',consent:true,locale:'en',
  companyLabel:source.company,currency:source.currency,periodStart:y.year+'-01-01',periodEnd:y.year+'-12-31',
  consolidationBoundary:'STANDALONE',accountingBasis:'ACCRUAL',amountScale:source.unit,
  values:{revenue:y.sales,costOfSales:y.cost,operatingExpenses:y.expense,netProfit:y.net,cashFlow:operating,
   cashPosition:b.cash,receivables:b.ar,payables:b.ap,inventory:b.inv,totalAssets:assets,totalLiabilities:liabilities}});
 for(const [id,value] of [['grossProfit',y.gross],['calculatedOperatingResult',y.ebit],['netAssets',b.eq]]){
  if(review.analysis.derived.find(row=>row.id===id)?.value!==value*source.unit*100)throw Error('BUSINESS_REVIEW_CONFLICT');
 }
 const ratio=(a,d)=>d>0?a/d:null;
 const dso=ratio((prior.ar+b.ar)*365,2*y.sales),dio=ratio((prior.inv+b.inv)*365,2*y.cost),dpo=ratio((prior.ap+b.ap)*365,2*y.cost);
 const cycle=[dso,dio,dpo].includes(null)?null:dso+dio-dpo;
 const scenarios=[
  [y.ebit,y.sales*15/365,null],
  [y.sales>0?y.gross*.9-y.expense:null,null,null],
  [y.sales>0?y.ebit-y.sales*.03:null,null,null],
  [null,null,200],
  [y.sales>0?(y.gross-y.sales*.03)*.9-y.expense:null,y.sales*.9*15/365,null]
 ];
 return {source:structuredClone(source),digest:sha256Hex(source),review,income,y,ca,cl,assets,liabilities,
  operating,financing,weeks,low,dso,dio,dpo,cycle,scenarios,current:ratio(ca,cl),cover:ratio(y.ebit,y.interest),
  policies:BUSINESS_PRODUCTS,providerCalls:0};
}

// Local document acceptance uses the existing account context, private encrypted
// report store and server policy. No public endpoint or commercial entitlement.
const privateContext=()=>import('../../report-context/report-context-store.js');
import {businessStageCostPredicate} from '../../provider-cost/business-stage-cost-r1.js';
import {BUSINESS_DOCUMENT_GOVERNANCE} from '../../pws/commercial/business-commercial-policy-r1.js';
import {renderBusinessReview} from './publication-r3-renderer.js';

const evidenceGroups={
 F01:['years'],F02:['prior','closing'],F03:['flows'],M01:['management'],
 M04:['budget'],M05:['receipts','payments'],M06:['ageing']
};
const kind='BUSINESS_PRIVATE_PROFILE_R1';
function requireReview(ok,code){if(!ok)throw Error('BUSINESS_'+code)}
export function checkBusinessDocumentLimits(policy,totals){
 requireReview(BUSINESS_PRODUCTS.includes(policy),'PRODUCT');
 for(const [k,cap] of Object.entries({files:policy.maxFiles,bytes:policy.maxUploadBytes,
   pages:policy.maxDocumentPages,ocr:policy.maxOcrPages,rows:policy.maxSpreadsheetRows,cells:policy.maxSpreadsheetCells})){
  requireReview(Number.isSafeInteger(totals[k])&&totals[k]>=0&&totals[k]<=cap,'LIMIT_'+k);
 }
}

// Server-injected QA dependencies. A grant represents one synthetic order and
// version. Its question history is held by the local issuer, never the request.
export function businessDocumentReview(context,{readGrant,preflight,parseCsv,clock=Date.now}){
 const {env}=context;
 const actor=()=>context.data?.symbolicAccountIdentity;
 function access(erase=false){
  const a=actor(),g=readGrant(),now=clock();
  requireReview(env.PHIOS_ENVIRONMENT==='local-test'&&a?.providerId==='LOCAL_SYNTHETIC_ACCOUNT'&&
   a.authenticated===true&&a.verified===true&&g?.synthetic===true&&g.owner===a.userId&&
   g.owner===env.syntheticOwner&&g.company===env.syntheticCompany&&typeof g.version==='string'&&g.version&&g.id,'OWNER');
  const index=BUSINESS_PRODUCTS.findIndex(p=>p.productId===g.productId),policy=BUSINESS_PRODUCTS[index];
  requireReview(policy&&g.state==='QA_ISSUED'&&!g.deleted,'ENTITLEMENT');
  if(!erase)requireReview(g.consent===true&&!g.revoked&&Number.isSafeInteger(g.issuedAt)&&
   Number.isSafeInteger(g.expiresAt)&&g.issuedAt<=now&&now<g.expiresAt,'CONSENT');
  return {g,policy,index:index+1,now};
 }
 const subject=g=>'business-private:'+sha256Hex([g.owner,g.company,g.id,g.version,g.productId,g.currency,g.unit,g.year,g.issuedAt]);
 async function upload(files){
  const {g,policy}=access();
  requireReview(Array.isArray(files)&&files.length&&!g.record&&!g.busy&&
    BUSINESS_DOCUMENT_GOVERNANCE.retentionDays.includes(g.retentionDays),'UPLOAD');
  const totals={files:files.length,bytes:0,pages:0,ocr:0,rows:0,cells:0};
  for(const f of files){
   requireReview(f instanceof File&&f.size>0&&f.size<=policy.maxFileBytes,'FILE_SIZE');
   totals.bytes+=f.size;
  }
  checkBusinessDocumentLimits(policy,totals);
  requireReview(totals.bytes<=47000,'LOCAL_CONTEXT_SIZE');
  const source={synthetic:true,owner:g.owner,company:g.company,version:g.version,year:g.year,
   currency:g.currency,unit:g.unit,consent:true};
  const evidence={},originals=[],binding=subject(g);
  g.busy=true;
  try{
   for(const file of files){
    const doc=await preflight(file);
    requireReview(['PDF','TXT','CSV'].includes(doc.format),'UNSUPPORTED_EXTRACTION');
    totals.pages+=doc.pageCount??1;totals.ocr+=doc.pagesWithoutReadableText;
    totals.rows+=doc.spreadsheetRows;totals.cells+=doc.spreadsheetCells;
    checkBusinessDocumentLimits(policy,totals);
    requireReview(!totals.ocr,'OCR_REVIEW_REQUIRED');
    const bytes=new Uint8Array(await file.arrayBuffer());
    requireReview(sha256Hex(bytes)===doc.fingerprint,'FILE_DIGEST');
    let raw='';
    for(let i=0;i<bytes.length;i+=8192)raw+=String.fromCharCode(...bytes.subarray(i,i+8192));
    originals.push({digest:doc.fingerprint,data:btoa(raw)});
    const pages=doc.format==='CSV'?[{page:null,rows:doc.rows}]:doc.pages;
    for(const page of pages){
     const rows=page.rows||parseCsv(page.text);
     for(const [i,row] of rows.entries()){
      const [company,version,year,currency,unit,code,...values]=row;
      requireReview(company===g.company&&version===g.version&&year===String(g.year)&&
       currency===g.currency&&unit===String(g.unit),'FILE_SCOPE');
      requireReview(Object.hasOwn(evidenceGroups,code)&&!evidence[code],'DUPLICATE_OR_UNKNOWN');
      const keys=evidenceGroups[code];
      requireReview(keys.length===values.length,'FIELD_COUNT');
      keys.forEach((k,j)=>{source[k]=JSON.parse(values[j])});
      evidence[code]={file:originals.length,digest:doc.fingerprint,page:page.page,row:i+1};
     }
    }
   }
   requireReview(Object.keys(evidence).length===Object.keys(evidenceGroups).length,'INCOMPLETE');
   const p=businessEvidencePreview(env,source);
   const live=access();requireReview(live.g===g&&subject(g)===binding,'STALE');
   const expiresAt=Math.min(g.expiresAt,live.now+g.retentionDays*86400000);
   const payload={schemaVersion:kind,ownerAccountId:g.owner,businessSubjectId:binding,
    expiresAt:new Date(expiresAt).toISOString(),sourceClass:'LOCAL_SYNTHETIC_DOCUMENTS',
    source,evidence,originals,totals,digest:p.digest};
   // Keep this QA adapter within the bounded encrypted context envelope.
   requireReview(new TextEncoder().encode(JSON.stringify(payload)).length<=64000,'LOCAL_CONTEXT_SIZE');
   const {saveContextRecord}=await privateContext();
   const id=await saveContextRecord(context,kind,payload);
   g.record=Object.freeze({id,binding,expiresAt,digest:p.digest});
   access();
   return {version:g.version,digest:p.digest,totals,evidence,providerCalls:0};
  }finally{g.busy=false}
 }
 async function resolve(){
  const {g}=access(),r=g.record;
  requireReview(r&&subject(g)===r.binding&&clock()<r.expiresAt,'STALE');
  const {loadContextRecord}=await privateContext();
  const data=await loadContextRecord(context,r.id,kind);
  const live=access();
  requireReview(live.g===g&&r===g.record&&subject(g)===r.binding&&live.now<r.expiresAt&&
   data.businessSubjectId===r.binding&&data.sourceClass==='LOCAL_SYNTHETIC_DOCUMENTS'&&
   data.digest===r.digest&&sha256Hex(data.source)===r.digest,'STALE');
  const p=businessEvidencePreview(env,data.source);
  return {...live,p:{...p,evidence:data.evidence,documentTier:live.index}};
 }
 async function render(language){
  const {p,index}=await resolve();
  return renderBusinessReview(p,index,language);
 }
 async function followup(id,topic){
  const {g,p,index,policy}=await resolve();
  const {now}=access();
  requireReview(now<g.issuedAt+policy.followupValidityDays*86400000,'QUESTION_EXPIRED');
  const topics=new Map([['profit',[p.y.net,['F01']]],['cash',[p.operating,['F01','F02','F03']]]]);
  if(index>=2)topics.set('lowWeek',[p.low[0],['F02','M05']]);
  requireReview(typeof id==='string'&&/^[a-zA-Z0-9_-]{1,64}$/.test(id)&&topics.has(topic),'QUESTION_SCOPE');
  const history=g.questions;
  requireReview(history instanceof Map,'QUESTION_STORE');
  if(history.has(id)){
   requireReview(history.get(id).topic===topic,'QUESTION_CONFLICT');
   return structuredClone(history.get(id));
  }
  requireReview(history.size<policy.includedFollowups,'QUESTION_LIMIT');
  businessStageCostPredicate(policy.productId,{costClass:'MODEL',bound:policy.maxFollowupMicroUsd,
   payload:{sourceVersion:policy.policyVersion,spendStage:'FOLLOWUP',maxOutputTokens:policy.maxFollowupOutputTokens,
    followupPolicyVersion:policy.followupPolicyVersion}});
  const [value,refs]=topics.get(topic);
  const answer={topic,value,unit:topic==='lowWeek'?'week':p.source.currency+' × '+p.source.unit,
   evidence:refs.map(k=>p.evidence[k]),version:g.version,digest:p.digest,providerCalls:0,costMicroUsd:0};
  history.set(id,answer);
  return structuredClone(answer);
 }
 async function consultation(){
  const {g,p}=await resolve();
  const {now}=access();
  const c=g.consultation;
  requireReview(c?.id&&c.purpose==='BUSINESS_CONSULTATION'&&c.owner===g.owner&&c.digest===p.digest&&
   c.version===g.version&&c.active===true&&Number.isSafeInteger(c.expiresAt)&&now<c.expiresAt,'CONSULTATION_CONSENT');
  return {purpose:c.purpose,version:g.version,digest:p.digest,authorizationRef:c.id,shared:false};
 }
 async function erase(){
  const {g}=access(true),r=g.record;
  requireReview(r&&subject(g)===r.binding&&env.PRIVATE_REPORTS.delete&&!g.busy,'DELETE');
  g.revoked=true;
  const row=await env.RUNTIME_DB.prepare('SELECT object_key FROM report_context_records WHERE owner_account_id=? AND record_id=? AND record_kind=? AND person_id=?')
   .bind(g.owner,r.id,kind,'BUSINESS_CONTEXT:'+r.binding).first();
  requireReview(row,'DELETE_SCOPE');
  await env.PRIVATE_REPORTS.delete(row.object_key);
  g.questions.clear();g.deleted=true;
 }
 return {upload,render,followup,consultation,erase};
}
