import {answerWorldPublicQuestion} from '../_lib/world-published-explanation.js';
import {mintFreeAskTransportActor} from '../public/free-ask-provider-consumer-r1.js';
export async function onRequestPost(context){
 const {request,env={}}=context,reply=(data,status=200)=>Response.json(data,{status,headers:{'cache-control':'no-store','referrer-policy':'no-referrer','x-content-type-options':'nosniff'}});
 try{
  const url=new URL(request.url);if(request.headers.get('origin')&&request.headers.get('origin')!==url.origin)return reply({ok:false,code:'PUBLIC_WORLD_ORIGIN_REQUIRED'},403);
  if(!(request.headers.get('content-type')||'').toLowerCase().startsWith('application/json'))return reply({ok:false,code:'PUBLIC_WORLD_JSON_REQUIRED'},415);
  const bytes=await request.arrayBuffer();if(bytes.byteLength>12000)return reply({ok:false,code:'PUBLIC_WORLD_INPUT_TOO_LARGE'},413);const input=JSON.parse(new TextDecoder().decode(bytes));
  if(!input||typeof input!=='object'||Array.isArray(input)||Object.keys(input).some(k=>!['question','locale','scope','previous'].includes(k)))return reply({ok:false,code:'PUBLIC_WORLD_FIELDS_ONLY'},400);
  const transportActor=await mintFreeAskTransportActor(context),explanation=await answerWorldPublicQuestion({...input,env,origin:url.origin,transportActor});
  return reply({ok:true,explanation,execution:explanation.execution,governance:{sameAskRuntime:true,separateProviderOrCostAuthority:false,privateContextUsed:false,automaticallySaved:false}});
 }catch(e){const invalid=e instanceof SyntaxError||/FIELDS|SELECTION|QUESTION|PERIOD|INDICATOR|COUNTRIES|JSON/.test(e.message||'');return reply({ok:false,code:invalid?'PUBLIC_WORLD_INPUT_INVALID':'PUBLIC_SOURCE_LOOKUP_UNAVAILABLE'},invalid?400:503);}
}
export const onRequest=context=>context.request.method==='POST'?onRequestPost(context):Response.json({ok:false,code:'METHOD_NOT_ALLOWED'},{status:405,headers:{Allow:'POST'}});
