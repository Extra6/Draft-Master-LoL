/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { OFFICIAL_173_CHAMPIONS } from './officialChampionsData';
import { getChampionCapabilities, ChampionCapabilities } from './championCapabilities';
import { getChampionLaneProfile, ChampionLaneProfile, LaneRating } from './championLaneProfiles';
import { calculateLaneValue } from './laneValueEngine';
import { isGeneralizedSplitPusher, isPeelerChampion } from './relationshipEngine';
import { getChampionRoleProfile } from './championRoles';
import { getAbilityModels } from '../engines/interactions';
import { analyzeHolisticInteraction } from '../engines/composition/compInteractionEngine';

export type Role = 'TOP' | 'JUNGLE' | 'MID' | 'ADC' | 'SUPPORT';

export interface RoleResourceEconomy {
  unconventionalAssignments: {
    championId: string;
    role: Role;
    lostFunctions: string[];
    gainedFunctions: string[];
    resourceImpact: string;
    demandsOnOtherPositions: string[];
  }[];
  coherenceVerdict: 'COHERENT_COMPENSATION' | 'STRUCTURALLY_COSTLY' | 'STANDARD_DISTRIBUTION';
  missingCoreFunctions: string[];
  explanation: string;
}

export interface TeamCompositionParticipant {
  championId: string;
  role: Role;
  roleConfirmed?: boolean;
}

export interface CompositionMatchupInput {
  allyTeam: TeamCompositionParticipant[];
  enemyTeam: TeamCompositionParticipant[];
}

export type CompositionVerdict =
  | 'EXTREMELY_DISADVANTAGED'
  | 'DISADVANTAGED'
  | 'SLIGHTLY_DISADVANTAGED'
  | 'NEUTRAL'
  | 'SLIGHTLY_FAVORED'
  | 'FAVORED'
  | 'EXTREMELY_FAVORED';

export interface InteractionBreakdown {
  engage: string;
  disengage: string;
  frontline: string;
  backlineAccess: string;
  damageProfile: string;
  rangeAndSpacing: string;
  waveAndObjectives: string;
  splitPush: string;
  pickPotential: string;
  teamfightStructure: string;
}

export type DraftPhase = 'EARLY' | 'MID' | 'LATE' | 'COMPLETE';
export type WinConditionState = 'UNRESOLVED' | 'NO_WAR_CONDITION_YET' | 'WEAK_WIN_CONDITION' | 'CLEAR_WIN_CONDITION';

export interface DraftCompletenessInfo {
  knownPicks: number;
  unknownSlots: number;
  knownEnemyPicks: number;
  unknownEnemySlots: number;
  draftPhase: DraftPhase;
  isDraftComplete: boolean;
}

export type WinConditionType =
  | 'FRONT_TO_BACK_TEAMFIGHT'
  | 'DIVE_ASSASSINATION'
  | 'ANTI_DIVE_PEEL'
  | 'WOMBO_COMBO'
  | 'POKE_SIEGE'
  | 'SPLIT_PUSH_PRESSURE'
  | 'PICK_ISOLATION'
  | 'CATCH_COLLAPSE'
  | 'PROTECT_THE_HYPERCARRY'
  | 'SCALING_INSURANCE'
  | 'OBJECTIVE_CONTROL'
  | 'EARLY_TEMPO_SNOWBALL'
  | 'DISENGAGE_COUNTER_ENGAGE'
  | 'SIDE_LANE_PRESSURE'
  | 'ZONE_CONTROL'
  | 'SKIRMISH_PRESSURE';

export type LedgerCategory =
  | 'WIN_CONDITION_EXECUTION'
  | 'ENGAGE_DISENGAGE'
  | 'FRONTLINE_DURABILITY'
  | 'BACKLINE_ACCESS_PROTECTION'
  | 'DAMAGE_PROFILE_RESISTANCE'
  | 'RANGE_SPACING_ZONE'
  | 'WAVE_OBJECTIVE_TEMPO'
  | 'SPLIT_PUSH_MAP_PRESSURE'
  | 'PICK_ISOLATION'
  | 'TEAMFIGHT_STRUCTURE'
  | 'EXECUTION_REDUNDANCY'
  | 'TEMPORAL_SCALING_TRANSITION';

export interface MechanicalTraceEvent {
  mechanicalEventId: string;
  category: LedgerCategory;
  sourceChampions: string[];
  sourceChampionId: string;
  sourceMechanics: string[];
  sourceMechanic: string;
  targetChampions: string[];
  targetChampionId: string;
  targetMechanics: string[];
  targetMechanic: string;
  context: string;
  counterplay: string;
  consequence: string;
  netShift: number;
  /** Contribución marginal tras descontar ventajas ya cubiertas (ver CompositionLedger.getEffectiveShifts). */
  effectiveShift?: number;
  accepted: boolean;
  rejectionReason?: string;
}

export interface CompositionValueAnalysis {
  compositionValue: number;
  verdict: CompositionVerdict;
  primaryWinCondition: string;
  secondaryWinCondition?: string;
  enemyWinCondition: string;
  enemyCounterCondition: string;
  potentialWinConditions: string[];
  realizableWinConditions: string[];
  strategicAdvantages: string[];
  strategicDisadvantages: string[];
  interactionBreakdown: InteractionBreakdown;
  keyInteractions: string[];
  executionDependencies: string[];
  redundancy: string[];
  adaptationOptions: string[];
  compositionExplanation: string;
  trace?: MechanicalTraceEvent[];
  mechanicalAdvantageCount?: number;
  mechanicalIntensitySum?: number;
  roleEconomy?: RoleResourceEconomy;
  detailedPlans?: PlanViability[];
  executionConstraints?: string[];
  draftCompleteness?: DraftCompletenessInfo;
  confirmedAspects?: string[];
  unresolvedAspects?: string[];
  conditionalRisks?: string[];
  winConditionState?: WinConditionState;
}

export interface CompositionLedgerEntry {
  category: LedgerCategory;
  interactionId: string;
  sourceChampions: string[];
  sourceTools: string[];
  targetChampions: string[];
  targetTools: string[];
  causalEvent: string;
  counterplay: string;
  netShift: number;
  strategicAdvantage?: string;
  strategicDisadvantage?: string;
}

export type DamageType = 'PHYSICAL' | 'MAGIC' | 'MIXED' | 'TRUE';

/**
 * Backward compatibility descriptive tools (non-quantitative).
 */
export interface InitiatorTool { championId: string; }
export interface PeelDisengageTool { championId: string; }
export interface FlankDiverTool { championId: string; }
export interface FrontlineAnchorTool { championId: string; }
export interface SustainedShredTool { championId: string; }
export interface ArtilleryPokerTool { championId: string; }
export interface SideLaneDuelistTool { championId: string; }
export interface HypercarryTool { championId: string; }
export interface WomboSetupTool { championId: string; }
export interface WomboConsumerTool { championId: string; }

export interface TeamSystemProfile {
  participants: TeamCompositionParticipant[];
  capabilities: Map<string, ChampionCapabilities>;
  laneProfiles: Map<string, ChampionLaneProfile>;
  // Kept as descriptive, strictly non-quantitative arrays
  initiators: InitiatorTool[];
  peelDisengageTools: PeelDisengageTool[];
  flankDivers: FlankDiverTool[];
  frontlineAnchors: FrontlineAnchorTool[];
  sustainedShredders: SustainedShredTool[];
  artilleryPokers: ArtilleryPokerTool[];
  sideLaneDuelists: SideLaneDuelistTool[];
  hypercarries: HypercarryTool[];
  womboSetups: WomboSetupTool[];
  womboConsumers: WomboConsumerTool[];
}

export type PlanViabilityStatus = 'UNRESOLVED' | 'WEAK' | 'VIABLE' | 'STRONG';

export interface PlanViability {
  winCondition: WinConditionType;
  realizable: boolean;
  status: PlanViabilityStatus;
  score: number;
  responsibleChampions: string[];
  plan?: string;
  prerequisites: string[];
  limitations: string[];
  counterEvidence: string[];
  counterplay?: string[];
  reasons: string[];
}

/**
 * Converts discrete LaneRating to a numeric intensity level (0 to 4).
 */
export function ratingToLevel(rating?: LaneRating): number {
  switch (rating) {
    case 'VERY_HIGH': return 4;
    case 'HIGH': return 3;
    case 'MEDIUM': return 2;
    case 'LOW': return 1;
    case 'NONE':
    default: return 0;
  }
}

/**
 * Normalizes champion IDs to lower-case alphanumeric canonical string
 */
export function normalizeId(id: string): string {
  return id.replace(/[^a-zA-Z0-9]/g, '').toLowerCase();
}

/**
 * Derives primary combat damage type derived purely from factual champion capabilities.
 * ZERO tag/class heuristics, ZERO hardcoded champion lists.
 */
export function deriveChampionDamageType(championId: string, cap: ChampionCapabilities | null): DamageType {
  if (cap?.damageProfile?.primaryStyle) {
    return cap.damageProfile.primaryStyle;
  }
  return 'PHYSICAL';
}

function symmetricRound(val: number): number {
  return val >= 0 ? Math.round(val) : -Math.round(-val);
}

export function mapShiftToCompositionValue(totalShift: number, saturationThreshold = 42.0): number {
  if (totalShift === 0) return 50;
  const u = Math.max(-1.0, Math.min(1.0, totalShift / saturationThreshold));
  const g = 1.5 * u - 0.5 * Math.pow(u, 3);
  const dampenedShift = g * 50.0;
  const shift = symmetricRound(dampenedShift);
  return Math.max(0, Math.min(100, 50 + shift));
}


// -----------------------------------------------------------------------------
// HELPERS COMPARTIDOS (módulo único: composición y evaluador usan la misma definición)
// -----------------------------------------------------------------------------

const hardCcUltCache = new Map<string, boolean>();
/** true si el ultimate (R) del campeón aplica control duro según su modelo de habilidades. */
export function hasHardCcUlt(id: string): boolean {
  const k = id.toLowerCase();
  const hit = hardCcUltCache.get(k);
  if (hit !== undefined) return hit;
  const v = getAbilityModels(id).some(m => m.key === 'R' && m.hardCc.length > 0);
  hardCcUltCache.set(k, v);
  return v;
}

/** Melee en peleas de equipo (usa el perfil de ataque cuando existe). */
export function isMeleeTfOf(_id: string, cap: ChampionCapabilities): boolean {
  return cap.attackProfile ? cap.attackProfile.isMeleeTeamfight : cap.isMelee;
}

// -----------------------------------------------------------------------------
// CARRY PROTECTION: cobertura por amenaza concreta
// -----------------------------------------------------------------------------

export interface CarryThreatCoverage {
  id: 'DIVE' | 'LOCKDOWN';
  /** Enemigos reveladas que generan la amenaza. */
  enemies: string[];
  /** Aliados que cubren (distintos del carry). */
  coveredBy: string[];
  tools: string[];
  /** 0..1: fracción de la amenaza cubierta por las herramientas concretas disponibles. */
  coveredFraction: number;
}

export interface CarryProtectionAssessment {
  threats: CarryThreatCoverage[];
  /** Aliados que cubren al menos una amenaza. */
  coverers: string[];
  /** Fracción media de cobertura (0..1) o null si no hay amenazas reveladas (desconocido, no "cubierto"). */
  coverage: number | null;
}

/**
 * Protección del carry medida contra las amenazas REALES del rival revelado, con herramientas concretas:
 *  - DIVE (melee con dash/blink no tanque): una zona anti-dash cubre todas; control duro o desenganche cubre
 *    un diver por herramienta; el rescate aliado cubre un diver; un melee sin alcance no cubre si hay varios divers.
 *  - LOCKDOWN (gancho, supresión, destierro): lo cubren el muro de proyectiles, el rescate aliado, el control duro
 *    de un aliado a distancia, o el propio carry (escudo de hechizo, invulnerabilidad, intangibilidad, blink).
 * Una herramienta que cubre una amenaza ya cubierta por otro aliado NO suma (redundancia). Sin amenazas
 * reveladas devuelve coverage=null: no se asume protección ni desprotección.
 */
export function assessCarryProtection(
  hyper: EvaluatedParticipant,
  allySquad: EvaluatedParticipant[],
  enemySquad: EvaluatedParticipant[]
): CarryProtectionAssessment {
  const divers = enemySquad.filter(b => b.cap.isMelee && (b.cap.mobility.dashIntensity === 'HIGH' || b.cap.mobility.hasBlinks) && !b.cap.utility.inflatedResistancesTank);
  const lockers = enemySquad.filter(b => b.cap.crowdControl.hasHook || b.cap.crowdControl.hasSuppression || b.cap.crowdControl.hasBanishToRealm);
  const allies = allySquad.filter(p => p !== hyper);
  const threats: CarryThreatCoverage[] = [];

  const isAllyProtectionProvider = (p: EvaluatedParticipant): boolean => {
    const isPrimaryCarry = Boolean(
      p.cap.offensive?.isOnHitHypercarry ||
      (!p.cap.isMelee && p.cap.offensive?.isAutoAttackReliant && p.cap.attackRange >= 525 && !p.cap.utility?.hasEnchanterSteroid)
    );
    if (isPrimaryCarry) return false;
    if (p.cap.isMelee && !p.cap.utility?.inflatedResistancesTank && !p.cap.utility?.hasEnchanterSteroid && !p.cap.defensive?.hasAllyRescue) {
      return false;
    }
    return true;
  };

  if (divers.length) {
    const zone = allies.filter(p => p.cap.crowdControl.createsAntiDashZone);
    const hard = allies.filter(p =>
      !p.cap.crowdControl.createsAntiDashZone &&
      isAllyProtectionProvider(p) &&
      (p.cap.crowdControl.hasDisengagePeel || p.cap.crowdControl.hasPointAndClickCC || p.cap.crowdControl.hasSuppression || p.cap.defensive.hasAllyRescue) &&
      (divers.length <= 1 || !p.cap.isMelee)
    );
    const selfCover = hyper.cap.defensive.hasSpellShield || hyper.cap.defensive.hasInvulnerability || hyper.cap.defensive.hasUntargetability;
    const coverCount = zone.length ? divers.length : Math.min(divers.length, hard.length + (selfCover ? 1 : 0));
    const coveredBy = [...zone, ...hard].map(p => p.championId);
    const tools = [...new Set([...zone.map(() => 'createsAntiDashZone'), ...hard.map(p => p.cap.defensive.hasAllyRescue ? 'hasAllyRescue' : p.cap.crowdControl.hasDisengagePeel ? 'hasDisengagePeel' : 'hardCC')])];
    threats.push({ id: 'DIVE', enemies: divers.map(d => d.championId), coveredBy, tools, coveredFraction: divers.length ? Math.min(1, coverCount / divers.length) : 0 });
  }

  if (lockers.length) {
    const selfCover = hyper.cap.defensive.hasSpellShield || hyper.cap.defensive.hasInvulnerability || hyper.cap.defensive.hasUntargetability || hyper.cap.mobility.hasBlinks;
    const cov = allies.filter(p =>
      isAllyProtectionProvider(p) && (
        p.cap.defensive.hasProjectileWall || p.cap.defensive.hasAllyRescue ||
        (!p.cap.isMelee && (p.cap.crowdControl.hasPointAndClickCC || p.cap.crowdControl.hasSuppression))
      )
    );
    const covered = selfCover ? 1 : cov.length ? Math.min(1, cov.length / lockers.length) : 0;
    threats.push({
      id: 'LOCKDOWN', enemies: lockers.map(d => d.championId),
      coveredBy: cov.map(p => p.championId),
      tools: [...new Set(cov.map(p => p.cap.defensive.hasProjectileWall ? 'hasProjectileWall' : p.cap.defensive.hasAllyRescue ? 'hasAllyRescue' : 'rangedHardCC'))],
      coveredFraction: covered,
    });
  }

  const coverers = [...new Set(threats.flatMap(t => t.coveredFraction > 0 ? t.coveredBy : []))];
  const coverage = threats.length ? threats.reduce((sum, t) => sum + t.coveredFraction, 0) / threats.length : null;
  return { threats, coverers, coverage };
}

// -----------------------------------------------------------------------------
// MECHANICAL COMPOSITION LEDGER
// -----------------------------------------------------------------------------

export interface MechanicalCompositionEvent {
  mechanicalEventId: string;
  category: LedgerCategory;
  sourceChampions: string[];
  sourceMechanics: string[];
  targetChampions: string[];
  targetMechanics: string[];
  context: {
    formationContext: string;
  };
  counterplay: {
    available: boolean;
    mechanics: string[];
  };
  immediateConsequence: string;
  strategicConsequence: string;
  netShift: number;
  accepted?: boolean;
  rejectionReason?: string;
}

export class CompositionLedger {
  private events: MechanicalCompositionEvent[] = [];
  private registeredEventIds: Set<string> = new Set();

  public record(event: MechanicalCompositionEvent): boolean {
    if (this.registeredEventIds.has(event.mechanicalEventId)) {
      this.events.push({
        ...event,
        accepted: false,
        rejectionReason: `Duplicate mechanicalEventId: '${event.mechanicalEventId}' already contributed quantitatively`
      });
      return false;
    }

    this.registeredEventIds.add(event.mechanicalEventId);
    this.events.push({
      ...event,
      accepted: true
    });
    return true;
  }

  public getEvents(): readonly MechanicalCompositionEvent[] {
    return this.events;
  }

  public getAcceptedEvents(): MechanicalCompositionEvent[] {
    return this.events.filter(e => e.accepted);
  }

  /** Suma bruta (anterior): cada evento aceptado cuenta completo. Se conserva solo para comparar y para pruebas. */
  public calculateRawShift(): number {
    return this.getAcceptedEvents().reduce((sum, e) => sum + e.netShift, 0);
  }

  /**
   * Contribución estratégica MARGINAL de cada evento aceptado.
   *
   * Un evento no aporta por existir sino por la ventaja que añade a las ya contabilizadas. Cada evento
   * toca "átomos" de ventaja = (categoría estratégica × campeón involucrado). Los eventos se procesan de
   * mayor a menor magnitud (las decisivas primero, determinista por id) y cada uno aporta solo la fracción
   * de sus átomos que ninguno anterior (del mismo signo) había cubierto:
   *   efectivo = netShift × (átomos nuevos / átomos totales)
   * Así, varias facetas de la misma herramienta contra la misma amenaza (interrumpe dash, resetea dash,
   * frena la entrada) y varios campeones que resuelven el mismo problema no se suman como ventajas distintas,
   * mientras que una ventaja sobre una amenaza o dimensión nueva sí cuenta completa. Sin constantes arbitrarias.
   */
  public getEffectiveShifts(): Map<MechanicalCompositionEvent, number> {
    const out = new Map<MechanicalCompositionEvent, number>();
    const covered = { pos: new Set<string>(), neg: new Set<string>() };
    const events = this.getAcceptedEvents()
      .filter(e => e.netShift !== 0)
      .sort((a, b) => Math.abs(b.netShift) - Math.abs(a.netShift) || a.mechanicalEventId.localeCompare(b.mechanicalEventId));
    for (const e of events) {
      const pool = e.netShift > 0 ? covered.pos : covered.neg;
      const champs = [...new Set([...e.sourceChampions, ...e.targetChampions])];
      const atoms = champs.length ? champs.map(c => `${e.category}|${c}`) : [`${e.category}|SELF`];
      // Prevent one anti-dash zone ability from harvesting full credit twice across ENGAGE_DISENGAGE & BACKLINE_ACCESS_PROTECTION against the same champion
      if (e.sourceMechanics.includes('createsAntiDashZone')) {
        for (const s of e.sourceChampions) {
          for (const t of e.targetChampions) {
            atoms.push(`MECH_ANTI_DASH|${s}|${t}`);
          }
        }
      }
      const fresh = atoms.filter(a => !pool.has(a));
      atoms.forEach(a => pool.add(a));
      out.set(e, e.netShift * (fresh.length / atoms.length));
    }
    return out;
  }

  public calculateTotalShift(): number {
    let t = 0;
    for (const v of this.getEffectiveShifts().values()) t += v;
    return t;
  }

  public getAdvantages(): string[] {
    const list: string[] = [];
    for (const e of this.getAcceptedEvents()) {
      if (e.netShift > 0 && e.strategicConsequence && !list.includes(e.strategicConsequence)) {
        list.push(e.strategicConsequence);
      }
    }
    return list;
  }

  public getDisadvantages(): string[] {
    const list: string[] = [];
    for (const e of this.getAcceptedEvents()) {
      if (e.netShift < 0 && e.strategicConsequence && !list.includes(e.strategicConsequence)) {
        list.push(e.strategicConsequence);
      }
    }
    return list;
  }
}

// -----------------------------------------------------------------------------
// PARTICIPANT ANALYSIS HELPERS
// -----------------------------------------------------------------------------

/** Rol efectivo para las reglas: un pick con rol sin confirmar NO tiene rol (solo capacidades), para no filtrar información oculta. */
export type ParticipantRole = Role | 'UNKNOWN';

export interface EvaluatedParticipant {
  championId: string;
  role: ParticipantRole;
  roleConfirmed: boolean;
  cap: ChampionCapabilities;
  prof: ChampionLaneProfile;
  damageType: DamageType;
  tags: string[];
}

export function evaluateParticipants(team: TeamCompositionParticipant[]): EvaluatedParticipant[] {
  return team.map(p => {
    const cap = getChampionCapabilities(p.championId);
    const prof = getChampionLaneProfile(p.championId);
    const damageType = deriveChampionDamageType(p.championId, cap);
    const champ = OFFICIAL_173_CHAMPIONS.find(c => normalizeId(c.id) === normalizeId(p.championId));
    const tags = champ?.tags || [];

    return {
      championId: p.championId,
      role: p.roleConfirmed === false ? 'UNKNOWN' : p.role,
      roleConfirmed: p.roleConfirmed !== false,
      cap,
      prof,
      damageType,
      tags
    };
  });
}

/**
 * Extracts a TeamSystemProfile strictly as a descriptive data container.
 */
export function extractTeamSystemProfile(team: TeamCompositionParticipant[]): TeamSystemProfile {
  const capabilities = new Map<string, ChampionCapabilities>();
  const laneProfiles = new Map<string, ChampionLaneProfile>();

  for (const p of team) {
    capabilities.set(p.championId, getChampionCapabilities(p.championId));
    laneProfiles.set(p.championId, getChampionLaneProfile(p.championId));
  }

  return {
    participants: team,
    capabilities,
    laneProfiles,
    initiators: [],
    peelDisengageTools: [],
    flankDivers: [],
    frontlineAnchors: [],
    sustainedShredders: [],
    artilleryPokers: [],
    sideLaneDuelists: [],
    hypercarries: [],
    womboSetups: [],
    womboConsumers: []
  };
}

/**
 * Helper to identify committed 1v1 split pushers.
 * A champion only commits to split push if:
 * 1) They possess superior 1v1 mechanical dueling tools (true damage, % max HP, resistance steal, wall stuns, on-hit hypercarry)
 * 2) The 4-man allied squad possesses sufficient range / AoE tools to stall neutral waves
 */
function findCommittedSplitPushers(
  allySquad: EvaluatedParticipant[],
  enemySquad: EvaluatedParticipant[]
): Map<string, { duelist: EvaluatedParticipant; waveclearStaller: EvaluatedParticipant }> {
  const result = new Map<string, { duelist: EvaluatedParticipant; waveclearStaller: EvaluatedParticipant }>();

  // Only solo laners (TOP / MID) can commit to 1v1 sidelane split push
  const soloDuelists = allySquad.filter(a => {
    if (a.role !== 'TOP' && a.role !== 'MID') return false;
    return isGeneralizedSplitPusher(a.championId);
  });

  const duelistScore = (p: EvaluatedParticipant) => {
    let score = 0;
    if (p.prof?.sideLanePressure === 'VERY_HIGH') score += 3;
    if (p.cap.offensive.hasTrueDamage) score += 2;
    if (p.cap.offensive.hasPercentMaxHp) score += 2;
    if (p.cap.defensive.hasBasicAttackImmunity) score += 2;
    if (p.cap.defensive.hasDeathPrevention) score += 2;
    if (p.cap.utility.createsTerrain) score += 1;
    if (p.cap.offensive.hasResistanceSteal) score += 1;
    if (p.cap.offensive.isOnHitHypercarry) score += 1;
    if (p.cap.defensive.hasUntargetability || p.cap.defensive.hasInvulnerability) score += 1;
    if (p.cap.crowdControl.hasPointAndClickCC || p.cap.crowdControl.hasWallStun) score += 1;
    return score;
  };

  soloDuelists.sort((x, y) => duelistScore(y) - duelistScore(x));

  if (soloDuelists.length > 0) {
    const primary = soloDuelists[0];
    const allied4Man = allySquad.filter(p => p !== primary);
    const waveclearStallers = allied4Man
      .slice()
      .sort((x, y) => {
        const xScore = (!x.cap.isMelee && x.cap.attackRange >= 500 ? 4 : 1) + (x.cap.crowdControl.hasDisengagePeel ? 3 : 0) + (x.cap.offensive.hasAOEInitiation ? 2 : 0);
        const yScore = (!y.cap.isMelee && y.cap.attackRange >= 500 ? 4 : 1) + (y.cap.crowdControl.hasDisengagePeel ? 3 : 0) + (y.cap.offensive.hasAOEInitiation ? 2 : 0);
        return yScore - xScore;
      });
    const waveclearStaller = waveclearStallers.find(p => (
      (!p.cap.isMelee && p.cap.attackRange >= 500) ||
      p.cap.crowdControl.hasDisengagePeel ||
      p.cap.offensive.hasAOEInitiation
    )) || waveclearStallers[0];

    if (waveclearStaller) {
      result.set(primary.championId, { duelist: primary, waveclearStaller });
    }
  }

  return result;
}

// -----------------------------------------------------------------------------
// DIRECTIONAL ADVANTAGE EVALUATION (Strictly Causal Mechanics -> Score)
// -----------------------------------------------------------------------------

