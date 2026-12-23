/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * Competitive Draft Decision Engine — tipos públicos.
 * Todo el motor es determinista y local (sin red, sin telemetría).
 */

import type { Champion, DraftState, Role, Side, TurnType } from '../../types';
import type { TeamStrategicState, WinConditionAssessment } from '../../types/draftEvidence';
import type {
  PlayerExperienceBand,
  PoolEvidenceQuality,
  PoolTier,
  SandboxDecisionContext,
} from '../../teamPrep/types';

export type { Role, Side, TurnType };

export interface DecisionAction {
  kind: TurnType;
  side: Side;
  championId: string;
  /** Solo para PICK. Rol sobre el que se registra el pick (slot.role). */
  role?: Role;
  /** Solo para PICK con reubicación flex en modo competitivo: rol destino para el aliado desplazado. */
  displacedRole?: Role;
  /** Si es true y el campeón conserva >= 2 roles viables abiertos, mantiene isAssigned=false en el tablero simulado. */
  preserveFlexAmbiguity?: boolean;
}

export interface ActiveTurn {
  side: Side;
  type: TurnType;
  /** Índice en DRAFT_ORDER (-1 si el turno fue forzado manualmente en modo libre). */
  index: number;
  label: string;
  forced: boolean;
}

/* ───────────────────────── Estado competitivo unificado ───────────────────────── */

export interface SidePickInfo {
  championId: string;
  role: Role | 'UNKNOWN';
  /** false = el rol todavía no fue confirmado (información oculta). */
  roleConfirmed: boolean;
  plausibleRoles: Role[];
  /** Rol único deducido por propagación de restricciones entre picks del lado, o null si aún hay ambigüedad. */
  determinedRole?: Role | null;
  isFlex: boolean;
}

export interface SideState {
  side: Side;
  picks: SidePickInfo[];
  bans: string[];
  openRoles: Role[];
  /** Picks cuyo rol aún no está confirmado. */
  unknownRoleSlots: string[];
  /** Picks con más de un rol plausible y rol no confirmado. */
  flexPicks: { championId: string; plausibleRoles: Role[] }[];
  strategic: TeamStrategicState;
  urgentNeeds: string[];
  deferrableNeeds: string[];
  threats: string[];
  winConditions: WinConditionAssessment[];
}

export type DraftPhase = 'BANS_1' | 'PICKS_1' | 'BANS_2' | 'PICKS_2' | 'COMPLETO';

export interface CompetitiveDraftState {
  turn: ActiveTurn | null;
  phase: DraftPhase;
  /** Turnos pendientes (incluye el activo) en orden cronológico. */
  remainingTurns: { side: Side; type: TurnType; label: string }[];
  playerSide: Side;
  availableIds: string[];
  unavailableIds: string[];
  sides: Record<Side, SideState>;
  /** Información pública conocida / información que todavía no se conoce. */
  knownInformation: string[];
  unknownInformation: string[];
  /** Problemas de legalidad detectados (duplicados, roles repetidos, etc.). */
  issues: string[];
  /** Clave canónica del estado (misma clave que usa el caché de búsqueda). */
  key: string;
}

/* ───────────────────────── Búsqueda ───────────────────────── */

