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
 if(!onlineFixture(context))return [];
 const owner=personIdentity(context).userId;
 const {results}=await context.env.RUNTIME_DB.prepare("SELECT report_id FROM account_method_report_materials WHERE owner_account_id=? AND method_code IN ('TAROT','I_CHING') ORDER BY released_at DESC LIMIT 100").bind(owner).all();
 const summaries=[];
 for(const {report_id} of results||[]){
  try{summaries.push((await openSymbolicOnlineReport(context,report_id)).summary);}
  catch(error){if(![403,404,409,410].includes(error.status))throw error;}
 }
 return summaries;
}
export async function generateSymbolicOnlineAccountReport(context,{methodCode,selection,reference}={}){
 const fixture=onlineFixture(context);
 if(!fixture)onlineError('SYMBOLIC_ONLINE_RELEASE_NOT_ADMITTED');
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
 const html=await fixture.renderOnline({review,draft,methodCode,status:onlineFixtureStatus});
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
