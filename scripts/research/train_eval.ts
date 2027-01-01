/**
 * Evaluación temporal REAL de modelos de fuerza de draft sobre el dataset granular (rama research-data, capa core).
 * Split por parche: entrena 16.22+16.23, selecciona λ en un dev interno (20 % de 16.23, determinista por hash de matchId),
 * REENTRENA y evalúa UNA vez en 16.24 (test de desarrollo). No toca la cohorte sellada (parche ≥ 26.25; aquí no existe).
 * Modelos (logística; x = azul − rojo, + ventaja de lado): M0 constante · M1 WR campeón-rol · M2 campeón-rol (Bradley–Terry por rol)
 * · M3 = M2 + cruces de línea · M4 = M3 + sinergias de dúo · M5 = M2 + sinergias (ablación sin cruces).
 * Uso: npx tsx scripts/research/train_eval.ts --core /tmp/rd [--write docs/research/model_comparison.json]
 */
import fs from 'node:fs';
import zlib from 'node:zlib';
const arg = (n: string, d: string) => { const i = process.argv.indexOf(`--${n}`); return i > 0 ? process.argv[i + 1] : d; };
const dir = arg('core', '/tmp/rd');
interface Row { matchId: string; patch: string; winTeam: number; blue: number[]; red: number[]; players: { k: string }[] }
const rows: Row[] = [];
for (const f of fs.readdirSync(dir).filter((x) => x.startsWith('drafts-'))) for (const l of zlib.gunzipSync(fs.readFileSync(`${dir}/${f}`)).toString().split('\n')) if (l) rows.push(JSON.parse(l));
const ROLES = ['TOP', 'JUNGLE', 'MID', 'ADC', 'SUPPORT'];
const ok = rows.filter((r) => (r.winTeam === 100 || r.winTeam === 200) && r.blue.every((x) => x !== null) && r.red.every((x) => x !== null));
const fnv = (s: string) => { let h = 2166136261; for (const c of s) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619) >>> 0; } return h; };
const byPatch = (p: string) => ok.filter((r) => r.patch === p);
const patches = [...new Set(ok.map((r) => r.patch))].sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));
const testP = patches[patches.length - 1]; const trainPs = patches.slice(0, -1);
const trainAll = ok.filter((r) => trainPs.includes(r.patch)); const test = byPatch(testP);
const last = trainPs[trainPs.length - 1];
const dev = trainAll.filter((r) => r.patch === last && fnv(r.matchId) % 5 === 0), fit = trainAll.filter((r) => !(r.patch === last && fnv(r.matchId) % 5 === 0));

