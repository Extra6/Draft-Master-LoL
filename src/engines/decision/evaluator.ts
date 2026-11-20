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
import { ALL_ROLES, getRoleViabilityAssessment } from '../../utils/championRoles';
import { getChampionCapabilities } from '../../utils/championCapabilities';
import { getChampionLaneProfile } from '../../utils/championLaneProfiles';
import { calculateLaneValue } from '../../utils/laneValueEngine';
import { evaluateCompositionValue, TeamCompositionParticipant } from '../../utils/compositionValueEngine';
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

function boundedSet<K, V>(m: Map<K, V>, k: K, v: V) {
  if (m.size > MAX_CACHE) m.clear();
  m.set(k, v);
}

export function clearPureCaches() {
  [mechCache, strategicCache, compCache, laneCache, needsCache, quickCache, counterCache, staticRankCache, needPoolCache].forEach(m => m.clear());
}

const teamKey = (t: TeamCompositionParticipant[]) =>
  t.map(p => `${norm(p.championId)}@${p.role}${p.roleConfirmed === false ? '?' : ''}`).sort().join(',');

/* ───────────────────── Valor realizado ───────────────────── */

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
    const e = E.get(role);
    if (!a || !e || a.roleConfirmed === false || e.roleConfirmed === false) continue;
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
    if (getRoleViabilityAssessment(c.id, role, c.tags).tier === 'NON_VIABLE') continue;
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

/** Oponente confirmado en el mismo rol (si existe). */
export function confirmedOpponentAt(draft: DraftState, side: Side, role: Role): string | null {
  const enemy: Side = side === 'BLUE' ? 'RED' : 'BLUE';
  const e = filledPicks(draft, enemy).find(p => p.role === role && p.isAssigned !== false);
  return e?.championId || null;
}

/**
 * Ganancia rápida 0-100 de colocar `champId` en `role` para `side`:
 * 40% matchup de línea (o seguridad ciega si no hay rival), 35% encaje estructural en el rol,
 * 25% cobertura de necesidades urgentes. Es una aproximación barata: la evaluación exacta
 * de un pick siempre pasa por `realizedValue`.
 */
export function quickGain(draft: DraftState, side: Side, champId: string, role: Role, needs: string[]): number {
  const opp = confirmedOpponentAt(draft, side, role);
  const k = `${side}|${norm(champId)}|${role}|${norm(opp)}|${needs.join('+')}`;
  const hit = quickCache.get(k);
  if (hit !== undefined) return hit;
  const lane = opp
    ? laneValueCached(champId, role, opp)
    : calculateDeterministicBlindPickLaneValue(champId, role, getChampionCapabilities(champId)).score;
  const st = staticScore(champId, role, []) ?? 0;
  const q = 0.4 * lane + 0.35 * st + 0.25 * needFit(champId, needs);
  boundedSet(quickCache, k, q);
  return q;
}

/** Shortlist semi-dinámica de candidatos por rol: estático + counters de línea + necesidades. */
export function shortlistFor(
  ctx: EvalContext,
  draft: DraftState,
  side: Side,
  role: Role,
  needs: string[],
  taken: Set<string>,
  sizes = { statics: 10, counters: 6, perNeed: 3 }
): string[] {
  const out = new Set<string>();
  const ok = (id: string) => ctx.rosterIds.has(norm(id)) && !taken.has(norm(id));
  let n = 0;
  for (const e of staticRank(ctx, role)) {
    if (!ok(e.id)) continue;
    out.add(e.id);
    if (++n >= sizes.statics) break;
  }
  const opp = confirmedOpponentAt(draft, side, role);
  if (opp) {
    n = 0;
    for (const e of counterRank(role, opp)) {
      if (!ok(e.id)) continue;
      out.add(e.id);
      if (++n >= sizes.counters) break;
    }
  }
  for (const need of needs) {
    n = 0;
    for (const id of needPool(ctx, role, need)) {
      if (!ok(id)) continue;
      out.add(id);
      if (++n >= sizes.perNeed) break;
    }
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

/**
 * Simula, de forma greedy y determinista, los picks que quedan según DRAFT_ORDER:
 * en cada turno el lado toma su mejor opción disponible para un rol aún abierto.
 * El potencial de cada lado es la ganancia rápida media de lo que logra conseguir.
 * Incorpora el orden de selección (quién elige primero) y el valor de reemplazo:
 * quitar un campeón (ban) solo cuesta lo que separa a ese campeón de su reemplazo real.
 * `exclude` permite medir el efecto de un ban sin reconstruir las tablas.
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
  const used = new Set<string>();
  if (exclude) exclude.forEach(id => used.add(norm(id)));
  const got: Record<Side, number[]> = { BLUE: [], RED: [] };
  for (const t of turns) {
    if (!open[t.side].size) continue;
    const entry = tables[t.side].find(e => open[t.side].has(e.role) && !used.has(norm(e.id)));
    if (entry) {
      used.add(norm(entry.id));
      open[t.side].delete(entry.role);
      got[t.side].push(entry.q);
    } else {
      open[t.side].delete([...open[t.side]][0]);
      got[t.side].push(40); // sin opciones viables ⇒ potencial bajo (no neutro)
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
export interface MechanicalAssessment { net: number; items: MechanicalItem[] }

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

    const preScored = [...dedup.values()].map(i => {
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
    return outItems.sort((a, b) => b.points - a.points || a.id.localeCompare(b.id)).slice(0, 3);
  };

  // Cálculo simétrico: garantiza suma cero net(BLUE) + net(RED) === 0
  const usRaw = scoreSide(perspective, other);
  const themRaw = scoreSide(other, perspective);
  const us: MechanicalItem[] = usRaw.map(x => ({ ...x, benefits: 'US' }));
  const them: MechanicalItem[] = themRaw.map(x => ({ ...x, benefits: 'THEM' }));
  const sum = (arr: MechanicalItem[]) => arr.reduce((t, x, k) => t + x.points * MECH_DIMINISH[k], 0);
  const net = Math.max(-MECH_CAP, Math.min(MECH_CAP, sum(us) - sum(them)));
  const out = { net: +net.toFixed(3), items: [...us, ...them] };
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
