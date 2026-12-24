import {requireMembershipCheckoutProviderAdmission} from './membership-production-gate.js';
import {sourceRevocationAdmitted} from './continuity-source-revocation-admission-r1.js';
// Same RUNTIME_DB owner as Commerce, grants, cost ledger and existing answer
// storage. Missing schema never implies zero balance or grants authorization.
export const MEMBERSHIP_STORAGE_TABLES=Object.freeze({
 commerce_subscriptions:'db/migrations/0006_commerce_stripe_r1.sql',
 commerce_checkout_attempts:'db/migrations/0006_commerce_stripe_r1.sql',
 commerce_purchases:'db/migrations/0006_commerce_stripe_r1.sql',
 provider_product_cost_envelopes:'db/migrations/0015_product_cost_envelopes.sql',
 provider_product_cost_entries:'db/migrations/0015_product_cost_envelopes.sql',
 continuity_quota_units:'db/migration-candidates/0019_continuity_quota_units_successor.sql',
 continuity_ask_tasks:'db/migration-candidates/0020_continuity_ask_credit_allocations_successor.sql',
 continuity_ask_allocations:'db/migration-candidates/0020_continuity_ask_credit_allocations_successor.sql',
 continuity_ask_zero_call_outcomes:'db/migration-candidates/0021_continuity_zero_call_outcomes_successor.sql'
});
export async function inspectMembershipStorage(env){
 if(!env.RUNTIME_DB?.prepare)return {state:'STORAGE_BINDING_UNAVAILABLE',binding:'RUNTIME_DB',missing:Object.keys(MEMBERSHIP_STORAGE_TABLES),balanceState:'UNVERIFIED'};
 const rows=(await env.RUNTIME_DB.prepare("SELECT name FROM sqlite_master WHERE type='table'").all()).results||[],names=new Set(rows.map(r=>r.name)),missing=Object.keys(MEMBERSHIP_STORAGE_TABLES).filter(n=>!names.has(n));
 return {state:missing.length?'STORAGE_SCHEMA_NOT_READY':'READY',binding:'RUNTIME_DB',missing,balanceState:missing.length?'UNVERIFIED':'REQUIRES_OWNER_BALANCE_READ',createsGrants:false,productionMigrationAuthorized:false};
}
export async function requireMembershipStorage(env){const state=await inspectMembershipStorage(env);if(state.state!=='READY')throw Object.assign(Error(state.state),{code:state.state,status:503});return state;}

// Check before creating an order/customer/session. This never grants a period,
// opens an envelope, or consumes existing credit. Old purchased answers keep
// their original read-only path independently of current model availability.
const sandboxBilling=new WeakMap();
export function bindSandboxBillingProbe(env,alive){
 const check=()=>{
  alive();
  if(env.PHIOS_ENVIRONMENT!=='qa'||env.STRIPE_ENVIRONMENT!=='QA'||env.PHIOS_COMMERCE_LIVE_ENABLED!=='false'||
     env.PHIOS_ISOLATED_TEST_ORIGIN!=='https://qa.phios-github.pages.dev'||
     env.PHIOS_ISOLATED_COMMERCE_ACCOUNT_ID!=='acct_1UFr0TBEKXJyHMkK'||
     env.PHIOS_ISOLATED_D1_DATABASE_ID!=='c2c6e313-9bc8-4fd4-89b1-36f3d764dad8'||
     env.PHIOS_D1_MAINTENANCE_MODE!=='READ_ONLY'||!env.PHIOS_ISOLATED_MEMBER_TEST||
     !/^([sr]k)_test_/.test(env.STRIPE_SECRET_KEY||'')||env.OPENAI_API_KEY||env.PHIOS_CONTINUITY_PROVIDER_ENABLED!=='false')
   throw Object.assign(Error('SANDBOX_BILLING_SCOPE_REQUIRED'),{status:403});
 };
 check();sandboxBilling.set(env,check);
}
export async function requireMembershipCheckoutReadiness(env){
 await requireMembershipStorage(env);
 if(env.PHIOS_CONTINUITY_QUOTA_ENABLED!=='true'||!await sourceRevocationAdmitted(env))throw Object.assign(Error('MEMBERSHIP_SERVICE_NOT_READY'),{code:'MEMBERSHIP_SERVICE_NOT_READY',status:503});
 const probe=sandboxBilling.get(env);
 if(probe){
  probe();
  return Object.freeze({scope:'ISOLATED_STRIPE_TEST_ONLY',providerExecution:false,productId:'COM-SUBSCRIPTION-MONTHLY'});
 }
 await requireMembershipCheckoutProviderAdmission(env);
 return Object.freeze({ready:true,productId:'COM-SUBSCRIPTION-MONTHLY'});
}
export async function membershipCheckoutReady(env){try{await requireMembershipCheckoutReadiness(env);return true;}catch{return false;}}
