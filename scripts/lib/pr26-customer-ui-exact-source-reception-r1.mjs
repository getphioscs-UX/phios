import {acceptedCxHistoricalInput} from './home-books-cx-exact-source-reception-r1.mjs';
import {consolidatedCommerceHistoricalInput} from './pr26-consolidated-commerce-source-successor-r1.mjs';
import {academyTitleHistoricalInput} from './c5-formal-delivery-exact-source-reception-r1.mjs';
import {parseHTML} from 'linkedom';
import fs from 'node:fs';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
const hash=b=>createHash('sha256').update(b).digest('hex');
const FILE='content/production-closure/live-customer-commercial-convergence/final-unified-production-r1/PR26-CUSTOMER-UI-EXACT-SOURCE-RECEPTION-R1.json',SHA='0b65e2d65e029a6688dad110a9fb5660897d1f0106dcfab85c95d335770855e2';
export function readCustomerUiReception(read=p=>fs.readFileSync(p)){
 const raw=read(FILE);assert.equal(hash(raw),SHA,'CUSTOMER_UI_RECEPTION_RECORD_DRIFT');const r=JSON.parse(raw);
 assert.equal(r.schema,'PR26_CUSTOMER_UI_EXACT_SOURCE_RECEPTION_R1');assert.equal(r.predecessorCommit,'7bc70a92153196c2d6904b108b3350d9867af51d');assert.equal(r.receivedCommit,'8ab3c661c4529d4f699b1c0cbf665d4249ceab05');
 assert.deepEqual(r.rows.map(x=>x.path),["_redirects", "academy/index.html", "assets/customer-ui/js/shell.js", "assets/customer-ui/js/surfaces/commerce-account.js", "assets/customer-ui/js/surfaces/navigation-academy.js", "assets/customer-ui/js/surfaces/personal-reality.js", "index.html", "scripts/check-homepage-r5.mjs", "scripts/check-client-visual-consumption-homepage-r5-r3.mjs", "scripts/lib/pr22-release-r5-exact-successor-r1.mjs"]);for(const v of Object.values(r.boundaries))assert.equal(v,false,'CUSTOMER_UI_NO_INHERITED_AUTHORITY');
 for(const x of r.rows)assert.equal(hash(Buffer.from(x.beforeBytesBase64,'base64')),x.beforeSHA256,'CUSTOMER_UI_PRIOR_BYTES_DRIFT');return r;
}
const rows=new Map(readCustomerUiReception().rows.map(x=>[x.path,Object.freeze(x)]));
export function customerUiVerifiedPhysicalPredecessor(path,bytes){bytes=acceptedCxHistoricalInput(path,bytes);bytes=consolidatedCommerceHistoricalInput(path,bytes,{diagnostic:'CUSTOMER_UI_PHYSICAL_SOURCE_DRIFT'});bytes=academyTitleHistoricalInput(path,bytes);const x=rows.get(path);if(!x)return bytes;assert.equal(hash(bytes),x.afterSHA256,'CUSTOMER_UI_PHYSICAL_SOURCE_DRIFT:'+path);return Buffer.from(x.beforeBytesBase64,'base64');}
export function customerUiHistoricalInput(path,bytes,{readPhysical=p=>fs.readFileSync(p)}={}){bytes=acceptedCxHistoricalInput(path,bytes);bytes=consolidatedCommerceHistoricalInput(path,bytes,{readPhysical,diagnostic:'CUSTOMER_UI_PHYSICAL_SOURCE_DRIFT'});bytes=academyTitleHistoricalInput(path,bytes,{readPhysical});const x=rows.get(path);if(!x)return bytes;customerUiVerifiedPhysicalPredecessor(path,readPhysical(path));return hash(bytes)===x.afterSHA256?Buffer.from(x.beforeBytesBase64,'base64'):bytes;}

export function assertCurrentCustomerUiHomeAndReturnOriginalHero(home){
 const current=Buffer.from(acceptedCxHistoricalInput('index.html',Buffer.from(home)));home=current.toString();const before=customerUiVerifiedPhysicalPredecessor('index.html',current),d=parseHTML(home).document,b=parseHTML(before.toString()).document;
 assert.equal(d.querySelectorAll('main h1').length,1,'CUSTOMER_UI_ONE_HOME_TITLE');const hero=d.querySelector('.r3-home-hero'),original=b.querySelector('.r3-home-hero');assert(hero&&original,'CUSTOMER_UI_ORIGINAL_HERO_REQUIRED');
 const media=n=>[...n.querySelectorAll('img,source')].map(x=>({tag:x.tagName,src:x.getAttribute('src'),srcset:x.getAttribute('srcset'),width:x.getAttribute('width'),height:x.getAttribute('height')}));assert.deepEqual(media(hero),media(original),'CUSTOMER_UI_ORIGINAL_HERO_ASSETS_CHANGED');
 assert.equal(hero.querySelector('.home-r4-primary')?.getAttribute('href'),'/knowledge/ask/','CUSTOMER_UI_REAL_ASK_DESTINATION');for(const id of ['r3-continue','r3-support','six-perspectives'])assert(d.getElementById(id),'CUSTOMER_UI_LEGACY_FRAGMENT_MISSING');assert(!d.querySelector('main a[href*="checkout"],main form[action*="checkout"]'),'CUSTOMER_UI_UNADMITTED_CHECKOUT');
 return before.toString().match(/<section class="r3-home-hero[\s\S]*?<\/section>/)?.[0]||'';
}

export function customerUiPhysicalRoute(route){return String(route||'/').split(/[?#]/)[0]||'/';}
