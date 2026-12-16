import {isVerifiedWorldEvidenceSource} from '../_lib/world-country-evidence.js';
import {isVerifiedPublicKnowledgeFollowUp,isGeneralPublicKnowledgeQuestion} from '../_lib/client-knowledge-ask.js';
import {classifyPtrcIntent} from '../_lib/ptrc-ask-contract.js';
import {hmacHex} from '../commerce/commerce-crypto.js';
// Free public composition consumes the existing KIR gateway and the one shared
// cost ledger. It owns neither retrieval authority nor a second Ask/ledger.
import {createKirR2ModelGateway} from '../_lib/kir-r2-model-gateway.js';
import {safeSources,publicSourceUrl} from '../_lib/knowledge-source-eligibility.js';
import {createFreeAskMonthlyBudget,FREE_ASK_MONTHLY_POLICY} from '../provider-cost/free-ask-monthly-budget-r1.js';
import {freeAskModelAdmission,FREE_ASK_MODEL} from './ask-task-policy.js';

const clean=v=>String(v??'').normalize('NFKC').trim().replace(/\s+/g,' ');
const sha=async value=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(value)))).map(n=>n.toString(16).padStart(2,'0')).join('');
const stop=code=>{throw Object.assign(Error(code),{code});};
const publicKinds=/^(PUBLISHED_CANONICAL_ARTICLE|REGISTERED_FIGURE_SEMANTICS|REGISTERED_CONCEPT|PUBLIC_CONTEXT|CIVILIZATION_ATLAS_[A-Z_]+)$/;

const actors=new WeakMap();
const monthFormat=new Intl.DateTimeFormat('en-CA',{timeZone:FREE_ASK_MONTHLY_POLICY.timeZone,year:'numeric',month:'2-digit'});
function monthLabel(time){
 if(!Number.isSafeInteger(time)||time<0)stop('FREE_ASK_CLOCK_INVALID');
 const parts=monthFormat.formatToParts(new Date(time));
 return parts.find(p=>p.type==='year').value+'-'+parts.find(p=>p.type==='month').value;
}
function canonicalCloudflareAddress(value){
 if(typeof value!=='string'||value.length>45)return null;
 if(/^[0-9.]+$/.test(value)){
  const parts=value.split('.');
  return parts.length===4&&parts.every(p=>/^(0|[1-9][0-9]{0,2})$/.test(p)&&Number(p)<=255)?value:null;
 }
 if(!value.includes(':')||!/^[0-9a-f:.]+$/i.test(value))return null;
 try{return new URL('https://['+value+']/').hostname.toLowerCase();}catch{return null;}
}
export async function mintFreeAskTransportActor(context){
 const {request,env={}}=context||{};
 if(!freeAskModelAdmission(env)||!(request instanceof Request)||request.method!=='POST'||!request.cf?.colo||
    !/^[0-9a-f]{12,32}-[A-Z]{3}$/i.test(request.headers.get('cf-ray')||'')||request.headers.has('cf-worker'))return null;
 const url=new URL(request.url),secret=env.AUTH_SESSION_SECRET;
 if(!['/api/customer-contextual-ask','/api/world-question-explanation'].includes(url.pathname)||url.search||request.headers.get('origin')!==url.origin||
    typeof secret!=='string'||secret.length<32)return null;
 const address=canonicalCloudflareAddress(request.headers.get('cf-connecting-ip'));
 if(!address)return null;
 // The original edge request never travels with the body or reaches the ledger.
 const actorDigest=await hmacHex(secret,address,'FREE_ASK_EDGE_ACTOR_R2');
 const token=Object.freeze(Object.create(null));actors.set(token,actorDigest);return token;
}

export function freeAskPublicSources(bundle={}){
 return safeSources(bundle.sources).filter(s=>(publicKinds.test(s.sourceType)||isVerifiedWorldEvidenceSource(s))&&
  (s.sourceType==='PUBLISHED_CANONICAL_ARTICLE'||s.public===true||s.publiclyAccessible===true||['ADMITTED','ACTIVATED'].includes(s.currentAdmission||s.admissionStatus))&&
  !['BOOK-7','BOOK-8'].includes(s.bookCode||s.bookId)&&!s.wholeChapterCandidate&&
  s.private!==true&&s.isPrivate!==true&&!s.accountId&&!s.ownerAccountId&&!s.subjectId&&
  (!s.participant||s.participant==='PUBLIC')&&(!s.accessScope||s.accessScope==='PUBLIC')&&
  Boolean(publicSourceUrl(s.href||s.sourceUrl)));
}
export function freeAskOrganizationNeeded({question,locale,bundle={},projection={},coverageDecision={},sourceNativeAnswered=false}={}){
 if(sourceNativeAnswered||projection.answer?.generation?.sourceNativeExtractiveUnitConsumed||projection.answer?.epistemicReading)return false;
 if(coverageDecision.answerCompositionEligible!==true||bundle.normalization?.hints?.containsPersonalContextHint||!isGeneralPublicKnowledgeQuestion(question))return false;
 // Existing numeric facts and independent source-native answers remain direct.
 if(/多少|几成|股价|总资产|今天|今日|最新|当前|实时|\b(?:how (?:much|many)|price|total assets|when|date|today|latest|current|now|live)\b/i.test(question||''))return false;
 const intent=classifyPtrcIntent(question,locale||(/[\u3400-\u9fff]/u.test(question||'')?'zh-Hans':'en'));
 return ['EXPLAIN','COMPARE'].includes(intent)&&freeAskPublicSources(bundle).length>=2;
}

