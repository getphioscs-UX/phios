// Exact server-held source adaptation. No customer AcceptedEnvelope is issued.
const CONTRACT_SHA='54cf916062bf9c941d84eca3ff72b94900d96afce7ecdcda4af0da5965ed54f5';
const PARENT='b8b1bebc29117071e11925789460bba58ac01c04c7fabf94161460c2f3e2cfaa';
const HDR_NATIVE='23047f1b76e5d474ce47d428ec5ee0bd7e94907303681a48630faeffa515c25a';
const ECR_CONFIGURATION='1568b9b6f50c5798a55e75d9b7c606f4263931e5f8d087288e81e196be460ae9';
const ECR_CALCULATION='0a72e5e9df3c210f029e7006cc7a5a680405fea01679c3c92ddaf26da38da330';
const verifiedSources=new WeakSet();
export function assertCrossNativeOwnerReviewSources(value){
  need(value&&typeof value==='object'&&verifiedSources.has(value),'NATIVE_VERIFIED_SOURCE_OBJECT_REQUIRED');
  return value;
}
function need(ok,code){if(!ok)throw Object.assign(new Error(code),{code});}
const copy=x=>JSON.parse(JSON.stringify(x));
const freeze=x=>{if(x&&typeof x==='object'){Object.freeze(x);for(const v of Object.values(x))freeze(v);}return x;};
async function sha(text){need(typeof text==='string','NATIVE_RAW_SOURCE_REQUIRED');return [...new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(text)))].map(x=>x.toString(16).padStart(2,'0')).join('');}
function text(x,locale){const s=x?.[locale]??x?.[locale==='zh-Hans'?'zhHans':'en'];need(typeof s==='string'&&s.trim(),'NATIVE_LOCALE_TEXT_REQUIRED');return s;}
function subject(s){need(s?.seedId==='CROSS-SEED-01'&&(s.parentInputDigest??s.parentCanonicalInputDigest)===PARENT,'NATIVE_SUBJECT_MISMATCH');}
export async function buildCrossNativeOwnerReviewSources(input){
  need(input&&Object.keys(input).every(k=>['contractBytes','sourceArtifacts','locale'].includes(k)),'NATIVE_SERVER_INPUT_KEYS');
  const {contractBytes,sourceArtifacts,locale}=input;
  need(['en','zh-Hans'].includes(locale),'NATIVE_LOCALE_UNSUPPORTED');
  need(await sha(contractBytes)===CONTRACT_SHA,'NATIVE_POLICY_SHA_MISMATCH');
  const policy=JSON.parse(contractBytes);
  need(policy.customerPublicationAllowed===false&&policy.commercialAdmission===false,'NATIVE_CUSTOMER_PROMOTION_FORBIDDEN');
  need(Array.isArray(sourceArtifacts)&&sourceArtifacts.length===policy.sourcePins.length,'NATIVE_SOURCESET_INCOMPLETE');
  const artifacts=new Map();
  for(const pin of policy.sourcePins){
    const matches=sourceArtifacts.filter(a=>a.path===pin.path);
    need(matches.length===1,'NATIVE_SOURCE_IDENTITY_MISMATCH');
    need(Object.keys(matches[0]).every(k=>['path','raw'].includes(k)),'NATIVE_SOURCE_KEYS');
    need(await sha(matches[0].raw)===pin.sha256,'NATIVE_SOURCE_SHA_MISMATCH');
    artifacts.set(pin.path,JSON.parse(matches[0].raw));
  }
  const load=suffix=>{const rows=[...artifacts].filter(([p])=>p.endsWith(suffix));need(rows.length===1,'NATIVE_SOURCE_PATH_REQUIRED');return rows[0];};
  const [numPath,num]=load('/cross-seed01-num-r1/METHOD-FINDINGS-CLAIMS-SOURCE.json');
  const [pagesPath,pages]=load('/cross-seed01-num-r1/EXISTING-INTERPRETATION-UNITS.json');
  const [hdrPath,hdr]=load('/cross-seed01-hdr-r1/THREE-CONTRACT-PREPARATION-INPUT-R1.json');
  const [ecrPath,ecr]=load('/ACTUAL-OWNER-USE-CROSS-SEED-01-1984-'+locale+'-R2.json');
  subject(num.subjectBinding);subject(hdr.subjectBinding);
  need(num.methodId==='NUM'&&num.findings.length===3,'NATIVE_NUM_SCOPE');
  need(hdr.customerPublicationAllowed===false&&hdr.calculationOutputDigest===HDR_NATIVE,'NATIVE_HDR_SCOPE');
  need(ecr.sourceConfigurationSHA256===ECR_CONFIGURATION&&ecr.sourceCalculationDigest===ECR_CALCULATION,'NATIVE_ECR_SUBJECT');
  const claims=[];
  const make=(methodId,id,claimType,dimensions,body,details)=>{
    need(typeof body==='string'&&body.trim(),'NATIVE_BODY_REQUIRED');
    claims.push({methodId,claimId:id,claimType,semanticDimensions:copy(dimensions),structuralMeaning:body,
      publicationState:'OWNER_REVIEW_ONLY',customerPublicationAllowed:false,commercialAdmission:false,
      observedPersonalReality:false,...copy(details)});
  };
  const sourceClaims=new Set();
  for(const [i,rule]of policy.methodRules.NUM.roleRules.entries()){
    const found=num.findings.filter(f=>f.role===rule.role);need(found.length===1,'NATIVE_NUM_ROLE_JOIN');
    const f=found[0];need(f.parentCanonicalInputDigest===PARENT,'NATIVE_NUM_PARENT');
    need(f.sourceClaimIds.length===2&&f.sourceRefs.length===2,'NATIVE_NUM_SOURCE_REFS');
    const joined=f.sourceClaimIds.map(id=>{
      sourceClaims.add(id);
      need(f.sourceRefs.some(r=>r.claimId===id),'NATIVE_NUM_REF_JOIN');
      const units=pages.flatMap(p=>p.languages?.[locale]?.units??[]).filter(u=>u.sourceClaimId===id);
      need(units.every(u=>typeof u.text==='string'&&u.text.trim()&&u.sourceRef),'NATIVE_NUM_MEANING_JOIN');
      const distinct=[...new Map(units.map(u=>[u.sourceRef+'\n'+u.text,u])).values()];
      return {sourceClaimId:id,sourceRef:copy(f.sourceRefs.find(r=>r.claimId===id)),directlyTaggedDefinitionUnits:copy(distinct)};
    });
    // The original role-value prose has no sourceClaimId on the publication unit.
    // Join its exact text and native role source, retaining the separate finding's
    // six admitted references; do not invent a claim tag on that original unit.
    const roleUnits=pages.flatMap(p=>p.languages?.[locale]?.units??[]).filter(u=>u.text===text(f.text,locale)&&u.sourceRef?.endsWith('#roleReading.'+f.role));
    need(roleUnits.length>0,'NATIVE_NUM_ROLE_MEANING_EXACT_JOIN');
    make('NUM',f.findingId,policy.methodRules.NUM.claimType,rule.dimensions,text(f.text,locale),{
      unitId:f.findingId,role:f.role,value:f.value,rawValue:f.rawValue,reductionSteps:f.reductionSteps,
      admittedMeaning:joined,originalRoleMeaningUnits:roleUnits,conditions:f.conditions,counterConditions:f.counterConditions,
      evidenceRefs:f.sourceRefs,actualCounterEvidenceRefs:[],sourcePath:numPath,sourcePointer:'/findings/'+i,
      meaningSourcePath:pagesPath,calculationDigest:f.calculationDigest,semanticDigest:f.semanticDigest});
  }
  need(sourceClaims.size===policy.methodRules.NUM.sourceClaimCount,'NATIVE_NUM_CLAIM_REF_COUNT');
  need(hdr.units.length===policy.methodRules.HDR.unitIds.length,'NATIVE_HDR_UNIT_COUNT');
  for(const [i,id]of policy.methodRules.HDR.unitIds.entries()){
    const u=hdr.units[i];need(u.unitId===id&&u.dimension===policy.methodRules.HDR.dimensions[i]&&u.claimType==='CONDITION','NATIVE_HDR_UNIT_SCOPE');
    need(u.conditions.every(c=>c.kind==='METHOD_EVIDENCE_SCOPE'&&c.nativeCalculationOutputDigest===HDR_NATIVE&&c.observedPersonalReality===false),'NATIVE_HDR_CONDITION_SCOPE');
    need(u.customerPublicationAllowed===false&&u.commercialAdmission===false,'NATIVE_HDR_PROMOTION');
    make('HDR',u.claimId,'CONDITION',[u.dimension],text(u.text,locale),{unitId:u.unitId,why:text(u.why,locale),
      conditions:u.conditions,counterConditions:text(u.counterEvidence,locale),actualCounterEvidenceRefs:[],
      projectionRefs:u.projectionRefs,meaningRefs:u.meaningRefs,derivationRefs:u.derivationRefs,
      sourceFindingRef:u.sourceFindingRef,upstreamNativeClaimType:u.upstreamNativeClaimType,
      sourcePath:hdrPath,sourcePointer:'/units/'+i,calculationDigest:HDR_NATIVE,
      sharedDerivedFactGroup:'SEED01_HDR_ECR_NATIVE_26_ACTIVATIONS'});
  }
  const g=ecr.gqr;
  need(g.referenceId==='GQR14'&&g.grammar.code==='G14'&&g.capability.primary.id==='R9'&&g.capability.supporting.length===1&&g.capability.supporting[0].id==='R6','NATIVE_ECR_GQR_SCOPE');
  need(g.anchor.activationId==='PERSONALITY:SUN'&&g.anchor.calculationDigest===ECR_CALCULATION,'NATIVE_ECR_ANCHOR');
  need(await sha(g.text)===g.textSHA256,'NATIVE_ECR_TEXT_DIGEST');
  make('ECR',g.ruleId,'CONDITION',policy.methodRules.ECR.gqr.dimensions,g.text,{
    unitId:g.ruleId,conditions:g.conditions,counterConditions:g.forbidden,actualCounterEvidenceRefs:[],
    evidenceRefs:g.sourceRefs,sourcePath:ecrPath,sourcePointer:'/gqr',calculationDigest:ECR_CALCULATION,
    solarAnchor:g.anchor,scope:g.scope,sharedDerivedFactGroup:'SEED01_HDR_ECR_NATIVE_26_ACTIVATIONS'});
  need(Array.isArray(ecr.hma)&&ecr.hma.length===26,'NATIVE_ECR_HMA_SCOPE');
  const output={kind:'CROSS_NATIVE_OWNER_REVIEW_SOURCE_ADAPTATION_R1',locale,subjectId:'CROSS-SEED-01',
    parentCanonicalInputDigest:PARENT,sourceContractSHA256:CONTRACT_SHA,sourcePins:copy(policy.sourcePins),
    sourceQualification:'EXACT_LIMITED_OWNER_REVIEW_NOT_ACCEPTED_CUSTOMER_ENVELOPE',
    customerPublicationAllowed:false,commercialAdmission:false,claims,
    structureReferences:[{methodId:'ECR',kind:'EXACT_HMA_26_NOT_DIMENSIONAL_CLAIMS',sourcePath:ecrPath,
      hma:copy(ecr.hma),references:copy(ecr.references),unresolved:copy(ecr.unresolved),claimDimensions:[],
      sharedDerivedFactGroup:'SEED01_HDR_ECR_NATIVE_26_ACTIVATIONS'}],
    evidenceGrouping:{group:'SEED01_HDR_ECR_NATIVE_26_ACTIVATIONS',
      sourceDigests:[HDR_NATIVE,ECR_CALCULATION],nativeFactGroupCount:1,countsAsIndependentMeaningValidation:false,
      explanation:'Shared calculation lineage; retained separate admitted meanings are not independent calculation confirmations.'},
    excludedScope:{hdrHoldCount:6,ecrHmaDimensionalClaims:false,newMeaning:false,full17:false,
      newRegistry:false,legacyMax5Changed:false,legacy7Changed:false},
    gaps:['C4 explicit OwnerReview input/matrix/Composer reception required; no customer runtime admission is issued here.']};
  freeze(output);
  verifiedSources.add(output);
  return output;
}
