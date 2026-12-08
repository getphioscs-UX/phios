import {assertZiweiR2PublicationBinding} from '../report-delivery/ziwei-r2-publication-binding.js';
import {assertQaReportPaidJobAdmission} from '../report-delivery/qa-report-purchase-scope-r1.js';
import {assertPaidReportWorkerFence} from '../report-delivery/paid-report-worker-fence.js';
import {resolveZiweiLiveTargetContext} from '../zi-wei-full-production/ziwei-live-target-context-runtime.js';
import {createCustomerArtifactStore} from '../report-delivery/customer-artifact-store.js';
import {createCustomerReportArtifact} from '../report-delivery/customer-report-artifact.js';
import {createReportGenerationStore} from '../personal-reading/report-generation-store.js';
import {personIdentity,loadCanonicalPersonSubject} from './canonical-person-store.js';
import {requireZiweiEntitlement} from '../report-delivery/ziwei-production-generation-v1.js';
import {commerceEnvironment} from '../commerce/commerce-environment.js';
import {methodPdfSHA} from '../report-delivery/method-pdf-transfer.js';
import {openAccountZiweiMaterial} from './ziwei-account-delivery.js';
import {assertZiweiFinalArtifact} from '../report-delivery/ziwei-final-artifact-contract.js';
import {sha256Stable} from '../interpretation-runtime/mir7-utils.js';
import {prepareZiweiPdfIssuanceR1,REPORT_PDF_RENDITION_VERSIONS} from '../report-delivery/report-pdf-issuance-port-r1.js';
export const ZWR_PDF_VERSION='ZWR-R13-PRIVATE-PDF-1';
const fail=code=>{throw Object.assign(Error(code),{code,status:409});};
async function originalZiweiBinding(context,candidate,reportId){
 // Final review PDFs remain local-only on reads as well as writes.
 const owner=personIdentity(context).userId,right=await requireZiweiEntitlement(context,candidate.locale,{purchaseId:candidate.purchaseId});
 if(owner!==candidate.customerId||right.purchase_id!==candidate.purchaseId)fail('REPORT_UNAVAILABLE');
 await loadCanonicalPersonSubject(context.env,owner,candidate.personId);
 const order=await context.env.RUNTIME_DB.prepare("SELECT checkout_attempt_id FROM commerce_purchases WHERE purchase_id=? AND customer_id=? AND purchase_state='purchased'").bind(candidate.purchaseId,owner).first();
 if(!order)fail('REPORT_UNAVAILABLE');
 return {environment:commerceEnvironment(context.env),ownerAccountId:owner,orderId:order.checkout_attempt_id,purchaseId:candidate.purchaseId,reportId,productId:'COM-REPORT-ZIWEI-FULL'};
}
// The only opt-in witness is the original signed-job module capability. A
// serialized reference is provenance metadata, never an issue/release grant.
const publicationRegistrations=new WeakMap(),qualifiedCandidates=new WeakMap();
const publicationFields=['productId','ownerAccountId','personId','personVersion','inputDigest','authorityDigest','preparedDigest','sourceDigest','packDigest','finalHead','publicationVersion'];
const parityFields=['pageCount','pageBoundaries','dynamicContentStreamsExact','extractedTextExactPerPage','fontPayloadSetUnchanged','fontNamesUnchanged','originalIdentityMetadataRetained','originalUnmodified','bookmarksExact','linksExact','protectedImagesUnchanged'];
const digestPattern=/^[a-f0-9]{64}$/;
const sameFields=(a,b,fields)=>fields.every(k=>a?.[k]===b?.[k]);
const isQa=context=>context.env.PHIOS_ENVIRONMENT==='qa'&&context.env.STRIPE_ENVIRONMENT==='QA';
function qualify(context,candidate,value){let map=qualifiedCandidates.get(context);if(!map){map=new WeakMap();qualifiedCandidates.set(context,map);}map.set(candidate,value);}
export function hasZiweiR6QaPublicationRegistration(context){return publicationRegistrations.has(context);}
export function registerZiweiR6QaPublication(context,opaqueAdmission,job){
 const grant=assertQaReportPaidJobAdmission(opaqueAdmission,{env:context.env,job});
 if(!isQa(context)||job.methodCode!=='ZWR'||job.productId!=='COM-REPORT-ZIWEI-FULL'||personIdentity(context).userId!==grant.ownerAccountId)fail('ZWR_QA_PUBLICATION_NATIVE_JOB_REQUIRED');
 publicationRegistrations.set(context,{opaque:opaqueAdmission,job:structuredClone(job)});
 return Object.freeze({registered:true,sourceWritten:false,executionAuthorized:false});
}
async function pinnedPublicationObject(env,key,expected){
 if(typeof key!=='string'||!key.startsWith('qa/method-delivery/ZWR/')||key.includes('..')||!digestPattern.test(expected||''))fail('ZWR_QA_PUBLICATION_PRIVATE_PROOF_REQUIRED');
 const object=await env.PRIVATE_REPORTS?.get(key);if(!object)fail('ZWR_QA_PUBLICATION_PRIVATE_PROOF_MISSING');
 const text=await object.text();if(text.length>262144)fail('ZWR_QA_PUBLICATION_PROOF_TOO_LARGE');
 let value;try{value=JSON.parse(text);}catch{fail('ZWR_QA_PUBLICATION_PROOF_INVALID');}
 const {receiptDigest,...body}=value;
 if(receiptDigest!==expected||await sha256Stable(body)!==expected)fail('ZWR_QA_PUBLICATION_PROOF_DIGEST_MISMATCH');
 return value;
}
async function bindingFor(context,candidate,reportId,stage='COLD_READ'){
 if(candidate.qaPublicationRef)await requireZiweiR6QaPublication(context,{candidate,reportId,stage});
 else assertZiweiPdfScope(context,candidate);
 return originalZiweiBinding(context,candidate,reportId);
}
// Shared issuance owner calls this before selecting CURRENT_NATIVE_SOURCE.
// Pre-generation AUTHORING has no candidate and cannot grant a PDF operation.
export async function requireZiweiR6QaPublication(context,{candidate=null,stage,reportId=null,selection=null}={}){
 if(!isQa(context)||!['AUTHORING','ISSUE_CURRENT_SOURCE','PRIVATE_RELEASE','COLD_READ'].includes(stage))fail('ZWR_QA_PUBLICATION_SCOPE_REQUIRED');
 if(stage==='COLD_READ'){
  if(!candidate?.qaPublicationRef||reportId!==candidate.paidReportBinding?.reportId)fail('ZWR_QA_ISSUED_ARTIFACT_REQUIRED');
  const binding=await originalZiweiBinding(context,candidate,reportId),subject=await loadCanonicalPersonSubject(context.env,binding.ownerAccountId,candidate.personId);
  if(subject.personVersion!==candidate.personVersion)fail('ZWR_QA_PUBLICATION_CURRENT_PERSON_REQUIRED');
  const store=await createCustomerArtifactStore(context.env,binding),{artifact}=await store.open(),state=await createReportGenerationStore(context.env,binding,{scope:'delivery'}),receipt=await state.withLock('zwr-pdf-release',()=>state.get('zwr-pdf-release'));
  if(!receipt?.renditionReceiptDigest||receipt.artifactDigest!==artifact.artifactDigest||artifact.personId!==candidate.personId||artifact.methodCode!=='ZWR'||await sha256Stable(artifact.qaPublicationRef)!==await sha256Stable(candidate.qaPublicationRef))fail('ZWR_QA_IMMUTABLE_ISSUANCE_REQUIRED');
  const issued=await store.pdfDerivative({artifact,version:receipt.version,authorize:()=>originalZiweiBinding(context,candidate,reportId)});
  if(!issued.renditionReceipt||await sha256Stable(issued.renditionReceipt)!==receipt.renditionReceiptDigest||issued.outputDigest!==receipt.outputDigest||issued.bytes.length!==receipt.bytes)fail('ZWR_QA_IMMUTABLE_ISSUANCE_REQUIRED');
  qualify(context,candidate,{live:false});return Object.freeze({scope:'ISOLATED_QA_PRIVATE_PERSONAL_REPORT',operation:'COLD_READ',providerCalls:0,reference:candidate.qaPublicationRef});
 }
 const registered=publicationRegistrations.get(context);if(!registered)fail('ZWR_QA_LIVE_PAID_JOB_ADMISSION_REQUIRED');
 const {opaque,job}=registered,grant=assertQaReportPaidJobAdmission(opaque,{env:context.env,job});
 if(personIdentity(context).userId!==grant.ownerAccountId||grant.methodCode!=='ZWR'||grant.productId!=='COM-REPORT-ZIWEI-FULL')fail('ZWR_QA_PUBLICATION_OWNER_MISMATCH');
 const fence=await assertPaidReportWorkerFence(context.env);if(!fence||fence.jobId!==job.jobId||fence.ownerAccountId!==job.ownerAccountId)fail('ZWR_QA_PUBLICATION_ACTIVE_WORKER_REQUIRED');
 const row=await context.env.RUNTIME_DB.prepare("SELECT record_json FROM paid_report_jobs WHERE job_id=? AND owner_account_id=? AND method_code='ZWR'").bind(job.jobId,job.ownerAccountId).first();
 const actual=row&&JSON.parse(row.record_json);
 if(!actual||!sameFields(actual,job,['jobId','reportId','orderId','purchaseId','productId','methodCode','ownerAccountId','personId','personVersion','inputDigest','authorityDigest']))fail('ZWR_QA_PUBLICATION_ACTUAL_JOB_REQUIRED');
 const subject=await loadCanonicalPersonSubject(context.env,job.ownerAccountId,job.personId),targetContext=resolveZiweiLiveTargetContext(actual.methodInputs?.targetContext);
 if(subject.personVersion!==grant.personVersion||await sha256Stable({birth:subject.canonicalBirthInput,targetContext})!==grant.inputDigest)fail('ZWR_QA_PUBLICATION_CURRENT_PERSON_REQUIRED');
 const locale=candidate?.locale||selection?.locale||actual.presentation?.reportLocale;
 const right=await requireZiweiEntitlement(context,locale,{purchaseId:job.purchaseId});
 if(right.purchase_id!==job.purchaseId)fail('ZWR_QA_PUBLICATION_ENTITLEMENT_REQUIRED');
 if(selection&&(Object.keys(selection).some(k=>!['personId','locale','targetContext'].includes(k))||selection.personId!==job.personId||!['en','zh-Hans'].includes(selection.locale)||await sha256Stable(resolveZiweiLiveTargetContext(selection.targetContext))!==await sha256Stable(targetContext)))fail('ZWR_QA_PUBLICATION_SELECTION_MISMATCH');
 const key=grant.publicationPreflightKey,expectedKey='qa/method-delivery/ZWR/'+job.personId+'/v'+job.personVersion+'/publication-preflight/'+grant.publicationPreflightDigest+'.json';
 if(key!==expectedKey)fail('ZWR_QA_PUBLICATION_PRIVATE_KEY_MISMATCH');
 const proof=await pinnedPublicationObject(context.env,key,grant.publicationPreflightDigest);
 if(!sameFields(proof,grant,publicationFields)||proof.purpose!=='QA_LIMITED_AUTHORING_PURCHASE_PREFLIGHT'||proof.publicationUse!=='ISOLATED_QA_PRIVATE_PERSONAL_REPORT'||proof.preflightReady!==true||proof.providerCalls!==0||proof.expiresAt<=Date.now()||!Number.isFinite(proof.expiresAt)||!['ISSUE_CURRENT_SOURCE','PRIVATE_RELEASE','COLD_READ'].every(op=>proof.operations?.includes(op)))fail('ZWR_QA_PUBLICATION_PREFLIGHT_BINDING_INVALID');
 const finalizer=proof.finalizer,watermark=proof.watermark;
 if(finalizer?.protocol!=='REPORT-PDF-FINALIZATION-R1'||finalizer.profile!=='BACKGROUND_JPEG_Q87_444_NO_RESIZE'||finalizer.methodCode!=='ZWR'||finalizer.providerCalls!==0||finalizer.commercialAdmissionGranted!==false||!finalizer.serviceIdentity||!finalizer.sourcePageCountRule||parityFields.some(k=>finalizer.parity?.[k]!==true)||typeof context.env.REPORT_PDF_FINALIZER!=='function')fail('ZWR_QA_REAL_FINALIZER_REQUIRED');
 const support=await pinnedPublicationObject(context.env,finalizer.supportEvidenceKey,finalizer.supportEvidenceDigest);
 if(!sameFields(support,finalizer,['protocol','profile','methodCode','serviceIdentity','sourcePageCountRule'])||support.providerCalls!==0||support.commercialAdmissionGranted!==false||support.expiresAt<=Date.now()||!Number.isFinite(support.expiresAt)||parityFields.some(k=>support.parity?.[k]!==true))fail('ZWR_QA_FINALIZER_CAPABILITY_MISMATCH');
 if(!watermark?.policyId||!digestPattern.test(watermark.policyDigest||''))fail('ZWR_QA_WATERMARK_OWNER_REQUIRED');
 const owner=await pinnedPublicationObject(context.env,watermark.ownerRecordKey,watermark.ownerRecordDigest);
 if(owner.decision!=='ACCEPT_LAYOUT'||owner.authority!=='ORIGINAL_ZWR_LAYOUT_OWNER'||!owner.approvalRef||!sameFields(owner,proof,publicationFields)||!sameFields(owner,watermark,['policyId','policyDigest']))fail('ZWR_QA_WATERMARK_OWNER_REQUIRED');
 const reference=Object.freeze({publicationPreflightKey:key,publicationPreflightDigest:proof.receiptDigest,...Object.fromEntries(publicationFields.map(k=>[k,proof[k]]))});
 if(candidate){
  const c=candidate.snapshot?.semanticContent,b=candidate.paidReportBinding;
  if(!b||candidate.schemaVersion!=='ZWR-VFR-R1-AUTO-DEEP-CANDIDATE-v3'||candidate.productionAdmissionGranted!==false||candidate.customerId!==job.ownerAccountId||candidate.personId!==job.personId||candidate.personVersion!==job.personVersion||candidate.purchaseId!==job.purchaseId||reportId!==job.reportId||!sameFields(b,job,['reportId','orderId','purchaseId','productId','ownerAccountId','authorityDigest'])||await sha256Stable(c?.vfrInputSnapshot)!==await sha256Stable({...subject.canonicalBirthInput,locale:candidate.locale})||await sha256Stable(resolveZiweiLiveTargetContext(c?.evidence?.targetContext))!==await sha256Stable(targetContext)||c.vfrCompactAuthoringPackDigest!==job.authorityDigest||c.vfrR2PublicationBinding?.version!==proof.publicationVersion||await sha256Stable(candidate.qaPublicationRef)!==await sha256Stable(reference))fail('ZWR_QA_PUBLICATION_CANDIDATE_MISMATCH');
  await assertZiweiR2PublicationBinding(candidate);
  qualify(context,candidate,{live:true,opaque,job});
 }else if(stage!=='AUTHORING')fail('ZWR_QA_PUBLICATION_CANDIDATE_REQUIRED');
 // Recheck live capability and current encrypted Person after all private reads.
 assertQaReportPaidJobAdmission(opaque,{env:context.env,job});
 const again=await loadCanonicalPersonSubject(context.env,job.ownerAccountId,job.personId);
 if(again.personVersion!==subject.personVersion||again.methodConsent.consentId!==subject.methodConsent.consentId||again.reportConsent.consentId!==subject.reportConsent.consentId)fail('ZWR_QA_PUBLICATION_CONSENT_CHANGED');
 return Object.freeze({scope:'ISOLATED_QA_PRIVATE_PERSONAL_REPORT',operation:stage,reference,proof});
}

