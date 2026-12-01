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

import { ladderMatchupAdjustment, ladderPriority } from '../../utils/ladderMeta';
import { proChampion, proFirstRotationBaseline, proLaneMatchup, proPriority, proRoleShare, proSupportGivenAdc } from '../../utils/proMeta';
import { Champion, DraftState, DRAFT_ORDER, Role, Side } from '../../types';
import { computeOverallValue } from '../../types/draftEvidence';
import { OFFICIAL_173_CHAMPIONS } from '../../utils/officialChampionsData';
import { ALL_ROLES, getChampionRoleProfile, getRoleViabilityAssessment } from '../../utils/championRoles';
import { getChampionCapabilities } from '../../utils/championCapabilities';
import { getAbilityEffectProfile } from '../../utils/abilityEffectProfiles';
import { getChampionLaneProfile } from '../../utils/championLaneProfiles';
import { calculateLaneValue } from '../../utils/laneValueEngine';
import { assessCarryProtection, evaluateCompositionValue, evaluateParticipants, hasHardCcUlt, isMeleeTfOf, ratingToLevel, TeamCompositionParticipant, type EvaluatedParticipant } from '../../utils/compositionValueEngine';
import { isGeneralizedSplitPusher, isPeelerChampion } from '../../utils/relationshipEngine';
import { calculateDeterministicBlindPickLaneValue } from '../../utils/draftEvidenceBuilder';
import { computeTeamStrategicState, extractSideParticipants } from '../strategicStateEngine';
import { getAbilityModels, scanBoardInteractions, type CausalInteraction } from '../interactions';
import {
  evaluateChampionDraftPriority,
  evaluateEmpiricalMatchup,
  evaluateTeamEmpiricalSynergies,
  getActiveEvidenceContextInfo,
  registerEvidenceCacheReset,
} from '../evidence/statisticalEvidenceEngine';
import {
  buildHolisticProfile,
  computePickNeedFulfillmentScore,
  type HolisticCompositionProfile,
} from '../composition/compInteractionEngine';
import { applyAction, championName, draftKey, filledPicks, getSideRoleConstraintMap, nextTurn, norm, openRolesOf, picksOf, takenSet } from './draftModel';
import type { SandboxDecisionContext } from '../../teamPrep/types';
import type { CandidateOutcome } from './types';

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
const empiricalLaneShiftCache = new Map<string, number>();
const compShiftCache = new Map<string, number>();
const holisticBeforeCache = new Map<string, { before: HolisticCompositionProfile; evAlly: EvaluatedParticipant[]; evEnemy: EvaluatedParticipant[] }>();
const orderingPriorityCache = new Map<string, number>();
const blindScoreCache = new Map<string, number>();
const staticScoreCache = new Map<string, number | null>();

function boundedSet<K, V>(m: Map<K, V>, k: K, v: V) {
  if (m.has(k)) {
    m.delete(k);
  } else if (m.size >= MAX_CACHE) {
    // Evicción parcial de las entradas más antiguas (20%) para evitar picos de latencia por clear() total
    const evictCount = Math.floor(MAX_CACHE * 0.2);
    let i = 0;
    for (const oldKey of m.keys()) {
      m.delete(oldKey);
      if (++i >= evictCount) break;
    }
  }
  m.set(k, v);
}

export function clearPureCaches() {
  [
    mechCache, strategicCache, compCache, laneCache, needsCache, quickCache,
    counterCache, staticRankCache, needPoolCache, contextPoolCache, contextFitCache, claimsCache, hiddenDuoCache,
    structuralPriorityCache, empiricalLaneShiftCache, compShiftCache, holisticBeforeCache, orderingPriorityCache,
    blindScoreCache, staticScoreCache,
  ].forEach(m => m.clear());
}

registerEvidenceCacheReset(clearPureCaches);

const teamKey = (t: TeamCompositionParticipant[]) =>
  t.map(p => `${norm(p.championId)}@${p.role}${p.roleConfirmed === false ? '?' : ''}`).sort().join(',');

/* ───────────────────── Valor realizado + roles no confirmados ───────────────────── */

/** Hipótesis ponderadas sobre el integrante rival aún oculto del dúo de bot lane. */
export interface HiddenBotLane {
  /** Rol rival que todavía no se reveló. */
  missingRole: 'ADC' | 'SUPPORT';
  /** Valor de línea del ADC sin el efecto del dúo (esperado según las hipótesis). */
  soloLane: number;
  /** Valor esperado del dúo completo contra las hipótesis. */
  duoLane: number;
  /** Rango (máx − mín) del valor de línea entre hipótesis con peso relevante: incertidumbre real. */
  spread: number;
  laneLow: number;
  laneHigh: number;
  /** Cambio del valor global (lane+comp) entre el percentil 10 y el 90 de las hipótesis; se completa en realizedValue. */
  overallSpread?: number;
  hypotheses: { id: string; weight: number; lane: number }[];
}

export interface RealizedValue {
  lane: number;
  comp: number;
  overall: number;
  lanePairs: number;
  /** Presente cuando el dúo propio está completo y un integrante rival del dúo sigue oculto. */
  botHidden?: HiddenBotLane;
}

function laneValueCached(a: string, role: Role, o: string, aPartner?: string, oPartner?: string): number {
  const k = `${norm(a)}@${role}|${norm(o)}|${norm(aPartner)}|${norm(oPartner)}`;
  const hit = laneCache.get(k);
  if (hit !== undefined) return hit;
  const v = calculateLaneValue({
    ally: { championId: a, role },
    opponent: { championId: o, role },
    allySupport: role === 'ADC' && aPartner ? { championId: aPartner, role: 'SUPPORT' } : undefined,
    opponentSupport: role === 'ADC' && oPartner ? { championId: oPartner, role: 'SUPPORT' } : undefined,
    allyAdc: role === 'SUPPORT' && aPartner ? { championId: aPartner, role: 'ADC' } : undefined,
    opponentAdc: role === 'SUPPORT' && oPartner ? { championId: oPartner, role: 'ADC' } : undefined,
  }).laneValue;
  boundedSet(laneCache, k, v);
  return v;
}


const hiddenDuoCache = new Map<string, HiddenBotLane | null>();
const hypothesisPools = new Map<Role, string[]>();

/** Campeones con rol principal `role` y viabilidad real en él (hipótesis razonables, sin tasas de elección). */
function hypothesisPoolFor(role: Role): string[] {
  const hit = hypothesisPools.get(role);
  if (hit) return hit;
  const out: string[] = [];
  for (const c of OFFICIAL_173_CHAMPIONS) {
    if (getChampionRoleProfile(c.id).primaryRole !== role) continue;
    const tier = getRoleViabilityAssessment(c.id, role, c.tags).tier;
    if (tier === 'NON_VIABLE' || tier === 'OFF_META_PLAYABLE' || tier === 'STRUCTURALLY_COSTLY') continue;
    out.push(c.id);
  }
  out.sort();
  hypothesisPools.set(role, out);
  return out;
}

/**
 * Valor esperado del dúo de bot lane cuando uno de los dos integrantes rivales sigue oculto.
 * No finge conocer su identidad: pondera hipótesis (campeones viables del rol, sin bans/picks) con un prior
 * de rival racional (prefiere dúos que le sean favorables, con temperatura alta para no colapsar al peor caso).
 * La diferencia entre `duoLane` y `soloLane` es el valor que aporta el dúo; `spread` mide cuánto cambia el
 * resultado según la identidad oculta (insumo directo de la confianza).
 */
export function hiddenDuoLane(draft: DraftState, side: Side, ourAdc: string, ourSup: string): HiddenBotLane | null {
  const enemy: Side = side === 'BLUE' ? 'RED' : 'BLUE';
  const conf = (r: Role) => filledPicks(draft, enemy).find(p => p.role === r && p.isAssigned !== false)?.championId;
  const eAdc = conf('ADC'), eSup = conf('SUPPORT');
  if (Boolean(eAdc) === Boolean(eSup)) return null; // ambos conocidos (dúo completo) o ambos ocultos (sin ancla)
  const missingRole: 'ADC' | 'SUPPORT' = eAdc ? 'SUPPORT' : 'ADC';
  // si hay picks rivales sin confirmar que pueden caer ahí, ya existe un tratamiento probabilístico propio
  if (unconfirmedEnemyCandidatesAt(draft, side, missingRole).length) return null;

  const taken = takenSet(draft);
  const pool = hypothesisPoolFor(missingRole).filter(id => !taken.has(norm(id)));
  if (!pool.length) return null;
  const k = `${norm(ourAdc)}|${norm(ourSup)}|${norm(eAdc)}|${norm(eSup)}|${pool.length}|${pool.join(',')}|pro`;
  const hit = hiddenDuoCache.get(k);
  if (hit !== undefined) return hit;

  const rows = pool.map(id => {
    const lane = missingRole === 'SUPPORT'
      ? laneValueCached(ourAdc, 'ADC', eAdc!, ourSup, id)
      : laneValueCached(ourAdc, 'ADC', id, ourSup, eSup!);
    const solo = missingRole === 'SUPPORT'
      ? laneValueCached(ourAdc, 'ADC', eAdc!)
      : laneValueCached(ourAdc, 'ADC', id);
    return { id, lane, solo };
  });
  // prior uniforme (50%) + rival racional (50%): prefiere dúos que le sean favorables, sin colapsar al peor caso
  const raw = rows.map(r => Math.exp(-(r.lane - 50) / 12));
  const tot = raw.reduce((x, y) => x + y, 0);
  const n = rows.length;
  // prior de qué Support acompaña a ese ADC en competitivo (si hay muestra); sino uniforme
  const proSup = missingRole === 'SUPPORT' && eAdc ? proSupportGivenAdc(eAdc) : null;
  let proSupMap: Map<string, number> | null = null;
  if (proSup) {
    proSupMap = new Map();
    for (const x of proSup) proSupMap.set(norm(x.id), x.p);
  }
  const priorRaw = proSupMap ? rows.map(r => 0.02 + (proSupMap!.get(norm(r.id)) ?? 0)) : null;
  const priorTot = priorRaw ? priorRaw.reduce((x, y) => x + y, 0) : 0;
  const prior = priorRaw ? priorRaw.map(v => 0.65 * (v / priorTot) + 0.35 / n) : null;
  const hypotheses = rows.map((r, i) => ({
    id: r.id,
    weight: 0.5 * (prior ? prior[i] : 1 / n) + 0.5 * (raw[i] / tot),
    lane: r.lane,
  }));
  const duoLane = hypotheses.reduce((x, h) => x + h.weight * h.lane, 0);
  const soloLane = rows.reduce((x, r, i) => x + hypotheses[i].weight * r.solo, 0);
  // dispersión robusta: rango entre los percentiles ponderados 10 y 90 del valor de línea
  const byLane = [...hypotheses].sort((x, y) => x.lane - y.lane);
  const quant = (q: number) => { let c = 0; for (const h of byLane) { c += h.weight; if (c >= q) return h.lane; } return byLane[byLane.length - 1].lane; };
  const spread = quant(0.9) - quant(0.1);
  const out: HiddenBotLane = { missingRole, soloLane, duoLane, spread, laneLow: quant(0.1), laneHigh: quant(0.9), hypotheses: [...hypotheses].sort((x, y) => y.weight - x.weight) };
  boundedSet(hiddenDuoCache, k, out);
  return out;
}

