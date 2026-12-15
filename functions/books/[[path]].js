import registry from '../../content/registry/successors/eight-volume-v1/books.json';
import assets from '../../content/web-production/registries/wpr-eight-volume-r2-public-assets-v1.json';
import {bookPublicationMetadata,publicationHead} from '../../assets/js/knowledge/book-publication-identity.js';

// Reuse the exact existing public book page. No private asset or commerce access.
export async function onRequestGet(context){
 const url=new URL(context.request.url);
 const book=registry.books.find(b=>b.publication?.canonicalRoute===url.pathname);
 if(!book)return context.next();
 const requested=url.searchParams.get('locale');
 const locale=requested==='zh-Hans'?'zh-Hans':'en';
 const edition=book.publication.editions.find(e=>e.language===locale);
 const cover=assets.assets.find(a=>a.assetId===edition.coverAssetId&&a.available)?.publicUrl||null;
 const m=bookPublicationMetadata(book,locale,{editionSpecific:['en','zh-Hans'].includes(requested),cover});
 const response=await context.env.ASSETS.fetch(new Request(url.origin+url.pathname,{method:'GET'}));
 if(!response.ok||!response.headers.get('content-type')?.includes('text/html'))return response;
 let html=await response.text();
 html=html.replace(/<title\b[^>]*>[\s\S]*?<\/title>/gi,'')
  .replace(/<meta\b(?=[^>]*(?:name=["']description["']|property=["']og:[^"']*["']|name=["']twitter:card["']))[^>]*>/gi,'')
  .replace(/<link\b(?=[^>]*rel=["'](?:canonical|alternate)["'])[^>]*>/gi,'')
  .replace(/<script\b[^>]*data-pis-(?:book-)?schema[^>]*>[\s\S]*?<\/script>/gi,'')
  .replace(/<html\b([^>]*)\blang=["'][^"']*["']/i,`<html$1lang="${locale}"`)
  .replace('</head>',publicationHead(m)+'</head>');
 const headers=new Headers(response.headers);
 for(const key of ['content-length','content-encoding','etag'])headers.delete(key);
 headers.set('content-language',locale);headers.set('cache-control','public, max-age=60');
 return new Response(html,{status:200,headers});
}