export function evaluateDirectionalCompositionAdvantage(
  allySquad: EvaluatedParticipant[],
  enemySquad: EvaluatedParticipant[],
  ledger: CompositionLedger
): void {
  if (allySquad.length === 0 || enemySquad.length === 0) {
    return;
  }

  const allyCommittedSplitPushers = findCommittedSplitPushers(allySquad, enemySquad);
  const enemyCommittedSplitPushers = findCommittedSplitPushers(enemySquad, allySquad);

  // Identify candidate enemy target squishies / carries
  const enemySquishies = enemySquad.filter(b => b.cap.utility.lowMobilitySquishy || (!b.cap.isMelee && !b.cap.utility.inflatedResistancesTank));
  const primaryEnemyCarry = enemySquishies[0] || enemySquad[0];

  // Cobertura de rescate del defensor: una herramienta de rescate de aliado (hasAllyRescue) en un compañero distinto del
  // objetivo cancela parte de la amenaza de iniciación/pick sobre ese objetivo. Cada rescate cubre una iniciación
  // (proporción rescates / iniciadores), con tope < 1 porque el rescate es una habilidad con enfriamiento y puede evitarse.
  const targetRescuers = enemySquad.filter(b => b.championId !== primaryEnemyCarry.championId && b.cap.defensive.hasAllyRescue).length;
  const initiatorCount = Math.max(
    1,
    allySquad.filter(p => p.cap.crowdControl.hasHook || (p.cap.isMelee && p.cap.mobility.dashIntensity === 'HIGH')).length
  );
  const rescueMitigation = Math.min(0.75, targetRescuers / initiatorCount);
  const mitigateInitiation = (shift: number): number => Math.round(shift * (1 - rescueMitigation) * 100) / 100;

  const allySquishies = allySquad.filter(a => a.cap.utility.lowMobilitySquishy || (!a.cap.isMelee && !a.cap.utility.inflatedResistancesTank));
  const primaryAllyCarry = allySquishies[0] || allySquad[0];

  // ---------------------------------------------------------------------------
  // 1. ENGAGE VS DISENGAGE & DEFENSIVE INTERCEPTION
  // ---------------------------------------------------------------------------
  for (const a of allySquad) {
    const hasPhysicalDash = Boolean(a.cap.mobility.hasDashes && !a.cap.mobility.requiresAllyTarget);
    const hasLinearCharge = Boolean(a.cap.mobility.hasLinearCharge && !a.cap.mobility.requiresAllyTarget);
    const hasBlink = Boolean(a.cap.mobility.hasBlinks && !a.cap.mobility.hasDashes && !a.cap.mobility.hasLinearCharge);
    const isHook = Boolean(a.cap.crowdControl.hasHook);
    const isTargetedCC = Boolean(a.cap.crowdControl.hasPointAndClickCC);
    const isUnstoppable = Boolean(
      a.cap.defensive.hasCCImmunity ||
      getAbilityModels(a.championId).some(m => m.ccGuard?.mode === 'UNSTOPPABLE')
    );

    const isDedicatedPeeler = (b: EvaluatedParticipant) => isPeelerChampion(b.championId);

    // 1. Forward Physical Dash Initiate (strictly requires frontline melee physical dash initiation)
    const isPhysicalDashInitiate = Boolean(
      a.cap.isMelee &&
      hasPhysicalDash && (
        a.cap.offensive.hasAOEInitiation ||
        a.cap.crowdControl.hasKnockup ||
        a.cap.crowdControl.hasSuppression ||
        isTargetedCC ||
        a.cap.crowdControl.hasDisengagePeel ||
        a.cap.crowdControl.hasWallStun
      )
    );

    // 2. Linear Charge Initiate (strictly requires linear charge capability, e.g. Sion, Kled, Hecarim)
    const isLinearChargeInitiate = Boolean(
      !hasPhysicalDash && hasLinearCharge && (
        a.cap.offensive.hasAOEInitiation ||
        a.cap.crowdControl.hasKnockup ||
        a.cap.crowdControl.hasSuppression ||
        isTargetedCC ||
        a.cap.isMelee
      )
    );

    // 3. Instant Blink Initiate (instantaneous teleportation, e.g. Lissandra, Kassadin)
    const isBlinkInitiate = Boolean(
      hasBlink && (
        a.cap.offensive.hasAOEInitiation ||
        a.cap.crowdControl.hasKnockup ||
        a.cap.crowdControl.hasSuppression ||
        isTargetedCC
      )
    );

    // 4. Long-Range Projectile / Ranged AoE Pick Initiate (e.g. Ashe R, Varus R, Jhin R, Seraphine R, Sona R)
    const isRangedInitiate = Boolean(
      !a.cap.isMelee &&
      !hasPhysicalDash &&
      !hasLinearCharge &&
      !hasBlink &&
      !isHook &&
      (a.cap.offensive.hasMajorProjectileUlt || a.cap.offensive.hasAOEInitiation) &&
      (a.cap.crowdControl.hasKnockup || a.cap.offensive.hasAOEInitiation || a.cap.crowdControl.hasSuppression || a.cap.crowdControl.hasPerimeterStun)
    );

    // 5. Melee Walk-in Initiate without dashes/charges/blinks (e.g. Udyr, Darius)
    const isMeleeWalkInitiate = Boolean(
      a.cap.isMelee &&
      !hasPhysicalDash &&
      !hasLinearCharge &&
      !hasBlink &&
      a.cap.offensive.hasAOEInitiation
    );

    // --- Execution: Physical Dash Initiate ---
    if (isPhysicalDashInitiate) {
      if (isUnstoppable) {
        // Unstoppable dash initiate ignores anti-dash grounding, but post-impact displacement can reset spacing
        const bDisplacement = enemySquad.find(b => isDedicatedPeeler(b) && b.cap.crowdControl.hasDisengagePeel);
        if (bDisplacement) {
          ledger.record({
            mechanicalEventId: `POST_IMPACT_DISPLACEMENT_RESETS_UNSTOPPABLE_${a.championId}_VS_${bDisplacement.championId}`,
            category: 'ENGAGE_DISENGAGE',
            sourceChampions: [bDisplacement.championId],
            sourceMechanics: ['hasDisengagePeel'],
            targetChampions: [a.championId],
            targetMechanics: ['hasCCImmunity', 'hasDashes'],
            context: { formationContext: 'Post-impact spacing reset' },
            counterplay: { available: true, mechanics: ['Spread disengage vectors to isolate displaced targets'] },
            immediateConsequence: `Enemy displacement peel (${bDisplacement.championId}) knocks back unstoppable initiator ${a.championId} after impact`,
            strategicConsequence: `Allied unstoppable initiation follow-up is reset by enemy displacement peel`,
            netShift: -2.0
          });
        } else {
          ledger.record({
            mechanicalEventId: `UNSTOPPABLE_INITIATE_FORCES_FIGHT_${a.championId}_ON_${primaryEnemyCarry.championId}`,
            category: 'ENGAGE_DISENGAGE',
            sourceChampions: [a.championId],
            sourceMechanics: ['hasCCImmunity', 'hasDashes'],
            targetChampions: [primaryEnemyCarry.championId],
            targetMechanics: [primaryEnemyCarry.cap.utility.lowMobilitySquishy ? 'lowMobilitySquishy' : 'unprotectedPositioning'],
            context: { formationContext: 'Forward 5v5 engage' },
            counterplay: { available: true, mechanics: ['Flash', "Zhonya's Hourglass", 'Defensive tether spacing'] },
            immediateConsequence: `Allied unstoppable initiation (${a.championId}) cannot be interrupted mid-flight, reliably forcing 5v5 fight starts on ${primaryEnemyCarry.championId}`,
            strategicConsequence: `Allied unstoppable initiation guarantees fight starts on enemy formations`,
            netShift: 3.5
          });
        }
      } else {
        // Stoppable Dash Initiate
        const bAntiDash = enemySquad.find(b => b.cap.crowdControl.createsAntiDashZone);
        const bDisplacement = enemySquad.find(b => b !== bAntiDash && isDedicatedPeeler(b) && b.cap.crowdControl.hasDisengagePeel);

        if (bAntiDash) {
          ledger.record({
            mechanicalEventId: `ANTI_DASH_INTERRUPTS_DASH_${a.championId}_VS_${bAntiDash.championId}`,
            category: 'ENGAGE_DISENGAGE',
            sourceChampions: [bAntiDash.championId],
            sourceMechanics: ['createsAntiDashZone'],
            targetChampions: [a.championId],
            targetMechanics: ['hasDashes'],
            context: { formationContext: 'Mid-dash collision' },
            counterplay: { available: true, mechanics: ['Wait for anti-dash zone duration to expire before committing'] },
            immediateConsequence: `Enemy anti-dash zone (${bAntiDash.championId}) grounds and cancels ${a.championId}'s forward dash initiation mid-flight`,
            strategicConsequence: `Allied forward dash initiation is directly cancelled by enemy anti-dash zones`,
            netShift: -3.5
          });
        }
        if (bDisplacement) {
          ledger.record({
            mechanicalEventId: `DISPLACEMENT_RESETS_DASH_${a.championId}_VS_${bDisplacement.championId}`,
            category: 'ENGAGE_DISENGAGE',
            sourceChampions: [bDisplacement.championId],
            sourceMechanics: ['hasDisengagePeel'],
            targetChampions: [a.championId],
            targetMechanics: ['hasDashes'],
            context: { formationContext: 'Forward leap / dash engage' },
            counterplay: { available: true, mechanics: ['Bait enemy displacement cooldown before ultimate commitment'] },
            immediateConsequence: `Enemy displacement peel (${bDisplacement.championId}) knocks back ${a.championId} mid-dash, resetting distance`,
            strategicConsequence: `Allied forward initiation is reliably reset by enemy displacement peel`,
            netShift: -3.0
          });
        }
        if (!bAntiDash && !bDisplacement) {
          ledger.record({
            mechanicalEventId: `UNOBSTRUCTED_FORWARD_DASH_ENGAGE_${a.championId}_ON_${primaryEnemyCarry.championId}`,
            category: 'ENGAGE_DISENGAGE',
            sourceChampions: [a.championId],
            sourceMechanics: ['hasDashes', a.cap.offensive.hasAOEInitiation ? 'hasAOEInitiation' : 'targetedEngage'],
            targetChampions: [primaryEnemyCarry.championId],
            targetMechanics: [primaryEnemyCarry.cap.utility.lowMobilitySquishy ? 'lowMobilitySquishy' : 'standardSpacing'],
            context: { formationContext: 'Open river engage' },
            counterplay: { available: true, mechanics: ['Maintain deep defensive tether spacing and ward flank choke points'] },
            immediateConsequence: `Allied initiation (${a.championId}) commands unobstructed forward gap-close onto ${primaryEnemyCarry.championId}`,
            strategicConsequence: `Allied forward initiation reliably dictates 5v5 fight starts against enemy formations`,
            netShift: mitigateInitiation(3.5)
          });
        }
      }
    }

    // --- Execution: Linear Charge Initiate ---
    if (isLinearChargeInitiate) {
      if (isUnstoppable) {
        const bDisplacement = enemySquad.find(b => isDedicatedPeeler(b) && b.cap.crowdControl.hasDisengagePeel);
        if (bDisplacement) {
          ledger.record({
            mechanicalEventId: `POST_IMPACT_DISPLACEMENT_RESETS_UNSTOPPABLE_CHARGE_${a.championId}_VS_${bDisplacement.championId}`,
            category: 'ENGAGE_DISENGAGE',
            sourceChampions: [bDisplacement.championId],
            sourceMechanics: ['hasDisengagePeel'],
            targetChampions: [a.championId],
            targetMechanics: ['hasCCImmunity', 'hasLinearCharge'],
            context: { formationContext: 'Post-impact spacing reset' },
            counterplay: { available: true, mechanics: ['Spread disengage vectors to isolate displaced targets'] },
            immediateConsequence: `Enemy displacement peel (${bDisplacement.championId}) knocks back unstoppable charging initiator ${a.championId} after impact`,
            strategicConsequence: `Allied unstoppable charge follow-up is reset by enemy displacement peel`,
            netShift: -2.0
          });
        } else {
          ledger.record({
            mechanicalEventId: `UNSTOPPABLE_LINEAR_CHARGE_FORCES_FIGHT_${a.championId}_ON_${primaryEnemyCarry.championId}`,
            category: 'ENGAGE_DISENGAGE',
            sourceChampions: [a.championId],
            sourceMechanics: ['hasCCImmunity', 'hasLinearCharge'],
            targetChampions: [primaryEnemyCarry.championId],
            targetMechanics: [primaryEnemyCarry.cap.utility.lowMobilitySquishy ? 'lowMobilitySquishy' : 'unprotectedPositioning'],
            context: { formationContext: 'Linear lane charge' },
            counterplay: { available: true, mechanics: ['Step perpendicular out of the linear charge trajectory'] },
            immediateConsequence: `Allied unstoppable charge (${a.championId}) cannot be interrupted, forcing fight starts onto ${primaryEnemyCarry.championId}`,
            strategicConsequence: `Allied linear charge guarantees heavy fight collapse onto enemy formations`,
            netShift: 3.5
          });
        }
      } else {
        const bAntiDash = enemySquad.find(b => b.cap.crowdControl.createsAntiDashZone);
        const bDisplacement = enemySquad.find(b => b !== bAntiDash && isDedicatedPeeler(b) && b.cap.crowdControl.hasDisengagePeel);

        if (bAntiDash) {
          ledger.record({
            mechanicalEventId: `ANTI_DASH_INTERRUPTS_CHARGE_${a.championId}_VS_${bAntiDash.championId}`,
            category: 'ENGAGE_DISENGAGE',
            sourceChampions: [bAntiDash.championId],
            sourceMechanics: ['createsAntiDashZone'],
            targetChampions: [a.championId],
            targetMechanics: ['hasLinearCharge'],
            context: { formationContext: 'Charge interception' },
            counterplay: { available: true, mechanics: ['Avoid charging into grounded or anti-dash zones'] },
            immediateConsequence: `Enemy anti-dash zone (${bAntiDash.championId}) grounds and halts ${a.championId}'s linear charge initiation`,
            strategicConsequence: `Allied linear charge initiation is halted by enemy anti-dash zones`,
            netShift: -3.5
          });
        }
        if (bDisplacement) {
          ledger.record({
            mechanicalEventId: `DISPLACEMENT_RESETS_CHARGE_${a.championId}_VS_${bDisplacement.championId}`,
            category: 'ENGAGE_DISENGAGE',
            sourceChampions: [bDisplacement.championId],
            sourceMechanics: ['hasDisengagePeel'],
            targetChampions: [a.championId],
            targetMechanics: ['hasLinearCharge'],
            context: { formationContext: 'Mid-charge collision' },
            counterplay: { available: true, mechanics: ['Angle charge away from peelers'] },
            immediateConsequence: `Enemy displacement peel (${bDisplacement.championId}) knocks back ${a.championId} during linear charge, resetting distance`,
            strategicConsequence: `Allied linear charge initiation is reliably reset by enemy displacement peel`,
            netShift: -3.0
          });
        }
        if (!bAntiDash && !bDisplacement) {
          ledger.record({
            mechanicalEventId: `UNOBSTRUCTED_LINEAR_CHARGE_ENGAGE_${a.championId}_ON_${primaryEnemyCarry.championId}`,
            category: 'ENGAGE_DISENGAGE',
            sourceChampions: [a.championId],
            sourceMechanics: ['hasLinearCharge', 'hasAOEInitiation'],
            targetChampions: [primaryEnemyCarry.championId],
            targetMechanics: [primaryEnemyCarry.cap.utility.lowMobilitySquishy ? 'lowMobilitySquishy' : 'standardSpacing'],
            context: { formationContext: 'Open field charge' },
            counterplay: { available: true, mechanics: ['Sidestep charge vector'] },
            immediateConsequence: `Allied linear charge (${a.championId}) charges through open ground onto ${primaryEnemyCarry.championId}`,
            strategicConsequence: `Allied linear charge commands decisive initiation onto enemy formations`,
            netShift: 3.5
          });
        }
      }
    }

    // --- Execution: Blink Initiate ---
    if (isBlinkInitiate) {
      // Blinks bypass travel paths and anti-dash zones completely (Poppy W does not stop blinks)
      const bTargeted = enemySquad.find(b => isDedicatedPeeler(b) && b.cap.crowdControl.hasPointAndClickCC);
      const bDisplacement = enemySquad.find(b => isDedicatedPeeler(b) && b.cap.crowdControl.hasDisengagePeel);

      if (bTargeted) {
        ledger.record({
          mechanicalEventId: `POINT_AND_CLICK_LOCKS_DOWN_BLINK_ENGAGE_${a.championId}_VS_${bTargeted.championId}`,
          category: 'ENGAGE_DISENGAGE',
          sourceChampions: [bTargeted.championId],
          sourceMechanics: ['hasPointAndClickCC'],
          targetChampions: [a.championId],
          targetMechanics: ['hasBlinks'],
          context: { formationContext: 'Post-blink arrival' },
          counterplay: { available: true, mechanics: ['Wait for targeted CC to be used on frontline before blinking'] },
          immediateConsequence: `Enemy targeted lockdown (${bTargeted.championId}) neutralizes ${a.championId}'s instant blink initiation upon arrival`,
          strategicConsequence: `Allied instant blink initiation is immediately controlled by enemy point-and-click crowd control`,
          netShift: -3.0
        });
      } else if (bDisplacement) {
        ledger.record({
          mechanicalEventId: `POST_BLINK_DISPLACEMENT_RESETS_${a.championId}_VS_${bDisplacement.championId}`,
          category: 'ENGAGE_DISENGAGE',
          sourceChampions: [bDisplacement.championId],
          sourceMechanics: ['hasDisengagePeel'],
          targetChampions: [a.championId],
          targetMechanics: ['hasBlinks'],
          context: { formationContext: 'Post-blink arrival' },
          counterplay: { available: true, mechanics: ['Blink from unexpected flank angles'] },
          immediateConsequence: `Enemy displacement peel (${bDisplacement.championId}) pushes away ${a.championId} immediately after their blink arrival`,
          strategicConsequence: `Allied blink engagement spacing is rapidly reset by enemy displacement peel`,
          netShift: -2.5
        });
      } else {
        ledger.record({
          mechanicalEventId: `UNOBSTRUCTED_BLINK_ENGAGE_${a.championId}_ON_${primaryEnemyCarry.championId}`,
          category: 'ENGAGE_DISENGAGE',
          sourceChampions: [a.championId],
          sourceMechanics: ['hasBlinks', 'hasAOEInitiation'],
          targetChampions: [primaryEnemyCarry.championId],
          targetMechanics: [primaryEnemyCarry.cap.utility.lowMobilitySquishy ? 'lowMobilitySquishy' : 'standardSpacing'],
          context: { formationContext: 'Instantaneous gap-close' },
          counterplay: { available: true, mechanics: ['Predict blink arrival zone and flash defensively'] },
          immediateConsequence: `Allied instant blink initiation (${a.championId}) bypasses frontline screening, instantly closing onto ${primaryEnemyCarry.championId}`,
          strategicConsequence: `Allied instant blink engage commands direct access onto enemy carries`,
          netShift: 3.5
        });
      }
    }

    // B. Hook / Grab Pick Initiate (Blitzcrank, Thresh, Nautilus, Pyke)
    if (isHook) {
      const bWall = enemySquad.find(b => b.cap.defensive.hasProjectileWall);
      const bSpellShield = enemySquad.find(b => b.cap.defensive.hasSpellShield && enemySquishies.some(s => s.championId === b.championId));
      const bFrontline = enemySquad.find(b => b.cap.utility.inflatedResistancesTank);

      // Causal Counterproductive Check:
      // Hooking an enemy lethal diver/tank into an allied backline lacking peel is counterproductive!
      const enemyDivers = enemySquad.filter(b => b.cap.utility.inflatedResistancesTank || (b.cap.isMelee && b.cap.mobility.dashIntensity === 'HIGH'));
      const allyPeelers = allySquad.filter(p => p !== a && (p.cap.crowdControl.hasDisengagePeel || p.cap.crowdControl.createsAntiDashZone || p.cap.defensive.hasAllyRescue));

      if (enemyDivers.length > 0 && allyPeelers.length === 0 && allySquishies.length > 0) {
        const threat = enemyDivers[0];
        const carry = allySquishies[0];
        ledger.record({
          mechanicalEventId: `HOOK_COUNTERPRODUCTIVE_PULLS_THREAT_${a.championId}_PULLS_${threat.championId}_INTO_${carry.championId}`,
          category: 'ENGAGE_DISENGAGE',
          sourceChampions: [threat.championId],
          sourceMechanics: ['hasBurstPressure', 'hasInflatedResistances'],
          targetChampions: [a.championId, carry.championId],
          targetMechanics: ['projectileHook', 'lowMobilitySquishy'],
          context: { formationContext: 'Defending against hard dive' },
          counterplay: { available: true, mechanics: ['Hook champion must hold grab ability strictly for isolated targets'] },
          immediateConsequence: `Pulling lethal enemy threat (${threat.championId}) directly into allied peel-less backline (${carry.championId}) gifts free gap-close`,
          strategicConsequence: `Grab initiation risks pulling lethal enemy divers directly onto vulnerable allied carries`,
          netShift: -2.5
        });
      } else if (bWall) {
        ledger.record({
          mechanicalEventId: `PROJECTILE_WALL_BLOCKS_HOOK_${a.championId}_VS_${bWall.championId}`,
          category: 'ENGAGE_DISENGAGE',
          sourceChampions: [bWall.championId],
          sourceMechanics: ['hasProjectileWall'],
          targetChampions: [a.championId],
          targetMechanics: ['hasHook'],
          context: { formationContext: 'Defensive projectile wall deployed' },
          counterplay: { available: true, mechanics: ['Hook initiators must position along flank corridors outside wall arcs'] },
          immediateConsequence: `Enemy projectile wall (${bWall.championId}) intercepts and destroys incoming grab skillshot from ${a.championId}`,
          strategicConsequence: `Allied projectile pick tools are intercepted by enemy defensive walls`,
          netShift: -3.0
        });
      } else if (bSpellShield) {
        ledger.record({
          mechanicalEventId: `SPELL_SHIELD_ABSORBS_HOOK_${a.championId}_VS_${bSpellShield.championId}`,
          category: 'ENGAGE_DISENGAGE',
          sourceChampions: [bSpellShield.championId],
          sourceMechanics: ['hasSpellShield'],
          targetChampions: [a.championId],
          targetMechanics: ['hasHook'],
          context: { formationContext: 'Target carry spell shield reaction' },
          counterplay: { available: true, mechanics: ['Pop spell shield with secondary ability before committing primary hook'] },
          immediateConsequence: `Target carry (${bSpellShield.championId}) absorbs ${a.championId}'s grab with Spell Shield, neutralizing the pick attempt`,
          strategicConsequence: `Allied grab pick is absorbed by targeted spell shield`,
          netShift: -2.5
        });
      } else if (bFrontline) {
        // Point-and-click follow-up (e.g. Nautilus R) or multiple ally forward engages bypass single-tank hook screening
        const hasTargetedBypass = Boolean(a.cap.crowdControl.hasPointAndClickCC || a.cap.crowdControl.hasKnockup);
        const frontlineCount = enemySquad.filter(b => b.cap.utility.inflatedResistancesTank).length;
        const hookPenalty = (hasTargetedBypass && frontlineCount <= 1) ? -0.75 : -2.0;
        ledger.record({
          mechanicalEventId: `FRONTLINE_BODYBLOCKS_HOOK_${a.championId}_VS_${bFrontline.championId}`,
          category: 'ENGAGE_DISENGAGE',
          sourceChampions: [bFrontline.championId],
          sourceMechanics: ['hasInflatedResistances'],
          targetChampions: [a.championId],
          targetMechanics: ['hasHook'],
          context: { formationContext: 'Frontline screening' },
          counterplay: { available: true, mechanics: ['Hook champions must seek extreme flank angles or wait for enemy tank commitment'] },
          immediateConsequence: `Enemy frontline anchor (${bFrontline.championId}) safely absorbs and bodyblocks incoming grab skillshot from ${a.championId}`,
          strategicConsequence: `Allied grab skillshots are heavily screened by durable enemy frontline anchors`,
          netShift: hookPenalty
        });
      } else {
        ledger.record({
          mechanicalEventId: `HOOK_CREATES_UNOBSTRUCTED_PICK_${a.championId}_ON_${primaryEnemyCarry.championId}`,
          category: 'ENGAGE_DISENGAGE',
          sourceChampions: [a.championId],
          sourceMechanics: ['hasHook'],
          targetChampions: [primaryEnemyCarry.championId],
          targetMechanics: [primaryEnemyCarry.cap.utility.lowMobilitySquishy ? 'lowMobilitySquishy' : 'unscreenedPositioning'],
          context: { formationContext: 'Unscreened river corridor' },
          counterplay: { available: true, mechanics: ['Carries must remain behind minions and avoid unwarded river brushes'] },
          immediateConsequence: `Allied projectile hook (${a.championId}) creates continuous pick threat onto ${primaryEnemyCarry.championId}`,
          strategicConsequence: `Allied projectile hooks command lethal pick threats into enemy river corridors`,
          netShift: mitigateInitiation(3.5)
        });
      }
    }

    // D. Long-Range Projectile / Ranged AoE Pick Initiate (e.g. Ashe R, Varus R, Jhin R, Seraphine R, Sona R)
    if (isRangedInitiate) {
      const bWall = enemySquad.find(b => b.cap.defensive.hasProjectileWall);
      const bSpellShield = enemySquad.find(b => b.cap.defensive.hasSpellShield && enemySquishies.some(s => s.championId === b.championId));

      if (a.cap.offensive.hasMajorProjectileUlt) {
        if (bWall) {
          ledger.record({
            mechanicalEventId: `PROJECTILE_WALL_BLOCKS_RANGED_PICK_${a.championId}_VS_${bWall.championId}`,
            category: 'ENGAGE_DISENGAGE',
            sourceChampions: [bWall.championId],
            sourceMechanics: ['hasProjectileWall'],
            targetChampions: [a.championId],
            targetMechanics: ['hasMajorProjectileUlt'],
            context: { formationContext: 'Long-range arrow / projectile flight' },
            counterplay: { available: true, mechanics: ['Hold ultimate until projectile wall shield expires'] },
            immediateConsequence: `Enemy projectile wall (${bWall.championId}) blocks ${a.championId}'s long-range pick ultimate mid-flight`,
            strategicConsequence: `Allied ranged pick initiates are intercepted by defensive projectile wall`,
            netShift: -2.5
          });
        } else if (bSpellShield) {
          ledger.record({
            mechanicalEventId: `SPELL_SHIELD_BLOCKS_RANGED_PICK_${a.championId}_VS_${bSpellShield.championId}`,
            category: 'ENGAGE_DISENGAGE',
            sourceChampions: [bSpellShield.championId],
            sourceMechanics: ['hasSpellShield'],
            targetChampions: [a.championId],
            targetMechanics: ['hasMajorProjectileUlt'],
            context: { formationContext: 'Ranged pick reaction' },
            counterplay: { available: true, mechanics: ['Bait spell shield before firing long-range ultimate'] },
            immediateConsequence: `Enemy carry (${bSpellShield.championId}) negates ${a.championId}'s long-range pick with Spell Shield`,
            strategicConsequence: `Allied ranged pick is absorbed cleanly by spell shield`,
            netShift: -2.0
          });
        } else {
          ledger.record({
            mechanicalEventId: `LONG_RANGE_PICK_CATCHES_CARRY_${a.championId}_ON_${primaryEnemyCarry.championId}`,
            category: 'ENGAGE_DISENGAGE',
            sourceChampions: [a.championId],
            sourceMechanics: ['hasMajorProjectileUlt', a.cap.crowdControl.hasKnockup ? 'hasKnockup' : 'hasAOEInitiation'],
            targetChampions: [primaryEnemyCarry.championId],
            targetMechanics: [primaryEnemyCarry.cap.utility.lowMobilitySquishy ? 'lowMobilitySquishy' : 'openRiverSpacing'],
            context: { formationContext: 'Cross-lane / objective pick' },
            counterplay: { available: true, mechanics: ['Cleanse / Quicksilver Sash or deep defensive positioning'] },
            immediateConsequence: `Allied long-range projectile ultimate (${a.championId}) isolates and locks down ${primaryEnemyCarry.championId}`,
            strategicConsequence: `Allied long-range crowd control generates decisive catch potential onto enemy carries`,
            netShift: 3.5
          });
        }
      } else {
        if (bSpellShield) {
          ledger.record({
            mechanicalEventId: `SPELL_SHIELD_ABSORBS_RANGED_AOE_${a.championId}_VS_${bSpellShield.championId}`,
            category: 'ENGAGE_DISENGAGE',
            sourceChampions: [bSpellShield.championId],
            sourceMechanics: ['hasSpellShield'],
            targetChampions: [a.championId],
            targetMechanics: ['hasAOEInitiation'],
            context: { formationContext: 'Ranged area initiation reaction' },
            counterplay: { available: true, mechanics: ['Trigger spell shield with auxiliary abilities before firing primary initiation'] },
            immediateConsequence: `Enemy carry (${bSpellShield.championId}) negates ${a.championId}'s ranged area initiation with Spell Shield`,
            strategicConsequence: `Allied ranged area initiation is safely absorbed by target spell shield`,
            netShift: -2.0
          });
        } else {
          ledger.record({
            mechanicalEventId: `RANGED_AOE_INITIATE_CATCHES_CARRY_${a.championId}_ON_${primaryEnemyCarry.championId}`,
            category: 'ENGAGE_DISENGAGE',
            sourceChampions: [a.championId],
            sourceMechanics: ['hasAOEInitiation'],
            targetChampions: [primaryEnemyCarry.championId],
            targetMechanics: [primaryEnemyCarry.cap.utility.lowMobilitySquishy ? 'lowMobilitySquishy' : 'openRiverSpacing'],
            context: { formationContext: 'Ranged area control' },
            counterplay: { available: true, mechanics: ['Maintain spread defensive formation to avoid clustered initiation'] },
            immediateConsequence: `Allied ranged area initiation (${a.championId}) zones and locks down ${primaryEnemyCarry.championId} from safe distance`,
            strategicConsequence: `Allied ranged area control commands fight initiation without placing initiator into melee danger`,
            netShift: 3.5
          });
        }
      }
    }

    // E. Melee Walk-in Initiate without dashes/charges/blinks (e.g. Udyr, Darius)
    if (isMeleeWalkInitiate) {
      const bPeel = enemySquad.find(b => isDedicatedPeeler(b) && b.cap.crowdControl.hasDisengagePeel);
      if (bPeel) {
        ledger.record({
          mechanicalEventId: `DISENGAGE_PEEL_DENIES_WALKING_ENGAGE_${a.championId}_VS_${bPeel.championId}`,
          category: 'ENGAGE_DISENGAGE',
          sourceChampions: [bPeel.championId],
          sourceMechanics: ['hasDisengagePeel'],
          targetChampions: [a.championId],
          targetMechanics: ['isMelee', 'hasAOEInitiation'],
          context: { formationContext: 'Frontline walking advance' },
          counterplay: { available: true, mechanics: ['Flank through fog of war or commit secondary gap-closers'] },
          immediateConsequence: `Enemy displacement peel (${bPeel.championId}) pushes back ${a.championId}, neutralizing their walking melee engage attempt`,
          strategicConsequence: `Allied melee walking engage is easily repelled by enemy disengage tools`,
          netShift: -2.5
        });
      } else {
        ledger.record({
          mechanicalEventId: `FRONTLINE_WALK_IN_COLLAPSE_${a.championId}_ON_${primaryEnemyCarry.championId}`,
          category: 'ENGAGE_DISENGAGE',
          sourceChampions: [a.championId],
          sourceMechanics: ['isMelee', 'hasAOEInitiation'],
          targetChampions: [primaryEnemyCarry.championId],
          targetMechanics: [primaryEnemyCarry.cap.utility.lowMobilitySquishy ? 'lowMobilitySquishy' : 'standardSpacing'],
          context: { formationContext: 'Uncontested frontline collapse' },
          counterplay: { available: true, mechanics: ['Tether backwards and kite using crowd control'] },
          immediateConsequence: `Allied frontline initiator (${a.championId}) walks into enemy formation to deliver area initiation onto ${primaryEnemyCarry.championId}`,
          strategicConsequence: `Allied melee area initiation collapses onto unpeeled enemy formation`,
          netShift: 3.0
        });
      }
    }
  }

  // ---------------------------------------------------------------------------
  // 2. BACKLINE DIVE ACCESS VS TARGETED CARRY PROTECTION
  // ---------------------------------------------------------------------------
  const usedPeelers = new Set<string>();

  for (const diver of allySquad) {
    const isFlankDiver = Boolean(
      diver.cap.isMelee &&
      (diver.cap.mobility.dashIntensity === 'HIGH' || diver.cap.mobility.hasBlinks || diver.cap.utility.hasStealth) &&
      !diver.cap.utility.inflatedResistancesTank &&
      (diver.cap.offensive.hasDelayedExecute ||
       diver.cap.offensive.hasPercentMaxHp ||
       diver.cap.offensive.hasTrueDamage ||
       diver.cap.offensive.isOnHitHypercarry ||
       diver.cap.crowdControl.hasPointAndClickCC)
    );

    if (!isFlankDiver || allyCommittedSplitPushers.has(diver.championId)) continue;

    const targetCarry = primaryEnemyCarry;

    // Check specific enemy counter-tools protecting that carry
    const isHardPeeler = (b: EvaluatedParticipant) => isPeelerChampion(b.championId);

    const antiDashPeeler = enemySquad.find(b => b.cap.crowdControl.createsAntiDashZone);
    const targetedPeeler = enemySquad.find(b => isHardPeeler(b) && b.cap.crowdControl.hasPointAndClickCC && !usedPeelers.has(b.championId));
    const rescuePeeler = enemySquad.find(b => b.cap.defensive.hasAllyRescue && !usedPeelers.has(b.championId));
    const displacementPeeler = enemySquad.find(b => isHardPeeler(b) && b.cap.crowdControl.hasDisengagePeel && !usedPeelers.has(b.championId));
    const wardenPeeler = enemySquad.find(b => isHardPeeler(b) && b.cap.defensive.hasProjectileWall && !usedPeelers.has(b.championId));
    const selfPeelCarry = targetCarry.cap.defensive.hasSpellShield ||
      targetCarry.cap.defensive.hasInvulnerability ||
      targetCarry.cap.defensive.hasUntargetability ||
      targetCarry.cap.mobility.hasBlinks;

    if (antiDashPeeler && diver.cap.mobility.hasDashes) {
      if (diver.cap.defensive.hasSpellShield) {
        ledger.record({
          mechanicalEventId: `SPELL_SHIELD_ABSORBS_ANTI_DASH_${diver.championId}_VS_${antiDashPeeler.championId}`,
          category: 'BACKLINE_ACCESS_PROTECTION',
          sourceChampions: [diver.championId],
          sourceMechanics: ['hasSpellShield'],
          targetChampions: [antiDashPeeler.championId],
          targetMechanics: ['createsAntiDashZone'],
          context: { formationContext: 'Anti-dash penetration' },
          counterplay: { available: true, mechanics: ['Pop spell shield before activating anti-dash field'] },
          immediateConsequence: `Diver (${diver.championId}) activates Spell Shield to penetrate through ${antiDashPeeler.championId}'s anti-dash field`,
          strategicConsequence: `Allied dive entry breaks through enemy anti-dash denial via spell shield`,
          netShift: 2.0
        });
      } else {
        ledger.record({
          mechanicalEventId: `ANTI_DASH_SHUTS_DOWN_DIVE_${diver.championId}_VS_${antiDashPeeler.championId}`,
          category: 'BACKLINE_ACCESS_PROTECTION',
          sourceChampions: [antiDashPeeler.championId],
          sourceMechanics: ['createsAntiDashZone'],
          targetChampions: [diver.championId],
          targetMechanics: ['hasDashes'],
          context: { formationContext: 'Entry dash onto backline carry' },
          counterplay: { available: true, mechanics: ['Divers must enter on foot or flash over defensive boundary'] },
          immediateConsequence: `Enemy anti-dash zone (${antiDashPeeler.championId}) intercepts ${diver.championId}'s entry dash, stranding them outside backline kill range`,
          strategicConsequence: `Allied dive entry is cancelled by enemy anti-dash denial`,
          netShift: -3.5
        });
      }
    } else if (targetedPeeler) {
      usedPeelers.add(targetedPeeler.championId);
      ledger.record({
        mechanicalEventId: `POINT_AND_CLICK_SHUTS_DOWN_DIVE_${diver.championId}_VS_${targetedPeeler.championId}_DEFENDING_${targetCarry.championId}`,
        category: 'BACKLINE_ACCESS_PROTECTION',
        sourceChampions: [targetedPeeler.championId],
        sourceMechanics: ['hasPointAndClickCC'],
        targetChampions: [diver.championId],
        targetMechanics: ['allInBurst'],
        context: { formationContext: 'Entry onto priority backline carry' },
        counterplay: { available: true, mechanics: ['Delay flank entry until targeted lockdown is expended on frontline'] },
        immediateConsequence: `Enemy targeted lockdown (${targetedPeeler.championId}) neutralizes ${diver.championId}'s dive entry before burst reaches ${targetCarry.championId}`,
        strategicConsequence: `Allied dive angles are neutralized by enemy targeted point-and-click crowd control`,
        netShift: -3.5
      });
    } else if (rescuePeeler) {
      usedPeelers.add(rescuePeeler.championId);
      ledger.record({
        mechanicalEventId: `ALLY_RESCUE_DENIES_DIVE_BURST_${diver.championId}_VS_${rescuePeeler.championId}_SAVING_${targetCarry.championId}`,
        category: 'BACKLINE_ACCESS_PROTECTION',
        sourceChampions: [rescuePeeler.championId],
        sourceMechanics: ['hasAllyRescue'],
        targetChampions: [diver.championId, targetCarry.championId],
        targetMechanics: ['burstCommitment'],
        context: { formationContext: 'Burst execution moment' },
        counterplay: { available: true, mechanics: ['Force rescue cooldown onto secondary target prior to backline dive'] },
        immediateConsequence: `Enemy ally rescue (${rescuePeeler.championId}) pulls ${targetCarry.championId} into safety as ${diver.championId} commits burst cooldowns`,
        strategicConsequence: `Allied lethal dive burst is negated by enemy ally rescue cooldowns`,
        netShift: -3.0
      });
    } else if (displacementPeeler) {
      usedPeelers.add(displacementPeeler.championId);
      ledger.record({
        mechanicalEventId: `DISPLACEMENT_RESETS_DIVER_${diver.championId}_VS_${displacementPeeler.championId}_DEFENDING_${targetCarry.championId}`,
        category: 'BACKLINE_ACCESS_PROTECTION',
        sourceChampions: [displacementPeeler.championId],
        sourceMechanics: ['hasDisengagePeel'],
        targetChampions: [diver.championId],
        targetMechanics: ['isMelee'],
        context: { formationContext: 'Melee range closing' },
        counterplay: { available: true, mechanics: ['Flank from multiple angles so single knockback cannot hit all divers'] },
        immediateConsequence: `Enemy displacement peel (${displacementPeeler.championId}) pushes ${diver.championId} away from ${targetCarry.championId}`,
        strategicConsequence: `Allied melee divers are kept outside lethal range by enemy displacement peel`,
        netShift: -2.5
      });
    } else if (wardenPeeler && diver.cap.offensive.hasMajorProjectileUlt) {
      usedPeelers.add(wardenPeeler.championId);
      ledger.record({
        mechanicalEventId: `PROJECTILE_WALL_BLOCKS_DIVE_BURST_${diver.championId}_VS_${wardenPeeler.championId}`,
        category: 'BACKLINE_ACCESS_PROTECTION',
        sourceChampions: [wardenPeeler.championId],
        sourceMechanics: ['hasProjectileWall'],
        targetChampions: [diver.championId],
        targetMechanics: ['hasMajorProjectileUlt'],
        context: { formationContext: 'Defensive wall interception' },
        counterplay: { available: true, mechanics: ['Divers must reposition around defensive shield angles'] },
        immediateConsequence: `Enemy protective wall (${wardenPeeler.championId}) intercepts ${diver.championId}'s dive projectiles shielding ${targetCarry.championId}`,
        strategicConsequence: `Allied dive burst is absorbed and intercepted by enemy defensive walls`,
        netShift: -3.0
      });
    } else if (selfPeelCarry) {
      ledger.record({
        mechanicalEventId: `CARRY_SELF_DEFENSE_OUTPLAYS_DIVE_${diver.championId}_VS_${targetCarry.championId}`,
        category: 'BACKLINE_ACCESS_PROTECTION',
        sourceChampions: [targetCarry.championId],
        sourceMechanics: [
          targetCarry.cap.defensive.hasSpellShield ? 'hasSpellShield' :
          (targetCarry.cap.defensive.hasUntargetability ? 'hasUntargetability' :
          (targetCarry.cap.mobility.hasBlinks ? 'hasBlinks' : 'hasInvulnerability'))
        ],
        targetChampions: [diver.championId],
        targetMechanics: ['allInBurst'],
        context: { formationContext: 'Self-peel reaction' },
        counterplay: { available: true, mechanics: ['Bait carry defensive tool before full commitment'] },
        immediateConsequence: `Target carry (${targetCarry.championId}) activates self-peel to dodge ${diver.championId}'s dive burst`,
        strategicConsequence: `Allied dive is outplayed by target carry's built-in defensive tools`,
        netShift: -2.0
      });
    } else {
      ledger.record({
        mechanicalEventId: `DIVE_BURSTS_UNPROTECTED_CARRY_${diver.championId}_ON_${targetCarry.championId}`,
        category: 'BACKLINE_ACCESS_PROTECTION',
        sourceChampions: [diver.championId],
        sourceMechanics: ['hasBurstPressure', 'highMobility'],
        targetChampions: [targetCarry.championId],
        targetMechanics: [targetCarry.cap.utility.lowMobilitySquishy ? 'lowMobilitySquishy' : 'unprotectedBackline'],
        context: { formationContext: 'Unprotected carry backline' },
        counterplay: { available: true, mechanics: ["Group tightly and purchase defensive Zhonya's or Guardian Angel"] },
        immediateConsequence: `Allied diver (${diver.championId}) commands unobstructed lethal access to eliminate enemy carry ${targetCarry.championId}`,
        strategicConsequence: `Allied dive threats command high lethal reach onto poorly-protected enemy backline carries`,
        netShift: 3.5
      });
    }
  }

  // ---------------------------------------------------------------------------
  // 3. FRONTLINE DURABILITY VS SUSTAINED TANK SHRED
  // ---------------------------------------------------------------------------
  const usedShredders = new Set<string>();
  const isSustainedAntiTank = (b: EvaluatedParticipant) => Boolean(
    !b.cap.utility.inflatedResistancesTank &&
    (b.cap.offensive.hasTrueDamage ||
      (b.cap.offensive.hasPercentMaxHp && (b.prof?.latePower !== 'LOW' || b.cap.offensive.isAutoAttackReliant)) ||
      (b.cap.offensive.hasResistanceSteal && b.prof?.latePower !== 'LOW') ||
      (b.cap.offensive.isOnHitHypercarry && b.cap.offensive.isAutoAttackReliant))
  );

  const anyEnemyShredder = enemySquad.find(isSustainedAntiTank);

  for (const tank of allySquad) {
    const isTank = Boolean(
      tank.cap.utility.inflatedResistancesTank ||
      (tank.cap.isMelee && tank.cap.defensive.hasPassiveShield)
    );

    if (!isTank) continue;

    // Sustained shredder: carries with % max HP (non-early burst), true damage, resistance steal, or on-hit hypercarry
    const oppShredder = enemySquad.find(b => !usedShredders.has(b.championId) && isSustainedAntiTank(b));

    if (oppShredder) {
      usedShredders.add(oppShredder.championId);
      const isTrueDmg = Boolean(oppShredder.cap.offensive.hasTrueDamage);
      const isPercentDmg = Boolean(oppShredder.cap.offensive.hasPercentMaxHp);

      const shredType = isTrueDmg && isPercentDmg
        ? 'daño verdadero y porcentual'
        : isTrueDmg
        ? 'daño verdadero'
        : isPercentDmg
        ? 'daño porcentual de vida máxima'
        : 'trituración de resistencias y daño sostenido';

      const isCompleteDraft = allySquad.length === 5 && enemySquad.length === 5;
      const isSecondarySupportTank = tank.role === 'SUPPORT' && allySquad.some(other => other !== tank && other.cap.utility.inflatedResistancesTank);
      const netShift = isSecondarySupportTank
        ? (isCompleteDraft ? -1.5 : -0.75)
        : (isCompleteDraft ? -3.5 : -1.5);

      ledger.record({
        mechanicalEventId: `SUSTAINED_SHRED_MELTS_FRONTLINE_${tank.championId}_VS_${oppShredder.championId}`,
        category: 'FRONTLINE_DURABILITY',
        sourceChampions: [oppShredder.championId],
        sourceMechanics: isTrueDmg ? ['hasTrueDamage'] : ['hasPercentMaxHp', 'sustainedDPS'],
        targetChampions: [tank.championId],
        targetMechanics: ['inflatedResistancesTank'],
        context: { formationContext: isCompleteDraft ? 'Extended front-to-back teamfight' : 'Mid-game skirmish attrition' },
        counterplay: { available: true, mechanics: ['Dive and eliminate shredder before extended fight develops'] },
        immediateConsequence: isCompleteDraft
          ? `Enemy tank-shredder (${oppShredder.championId}) melts ${tank.championId}'s defensive health with ${shredType}`
          : `El ${shredType} de ${oppShredder.championId} amenaza el aguante de ${tank.championId} si el combate se prolonga`,
        strategicConsequence: isCompleteDraft
          ? (isTrueDmg && isPercentDmg
              ? `Allied frontline durability is negated by enemy sustained percentage / true damage shred`
              : isTrueDmg
              ? `Allied frontline durability is compromised by enemy sustained true damage shred`
              : isPercentDmg
              ? `Allied frontline durability is compromised by enemy percentage-health damage`
              : `Allied frontline durability is compromised by enemy sustained shred`)
          : `Riesgo condicional: el ${shredType} de ${oppShredder.championId} puede reducir la durabilidad de ${tank.championId} si el rival consolida daño sostenido`,
        netShift
      });
    } else if (!anyEnemyShredder) {
      ledger.record({
        mechanicalEventId: `FRONTLINE_ABSORBS_ENEMY_DAMAGE_${tank.championId}_AGAINST_${primaryEnemyCarry.championId}`,
        category: 'FRONTLINE_DURABILITY',
        sourceChampions: [tank.championId],
        sourceMechanics: ['inflatedResistancesTank', 'hasPassiveShield'],
        targetChampions: [primaryEnemyCarry.championId],
        targetMechanics: ['lowSustainedShred'],
        context: { formationContext: 'Front-to-back 5v5 teamfight' },
        counterplay: { available: true, mechanics: ['Bypass frontline through flank angles or buy Lord Dominik / Void Staff'] },
        immediateConsequence: `Allied tank anchor (${tank.championId}) absorbs incoming enemy forward spells without suffering significant attrition`,
        strategicConsequence: `Allied durable frontline establishes front-to-back superiority against enemy team lacking tank-shred`,
        netShift: 3.5
      });
    }
  }

  // ---------------------------------------------------------------------------
  // 4. RANGE, SPACING, POKE ATTRITION & ZONE CONTROL
  // ---------------------------------------------------------------------------
  for (const poker of allySquad) {
    const isArtillery = Boolean(!poker.cap.isMelee && poker.cap.attackRange >= 600);
    const isLongRangeMarksman = Boolean(!poker.cap.isMelee && poker.cap.attackRange >= 575);
    const isPokeCaster = Boolean(
      !poker.cap.isMelee &&
      poker.cap.damageProfile.dealsMagic &&
      (!poker.cap.utility.hasEnchanterSteroid || poker.cap.attackRange >= 600 || poker.cap.offensive.hasMajorProjectileUlt) &&
      (poker.cap.offensive.hasMajorProjectileUlt || poker.cap.attackRange >= 550)
    );

    if (!isArtillery && !isLongRangeMarksman && !isPokeCaster) continue;

    const oppGapCloser = enemySquad.find(b => (
      b.cap.isMelee &&
      (b.cap.mobility.dashIntensity === 'HIGH' || b.cap.mobility.hasBlinks) &&
      !b.cap.utility.inflatedResistancesTank
    ));
    const oppWall = enemySquad.find(b => b.cap.defensive.hasProjectileWall);
    const oppHealer = enemySquad.find(b => b.cap.utility.hasEnchanterSteroid);
    const allyHasFrontlinePeel = allySquad.some(p => p !== poker && (
      p.cap.utility.inflatedResistancesTank ||
      p.cap.crowdControl.createsAntiDashZone ||
      (!p.cap.isMelee && p.cap.crowdControl.hasDisengagePeel)
    ));

    if (oppGapCloser && !allyHasFrontlinePeel) {
      ledger.record({
        mechanicalEventId: `GAP_CLOSE_COLLAPSES_ONTO_UNPEELED_POKE_${poker.championId}_VS_${oppGapCloser.championId}`,
        category: 'RANGE_SPACING_ZONE',
        sourceChampions: [oppGapCloser.championId],
        sourceMechanics: ['hasDashes', 'hasAOEInitiation'],
        targetChampions: [poker.championId],
        targetMechanics: ['extremeRange', 'fragilePositioning'],
        context: { formationContext: 'Unprotected river choke' },
        counterplay: { available: true, mechanics: ['Maintain extreme tether distance and immediately retreat if vision is lost'] },
        immediateConsequence: `Enemy gap-close (${oppGapCloser.championId}) exploits allied lack of defensive peel to collapse onto fragile range poker ${poker.championId}`,
        strategicConsequence: `Allied long-range formation is vulnerable to rapid enemy gap-close and flanking initiates`,
        netShift: -3.0
      });
    } else if (oppWall && isArtillery) {
      ledger.record({
        mechanicalEventId: `PROJECTILE_WALL_BLOCKS_POKE_${poker.championId}_VS_${oppWall.championId}`,
        category: 'RANGE_SPACING_ZONE',
        sourceChampions: [oppWall.championId],
        sourceMechanics: ['hasProjectileWall'],
        targetChampions: [poker.championId],
        targetMechanics: ['extremeRange'],
        context: { formationContext: 'Siege barrier deployment' },
        counterplay: { available: true, mechanics: ['Poke from split angles around the protective shield arc'] },
        immediateConsequence: `Enemy projectile wall (${oppWall.championId}) intercepts and destroys incoming siege skillshots from ${poker.championId}`,
        strategicConsequence: `Allied poke attrition is absorbed by enemy defensive projectile wall`,
        netShift: -2.5
      });
    } else if (oppHealer) {
      ledger.record({
        mechanicalEventId: `SUSTAIN_HEALS_THROUGH_POKE_${poker.championId}_VS_${oppHealer.championId}`,
        category: 'RANGE_SPACING_ZONE',
        sourceChampions: [oppHealer.championId],
        sourceMechanics: ['hasEnchanterSteroid', 'laneSustain'],
        targetChampions: [poker.championId],
        targetMechanics: ['extremeRange'],
        context: { formationContext: 'Neutral objective siege attrition' },
        counterplay: { available: true, mechanics: ['Burst heal targets or apply Grievous Wounds anti-heal'] },
        immediateConsequence: `Enemy enchanter sustain (${oppHealer.championId}) heals through ${poker.championId}'s poke damage`,
        strategicConsequence: `Allied poke attrition is mitigated by sustained enemy healing layers`,
        netShift: -2.0
      });
    } else {
      const lowRangeEnemy = enemySquad.find(b => b.cap.isMelee || b.cap.attackRange <= 525) || enemySquad[0];
      ledger.record({
        mechanicalEventId: `RANGE_SUPERIORITY_CHUNKS_ENEMY_${poker.championId}_AGAINST_${lowRangeEnemy.championId}`,
        category: 'RANGE_SPACING_ZONE',
        sourceChampions: [poker.championId],
        sourceMechanics: [isArtillery ? 'extremeRangeArtillery' : 'superiorAttackRange'],
        targetChampions: [lowRangeEnemy.championId],
        targetMechanics: ['lowRangeSpacing'],
        context: { formationContext: 'Neutral objective standoff' },
        counterplay: { available: true, mechanics: ['Flank from fog of war and force immediate hard collapses'] },
        immediateConsequence: `Allied range superiority (${poker.championId}) chunks ${lowRangeEnemy.championId}'s health before they can approach neutral objectives`,
        strategicConsequence: `Superior combat range and poke controls river entrances without taking return damage`,
        netShift: 3.5
      });
    }
  }

  // Ranged carry spacing & tether kiting advantage vs all-melee / no-ranged-carry composition
  // RULE: CANNOT trigger if enemy draft is partial and carry roles (ADC and MID) are still unpicked!
  // UNKNOWN ≠ ABSENT: In early draft, an unpicked ADC/MID is not a melee draft, but an unrevealed slot.
  const allyRangedCarries = allySquad.filter(a => !a.cap.isMelee && a.cap.attackRange >= 500 && (a.cap.offensive.isAutoAttackReliant || a.cap.offensive.isOnHitHypercarry || a.cap.damageProfile.dealsMagic));
  const enemyHasRangedCarry = enemySquad.some(b => !b.cap.isMelee && (b.role === 'ADC' || b.role === 'MID') && b.cap.attackRange >= 500);
  const enemyHasCarrySlotsOpen = enemySquad.length < 5 && (!enemySquad.some(b => b.role === 'ADC') || !enemySquad.some(b => b.role === 'MID'));

  if (allyRangedCarries.length > 0 && !enemyHasRangedCarry && !enemyHasCarrySlotsOpen) {
    const primaryRanged = allyRangedCarries[0];
    const enemyMeleeAnchor = enemySquad.find(b => b.cap.utility.inflatedResistancesTank || b.cap.isMelee) || enemySquad[0];
    ledger.record({
      mechanicalEventId: `RANGED_KITE_PUNISHES_ALL_MELEE_FORMATION_${primaryRanged.championId}_VS_${enemyMeleeAnchor.championId}`,
      category: 'RANGE_SPACING_ZONE',
      sourceChampions: allyRangedCarries.map(a => a.championId).slice(0, 2),
      sourceMechanics: ['rangedKiting', 'tetherSpacingControl'],
      targetChampions: [enemyMeleeAnchor.championId],
      targetMechanics: ['allMeleeVulnerability', 'lackOfRangedSiege'],
      context: { formationContext: 'Neutral standoff & retreat kiting' },
      counterplay: { available: true, mechanics: ['Commit all-in initiation simultaneously with zero retreat'] },
      immediateConsequence: `Allied ranged DPS (${allyRangedCarries.map(a => a.championId).join(', ')}) systematically kites and zones enemy all-melee composition (${enemySquad.map(e => e.championId).join(', ')}) outside combat range`,
      strategicConsequence: `Enemy composition completely lacks ranged backline carry DPS, allowing allied formation to control river tether and kite out forward advances`,
      netShift: 4.5
    });
  }

  // Zone control chokepoints & perimeter lockdown
  for (const z of allySquad) {
    const createsZone = Boolean(
      (z.cap.utility.createsTerrain && !z.cap.utility.hasEnchanterSteroid) ||
      (!z.cap.isMelee && z.cap.offensive.hasAOEInitiation && z.cap.damageProfile.dealsMagic)
    );
    const hasPerimeterStun = Boolean(z.cap.crowdControl.hasPerimeterStun || (z.cap.crowdControl.hasGrounding && !z.cap.crowdControl.createsAntiDashZone));
    const isDrainMage = Boolean(
      !z.cap.isMelee &&
      z.cap.attackRange <= 550 &&
      z.cap.damageProfile.primaryStyle === 'MAGIC' &&
      !z.cap.offensive.isAutoAttackReliant &&
      !z.cap.utility.hasEnchanterSteroid &&
      !z.cap.utility.requiresAttachedHost &&
      z.prof?.latePower !== 'LOW' &&
      (z.cap.defensive.hasUntargetability || z.cap.defensive.hasPassiveShield || z.cap.offensive.hasPercentMaxHp || z.cap.offensive.hasDelayedExecute)
    );

    if (createsZone) {
      const forwardEnemy = enemySquad.find(b => b.cap.isMelee && !b.cap.mobility.hasBlinks) || enemySquad[0];
      ledger.record({
        mechanicalEventId: `ZONE_CONTROL_LOCKS_CHOKEPOINT_${z.championId}_VS_${forwardEnemy.championId}`,
        category: 'RANGE_SPACING_ZONE',
        sourceChampions: [z.championId],
        sourceMechanics: ['createsTerrain', 'zoneDisruption'],
        targetChampions: [forwardEnemy.championId],
        targetMechanics: ['linearPathing'],
        context: { formationContext: 'Baron / Dragon river corridor' },
        counterplay: { available: true, mechanics: ['Blink over terrain or disengage to wider lane corridors'] },
        immediateConsequence: `Allied zone denial (${z.championId}) bottlenecks enemy river pathing, trapping ${forwardEnemy.championId}`,
        strategicConsequence: `Allied area denial controls neutral objective entrances and forces enemy choke pathing`,
        netShift: 3.0
      });
    }

    if (hasPerimeterStun) {
      const oppDasher = enemySquad.find(b => b.cap.mobility.hasDashes && !b.cap.defensive.hasCCImmunity);
      if (oppDasher) {
        ledger.record({
          mechanicalEventId: `PERIMETER_CROWD_CONTROL_PUNISHES_DASH_${z.championId}_ON_${oppDasher.championId}`,
          category: 'RANGE_SPACING_ZONE',
          sourceChampions: [z.championId],
          sourceMechanics: ['perimeterStun', 'antiDashInterception'],
          targetChampions: [oppDasher.championId],
          targetMechanics: ['hasDashes'],
          context: { formationContext: 'Perimeter choke contest' },
          counterplay: { available: true, mechanics: ['Flash over boundary or enter after perimeter stun is on cooldown'] },
          immediateConsequence: `Allied perimeter crowd control (${z.championId}) stuns enemy dasher ${oppDasher.championId} upon crossing perimeter`,
          strategicConsequence: `Allied defensive boundaries punish aggressive enemy dash pathing`,
          netShift: 3.0
        });
      }
    }

    if (isDrainMage) {
      const oppMelee = enemySquad.find(b => b.cap.isMelee && !b.cap.offensive.hasDelayedExecute) || enemySquad[0];
      ledger.record({
        mechanicalEventId: `SUSTAINED_BATTLEMAGE_DRAIN_OUTLASTS_ENEMY_${z.championId}_VS_${oppMelee.championId}`,
        category: 'RANGE_SPACING_ZONE',
        sourceChampions: [z.championId],
        sourceMechanics: ['sustainedDrainDPS', 'closeQuarterSustain'],
        targetChampions: [oppMelee.championId],
        targetMechanics: ['sustainedContact'],
        context: { formationContext: 'Close-quarters objective pit teamfight' },
        counterplay: { available: true, mechanics: ['Apply Grievous Wounds and burst before drain ramp-up'] },
        immediateConsequence: `Allied battlemage (${z.championId}) sustains through close-quarters teamfight contact against ${oppMelee.championId}`,
        strategicConsequence: `Allied battlemage provides sustained combat presence and attrition superiority in tight objective fights`,
        netShift: 3.0
      });
    }
  }

  // ---------------------------------------------------------------------------
  // 5. SPLIT PUSH PRESSURE VS ENEMY DUEL MATCH & 4-MAN COLLAPSE
  // ---------------------------------------------------------------------------
  for (const [duelistId, { duelist, waveclearStaller }] of allyCommittedSplitPushers.entries()) {
    // Check if enemy has a matched side-lane duelist capable of contesting 1v1
    const oppDuelists = enemySquad.filter(b => isGeneralizedSplitPusher(b.championId));

    const duelistCombatScore = (p: EvaluatedParticipant) => {
      let score = 0;
      if (p.cap.offensive.hasTrueDamage) score += 2;
      if (p.cap.offensive.hasPercentMaxHp) score += 2;
      if (p.cap.defensive.hasBasicAttackImmunity) score += 2;
      if (p.cap.defensive.hasDeathPrevention) score += 2;
      if (p.cap.offensive.hasResistanceSteal) score += 1;
      if (p.cap.offensive.isOnHitHypercarry) score += 1;
      if (p.cap.defensive.hasUntargetability || p.cap.defensive.hasInvulnerability) score += 1;
      if (p.cap.crowdControl.hasPointAndClickCC || p.cap.crowdControl.hasWallStun) score += 1;
      return score;
    };

    const matchedOppDuelist = oppDuelists.find(opp => {
      const allyScore = duelistCombatScore(duelist);
      const oppScore = duelistCombatScore(opp);
      return oppScore >= allyScore - 1;
    });

    if (matchedOppDuelist) {
      // Dueling is contested: both duelists neutralize each other
      const oppKeyMechanic = matchedOppDuelist.cap.defensive.hasBasicAttackImmunity ? 'hasBasicAttackImmunity' :
        matchedOppDuelist.cap.defensive.hasDeathPrevention ? 'hasDeathPrevention' :
        matchedOppDuelist.cap.offensive.hasTrueDamage ? 'hasTrueDamage' : 'sustainedMeleeDPS';
      const duelistKeyMechanic = duelist.cap.offensive.hasTrueDamage ? 'hasTrueDamage' :
        duelist.cap.offensive.isAutoAttackReliant ? 'isAutoAttackReliant' : 'sustainedMeleeDPS';

      ledger.record({
        mechanicalEventId: `SIDELANE_DUEL_CONTESTED_${duelist.championId}_VS_${matchedOppDuelist.championId}`,
        category: 'SPLIT_PUSH_MAP_PRESSURE',
        sourceChampions: [matchedOppDuelist.championId],
        sourceMechanics: [oppKeyMechanic],
        targetChampions: [duelist.championId],
        targetMechanics: [duelistKeyMechanic],
        context: { formationContext: '1v1 side-lane isolation' },
        counterplay: { available: true, mechanics: ['Rotate jungle assistance to break the 1v1 stalemate'] },
        immediateConsequence: `Enemy sidelane duelist (${matchedOppDuelist.championId}) contests and matches ${duelist.championId}'s 1v1 pressure`,
        strategicConsequence: `Allied 1v1 split push is contested and neutralized by enemy matched duelist in the sidelane`,
        netShift: -1.0
      });
    } else {
      // Enemy lacks matching duelist. Can enemy 5-man collapse because allied 4-man lacks stall?
      const enemyHardEngage = enemySquad.find(b => b.cap.offensive.hasAOEInitiation && (b.cap.mobility.hasDashes || b.cap.mobility.hasLinearCharge));
      const allied4Man = allySquad.filter(p => p !== duelist);
      const allied4ManHasStall = allied4Man.some(p => !p.cap.isMelee && p.cap.attackRange >= 500) || allied4Man.some(p => p.cap.crowdControl.hasDisengagePeel);

      if (enemyHardEngage && !allied4ManHasStall && allied4Man.length >= 4) {
        ledger.record({
          mechanicalEventId: `ENEMY_5V4_COLLAPSE_PUNISHES_SPLIT_${enemyHardEngage.championId}_ON_${primaryAllyCarry.championId}_WHILE_${duelist.championId}_SPLITS`,
          category: 'SPLIT_PUSH_MAP_PRESSURE',
          sourceChampions: [enemyHardEngage.championId],
          sourceMechanics: ['hasAOEInitiation', 'hardEngageCollapse'],
          targetChampions: [primaryAllyCarry.championId, duelist.championId],
          targetMechanics: ['outnumberedDefense', 'splitFormation'],
          context: { formationContext: '5v4 mid push during sidelane split' },
          counterplay: { available: true, mechanics: ['Allied 4-man core must yield outer turret and retreat under inhibitor tower'] },
          immediateConsequence: `Enemy hard engage (${enemyHardEngage.championId}) forces a 5v4 collapse onto allied 4-man core (${primaryAllyCarry.championId}) while ${duelist.championId} is isolated in sidelane`,
          strategicConsequence: `Allied split push is punished by decisive 5v4 enemy teamfight collapse onto vulnerable 4-man core`,
          netShift: -3.5
        });
      } else {
        const laneVictim = enemySquad.find(b => b.role === duelist.role) || enemySquad[0];
        ledger.record({
          mechanicalEventId: `UNCONTESTED_1V1_SPLIT_PRESSURE_${duelist.championId}_AGAINST_${laneVictim.championId}_ENABLED_BY_${waveclearStaller.championId}`,
          category: 'SPLIT_PUSH_MAP_PRESSURE',
          sourceChampions: [duelist.championId, waveclearStaller.championId],
          sourceMechanics: ['superiorDuelist', 'waveclearStall'],
          targetChampions: [laneVictim.championId],
          targetMechanics: ['inferior1v1Combat'],
          context: { formationContext: '1-3-1 / 1-4 split push map state' },
          counterplay: { available: true, mechanics: ['Send two champions to collapse on sidelane duelist or force aggressive Baron rush'] },
          immediateConsequence: `Allied duelist (${duelist.championId}) commands uncontested 1v1 side-lane pressure against ${laneVictim.championId} enabled by ${waveclearStaller.championId}'s waveclear stall`,
          strategicConsequence: `Allied composition exerts decisive uncontested side-lane pressure while 4-man core safely holds mid lane`,
          netShift: 4.5
        });
      }
    }
  }

  // ---------------------------------------------------------------------------
  // 6. TEAMFIGHT STRUCTURE & WOMBO COMBO EXECUTION
  // ---------------------------------------------------------------------------
  const usedWomboDisengagers = new Set<string>();
  let womboBreaksDisengageCredited = false;
  for (const setup of allySquad) {
    const isWomboSetup = Boolean(
      setup.cap.offensive.hasAOEInitiation &&
      (setup.cap.crowdControl.hasKnockup || setup.cap.crowdControl.hasSuppression) &&
      (setup.cap.isMelee || setup.cap.mobility.hasDashes || setup.cap.attackRange >= 500)
    );

    if (!isWomboSetup) continue;

    const consumer = allySquad.find(c => c !== setup && (
      c.cap.offensive.hasAOEInitiation &&
      (c.cap.offensive.hasMajorProjectileUlt ||
       c.cap.offensive.isChanneledUlt ||
       c.cap.offensive.hasPercentMaxHp ||
       c.cap.offensive.hasDelayedExecute ||
       c.cap.damageProfile.dealsMagic ||
       c.cap.damageProfile.dealsPhysical)
    ));

    if (!consumer) continue;

    const oppDisengager = enemySquad.find(b =>
      !usedWomboDisengagers.has(b.championId) &&
      (b.cap.crowdControl.createsAntiDashZone ||
       b.cap.defensive.hasAllyRescue ||
       (b.cap.crowdControl.hasDisengagePeel && isPeelerChampion(b.championId)))
    );
    const anyEnemyDisengager = enemySquad.some(b =>
      b.cap.crowdControl.createsAntiDashZone ||
      b.cap.defensive.hasAllyRescue ||
      (b.cap.crowdControl.hasDisengagePeel && isPeelerChampion(b.championId))
    );
    const oppAntiDash = enemySquad.find(b => b.cap.crowdControl.createsAntiDashZone);

    if (oppDisengager) {
      usedWomboDisengagers.add(oppDisengager.championId);
      ledger.record({
        mechanicalEventId: `DISENGAGE_COUNTERS_WOMBO_SETUP_${setup.championId}_INTO_${consumer.championId}_DENIED_BY_${oppDisengager.championId}`,
        category: 'TEAMFIGHT_STRUCTURE',
        sourceChampions: [oppDisengager.championId],
        sourceMechanics: ['hasDisengagePeel'],
        targetChampions: [setup.championId, consumer.championId],
        targetMechanics: ['clusteredCommitment'],
        context: { formationContext: 'AoE wombo combo follow-up window' },
        counterplay: { available: true, mechanics: ['Bait disengage ultimate before executing primary crowd control chain'] },
        immediateConsequence: `Enemy disengage (${oppDisengager.championId}) resets battlefield spacing, breaking allied combo chain between ${setup.championId} and ${consumer.championId}`,
        strategicConsequence: `Allied AoE wombo combo execution is disrupted by enemy disengage tools`,
        netShift: -3.5
      });
    } else if (anyEnemyDisengager) {
      // Single enemy disengager already exhausted above; credit at most 1 follow-up breakthrough when layering multiple wombo setups
      if (womboBreaksDisengageCredited) continue;
      womboBreaksDisengageCredited = true;
      ledger.record({
        mechanicalEventId: `DEVASTATING_WOMBO_COMBO_EXECUTION_${setup.championId}_INTO_${consumer.championId}_ON_${primaryEnemyCarry.championId}`,
        category: 'TEAMFIGHT_STRUCTURE',
        sourceChampions: [setup.championId, consumer.championId],
        sourceMechanics: ['aoeKnockup', 'aoeBurstExecution'],
        targetChampions: [primaryEnemyCarry.championId],
        targetMechanics: ['clusteredFormation'],
        context: { formationContext: 'Layered secondary wombo overwhelms single enemy disengage' },
        counterplay: { available: true, mechanics: ['Maintain spread formations in river choke points and purchase defensive Zhonya\'s'] },
        immediateConsequence: `Layered wombo initiation (${setup.championId} + ${consumer.championId}) forces through after enemy single disengage cooldown is exhausted`,
        strategicConsequence: `Multiple layered AoE setups overwhelm single-target disengage and still connect onto ${primaryEnemyCarry.championId}`,
        netShift: 3.5
      });
    } else if (oppAntiDash && setup.cap.mobility.hasDashes && !setup.cap.defensive.hasCCImmunity) {
      ledger.record({
        mechanicalEventId: `ANTI_DASH_INTERRUPTS_WOMBO_SETUP_${setup.championId}_VS_${oppAntiDash.championId}`,
        category: 'TEAMFIGHT_STRUCTURE',
        sourceChampions: [oppAntiDash.championId],
        sourceMechanics: ['createsAntiDashZone'],
        targetChampions: [setup.championId],
        targetMechanics: ['hasDashes'],
        context: { formationContext: 'Forward dash into wombo setup' },
        counterplay: { available: true, mechanics: ['Flash initiation or bait anti-dash zone duration'] },
        immediateConsequence: `Enemy anti-dash zone (${oppAntiDash.championId}) interrupts ${setup.championId}'s entry dash before wombo crowd control triggers`,
        strategicConsequence: `Allied wombo initiation entry is grounded by enemy anti-dash zone`,
        netShift: -3.0
      });
    } else {
      ledger.record({
        mechanicalEventId: `DEVASTATING_WOMBO_COMBO_EXECUTION_${setup.championId}_INTO_${consumer.championId}_ON_${primaryEnemyCarry.championId}`,
        category: 'TEAMFIGHT_STRUCTURE',
        sourceChampions: [setup.championId, consumer.championId],
        sourceMechanics: ['aoeKnockup', 'aoeBurstExecution'],
        targetChampions: [primaryEnemyCarry.championId],
        targetMechanics: ['clusteredFormation'],
        context: { formationContext: 'Neutral choke point 5v5 teamfight' },
        counterplay: { available: true, mechanics: ["Maintain spread formations in river choke points and purchase defensive Zhonya's"] },
        immediateConsequence: `Allied crowd control setup (${setup.championId}) chains into devastating AoE execution (${consumer.championId}) to wipe enemy backline ${primaryEnemyCarry.championId}`,
        strategicConsequence: `Devastating AoE knockup chains into synchronized burst follow-up in 5v5 teamfights`,
        netShift: 4.5
      });
    }
  }

  // ---------------------------------------------------------------------------
  // 7. PROTECT THE HYPERCARRY & SUSTAINED BACKLINE DPS
  // ---------------------------------------------------------------------------
  const hyperPriority = [...allySquad]
    .filter(hyper => {
      const teamfightRange = hyper.cap.attackProfile?.teamfightRange ?? hyper.cap.attackRange;
      const isMeleeTeamfight = hyper.cap.attackProfile ? hyper.cap.attackProfile.isMeleeTeamfight : hyper.cap.isMelee;
      return !isMeleeTeamfight && Boolean(
        hyper.cap.offensive.isOnHitHypercarry ||
        (hyper.cap.offensive.isAutoAttackReliant && teamfightRange >= 525) ||
        (!hyper.cap.utility.inflatedResistancesTank && hyper.prof && hyper.prof.latePower === 'VERY_HIGH' && (hyper.prof.scaling === 'HIGH' || hyper.prof.scaling === 'VERY_HIGH') && hyper.prof.earlyPower !== 'VERY_HIGH')
      );
    })
    .sort((a, b) => {
      const rank = (p: EvaluatedParticipant) =>
        (p.role === 'ADC' ? 4 : p.role === 'MID' ? 2 : 0) +
        (p.cap.offensive.isOnHitHypercarry ? 3 : p.cap.offensive.isAutoAttackReliant ? 2 : 0);
      return rank(b) - rank(a);
    });

  for (const hyper of hyperPriority.slice(0, 1)) {
    // Protección por AMENAZA concreta (no por categoría del campeón): ver assessCarryProtection.
    const protection = assessCarryProtection(hyper, allySquad, enemySquad);
    // Sin amenazas reveladas cubiertas por aliados no hay protección de equipo demostrable (ni self-cover ni ausencia de datos).
    if (!protection.threats.some(t => t.coveredFraction > 0 && t.coveredBy.length > 0)) continue;
    const oppIsolator = enemySquad.find(b =>
      b.cap.crowdControl.hasBanishToRealm ||
      (b.cap.crowdControl.hasSuppression && (!b.cap.isMelee || b.cap.mobility.hasLinearCharge))
    );
    const allyHasSpellShield = allySquad.some(p => p.cap.defensive.hasSpellShield);

    if (oppIsolator && !allyHasSpellShield) {
      ledger.record({
        mechanicalEventId: `ISOLATION_BYPASSES_PEEL_${oppIsolator.championId}_VS_${hyper.championId}`,
        category: 'BACKLINE_ACCESS_PROTECTION',
        sourceChampions: [oppIsolator.championId],
        sourceMechanics: ['hasBanishToRealm'],
        targetChampions: [hyper.championId],
        targetMechanics: ['requiresProtection'],
        context: { formationContext: 'Banish out of peel range' },
        counterplay: { available: true, mechanics: ['Carry must purchase Quicksilver Sash (QSS) or position strictly outside enemy cast range'] },
        immediateConsequence: `Enemy isolation (${oppIsolator.championId}) bypasses allied peel tools, directly isolating carry ${hyper.championId} from defensive assistance`,
        strategicConsequence: `Allied protect-the-carry system is vulnerable to unpeelable enemy suppression and isolation`,
        netShift: -3.5
      });
    } else {
      // Un evento por amenaza REALMENTE cubierta por aliados, con las herramientas concretas que la cubren.
      // Una herramienta redundante (amenaza ya cubierta por otra) no crea un evento nuevo.
      const nThreats = Math.max(1, protection.threats.length);
      for (const t of protection.threats) {
        if (t.coveredFraction <= 0 || t.coveredBy.length === 0) continue;
        ledger.record({
          mechanicalEventId: `PROTECTED_HYPERCARRY_${hyper.championId}_FROM_${t.id}_BY_${t.coveredBy.join('+')}`,
          category: 'BACKLINE_ACCESS_PROTECTION',
          sourceChampions: [...t.coveredBy, hyper.championId],
          sourceMechanics: t.tools,
          targetChampions: t.enemies,
          targetMechanics: [t.id === 'DIVE' ? 'hasDashes' : 'lockdownThreat'],
          context: { formationContext: t.id === 'DIVE' ? 'Enemy dive onto backline carry' : 'Enemy lockdown/pick onto carry' },
          counterplay: { available: true, mechanics: ['Enemy team must coordinate multi-angle simultaneous dives to deplete protective tools'] },
          immediateConsequence: `Protección concreta de ${hyper.championId} frente a ${t.id === 'DIVE' ? 'dive' : 'bloqueo/pick'} de ${t.enemies.join(', ')}: ${t.coveredBy.join(', ')} (${t.tools.join(', ')})`,
          strategicConsequence: `Allied hypercarry is preserved by dedicated protective layers to output decisive sustained damage`,
          netShift: +(3.5 * t.coveredFraction / nThreats).toFixed(3)
        });
      }
    }
  }

  // Enchanter steroid scaling synergy with ranged sustained hypercarry
  const primaryRangedAdcCarry = hyperPriority.find(
    h => h.cap.offensive.isOnHitHypercarry || h.cap.offensive.isAutoAttackReliant
  );
  if (primaryRangedAdcCarry) {
    const enchanterAlly = allySquad.find(p => p !== primaryRangedAdcCarry && p.cap.utility.hasEnchanterSteroid);
    if (enchanterAlly) {
      ledger.record({
        mechanicalEventId: `ENCHANTER_EMPOWERS_HYPERCARRY_${enchanterAlly.championId}_ON_${primaryRangedAdcCarry.championId}`,
        category: 'BACKLINE_ACCESS_PROTECTION',
        sourceChampions: [enchanterAlly.championId, primaryRangedAdcCarry.championId],
        sourceMechanics: ['hasEnchanterSteroid', 'sustainedCarryDPS'],
        targetChampions: [primaryEnemyCarry.championId],
        targetMechanics: ['scalingTeamfightRace'],
        context: { formationContext: 'Enchanter amplification on backline DPS' },
        counterplay: { available: true, mechanics: ['Force early skirmishes or purchase Serpent\'s Fang / Grievous Wounds'] },
        immediateConsequence: `${enchanterAlly.championId} amplifica supervivencia y DPS sostenido de ${primaryRangedAdcCarry.championId} en peleas front-to-back`,
        strategicConsequence: `Allied enchanter-carry pairing scales reliably in prolonged teamfights`,
        netShift: 3.0
      });
    }
  }

  // ---------------------------------------------------------------------------
  // 8. DAMAGE PROFILE DIVERSITY VS DEFENSIVE ITEMIZATION EFFICIENCY
  // ---------------------------------------------------------------------------
  const enemyTanks = enemySquad.filter(b => b.cap.utility.inflatedResistancesTank);

  if (enemyTanks.length > 0) {
    const primaryTank = enemyTanks[0];
    const isMonoPhysicalChamp = (a: EvaluatedParticipant) => {
      const dp = a.cap.damageProfile;
      if (dp?.primaryStyle) return dp.primaryStyle === 'PHYSICAL';
      return a.damageType === 'PHYSICAL';
    };

    const isMonoMagicChamp = (a: EvaluatedParticipant) => {
      const dp = a.cap.damageProfile;
      if (dp?.primaryStyle) return dp.primaryStyle === 'MAGIC';
      return a.damageType === 'MAGIC';
    };

    const isMixedOrTrueThreat = (a: EvaluatedParticipant) => {
      if (a.cap.utility.inflatedResistancesTank) return false;
      const dp = a.cap.damageProfile;
      if (dp?.primaryStyle) return dp.primaryStyle === 'MIXED' || dp.primaryStyle === 'TRUE';
      return a.damageType === 'MIXED' || a.damageType === 'TRUE';
    };

    const physicalCount = allySquad.filter(isMonoPhysicalChamp).length;
    const magicCount = allySquad.filter(isMonoMagicChamp).length;
    const mixedOrTrueCount = allySquad.filter(isMixedOrTrueThreat).length;

    if (physicalCount >= 4 && mixedOrTrueCount === 0) {
      const primaryAdc = allySquad.find(a => a.damageType === 'PHYSICAL' && !a.cap.isMelee) || allySquad[0];
      const zeroMagic = magicCount === 0;
      const monoPenalty = zeroMagic ? (enemyTanks.length >= 2 ? -5.5 : -4.0) : -1.5;
      ledger.record({
        mechanicalEventId: `ARMOR_ITEMIZATION_EXPLOITS_MONO_PHYSICAL_VS_${primaryTank.championId}_AGAINST_${primaryAdc.championId}`,
        category: 'DAMAGE_PROFILE_RESISTANCE',
        sourceChampions: [primaryTank.championId],
        sourceMechanics: ['pureArmorStacking', 'thornmailTabiEfficiency'],
        targetChampions: [primaryAdc.championId],
        targetMechanics: [zeroMagic ? 'monoPhysicalProfile' : 'heavyPhysicalSkew'],
        context: { formationContext: 'Defensive itemization completion (2+ items)' },
        counterplay: { available: true, mechanics: ['Purchase Lord Dominik / Serylda armor penetration and Black Cleaver shred'] },
        immediateConsequence: zeroMagic
          ? `Enemy tank (${primaryTank.championId}) stacks pure Armor items with 100% itemization efficiency against allied mono-physical damage`
          : `Enemy tank (${primaryTank.championId}) skews heavily toward Armor against ${physicalCount} physical threats (${magicCount} magic relief)`,
        strategicConsequence: zeroMagic
          ? `Allied mono-physical damage profile allows enemy frontliners to stonewall sustained damage with pure Armor itemization`
          : `Allied physical-heavy composition allows enemy frontliners to prioritize Armor despite a single magic source`,
        netShift: monoPenalty
      });
    } else if (magicCount >= 4 && mixedOrTrueCount === 0) {
      const primaryAp = allySquad.find(a => a.damageType === 'MAGIC' && !a.cap.isMelee) || allySquad[0];
      const zeroPhys = physicalCount === 0;
      const monoPenalty = zeroPhys ? (enemyTanks.length >= 2 ? -5.5 : -4.0) : -1.5;
      ledger.record({
        mechanicalEventId: `MR_ITEMIZATION_EXPLOITS_MONO_MAGIC_VS_${primaryTank.championId}_AGAINST_${primaryAp.championId}`,
        category: 'DAMAGE_PROFILE_RESISTANCE',
        sourceChampions: [primaryTank.championId],
        sourceMechanics: ['pureMRStacking', 'kaenicRookernEfficiency'],
        targetChampions: [primaryAp.championId],
        targetMechanics: [zeroPhys ? 'monoMagicProfile' : 'heavyMagicSkew'],
        context: { formationContext: 'Defensive magic resist itemization' },
        counterplay: { available: true, mechanics: ['Purchase Void Staff / Cryptbloom and build magic penetration'] },
        immediateConsequence: zeroPhys
          ? `Enemy tank (${primaryTank.championId}) stacks pure Magic Resistance (Kaenic Rookern / Force of Nature) with extreme efficiency against allied mono-magic damage`
          : `Enemy tank (${primaryTank.championId}) prioritizes Magic Resistance against ${magicCount} magic threats (${physicalCount} physical relief)`,
        strategicConsequence: zeroPhys
          ? `Allied mono-magic damage profile allows enemy frontliners to absorb team burst with dedicated MR itemization`
          : `Allied magic-heavy composition allows enemy frontliners to skew MR despite a single physical source`,
        netShift: monoPenalty
      });
    } else if ((physicalCount >= 2 && magicCount >= 2) || (physicalCount >= 1 && magicCount >= 1 && (physicalCount + magicCount + mixedOrTrueCount >= 4)) || mixedOrTrueCount >= 2) {
      const adThreat = allySquad.find(a => a.damageType === 'PHYSICAL');
      const apThreat = allySquad.find(a => a.damageType === 'MAGIC' || a.damageType === 'MIXED');
      if (adThreat && apThreat) {
        ledger.record({
          mechanicalEventId: `BALANCED_DAMAGE_SPLITS_TANK_RESISTANCES_VS_${primaryTank.championId}_BY_${adThreat.championId}_AND_${apThreat.championId}`,
          category: 'DAMAGE_PROFILE_RESISTANCE',
          sourceChampions: [adThreat.championId, apThreat.championId],
          sourceMechanics: ['dualDamageThreats', 'antiResistDistribution'],
          targetChampions: [primaryTank.championId],
          targetMechanics: ['splitResistTax'],
          context: { formationContext: 'Mid-game itemization tension' },
          counterplay: { available: true, mechanics: ['Enemy tank must build balanced hybrid defensive items'] },
          immediateConsequence: `Allied dual-damage distribution (${adThreat.championId} physical, ${apThreat.championId} magic) forces enemy tank ${primaryTank.championId} to split defensive budgets across both Armor and MR`,
          strategicConsequence: `Allied combined physical/magic damage distribution (${adThreat.championId} physical + ${apThreat.championId} magic) prevents enemy frontliners from optimizing against a single resistance type`,
          netShift: 2.5
        });
      }
    }

    const trueDamageThreats = allySquad.filter(
      a => a.cap.offensive.hasTrueDamage || a.cap.damageProfile?.primaryStyle === 'TRUE'
    );
    if (trueDamageThreats.length > 0 && enemyTanks.length > 0 && magicCount + mixedOrTrueCount >= 1) {
      ledger.record({
        mechanicalEventId: `TRUE_DAMAGE_BYPASSES_TANK_MITIGATION_${trueDamageThreats[0].championId}_VS_${primaryTank.championId}`,
        category: 'DAMAGE_PROFILE_RESISTANCE',
        sourceChampions: [trueDamageThreats[0].championId],
        sourceMechanics: ['hasTrueDamage', 'mitigationBypass'],
        targetChampions: [primaryTank.championId],
        targetMechanics: ['inflatedResistancesTank'],
        context: { formationContext: 'Extended front-to-back resistance check' },
        counterplay: { available: true, mechanics: ['Build raw health pools and reduce combat uptime with crowd control'] },
        immediateConsequence: `${trueDamageThreats[0].championId} aporta daño verdadero que ignora la acumulación de armadura/RM de ${primaryTank.championId}`,
        strategicConsequence: `La línea frontal rival pierde eficiencia de resistencias frente al daño verdadero aliado`,
        netShift: enemyTanks.length >= 2 ? 2.4 : 1.6
      });
    }
  }

  // Bot lane 2v2 all-in vs immobile unprotected scaling botlane
  const allyBotAdc = allySquad.find(a => a.role === 'ADC');
  const allyBotSup = allySquad.find(a => a.role === 'SUPPORT');
  const enemyBotAdc = enemySquad.find(b => b.role === 'ADC');
  const enemyBotSup = enemySquad.find(b => b.role === 'SUPPORT');
  if (allyBotAdc && allyBotSup && enemyBotAdc && enemyBotSup) {
    const allyAllInAdc = ratingToLevel(allyBotAdc.prof?.allIn) >= 3 || ratingToLevel(allyBotAdc.prof?.earlyPower) >= 3;
    const allyEngageSup = allyBotSup.cap.isMelee && (
      allyBotSup.cap.crowdControl.hasHook ||
      allyBotSup.cap.offensive.hasAOEInitiation ||
      allyBotSup.cap.crowdControl.hasKnockup ||
      allyBotSup.cap.crowdControl.hasPointAndClickCC
    );
    const enemyBotVulnerable =
      !enemyBotAdc.cap.mobility.hasDashes &&
      !enemyBotAdc.cap.mobility.hasBlinks &&
      !enemyBotAdc.cap.defensive.hasSpellShield &&
      !enemyBotSup.cap.utility.inflatedResistancesTank &&
      !enemyBotSup.cap.crowdControl.hasDisengagePeel &&
      !enemyBotSup.cap.crowdControl.createsAntiDashZone &&
      !enemyBotSup.cap.defensive.hasAllyRescue;
    if (allyAllInAdc && allyEngageSup && enemyBotVulnerable) {
      ledger.record({
        mechanicalEventId: `BOT_2V2_ALL_IN_PRESSURE_${allyBotAdc.championId}_${allyBotSup.championId}_VS_${enemyBotAdc.championId}_${enemyBotSup.championId}`,
        category: 'ENGAGE_DISENGAGE',
        sourceChampions: [allyBotAdc.championId, allyBotSup.championId],
        sourceMechanics: ['botAllInEngage', 'early2v2Lethality'],
        targetChampions: [enemyBotAdc.championId, enemyBotSup.championId],
        targetMechanics: ['immobileBotDuo', 'noHardDisengage'],
        context: { formationContext: '2v2 Bot Lane All-In' },
        counterplay: { available: true, mechanics: ['Yield early lane priority and freeze near turret until jungle hover'] },
        immediateConsequence: `Dúo agresivo (${allyBotAdc.championId} + ${allyBotSup.championId}) castiga la falta de desenganche real de ${enemyBotAdc.championId} + ${enemyBotSup.championId} en 2v2`,
        strategicConsequence: `Dominio temprano 2v2 en carril inferior genera control directo de oleadas, placas y dragones`,
        netShift: 2.0
      });
    }
  }
}

