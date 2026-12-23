/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * Evidencia competitiva real (Oracle's Elixir, partidas profesionales 2024-2026) agregada offline en
 * src/data/proMeta.json (scripts/build_pro_meta.ts). Todo es local; la app no lee los CSV.
 *
 * Reglas de uso (para no vender datos como más de lo que son):
 *  - Es juego PROFESIONAL (todas las ligas), no solo queue ni tu rival concreto.
 *  - Todo valor lleva su tamaño de muestra n y se contrae hacia el valor neutro con pseudo-muestras (k).
 *  - Por debajo de un mínimo de muestra, la función devuelve null: el motor debe volver al criterio estructural.
 */
import raw from '../data/proMeta.json';
import type { Role } from '../types';

interface RawChamp {
  n: number; w: number; ww: number; bans: number; roles: Record<string, number>;
  slot: number | null; firstRot: number | null; ban13: number; ban45: number; nw: number; nwBans: number; blue: number | null;
}
interface RawMeta {
  meta: { games: number; weightedGames: number; recency: { halfLifeDays: number; refDate: string }; blueWinRate: number; years: string[]; dateRange: (string | null)[]; leagues: Record<string, number>; patches?: number };
  champions: Record<string, RawChamp>;
  botDuo: Record<string, [number, number]>;
  jngMid: Record<string, [number, number]>;
  topJng: Record<string, [number, number]>;
  jngSup: Record<string, [number, number]>;
  lane: Record<string, [number, number]>;
  supGivenAdc: Record<string, Record<string, number>>;
}
const DATA = raw as unknown as RawMeta;

/**
 * Recencia: todas las estadísticas están ponderadas por antigüedad (decaimiento exponencial, vida media de
 * `recency.halfLifeDays`), así que las partidas de 2024 casi no pesan y las de las últimas semanas dominan.
 * Por eso los umbrales de muestra y la contracción se expresan sobre partidas EFECTIVAS (ponderadas), no brutas.
 */
export const PRO_MIN_CHAMP_GAMES = 8;
export const PRO_MIN_MATCHUP_GAMES = 3;
export const PRO_MIN_PAIR_GAMES = 3;
const K_WR = 30; // pseudo-partidas efectivas para contraer el winrate hacia 50%

const key = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, '');
const champIndex = new Map<string, string>(Object.keys(DATA.champions).map(id => [key(id), id]));
const resolve = (id: string) => champIndex.get(key(id)) || null;

export interface ProSource {
  games: number;
  window: string;
  label: string;
}
export function isProMetaDisabled(): boolean {
  return typeof process !== 'undefined' && process.env?.DM_DISABLE_PRO_META === '1';
}

export interface ProMetaProvenance {
  source: string;
  games: number;
  weightedGames: number;
  dateRange: (string | null)[];
  refDate: string;
  halfLifeDays: number;
  years: string[];
  patches: number | null;
  disabled: boolean;
}

export function getProMetaProvenance(): ProMetaProvenance {
  return {
    source: "Oracle's Elixir (competitivo profesional, no SoloQ)",
    games: DATA.meta.games,
    weightedGames: DATA.meta.weightedGames,
    dateRange: [...DATA.meta.dateRange],
    refDate: DATA.meta.recency.refDate,
    halfLifeDays: DATA.meta.recency.halfLifeDays,
    years: [...DATA.meta.years],
    patches: DATA.meta.patches ?? null,
    disabled: isProMetaDisabled(),
  };
}

export const PRO_SOURCE: ProSource = {
  games: DATA.meta.games,
  window: `${DATA.meta.dateRange[0] ?? '?'} → ${DATA.meta.dateRange[1] ?? '?'}`,
  label: `Oracle's Elixir, competitivo profesional ${DATA.meta.years[0]}–${DATA.meta.years[DATA.meta.years.length - 1]} (${DATA.meta.games.toLocaleString('en-US')} partidas, todas las ligas; ponderadas por recencia, vida media ${DATA.meta.recency.halfLifeDays} días)`,
};

export interface ProChampion {
  n: number;
  /** Presencia = (picks + bans) / partidas. */
  presence: number;
  pickRate: number;
  banRate: number;
  /** Presencia con peso de recencia (2026 pesa más que 2024). */
  recentPresence: number;
  /** Partidas efectivas (ponderadas por recencia): la muestra que realmente respalda las tasas ponderadas. */
  effectiveGames: number;
  winRate: number; // contraído
  roleShare: Partial<Record<Role, number>>;
  /** Pick promedio dentro del draft (1-5) cuando es elegido; null si sin dato. */
  avgPickSlot: number | null;
  /** Proporción de sus picks que ocurre en la primera rotación (picks 1-3). */
  firstRotationShare: number | null;
  /** Proporción de sus bans en la primera fase (bans 1-3). */
  earlyBanShare: number | null;
  reliable: boolean;
}

