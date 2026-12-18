import {sealIsolatedEcrSection11Binding,createIsolatedEcrSection11Scope} from './_lib/isolated-ecr-section11-scope-r1.js';
import {onRequest as ecrSection11Api} from './api/account-ecr-section11-local.js';
import {bindQaDeliveredReportFollowup} from './report-delivery/qa-report-purchase-scope-r1.js';
import {onRequestPost as accountReportQuestionsPost} from './api/account-report-questions.js';
import {installQaReportOwnerFromPrivateSource,receiveQaApprovedReportExecution} from './report-delivery/qa-report-purchase-owner-installation-r1.js';
import {createQaThreeMethodSourcePreparationR1} from './report-delivery/qa-three-method-source-preparation-r1.js';
import {onRequest as accountPaidReportSetupApi} from './api/account-paid-report-setup.js';
import {sealIsolatedCommerceCheckoutBinding,receiveIsolatedCommerceCheckout,receiveIsolatedReportSourceReadiness} from './_lib/isolated-commerce-checkout-scope-r1.js';
import {sealIsolatedStripeWebhookBinding,receiveIsolatedStripeWebhook} from './_lib/isolated-stripe-webhook-scope-r1.js';
import {createC3SelfQaPreparationAdapter} from './personal-family/c3-self-qa-preparation-r1.js';
import {handleC3SelfSourceBindingMutation,readC3SelfSourceCatalogue} from './personal-family/c3-self-source-binding-service-r1.js';
import {onRequest as accountPersonsApi} from './api/account-persons.js';
import {onRequest as nativeApiMiddleware} from './api/_middleware.js';
import {onRequestPost as saveSymbolicReadingApi} from './api/symbolic-method-save.js';
import {authApi,authenticate,requireSameOrigin} from './account/oidc-auth.js';
import {isolatedCustomerScope,sealIsolatedAuthBinding,isolatedPersonCapability,isolatedSymbolicCapability,isolatedSelfSourceMutationCapability,isolatedNativeDraftMutationCapability} from './_lib/isolated-customer-scope-r1.js';
import {verifyCloudflareAccessJwt} from './iching-limited-production/iching-limited-production-v1.js';
import { maintenanceMode, guardD1Binding, d1ViolationCount, maintenanceResponse } from './_lib/d1-maintenance-guard.js';
import {financialQaPath,rawWorldSnapshotPath,lockedLocalEvidencePath,privateReportSourcePath,retiredResearchTopicPath} from './_lib/final-release-scope.js';
import {classifyStatelessFreeRequest, sealStatelessFreeBindings} from './_lib/stateless-free-request-r3.js';

