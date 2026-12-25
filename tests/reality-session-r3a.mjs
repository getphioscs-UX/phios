// No network or persistent database. Exercise the real OIDC handlers and middleware.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {DatabaseSync} from 'node:sqlite';
import {generateKeyPair,exportJWK,SignJWT} from 'jose';
import {authApi,authenticate,SESSION_COOKIE} from '../functions/account/oidc-auth.js';
import {onRequest} from '../functions/api/_middleware.js';

const sql=new DatabaseSync(':memory:');
for(const name of fs.readdirSync('db/migrations').filter(n=>n.endsWith('.sql')).sort())
  sql.exec(fs.readFileSync('db/migrations/'+name,'utf8'));
const db={
  prepare(statement){
    const query=sql.prepare(statement);
    return {args:[],bind(...args){this.args=args;return this;},
      first(){return query.get(...this.args);},run(){return query.run(...this.args);}};
  },
  batch(rows){return rows.map(row=>row.run());}
};
const origin='https://ra3.invalid',issuer='https://id.ra3.invalid/';
const env={AUTH_PROVIDER:'auth0',AUTH_ISSUER:issuer,AUTH_CLIENT_ID:'session-fixture',
  AUTH_CLIENT_SECRET:crypto.randomUUID(),AUTH_SESSION_SECRET:crypto.randomUUID(),RUNTIME_DB:db};
const {privateKey,publicKey}=await generateKeyPair('RS256');
const key={...await exportJWK(publicKey),kid:'local',alg:'RS256',use:'sig'};
const context=(path,cookie='',headers={})=>({env,data:{},request:new Request(origin+'/api/'+path,{headers:{cookie,...headers}})});
async function login(sub,verified=true){
  let nonce;
  const fetch=async url=>{
    if(url===issuer+'.well-known/openid-configuration')return Response.json({issuer,
      authorization_endpoint:issuer+'authorize',token_endpoint:issuer+'token',
      jwks_uri:issuer+'keys',id_token_signing_alg_values_supported:['RS256']});
    if(url===issuer+'keys')return Response.json({keys:[key]});
    assert.equal(url,issuer+'token');
    const token=await new SignJWT({nonce,email_verified:verified}).setProtectedHeader({alg:'RS256',kid:'local'})
      .setIssuer(issuer).setAudience(env.AUTH_CLIENT_ID).setSubject(sub).setIssuedAt().setExpirationTime('5m').sign(privateKey);
    return Response.json({id_token:token});
  };
  const begin=await authApi({...context('auth/login'),fetch},'login');
  const params=new URL(begin.headers.get('location')).searchParams;
  nonce=params.get('nonce');
  const path='auth/callback?code=fixture&state='+params.get('state');
  const result=await authApi({...context(path,begin.headers.get('set-cookie').split(';')[0]),fetch},'callback');
  if(!verified){assert.equal(result.status,403);return;}
  assert.equal(result.status,302);
  return result.headers.getSetCookie().find(c=>c.startsWith(SESSION_COOKIE+'=')).split(';')[0];
}
async function status(cookie=''){
  const response=await authApi(context('auth/session',cookie,{'X-PHIOS-Session-View':'1'}),'session');
  assert.equal(response.status,200);
  assert.match(response.headers.get('cache-control'),/no-store/);
  const body=await response.json();
  assert.deepEqual(Object.keys(body).sort(),['authenticated','ok','providerConfigured','sessionContext','verified']);
  assert.equal(body.authenticated,body.verified);
  assert.equal(body.authenticated,!!body.sessionContext);
  return body.sessionContext;
}
async function privateRead(cookie,expected){
  const req=context('customer-my-reality',cookie,{'X-PHIOS-Reality-Context':expected});
  req.next=()=>{
    assert.ok(req.data.symbolicAccountIdentity?.verified);
    assert.equal(req.data.ckaAccess.permission,false);
    assert.equal(req.data.ckaAccess.entitlement,false);
    return new Response(null,{status:204});
  };
  return (await onRequest(req)).status;
}
assert.equal(await status(),null);
await login('unverified',false);
assert.equal(sql.prepare('SELECT COUNT(*) n FROM account_verified_sessions').get().n,0);
const a=await login('alpha'),b=await login('beta'),again=await login('alpha');
const ca=await status(a),cb=await status(b),cr=await status(again);
assert.deepEqual(await status(a),ca);
assert.equal(new Set([ca.ref,cb.ref,cr.ref]).size,3);
const who=await authenticate(context('private',a));
assert.equal((await authenticate(context('private',again))).userId,who.userId);
assert.deepEqual(Object.keys(ca).sort(),['expiresAt','ref','version']);
assert.equal(ca.version,1);assert.match(ca.ref,/^[a-f0-9]{64}$/);assert.ok(ca.expiresAt>Date.now());
for(const privateValue of [a,who.userId,who.sessionId,issuer,env.AUTH_CLIENT_SECRET,env.AUTH_SESSION_SECRET])
  assert.ok(!JSON.stringify(ca).includes(privateValue));
const legacy=await (await authApi(context('auth/session',a),'session')).json();
assert.deepEqual(legacy,{ok:true,authenticated:true,verified:true,providerConfigured:true});
assert.equal(await privateRead(a,ca.ref),204);
assert.equal(await privateRead(b,ca.ref),409);
assert.equal(await privateRead(again,ca.ref),409);
assert.equal(await privateRead('',ca.ref),409);
assert.equal(await privateRead(a,'invalid'),409);
assert.equal(await privateRead(b,cb.ref),204);
console.log('PASS 01–04,06–09,21,25–27 anonymous, verified rotation, privacy and precondition');
sql.prepare("UPDATE users SET status='deleted' WHERE user_id=?").run(who.userId);
assert.equal(await status(a),null);assert.equal(await privateRead(a,ca.ref),409);
sql.prepare("UPDATE users SET status='active' WHERE user_id=?").run(who.userId);
sql.prepare('UPDATE account_verified_sessions SET expires_at=0 WHERE session_hash=?').run(who.sessionId);
assert.equal(await status(a),null);assert.equal(await privateRead(a,ca.ref),409);
const other=await authenticate(context('private',b));
sql.prepare('UPDATE account_verified_sessions SET revoked_at=1 WHERE session_hash=?').run(other.sessionId);
assert.equal(await privateRead(b,cb.ref),409);assert.equal(await status(b),null);
const out=context('auth/logout',again,{origin,accept:'application/json'});
out.request=new Request(out.request,{method:'POST'});
assert.equal((await authApi(out,'logout')).status,200);
assert.equal(await status(again),null);assert.equal(await privateRead(again,cr.ref),409);
console.log('PASS 05,10–13 logout, expiry, revocation without notification, disabled account');
sql.close();