function confirmedBotPartners(
  draft: DraftState,
  side: Side,
  role: Role
): { allyPartner?: string; oppPartner?: string } {
  if (role !== 'ADC' && role !== 'SUPPORT') return {};
  const partnerRole: Role = role === 'ADC' ? 'SUPPORT' : 'ADC';
  const enemy: Side = side === 'BLUE' ? 'RED' : 'BLUE';
  const aP = filledPicks(draft, side).find(p => p.role === partnerRole && p.isAssigned !== false)?.championId;
  const oP = filledPicks(draft, enemy).find(p => p.role === partnerRole && p.isAssigned !== false)?.championId;
  return aP && oP ? { allyPartner: aP, oppPartner: oP } : {};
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

  const constraintMap = getSideRoleConstraintMap(enemyFilled);
  const raw: { championId: string; w: number; isDetermined: boolean }[] = [];
  for (const p of unconfirmed) {
    const prof = getChampionRoleProfile(p.championId!);
    const constrained = constraintMap.get(norm(p.championId))?.possibleRoles;
    const candidates = (constrained && constrained.length
      ? constrained
      : (p.typicalRoles?.length ? p.typicalRoles : prof.plausibleRoles)
    ).filter(r => availableRolesForFlex.includes(r));
    const pool = candidates.length ? candidates : prof.plausibleRoles;
    if (!pool.includes(role)) continue;
    // P(rol | campeón): cuota real en competitivo (con muestra mínima) mezclada con un prior uniforme; sin datos, uniforme.
    const shares = pool.map(r => proRoleShare(p.championId!, r)?.share);
    let w = 1 / Math.max(1, pool.length);
    if (pool.length > 1 && shares.every(x => x !== undefined)) {
      const tot = (shares as number[]).reduce((a, b) => a + b, 0);
      if (tot > 0) w = 0.75 * ((shares[pool.indexOf(role)] as number) / tot) + 0.25 / pool.length;
    }
    raw.push({ championId: p.championId!, w, isDetermined: pool.length === 1 && pool[0] === role });
  }
  if (!raw.length) return [];

  const sumW = raw.reduce((s, x) => s + x.w, 0);
  // Si solo 1 campeón sin confirmar queda unívocamente determinado para este rol tras propagación, su peso es ~0.92;
  // si hay ambigüedad multi-rol real, se pondera con descuento de incertidumbre (<=0.70).
  const totalCap = raw.length === 1 && (raw[0].isDetermined || raw[0].w >= 0.99) ? 0.92 : Math.min(0.70, sumW);
  const scale = sumW > 0 ? totalCap / sumW : 0;
  return raw.map(x => ({ championId: x.championId, weight: x.w * scale }));
}

/** Ajuste acotado (±1.5) de seguridad a ciegas por evidencia pro: lo que los equipos se animan a elegir en la primera rotación. */
function proBlindSafetyShift(champId: string): number {
  const c = proChampion(champId);
  if (!c || c.effectiveGames < 15 || c.firstRotationShare === null) return 0;
  return Math.max(-1.5, Math.min(1.5, (c.firstRotationShare - proFirstRotationBaseline()) * 6));
}

function calibratedBlindScore(champId: string, role: Role): number {
  const k = `${norm(champId)}@${role}`;
  const hit = blindScoreCache.get(k);
  if (hit !== undefined) return hit;
  const raw = calculateDeterministicBlindPickLaneValue(champId, role, getChampionCapabilities(champId)).score + proBlindSafetyShift(champId);
  // BlindPick scores range ~35-78 around 62; map gently onto the 50-centered matchup scale (40..53.5)
  // so real confirmed counters (58..63) properly outrank unopposed blind picks.
  const out = Math.max(40, Math.min(53.5, 49 + (raw - 62) * 0.25));
  blindScoreCache.set(k, out);
  return out;
}

function expectedLaneVsBoard(draft: DraftState, side: Side, champId: string, role: Role): { lane: number; knownSource: 'CONFIRMED' | 'INFERRED' | 'BLIND' } {
  const opp = confirmedOpponentAt(draft, side, role);
  const { allyPartner, oppPartner } = confirmedBotPartners(draft, side, role);
  if (role === 'ADC' || role === 'SUPPORT') {
    const partner = filledPicks(draft, side).find(p => p.role === (role === 'ADC' ? 'SUPPORT' : 'ADC') && p.isAssigned !== false)?.championId;
    if (partner) {
      const hd = hiddenDuoLane(draft, side, role === 'ADC' ? champId : partner, role === 'ADC' ? partner : champId);
      if (hd) return { lane: hd.duoLane, knownSource: 'INFERRED' };
    }
  }
  if (opp) {
    return { lane: laneValueCached(champId, role, opp, allyPartner, oppPartner) + empiricalLaneShift(role, champId, opp), knownSource: 'CONFIRMED' };
  }
  const blind = calibratedBlindScore(champId, role);
  const unconf = unconfirmedEnemyCandidatesAt(draft, side, role);
  if (!unconf.length) return { lane: blind, knownSource: 'BLIND' };

  let totalW = 0;
  let weightedOppLane = 0;
  for (const u of unconf) {
    weightedOppLane += u.weight * (laneValueCached(champId, role, u.championId, allyPartner, oppPartner) + empiricalLaneShift(role, champId, u.championId));
    totalW += u.weight;
  }
  const blended = weightedOppLane + Math.max(0, 1 - totalW) * blind;
  return { lane: blended, knownSource: 'INFERRED' };
}

/**
 * Ajuste acotado y antisimétrico por evidencia estadística real del matchup directo:
 *  - Usa parche 26.23 verificado (con baseline-subtraction + IC Wilson + tamaño mínimo) cuando está disponible.
 *  - Rechaza automáticamente parches viejos/mezclados (p. ej. 26.22).
 *  - Evita doble conteo contra `ladderMatchupAdjustment` cuando SoloQ está en fallback sin etiqueta de parche.
 */
export function empiricalLaneShift(role: Role, a: string, e: string): number {
  const k = `${role}|${norm(a)}|${norm(e)}`;
  const hit = empiricalLaneShiftCache.get(k);
  if (hit !== undefined) return hit;

  const ev = evaluateEmpiricalMatchup(role, a, e);
  const staticAdj = ladderMatchupAdjustment(role, a, e)?.delta ?? 0;
  let out = 0;
  if (ev.patchStatus === 'STRICT_PATCH_26_23' || ev.patchStatus === 'PARTITIONED_PATCH_26_23') {
    out = Math.max(-3.5, Math.min(3.5, ev.laneShift - staticAdj * 0.5));
  } else if (ev.source === 'PRO_PRIOR') {
    const pm = proLaneMatchup(role, a, e);
    out = pm ? Math.max(-2, Math.min(2, pm.edge * 30)) : ev.laneShift;
  } else if (ev.patchStatus === 'UNVERIFIED_PATCH_FALLBACK') {
    const pm = proLaneMatchup(role, a, e);
    out = pm ? Math.max(-2, Math.min(2, pm.edge * 30)) : 0;
  }
  boundedSet(empiricalLaneShiftCache, k, out);
  return out;
}
function empiricalDuoShift(aAdc: string, aSup: string, eAdc: string, eSup: string): number {
  const syn = evaluateTeamEmpiricalSynergies(
    [
      { championId: aAdc, role: 'ADC', roleConfirmed: true },
      { championId: aSup, role: 'SUPPORT', roleConfirmed: true },
    ],
    [
      { championId: eAdc, role: 'ADC', roleConfirmed: true },
      { championId: eSup, role: 'SUPPORT', roleConfirmed: true },
    ]
  );
  // Solo aplica comparación simétrica de bot lane cuando hay señal neta respaldada
  return Math.max(-2, Math.min(2, syn.netShift));
}

/**
 * Evidencia estadística real sobre sinergias de equipo (canales separados ADC+SUP, JG+MID, TOP+JG, JG+SUP)
 * y winrates contraídos en el parche 26.23 (con fallback pro conservador si no hay datos de parche).
 * Simétrica por diseño: mirror(A, A) === 0 y shift(A, B) === -shift(B, A).
 */
function proCompositionShift(ally: TeamCompositionParticipant[], enemy: TeamCompositionParticipant[]): number {
  const ck = `${teamKey(ally)}|${teamKey(enemy)}`;
  const hit = compShiftCache.get(ck);
  if (hit !== undefined) return hit;

  const syn = evaluateTeamEmpiricalSynergies(ally, enemy);
  const ctxInfo = getActiveEvidenceContextInfo();

  // Fuerza acumulada del equipo (suma de ventajas de winrate de ladder de sus picks confirmados).
  // Calibración (npm run backtest:ladder, entrena con partidas antiguas / prueba con nuevas): coeficiente +0.118 ± 0.070
  // por cada 10 pts de diferencia ⇒ ≈ 92 pts de valor por unidad de winrate acumulada; se aplica al 50% (IC95% ancho,
  // un solo parche). Antes se usaba el promedio ×14, ~16 veces más débil que lo que respaldan los datos.
  const soloqStrength = (team: TeamCompositionParticipant[]) => team
    .filter(p => p.roleConfirmed !== false && String(p.role) !== 'UNKNOWN')
    .map(p => evaluateChampionDraftPriority(p.championId, p.role))
    .filter(c => c.reliabilityTier === 'STATISTICALLY_RELIABLE' && c.shrunkWinRate !== null)
    .reduce((acc, c) => acc + (c.shrunkWinRate! - 0.5) * c.playRateDampFactor, 0);

  const meanProEdge = (team: TeamCompositionParticipant[]) => {
    const xs = team
      .filter(p => p.roleConfirmed !== false)
      .map(p => proChampion(p.championId))
      .filter(c => c && c.effectiveGames >= 20)
      .map(c => c!.winRate - 0.5);
    return xs.length >= 2 ? xs.reduce((a, b) => a + b, 0) / xs.length : null;
  };

  let wrShift = 0;
  if (ctxInfo.patchVerified) {
    wrShift = (soloqStrength(ally) - soloqStrength(enemy)) * 46;
  } else {
    const a = meanProEdge(ally), e = meanProEdge(enemy);
    if (a !== null && e !== null) wrShift = (a - e) * 12;
  }

  const out = Math.max(-4, Math.min(4, Math.round((syn.netShift + wrShift) * 1000) / 1000));
  boundedSet(compShiftCache, ck, out);
  return out;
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

  comp = Math.max(0, Math.min(100, comp + proCompositionShift(ally, enemy)));

  const by = (team: TeamCompositionParticipant[]) => {
    const m = new Map<Role, TeamCompositionParticipant>();
    team.forEach(p => m.set(p.role, p));
    return m;
  };
  const A = by(ally);
  const E = by(enemy);
  const lanes: number[] = [];
  let botCounted = false;
  let botHidden: HiddenBotLane | undefined;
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
        const hd = !duoReady && aAdc && aSup && [aAdc, aSup].every(p => p.roleConfirmed !== false)
          ? hiddenDuoLane(draft, side, aAdc.championId, aSup.championId)
          : null;
        if (duoReady) {
          lanes.push(laneValueCached(aAdc!.championId, 'ADC', eAdc!.championId, aSup!.championId, eSup!.championId) + empiricalDuoShift(aAdc!.championId, aSup!.championId, eAdc!.championId, eSup!.championId));
          botCounted = true;
        } else if (hd) {
          lanes.push(hd.duoLane);
          botCounted = true;
          botHidden = hd;
        } else {
          lanes.push(laneValueCached(a.championId, role, e.championId) + empiricalLaneShift(role, a.championId, e.championId));
        }
        continue;
      }
      lanes.push(laneValueCached(a.championId, role, e.championId) + empiricalLaneShift(role, a.championId, e.championId));
      continue;
    }

    // Dúo bot con compañero propio confirmado y rivales aún sin confirmar: se valora como DÚO (ADC+Support contra la
    // distribución conjunta de pares rivales posibles), no como ADC aislado. Un ADC se juega con su support: ignorar
    // al compañero (propio y rival) sobrevaloraba picks de rango/poke frente a dúos de all-in.
    if (role === 'ADC' || role === 'SUPPORT') {
      if (botCounted) continue;
      const aAdc = A.get('ADC'), aSup = A.get('SUPPORT');
      if (aAdc && aSup && aAdc.roleConfirmed !== false && aSup.roleConfirmed !== false) {
        const adcC = unconfirmedEnemyCandidatesAt(draft, side, 'ADC');
        const supC = unconfirmedEnemyCandidatesAt(draft, side, 'SUPPORT');
        if (adcC.length && supC.length) {
          let w = 0, acc = 0;
          for (const u of adcC) {
            for (const v of supC) {
              if (norm(u.championId) === norm(v.championId)) continue;
              const pw = u.weight * v.weight;
              acc += pw * laneValueCached(aAdc.championId, 'ADC', u.championId, aSup.championId, v.championId);
              w += pw;
            }
          }
          if (w > 0) {
            // La masa de probabilidad que no cae en un par concreto se valora como rival ciego (misma convención que el resto).
            const blind = calibratedBlindScore(aAdc.championId, 'ADC');
            const covered = Math.min(1, w);
            lanes.push((acc / w) * covered + (1 - covered) * blind);
            botCounted = true;
            continue;
          }
        }
      }
    }

    // Rival con picks sin confirmar que pueden caer en este carril (asignación probabilística acotada)
    const unconf = unconfirmedEnemyCandidatesAt(draft, side, role);
    if (unconf.length > 0) {
      const blind = calibratedBlindScore(a.championId, role);
      let totalW = 0;
      let wLane = 0;
      for (const u of unconf) {
        wLane += u.weight * (laneValueCached(a.championId, role, u.championId) + empiricalLaneShift(role, a.championId, u.championId));
        totalW += u.weight;
      }
      lanes.push(wLane + Math.max(0, 1 - totalW) * blind);
    }
  }
  const lane = lanes.length ? lanes.reduce((s, v) => s + v, 0) / lanes.length : 50;
  if (botHidden) {
    // impacto de la incertidumbre del dúo en el valor global: solo cambia 1 de los carriles promediados
    const laneAt = (x: number) => lane + (x - botHidden!.duoLane) / lanes.length;
    botHidden = { ...botHidden, overallSpread: Math.abs(computeOverallValue(laneAt(botHidden.laneHigh), comp) - computeOverallValue(laneAt(botHidden.laneLow), comp)) };
  }
  return { lane, comp, overall: computeOverallValue(lane, comp), lanePairs: lanes.length, ...(botHidden ? { botHidden } : {}) };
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
      case 'MAGIC_DAMAGE': return cap.damageProfile.primaryStyle === 'MAGIC' || cap.damageProfile.primaryStyle === 'MIXED' || cap.damageProfile.primaryStyle === 'TRUE' || Boolean(cap.offensive.hasTrueDamage);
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
  const sk = tags.length === 0 ? `${norm(id)}@${role}` : '';
  if (sk) {
    const hit = staticScoreCache.get(sk);
    if (hit !== undefined) return hit;
  }
  const a = getRoleViabilityAssessment(id, role, tags);
  if (a.tier === 'NON_VIABLE') {
    if (sk) staticScoreCache.set(sk, null);
    return null;
  }
  const prof = getChampionRoleProfile(id);
  const lp = getChampionLaneProfile(id);
  const prio = PRIORITY_SCORE[lp?.lanePriority || 'MEDIUM'] ?? 50;
  // Estabilidad estructural del rol (sin inflar estáticamente a picks flex sobre especialistas;
  // la ambigüedad flex real se valora contextualmente en contextualFlexValuation).
  const roleBase = prof.primaryRole === role
    ? 78
    : prof.plausibleRoles.includes(role)
      ? 72
      : a.tier === 'SITUATIONAL_FLEX'
        ? 50
        : a.tier === 'OFF_META_PLAYABLE'
          ? 34
          : 18;
  const out = 0.78 * roleBase + 0.22 * prio;
  if (sk) staticScoreCache.set(sk, out);
  return out;
}

