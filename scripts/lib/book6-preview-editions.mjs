import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {execFileSync} from 'node:child_process';
import {readFileSync} from 'node:fs';

const source='content/web-production/registries/book-public-samples-v1.json';
const origin='https://pub-1967bc5812ee4164b19a806fb1427021.r2.dev';
const previous=execFileSync('git',['show','36ac1e3e35e7a0e6bf6df42cebec56efdcd1da25:'+source],{maxBuffer:16*1024*1024});
assert.equal(createHash('sha256').update(previous).digest('hex'),
  '03fdd3b38f77ec4da2a693955d9c3771d5a432b516f4ecbdd0e58da6db081aad');
export const retired=JSON.parse(previous).books.find(b=>b.bookId==='book-6');
assert.equal(retired.previewPages.length,50);
const filename=n=>'page-'+String(n).padStart(3,'0')+'.webp';
retired.previewPages.forEach((url,i)=>assert.equal(url,origin+'/books/previews/book-6/'+filename(i+1)));

const registry=JSON.parse(readFileSync(source,'utf8'));
const current=registry.books.find(b=>b.bookId==='book-6');
assert.equal(current.previewPages,undefined);
assert.equal(current.previewVerification.verifiedPages,50);
assert.equal(registry.createsCheckout,false);
export const active=[];
for(const [locale,folder] of [['en','en'],['zh-Hans','zh']]){
  const edition=current.editions[locale];
  assert.equal(edition.language,locale);
  assert.equal(edition.editionId,'PHIOS-BOOK-06-'+folder.toUpperCase());
  assert.equal(edition.previewPageCount,30);
  assert.equal(edition.pages.length,30);
  assert.equal(new Set(edition.pages.map(p=>p.sha256)).size,30);
  for(const [index,p] of edition.pages.entries()){
    assert.equal(p.page,index+1);
    assert.equal(p.objectKey,'books/previews/'+folder+'/book-6/'+filename(p.page));
    const url=new URL(p.url);
    assert.equal(url.origin,origin);
    assert.equal(url.pathname,'/'+p.objectKey);
    assert.equal(url.username+url.password,'');
    assert.match(p.sha256,/^[a-f0-9]{64}$/);
    assert(Number.isSafeInteger(p.bytes)&&p.bytes>0);
    active.push(p);
  }
}
