/**
 * Análisis reproducible de las 296 configuraciones históricas (cohorte común estricta) a partir de los artifacts recuperados.
 * Entrada: --dir <eval_artifacts extraídos de la rama research-data> --run <runId> ; salida: --write docs/research/config_analysis.json
 * Reglas: NO se elige el "mejor" sobre los mismos datos con los que se reporta: selección en una mitad de los shards, confirmación en la otra
 * (y al revés, cross-fitting). Los 247 Σ{…} son combinaciones Borda de 8 miembros: no son 247 modelos independientes.
 */
import fs from 'node:fs';
import path from 'node:path';
const arg = (n: string, d = '') => { const i = process.argv.indexOf(`--${n}`); return i > 0 ? process.argv[i + 1] : d; };
const dir = arg('dir', '/tmp/ev/eval_artifacts'), runId = Number(arg('run', '51758704275'));
const idx = JSON.parse(fs.readFileSync(path.join(dir, 'index.json'), 'utf8')) as any[];
interface Sh { shard: number; names: string[]; d: number[]; se: number[]; n: number; top10: number[]; pairs: Map<string, { d: number; se: number }>; matchIds: string[]; manifest: any; train: number; test: number }
const shards: Sh[] = [];
for (const a of idx) { if (a.runId !== runId || !/shard/.test(a.name)) continue; const f = a.files.find((x: string) => /eval_rec_\d+\.json\.gz$/.test(x)); if (!f) continue;
  const j = JSON.parse(fs.readFileSync(path.join(dir, f.replace(/\.gz$/, '')), 'utf8')); const cc = j.commonCohort; if (!cc) continue;
  const by = new Map<string, any>(cc.reports.map((r: any) => [r.name, r])); const pairs = new Map<string, { d: number; se: number }>();
  for (const p of cc.paired) pairs.set(`${p.nameA}␟${p.nameB}`, { d: p.diffAminusB.meanDiff, se: p.diffAminusB.se });
  shards.push({ shard: j.shard, names: cc.systemNames, d: cc.systemNames.map((n: string) => by.get(n).winnerMinusLoser.meanDiff), se: cc.systemNames.map((n: string) => by.get(n).winnerMinusLoser.se), n: by.get(cc.systemNames[0]).winnerMinusLoser.n, top10: cc.systemNames.map((n: string) => by.get(n).top10Rate), pairs, matchIds: cc.manifest.matchIds, manifest: cc.manifest, train: j.trainCount, test: j.testCount }); }
