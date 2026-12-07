import {authenticate} from '../account/oidc-auth.js';
import {verifyCloudflareAccessJwt} from '../iching-limited-production/iching-limited-production-v1.js';
import {guardD1Binding,isProvenReadSql} from './d1-maintenance-guard.js';
import {sha256Stable} from '../interpretation-runtime/mir7-utils.js';
const privateBindings=new WeakMap(),issued=new WeakMap(),statements=new WeakMap(),TYPE='ECR_SECTION11_R21_LOCAL',PATH='/api/account-ecr-section11-local';
const fail=code=>{throw Object.assign(Error(code),{code,status:403});};
const norm=s=>s.trim().replace(/\s+/g,' '),now=()=>Date.now();
const hash=async s=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(s))),b=>b.toString(16).padStart(2,'0')).join('');
function active(r){if(!r||r.closed||now()<r.start||now()>=r.end)fail('ECR_SECTION11_SCOPE_INACTIVE');return r;}
function recordFor(context){const r=active(issued.get(context?.data?.ecrSection11Capability)),i=context?.data?.symbolicAccountIdentity,u=new URL(context.request.url);if(!r.envs.has(context.env)||u.origin!==r.origin||context.env.PHIOS_ENVIRONMENT!=='qa'||context.env.PHIOS_D1_MAINTENANCE_MODE!=='READ_ONLY'||i?.userId!==r.owner||i?.sessionId!==r.session||i?.verified!==true||i?.authenticated!==true)fail('ECR_SECTION11_OWNER_SCOPE_REQUIRED');return r;}
export function hasIsolatedEcrSection11Scope(context){try{recordFor(context);return true;}catch{return false;}}
export function ecrSection11QaConsent(context){const r=recordFor(context);return {ownerAccountId:r.owner,purpose:'ECR_REFLECTION',scopeRef:r.scopeRef,grantedAt:new Date().toISOString(),expiresAt:new Date(r.end).toISOString(),version:'ECR_SECTION11_QA_CONSENT_R1'};}
export function verifyEcrSection11SavedConsent(context,record){const r=recordFor(context),c=record.qaReflectionConsent;if(record.owner!==r.owner||c?.ownerAccountId!==r.owner||c?.purpose!=='ECR_REFLECTION'||c?.version!=='ECR_SECTION11_QA_CONSENT_R1'||!Number.isFinite(Date.parse(c.expiresAt))||Date.parse(c.expiresAt)<=now())fail('ECR_SECTION11_SAVED_CONSENT_INACTIVE');}
export function withEcrSection11ReadOnlySource(context){const r=recordFor(context),env={...context.env,RUNTIME_DB:r.readDb};r.envs.add(env);return {...context,env};}
export async function isEcrSection11ProfileSourceRead(context){try{recordFor(context);const u=new URL(context.request.url);if(u.pathname!=='/api/account-profile-evidence'||u.searchParams.get('lane')!=='experiences'||context.request.method!=='POST')return false;const b=await context.request.clone().json();return b.action==='handoff'&&b.target==='NAVIGATION'&&b.purposeCode==='RUNTIME_CONTINUITY'&&b.consent===true&&Object.keys(b).every(k=>['action','selected','consent','target','purpose','purposeCode','expiresAt'].includes(k));}catch{return false;}}
export function assertEcrSection11ReadOnlyReflection(context){recordFor(context);}
export async function verifyEcrSection11RequestBody(context,raw){const r=recordFor(context);if(context.request!==r.request||typeof raw!=='string'||await hash(raw)!==r.requestHash)fail('ECR_SECTION11_REQUEST_CHANGED');r.requestValidated=true;}
export async function authorizeEcrSection11Artifact(context,{key,previous=null,next}){
 const r=recordFor(context);if(context.request.method!=='POST'||new URL(context.request.url).pathname!==PATH||context.request!==r.request||r.requestValidated!==true)fail('ECR_SECTION11_REQUEST_CHANGED');
 if(r.grant)fail('ECR_SECTION11_SINGLE_MUTATION_REQUIRED');
 if(!/^R21-[a-f0-9-]{36}$/.test(key||'')||next?.key!==key||next.owner!==r.owner)fail('ECR_SECTION11_ARTIFACT_OWNER_REQUIRED');
 if(r.body.reflectionConsent!==true||r.body.consent!==true)fail('ECR_SECTION11_EXPLICIT_REFLECTION_CONSENT_REQUIRED');
 if(r.body.action==='save'){if(previous||next.revision!==1||next.revoked!==false||r.body.retentionConsent!==true)fail('ECR_SECTION11_SAVE_BINDING_REQUIRED');}
 else if(['edit','revoke'].includes(r.body.action)){if(!previous||previous.owner!==r.owner||previous.key!==key||r.body.key!==key||previous.revision!==r.body.baseRevision||next.revision!==previous.revision+1||r.body.sourceDigest!==previous.sourceDigest)fail('ECR_SECTION11_REVISION_SOURCE_BINDING_REQUIRED');if((r.body.action==='revoke')!==(next.revoked===true))fail('ECR_SECTION11_ACTION_BINDING_REQUIRED');if(r.body.action==='edit'&&r.body.retentionConsent!==true)fail('ECR_SECTION11_RETENTION_CONSENT_REQUIRED');}
 else fail('ECR_SECTION11_ACTION_NOT_ALLOWED');
 if(r.body.action!=='revoke'&&(!/^[a-f0-9]{64}$/.test(next.sourceDigest||'')||next.qaReflectionConsent?.ownerAccountId!==r.owner))fail('ECR_SECTION11_SOURCE_DIGEST_REQUIRED');
 if(r.body.action!=='revoke'&&next.qaSourceMode!==(r.body.reflectionSource==='USER_DECLARATION'&&!Object.hasOwn(r.body,'selection')?'USER_DECLARATION':'PROFILE_REFERENCE'))fail('ECR_SECTION11_SOURCE_MODE_BINDING_REQUIRED');
 const id=await sha256Stable({subjectRef:r.owner,type:TYPE,key});r.grant={key,runtimeId:'CONT-'+id.slice(0,24).toUpperCase(),artifactId:'CONTA-'+id.slice(24,48).toUpperCase(),previous:previous?JSON.stringify(previous):null,next:JSON.stringify(next),action:r.body.action};
}
function guardedDb(r,raw,readOnly=false){const readonly=guardD1Binding(raw,'READ_ONLY');
 const checkRead=(sql,args)=>{active(r);if(!isProvenReadSql(sql)||(/\b(?:runtimes|runtime_artifacts|runtime_users|users|account_verified_sessions)\b/i.test(sql)&&!args.includes(r.owner)))fail('ECR_SECTION11_OWNER_READ_REQUIRED');return readonly.prepare(sql).bind(...args);};
 const checkWrite=(sql,args)=>{active(r);if(readOnly)fail('ECR_SECTION11_PROFILE_SOURCE_READ_ONLY');const g=r.grant;if(!g)fail('ECR_SECTION11_MUTATION_NOT_AUTHORIZED');const s=norm(sql);
  if(g.action==='save'&&s==='INSERT OR IGNORE INTO runtime_users (user_id,status,created_at,updated_at) VALUES (?1,?2,?3,?3)'&&args[0]===r.owner&&args[1]==='active')return;
  if(g.action==='save'&&s==='INSERT OR IGNORE INTO runtimes (runtime_id,user_id,status,current_stage,schema_version,state,created_at,updated_at) VALUES (?1,?2,?3,?4,?5,?6,?7,?7)'&&args[0]===g.runtimeId&&args[1]===r.owner&&args[2]==='active'&&args[3]==='continuity'&&args[4]==='phi-os.continuity-runtime.v1'&&args[5]===JSON.stringify({continuity:true,type:TYPE,key:g.key}))return;
  if(g.action==='save'&&s==='INSERT INTO runtime_artifacts (artifact_id,runtime_id,artifact_type,stage,payload,schema_version,created_at,updated_at) VALUES (?1,?2,?3,?4,?5,?6,?7,?7) ON CONFLICT(artifact_id) DO UPDATE SET payload=excluded.payload,updated_at=excluded.updated_at'&&args[0]===g.artifactId&&args[1]===g.runtimeId&&args[2]===TYPE&&args[3]==='continuity'&&args[4]===g.next&&args[5]==='phi-os.continuity-artifact.v1')return;
  if(['edit','revoke'].includes(g.action)&&s==='UPDATE runtime_artifacts SET payload=?,updated_at=? WHERE artifact_id=? AND payload=?'&&args[0]===g.next&&args[2]===g.artifactId&&args[3]===g.previous)return;
  fail('ECR_SECTION11_SQL_SCOPE_DENIED');
 };
 const statement=(sql,args=[])=>{const out=Object.freeze({bind:(...a)=>statement(sql,a),first:async(...a)=>checkRead(sql,args).first(...a),all:async(...a)=>checkRead(sql,args).all(...a),raw:async(...a)=>checkRead(sql,args).raw(...a),run:async()=>{checkWrite(sql,args);return raw.prepare(sql).bind(...args).run();}});statements.set(out,{sql,args,record:r,readOnly});return out;};
 return Object.freeze({prepare:sql=>statement(sql),batch:async stmts=>{const original=stmts.map(st=>{const info=statements.get(st);if(!info||info.record!==r||info.readOnly!==readOnly)fail('ECR_SECTION11_FOREIGN_STATEMENT_DENIED');checkWrite(info.sql,info.args);return raw.prepare(info.sql).bind(...info.args);});return raw.batch(original);}});
}
// Capture only a finite factory from the existing second binding to the same Sandbox DB.
// Root calls this before the original sealIsolatedAuthBinding hides that raw binding.
export function sealIsolatedEcrSection11Binding(env){
 if(privateBindings.has(env))return;
 if(env.PHIOS_ISOLATED_ECR_SECTION11_ENABLED!=='true'||env.PHIOS_ENVIRONMENT!=='qa'||env.PHIOS_D1_MAINTENANCE_MODE!=='READ_ONLY'||env.PHIOS_ISOLATED_D1_DATABASE_ID!=='c2c6e313-9bc8-4fd4-89b1-36f3d764dad8')return;
 const db=env.ISOLATED_AUTH_DB;if(!db?.prepare||!db?.batch)return;
 privateBindings.set(env,r=>({readDb:guardedDb(r,db,true),writeDb:guardedDb(r,db,false)}));
}
export async function createIsolatedEcrSection11Scope(context){
 const env=context.env||{},u=new URL(context.request.url);if(env.PHIOS_ISOLATED_ECR_SECTION11_ENABLED!=='true')return null;
 if(env.PHIOS_ENVIRONMENT!=='qa'||env.PHIOS_D1_MAINTENANCE_MODE!=='READ_ONLY'||env.PHIOS_ISOLATED_D1_DATABASE_ID!=='c2c6e313-9bc8-4fd4-89b1-36f3d764dad8'||u.origin!==env.PHIOS_ISOLATED_TEST_ORIGIN||u.origin!=='https://qa.phios-github.pages.dev'||u.pathname!==PATH||!['GET','POST'].includes(context.request.method))fail('ECR_SECTION11_QA_ENVIRONMENT_REQUIRED');
 let policy;try{policy=JSON.parse(env.PHIOS_ECR_SECTION11_SCOPE_JSON);}catch{fail('ECR_SECTION11_SERVER_POLICY_REQUIRED');}const fields=['scopeRef','ownerAccountId','notBefore','notAfter'];if(!policy||Object.keys(policy).length!==fields.length||Object.keys(policy).some(k=>!fields.includes(k))||typeof policy.scopeRef!=='string'||!policy.scopeRef||!/^oidc_[a-f0-9]{64}$/.test(policy.ownerAccountId||''))fail('ECR_SECTION11_SERVER_POLICY_REQUIRED');
 const start=Date.parse(policy.notBefore),end=Date.parse(policy.notAfter);if(!Number.isFinite(start)||!Number.isFinite(end)||start>now()||end<=now()||end-start>1800000)fail('ECR_SECTION11_POLICY_WINDOW_INVALID');
 const access=await verifyCloudflareAccessJwt({jwt:context.request.headers.get('cf-access-jwt-assertion')||'',teamDomain:env.PHIOS_TEST_ACCESS_TEAM_DOMAIN,audiences:new Set(String(env.PHIOS_TEST_ACCESS_AUD||'').split(',').filter(Boolean)),allowedEmails:new Set(String(env.PHIOS_TEST_ACCESS_EMAILS||'').split(',').map(s=>s.trim().toLowerCase()).filter(Boolean)),fetchImpl:(url,options)=>fetch(url,{...options,redirect:'manual',signal:AbortSignal.timeout(10000)})});
 const identity=await authenticate({...context,env:{...env,RUNTIME_DB:guardD1Binding(env.RUNTIME_DB,'READ_ONLY'),ISOLATED_AUTH_DB:undefined}});if(!identity?.authenticated||identity.verified!==true||identity.userId!==policy.ownerAccountId)fail('ECR_SECTION11_CURRENT_OWNER_REQUIRED');
 let body=null,text='';if(context.request.method==='POST'){if(context.request.headers.get('origin')!==u.origin||context.request.headers.get('content-type')?.split(';')[0].trim()!=='application/json')fail('ECR_SECTION11_ORIGIN_JSON_REQUIRED');text=await context.request.clone().text();if(new TextEncoder().encode(text).length>20000)fail('ECR_SECTION11_INPUT_TOO_LARGE');try{body=JSON.parse(text);}catch{fail('ECR_SECTION11_JSON_REQUIRED');}if(!['save','edit','revoke'].includes(body?.action)||body.consent!==true||body.reflectionConsent!==true)fail('ECR_SECTION11_REFLECTION_CONSENT_REQUIRED');}
 const opaque=Object.freeze(Object.create(null)),r={owner:identity.userId,session:identity.sessionId,origin:u.origin,start,end:Math.min(end,access.expiresAt*1000),scopeRef:policy.scopeRef,body,request:context.request,requestValidated:false,requestHash:await hash(text),closed:false,grant:null,envs:new WeakSet()};issued.set(opaque,r);const privateFactory=privateBindings.get(env);if(!privateFactory)fail('ECR_SECTION11_PRIVATE_BINDING_NOT_SEALED');Object.assign(r,privateFactory(r));
 return Object.freeze({bindEnv:()=>{active(r);const scopedEnv={...env,RUNTIME_DB:context.request.method==='POST'?r.writeDb:r.readDb,REPORT_PROVIDER_LIVE_ALLOWED:'false',PHIOS_SHARED_PAID_REPORT_ENABLED:'false',PHIOS_CONTINUITY_PROVIDER_ENABLED:'false',PHIOS_MEMBERSHIP_KNOWLEDGE_EXECUTION_ENABLED:'false'};for(const name of Object.keys(scopedEnv))if(/^(OPENAI|ANTHROPIC|DEEPSEEK|GEMINI|GOOGLE_AI|OPENROUTER).*(API_KEY|ACCESS_TOKEN|SECRET)$/.test(name))delete scopedEnv[name];delete scopedEnv.ISOLATED_AUTH_DB;r.envs.add(scopedEnv);return {...context,env:scopedEnv,data:{...context.data,symbolicAccountIdentity:identity,ecrSection11Capability:opaque}};},close:()=>{r.closed=true;}});
}
