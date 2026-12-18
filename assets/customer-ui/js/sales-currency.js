// Public sales preference only. It never changes source-data currency, paid history or entitlements.
const KEY='phios-sales-currency-r1';
let current='USD';try{const saved=localStorage.getItem(KEY);if(['USD','MYR'].includes(saved))current=saved;}catch{}
const urlCurrency=new URLSearchParams(location.search).get('currency');if(['USD','MYR'].includes(urlCurrency))current=urlCurrency;
export const salesCurrency=()=>current;
export const commerceCatalogUrl=()=>'/api/commerce-catalog?currency='+current;
export function setSalesCurrency(value){if(!['USD','MYR'].includes(value))return;if(value===current)return;current=value;try{localStorage.setItem(KEY,value);}catch{}const url=new URL(location.href);if(url.searchParams.has('currency')){url.searchParams.set('currency',value);history.replaceState(history.state,'',url);}sync();window.dispatchEvent(new CustomEvent('phios:salescurrencychange',{detail:{currency:value}}));}
function sync(){for(const control of document.querySelectorAll('[data-sales-currency]'))control.value=current;}
export function installSalesCurrencyControls(scope=document){
 const zh=document.documentElement.lang.startsWith('zh');
 for(const parent of scope.querySelectorAll('.cx-utilities,.cx-drawer-utilities')){
  if(parent.querySelector('[data-sales-currency]'))continue;
  const label=document.createElement('label');label.className='cx-sales-currency';const caption=document.createElement('span');caption.dataset.cxEn='Prices ';caption.dataset.cxZh='价格币种 ';caption.textContent=zh?'价格币种 ':'Prices ';label.append(caption);
  const select=document.createElement('select');select.dataset.salesCurrency='';select.setAttribute('aria-label',zh?'购买币种':'Purchase currency');select.dataset.cxEnAriaLabel='Purchase currency';select.dataset.cxZhAriaLabel='购买币种';
  for(const currency of ['USD','MYR']){const option=document.createElement('option');option.value=currency;option.textContent=currency;select.append(option);}select.value=current;select.addEventListener('change',()=>setSalesCurrency(select.value));label.append(select);parent.append(label);
 }sync();
}
window.addEventListener('storage',event=>{if(event.key===KEY&&['USD','MYR'].includes(event.newValue))setSalesCurrency(event.newValue);});
