import {authenticate,requireSameOrigin} from '../account/oidc-auth.js';
import {loadCanonicalPersonSubject,personIdentity} from '../account/canonical-person-store.js';
import {isolatedCustomerScope} from '../_lib/isolated-customer-scope-r1.js';
import {sha256Stable,stableStringify,deepFreeze} from '../interpretation-runtime/mir7-utils.js';
import {evaluateBaziNativePaidInputs} from './paid-report-bazi-adapter.js';
import {evaluateZiweiNativePaidInputs} from './paid-report-ziwei-adapter.js';
import {prepareAstPaidAuthoringHandoffR1} from '../ast-full-production/ast-paid-authoring-handoff-r1.js';
import {bindZiweiPaidObservationRequest} from '../zi-wei-full-production/ziwei-paid-observation-binding-r1.js';

const METHODS=['BZR','ZWR','AST'];
const PRODUCTS={BZR:'COM-REPORT-BAZI-FULL',ZWR:'COM-REPORT-ZIWEI-FULL',AST:'COM-REPORT-ASTROLOGY-FULL'};
const HASH=/^[a-f0-9]{64}$/;
const fail=(code,status=409)=>{throw Object.assign(Error(code),{code,status});};
function only(value,keys){return value&&typeof value==='object'&&!Array.isArray(value)&&Object.keys(value).every(k=>keys.includes(k));}
const subjectView=s=>({person:s.person,personVersion:s.personVersion,canonicalBirthInput:s.canonicalBirthInput,calculationSex:s.calculationSex,methodConsent:s.methodConsent,reportConsent:s.reportConsent,birthSourceRef:s.birthSourceRef});
const safeResult=manifest=>deepFreeze({schemaVersion:manifest.schemaVersion,status:'PRIVATE_SOURCE_PREPARED_NOT_PURCHASE_OR_PUBLICATION_ADMISSION',personId:manifest.personId,personVersion:manifest.personVersion,generatedAt:manifest.generatedAt,manifestKey:manifest.manifestKey,manifestDigest:manifest.manifestDigest,sources:manifest.sources.map(s=>({methodCode:s.methodCode,productId:s.productId,preparedKey:s.preparedKey,preparedDigest:s.preparedDigest,sourceKey:s.sourceKey,sourceDigest:s.sourceDigest,packKey:s.packKey,packDigest:s.packDigest,inputDigest:s.subjectBinding.inputDigest,authorityDigest:s.subjectBinding.authorityDigest})),providerCalls:0,commercialAdmission:false,customerPublicationAllowed:false});

