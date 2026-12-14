import {localProductHistoricalInput} from './pr26-local-product-source-successor-r1.mjs';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import crypto from 'node:crypto';
import {execFileSync} from 'node:child_process';
import {readConvergenceRecord,currentNarrativePreparationPredecessor} from './public-customer-report-convergence-successor-r1.mjs';

export const PROVIDER_PATH='functions/personal-reading/narrative/narrative-provider.js';
export const SUCCESSOR_RECORD='docs/commerce/economics-20261009/bazi-prelive-owner-successors.json';
const REV='2391e4e104269b30d95987dda7f82a00e580227b';
const OLD='38855d13e8fa62be6f190c5c8a92ffaeddcded2e91b2796569943ea549a07212';
const NEW='a2432065d207eab749b8eabb09e957367e06520850db8d04c1055540f94d8168';
const AUDIT='docs/acceptance/bazi-paid-report/deep-manuscript-r2/REPOSITORY-AUDIT.json';
const sha=b=>crypto.createHash('sha256').update(b).digest('hex');
const git=p=>execFileSync('git',['show',REV+':'+p]);
const step={predecessorSha256:OLD,successorSha256:NEW,
 sourceHandoff:'Release B R2.5 OWNER-SOURCE-PRESERVATION.json',
 sourceHandoffSha256:'bb7d7fd85e570b0942ecb07a13b07110f10a2e79bb5a7e9419589ff42dd13ffd',
 authorization:'EXPLICIT_OWNER_MAIN_CONVERGENCE_R2_1_EXACT_PROVIDER_SUCCESSOR',
 scope:'Only preserve existing durable budget/fence rejection classification; all admission, transport, prompt and response bytes unchanged.',
 authorityOrAcceptedTextRewritten:false,commercialReleaseGranted:false,providerLiveEnabled:false};

function exactCurrentEndpoint(current){
 if(sha(current)===NEW)return NEW;
 const row=readConvergenceRecord().paths.find(x=>x.path===PROVIDER_PATH);
 assert(row,'Unregistered current Provider endpoint');
 assert.equal(row.previousSHA256,NEW,'Exact R2.1 endpoint must precede the separate current source');
 assert.equal(sha(Buffer.from(row.previousBytesBase64,'base64')),NEW,'Immutable R2.1 bytes');
 // Current pure request extraction must invert byte-exactly to the registered source.
 if(sha(current)==='cdf46681ba2bace46a04468c09817293eb67545c61a899327977d3d7a56fc88f'){assert.equal(sha(currentNarrativePreparationPredecessor(PROVIDER_PATH,current)),row.sha256,'PURE_REQUEST_PREPARATION_EXACT_REGISTERED_PARENT');return sha(current);}
 assert.equal(sha(current),row.sha256,'CURRENT Provider must equal the exact registered source, never a substituted predecessor');
 return row.sha256;
}


// A separate exact QA renderer lineage is admitted without changing the original
// provider append, historical audit, or any unknown-drift rejection.
export function assertExactQaRendererCurrentEndpoint({read=p=>fs.readFileSync(p)}={}){
 const file='workers/method-report-renderer/index.js',actual=read(file);
 const prior=localProductHistoricalInput(file,actual,{readPhysical:read,diagnostic:'CURRENT_QA_RENDERER_PHYSICAL_DRIFT'});
 assert.equal(sha(prior),'c96d67c567ad8d11bd6b380debcaa6af4febaa00d18eab609fbf6b203678d403','QA_RENDERER_EXACT_REGISTERED_PREDECESSOR');
 return sha(actual);
}
function appendExactQaRendererLineage(record,expected){
 const file='workers/method-report-renderer/index.js';
 const actual=record.owners.find(x=>x.path===file),prior=expected.owners.find(x=>x.path===file);
 const count=prior?.successorChain?.length||0;
 if(actual?.successorChain?.length!==count+2)return;
 const tail=actual.successorChain.slice(count);
 assert.equal(sha(Buffer.from(JSON.stringify(tail))),'1cc69b6480117d6b527af1cee063c9fb44c08015adc19bd9445dd6d428598493','EXACT_QA_RENDERER_LINEAGE_ONLY');
 assertExactQaRendererCurrentEndpoint();
 const current=localProductHistoricalInput(file,fs.readFileSync(file));
 assert.equal(sha(current),'c96d67c567ad8d11bd6b380debcaa6af4febaa00d18eab609fbf6b203678d403','CURRENT_QA_RENDERER_PHYSICAL_DRIFT');
 const text=current.toString('utf8'),token="ok:true,status:'ready',pdfTransferProtocol:";
 assert.equal(text.split(token).length,2,'QA_RENDERER_HEALTH_ONLY_EXACT_DELTA');
 assert.equal(sha(Buffer.from(text.replace(token,"ok:true,pdfTransferProtocol:"))),'eb570665cc896622a36b46a4cf572418c99cf5c6f8258667d9881a5dbe2b0040','QA_RENDERER_DEPLOYED_SOURCE_PREDECESSOR');
 assert.equal(sha(fs.readFileSync('functions/report-delivery/report-pdf-qa-retained-source-finalizer-r1.js')),'5d7af8ca03c5787fdcd10bfb3585d9218a65d0cd1a4033b9bc7d7fe8ebb7cb85','QA_RETAINED_FINALIZER_ORIGINAL_BLOB');
 prior.successorChain.push(...tail);
}

// This is an additional narrow assertion. The original prelive loop still hashes
// the CURRENT file and compares it against its fully linked registered endpoint.
export function assertExactBaziProviderSuccessor({record=JSON.parse(fs.readFileSync(SUCCESSOR_RECORD,'utf8')),current=fs.readFileSync(PROVIDER_PATH)}={}){
 const oldRecord=git(SUCCESSOR_RECORD);
 assert.equal(sha(oldRecord),'7fb07907c5cb7ccb25b7e0c48e9eae2c3a103dc921f52c787d89060fbdce75f2','immutable prior successor record');
 assert.equal(sha(fs.readFileSync(AUDIT)),'3138f0b2b2df6d5c036ab8042c02a1066a1a076399b678f65b6b997a9afa66a0','historical audit unchanged');
 const expected=JSON.parse(oldRecord),owner=expected.owners.find(x=>x.path===PROVIDER_PATH);
 assert.equal(owner.successorSha256,OLD);assert.equal(owner.successorChain,undefined);
 owner.successorChain=[step];appendExactQaRendererLineage(record,expected);assert.deepEqual(record,expected,'only the exact Owner-authorized chain append is allowed');
 const old=git(PROVIDER_PATH);assert.equal(sha(old),OLD,'immutable provider predecessor');
 const currentEndpoint=exactCurrentEndpoint(current);
 assert.equal(sha(current),currentEndpoint,'current provider must equal exact authorized endpoint');
 const currentOwner=record.owners.find(x=>x.path===PROVIDER_PATH);
 let endpoint=currentOwner.successorSha256;
 for(const link of currentOwner.successorChain){assert.equal(link.predecessorSha256,endpoint);assert.equal(link.authorityOrAcceptedTextRewritten,false);endpoint=link.successorSha256;}
 assert.equal(endpoint,NEW,'Original R2.1 chain endpoint remains unchanged');
 assert.equal(sha(current),currentEndpoint,'CURRENT bytes, never predecessor substitution');
 return {predecessorSha256:OLD,historicalEndpointSha256:NEW,currentSha256:sha(current),historicalAuditUnchanged:true};
}
