/**
 * Evaluación de modelos sobre el dataset competitivo VÁLIDO (capa core: sólo partidas elegibles; el cargador falla si entra una no elegible).
 *  · PREPARTIDA (sólo información disponible al draft): M0 constante · M1 WR campeón-rol · M2 campeón-rol logístico (Bradley–Terry por rol)
 *    · M3 +cruces de línea · M4 +sinergias · M5 sólo sinergias · E1/E2 ensembles (promedio en log-odds).
 *  · DURANTE LA PARTIDA (NO comparable con prepartida: usa información posterior al draft): diferencia de oro/xp/cs de línea a 5/10/15/20/25 min.
 *  · Especializado: matchup de línea (¿quién gana la línea a los 15 min?) y su relación con el resultado final (línea ≠ partida).
 * Estadística: split TEMPORAL (60/15/25 por gameStart; λ en el tramo 15 %; reentrena train+dev; test una vez). IC por bootstrap de CLÚSTERES de jugador
 * (clúster = jugador dominante de la partida, el de mayor frecuencia en todo el dataset) — no por partida. Sensibilidad: sin jugadores pesados (top 1 %)
 * y generalización a jugadores no vistos en train/dev.
 * Uso: npx tsx scripts/research/eval_models.ts --dir <raíz con core/ y features/> [--write docs/research/model_comparison.json]
 */
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { loadEligibleCore, type CoreRow } from './eligible';
const arg = (n: string, d = '') => { const i = process.argv.indexOf(`--${n}`); return i > 0 ? process.argv[i + 1] : d; };
const root = arg('dir', '/tmp/rdv');
const ROLES = ['TOP', 'JUNGLE', 'MID', 'ADC', 'SUPPORT'];
const fnv = (s: string) => { let h = 2166136261; for (const c of s) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619) >>> 0; } return h; };
const core = loadEligibleCore(path.join(root, 'core'));
if (core.length < 500) throw new Error(`dataset válido demasiado pequeño (${core.length}); no se evalúa`);
// ---- orden temporal
const haveTs = core.every((r) => typeof r.gameStart === 'number');
const regionRank = new Map<string, number>();
if (!haveTs) { const byR = new Map<string, CoreRow[]>(); for (const r of core) (byR.get(r.matchId.split('_')[0]) ?? byR.set(r.matchId.split('_')[0], []).get(r.matchId.split('_')[0])!).push(r); for (const [, a] of byR) { a.sort((x, y) => Number(x.matchId.split('_')[1]) - Number(y.matchId.split('_')[1])); a.forEach((r, i) => regionRank.set(r.matchId, (i + 0.5) / a.length)); } }
const tkey = (r: CoreRow) => (haveTs ? (r.gameStart as number) : regionRank.get(r.matchId)! + Number(r.patch.split('.')[1]) * 10);
core.sort((a, b) => tkey(a) - tkey(b) || (a.matchId < b.matchId ? -1 : 1));
const n = core.length, i1 = Math.floor(n * 0.6), i2 = Math.floor(n * 0.75);
const train = core.slice(0, i1), dev = core.slice(i1, i2), test = core.slice(i2), trainAll = core.slice(0, i2);
const patchMix = (a: CoreRow[]) => a.reduce((o: Record<string, number>, r) => ((o[r.patch] = (o[r.patch] ?? 0) + 1), o), {});
// ---- clústeres por jugador dominante
const pcount = new Map<string, number>(); for (const r of core) for (const p of r.players) pcount.set(p.k, (pcount.get(p.k) ?? 0) + 1);
const dom = (r: CoreRow) => r.players.reduce((b, p) => ((pcount.get(p.k) ?? 0) > (pcount.get(b) ?? 0) ? p.k : b), r.players[0].k);
const cluster = new Map(core.map((r) => [r.matchId, dom(r)]));
const sortedCounts = [...pcount.entries()].sort((a, b) => b[1] - a[1]); const heavy = new Set(sortedCounts.slice(0, Math.max(1, Math.ceil(sortedCounts.length * 0.01))).map((x) => x[0]));
const seenTrain = new Set(trainAll.flatMap((r) => r.players.map((p) => p.k)));
const testUnseen = test.filter((r) => r.players.every((p) => !seenTrain.has(p.k)));
const testNoHeavy = test.filter((r) => r.players.every((p) => !heavy.has(p.k)));
// ---- modelo logístico disperso
type Group = 'main' | 'lane' | 'syn' | 'dense'; type Use = { main?: boolean; lane?: boolean; syn?: boolean; offset?: boolean };
class Vocab { m = new Map<string, number>(); g: Group[] = []; id(k: string, g: Group, frozen: boolean) { let i = this.m.get(k); if (i === undefined) { if (frozen) return -1; i = this.m.size; this.m.set(k, i); this.g.push(g); } return i; } }
const DUOS: [number, number][] = [[3, 4], [1, 2], [0, 1]];
function feats(r: CoreRow, v: Vocab, use: Use, fr: boolean): [number, number][] {
  const out: [number, number][] = [[v.id('side', 'main', fr), 1]]; const push = (k: string, g: Group, x: number) => { const i = v.id(k, g, fr); if (i >= 0) out.push([i, x]); };
  if (use.main) for (let i = 0; i < 5; i++) { push(`m|${ROLES[i]}|${r.blue[i]}`, 'main', 1); push(`m|${ROLES[i]}|${r.red[i]}`, 'main', -1); }
  if (use.lane) for (let i = 0; i < 5; i++) { const a = r.blue[i], b = r.red[i]; const lo = Math.min(a, b), hi = Math.max(a, b); push(`l|${ROLES[i]}|${lo}|${hi}`, 'lane', a === lo ? 1 : -1); }
  if (use.syn) for (const [i, j] of DUOS) for (const [team, s] of [[r.blue, 1], [r.red, -1]] as const) push(`s|${i}${j}|${team[i]}|${team[j]}`, 'syn', s);
  return out;
}
interface Model { w: Float64Array; v: Vocab; use: Use }
function fit(data: CoreRow[], use: Use, lam: Record<Group, number>, epochs = 6): Model {
  const v = new Vocab(); const X = data.map((r) => feats(r, v, use, false)); const y = data.map((r) => (r.winTeam === 100 ? 1 : 0));
  const w = new Float64Array(v.m.size), G = new Float64Array(v.m.size).fill(1e-8); const N = X.length;
  const order = Array.from({ length: N }, (_, i) => i).sort((a, b) => fnv(data[a].matchId) - fnv(data[b].matchId));
  for (let ep = 0; ep < epochs; ep++) for (const i of order) { let z = 0; for (const [j, x] of X[i]) z += w[j] * x; const e = 1 / (1 + Math.exp(-z)) - y[i]; for (const [j, x] of X[i]) { const g = e * x + (lam[v.g[j]] / N) * w[j]; G[j] += g * g; w[j] -= (0.15 / Math.sqrt(G[j])) * g; } }
  return { w, v, use };
}
const predict = (m: Model, r: CoreRow) => { let z = 0; for (const [k, x] of feats(r, m.v, m.use, true)) z += m.w[k] * x; return 1 / (1 + Math.exp(-z)); };
const logit = (p: number) => Math.log(Math.min(Math.max(p, 1e-6), 1 - 1e-6) / (1 - Math.min(Math.max(p, 1e-6), 1 - 1e-6)));
const sig = (z: number) => 1 / (1 + Math.exp(-z));
// ---- métricas
const loss = (p: number, y: number) => -(y ? Math.log(Math.max(p, 1e-9)) : Math.log(Math.max(1 - p, 1e-9)));
function metrics(p: number[], y: number[]) {
  const N = p.length; const ll = p.reduce((a, q, i) => a + loss(q, y[i]), 0) / N; const br = p.reduce((a, q, i) => a + (q - y[i]) ** 2, 0) / N; const acc = p.reduce((a, q, i) => a + ((q >= 0.5 ? 1 : 0) === y[i] ? 1 : 0), 0) / N;
  const idx = p.map((_, i) => i).sort((a, b) => p[a] - p[b]); let pos = 0, sum = 0; idx.forEach((i, r) => { if (y[i]) { sum += r + 1; pos++; } }); const auc = (sum - (pos * (pos + 1)) / 2) / (pos * (N - pos));
  const b = Array.from({ length: 10 }, () => [0, 0, 0]); p.forEach((q, i) => { const k = Math.min(9, Math.floor(q * 10)); b[k][0]++; b[k][1] += q; b[k][2] += y[i]; });
  const ece = b.reduce((a, [c, sp, sy]) => a + (c ? (c / N) * Math.abs(sp / c - sy / c) : 0), 0);
  return { logloss: ll, brier: br, accuracy: acc, auc, ece };
}
function clusterBoot(rows: CoreRow[], valueOf: (i: number) => number, B = 400, seed = 20270101): [number, number] {
  const ids = [...new Set(rows.map((r) => cluster.get(r.matchId)!))]; const ix = new Map(ids.map((c, i) => [c, i])); const sum = new Float64Array(ids.length), cnt = new Float64Array(ids.length);
  rows.forEach((r, i) => { const c = ix.get(cluster.get(r.matchId)!)!; sum[c] += valueOf(i); cnt[c]++; });
  let s = seed; const rnd = () => (s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296; const K = ids.length; const m: number[] = [];
  for (let b = 0; b < B; b++) { let a = 0, c = 0; for (let k = 0; k < K; k++) { const j = (rnd() * K) | 0; a += sum[j]; c += cnt[j]; } m.push(a / c); }
  m.sort((x, y) => x - y); return [m[Math.floor(B * 0.025)], m[Math.floor(B * 0.975)]];
}
function aucBoot(rows: CoreRow[], p: number[], y: number[], B = 200): [number, number] {
  const ids = [...new Set(rows.map((r) => cluster.get(r.matchId)!))]; const by = new Map<string, number[]>(); rows.forEach((r, i) => (by.get(cluster.get(r.matchId)!) ?? by.set(cluster.get(r.matchId)!, []).get(cluster.get(r.matchId)!)!).push(i));
  let s = 7; const rnd = () => (s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296; const a: number[] = [];
  for (let b = 0; b < B; b++) { const pp: number[] = [], yy: number[] = []; for (let k = 0; k < ids.length; k++) for (const i of by.get(ids[(rnd() * ids.length) | 0])!) { pp.push(p[i]); yy.push(y[i]); } a.push(metrics(pp, yy).auc); }
  a.sort((x, y) => x - y); return [a[Math.floor(B * 0.025)], a[Math.floor(B * 0.975)]];
}
const yOf = (a: CoreRow[]) => a.map((r) => (r.winTeam === 100 ? 1 : 0)); const yTest = yOf(test);
const r4 = (x: number) => +x.toFixed(4);
const out: any = { note: 'Evaluación sobre el dataset competitivo válido. Test de desarrollo (último 25 % temporal), NO la cohorte sellada. IC por bootstrap de clústeres de jugador dominante.',
  data: { validMatches: n, timelineSpec: [...new Set(core.map((r) => r.timelineSpec))], temporalOrder: haveTs ? 'gameStart' : 'aproximado: parche + rango del matchId por región (gameStart no disponible en esta versión del dataset)', train: train.length, dev: dev.length, test: test.length, patchMix: { train: patchMix(train), dev: patchMix(dev), test: patchMix(test) } },
  dependence: { uniquePlayers: pcount.size, maxMatchesOnePlayer: sortedCounts[0][1], top1pctPlayersShareOfSlots: r4(sortedCounts.slice(0, heavy.size).reduce((a, [, c]) => a + c, 0) / (core.length * 10)), clusters: new Set(cluster.values()).size, largestCluster: Math.max(...[...new Set(cluster.values())].map((c) => [...cluster.values()].filter((x) => x === c).length)), testWithNoPlayerSeenInTrain: testUnseen.length, testWithoutHeavyPlayers: testNoHeavy.length },
  prepartida: {} as any, duranteLaPartida: {} as any, lineaVsPartida: {} as any, sensibilidad: {} as any };
// ---- prepartida
const cfg: Record<string, { use: Use; grid: Record<Group, number>[] }> = {
  M2_campeonRol: { use: { main: true }, grid: [10, 100, 1e3, 1e4].map((l) => ({ main: l, lane: 0, syn: 0, dense: 0 })) },
  M3_mas_cruces: { use: { main: true, lane: true }, grid: [1e3, 1e4, 1e5, 1e6].map((l) => ({ main: 1e3, lane: l, syn: 0, dense: 0 })) },
  M4_mas_sinergias: { use: { main: true, lane: true, syn: true }, grid: [1e4, 1e5, 1e6].flatMap((l) => [1e5, 1e6, 1e7].map((s) => ({ main: 1e3, lane: l, syn: s, dense: 0 }))) },
  M5_sinergias_sin_cruces: { use: { main: true, syn: true }, grid: [1e4, 1e5, 1e6, 1e7].map((s) => ({ main: 1e3, lane: 0, syn: s, dense: 0 })) },
};
const P: Record<string, number[]> = {}; const blue = train.concat(dev).filter((r) => r.winTeam === 100).length / trainAll.length;
P.M0_constante = test.map(() => blue);
{ const st = new Map<string, [number, number]>(); for (const r of trainAll) for (let i = 0; i < 5; i++) for (const [team, win] of [[r.blue, r.winTeam === 100], [r.red, r.winTeam === 200]] as const) { const k = `${ROLES[i]}|${team[i]}`; const a = st.get(k) ?? [0, 0]; a[0]++; a[1] += win ? 1 : 0; st.set(k, a); }
  const sc = (team: number[]) => team.reduce((a, c, i) => { const s = st.get(`${ROLES[i]}|${c}`); return a + (s ? logit((s[1] + 0.5 * 100) / (s[0] + 100)) : 0); }, 0); P.M1_wrCampeonRol = test.map((r) => sig(logit(blue) + sc(r.blue) - sc(r.red))); }
const chosen: any = {};
for (const [name, c] of Object.entries(cfg)) { let best = c.grid[0], bl = Infinity; for (const lam of c.grid) { const m = fit(train, c.use, lam); const l = metrics(dev.map((r) => predict(m, r)), yOf(dev)).logloss; if (l < bl) { bl = l; best = lam; } } chosen[name] = best; const m = fit(trainAll, c.use, best); P[name] = test.map((r) => predict(m, r)); }
P.E1_M1_M2 = test.map((_, i) => sig((logit(P.M1_wrCampeonRol[i]) + logit(P.M2_campeonRol[i])) / 2)); P.E2_M2_M3_M5 = test.map((_, i) => sig((logit(P.M2_campeonRol[i]) + logit(P.M3_mas_cruces[i]) + logit(P.M5_sinergias_sin_cruces[i])) / 3));
const base = 'M2_campeonRol'; const lossOf = (p: number[]) => p.map((q, i) => loss(q, yTest[i]));
const report = (P: Record<string, number[]>, rows: CoreRow[], ys: number[], baseName: string, aucCI = true) => Object.fromEntries(Object.entries(P).map(([k, p]) => {
  const m = metrics(p, ys); const e: any = { logloss: r4(m.logloss), brier: r4(m.brier), accuracy: r4(m.accuracy), auc: r4(m.auc), ece: r4(m.ece) };
  e.accuracyCI95 = clusterBoot(rows, (i) => ((p[i] >= 0.5 ? 1 : 0) === ys[i] ? 1 : 0)).map(r4); if (aucCI) e.aucCI95 = aucBoot(rows, p, ys).map(r4);
  if (k !== baseName) { const lb = P[baseName].map((q, i) => loss(q, ys[i])); const d = p.map((q, i) => loss(q, ys[i]) - lb[i]); e[`deltaLoglossVs_${baseName}`] = r4(d.reduce((a, b) => a + b, 0) / d.length); e[`deltaLoglossCI95`] = clusterBoot(rows, (i) => d[i]).map((x) => +x.toFixed(5)); }
  return [k, e];
}));
void lossOf;
out.prepartida = { temporalClusterBootstrap: report(P, test, yTest, base), chosenLambda: chosen };
// sensibilidad: sin jugadores pesados y jugadores no vistos
const sub = (rows: CoreRow[]) => { const idxs = rows.map((r) => test.indexOf(r)); return { rows, y: idxs.map((i) => yTest[i]), P: Object.fromEntries(Object.entries(P).map(([k, p]) => [k, idxs.map((i) => p[i])])) }; };
for (const [nm, rows] of [['sinJugadoresPesados', testNoHeavy], ['jugadoresNoVistosEnTrain', testUnseen]] as const) { if (rows.length < 300) { out.sensibilidad[nm] = { n: rows.length, nota: 'muestra insuficiente (<300) para evaluar' }; continue; } const s = sub(rows); out.sensibilidad[nm] = { n: rows.length, resultados: report(s.P, rows, s.y, base, false) }; }
// ---- durante la partida (lane_diffs)
const ldDir = path.join(root, 'features'); const lane = new Map<string, Map<string, number[]>>(); // match -> role|min -> [gold, xp, cs]
if (fs.existsSync(ldDir)) for (const f of fs.readdirSync(ldDir).filter((x) => x.startsWith('lane_diffs-'))) for (const l of zlib.gunzipSync(fs.readFileSync(path.join(ldDir, f))).toString().split('\n')) { if (!l) continue; const r = JSON.parse(l); const m = lane.get(r.matchId) ?? new Map(); lane.set(r.matchId, m); m.set(`${r.role}|${r.minute}`, [r.goldDiff, r.xpDiff, r.csDiff]); }
const dense = (r: CoreRow, min: number, kinds: number[]): [number, number][] | null => { const m = lane.get(r.matchId); if (!m) return null; const o: [number, number][] = []; for (let i = 0; i < 5; i++) { const d = m.get(`${ROLES[i]}|${min}`); if (!d) return null; kinds.forEach((k, j) => o.push([1 + i * kinds.length + j, d[k] / (k === 0 ? 1000 : k === 1 ? 500 : 20)])); } return o; };
function denseFit(rows: CoreRow[], fx: (r: CoreRow) => [number, number][] | null, lam: number, off?: (r: CoreRow) => number) { const X: [number, number][][] = [], y: number[] = [], o: number[] = []; for (const r of rows) { const f = fx(r); if (!f) continue; X.push([[0, 1], ...f]); y.push(r.winTeam === 100 ? 1 : 0); o.push(off ? off(r) : 0); } const w = new Float64Array(64), G = new Float64Array(64).fill(1e-8); for (let ep = 0; ep < 25; ep++) for (let i = 0; i < X.length; i++) { let z = o[i]; for (const [j, x] of X[i]) z += w[j] * x; const e = sig(z) - y[i]; for (const [j, x] of X[i]) { const g = e * x + (lam / X.length) * w[j]; G[j] += g * g; w[j] -= (0.2 / Math.sqrt(G[j])) * g; } } return w; }
const haveLane = [...lane.keys()].length > 0;
if (haveLane) {
  const main = fit(trainAll, { main: true }, chosen[base]); const offs = (r: CoreRow) => logit(predict(main, r));
  const variants: Record<string, { min: number; kinds: number[]; draft?: boolean }> = {};
  for (const min of [5, 10, 15, 20, 25]) variants[`oro@${min}`] = { min, kinds: [0] };
  variants['oro+xp+cs@15'] = { min: 15, kinds: [0, 1, 2] }; variants['oro+xp+cs@15 + draft(M2)'] = { min: 15, kinds: [0, 1, 2], draft: true };
  const sel = (rows: CoreRow[], min: number) => rows.filter((r) => dense(r, min, [0]) !== null); const res: any = {};
  const common = sel(sel(sel(sel(sel(test, 5), 10), 15), 20), 25); const yC = yOf(common);
  for (const [nm, v] of Object.entries(variants)) { const w = denseFit(sel(trainAll, v.min), (r) => dense(r, v.min, v.kinds), 3, v.draft ? offs : undefined); const p = common.map((r) => sig((v.draft ? offs(r) : 0) + w[0] + dense(r, v.min, v.kinds)!.reduce((a, [j, x]) => a + w[j] * x, 0))); const m = metrics(p, yC); res[nm] = { logloss: r4(m.logloss), accuracy: r4(m.accuracy), auc: r4(m.auc), accuracyCI95: clusterBoot(common, (i) => ((p[i] >= 0.5 ? 1 : 0) === yC[i] ? 1 : 0)).map(r4) }; }
  const pd = common.map((r) => predict(fit(trainAll, { main: true }, chosen[base]), r)); void pd;
  const mDraft = metrics(common.map((r) => predict(main, r)), yC); res['[referencia prepartida M2, mismas partidas]'] = { logloss: r4(mDraft.logloss), accuracy: r4(mDraft.accuracy), auc: r4(mDraft.auc) };
  out.duranteLaPartida = { aviso: 'Usa información POSTERIOR al draft (ventaja de línea). No es un modelo de recomendación de picks ni comparable con prepartida; sirve para medir cuánto del resultado se decide en línea y cómo crece la ventaja.', testMatchesWithAllMarks: common.length, resultados: res };
  // línea vs partida + matchup de línea
  const lv: any = {};
  for (let i = 0; i < 5; i++) { let lead = 0, leadWin = 0, trail = 0, trailWin = 0; for (const r of core) { const d = lane.get(r.matchId)?.get(`${ROLES[i]}|15`); if (!d) continue; if (d[0] > 0) { lead++; leadWin += r.winTeam === 100 ? 1 : 0; } else if (d[0] < 0) { trail++; trailWin += r.winTeam === 100 ? 1 : 0; } } lv[ROLES[i]] = { matchesConVentajaAzulOro15: lead, pGanaAzul_siVentajaAzul: r4(leadWin / lead), pGanaAzul_siDesventajaAzul: r4(trailWin / trail) }; }
  out.lineaVsPartida.pGanaPartida_segun_ventaja_de_linea_a_los_15min = lv;
  const lm: any = {}; const ly = (r: CoreRow, i: number) => ((lane.get(r.matchId)?.get(`${ROLES[i]}|15`)?.[0] ?? NaN) > 0 ? 1 : 0);
  for (let i = 0; i < 5; i++) { const tr = trainAll.filter((r) => lane.get(r.matchId)?.get(`${ROLES[i]}|15`)), te = test.filter((r) => lane.get(r.matchId)?.get(`${ROLES[i]}|15`)); if (te.length < 200) continue;
    const mk = (pair: boolean, lam: number) => { const v = new Vocab(); const X = tr.map((r) => { const o: [number, number][] = [[v.id('b', 'main', false), 1], [v.id('c' + r.blue[i], 'main', false), 1], [v.id('c' + r.red[i], 'main', false), -1]]; if (pair) { const a = r.blue[i], b = r.red[i], lo = Math.min(a, b), hi = Math.max(a, b); o.push([v.id(`p${lo}|${hi}`, 'lane', false), a === lo ? 1 : -1]); } return o; }); const yy = tr.map((r) => ly(r, i)); const w = new Float64Array(v.m.size), G = new Float64Array(v.m.size).fill(1e-8); for (let ep = 0; ep < 8; ep++) for (let k = 0; k < X.length; k++) { let z = 0; for (const [j, x] of X[k]) z += w[j] * x; const e = sig(z) - yy[k]; for (const [j, x] of X[k]) { const g = e * x + ((v.g[j] === 'lane' ? lam * 10 : lam) / X.length) * w[j]; G[j] += g * g; w[j] -= (0.15 / Math.sqrt(G[j])) * g; } } return (r: CoreRow) => { let z = 0; const g = (k: string, gg: Group) => v.id(k, gg, true); const a = g('b', 'main'); if (a >= 0) z += w[a]; const c1 = g('c' + r.blue[i], 'main'), c2 = g('c' + r.red[i], 'main'); if (c1 >= 0) z += w[c1]; if (c2 >= 0) z -= w[c2]; if (pair) { const x = r.blue[i], yv = r.red[i], lo = Math.min(x, yv), hi = Math.max(x, yv), k = g(`p${lo}|${hi}`, 'lane'); if (k >= 0) z += (x === lo ? 1 : -1) * w[k]; } return sig(z); }; };
    const yt = te.map((r) => ly(r, i)); const bRate = tr.reduce((a, r) => a + ly(r, i), 0) / tr.length; const a = mk(false, 100), b = mk(true, 100);
    lm[ROLES[i]] = { n: te.length, constante: r4(metrics(te.map(() => bRate), yt).logloss), campeones: r4(metrics(te.map(a), yt).logloss), campeones_mas_cruce: r4(metrics(te.map(b), yt).logloss), aucCampeones: r4(metrics(te.map(a), yt).auc), aucCruce: r4(metrics(te.map(b), yt).auc) }; }
  out.lineaVsPartida.matchupDeLinea_prediceVentajaDeOroA15 = { nota: 'Objetivo = ventaja de oro de línea a los 15 min (no el resultado de la partida). Logloss, menor es mejor.', resultados: lm };
} else out.duranteLaPartida = { nota: 'sin lane_diffs en el dataset' };
out.noEvaluado = ['Composición (requiere metadatos de clases de campeón por equipo, no incluidos en el dataset granular)', 'Bans como predictores y objetivos (ver dataset completo con timelines FULL: eventos disponibles sólo tras el backfill)', 'Builds (efectividad de build requiere timelines FULL con compras por minuto; las compras del snapshot compacto no cubren toda la partida)'];
const w = arg('write'); if (w) fs.writeFileSync(w, JSON.stringify(out, null, 1) + '\n');
console.log(JSON.stringify({ data: out.data, dependence: out.dependence }, null, 1));
for (const [k, v] of Object.entries(out.prepartida.temporalClusterBootstrap as Record<string, any>)) console.log(k.padEnd(26), JSON.stringify(v));
