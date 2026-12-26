import {commerceCheckoutAvailable} from '../commerce/commerce-environment.js';
import {maintenanceMode} from './d1-maintenance-guard.js';

// A signing secret authenticates a message. It cannot authorize fulfilment.
export function commercialWritesPaused(env, request) {
  const publicHost = ['getphios.com','www.getphios.com','phios-github.pages.dev'].includes(new URL(request.url).hostname);
  if (!publicHost && env.PHIOS_ENVIRONMENT !== 'production' && env.STRIPE_ENVIRONMENT !== 'LIVE') return false;
  return env.PHIOS_ENVIRONMENT !== 'production' || env.STRIPE_ENVIRONMENT !== 'LIVE' ||
    env.PHIOS_D1_MAINTENANCE_MODE !== 'OFF' || !commerceCheckoutAvailable(env);
}

export function pausedResponse() {
  return Response.json({success:false,code:'COMMERCIAL_WRITES_PAUSED'}, {
    status:503, headers:{'Cache-Control':'no-store','Retry-After':'300'}
  });
}

// Existing handlers still enforce account, subject, consent and version ownership.
// D1 statement targets here refer to trusted application SQL; values remain bound.
const allowed = new Set([
  'users','account_provider_subjects','account_verified_sessions',
  'account_person_versions','account_world_contexts','account_financial_will_drafts',
  'account_fw_rights_audit','financial_preparation_grant_bindings','financial_purpose_grants',
  'health_reality_records','runtimes','runtime_users','runtime_artifacts','runtime_events',
  'runtime_lineages','runtime_revisions','runtime_snapshots',
  'pws_registry_audit','pws_registry_objects','pws_registry_outbox','pws_registry_relationships',
  'pws_registry_restrictions','pws_registry_versions'
]);
const sealed = new WeakSet();
function reject() {
  throw Object.assign(Error('Commercial writes paused'),{code:'COMMERCIAL_WRITES_PAUSED',status:503});
}
function publicDatabase(db) {
  const native = new WeakMap();
  function wrap(stmt) {
    const view = Object.create(null);
    native.set(view,stmt);
    view.bind = (...values) => wrap(stmt.bind(...values));
    for (const name of ['run','first','all','raw']) view[name] = (...args) => stmt[name](...args);
    return Object.freeze(view);
  }
  const view = Object.create(null);
  view.prepare = sql => {
    if (typeof sql !== 'string') reject();
    const text = sql.trim().replace(/;$/,'');
    if (text.includes(';') || text.includes('\0')) reject();
    if (!/^SELECT\b/i.test(text)) {
      const write = /^(?:INSERT(?:\s+OR\s+(?:IGNORE|REPLACE|ABORT))?\s+INTO|UPDATE|DELETE\s+FROM)\s+([a-z_][a-z_0-9]*)(?=\s|\()/i.exec(text);
      if (!write || !allowed.has(write[1].toLowerCase())) reject();
    }
    return wrap(db.prepare(sql));
  };
  view.batch = statements => {
    if (!Array.isArray(statements)) reject();
    const batch = Array.from(statements, s => native.get(s) || reject());
    return db.batch(batch);
  };
  view.exec = view.withSession = view.dump = reject;
  return Object.freeze(view);
}

const privateRoutes = new Set([
  'commerce-checkout','commerce-portal','commerce-book-download','book-one-checkout',
  'book-one-access','book-one-receipt','book-one-download','book-one-download-token',
  'book-one-watermark-complete','account-report-download','account-report-download-grant',
  'account-paid-report-setup','account-report-questions','membership-ask','academy-video',
  'shared-report-e2e-proof','shared-report-renderer-stability'
]);
export function enforcePublicBoundary({env,request}) {
  if (!commercialWritesPaused(env,request)) return;
  const path = new URL(request.url).pathname;
  if (privateRoutes.has(path.slice(5).replace(/\/+$/,''))) return pausedResponse();
  // Never loosen an existing maintenance guard. Seal the actual Pages bindings
  // before next() because the downstream handlers capture this same object.
  if (maintenanceMode(env.PHIOS_D1_MAINTENANCE_MODE) !== 'OFF' || sealed.has(env)) return;
  const pin = (key,value) => Object.defineProperty(env,key,{value,enumerable:true,writable:false,configurable:false});
  if (env.RUNTIME_DB) pin('RUNTIME_DB',publicDatabase(env.RUNTIME_DB));
  for (const name of ['STRIPE_SECRET_KEY','OPENAI_API_KEY','DEEPSEEK_API_KEY','AI',
    'BOOK_ACCESS_TOKEN_SECRET','BOOK_PUBLICATION_SERVICE_SECRET','BOOK_PUBLICATION_QUEUE',
    'PAID_REPORT_QUEUE','METHOD_REPORT_RENDERER','BOOKS','PRIVATE_REPORTS']) {
    if (name in env) pin(name,undefined);
  }
  sealed.add(env);
}
