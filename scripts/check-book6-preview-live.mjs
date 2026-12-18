import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {active,retired} from './lib/book6-preview-editions.mjs';

async function probe(url,method){
  const response=await fetch(url,{method,redirect:'error',signal:AbortSignal.timeout(20000)});
  return response;
}
// The owner retired the unlocalized publication. An unexpected reappearance must fail.
for(const url of retired.previewPages){
  const res=await probe(url,'HEAD');
  assert.equal(res.status,404,'Expected retired page: '+url);
}
for(const page of active){
  const res=await probe(page.url,'GET');
  assert.equal(res.status,200,page.objectKey);
  assert.match(res.headers.get('content-type')||'',/^(image\/webp|application\/octet-stream)(;|$)/i);
  const bytes=Buffer.from(await res.arrayBuffer());
  assert.equal(bytes.length,page.bytes,page.objectKey);
  assert.equal(createHash('sha256').update(bytes).digest('hex'),page.sha256,page.objectKey);
}
console.log('Book VI PASS: 50/50 retired (404), 60/60 current EN + zh-Hans pages verified by SHA-256.');
