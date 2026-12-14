/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import type { CompositionAnalysis, DraftEvaluation } from '../../types';
import type { CompositionValueAnalysis, TeamCompositionParticipant, PlanViability } from '../../utils/compositionValueTypes';
import { DEFAULT_CAPABILITIES, getChampionCapabilities } from '../../utils/championCapabilities';
import { getChampionLaneProfile } from '../../utils/championLaneProfiles';
import { getAbilityMobilityGuardProfile } from '../interactions';

export interface DraftAuditIssue {
  code:
    | 'CONTRADICTORY_FRICTION_CLAIM'
    | 'EMPTY_TEAM_WEAKNESSES'
    | 'COMPLETENESS_TEXT_MISMATCH'
    | 'UNWARRANTED_GUARANTEE'
    | 'SCORE_VERDICT_MISMATCH'
    | 'MECHANICAL_SKILL_CONFLATION'
    | 'DUPLICATE_MECHANICAL_CREDIT'
    | 'CAUSAL_SIEGE_WITHOUT_WAVECLEAR'
    | 'CAUSAL_DISENGAGE_MISMATCH'
    | 'UNRELIABLE_WIN_CONDITION_DEPENDENCY'
    | 'BYPASSED_DEFENSIVE_ADVANTAGE'
    | 'CONTRADICTORY_WIN_CONDITIONS'
    | 'DATA_INSUFFICIENCY';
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

function appendUniqueWeakness(weaknesses: string[], text: string, keywordRx: RegExp, maxItems = 4): boolean {
  if (weaknesses.some(w => keywordRx.test(w))) return false;
  if (weaknesses.length < maxItems) {
    weaknesses.push(text);
  } else {
    weaknesses[maxItems - 1] = text;
  }
  return true;
}

interface TeamCausalSummary {
  size: number;
  unknownCount: number;
  waveclearCount: number;
  rangedWaveclearCount: number;
  pokeCount: number;
  antiDashPeelCount: number;
  hardDisengageCount: number;
  dashEngageOrDiveCount: number;
  nonDashEngageCount: number;
  aaReliantCount: number;
  spellReliantCount: number;
  projectileThreatCount: number;
  diverCount: number;
  antiAAUsers: string[];
  antiDashUsers: string[];
  projectileWallUsers: string[];
  spellShieldUsers: string[];
}

function summarizeTeamCausalProfile(team?: TeamCompositionParticipant[]): TeamCausalSummary | null {
  if (!team || team.length === 0) return null;
  const s: TeamCausalSummary = {
    size: team.length,
    unknownCount: 0,
    waveclearCount: 0,
    rangedWaveclearCount: 0,
    pokeCount: 0,
    antiDashPeelCount: 0,
    hardDisengageCount: 0,
    dashEngageOrDiveCount: 0,
    nonDashEngageCount: 0,
    aaReliantCount: 0,
    spellReliantCount: 0,
    projectileThreatCount: 0,
    diverCount: 0,
    antiAAUsers: [],
    antiDashUsers: [],
    projectileWallUsers: [],
    spellShieldUsers: [],
  };

  for (const p of team) {
    const cap = getChampionCapabilities(p.championId);
    const lane = getChampionLaneProfile(p.championId);
    if (cap === DEFAULT_CAPABILITIES || !lane || lane.profileStatus === 'UNKNOWN') {
      s.unknownCount++;
    }
    if (lane?.waveclear === 'HIGH' || lane?.waveclear === 'VERY_HIGH' || lane?.lanePriority === 'HIGH' || lane?.lanePriority === 'VERY_HIGH') {
      s.waveclearCount++;
      if (!cap.isMelee) s.rangedWaveclearCount++;
    }
    if (!cap.isMelee && (cap.attackRange >= 575 || lane?.poke === 'HIGH' || lane?.poke === 'VERY_HIGH')) {
      s.pokeCount++;
    }
    if (cap.crowdControl.createsAntiDashZone || cap.crowdControl.hasGrounding) {
      s.antiDashPeelCount++;
      s.antiDashUsers.push(p.championId);
    }
    if (cap.crowdControl.hasDisengagePeel || cap.defensive.hasAllyRescue) {
      s.hardDisengageCount++;
    }
    const isDiver =
      (cap.mobility.dashIntensity === 'HIGH' || cap.mobility.hasBlinks || cap.defensive.hasUntargetability) &&
      !cap.utility.inflatedResistancesTank &&
      p.role !== 'SUPPORT';
    if (isDiver) s.diverCount++;

    const isInitiator =
      cap.offensive.hasAOEInitiation ||
      cap.crowdControl.hasHook ||
      (cap.crowdControl.hasPointAndClickCC && (cap.mobility.hasDashes || cap.mobility.hasLinearCharge)) ||
      (cap.crowdControl.hasKnockup && (cap.mobility.hasDashes || cap.mobility.hasLinearCharge));

    if (isDiver || isInitiator) {
      const mobGuard = getAbilityMobilityGuardProfile(p.championId);
      const bypassesAntiDash =
        cap.mobility.hasBlinks ||
        mobGuard.hasAllDashesUnstoppable ||
        mobGuard.hasSustainedCCImmunity ||
        cap.crowdControl.hasHook ||
        (!cap.mobility.hasDashes && !cap.mobility.hasLinearCharge);
      if (bypassesAntiDash) {
        s.nonDashEngageCount++;
      } else {
        s.dashEngageOrDiveCount++;
      }
    }

    if (cap.offensive.isAutoAttackReliant) {
      s.aaReliantCount++;
    } else {
      s.spellReliantCount++;
    }

    if (!cap.isMelee && (cap.offensive.hasMajorProjectileUlt || cap.attackRange >= 550 || lane?.poke === 'HIGH' || lane?.poke === 'VERY_HIGH')) {
      s.projectileThreatCount++;
    }

    if (cap.defensive.hasBasicAttackImmunity) s.antiAAUsers.push(p.championId);
    if (cap.defensive.hasProjectileWall) s.projectileWallUsers.push(p.championId);
    if (cap.defensive.hasSpellShield) s.spellShieldUsers.push(p.championId);
  }
  return s;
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

  // 5. Missing/unknown profile honesty check for selected pick
  const selectedId = next.evidencePackage?.selectedChampion?.championId;
  if (selectedId) {
    const cap = getChampionCapabilities(selectedId);
    const lane = getChampionLaneProfile(selectedId);
    if (cap === DEFAULT_CAPABILITIES || !lane || lane.profileStatus === 'UNKNOWN') {
      issues.push({
        code: 'DATA_INSUFFICIENCY',
        severity: 'WARNING',
        message: `El campeón ${selectedId} carece de perfil completo de capacidades o línea; las proyecciones dependen de heurística base.`,
        repaired: false,
      });
    }
  }

  // 6. Causal bypassed defensive check on individual pick evidence
  const enemyRevealed = next.evidencePackage?.draftContext?.enemyRevealedPicks || [];
  if (selectedId && enemyRevealed.length >= 2) {
    const pickCap = getChampionCapabilities(selectedId);
    const enemyParticipants: TeamCompositionParticipant[] = enemyRevealed.map(e => ({
      championId: e.championId,
      role: (e.role || 'MID') as TeamCompositionParticipant['role'],
    }));
    const enemyStats = summarizeTeamCausalProfile(enemyParticipants);
    if (enemyStats) {
      if (
        pickCap.defensive.hasBasicAttackImmunity &&
        enemyStats.aaReliantCount === 0 &&
        enemyStats.spellReliantCount >= 2 &&
        next.pros.some(p => /ataques?\s+básic|anti-?aa|mitigación/i.test(p))
      ) {
        const repaired = appendUniqueWeakness(
          next.cons,
          'La inmunidad a ataques básicos tiene impacto limitado frente a un núcleo rival dominado por daño de habilidades.',
          /ataques?\s+básic|habilidades/i
        );
        issues.push({
          code: 'BYPASSED_DEFENSIVE_ADVANTAGE',
          severity: 'WARNING',
          message: `Ventaja anti-AA atribuida a ${selectedId} frente a rivales sin amenazas dependientes de básicos.`,
          repaired,
        });
      }
      if (
        (pickCap.crowdControl.createsAntiDashZone || pickCap.crowdControl.hasGrounding) &&
        enemyStats.dashEngageOrDiveCount === 0 &&
        enemyStats.nonDashEngageCount >= 1 &&
        next.pros.some(p => /anti-?dash|anclaje|desplazamiento/i.test(p))
      ) {
        const repaired = appendUniqueWeakness(
          next.cons,
          'El perímetro anti-dash no interrumpe iniciaciones rivales basadas en teletransportes, ganchos o inmunidad a control.',
          /anti-?dash|teletransporte|inmunidad|gancho/i
        );
        issues.push({
          code: 'BYPASSED_DEFENSIVE_ADVANTAGE',
          severity: 'WARNING',
          message: `Control anti-dash de ${selectedId} evadido por herramientas rivales que no dependen de dash.`,
          repaired,
        });
      }
    }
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
 * non-empty weaknesses, score-winner coherence, non-guaranteed claims, AND
 * causal/strategic consistency across win conditions, defenses, and data coverage.
 */
export function auditCompositionAnalysis(
  analysis: CompositionAnalysis,
  valueAB?: CompositionValueAnalysis,
  valueBA?: CompositionValueAnalysis,
  teams?: { blue: TeamCompositionParticipant[]; red: TeamCompositionParticipant[] }
): { analysis: CompositionAnalysis; report: DraftAuditReport } {
  const issues: DraftAuditIssue[] = [];
  const next: CompositionAnalysis = {
    ...analysis,
    blueWinConditions: analysis.blueWinConditions ? [...analysis.blueWinConditions] : [],
    redWinConditions: analysis.redWinConditions ? [...analysis.redWinConditions] : [],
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
  const knownBlue = valueAB?.draftCompleteness?.knownPicks ?? teams?.blue.length ?? 0;
  const knownRed = valueAB?.draftCompleteness?.knownEnemyPicks ?? teams?.red.length ?? 0;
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

  // 3. Soften unconditional guarantees in strengths/synergies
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

  // 5. CAUSAL & STRATEGIC SELF-AUDIT
  const blueStats = summarizeTeamCausalProfile(teams?.blue);
  const redStats = summarizeTeamCausalProfile(teams?.red);

  const auditSideCausality = (
    sideLabel: 'Azul' | 'Rojo',
    teamBlock: CompositionAnalysis['blueTeam'],
    winCons: string[],
    ownStats: TeamCausalSummary | null,
    oppStats: TeamCausalSummary | null,
    ownValue?: CompositionValueAnalysis
  ): string[] => {
    let nextWinCons = [...winCons];
    const detailedPlans: PlanViability[] = ownValue?.detailedPlans || [];
    const traces = ownValue?.trace || [];
    const acceptedPositiveTraces = traces.filter(t => t.accepted && t.netShift > 0);

    // 5a. Siege claimed without waveclear / wave priority
    const claimsPokeSiege =
      nextWinCons.includes('POKE_SIEGE') || /asedio|poke/i.test(teamBlock.archetype || '');
    const planPoke = detailedPlans.find(p => p.winCondition === 'POKE_SIEGE');
    const lacksWaveclear =
      (ownStats !== null && ownStats.size >= 3 && ownStats.waveclearCount === 0) ||
      Boolean(planPoke?.limitations?.some(l => /limpieza de oleadas/i.test(l)));

    if (claimsPokeSiege && lacksWaveclear) {
      const removed = nextWinCons.includes('POKE_SIEGE');
      if (removed) {
        nextWinCons = nextWinCons.filter(w => w !== 'POKE_SIEGE');
        if (nextWinCons.length === 0) {
          const fallbackPlan = detailedPlans.find(p => p.winCondition !== 'POKE_SIEGE' && p.realizable)?.winCondition;
          if (fallbackPlan) nextWinCons.push(fallbackPlan);
        }
      }
      const repairedWeak = appendUniqueWeakness(
        teamBlock.weaknesses,
        `Asedio incompleto (${sideLabel}): falta limpieza fiable de oleadas para empujar súbditos bajo torre rival y sostener el desgaste.`,
        /limpieza.*olead|asedio incompleto/i
      );
      issues.push({
        code: 'CAUSAL_SIEGE_WITHOUT_WAVECLEAR',
        severity: removed ? 'CRITICAL' : 'WARNING',
        message: `${sideLabel} reclamaba POKE_SIEGE sin herramientas de limpieza de oleadas para habilitar el asedio.`,
        repaired: removed || repairedWeak,
      });
    }

    // 5b. Disengage claimed when tools cannot stop actual enemy threats
    const claimsDisengage =
      nextWinCons.includes('ANTI_DIVE_PEEL') ||
      nextWinCons.includes('DISENGAGE_COUNTER_ENGAGE') ||
      teamBlock.strengths.some(s => /desenganche|anti-?dash|contrainiciación/i.test(s));

    if (claimsDisengage && ownStats && oppStats && oppStats.size >= 2) {
      const reliesOnlyOnAntiDash = ownStats.antiDashPeelCount > 0 && ownStats.hardDisengageCount === 0;
      const enemyBypassesAntiDash = oppStats.dashEngageOrDiveCount === 0 && (oppStats.nonDashEngageCount > 0 || oppStats.pokeCount >= 2);
      const overloadedSinglePeel =
        oppStats.dashEngageOrDiveCount + oppStats.nonDashEngageCount >= 2 &&
        ownStats.hardDisengageCount + ownStats.antiDashPeelCount <= 1;

      if (reliesOnlyOnAntiDash && enemyBypassesAntiDash) {
        const prevLen = nextWinCons.length;
        nextWinCons = nextWinCons.filter(w => w !== 'ANTI_DIVE_PEEL' && w !== 'DISENGAGE_COUNTER_ENGAGE');
        if (nextWinCons.length === 0) {
          const alt = detailedPlans.find(p => p.winCondition !== 'ANTI_DIVE_PEEL' && p.winCondition !== 'DISENGAGE_COUNTER_ENGAGE' && p.realizable)?.winCondition;
          if (alt) nextWinCons.push(alt);
        }
        const repairedWeak = appendUniqueWeakness(
          teamBlock.weaknesses,
          `Desenganche eludido (${sideLabel}): su defensa depende de zonas anti-dash mientras el rival inicia con teletransportes, ganchos, inmunidad o rango.`,
          /desenganche eludido|anti-?dash.*no frena|teletransporte|inmunidad/i
        );
        issues.push({
          code: 'CAUSAL_DISENGAGE_MISMATCH',
          severity: 'CRITICAL',
          message: `${sideLabel} atribuía desenganche sólido basado solo en anti-dash frente a amenazas rivales que no dependen de dashes.`,
          repaired: nextWinCons.length !== prevLen || repairedWeak,
        });
      } else if (overloadedSinglePeel && !teamBlock.weaknesses.some(w => /sobrecarga|múltiples entradas|segundo tiempo|desenganche/i.test(w))) {
        const repairedWeak = appendUniqueWeakness(
          teamBlock.weaknesses,
          `Cobertura defensiva justa (${sideLabel}): una única herramienta de peel puede quedar saturada ante múltiples vectores simultáneos de entrada.`,
          /cobertura defensiva|múltiples|saturad/i
        );
        issues.push({
          code: 'CAUSAL_DISENGAGE_MISMATCH',
          severity: 'WARNING',
          message: `${sideLabel} depende de una sola herramienta de peel ante múltiples amenazas de entrada.`,
          repaired: repairedWeak,
        });
      }
    }

    // 5c. Realizable win condition depending on weak / heavily countered mechanics
    for (const plan of detailedPlans) {
      if (!plan.realizable) continue;
      const isWeakRealizable = plan.status === 'WEAK' || plan.counterEvidence.length >= 2;
      const singlePieceCountered = plan.responsibleChampions.length === 1 && plan.counterEvidence.length >= 1;
      if (isWeakRealizable || singlePieceCountered) {
        let removedWeak = false;
        if (plan.status === 'WEAK' && nextWinCons.includes(plan.winCondition)) {
          const strongerExists = detailedPlans.some(other => other.winCondition !== plan.winCondition && other.realizable && other.status !== 'WEAK');
          if (strongerExists) {
            nextWinCons = nextWinCons.filter(w => w !== plan.winCondition);
            removedWeak = true;
          }
        }
        const reasonSnippet = plan.counterEvidence[0] || plan.limitations[0] || `alta dependencia de ${plan.responsibleChampions.join(', ') || 'una única pieza'}`;
        const repairedWeak = appendUniqueWeakness(
          teamBlock.weaknesses,
          `Condición frágil en ${plan.winCondition}: ${reasonSnippet}`,
          new RegExp(plan.winCondition, 'i')
        );
        issues.push({
          code: 'UNRELIABLE_WIN_CONDITION_DEPENDENCY',
          severity: 'WARNING',
          message: `${sideLabel}: la condición ${plan.winCondition} figura realizable pero depende de mecánica débil o fuertemente contrarrestada.`,
          repaired: removedWeak || repairedWeak,
        });
      }
    }

    // 5d. Defensive advantage attributed when enemy kit bypasses it
    if (ownStats && oppStats && oppStats.size >= 3) {
      const claimsAntiAA =
        ownStats.antiAAUsers.length > 0 &&
        (acceptedPositiveTraces.some(t => /BLOCKED_BASIC_ATTACKS/i.test(t.mechanicalEventId)) ||
          teamBlock.strengths.some(s => /ataques?\s+básic|bloqueo de aa|anti-?aa/i.test(s)));
      if (claimsAntiAA && oppStats.aaReliantCount <= 1 && oppStats.spellReliantCount >= 3) {
        const repairedWeak = appendUniqueWeakness(
          teamBlock.weaknesses,
          `Mitigación parcial (${sideLabel}): la negación de ataques básicos pierde valor porque el grueso rival daña mediante hechizos (${oppStats.spellReliantCount}/5).`,
          /ataques básicos|hechizos/i
        );
        issues.push({
          code: 'BYPASSED_DEFENSIVE_ADVANTAGE',
          severity: 'WARNING',
          message: `${sideLabel}: ventaja defensiva anti-AA frente a un rival predominantemente basado en habilidades.`,
          repaired: repairedWeak,
        });
      }

      const claimsAntiDash =
        ownStats.antiDashUsers.length > 0 &&
        (acceptedPositiveTraces.some(t => /ANTI_DASH_INTERCEPT/i.test(t.mechanicalEventId)) ||
          teamBlock.strengths.some(s => /anti-?dash|corte de desplazamientos/i.test(s)));
      if (claimsAntiDash && oppStats.dashEngageOrDiveCount === 0 && oppStats.nonDashEngageCount >= 2) {
        const repairedWeak = appendUniqueWeakness(
          teamBlock.weaknesses,
          `Zona anti-dash eludible (${sideLabel}): el rival dispone de iniciaciones sin dash (teletransportes/inmunidad/ganchos) que evitan el perímetro.`,
          /anti-?dash eludible|teletransporte|inmunidad/i
        );
        issues.push({
          code: 'BYPASSED_DEFENSIVE_ADVANTAGE',
          severity: 'WARNING',
          message: `${sideLabel}: defensa anti-dash acreditada cuando el rival entra sin depender de dashes.`,
          repaired: repairedWeak,
        });
      }

      const claimsProjectileWall =
        ownStats.projectileWallUsers.length > 0 &&
        teamBlock.strengths.some(s => /muro de proyectiles|bloqueo de proyectiles/i.test(s));
      if (claimsProjectileWall && oppStats.projectileThreatCount <= 1) {
        const repairedWeak = appendUniqueWeakness(
          teamBlock.weaknesses,
          `Muro de proyectiles subutilizado (${sideLabel}): el rival presiona mayormente con daño directo/cuerpo a cuerpo sin proyectiles clave.`,
          /muro de proyectiles/i
        );
        issues.push({
          code: 'BYPASSED_DEFENSIVE_ADVANTAGE',
          severity: 'WARNING',
          message: `${sideLabel}: muro de proyectiles valorado frente a un rival con baja densidad de proyectiles.`,
          repaired: repairedWeak,
        });
      }
    }

    // 5e. Internally contradictory realizable win conditions on the same side
    const hasSplit = nextWinCons.includes('SPLIT_PUSH_PRESSURE');
    const hasGrouped5v5 = nextWinCons.includes('WOMBO_COMBO') || nextWinCons.includes('FRONT_TO_BACK_TEAMFIGHT');
    const hasPoke = nextWinCons.includes('POKE_SIEGE');
    const hasDive = nextWinCons.includes('DIVE_ASSASSINATION');
    const hasProtectCarry = nextWinCons.includes('PROTECT_THE_HYPERCARRY');

    if (hasSplit && hasGrouped5v5 && ownStats && ownStats.rangedWaveclearCount === 0 && ownStats.waveclearCount <= 1) {
      const repairedWeak = appendUniqueWeakness(
        teamBlock.weaknesses,
        `Tensión de ejecución (${sideLabel}): combinar presión lateral (split) y pelea 5v5 sin limpieza segura de oleada arriesga que el núcleo central ceda torres o peleas 4v5.`,
        /tensión de ejecución|split.*5v5|limpieza segura/i
      );
      issues.push({
        code: 'CONTRADICTORY_WIN_CONDITIONS',
        severity: 'WARNING',
        message: `${sideLabel}: coexistencia de SPLIT_PUSH_PRESSURE y plan 5v5 agrupado sin limpieza segura que sostenga el 4v5.`,
        repaired: repairedWeak,
      });
    }

    if (hasPoke && hasDive && ownStats && ownStats.hardDisengageCount === 0) {
      const repairedWeak = appendUniqueWeakness(
        teamBlock.weaknesses,
        `Identidad dividida (${sideLabel}): mezcla asedio a distancia con inmersión sin desenganche para sostener el ritmo de desgaste.`,
        /identidad dividida|asedio.*inmersión/i
      );
      issues.push({
        code: 'CONTRADICTORY_WIN_CONDITIONS',
        severity: 'WARNING',
        message: `${sideLabel}: POKE_SIEGE y DIVE_ASSASSINATION coexisten como realizables sin herramientas de desenganche.`,
        repaired: repairedWeak,
      });
    }

    if (hasProtectCarry && ownStats && ownStats.diverCount >= 2 && ownStats.hardDisengageCount <= 1) {
      const repairedWeak = appendUniqueWeakness(
        teamBlock.weaknesses,
        `Conflicto de recursos (${sideLabel}): exige proteger al carry pero alinea ${ownStats.diverCount} amenazadores de inmersión que dejan desatendida la retaguardia.`,
        /conflicto de recursos|proteger al carry/i
      );
      issues.push({
        code: 'CONTRADICTORY_WIN_CONDITIONS',
        severity: 'WARNING',
        message: `${sideLabel}: PROTECT_THE_HYPERCARRY junto a múltiples divers que compiten por el posicionamiento y dejan el peel corto.`,
        repaired: repairedWeak,
      });
    }

    return nextWinCons;
  };

  next.blueWinConditions = auditSideCausality('Azul', next.blueTeam, next.blueWinConditions || [], blueStats, redStats, valueAB);
  next.redWinConditions = auditSideCausality('Rojo', next.redTeam, next.redWinConditions || [], redStats, blueStats, valueBA);

  // 5e-bis. Balanced/parity verdict contradiction despite asymmetrical plan viability failure
  if (isActually5v5 && next.winner === undefined && valueAB && valueBA) {
    const blueStrongCount = (valueAB.detailedPlans || []).filter(p => p.realizable && (p.status === 'STRONG' || p.status === 'VIABLE')).length;
    const redStrongCount = (valueBA.detailedPlans || []).filter(p => p.realizable && (p.status === 'STRONG' || p.status === 'VIABLE')).length;
    if ((blueStrongCount === 0 && redStrongCount >= 2) || (redStrongCount === 0 && blueStrongCount >= 2)) {
      const advantaged = redStrongCount >= 2 ? 'Rojo' : 'Azul';
      if (next.winningReason && !/asimetría de ejecución/i.test(next.winningReason)) {
        next.winningReason = `${next.winningReason} Asimetría de ejecución: ${advantaged} dispone de múltiples planes viables mientras el rival carece de condiciones de victoria sólidas sin concesiones.`;
      }
      issues.push({
        code: 'CONTRADICTORY_WIN_CONDITIONS',
        severity: 'WARNING',
        message: `Veredicto de paridad numérica (${valueAB.compositionValue} vs ${valueBA.compositionValue}) pese a asimetría severa de planes realizables (${blueStrongCount} Azul vs ${redStrongCount} Rojo).`,
        repaired: true,
      });
    }
  }

  // 5f. Missing or unknown profile data sufficiency notice
  const unknownProfiles = (blueStats?.unknownCount ?? 0) + (redStats?.unknownCount ?? 0);
  if (unknownProfiles > 0 || next.scenarioMatrix?.dataSufficiency === 'LOW') {
    const msg =
      unknownProfiles > 0
        ? `Cobertura parcial de perfiles (${unknownProfiles} campeón(es) sin ficha completa): las conclusiones usan atributos base por defecto.`
        : 'Cobertura de datos reducida en la matriz de escenarios; conclusiones sujetas a confirmación de picks.';
    if (next.overallVerdict && !/cobertura|perfil\(es\)|datos reducid/i.test(next.overallVerdict)) {
      next.overallVerdict = `${next.overallVerdict} (${msg})`;
    }
    issues.push({
      code: 'DATA_INSUFFICIENCY',
      severity: 'WARNING',
      message: msg,
      repaired: true,
    });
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

