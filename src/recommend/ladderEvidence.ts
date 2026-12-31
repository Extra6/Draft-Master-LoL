/** Adaptador de EvidenceSource sobre la evidencia de ladder (Diamante 4+, ponderada por recencia) gobernada por EmpiricalDataPolicy. */
import type { Role } from '../types';
import { ladderAllRoleCounts, ladderRoleCounts, ladderChampionStats } from '../utils/ladderMeta';
import type { EvidenceSource, RoleEvidence } from './types';

export const ladderEvidenceSource: EvidenceSource = {
  id: 'ladder-diamond4plus-recency-weighted',
  roleEvidence(championId: string, role: Role): RoleEvidence | null {
    const c = ladderRoleCounts(championId, role);
    if (!c) return null;
    const total = ladderChampionStats(championId)?.games;
    return { championId, role, games: c.games, wins: c.wins, ...(typeof total === 'number' ? { championGames: total } : {}) };
  },
};

/** Filas de evidencia de todo el ladder (para estimar parámetros jerárquicos por rol). */
export function ladderEvidenceRows(): RoleEvidence[] {
  return ladderAllRoleCounts().map((r) => ({ championId: r.championId, role: r.role as Role, games: r.games, wins: r.wins, championGames: r.championGames }));
}