const champCache = new Map<string, ProChampion | null>();
export function proChampion(id: string): ProChampion | null {
  if (isProMetaDisabled()) return null;
  const k = key(id);
  if (champCache.has(k)) return champCache.get(k)!;
  const rid = resolve(id);
  const c = rid ? DATA.champions[rid] : null;
  let out: ProChampion | null = null;
  if (c) {
    const roleTotal = Object.values(c.roles).reduce((a, b) => a + b, 0) || 1; // roles ponderados por recencia
    const roleShare: Partial<Record<Role, number>> = {};
    for (const [r, v] of Object.entries(c.roles)) roleShare[r as Role] = v / roleTotal;
    out = {
      n: c.n,
      // Tasas ponderadas por recencia (las partidas de las últimas semanas dominan; 2024 casi no pesa).
      presence: (c.nw + c.nwBans) / DATA.meta.weightedGames,
      pickRate: c.nw / DATA.meta.weightedGames,
      banRate: c.nwBans / DATA.meta.weightedGames,
      recentPresence: (c.nw + c.nwBans) / DATA.meta.weightedGames,
      effectiveGames: c.nw,
      winRate: (c.ww + 0.5 * K_WR) / (c.nw + K_WR),
      roleShare,
      avgPickSlot: c.slot,
      firstRotationShare: c.firstRot,
      earlyBanShare: c.ban13 + c.ban45 > 0 ? c.ban13 / (c.ban13 + c.ban45) : null,
      reliable: c.nw + c.nwBans >= PRO_MIN_CHAMP_GAMES,
    };
  }
  champCache.set(k, out);
  return out;
}

/** Rol más frecuente y su cuota, solo con muestra suficiente. */
export function proRoleShare(id: string, role: Role): { share: number; n: number } | null {
  const c = proChampion(id);
  if (!c || c.effectiveGames < PRO_MIN_CHAMP_GAMES) return null;
  return { share: c.roleShare[role] ?? 0, n: c.n };
}

/** Roles con cuota relevante (≥ minShare) en competitivo, ordenados por cuota. Null sin muestra. */
export function proRoles(id: string, minShare = 0.08): { role: Role; share: number }[] | null {
  const c = proChampion(id);
  if (!c || c.effectiveGames < PRO_MIN_CHAMP_GAMES) return null;
  return (Object.entries(c.roleShare) as [Role, number][])
    .filter(([, s]) => s >= minShare)
    .sort((a, b) => b[1] - a[1])
    .map(([role, share]) => ({ role, share }));
}

export interface ProEvidence {
  n: number;
  winRate: number; // contraído
  rawWinRate: number;
  /** Diferencia respecto de 50% (contraída): + favorece a "a". */
  edge: number;
  reliable: boolean;
}
function fromCounts(c: [number, number] | undefined, min: number, k: number): ProEvidence | null {
  if (!c) return null;
  const [n, w] = c;
  if (n < min) return null;
  const wr = (w + 0.5 * k) / (n + k);
  return { n, winRate: wr, rawWinRate: w / n, edge: wr - 0.5, reliable: n >= min * 3 };
}

/** Matchup directo en su línea: victorias de `a` contra `b` jugando `role`. */
export function proLaneMatchup(role: Role, a: string, b: string): ProEvidence | null {
  if (isProMetaDisabled()) return null;
  const ra = resolve(a), rb = resolve(b);
  if (!ra || !rb) return null;
  return fromCounts(DATA.lane[`${role}|${ra}|${rb}`], PRO_MIN_MATCHUP_GAMES, K_WR);
}
/** Dúo de bot lane ADC+Support (victorias del dúo). */
export function proBotDuo(adc: string, sup: string): ProEvidence | null {
  if (isProMetaDisabled()) return null;
  const ra = resolve(adc), rs = resolve(sup);
  if (!ra || !rs) return null;
  return fromCounts(DATA.botDuo[`${ra}|${rs}`], PRO_MIN_PAIR_GAMES, K_WR);
}
export function proJungleMid(jng: string, mid: string): ProEvidence | null {
  if (isProMetaDisabled()) return null;
  const a = resolve(jng), b = resolve(mid);
  return a && b ? fromCounts(DATA.jngMid[`${a}|${b}`], PRO_MIN_PAIR_GAMES, K_WR) : null;
}

