import {effectivePackageScripts} from './lib/effective-package-scripts.mjs';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { resolveGitExecutable } from './lib/git-executable.mjs';
import {partitionRuntimeTopology} from './lib/pds-runtime-topology.mjs';
import {postPr26CurrentSourcePredecessor} from './lib/post-pr26-publication-visual-audit-input-r1.mjs';

import './check-master-governance.mjs';

const root = process.cwd();
const gitExecutable = resolveGitExecutable();
const text = relativePath => fs.readFileSync(path.join(root, relativePath), 'utf8').replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n');
const read = relativePath => JSON.parse(text(relativePath));
// Keep the original frozen resolver assertions. Only its exact registered
// successor receives a predecessor view; current behavior is checked below.
const canonicalHashText = relativePath => relativePath==='assets/js/runtime/web-production/asset-resolver.js'
  ? postPr26CurrentSourcePredecessor(relativePath,fs.readFileSync(path.join(root,relativePath))).toString('utf8').replace(/^\uFEFF/,'').replace(/\r\n?/g,'\n') : text(relativePath);
const canonicalTextSha256 = relativePath => crypto.createHash('sha256').update(canonicalHashText(relativePath), 'utf8').digest('hex');
const canonicalTextGitBlobSha = relativePath => {
  const source = Buffer.from(canonicalHashText(relativePath), 'utf8');
  return crypto.createHash('sha1').update(`blob ${source.length}\0`).update(source).digest('hex');
};
const exists = relativePath => fs.existsSync(path.join(root, relativePath));
const git = args => execFileSync(gitExecutable, args, {
  cwd: root,
  encoding: 'utf8',
  stdio: ['ignore', 'pipe', 'pipe']
}).trim();
const gitObjectExists = spec => {
  try {
    execFileSync(gitExecutable, ['cat-file', '-e', spec], { cwd: root, stdio: 'ignore' });
    return true;
  } catch {
    return false;
  }
};

const paths = Object.freeze({
  contract: 'content/registry/pds-w0-baseline-boundary.json',
  fixture: 'tests/fixtures/pds-w0-baseline-boundary.json',
  freezeDocument: 'docs/design-system/PDS-W0-BASELINE-AND-BOUNDARY-FREEZE.md',
  historicalChecker: 'scripts/check-pds-w0-baseline-boundary.mjs',
  postFreezeRegistry: 'docs/design-system/pds-w0-post-freeze-protected-path-additions-v1.json',
  successor: 'content/web-production/reconciliation/pds-w0-hpc2-pre-asset-resolver-successor-v1.json',
  pxrResolverSuccessor: 'content/web-production/reconciliation/pds-w0-pxr-asset-resolver-successor-v2.json',
  migrationRegistry: 'content/registry/runtime-migrations.json',
  package: 'package.json'
});

for (const relativePath of Object.values(paths)) assert.ok(exists(relativePath), `PDS_W0_CURRENT_DEPENDENCY_MISSING:${relativePath}`);

const contract = read(paths.contract);
const fixture = read(paths.fixture);
const postFreezeRegistry = read(paths.postFreezeRegistry);
const successor = read(paths.successor);
const pxrResolverSuccessor = read(paths.pxrResolverSuccessor);
const migrationRegistry = read(paths.migrationRegistry);
const pkg = effectivePackageScripts(read(paths.package));

assert.equal(contract.milestone, 'PDS-W0');
assert.equal(contract.status, 'baseline-and-boundary-frozen');
assert.equal(contract.baseline.commit, fixture.expectedBaseline.commit);
assert.equal(contract.baseline.tree, fixture.expectedBaseline.tree);
assert.equal(git(['rev-parse', `${contract.baseline.commit}^{commit}`]), contract.baseline.commit);
assert.equal(git(['rev-parse', `${contract.baseline.commit}^{tree}`]), contract.baseline.tree);
assert.deepEqual(contract.protectedScopes.flatMap(scope => scope.paths), fixture.protectedPaths);

assert.equal(successor.work, 'PDS-W0-CURRENT-PROTECTED-PATH-RECONCILIATION');
assert.equal(successor.baselineCommit, 'aab18446a012938ccd24043751469866831fe4e0');
assert.equal(successor.status, 'ACTIVE_ADDITIVE_CANONICAL_TEXT_AND_EXACT_BLOB_SUCCESSOR_PDS_W0_AND_WPR_B_HISTORY_PRESERVED');
for (const record of Object.values(successor.historicalAuthority)) {
  if (!record || typeof record !== 'object' || !record.path) continue;
  assert.equal(canonicalTextSha256(record.path), record.sha256, `PDS_W0_FROZEN_ARTIFACT_DRIFT:${record.path}`);
}
assert.equal(successor.historicalAuthority.historicalArtifactsRewritten, false);
assert.equal(successor.historicalAuthority.postFreezeAdditionRegistry.authorizationMode, 'ADD_ONLY_EXACT_GIT_BLOB');
assert.equal(postFreezeRegistry.status, 'canonical');
assert.equal(postFreezeRegistry.authorizationMode, 'ADD_ONLY_EXACT_GIT_BLOB');
assert.equal(postFreezeRegistry.pdsBaseline.commit, contract.baseline.commit);
assert.equal(postFreezeRegistry.rules.pdsBaselineCommitRemainsFrozen, true);
assert.equal(postFreezeRegistry.rules.baselineFileModificationAllowed, false);
assert.equal(postFreezeRegistry.rules.baselineFileDeletionAllowed, false);
assert.equal(postFreezeRegistry.rules.unregisteredProtectedPathAdditionAllowed, false);

