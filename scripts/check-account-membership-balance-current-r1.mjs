import fs from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';
const root=process.argv[2]||process.cwd();
const source=fs.readFileSync(root+'/assets/customer-ui/js/surfaces/account-hub-r5.js','utf8');
const balanceHelper=source.includes('function verifiedAccountAskBalance')?source.slice(source.indexOf('function verifiedAccountAskBalance'),source.indexOf('const main=')):'';
const start=source.indexOf(' function renderAsk()'),end=source.indexOf(' observeAccountViews',start);assert(start>=0&&end>start);
const valid={ok:true,balance:{availableMicroUSD:3000000,credits:'300',active:true,monthlyBudget:{remainingMicroUSD:3000000,reconciliationRequired:false},executionAvailableMicroUSD:3000000,modelCallsAllowed:true},executionAvailable:true,executionScope:'KNOWLEDGE_ONLY'};
async function run(payload,locale='en'){
 let calls=0;const host={innerHTML:'',querySelector:()=>({addEventListener(){}})};
 const context=vm.createContext({main:{querySelector:()=>host},views:new Map([['auth',{state:'signed-in'}]]),p:t=>'<p>'+t+'</p>',esc:String,tr:(en,zh)=>locale==='en'?en:zh,statusText:String,fetch:async()=>{calls++;return {ok:true,json:async()=>payload}},renderViews(){vm.runInContext('renderAsk()',context);},console});
 vm.runInContext('let ask={state:"unchecked"};let askEpoch=0;'+balanceHelper+source.slice(start,end)+';globalThis.inspect=()=>ask;globalThis.readAgain=(retry=false)=>loadAsk({retry});',context);
 await context.readAgain();return {context,host,get calls(){return calls}};
}
let count=0;
for(const locale of ['en','zh']){const r=await run(structuredClone(valid),locale);assert.equal(r.context.inspect().state,'ready','VALID_SERVER_STRING_CREDIT_BALANCE');assert(r.host.innerHTML.includes('300'));count++;}
for(const [micro,credits] of [[0,'0'],[1,'0.0001'],[10001,'1.0001']]){const v=structuredClone(valid);Object.assign(v.balance,{availableMicroUSD:micro,credits});const r=await run(v);assert.equal(r.context.inspect().state,'ready');count++;}
for(const patch of [{availableMicroUSD:-1},{availableMicroUSD:1.5},{credits:300},{credits:'299'},{credits:'NaN'},{active:'false'}]){const v=structuredClone(valid);Object.assign(v.balance,patch);const r=await run(v);assert.equal(r.context.inspect().state,'unavailable');count++;}
for(const patch of [{monthlyBudget:{state:'UNVERIFIED',reconciliationRequired:true,remainingMicroUSD:0}},{modelCallsAllowed:false},{active:false}]){const v=structuredClone(valid);Object.assign(v.balance,patch);const r=await run(v);assert.equal(r.context.inspect().state,'ready');assert(!r.host.innerHTML.includes('Knowledge Ask is available'));count++;}
{const v=structuredClone(valid);v.executionAvailable='true';const r=await run(v);assert(!r.host.innerHTML.includes('Knowledge Ask is available'));count++;}
{const r=await run({ok:true});assert.equal(r.context.inspect().state,'unavailable');assert(!r.host.innerHTML.includes('0 PHI Credits'));await r.context.readAgain();assert.equal(r.calls,1);await r.context.readAgain(true);assert.equal(r.calls,2);count++;}
console.log(JSON.stringify({status:'PASS',groups:count,sourceOverlay:false,scope:'Actual UI functions with synthetic existing API projections; not real QA customer acceptance',providerCalls:0,dbWrites:0}));