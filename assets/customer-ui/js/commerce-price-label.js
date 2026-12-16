import {commerceCatalogUrl} from './sales-currency.js';
// Public catalogue labels only; never a payment quote or entitlement.
export function installCatalogPriceLabel(node,productId,{format,unavailable='Price unavailable'}={}){
 let closed=false,turn=0;const paint=async()=>{if(!node.isConnected){closed=true;window.removeEventListener('phios:salescurrencychange',paint);return;}const epoch=++turn;try{const r=await fetch(commerceCatalogUrl(),{cache:'no-store'});if(!r.ok)throw Error();const data=await r.json(),p=data.products?.find(p=>p.productId===productId);if(!p||!Number.isSafeInteger(p.amountMinor))throw Error();if(!closed&&epoch===turn&&node.isConnected)node.textContent=format?format(p):new Intl.NumberFormat(document.documentElement.lang==='zh-Hans'?'zh-CN':'en',{style:'currency',currency:p.currency}).format(p.amountMinor/100);}catch{if(!closed&&epoch===turn&&node.isConnected)node.textContent=unavailable;}};
 window.addEventListener('phios:salescurrencychange',paint);paint();return ()=>{closed=true;turn++;window.removeEventListener('phios:salescurrencychange',paint);};
}
