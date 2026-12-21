/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * Etapa 2 — Explicaciones causales cuantificadas para recomendaciones de pick.
 *
 * Cada razón mostrada corresponde a una contribución numérica real al puntaje
 * (`sortScore` + ajuste personal si aplica). Anular un componente hace
 * desaparecer su razón y desplaza la suma exactamente en `-points`.
 *
 * Puro y determinista: no modifica ningún puntaje existente.
 */

import { getCanonicalChampionIR, isFieldTrue } from './canonical';

export type ScoreComponentId =
  | 'LANE_VALUE'
  | 'COMP_VALUE'
  | 'URGENT_NEED_RESOLVED'
  | 'COMP_DELTA'
  | 'CONTRADICTION_PENALTY'
  | 'FLEX_GOAL'
  | 'COMFORT_SETTING'
  | 'PERSONAL_MASTERY';

export interface ScoreComponent {
  id: ScoreComponentId;
  /** Contribución exacta en puntos (con signo). */
  points: number;
  /** Causa breve y verificable (sin adjetivos vacíos). */
  evidence: string;
  /** Etiquetas mecánicas extraídas de CanonicalChampionIR cuando aplica. */
  canonicalBasis?: string[];
}

export interface CausalReason extends ScoreComponent {
  direction: 'POSITIVE' | 'NEGATIVE';
  /** Texto listo para UI con delta cuantificado (`+4.8 pts · ...`). */
  label: string;
}

export interface RecommendationScoreBreakdown {
  baseScore: number;
  overallScore: number;
  sortScore: number;
  /** Ajuste por redondeo de `Math.round` dentro de `computeOverallValue`. */
  roundingDelta: number;
  components: ScoreComponent[];
  /** Suma exacta: `baseScore + sum(components) + roundingDelta === sortScore`. */
  reconciledTotal: number;
}

export interface ScoreDecompositionInput {
  championId: string;
  laneValue: number;
  compValue: number;
  overallScore: number;
  sortScore: number;
  directOpponent?: string | null;
  laneHighlight?: string | null;
  resolvedNeeds: readonly string[];
  contradictions: readonly string[];
  deltaComp: number;
  compDeltaBonus: number;
  flexBonus: number;
  comfortBonus: number;
  urgentResolutionBonus: number;
  contradictionPenalty: number;
  personalBonus?: number;
  personalNote?: string;
}

const ZERO_EPS = 0.05;

function round1(n: number): number {
  return Math.round(n * 10) / 10;
}

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

export function formatSignedPoints(points: number): string {
  const rounded = round1(points);
  const abs = Math.abs(rounded).toFixed(1);
  return rounded >= 0 ? `+${abs} pts` : `−${abs} pts`;
}

/**
 * Extrae hechos mecánicos concretos de CanonicalChampionIR para respaldar
 * las explicaciones causales sin inventar texto genérico.
 */
export function extractCanonicalBasis(championId: string): string[] {
  const basis: string[] = [];
  try {
    const ir = getCanonicalChampionIR(championId);
    if (isFieldTrue(ir.survivability.inflatedResistancesTank)) basis.push('Frontline tanque');
    if (isFieldTrue(ir.utility.hasAOEInitiation)) basis.push('Iniciación en área');
    if (isFieldTrue(ir.crowdControlSummary.disengagePeel)) basis.push('Peel/desenganche');
    if (isFieldTrue(ir.damageProfile.trueDamageThreat) || isFieldTrue(ir.damageProfile.sustainedAntiTank)) {
      basis.push('Anti-tanque');
    }
    if (isFieldTrue(ir.survivability.allyRescue) || isFieldTrue(ir.survivability.deathPrevention)) {
      basis.push('Rescate aliado');
    }
    if (ir.damageProfile.primaryStyle.value === 'MAGIC') basis.push('Daño mágico');
    else if (ir.damageProfile.primaryStyle.value === 'PHYSICAL') basis.push('Daño físico');
    else if (ir.damageProfile.primaryStyle.value === 'MIXED') basis.push('Daño mixto');
  } catch {
    /* IR faltante: degradar con gracia sin romper */
  }
  return basis.slice(0, 3);
}

function labelFor(c: ScoreComponent): string {
  const prefix = formatSignedPoints(c.points);
  const mech = c.canonicalBasis && c.canonicalBasis.length > 0 ? ` [${c.canonicalBasis.join(', ')}]` : '';
  return `${prefix} · ${c.evidence}${mech}`;
}

/**
 * Selecciona las `limit` (por defecto 3) contribuciones con mayor impacto absoluto.
 * Nunca incluye componentes nulos (`|points| < ZERO_EPS`).
 */
export function pickTopCausalReasons(components: readonly ScoreComponent[], limit = 3): CausalReason[] {
  return components
    .filter((c) => Number.isFinite(c.points) && Math.abs(c.points) >= ZERO_EPS)
    .sort((a, b) => {
      const diff = Math.abs(b.points) - Math.abs(a.points);
      if (Math.abs(diff) > 1e-9) return diff;
      return a.id.localeCompare(b.id);
    })
    .slice(0, Math.max(1, limit))
    .map((c) => ({
      ...c,
      points: round2(c.points),
      direction: c.points >= 0 ? 'POSITIVE' : 'NEGATIVE',
      label: labelFor(c),
    }));
}

