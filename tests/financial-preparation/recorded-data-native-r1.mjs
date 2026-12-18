import assert from 'node:assert/strict';import fs from 'node:fs';
import {EncryptJWT} from 'jose';
import {localAccount} from './local-account.mjs';
import {onRequest as root} from '../../functions/_middleware.js';
import {onRequest as native} from '../../functions/api/_middleware.js';
import {draftApi} from '../../functions/account/financial-will-draft-store.js';
import {digest} from '../../functions/account/oidc-auth.js';
const account=localAccount();const origin='https://financial-fixture.invalid',issuer='https://financial-auth-fixture.invalid/',secret='synthetic-session-secret-not-production-000000000000';
account.sql.exec("ALTER TABLE users ADD COLUMN status TEXT DEFAULT 'active'");account.sql.exec(fs.readFileSync('db/migrations/0007_account_oidc_sessions.sql','utf8'));
const expiry=Math.floor(Date.now()/1000)+600;
async function session(owner){const sid=crypto.randomUUID();account.sql.prepare('INSERT INTO account_verified_sessions(session_hash,user_id,issuer,expires_at,created_at) VALUES(?,?,?,?,?)').run(await digest(sid),owner,issuer,expiry,Math.floor(Date.now()/1000));const key=new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(`session\0${issuer}\0synthetic-client\0${origin}\0${secret}`)));return new EncryptJWT({uid:owner,sid}).setProtectedHeader({alg:'dir',enc:'A256GCM'}).setIssuer(issuer).setAudience(origin).setIssuedAt().setExpirationTime(expiry).encrypt(key);}
const auth={AUTH_PROVIDER:'auth0',AUTH_CLIENT_ID:'synthetic-client',AUTH_CLIENT_SECRET:'synthetic-client-secret',AUTH_SESSION_SECRET:secret,AUTH_ISSUER:issuer};
async function call(body,{token,mode='OFF',method='POST',query=''}={}){const context={env:{...account.env,...auth,PHIOS_D1_MAINTENANCE_MODE:mode},data:{},request:new Request(origin+'/api/account-financial-will-drafts'+query,{method,headers:{origin,'content-type':'application/json',...(token?{cookie:'__Host-phios-session='+token}:{})},...(method==='POST'?{body:JSON.stringify(body)}:{})})};context.next=()=>native({...context,next:()=>draftApi(context)});return root(context);}
try{
 const token=await session('synthetic-owner'),other=await session('synthetic-other');
 const body={action:'save',draftType:'FINANCIAL',purpose:'FINANCIAL_PLANNING',saveConsent:true,retentionConsent:true,expiresAt:new Date(Date.now()+86400000).toISOString(),expectedVersion:0,payload:{asOfDate:'2026-12-31',baseCurrency:'MYR',recordedData:{version:'FINANCIAL_RECORDED_DATA_R1',scope:'PERSONAL',currency:'MYR',period:'2026-12',entries:[],summaries:[],plans:[],balances:[],goals:[],reviewedPeriods:[]}}};
 let response=await call(body,{token});assert.equal(response.status,200,await response.clone().text());const saved=await response.json();
 assert.equal((await call(body)).status,401,'OFF does not bypass Native authentication');
 assert.equal((await call(body,{token:token.slice(0,-4)+'bad!'})).status,401);
 assert.equal((await call(body,{token,mode:'READ_ONLY'})).status,503,'protected QA requirement remains in READ_ONLY');
 const relogin=await session('synthetic-owner');response=await call(undefined,{token:relogin,method:'GET',query:'?id='+saved.draftId});assert.equal(response.status,200);assert.equal((await response.json()).version,1);
 assert.equal((await call(undefined,{token:other,method:'GET',query:'?id='+saved.draftId})).status,404);
 account.sql.prepare('UPDATE account_verified_sessions SET revoked_at=? WHERE user_id=?').run(Math.floor(Date.now()/1000),'synthetic-owner');assert.equal((await call(body,{token:relogin})).status,401);
 console.log('PASS actual Root OFF → Native JWE decrypt + SQL session → encrypted financial save; fresh session reopen; anonymous, tamper, cross-account and revoked session refusal; READ_ONLY still 503. Isolated synthetic identity/keys and SQLite only, not Auth0/Production acceptance; Provider/network 0.');
}finally{account.sql.close();}