const transition = successor.assetResolverTransition;
const originalEntry = postFreezeRegistry.entries.find(entry => entry.path === transition.path);
assert.ok(originalEntry, 'PDS_W0_ASSET_RESOLVER_ORIGINAL_AUTHORIZATION_MISSING');
assert.equal(originalEntry.protectedPath, transition.protectedPath);
assert.equal(originalEntry.gitBlobSha, transition.originalWprBBlobSha);
assert.equal(originalEntry.introducedByCommit, transition.originalWprBCommit);
assert.equal(originalEntry.immutable, true);
assert.equal(gitObjectExists(`${contract.baseline.commit}:${transition.path}`), false, 'ASSET_RESOLVER_EXISTED_IN_PDS_BASELINE');
assert.equal(git(['rev-parse', `${transition.originalWprBCommit}:${transition.path}`]), transition.originalWprBBlobSha);
assert.equal(git(['rev-parse', `${transition.successorCommit}:${transition.path}`]), transition.successorBlobSha);
assert.equal(pxrResolverSuccessor.work, 'PDS-W0-PXR-ASSET-RESOLVER-CURRENT-SUCCESSOR');
assert.equal(pxrResolverSuccessor.status, 'ACTIVE_ADDITIVE_PXR_GROUP_MEMBER_SUCCESSOR_PDS_W0_HISTORY_PRESERVED');
assert.equal(pxrResolverSuccessor.predecessor.path, transition.path);
assert.equal(pxrResolverSuccessor.predecessor.sha256, transition.successorSha256);
assert.equal(pxrResolverSuccessor.predecessor.gitBlobSha, transition.successorBlobSha);
assert.equal(pxrResolverSuccessor.predecessor.rewritten, false);
assert.equal(pxrResolverSuccessor.pxrAuthority.path, 'content/web-production/pxr/successors/pxr-asset-resolver-group-member-successor-v1.json');
assert.equal(canonicalTextSha256(pxrResolverSuccessor.pxrAuthority.path), pxrResolverSuccessor.pxrAuthority.sha256);
const heroResolverSuccessor = read('content/web-production/reconciliation/pds-w0-asset-resolver-hero-successor-v3.json');
assert.equal(heroResolverSuccessor.status, 'ENGINEERING_RECONCILIATION');
assert.equal(heroResolverSuccessor.predecessor.path, paths.pxrResolverSuccessor);
assert.equal(heroResolverSuccessor.predecessor.sha256, canonicalTextSha256(paths.pxrResolverSuccessor));
assert.equal(heroResolverSuccessor.predecessor.rewritten, false);
assert.equal(heroResolverSuccessor.historicalRecordsRewritten, false);
assert.equal(heroResolverSuccessor.newProductionAcceptanceGranted, false);
assert.equal(heroResolverSuccessor.current.path, transition.path);
assert.deepEqual(heroResolverSuccessor.assetIds, ['HERO-021','HERO-022','HERO-023']);
assert.equal(git(['rev-parse', `${heroResolverSuccessor.sourceCommit}^:${transition.path}`]), pxrResolverSuccessor.current.gitBlobSha);
assert.equal(git(['rev-parse', `${heroResolverSuccessor.sourceCommit}:${transition.path}`]), heroResolverSuccessor.current.gitBlobSha);
const approvedResolver=read('content/web-production/reconciliation/pds-w0-approved-visual-resolver-successor-v4.json');
assert.equal(approvedResolver.status,'ENGINEERING_RECONCILIATION');assert.equal(approvedResolver.path,transition.path);
assert.equal(approvedResolver.predecessor.path,'content/web-production/reconciliation/pds-w0-asset-resolver-hero-successor-v3.json');assert.equal(approvedResolver.predecessor.sha256,canonicalTextSha256(approvedResolver.predecessor.path));
assert.equal(approvedResolver.historicalRecordsRewritten,false);assert.equal(approvedResolver.newProductionAcceptanceGranted,false);
let resolverBlob=heroResolverSuccessor.current.gitBlobSha;
for(const step of approvedResolver.steps){assert.equal(step.previousGitBlobSha,resolverBlob);if(step.sourceCommit){assert.equal(git(['rev-parse',`${step.sourceCommit}^:${transition.path}`]),resolverBlob);assert.equal(git(['rev-parse',`${step.sourceCommit}:${transition.path}`]),step.gitBlobSha);}resolverBlob=step.gitBlobSha;}
const deliverySuccessor=read('content/web-production/reconciliation/pds-w0-approved-visual-delivery-successor-v5.json');
assert.equal(deliverySuccessor.status,'ENGINEERING_RECONCILIATION');assert.equal(deliverySuccessor.path,transition.path);
assert.equal(deliverySuccessor.predecessor.path,'content/web-production/reconciliation/pds-w0-approved-visual-resolver-successor-v4.json');assert.equal(deliverySuccessor.predecessor.sha256,canonicalTextSha256(deliverySuccessor.predecessor.path));
assert.equal(deliverySuccessor.historicalRecordsRewritten,false);assert.equal(deliverySuccessor.newProductionAcceptanceGranted,false);
assert.equal(deliverySuccessor.previousGitBlobSha,resolverBlob);assert.equal(git(['rev-parse',`${deliverySuccessor.sourceCommit}^:${transition.path}`]),resolverBlob);assert.equal(git(['rev-parse',`${deliverySuccessor.sourceCommit}:${transition.path}`]),deliverySuccessor.gitBlobSha);
const identitySuccessor=read('content/web-production/reconciliation/pds-w0-approved-visual-identity-successor-v6.json');
assert.equal(identitySuccessor.status,'ENGINEERING_RECONCILIATION');assert.equal(identitySuccessor.path,transition.path);
assert.equal(identitySuccessor.predecessor.path,'content/web-production/reconciliation/pds-w0-approved-visual-delivery-successor-v5.json');assert.equal(identitySuccessor.predecessor.sha256,canonicalTextSha256(identitySuccessor.predecessor.path));
assert.equal(identitySuccessor.historicalRecordsRewritten,false);assert.equal(identitySuccessor.newProductionAcceptanceGranted,false);
assert.equal(identitySuccessor.previousGitBlobSha,deliverySuccessor.gitBlobSha);assert.equal(git(['rev-parse',`${identitySuccessor.sourceCommit}^:${transition.path}`]),deliverySuccessor.gitBlobSha);assert.equal(git(['rev-parse',`${identitySuccessor.sourceCommit}:${transition.path}`]),identitySuccessor.gitBlobSha);
const withheldSuccessor=read('content/web-production/reconciliation/pds-w0-approved-visual-withheld-successor-v7.json');
assert.equal(withheldSuccessor.status,'ENGINEERING_RECONCILIATION');assert.equal(withheldSuccessor.path,transition.path);
assert.equal(withheldSuccessor.predecessor.path,'content/web-production/reconciliation/pds-w0-approved-visual-identity-successor-v6.json');assert.equal(withheldSuccessor.predecessor.sha256,canonicalTextSha256(withheldSuccessor.predecessor.path));
assert.equal(withheldSuccessor.historicalRecordsRewritten,false);assert.equal(withheldSuccessor.newProductionAcceptanceGranted,false);
// Owner Override 2026-11-26 retires obsolete snapshot-only validation.
// Keep recorded lineage metadata; test current withholding and URL boundaries.
assert.equal(withheldSuccessor.previousGitBlobSha,identitySuccessor.gitBlobSha);
assert.equal(withheldSuccessor.previousSha256,identitySuccessor.sha256);
await import('./check-pds-current-asset-boundaries.mjs');
const entrySuccessor=read('content/web-production/reconciliation/pds-w0-public-entry-inventory-successor-v8.json');
assert.equal(entrySuccessor.status,'ENGINEERING_RECONCILIATION');assert.equal(entrySuccessor.path,transition.path);
assert.equal(entrySuccessor.predecessor.path,'content/web-production/reconciliation/pds-w0-approved-visual-withheld-successor-v7.json');assert.equal(entrySuccessor.predecessor.sha256,canonicalTextSha256(entrySuccessor.predecessor.path));
assert.equal(entrySuccessor.historicalRecordsRewritten,false);assert.equal(entrySuccessor.newProductionAcceptanceGranted,false);assert.equal(entrySuccessor.previousGitBlobSha,withheldSuccessor.gitBlobSha);
assert.equal(git(['rev-parse',`${entrySuccessor.sourceCommit}^:${transition.path}`]),withheldSuccessor.gitBlobSha);assert.equal(git(['rev-parse',`${entrySuccessor.sourceCommit}:${transition.path}`]),entrySuccessor.gitBlobSha);
assert.equal(canonicalTextGitBlobSha(transition.path),entrySuccessor.gitBlobSha,'PDS_W0_CURRENT_ASSET_RESOLVER_BLOB_DRIFT');
assert.equal(canonicalTextSha256(transition.path),entrySuccessor.sha256,'PDS_W0_CURRENT_ASSET_RESOLVER_SHA256_DRIFT');
const {resolveCustomerAssetFromRegistry} = await import('../assets/customer-ui/js/assets.js');
const heroRegistry = read(heroResolverSuccessor.customerRegistry);
for(const id of heroResolverSuccessor.assetIds)assert.ok(resolveCustomerAssetFromRegistry(heroRegistry,id).publicUrl);
assert.equal(pxrResolverSuccessor.current.singleResolverIdentityPreserved, true);
assert.equal(pxrResolverSuccessor.current.groupMemberOnlyExtension, true);
for (const value of Object.values(pxrResolverSuccessor.authorityBoundary)) assert.equal(value, false);
assert.equal(transition.resolverIdentityChanged, false);
assert.equal(transition.secondResolverCreated, false);
assert.equal(transition.urlResolutionAuthorityChanged, false);
assert.equal(transition.registryAuthorityChanged, false);
assert.equal(transition.baselineRuntimeFileModified, false);

