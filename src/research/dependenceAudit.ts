/**
 * Diagnóstico de dependencia entre partidas (SOLO datos históricos; no altera el protocolo ni el análisis preregistrado).
 * El bootstrap/permutación preregistrados tratan cada partida como unidad independiente. Estas funciones miden cuánto se viola:
 *  - solapamiento de jugadores (componentes conexos partida–jugador),
 *  - autocorrelación temporal lag-1 y efecto de diseño por bloques de tiempo,
 *  - razón SE(bootstrap por clúster) / SE(bootstrap por partida) (>1 ⇒ el IC por partida subestima la incertidumbre).
 */
function rng(seed: number) { let s = seed >>> 0; return () => ((s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296); }
const mean = (x: number[]) => x.reduce((p, c) => p + c, 0) / (x.length || 1);
const sd = (x: number[]) => { const m = mean(x); return Math.sqrt(x.reduce((p, c) => p + (c - m) ** 2, 0) / Math.max(1, x.length - 1)); };

export interface PlayerOverlap { matches: number; players: number; matchesSharingPlayer: number; shareSharing: number; maxAppearances: number; components: number; largestComponent: number }
export function playerOverlap(matches: readonly { id: string; players: readonly string[] }[]): PlayerOverlap {
  const parent = new Map<string, string>(); const find = (x: string): string => { let r = x; while (parent.get(r) !== r) r = parent.get(r)!; let c = x; while (parent.get(c) !== r) { const n = parent.get(c)!; parent.set(c, r); c = n; } return r; };
  const union = (a: string, b: string) => { const ra = find(a), rb = find(b); if (ra !== rb) parent.set(ra, rb); };
  const app = new Map<string, number>(); const byPlayer = new Map<string, string[]>();
  for (const m of matches) { parent.set('m:' + m.id, 'm:' + m.id); for (const p of new Set(m.players)) { app.set(p, (app.get(p) ?? 0) + 1); (byPlayer.get(p) ?? byPlayer.set(p, []).get(p)!).push(m.id); } }
  for (const [, ms] of byPlayer) for (let i = 1; i < ms.length; i++) union('m:' + ms[0], 'm:' + ms[i]);
  const sizes = new Map<string, number>(); for (const m of matches) { const r = find('m:' + m.id); sizes.set(r, (sizes.get(r) ?? 0) + 1); }
  const sharing = matches.filter((m) => [...new Set(m.players)].some((p) => (app.get(p) ?? 0) > 1)).length;
  return { matches: matches.length, players: app.size, matchesSharingPlayer: sharing, shareSharing: matches.length ? sharing / matches.length : 0, maxAppearances: Math.max(0, ...app.values()), components: sizes.size, largestComponent: Math.max(0, ...sizes.values()) };
}
/** Autocorrelación lag-1 de la serie ordenada en el tiempo. */
export function lag1Autocorr(d: readonly number[]): number { const m = mean([...d]); let num = 0, den = 0; for (let i = 0; i < d.length; i++) { den += (d[i] - m) ** 2; if (i) num += (d[i] - m) * (d[i - 1] - m); } return den > 0 ? num / den : 0; }
/** Bootstrap por clúster: remuestrea clústeres completos; devuelve el error estándar de la media. */
export function clusterBootstrapSE(d: readonly number[], cluster: readonly (string | number)[], seed = 20261228, B = 2000): number {
  const groups = new Map<string | number, number[]>(); d.forEach((v, i) => (groups.get(cluster[i]) ?? groups.set(cluster[i], []).get(cluster[i])!).push(v));
  const gs = [...groups.values()]; const r = rng(seed); const ms: number[] = [];
  for (let b = 0; b < B; b++) { let s = 0, n = 0; for (let i = 0; i < gs.length; i++) { const g = gs[Math.floor(r() * gs.length)]; for (const v of g) s += v; n += g.length; } ms.push(s / n); }
  return sd(ms);
}
export const matchBootstrapSE = (d: readonly number[], seed = 20261228, B = 2000) => clusterBootstrapSE(d, d.map((_, i) => i), seed, B);
export interface DependenceReport { n: number; lag1: number; seMatch: number; seDay: number; ratioDay: number; sePlayerComponent?: number; ratioComponent?: number }
export function dependenceReport(d: readonly number[], timestamps: readonly number[], componentOf?: readonly (string | number)[]): DependenceReport {
  const seMatch = matchBootstrapSE(d), seDay = clusterBootstrapSE(d, timestamps.map((t) => Math.floor(t / 86_400_000)));
  const rep: DependenceReport = { n: d.length, lag1: lag1Autocorr(d), seMatch, seDay, ratioDay: seDay / seMatch };
  if (componentOf) { rep.sePlayerComponent = clusterBootstrapSE(d, componentOf); rep.ratioComponent = rep.sePlayerComponent / seMatch; }
  return rep;
}
