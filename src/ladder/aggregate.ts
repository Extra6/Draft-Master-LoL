/**
 * Agregación de partidas de ladder (Match-V5, SoloQ de alto elo) a estadísticas por campeón+rol.
 * Puro y sin red: lo usan el recolector offline (scripts/build_ladder_meta.ts) y los tests.
 *
 * Lo que sale es EVIDENCIA, igual que proMeta: cada valor lleva muestra efectiva (ponderada por recencia).
 * El ladder complementa a Oracle's Elixir: cubre campeones/roles sin partidas pro y refleja el juego de alto elo.
 */
import type { Role } from '../types';
import { addBuilds, type BuildAcc, type BuildParticipant } from './builds';
import { addRelations, type RelAcc } from './relations';
import { champFactor, itemFactor, type PatchChanges } from './patchChanges';

const POS: Record<string, Role> = { TOP: 'TOP', JUNGLE: 'JUNGLE', MIDDLE: 'MID', BOTTOM: 'ADC', UTILITY: 'SUPPORT' };
/**
 * Vida media del peso, medida en PARCHES (no en días): una partida de hace N parches pesa 0.5^(N/3) en el esqueleto (y 0.5^(N/1.5) en la viabilidad, ver abajo).
 * Larga a propósito: la muestra efectiva debe ser casi la real (cuanto mayor el sample, mejor).
 */
export const LADDER_HALF_LIFE_PATCHES = 3;
/**
 * Dos horizontes (sistema híbrido): el "esqueleto" (builds, runas, relaciones, sinergias) usa los 6 parches con vida media 3
 * (el parche -5 aún pesa ≈ 31 %: lo histórico aporta volumen y estructura); la "viabilidad" (win rate por campeón/rol,
 * cruces de línea, duos, presencia) cae más rápido, vida media 1.5 parches, para que lo reciente mande cuando hay volumen.
 */
export const LADDER_META_HALF_LIFE_PATCHES = 1.5;
/** Ventana: parches hacia atrás que entran (0 = el actual). Más viejos quedan fuera. */
export const LADDER_MAX_PATCHES = 6;
/** Sin ranking de parches (llamadas sueltas), se estima 1 parche ≈ 14 días. */
export const DAYS_PER_PATCH = 14;
/** Ordena los parches presentes (nombre de temporada): 0 = el más reciente. */
export function patchRanking(versions: Iterable<string | undefined>): Map<string, number> {
  const set = new Set<string>(); for (const v of versions) { const p = displayPatch(v); if (p) set.add(p); }
  const key = (p: string) => { const [a, b] = p.split('.').map(Number); return a * 1000 + b; };
  return new Map([...set].sort((a, b) => key(b) - key(a)).map((p, i) => [p, i]));
}
/** Antigüedad máxima (1 año) como tope duro; la ventana efectiva la fija LADDER_MAX_PATCHES (6 parches). */
export const LADDER_MAX_AGE_DAYS = 365;

export interface LadderParticipant extends BuildParticipant {
  championName?: string; championId?: number; teamPosition?: string; teamId?: number; win?: boolean;
  challenges?: Record<string, number | undefined>;
  puuid?: string;
}
export interface LadderTeam { teamId?: number; bans?: { championId?: number; pickTurn?: number }[] }
export interface LadderMatch {
  metadata?: { matchId?: string; participants?: string[] };
  info?: { gameVersion?: string; teams?: LadderTeam[]; queueId?: number; gameDuration?: number; gameEndTimestamp?: number; gameCreation?: number; gameEndedInEarlySurrender?: boolean; participants?: LadderParticipant[] };
}

export interface LadderAcc {
  /** champ → role → [n_eff, wins_eff, gdxp10_sum (solo con dato), n_con_dato] */
  champRole: Map<string, [number, number, number, number]>;
  /** `${role}|${a}|${b}` → [n_eff, wins_eff] (a frente a b, cada lado una vez) */
  lane: Map<string, [number, number]>;
  games: number;
  gamesEff: number;
  minEnd: number; maxEnd: number;
  /** `${rolA}+${rolB}|${champA}|${champB}` (mismo equipo) → [n_eff, wins_eff] */
  pairs: Map<string, [number, number]>;
  /** campeón → [apariciones como pick (ponderadas), apariciones como ban (ponderadas)] */
  presence: Map<string, [number, number]>;
  patches: Map<string, number>;
  matchIds: Set<string>;
}
export const newLadderAcc = (): LadderAcc => ({ champRole: new Map(), lane: new Map(), games: 0, gamesEff: 0, minEnd: Infinity, maxEnd: 0, pairs: new Map(), presence: new Map(), patches: new Map(), matchIds: new Set() });

