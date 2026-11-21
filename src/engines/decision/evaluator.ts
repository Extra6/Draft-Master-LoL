/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * Evaluación heurística determinista de estados de draft.
 *
 *   V(estado, P) = Realizado(P) + Potencial(P, rival)
 *
 *  - Realizado: valor de composición + lanes ya confirmadas (motores existentes:
 *    evaluateCompositionValue / calculateLaneValue). Cada interacción se cuenta
 *    una sola vez: el motor de composición ya integra sinergias y amenazas, y las
 *    lanes se promedian sin volver a sumar sus factores.
 *  - Potencial: lo que cada lado todavía puede conseguir con los roles abiertos
 *    dado el pool disponible (ganancia rápida del mejor campeón disponible por rol).
 *    Es lo único que permite que un BAN tenga valor medible y dependiente del estado:
 *    banear al mejor campeón de un rol reduce el potencial solo en la brecha contra
 *    su reemplazo (valor de reemplazo ⇒ "existencia de alternativas similares").
 *
 * No hay estadísticas inventadas: solo se combinan perfiles ya presentes en el repo.
 */

import { Champion, DraftState, DRAFT_ORDER, Role, Side } from '../../types';
import { computeOverallValue } from '../../types/draftEvidence';
import { OFFICIAL_173_CHAMPIONS } from '../../utils/officialChampionsData';
import { ALL_ROLES, getChampionRoleProfile, getRoleViabilityAssessment } from '../../utils/championRoles';
import { getChampionCapabilities } from '../../utils/championCapabilities';
import { getChampionLaneProfile } from '../../utils/championLaneProfiles';
import { calculateLaneValue } from '../../utils/laneValueEngine';
import { evaluateCompositionValue, ratingToLevel, TeamCompositionParticipant } from '../../utils/compositionValueEngine';
import { isGeneralizedSplitPusher, isPeelerChampion } from '../../utils/relationshipEngine';
import { calculateDeterministicBlindPickLaneValue } from '../../utils/draftEvidenceBuilder';
import { computeTeamStrategicState, extractSideParticipants } from '../strategicStateEngine';
import { getAbilityModels, scanBoardInteractions, type CausalInteraction } from '../interactions';
import { draftKey, filledPicks, nextTurn, norm, openRolesOf, takenSet } from './draftModel';

/** Peso del potencial pendiente frente al valor ya realizado. */
export const POTENTIAL_WEIGHT = 1.0;

export interface EvalStats {
  evaluations: number;
  cacheHits: number;
}

export interface EvalContext {
  roster: Champion[];
  rosterIds: Set<string>;
  stats: EvalStats;
  valueCache: Map<string, number>;
  tableCache: Map<string, OptionEntry[]>;
}

export interface OptionEntry {
  id: string;
  role: Role;
  q: number;
}

export function createEvalContext(roster: Champion[]): EvalContext {
  return {
    roster,
    rosterIds: new Set(roster.map(c => norm(c.id))),
    stats: { evaluations: 0, cacheHits: 0 },
    valueCache: new Map(),
    tableCache: new Map(),
  };
}

/* ───────────────────── Cachés puras (reutilizables entre búsquedas) ───────────────────── */

const MAX_CACHE = 60000;
const compCache = new Map<string, number>();
const laneCache = new Map<string, number>();
const strategicCache = new Map<string, ReturnType<typeof computeTeamStrategicState>>();
const needsCache = new Map<string, string[]>();
const quickCache = new Map<string, number>();
const counterCache = new Map<string, { id: string; lane: number }[]>();
const staticRankCache = new Map<string, { id: string; s: number }[]>();
const needPoolCache = new Map<string, string[]>();
const contextPoolCache = new Map<string, string[]>();
const contextFitCache = new Map<string, number>();

function boundedSet<K, V>(m: Map<K, V>, k: K, v: V) {
  if (m.size > MAX_CACHE) m.clear();
  m.set(k, v);
}

export function clearPureCaches() {
  [
    mechCache, strategicCache, compCache, laneCache, needsCache, quickCache,
    counterCache, staticRankCache, needPoolCache, contextPoolCache, contextFitCache, claimsCache,
  ].forEach(m => m.clear());
}

const teamKey = (t: TeamCompositionParticipant[]) =>
  t.map(p => `${norm(p.championId)}@${p.role}${p.roleConfirmed === false ? '?' : ''}`).sort().join(',');

/* ───────────────────── Valor realizado + roles no confirmados ───────────────────── */

export interface RealizedValue {
  lane: number;
  comp: number;
  overall: number;
  lanePairs: number;
}

function laneValueCached(a: string, role: Role, o: string, aSup?: string, oSup?: string): number {
  const k = `${norm(a)}@${role}|${norm(o)}|${norm(aSup)}|${norm(oSup)}`;
  const hit = laneCache.get(k);
  if (hit !== undefined) return hit;
  const v = calculateLaneValue({
    ally: { championId: a, role },
    opponent: { championId: o, role },
    allySupport: aSup ? { championId: aSup, role: 'SUPPORT' } : undefined,
    opponentSupport: oSup ? { championId: oSup, role: 'SUPPORT' } : undefined,
  }).laneValue;
  boundedSet(laneCache, k, v);
  return v;
}

/**
 * Distribución acotada de rivales con rol todavía SIN confirmar (`isAssigned === false`)
 * que podrían ocupar `role` según sus roles competitivos plausibles y los roles no confirmados/abiertos del rival.
 */
export function unconfirmedEnemyCandidatesAt(
  draft: DraftState,
  allySide: Side,
  role: Role
): { championId: string; weight: number }[] {
  const enemySide: Side = allySide === 'BLUE' ? 'RED' : 'BLUE';
  const enemyFilled = filledPicks(draft, enemySide);
  const confirmedRoles = new Set<Role>(
    enemyFilled.filter(p => p.isAssigned !== false).map(p => p.role as Role)
  );
  if (confirmedRoles.has(role)) return [];

  const availableRolesForFlex = ALL_ROLES.filter(r => !confirmedRoles.has(r));
  const unconfirmed = enemyFilled.filter(p => p.isAssigned === false && p.championId);
  if (!unconfirmed.length) return [];

  const raw: { championId: string; w: number }[] = [];
  for (const p of unconfirmed) {
    const prof = getChampionRoleProfile(p.championId!);
    const candidates = (p.typicalRoles?.length ? p.typicalRoles : prof.plausibleRoles)
      .filter(r => availableRolesForFlex.includes(r));
    const pool = candidates.length ? candidates : prof.plausibleRoles;
    if (!pool.includes(role)) continue;
    raw.push({ championId: p.championId!, w: 1 / Math.max(1, pool.length) });
  }
  if (!raw.length) return [];

  const sumW = raw.reduce((s, x) => s + x.w, 0);
  // Si solo 1 campeón sin confirmar tiene ese único rol posible, su asignación es ~0.85;
  // si hay ambigüedad multi-rol real, se pondera con descuento de incertidumbre (<=0.70).
  const totalCap = raw.length === 1 && raw[0].w >= 0.99 ? 0.85 : Math.min(0.70, sumW);
  const scale = sumW > 0 ? totalCap / sumW : 0;
  return raw.map(x => ({ championId: x.championId, weight: x.w * scale }));
}

function expectedLaneVsBoard(draft: DraftState, side: Side, champId: string, role: Role): { lane: number; knownSource: 'CONFIRMED' | 'INFERRED' | 'BLIND' } {
  const opp = confirmedOpponentAt(draft, side, role);
  if (opp) {
    return { lane: laneValueCached(champId, role, opp), knownSource: 'CONFIRMED' };
  }
  const blind = calculateDeterministicBlindPickLaneValue(champId, role, getChampionCapabilities(champId)).score;
  const unconf = unconfirmedEnemyCandidatesAt(draft, side, role);
  if (!unconf.length) return { lane: blind, knownSource: 'BLIND' };

  let totalW = 0;
  let weightedOppLane = 0;
  for (const u of unconf) {
    weightedOppLane += u.weight * laneValueCached(champId, role, u.championId);
    totalW += u.weight;
  }
  const blended = weightedOppLane + Math.max(0, 1 - totalW) * blind;
  return { lane: blended, knownSource: 'INFERRED' };
}

