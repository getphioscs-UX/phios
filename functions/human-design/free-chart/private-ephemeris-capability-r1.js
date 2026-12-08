import {createHdrInternalDe440CandidateAdapter} from '../../professional/hdr-internal/hdr-internal-astronomy-adapter.js';
import {createHdrDesignMomentRuntime,HDR_DESIGN_MOMENT_RUNTIME_CODE} from '../../core-method-runtime/hdr-design-moment-runtime.js';
import {sha256Stable} from '../../interpretation-runtime/mir7-utils.js';
export const HD_PRIVATE_EPHEMERIS_VERSION='DE440S-SKYFIELD155-IAU2000A-CANDIDATE-R4';
export const HD_PRIVATE_KERNEL_SHA256='c1c7feeab882263fc493a9d5a5b2ddd71b54826cdf65d8d17a76126b260a49f2';
const capabilities=new WeakMap(),fail=code=>{throw Error(code);};
const enabled=env=>['local','qa'].includes(env?.PHIOS_ENVIRONMENT)&&env.PHIOS_HD_PRIVATE_DE440_ALLOWED==='true';
// Server composition only: no URL loader, filesystem, HTTP or request-body port.
export async function createHdPrivateEphemerisCapability({env,kernelArrayBuffer,kernelSHA256,ephemerisVersion}={}){
 if(!enabled(env))fail('HD_PRIVATE_EPHEMERIS_NOT_ENABLED');
 if(!(kernelArrayBuffer instanceof ArrayBuffer)||kernelSHA256!==HD_PRIVATE_KERNEL_SHA256||ephemerisVersion!==HD_PRIVATE_EPHEMERIS_VERSION)fail('HD_PRIVATE_EPHEMERIS_SOURCE_BINDING_REQUIRED');
 const astronomy=await createHdrInternalDe440CandidateAdapter({kernelArrayBuffer});
 if(astronomy.engineVersion!==ephemerisVersion)fail('HD_PRIVATE_EPHEMERIS_VERSION_CHANGED');
 const solver=createHdrDesignMomentRuntime({solarLongitudeAdapter:astronomy});
 const provenance=Object.freeze({backend:'JPL_DE440S_PRIVATE_R4',ephemerisVersion,kernelSHA256,frame:'SKYFIELD155_IAU2000A_TRUE_ECLIPTIC_OF_DATE',supportedUtcStart:'1972-07-01T00:00:00.000Z',supportedUtcEnd:'2017-01-01T00:00:00.000Z',sameBackendDesign:true,globalAccuracyAdmission:false});
 const capability=Object.freeze({});
 capabilities.set(capability,Object.freeze({environment:env.PHIOS_ENVIRONMENT,astronomy,provenance,async priorDesign(personality){
  if(personality?.engineVersion!==ephemerisVersion||personality.kernelSHA256!==kernelSHA256)fail('HD_PRIVATE_PERSONALITY_BACKEND_MISMATCH');
  const result=await solver.solve({calculationId:'HD-PRIVATE-DESIGN-'+await sha256Stable(personality),runtimeCode:HDR_DESIGN_MOMENT_RUNTIME_CODE,ephemerisVersion,inputRecords:[{authority:'SHARED_DATA_AUTHORITY',status:'verified',methodOwner:null,pluginOwner:null,recordId:'HD-PRIVATE-BIRTH-ASTRONOMY',recordType:'HDR_PERSONALITY_ASTRONOMY',recordVersion:ephemerisVersion,payload:{utcIso:personality.utcIso,longitudes:personality.longitudes,deterministic:true,providerUsed:false,aiUsed:false,designMomentCreated:false,gateMappingCreated:false,bodyGraphCreated:false,projectionCreated:false,interpretationCreated:false,professionalConclusionCreated:false}}]});
  // Validation uses the same bound adapter, including its strict UTC/date gate.
  await astronomy.sunLongitudeAt({utcIso:result.output.designUtcIso,ephemerisVersion});
  return {instantUTC:result.output.designUtcIso,solver:result.output.solver,sourceAuthority:HDR_DESIGN_MOMENT_RUNTIME_CODE,outputDigest:result.outputDigest,fixedDaySubtractionUsed:false};
 }}));
 return capability;
}
export function resolveHdPrivateEphemerisCapability(capability,env){
 const resolved=capabilities.get(capability);
 if(!resolved||!enabled(env)||env.PHIOS_ENVIRONMENT!==resolved.environment)fail('HD_PRIVATE_EPHEMERIS_CAPABILITY_REJECTED');
 return resolved;
}
