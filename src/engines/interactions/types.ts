/**
 * Modelo causal/espacial/temporal de interacciones.
 * Capas de datos: MECANICA_CONFIRMADA (anotación explícita por habilidad),
 * INFERENCIA_MECANICA (derivada de los estados aplicados del perfil),
 * CONOCIMIENTO_ESTRATEGICO (juicio de utilidad; nunca prueba mecánica).
 */
export type AbilityKey = 'P' | 'Q' | 'W' | 'E' | 'R';
export type DataLayer = 'MECANICA_CONFIRMADA' | 'INFERENCIA_MECANICA' | 'CONOCIMIENTO_ESTRATEGICO';

/** 1 confirmada · 2 condicional ejecutable · 3 situacional · 4 hipótesis (falta info) · 5 inexistente/incompatible */
export type InteractionTier = 1 | 2 | 3 | 4 | 5;

export type DisplacementKind = 'PUSH' | 'PULL' | 'TOSS' | 'LAUNCH';
export type DisplacementDirection =
  | 'AWAY_FROM_SOURCE'
  | 'TOWARD_SOURCE'
  | 'SOURCE_CHOSEN'
  | 'UNKNOWN';

export interface DisplacementSpec {
  kind: DisplacementKind;
  direction: DisplacementDirection;
  /** La habilidad desplaza al propio lanzador hacia el objetivo antes de empujar */
  sourceDashesToTarget?: boolean;
  distance: 'SHORT' | 'MEDIUM' | 'LONG' | 'UNKNOWN';
  /** Estampa/aturde al chocar contra terreno */
  wallStun?: boolean;
  /** Requiere canalizar o completar un cast que puede ser interrumpido */
  interruptible?: boolean;
}

export interface ZoneSpec {
  shape: 'PERIMETER_RING' | 'LINE_WALL' | 'AREA';
  delayedSeconds?: number;
  durationSeconds?: number;
  /** Aplica control a quien cruza el borde (entrar o salir) */
  crossingStun?: boolean;
  /** Actúa como terreno para colisiones de desplazamiento */
  actsAsTerrain?: boolean;
  slows?: boolean;
  damages?: boolean;
  /** Aplica anclaje (Grounding) en la zona: impide iniciar dashes dentro, pero no intercepta dashes en vuelo */
  groundsTargets?: boolean;
  /** Intercepta/interrumpe dashes enemigos que ocurren dentro */
  interceptsDashes?: boolean;
  /** Efectos que la fuente atribuye al intento interceptado (solo los que los datos demuestran) */
  onIntercept?: string[];
}

export interface CcGuardSpec {
  mode: 'PARRY' | 'UNSTOPPABLE' | 'IMMUNE' | 'SPELL_SHIELD' | 'CLEANSE';
  windowSeconds?: number;
  /** Devuelve el control bloqueado a la fuente */
  returnsStunToSource?: boolean;
}

export type FactConfidence = 'ALTA' | 'MEDIA' | 'BAJA';
export type FactValidation = 'CONFIRMADO_POR_DOS_FUENTES' | 'UNA_FUENTE' | 'NO_VERIFICADO';
/** Propiedad mecánica con procedencia completa. */
export interface ModelFact {
  prop: string;
  value: string;
  source: 'DATA_DRAGON' | 'PERFIL_MECANICO' | 'ENRIQUECIMIENTO_MANUAL' | 'COMMUNITY_DRAGON';
  version: string;
  ref: string;
  method: string;
  confidence: FactConfidence;
  validation: FactValidation;
  condition?: string;
}

export interface AbilityModel {
  championId: string;
  key: AbilityKey;
  name: string;
  layer: DataLayer;
  delivery?: 'SKILLSHOT' | 'POINT_CLICK' | 'GROUND_AREA' | 'SELF';
  hardCc: string[]; // estados de control duro aplicados
  appliesKnockup: boolean;
  aoe: boolean;
  reliable: boolean; // reliability alta (no depende de condición)
  displacement?: DisplacementSpec;
  /** Dash propio del lanzador (movilidad) que puede cruzar bordes */
  selfDash?: boolean;
  zone?: ZoneSpec;
  ccGuard?: CcGuardSpec;
  /** Estados que necesita en el objetivo para activarse (p.ej. AIRBORNE) */
  requiresTargetState?: string[];
  untargetable?: boolean;
  invulnerable?: boolean;
  /** Formas de aplicación sugeridas por la fuente (pueden ser varias; no se elige una) */
  deliveryKinds?: string[];
  selfCast?: boolean;
  interruptsTarget?: boolean;
  interruptsChannel?: boolean;
  channeled?: { isUltimate: boolean; canBeInterrupted: boolean; isDefensive?: boolean };
  recastable?: boolean;
  hasActivationCondition?: boolean;
  /** Retrasa la muerte del objetivo aliado; `savesOnTakedown`: si consigue una baja dentro de la ventana, sobrevive. */
  delaysDeath?: { savesOnTakedown: boolean };
  /** Obtener una baja con esta habilidad reinicia su enfriamiento (permite encadenar bajas dentro de una ventana corta). */
  takedownReset?: boolean;
  note?: string;
  /** Procedencia de cada propiedad usada por el modelo */
  facts: ModelFact[];
  /** Datos oficiales de origen */
  official?: { spellName: string; description: string; ref: string; version: string };
}

export interface Executability {
  success: string;
  trajectory: string;
  collision: string;
  immunity: string;
  avoidability: string;
}

export interface CausalInteraction {
  id: string;
  tier: InteractionTier;
  relation: 'ALLY' | 'ENEMY';
  championA: string;
  abilityA: string;
  championB: string;
  abilityB: string;
  kind: string;
  headline: string;
  /** trigger -> efecto -> consecuencia, solo con pasos soportados por los datos */
  chain: string[];
  preconditions: string[];
  window?: string;
  responses: string[];
  executability?: Executability;
  /** Hechos (con procedencia) que sostienen la conclusión */
  sources: ModelFact[];
  limitations: string[];
  difficulty: 1 | 2 | 3;
  importance: 1 | 2 | 3;
  weight: number;
  layer: DataLayer;
}

export interface InteractionScan {
  relevant: CausalInteraction[];
  rejected: CausalInteraction[];
  /** Importancia estratégica agregada: no crece con la cantidad de interacciones */
  strategicImportance: number;
  totals: Record<InteractionTier, number>;
}
