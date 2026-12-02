// Product consumers only. The injected server-side reader is supplied by the
// existing Account/Subject/Consent owner, never by an HTTP request body.
import {buildCrossPerspectiveInputIR} from '../runtime-reading/cross-perspective-input-ir.js';
import {buildSemanticEvidenceMatrix} from '../runtime-reading/semantic-evidence-matrix.js';
import {buildCrossMethodRuntimeReadingIRv2} from '../runtime-reading/cross-method-reading-ir-v2.js';
import {buildCustomerClaimIR} from '../single-method-reading/customer-claim-ir.js';
import {projectCrossVisualReport} from '../personal-reading/cross-visual-report-projection.js';
import {buildPersonalEvidenceDossierProjection} from '../profile/personal-evidence-dossier-projection.js';
import {buildPersonalEvidenceBodyReading} from '../canonical-presentation-runtime/personal-evidence-body-reading.js';
import {buildPersonalEvidenceRealityHandoff} from '../profile/personal-evidence-handoffs.js';
import {dossierEligibility} from '../profile/personal-evidence-membership.js';
import {runFinancialProduct} from '../financial/product-activation/financial-product-runtime.js';
import {compileFinancePublication,renderFinancePublication} from '../financial/holistic-planning-product/report-publication-v2.js';
import {prepareSavedWill} from '../account/will-preparation-lifecycle.js';
import {sha256} from '../financial/calculation-runtime/stable-digest.js';

const need=(v,c)=>{if(!v)throw Object.assign(Error(c),{code:c});};
const list=v=>Array.isArray(v)?v:[];
const unique=v=>new Set(v).size===v.length;
const freeze=v=>{if(v&&typeof v==='object'&&!Object.isFrozen(v)){Object.freeze(v);Object.values(v).forEach(freeze);}return v;};
function language(v){need(['en','zh-Hans'].includes(v),'C3_LOCALE_REQUIRED');return v;}
function sourceBinding(s){return {subjectId:s.subjectId,subjectVersion:s.subjectVersion,participantRef:s.participantRef||s.subjectId,sourceRef:s.sourceRef,sourceVersion:s.sourceVersion,contentDigest:s.contentDigest,authorizationRef:s.authorizationRef};}
async function product(s,kind,body){const binding=sourceBinding(s);return freeze({schemaVersion:'PHIOS-C3-PRODUCT-CANDIDATE-R1',kind,state:'LOCAL_CANDIDATE',binding,...body,productDigest:await sha256({kind,binding,body}),providerCalls:0,persisted:false,customerReleaseGranted:false});}

