/** Acceso a evidencia de ladder alto elo (src/data/ladderMeta.json) gobernado por EmpiricalDataPolicy. */
import bundled from '../data/ladderMeta.json';
import {
  EMPTY_LADDER_SLICE,
  getActiveEvidenceSnapshot,
  loadRawBundledOrOverrideLadderData,
  registerEmpiricalPolicyCacheReset,
  resolveEmpiricalDataPolicy,
  type LadderEvidenceSlice,
} from '../engines/evidence/empiricalPolicy';

/**
 * DM_LADDER_META_FILE=<ruta> carga otra ladderMeta.json (solo Node; sirve para el backtest sin fuga).
 * En el navegador siempre se usa la incluida.
 */
const rawSlice: LadderEvidenceSlice = loadRawBundledOrOverrideLadderData(
  bundled as unknown as LadderEvidenceSlice
);

interface LadderData {
  meta: { games?: number; patches?: Record<string, number>; [k: string]: unknown };
  champions: Record<string, { n: number; w: number; roles: Record<string, number>; roleWins: Record<string, number>; edge10?: Record<string, number> }>;
  lane: Record<string, [number, number]>;
  pairs?: Record<string, [number, number]>;
  presence?: Record<string, [number, number]>;
}
const EMPTY: LadderData = EMPTY_LADDER_SLICE as unknown as LadderData;

/** Fuente gobernada por EmpiricalDataPolicy para TODA evidencia de resultados, winrates, matchups, duos y prioridad. */
function activeResultData(): LadderData {
  const policy = resolveEmpiricalDataPolicy(rawSlice);
  return (policy.usable ? policy.slice : EMPTY) as unknown as LadderData;
}

/**
 * Fuente de distribución pura de roles (sin winrates ni resultados).
 * Si hay un snapshot de prueba activo, respeta su partición/rechazo;
 * fuera de snapshots, usa el rawSlice cargado para mantener estabilidad estructural idéntica entre modo normal y DM_DISABLE_LADDER=1.
 */
function activePopularityData(): LadderData {
  if (getActiveEvidenceSnapshot()) {
    const policy = resolveEmpiricalDataPolicy(rawSlice);
    return (policy.usable ? policy.slice : EMPTY) as unknown as LadderData;
  }
  return rawSlice as unknown as LadderData;
}

export const LADDER_MIN_GAMES = 15;

export const ladderAvailable = () => (activeResultData().meta?.games ?? 0) > 0;
export function ladderRole(id: string, role: string) {
  const data = activeResultData();
  const c = data.champions?.[id]; const n = c?.roles?.[role] ?? 0;
  if (!c || n < LADDER_MIN_GAMES) return null;
  const total = c.n || 1;
  return { games: n, share: n / total, winRate: (c.roleWins[role] ?? 0) / n, edge10: c.edge10?.[role] ?? null };
}
export function ladderMatchup(role: string, a: string, b: string) {
  const data = activeResultData();
  const e = data.lane?.[`${role}|${a}|${b}`]; if (!e || e[0] < 8) return null;
  return { games: e[0], winRate: e[1] / e[0] };
}

/** Cuota de un rol en las partidas de ladder del campeón; null si la muestra total es chica o sin política válida. */
export const LADDER_MIN_TOTAL = 60;
export function ladderRoleShare(id: string, role: string): { share: number; total: number } | null {
  const data = activeResultData();
  const c = data.champions?.[id];
  if (!c || c.n < LADDER_MIN_TOTAL) return null;
  return { share: (c.roles?.[role] ?? 0) / c.n, total: c.n };
}

/**
 * Ajuste empírico (en puntos de laneValue) por el historial de la línea en ladder Diamante 4+.
 * Tasa de victoria encogida hacia 50% (K=40), recién con ≥15 partidas ponderadas, tope ±4 puntos:
 * la victoria de partida incluye el resto del equipo, así que pesa poco. Antisimétrico: (a,b) = −(b,a).
 */
