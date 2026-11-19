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
  /** Interrumpe dashes enemigos que ocurren dentro */
  interruptsEnemyDashes?: boolean;
}

export interface CcGuardSpec {
  mode: 'PARRY' | 'UNSTOPPABLE' | 'IMMUNE' | 'SPELL_SHIELD' | 'CLEANSE';
  windowSeconds?: number;
  /** Devuelve el control bloqueado a la fuente */
  returnsStunToSource?: boolean;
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
  note?: string;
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
