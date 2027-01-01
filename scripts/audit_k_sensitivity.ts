/** Sensibilidad de las recomendaciones competitivas a la contracción K (y al N efectivo). Salida: docs/research/k_sensitivity.json.  --write para guardar. */
import fs from 'node:fs';
import { ladderEvidenceRows } from '../src/recommend/ladderEvidence';
import { estimateRoleShrinkage } from '../src/recommend/shrinkage';
import type { Role } from '../src/types';
const ROLES: Role[] = ['TOP', 'JUNGLE', 'MID', 'ADC', 'SUPPORT'];
const rows = ladderEvidenceRows();
const mult = [0.5, 0.75, 1, 1.5, 2];
const rank = (role: Role, K: number, useEss: boolean, minGames = 100) => {
  const rs = rows.filter((r) => r.role === role && r.games >= minGames);
  const N = rs.reduce((a, r) => a + r.games, 0), mu = rs.reduce((a, r) => a + r.wins, 0) / N;
  return rs.map((r) => { const e = useEss ? Math.min(r.effectiveGames ?? r.games, r.games * 1.5) : r.games; return { id: r.championId, m: mu + (r.wins / r.games - mu) * (e / (e + K)) }; }).sort((a, b) => b.m - a.m).map((x) => x.id);
};
const spearman = (a: string[], b: string[]) => { const pb = new Map(b.map((x, i) => [x, i])); const xs = a.map((x, i) => [i, pb.get(x)!] as const).filter((p) => p[1] !== undefined); const n = xs.length; const d2 = xs.reduce((t, [i, j]) => t + (i - j) ** 2, 0); return 1 - (6 * d2) / (n * (n * n - 1)); };
const out: Record<string, unknown> = { note: 'Ranking por media contraída (sin penalizaciones de viabilidad), filas con ≥100 partidas ponderadas. Exploratorio, mismos datos.', roles: {} };
for (const role of ROLES) {
  const est = estimateRoleShrinkage(rows, role); const base = rank(role, est.kappa, true);
  const res = mult.map((m) => { const r = rank(role, est.kappa * m, true); return { kMult: m, K: Math.round(est.kappa * m), top10Overlap: r.slice(0, 10).filter((x) => base.slice(0, 10).includes(x)).length, top5Overlap: r.slice(0, 5).filter((x) => base.slice(0, 5).includes(x)).length, spearman: +spearman(base, r).toFixed(3) }; });
  const noEss = estimateRoleShrinkage(rows.map((r) => ({ ...r, effectiveGames: undefined })), role);
  const r0 = rank(role, noEss.kappa, false);
  (out.roles as Record<string, unknown>)[role] = { kappaEss: Math.round(est.kappa), tauPp: +(est.tau * 100).toFixed(2), kappaWithoutEss: Math.round(noEss.kappa), top10OverlapEssVsNoEss: r0.slice(0, 10).filter((x) => base.slice(0, 10).includes(x)).length, sensitivity: res, top10: base.slice(0, 10) };
}
console.log(JSON.stringify(out, null, 1));
if (process.argv.includes('--write')) fs.writeFileSync('docs/research/k_sensitivity.json', JSON.stringify(out, null, 1) + '\n');