/**
 * Analyzes role distribution and resource allocation for the composition.
 * Evaluates what functions are lost or gained when champions are deployed in unconventional roles,
 * what demands are placed on surrounding picks, and distinguishes coherent flex from structurally costly drafts.
 */
export function evaluateRoleAndResourceEconomy(allySquad: EvaluatedParticipant[]): RoleResourceEconomy {
  const unconventionalAssignments: RoleResourceEconomy['unconventionalAssignments'] = [];
  const missingCoreFunctions: string[] = [];

  const hasRangedCarryDPS = allySquad.some(a => !a.cap.isMelee && a.cap.attackRange >= 500 && (a.cap.offensive.isAutoAttackReliant || a.cap.offensive.isOnHitHypercarry));
  const hasMagicDPS = allySquad.some(a => a.cap.damageProfile.dealsMagic && (a.cap.damageProfile.primaryStyle === 'MAGIC' || a.cap.damageProfile.primaryStyle === 'MIXED'));
  const hasPhysicalDPS = allySquad.some(a => a.cap.damageProfile.dealsPhysical && a.cap.damageProfile.primaryStyle === 'PHYSICAL');
  const hasFrontlineTank = allySquad.some(a => a.cap.utility.inflatedResistancesTank);
  const hasRangedWaveclear = allySquad.some(a => !a.cap.isMelee && a.cap.attackRange >= 500);

  for (const p of allySquad) {
    const prof = getChampionRoleProfile(p.championId);
    if (p.role === 'UNKNOWN') continue; // rol sin confirmar: no hay asignación que evaluar
    const isStandard = prof.plausibleRoles.includes(p.role);
    if (isStandard) continue;

    const lost: string[] = [];
    const gained: string[] = [];
    let resourceImpact = '';
    const demands: string[] = [];

    if (p.role === 'ADC') {
      if (p.cap.isMelee || !p.cap.offensive.isAutoAttackReliant) {
        lost.push('Daño sostenido a distancia de retaguardia', 'Toma continua y rápida de objetivos estructurales (torres/Barón)');
        demands.push('Exige que carriles individuales o la jungla aporten daño físico sostenido y asedio a distancia');
      }
      if (p.cap.utility.inflatedResistancesTank || p.cap.defensive.hasPassiveShield) {
        gained.push('Alta supervivencia y aguante en fase de líneas', 'Ancla adicional de control de masas');
        resourceImpact = 'Oro y oleadas principales asignadas a escalado defensivo/utilidad en lugar de DPS de tirador';
      } else if (p.cap.damageProfile.primaryStyle === 'MAGIC') {
        gained.push('Ráfaga de ejecución mágica', 'Presión de daño mágico concentrado');
        resourceImpact = 'Oro enfocado en poder de habilidad directo';
      }
    } else if (p.role === 'JUNGLE') {
      if (!p.cap.offensive.hasAOEInitiation && p.cap.mobility.dashIntensity !== 'HIGH') {
        lost.push('Iniciación o control de emboscada incondicional');
      }
      if (!p.cap.utility.inflatedResistancesTank && p.cap.offensive.isAutoAttackReliant) {
        lost.push('Presencia de primera línea de bajo recurso para seguridad de objetivos neutrales');
        gained.push('Amenaza adicional de escaramuza y daño cuerpo a cuerpo desde la jungla');
        resourceImpact = 'Alta dependencia de campamentos y oro; quedar atrás priva al equipo de presencia frontal con Castigo';
        demands.push('Exige que las líneas aporten anclas frontales y prioridad temprana');
      }
    } else if (p.role === 'SUPPORT') {
      if (p.cap.utility.inflatedResistancesTank) {
        lost.push('Economía de oro y experiencia para completar maestrías y objetos defensivos mayores');
        gained.push('Herramientas base de iniciación y control sin gastar selección de carril solitario');
        resourceImpact = 'Opera bajo presupuesto de soporte; retrasa puntos de inflexión de durabilidad';
        demands.push('Exige que los carriles solitarios provean la totalidad del daño');
      } else if (!p.cap.utility.hasEnchanterSteroid && !p.cap.crowdControl.hasDisengagePeel) {
        lost.push('Capas dedicadas de pelado y esteroides para tiradores');
        gained.push('Presión ofensiva directa en línea de bot');
        demands.push('Exige ganar intercambios tempranos antes de ser superados por utilidad defensiva');
      }
    } else if (p.role === 'TOP') {
      if (!p.cap.utility.inflatedResistancesTank && !p.cap.isMelee) {
        lost.push('Ancla física o duelista resistente en carril lateral largo');
        gained.push('Presión de rango y empuje temprano en carril superior');
        resourceImpact = 'Asigna el carril superior a un perfil frágil a distancia.';
        demands.push('Exige compensar primera línea en JUNGLE o SUPPORT para no quedar expuestos en peleas 5v5');
      } else {
        lost.push('Perfil clásico de carril superior');
        gained.push('Utilidad o ángulo táctico alternativo en carril superior');
        resourceImpact = 'Reasigna recursos de carril lateral hacia sinergia de equipo.';
        demands.push('Requiere coordinar oleadas laterales y cobertura de jungla');
      }
    } else if (p.role === 'MID') {
      if (p.cap.utility.inflatedResistancesTank || !hasRangedWaveclear) {
        lost.push('Daño sostenido mágico o alcance medio para defender torre central');
        gained.push('Prioridad de escaramuzas tempranas o control frontal desde carril central');
        resourceImpact = 'Orienta el carril central hacia utilidad/iniciación en vez de carry escalador.';
        demands.push('Exige que TOP, JUNGLE o ADC aporten el volumen principal de daño mágico o waveclear');
      }
    }

    unconventionalAssignments.push({
      championId: p.championId,
      role: p.role,
      lostFunctions: lost,
      gainedFunctions: gained,
      resourceImpact,
      demandsOnOtherPositions: demands
    });
  }

  const isCompleteDraft = allySquad.length === 5;
  const openRoles = ['TOP', 'JUNGLE', 'MID', 'ADC', 'SUPPORT'].filter(r => !allySquad.some(a => a.role === r));

  if (!hasRangedCarryDPS) {
    if (isCompleteDraft || (!openRoles.includes('ADC') && !openRoles.includes('MID'))) {
      missingCoreFunctions.push('Daño sostenido a distancia de tirador');
    }
  }
  if (!hasFrontlineTank) {
    if (isCompleteDraft || (!openRoles.includes('TOP') && !openRoles.includes('SUPPORT') && !openRoles.includes('JUNGLE'))) {
      missingCoreFunctions.push('Ancla de mitigación y durabilidad frontal');
    }
  }
  if (!hasRangedWaveclear) {
    if (isCompleteDraft || (!openRoles.includes('MID') && !openRoles.includes('ADC'))) {
      missingCoreFunctions.push('Limpieza segura de oleadas y asedio a distancia');
    }
  }
  if (!hasMagicDPS) {
    if (isCompleteDraft || (!openRoles.includes('MID') && !openRoles.includes('JUNGLE') && !openRoles.includes('TOP'))) {
      missingCoreFunctions.push('Amenaza de daño mágico (vulnerabilidad a acumulación de armadura)');
    }
  }
  if (!hasPhysicalDPS) {
    if (isCompleteDraft || (!openRoles.includes('ADC') && !openRoles.includes('TOP') && !openRoles.includes('JUNGLE'))) {
      missingCoreFunctions.push('Amenaza de daño físico (vulnerabilidad a resistencia mágica)');
    }
  }

  let coherenceVerdict: RoleResourceEconomy['coherenceVerdict'] = 'STANDARD_DISTRIBUTION';
  let explanation = 'Distribución estándar de roles en todas las posiciones.';

  if (unconventionalAssignments.length > 0) {
    if (missingCoreFunctions.length === 0) {
      coherenceVerdict = 'COHERENT_COMPENSATION';
      explanation = isCompleteDraft
        ? `Asignación no convencional de posiciones (${unconventionalAssignments.map(u => `${u.championId} ${u.role}`).join(', ')}) estratégicamente coherente: las demás posiciones compensan adecuadamente todas las funciones críticas sin vacíos estructurales.`
        : `Asignación no convencional de posiciones (${unconventionalAssignments.map(u => `${u.championId} ${u.role}`).join(', ')}): fase temprana de draft con funciones esenciales aún disponibles en los roles abiertos.`;
    } else {
      coherenceVerdict = isCompleteDraft ? 'STRUCTURALLY_COSTLY' : 'COHERENT_COMPENSATION';
      explanation = isCompleteDraft
        ? `Asignación no convencional (${unconventionalAssignments.map(u => `${u.championId} ${u.role}`).join(', ')}) genera costos estructurales compuestos: la composición carece de ${missingCoreFunctions.join(' y ')}, forzando una ejecución de margen estrecho.`
        : `Asignación no convencional (${unconventionalAssignments.map(u => `${u.championId} ${u.role}`).join(', ')}): balance estructural pendiente de definir con los roles restantes (${openRoles.join(', ')}).`;
    }
  }

  return {
    unconventionalAssignments,
    coherenceVerdict,
    missingCoreFunctions,
    explanation
  };
}

