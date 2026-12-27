/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * Perfil del jugador a partir de datos que el propio cliente de LoL ya tiene (maestría e historial reciente).
 * Funciones puras: sin red ni DOM. Alimenta las recomendaciones (comodidad/dominio) y el coach.
 */
import type { Role, BuilderRecommendation, UserSettings } from '../types';
import { resolveDraftmasterChampionId } from '../utils/championNumericKeys';
import { applyPersonalReason } from '../engines/causalReasons';

export interface LcuMasteryEntry { championId: number; championLevel?: number; championPoints?: number; lastPlayTime?: number }
export interface LcuMatchParticipant {
  championId: number;
  stats?: { win?: boolean; kills?: number; deaths?: number; assists?: number; totalMinionsKilled?: number; neutralMinionsKilled?: number; goldEarned?: number; totalDamageDealtToChampions?: number; visionScore?: number };
  timeline?: { lane?: string; role?: string };
}
export interface LcuMatchGame { gameId?: number; gameCreation?: number; gameDuration?: number; queueId?: number; participants?: LcuMatchParticipant[] }
export interface LcuProfileRaw { mastery: LcuMasteryEntry[]; games: LcuMatchGame[]; /** Jugador local (para atribuir su historial). */ puuid?: string | null }

export type ComfortLevel = 'MAIN' | 'COMFORT' | 'KNOWN' | 'NONE';

export interface RoleChampHistory {
  games: number;
  wins: number;
  winRate: number | null;
  weightedGames: number;
  weightedWins: number;
}

export interface ChampionComfort {
  championId: string;
  level: number;
  points: number;
  daysSincePlayed: number | null;
  recentGames: number;
  recentWins: number;
  recentWinRate: number | null;
  comfort: ComfortLevel;
  /** 0-100 */
  score: number;
  /** Role-specific recent history with time decay and queue weighting (optional for legacy fixtures). */
  byRole?: Partial<Record<Role, RoleChampHistory>>;
}

/** Weight by League queue ID so Ranked games carry more signal than casual modes. Unknown queueId stays neutral (1.0). */
export function queueWeight(queueId: number | null | undefined): number {
  if (queueId === null || queueId === undefined) return 1.0;
  if (queueId === 420 || queueId === 440) return 1.0; // Ranked Solo / Flex
  if (queueId === 400 || queueId === 430 || queueId === 490) return 0.5; // Normal Draft / Blind / Quickplay
  return 0.25; // ARAM / rotating modes
}

const DEFAULT_HISTORY_HALF_LIFE_DAYS = 45;

function accumulateHistoryIntoChampions(
  champions: Record<string, ChampionComfort>,
  recent: readonly RecentGame[],
  now: number,
  halfLifeDays = DEFAULT_HISTORY_HALF_LIFE_DAYS,
): void {
  const touch = (id: string): ChampionComfort => (champions[id] ??= {
    championId: id, level: 0, points: 0, daysSincePlayed: null, recentGames: 0, recentWins: 0, recentWinRate: null, comfort: 'NONE', score: 0,
  });
  for (const g of recent) {
    if (!g.championId) continue;
    const c = touch(g.championId);
    c.recentGames++;
    if (g.win) c.recentWins++;
    if (g.role) {
      const ageDays = g.createdAt ? Math.max(0, (now - g.createdAt) / 86_400_000) : 0;
      const timeW = halfLifeDays > 0 ? Math.pow(0.5, ageDays / halfLifeDays) : 1;
      const wt = timeW * queueWeight(g.queueId);
      const map = (c.byRole ??= {});
      const entry = (map[g.role] ??= { games: 0, wins: 0, winRate: null, weightedGames: 0, weightedWins: 0 });
      entry.games++;
      if (g.win) entry.wins++;
      entry.weightedGames += wt;
      if (g.win) entry.weightedWins += wt;
    }
  }
  for (const c of Object.values(champions)) {
    c.recentWinRate = c.recentGames > 0 ? c.recentWins / c.recentGames : null;
    if (c.byRole) {
      for (const e of Object.values(c.byRole)) {
        if (!e) continue;
        e.winRate = e.games > 0 ? e.wins / e.games : null;
        e.weightedGames = Math.round(e.weightedGames * 1000) / 1000;
        e.weightedWins = Math.round(e.weightedWins * 1000) / 1000;
      }
    }
    const { comfort, score } = comfortFrom(c.level, c.points, c.recentGames, c.recentWinRate);
    c.comfort = comfort; c.score = score;
  }
}