// Review files have their own explicit local scope. No QA boolean grants customer release.
export function assertZiweiPdfScope(context,candidate){
 const witness=qualifiedCandidates.get(context)?.get(candidate);if(witness){if(witness.live)assertQaReportPaidJobAdmission(witness.opaque,{env:context.env,job:witness.job});return 'ISOLATED_QA_PRIVATE_PERSONAL_REPORT';}
 if(context.env.PHIOS_ENVIRONMENT==='local'&&context.env.STRIPE_ENVIRONMENT==='QA'&&context.env.PHIOS_LOCAL_ZWR_CURRENT_NATIVE_QA==='true'&&candidate.schemaVersion==='ZWR-VFR-R1-AUTO-DEEP-CANDIDATE-v3'&&candidate.productionAdmissionGranted===false&&candidate.paidReportBinding?.ownerAccountId===personIdentity(context).userId&&candidate.paidReportBinding?.purchaseId===candidate.purchaseId&&candidate.paidReportBinding?.productId==='COM-REPORT-ZIWEI-FULL'&&candidate.paidReportBinding?.reportId)return 'LOCAL_CURRENT_NATIVE_QA_NOT_CUSTOMER_RELEASE';
 if(context.env.PHIOS_ENVIRONMENT!=='local'||candidate.schemaVersion!=='ZWR-VFR-R1-ACCEPTED-RENDERER-FIXTURE-v1'||candidate.productionAdmissionGranted!==false)fail('ZWR_COMMERCIAL_WATERMARK_AND_P8_ADMISSION_REQUIRED');
 return 'LOCAL_SYNTHETIC_REFERENCE_ONLY';
}
export async function assertAccountZiweiFinalArtifact(context,{candidate,reportId,verification,pdfBytes,finalPublicationReceipt}){
 assertZiweiPdfScope(context,candidate);
 const binding=await bindingFor(context,candidate,reportId),right=await requireZiweiEntitlement(context,candidate.locale,{purchaseId:candidate.purchaseId});
 return assertZiweiFinalArtifact({candidate,verification,pdfBytes,receipt:finalPublicationReceipt,binding,entitlementId:right.entitlement_id});
}
export async function persistAccountZiweiPdf(context,{candidate,reportId,html,verification,pdfBytes,finalPublicationReceipt=null}){
 if(candidate.qaPublicationRef)await requireZiweiR6QaPublication(context,{candidate,stage:'ISSUE_CURRENT_SOURCE',reportId});
 const scope=assertZiweiPdfScope(context,candidate),binding=await bindingFor(context,candidate,reportId,'ISSUE_CURRENT_SOURCE'),c=candidate.snapshot.semanticContent;
 const right=await requireZiweiEntitlement(context,candidate.locale,{purchaseId:candidate.purchaseId});
 const d=finalPublicationReceipt?await assertZiweiFinalArtifact({candidate,verification,pdfBytes,receipt:finalPublicationReceipt,binding,entitlementId:right.entitlement_id}):verification.pdfDerivative;
 if(!c.vfrR2PublicationBinding||!d||d.bytes!==pdfBytes?.length||d.outputDigest!==await methodPdfSHA(pdfBytes)||d.semanticSnapshotId!==candidate.snapshot.semanticSnapshotId||d.publicationDigest!==c.visualReportIr.publicationIrDigest||d.sourceHtmlDigest!==verification.outputDigest||d.pages!==(finalPublicationReceipt?finalPublicationReceipt.pageCount:verification.pageCount))fail('ZWR_PDF_SOURCE_BINDING_INVALID');
 const artifact=await createCustomerReportArtifact({reportArtifactId:reportId,customerId:candidate.customerId,personId:candidate.personId,methodCode:'ZWR',productCode:binding.productId,entitlementId:right.entitlement_id,inputDigest:candidate.snapshot.inputFingerprint,authorityPackVersion:c.vfrCompactAuthoringPackDigest,reportContentVersion:c.vfrDeepManuscriptDigest,rendererVersion:verification.rendererVersion,inputSnapshot:c.vfrInputSnapshot||{sourceRef:'ACCEPTED_REFERENCE_ONLY',subject:c.subject},calculationSnapshot:c.evidence,generatedSections:c.visualReportIr.sections,publicationIR:{...c.visualReportIr,digest:c.visualReportIr.publicationIrDigest},htmlSnapshotOrRenderState:{objectKey:`released-method/${reportId}/${verification.outputDigest}.html`,outputDigest:verification.outputDigest},pdfPolicy:'PERSISTED_PRIVATE_PDF_REQUIRED',reviewOnly:true,releaseAdmission:false,scope,...(candidate.qaPublicationRef?{qaPublicationRef:candidate.qaPublicationRef}:{}),...(finalPublicationReceipt?{finalPublicationReceipt}:{})});
 const store=await createCustomerArtifactStore(context.env,binding),state=await createReportGenerationStore(context.env,binding,{scope:'delivery'});
 const sourceVersion=finalPublicationReceipt?.version||ZWR_PDF_VERSION,priorRelease=await state.withLock('zwr-pdf-release',()=>state.get('zwr-pdf-release'));
 const legacy=await store.hasPdfDerivative({artifact,version:sourceVersion,outputDigest:d.outputDigest}),version=priorRelease?.version||(legacy?sourceVersion:REPORT_PDF_RENDITION_VERSIONS.ZWR);
 if(priorRelease&&(priorRelease.artifactDigest!==artifact.artifactDigest||![sourceVersion,REPORT_PDF_RENDITION_VERSIONS.ZWR].includes(version)))fail('ZWR_PDF_IMMUTABLE_RECEIPT_MISMATCH');
 const sourceReceipt=finalPublicationReceipt||{schemaVersion:'ZWR-VERIFIED-PDF-SOURCE-R1',version:sourceVersion,methodCode:'ZWR',ownerAccountId:binding.ownerAccountId,subjectId:candidate.personId,orderId:binding.orderId,purchaseId:binding.purchaseId,productId:binding.productId,entitlementId:right.entitlement_id,nativeSnapshotId:candidate.snapshot.semanticSnapshotId,inputFingerprint:candidate.snapshot.inputFingerprint,outputSHA256:d.outputDigest,bytes:d.bytes,pageCount:d.pages,publicationIRDigest:d.publicationDigest,sourceHtmlDigest:d.sourceHtmlDigest};
 const result=await store.pdfDerivative({artifact,version,allowCreate:true,authorize:()=>bindingFor(context,candidate,reportId,'ISSUE_CURRENT_SOURCE'),prepareIssuance:()=>prepareZiweiPdfIssuanceR1(context,{binding,candidate,artifact,verification,sourceReceipt,version}),render:async()=>pdfBytes});const saved=await store.save(artifact);
 if(version===sourceVersion){if(result.outputDigest!==d.outputDigest)fail('ZWR_PDF_IMMUTABLE_BYTES_MISMATCH');}
 else if(!result.renditionReceipt||result.renditionReceipt.sourceSHA256!==d.outputDigest||result.renditionReceipt.sourceReceiptDigest!==await sha256Stable(sourceReceipt))fail('ZWR_PDF_RENDITION_SOURCE_MISMATCH');
 const receipt={version,artifactDigest:artifact.artifactDigest,outputDigest:result.outputDigest,bytes:result.bytes.length,snapshotId:candidate.snapshot.semanticSnapshotId,publicationDigest:artifact.publicationIR.digest,sourceHtmlDigest:verification.outputDigest,scope,...(result.renditionReceipt?{sourceVersion,renditionReceiptDigest:await sha256Stable(result.renditionReceipt)}:{}),...(finalPublicationReceipt?{finalPublicationReceiptDigest:await sha256Stable(finalPublicationReceipt)}:{})};
 await state.withLock('zwr-pdf-release',async()=>{const prior=await state.get('zwr-pdf-release');if(prior&&JSON.stringify(prior)!==JSON.stringify(receipt))fail('ZWR_PDF_IMMUTABLE_RECEIPT_MISMATCH');await state.putIfAbsent('zwr-pdf-release',receipt);});return {receipt,cacheHit:saved.cacheHit&&result.cacheHit};
}
export async function accountZiweiPdfLink(context,material){
 if(!material.candidate.finalPublicationReceiptDigest&&!JSON.parse(material.row.verifier_receipt).pdfDerivative)return {};
 const {candidate,row}=material,binding=await bindingFor(context,candidate,row.report_id),store=await createCustomerArtifactStore(context.env,binding),state=await createReportGenerationStore(context.env,binding,{scope:'delivery'});
 let artifact;try{artifact=(await store.open()).artifact;}catch(e){if(e.message==='CUSTOMER_ARTIFACT_NOT_GENERATED')return {};throw e;}
 const receipt=await state.withLock('zwr-pdf-release',()=>state.get('zwr-pdf-release'));
 if(!receipt||receipt.artifactDigest!==artifact.artifactDigest||receipt.snapshotId!==candidate.snapshot.semanticSnapshotId||receipt.sourceHtmlDigest!==row.output_digest)return {};
 if(artifact.finalPublicationReceipt&&(receipt.finalPublicationReceiptDigest!==await sha256Stable(artifact.finalPublicationReceipt)||candidate.finalPublicationReceiptDigest!==receipt.finalPublicationReceiptDigest))return {};
 if(!await store.hasPdfDerivative({artifact,version:receipt.version,outputDigest:receipt.outputDigest}))return {};
 return {pdfDownloadUrl:'/api/account-method-reports?reportId='+encodeURIComponent(row.report_id)+'&format=pdf',pdfPublicationVersion:receipt.version,pdfDigest:receipt.outputDigest};
}
export async function downloadAccountZiweiPdf(context,reportId){
 const material=await openAccountZiweiMaterial(context,reportId),{candidate}=material,binding=await bindingFor(context,candidate,reportId),store=await createCustomerArtifactStore(context.env,binding),state=await createReportGenerationStore(context.env,binding,{scope:'delivery'}),{artifact}=await store.open(),receipt=await state.withLock('zwr-pdf-release',()=>state.get('zwr-pdf-release'));
 const right=await requireZiweiEntitlement(context,candidate.locale,{purchaseId:candidate.purchaseId});
 if(artifact.entitlementId!==right.entitlement_id||artifact.customerId!==binding.ownerAccountId)fail('REPORT_UNAVAILABLE');
 if(!receipt||receipt.artifactDigest!==artifact.artifactDigest||receipt.snapshotId!==candidate.snapshot.semanticSnapshotId||receipt.sourceHtmlDigest!==material.row.output_digest||receipt.publicationDigest!==candidate.snapshot.semanticContent.visualReportIr.publicationIrDigest||artifact.personId!==candidate.personId||artifact.methodCode!=='ZWR'||artifact.productCode!==binding.productId)fail('ZWR_PDF_IMMUTABLE_RECEIPT_MISMATCH');
 if(artifact.finalPublicationReceipt){
  const final=artifact.finalPublicationReceipt;
  if(receipt.renditionReceiptDigest){if(receipt.finalPublicationReceiptDigest!==await sha256Stable(final)||candidate.finalPublicationReceiptDigest!==receipt.finalPublicationReceiptDigest||receipt.sourceVersion!==final.version)fail('ZWR_FINAL_ARTIFACT_RECEIPT_MISMATCH');}
  else {if(receipt.finalPublicationReceiptDigest!==await sha256Stable(final)||candidate.finalPublicationReceiptDigest!==receipt.finalPublicationReceiptDigest||receipt.version!==final.version||receipt.outputDigest!==final.outputSHA256||receipt.bytes!==final.bytes)fail('ZWR_FINAL_ARTIFACT_RECEIPT_MISMATCH');}
  const verification=JSON.parse(material.row.verifier_receipt);
  await assertZiweiFinalArtifact({candidate,verification,receipt:final,binding,entitlementId:right.entitlement_id});
 }else if(candidate.finalPublicationReceiptDigest)fail('ZWR_FINAL_ARTIFACT_RECEIPT_REQUIRED');
 // No renderer callback: every download, including cold reopen, reads issued bytes.
 const result=await store.pdfDerivative({artifact,version:receipt.version,authorize:()=>bindingFor(context,candidate,reportId)});
 if(receipt.outputDigest!==result.outputDigest||receipt.bytes!==result.bytes.length)fail('ZWR_PDF_IMMUTABLE_RECEIPT_MISMATCH');
 if(receipt.renditionReceiptDigest&&(receipt.renditionReceiptDigest!==await sha256Stable(result.renditionReceipt)||result.renditionReceipt?.sourceVersion!==receipt.sourceVersion||artifact.finalPublicationReceipt&&result.renditionReceipt.sourceReceiptDigest!==await sha256Stable(artifact.finalPublicationReceipt)))fail('ZWR_PDF_RENDITION_RECEIPT_MISMATCH');
 return new Response(result.bytes,{headers:{'Content-Type':'application/pdf','Content-Length':String(result.bytes.length),'Content-Disposition':`attachment; filename="PHI-OS-Zi-Wei-${reportId.replace(/[^A-Za-z0-9_-]/g,'')}.pdf"`,'Cache-Control':'private, no-store','X-PHIOS-Output-Digest':result.outputDigest,'X-PHIOS-Release-Scope':receipt.scope,'X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer','X-Robots-Tag':'noindex, nofollow'}});
}