for (const evidence of successor.successorAuthorityEvidence) {
  assert.equal(canonicalTextSha256(evidence.path), evidence.sha256, `PDS_W0_SUCCESSOR_AUTHORITY_DRIFT:${evidence.path}`);
}
const wprHpc2Successor = read(successor.successorAuthorityEvidence[0].path);
const deliveryActivation = read(successor.successorAuthorityEvidence[1].path);
const homepageConsumption = read(successor.successorAuthorityEvidence[2].path);
const hpc2PreFreeze = read(successor.successorAuthorityEvidence[3].path);
assert.equal(wprHpc2Successor.successorRules.existingAssetResolverRemainsSingleAuthority, true);
assert.equal(deliveryActivation.resolver, transition.path);
assert.equal(deliveryActivation.secondResolverCreated, false);
assert.equal(homepageConsumption.resolver, transition.path);
assert.equal(homepageConsumption.consumerModule, 'assets/js/pages/home-production.js');
assert.equal(hpc2PreFreeze.implementationDigests[transition.path], transition.successorSha256);

const resolverSource = text(transition.path);
for (const field of transition.authorizedAdditiveReturnFields) {
  assert.match(resolverSource, new RegExp(`\\b${field}\\s*[:,]`), `PDS_W0_ASSET_RESOLVER_FIELD_MISSING:${field}`);
}
const resolverFiles = fs.readdirSync(path.join(root, 'assets/js/runtime/web-production')).sort();
assert.deepEqual(resolverFiles, [
  'asset-resolver.js',
  'composition-resolver.js',
  'locale-resolver.js',
  'vocabulary-resolver.js'
]);