// -----------------------------------------------------------------------------
// EVALUATE COMPOSITION VALUE (Strictly Symmetric Causal Engine)
// -----------------------------------------------------------------------------

export function evaluateCompositionValue(input: CompositionMatchupInput): CompositionValueAnalysis {
  const allySquad = evaluateParticipants(input.allyTeam);
  const enemySquad = evaluateParticipants(input.enemyTeam);

  // Direction A -> B
  const ledgerAB = new CompositionLedger();
  evaluateDirectionalCompositionAdvantage(allySquad, enemySquad, ledgerAB);

  // Evaluate Role and Resource Economy (symmetric; NO automatic positive bonus for unconventional roles)
  const recordRoleEconomyPenalties = (
    own: EvaluatedParticipant[],
    opp: EvaluatedParticipant[],
    ledger: CompositionLedger,
    roleEconomy: RoleResourceEconomy
  ) => {
    const alreadyPenalizedDamageEconomy = ledger
      .getAcceptedEvents()
      .some(e => e.category === 'DAMAGE_PROFILE_RESISTANCE' && e.netShift < 0);
    if (roleEconomy.coherenceVerdict === 'STRUCTURALLY_COSTLY' && own.length === 5 && !alreadyPenalizedDamageEconomy) {
      ledger.record({
        mechanicalEventId: `UNCONVENTIONAL_ROLE_STRUCTURAL_DEFICIT_${roleEconomy.unconventionalAssignments.map(u => u.championId).join('_')}`,
        category: 'DAMAGE_PROFILE_RESISTANCE',
        sourceChampions: roleEconomy.unconventionalAssignments.map(u => u.championId),
        sourceMechanics: ['unconventionalRoleAllocation'],
        targetChampions: opp.map(b => b.championId).slice(0, 2),
        targetMechanics: ['roleDeficitExploitation'],
        context: { formationContext: 'Team composition structural allocation' },
        counterplay: { available: true, mechanics: ['Forzar peleas masivas de margen estrecho antes de que el rival explote la falta de rango'] },
        immediateConsequence: `Asignación no convencional (${roleEconomy.unconventionalAssignments.map(u => `${u.championId} ${u.role}`).join(', ')}) genera déficit de: ${roleEconomy.missingCoreFunctions.join(' y ')}`,
        strategicConsequence: roleEconomy.explanation,
        netShift: -3.0
      });
    }
    // Zero-gold SUPPORT starvation: gold-reliant auto-attack carry placed in SUPPORT outside plausible roles without tankiness or enchanter steroid
    for (const p of own) {
      if (p.role !== 'SUPPORT') continue;
      const prof = getChampionRoleProfile(p.championId);
      if (prof.plausibleRoles.includes('SUPPORT')) continue;
      const hasLowIncomeRoleKit = Boolean(
        p.cap.utility.hasEnchanterSteroid ||
        p.cap.utility.inflatedResistancesTank
      );
      if (p.cap.offensive.isAutoAttackReliant && !hasLowIncomeRoleKit) {
        ledger.record({
          mechanicalEventId: `SUPPORT_RESOURCE_STARVATION_${p.championId}`,
          category: 'DAMAGE_PROFILE_RESISTANCE',
          sourceChampions: opp.map(b => b.championId).slice(0, 1).length ? opp.map(b => b.championId).slice(0, 1) : [p.championId],
          sourceMechanics: ['lowIncomeSupportBudget'],
          targetChampions: [p.championId],
          targetMechanics: ['goldReliantCarryInSupport'],
          context: { formationContext: 'Zero-income Support resource economy' },
          counterplay: { available: true, mechanics: ['Explotar ventaja temprana de línea y falta de utilidad defensiva de soporte'] },
          immediateConsequence: `${p.championId} en SUPPORT depende de oro de carry y carece de iniciación/utilidad defensiva de bajo ingreso`,
          strategicConsequence: `La posición de soporte sufre déficit estructural de economía y utilidad de equipo`,
          netShift: -3.0
        });
      }
    }
  };

  const roleEconomy = evaluateRoleAndResourceEconomy(allySquad);
  recordRoleEconomyPenalties(allySquad, enemySquad, ledgerAB, roleEconomy);

  // Direction B -> A
  const ledgerBA = new CompositionLedger();
  evaluateDirectionalCompositionAdvantage(enemySquad, allySquad, ledgerBA);

  const enemyRoleEconomy = evaluateRoleAndResourceEconomy(enemySquad);
  recordRoleEconomyPenalties(enemySquad, allySquad, ledgerBA, enemyRoleEconomy);

  // Systemic strategic layers (Win Condition Coherence, Temporal Curve, Jungle-Lane Coupling)
  // Applied symmetrically on both AB and BA so mirror === 50 and fwd + rev === 100.
  const applySystemicStrategicLayer = (
    own: EvaluatedParticipant[],
    opp: EvaluatedParticipant[],
    ledger: CompositionLedger
  ) => {
    if (own.length < 2) return;
    const wcSys = evaluateWinConditionSystem(own, opp);
    for (const s of wcSys.synergies.slice(0, 1)) {
      ledger.record({
        mechanicalEventId: s.id,
        category: 'WIN_CONDITION_EXECUTION',
        sourceChampions: s.champions.slice(0, 3),
        sourceMechanics: ['compatibleWinConditions'],
        targetChampions: opp.slice(0, 2).map(o => o.championId),
        targetMechanics: ['singleVectorPressure'],
        context: { formationContext: 'Multi-vector win condition coherence' },
        counterplay: { available: true, mechanics: ['Adaptar visión y control de ritmo para bloquear el vector principal'] },
        immediateConsequence: s.description,
        strategicConsequence: s.description,
        netShift: s.shift,
      });
    }
    for (const c of wcSys.conflicts.slice(0, 2)) {
      ledger.record({
        mechanicalEventId: c.id,
        category: c.id.startsWith('REDUNDANCY_') ? 'EXECUTION_REDUNDANCY' : 'WIN_CONDITION_EXECUTION',
        sourceChampions: c.champions.slice(0, 3),
        sourceMechanics: ['structuralTension'],
        targetChampions: opp.slice(0, 2).map(o => o.championId),
        targetMechanics: ['coherentStructure'],
        context: { formationContext: 'Composition execution coherence' },
        counterplay: { available: true, mechanics: ['Completar herramientas faltantes en los slots abiertos o forzar escaramuzas aisladas'] },
        immediateConsequence: c.description,
        strategicConsequence: c.description,
        netShift: c.shift,
      });
    }

    const temporal = evaluateTemporalComparison(own, opp);
    for (const t of temporal.events.slice(0, 1)) {
      ledger.record({
        mechanicalEventId: t.id,
        category: 'TEMPORAL_SCALING_TRANSITION',
        sourceChampions: t.champions.slice(0, 3),
        sourceMechanics: ['powerCurveAlignment'],
        targetChampions: opp.slice(0, 2).map(o => o.championId),
        targetMechanics: ['temporalWindow'],
        context: { formationContext: 'Early / Mid / Late power transition' },
        counterplay: { available: true, mechanics: ['Controlar objetivos neutrales antes del punto de inflexión rival'] },
        immediateConsequence: t.description,
        strategicConsequence: t.description,
        netShift: t.shift,
      });
    }

    const jgLane = analyzeJungleLaneDependencies(own, opp);
    for (const j of jgLane.events.slice(0, 1)) {
      ledger.record({
        mechanicalEventId: j.id,
        category: 'WAVE_OBJECTIVE_TEMPO',
        sourceChampions: j.champions.slice(0, 3),
        sourceMechanics: ['jungleLaneDependency'],
        targetChampions: opp.slice(0, 2).map(o => o.championId),
        targetMechanics: ['riverPriority'],
        context: { formationContext: 'Jungle–Lane priority, CC setup and river control' },
        counterplay: { available: true, mechanics: ['Proteger entradas de jungla y empatar rotación temprana en río'] },
        immediateConsequence: j.description,
        strategicConsequence: j.description,
        netShift: j.shift,
      });
    }

    const holistic = analyzeHolisticInteraction(own, opp);
    for (const he of holistic.events.slice(0, 2)) {
      ledger.record(he);
    }
  };

  if (enemySquad.length > 0) {
    applySystemicStrategicLayer(allySquad, enemySquad, ledgerAB);
    applySystemicStrategicLayer(enemySquad, allySquad, ledgerBA);
  }

  // Reconcile mutually exclusive opposing events
  const acceptedAB = ledgerAB.getAcceptedEvents();
  const acceptedBA = ledgerBA.getAcceptedEvents();

  for (const eb of acceptedBA) {
    if (eb.mechanicalEventId.startsWith('UNCONTESTED_1V1_SPLIT_PRESSURE_')) {
      const matchAB = acceptedAB.find(ea => ea.mechanicalEventId.startsWith('UNCONTESTED_1V1_SPLIT_PRESSURE_'));
      if (matchAB) {
        matchAB.netShift = 0;
        matchAB.rejectionReason = 'Sidelane split push neutralized by symmetric enemy sidelane pressure';
        eb.netShift = 0;
        eb.rejectionReason = 'Sidelane split push neutralized by symmetric enemy sidelane pressure';
      }
    }
  }

  // Calculate net directional shifts
  const shiftAB = ledgerAB.calculateTotalShift();
  const shiftBA = ledgerBA.calculateTotalShift();

  // Combined symmetric net shift
  let netCausalShift = (shiftAB - shiftBA) / 2.0;

  // Draft Completeness Context:
  const isDraftComplete = allySquad.length === 5 && enemySquad.length === 5;
  const knownPicks = allySquad.length;
  const unknownSlots = Math.max(0, 5 - knownPicks);
  const knownEnemyPicks = enemySquad.length;
  const unknownEnemySlots = Math.max(0, 5 - knownEnemyPicks);
  const totalKnown = knownPicks + knownEnemyPicks;
  const draftPhase: DraftPhase = totalKnown >= 10 ? 'COMPLETE' : totalKnown >= 8 ? 'LATE' : totalKnown >= 4 ? 'MID' : 'EARLY';

  const completenessInfo: DraftCompletenessInfo = {
    knownPicks,
    unknownSlots,
    knownEnemyPicks,
    unknownEnemySlots,
    draftPhase,
    isDraftComplete
  };

  // Scale net shift based on draft completeness:
  // In a partial draft (e.g. 1 pick vs 1 pick = 2/10), systemic team composition swings cannot be evaluated as if 10 champions were locked.
  if (totalKnown < 10) {
    const completenessFactor = Math.min(1.0, Math.max(0.25, totalKnown / 10));
    netCausalShift = netCausalShift * completenessFactor;
  }

  // Map to symmetric 0..100 scale
  const compositionValue = mapShiftToCompositionValue(netCausalShift);

  let verdict: CompositionVerdict = 'NEUTRAL';
  if (compositionValue >= 68) verdict = 'EXTREMELY_FAVORED';
  else if (compositionValue >= 60) verdict = 'FAVORED';
  else if (compositionValue >= 54) verdict = 'SLIGHTLY_FAVORED';
  else if (compositionValue <= 32) verdict = 'EXTREMELY_DISADVANTAGED';
  else if (compositionValue <= 40) verdict = 'DISADVANTAGED';
  else if (compositionValue <= 46) verdict = 'SLIGHTLY_DISADVANTAGED';

  const effAB = ledgerAB.getEffectiveShifts();
  const effBA = ledgerBA.getEffectiveShifts();
  // Merge trace events with backward-compatible typing
  const allTraces: MechanicalTraceEvent[] = [
    ...ledgerAB.getEvents().map(e => ({
      mechanicalEventId: e.mechanicalEventId,
      category: e.category,
      sourceChampions: e.sourceChampions,
      sourceChampionId: e.sourceChampions[0] || 'Unknown',
      sourceMechanics: e.sourceMechanics,
      sourceMechanic: e.sourceMechanics.join(', '),
      targetChampions: e.targetChampions,
      targetChampionId: e.targetChampions[0] || 'Unknown',
      targetMechanics: e.targetMechanics,
      targetMechanic: e.targetMechanics.join(', '),
      context: e.context.formationContext,
      counterplay: e.counterplay.mechanics.join(', '),
      consequence: e.immediateConsequence,
      netShift: e.netShift,
      effectiveShift: effAB.get(e) ?? 0,
      accepted: Boolean(e.accepted),
      rejectionReason: e.rejectionReason
    })),
    ...ledgerBA.getEvents().map(e => ({
      mechanicalEventId: e.mechanicalEventId,
      category: e.category,
      sourceChampions: e.sourceChampions,
      sourceChampionId: e.sourceChampions[0] || 'Unknown',
      sourceMechanics: e.sourceMechanics,
      sourceMechanic: e.sourceMechanics.join(', '),
      targetChampions: e.targetChampions,
      targetChampionId: e.targetChampions[0] || 'Unknown',
      targetMechanics: e.targetMechanics,
      targetMechanic: e.targetMechanics.join(', '),
      context: e.context.formationContext,
      counterplay: e.counterplay.mechanics.join(', '),
      consequence: e.immediateConsequence,
      netShift: -e.netShift, // Inverted for enemy perspective
      effectiveShift: -(effBA.get(e) ?? 0),
      accepted: Boolean(e.accepted),
      rejectionReason: e.rejectionReason
    }))
  ];

  const advantages = ledgerAB.getAdvantages();
  const disadvantages = ledgerAB.getDisadvantages();

  const interactionBreakdown: InteractionBreakdown = {
    engage: advantages.find(a => a.toLowerCase().includes('initiat')) || 'Engagement vectors balanced between frontline initiates.',
    disengage: advantages.find(a => a.toLowerCase().includes('disengage') || a.toLowerCase().includes('peel')) || 'Defensive disengage tools sufficient against forward enemy posturing.',
    frontline: advantages.find(a => a.toLowerCase().includes('frontline') || a.toLowerCase().includes('durab')) || 'Frontline durability matched against enemy damage output.',
    backlineAccess: advantages.find(a => a.toLowerCase().includes('dive') || a.toLowerCase().includes('carry')) || 'Backline access windows dependent on defensive cooldown tracking.',
    damageProfile: advantages.find(a => a.toLowerCase().includes('damage') || a.toLowerCase().includes('armor') || a.toLowerCase().includes('resist')) || 'Mixed damage delivery prevents defensive resistance stonewalling.',
    rangeAndSpacing: advantages.find(a => a.toLowerCase().includes('range') || a.toLowerCase().includes('poke') || a.toLowerCase().includes('spacing')) || 'Neutral objective river spacing contested evenly.',
    waveAndObjectives: advantages.find(a => a.toLowerCase().includes('tempo') || a.toLowerCase().includes('objective') || a.toLowerCase().includes('wave')) || 'Waveclear and siege tempo balanced across major lanes.',
    splitPush: advantages.find(a => a.toLowerCase().includes('split') || a.toLowerCase().includes('sidelane')) || 'Side-lane duel pressure matched across primary lanes.',
    pickPotential: advantages.find(a => a.toLowerCase().includes('pick') || a.toLowerCase().includes('hook') || a.toLowerCase().includes('isolat')) || 'Vision and catch potential active around objective choke points.',
    teamfightStructure: advantages.find(a => a.toLowerCase().includes('wombo') || a.toLowerCase().includes('teamfight') || a.toLowerCase().includes('combo')) || '5v5 teamfight coordination dependent on target focus.'
  };

  const keyInteractions: string[] = allTraces
    .filter(t => t.accepted && Math.abs(t.netShift) >= 3.0)
    .slice(0, 6)
    .map(t => `${t.consequence} (${t.netShift > 0 ? '+' : ''}${t.netShift})`);

  const allyProfileDummy: TeamSystemProfile = { participants: input.allyTeam, capabilities: new Map(), laneProfiles: new Map(), initiators: [], peelDisengageTools: [], flankDivers: [], frontlineAnchors: [], sustainedShredders: [], artilleryPokers: [], sideLaneDuelists: [], hypercarries: [], womboSetups: [], womboConsumers: [] };
  const enemyProfileDummy: TeamSystemProfile = { participants: input.enemyTeam, capabilities: new Map(), laneProfiles: new Map(), initiators: [], peelDisengageTools: [], flankDivers: [], frontlineAnchors: [], sustainedShredders: [], artilleryPokers: [], sideLaneDuelists: [], hypercarries: [], womboSetups: [], womboConsumers: [] };

  const allyPlans = identifyTeamWinConditions(allyProfileDummy, enemyProfileDummy);
  const enemyPlans = identifyTeamWinConditions(enemyProfileDummy, allyProfileDummy);

  const primaryWinCondition = allyPlans[0]?.winCondition ?? 'FRONT_TO_BACK_TEAMFIGHT';
  const enemyWinCondition = enemyPlans[0]?.winCondition ?? 'FRONT_TO_BACK_TEAMFIGHT';
  const realizableWinConditions = allyPlans.filter(p => p.realizable).map(p => p.winCondition);
  const secondaryWinCondition = allyPlans.find(p => p.winCondition !== primaryWinCondition && p.realizable)?.winCondition || allyPlans[1]?.winCondition;
  const potentialWinConditions = allyPlans.map(p => p.winCondition);

  const positiveTraces = allTraces.filter(t => t.accepted && t.netShift > 0);
  const mechanicalAdvantageCount = positiveTraces.length;
  const mechanicalIntensitySum = Math.round(positiveTraces.reduce((sum, t) => sum + t.netShift, 0) * 10) / 10;

  // Differentiate confirmed vs unresolved aspects vs conditional risks
  const confirmedAspects: string[] = [];
  const unresolvedAspects: string[] = [];
  const conditionalRisks: string[] = [];

  for (const a of allySquad) {
    if (a.cap.utility.inflatedResistancesTank) {
      confirmedAspects.push(`${a.championId} (${a.role}) aporta solidez de tanque y ancla de mitigación frontal.`);
    }
    if (a.cap.crowdControl.createsAntiDashZone || a.cap.crowdControl.hasGrounding) {
      confirmedAspects.push(`${a.championId} (${a.role}) aporta herramientas activas de anclaje e interrupción anti-desplazamiento (anti-dash/grounding).`);
    } else if (a.cap.crowdControl.hasDisengagePeel) {
      confirmedAspects.push(`${a.championId} (${a.role}) aporta herramientas de control, dispersión y desenganche reactivo (disengage/peel).`);
    }
    if (a.cap.offensive.hasAOEInitiation) {
      confirmedAspects.push(`${a.championId} (${a.role}) aporta potencial de iniciación y control en área.`);
    }
  }
  if (confirmedAspects.length === 0 && allySquad.length > 0) {
    confirmedAspects.push(`Selección confirmada: ${allySquad.map(a => `${a.championId} (${a.role})`).join(', ')}.`);
  }

  const allyOpenRoles = ['TOP', 'JUNGLE', 'MID', 'ADC', 'SUPPORT'].filter(r => !allySquad.some(a => a.role === r));
  const hasRangedCarry = allySquad.some(a => !a.cap.isMelee && (a.role === 'ADC' || a.role === 'MID') && a.cap.attackRange >= 500);

  if (!isDraftComplete) {
    if (!hasRangedCarry && (allyOpenRoles.includes('ADC') || allyOpenRoles.includes('MID'))) {
      unresolvedAspects.push('Los picks restantes deberían aportar suficiente daño sostenido a distancia o herramientas de acceso para evitar una composición vulnerable al kite.');
    }
    if (!allySquad.some(a => a.cap.utility.inflatedResistancesTank) && (allyOpenRoles.includes('TOP') || allyOpenRoles.includes('SUPPORT') || allyOpenRoles.includes('JUNGLE'))) {
      unresolvedAspects.push('El equipo aún puede incorporar anclas de durabilidad frontal en las posiciones pendientes de selección.');
    }
    if (unknownSlots > 0) {
      unresolvedAspects.push(`Faltan ${unknownSlots} selecciones aliadas para definir la condición de victoria final y el perfil de daño.`);
    }
  }

  const enemyAntiDashOrGrounding = enemySquad.filter(b => b.cap.crowdControl.createsAntiDashZone || b.cap.crowdControl.hasGrounding);
  for (const b of enemyAntiDashOrGrounding) {
    confirmedAspects.push(`Amenaza rival confirmada: ${b.championId} cuenta con herramientas activas de anclaje o interrupción de desplazamientos (anti-dash/grounding).`);
  }

  for (const b of enemySquad) {
    if (b.cap.offensive.hasPercentMaxHp && !b.cap.offensive.hasTrueDamage) {
      conditionalRisks.push(`El daño porcentual de vida máxima de ${b.championId} representa una amenaza al aguante frontal si el combate se prolonga.`);
    } else if (b.cap.offensive.hasTrueDamage) {
      conditionalRisks.push(`El daño verdadero de ${b.championId} elude la mitigación defensiva directa.`);
    }
  }

  if (enemySquad.length < 5) {
    conditionalRisks.push('Un rival que termine incorporando daño porcentual o verdadero en selecciones futuras podría reducir la eficiencia de la primera línea.');
    if (enemyAntiDashOrGrounding.length === 0 && allySquad.some(a => a.cap.mobility.hasDashes)) {
      conditionalRisks.push('Un rival que incorpore herramientas activas de anclaje o interrupción de desplazamientos (anti-dash/grounding) en selecciones futuras podría reducir la fluidez de las iniciaciones frontales.');
    }
  }

  let winConditionState: WinConditionState = 'UNRESOLVED';
  if (isDraftComplete) {
    winConditionState = realizableWinConditions.length > 0 ? 'CLEAR_WIN_CONDITION' : 'WEAK_WIN_CONDITION';
  } else {
    winConditionState = allySquad.length >= 4 && realizableWinConditions.length > 0 ? 'CLEAR_WIN_CONDITION' : 'UNRESOLVED';
  }

  const executionConstraints: string[] = [];
  const adcOrMidOpen = allyOpenRoles.includes('ADC') || allyOpenRoles.includes('MID');

  if (!hasRangedCarry) {
    if (isDraftComplete || !adcOrMidOpen) {
      executionConstraints.push('Composición enteramente dependiente de combate cuerpo a cuerpo sin daño sostenido a distancia; alta vulnerabilidad a kiting y asedio pasivo rival si falla la iniciación.');
    } else {
      executionConstraints.push('Aspecto pendiente de resolución: Los picks restantes deberían aportar suficiente daño sostenido a distancia o herramientas de acceso para evitar una composición vulnerable al kite.');
    }
  }

  if (roleEconomy.coherenceVerdict === 'STRUCTURALLY_COSTLY' && isDraftComplete) {
    executionConstraints.push(`Costos estructurales por posiciones no convencionales (${roleEconomy.unconventionalAssignments.map(u => `${u.championId} ${u.role}`).join(', ')}): la composición carece de ${roleEconomy.missingCoreFunctions.join(' y ')}, forzando una ejecución de margen estrecho.`);
  }

  if (isDraftComplete) {
    if (realizableWinConditions.length === 1) {
      executionConstraints.push(`Condición de victoria univectorial (${realizableWinConditions[0]}): el equipo depende exclusivamente de forzar este plan sin alternativas viables si el rival lo neutraliza.`);
    } else if (realizableWinConditions.length === 0) {
      executionConstraints.push('Sin condición de victoria nítidamente realizable: el draft carece de los prerrequisitos fundamentales para imponer un plan de mapa coherente.');
    }
  } else {
    if (realizableWinConditions.length > 0) {
      executionConstraints.push(`Condición de victoria incipiente (${realizableWinConditions.join(', ')}): el equipo ya cuenta con bases para este vector, sujeto a completarse en los picks restantes.`);
    } else {
      executionConstraints.push('Condición de victoria en definición (UNRESOLVED): Con draft parcial, el plan de partida definitivo depende de complementar las funciones restantes en las siguientes fases.');
    }
  }

  if (primaryWinCondition === 'WOMBO_COMBO') {
    executionConstraints.push('Ventana de ejecución coordinada: Requiere sincronizar definitivas de control e impacto en área en cuellos de botella de objetivos neutrales.');
  }

  return {
    compositionValue,
    verdict,
    primaryWinCondition,
    secondaryWinCondition,
    enemyWinCondition,
    enemyCounterCondition: enemyPlans[0]?.reasons?.[0] ?? 'Counter playmaking and vision discipline',
    potentialWinConditions,
    realizableWinConditions,
    strategicAdvantages: advantages,
    strategicDisadvantages: disadvantages,
    interactionBreakdown,
    keyInteractions,
    executionDependencies: ['Maintain vision control around Dragon and Baron choke points.'],
    redundancy: ['Multi-vector tactical execution across primary roles.'],
    adaptationOptions: ['Adapt fight pacing to enemy defensive cooldown availability.'],
    compositionExplanation: `Composition value evaluated at ${compositionValue}/100 with ${ledgerAB.getAcceptedEvents().length} allied mechanical interactions.`,
    trace: allTraces,
    mechanicalAdvantageCount,
    mechanicalIntensitySum,
    roleEconomy,
    detailedPlans: allyPlans,
    executionConstraints,
    draftCompleteness: completenessInfo,
    confirmedAspects,
    unresolvedAspects,
    conditionalRisks,
    winConditionState
  };
}