export interface RecentGame {
  championId: string | null;
  role: Role | null;
  win: boolean;
  kills: number; deaths: number; assists: number;
  cs: number; durationMin: number; gold: number; damage: number; vision: number;
  createdAt: number | null;
  queueId: number | null;
}

export interface PlayerProfile {
  champions: Record<string, ChampionComfort>;
  recent: RecentGame[];
  /** Roles más jugados recientemente, de más a menos (mínimo 2 partidas). */
  preferredRoles: Role[];
  hasData: boolean;
}

export const EMPTY_PROFILE: PlayerProfile = { champions: {}, recent: [], preferredRoles: [], hasData: false };

export function laneToRole(lane?: unknown, role?: unknown): Role | null {
  const l = (typeof lane === 'string' ? lane : '').toUpperCase();
  const r = (typeof role === 'string' ? role : '').toUpperCase();
  if (l === 'TOP') return 'TOP';
  if (l === 'JUNGLE') return 'JUNGLE';
  if (l === 'MIDDLE' || l === 'MID') return 'MID';
  if (l === 'BOTTOM' || l === 'BOT') {
    if (r.includes('SUPPORT')) return 'SUPPORT';
    if (r.includes('CARRY') || r === 'SOLO' || r === 'NONE' || r === '') return 'ADC';
    return 'ADC';
  }
  if (l === 'UTILITY' || l === 'SUPPORT') return 'SUPPORT';
  return null;
}

export const RECENT_WR_SHRINK_K = 6;

export function comfortFrom(level: number, points: number, recentGames: number, recentWinRate: number | null): { comfort: ComfortLevel; score: number } {
  // Dominio histórico (puntos/nivel) + práctica reciente (partidas y resultados contraídos hacia 50%).
  const safePoints = Number.isFinite(points) ? Math.max(0, points) : 0;
  const safeLevel = Number.isFinite(level) ? Math.max(0, level) : 0;
  const safeGames = Number.isFinite(recentGames) ? Math.max(0, recentGames) : 0;
  let score = 0;
  score += Math.min(45, Math.sqrt(safePoints / 100_000) * 45);
  score += Math.min(10, Math.max(0, safeLevel - 3) * 2.5);
  score += Math.min(30, safeGames * 7.5);
  if (safeGames > 0 && recentWinRate !== null && Number.isFinite(recentWinRate)) {
    const safeWr = Math.max(0, Math.min(1, recentWinRate));
    const wins = safeWr * safeGames;
    const shrunkWr = (wins + 0.5 * RECENT_WR_SHRINK_K) / (safeGames + RECENT_WR_SHRINK_K);
    score += Math.max(-10, Math.min(15, (shrunkWr - 0.5) * 60));
  }
  score = Math.round(Math.max(0, Math.min(100, score)));
  const comfort: ComfortLevel = score >= 65 ? 'MAIN' : score >= 40 ? 'COMFORT' : (safePoints >= 8_000 || safeGames >= 1) ? 'KNOWN' : 'NONE';
  return { comfort, score };
}

