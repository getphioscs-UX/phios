import {isolatedSelfSourceCapability} from './isolated-self-source-scope-r1.js';
import {isolatedNativeDraftCapability} from './isolated-native-draft-scope-r1.js';
import {isolatedPersonDatabase} from './isolated-person-scope-r1.js';
import {isolatedSymbolicDatabase} from './isolated-symbolic-scope-r1.js';
// A test-only server capability; Access never substitutes for the native Account session.
export const ISOLATED_D1_ID='c2c6e313-9bc8-4fd4-89b1-36f3d764dad8';
export function isolatedCustomerScope(context){
 const e=context.env||{},u=new URL(context.request.url),a=context.data?.isolatedTestAccess;
 return e.PHIOS_ISOLATED_CUSTOMER_ACCEPTANCE==='true'&&e.PHIOS_ENVIRONMENT==='qa'&&e.PHIOS_D1_MAINTENANCE_MODE==='READ_ONLY'&&e.PHIOS_ISOLATED_D1_DATABASE_ID===ISOLATED_D1_ID&&u.origin===e.PHIOS_ISOLATED_TEST_ORIGIN&&u.protocol==='https:'&&a?.verified===true&&Object.isFrozen(a)&&a.expiresAt>Date.now()/1000&&typeof a.email==='string';
}
const normalize=sql=>String(sql).trim().replace(/\s+/g,' ');
const reads=new Set([
 "SELECT COUNT(*) AS n FROM sqlite_master WHERE type='table' AND name IN ('account_provider_subjects','account_verified_sessions')",
 'SELECT u.user_id,u.status FROM account_provider_subjects p JOIN users u ON u.user_id=p.user_id WHERE p.issuer=? AND p.subject=?',
 "SELECT s.user_id FROM account_verified_sessions s JOIN users u ON u.user_id=s.user_id WHERE s.session_hash=? AND s.user_id=? AND s.issuer=? AND s.expires_at>? AND s.revoked_at IS NULL AND u.status='active'"
]);
const writes=new Set([
 "INSERT OR IGNORE INTO users(user_id,email,display_name,role,status,created_at,updated_at) VALUES(?,NULL,NULL,'explorer','active',?,?)",
 'INSERT OR IGNORE INTO account_provider_subjects(issuer,subject,user_id,created_at) VALUES(?,?,?,?)',
 'INSERT INTO account_verified_sessions(session_hash,user_id,issuer,expires_at,created_at) VALUES(?,?,?,?,?)',
 'UPDATE account_verified_sessions SET revoked_at=? WHERE session_hash=? AND user_id=?'
]);
// No escape hatch, original binding, transaction control, arbitrary SQL or ambient write flag.
export function isolatedAuthDatabase(db){
 const statements=new WeakMap(),deny=()=>{throw Object.assign(Error('ISOLATED_AUTH_SQL_DENIED'),{status:503});};
 const project=(s,write)=>{const p=Object.create(null);p.bind=(...v)=>project(s.bind(...v),write);for(const m of ['first','all','raw'])p[m]=write?deny:(...v)=>s[m](...v);p.run=write?(...v)=>s.run(...v):deny;statements.set(p,{s,write});return Object.freeze(p);};
 const cap=Object.create(null);cap.prepare=sql=>{const n=normalize(sql);if(!reads.has(n)&&!writes.has(n))return deny();return project(db.prepare(sql),writes.has(n));};
 cap.batch=list=>{if(!Array.isArray(list)||list.length!==2||list.some(s=>!statements.get(s)?.write))return deny();return db.batch(list.map(s=>statements.get(s).s));};
 for(const m of ['exec','dump','withSession'])cap[m]=deny;return Object.freeze(cap);
}