export function realizedValue(draft: DraftState, side: Side): RealizedValue {
  const enemySide: Side = side === 'BLUE' ? 'RED' : 'BLUE';
  const ally = extractSideParticipants(draft, side);
  const enemy = extractSideParticipants(draft, enemySide);

  let comp = 50;
  if (ally.length > 0) {
    const k = `${teamKey(ally)}|${teamKey(enemy)}`;
    const hit = compCache.get(k);
    if (hit !== undefined) comp = hit;
    else {
      comp = evaluateCompositionValue({ allyTeam: ally, enemyTeam: enemy }).compositionValue;
      boundedSet(compCache, k, comp);
    }
  }

  const by = (team: TeamCompositionParticipant[]) => {
    const m = new Map<Role, TeamCompositionParticipant>();
    team.forEach(p => m.set(p.role, p));
    return m;
  };
  const A = by(ally);
  const E = by(enemy);
  const lanes: number[] = [];
  let botCounted = false;
  for (const role of ALL_ROLES) {
    const a = A.get(role);
    if (!a || a.roleConfirmed === false) continue;
    const e = E.get(role);

    // Rival confirmado en el mismo carril
    if (e && e.roleConfirmed !== false) {
      if (role === 'ADC' || role === 'SUPPORT') {
        if (botCounted) continue;
        const aAdc = A.get('ADC'), eAdc = E.get('ADC'), aSup = A.get('SUPPORT'), eSup = E.get('SUPPORT');
        const duoReady = aAdc && eAdc && aSup && eSup &&
          [aAdc, eAdc, aSup, eSup].every(p => p.roleConfirmed !== false);
        if (duoReady) {
          lanes.push(laneValueCached(aAdc!.championId, 'ADC', eAdc!.championId, aSup!.championId, eSup!.championId));
          botCounted = true;
        } else {
          lanes.push(laneValueCached(a.championId, role, e.championId));
        }
        continue;
      }
      lanes.push(laneValueCached(a.championId, role, e.championId));
      continue;
    }

    // Rival con picks sin confirmar que pueden caer en este carril (asignación probabilística acotada)
    const unconf = unconfirmedEnemyCandidatesAt(draft, side, role);
    if (unconf.length > 0) {
      const blind = calculateDeterministicBlindPickLaneValue(a.championId, role, getChampionCapabilities(a.championId)).score;
      let totalW = 0;
      let wLane = 0;
      for (const u of unconf) {
        wLane += u.weight * laneValueCached(a.championId, role, u.championId);
        totalW += u.weight;
      }
      lanes.push(wLane + Math.max(0, 1 - totalW) * blind);
    }
  }
  const lane = lanes.length ? lanes.reduce((s, v) => s + v, 0) / lanes.length : 50;
  return { lane, comp, overall: computeOverallValue(lane, comp), lanePairs: lanes.length };
}

/* ───────────────────── Necesidades y ganancia rápida ───────────────────── */

function teamStrategicCached(
  ally: TeamCompositionParticipant[],
  enemy: TeamCompositionParticipant[],
  side: Side,
  roster?: Champion[]
): ReturnType<typeof computeTeamStrategicState> {
  const k = `${side}|${teamKey(ally)}|${teamKey(enemy)}`;
  const hit = strategicCache.get(k);
  if (hit) return hit;
  const st = computeTeamStrategicState({ allyTeam: ally, enemyTeam: enemy, side, roster });
  boundedSet(strategicCache, k, st);
  return st;
}

export function urgentNeedsOf(draft: DraftState, side: Side, roster?: Champion[]): string[] {
  const enemySide: Side = side === 'BLUE' ? 'RED' : 'BLUE';
  const ally = extractSideParticipants(draft, side);
  const enemy = extractSideParticipants(draft, enemySide);
  const k = `${side}|${teamKey(ally)}|${teamKey(enemy)}`;
  const hit = needsCache.get(k);
  if (hit) return hit;
  const st = teamStrategicCached(ally, enemy, side, roster);
  const ids = st.classifiedNeeds.filter(n => n.urgency === 'URGENT').map(n => n.id).sort();
  boundedSet(needsCache, k, ids);
  return ids;
}

/** 0-100: fracción de necesidades urgentes que el campeón cubre (50 si no hay urgentes). */
export function needFit(champId: string, needs: string[]): number {
  if (!needs.length) return 50;
  const cap = getChampionCapabilities(champId);
  const covers = (n: string): boolean => {
    switch (n) {
      case 'MAGIC_DAMAGE': return cap.damageProfile.primaryStyle === 'MAGIC' || cap.damageProfile.primaryStyle === 'MIXED';
      case 'PHYSICAL_DAMAGE': return cap.damageProfile.primaryStyle === 'PHYSICAL';
      case 'FRONTLINE': return Boolean(cap.utility.inflatedResistancesTank);
      case 'ENGAGE': return Boolean(cap.offensive.hasAOEInitiation || cap.crowdControl.hasKnockup || cap.mobility.dashIntensity === 'HIGH' || cap.crowdControl.hasHook);
      case 'RANGED_DPS': return !cap.isMelee && cap.attackRange >= 525;
      case 'PEEL_DISENGAGE': return Boolean(cap.crowdControl.hasDisengagePeel || cap.defensive.hasAllyRescue || cap.utility.hasEnchanterSteroid);
      default: return false;
    }
  };
  const hits = needs.filter(covers).length;
  return Math.round((hits / needs.length) * 100);
}

const PRIORITY_SCORE: Record<string, number> = { VERY_HIGH: 100, HIGH: 75, MEDIUM: 50, LOW: 25, NONE: 0 };

function staticScore(id: string, role: Role, tags: string[]): number | null {
  const a = getRoleViabilityAssessment(id, role, tags);
  if (a.tier === 'NON_VIABLE') return null;
  const lp = getChampionLaneProfile(id);
  const prio = PRIORITY_SCORE[lp?.lanePriority || 'MEDIUM'] ?? 50;
  return 0.6 * a.flexScore + 0.4 * prio;
}

function staticRank(ctx: EvalContext, role: Role): { id: string; s: number }[] {
  const hit = staticRankCache.get(role);
  if (hit) return hit;
  const list: { id: string; s: number }[] = [];
  for (const c of OFFICIAL_173_CHAMPIONS) {
    const s = staticScore(c.id, role, c.tags);
    if (s !== null) list.push({ id: c.id, s });
  }
  list.sort((a, b) => b.s - a.s || a.id.localeCompare(b.id));
  staticRankCache.set(role, list);
  return list;
}

function counterRank(role: Role, oppId: string): { id: string; lane: number }[] {
  const k = `${role}|${norm(oppId)}`;
  const hit = counterCache.get(k);
  if (hit) return hit;
  const list: { id: string; lane: number }[] = [];
  for (const c of OFFICIAL_173_CHAMPIONS) {
    if (norm(c.id) === norm(oppId)) continue;
    // Un "counter" de línea en un rol fuera de meta no está respaldado: el valor de línea no modela su viabilidad.
    const tier = getRoleViabilityAssessment(c.id, role, c.tags).tier;
    if (tier === 'NON_VIABLE' || tier === 'OFF_META_PLAYABLE' || tier === 'STRUCTURALLY_COSTLY') continue;
    list.push({ id: c.id, lane: laneValueCached(c.id, role, oppId) });
  }
  list.sort((a, b) => b.lane - a.lane || a.id.localeCompare(b.id));
  boundedSet(counterCache, k, list);
  return list;
}

function needPool(ctx: EvalContext, role: Role, need: string): string[] {
  const k = `${role}|${need}`;
  const hit = needPoolCache.get(k);
  if (hit) return hit;
  const out: string[] = [];
  for (const e of staticRank(ctx, role)) {
    if (needFit(e.id, [need]) === 100) out.push(e.id);
    if (out.length >= 8) break;
  }
  needPoolCache.set(k, out);
  return out;
}

type ContextBucket = 'PEEL' | 'TANK_ENGAGE' | 'CC_PRIO' | 'ANTI_DASH' | 'SHRED' | 'WAVECLEAR' | 'EARLY_CLOSE';

