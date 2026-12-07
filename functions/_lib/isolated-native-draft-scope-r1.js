// Finite QA-only facade for the existing encrypted draft Owner. No raw DB export.
import {authenticate,requireSameOrigin} from '../account/oidc-auth.js';
import {loadCanonicalPerson} from '../account/canonical-person-store.js';
import {admitPersonUse} from '../account/person-use-policy.js';
import {draftApi,loadOwnedDraft} from '../account/financial-will-draft-store.js';
import {isolatedCustomerScope} from './isolated-customer-scope-r1.js';
const denied=(code,status=403)=>{throw Object.assign(Error(code),{code,status});};
const need=(v,c)=>{if(!v)denied(c);};
const only=(v,keys)=>v&&typeof v==='object'&&!Array.isArray(v)&&Object.keys(v).every(k=>keys.includes(k));
const id=v=>typeof v==='string'&&/^[A-Za-z0-9_-]{1,128}$/.test(v);
const digest=v=>typeof v==='string'&&/^[a-f0-9]{64}$/.test(v);
const fail="json_extract('{}','ISOLATED_NATIVE_DRAFT_ATOMIC_CONFLICT')";
const draftColumns='object_version,draft_type,schema_version,ciphertext,iv,key_version,digest,prior_digest,retention_id,consent_id,expires_at,created_at,legal_hold_reference';
const personColumns='version,digest,iv,ciphertext';
export const NATIVE_DRAFT_SQL=Object.freeze({
 SESSION:"SELECT s.user_id,s.issuer,s.expires_at FROM account_verified_sessions s JOIN users u ON u.user_id=s.user_id WHERE s.session_hash=? AND s.user_id=? AND s.issuer=? AND s.revoked_at IS NULL AND s.expires_at>unixepoch() AND u.status='active'",
 PERSON:`SELECT ${personColumns} FROM account_person_versions WHERE owner_account_id=? AND person_id=? ORDER BY version DESC LIMIT 1`,
 ROWS:`SELECT ${draftColumns} FROM account_financial_will_drafts WHERE user_id=? AND draft_id=? ORDER BY object_version`,
 LATEST:'SELECT * FROM account_financial_will_drafts WHERE user_id=? AND draft_id=? ORDER BY object_version DESC LIMIT 1',
 VERSION:'SELECT * FROM account_financial_will_drafts WHERE user_id=? AND draft_id=? AND object_version=?',
 HOLDS:'SELECT draft_id,legal_hold_reference FROM account_financial_will_drafts WHERE user_id=? AND draft_id=?',
 SAVE:'INSERT INTO account_financial_will_drafts(draft_id,user_id,draft_type,schema_version,object_version,ciphertext,iv,key_version,digest,prior_digest,retention_id,consent_id,expires_at,created_at) SELECT ?,?,?,?,?,?,?,?,?,?,?,?,?,? WHERE COALESCE((SELECT MAX(object_version) FROM account_financial_will_drafts WHERE user_id=? AND draft_id=?),0)=? AND NOT EXISTS(SELECT 1 FROM account_financial_will_drafts WHERE user_id=? AND draft_id=? AND legal_hold_reference IS NOT NULL)',
 AUDIT:'INSERT INTO account_fw_rights_audit(request_id,user_id,draft_id,right_code,state,decision_reason,created_at) SELECT ?,?,?,?,?,?,? WHERE EXISTS(SELECT 1 FROM account_financial_will_drafts WHERE user_id=? AND draft_id=?) AND NOT EXISTS(SELECT 1 FROM account_financial_will_drafts WHERE user_id=? AND draft_id=? AND legal_hold_reference IS NOT NULL)',
 DELETE:'DELETE FROM account_financial_will_drafts WHERE user_id=? AND draft_id=? AND NOT EXISTS(SELECT 1 FROM account_financial_will_drafts h WHERE h.user_id=? AND h.draft_id=? AND h.legal_hold_reference IS NOT NULL)',
 CLOCK:`SELECT CASE WHEN ?>(CAST(strftime('%s','now') AS INTEGER)*1000+CAST(substr(strftime('%f','now'),4,3) AS INTEGER)) THEN 1 ELSE ${fail} END AS ok`,
 SAVED:`SELECT CASE WHEN EXISTS(SELECT 1 FROM account_financial_will_drafts WHERE draft_id=? AND user_id=? AND draft_type=? AND schema_version=? AND object_version=? AND ciphertext=? AND iv=? AND key_version=? AND digest=? AND prior_digest IS ? AND retention_id=? AND consent_id=? AND expires_at=? AND created_at=?) THEN 1 ELSE ${fail} END AS ok`,
 AUDITED:`SELECT CASE WHEN EXISTS(SELECT 1 FROM account_fw_rights_audit WHERE request_id=? AND user_id=? AND draft_id=? AND right_code=? AND state=? AND decision_reason=? AND created_at=?) THEN 1 ELSE ${fail} END AS ok`,
 ABSENT:`SELECT CASE WHEN NOT EXISTS(SELECT 1 FROM account_financial_will_drafts WHERE user_id=? AND draft_id=?) THEN 1 ELSE ${fail} END AS ok`
});
const projections={SESSION:'s.user_id,s.issuer,s.expires_at',PERSON:personColumns,ROWS:draftColumns};
const guardSQL=Object.fromEntries(Object.entries(projections).map(([key,columns])=>{const rows=NATIVE_DRAFT_SQL[key].replace(/^SELECT [\s\S]*? FROM /,`SELECT json_array(${columns}) AS snapshot FROM `);return[key,`SELECT CASE WHEN (SELECT json_group_array(json(snapshot)) FROM (${rows}))=json(?) THEN 1 ELSE ${fail} END AS ok`];}));
const project=(key,rows)=>JSON.stringify(rows.map(row=>projections[key].split(',').map(col=>{const name=col.split('.').at(-1);need(Object.hasOwn(row,name),'NATIVE_DRAFT_GUARD_COLUMN_MISSING');return row[name];})));