export function buildPlayerProfile(raw: LcuProfileRaw | null | undefined, dynamicKeyMap?: ReadonlyMap<number, string> | null, now = Date.now()): PlayerProfile {
  if (!raw) return EMPTY_PROFILE;
  const idOf = (k: number) => resolveDraftmasterChampionId({ numericKey: k, dynamicKeyMap });

  const recent: RecentGame[] = [];
  for (const g of raw.games ?? []) {
    const p = g.participants?.[0];
    if (!p) continue;
    const s = p.stats ?? {};
    recent.push({
      championId: idOf(p.championId),
      role: laneToRole(p.timeline?.lane, p.timeline?.role),
      win: Boolean(s.win),
      kills: s.kills ?? 0, deaths: s.deaths ?? 0, assists: s.assists ?? 0,
      cs: (s.totalMinionsKilled ?? 0) + (s.neutralMinionsKilled ?? 0),
      durationMin: Math.max(1, (typeof g.gameDuration === 'number' && Number.isFinite(g.gameDuration) ? g.gameDuration : 0) / 60),
      gold: s.goldEarned ?? 0, damage: s.totalDamageDealtToChampions ?? 0, vision: s.visionScore ?? 0,
      createdAt: g.gameCreation ?? null,
      queueId: g.queueId ?? null,
    });
  }

  const champions: Record<string, ChampionComfort> = {};
  const touch = (id: string): ChampionComfort => (champions[id] ??= {
    championId: id, level: 0, points: 0, daysSincePlayed: null, recentGames: 0, recentWins: 0, recentWinRate: null, comfort: 'NONE', score: 0,
  });
  for (const m of raw.mastery ?? []) {
    const id = idOf(m.championId);
    if (!id) continue;
    const c = touch(id);
    c.level = typeof m.championLevel === 'number' && Number.isFinite(m.championLevel) ? Math.max(0, m.championLevel) : 0;
    c.points = typeof m.championPoints === 'number' && Number.isFinite(m.championPoints) ? Math.max(0, m.championPoints) : 0;
    c.daysSincePlayed = typeof m.lastPlayTime === 'number' && Number.isFinite(m.lastPlayTime) && m.lastPlayTime > 0
      ? Math.max(0, Math.floor((now - m.lastPlayTime) / 86_400_000))
      : null;
  }
  accumulateHistoryIntoChampions(champions, recent, now);

  const roleCount = new Map<Role, number>();
  for (const g of recent) if (g.role) roleCount.set(g.role, (roleCount.get(g.role) ?? 0) + 1);
  const preferredRoles = [...roleCount.entries()].filter(([, n]) => n >= 2).sort((a, b) => b[1] - a[1]).map(([r]) => r);

  return { champions, recent, preferredRoles, hasData: Object.keys(champions).length > 0 || recent.length > 0 };
}

export const COMFORT_BONUS: Record<ComfortLevel, number> = { MAIN: 8, COMFORT: 4, KNOWN: 0, NONE: -6 };

/**
 * Bono base (antes de multiplicar por el peso) según el puntaje de comodidad 0-100: continuo, sin escalones entre niveles.
 * Coincide con los antiguos niveles en sus puntos de anclaje (sin datos −6 · conocido 0 · cómodo +4 · main +8) y suma hasta +9 con dominio total.
 * Un campeón que no jugás hace mucho pierde parte del bono positivo (la maestría histórica ya no refleja tu forma).
 */
export function comfortBonus(c: ChampionComfort | undefined): number {
  if (!c || (c.points === 0 && c.recentGames === 0)) return COMFORT_BONUS.NONE;
  const ANCHORS: [number, number][] = [[0, -6], [20, 0], [40, 4], [65, 8], [100, 9]];
  const x = Math.max(0, Math.min(100, c.score));
  let b = ANCHORS[ANCHORS.length - 1][1];
  for (let i = 1; i < ANCHORS.length; i++) {
    const [x0, y0] = ANCHORS[i - 1]; const [x1, y1] = ANCHORS[i];
    if (x <= x1) { b = y0 + ((y1 - y0) * (x - x0)) / (x1 - x0); break; }
  }
  if (b > 0 && c.daysSincePlayed !== null && c.daysSincePlayed > 90 && c.recentGames === 0) b *= 1 - Math.min(0.4, (c.daysSincePlayed - 90) / 450);
  return Math.round(b * 10) / 10;
}

