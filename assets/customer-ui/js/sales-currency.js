// Public sales preference only. It never changes source-data currency, paid history or entitlements.
const KEY='phios-sales-currency-r1';
let current='USD';try{const saved=localStorage.getItem(KEY);if(['USD','MYR'].includes(saved))current=saved;}catch{}
export const salesCurrency=()=>current;
export const commerceCatalogUrl=()=>'/api/commerce-catalog?currency='+current;
export function setSalesCurrency(value){if(!['USD','MYR'].includes(value))return;if(value===current)return;current=value;try{localStorage.setItem(KEY,value);}catch{}sync();window.dispatchEvent(new CustomEvent('phios:salescurrencychange',{detail:{currency:value}}));}
function sync(){for(const control of document.querySelectorAll('[data-sales-currency]'))control.value=current;}
export function installSalesCurrencyControls(scope=document){
 const zh=document.documentElement.lang.startsWith('zh');
 for(const parent of scope.querySelectorAll('.cx-utilities,.cx-drawer-utilities')){
  if(parent.querySelector('[data-sales-currency]'))continue;
  const label=document.createElement('label');label.className='cx-sales-currency';label.append(document.createTextNode(zh?'价格币种 ':'Prices '));
  const select=document.createElement('select');select.dataset.salesCurrency='';select.setAttribute('aria-label',zh?'购买币种':'Purchase currency');
  for(const currency of ['USD','MYR']){const option=document.createElement('option');option.value=currency;option.textContent=currency;select.append(option);}select.value=current;select.addEventListener('change',()=>setSalesCurrency(select.value));label.append(select);parent.append(label);
 }sync();
}
window.addEventListener('storage',event=>{if(event.key===KEY&&['USD','MYR'].includes(event.newValue))setSalesCurrency(event.newValue);});
