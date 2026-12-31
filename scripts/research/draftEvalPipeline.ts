/**
 * Pipeline reproducible de investigación de modelos de draft — ANDAMIAJE listo para datos granulares por partida.
 * NO ejecuta búsquedas masivas ni la evaluación sellada; NO usa datos sintéticos como resultados.
 * Entrada esperada (JSONL, una partida por línea): {"matchId","patch","t","blue":[5 ids],"red":[5 ids],"blueWin":0|1}
 * y un directorio de predicciones por modelo: <dir>/<modelo>.jsonl  {"matchId","p"} (p = P(gana azul)).
 * Uso: npx tsx scripts/research/draftEvalPipeline.ts --games=games.jsonl --preds=dir [--selftest]
 *  Módulos: split temporal por parche, métricas (logloss/Brier/AUC/ECE), ablación, selección forward/backward,
 *  beam search, ensamble greedy con reemplazo (Caruana), stacking logístico, desglose por rol/parche/contexto.
 */
import fs from 'node:fs';

export interface Game { matchId: string; patch: string; t: number; blue: string[]; red: string[]; blueWin: 0 | 1 }
export type Preds = Map<string, number>; // matchId → p
const clip = (p: number) => Math.min(1 - 1e-6, Math.max(1e-6, p));

export const logloss = (g: Game[], p: Preds) => g.reduce((a, x) => a - (x.blueWin ? Math.log(clip(p.get(x.matchId)!)) : Math.log(1 - clip(p.get(x.matchId)!))), 0) / g.length;
export const brier = (g: Game[], p: Preds) => g.reduce((a, x) => a + (p.get(x.matchId)! - x.blueWin) ** 2, 0) / g.length;
export function auc(g: Game[], p: Preds): number {
  const s = g.map((x) => ({ p: p.get(x.matchId)!, y: x.blueWin })).sort((a, b) => a.p - b.p);
  let rank = 0, pos = 0, sum = 0;
  for (let i = 0; i < s.length;) { let j = i; while (j < s.length && s[j].p === s[i].p) j++; const avg = (i + 1 + j) / 2; for (let k = i; k < j; k++) if (s[k].y) { sum += avg; pos++; } i = j; rank = j; }
  void rank; const neg = s.length - pos; return pos && neg ? (sum - pos * (pos + 1) / 2) / (pos * neg) : NaN;
}
export function ece(g: Game[], p: Preds, bins = 10): number {
  const b = Array.from({ length: bins }, () => ({ n: 0, sp: 0, sy: 0 }));
  for (const x of g) { const q = p.get(x.matchId)!; const i = Math.min(bins - 1, Math.floor(q * bins)); b[i].n++; b[i].sp += q; b[i].sy += x.blueWin; }
  return b.reduce((a, k) => a + (k.n ? (k.n / g.length) * Math.abs(k.sp / k.n - k.sy / k.n) : 0), 0);
}
/** Split temporal: entrena en parches < test; evalúa en el parche test (nunca mezcla futuro). */
export function temporalSplit(g: Game[], testPatch: string) {
  const order = [...new Set(g.map((x) => x.patch))].sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));
  const i = order.indexOf(testPatch); if (i <= 0) throw new Error('parche de test inexistente o sin parches previos');
  const prev = new Set(order.slice(0, i));
  return { train: g.filter((x) => prev.has(x.patch)), test: g.filter((x) => x.patch === testPatch) };
}
export const blend = (names: string[], w: number[], preds: Record<string, Preds>, g: Game[]): Preds => {
  const out: Preds = new Map(); const sw = w.reduce((a, b) => a + b, 0);
  for (const x of g) out.set(x.matchId, names.reduce((a, n, i) => a + (w[i] / sw) * preds[n].get(x.matchId)!, 0));
  return out;
};
/** Ablación: pérdida al quitar cada modelo del promedio igual. */
export function ablation(names: string[], preds: Record<string, Preds>, g: Game[]) {
  const full = logloss(g, blend(names, names.map(() => 1), preds, g));
  return names.map((n) => { const rest = names.filter((m) => m !== n); return { removed: n, deltaLogloss: rest.length ? logloss(g, blend(rest, rest.map(() => 1), preds, g)) - full : NaN }; });
}
export function forwardSelection(names: string[], preds: Record<string, Preds>, g: Game[], maxK = 8) {
  const chosen: string[] = []; let best = Infinity; const trace: { add: string; logloss: number }[] = [];
  while (chosen.length < maxK) {
    let cand: string | null = null, cl = best;
    for (const n of names) if (!chosen.includes(n)) { const l = logloss(g, blend([...chosen, n], [...chosen, n].map(() => 1), preds, g)); if (l < cl - 1e-9) { cl = l; cand = n; } }
    if (!cand) break; chosen.push(cand); best = cl; trace.push({ add: cand, logloss: cl });
  }
  return { chosen, trace };
}
export function backwardElimination(names: string[], preds: Record<string, Preds>, g: Game[]) {
  const cur = [...names]; let best = logloss(g, blend(cur, cur.map(() => 1), preds, g)); const trace: { drop: string; logloss: number }[] = [];
  for (;;) {
    let drop: string | null = null, dl = best;
    for (const n of cur) { const r = cur.filter((m) => m !== n); if (!r.length) continue; const l = logloss(g, blend(r, r.map(() => 1), preds, g)); if (l <= dl + 1e-12) { dl = l; drop = n; } }
    if (!drop) break; cur.splice(cur.indexOf(drop), 1); best = dl; trace.push({ drop, logloss: dl });
  }
  return { kept: cur, trace };
}
export function beamSearch(names: string[], preds: Record<string, Preds>, g: Game[], width = 5, depth = 6) {
  let beam: { set: string[]; l: number }[] = [{ set: [], l: Infinity }];
  let best = beam[0];
  for (let d = 0; d < depth; d++) {
    const next = new Map<string, { set: string[]; l: number }>();
    for (const b of beam) for (const n of names) if (!b.set.includes(n)) { const s = [...b.set, n].sort(); next.set(s.join('|'), { set: s, l: logloss(g, blend(s, s.map(() => 1), preds, g)) }); }
    beam = [...next.values()].sort((a, b) => a.l - b.l).slice(0, width); if (!beam.length) break; if (beam[0].l < best.l) best = beam[0];
  }
  return best;
}
/** Ensamble greedy con reemplazo (Caruana et al.). Los pesos salen de las veces que se elige cada modelo. */
export function caruana(names: string[], preds: Record<string, Preds>, g: Game[], iters = 50) {
  const counts = new Map<string, number>(); const pick: string[] = [];
  for (let i = 0; i < iters; i++) {
    let bn = '', bl = Infinity;
    for (const n of names) { const s = [...pick, n]; const l = logloss(g, blend(s, s.map(() => 1), preds, g)); if (l < bl) { bl = l; bn = n; } }
    pick.push(bn); counts.set(bn, (counts.get(bn) ?? 0) + 1);
  }
  return { weights: Object.fromEntries(counts), logloss: logloss(g, blend(pick, pick.map(() => 1), preds, g)) };
}
/** Stacking: regresión logística sobre logit(p) de cada modelo; entrenar en train y evaluar en test. */
export function stackingFit(names: string[], preds: Record<string, Preds>, train: Game[], l2 = 1e-3, steps = 400, lr = 0.5) {
  const lg = (p: number) => Math.log(clip(p) / (1 - clip(p)));
  const X = train.map((x) => names.map((n) => lg(preds[n].get(x.matchId)!))); const y = train.map((x) => x.blueWin);
  const w = names.map(() => 1 / names.length); let b = 0;
  for (let s = 0; s < steps; s++) {
    const gw = names.map(() => 0); let gb = 0;
    for (let i = 0; i < X.length; i++) { const z = b + X[i].reduce((a, v, j) => a + v * w[j], 0); const e = 1 / (1 + Math.exp(-z)) - y[i]; for (let j = 0; j < w.length; j++) gw[j] += e * X[i][j]; gb += e; }
    for (let j = 0; j < w.length; j++) w[j] -= lr * (gw[j] / X.length + l2 * w[j]); b -= lr * gb / X.length;
  }
  return { w, b, predict: (g: Game[]): Preds => new Map(g.map((x) => [x.matchId, 1 / (1 + Math.exp(-(b + names.reduce((a, n, j) => a + w[j] * lg(preds[n].get(x.matchId)!), 0))))])) };
}
/** Desglose contextual: por parche y por presencia de un campeón/rol concreto (evaluación contextual del draft). */
export function breakdown(g: Game[], p: Preds, key: (x: Game) => string) {
  const m = new Map<string, Game[]>(); for (const x of g) { const k = key(x); (m.get(k) ?? m.set(k, []).get(k)!).push(x); }
  return [...m.entries()].map(([k, v]) => ({ key: k, n: v.length, logloss: logloss(v, p), brier: brier(v, p), auc: auc(v, p) }));
}

