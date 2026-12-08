import crypto from 'node:crypto';
import {adaptCanonicalHumanDesignChartToR3Facts,adaptNativeHumanDesignToR3Facts,HD_NATIVE_R3_SOURCE_VERSION,buildHumanDesignR3StructuralMap} from './human-design-r3-facts-adapter.js';
import {prioritizeHumanDesignR3WholeChart} from './human-design-r3-whole-chart-priority.js';
import {buildHumanDesignR3ProfessionalReadingIr} from './human-design-r3-reading-ir-v2.js';
import {editorializeHumanDesignR3Reading,assertNoHumanDesignR3EditorialLeaks} from './human-design-r3-customer-editorial.js';
import {buildHumanDesignR3RealityCompositionV2} from './human-design-r3-reality-composition-v2.js';
import {composeHumanDesignR3SingleChartRelationship} from './human-design-r3-relationship-composition.js';
import {inspectHumanDesignR3SensitiveOutput} from './human-design-r3-epistemic-boundary.js';
import {HD_R3_PRODUCTION_AUTHORITY} from './human-design-r3-production-authority.js';

export const HD_R3_PROFESSIONAL_PRODUCT_VERSION='PHI-OS-HD-PRO-R3-W23-W25-PROFESSIONAL-PRODUCT-v1.0.0';
const stable=v=>Array.isArray(v)?v.map(stable):v&&typeof v==='object'?Object.fromEntries(Object.keys(v).sort().map(k=>[k,stable(v[k])])):v;
const digest=v=>crypto.createHash('sha256').update(JSON.stringify(stable(v))).digest('hex').slice(0,24);
const zh=(en,zhHans)=>({en,zhHans});

function publishBoundarySections(editorial){
  return editorial.customerSections.map(section=>section.sectionId==='HD-R3-READING-13-SOURCES_BOUNDARIES'?Object.freeze({...section,boundarySummary:Object.freeze([
    zh('This reading uses the Human Design chart you supplied and confirmed; PHI OS did not calculate or rebuild the chart from birth data.','这份读取只使用你提供并确认的人类图；PHI OS 没有根据出生资料自行计算或重建图表。'),
    zh('The professional reading passed the R3 machine campaign, benchmark campaign and a new 24/24 human review before customer publication.','这份专业读取在客户发布前已通过 R3 机器 campaign、benchmark campaign 与新一轮 24/24 人工验收。'),
    zh('Advanced Variable/PHS material remains an optional observation layer, not medical, nutritional, therapeutic, financial, legal or mandatory advice.','高级 Variable/PHS 仍然只是可选观察层，不构成医疗、营养、治疗、财务、法律或强制建议。')
  ])}):section);
}

function limitUnconfirmedNetwork(priority,chart){
  if(chart.structure?.channels?.length)return priority;
  const tiers=['primaryFindings','secondaryFindings','contextualFindings','advancedDetails'];
  const rows=Object.fromEntries(tiers.map(tier=>[tier,Object.freeze((priority[tier]||[]).map(f=>
    (f.technicalRefs?.structureRefs||[]).some(ref=>String(ref).startsWith('DEFINITION.'))
      ?Object.freeze({...f,howStructuresCombine:zh('This uses the reported Definition classification only. The Center/Channel network has not been confirmed, so no structural cluster finding is made.','这里只使用图表报告的定义分类。中心／通道网络尚未确认，因此不作结构群组判断。'),whyThisAppears:zh('The confirmed source supplies a Definition label; it does not establish a verified network map.','已确认来源提供了定义标签，但尚未建立经过核对的网络图。')})
      :f))]));
  return Object.freeze({...priority,...rows,networkScope:'REPORTED_DEFINITION_ONLY',priorityDigest:digest({previous:priority.priorityDigest,...rows,networkScope:'REPORTED_DEFINITION_ONLY'})});
}

export function buildHumanDesignR3ProfessionalProduct(chart,{locale='en',intent=''}={}){
  const facts=adaptCanonicalHumanDesignChartToR3Facts(chart,{customerIntent:intent});
  const priority=limitUnconfirmedNetwork(prioritizeHumanDesignR3WholeChart(facts,{customerIntent:intent}),chart);
  const readingIr=buildHumanDesignR3ProfessionalReadingIr(facts,{priorityResult:priority});
  const editorial=editorializeHumanDesignR3Reading(facts,{readingIr});assertNoHumanDesignR3EditorialLeaks(editorial);
  const reality=buildHumanDesignR3RealityCompositionV2(facts,{priorityResult:priority});
  const relationship=composeHumanDesignR3SingleChartRelationship(facts,{priorityResult:priority});
  const sensitive=inspectHumanDesignR3SensitiveOutput({editorial:editorial.customerSections,reality:reality.questions,relationship:relationship.interpretations});
  if(!sensitive.passed)throw new Error('HD_R3_SENSITIVE_DOMAIN_BOUNDARY_FAILED');
  const structuralMap=buildHumanDesignR3StructuralMap(chart,facts);
  const customerSections=Object.freeze(publishBoundarySections(editorial));
  const seed={
    schemaVersion:HD_R3_PROFESSIONAL_PRODUCT_VERSION,
    activeCustomerReadingVersion:'HD_PRO_R3',
    chartDigest:chart.chartDigest,
    locale:locale==='zh-Hans'?'zh-Hans':'en',
    factsDigest:facts.factsDigest,
    priority:Object.freeze({primaryFindings:priority.primaryFindings,secondaryFindings:priority.secondaryFindings,contextualFindings:priority.contextualFindings,advancedDetails:priority.advancedDetails,counts:priority.counts,priorityDigest:priority.priorityDigest}),
    readingIr,
    customerReading:Object.freeze({customerSections,editorialDigest:editorial.editorialDigest,technicalTrace:editorial.technicalTrace}),
    structuralMap,
    realityComposition:reality,
    relationshipComposition:relationship,
    publicationDecision:Object.freeze({machineVerified:HD_R3_PRODUCTION_AUTHORITY.machineVerified,humanAccepted:HD_R3_PRODUCTION_AUTHORITY.humanAccepted,productionAdmitted:true,customerPublishable:HD_R3_PRODUCTION_AUTHORITY.customerPublicationAllowed,humanReviewEvidence:'HD-PRO-R3-W22-HUMAN-ACCEPTED-24-OF-24'}),
    boundaries:Object.freeze({customerSuppliedExternalContext:true,phiosCalculated:false,hdrPublicExecutionUsed:false,automaticVariableCalculationUsed:false,advancedVariableIsModifierOnly:true,dualChartRelationshipUsed:false,compatibilityScoreCreated:false,sensitiveDomainInspectionPassed:true,r2FallbackAvailable:true})
  };
  return Object.freeze({...seed,professionalProductDigest:digest(seed)});
}

