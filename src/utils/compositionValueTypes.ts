/**
 * Tipos del motor de composición (extraídos de compositionValueEngine.ts, sin cambios).
 */
import type { ChampionCapabilities } from './championCapabilities';
import type { LaneRating, ChampionLaneProfile } from './championLaneProfiles';
import type { ScenarioMatrixResult, ConcreteCoachingPlan } from '../engines/composition/scenarioReasoningEngine';
import type { DraftAuditReport } from '../engines/composition/draftAuditEngine';
import type { DraftState, Side } from '../types';
import type { DraftBoardIR } from '../engines/canonical';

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
  lightweight?: boolean;
  boardIR?: DraftBoardIR;
  draft?: DraftState;
  allySide?: Side;
  /** EXPERIMENTAL (default apagado): suaviza saltos bruscos (curva tanh simétrica + costo de rol atenuado). */
  smoothComposition?: boolean;
  /** EXPERIMENTAL (default apagado, T7): suaviza los escalones de rescate (mitigación de iniciación, deny de dive y cobertura de hypercarry) con una curva continua y acotada. */
  smoothRescueProvider?: boolean;
  /** EXPERIMENTAL (default apagado, Tanda 4B): desactiva el costo fijo por categoría de rol (`ROLE_COST`) cuando se evalúa bajo `universalRoles: true`. */
  disableRoleCost?: boolean;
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

export interface CompositionSynergyBreakdown {
  laneSynergy: number;
  jungleLaneSynergy: number;
  globalCompSynergy: number;
  teamfightSynergy: number;
  carryProtection: number;
  engageFollowUp: number;
  objectiveControl: number;
  damageBalance: number;
  antiSynergyPenalty: number;
  winConditionSupport: number;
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
  synergyBreakdown?: CompositionSynergyBreakdown;
  scenarioMatrix?: ScenarioMatrixResult;
  coachingPlan?: ConcreteCoachingPlan;
  auditReport?: DraftAuditReport;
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