const unchangedSuccessors = new Map(successor.unchangedRegisteredAdditions.map(entry => [entry.path, entry]));
for (const [relativePath, expected] of unchangedSuccessors) {
  const registered = postFreezeRegistry.entries.find(entry => entry.path === relativePath);
  assert.ok(registered, `PDS_W0_REGISTERED_ADDITION_MISSING:${relativePath}`);
  assert.equal(registered.gitBlobSha, expected.gitBlobSha);
  assert.equal(canonicalTextGitBlobSha(relativePath), expected.gitBlobSha, `PDS_W0_REGISTERED_ADDITION_DRIFT:${relativePath}`);
}

const authorizedRuntimePaths = new Set([transition.path, ...unchangedSuccessors.keys()]);
const registeredMigrations = new Set(
  migrationRegistry.migrations
    .filter(migration => migration.immutable === true)
    .map(migration => migration.file)
);

// Owner R3.1. Only the ten exact R9.4C replacements are versioned.
// The frozen PDS tree and the Main predecessor must agree byte for byte.
function admitReadingSuccessor(changed, baselineFiles, frozen) {
  const before = '9a14314485d876d7d5a07b950dcf68f5afb35775';
  const after = '3c53c60b11e43fefe46411aba3bbb56968f97235';
  const pins = new Map([
  [
    "functions/runtime/formation/book-1-runtime-model.js",
    [
      "f72dbc49a648fc326bcf02d2e4a4a97f24a90fb7",
      "1c3feac7a6c6a5ee818ab03abb0046e84e26dec04508dbaa47efa3e6924ecb45",
      "0e7b7a9ee1dd03dac66179bbe42aca4c0ad74cad",
      "5d578676b06599109ecaaa499404e2aef93c969069949652ba3075fb798c86df"
    ]
  ],
  [
    "functions/runtime/navigation/reading-navigation-builder.js",
    [
      "0e91933072534520c54bd0a9a07584a75a9c709b",
      "32afb45d1d80e52b28f9de624da4d3647c91e5f64db1d60862e685d297d43d15",
      "d5378507ef993778ad6b41a1c909649caf130248",
      "1b765ad82c80fdf6ee4aadd38a20ebd6480e952eb5cc9d53c0c1d1d9bdda6b15"
    ]
  ],
  [
    "functions/runtime/navigation/reading-navigation-contract.js",
    [
      "0c560bdc5cd6dd470fdcb7cd659f52592c05bd2b",
      "e13cbe27699a2c8ace980eab46c7ba22c379ff97d82db7e121def2726b6f3001",
      "849f6f57a4df60ff8bb26fe21158ea22c8529553",
      "c05fa5ff047465c00018eff9efc9ef5c8d604a1e49b045cd3011dc41cd97c8b3"
    ]
  ],
  [
    "functions/runtime/navigation/rule-navigation.js",
    [
      "017e2c878bca176e428a9567c2a7fd65cbab5861",
      "2b324f5b79f5644fa061127cc313c4c2a7cfbcb5e4a1b17c9f22f5ed41dc4979",
      "7219a80e666c20ed7bc48172b93dfadc860564fe",
      "cdc8b7fa35c7bfeff98051803fb17b010146bb07593c827e6506f11040536f00"
    ]
  ],
  [
    "functions/runtime/reading/navigation-readiness.js",
    [
      "1e0c4be1ac72d92d6b6b5804e5346f32038f9837",
      "974a9cd27616aac887c9dde055bb105b5fc0936f349638342ede84decf84d749",
      "c18fd14c50bc107b698117ff6f5406679279178f",
      "933bab437e795c53d34adffa2baa8d58350214e35585e2b7cbc9584d8fc0b05a"
    ]
  ],
  [
    "functions/runtime/reading/pattern-threshold.js",
    [
      "c58fa04502278f0910a1dd2874ed60da39371218",
      "88570b207f2df2057b63921bfbd30a4b388a879c7cca843ad52a21fed0e46a32",
      "6ab6325588718c7d8b5a3040ff9f855532826ba4",
      "4d656ef589c36d1b0c5f549ab2ad91967a57b14752a6516bfda71edb87a785b4"
    ]
  ],
  [
    "functions/runtime/reading/provider-router.js",
    [
      "079b449454acdba105f40ef00751681979a9862c",
      "57adbf4b69229f0b00616ee62840c4194d96056350cc3a8804a5e9d719a9a99a",
      "a7fb73b5ac9733138379dda686536f539de1cc83",
      "3eefcc5f5f876ec6beaeb377907cc5a1e67d055e6424dfe806d4e76ea363db52"
    ]
  ],
  [
    "functions/runtime/reading/reading-evidence-boundary.js",
    [
      "5492651adaa35ec9f02c25e52e0c6182055ae09e",
      "c8f45b85280ad959abd87e65e61b3fc05926d09098c9c043e5e611e3faf32dcd",
      "7c395b860b274c63fd0ea450d887436397aff7fe",
      "aa7cbb19ca6fff6dd6f386f00a41a0d05dc0146ef6e8693b623c37c35400d222"
    ]
  ],
  [
    "functions/runtime/reading/rule-reading.js",
    [
      "7ccf2f0248ab34d0925ffa6169bf59f590503236",
      "03352e4a0ae8d0d9aac9e5c4354c6f5a6e76ec0443b5cd8e7bab98a4762a5fd4",
      "14ed81efca05a3c1a6d29ff5b02ee0dd4da6f8d4",
      "d55319a17fc03d368828e5bc01a34a3292acb38529e599e5fae20b473dfb3506"
    ]
  ],
  [
    "functions/runtime/reconstruction/rule-reconstruction.js",
    [
      "2435b333ed0deb9c42f8051aa12e9e21b9e709cd",
      "f7290e8778bf52276c513874df95a211ed47baca46f0afaeb6b05e507cd464e5",
      "208376ca4c367d3ee7de567bde7e239d7c76a1af",
      "b603a4d51845ab533a3ef80e5195755068e2b2a4f0dae330cdd75e91f2c03174"
    ]
  ]
]);
  assert.equal(pins.size, 10);
  const replacements = changed.filter(file => baselineFiles.includes(file));
  assert.deepEqual(replacements.sort(), [...pins.keys()].sort(), 'PDS_W0_READING_SCOPE_DRIFT');
  const digest = bytes => crypto.createHash('sha256').update(bytes).digest('hex');
  for (const [file, [oldBlob, oldHash, newBlob, newHash]] of pins) {
    for (const [ref, blob, hash] of [[frozen,oldBlob,oldHash], [before,oldBlob,oldHash], [after,newBlob,newHash]]) {
      assert.equal(git(['rev-parse', ref + ':' + file]), blob, 'PDS_W0_READING_BLOB:' + file);
      assert.equal(digest(execFileSync(gitExecutable, ['cat-file','blob',blob])), hash, 'PDS_W0_READING_HISTORY:' + file);
    }
    assert.ok(fs.lstatSync(file).isFile(), file);
    assert.equal(git(['ls-files','--stage','--',file]).split(' ')[0], '100644', file);
    assert.equal(digest(fs.readFileSync(file)), newHash, 'PDS_W0_READING_CURRENT:' + file);
    assert.equal(git(['hash-object','--no-filters',file]), newBlob, file);
  }
  return changed.filter(file => !pins.has(file));
}