export function createC3ProductConsumers({readAuthorizedSource,profileEligibility=dossierEligibility,willPreparation=prepareSavedWill}={}){
 need(typeof readAuthorizedSource==='function','C3_EXISTING_SOURCE_OWNER_REQUIRED');
 // Re-read on every HTML/PDF/handoff request. No retained authority or new store.
 async function source(context,request,operation){
  need(context&&request?.subjectId,'C3_SUBJECT_REQUIRED');
  // Forward selectors only. Owner/account/grant/paid flags from a client are
  // never passed on as authority to the existing source reader.
  const query={subjectId:request.subjectId,locale:request.locale,operation};
  if(request.selectedEvidenceRefs!==undefined){need(Array.isArray(request.selectedEvidenceRefs)&&request.selectedEvidenceRefs.every(v=>typeof v==='string'),'C3_SELECTED_REFS_INVALID');query.selectedEvidenceRefs=[...request.selectedEvidenceRefs];}
  if(request.directions!==undefined){need(Array.isArray(request.directions),'C3_DIRECTIONS_INVALID');query.directions=request.directions.map(d=>({from:d.from,to:d.to,fields:structuredClone(d.fields)}));}
  const s=await readAuthorizedSource(context,query);
  need(s?.subjectId===request.subjectId&&Number.isInteger(s.subjectVersion)&&s.subjectVersion>0,'C3_SUBJECT_BINDING_REQUIRED');
  need(s.authorizationRef&&s.authorized===true&&s.operation===operation,'C3_OWNER_AUTHORIZATION_REQUIRED');
  need(s.sourceRef&&Number.isInteger(s.sourceVersion)&&s.sourceVersion>0&&/^[a-f0-9]{64}$/.test(s.contentDigest||''),'C3_SOURCE_VERSION_REQUIRED');
  if(request.expectedSource)need(['subjectId','subjectVersion','sourceRef','sourceVersion','contentDigest'].every(k=>request.expectedSource[k]===s[k]),'C3_SOURCE_CHANGED_REOPEN_REQUIRED');
  if(request.expectedSource&&Object.hasOwn(request.expectedSource,'participantRef'))need(request.expectedSource.participantRef===(s.participantRef||s.subjectId),'C3_PARTICIPANT_BINDING_CHANGED_REOPEN_REQUIRED');
  return s;
 }
 async function complete(s,kind,body,context,request){
  const operations={PROFILE:'PROFILE_REPORT',CROSS:'CROSS_REPORT',RELATIONSHIP:'RELATIONSHIP_REPORT',FINANCIAL:'FINANCIAL_REPORT',WILL:'WILL_PREPARATION'};
  // Calculations and composition may await. Recheck the same source and grant
  // before returning the artifact; changed sources require an explicit reopen.
  await source(context,{...request,expectedSource:sourceBinding(s)},operations[kind]);
  return product(s,kind,body);
 }
 return Object.freeze({
  async profile(context,request){
   const locale=language(request.locale),s=await source(context,request,'PROFILE_REPORT');
   need(s.subjectType==='PERSONAL'&&s.accountOwnerId,'C3_PROFILE_PERSONAL_OWNER_REQUIRED');
   const eligibility=await profileEligibility(context.env,s.accountOwnerId);
   need(['ACTIVE_RM19_MEMBERSHIP','LEGACY_PAID_ACCESS'].includes(eligibility?.basis),'C3_PROFILE_MEMBERSHIP_REQUIRED');
   const view=s.profileView;
   // Canonical Subject IDs and existing Profile participant IDs need not share
   // a namespace. Their exact binding is resolved by the existing owner.
   need(view?.participantRef===(s.participantRef||s.subjectId)&&view.schemaVersion==='PHI-OS-PROGRESSIVE-PROFILE-VIEW-v1'&&view.profileViewId&&view.semanticDigest,'C3_PROFILE_VIEW_BINDING_REQUIRED');
   need(list(view.signalCards).every(c=>c.signalRef&&c.sourceClass),'C3_PROFILE_SOURCE_CLASS_REQUIRED');
   const dossier=buildPersonalEvidenceDossierProjection({profileView:view,participantRef:view.participantRef,locale,consentRefs:[s.authorizationRef]});
   const reading=buildPersonalEvidenceBodyReading({profileView:view,dossier,locale});
   const handoff=list(request.selectedEvidenceRefs).length?buildPersonalEvidenceRealityHandoff({profileView:view,selectedEvidenceRefs:request.selectedEvidenceRefs,selectionAction:'COMPARE_CURRENT_REALITY'}):null;
   return complete(s,'PROFILE',{locale,eligibility,reading,sourceCards:view.signalCards,handoff,membershipProduct:true,standaloneSale:false},context,request);
  },
  async cross(context,request){
   const locale=language(request.locale),s=await source(context,request,'CROSS_REPORT');
   need(s.subjectType==='PERSONAL','C3_CROSS_PERSONAL_REQUIRED');
   const methods=list(s.methods);
   need(methods.length>=2&&methods.length<=5&&unique(methods.map(m=>m.envelope?.methodId)),'C3_CROSS_DISTINCT_METHODS_REQUIRED');
   for(const m of methods){
    need(m.subjectId===s.subjectId&&m.subjectVersion===s.subjectVersion,'C3_CROSS_SAME_SUBJECT_REQUIRED');
    need(m.qualification==='CUSTOMER_PUBLISHABLE'&&m.sourceVersion&&m.sourceRef&&m.authorizationRef,'C3_CROSS_QUALIFIED_SOURCE_REQUIRED');
    need(m.semanticDigest===m.envelope?.semanticDigest&&m.readingAuthorityRef===m.envelope?.readingAuthorityRef,'C3_CROSS_SOURCE_DIGEST_MISMATCH');
    const canonical=buildCustomerClaimIR({acceptedMethodReadingEnvelope:m.envelope});
    need(list(m.claims?.claims).length===canonical.claims.length,'C3_CROSS_CLAIM_SET_MISMATCH');
    for(const claim of canonical.claims){
     const supplied=list(m.claims.claims).filter(c=>c.claimId===claim.claimId);
     need(supplied.length===1&&['semanticDimension','claimType','headline','structuralMeaning','evidenceRefs','interpretationUnitRefs','boundaries'].every(k=>JSON.stringify(supplied[0][k])===JSON.stringify(claim[k])),'C3_CROSS_ACCEPTED_CLAIM_DRIFT');
    }
   }
   const crossInput=await buildCrossPerspectiveInputIR({acceptedMethodReadingEnvelopes:methods.map(m=>m.envelope),claimCollections:methods.map(m=>m.claims)});
   const semanticMatrix=await buildSemanticEvidenceMatrix(crossInput);
   need(!semanticMatrix.unmappedClaimRefs.length,'C3_CROSS_UNMAPPED_SOURCE');
   const reading=await buildCrossMethodRuntimeReadingIRv2({crossInput,semanticMatrix});
   need(reading.claims.length>0,'C3_CROSS_NO_SHARED_COMPOSITION');
   const visual=projectCrossVisualReport({reading,crossInput,locale,depth:'PAID',reviewMode:true});
   return complete(s,'CROSS',{locale,reading,crossInput,visual,sourceMethods:methods.map(({envelope,claims,...m})=>m),sourceClass:'METHOD_INTERPRETATION',realityFact:false,depthMeansPublicationCoverageOnly:true},context,request);
  },
  async relationship(context,request){
   const locale=language(request.locale),s=await source(context,request,'RELATIONSHIP_REPORT');
   const ps=list(s.participants),directions=list(request.directions);
   need(ps.length===2&&unique(ps.map(p=>p.subjectId))&&ps.every(p=>p.isAdult===true),'C3_TWO_DISTINCT_ADULTS_REQUIRED');
   need(directions.length&&unique(directions.map(d=>`${d.from}:${d.to}`)),'C3_RELATIONSHIP_DIRECTIONS_REQUIRED');
   const selected=[];
   for(const d of directions){
    const from=ps.find(p=>p.subjectId===d.from),to=ps.find(p=>p.subjectId===d.to);
    need(from&&to&&from!==to&&list(d.fields).length&&unique(d.fields),'C3_RELATIONSHIP_DIRECTION_INVALID');
    for(const field of d.fields){
     // Each grant has already been independently authenticated by the existing
     // owner. We additionally bind this precise read, recipient and source.
     const grants=list(s.authorizedShares).filter(g=>g.from===d.from&&g.to===d.to&&g.field===field&&g.purpose==='RELATIONSHIP_READING');
     need(grants.length===1,'C3_RELATIONSHIP_EXACT_SHARE_REQUIRED');
     const g=grants[0],v=list(s.fieldSources).find(v=>v.subjectId===d.from&&v.field===field);
     need(v&&g.independentAdultConsent===true&&g.grantedBy===d.from&&g.authorizationRef&&g.active===true,'C3_RELATIONSHIP_INDEPENDENT_CONSENT_REQUIRED');
     need(g.sourceRef===v.sourceRef&&g.sourceVersion===v.sourceVersion&&g.contentDigest===v.contentDigest,'C3_RELATIONSHIP_SOURCE_VERSION_CHANGED');
     need(['SELF_REPORT','OBSERVED_FACT','METHOD_INTERPRETATION','FINANCIAL_VALUE','UNKNOWN'].includes(v.sourceClass),'C3_RELATIONSHIP_SOURCE_CLASS_REQUIRED');
     selected.push({from:d.from,to:d.to,field,value:v.value,sourceClass:v.sourceClass,sourceRef:v.sourceRef,sourceVersion:v.sourceVersion,contentDigest:v.contentDigest,authorizationRef:g.authorizationRef});
    }
   }
   return complete(s,'RELATIONSHIP',{locale,directions,selected,independentSale:false,revocation:'RECHECK_EXISTING_OWNER_ON_EVERY_OPEN_OR_EXPORT',downloadedCopiesRecallable:false,claimsAboutOtherPersonsMind:false},context,request);
  },
  async financial(context,request){
   const locale=language(request.locale),s=await source(context,request,'FINANCIAL_REPORT');
   need(['PERSONAL','FAMILY'].includes(s.subjectType)&&s.input?.inventory,'C3_FINANCIAL_STRUCTURED_SOURCE_REQUIRED');
   // Only the admitted source owner's selected inventory reaches FCR.
   need(list(s.input.inventory.people).length&&list(s.input.inventory.people).every(p=>list(s.admittedPersonIds).includes(p.personId)),'C3_FINANCIAL_PERSON_SCOPE_REQUIRED');
   const result=await runFinancialProduct({input:s.input,calculationPolicy:'CUSTOMER_NET_DEBT_V2',includeOwnerEvidence:true});
   const scenarios=[];
   for(const scenario of list(s.scenarios)){
    need(scenario.basedOnSourceVersion===s.sourceVersion&&scenario.explicitlyConfirmed===true&&scenario.input,'C3_SCENARIO_EXPLICIT_VERSION_REQUIRED');
    need(scenario.input.baseCurrency===s.input.baseCurrency&&scenario.input.asOfDate===s.input.asOfDate,'C3_SCENARIO_COMPARABILITY_REQUIRED');
    need(list(scenario.input.inventory?.people).every(p=>list(s.admittedPersonIds).includes(p.personId)),'C3_FINANCIAL_PERSON_SCOPE_REQUIRED');
    const calculated=await runFinancialProduct({input:scenario.input,calculationPolicy:'CUSTOMER_NET_DEBT_V2',includeOwnerEvidence:true});
    scenarios.push({id:scenario.id,label:scenario.label,assumptionSource:scenario.assumptionSource||'CUSTOMER_CONFIRMED',baseline:result.calculation.metrics,adjusted:calculated.calculation.metrics,calculationDigest:calculated.calculation.resultDigest});
   }
   const protection=result.ownerEvidence.fcrResult.engines.PROTECTION_NEED;
   const evidence={schemaVersion:'FINANCIAL_REPORT_EVIDENCE_V1',source:{...sourceBinding(s),version:s.sourceVersion},language:locale,currency:s.input.baseCurrency,asOfDate:s.input.asOfDate,ownerEvidence:result.ownerEvidence,metrics:result.calculation.metrics,typedMetrics:result.calculation.typedMetrics,calculationDigest:result.calculation.resultDigest,scenarios:scenarios.length?{customerComparisons:scenarios}:{},evidenceDigest:await sha256({source:sourceBinding(s),calculationDigest:result.calculation.resultDigest,scenarios})};
   const publication=compileFinancePublication(evidence),html=renderFinancePublication(publication,{synthetic:s.synthetic===true});
   return complete(s,'FINANCIAL',{locale,subjectType:s.subjectType,result,scenarios,protection,publication,html,sourceClass:'SELF_REPORTED_FINANCIAL_VALUES',protectionState:'UPSTREAM_PERSON_EVENT_MODEL_REQUIRED',recommendationsCreated:false},context,request);
  },
  async will(context,request){
   const locale=language(request.locale),s=await source(context,request,'WILL_PREPARATION');
   need(s.willRef?.version===s.sourceVersion&&s.willRef?.ownerRef===s.accountOwnerId,'C3_WILL_SOURCE_OWNER_REQUIRED');
   const preparation=await willPreparation(context,{willRef:s.willRef,language:locale,signatureMethod:null,intendedSigningDate:null});
   need(preparation.source?.sourceRef===s.willRef.sourceRef&&preparation.source?.contentDigest===s.willRef.contentDigest,'C3_WILL_PREPARATION_SOURCE_MISMATCH');
   need(preparation.executedWillCreated===false&&preparation.signingExportAllowed===false,'C3_WILL_LEGAL_BOUNDARY_REQUIRED');
   return complete(s,'WILL',{locale,preparation,professionalRoute:'/professional/',legalValidity:'NOT_DETERMINED',executedWillCreated:false},context,request);
  }
 });
}
