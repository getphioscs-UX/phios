import {createHash} from 'node:crypto';
import {HD_R3_RUNTIME_SOURCE_INDEX as INDEX} from '../../external-profile/human-design-r3-runtime-source-index.js';
import {HD_R3_PRODUCTION_AUTHORITY as PUBLISHED} from '../../external-profile/human-design-r3-production-authority.js';
import {TYPE_RULES} from '../../external-profile/hd-intake-reconciliation.js';
import C0 from '../../../content/customer-experience-rebuild/hd-pro-r2/hd-pro-r3/semantics/HD-PRO-R3-W4-type-professional-meaning-corpus-v1.json';
import C1 from '../../../content/customer-experience-rebuild/hd-pro-r2/hd-pro-r3/semantics/HD-PRO-R3-W5-authority-professional-meaning-corpus-v1.json';
import C2 from '../../../content/customer-experience-rebuild/hd-pro-r2/hd-pro-r3/semantics/HD-PRO-R3-W6-profile-professional-meaning-corpus-v1.json';
import C3 from '../../../content/customer-experience-rebuild/hd-pro-r2/hd-pro-r3/semantics/HD-PRO-R3-W7-center-professional-meaning-corpus-v1.json';
import C4 from '../../../content/customer-experience-rebuild/hd-pro-r2/hd-pro-r3/semantics/HD-PRO-R3-W8-channel-professional-meaning-corpus-v1.json';
import C5 from '../../../content/customer-experience-rebuild/hd-pro-r2/hd-pro-r3/semantics/HD-PRO-R3-W9-gate-professional-meaning-corpus-v1.json';
import C6 from '../../../content/customer-experience-rebuild/hd-pro-r2/hd-pro-r3/semantics/HD-PRO-R3-W10-definition-integration-corpus-v1.json';

const CORPORA=[{value:C0,metadata:{"path":"content/customer-experience-rebuild/hd-pro-r2/hd-pro-r3/semantics/HD-PRO-R3-W4-type-professional-meaning-corpus-v1.json","sha256":"10d299b30fe25b408b7ba39842dca160b2e349fb372a7c4f6e97387a97975e98","canonicalSHA256":"819e72649b84a2ef5e7dc78c011b50b1b7a9f25add9c1698af8294f7c751ec8a","schemaVersion":"PHI-OS-HD-PRO-R3-W4-TYPE-PROFESSIONAL-MEANING-CORPUS-v1.0.0"}},{value:C1,metadata:{"path":"content/customer-experience-rebuild/hd-pro-r2/hd-pro-r3/semantics/HD-PRO-R3-W5-authority-professional-meaning-corpus-v1.json","sha256":"1971aaadbc5acfde4468461a04b7faea5c5f748e7e77a11e9e07c4aa7060474c","canonicalSHA256":"249afda0c1e6b588b8d1707665960a2d25458d896499565ef0c4774f28d28c6b","schemaVersion":"PHI-OS-HD-PRO-R3-W5-AUTHORITY-PROFESSIONAL-MEANING-CORPUS-v1.0.0"}},{value:C2,metadata:{"path":"content/customer-experience-rebuild/hd-pro-r2/hd-pro-r3/semantics/HD-PRO-R3-W6-profile-professional-meaning-corpus-v1.json","sha256":"6102de0bf793e037ad3f9e8e502d14a4692d60916b63362f9f5536e582f5bd89","canonicalSHA256":"1bb054ae5dee5d1c7a6f249fc3bf071726bbcbc5e0cf596698d763588e599b67","schemaVersion":"PHI-OS-HD-PRO-R3-W6-PROFILE-PROFESSIONAL-MEANING-CORPUS-v1.0.0"}},{value:C3,metadata:{"path":"content/customer-experience-rebuild/hd-pro-r2/hd-pro-r3/semantics/HD-PRO-R3-W7-center-professional-meaning-corpus-v1.json","sha256":"ea49b43e15acc59d7c960e19af4841562f6e6cd9a601887d527be04deebbd145","canonicalSHA256":"bbab980a783d69affd6268c9de01788d88e2207f2385368b812688278fc231ec","schemaVersion":"PHI-OS-HD-PRO-R3-W7-CENTER-PROFESSIONAL-MEANING-CORPUS-v1.0.0"}},{value:C4,metadata:{"path":"content/customer-experience-rebuild/hd-pro-r2/hd-pro-r3/semantics/HD-PRO-R3-W8-channel-professional-meaning-corpus-v1.json","sha256":"3394482e8cb366f826ea64ca9998be64f895fe84167d2ebb4ba75a5ea405cc3e","canonicalSHA256":"605625087679e33e74a5292a09e664978dc5f8de96aeb1b1b34c4a4fc206b0d6","schemaVersion":"PHI-OS-HD-PRO-R3-W8-CHANNEL-PROFESSIONAL-MEANING-CORPUS-v1.0.0"}},{value:C5,metadata:{"path":"content/customer-experience-rebuild/hd-pro-r2/hd-pro-r3/semantics/HD-PRO-R3-W9-gate-professional-meaning-corpus-v1.json","sha256":"62c10673466df67677854644a367911aec0d198a7894b906a7e27271f029ca00","canonicalSHA256":"d54eae49de364e27f7ed09f9cb1c5b259fe7d528e16dde7a6674739c4f4ed349","schemaVersion":"PHI-OS-HD-PRO-R3-W9-GATE-PROFESSIONAL-MEANING-CORPUS-v1.0.0"}},{value:C6,metadata:{"path":"content/customer-experience-rebuild/hd-pro-r2/hd-pro-r3/semantics/HD-PRO-R3-W10-definition-integration-corpus-v1.json","sha256":"1210c8a11068617646009d1933ca9669e2913893a3e786e82038a90519780367","canonicalSHA256":"bb89de5f5c1815e404e312c72067195302cf27737afc2f8d1bae666a7c24860a","schemaVersion":"PHI-OS-HD-PRO-R3-W10-DEFINITION-INTEGRATION-CORPUS-v1.0.0"}}];

