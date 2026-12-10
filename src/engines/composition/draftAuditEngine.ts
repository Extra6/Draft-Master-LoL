/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import type { CompositionAnalysis, DraftEvaluation } from '../../types';
import type { CompositionValueAnalysis } from '../../utils/compositionValueTypes';

export interface DraftAuditIssue {
  code:
    | 'CONTRADICTORY_FRICTION_CLAIM'
    | 'EMPTY_TEAM_WEAKNESSES'
    | 'COMPLETENESS_TEXT_MISMATCH'
    | 'UNWARRANTED_GUARANTEE'
    | 'SCORE_VERDICT_MISMATCH'
    | 'MECHANICAL_SKILL_CONFLATION'
    | 'DUPLICATE_MECHANICAL_CREDIT';
  severity: 'INFO' | 'WARNING' | 'CRITICAL';
  message: string;
  repaired: boolean;
}

export interface DraftAuditReport {
  passed: boolean;
  issues: DraftAuditIssue[];
  repairedCount: number;
}

const NO_FRICTION_PATTERNS = [
  /sin fricciones estructurales graves/i,
  /sin debilidades estructurales/i,
  /sin vulnerabilidades claras/i,
];

const UNCONDITIONAL_GUARANTEE_REGEX = /\bgarantizad[oa]s?\b/gi;

function sanitizeConditionalGuaranteeText(text: string): { sanitized: string; changed: boolean } {
  if (!UNCONDITIONAL_GUARANTEE_REGEX.test(text)) {
    return { sanitized: text, changed: false };
  }
  const sanitized = text.replace(/\bgarantizad([oa]s?)\b/gi, (_, suffix) =>
    suffix.startsWith('o') ? 'condicional' : 'condicionales'
  );
  return { sanitized, changed: sanitized !== text };
}

function sanitizeListGuarantees(items: string[], issues: DraftAuditIssue[]): string[] {
  return items.map(item => {
    // Only soften unconditional "garantizado" in combo/trap/synergy claims when not explicitly negating ("no garantiza")
    if (/\bno\s+garantiz/i.test(item)) return item;
    const { sanitized, changed } = sanitizeConditionalGuaranteeText(item);
    if (changed) {
      issues.push({
        code: 'UNWARRANTED_GUARANTEE',
        severity: 'WARNING',
        message: 'Se suavizó afirmación incondicional ("garantizado") a seguimiento condicional verificable.',
        repaired: true,
      });
    }
    return sanitized;
  });
}

/**
 * Audits and auto-repairs internal consistency of a single pick DraftEvaluation.
 */
