/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * Verificador de presupuesto de bundle y datos servidos (T8).
 *
 * Lee los chunks JS de `dist/assets/` (tras `npm run build`) y los JSON de datos de `src/data/`
 * (`ladderMeta.json`, `ladderBuilds.json`, `ladderDrafts.json`, `ladderRelations.json`),
 * reporta tamaño crudo y gzip, y los compara contra `docs/bundle-budget.json`.
 * Falla (exit 1) si algún artefacto supera su presupuesto +10%.
 *
 * Uso:
 *   npx tsx scripts/check_bundle_budget.ts
 *   npx tsx scripts/check_bundle_budget.ts --init   (regenera docs/bundle-budget.json redondeando al 5% superior)
 */

import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';

const DIST_ASSETS = path.resolve('dist/assets');
const BUDGET_PATH = path.resolve('docs/bundle-budget.json');
const DATA_FILES = [
  'src/data/ladderMeta.json',
  'src/data/ladderBuilds.json',
  'src/data/ladderDrafts.json',
  'src/data/ladderRelations.json',
];
const FAIL_MARGIN = 1.10; // falla si supera presupuesto +10%

interface EntrySize {
  raw: number;
  gzip: number;
}

interface BudgetFile {
  note: string;
  tolerancePct: number;
  jsTotal: EntrySize;
  jsChunks: Record<string, EntrySize>;
  dataFiles: Record<string, EntrySize>;
}

function measureFile(filePath: string): EntrySize {
  const buf = fs.readFileSync(filePath);
  return { raw: buf.length, gzip: zlib.gzipSync(buf, { level: 9 }).length };
}

function roundUp5Pct(bytes: number): number {
  return Math.ceil(bytes * 1.05);
}

function fmtKb(bytes: number): string {
  return `${(bytes / 1024).toFixed(1)} KB`;
}

function normalizeChunkKey(filename: string): string {
  // Quita el hash de Vite para que el presupuesto sea estable entre builds: index-ABC123.js -> index.js
  return filename.replace(/-[A-Za-z0-9_-]{6,}(?=\.js$)/, '');
}

function collectCurrent(): { jsChunks: Record<string, EntrySize>; jsTotal: EntrySize; dataFiles: Record<string, EntrySize> } {
  if (!fs.existsSync(DIST_ASSETS)) {
    console.error(`ERROR: no existe ${DIST_ASSETS}. Ejecutá "npm run build" primero.`);
    process.exit(1);
  }
  const jsFiles = fs.readdirSync(DIST_ASSETS).filter((f) => f.endsWith('.js')).sort();
  const jsChunks: Record<string, EntrySize> = {};
  let totalRaw = 0;
  let totalGzip = 0;
  for (const f of jsFiles) {
    const s = measureFile(path.join(DIST_ASSETS, f));
    const key = normalizeChunkKey(f);
    jsChunks[key] = jsChunks[key]
      ? { raw: jsChunks[key].raw + s.raw, gzip: jsChunks[key].gzip + s.gzip }
      : s;
    totalRaw += s.raw;
    totalGzip += s.gzip;
  }

  const dataFiles: Record<string, EntrySize> = {};
  for (const rel of DATA_FILES) {
    const abs = path.resolve(rel);
    if (!fs.existsSync(abs)) {
      console.warn(`AVISO: falta ${rel}`);
      continue;
    }
    dataFiles[rel] = measureFile(abs);
  }
  return { jsChunks, jsTotal: { raw: totalRaw, gzip: totalGzip }, dataFiles };
}

function initBudget(): void {
  const cur = collectCurrent();
  const budget: BudgetFile = {
    note: 'Presupuesto inicial redondeado al 5% superior tras npm run build. check_bundle_budget.ts falla si algún artefacto supera presupuesto +10%. Para actualizar tras un cambio justificado: npx tsx scripts/check_bundle_budget.ts --init',
    tolerancePct: 10,
    jsTotal: { raw: roundUp5Pct(cur.jsTotal.raw), gzip: roundUp5Pct(cur.jsTotal.gzip) },
    jsChunks: Object.fromEntries(
      Object.entries(cur.jsChunks).map(([k, v]) => [k, { raw: roundUp5Pct(v.raw), gzip: roundUp5Pct(v.gzip) }])
    ),
    dataFiles: Object.fromEntries(
      Object.entries(cur.dataFiles).map(([k, v]) => [k, { raw: roundUp5Pct(v.raw), gzip: roundUp5Pct(v.gzip) }])
    ),
  };
  fs.mkdirSync(path.dirname(BUDGET_PATH), { recursive: true });
  fs.writeFileSync(BUDGET_PATH, JSON.stringify(budget, null, 2) + '\n');
  console.log(`Presupuesto guardado en ${path.relative(process.cwd(), BUDGET_PATH)}`);
}

function checkBudget(): void {
  if (!fs.existsSync(BUDGET_PATH)) {
    console.error(`ERROR: no existe ${BUDGET_PATH}. Ejecutá con --init primero.`);
    process.exit(1);
  }
  const budget = JSON.parse(fs.readFileSync(BUDGET_PATH, 'utf8')) as BudgetFile;
  const cur = collectCurrent();
  const failures: string[] = [];

  const checkEntry = (label: string, actual: EntrySize, expected: EntrySize | undefined) => {
    if (!expected) {
      console.log(`  NEW   ${label.padEnd(36)} raw=${fmtKb(actual.raw).padStart(10)}  gzip=${fmtKb(actual.gzip).padStart(9)}  (sin presupuesto previo)`);
      return;
    }
    const rawLimit = expected.raw * FAIL_MARGIN;
    const gzLimit = expected.gzip * FAIL_MARGIN;
    const rawPct = ((actual.raw / expected.raw - 1) * 100).toFixed(1);
    const gzPct = ((actual.gzip / expected.gzip - 1) * 100).toFixed(1);
    const over = actual.raw > rawLimit || actual.gzip > gzLimit;
    const tag = over ? 'FAIL ' : 'OK   ';
    console.log(
      `  ${tag} ${label.padEnd(36)} raw=${fmtKb(actual.raw).padStart(10)} (${rawPct}% vs ${fmtKb(expected.raw)})  gzip=${fmtKb(actual.gzip).padStart(9)} (${gzPct}% vs ${fmtKb(expected.gzip)})`
    );
    if (over) {
      failures.push(`${label}: raw=${actual.raw} (límite ${Math.round(rawLimit)}), gzip=${actual.gzip} (límite ${Math.round(gzLimit)})`);
    }
  };

  console.log('== Chunks JS (dist/assets) ==');
  for (const [k, v] of Object.entries(cur.jsChunks)) checkEntry(k, v, budget.jsChunks[k]);
  checkEntry('TOTAL JS', cur.jsTotal, budget.jsTotal);

  console.log('\n== Datos JSON (src/data) ==');
  for (const [k, v] of Object.entries(cur.dataFiles)) checkEntry(k, v, budget.dataFiles[k]);

  if (failures.length > 0) {
    console.error(`\ncheck_bundle_budget: ${failures.length} exceso(s) sobre presupuesto +${budget.tolerancePct}%:`);
    for (const f of failures) console.error(`  - ${f}`);
    process.exit(1);
  }
  console.log('\ncheck_bundle_budget: OK (dentro de presupuesto +10%).');
}

if (process.argv.includes('--init')) initBudget();
else checkBudget();
