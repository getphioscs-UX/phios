import {personIdentity} from './canonical-person-store.js';
import {readPurchasedSymbolicContext} from '../report-context/report-context-store.js';
import {canonicalJson} from '../document-assembly/canonical-json.js';
import {sha256Hex} from '../commerce/commerce-crypto.js';
import {commerceEnvironment} from '../commerce/commerce-environment.js';

const scopes=new WeakMap();
const products=new Set(['COM-READING-TAROT-FULL','COM-READING-ICHING-FULL']);
const fail=code=>{throw Object.assign(Error(code),{code,status:403});};
const sha=value=>sha256Hex(canonicalJson(value));
const equal=(a,b)=>canonicalJson(a)===canonicalJson(b);

// Internal authenticated owner, not an HTTP grant constructor. Every binding is
// re-read through the original encrypted Context, saved reading and Commerce owner.
// No Person, report job, publication permission or monetary ledger is minted here.
export async function bindPurchasedSymbolicReportOwner(context,{selection,reference}={}){
 if(context.env.PHIOS_SYMBOLIC_PAID_OWNER_ENABLED!=='true')fail('SYMBOLIC_PAID_OWNER_NOT_ADMITTED');
 const owner=personIdentity(context).userId;
 const input=await readPurchasedSymbolicContext(context,{selection,reference});
 const g=input.paidContextGrant;
 if(!products.has(g.productId)||g.ownerAccountId!==owner)fail('SYMBOLIC_PAID_OWNER_MISMATCH');
 const reportId='symbolic-online-'+await sha([owner,g.orderId,g.purchaseId,g.productId,g.readingId,g.snapshotBindingDigest]);
 const binding=Object.freeze({ownerAccountId:owner,purchaseId:g.purchaseId,orderId:g.orderId,
  productId:g.productId,reportId,authorityDigest:g.authorityDigest});
 const primaryRequestId='symbolic-primary-'+await sha(binding);
 const env={...context.env};
 const state={context:{...context,env},db:env.RUNTIME_DB,binding,input,selection:structuredClone(selection),
  reference:structuredClone(reference),primaryRequestId,closed:false};
 scopes.set(env,state);
 return Object.freeze({context:state.context,input,binding,primaryRequestId,
  close(){state.closed=true;}});
}

// The existing paid transport uses this only for these two reading SKUs. A copied
// env, JSON descriptor, another purchase or revoked Context cannot skip job admission.
export async function assertPurchasedSymbolicReportOwner(env,binding,request){
 const state=scopes.get(env);
 if(!state)return false;
 const {environment,...identity}=binding||{};
 if(state.closed||state.db!==env.RUNTIME_DB||env.PHIOS_SYMBOLIC_PAID_OWNER_ENABLED!=='true'||
    !equal(state.binding,identity)||environment!==undefined&&environment!==commerceEnvironment(env)||
    !products.has(binding.productId))fail('SYMBOLIC_PAID_OWNER_MISMATCH');
 if(!['PRIMARY','FOLLOWUP'].includes(request?.phase)||
    request.phase==='PRIMARY'&&request.requestId!==state.primaryRequestId||
    request.phase==='FOLLOWUP'&&!/^[-a-zA-Z0-9_]{16,100}$/.test(request.requestId||''))fail('SYMBOLIC_PAID_OWNER_REQUEST_REJECTED');
 const current=await readPurchasedSymbolicContext(state.context,{selection:state.selection,reference:state.reference});
 if(personIdentity(state.context).userId!==binding.ownerAccountId||
    !equal(current.paidContextGrant,state.input.paidContextGrant)||
    !equal(current.verifiedSnapshot,state.input.verifiedSnapshot))fail('SYMBOLIC_PAID_OWNER_SOURCE_CHANGED');
 return true;
}