// Native source successor is separate from legacy external-chart publication.
export const HD_NATIVE_R3_AUTHORITY=Object.freeze({version:'HD-NATIVE-R3-AUTHORITY-CANDIDATE-R1',authorityClass:'PHIOS_NATIVE_CALCULATION',sourceVersion:HD_NATIVE_R3_SOURCE_VERSION,externalAuthorityInherited:false,machineVerified:false,humanAccepted:false,customerPublicationAllowed:false,productionDispatchAllowed:false,precisionAccepted:false});
export function buildNativeHumanDesignR3ProfessionalProduct(input,{locale='en',intent=''}={}){
 if(intent)throw new TypeError('HD_NATIVE_REALITY_READING_AUTHORITY_REQUIRED');
 const {chart,facts}=adaptNativeHumanDesignToR3Facts(input),priority=prioritizeHumanDesignR3WholeChart(facts,{customerIntent:''});
 const original=buildHumanDesignR3ProfessionalReadingIr(facts,{priorityResult:priority}),ir=structuredClone(original);delete ir.readingIrDigest;
 for(const s of ir.sections){if(s.chartSummary){s.chartSummary.confirmedExternalChart=false;s.chartSummary.phiosCalculated=true;}
  if(s.sectionId==='HD-R3-READING-01-AT_A_GLANCE')s.customerNote=zh('This basic reading uses the current PHI OS calculation and existing interpretation sources.','这份基础读取使用当前PHI OS计算结果与既有解释依据。');
  if(s.sectionId==='HD-R3-READING-13-SOURCES_BOUNDARIES')s.boundarySummary=[zh('The values are results of the stated calculation version; known reference differences remain recorded.','数值属于所列计算版本的结果；已知参考差异仍予保留。'),zh('Unverified advanced fields remain unknown. Symbolic explanations do not establish lived facts or guaranteed outcomes.','未核实的高级字段保持未知；象征解释不证明现实经历或保证结果。')];
 }
 const readingIr=Object.freeze({...ir,sourceAuthority:HD_NATIVE_R3_AUTHORITY,readingIrDigest:digest(ir)}),editorial=editorializeHumanDesignR3Reading(facts,{readingIr});assertNoHumanDesignR3EditorialLeaks(editorial);
 if(!inspectHumanDesignR3SensitiveOutput({editorial:editorial.customerSections,reality:[],relationship:[]}).passed)throw new TypeError('HD_NATIVE_SENSITIVE_BOUNDARY_FAILED');
 const findings=[...priority.primaryFindings,...priority.secondaryFindings,...priority.contextualFindings,...priority.advancedDetails];
 const seed={schemaVersion:'HD-NATIVE-R3-PROFESSIONAL-CANDIDATE-R1',chartDigest:chart.chartDigest,locale:locale==='zh-Hans'?'zh-Hans':'en',facts,priority,readingIr,customerReading:editorial,structuralMap:buildHumanDesignR3StructuralMap(chart,facts),evidenceChain:findings.map(f=>({findingId:f.findingId,claimIds:f.technicalRefs?.claimIds||[],sourceRefs:f.technicalRefs?.sourceRefs||[],calculationOutputDigest:chart.chartDigest,sourceVersion:HD_NATIVE_R3_SOURCE_VERSION,authorityVersion:HD_NATIVE_R3_AUTHORITY.version})),publicationDecision:{machineVerified:false,humanAccepted:false,productionAdmitted:false,customerPublishable:false},boundaries:{authorityClass:'PHIOS_NATIVE_CALCULATION',customerSuppliedExternalContext:false,phiosCalculated:true,advancedPersonalValues:'UNKNOWN',externalAuthorityInherited:false,referenceFailuresClosed:0,paidOrRealityAuthorityGranted:false},providerCalls:0};
 return Object.freeze({...seed,professionalProductDigest:digest(seed)});
}
