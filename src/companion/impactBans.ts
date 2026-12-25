/**
 * Recomendador de bans por impacto empírico real:
 *   impacto(c) = Σ_rol (pickRate(c, rol) × max(0, shrunkWR(c, rol) − 0.50))
 * opcionalmente potenciado por amenaza directa de counter contra el campeón que planeás/elegiste jugar.
 * Solo usa evidencia de ladder; si no hay datos suficientes, devuelve lista vacía (sin inventar).
 */
import type { Role } from '../types';
import { ladderAvailable, ladderChampionStats, ladderRolePickRate } from '../utils/ladderMeta';
import { ladderRelationsAvailable, ladderVs } from '../utils/ladderRelations';

const ROLES: readonly Role[] = ['TOP', 'JUNGLE', 'MID', 'ADC', 'SUPPORT'];
const SHRINK_K = 100;
const MIN_GAMES = 40;

export interface ImpactBanCandidate {
  championId: string;
  /** Puntaje de impacto total (escala relativa positiva, típicamente 0–100). */
  score: number;
  /** Rol más peligroso del campeón. */
  topRole: Role;
  winRate: number;
  pickRate: number;
  /** Penalización esperada contra tu pick/hover en puntos WR (negativo = te gana). Null si no aplica. */
  counterThreatPts: number | null;
  games: number;
  reason: 'counter' | 'meta_impact';
}

export interface ImpactBanOptions {
  championIds: readonly string[];
  excludedIds?: ReadonlySet<string>;
  myChampionId?: string | null;
  myRole?: Role | null;
  /** Aliados con pick o hover confirmado para cubrir también sus peores counters reales. */
  allies?: ReadonlyArray<{ championId: string; role: Role | null }>;
  limit?: number;
}

export function rankImpactBans(opts: ImpactBanOptions): ImpactBanCandidate[] {
  if (!ladderAvailable()) return [];
  const excluded = opts.excludedIds ?? new Set<string>();
  const limit = Math.max(1, opts.limit ?? 6);
  const targets: Array<{ championId: string; role: Role; weight: number }> = [];
  if (opts.myChampionId && opts.myRole) {
    targets.push({ championId: opts.myChampionId, role: opts.myRole, weight: 1.0 });
  }
  if (opts.allies) {
    for (const a of opts.allies) {
      if (!a.championId || !a.role || a.championId === opts.myChampionId) continue;
      targets.push({ championId: a.championId, role: a.role, weight: 0.65 });
    }
  }
  const relOk = ladderRelationsAvailable() && targets.length > 0;
  const raw: Array<Omit<ImpactBanCandidate, 'score'> & { rawImpact: number }> = [];

  for (const id of opts.championIds) {
    if (excluded.has(id)) continue;
    let bestRole: Role | null = null;
    let bestRoleImpact = 0;
    let bestWr = 0.5;
    let bestPr = 0;
    let bestGames = 0;
    let totalImpact = 0;

    for (const role of ROLES) {
      const s = ladderChampionStats(id, role);
      const pr = ladderRolePickRate(id, role) ?? 0;
      if (!s || s.games < MIN_GAMES || pr < 0.8) continue;
      const shrunkWr = (s.wins + 0.5 * SHRINK_K) / (s.games + SHRINK_K);
      const adv = Math.max(0, shrunkWr - 0.5);
      const roleImp = pr * adv; // (% pick) × (ventaja WR)
      totalImpact += roleImp;
      if (roleImp >= bestRoleImpact) {
        bestRoleImpact = roleImp;
        bestRole = role;
        bestWr = shrunkWr;
        bestPr = pr;
        bestGames = s.games;
      }
    }

    if (!bestRole) continue;
    let counterThreatPts: number | null = null;
    let counterBoost = 0;
    if (relOk) {
      for (const tgt of targets) {
        const st = ladderVs(tgt.championId, tgt.role, id, tgt.role);
        if (!st || st.raw < 15) continue;
        const myWrVs = (st.winRate * st.games + 0.5 * 30) / (st.games + 30);
        const diffPts = (myWrVs - 0.5) * 100;
        if (diffPts < -1.5) {
          if (tgt.weight === 1.0 && (counterThreatPts === null || diffPts < counterThreatPts)) {
            counterThreatPts = Math.round(diffPts * 10) / 10;
          }
          // Escalar por cuánto se juega ese rival en el rol para no banear counters rarísimos
          const oppPr = Math.min(20, Math.max(1, ladderRolePickRate(id, tgt.role) ?? 1));
          counterBoost += (-diffPts / 100) * oppPr * 1.4 * tgt.weight;
        }
      }
    }

    const rawImpact = totalImpact + counterBoost;
    if (rawImpact <= 0.005) continue;
    raw.push({
      championId: id,
      topRole: bestRole,
      winRate: bestWr,
      pickRate: bestPr,
      counterThreatPts,
      games: bestGames,
      reason: counterBoost > totalImpact * 0.5 && counterThreatPts !== null ? 'counter' : 'meta_impact',
      rawImpact,
    });
  }

  raw.sort((a, b) => (b.rawImpact !== a.rawImpact ? b.rawImpact - a.rawImpact : a.championId.localeCompare(b.championId)));
  const topRaw = raw[0]?.rawImpact ?? 1;
  return raw.slice(0, limit).map((x) => ({
    championId: x.championId,
    topRole: x.topRole,
    winRate: x.winRate,
    pickRate: x.pickRate,
    counterThreatPts: x.counterThreatPts,
    games: x.games,
    reason: x.reason,
    score: Math.round((x.rawImpact / topRaw) * 100),
  }));
}
