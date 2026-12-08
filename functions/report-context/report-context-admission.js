import {confirmSymbolicReportIntake} from '../interpretation-runtime/symbolic-formal-report-r1.js';
import {CURRENT_REALITY_DOMAINS,CURRENT_REALITY_SENSITIVE_DOMAINS,CURRENT_REALITY_PURPOSE,REALITY_COMPARISON_STATES,normalizePersonalCurrentRealityInput,canonicalizeCurrentRealityObservations,confirmGuidedReality} from '../current-reality/personal-current-reality-runtime.js';
import {MEMORY_EVIDENCE_CLASSES} from '../runtime/memory/runtime-memory-contract.js';
import {sha256Stable,deepFreeze} from '../interpretation-runtime/mir7-utils.js';
export const REPORT_MODES=Object.freeze(['CANONICAL_READING','CONTEXTUAL_READING']);
export const REPORT_CONTEXT_VERSION='PHI-OS-REPORT-CONTEXT-R1';
export const REPORT_MODE_LABELS=Object.freeze({CANONICAL_READING:{en:'Read the method itself','zh-Hans':'只读取方法本身'},CONTEXTUAL_READING:{en:'Read it with my current situation','zh-Hans':'结合我现在的生活'}});
export const fail=(code,status=422)=>{throw Object.assign(new Error(code),{code,status});};
const text=(x,max=600)=>{if(typeof x!=='string'||!x.trim()||x.length>max)fail('REPORT_CONTEXT_TEXT_INVALID');return x.trim();};
const domains=new Set([...CURRENT_REALITY_DOMAINS,...CURRENT_REALITY_SENSITIVE_DOMAINS]);
// Domain identifiers belong to Current Reality; sections belong to the Zi Wei
// semantic canon. This is a consumption map, not a second domain registry.
export const ZWR_CONTEXT_SECTION_DOMAINS=Object.freeze({S02:['CURRENT_STATE','DECISION','EXECUTION'],S03:['RECOVERY','CURRENT_STATE','INPUT_SENSITIVITY'],S04:['CURRENT_STATE','DECISION','EXECUTION','ENVIRONMENT','LOAD','DRIFT'],S05:['RESOURCES','FINANCIAL','DECISION'],S06:['RELATIONSHIP','RELATIONSHIP_SENSITIVE','DECISION'],S07:['RELATIONSHIP','ENVIRONMENT','RESOURCES','LOAD'],S08:['LOAD','RECOVERY','HEALTH','BODY_CARRIER','INPUT_SENSITIVITY','TRAUMA'],S09:['DRIFT','DECISION','CURRENT_STATE'],S10:['CURRENT_STATE','DECISION','DRIFT'],S11:['OPEN_LOOPS','DECISION','EXECUTION']});
export function reportMode(value,{newUi=false}={}){if(value==null&&!newUi)return 'CANONICAL_READING';if(!REPORT_MODES.includes(value))fail('REPORT_MODE_REQUIRED');return value;}
export function createReportContextIntent({ownerAccountId,personId,reportProductId,methodId,reportMode:mode,primaryQuestion,requestedDomains,sourceChannel='REPORT_GENERATION_UI',createdAt=new Date().toISOString(),contextIntentId=crypto.randomUUID()}={}){
 if(!['REPORT_GENERATION_UI','ASK_PHIOS_EXPLICIT_HANDOFF'].includes(sourceChannel))fail('REPORT_CONTEXT_SOURCE_INVALID');
 if(!['ZWR','BZR','AST','NUM','HD','ECR','PROFILE','CROSS'].includes(methodId))fail('REPORT_CONTEXT_METHOD_INVALID');
 if(!Array.isArray(requestedDomains)||requestedDomains.some(d=>!domains.has(d))||requestedDomains.length>4)fail('REPORT_CONTEXT_DOMAIN_INVALID');
 return deepFreeze({schemaVersion:'PHI-OS-REPORT-CONTEXT-INTENT-v1',contextIntentId,ownerAccountId:text(ownerAccountId,120),personId:text(personId,120),reportProductId:text(reportProductId,120),methodId,reportMode:reportMode(mode,{newUi:true}),primaryQuestion:text(primaryQuestion),requestedDomains:[...new Set(requestedDomains)],sourceChannel,createdAt,evidence:false});
}
export function evaluateRealityAdmission({intent,observations=[],explicitCustomerOptIn=false,customerConfirmed=false,sensitiveConsent=false,sectionId,corroboration=[]}={}){
 const selected=reportMode(intent?.reportMode),allowed=intent?.methodId==='ZWR'?ZWR_CONTEXT_SECTION_DOMAINS[sectionId]||[]:intent?.requestedDomains||[];
 const candidates=observations.map(o=>{
  const reasons=[];const relevant=intent.requestedDomains.includes(o.domain)&&allowed.includes(o.domain);
  // Specificity is deliberately conservative and deterministic. A short/vague
  // item triggers another question; it never receives semantic fabrication.
  const specific=String(o.statement||'').trim().length>=16&&/个月|周|昨天|最近|目前|正在|工作|职责|伴侣|收入|计划|week|month|currently|work|partner|decision|since|when|during|yesterday|started|changed|project/i.test(o.statement)&&!/^(最近不太好|我不知道|还不确定|something is wrong|not sure|i don.t know)[。.! ]*$/i.test(o.statement);
  if(selected!=='CONTEXTUAL_READING')reasons.push('CANONICAL_NO_BINDING');
  if(!explicitCustomerOptIn)reasons.push('OPT_IN_REQUIRED');
  if(!intent.primaryQuestion)reasons.push('INTERPRETIVE_INTENT_REQUIRED');
  if(!relevant)reasons.push('NOT_REPORT_RELEVANT');if(!specific)reasons.push('INSUFFICIENT_SPECIFICITY');
  if(!customerConfirmed)reasons.push('CUSTOMER_CONFIRMATION_REQUIRED');if(o.sensitive&&!sensitiveConsent)reasons.push('SENSITIVE_CONSENT_REQUIRED');
  const stronger=corroboration.filter(r=>r.ownerAccountId===intent.ownerAccountId&&r.personId===intent.personId&&r.observationId===o.observationId&&r.domain===o.domain&&r.admissionState==='ADMITTED'&&r.sourceAuthorityRef&&r.sourceRef&&MEMORY_EVIDENCE_CLASSES.includes(r.evidenceClass)&&['observed_evidence','verified_record','professional_record'].includes(r.evidenceClass));
  return {...o,candidateId:o.observationId,reportMethodId:intent.methodId,reportProductId:intent.reportProductId,relevanceState:relevant?'RELEVANT':'NOT_RELEVANT',specificityState:specific?'SUFFICIENT':'INSUFFICIENT',confirmationState:customerConfirmed?'ACCURATE':'UNCONFIRMED',admissionState:reasons.length?'R1_CONTEXT_AVAILABLE':stronger.length?'R3_REALITY_CORROBORATED':'R2_REALITY_REFERENCED',admissionReasons:reasons,corroborationRefs:stronger.map(r=>({sourceRef:r.sourceRef,evidenceClass:r.evidenceClass,sourceAuthorityRef:r.sourceAuthorityRef})),sectionId};
 });
 const admitted=candidates.filter(x=>!x.admissionReasons.length);
 return deepFreeze({candidates,admitted,admissionState:selected==='CANONICAL_READING'?'R0_NO_BINDING':admitted.some(x=>x.admissionState==='R3_REALITY_CORROBORATED')?'R3_REALITY_CORROBORATED':admitted.length?'R2_REALITY_REFERENCED':observations.length?'R1_CONTEXT_AVAILABLE':'R0_NO_BINDING'});
}
export async function createReportRealityBrief({intent,mode='QUICK',answers,locale='en',confirmedSummary,confirmation,domain,sectionId,explicitOptIn=false,sensitiveConsent=false,comparisonState='OPEN',corroboration=[],asOf=new Date().toISOString(),realityBriefId=crypto.randomUUID()}={}){
 if(intent?.reportMode!=='CONTEXTUAL_READING')fail('REALITY_BRIEF_NOT_ADMITTED');if(!explicitOptIn)fail('CONTEXTUAL_REALITY_OPT_IN_REQUIRED',403);
 if(!REALITY_COMPARISON_STATES.includes(comparisonState))fail('REPORT_COMPARISON_INVALID');
 confirmGuidedReality({mode,answers,locale,confirmation,confirmedSummary});
 if(answers.intent?.trim()!==intent.primaryQuestion)fail('REALITY_CONTEXT_INTENT_MISMATCH');
 // Intent and desired outcome are not evidence. Only happening is consumed;
 // additional answers remain intake, never silently promoted to observations.
 const sensitive=CURRENT_REALITY_SENSITIVE_DOMAINS.includes(domain),raw={domain,promptId:'ACTIVE_NOW',text:answers.happening||''};
 if(!sensitive&&/诊断|病史|创伤|自杀|负债|收入金额|薪资|账户余额|diagnos|trauma|suicid|account balance|salary|debt amount/i.test(raw.text))fail('REALITY_SENSITIVE_DOMAIN_SELECTION_REQUIRED',403);
 const canonical=canonicalizeCurrentRealityObservations(normalizePersonalCurrentRealityInput({optIn:true,purposeCode:CURRENT_REALITY_PURPOSE,observations:sensitive?[]:[raw],sensitiveObservations:sensitive&&sensitiveConsent?[raw]:[],sensitiveConsent},locale));
 const obs=canonical.observations.map(o=>({...o,observationId:intent.contextIntentId+':'+o.observationId,sourceRef:intent.contextIntentId+':happening',evidenceClass:'reported_experience'}));
 const admission=evaluateRealityAdmission({intent,observations:obs,explicitCustomerOptIn:explicitOptIn,customerConfirmed:confirmation==='ACCURATE',sensitiveConsent,sectionId,corroboration});
 if(!admission.admitted.length)fail(sensitive&&!sensitiveConsent?'REALITY_SENSITIVE_CONSENT_REQUIRED':admission.candidates.some(o=>o.specificityState==='INSUFFICIENT')?'REALITY_CONTEXT_INSUFFICIENTLY_SPECIFIC':admission.candidates.some(o=>o.relevanceState==='NOT_RELEVANT')?'REALITY_CONTEXT_NOT_REPORT_RELEVANT':'REALITY_BRIEF_NOT_ADMITTED');
 const seed={schemaVersion:'PHI-OS-REPORT-REALITY-BRIEF-v1',realityBriefId,ownerAccountId:intent.ownerAccountId,personId:intent.personId,reportProductId:intent.reportProductId,methodId:intent.methodId,reportMode:intent.reportMode,primaryQuestion:intent.primaryQuestion,contextIntentId:intent.contextIntentId,asOf,admissionState:admission.admissionState,observations:admission.admitted.map(o=>({...o,comparisonState})),decisionContext:{activeDecision:domain==='DECISION'?answers.happening:null,desiredUnderstanding:answers.outcome||null},knownBoundary:{unverifiedItems:admission.admitted.map(o=>o.observationId),unknownItems:[],excludedItems:admission.candidates.filter(o=>o.admissionReasons.length).map(o=>({candidateId:o.candidateId,reasons:o.admissionReasons}))},governance:{customerConfirmed:true,confirmationTimestamp:asOf,explicitOptIn:true,purposeCode:CURRENT_REALITY_PURPOSE,automaticPersistence:false,mayProveMethod:false,mayRewriteMethod:false,mayBecomeObjectiveFact:false}};
 return deepFreeze({...seed,realityBriefDigest:await sha256Stable(seed)});
}
export async function assertReportRealityBrief(brief,{ownerAccountId,personId,reportProductId,methodId}={}){
 if(!brief)fail('CONTEXTUAL_REALITY_BRIEF_REQUIRED');
 if(brief.ownerAccountId!==ownerAccountId)fail('REALITY_BRIEF_OWNER_MISMATCH',403);if(brief.personId!==personId)fail('REALITY_BRIEF_PERSON_MISMATCH',403);
 if(brief.reportProductId!==reportProductId||brief.methodId!==methodId||brief.reportMode!=='CONTEXTUAL_READING'||!['R2_REALITY_REFERENCED','R3_REALITY_CORROBORATED'].includes(brief.admissionState)||!brief.governance.customerConfirmed||!brief.governance.explicitOptIn)fail('REALITY_BRIEF_NOT_ADMITTED');
 const {realityBriefDigest,...seed}=brief;if(await sha256Stable(seed)!==realityBriefDigest)fail('REALITY_BRIEF_DIGEST_MISMATCH',409);
 if(brief.governance.automaticPersistence!==false||brief.governance.mayProveMethod!==false||brief.governance.mayRewriteMethod!==false||brief.governance.mayBecomeObjectiveFact!==false||brief.governance.purposeCode!==CURRENT_REALITY_PURPOSE||!brief.observations.length||brief.observations.some(o=>o.source!=='CUSTOMER'||o.confidence!=='SELF_REPORTED'||o.objectiveFact!==false||o.admissionReasons?.length||!o.sourceRef||!ZWR_CONTEXT_SECTION_DOMAINS[o.sectionId]?.includes(o.domain)))fail('REALITY_BRIEF_NOT_ADMITTED');return brief;
}