export function proTopJungle(top: string, jng: string): ProEvidence | null {
  if (isProMetaDisabled()) return null;
  const a = resolve(top), b = resolve(jng);
  return a && b ? fromCounts(DATA.topJng[`${a}|${b}`], PRO_MIN_PAIR_GAMES, K_WR) : null;
}
export function proJungleSupport(jng: string, sup: string): ProEvidence | null {
  if (isProMetaDisabled()) return null;
  const a = resolve(jng), b = resolve(sup);
  return a && b ? fromCounts(DATA.jngSup[`${a}|${b}`], PRO_MIN_PAIR_GAMES, K_WR) : null;
}

/** Cuota media de primera rotación entre campeones con muestra: referencia para saber si uno es "seguro a ciegas" en pro. */
let meanFirstRot: number | null = null;
export function proFirstRotationBaseline(): number {
  if (isProMetaDisabled()) return 0.5;
  if (meanFirstRot !== null) return meanFirstRot;
  const xs = Object.keys(DATA.champions).map(id => proChampion(id)).filter(c => c && c.reliable && c.effectiveGames >= 15 && c.firstRotationShare !== null).map(c => c!.firstRotationShare as number);
  meanFirstRot = xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : 0.5;
  return meanFirstRot;
}

/** Distribución (con suavizado) del Support que acompaña a un ADC en competitivo. Null si el ADC tiene poca muestra. */
export function proSupportGivenAdc(adc: string): { id: string; p: number }[] | null {
  if (isProMetaDisabled()) return null;
  const ra = resolve(adc);
  const c = ra ? DATA.champions[ra] : null;
  if (!ra || !c || c.nw < PRO_MIN_CHAMP_GAMES * 2) return null;
  const d = DATA.supGivenAdc[ra];
  if (!d) return null;
  const tot = Object.values(d).reduce((a, b) => a + b, 0) || 1;
  return Object.entries(d).map(([id, p]) => ({ id, p: p / tot }));
}

/**
 * Prioridad competitiva 0-100 para ordenar bans/picks de prioridad: presencia reciente respecto de la mayor.
 * Es presencia (pick o ban), NO winrate: describe qué se disputa, no qué gana.
 */
let maxRecent = 0;
export function proPriority(id: string): number | null {
  const c = proChampion(id);
  if (!c || !c.reliable) return null;
  if (!maxRecent) for (const k of Object.keys(DATA.champions)) maxRecent = Math.max(maxRecent, (DATA.champions[k].nw + DATA.champions[k].nwBans) / DATA.meta.weightedGames);
  return Math.round((100 * c.recentPresence) / maxRecent * 10) / 10;
}

export const proBlueWinRate = DATA.meta.blueWinRate;

export function getProBlueWinRate(): number {
  return isProMetaDisabled() ? 0.5 : DATA.meta.blueWinRate;
}

/** Los `n` campeones de mayor presencia competitiva reciente (con muestra suficiente). */
export function proTopPriority(n: number): string[] {
  if (isProMetaDisabled()) return [];
  return Object.keys(DATA.champions)
    .filter(id => proChampion(id)?.reliable)
    .sort((a, b) => (proPriority(b) ?? 0) - (proPriority(a) ?? 0) || a.localeCompare(b))
    .slice(0, n);
}

/** Fase de línea empírica de un campeón en un rol (profesional, ponderada por recencia). Null sin muestra suficiente. */
export interface ProLanePhase {
  /** Muestra efectiva (partidas ponderadas) con diferenciales disponibles. */
  n: number;
  /** Diferencial de oro/xp/cs @10 y oro @15 contra el rival directo, contraído hacia 0. */
  gd10: number; xpd10: number; csd10: number; gd15: number;
  /** Winrate en partidas largas menos cortas (contraído); + = escala mejor. Null si falta muestra. */
  longEdge: number | null;
}
export const PRO_MIN_PHASE_GAMES = 12;
const K_PHASE = 25; // pseudo-partidas efectivas hacia diferencial 0
export function proLanePhase(id: string, role: Role): ProLanePhase | null {
  if (isProMetaDisabled()) return null;
  const cid = resolve(id);
  const row = cid ? (DATA as unknown as { lanePhase?: Record<string, number[]> }).lanePhase?.[`${cid}|${role}`] : undefined;
  if (!row || row[0] < PRO_MIN_PHASE_GAMES) return null;
  const [n, gd10, csd10, xpd10, gd15, nS, wS, nL, wL] = row;
  const sh = n / (n + K_PHASE);
  const KL = 20;
  const longEdge = nS >= 12 && nL >= 12 ? (wL + 0.5 * KL) / (nL + KL) - (wS + 0.5 * KL) / (nS + KL) : null;
  return { n, gd10: gd10 * sh, xpd10: xpd10 * sh, csd10: csd10 * sh, gd15: gd15 * sh, longEdge };
}
