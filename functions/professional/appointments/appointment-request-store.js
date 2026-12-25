import {APPOINTMENT_SERVICE_TYPES} from './professional-appointment-constants.js';
import {normalizeVerifiedSymbolicAccountIdentity} from '../../symbolic-method-persistence/symbolic-account-identity-v1.js';
import {requireSameOrigin} from '../../account/oidc-auth.js';
import {encryptSensitive,decryptSensitive,sha256Hex} from '../../commerce/commerce-crypto.js';

// An unscheduled request belongs to the existing Professional appointment owner.
// Existing scheduled appointments and Commerce fulfillments are not fabricated.
const TYPE='PROFESSIONAL_APPOINTMENT_REQUEST', SCHEMA='PHIOS-APPOINTMENT-REQUEST-v1';
const fail=(code,status=400)=>Object.assign(new Error(code),{code,status});
const reply=(body,status=200)=>new Response(JSON.stringify(body),{status,headers:{'Content-Type':'application/json','Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff'}});
const text=(value,max)=>typeof value==='string'?value.trim().slice(0,max):'';
// Request terms only. Never authorize payment, access to a report, or a time slot.
const services=new Map(Object.entries({
  "personal-reality": {"unit":"hour","hours":[1,2,3],"usd":35,"myr":100,"delivery":["online","in_person"],"sku":"COM-SERVICE-PERSONAL-REALITY-CONSULTATION"},
  "financial-consultation": {"unit":"hour","hours":[1,2,3],"usd":35,"myr":100,"delivery":["online","in_person"],"sku":"COM-SERVICE-FINANCIAL-CONSULTATION"},
  "business-organisation": {"unit":"quote","hours":[],"usd":null,"myr":null,"delivery":["online","in_person"],"sku":null},
  "family-legacy": {"unit":"hour","hours":[1,2,3],"usd":35,"myr":100,"delivery":["online","in_person"],"sku":"COM-SERVICE-FAMILY-LEGACY-PLANNING"},
  "professional-will-writing": {"unit":"quote","hours":[],"usd":null,"myr":null,"delivery":["online","in_person"],"sku":null},
  "business-succession": {"unit":"hour","hours":[1,2,3],"usd":35,"myr":100,"delivery":["online","in_person"],"sku":"COM-SERVICE-BUSINESS-SUCCESSION-PLANNING"},
  "cash-flow-game": {"unit":"participant","hours":[2],"usd":35,"myr":100,"delivery":["online","in_person"],"sku":"COM-SERVICE-CASH-FLOW-GAME"},
  "reiki": {"unit":"hour","hours":[1],"usd":35,"myr":100,"delivery":["online","in_person"],"sku":"COM-SERVICE-NATURAL-HEALER"},
  "quantum-hypnosis": {"unit":"hour","hours":[3],"usd":35,"myr":100,"delivery":["in_person"],"sku":"COM-SERVICE-QUANTUM-HYPNOSIS"}
}));
function requestTerms(body){
  if(!Object.hasOwn(body,'serviceId')){
    if(['termsVersion','quantity','privateGroup','adultConsent'].some(key=>Object.hasOwn(body,key)))throw fail('APPOINTMENT_SERVICE_INVALID');
    return null; // legacy form
  }
  const {serviceId,quantity,language,country,modality}=body;
  const rule=services.get(serviceId);
  if(!rule||!['R3','R4.1'].includes(body.termsVersion)||!['en','zh-Hans'].includes(language)||
     typeof country!=='string'||!/^[A-Z]{2}$/.test(country)||!rule.delivery.includes(modality.toLowerCase()))
    throw fail('APPOINTMENT_TERMS_INVALID');
  const will=serviceId==='professional-will-writing';
  if(will&&body.termsVersion!=='R4.1')throw fail('APPOINTMENT_TERMS_INVALID');
  if(body.termsVersion==='R4.1'){
    if(typeof body.jurisdiction!=='string'||!body.jurisdiction.trim()||body.jurisdiction.length>100)
      throw fail('APPOINTMENT_JURISDICTION_REQUIRED');
    if(serviceId==='business-organisation'
      ? !['financial-review','operations','workshop'].includes(body.businessScope)
      : Object.hasOwn(body,'businessScope'))throw fail('APPOINTMENT_BUSINESS_SCOPE_INVALID');
    if(['sharing','reportId','grantId','documentId','confirmed','paymentRecordId','quoteId','professionalId'].some(k=>Object.hasOwn(body,k)))
      throw fail('APPOINTMENT_SCOPE_INVALID');
  }
  const practice=['reiki','quantum-hypnosis'].includes(serviceId);
  if(practice&&body.adultConsent!==true)throw fail('APPOINTMENT_ADULT_CONSENT_REQUIRED',403);
  const quote=rule.unit==='quote'||(rule.unit==='participant'&&body.privateGroup===true);
  if(body.privateGroup===true&&rule.unit!=='participant')throw fail('APPOINTMENT_GROUP_INVALID');
  if(quote?quantity!==null:rule.unit==='participant'?
    !Number.isInteger(quantity)||quantity<1||quantity>6:!rule.hours.includes(quantity))
    throw fail('APPOINTMENT_QUANTITY_INVALID');
  const type=serviceId==='financial-consultation'?'financial_discovery_meeting':
    (serviceId==='family-legacy'||will)?'estate_planning_preparation':'professional_runtime_consultation';
  if(body.serviceType!==type)throw fail('APPOINTMENT_SERVICE_INVALID');
  return {version:body.termsVersion,...(body.termsVersion==='R4.1'?{
    jurisdiction:body.jurisdiction.trim(),...(body.businessScope?{businessScope:body.businessScope}:{}),
    sku:quote?null:rule.sku,quoteRequired:quote,
    suitabilityReviewRequired:practice,qualificationReviewRequired:will
  }:{}),serviceId,language,country,quantity,unit:quote?'quote':rule.unit,
    durationMinutes:rule.unit==='participant'?120:quote?null:quantity*60,
    estimateMinor:quote?null:{USD:rule.usd*quantity*100,MYR:rule.myr*quantity*100},
    adultConsent:practice,sharing:false,providerReviewRequired:true};
}
export async function appointmentRequestApi(context){
  try {
    const identity=normalizeVerifiedSymbolicAccountIdentity(context.data?.symbolicAccountIdentity);
    if(!identity)throw fail('ACCOUNT_REQUIRED',401);
    const db=context.env?.RUNTIME_DB,secret=context.env?.APPOINTMENT_REQUEST_ENCRYPTION_KEY;
    if(!db?.prepare||typeof secret!=='string'||secret.length<32)throw fail('APPOINTMENT_REQUEST_STORAGE_NOT_CONFIGURED',503);
    const userId=identity.userId,url=new URL(context.request.url);
    const seal=async value=>JSON.stringify({ciphertext:await encryptSensitive(JSON.stringify(value),secret),digest:await sha256Hex(JSON.stringify(value))});
    async function read(id,withPayload=false){
      const row=await db.prepare('SELECT a.payload FROM runtime_artifacts a JOIN runtimes r ON r.runtime_id=a.runtime_id WHERE a.artifact_id=? AND a.artifact_type=? AND r.user_id=? AND r.status=?').bind(id,TYPE,userId,'active').first();
      if(!row)throw fail('APPOINTMENT_REQUEST_NOT_FOUND',404);
      const envelope=JSON.parse(row.payload);
      const value=JSON.parse(await decryptSensitive(envelope.ciphertext,secret));
      if(value.customerId!==userId||value.appointmentRequestId!==id||value.schemaVersion!==SCHEMA||await sha256Hex(JSON.stringify(value))!==envelope.digest)throw fail('APPOINTMENT_REQUEST_INTEGRITY_FAILED',409);
      if(Date.parse(value.expiresAt)<=Date.now())throw fail('APPOINTMENT_REQUEST_EXPIRED',410);
      return withPayload?{value,payload:row.payload}:value;
    }
    if(context.request.method==='GET'){
      const id=url.searchParams.get('id');
      if(id)return reply({ok:true,request:await read(id)});
      const rows=await db.prepare('SELECT a.artifact_id FROM runtime_artifacts a JOIN runtimes r ON r.runtime_id=a.runtime_id WHERE a.artifact_type=? AND r.user_id=? AND r.status=? ORDER BY a.created_at DESC LIMIT 50').bind(TYPE,userId,'active').all();
      const requests=[];for(const row of rows.results||[]){try{requests.push(await read(row.artifact_id));}catch(error){if(error.code!=='APPOINTMENT_REQUEST_EXPIRED')throw error;}}
      return reply({ok:true,requests,serviceTypes:APPOINTMENT_SERVICE_TYPES});
    }
    if(context.request.method!=='POST')return reply({ok:false,code:'METHOD_NOT_ALLOWED'},405);
    requireSameOrigin(context.request);
    const raw=await context.request.text();if(new TextEncoder().encode(raw).length>12000)throw fail('REQUEST_TOO_LARGE',413);
    const body=JSON.parse(raw);
    if(Object.hasOwn(body,'action')){
      // Customers can change pending requests only. A provider controls actual slots.
      const {action,appointmentRequestId:id,version}=body;
      const cancel=action==='cancel';
      if(!cancel&&action!=='reschedule')throw fail('APPOINTMENT_ACTION_INVALID');
      const allowed=['action','appointmentRequestId','version','acknowledged'];
      if(!cancel)allowed.push('preferences');
      if(Object.keys(body).some(key=>!allowed.includes(key))||typeof id!=='string'||!/^APR-[0-9a-f]{64}$/.test(id))
        throw fail('APPOINTMENT_ACTION_INVALID');
      if(body.acknowledged!==true)throw fail('APPOINTMENT_CHANGE_CONFIRMATION_REQUIRED',403);
      const {value:prior,payload:original}=await read(id,true);
      if(prior.version!==version||!['REQUESTED','RESCHEDULE_REQUESTED'].includes(prior.status)||
        prior.confirmed||prior.professionalId||prior.paymentRecordId||prior.scheduledStart)
        throw fail('APPOINTMENT_REQUEST_CHANGED',409);
      if(!cancel&&(!text(body.preferences,500)||body.preferences.length>500))
        throw fail('APPOINTMENT_PREFERENCES_REQUIRED');
      const status=cancel?'CANCELLED':'RESCHEDULE_REQUESTED';
      const now=new Date().toISOString();
      const value={...prior,status,version:version+1,updatedAt:now,
        preferences:cancel?prior.preferences:body.preferences.trim(),
        inputDigest:await sha256Hex(JSON.stringify([prior.inputDigest,version,status,body.preferences]))};
      const payload=await seal(value);
      const update=await db.prepare(`UPDATE runtime_artifacts SET payload=?,stage=?,updated_at=?
        WHERE artifact_id=? AND artifact_type=? AND payload=? AND runtime_id IN
        (SELECT runtime_id FROM runtimes WHERE user_id=? AND status='active')`)
        .bind(payload,status,now,id,TYPE,original,userId).run();
      if(update.meta?.changes!==1)throw fail('APPOINTMENT_REQUEST_CHANGED',409);
      return reply({ok:true,request:value});
    }
    if(body.consent!==true||body.retentionConsent!==true)throw fail('APPOINTMENT_EXPLICIT_CONSENT_REQUIRED',403);
    if(!APPOINTMENT_SERVICE_TYPES.includes(body.serviceType))throw fail('APPOINTMENT_SERVICE_INVALID');
    const question=text(body.question,2000),timezone=text(body.timezone,80),preferences=text(body.preferences,500);
    if(!question||!timezone||!['ONLINE','IN_PERSON','NO_PREFERENCE'].includes(body.modality))throw fail('APPOINTMENT_INPUT_REQUIRED');
    try{new Intl.DateTimeFormat('en',{timeZone:timezone});}catch{throw fail('APPOINTMENT_TIMEZONE_INVALID');}
    if(!/^[0-9a-f-]{36}$/i.test(body.requestToken||''))throw fail('APPOINTMENT_REQUEST_TOKEN_REQUIRED');
    const expiresAt=new Date(body.expiresAt);if(!Number.isFinite(+expiresAt)||+expiresAt<=Date.now()||+expiresAt>Date.now()+90*86400000)throw fail('APPOINTMENT_RETENTION_INVALID');
    const id='APR-'+await sha256Hex(JSON.stringify([SCHEMA,userId,body.requestToken]));
    const terms=requestTerms(body);
    if(terms&&+expiresAt>Date.now()+30*86400000)throw fail('APPOINTMENT_RETENTION_INVALID');
    const inputDigest=await sha256Hex(JSON.stringify([body.serviceType,question,timezone,preferences,body.modality,expiresAt.toISOString(),...(terms?[terms]:[])]));
    try{const prior=await read(id);if(prior.inputDigest!==inputDigest)throw fail('APPOINTMENT_IDEMPOTENCY_CONFLICT',409);return reply({ok:true,request:prior,reused:true});}catch(error){if(error.code!=='APPOINTMENT_REQUEST_NOT_FOUND')throw error;}
    const now=new Date().toISOString(),runtimeId=crypto.randomUUID();
    const value={schemaVersion:SCHEMA,appointmentRequestId:id,customerId:userId,version:1,status:'REQUESTED',serviceType:body.serviceType,question,timezone,preferences,modality:body.modality,createdAt:now,expiresAt:expiresAt.toISOString(),inputDigest,...(terms?{terms}:{}),consent:{...(terms?{version:terms.version,purpose:"APPOINTMENT_REQUEST"}:{}),processing:true,retention:true,recordedAt:now},scheduledStart:null,professionalId:null,paymentRecordId:null,confirmed:false};
    const payload=await seal(value);
    try{
      await db.batch([
        db.prepare("INSERT INTO runtime_users(user_id,status,created_at,updated_at) VALUES(?,'active',?,?) ON CONFLICT(user_id) DO NOTHING").bind(userId,now,now),
        db.prepare("INSERT INTO runtimes(runtime_id,user_id,status,current_stage,schema_version,state,created_at,updated_at) VALUES(?,?,'active','appointment_request',?,'{}',?,?)").bind(runtimeId,userId,SCHEMA,now,now),
        db.prepare('INSERT INTO runtime_artifacts(artifact_id,runtime_id,artifact_type,stage,payload,schema_version,created_at,updated_at) VALUES(?,?,?,?,?,?,?,?)').bind(id,runtimeId,TYPE,'REQUESTED',payload,SCHEMA,now,now)
      ]);
    }catch(error){const prior=await read(id);if(prior.inputDigest!==inputDigest)throw fail('APPOINTMENT_IDEMPOTENCY_CONFLICT',409);return reply({ok:true,request:prior,reused:true});}
    return reply({ok:true,request:value,reused:false},201);
  }catch(error){return reply({ok:false,code:error.code||'APPOINTMENT_REQUEST_INVALID'},error.status||400);}
}
