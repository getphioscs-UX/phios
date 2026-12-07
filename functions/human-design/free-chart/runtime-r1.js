import {buildHdBasicSourceReferences} from './basic-source-reference-r1.js';
import {calculateInternalChartPreview} from '../../external-profile/hd-internal-chart-candidate.js';
import {resolveReportObservationTime} from '../../method-production-activation/report-observation-time.js';
export const HD_FREE_BASIC_VERSION='HD-FREE-BASIC-WORKER-CANDIDATE-R2';
const H={'content-type':'application/json; charset=utf-8','cache-control':'private, no-store','x-content-type-options':'nosniff','referrer-policy':'no-referrer'},json=(body,status=200)=>new Response(JSON.stringify(body),{status,headers:H});
const BASIC_CLIENT_GEOMETRY=Object.freeze({"version":"HD-FREE-BASIC-GEOMETRY-R1","assetPath":"/assets/customer-ui/media/hd-free-chart/basic-geometry-r1.json","assetSHA256":"dee7e78c90fd962548ce29cb11c7841000d09e0d73575e52e987d17ebd45d0ea","sourceGeometrySHA256":"149b1cb19756e753ae9e6e2bb98145fe9098f60841ca880891ad270ea2ae1d5a","scope":"BASIC_CLIENT_STRUCTURAL_PROJECTION","serverSvgIncluded":false,"lineToneIncluded":false,"personalityDesignLayersIncluded":false});
const fields=['type','strategy','authority','profile','definition','definedCenters','undefinedCenters','channels','gates'];
const allowed=['birthDate','birthTime','placeRef','locale','consent'];
async function limitedBody(request){const reader=request.body?.getReader();if(!reader)return '';const chunks=[];let bytes=0;for(;;){const {value,done}=await reader.read();if(done)break;bytes+=value.byteLength;if(bytes>4096){void reader.cancel();throw Error('HD_FREE_REQUEST_TOO_LARGE');}chunks.push(value);}const buffer=new Uint8Array(bytes);let n=0;for(const c of chunks){buffer.set(c,n);n+=c.length;}return new TextDecoder('utf-8',{fatal:true}).decode(buffer);}
export function hdFreeBasicCapability(env={}){
 const mode=env.PHIOS_D1_MAINTENANCE_MODE||'OFF';
 return env.PHIOS_HD_FREE_CHART_BASIC_ALLOWED==='true'&&['local','qa'].includes(env.PHIOS_ENVIRONMENT)&&['OFF','READ_ONLY'].includes(mode)&&(mode!=='READ_ONLY'||typeof env.RUNTIME_DB?.prepare==='function')&&(!env.PHIOS_GEOCODING_LOOKUP_ENDPOINT||env.PHIOS_GEOCODING_LOOKUP_ENDPOINT==='https://nominatim.openstreetmap.org/lookup')&&(!env.PHIOS_TIMEZONE_ENDPOINT||env.PHIOS_TIMEZONE_ENDPOINT==='https://timeapi.io/api/TimeZone/coordinate');
}
export function isHdFreeBasicRequest(x){
 if(!x||typeof x!=='object'||Array.isArray(x)||Object.keys(x).some(k=>!allowed.includes(k))||x.consent!==true||!['en','zh-Hans'].includes(x.locale)||!/^\d{4}-\d{2}-\d{2}$/.test(x.birthDate||'')||!/^([01]\d|2[0-3]):[0-5]\d(?::[0-5]\d)?$/.test(x.birthTime||'')||typeof x.placeRef!=='string'||!/^\s*[NWR]\d+\s*$/i.test(x.placeRef)||x.placeRef.length>64)return false;
 const date=new Date(x.birthDate+'T00:00:00Z');return Number.isFinite(+date)&&date.toISOString().slice(0,10)===x.birthDate;
}
function basicResult(preview){
 const c=preview?.chart;
 if(!c?.type||!c.strategy||!c.authority||!c.profile?.profileCode||!c.definition?.definitionCode||c.activations?.length!==26||!Array.isArray(c.channels)||!Array.isArray(c.definedCenters)||!Array.isArray(c.undefinedCenters))throw Error('HD_BASIC_RESULT_INCOMPLETE');
 const gates=[...new Set(c.activations.map(a=>a.gate))].sort((a,b)=>a-b);if(gates.some(g=>!Number.isInteger(g)||g<1||g>64))throw Error('HD_BASIC_RESULT_INCOMPLETE');
 return{positions:projectHdFreeBasicPositions(c.activations),type:c.type,typeCode:c.typeCode,strategy:c.strategy,authority:c.authority,profile:c.profile.profileCode,definition:c.definition.definitionCode,definedCenters:[...c.definedCenters],undefinedCenters:[...c.undefinedCenters],channels:c.channels.map(ch=>({gates:[...ch.gates]})),gates};
}
// Existing calculation only. No Account, report, source-copy, snapshot or save
// dependency. Location is a trusted server resolver; request JSON cannot inject it.
export function createFreeChartCandidateHandler({resolvePlace,calculate=calculateInternalChartPreview,privateEphemerisCapability}={}){
 return async context=>{
  const request=context.request,url=new URL(request.url),enabled=hdFreeBasicCapability(context.env);
  if(request.method==='GET')return json({ok:true,version:HD_FREE_BASIC_VERSION,runAllowed:enabled,scope:'ISOLATED_BASIC_CALCULATION_CANDIDATE',fields,geometryAvailable:enabled,basicClientGeometry:enabled?BASIC_CLIENT_GEOMETRY:null,advancedFieldsIncluded:false,publicRelease:false,reportEntitlementCreated:false});
  if(request.method!=='POST')return json({ok:false,error:'HD_FREE_METHOD_NOT_ALLOWED'},405);
  if(!enabled)return json({ok:false,error:'HD_FREE_CHART_NOT_ENABLED',runAllowed:false},403);
  if(url.search||request.headers.get('origin')!==url.origin||request.headers.get('sec-fetch-site')&&request.headers.get('sec-fetch-site')!=='same-origin')return json({ok:false,error:'HD_FREE_ORIGIN_REJECTED'},403);
  if(request.headers.get('content-type')?.split(';')[0].trim().toLowerCase()!=='application/json')return json({ok:false,error:'HD_FREE_JSON_REQUIRED'},415);
  const declared=request.headers.get('content-length');if(declared&&(!/^\d+$/.test(declared)||Number(declared)>4096))return json({ok:false,error:'HD_FREE_REQUEST_TOO_LARGE'},413);
  let x;try{x=JSON.parse(await limitedBody(request));}catch(e){return e.message==='HD_FREE_REQUEST_TOO_LARGE'?json({ok:false,error:'HD_FREE_REQUEST_TOO_LARGE'},413):json({ok:false,error:'HD_FREE_INVALID_JSON'},400);}
  if(!isHdFreeBasicRequest(x))return json({ok:false,error:'HD_FREE_INPUT_REJECTED'},422);
  try{
   if(context.env.PHIOS_HD_PRIVATE_DE440_ALLOWED==='true'&&privateEphemerisCapability===undefined)throw Error('HD_PRIVATE_EPHEMERIS_CAPABILITY_REQUIRED');
   if(typeof resolvePlace!=='function')throw Error('HD_FREE_LOCATION_RESOLVER_UNAVAILABLE');
   const place=await resolvePlace(x.placeRef,{birthDate:x.birthDate,birthTime:x.birthTime,locale:x.locale,env:context.env});
   if(!place?.timezone?.iana||!Number.isFinite(place.latitude)||!Number.isFinite(place.longitude))throw Error('HD_FREE_LOCATION_UNRESOLVED');
   // The provider's guessed offset is intentionally NOT supplied as utcOffset:
   // a DST fold must not be silently disambiguated by that automatic guess.
   const time=resolveReportObservationTime({mode:'CUSTOM',generatedAt:new Date().toISOString(),customerTimezone:place.timezone.iana,requestedTarget:{localDate:x.birthDate,localTime:x.birthTime,timezone:place.timezone.iana}});
   const input={inputVersion:'MCD-3-CANONICAL-BIRTH-INPUT-v1.0.0',birthDate:time.localDate,birthTime:time.localTime,birthPlace:{displayName:place.displayName,countryCode:place.countryCode,latitude:place.latitude,longitude:place.longitude},timezone:{iana:time.timezone,utcOffsetAtBirth:time.utcOffset,source:'GOVERNED_RESOLUTION',confidence:'HIGH'},timeAccuracy:'EXACT',locale:x.locale,consent:{recordId:'HD-EPHEMERAL-FREE-REQUEST',granted:true,hdrInternalValidation:true,persistence:'NONE'}};
   const preview=await calculate(input,...(privateEphemerisCapability!==undefined?[{privateEphemerisCapability,serverEnvironment:context.env}]:[])),chart=basicResult(preview);
   const basicTermReferences={byLocale:{en:buildHdBasicSourceReferences(chart,{locale:'en'}),'zh-Hans':buildHdBasicSourceReferences(chart,{locale:'zh-Hans'})}};
   return json({ok:true,version:HD_FREE_BASIC_VERSION,scope:'ISOLATED_BASIC_CALCULATION_CANDIDATE',locale:x.locale,basicClientGeometry:BASIC_CLIENT_GEOMETRY,basicTermReferences,chart,time:{instantUTC:time.instant,iana:time.timezone,utcOffset:time.utcOffset},source:{authorityClass:'PHIOS_NATIVE_CALCULATION',calculationVersion:preview.version,chartDigest:preview.chartDigest,designInstantUTC:preview.designInstantUTC},advanced:Object.fromEntries(['lineDetail','color','tone','base','variable','determination','environment','cognition','motivation','trajectory','namedCross'].map(k=>[k,null])),boundaries:{existingReferenceDiscrepancies:4,referenceFailuresClosed:0,globalReferenceAccuracyPassed:false,venusLineIncluded:false,advancedFieldsIncluded:false,geometryAvailable:true,customerInterpretationIncluded:false,rawWorkbookTextIncluded:false,publishedGeneralTermQuotesIncluded:Object.values(basicTermReferences.byLocale).some(r=>r.entries.some(e=>e.status==='AVAILABLE'&&typeof e.text==='string')),publishedTermReferenceScope:'GENERAL_SYMBOLIC_TERM_REFERENCE_FROM_EXISTING_PUBLISHED_AUTHOR_SOURCE',fullPersonalisedNarrativeIncluded:false,personalRealityInferenceIncluded:false,workbookProseIncluded:false,workbookProseFieldMeaning:'RAW_WORKBOOK_TEXT_ONLY_NOT_PUBLISHED_GENERAL_TERM_QUOTES',customerInterpretationFieldMeaning:'FULL_PERSONALISED_READING_ONLY',realSituationInference:false,persisted:false,reportEntitlementCreated:false,paidProviderCalls:0,publicRelease:false}});
  }catch(e){
   const code=String(e.code||e.message||'');
   if(code==='CUSTOM_OBSERVATION_TIME_AMBIGUOUS')return json({ok:false,error:'HD_BIRTH_LOCAL_TIME_AMBIGUOUS'},409);
   if(code==='CUSTOM_OBSERVATION_TIME_NONEXISTENT')return json({ok:false,error:'HD_BIRTH_LOCAL_TIME_UNRESOLVED'},422);
   if(code==='CUSTOM_OBSERVATION_TIME_INVALID'||code==='CUSTOM_OBSERVATION_TIME_REQUIRED')return json({ok:false,error:'HD_BIRTH_LOCAL_TIME_INVALID'},422);
   return json({ok:false,error:'HD_FREE_CALCULATION_UNAVAILABLE',retryAutomatically:false},503);
  }
 };
}

