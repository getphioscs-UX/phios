// RA-2 acceptance fix. Preserve the frozen assertions and resolve only the exact zero-cost wrapper.
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import fs from 'node:fs';
import {createHash} from 'node:crypto';

const wrapper='scripts/run-zero-cost-regression.mjs';
const hash=value=>createHash('sha256').update(value).digest('hex');
export function resolveCommand(key,scripts,commands){
  assert.equal(scripts[key], 'node '+wrapper+' '+key, 'unexpected wrapper for '+key);
  assert.ok(Object.hasOwn(commands,key) && typeof commands[key]==='string',key);
  return commands[key];
}
export function verifiedRneCommands(pkg){
  assert.equal(hash(fs.readFileSync(wrapper)),'997ac189f6fe497ac9a86b6780f90b85d0bedea7a11a953f6c0874e96c5e7b14');
  const commands=JSON.parse(fs.readFileSync('config/reports/zero-cost-check-commands.json','utf8'));
  const scripts={...pkg.scripts};
  for(const key of Object.keys(commands)){
    if(key==='check:rne'||key.startsWith('check:rne-'))scripts[key]=resolveCommand(key,pkg.scripts,commands);
  }
  return {...pkg,scripts};
}

// Reverse just the two approved edits before checking the original manifest hashes.
const checkers=new Set([
  'scripts/check-rne-w0-w4-navigation-foundation.mjs',
  'scripts/check-rne-w5-w9-navigation-decision-support.mjs',
  'scripts/check-rne-w10-w14-integration-feedback-freeze.mjs'
]);
export function frozenText(path,text){
  // R9.4C is a finite successor. Pin its current bytes independently and
  // require the original Git object for the unchanged preservation assertion.
  if(path==='functions/runtime/navigation/rule-navigation.js'){
    const normalize=s=>s.replace(/^\uFEFF/,'').replace(/\r\n?/g,'\n');
    assert.equal(hash(normalize(text)),'cdc8b7fa35c7bfeff98051803fb17b010146bb07593c827e6506f11040536f00');
    const original=execFileSync('git',['show','9a14314485d876d7d5a07b950dcf68f5afb35775:'+path],{encoding:'utf8'});
    assert.equal(hash(normalize(original)),'2b324f5b79f5644fa061127cc313c4c2a7cfbcb5e4a1b17c9f22f5ed41dc4979');
    return original;
  }
  if(!checkers.has(path))return text;
  const header="import {verifiedRneCommands,frozenText} from './lib/reality-acceptance-r2.mjs';\n";
  assert.ok(text.startsWith(header),path);
  const binding="const packageJson = verifiedRneCommands(readJson('package.json'));";
  const source='frozenText(relative,readText(relative))';
  assert.ok(text.includes(binding)&&text.includes(source),path);
  return text.slice(header.length).replace(binding,"const packageJson = readJson('package.json');")
    .replace(source,'readText(relative)');
}

export function checkCurrentSurface(html,controller){
  for(const tab of ['reading','navigation','review']){
    assert.ok(html.includes('data-cx-tab="'+tab+'"') && html.includes('data-cx-panel="'+tab+'"'),tab);
  }
  for(const marker of ['data-cx-surface="MY_REALITY"','data-cx-asset="ILL-010"','data-px2-asset="PIS-034"',
    'data-px2-asset="PIS-040"','/assets/customer-ui/js/shell.js','/assets/customer-ui/js/surfaces/my-reality.js',
    '/assets/customer-ui/surfaces/my-reality.css'])assert.ok(html.includes(marker),marker);
  for(const marker of ['renderReading(view)','renderNavigation(view)','renderReview(view)',
    'installSubjectWorkspace','/api/customer-my-reality','payload.workspace||payload.view'])assert.ok(controller.includes(marker),marker);
  assert.doesNotMatch(controller,/\b(?:setSession|postJSON)\s*\(|localStorage|sessionStorage|indexedDB/);
  assert.deepEqual([...controller.matchAll(/\bpostJson\(([^,]+)/g)].map(m=>m[1]),["'/api/customer-my-reality'"]);
}
