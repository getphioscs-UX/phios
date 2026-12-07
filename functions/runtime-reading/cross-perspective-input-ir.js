import {assertCrossNativeOwnerReviewSources} from './cross-native-owner-review-source-r1.js';
import {CROSS_INPUT_SUCCESSOR_ADMISSION} from './cross-input-successor-admission.js';
export const CROSS_PERSPECTIVE_INPUT_IR_SCHEMA='PHI-OS-CROSS-PERSPECTIVE-INPUT-IR-v1.0.0';
const ENVELOPE_SCHEMA='PHI-OS-ACCEPTED-METHOD-READING-ENVELOPE-v1.0.0';
const CLAIM_COLLECTION_SCHEMA='PHI-OS-CUSTOMER-READING-CLAIM-IR-COLLECTION-v1.0.0';
const CLAIM_SCHEMA='PHI-OS-CUSTOMER-READING-CLAIM-IR-v1.0.0';
const XPF_SCHEMA='PHI-OS-CONFIRMED-EXTERNAL-PROFILE-v1.0.0';
const HDR_SCHEMA='PHI-OS-INTERNAL-OPERATING-READING-IR-v1.0.0';
const METHODS=new Set(['AST','BZR','ZWR','NUM','ECR']);
const ALLOWED_INPUT_KEYS=new Set(['acceptedMethodReadingEnvelopes','claimCollections','confirmedXpf','hdrInternalReading']);
const FORBIDDEN_SCHEMA_PREFIXES=[
 'PHI-OS-SINGLE-METHOD-READING-PRODUCTION-',
 'PHI-OS-CUSTOMER-READING-NARRATIVE-IR-',
 'PHI-OS-CUSTOMER-READING-IA-',
 'PHI-OS-SMR-R2-LAYOUT-',
 'PHI-OS-SMR-LAYOUT-'
];
const FORBIDDEN_KEYS=new Set(['singleMethodReading','narrativeIR','readingIA','layout','renderedHtml','smrProse','executiveReading','whyThisReading']);
const freeze=value=>{if(value&&typeof value==='object'&&!Object.isFrozen(value)){Object.freeze(value);for(const child of Object.values(value))freeze(child)}return value};
const uniq=values=>[...new Set((Array.isArray(values)?values:[]).filter(Boolean))];
function fail(code,details={}){throw Object.assign(new Error(code),{code,...details})}
function stable(value){if(value===null||typeof value!=='object')return JSON.stringify(value);if(Array.isArray(value))return `[${value.map(stable).join(',')}]`;return `{${Object.keys(value).sort().map(key=>`${JSON.stringify(key)}:${stable(value[key])}`).join(',')}}`}
async function sha256(value){const bytes=new TextEncoder().encode(typeof value==='string'?value:stable(value));const hash=await globalThis.crypto.subtle.digest('SHA-256',bytes);return [...new Uint8Array(hash)].map(b=>b.toString(16).padStart(2,'0')).join('')}

export function assertNoSmrProseBackfeed(value,path='$'){
 if(!value||typeof value!=='object')return true;
 if(typeof value.schemaVersion==='string'&&FORBIDDEN_SCHEMA_PREFIXES.some(prefix=>value.schemaVersion.startsWith(prefix)))fail('CROSS_SMR_PROSE_SCHEMA_FORBIDDEN',{path,schemaVersion:value.schemaVersion});
 for(const [key,child] of Object.entries(value)){
  if(FORBIDDEN_KEYS.has(key))fail('CROSS_SMR_PROSE_FIELD_FORBIDDEN',{path:`${path}.${key}`});
  assertNoSmrProseBackfeed(child,`${path}.${key}`);
 }
 return true;
}