export interface SearchOptions {
  /** Profundidad máxima en plies (acción raíz = ply 1). */
  maxDepth: number;
  /** Candidatos raíz generados (se podan progresivamente en cada profundidad). */
  rootCandidates: number;
  /** Candidatos propios expandidos por ply (índice 0 = ply 2). */
  beamWidth: number[];
  /** Respuestas rivales plausibles por ply (índice 0 = primer nodo rival). */
  rivalBreadth: number[];
  /** Máximo de evaluaciones de estado (cache-miss) — presupuesto determinista. */
  evalBudget: number;
  nodeBudget: number;
  /** Presupuesto de tiempo opcional. Rompe la reproducibilidad estricta si se activa. */
  timeLimitMs?: number;
  /** Margen de poda de candidatos raíz poco prometedores entre profundidades. */
  pruneMargin: number;
  /** Cuántos candidatos reciben análisis profundo de respuestas rivales. */
  explainTop: number;
  /** Candidatos extra del cribado de valor inmediato sobre TODO el pool viable (solo en la raíz; 0 = desactivado). */
  screenExtra?: number;
  /** Fuerza el turno (modo libre / sandbox). */
  forcedTurn?: { side: Side; type: TurnType };
  /** Restringe los roles considerados al generar picks. */
  onlyRoles?: Role[];
  /** Restringe los candidatos raíz a estos campeones (comparación directa; quedan fijados, sin poda). */
  restrictChampions?: string[];
  /** Acciones que deben evaluarse sí o sí (p. ej. la decisión real en un análisis contrafactual). */
  includeActions?: DecisionAction[];
  /** Contexto opcional de Team Prep (pools de jugadores, scouting rival e incertidumbre). */
  teamPrep?: SandboxDecisionContext;
  /** Activa modo competitivo en vivo (maestría + cobertura flex multi-jugador del equipo propio). */
  competitiveMode?: boolean;
  /** Evaluación universal de roles (Tanda 4B): evita descartes automáticos por rol tradicional en todas las capas de decisión. */
  universalRoles?: boolean;
}

export type SearchPresetId = 'RAPIDO' | 'EQUILIBRADO' | 'PROFUNDO';

export type BudgetStop = 'NINGUNO' | 'EVALUACIONES' | 'NODOS' | 'TIEMPO';

export interface SearchCoverage {
  requestedDepth: number;
  completedDepth: number;
  /** Acciones legales en la raíz (antes de generar candidatos). */
  legalActions: number;
  candidatesGenerated: number;
  /** Candidatos buscados a la profundidad completada más alta. */
  candidatesSearchedAtMaxDepth: number;
  nodesVisited: number;
  evaluations: number;
  cacheHits: number;
  transpositionHits: number;
  prunedAlphaBeta: number;
  prunedByBeam: number;
  budgetStop: BudgetStop;
  /** (búsquedas raíz completadas) / (búsquedas raíz planificadas), 0-100. */
  coveragePct: number;
  /** Siempre false: la búsqueda es selectiva, nunca exhaustiva. */
  exhaustive: false;
  elapsedMs: number;
  /** Texto honesto para la UI. */
  summary: string;
  rivalLinesPartial: boolean;
}

/* ───────────────────────── Resultados ───────────────────────── */

export interface RivalReplyLine {
  action: DecisionAction;
  championName: string;
  probability: number;
  kind: 'MEJOR_RESPUESTA_PLAUSIBLE' | 'ESTRATEGICA_PROBABLE' | 'MEJOR_PARA_RIVAL' | 'DENEGACION' | 'ALTERNATIVA';
  /** Valor (para nuestro lado) del estado resultante tras la mejor continuación propia. */
  valueForUs: number;
  rationale: string;
}

export interface MarginalImpact {
  /** Cambio medido sobre el valor realizado (picks ya fijados). */
  deltaLane: number;
  deltaComp: number;
  deltaOverall: number;
  resolvedNeeds: string[];
  remainingNeeds: string[];
  createdNeeds: string[];
  winConditionShifts: string[];
  /** Solo bans: cuánto pierde el rival / nosotros en opciones disponibles. */
  denialValue?: number;
  selfLoss?: number;
  banClassification?: string;
  similarAlternatives?: string[];
}

export interface TurnOrderAnalysis {
  oppPicksBeforeNext: number;
  oppBansBeforeNext: number;
  hasConsecutiveTurn: boolean;
  hasLaterResponseSlot: boolean;
  substituteDrop: number;
  bestSubstituteName?: string;
  waitingCost: number;
  earlyRevealCost: number;
  netReservationValue: number;
  timing: 'ASEGURAR_AHORA' | 'APLAZAR_SI_CONVIENE' | 'NEUTRO';
  reason: string;
  /** Qué opciones clave o sinergias quedan expuestas a robo/ban rival si se posponen en este turno. */
  optionsLostIfSkipped?: string[];
}