export function identifyTeamWinConditions(
  p: TeamSystemProfile | TeamCompositionParticipant[],
  opp?: TeamSystemProfile | TeamCompositionParticipant[]
): PlanViability[] {
  const plans: PlanViability[] = [];
  const allyParticipants = Array.isArray(p) ? p : (p?.participants || []);
  const enemyParticipants = opp ? (Array.isArray(opp) ? opp : (opp.participants || [])) : [];
  const allySquad = evaluateParticipants(allyParticipants);
  const enemySquad = evaluateParticipants(enemyParticipants);
  const isPartialAlly = allySquad.length < 4;
  const openSlotsRemaining = Math.max(0, 5 - allySquad.length);

  const deriveStatus = (realizable: boolean, score: number, hasCoreSeed: boolean): PlanViabilityStatus => {
    if (realizable) return score >= 75 ? 'STRONG' : 'VIABLE';
    if (isPartialAlly && (hasCoreSeed || allySquad.length <= 2)) return 'UNRESOLVED';
    return 'WEAK';
  };

  // 1. WOMBO_COMBO
  const aoeSetups = allySquad.filter(a =>
    a.cap.offensive.hasAOEInitiation && (a.cap.crowdControl.hasKnockup || a.cap.crowdControl.hasSuppression)
  );
  const aoeFollowups = allySquad.filter(a => {
    if (a === aoeSetups[0]) return false;
    const isPureTankPeeler = a.cap.utility.inflatedResistancesTank && !a.cap.offensive.isOnHitHypercarry && !a.cap.offensive.isAutoAttackReliant && !a.cap.offensive.hasMajorProjectileUlt && !a.cap.offensive.isChanneledUlt;
    if (isPureTankPeeler) return false;
    return Boolean(
      a.cap.crowdControl.hasKnockup ||
      a.cap.offensive.hasMajorProjectileUlt ||
      a.cap.offensive.isChanneledUlt ||
      (a.cap.mobility.dashIntensity === 'HIGH' && a.cap.offensive.hasAOEInitiation) ||
      (a.cap.offensive.hasAOEInitiation && (a.prof?.allIn === 'HIGH' || a.prof?.allIn === 'VERY_HIGH')) ||
      a.cap.offensive.hasDelayedExecute
    );
  });
  const enemyDisengage = enemySquad.filter(b => b.cap.crowdControl.hasDisengagePeel);
  const enemyAntiDash = enemySquad.filter(b => b.cap.crowdControl.createsAntiDashZone);
  let womboScore = (aoeSetups.length * 28) + (aoeFollowups.length * 20) - (enemyDisengage.length * 15) - (enemyAntiDash.length * 15);
  womboScore = Math.max(10, Math.min(95, womboScore));
  const womboRealizable = womboScore >= 60 && aoeSetups.length >= 1 && aoeFollowups.length >= 1;

  // 2. PROTECT_THE_HYPERCARRY
  const hypercarries = allySquad.filter(a => {
    const isCarryRole = a.role === 'ADC' || a.role === 'MID' || (a.role === 'TOP' && a.prof?.scaling === 'VERY_HIGH');
    if (!isCarryRole) return false;
    const teamfightRange = a.cap.attackProfile?.teamfightRange ?? a.cap.attackRange;
    const isMeleeTeamfight = a.cap.attackProfile ? a.cap.attackProfile.isMeleeTeamfight : a.cap.isMelee;
    if (isMeleeTeamfight) return false;
    return Boolean(
      a.cap.offensive.isOnHitHypercarry ||
      (a.cap.offensive.isAutoAttackReliant && teamfightRange >= 525) ||
      (!a.cap.utility.inflatedResistancesTank && a.prof && a.prof.latePower === 'VERY_HIGH' && (a.prof.scaling === 'HIGH' || a.prof.scaling === 'VERY_HIGH') && a.prof.earlyPower !== 'VERY_HIGH')
    );
  });
  const peelers = allySquad.filter(a => {
    if (hypercarries.includes(a)) return false;
    return Boolean(
      isPeelerChampion(a.championId) ||
      a.cap.utility.hasEnchanterSteroid ||
      a.cap.crowdControl.hasDisengagePeel ||
      a.cap.crowdControl.createsAntiDashZone ||
      a.cap.defensive.hasAllyRescue ||
      a.cap.defensive.hasProjectileWall ||
      (a.cap.utility.inflatedResistancesTank && (
        a.cap.crowdControl.hasKnockup ||
        a.cap.crowdControl.hasPointAndClickCC ||
        a.cap.crowdControl.hasSuppression
      ))
    );
  });
  const enemyFlankers = enemySquad.filter(b => b.cap.mobility.dashIntensity === 'HIGH' || b.cap.mobility.hasBlinks);
  const hasEnchanter = peelers.some(pe => pe.cap.utility.hasEnchanterSteroid);
  let protectScore = 0;
  const hasProtectFrontline = allySquad.some(a => a.cap.utility.inflatedResistancesTank || a.cap.offensive.hasAOEInitiation);
  let protectionCoverage: number | null = null;
  if (hypercarries.length > 0) {
    // Con amenazas rivales reveladas la protección se mide por cobertura concreta (assessCarryProtection):
    // las capas redundantes no suman y un aliado "de categoría peel" sin herramienta aplicable no cuenta.
    protectionCoverage = assessCarryProtection(hypercarries[0], allySquad, enemySquad).coverage;
    if (protectionCoverage !== null) {
      protectScore = 30 + Math.round(50 * protectionCoverage) + (hasProtectFrontline ? 15 : -15) - (enemyFlankers.length * 5) + (hasEnchanter ? 5 : 0);
    } else {
      // Sin amenazas reveladas: criterio anterior por herramientas (no se afirma cobertura real)
      protectScore = 30 + (peelers.length * 18) + (hasEnchanter ? 25 : 0) + (hasProtectFrontline ? 15 : -15) - (enemyFlankers.length * 5);
    }
    protectScore = Math.max(10, Math.min(95, protectScore));
  }
  // Tensión protección/iniciación: una pieza que debe iniciar no está proteccionando a la vez. Un plan de "proteger al
  // hipercarry" con ≥2 iniciadores/divers comprometidos y ≤1 pieza de peel dedicada es contradictorio, no ejecutable.
  const committedInitiators = allySquad.filter(a =>
    !hypercarries.includes(a) &&
    (a.cap.offensive.hasAOEInitiation || (a.cap.isMelee && (a.cap.mobility.dashIntensity === 'HIGH' || a.cap.mobility.hasBlinks) && !a.cap.utility.inflatedResistancesTank))
  );
  const dedicatedPeelers = peelers.filter(pe => !committedInitiators.includes(pe));
  const protectInitiationConflict = hypercarries.length > 0 && committedInitiators.length >= 2 && dedicatedPeelers.length <= 1;
  if (protectInitiationConflict) protectScore = Math.min(protectScore, 45);
  const protectRealizable = !protectInitiationConflict && protectScore >= 60 && hypercarries.length > 0 && hasProtectFrontline &&
    (protectionCoverage !== null ? protectionCoverage >= 0.5 : peelers.length >= 2);

  if (protectRealizable && hasEnchanter && womboScore > 0) {
    womboScore = Math.max(10, womboScore - 25);
  }

  plans.push({
    winCondition: 'WOMBO_COMBO',
    realizable: womboRealizable,
    status: deriveStatus(womboRealizable, womboScore, aoeSetups.length > 0),
    score: womboScore,
    responsibleChampions: aoeSetups.length > 0 || aoeFollowups.length > 0
      ? [...aoeSetups.map(a => a.championId), ...aoeFollowups.map(a => a.championId)].filter((v, i, arr) => arr.indexOf(v) === i).slice(0, 4)
      : [],
    plan: 'Forzar peleas 5v5 agrupadas en cuellos de botella de objetivos neutrales (Dragón/Barón) encadenando iniciación masiva con daño en área continuo.',
    prerequisites: [
      'Al menos 1 iniciador de control en área confiable (knockup/supresión)',
      'Seguimiento inmediato de daño o control en área antes de que expire la cadena de CC'
    ],
    limitations: [
      ...(aoeSetups.length === 0 ? ['Falta iniciación masiva de control en área'] : []),
      ...(aoeFollowups.length === 0 ? ['Falta seguimiento sostenido de daño en área'] : []),
      ...(isPartialAlly ? [`Sujeto a ${openSlotsRemaining} selección(es) aliada(s) pendiente(s)`] : [])
    ],
    counterEvidence: [
      ...enemyDisengage.map(e => `${e.championId} aporta desenganche que puede interrumpir la cadena`),
      ...enemyAntiDash.map(e => `${e.championId} proyecta zona anti-desplazamiento`)
    ],
    counterplay: ['Dispersión de formación (evitar agruparse en embudos)', 'Uso de definitivas de desenganche para cortar el seguimiento', 'Zhonya / escudos de hechizo'],
    reasons: [
      aoeSetups.length > 0 ? `${aoeSetups.length} herramienta(s) de iniciación masiva en área (${aoeSetups.map(a => a.championId).join(', ')})` : 'Falta iniciación masiva de control en área',
      aoeFollowups.length > 0 ? `${aoeFollowups.length} recurso(s) de seguimiento de daño / CC en área` : 'Falta daño en área de seguimiento',
      enemyDisengage.length > 0 ? `Desenganche rival (${enemyDisengage.map(e => e.championId).join(', ')}) puede dispersar o neutralizar el combo` : 'No se detectan herramientas rivales de desenganche masivo entre los picks revelados'
    ]
  });

  plans.push({
    winCondition: 'PROTECT_THE_HYPERCARRY',
    realizable: protectRealizable,
    status: deriveStatus(protectRealizable, protectScore, hypercarries.length > 0),
    score: protectScore,
    responsibleChampions: hypercarries.length > 0
      ? [hypercarries[0].championId, ...peelers.map(pe => pe.championId)].slice(0, 3)
      : [],
    plan: 'Proteger y habilitar al hipercarry a distancia con múltiples capas de absorción y pelado para que ejecute daño sostenido sin riesgo.',
    prerequisites: [
      'Existencia de un hipercarry a distancia con escalado sobresaliente',
      'Al menos 2 capas activas de pelado/protección',
      'Línea frontal para sostener formación front-to-back'
    ],
    limitations: [
      ...(hypercarries.length === 0 ? ['No existe hipercarry a distancia confirmado'] : []),
      ...(peelers.length < 2 ? ['Capas de pelado insuficientes (<2)'] : []),
      ...(!hasProtectFrontline ? ['Falta ancla frontal que absorba la primera oleada'] : []),
      ...(protectInitiationConflict ? [`Contradicción interna: ${committedInitiators.map(c => c.championId).join(', ')} deben iniciar y no pueden proteger a la vez; solo ${dedicatedPeelers.length} pieza(s) de peel dedicada(s)`] : [])
    ],
    counterEvidence: enemyFlankers.map(f => `${f.championId} aporta flanqueo/acceso de alta movilidad sobre la retaguardia`),
    counterplay: ['Flanqueo multi-ángulo para sobrepasar la línea frontal', 'Daño de hostigamiento de largo alcance', 'Asesinos con invulnerabilidad'],
    reasons: [
      hypercarries.length > 0 ? `Hipercarry sostenido activo (${hypercarries.map(h => h.championId).join(', ')})` : 'No hay hipercarry a distancia dedicado en la composición',
      peelers.length > 0 ? `${peelers.length} herramienta(s) de pelado y protección disponibles (${peelers.map(pe => pe.championId).join(', ')})` : 'Faltan capas dedicadas de protección de retaguardia',
      hasProtectFrontline ? 'Ancla de línea frontal presente para absorber embestidas' : 'Falta tanque o línea frontal sólida para estructurar el combate',
      enemyFlankers.length > 0 ? `Flanqueadores rivales (${enemyFlankers.length}) amenazan la supervivencia del carry` : 'Baja amenaza de flanqueo rival confirmada'
    ]
  });

  // 3. SPLIT_PUSH_PRESSURE
  const soloDuelists = allySquad.filter(a => (a.role === 'TOP' || a.role === 'MID') && isGeneralizedSplitPusher(a.championId));
  const allied4ManCore = soloDuelists.length > 0 ? allySquad.filter(a => a !== soloDuelists[0]) : allySquad;
  const has4ManRangedWaveclear = allied4ManCore.some(a => !a.cap.isMelee && a.cap.attackRange >= 500);
  const has4ManDisengage = allied4ManCore.some(a =>
    a.cap.crowdControl.hasDisengagePeel ||
    a.cap.crowdControl.createsAntiDashZone ||
    isPeelerChampion(a.championId) ||
    Boolean(a.cap.utility.createsTerrain)
  );
  const has4ManStall = has4ManRangedWaveclear && has4ManDisengage;
  const oppDuelists = enemySquad.filter(b => (b.role === 'TOP' || b.role === 'MID') && isGeneralizedSplitPusher(b.championId));
  const enemyHardEngageCollapse = enemySquad.filter(b => b.cap.offensive.hasAOEInitiation && (b.cap.mobility.hasDashes || b.cap.mobility.hasLinearCharge));
  const isAllInWomboComp = aoeSetups.length >= 2 && aoeFollowups.length >= 2;

  let splitScore = 15;
  if (soloDuelists.length > 0) {
    splitScore = 50 + (has4ManStall ? 35 : 0) - (oppDuelists.length * 15) - (enemyHardEngageCollapse.length > 0 && !has4ManStall ? 25 : 0) - (isAllInWomboComp ? 30 : 0);
    splitScore = Math.max(10, Math.min(95, splitScore));
  }
  const splitRealizable = splitScore >= 60 && soloDuelists.length > 0 && has4ManStall && oppDuelists.length === 0 && !isAllInWomboComp;
  plans.push({
    winCondition: 'SPLIT_PUSH_PRESSURE',
    realizable: splitRealizable,
    status: deriveStatus(splitRealizable, splitScore, soloDuelists.length > 0),
    score: splitScore,
    responsibleChampions: soloDuelists.map(d => d.championId),
    plan: 'Generar presión lateral asimétrica 1-4 o 1-3-1 forzando al rival a enviar múltiples miembros a responder al duelista mientras el núcleo de 4 controla el mapa.',
    prerequisites: [
      'Duelista 1v1 dedicado en carril solitario (TOP/MID) con amenaza estructural',
      'Núcleo de 4 miembros con limpieza de oleadas a distancia y desenganche defensivo para evitar ser forzados 4v5',
      'Composición que no dependa exclusivamente de agruparse en 5v5'
    ],
    limitations: [
      ...(soloDuelists.length === 0 ? ['Sin duelista de presión lateral dedicado'] : []),
      ...(!has4ManStall ? ['El núcleo aliado carece de limpieza a distancia y desenganche simultáneo para sostener el 4v5'] : []),
      ...(isAllInWomboComp ? ['El exceso de herramientas 5v5 Wombo reduce la eficiencia de dividir al equipo'] : [])
    ],
    counterEvidence: [
      ...oppDuelists.map(o => `${o.championId} iguala o contesta el duelo 1v1 lateral`),
      ...(!has4ManStall ? enemyHardEngageCollapse.map(e => `${e.championId} amenaza colapso 5v4 sobre el núcleo`) : [])
    ],
    counterplay: ['Iniciación dura 5v4 rápida sobre el núcleo central desprotegido', 'Duelista rival que iguale el 1v1 en el carril lateral', 'Aceleración rápida de objetivos mayores (Barón)'],
    reasons: [
      soloDuelists.length > 0 ? `Duelista lateral dedicado en carril solitario (${soloDuelists[0].championId}) activo` : 'No hay duelista dedicado de carril solitario (TOP/MID) apto para split-push',
      has4ManStall ? 'Núcleo de 4 miembros dispone de rango y desenganche para demorar la línea central' : 'El núcleo de 4 carece de rango seguro o desenganche, vulnerable a iniciaciones 4v5',
      oppDuelists.length > 0 ? `El rival contesta con duelista matched en carril lateral (${oppDuelists.map(o => o.championId).join(', ')})` : 'No se detecta duelista rival confirmado para contestar 1v1',
      isAllInWomboComp ? 'La composición está optimizada para pelea agrupada 5v5 (Wombo), por lo que el split push disuelve su principal ventaja' : 'Distribución táctica compatible con avance lateral'
    ]
  });

  // 4. FRONT_TO_BACK_TEAMFIGHT
  const hasFrontlineAnchor = allySquad.some(a => a.cap.utility.inflatedResistancesTank);
  const hasRangedDPSBackline = allySquad.some(a => {
    const tfRange = a.cap.attackProfile?.teamfightRange ?? a.cap.attackRange;
    const isMeleeTf = a.cap.attackProfile ? a.cap.attackProfile.isMeleeTeamfight : a.cap.isMelee;
    return (a.role === 'ADC' || a.role === 'MID') && !isMeleeTf && tfRange >= 500 && (a.cap.offensive.isAutoAttackReliant || a.cap.offensive.isOnHitHypercarry || a.cap.damageProfile.dealsMagic);
  });
  const enemyTankBusters = enemySquad.filter(b => b.cap.offensive.hasTrueDamage || b.cap.offensive.hasPercentMaxHp);
  let f2bScore = (hasFrontlineAnchor ? 40 : 10) + (hasRangedDPSBackline ? 40 : 10) - (enemyTankBusters.length * 10);
  f2bScore = Math.max(10, Math.min(95, f2bScore));
  const f2bRealizable = f2bScore >= 60 && hasFrontlineAnchor && hasRangedDPSBackline;
  plans.push({
    winCondition: 'FRONT_TO_BACK_TEAMFIGHT',
    realizable: f2bRealizable,
    status: deriveStatus(f2bRealizable, f2bScore, hasFrontlineAnchor || hasRangedDPSBackline),
    score: f2bScore,
    responsibleChampions: [...allySquad.filter(a => a.cap.utility.inflatedResistancesTank).map(a => a.championId), ...allySquad.filter(a => (a.role === 'ADC' || a.role === 'MID') && !a.cap.isMelee && a.cap.attackRange >= 500).map(a => a.championId)].slice(0, 4),
    plan: 'Formar una línea frontal sólida que absorba la agresión enemiga mientras los tiradores/magos de retaguardia trituran secuencialmente de adelante hacia atrás.',
    prerequisites: ['Tanque de primera línea con alta mitigación', 'Tirador o mago de retaguardia a distancia con daño sostenido'],
    limitations: [
      ...(!hasFrontlineAnchor ? ['Falta ancla frontal dedicada'] : []),
      ...(!hasRangedDPSBackline ? ['Falta fuente confirmada de daño sostenido a distancia'] : [])
    ],
    counterEvidence: enemyTankBusters.map(e => `${e.championId} aplica daño porcentual o verdadero sobre primera línea`),
    counterplay: allySquad.length < 5
      ? ['Flanqueo que elimine a la retaguardia', 'Daño porcentual de vida máxima', 'Desenganche que evite la pelea estática']
      : ['Flanqueo que elimine a la retaguardia saltándose la línea frontal', 'Destructores de tanques con daño verdadero o porcentual', 'Desenganche que evite la pelea estática'],
    reasons: [
      hasFrontlineAnchor ? 'Ancla de primera línea presente' : (allySquad.length < 5 ? 'Pendiente de definir ancla de primera línea en picks restantes' : 'Falta tanque dedicado con mitigación inflada'),
      hasRangedDPSBackline ? 'Daño sostenido a distancia de retaguardia disponible' : (allySquad.length < 5 ? 'Pendiente de definir daño sostenido a distancia en picks restantes' : 'Falta tirador o mago de retaguardia a distancia con daño continuo'),
      enemyTankBusters.length > 0 ? `El rival posee trituradores de tanque (${enemyTankBusters.map(b => b.championId).join(', ')})` : 'Sin trituración directa de tanques confirmada en los picks rivales actuales'
    ]
  });

  // 5. POKE_SIEGE
  const pokeThreats = allySquad.filter(a => {
    const tfRange = a.cap.attackProfile?.teamfightRange ?? a.cap.attackRange;
    const isMeleeTf = a.cap.attackProfile ? a.cap.attackProfile.isMeleeTeamfight : a.cap.isMelee;
    return !isMeleeTf && (tfRange >= 575 || ratingToLevel(a.prof?.poke) >= 4);
  });
  const allyPeelForPoke = allySquad.filter(a => a.cap.crowdControl.hasDisengagePeel || a.cap.crowdControl.createsAntiDashZone || a.cap.crowdControl.hasGrounding || a.cap.defensive.hasAllyRescue);
  const enemyDiversAgainstPoke = enemySquad.filter(b => b.cap.mobility.dashIntensity === 'HIGH' || b.cap.mobility.hasBlinks || b.cap.mobility.hasLinearCharge);
  let pokeScore = (pokeThreats.length * 28) + (allyPeelForPoke.length * 20) - (enemyDiversAgainstPoke.length * 15);
  pokeScore = Math.max(10, Math.min(95, pokeScore));
  const pokeExposedToMultiDive = enemyDiversAgainstPoke.length >= 2 && allyPeelForPoke.length === 0;
  const pokeRealizable = pokeScore >= 60 && pokeThreats.length >= 2 && allyPeelForPoke.length >= 1 && !pokeExposedToMultiDive;
  plans.push({
    winCondition: 'POKE_SIEGE',
    realizable: pokeRealizable,
    status: deriveStatus(pokeRealizable, pokeScore, pokeThreats.length >= 1),
    score: pokeScore,
    responsibleChampions: pokeThreats.map(pt => pt.championId),
    plan: 'Desgastar la salud rival desde rango seguro alrededor de torres y objetivos neutrales antes de forzar cualquier combate directo.',
    prerequisites: ['Al menos 2 campeones con rango de hostigamiento o artillería superior', 'Capas de pelado y desenganche para mantener la distancia'],
    limitations: [
      ...(pokeThreats.length < 2 ? ['Menos de 2 fuentes consistentes de hostigamiento de largo alcance'] : []),
      ...(allyPeelForPoke.length === 0 ? ['Sin herramientas de pelado para proteger el asedio'] : []),
      ...(pokeExposedToMultiDive ? ['Plan no ejecutable contra múltiple dive rival sin herramienta de desenganche'] : [])
    ],
    counterEvidence: enemyDiversAgainstPoke.map(d => `${d.championId} puede cerrar brecha sobre la línea de asedio`),
    counterplay: ['Iniciación dura con salto de brecha (hard engage)', 'Curación y sustain masivo', 'Flanqueo desde la niebla de guerra'],
    reasons: [
      pokeThreats.length >= 2 ? `${pokeThreats.length} campeones de largo alcance habilitan el asedio` : 'Alcance de artillería/hostigamiento insuficiente',
      allyPeelForPoke.length > 0 ? 'Pelado aliado previene el cierre de brecha rival' : 'Línea de poke vulnerable sin desenganche',
      enemyDiversAgainstPoke.length > 0 ? `Iniciadores de alta movilidad rivales (${enemyDiversAgainstPoke.length}) amenazan el espaciado` : 'Baja amenaza confirmada de cierre de brecha rival'
    ]
  });

  // 6. DIVE_ASSASSINATION
  const divers = allySquad.filter(a => (a.cap.mobility.dashIntensity === 'HIGH' || a.cap.mobility.hasBlinks) && (a.cap.offensive.hasDelayedExecute || a.cap.offensive.hasPercentMaxHp || a.cap.offensive.hasTrueDamage));
  const diveEnablers = allySquad.filter(a => !divers.includes(a) && (a.cap.offensive.hasAOEInitiation || a.cap.defensive.hasAllyRescue || a.cap.utility.hasEnchanterSteroid));
  const enemyPointClick = enemySquad.filter(b => b.cap.crowdControl.hasPointAndClickCC);
  const enemyAntiDashTools = enemySquad.filter(b => b.cap.crowdControl.createsAntiDashZone);
  let diveScore = (divers.length * 28) + (diveEnablers.length > 0 ? 20 : 0) - (enemyPointClick.length * 15) - (enemyAntiDashTools.length * 20);
  diveScore = Math.max(10, Math.min(95, diveScore));
  const diveRealizable = diveScore >= 60 && divers.length >= 1 && (divers.length >= 2 || diveEnablers.length >= 1);
  plans.push({
    winCondition: 'DIVE_ASSASSINATION',
    realizable: diveRealizable,
    status: deriveStatus(diveRealizable, diveScore, divers.length > 0),
    score: diveScore,
    responsibleChampions: divers.map(d => d.championId),
    plan: 'Saltar la línea frontal enemiga para ejecutar de forma fulminante a los carries de retaguardia antes de que puedan posicionarse.',
    prerequisites: ['Iniciadores/asesinos con alta movilidad y ráfaga letal', 'Al menos un segundo ángulo de presión o habilitación para no quedar aislado 1v5'],
    limitations: [
      ...(divers.length === 0 ? ['Sin amenazas reales de salto/ejecución a retaguardia'] : []),
      ...(divers.length === 1 && diveEnablers.length === 0 ? ['Un único diver aislado sin seguimiento ni distracción'] : [])
    ],
    counterEvidence: [
      ...enemyPointClick.map(e => `${e.championId} tiene CC punto por punto para frenar la entrada`),
      ...enemyAntiDashTools.map(e => `${e.championId} restringe dashes de entrada`)
    ],
    counterplay: ['Control de masas punto por punto', 'Zonas anti-desplazamiento (Grounding)', 'Objetos defensivos (Zhonya, Ángel Guardián)'],
    reasons: [
      divers.length > 0 ? `${divers.length} amenaza(s) de zambullida de alta movilidad disponibles (${divers.map(d => d.championId).join(', ')})` : 'Faltan herramientas de zambullida a la retaguardia',
      enemyPointClick.length > 0 ? `Control punto por punto rival (${enemyPointClick.map(e => e.championId).join(', ')}) bloquea la entrada` : 'No se detecta bloqueo punto por punto rival',
      enemyAntiDashTools.length > 0 ? 'Zonas anti-desplazamiento rivales frenan la aproximación' : 'Sin zonas anti-dash confirmadas en el rival'
    ]
  });

  // 7. PICK_ISOLATION
  const pickTools = allySquad.filter(a => a.cap.crowdControl.hasHook || a.cap.crowdControl.hasPointAndClickCC || a.cap.offensive.hasMajorProjectileUlt);
  const pickFollowupBurst = allySquad.filter(a => !pickTools.includes(a) && (a.prof?.allIn === 'HIGH' || a.prof?.allIn === 'VERY_HIGH' || a.cap.offensive.hasDelayedExecute));
  const enemySpellShields = enemySquad.filter(b => b.cap.defensive.hasSpellShield);
  const enemyTanksBodyblock = enemySquad.filter(b => b.cap.utility.inflatedResistancesTank);
  let pickScore = (pickTools.length * 28) + (pickFollowupBurst.length > 0 ? 18 : 0) - (enemySpellShields.length * 15) - (enemyTanksBodyblock.length * 10);
  pickScore = Math.max(10, Math.min(95, pickScore));
  const pickRealizable = pickScore >= 60 && pickTools.length >= 1 && pickFollowupBurst.length >= 1;
  plans.push({
    winCondition: 'PICK_ISOLATION',
    realizable: pickRealizable,
    status: deriveStatus(pickRealizable, pickScore, pickTools.length > 0),
    score: pickScore,
    responsibleChampions: pickTools.map(pt => pt.championId),
    plan: 'Asegurar control de visión en la niebla de guerra para interceptar y eliminar objetivos descolocados antes del choque 5v5.',
    prerequisites: ['Herramienta de enganche o control a distancia', 'Daño de seguimiento inmediato para borrar al objetivo'],
    limitations: [
      ...(pickTools.length === 0 ? ['Sin herramientas de captura o enganche confiable'] : []),
      ...(pickFollowupBurst.length === 0 ? ['Falta ráfaga aliada para convertir el pick en eliminación rápida'] : [])
    ],
    counterEvidence: [
      ...enemySpellShields.map(e => `${e.championId} posee escudo de hechizos para absorber el enganche`),
      ...enemyTanksBodyblock.map(t => `${t.championId} puede bloquear trayectorias frontales`)
    ],
    counterplay: ['Moverse agrupados tras la primera línea de tanques', 'Escudos de hechizo', 'Control de visión superior con centinelas de control'],
    reasons: [
      pickTools.length > 0 ? `${pickTools.length} herramienta(s) de caza/aislamiento disponibles (${pickTools.map(pt => pt.championId).join(', ')})` : 'Faltan herramientas de gancho o aislamiento a larga distancia',
      enemySpellShields.length > 0 ? `Escudos de hechizo rivales (${enemySpellShields.map(e => e.championId).join(', ')}) absorben cazas` : 'Sin escudos de hechizo rivales confirmados',
      enemyTanksBodyblock.length > 0 ? `Tanques rivales (${enemyTanksBodyblock.map(t => t.championId).join(', ')}) interceptan trayectorias` : 'Sin tanques rivales que bloqueen trayectorias'
    ]
  });

  // 8. ANTI_DIVE_PEEL
  const antiDiveTools = allySquad.filter(a => a.cap.crowdControl.createsAntiDashZone || a.cap.crowdControl.hasGrounding || a.cap.crowdControl.hasDisengagePeel || a.cap.defensive.hasAllyRescue || isPeelerChampion(a.championId));
  const protectedThreats = allySquad.filter(a => !a.cap.isMelee && (a.cap.offensive.isAutoAttackReliant || a.cap.damageProfile.dealsMagic));
  let antiDiveScore = (antiDiveTools.length * 24) + (protectedThreats.length >= 1 ? 20 : 0) + (enemyFlankers.length >= 1 ? 10 : 0);
  antiDiveScore = Math.max(10, Math.min(90, antiDiveScore));
  const antiDiveRealizable = antiDiveTools.length >= 2 && protectedThreats.length >= 1 && antiDiveScore >= 60;
  plans.push({
    winCondition: 'ANTI_DIVE_PEEL',
    realizable: antiDiveRealizable,
    status: deriveStatus(antiDiveRealizable, antiDiveScore, antiDiveTools.length >= 1),
    score: antiDiveScore,
    responsibleChampions: antiDiveTools.map(a => a.championId).slice(0, 3),
    plan: 'Castigar cualquier entrada agresiva rival acumulando capas de anti-dash, grounding y pelado alrededor de los carries.',
    prerequisites: ['Al menos 2 campeones con herramientas concretas de pelado/anti-dive', 'Carries a distancia que capitalicen la neutralización del dive'],
    limitations: [
      ...(antiDiveTools.length < 2 ? ['Herramientas defensivas insuficientes para cubrir múltiples ángulos de salto'] : []),
      ...(protectedThreats.length === 0 ? ['Sin carries sostenidos que conviertan el anti-dive en daño ganador'] : [])
    ],
    counterEvidence: enemySquad.filter(b => b.cap.defensive.hasCCImmunity || b.cap.defensive.hasSpellShield).map(b => `${b.championId} puede atravesar CC con inmunidad o escudo`),
    counterplay: ['Atacar desde rango largo sin comprometer dashes', 'Baitear cooldowns de pelado antes de comprometer'],
    reasons: [
      antiDiveTools.length >= 2 ? `${antiDiveTools.length} capas de anti-dive/pelado activas (${antiDiveTools.map(a => a.championId).join(', ')})` : 'Menos de 2 herramientas sólidas de anti-dive',
      protectedThreats.length > 0 ? `Retaguardia a distancia (${protectedThreats.map(t => t.championId).join(', ')}) protegida para escalar` : 'Sin retaguardia a distancia que requiera protección'
    ]
  });

  // 9. CATCH_COLLAPSE
  const collapseStarters = allySquad.filter(a => a.cap.crowdControl.hasHook || a.cap.crowdControl.hasPointAndClickCC || a.cap.mobility.hasLinearCharge || a.cap.offensive.hasMajorProjectileUlt);
  const collapseBurst = allySquad.filter(a => a.prof?.allIn === 'HIGH' || a.prof?.allIn === 'VERY_HIGH' || a.cap.mobility.dashIntensity === 'HIGH');
  let catchScore = (collapseStarters.length * 22) + (collapseBurst.length * 16) - (enemyDisengage.length * 12);
  catchScore = Math.max(10, Math.min(88, catchScore));
  const catchRealizable = catchScore >= 60 && collapseStarters.length >= 1 && collapseBurst.length >= 2;
  plans.push({
    winCondition: 'CATCH_COLLAPSE',
    realizable: catchRealizable,
    status: deriveStatus(catchRealizable, catchScore, collapseStarters.length > 0),
    score: catchScore,
    responsibleChampions: [...collapseStarters.map(c => c.championId), ...collapseBurst.map(c => c.championId)].filter((v, i, arr) => arr.indexOf(v) === i).slice(0, 3),
    plan: 'Castigar rotaciones rivales entre líneas colapsando rápidamente con movilidad y CC de medio alcance.',
    prerequisites: ['Al menos 1 iniciador de alcance medio/largo', 'Al menos 2 campeones capaces de colapsar y rematar con ráfaga'],
    limitations: [
      ...(collapseStarters.length === 0 ? ['Sin herramienta clara de apertura sobre rotaciones'] : []),
      ...(collapseBurst.length < 2 ? ['Falta seguimiento móvil para completar el colapso'] : [])
    ],
    counterEvidence: enemyDisengage.map(e => `${e.championId} puede frenar el colapso en bloque`),
    counterplay: ['Rotar con visión profunda previa y cobertura de tanques'],
    reasons: [
      collapseStarters.length > 0 ? `Apertura de colapso disponible (${collapseStarters.map(c => c.championId).join(', ')})` : 'Falta herramienta de captura inicial',
      collapseBurst.length >= 2 ? `${collapseBurst.length} amenazas rápidas de seguimiento para rematar` : 'Seguimiento móvil insuficiente'
    ]
  });

  // 10. OBJECTIVE_CONTROL
  const zoneControllers = allySquad.filter(a => a.cap.utility.createsTerrain || (!a.cap.isMelee && a.cap.offensive.hasAOEInitiation) || a.cap.crowdControl.createsAntiDashZone || a.cap.crowdControl.hasGrounding);
  const sustainedObjectiveDps = allySquad.filter(a => a.cap.offensive.isAutoAttackReliant || a.cap.offensive.isOnHitHypercarry || a.cap.offensive.hasPercentMaxHp);
  let objScore = (zoneControllers.length * 16) + (sustainedObjectiveDps.length * 16) + (hasFrontlineAnchor ? 12 : 0);
  objScore = Math.max(10, Math.min(78, objScore));
  const objRealizable = objScore >= 60 && zoneControllers.length >= 1 && sustainedObjectiveDps.length >= 1 && allySquad.length >= 3;
  plans.push({
    winCondition: 'OBJECTIVE_CONTROL',
    realizable: objRealizable,
    status: deriveStatus(objRealizable, objScore, zoneControllers.length > 0 && sustainedObjectiveDps.length > 0),
    score: objScore,
    responsibleChampions: [...zoneControllers.map(z => z.championId), ...sustainedObjectiveDps.map(d => d.championId)].filter((v, i, arr) => arr.indexOf(v) === i).slice(0, 3),
    plan: 'Asegurar el foso de Dragón y Barón con control de terreno/zonas y daño sostenido eficiente a objetivos épicos.',
    prerequisites: ['Control de zona o terreno en accesos al río', 'Daño sostenido fiable para derretir objetivos neutrales'],
    limitations: [
      ...(zoneControllers.length === 0 ? ['Sin herramientas de zonificación para cerrar accesos al foso'] : []),
      ...(sustainedObjectiveDps.length === 0 ? ['Velocidad limitada para asegurar Barón/Dragón rápido'] : [])
    ],
    counterEvidence: enemySquad.filter(b => b.cap.mobility.hasBlinks || b.cap.defensive.hasInvulnerability).slice(0, 2).map(b => `${b.championId} puede disputar o saltar muros del foso`),
    counterplay: ['Forzar peleas lejos de objetivos antes de su aparición'],
    reasons: [
      zoneControllers.length > 0 ? `Control espacial de río activo (${zoneControllers.map(z => z.championId).join(', ')})` : 'Control de zona limitado',
      sustainedObjectiveDps.length > 0 ? `DPS sostenido sobre épicos (${sustainedObjectiveDps.map(d => d.championId).join(', ')})` : 'Falta DPS sostenido contra objetivos'
    ]
  });

  // 11. SCALING_INSURANCE
  const lateScalers = allySquad.filter(a => a.prof?.latePower === 'VERY_HIGH' || a.prof?.scaling === 'VERY_HIGH');
  const stallers = allySquad.filter(a => a.prof?.waveclear === 'HIGH' || a.prof?.waveclear === 'VERY_HIGH' || a.cap.utility.inflatedResistancesTank);
  const earlyEnemySnowballers = enemySquad.filter(b => b.prof?.earlyPower === 'VERY_HIGH');
  let scaleScore = (lateScalers.length * 26) + (stallers.length >= 1 ? 18 : 0) - (earlyEnemySnowballers.length * 12);
  scaleScore = Math.max(10, Math.min(88, scaleScore));
  const scaleRealizable = scaleScore >= 60 && lateScalers.length >= 2 && stallers.length >= 1;
  plans.push({
    winCondition: 'SCALING_INSURANCE',
    realizable: scaleRealizable,
    status: deriveStatus(scaleRealizable, scaleScore, lateScalers.length >= 1),
    score: scaleScore,
    responsibleChampions: lateScalers.map(s => s.championId),
    plan: 'Estabilizar oleadas y evitar peleas innecesarias en juego temprano para superar al rival a partir de 3+ objetos.',
    prerequisites: ['Al menos 2 campeones de escalado tardío sobresaliente', 'Limpieza o aguante suficiente para no colapsar antes de minuto 20'],
    limitations: [
      ...(lateScalers.length < 2 ? ['Insuficientes piezas de escalado tardío confirmado'] : []),
      ...(stallers.length === 0 ? ['Sin limpieza o contención suficiente para frenar asedios tempranos'] : [])
    ],
    counterEvidence: earlyEnemySnowballers.map(e => `${e.championId} genera presión extrema temprana para cerrar el mapa antes del escalado`),
    counterplay: ['Acelerar placas tempranas, Heraldos y cerrar el mapa antes de 25 minutos'],
    reasons: [
      lateScalers.length >= 2 ? `${lateScalers.length} amenazas de juego tardío (${lateScalers.map(s => s.championId).join(', ')})` : 'Menos de 2 piezas claras de escalado tardío',
      stallers.length > 0 ? 'Herramientas de contención y limpieza para llegar a picos de poder' : 'Riesgo de ceder torres tempranas por baja limpieza'
    ]
  });

  // 12. EARLY_TEMPO_SNOWBALL
  const earlyDominators = allySquad.filter(a => a.prof?.earlyPower === 'HIGH' || a.prof?.earlyPower === 'VERY_HIGH');
  const earlyPriorityLanes = allySquad.filter(a => a.prof?.lanePriority === 'HIGH' || a.prof?.lanePriority === 'VERY_HIGH');
  const enemyAntiSnowball = enemySquad.filter(b => b.prof?.laneNeutralization === 'HIGH' || b.prof?.waveclear === 'VERY_HIGH');
  const earlyClosingTools = allySquad.filter(
    a => (!a.cap.isMelee && a.cap.attackRange >= 550 && (a.cap.offensive.isAutoAttackReliant || ratingToLevel(a.prof?.poke) >= 3)) ||
         (a.cap.offensive.hasAOEInitiation && (a.cap.mobility.hasDashes || a.cap.mobility.hasLinearCharge))
  );
  const blockedEarlyByStall = enemyAntiSnowball.length >= 2 && earlyClosingTools.length === 0;
  let snowballScore = (earlyDominators.length * 22) + (earlyPriorityLanes.length * 14) - (enemyAntiSnowball.length * 10);
  snowballScore = Math.max(10, Math.min(88, snowballScore));
  const snowballRealizable = snowballScore >= 60 && earlyDominators.length >= 2 && earlyPriorityLanes.length >= 2 && !blockedEarlyByStall;
  plans.push({
    winCondition: 'EARLY_TEMPO_SNOWBALL',
    realizable: snowballRealizable,
    status: deriveStatus(snowballRealizable, snowballScore, earlyDominators.length >= 1),
    score: snowballScore,
    responsibleChampions: earlyDominators.map(e => e.championId).slice(0, 4),
    plan: 'Imponer prioridad de líneas desde nivel 1-6 para invadir jungla, asegurar Larvas/Heraldo y acelerar el ritmo antes del escalado rival.',
    prerequisites: ['Al menos 2 campeones con poder temprano alto', 'Al menos 2 líneas con prioridad de empuje para apoyar invasiones', 'Herramientas de asedio o dive para cerrar torres'],
    limitations: [
      ...(earlyDominators.length < 2 ? ['Faltan campeones con picos tempranos para forzar ventaja'] : []),
      ...(earlyPriorityLanes.length < 2 ? ['Prioridad de líneas insuficiente para rotar primero al río'] : []),
      ...(blockedEarlyByStall ? ['Sin asedio ni iniciación de dive para cerrar torres ante la limpieza rival'] : [])
    ],
    counterEvidence: enemyAntiSnowball.map(e => `${e.championId} neutraliza el ritmo temprano limpiando oleadas de forma segura`),
    counterplay: ['Ceder prioridad inicial, proteger entradas de jungla y escalar con seguridad'],
    reasons: [
      earlyDominators.length >= 2 ? `${earlyDominators.length} campeones fuertes en juego temprano (${earlyDominators.map(e => e.championId).join(', ')})` : 'Poder temprano insuficiente para forzar bola de nieve',
      earlyPriorityLanes.length >= 2 ? `${earlyPriorityLanes.length} líneas con prioridad temprana` : 'Baja prioridad combinada de líneas'
    ]
  });

  // 13. DISENGAGE_COUNTER_ENGAGE
  const disengageCore = allySquad.filter(a => a.cap.crowdControl.hasDisengagePeel || a.cap.defensive.hasAllyRescue || a.cap.utility.hasEnchanterSteroid);
  const counterEngagePayoff = allySquad.filter(a => a.cap.offensive.hasAOEInitiation || (!a.cap.isMelee && a.cap.offensive.isAutoAttackReliant));
  let disengageScore = (disengageCore.length * 24) + (counterEngagePayoff.length >= 1 ? 20 : 0);
  disengageScore = Math.max(10, Math.min(88, disengageScore));
  const disengageRealizable = disengageScore >= 60 && disengageCore.length >= 2 && counterEngagePayoff.length >= 1;
  plans.push({
    winCondition: 'DISENGAGE_COUNTER_ENGAGE',
    realizable: disengageRealizable,
    status: deriveStatus(disengageRealizable, disengageScore, disengageCore.length >= 1),
    score: disengageScore,
    responsibleChampions: disengageCore.map(d => d.championId).slice(0, 3),
    plan: 'Absorber y reiniciar la primera embestida enemiga con desenganche para contraatacar cuando sus cooldowns estén agotados.',
    prerequisites: ['Al menos 2 campeones con herramientas reales de desenganche/rescate', 'Daño o contra-iniciación para castigar al rival sobreextendido'],
    limitations: [
      ...(disengageCore.length < 2 ? ['Herramientas insuficientes para frenar múltiples amenazas frontales'] : []),
      ...(counterEngagePayoff.length === 0 ? ['Falta castigo ofensivo tras reiniciar la pelea'] : [])
    ],
    counterEvidence: enemySquad.filter(b => b.cap.defensive.hasCCImmunity).map(b => `${b.championId} ignora parte del desenganche mediante inmunidad a CC`),
    counterplay: ['Jugar con hostigamiento a distancia sin comprometer all-in'],
    reasons: [
      disengageCore.length >= 2 ? `${disengageCore.length} capas de desenganche activo (${disengageCore.map(d => d.championId).join(', ')})` : 'Desenganche limitado',
      counterEngagePayoff.length > 0 ? 'Contraataque viable tras absorber la entrada rival' : 'Falta seguimiento de contraataque'
    ]
  });

  // 15. ZONE_CONTROL
  const dedicatedZoneControllers = allySquad.filter(a =>
    a.cap.utility.createsTerrain ||
    a.cap.crowdControl.hasPerimeterStun ||
    a.cap.crowdControl.createsAntiDashZone ||
    a.cap.crowdControl.hasGrounding ||
    (!a.cap.isMelee && a.cap.offensive.hasAOEInitiation && a.cap.damageProfile.dealsMagic)
  );
  const zonePayoff = allySquad.filter(a =>
    !a.cap.isMelee && a.cap.attackRange >= 500 && (a.prof?.waveclear === 'HIGH' || a.prof?.waveclear === 'VERY_HIGH' || a.cap.offensive.isAutoAttackReliant)
  );
  const enemyZoneBypassers = enemySquad.filter(b => b.cap.mobility.hasBlinks || b.cap.defensive.hasCCImmunity);
  let zoneScore = (dedicatedZoneControllers.length * 24) + (zonePayoff.length > 0 ? 18 : 0) - (enemyZoneBypassers.length * 10);
  zoneScore = Math.max(10, Math.min(88, zoneScore));
  const zoneRealizable = zoneScore >= 60 && dedicatedZoneControllers.length >= 2 && zonePayoff.length >= 1;
  plans.push({
    winCondition: 'ZONE_CONTROL',
    realizable: zoneRealizable,
    status: deriveStatus(zoneRealizable, zoneScore, dedicatedZoneControllers.length >= 1),
    score: zoneScore,
    responsibleChampions: dedicatedZoneControllers.map(z => z.championId).slice(0, 4),
    plan: 'Sellar accesos estrechos, terreno y cuellos de botella de río para denegar entradas rivales y forzar combates en zonas favorables.',
    prerequisites: [
      'Al menos 2 fuentes de control de área, terreno o perímetro defensivo',
      'Limpieza de oleadas o daño sostenido para capitalizar la retención de zona'
    ],
    limitations: [
      ...(dedicatedZoneControllers.length < 2 ? ['Control de zona insuficiente para cerrar múltiples ángulos de río'] : []),
      ...(zonePayoff.length === 0 ? ['Falta daño a distancia para castigar a quienes queden atrapados fuera de zona'] : [])
    ],
    counterEvidence: enemyZoneBypassers.map(e => `${e.championId} puede cruzar barreras con parpadeo o inmunidad a CC`),
    counterplay: ['Flanquear con parpadeos antes de que se fije la posición', 'Desgaste a distancia superior fuera de la zona'],
    reasons: [
      dedicatedZoneControllers.length >= 2 ? `${dedicatedZoneControllers.length} controladores de área/terreno (${dedicatedZoneControllers.map(z => z.championId).join(', ')})` : 'Control de área y perímetro limitado',
      zonePayoff.length > 0 ? 'Retaguardia con alcance para castigar los accesos bloqueados' : 'Falta seguimiento sostenido sobre las zonas cerradas'
    ]
  });

  // 16. SKIRMISH_PRESSURE
  const skirmishPieces = allySquad.filter(a =>
    (a.role === 'TOP' || a.role === 'JUNGLE' || a.role === 'MID' || a.role === 'SUPPORT') &&
    (ratingToLevel(a.prof?.earlyPower) >= 3 || ratingToLevel(a.prof?.midPower) >= 3) &&
    (a.cap.mobility.dashIntensity === 'HIGH' || a.cap.crowdControl.hasPointAndClickCC || a.cap.crowdControl.hasKnockup || a.cap.crowdControl.hasDisengagePeel || a.prof?.allIn === 'HIGH' || a.prof?.allIn === 'VERY_HIGH')
  );
  const prioSupportLanes = allySquad.filter(a => a.role !== 'JUNGLE' && ratingToLevel(a.prof?.lanePriority) >= 3);
  let skirmishScore = (skirmishPieces.length * 22) + (prioSupportLanes.length * 14) - (enemyAntiSnowball.length * 8);
  skirmishScore = Math.max(10, Math.min(88, skirmishScore));
  const skirmishRealizable = skirmishScore >= 60 && skirmishPieces.length >= 2 && prioSupportLanes.length >= 1;
  plans.push({
    winCondition: 'SKIRMISH_PRESSURE',
    realizable: skirmishRealizable,
    status: deriveStatus(skirmishRealizable, skirmishScore, skirmishPieces.length >= 1),
    score: skirmishScore,
    responsibleChampions: skirmishPieces.map(s => s.championId).slice(0, 4),
    plan: 'Dominar escaramuzas 2v2 y 3v3 en río y jungla aprovechando prioridad de líneas para rotar primero y romper el mapa antes del 5v5.',
    prerequisites: [
      'Al menos 2 campeones fuertes en escaramuza temprana/media (río 2v2 / 3v3)',
      'Prioridad real en al menos una línea adyacente para rotar primero'
    ],
    limitations: [
      ...(skirmishPieces.length < 2 ? ['Falta fuerza combinada en escaramuzas de río'] : []),
      ...(prioSupportLanes.length === 0 ? ['Sin líneas con prioridad para acompañar invasiones o cangrejos'] : [])
    ],
    counterEvidence: enemyAntiSnowball.map(e => `${e.championId} absorbe oleadas bajo torre y niega escaramuzas tempranas`),
    counterplay: ['Ceder el primer río, wardear entradas de jungla y forzar 5v5 más tarde'],
    reasons: [
      skirmishPieces.length >= 2 ? `${skirmishPieces.length} piezas activas de escaramuza (${skirmishPieces.map(s => s.championId).join(', ')})` : 'Presión insuficiente en 2v2 / 3v3',
      prioSupportLanes.length > 0 ? `Respaldado por prioridad en ${prioSupportLanes.map(l => l.role).join(', ')}` : 'Líneas sin prioridad para respaldar rotaciones de río'
    ]
  });

  // Sort plans strictly: realizable plans FIRST, then score descending
  plans.sort((a, b) => {
    if (a.realizable !== b.realizable) {
      return a.realizable ? -1 : 1;
    }
    return b.score - a.score;
  });

  return plans;
}

