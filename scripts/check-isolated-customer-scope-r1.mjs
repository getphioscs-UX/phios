import assert from 'node:assert/strict';
import {isolatedCustomerScope,isolatedAuthDatabase,sealIsolatedAuthBinding,ISOLATED_D1_ID} from '../functions/_lib/isolated-customer-scope-r1.js';
import {createSubjectWorkspaceHandler} from '../functions/api/customer-subject-workspace.js';
const origin='https://qa.phios-github.pages.dev',access=Object.freeze({verified:true,email:'adult@example.invalid',expiresAt:Date.now()/1000+300});
const env={PHIOS_ISOLATED_CUSTOMER_ACCEPTANCE:'true',PHIOS_ENVIRONMENT:'qa',PHIOS_D1_MAINTENANCE_MODE:'READ_ONLY',PHIOS_ISOLATED_D1_DATABASE_ID:ISOLATED_D1_ID,PHIOS_ISOLATED_TEST_ORIGIN:origin};
const context=(patch={})=>({request:new Request(origin+'/api/customer-subject-workspace'),env:{...env,...patch},data:{isolatedTestAccess:access}});let checks=0;assert(isolatedCustomerScope(context()));checks++;
for(const patch of [{PHIOS_ENVIRONMENT:'production'},{PHIOS_D1_MAINTENANCE_MODE:'OFF'},{PHIOS_ISOLATED_D1_DATABASE_ID:'073639fa-01e4-4868-af10-6ed032637dab'},{PHIOS_ISOLATED_CUSTOMER_ACCEPTANCE:'false'},{PHIOS_ISOLATED_TEST_ORIGIN:'https://attacker.invalid'}]){assert(!isolatedCustomerScope(context(patch)));checks++;}
for(const proof of [null,{...access},Object.freeze({...access,expiresAt:0}),Object.freeze({...access,verified:false})]){const c=context();c.data.isolatedTestAccess=proof;assert(!isolatedCustomerScope(c));checks++;}
let writes=0;const db={prepare(sql){return {bind(){return this},first(){return {n:2}},all(){return []},raw(){return []},run(){writes++;return {success:true}}}},batch(s){return s.map(x=>x.run())}};const cap=isolatedAuthDatabase(db);
assert.equal(cap.prepare("SELECT COUNT(*) AS n FROM sqlite_master WHERE type='table' AND name IN ('account_provider_subjects','account_verified_sessions')").first().n,2);checks++;
for(const sql of ['DELETE FROM users','SELECT * FROM users','SELECT * FROM commerce_orders',"UPDATE account_verified_sessions SET revoked_at=NULL",'DROP TABLE users',"SELECT 1; DELETE FROM users"]){assert.throws(()=>cap.prepare(sql),/ISOLATED_AUTH_SQL_DENIED/);checks++;}
for(const fn of [()=>cap.exec('DELETE FROM users'),()=>cap.withSession(),()=>cap.dump(),()=>cap.batch([db.prepare('bad'),db.prepare('bad')])]){assert.throws(fn,/ISOLATED_AUTH_SQL_DENIED/);checks++;}
const insert='INSERT INTO account_verified_sessions(session_hash,user_id,issuer,expires_at,created_at) VALUES(?,?,?,?,?)';cap.prepare(insert).bind('synthetic','synthetic','issuer',1,1).run();assert.equal(writes,1);checks++;
assert.throws(()=>cap.prepare(insert).all(),/ISOLATED_AUTH_SQL_DENIED/);checks++;
const handler=createSubjectWorkspaceHandler(async()=>null);assert.equal((await handler(context())).status,401);checks++;
assert.equal((await handler({...context(),request:new Request(origin+'/api/customer-subject-workspace',{method:'POST'})})).status,405);checks++;
assert.equal((await handler(context({PHIOS_ENVIRONMENT:'production'}))).status,503);checks++;
const authenticated=createSubjectWorkspaceHandler(async()=>({verified:true,authenticated:true,userId:'SYNTHETIC_ONLY'}));assert.equal((await authenticated({...context(),request:new Request(origin+'/api/customer-subject-workspace?accountId=forged')})).status,400);checks++;
const isolatedEnv={...env,PHIOS_ISOLATED_AUTH_WRITES:'true',ISOLATED_AUTH_DB:db};const nativeCap=sealIsolatedAuthBinding(isolatedEnv);assert(nativeCap);assert.notEqual(nativeCap,db);assert.equal(sealIsolatedAuthBinding(isolatedEnv),nativeCap);checks++;
assert.throws(()=>isolatedEnv.ISOLATED_AUTH_DB.prepare('SELECT 1'),/ISOLATED_AUTH_BINDING_PRIVATE/);checks++;
assert.throws(()=>Object.defineProperty(isolatedEnv,'ISOLATED_AUTH_DB',{value:db}));checks++;
assert.equal(sealIsolatedAuthBinding({...env,ISOLATED_AUTH_DB:db}),null);checks++;
assert.equal(sealIsolatedAuthBinding({...env,PHIOS_ISOLATED_AUTH_WRITES:'true'}),null);checks++;
console.log(JSON.stringify({status:'PASS',checks,scope:'SYNTHETIC_CAPABILITY_AND_HANDLER_ONLY',realLogin:false,providerCalls:0,productionWrites:0}));
