import {resolveSevenVolumeCustomerAsset} from '../../customer-ui/js/seven-volume-assets.js';
const BOOKS='/content/registry/successors/eight-volume-v1/books.json';
const PARTS='/content/registry/successors/eight-volume-v1/parts.json';
const ASSETS='/content/web-production/registries/wpr-eight-volume-r2-public-assets-v1.json';
export const BOOK_ROUTE_BY_ID=Object.freeze({'book-1':'/books/reality-formation/','book-2':'/books/reality-runtime/','book-3':'/books/reality-continuity/','book-4':'/books/reality-expansion/','book-5':'/books/reality-differentiation/','book-6':'/books/reality-configuration/','book-7':'/books/reality-observation/','book-8':'/books/reality-navigation/'});
const json=async p=>{const r=await fetch(p,{credentials:'same-origin',signal:AbortSignal.timeout(12000),headers:{Accept:'application/json'}});if(!r.ok)throw new Error(`EIGHT_VOLUME_SOURCE_UNAVAILABLE:${p}`);return r.json()};
export async function loadEightVolumeBooks(){const r=await json(BOOKS);if(r.architecture!=='eight-volume'||!Array.isArray(r.books)||r.books.length!==8)throw new Error('EIGHT_VOLUME_BOOK_REGISTRY_INVALID');return {...r,books:r.books.map(currentPublicationPresentation)}}
export async function loadEightVolumeParts(){const r=await json(PARTS);if(r.architecture!=='eight-volume'||!Array.isArray(r.parts)||r.parts.length!==15)throw new Error('EIGHT_VOLUME_PART_REGISTRY_INVALID');return {...r,parts:r.parts.map(p=>p.number===14?{...p,title:{'zh-Hans':'观察科学',en:'Observation Science'}}:p)}}
export async function loadEightVolumeAssets(){const r=await json(ASSETS);if(!Array.isArray(r.assets)||r.assets.length<15)throw new Error('EIGHT_VOLUME_ASSET_REGISTRY_INVALID');return r}
export const loadSevenVolumeBooks=loadEightVolumeBooks;
export const loadSevenVolumeParts=loadEightVolumeParts;
export const loadSevenVolumeAssets=loadEightVolumeAssets;
export function bookRoute(bookId){return BOOK_ROUTE_BY_ID[bookId]||'/books/'}
export function canonicalPartsForBook(book,registry){const owned=new Set(book?.parts||[]);return (registry?.parts||[]).filter(p=>owned.has(p.number)&&p.book===book.book_id).sort((a,b)=>a.number-b.number)}
export function sevenVolumeAssetRecord(registry,assetId){return registry?.assets?.find(a=>a.assetId===assetId)||null}
export async function resolveSevenVolumeAsset(assetId,options={}){try{const a=await resolveSevenVolumeCustomerAsset(assetId,options);return {assetCode:a.assetId,src:a.publicUrl,objectKey:a.objectKey,type:a.type,renderable:true};}catch{return null;}}
export async function resolveSevenVolumeBookHero(bookId){const n=Number(String(bookId).replace('book-',''));return Number.isInteger(n)?resolveSevenVolumeAsset(`BOOK-${n}-HERO`):null;}
export async function resolveSevenVolumeBookCover(bookId,options={}){const n=Number(String(bookId).replace('book-',''));return Number.isInteger(n)?resolveSevenVolumeAsset(`BOOK-${n}-COVER`,options):null;}
export async function resolveSevenVolumeBookBranding(bookId,options={}){const n=Number(String(bookId).replace('book-',''));return Number.isInteger(n)?resolveSevenVolumeAsset(`BOOK-${n}-BRANDING`,options):null;}

// Current customer labels only. Original ownership, source manifests, assets,
// previews, language rights and private Volume VIII access remain unchanged.
export function currentPublicationPresentation(book){
 const current={
 'book-2':{subtitle:{'zh-Hans':'人与世界如何共同运行',en:'How Human Beings and the World Run Together'}},
 'book-3':{subtitle:{'zh-Hans':'运行如何被维护、恢复与协调',en:'How Runtime is Maintained, Recovered, and Coordinated'}},
 'book-4':{subtitle:{'zh-Hans':'文明如何持续扩展',en:'How Civilizations Sustain Expansion'}},
 'book-5':{subtitle:{'zh-Hans':'文明图谱',en:'Civilization Atlas'}},
 'book-6':{title:{'zh-Hans':'世界如何重组',en:'Reality Reconfiguration'},subtitle:{'zh-Hans':'文明重组图谱',en:'Civilization Reconfiguration Atlas'}},
 'book-7':{subtitle:{'zh-Hans':'观察科学',en:'Observation Science'}}
 }[book?.book_id];
 return current?{...book,...current}:book;
}