export type CandidateClass = 'SUPERIOR' | 'EQUIVALENTE' | 'ALTERNATIVA' | 'DOMINADA';

export interface CandidateMetricBreakdown {
  blindPickSafety: number;
  individualValue: number;
  contextualValue: number;
  compositionQuality: number;
  teamStructuralBalance: number;
  confirmedMatchupAdvantage: number | null;
}

export interface CandidateOutcome {
  action: DecisionAction;
  championName: string;
  rank: number;
  classification: CandidateClass;
  dominatedBy?: string;
  /** Valor robusto: peor respuesta rival plausible dentro del alcance buscado. */
  searchValue: number;
  /** Valor esperado según el modelo de respuesta rival (primer nodo rival). */
  expectedValue: number;
  /** Valor tras evaluar solo el estado inmediato (sin lookahead). */
  immediateValue: number;
  laneValue: number;
  compositionValue: number;
  overallValue: number;
  metrics?: CandidateMetricBreakdown;
  searchedDepth: number;
  prunedEarly: boolean;
  /** Solo picks: estatus del rol (establecido, flex viable, situacional, experimental, incompatible). */
  roleStanding?: 'ESTABLECIDO' | 'FLEX_VIABLE' | 'SITUACIONAL' | 'EXPERIMENTAL' | 'INCOMPATIBLE';
  /** Análisis comparativo de orden de turno, sustitutos y costo de revelar vs esperar. */
  turnOrder?: TurnOrderAnalysis;
  /** Impacto de ambigüedad flex o cierre de rol frente a las respuestas rivales. */
  flexImpact?: string;
  /** Nota explícita cuando el pick reubica a un aliado flex hacia otro rol abierto. */
  flexSwapNote?: string;
  /** Solo bans: 'CONCRETA' si remueve una amenaza/sinergia medible; 'PREVENTIVA_INCIERTA' si el efecto no es medible en este estado. */
  banKind?: 'CONCRETA' | 'PRIORIDAD_COMPETITIVA' | 'PREVENTIVA_INCIERTA';
  /** Evidencia competitiva real (partidas profesionales) del campeón, si existe con muestra suficiente. */
  /** Solo bans: bonus (≤0.15) por presencia competitiva real, ya incluido en searchValue. */
  priorBonus?: number;
  proData?: { n: number; effectiveGames?: number; presence: number; pickRate: number; banRate: number; winRate: number; earlyBanShare: number | null; source: string };
  /** Prioridad estructural 0-100 (criterio de diseño, no estadística de meta). Usada solo para desempatar/orientar. */
  structuralPriority?: number;
  principalVariation: { action: DecisionAction; championName: string }[];
  rivalResponses: RivalReplyLine[];
  marginal: MarginalImpact;
  /** Probabilidad (modelo) de que el rival se lleve este campeón antes de nuestro próximo turno si esperamos. */
  lossRiskIfWaiting: number;
  /** Valor estructural puro (sin ajuste de preparación de jugador) cuando Team Prep está activo. */
  structuralSearchValue?: number;
  /** Valor combinado acotado (searchValue + playerPrep.delta) cuando Team Prep está activo. */
  effectiveValue?: number;
  /** Perfil de preparación individual del jugador para este campeón/rol o amenaza de ban rival. */
  playerPrep?: {
    band: PlayerExperienceBand;
    quality: PoolEvidenceQuality;
    delta: number;
    gamesCount: number;
    winRatePct: number | null;
    smallSampleWinRate: boolean;
    masteryOnlyWarning: boolean;
    isPrimaryRole: boolean;
    reason: string;
    /** Maestría de por vida y su tratamiento: aplicada, o descartada por no ser una opción viable. */
    mastery?: { points: number; level: number | null; bonus: number; applied: boolean; note: string };
  };
  /** Valoración flex multi-rol considerando comodidad y maestría de los jugadores del equipo propio en cada rol abierto. */
  teamFlex?: {
    allViableRoles: Role[];
    rolesCovered: Role[];
    coveredCount: number;
    playersByRole: {
      role: Role;
      playerName: string | null;
      covered: boolean;
      band: PlayerExperienceBand;
      masteryPoints: number | null;
      manualTier: PoolTier | null;
      gamesCount: number;
      winRatePct: number | null;
      comfortScore: number;
    }[];
    bonus: number;
    appliedBonus: number;
    summary: string;
  };
  rivalScoutingNote?: string;
  explanation: {
    main: string;
    advantage: string;
    risk: string;
    whenToChoose: string;
    pros: string[];
    cons: string[];
    /** Evidencia concreta (números y fuentes del motor) detrás de la recomendación. */
    evidence: string[];
  };
}

