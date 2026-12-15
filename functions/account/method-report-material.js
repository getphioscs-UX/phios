import {bindPurchasedSymbolicReportOwner,assertPurchasedSymbolicReportOwner,loadSymbolicPaidReleaseAdmission,assertSymbolicProviderDispatch,symbolicCurrentOwnerScope,readSymbolicQaBodyApproval} from './symbolic-paid-report-owner-r1.js';
import {createCustomerReportArtifact,verifyCustomerReportArtifact} from '../report-delivery/customer-report-artifact.js';
import {preparePurchasedSymbolicProviderData,validatePurchasedSymbolicProviderBody} from '../interpretation-runtime/purchased-symbolic-provider-data.js';
import {selectIChingDepthInterpretation,composeIChingDepthReadingSupplement} from '../interpretation-runtime/iching-depth-editorial-runtime-v2.js';
import ichingDepthCorpus from '../../content/interpretation/iching/corpus/iching-depth-admitted-editorial-corpus-v2.json';
import editorialQualityStandard from '../../content/production/symbolic-method/c5-r3-editorial-quality-standard-v1.json';
import {renderSymbolicOnlineCustomerReading} from '../report-delivery/symbolic-online-reading-renderer-r1.js';
import {createServerPaidReportContext} from '../personal-reading/paid-report-context.js';
import {createReportGenerationStore} from '../personal-reading/report-generation-store.js';
import {commerceEnvironment} from '../commerce/commerce-environment.js';
import {readReportQuestionHistory} from './report-followup-store.js';
import {personIdentity} from './canonical-person-store.js';
import {readPurchasedSymbolicContext} from '../report-context/report-context-store.js';
import {preparePurchasedSymbolicReportReview} from '../interpretation-runtime/symbolic-commercial-report-review-r1.js';
import {validateSymbolicReportDraft} from '../interpretation-runtime/symbolic-formal-report-r1.js';
import {serializeTarotKeyedResponse} from '../interpretation-runtime/symbolic-tarot-keyed-output-contract-r1.js';
import {canonicalJson} from '../document-assembly/canonical-json.js';
import {assertMethodGeneration,methodMaterialIdentity} from '../report-delivery/method-render-contract.js';
import {digest} from './oidc-auth.js';
import {grantDeliveredReportFollowups} from './report-followup-store.js';
import {closeReleasedReportBudget} from '../personal-reading/report-delivery-budget.js';
const fail=()=>{throw Object.assign(new Error('REPORT_UNAVAILABLE'),{code:'REPORT_UNAVAILABLE',status:404});};
// Existing SQL and private object owners remain canonical. Adapters must perform
// method entitlement, subject consent and release admission on every read.
export async function readMethodReportMaterial(context,reportId,{ownerAccountId,openReleasedCandidate,loadReleaseReceipt}={}){
 if(!ownerAccountId||typeof openReleasedCandidate!=='function')fail();
 const row=await context.env.RUNTIME_DB.prepare('SELECT rowid AS report_version,* FROM account_method_report_materials WHERE owner_account_id=? AND report_id=?').bind(ownerAccountId,reportId).first();
 if(!row)fail();
 const candidate=await openReleasedCandidate(row);
 if(candidate.customerId!==ownerAccountId||candidate.personId!==row.person_id||candidate.snapshot.methodId!==row.method_code||candidate.snapshot.semanticSnapshotId!==row.snapshot_id||candidate.locale!==row.locale)fail();
 const contract=await assertMethodGeneration(candidate);
 let receipt;try{receipt=JSON.parse(row.verifier_receipt)}catch{fail();}
 if(typeof loadReleaseReceipt!=='function')fail();
 const releaseReceipt=await loadReleaseReceipt(row),{materialIdentity,...renderReceipt}=receipt;
 if(JSON.stringify(releaseReceipt)!==JSON.stringify(renderReceipt))fail();
 const expected=await methodMaterialIdentity(candidate,receipt);
 if((contract.requiresBoundMaterialIdentity||receipt.materialIdentity)&&JSON.stringify(expected)!==JSON.stringify(receipt.materialIdentity))fail();
 if(receipt.outputDigest!==row.output_digest)fail();
 const object=await context.env.PRIVATE_REPORTS.get(row.object_key);if(!object)fail();
 const html=await object.text();if(await digest(html)!==row.output_digest)fail();
 return {row,candidate,html};
}
export async function persistMethodReportMaterial(context,{release,candidate,html,receipt,identity}){
 if(receipt.outputDigest!==await digest(html))fail();
 const objectKey=`released-method/${release.reportId}/${receipt.outputDigest}.html`,now=new Date().toISOString();
 const enriched={...receipt,materialIdentity:identity};
 // Content addressed object; never replace the first report material identity.
 const prior=await context.env.RUNTIME_DB.prepare('SELECT * FROM account_method_report_materials WHERE owner_account_id=? AND report_id=?').bind(candidate.customerId,release.reportId).first();
 const grantFollowups=async()=>{
  await closeReleasedReportBudget(context,{candidate,release,receipt});
  if(context.env.PHIOS_REPORT_FOLLOWUP_QA_ENABLED==='true'&&['local','qa','preview'].includes(context.env.PHIOS_ENVIRONMENT))await grantDeliveredReportFollowups(context.env,{reportId:release.reportId,ownerAccountId:candidate.customerId,purchaseId:candidate.purchaseId,methodCode:candidate.snapshot.methodId});
 };
 if(prior){if(prior.snapshot_id!==candidate.snapshot.semanticSnapshotId)fail();await grantFollowups();return {reportId:release.reportId};}
 await context.env.PRIVATE_REPORTS.put(objectKey,html,{httpMetadata:{contentType:'text/html; charset=utf-8',cacheControl:'private, no-store'}});
 await context.env.RUNTIME_DB.prepare('INSERT INTO account_method_report_materials(report_id,owner_account_id,person_id,method_code,locale,snapshot_id,object_key,output_digest,released_at,verifier_receipt) VALUES(?,?,?,?,?,?,?,?,?,?) ON CONFLICT(report_id) DO NOTHING').bind(release.reportId,candidate.customerId,candidate.personId,candidate.snapshot.methodId,candidate.locale,candidate.snapshot.semanticSnapshotId,objectKey,receipt.outputDigest,now,JSON.stringify(enriched)).run();
 await grantFollowups();return {reportId:release.reportId};
}

