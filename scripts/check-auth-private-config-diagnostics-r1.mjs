import assert from 'node:assert/strict';
import {authApi} from '../functions/account/oidc-auth.js';
const original=console.warn,logs=[];console.warn=(...args)=>logs.push(args);
try{
 const request=new Request('https://getphios.com/api/auth/login');
 const r=await authApi({request,env:{AUTH_PROVIDER:'auth0',AUTH_CLIENT_ID:'fixture-client',AUTH_CLIENT_SECRET:'fixture-secret-do-not-log',AUTH_SESSION_SECRET:'short-fixture',RUNTIME_DB:{prepare(){throw Error('Configuration must fail before SQL');}}}},'login');
 assert.equal(r.status,503);const body=await r.json();assert.deepEqual(body,{ok:false,code:'AUTH_CONFIGURATION_REQUIRED'});
 assert.equal(logs.length,1);assert.equal(logs[0][0],'PHIOS_AUTH_CONFIGURATION_REQUIRED');
 const d=JSON.parse(logs[0][1]);assert.deepEqual(d,{providerMatches:true,clientIdBound:true,clientSecretBound:true,sessionSecretMeetsMinimum:false,runtimeDatabasePrepareBound:true});
 assert(Object.values(d).every(x=>typeof x==='boolean'));assert(!JSON.stringify(logs).includes('fixture'));assert(!JSON.stringify(body).includes('Bound'));
 await authApi({request,env:{}},'login');assert.equal(logs.length,1,'Diagnostics are rate bounded');
 let metadataRequests=0;
 const env={AUTH_PROVIDER:'auth0',AUTH_CLIENT_ID:'fixture-client',AUTH_CLIENT_SECRET:'fixture-secret',AUTH_SESSION_SECRET:'x'.repeat(32),AUTH_ISSUER:'https://issuer.example/',RUNTIME_DB:{prepare:()=>({first:async()=>({n:2})})}};
 const valid=await authApi({request,env,fetch:async()=>{metadataRequests++;return Response.json({issuer:'https://issuer.example/',authorization_endpoint:'https://issuer.example/authorize',token_endpoint:'https://issuer.example/oauth/token',jwks_uri:'https://issuer.example/jwks',end_session_endpoint:'https://issuer.example/logout',id_token_signing_alg_values_supported:['RS256']});}},'login');
 assert.equal(valid.status,302);assert.equal(new URL(valid.headers.get('location')).origin,'https://issuer.example');assert.equal(metadataRequests,1);assert.equal(logs.length,1);
 const logoutRequest=new Request('https://getphios.com/api/auth/logout',{method:'POST',headers:{origin:'https://getphios.com',accept:'application/json'}});
 for(const configured of [undefined,'https://getphios.com/account']){
  const r=await authApi({request:logoutRequest,env:{...env,AUTH_LOGOUT_URL:configured}},'logout');assert.equal(r.status,200);
  const destination=new URL((await r.json()).logoutUrl);assert.equal(destination.origin,'https://issuer.example');assert.equal(destination.searchParams.get('post_logout_redirect_uri'),configured||'https://getphios.com/account/');
 }
 for(const field of ['AUTH_LOGOUT_URL','AUTH_POST_LOGIN_URL'])for(const invalid of ['https://untrusted.example/account','https://getphios.com/account?next=https://untrusted.example','https://getphios.com/account#token','https://getphios.com/other']){
  const optionalEnv={...env,[field]:invalid};
  const login=await authApi({request,env:optionalEnv},'login');assert.equal(login.status,302,'Unrelated optional return settings must not prevent sign-in');
  const logout=await authApi({request:logoutRequest,env:optionalEnv},'logout');assert.equal(logout.status,200);assert.equal(new URL((await logout.json()).logoutUrl).searchParams.get('post_logout_redirect_uri'),'https://getphios.com/account/');
 }
}finally{console.warn=original;}
console.log('PASS protected boolean-only diagnostics, unchanged public503, configured login302, exact registered Account return URLs and safe fallback for unusable optional settings; no external redirect, real identity or network.');
