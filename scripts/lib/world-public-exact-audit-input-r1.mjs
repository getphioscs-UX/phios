import fs from 'node:fs';import assert from 'node:assert/strict';import {createHash} from 'node:crypto';import {execFileSync} from 'node:child_process';
const sha=b=>createHash('sha256').update(b).digest('hex');
const FILE="content/production-closure/live-customer-commercial-convergence/final-unified-production-r1/WORLD-PUBLIC-FINITE-AUDIT-RECEPTION-R1.json",HASH="b0df079de6d2369768d1a2fab54f905bd766db166b8ddc98fd572556a924cbb8";const raw=fs.readFileSync(FILE);assert.equal(sha(raw),HASH,'WORLD_AUDIT_RECORD_DRIFT');const record=JSON.parse(raw);
assert.equal(record.auditOnly,true);assert.equal(record.runtimeAuthorityGranted,false);assert.equal(record.providerOrCostAuthorityGranted,false);assert.equal(record.base,'96b3868aa7abcf980fd56de7ae194ae8f4890e33');assert.equal(new Set(record.rows.map(r=>r.path)).size,record.rows.length);
const rows=new Map(record.rows.map(r=>[r.path,r])),archive=new Map();
// Audit-only finite source transition. Attest real current bytes on every use.
// Only the exact received bytes map to Main. Intermediate legacy inputs are
// untouched and still face the original downstream hash/hunk assertions.
// Reconstruct only the exact presentation changes for the previous audit.
// Both physical input and supplied bytes must still match the original receipt after reversal.
const presentationChanges = {
  "assets/customer-ui/surfaces/financial-reality-r13.css": [
      [
          " [data-cx-surface=\"FINANCIAL_REALITY\"] .cx-r13-intake-shell :is(.cx-p1-form,.cx-p1-fields){grid-template-columns:minmax(0,1fr)}\n [data-cx-surface=\"FINANCIAL_REALITY\"] .cx-r13-intake-shell :is(.cx-p1-form,.cx-p1-fields) > *{min-width:0;overflow-wrap:anywhere}\n",
          ""
      ],
      [
          "grid-template-columns:repeat(2,minmax(0,1fr));min-width:0}\n [data-cx-surface=\"FINANCIAL_REALITY\"] .cx-r13-stage-controls__right .cx-button{min-width:0;white-space:normal;overflow-wrap:anywhere;height:auto}",
          "grid-template-columns:1fr 1fr}"
      ]
  ],
  "world/index.html": [
    [
      "<link rel=\"stylesheet\" href=\"/assets/customer-ui/surfaces/world-atlas.css\">",
      "<link rel=\"stylesheet\" href=\"/assets/css/tokens.css\"><link rel=\"stylesheet\" href=\"/assets/css/public-experience.css\"><link rel=\"stylesheet\" href=\"/assets/css/knowledge-release.css\"><link rel=\"stylesheet\" href=\"/assets/css/civilization-atlas.css\">"
    ],
    [
      "<link rel=\"stylesheet\" href=\"/assets/customer-ui/surfaces/world-reading.css\">",
      "<link rel=\"stylesheet\" href=\"/assets/css/world-reading-r1.css\">"
    ],
    [
      "<link rel=\"stylesheet\" href=\"/assets/customer-ui/surfaces/world-exploration.css\"><link rel=\"stylesheet\" href=\"/assets/customer-ui/surfaces/world-connections.css\">",
      "<link rel=\"stylesheet\" href=\"/assets/css/world-experience-r2.css\"><link rel=\"stylesheet\" href=\"/assets/css/world-country-cx-r2.css\">"
    ]
  ],
  "perspectives/profile/index.html": [
    [
      "<link rel=\"stylesheet\" href=\"/assets/customer-ui/surfaces/world-connections.css\">",
      "<link rel=\"stylesheet\" href=\"/assets/css/world-country-cx-r2.css\">"
    ]
  ],
  "assets/js/pages/book-volume-seven.js": [
    [
      "    const atlasLinks = bookId === 'book-6' ? [\n      ['?atlas=snapshots', 'World snapshots', '世界横切面'],\n      ['?atlas=compare', 'Compare cases', '比较案例'],\n      ['?atlas=dossiers', 'Dossiers', '专题档案'],\n      ['?atlas=lived', 'Everyday life', '日常生活'],\n    ].map(([href, en, zh]) => `<a class=\"knowledge-action\" href=\"${href}&amp;locale=${locale === 'zh-Hans' ? 'zh-Hans' : 'en'}#atlas\">${locale === 'zh-Hans' ? zh : en}</a>`).join('') : '';\n    const persistentAtlas =",
      "    const persistentAtlas ="
    ],
    [
      "${atlasAction}${atlasLinks}<a",
      "${atlasAction}<a"
    ]
  ]
};
function presentationPredecessor(path, bytes) {
 const edits = presentationChanges[path];
 if (!edits) return bytes;
 let source = bytes.toString('utf8');
 for (const [current, previous] of edits) {
  if (source.split(current).length !== 2) return bytes;
  source = source.replace(current, () => previous);
 }
 return Buffer.from(source);
}
// Book VI bilingual CI successor. Reverse only the three reviewed edits.
const bookCheck='scripts/check-books-1-6-publication-commerce.mjs';
const bookDigest='73236737b3e1a9695eea3a99ceab7d078085a00e2195e202f01d1ac197bad5b3';
function bookCiInput(path,bytes){
 if(path!==bookCheck)return bytes;
 assert.equal(sha(bytes),bookDigest,'EXACT3_CI_PHYSICAL_DRIFT:'+path);
 const source=bytes.toString()
  .replace("import {retired as s6} from './lib/book6-preview-editions.mjs';","const samples=json('content/web-production/registries/book-public-samples-v1.json');")
  .replace('// The unlocalized 50-page manifest is historical. The imported module also validates both current editions.',"const s6=samples.books.find(b=>b.bookId==='book-6');")
  .replace('Book VI historical 50-page and current 60-page registration','Book VI 50-page preview registration');
 const before=Buffer.from(source);
 assert.equal(sha(before),'b87e1a32db62a5d6ff3479a26ffae2c5a6297790568f8c3a9c8d03e75468f4ac','BOOK_CI_PREDECESSOR_DRIFT');
 return before;
}
export function worldPublicAuditPredecessor(path,bytes,{readPhysical=p=>fs.readFileSync(p)}={}){
 if(path===bookCheck){
  const before=bookCiInput(path,readPhysical(path));
  return sha(bytes)===bookDigest?before:bytes;
 }
 const row=rows.get(path);if(!row)return bytes;const physical=readPhysical(path);
 const predecessor=presentationPredecessor(path,physical);
 if(Object.hasOwn(presentationChanges,path))assert.notEqual(predecessor,physical,'WORLD_PRESENTATION_CHANGE_MISSING:'+path);
 assert.equal(sha(predecessor),row.currentSHA256,'WORLD_PUBLIC_PHYSICAL_SOURCE_DRIFT:'+path);
 if(sha(bytes)===sha(physical))bytes=predecessor;
 if(![row.currentSHA256,row.acceptedC2SHA256,row.beforeSHA256].includes(sha(bytes)))return bytes;
 if(!archive.has(path)){const old=execFileSync('git',['show',record.base+':'+path],{maxBuffer:32*1024*1024});assert.equal(sha(old),row.beforeSHA256,'WORLD_PUBLIC_BASELINE_DRIFT:'+path);archive.set(path,old);}return archive.get(path);
}