export function ladderMatchupAdjustment(role: string, a: string, b: string): { delta: number; games: number; winRate: number } | null {
  const data = activeResultData();
  const e = data.lane?.[`${role}|${a}|${b}`];
  if (!e || e[0] < 15) return null;
  const shrunk = (e[1] + 20) / (e[0] + 40);
  const delta = Math.max(-4, Math.min(4, (shrunk - 0.5) * 100 * 0.5));
  return Math.abs(delta) < 0.25 ? null : { delta, games: e[0], winRate: e[1] / e[0] };
}

const K_PAIR = 40;
export interface LadderEdge { n: number; winRate: number; edge: number }
function pairEdge(key: string, min = 20): LadderEdge | null {
  const data = activeResultData();
  const e = data.pairs?.[key];
  if (!e || e[0] < min) return null;
  const wr = (e[1] + 0.5 * K_PAIR) / (e[0] + K_PAIR);
  return { n: e[0], winRate: wr, edge: wr - 0.5 };
}
/** Victorias del dúo ADC+Support en ladder (contraídas hacia 50%). Null sin muestra. */
export const ladderBotDuo = (adc: string, sup: string) => pairEdge(`ADC+SUPPORT|${adc}|${sup}`);
export const ladderJungleMid = (jng: string, mid: string) => pairEdge(`JUNGLE+MID|${jng}|${mid}`);
export const ladderTopJungle = (top: string, jng: string) => pairEdge(`TOP+JUNGLE|${top}|${jng}`);
export const ladderJungleSupport = (jng: string, sup: string) => pairEdge(`JUNGLE+SUPPORT|${jng}|${sup}`);

let maxPresenceCache: { src: unknown; max: number } | null = null;
/** Prioridad 0-100 por presencia en ladder (pick+ban) respecto del campeón más disputado. NO es winrate. */
export function ladderPriority(id: string): number | null {
  const data = activeResultData();
  const pr = data.presence;
  const e = pr?.[id];
  if (!pr || !e || e[0] + e[1] < 40) return null;
  if (!maxPresenceCache || maxPresenceCache.src !== pr) {
    let m = 0;
    for (const k of Object.keys(pr)) m = Math.max(m, pr[k][0] + pr[k][1]);
    maxPresenceCache = { src: pr, max: m };
  }
  if (maxPresenceCache.max <= 0) return null;
  return Math.round((1000 * (e[0] + e[1])) / maxPresenceCache.max) / 10;
}
/** Parches presentes en los datos activos (vacío si la política rechazó o desactivó la evidencia). */
export const ladderPatches = (): Record<string, number> => (activeResultData().meta?.patches ?? {}) as Record<string, number>;

/**
 * Fuerza de un campeón en un rol: winrate de ladder Diamante 4+ contraído hacia 50% (K=40) menos 0.5.
 * Null con menos de 30 partidas en ese rol o sin evidencia válida.
 */
export function ladderChampionEdge(id: string, role: string): number | null {
  const data = activeResultData();
  const c = data.champions?.[id];
  const n = c?.roles?.[role] ?? 0;
  if (!c || n < 30) return null;
  return ((c.roleWins[role] ?? 0) + 20) / (n + 40) - 0.5;
}

/** Los n campeones más jugados de un rol en ladder (popularidad pura por rol). Vacío sin evidencia. */
const fieldCache = new Map<string, { src: unknown; list: string[] }>();
export function ladderRoleField(role: string, n = 15): string[] {
  const pop = activePopularityData();
  const key = `${role}|${n}`;
  const hit = fieldCache.get(key);
  if (hit && hit.src === pop) return hit.list;
  const list = Object.entries(pop.champions ?? {})
    .map(([id, c]) => [id, c.roles?.[role] ?? 0] as const).filter(([, g]) => g >= 60)
    .sort((a, b) => b[1] - a[1]).slice(0, n).map(([id]) => id);
  fieldCache.set(key, { src: pop, list });
  return list;
}

/** ¿Se juega de verdad en ese rol en ladder (≥15 partidas y ≥5% de sus partidas)? Usa popularidad, no resultados. */
export function ladderRoleViable(id: string, role: string): boolean {
  const c = activePopularityData().champions?.[id]; if (!c) return false;
  const n = c.roles?.[role] ?? 0; return n >= LADDER_MIN_GAMES && n / (c.n || 1) >= 0.05;
}