function contextPool(ctx: EvalContext, role: Role, bucket: ContextBucket): string[] {
  const k = `${role}|${bucket}`;
  const hit = contextPoolCache.get(k);
  if (hit) return hit;

  const list: { id: string; score: number }[] = [];
  for (const e of staticRank(ctx, role)) {
    const cap = getChampionCapabilities(e.id);
    const prof = getChampionLaneProfile(e.id);
    let match = false;
    let priority = e.s;
    switch (bucket) {
      case 'PEEL':
        match = Boolean(
          isPeelerChampion(e.id) ||
          cap.crowdControl.hasDisengagePeel ||
          cap.defensive.hasAllyRescue ||
          cap.utility.hasEnchanterSteroid ||
          cap.crowdControl.createsAntiDashZone
        );
        if (match && (cap.defensive.hasAllyRescue || cap.utility.hasEnchanterSteroid || cap.crowdControl.createsAntiDashZone)) priority += 20;
        break;
      case 'TANK_ENGAGE':
        match = Boolean(
          cap.utility.inflatedResistancesTank ||
          cap.offensive.hasAOEInitiation ||
          cap.crowdControl.hasHook
        );
        if (match && cap.utility.inflatedResistancesTank && cap.offensive.hasAOEInitiation) priority += 20;
        break;
      case 'CC_PRIO': {
        const hasHardCC = Boolean(
          cap.crowdControl.hasPointAndClickCC ||
          cap.crowdControl.hasKnockup ||
          cap.crowdControl.hasHook ||
          cap.crowdControl.hasPerimeterStun ||
          cap.crowdControl.hasWallStun ||
          cap.crowdControl.hasSuppression
        );
        const prioLv = ratingToLevel(prof?.lanePriority);
        match = hasHardCC && (role === 'JUNGLE' || prioLv >= 2);
        if (match) priority += prioLv * 6;
        break;
      }
      case 'ANTI_DASH':
        match = Boolean(cap.crowdControl.createsAntiDashZone || cap.crowdControl.hasGrounding || cap.crowdControl.hasDisengagePeel);
        if (match && (cap.crowdControl.createsAntiDashZone || cap.crowdControl.hasGrounding)) priority += 25;
        break;
      case 'SHRED':
        match = Boolean(
          cap.offensive.hasPercentMaxHp ||
          cap.offensive.hasTrueDamage ||
          cap.offensive.hasResistanceSteal ||
          cap.offensive.isOnHitHypercarry
        );
        if (match && (cap.offensive.hasTrueDamage || cap.offensive.hasPercentMaxHp)) priority += 18;
        break;
      case 'WAVECLEAR':
        match = !cap.isMelee && cap.attackRange >= 500 && ratingToLevel(prof?.waveclear) >= 3;
        if (match) priority += ratingToLevel(prof?.waveclear) * 5;
        break;
      case 'EARLY_CLOSE':
        match = ratingToLevel(prof?.earlyPower) >= 3 && (cap.offensive.hasAOEInitiation || (!cap.isMelee && cap.attackRange >= 550));
        break;
    }
    if (match) list.push({ id: e.id, score: priority });
  }
  list.sort((a, b) => b.score - a.score || a.id.localeCompare(b.id));
  const ids = list.slice(0, 8).map(x => x.id);
  contextPoolCache.set(k, ids);
  return ids;
}

/** Oponente confirmado en el mismo rol (si existe). */
export type RoleStanding = 'ESTABLECIDO' | 'FLEX_VIABLE' | 'SITUACIONAL' | 'EXPERIMENTAL' | 'INCOMPATIBLE';

/**
 * Estatus del rol de un pick según los perfiles existentes (sin datos nuevos):
 *  ESTABLECIDO  = rol primario del campeón; FLEX_VIABLE = otro rol plausible del perfil flex;
 *  SITUACIONAL  = rol fuera de sus roles plausibles pero con herramientas (tier situacional);
 *  EXPERIMENTAL = fuera de meta jugable; INCOMPATIBLE = estructuralmente costoso o no viable.
 */
export function roleStanding(champId: string, role: Role): RoleStanding {
  const prof = getChampionRoleProfile(champId);
  const tier = getRoleViabilityAssessment(champId, role, []).tier;
  if (tier === 'NON_VIABLE' || tier === 'STRUCTURALLY_COSTLY') return 'INCOMPATIBLE';
  if (tier === 'OFF_META_PLAYABLE') return 'EXPERIMENTAL';
  if (prof.primaryRole === role) return 'ESTABLECIDO';
  if (prof.plausibleRoles.includes(role)) return 'FLEX_VIABLE';
  return 'SITUACIONAL';
}

export function confirmedOpponentAt(draft: DraftState, side: Side, role: Role): string | null {
  const enemy: Side = side === 'BLUE' ? 'RED' : 'BLUE';
  const e = filledPicks(draft, enemy).find(p => p.role === role && p.isAssigned !== false);
  return e?.championId || null;
}

export interface ContextualFlexResult {
  bonus: number;
  viableOpenRoles: Role[];
  deducible: boolean;
  summary: string;
}

/**
 * Valora la flexibilidad estratégica real de elegir `champId` en `role` según:
 *  - roles genuinamente viables que siguen abiertos en nuestro lado;
 *  - si el rival todavía tiene respuestas abiertas/sin confirmar para contrarrestar la línea;
 *  - si el rival ya puede deducir el rol al estar cerrados los demás carriles plausibles.
 */
export function contextualFlexValuation(
  draft: DraftState,
  side: Side,
  champId: string,
  role: Role
): ContextualFlexResult {
  const prof = getChampionRoleProfile(champId);
  const viabilityHere = getRoleViabilityAssessment(champId, role, []);
  if (!prof.isFlex || viabilityHere.tier === 'NON_VIABLE' || viabilityHere.tier === 'STRUCTURALLY_COSTLY') {
    return { bonus: 0, viableOpenRoles: [], deducible: false, summary: '' };
  }

  const myOpen = openRolesOf(draft, side);
  const enemySide: Side = side === 'BLUE' ? 'RED' : 'BLUE';
  const enemyFilled = filledPicks(draft, enemySide);
  const enemyOpenCount = 5 - enemyFilled.length;
  const enemyUnconfirmedCount = enemyFilled.filter(p => p.isAssigned === false).length;
  const directOppConfirmed = Boolean(confirmedOpponentAt(draft, side, role));

  const otherViableOpen = prof.plausibleRoles.filter(r => {
    if (r === role || !myOpen.includes(r)) return false;
    const t = getRoleViabilityAssessment(champId, r, []).tier;
    return t === 'VIABLE_FLEX' || t === 'SITUATIONAL_FLEX';
  });

  if (otherViableOpen.length === 0) {
    return {
      bonus: 0,
      viableOpenRoles: [],
      deducible: true,
      summary: `Flex deducible: los demás roles viables de ${champId} (${prof.plausibleRoles.filter(r => r !== role).join('/')}) ya están ocupados.`,
    };
  }

  // ¿El rival ya fijó ambos posibles oponentes directos de esos carriles flex?
  const enemyOpenOrUnconfInFlex = [role, ...otherViableOpen].filter(
    r => !enemyFilled.some(e => e.role === r && e.isAssigned !== false)
  ).length;

  let bonus = 0;
  if (!directOppConfirmed && enemyOpenOrUnconfInFlex >= 2) {
    bonus += otherViableOpen.length >= 2 ? 1.8 : 1.3;
  } else if (enemyOpenCount > 0 || enemyUnconfirmedCount > 0) {
    bonus += 0.65;
  }
  // Extra cuando el rival tiene ambigüedad activa y necesitamos respuesta adaptable entre líneas
  if (enemyUnconfirmedCount >= 1 && otherViableOpen.length >= 1) {
    bonus += 0.35;
  }
  bonus = Math.round(bonus * 100) / 100;

  const summary = bonus > 0
    ? `Mantiene ambigüedad flex real entre ${[role, ...otherViableOpen].join('/')} ante ${enemyOpenOrUnconfInFlex} carril(es) abierto(s)/sin confirmar del rival.`
    : `Sin valor adicional de ocultamiento (el rival ya fijó sus líneas en ${[role, ...otherViableOpen].join('/')}).`;

  return {
    bonus,
    viableOpenRoles: otherViableOpen,
    deducible: false,
    summary,
  };
}

/**
 * Evalúa (0-100, neutro 50) cómo encaja `champId` en `role` DENTRO del estado actual:
 * necesidades faltantes, sinergias concretas, dependencias jungla-línea, curva temporal,
 * contrajuego frente al rival y penalización por redundancia dañina / contradicciones.
 * Solo alimenta `quickGain` y ranking previo (NO se suma encima de `realizedValue`).
 */