shards.sort((a, b) => a.shard - b.shard);
if (shards.length !== 12) throw new Error(`se esperaban 12 shards con cohorte común, hay ${shards.length}`);
const names = shards[0].names; for (const s of shards) if (s.names.join('|') !== names.join('|')) throw new Error('los shards no comparten el mismo conjunto de sistemas');
const S = names.length;
const pool = (ix: number[], sys: number) => { let w = 0, wd = 0; for (const i of ix) { const v = shards[i].se[sys] ** 2; w += 1 / v; wd += shards[i].d[sys] / v; } const m = wd / w, se = Math.sqrt(1 / w); return { d: m, se, lo: m - 1.96 * se, hi: m + 1.96 * se }; };
const all = shards.map((_, i) => i), even = all.filter((i) => i % 2 === 0), odd = all.filter((i) => i % 2 === 1);
const pooled = names.map((_, k) => pool(all, k));
const Q = names.map((_, k) => { const p = pooled[k]; return shards.reduce((a, s) => a + ((s.d[k] - p.d) / s.se[k]) ** 2, 0); });
const normCdf = (z: number) => { const t = 1 / (1 + 0.2316419 * Math.abs(z)); const d = 0.3989423 * Math.exp(-z * z / 2); const p = d * t * (0.3193815 + t * (-0.3565638 + t * (1.781478 + t * (-1.821256 + t * 1.330274)))); return z > 0 ? 1 - p : p; };
const pv = pooled.map((p) => 2 * (1 - normCdf(Math.abs(p.d / p.se))));
// Holm sobre 296 pruebas (H0: Δ=0, dos colas)
const ord = pv.map((p, i) => [p, i] as const).sort((a, b) => a[0] - b[0]); const holm = Array(S).fill(false); for (let r = 0; r < S; r++) { if (ord[r][0] <= 0.05 / (S - r)) holm[ord[r][1]] = true; else break; }
const rank = (a: number[]) => { const o = a.map((v, i) => [v, i] as const).sort((x, y) => x[0] - y[0]); const r = Array(a.length).fill(0); o.forEach(([, i], k) => (r[i] = k)); return r; };
const corr = (x: number[], y: number[]) => { const mx = x.reduce((a, b) => a + b) / x.length, my = y.reduce((a, b) => a + b) / y.length; let sxy = 0, sxx = 0, syy = 0; x.forEach((v, i) => { sxy += (v - mx) * (y[i] - my); sxx += (v - mx) ** 2; syy += (y[i] - my) ** 2; }); return { r: sxy / Math.sqrt(sxx * syy), slope: sxy / sxx }; };
const dSel = [even, odd].map((ix) => names.map((_, k) => pool(ix, k).d)); const dConf = [odd, even].map((ix) => names.map((_, k) => pool(ix, k)));
const cf = [0, 1].map((h) => { const sel = dSel[h]; const best = sel.indexOf(Math.max(...sel)); const top5 = rank(sel).map((r, i) => [r, i]).sort((a, b) => (b[0] as number) - (a[0] as number)).slice(0, 5).map((x) => x[1] as number); return { selectedOn: h === 0 ? 'shards pares' : 'shards impares', confirmedOn: h === 0 ? 'shards impares' : 'shards pares', best: names[best], selectionDeltaPp: +(100 * sel[best]).toFixed(2), confirmationDeltaPp: +(100 * dConf[h][best].d).toFixed(2), confirmationCI95Pp: [+(100 * dConf[h][best].lo).toFixed(2), +(100 * dConf[h][best].hi).toFixed(2)], winrateBaselineOnConfirmationPp: +(100 * dConf[h][names.indexOf('winrate')].d).toFixed(2), top5MeanConfirmationPp: +(100 * top5.reduce((a, i) => a + dConf[h][i].d, 0) / 5).toFixed(2), rankCorrSelVsConf: +corr(rank(sel), rank(dConf[h].map((x) => x.d))).r.toFixed(3), slopeConfOnSelPp: +corr(sel, dConf[h].map((x) => x.d)).slope.toFixed(3) }; });
// estructura de los Σ{...}
const POOL = ['W', 'L', 'S', 'E', 'Q', 'B', 'T', 'P']; const combos = names.map((n, i) => ({ n, i })).filter((x) => /^Σ\{/.test(x.n));
const members = (n: string) => n.slice(2, -1).split('+');
const X = combos.map((c) => POOL.map((p) => (members(c.n).includes(p) ? 1 : 0))); const y = combos.map((c) => pooled[c.i].d);
// regresión lineal con intercepto (ecuaciones normales por eliminación gaussiana)
function ols(X: number[][], y: number[]) { const p = X[0].length + 1; const A = Array.from({ length: p }, () => Array(p + 1).fill(0)); X.forEach((row, r) => { const v = [1, ...row]; for (let i = 0; i < p; i++) { for (let j = 0; j < p; j++) A[i][j] += v[i] * v[j]; A[i][p] += v[i] * y[r]; } }); for (let i = 0; i < p; i++) A[i][i] += 1e-9; for (let i = 0; i < p; i++) { let m = i; for (let r = i + 1; r < p; r++) if (Math.abs(A[r][i]) > Math.abs(A[m][i])) m = r; [A[i], A[m]] = [A[m], A[i]]; for (let r = 0; r < p; r++) if (r !== i) { const f = A[r][i] / A[i][i]; for (let c = i; c <= p; c++) A[r][c] -= f * A[i][c]; } } const b = A.map((r, i) => r[p] / r[i]); const mean = y.reduce((a, c) => a + c) / y.length; let ssr = 0, sst = 0; X.forEach((row, r) => { const pred = b[0] + row.reduce((a, v, i) => a + v * b[i + 1], 0); ssr += (y[r] - pred) ** 2; sst += (y[r] - mean) ** 2; }); return { b, r2: 1 - ssr / sst }; }
const fit = ols(X, y);
const spread = (a: number[]) => ({ min: +(100 * Math.min(...a)).toFixed(2), max: +(100 * Math.max(...a)).toFixed(2) });
const base = names.map((n, i) => ({ n, i })).filter((x) => !/^Σ\{/.test(x.n));
const fmt = (k: number) => ({ system: names[k], deltaPp: +(100 * pooled[k].d).toFixed(2), ci95Pp: [+(100 * pooled[k].lo).toFixed(2), +(100 * pooled[k].hi).toFixed(2)], pNominal: +pv[k].toFixed(4), holmSignificant: holm[k], heterogeneityQ11df: +Q[k].toFixed(1), top10RatePct: +(100 * shards.reduce((a, s) => a + s.top10[k], 0) / shards.length).toFixed(1) });
const sortedIdx = pooled.map((_, i) => i).sort((a, b) => pooled[b].d - pooled[a].d);
// comparaciones pareadas agrupadas (misma cohorte): ¿X supera al baseline winrate / al motor?
const pairPooled = (A: string, B: string) => { const ds: { d: number; se: number }[] = []; for (const s of shards) { const p = s.pairs.get(`${A}␟${B}`); if (p) ds.push(p); else { const q = s.pairs.get(`${B}␟${A}`); if (q) ds.push({ d: -q.d, se: q.se }); } } if (ds.length !== shards.length) return null; const w = ds.reduce((a, x) => a + 1 / x.se ** 2, 0); const m = ds.reduce((a, x) => a + x.d / x.se ** 2, 0) / w, se = Math.sqrt(1 / w); return { diffPp: +(100 * m).toFixed(2), ci95Pp: [+(100 * (m - 1.96 * se)).toFixed(2), +(100 * (m + 1.96 * se)).toFixed(2)] }; };
const key = ['winrate', 'wr+lane', 'wr+lane+syn', 'engine', 'hybrid 75%', 'logistic_L2', 'BT: solo fuerza', 'BT+línea', 'BT-pairs: completo (fuerza+sinergia+cruces)', 'personal λ1.5: combo BT+línea'].filter((n) => names.includes(n));
const out = {
  note: 'Reconstrucción desde los artifacts recuperados. Δ = Δpct(ganadores − perdedores) en puntos porcentuales (métrica histórica del proyecto; NO es accuracy de victoria). Combinación entre shards por varianza inversa (efecto fijo).',
  run: { runId, shards: shards.length, matchesPerShard: shards[0].n, totalMatches: shards.reduce((a, s) => a + s.matchIds.length, 0), distinctMatchIds: new Set(shards.flatMap((s) => s.matchIds)).size, conditions: shards[0].manifest.conditions, testMatchesPerShard: shards[0].test },
  structure: { systems: S, baseSystems: base.length, borda247: combos.length, pool: POOL, explanation: 'Los Σ{…} son combinaciones Borda (suma de rangos) de subconjuntos ≥2 de 8 miembros (W=winrate, L=wr+lane, S=wr+lane+syn, E=fs rol+cruce, Q=fs equipo-vs-equipo, B=BT fuerza, T=BT+línea+sinergia+cruce, P=BT-pairs). 2^8−8−1=247. No son modelos independientes.',
    additiveModelR2ofBordaDelta: +fit.r2.toFixed(3), memberEffectsPp: Object.fromEntries(POOL.map((p, i) => [p, +(100 * fit.b[i + 1]).toFixed(2)])), bordaDeltaRangePp: spread(y), baseDeltaRangePp: spread(base.map((x) => pooled[x.i].d)) },
  multiplicity: { systems: S, nominalSignificantPositive: pooled.filter((p, i) => p.lo > 0).length, holmSignificantTwoSided: holm.filter(Boolean).length },
  honestSelection: { method: 'cross-fitting por mitades de shards (partidas disjuntas): se elige el mejor sistema en una mitad y se reporta su Δ en la otra', results: cf },
  top10Pooled: sortedIdx.slice(0, 10).map(fmt), bottom5Pooled: sortedIdx.slice(-5).map(fmt), keySystemsPooled: key.map((n) => fmt(names.indexOf(n))),
  pairedPooled: { 'wr+lane − winrate': pairPooled('wr+lane', 'winrate'), 'engine − winrate': pairPooled('engine', 'winrate'), 'BT+línea − winrate': pairPooled('BT+línea', 'winrate'), 'BT-pairs completo − BT solo fuerza': pairPooled('BT-pairs: completo (fuerza+sinergia+cruces)', 'BT: solo fuerza'), 'hybrid 75% − engine': pairPooled('hybrid 75%', 'engine'), 'personal λ1.5 BT+línea − BT+línea': pairPooled('personal λ1.5: combo BT+línea', 'BT+línea') },
  reproducibility: { matchIdsSha256PerShard: shards.map((s) => s.manifest.matchIdsSha256 ?? null), codeHeadSha: idx.find((a) => a.runId === runId)?.headSha },
};
const w = arg('write'); if (w) fs.writeFileSync(w, JSON.stringify(out, null, 1) + '\n');
console.log(JSON.stringify(out, null, 1));