const financialQaScopeFields=['version','ownerAccountId','personId','personVersion','financialPersonRef','startsAt','expiresAt'];
const isoUtc=text=>{
 if(typeof text!=='string'||!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/.test(text))return NaN;
 const time=Date.parse(text);
 return Number.isFinite(time)&&new Date(time).toISOString()===text?time:NaN;
};
function financialQaWriteDeadline(raw,owner,body,selection,now=Date.now()){
 if(raw===undefined)return Infinity;
 let scope;
 try{if(typeof raw==='string'&&raw.length<=2048)scope=JSON.parse(raw);}catch{}
 need(only(scope,financialQaScopeFields)&&Object.keys(scope).length===financialQaScopeFields.length&&scope.version==='FINANCIAL_QA_SCOPE_V1'&&id(scope.ownerAccountId)&&id(scope.personId)&&id(scope.financialPersonRef)&&Number.isSafeInteger(scope.personVersion)&&scope.personVersion>0,'FINANCIAL_QA_SCOPE_INVALID');
 const start=isoUtc(scope.startsAt),end=isoUtc(scope.expiresAt);
 need(start<=now&&end>now&&end-start<=30*60*1000,'FINANCIAL_QA_SCOPE_EXPIRED');
 // Financial authorization comes from the native customer's explicit save
 // and retention decisions for this purpose, checked again by the draft Owner.
 need(body?.action==='save'&&body.draftType==='FINANCIAL'&&body.purpose==='FINANCIAL_PLANNING'&&body.saveConsent===true&&body.retentionConsent===true,'FINANCIAL_QA_SCOPE_ACTION_DENIED');
 need(scope.ownerAccountId===owner&&scope.personId===selection?.personId&&scope.personVersion===selection?.expectedPersonVersion&&scope.financialPersonRef===selection?.financialPersonRef,'FINANCIAL_QA_SCOPE_SUBJECT_DENIED');
 return end;
}