// R3.2 approval is separate from the ten R9.4C runtime paths.
// Compare both sides of the recorded transition even if a file is rolled back.
const apiSuccessors = new Map([
  [
    "functions/api/read-runtime.js",
    [
      "0d8328f22ec354d5365d03a9c08cdfdf6e9b559c",
      "dfcd72a25e7289da87763d58cc586906d6cb263f1d2f6b4aa77c5312c8b0ef88",
      "90f755b9de38b98ad2a1cd6515c63f4446415033",
      "281d9112e02ec473cd88aed8a6480b647aec5eb765ca91ed29892ad1168db894"
    ]
  ],
  [
    "functions/api/navigate-runtime.js",
    [
      "d2367a1664bc1b2a23b3b8b4e820022938880b81",
      "5148746542baa77f36fde7f4fd42f621b874b4dbf6d13375efdc572f21da5eb4",
      "32781b840eaeff98bff92cb751f4c3f781073482",
      "c82532174e2104c9a4362c752b950f438ef7dbae9d9db106fa5f19840b03d567"
    ]
  ]
]);
function verifyReadingApi(file) {
  const [oldBlob, oldHash, newBlob, newHash] = apiSuccessors.get(file);
  const digest = bytes => crypto.createHash('sha256').update(bytes).digest('hex');
  for (const [ref, blob, hash] of [
    [contract.baseline.commit, oldBlob, oldHash],
    ['9a14314485d876d7d5a07b950dcf68f5afb35775', oldBlob, oldHash],
    ['3c53c60b11e43fefe46411aba3bbb56968f97235', newBlob, newHash],
    ['a266a433b920adcfd0596ce908ba568effc7d540', newBlob, newHash],
    ['da796611ce900a27130f8f99744e85a474f9cddd', newBlob, newHash]
  ]) {
    assert.equal(git(['rev-parse',ref+':'+file]),blob,'PDS_API_SOURCE:'+file);
    assert.equal(digest(execFileSync(gitExecutable,['cat-file','blob',blob])),hash,'PDS_API_HISTORY:'+file);
  }
  assert.ok(fs.lstatSync(file).isFile(),file);
  assert.equal(git(['ls-files','--stage','--',file]).split(' ')[0],'100644',file);
  assert.equal(digest(fs.readFileSync(file)),newHash,'PDS_API_DRIFT:'+file);
  assert.equal(git(['hash-object','--no-filters',file]),newBlob,file);
  return oldBlob;
}
for (const file of apiSuccessors.keys()) {
  assert.ok(fixture.protectedPaths.includes(file));
  verifyReadingApi(file);
}