/** Normaliza el nombre de campeón de Riot al id de Draftmaster usando un resolvedor inyectado. */
export type ChampResolver = (p: LadderParticipant) => string | null;

export const PAIR_ROLES: [Role, Role][] = [['ADC', 'SUPPORT'], ['JUNGLE', 'MID'], ['TOP', 'JUNGLE'], ['JUNGLE', 'SUPPORT']];
/** Versión de parche "16.23" a partir de gameVersion "16.23.123.4567". */
export const patchOf = (v?: string) => (v && /^\d+\.\d+/.test(v) ? v.split('.').slice(0, 2).join('.') : null);

/**
 * Riot publica los parches con nombre de temporada (26.23) pero Match-V5 devuelve la versión interna del cliente
 * (gameVersion "16.23.xxx.xxxx"): el mayor difiere en 10. Un filtro "26.23" o "16.23" debe aceptar esas partidas.
 * Devuelve ambas formas del parche de una partida.
 */
export function patchForms(v?: string): string[] {
  const p = patchOf(v); if (!p) return [];
  const [maj, min] = p.split('.').map(Number);
  return maj < 20 ? [p, `${maj + 10}.${min}`] : [p, `${maj - 10}.${min}`];
}
export const patchMatches = (filter: string[] | undefined, gameVersion?: string) => !filter?.length || patchForms(gameVersion).some((f) => filter.includes(f));
/** Parche "de nombre" (26.23) con el que se informa la distribución. */
export function displayPatch(v?: string): string | null {
  const f = patchForms(v); if (!f.length) return null;
  return Number(f[0].split('.')[0]) >= 20 ? f[0] : f[1];
}

/** Verificación de rango: solo cuentan partidas donde al menos `min` de los 10 jugadores están en las ligas Diamante 4+ (Challenger/GM/Master). */
export interface MasterFilter { puuids: Set<string>; min: number }
/** Cuántos de los 10 participantes están en la lista Diamante 4+ (usa info.participants[].puuid y, si falta, metadata.participants). */
export function masterCount(m: LadderMatch, set: Set<string>): number {
  const ids = (m.info?.participants ?? []).map((p) => p.puuid).filter(Boolean) as string[];
  const all = ids.length === 10 ? ids : (m.metadata?.participants ?? []);
  return all.filter((x) => set.has(x)).length;
}

