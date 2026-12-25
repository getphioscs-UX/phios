import {readRealitySession,realityRequests} from '../../customer-ui/js/account-session-signal.js';
import {SESSION,getSession,postJSON} from '../shared.js';
import {discardReadingSnapshot} from './runtime-persistence.js';

let active, expiry;
const bindingKey = 'phiOSReadingSessionBinding';
const owned = [SESSION.readingInput,SESSION.reading,SESSION.readingRequestState,
  SESSION.navigationInput,SESSION.navigation,SESSION.navigationRequestState,'phiOSNavigationReviewHandoff'];

function invalidate() {
  active?.abort();
  active = undefined;
  window.clearTimeout(expiry);
  for (const key of [...owned,bindingKey]) sessionStorage.removeItem(key);
  for (const id of ['readingWorkspace','navigationWorkspace']) {
    document.querySelector('#'+id)?.classList.add('hidden');
    document.querySelector('#'+id.replace('Workspace','Sections'))?.replaceChildren();
  }
  window.dispatchEvent(new Event('phios:reading-invalidated'));
  discardReadingSnapshot();
}

window.addEventListener('phios:account-logout',invalidate);
window.addEventListener('phios:session-recheck',invalidate);
document.addEventListener('phios:subject-access-changed',invalidate);
window.addEventListener('pagehide',event=>{
  if (event.persisted) invalidate();
  else active?.abort();
});
window.addEventListener('pageshow',event=>{if(event.persisted) invalidate();});

export function beginReadingRequest(key,external) {
  active?.abort();
  const controller = new AbortController();
  active = controller;
  const signal = external ? AbortSignal.any([controller.signal,external]) : controller.signal;
  const raw = getSession(key);
  if (key === SESSION.readingInput) {
    for (const k of [SESSION.navigationInput,SESSION.navigation,SESSION.navigationRequestState,'phiOSNavigationReviewHandoff']) {
      sessionStorage.removeItem(k);
    }
    if (JSON.parse(raw)?.persistence?.storageAllowed !== true) discardReadingSnapshot();
  }
  const pending = key === SESSION.readingInput ? SESSION.readingRequestState : SESSION.navigationRequestState;
  signal.addEventListener('abort',()=>{
    if (active === controller && getSession(key) === raw) sessionStorage.removeItem(pending);
  },{once:true});
  const current = () => active === controller && !signal.aborted && raw === getSession(key);
  async function post(path,body) {
    try {
      const session = await readRealitySession(signal);
      const previous = getSession(bindingKey);
      if (!current() || (previous && previous !== session.ref)) throw Error('STALE_SESSION');
      sessionStorage.setItem(bindingKey,session.ref);
      const send = realityRequests(session,signal,()=>{if(current()) invalidate();});
      const result = await postJSON(path,body,send);
      if (!current()) throw Error('STALE_RESPONSE');
      const checked = await readRealitySession(signal);
      const input = body.readingInput || body.navigationInput;
      const projection = result.reading || result.navigation;
      if (!current() || checked.ref !== session.ref || session.expiresAt <= Date.now() ||
          result.runtimeEntityId !== input.runtimeEntityId || result.runtimeEntryId !== input.runtimeEntryId ||
          (projection?.runtimeEntityId && projection.runtimeEntityId !== input.runtimeEntityId) ||
          (projection?.runtimeEntryId && projection.runtimeEntryId !== input.runtimeEntryId)) {
        throw Error('STALE_RESPONSE');
      }
      window.clearTimeout(expiry);
      if (Number.isFinite(checked.expiresAt)) {
        expiry = window.setTimeout(invalidate,Math.min(2147483647,checked.expiresAt-Date.now()));
      }
      return result;
    } catch (error) {
      if (current()) invalidate();
      throw error;
    }
  }
  return {current,post};
}
