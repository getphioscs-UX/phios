// Presentation of the existing Books registry; never an entitlement or PDF resolver.
export const PUBLICATION_ORIGIN='https://getphios.com';
const esc=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
export function bookPublicationMetadata(book,locale,{editionSpecific=true,cover=null}={}){
 const e=book?.publication?.editions?.find(x=>x.language===locale);
 if(!e)return null;
 const url=editionSpecific?e.citationUrl:PUBLICATION_ORIGIN+book.publication.canonicalRoute;
 const description=[e.officialTitle,e.subtitle].filter(Boolean).join(' — ');
 const schema={'@context':'https://schema.org','@type':'Book','@id':e.citationUrl+'#edition',name:e.officialTitle,inLanguage:e.language,url,identifier:e.editionId,author:{'@type':'Person',name:e.author},bookFormat:'https://schema.org/EBook',description};
 if(cover&&/^https:\/\//.test(cover))schema.image=cover;
 if(e.eISBN) schema.isbn=e.eISBN;
 if(e.publisher) schema.publisher={'@type':'Organization',name:e.publisher};
 return {edition:e,url,title:e.officialTitle+' — PHI OS',description,cover,alternates:book.publication.editions.map(x=>({language:x.language,url:x.citationUrl})),schema};
}
export function publicationHead(metadata){
 const m=metadata;
 return `<title>${esc(m.title)}</title><meta name="description" content="${esc(m.description)}"><link rel="canonical" href="${esc(m.url)}">`+
 m.alternates.map(x=>`<link rel="alternate" hreflang="${esc(x.language)}" href="${esc(x.url)}">`).join('')+
 `<meta property="og:type" content="book"><meta property="og:title" content="${esc(m.title)}"><meta property="og:description" content="${esc(m.description)}"><meta property="og:url" content="${esc(m.url)}">`+
 (m.cover?`<meta property="og:image" content="${esc(m.cover)}">`:'')+
 `<meta name="twitter:card" content="summary_large_image"><script type="application/ld+json" data-publication-book>${JSON.stringify(m.schema).replace(/</g,'\\u003c')}</script>`;
}
export function applyBookPublicationMetadata(book,locale,cover){
 const m=bookPublicationMetadata(book,locale,{editionSpecific:new URL(location.href).searchParams.has('locale'),cover});if(!m)return;
 document.head.querySelectorAll('title,meta[name="description"],link[rel="canonical"],link[rel="alternate"][hreflang],meta[property^="og:"],meta[name="twitter:card"],script[data-pis-book-schema],script[data-publication-book]').forEach(x=>x.remove());
 document.head.insertAdjacentHTML('beforeend',publicationHead(m));
 document.documentElement.dataset.publicationEdition=m.edition.editionId;
}
