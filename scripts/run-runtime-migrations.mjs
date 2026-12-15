import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { fileURLToPath } from 'node:url';
import {
  applyRuntimeMigrations,
  verifyMigrationChecksums
} from '../functions/runtime/migrations/migration-runner.js';
import {
  createSqliteD1Adapter,
  loadRuntimeMigrations
} from './runtime-migration-loader.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const args=process.argv.slice(2),selector=args.filter(x=>x.startsWith('--profile='));
if(selector.length>1)throw Error('RUNTIME_MIGRATION_PROFILE_DUPLICATE');
const profile=selector[0]?.slice('--profile='.length);
if(selector.length&& !profile)throw Error('RUNTIME_MIGRATION_PROFILE_REQUIRED');
const positional=args.filter(x=>!x.startsWith('--profile='));
if(positional.length>2)throw Error('RUNTIME_MIGRATION_ARGUMENTS_INVALID');
const { migrations } = loadRuntimeMigrations(root,profile===undefined?{}:{profile});
const [command = '--check', databasePath] = positional;

if (command === '--check') {
  await verifyMigrationChecksums(migrations);
  console.log(
    `✓ ${migrations.length} Runtime migrations are ordered, present, and checksum-valid.`
  );
  process.exit(0);
}

if (command !== '--apply-local') {
  throw new Error(
    'Usage: node scripts/run-runtime-migrations.mjs ' +
    '[--check | --apply-local <sqlite-file>] [--profile=production-membership-22]'
  );
}
if (!databasePath) {
  throw new Error('--apply-local requires an explicit SQLite file path.');
}

const resolvedPath = path.resolve(process.cwd(), databasePath);
const database = new DatabaseSync(resolvedPath);
database.exec('PRAGMA foreign_keys = ON;');

try {
  const result = await applyRuntimeMigrations({
    db: createSqliteD1Adapter(database),
    migrations
  });
  console.log(
    result.applied.length
      ? `✓ Applied ${result.applied.length} migration(s) to ${resolvedPath}.`
      : `✓ ${resolvedPath} is already up to date.`
  );
} finally {
  database.close();
}