/* ───────────────────── Systemic Strategic Evaluators (No Fixed Label Bonuses) ───────────────────── */

export interface SystemicLedgerDelta {
  id: string;
  description: string;
  shift: number;
  champions: string[];
}

export interface WinConditionSystemAnalysis {
  plans: PlanViability[];
  synergies: SystemicLedgerDelta[];
  conflicts: SystemicLedgerDelta[];
  missingExecutionTools: string[];
}

/**
 * Evalúa compatibilidad, requisitos, redundancias dañinas y contradicciones entre condiciones de victoria.
 * Cero bonos planos por etiqueta: todo desplazamiento parte de requisitos reales cumplidos o faltantes.
 */
export function evaluateWinConditionSystem(
  allyInput: EvaluatedParticipant[] | TeamCompositionParticipant[],
  enemyInput: EvaluatedParticipant[] | TeamCompositionParticipant[]
): WinConditionSystemAnalysis {
  const allySquad: EvaluatedParticipant[] =
    allyInput.length > 0 && 'cap' in allyInput[0]
      ? (allyInput as EvaluatedParticipant[])
      : evaluateParticipants(allyInput as TeamCompositionParticipant[]);
  const enemySquad: EvaluatedParticipant[] =
    enemyInput.length > 0 && 'cap' in enemyInput[0]
      ? (enemyInput as EvaluatedParticipant[])
      : evaluateParticipants(enemyInput as TeamCompositionParticipant[]);

  const plans = identifyTeamWinConditions(
    allySquad.map(a => ({ championId: a.championId, role: a.role as Role, roleConfirmed: a.roleConfirmed })),
    enemySquad.map(e => ({ championId: e.championId, role: e.role as Role, roleConfirmed: e.roleConfirmed }))
  );

  const synergies: SystemicLedgerDelta[] = [];
  const conflicts: SystemicLedgerDelta[] = [];
  const missingExecutionTools: string[] = [];

  if (allySquad.length < 2) {
    return { plans, synergies, conflicts, missingExecutionTools };
  }

  const openRoles = allySquad.length >= 5
    ? []
    : (['TOP', 'JUNGLE', 'MID', 'ADC', 'SUPPORT'] as Role[]).filter(
        r => !allySquad.some(a => a.roleConfirmed !== false && a.role === r)
      );
  const isMeleeTf = (a: EvaluatedParticipant) =>
    a.cap.attackProfile ? a.cap.attackProfile.isMeleeTeamfight : a.cap.isMelee;
  const tankCount = allySquad.filter(a => a.cap.utility.inflatedResistancesTank).length;
  const engageTools = allySquad.filter(
    a =>
      (a.cap.isMelee && (
        a.cap.offensive.hasAOEInitiation ||
        a.cap.crowdControl.hasKnockup ||
        a.cap.crowdControl.hasSuppression ||
        (a.cap.crowdControl.hasPointAndClickCC && a.cap.mobility.hasDashes)
      )) ||
      a.cap.crowdControl.hasHook ||
      (!a.cap.isMelee && a.cap.offensive.hasMajorProjectileUlt && hasHardCcUlt(a.championId))
  );
  const carrySquishies = allySquad.filter(
    a => !a.cap.utility.inflatedResistancesTank && !isMeleeTf(a) && !isPeelerChampion(a.championId)
  );
  const peelCount = allySquad.filter(
    a => isPeelerChampion(a.championId) || a.cap.defensive.hasAllyRescue || a.cap.crowdControl.createsAntiDashZone
  ).length;
  const hasRealDisengage = allySquad.some(
    a =>
      a.cap.crowdControl.createsAntiDashZone ||
      a.cap.defensive.hasAllyRescue ||
      (a.cap.crowdControl.hasDisengagePeel && isPeelerChampion(a.championId))
  );

  // 1. High-damage composition without frontline AND without reliable engage
  if (allySquad.length >= 3 && tankCount === 0 && engageTools.length === 0 && carrySquishies.length >= 2) {
    const frontlineRolesOpen = openRoles.filter(r => r === 'TOP' || r === 'JUNGLE' || r === 'SUPPORT').length;
    const isCritical = allySquad.length >= 5 || (allySquad.length >= 4 && frontlineRolesOpen === 0);
    missingExecutionTools.push('Sin frontline ni iniciación confiable para habilitar peleas');
    conflicts.push({
      id: `NO_FRONTLINE_OR_ENGAGE_HIGH_DAMAGE_${allySquad.map(a => a.championId).slice(0, 3).join('_')}`,
      description: `Mucho daño en ${carrySquishies.map(c => c.championId).join(', ')}, pero sin frontline ni iniciación confiable: nadie absorbe el primer choque ni abre peleas.`,
      shift: isCritical ? -4.0 : allySquad.length >= 4 ? -3.0 : -1.5,
      champions: carrySquishies.map(c => c.championId),
    });
  }

  // 2. Harmful redundancy: 3+ fragile backline carries without frontline or peel
  if (carrySquishies.length >= 3 && tankCount === 0 && peelCount === 0 && allySquad.length >= 4) {
    conflicts.push({
      id: `REDUNDANCY_EXPOSED_BACKLINE_CARRIES_${carrySquishies.map(c => c.championId).slice(0, 3).join('_')}`,
      description: `Redundancia dañina de retaguardia frágil (${carrySquishies.map(c => c.championId).join(', ')}) sin primera línea ni pelado para sostenerla.`,
      shift: allySquad.length >= 5 ? -3.0 : -2.0,
      champions: carrySquishies.map(c => c.championId),
    });
  }

  // 2b. Engage/utility saturation without sustained carry DPS follow-up
  const utilityEngagePieces = allySquad.filter(
    a =>
      a.cap.utility.inflatedResistancesTank ||
      (a.cap.utility.hasEnchanterSteroid && !(a.role === 'MID' && a.cap.damageProfile.primaryStyle === 'MAGIC' && a.cap.offensive.hasAOEInitiation)) ||
      (a.cap.isMelee && a.cap.offensive.hasAOEInitiation)
  );
  const sustainedCarryDps = allySquad.filter(
    a =>
      (!isMeleeTf(a) && (a.cap.offensive.isOnHitHypercarry || (a.cap.offensive.isAutoAttackReliant && (a.cap.attackProfile?.teamfightRange ?? a.cap.attackRange) >= 525))) ||
      (a.cap.isMelee && a.cap.offensive.isAutoAttackReliant && (a.cap.offensive.hasTrueDamage || a.cap.offensive.hasPercentMaxHp || a.cap.offensive.isOnHitHypercarry))
  );
  const hasPhysicalAdcCarry = allySquad.some(
    a => a.role === 'ADC' && a.damageType === 'PHYSICAL' && !a.cap.utility.inflatedResistancesTank
  );
  if (
    allySquad.length >= 4 &&
    (utilityEngagePieces.length >= 4 || (utilityEngagePieces.length >= 3 && !hasPhysicalAdcCarry)) &&
    sustainedCarryDps.length === 0 &&
    !openRoles.includes('ADC')
  ) {
    const enemyTanksCount = enemySquad.filter(e => e.cap.utility.inflatedResistancesTank).length;
    missingExecutionTools.push('Saturación de engage/utilidad sin carry de DPS sostenido para convertir peleas');
    conflicts.push({
      id: `ENGAGE_WITHOUT_DAMAGE_FOLLOWUP_${utilityEngagePieces.slice(0, 2).map(u => u.championId).join('_')}`,
      description: `Exceso de iniciación/utilidad (${utilityEngagePieces.map(u => u.championId).join(', ')}) sin daño sostenido suficiente para derribar objetivos y tanques${enemyTanksCount >= 2 ? ' frente a doble frontline rival' : ''}.`,
      shift: enemyTanksCount >= 2 ? -4.0 : -3.0,
      champions: utilityEngagePieces.slice(0, 3).map(u => u.championId),
    });
  }

  // 3. Split-push vs 5v5 Wombo contradiction
  const splitPlan = plans.find(p => p.winCondition === 'SPLIT_PUSH_PRESSURE');
  const womboPlan = plans.find(p => p.winCondition === 'WOMBO_COMBO');
  const splitDuelists = allySquad.filter(a => (a.role === 'TOP' || a.role === 'MID') && isGeneralizedSplitPusher(a.championId));
  const womboSetups = allySquad.filter(a => a.cap.offensive.hasAOEInitiation && (a.cap.crowdControl.hasKnockup || a.cap.crowdControl.hasSuppression));
  if (splitDuelists.length >= 1 && womboSetups.length >= 2) {
    conflicts.push({
      id: `SPLIT_VS_WOMBO_CONTRADICTION_${splitDuelists[0].championId}_${womboSetups[0].championId}`,
      description: `Contradicción estratégica: ${splitDuelists[0].championId} exige dividir el mapa 1-4 mientras ${womboSetups.map(w => w.championId).join(' + ')} depende de agrupar 5v5.`,
      shift: -2.0,
      champions: [splitDuelists[0].championId, womboSetups[0].championId],
    });
  } else if (splitDuelists.length >= 1 && allySquad.length >= 4 && splitPlan && !splitPlan.realizable && womboPlan && womboPlan.score < 55) {
    missingExecutionTools.push('Split push sin 4-man stall con rango y desenganche');
  }

  // 4. Poke vs Hard-Dive friction & unexecutable Poke vs confirmed multi-dive
  const pokeThreats = allySquad.filter(a => {
    const tfRange = a.cap.attackProfile?.teamfightRange ?? a.cap.attackRange;
    const isMeleeTf = a.cap.attackProfile ? a.cap.attackProfile.isMeleeTeamfight : a.cap.isMelee;
    return !isMeleeTf && (tfRange >= 575 || ratingToLevel(a.prof?.poke) >= 4);
  });
  const meleeDivers = allySquad.filter(a => a.cap.isMelee && (a.cap.mobility.dashIntensity === 'HIGH' || a.cap.offensive.hasAOEInitiation) && !a.cap.utility.inflatedResistancesTank);
  const enemyHardDivers = enemySquad.filter(b => b.cap.mobility.dashIntensity === 'HIGH' || b.cap.mobility.hasBlinks || b.cap.mobility.hasLinearCharge);
  if (allySquad.length >= 4 && pokeThreats.length >= 2 && meleeDivers.length >= 2 && !hasRealDisengage) {
    conflicts.push({
      id: `POKE_VS_DIVE_TENSION_${pokeThreats[0].championId}_${meleeDivers[0].championId}`,
      description: `Tensión Poke vs Dive: ${pokeThreats.map(p => p.championId).join(', ')} necesita desgaste previo, pero ${meleeDivers.map(d => d.championId).join(', ')} fuerza entradas rápidas sin desenganche.`,
      shift: -2.0,
      champions: [pokeThreats[0].championId, meleeDivers[0].championId],
    });
  } else if (allySquad.length >= 4 && pokeThreats.length >= 2 && enemyHardDivers.length >= 2 && !hasRealDisengage) {
    conflicts.push({
      id: `POKE_SIEGE_EXPOSED_VS_ENGAGE_${pokeThreats[0].championId}_${enemyHardDivers[0].championId}`,
      description: `Plan de poke/asedio (${pokeThreats.map(p => p.championId).join(', ')}) expuesto sin desenganche frente a ${enemyHardDivers.map(e => e.championId).join(', ')}.`,
      shift: -2.0,
      champions: pokeThreats.slice(0, 2).map(p => p.championId),
    });
  }

  // 4b. Hypercarry unprotected against multi-dive when <=1 slot remains
  const protectCarries = allySquad.filter(a => {
    const isCarryRole = a.role === 'ADC' || a.role === 'MID' || (a.role === 'TOP' && a.prof?.scaling === 'VERY_HIGH');
    const tfRange = a.cap.attackProfile?.teamfightRange ?? a.cap.attackRange;
    const isMeleeTf = a.cap.attackProfile ? a.cap.attackProfile.isMeleeTeamfight : a.cap.isMelee;
    return isCarryRole && !isMeleeTf && (a.cap.offensive.isOnHitHypercarry || (a.cap.offensive.isAutoAttackReliant && tfRange >= 525));
  });
  if (protectCarries.length >= 1 && enemyHardDivers.length >= 2) {
    const cov = assessCarryProtection(protectCarries[0], allySquad, enemySquad).coverage;
    if (cov !== null && cov < 0.5) {
      if (allySquad.length >= 4) {
        conflicts.push({
          id: `HYPERCARRY_EXPOSED_MULTI_DIVE_${protectCarries[0].championId}`,
          description: `${protectCarries[0].championId} queda sin cobertura real (${Math.round(cov * 100)}%) frente al dive múltiple rival (${enemyHardDivers.map(e => e.championId).join(', ')}) con casi todo el quinteto cerrado.`,
          shift: -2.0,
          champions: [protectCarries[0].championId],
        });
      } else {
        missingExecutionTools.push(`Falta pelado/protección para ${protectCarries[0].championId} ante ${enemyHardDivers.map(e => e.championId).join(', ')} (pendiente en ${openRoles.length} slot(s) abierto(s))`);
      }
    }
  }

  // 4c. Zone/Objective setup without sustained epic DPS
  const zoneControllers = allySquad.filter(a => a.cap.utility.createsTerrain || (!a.cap.isMelee && a.cap.offensive.hasAOEInitiation) || a.cap.crowdControl.createsAntiDashZone || a.cap.crowdControl.hasGrounding);
  const sustainedEpicDps = allySquad.filter(a => a.cap.offensive.isAutoAttackReliant || a.cap.offensive.isOnHitHypercarry || a.cap.offensive.hasPercentMaxHp);
  if (allySquad.length >= 4 && zoneControllers.length >= 2 && sustainedEpicDps.length === 0) {
    missingExecutionTools.push('Control de foso sin DPS sostenido para asegurar Barón/Dragón');
    conflicts.push({
      id: `OBJECTIVE_ZONE_NO_EPIC_DPS_${zoneControllers[0].championId}`,
      description: `Control de zona alrededor de objetivos (${zoneControllers.map(z => z.championId).join(', ')}), pero sin DPS sostenido para derretir Dragón o Barón rápidamente.`,
      shift: -1.5,
      champions: zoneControllers.slice(0, 2).map(z => z.championId),
    });
  }

  // 5. No coherent win condition left with >=4 picks (explicitly distinguished from <4 partial info)
  const realizablePlans = plans.filter(p => p.realizable);
  if (allySquad.length >= 4 && realizablePlans.length === 0 && (plans[0]?.score ?? 0) < 55) {
    missingExecutionTools.push('Ninguna condición de victoria alcanza sus prerrequisitos completos');
    conflicts.push({
      id: `NO_REALIZABLE_WIN_CONDITION_${allySquad.map(a => a.championId).slice(0, 3).join('_')}`,
      description: 'La composición carece de una condición de victoria plenamente realizable en 4+ selecciones.',
      shift: -2.0,
      champions: allySquad.slice(0, 3).map(a => a.championId),
    });
  } else if (allySquad.length < 4 && realizablePlans.length === 0) {
    missingExecutionTools.push(`Plan en definición por draft parcial (${allySquad.length}/5): faltan ${openRoles.join(', ')}`);
  }

  // 6. Compatible multi-vector synergies (strictly bounded and deduplicated)
  const hasWC = (w: WinConditionType) => plans.some(p => p.winCondition === w && (p.realizable || p.score >= 62));
  if (allySquad.length >= 3 && conflicts.length === 0) {
    if (hasWC('POKE_SIEGE') && (hasWC('ZONE_CONTROL') || hasWC('DISENGAGE_COUNTER_ENGAGE'))) {
      synergies.push({
        id: `COMPATIBLE_POKE_ZONE_DISENGAGE_${allySquad.map(a => a.championId).slice(0, 2).join('_')}`,
        description: 'Sinergia estructural: el poke/asedio se protege con control de zona o desenganche, forzando al rival a entrar en desventaja.',
        shift: 2.0,
        champions: allySquad.slice(0, 3).map(a => a.championId),
      });
    } else if (hasWC('FRONT_TO_BACK_TEAMFIGHT') && (hasWC('PROTECT_THE_HYPERCARRY') || hasWC('OBJECTIVE_CONTROL'))) {
      synergies.push({
        id: `COMPATIBLE_FRONT_TO_BACK_SYSTEM_${allySquad.map(a => a.championId).slice(0, 2).join('_')}`,
        description: 'Sinergia estructural: primera línea sólida, control de objetivos y daño sostenido protegido convergen en el mismo plan 5v5.',
        shift: 2.0,
        champions: allySquad.slice(0, 3).map(a => a.championId),
      });
    } else if (hasWC('SKIRMISH_PRESSURE') && (hasWC('EARLY_TEMPO_SNOWBALL') || hasWC('PICK_ISOLATION'))) {
      synergies.push({
        id: `COMPATIBLE_SKIRMISH_PICK_TEMPO_${allySquad.map(a => a.championId).slice(0, 2).join('_')}`,
        description: 'Sinergia estructural: las líneas con prioridad y herramientas de captura alimentan escaramuzas tempranas y control del río.',
        shift: 1.5,
        champions: allySquad.slice(0, 3).map(a => a.championId),
      });
    }
  }

  return { plans, synergies, conflicts, missingExecutionTools };
}