/** Peso 0-1 de "juega de verdad ese rol": 0 con ≤5% de sus partidas (o <15), 1 con ≥25%. Popularidad, no resultados. */
export function ladderRoleWeight(id: string, role: string): number {
  const c = activePopularityData().champions?.[id]; if (!c) return 0;
  const n = c.roles?.[role] ?? 0; if (n < LADDER_MIN_GAMES) return 0;
  return Math.max(0, Math.min(1, (n / (c.n || 1) - 0.05) / 0.2));
}

/** Distribución pura de roles en Diamante 4+ (sin winrates), activa incluso con DM_DISABLE_LADDER=1. */
export function ladderRolePopularity(
  id: string,
  role: string
): { games: number; total: number; share: number } | null {
  const c = activePopularityData().champions?.[id];
  if (!c || !(c.n > 0)) return null;
  const games = c.roles?.[role] ?? 0;
  return { games, total: c.n, share: games / c.n };
}

export function ladderChampionTotalGames(id: string): number {
  return activePopularityData().champions?.[id]?.n ?? 0;
}

export interface LadderSummary { games: number; patches: Record<string, number>; mainPatch: string | null; dateRange: [string, string] | null; refDate: string | null; regions: string; tier: string; ageDays: number | null; stale: boolean; masterVerified: boolean; masterMinPlayers: number | null; generatedAt: string | null; added: number | null; previousGames: number | null; newestPatch: string | null; oldestPatch: string | null }
/** Resumen para mostrar en la UI qué evidencia se está usando y qué tan fresca es. Null sin datos válidos. */
export function ladderSummary(now: number = Date.now()): LadderSummary | null {
  const data = activeResultData();
  const m = (data.meta ?? {}) as any;
  if (!(m.games > 0)) return null;
  const patches: Record<string, number> = m.patches ?? {};
  const sortedPatches = Object.keys(patches).sort((a, b) => { const k = (p: string) => { const [x, y] = p.split('.').map(Number); return x * 1000 + y; }; return k(a) - k(b); });
  const mainPatch = Object.entries(patches).sort((a, b) => b[1] - a[1])[0]?.[0] ?? null;
  const end = Array.isArray(m.dateRange) ? Date.parse(`${m.dateRange[1]}T23:59:59Z`) : NaN;
  const ageDays = Number.isFinite(end) ? Math.max(0, Math.floor((now - end) / 86400000)) : null;
  return { games: m.games, patches, mainPatch, dateRange: Array.isArray(m.dateRange) ? [m.dateRange[0], m.dateRange[1]] : null, refDate: m.refDate ?? null, regions: String(m.region ?? ''), tier: String(m.tier ?? 'Diamante 4+'), ageDays, stale: ageDays != null && ageDays > 21, masterVerified: Boolean(m.masterPlus?.verified), masterMinPlayers: typeof m.masterPlus?.minPlayers === 'number' ? m.masterPlus.minPlayers : null, generatedAt: typeof m.generatedAt === 'string' ? m.generatedAt : null, added: typeof m.update?.added === 'number' ? m.update.added : null, previousGames: typeof m.update?.previousGames === 'number' ? m.update.previousGames : null, newestPatch: sortedPatches[sortedPatches.length - 1] ?? null, oldestPatch: sortedPatches[0] ?? null };
}

/** Versión de Data Dragon ("16.23.1") → parche de temporada ("26.23"). Devuelve null si no es reconocible. */
export function ddragonToSeasonPatch(version: string | null | undefined): string | null {
  const m = /^(\d{1,2})\.(\d{1,2})(?:\.|$)/.exec(String(version ?? '').trim());
  return m ? `${Number(m[1]) + 10}.${Number(m[2])}` : null;
}

/** true si el parche de los datos de ladder es anterior al parche vigente del juego (ambos "26.23"). */
export function ladderPatchBehind(ladderPatch: string | null, currentPatch: string | null): boolean {
  const parse = (p: string | null) => { const m = /^(\d+)\.(\d+)$/.exec(p ?? ''); return m ? [Number(m[1]), Number(m[2])] : null; };
  const a = parse(ladderPatch), b = parse(currentPatch);
  if (!a || !b) return false;
  return a[0] < b[0] || (a[0] === b[0] && a[1] < b[1]);
}

