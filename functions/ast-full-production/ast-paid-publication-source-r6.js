import {deepFreeze,sha256Stable} from '../interpretation-runtime/mir7-utils.js';
import {normalizeAstPublicationManuscript} from './ast-publication-manuscript-normalizer.js';
import {buildAstPublicationIR} from './ast-publication-ir.js';
import {validateAstThreeCallResult} from './ast-three-call-manuscript.js';
import {requireFullPublicationOwnerR32} from '../report-delivery/full-publication-owner-gate-r32.js';
import {verifyCustomerReportSource} from '../report-delivery/paid-report-customer-source-contract.js';
const IDS=Array.from({length:10},(_,i)=>'SEC-'+String(i+1).padStart(2,'0'));
const FIGURES=['AST-D01','AST-D02','AST-D04','AST-D05','AST-D06','AST-D07','AST-D08','AST-D09','AST-D10','AST-D11','AST-D12','AST-D14','AST-D15'];
const fail=code=>{throw Object.assign(Error(code),{code,status:409});};
const rawHash=async text=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(text)))).map(b=>b.toString(16).padStart(2,'0')).join('');
const jobKeys=['ownerAccountId','personId','personVersion','methodCode','productId','inputDigest','authorityDigest'];
// Pure Worker-safe conversion only. It issues no fullPublicationOwner evidence,
// OWNER_ADMITTED scope, publication approval, payment grant or model call.
export async function prepareAstPaidPublicationSourceR6({job,prepared,execution,publicationVersion,publicationInputs}={}){
 if(job?.methodCode!=='AST'||job.productId!=='COM-REPORT-ASTROLOGY-FULL'||job.presentation?.reportLocale!=='bilingual'||!publicationVersion)fail('AST_R6_PUBLICATION_JOB_REQUIRED');
 const sb=prepared?.subjectBinding,pack=prepared?.authoringPack;
 for(const k of ['ownerAccountId','personId','personVersion','inputDigest'])if(sb?.[k]!==job[k])fail('AST_R6_PUBLICATION_SUBJECT_MISMATCH');
 if(prepared.authorityDigest!==job.authorityDigest||!prepared.reportConsentRef||!pack||!prepared.diagramData)fail('AST_R6_PUBLICATION_AUTHORITY_REQUIRED');
 const paid=execution?.paidReportBinding;
 for(const k of ['ownerAccountId','purchaseId','orderId','reportId','productId','authorityDigest'])if(paid?.[k]!==job[k])fail('AST_R6_PUBLICATION_PAID_BINDING_MISMATCH');
 if(execution?.providerCalls!==6||execution.publicationAccepted!==false||execution.customerDeliveryAccepted!==false)fail('AST_R6_SIX_BATCH_BODY_REQUIRED');
 const input=publicationInputs;
 if(typeof input?.blueprintBytes!=='string'||typeof input?.visualManifestBytes!=='string'||!input.customerDisplay||!input.profile||!input.visualRegistry||!input.diagramRegistry)fail('AST_R6_PUBLICATION_DEPENDENCIES_REQUIRED');
 const figureManifest=JSON.parse(input.visualManifestBytes);
 if(figureManifest.version!=='AST-FIGURE-FREEZE-v1'||JSON.stringify(figureManifest.entries?.map(e=>e.diagramId).sort())!==JSON.stringify([...FIGURES].sort()))fail('AST_R6_ORIGINAL_THIRTEEN_FIGURES_REQUIRED');
 const blueprint=JSON.parse(input.blueprintBytes);
 if(JSON.stringify(blueprint.sectionRegistry?.map(s=>s.sectionId))!==JSON.stringify(IDS)||await sha256Stable(input.profile)!==await sha256Stable(blueprint))fail('AST_R6_BLUEPRINT_CHAPTERS_REQUIRED');
 const normalized={},ir={},manuscripts=execution.manuscripts;
 for(const locale of ['zh-Hans','en']){
  const m=manuscripts?.[locale];
  if(m?.locale!==locale||m.customerRef!==job.personId||m.authoringPackDigest!==pack.authoringPackDigest||m.timingAuthorityAvailable!==false||m.realityContextAvailable!==false||JSON.stringify(m.sectionManuscripts?.map(s=>s.sectionId))!==JSON.stringify(IDS)||validateAstThreeCallResult(m,pack).status!=='PASS_3_CALL')fail('AST_R6_COMPLETE_CURRENT_BODY_REQUIRED');
  normalized[locale]=normalizeAstPublicationManuscript({...m,manuscriptDigest:await sha256Stable(m)});
  ir[locale]=buildAstPublicationIR({manuscript:{...m,manuscriptDigest:await sha256Stable(m)},customerDisplay:input.customerDisplay,diagramData:prepared.diagramData,visualRegistry:input.visualRegistry,profile:input.profile,diagramRegistry:{...input.diagramRegistry,diagrams:input.diagramRegistry.diagrams.filter(d=>FIGURES.includes(d.diagramId))},sourceDigests:prepared.diagramData.sourceDigests});
  if(JSON.stringify(ir[locale].diagramBlocks.map(d=>d.diagramId).sort())!==JSON.stringify([...FIGURES].sort()))fail('AST_R6_CURRENT_FIGURE_COVERAGE_REQUIRED');
 }
 const canonicalCalculationDigest=await sha256Stable(prepared.calculation);
 if(canonicalCalculationDigest!==sb.calculationDigest||pack.canonicalProjectionDigest!==canonicalCalculationDigest||prepared.diagramData.sourceDigests?.calculation!==canonicalCalculationDigest)fail('AST_R6_NATIVE_DIAGRAM_CALCULATION_MISMATCH');
 const calculationDigest=await rawHash(JSON.stringify(prepared.calculation));
 // R33 uses JSON.stringify byte identity; retain canonical identity separately.
 const publisherDiagramData={...prepared.diagramData,sourceDigests:{...prepared.diagramData.sourceDigests,canonicalProjectionDigest:calculationDigest}};
 const authoringBindings={'zh-Hans':pack.authoringPackDigest,en:pack.authoringPackDigest};
 const sections=IDS.map(sectionId=>{
  const localeBlocks={},body={},sourceRefs=[];
  for(const [locale,key]of [['zh-Hans','zhHans'],['en','en']]){
   const s=manuscripts[locale].sectionManuscripts.find(s=>s.sectionId===sectionId),refs=[...new Set([...s.sourceThemeRefs,...s.sourceRouteRefs])];sourceRefs.push(...refs);
   const blocks=normalized[locale].blocks.filter(b=>b.sectionId===sectionId);
   localeBlocks[key]=blocks.map(b=>({blockId:b.blockId,title:b.title,paragraphs:[b.text],sourceRefs:refs}));
   body[locale]=blocks.map(b=>b.text).join('\n\n');
  }
  return {sectionId,body,sourceRefs:[...new Set(sourceRefs)],localeBlocks,sourceBinding:{personId:job.personId,inputDigest:job.inputDigest,calculationDigest,authoringPacks:authoringBindings}};
 });
 const contentDigest=await sha256Stable(sections),binding=Object.fromEntries(jobKeys.map(k=>[k,job[k]]));
 const source={schemaVersion:'PAID_REPORT_CUSTOMER_SOURCE_V1',...binding,publicationVersion,locale:'bilingual',sourceFamily:'AST_NATIVE_CALCULATION',sourceRef:'AST_R6_SIX_BATCH_BODY:'+contentDigest,consentRef:prepared.reportConsentRef,scope:'CUSTOMER_SOURCE_PENDING_PUBLICATION',customerPublicationAllowed:false,contentDigest,sections};
 await verifyCustomerReportSource({source,binding:{...binding,publicationVersion,locale:'bilingual'},requiredSectionIds:IDS,sourceFamily:'AST_NATIVE_CALCULATION'});
 const manuscript={scope:'CUSTOMER_MANUSCRIPT_PENDING_OWNER_ADMISSION',personId:job.personId,inputDigest:job.inputDigest,calculationDigest,authoringBindings,timingAuthority:null,sections};
 return deepFreeze({version:'AST_PAID_PUBLICATION_SOURCE_R6_1',source,manuscript,subject:{personId:job.personId,inputDigest:job.inputDigest,calculationDigest,display:input.customerDisplay},publicationIr:ir,publisherDiagramData,dependencyDigests:{blueprintSHA256:await rawHash(input.blueprintBytes),visualManifestSHA256:await rawHash(input.visualManifestBytes),nativeCalculationDigest:calculationDigest,canonicalNativeCalculationDigest:canonicalCalculationDigest,manuscriptDigest:contentDigest,meaning:'Actual dependency bytes only; not Owner admission of this subject/body'},figureIds:[...FIGURES],publisherBoundary:'ORIGINAL_NODE_R33_COMPILER_REQUIRED_NO_WORKER_RENDER_ENGINE',publicationAccepted:false,customerDeliveryAccepted:false,providerCalls:0});
}
// Stage two consumes an existing original Publisher-owner handoff. It does not
// manufacture fullPublicationOwner or upgrade pending manuscript scope itself.
export async function receiveAstPaidPublisherSourceR6({draft,job,loadOwnerSource}={}){
 if(typeof loadOwnerSource!=='function')fail('AST_R6_ORIGINAL_PUBLISHER_OWNER_REQUIRED');
 const source=await loadOwnerSource({draft,job});
 if(!source||source.contentDigest!==draft?.source?.contentDigest||await sha256Stable(source.sections)!==await sha256Stable(draft.source.sections))fail('AST_R6_OWNER_SOURCE_CONTENT_CHANGED');
 const p=source.fullPublicationOwner,d=draft.dependencyDigests;
 if(p?.blueprintSHA256!==d.blueprintSHA256||p?.visualManifestSHA256!==d.visualManifestSHA256||p?.nativeCalculationDigest!==d.nativeCalculationDigest)fail('AST_R6_OWNER_SOURCE_DEPENDENCY_MISMATCH');
 requireFullPublicationOwnerR32('AST',source,job);
 await verifyCustomerReportSource({source,binding:{...Object.fromEntries(jobKeys.map(k=>[k,job[k]])),publicationVersion:draft.source.publicationVersion,locale:'bilingual'},requiredSectionIds:IDS,sourceFamily:'AST_NATIVE_CALCULATION'});
 return deepFreeze(structuredClone(source));
}