export function auditDraftEvaluation(
  evaluation: DraftEvaluation,
  ctx?: { isDraftComplete?: boolean; enemyKnownCount?: number }
): { evaluation: DraftEvaluation; report: DraftAuditReport } {
  const issues: DraftAuditIssue[] = [];
  const next: DraftEvaluation = {
    ...evaluation,
    pros: [...(evaluation.pros || [])],
    cons: [...(evaluation.cons || [])],
    tacticalTips: [...(evaluation.tacticalTips || [])],
  };

  // 1. Remove "Sin fricciones estructurales graves" if real negatives/threats exist
  const hasRealDisadvantages =
    next.cons.some(c => !NO_FRICTION_PATTERNS.some(rx => rx.test(c))) ||
    (next.evidencePackage?.mechanicalInteractions?.enemyThreats?.length ?? 0) > 0 ||
    (next.evidencePackage?.compositionEvidence?.strategicDisadvantages?.length ?? 0) > 0;

  if (hasRealDisadvantages) {
    const filteredCons = next.cons.filter(c => !NO_FRICTION_PATTERNS.some(rx => rx.test(c)));
    if (filteredCons.length !== next.cons.length) {
      next.cons = filteredCons;
      issues.push({
        code: 'CONTRADICTORY_FRICTION_CLAIM',
        severity: 'CRITICAL',
        message: 'Eliminada contradicción en cons: coexistía "sin fricciones estructurales" con desventajas/amenazas activas.',
        repaired: true,
      });
    }
    if (
      next.strategicReasoning?.problemCreated &&
      NO_FRICTION_PATTERNS.some(rx => rx.test(next.strategicReasoning!.problemCreated))
    ) {
      const firstRealCon =
        next.evidencePackage?.compositionEvidence?.strategicDisadvantages?.[0] ||
        next.evidencePackage?.mechanicalInteractions?.enemyThreats?.[0]?.description ||
        next.cons[0] ||
        'Exposición táctica condicionada a herramientas rivales.';
      next.strategicReasoning = {
        ...next.strategicReasoning,
        problemCreated: firstRealCon,
      };
      issues.push({
        code: 'CONTRADICTORY_FRICTION_CLAIM',
        severity: 'CRITICAL',
        message: 'Reemplazado problemCreated vacío/contradictorio por la fricción real detectada.',
        repaired: true,
      });
    }
  }

  // 2. Sanitize unconditional guarantees in pros/cons/explanation
  next.pros = sanitizeListGuarantees(next.pros, issues);
  next.cons = sanitizeListGuarantees(next.cons, issues);
  if (next.explanation && !/\bno\s+garantiz/i.test(next.explanation)) {
    const { sanitized, changed } = sanitizeConditionalGuaranteeText(next.explanation);
    if (changed) {
      next.explanation = sanitized;
      issues.push({
        code: 'UNWARRANTED_GUARANTEE',
        severity: 'WARNING',
        message: 'Se calibró texto explicativo para evitar garantías absolutas en cadenas condicionales.',
        repaired: true,
      });
    }
  }

  // 3. Check completeness contradiction if caller explicitly knows draft is complete
  if (ctx?.isDraftComplete && next.compositionAnalysis && /evaluación parcial/i.test(next.compositionAnalysis)) {
    next.compositionAnalysis = next.compositionAnalysis.replace(
      /Evaluación parcial\s*\([^)]*\)\s*:?\s*/gi,
      'Composición completa (5v5): '
    );
    issues.push({
      code: 'COMPLETENESS_TEXT_MISMATCH',
      severity: 'CRITICAL',
      message: 'Corregida etiqueta "Evaluación parcial" en análisis de borrador completo.',
      repaired: true,
    });
  }

  // 4. Score vs narrative check
  const score = next.overallValue ?? next.score;
  if (score >= 70 && next.pros.length === 0) {
    issues.push({
      code: 'SCORE_VERDICT_MISMATCH',
      severity: 'WARNING',
      message: `Puntuación alta (${score}) sin argumentos positivos explícitos en pros.`,
      repaired: false,
    });
  } else if (score <= 35 && next.cons.length === 0) {
    next.cons.push('El ajuste estratégico global del pick presenta desventajas frente a la respuesta rival.');
    issues.push({
      code: 'SCORE_VERDICT_MISMATCH',
      severity: 'WARNING',
      message: `Puntuación baja (${score}) sin desventajas explícitas; agregada síntesis de riesgo.`,
      repaired: true,
    });
  }

  const repairedCount = issues.filter(i => i.repaired).length;
  return {
    evaluation: next,
    report: {
      passed: issues.filter(i => !i.repaired && i.severity === 'CRITICAL').length === 0,
      issues,
      repairedCount,
    },
  };
}

/**
 * Audits and auto-repairs a full CompositionAnalysis object for 5v5 completeness,
 * non-empty weaknesses, score-winner coherence, and non-guaranteed claims.
 */
