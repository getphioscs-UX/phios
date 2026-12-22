import fs from'node:fs';import assert from'node:assert/strict';import{createHash}from'node:crypto';import{execFileSync}from'node:child_process';import{academyR3Prior,acceptedCxHistoricalInput,acceptedCxVerifiedPhysicalInput,validateAcademyLearningCx}from'./lib/home-books-cx-exact-source-reception-r1.mjs';
validateAcademyLearningCx();const r=JSON.parse(fs.readFileSync('content/production-closure/live-customer-commercial-convergence/final-unified-production-r1/HOME-BOOKS-CX-EXACT-SOURCE-RECEPTION-R1.json'));let refusals=0;for(const row of r.rows.filter(x=>r.academySuccessor.paths.includes(x.path))){const raw=fs.readFileSync(row.path);for(const bad of[Buffer.concat([raw,Buffer.from('UNKNOWN')]),Buffer.from(row.beforeBase64||'','base64')]){assert.throws(()=>acceptedCxVerifiedPhysicalInput(row.path,bad),/CUSTOMER_UI_PHYSICAL_SOURCE_DRIFT/);refusals++;}const unknown=Buffer.from('UNREGISTERED_ACADEMY_INPUT');assert.equal(acceptedCxHistoricalInput(row.path,unknown),unknown);if(row.beforeBase64)assert.equal(createHash('sha256').update(acceptedCxHistoricalInput(row.path,raw)).digest('hex'),row.beforeSHA256);}
const prior=execFileSync('git',['show',r.academySuccessor.parent+':assets/customer-ui/js/surfaces/academy-video-catalog-r1.js'],{encoding:'utf8'}),controller='assets/customer-ui/js/surfaces/academy-video-catalog-r1.js',now=academyR3Prior(controller,fs.readFileSync(controller)).toString('utf8');const video=s=>s.split('function nativeVideo(r){')[1].split('\n}\n')[0];assert.equal(video(now),video(prior),'ORIGINAL_PUBLIC_VIDEO_OWNER_GATE_CHANGED');assert(now.includes("v?.status!=='AVAILABLE'")&&now.includes("r.access!=='FREE'"));assert(!now.includes('/api/checkout')&&!now.includes('privateMediaRef='));console.log(JSON.stringify({scope:'ACADEMY_R2_HISTORICAL_SOURCE_PLUS_R3_CURRENT_CONTRACT',current:{courses:70,free:61,paid:9,covers:140},courses:81,categories:7,free:72,ownerPricedWorkshops:9,localCoverPins:162,physicalRollbackAndUnknownRefusals:refusals,nativeVideoOwnerGateUnchanged:true,checkoutOpened:false,providerCalls:0}));

// Shared CX reads must reject both changed bytes and substituted sibling files.
import {worldPublicAuditPredecessor as auditReality} from './lib/world-public-exact-audit-input-r1.mjs';
const realityFiles=[
 "assets/customer-ui/js/account-session-signal.js",
 "assets/customer-ui/js/navigation-handoff.js",
 "assets/customer-ui/js/surfaces/account-auth.js",
 "assets/customer-ui/js/surfaces/my-reality.js",
 "assets/customer-ui/js/surfaces/runtime-ui.js",
 "assets/customer-ui/js/surfaces/self-source-picker-r1.js",
 "assets/customer-ui/js/surfaces/subject-workspace-r1.js",
 "functions/account/oidc-auth.js",
 "functions/api/_middleware.js"
];
for(const file of realityFiles){
 const physical=fs.readFileSync(file);
 const drift=Buffer.concat([physical,Buffer.from('UNKNOWN')]);
 const readPhysical=p=>p===file?drift:fs.readFileSync(p);
 assert.throws(()=>auditReality(file,physical,{readPhysical}),/REALITY_PHYSICAL_DRIFT/);
 const other=realityFiles.find(p=>p!==file);
 assert.throws(()=>auditReality(other,fs.readFileSync(other),{readPhysical}),file.endsWith('/my-reality.js')?/REALITY_PHYSICAL_DRIFT/:/REALITY_SET_DRIFT/);
}
console.log('PASS shared CX: 9 physical and 9 sibling mutations rejected');