export function addMatch(acc: LadderAcc, m: LadderMatch, resolve: ChampResolver, refMs: number, opts: { patches?: string[]; stats?: Record<string, number>; master?: MasterFilter; builds?: BuildAcc; relations?: RelAcc; patchRank?: Map<string, number>; changes?: PatchChanges } = {}): boolean {
  const rej = (reason: string) => { if (opts.stats) opts.stats[reason] = (opts.stats[reason] ?? 0) + 1; return false; };
  const info = m.info; const id = m.metadata?.matchId;
  if (!info) return rej('sin_info');
  if (!id) return rej('sin_matchId');
  if (acc.matchIds.has(id)) return rej('duplicada');
  if (info.queueId !== undefined && info.queueId !== 420) return rej('no_es_soloq'); // solo SoloQ
  if ((info.gameDuration ?? 0) < 900 || info.gameEndedInEarlySurrender) return rej('remake'); // remakes
  const parts = info.participants;
  if (!parts || parts.length !== 10) return rej('participantes_distinto_de_10');
  if (opts.master && opts.master.min > 0) {
    if (!opts.master.puuids.size) return rej('sin_lista_master');
    if (masterCount(m, opts.master.puuids) < opts.master.min) return rej('no_master_plus');
  }
  const patch = displayPatch(info.gameVersion);
  if (!patchMatches(opts.patches, info.gameVersion)) return rej(info.gameVersion ? 'otro_parche' : 'sin_gameVersion');
  const endMs = info.gameEndTimestamp ?? info.gameCreation ?? 0;
  const ageDays = endMs ? Math.max(0, (refMs - endMs) / 86_400_000) : 0;
  if (ageDays > LADDER_MAX_AGE_DAYS) return rej('demasiado_antigua');
  const behind = patch && opts.patchRank?.has(patch) ? opts.patchRank.get(patch)! : ageDays / DAYS_PER_PATCH;
  if (behind >= LADDER_MAX_PATCHES) return rej('fuera_de_ventana_de_parches');
  const wtSkel = Math.pow(0.5, behind / LADDER_HALF_LIFE_PATCHES); // esqueleto: builds y relaciones
  const wt0 = Math.pow(0.5, behind / LADDER_META_HALF_LIFE_PATCHES); // viabilidad: win rates y meta
  const byTeamRole = new Map<string, { champ: string; win: boolean; mul: number }>();
  const resolved: { champ: string; role: Role; win: boolean; team: number; p: LadderParticipant; mul: number }[] = [];
  for (const p of parts) {
    const role = POS[(p.teamPosition || '').toUpperCase()];
    const champ = resolve(p);
    if (!role) return rej('posicion_invalida'); // partida sin posiciones válidas: se descarta entera (no se adivina)
    if (!champ) return rej('campeon_sin_resolver');
    resolved.push({ champ, role, win: Boolean(p.win), team: p.teamId ?? 0, p, mul: champFactor(opts.changes, p.championId, patch) });
    byTeamRole.set(`${p.teamId}|${role}`, { champ, win: Boolean(p.win), mul: champFactor(opts.changes, p.championId, patch) });
  }
  acc.matchIds.add(id);
  const itemMul = opts.changes ? (id: number) => itemFactor(opts.changes, id, patch) : undefined;
  if (opts.builds) addBuilds(opts.builds, resolved, wtSkel, { durationSec: info.gameDuration, patch, itemMul });
  if (opts.relations) addRelations(opts.relations, resolved, wtSkel, { durationSec: info.gameDuration, patch, itemMul });
  const wt = wt0;
  acc.games++; acc.gamesEff += wt0;
  if (patch) acc.patches.set(patch, (acc.patches.get(patch) ?? 0) + 1);
  for (const t of info.teams ?? []) for (const b of t.bans ?? []) {
    const bid = b.championId && b.championId > 0 ? resolve({ championId: b.championId }) : null;
    if (bid) { const e = acc.presence.get(bid) ?? [0, 0]; e[1] += wt; acc.presence.set(bid, e); }
  }
  for (const [ra, rb] of PAIR_ROLES) for (const team of [100, 200]) {
    const a = byTeamRole.get(`${team}|${ra}`), b = byTeamRole.get(`${team}|${rb}`);
    if (!a || !b) continue;
    const k = `${ra}+${rb}|${a.champ}|${b.champ}`;
    const e = acc.pairs.get(k) ?? [0, 0];
    const wp = wt * (a.mul ?? 1) * (b.mul ?? 1); e[0] += wp; e[1] += (a.win ? 1 : 0) * wp; acc.pairs.set(k, e);
  }
  if (endMs) { acc.minEnd = Math.min(acc.minEnd, endMs); acc.maxEnd = Math.max(acc.maxEnd, endMs); }
  for (const r of resolved) {
    const k = `${r.champ}|${r.role}`;
    const e = acc.champRole.get(k) ?? [0, 0, 0, 0];
    const wt = wt0 * r.mul; // este campeón cambió después de esta partida: pesa menos
    e[0] += wt; e[1] += (r.win ? 1 : 0) * wt;
    const adv = r.p.challenges?.earlyLaningPhaseGoldExpAdvantage;
    if (typeof adv === 'number' && Number.isFinite(adv)) { e[2] += adv * wt; e[3] += wt; }
    acc.champRole.set(k, e);
    { const pe = acc.presence.get(r.champ) ?? [0, 0]; pe[0] += wt; acc.presence.set(r.champ, pe); }
    const opp = [...byTeamRole.entries()].find(([key]) => key.endsWith(`|${r.role}`) && !key.startsWith(`${r.team}|`))?.[1];
    if (opp) {
      const lk = `${r.role}|${r.champ}|${opp.champ}`;
      const l = acc.lane.get(lk) ?? [0, 0];
      const wl = wt * (opp.mul ?? 1); l[0] += wl; l[1] += (r.win ? 1 : 0) * wl;
      acc.lane.set(lk, l);
    }
  }
  return true;
}

