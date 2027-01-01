/** Adaptador de EvidenceSource sobre la evidencia de ladder (Diamante 4+, ponderada por recencia) gobernada por EmpiricalDataPolicy. */
import type { Role } from '../types';
import { ladderAllRoleCounts, ladderRoleCounts, ladderChampionStats, ladderPatches } from '../utils/ladderMeta';
import { getLadderBuild } from '../builds/ladderBuilds';
import type { EvidenceSource, RoleEvidence } from './types';

/** Pesos de recencia por parche de la viabilidad (vida media 1,5 parches) y del esqueleto/builds (vida media 3), por rango (0 = el más nuevo). */
const W_META = (rank: number) => 0.5 ** (rank / 1.5);
const W_SKEL = (rank: number) => 0.5 ** (rank / 3);
const patchRank = (): Map<string, number> => {
  const key = (p: string) => { const [a, b] = p.split('.').map(Number); return a * 1000 + b; };
  return new Map(Object.keys(ladderPatches()).sort((a, b) => key(b) - key(a)).map((p, i) => [p, i]));
};
/**
 * Tamaño muestral EFECTIVO de Kish, ESS = (Σw)²/Σw², para una fila campeón×rol. Σw (las partidas "ponderadas") NO es el N efectivo:
 * con pesos ≤ 1, ESS ≥ Σw, de modo que usar Σw como N sobreestima la varianza del promedio ponderado (es conservador en la
 * varianza, pero sesga hacia ARRIBA el K estimado por momentos). Si hay conteos por parche (builds), se calcula exacto; si no,
 * se aplica el factor global de composición por parche (ESS/Σw global).
 */
export function effectiveGames(championId: string, role: Role, weightedGames: number): { ess: number; exact: boolean } {
  const rk = patchRank(); const patches = ladderPatches();
  const b = getLadderBuild(championId, role);
  if (b?.patches) {
    let sw = 0, sw2 = 0, ok = true;
    for (const [p, v] of Object.entries(b.patches as Record<string, number[]>)) {
      const r = rk.get(p); if (r === undefined) { ok = false; break; }
      const n = v[0] / W_SKEL(r); // conteo crudo por parche (las builds guardan el peso del esqueleto)
      sw += n * W_META(r); sw2 += n * W_META(r) ** 2;
    }
    if (ok && sw > 0 && sw2 > 0) { const ess = (sw * sw) / sw2; return { ess: Math.min(weightedGames * (ess / sw), weightedGames * 1.5), exact: true }; }
  }
  let sw = 0, sw2 = 0;
  for (const [p, n] of Object.entries(patches)) { const r = rk.get(p)!; sw += n * W_META(r); sw2 += n * W_META(r) ** 2; }
  return { ess: sw2 > 0 ? weightedGames * (sw / sw2) : weightedGames, exact: false };
}
export const ladderEvidenceSource: EvidenceSource = {
  id: 'ladder-diamond4plus-recency-weighted',
  roleEvidence(championId: string, role: Role): RoleEvidence | null {
    const c = ladderRoleCounts(championId, role);
    if (!c) return null;
    const total = ladderChampionStats(championId)?.games;
    return { championId, role, games: c.games, wins: c.wins, effectiveGames: effectiveGames(championId, role, c.games).ess, ...(typeof total === 'number' ? { championGames: total } : {}) };
  },
};

/** Filas de evidencia de todo el ladder (para estimar parámetros jerárquicos por rol). */
export function ladderEvidenceRows(): RoleEvidence[] {
  return ladderAllRoleCounts().map((r) => ({ championId: r.championId, role: r.role as Role, games: r.games, wins: r.wins, effectiveGames: effectiveGames(r.championId, r.role as Role, r.games).ess, championGames: r.championGames }));
}
