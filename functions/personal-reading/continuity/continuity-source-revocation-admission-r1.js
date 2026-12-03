export const SOURCE_REVOCATION_SCHEMA_VERSION='CONTINUITY_SOURCE_REVOCATION_V22';
export const SOURCE_REVOCATION_MIGRATION=Object.freeze({"version":22,"name":"continuity_source_revocation","file_name":"db/migration-candidates/0022_continuity_source_revocation.sql","checksum":"f226fc9f7243d95caf33051bff3f98a4c06f3c553d88f5aa725f20e44501c65d"});
const blocked=()=>{throw Object.assign(Error('CONTINUITY_SOURCE_REVOCATION_SCHEMA_NOT_ADMITTED'),{code:'CONTINUITY_SOURCE_REVOCATION_SCHEMA_NOT_ADMITTED',status:503});};
// Only server configuration selects this schema; a client flag cannot admit migration.
export async function sourceRevocationAdmitted(env){
 const selected=env?.PHIOS_CONTINUITY_SOURCE_REVOCATION_VERSION;
 if(selected===undefined||selected===null||selected===''){
  if(!env?.RUNTIME_DB?.prepare)return false;
  let installed;
  try{installed=await env.RUNTIME_DB.prepare('SELECT version FROM runtime_migration_history WHERE version=?').bind(22).first();}
  catch(error){if(/^(?:D1_ERROR: )?no such table: (?:main\.)?runtime_migration_history(?:: SQLITE_ERROR)?$/.test(error?.message||''))return false;throw error;}
  if(installed)blocked();
  return false;
 }
 if(selected!==SOURCE_REVOCATION_SCHEMA_VERSION||!env?.RUNTIME_DB?.prepare)blocked();
 let row,columns;
 try{row=await env.RUNTIME_DB.prepare('SELECT version,name,file_name,checksum FROM runtime_migration_history WHERE version=?').bind(22).first();columns=(await env.RUNTIME_DB.prepare('PRAGMA table_info(continuity_quota_units)').bind().all()).results;}catch{blocked();}
 if(!row||Object.entries(SOURCE_REVOCATION_MIGRATION).some(([k,v])=>row[k]!==v)||!Array.isArray(columns)||['revoked_at','revocation_source_id','revocation_payload_json'].some(name=>!columns.some(c=>c.name===name&&String(c.type).toUpperCase()==='TEXT'&&c.notnull===0)))blocked();
 return true;
}