export async function createFreeAskPublicProvider({env={},question,locale='en',bundle={},projection={},coverageDecision={},sourceNativeAnswered=false,transportActor=null,publicFollowUpContext=null,clock=Date.now,fetcher=globalThis.fetch,budgetFactory=createFreeAskMonthlyBudget}={}){
 const actorDigest=actors.get(transportActor);
 if(!actorDigest)return null;
 const admission=freeAskModelAdmission(env,clock());
 if(!admission||!freeAskOrganizationNeeded({question,locale,bundle,projection,coverageDecision,sourceNativeAnswered}))return null;
 if(typeof env.OPENAI_API_KEY!=='string'||!env.OPENAI_API_KEY||await sha(env.OPENAI_API_KEY)!==admission.keySha256)return null;
 let reserveTime=null;
 let budget;try{budget=budgetFactory(env,{clock:()=>reserveTime??clock()});}catch{return null;}
 if(!budget||!['reserve','claim','settle','unknown','read'].every(k=>typeof budget[k]==='function'))return null;
 if(FREE_ASK_MONTHLY_POLICY.model!==FREE_ASK_MODEL||FREE_ASK_MONTHLY_POLICY.maximumMicroUSD!==10000000)return null;
 const publicSources=freeAskPublicSources(bundle),completeWorldSourceIds=new Set(publicSources.filter(isVerifiedWorldEvidenceSource).map(s=>s.sourceId));
 const admitted=publicSources.map(s=>({...s,text:clean(s.text)}));
 const byId=new Map(admitted.map(s=>[s.sourceId,s]));
 let attempted=false,invoked=false,usageState='NOT_INVOKED';
 const budgetedFetch=async(url,init={})=>{
  if(attempted)stop('FREE_ASK_NO_AUTOMATIC_RETRY');
  attempted=true;
  if(url!=='https://api.openai.com/v1/responses'||init.method!=='POST')stop('FREE_ASK_PROVIDER_ENDPOINT_INVALID');
  const original=JSON.parse(init.body||'null');
  if(!original||original.model!==FREE_ASK_MODEL||original.store!==false||original.tools?.length||original.reasoning?.effort!=='none')stop('FREE_ASK_REQUEST_NOT_ADMITTED');
  if(Object.keys(original).some(k=>!['model','store','reasoning','input','max_output_tokens','tools','service_tier','stream'].includes(k)))stop('FREE_ASK_EXTRA_PROVIDER_OPTION_DENIED');
  if(!Array.isArray(original.input)||original.input.length!==2||original.input[0]?.role!=='system'||original.input[1]?.role!=='user'||original.input.some(m=>typeof m.content!=='string'))stop('FREE_ASK_INPUT_NOT_ADMITTED');
  const body={...original,model:FREE_ASK_MODEL,store:false,reasoning:{effort:'none'},max_output_tokens:1024,tools:[],service_tier:'default',stream:false};
  const currentAdmission=freeAskModelAdmission(env,clock());
  if(!currentAdmission||currentAdmission.deploymentSha!==admission.deploymentSha||currentAdmission.keySha256!==admission.keySha256||await sha(env.OPENAI_API_KEY)!==admission.keySha256)stop('FREE_ASK_CURRENT_ADMISSION_REQUIRED');
  // UTF-8 bytes upper-bound ordinary text tokens; reserve additional framing.
  if(new TextEncoder().encode(JSON.stringify(body.input)).length+1024>8192)stop('FREE_ASK_INPUT_BOUND_EXCEEDED');
  const contextDigest=await sha(JSON.stringify({version:FREE_ASK_MONTHLY_POLICY.version,release:admission.deploymentSha,body}));
  const legacyActor=await sha('FREE_ASK_GLOBAL_ANONYMOUS_R1');
  const legacyId={requestId:'FASK_R1:'+await sha(contextDigest+':'+legacyActor),contextDigest,actorDigest:legacyActor};
  const month=monthLabel(clock()), prior=await budget.read(legacyId);
  if(prior?.month===month)stop('FREE_ASK_ALREADY_RESERVED_OR_EXECUTED');
  const identity={requestId:'FASK_R2:'+month+':'+await sha(contextDigest+':'+actorDigest),contextDigest,actorDigest};
  const now=clock();
  if(monthLabel(now)!==month)stop('FREE_ASK_MONTH_CHANGED_BEFORE_CALL');
  reserveTime=now;
  try{
   const reserved=await budget.reserve({...identity,inputTokenBound:8192,outputTokenLimit:1024});
   if(reserved?.month!==month)stop('FREE_ASK_RESERVATION_MONTH_MISMATCH');
  }finally{reserveTime=null;}
  if(monthLabel(clock())!==month)stop('FREE_ASK_MONTH_CHANGED_BEFORE_CALL');
  const claim=await budget.claim(identity);
  if(claim?.mayInvoke!==true||!claim.claimToken)stop('FREE_ASK_ALREADY_RESERVED_OR_EXECUTED');
  const binding={...identity,claimToken:claim.claimToken};
  usageState='CLAIMED';
  try{
   if(monthLabel(clock())!==month)stop('FREE_ASK_MONTH_CHANGED_BEFORE_CALL');
   const dispatchAdmission=freeAskModelAdmission(env,clock());
   if(!dispatchAdmission||dispatchAdmission.deploymentSha!==admission.deploymentSha||dispatchAdmission.keySha256!==admission.keySha256||await sha(env.OPENAI_API_KEY)!==admission.keySha256)stop('FREE_ASK_CURRENT_ADMISSION_REQUIRED');
   invoked=true;
   const response=await fetcher(url,{method:'POST',headers:init.headers,body:JSON.stringify(body),redirect:'error',signal:AbortSignal.timeout(45000)});
   let data;try{data=await response.clone().json();}catch{stop('FREE_ASK_PROVIDER_RESPONSE_UNREADABLE');}
   const settled=await budget.settle({...binding,usage:data.usage,model:data.service_tier&&data.service_tier!=='default'?'UNADMITTED_SERVICE_TIER':data.model,providerRequestId:data.id||null});
   usageState=settled?.state||'USAGE_UNKNOWN';
   if(settled?.state!=='METERED'||!response.ok||data.status!=='completed')stop('FREE_ASK_USAGE_OR_RESPONSE_NOT_COMPLETE');
   return response;
  }catch(error){if(usageState==='CLAIMED')usageState='USAGE_UNKNOWN';try{await budget.unknown(binding);}catch{/* Existing RESERVED/UNKNOWN liability is never released here. */}throw error;}
 };
 // Force the existing gateway; never enter its alternate-provider or model-upgrade routing.
 const gateway=createKirR2ModelGateway({env:{OPENAI_API_KEY:env.OPENAI_API_KEY,PHIOS_KIR_R2_OPENAI_MODEL:FREE_ASK_MODEL},fetcher:budgetedFetch,forceProvider:'OPENAI_LUNA'});
 const provider=async({payload={}}={})=>{
  const rows=[...(payload.evidencePack?.primaryEvidence||[]),...(payload.evidencePack?.supportingEvidence||[])];
  // Ranked background must not remove the other country or period from the
  // requested comparison. The original full-wire token/cost guard still runs.
  const selected=[...new Map([...admitted.filter(s=>completeWorldSourceIds.has(s.sourceId)),...rows.filter(r=>{const trusted=byId.get(r.sourceId);return trusted&&clean(r.text).length>=6&&trusted.text.includes(clean(r.text));}).map(r=>byId.get(r.sourceId))].map(s=>[s.sourceId,s])).values()];
  if(selected.length<2)stop('FREE_ASK_INSUFFICIENT_ADMITTED_PUBLIC_EVIDENCE');
  // No private allowedContext or unverified profile expansion reaches the model.
  return gateway({model:'LUNA',payload:{question,locale,...(isVerifiedPublicKnowledgeFollowUp(publicFollowUpContext)?{publicConversation:{previousQuestion:publicFollowUpContext.question}}:{}),evidencePack:{primaryEvidence:selected.slice(0,2),supportingEvidence:selected.slice(2)},allowedContext:null,answerContract:{questionType:payload.answerContract?.questionType||'OTHER'}}});
 };
 Object.defineProperty(provider,'freeAskReceipt',{value:()=>Object.freeze({providerCalls:invoked?1:0,providerInvoked:invoked,model:invoked?FREE_ASK_MODEL:null,usageState})});
 return provider;
}
