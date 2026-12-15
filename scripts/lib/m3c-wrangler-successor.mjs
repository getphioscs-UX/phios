import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import crypto from 'node:crypto';
import {localProductHistoricalInput} from './pr26-local-product-source-successor-r1.mjs';

const read = async p => localProductHistoricalInput(p,await fs.readFile(p)).toString('utf8').replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n');
const json = async p => JSON.parse(await read(p));
const sha = async p => crypto.createHash('sha256').update(await read(p)).digest('hex');

// Historical M3C hashes remain frozen; only this exact configuration delta is recognized.
export async function assertM3cWranglerSuccessor(expectedBaseline) {
  const predecessorPath = 'content/knowledge/registry/m3c-w3-wrangler-successor-reconciliation-v1.json';
  const predecessor = await json(predecessorPath);
  assert.equal(predecessor.predecessor.wranglerSha256, expectedBaseline);
  const next = await json('content/knowledge/registry/m3c-w3-wrangler-successor-reconciliation-v2.json');
  assert.equal(next.status, 'ENGINEERING_RECONCILIATION');
  assert.equal(next.predecessor, predecessorPath);
  assert.equal(await sha(predecessorPath), next.predecessorSha256);
  assert.equal(next.previousPath, 'content/knowledge/registry/m3c-w3-wrangler-before-read-only-v2.jsonc');
  assert.equal(next.previousSha256, predecessor.successor.wranglerSha256);
  assert.equal(await sha(next.previousPath), next.previousSha256);
  assert.deepEqual(next.allowedVars, {PHIOS_D1_MAINTENANCE_MODE: 'READ_ONLY'});
  for (const flag of ['productionActivationVerified', 'deploymentExecuted', 'd1MutationExecuted']) assert.equal(next[flag], false);
  const readOnlyConfig=await assertWorldPreviewWranglerSuccessor(next.successorSha256);
  const previous = await json(next.previousPath);
  assert.deepEqual(readOnlyConfig, {...previous, vars: {...previous.vars, ...next.allowedVars}},
    'M3C Wrangler changes exceed registered read-only maintenance successor');
}

// Exact Preview-only successor; never admits production or shared-project writes.
export async function assertWorldPreviewWranglerSuccessor(expectedPrevious){
 const n=await json('content/knowledge/registry/m3c-w3-wrangler-successor-reconciliation-v3.json');
 assert.equal(n.status,'ENGINEERING_RECONCILIATION');assert.equal(n.humanDecision,'PENDING');
 assert.equal(n.predecessor,'content/knowledge/registry/m3c-w3-wrangler-successor-reconciliation-v2.json');
 assert.equal(await sha(n.predecessor),n.predecessorSha256);assert.equal(n.previousSha256,expectedPrevious);
 assert.equal(n.previousPath,'content/knowledge/registry/m3c-w3-wrangler-before-world-preview-v3.jsonc');
 assert.equal(await sha(n.previousPath),expectedPrevious);const withdrawal=await json('content/knowledge/registry/m3c-w3-wrangler-successor-reconciliation-v4.json');
 assert.equal(withdrawal.status,'ENGINEERING_RECONCILIATION');assert.equal(withdrawal.humanDecision,'PENDING');assert.equal(withdrawal.predecessor,'content/knowledge/registry/m3c-w3-wrangler-successor-reconciliation-v3.json');
 assert.equal(await sha(withdrawal.predecessor),withdrawal.predecessorSha256);assert.equal(withdrawal.previousSha256,n.successorSha256);assert.equal(await sha(withdrawal.previousPath),n.successorSha256);assert.equal(await sha('wrangler.jsonc'),withdrawal.successorSha256);
 assert.deepEqual(withdrawal.removedPreviewVars,{PHIOS_D1_MAINTENANCE_MODE:'READ_ONLY'});for(const k of ['productionActivationVerified','d1MutationExecuted'])assert.equal(withdrawal[k],false);
 assert.deepEqual(n.allowedPreviewVars,{PHIOS_D1_MAINTENANCE_MODE:'READ_ONLY'});
 for(const k of ['productionActivationVerified','deploymentExecuted','d1MutationExecuted','projectSettingsChanged'])assert.equal(n[k],false);
 const prior=await json(n.previousPath),expected=structuredClone(prior);Object.assign(expected.env.preview.vars,n.allowedPreviewVars);
 assert.deepEqual(await json(withdrawal.previousPath),expected,'The withdrawn attempt must remain the exact registered Preview increment');assert.deepEqual(await json('wrangler.jsonc'),prior,'Shared Preview increment must be fully withdrawn; production and existing QA variables are unchanged');return prior;
}
