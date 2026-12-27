/**
 * CLI del adaptador HISTÓRICO: JSONL de `eval_recommender --export-picks` → JSON de vectores pareados (formato `SealedInput` sin `calib`).
 * Solo datos históricos: exige --sealed-manifest (aborta si algún matchId está en él) y rechaza timestamps > corte del protocolo.
 *   npx tsx scripts/historical_adapter.ts --picks picks.jsonl --a <ranker> --b <ranker> --c <ranker> --sealed-manifest sealed_manifest.json --out paired.json
 */
import fs from 'node:fs';
import { adaptPickRecords, type PickRecord } from '../src/research/sealedAdapter';
const arg = (n: string, d = '') => { const i = process.argv.indexOf(`--${n}`); return i >= 0 && process.argv[i + 1] ? process.argv[i + 1] : d; };
const PROTOCOL_CUTOFF_MS = 1797897599000;
const picks = arg('picks'), mf = arg('sealed-manifest'), out = arg('out', 'paired_historical.json');
if (!picks || !mf || !arg('a') || !arg('b') || !arg('c')) { console.error('Uso: --picks f.jsonl --a R --b R --c R --sealed-manifest m.json [--out f.json]'); process.exit(1); }
const forbid = new Set<string>((JSON.parse(fs.readFileSync(mf, 'utf8')).matchIds ?? []) as string[]);
if (!forbid.size) { console.error('manifiesto sellado vacío o ilegible: se aborta (fail-closed).'); process.exit(1); }
const recs: PickRecord[] = fs.readFileSync(picks, 'utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l));
const r = adaptPickRecords(recs, { rankers: { a: arg('a'), b: arg('b'), c: arg('c') }, forbidIds: forbid, maxTimestampMs: PROTOCOL_CUTOFF_MS, maxDropFraction: 0.02 });
fs.writeFileSync(out, JSON.stringify(r));
console.log(`Adaptador histórico: ${r.report.matchesKept}/${r.report.matchesSeen} partidas · descarte ${(r.report.dropFraction * 100).toFixed(2)}% · sha ${r.report.outputSha256}`);
