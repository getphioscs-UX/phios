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
const exactObjects=new Map();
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
// WS-08: only these exact post-PR33 bytes may enter the previous World audit.
// The existing row.currentSHA256 comparison still authenticates the prior bytes.
const academySuccessors=new Map(Object.entries({
  "assets/customer-ui/js/surfaces/academy-video-catalog-r1.js": "7851c60cafbd99b59ca5e0e0475394e0ec09cd2474aa14b9120d8743faf12d51",
  "content/academy/academy-learning-runtime/registries/video-catalog-presentation-v1.json": "0addf22265d3c16417e7deb6b02b4be61a44153c1aa5fb727dcd0945a825bc2b",
  "scripts/lib/home-books-cx-exact-source-reception-r1.mjs": "4713604551196b04cd0b9d9e571630411d2c937f096ef9a4777047a089a7a4a7"
}));
const academyArchive=new Map();
function academyPhysical(path,physical){
 const expected=academySuccessors.get(path);
 if(!expected)return physical;
 assert.equal(sha(physical),expected,'ACADEMY_R3_PHYSICAL_DRIFT:'+path);
 if(!academyArchive.has(path))academyArchive.set(path,exactObject('9a14314485d876d7d5a07b950dcf68f5afb35775:'+path));
 return academyArchive.get(path);
}
// Fixed runtime identities, ordered as WS-08 R3, WS-09 RA-2 and WS-09 RA-3A.
// 2b9adb1c88efe9e6f671f71aa7fd1f11258bea2e
// fc64793b0e0c2b2502c4727a475ef20f284eb587
// 6d1adc719a22a7d1ee9c9f648cc11173f7fc3fca
// Only the four paths with frozen CX or Four-perspective inputs are projected.
const realityPins=new Map([
 ['assets/customer-ui/js/account-session-signal.js',[
  'bc95432e02a286e59f49d26198c5be51620914c6214ef35e505cc8ff2873ce84',
  'bc95432e02a286e59f49d26198c5be51620914c6214ef35e505cc8ff2873ce84',
  '5bcd847f3b7164852d8f370734290117ac85c2343e5b1f143202616c09db21a7'
 ]],
 ['assets/customer-ui/js/navigation-handoff.js',[
  '5c6bdf3e072825f3b7988a31fc40b9a5b9e19791fa8e92478d946b0a07b2a5ba',
  '5c6bdf3e072825f3b7988a31fc40b9a5b9e19791fa8e92478d946b0a07b2a5ba',
  'f8cc94d9a7fef02725b7a376a2a011de61951ad63d71429ae87a021b1838c8c3'
 ]],
 ['assets/customer-ui/js/surfaces/account-auth.js',[
  'd289c8e26e841373e92787e6104702fe1238d716c14ddddd247c245c23b6ee06',
  'd289c8e26e841373e92787e6104702fe1238d716c14ddddd247c245c23b6ee06',
  'a00c3f0a7378e4a84ff2b42b0e8ee5507e1438618e092456f64878a8e453354b'
 ]],
 ['assets/customer-ui/js/surfaces/my-reality.js',[
  'eccfedcb2904d9c33e8daf9f94cb73d512af694b5114e64d4a385d0fa60ba0cf',
  '6a0f627b71ce4b7d8c8257895fedf4d38f7890efa59cebf3798b60fbf371a648',
  '3eaeb8ccd0538757f88f1cb73e1f827707badf188aea32c5b2fd1dce47e6fb6b'
 ]],
 ['assets/customer-ui/js/surfaces/runtime-ui.js',[
  '2bd62168a6ac10432f02aeec307e9fcc64a02bbdf3f1632a4218bac9be921f6e',
  '2bd62168a6ac10432f02aeec307e9fcc64a02bbdf3f1632a4218bac9be921f6e',
  'fd44facaf75be2836ba8a0f37a8c88af4647c36c4b79f52524e0f9c83aa205a8'
 ]],
 ['assets/customer-ui/js/surfaces/self-source-picker-r1.js',[
  'c0596655946306f8d3ae3c506eaafd70cacb0e3f888b6dcf13a517d39f468d9f',
  '46a1eeda60147f144bfb0b951675259ac1aa5817226233c2664aa07f0d413d1a',
  'faf00c0aca17de4b46faeb7c12102c9f1b668f412979c47c13eb3eca332c6f40'
 ]],
 ['assets/customer-ui/js/surfaces/subject-workspace-r1.js',[
  '766e30608a00fbb1435340a0597df58e282de0dfcc604519f5166938e7e41978',
  '4127279c646752a89ffff773d1e13465f755083bc47dcf8315296b4478e8747a',
  '797d7debbfc2c81e73b4f7ba67952ea81ce81f62eed4bac3922a868980a1c1df'
 ]],
 ['functions/account/oidc-auth.js',[
  '5b8a676f707b7ffbbd15af10d09ea9df6b3918d8d9823747a1725c593b3703db',
  '5b8a676f707b7ffbbd15af10d09ea9df6b3918d8d9823747a1725c593b3703db',
  'c95597be323c22327e651bc842de7a7e7414ced0e86098d238b27bfa353f0ed3'
 ]],
 ['functions/api/_middleware.js',[
  '29d2fed9f0b115929db13d9c4f6bf32bd61b21c44bb3288ee45a8c8df36d84b0',
  '29d2fed9f0b115929db13d9c4f6bf32bd61b21c44bb3288ee45a8c8df36d84b0',
  '4355ebf1d74e4cf250db05483a16ff0e80726b1ac7002dfdef64744cf159f512'
 ]]
]);
const realityFrozen=new Set([
 // R5 predates the RA-3A login signal. Require the full nine-file physical
 // set and the original Main digest in realityAuditInput before replay.
 'assets/customer-ui/js/surfaces/account-auth.js',
 'assets/customer-ui/js/navigation-handoff.js',
 'assets/customer-ui/js/surfaces/my-reality.js',
 'assets/customer-ui/js/surfaces/subject-workspace-r1.js',
 'functions/account/oidc-auth.js'
]);
const realityAnchor='assets/customer-ui/js/surfaces/my-reality.js';
const priorReality=new Map();
function realityAuditInput(path,bytes,readPhysical){
 const anchor=sha(readPhysical(realityAnchor));
 const revision=realityPins.get(realityAnchor).indexOf(anchor);
 assert.notEqual(revision,-1,'REALITY_PHYSICAL_DRIFT:'+realityAnchor);
 for(const [file,pins] of realityPins){
  if(file===realityAnchor)continue;
  assert.equal(sha(readPhysical(file)),pins[revision],
   (file===path?'REALITY_PHYSICAL_DRIFT:':'REALITY_SET_DRIFT:')+file);
 }
 const versions=realityPins.get(path);
 const digest=sha(bytes);
 // Unknown inputs remain unchanged for downstream hash refusal. A recognized
 // successor must always have the corresponding physical files on disk.
 if(digest===versions[0]||!versions.includes(digest))return bytes;
 assert.equal(digest,versions[revision],'REALITY_UNBACKED_SUCCESSOR:'+path);
 if(!realityFrozen.has(path))return bytes;
 if(!priorReality.has(path)){
  const prior=exactObject('9a14314485d876d7d5a07b950dcf68f5afb35775:'+path);
  assert.equal(sha(prior),versions[0],'REALITY_ORIGINAL_DRIFT:'+path);
  priorReality.set(path,prior);
 }
 return Buffer.from(priorReality.get(path));
}
// Owner Six Perspectives Integrated CX R2 · 2062d95db4c5e989f299f5e32c475e006e3d13901efa8b506b346df04f22b93a
// Reconstruct the exact earlier presentation only for historical checks.
// Refuse any other physical revision, including a partial rollback.
const perspectivePins=new Map([
 [
  "assets/customer-ui/js/six-perspectives-cx-r2.js",
  [
   "ef4f16b4600d8b7fa485380b530a2f800e93efc60e3a90057f053434e306aa81",
   "838ab5c3b1cb95ca484a1ef210223c14b17ef4880cba837d5a2b96bdb6beb44f"
  ]
 ],
 [
  "assets/customer-ui/js/surfaces/home-cx-r2.js",
  [
   "39e591c8b428fc5c958ae197a84ba031bfb69d15d81e2e1511e58ae12df3a0a7",
   "9047cf1b31c2df64ed441437b15fdf5ed6139f902d7fad4f1869147abff3fd1b"
  ]
 ],
 [
  "assets/customer-ui/js/surfaces/my-reality.js",
  [
   "eccfedcb2904d9c33e8daf9f94cb73d512af694b5114e64d4a385d0fa60ba0cf",
   "6dfc8abc866e43cafa9f8c7991de24a91195aaf1405bceb3d407287bb39216a0"
  ]
 ]
]);
// R3 records are exact successors of the frozen local checkout inputs.
const closurePins=new Map([
 [
  "functions/pws/commercial/stripe-product-registry.js",
  [
   "c66f3b5b69d0bbb615876768fdef20314831a3e85cb167ae34adb8b955cd6aeb",
   "2ab7835865d6f95092b85d6aab91094e39561d8b499b213736baf67f298980b5"
  ]
 ],
 [
  "functions/commerce/report-presentation.js",
  [
   "56912900a8dc3ecb62f3a51aea44af73c41a82363550b8bc15cba9c31376e067",
   "8613c71ccaeabe9f7e99c7a39c2b16e4833e2954a918919559cbfd5a4e5c30e5"
  ]
 ]
]);
const perspectiveOriginals=new Map();
const commercialReception=new Map([
 [
  "assets/customer-ui/js/surfaces/commerce-account.js",
  [
   "d04a9a0233783b14c1293c57bd9114a0d26b5c0c0bf87fcf9ec18f83f1099721",
   "82936e160ba4c8f55bb06bb0349dce660a6b399d8643dae6d8348d83ccd9e701"
  ]
 ],
 [
  "config/reports/zero-cost-check-commands.json",
  [
   "e9065b2d8e15aed80a9aa99c1746658c5961793a299ed83d842afd9974ae67b0",
   "99fad99b116d624b680789f5c09f059f846e51cc96d3534920b49220d2254932"
  ]
 ],
 [
  "functions/_lib/isolated-commerce-checkout-scope-r1.js",
  [
   "e6f539eaa6ef317c60c5bce5a98bb24ec114fa0e03f5ebe17d9f5f904dea1260",
   "c4a7e986bf5d53a7289e35f1c944060d6f769c01abb1f11d7ecbea4e5e0acf69"
  ]
 ],
 [
  "functions/_lib/isolated-stripe-webhook-scope-r1.js",
  [
   "dc1155c5e0dfde8471919296ff22ce4bb22232248125a061b7f78063edcd664a",
   "c828292abb2dcf26270634b75e21277b86ca589028f4e8fc3b07e2454a5968bc"
  ]
 ],
 [
  "functions/api/customer-financial-reality.js",
  [
   "5a2897c7c42eb47500b6a0f0259698e37aa0b4c7e0e7bdfff65305bd297826c2",
   "f9af097d074fa1004524d2f4ae60fcc78992d993b6eddfb17c560c803fe8a941"
  ]
 ],
 [
  "functions/commerce/commerce-environment.js",
  [
   "86dabc13608e998c5b83a989e44b5c2ccc787865689f7bf821d02562484a5e90",
   "f10c10bfd982cb0b938713c049d3a198de1593973dfc9b83084d1c1bd409bbf0"
  ]
 ],
 [
  "functions/commerce/commerce-stripe-api.js",
  [
   "be473fa689c3dc33cac67ffc8a98043f6c717a0cdac255238de8b1cc5d6464e9",
   "3847f18bd251d3c69e169a2610c0d8e038d8c5bde4c5c226ec01dc1991e4f65d"
  ]
 ],
 [
  "functions/commerce/commerce-stripe-events.js",
  [
   "d9044e062d120112d6b67c51684f4fe13853aa212da1c3c8712d486e1c30ee56",
   "aeb1ad60c3cb2f10599c7e914ffe6a495b67c95a075b4aedea7c8e24920bdae4"
  ]
 ],
 [
  "functions/commerce/stripe-client.js",
  [
   "c31349b8682cc0154e753ecfe678a4f77ce910005e65da4adf030e8764742313",
   "9a5369e0d17d747cd1ee4db41a59e790de2bc5356ed9fd9bd82d9092c8a78901"
  ]
 ],
 [
  "functions/personal-reading/continuity/continuity-quota-d1.js",
  [
   "103717bcdc552c21ac3a7f2e14bec838563feabb7f250afb8361ee9c1fab4d49",
   "977dcfba00e66b98fd10fe9de619d18f403c3b88ed21ef5e36baa5e168414c4f"
  ]
 ],
 [
  "functions/pws/commercial/commerce-economics-policy.js",
  [
   "011a4942d5e72c4ff73119e9edfd0904c847ffa15de75e4d746ff477aaba9a04",
   "5371dad076b08a7098ec4427d6407101de59a59bf2399ee946d9cd1cfcbcf06e"
  ]
 ],
 [
  "scripts/lib/home-books-cx-exact-source-reception-r1.mjs",
  [
   "4713604551196b04cd0b9d9e571630411d2c937f096ef9a4777047a089a7a4a7",
   "f6d9427d472c64f9fe8e0474d40a0fcc20affbab631ebad68812122f5b4c597e"
  ]
 ]
]);
// Immutable Git objects only. Always re-read physical candidates and
// give callers a fresh buffer so mutation tests cannot contaminate later checks.

