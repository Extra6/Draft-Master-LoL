/**
 * Backtest: ¿el motor predice quién gana una partida real de Diamante 4+ a partir de los 10 campeones y roles?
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
import { masterCount, type LadderMatch } from '../src/ladder/aggregate';
import { loadMasterUnion, DEFAULT_MIN_MASTER } from './_masterList';
import { ladderVs, ladderWith, setLadderRelationsForTest, ladderRelationsAvailable } from '../src/utils/ladderRelations';

const arg = (n: string, d: string) => { const i = process.argv.indexOf(`--${n}`); return i > 0 ? process.argv[i + 1] : d; };
const dir = arg('dir', '.cache/ladder');
const max = Number(arg('max', '3000'));
// --holdout-dir <dir>: solo partidas POSTERIORES al corte de entrenamiento (cut.json de reprocess:ladder --train-frac).
// Con DM_LADDER_META_FILE apuntando a la meta de ese directorio, el ladder encendido ya NO tiene fuga de datos.
// Solo Diamante 4+: con listas en .cache/master/ (npm run master:ladder) se descartan partidas con jugadores de menor rango.
const minMaster = Number(arg('min-master', String(DEFAULT_MIN_MASTER)));
const ml = loadMasterUnion();
if (minMaster > 0 && !ml.puuids.size) console.warn('AVISO: sin listas Diamante 4+ (.cache/master): no se puede verificar el rango; corré npm run master:ladder. Se evalúa SIN verificar.');
const holdoutDir = arg('holdout-dir', '');
const cutMs: number = holdoutDir ? JSON.parse(fs.readFileSync(path.join(holdoutDir, 'cut.json'), 'utf8')).cutMs : 0;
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

// Relaciones entre campeones (sinergias y contras de cualquier rol): solo se miden con la meta de ENTRENAMIENTO (sin fuga).
if (holdoutDir && fs.existsSync(path.join(holdoutDir, 'ladderRelations.json'))) setLadderRelationsForTest(JSON.parse(fs.readFileSync(path.join(holdoutDir, 'ladderRelations.json'), 'utf8')), null);
const relOn = Boolean(holdoutDir) && ladderRelationsAvailable();
const SH = 40; // contracción hacia 50% (misma que los pares del motor)
const shr = (s: { winRate: number; games: number } | null) => (s ? (s.winRate * s.games + 0.5 * SH) / (s.games + SH) - 0.5 : 0);
/** Suma, desde la perspectiva azul, de las ventajas por sinergia (aliados) y por contra (enemigos) entre campeones de cualquier rol. */
function relationFeatures(keys: string[]): { syn: number; cnt: number } {
  const ch = keys.map((k) => k.split('|') as [string, string]);
  let syn = 0, cnt = 0, ns = 0, nc = 0;
  for (const [lo, hi] of [[0, 5], [5, 10]] as const) for (let i = lo; i < hi; i++) for (let j = lo; j < hi; j++) if (i !== j) { const v = shr(ladderWith(ch[i][0], ch[i][1], ch[j][0], ch[j][1])); syn += (lo === 0 ? 1 : -1) * v; ns++; }
  for (let i = 0; i < 5; i++) for (let j = 5; j < 10; j++) { cnt += shr(ladderVs(ch[i][0], ch[i][1], ch[j][0], ch[j][1])) - shr(ladderVs(ch[j][0], ch[j][1], ch[i][0], ch[i][1])); nc += 2; }
  return { syn: ns ? (syn / ns) * 100 : 0, cnt: nc ? (cnt / nc) * 100 : 0 }; // puntos porcentuales medios por relación
}
/** Ventaja de cada línea (azul − rojo, puntos de winrate contraídos) y cuántas partidas respaldan esos cruces. Solo con datos de entrenamiento (sin fuga). */
function laneSignal(blue: { championId: string | null; role: string }[], red: { championId: string | null; role: string }[]): { laneEdge: number[]; support: number } {
  const edges: number[] = []; let games = 0;
  blue.forEach((b, i) => {
    const r = red[i];
    let x: { winRate: number; games: number } | null = null, y: { winRate: number; games: number } | null = null;
    try { x = ladderVs(b.championId as string, b.role as never, r.championId as string, r.role as never); y = ladderVs(r.championId as string, r.role as never, b.championId as string, b.role as never); } catch { /* sin datos */ }
    edges.push((shr(x) - shr(y)) * 100);
    games += (x?.games ?? 0) + (y?.games ?? 0);
  });
  return { laneEdge: edges, support: games / 10 };
}
const rows: { p: number; blueWon: boolean; lane: number; comp: number; t: number; keys: string[]; syn: number; cnt: number; dur: number; patch: string; laneEdge: number[]; support: number }[] = [];
let skipped = 0;
for (let i = 0; i < files.length && rows.length < max; i += step) {
  let m: LadderMatch;
  try { m = JSON.parse(fs.readFileSync(files[i], 'utf8')); } catch { skipped++; continue; }
  const parts = m.info?.participants;
  if (minMaster > 0 && ml.puuids.size && masterCount(m, ml.puuids) < minMaster) { skipped++; continue; }
  if (cutMs && (m.info?.gameEndTimestamp ?? m.info?.gameCreation ?? 0) < cutMs) { skipped++; continue; }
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
    rows.push({ p: rv.overall, blueWon: Boolean(parts.find((x) => x.teamId === 100)?.win), lane: rv.lane, comp: rv.comp, t: m.info?.gameEndTimestamp ?? m.info?.gameCreation ?? 0, keys: [...blue, ...red].map((x) => `${x.championId}|${x.role}`), dur: (m.info?.gameDuration ?? 0) / 60, patch: String(m.info?.gameVersion ?? '').split('.').slice(0, 2).join('.'), ...laneSignal(blue, red), ...(relOn ? relationFeatures([...blue, ...red].map((x) => `${x.championId}|${x.role}`)) : { syn: 0, cnt: 0 }) });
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
console.log(`Ladder ${process.env.DM_DISABLE_LADDER === '1' ? 'APAGADO (medición limpia)' : holdoutDir ? 'ENCENDIDO con meta de entrenamiento y prueba posterior (SIN fuga)' : 'ENCENDIDO (optimista: fuga de datos)'} · ${rows.length} partidas (${skipped} omitidas)`);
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

// ---- Dónde está la señal: el motor cortado por respaldo de datos, duración, parche y línea (para decidir qué datos mejorar primero).
{
  const hitOf = (seg: typeof rows) => { const d = seg.filter((r) => Math.abs(r.p - 50) > 0.01); return { n: d.length, a: d.length ? d.filter((r) => (r.p > 50) === r.blueWon).length / d.length : 0 }; };
  const line = (label: string, seg: typeof rows) => { const h = hitOf(seg); return h.n >= 100 ? `  ${label.padEnd(34)} acierto ${pct(h.a)} ± ${pct(se(h.a, h.n))}  (n=${h.n})` : `  ${label.padEnd(34)} (n=${h.n}, muy pocas)`; };
  console.log('Dónde está la señal del draft:');
  const bySupport = [...rows].sort((a, b) => a.support - b.support);
  [['Respaldo de datos BAJO (tercio)', 0], ['Respaldo MEDIO', 1], ['Respaldo ALTO', 2]].forEach(([l, k]) => console.log(line(`${l}`, bySupport.slice(Math.floor((Number(k) * rows.length) / 3), Math.floor(((Number(k) + 1) * rows.length) / 3)))));
  console.log(`  (partidas de respaldo por cruce: bajo ≤ ${bySupport[Math.floor(rows.length / 3)].support.toFixed(0)}, alto ≥ ${bySupport[Math.floor((2 * rows.length) / 3)].support.toFixed(0)})`);
  [['Partidas cortas (< 25 min)', (r: typeof rows[number]) => r.dur < 25], ['Partidas medias (25–32 min)', (r: typeof rows[number]) => r.dur >= 25 && r.dur < 32], ['Partidas largas (≥ 32 min)', (r: typeof rows[number]) => r.dur >= 32]].forEach(([l, f]) => console.log(line(String(l), rows.filter(f as (r: typeof rows[number]) => boolean))));
  const byPatch = new Map<string, typeof rows>(); rows.forEach((r) => { if (r.patch) byPatch.set(r.patch, [...(byPatch.get(r.patch) ?? []), r]); });
  if (byPatch.size > 1) [...byPatch.entries()].sort().forEach(([pv, seg]) => console.log(line(`Parche ${pv}`, seg)));
  ['TOP', 'JUNGLE', 'MID', 'ADC', 'SUPPORT'].forEach((role, i) => {
    const d = rows.filter((r) => Math.abs(r.laneEdge[i]) > 0.01); const a = d.filter((r) => (r.laneEdge[i] > 0) === r.blueWon).length / (d.length || 1);
    console.log(`  Solo la línea ${role.padEnd(8)}          acierto ${pct(a)} ± ${pct(se(a, d.length || 1))}  (n=${d.length})`);
  });
  const byTime = [...rows].sort((a, b) => a.t - b.t);
  const quarters = [0, 1, 2, 3].map((q) => byTime.slice(Math.floor((q * rows.length) / 4), Math.floor(((q + 1) * rows.length) / 4)));
  console.log(`  Lado azul ganó, por cuarto de la muestra en el tiempo: ${quarters.map((seg) => pct(seg.filter((r) => r.blueWon).length / seg.length)).join(' · ')}`);
}

// ---- Ajuste logístico con validación honesta: entrena con lo MÁS ANTIGUO (70%) y prueba con lo MÁS NUEVO (30%).
// Se compara el motor actual contra el motor + un término de "fuerza del campeón en su rol" (winrate de ladder),
// calculado solo con partidas de entrenamiento (leave-one-out en entrenamiento) → sin fuga hacia la prueba.
rows.sort((a, b) => a.t - b.t);
const cut = Math.floor(rows.length * 0.7);
const tr = rows.slice(0, cut), te = rows.slice(cut);
const K = 40; // contracción hacia 50%
const cnt = new Map<string, [number, number]>();
tr.forEach((r) => r.keys.forEach((k, i) => { const won = i < 5 ? r.blueWon : !r.blueWon; const e = cnt.get(k) ?? [0, 0]; e[0]++; e[1] += won ? 1 : 0; cnt.set(k, e); }));
const strength = (r: typeof rows[number], loo: boolean) => {
  const f = (k: string, i: number) => { const e = cnt.get(k) ?? [0, 0]; let n = e[0], w = e[1]; if (loo) { n -= 1; w -= (i < 5 ? r.blueWon : !r.blueWon) ? 1 : 0; } return (w + 0.5 * K) / (n + K) - 0.5; };
  const b = r.keys.slice(0, 5).reduce((a, k, i) => a + f(k, i), 0), e = r.keys.slice(5).reduce((a, k, i) => a + f(k, i + 5), 0);
  return (b - e) * 10; // diferencia de winrate total del equipo, en "puntos" (×10 para escala de coeficientes)
};
type Feat = (r: typeof rows[number], loo: boolean) => number[];
const F_ENGINE: Feat = (r) => [1, (r.lane - 50) / 10, (r.comp - 50) / 10];
const F_PLUS: Feat = (r, loo) => [1, (r.lane - 50) / 10, (r.comp - 50) / 10, strength(r, loo)];
function logit(train: typeof rows, feat: Feat, loo: boolean) {
  const d = feat(train[0], loo).length; let w = new Array(d).fill(0);
  for (let it = 0; it < 30; it++) {
    const H = Array.from({ length: d }, () => new Array(d).fill(0)); const g = new Array(d).fill(0);
    for (const r of train) {
      const x = feat(r, loo); const p = 1 / (1 + Math.exp(-x.reduce((a, v, i) => a + v * w[i], 0)));
      for (let i = 0; i < d; i++) { g[i] += (Number(r.blueWon) - p) * x[i]; for (let j = 0; j < d; j++) H[i][j] += p * (1 - p) * x[i] * x[j]; }
    }
    for (let i = 0; i < d; i++) H[i][i] += 1e-6;
    const A = H.map((row, i) => [...row, g[i]]);
    for (let c = 0; c < d; c++) { let m = c; for (let r2 = c + 1; r2 < d; r2++) if (Math.abs(A[r2][c]) > Math.abs(A[m][c])) m = r2; [A[c], A[m]] = [A[m], A[c]]; for (let r2 = 0; r2 < d; r2++) if (r2 !== c) { const f = A[r2][c] / A[c][c]; for (let k = c; k < d + 1; k++) A[r2][k] -= f * A[c][k]; } }
    const step = A.map((row, i) => row[d] / row[i]);
    w = w.map((v, i) => v + step[i]);
    if (Math.max(...step.map(Math.abs)) < 1e-7) break;
  }
  // errores estándar desde la inversa del hessiano en el óptimo
  const H = Array.from({ length: d }, () => new Array(d).fill(0));
  for (const r of train) { const x = feat(r, loo); const p = 1 / (1 + Math.exp(-x.reduce((a, v, i) => a + v * w[i], 0))); for (let i = 0; i < d; i++) for (let j = 0; j < d; j++) H[i][j] += p * (1 - p) * x[i] * x[j]; }
  const I = H.map((row, i) => [...row, ...new Array(d).fill(0).map((_, j) => (i === j ? 1 : 0))]);
  for (let c = 0; c < d; c++) { let m = c; for (let r2 = c + 1; r2 < d; r2++) if (Math.abs(I[r2][c]) > Math.abs(I[m][c])) m = r2; [I[c], I[m]] = [I[m], I[c]]; const pv = I[c][c]; for (let k = 0; k < 2 * d; k++) I[c][k] /= pv; for (let r2 = 0; r2 < d; r2++) if (r2 !== c) { const f = I[r2][c]; for (let k = 0; k < 2 * d; k++) I[r2][k] -= f * I[c][k]; } }
  return { w, se: w.map((_, i) => Math.sqrt(Math.max(0, I[i][d + i]))) };
}
const F_SYN: Feat = (r) => [1, (r.lane - 50) / 10, (r.comp - 50) / 10, r.syn];
const F_CNT: Feat = (r) => [1, (r.lane - 50) / 10, (r.comp - 50) / 10, r.cnt];
const F_REL: Feat = (r) => [1, (r.lane - 50) / 10, (r.comp - 50) / 10, r.syn, r.cnt];
const accOn = (m: { w: number[] }, feat: Feat, set: typeof rows) => set.filter((r) => (feat(r, false).reduce((a, v, i) => a + v * m.w[i], 0) > 0) === r.blueWon).length / set.length;
const m1 = logit(tr, F_ENGINE, false), m2 = logit(tr, F_PLUS, true);
const z = (m: { w: number[]; se: number[] }, i: number) => `${m.w[i].toFixed(3)} ± ${(1.96 * m.se[i]).toFixed(3)}`;
console.log(`\nAjuste logístico (entrena con lo más antiguo ${tr.length} · prueba con lo más nuevo ${te.length}); coeficientes por cada 10 puntos (± IC95%):`);
console.log(`  Motor actual:      sesgo azul ${z(m1, 0)} · líneas ${z(m1, 1)} · composición ${z(m1, 2)}`);
console.log(`  + fuerza campeón:  sesgo azul ${z(m2, 0)} · líneas ${z(m2, 1)} · composición ${z(m2, 2)} · fuerza ${z(m2, 3)}`);
const engNow = te.filter((r) => Math.abs(r.p - 50) > 0.01);
const seT = (a: number, n: number) => ` ±${(196 * Math.sqrt((a * (1 - a)) / n)).toFixed(1)}`;
const a0 = engNow.filter((r) => (r.p > 50) === r.blueWon).length / engNow.length, a1 = accOn(m1, F_ENGINE, te), a2 = accOn(m2, F_PLUS, te);
console.log(`  Acierto en la parte de prueba (partidas más nuevas, n=${te.length}):`);
console.log(`    motor actual tal cual ${pct(a0)}${seT(a0, engNow.length)} · reajustado ${pct(a1)}${seT(a1, te.length)} · reajustado + fuerza de campeón ${pct(a2)}${seT(a2, te.length)}`);
// Experimento: pesos propios por línea y confianza según el respaldo de datos (¿un solo peso para todas las líneas es lo mejor?).
{
  const ROLES = ['TOP', 'JUNGLE', 'MID', 'ADC', 'SUPPORT'];
  const conf = (r: typeof rows[number]) => Math.min(1, r.support / 45);
  const F_LANES: Feat = (r) => [1, (r.comp - 50) / 10, ...r.laneEdge.map((e) => e / 10)];
  const F_LANES_C: Feat = (r) => [1, (r.comp - 50) / 10, ...r.laneEdge.map((e) => (e / 10) * conf(r))];
  const F_ONE_C: Feat = (r) => [1, (r.comp - 50) / 10, (r.laneEdge.reduce((a, b) => a + b, 0) / 10) * conf(r)];
  const mL = logit(tr, F_LANES, false), mLC = logit(tr, F_LANES_C, false), mOC = logit(tr, F_ONE_C, false);
  console.log('\nExperimento de pesos por línea (coef. por cada 10 puntos de ventaja, ± IC95%):');
  console.log('  ' + ROLES.map((ro, i) => `${ro} ${z(mL, 2 + i)}`).join(' · ') + `  | composición ${z(mL, 1)}`);
  console.log(`  Acierto de prueba: motor reajustado ${pct(a1)} · pesos por línea ${pct(accOn(mL, F_LANES, te))} · por línea ponderado por respaldo ${pct(accOn(mLC, F_LANES_C, te))} · un peso ponderado por respaldo ${pct(accOn(mOC, F_ONE_C, te))}  (n=${te.length}, ±${(196 * Math.sqrt(0.25 / te.length)).toFixed(1)})`);
}
let relRes: { syn: number; synCi95: number; cnt: number; cntCi95: number; accEngine: number; accRel: number; n: number } | null = null;
if (relOn) {
  const mS = logit(tr, F_SYN, false), mC = logit(tr, F_CNT, false), mR = logit(tr, F_REL, false);
  const aR = accOn(mR, F_REL, te), aE = accOn(m1, F_ENGINE, te);
  relRes = { syn: mR.w[3], synCi95: 1.96 * mR.se[3], cnt: mR.w[4], cntCi95: 1.96 * mR.se[4], accEngine: aE, accRel: aR, n: te.length };
  console.log('\nRelaciones entre campeones (meta de ENTRENAMIENTO, prueba posterior; sin fuga):');
  console.log(`  solo sinergias de aliados:   coef ${z(mS, 3)} · acierto ${pct(accOn(mS, F_SYN, te))}`);
  console.log(`  solo contras entre enemigos: coef ${z(mC, 3)} · acierto ${pct(accOn(mC, F_CNT, te))}`);
  console.log(`  ambas + motor:               sinergias ${z(mR, 3)} · contras ${z(mR, 4)} · acierto ${pct(aR)}${seT(aR, te.length)} (motor reajustado ${pct(aE)})`);
  console.log('  Regla: integrar al motor solo si el coeficiente tiene IC95% que no cruza 0 Y sube el acierto de prueba.');
}
console.log('  Regla: un término solo merece entrar al motor si su coeficiente tiene IC95% que no cruza 0 Y mejora el acierto de prueba.');

// ---- Modelo aprendido + calibración (investigación del motor).
// ¿Un modelo entrenado con las partidas (fuerza de cada campeón EN SU ROL por línea + relaciones + motor) predice mejor que el motor
// a mano? Regresión logística con L2, entrenada con lo más antiguo y probada con lo más nuevo. Se mide acierto, log-loss y Brier
// frente a "siempre el lado más ganador" y frente al motor recalibrado. Una mejora solo cuenta si supera al motor recalibrado por más que el IC95%.
type LRow = typeof rows[number];
const perRole = (r: LRow, loo: boolean): number[] => [0, 1, 2, 3, 4].map((i) => {
  const f = (k: string, idx: number) => { const e = cnt.get(k) ?? [0, 0]; let n = e[0], w = e[1]; if (loo) { n -= 1; w -= (idx < 5 ? r.blueWon : !r.blueWon) ? 1 : 0; } return (w + 0.5 * K) / (n + K) - 0.5; };
  return (f(r.keys[i], i) - f(r.keys[i + 5], i + 5)) * 10;
});
const F_LEARN: Feat = (r, loo) => [1, (r.lane - 50) / 10, (r.comp - 50) / 10, ...perRole(r, loo), ...(relOn ? [r.syn, r.cnt] : [])];
const F_ROLES: Feat = (r, loo) => [1, ...perRole(r, loo)];
function ridge(train: LRow[], feat: Feat, loo: boolean, lambda: number): number[] {
  const d = feat(train[0], loo).length; let w = new Array(d).fill(0);
  for (let it = 0; it < 40; it++) {
    const H = Array.from({ length: d }, () => new Array(d).fill(0)); const g = new Array(d).fill(0);
    for (const r of train) {
      const x = feat(r, loo); const p = 1 / (1 + Math.exp(-x.reduce((a, v, i) => a + v * w[i], 0)));
      for (let i = 0; i < d; i++) { g[i] += (Number(r.blueWon) - p) * x[i]; for (let j = 0; j < d; j++) H[i][j] += p * (1 - p) * x[i] * x[j]; }
    }
    for (let i = 1; i < d; i++) { g[i] -= lambda * w[i]; H[i][i] += lambda; } // el sesgo no se regulariza
    H[0][0] += 1e-6;
    const A = H.map((row, i) => [...row, g[i]]);
    for (let c = 0; c < d; c++) { let m = c; for (let r2 = c + 1; r2 < d; r2++) if (Math.abs(A[r2][c]) > Math.abs(A[m][c])) m = r2; [A[c], A[m]] = [A[m], A[c]]; for (let r2 = 0; r2 < d; r2++) if (r2 !== c) { const f = A[r2][c] / A[c][c]; for (let k = c; k <= d; k++) A[r2][k] -= f * A[c][k]; } }
    const step = A.map((row, i) => row[d] / row[i]);
    w = w.map((v, i) => v + step[i]);
    if (Math.max(...step.map(Math.abs)) < 1e-7) break;
  }
  return w;
}
const probs = (w: number[], feat: Feat, set: LRow[]) => set.map((r) => 1 / (1 + Math.exp(-feat(r, false).reduce((a, v, i) => a + v * w[i], 0))));
const score = (ps: number[], set: LRow[]) => {
  let ll = 0, br = 0, hit = 0;
  ps.forEach((p, i) => { const y = Number(set[i].blueWon); const pc = Math.min(1 - 1e-9, Math.max(1e-9, p)); ll -= y * Math.log(pc) + (1 - y) * Math.log(1 - pc); br += (p - y) ** 2; if ((p > 0.5) === set[i].blueWon) hit++; });
  return { acc: hit / set.length, logloss: ll / set.length, brier: br / set.length };
};
const base = tr.filter((r) => r.blueWon).length / tr.length;
const constScore = score(te.map(() => base), te);
const wEng = ridge(tr, F_ENGINE, false, 0);
const engScore = score(probs(wEng, F_ENGINE, te), te);
const lambdas = [1, 10, 100, 1000];
// λ elegido SOLO con una parte de validación del entrenamiento (nunca con la prueba).
const vcut = Math.floor(tr.length * 0.8); const trA = tr.slice(0, vcut), trV = tr.slice(vcut);
const bestLam = lambdas.map((l) => ({ l, ll: score(probs(ridge(trA, F_LEARN, true, l), F_LEARN, trV), trV).logloss })).sort((a, b) => a.ll - b.ll)[0].l;
const wLearn = ridge(tr, F_LEARN, true, bestLam);
const learnScore = score(probs(wLearn, F_LEARN, te), te);
const wRoles = ridge(tr, F_ROLES, true, bestLam);
const rolesScore = score(probs(wRoles, F_ROLES, te), te);
const nT = te.length, ci = (a: number) => 1.96 * Math.sqrt((a * (1 - a)) / nT);
console.log(`\nModelo aprendido y calibración (entrena ${tr.length} · prueba ${te.length}; λ=${bestLam} elegido en validación interna):`);
const line = (name: string, sc: { acc: number; logloss: number; brier: number }) => console.log(`  ${name.padEnd(46)} acierto ${pct(sc.acc)} ± ${pct(ci(sc.acc))} · log-loss ${sc.logloss.toFixed(4)} · Brier ${sc.brier.toFixed(4)}`);
line('Siempre el lado más ganador (constante)', constScore);
line('Motor recalibrado (sesgo + líneas + comp.)', engScore);
line('Solo fuerza de campeón por línea (5 variables)', rolesScore);
line(`Aprendido: motor + fuerza por línea${relOn ? ' + relaciones' : ''}`, learnScore);
console.log(`  Mejora de log-loss del aprendido vs motor recalibrado: ${(engScore.logloss - learnScore.logloss).toFixed(4)} (positivo = mejor). Pesos aprendidos: ${wLearn.map((v) => v.toFixed(2)).join(', ')}`);
// ---- H1/H3 (docs/research_signals.md): features por ATRIBUTOS de equipo (diferencia azul−rojo, ≤ 20 dimensiones) en vez de pares de campeones.
// Mismo protocolo: entrena con lo viejo, λ elegido solo en validación interna, mide en lo nuevo. Se compara con la constante y el motor recalibrado.
{
  const attrOf = new Map<LRow, number[]>();
  const getAttr = (r: LRow): number[] => { let v = attrOf.get(r); if (!v) { v = draftKeysAttributeFeatures(r.keys).values; attrOf.set(r, v); } return v; };
  const nAll = ATTRIBUTE_FEATURE_NAMES.length;
  const F_A14: Feat = (r) => [1, ...getAttr(r).slice(0, 14)];
  const F_A20: Feat = (r) => [1, ...getAttr(r).slice(0, nAll)];
  const F_A_ENG: Feat = (r) => [1, (r.lane - 50) / 10, (r.comp - 50) / 10, ...getAttr(r).slice(0, nAll)];
  const fitPick = (f: Feat) => {
    const lam = lambdas.map((l) => ({ l, ll: score(probs(ridge(trA, f, false, l), f, trV), trV).logloss })).sort((a, b) => a.ll - b.ll)[0].l;
    const w = ridge(tr, f, false, lam);
    return { lam, w, sc: score(probs(w, f, te), te), p: probs(w, f, te) };
  };
  console.log(`\nFeatures por atributos (H1/H3; ${nAll} dimensiones, λ elegido en validación interna):`);
  for (const [name, f] of [['Atributos H1 (14)', F_A14], [`Atributos H1+H3 (${nAll})`, F_A20], ['Motor recalibrado + atributos', F_A_ENG]] as const) {
    try {
      const m = fitPick(f);
      line(`${name} λ=${m.lam}`, m.sc);
      const dLL = te.map((r, i) => { const y = Number(r.blueWon); const pe2 = Math.min(1 - 1e-9, Math.max(1e-9, probs(wEng, F_ENGINE, te)[i])); const pa = Math.min(1 - 1e-9, Math.max(1e-9, m.p[i])); return -(y * Math.log(pa) + (1 - y) * Math.log(1 - pa)) + (y * Math.log(pe2) + (1 - y) * Math.log(1 - pe2)); });
      const mu = dLL.reduce((a, v) => a + v, 0) / dLL.length, sdv = Math.sqrt(dLL.reduce((a, v) => a + (v - mu) ** 2, 0) / Math.max(1, dLL.length - 1));
      console.log(`    log-loss vs motor recalibrado (pareado): ${mu >= 0 ? '+' : ''}${mu.toFixed(5)} ± ${(1.96 * sdv / Math.sqrt(dLL.length)).toFixed(5)} (negativo = mejor que el motor)`);
      if (name.startsWith('Atributos H1+H3')) console.log('    coeficientes: ' + ['sesgo', ...ATTRIBUTE_FEATURE_NAMES].map((n2, i) => `${n2}=${m.w[i].toFixed(3)}`).join(' · '));
    } catch (e) { console.log(`  ${name}: no se pudo ajustar (${(e as Error).message})`); }
  }
}
// Fiabilidad del motor recalibrado: probabilidad predicha vs frecuencia real por décimas.
const pe = probs(wEng, F_ENGINE, te); const rel: { lo: number; hi: number; n: number; pred: number; real: number }[] = [];
const order = pe.map((p, i) => ({ p, y: te[i].blueWon })).sort((a, b) => a.p - b.p);
for (let b = 0; b < 5; b++) { const seg = order.slice(Math.floor((b * order.length) / 5), Math.floor(((b + 1) * order.length) / 5)); if (!seg.length) continue; rel.push({ lo: seg[0].p, hi: seg[seg.length - 1].p, n: seg.length, pred: seg.reduce((a, x) => a + x.p, 0) / seg.length, real: seg.filter((x) => x.y).length / seg.length }); }
console.log('  Fiabilidad (quintiles de probabilidad del motor recalibrado: predicha → real): ' + rel.map((x) => `${pct(x.pred)}→${pct(x.real)} (n=${x.n})`).join(' · '));
console.log('  Regla: solo vale cambiar el motor si el aprendido mejora acierto Y log-loss frente al motor recalibrado por más que el IC95%.');
// Pesos para mostrar una probabilidad honesta en la app: se ajustan sobre las partidas de PRUEBA (sus puntajes de línea/comp. no vieron su resultado).
const wCal = ridge(te, F_ENGINE, false, 0);
const calScore = score(probs(wCal, F_ENGINE, te), te);
console.log(`  PESOS_CALIBRACION [sesgo azul, línea/10, comp/10] = ${JSON.stringify(wCal.map((v) => Number(v.toFixed(4))))} (n=${nT}; log-loss ${calScore.logloss.toFixed(4)} vs constante ${constScore.logloss.toFixed(4)})`);
const learned = { calibration: { weights: wCal, n: nT, logloss: calScore.logloss }, n: nT, lambda: bestLam, constant: constScore, engine: engScore, roles: rolesScore, learned: learnScore, reliability: rel };

// ---- Motores retadores (solo investigación): ideas simples y distintas, medidas con las mismas partidas de prueba y contra el motor actual.
import { CHALLENGERS, type DraftLookups } from '../src/research/challengerEngines';
import { draftKeysAttributeFeatures, ATTRIBUTE_FEATURE_NAMES } from '../src/research/attributeFeatures';
const lookupsFor = (r: LRow): DraftLookups => {
  const ch = r.keys.map((k) => k.split('|') as [string, string]);
  const cs = (k: string) => { const e = cnt.get(k) ?? [0, 0]; return ((e[1] + 0.5 * K) / (e[0] + K) - 0.5) * 100; };
  return {
    keys: r.keys,
    strength: (slot) => cs(r.keys[slot]),
    vs: (a, b) => (relOn ? (() => { const x = ladderVs(ch[a][0], ch[a][1], ch[b][0], ch[b][1]); return x ? shr(x) * 100 : null; })() : null),
    withAlly: (a, b) => (relOn ? (() => { const x = ladderWith(ch[a][0], ch[a][1], ch[b][0], ch[b][1]); return x ? shr(x) * 100 : null; })() : null),
  };
};
const chal: { id: string; name: string; idea: string; decided: number; forced: number; accDecided: number; accForced: number; vsEngine: { onlyEngine: number; onlyThis: number; z: number } }[] = [];
if (te.length > 50) {
  const fallbackBlue = base >= 0.5; // sin información, se apuesta por el lado que más ganó en entrenamiento
  const engHit = te.map((r) => Math.abs(r.p - 50) > 0.01 ? (r.p > 50) === r.blueWon : (fallbackBlue === r.blueWon));
  console.log(`\nMotores retadores (solo investigación) en ${te.length} partidas de prueba; sin dato se apuesta por el lado ${fallbackBlue ? 'azul' : 'rojo'} (el que más ganó en entrenamiento):`);
  for (const e of CHALLENGERS) {
    if (e.needsRelations && !relOn) continue;
    const hits = te.map((r) => { const sc = e.score(lookupsFor(r)); return { dec: Math.abs(sc) > 1e-9, hit: Math.abs(sc) > 1e-9 ? (sc > 0) === r.blueWon : fallbackBlue === r.blueWon }; });
    const dec = hits.filter((h) => h.dec);
    const accF = hits.filter((h) => h.hit).length / hits.length, accD = dec.length ? dec.filter((h) => h.hit).length / dec.length : 0;
    let oE = 0, oT = 0; hits.forEach((h, i) => { if (engHit[i] && !h.hit) oE++; else if (!engHit[i] && h.hit) oT++; });
    const z = oE + oT ? (oT - oE) / Math.sqrt(oE + oT) : 0;
    chal.push({ id: e.id, name: e.name, idea: e.idea, decided: dec.length, forced: hits.length, accDecided: accD, accForced: accF, vsEngine: { onlyEngine: oE, onlyThis: oT, z } });
  }
  const engAcc = engHit.filter(Boolean).length / te.length;
  console.log(`  ${'Motor'.padEnd(40)} acierto (±IC95)       con predicción   vs motor actual (z pareado)`);
  console.log(`  ${'Motor actual (referencia)'.padEnd(40)} ${pct(engAcc)} ± ${pct(ci(engAcc))}`);
  for (const c of [...chal].sort((a, b) => b.accForced - a.accForced)) {
    const verdict = Math.abs(c.vsEngine.z) < 1.96 ? 'empate estadístico' : c.vsEngine.z > 0 ? 'MEJOR que el actual' : 'PEOR que el actual';
    console.log(`  ${c.name.padEnd(40)} ${pct(c.accForced)} ± ${pct(ci(c.accForced))}   ${(c.decided / c.forced * 100).toFixed(0).padStart(3)}% decide    z=${c.vsEngine.z.toFixed(2).padStart(5)} ${verdict}`);
  }
  console.log('  Ideas: ' + CHALLENGERS.filter((e) => !e.needsRelations || relOn).map((e) => `${e.name}: ${e.idea}`).join(' | '));
}

// --dump <archivo> (o DM_BACKTEST_DUMP): predicción por partida, para comparar dos versiones del motor sobre EXACTAMENTE las mismas partidas.
const dumpOut = arg('dump', process.env.DM_BACKTEST_DUMP || '');
if (dumpOut) {
  // `prob` = probabilidad de victoria azul que el producto muestra (winProbability.ts) calculada con el motor de ESTE árbol;
  // si el commit comparado es anterior a ese módulo, se omite y engine-compare compara solo accuracy.
  const writeDump = (wp: ((lane: number, comp: number) => number) | null) => fs.writeFileSync(dumpOut, JSON.stringify(rows.map((r) => ({
    id: `${r.t}:${r.keys.join(',')}`, p: r.p, lane: r.lane, comp: r.comp, blueWon: r.blueWon, t: r.t, patch: r.patch,
    ...(wp ? { prob: wp(r.lane, r.comp) } : {}),
  }))));
  import('../src/engines/winProbability').then((m) => writeDump(m.winProbabilityFromScores)).catch(() => writeDump(null));
}

// --json <archivo>: resumen máquina-legible (lo usa scripts/record_backtest.ts para el historial semanal).
const jsonOut = arg('json', '');
if (jsonOut) {
  const g = acc((r: any) => r.p), l = acc((r: any) => r.lane), c = acc((r: any) => r.comp);
  const q = [0, 1, 2, 3].map((i) => { const seg = decided.slice(Math.floor((i * decided.length) / 4), Math.floor(((i + 1) * decided.length) / 4)); return { n: seg.length, acc: seg.length ? seg.filter((r) => (r.p > 50) === r.blueWon).length / seg.length : null }; });
  fs.writeFileSync(jsonOut, JSON.stringify({
    holdout: Boolean(holdoutDir), matches: rows.length, blueRate,
    global: { acc: g.acc, n: g.n, ci95: 1.96 * Math.sqrt((g.acc * (1 - g.acc)) / g.n) },
    lanes: { acc: l.acc, n: l.n }, comp: { acc: c.acc, n: c.n }, quartiles: q,
    relations: relRes,
    learned, challengers: chal,
    refit: { engine: a0, refit: a1, plusStrength: a2, strengthCoef: m2.w[3], strengthCi95: 1.96 * m2.se[3], n: te.length },
    weightMix: [0, 0.1, 0.2, 0.3, 0.4, 0.5].map((wl) => { const ok = (set: typeof rows) => { const d = set.filter((r) => Math.abs(wl * r.lane + (1 - wl) * r.comp - 50) > 1e-6); return d.length ? d.filter((r) => (wl * r.lane + (1 - wl) * r.comp > 50) === r.blueWon).length / d.length : null; }; return { lane: wl, train: ok(tr), test: ok(te) }; }),
    coef: { lane: m1.w[1], laneCi95: 1.96 * m1.se[1], comp: m1.w[2], compCi95: 1.96 * m1.se[2] },
  }));
}

// ---- ¿Qué peso deberían tener las líneas en el valor global? (hoy 0.4 líneas / 0.6 composición)
// Acierto con cada mezcla, en entrenamiento y en prueba, sobre valores SIN redondear. Si 0.0 o 0.2 no es peor que 0.4
// en ambos tramos, el peso actual de líneas no está respaldado por los datos.
console.log('\nPeso de líneas en el valor global (acierto en entrenamiento / en prueba):');
for (const wl of [0, 0.1, 0.2, 0.3, 0.4, 0.5]) {
  const ok = (set: typeof rows) => { const d = set.filter((r) => Math.abs(wl * r.lane + (1 - wl) * r.comp - 50) > 1e-6); return d.filter((r) => (wl * r.lane + (1 - wl) * r.comp > 50) === r.blueWon).length / d.length; };
  console.log(`  líneas ${wl.toFixed(1)} / composición ${(1 - wl).toFixed(1)}${wl === 0.4 ? '  ← actual' : ''}: ${pct(ok(tr))} / ${pct(ok(te))}${seT(ok(te), te.length)}`);
}
