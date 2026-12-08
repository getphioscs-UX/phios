import {digest,deepFreeze} from '../personal-reading/deep-manuscript/bazi-deep-manuscript-contract.js';
const fail=code=>{throw Object.assign(Error(code),{code,status:409});};
export const CUSTOMER_ARTIFACT_VERSION='CUSTOMER_REPORT_ARTIFACT_V1';
export const SYMBOLIC_READING_ARTIFACT_VERSION='CUSTOMER_SYMBOLIC_READING_ARTIFACT_V1';
// A typed reading subject never creates a Canonical Person, purchase or release permission.
function assertSymbolicReadingSubject(value){
 const s=value.subject,input=value.inputSnapshot,snapshot=input?.readingSnapshot,reference=input?.paidContextReference;
 const products={TAROT:'COM-READING-TAROT-FULL',I_CHING:'COM-READING-ICHING-FULL'};
 if(Object.keys(s||{}).sort().join(',')!=='kind,orderSnapshotDigest,readingArtifactId,readingId'||Object.hasOwn(value,'personId')||!products[value.methodCode]||value.productCode!==products[value.methodCode]||s?.kind!=='SYMBOLIC_READING'||
    typeof s.readingId!=='string'||!/^[-A-Za-z0-9_]{1,128}$/.test(s.readingId)||typeof s.readingArtifactId!=='string'||!s.readingArtifactId||
    !/^[a-f0-9]{64}$/.test(s.orderSnapshotDigest||'')||!reference||typeof reference.recordId!=='string'||!reference.recordId||!Number.isSafeInteger(reference.version)||reference.version<1||!/^[a-f0-9]{64}$/.test(reference.digest||'')||
    snapshot?.version!=='C5_SYMBOLIC_ORDER_SNAPSHOT_V1'||snapshot.ownerAccountId!==value.customerId||snapshot.productId!==value.productCode||snapshot.readingId!==s.readingId||snapshot.artifactId!==s.readingArtifactId||snapshot.bindingDigest!==s.orderSnapshotDigest||
    value.calculationSnapshot?.methodCode!==value.methodCode||value.calculationSnapshot.readingId!==s.readingId||value.calculationSnapshot.evidenceDigest!==snapshot.evidenceDigest||!/^[a-f0-9]{64}$/.test(snapshot.evidenceDigest||''))fail('CUSTOMER_ARTIFACT_READING_SUBJECT_BINDING_REQUIRED');
 const presentation=snapshot.reportPresentation;
 if(presentation?.reportLanguageMode!=='SINGLE'||!['en','zh-Hans'].includes(presentation.reportLocale)||value.locale!==presentation.reportLocale)fail('CUSTOMER_ARTIFACT_READING_LANGUAGE_BINDING_REQUIRED');
}