// Additive symbolic preparation contract. No paid/clinical/factual authority.
export const SYMBOLIC_CONTEXT_PURPOSE='SYMBOLIC_REPORT_PREPARATION_ONLY';
export const SYMBOLIC_CONTEXT_CONTRACT='SYMBOLIC_CONTEXT_OWNER_R1';
export function normalizeSymbolicContextSelection(input){
 if(!input||Object.keys(input).some(k=>!['readingId','methodId','productId','locale'].includes(k)))fail('SYMBOLIC_CONTEXT_SELECTION_INVALID');
 const product=input.methodId==='TAROT'?'COM-READING-TAROT-FULL':input.methodId==='I_CHING'?'COM-READING-ICHING-FULL':null;
 if(!product||input.productId!==product||!['en','zh-Hans'].includes(input.locale)||typeof input.readingId!=='string'||!input.readingId||input.readingId.length>200)fail('SYMBOLIC_CONTEXT_SELECTION_INVALID');
 return {readingId:input.readingId,methodId:input.methodId,productId:product,locale:input.locale};
}
export function normalizeSymbolicConfirmedContext(value){
 const fields=['originalQuestion','confirmedQuestion','situation','people','events','choices','constraints','resources','goals'];
 if(!value||Object.keys(value).some(k=>!fields.includes(k)))fail('SYMBOLIC_CONTEXT_FIELDS_INVALID');
 const result={};for(const field of fields){const v=value[field];if(v===undefined&&field!=='originalQuestion'&&field!=='confirmedQuestion')continue;if(typeof v!=='string'||v.length>4000)fail('SYMBOLIC_CONTEXT_TEXT_INVALID');result[field]=v.normalize('NFC').trim();}
 if(!result.originalQuestion||!result.confirmedQuestion||!['situation','events','choices','constraints'].some(k=>result[k]))fail('SYMBOLIC_CONTEXT_CONFIRMATION_REQUIRED');
 return deepFreeze(result);
}
export async function symbolicContextPins(selection,reading,actor,{revoke=false}={}){
 const s=normalizeSymbolicContextSelection(selection);
 if(!reading||reading.ownerAccountId!==actor.userId||reading.readingId!==s.readingId||reading.methodId!==s.methodId||reading.productId!==s.productId||reading.locale!==s.locale||reading.owned!==true||(!revoke&&reading.active!==true)||!Number.isSafeInteger(reading.readingVersion)||reading.readingVersion<1||typeof reading.sourceDigest!=='string'||!/^[a-f0-9]{64}$/.test(reading.sourceDigest)||typeof reading.authorityRef!=='string'||!reading.authorityRef||!Number.isFinite(Date.parse(reading.retentionNotAfter)))fail('SYMBOLIC_CONTEXT_ORIGINAL_READING_REQUIRED',403);
 const pins={...s,ownerAccountId:actor.userId,readingVersion:reading.readingVersion,sourceDigest:reading.sourceDigest,authorityRef:reading.authorityRef,retentionNotAfter:reading.retentionNotAfter};
 return deepFreeze({...pins,pinsDigest:await sha256Stable(pins)});
}
export function assertSymbolicContextAuthority(authority,{actor,pins,action,policyVersion,retainUntil,now=Date.now(),confirmationRef,contextDigest,expectedVersion}={}){
 const date=x=>typeof x==='string'?Date.parse(x):NaN;
 if(!authority||authority.contractVersion!==SYMBOLIC_CONTEXT_CONTRACT||authority.scope!=='SYMBOLIC_CONTEXT_PREPARATION_STORAGE'||authority.purpose!==SYMBOLIC_CONTEXT_PURPOSE||authority.status!=='ADMITTED'||authority.action!==action||authority.ownerAccountId!==actor.userId||authority.sessionId!==actor.sessionId||authority.pinsDigest!==pins.pinsDigest||typeof authority.authorityRef!=='string'||!authority.authorityRef||authority.policyVersion!==policyVersion||authority.retainUntil!==retainUntil||!Number.isFinite(date(authority.issuedAt))||date(authority.issuedAt)>now||!Number.isFinite(date(authority.expiresAt))||date(authority.expiresAt)<=now||date(authority.expiresAt)-date(authority.issuedAt)>300000)fail('SYMBOLIC_CONTEXT_STORAGE_AUTHORITY_REQUIRED',403);
 if(!Number.isFinite(date(retainUntil))||date(retainUntil)<=now||date(retainUntil)>date(pins.retentionNotAfter)||typeof policyVersion!=='string'||!policyVersion||policyVersion.length>120)fail('SYMBOLIC_CONTEXT_RETENTION_NOT_ADMITTED',403);
 if(action==='SAVE'&&(authority.confirmationRef!==confirmationRef||typeof confirmationRef!=='string'||!confirmationRef||confirmationRef.length>200||authority.contextDigest!==contextDigest||authority.expectedVersion!==expectedVersion||authority.customerConfirmed!==true||authority.explicitRetentionConfirmed!==true))fail('SYMBOLIC_CONTEXT_CONFIRMATION_AUTHORITY_REQUIRED',403);
 return authority;
}

