/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { OFFICIAL_173_CHAMPIONS } from './officialChampionsData';
import { getChampionCapabilities, ChampionCapabilities } from './championCapabilities';
import { getChampionLaneProfile, ChampionLaneProfile, LaneRating } from './championLaneProfiles';
import { isGeneralizedSplitPusher, isPeelerChampion } from './relationshipEngine';

export type Role = 'TOP' | 'JUNGLE' | 'MID' | 'ADC' | 'SUPPORT';

export interface TeamCompositionParticipant {
  championId: string;
  role: Role;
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

export type WinConditionType =
  | 'FRONT_TO_BACK_TEAMFIGHT'
  | 'DIVE_ASSASSINATION'
  | 'WOMBO_COMBO'
  | 'POKE_SIEGE'
  | 'SPLIT_PUSH_PRESSURE'
  | 'PICK_ISOLATION'
  | 'PROTECT_THE_HYPERCARRY'
  | 'SCALING_OBJECTIVE_CONTROL'
  | 'EARLY_TEMPO_SNOWBALL';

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

export interface PlanViability {
  winCondition: WinConditionType;
  realizable: boolean;
  score: number;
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

  public calculateTotalShift(): number {
    return this.getAcceptedEvents().reduce((sum, e) => sum + e.netShift, 0);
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

export interface EvaluatedParticipant {
  championId: string;
  role: Role;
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
      role: p.role,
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
    const isUnstoppable = Boolean(a.cap.defensive.hasCCImmunity);

    const isDedicatedPeeler = (b: EvaluatedParticipant) => isPeelerChampion(b.championId);

    // 1. Forward Physical Dash Initiate (strictly requires physical dash capability)
    const isPhysicalDashInitiate = Boolean(
      hasPhysicalDash && (
        a.cap.offensive.hasAOEInitiation ||
        a.cap.crowdControl.hasKnockup ||
        a.cap.crowdControl.hasSuppression ||
        isTargetedCC ||
        (a.cap.isMelee && (a.cap.crowdControl.hasDisengagePeel || a.cap.crowdControl.hasWallStun))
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
        const bDisplacement = enemySquad.find(b => isDedicatedPeeler(b) && b.cap.crowdControl.hasDisengagePeel);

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
            netShift: 3.5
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
        const bDisplacement = enemySquad.find(b => isDedicatedPeeler(b) && b.cap.crowdControl.hasDisengagePeel);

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
          netShift: -2.0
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
          netShift: 3.5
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

  for (const tank of allySquad) {
    const isTank = Boolean(
      tank.cap.utility.inflatedResistancesTank ||
      (tank.cap.isMelee && tank.cap.defensive.hasPassiveShield)
    );

    if (!isTank) continue;

    // Sustained shredder: carries with % max HP, true damage, resistance steal, or on-hit hypercarry
    const oppShredder = enemySquad.find(b => (
      !usedShredders.has(b.championId) &&
      !b.cap.utility.inflatedResistancesTank &&
      (b.cap.offensive.hasTrueDamage ||
       b.cap.offensive.hasPercentMaxHp ||
       b.cap.offensive.hasResistanceSteal ||
       (b.cap.offensive.isOnHitHypercarry && b.cap.offensive.isAutoAttackReliant))
    ));

    if (oppShredder) {
      usedShredders.add(oppShredder.championId);
      ledger.record({
        mechanicalEventId: `SUSTAINED_SHRED_MELTS_FRONTLINE_${tank.championId}_VS_${oppShredder.championId}`,
        category: 'FRONTLINE_DURABILITY',
        sourceChampions: [oppShredder.championId],
        sourceMechanics: oppShredder.cap.offensive.hasTrueDamage ? ['hasTrueDamage'] : ['hasPercentMaxHp', 'sustainedDPS'],
        targetChampions: [tank.championId],
        targetMechanics: ['inflatedResistancesTank'],
        context: { formationContext: 'Extended front-to-back teamfight' },
        counterplay: { available: true, mechanics: ['Dive and eliminate shredder before extended fight develops'] },
        immediateConsequence: `Enemy tank-shredder (${oppShredder.championId}) melts ${tank.championId}'s defensive health and resistances rapidly`,
        strategicConsequence: `Allied frontline durability is negated by enemy sustained percentage / true damage shred`,
        netShift: -3.5
      });
    } else {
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
    const isPokeCaster = Boolean(!poker.cap.isMelee && (poker.cap.offensive.hasMajorProjectileUlt || poker.cap.attackRange >= 550) && poker.cap.damageProfile.dealsMagic);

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

  // Zone control chokepoints & perimeter lockdown
  for (const z of allySquad) {
    const createsZone = Boolean(z.cap.utility.createsTerrain || (!z.cap.isMelee && z.cap.offensive.hasAOEInitiation && z.cap.damageProfile.dealsMagic));
    const hasPerimeterStun = Boolean(z.cap.crowdControl.hasWallStun || z.cap.crowdControl.createsAntiDashZone || z.cap.crowdControl.hasGrounding);
    const isDrainMage = Boolean(
      !z.cap.isMelee &&
      z.cap.attackRange <= 550 &&
      z.cap.damageProfile.dealsMagic &&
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

      if (enemyHardEngage && !allied4ManHasStall) {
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

    const oppDisengager = enemySquad.find(b => b.cap.crowdControl.hasDisengagePeel && !b.cap.isMelee);
    const oppAntiDash = enemySquad.find(b => b.cap.crowdControl.createsAntiDashZone);

    if (oppDisengager) {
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
  for (const hyper of allySquad) {
    const teamfightRange = hyper.cap.attackProfile?.teamfightRange ?? hyper.cap.attackRange;
    const isMeleeTeamfight = hyper.cap.attackProfile ? hyper.cap.attackProfile.isMeleeTeamfight : hyper.cap.isMelee;
    const isTrueHypercarry = Boolean(
      hyper.cap.offensive.isOnHitHypercarry ||
      (!isMeleeTeamfight && hyper.cap.offensive.isAutoAttackReliant && teamfightRange >= 525) ||
      (!hyper.cap.utility.inflatedResistancesTank && hyper.prof && hyper.prof.latePower === 'VERY_HIGH' && (hyper.prof.scaling === 'HIGH' || hyper.prof.scaling === 'VERY_HIGH') && hyper.prof.earlyPower !== 'VERY_HIGH')
    );

    if (!isTrueHypercarry) continue;

    const oppDivers = enemySquad.filter(b => (b.cap.isMelee && (b.cap.mobility.dashIntensity === 'HIGH' || b.cap.mobility.hasBlinks)) && !b.cap.utility.inflatedResistancesTank);
    const hasHardPeel = (p: EvaluatedParticipant) => Boolean(
      p.cap.crowdControl.createsAntiDashZone ||
      p.cap.crowdControl.hasDisengagePeel ||
      p.cap.crowdControl.hasPointAndClickCC ||
      p.cap.crowdControl.hasSuppression ||
      p.cap.defensive.hasAllyRescue ||
      p.cap.defensive.hasProjectileWall
    );

    const protector = allySquad.find(p => p !== hyper && (
      (oppDivers.length <= 1 && hasHardPeel(p)) ||
      (oppDivers.length > 1 && (p.cap.crowdControl.createsAntiDashZone || !p.cap.isMelee) && hasHardPeel(p)) ||
      (oppDivers.length === 0 && p.cap.utility.hasEnchanterSteroid)
    ));
    if (!protector) continue;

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
      ledger.record({
        mechanicalEventId: `PROTECTED_HYPERCARRY_DPS_${hyper.championId}_PRESERVED_BY_${protector.championId}_AGAINST_${primaryEnemyCarry.championId}`,
        category: 'BACKLINE_ACCESS_PROTECTION',
        sourceChampions: [protector.championId, hyper.championId],
        sourceMechanics: ['protectiveBuffs', 'antiDiveCC'],
        targetChampions: [primaryEnemyCarry.championId],
        targetMechanics: ['sustainedDamageOutput'],
        context: { formationContext: '5v5 front-to-back standoff' },
        counterplay: { available: true, mechanics: ['Enemy team must coordinate multi-angle simultaneous dives to deplete protective shields'] },
        immediateConsequence: `Allied protective peel layers (${protector.championId}) preserve hypercarry ${hyper.championId}, enabling uninhibited sustained DPS output`,
        strategicConsequence: `Allied hypercarry is preserved by dedicated protective layers to output decisive sustained damage`,
        netShift: 3.5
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
      if (dp) return dp.dealsPhysical && !dp.dealsMagic && !dp.dealsTrue;
      return a.damageType === 'PHYSICAL';
    };

    const isMonoMagicChamp = (a: EvaluatedParticipant) => {
      const dp = a.cap.damageProfile;
      if (dp) return dp.dealsMagic && !dp.dealsPhysical && !dp.dealsTrue;
      return a.damageType === 'MAGIC';
    };

    const isMixedOrTrueChamp = (a: EvaluatedParticipant) => {
      const dp = a.cap.damageProfile;
      if (dp) return dp.dealsTrue || (dp.dealsPhysical && dp.dealsMagic);
      return a.damageType === 'MIXED' || a.damageType === 'TRUE';
    };

    const physicalCount = allySquad.filter(isMonoPhysicalChamp).length;
    const magicCount = allySquad.filter(isMonoMagicChamp).length;
    const mixedOrTrueCount = allySquad.filter(isMixedOrTrueChamp).length;

    if (physicalCount >= 4 && mixedOrTrueCount === 0) {
      const primaryAdc = allySquad.find(a => a.damageType === 'PHYSICAL' && !a.cap.isMelee) || allySquad[0];
      ledger.record({
        mechanicalEventId: `ARMOR_ITEMIZATION_EXPLOITS_MONO_PHYSICAL_VS_${primaryTank.championId}_AGAINST_${primaryAdc.championId}`,
        category: 'DAMAGE_PROFILE_RESISTANCE',
        sourceChampions: [primaryTank.championId],
        sourceMechanics: ['pureArmorStacking', 'thornmailTabiEfficiency'],
        targetChampions: [primaryAdc.championId],
        targetMechanics: ['monoPhysicalProfile'],
        context: { formationContext: 'Defensive itemization completion (2+ items)' },
        counterplay: { available: true, mechanics: ['Purchase Lord Dominik / Serylda armor penetration and Black Cleaver shred'] },
        immediateConsequence: `Enemy tank (${primaryTank.championId}) stacks pure Armor items with 100% itemization efficiency against allied mono-physical damage`,
        strategicConsequence: `Allied mono-physical damage profile allows enemy frontliners to stonewall sustained damage with pure Armor itemization`,
        netShift: -4.0
      });
    } else if (magicCount >= 4 && mixedOrTrueCount === 0) {
      const primaryAp = allySquad.find(a => a.damageType === 'MAGIC' && !a.cap.isMelee) || allySquad[0];
      ledger.record({
        mechanicalEventId: `MR_ITEMIZATION_EXPLOITS_MONO_MAGIC_VS_${primaryTank.championId}_AGAINST_${primaryAp.championId}`,
        category: 'DAMAGE_PROFILE_RESISTANCE',
        sourceChampions: [primaryTank.championId],
        sourceMechanics: ['pureMRStacking', 'kaenicRookernEfficiency'],
        targetChampions: [primaryAp.championId],
        targetMechanics: ['monoMagicProfile'],
        context: { formationContext: 'Defensive magic resist itemization' },
        counterplay: { available: true, mechanics: ['Purchase Void Staff / Cryptbloom and build magic penetration'] },
        immediateConsequence: `Enemy tank (${primaryTank.championId}) stacks pure Magic Resistance (Kaenic Rookern / Force of Nature) with extreme efficiency against allied mono-magic damage`,
        strategicConsequence: `Allied mono-magic damage profile allows enemy frontliners to absorb team burst with dedicated MR itemization`,
        netShift: -4.0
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
          immediateConsequence: `Allied balanced damage distribution (${adThreat.championId} physical, ${apThreat.championId} magic) forces enemy tank ${primaryTank.championId} to split defensive budgets across both Armor and MR`,
          strategicConsequence: `Balanced hybrid damage profile prevents enemy frontliners from achieving optimal single-resistance stonewalling`,
          netShift: 2.5
        });
      }
    }
  }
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

  // Direction B -> A
  const ledgerBA = new CompositionLedger();
  evaluateDirectionalCompositionAdvantage(enemySquad, allySquad, ledgerBA);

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
  const netCausalShift = (shiftAB - shiftBA) / 2.0;

  // Map to symmetric 0..100 scale
  const compositionValue = mapShiftToCompositionValue(netCausalShift);

  let verdict: CompositionVerdict = 'NEUTRAL';
  if (compositionValue >= 68) verdict = 'EXTREMELY_FAVORED';
  else if (compositionValue >= 60) verdict = 'FAVORED';
  else if (compositionValue >= 54) verdict = 'SLIGHTLY_FAVORED';
  else if (compositionValue <= 32) verdict = 'EXTREMELY_DISADVANTAGED';
  else if (compositionValue <= 40) verdict = 'DISADVANTAGED';
  else if (compositionValue <= 46) verdict = 'SLIGHTLY_DISADVANTAGED';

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
  const potentialWinConditions = allyPlans.map(p => p.winCondition);

  return {
    compositionValue,
    verdict,
    primaryWinCondition,
    enemyWinCondition,
    enemyCounterCondition: enemyPlans[0]?.reasons?.[0] ?? 'Counter playmaking and vision discipline',
    potentialWinConditions,
    realizableWinConditions: realizableWinConditions.length > 0 ? realizableWinConditions : [primaryWinCondition],
    strategicAdvantages: advantages,
    strategicDisadvantages: disadvantages,
    interactionBreakdown,
    keyInteractions,
    executionDependencies: ['Maintain vision control around Dragon and Baron choke points.'],
    redundancy: ['Multi-vector tactical execution across primary roles.'],
    adaptationOptions: ['Adapt fight pacing to enemy defensive cooldown availability.'],
    compositionExplanation: `Composition value evaluated at ${compositionValue}/100 with ${ledgerAB.getAcceptedEvents().length} allied mechanical interactions.`,
    trace: allTraces
  };
}

export function identifyTeamWinConditions(
  p: TeamSystemProfile,
  opp?: TeamSystemProfile
): PlanViability[] {
  const plans: PlanViability[] = [];
  const allySquad = evaluateParticipants(p.participants);
  const enemySquad = opp ? evaluateParticipants(opp.participants) : [];

  // 1. FRONT_TO_BACK_TEAMFIGHT
  const hasFrontline = allySquad.some(a => a.cap.utility.inflatedResistancesTank || a.cap.defensive.hasPassiveShield);
  const hasBacklineSustained = allySquad.some(a => !a.cap.isMelee && a.cap.attackRange >= 500 && (a.cap.offensive.isAutoAttackReliant || a.cap.damageProfile.dealsMagic));
  const enemyShredders = enemySquad.filter(b => b.cap.offensive.hasTrueDamage || b.cap.offensive.hasPercentMaxHp).length;
  let f2bScore = (hasFrontline ? 40 : 10) + (hasBacklineSustained ? 40 : 10) - (enemyShredders * 10);
  f2bScore = Math.max(10, Math.min(95, f2bScore));
  plans.push({
    winCondition: 'FRONT_TO_BACK_TEAMFIGHT',
    realizable: f2bScore >= 60,
    score: f2bScore,
    reasons: [
      hasFrontline ? 'Allied frontline anchor present' : 'Lack of dedicated durability anchor',
      hasBacklineSustained ? 'Sustained backline DPS online' : 'Insufficient backline DPS',
      enemyShredders > 0 ? `Enemy frontline shredders (${enemyShredders}) contest durability` : 'Enemy lacks direct tank shred'
    ]
  });

  // 2. WOMBO_COMBO
  const aoeSetups = allySquad.filter(a => a.cap.offensive.hasAOEInitiation && (a.cap.crowdControl.hasKnockup || a.cap.crowdControl.hasSuppression)).length;
  const aoeFollowups = allySquad.filter(a => a.cap.offensive.hasAOEInitiation && (a.cap.offensive.hasMajorProjectileUlt || a.cap.offensive.isChanneledUlt)).length;
  const enemyDisengage = enemySquad.filter(b => b.cap.crowdControl.hasDisengagePeel).length;
  const enemyAntiDash = enemySquad.filter(b => b.cap.crowdControl.createsAntiDashZone).length;
  let womboScore = (aoeSetups * 25) + (aoeFollowups * 25) - (enemyDisengage * 15) - (enemyAntiDash * 15);
  womboScore = Math.max(10, Math.min(95, womboScore));
  plans.push({
    winCondition: 'WOMBO_COMBO',
    realizable: womboScore >= 60 && aoeSetups > 0,
    score: womboScore,
    reasons: [
      aoeSetups > 0 ? `${aoeSetups} AoE CC initiation tool(s) available` : 'Missing AoE lockdown setup',
      aoeFollowups > 0 ? `${aoeFollowups} AoE follow-up damage tool(s)` : 'Lacks burst AoE follow-up',
      enemyDisengage > 0 ? `Enemy disengage peel tools (${enemyDisengage}) deny clustered setups` : 'Enemy lacks disengage peel'
    ]
  });

  // 3. POKE_SIEGE
  const pokeThreats = allySquad.filter(a => !a.cap.isMelee && a.cap.attackRange >= 575).length;
  const allyPeel = allySquad.filter(a => a.cap.crowdControl.hasDisengagePeel || a.cap.crowdControl.createsAntiDashZone).length;
  const enemyDivers = enemySquad.filter(b => b.cap.mobility.dashIntensity === 'HIGH' || b.cap.mobility.hasBlinks).length;
  let pokeScore = (pokeThreats * 25) + (allyPeel * 20) - (enemyDivers * 15);
  pokeScore = Math.max(10, Math.min(95, pokeScore));
  plans.push({
    winCondition: 'POKE_SIEGE',
    realizable: pokeScore >= 60 && pokeThreats >= 2,
    score: pokeScore,
    reasons: [
      pokeThreats >= 2 ? `${pokeThreats} long-range poke champions enable siege` : 'Insufficient artillery/poke range',
      allyPeel > 0 ? 'Allied peel layers prevent enemy dive onto poke line' : 'Vulnerable poke line lacking disengage',
      enemyDivers > 0 ? `Enemy high-mobility divers (${enemyDivers}) threaten poke spacing` : 'Enemy lacks gap close onto artillery'
    ]
  });

  // 4. SPLIT_PUSH_PRESSURE
  const duelists = allySquad.filter(a => (a.role === 'TOP' || a.role === 'MID') && isGeneralizedSplitPusher(a.championId));
  const hasStall = allySquad.some(a => !a.cap.isMelee && a.cap.attackRange >= 500) || allySquad.some(a => a.cap.crowdControl.hasDisengagePeel);
  const oppDuelists = enemySquad.filter(b => isGeneralizedSplitPusher(b.championId)).length;
  const enemyHardEngage = enemySquad.filter(b => b.cap.offensive.hasAOEInitiation && b.cap.mobility.hasDashes).length;
  const uncontestedBonus = (duelists.length > 0 && oppDuelists === 0) ? 10 : 0;
  let splitScore = (duelists.length > 0 ? 40 : 10) + (hasStall ? 30 : 10) + uncontestedBonus - (oppDuelists * 15) - (enemyHardEngage > 0 && !hasStall ? 25 : 0);
  splitScore = Math.max(10, Math.min(95, splitScore));
  plans.push({
    winCondition: 'SPLIT_PUSH_PRESSURE',
    realizable: splitScore >= 60 && duelists.length > 0 && hasStall,
    score: splitScore,
    reasons: [
      duelists.length > 0 ? `Sidelane 1v1 duelist (${duelists[0].championId}) active` : 'No dedicated 1v1 duelist',
      hasStall ? '4-man squad possesses ranged waveclear / disengage to stall' : '4-man squad vulnerable to fast push',
      oppDuelists > 0 ? `Enemy contests with matching duelist tools (${oppDuelists})` : 'Enemy lacks matched 1v1 duelist'
    ]
  });

  // 5. DIVE_ASSASSINATION
  const divers = allySquad.filter(a => (a.cap.mobility.dashIntensity === 'HIGH' || a.cap.mobility.hasBlinks) && (a.cap.offensive.hasDelayedExecute || a.cap.offensive.hasPercentMaxHp || a.cap.offensive.hasTrueDamage));
  const enemyPointClick = enemySquad.filter(b => b.cap.crowdControl.hasPointAndClickCC).length;
  const enemyAntiDashTools = enemySquad.filter(b => b.cap.crowdControl.createsAntiDashZone).length;
  let diveScore = (divers.length * 35) - (enemyPointClick * 15) - (enemyAntiDashTools * 20);
  diveScore = Math.max(10, Math.min(95, diveScore));
  plans.push({
    winCondition: 'DIVE_ASSASSINATION',
    realizable: diveScore >= 60 && divers.length > 0,
    score: diveScore,
    reasons: [
      divers.length > 0 ? `${divers.length} high-mobility dive threat(s) available` : 'Lacks backline dive tools',
      enemyPointClick > 0 ? `Enemy point-and-click CC (${enemyPointClick}) locks down dive` : 'Enemy lacks point-and-click lockdown',
      enemyAntiDashTools > 0 ? 'Enemy anti-dash zone halts entry' : 'Entry corridors unobstructed'
    ]
  });

  // 6. PROTECT_THE_HYPERCARRY
  const hypercarries = allySquad.filter(a => {
    const isRangedCarry = !a.cap.isMelee || (a.cap.attackProfile && !a.cap.attackProfile.isMeleeTeamfight);
    if (!isRangedCarry) return false;
    return Boolean(
      a.cap.offensive.isOnHitHypercarry ||
      (a.cap.offensive.isAutoAttackReliant && a.cap.attackRange >= 525) ||
      (!a.cap.utility.inflatedResistancesTank && a.prof && a.prof.latePower === 'VERY_HIGH' && (a.prof.scaling === 'HIGH' || a.prof.scaling === 'VERY_HIGH') && a.prof.earlyPower !== 'VERY_HIGH')
    );
  });
  const peelers = allySquad.filter(a => {
    const isPrimaryCarry = Boolean(a.cap.offensive?.isOnHitHypercarry || (!a.cap.isMelee && a.cap.offensive?.isAutoAttackReliant && a.cap.attackRange >= 525));
    if (isPrimaryCarry) return false;
    return Boolean(
      a.cap.utility.hasEnchanterSteroid ||
      a.cap.crowdControl.hasDisengagePeel ||
      a.cap.crowdControl.createsAntiDashZone ||
      a.cap.defensive.hasAllyRescue ||
      a.cap.defensive.hasProjectileWall ||
      (a.cap.defensive.hasInvulnerability && a.cap.utility.inflatedResistancesTank) ||
      (a.cap.utility.inflatedResistancesTank && (
        a.cap.crowdControl.hasKnockup ||
        a.cap.crowdControl.hasPointAndClickCC ||
        a.cap.crowdControl.hasSuppression
      ))
    );
  });
  const enemyFlankers = enemySquad.filter(b => b.cap.mobility.dashIntensity === 'HIGH' || b.cap.mobility.hasBlinks).length;
  let protectScore = (hypercarries.length * 30) + (peelers.length * 25) - (enemyFlankers * 10);
  protectScore = Math.max(10, Math.min(95, protectScore));
  plans.push({
    winCondition: 'PROTECT_THE_HYPERCARRY',
    realizable: protectScore >= 60 && hypercarries.length > 0 && peelers.length > 0,
    score: protectScore,
    reasons: [
      hypercarries.length > 0 ? `Sustained hypercarry (${hypercarries[0].championId}) active` : 'No sustained hypercarry present',
      peelers.length > 0 ? `${peelers.length} protective peel / enchanter tool(s)` : 'Lacks dedicated backline peel',
      enemyFlankers > 0 ? `Enemy multi-angle flankers (${enemyFlankers}) pressure backline` : 'Low enemy flank threat'
    ]
  });

  // 7. PICK_ISOLATION
  const pickTools = allySquad.filter(a => a.cap.crowdControl.hasHook || a.cap.crowdControl.hasPointAndClickCC);
  const enemySpellShields = enemySquad.filter(b => b.cap.defensive.hasSpellShield).length;
  const enemyTanksBodyblock = enemySquad.filter(b => b.cap.utility.inflatedResistancesTank).length;
  let pickScore = (pickTools.length * 35) - (enemySpellShields * 15) - (enemyTanksBodyblock * 10);
  pickScore = Math.max(10, Math.min(95, pickScore));
  plans.push({
    winCondition: 'PICK_ISOLATION',
    realizable: pickScore >= 60 && pickTools.length > 0,
    score: pickScore,
    reasons: [
      pickTools.length > 0 ? `${pickTools.length} isolation pick tool(s) available` : 'Lacks long-range pick/hook tools',
      enemySpellShields > 0 ? `Enemy spell shields (${enemySpellShields}) absorb pick attempts` : 'No enemy spell shields',
      enemyTanksBodyblock > 0 ? `Enemy frontline (${enemyTanksBodyblock}) bodyblocks hook trajectories` : 'Clean pick corridors'
    ]
  });

  // Sort plans strictly by score descending (feasibility-first, ZERO hardcoded priority)
  plans.sort((a, b) => b.score - a.score);

  return plans;
}