export interface TemporalCurveWindow {
  early: number;
  mid: number;
  late: number;
  window: 'EARLY' | 'MID' | 'LATE' | 'BALANCED' | 'UNRESOLVED';
}

export interface TemporalComparisonAnalysis {
  allyCurve: TemporalCurveWindow;
  enemyCurve: TemporalCurveWindow;
  closingCapability: 'HIGH' | 'MODERATE' | 'LOW';
  stallingResilience: 'HIGH' | 'MODERATE' | 'LOW';
  throwRisk: 'HIGH' | 'MODERATE' | 'LOW';
  spikeDependencies: string[];
  comparativeSummary: string;
  events: SystemicLedgerDelta[];
}

function computeCurveWindow(squad: EvaluatedParticipant[]): TemporalCurveWindow {
  if (squad.length === 0) return { early: 50, mid: 50, late: 50, window: 'UNRESOLVED' };
  const avg = (xs: number[]) => Math.round((xs.reduce((a, b) => a + b, 0) / xs.length) * 25);
  const early = avg(squad.map(a => ratingToLevel(a.prof?.earlyPower)));
  const mid = avg(squad.map(a => ratingToLevel(a.prof?.midPower)));
  const late = avg(squad.map(a => Math.max(ratingToLevel(a.prof?.latePower), ratingToLevel(a.prof?.scaling))));
  let window: TemporalCurveWindow['window'] = 'BALANCED';
  if (squad.length <= 1) window = 'UNRESOLVED';
  else if (early >= late + 12 && early >= mid + 4) window = 'EARLY';
  else if (late >= early + 12 && late >= mid) window = 'LATE';
  else if (mid >= early + 8 && mid >= late + 6) window = 'MID';
  return { early, mid, late, window };
}