const onlineFixtureStatus='STRUCTURAL_QA_NOT_CUSTOMER_RELEASE';
const onlineFixtures=new WeakSet();
const onlineMethods=new Set(['TAROT','I_CHING']);
const onlineError=(code,status=403)=>{throw Object.assign(Error(code),{code,status});};
const onlineDigest=value=>digest(canonicalJson(value));

/** In-process only. The client supplies no renderer, model body, source or grant. */
export function createSymbolicOnlineStructuralFixture({replayDraft,renderOnline,resolveTrustedDepth,replayQuestion}){
 if([replayDraft,renderOnline,resolveTrustedDepth].some(fn=>typeof fn!=='function'))onlineError('SYMBOLIC_ONLINE_FIXTURE_REQUIRED');
 if(replayQuestion!==undefined&&typeof replayQuestion!=='function')onlineError('SYMBOLIC_ONLINE_QUESTION_FIXTURE_INVALID',422);
 const fixture=Object.freeze({replayDraft,renderOnline,resolveTrustedDepth,replayQuestion});
 onlineFixtures.add(fixture);
 return fixture;
}
function onlineFixture(context){
 const url=new URL(context.request.url),fixture=context.data?.symbolicOnlineStructuralFixture;
 if(context.env.PHIOS_ENVIRONMENT!=='local'||context.env.REPORT_ZERO_COST_REPLAY!=='true'||
    context.env.PHIOS_SYMBOLIC_ONLINE_STRUCTURAL_QA!=='true'||
    !['localhost','127.0.0.1','[::1]'].includes(url.hostname)||!onlineFixtures.has(fixture))return null;
 return fixture;
}
export function isSymbolicOnlineFixtureRow(row){
 if(!row||!onlineMethods.has(row.method_code))return false;
 try{
  const receipt=JSON.parse(row.verifier_receipt);
  return receipt.format==='ONLINE'&&receipt.status===onlineFixtureStatus;
 }catch{return false;}
}
function onlineSummary(row){
 return {reportId:row.report_id,method:row.method_code,locale:row.locale,format:'ONLINE',status:onlineFixtureStatus,releasedAt:row.released_at,publicationAllowed:false};
}
async function onlineRow(context,owner,reportId){
 return context.env.RUNTIME_DB.prepare('SELECT * FROM account_method_report_materials WHERE owner_account_id=? AND report_id=?').bind(owner,reportId).first();
}
async function readOnlineObject(context,key,expected){
 const object=await context.env.PRIVATE_REPORTS.get(key);
 if(!object)fail();
 const text=await object.text();
 if(text.length>2000000||await digest(text)!==expected)fail();
 return text;
}
async function onlineId(grant){
 return 'symbolic-online-qa-'+await onlineDigest([grant.ownerAccountId,grant.orderId,grant.purchaseId,grant.productId]);
}
function matchingOrder(grant,binding){
 return grant.snapshotBindingDigest===binding.snapshotBindingDigest&&
  grant.contextReference.digest===binding.reference.digest&&grant.contextReference.recordId===binding.reference.recordId&&
  grant.contextReference.version===binding.reference.version&&grant.artifactId===binding.artifactId&&
  grant.readingId===binding.readingId&&grant.reportPresentation.reportLanguageMode==='SINGLE'&&
  grant.reportPresentation.reportLocale===binding.locale&&grant.authorityDigest===binding.authorityDigest;
}
export async function openSymbolicOnlineReport(context,reportId){
 if(!onlineFixture(context))fail();
 const owner=personIdentity(context).userId,row=await onlineRow(context,owner,reportId);
 if(!isSymbolicOnlineFixtureRow(row))fail();
 const receipt=JSON.parse(row.verifier_receipt);
 const input=await readPurchasedSymbolicContext(context,{selection:receipt.selection,reference:receipt.reference});
 const grant=input.paidContextGrant;
 if(await onlineId(grant)!==reportId||!matchingOrder(grant,receipt)||receipt.expiresAt!==grant.retention.expiresAt||
    row.method_code!==grant.methodCode||row.person_id!==grant.readingId||row.locale!==receipt.locale||
    row.snapshot_id!==receipt.sourceDigest||row.output_digest!==receipt.outputDigest||
    row.object_key!==`released-method/${reportId}/${row.output_digest}.html`||
    receipt.materialKey!==`customer-artifacts/${reportId}/${receipt.materialDigest}.json`)fail();
 const raw=await readOnlineObject(context,receipt.materialKey,receipt.materialDigest);
 const artifact=JSON.parse(raw);
 if(artifact.reportId!==reportId||artifact.status!==onlineFixtureStatus||
    artifact.contentDigest!==receipt.contentDigest||await onlineDigest(artifact.sections)!==receipt.contentDigest||
    artifact.sourceDigest!==receipt.sourceDigest||artifact.publicationAllowed!==false)fail();
 const html=await readOnlineObject(context,row.object_key,row.output_digest);
 return {row,artifact,html,format:'ONLINE',summary:onlineSummary(row)};
}
export async function listSymbolicOnlineReports(context){
 if(!onlineFixture(context)&&context.env.PHIOS_SYMBOLIC_PAID_ONLINE_ENABLED!=='true')return [];
 const owner=personIdentity(context).userId;
 const {results}=await context.env.RUNTIME_DB.prepare("SELECT report_id FROM account_method_report_materials WHERE owner_account_id=? AND method_code IN ('TAROT','I_CHING') ORDER BY released_at DESC LIMIT 100").bind(owner).all();
 const summaries=[];
 for(const {report_id} of results||[]){
  try{const row=await onlineRow(context,owner,report_id);summaries.push((await (isSymbolicPaidOnlineRow(row)?openSymbolicPaidOnlineReport(context,report_id):openSymbolicOnlineReport(context,report_id))).summary);}
  catch(error){if(![403,404,409,410].includes(error.status))throw error;}
 }
 return summaries;
}
export async function generateSymbolicOnlineAccountReport(context,{methodCode,selection,reference}={}){
 const fixture=onlineFixture(context);
 if(!fixture)return generatePaidSymbolicOnlineAccountReport(context,{methodCode,selection,reference});
 if(!onlineMethods.has(methodCode))onlineError('SYMBOLIC_ONLINE_METHOD_REQUIRED',422);
 const owner=personIdentity(context).userId;
 const input=await readPurchasedSymbolicContext(context,{selection,reference});
 const grant=input.paidContextGrant;
 if(grant.ownerAccountId!==owner||grant.methodCode!==methodCode)fail();
 const reportId=await onlineId(grant);
 const current=await onlineRow(context,owner,reportId);
 if(current){
  const stored=JSON.parse(current.verifier_receipt);
  if(!matchingOrder(grant,stored))onlineError('SYMBOLIC_ONLINE_ORDER_ALREADY_BOUND',409);
  return (await openSymbolicOnlineReport(context,reportId)).summary;
 }
 const trustedDepthSupplement=methodCode==='I_CHING'?await fixture.resolveTrustedDepth(input):null;
 const prepared=await preparePurchasedSymbolicReportReview({...input,trustedDepthSupplement});
 const {review,schema}=prepared,sourceDigest=await onlineDigest(review.snapshot);
 const raw=await fixture.replayDraft({methodCode,review,schema});
 if(typeof raw!=='string'||!raw.length||raw.length>200000)onlineError('SYMBOLIC_ONLINE_FIXTURE_DRAFT_INVALID',422);
 const draft=methodCode==='TAROT'?serializeTarotKeyedResponse(raw,review,schema,validateSymbolicReportDraft).draft:JSON.parse(raw);
 const validation=validateSymbolicReportDraft(review,draft);
 if(validation.publicationAllowed!==false||validation.state!=='STRUCTURE_VALID_HUMAN_REVIEW_REQUIRED')onlineError('SYMBOLIC_ONLINE_FIXTURE_VALIDATION_REQUIRED',422);
 const {sections}=draft,contentDigest=await onlineDigest(sections);
 const artifact={reportId,format:'ONLINE',status:onlineFixtureStatus,publicationAllowed:false,sections,sourceDigest,contentDigest,reviewDigest:review.reviewDigest};
 const materialText=JSON.stringify(artifact),materialDigest=await digest(materialText);
 const materialKey=`customer-artifacts/${reportId}/${materialDigest}.json`;
 const html=await fixture.renderOnline({review,draft,methodCode,reportId,status:onlineFixtureStatus});
 if(typeof html!=='string'||html.length>2000000||!html.includes(onlineFixtureStatus))onlineError('SYMBOLIC_ONLINE_FIXTURE_LABEL_REQUIRED',422);
 const outputDigest=await digest(html),objectKey=`released-method/${reportId}/${outputDigest}.html`;
 const receipt={format:'ONLINE',status:onlineFixtureStatus,publicationAllowed:false,selection,
  reference:grant.contextReference,readingId:grant.readingId,artifactId:grant.artifactId,
  locale:grant.reportPresentation.reportLocale,snapshotBindingDigest:grant.snapshotBindingDigest,
  authorityDigest:grant.authorityDigest,expiresAt:grant.retention.expiresAt,
  sourceDigest,contentDigest,materialKey,materialDigest,outputDigest};
 const latest=await readPurchasedSymbolicContext(context,{selection,reference});
 if(!matchingOrder(latest.paidContextGrant,receipt))fail();
 await context.env.PRIVATE_REPORTS.put(materialKey,materialText,{httpMetadata:{contentType:'application/json',cacheControl:'private, no-store'}});
 await context.env.PRIVATE_REPORTS.put(objectKey,html,{httpMetadata:{contentType:'text/html; charset=utf-8',cacheControl:'private, no-store'}});
 await context.env.RUNTIME_DB.prepare('INSERT INTO account_method_report_materials(report_id,owner_account_id,person_id,method_code,locale,snapshot_id,object_key,output_digest,released_at,verifier_receipt) VALUES(?,?,?,?,?,?,?,?,?,?) ON CONFLICT(report_id) DO NOTHING')
  .bind(reportId,owner,grant.readingId,methodCode,receipt.locale,sourceDigest,objectKey,outputDigest,new Date().toISOString(),JSON.stringify(receipt)).run();
 const stored=await openSymbolicOnlineReport(context,reportId);
 if(stored.artifact.contentDigest!==contentDigest||stored.artifact.sourceDigest!==sourceDigest)onlineError('SYMBOLIC_ONLINE_ORDER_ALREADY_BOUND',409);
 return stored.summary;
}

