import {auditPublicPredecessor,auditPublicReadFile} from './audit-r2-public-receiver-r2.mjs';
import {isConvergenceCurrent,convergencePredecessor} from './public-customer-report-convergence-successor-r1.mjs';
import sourceFs from 'node:fs';const fs={...sourceFs,readFileSync:auditPublicReadFile};import crypto from 'node:crypto';import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {r6VisualOwnerBytes} from './final-health-route-successor.mjs';
import {methodVisualIds} from '../../assets/customer-ui/js/surfaces/journey-method-visual-model-r1.js';
// Reconstruct the R6 input from the exact, separately approved CX R4.1 entry.
// No checkout, permissions or visual registry state is inherited from the design.
export function professionalJourneyPredecessor(file,bytes){
 if(file!=='reality/index.html')return bytes;
 const digest=b=>crypto.createHash('sha256').update(b).digest('hex');
 assert.equal(digest(bytes),'6785f5d9504cfb26a06ff4bed0577e8eef33c4996301c37edee442ec7388c0ba','R4.1 journey source drift');
 const html=bytes.toString('utf8');
 const start=html.indexOf('<section class="cx-container cx-stack" data-professional-journey');
 const end=html.indexOf('<div class="cx-container" data-reality-load-feedback>',start);
 const script='<script type="module" src="/assets/customer-ui/js/surfaces/appointment-request.js"></script>';
 assert(start>=0&&end>start&&html.includes(script+'</body>'));
 const prior=Buffer.from(html.slice(0,start)+html.slice(end).replace(script,''));
 assert.equal(digest(prior),'f922c5f42104553f717c4379a03e202badec2a00e7afb97164eccdd5c8905907','R6 journey predecessor drift');
 return prior;
}
const sha=p=>crypto.createHash('sha256').update(professionalJourneyPredecessor(p,r6VisualOwnerBytes(p))).digest('hex');
export function finalR6VisualSuccessor(r=JSON.parse(fs.readFileSync('content/production-closure/live-customer-commercial-convergence/final-unified-production-r1/R6-VISUAL-ALLOCATION-SUCCESSOR.json'))){
 assert.equal(r.status,'ENGINEERING_SUCCESSOR_PENDING_OWNER_RELEASE_ACCEPT');assert.equal(r.ownerGitRevision,'39176d2f1a2f97e28cd17096fcc62efd5764daf2');for(const k of ['humanAcceptanceGranted','productionActivated','createsVisualAuthority','historicalRecordsRewritten'])assert.equal(r[k],false);
 assert.equal(r.allocation.path,'content/web/index-surfaces/public-index-visual-allocation-v1.json');assert.equal(r.predecessor.path,'content/web-production/registries/client-visual-asset-registry-v1.8.json');assert.equal(r.registry.path,'content/web-production/registries/client-visual-asset-registry-v1.9.json');assert.equal(r.pointer.path,'content/web-production/registries/current-client-visual-registry.json');
 assert.deepEqual(r.consumers.map(c=>c.path),['assets/customer-ui/js/surfaces/journey-method-visual-r1.js','assets/customer-ui/js/surfaces/journey-method-visual-model-r1.js']);
 for(const f of [r.allocation,r.predecessor,r.registry,r.pointer,...r.consumers])assert.equal(sha(f.path),f.sha256,'R6 visual source drift '+f.path);
 const read=p=>JSON.parse(fs.readFileSync(p)),old=read(r.predecessor.path),current=read(r.registry.path),pointer=read(r.pointer.path),allocation=read(r.allocation.path);
 assert.equal(pointer.currentRegistryPath,'/'+r.registry.path);assert.equal(current.registry,old.registry,'Inherited registry identity remains unchanged; successor file version is pinned separately');assert.deepEqual(current.summary,old.summary,'Historical summary remains inherited; the24 engineering candidates are separately counted and not promoted as accepted assets');assert.deepEqual(current.assets.slice(0,old.assets.length),old.assets,'All earlier identities must remain byte-equivalent');assert.equal(current.assets.length,old.assets.length+24);assert.equal(r.assets.length,24);
 const additions=current.assets.slice(old.assets.length);assert.deepEqual(r.assets.map(a=>a.assetCode),additions.map(a=>a.assetCode));
 const methods=['astrology','bazi','ziwei','numerology','human-design'];const ids=new Set(methods.flatMap(m=>Object.values(methodVisualIds(m))).concat(['RELATIONSHIP-HERO','RELATIONSHIP-INVITE-PARTNER-EMPTYSTATE','RELATIONSHIP-NO-CONSENT-EMPTYSTATE','HEALTH-REALITY-HERO']));assert.equal(ids.size,24);assert.deepEqual([...ids].sort(),additions.map(a=>a.assetCode).sort());
 for(const a of r.assets){const asset=additions.find(v=>v.assetCode===a.assetCode);assert.equal(asset.r2.remoteVerified,true);assert.equal(a.canonicalAssetRef,r.pointer.path+'#'+a.assetCode);assert.equal(a.semanticRole,asset.semanticPurpose||asset.title);assert.equal(a.consumerState,'REFERENCED_BROWSER_CONFIRMATION_PENDING');assert.equal(a.placement,'LIVE_VISUAL_REVIEW_CANDIDATE');assert(fs.existsSync(a.primarySurface),'R6 public consumer missing '+a.primarySurface);assert(fs.readFileSync(a.primarySurface,'utf8').includes('/journey-method-visual-r1.js'));assert.deepEqual(a.secondarySurfaces,r.consumers.map(c=>c.path));}
 assert.equal(new Set([...allocation.assets,...r.assets].map(a=>a.assetCode)).size,current.assets.length);
 assert.deepEqual(r.surfaces.map(s=>s.path),['reality/index.html','perspectives/profile/index.html','perspectives/personal/index.html']);for(const s of r.surfaces){assert.equal(s.predecessorGitRevision,'9a84ceabfe05db12f639d4212db6ce10335b3c19');assert.equal(s.ownerGitRevision,r.ownerGitRevision);assert.equal(s.humanAcceptanceGranted,false);assert.equal(sha(s.path),s.currentSha256,'Unregistered R6 surface drift '+s.path);if(s.path!=='perspectives/profile/index.html'){assert.equal(s.currentSha256,s.ownerSha256);assert.equal(s.relation,'EXACT_OWNER_R6');}else{assert.equal(s.relation,'THREE_WAY_PR16_R6_SHARED_PROFILE');assert.equal(crypto.createHash('sha256').update(Buffer.from(s.ownerBytesBase64,'base64')).digest('hex'),s.ownerSha256);}}
 return {record:r,predecessor:old,current,allocation:{...allocation,assets:[...allocation.assets,...r.assets]}};
}
export function finalR6ConsolidationBytes(file,expected){
 const current=professionalJourneyPredecessor(file,fs.readFileSync(file));if(crypto.createHash('sha256').update(current).digest('hex')===expected)return current;
 if(isConvergenceCurrent(file))return convergencePredecessor(file,expected);
 const s=finalR6VisualSuccessor().record.surfaces.find(s=>s.path===file);assert(s,'Unregistered consolidation successor '+file);assert.equal(s.previousSha256,expected);
 const before=execFileSync('git',['show',s.predecessorGitRevision+':'+file]),owner=s.relation==='EXACT_OWNER_R6'?current:Buffer.from(s.ownerBytesBase64,'base64');assert.equal(crypto.createHash('sha256').update(before).digest('hex'),expected);assert.equal(crypto.createHash('sha256').update(owner).digest('hex'),s.ownerSha256,'Pinned R6 Owner bytes must be self-contained; local-only commits are not CI dependencies');return before;
}
