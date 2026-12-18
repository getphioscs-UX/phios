import {FINAL_PREVIEW_FLAGS, finalInternalPath} from '../../functions/_lib/final-release-scope.js';

// Only the sealed PR30 Worker uses this entry point. Do not forward client
// credentials, capability bindings, background handlers or arbitrary API calls.
export function readOnlyPreview(original, commit) {
  if (!/^[a-f0-9]{40}$/.test(commit)) throw Error('PREVIEW_SOURCE_REQUIRED');
  return {async fetch(request, env, ctx) {
    const url = new URL(request.url);
    const headers = {
      'X-PHIOS-Review-Scope': 'PR30_READ_ONLY',
      'X-PHIOS-Source-Commit': commit,
      'Cache-Control': 'no-store'
    };
    const deny = status => new Response(null, {status, headers});
    if (url.protocol !== 'https:' || !/^[a-z0-9-]+\.phios-github\.pages\.dev$/.test(url.hostname)
        || env.PHIOS_ENVIRONMENT !== 'qa' || env.STRIPE_ENVIRONMENT !== 'QA') return deny(403);
    if (!['GET', 'HEAD'].includes(request.method)) return deny(405);
    if (finalInternalPath(url.pathname)) return deny(404);
    const config = url.pathname === '/api/public-asset-config';
    if (!config && /^\/api(?:\/|$)/i.test(url.pathname)) return deny(403);
    const clean = new Request(url, {method: request.method});
    const response = config
      ? await original.fetch(clean, {...FINAL_PREVIEW_FLAGS, ASSETS: env.ASSETS,
          // Satisfy the maintenance guard without granting any database access.
          RUNTIME_DB: {prepare() { throw Error('PREVIEW_DB_DISABLED'); }}}, ctx)
      : await env.ASSETS.fetch(clean);
    const result = new Response(response.body, response);
    for (const [name, value] of Object.entries(headers)) result.headers.set(name, value);
    return result;
  }};
}