export const HD_BASIC_REFERENCE_SCOPE='GENERAL_SYMBOLIC_TERM_REFERENCE_FROM_EXISTING_PUBLISHED_AUTHOR_SOURCE';
export const HD_BASIC_REFERENCE_VERSION='HD-NATIVE-FREE-TERM-REFERENCE-20261203-R1';
const own=o=>o&&Object.getPrototypeOf(o)===Object.prototype;
const sourceHash=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex');
const definitionMap={SINGLE_DEFINITION:'SINGLE',SPLIT_DEFINITION:'SPLIT',TRIPLE_SPLIT_DEFINITION:'TRIPLE_SPLIT',QUADRUPLE_SPLIT_DEFINITION:'QUAD_SPLIT',NO_DEFINITION:'NO_DEFINITION'};
const pair=x=>[...x].sort((a,b)=>a-b).join('-');
const trusted=CORPORA.map(c=>sourceHash(c.value)===c.metadata.canonicalSHA256);
function unknown(field,value,reason){return{field,value,status:'UNKNOWN',reason,text:null,sourceRefs:[],scope:HD_BASIC_REFERENCE_SCOPE};}
function entry(field,value,index,u,corpus,property,locale){
 if(!trusted[corpus]||!PUBLISHED.customerPublicationAllowed||PUBLISHED.lifecycle!=='CUSTOMER_PUBLISHED')return unknown(field,value,'PUBLISHED_SOURCE_VERSION_UNAVAILABLE');
 if(!index||!u||u.semanticAdmissionStatus!=='SEMANTIC_ADMITTED'||!String(u.semanticOwnerId).startsWith('human_design.'))return unknown(field,value,'EXACT_ADMITTED_RECORD_UNAVAILABLE');
 const refs=u.sourceRefs||[],trace=u.sourceTrace||{};
 const ownerRef=refs.some(r=>r.startsWith('HD-UA-')&&(index.sourceRefs||[]).includes(r));
 const textHash=trace.sourceTextSha256||trace.primarySourceTextSha256;
 if(!ownerRef||!/^([a-f0-9]{64})$/.test(textHash||''))return unknown(field,value,'AUTHOR_SOURCE_TRACE_UNAVAILABLE');
 const text=property.split('.').reduce((a,k)=>a?.[k],u)?.[locale==='zh-Hans'?'zhHans':'en'];
 const label=(index.label||index.identity)?.[locale==='zh-Hans'?'zhHans':'en'];
 if(typeof text!=='string'||!text.trim()||typeof label!=='string')return unknown(field,value,'EXACT_LANGUAGE_REFERENCE_UNAVAILABLE');
 return{field,value,status:'AVAILABLE',term:label,text,scope:HD_BASIC_REFERENCE_SCOPE,sourceOwner:u.semanticOwnerId,meaningUnitId:u.meaningUnitId,sourceRefs:refs,sourceTextSHA256:textHash,property,sourceLanguage:locale,sourceVersion:CORPORA[corpus].metadata.schemaVersion,sourceFile:CORPORA[corpus].metadata.path,sourceFileSHA256:CORPORA[corpus].metadata.sha256,usageVersion:HD_BASIC_REFERENCE_VERSION,calculationAuthorityInherited:false,personalRealityConclusion:false};
}
export function buildHdBasicSourceReferences(chart,{locale='en'}={}){
 if(!['en','zh-Hans'].includes(locale))throw Error('HD_BASIC_REFERENCE_LANGUAGE_UNSUPPORTED');
 if(!own(chart))throw Error('HD_BASIC_REFERENCE_CHART_REQUIRED');
 const rows=[],type=INDEX.types[chart.typeCode],typeUnit=C0.meaningUnits.find(u=>u.canonicalType===chart.typeCode);
 rows.push(entry('type',chart.typeCode,type,typeUnit,0,'customerBoundary',locale));
 if(type&&TYPE_RULES[chart.type]?.[0]===chart.strategy)rows.push(entry('strategy',chart.strategy,type,typeUnit,0,'requiredLayers.engagementPattern',locale));else rows.push(unknown('strategy',chart.strategy,'TYPE_STRATEGY_BINDING_MISMATCH'));
 rows.push(entry('authority',chart.authority,INDEX.authorities[chart.authority],C1.meaningUnits.find(u=>u.canonicalAuthority===chart.authority),1,'requiredLayers.decisionProcess',locale));
 // Profile dictionary boundary is general role terminology, not a claim of personal talent/history.
 rows.push(entry('profile',chart.profile,INDEX.profiles[chart.profile],C2.meaningUnits.find(u=>u.canonicalProfile===chart.profile),2,'customerBoundary',locale));
 const definition=definitionMap[chart.definition];rows.push(entry('definition',chart.definition,INDEX.definitions[definition],C6.meaningUnits.find(u=>u.definition===definition),6,'structuralTopology',locale));
 const centers=[...new Set([...(chart.definedCenters||[]),...(chart.undefinedCenters||[])])];
 for(const center of centers){const units=C3.meaningUnits.filter(u=>u.canonicalCenter===center);const sameFunction=units.length===3&&new Set(units.map(u=>JSON.stringify(u.requiredLayers?.centerFunction))).size===1;const u=units.find(u=>u.centerState==='DEFINED');const row=sameFunction?entry('center',center,INDEX.centers[center+'.DEFINED'],u,3,'requiredLayers.centerFunction',locale):unknown('center',center,'COMMON_CENTER_TERM_UNAVAILABLE');if(row.status==='AVAILABLE'){row.sourceTerm=row.term;row.term=row.term.split(/[｜|]/)[0].trim();row.commonAcrossMeaningUnits=units.map(x=>x.meaningUnitId);row.centerStateInference=false;}rows.push(row);}
 for(const c of chart.channels||[]){const gates=c?.gates;if(!Array.isArray(gates)||gates.length!==2){rows.push(unknown('channel',null,'CHANNEL_INPUT_INVALID'));continue;}const u=C4.meaningUnits.find(u=>pair([u.gateA,u.gateB])===pair(gates));rows.push(entry('channel',pair(gates),u&&INDEX.channels[u.channelId],u,4,'structuralTheme',locale));}
 for(const gate of chart.gates||[]){const u=C5.meaningUnits.find(u=>u.gate===gate);rows.push(entry('gate',gate,INDEX.gates[gate],u,5,'coreSemanticField',locale));}
 return{version:HD_BASIC_REFERENCE_VERSION,scope:HD_BASIC_REFERENCE_SCOPE,locale,entries:rows,sourceOwnerContinuity:'Existing human_design source owners and original source records; new narrow use scope only',publishedSemanticAuthority:PUBLISHED.schemaVersion,externalChartCalculationAuthorityInherited:false,customerReality:false,fullPublication:false,reportEntitlement:false,Full17:false,Cross:false};
}
