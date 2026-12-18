import {execFileSync} from 'node:child_process';
import fs from 'node:fs';import assert from 'node:assert/strict';import {parseHTML} from 'linkedom';import {renderBookPublicSamples} from '../assets/js/knowledge/book-public-samples.js';
const registry=JSON.parse(fs.readFileSync('content/web-production/registries/book-public-samples-v1.json','utf8'));let checks=0;
for(const book of registry.books)for(const locale of ['en','zh-Hans']){const {document,window}=parseHTML('<section></section>'),host=document.querySelector('section');Object.defineProperty(window.HTMLSelectElement.prototype,'value',{configurable:true,get(){return this.getAttribute('data-test-value')||'0'},set(v){this.setAttribute('data-test-value',v)}});let href='https://getphios.com/books/?locale='+locale;
Object.defineProperty(window,'location',{configurable:true,value:{get href(){return href},reload(){throw Error('unexpected reload')}}});
Object.defineProperty(window,'history',{configurable:true,value:{pushState(_s,_t,u){href=String(u)}}});
const pages=book.editions?.[locale]?.pages.map(page=>page.url)??book.previewPages??[];
renderBookPublicSamples(host,book,locale);
assert.equal(!!host.querySelector('select'),pages.length>0);
if(pages.length>1){
 const buttons=host.querySelectorAll('[data-book-preview-controls] button');
 const image=host.querySelector('[data-book-preview-image]');
 assert.equal(image.src,pages[0]);
 buttons[1].onclick();assert.equal(image.src,pages[1]);
 buttons[0].onclick();assert.equal(image.src,pages[0]);
}
renderBookPublicSamples(host,{...book,cover:null,figuresOnly:true,previewPages:[],suppressCoverNotice:true},locale);assert(!/Cover and preview will be announced|封面与预览尚待公布|No public cover or preview|目前暂无可公开显示/.test(host.textContent),'A summary gallery must not claim its existing cover or previews are missing');assert.equal(host.querySelector('select'),null);assert.equal(host.querySelectorAll('details').length,book.figures.length);checks++;}
const currentSeven=fs.readFileSync('books/reality-observation/index.html','utf8');
assert(currentSeven.includes('Read the free English or Chinese preview in the reader'));
assert(currentSeven.includes('可在阅读器免费试读本册中文或英文版'));
const seventh=registry.books.find(b=>b.bookId==='book-7');
for(const lang of ['en','zh-Hans']){
 const edition=seventh.editions[lang];
 assert.equal(edition.language,lang);
 assert.equal(edition.pages.length,30);
 assert.equal(edition.previewPageCount,30);
 assert.equal(new Set(edition.pages.map(p=>p.sha256)).size,30);
}
const seven=execFileSync('git',['show','61e1369f8a1c47985914a3c8fc84475d71947495:books/reality-observation/index.html'],{encoding:'utf8'});
for(const message of ['Page-by-page text previews are not available for this volume.','目前没有可翻页的免费正文预览。']){
 assert(!currentSeven.includes(message));
}
assert(seven.includes('Page-by-page text previews are not available for this volume.'));assert(seven.includes('目前没有可翻页的免费正文预览。'));const eight=fs.readFileSync('books/reality-navigation/index.html','utf8');assert(eight.includes('Not for public sale'));assert(eight.includes('不对外出售'));
console.log('PASS '+checks+' bilingual book render cases: available previews page correctly, summary-only galleries have no false missing-cover message, Book VII scope is explicit, and Book VIII remains non-public-sale.');