export function contextualFitScore(
  draft: DraftState,
  side: Side,
  champId: string,
  role: Role,
  needs: string[]
): number {
  const enemySide: Side = side === 'BLUE' ? 'RED' : 'BLUE';
  const ally = extractSideParticipants(draft, side);
  const enemy = extractSideParticipants(draft, enemySide);
  if (ally.length === 0 && enemy.length === 0) return 50;

  const k = `${side}|${norm(champId)}@${role}|${teamKey(ally)}|${teamKey(enemy)}|${needs.join('+')}`;
  const hit = contextFitCache.get(k);
  if (hit !== undefined) return hit;

  const cap = getChampionCapabilities(champId);
  const prof = getChampionLaneProfile(champId);
  let score = 50;

  const allyCaps = ally.map(a => ({ p: a, cap: getChampionCapabilities(a.championId), prof: getChampionLaneProfile(a.championId) }));
  const enemyCaps = enemy.map(e => ({ p: e, cap: getChampionCapabilities(e.championId), prof: getChampionLaneProfile(e.championId) }));

  const hasTank = allyCaps.some(a => a.cap.utility.inflatedResistancesTank);
  const hasEngage = allyCaps.some(a =>
    a.cap.offensive.hasAOEInitiation || a.cap.crowdControl.hasHook || a.cap.crowdControl.hasKnockup || a.cap.crowdControl.hasSuppression
  );
  const hasPeel = allyCaps.some(a =>
    isPeelerChampion(a.p.championId) || a.cap.crowdControl.hasDisengagePeel || a.cap.defensive.hasAllyRescue || a.cap.crowdControl.createsAntiDashZone
  );
  const squishyCarries = allyCaps.filter(a => !a.cap.isMelee && !a.cap.utility.inflatedResistancesTank && !isPeelerChampion(a.p.championId));
  const physCount = allyCaps.filter(a => a.cap.damageProfile.primaryStyle === 'PHYSICAL').length;
  const magicCount = allyCaps.filter(a => a.cap.damageProfile.primaryStyle === 'MAGIC').length;
  const mixedCount = allyCaps.filter(a => a.cap.damageProfile.primaryStyle === 'MIXED' || a.cap.damageProfile.primaryStyle === 'TRUE').length;
  const hasRangedDps = allyCaps.some(a => !a.cap.isMelee && a.cap.attackRange >= 500 && (a.cap.offensive.isAutoAttackReliant || a.cap.offensive.isOnHitHypercarry));
  const hasHypercarry = allyCaps.some(a => !a.cap.isMelee && (a.cap.offensive.isOnHitHypercarry || (a.cap.offensive.isAutoAttackReliant && a.prof?.latePower === 'VERY_HIGH')));

  const candIsTank = Boolean(cap.utility.inflatedResistancesTank);
  const candIsEngage = Boolean(cap.offensive.hasAOEInitiation || cap.crowdControl.hasHook || cap.crowdControl.hasKnockup || cap.crowdControl.hasSuppression);
  const candIsPeel = Boolean(isPeelerChampion(champId) || cap.crowdControl.hasDisengagePeel || cap.defensive.hasAllyRescue || cap.utility.hasEnchanterSteroid || cap.crowdControl.createsAntiDashZone);
  const candIsSquishyCarry = !cap.isMelee && !candIsTank && !isPeelerChampion(champId);
  const candIsMagic = cap.damageProfile.primaryStyle === 'MAGIC' || cap.damageProfile.primaryStyle === 'MIXED';
  const candIsPhys = cap.damageProfile.primaryStyle === 'PHYSICAL';
  const candHasHardCC = Boolean(
    cap.crowdControl.hasPointAndClickCC || cap.crowdControl.hasKnockup || cap.crowdControl.hasHook ||
    cap.crowdControl.hasPerimeterStun || cap.crowdControl.hasWallStun || cap.crowdControl.hasSuppression || cap.offensive.hasAOEInitiation
  );

  // 1. Cobertura de funciones faltantes & penalización por redundancia dañina
  if (ally.length >= 2) {
    if (!hasTank && squishyCarries.length >= 1) {
      if (candIsTank) score += 12;
      else if (candIsSquishyCarry && squishyCarries.length >= 2) score -= 14;
    }
    if (!hasEngage && ally.length >= 2) {
      if (candIsEngage) score += 10;
      else if (candIsSquishyCarry && !candIsPeel && ally.length >= 3) score -= 10;
    }
    if ((hasHypercarry || squishyCarries.length >= 2) && !hasPeel) {
      if (candIsPeel) score += 12;
    }
    if (physCount >= 2 && magicCount === 0 && mixedCount === 0) {
      if (candIsMagic) score += 11;
      else if (candIsPhys && ally.length >= 3) score -= 11;
    }
    if (magicCount >= 2 && physCount === 0 && mixedCount === 0) {
      if (candIsPhys) score += 11;
      else if (candIsMagic && ally.length >= 3) score -= 11;
    }
    if (!hasRangedDps && role === 'ADC' && !cap.isMelee && cap.attackRange >= 500 && cap.offensive.isAutoAttackReliant) {
      score += 10;
    }
    // Redundancia de tanques sin DPS sostenido
    if (hasTank && candIsTank && !hasRangedDps && ally.length >= 3 && role !== 'SUPPORT') score -= 6;
  }

  // 2. Contradicciones entre identidades
  const allyWomboSetups = allyCaps.filter(a => a.cap.offensive.hasAOEInitiation && (a.cap.crowdControl.hasKnockup || a.cap.crowdControl.hasSuppression)).length;
  const allySplitPushers = allyCaps.filter(a => (a.p.role === 'TOP' || a.p.role === 'MID') && isGeneralizedSplitPusher(a.p.championId)).length;
  if ((role === 'TOP' || role === 'MID') && isGeneralizedSplitPusher(champId) && allyWomboSetups >= 2) {
    score -= 13;
  }
  if (allySplitPushers >= 1 && cap.offensive.hasAOEInitiation && (cap.crowdControl.hasKnockup || cap.crowdControl.hasSuppression) && allyWomboSetups >= 1) {
    score -= 9;
  }
  const allyPokers = allyCaps.filter(a => !a.cap.isMelee && a.cap.attackRange >= 575 && ratingToLevel(a.prof?.poke) >= 3).length;
  if (allyPokers >= 2 && cap.isMelee && cap.mobility.dashIntensity === 'HIGH' && !candIsPeel && !candIsTank) {
    score -= 10;
  }

  // 3. Dependencias Jungla–Línea
  const allyJg = allyCaps.find(a => a.p.role === 'JUNGLE');
  const allyLaners = allyCaps.filter(a => a.p.role !== 'JUNGLE');
  const lanePrioCount = allyLaners.filter(a => ratingToLevel(a.prof?.lanePriority) >= 3).length;
  const laneCCCount = allyLaners.filter(a =>
    a.cap.crowdControl.hasPointAndClickCC || a.cap.crowdControl.hasKnockup || a.cap.crowdControl.hasHook || a.cap.crowdControl.hasPerimeterStun
  ).length;
  if (role === 'JUNGLE') {
    const isCarryNoCCJg = !candHasHardCC && (ratingToLevel(prof?.earlyPower) >= 3 || ratingToLevel(prof?.scaling) >= 3);
    const isInvadeJg = ratingToLevel(prof?.earlyPower) >= 3 && (ratingToLevel(prof?.roamPressure) >= 3 || cap.mobility.dashIntensity === 'HIGH');
    if (isCarryNoCCJg && allyLaners.length >= 2) {
      if (laneCCCount === 0) score -= 14;
      else if (laneCCCount >= 2 && lanePrioCount >= 1) score += 9;
    } else if (isInvadeJg && allyLaners.length >= 2) {
      if (lanePrioCount === 0) score -= 11;
      else if (lanePrioCount >= 2) score += 9;
    } else if (candHasHardCC && allyLaners.length >= 2 && laneCCCount === 0) {
      score += 8;
    }
  } else if (allyJg) {
    const jgHasCC = Boolean(
      allyJg.cap.crowdControl.hasPointAndClickCC || allyJg.cap.crowdControl.hasKnockup ||
      allyJg.cap.crowdControl.hasSuppression || allyJg.cap.offensive.hasAOEInitiation
    );
    const candPrio = ratingToLevel(prof?.lanePriority);
    if (!jgHasCC && allyLaners.length >= 1) {
      if (candHasHardCC && candPrio >= 2) score += 9;
      else if (!candHasHardCC && laneCCCount === 0) score -= 7;
    }
    if (ratingToLevel(allyJg.prof?.earlyPower) >= 3 && candPrio >= 3) score += 5;
  }

  // 4. Respuesta al tablero rival (contrajuego + amenazas)
  const enemyDivers = enemyCaps.filter(e =>
    (e.cap.mobility.dashIntensity === 'HIGH' || e.cap.mobility.hasBlinks || e.cap.mobility.hasLinearCharge) && !e.cap.utility.inflatedResistancesTank
  ).length;
  const enemyTanks = enemyCaps.filter(e => e.cap.utility.inflatedResistancesTank).length;
  const enemyHardEngage = enemyCaps.filter(e => e.cap.offensive.hasAOEInitiation).length;

  if (enemyDivers >= 1) {
    if (cap.crowdControl.createsAntiDashZone || cap.crowdControl.hasGrounding || cap.crowdControl.hasDisengagePeel || cap.defensive.hasAllyRescue) {
      score += enemyDivers >= 2 ? 11 : 7;
    }
    // Hook que atrae divers hacia carries propios sin peel es riesgoso
    if (cap.crowdControl.hasHook && squishyCarries.length >= 1 && !hasPeel) {
      score -= 10;
    }
  }
  if (enemyTanks >= 2 && (cap.offensive.hasPercentMaxHp || cap.offensive.hasTrueDamage || cap.offensive.isOnHitHypercarry)) {
    score += 9;
  }
  if (enemyHardEngage >= 2 && (cap.crowdControl.hasDisengagePeel || cap.defensive.hasAllyRescue)) {
    score += 7;
  }

  // 5. Alineación temporal & waveclear
  if (ally.length >= 2) {
    const avgEarly = allyCaps.reduce((s, a) => s + ratingToLevel(a.prof?.earlyPower), 0) / allyCaps.length;
    const avgLate = allyCaps.reduce((s, a) => s + ratingToLevel(a.prof?.latePower), 0) / allyCaps.length;
    const waveCount = allyCaps.filter(a => ratingToLevel(a.prof?.waveclear) >= 3).length;
    const candEarly = ratingToLevel(prof?.earlyPower);
    const candLate = ratingToLevel(prof?.latePower);
    const candWave = ratingToLevel(prof?.waveclear);

    if (avgLate >= 3 && waveCount === 0) {
      if (candWave >= 3) score += 8;
      else if (candEarly <= 1 && candWave <= 1) score -= 7;
    }
    if (avgEarly >= 3 && !hasEngage && candIsEngage) {
      score += 6;
    }
    if (avgEarly >= 3.2 && candEarly <= 1 && candLate >= 4) {
      score -= 6;
    }
  }

  const clamped = Math.max(15, Math.min(90, Math.round(score)));
  boundedSet(contextFitCache, k, clamped);
  return clamped;
}

