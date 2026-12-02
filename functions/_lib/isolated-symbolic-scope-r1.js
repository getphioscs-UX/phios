import {canonicalJson} from '../document-assembly/canonical-json.js';
import {sha256Hex} from '../commerce/commerce-crypto.js';

export const SYMBOLIC_RETENTION_ACK='SYMBOLIC_ACCOUNT_RETENTION_ACK_V1';
export const SYMBOLIC_SAVE_POLICY='SYMBOLIC-ACCOUNT-EXPLICIT-SAVE-v1';
const norm=s=>String(s).trim().replace(/\s+/g,' ');
const session="SELECT s.user_id FROM account_verified_sessions s JOIN users u ON u.user_id=s.user_id WHERE s.session_hash=? AND s.user_id=? AND s.issuer=? AND s.expires_at>? AND s.revoked_at IS NULL AND u.status='active'";
const read="SELECT r.runtime_id,a.artifact_id,a.payload,r.created_at,a.updated_at FROM runtimes r JOIN runtime_artifacts a ON a.runtime_id=r.runtime_id WHERE r.user_id=?1 AND r.runtime_id=?2 AND a.artifact_type=?3 LIMIT 1";
const reads=new Map([[session,1],[read,0],['SELECT status FROM runtimes WHERE runtime_id=? AND user_id=?',1],["SELECT COUNT(*) AS n FROM sqlite_master WHERE type='table' AND name IN ('account_provider_subjects','account_verified_sessions')",null]]);
const writes=[
 "INSERT INTO runtime_users (user_id,status,created_at,updated_at) VALUES (?1,'active',?2,?2) ON CONFLICT(user_id) DO UPDATE SET updated_at=excluded.updated_at",
 "INSERT OR IGNORE INTO runtimes (runtime_id,user_id,status,current_stage,schema_version,state,created_at,updated_at) VALUES (?1,?2,'active',?3,?4,?5,?6,?6)",
 'INSERT OR IGNORE INTO runtime_artifacts (artifact_id,runtime_id,artifact_type,stage,payload,schema_version,created_at,updated_at) VALUES (?1,?2,?3,?4,?5,?6,?7,?7)',
 "INSERT OR IGNORE INTO runtime_events (event_id,runtime_id,event_type,payload,event_version,created_at) VALUES (?1,?2,'symbolic.reading.saved',?3,'1.0.0',?4)"
];
const deny=()=>{throw Object.assign(Error('ISOLATED_SYMBOLIC_SQL_DENIED'),{status:503});};
export function hasSymbolicRetentionAcknowledgement(reading,owner){
 const ack=reading?.retentionAcknowledgement;
 return ack?.schemaVersion===SYMBOLIC_RETENTION_ACK&&ack.policyVersion===SYMBOLIC_SAVE_POLICY&&ack.ownerAccountId===owner&&Number.isFinite(Date.parse(ack.acceptedAt));
}
// Only one native save batch. No standalone writes, arbitrary SQL or raw binding.
export function isolatedSymbolicDatabase(db,owner){
 if(typeof owner!=='string'||!owner)return deny();
 const statements=new WeakMap();
 const project=(sql,s,values=[])=>{
  const writeIndex=writes.indexOf(sql),p=Object.create(null);
  p.bind=(...v)=>{if(reads.has(sql)&&reads.get(sql)!==null&&v[reads.get(sql)]!==owner)return deny();return project(sql,s.bind(...v),v);};
  for(const method of ['first','all','raw'])p[method]=writeIndex>=0?deny:(...v)=>s[method](...v);
  p.run=deny;statements.set(p,{sql,s,values,writeIndex});return Object.freeze(p);
 };
 const cap=Object.create(null);
 cap.prepare=sql=>{const n=norm(sql);if(!reads.has(n)&&!writes.includes(n))return deny();return project(n,db.prepare(sql));};
 cap.batch=async list=>{
  if(!Array.isArray(list)||list.length!==4)return deny();
  const rows=list.map(s=>statements.get(s));if(rows.some((r,i)=>!r||r.writeIndex!==i))return deny();
  const [user,runtime,artifact,event]=rows.map(r=>r.values);
  let payload,state,notice;try{payload=JSON.parse(artifact[4]);state=JSON.parse(runtime[4]);notice=JSON.parse(event[2]);}catch{return deny();}
  if(user[0]!==owner||runtime[1]!==owner||!['TAROT','I_CHING'].includes(payload.methodCode)||payload.schemaVersion!=='PHI-OS-SYMBOLIC-READING-PERSISTENCE-v1.0.0'||!hasSymbolicRetentionAcknowledgement(payload,owner)||Object.hasOwn(payload,'readingIntake')||Object.hasOwn(payload.publicReadingView||{},'readingIntake')||payload.contextConsent?.currentRealityContextUsed||payload.contextConsent?.contextItems?.length)return deny();
  const fingerprint=await sha256Hex(canonicalJson([owner,payload.methodCode,payload.question,payload.drawEvidence,payload.projection,payload.publicReadingView]));
  const rid='symbolic_reading_'+fingerprint,aid='symbolic_artifact_'+fingerprint;
  if(runtime[0]!==rid||artifact[0]!==aid||artifact[1]!==rid||event[0]!=='symbolic_event_'+fingerprint||event[1]!==rid||artifact[2]!=='symbolic_reading'||state.artifactId!==aid||state.methodCode!==payload.methodCode||notice.artifactId!==aid||notice.methodCode!==payload.methodCode||notice.retentionExplicit!==true)return deny();
  return db.batch(rows.map(r=>r.s));
 };
 for(const method of ['exec','dump','withSession'])cap[method]=deny;
 return Object.freeze(cap);
}