/** Total de partidas de ladder por rol (sobre distribución pura de popularidad), para convertir partidas de un campeón en % del rol. */
let roleTotalsCache: { src: unknown; totals: Record<string, number> } | null = null;
function roleTotals(): Record<string, number> {
  const pop = activePopularityData();
  if (roleTotalsCache && roleTotalsCache.src === pop) return roleTotalsCache.totals;
  const totals: Record<string, number> = {};
  for (const c of Object.values(pop.champions ?? {})) for (const [r, n] of Object.entries(c.roles ?? {})) totals[r] = (totals[r] ?? 0) + n;
  roleTotalsCache = { src: pop, totals };
  return totals;
}

/** Partidas y victorias de un campeón en ladder Diamante 4+ (en un rol, o en total si no se indica). null = sin muestra mínima o sin evidencia válida. */
/** Conteos crudos del campeón en el rol, SIN piso mínimo (lo usa la arquitectura v2 para distinguir "sin registro" de "evidencia insuficiente"). */
export function ladderRoleCounts(id: string, role: string): { games: number; wins: number } | null {
  const c = activeResultData().champions?.[id];
  if (!c) return null;
  const games = c.roles?.[role];
  if (typeof games !== 'number') return null;
  return { games, wins: c.roleWins?.[role] ?? 0 };
}
/** Todas las filas campeón×rol con conteos crudos (sin piso mínimo). Orden determinista (id, rol). Lo usa la estimación empírica Bayes por rol. */
export function ladderAllRoleCounts(): { championId: string; role: string; games: number; wins: number; championGames: number }[] {
  const champs = activeResultData().champions ?? {};
  const out: { championId: string; role: string; games: number; wins: number; championGames: number }[] = [];
  for (const id of Object.keys(champs).sort()) {
    const c = champs[id];
    for (const role of Object.keys(c.roles ?? {}).sort()) {
      const games = c.roles?.[role];
      if (typeof games === 'number' && Number.isFinite(games)) out.push({ championId: id, role, games, wins: c.roleWins?.[role] ?? 0, championGames: c.n });
    }
  }
  return out;
}
export function ladderChampionStats(id: string, role?: string): { games: number; wins: number; winRate: number } | null {
  const data = activeResultData();
  const c = data.champions?.[id];
  if (!c) return null;
  const games = role ? (c.roles?.[role] ?? 0) : c.n;
  const wins = role ? (c.roleWins?.[role] ?? 0) : c.w;
  if (games < LADDER_MIN_GAMES) return null;
  return { games, wins, winRate: wins / games };
}

/** % de las partidas de ese rol en ladder en que se juega el campeón (0-100). null si no hay datos de popularidad. */
export function ladderRolePickRate(id: string, role: string): number | null {
  const pop = activePopularityData();
  const total = roleTotals()[role];
  if (!total) return null;
  return ((pop.champions?.[id]?.roles?.[role] ?? 0) / total) * 100;
}

export type RoleTier = 'CORE' | 'FRINGE' | 'RARE';
const CORE_COVERAGE = 0.85, FRINGE_COVERAGE = 0.97;
let roleTierCache: { src: unknown; tiers: Record<string, Map<string, RoleTier>> } | null = null;
/**
 * Presencia real de un campeón en un rol en ladder Diamante 4+, por cobertura de partidas del rol: los que juntan el primer 85% son
 * "núcleo", hasta el 97% "marginales" y el resto "raros". null = sin datos o el campeón no figura en ese rol.
 */
