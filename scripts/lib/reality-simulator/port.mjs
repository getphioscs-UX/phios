// One fictional procurement incident. Only the fixture host controls the shop.
// Driver time and learning eligibility never enter the public order projection.
import {check} from './rulebooks.mjs';

const routes={A:['A'],B:['B'],relay:['A','B']};
export function port() {
  return {cash:{shop:100000,A:20000,B:20000,customer:42000,supplier:0,fuel:0},
    round:0,offers:{},contract:null,receivable:0,records:[],status:'LOCAL_TENDER'};
}

export function cancelOrder(t,why) {
  if (!t || t.status!=='LOCAL_TENDER') return;
  t.round++;
  t.contract=null;
  t.offers={};
  t.records.push({why,round:t.round});
}

export function order(t,seat,c,assignment) {
  check(t?.status==='LOCAL_TENDER','TENDER_CLOSED');
  const shop=seat==='shop';
  const deal=t.contract;
  if (c.type==='bid') {
    check(!shop && typeof c.route==='string' && Object.hasOwn(routes,c.route) && routes[c.route].includes(seat) &&
      [1,2].includes(c.slot) && Number.isSafeInteger(c.price) && c.price>=12000 &&
      c.price<=100000 && (c.route!=='relay'||c.price%2===0),'QUOTE');
    // Repricing any live route invalidates the entire selected agreement.
    t.round++;
    t.contract=null;
    t.offers[c.route]={route:c.route,price:c.price,slot:c.slot,by:seat,round:t.round};
  } else if (c.type==='select') {
    check(shop && typeof c.route==='string' && Object.hasOwn(t.offers,c.route),'SHOP');
    t.contract={...t.offers[c.route],version:++t.round,roles:routes[c.route],votes:{},release:{}};
  } else if (c.type==='decline') {
    cancelOrder(t,shop?'shop declined':'driver withdrew');
    if (shop) t.status='NO_DEAL';
  } else {
    check(deal && c.contract===deal.version,'STALE_TERMS');
    if (c.type==='release') {
      check(!shop && deal.roles.includes(seat),'ROLE');
      deal.release[seat]=assignment;
    } else if (c.type==='agree') {
      check((shop || deal.roles.includes(seat)) && !Object.hasOwn(deal.votes,seat),'ROLE');
      check(shop || deal.slot===2 || deal.release[seat]===assignment,'OLD_COMMITMENT');
      deal.votes[seat]=assignment;
    } else {
      check(c.type==='dispatch' && shop && ['shop',...deal.roles].every(r=>Object.hasOwn(deal.votes,r)),'CONSENT');
      const n=deal.roles.length;
      const transfer=(from,to,sen)=>{
        check(Number.isSafeInteger(sen) && sen>=0 && t.cash[from]>=sen,'FUNDS');
        t.cash[from]-=sen;
        t.cash[to]+=sen;
        t.records.push({month:18,from,to,sen,version:deal.version});
      };
      transfer('shop','supplier',20000);
      for (const driver of deal.roles) {
        transfer('shop',driver,deal.price/n);
        transfer(driver,'fuel',12000/n);
      }
      t.receivable=42000;
      t.status='DELIVERED';
    }
  }
  t.records.push({action:c.type,seat,version:t.round});
}

export function collect(t,month) {
  if (month!==19 || t?.status!=='DELIVERED') return;
  check(t.receivable===42000 && t.cash.customer===42000,'INVOICE');
  t.cash.customer-=t.receivable;
  t.cash.shop+=t.receivable;
  t.records.push({month,from:'customer',to:'shop',sen:t.receivable});
  t.receivable=0;
  t.status='COLLECTED';
}

export function market(t) {
  if (!t) return null;
  const {contract, ...rest}=t;
  if (!contract) return {...rest,contract:null};
  const {votes,release,...terms}=contract;
  return {...rest,contract:{...terms,agreed:Object.keys(votes),released:Object.keys(release)}};
}