export async function createCustomerReportArtifact(value){
 const symbolic=value?.subject?.kind==='SYMBOLIC_READING';
 for(const k of ['reportArtifactId','customerId',...(symbolic?[]:['personId']),'methodCode','productCode','entitlementId','inputDigest','authorityPackVersion','reportContentVersion','rendererVersion'])if(typeof value[k]!=='string'||!value[k])fail('CUSTOMER_ARTIFACT_IDENTITY_REQUIRED');
 if(!value.inputSnapshot||!value.calculationSnapshot||!value.publicationIR||!Array.isArray(value.generatedSections)||!value.generatedSections.length||!value.htmlSnapshotOrRenderState?.objectKey)fail('CUSTOMER_ARTIFACT_CONTENT_REQUIRED');
 if(symbolic){assertSymbolicReadingSubject(value);const {bindingDigest,...snapshot}=value.inputSnapshot.readingSnapshot;if(bindingDigest!==await digest(snapshot)||value.inputDigest!==await digest(value.inputSnapshot))fail('CUSTOMER_ARTIFACT_READING_INPUT_DIGEST_REQUIRED');}
 const generatedCopy=structuredClone(value.generatedSections),contentDigest=await digest(generatedCopy);
 const {artifactDigest:priorDigest,...input}=structuredClone(value);
 const body={...input,schemaVersion:symbolic?SYMBOLIC_READING_ARTIFACT_VERSION:CUSTOMER_ARTIFACT_VERSION,generatedCopy,contentDigest,status:'FROZEN_CUSTOMER_COPY',pdfPolicy:symbolic?'ONLINE_ONLY':value.pdfPolicy==='PERSISTED_PRIVATE_PDF_REQUIRED'?'PERSISTED_PRIVATE_PDF_REQUIRED':'ON_DEMAND_DERIVATIVE',sharedAssetsEmbedded:false};
 if(JSON.stringify(body).includes('data:image/'))fail('CUSTOMER_ARTIFACT_EMBEDDED_ASSET_FORBIDDEN');
 body.sourceDigest=await digest({input:value.inputSnapshot,calculation:value.calculationSnapshot,authority:value.authorityPackVersion});
 return deepFreeze({...body,artifactDigest:await digest(body)});
}
export async function verifyCustomerReportArtifact(artifact,{customerId,reportArtifactId}={}){
 const {artifactDigest,...body}=artifact||{};
 const symbolic=body.schemaVersion===SYMBOLIC_READING_ARTIFACT_VERSION;
 if((!symbolic&&body.schemaVersion!==CUSTOMER_ARTIFACT_VERSION)||body.status!=='FROZEN_CUSTOMER_COPY'||body.customerId!==customerId||body.reportArtifactId!==reportArtifactId||await digest(body)!==artifactDigest||await digest(body.generatedCopy)!==body.contentDigest)fail('CUSTOMER_ARTIFACT_INTEGRITY_OR_OWNER_MISMATCH');
 if(symbolic){assertSymbolicReadingSubject(body);const {bindingDigest,...snapshot}=body.inputSnapshot.readingSnapshot;if(body.pdfPolicy!=='ONLINE_ONLY'||bindingDigest!==await digest(snapshot)||body.inputDigest!==await digest(body.inputSnapshot)||await digest(body.generatedSections)!==body.contentDigest)fail('CUSTOMER_ARTIFACT_READING_INPUT_DIGEST_REQUIRED');}
 return artifact;
}
export function reportNavigationProjection(artifact){
 return {schemaVersion:'REPORT_NAVIGATION_PROJECTION_V1',sourceArtifactId:artifact.reportArtifactId,projectionVersion:'1',contentDigest:artifact.contentDigest,interpretiveContext:artifact.generatedSections.map(s=>({sectionId:s.sectionId,sourceRef:`${artifact.reportArtifactId}#${s.sectionId}`,sourceClass:'REPORT_INTERPRETATION'})),possibleQuestions:[],valueCandidates:[],frictionCandidates:[],capacityQuestions:[],timingContext:artifact.calculationSnapshot?.timing||null,unknowns:['DECISION_OBJECT_NOT_CONFIRMED','CURRENT_REALITY_NOT_SUPPLIED'],authorityBoundary:'INTERPRETIVE_CONTEXT_ONLY',decisionObject:null,decisionAuthority:false,materialFact:false};
}
export function reportFollowupContext(artifact,question){
 if(typeof question!=='string'||!question.trim()||question.length>2000)fail('FOLLOWUP_QUESTION_INVALID');
 return {schemaVersion:'REPORT_FOLLOWUP_CONTEXT_V1',reportArtifactId:artifact.reportArtifactId,contentDigest:artifact.contentDigest,question,facts:{sourceClass:'REPORT_FACT',inputSnapshot:artifact.inputSnapshot,calculationSnapshot:artifact.calculationSnapshot},interpretations:{sourceClass:'REPORT_INTERPRETATION',sections:artifact.generatedCopy},currentReality:{sourceClass:'CURRENT_REALITY',state:'UNKNOWN'},userReported:{sourceClass:'USER_REPORTED',question},unknown:{sourceClass:'UNKNOWN',decisionObject:null},regenerateReport:false};
}