// Same calculation's basic Gate positions only. No Line/Tone/Variable output.
export function projectHdFreeBasicPositions(activations){
 const bodies=['SUN','EARTH','MOON','MERCURY','VENUS','MARS','JUPITER','SATURN','URANUS','NEPTUNE','PLUTO','NORTH_NODE','SOUTH_NODE'];
 if(!Array.isArray(activations)||activations.length!==26)throw Error('HD_BASIC_POSITION_SET_INCOMPLETE');
 const result=[];
 for(const layer of ['PERSONALITY','DESIGN'])for(const bodyCode of bodies){
  const found=activations.filter(a=>a.layer===layer&&a.bodyCode===bodyCode);
  if(found.length!==1||found[0].status!=='CALCULATED'||!Number.isInteger(found[0].gate)||found[0].gate<1||found[0].gate>64)throw Error('HD_BASIC_POSITION_IDENTITY_INVALID');
  const instantUTC=found[0].instantUTC;if(typeof instantUTC!=='string'||!Number.isFinite(Date.parse(instantUTC)))throw Error('HD_BASIC_POSITION_INSTANT_INVALID');
  result.push({layer,bodyCode,gate:found[0].gate,instantUTC});
 }
 const P=result.filter(x=>x.layer==='PERSONALITY'),D=result.filter(x=>x.layer==='DESIGN');
 if(new Set(P.map(x=>x.instantUTC)).size!==1||new Set(D.map(x=>x.instantUTC)).size!==1||Date.parse(D[0].instantUTC)>=Date.parse(P[0].instantUTC))throw Error('HD_BASIC_POSITION_INSTANT_MISMATCH');
 return result;
}