/**
 * Ganancia rápida 0-100 de colocar `champId` en `role` para `side`:
 * combina matchup esperado (confirmado o inferido sobre roles sin confirmar),
 * encaje estructural del rol, necesidades urgentes y encaje contextual sistémico.
 */
export function quickGain(draft: DraftState, side: Side, champId: string, role: Role, needs: string[]): number {
  const enemySide: Side = side === 'BLUE' ? 'RED' : 'BLUE';
  const ally = extractSideParticipants(draft, side);
  const enemy = extractSideParticipants(draft, enemySide);
  const k = `${side}|${norm(champId)}@${role}|${teamKey(ally)}|${teamKey(enemy)}|${needs.join('+')}`;
  const hit = quickCache.get(k);
  if (hit !== undefined) return hit;

  const { lane } = expectedLaneVsBoard(draft, side, champId, role);
  const st = staticScore(champId, role, []) ?? 0;
  const nf = needFit(champId, needs);
  const cf = contextualFitScore(draft, side, champId, role, needs);
  const q = 0.35 * lane + 0.22 * st + 0.20 * nf + 0.23 * cf;
  boundedSet(quickCache, k, q);
  return q;
}

/** Shortlist contextual de candidatos por rol: estático + counters + necesidades urgentes/diferibles + roles estratégicos. */
export function shortlistFor(
  ctx: EvalContext,
  draft: DraftState,
  side: Side,
  role: Role,
  needs: string[],
  taken: Set<string>,
  sizes = { statics: 8, counters: 5, perNeed: 3, perContext: 3 }
): string[] {
  const out = new Set<string>();
  const ok = (id: string) => ctx.rosterIds.has(norm(id)) && !taken.has(norm(id));
  const addPool = (ids: string[], max: number) => {
    let c = 0;
    for (const id of ids) {
      if (!ok(id)) continue;
      out.add(id);
      if (++c >= max) break;
    }
  };

  addPool(staticRank(ctx, role).map(e => e.id), sizes.statics);

  const opp = confirmedOpponentAt(draft, side, role);
  if (opp) {
    addPool(counterRank(role, opp).map(e => e.id), sizes.counters);
  } else {
    const unconf = unconfirmedEnemyCandidatesAt(draft, side, role).sort((a, b) => b.weight - a.weight);
    if (unconf[0]) {
      addPool(counterRank(role, unconf[0].championId).map(e => e.id), 3);
    }
  }

  for (const need of needs) {
    addPool(needPool(ctx, role, need), sizes.perNeed);
  }

  // Necesidades diferibles + contextos tácticos para no omitir protectores, tanques, iniciadores o anti-dash
  const enemySide: Side = side === 'BLUE' ? 'RED' : 'BLUE';
  const ally = extractSideParticipants(draft, side);
  const enemy = extractSideParticipants(draft, enemySide);
  const st = teamStrategicCached(ally, enemy, side, ctx.roster);
  for (const defNeed of st.classifiedNeeds.filter(n => n.urgency === 'DEFERRABLE').slice(0, 2)) {
    addPool(needPool(ctx, role, defNeed.id), 2);
  }

  const allyCaps = ally.map(a => ({ id: a.championId, r: a.role, cap: getChampionCapabilities(a.championId), prof: getChampionLaneProfile(a.championId) }));
  const enemyCaps = enemy.map(e => ({ id: e.championId, cap: getChampionCapabilities(e.championId) }));

  const hasTank = allyCaps.some(a => a.cap.utility.inflatedResistancesTank);
  const hasEngage = allyCaps.some(a => a.cap.offensive.hasAOEInitiation || a.cap.crowdControl.hasHook || a.cap.crowdControl.hasKnockup);
  const hasHyperOrMultipleSquishies =
    allyCaps.some(a => !a.cap.isMelee && a.cap.offensive.isOnHitHypercarry) ||
    allyCaps.filter(a => !a.cap.isMelee && !a.cap.utility.inflatedResistancesTank && !isPeelerChampion(a.id)).length >= 2;
  const hasPeel = allyCaps.some(a => isPeelerChampion(a.id) || a.cap.crowdControl.hasDisengagePeel || a.cap.defensive.hasAllyRescue);

  if (hasHyperOrMultipleSquishies && !hasPeel && (role === 'SUPPORT' || role === 'JUNGLE' || role === 'TOP')) {
    addPool(contextPool(ctx, role, 'PEEL'), sizes.perContext);
  }
  if ((!hasTank || !hasEngage) && (role === 'TOP' || role === 'JUNGLE' || role === 'SUPPORT')) {
    addPool(contextPool(ctx, role, 'TANK_ENGAGE'), sizes.perContext);
  }
  if (role === 'JUNGLE' || allyCaps.some(a => a.r === 'JUNGLE')) {
    addPool(contextPool(ctx, role, 'CC_PRIO'), 2);
  }
  if (st.tempo.dominantWindow === 'LATE') {
    addPool(contextPool(ctx, role, 'WAVECLEAR'), 2);
  } else if (st.tempo.dominantWindow === 'EARLY') {
    addPool(contextPool(ctx, role, 'EARLY_CLOSE'), 2);
  }
  const enemyDashCount = enemyCaps.filter(e => e.cap.mobility.dashIntensity === 'HIGH' || e.cap.mobility.hasBlinks).length;
  const enemyTankCount = enemyCaps.filter(e => e.cap.utility.inflatedResistancesTank).length;
  if (enemyDashCount >= 1) {
    addPool(contextPool(ctx, role, 'ANTI_DASH'), 3);
  }
  if (enemyTankCount >= 2) {
    addPool(contextPool(ctx, role, 'SHRED'), 3);
  }

  return [...out];
}

/** Tabla de mejores opciones (ganancia rápida) por rol abierto de `side`, ordenada desc. */
export function optionTable(ctx: EvalContext, draft: DraftState, side: Side): OptionEntry[] {
  const k = `${draftKey(draft)}|${side}`;
  const hit = ctx.tableCache.get(k);
  if (hit) return hit;
  const needs = urgentNeedsOf(draft, side, ctx.roster);
  const taken = takenSet(draft);
  const entries: OptionEntry[] = [];
  for (const role of openRolesOf(draft, side)) {
    for (const id of shortlistFor(ctx, draft, side, role, needs, taken)) {
      entries.push({ id, role, q: quickGain(draft, side, id, role, needs) });
    }
  }
  entries.sort((a, b) => b.q - a.q || a.id.localeCompare(b.id));
  if (ctx.tableCache.size > 20000) ctx.tableCache.clear();
  ctx.tableCache.set(k, entries);
  return entries;
}

interface SimCoverage {
  tank: boolean;
  engage: boolean;
  magic: boolean;
  physical: boolean;
  rangedDps: boolean;
  peel: boolean;
}

