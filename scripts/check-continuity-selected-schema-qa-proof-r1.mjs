import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {createRequire} from 'node:module';
import {pathToFileURL} from 'node:url';
import {DatabaseSync} from 'node:sqlite';
const ROOT=path.resolve(process.env.ROOT||process.cwd()),requireRoot=createRequire(path.join(ROOT,'package.json'));
const {build}=requireRoot('esbuild'),L=await import(pathToFileURL(path.join(ROOT,'scripts/runtime-migration-loader.mjs')));
const modules={
 'functions/personal-reading/continuity/continuity-source-revocation-admission-r1.js':['sourceRevocationAdmitted','SOURCE_REVOCATION_SCHEMA_VERSION','SOURCE_REVOCATION_MIGRATION','QA_SELECTED_SCHEMA_BASE','QA_SELECTED_SCHEMA_PRECHECK','QA_SELECTED_SCHEMA_RECEIPT_FILE','QA_SELECTED_SCHEMA_COLUMN_SQL'],
 'functions/_lib/d1-maintenance-guard.js':['guardD1Binding','isProvenReadSql'],
 'functions/_lib/isolated-stripe-webhook-scope-r1.js':['isIsolatedStripeWebhookSqlAllowed'],
 'functions/runtime/migrations/migration-runner.js':['MIGRATION_HISTORY_TABLE_SQL','applyRuntimeMigrations']
};
const dir=fs.mkdtempSync(path.join(os.tmpdir(),'qa-selected-schema-proof-'));
await build({stdin:{contents:Object.entries(modules).map(([p,n])=>'export {'+n.join(',')+'} from '+JSON.stringify(path.join(ROOT,p))+';').join('\n'),resolveDir:ROOT,sourcefile:'qa-selected-schema-proof-entry.js'},bundle:true,platform:'node',format:'cjs',outfile:path.join(dir,'source.cjs')});
const A=createRequire(path.join(dir,'loader.cjs'))('./source.cjs'),sha=v=>createHash('sha256').update(v).digest('hex'),checks=[];
const qa={PHIOS_ENVIRONMENT:'qa',STRIPE_ENVIRONMENT:'QA',PHIOS_D1_MAINTENANCE_MODE:'READ_ONLY',PHIOS_ISOLATED_CUSTOMER_ACCEPTANCE:'true',PHIOS_ISOLATED_D1_DATABASE_ID:'c2c6e313-9bc8-4fd4-89b1-36f3d764dad8',PHIOS_CONTINUITY_SOURCE_REVOCATION_VERSION:A.SOURCE_REVOCATION_SCHEMA_VERSION};
function selected(full=true){
 const sqlite=new DatabaseSync(':memory:');sqlite.exec(A.MIGRATION_HISTORY_TABLE_SQL);
 for(const item of A.QA_SELECTED_SCHEMA_BASE.sources){const raw=fs.readFileSync(path.join(ROOT,item.path));assert.equal(sha(raw),item.sha256);sqlite.exec(raw.toString('utf8'));}
 if(full)sqlite.exec(fs.readFileSync(path.join(ROOT,A.SOURCE_REVOCATION_MIGRATION.file_name),'utf8'));
 const db=L.createSqliteD1Adapter(sqlite);return {sqlite,db,env:{...qa,RUNTIME_DB:A.guardD1Binding(db,'READ_ONLY')}};
}
function syntheticProof(){return {receiptVersion:'PHIOS_QA_SELECTED_SCHEMA_PROOF_V1',receiptFile:A.QA_SELECTED_SCHEMA_RECEIPT_FILE,status:'QA_SELECTED_SCHEMA_APPLIED_VERIFIED',schemaVersion:A.SOURCE_REVOCATION_SCHEMA_VERSION,databaseId:qa.PHIOS_ISOLATED_D1_DATABASE_ID,environment:'qa',installationMode:'QA_SELECTED_SQL_NO_HISTORY_WRITE',migration:structuredClone(A.SOURCE_REVOCATION_MIGRATION),baseReceipt:structuredClone(A.QA_SELECTED_SCHEMA_BASE),precheckReceipt:structuredClone(A.QA_SELECTED_SCHEMA_PRECHECK),appliedAt:new Date(Date.now()-1000).toISOString(),historyWritten:false,productionAccessed:false};}
function configure(env,p=syntheticProof()){const raw=JSON.stringify(p);env.PHIOS_CONTINUITY_SOURCE_REVOCATION_QA_RECEIPT=raw;env.PHIOS_CONTINUITY_SOURCE_REVOCATION_QA_RECEIPT_SHA256=sha(raw);return env;}
const test=async(name,fn)=>{await fn();checks.push({name,status:'PASS_LOCAL_SYNTHETIC'});};
await test('one fixed schema SELECT works through actual READ_ONLY; other schema/write statements remain denied',async()=>{
 const q=A.QA_SELECTED_SCHEMA_COLUMN_SQL;assert(A.isProvenReadSql(q));assert(A.isProvenReadSql(' \n'+q.replaceAll(' ','\t')+' '));assert(A.isIsolatedStripeWebhookSqlAllowed(q));
 for(const bad of [q.replace('continuity_quota_units','users'),q.replace('name,type,"notnull"','*'),'PRAGMA table_info(continuity_quota_units)',q+'; DELETE FROM users',q+' --comment',q.replace("'continuity_quota_units'",'?')]){assert.equal(A.isProvenReadSql(bad),false);}
 const f=selected(false);await f.env.RUNTIME_DB.prepare(q).bind().all();assert.throws(()=>f.env.RUNTIME_DB.prepare(q).bind().run());assert.throws(()=>f.env.RUNTIME_DB.batch([]));assert.throws(()=>f.env.RUNTIME_DB.exec('DELETE FROM continuity_quota_units'));f.sqlite.close();
});
await test('empty-history selected QA schema accepts exact typed receipt/hash/columns without creating history',async()=>{
 const f=selected();configure(f.env);assert.equal(await A.sourceRevocationAdmitted(f.env),true);assert.equal(f.sqlite.prepare('SELECT COUNT(*) n FROM runtime_migration_history').get().n,0);f.sqlite.close();
});
await test('missing or nonnullable/nonTEXT columns reject even a pinned receipt',async()=>{
 for(const column of ['revoked_at','revocation_source_id','revocation_payload_json']){const f=selected();f.sqlite.exec('ALTER TABLE continuity_quota_units DROP COLUMN '+column);configure(f.env);await assert.rejects(()=>A.sourceRevocationAdmitted(f.env),/SCHEMA_NOT_ADMITTED/);f.sqlite.close();}
 const f=selected();f.sqlite.exec('ALTER TABLE continuity_quota_units DROP COLUMN revoked_at; ALTER TABLE continuity_quota_units ADD COLUMN revoked_at INTEGER');configure(f.env);await assert.rejects(()=>A.sourceRevocationAdmitted(f.env),/SCHEMA_NOT_ADMITTED/);f.sqlite.close();const n=selected();n.sqlite.exec("ALTER TABLE continuity_quota_units DROP COLUMN revoked_at; ALTER TABLE continuity_quota_units ADD COLUMN revoked_at TEXT NOT NULL DEFAULT ''");configure(n.env);await assert.rejects(()=>A.sourceRevocationAdmitted(n.env),/SCHEMA_NOT_ADMITTED/);n.sqlite.close();
});
await test('wrong receipt/hash/base/checksum/DB and a client boolean cannot admit QA',async()=>{
 const f=selected();const bads=[p=>p.migration.checksum='0'.repeat(64),p=>p.baseReceipt.sha256='0'.repeat(64),p=>p.precheckReceipt.sha256='0'.repeat(64),p=>p.databaseId='foreign',p=>p.appliedAt=new Date(Date.now()+86400000).toISOString()];
 for(const mutate of bads){const p=syntheticProof();mutate(p);configure(f.env,p);await assert.rejects(()=>A.sourceRevocationAdmitted(f.env),/SCHEMA_NOT_ADMITTED/);}
 configure(f.env);f.env.PHIOS_CONTINUITY_SOURCE_REVOCATION_QA_RECEIPT_SHA256='0'.repeat(64);await assert.rejects(()=>A.sourceRevocationAdmitted(f.env),/SCHEMA_NOT_ADMITTED/);
 configure(f.env,{verified:true});await assert.rejects(()=>A.sourceRevocationAdmitted(f.env),/SCHEMA_NOT_ADMITTED/);configure(f.env);f.env.PHIOS_ISOLATED_D1_DATABASE_ID='foreign';await assert.rejects(()=>A.sourceRevocationAdmitted(f.env),/SCHEMA_NOT_ADMITTED/);f.sqlite.close();
});
await test('generic guarded legacy QA stays false with no new columns; any new column and deleted proof/flag fails closed',async()=>{
 const old=selected(false);delete old.env.PHIOS_CONTINUITY_SOURCE_REVOCATION_VERSION;assert.equal(await A.sourceRevocationAdmitted(old.env),false);old.sqlite.exec('ALTER TABLE continuity_quota_units ADD COLUMN revoked_at TEXT');await assert.rejects(()=>A.sourceRevocationAdmitted(old.env),/SCHEMA_NOT_ADMITTED/);old.sqlite.close();
 const f=selected();configure(f.env);delete f.env.PHIOS_CONTINUITY_SOURCE_REVOCATION_VERSION;delete f.env.PHIOS_CONTINUITY_SOURCE_REVOCATION_QA_RECEIPT;delete f.env.PHIOS_CONTINUITY_SOURCE_REVOCATION_QA_RECEIPT_SHA256;await assert.rejects(()=>A.sourceRevocationAdmitted(f.env),/SCHEMA_NOT_ADMITTED/);f.sqlite.close();
});
await test('Production rejects selected QA proof while original proper full-history22 branch stays unchanged',async()=>{
 const f=selected();configure(f.env);const prod={...f.env,PHIOS_ENVIRONMENT:'production',STRIPE_ENVIRONMENT:'LIVE',RUNTIME_DB:f.db};await assert.rejects(()=>A.sourceRevocationAdmitted(prod),/SCHEMA_NOT_ADMITTED/);f.sqlite.close();
 const sqlite=new DatabaseSync(':memory:'),db=L.createSqliteD1Adapter(sqlite),loaded=L.loadRuntimeMigrations(ROOT),candidate=loaded.registry.candidates.filter(m=>[19,20,21,22].includes(m.version)).map(m=>({...m,schema_id:m.schema_id||'local-proof-history-fixture.'+m.name,immutable:true,sql:fs.readFileSync(path.join(ROOT,m.file),'utf8')}));await A.applyRuntimeMigrations({db,migrations:[...loaded.migrations,...candidate]});assert.equal(await A.sourceRevocationAdmitted({...qa,PHIOS_ENVIRONMENT:'production',STRIPE_ENVIRONMENT:'LIVE',RUNTIME_DB:db}),true);assert.equal(sqlite.prepare('SELECT COUNT(*) n FROM runtime_migration_history').get().n,22);sqlite.close();
});
console.log(JSON.stringify({check:'continuity-selected-schema-qa-proof-r1',status:'PASS',root:ROOT,overlayLoaded:false,checks,proofsAreSyntheticFixtureOnly:true,realAppliedReceiptGenerated:false,realSchemaInstalled:false,realD1Writes:0,providerCalls:0,productionTouched:false},null,2));
