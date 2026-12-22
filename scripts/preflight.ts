/**
 * Preflight único de higiene antes de subir cambios o correr CI (T8).
 * Uso:
 *   npx tsx scripts/preflight.ts [--lock-hashes path/to/hashes.json]
 *
 * Verifica:
 *  1. SHA-256 de package.json, package-lock.json, desktop/package.json, desktop/package-lock.json
 *     (si se pasa --lock-hashes, compara contra la referencia; si no, imprime los hashes actuales).
 *  2. node scripts/build_api.mjs --check
 *  3. npx tsc --noEmit
 *  4. npx tsx scripts/test_i18n.ts
 *  5. npx tsx scripts/test_engine_golden.ts
 */
import crypto from 'node:crypto';
import fs from 'node:fs';
import { spawnSync } from 'node:child_process';

const LOCK_FILES = ['package.json', 'package-lock.json', 'desktop/package.json', 'desktop/package-lock.json'] as const;

function sha256(file: string): string {
  return crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex');
}

function runCheck(label: string, cmd: string, args: string[]): { ok: boolean; detail: string } {
  const res = spawnSync(cmd, args, { encoding: 'utf8' });
  const ok = res.status === 0;
  const tail = ((res.stdout ?? '') + '\n' + (res.stderr ?? '')).trim().split('\n').slice(-2).join(' | ');
  return { ok, detail: `${label}: ${ok ? 'OK' : `FALLA (exit=${res.status})`} — ${tail}` };
}

const hashesIdx = process.argv.indexOf('--lock-hashes');
const hashesFile = hashesIdx > 0 ? process.argv[hashesIdx + 1] : null;
const failures: string[] = [];

const currentHashes: Record<string, string> = {};
for (const f of LOCK_FILES) {
  currentHashes[f] = fs.existsSync(f) ? sha256(f) : 'MISSING';
}

if (hashesFile) {
  const expected = JSON.parse(fs.readFileSync(hashesFile, 'utf8')) as Record<string, string>;
  const mismatched = LOCK_FILES.filter((f) => expected[f] && expected[f] !== currentHashes[f]);
  if (mismatched.length > 0) {
    failures.push(`lockfiles modificados: ${mismatched.join(', ')}`);
    console.log(`lockfiles: FALLA — ${mismatched.join(', ')}`);
  } else {
    console.log('lockfiles: OK (coinciden con referencia)');
  }
} else {
  console.log('lockfiles: INFO (sin --lock-hashes; hashes actuales SHA-256):');
  for (const f of LOCK_FILES) console.log(`  ${f}: ${currentHashes[f]}`);
}

const checks: Array<[string, string, string[]]> = [
  ['build_api --check', 'node', ['scripts/build_api.mjs', '--check']],
  ['tsc --noEmit', 'npx', ['tsc', '--noEmit']],
  ['test_i18n', 'npx', ['tsx', 'scripts/test_i18n.ts']],
  ['test_engine_golden', 'npx', ['tsx', 'scripts/test_engine_golden.ts']],
];

for (const [label, cmd, args] of checks) {
  const r = runCheck(label, cmd, args);
  console.log(r.detail);
  if (!r.ok) failures.push(label);
}

if (failures.length > 0) {
  console.error(`\nPREFLIGHT: FALLA — ${failures.join('; ')}`);
  process.exit(1);
}
console.log('\nPREFLIGHT: OK — todos los chequeos pasaron.');