export interface ConfidenceInfo {
  value: number; // 0-100, independiente del puntaje
  label: 'ALTA' | 'MEDIA' | 'BAJA';
  reasons: string[];
}

export interface FutureConsequences {
  plausibleRivalResponses: RivalReplyLine[];
  picksAtRisk: { championId: string; championName: string; probability: number }[];
  openNeedsAfter: string[];
  winConditionsEnabled: string[];
  waitingRisk: string;
  hiddenInfoScenarios: string[];
  rivalBranches?: {
    championName: string;
    candidateRoles: { role: Role; impact: string }[];
    certaintyNote: string;
  }[];
  deferrableWindow?: string;
  /** Arquetipos y amenazas que la composición rival ya proyecta o puede cerrar con sus roles abiertos. */
  rivalArchetypeProjection?: string[];
  /** Picks propios ya mostrados que quedan expuestos a respuestas abiertas del rival. */
  exposedAllies?: string[];
}

export interface DecisionReport {
  state: CompetitiveDraftState;
  turn: ActiveTurn | null;
  perspective: Side;
  best: CandidateOutcome | null;
  alternatives: CandidateOutcome[];
  all: CandidateOutcome[];
  consequences: FutureConsequences | null;
  confidence: ConfidenceInfo;
  coverage: SearchCoverage;
  options: SearchOptions;
  /** Evaluación del estado actual antes de decidir (valor realizado del lado en perspectiva). */
  currentValue: { lane: number; composition: number; overall: number };
  warnings: string[];
  /** true si el tablero no tiene picks ni bans: no hay información estratégica real todavía. */
  uninformedBoard: boolean;
  /** true si la mejor opción no se distingue de otras (diferencias no significativas). */
  differencesNotSignificant: boolean;
}

export interface ComparisonReport {
  report: DecisionReport;
  compared: CandidateOutcome[];
  verdict: string;
  differences: string[];
}

export interface CounterfactualReport {
  turnIndex: number;
  turnLabel: string;
  side: Side;
  kind: TurnType;
  /** Tablero reconstruido sin información futura. */
  boardAtTurn: DraftState;
  actual: CandidateOutcome | null;
  engineBest: CandidateOutcome | null;
  /** Diferencia de valor robusto (mejor − real). */
  valueGap: number;
  verdict: 'DECISION_OPTIMA' | 'EQUIVALENTE' | 'MEJORABLE' | 'COSTOSA' | 'NO_EVALUABLE';
  whatWouldHaveChanged: string[];
  opportunitiesLost: string[];
  threatsRivalCanUse: string[];
  optionsLeftOpen: string[];
  futureDecisionsImproved: string[];
  winConditionShifts: string[];
  coverage: SearchCoverage | null;
  informationNote: string;
}

export interface SearchContextRoster {
  roster: Champion[];
}