export function ladderRoleTier(id: string, role: string): RoleTier | null {
  const pop = activePopularityData();
  const totals = roleTotals();
  if (!totals[role]) return null;
  if (!roleTierCache || roleTierCache.src !== pop) roleTierCache = { src: pop, tiers: {} };
  let m = roleTierCache.tiers[role];
  if (!m) {
    m = new Map();
    const total = totals[role];
    const sorted = Object.entries(pop.champions ?? {}).map(([cid, c]) => [cid, c.roles?.[role] ?? 0] as const).filter(([, n]) => n > 0).sort((a, b) => b[1] - a[1]);
    let cum = 0;
    for (const [cid, n] of sorted) { m.set(cid, cum / total < CORE_COVERAGE ? 'CORE' : cum / total < FRINGE_COVERAGE ? 'FRINGE' : 'RARE'); cum += n; }
    roleTierCache.tiers[role] = m;
  }
  return m.get(id) ?? null;
}

export type OwnRoleHabituality = 'HABITUAL_OWN_ROLE' | 'SECONDARY_OWN_ROLE' | 'OCCASIONAL_OWN_ROLE' | 'NO_DATA';

/**
 * Habitualidad de un rol DENTRO de las partidas propias del campeón (Tanda 4B).
 * Evita confundir volumen global de pick del rol (`ladderRoleTier` 85%/97%) con si un campeón
 * se juega habitualmente en esa posición (ej. Morgana 70.8% SUPPORT o Brand 28.3% SUPPORT).
 * Puro y aditivo: no modifica `ladderRoleTier`.
 */
export function ladderOwnRoleHabituality(
  id: string,
  role: string,
): { habituality: OwnRoleHabituality; games: number; ownShare: number; globalTier: RoleTier | null } {
  const pop = ladderRolePopularity(id, role);
  const globalTier = ladderRoleTier(id, role);
  if (!pop || pop.games <= 0) {
    return { habituality: 'NO_DATA', games: 0, ownShare: 0, globalTier };
  }
  if (pop.games >= 60 && pop.share >= 0.1) {
    return { habituality: 'HABITUAL_OWN_ROLE', games: pop.games, ownShare: pop.share, globalTier };
  }
  if (pop.games >= 30 || pop.share >= 0.05) {
    return { habituality: 'SECONDARY_OWN_ROLE', games: pop.games, ownShare: pop.share, globalTier };
  }
  return { habituality: 'OCCASIONAL_OWN_ROLE', games: pop.games, ownShare: pop.share, globalTier };
}

let topBotPartnerCache: { src: unknown; adc: Map<string, string>; sup: Map<string, string> } | null = null;

/**
 * Compañero de línea de bot más frecuente en ladder Diamante 4+ (sobre los pares ADC+SUPPORT).
 * Null si no hay evidencia válida bajo EmpiricalDataPolicy.
 */
export function ladderTopBotPartner(id: string, role: 'ADC' | 'SUPPORT'): string | null {
  const data = activeResultData();
  const pairs = data.pairs;
  if (!pairs) return null;
  if (!topBotPartnerCache || topBotPartnerCache.src !== pairs) {
    const adcBest = new Map<string, { partner: string; n: number }>();
    const supBest = new Map<string, { partner: string; n: number }>();
    const prefix = 'ADC+SUPPORT|';
    for (const [key, v] of Object.entries(pairs)) {
      if (!key.startsWith(prefix) || v[0] < 8) continue;
      const firstPipe = prefix.length;
      const sep = key.indexOf('|', firstPipe);
      if (sep < 0) continue;
      const adc = key.slice(firstPipe, sep);
      const sup = key.slice(sep + 1);
      const curA = adcBest.get(adc);
      if (!curA || v[0] > curA.n) adcBest.set(adc, { partner: sup, n: v[0] });
      const curS = supBest.get(sup);
      if (!curS || v[0] > curS.n) supBest.set(sup, { partner: adc, n: v[0] });
    }
    const adc = new Map<string, string>();
    const sup = new Map<string, string>();
    for (const [k, val] of adcBest) adc.set(k, val.partner);
    for (const [k, val] of supBest) sup.set(k, val.partner);
    topBotPartnerCache = { src: pairs, adc, sup };
  }
  return (role === 'ADC' ? topBotPartnerCache.adc : topBotPartnerCache.sup).get(id) ?? null;
}

registerEmpiricalPolicyCacheReset(() => {
  fieldCache.clear();
  roleTotalsCache = null;
  roleTierCache = null;
  maxPresenceCache = null;
  topBotPartnerCache = null;
});
