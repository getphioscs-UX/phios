// Trust anchor for the existing Institution public registry. Not a second registry or an admission API.
export const INSTITUTION_PUBLIC_REGISTRY_PATH='/data/institution/public-network.json';
export const INSTITUTION_PUBLIC_REGISTRY_SHA256='548ad3ee59bf821c3d8880d5c5f8c90f2606784ba902110c7121ad864433c712';
export const INSTITUTION_ARTICLE_MANIFEST_SHA256='02b3f206728979a91da516ee2a932d7952c8113539e4a1fbffb56424511f7983';
export const institutionDigest=async value=>[...new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(JSON.stringify(value))))].map(x=>x.toString(16).padStart(2,'0')).join('');
const privatePath=/__institution_review|private-inputs|private-receptions|(?:^|[\s"'])[A-Z]:[\\/]|file:\/\/|\/content\/world\/world-country-public-evidence-r[12]-/i;
const publicURL=value=>{try{const u=new URL(value);return u.protocol==='https:'&&!u.username&&!u.password&&!/^(?:localhost|127\.|0\.0\.0\.0)/.test(u.hostname)}catch{return false}};
const unique=(rows,key)=>rows.every(x=>typeof x?.[key]==='string'&&x[key].length>0)&&new Set(rows.map(x=>x[key])).size===rows.length;
export async function admittedInstitutionNetwork(value){
 try{
  if(!value||value.privateReview!==false||value.publicationStatus!=='PUBLIC_ADMITTED_ORIGINAL_RESEARCH')return false;
  for(const k of ['nodes','edges','sources','articles','figureIndex'])if(!Array.isArray(value[k]))return false;
  if(!value.nodes.length||!value.sources.length||value.privateReviewRoot||value.accessBoundary)return false;
  if(!unique(value.nodes,'id')||!unique(value.edges,'edgeId')||!unique(value.sources,'sourceId')||!unique(value.articles,'id')||!unique(value.figureIndex,'id'))return false;
  const raw=JSON.stringify(value);if(raw.length>12000000||privatePath.test(raw))return false;
  if(await institutionDigest(value)!==INSTITUTION_PUBLIC_REGISTRY_SHA256)return false;
  const authorities=new Set(value.admission?.authorityRefs||[]),approved=x=>x.publication?.status==='PUBLIC_APPROVED'&&authorities.has(x.publication.authorityRef);
  for(const k of ['nodes','edges','sources','articles','figureIndex'])if(!value[k].every(approved))return false;
  const ids=new Set(value.nodes.map(n=>n.id)),sources=new Set(value.sources.map(s=>s.sourceId)),edgeIds=new Set(value.edges.map(e=>e.edgeId)),articleIds=new Set(value.articles.map(a=>a.id));
  if(value.sources.some(s=>!publicURL(s.url)))return false;
  if(value.nodes.some(n=>!n.sourceIds?.length||n.sourceIds.some(id=>!sources.has(id))))return false;
  if(value.edges.some(e=>!ids.has(e.subjectId)||!ids.has(e.objectId)||!e.predicate||!e.evidence?.length||e.evidence.some(x=>!sources.has(x.sourceId)||typeof x.locator!=='string'||!x.locator.trim())))return false;
  if(value.articles.some(a=>a.nodeIds?.some(id=>!ids.has(id))||a.sourceIds?.some(id=>!sources.has(id))||(!a.readingEndpoint&&!/^\/articles\/[a-zA-Z0-9_-]+$/.test(a.href||''))||(a.readingEndpoint&&!/^\/content\/knowledge\/public\/visual-articles\/\{locale\}\/[a-zA-Z0-9_-]+\.json$/.test(a.readingEndpoint))))return false;
  if(value.figureIndex.some(f=>!publicURL(f.url)||!f.url.startsWith('https://pub-1967bc5812ee4164b19a806fb1427021.r2.dev/images/institution/')||!f.assetId||!/^[a-f0-9]{64}$/.test(f.sha256)||f.nodeIds.some(id=>!ids.has(id))||f.edgeIds.some(id=>!edgeIds.has(id))||f.articleIds.some(id=>!articleIds.has(id))||f.sourceIds.some(id=>!sources.has(id))))return false;
  return true;
 }catch{return false}
}
export async function admittedInstitutionDocument(doc,row,locale){
 if(!row||!['en','zh-Hans'].includes(locale)||doc?.locale!==locale||doc?.slug!==row.slug||doc?.nodeCode!==row.nodeCode||doc?.publicationStatus!=='published'||doc?.reviewStatus!=='approved'||privatePath.test(JSON.stringify(doc)))return false;
 return !!row.documentHashes?.[locale]&&await institutionDigest(doc)===row.documentHashes[locale];
}
export const institutionArticleRow=row=>row?.publicationScope==='INSTITUTION_INDEPENDENT_RESEARCH'||String(row?.nodeCode||'').startsWith('ART-INSTITUTION-');
export async function admittedInstitutionArticleManifest(manifest){return !!manifest&&await institutionDigest(manifest)===INSTITUTION_ARTICLE_MANIFEST_SHA256;}
export async function admittedInstitutionPublishedArticle(manifest,row,doc,locale){
 if(!institutionArticleRow(row)||row.publicationScope!=='INSTITUTION_INDEPENDENT_RESEARCH'||row.authorityPath!==INSTITUTION_PUBLIC_REGISTRY_PATH||!await admittedInstitutionArticleManifest(manifest))return false;
 const registered=manifest.records?.find(x=>x.slug===row.slug&&x.locale===locale);
 if(!registered||JSON.stringify(registered)!==JSON.stringify(row)||doc?.locale!==locale||doc?.slug!==row.slug||doc?.nodeCode!==row.nodeCode||doc?.publicationScope!==row.publicationScope||doc?.publicationStatus!=='published'||doc?.reviewStatus!=='approved'||privatePath.test(JSON.stringify(doc)))return false;
 return await institutionDigest(doc)===row.documentDigest;
}
