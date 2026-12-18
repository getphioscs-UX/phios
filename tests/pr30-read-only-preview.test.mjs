import test from 'node:test';
import assert from 'node:assert/strict';
import {finalReleaseBuildPolicy} from '../scripts/lib/final-release-publication.mjs';
import {readOnlyPreview} from '../scripts/lib/pr30-read-only-preview.mjs';

const ci = {GITHUB_EVENT_NAME:'pull_request', GITHUB_REF:'refs/pull/30/merge',
  GITHUB_HEAD_REF:'codex/post-pr23-critical-runtime-r1', GITHUB_REPOSITORY:'getphioscs-UX/phios'};
test('sealed PR identity never applies to main or other QA builds', () => {
  assert.equal(finalReleaseBuildPolicy(ci).mode,'PR30_READ_ONLY');
  for (const env of [{},{...ci,GITHUB_EVENT_NAME:'push'}, {...ci,GITHUB_HEAD_REF:'qa'}])
    assert.equal(finalReleaseBuildPolicy(env).active,false);
  assert.throws(()=>finalReleaseBuildPolicy({...ci,CF_PAGES:'1'}));
  assert.throws(()=>readOnlyPreview({},''));
});

test('only static assets and the public asset contract receive requests',async()=>{
  let calls=0;
  const commit='a'.repeat(40);
  const worker=readOnlyPreview({queue(){assert.fail()},fetch(req,env){
    calls++;
    assert.deepEqual(Object.keys(env).filter(k=>typeof env[k]!=='string'),['ASSETS','RUNTIME_DB']);
    assert.throws(()=>env.RUNTIME_DB.prepare('SELECT 1'),/PREVIEW_DB_DISABLED/);
    assert.equal(env.PHIOS_COMMERCE_QA_ENABLED,'false');
    assert.equal(env.REPORT_PROVIDER_LIVE_ALLOWED,'false');
    assert.equal(env.PHIOS_D1_MAINTENANCE_MODE,'READ_ONLY');
    for(const k of ['OPENAI_API_KEY','STRIPE_SECRET_KEY','AUTH_SESSION_SECRET']) assert.equal(env[k],undefined);
    return new Response('config');
  }},commit);
  const env={PHIOS_ENVIRONMENT:'qa',STRIPE_ENVIRONMENT:'QA',PHIOS_COMMERCE_QA_ENABLED:'true',
    OPENAI_API_KEY:'fixture',STRIPE_SECRET_KEY:'fixture',AUTH_SESSION_SECRET:'fixture',
    RUNTIME_DB:{},BOOKS:{},MANUSCRIPTS:{},PRIVATE_REPORTS:{},METHOD_REPORT_RENDERER:{},AI:{},BOOK_PUBLICATION_QUEUE:{},
    ASSETS:{fetch(r){calls++;assert.equal(r.headers.has('cookie'),false);return new Response('asset')}}};
  const get=(path,method='GET',bindings=env)=>worker.fetch(new Request('https://test.phios-github.pages.dev'+path,
    {method,headers:{cookie:'synthetic=1','X-HTTP-Method-Override':'POST'}}),bindings);
  assert.equal(worker.queue,undefined);
  for(const path of ['/api/commerce-checkout','/api/stripe-webhook','/api/ask','/api/account-financial-report','/api/notify','/api/publish'])
    for(const method of ['POST','PATCH','PUT','DELETE','GET','HEAD']) assert.ok((await get(path,method)).status>=400);
  assert.equal((await get('/','GET',{...env,PHIOS_ENVIRONMENT:'production'})).status,403);
  assert.equal((await worker.fetch(new Request('https://getphios.com/'),env)).status,403);
  assert.equal(calls,0);
  assert.equal(await (await get('/articles/')).text(),'asset');
  const config=await get('/api/public-asset-config');
  assert.equal(config.headers.get('X-PHIOS-Source-Commit'),commit);
  assert.equal(await config.text(),'config');
  assert.equal(calls,2);
});
