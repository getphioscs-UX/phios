import fs from'node:fs';import path from'node:path';import{createHash}from'node:crypto';import assert from'node:assert/strict';import{DatabaseSync}from'node:sqlite';import{createSqliteD1Adapter}from'../scripts/runtime-migration-loader.mjs';import{onRequestPost as world}from'../functions/api/world-question-explanation.js';import{onRequestPost as ask}from'../functions/api/customer-contextual-ask.js';
import {worldPublicAuditPredecessor} from './lib/world-public-exact-audit-input-r1.mjs';
import {mock} from 'node:test';
// Replay the recorded source-check window without changing a snapshot, its
// timestamp or the live 168-hour policy. Exercise the stale gate separately.
const pointer=JSON.parse(fs.readFileSync('content/world/world-country-public-evidence-current.json'));
const refresh=JSON.parse(fs.readFileSync('content/world/world-country-refresh-status.json'));
const checkedAt=Date.parse(refresh.activeSourceVersion===pointer.sourceVersion&&['SUCCESS','PARTIAL_SUCCESS'].includes(refresh.status)?refresh.checkedAt:pointer.lastSuccessfulSourceCheckAt);
assert(Number.isFinite(checkedAt)&&checkedAt<=Date.now());
mock.timers.enable({apis:['Date'],now:checkedAt+60000});
const O=process.env.WORLD_GLOBAL_OUTPUT||'.tmp/world-complete-evidence-regression',W=process.cwd(),head='a'.repeat(40),sha=x=>createHash('sha256').update(x).digest('hex'),key='SYNTHETIC_WIRE_ONLY_NOT_A_REAL_API_KEY',now=Date.now();
const physical=fs.readFileSync('functions/_lib/knowledge-answer-composition.js'),archived=worldPublicAuditPredecessor('functions/_lib/knowledge-answer-composition.js',physical);
assert.equal(sha(archived),'311e356f4036e98987c33b922f930df93574d1dcc643a3a01e1bea220fff8420');
assert.equal(worldPublicAuditPredecessor('functions/_lib/knowledge-answer-composition.js',Buffer.from('unknown')).toString(),'unknown');
assert.throws(()=>worldPublicAuditPredecessor('functions/_lib/knowledge-answer-composition.js',physical,{readPhysical:()=>Buffer.from('unknown')}));
const cases=[
 {id:'WQ-ZH-1',locale:'zh-Hans',question:'比较马来西亚与新加坡2023年的总人口、互联网使用及城市人口比例，解释这些指标能说明什么及不能证明什么。'},
 {id:'WQ-EN-1',locale:'en',question:'Compare Brazil and Mexico total population, internet use and urban population in 2023. Explain the limits of drawing conclusions from these measures.'},
 {id:'WQ-ZH-3',locale:'zh-Hans',question:'比较印度和印度尼西亚2023年的城市人口比例、电力可及人口比和互联网使用，解释这些指标之间能建立的条件关系。'},
 {id:'WQ-EN-3',locale:'en',question:'Compare Kenya and Nigeria urban population, access to electricity and internet use in 2023. Explain what can and cannot be inferred about opportunity.'}
];
const rows=[],prior=new Map();fs.mkdirSync(O+'/live-wire-preparation',{recursive:true});let active=null;
globalThis.fetch=async(url,init)=>{if(url!=='https://api.openai.com/v1/responses'||init?.method!=='POST')throw Error('ALL_NETWORK_FORBIDDEN_DURING_PREPARATION');if(active.wire)throw Error('DUPLICATE_WIRE_DENIED');active.wire=init.body;throw Error('WIRE_CAPTURE_STOP_NO_NETWORK_NO_MODEL_RESPONSE');};
for(const c of cases){const db=new DatabaseSync(':memory:');db.exec(fs.readFileSync('db/migrations/0015_product_cost_envelopes.sql','utf8'));const d1=createSqliteD1Adapter(db);active={};
 const admission={state:'ACCOUNT_MODEL_VERIFIED',modelId:'gpt-6-luna',keySha256:sha(key),deploymentSha:head,verifiedAt:new Date(now-1000).toISOString(),expiresAt:new Date(now+3600000).toISOString(),evidenceRef:'SYNTHETIC_WIRE_ASSEMBLY_ONLY_NOT_PRODUCTION_ADMISSION',pricing:{serviceTier:'default',source:'https://example.invalid/synthetic-admission',verifiedAt:new Date(now-1000).toISOString(),reviewAfter:new Date(now+3600000).toISOString(),inputIncludingCacheWriteNanoUsdPerTokenUpper:250,outputIncludingReasoningNanoUsdPerTokenUpper:500}};
 const env={RUNTIME_DB:d1,PHIOS_FREE_ASK_PROVIDER_ENABLED:'true',PHIOS_D1_MAINTENANCE_MODE:'OFF',OPENAI_API_KEY:key,CF_PAGES_COMMIT_SHA:head,AUTH_SESSION_SECRET:'SYNTHETIC_PUBLIC_WIRE_TRANSPORT_SECRET_32_PLUS',PHIOS_FREE_ASK_MODEL_ADMISSION:JSON.stringify(admission),ASSETS:{async fetch(r){try{return new Response(fs.readFileSync(path.resolve(W,'.'+new URL(r.url).pathname)));}catch{return new Response('',{status:404});}}}};
 const previous=c.parent?prior.get(c.parent):null;if(c.parent&&!previous)throw Error('PREVIOUS_CONTEXT_NOT_PREPARED');
 const route=c.parent?'customer-contextual-ask':'world-question-explanation',body=c.parent?{question:c.question,locale:c.locale,task:'KNOWLEDGE_BASIC',contexts:[{contextType:'KNOWLEDGE'}],worldPublicContext:previous,worldPreviousContext:previous}:{question:c.question,locale:c.locale};
 const request=new Request('https://getphios.com/api/'+route,{method:'POST',headers:{origin:'https://getphios.com','content-type':'application/json','cf-ray':'1234567890abcd-KUL','cf-connecting-ip':'203.0.113.17'},body:JSON.stringify(body)});Object.defineProperty(request,'cf',{value:{colo:'KUL'}});
 if(c===cases[0]){
  async function denied(label,overrides,expectedStatus=200,extra={}){
   const clone=new Request(request.url,{method:'POST',headers:request.headers,body:JSON.stringify({...body,...extra})});
   Object.defineProperty(clone,'cf',{value:request.cf});
   const response=await world({env:{...env,...overrides},request:clone,data:{}});
   const result=await response.json();
   assert.equal(response.status,expectedStatus,label);
   assert.equal(active.wire,undefined,label);
   if(expectedStatus===200)assert.equal(result.execution.providerInvoked,false,label);
   return result;
  }
  const staleTime=checkedAt+169*3600000;
  const datedAdmission={...admission,verifiedAt:new Date(staleTime-1000).toISOString(),expiresAt:new Date(staleTime+3600000).toISOString(),pricing:{...admission.pricing,verifiedAt:new Date(staleTime-1000).toISOString(),reviewAfter:new Date(staleTime+3600000).toISOString()}};
  mock.timers.setTime(staleTime);
  const stale=await denied('dated public archive',{PHIOS_FREE_ASK_MODEL_ADMISSION:JSON.stringify(datedAdmission)});
  assert.equal(stale.explanation.sourceFreshness,'DATED_ARCHIVE_RECHECK_REQUIRED');
  mock.timers.reset();
  mock.timers.enable({apis:['Date'],now});
  await denied('unselected client facts',{},400,{sources:[{text:'not authorised'}]});
  await denied('unauthorised',{PHIOS_FREE_ASK_MODEL_ADMISSION:undefined});
  await denied('revoked',{PHIOS_FREE_ASK_PROVIDER_ENABLED:'false'});
  await denied('expired',{PHIOS_FREE_ASK_MODEL_ADMISSION:JSON.stringify({...admission,expiresAt:new Date(now-1).toISOString()})});
 }
 const response=await(c.parent?ask:world)({env,request,data:{}}),data=await response.json(),explanation=data.explanation||data.worldEvidence; if(explanation?.followUp)prior.set(c.id,explanation.followUp);
 assert.equal(response.status,200);assert(active.wire,'All six selected facts must reach the existing Provider wire');const prepared=JSON.parse(active.wire),facts=explanation.sources.filter(s=>s.sourceId?.startsWith('WDI:')&&!s.definitionOnly);assert.equal(facts.length,6);assert.equal(new Set(facts.map(s=>s.countryCode)).size,2);for(const source of facts)assert(prepared.input[1].content.includes(source.text.normalize('NFKC').trim().replace(/\s+/g,' ')),'Missing requested fact '+source.sourceId);
 assert.equal(explanation.sourceFreshness,'RECENT_SOURCE_CHECK');
 assert.equal(data.execution.providerInvoked,true);
 const selectedIds=new Set(facts.map(f=>f.sourceId));
 assert.equal(selectedIds.size,6);
 assert(!active.wire.includes('not authorised'));
 const publicLines=prepared.input[1].content.split('\n').filter(line=>/^\[E\d+\] /.test(line));
 const observations=publicLines.filter(line=>/\u00b7 \d{4}[:\uff1a]/.test(line));
 assert.equal(observations.length,6);
 for(const line of observations){
  assert(facts.some(source=>line.endsWith(source.text.normalize('NFKC').trim().replace(/\s+/g,' '))),'Unselected World observation');
 }
 const record={...c,route,requestBody:body,responseStatus:response.status,deterministicState:explanation?.state||data.view?.state||null,actualSourceFacts:explanation?.evidence?.length||0,sourceVersion:explanation?.sourceVersion||null,wireCaptured:Boolean(active.wire),realProviderRequests:0,realReservations:0,localFixtureOnly:true};
 if(active.wire){const parsed=JSON.parse(active.wire);record.wireSHA256=sha(active.wire);record.wireBytes=Buffer.byteLength(active.wire);record.inputUtf8BytesPlusFraming=Buffer.byteLength(JSON.stringify(parsed.input))+1024;record.model=parsed.model;record.serviceTier=parsed.service_tier;record.outputTokenLimit=parsed.max_output_tokens;record.inputTokenBound=8192;record.maximumMicroUsd=2560;record.wireFile=c.id+'.wire.json';fs.writeFileSync(O+'/live-wire-preparation/'+record.wireFile,active.wire);}
 fs.writeFileSync(O+'/live-wire-preparation/'+c.id+'.handler-response.json',JSON.stringify(data,null,2));rows.push(record);db.close();
}
const result={scope:'ORIGINAL_HANDLER_AND_PROVIDER_FULL_WIRE_CAPTURE_IN_SYNTHETIC_LOCAL_ADMISSION_ONLY',head,rows,maximumRequests:rows.length,maximumTotalMicroUsd:rows.reduce((s,r)=>s+(r.maximumMicroUsd||0),0),realProviderRequests:0,realReservations:0,productionWrites:0,syntheticModelResponses:0,qualityAccepted:false,approvedForExecution:false,allRequestedFactsAndCountriesPresent:true};fs.writeFileSync(O+'/COMPLETE-EVIDENCE-ZERO-FEE-REGRESSION.json',JSON.stringify(result,null,2));console.log(JSON.stringify({cases:rows.map(r=>({id:r.id,status:r.responseStatus,facts:r.actualSourceFacts,wire:r.wireCaptured,inputBytes:r.inputUtf8BytesPlusFraming})),realProviderRequests:0}));

mock.timers.reset();