for (const protectedPath of fixture.protectedPaths) {
  const baselineFiles = git([
    'ls-tree',
    '-r',
    '--name-only',
    contract.baseline.commit,
    '--',
    protectedPath
  ]).split('\n').filter(Boolean);
  assert.ok(baselineFiles.length > 0, `PDS_W0_PROTECTED_PATH_MISSING_FROM_BASELINE:${protectedPath}`);

  const changedFiles = [...new Set([...git([
    'diff',
    '--name-only',
    contract.baseline.commit,
    '--',
    protectedPath
  ]).split('\n').filter(Boolean), ...git([
    'ls-files', '--others', '--exclude-standard', '--', protectedPath
  ]).split('\n').filter(Boolean)])];
  if (!changedFiles.length) continue;

  // COM-STRIPE-R1 schema was already committed in the user-approved 16a0ca9
  // baseline. Admit that single additive file, not arbitrary schema changes.
  if (protectedPath === 'db/schema' && changedFiles.length === 1 &&
      changedFiles[0] === 'db/schema/commerce-stripe-r1.sql' &&
      !baselineFiles.includes(changedFiles[0])) {
    const accepted = git(['show', `16a0ca903137fdd83cd31e639a119c8c5b3d3c48:${changedFiles[0]}`]).replace(/\r\n?/g, '\n');
    assert.equal(text(changedFiles[0]).trim(), accepted, 'PDS_W0_COMMERCE_SCHEMA_BASELINE_DRIFT');
    continue;
  }

  if (protectedPath === 'functions/runtime') {
    const ecrLocales = read('content/web-production/reconciliation/pds-w0-ecr-full-r1-locale-successor-v1.json');
    assert.equal(ecrLocales.baselineFilesMayChange, false);
    assert.equal(ecrLocales.newUnregisteredFilesAllowed, false);
    // ECR has a three-file successor, but W0 protects the entire runtime tree.
    // Keep locale topology exact and review every non-locale addition separately.
    const additions = admitReadingSuccessor(changedFiles, baselineFiles, contract.baseline.commit);
    const otherChanges = partitionRuntimeTopology(additions, baselineFiles, ecrLocales.files.map(x => x.path));
    for (const entry of ecrLocales.files) {
      assert.equal(baselineFiles.includes(entry.path), false, 'PDS_W0_ECR_BASELINE_FILE_CHANGED');
      assert.equal(canonicalTextSha256(entry.path), entry.sha256, `PDS_W0_ECR_LOCALE_DRIFT:${entry.path}`);
      const committed = git(['show', `${ecrLocales.sourceCommit}:${entry.path}`]).replace(/\r\n?/g, '\n');
      assert.equal(committed, text(entry.path).trim(), `PDS_W0_ECR_LOCALE_BASELINE_MISMATCH:${entry.path}`);
    }
    if (otherChanges.length) {
      const candidate = read('docs/design-system/pds-w0-navigation-topology-migration-candidate-v1.json');
      assert.equal(candidate.pdsBaselineCommit, contract.baseline.commit);
      assert.equal(candidate.changeClass, 'explicit-contract-version-upgrade');
      const admittedPaths = candidate.entries.map(entry => entry.path);
      assert.deepEqual(otherChanges.filter(file => admittedPaths.includes(file)).sort(), [...admittedPaths].sort(), 'PDS_W0_ACCEPTED_RUNTIME_ADDITION_MISSING');
      const pendingPaths = otherChanges.filter(file => !admittedPaths.includes(file));
      for (const entry of candidate.entries) {
        assert.equal(canonicalTextSha256(entry.path), entry.sha256, `PDS_W0_NAV_CANDIDATE_SOURCE_DRIFT:${entry.path}`);
        assert.equal(canonicalTextGitBlobSha(entry.path), entry.gitBlobSha, `PDS_W0_NAV_CANDIDATE_BLOB_DRIFT:${entry.path}`);
      }
      // A candidate and doctrine acceptance are not topology authorization.
      // A reviewed versioned successor is required to admit this migration.
      const admission = read('docs/design-system/pds-w0-navigation-topology-successor-v1.json');
      assert.equal(admission.status, 'EXPLICIT_OWNER_ACCEPTED_ADDITIVE_SOURCE_TOPOLOGY');
      assert.equal(admission.productionActivation, false);
      assert.equal(admission.baselineCommit, contract.baseline.commit);
      assert.equal(admission.candidateSHA256, crypto.createHash('sha256').update(fs.readFileSync(path.join(root, 'docs/design-system/pds-w0-navigation-topology-migration-candidate-v1.json'))).digest('hex'));
      assert.equal(admission.candidateSHA256, '95f119b1fc4987d24ba3d3d88d8c9fb9a5e3b67d8d35abfc50c5f616afccb69e');
      const acceptedReceipt = read(admission.receiptPath);
      assert.equal(canonicalTextSha256(admission.receiptPath), admission.receiptSHA256);
      assert.equal(acceptedReceipt.authority, 'DIRECT_OWNER_MESSAGE');
      assert.equal(acceptedReceipt.candidateID, candidate.registryCode);
      assert.equal(acceptedReceipt.candidateSHA256, admission.candidateSHA256);
      assert.equal(acceptedReceipt.productionActivation, false);
      assert.deepEqual(acceptedReceipt.acceptedEntries, candidate.entries);
      assert.deepEqual(admission.entries, candidate.entries);
      if (pendingPaths.length) {
        const pending = read('docs/design-system/pds-w0-navigation-batch06-topology-candidate-v2.json');
        assert.equal(pending.status, 'PENDING_EXPLICIT_TOPOLOGY_ACCEPTANCE');
        assert.equal(pending.productionActivation, false);
        const financialCandidatePath='docs/design-system/pds-w0-financial-factual-transport-topology-candidate-v1.json';
        const financialCandidate=read(financialCandidatePath);
        const financialAdmission=read('docs/design-system/pds-w0-financial-factual-transport-successor-v1.json');
        const financialCandidateHash=crypto.createHash('sha256').update(fs.readFileSync(path.join(root,financialCandidatePath))).digest('hex');
        assert.equal(financialCandidateHash,'60f2c4bb2806d0fabc45dee16f7aa880cb5637ecd26b2b81ab73a4476939f5bc');
        assert.equal(financialCandidate.status,'PENDING_EXPLICIT_TOPOLOGY_ACCEPTANCE');
        assert.equal(financialCandidate.changeClass,'explicit-contract-version-upgrade');
        assert.equal(financialAdmission.status,'EXPLICIT_OWNER_ACCEPTED_ADDITIVE_SOURCE_TOPOLOGY');
        assert.equal(financialAdmission.predecessorSuccessor,'docs/design-system/pds-w0-navigation-batch06-successor-v2.json');
        assert.equal(financialAdmission.candidatePath,financialCandidatePath);
        assert.equal(financialAdmission.candidateSHA256,financialCandidateHash);
        assert.deepEqual(financialCandidate.entries.map(entry=>entry.path),['functions/runtime/reading/providers/financial-factual-transport.js']);
        assert.equal(financialAdmission.receiptPath,'docs/design-system/pds-w0-financial-factual-transport-human-accept-v1.json');
        assert.equal(canonicalTextSha256(financialAdmission.receiptPath),financialAdmission.receiptSHA256);
        const financialReceipt=read(financialAdmission.receiptPath);
        assert.equal(financialReceipt.authority,'DIRECT_OWNER_MESSAGE');
        assert.equal(financialReceipt.verbatim,'接受 financial-factual-transport 单文件拓扑候选，不授权 provider 调用、付费或部署');
        assert.equal(financialReceipt.candidateID,financialCandidate.candidateID);
        assert.equal(financialReceipt.candidatePath,financialCandidatePath);
        assert.equal(financialReceipt.candidateSHA256,financialCandidateHash);
        for(const record of [financialAdmission,financialReceipt]){
          assert.deepEqual(record.acceptedEntries||record.entries,financialCandidate.entries);
          for(const flag of ['productionActivation','providerCallsAuthorized','paymentsAuthorized','deploymentAuthorized'])assert.equal(record[flag],false);
        }
        for(const flag of ['remoteMigrationAuthorized','commitOrPushAuthorized'])assert.equal(financialReceipt[flag],false);
        for(const entry of financialCandidate.entries){
          assert.equal(canonicalTextSha256(entry.path),entry.sha256,`PDS_W0_FINANCIAL_SOURCE_DRIFT:${entry.path}`);
          assert.equal(canonicalTextGitBlobSha(entry.path),entry.gitBlobSha,`PDS_W0_FINANCIAL_BLOB_DRIFT:${entry.path}`);
        }
        assert.deepEqual(pendingPaths.sort(), [...pending.entries,...financialCandidate.entries].map(entry => entry.path).sort(), 'PDS_W0_UNREGISTERED_RUNTIME_ADDITION');
        for (const entry of pending.entries) {
          assert.equal(canonicalTextSha256(entry.path), entry.sha256, `PDS_W0_PENDING_RUNTIME_SOURCE_DRIFT:${entry.path}`);
          assert.equal(canonicalTextGitBlobSha(entry.path), entry.gitBlobSha, `PDS_W0_PENDING_RUNTIME_BLOB_DRIFT:${entry.path}`);
        }
        const batch06Admission = read('docs/design-system/pds-w0-navigation-batch06-successor-v2.json');
        assert.equal(batch06Admission.status, 'EXPLICIT_OWNER_ACCEPTED_ADDITIVE_SOURCE_TOPOLOGY');
        assert.equal(batch06Admission.productionActivation, false);
        assert.equal(batch06Admission.predecessorSuccessor, 'docs/design-system/pds-w0-navigation-topology-successor-v1.json');
        assert.equal(batch06Admission.candidatePath, 'docs/design-system/pds-w0-navigation-batch06-topology-candidate-v2.json');
        const batch06Hash = crypto.createHash('sha256').update(fs.readFileSync(path.join(root, batch06Admission.candidatePath))).digest('hex');
        assert.equal(batch06Hash, '7a716027c9f36a83e765c84e4889fe4e7bf7cf72e1981a6b56e8ab5dff744beb');
        assert.equal(batch06Admission.candidateSHA256, batch06Hash);
        assert.equal(canonicalTextSha256(batch06Admission.receiptPath), batch06Admission.receiptSHA256);
        const batch06Receipt = read(batch06Admission.receiptPath);
        assert.equal(batch06Receipt.authority, 'DIRECT_OWNER_MESSAGE');
        assert.equal(batch06Receipt.candidateID, pending.candidateID);
        assert.equal(batch06Receipt.candidateSHA256, batch06Hash);
        assert.equal(batch06Receipt.productionActivation, false);
        assert.equal(batch06Receipt.deletionAuthorized, false);
        assert.equal(batch06Receipt.commitOrPushAuthorized, false);
        assert.deepEqual(batch06Receipt.acceptedEntries, pending.entries);
        assert.deepEqual(batch06Admission.entries, pending.entries);
      }
    }
    continue;
  }

  if (protectedPath === 'db/migrations') {
    assert.ok(changedFiles.every(file => !baselineFiles.includes(file) && registeredMigrations.has(file)), 'PDS_W0_UNAUTHORIZED_MIGRATION_CHANGE');
    continue;
  }

  if (protectedPath === transition.protectedPath) {
    assert.deepEqual([...changedFiles].sort(), [...authorizedRuntimePaths].sort(), 'PDS_W0_RUNTIME_PROTECTED_PATH_TOPOLOGY_DRIFT');
    for (const file of changedFiles) assert.equal(baselineFiles.includes(file), false, `PDS_W0_BASELINE_RUNTIME_FILE_CHANGED:${file}`);
    continue;
  }

  const exactBaselineRecovery = changedFiles.every(file => {
    if (!baselineFiles.includes(file) || !exists(file)) return false;
    const originalBlob = apiSuccessors.has(file) ? verifyReadingApi(file) : git(['hash-object', file]);
    return git(['rev-parse', contract.baseline.commit + ':' + file]) === originalBlob;
  });
  assert.equal(exactBaselineRecovery, true, `PDS_W0_UNAUTHORIZED_PROTECTED_PATH_CHANGE:${protectedPath}`);
}