function admittedUnitText(unit){return unit?.summary||unit?.plainLanguageExplanation||unit?.body||null}
// Opt-in source detail for the server-side publication consumer only. These
// fields never create a claim, dimension, relation, admission or fallback body.
function cloneAdmittedSourceJson(value,field,depth=0){
 if(depth>16)fail('CROSS_ADMITTED_SOURCE_DETAIL_TOO_DEEP',{field});
 if(value===null||typeof value==='string'||typeof value==='boolean')return value;
 if(typeof value==='number'&&Number.isFinite(value))return value;
 if(Array.isArray(value))return value.map((v,i)=>cloneAdmittedSourceJson(v,field+'['+i+']',depth+1));
 if(value&&typeof value==='object'&&[Object.prototype,null].includes(Object.getPrototypeOf(value)))return Object.fromEntries(Object.entries(value).map(([k,v])=>[k,cloneAdmittedSourceJson(v,field+'.'+k,depth+1)]));
 fail('CROSS_ADMITTED_SOURCE_DETAIL_TYPE_INVALID',{field});
}
function admittedSourceStrings(value,field){
 if(!Array.isArray(value)||value.some(v=>typeof v!=='string'))fail('CROSS_ADMITTED_SOURCE_DETAIL_TYPE_INVALID',{field});
 return [...value];
}
function admittedUnitDetail(unit,envelope){
 if(typeof unit.interpretationUnitId!=='string'||!unit.interpretationUnitId||typeof unit.title!=='string'||!unit.title)fail('CROSS_ADMITTED_UNIT_IDENTITY_REQUIRED');
 if(typeof unit.body!=='string'||!unit.body.trim())fail('CROSS_ADMITTED_UNIT_BODY_REQUIRED',{unitId:unit.interpretationUnitId});
 const detail={unitId:unit.interpretationUnitId};
 for(const field of ['title','summary','body','plainLanguageExplanation','confidenceBoundary'])if(Object.hasOwn(unit,field)){
  if(unit[field]!==null&&typeof unit[field]!=='string')fail('CROSS_ADMITTED_SOURCE_DETAIL_TYPE_INVALID',{field,unitId:unit.interpretationUnitId});
  detail[field]=unit[field];
 }
 for(const field of ['projectionRefs','meaningRefs','boundaryRefs'])detail[field]=admittedSourceStrings(unit[field],field);
 detail.ruleRefs=admittedSourceStrings(unit.derivationRefs,'derivationRefs');
 for(const field of ['observableSignals','alternativeInterpretations','realityComparisonQuestions'])if(Object.hasOwn(unit,field))detail[field]=admittedSourceStrings(unit[field],field);
 if(envelope.methodId==='AST'&&Object.hasOwn(unit,'interpretationDetail')){
  if(unit.interpretationDetail?.schemaVersion!=='PHI-OS-AST-INTERPRETATION-DETAIL-v1.0.0')fail('CROSS_ADMITTED_AST_DETAIL_SCHEMA_REQUIRED');
  detail.interpretationDetail=cloneAdmittedSourceJson(unit.interpretationDetail,'interpretationDetail');
 }
 return detail;
}
function admittedClaimSourceConditions(claim){
 if(!Object.hasOwn(claim,'conditions'))return {};
 if(!Array.isArray(claim.conditions))fail('CROSS_ADMITTED_SOURCE_DETAIL_TYPE_INVALID',{field:'conditions'});
 return {admittedSourceConditions:{scope:'ADMITTED_CLAIM_SOURCE_DETAIL_ONLY',values:cloneAdmittedSourceJson(claim.conditions,'conditions')}};
}
function normalizeClaim(claim,envelope,preserveAdmittedUnitDetails=false){
 if(claim?.schemaVersion!==CLAIM_SCHEMA)fail('CROSS_CUSTOMER_PUBLISHABLE_CLAIM_SCHEMA_REQUIRED');
 if(claim.methodId!==envelope.methodId)fail('CROSS_CLAIM_METHOD_MISMATCH',{claimId:claim.claimId});
 const unitRefs=uniq(claim.interpretationUnitRefs);
 if(!unitRefs.length||unitRefs.some(ref=>!envelope.interpretationUnitRefs.includes(ref)))fail('CROSS_CLAIM_ENVELOPE_LINEAGE_REQUIRED',{claimId:claim.claimId});
 const units=unitRefs.map(ref=>envelope.acceptedUnits.find(unit=>unit.interpretationUnitId===ref)).filter(Boolean);
 if(units.length!==unitRefs.length)fail('CROSS_CLAIM_ACCEPTED_UNIT_REQUIRED',{claimId:claim.claimId});
 if(!units.some(unit=>unit.title===claim.headline&&admittedUnitText(unit)===claim.structuralMeaning))fail('CROSS_CLAIM_TEXT_MUST_MATCH_ACCEPTED_UNIT',{claimId:claim.claimId});
 if(['HD','PROFILE'].includes(claim.methodId)){
  const unit=units[0],expectedType=unit.relationType==='OPEN'?'OPEN':'CONDITION';
  if(units.length!==1||claim.claimType!==expectedType||claim.confidenceClass!==unit.evidenceClass?.confidence||stable(claim.conditions)!==stable([{kind:'METHOD_EVIDENCE_SCOPE',...unit.evidenceClass}]))fail('CROSS_SUCCESSOR_EVIDENCE_WEIGHT_MISMATCH');
 }
 const evidenceRefs=uniq(claim.evidenceRefs);if(!evidenceRefs.length)fail('CROSS_CLAIM_EVIDENCE_REQUIRED',{claimId:claim.claimId});
 return freeze({
  claimId:claim.claimId,methodId:claim.methodId,publicationState:'CUSTOMER_PUBLISHABLE',semanticDimension:claim.semanticDimension,claimType:claim.claimType,
  headline:claim.headline,structuralMeaning:claim.structuralMeaning,evidenceRefs,counterEvidenceRefs:uniq(claim.counterEvidenceRefs),
  conditionKinds:uniq((Array.isArray(claim.conditions)?claim.conditions:[]).map(item=>typeof item==='string'?item:item?.kind)),
  boundaryRefs:uniq(claim.boundaries),interpretationUnitRefs:unitRefs,
  ...(preserveAdmittedUnitDetails?{admittedUnitDetails:units.map(unit=>admittedUnitDetail(unit,envelope)),...admittedClaimSourceConditions(claim)}:{}),
  ...(['HD','PROFILE'].includes(claim.methodId)?{confidenceClass:claim.confidenceClass,evidenceConditions:claim.conditions,lineage:claim.lineage}: {})
 });
}
function normalizeMethodInput(envelope,claimCollection,successorReview,preserveAdmittedUnitDetails=false){
 if(envelope?.schemaVersion!==ENVELOPE_SCHEMA)fail('CROSS_ACCEPTED_METHOD_READING_ENVELOPE_REQUIRED');
 if(!METHODS.has(envelope.methodId)){
  if(!successorReview||!CROSS_INPUT_SUCCESSOR_ADMISSION.candidateMethodIds.includes(envelope.methodId))fail('CROSS_PUBLIC_METHOD_NOT_ALLOWED',{methodId:envelope?.methodId});
  if(envelope.productionAdmission?.customerPublishable!==true||envelope.successorAdapterId!==`CROSS-${envelope.methodId}-ACCEPTED-ENVELOPE-v1`||envelope.boundary?.renderedProseConsumed!==false||envelope.boundary?.rawSymbolInference!==false)fail('CROSS_SUCCESSOR_ADAPTER_OR_ADMISSION_REQUIRED');
  for(const claim of claimCollection?.claims||[])if(!claim.lineage?.projectionRefs?.length||!claim.lineage?.meaningRefs?.length||!claim.lineage?.ruleRefs?.length||claim.lineage.semanticDigest!==envelope.semanticDigest)fail('CROSS_SUCCESSOR_COMPLETE_CLAIM_LINEAGE_REQUIRED');
 }
 if(envelope.boundary?.acceptedAuthorityOnly!==true||envelope.boundary?.newMeaningCreated!==false)fail('CROSS_ACCEPTED_METHOD_BOUNDARY_REQUIRED',{methodId:envelope.methodId});
 if(!envelope.productionAdmissionRef||!envelope.readingAuthorityRef||!envelope.semanticDigest)fail('CROSS_METHOD_PRODUCTION_LINEAGE_REQUIRED',{methodId:envelope.methodId});
 if(claimCollection?.schemaVersion!==CLAIM_COLLECTION_SCHEMA||claimCollection.methodId!==envelope.methodId)fail('CROSS_CLAIM_COLLECTION_REQUIRED',{methodId:envelope.methodId});
 if(claimCollection.readingAuthorityRef!==envelope.readingAuthorityRef||claimCollection.semanticDigest!==envelope.semanticDigest)fail('CROSS_CLAIM_COLLECTION_LINEAGE_MISMATCH',{methodId:envelope.methodId});
 const claims=(Array.isArray(claimCollection.claims)?claimCollection.claims:[]).map(claim=>normalizeClaim(claim,envelope,preserveAdmittedUnitDetails));
 if(!claims.length)fail('CROSS_CUSTOMER_PUBLISHABLE_CLAIMS_REQUIRED',{methodId:envelope.methodId});
 return freeze({methodId:envelope.methodId,publicationState:'CUSTOMER_PUBLISHABLE',readingAuthorityRef:envelope.readingAuthorityRef,productionAdmissionRef:envelope.productionAdmissionRef,semanticDigest:envelope.semanticDigest,claimRefs:claims.map(c=>c.claimId),claims});
}
function normalizeXpf(profile){
 if(profile==null)return null;
 if(profile.schemaVersion!==XPF_SCHEMA||profile.methodId!=='XPF'||profile.authorityClass!=='CUSTOMER_SUPPLIED_EXTERNAL_CONTEXT')fail('CROSS_XPF_CONFIRMED_PROFILE_REQUIRED');
 if(profile.provenance?.customerConfirmed!==true||profile.provenance?.phiosCalculated!==false||profile.boundary?.calculatedMethodConsensusEligible!==false)fail('CROSS_XPF_CONFIRMATION_BOUNDARY_REQUIRED');
 if(!profile.profileDigest||!profile.intakeId)fail('CROSS_XPF_LINEAGE_REQUIRED');
 const records=(Array.isArray(profile.records)?profile.records:[]).filter(record=>record?.customerConfirmed===true&&record?.field&&record?.value!=null).map(record=>freeze({ref:`XPF:${profile.intakeId}:${record.field}`,field:record.field,value:record.value,sourceType:record.sourceType||'CUSTOMER_CONFIRMED'}));
 if(!records.length)fail('CROSS_XPF_CONFIRMED_RECORD_REQUIRED');
 return freeze({methodId:'XPF',authorityClass:'CUSTOMER_SUPPLIED_EXTERNAL_CONTEXT',profileDigest:profile.profileDigest,intakeId:profile.intakeId,contextRecords:records,countsTowardMethodAgreement:false});
}
function normalizeHdr(reading){
 if(reading==null)return null;
 if(reading.schemaVersion!==HDR_SCHEMA||reading.visibility!=='INTERNAL_ONLY'||!reading.readingDigest)fail('CROSS_HDR_INTERNAL_READING_REQUIRED');
 if(reading.boundaries?.publicResultCreated!==false||reading.boundaries?.methodVotingCreated!==false)fail('CROSS_HDR_INTERNAL_BOUNDARY_REQUIRED');
 return freeze({schemaVersion:HDR_SCHEMA,visibility:'INTERNAL_ONLY',readingDigest:reading.readingDigest,contextRef:`HDR:${reading.readingDigest}`,countsTowardMethodAgreement:false,publicLeakAllowed:false});
}