/** Vista previa del efecto del ajuste con los datos reales del jugador: cuánto suman sus mejores campeones y cuánto resta uno sin datos. */
export function masteryPreview(profile: PlayerProfile, weight: number): { best: { championId: string; bonus: number } | null; unknown: number } {
  const r1 = (n: number) => Math.round(n * 10) / 10;
  let best: { championId: string; bonus: number } | null = null;
  if (profile.hasData) for (const c of Object.values(profile.champions)) {
    const b = comfortBonus(c);
    if (!best || b > best.bonus) best = { championId: c.championId, bonus: b };
  }
  return { best: best ? { championId: best.championId, bonus: r1(best.bonus * weight) } : null, unknown: profile.hasData ? r1(COMFORT_BONUS.NONE * weight) : 0 };
}

export interface PersonalizedRecommendation extends BuilderRecommendation {
  baseScore: number;
  personal: { comfort: ComfortLevel; bonus: number; note: string };
}

function noteFor(c: ChampionComfort | undefined, comfort: ComfortLevel): string {
  if (!c || (c.points === 0 && c.recentGames === 0)) return 'Sin maestría ni partidas recientes con este campeón.';
  const parts: string[] = [];
  if (c.level > 0) parts.push(`M${c.level}`);
  if (c.points > 0) parts.push(`${c.points >= 1000 ? Math.round(c.points / 1000) + 'k' : c.points} pts`);
  if (c.recentGames > 0) parts.push(`${c.recentGames} partida${c.recentGames > 1 ? 's' : ''} recientes${c.recentWinRate !== null ? ` (${Math.round(c.recentWinRate * 100)}% victorias)` : ''}`);
  if (c.daysSincePlayed !== null && c.daysSincePlayed > 60) parts.push(`sin jugarlo hace ${c.daysSincePlayed} días`);
  void comfort;
  return parts.join(' · ');
}

export interface PersonalizeOptions {
  /**
   * Cuando el ranking entrante ya fue reordenado por otro modo (`hybrid` / `winrate` / `evidence`),
   * no reordena por `overallScore` crudo del motor determinista: ancla el orden a la posición entrante
   * y aplica el bono de comodidad/maestría como ajuste relativo sobre ese orden.
   */
  preserveModeOrder?: boolean;
  /** Separación (en puntos equivalentes de bono) entre posiciones consecutivas al preservar el orden del modo. Default 0.35. */
  modeRankStep?: number;
  /**
   * Cuando está activo, usa el residuo real de winrate del jugador (acotado en puntos de WR)
   * + un micro-desempate por maestría (±0.3 pp), evitando que la maestría cruda desplace decenas de puestos.
   */
  useResidualBonus?: boolean;
  /** Tope absoluto del ajuste personal en puntos equivalentes (default 2.0 cuando `useResidualBonus` es true). */
  maxPersonalBonus?: number;
  /** Assigned role used to compute role-specific player residual when `useResidualBonus` is enabled. */
  role?: Role | null;
  /** Expected baseline win rate (0..1) for the champion in `role` (defaults to 0.50). */
  baselineWrOf?: (championId: string, role: Role) => number | null;
}

/**
 * Bono personal expresado en puntos de winrate equivalentes:
 * combina el residuo propio contraído `(W − baseline·N) / (N + k)` — preferentemente en el rol asignado
 * con decaimiento temporal y peso por cola — con un micro-desempate por comodidad (±0.3 pp).
 * Separa confort de rendimiento: si el residuo propio es negativo (< -0.25 pp), no otorga bono positivo de maestría.
 */
