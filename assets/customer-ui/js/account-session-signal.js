// Payload-free cross-tab logout invalidation. This conveys no authentication or permission.
const channel=typeof BroadcastChannel==='function'?new BroadcastChannel('phios-account-session-events'):null;
channel?.addEventListener('message',event=>{if(event.data?.type==='ACCOUNT_LOGOUT')window.dispatchEvent(new Event('phios:account-logout'));});
export function notifyAccountLogout(){window.dispatchEvent(new Event('phios:account-logout'));channel?.postMessage({type:'ACCOUNT_LOGOUT'});}

// An Account page can ask other tabs to recheck. Neither identity nor authority travels on the channel.
export function notifySessionCheck(){channel?.postMessage({type:'RECHECK_SESSION'});}
channel?.addEventListener('message',event=>{
  if(event.data?.type==='RECHECK_SESSION')window.dispatchEvent(new Event('phios:session-recheck'));
});

export async function readRealitySession(signal){
  const response=await fetch('/api/auth/session',{
    credentials:'same-origin',cache:'no-store',signal:AbortSignal.any([signal,AbortSignal.timeout(10000)]),
    headers:{'X-PHIOS-Session-View':'1'}
  });
  if(!response.ok)throw Error('SESSION_UNAVAILABLE');
  const status=await response.json();
  signal.throwIfAborted();
  const context=status.sessionContext;
  if(status.ok===true && status.authenticated===false && status.verified===false && context===null)
    return {ref:'anonymous',expiresAt:Infinity};
  if(status.ok!==true || status.authenticated!==true || status.verified!==true ||
     context?.version!==1 || typeof context.ref!=='string' || !/^[0-9a-f]{64}$/.test(context.ref) ||
     !Number.isSafeInteger(context.expiresAt) || context.expiresAt<=Date.now())throw Error('INVALID_SESSION_CONTEXT');
  return {ref:context.ref,expiresAt:context.expiresAt};
}

// One request scope per Reality selection. Other products continue to use their normal fetch.
export function realityRequests(session,signal,invalidate){
  return async (path,options={})=>{
    signal.throwIfAborted();
    const url=new URL(path,location.origin);
    if(url.origin!==location.origin || !url.pathname.startsWith('/api/'))throw Error('INVALID_REALITY_REQUEST');
    const headers=new Headers(options.headers);
    headers.set('X-PHIOS-Reality-Context',session.ref);
    const requestSignal=options.signal?AbortSignal.any([signal,options.signal]):signal;
    const response=await fetch(path,{...options,headers,signal:requestSignal,redirect:'error',cache:'no-store',credentials:'same-origin'});
    signal.throwIfAborted();
    if(response.status===401 || ([409,503].includes(response.status) &&
        ['SESSION_CONTEXT_CHANGED','AUTH_UNAVAILABLE'].includes((await response.clone().json().catch(()=>null))?.code))){
      if(!signal.aborted)invalidate();
      throw Error('SESSION_CONTEXT_CHANGED');
    }
    return response;
  };
}