// Server-installed, finite QA preparation scope only. This is not an execution,
// payment, Publisher or Native-identity issuer. Never populate it from HTTP JSON.
export function createQaThreeMethodSourcePreparationR1({ownerAccountId,personId,personVersion,scopeRef,expiresAt,clock=Date.now}={}){
 if(!/^oidc_[a-f0-9]{64}$/.test(ownerAccountId||'')||typeof personId!=='string'||!personId||!Number.isSafeInteger(personVersion)||personVersion<1||!/^[A-Za-z0-9._:-]{1,120}$/.test(scopeRef||'')||!Number.isFinite(expiresAt)||expiresAt<=clock())fail('QA_SOURCE_PREPARATION_SERVER_SCOPE_REQUIRED');
 const scope=Object.freeze({ownerAccountId,personId,personVersion,scopeRef,expiresAt});
 function environment(context){
  if(context.env?.PHIOS_ISOLATED_REPORT_SOURCE_PREPARATION_ENABLED!=='true'||new URL(context.request.url).origin!=='https://qa.phios-github.pages.dev'||!isolatedCustomerScope(context)||clock()>=scope.expiresAt)fail('QA_SOURCE_PREPARATION_SCOPE_DISABLED',403);
  if(context.request.method!=='POST')fail('METHOD_NOT_ALLOWED',405);requireSameOrigin(context.request);
  if(!context.env.PRIVATE_REPORTS?.get||!context.env.PRIVATE_REPORTS?.put)fail('QA_SOURCE_PREPARATION_PRIVATE_STORE_REQUIRED',503);
 }
 async function current(context){
  environment(context);
  const actor=await authenticate(context);
  if(!actor?.authenticated||!actor.verified||actor.userId!==scope.ownerAccountId)fail('QA_SOURCE_PREPARATION_NATIVE_ACCOUNT_REQUIRED',401);
  // Only the original authenticate result enters the original Native shape.
  const native={...context,data:{...context.data,symbolicAccountIdentity:actor}};
  if(personIdentity(native).userId!==scope.ownerAccountId)fail('QA_SOURCE_PREPARATION_NATIVE_ACCOUNT_REQUIRED',401);
  const subject=await loadCanonicalPersonSubject(context.env,actor.userId,scope.personId);
  if(subject.personVersion!==scope.personVersion)fail('QA_SOURCE_PREPARATION_PERSON_VERSION_CHANGED');
  return {native,subject,fingerprint:await sha256Stable(subjectView(subject))};
 }
 async function immutable(context,key,value){
  const expected=await sha256Stable(value),store=context.env.PRIVATE_REPORTS;
  let object=await store.get(key);
  if(!object){
   try{await store.put(key,stableStringify(value),{onlyIf:new Headers({'If-None-Match':'*'}),httpMetadata:{contentType:'application/json',cacheControl:'private, no-store'}});}catch(error){if(!await store.get(key))throw error;}
   object=await store.get(key);
  }
  if(!object||await sha256Stable(await object.json())!==expected)fail('QA_SOURCE_PREPARATION_IMMUTABLE_CONFLICT');
  return expected;
 }
 async function verifyManifest(context,manifest,fingerprint,indexKey){
  const {manifestDigest,...body}=manifest||{};
  if(manifest?.schemaVersion!=='QA_THREE_METHOD_PRIVATE_SOURCE_V1'||manifest.manifestKey!==indexKey||manifest.scopeRef!==scope.scopeRef||manifest.ownerAccountId!==scope.ownerAccountId||manifest.personId!==scope.personId||manifest.personVersion!==scope.personVersion||manifest.subjectFingerprint!==fingerprint||await sha256Stable(body)!==manifestDigest||!Array.isArray(manifest.sources)||manifest.sources.length!==3||manifest.sources.some((s,i)=>s.methodCode!==METHODS[i]))fail('QA_SOURCE_PREPARATION_MANIFEST_INVALID');
  for(const source of manifest.sources){
   if(source.productId!==PRODUCTS[source.methodCode]||source.subjectBinding?.ownerAccountId!==scope.ownerAccountId||source.subjectBinding.personId!==scope.personId||source.subjectBinding.personVersion!==scope.personVersion||!HASH.test(source.subjectBinding.inputDigest||'')||!HASH.test(source.subjectBinding.authorityDigest||''))fail('QA_SOURCE_PREPARATION_MANIFEST_INVALID');
   for(const type of ['prepared','source','pack']){const object=await context.env.PRIVATE_REPORTS.get(source[type+'Key']);if(!object||await sha256Stable(await object.json())!==source[type+'Digest'])fail('QA_SOURCE_PREPARATION_SNAPSHOT_CHANGED');}
  }
  if((await current(context)).fingerprint!==fingerprint)fail('QA_SOURCE_PREPARATION_SUBJECT_CHANGED');
  return safeResult(manifest);
 }
 async function prepare(context,selection){
  environment(context);
  if(!only(selection,['personId','personVersion','methods','reportLocale','zwr'])||selection.personId!==scope.personId||selection.personVersion!==scope.personVersion||selection.reportLocale!=='bilingual'||JSON.stringify(selection.methods)!==JSON.stringify(METHODS)||!only(selection.zwr,['observationRequest'])||!only(selection.zwr.observationRequest,['mode','customerTimezone','requestedTarget']))fail('QA_SOURCE_PREPARATION_SELECTION_INVALID',422);
  if(selection.zwr.observationRequest.requestedTarget!==undefined&&!only(selection.zwr.observationRequest.requestedTarget,['localDate','localTime','timezone','utcOffset','question']))fail('QA_SOURCE_PREPARATION_SELECTION_INVALID',422);
  selection=deepFreeze(structuredClone(selection));
  const initial=await current(context),requestView={...selection,ownerAccountId:scope.ownerAccountId,scopeRef:scope.scopeRef,subjectFingerprint:initial.fingerprint};
  const root='qa/c1-source-preparation/'+await sha256Stable(requestView),indexKey=root+'/manifest.json',prior=await context.env.PRIVATE_REPORTS.get(indexKey);
  if(prior)return verifyManifest(context,await prior.json(),initial.fingerprint,indexKey);
  const generatedAt=new Date(clock()).toISOString();
  const observation=bindZiweiPaidObservationRequest({observationRequest:selection.zwr.observationRequest,generatedAt});
  const intent={ownerAccountId:scope.ownerAccountId,personId:scope.personId,presentation:{reportLocale:'bilingual',reportLanguageMode:'BILINGUAL'}};
  let bzr,zwr;
  const bzrReadiness=await evaluateBaziNativePaidInputs(initial.native,intent,{inspectSources:value=>{bzr=value;}});
  const zwrReadiness=await evaluateZiweiNativePaidInputs(initial.native,{...intent,methodInputs:observation.methodInputs},{inspectSources:value=>{zwr=value;}});
  const ast=await prepareAstPaidAuthoringHandoffR1(initial.native,{personId:scope.personId,reportLocale:'bilingual'});
  if(!bzr||!zwr||bzrReadiness.calculationReady!==true||bzrReadiness.authorityReady!==true||zwrReadiness.calculationReady!==true||zwrReadiness.authorityReady!==true)fail('QA_SOURCE_PREPARATION_NATIVE_SOURCE_REQUIRED');
  const bound=(inputDigest,authorityDigest)=>({ownerAccountId:scope.ownerAccountId,personId:scope.personId,personVersion:scope.personVersion,inputDigest,authorityDigest});
  const prepareds={
   BZR:{schemaVersion:'BZR_CURRENT_NATIVE_SOURCE_PREPARATION_V1',reportLocale:'bilingual',subjectBinding:bound(bzrReadiness.inputDigest,bzrReadiness.authorityDigest),authorityDigest:bzrReadiness.authorityDigest,reportConsentRef:initial.subject.reportConsent.consentId,authoringPack:bzr.pack,nativeMaterial:bzr.native,diagrams:bzr.diagrams,providerCalls:0,customerPublicationAllowed:false,commercialAdmission:false},
   ZWR:{schemaVersion:'ZWR_CURRENT_NATIVE_SOURCE_PREPARATION_V1',reportLocale:'bilingual',subjectBinding:bound(zwrReadiness.inputDigest,zwrReadiness.authorityDigest),authorityDigest:zwrReadiness.authorityDigest,reportConsentRef:initial.subject.reportConsent.consentId,authoringPack:zwr.pack,evidence:zwr.evidence,methodInputs:observation.methodInputs,observationSnapshot:observation.observationSnapshot,providerCalls:0,customerPublicationAllowed:false,commercialAdmission:false},
   AST:ast
  };
  if((await current(context)).fingerprint!==initial.fingerprint)fail('QA_SOURCE_PREPARATION_SUBJECT_CHANGED');
  const sources=[];
  for(const methodCode of METHODS){
   const prepared=prepareds[methodCode],authorityPack=prepared.authoringPack;
   if(prepared.subjectBinding?.ownerAccountId!==scope.ownerAccountId||prepared.subjectBinding.personId!==scope.personId||prepared.subjectBinding.personVersion!==scope.personVersion||!HASH.test(prepared.subjectBinding.inputDigest||'')||!HASH.test(prepared.authorityDigest||''))fail('QA_SOURCE_PREPARATION_METHOD_BINDING_MISMATCH');
   const subjectBinding=bound(prepared.subjectBinding.inputDigest,prepared.authorityDigest);
   const source={schemaVersion:'ORIGINAL_NATIVE_REPORT_SOURCE_PREPARATION_V1',origin:'ORIGINAL_CURRENT_NATIVE_PREPARED_SOURCE',methodCode,productId:PRODUCTS[methodCode],subjectBinding,methodConsentId:initial.subject.methodConsent.consentId,reportConsentId:initial.subject.reportConsent.consentId,nativeSource:methodCode==='BZR'?bzr.native:methodCode==='ZWR'?zwr.evidence:{calculation:ast.calculation,diagramData:ast.diagramData,sourceLimitations:ast.sourceLimitations},customerPublicationAllowed:false,commercialAdmission:false,providerCalls:0};
   const preparedDigest=await sha256Stable(prepared),packDigest=await sha256Stable(authorityPack),sourceDigest=await sha256Stable(source);
   const preparedKey=root+'/'+methodCode+'/prepared-'+preparedDigest+'.json',packKey=root+'/'+methodCode+'/pack-'+packDigest+'.json',sourceKey=root+'/'+methodCode+'/source-'+sourceDigest+'.json';
   await immutable(context,preparedKey,prepared);await immutable(context,packKey,authorityPack);await immutable(context,sourceKey,source);
   sources.push({methodCode,productId:PRODUCTS[methodCode],subjectBinding,preparedKey,preparedDigest,packKey,packDigest,sourceKey,sourceDigest,methodConsentId:source.methodConsentId,reportConsentId:source.reportConsentId});
  }
  if((await current(context)).fingerprint!==initial.fingerprint)fail('QA_SOURCE_PREPARATION_SUBJECT_CHANGED');
  const body={schemaVersion:'QA_THREE_METHOD_PRIVATE_SOURCE_V1',manifestKey:indexKey,scopeRef:scope.scopeRef,ownerAccountId:scope.ownerAccountId,personId:scope.personId,personVersion:scope.personVersion,subjectFingerprint:initial.fingerprint,generatedAt,observationSnapshot:observation.observationSnapshot,sources,providerCalls:0,commercialAdmission:false,customerPublicationAllowed:false};
  const manifest={...body,manifestDigest:await sha256Stable(body)};
  // A concurrent original preparation may have frozen NOW first. Its valid
  // immutable manifest wins; neither a race nor a repeat overwrites that time.
  const winner=await context.env.PRIVATE_REPORTS.get(indexKey);
  if(winner)return verifyManifest(context,await winner.json(),initial.fingerprint,indexKey);
  try{await immutable(context,indexKey,manifest);}catch(error){if(error.code!=='QA_SOURCE_PREPARATION_IMMUTABLE_CONFLICT')throw error;const raced=await context.env.PRIVATE_REPORTS.get(indexKey);if(!raced)throw error;return verifyManifest(context,await raced.json(),initial.fingerprint,indexKey);}
  return verifyManifest(context,manifest,initial.fingerprint,indexKey);
 }
 return Object.freeze({prepare});
}
