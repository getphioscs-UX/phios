import {onRequest as accountPersonsApi} from './api/account-persons.js';
import {authApi,authenticate,requireSameOrigin} from './account/oidc-auth.js';
import {isolatedCustomerScope,sealIsolatedAuthBinding,isolatedPersonCapability} from './_lib/isolated-customer-scope-r1.js';
import {verifyCloudflareAccessJwt} from './iching-limited-production/iching-limited-production-v1.js';
import { maintenanceMode, guardD1Binding, d1ViolationCount, maintenanceResponse } from './_lib/d1-maintenance-guard.js';
import {financialQaPath,rawWorldSnapshotPath,lockedLocalEvidencePath,privateReportSourcePath,retiredResearchTopicPath} from './_lib/final-release-scope.js';
import {classifyStatelessFreeRequest, sealStatelessFreeBindings} from './_lib/stateless-free-request-r3.js';

export async function onRequest(context) {
  // Reuse verified Cloudflare Access, not header presence or a client authority flag.
  // Account/OIDC identity, adult consent and product rights remain independent.
  if(context.env?.PHIOS_ISOLATED_CUSTOMER_ACCEPTANCE==='true'&&!['127.0.0.1','localhost','[::1]'].includes(new URL(context.request.url).hostname)){
    const env=context.env,u=new URL(context.request.url);
    if(env.PHIOS_ENVIRONMENT!=='qa'||env.PHIOS_D1_MAINTENANCE_MODE!=='READ_ONLY'||u.origin!==env.PHIOS_ISOLATED_TEST_ORIGIN)return new Response('Test environment unavailable',{status:503,headers:{'Cache-Control':'no-store'}});
    const jwt=context.request.headers.get('cf-access-jwt-assertion')||'';
    try{if(!jwt||jwt.length>10000)throw Error('ACCESS_REQUIRED');const access=await verifyCloudflareAccessJwt({jwt,teamDomain:env.PHIOS_TEST_ACCESS_TEAM_DOMAIN,audiences:new Set(String(env.PHIOS_TEST_ACCESS_AUD||'').split(',').filter(Boolean)),allowedEmails:new Set(String(env.PHIOS_TEST_ACCESS_EMAILS||'').split(',').map(x=>x.trim().toLowerCase()).filter(Boolean)),fetchImpl:(url,options)=>fetch(url,{...options,redirect:'manual',signal:AbortSignal.timeout(10000)})});context.data||={};context.data.isolatedTestAccess=access;}catch{return new Response('Authorised test access required',{status:403,headers:{'Cache-Control':'no-store'}});}
  }
  const isolatedAuthCapability=sealIsolatedAuthBinding(context.env);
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
  const mode = maintenanceMode(context.env.PHIOS_D1_MAINTENANCE_MODE);
  if (mode === 'OFF') return context.next();
  if (mode !== 'READ_ONLY') return maintenanceResponse();
  try {
    const mutation = ['POST','PUT','PATCH','DELETE'].includes(context.request.method);
    const freeRoute = mutation ? await classifyStatelessFreeRequest(context.request, context.env) : null;
    if (mutation && !freeRoute) return maintenanceResponse();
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