/**
 * Compara curvas de poder (early / mid / late), capacidad de cierre vs contención,
 * asincronía temporal, riesgo de perder ventaja (throw risk) y dependencia de picos.
 */
export function evaluateTemporalComparison(
  allyInput: EvaluatedParticipant[] | TeamCompositionParticipant[],
  enemyInput: EvaluatedParticipant[] | TeamCompositionParticipant[]
): TemporalComparisonAnalysis {
  const allySquad: EvaluatedParticipant[] =
    allyInput.length > 0 && 'cap' in allyInput[0]
      ? (allyInput as EvaluatedParticipant[])
      : evaluateParticipants(allyInput as TeamCompositionParticipant[]);
  const enemySquad: EvaluatedParticipant[] =
    enemyInput.length > 0 && 'cap' in enemyInput[0]
      ? (enemyInput as EvaluatedParticipant[])
      : evaluateParticipants(enemyInput as TeamCompositionParticipant[]);

  const allyCurve = computeCurveWindow(allySquad);
  const enemyCurve = computeCurveWindow(enemySquad);

  const waveclearHighCount = allySquad.filter(a => ratingToLevel(a.prof?.waveclear) >= 3).length;
  const disengageOrZone = allySquad.some(
    a => a.cap.crowdControl.hasDisengagePeel || a.cap.crowdControl.createsAntiDashZone || a.cap.utility.createsTerrain
  );
  const siegeOrTowerDps = allySquad.some(
    a => (!a.cap.isMelee && a.cap.attackRange >= 550 && (a.cap.offensive.isAutoAttackReliant || ratingToLevel(a.prof?.poke) >= 3)) || a.prof?.sideLanePressure === 'VERY_HIGH'
  );
  const hardDiveEngage = allySquad.filter(
    a => a.cap.offensive.hasAOEInitiation && (a.cap.mobility.hasDashes || a.cap.mobility.hasLinearCharge || a.cap.mobility.hasBlinks)
  ).length;
  const pickCollapseEngage = allySquad.some(
    a => a.cap.crowdControl.hasHook || (a.cap.isMelee && a.cap.offensive.hasAOEInitiation)
  );

  const closingCapability: 'HIGH' | 'MODERATE' | 'LOW' =
    (siegeOrTowerDps && (hardDiveEngage >= 1 || pickCollapseEngage)) || hardDiveEngage >= 2
      ? 'HIGH'
      : siegeOrTowerDps || hardDiveEngage >= 1
      ? 'MODERATE'
      : 'LOW';

  const stallingResilience: 'HIGH' | 'MODERATE' | 'LOW' =
    waveclearHighCount >= 2 && (disengageOrZone || allySquad.some(a => a.cap.utility.inflatedResistancesTank))
      ? 'HIGH'
      : waveclearHighCount >= 1 || disengageOrZone
      ? 'MODERATE'
      : 'LOW';

  const enemyWaveclearHigh = enemySquad.filter(b => ratingToLevel(b.prof?.waveclear) >= 3).length;
  const enemyStallStrong =
    enemyWaveclearHigh >= 2 &&
    enemySquad.some(b => b.cap.crowdControl.hasDisengagePeel || b.cap.utility.inflatedResistancesTank || b.cap.utility.createsTerrain);

  const highCdCount = allySquad.filter(a => a.prof?.cooldownDependence === 'HIGH' || a.prof?.cooldownDependence === 'VERY_HIGH').length;
  const highManaCount = allySquad.filter(a => a.prof?.resourceDependence === 'HIGH' || a.prof?.resourceDependence === 'VERY_HIGH').length;

  const throwRisk: 'HIGH' | 'MODERATE' | 'LOW' =
    allySquad.length >= 3 &&
    allyCurve.early >= 62 &&
    closingCapability === 'LOW' &&
    (enemyCurve.late >= allyCurve.late + 10 || enemyStallStrong)
      ? 'HIGH'
      : allyCurve.window === 'EARLY' && highCdCount >= 2 && enemyCurve.late >= allyCurve.late + 10
      ? 'MODERATE'
      : 'LOW';

  const spikeDependencies: string[] = [];
  if (highCdCount >= 2) spikeDependencies.push(`Alta dependencia de definitivas (${highCdCount} piezas)`);
  if (highManaCount >= 2) spikeDependencies.push(`Demanda elevada de maná en peleas prolongadas (${highManaCount} piezas)`);
  if (allySquad.some(a => ratingToLevel(a.prof?.scaling) >= 4)) spikeDependencies.push('Picos críticos tras 2–3 objetos');

  const events: SystemicLedgerDelta[] = [];
  if (allySquad.length >= 3) {
    // Early-skewed without closing tools vs high-waveclear scaling enemy -> risk of stalling & falling off
    if (allyCurve.early >= allyCurve.late + 10 && closingCapability === 'LOW' && (enemyStallStrong || enemyCurve.late >= allyCurve.late + 10)) {
      events.push({
        id: `TEMPORAL_NO_CLOSING_VS_STALL_${allySquad.map(a => a.championId).slice(0, 2).join('_')}`,
        description: 'Presión temprana sin herramientas claras de asedio ni cierre frente a defensa de oleadas y mejor escalado rival (alto riesgo de perder la ventaja).',
        shift: -2.5,
        champions: allySquad.slice(0, 3).map(a => a.championId),
      });
    } else if (
      allyCurve.late >= allyCurve.early + 10 &&
      stallingResilience === 'LOW' &&
      enemySquad.length >= 2 &&
      enemyCurve.early >= allyCurve.early + 12
    ) {
      events.push({
        id: `TEMPORAL_FRAGILE_SCALING_NO_STALL_${allySquad.map(a => a.championId).slice(0, 2).join('_')}`,
        description: 'Escalado tardío con baja limpieza de oleadas y poco aguante frente a una curva temprana agresiva del rival.',
        shift: -2.0,
        champions: allySquad.slice(0, 3).map(a => a.championId),
      });
    } else if (
      allySquad.filter(a => ratingToLevel(a.prof?.earlyPower) >= 3 && ratingToLevel(a.prof?.latePower) <= 1).length >= 2 &&
      allySquad.filter(a => ratingToLevel(a.prof?.earlyPower) <= 1 && ratingToLevel(a.prof?.latePower) >= 4).length >= 2
    ) {
      events.push({
        id: `TEMPORAL_ASYNCHRONY_${allySquad.map(a => a.championId).slice(0, 2).join('_')}`,
        description: 'Asincronía temporal interna: combina piezas que deben acelerar temprano con escaladores que necesitan ceder prioridad inicial.',
        shift: -2.0,
        champions: allySquad.slice(0, 3).map(a => a.championId),
      });
    } else if (
      allyCurve.early >= enemyCurve.early + 10 &&
      closingCapability === 'HIGH' &&
      !enemyStallStrong &&
      enemySquad.length >= 2
    ) {
      events.push({
        id: `TEMPORAL_EARLY_CLOSING_EDGE_${allySquad.map(a => a.championId).slice(0, 2).join('_')}`,
        description: 'Superioridad de tempo temprano respaldada por herramientas reales de asedio/iniciación para cerrar objetivos antes del escalado rival.',
        shift: 2.0,
        champions: allySquad.slice(0, 3).map(a => a.championId),
      });
    } else if (
      allyCurve.late >= enemyCurve.late + 10 &&
      stallingResilience === 'HIGH' &&
      enemySquad.length >= 2
    ) {
      events.push({
        id: `TEMPORAL_STALL_SECURES_SCALING_${allySquad.map(a => a.championId).slice(0, 2).join('_')}`,
        description: 'Techo de escalado superior protegido por limpieza segura de oleadas y contención defensiva para estabilizar desde atrás.',
        shift: 2.0,
        champions: allySquad.slice(0, 3).map(a => a.championId),
      });
    }
  }

  let comparativeSummary = `Ventana propia ${allyCurve.window} (${allyCurve.early}/${allyCurve.mid}/${allyCurve.late}) vs rival ${enemyCurve.window} (${enemyCurve.early}/${enemyCurve.mid}/${enemyCurve.late}).`;
  if (events[0]) comparativeSummary = events[0].description;

  return {
    allyCurve,
    enemyCurve,
    closingCapability,
    stallingResilience,
    throwRisk,
    spikeDependencies,
    comparativeSummary,
    events,
  };
}

/**
 * Deriva prioridad real de línea (0..4) usando matchup confirmado cuando existe,
 * limpieza de oleadas, alcance/presión temprana y sostenibilidad de recursos (NO solo earlyPower).
 */
export function deriveEffectiveLanePriority(
  p: EvaluatedParticipant,
  enemyOpp?: EvaluatedParticipant,
  allySupport?: EvaluatedParticipant,
  enemySupport?: EvaluatedParticipant
): number {
  const basePrio = ratingToLevel(p.prof?.lanePriority);
  const wave = ratingToLevel(p.prof?.waveclear);
  const manaPenalty = p.prof?.resourceDependence === 'VERY_HIGH' ? 0.5 : p.prof?.resourceDependence === 'HIGH' ? 0.25 : 0;
  const cdPenalty = p.prof?.cooldownDependence === 'VERY_HIGH' ? 0.35 : 0;
  let derived = 0.55 * basePrio + 0.35 * wave + 0.1 * ratingToLevel(p.prof?.earlyPower) - manaPenalty - cdPenalty;

  if (enemyOpp && p.roleConfirmed && enemyOpp.roleConfirmed && p.role !== 'JUNGLE' && p.role !== 'UNKNOWN' && enemyOpp.role !== 'UNKNOWN') {
    const laneRes = calculateLaneValue({
      ally: { championId: p.championId, role: p.role },
      opponent: { championId: enemyOpp.championId, role: enemyOpp.role },
      allySupport: p.role === 'ADC' && allySupport?.roleConfirmed ? { championId: allySupport.championId, role: 'SUPPORT' } : undefined,
      opponentSupport: p.role === 'ADC' && enemySupport?.roleConfirmed ? { championId: enemySupport.championId, role: 'SUPPORT' } : undefined,
    }).laneValue;
    derived += (laneRes - 50) / 15; // e.g. +12 lane -> +0.8 priority; -12 lane -> -0.8 priority
  }
  return Math.max(0, Math.min(4, derived));
}

export interface JungleLaneDependencyAnalysis {
  junglerArchetype: 'INVADE_SKIRMISHER' | 'NO_CC_CARRY_GANKER' | 'FARM_SCALER' | 'CC_SETUP_ENABLER' | 'UNRESOLVED';
  lanePriorities: Partial<Record<Role, number>>;
  strongPrioLanes: Role[];
  setupCCCount: number;
  synergyNotes: string[];
  frictionNotes: string[];
  summary: string;
  events: SystemicLedgerDelta[];
}

/**
 * Analiza dependencias causales jungla–líneas:
 * - prioridad real de líneas adyacentes para invasión/cangrejo/objetivos;
 * - setup de CC para junglas dependientes de enganche aliado (Nidalee, Graves, Karthus, Kindred);
 * - protección frente a invasiones enemigas si el jungla escala lento;
 * - cobertura/hover hacia líneas vulnerables.
 */
export function analyzeJungleLaneDependencies(
  allyInput: EvaluatedParticipant[] | TeamCompositionParticipant[],
  enemyInput: EvaluatedParticipant[] | TeamCompositionParticipant[]
): JungleLaneDependencyAnalysis {
  const allySquad: EvaluatedParticipant[] =
    allyInput.length > 0 && 'cap' in allyInput[0]
      ? (allyInput as EvaluatedParticipant[])
      : evaluateParticipants(allyInput as TeamCompositionParticipant[]);
  const enemySquad: EvaluatedParticipant[] =
    enemyInput.length > 0 && 'cap' in enemyInput[0]
      ? (enemyInput as EvaluatedParticipant[])
      : evaluateParticipants(enemyInput as TeamCompositionParticipant[]);

  const allySup = allySquad.find(a => a.role === 'SUPPORT');
  const enemySup = enemySquad.find(e => e.role === 'SUPPORT');

  const lanePriorities: Partial<Record<Role, number>> = {};
  const strongPrioLanes: Role[] = [];
  for (const a of allySquad) {
    if (a.role === 'JUNGLE' || a.role === 'UNKNOWN') continue;
    const opp = enemySquad.find(e => e.role === a.role && e.roleConfirmed);
    const prio = deriveEffectiveLanePriority(a, opp, a.role === 'ADC' ? allySup : undefined, a.role === 'ADC' ? enemySup : undefined);
    lanePriorities[a.role] = Math.round(prio * 100) / 100;
    if (prio >= 2.65) strongPrioLanes.push(a.role);
  }

  const laners = allySquad.filter(a => a.role !== 'JUNGLE' && a.role !== 'UNKNOWN');
  const setupCCLanes = laners.filter(
    a =>
      a.cap.crowdControl.hasPointAndClickCC ||
      a.cap.crowdControl.hasKnockup ||
      a.cap.crowdControl.hasHook ||
      a.cap.crowdControl.hasSuppression ||
      a.cap.crowdControl.hasPerimeterStun ||
      a.cap.crowdControl.hasWallStun
  );
  const fragileZeroPrioLanes = laners.filter(a => (lanePriorities[a.role] ?? 2) <= 1.5 && !a.cap.utility.inflatedResistancesTank);

  const jg = allySquad.find(a => a.role === 'JUNGLE');
  const enemyJg = enemySquad.find(e => e.role === 'JUNGLE');

  const hasReliableSetup = (p: EvaluatedParticipant) =>
    Boolean(
      p.cap.crowdControl.hasPointAndClickCC ||
      p.cap.crowdControl.hasKnockup ||
      p.cap.crowdControl.hasHook ||
      p.cap.crowdControl.hasSuppression ||
      p.cap.crowdControl.hasPerimeterStun ||
      p.cap.offensive.hasAOEInitiation
    );

  let junglerArchetype: JungleLaneDependencyAnalysis['junglerArchetype'] = 'UNRESOLVED';
  const isPassiveEnchanterJg = Boolean(
    jg &&
    jg.cap.utility.hasEnchanterSteroid &&
    ratingToLevel(jg.prof?.earlyPower) <= 1 &&
    !jg.cap.offensive.isAutoAttackReliant
  );
  if (jg && !isPassiveEnchanterJg) {
    const earlyLv = ratingToLevel(jg.prof?.earlyPower);
    const scalingLv = ratingToLevel(jg.prof?.scaling);
    const jgSetup = hasReliableSetup(jg);
    if (!jgSetup && (jg.cap.damageProfile.primaryStyle === 'MAGIC' || !jg.cap.isMelee || jg.prof?.scaling === 'HIGH' || jg.prof?.scaling === 'VERY_HIGH')) {
      junglerArchetype = earlyLv >= 3 ? 'NO_CC_CARRY_GANKER' : (earlyLv <= 1 || (scalingLv >= 4 && earlyLv <= 2)) ? 'FARM_SCALER' : 'NO_CC_CARRY_GANKER';
    } else if (earlyLv >= 3 && (ratingToLevel(jg.prof?.roamPressure) >= 3 || jg.cap.mobility.dashIntensity === 'HIGH')) {
      junglerArchetype = 'INVADE_SKIRMISHER';
    } else if (earlyLv <= 1 || (scalingLv >= 4 && earlyLv <= 2)) {
      junglerArchetype = 'FARM_SCALER';
    } else if (jgSetup) {
      junglerArchetype = 'CC_SETUP_ENABLER';
    }
  }

  const enemyIsAggressiveInvader = Boolean(
    enemyJg &&
    ratingToLevel(enemyJg.prof?.earlyPower) >= 3 &&
    (ratingToLevel(enemyJg.prof?.roamPressure) >= 3 || enemyJg.cap.mobility.dashIntensity === 'HIGH' || enemyJg.cap.isMelee)
  );

  const enemyStrongPrioCount = enemySquad.filter(e => {
    if (e.role === 'JUNGLE') return false;
    const myOpp = allySquad.find(a => a.role === e.role && a.roleConfirmed);
    return deriveEffectiveLanePriority(e, myOpp) >= 2.65;
  }).length;

  const synergyNotes: string[] = [];
  const frictionNotes: string[] = [];
  const events: SystemicLedgerDelta[] = [];

  const midPrio = lanePriorities['MID'] ?? 0;
  const topPrio = lanePriorities['TOP'] ?? 0;
  const adjacentEscortCount = (midPrio >= 2.65 ? 1 : 0) + (topPrio >= 2.65 ? 1 : 0) + ((lanePriorities['ADC'] ?? 0) >= 2.65 || (lanePriorities['SUPPORT'] ?? 0) >= 2.65 ? 1 : 0);

  if (jg && laners.length >= 1) {
    if (isPassiveEnchanterJg) {
      if (strongPrioLanes.length >= 2 && enemySquad.some(e => ratingToLevel(e.prof?.latePower) >= 4)) {
        const msg = `${jg.championId} cede presión de invasión temprana y permite que las líneas escaladoras rivales superen el early sin castigo pese a la prioridad de ${strongPrioLanes.join(' y ')}.`;
        frictionNotes.push(msg);
        events.push({
          id: `JG_PASSIVE_SURRENDERS_PRIO_WINDOW_${jg.championId}`,
          description: msg,
          shift: -2.5,
          champions: [jg.championId, laners[0].championId],
        });
      }
    } else if (junglerArchetype === 'NO_CC_CARRY_GANKER') {
      if ((setupCCLanes.length >= 2 && strongPrioLanes.length >= 1) || (setupCCLanes.length >= 1 && strongPrioLanes.length >= 2 && midPrio >= 2.4)) {
        const msg = `${jg.championId} (jungla sin CC duro propio) encuentra preparación confiable en ${setupCCLanes.map(l => l.championId).join(' y ')} con prioridad para forzar jugadas.`;
        synergyNotes.push(msg);
        events.push({
          id: `JG_NO_CC_WITH_SETUP_${jg.championId}_${setupCCLanes[0].championId}`,
          description: msg,
          shift: 2.0,
          champions: [jg.championId, setupCCLanes[0].championId],
        });
      } else if (laners.length >= 2 && setupCCLanes.length === 0) {
        const msg = `${jg.championId} carece de CC duro propio para ganks y ninguna línea confirmada (${laners.map(l => l.championId).join(', ')}) aporta iniciación/CC confiable para habilitarlo.`;
        frictionNotes.push(msg);
        events.push({
          id: `JG_NO_CC_NO_LANE_SETUP_${jg.championId}_${laners[0].championId}`,
          description: msg,
          shift: laners.length >= 3 ? -3.0 : -2.0,
          champions: [jg.championId, ...laners.slice(0, 2).map(l => l.championId)],
        });
      }
    } else if (junglerArchetype === 'INVADE_SKIRMISHER') {
      if (strongPrioLanes.length >= 2 && midPrio >= 2.4) {
        const msg = `${jg.championId} capitaliza prioridad real en MID y ${strongPrioLanes.filter(r => r !== 'MID').join(' / ') || 'carril adyacente'} para invadir jungla y dominar cangrejos/objetivos.`;
        synergyNotes.push(msg);
        events.push({
          id: `JG_INVADE_SUPPORTED_BY_PRIO_${jg.championId}_${strongPrioLanes.join('_')}`,
          description: msg,
          shift: 2.5,
          champions: [jg.championId, ...laners.slice(0, 2).map(l => l.championId)],
        });
      } else if (laners.length >= 2 && adjacentEscortCount === 0 && (fragileZeroPrioLanes.length >= 2 || enemyStrongPrioCount >= 2)) {
        const msg = `${jg.championId} necesita pelear río/invasiones temprano, pero MID y líneas adyacentes (${laners.map(l => l.championId).join(', ')}) ceden empuje y rotación al rival.`;
        frictionNotes.push(msg);
        events.push({
          id: `JG_INVADE_NO_LANE_PRIO_${jg.championId}_${laners[0].championId}`,
          description: msg,
          shift: -2.5,
          champions: [jg.championId, ...laners.slice(0, 2).map(l => l.championId)],
        });
      }
    } else if (junglerArchetype === 'FARM_SCALER') {
      const topSideExposed = fragileZeroPrioLanes.length >= 2 && midPrio <= 1.6 && topPrio <= 1.6;
      if (enemyIsAggressiveInvader && (strongPrioLanes.length === 0 || topSideExposed) && laners.length >= 2) {
        const isGreedyTrio = fragileZeroPrioLanes.length >= 2;
        const msg = isGreedyTrio
          ? `${jg.championId} y múltiples líneas pasivas (${fragileZeroPrioLanes.map(l => l.championId).join(', ')}) ceden el mapa temprano frente a ${enemyJg?.championId || 'la jungla rival'}.`
          : `${jg.championId} es vulnerable a invasiones tempranas de ${enemyJg?.championId || 'la jungla rival'} sin prioridad en líneas para asistirlo.`;
        frictionNotes.push(msg);
        events.push({
          id: `JG_SCALER_EXPOSED_NO_PRIO_${jg.championId}`,
          description: msg,
          shift: isGreedyTrio ? -3.0 : -2.5,
          champions: [jg.championId, laners[0].championId],
        });
      } else if (!enemyJg && enemySquad.length < 5 && strongPrioLanes.length === 0 && fragileZeroPrioLanes.length >= 2 && laners.length >= 2) {
        const msg = `Riesgo condicional: ${jg.championId} junto a líneas sin empuje (${fragileZeroPrioLanes.map(l => l.championId).join(', ')}) quedaría expuesto si el jungla rival aún abierto elige invadir temprano.`;
        frictionNotes.push(msg);
        events.push({
          id: `JG_GREEDY_TRIO_EXPOSED_EARLY_${jg.championId}`,
          description: msg,
          shift: -1.5,
          champions: [jg.championId, fragileZeroPrioLanes[0].championId],
        });
      } else if (strongPrioLanes.length >= 2) {
        const msg = `La prioridad de ${strongPrioLanes.join(' y ')} protege el ritmo de limpieza y escalado de ${jg.championId}.`;
        synergyNotes.push(msg);
        events.push({
          id: `JG_SCALER_PROTECTED_BY_PRIO_${jg.championId}`,
          description: msg,
          shift: 1.5,
          champions: [jg.championId, laners[0].championId],
        });
      }
    } else if (junglerArchetype === 'CC_SETUP_ENABLER') {
      if (fragileZeroPrioLanes.length >= 1 && laners.length >= 2) {
        const msg = `${jg.championId} aporta control confiable y cobertura de contragank para estabilizar la línea vulnerable de ${fragileZeroPrioLanes[0].championId}.`;
        synergyNotes.push(msg);
        events.push({
          id: `JG_ENABLER_STABILIZES_LANE_${jg.championId}_${fragileZeroPrioLanes[0].championId}`,
          description: msg,
          shift: 1.5,
          champions: [jg.championId, fragileZeroPrioLanes[0].championId],
        });
      }
    }
    // TOP-JG-MID 2v2/3v3 skirmish + CC handoff + mixed threat profile
    const topOrMid = allySquad.filter(a => a.role === 'TOP' || a.role === 'MID');
    const jgHasCC = hasReliableSetup(jg);
    const soloChainCC = topOrMid.filter(l => hasReliableSetup(l));
    const jgSkirmishStrong = ratingToLevel(jg.prof?.earlyPower) >= 3 || ratingToLevel(jg.prof?.midPower) >= 3;
    const soloSkirmishStrong = topOrMid.filter(l => ratingToLevel(l.prof?.earlyPower) >= 3 || ratingToLevel(l.prof?.midPower) >= 3);
    const mixedTopJgMidDamage =
      topOrMid.some(l => l.damageType !== jg.damageType && (l.damageType === 'PHYSICAL' || l.damageType === 'MAGIC'));

    if (soloChainCC.length >= 1 && (jgHasCC || jgSkirmishStrong) && soloSkirmishStrong.length >= 1 && mixedTopJgMidDamage) {
      const anchorSolo = soloChainCC[0];
      const msg = `Núcleo superior ${anchorSolo.championId} (${anchorSolo.role}) + ${jg.championId} (JG) encadena CC, daño mixto y fuerza de escaramuza 2v2/3v3 en río y larvas.`;
      synergyNotes.push(msg);
      events.push({
        id: `TOP_JG_MID_SKIRMISH_CC_CHAIN_${jg.championId}_${anchorSolo.championId}`,
        description: msg,
        shift: soloChainCC.length >= 2 && topOrMid.length >= 2 ? 2.2 : 1.5,
        champions: [jg.championId, ...topOrMid.slice(0, 2).map(l => l.championId)],
      });
    }
  }

  // Neutral Objective Control (Dragon / Baron): sustained epic DPS paired with pit/zone/frontline control
  const objSustainedDps = allySquad.filter(
    a => !a.cap.isMelee && (a.cap.offensive.isAutoAttackReliant || a.cap.offensive.isOnHitHypercarry)
      || a.cap.offensive.hasPercentMaxHp
      || (a.role === 'JUNGLE' && (a.cap.offensive.isAutoAttackReliant || a.cap.offensive.hasPercentMaxHp))
  );
  const objPitControl = allySquad.filter(
    a => a.cap.utility.createsTerrain || a.cap.crowdControl.createsAntiDashZone || a.cap.crowdControl.hasGrounding || a.cap.utility.inflatedResistancesTank
  );
  if (allySquad.length >= 3 && objSustainedDps.length >= 1 && objPitControl.length >= 1) {
    const dpsChamp = objSustainedDps[0];
    const ctrlChamp = objPitControl.find(c => c.championId !== dpsChamp.championId);
    if (ctrlChamp) {
      const msg = `Control de objetivos épicos (Dragón/Barón): ${ctrlChamp.championId} asegura el foso mientras ${dpsChamp.championId} aporta DPS sostenido para derretir objetivos.`;
      synergyNotes.push(msg);
      events.push({
        id: `OBJECTIVE_PIT_CONTROL_DPS_${ctrlChamp.championId}_${dpsChamp.championId}`,
        description: msg,
        shift: objSustainedDps.length >= 2 ? 1.8 : 1.2,
        champions: [ctrlChamp.championId, dpsChamp.championId],
      });
    }
  }

  const summary =
    frictionNotes[0] ||
    synergyNotes[0] ||
    (jg
      ? `${jg.championId} con ${strongPrioLanes.length} línea(s) de prioridad y ${setupCCLanes.length} línea(s) con setup de CC.`
      : `Sin jungla asignado aún; ${strongPrioLanes.length} línea(s) con prioridad temprana.`);

  return {
    junglerArchetype,
    lanePriorities,
    strongPrioLanes,
    setupCCCount: setupCCLanes.length,
    synergyNotes,
    frictionNotes,
    summary,
    events,
  };
}

