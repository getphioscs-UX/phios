import {effectivePackageScripts,registeredCheckerCommandMatches} from './lib/effective-package-scripts.mjs';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {createHash} from 'node:crypto';
import {spawnSync} from 'node:child_process';
const pkg=JSON.parse(fs.readFileSync('package.json','utf8'));
const commands=JSON.parse(fs.readFileSync('config/reports/zero-cost-check-commands.json','utf8'));
for(const key of ['precheck','check','postcheck','build:pages','check:pages-build'])assert(pkg.scripts[key].includes('run-zero-cost-regression.mjs'));
assert.equal(process.env.REPORT_PROVIDER_LIVE_ALLOWED,'false');assert.equal(process.env.REPORT_ZERO_COST_REPLAY,'true');
const effective = effectivePackageScripts(pkg);
assert.equal(effective.scripts.check, commands.check);
assert.equal(pkg.scripts.check, 'node scripts/run-zero-cost-regression.mjs check');
assert.throws(() => effectivePackageScripts({scripts:{check:'node scripts/run-zero-cost-regression.mjs postcheck'}}), /ZERO_COST_ALIAS_MISMATCH/);
assert.throws(() => effectivePackageScripts({scripts:{'check:missing-command':'node scripts/run-zero-cost-regression.mjs check:missing-command'}}), /ZERO_COST_COMMAND_MISSING/);
assert(registeredCheckerCommandMatches('check:hdr-w0',effective.scripts['check:hdr-w0'],'node scripts/check-hdr-w0-human-design-runtime-foundation.mjs'));
assert.equal(registeredCheckerCommandMatches('check:hdr-w0','node scripts/unregistered-checker.mjs','node scripts/check-hdr-w0-human-design-runtime-foundation.mjs'),false);
const successors=JSON.parse(fs.readFileSync('config/reports/zero-cost-check-successors.json','utf8'));
assert.equal(successors.historicalFreezesRewritten,false);
assert.equal(successors.semanticAuthorityChanged,false);
assert.equal(successors.productionAdmissionGranted,false);
const textSha=p=>createHash('sha256').update(fs.readFileSync(p,'utf8').replace(/^\uFEFF/,'').replace(/\r\n?/g,'\n')).digest('hex');
for(const record of successors.files){
 assert.equal(textSha(record.historicalPath),record.historicalTextSha256,'FROZEN_CHECKER_DRIFT:'+record.historicalPath);
 assert.equal(textSha(record.currentPath),record.currentTextSha256,'CHECK_SUCCESSOR_DRIFT:'+record.currentPath);
 assert(record.commands.length);
 for(const key of record.commands)assert(commands[key]?.includes(record.currentPath),'CHECK_SUCCESSOR_ROUTE_DRIFT:'+key);
}
// Exact accepted checker lineage: reconstruct the complete pre-change checker.
function reconstructAstZwrChecker(current){
 const digest=s=>createHash('sha256').update(s).digest('hex');
 assert.equal(digest(current),'2248cdd2fd72a921627d69bb9ee807933b58841390b8a7069e7dfcd75f67724b','AST_ZWR_CHECK_UNKNOWN_DELTA');
 const inserted="import {currentZwrBranchDisplayPredecessor} from './lib/pr22-release-r5-exact-successor-r1.mjs';\n";
 const old="const normalized=fs.readFileSync(resolvedPath,'utf8').replace(/\\r\\n/g,'\\n');";
 const next="const normalized=currentZwrBranchDisplayPredecessor(row.path,fs.readFileSync(resolvedPath)).toString('utf8').replace(/\\r\\n/g,'\\n');";
 assert.equal(current.split(inserted).length,2,'AST_ZWR_CHECK_EXACT_IMPORT');assert.equal(current.split(next).length,2,'AST_ZWR_CHECK_EXACT_CALL');
 const predecessor=current.replace(inserted,'').replace(next,old);
 assert.equal(digest(predecessor),'3d2b5b0d16f6458eb9d0500dcd20664d633ffe217311cdfeff3b058ac827a3ad','AST_ZWR_CHECK_COMPLETE_PREDECESSOR');return predecessor;
}
const astCheck=successors.files.find(r=>r.currentPath==='scripts/check-ast-fp-zero-cost-current.mjs'),astLineage=astCheck.successorHistory.at(-1);
assert.equal(astLineage.reconciliationRef,'content/professional/ast-full-production/acceptance/ast-zwr-branch-check-successor-v10.json');
const lineageBytes=fs.readFileSync(astLineage.reconciliationRef);assert.equal(createHash('sha256').update(lineageBytes).digest('hex'),'1b2f4ee503a1f0ce549a6057083bbe4cdc416ac9d46c6e1ba310b6a62a5863f9','AST_ZWR_LINEAGE_RECORD_DRIFT');
assert.equal(astLineage.reconciliationSha256,'1b2f4ee503a1f0ce549a6057083bbe4cdc416ac9d46c6e1ba310b6a62a5863f9');
const lineage=JSON.parse(lineageBytes);assert.equal(astCheck.historicalTextSha256,lineage.historicalTextSha256);assert.equal(astLineage.previousTextSha256,lineage.previousTextSha256);assert.equal(astCheck.currentTextSha256,lineage.currentTextSha256);
for(const key of ['historicalFreezesRewritten','semanticAuthorityChanged','productionAdmissionGranted'])assert.equal(lineage[key],false);
const astCurrent=fs.readFileSync(astCheck.currentPath,'utf8').replace(/^\uFEFF/,'').replace(/\r\n?/g,'\n');reconstructAstZwrChecker(astCurrent);
for(const changed of [astCurrent+'\n',astCurrent.replace('assert.equal(current.baselineCommit','assert.equal(current.baselineCommit+"UNREVIEWED"'),astCurrent.replace('currentZwrBranchDisplayPredecessor(row.path,','currentZwrBranchDisplayPredecessor(row.badPath,')])assert.throws(()=>reconstructAstZwrChecker(changed),/AST_ZWR_CHECK_UNKNOWN_DELTA/);
const code=`import assert from 'node:assert/strict';import https from 'node:https';assert.equal(process.env.REPORT_PROVIDER_LIVE_ALLOWED,'false');assert.equal(process.env.REPORT_ZERO_COST_REPLAY,'true');await assert.rejects(()=>fetch('https://api.openai.com/v1/responses',{method:'POST'}),/ZERO_COST_REPLAY_NETWORK_BLOCKED/);await assert.rejects(()=>fetch('https://arbitrary-provider.invalid/compose',{method:'POST'}),/ZERO_COST_REPLAY_NETWORK_BLOCKED/);assert.throws(()=>https.request('https://api.openai.com/v1/responses',{method:'POST'}),/ZERO_COST_REPLAY_NETWORK_BLOCKED/);console.log('ZERO_COST_CHILD_PASS');`;
const child=spawnSync(process.execPath,['--input-type=module','-e',code],{encoding:'utf8',env:{...process.env,REPORT_PROVIDER_LIVE_ALLOWED:'true',OPENAI_API_KEY:'FAKE_NOT_A_CREDENTIAL'}});
assert.equal(child.status,0,child.stderr);assert(child.stdout.includes('ZERO_COST_CHILD_PASS'));
for(const [key,value] of Object.entries(pkg.scripts))if(/^check:/.test(key)&&!value.includes('run-zero-cost-regression')&&!value.includes('npm run check:legacy'))throw Error('UNGUARDED_REGRESSION_ALIAS:'+key);
const evidence={recordedAt:new Date().toISOString(),npmHooksGuarded:true,ordinaryRegressionAliasesGuarded:true,pagesBuildGuarded:true,liveOptInOverriddenInRegression:true,nodeChildGuardInherited:true,fetchAndHttpsPaidRequestsBlockedBeforeNetwork:true,arbitraryExternalPostBlocked:true,nonNodeProviderCredentialsRemovedByRunner:true,providerCalls:0,providerCost:0,fullHistoricalSuiteExecuted:false,commandCount:Object.keys(commands).length};
// Accepted evidence is immutable. Each ordinary run overwrites only its ignored receipt.
const receiptDirectory='.runtime-evidence/report-provider-spend-protection';
fs.mkdirSync(receiptDirectory,{recursive:true});fs.writeFileSync(`${receiptDirectory}/current.json`,JSON.stringify(evidence,null,2)+'\n');
console.log('PASS ordinary npm checks/builds: inherited zero-cost guard denies paid network even when parent requests live mode.');