const r4 = (n: number) => Math.round(n * 10000) / 10000;
export function compactLadder(acc: LadderAcc, meta: { region: string; tier: string; refDate: string }) {
  const champions: Record<string, { n: number; w: number; roles: Record<string, number>; roleWins: Record<string, number>; edge10: Record<string, number> }> = {};
  for (const [k, [n, w, adv, nAdv]] of [...acc.champRole.entries()].sort((a, b) => a[0].localeCompare(b[0]))) {
    const [champ, role] = k.split('|');
    const c = (champions[champ] ||= { n: 0, w: 0, roles: {}, roleWins: {}, edge10: {} });
    c.n = r4(c.n + n); c.w = r4(c.w + w); c.roles[role] = r4(n); c.roleWins[role] = r4(w);
    if (nAdv >= 5) c.edge10[role] = Math.round((adv / nAdv) * 100) / 100;
  }
  const lane: Record<string, [number, number]> = {};
  for (const [k, [n, w]] of [...acc.lane.entries()].sort((a, b) => a[0].localeCompare(b[0]))) if (n >= 3) lane[k] = [r4(n), r4(w)];
  const pairs: Record<string, [number, number]> = {};
  for (const [k, [n, w]] of [...acc.pairs.entries()].sort((a, b) => a[0].localeCompare(b[0]))) if (n >= 3) pairs[k] = [r4(n), r4(w)];
  const presence: Record<string, [number, number]> = {};
  for (const [k, [pk, bn]] of [...acc.presence.entries()].sort((a, b) => a[0].localeCompare(b[0]))) presence[k] = [r4(pk), r4(bn)];
  return {
    meta: {
      patches: Object.fromEntries([...acc.patches.entries()].sort()),
      source: 'Riot API Match-V5 · SoloQ alto elo (Diamante 4+)', region: meta.region, tier: meta.tier,
      games: acc.games, weightedGames: r4(acc.gamesEff), refDate: meta.refDate, halfLifePatches: LADDER_HALF_LIFE_PATCHES, metaHalfLifePatches: LADDER_META_HALF_LIFE_PATCHES, windowPatches: LADDER_MAX_PATCHES,
      dateRange: acc.games ? [new Date(acc.minEnd).toISOString().slice(0, 10), new Date(acc.maxEnd).toISOString().slice(0, 10)] : [null, null],
      note: 'Agregados por campeón+rol ponderados por recencia (vida media 3 parches para builds y relaciones, 1,5 para win rates y meta). Sin datos individuales de jugadores.',
    },
    champions, lane, pairs, presence,
  };
}

/** Draft completo compacto (para el modo práctica): [azul TOP..SUP, rojo TOP..SUP, ganó azul], con fecha. */
export interface CompactDraft { b: string[]; r: string[]; w: 'B' | 'R'; t: number }
const ROLE_ORDER: Role[] = ['TOP', 'JUNGLE', 'MID', 'ADC', 'SUPPORT'];
export function toCompactDraft(m: LadderMatch, resolve: ChampResolver): CompactDraft | null {
  const info = m.info; const parts = info?.participants;
  if (!info || !parts || parts.length !== 10 || info.queueId !== 420 || (info.gameDuration ?? 0) < 900 || info.gameEndedInEarlySurrender) return null;
  const side = (team: number) => ROLE_ORDER.map((role) => {
    const p = parts.find((x) => x.teamId === team && POS[(x.teamPosition || '').toUpperCase()] === role);
    return p ? resolve(p) : null;
  });
  const b = side(100), r = side(200);
  if ([...b, ...r].some((x) => !x)) return null;
  const blueWon = parts.some((x) => x.teamId === 100 && x.win);
  return { b: b as string[], r: r as string[], w: blueWon ? 'B' : 'R', t: info.gameEndTimestamp ?? info.gameCreation ?? 0 };
}

/** Parche más reciente (por número de nombre de temporada) presente en un conjunto de partidas. */
export function latestPatch(matches: Iterable<LadderMatch>): string | null {
  let best: string | null = null, bestKey = -1;
  for (const m of matches) {
    const p = displayPatch(m.info?.gameVersion); if (!p) continue;
    const [a, b] = p.split('.').map(Number); const k = a * 1000 + b;
    if (k > bestKey) { bestKey = k; best = p; }
  }
  return best;
}