for (const boundary of Object.values(successor.boundaries)) assert.equal(boundary, false);
assert.equal(successor.successorPolicy.failClosed, true);
assert.equal(successor.successorPolicy.deterministic, true);
assert.equal(successor.successorPolicy.exactGitBlobRequired, true);
assert.equal(successor.successorPolicy.exactSha256Required, true);
assert.equal(successor.successorPolicy.textDigestNormalization, 'UTF8_BOM_STRIPPED_LF');
assert.equal(successor.successorPolicy.unregisteredProtectedPathChangeForbidden, true);
assert.equal(successor.successorPolicy.baselineFileModificationOrDeletionForbidden, true);

assert.equal(pkg.scripts['check:pds-w0'], 'node scripts/check-pds-w0-baseline-boundary.mjs');
assert.equal(pkg.scripts['check:pds-w0-current'], 'node scripts/check-pds-w0-current.mjs');
assert.deepEqual(
  pkg.scripts.precheck.split(' && ').slice(0, 3),
  [
    'npm run check:report-provider-spend-protection',
    'npm run check:cloudflare-function-import-compat',
    'node scripts/check-pds-w0-current.mjs'
  ],
  'CLOUDFLARE_FUNCTION_IMPORT_COMPAT_AND_PDS_W0_CURRENT_PRECHECK_ORDER_DRIFT'
);
assert.equal(pkg.scripts.precheck.includes('nodescripts/'), false, 'PDS_W0_CURRENT_PRECHECK_COMMAND_CONCATENATION_DRIFT');

console.log('âœ“ PDS-W0 current protected-path successor passed.');
console.log('âœ“ Frozen PDS-W0 artifacts remain canonical-text exact across LF/CRLF checkout policy; the original WPR-B registry is unchanged.');
console.log('âœ“ HPC2-PRE asset-resolver successor ec25872c is accepted from its exact commit/blob and freeze evidence.');
console.log('âœ“ Four existing WPR resolver identities remain singular; baseline mutation and unregistered drift remain fail-closed.');