export function personalPerformanceBonus(
  c: ChampionComfort | undefined,
  k = 10,
  maxBonus = 2.0,
  roleOpts?: { role?: Role | null; baselineWr?: number | null },
): number {
  if (!c || (c.points === 0 && c.recentGames === 0)) return -0.2;
  const baseline = typeof roleOpts?.baselineWr === 'number' && Number.isFinite(roleOpts.baselineWr)
    ? Math.min(0.75, Math.max(0.25, roleOpts.baselineWr))
    : 0.5;
  const roleEntry = roleOpts?.role ? c.byRole?.[roleOpts.role] : undefined;
  const useRoleStats = Boolean(roleEntry && roleEntry.weightedGames > 0);
  const effGames = useRoleStats ? roleEntry!.weightedGames : c.recentGames;
  const effWins = useRoleStats ? roleEntry!.weightedWins : c.recentWins;
  const residualPts = effGames > 0
    ? ((effWins - baseline * effGames) / (effGames + k)) * 20
    : 0;
  const rawMasteryTie = c.comfort === 'MAIN' ? 0.3 : c.comfort === 'COMFORT' ? 0.15 : c.comfort === 'KNOWN' ? 0 : -0.15;
  // Never reward raw mastery points when the player's own shrunk residual is clearly negative.
  const masteryTie = residualPts < -0.25 && rawMasteryTie > 0 ? 0 : rawMasteryTie;
  const raw = residualPts + masteryTie;
  return Math.round(Math.max(-maxBonus, Math.min(maxBonus, raw)) * 100) / 100;
}

/**
 * Aplica decaimiento exponencial temporal al historial reciente y verifica habitualidad del jugador en un rol.
 * No inventa historial: si no hay partidas recientes en el perfil devuelve `playsRole: null`.
 */
export function filterAndDecayProfile(
  profile: PlayerProfile,
  assignedRole: Role | null,
  halfLifeDays = 45,
  now = Date.now(),
): { decayedChampions: Record<string, { weightedGames: number; weightedWins: number; decayedWr: number | null }>; playsRole: boolean | null; roleShare: number | null } {
  const acc: Record<string, { g: number; w: number }> = {};
  let roleGames = 0;
  let totalWithRole = 0;
  for (const g of profile.recent) {
    const ageDays = g.createdAt ? Math.max(0, (now - g.createdAt) / 86_400_000) : 0;
    const wt = halfLifeDays > 0 ? Math.pow(0.5, ageDays / halfLifeDays) : 1;
    if (g.championId) {
      const e = (acc[g.championId] ??= { g: 0, w: 0 });
      e.g += wt;
      if (g.win) e.w += wt;
    }
    if (g.role) {
      totalWithRole += wt;
      if (assignedRole && g.role === assignedRole) roleGames += wt;
    }
  }
  const decayedChampions: Record<string, { weightedGames: number; weightedWins: number; decayedWr: number | null }> = {};
  for (const [id, v] of Object.entries(acc)) {
    decayedChampions[id] = {
      weightedGames: Math.round(v.g * 100) / 100,
      weightedWins: Math.round(v.w * 100) / 100,
      decayedWr: v.g > 0 ? Math.round((v.w / v.g) * 1000) / 1000 : null,
    };
  }
  const roleShare = assignedRole && totalWithRole > 0 ? Math.round((roleGames / totalWithRole) * 1000) / 1000 : null;
  const playsRole = roleShare !== null && totalWithRole >= 2 ? roleShare >= 0.15 : null;
  return { decayedChampions, playsRole, roleShare };
}