const authCapabilities=new WeakMap(),personCapabilities=new WeakMap(),symbolicFactories=new WeakMap(),selfSourceFactories=new WeakMap(),nativeDraftFactories=new WeakMap();
export const isolatedNativeDraftMutationCapability=(env,actor,expiry)=>nativeDraftFactories.get(env)?.(actor,expiry)||null;
export const isolatedSelfSourceMutationCapability=(env,actor,expiry)=>selfSourceFactories.get(env)?.(actor,expiry)||null;
export const isolatedPersonCapability=env=>personCapabilities.get(env)||null;
export const isolatedSymbolicCapability=(env,owner)=>symbolicFactories.get(env)?.(owner)||null;
// A second binding to the SAME Sandbox database, never another database/store.
// Keep only a finite native-auth capability; no handler receives its raw binding.
export function sealIsolatedAuthBinding(env){
 if(authCapabilities.has(env))return authCapabilities.get(env);
 const db=env.ISOLATED_AUTH_DB;
 const enabled=env.PHIOS_ISOLATED_AUTH_WRITES==='true'&&env.PHIOS_ISOLATED_CUSTOMER_ACCEPTANCE==='true'&&env.PHIOS_ENVIRONMENT==='qa'&&env.PHIOS_D1_MAINTENANCE_MODE==='READ_ONLY'&&env.PHIOS_ISOLATED_D1_DATABASE_ID===ISOLATED_D1_ID;
 const cap=enabled&&db?.prepare&&db?.batch?isolatedAuthDatabase(db):null;
 const personEnabled=env.PHIOS_ISOLATED_PERSON_WRITES==='true'&&env.PHIOS_ISOLATED_CUSTOMER_ACCEPTANCE==='true'&&env.PHIOS_ENVIRONMENT==='qa'&&env.PHIOS_D1_MAINTENANCE_MODE==='READ_ONLY'&&env.PHIOS_ISOLATED_D1_DATABASE_ID===ISOLATED_D1_ID;
 personCapabilities.set(env,personEnabled&&db?.prepare?isolatedPersonDatabase(db):null);
 const symbolicEnabled=env.PHIOS_ISOLATED_SYMBOLIC_WRITES==='true'&&env.PHIOS_ISOLATED_CUSTOMER_ACCEPTANCE==='true'&&env.PHIOS_ENVIRONMENT==='qa'&&env.PHIOS_D1_MAINTENANCE_MODE==='READ_ONLY'&&env.PHIOS_ISOLATED_D1_DATABASE_ID===ISOLATED_D1_ID;
 symbolicFactories.set(env,symbolicEnabled&&db?.prepare&&db?.batch?owner=>isolatedSymbolicDatabase(db,owner):null);
 const selfEnabled=env.PHIOS_ISOLATED_SELF_SUBJECT_WRITES==='true'&&env.PHIOS_ISOLATED_CUSTOMER_ACCEPTANCE==='true'&&env.PHIOS_ENVIRONMENT==='qa'&&env.PHIOS_D1_MAINTENANCE_MODE==='READ_ONLY'&&env.PHIOS_ISOLATED_D1_DATABASE_ID===ISOLATED_D1_ID;
 selfSourceFactories.set(env,selfEnabled&&db?.prepare&&db?.batch?(actor,expiry)=>isolatedSelfSourceCapability(db,actor,expiry):null);
 const draftEnabled=env.PHIOS_ISOLATED_NATIVE_DRAFT_WRITES==='true'&&env.PHIOS_ISOLATED_CUSTOMER_ACCEPTANCE==='true'&&env.PHIOS_ENVIRONMENT==='qa'&&env.PHIOS_D1_MAINTENANCE_MODE==='READ_ONLY'&&env.PHIOS_ISOLATED_D1_DATABASE_ID===ISOLATED_D1_ID;
 nativeDraftFactories.set(env,draftEnabled&&db?.prepare&&db?.batch?(actor,expiry)=>isolatedNativeDraftCapability(db,actor,expiry):null);
 if(db){const deny=()=>{throw Error('ISOLATED_AUTH_BINDING_PRIVATE');};const blocked=Object.freeze(Object.assign(Object.create(null),{prepare:deny,batch:deny,exec:deny,dump:deny,withSession:deny}));Object.defineProperty(env,'ISOLATED_AUTH_DB',{value:blocked,writable:false,configurable:false,enumerable:true});}
 authCapabilities.set(env,cap);return cap;
}
