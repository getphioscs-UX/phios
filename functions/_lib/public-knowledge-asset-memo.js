// One public request only. Cache immutable public JSON bytes, never identity,
// consent, private sources, database results, model answers or permissions.
export function withPublicKnowledgeAssetMemo(context) {
  const assets=context?.env?.ASSETS;
  if(typeof assets?.fetch!=='function')return context;
  const pending=new Map();let bytes=0;
  const fetchAsset=async(input,init)=>{
    const method=String(init?.method||input?.method||'GET').toUpperCase();
    if(method!=='GET'||init?.body!=null)return assets.fetch(input,init);
    const url=new URL(typeof input==='string'||input instanceof URL?input:input.url),headers=new Headers(init?.headers||input?.headers);
    if(url.search||[...headers.keys()].some(k=>k!=='accept')||!/^\/content\/knowledge\/public\/[a-zA-Z0-9_./-]+\.json$/.test(url.pathname)||url.pathname.split('/').includes('..'))return assets.fetch(input,init);
    const key=url.href;
    if(!pending.has(key)){
      if(pending.size>=32)return assets.fetch(input,init);
      const read=(async()=>{
        const response=await assets.fetch(input,init);
        const body=await response.arrayBuffer(),record={body,status:response.status,statusText:response.statusText,headers:[...response.headers]};
        if(response.status!==200||body.byteLength>2*1024*1024||bytes+body.byteLength>8*1024*1024)pending.delete(key);
        else bytes+=body.byteLength;
        return record;
      })();
      pending.set(key,read);
      read.catch(()=>pending.delete(key));
    }
    const record=await pending.get(key);
    if(!record)return assets.fetch(input,init);
    return new Response([204,205,304].includes(record.status)?null:record.body.slice(0),{status:record.status,statusText:record.statusText,headers:record.headers});
  };
  return {...context,env:{...context.env,ASSETS:Object.freeze({fetch:fetchAsset})}};
}
