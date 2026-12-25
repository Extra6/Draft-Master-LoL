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
  /** Relative impact score (0–100). */
  score: number;
  /** Most dangerous role for this ban candidate. */
  topRole: Role;
  winRate: number;
  pickRate: number;
  /** Expected counter penalty vs your pick/hover in WR pts (negative = beats you). Null if N/A. */
  counterThreatPts: number | null;
  games: number;
  reason: 'counter' | 'team_counter' | 'meta_impact';
  /** Probability [0..1] that the enemy team can still fill `topRole`. */
  openRoleProb?: number;
}

export interface ImpactBanOptions {
  championIds: readonly string[];
  excludedIds?: ReadonlySet<string>;
  myChampionId?: string | null;
  myRole?: Role | null;
  /** Ally picks or hovers to also cover severe counters. */
  allies?: ReadonlyArray<{ championId: string; role: Role | null }>;
  /** Posterior role distributions of already-revealed enemies; used to avoid banning locked roles. */
  inferredEnemyRoles?: ReadonlyArray<{ posteriors: Readonly<Record<Role, number>> }>;
  /** Optional deconfounded BT strength (logit units) to replace raw shrunk WR when available. */
  btBetaOf?: (championId: string, role: Role) => number | null;
  limit?: number;
}

/**
 * Computes marginal probability that each role is still open for the enemy team,
 * given posterior role distributions of already-picked enemies.
 * Clamped to [0, 1]; when no enemies are revealed, every role returns 1.0.
 */
export function openRoleProbabilities(
  inferredEnemyRoles?: ReadonlyArray<{ posteriors: Readonly<Record<Role, number>> }>,
): Record<Role, number> {
  const taken: Record<Role, number> = { TOP: 0, JUNGLE: 0, MID: 0, ADC: 0, SUPPORT: 0 };
  if (inferredEnemyRoles && inferredEnemyRoles.length > 0) {
    for (const inf of inferredEnemyRoles) {
      for (const r of ROLES) {
        const p = inf.posteriors[r] ?? 0;
        if (Number.isFinite(p) && p > 0) taken[r] += p;
      }
    }
  }
  return {
    TOP: Math.round(Math.max(0, Math.min(1, 1 - taken.TOP)) * 1000) / 1000,
    JUNGLE: Math.round(Math.max(0, Math.min(1, 1 - taken.JUNGLE)) * 1000) / 1000,
    MID: Math.round(Math.max(0, Math.min(1, 1 - taken.MID)) * 1000) / 1000,
    ADC: Math.round(Math.max(0, Math.min(1, 1 - taken.ADC)) * 1000) / 1000,
    SUPPORT: Math.round(Math.max(0, Math.min(1, 1 - taken.SUPPORT)) * 1000) / 1000,
  };
}

export function rankImpactBans(opts: ImpactBanOptions): ImpactBanCandidate[] {
  if (!ladderAvailable()) return [];
  const excluded = opts.excludedIds ?? new Set<string>();
  const limit = Math.max(1, opts.limit ?? 6);
  const openProb = openRoleProbabilities(opts.inferredEnemyRoles);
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
      const roleOpen = openProb[role];
      if (roleOpen <= 0.05) continue;
      const s = ladderChampionStats(id, role);
      const pr = ladderRolePickRate(id, role) ?? 0;
      if (!s || s.games < MIN_GAMES || pr < 0.8) continue;
      const shrunkWr = (s.wins + 0.5 * SHRINK_K) / (s.games + SHRINK_K);
      const btB = opts.btBetaOf ? opts.btBetaOf(id, role) : null;
      const effWr = btB !== null && Number.isFinite(btB) ? 1 / (1 + Math.exp(-btB)) : shrunkWr;
      const adv = Math.max(0, effWr - 0.5);
      const roleImp = pr * adv * roleOpen;
      totalImpact += roleImp;
      if (roleImp >= bestRoleImpact) {
        bestRoleImpact = roleImp;
        bestRole = role;
        bestWr = effWr;
        bestPr = pr;
        bestGames = s.games;
      }
    }

    if (!bestRole) continue;
    let counterThreatPts: number | null = null;
    let myCounterBoost = 0;
    let teamCounterBoost = 0;
    if (relOk) {
      for (const tgt of targets) {
        const roleOpen = openProb[tgt.role];
        if (roleOpen <= 0.05) continue;
        const st = ladderVs(tgt.championId, tgt.role, id, tgt.role);
        if (!st || st.raw < 15) continue;
        const myWrVs = (st.winRate * st.games + 0.5 * 30) / (st.games + 30);
        const diffPts = (myWrVs - 0.5) * 100;
        if (diffPts < -1.5) {
          if (tgt.weight === 1.0 && (counterThreatPts === null || diffPts < counterThreatPts)) {
            counterThreatPts = Math.round(diffPts * 10) / 10;
          }
          const oppPr = Math.min(20, Math.max(1, ladderRolePickRate(id, tgt.role) ?? 1));
          const boost = (-diffPts / 100) * oppPr * 1.4 * tgt.weight * roleOpen;
          if (tgt.weight === 1.0) myCounterBoost += boost;
          else teamCounterBoost += boost;
        }
      }
    }

    const totalCounterBoost = myCounterBoost + teamCounterBoost;
    const rawImpact = totalImpact + totalCounterBoost;
    if (rawImpact <= 0.005) continue;
    const reason: ImpactBanCandidate['reason'] =
      myCounterBoost > totalImpact * 0.5 && counterThreatPts !== null
        ? 'counter'
        : teamCounterBoost > totalImpact * 0.5 && teamCounterBoost >= myCounterBoost
          ? 'team_counter'
          : 'meta_impact';
    raw.push({
      championId: id,
      topRole: bestRole,
      winRate: bestWr,
      pickRate: bestPr,
      counterThreatPts,
      games: bestGames,
      reason,
      openRoleProb: openProb[bestRole],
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
    openRoleProb: x.openRoleProb,
    score: Math.round((x.rawImpact / topRaw) * 100),
  }));
}