export async function onRequest(context) {
  if(context.env?.PHIOS_ISOLATED_REPORT_PURCHASE_ENABLED==='true'&&context.request.method==='POST'&&['/api/account-paid-report-setup','/api/commerce-checkout','/api/stripe-webhook','/api/account-report-questions'].includes(new URL(context.request.url).pathname)){
    try{context={...context,env:await installQaReportOwnerFromPrivateSource(context)};}catch(error){return Response.json({ok:false,code:/^[A-Z0-9_]+$/.test(error.code||'')?error.code:'QA_REPORT_OWNER_INSTALLATION_REQUIRED'},{status:503,headers:{'Cache-Control':'private, no-store'}});}
  }
  sealIsolatedStripeWebhookBinding(context.env);
  sealIsolatedCommerceCheckoutBinding(context.env);
  const webhookResponse=await receiveIsolatedStripeWebhook(context);
  if(webhookResponse)return webhookResponse;
  // Reuse verified Cloudflare Access, not header presence or a client authority flag.
  // Account/OIDC identity, adult consent and product rights remain independent.
  if(context.env?.PHIOS_ISOLATED_CUSTOMER_ACCEPTANCE==='true'&&!['127.0.0.1','localhost','[::1]'].includes(new URL(context.request.url).hostname)){
    const env=context.env,u=new URL(context.request.url);
    const canonicalOrigin=u.origin===env.PHIOS_ISOLATED_TEST_ORIGIN;
    const immutableRead=['GET','HEAD'].includes(context.request.method)&&u.protocol==='https:'&&!u.port&&/^[a-f0-9]{8}\.phios-github\.pages\.dev$/.test(u.hostname)&&!/^\/api(?:\/|$)/.test(u.pathname);
    if(env.PHIOS_ENVIRONMENT!=='qa'||env.PHIOS_D1_MAINTENANCE_MODE!=='READ_ONLY'||!canonicalOrigin&&!immutableRead)return new Response('Test environment unavailable',{status:503,headers:{'Cache-Control':'no-store'}});
    const jwt=context.request.headers.get('cf-access-jwt-assertion')||'';
    try{if(!jwt||jwt.length>10000)throw Error('ACCESS_REQUIRED');const access=await verifyCloudflareAccessJwt({jwt,teamDomain:env.PHIOS_TEST_ACCESS_TEAM_DOMAIN,audiences:new Set(String(env.PHIOS_TEST_ACCESS_AUD||'').split(',').filter(Boolean)),allowedEmails:new Set(String(env.PHIOS_TEST_ACCESS_EMAILS||'').split(',').map(x=>x.trim().toLowerCase()).filter(Boolean)),fetchImpl:(url,options)=>fetch(url,{...options,redirect:'manual',signal:AbortSignal.timeout(10000)})});context.data||={};context.data.isolatedTestAccess=access;}catch{return new Response('Authorised test access required',{status:403,headers:{'Cache-Control':'no-store'}});}
    // Immutable protected previews reuse the canonical QA Account callback. APIs and writes never move origin.
    if(!canonicalOrigin)return Response.redirect(new URL(u.pathname+u.search,env.PHIOS_ISOLATED_TEST_ORIGIN).href,308);
  }
  sealIsolatedEcrSection11Binding(context.env);
  const isolatedAuthCapability=sealIsolatedAuthBinding(context.env);
  // A finite reflection owner scope; other routes retain the original READ_ONLY policy.
  if(new URL(context.request.url).pathname==='/api/account-ecr-section11-local'&&context.env.PHIOS_ISOLATED_ECR_SECTION11_ENABLED==='true'){
    let scope;
    try{
      scope=await createIsolatedEcrSection11Scope(context);
      const scoped=scope.bindEnv();
      scoped.next=()=>ecrSection11Api(scoped);
      return await nativeApiMiddleware(scoped);
    }catch(error){
      const status=Number.isInteger(error.status)&&error.status>=400&&error.status<600?error.status:403;
      return Response.json({ok:false,code:/^[A-Z0-9_]{1,100}$/.test(error.code||'')?error.code:'ECR_SECTION11_SCOPE_REQUIRED'},{status,headers:{'Cache-Control':'private, no-store'}});
    }finally{scope?.close();}
  }
  const executionResponse=await receiveQaApprovedReportExecution(context);
  if(executionResponse)return executionResponse;
  // A delivered report question has a fresh native-owner scope, never the closed primary Worker.
  if(context.request.method==='POST'&&new URL(context.request.url).pathname==='/api/account-report-questions'&&context.env.PHIOS_ISOLATED_REPORT_FOLLOWUP_ENABLED==='true'){
    const headers={'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff'};
    if(!isolatedCustomerScope(context))return maintenanceResponse();
    try{
      requireSameOrigin(context.request);
      if(context.request.headers.get('content-type')?.split(';')[0].trim()!=='application/json')return new Response(null,{status:415,headers});
      const reader=context.request.clone().body?.getReader();if(!reader)return new Response(null,{status:400,headers});
      const decoder=new TextDecoder();let text='',bytes=0;
      for(;;){const chunk=await reader.read();if(chunk.done)break;bytes+=chunk.value.byteLength;if(bytes>12000){void reader.cancel();return new Response(null,{status:413,headers});}text+=decoder.decode(chunk.value,{stream:true});}text+=decoder.decode();
      const selection=JSON.parse(text);if(!selection||Array.isArray(selection)||Object.keys(selection).sort().join(',')!=='consentVersion,question,reportId,requestId')return new Response(null,{status:422,headers});
      const nativeContext={...context,data:{...context.data}};
      nativeContext.next=async()=>{
        const scope=await bindQaDeliveredReportFollowup(nativeContext,selection);if(!scope)return maintenanceResponse();
        try{const child={...nativeContext,env:{...nativeContext.env}};scope.bindEnv(child.env);return await accountReportQuestionsPost(child);}finally{scope.close();}
      };
      return await nativeApiMiddleware(nativeContext);
    }catch(error){const status=Number.isInteger(error.status)&&error.status>=400&&error.status<600?error.status:409;return Response.json({ok:false,code:/^[A-Z0-9_]{1,100}$/.test(error.code||'')?error.code:'QA_REPORT_FOLLOWUP_UNAVAILABLE'},{status,headers});}
  }
  const readinessResponse=await receiveIsolatedReportSourceReadiness(context);
  if(readinessResponse)return readinessResponse;
  const checkoutResponse=await receiveIsolatedCommerceCheckout(context);
  if(checkoutResponse)return checkoutResponse;
  // Retire the legacy entry before its frozen scripts or meta refresh can run.
  const entryUrl = new URL(context.request.url);
  if (['GET','HEAD'].includes(context.request.method) && ['/reality-entry','/reality-entry/','/reality-entry.html'].includes(entryUrl.pathname)) {
    entryUrl.pathname = '/reality/';
    return Response.redirect(entryUrl.href,308);
  }
  if(lockedLocalEvidencePath(new URL(context.request.url).pathname)||financialQaPath(new URL(context.request.url).pathname)||rawWorldSnapshotPath(new URL(context.request.url).pathname)||privateReportSourcePath(new URL(context.request.url).pathname)||retiredResearchTopicPath(new URL(context.request.url).pathname))return new Response('Not found',{status:404,headers:{'Cache-Control':'no-store'}});
  // Only the existing native Account routes receive this finite Sandbox SQL capability.
  // Other routes and all background work retain the permanent READ_ONLY binding.
  const authAction=/^\/api\/auth\/(login|callback|session|logout)$/.exec(entryUrl.pathname)?.[1];
  if(authAction&&context.env.PHIOS_ISOLATED_AUTH_WRITES==='true'){
    if(!isolatedCustomerScope(context)||!isolatedAuthCapability)return maintenanceResponse();
    const readOnly=guardD1Binding(context.env.RUNTIME_DB,'READ_ONLY');
    Object.defineProperty(context.env,'RUNTIME_DB',{value:readOnly,writable:false,configurable:false,enumerable:true});
    return authApi({...context,env:{...context.env,RUNTIME_DB:isolatedAuthCapability}},authAction);
  }
  // Finite original Account preparation only; no readiness/order/model authority.
  if(entryUrl.pathname==='/api/account-paid-report-setup'&&context.request.method==='POST'&&context.env.PHIOS_ISOLATED_REPORT_SOURCE_PREPARATION_ENABLED==='true'){
    if(!isolatedCustomerScope(context))return maintenanceResponse();
    const headers={'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff'};
    try{
      requireSameOrigin(context.request);
      if(context.request.headers.get('content-type')?.split(';')[0].trim()!=='application/json')return new Response(null,{status:415,headers});
      const reader=context.request.clone().body?.getReader();let raw='',size=0;const decoder=new TextDecoder();
      if(!reader)return Response.json({ok:false,code:'REPORT_SOURCE_PREPARATION_INPUT_INVALID'},{status:422,headers});
      for(;;){const chunk=await reader.read();if(chunk.done)break;size+=chunk.value.byteLength;if(size>131072){void reader.cancel();return new Response(null,{status:413,headers});}raw+=decoder.decode(chunk.value,{stream:true});}raw+=decoder.decode();
      const body=JSON.parse(raw);
      if(body?.operation==='PREPARE_NATIVE_SOURCES'){
        if(size>4096||Object.keys(body).some(k=>!['operation','selection'].includes(k)))return Response.json({ok:false,code:'REPORT_SOURCE_PREPARATION_INPUT_INVALID'},{status:422,headers});
        const scope=JSON.parse(context.env.PHIOS_ISOLATED_REPORT_SOURCE_PREPARATION_SCOPE_JSON||'null');
        const keys=['ownerAccountId','personId','personVersion','scopeRef','expiresAt'];
        if(!scope||Array.isArray(scope)||Object.keys(scope).length!==keys.length||Object.keys(scope).some(k=>!keys.includes(k)))throw Object.assign(Error('QA_SOURCE_PREPARATION_SERVER_SCOPE_REQUIRED'),{status:503});
        const preparation=createQaThreeMethodSourcePreparationR1(scope),readOnly=guardD1Binding(context.env.RUNTIME_DB,'READ_ONLY');
        const env={...context.env,RUNTIME_DB:readOnly,ISOLATED_AUTH_DB:undefined,REPORT_PROVIDER_LIVE_ALLOWED:'false',PHIOS_SHARED_PAID_REPORT_ENABLED:'false',PHIOS_CONTINUITY_PROVIDER_ENABLED:'false',PHIOS_MEMBERSHIP_KNOWLEDGE_EXECUTION_ENABLED:'false'};
        for(const key of Object.keys(env))if(/^(OPENAI|ANTHROPIC|DEEPSEEK|GEMINI|GOOGLE_AI|OPENROUTER).*(API_KEY|ACCESS_TOKEN|SECRET)$/.test(key))delete env[key];
        return accountPaidReportSetupApi({...context,env,data:{...context.data,qaThreeMethodSourcePreparation:preparation}});
      }
      // Ordinary setup keeps its original READ_ONLY routing and admission.
    }catch(error){const code=/^[A-Z0-9_:-]{1,120}$/.test(error.code||error.message||'')?(error.code||error.message):'REPORT_SOURCE_PREPARATION_UNAVAILABLE';return Response.json({ok:false,code},{status:error.status||403,headers});}
  }
  if(entryUrl.pathname==='/api/account-persons'&&context.request.method==='POST'&&context.env.PHIOS_ISOLATED_PERSON_WRITES==='true'){
    if(!isolatedCustomerScope(context)||!isolatedPersonCapability(context.env))return maintenanceResponse();
    const readOnly=guardD1Binding(context.env.RUNTIME_DB,'READ_ONLY');
    Object.defineProperty(context.env,'RUNTIME_DB',{value:readOnly,writable:false,configurable:false,enumerable:true});
    try{
      requireSameOrigin(context.request);
      if(context.request.headers.get('content-type')?.split(';')[0].trim()!=='application/json')return new Response(null,{status:415});
      const identity=await authenticate(context);
      if(!identity)return Response.json({ok:false,code:'ACCOUNT_REQUIRED'},{status:401,headers:{'Cache-Control':'no-store'}});
      return accountPersonsApi({...context,env:{...context.env,RUNTIME_DB:isolatedPersonCapability(context.env)},data:{...context.data,symbolicAccountIdentity:identity}});
    }catch{return new Response(null,{status:403,headers:{'Cache-Control':'no-store'}});}
  }
  if(entryUrl.pathname==='/api/symbolic-method-save'&&context.request.method==='POST'&&context.env.PHIOS_ISOLATED_SYMBOLIC_WRITES==='true'){
    if(!isolatedCustomerScope(context))return maintenanceResponse();
    const readOnly=guardD1Binding(context.env.RUNTIME_DB,'READ_ONLY');
    Object.defineProperty(context.env,'RUNTIME_DB',{value:readOnly,writable:false,configurable:false,enumerable:true});
    try{
      requireSameOrigin(context.request);
      if(context.request.headers.get('content-type')?.split(';')[0].trim()!=='application/json')return new Response(null,{status:415});
      const raw=await context.request.clone().text();if(raw.length>131072)return Response.json({ok:false,code:'SYMBOLIC_SAVE_INPUT_TOO_LARGE'},{status:413});
      const body=JSON.parse(raw);
      if(!body||Object.keys(body).some(k=>!['method','reading','retentionConsent'].includes(k))||body.reading?.readingIntake||body.reading?.realityContext?.usingCurrentRealityContext===true)return Response.json({ok:false,code:'ENCRYPTED_CONTEXT_OWNER_REQUIRED'},{status:422});
      const identity=await authenticate(context);
      if(!identity)return Response.json({ok:false,code:'ACCOUNT_REQUIRED'},{status:401});
      const capability=isolatedSymbolicCapability(context.env,identity.userId);if(!capability)return maintenanceResponse();
      const scoped={...context,env:{...context.env,RUNTIME_DB:capability},data:{...context.data},next:null};
      scoped.next=()=>saveSymbolicReadingApi(scoped);
      return nativeApiMiddleware(scoped);
    }catch{return new Response(null,{status:403,headers:{'Cache-Control':'no-store'}});}
  }
  if(entryUrl.pathname==='/api/account-financial-will-drafts'&&context.request.method==='POST'&&maintenanceMode(context.env.PHIOS_D1_MAINTENANCE_MODE)!=='OFF'){
    if(!isolatedCustomerScope(context)||context.env.PHIOS_ISOLATED_NATIVE_DRAFT_WRITES!=='true')return maintenanceResponse();
    const readOnly=guardD1Binding(context.env.RUNTIME_DB,'READ_ONLY');
    Object.defineProperty(context.env,'RUNTIME_DB',{value:readOnly,writable:false,configurable:false,enumerable:true});
    const headers={'Cache-Control':'private, no-store'};
    try{
      requireSameOrigin(context.request);
      if(context.request.headers.get('content-type')?.split(';')[0].trim()!=='application/json')return new Response(null,{status:415,headers});
      const actor=await authenticate(context);if(!actor?.verified||!actor.authenticated)return Response.json({ok:false,code:'ACCOUNT_REQUIRED'},{status:401,headers});
      const raw=await context.request.text();if(new TextEncoder().encode(raw).length>200000)return new Response(null,{status:413,headers});
      const input=JSON.parse(raw),selection=input?.qaSelfSelection;const body={...input};delete body.qaSelfSelection;
      const cap=isolatedNativeDraftMutationCapability(context.env,actor,context.data.isolatedTestAccess.expiresAt);if(!cap)return maintenanceResponse();
      return await cap.execute(context,body,selection);
    }catch(e){return Response.json({ok:false,code:e.code||'NATIVE_DRAFT_REQUEST_REJECTED'},{status:e.status||403,headers});}
  }
  if(entryUrl.pathname==='/api/account-self-source-bindings'){
    if(!isolatedCustomerScope(context)||context.env.PHIOS_ISOLATED_SELF_SUBJECT_WRITES!=='true')return maintenanceResponse();
    const readOnly=guardD1Binding(context.env.RUNTIME_DB,'READ_ONLY');
    Object.defineProperty(context.env,'RUNTIME_DB',{value:readOnly,writable:false,configurable:false,enumerable:true});
    const headers={'Cache-Control':'no-store'};
    try{
      const identity=await authenticate(context);
      if(!identity?.verified||!identity.authenticated)return Response.json({ok:false,code:'ACCOUNT_REQUIRED'},{status:401,headers});
      if(context.request.method==='GET'){
        if(entryUrl.searchParams.get('view')==='preparation'){
          const keys=[...entryUrl.searchParams.keys()],allowed=['view','subjectId','operation','lang','expectedSubjectVersion','expectedPayloadDigest','bindingId'];
          if(keys.some(k=>!allowed.includes(k))||new Set(keys).size!==keys.length)return Response.json({ok:false,code:'SELF_PREPARATION_SELECTORS_ONLY'},{status:400,headers});
          const query={subjectId:entryUrl.searchParams.get('subjectId'),operation:entryUrl.searchParams.get('operation'),locale:entryUrl.searchParams.get('lang')||'en'};
          const adapter=createC3SelfQaPreparationAdapter({admitQaPreparation:async claim=>{
            const current=await authenticate(context);
            if(!isolatedCustomerScope(context)||context.env.PHIOS_ISOLATED_SELF_SUBJECT_WRITES!=='true'||!current?.verified||current.userId!==identity.userId||current.sessionId!==identity.sessionId||claim.purpose!=='QA_REPORT_PREPARATION_ONLY'||claim.actorId!==identity.userId||claim.sessionId!==identity.sessionId||claim.subjectId!==query.subjectId||claim.operation!==query.operation||claim.locale!==query.locale)throw Object.assign(Error('SELF_PREPARATION_ADMISSION_REQUIRED'),{code:'SELF_PREPARATION_ADMISSION_REQUIRED',status:403});
            return Object.freeze({...claim,expiresAt:Math.min(Date.now()+60000,context.data.isolatedTestAccess.expiresAt*1000)});
          }});
          const prepared=await adapter.prepare(context,query),lineage=prepared.lineage;
          const expected=['expectedSubjectVersion','expectedPayloadDigest','bindingId'].map(k=>entryUrl.searchParams.get(k));
          if(expected.some(v=>v!==null)&&(expected.some(v=>v===null)||String(lineage.subjectVersion)!==expected[0]||lineage.subjectPayloadDigest!==expected[1]||lineage.bindingId!==expected[2]))return Response.json({ok:false,code:'SELF_PREPARATION_SELECTION_CHANGED_REOPEN_REQUIRED'},{status:409,headers});
          return new Response(prepared.html,{headers:{...headers,'Cache-Control':'private, no-store','Content-Type':'text/html; charset=utf-8','X-Robots-Tag':'noindex, nofollow, noarchive','Referrer-Policy':'no-referrer','X-Content-Type-Options':'nosniff','X-PHIOS-Preparation-Purpose':prepared.purpose,'X-PHIOS-Product-Released':'false','Content-Security-Policy':"default-src 'none'; style-src 'unsafe-inline'; img-src 'self' data: https://*.r2.dev https://*.getphios.com; base-uri 'none'; form-action 'none'; frame-ancestors 'none'"}});
        }
        return Response.json({ok:true,catalogue:await readC3SelfSourceCatalogue(context,{locale:entryUrl.searchParams.get('lang')||'en'})},{headers});
      }
      if(context.request.method!=='POST')return new Response(null,{status:405,headers});
      requireSameOrigin(context.request);
      if(context.request.headers.get('content-type')?.split(';')[0].trim()!=='application/json')return new Response(null,{status:415,headers});
      const raw=await context.request.text();if(new TextEncoder().encode(raw).length>16384)return new Response(null,{status:413,headers});
      const cap=isolatedSelfSourceMutationCapability(context.env,identity,context.data.isolatedTestAccess.expiresAt);
      if(!cap)return maintenanceResponse();
      const result=await handleC3SelfSourceBindingMutation({...context,data:{...context.data,c3SelfBindingMutationCapability:cap}},JSON.parse(raw));
      return Response.json({ok:true,result},{headers});
    }catch(e){const status=Number.isInteger(e.status)&&e.status>=400&&e.status<600?e.status:409;return Response.json({ok:false,code:typeof e.code==='string'?e.code:'SELF_SOURCE_REQUEST_REJECTED'},{status,headers});}
  }
  const mode = maintenanceMode(context.env.PHIOS_D1_MAINTENANCE_MODE);
  if (mode === 'OFF') return context.next();
  if (mode !== 'READ_ONLY') return maintenanceResponse();
  try {
    const mutation = ['POST','PUT','PATCH','DELETE'].includes(context.request.method);
    let ownedFinancialSummaryRead=false;
    if(context.request.method==='POST'&&entryUrl.pathname==='/api/account-financial-summary'){
      if(!isolatedCustomerScope(context))return maintenanceResponse();
      requireSameOrigin(context.request);
      if(context.request.headers.get('content-type')?.split(';')[0].trim()!=='application/json')return maintenanceResponse();
      const reader=context.request.clone().body?.getReader();if(!reader)return maintenanceResponse();
      const decoder=new TextDecoder();let text='',size=0;
      for(;;){const chunk=await reader.read();if(chunk.done)break;size+=chunk.value.byteLength;if(size>4096){void reader.cancel();return maintenanceResponse();}text+=decoder.decode(chunk.value,{stream:true});}text+=decoder.decode();
      const body=JSON.parse(text),ref=body?.savedDraftRef;
      if(!body||Array.isArray(body)||Object.keys(body).some(k=>!['savedDraftRef','consent','locale'].includes(k))||body.consent!==true||!['en','zh-Hans'].includes(body.locale)||!ref||Array.isArray(ref)||ref.sourceKind!=='SAVED_INTAKE'||ref.kind!=='FINANCIAL'||!Number.isSafeInteger(ref.version)||ref.version<1)return maintenanceResponse();
      const identity=await authenticate({...context,env:{...context.env,RUNTIME_DB:guardD1Binding(context.env.RUNTIME_DB,'READ_ONLY'),ISOLATED_AUTH_DB:undefined}});
      if(!identity?.authenticated||identity.verified!==true||ref.ownerRef!==identity.userId||ref.subjectRef!==identity.userId)return maintenanceResponse();
      // This POST only selects an exact existing encrypted revision. The original
      // API middleware authenticates again; loadOwnedDraft verifies every ref,
      // ownership, expiry, encryption and content digest. No write cap is issued.
      ownedFinancialSummaryRead=true;
    }
    const freeRoute = mutation&&!ownedFinancialSummaryRead ? await classifyStatelessFreeRequest(context.request, context.env) : null;
    if (mutation && !freeRoute&&!ownedFinancialSummaryRead) return maintenanceResponse();
    const freeViolations = freeRoute ? sealStatelessFreeBindings(context.env) : () => 0;
    const freeBefore = freeViolations();
    // Pages next() captures this env object. Replacing context.env would NOT
    // propagate. Seal only the binding in that object before nested handlers.
    // Do not restore it after next(): waitUntil and concurrent requests must
    // never regain a write capability during this deployment's READ_ONLY mode.
    const guarded = guardD1Binding(context.env.RUNTIME_DB, mode);
    Object.defineProperty(context.env, 'RUNTIME_DB', {value:guarded,writable:false,configurable:false,enumerable:true});
    const before = d1ViolationCount(guarded);
    const response = await context.next();
    // Route-owned catches cannot turn a rejected write into success or leak
    // their diagnostics. A concurrent rejection may conservatively deny a read.
    return d1ViolationCount(guarded) === before && freeViolations() === freeBefore ? response : maintenanceResponse();
  } catch {
    // Existing handlers may translate a guard error themselves; neither path
    // exposes SQL, topology or an original binding to a customer.
    return maintenanceResponse();
  }
}