/**
 * Prioridad estructural (0-100) de un campeón: centralidad de su mejor rol, prioridad de línea y versatilidad (roles plausibles).
 * Es un criterio de diseño del motor, NO una estadística competitiva: sirve para ordenar de forma honesta y no alfabética
 * cuando el estado no permite distinguir por valor (p. ej. primer ban sin información).
 */
/** Orden de prioridad para desempatar bans/candidatos: presencia competitiva real si hay muestra; si no, criterio estructural atenuado. */
export function orderingPriority(champId: string): number {
  const hitOP = orderingPriorityCache.get(champId);
  if (hitOP !== undefined) return hitOP;
  const p = proPriority(champId);
  let out: number;
  if (getActiveEvidenceContextInfo().patchVerified) {
    const ep = evaluateChampionDraftPriority(champId);
    if (ep.patchVerified && ep.tierScore !== null && ep.reliabilityTier === 'STATISTICALLY_RELIABLE') {
      const proScaled = p !== null ? 50 + p / 2 : ep.tierScore;
      out = Math.round((0.55 * ep.tierScore + 0.45 * proScaled) * 10) / 10;
      orderingPriorityCache.set(champId, out);
      return out;
    }
  }
  if (p !== null) out = 50 + p / 2;
  else {
    const l = ladderPriority(champId); // sin muestra pro: presencia en ladder Master+ (escala algo menor)
    out = l !== null ? 25 + l / 2 : structuralPriority(champId) / 2;
  }
  orderingPriorityCache.set(champId, out);
  return out;
}

const structuralPriorityCache = new Map<string, number>();
export function structuralPriority(champId: string): number {
  const hitSP = structuralPriorityCache.get(champId);
  if (hitSP !== undefined) return hitSP;
  const prof = getChampionRoleProfile(champId);
  const lp = getChampionLaneProfile(champId);
  const prio = PRIORITY_SCORE[lp?.lanePriority || 'MEDIUM'] ?? 50;
  let best = 0;
  for (const r of prof.plausibleRoles) {
    const a = getRoleViabilityAssessment(champId, r, []);
    if (a.tier === 'NON_VIABLE') continue;
    best = Math.max(best, staticScore(champId, r, []) ?? 0);
  }
  const versatility = Math.min(3, Math.max(0, prof.plausibleRoles.length - 1)) * 2;
  const sp = Math.round((0.6 * best + 0.25 * prio + versatility) * 10) / 10;
  structuralPriorityCache.set(champId, sp);
  return sp;
}