type Group = 'main' | 'lane' | 'syn';
const DUOS: [number, number][] = [[3, 4], [1, 2], [0, 1]]; // ADC+SUP, JUNGLE+MID, TOP+JUNGLE
class Vocab { m = new Map<string, number>(); g: Group[] = []; id(k: string, g: Group) { let i = this.m.get(k); if (i === undefined) { i = this.m.size; this.m.set(k, i); this.g.push(g); } return i; } }
function feats(r: Row, v: Vocab, use: { main: boolean; lane: boolean; syn: boolean }): [number, number][] {
  const out: [number, number][] = [[v.id('side', 'main'), 1]];
  if (use.main) for (let i = 0; i < 5; i++) { out.push([v.id(`m|${ROLES[i]}|${r.blue[i]}`, 'main'), 1]); out.push([v.id(`m|${ROLES[i]}|${r.red[i]}`, 'main'), -1]); }
  if (use.lane) for (let i = 0; i < 5; i++) { const a = r.blue[i], b = r.red[i]; const lo = Math.min(a, b), hi = Math.max(a, b); out.push([v.id(`l|${ROLES[i]}|${lo}|${hi}`, 'lane'), a === lo ? 1 : -1]); }
  if (use.syn) for (const [i, j] of DUOS) for (const [team, s] of [[r.blue, 1], [r.red, -1]] as const) out.push([v.id(`s|${i}${j}|${team[i]}|${team[j]}`, 'syn'), s]);
  return out;
}
interface Model { w: Float64Array; v: Vocab; use: { main: boolean; lane: boolean; syn: boolean } }
function fitLR(data: Row[], use: Model['use'], lam: Record<Group, number>, epochs = 6): Model {
  const v = new Vocab(); const X = data.map((r) => feats(r, v, use)); const y = data.map((r) => (r.winTeam === 100 ? 1 : 0));
  const w = new Float64Array(v.m.size), G = new Float64Array(v.m.size).fill(1e-8); const n = X.length;
  const order = Array.from({ length: n }, (_, i) => i).sort((a, b) => fnv(data[a].matchId) - fnv(data[b].matchId));
  for (let ep = 0; ep < epochs; ep++) for (const i of order) {
    let z = 0; for (const [j, x] of X[i]) z += w[j] * x; const e = 1 / (1 + Math.exp(-z)) - y[i];
    for (const [j, x] of X[i]) { const g = e * x + (lam[v.g[j]] / n) * w[j] * 1; G[j] += g * g; w[j] -= (0.15 / Math.sqrt(G[j])) * g; }
  }
  return { w, v, use };
}
function predict(m: Model, r: Row): number { let z = 0; const lv = m.v; for (const [k, x] of feats(r, new Proxy(lv, { get: (t, p) => (p === 'id' ? (key: string) => t.m.get(key) ?? -1 : (t as never)[p as never]) }) as Vocab, m.use)) if (k >= 0) z += m.w[k] * x; return 1 / (1 + Math.exp(-z)); }
const metrics = (p: number[], y: number[]) => {
  const n = p.length; const ll = -p.reduce((a, q, i) => a + (y[i] ? Math.log(Math.max(q, 1e-9)) : Math.log(Math.max(1 - q, 1e-9))), 0) / n;
  const br = p.reduce((a, q, i) => a + (q - y[i]) ** 2, 0) / n; const acc = p.reduce((a, q, i) => a + ((q >= 0.5 ? 1 : 0) === y[i] ? 1 : 0), 0) / n;
  const idx = p.map((_, i) => i).sort((a, b) => p[a] - p[b]); let pos = 0, sum = 0; idx.forEach((i, r) => { if (y[i]) { sum += r + 1; pos++; } }); const auc = (sum - pos * (pos + 1) / 2) / (pos * (n - pos));
  return { logloss: ll, brier: br, accuracy: acc, auc };
};
const ece = (p: number[], y: number[]) => { const b = Array.from({ length: 10 }, () => [0, 0, 0]); p.forEach((q, i) => { const k = Math.min(9, Math.floor(q * 10)); b[k][0]++; b[k][1] += q; b[k][2] += y[i]; }); return b.reduce((a, [c, sp, sy]) => a + (c ? (c / p.length) * Math.abs(sp / c - sy / c) : 0), 0); };
const lossVec = (p: number[], y: number[]) => p.map((q, i) => -(y[i] ? Math.log(Math.max(q, 1e-9)) : Math.log(Math.max(1 - q, 1e-9))));
function bootCI(d: number[], B = 400, seed = 20261231): [number, number] { let s = seed; const rnd = () => (s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296; const n = d.length; const m: number[] = []; for (let b = 0; b < B; b++) { let t = 0; for (let i = 0; i < n; i++) t += d[(rnd() * n) | 0]; m.push(t / n); } m.sort((a, c) => a - c); return [m[Math.floor(B * 0.025)], m[Math.floor(B * 0.975)]]; }

const yTest = test.map((r) => (r.winTeam === 100 ? 1 : 0)), yDev = dev.map((r) => (r.winTeam === 100 ? 1 : 0));
const models: Record<string, { use: Model['use']; grid: Record<Group, number>[] }> = {
  M2_campeonRol: { use: { main: true, lane: false, syn: false }, grid: [10, 100, 1000, 1e4].map((l) => ({ main: l, lane: 0, syn: 0 })) },
  M3_mas_cruces: { use: { main: true, lane: true, syn: false }, grid: [1e3, 1e4, 1e5, 1e6, 1e7].map((l) => ({ main: 100, lane: l, syn: 0 })) },
  M4_mas_sinergias: { use: { main: true, lane: true, syn: true }, grid: [1e4, 1e5, 1e6].flatMap((ls) => [1e5, 1e6, 1e7].map((lsy) => ({ main: 100, lane: ls, syn: lsy }))) },
  M5_sinergias_sin_cruces: { use: { main: true, lane: false, syn: true }, grid: [1e4, 1e5, 1e6, 1e7].map((lsy) => ({ main: 100, lane: 0, syn: lsy })) },
};
const out: any = { note: 'Evaluación temporal REAL (datos granulares de la rama research-data). Test de desarrollo = último parche; no es la cohorte sellada. Las partidas de un mismo jugador no son independientes: los IC por bootstrap de partidas son optimistas.', data: { matches: ok.length, patches: Object.fromEntries(patches.map((p) => [p, byPatch(p).length])), train: fit.length, dev: dev.length, test: test.length, testPatch: testP }, models: {} as any };
const preds: Record<string, number[]> = {};
const blueRate = fit.filter((r) => r.winTeam === 100).length / fit.length;
preds.M0_constante = test.map(() => blueRate);
{ // M1: WR campeón-rol sumado como log-odds centrados (sin ajuste conjunto)
  const st = new Map<string, [number, number]>(); for (const r of trainAll) for (let i = 0; i < 5; i++) for (const [team, win] of [[r.blue, r.winTeam === 100], [r.red, r.winTeam === 200]] as const) { const k = `${ROLES[i]}|${team[i]}`; const a = st.get(k) ?? [0, 0]; a[0]++; a[1] += win ? 1 : 0; st.set(k, a); }
  const lg = (q: number) => Math.log(q / (1 - q)); const sc = (team: number[]) => team.reduce((a, c, i) => { const s = st.get(`${ROLES[i]}|${c}`); return a + (s ? lg((s[1] + 0.5 * 200) / (s[0] + 200)) : 0); }, 0);
  preds.M1_wrCampeonRol = test.map((r) => 1 / (1 + Math.exp(-(lg(blueRate) + sc(r.blue) - sc(r.red)))));
}
for (const [name, cfg] of Object.entries(models)) {
  let best = cfg.grid[0], bl = Infinity; const tried: any[] = [];
  for (const lam of cfg.grid) { const m = fitLR(fit, cfg.use, lam); const l = metrics(dev.map((r) => predict(m, r)), yDev).logloss; tried.push({ lam, devLogloss: +l.toFixed(5) }); if (l < bl) { bl = l; best = lam; } }
  const m = fitLR(trainAll, cfg.use, best); preds[name] = test.map((r) => predict(m, r)); out.models[name] = { chosenLambda: best, devSearch: tried, features: m.v.m.size };
}
const base = 'M2_campeonRol';
for (const [name, p] of Object.entries(preds)) {
  const me = metrics(p, yTest); const e: any = { ...(out.models[name] ?? {}), ...Object.fromEntries(Object.entries(me).map(([k, v]) => [k, +v.toFixed(5)])), ece: +ece(p, yTest).toFixed(4) };
  e.accuracyCI95 = bootCI(p.map((q, i) => ((q >= 0.5 ? 1 : 0) === yTest[i] ? 1 : 0))).map((x) => +x.toFixed(4));
  if (name !== base && preds[base]) { const lb = lossVec(preds[base], yTest); const d = lossVec(p, yTest).map((l, i) => l - lb[i]); const mean = d.reduce((a, b) => a + b, 0) / d.length; e.deltaLoglossVsM2 = +mean.toFixed(6); e.deltaLoglossVsM2CI95 = bootCI(d).map((x) => +x.toFixed(6)); }
  out.models[name] = e;
}
// Dependencia entre partidas: concentración de jugadores
const cnt = new Map<string, number>(); for (const r of ok) for (const p of r.players) cnt.set(p.k, (cnt.get(p.k) ?? 0) + 1);
const v = [...cnt.values()].sort((a, b) => b - a); const tot = v.reduce((a, b) => a + b, 0);
out.dependence = { uniquePlayers: v.length, maxMatchesOnePlayer: v[0], top1pctPlayersShareOfSlots: +(v.slice(0, Math.ceil(v.length * 0.01)).reduce((a, b) => a + b, 0) / tot).toFixed(3), playersWithMoreThanOneMatch: v.filter((x) => x > 1).length };
out.blueSideWinRate = +(ok.filter((r) => r.winTeam === 100).length / ok.length).toFixed(4);
console.log(JSON.stringify(out, null, 1));
const w = arg('write', ''); if (w) fs.writeFileSync(w, JSON.stringify(out, null, 1) + '\n');