// ---- Verificación del CÓDIGO (no es un resultado de investigación): propiedades de las métricas con datos aleatorios ----
function selftest() {
  let seed = 7; const rnd = () => (seed = (seed * 1664525 + 1013904223) % 4294967296) / 4294967296;
  const g: Game[] = Array.from({ length: 400 }, (_, i) => ({ matchId: String(i), patch: i < 200 ? '1.1' : '1.2', t: i, blue: [], red: [], blueWin: rnd() < 0.5 ? 1 : 0 }));
  const oracle: Preds = new Map(g.map((x) => [x.matchId, x.blueWin ? 0.9 : 0.1]));
  const flat: Preds = new Map(g.map((x) => [x.matchId, 0.5]));
  const noise: Preds = new Map(g.map((x) => [x.matchId, rnd()]));
  const ok = (c: boolean, m: string) => { if (!c) throw new Error('selftest: ' + m); };
  ok(Math.abs(logloss(g, flat) - Math.LN2) < 1e-9, 'logloss(0.5)=ln2'); ok(Math.abs(brier(g, flat) - 0.25) < 1e-9, 'brier(0.5)=0.25');
  ok(auc(g, oracle) > 0.999, 'auc oráculo'); ok(Math.abs(auc(g, noise) - 0.5) < 0.1, 'auc ruido ≈ 0.5');
  const preds = { oracle, flat, noise }; const names = Object.keys(preds);
  ok(forwardSelection(names, preds, g).chosen[0] === 'oracle', 'forward elige el oráculo');
  ok(caruana(names, preds, g, 20).weights.oracle >= 10, 'caruana pondera el oráculo');
  const { train, test } = temporalSplit(g, '1.2'); ok(train.length === 200 && test.length === 200, 'split temporal');
  ok(ece(g, oracle) < 0.15, 'ece');
  const st = stackingFit(names, preds, train); ok(logloss(test, st.predict(test)) < 0.35, 'stacking aprende el oráculo');
  ok(beamSearch(names, preds, g).set.includes('oracle'), 'beam incluye oráculo');
  ok(backwardElimination(names, preds, g).kept.includes('oracle'), 'backward conserva oráculo');
  console.log('draftEvalPipeline selftest: OK (verifica el código, NO es evidencia empírica de ningún modelo)');
}
if (process.argv[1]?.endsWith('draftEvalPipeline.ts')) {
  const a = Object.fromEntries(process.argv.slice(2).map((x) => x.replace(/^--/, '').split('=')));
  if ('selftest' in a) selftest();
  else if (!a.games || !a.preds) { console.error('Faltan datos granulares por partida (--games, --preds). No se simulan resultados.'); process.exit(2); }
  else {
    const games = fs.readFileSync(a.games, 'utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l) as Game);
    const preds: Record<string, Preds> = {};
    for (const f of fs.readdirSync(a.preds).filter((x) => x.endsWith('.jsonl'))) preds[f.replace(/\.jsonl$/, '')] = new Map(fs.readFileSync(`${a.preds}/${f}`, 'utf8').split('\n').filter(Boolean).map((l) => { const o = JSON.parse(l); return [o.matchId, o.p] as [string, number]; }));
    const names = Object.keys(preds);
    console.log(JSON.stringify({ models: names.length, ablation: ablation(names, preds, games), forward: forwardSelection(names, preds, games), caruana: caruana(names, preds, games) }, null, 1));
  }
}