/**
 * Construye el desglose aditivo exacto de un pick y sus 2–3 razones causales principales.
 */
export function buildRecommendationScoreBreakdown(input: ScoreDecompositionInput): {
  scoreBreakdown: RecommendationScoreBreakdown;
  causalReasons: CausalReason[];
} {
  const basis = extractCanonicalBasis(input.championId);
  const lanePoints = round2((input.laneValue - 50) * 0.4);
  const compPoints = round2((input.compValue - 50) * 0.6);

  const components: ScoreComponent[] = [];

  if (Math.abs(lanePoints) >= ZERO_EPS) {
    const oppTxt = input.directOpponent ? ` vs ${input.directOpponent}` : ' en blind';
    const detail = input.laneHighlight ? `: ${input.laneHighlight}` : '';
    components.push({
      id: 'LANE_VALUE',
      points: lanePoints,
      evidence: `Línea ${Math.round(input.laneValue)}/100${oppTxt}${detail}`,
    });
  }

  if (Math.abs(compPoints) >= ZERO_EPS) {
    components.push({
      id: 'COMP_VALUE',
      points: compPoints,
      evidence: `Composición ${Math.round(input.compValue)}/100`,
      canonicalBasis: basis.length > 0 ? basis : undefined,
    });
  }

  if (Math.abs(input.urgentResolutionBonus) >= ZERO_EPS && input.resolvedNeeds.length > 0) {
    components.push({
      id: 'URGENT_NEED_RESOLVED',
      points: round2(input.urgentResolutionBonus),
      evidence: `Cubre necesidad urgente: ${input.resolvedNeeds.join(', ')}`,
      canonicalBasis: basis.length > 0 ? basis : undefined,
    });
  }

  if (Math.abs(input.compDeltaBonus) >= ZERO_EPS) {
    const sign = input.deltaComp >= 0 ? '+' : '';
    components.push({
      id: 'COMP_DELTA',
      points: round2(input.compDeltaBonus),
      evidence: `Impacto marginal de comp (${sign}${round1(input.deltaComp)} Δcomp × 0.4)`,
      canonicalBasis: basis.length > 0 ? basis : undefined,
    });
  }

  if (Math.abs(input.contradictionPenalty) >= ZERO_EPS && input.contradictions.length > 0) {
    components.push({
      id: 'CONTRADICTION_PENALTY',
      points: round2(-Math.abs(input.contradictionPenalty)),
      evidence: `Contradicción estructural: ${input.contradictions[0]}`,
    });
  }

  if (Math.abs(input.flexBonus) >= ZERO_EPS) {
    components.push({
      id: 'FLEX_GOAL',
      points: round2(input.flexBonus),
      evidence: 'Alineado con objetivo flex / ambigüedad de líneas',
    });
  }

  if (Math.abs(input.comfortBonus) >= ZERO_EPS) {
    components.push({
      id: 'COMFORT_SETTING',
      points: round2(input.comfortBonus),
      evidence: 'Campeón marcado en confort del jugador',
    });
  }

  const personal = input.personalBonus ?? 0;
  if (Math.abs(personal) >= ZERO_EPS) {
    components.push({
      id: 'PERSONAL_MASTERY',
      points: round2(personal),
      evidence: input.personalNote ? `Perfil personal: ${input.personalNote}` : 'Ajuste por perfil personal',
    });
  }

  const sumComponents = components.reduce((s, c) => s + c.points, 0);
  const targetTotal = input.sortScore + personal;
  const roundingDelta = round2(targetTotal - (50 + sumComponents));

  return {
    scoreBreakdown: {
      baseScore: 50,
      overallScore: input.overallScore,
      sortScore: round2(targetTotal),
      roundingDelta,
      components,
      reconciledTotal: round2(50 + sumComponents + roundingDelta),
    },
    causalReasons: pickTopCausalReasons(components, 3),
  };
}

/**
 * Añade (o reemplaza) la contribución real de maestría/perfil personal sobre un
 * desglose existente y recalcula las 2–3 razones principales.
 */
export function applyPersonalReason(
  breakdown: RecommendationScoreBreakdown | undefined,
  personalBonus: number,
  personalNote: string
): { scoreBreakdown: RecommendationScoreBreakdown; causalReasons: CausalReason[] } | null {
  if (!breakdown) return null;
  const baseComponents = breakdown.components.filter((c) => c.id !== 'PERSONAL_MASTERY');
  if (Math.abs(personalBonus) >= ZERO_EPS) {
    baseComponents.push({
      id: 'PERSONAL_MASTERY',
      points: round2(personalBonus),
      evidence: personalNote ? `Perfil personal: ${personalNote}` : 'Ajuste por perfil personal',
    });
  }
  const sum = baseComponents.reduce((s, c) => s + c.points, 0);
  const next: RecommendationScoreBreakdown = {
    ...breakdown,
    components: baseComponents,
    sortScore: round2(50 + sum + breakdown.roundingDelta),
    reconciledTotal: round2(50 + sum + breakdown.roundingDelta),
  };
  return {
    scoreBreakdown: next,
    causalReasons: pickTopCausalReasons(baseComponents, 3),
  };
}
