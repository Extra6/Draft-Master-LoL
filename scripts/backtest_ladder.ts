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
// Calibración: ¿más confianza del motor = más acierto? (los empates exactos no cuentan: no predicen nada)
const decided = rows.filter((r) => Math.abs(r.p - 50) > 0.01).sort((a, b) => Math.abs(a.p - 50) - Math.abs(b.p - 50));
console.log(`Por tramo de confianza (|valor − 50|, de menor a mayor; ${rows.length - decided.length} empates excluidos):`);
for (let q = 0; q < 4; q++) {
  const seg = decided.slice(Math.floor((q * decided.length) / 4), Math.floor(((q + 1) * decided.length) / 4));
  const hit = seg.filter((r) => (r.p > 50) === r.blueWon).length / seg.length;
  console.log(`  Q${q + 1} (|Δ| ${Math.abs(seg[0].p - 50).toFixed(1)}–${Math.abs(seg[seg.length - 1].p - 50).toFixed(1)}): acierto ${pct(hit)} ± ${pct(se(hit, seg.length))}  (n=${seg.length})`);
}

// Ajuste logístico con validación cruzada simple: ¿qué peso le corresponde a líneas y a composición según los datos?
function logit(train: typeof rows) {
  let w = [0, 0, 0]; // sesgo, líneas, composición (en unidades de 10 puntos)
  const X = (r: typeof rows[number]) => [1, (r.lane - 50) / 10, (r.comp - 50) / 10];
  for (let it = 0; it < 25; it++) {
    const H = [[0, 0, 0], [0, 0, 0], [0, 0, 0]]; const g = [0, 0, 0];
    for (const r of train) {
      const x = X(r); const p = 1 / (1 + Math.exp(-(w[0] * x[0] + w[1] * x[1] + w[2] * x[2])));
      for (let i = 0; i < 3; i++) { g[i] += (Number(r.blueWon) - p) * x[i]; for (let j = 0; j < 3; j++) H[i][j] += p * (1 - p) * x[i] * x[j]; }
    }
    for (let i = 0; i < 3; i++) H[i][i] += 1e-6;
    // resolver H·d = g (Gauss 3×3)
    const A = H.map((row, i) => [...row, g[i]]);
    for (let c = 0; c < 3; c++) { let m = c; for (let r2 = c + 1; r2 < 3; r2++) if (Math.abs(A[r2][c]) > Math.abs(A[m][c])) m = r2; [A[c], A[m]] = [A[m], A[c]]; for (let r2 = 0; r2 < 3; r2++) if (r2 !== c) { const f = A[r2][c] / A[c][c]; for (let k = c; k < 4; k++) A[r2][k] -= f * A[c][k]; } }
    const d = [A[0][3] / A[0][0], A[1][3] / A[1][1], A[2][3] / A[2][2]];
    w = w.map((v, i) => v + d[i]);
    if (Math.max(...d.map(Math.abs)) < 1e-7) break;
  }
  const cov = [0, 1, 2].map((i) => 0); void cov;
  return { w, X };
}
const cut = Math.floor(rows.length * 0.7);
const tr = rows.slice(0, cut), te = rows.slice(cut);
const fit = logit(tr);
const predOk = (r: typeof rows[number]) => { const x = fit.X(r); return (fit.w[0] * x[0] + fit.w[1] * x[1] + fit.w[2] * x[2] > 0) === r.blueWon; };
const eng = te.filter((r) => Math.abs(r.p - 50) > 0.01);
console.log(`\nAjuste logístico (70% entrena / 30% prueba, n=${tr.length}/${te.length}); coeficientes por cada 10 puntos de diferencia:`);
console.log(`  sesgo del lado azul ${fit.w[0].toFixed(3)} · líneas ${fit.w[1].toFixed(3)} · composición ${fit.w[2].toFixed(3)}`);
console.log(`  (0 = sin poder predictivo; 0.2 ≈ +5 pts de probabilidad por cada 10 pts de ventaja)`);
console.log(`  Acierto en la parte de prueba: motor actual ${pct(eng.filter((r) => (r.p > 50) === r.blueWon).length / eng.length)} · modelo ajustado ${pct(te.filter(predOk).length / te.length)}`);