export function auditCompositionAnalysis(
  analysis: CompositionAnalysis,
  valueAB?: CompositionValueAnalysis,
  valueBA?: CompositionValueAnalysis
): { analysis: CompositionAnalysis; report: DraftAuditReport } {
  const issues: DraftAuditIssue[] = [];
  const next: CompositionAnalysis = {
    ...analysis,
    blueTeam: {
      ...analysis.blueTeam,
      strengths: [...(analysis.blueTeam.strengths || [])],
      weaknesses: [...(analysis.blueTeam.weaknesses || [])],
      pairSynergies: analysis.blueTeam.pairSynergies ? [...analysis.blueTeam.pairSynergies] : undefined,
    },
    redTeam: {
      ...analysis.redTeam,
      strengths: [...(analysis.redTeam.strengths || [])],
      weaknesses: [...(analysis.redTeam.weaknesses || [])],
      pairSynergies: analysis.redTeam.pairSynergies ? [...analysis.redTeam.pairSynergies] : undefined,
    },
    crossCounters: analysis.crossCounters ? [...analysis.crossCounters] : undefined,
  };

  // 1. Complete 5v5 draft must NEVER claim "Evaluación parcial (5/5 Azul vs 5/5 Rojo)"
  const knownBlue = valueAB?.draftCompleteness?.knownPicks ?? 0;
  const knownRed = valueAB?.draftCompleteness?.knownEnemyPicks ?? 0;
  const isActually5v5 = knownBlue === 5 && knownRed === 5;
  if (isActually5v5 && /evaluación parcial/i.test(next.overallVerdict || '')) {
    next.overallVerdict = next.overallVerdict.replace(
      /Evaluación parcial\s*\([^)]*\)\s*:?\s*las condiciones definitivas dependen de las selecciones restantes\.?/gi,
      'Evaluación 5v5 completa: las condiciones de victoria y amenazas estructurales quedan completamente definidas.'
    );
    issues.push({
      code: 'COMPLETENESS_TEXT_MISMATCH',
      severity: 'CRITICAL',
      message: 'Eliminada afirmación errónea de "Evaluación parcial" en composición 5v5 completa.',
      repaired: true,
    });
  }

  // 2. Ensure neither side with >=3 champions has completely empty weaknesses
  const buildFallbackWeaknesses = (
    ownValue?: CompositionValueAnalysis,
    oppValue?: CompositionValueAnalysis,
    ownSideLabel?: string
  ): string[] => {
    const out: string[] = [];
    if (ownValue?.conditionalRisks && ownValue.conditionalRisks.length > 0) {
      out.push(...ownValue.conditionalRisks.slice(0, 2));
    }
    if (ownValue?.executionConstraints && ownValue.executionConstraints.length > 0) {
      out.push(...ownValue.executionConstraints.slice(0, 2));
    }
    if (oppValue?.strategicAdvantages && oppValue.strategicAdvantages.length > 0) {
      out.push(`Presión rival explotable: ${oppValue.strategicAdvantages[0]}`);
    }
    if (ownValue?.detailedPlans) {
      for (const p of ownValue.detailedPlans) {
        if (p.limitations && p.limitations.length > 0) {
          out.push(p.limitations[0]);
          if (out.length >= 3) break;
        }
      }
    }
    if (out.length === 0) {
      out.push(`Dependencia de ejecución coordinada y gestión de enfriamientos clave para ${ownSideLabel || 'el equipo'}.`);
    }
    return Array.from(new Set(out)).slice(0, 4);
  };

  if (knownBlue >= 3 && next.blueTeam.weaknesses.length === 0) {
    next.blueTeam.weaknesses = buildFallbackWeaknesses(valueAB, valueBA, 'Azul');
    issues.push({
      code: 'EMPTY_TEAM_WEAKNESSES',
      severity: 'CRITICAL',
      message: 'blueTeam.weaknesses estaba vacío; poblado desde riesgos y limitaciones verificadas.',
      repaired: true,
    });
  }
  if (knownRed >= 3 && next.redTeam.weaknesses.length === 0) {
    next.redTeam.weaknesses = buildFallbackWeaknesses(valueBA, valueAB, 'Rojo');
    issues.push({
      code: 'EMPTY_TEAM_WEAKNESSES',
      severity: 'CRITICAL',
      message: 'redTeam.weaknesses estaba vacío; poblado desde riesgos y limitaciones verificadas.',
      repaired: true,
    });
  }

  // 3. Soften unconditional guarantees in strengths/synergies/counters
  next.blueTeam.strengths = sanitizeListGuarantees(next.blueTeam.strengths, issues);
  next.redTeam.strengths = sanitizeListGuarantees(next.redTeam.strengths, issues);
  if (next.blueTeam.pairSynergies) {
    next.blueTeam.pairSynergies = next.blueTeam.pairSynergies.map(s => {
      const { sanitized, changed } = sanitizeConditionalGuaranteeText(s.description);
      if (changed) {
        issues.push({
          code: 'UNWARRANTED_GUARANTEE',
          severity: 'WARNING',
          message: `Suavizada garantía absoluta en sinergia ${s.champA}+${s.champB}.`,
          repaired: true,
        });
      }
      return { ...s, description: sanitized };
    });
  }
  if (next.redTeam.pairSynergies) {
    next.redTeam.pairSynergies = next.redTeam.pairSynergies.map(s => {
      const { sanitized, changed } = sanitizeConditionalGuaranteeText(s.description);
      if (changed) {
        issues.push({
          code: 'UNWARRANTED_GUARANTEE',
          severity: 'WARNING',
          message: `Suavizada garantía absoluta en sinergia ${s.champA}+${s.champB}.`,
          repaired: true,
        });
      }
      return { ...s, description: sanitized };
    });
  }

  // 4. Score vs Winner alignment
  if (valueAB) {
    const score = valueAB.compositionValue;
    const expectedWinner: 'BLUE' | 'RED' | undefined =
      score > 52 ? 'BLUE' : score < 48 ? 'RED' : undefined;
    if (expectedWinner && next.winner !== expectedWinner) {
      next.winner = expectedWinner;
      issues.push({
        code: 'SCORE_VERDICT_MISMATCH',
        severity: 'CRITICAL',
        message: `Alineado winner=${expectedWinner} con compositionValue=${score}.`,
        repaired: true,
      });
    }
  }

  const repairedCount = issues.filter(i => i.repaired).length;
  return {
    analysis: next,
    report: {
      passed: issues.filter(i => !i.repaired && i.severity === 'CRITICAL').length === 0,
      issues,
      repairedCount,
    },
  };
}