export const PAID_SYMBOLIC_CONTEXT_PURPOSE='SYMBOLIC_PAID_PERSONAL_READING';
export const PAID_SYMBOLIC_CONTEXT_VERSION='C5_PAID_SYMBOLIC_CONTEXT_V1';
export function normalizePaidSymbolicContext(input,originalQuestion,locale){
 const fields=['situation','people','events','choices','constraints','deadline'];
 if(!input||Array.isArray(input)||typeof input!=='object'||Object.keys(input).some(k=>!['originalQuestion','confirmedQuestion','topic','concern','facts'].includes(k)))fail('PAID_SYMBOLIC_CONTEXT_INVALID');
 const text=(value,max)=>{if(typeof value!=='string'||!value.trim()||value.length>max)fail('PAID_SYMBOLIC_CONTEXT_TEXT_INVALID');return value.normalize('NFC').trim();};
 if(typeof originalQuestion!=='string'||!originalQuestion.trim()||input.originalQuestion!==originalQuestion)fail('PAID_SYMBOLIC_CONTEXT_QUESTION_MISMATCH',403);
 if(!input.facts||Array.isArray(input.facts)||typeof input.facts!=='object'||Object.keys(input.facts).some(k=>!fields.includes(k)))fail('PAID_SYMBOLIC_CONTEXT_FACTS_INVALID');
 const facts=Object.fromEntries(Object.entries(input.facts).map(([k,v])=>[k,text(v,2000)]));
 if(!Object.keys(facts).length)fail('PAID_SYMBOLIC_CONTEXT_FACTS_REQUIRED');
 const customer={originalQuestion,confirmedQuestion:text(input.confirmedQuestion,800),topic:text(input.topic,250),concern:text(input.concern,2000),facts};
 try{confirmSymbolicReportIntake({...facts,...customer,locale,confirmed:true,privacyConsent:true});}catch(error){fail(error.code||'PAID_SYMBOLIC_CONTEXT_INVALID');}
 return deepFreeze(customer);
}
