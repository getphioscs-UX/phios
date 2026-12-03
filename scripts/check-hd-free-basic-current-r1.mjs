import path from 'node:path';import {pathToFileURL} from 'node:url';import assert from 'node:assert/strict';
const ROOT=process.cwd(),load=p=>import(pathToFileURL(path.join(ROOT,p)).href);
await load('scripts/lib/pages-json-import-preload.mjs');
const {onRequest}=await load('functions/api/customer-hd-free-chart.js');
const {createFreeChartCandidateHandler}=await load('functions/human-design/free-chart/runtime-r1.js');
const {calculateInternalChartPreview}=await load('functions/external-profile/hd-internal-chart-candidate.js');
const originalFetch=globalThis.fetch,io={sql:0,unexpectedNetwork:0};let initialResult;
try{
const env={PHIOS_ENVIRONMENT:'qa',PHIOS_HD_FREE_CHART_BASIC_ALLOWED:'true',PHIOS_D1_MAINTENANCE_MODE:'READ_ONLY',RUNTIME_DB:{prepare(){io.sql++;throw Error('SQL_FORBIDDEN')}}};
const base={birthDate:'1991-04-18',birthTime:'09:20',placeRef:'N123',locale:'en',consent:true},origin='https://isolated.invalid';
let fetches=0,zone='Asia/Kuala_Lumpur',calculations=0;
globalThis.fetch=async url=>{fetches++;const u=new URL(url);if(u.hostname==='nominatim.openstreetmap.org')return Response.json([{display_name:'SYNTHETIC Taiping',lat:'4.85',lon:'100.73',address:{country_code:'my'}}]);if(u.hostname==='timeapi.io')return Response.json({timeZone:zone});io.unexpectedNetwork++;throw Error('UNEXPECTED_NETWORK');};
const request=(body=base,headers={},method='POST')=>new Request(origin+'/api/customer-hd-free-chart',{method,headers:{origin,'content-type':'application/json',...headers},...(method==='POST'?{body:typeof body==='string'?body:JSON.stringify(body)}:{})});
const results=[];
async function check(name,fn){await fn();results.push({name,passed:true});}
async function call(body=base,options={}){const r=await onRequest({request:request(body,options.headers,options.method),env:options.env||env});return {http:r.status,body:await r.json()};}
await check('actual default API / actual existing engine / synthetic governed location',async()=>{const r=await call();assert.equal(r.http,200,JSON.stringify(r));assert.equal(r.body.ok,true);assert.equal(r.body.chart.gates.length>0,true);assert.equal(r.body.advanced.tone,null);assert.equal(r.body.boundaries.publicRelease,false);assert.equal(JSON.stringify(r).includes('eclipticLongitude'),false);initialResult=r;});
await check('Chinese same input produces same deterministic chart',async()=>{const a=initialResult,b=await call({...base,locale:'zh-Hans'});assert.equal(b.http,200);assert.deepEqual(a.body.chart,b.body.chart);});
await check('GET capability matches isolated POST; Production remains disabled',async()=>{assert.equal((await call(base,{method:'GET'})).body.runAllowed,true);const e={...env,PHIOS_ENVIRONMENT:'production'};assert.equal((await call(base,{method:'GET',env:e})).body.runAllowed,false);assert.equal((await call(base,{env:e})).http,403);});
for(const key of ['intent','ownerAccountId','includeCalculationEvidence','readOnly','reportVersion','Full'])await check('reject client '+key,async()=>assert.equal((await call({...base,[key]:true})).http,422));
await check('invalid calendar date rejected before location',async()=>{const n=fetches;assert.equal((await call({...base,birthDate:'2026-02-30'})).http,422);assert.equal(fetches,n);});
await check('cross-origin denied before location',async()=>{const n=fetches;assert.equal((await call(base,{headers:{origin:'https://other.invalid'}})).http,403);assert.equal(fetches,n);});
await check('non JSON and body size rejected',async()=>{assert.equal((await call(base,{headers:{'content-type':'text/plain'}})).http,415);assert.equal((await call(' '.repeat(4097))).http,413);});
const timed=createFreeChartCandidateHandler({resolvePlace:async()=>({displayName:'SYNTHETIC NY',countryCode:'US',latitude:40.7,longitude:-74,timezone:{iana:'America/New_York',utcOffsetAtBirth:'-04:00'}}),calculate:async x=>{calculations++;return calculateInternalChartPreview(x);}});
await check('DST gap refuses before calculation',async()=>{const r=await timed({request:request({...base,birthDate:'2024-03-10',birthTime:'02:30'}),env});assert.equal(r.status,422);assert.equal((await r.json()).error,'HD_BIRTH_LOCAL_TIME_UNRESOLVED');assert.equal(calculations,0);});
await check('DST fold refuses despite provider guessed offset',async()=>{const r=await timed({request:request({...base,birthDate:'2024-11-03',birthTime:'01:30'}),env});assert.equal(r.status,409);assert.equal((await r.json()).error,'HD_BIRTH_LOCAL_TIME_AMBIGUOUS');assert.equal(calculations,0);});
await check('default resolver fold also refuses',async()=>{zone='America/New_York';const r=await call({...base,birthDate:'2024-11-03',birthTime:'01:30'});assert.equal(r.http,409);zone='Asia/Kuala_Lumpur';});
await check('resolver failure no execution retry',async()=>{let count=0;const h=createFreeChartCandidateHandler({resolvePlace:async()=>{count++;throw Error('UNAVAILABLE')}});const r=await h({request:request(),env});assert.equal(r.status,503);assert.equal((await r.json()).retryAutomatically,false);assert.equal(count,1);});
await check('custom source endpoints refused, not used for network',async()=>{const n=fetches;assert.equal((await call(base,{env:{...env,PHIOS_TIMEZONE_ENDPOINT:'https://unapproved.invalid'}})).http,403);assert.equal(fetches,n);});
const {classifyStatelessFreeRequest}=await load('functions/_lib/stateless-free-request-r3.js');
await check('actual READ_ONLY classifier accepts only same server capability and input',async()=>{assert.equal(await classifyStatelessFreeRequest(request(),env),'HD_FREE_BASIC');assert.equal(await classifyStatelessFreeRequest(request({...base,intent:'analyse my life'}),env),null);assert.equal(await classifyStatelessFreeRequest(request(),{...env,PHIOS_ENVIRONMENT:'production'}),null);assert.equal(await classifyStatelessFreeRequest(request(base,{origin:'https://other.invalid'}),env),null);assert.equal(await classifyStatelessFreeRequest(request(),{...env,RUNTIME_DB:undefined}),null);});
assert.equal(results.length,18);assert.equal(io.sql,0);assert.equal(io.unexpectedNetwork,0);
console.log(JSON.stringify({scope:'ACTUAL_ROOT_MODULES_NO_OVERLAY',engine:'existing repository engine',location:'SYNTHETIC Nominatim/TimeAPI replay; not live source validation',results,checks:results.length,passed:results.length,sqlCalls:io.sql,externalNetworkCalls:io.unexpectedNetwork,fixtureFetchReads:fetches,precisionRetest:false,paidProviderCalls:0,browserValidated:false,qaActivationChanged:false},null,2));
}finally{globalThis.fetch=originalFetch;}
