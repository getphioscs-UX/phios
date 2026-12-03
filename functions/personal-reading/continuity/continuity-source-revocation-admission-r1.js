export const SOURCE_REVOCATION_SCHEMA_VERSION='CONTINUITY_SOURCE_REVOCATION_V22';
export const SOURCE_REVOCATION_MIGRATION=Object.freeze({"version":22,"name":"continuity_source_revocation","file_name":"db/migration-candidates/0022_continuity_source_revocation.sql","checksum":"f226fc9f7243d95caf33051bff3f98a4c06f3c553d88f5aa725f20e44501c65d"});
function freezeProofData(v){if(v&&typeof v==='object'){for(const value of Object.values(v))freezeProofData(value);Object.freeze(v);}return v;}
export const QA_SELECTED_SCHEMA_BASE=freezeProofData({"file":"PF-ISOLATED-MEMBERSHIP-SCHEMA-APPLICATION-20261201.json","sha256":"ef97aab4fdbd66f768fea91869b3e764a27a68f641b413ea6df1f7c140c9e662","sources":[{"path":"db/migration-candidates/0018_continuity_quota_units.sql","sha256":"0963a4c4d471a6dcf3b3d0386a32795aa4188c6aca40a9214262d8f356e63b67"},{"path":"db/migration-candidates/0019_continuity_ask_credit_allocations.sql","sha256":"80b9b94d50b6f9b1979c0fa5f86f66548910538b2e11f04781340edbf81503af"},{"path":"db/migration-candidates/0021_continuity_zero_call_outcomes_successor.sql","sha256":"a7924d623695a7414785ab75ecf7d2910780c23b23201bbcd704725be088f619"}]});
export const QA_SELECTED_SCHEMA_PRECHECK=Object.freeze({"file":"PR24-QA-MEMBERSHIP-MIGRATION-PRECHECK-20261203.json","sha256":"9d1cea5c1f04aba6a56bab907894f062b722daac3eac1e9979345304dc775874"});
export const QA_SELECTED_SCHEMA_RECEIPT_FILE='PR24-QA-CONTINUITY-SOURCE-REVOCATION-APPLICATION-20261203.json';
export const QA_SELECTED_SCHEMA_COLUMN_SQL="SELECT name,type,\"notnull\" FROM pragma_table_info('continuity_quota_units')";
const newColumns=['revoked_at','revocation_source_id','revocation_payload_json'];
const qaRuntime=env=>env?.PHIOS_ENVIRONMENT==='qa'&&env.STRIPE_ENVIRONMENT==='QA'&&env.PHIOS_D1_MAINTENANCE_MODE==='READ_ONLY';
const qaSelected=env=>qaRuntime(env)&&env.PHIOS_ISOLATED_CUSTOMER_ACCEPTANCE==='true'&&env.PHIOS_ISOLATED_D1_DATABASE_ID==='c2c6e313-9bc8-4fd4-89b1-36f3d764dad8';
function exact(a,b){if(a===b)return true;if(!a||!b||typeof a!=='object'||typeof b!=='object'||Array.isArray(a)!==Array.isArray(b))return false;const ak=Object.keys(a).sort(),bk=Object.keys(b).sort();return ak.length===bk.length&&ak.every((k,i)=>k===bk[i]&&exact(a[k],b[k]));}
function completeColumns(columns){return Array.isArray(columns)&&newColumns.every(name=>columns.some(c=>c.name===name&&String(c.type).toUpperCase()==='TEXT'&&c.notnull===0));}
async function qaSelectedReceipt(env){
 if(!qaSelected(env))return false;
 const raw=env.PHIOS_CONTINUITY_SOURCE_REVOCATION_QA_RECEIPT,sha=env.PHIOS_CONTINUITY_SOURCE_REVOCATION_QA_RECEIPT_SHA256;
 if(typeof raw!=='string'||raw.length>16384||typeof sha!=='string'||!/^[a-f0-9]{64}$/.test(sha))return false;
 const digest=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(raw))),n=>n.toString(16).padStart(2,'0')).join('');if(digest!==sha)return false;
 let p;try{p=JSON.parse(raw);}catch{return false;}
 const applied=Date.parse(p?.appliedAt),keys=['receiptVersion','receiptFile','status','schemaVersion','databaseId','environment','installationMode','migration','baseReceipt','precheckReceipt','appliedAt','historyWritten','productionAccessed'];
 if(!p||Object.keys(p).length!==keys.length||keys.some(k=>!Object.hasOwn(p,k))||p.receiptVersion!=='PHIOS_QA_SELECTED_SCHEMA_PROOF_V1'||p.receiptFile!==QA_SELECTED_SCHEMA_RECEIPT_FILE||p.status!=='QA_SELECTED_SCHEMA_APPLIED_VERIFIED'||p.schemaVersion!==SOURCE_REVOCATION_SCHEMA_VERSION||p.databaseId!=='c2c6e313-9bc8-4fd4-89b1-36f3d764dad8'||p.environment!=='qa'||p.installationMode!=='QA_SELECTED_SQL_NO_HISTORY_WRITE'||p.historyWritten!==false||p.productionAccessed!==false||!exact(p.migration,SOURCE_REVOCATION_MIGRATION)||!exact(p.baseReceipt,QA_SELECTED_SCHEMA_BASE)||!exact(p.precheckReceipt,QA_SELECTED_SCHEMA_PRECHECK)||typeof p.appliedAt!=='string'||!Number.isFinite(applied)||applied<1796125520242||applied>Date.now()+30000)return false;
 return true;
}
const blocked=()=>{throw Object.assign(Error('CONTINUITY_SOURCE_REVOCATION_SCHEMA_NOT_ADMITTED'),{code:'CONTINUITY_SOURCE_REVOCATION_SCHEMA_NOT_ADMITTED',status:503});};
// Only server configuration selects this schema; a client flag cannot admit migration.
export async function sourceRevocationAdmitted(env){
 const selected=env?.PHIOS_CONTINUITY_SOURCE_REVOCATION_VERSION;
 if(selected===undefined||selected===null||selected===''){
  if(!env?.RUNTIME_DB?.prepare)return false;
  if(qaRuntime(env)){const columns=(await env.RUNTIME_DB.prepare(QA_SELECTED_SCHEMA_COLUMN_SQL).bind().all()).results;if(Array.isArray(columns)&&columns.some(c=>newColumns.includes(c.name)))blocked();}
  let installed;
  try{installed=await env.RUNTIME_DB.prepare('SELECT version FROM runtime_migration_history WHERE version=?').bind(22).first();}
  catch(error){if(/^(?:D1_ERROR: )?no such table: (?:main\.)?runtime_migration_history(?:: SQLITE_ERROR)?$/.test(error?.message||''))return false;throw error;}
  if(installed)blocked();
  return false;
 }
 if(selected!==SOURCE_REVOCATION_SCHEMA_VERSION||!env?.RUNTIME_DB?.prepare)blocked();
 let row,columns;
 try{row=await env.RUNTIME_DB.prepare('SELECT version,name,file_name,checksum FROM runtime_migration_history WHERE version=?').bind(22).first();columns=(await env.RUNTIME_DB.prepare(!row&&qaSelected(env)?QA_SELECTED_SCHEMA_COLUMN_SQL:'PRAGMA table_info(continuity_quota_units)').bind().all()).results;}catch{blocked();}
 if(!completeColumns(columns))blocked();
 if(row){if(Object.entries(SOURCE_REVOCATION_MIGRATION).some(([k,v])=>row[k]!==v))blocked();return true;}
 if(!await qaSelectedReceipt(env))blocked();
 return true;
}