export async function buildCrossPerspectiveInputIR(input={}, {successorReview=false,preserveAdmittedUnitDetails=false}={}){
 if(typeof preserveAdmittedUnitDetails!=='boolean')fail('CROSS_ADMITTED_UNIT_DETAIL_OPTION_INVALID');
 if(!input||typeof input!=='object'||Array.isArray(input))fail('CROSS_INPUT_OBJECT_REQUIRED');
 for(const key of Object.keys(input))if(!ALLOWED_INPUT_KEYS.has(key))fail('CROSS_INPUT_FIELD_NOT_ALLOWED',{key});
 assertNoSmrProseBackfeed(input);
 const envelopes=Array.isArray(input.acceptedMethodReadingEnvelopes)?input.acceptedMethodReadingEnvelopes:[];
 const claimCollections=Array.isArray(input.claimCollections)?input.claimCollections:[];
 if(envelopes.length<2||envelopes.length>(successorReview?7:5)||claimCollections.length!==envelopes.length)fail(successorReview?'CROSS_REQUIRES_TWO_TO_SEVEN_REVIEW_METHODS':'CROSS_REQUIRES_TWO_TO_FIVE_ACCEPTED_METHODS');
 const claimByMethod=new Map(claimCollections.map(collection=>[collection?.methodId,collection]));
 const methodInputs=envelopes.map(envelope=>normalizeMethodInput(envelope,claimByMethod.get(envelope?.methodId),successorReview,preserveAdmittedUnitDetails));
 const methodIds=methodInputs.map(item=>item.methodId);if(new Set(methodIds).size!==methodIds.length)fail('CROSS_DUPLICATE_PUBLIC_METHOD');
 methodInputs.sort((a,b)=>a.methodId.localeCompare(b.methodId));
 const xpfContext=normalizeXpf(input.confirmedXpf??null),hdrInternalContext=normalizeHdr(input.hdrInternalReading??null);
 const sourceDigests=uniq([...methodInputs.map(item=>item.semanticDigest),xpfContext?.profileDigest,hdrInternalContext?.readingDigest]);
 const seed={schemaVersion:CROSS_PERSPECTIVE_INPUT_IR_SCHEMA,methodInputs,xpfContext,hdrInternalContext,sourceDigests,boundaries:{smrProseConsumed:false,rawProjectionConsumedAsCrossConclusion:false,rawSymbolMappedDirectly:false,allPublicMethodClaimsCustomerPublishable:true,xpfCountsTowardAgreement:false,hdrCountsTowardAgreement:false,hdrPublicLeakAllowed:false,currentRealityInputActivated:false,methodVotingAllowed:false}};
 if(successorReview)seed.successorReview={state:'REVIEW_ONLY',customerPublishable:false,admissionRef:CROSS_INPUT_SUCCESSOR_ADMISSION.authorityRef};
 const inputDigest=await sha256(seed);
 return freeze({...seed,inputDigest});
}
export default Object.freeze({assertNoSmrProseBackfeed,buildCrossPerspectiveInputIR});

