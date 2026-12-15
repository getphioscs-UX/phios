import assert from 'node:assert/strict';
import fs from 'node:fs';
import {resolveSevenVolumeCustomerAsset} from '../assets/customer-ui/js/seven-volume-assets.js';
import {resolveCommerceProductVisual} from '../assets/customer-ui/js/surfaces/commerce-product-visuals.js';
const paths=['content/web-production/registries/wpr-eight-volume-r2-public-assets-v1.json','content/web-production/registries/book-public-samples-v1.json'];
const registry=JSON.parse(fs.readFileSync(paths[0]));
const fetchBefore=globalThis.fetch,requests=[];
globalThis.fetch=async url=>{const p=String(url).replace(/^\//,'');assert(paths.includes(p),'Only existing finite public registries are read');requests.push(p);return new Response(fs.readFileSync(p),{headers:{'content-type':'application/json'}});};
try{
 const heroes=registry.assets.filter(x=>x.type==='BOOK_SHARED_HERO');assert.equal(heroes.length,8);
 assert.equal(new Set(heroes.map(x=>x.objectKey)).size,8);
 const covers=registry.assets.filter(x=>x.type==='LANGUAGE_SPECIFIC_3D_BOOK_COVER');assert.equal(covers.length,14);assert(['1.1.0','1.2.0'].includes(registry.registryVersion));const uploaded=registry.registryVersion==='1.2.0';if(uploaded){assert(covers.every(x=>x.available===true&&/^[a-f0-9]{64}$/.test(x.sha256)&&x.bytes>0));}else{assert(covers.every(x=>x.available===false&&x.objectKey===null));}
 for(let n=1;n<=8;n++){
  const en=await resolveSevenVolumeCustomerAsset(`BOOK-${n}-HERO`,{locale:'en'}),zh=await resolveSevenVolumeCustomerAsset(`BOOK-${n}-HERO`,{locale:'zh-Hans'});
  assert.equal(en.objectKey,zh.objectKey);assert.equal(en.publicUrl,zh.publicUrl);
  assert.equal(new URL(en.publicUrl).searchParams.get('v'),en.assetRevision);
  if(n<=7){
   for(const locale of ['en','zh-Hans']){if(uploaded){const cover=await resolveSevenVolumeCustomerAsset(`BOOK-${n}-COVER`,{locale});assert.equal(cover.objectKey,`books/covers/${locale==='en'?'en':'zh'}/book-${n}.webp`);assert.notEqual(cover.objectKey,en.objectKey);}else{await assert.rejects(resolveSevenVolumeCustomerAsset(`BOOK-${n}-COVER`,{locale}),/SEVEN_VOLUME_ASSET_UNAVAILABLE/);}}
   for(const locale of ['en','zh-Hans'])await assert.rejects(resolveSevenVolumeCustomerAsset(`BOOK-${n}-BRANDING`,{locale}),/PREVIEW_REUSE_DEFERRED_BY_OWNER/);
  }
 }
 await assert.rejects(resolveSevenVolumeCustomerAsset('BOOK-8-BRANDING',{locale:'en'}));
 const base={productId:'COM-BOOK-01',publicUrl:'https://example.invalid/legacy-wrong-language.webp'};
 assert.equal(resolveCommerceProductVisual([base],'COM-BOOK-01-EN'),null);
 assert.equal(resolveCommerceProductVisual([base],'COM-BOOK-01-ZH'),null);
 const english={productId:'COM-BOOK-01-EN',publicUrl:'https://example.invalid/en.webp'},chinese={productId:'COM-BOOK-01-ZH',publicUrl:'https://example.invalid/zh.webp'};
 assert.equal(resolveCommerceProductVisual([english,chinese],'COM-BOOK-01-EN'),english);assert.equal(resolveCommerceProductVisual([english,chinese],'COM-BOOK-01-ZH'),chinese);
 for(const file of ['assets/js/pages/research-r6.js','data/visual/approved-r2-visual-assets.json','content/registry/public-assets.json',...paths])assert(!/images\/(?:research\/r6|branding\/books)\//.test(fs.readFileSync(file,'utf8')),file);
 console.log(JSON.stringify({scope:'LOCAL_RESOLVER_CONTRACT_NOT_REMOTE_MEDIA_PROOF',sharedHeroes:8,verifiedLanguageCovers:uploaded?14:0,pendingLanguageCovers:uploaded?0:14,independentBrandingNotUsed:true,wrongLanguageFallbackRejected:true,bookVIIIUnchanged:true,requests:requests.length,providerCalls:0}));
}finally{globalThis.fetch=fetchBefore;}

await import('./check-books-owner-preview-r1.mjs');
