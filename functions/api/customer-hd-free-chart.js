import {createFreeChartCandidateHandler} from '../human-design/free-chart/runtime-r1.js';
import {resolveBirthPlace} from '../location/place-resolver.js';
import {createHdPrivateEphemerisCapability,HD_PRIVATE_KERNEL_SHA256,HD_PRIVATE_EPHEMERIS_VERSION} from '../human-design/free-chart/private-ephemeris-capability-r1.js';
const legacy=createFreeChartCandidateHandler({resolvePlace:resolveBirthPlace});
const key='private-ephemeris/de440s/c1c7feeab882263fc493a9d5a5b2ddd71b54826cdf65d8d17a76126b260a49f2.bsp';
const bytes=32726016,cache=new WeakMap();
const deny=(error,status=503)=>Response.json({ok:false,error,runAllowed:false,retryAutomatically:false},{status,headers:{'cache-control':'private, no-store','x-content-type-options':'nosniff','referrer-policy':'no-referrer'}});
function config(env){return JSON.stringify([env.PHIOS_ENVIRONMENT,env.PHIOS_HD_FREE_CHART_BASIC_ALLOWED,env.PHIOS_HD_PRIVATE_DE440_ALLOWED,env.PHIOS_HD_PRIVATE_DE440_OBJECT_KEY,env.PHIOS_HD_PRIVATE_DE440_VERSION]);}
async function privateHandler(env,binding){
 const identity=config(env),old=cache.get(binding);if(old?.identity===identity)return old.promise;
 const promise=(async()=>{
  const object=await binding.get(key);
  // Reject metadata before allocating the exact private binary into memory.
  if(!object||object.size!==bytes)throw Error('PRIVATE_KERNEL_METADATA_MISMATCH');
  const buffer=await object.arrayBuffer();if(!(buffer instanceof ArrayBuffer)||buffer.byteLength!==bytes)throw Error('PRIVATE_KERNEL_LENGTH_MISMATCH');
  const hash=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',buffer)),x=>x.toString(16).padStart(2,'0')).join('');
  if(hash!==HD_PRIVATE_KERNEL_SHA256)throw Error('PRIVATE_KERNEL_HASH_MISMATCH');
  const capability=await createHdPrivateEphemerisCapability({env,kernelArrayBuffer:buffer,kernelSHA256:hash,ephemerisVersion:HD_PRIVATE_EPHEMERIS_VERSION});
  return createFreeChartCandidateHandler({resolvePlace:resolveBirthPlace,privateEphemerisCapability:capability});
 })();
 cache.set(binding,{identity,promise});
 try{return await promise;}catch(error){if(cache.get(binding)?.promise===promise)cache.delete(binding);throw error;}
}
// Only the existing isolated server environment selects the private source.
// No request key/backend/kernel is consumed; no private object is ever returned.
export async function onRequest(context){
 const env=context.env||{},binding=env.PRIVATE_REPORTS;
 if(!Object.hasOwn(env,'PHIOS_HD_PRIVATE_DE440_ALLOWED'))return legacy(context);
 if(env.PHIOS_HD_PRIVATE_DE440_ALLOWED!=='true'||env.PHIOS_HD_FREE_CHART_BASIC_ALLOWED!=='true'||!['local','qa'].includes(env.PHIOS_ENVIRONMENT)||!(env.PHIOS_ENVIRONMENT==='qa'?env.PHIOS_D1_MAINTENANCE_MODE==='READ_ONLY':['OFF','READ_ONLY'].includes(env.PHIOS_D1_MAINTENANCE_MODE||'OFF'))){
  if(binding&&typeof binding==='object')cache.delete(binding);return deny('HD_PRIVATE_QA_NOT_ENABLED',403);
 }
 if(!binding||typeof binding!=='object'||typeof binding.get!=='function'||env.PHIOS_HD_PRIVATE_DE440_OBJECT_KEY!==key||env.PHIOS_HD_PRIVATE_DE440_VERSION!==HD_PRIVATE_EPHEMERIS_VERSION)return deny('HD_PRIVATE_QA_SOURCE_CONFIGURATION_REQUIRED');
 try{return await (await privateHandler(env,binding))(context);}catch{return deny('HD_PRIVATE_QA_SOURCE_UNAVAILABLE');}
}
