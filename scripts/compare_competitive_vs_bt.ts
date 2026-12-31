/**
 * Verificación cruzada (NO validación fuera de muestra): compara la fuerza competitiva v2 (winrate contraído con K empírico-Bayes
 * y viabilidad) contra la fuerza Bradley–Terry desconfundida de `btArtifact.json` (entrenada con las MISMAS partidas, regularizada).
 * Ambas salen de los mismos datos: la concordancia indica que el orden v2 no es un artefacto de la contracción, no que sea "correcto".
 * Uso: npx tsx scripts/compare_competitive_vs_bt.ts [ROL]
 */
import fs from 'node:fs';
import type { Role } from '../src/types';
import { createViabilityShrinkageEstimator } from '../src/recommend/viabilityEstimator';
import { createShrunkRoleWinrateEstimator } from '../src/recommend/competitiveEstimator';
import { ladderEvidenceRows, ladderEvidenceSource } from '../src/recommend/ladderEvidence';
import { rankRecommendations } from '../src/recommend/orchestrator';

const bt = JSON.parse(fs.readFileSync('src/data/btArtifact.json', 'utf8'));
const rows = ladderEvidenceRows();
const roles: Role[] = process.argv[2] ? [process.argv[2] as Role] : ['TOP', 'JUNGLE', 'MID', 'ADC', 'SUPPORT'];
const rank = (xs: number[]) => { const idx = xs.map((v, i) => [v, i]).sort((a, b) => a[0] - b[0]); const r = new Array(xs.length); idx.forEach(([, i], k) => { r[i] = k; }); return r; };
const spearman = (a: number[], b: number[]) => { const ra = rank(a), rb = rank(b); const n = a.length; const ma = (n - 1) / 2; let num = 0, da = 0, db = 0; for (let i = 0; i < n; i++) { num += (ra[i] - ma) * (rb[i] - ma); da += (ra[i] - ma) ** 2; db += (rb[i] - ma) ** 2; } return num / Math.sqrt(da * db); };
const out: Record<string, unknown> = {};
for (const role of roles) {
  const ids = rows.filter((r) => r.role === role && r.games >= 15).map((r) => r.championId);
  const betaOf = (id: string) => bt.beta[`${id.toLowerCase()}|${role}`] as number | undefined;
  const common = ids.filter((id) => typeof betaOf(id) === 'number');
  const res: Record<string, unknown> = { candidates: ids.length, withBT: common.length };
  for (const [name, est] of [['legacyK140', createShrunkRoleWinrateEstimator()], ['v2', createViabilityShrinkageEstimator({ rows })]] as const) {
    const ranked = rankRecommendations({ view: 'competitive', role, candidateIds: common, evidence: ladderEvidenceSource, estimator: est });
    const mean = new Map(ranked.map((x) => [x.championId, x.estimate.mean as number]));
    const a = common.map((id) => mean.get(id)!), b = common.map((id) => betaOf(id)!);
    const topBT = [...common].sort((x, y) => betaOf(y)! - betaOf(x)!).slice(0, 10);
    const topEst = ranked.slice(0, 10).map((x) => x.championId);
    res[name] = { spearmanVsBT: +spearman(a, b).toFixed(3), top10Overlap: topEst.filter((id) => topBT.includes(id)).length, top10: topEst.join(',') };
  }
  res.topBT = [...common].sort((x, y) => betaOf(y)! - betaOf(x)!).slice(0, 10).join(',');
  out[role] = res;
}
console.log(JSON.stringify(out, null, 1));