function initialSimCoverage(draft: DraftState, side: Side): SimCoverage {
  const picks = filledPicks(draft, side);
  let tank = false, engage = false, magic = false, physical = false, rangedDps = false, peel = false;
  for (const p of picks) {
    const cap = getChampionCapabilities(p.championId!);
    if (cap.utility.inflatedResistancesTank) tank = true;
    if (cap.offensive.hasAOEInitiation || cap.crowdControl.hasHook || cap.crowdControl.hasKnockup) engage = true;
    if (cap.damageProfile.primaryStyle === 'MAGIC' || cap.damageProfile.primaryStyle === 'MIXED') magic = true;
    if (cap.damageProfile.primaryStyle === 'PHYSICAL' || cap.damageProfile.primaryStyle === 'MIXED') physical = true;
    if (!cap.isMelee && cap.attackRange >= 500 && (cap.offensive.isAutoAttackReliant || cap.offensive.isOnHitHypercarry)) rangedDps = true;
    if (isPeelerChampion(p.championId!) || cap.crowdControl.hasDisengagePeel || cap.defensive.hasAllyRescue) peel = true;
  }
  return { tank, engage, magic, physical, rangedDps, peel };
}

function simIncrementalDelta(id: string, cov: SimCoverage): number {
  const cap = getChampionCapabilities(id);
  let adj = 0;
  if (!cov.tank && cap.utility.inflatedResistancesTank) adj += 3;
  if (!cov.engage && (cap.offensive.hasAOEInitiation || cap.crowdControl.hasHook || cap.crowdControl.hasKnockup)) adj += 2;
  if (!cov.magic && (cap.damageProfile.primaryStyle === 'MAGIC' || cap.damageProfile.primaryStyle === 'MIXED')) adj += 3;
  if (!cov.physical && cap.damageProfile.primaryStyle === 'PHYSICAL') adj += 2.5;
  if (!cov.rangedDps && !cap.isMelee && cap.attackRange >= 500 && cap.offensive.isAutoAttackReliant) adj += 2.5;
  if (!cov.peel && (isPeelerChampion(id) || cap.crowdControl.hasDisengagePeel)) adj += 1.5;
  return adj;
}

function updateSimCoverage(id: string, cov: SimCoverage) {
  const cap = getChampionCapabilities(id);
  if (cap.utility.inflatedResistancesTank) cov.tank = true;
  if (cap.offensive.hasAOEInitiation || cap.crowdControl.hasHook || cap.crowdControl.hasKnockup) cov.engage = true;
  if (cap.damageProfile.primaryStyle === 'MAGIC' || cap.damageProfile.primaryStyle === 'MIXED') cov.magic = true;
  if (cap.damageProfile.primaryStyle === 'PHYSICAL' || cap.damageProfile.primaryStyle === 'MIXED') cov.physical = true;
  if (!cap.isMelee && cap.attackRange >= 500 && (cap.offensive.isAutoAttackReliant || cap.offensive.isOnHitHypercarry)) cov.rangedDps = true;
  if (isPeelerChampion(id) || cap.crowdControl.hasDisengagePeel || cap.defensive.hasAllyRescue) cov.peel = true;
}

/**
 * Simula, de forma greedy y determinista, los picks que quedan según DRAFT_ORDER:
 * en cada turno el lado toma la mejor opción disponible considerando las funciones
 * ya cubiertas en el draft real + los turnos previos de la propia simulación.
 */
export function simulatePotentials(
  ctx: EvalContext,
  draft: DraftState,
  exclude?: Set<string>
): Record<Side, number | null> {
  const idx = nextTurn(draft)?.index ?? DRAFT_ORDER.length;
  const turns = DRAFT_ORDER.slice(idx).filter(t => t.type === 'PICK');
  const tables: Record<Side, OptionEntry[]> = {
    BLUE: optionTable(ctx, draft, 'BLUE'),
    RED: optionTable(ctx, draft, 'RED'),
  };
  const open: Record<Side, Set<Role>> = {
    BLUE: new Set(openRolesOf(draft, 'BLUE')),
    RED: new Set(openRolesOf(draft, 'RED')),
  };
  const cov: Record<Side, SimCoverage> = {
    BLUE: initialSimCoverage(draft, 'BLUE'),
    RED: initialSimCoverage(draft, 'RED'),
  };
  const used = new Set<string>();
  if (exclude) exclude.forEach(id => used.add(norm(id)));
  const got: Record<Side, number[]> = { BLUE: [], RED: [] };
  for (const t of turns) {
    if (!open[t.side].size) continue;
    let bestEntry: OptionEntry | undefined;
    let bestScore = -Infinity;
    let inspected = 0;
    for (const e of tables[t.side]) {
      if (!open[t.side].has(e.role) || used.has(norm(e.id))) continue;
      const sc = e.q + simIncrementalDelta(e.id, cov[t.side]);
      if (sc > bestScore) {
        bestScore = sc;
        bestEntry = e;
      }
      if (++inspected >= 8) break;
    }
    if (bestEntry) {
      used.add(norm(bestEntry.id));
      open[t.side].delete(bestEntry.role);
      updateSimCoverage(bestEntry.id, cov[t.side]);
      got[t.side].push(bestEntry.q);
    } else {
      open[t.side].delete([...open[t.side]][0]);
      got[t.side].push(40);
    }
  }
  const mean = (a: number[]) => (a.length ? a.reduce((x, y) => x + y, 0) / a.length : null);
  return { BLUE: mean(got.BLUE), RED: mean(got.RED) };
}

/** Potencial medio del lado (ver simulatePotentials). null si no tiene picks pendientes. */
export function potentialOf(ctx: EvalContext, draft: DraftState, side: Side): number | null {
  return simulatePotentials(ctx, draft)[side];
}


/* ───────────────────── Evidencia mecánica (término único, sin doble conteo) ───────────────────── */

export interface MechanicalItem {
  id: string;
  headline: string;
  tier: number;
  /** Puntos de valor (en escala global) otorgados al lado que se beneficia */
  points: number;
  benefits: 'US' | 'THEM';
  champions: [string, string];
  why: string;
  unverified?: boolean;
}
export interface MechanicalAssessment {
  net: number;
  items: MechanicalItem[];
  /** Interacciones causales NO sumadas porque Composition Value ya contabiliza el mismo hecho (sin doble conteo). */
  alreadyInComposition?: { id: string; reason: string }[];
}

/**
 * Hechos que Composition Value ya cuenta en su ledger, por par de campeones:
 *  - ANTI_DASH: zona anti-desplazamiento contra un dasher (ANTI_DASH_* / DISPLACEMENT_RESETS_DASH_*).
 *  - WOMBO: cadena de iniciación + seguimiento en área (…WOMBO…).
 * El término mecánico solo aporta lo que Composition y Lane NO modelan (borde/perímetro, habilitación aérea, etc.).
 */
const COMP_CLAIM_KIND: Record<string, 'ANTI_DASH' | 'WOMBO'> = {
  INTERCEPTACION_DE_DESPLAZAMIENTO: 'ANTI_DASH',
  CADENA_DE_CONTROL: 'WOMBO',
};
const claimsCache = new Map<string, Set<string>>();
function compositionClaims(draft: DraftState): Set<string> {
  const blue = extractSideParticipants(draft, 'BLUE');
  const red = extractSideParticipants(draft, 'RED');
  const k = `${teamKey(blue)}|${teamKey(red)}`;
  const hit = claimsCache.get(k);
  if (hit) return hit;
  const out = new Set<string>();
  if (blue.length && red.length) {
    const r = evaluateCompositionValue({ allyTeam: blue, enemyTeam: red });
    for (const t of r.trace) {
      if (!t.accepted || !t.netShift) continue;
      const mech = [...(t.sourceMechanics || []), ...(t.targetMechanics || [])];
      const kind = /ANTI_DASH|DISPLACEMENT_RESETS_DASH|DISPLACEMENT_RESETS_DIVER/.test(t.mechanicalEventId) || mech.includes('createsAntiDashZone')
        ? 'ANTI_DASH' : /WOMBO/.test(t.mechanicalEventId) ? 'WOMBO' : null;
      if (!kind) continue;
      for (const a of t.sourceChampions) for (const b of t.targetChampions) {
        const [x, y] = [norm(a), norm(b)].sort();
        out.add(`${kind}|${x}|${y}`);
      }
    }
  }
  if (claimsCache.size > 2000) claimsCache.clear();
  claimsCache.set(k, out);
  return out;
}