export function isolatedNativeDraftCapability(db,actor,accessExpiry){
 const owner=actor?.userId;
 // The sole public method accepts a real Owner request, never SQL/cipher plans.
 return Object.freeze({async execute(context,body,selection){
  need(actor?.verified&&actor.authenticated&&owner&&db?.prepare&&db?.batch,'NATIVE_DRAFT_SERVER_CAP_REQUIRED');
  need(isolatedCustomerScope(context)&&context.env.PHIOS_ISOLATED_NATIVE_DRAFT_WRITES==='true'&&context.request.method==='POST','NATIVE_DRAFT_QA_SCOPE_REQUIRED');requireSameOrigin(context.request);
  const native=await authenticate(context);need(native?.verified&&native.authenticated&&native.userId===owner&&native.sessionId===actor.sessionId&&native.providerId===actor.providerId,'NATIVE_DRAFT_SESSION_MISMATCH');
  const scopeDeadline=financialQaWriteDeadline(context.env.PHIOS_ISOLATED_FINANCIAL_QA_SCOPE_JSON,owner,body,selection);
  const save=body?.action==='save',withdraw=['withdraw','delete'].includes(body?.action);
  need(save||withdraw,'NATIVE_DRAFT_ACTION_DENIED');
  need(only(body,save?['action','draftId','draftType','payload','expectedVersion','saveConsent','retentionConsent','expiresAt','purpose']:['action','draftId','confirmed']),'NATIVE_DRAFT_FIELDS_ONLY');
  if(withdraw)need(selection===undefined&&body.confirmed===true&&id(body.draftId),'NATIVE_DRAFT_WITHDRAW_CONFIRMATION_REQUIRED');
  if(save){
   need(only(selection,['personId','expectedPersonVersion','financialPersonRef'])&&id(selection.personId)&&Number.isInteger(selection.expectedPersonVersion)&&selection.expectedPersonVersion>0,'NATIVE_DRAFT_SELF_SELECTION_REQUIRED');
   need(['FINANCIAL','WILL'].includes(body.draftType)&&body.saveConsent===true&&body.retentionConsent===true,'NATIVE_DRAFT_EXPLICIT_SAVE_REQUIRED');
   need(body.payload&&typeof body.payload==='object'&&!Object.hasOwn(body.payload,'financialSource'),'NATIVE_DRAFT_IMPORTED_WILL_DENIED');
   if(body.draftType==='FINANCIAL')need(id(selection.financialPersonRef)&&body.payload.inventory?.people?.length===1&&body.payload.inventory.people[0].personId===selection.financialPersonRef,'NATIVE_DRAFT_SINGLE_EXPLICIT_SELF_ROW_REQUIRED');
   else need(selection.financialPersonRef===undefined,'NATIVE_DRAFT_WILL_ROW_SELECTION_DENIED');
  }
  const c={...context,data:{...context.data,symbolicAccountIdentity:native}};
  const first=async(key,params)=>db.prepare(NATIVE_DRAFT_SQL[key]).bind(...params).first();
  const all=async(key,params)=>(await db.prepare(NATIVE_DRAFT_SQL[key]).bind(...params).all()).results;
  const sessionParams=[actor.sessionId,owner,actor.providerId],session=await first('SESSION',sessionParams);need(session,'NATIVE_DRAFT_SESSION_EXPIRED');
  let lease=Math.min(Date.now()+60000,scopeDeadline,accessExpiry*1000,context.data.isolatedTestAccess.expiresAt*1000,session.expires_at*1000),person=null,personRow=null;
  async function checkPerson(){
   const p=await loadCanonicalPerson(c.env,owner,selection.personId);need(p.ownerAccountId===owner&&p.subjectClass==='SELF'&&p.consentState==='ACTIVE'&&p.version===selection.expectedPersonVersion,'NATIVE_DRAFT_SELF_PERSON_CHANGED');
   admitPersonUse({userId:owner,person:{personId:p.personId,accountOwnerUserId:owner,displayName:p.name,subjectClass:'SELF'},consent:p.reportConsent,purpose:'REPORT'});return p;
  }
  if(save){person=await checkPerson();personRow=await first('PERSON',[owner,person.personId]);need(personRow?.version===person.version,'NATIVE_DRAFT_PERSON_VERSION_CHANGED');lease=Math.min(lease,Date.parse(person.reportConsent.expiresAt));}
  need(Number.isFinite(lease)&&lease>Date.now(),'NATIVE_DRAFT_LEASE_EXPIRED');
  const rowsBefore=body.draftId?await all('ROWS',[owner,body.draftId]):[];
  if(body.draftId){need(id(body.draftId)&&rowsBefore.length,'NATIVE_DRAFT_OWN_SOURCE_REQUIRED');need(rowsBefore.every(r=>r.legal_hold_reference===null),'NATIVE_DRAFT_LEGAL_HOLD');}
  if(save&&body.draftId){const old=await loadOwnedDraft(c,{draftId:body.draftId,kind:body.draftType});need(!Object.hasOwn(old.payload,'financialSource'),'NATIVE_DRAFT_IMPORTED_WILL_DENIED');if(body.draftType==='FINANCIAL')need(old.payload.inventory?.people?.length===1&&old.payload.inventory.people[0].personId===selection.financialPersonRef,'NATIVE_DRAFT_EXISTING_SELF_ROW_MISMATCH');}
  let committed=false;
  const handles=new WeakMap(),statement=(sql,params=[])=>{
   const key=Object.keys(NATIVE_DRAFT_SQL).find(k=>NATIVE_DRAFT_SQL[k]===sql&&['LATEST','VERSION','HOLDS','SAVE','AUDIT','DELETE'].includes(k));need(key,'NATIVE_DRAFT_SQL_DENIED');
   const token=Object.create(null);handles.set(token,{key,params});token.bind=(...v)=>statement(sql,v);
   token.first=async()=>{need(['LATEST','VERSION','HOLDS'].includes(key)&&params[0]===owner&&params[1]===body.draftId,'NATIVE_DRAFT_READ_DENIED');return db.prepare(sql).bind(...params).first();};
   token.all=async()=>{need(['LATEST','VERSION','HOLDS'].includes(key)&&params[0]===owner&&params[1]===body.draftId,'NATIVE_DRAFT_READ_DENIED');return db.prepare(sql).bind(...params).all();};
   token.run=async()=>{need(key==='SAVE'&&save,'NATIVE_DRAFT_RUN_DENIED');return (await commit([{key,params}]))[0];};return Object.freeze(token);
  };
  async function commit(writes){
   need(!committed,'NATIVE_DRAFT_CAP_ALREADY_USED');committed=true;
   const current=await authenticate(context);need(current?.verified&&current.userId===owner&&current.sessionId===actor.sessionId,'NATIVE_DRAFT_SESSION_CHANGED');
   if(save){const p=await checkPerson();need(p.reportConsent.consentId===person.reportConsent.consentId&&p.reportConsent.consentVersion===person.reportConsent.consentVersion,'NATIVE_DRAFT_REPORT_CONSENT_CHANGED');}
   const batch=[],push=(sql,args)=>batch.push(db.prepare(sql).bind(...args));
   const clock=()=>push(NATIVE_DRAFT_SQL.CLOCK,[lease]);const guard=(key,params,rows)=>push(guardSQL[key],[...params,project(key,rows)]);
   clock();guard('SESSION',sessionParams,[session]);if(save)guard('PERSON',[owner,person.personId],[personRow]);
   let indices=[];
   if(save){
    need(writes.length===1&&writes[0].key==='SAVE','NATIVE_DRAFT_SAVE_PLAN_ONLY');const p=writes[0].params;
    need(p.length===19&&id(p[0])&&p[1]===owner&&p[14]===owner&&p[17]===owner&&p[0]===p[15]&&p[0]===p[18]&&p[2]===body.draftType&&p[3]==='FW_CUSTOMER_INTAKE_DRAFT_v2'&&p[7]==='v1'&&p[4]===p[16]+1&&Number.isInteger(p[16])&&p[16]>=0&&p[16]===(body.expectedVersion??0)&&digest(p[8])&&typeof p[5]==='string'&&p[5].length>0&&typeof p[6]==='string'&&Number.isFinite(p[12])&&p[12]>Date.now()&&p[12]===Date.parse(body.expiresAt)&&p[12]<=Date.now()+366*86400000&&Number.isFinite(p[13]),'NATIVE_DRAFT_SAVE_PARAMS_DENIED');
    need(body.draftId?p[0]===body.draftId:rowsBefore.length===0&&p[16]===0,'NATIVE_DRAFT_SOURCE_CHANGED');
    const latest=rowsBefore.at(-1);need((latest?.object_version||0)===p[16]&&(latest?.digest||null)===p[9],'NATIVE_DRAFT_PRIOR_CHANGED');
    guard('ROWS',[owner,p[0]],rowsBefore);indices.push(batch.length);push(NATIVE_DRAFT_SQL.SAVE,p);push(NATIVE_DRAFT_SQL.SAVED,p.slice(0,14));
   }else{
    need(writes.length===2&&writes[0].key==='AUDIT'&&writes[1].key==='DELETE','NATIVE_DRAFT_WITHDRAW_PLAN_ONLY');const a=writes[0].params,d=writes[1].params;
    need(a.length===11&&id(a[0])&&a[1]===owner&&a[2]===body.draftId&&a[3]===(body.action==='withdraw'?'WITHDRAW_CONSENT':'DELETE')&&a[4]==='FULFILLED'&&a[5]==='VERIFIED_OWNER_EXPLICIT_CONFIRMATION_NO_HOLD'&&a[7]===owner&&a[8]===body.draftId&&a[9]===owner&&a[10]===body.draftId&&d.length===4&&d[0]===owner&&d[1]===body.draftId&&d[2]===owner&&d[3]===body.draftId,'NATIVE_DRAFT_WITHDRAW_PARAMS_DENIED');
    guard('ROWS',[owner,body.draftId],rowsBefore);indices.push(batch.length);push(NATIVE_DRAFT_SQL.AUDIT,a);push(NATIVE_DRAFT_SQL.AUDITED,a.slice(0,7));indices.push(batch.length);push(NATIVE_DRAFT_SQL.DELETE,d);push(NATIVE_DRAFT_SQL.ABSENT,[owner,body.draftId]);
   }
   guard('SESSION',sessionParams,[session]);if(save)guard('PERSON',[owner,person.personId],[personRow]);clock();
   const results=await db.batch(batch);need(Array.isArray(results)&&results.length===batch.length&&results.every(r=>r?.success!==false),'NATIVE_DRAFT_BATCH_FAILED');return indices.map(i=>results[i]);
  }
  const facade=Object.freeze({prepare:statement,batch:async list=>{need(Array.isArray(list)&&list.length===2&&list.every(t=>handles.has(t)),'NATIVE_DRAFT_BATCH_PLAN_DENIED');return commit(list.map(t=>handles.get(t)));}});
  // Exact original Owner receives a private finite facade and stripped request.
  return draftApi({...c,env:{...c.env,RUNTIME_DB:facade},request:new Request(context.request.url,{method:'POST',headers:context.request.headers,body:JSON.stringify(body)})});
 }});
}
