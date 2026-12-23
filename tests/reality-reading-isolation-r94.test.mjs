import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import {loadWorldPlaywright,worldBrowserLaunchOptions} from '../scripts/lib/world-browser-runtime.mjs'

// The same race runs against in-memory Storage and a real browser origin.
// Only static repository modules are served. No account or model traffic.
async function exercise(browser) {
  const loadModule = p => import(browser ? '/assets/js/'+p : '../assets/js/'+p)
  const pending=new Map(), checks=[]
  let ref='a', fail=false
  globalThis.fetch=async (url,o)=>{
    if(String(url).endsWith('/auth/session')){
      if(fail)throw Error('offline')
      return Response.json({ok:true,authenticated:true,verified:true,
        sessionContext:{version:1,ref:ref.repeat(64),expiresAt:Date.now()+60000}})
    }
    const input=JSON.parse(o.body).readingInput
    const id=input.runtimeEntityId
    return new Promise(resolve=>pending.set(id,()=>resolve(Response.json({
      success:true,runtimeEntityId:id,runtimeEntryId:id,readingInput:input,
      reading:{runtimeEntityId:id,carrierConfiguration:[{evidence:'private-'+id}]}
    }))))
  }
  const {SESSION:k}=await loadModule('shared.js')
  const {loadRealityReading:load,readStoredReadingResponse:get}=await loadModule('modules/reading-loader.js')
  const {saveRuntimeSnapshot:save,restoreRuntimeSnapshot:restore,loadRuntimeSnapshot:snapshot}=await loadModule('modules/runtime-persistence.js')
  const input=(id,allowed=false)=>({schemaVersion:'phi-os.reading-input.v1',runtimeEntityId:id,
    runtimeEntryId:id,runtimeEntry:{},reconstruction:{},evidenceBoundary:{},persistence:{storageAllowed:allowed}})
  const start=async(id,allowed=false,signal)=>{
    sessionStorage.setItem(k.readingInput,JSON.stringify(input(id,allowed)))
    const result=load({forceRefresh:true,signal})
    for(let n=0;n<100&&!pending.has(id);n++)await new Promise(r=>setTimeout(r,5))
    if(!pending.has(id))throw Error('missing request '+id+' '+JSON.stringify(await result))
    return {finish(){pending.get(id)();return result}}
  }
  localStorage.setItem('locale','zh')
  localStorage.setItem('receipt','retain')
  const a=await start('A'), b=await start('B')
  checks.push((await b.finish()).success)
  await a.finish()
  checks.push(get()?.reading.runtimeEntityId==='B')
  sessionStorage.setItem('phiOSRuntimeHistory',JSON.stringify([{contracts:{[k.readingInput]:input('B'),[k.reading]:get()}}]))
  sessionStorage.setItem('phiOSReadingRevisionHistory',JSON.stringify([{readingInput:input('B'),reading:get()}]))
  save()
  checks.push(!JSON.stringify(snapshot()||{}).includes('private-B')&&!snapshot()?.contracts[k.readingInput])
  const good=await start('C',true)
  await good.finish()
  const saved=save()
  checks.push(!!saved?.contracts[k.readingInput])
  if(saved?.contracts[k.readingInput]){
    const legacy={...saved,contracts:{...saved.contracts,[k.readingInput]:JSON.stringify(input('C'))}}
    localStorage.setItem('phiOSRuntimeSnapshot',JSON.stringify(legacy))
    sessionStorage.removeItem(k.readingInput)
    restore({force:true})
    checks.push(!sessionStorage.getItem(k.readingInput)&&!snapshot()?.contracts[k.readingInput])
  }
  for(const [id,target,event] of [['D',window,'phios:account-logout'],['E',document,'phios:subject-access-changed'],
      ['F',window,'phios:session-recheck'],['G',window,'pagehide'],['H',window,'pageshow']]){
    const p=await start(id)
    const ev=new Event(event)
    Object.defineProperty(ev,'persisted',{value:true})
    target.dispatchEvent(ev)
    checks.push(!(await p.finish()).success&&!get())
  }
  const ac=new AbortController(),cancel=await start('I',false,ac.signal)
  ac.abort()
  checks.push(!(await cancel.finish()).success)
  const rotate=await start('J')
  ref='b'
  checks.push(!(await rotate.finish()).success&&!get())
  const offline=await start('K')
  fail=true
  checks.push(!(await offline.finish()).success&&!get())
  checks.push(localStorage.getItem('locale')==='zh'&&localStorage.getItem('receipt')==='retain')
  return checks
}
function check(rows){
  assert.deepEqual(rows,Array(14).fill(true))
}
test('C43 R44 memory',async()=>{
  const storage=()=>{const m=new Map();return {getItem:k=>m.get(k)??null,setItem:(k,v)=>m.set(k,v),removeItem:k=>m.delete(k)}}
  globalThis.BroadcastChannel=undefined
  globalThis.location=new URL('https://fiction.invalid/')
  globalThis.sessionStorage=storage()
  globalThis.localStorage=storage()
  globalThis.window=Object.assign(new EventTarget(),{sessionStorage,localStorage,location,setTimeout:()=>1,clearTimeout(){}})
  globalThis.document=Object.assign(new EventTarget(),{documentElement:{lang:'en',dataset:{}},querySelector:()=>null,querySelectorAll:()=>[]})
  check(await exercise(false))
})
test('C43 R44 Chromium',async()=>{
  const browser=await loadWorldPlaywright().chromium.launch(worldBrowserLaunchOptions())
  try{
    const page=await browser.newPage()
    await page.route('**/*',route=>{
      const u=new URL(route.request().url())
      if(u.origin!=='https://fiction.invalid')return route.abort()
      if(u.pathname==='/')return route.fulfill({contentType:'text/html',body:'<main></main>'})
      if(!/^\/assets\/[a-zA-Z0-9_/-]+\.js$/.test(u.pathname))return route.abort()
      return route.fulfill({contentType:'text/javascript',body:fs.readFileSync('.'+u.pathname)})
    })
    await page.goto('https://fiction.invalid/')
    check(await page.evaluate(exercise,true))
  }finally{await browser.close()}
})
