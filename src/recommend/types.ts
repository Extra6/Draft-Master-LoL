/**
 * Contratos de la arquitectura de recomendaciones v2.
 * Separa: evidencia competitiva, estimación competitiva, señales personales y orquestación del ranking.
 * Todo es puro y sin dependencias de UI.
 */
import type { Role } from '../types';

/** Conteos de resultados de un campeón en un rol, tal como los entrega la fuente (partidas ponderadas por recencia; NO es muestra efectiva). */
export interface RoleEvidence {
  championId: string;
  role: Role;
  /** Partidas del rol ponderadas por recencia. No es el N efectivo de Kish: ese dato no existe en los agregados actuales. */
  games: number;
  wins: number;
  /** N efectivo de Kish (Σw)²/Σw² de las partidas del rol, si se conoce. Si falta, se usa `games`. */
  effectiveGames?: number;
  /** Partidas ponderadas del campeón sumando todos los roles (opcional: permite medir cuánto de su uso ocurre en este rol). */
  championGames?: number;
}

export interface EvidenceSource {
  /** Identificador legible de la fuente (para procedencia y diagnósticos). */
  readonly id: string;
  /** Devuelve los conteos crudos del campeón en el rol, o null si la fuente no tiene registro. Puede devolver conteos bajos. */
  roleEvidence(championId: string, role: Role): RoleEvidence | null;
}

export type EstimateState = 'ESTIMATED' | 'INSUFFICIENT' | 'NO_DATA' | 'INVALID';
/** Banda descriptiva de volumen. Solo se muestra; NO participa en el orden ni excluye candidatos. */
export type VolumeBand = 'LOW' | 'MODERATE' | 'ROBUST';

export interface EstimatorMethod {
  id: string;
  priorMean: number;
  priorGames: number;
  /** Claves cortas de limitaciones conocidas (se muestran en diagnósticos). */
  limitations: readonly string[];
  /** Parámetros adicionales del método (p. ej. κ por rol estimado de los datos). Solo diagnóstico. */
  details?: Readonly<Record<string, number | string>>;
}

export interface CompetitiveEstimate {
  championId: string;
  role: Role;
  state: EstimateState;
  /** Winrate histórico del rol contraído hacia la media previa. null si no hay estimación. NO es probabilidad de ganar la partida. */
  mean: number | null;
  /** Partidas ponderadas por recencia usadas (null si no hay registro). */
  games: number | null;
  wins: number | null;
  band: VolumeBand | null;
  method: EstimatorMethod;
  /** Viabilidad campeón-rol (dimensión separada de la fuerza observada). Solo la emiten estimadores que la usan. */
  viability?: ViabilityAssessment | null;
}

/** Tipo de recurso del que depende el kit y que el rol evaluado puede no ofrecer. */
export type KitDependency = 'JUNGLE_RESOURCES';
/** Convencionalidad del pick en este rol (descriptiva, NO ordena ni excluye). */
export type Convention = 'HABITUAL' | 'OCCASIONAL' | 'EXPERIMENTAL' | 'UNKNOWN';
/** Una corrección de la prior competitiva con su motivo (todas en puntos de winrate; positivas = penalización). */
export interface PriorPenalty {
  code: 'KIT_DEPENDENCY' | 'OFF_ROLE_USAGE';
  pp: number;
  reason: string;
}
export interface ViabilityAssessment {
  /** Dependencia mecánica del kit que el rol no cubre (null = ninguna conocida). */
  kitDependency: KitDependency | null;
  /** Factor estructural 0..1 por el kit (1 = sin dependencia conocida). Es la viabilidad MECÁNICA; no incorpora winrate ni uso. */
  structuralFactor: number;
  /** Fracción de las partidas del campeón que ocurren en este rol (null si no se conoce). */
  ownShare: number | null;
  convention: Convention;
  /** Correcciones de la prior aplicadas (vacío si ninguna). */
  penalties: readonly PriorPenalty[];
  /** Desplazamiento total de la prior en pp (suma de penalties). */
  priorShiftPp: number;
  /** Peso de los datos del campeón-rol frente a la prior = games/(games+K): con más evidencia la prior pesa menos y la duda se diluye sola. */
  dataWeight: number | null;
}

export interface CompetitiveEstimator {
  readonly method: EstimatorMethod;
  estimate(championId: string, role: Role, evidence: RoleEvidence | null): CompetitiveEstimate;
}

export type FamiliarityState = 'UNKNOWN' | 'LOW' | 'MEDIUM' | 'HIGH';
export interface FamiliaritySignal {
  state: FamiliarityState;
  level: number;
  points: number;
  recentGames: number;
  daysSincePlayed: number | null;
}
export type PerformanceState = 'UNKNOWN' | 'NO_REFERENCE' | 'KNOWN';
export interface PerformanceSignal {
  state: PerformanceState;
  /** Partidas propias ponderadas del campeón en el rol pedido. */
  games: number;
  wins: number;
  observedWinRate: number | null;
  /** Diferencia contraída (puntos porcentuales) contra la estimación competitiva del mismo campeón y rol. null si no es calculable. */
  residualPp: number | null;
  confidence: 'LOW' | 'MEDIUM' | 'HIGH' | null;
}
export interface PersonalSignals {
  familiarity: FamiliaritySignal;
  performance: PerformanceSignal;
}

export type RecommendView = 'competitive' | 'personalized';

export interface RankedItem {
  championId: string;
  /** Posición (1-based) en la lista completa ordenada, aunque el ítem esté fijado fuera del corte. */
  position: number;
  estimate: CompetitiveEstimate;
  /** null en la vista competitiva (nunca se calcula allí). En la personalizada siempre está presente (con estados UNKNOWN si no hay datos). */
  personal: PersonalSignals | null;
  /** true si entró al resultado solo por búsqueda explícita (fuera del corte). */
  pinned: boolean;
}
