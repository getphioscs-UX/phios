// Zero-cost run through the real Pages API middleware, OIDC and storage contracts.
import assert from 'node:assert/strict';
import {randomBytes} from 'node:crypto';
import fs from 'node:fs';
import {DatabaseSync} from 'node:sqlite';
import {generateKeyPair,exportJWK,SignJWT} from 'jose';
import {createSqliteD1Adapter} from './runtime-migration-loader.mjs';
import {onRequest as api} from '../functions/api/_middleware.js';
import {authApi,SESSION_COOKIE} from '../functions/account/oidc-auth.js';
import {onRequest as person} from '../functions/api/account-persons.js';
import {onRequestPost as webhook} from '../functions/api/stripe-webhook.js';
import {createStripeTestSignature} from '../functions/commerce/stripe-client.js';

const sqlite=new DatabaseSync(':memory:');
for(const name of fs.readdirSync('db/migrations').filter(x=>x.endsWith('.sql')).sort())
  sqlite.exec(fs.readFileSync('db/migrations/'+name,'utf8'));
const raw=createSqliteD1Adapter(sqlite),origin='https://getphios.com',issuer='https://issuer.example.invalid/';
const env={RUNTIME_DB:raw,PHIOS_ENVIRONMENT:'production',STRIPE_ENVIRONMENT:'LIVE',
  PHIOS_D1_MAINTENANCE_MODE:'OFF',AUTH_PROVIDER:'auth0',AUTH_ISSUER:issuer,
  AUTH_CLIENT_ID:'local-test',AUTH_CLIENT_SECRET:randomBytes(32).toString('hex'),
  AUTH_SESSION_SECRET:randomBytes(32).toString('hex'),CANONICAL_PERSON_ENCRYPTION_KEY:randomBytes(32).toString('hex'),
  STRIPE_WEBHOOK_SECRET:'whsec_'+randomBytes(32).toString('hex'),PRIVATE_REPORTS:{},OPENAI_API_KEY:'unavailable'};
const keys=await generateKeyPair('RS256'),jwk={...await exportJWK(keys.publicKey),kid:'local-fixture'};
let nonce,subject;
globalThis.fetch=async()=>{throw Error('Unexpected network')};
async function provider(url,opts){
  if(url===issuer+'.well-known/openid-configuration')return Response.json({issuer,authorization_endpoint:issuer+'authorize',
    token_endpoint:issuer+'token',jwks_uri:issuer+'jwks',id_token_signing_alg_values_supported:['RS256']});
  if(url===issuer+'jwks')return Response.json({keys:[jwk]});
  assert.equal(url,issuer+'token');assert(opts.body.get('code_verifier'));
  const token=await new SignJWT({nonce,email_verified:true}).setProtectedHeader({alg:'RS256',kid:jwk.kid})
    .setIssuer(issuer).setSubject(subject).setAudience(env.AUTH_CLIENT_ID).setIssuedAt().setExpirationTime('5m').sign(keys.privateKey);
  return Response.json({id_token:token});
}
function dispatch(path,handler,options={}){
  const ctx={env,request:new Request(origin+'/api/'+path,options),data:{},fetch:provider};
  ctx.next=()=>handler(ctx);
  return api(ctx);
}
const auth=(action,suffix='',headers={})=>dispatch('auth/'+action+suffix,c=>authApi(c,action),{headers});
async function login(who){
  subject=who;
  const start=await auth('login');assert.equal(start.status,302);
  const params=new URL(start.headers.get('location')).searchParams;
  nonce=params.get('nonce');
  const cb=await auth('callback','?code=fixture&state='+params.get('state'),{cookie:start.headers.get('set-cookie').split(';')[0]});
  assert.equal(cb.status,302);
  const cookie=cb.headers.getSetCookie().find(x=>x.startsWith(SESSION_COOKIE+'=')).split(';')[0];
  assert.equal((await (await auth('session','',{cookie})).json()).verified,true);
  return cookie;
}
const one=await login('owner-one'),two=await login('owner-two');
const {birthDate,birthTime,birthPlace,timeAccuracy}=JSON.parse(fs.readFileSync('docs/reports/ziwei/production-admission/controlled-subject.json')).canonicalBirthInput;
const input={action:'save',expectedVersion:0,name:'Isolated sample',birth:{birthDate,birthTime,birthPlace,timeAccuracy,
  timezone:{iana:'Asia/Hong_Kong',utcOffsetAtBirth:'+08:00'}},calculationSex:'MALE',
  consent:{personalMethod:true,report:true,saveBirthInput:true},expiresAt:new Date(Date.now()+86400000).toISOString()};
const save=(cookie,body)=>dispatch('account-persons',person,{method:'POST',headers:{cookie,origin,'content-type':'application/json'},body:JSON.stringify(body)});
const saved=await save(one,input);
assert(saved.ok,await saved.clone().text());
const {personId}=(await saved.json()).person;assert(personId);
const get=cookie=>dispatch('account-persons?personId='+personId,person,{headers:{cookie}});
assert((await get(await login('owner-one'))).ok);
assert(!(await get(two)).ok);
assert(!(await save(two,{...input,personId,expectedVersion:1})).ok);
assert(!(await save(one,{...input,consent:{}})).ok);
assert.equal(env.PRIVATE_REPORTS,undefined);assert.equal(env.OPENAI_API_KEY,undefined);
for(const action of ['commerce-checkout','book-one-checkout','account-report-download','membership-ask','academy-video']){
  const res=await dispatch(action,()=>assert.fail('should not reach paid handler'),{method:'POST'});
  assert.equal(res.status,503);
}
for(const table of ['commerce_checkout_attempts','commerce_webhook_events','commerce_subscriptions','digital_entitlements','continuity_quota_units','paid_report_jobs']){
  assert.throws(()=>env.RUNTIME_DB.prepare('DELETE FROM '+table),/paused/);
}
assert.throws(()=>env.RUNTIME_DB.batch([raw.prepare('DELETE FROM users')]),/paused/);
const event=JSON.stringify({id:'evt_LocalPublicBoundary',type:'invoice.paid',livemode:true,data:{object:{livemode:true}}});
async function send(body,signature){
  return dispatch('stripe-webhook',webhook,{method:'POST',body,headers:{'stripe-signature':signature}});
}
const signature=await createStripeTestSignature(event,env.STRIPE_WEBHOOK_SECRET,Math.floor(Date.now()/1000));
assert.equal((await send(event+' ',signature)).status,400);
const wrong=event.replaceAll('true','false');
assert.equal((await send(wrong,await createStripeTestSignature(wrong,env.STRIPE_WEBHOOK_SECRET,Math.floor(Date.now()/1000)))).status,400);
for(let i=0;i<2;i++){
  const res=await send(event,signature);
  assert.equal(res.status,503);
  assert.equal((await res.json()).code,'COMMERCIAL_WRITES_PAUSED');
  assert.equal(res.headers.get('retry-after'),'300');
}
assert.equal(sqlite.prepare('SELECT COUNT(*) n FROM commerce_webhook_events').get().n,0);
assert.equal(sqlite.prepare('SELECT COUNT(*) n FROM account_person_versions').get().n,1);
console.log('PASS: new and returning OIDC, session, encrypted owner save, consent and account isolation, commercial denial, signature, mode and retry without event consumption. In-memory only.');
sqlite.close();