export async function openSymbolicOnlineQuestionFixture(context,reportId){
 const fixture=onlineFixture(context);
 if(!fixture||context.env.PHIOS_REPORT_FOLLOWUP_QA_ENABLED!=='true'||
    context.env.PHIOS_SYMBOLIC_ONLINE_FOLLOWUP_QA!=='true'||typeof fixture.replayQuestion!=='function')fail();
 const opened=await openSymbolicOnlineReport(context,reportId);
 const receipt=JSON.parse(opened.row.verifier_receipt);
 return {opened,receipt,replayQuestion:fixture.replayQuestion};
}

const paidOnlineStatus='PRIVATE_ONLINE_RELEASED',paidOnlineTestStatus='LOCAL_CODE_PATH_QA_NOT_CUSTOMER_RELEASE',paidOnlineQaStatus='QA_VALIDATION_PRIVATE_COPY_NOT_CUSTOMER_RELEASE';
export function isSymbolicPaidOnlineRow(row){
 if(!row||!onlineMethods.has(row.method_code))return false;
 try{const r=JSON.parse(row.verifier_receipt);return r.kind==='SYMBOLIC_PAID_ONLINE'&&[paidOnlineStatus,paidOnlineTestStatus,paidOnlineQaStatus].includes(r.status);}catch{return false;}
}
async function symbolicDepthForSavedReading(input){
 const reading=input.savedRecord.reading,projection=reading.projection,locale=input.paidContextGrant.reportPresentation.reportLocale;
 const selection=selectIChingDepthInterpretation({hexagramId:projection.primary.hexagramId,changingLines:projection.changingLines,locale,admittedCorpus:ichingDepthCorpus});
 // This existing composition port consumes only the verified structural projection;
 // no draw, line value or canonical calculation is regenerated.
 return composeIChingDepthReadingSupplement({readingIr:{schemaVersion:'PHI-OS-ICHING-READING-IR-v1.0.0',methodCode:'I_CHING',structuralProjection:projection},selection});
}
function symbolicGeneratedSections(review,draft){
 const refs=[...new Set(review.snapshot.sourceUnits.map(u=>u.evidenceRef))];
 return review.sections.map(section=>{
  const model=draft.sections.find(s=>s.id===section.id);
  const body=model?.body||(['T01','I01'].includes(section.id)?review.context.confirmedQuestion+'\n'+review.context.originalQuestion:
   ['T02','I02'].includes(section.id)?review.context.userFacts.map(f=>f.id+': '+f.text).join('\n'):
   ['T04','I04'].includes(section.id)?'Immutable original reading; see calculationSnapshot.':
   ['T11','I13'].includes(section.id)?review.snapshot.sourceUnits.map(u=>u.sourceText||u.ownerCommercialKnowledge?.symbolicMeaning||'').filter(Boolean).join('\n'):
   'Four included questions about this same frozen reading; original order and rights remain required.');
  return {sectionId:section.id,title:section.title,body,authorityRefs:model?.evidenceRefs?.length?model.evidenceRefs:refs,factRefs:model?.factRefs||[]};
 });
}
async function assertSymbolicGeneratedQuality(review,draft,policy){
 validateSymbolicReportDraft(review,draft);
 const contentDigest=await onlineDigest(draft.sections);
 if(editorialQualityStandard.referenceBodies.some(reference=>reference.sectionsDigest===contentDigest))onlineError('SYMBOLIC_EDITORIAL_REFERENCE_NOT_LIVE_OUTPUT',409);
 const seen=new Set();
 for(const section of draft.sections){
  if(!section.evidenceRefs.length)onlineError('SYMBOLIC_GENERATED_SOURCE_REQUIRED',422);
  const body=section.body.replace(/\s+/g,' ').trim();
  if(seen.has(body))onlineError('SYMBOLIC_GENERATED_DUPLICATE_DUTY',422);seen.add(body);
  if(['T03','T09','T10','I03','I09','I11','I12'].includes(section.id)&&review.context.userFacts.length&&!section.factRefs.length)onlineError('SYMBOLIC_GENERATED_CONTEXT_BINDING_REQUIRED',422);
 }
 return {version:'C5_R3_GENERATED_REVIEW_V1',contentDigest,editorialStandardApprovalRef:editorialQualityStandard.approvalRef,
  releaseAdmissionDigest:policy.receiptDigest,liveQualityAcceptanceRef:policy.liveQualityAcceptance.ownerApprovalRef||null,
  checks:['STRICT_11_OR_14_SCHEMA','SOURCE_REFS','CONTEXT_REFS','NO_IDENTICAL_CHAPTER_BODIES','NOT_REFERENCE_BODY'],
  semanticQualityMeasured:false,codePathTest:policy.codePathTest===true};
}
async function loadPaidSymbolicMaterial(context,row,{requireCommitted=true}={}){
 if(!isSymbolicPaidOnlineRow(row))fail();
 const owner=personIdentity(context).userId,receipt=JSON.parse(row.verifier_receipt);
 const input=await readPurchasedSymbolicContext(context,{selection:receipt.selection,reference:receipt.reference}),g=input.paidContextGrant;
 const policy=await loadSymbolicPaidReleaseAdmission(context,g.methodCode,g.reportPresentation.reportLocale);
 const scoped=await bindPurchasedSymbolicReportOwner(context,{selection:receipt.selection,reference:receipt.reference});
 try{
  await assertPurchasedSymbolicReportOwner(scoped.context.env,scoped.binding,{phase:'PRIMARY',requestId:scoped.primaryRequestId});
  if(scoped.binding.reportId!==row.report_id||g.ownerAccountId!==owner||!matchingOrder(g,receipt)||
     receipt.expiresAt!==g.retention.expiresAt||(receipt.releaseIdentityDigest?receipt.releaseIdentityDigest!==policy.releaseIdentityDigest:receipt.releasePolicyDigest!==policy.receiptDigest)||
     receipt.status!==(policy.qaValidation?paidOnlineQaStatus:policy.codePathTest?paidOnlineTestStatus:paidOnlineStatus)||
     row.person_id!==g.readingId||row.method_code!==g.methodCode||row.locale!==g.reportPresentation.reportLocale||
     row.snapshot_id!==receipt.sourceDigest||row.output_digest!==receipt.outputDigest||
     row.object_key!==`released-method/${row.report_id}/${row.output_digest}.html`||
     receipt.materialKey!==`customer-artifacts/${row.report_id}/${receipt.materialDigest}.json`)fail();
  const raw=await readOnlineObject(context,receipt.materialKey,receipt.materialDigest),stored=JSON.parse(raw);
  const artifact=await verifyCustomerReportArtifact(stored.artifact,{customerId:owner,reportArtifactId:row.report_id});
  const candidate=stored.candidate;
  if(artifact.artifactDigest!==receipt.artifactDigest||artifact.contentDigest!==receipt.contentDigest||
     candidate.customerId!==owner||candidate.purchaseId!==g.purchaseId||candidate.locale!==row.locale||
     candidate.snapshot.semanticSnapshotId!==row.snapshot_id||candidate.snapshot.semanticContent.authorityDigest!==g.authorityDigest||
     canonicalJson(candidate.snapshot.semanticContent.visualReportIr.sections)!==canonicalJson(artifact.generatedCopy)||
     canonicalJson(candidate.paidReportBinding)!==canonicalJson(scoped.binding)||
     artifact.subject.orderSnapshotDigest!==g.snapshotBindingDigest||
     canonicalJson(artifact.inputSnapshot.paidContextReference)!==canonicalJson(g.contextReference))fail();
  const html=await readOnlineObject(context,row.object_key,row.output_digest);
  const qaBodyReviewPending=policy.qaValidation&&!await readSymbolicQaBodyApproval(context,policy,receipt);
  if(requireCommitted&&!qaBodyReviewPending){
   const store=await createReportGenerationStore(context.env,{...scoped.binding,environment:commerceEnvironment(context.env)});
   const ledger=await store.inspectState('lifecycle');if(!ledger?.delivered||ledger.authorityDigest!==g.authorityDigest)fail();
   const history=await readReportQuestionHistory(context.env,{ownerAccountId:owner,reportId:row.report_id});
   if(history.grant.purchase_id!==g.purchaseId||history.grant.product_id!==g.productId||history.grant.snapshot_id!==row.snapshot_id||history.grant.material_digest!==row.output_digest)fail();
  }
  return {row,artifact,candidate,html,format:'ONLINE',receipt,releasePolicy:policy,qaBodyReviewPending,
   symbolicPaidSelection:{selection:receipt.selection,reference:receipt.reference},
   summary:{reportId:row.report_id,method:row.method_code,personId:null,subjectKind:'SYMBOLIC_READING',locale:row.locale,format:'ONLINE',status:receipt.status,releasedAt:row.released_at,publicationAllowed:!policy.codePathTest&&!policy.qaValidation,qaBodyReviewPending}};
 }finally{scoped.close();}
}
export async function openSymbolicPaidOnlineReport(context,reportId){
 const row=await onlineRow(context,personIdentity(context).userId,reportId);return loadPaidSymbolicMaterial(context,row);
}
async function commitSymbolicOnlineDelivery(context,opened){
 const {row,candidate,receipt}=opened;
 if(opened.releasePolicy.qaValidation&&!await readSymbolicQaBodyApproval(context,opened.releasePolicy,receipt))return {qaBodyReviewPending:true};
 await assertPurchasedSymbolicReportOwner(context.env,candidate.paidReportBinding,{phase:'PRIMARY',requestId:symbolicCurrentOwnerScope(context.env).primaryRequestId});
 await closeReleasedReportBudget(context,{candidate,release:{reportId:row.report_id},receipt:{passed:true,outputDigest:row.output_digest}});
 await grantDeliveredReportFollowups(context.env,{reportId:row.report_id,ownerAccountId:candidate.customerId,purchaseId:candidate.purchaseId,methodCode:row.method_code});
 return receipt;
}
async function generatePaidSymbolicOnlineAccountReport(context,{methodCode,selection,reference}){
 if(context.env.PHIOS_SYMBOLIC_PAID_ONLINE_ENABLED!=='true')onlineError('SYMBOLIC_ONLINE_RELEASE_NOT_ADMITTED');
 if(!onlineMethods.has(methodCode))onlineError('SYMBOLIC_ONLINE_METHOD_REQUIRED',422);
 const scoped=await bindPurchasedSymbolicReportOwner(context,{selection,reference});
 context=scoped.context;
 try{
  const {input,binding,primaryRequestId}=scoped,g=input.paidContextGrant;
  if(g.methodCode!==methodCode)fail();
  const policy=await loadSymbolicPaidReleaseAdmission(context,methodCode,g.reportPresentation.reportLocale,{generation:true});
  if(!policy.codePathTest){
   const order=await context.env.RUNTIME_DB.prepare('SELECT context_json FROM commerce_checkout_attempts WHERE checkout_attempt_id=? AND customer_id=?').bind(g.orderId,g.ownerAccountId).first();
   const proof=JSON.parse(order?.context_json||'{}').symbolicReleaseAdmission;
   if(policy.qaValidation){if(proof?.qaScopeId!==policy.qa.scopeId||!policy.qa.prepaymentCases?.some(c=>c.caseId===proof.qaCaseId&&c.readingId===g.readingId&&c.productId===g.productId&&c.locale===g.reportPresentation.reportLocale))onlineError('SYMBOLIC_QA_PURCHASE_SCOPE_MISMATCH');}
   else if(!policy.historicalPurchaseIds?.includes(g.purchaseId)&&(proof?.sourceRegisterDigest!==policy.sourceRegisterDigest||proof?.editorialStandardDigest!==policy.editorialStandardDigest||proof?.qualityReceiptDigest!==policy.liveQualityAcceptance.receiptDigest))onlineError('SYMBOLIC_PURCHASE_RELEASE_PROOF_REQUIRED');
  }

  const delivery=await createReportGenerationStore(context.env,{...binding,environment:commerceEnvironment(context.env)},{scope:'delivery'});
  return await delivery.withLock('private-online-issue',async()=>{
   const prior=await onlineRow(context,binding.ownerAccountId,binding.reportId);
   if(prior){const opened=await loadPaidSymbolicMaterial(context,prior,{requireCommitted:false});await commitSymbolicOnlineDelivery(context,opened);return (await openSymbolicPaidOnlineReport(context,binding.reportId)).summary;}
   const depth=methodCode==='I_CHING'?await symbolicDepthForSavedReading(input):null;
   const model=policy.modelProfile;
   const data=await preparePurchasedSymbolicProviderData({...input,trustedDepthSupplement:depth},{model:model?.modelId,maxOutputTokens:model?.maxOutputTokens},{excludeLicensedCourses:true});
   const {review}=data.prepared;
   const {preflightReportQuestionCost}=await import('./paid-report-question-generation.js');
   const cost=preflightReportQuestionCost(model,data.payload,Date.now(),10000);
   const fetcher=await assertSymbolicProviderDispatch(context),wire=JSON.stringify(data.payload);
   let draft,providerBody;
   const paid=await createServerPaidReportContext({env:context.env,binding,request:{requestId:primaryRequestId,phase:'PRIMARY',projectedMaximumUsd:cost.projectedMaximumUsd},model:cost.model,
    validateProviderOutput:async raw=>{providerBody=raw;const text=raw.output_text||raw.output?.filter(x=>x.type==='message').flatMap(x=>x.content||[]).filter(x=>x.type==='output_text').map(x=>x.text).join('');draft=validatePurchasedSymbolicProviderBody(data.prepared,text).draft;await assertSymbolicGeneratedQuality(review,draft,policy);}});
   const response=await paid.transport.invokeBudgeted(async()=>{
    await loadSymbolicPaidReleaseAdmission(context,methodCode,g.reportPresentation.reportLocale,{generation:true});
    return fetcher('https://api.openai.com/v1/responses',{method:'POST',headers:{'content-type':'application/json',authorization:'Bearer '+(context.env.OPENAI_API_KEY||'local-unusable')},body:wire,signal:AbortSignal.timeout(90000)});
   });
   if(!draft){providerBody=await response.json();const text=providerBody.output_text||providerBody.output?.filter(x=>x.type==='message').flatMap(x=>x.content||[]).filter(x=>x.type==='output_text').map(x=>x.text).join('');draft=validatePurchasedSymbolicProviderBody(data.prepared,text).draft;}
   const quality=await assertSymbolicGeneratedQuality(review,draft,policy);
   const html=renderSymbolicOnlineCustomerReading({review,draft,reportId:binding.reportId,synthetic:policy.codePathTest===true});
   const outputDigest=await digest(html),objectKey=`released-method/${binding.reportId}/${outputDigest}.html`,sections=symbolicGeneratedSections(review,draft);
   const inputSnapshot={readingSnapshot:input.verifiedSnapshot,paidContextReference:g.contextReference,confirmedContext:review.context};
   const artifact=await createCustomerReportArtifact({reportArtifactId:binding.reportId,customerId:g.ownerAccountId,
    subject:{kind:'SYMBOLIC_READING',readingId:g.readingId,readingArtifactId:g.artifactId,orderSnapshotDigest:g.snapshotBindingDigest},
    methodCode,productCode:g.productId,entitlementId:g.authorityRef,locale:g.reportPresentation.reportLocale,
    inputSnapshot,inputDigest:await onlineDigest(inputSnapshot),calculationSnapshot:{methodCode,readingId:g.readingId,evidenceDigest:input.verifiedSnapshot.evidenceDigest,projection:review.snapshot.confirmedProjection,...(review.snapshot.specialUseRule?{specialUseRule:review.snapshot.specialUseRule}:{})},
    publicationIR:{version:'SYMBOLIC_ONLINE_PUBLICATION_V1',sections},generatedSections:sections,
    authorityPackVersion:g.authorityDigest,reportContentVersion:editorialQualityStandard.schemaVersion,rendererVersion:'SYMBOLIC_ONLINE_READING_R1',
    htmlSnapshotOrRenderState:{objectKey,outputDigest},publicationAllowed:!policy.codePathTest&&!policy.qaValidation});
   const sourceDigest=await onlineDigest(review.snapshot);
   const candidate={customerId:g.ownerAccountId,purchaseId:g.purchaseId,subject:artifact.subject,locale:g.reportPresentation.reportLocale,
    paidReportBinding:binding,snapshot:{methodId:methodCode,semanticSnapshotId:sourceDigest,semanticContent:{authorityDigest:g.authorityDigest,visualReportIr:{sections}}}};
   const materialText=JSON.stringify({artifact,candidate}),materialDigest=await digest(materialText),materialKey=`customer-artifacts/${binding.reportId}/${materialDigest}.json`;
   const receipt={kind:'SYMBOLIC_PAID_ONLINE',format:'ONLINE',status:policy.qaValidation?paidOnlineQaStatus:policy.codePathTest?paidOnlineTestStatus:paidOnlineStatus,publicationAllowed:!policy.codePathTest&&!policy.qaValidation,
    reportId:binding.reportId,selection,reference:g.contextReference,readingId:g.readingId,artifactId:g.artifactId,locale:g.reportPresentation.reportLocale,
    snapshotBindingDigest:g.snapshotBindingDigest,authorityDigest:g.authorityDigest,expiresAt:g.retention.expiresAt,
    sourceDigest,contentDigest:artifact.contentDigest,artifactDigest:artifact.artifactDigest,materialKey,materialDigest,outputDigest,
    releasePolicyDigest:policy.receiptDigest,releaseIdentityDigest:policy.releaseIdentityDigest,qualityVerification:quality,providerRequestId:primaryRequestId,wireDigest:await digest(wire)};
   await assertPurchasedSymbolicReportOwner(context.env,binding,{phase:'PRIMARY',requestId:primaryRequestId});
   await context.env.PRIVATE_REPORTS.put(materialKey,materialText,{httpMetadata:{contentType:'application/json',cacheControl:'private, no-store'}});
   await context.env.PRIVATE_REPORTS.put(objectKey,html,{httpMetadata:{contentType:'text/html; charset=utf-8',cacheControl:'private, no-store'}});
   await context.env.RUNTIME_DB.prepare('INSERT INTO account_method_report_materials(report_id,owner_account_id,person_id,method_code,locale,snapshot_id,object_key,output_digest,released_at,verifier_receipt) VALUES(?,?,?,?,?,?,?,?,?,?) ON CONFLICT(report_id) DO NOTHING')
    .bind(binding.reportId,g.ownerAccountId,g.readingId,methodCode,receipt.locale,sourceDigest,objectKey,outputDigest,new Date().toISOString(),JSON.stringify(receipt)).run();
   const opened=await loadPaidSymbolicMaterial(context,await onlineRow(context,g.ownerAccountId,binding.reportId),{requireCommitted:false});
   if(opened.artifact.artifactDigest!==artifact.artifactDigest)onlineError('SYMBOLIC_ONLINE_ORDER_ALREADY_BOUND',409);
   await commitSymbolicOnlineDelivery(context,opened);
   return (await openSymbolicPaidOnlineReport(context,binding.reportId)).summary;
  });
 }finally{scoped.close();}
}
