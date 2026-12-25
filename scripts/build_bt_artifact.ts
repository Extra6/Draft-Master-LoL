/**
 * Trains a compact Bradley-Terry (+ optional PairLogistic) artifact with 14-day recency weighting
 * from a cached draft entries JSON (`EvalDraftEntry[]`) and writes a bundle-safe artifact JSON.
 *
 * Usage:
 *   npx tsx scripts/build_bt_artifact.ts --entries path/to/evalEntries.json [--out src/data/btArtifact.json]
 *     [--half-life-days 14] [--max-pairs 4000] [--bt-only]
 *
 * Never fabricates data: exits non-zero if the input file does not exist or has fewer than 100 valid matches.
 */
import fs from 'node:fs';
import path from 'node:path';
import type { EvalDraftEntry } from '../src/research/recommenderEval';
import { trainBradleyTerrySelectLambda } from '../src/research/bradleyTerry';
import { trainPairLogisticSelect } from '../src/research/pairLogistic';
import { packBtArtifact } from '../src/utils/btArtifact';

const arg = (name: string, fallback = '') => {
  const i = process.argv.indexOf(`--${name}`);
  return i >= 0 && i + 1 < process.argv.length ? process.argv[i + 1] : fallback;
};
const hasFlag = (name: string) => process.argv.includes(`--${name}`);

const entriesPath = arg('entries');
const outPath = arg('out', 'src/data/btArtifact.json');
const halfLifeDays = Number(arg('half-life-days', '14'));
const maxPairs = Number(arg('max-pairs', '4000'));
const btOnly = hasFlag('bt-only');

if (!entriesPath || !fs.existsSync(entriesPath)) {
  console.error(`Input entries file not found: ${entriesPath || '(missing --entries)'}`);
  process.exit(1);
}

const raw = JSON.parse(fs.readFileSync(entriesPath, 'utf8'));
const entries: EvalDraftEntry[] = Array.isArray(raw) ? raw : Array.isArray(raw?.entries) ? raw.entries : [];
if (entries.length < 100) {
  console.error(`Insufficient entries (${entries.length}, minimum 100 required).`);
  process.exit(1);
}

const btRes = trainBradleyTerrySelectLambda(entries, [5, 20, 80, 320], { recencyHalfLifeDays: halfLifeDays });
const ally = new Map<string, number>();
const cross = new Map<string, number>();
let lamPair: number | null = null;
let gamma = btRes.model.gamma;
let beta = btRes.model.beta;

if (!btOnly) {
  const pairRes = trainPairLogisticSelect(entries, btRes.model.lambda, [100, 400, 1600], 200, halfLifeDays);
  lamPair = pairRes.model.lamPair;
  gamma = pairRes.model.gamma;
  const pairBeta = new Map<string, number>();
  for (const [k, v] of pairRes.model.w) {
    if (k.startsWith('a:')) ally.set(k, v);
    else if (k.startsWith('x:')) cross.set(k, v);
    else pairBeta.set(k, v);
  }
  beta = pairBeta;
}

const patches: Record<string, number> = {};
for (const e of entries) {
  if (e.patch) patches[e.patch] = (patches[e.patch] ?? 0) + 1;
}

const artifact = packBtArtifact({
  meta: {
    trainedAt: new Date().toISOString(),
    trainMatches: entries.length,
    recencyHalfLifeDays: halfLifeDays,
    lamChamp: btRes.model.lambda,
    lamPair,
    gamma,
    patches: Object.keys(patches).length ? patches : undefined,
  },
  beta,
  ally: btOnly ? undefined : ally,
  cross: btOnly ? undefined : cross,
  maxPairs,
});

fs.mkdirSync(path.dirname(outPath), { recursive: true });
const tmp = `${outPath}.tmp`;
fs.writeFileSync(tmp, JSON.stringify(artifact));
fs.renameSync(tmp, outPath);
console.log(
  `Wrote ${outPath}: matches=${entries.length} beta=${Object.keys(artifact.beta).length} ` +
  `ally=${Object.keys(artifact.ally ?? {}).length} cross=${Object.keys(artifact.cross ?? {}).length} ` +
  `lamChamp=${artifact.meta.lamChamp} lamPair=${artifact.meta.lamPair ?? 'none'} halfLife=${halfLifeDays}d`,
);
