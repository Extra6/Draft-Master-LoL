/**
 * Seguridad en Blind Pick (picks #1–#3, cuando todavía no se ve al rival directo de línea).
 * Evalúa qué tan vulnerable es un campeón frente al pool popular del rol usando datos reales de
 * `ladderRelations.json` ponderados por `ladderRolePickRate`. Sin muestra suficiente → null.
 */
import type { Role } from '../types';
import { ladderRoleField, ladderRolePickRate } from '../utils/ladderMeta';
import { ladderRelationsAvailable, ladderVs } from '../utils/ladderRelations';

export interface BlindPickCounter {
  enemyId: string;
  winRate: number;
  games: number;
  pickRate: number;
}

export interface BlindPickSafety {
  /** 0–100 (50 = neutro, >55 seguro, <45 vulnerable a counters comunes). */
  score: number;
  /** Peor matchup ponderado o más frecuente por debajo de 50% (con muestra suficiente). */
  worstCounter: BlindPickCounter | null;
  /** Winrate esperado ponderado por popularidad del pool rival del rol (0–1). */
  expectedWr: number;
  /** Número de matchups reales con muestra suficiente que respaldan el cálculo. */
  matchupsUsed: number;
  tier: 'SAFE' | 'NEUTRAL' | 'RISKY';
}

const MIN_RAW_MATCHUP = 12;
const SHRINK_K = 25;

export interface BlindPickLookup {
  field: (role: Role, n: number) => string[];
  pickRate: (id: string, role: Role) => number | null;
  vs: (champ: string, role: Role, enemy: string) => { winRate: number; raw: number; games: number } | null;
  available: () => boolean;
}

const defaultLookup: BlindPickLookup = {
  field: (role, n) => ladderRoleField(role, n),
  pickRate: (id, role) => ladderRolePickRate(id, role),
  vs: (champ, role, enemy) => ladderVs(champ, role, enemy, role),
  available: () => ladderRelationsAvailable(),
};

/** Calcula la seguridad en Blind Pick de un campeón+rol frente a los 18 rivales más jugados del rol. */
export function computeBlindPickSafety(
  championId: string,
  role: Role,
  lookup: BlindPickLookup = defaultLookup,
): BlindPickSafety | null {
  if (!lookup.available()) return null;
  const field = lookup.field(role, 18).filter((e) => e !== championId);
  if (field.length === 0) return null;

  let wSum = 0;
  let wrWeighted = 0;
  let used = 0;
  let worst: BlindPickCounter | null = null;
  let worstShrunk = Infinity;

  for (const enemyId of field) {
    const stat = lookup.vs(championId, role, enemyId);
    if (!stat || stat.raw < MIN_RAW_MATCHUP) continue;
    const pr = Math.max(0.5, lookup.pickRate(enemyId, role) ?? 1);
    const shrunk = (stat.winRate * stat.games + 0.5 * SHRINK_K) / (stat.games + SHRINK_K);
    wSum += pr;
    wrWeighted += pr * shrunk;
    used++;
    if (shrunk < worstShrunk) {
      worstShrunk = shrunk;
      worst = { enemyId, winRate: shrunk, games: stat.raw, pickRate: pr };
    }
  }

  if (used < 3 || wSum <= 0) return null;
  const expectedWr = wrWeighted / wSum;
  const worstPenalty = worst && worst.winRate < 0.48 ? (0.48 - worst.winRate) * 180 : 0;
  const rawScore = 50 + (expectedWr - 0.5) * 400 - worstPenalty;
  const score = Math.round(Math.max(0, Math.min(100, rawScore)));
  const tier: BlindPickSafety['tier'] = score >= 54 ? 'SAFE' : score <= 44 ? 'RISKY' : 'NEUTRAL';
  return { score, worstCounter: worst, expectedWr, matchupsUsed: used, tier };
}