function staticRank(_ctx: EvalContext | undefined, role: Role): { id: string; s: number }[] {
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

const viableRolePoolCache = new Map<Role, Champion[]>();
function viableRolePool(role: Role): Champion[] {
  const hit = viableRolePoolCache.get(role);
  if (hit) return hit;
  const out = OFFICIAL_173_CHAMPIONS.filter(c => {
    const tier = getRoleViabilityAssessment(c.id, role, c.tags).tier;
    return tier !== 'NON_VIABLE' && tier !== 'OFF_META_PLAYABLE' && tier !== 'STRUCTURALLY_COSTLY';
  });
  viableRolePoolCache.set(role, out);
  return out;
}

function counterRank(role: Role, oppId: string, allyPartner?: string, oppPartner?: string): { id: string; lane: number }[] {
  const k = `${role}|${norm(oppId)}|${norm(allyPartner)}|${norm(oppPartner)}`;
  const hit = counterCache.get(k);
  if (hit) return hit;
  const list: { id: string; lane: number }[] = [];
  for (const c of viableRolePool(role)) {
    if (norm(c.id) === norm(oppId)) continue;
    list.push({ id: c.id, lane: laneValueCached(c.id, role, oppId, allyPartner, oppPartner) });
  }
  list.sort((a, b) => b.lane - a.lane || a.id.localeCompare(b.id));
  boundedSet(counterCache, k, list);
  return list;
}

/**
 * Mide el costo estratégico de revelar `champId` temprano en `role` cuando el rival aún no fijó esa línea:
 * usa los mejores counters disponibles en `counterRank(role, champId)`, descontado si `champId` conserva
 * ocultamiento flex real hacia otros carriles abiertos. Devuelve costo en escala [0..4] + nombre del mayor counter.
 */
export function earlyRevealExposure(
  draft: DraftState,
  side: Side,
  champId: string,
  role: Role
): { cost: number; worstCounterId?: string; worstCounterScore?: number } {
  if (role === 'JUNGLE') return { cost: 0 };
  if (confirmedOpponentAt(draft, side, role)) return { cost: 0 };
  const enemy: Side = side === 'BLUE' ? 'RED' : 'BLUE';
  const enemyFilled = filledPicks(draft, enemy);
  if (enemyFilled.length >= 5) return { cost: 0 };

  const taken = takenSet(draft);
  const { allyPartner, oppPartner } = confirmedBotPartners(draft, side, role);
  const counters = counterRank(role, champId, oppPartner, allyPartner);
  const topOpenCounter = counters.find(c => !taken.has(norm(c.id)));
  if (!topOpenCounter || topOpenCounter.lane <= 53) return { cost: 0 };

  const flex = contextualFlexValuation(draft, side, champId, role);
  const flexDiscount = flex.viableOpenRoles.length >= 2 ? 0.45 : flex.viableOpenRoles.length === 1 ? 0.65 : 1.0;
  const rawExposure = Math.max(0, topOpenCounter.lane - 53) * 0.25 * flexDiscount;
  return {
    cost: Math.min(4.0, Math.round(rawExposure * 100) / 100),
    worstCounterId: topOpenCounter.id,
    worstCounterScore: Math.round(topOpenCounter.lane * 10) / 10,
  };
}

function needPool(ctx: EvalContext, role: Role, need: string): string[] {
  const k = `${role}|${need}`;
  const hit = needPoolCache.get(k);
  if (hit) return hit;
  const out: string[] = [];
  for (const e of staticRank(ctx, role)) {
    const tier = getRoleViabilityAssessment(e.id, role, []).tier;
    if (tier === 'NON_VIABLE' || tier === 'OFF_META_PLAYABLE' || tier === 'STRUCTURALLY_COSTLY') continue;
    if (needFit(e.id, [need]) === 100) out.push(e.id);
    if (out.length >= 8) break;
  }
  needPoolCache.set(k, out);
  return out;
}

type ContextBucket = 'PEEL' | 'TANK_ENGAGE' | 'CC_PRIO' | 'ANTI_DASH' | 'SHRED' | 'WAVECLEAR' | 'EARLY_CLOSE' | 'WOMBO_FOLLOWUP' | 'HYPERCARRY_DPS' | 'SPLIT_PUSH';

function contextPool(ctx: EvalContext, role: Role, bucket: ContextBucket): string[] {
  const k = `${role}|${bucket}`;
  const hit = contextPoolCache.get(k);
  if (hit) return hit;

  const list: { id: string; score: number }[] = [];
  for (const e of staticRank(ctx, role)) {
    const tier = getRoleViabilityAssessment(e.id, role, []).tier;
    if (tier === 'NON_VIABLE' || tier === 'OFF_META_PLAYABLE' || tier === 'STRUCTURALLY_COSTLY') continue;
    const cap = getChampionCapabilities(e.id);
    const prof = getChampionLaneProfile(e.id);
    let match = false;
    let priority = e.s;
    switch (bucket) {
      case 'PEEL':
        match = Boolean(
          isPeelerChampion(e.id) ||
          cap.defensive.hasAllyRescue ||
          cap.utility.hasEnchanterSteroid ||
          cap.crowdControl.createsAntiDashZone
        );
        if (match) {
          if (cap.crowdControl.createsAntiDashZone || (cap.crowdControl.hasDisengagePeel && isPeelerChampion(e.id))) priority += 26;
          else if (cap.defensive.hasAllyRescue || cap.utility.hasEnchanterSteroid) priority += 18;
        }
        break;
      case 'TANK_ENGAGE':
        match = Boolean(
          cap.utility.inflatedResistancesTank ||
          (cap.isMelee && cap.offensive.hasAOEInitiation) ||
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
        match = Boolean(cap.crowdControl.createsAntiDashZone || cap.crowdControl.hasGrounding || (cap.crowdControl.hasDisengagePeel && isPeelerChampion(e.id)));
        if (match && (cap.crowdControl.createsAntiDashZone || cap.crowdControl.hasGrounding || cap.crowdControl.hasDisengagePeel)) priority += 25;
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
      case 'WOMBO_FOLLOWUP':
        match = Boolean(
          cap.offensive.hasAOEInitiation &&
          !cap.utility.inflatedResistancesTank &&
          (cap.offensive.hasMajorProjectileUlt || cap.offensive.isChanneledUlt || cap.damageProfile.primaryStyle === 'MAGIC' || cap.utility.hasEnchanterSteroid || cap.isMelee)
        );
        if (match && (cap.offensive.isChanneledUlt || cap.utility.hasEnchanterSteroid || cap.crowdControl.hasKnockup)) priority += 18;
        break;
      case 'HYPERCARRY_DPS':
        match = Boolean(
          !cap.isMelee &&
          cap.attackRange >= 525 &&
          cap.offensive.isAutoAttackReliant &&
          (cap.offensive.isOnHitHypercarry || ratingToLevel(prof?.latePower) >= 4)
        );
        if (match && cap.offensive.isOnHitHypercarry) priority += 20;
        break;
      case 'SPLIT_PUSH':
        match = Boolean(
          isGeneralizedSplitPusher(e.id) ||
          (cap.isMelee && (cap.offensive.hasTrueDamage || cap.offensive.hasPercentMaxHp) && ratingToLevel(prof?.latePower) >= 3)
        );
        if (match && isGeneralizedSplitPusher(e.id)) priority += 26;
        if (match && (cap.offensive.hasTrueDamage || cap.offensive.hasPercentMaxHp)) priority += 12;
        break;
    }
    if (match) list.push({ id: e.id, score: priority });
  }
  list.sort((a, b) => b.score - a.score || a.id.localeCompare(b.id));
  const ids = list.slice(0, 10).map(x => x.id);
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
 * Evalúa la flexibilidad real de `champId` PARA NUESTRO EQUIPO:
 * mide qué roles abiertos viables del campeón están cubiertos con comodidad,
 * experiencia en partidas o maestría por los distintos jugadores titulares del roster.
 */
export function evaluateTeamFlexCoverage(
  draft: DraftState,
  side: Side,
  champId: string,
  primaryRole: Role,
  teamPrep?: SandboxDecisionContext,
  competitiveMode = false
): NonNullable<CandidateOutcome['teamFlex']> | null {
  const prof = getChampionRoleProfile(champId);
  const viabilityHere = getRoleViabilityAssessment(champId, primaryRole, []);
  if (viabilityHere.tier === 'NON_VIABLE' || viabilityHere.tier === 'STRUCTURALLY_COSTLY') {
    return null;
  }

  const myOpen = openRolesOf(draft, side);
  const otherViableOpen = prof.plausibleRoles.filter(r => {
    if (r === primaryRole || !myOpen.includes(r)) return false;
    const t = getRoleViabilityAssessment(champId, r, []).tier;
    return t === 'VIABLE_FLEX' || t === 'SITUATIONAL_FLEX';
  });
  if (otherViableOpen.length === 0) return null;

  const flex = contextualFlexValuation(draft, side, champId, primaryRole);
  const allViableRoles: Role[] = [primaryRole, ...otherViableOpen];
  const useMastery = Boolean(teamPrep?.masteryAware || competitiveMode);

  const playersByRole = allViableRoles.map(role => {
    const rawProf = teamPrep?.ownRoleProfiles[role]?.[norm(champId)];
    const prof = rawProf && rawProf.isPrimaryRole ? rawProf : undefined;
    const band = prof?.experienceBand ?? 'NO_DATA';
    const masteryPoints = prof?.masteryPoints ?? null;
    const masteryDelta = useMastery ? (prof?.masteryDelta ?? 0) : 0;
    const manualTier = prof?.manualTier ?? null;
    const gamesCount = prof?.gamesCount ?? 0;
    const winRatePct = prof?.winRatePct ?? null;

    let comfortScore = 0;
    if (band === 'FREQUENT') comfortScore += 1.0;
    else if (band === 'OCCASIONAL') comfortScore += 0.65;
    else if (band === 'INSUFFICIENT' && gamesCount >= 1) comfortScore += 0.25;

    if (manualTier === 'SIGNATURE') comfortScore += 0.55;
    else if (manualTier === 'COMFORT') comfortScore += 0.4;
    else if (manualTier === 'FLEX') comfortScore += 0.3;

    if (useMastery && masteryPoints && masteryPoints >= 40_000) {
      comfortScore += Math.min(0.6, 0.25 + masteryDelta * 0.5);
    }
    if (prof && prof.prepDelta > 0) {
      comfortScore += Math.min(0.35, prof.prepDelta * 0.25);
    }

    const covered =
      band === 'FREQUENT' ||
      band === 'OCCASIONAL' ||
      manualTier === 'SIGNATURE' ||
      manualTier === 'COMFORT' ||
      manualTier === 'FLEX' ||
      (useMastery && (masteryPoints ?? 0) >= 40_000);

    return {
      role,
      playerName: prof?.playerName ?? null,
      covered,
      band,
      masteryPoints,
      manualTier,
      gamesCount,
      winRatePct,
      comfortScore: Math.round(comfortScore * 100) / 100,
    };
  });

  const coveredEntries = playersByRole.filter(p => p.covered);
  const rolesCovered = coveredEntries.map(p => p.role);
  const coveredCount = rolesCovered.length;

  let bonus = 0;
  if (coveredCount >= 2 && coveredEntries.some(p => p.role === primaryRole)) {
    const sorted = [...coveredEntries].sort((a, b) => b.comfortScore - a.comfortScore);
    const avgComfort = sorted.slice(0, 3).reduce((s, p) => s + p.comfortScore, 0) / Math.min(3, sorted.length);
    const extraRolesFactor = coveredCount >= 3 ? 1.25 : 1.0;
    const rivalAmbiguityScale = flex.bonus > 0 ? 1.0 : 0.65;
    const modeBoost = competitiveMode ? 1.15 : 1.0;
    bonus = Math.min(0.95, Math.round(avgComfort * 0.42 * extraRolesFactor * rivalAmbiguityScale * modeBoost * 100) / 100);
  }

  const fmtPlayer = (p: (typeof playersByRole)[number]) => {
    const who = p.playerName || p.role;
    const parts: string[] = [];
    if (p.gamesCount > 0) parts.push(`${p.gamesCount}J`);
    else if (p.manualTier) parts.push(p.manualTier);
    if (p.masteryPoints && p.masteryPoints >= 10_000) {
      parts.push(`${Math.round(p.masteryPoints / 1000)}k pts`);
    }
    return parts.length ? `${p.role}: ${who} (${parts.join(', ')})` : `${p.role}: ${who}`;
  };

  const summary = coveredCount >= 2
    ? `Flex cubierto en ${coveredCount} roles (${coveredEntries.map(fmtPlayer).join(' · ')})`
    : coveredCount === 1
      ? `Flex teórico (${allViableRoles.join('/')}): solo ${fmtPlayer(coveredEntries[0])} tiene respaldo real en el equipo`
      : `Flex teórico (${allViableRoles.join('/')}): sin historial ni maestría del equipo registrada en los roles abiertos`;

  return {
    allViableRoles,
    rolesCovered,
    coveredCount,
    playersByRole,
    bonus,
    appliedBonus: 0,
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

  const hasRealEngageCap = (id: string, c: ReturnType<typeof getChampionCapabilities>) => Boolean(
    (c.isMelee && (c.offensive.hasAOEInitiation || c.crowdControl.hasKnockup || c.crowdControl.hasSuppression || (c.crowdControl.hasPointAndClickCC && c.mobility.hasDashes))) ||
    c.crowdControl.hasHook ||
    (!c.isMelee && c.offensive.hasMajorProjectileUlt && hasHardCcUlt(id))
  );
  const hasTank = allyCaps.some(a => a.cap.utility.inflatedResistancesTank);
  const hasEngage = allyCaps.some(a => hasRealEngageCap(a.p.championId, a.cap));
  const hasPeel = allyCaps.some(a =>
    isPeelerChampion(a.p.championId) || a.cap.defensive.hasAllyRescue || a.cap.crowdControl.createsAntiDashZone
  );
  const squishyCarries = allyCaps.filter(a => !isMeleeTfOf(a.p.championId, a.cap) && !a.cap.utility.inflatedResistancesTank && !isPeelerChampion(a.p.championId));
  const physCount = allyCaps.filter(a => a.cap.damageProfile.primaryStyle === 'PHYSICAL').length;
  const magicCount = allyCaps.filter(a => a.cap.damageProfile.primaryStyle === 'MAGIC').length;
  const mixedCarryCount = allyCaps.filter(a => !a.cap.utility.inflatedResistancesTank && (a.cap.damageProfile.primaryStyle === 'MIXED' || a.cap.damageProfile.primaryStyle === 'TRUE')).length;
  const hasRangedDps = allyCaps.some(
    a =>
      !isMeleeTfOf(a.p.championId, a.cap) &&
      (a.cap.attackProfile?.teamfightRange ?? a.cap.attackRange) >= 500 &&
      (a.cap.offensive.isAutoAttackReliant ||
        a.cap.offensive.isOnHitHypercarry ||
        (a.p.roleConfirmed !== false && a.p.role === 'ADC' && a.cap.damageProfile.primaryStyle === 'PHYSICAL'))
  );
  const hasHypercarry = allyCaps.some(a => !isMeleeTfOf(a.p.championId, a.cap) && (a.cap.offensive.isOnHitHypercarry || (a.cap.offensive.isAutoAttackReliant && a.prof?.latePower === 'VERY_HIGH')));

  const candRoleProf = getChampionRoleProfile(champId);
  const candIsTank = Boolean(cap.utility.inflatedResistancesTank);
  const candIsEngage = hasRealEngageCap(champId, cap);
  const candIsPeel = Boolean(isPeelerChampion(champId) || cap.defensive.hasAllyRescue || cap.utility.hasEnchanterSteroid || cap.crowdControl.createsAntiDashZone);
  const candIsHardDisengage = Boolean(
    cap.crowdControl.createsAntiDashZone ||
    cap.defensive.hasAllyRescue ||
    (cap.crowdControl.hasDisengagePeel && isPeelerChampion(champId) && (candIsTank || cap.utility.hasEnchanterSteroid || candRoleProf.primaryRole === 'SUPPORT'))
  );
  const candIsSquishyCarry = !isMeleeTfOf(champId, cap) && !candIsTank && !isPeelerChampion(champId);
  const candIsMagic = cap.damageProfile.primaryStyle === 'MAGIC' || cap.damageProfile.primaryStyle === 'MIXED' || cap.damageProfile.primaryStyle === 'TRUE' || Boolean(cap.offensive.hasTrueDamage);
  const candIsPhys = cap.damageProfile.primaryStyle === 'PHYSICAL';
  const candHasHardCC = Boolean(
    cap.crowdControl.hasPointAndClickCC || cap.crowdControl.hasKnockup || cap.crowdControl.hasHook ||
    cap.crowdControl.hasPerimeterStun || cap.crowdControl.hasWallStun || cap.crowdControl.hasSuppression || cap.offensive.hasAOEInitiation
  );
  const utilityEngageAllyCount = allyCaps.filter(a => a.cap.utility.inflatedResistancesTank || a.cap.utility.hasEnchanterSteroid || (a.cap.isMelee && a.cap.offensive.hasAOEInitiation)).length;

  // 1. Cobertura de funciones faltantes & penalización por redundancia dañina
  if (ally.length >= 2) {
    if (!hasTank && squishyCarries.length >= 1) {
      if (candIsTank) score += ally.length >= 4 && !hasEngage ? 16 : 12;
      else if (candIsSquishyCarry && squishyCarries.length >= 2) score -= ally.length >= 4 ? 17 : 14;
    }
    if (!hasEngage && ally.length >= 2) {
      if (candIsEngage) score += ally.length >= 4 ? 13 : 10;
      else if (candIsSquishyCarry && !candIsPeel && ally.length >= 3) score -= ally.length >= 4 ? 13 : 10;
    }
    if ((hasHypercarry || squishyCarries.length >= 2) && !hasPeel) {
      if (candIsHardDisengage) score += 14;
      else if (candIsPeel) score += 10;
    }
    if (physCount >= 2 && magicCount === 0 && mixedCarryCount === 0) {
      const dmgW = ally.length >= 4 ? 17 : 11;
      if (candIsMagic) score += dmgW;
      else if (candIsPhys && ally.length >= 3) score -= dmgW;
    }
    if (magicCount >= 2 && physCount === 0 && mixedCarryCount === 0) {
      const dmgW = ally.length >= 4 ? 17 : 11;
      if (candIsPhys) score += dmgW;
      else if (candIsMagic && ally.length >= 3) score -= dmgW;
    }
    if (!hasRangedDps && role === 'ADC') {
      if (!cap.isMelee && cap.attackRange >= 500 && cap.offensive.isAutoAttackReliant) {
        score += utilityEngageAllyCount >= 3 ? 16 : 10;
      } else if (utilityEngageAllyCount >= 3 && !cap.offensive.isAutoAttackReliant) {
        score -= 16;
      }
    }
    // Redundancia de tanques/utilidad sin DPS sostenido
    if (hasTank && (candIsTank || cap.utility.hasEnchanterSteroid) && !hasRangedDps && ally.length >= 3 && role !== 'SUPPORT') {
      score -= 8;
    }
    // Economía de SUPPORT: carry auto-atacante sin tanque ni esteroide de enchanter sufre déficit de oro
    if (role === 'SUPPORT' && !candRoleProf.plausibleRoles.includes('SUPPORT') && cap.offensive.isAutoAttackReliant && !candIsTank && !cap.utility.hasEnchanterSteroid) {
      score -= 16;
    }
  }

  // 2. Sinergias de win condition y contradicciones entre identidades
  const allyWomboSetups = allyCaps.filter(a => a.cap.offensive.hasAOEInitiation && (a.cap.crowdControl.hasKnockup || a.cap.crowdControl.hasSuppression)).length;
  const allySplitPushers = allyCaps.filter(a => a.p.roleConfirmed !== false && (a.p.role === 'TOP' || a.p.role === 'MID') && isGeneralizedSplitPusher(a.p.championId)).length;
  if (allyWomboSetups >= 2) {
    if (!candIsTank && (cap.crowdControl.hasKnockup || cap.offensive.isChanneledUlt || hasHardCcUlt(champId)) && (cap.offensive.hasAOEInitiation || cap.crowdControl.hasKnockup)) {
      score += 16;
    } else if (candIsTank && cap.offensive.hasAOEInitiation && (cap.crowdControl.hasKnockup || hasHardCcUlt(champId))) {
      score += 12;
    } else if (!candIsTank && cap.offensive.hasAOEInitiation && (cap.utility.hasEnchanterSteroid || cap.offensive.hasMajorProjectileUlt || cap.damageProfile.primaryStyle === 'MAGIC')) {
      score += 9;
    } else if (candIsTank && !cap.offensive.hasAOEInitiation) {
      score -= 6;
    }
  }
  if ((role === 'TOP' || role === 'MID') && isGeneralizedSplitPusher(champId) && allyWomboSetups >= 2) {
    score -= 13;
  } else if (
    (role === 'TOP' || role === 'MID') &&
    allyWomboSetups < 2 &&
    ally.length >= 3 &&
    hasTank &&
    (hasPeel || allyCaps.filter(a => ratingToLevel(a.prof?.waveclear) >= 3).length >= 2) &&
    isGeneralizedSplitPusher(champId)
  ) {
    score += 9;
  }
  if (
    role === 'TOP' &&
    hasRangedDps &&
    squishyCarries.length >= 2 &&
    !cap.isMelee &&
    !candIsTank &&
    cap.offensive.isAutoAttackReliant &&
    (enemyCaps.some(e => e.cap.offensive.hasAOEInitiation) || enemyCaps.some(e => e.cap.utility.inflatedResistancesTank))
  ) {
    score -= 10;
  }
  if (allySplitPushers >= 1 && cap.offensive.hasAOEInitiation && (cap.crowdControl.hasKnockup || cap.crowdControl.hasSuppression) && allyWomboSetups >= 1) {
    score -= 9;
  }
  const allyPokers = allyCaps.filter(a => !a.cap.isMelee && a.cap.attackRange >= 575 && ratingToLevel(a.prof?.poke) >= 3).length;
  if (allyPokers >= 2 && cap.isMelee && cap.mobility.dashIntensity === 'HIGH' && !candIsPeel && !candIsTank) {
    score -= 10;
  }

  // 3. Dependencias Jungla–Línea (enfatizando MID + líneas adyacentes y setups de CC, solo con rol confirmado)
  const allyJg = allyCaps.find(a => a.p.roleConfirmed !== false && a.p.role === 'JUNGLE');
  const allyLaners = allyCaps.filter(a => a.p.roleConfirmed !== false && a.p.role !== 'JUNGLE');
  const allyMid = allyLaners.find(a => a.p.role === 'MID');
  const midHasPrio = Boolean(allyMid && ratingToLevel(allyMid.prof?.lanePriority) >= 3);
  const lanePrioCount = allyLaners.filter(a => ratingToLevel(a.prof?.lanePriority) >= 3).length;
  const laneCCCount = allyLaners.filter(a =>
    a.cap.crowdControl.hasPointAndClickCC || a.cap.crowdControl.hasKnockup || a.cap.crowdControl.hasHook || a.cap.crowdControl.hasPerimeterStun
  ).length;
  if (role === 'JUNGLE') {
    const isEnchanterPassiveJg = cap.utility.hasEnchanterSteroid && ratingToLevel(prof?.earlyPower) <= 1 && !cap.offensive.isAutoAttackReliant;
    const isCarryNoCCJg = !isEnchanterPassiveJg && !candHasHardCC && (ratingToLevel(prof?.earlyPower) >= 3 || ratingToLevel(prof?.scaling) >= 3);
    const isInvadeJg = !isEnchanterPassiveJg && ratingToLevel(prof?.earlyPower) >= 3 && (ratingToLevel(prof?.roamPressure) >= 3 || cap.mobility.dashIntensity === 'HIGH');
    if (isEnchanterPassiveJg && allyLaners.length >= 2) {
      if (lanePrioCount >= 2 && enemyCaps.some(e => ratingToLevel(e.prof?.latePower) >= 4)) score -= 14;
      else if (lanePrioCount >= 2) score -= 8;
    } else if (isCarryNoCCJg && allyLaners.length >= 2) {
      if (laneCCCount === 0) score -= 14;
      else if ((laneCCCount >= 2 && lanePrioCount >= 1) || (laneCCCount >= 1 && lanePrioCount >= 2 && midHasPrio)) score += 12;
    } else if (isInvadeJg && allyLaners.length >= 2) {
      if (lanePrioCount === 0) score -= 12;
      else if (lanePrioCount >= 2 && midHasPrio) score += 13;
      else if (lanePrioCount >= 2) score += 9;
    } else if (candHasHardCC && allyLaners.length >= 2 && laneCCCount === 0) {
      score += 9;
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
    if (ratingToLevel(allyJg.prof?.earlyPower) >= 3 && candPrio >= 3) {
      score += role === 'MID' ? 7 : 5;
    } else if (ratingToLevel(allyJg.prof?.earlyPower) <= 1 && candPrio <= 1 && allyLaners.length >= 2) {
      score -= 6;
    }
  }

  // 3b. Escaramuza superior TOP-JG-MID (2v2/3v3 + cadena de CC + daño dual) y Control de Objetivos Épicos (Dragón/Barón)
  if ((role === 'TOP' || role === 'JUNGLE' || role === 'MID') && allyCaps.length >= 1) {
    const upperAllies = allyCaps.filter(a => a.p.roleConfirmed !== false && (a.p.role === 'TOP' || a.p.role === 'JUNGLE' || a.p.role === 'MID'));
    const candSkirmishStrong = ratingToLevel(prof?.earlyPower) >= 3 || ratingToLevel(prof?.midPower) >= 3;
    const upperHasSkirmishSetup = upperAllies.some(a =>
      (ratingToLevel(a.prof?.earlyPower) >= 3 || ratingToLevel(a.prof?.midPower) >= 3) &&
      (a.cap.crowdControl.hasPointAndClickCC || a.cap.crowdControl.hasKnockup || a.cap.crowdControl.hasSuppression || a.cap.crowdControl.hasPerimeterStun || a.cap.offensive.hasAOEInitiation)
    );
    const upperHasComplementaryDmg = upperAllies.some(a =>
      a.cap.damageProfile.primaryStyle !== cap.damageProfile.primaryStyle &&
      (a.cap.damageProfile.primaryStyle === 'PHYSICAL' || a.cap.damageProfile.primaryStyle === 'MAGIC') &&
      (cap.damageProfile.primaryStyle === 'PHYSICAL' || cap.damageProfile.primaryStyle === 'MAGIC' || cap.damageProfile.primaryStyle === 'MIXED')
    );
    if (candSkirmishStrong && upperHasSkirmishSetup && upperHasComplementaryDmg && (candHasHardCC || role === 'JUNGLE')) {
      score += 6;
    }
  }
  const hasObjectiveZoneAlly = allyCaps.some(a => a.cap.utility.createsTerrain || a.cap.crowdControl.createsAntiDashZone || a.cap.crowdControl.hasGrounding || a.cap.utility.inflatedResistancesTank);
  const hasEpicDpsAlly = allyCaps.some(a => (!a.cap.isMelee && (a.cap.offensive.isAutoAttackReliant || a.cap.offensive.isOnHitHypercarry)) || a.cap.offensive.hasPercentMaxHp);
  const candIsEpicDps = (!cap.isMelee && (cap.offensive.isAutoAttackReliant || cap.offensive.isOnHitHypercarry)) || cap.offensive.hasPercentMaxHp;
  const candIsPitController = Boolean(cap.utility.createsTerrain || cap.crowdControl.createsAntiDashZone || cap.crowdControl.hasGrounding);
  if (allyCaps.length >= 2) {
    if (hasObjectiveZoneAlly && !hasEpicDpsAlly && candIsEpicDps) score += 5;
    if (hasEpicDpsAlly && !hasObjectiveZoneAlly && candIsPitController) score += 5;
  }

  // 4. Respuesta al tablero rival (contrajuego + amenazas + bot 2v2)
  const enemyDivers = enemyCaps.filter(e =>
    (e.cap.mobility.dashIntensity === 'HIGH' || e.cap.mobility.hasBlinks || e.cap.mobility.hasLinearCharge) && !e.cap.utility.inflatedResistancesTank
  ).length;
  const enemyTanks = enemyCaps.filter(e => e.cap.utility.inflatedResistancesTank).length;
  const enemyHardEngage = enemyCaps.filter(e => e.cap.offensive.hasAOEInitiation).length;

  if (enemyDivers >= 1) {
    if (candIsHardDisengage) {
      score += enemyDivers >= 2 ? 14 : 9;
    } else if (isPeelerChampion(champId)) {
      score += enemyDivers >= 2 ? 7 : 5;
    }
    // Hook que atrae divers hacia carries propios sin peel es riesgoso
    if (cap.crowdControl.hasHook && squishyCarries.length >= 1 && !hasPeel && allyPokers >= 2) {
      score -= 10;
    }
  }
  if (enemyTanks >= 2 && (cap.offensive.hasPercentMaxHp || cap.offensive.hasTrueDamage || cap.offensive.isOnHitHypercarry)) {
    score += 9;
  } else if (enemyTanks >= 1 && (cap.offensive.hasTrueDamage || cap.damageProfile.primaryStyle === 'TRUE')) {
    score += 5;
  }
  if (enemyHardEngage >= 2 && (candIsHardDisengage || isPeelerChampion(champId))) {
    score += candIsHardDisengage ? 9 : 6;
  }

  if (role === 'SUPPORT' || role === 'ADC') {
    const partnerRole: Role = role === 'SUPPORT' ? 'ADC' : 'SUPPORT';
    const allyPartner = allyCaps.find(a => a.p.roleConfirmed !== false && a.p.role === partnerRole);
    const enemyBotAdc = enemyCaps.find(e => e.p.roleConfirmed !== false && e.p.role === 'ADC');
    const enemyBotSup = enemyCaps.find(e => e.p.roleConfirmed !== false && e.p.role === 'SUPPORT');
    const oppTrueSustain = Math.max(
      ratingToLevel(enemyBotAdc?.prof?.laneSustain),
      ratingToLevel(enemyBotSup?.prof?.laneSustain)
    );

    if (allyPartner) {
      // Sinergia 1: Enchanter con esteroide / on-hit / vel. de ataque + Hypercarry de autoataques
      const adcIsHyperAA = role === 'ADC'
        ? Boolean(cap.offensive.isOnHitHypercarry || (!cap.isMelee && cap.offensive.isAutoAttackReliant && !cap.mobility.hasBlinks && ratingToLevel(prof?.poke) <= 3))
        : Boolean(allyPartner.cap.offensive.isOnHitHypercarry || (!allyPartner.cap.isMelee && allyPartner.cap.offensive.isAutoAttackReliant && !allyPartner.cap.mobility.hasBlinks && ratingToLevel(allyPartner.prof?.poke) <= 3));
      const supEff = getAbilityEffectProfile(role === 'SUPPORT' ? champId : allyPartner.p.championId!);
      const supIsAsEnchanter = role === 'SUPPORT'
        ? Boolean(cap.utility.hasEnchanterSteroid && (supEff?.onHitBuffProvider || supEff?.grantsAttackSpeed))
        : Boolean(allyPartner.cap.utility.hasEnchanterSteroid && (supEff?.onHitBuffProvider || supEff?.grantsAttackSpeed));
      if (adcIsHyperAA && supIsAsEnchanter) {
        score += 10;
      }

      // Sinergia 2: Doble presión de poke / habilidades a distancia contra dúos sin sustain alto
      const candRangedPoke = !cap.isMelee && ratingToLevel(prof?.poke) >= 3;
      const partnerRangedPoke = !allyPartner.cap.isMelee && ratingToLevel(allyPartner.prof?.poke) >= 3;
      if (candRangedPoke && partnerRangedPoke && oppTrueSustain <= 1) {
        score += enemyBotSup || enemyBotAdc ? 7 : 5;
      }

      // Sinergia 3: Rescate / entrega agresiva + contrainiciación o esteroide de turnaround
      const rescuePlusAggressive =
        (cap.defensive.hasAllyRescue && (allyPartner.cap.utility.hasEnchanterSteroid || allyPartner.cap.offensive.hasAOEInitiation || allyPartner.cap.offensive.isAutoAttackReliant || ratingToLevel(allyPartner.prof?.allIn) >= 3)) ||
        (allyPartner.cap.defensive.hasAllyRescue && (cap.utility.hasEnchanterSteroid || cap.offensive.hasAOEInitiation || cap.offensive.isAutoAttackReliant || ratingToLevel(prof?.allIn) >= 3));
      if (rescuePlusAggressive) {
        score += 7;
      }
    }

    if (role === 'SUPPORT' && allyPartner && (ratingToLevel(allyPartner.prof?.allIn) >= 3 || ratingToLevel(allyPartner.prof?.earlyPower) >= 3)) {
      const oppBotFragileNoDisengage = Boolean(
        enemyBotAdc &&
        !enemyBotAdc.cap.mobility.hasDashes &&
        !enemyBotAdc.cap.mobility.hasBlinks &&
        (!enemyBotSup || (!enemyBotSup.cap.utility.inflatedResistancesTank && !enemyBotSup.cap.crowdControl.hasDisengagePeel && !enemyBotSup.cap.crowdControl.createsAntiDashZone))
      );
      if (oppBotFragileNoDisengage) {
        if (cap.isMelee && (cap.crowdControl.hasHook || cap.offensive.hasAOEInitiation || cap.crowdControl.hasKnockup || cap.crowdControl.hasPointAndClickCC)) {
          score += 10;
        } else if (cap.utility.hasEnchanterSteroid && !cap.crowdControl.hasHook && !cap.offensive.hasAOEInitiation && !cap.defensive.hasAllyRescue) {
          score -= 5;
        }
      }
    }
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

  // 6. Integración holística contra déficits críticos de composición (evita que +WR menor tape huecos letales)
  if (ally.length >= 2) {
    const hk = `${teamKey(ally)}|${teamKey(enemy)}`;
    let cachedHolistic = holisticBeforeCache.get(hk);
    if (!cachedHolistic) {
      const toEvalP = (arr: typeof allyCaps): EvaluatedParticipant[] =>
        arr.map(x => ({
          championId: x.p.championId,
          role: x.p.role,
          roleConfirmed: x.p.roleConfirmed,
          tags: [],
          cap: x.cap,
          prof: x.prof,
          damageType: x.cap.damageProfile?.primaryStyle ?? 'PHYSICAL',
        }));
      const evAlly = toEvalP(allyCaps);
      const evEnemy = toEvalP(enemyCaps);
      cachedHolistic = {
        before: buildHolisticProfile(evAlly, evEnemy),
        evAlly,
        evEnemy,
      };
      boundedSet(holisticBeforeCache, hk, cachedHolistic);
    }
    const needFulfill = computePickNeedFulfillmentScore(cachedHolistic.evAlly, cachedHolistic.evEnemy, champId, role, {
      before: cachedHolistic.before,
      cap,
      prof,
    });
    score += needFulfill.quickAdjustment;
  }

  // 7. Evidencia estadística acotada del parche 26.23 verificado (nunca supera déficits críticos ni muestra pequeña)
  if (getActiveEvidenceContextInfo().patchVerified) {
    const candPrio = evaluateChampionDraftPriority(champId, role);
    if (
      candPrio.patchVerified &&
      candPrio.tierScore !== null &&
      candPrio.reliabilityTier === 'STATISTICALLY_RELIABLE'
    ) {
      const statQuick = Math.max(-2.5, Math.min(2.8, (candPrio.tierScore - 50) * 0.1));
      score += statQuick;
    }
  }

  const clamped = Math.max(10, Math.min(95, Math.round(score)));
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
  const { allyPartner, oppPartner } = confirmedBotPartners(draft, side, role);
  if (opp) {
    addPool(counterRank(role, opp, allyPartner, oppPartner).map(e => e.id), sizes.counters);
  } else {
    const unconf = unconfirmedEnemyCandidatesAt(draft, side, role).sort((a, b) => b.weight - a.weight);
    if (unconf[0]) {
      addPool(counterRank(role, unconf[0].championId, allyPartner, oppPartner).map(e => e.id), 3);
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

  const allyCaps = ally.map(a => ({ id: a.championId, r: a.role, roleConfirmed: a.roleConfirmed !== false, cap: getChampionCapabilities(a.championId), prof: getChampionLaneProfile(a.championId) }));
  const enemyCaps = enemy.map(e => ({ id: e.championId, cap: getChampionCapabilities(e.championId) }));

  const hasTank = allyCaps.some(a => a.cap.utility.inflatedResistancesTank);
  const hasEngage = allyCaps.some(a => a.cap.offensive.hasAOEInitiation || a.cap.crowdControl.hasHook || a.cap.crowdControl.hasKnockup);
  const hasHyperOrMultipleSquishies =
    allyCaps.some(a => !a.cap.isMelee && a.cap.offensive.isOnHitHypercarry) ||
    allyCaps.filter(a => !a.cap.isMelee && !a.cap.utility.inflatedResistancesTank && !isPeelerChampion(a.id)).length >= 2;
  const hasPeel = allyCaps.some(a => isPeelerChampion(a.id) || a.cap.defensive.hasAllyRescue || a.cap.crowdControl.createsAntiDashZone);

  const enemyDashCount = enemyCaps.filter(e => e.cap.mobility.dashIntensity === 'HIGH' || e.cap.mobility.hasBlinks).length;
  const enemyTankCount = enemyCaps.filter(e => e.cap.utility.inflatedResistancesTank).length;
  const womboSetupsCount = allyCaps.filter(a => a.cap.offensive.hasAOEInitiation && (a.cap.crowdControl.hasKnockup || a.cap.crowdControl.hasSuppression)).length;
  const hasRangedDps = allyCaps.some(a => !a.cap.isMelee && a.cap.attackRange >= 500 && (a.cap.offensive.isAutoAttackReliant || a.cap.offensive.isOnHitHypercarry));

  // Brecha de protección medida por amenaza concreta: un hypercarry aliado con amenazas reveladas sin cubrir
  // necesita protectores aunque otro aliado tenga "algo de peel" (la categoría gruesa hasPeel no lo mide).
  // Se añaden los campeones del rol que, sumados al equipo, REDUCEN la brecha (cobertura medida, no etiqueta).
  if (enemy.length && (role === 'SUPPORT' || role === 'JUNGLE' || role === 'TOP')) {
    const evAlly = evaluateParticipants(ally);
    const evEnemy = evaluateParticipants(enemy);
    const hypers = evAlly.filter(p => !p.cap.isMelee && p.cap.offensive?.isOnHitHypercarry);
    const covOf = (squad: typeof evAlly) => hypers.length
      ? Math.min(...hypers.map(h => assessCarryProtection(h, squad, evEnemy).coverage ?? 1))
      : 1;
    const baseCov = covOf(evAlly);
    if (baseCov < 1) {
      const fixers: { id: string; gain: number; s: number }[] = [];
      for (const e of staticRank(ctx, role)) {
        if (!ok(e.id)) continue;
        const tier = getRoleViabilityAssessment(e.id, role, []).tier;
        if (tier === 'NON_VIABLE' || tier === 'OFF_META_PLAYABLE' || tier === 'STRUCTURALLY_COSTLY') continue;
        const gain = covOf([...evAlly, ...evaluateParticipants([{ championId: e.id, role } as any])]) - baseCov;
        if (gain > 0) fixers.push({ id: e.id, gain, s: e.s });
      }
      fixers.sort((a, b) => b.gain - a.gain || b.s - a.s || a.id.localeCompare(b.id));
      addPool(fixers.map(f => f.id), 6);
    }
  }
  if ((hasHyperOrMultipleSquishies || enemyDashCount >= 2) && !hasPeel && (role === 'SUPPORT' || role === 'JUNGLE' || role === 'TOP')) {
    addPool(contextPool(ctx, role, 'PEEL'), 6);
  }
  if ((!hasTank || !hasEngage) && (role === 'TOP' || role === 'JUNGLE' || role === 'SUPPORT')) {
    addPool(contextPool(ctx, role, 'TANK_ENGAGE'), 5);
  }
  if (womboSetupsCount >= 2 && (role === 'MID' || role === 'ADC' || role === 'SUPPORT' || role === 'JUNGLE')) {
    addPool(contextPool(ctx, role, 'WOMBO_FOLLOWUP'), 5);
  }
  if (!hasRangedDps && role === 'ADC') {
    addPool(contextPool(ctx, role, 'HYPERCARRY_DPS'), 5);
  }
  if (role === 'JUNGLE' || allyCaps.some(a => a.roleConfirmed && a.r === 'JUNGLE')) {
    addPool(contextPool(ctx, role, 'CC_PRIO'), 3);
  }
  if (st.tempo.dominantWindow === 'LATE') {
    addPool(contextPool(ctx, role, 'WAVECLEAR'), 3);
  } else if (st.tempo.dominantWindow === 'EARLY') {
    addPool(contextPool(ctx, role, 'EARLY_CLOSE'), 3);
  }
  if (enemyDashCount >= 1) {
    addPool(contextPool(ctx, role, 'ANTI_DASH'), 5);
  }
  if (enemyTankCount >= 2 || (enemyTankCount >= 1 && (role === 'TOP' || role === 'ADC') && hasRangedDps)) {
    addPool(contextPool(ctx, role, 'SHRED'), 4);
  }
  if (
    (role === 'TOP' || role === 'MID') &&
    womboSetupsCount < 2 &&
    hasTank &&
    (hasPeel || allyCaps.filter(a => ratingToLevel(a.prof?.waveclear) >= 3).length >= 2)
  ) {
    addPool(contextPool(ctx, role, 'SPLIT_PUSH'), 5);
  }

  return [...out];
}

/** Tabla de mejores opciones (ganancia rápida) por rol abierto de `side`, ordenada desc. */
export function optionTable(ctx: EvalContext, draft: DraftState, side: Side, compact = false): OptionEntry[] {
  const k = `${draftKey(draft)}|${side}|${compact ? 'c' : 'f'}`;
  const hit = ctx.tableCache.get(k);
  if (hit) return hit;
  const needs = urgentNeedsOf(draft, side, ctx.roster);
  const taken = takenSet(draft);
  const sizes = compact
    ? { statics: 5, counters: 3, perNeed: 2, perContext: 2 }
    : { statics: 8, counters: 5, perNeed: 3, perContext: 3 };
  const entries: OptionEntry[] = [];
  for (const role of openRolesOf(draft, side)) {
    for (const id of shortlistFor(ctx, draft, side, role, needs, taken, sizes)) {
      entries.push({ id, role, q: quickGain(draft, side, id, role, needs) });
    }
  }
  entries.sort((a, b) => b.q - a.q || a.id.localeCompare(b.id));
  if (ctx.tableCache.size > 20000) ctx.tableCache.clear();
  ctx.tableCache.set(k, entries);
  return entries;
}

const ROLE_POTENTIAL_WEIGHTS = [0.68, 0.20, 0.08, 0.04];

/**
 * Potencial monotónico de un lado sobre sus roles abiertos:
 * pondera las top-4 alternativas disponibles en cada rol abierto (`W = [0.68, 0.20, 0.08, 0.04]`)
 * y otorga mayor peso estratégico (×2.0) a roles donde el rival ya fijó su campeón
 * (exposición real a counterpick). Garantiza monotonicidad estricta respecto a `exclude`
 * (banear un campeón nunca puede aumentar el potencial del rival).
 */
export function simulatePotentials(
  ctx: EvalContext,
  draft: DraftState,
  exclude?: Set<string>
): Record<Side, number | null> {
  const nt = nextTurn(draft);
  const idx = nt?.index ?? DRAFT_ORDER.length;
  if (idx >= DRAFT_ORDER.length) return { BLUE: null, RED: null };

  const normEx = exclude ? new Set([...exclude].map(norm)) : null;
  const useCompact = !exclude && nt?.type === 'PICK';

  const evalSide = (side: Side): number | null => {
    const roles = openRolesOf(draft, side);
    if (!roles.length) return null;
    const table = optionTable(ctx, draft, side, useCompact);
    let wSum = 0;
    let wTot = 0;

    for (const role of roles) {
      const top: number[] = [];
      const seen = new Set<string>();
      for (const e of table) {
        if (e.role !== role) continue;
        const nid = norm(e.id);
        if (seen.has(nid) || (normEx && normEx.has(nid))) continue;
        seen.add(nid);
        top.push(e.q);
        if (top.length >= ROLE_POTENTIAL_WEIGHTS.length) break;
      }
      if (!top.length) {
        wSum += 40;
        wTot += 1;
        continue;
      }
      let rp = 0;
      let rw = 0;
      for (let i = 0; i < top.length; i++) {
        rp += ROLE_POTENTIAL_WEIGHTS[i] * top[i];
        rw += ROLE_POTENTIAL_WEIGHTS[i];
      }
      const roleW = confirmedOpponentAt(draft, side, role) ? 2.0 : 1.0;
      wSum += roleW * (rp / rw);
      wTot += roleW;
    }

    return wTot > 0 ? wSum / wTot : null;
  };

  return { BLUE: evalSide('BLUE'), RED: evalSide('RED') };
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
  const f = (Math.max(0, 5 - filledPicks(draft, perspective).length) + Math.max(0, 5 - filledPicks(draft, other).length)) / 10;
  const term = potP !== null && potO !== null ? POTENTIAL_WEIGHT * f * (potP - potO) : 0;
  // Evidencia mecánica: término único y acotado, aparte de línea/composición (no se duplica en Lane ni Composition).
  const mech = mechanicalAssessment(draft, perspective).net;
  const v = Math.max(0, Math.min(100, real.overall + term + mech));
  if (ctx.valueCache.size > 40000) ctx.valueCache.clear();
  ctx.valueCache.set(key, v);
  return v;
}

/* ────────── Análisis contextual competitivo (bans, proyección rival y vulnerabilidades) ────────── */

export interface CompetitiveBanThreat {
  score: number;
  denial: number;
  selfLoss: number;
  role?: Role;
  replacement?: string;
  drop: number;
  reasons: string[];
  concrete: boolean;
}

/**
 * Evalúa por qué banear `champId` tiene sentido en este draft específico (sin sesgos de meta global).
 * Combina: (a) salto de sinergia/combo si lo toma el rival con sus picks actuales; (b) ruptura de nuestra
 * composición o counter directo sobre roles propios ya revelados o bajo foco; (c) brecha real de reemplazo.
 */
/**
 * Amenaza de un ban sobre los roles propios bajo "Foco rol propio": cuánto castiga el campeón (en esa línea) a lo que
 * el equipo realmente jugaría ahí (el campeón ya asignado, o las mejores opciones propias abiertas del rol), descontando
 * que si ya hay una buena respuesta propia el ban vale menos. Es contextual: depende de las opciones y del draft actual.
 */
export function focusLaneThreat(
  ctx: EvalContext,
  draft: DraftState,
  side: Side,
  champId: string,
  focusRoles: Role[]
): { threat: number; viable: boolean; role?: Role; vs?: string } {
  const rival: Side = side === 'BLUE' ? 'RED' : 'BLUE';
  const rivalOpen = openRolesOf(draft, rival);
  const targetRoles = focusRoles.filter(r => rivalOpen.includes(r));
  const tableS = optionTable(ctx, draft, side, true);
  const mine = filledPicks(draft, side).filter(p => p.championId);
  let best = { threat: 0, viable: false, role: undefined as Role | undefined, vs: undefined as string | undefined };
  for (const r of targetRoles) {
    const tier = getRoleViabilityAssessment(champId, r, []).tier;
    if (tier === 'NON_VIABLE' || tier === 'OFF_META_PLAYABLE' || tier === 'STRUCTURALLY_COSTLY') continue;
    const occupant = mine.find(p => p.role === r && p.isAssigned !== false);
    const refs = occupant?.championId
      ? [occupant.championId]
      : tableS.filter(e => e.role === r).slice(0, 3).map(e => e.id);
    if (!refs.length) {
      if (!best.viable) best = { threat: 0, viable: true, role: r, vs: undefined };
      continue;
    }
    const edges = refs.map(ref => laneValueCached(champId, r, ref) - 50);
    const meanEdge = edges.reduce((a, b) => a + b, 0) / edges.length;
    const myBestAnswer = Math.max(...refs.map(ref => laneValueCached(ref, r, champId)));
    const discount = 1 - Math.min(0.6, Math.max(0, (myBestAnswer - 50) / 25));
    // Cuán probable y fuerte es que el rival lo juegue en ESA línea: rol principal pesa más que un flex ocasional,
    // y la calidad estructural del campeón en el rol (frente a lo que ya necesita el rival) suma amenaza.
    const roleWeight = getChampionRoleProfile(champId).primaryRole === r ? 1 : 0.5;
    const quality = Math.max(0, quickGain(draft, rival, champId, r, urgentNeedsOf(draft, rival, ctx.roster)) - 50) * 0.15;
    const threat = (Math.max(0, meanEdge) * discount + quality) * roleWeight;
    if (!best.viable || threat > best.threat) {
      const worstRef = refs.reduce((a, b) => (laneValueCached(champId, r, a) >= laneValueCached(champId, r, b) ? a : b));
      best = { threat, viable: true, role: r, vs: worstRef };
    }
  }
  return best;
}

export function evaluateCompetitiveBanContext(
  ctx: EvalContext,
  draft: DraftState,
  side: Side,
  champId: string,
  focusRoles?: Role[]
): CompetitiveBanThreat {
  const rival: Side = side === 'BLUE' ? 'RED' : 'BLUE';
  const rolesR = openRolesOf(draft, rival);
  const tableR = optionTable(ctx, draft, rival);
  const basePot = simulatePotentials(ctx, draft);
  const afterPot = simulatePotentials(ctx, draft, new Set([champId]));
  const denial =
    basePot[rival] !== null && afterPot[rival] !== null
      ? (basePot[rival] as number) - (afterPot[rival] as number)
      : 0;
  const selfLoss =
    basePot[side] !== null && afterPot[side] !== null
      ? (basePot[side] as number) - (afterPot[side] as number)
      : 0;
  const sw = { swing: denial - selfLoss, denial, selfLoss };

  let bestRole: Role | undefined;
  let replacement: string | undefined;
  let drop = 0;
  let bestQuickGap = 0;

  for (const r of rolesR) {
    const tier = getRoleViabilityAssessment(champId, r, []).tier;
    if (tier === 'NON_VIABLE' || tier === 'OFF_META_PLAYABLE' || tier === 'STRUCTURALLY_COSTLY') continue;
    const inRole = tableR.filter(e => e.role === r);
    const topAlt = inRole.find(e => norm(e.id) !== norm(champId));
    const altQ = topAlt?.q ?? 50;
    const candQ = quickGain(draft, rival, champId, r, urgentNeedsOf(draft, rival, ctx.roster));
    const gap = Math.max(0, candQ - altQ);
    if (gap > bestQuickGap) {
      bestQuickGap = gap;
      bestRole = r;
      replacement = topAlt?.id;
      drop = Math.round(gap * 10) / 10;
    }
  }

  const cap = getChampionCapabilities(champId);
  const prof = getChampionLaneProfile(champId);
  const allyFilled = filledPicks(draft, side).filter(p => p.championId);
  const rivalFilled = filledPicks(draft, rival).filter(p => p.championId);

  let enemyComboBoost = 0;
  let allyBreakBoost = 0;
  let focusBoost = 0;
  const reasons: string[] = [];

  // (a) Potencial de completar dúo o win condition en el equipo rival
  if (rivalFilled.length > 0 && bestRole) {
    const rivalCaps = rivalFilled.map(p => ({ id: p.championId!, role: p.role, cap: getChampionCapabilities(p.championId!), prof: getChampionLaneProfile(p.championId!) }));
    const enemyHasHyperAA = rivalCaps.some(e => e.cap.offensive.isOnHitHypercarry || (!e.cap.isMelee && e.cap.offensive.isAutoAttackReliant));
    const enemyHasSteroid = rivalCaps.some(e => e.cap.utility.hasEnchanterSteroid);
    const enemyHasKnockup = rivalCaps.some(e => e.cap.crowdControl.hasKnockup && e.cap.offensive.hasAOEInitiation);
    const enemyHasHookOrEngage = rivalCaps.some(e => e.cap.crowdControl.hasHook || e.cap.offensive.hasAOEInitiation);

    const candEff = getAbilityEffectProfile(champId);
    if (bestRole === 'SUPPORT' && enemyHasHyperAA && cap.utility.hasEnchanterSteroid) {
      enemyComboBoost += candEff?.onHitBuffProvider || candEff?.grantsAttackSpeed ? 1.8 : 1.1;
      reasons.push(`completa combo de hipercarry + esteroide con sus picks actuales`);
    } else if (bestRole === 'ADC' && enemyHasSteroid && (cap.offensive.isOnHitHypercarry || cap.offensive.isAutoAttackReliant)) {
      enemyComboBoost += 1.5;
      reasons.push(`capitaliza el soporte/esteroide ya mostrado por el rival`);
    } else if (enemyHasKnockup && (cap.crowdControl.hasKnockup || cap.offensive.hasAOEInitiation || cap.offensive.isChanneledUlt)) {
      enemyComboBoost += 1.3;
      reasons.push(`cierra cadena de iniciación en área con la composición rival`);
    } else if (bestRole === 'ADC' && enemyHasHookOrEngage && (ratingToLevel(prof?.allIn) >= 3 || ratingToLevel(prof?.earlyPower) >= 3)) {
      enemyComboBoost += 1.1;
      reasons.push(`castiga bot 2v2 junto a su iniciación`);
    }
  }

  // (b) Amenaza directa contra nuestra composición o carriles ya mostrados
  if (allyFilled.length > 0) {
    const allyCaps = allyFilled.map(p => ({ id: p.championId!, role: p.role, assigned: p.isAssigned !== false, cap: getChampionCapabilities(p.championId!), prof: getChampionLaneProfile(p.championId!) }));
    const ourDashes = allyCaps.filter(a => a.cap.mobility.dashIntensity === 'HIGH' || a.cap.mobility.hasBlinks).length;
    const ourTanks = allyCaps.filter(a => a.cap.utility.inflatedResistancesTank).length;
    const ourHyperOrSquishies = allyCaps.filter(a => !a.cap.isMelee && !a.cap.utility.inflatedResistancesTank).length;
    const ourWombo = allyCaps.filter(a => a.cap.offensive.hasAOEInitiation).length;

    if (ourDashes >= 1 && (cap.crowdControl.createsAntiDashZone || cap.crowdControl.hasGrounding || cap.crowdControl.hasPointAndClickCC)) {
      allyBreakBoost += ourDashes >= 2 ? 1.8 : 1.0;
      reasons.push(`frena la movilidad de nuestra alineación (${ourDashes} amenaza(s) de dash)`);
    }
    if (ourTanks >= 1 && (cap.offensive.hasTrueDamage || cap.offensive.hasPercentMaxHp)) {
      allyBreakBoost += ourTanks >= 2 ? 1.6 : 0.9;
      reasons.push(`tritura nuestra primera línea (${ourTanks} tanque(s))`);
    }
    if (ourWombo >= 2 && (cap.crowdControl.hasDisengagePeel || cap.defensive.hasAllyRescue || cap.crowdControl.createsAntiDashZone)) {
      allyBreakBoost += 1.5;
      reasons.push(`corta nuestra iniciación agrupada / wombo`);
    }
    if (ourHyperOrSquishies >= 2 && cap.isMelee && (cap.mobility.dashIntensity === 'HIGH' || cap.mobility.hasBlinks)) {
      allyBreakBoost += 1.1;
      reasons.push(`amenaza flanqueo directo a nuestra retaguardia`);
    }

    // Counter directo de línea a un aliado ya asignado
    for (const a of allyCaps) {
      if (!a.assigned || !a.role || !rolesR.includes(a.role)) continue;
      const laneEdge = laneValueCached(champId, a.role, a.id);
      if (laneEdge >= 56) {
        const boost = Math.min(2.2, (laneEdge - 54) * 0.3);
        const focused = focusRoles?.includes(a.role) ? 1.35 : 1.0;
        allyBreakBoost += boost * focused;
        reasons.push(`contrarresta directo en ${a.role} a ${championName(a.id, ctx.roster)} (${Math.round(laneEdge)}/100)`);
      }
    }
  }

  // (c) Foco rol propio: el ban se mide contra lo que el equipo jugaría en ese rol; fuera del foco pierde prioridad.
  if (focusRoles && focusRoles.length > 0) {
    const f = focusLaneThreat(ctx, draft, side, champId, focusRoles);
    if (f.viable) {
      focusBoost += Math.min(4, 0.75 + f.threat * 0.4);
      if (f.threat >= 1.5 && f.vs) {
        reasons.unshift(`castiga en ${f.role} a ${championName(f.vs, ctx.roster)} (${Math.round(50 + f.threat)}/100 de ventaja de línea)`);
      } else if (!reasons.length) {
        reasons.push(`limita opciones rivales directas en el rol bajo foco (${f.role})`);
      }
    } else {
      focusBoost -= 1.5;
    }
  }

  if (drop >= 2.5 && bestRole) {
    reasons.unshift(`brecha de ${drop.toFixed(1)} pts en ${bestRole}${replacement ? ` frente a ${championName(replacement, ctx.roster)}` : ''}`);
  }

  const score = Math.round((sw.swing + enemyComboBoost + allyBreakBoost + focusBoost) * 100) / 100;
  const concrete = reasons.length > 0 || sw.denial >= 0.4 || drop >= 2.5;
  return {
    score,
    denial: sw.denial,
    selfLoss: sw.selfLoss,
    role: bestRole,
    replacement,
    drop,
    reasons: [...new Set(reasons)].slice(0, 3),
    concrete,
  };
}

/**
 * Proyecta los arquetipos probables que la composición rival ya está construyendo o puede cerrar,
 * respetando roles ocultos (`isAssigned === false`) mediante `resolveSideRoleConstraints`.
 */
export function projectRivalArchetypes(
  draft: DraftState,
  allySide: Side,
  roster: Champion[]
): string[] {
  const rival: Side = allySide === 'BLUE' ? 'RED' : 'BLUE';
  const filled = filledPicks(draft, rival).filter(p => p.championId);
  if (!filled.length) return [];

  const allySlots = filledPicks(draft, allySide).filter(p => p.championId);
  const constraintMap = getSideRoleConstraintMap(filled);
  const openR = openRolesOf(draft, rival);
  const lines: string[] = [];

  let engageCount = 0;
  let knockupCount = 0;
  let pokeCount = 0;
  let diveCount = 0;
  let peelCount = 0;
  let hyperCount = 0;
  let tankCount = 0;
  let pickTools = 0;

  for (const s of filled) {
    const cid = s.championId!;
    const cap = getChampionCapabilities(cid);
    const lp = getChampionLaneProfile(cid);
    const c = constraintMap.get(norm(cid));
    const roleTag = s.isAssigned !== false && s.role
      ? s.role
      : c?.determinedRole
        ? `${c.determinedRole} deducido`
        : `${(c?.possibleRoles || getChampionRoleProfile(cid).plausibleRoles).slice(0, 3).join('/')}?`;
    if (s.isAssigned === false) {
      lines.push(`${championName(cid, roster)} (${roleTag}): mantiene ambigüedad sobre ${openR.length} rol(es) abierto(s).`);
    }
    if (cap.offensive.hasAOEInitiation) engageCount++;
    if (cap.crowdControl.hasKnockup) knockupCount++;
    if (!cap.isMelee && (cap.attackRange >= 575 || ratingToLevel(lp?.poke) >= 4)) pokeCount++;
    if (cap.mobility.dashIntensity === 'HIGH' || cap.mobility.hasBlinks) diveCount++;
    if (cap.utility.hasEnchanterSteroid || cap.crowdControl.hasDisengagePeel || cap.defensive.hasAllyRescue) peelCount++;
    if (!cap.isMelee && (cap.offensive.isOnHitHypercarry || cap.offensive.isAutoAttackReliant)) hyperCount++;
    if (cap.utility.inflatedResistancesTank) tankCount++;
    if (cap.crowdControl.hasHook || cap.crowdControl.hasPointAndClickCC || cap.offensive.hasMajorProjectileUlt) pickTools++;
  }

  const archetypes: string[] = [];
  if (engageCount >= 2 || knockupCount >= 2) archetypes.push('Wombo Combo / Iniciación en área');
  if (diveCount >= 2 || (engageCount >= 1 && diveCount >= 1)) archetypes.push('Dive / Flanqueo sobre retaguardia');
  if (pokeCount >= 2) archetypes.push('Poke / Asedio de rango largo');
  if ((hyperCount >= 1 && peelCount >= 1) || hyperCount >= 2) archetypes.push('Protect the Carry / Escalado sostenido');
  if (pickTools >= 2) archetypes.push('Pick / Aislamiento en rotaciones');
  if (tankCount >= 2) archetypes.push('Doble frontline Front-to-Back');
  if (!archetypes.length && filled.length >= 1) {
    const c0 = getChampionCapabilities(filled[0].championId!);
    const openNeedNote = c0.offensive.isOnHitHypercarry || c0.offensive.isAutoAttackReliant
      ? 'Base de carry sostenido: puede escalar con enchanter/peel o tanque de frontline.'
      : c0.utility.hasEnchanterSteroid
        ? 'Pieza de habilitación/peel: busca carry de autoataques o bruiser móvil aún por elegir.'
        : c0.offensive.hasAOEInitiation
          ? 'Iniciación en área ya visible: puede ampliar a wombo o colapso rápido en los roles abiertos.'
          : 'Plan rival abierto según sus roles sin revelar.';
    lines.push(openNeedNote);
  }
  if (archetypes.length) {
    lines.unshift(`Tendencia rival proyectada: ${archetypes.slice(0, 2).join(' + ')}${openR.length ? ` (aún puede reforzar con ${openR.join(', ')})` : ''}.`);
  }
  if (allySlots.length > 0 && diveCount >= 1 && allySlots.some(a => !getChampionCapabilities(a.championId!).isMelee && !getChampionCapabilities(a.championId!).utility.inflatedResistancesTank)) {
    lines.push(`Riesgo activo: el rival ya muestra presión de dive (${diveCount} fuente(s)); priorizar cobertura y visión de flanco.`);
  }
  return [...new Set(lines)].slice(0, 4);
}

/**
 * Detecta qué picks propios ya revelados quedan expuestos ante los roles rivales aún abiertos.
 */
export function detectAllyVulnerabilities(
  draft: DraftState,
  allySide: Side,
  roster: Champion[]
): string[] {
  const rival: Side = allySide === 'BLUE' ? 'RED' : 'BLUE';
  const allyFilled = filledPicks(draft, allySide).filter(p => p.championId);
  const rivalOpen = openRolesOf(draft, rival);
  if (!allyFilled.length || !rivalOpen.length) return [];

  const taken = takenSet(draft);
  const out: string[] = [];
  for (const s of allyFilled) {
    if (s.isAssigned === false || !s.role || s.role === 'JUNGLE') continue;
    if (!rivalOpen.includes(s.role)) continue;
    const exp = earlyRevealExposure(draft, allySide, s.championId!, s.role);
    if (exp.worstCounterId && exp.worstCounterScore && exp.worstCounterScore >= 54.5) {
      out.push(`${championName(s.championId!, roster)} (${s.role}) expuesto a counter abierto (${championName(exp.worstCounterId, roster)}, ${exp.worstCounterScore.toFixed(1)}/100).`);
      continue;
    }
    const counters = counterRank(s.role, s.championId!).filter(c => !taken.has(norm(c.id)));
    if (counters[0] && counters[0].lane >= 55) {
      out.push(`${championName(s.championId!, roster)} (${s.role}) expuesto ante ${championName(counters[0].id, roster)} disponible.`);
    }
  }
  return out.slice(0, 3);
}