// Explicit server-only OwnerReview bridge. No changes to public input keys.
const nativeReviewInputs=new WeakSet();
export function assertCrossNativeOwnerReviewInputIR(value){
 if(!value||!nativeReviewInputs.has(value))fail('CROSS_NATIVE_REVIEW_INPUT_IDENTITY_REQUIRED');
 return value;
}
export async function buildCrossNativeOwnerReviewInputIR(args={}){
 for(const key of Object.keys(args))if(!['pipelineContractBytes','legacyInputBytes','nativeSources','locale','selectedMethodIds'].includes(key))fail('CROSS_NATIVE_REVIEW_SERVER_KEYS');
 const {pipelineContractBytes,legacyInputBytes,nativeSources,locale,selectedMethodIds}=args;
 if(typeof pipelineContractBytes!=='string'||await sha256(pipelineContractBytes)!=='93979bd9bc9d7312dffb22ccebae1295fdd1f77df07cf608b7a312fef843caa3')fail('CROSS_NATIVE_PIPELINE_POLICY_REQUIRED');
 const policy=JSON.parse(pipelineContractBytes),pin=policy.receivedLegacyInputPins.find(p=>p.locale===locale);
 if(!pin||typeof legacyInputBytes!=='string'||await sha256(legacyInputBytes)!==pin.rawSHA256)fail('CROSS_NATIVE_LEGACY_SOURCE_PIN_REQUIRED');
 const wrapped=JSON.parse(legacyInputBytes),legacy=wrapped.ir;
 if(wrapped.locale!==locale||legacy?.schemaVersion!==CROSS_PERSPECTIVE_INPUT_IR_SCHEMA||legacy.inputDigest!==pin.inputDigest)fail('CROSS_NATIVE_LEGACY_INPUT_MISMATCH');
 const {inputDigest,...legacySeed}=legacy;
 if(await sha256(legacySeed)!==inputDigest)fail('CROSS_NATIVE_LEGACY_DIGEST_REQUIRED');
 assertCrossNativeOwnerReviewSources(nativeSources);
 if(nativeSources.locale!==locale||nativeSources.subjectId!=='CROSS-SEED-01'||nativeSources.parentCanonicalInputDigest!=='b8b1bebc29117071e11925789460bba58ac01c04c7fabf94161460c2f3e2cfaa'||nativeSources.sourceContractSHA256!==policy.sourceUseContractSHA256)fail('CROSS_NATIVE_REVIEW_SUBJECT_LOCALE_REQUIRED');
 const methods=legacy.methodInputs.map(m=>({...m,publicationState:'OWNER_REVIEW_ONLY',sourcePublicationState:m.publicationState,claims:m.claims.map(c=>({...c,publicationState:'OWNER_REVIEW_ONLY',sourcePublicationState:c.publicationState,nativeOwnerReviewSource:false}))}));
 for(const methodId of new Set(nativeSources.claims.map(c=>c.methodId))){
  if(methods.some(m=>m.methodId===methodId))fail('CROSS_NATIVE_REVIEW_DUPLICATE_METHOD');
  const claims=nativeSources.claims.filter(c=>c.methodId===methodId).map(c=>({...c,nativeOwnerReviewSource:true,counterEvidenceRefs:[],conditionKinds:uniq((Array.isArray(c.conditions)?c.conditions:[]).map(x=>typeof x==='string'?x:x?.kind))}));
  methods.push({methodId,publicationState:'OWNER_REVIEW_ONLY',claims,claimRefs:claims.map(c=>c.claimId),sourceUseContractSHA256:nativeSources.sourceContractSHA256});
 }
 const ids=selectedMethodIds??methods.map(m=>m.methodId);
 if(!Array.isArray(ids)||ids.length<policy.minimumMethods||ids.length>policy.maximumMethods)fail('CROSS_NATIVE_REVIEW_TWO_TO_SIX_METHODS');
 if(new Set(ids).size!==ids.length)fail('CROSS_NATIVE_REVIEW_DUPLICATE_METHOD');
 if(ids.some(id=>!methods.some(m=>m.methodId===id)))fail('CROSS_NATIVE_REVIEW_UNKNOWN_METHOD');
 const methodInputs=methods.filter(m=>ids.includes(m.methodId)).sort((a,b)=>a.methodId.localeCompare(b.methodId));
 const claimIds=methodInputs.flatMap(m=>m.claims.map(c=>c.claimId));
 if(new Set(claimIds).size!==claimIds.length)fail('CROSS_NATIVE_REVIEW_DUPLICATE_CLAIM');
 const seed={schemaVersion:CROSS_PERSPECTIVE_INPUT_IR_SCHEMA,locale,methodInputs,xpfContext:null,hdrInternalContext:null,
  sourceDigests:uniq([legacy.inputDigest,nativeSources.sourceContractSHA256,...nativeSources.sourcePins.map(p=>p.sha256)]),
  ownerReview:{state:'EXPLICIT_NATIVE_OWNER_REVIEW',subjectId:nativeSources.subjectId,parentCanonicalInputDigest:nativeSources.parentCanonicalInputDigest,pipelineContractSHA256:await sha256(pipelineContractBytes),customerPublishable:false,commercialAdmission:false},
  structureReferences:nativeSources.structureReferences,evidenceGrouping:nativeSources.evidenceGrouping,
  boundaries:{...legacy.boundaries,allPublicMethodClaimsCustomerPublishable:false,qualifiedOwnerReviewSourcesOnly:true,customerCutoverActivated:false}};
 const output=freeze({...seed,inputDigest:await sha256(seed)});nativeReviewInputs.add(output);return output;
}