export interface MechanicalContext {
  allyCount: number;
  enemyCount: number;
  enemyOpenRolesCount: number;
  enemyUnconfirmedRolesCount: number;
  beneficiaryTempo?: 'EARLY' | 'MID' | 'LATE' | 'BALANCED' | 'UNRESOLVED';
  beneficiaryContradictions?: string[];
  enemyBacklineAccess?: 'HIGH' | 'MODERATE' | 'LOW' | 'UNRESOLVED';
  enemyDashChampionsCount?: number;
  sameConfirmedLane?: boolean;
  boardCounterTools?: string[];
  alternativeRedundancyFactor?: number;
}

const MECH_CAP = 3;                 // tope absoluto del término neto (puntos globales)
const MECH_DIMINISH = [1, 0.5, 0.25]; // valor estratégico ≠ cantidad: solo cuentan las 3 mejores por lado, con rendimientos decrecientes
const mechCache = new Map<string, MechanicalAssessment>();

const CC_CONTESTABLE_KINDS = new Set([
  'HABILITACION_AEREA',
  'DESPLAZAMIENTO_A_BORDE',
  'ESTAMPA_EN_TERRENO',
  'ZONA_Y_PERIMETRO',
  'CADENA_DE_CONTROL',
]);

function detectBoardCounterTools(i: CausalInteraction, opposingIds: string[]): string[] {
  const tools: string[] = [];
  if (CC_CONTESTABLE_KINDS.has(i.kind)) {
    for (const opp of opposingIds) {
      const cap = getChampionCapabilities(opp);
      const models = getAbilityModels(opp);
      if (models.some(m => m.ccGuard?.mode === 'SPELL_SHIELD') || cap.defensive.hasSpellShield) {
        tools.push(`${opp} (escudo de hechizos)`);
      } else if (cap.defensive.hasAllyRescue || cap.defensive.hasCCImmunity || models.some(m => m.ccGuard?.mode === 'CLEANSE' || m.ccGuard?.mode === 'IMMUNE')) {
        tools.push(`${opp} (inmunidad/limpieza)`);
      }
      if (tools.length >= 2) break;
    }
  } else if (i.kind === 'INTERCEPTACION_DE_DESPLAZAMIENTO' || i.kind === 'CASTIGO_DE_CRUCE') {
    const capB = getChampionCapabilities(i.championB);
    const modelsB = getAbilityModels(i.championB);
    if (capB.mobility.hasBlinks) {
      tools.push(`${i.championB} (blink)`);
    } else if (modelsB.some(m => m.ccGuard?.mode === 'UNSTOPPABLE') || capB.defensive.hasCCImmunity) {
      tools.push(`${i.championB} (imparable)`);
    }
  } else if (i.kind === 'PARADA_DE_CONTROL') {
    let hardCcAbilities = 0;
    for (const opp of opposingIds) {
      for (const m of getAbilityModels(opp)) {
        if (m.key !== 'P' && m.hardCc.length > 0) hardCcAbilities++;
      }
    }
    if (hardCcAbilities >= 2) {
      tools.push('múltiples controles duros en tablero');
    }
  }
  return tools;
}

/**
 * Peso causal de una interacción mecánica.
 * Solo participan niveles 1-3 con evidencia trazable (las hipótesis y la información insuficiente valen 0).
 * Ningún factor aplica bonificaciones automáticas (todos los moduladores son <= 1.0).
 */
export function mechanicalPoints(
  i: CausalInteraction,
  rolesConfirmed: boolean,
  ctx?: MechanicalContext
): { points: number; why: string; unverified: boolean } {
  if (i.tier >= 4) return { points: 0, why: 'hipótesis o incompatible: no aporta ventaja', unverified: true };
  if (i.sources.length === 0 && i.layer !== 'MECANICA_CONFIRMADA') {
    return { points: 0, why: 'sin evidencia verificable en fuentes: excluida', unverified: true };
  }

  const pBase = i.tier === 1 ? 0.9 : i.tier === 2 ? 0.5 : 0.2;
  const pDiff = i.difficulty === 3 ? 1.6 : i.difficulty === 2 ? 1.15 : 1;
  const p = pBase / pDiff;

  // 1. Nivel de evidencia y condiciones de ejecución
  const hasPending = i.sources.some(f => f.validation === 'NO_VERIFICADO' && f.source !== 'ENRIQUECIMIENTO_MANUAL');
  const hasManualUnverified = i.sources.some(f => f.validation === 'NO_VERIFICADO' && f.source === 'ENRIQUECIMIENTO_MANUAL');
  const hasLowConf = i.sources.some(f => f.confidence === 'BAJA');
  const unverified = hasPending || hasManualUnverified;
  const evidF = hasPending ? 0.55 : hasManualUnverified ? 0.8 : hasLowConf ? 0.75 : 1;

  const execText = `${i.preconditions.join(' ')} ${i.executability?.success ?? ''} ${i.executability?.avoidability ?? ''}`;
  const execIncomplete = /sin datos|no está en los datos|falta confirmar/i.test(execText) || i.limitations.some(l => /no demuestra|sin datos/i.test(l));
  const condF = execIncomplete ? 0.75 : 1;

  // 2. Roles confirmados y roles todavía desconocidos
  const roleF = rolesConfirmed ? 1 : 0.5;
  const unknownEnemyF = ctx && rolesConfirmed && i.relation === 'ENEMY' && ctx.enemyUnconfirmedRolesCount >= 2 ? 0.85 : 1;

  // 3. Contrajuego disponible (estático + herramientas concretas del tablero rival)
  const baseCounter = 1 - 0.08 * Math.min(3, i.responses.length);
  const boardTools = ctx?.boardCounterTools ?? [];
  const boardCounterF = boardTools.length ? Math.max(0.65, 1 - 0.15 * Math.min(2, boardTools.length)) : 1;
  const counter = baseCounter * boardCounterF;

  // 4. Fase de partida y ventana temporal de relevancia
  const usesUlt = /\(R\)/.test(i.abilityA) || /\(R\)/.test(i.abilityB);
  let phaseF = 1;
  let phaseNote = '';
  if (ctx) {
    if (usesUlt) {
      if (ctx.allyCount + ctx.enemyCount < 4) {
        phaseF = 0.9;
        phaseNote = ', ventana (R) en draft temprano ×0.9';
      } else if (ctx.beneficiaryTempo === 'EARLY') {
        phaseF = 0.9;
        phaseNote = ', ventana tardía (R) en comp. EARLY ×0.9';
      }
    } else if (i.relation === 'ENEMY' && rolesConfirmed && ctx.sameConfirmedLane === false) {
      phaseF = 0.85;
      phaseNote = ', carriles distintos (post-línea) ×0.85';
    }
  }

  // 5. Disponibilidad de alternativas estratégicas (redundancia en tablero + slots abiertos rivales)
  const openAltF = ctx && ctx.enemyOpenRolesCount >= 3 ? 0.85 : 1;
  const redundancyF = ctx?.alternativeRedundancyFactor ?? 1;
  const altF = openAltF * redundancyF;

  // 6. Relevancia real de la interacción para la composición actual
  let relF = 1;
  let relNote = '';
  if (ctx) {
    if (i.relation === 'ALLY') {
      if (ctx.allyCount < 2) {
        relF = 0;
        relNote = ', menos de 2 aliados';
      } else if ((ctx.beneficiaryContradictions?.length ?? 0) > 0) {
        relF = 0.85;
        relNote = ', contradicción estratégica ×0.85';
      } else if (ctx.beneficiaryTempo === 'UNRESOLVED' && ctx.allyCount <= 2) {
        relF = 0.9;
        relNote = ', comp. aún incompleta ×0.9';
      }
    } else if (
      (i.kind === 'INTERCEPTACION_DE_DESPLAZAMIENTO' || i.kind === 'CASTIGO_DE_CRUCE') &&
      ctx.enemyBacklineAccess === 'LOW' &&
      (ctx.enemyDashChampionsCount ?? 0) <= 1
    ) {
      relF = 0.7;
      relNote = ', baja dependencia rival de dive/dash ×0.7';
    }
  }

  let pts = 2.0 * (i.importance / 3) * p * evidF * condF * roleF * unknownEnemyF * counter * phaseF * altF * relF;
  if (i.tier === 3) pts = Math.min(pts, 0.3);

  const mods: string[] = [
    `nivel ${i.tier}`,
    `P(condiciones)≈${Math.round(p * 100)}%`,
    `importancia ${i.importance}/3`,
    `contrajuego −${Math.round((1 - baseCounter) * 100)}%`,
  ];
  if (hasPending) mods.push('pendiente verificación ×0.55');
  else if (hasManualUnverified) mods.push('anotación manual ×0.8');
  else if (hasLowConf) mods.push('evidencia baja ×0.75');
  if (execIncomplete) mods.push('condición incompleta ×0.75');
  if (!rolesConfirmed) mods.push('roles sin confirmar ×0.5');
  else if (unknownEnemyF < 1) mods.push('roles rivales ambiguos ×0.85');
  if (boardTools.length) mods.push(`contrajuego en tablero [${boardTools.join(', ')}] ×${boardCounterF.toFixed(2)}`);
  if (phaseNote) mods.push(phaseNote.slice(2));
  if (openAltF < 1) mods.push('rival con ≥3 picks abiertos ×0.85');
  if (redundancyF < 1) mods.push(`alternativa ya presente en tablero ×${redundancyF}`);
  if (relNote) mods.push(relNote.slice(2));

  return { points: +pts.toFixed(3), why: mods.join(', '), unverified };
}