function exactObject(ref){
 assert.match(ref,/^[0-9a-f]{40}:/);
 if(!exactObjects.has(ref))exactObjects.set(ref,execFileSync('git',['show',ref]));
 return Buffer.from(exactObjects.get(ref));
}
const webhookSuccessors=new Map([
  [
    "functions/_lib/isolated-stripe-webhook-scope-r1.js",
    "e8939b8a7bca260d38ba3c332aa42e6978f805106fc16c4e9646bd97d4134fd5"
  ],
  [
    "functions/commerce/commerce-stripe-events.js",
    "ecb2690d6de5a9b73a53d8fd89aab86847c5b0f92cc182432e09fe5e75e30223"
  ]
]);
function perspectivePrior(file,input){
 if(file==='functions/_lib/isolated-commerce-checkout-scope-r1.js'){
  assert.equal(sha(input),'64521e272de02f3758b71c14031e653f622339722d7cbdd8790a8ce905aa06dc','QA_FIXED_PRICE_SCOPE_DRIFT:'+file);
  input=exactObject('42d2885f017274be7d7568963a4bb65de87855c2:'+file);
 }
 if(webhookSuccessors.has(file)){
  assert.equal(sha(input),webhookSuccessors.get(file),'WEBHOOK_CURRENCY_SOURCE_DRIFT:'+file);
  input=exactObject('cc1c91ab5169d709a9298c741021be0b33e06d14:'+file);
 }
 if(file==='functions/financial/holistic-planning-product/factual-report-job.js'){
  assert.equal(sha(input),'91dab6dd34283040adf68b01e90af68453452ca14ff7034c189a52387d565286','WS02_JOB_DRIFT');
  assert.deepEqual(input,exactObject('49d6928890eec6b6e358525e5aabd3066854d64e:'+file));
  return exactObject('9a14314485d876d7d5a07b950dcf68f5afb35775:'+file);
 }
 if(file==='config/reports/zero-cost-check-commands.json'){
  assert.equal(sha(input),'f95e9f23bcf7349008ea18ff1d018fd481187f9817e02a03f82ad40f2f8117f9','RMO_ROUTE_DRIFT');
  input=Buffer.from(input.toString('utf8').replace('node scripts/check-rmo-w0-w4-reality-foundation-r94.mjs','node scripts/check-rmo-w0-w4-reality-foundation.mjs'));
  assert.equal(sha(input),'2b91c5749c41885e2d73da15ba96bcd6a86173ef99ee23f9de74ff77bc619875','READING_ROUTE_DRIFT');
  input=exactObject('4e1c1e0cee52eeea05e6256c2a1b09292e681739:'+file);
 }
 if(commercialReception.has(file)){
  const [before,current]=commercialReception.get(file);
  assert.equal(sha(input),current,'R3_COMMERCIAL_PHYSICAL_DRIFT:'+file);
  const prior=exactObject('ea0fdf52a15b37fedaf672d889c5cdc0c274f9a1:'+file);
  assert.equal(sha(prior),before,'R3_COMMERCIAL_PRIOR_DRIFT:'+file);
  return prior;
 }
 if(file===realityAnchor){
  assert.equal(sha(input),'b0ea96dc25f7efb51e4f8ee13541face73e8b923d9916f063bc7c4ac394de4f2','R4_REALITY_SOURCE_DRIFT');
  input=exactObject('da796611ce900a27130f8f99744e85a474f9cddd:'+file);
  assert.equal(sha(input),'4ef91c7b7e479c0f8b053fffd69f22a6510c971a347cbf00bf0d2b11129db2a4','REALITY_PHYSICAL_DRIFT:'+file);
  const controller=input.subarray(0,32459);
  assert.equal(sha(controller),realityPins.get(file)[2],'REALITY_PHYSICAL_DRIFT:'+file);
  if(!perspectiveOriginals.has(file)){
   const previous=exactObject('84bbf8b65ae8418e5b6394e463346165f19660f8:'+file);
   assert.equal(sha(previous),perspectivePins.get(file)[1]);
   perspectiveOriginals.set(file,previous);
  }
  const previous=perspectiveOriginals.get(file);
  assert.equal(sha(previous),perspectivePins.get(file)[1]);
  assert.deepEqual(input.subarray(controller.length),previous.subarray(30859));
  return controller;
 }
 if(file==='functions/pws/commercial/stripe-product-registry.js'){
  assert.equal(sha(input),'79983552b2f44a8119a934a9ab368842ce455b1d377d63b1220579625ff7173a','COMMERCIAL_ACCEPTANCE_DRIFT');
  const prior=exactObject('f21202d41b72f6aac27035c713f08ff67bb7e732:'+file);
  assert.equal(sha(prior),'33ab66cbf9f7e6a58ce38ca76bb2d50b76523dc67332c5ce5b1a6cfa0105ae3f');
  input=exactObject('ea0fdf52a15b37fedaf672d889c5cdc0c274f9a1:'+file);
 }
 if(file==='assets/customer-ui/js/six-perspectives-cx-r2.js'){
  assert.equal(sha(input),'0c98f868633fae1acf6e8887e54cb647da718b687c285af3338cb3729e0084bc','INTEGRATED_PERSPECTIVE_DRIFT:'+file);
  const baseline=exactObject('b955019c939aeacf575dece9cf1caa092bf8c18f:'+file);
  assert.equal(sha(baseline),perspectivePins.get(file)[1],'INTEGRATED_PERSPECTIVE_BASE_DRIFT:'+file);
  input=baseline;
 }
 const pins=perspectivePins.get(file)||closurePins.get(file);
 if(!pins)return input;
 assert.equal(sha(input),pins[1],(file===realityAnchor?'REALITY_PHYSICAL_DRIFT:':'INTEGRATED_PERSPECTIVE_DRIFT:')+file);
 if(!perspectiveOriginals.has(file)){
  const old=execFileSync('git',['show',(closurePins.has(file)?'84bbf8b65ae8418e5b6394e463346165f19660f8':'2628da71f7782c09dd2f2bf34ce916100ee6f921')+':'+file]);
  assert.equal(sha(old),pins[0],'INTEGRATED_PERSPECTIVE_BASE_DRIFT:'+file);
  perspectiveOriginals.set(file,old);
 }
 return Buffer.from(perspectiveOriginals.get(file));
}
// R3.2.1 audit inputs only. Check the physical version even when the caller
// supplies a historical buffer. Never translate an unrecognised input.
const baseline = '9a14314485d876d7d5a07b950dcf68f5afb35775';
const approved = '9f1970f17ba6580fdad16acc398e577297daefbd';
const postPr26Pins = new Map([
  ['assets/js/knowledge/eight-volume-summary-catalog.js', {
    before: '494748d74b760b9daf617f7805f3c07fab494b5b14a11b2a8bb10f98b06d9feb',
    after:  '67f9b50172bded33ce94263daf0f9902a40e8ef33b2ff46f1cd62b00d01939a3'
  }],
  ['scripts/check-pds-w0-current.mjs', {
    before: 'c55f72ac8cd5446a7346d3a1eab3f2af554dfb190bae02695171156f264411af',
    after:  '5c52f47312b8171a8970dc792f284f0bedbcfd9df5cf6f741fbe2beb2d5be975'
  }],
  ['assets/js/knowledge/book-public-samples.js', {
    before: 'cb47b36bfe01420cff7ca5b371527a7cff76999b357166ba7c599d5cf2606d8b',
    after:  '4d3691fea207992572113b46b31940465973c3f7321c4907c6904e33c0b6f3e9'
  }]
]);
const memberQualitySuccessors=new Map([
 ["functions/_lib/isolated-stripe-webhook-scope-r1.js",["e8939b8a7bca260d38ba3c332aa42e6978f805106fc16c4e9646bd97d4134fd5","636e69ec738994e91102c312f9bc349d4997b45623cab8258ae164fdb2b68ede"]],
 ["functions/_lib/isolated-commerce-checkout-scope-r1.js",["64521e272de02f3758b71c14031e653f622339722d7cbdd8790a8ce905aa06dc","8f6fd2f348b39487b9a589eb1a01a6e23414f448d5cc9647759b1059cd67e4f4"]],
 ["functions/personal-reading/continuity/membership-storage-contract.js",["213ce77f30040729eb353655a2c11013fc5da2b359b72124693884eeb38d90e6","d67e54f134eff833239ff26ae72f0673e318b4b71a2948b8ec1e96f185339c81"]],
  [
    "functions/personal-reading/continuity/membership-short-delivery-qa.js",
    [
      "cc35000705c6429f216d9341bbcfcb8b5a98d9b930102d5bcca6bb80927a0f1c",
      "05fa82391d8a44e06c7978edef467b15442f56cd87702ef3126d0082f88695b3"
    ]
  ],
  [
    "functions/personal-reading/continuity/membership-auto-delivery-candidate.js",
    [
      "02cf56d152c5f9c29fecc8af6bf63ab4e4245af8efc9c8a809a0a0c34d270035",
      "b775ebe6f15e63ba61c1830656c8de8d237ea7d4dff815e0f2b4a7fbacfbe429"
    ]
  ]
]);
const discoveryPins = new Map([
  ["scripts/check-homepage-r5.mjs",["df09cae8e3097d467ec7f0f9b180b52c99c5a3919bd410ba688d4884817677ae","c87c76558228bd7db364cc58b1b55879be39f6047501e8685a6a68d5834d47ac"]],
  [
    "assets/customer-ui/js/navigation.js",
    [
      "e63b4341ad173ba634860f808d932ecf29feae505d632219c36ded5b83677ad5",
      "e71dc5988a7ffed3b686b77a66059aa028b295c7cc3068662d6d4effe9ed1739"
    ]
  ],
  [
    "assets/customer-ui/js/shell.js",
    [
      "0f23a6dceacdba107fc6f89862c07c7f37eb7d0adb094471f7200dca2f1958d5",
      "15cf5676830ee43e594b5db8c28032a4f9b2ada922b0c0f10131d0e1512c708d"
    ]
  ],
  [
    "assets/js/public-shell.js",
    [
      "caf32d7b136b5434517c1187056d54f4a21f2a0075ac54c2be1286b524f68733",
      "6c9ccd50af0fe7fdf12816310be929fdd5a51feac63210a33be585f6eedb0748"
    ]
  ],
  [
    "assets/customer-ui/js/surfaces/knowledge.js",
    [
      "0c1323ae3027888199798fe84330f2fb5a20ae1a25a2c946bf5265d46ea93e29",
      "b5a6a4f272ead3226ecec1e2f4877729a94c26498ecdc7a9f2cf0efd7d844694"
    ]
  ]
]);
export function worldPublicAuditPredecessor(path,bytes,{readPhysical=p=>fs.readFileSync(p)}={}){
 // Only the PR 35 runner timeout changed. Continue through the original World audit.
 if(path==='.github/workflows/ptrc-validation.yml'){
  const successor='b465a66422980898aa324f4db3a4ee387e7e52e1f56739188c1c26d2abcc2b17';
  assert.equal(sha(readPhysical(path)),successor,'PTRC_TIMEOUT_PHYSICAL_SOURCE_DRIFT:'+path);
  const prior=exactObject('b955019c939aeacf575dece9cf1caa092bf8c18f:'+path);
  assert.equal(sha(prior),'5aedbf8d42b0edb1a61310ecf13cbe22f113b4b4f40656031d4f520f4edccc45','PTRC_TIMEOUT_BASE_DRIFT:'+path);
  if(sha(bytes)===successor)bytes=prior;
  const physical=readPhysical;
  readPhysical=file=>file===path?prior:physical(file);
 }
 // The scoped visual import is the only change to the previously admitted shell.
 if(path==='assets/customer-ui/js/shell.js'){
  const current='cb9d0d6396416b01989f4a905d7776773e9e8281a2391f914723c6ca39ebe623';
  assert.equal(sha(readPhysical(path)),current,'R8_SHELL_PHYSICAL_SOURCE_DRIFT:'+path);
  const prior=exactObject('7d3f65f529a0fb8ce4b8789ff7053bd3dc6f48f9:'+path);
  assert.equal(sha(prior),'15cf5676830ee43e594b5db8c28032a4f9b2ada922b0c0f10131d0e1512c708d','R8_SHELL_BASE_DRIFT:'+path);
  if(sha(bytes)===current)bytes=prior;
  const reader=readPhysical;
  readPhysical=file=>file===path?prior:reader(file);
 }
 const discovery=discoveryPins.get(path);
 if(discovery){
  const [before,after]=discovery;
  assert.equal(sha(readPhysical(path)),after,'DISCOVERY_PHYSICAL_DRIFT:'+path);
  const prior=exactObject('b955019c939aeacf575dece9cf1caa092bf8c18f:'+path);
  assert.equal(sha(prior),before,'DISCOVERY_BASE_DRIFT:'+path);
  if(sha(bytes)===after)bytes=prior;
  const physical=readPhysical;
  readPhysical=file=>file===path?prior:physical(file);
 }
 if(path==='assets/customer-ui/js/surfaces/account-persons.js'){
  const successor='456117437169f25f9cdeeefc138e61972ee9d01b08d04af4ffae4a2ab71ec5e7';
  assert.equal(sha(readPhysical(path)),successor,'ACCOUNT_EDITOR_PHYSICAL_DRIFT:'+path);
  const prior=exactObject('b955019c939aeacf575dece9cf1caa092bf8c18f:'+path);
  assert.equal(sha(prior),'65079535244307dd1a8864e2973dd900c4ab0fff161437d67d6c94dd6b3532c2','ACCOUNT_EDITOR_PRIOR_DRIFT:'+path);
  if(sha(bytes)===successor)return prior;
 }
 if(realityPins.has(path)){
  const apiPath='functions/api/_middleware.js';
  const successor='d49e5b39f80aee33708c82d2971b8db5dbe5df6ed2776b0747ce091e1d8ccae8';
  assert.equal(sha(readPhysical(apiPath)),successor,(path===apiPath?'REALITY_PHYSICAL_DRIFT:':'REALITY_SET_DRIFT:')+apiPath);
  const prior=exactObject('118c1650c1ce5f2731cff712fc11ba61157100dd:'+apiPath);
  assert.equal(sha(prior),'4355ebf1d74e4cf250db05483a16ff0e80726b1ac7002dfdef64744cf159f512','PUBLIC_WRITE_PRIOR_DRIFT:'+path);
  if(path===apiPath&&sha(bytes)===successor)bytes=prior;
  const physical=readPhysical;
  readPhysical=file=>file===apiPath?prior:physical(file);
 }
 if(path==='functions/personal-reading/continuity/membership-auto-delivery-candidate.js'){
  const successor='953906f8bd08bee93e69b45dc0da1f40df16922fc5ec3e818cffd75a600a4682';
  assert.equal(sha(readPhysical(path)),successor,'MEMBER_CLASSIFICATION_PHYSICAL_DRIFT:'+path);
  const prior=exactObject('b8e1a5fde845ba325e056e8e0098016f846748fc:'+path);
  assert.equal(sha(prior),memberQualitySuccessors.get(path)[1],'MEMBER_CLASSIFICATION_PRIOR_DRIFT:'+path);
  if(sha(bytes)===successor)bytes=prior;
  const physical=readPhysical;
  readPhysical=file=>file===path?prior:physical(file);
 }
 if(memberQualitySuccessors.has(path)){
  const [before,after]=memberQualitySuccessors.get(path);
  assert.equal(sha(readPhysical(path)),after,'MEMBER_QUALITY_PHYSICAL_DRIFT:'+path);
  const previous=exactObject('f11cd214220b25bf2aba982a074590a9033abd6e:'+path);
  assert.equal(sha(previous),before,'MEMBER_QUALITY_PRIOR_DRIFT:'+path);
  if(sha(bytes)===after)bytes=previous;
  const physical=readPhysical;
  readPhysical=file=>file===path?previous:physical(file);
 }
 const pin = postPr26Pins.get(path);
 if (pin) {
  const current = readPhysical(path);
  const drift = 'POST_PR26_PHYSICAL_SOURCE_DRIFT:' + path;
  assert.equal(sha(current), pin.after, drift);
  assert.deepEqual(current, exactObject(approved + ':' + path), drift);
  const previous = exactObject(baseline + ':' + path);
  assert.equal(sha(previous), pin.before, 'POST_PR26_BASELINE_DRIFT:' + path);
  // A supplied copy of Main is a rollback, not evidence of the current version.
  const digest = sha(bytes);
  assert.notEqual(digest, pin.before, drift);
  return digest === pin.after ? previous : bytes;
 }
 // Historical World inputs require both the R3.2 checker and the original source.
 const bookChecks=new Map([
  [
    "scripts/check-eight-volume-successor.mjs",
    [
      "1955f367e1e6810c8fbb9aee3a8d9569899107447760a1a6eb6caf691d2b9c54",
      "bc74a999facd8f2ccc5e8d6ede8c2cb8908d1a321e692648a63bb2fb9cd4f26d"
    ]
  ],
  [
    "scripts/check-books-1-6-publication-commerce.mjs",
    [
      "73236737b3e1a9695eea3a99ceab7d078085a00e2195e202f01d1ac197bad5b3",
      "4550137bd77b733a49810016f784a720a4ca9fa6940bda7417d06479683da2a6"
    ]
  ],
  [
    "scripts/check-commerce-stripe-r1.mjs",
    [
      "77338c8f07e358b070b7e96ea153a1252469af8469c3069e0c6c1e257b92dac5",
      "b443411891d5627dc4dccce0c0660b04458b71694704e5c06072a8c1636760a4"
    ]
  ]
]);
 if(bookChecks.has(path)){
  const [before,after]=bookChecks.get(path);
  const current=readPhysical(path);
  assert.equal(sha(current),after,'R32_BOOK_CHECK_DRIFT:'+path);
  const previous=exactObject('d70c301282c3fcbc967270c87e0cb48e91300e64:'+path);
  assert.equal(sha(previous),before,'R32_BOOK_CHECK_BASE_DRIFT:'+path);
  const reader=readPhysical;
  readPhysical=file=>file===path?previous:reader(file);
  if(sha(bytes)===after)bytes=previous;
 }
 const physicalReader=readPhysical;
 readPhysical=file=>perspectivePrior(file,physicalReader(file));
 if(path==="functions/financial/holistic-planning-product/factual-report-job.js"||perspectivePins.has(path)||closurePins.has(path)||commercialReception.has(path)){
  const prior=readPhysical(path);
  if(sha(bytes)===sha(physicalReader(path)))bytes=prior;
 }
 if(realityPins.has(path))return realityAuditInput(path,bytes,readPhysical);
 if(path===bookCheck){
  const before=bookCiInput(path,readPhysical(path));
  return sha(bytes)===bookDigest?before:bytes;
 }
 const row=rows.get(path);if(!row)return bytes;const physical=readPhysical(path);
 const predecessor=presentationPredecessor(path,academyPhysical(path,physical));
 if(Object.hasOwn(presentationChanges,path))assert.notEqual(predecessor,physical,'WORLD_PRESENTATION_CHANGE_MISSING:'+path);
 assert.equal(sha(predecessor),row.currentSHA256,'WORLD_PUBLIC_PHYSICAL_SOURCE_DRIFT:'+path);
 if(sha(bytes)===sha(physical))bytes=predecessor;
 if(![row.currentSHA256,row.acceptedC2SHA256,row.beforeSHA256].includes(sha(bytes)))return bytes;
 if(!archive.has(path)){const old=execFileSync('git',['show',record.base+':'+path],{maxBuffer:32*1024*1024});assert.equal(sha(old),row.beforeSHA256,'WORLD_PUBLIC_BASELINE_DRIFT:'+path);archive.set(path,old);}return archive.get(path);
}