/** Reordena las recomendaciones según lo que el jugador realmente puede ejecutar. Conserva la puntuación base visible. */
export function personalizeRecommendations(
  recs: BuilderRecommendation[],
  profile: PlayerProfile,
  masteryWeight = 1,
  options?: PersonalizeOptions,
): PersonalizedRecommendation[] {
  const preserve = Boolean(options?.preserveModeOrder);
  const useResidual = Boolean(options?.useResidualBonus);
  const maxBonus = typeof options?.maxPersonalBonus === 'number' && Number.isFinite(options.maxPersonalBonus) && options.maxPersonalBonus > 0
    ? options.maxPersonalBonus
    : 2.0;
  const rankStep = typeof options?.modeRankStep === 'number' && Number.isFinite(options.modeRankStep) && options.modeRankStep > 0
    ? options.modeRankStep
    : 0.35;
  const n = recs.length;
  const out = recs.map((r, idx) => {
    const c = profile.champions[r.championId];
    const comfort: ComfortLevel = c?.comfort ?? 'NONE';
    const base = typeof r.overallScore === 'number' && Number.isFinite(r.overallScore) ? r.overallScore : 50;
    // Sin datos del jugador no se castiga a nadie: el ajuste solo opera si hay perfil.
    const role = options?.role ?? null;
    const baselineWr = role && options?.baselineWrOf ? options.baselineWrOf(r.championId, role) : null;
    const rawBonus = profile.hasData
      ? (useResidual ? personalPerformanceBonus(c, 10, maxBonus, { role, baselineWr }) : comfortBonus(c))
      : 0;
    const bonus = profile.hasData ? Math.round(rawBonus * masteryWeight * 10) / 10 : 0;
    const note = profile.hasData ? noteFor(c, comfort) : '';
    const updated = profile.hasData ? applyPersonalReason(r.scoreBreakdown, bonus, note) : null;
    const sortKey = preserve
      ? (n - idx) * rankStep + (useResidual ? Math.max(-maxBonus, Math.min(maxBonus, bonus)) : bonus)
      : base + bonus;
    return {
      idx,
      sortKey,
      rec: {
        ...r,
        baseScore: base,
        overallScore: base + bonus,
        ...(updated ? { scoreBreakdown: updated.scoreBreakdown, causalReasons: updated.causalReasons } : {}),
        personal: { comfort, bonus, note },
      },
    };
  });
  return out
    .sort((a, b) => (b.sortKey !== a.sortKey ? b.sortKey - a.sortKey : a.idx - b.idx))
    .map((x) => x.rec);
}

/** Preferencias que el motor ya entiende (comfortChampions suma +3 en los builders y se usa para los bans de comodidad). */
export function settingsFromProfile(profile: PlayerProfile): UserSettings {
  const comfortChampions = Object.values(profile.champions).filter((c) => c.comfort === 'MAIN' || c.comfort === 'COMFORT').map((c) => c.championId);
  return { preferredRoles: profile.preferredRoles, comfortChampions, autoBanChampions: [] };
}

/**
 * Suma al perfil las partidas que Draftmaster ya registró (historial propio): así cada partida jugada contribuye a
 * la comodidad por campeón y a los roles preferidos. Deduplica contra las partidas del cliente (mismo campeón, ±2 min).
 */
export function augmentProfileWithHistory(profile: PlayerProfile, extra: RecentGame[]): PlayerProfile {
  if (extra.length === 0) return profile;
  const merged: RecentGame[] = [...profile.recent];
  for (const g of extra) {
    const dup = merged.some((m) => m.championId === g.championId && m.createdAt !== null && g.createdAt !== null && Math.abs(m.createdAt - g.createdAt) < 2 * 60_000);
    if (!dup) merged.push(g);
  }
  merged.sort((a, b) => (b.createdAt ?? 0) - (a.createdAt ?? 0));
  const recent = merged.slice(0, 40);
  const champions: Record<string, ChampionComfort> = {};
  for (const [id, c] of Object.entries(profile.champions)) champions[id] = { ...c, recentGames: 0, recentWins: 0, recentWinRate: null, byRole: undefined };
  accumulateHistoryIntoChampions(champions, recent, Date.now());
  const roleCount = new Map<Role, number>();
  for (const g of recent) if (g.role) roleCount.set(g.role, (roleCount.get(g.role) ?? 0) + 1);
  const preferredRoles = [...roleCount.entries()].filter(([, n]) => n >= 2).sort((a, b) => b[1] - a[1]).map(([r]) => r);
  return { champions, recent, preferredRoles, hasData: true };
}
