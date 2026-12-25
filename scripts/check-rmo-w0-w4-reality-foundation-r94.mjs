import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';

const original = 'scripts/check-rmo-w0-w4-reality-foundation.mjs';
const book = 'functions/runtime/formation/book-1-runtime-model.js';
const base = 'content/runtime/reality-model-runtime';
const json = file => JSON.parse(fs.readFileSync(file));
const audit = json(base + '/audits/rmo-reality-model-authority-audit-v1.json');
const freeze = json(base + '/freeze/rmo-w0-w4-reality-foundation-freeze-v1.json');
const source = ref => execFileSync('git', ['show', ref + ':' + book]);
const digest = bytes => createHash('sha256').update(bytes).digest('hex');
function checkCurrent() {
  const bytes = fs.readFileSync(book);
  assert.deepEqual(bytes, source('3c53c60b11e43fefe46411aba3bbb56968f97235'));
  assert.equal(digest(bytes), '5d578676b06599109ecaaa499404e2aef93c969069949652ba3075fb798c86df');
  assert.equal(digest(fs.readFileSync(original)), '97ec60f172e514b708555ba1cf8d5534e9e115aee0f3ef951c030e20b93ec7ec');
}
checkCurrent();
const previous = source('9a14314485d876d7d5a07b950dcf68f5afb35775');
assert.equal(digest(previous), audit.inspectedAuthorities.find(a => a.reference === book).sha256);
// Run the unmodified frozen verifier against current dependencies with only
// its single superseded authority supplied from the pinned historical commit.
fs.mkdirSync('.tmp', {recursive:true});
const root = fs.mkdtempSync(path.resolve('.tmp/rmo-w0-'));
try {
  for (const file of new Set([original, base, 'content/runtime/input-case-runtime',
    'content/governance/reality-data-governance', 'content/governance/canonical-master-work',
    'scripts/lib/input-case-runtime', 'scripts/lib/reality-model-runtime',
    ...audit.inspectedAuthorities.map(a => a.reference), ...freeze.frozenOutputs])) {
    const target = path.resolve(root, file);
    assert(target.startsWith(root + path.sep));
    if (file !== book) fs.cpSync(file, target, {recursive:true});
  }
  fs.mkdirSync(path.dirname(path.join(root, book)), {recursive:true});
  fs.writeFileSync(path.join(root, book), previous);
  execFileSync(process.execPath, [path.join(root, original)], {stdio:'inherit'});
  checkCurrent();
} finally {
  fs.rmSync(root, {recursive:true, force:true});
}
