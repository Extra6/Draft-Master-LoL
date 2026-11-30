/**
 * Backtest: ¿el motor predice quién gana una partida real de Master+ a partir de los 10 campeones y roles?
 * Lee las partidas descargadas por build_ladder_meta (.cache/ladder/<REGION>/*.json). Solo lectura, sin red.
 *
 *   npx tsx scripts/backtest_ladder.ts [--dir .cache/ladder] [--max 3000]
 *   DM_DISABLE_LADDER=1 npx tsx scripts/backtest_ladder.ts     ← sin evidencia de ladder (medición limpia)
 *
 * IMPORTANTE: ladderMeta.json se construyó con estas mismas partidas, así que con el ladder encendido el resultado
 * es optimista (fuga de datos). La cifra honesta es la de DM_DISABLE_LADDER=1; la diferencia entre ambas mide cuánto
 * se está "memorizando". Referencia: ~50% = azar; el lado azul gana ~51-52% en SoloQ por sí solo.
 */
import fs from 'node:fs';
import path from 'node:path';
import type { DraftState, Role } from '../src/types';
import { realizedValue } from '../src/engines/decision/evaluator';
import { resolveDraftmasterChampionId } from '../src/utils/championNumericKeys';
import type { LadderMatch } from '../src/ladder/aggregate';

const arg = (n: string, d: string) => { const i = process.argv.indexOf(`--${n}`); return i > 0 ? process.argv[i + 1] : d; };
const dir = arg('dir', '.cache/ladder');
const max = Number(arg('max', '3000'));
const POS: Record<string, Role> = { TOP: 'TOP', JUNGLE: 'JUNGLE', MIDDLE: 'MID', BOTTOM: 'ADC', UTILITY: 'SUPPORT' };
const ROLES: Role[] = ['TOP', 'JUNGLE', 'MID', 'ADC', 'SUPPORT'];

if (!fs.existsSync(dir)) { console.error(`No existe ${dir}. Primero corré npm run build:ladder (la caché queda en .cache/ladder).`); process.exit(1); }
const files: string[] = [];
for (const r of fs.readdirSync(dir)) {
  const d = path.join(dir, r);
  if (fs.statSync(d).isDirectory()) for (const f of fs.readdirSync(d)) if (f.endsWith('.json')) files.push(path.join(d, f));
}
files.sort(); // orden estable
const step = Math.max(1, Math.floor(files.length / max));

const rows: { p: number; blueWon: boolean; lane: number; comp: number }[] = [];
let skipped = 0;
for (let i = 0; i < files.length && rows.length < max; i += step) {
  let m: LadderMatch;
  try { m = JSON.parse(fs.readFileSync(files[i], 'utf8')); } catch { skipped++; continue; }
  const parts = m.info?.participants;
  if (!parts || parts.length !== 10 || m.info?.queueId !== 420 || (m.info?.gameDuration ?? 0) < 900) { skipped++; continue; }
  const side = (team: number) => ROLES.map((role) => {
    const p = parts.find((x) => x.teamId === team && POS[(x.teamPosition || '').toUpperCase()] === role);
    const id = p ? resolveDraftmasterChampionId({ numericKey: p.championId, riotChampionName: p.championName }) : null;
    return { championId: id, role, isAssigned: Boolean(id) };
  });
  const blue = side(100), red = side(200);
  if ([...blue, ...red].some((s) => !s.championId)) { skipped++; continue; }
  const draft = { bluePicks: blue, redPicks: red, blueBans: [], redBans: [], turnIndex: 20, playerSide: 'BLUE' } as unknown as DraftState;
  try {
    const rv = realizedValue(draft, 'BLUE');
    rows.push({ p: rv.overall, blueWon: Boolean(parts.find((x) => x.teamId === 100)?.win), lane: rv.lane, comp: rv.comp });
  } catch { skipped++; }
}
if (rows.length < 50) { console.error(`Muy pocas partidas evaluables (${rows.length}).`); process.exit(2); }

const acc = (f: (r: typeof rows[number]) => number) => {
  const dec = rows.filter((r) => Math.abs(f(r) - 50) > 0.01);
  return { n: dec.length, acc: dec.filter((r) => (f(r) > 50) === r.blueWon).length / dec.length };
};
const blueRate = rows.filter((r) => r.blueWon).length / rows.length;
const pct = (x: number) => (x * 100).toFixed(1) + '%';
const se = (a: number, n: number) => 1.96 * Math.sqrt((a * (1 - a)) / n);
console.log(`Ladder ${process.env.DM_DISABLE_LADDER === '1' ? 'APAGADO (medición limpia)' : 'ENCENDIDO (optimista: fuga de datos)'} · ${rows.length} partidas (${skipped} omitidas)`);
console.log(`Base: el lado azul ganó ${pct(blueRate)}; predecir siempre azul acierta ${pct(Math.max(blueRate, 1 - blueRate))}`);
for (const [name, f] of [['Valor global (línea + composición)', (r: any) => r.p], ['Solo líneas', (r: any) => r.lane], ['Solo composición', (r: any) => r.comp]] as const) {
  const a = acc(f); console.log(`${name.padEnd(36)} acierto ${pct(a.acc)} ± ${pct(se(a.acc, a.n))}  (n=${a.n})`);
}
// Calibración: ¿más confianza del motor = más acierto?
const sorted = [...rows].sort((a, b) => Math.abs(a.p - 50) - Math.abs(b.p - 50));
console.log('Por tramo de confianza (|valor − 50|, de menor a mayor):');
for (let q = 0; q < 4; q++) {
  const seg = sorted.slice(Math.floor((q * sorted.length) / 4), Math.floor(((q + 1) * sorted.length) / 4));
  const hit = seg.filter((r) => (r.p > 50) === r.blueWon && Math.abs(r.p - 50) > 0.01).length / seg.length;
  console.log(`  Q${q + 1} (|Δ| ${Math.abs(seg[0].p - 50).toFixed(1)}–${Math.abs(seg[seg.length - 1].p - 50).toFixed(1)}): acierto ${pct(hit)}`);
}