function redundancyKey(i: CausalInteraction): string {
  if (i.relation === 'ALLY') {
    if (i.kind === 'HABILITACION_AEREA') return `ALLY:${norm(i.championA)}:HABILITACION_AEREA`;
    if (i.kind === 'DESPLAZAMIENTO_A_BORDE') return `ALLY:${norm(i.championB)}:DESPLAZAMIENTO_A_BORDE`;
    return `ALLY:${i.kind}:${[norm(i.championA), norm(i.championB)].sort().join('~')}`;
  }
  return `ENEMY:${norm(i.championB)}:${i.kind}`;
}

export function mechanicalAssessment(draft: DraftState, perspective: Side): MechanicalAssessment {
  const other: Side = perspective === 'BLUE' ? 'RED' : 'BLUE';
  const blueSlots = filledPicks(draft, 'BLUE');
  const redSlots = filledPicks(draft, 'RED');
  const keySide = (slots: typeof blueSlots) =>
    slots.map(p => `${norm(p.championId!)}@${p.role}${p.isAssigned === false ? '?' : ''}`).sort().join(',');
  const key = `${perspective}|${keySide(blueSlots)}|${keySide(redSlots)}`;
  const hit = mechCache.get(key);
  if (hit) return hit;

  const confirmed = new Map<string, boolean>();
  const roleOf = new Map<string, Role>();
  for (const p of [...blueSlots, ...redSlots]) {
    confirmed.set(norm(p.championId!), p.isAssigned !== false);
    if (p.role) roleOf.set(norm(p.championId!), p.role as Role);
  }

  const claims = compositionClaims(draft);
  const alreadyAll: { id: string; reason: string }[] = [];
  const scoreSide = (beneficiarySide: Side, opposingSide: Side): Omit<MechanicalItem, 'benefits'>[] => {
    const mine = beneficiarySide === 'BLUE' ? blueSlots : redSlots;
    const theirs = opposingSide === 'BLUE' ? blueSlots : redSlots;
    if (mine.length === 0) return [];
    const mineIds = mine.map(p => p.championId!);
    const theirIds = theirs.map(p => p.championId!);
    const mineSet = new Set(mineIds.map(norm));

    const allyParticipants = extractSideParticipants(draft, beneficiarySide);
    const enemyParticipants = extractSideParticipants(draft, opposingSide);
    const allyState = teamStrategicCached(allyParticipants, enemyParticipants, beneficiarySide);
    const enemyState = teamStrategicCached(enemyParticipants, allyParticipants, opposingSide);

    const enemyUnconfirmedRolesCount = theirs.filter(p => p.isAssigned === false).length;
    const enemyOpenRolesCount = Math.max(0, 5 - theirs.length);
    const enemyDashChampionsCount = theirIds.filter(id => getChampionCapabilities(id).mobility.hasDashes).length;

    const scan = scanBoardInteractions(mineIds, theirIds, { max: 200 });
    const candidates = scan.relevant.filter(i => i.relation === 'ALLY' || mineSet.has(norm(i.championA)));

    // Deduplicar por id y ordenar primero por fuerza base para detectar redundancia respecto a la mejor alternativa en tablero
    const dedup = new Map<string, CausalInteraction>();
    for (const i of candidates) if (!dedup.has(i.id)) dedup.set(i.id, i);

    const alreadyCounted: { id: string; reason: string }[] = [];
    const preScored = [...dedup.values()].filter(i => {
      const kind = COMP_CLAIM_KIND[i.kind];
      if (!kind) return true;
      const [x, y] = [norm(i.championA), norm(i.championB)].sort();
      if (claims.has(`${kind}|${x}|${y}`)) {
        alreadyCounted.push({ id: i.id, reason: `Composition Value ya contabiliza este hecho (${kind}) para ${i.championA}/${i.championB}: no se suma de nuevo.` });
        return false;
      }
      return true;
    }).map(i => {
      const rc = (confirmed.get(norm(i.championA)) ?? false) && (confirmed.get(norm(i.championB)) ?? false);
      const roleA = roleOf.get(norm(i.championA));
      const roleB = roleOf.get(norm(i.championB));
      const sameConfirmedLane = rc && roleA && roleB ? roleA === roleB : undefined;
      const boardCounterTools = detectBoardCounterTools(i, theirIds);
      const baseCtx: MechanicalContext = {
        allyCount: mine.length,
        enemyCount: theirs.length,
        enemyOpenRolesCount,
        enemyUnconfirmedRolesCount,
        beneficiaryTempo: allyState.tempo.dominantWindow,
        beneficiaryContradictions: allyState.identity.contradictions,
        enemyBacklineAccess: enemyState.accessAndControl.backlineAccessRating,
        enemyDashChampionsCount,
        sameConfirmedLane,
        boardCounterTools,
      };
      const base = mechanicalPoints(i, rc, baseCtx);
      return { i, rc, baseCtx, basePts: base.points };
    }).filter(x => x.basePts > 0)
      .sort((a, b) => b.basePts - a.basePts || a.i.id.localeCompare(b.i.id));

    const seenRedundancy = new Set<string>();
    const outItems: Omit<MechanicalItem, 'benefits'>[] = [];
    for (const entry of preScored) {
      const rKey = redundancyKey(entry.i);
      const redundant = seenRedundancy.has(rKey);
      seenRedundancy.add(rKey);
      const finalCtx: MechanicalContext = {
        ...entry.baseCtx,
        alternativeRedundancyFactor: redundant ? 0.55 : 1,
      };
      const { points, why, unverified } = mechanicalPoints(entry.i, entry.rc, finalCtx);
      if (points > 0) {
        outItems.push({
          id: entry.i.id,
          headline: entry.i.headline,
          tier: entry.i.tier,
          points,
          champions: [entry.i.championA, entry.i.championB],
          why,
          unverified,
        });
      }
    }
    alreadyAll.push(...alreadyCounted);
    return outItems.sort((a, b) => b.points - a.points || a.id.localeCompare(b.id)).slice(0, 3);
  };

  // Cálculo simétrico: garantiza suma cero net(BLUE) + net(RED) === 0
  const usRaw = scoreSide(perspective, other);
  const themRaw = scoreSide(other, perspective);
  const us: MechanicalItem[] = usRaw.map(x => ({ ...x, benefits: 'US' }));
  const them: MechanicalItem[] = themRaw.map(x => ({ ...x, benefits: 'THEM' }));
  const sum = (arr: MechanicalItem[]) => arr.reduce((t, x, k) => t + x.points * MECH_DIMINISH[k], 0);
  const net = Math.max(-MECH_CAP, Math.min(MECH_CAP, sum(us) - sum(them)));
  const out = { net: +net.toFixed(3), items: [...us, ...them], alreadyInComposition: alreadyAll };
  boundedSet(mechCache, key, out);
  return out;
}

/* ───────────────────── Valor de estado ───────────────────── */

export function stateValue(ctx: EvalContext, draft: DraftState, perspective: Side): number {
  const key = `${draftKey(draft)}|${perspective}`;
  const hit = ctx.valueCache.get(key);
  if (hit !== undefined) {
    ctx.stats.cacheHits++;
    return hit;
  }
  ctx.stats.evaluations++;
  const other: Side = perspective === 'BLUE' ? 'RED' : 'BLUE';
  const real = realizedValue(draft, perspective);
  const pots = simulatePotentials(ctx, draft);
  const potP = pots[perspective];
  const potO = pots[other];
  const f = (openRolesOf(draft, perspective).length + openRolesOf(draft, other).length) / 10;
  const term = potP !== null && potO !== null ? POTENTIAL_WEIGHT * f * (potP - potO) : 0;
  // Evidencia mecánica: término único y acotado, aparte de línea/composición (no se duplica en Lane ni Composition).
  const mech = mechanicalAssessment(draft, perspective).net;
  const v = Math.max(0, Math.min(100, real.overall + term + mech));
  if (ctx.valueCache.size > 40000) ctx.valueCache.clear();
  ctx.valueCache.set(key, v);
  return v;
}
