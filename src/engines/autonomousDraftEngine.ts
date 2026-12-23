/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * Capa 2 + Capa 3 — Motor Autónomo de Inteligencia de Draft.
 * Funciona 100% determinista y sin conexión a Gemini o APIs externas,
 * operando de manera idéntica en el navegador y en el servidor Node.
 */

import { ladderChampionEdge, ladderRoleTier, ladderRoleField, ladderRoleShare, ladderAvailable, ladderMatchup, ladderChampionStats, ladderPriority, type RoleTier } from '../utils/ladderMeta';
import { proPriority } from '../utils/proMeta';
import {
  Champion,
  DraftState,
  DraftEvaluation,
  CompositionAnalysis,
  Role,
  UserSettings,
  Side,
  BuilderRecommendation,
  DraftScenario,
  DebateResponse,
  DraftLearningSummary,
  DraftDecisionHistoryItem,
  UserBanFeedback,
  DecisionActor,
  DRAFT_ORDER,
} from '../types';
import {
  DraftEvidencePackage,
  AnalysisOrigin,
  computeOverallValue,
  StrategicReasoningSummary,
  DecisionTraceability,
} from '../types/draftEvidence';
import { WIN_CONDITION_LABELS_ES } from './strategicStateEngine';
import { auditDraftEvaluation, auditCompositionAnalysis } from './composition/draftAuditEngine';
import { OFFICIAL_173_CHAMPIONS } from '../utils/officialChampionsData';
import {
  getChampionRoleProfile,
  getChampionRoleProfileWithLadderFlex,
  getRoleViabilityAssessment,
  ALL_ROLES,
  normalizeChampionKey,
} from '../utils/championRoles';
import { getChampionCapabilities } from '../utils/championCapabilities';
import { getChampionLaneProfile } from '../utils/championLaneProfiles';
import { calculateLaneValue } from '../utils/laneValueEngine';
import {
  evaluateCompositionValue,
  WinConditionType,
  TeamCompositionParticipant,
} from '../utils/compositionValueEngine';
import { evaluateAllMechanicalInteractions, MechanicalInteractionResult } from '../utils/mechanicalInteractions';
import { getAbilityMobilityGuardProfile } from './interactions';
import {
  buildDraftEvidencePackage,
  calculateDeterministicBlindPickLaneValue,
} from '../utils/draftEvidenceBuilder';
import {
  buildContextualBanAnalysis,
  evaluateContextualBan,
  buildBoardStateAtTurn,
} from '../utils/banEvaluationEngine';
import {
  CANONICAL_SCENARIO_ARCHETYPES,
  createPristineTacticalScenario,
  ensureScenarioConsistency,
  validateCandidateMatchupExplanation,
} from '../utils/scenarioValidationEngine';
import {
  buildStrategicReasoning,
  buildDecisionTraceability,
} from './strategicReasoningEngine';
import {
  computeTeamStrategicState,
  computePickEvolutionDelta,
} from './strategicStateEngine';
import { resolveSideRoleConstraints } from './decision/draftModel';
import { getPairRelation } from '../utils/relationshipEngine';
import {
  getViableRolesForChampion,
  resolveOptimalTeamRoles,
} from '../utils/dynamicRoleResolver';
import type { SandboxDecisionContext } from '../teamPrep/types';
import { recommendDecision } from './decision/decisionEngine';
import { rankVal } from './decision/decisionHelpers';
import { buildRecommendationScoreBreakdown } from './causalReasons';
import { extractCanonicalBasis } from './causalBasis';
import { getCanonicalChampionIR, isFieldTrue } from './canonical';

const HYPERBOLE_REPLACEMENTS: Array<[RegExp, string]> = [
  [/\bunstoppable\b(?!\s+(?:Force|Onslaught)\b)/gi, 'difícil de interrumpir'],
  [/\bexceptional\b/gi, 'sólido'],
  [/\bfundamentally superior\b/gi, 'estructuralmente favorable'],
  [/\bcompletely negates\b/gi, 'mitiga significativamente'],
  [/\bneutraliza por completo\b/gi, 'reduce la efectividad de'],
  [/\bcritical weakness\b/gi, 'riesgo estructural identificado'],
  [/\bsevere vulnerability\b/gi, 'vulnerabilidad condicional'],
  [/\bunparalleled\b/gi, 'destacado'],
  [/\bwill win\b/gi, 'mantiene ventaja condicional'],
  [/\bguaranteed victory\b/gi, 'condición favorable de victoria'],
  [/\beffortless win\b/gi, 'ejecución directa favorable'],
  [/\bunbeatable\b/gi, 'altamente resiliente'],
];

const ABILITY_CITATION_PATTERN = /\b[A-Z][A-Za-z'!-]+(?:\s+[A-Z][A-Za-z'!-]+)*\s*(?:\[[PQWER]\]|\([PQWER]\))/g;

export function sanitizeCompetitiveProse(txt: string, allowUnstoppable = false): string {
  if (typeof txt !== 'string') return txt;
  const protectedTokens: string[] = [];
  let out = txt.replace(ABILITY_CITATION_PATTERN, match => {
    const idx = protectedTokens.push(match) - 1;
    return `__ABILITY_NAME_${idx}__`;
  });
  for (const [pattern, replacement] of HYPERBOLE_REPLACEMENTS) {
    if (allowUnstoppable && pattern.source.includes('unstoppable')) continue;
    out = out.replace(pattern, replacement);
  }
  if (protectedTokens.length > 0) {
    out = out.replace(/__ABILITY_NAME_(\d+)__/g, (_, i) => protectedTokens[Number(i)] || '');
  }
  return out.trim();
}

function resolveChampList(allChampions?: Champion[]): Champion[] {
  return allChampions && allChampions.length > 0 ? allChampions : OFFICIAL_173_CHAMPIONS;
}

function findChamp(idOrName: string, roster: Champion[]): Champion | undefined {
  const lower = idOrName.toLowerCase();
  return (
    roster.find(c => c.id.toLowerCase() === lower || c.name.toLowerCase() === lower) ||
    OFFICIAL_173_CHAMPIONS.find(c => c.id.toLowerCase() === lower || c.name.toLowerCase() === lower)
  );
}

const COMP_VERDICT_LABELS_ES: Record<string, string> = {
  EXTREMELY_DISADVANTAGED: 'muy desfavorable',
  DISADVANTAGED: 'desfavorable',
  SLIGHTLY_DISADVANTAGED: 'levemente desfavorable',
  NEUTRAL: 'equilibrada',
  SLIGHTLY_FAVORED: 'levemente favorable',
  FAVORED: 'favorable',
  EXTREMELY_FAVORED: 'muy favorable',
};

const LANE_VERDICT_LABELS_ES: Record<string, string> = {
  FAVORABLE: 'favorable',
  SLIGHTLY_FAVORABLE: 'levemente favorable',
  NEUTRAL: 'neutra',
  SLIGHTLY_UNFAVORABLE: 'levemente desfavorable',
  UNFAVORABLE: 'desfavorable',
};

const WIN_STATE_LABELS_ES: Record<string, string> = {
  UNRESOLVED: 'en definición',
  NO_WAR_CONDITION_YET: 'en definición',
  WEAK_WIN_CONDITION: 'incipiente',
  CLEAR_WIN_CONDITION: 'consolidada',
};

const VIABILITY_TIER_LABELS_ES: Record<string, string> = {
  PRIMARY_STANDARD: 'Posición estándar focalizada',
  PRIMARY_ROLE: 'Rol principal',
  VIABLE_FLEX: 'Flex viable',
  SITUATIONAL_FLEX: 'Flex situacional',
  SECONDARY_FLEX: 'Flex secundario',
  OFF_META_PLAYABLE: 'Off-meta jugable',
  STRUCTURALLY_COSTLY: 'Estructuralmente costoso',
  NON_VIABLE: 'No viable',
};

function formatWinConEs(wc?: string | null): string {
  if (!wc) return 'plan por definir';
  return WIN_CONDITION_LABELS_ES[wc as WinConditionType] || wc;
}

function toClauseFragment(s: string, asInfinitive = false): string {
  const cleaned = (s || '').trim().replace(/\.+$/, '');
  if (!cleaned) return '';
  let lowered = /^[A-ZÁÉÍÓÚ]{2,}/.test(cleaned)
    ? cleaned
    : cleaned.charAt(0).toLowerCase() + cleaned.slice(1);
  if (asInfinitive) {
    lowered = lowered
      .replace(/^cede\b/, 'ceder')
      .replace(/^sacrifica\b/, 'sacrificar')
      .replace(/^pierde\b/, 'perder')
      .replace(/^expone\b/, 'exponer')
      .replace(/^reduce\b/, 'reducir')
      .replace(/^asume\b/, 'asumir')
      .replace(/^depende\b/, 'depender')
      .replace(/^cambia\b/, 'cambiar')
      .replace(/^ajusta\b/, 'ajustar')
      .replace(/^varía\b/, 'variar')
      .replace(/^refuerza\b/, 'reforzar')
      .replace(/^aporta\b/, 'aportar')
      .replace(/^ofrece\b/, 'ofrecer')
      .replace(/^aplica\b/, 'aplicar')
      .replace(/^mantiene\b/, 'mantener')
      .replace(/^deja\b/, 'dejar')
      .replace(/^prioriza\b/, 'priorizar')
      .replace(/^desplaza\b/, 'desplazar')
      .replace(/^genera\b/, 'generar')
      .replace(/^pasa\b/, 'pasar')
      .replace(/^compromete\b/, 'comprometer')
      .replace(/^exige\b/, 'exigir')
      .replace(/^requiere\b/, 'requerir')
      .replace(/^carece\b/, 'carecer')
      .replace(/^limita\b/, 'limitar')
      .replace(/^fija\b/, 'fijar')
      .replace(/^suma\b/, 'sumar')
      .replace(/^compensa\b/, 'compensar');
    if (/^(menor|pérdida|ausencia|falta|bajo|baja|perfil|coste|riesgo|déficit)\b/i.test(lowered)) {
      lowered = `asumir ${lowered}`;
    } else if (/^(valor|mayor|alta|flexibilidad|estabilidad|daño|alcance|control|presión|durabilidad|iniciación|limpieza|presencia|potencial|movilidad|ventaja|capacidad|seguridad|impacto|escalado|sinergia|cobertura|amenaza)\b/i.test(lowered)) {
      lowered = `aportar ${lowered}`;
    }
  } else if (
    /^(valor|mayor|alta|flexibilidad|estabilidad|daño|alcance|control|presión|durabilidad|iniciación|limpieza|presencia|potencial|movilidad|perfil|ventaja|capacidad|seguridad|impacto|escalado|sinergia|cobertura|amenaza)\b/i.test(
      lowered
    )
  ) {
    lowered = `aporta ${lowered}`;
  }
  return lowered;
}

/**
 * 1. EVALUACIÓN AUTÓNOMA DE PICK (Capa 2 + Capa 3 + Trazabilidad)
 */
export function evaluateDraftDeterministic(
  state: DraftState,
  selectedChamp: string,
  role: Role,
  goal: string,
  allChampions?: Champion[],
  settings?: UserSettings
): DraftEvaluation {
  if (typeof goal === 'string' && goal.length > 500) {
    return {
      score: 0,
      isUnavailable: true,
      explanation: `[Validación de Objetivo] El objetivo estratégico supera el límite permitido de 500 caracteres (longitud actual: ${goal.length}). Reduce la longitud del objetivo para continuar.`,
      pros: [],
      cons: ['El objetivo configurado excede los 500 caracteres'],
      alternativeSuggestions: [],
      tacticalTips: ['Reduce la longitud del objetivo a menos de 500 caracteres antes de evaluar.'],
      analysisOrigin: 'INTERNAL_ENGINE',
    };
  }

  const effectiveChampions = resolveChampList(allChampions);
  const rawPkg = buildDraftEvidencePackage(
    state,
    selectedChamp,
    role,
    effectiveChampions,
    goal,
    settings
  );

  const strategicReasoning: StrategicReasoningSummary = buildStrategicReasoning(rawPkg, goal);
  const decisionTrace: DecisionTraceability = buildDecisionTraceability(rawPkg);
  const origin: AnalysisOrigin = 'INTERNAL_ENGINE';

  const pkg: DraftEvidencePackage = {
    ...rawPkg,
    strategicReasoning,
    decisionTrace,
    analysisOrigin: origin,
  };

  const lane = pkg.scoreAuthority.engineLaneValue;
  const comp = pkg.scoreAuthority.engineCompositionValue;
  const overall = computeOverallValue(lane, comp);

  const mobGuard = getAbilityMobilityGuardProfile(selectedChamp);
  const allowUnstoppable = Boolean(mobGuard.hasUnstoppableDash || mobGuard.hasSustainedCCImmunity);
  const bestAlt = pkg.evaluatedAlternatives.find(a => a.isClearlySuperior) || pkg.evaluatedAlternatives[0];
  const champContrib =
    pkg.damageContribution?.championContribution.damageDescription ||
    `${pkg.selectedChampion.championName} aporta su perfil base de daño.`;
  const compContrib = pkg.damageContribution?.compositionContribution.summary || '';
  const isPartial = Boolean(
    pkg.compositionEvidence.draftCompleteness && !pkg.compositionEvidence.draftCompleteness.isDraftComplete
  );
  const knownCount = pkg.compositionEvidence.draftCompleteness?.knownPicks ?? 1;
  const hasUnconfirmedEnemies = pkg.draftContext.enemyRevealedPicks.some(p => !p.isRoleConfirmed || !p.role);
  const primaryWinConEs = formatWinConEs(pkg.compositionEvidence.primaryWinCondition);
  const winConStateEs = WIN_STATE_LABELS_ES[pkg.compositionEvidence.winConditionState || 'UNRESOLVED'] || 'en definición';
  const compVerdictEs = COMP_VERDICT_LABELS_ES[pkg.compositionEvidence.verdict] || pkg.compositionEvidence.verdict;
  const laneVerdictEs = LANE_VERDICT_LABELS_ES[pkg.laneEvidence.verdict] || pkg.laneEvidence.verdict;

  const laneAnalysis = sanitizeCompetitiveProse(pkg.laneEvidence.matchupExplanation, allowUnstoppable);

  const compHeader = !isPartial
    ? 'Composición completa'
    : knownCount >= 5
    ? 'Composición aliada completa (5/5, con selecciones rivales aún pendientes)'
    : `Draft parcial (${knownCount}/5 aliados)`;

  const compAnalysis = sanitizeCompetitiveProse(
    isPartial
      ? `${compHeader}: ${champContrib} ${compContrib} Condición de victoria ${winConStateEs}: ${primaryWinConEs}.`
      : `${compHeader}: ${champContrib} ${compContrib} Plan principal: ${primaryWinConEs} (${compVerdictEs}).`,
    allowUnstoppable
  );

  const altCompare = bestAlt
    ? ` Alternativa comparativa: ${bestAlt.championName} (${bestAlt.overallScore}/100), que ${toClauseFragment(bestAlt.improves?.[0] || 'ofrece otro perfil')} a costa de ${toClauseFragment(bestAlt.sacrifices?.[0] || 'distinto enfoque', true)}.`
    : '';

  const confNote = pkg.confidence
    ? ` Confianza epistémica: ${pkg.confidence.level} (${pkg.confidence.score}%).`
    : '';

  const blindPickLabel = hasUnconfirmedEnemies ? 'Estabilidad provisional' : 'Desglose blind pick';
  const viabilityTierEs = pkg.laneEvidence.blindPickBreakdown
    ? VIABILITY_TIER_LABELS_ES[pkg.laneEvidence.blindPickBreakdown.viabilityTier] || pkg.laneEvidence.blindPickBreakdown.viabilityTier
    : '';
  const blindPickNote = pkg.laneEvidence.blindPickBreakdown
    ? ` ${blindPickLabel} — Seguridad individual: ${pkg.laneEvidence.blindPickBreakdown.individualSafety}/100, Viabilidad en ${role}: ${pkg.laneEvidence.blindPickBreakdown.roleViabilityScore}/100 (${viabilityTierEs}).`
    : '';

  const pros = Array.from(
    new Set([
      ...pkg.compositionEvidence.strategicAdvantages.slice(0, 2),
      ...pkg.laneEvidence.advantages.slice(0, 2),
      strategicReasoning.problemSolved,
    ].filter(Boolean))
  )
    .slice(0, 4)
    .map(s => sanitizeCompetitiveProse(s, allowUnstoppable));

  const cons = Array.from(
    new Set([
      ...pkg.compositionEvidence.strategicDisadvantages.slice(0, 2),
      ...pkg.laneEvidence.disadvantages.slice(0, 2),
      strategicReasoning.problemCreated,
    ].filter(Boolean))
  )
    .slice(0, 4)
    .map(s => sanitizeCompetitiveProse(s, allowUnstoppable));

  const tacticalTips = Array.from(
    new Set([
      ...pkg.laneEvidence.counterplay.slice(0, 2),
      ...strategicReasoning.nextPickPriorities.slice(0, 2),
      ...strategicReasoning.functioningConditions.slice(0, 1),
    ].filter(Boolean))
  )
    .slice(0, 3)
    .map(s => sanitizeCompetitiveProse(s, allowUnstoppable));

  const verdict: 'EXCELLENT' | 'SOLID' | 'RISKY' | 'BLUNDER' =
    overall >= 85 ? 'EXCELLENT' : overall >= 70 ? 'SOLID' : overall >= 50 ? 'RISKY' : 'BLUNDER';

  const structuralGap =
    pkg.laneEvidence.blindPickBreakdown?.viabilityTier === 'STRUCTURALLY_COSTLY' ||
    pkg.laneEvidence.blindPickBreakdown?.viabilityTier === 'OFF_META_PLAYABLE'
      ? pkg.laneEvidence.blindPickBreakdown.structuralCost
      : undefined;

  const rawEvaluation: DraftEvaluation = {
    score: overall,
    overallValue: overall,
    laneValue: lane,
    compositionValue: comp,
    isUnavailable: false,
    laneAnalysis,
    compositionAnalysis: compAnalysis,
    overallAnalysis: sanitizeCompetitiveProse(
      `${pkg.selectedChampion.championName} (${role}) obtiene ${lane}/100 en línea (${laneVerdictEs}) y ${comp}/100 en composición (${compVerdictEs}), con Valor Global ${overall}/100.${confNote}${blindPickNote}${altCompare}`,
      allowUnstoppable
    ),
    explanation: sanitizeCompetitiveProse(
      `${strategicReasoning.problemSolved} Coste / fricción principal: ${strategicReasoning.problemCreated} Síntesis: ${strategicReasoning.tradeOffSummary}`,
      allowUnstoppable
    ),
    pros: pros.length > 0 ? pros : ['Aporte estructural coherente con los picks actualmente revelados.'],
    cons: cons.length > 0 ? cons : ['Sujeto a ajustes tácticos según las respuestas restantes del draft.'],
    alternativeSuggestions: pkg.evaluatedAlternatives.map(a => a.championId),
    tacticalTips:
      tacticalTips.length > 0
        ? tacticalTips
        : ['Ajustar control de visión y rotaciones a los picos de poder confirmados.'],
    insight: {
      verdict,
      keyReason: sanitizeCompetitiveProse(
        `${strategicReasoning.problemSolved} ${strategicReasoning.tradeOffSummary}`,
        allowUnstoppable
      ),
      whatYouSawRight: sanitizeCompetitiveProse(
        pkg.laneEvidence.advantages[0] ||
          pkg.compositionEvidence.confirmedAspects?.[0] ||
          strategicReasoning.problemSolved,
        allowUnstoppable
      ),
      whatYouMissed: sanitizeCompetitiveProse(
        structuralGap ||
          pkg.laneEvidence.disadvantages[0] ||
          strategicReasoning.problemCreated ||
          pkg.compositionEvidence.strategicDisadvantages[0] ||
          pkg.compositionEvidence.conditionalRisks?.[0] ||
          'Dependencia de las elecciones restantes para consolidar el 5v5.',
        allowUnstoppable
      ),
      betterAlternative: bestAlt
        ? {
            championId: bestAlt.championId,
            reason: sanitizeCompetitiveProse(
              `${bestAlt.improves?.[0] || bestAlt.strategicDifferences[0] || 'Perfil alternativo viable'} (${bestAlt.overallScore}/100).`,
              allowUnstoppable
            ),
            isClearlySuperior: bestAlt.isClearlySuperior,
          }
        : null,
      strategicConcept: isPartial
        ? 'Lectura de Draft Parcial y Trazabilidad Causal'
        : 'Coherencia Línea-Composición y Economía de Roles',
    },
    evidencePackage: pkg,
    confidence: pkg.confidence,
    analysisOrigin: origin,
    strategicReasoning,
    decisionTrace,
    blindPickBreakdown: pkg.laneEvidence.blindPickBreakdown,
    teamStrategicState: pkg.teamStrategicState,
    pickEvolutionDelta: pkg.pickEvolutionDelta,
    scenarioMatrix: pkg.scenarioMatrix,
    coachingPlan: pkg.coachingPlan,
  };

  const audited = auditDraftEvaluation(rawEvaluation, {
    isDraftComplete: Boolean(pkg.compositionEvidence.draftCompleteness?.isDraftComplete),
    enemyKnownCount: pkg.draftContext.enemyRevealedPicks.length,
  });

  return {
    ...audited.evaluation,
    auditReport: audited.report,
    evidencePackage: {
      ...pkg,
      auditReport: audited.report,
    },
  };
}

/**
 * 2. EVALUACIÓN AUTÓNOMA DE BAN
 */
export function evaluateBanDeterministic(
  state: DraftState,
  bannedChamp: string,
  allChampions?: Champion[],
  settings?: UserSettings
): DraftEvaluation {
  const effectiveChampions = resolveChampList(allChampions);
  const currentTurn = DRAFT_ORDER[state.turnIndex];
  const playerSide = currentTurn?.side || state.playerSide || 'BLUE';

  const { feedback: banEvidence, details: banDetails } = buildContextualBanAnalysis({
    bannedChampId: bannedChamp,
    turnIndex: state.turnIndex,
    banningSide: playerSide,
    playerSide,
    stateAtBanTime: state,
    allChampions: effectiveChampions,
    comfortTargets: settings?.autoBanChampions || [],
  });

  const takenNames = new Set<string>();
  (state.bluePicks || []).forEach(p => { if (p?.championId) takenNames.add(p.championId.toLowerCase()); });
  (state.redPicks || []).forEach(p => { if (p?.championId) takenNames.add(p.championId.toLowerCase()); });
  (state.blueBans || []).forEach(b => { if (b) takenNames.add(b.toLowerCase()); });
  (state.redBans || []).forEach(b => { if (b) takenNames.add(b.toLowerCase()); });
  (state.fearlessLockedIds || []).forEach(f => { if (f) takenNames.add(f.toLowerCase()); });
  if (bannedChamp) takenNames.add(bannedChamp.toLowerCase());

  const enemySide: Side = playerSide === 'BLUE' ? 'RED' : 'BLUE';
  const enemyPicks = (enemySide === 'BLUE' ? state.bluePicks : state.redPicks) || [];
  const allyPicks = (playerSide === 'BLUE' ? state.bluePicks : state.redPicks) || [];
  const enemyLockedRoles = new Set<Role>(
    enemyPicks.filter(p => Boolean(p?.championId) && p.isAssigned !== false && p.role).map(p => p.role!)
  );
  const enemyOpenRoles: Role[] =
    enemyPicks.filter(p => Boolean(p?.championId)).length >= 5
      ? []
      : ALL_ROLES.filter(r => !enemyLockedRoles.has(r));

  const bannedObj = findChamp(bannedChamp, effectiveChampions);
  const bannedRoles = getViableRolesForChampion(bannedObj?.id || bannedChamp, bannedObj?.tags);
  const openEnemyRolesForBanned =
    banDetails.enemyRolesExplicitlyConfirmed && enemyOpenRoles.length > 0
      ? bannedRoles.filter(r => enemyOpenRoles.includes(r))
      : bannedRoles;

  const champBanImpact = (c: Champion): number => {
    const r = getChampionRoleProfile(c.id, c.tags);
    const lp = getChampionLaneProfile(c.id);
    const cap = getChampionCapabilities(c.id);
    const pr = proPriority(c.id) ?? ladderPriority(c.id);
    const metaPart = pr !== null ? pr * 0.45 : 20;
    const structPart =
      (r.isFlex ? 16 : 0) +
      (lp?.lanePriority === 'VERY_HIGH' ? 16 : lp?.lanePriority === 'HIGH' ? 10 : 0) +
      (lp?.earlyPressure === 'VERY_HIGH' ? 8 : 0) +
      (cap.offensive?.hasAOEInitiation ? 6 : 0) +
      (cap.crowdControl?.createsAntiDashZone || cap.crowdControl?.hasGrounding ? 6 : 0);
    return metaPart + structPart;
  };

  const openPeersAll = effectiveChampions.filter(
    c => !takenNames.has(c.id.toLowerCase()) && !takenNames.has(c.name.toLowerCase())
  );
  const bannedPrimaryRole = getChampionRoleProfile(bannedObj?.id || bannedChamp, bannedObj?.tags).primaryRole;
  const sameRolePeers = openPeersAll
    .filter(c => {
      const roles = getViableRolesForChampion(c.id, c.tags);
      const targetSet = openEnemyRolesForBanned.length > 0 ? openEnemyRolesForBanned : bannedRoles;
      return roles.some(r => targetSet.includes(r));
    })
    .map(c => {
      const r = getChampionRoleProfile(c.id, c.tags);
      const primaryBonus = r.primaryRole === bannedPrimaryRole ? 18 : 0;
      return { champ: c, impact: champBanImpact(c) + primaryBonus };
    })
    .sort((a, b) => b.impact - a.impact);

  const bannedImpact = bannedObj ? champBanImpact(bannedObj) : 35;
  const topSameRolePeerImpact = sameRolePeers[0]?.impact ? Math.max(0, sameRolePeers[0].impact - 12) : bannedImpact;
  const replacementGap = Math.max(-15, Math.min(18, bannedImpact - topSameRolePeerImpact));

  // Para DIRECT_THREAT: verificar cuántos pares abiertos en roles vacantes del rival también counterean al aliado
  let openCounterPeersCount = 0;
  if (banEvidence.classification === 'DIRECT_THREAT' && allyPicks.some(p => p.championId)) {
    const lockedAllies = allyPicks
      .map(p => (p.championId ? findChamp(p.championId, effectiveChampions) : null))
      .filter((c): c is Champion => Boolean(c));
    for (const peer of sameRolePeers.slice(0, 12)) {
      const hasUncondCounter = lockedAllies.some(ally =>
        evaluateAllMechanicalInteractions(peer.champ, ally, { relationshipType: 'ENEMY' }).some(
          rel =>
            rel.advantagedChampId?.toLowerCase() === peer.champ.id.toLowerCase() &&
            rel.intensity >= 3 &&
            !rel.isConditional &&
            rel.strategicWeight !== 'LOW' &&
            rel.strategicWeight !== 'SITUATIONAL' &&
            rel.directness !== 'INDIRECT'
        )
      );
      if (hasUncondCounter) openCounterPeersCount++;
    }
  }

  const gapAdj = replacementGap >= 6 ? 6 : replacementGap >= 2 ? 3 : replacementGap <= -4 ? -5 : replacementGap <= 0 ? -3 : 0;
  const uniquenessAdj =
    banEvidence.classification === 'DIRECT_THREAT'
      ? openCounterPeersCount <= 1
        ? 4
        : openCounterPeersCount >= 3
        ? -4
        : 0
      : 0;
  const focusCoverageAdj = openEnemyRolesForBanned.length >= 2 ? 2 : openEnemyRolesForBanned.length === 0 ? -6 : 0;

  const rawBase =
    banEvidence.classification === 'DIRECT_THREAT'
      ? 79 + gapAdj + uniquenessAdj
      : banEvidence.classification === 'SYNERGY_DENIAL'
      ? 78 + gapAdj + (openEnemyRolesForBanned.length >= 2 ? 2 : 0)
      : banEvidence.classification === 'PREVENTIVE' && banEvidence.efficiency === 'EFFICIENT'
      ? 74 + Math.max(-4, Math.min(6, gapAdj)) + focusCoverageAdj
      : banEvidence.classification === 'PREVENTIVE'
      ? 63 + Math.max(-4, Math.min(4, gapAdj))
      : banEvidence.classification === 'COMFORT_EXCLUSION'
      ? 56 + Math.max(-3, Math.min(3, gapAdj))
      : banEvidence.efficiency === 'NEUTRAL'
      ? 50 + Math.max(-4, Math.min(3, gapAdj))
      : 34;

  const baseScore = Math.max(25, Math.min(92, Math.round(rawBase)));

  const altPeers = banDetails.contextualAlternatives.length > 0
    ? banDetails.contextualAlternatives
    : openPeersAll
        .map(c => ({ id: c.id, sc: champBanImpact(c) }))
        .sort((a, b) => b.sc - a.sc)
        .slice(0, 3)
        .map(a => a.id);

  const verdict: 'EXCELLENT' | 'SOLID' | 'RISKY' | 'BLUNDER' =
    baseScore >= 85 ? 'EXCELLENT' : baseScore >= 70 ? 'SOLID' : baseScore >= 50 ? 'RISKY' : 'BLUNDER';

  const classLabelMap: Record<string, string> = {
    DIRECT_THREAT: 'Ban de amenaza directa',
    SYNERGY_DENIAL: 'Ban de sinergia',
    PREVENTIVE: 'Ban preventivo',
    COMFORT_EXCLUSION: 'Ban de comodidad',
    LOW_EFFICIENCY: 'Ban de baja eficiencia',
  };

  const cap = getChampionCapabilities(bannedChamp);
  const topSameRoleName = banDetails.sameRolePeer || banEvidence.relevantAlternativeLeftOpen;
  const topAltChampName = findChamp(altPeers[0] || '', effectiveChampions)?.name || topSameRoleName;
  const decisionTrace: DecisionTraceability = {
    dataSourcesUsed: [
      'BanEvaluationEngine (Cero sesgo de futuro / Estado estricto al turno)',
      `ChampionCapabilities (${bannedChamp}: daño ${cap.damageProfile.primaryStyle})`,
      'MechanicalInteractions (verificación contra aliados y rivales visibles)',
    ],
    relevantAbilities: [],
    satisfiedConditions: [banEvidence.mechanicalJustification, banDetails.distinctWhatYouSawRight],
    hiddenOrUnknownInfo: banDetails.boardUncertainties,
    assumptions: [
      'Evaluado estrictamente con las selecciones visibles al momento del turno (sin hindsight).',
    ],
    appliedRules: [
      `Clasificación de Ban: ${banEvidence.classification} (${banEvidence.efficiency})`,
      `Comparativa funcional en el rol (${topSameRoleName}): brecha ${replacementGap >= 0 ? '+' : ''}${Math.round(replacementGap)} pts`,
    ],
    uncertainAspects: [
      `Alternativa relevante dejada abierta: ${topSameRoleName}`,
    ],
    whatWouldChangeConclusion: [
      `Si el rival asegura ${topAltChampName} en la rotación inmediata, aumentaría el coste de oportunidad de este bloqueo.`,
    ],
  };

  const rawBanEval: DraftEvaluation = {
    score: baseScore,
    isUnavailable: false,
    explanation: sanitizeCompetitiveProse(banDetails.summaryExplanation),
    pros: banDetails.distinctPros.map(p => sanitizeCompetitiveProse(p)),
    cons: banDetails.distinctCons.map(c => sanitizeCompetitiveProse(c)),
    alternativeSuggestions: altPeers,
    tacticalTips: banDetails.actionableTips.map(t => sanitizeCompetitiveProse(t)),
    insight: {
      verdict,
      keyReason: sanitizeCompetitiveProse(banDetails.distinctKeyReason),
      whatYouSawRight: sanitizeCompetitiveProse(banDetails.distinctWhatYouSawRight),
      whatYouMissed: sanitizeCompetitiveProse(banDetails.distinctWhatYouMissed),
      betterAlternative:
        baseScore < 70 && topAltChampName
          ? {
              championId: topAltChampName,
              reason: `Mayor impacto estratégico sobre las amenazas activas del tablero respecto a ${bannedChamp}.`,
              isClearlySuperior: baseScore < 45,
            }
          : null,
      strategicConcept: classLabelMap[banEvidence.classification || 'PREVENTIVE'] || 'Evaluación Contextual de Ban',
    },
    decisionTrace,
    analysisOrigin: 'INTERNAL_ENGINE',
  };
  const auditedBan = auditDraftEvaluation(rawBanEval);
  return {
    ...auditedBan.evaluation,
    auditReport: auditedBan.report,
  };
}

/**
 * 3. RECOMENDACIONES AUTÓNOMAS POR SLOT / BAN (sobre el roster completo de 173 campeones)
 */
export function getBuilderRecommendationsDeterministic(
  state: DraftState,
  targetSlot: Role | 'BAN',
  allChampions?: Champion[],
  settings?: UserSettings,
  targetSide?: Side,
  scenarioContext?: {
    goal?: string;
    targetRole?: Role;
    targetEnemyChampionId?: string;
    targetEnemyRole?: Role;
    /** Máximo de bans devueltos (por defecto 4). */
    maxBanRecs?: number;
    /**
     * EXPERIMENTAL (default apagado): mezcla de rangos entre el puntaje del motor y la fuerza de ladder del campeón en el rol
     * (winrate contraído, ladderChampionEdge). 0 = solo motor (comportamiento actual). Se mide con scripts/eval_recommender.ts.
     */
    winrateBlend?: number;
    /** EXPERIMENTAL: cuántos candidatos puntúa el motor (por defecto 26; 173 = todo el pool). Más candidatos = más latencia. */
    prescreenSize?: number;
    /**
     * EXPERIMENTAL (default apagado): elimina el doble conteo en `sortScore` (`compDeltaBonus`, `urgentResolutionBonus`,
     * `contradictionPenalty` apilados sobre `overall`, que ya incluye 0.6×comp). Se mide con `engine-compare` / `eval_recommender`.
     */
    noDoubleCount?: boolean;
    /**
     * EXPERIMENTAL (default apagado): suaviza saltos bruscos en `compositionValue` (curva tanh simétrica + costo de rol atenuado).
     * Se mide con `engine-compare` / `eval_recommender`.
     */
    smoothComposition?: boolean;
    /**
     * EXPERIMENTAL (default apagado, T7): suaviza los escalones de rescate en `compositionValue` (mitigación de iniciación,
     * deny de dive y cobertura de hypercarry) con curvas continuas acotadas. Bit-idéntico cuando está apagado.
     */
    smoothRescueProvider?: boolean;
    /**
     * EXPERIMENTAL (default apagado, T2): exige CC duro en la definitiva (`hardCcUlt`) o estados duros en R para contar
     * `hasAOEInitiation` en el pre-screen (evita Brand/MissFortune/Rumble/Vladimir/Aurora/Hwei/Samira).
     */
    /**
     * EXPERIMENTAL (default undefined = comportamiento actual, bit-idéntico): multiplica el aporte de la composición
     * (compositionValue y compDeltaBonus) contrayéndolo hacia el valor neutro (50). 1 = actual, 0 = la composición no pesa.
     * Número = todos los roles; objeto = por rol del pick. Solo para medir en CI (señal inversa observada en MID).
     */
    compWeight?: number | Partial<Record<string, number>>;
    strictAoeInitiation?: boolean;
    /**
     * EXPERIMENTAL (default apagado, T2): usa el mapa `ladderDamageLabels` (clave `${champLower}@${role}`)
     * para sobreescribir la etiqueta de daño en `extractCanonicalBasis` sin inflar el bundle de `api/`.
     */
    useLadderDamageLabel?: boolean;
    /** Mapa `${champLower}@${role} -> 'PHYSICAL' | 'MAGIC' | 'MIXED'` suministrado por cliente/overlay. */
    ladderDamageLabels?: Readonly<Record<string, 'PHYSICAL' | 'MAGIC' | 'MIXED'>>;
    /**
     * EXPERIMENTAL (default apagado, T3): amplía `plausibleRoles` con pares `JUGADA_REAL` de `ladderMeta.json` (docs/flex_pairs.md).
     */
    flexRolesFromLadder?: boolean;
    /** Con `flexRolesFromLadder: true`, incluye también los 28 pares `FLEX_SECUNDARIO`. Default false. */
    flexRolesIncludeSecondary?: boolean;
    /**
     * EXPERIMENTAL (default apagado, U7): en SUPPORT prioriza `PRIMARY_STANDARD` sobre `VIABLE_FLEX` en el pre-screen
     * y reduce prioridad de `VIABLE_FLEX` con presencia `FRINGE`/`RARE` en ladder. Bit-idéntico cuando está apagado.
     */
    strictSupportViability?: boolean;
    /**
     * EXPERIMENTAL (default apagado, Tanda 4 · U2/U3): permite evaluar los 173 campeones en cualquier rol
     * sin descartar `NON_VIABLE` ni aplicar bonos/penalizaciones arbitrarias por categoría de rol en pre-screen.
     * Bit-idéntico cuando está apagado.
     */
    universalRoles?: boolean;
    /** Máximo de picks devueltos (por defecto 4; el motor evalúa hasta 26 candidatos). */
    maxPickRecs?: number;
  }
): { recommendations: BuilderRecommendation[]; analysisOrigin: AnalysisOrigin } {
  const effectiveChampions = resolveChampList(allChampions);
  const side = targetSide || state.playerSide || 'BLUE';
  const enemyPicks = side === 'BLUE' ? state.redPicks || [] : state.bluePicks || [];
  const yourPicks = side === 'BLUE' ? state.bluePicks || [] : state.redPicks || [];

  const takenIds = new Set<string>();
  (state.bluePicks || []).forEach(p => { if (p?.championId) takenIds.add(p.championId.toLowerCase()); });
  (state.redPicks || []).forEach(p => { if (p?.championId) takenIds.add(p.championId.toLowerCase()); });
  (state.blueBans || []).forEach(b => { if (b) takenIds.add(b.toLowerCase()); });
  (state.redBans || []).forEach(b => { if (b) takenIds.add(b.toLowerCase()); });
  (state.fearlessLockedIds || []).forEach(f => { if (f) takenIds.add(f.toLowerCase()); });

  const availablePool = effectiveChampions.filter(
    c => !takenIds.has(c.id.toLowerCase()) && !takenIds.has(c.name.toLowerCase())
  );

  if (targetSlot === 'BAN') {
    const decision = recommendDecision(state, effectiveChampions, {
      preset: 'RAPIDO',
      forcedTurn: { side, type: 'BAN' },
      overrides: {
        maxDepth: 1,
        rootCandidates: 12,
        evalBudget: 160,
        nodeBudget: 3000,
        timeLimitMs: 300,
        explainTop: 1,
      },
    });
    const maxBans = Math.max(1, Math.min(12, scenarioContext?.maxBanRecs ?? 4));
    const banOutcomes = decision.all.filter(o => o.action.kind === 'BAN' && !o.prunedEarly).slice(0, maxBans);
    const scoredBans = (banOutcomes.length > 0
      ? banOutcomes
          .map(o => {
            const champ = findChamp(o.action.championId, availablePool);
            if (!champ) return null;
            const fb = evaluateContextualBan({
              bannedChampId: champ.id,
              turnIndex: state.turnIndex,
              banningSide: side,
              playerSide: side,
              stateAtBanTime: state,
              allChampions: effectiveChampions,
              comfortTargets: settings?.autoBanChampions || [],
            });
            return { champ, fb, s: rankVal(o) };
          })
          .filter((x): x is { champ: Champion; fb: UserBanFeedback; s: number } => Boolean(x))
      : availablePool
          .map(c => {
            const fb = evaluateContextualBan({
              bannedChampId: c.id,
              turnIndex: state.turnIndex,
              banningSide: side,
              playerSide: side,
              stateAtBanTime: state,
              allChampions: effectiveChampions,
              comfortTargets: settings?.autoBanChampions || [],
            });
            const r = getChampionRoleProfile(c.id);
            const cap = getChampionCapabilities(c.id);
            const s =
              (fb.efficiency === 'EFFICIENT' ? 35 : fb.efficiency === 'NEUTRAL' ? 18 : 5) +
              (r.isFlex ? 15 : 0) +
              (cap.offensive?.hasAOEInitiation ? 10 : 0);
            return { champ: c, fb, s };
          })
          .sort((a, b) => b.s - a.s)
          .slice(0, maxBans));

    const maxBanScore = Math.max(...scoredBans.map((x) => x.s), 1e-9);
    const minBanScore = Math.min(...scoredBans.map((x) => x.s));
    return {
      analysisOrigin: 'INTERNAL_ENGINE',
      recommendations: scoredBans.map(({ champ, fb, s }) => ({
        // Prioridad relativa dentro de esta lista (100 = el ban más valioso ahora).
        overallScore: maxBanScore === minBanScore ? 100 : Math.round(40 + (60 * (s - minBanScore)) / (maxBanScore - minBanScore)),
        championId: champ.id,
        reasoning: sanitizeCompetitiveProse(fb.inferredMotivation),
        tier: fb.efficiency === 'EFFICIENT' ? 'S' : 'A',
        playstyle: fb.classification || 'PREVENTIVE',
        winCondition: sanitizeCompetitiveProse(fb.temporalContext.inferableAtBanTime),
        difficulty: 'Media',
        damageType: getChampionCapabilities(champ.id).damageProfile?.primaryStyle || 'Adaptive',
        countersWhat: sanitizeCompetitiveProse(fb.mechanicalJustification),
        synergizesWithWord: 'Denegación táctica',
      })),
    };
  }

  const directOpponentSlot = enemyPicks.find(
    p => p && p.role === targetSlot && Boolean(p.championId) && p.isAssigned !== false
  );
  const directOpponent = directOpponentSlot?.championId || null;

  const allyBotPartner =
    targetSlot === 'ADC'
      ? yourPicks.find(p => p?.role === 'SUPPORT' && p.championId)?.championId
      : targetSlot === 'SUPPORT'
      ? yourPicks.find(p => p?.role === 'ADC' && p.championId)?.championId
      : undefined;
  const enemyBotPartner =
    targetSlot === 'ADC'
      ? enemyPicks.find(p => p?.role === 'SUPPORT' && p.championId && p.isAssigned !== false)?.championId
      : targetSlot === 'SUPPORT'
      ? enemyPicks.find(p => p?.role === 'ADC' && p.championId && p.isAssigned !== false)?.championId
      : undefined;

  const allyKnown = yourPicks
    .filter(p => p && p.championId && p.role && p.role !== targetSlot)
    .map(p => ({ championId: p.championId!, role: p.role!, roleConfirmed: p.isAssigned !== false }));
  const enemyKnown = enemyPicks
    .filter(p => p && p.championId && p.role && p.isAssigned !== false)
    .map(p => ({ championId: p.championId!, role: p.role!, roleConfirmed: true }));

  const baselineState = computeTeamStrategicState({
    allyTeam: allyKnown,
    enemyTeam: enemyKnown,
    side,
    roster: effectiveChampions,
  });

  const urgentNeedIds = new Set(
    baselineState.classifiedNeeds.filter(n => n.urgency === 'URGENT').map(n => n.id)
  );
  const goalLower = (scenarioContext?.goal || '').toLowerCase();
  const strictAoeInitiation = Boolean(scenarioContext?.strictAoeInitiation);
  const flexRolesFromLadder = Boolean(scenarioContext?.flexRolesFromLadder);
  const flexRolesIncludeSecondary = Boolean(scenarioContext?.flexRolesIncludeSecondary);
  const hasEffectiveAoeInitiation = (champId: string, capAoe: boolean): boolean => {
    if (!capAoe) return false;
    if (!strictAoeInitiation) return true;
    try {
      const ir = getCanonicalChampionIR(champId);
      if (isFieldTrue(ir.crowdControlSummary.hardCcUlt)) return true;
      const rStates = ir.abilities.R.crowdControlApplied.states.value;
      if (rStates === 'UNKNOWN') return false;
      return rStates.some(
        (s) =>
          s === 'STUN' ||
          s === 'ROOT' ||
          s === 'KNOCKUP' ||
          s === 'KNOCKBACK' ||
          s === 'SUPPRESSION' ||
          s === 'CHARM' ||
          s === 'TAUNT' ||
          s === 'FEAR' ||
          s === 'SLEEP' ||
          s === 'DISPLACEMENT'
      );
    } catch {
      return capAoe;
    }
  };

  const strictSupportViability = Boolean(scenarioContext?.strictSupportViability);
  const universalRoles = Boolean(scenarioContext?.universalRoles);
  // Pre-screen across full 173-champ roster incorporating urgent structural needs & goal alignment
  const screenedAll = availablePool
    .map(c => {
      const baseAssess = getRoleViabilityAssessment(c.id, targetSlot, c.tags);
      const roleAssess = (() => {
        if (!flexRolesFromLadder) return baseAssess;
        const expanded = getChampionRoleProfileWithLadderFlex(c.id, c.tags, {
          flexRolesFromLadder: true,
          flexRolesIncludeSecondary,
        });
        if (!expanded.plausibleRoles.includes(targetSlot)) return baseAssess;
        if (baseAssess.tier === 'VIABLE_FLEX' || baseAssess.tier === 'PRIMARY_STANDARD') return baseAssess;
        return {
          ...baseAssess,
          tier: 'VIABLE_FLEX' as const,
          label: 'Flex viable (ladder)',
          flexScore: Math.max(baseAssess.flexScore, 82),
          isFlexAmbiguityRelevant: expanded.plausibleRoles.length >= 2,
        };
      })();
      if (!universalRoles && roleAssess.tier === 'NON_VIABLE') return null;

      const cap = getChampionCapabilities(c.id);
      const lp = getChampionLaneProfile(c.id);

      let screenScore = universalRoles ? 50 : roleAssess.flexScore;
      if (!universalRoles) {
        if (strictSupportViability && targetSlot === 'SUPPORT') {
          if (roleAssess.tier === 'PRIMARY_STANDARD') screenScore += 18;
          else if (roleAssess.tier === 'VIABLE_FLEX') {
            const lTier = ladderRoleTier(c.id, 'SUPPORT');
            screenScore += lTier === 'CORE' ? 10 : -8;
          } else if (roleAssess.tier === 'SITUATIONAL_FLEX') screenScore += 6;
          else if (roleAssess.tier === 'STRUCTURALLY_COSTLY') screenScore -= 18;
        } else {
          if (roleAssess.tier === 'VIABLE_FLEX') screenScore += 18;
          else if (roleAssess.tier === 'PRIMARY_STANDARD' || roleAssess.tier === 'SITUATIONAL_FLEX') screenScore += 10;
          else if (roleAssess.tier === 'STRUCTURALLY_COSTLY') screenScore -= 18;
        }
      }

      if (urgentNeedIds.has('MAGIC_DAMAGE') && (cap.damageProfile.primaryStyle === 'MAGIC' || cap.damageProfile.primaryStyle === 'MIXED')) {
        screenScore += 16;
      }
      if (urgentNeedIds.has('PHYSICAL_DAMAGE') && cap.damageProfile.primaryStyle === 'PHYSICAL') {
        screenScore += 16;
      }
      if (urgentNeedIds.has('FRONTLINE') && cap.utility.inflatedResistancesTank) {
        screenScore += 16;
      }
      if (urgentNeedIds.has('ENGAGE') && (hasEffectiveAoeInitiation(c.id, Boolean(cap.offensive.hasAOEInitiation)) || cap.crowdControl.hasHook || cap.crowdControl.hasKnockup)) {
        screenScore += 14;
      }
      if (urgentNeedIds.has('RANGED_DPS') && !cap.isMelee && cap.attackRange >= 500 && (cap.offensive.isAutoAttackReliant || lp?.waveclear === 'HIGH' || lp?.waveclear === 'VERY_HIGH')) {
        screenScore += 14;
      }
      if (/flex|ambigu|ocult/i.test(goalLower) && roleAssess.isFlexAmbiguityRelevant) {
        screenScore += 16;
      }
      if (/frontline|tanque|durab/i.test(goalLower) && cap.utility.inflatedResistancesTank) {
        screenScore += 14;
      }
      if (/peel|util|protect|disengage/i.test(goalLower) && (cap.crowdControl.hasDisengagePeel || cap.utility.hasEnchanterSteroid || cap.crowdControl.createsAntiDashZone)) {
        screenScore += 14;
      }
      if (/engage|initiat|wombo/i.test(goalLower) && hasEffectiveAoeInitiation(c.id, Boolean(cap.offensive.hasAOEInitiation))) {
        screenScore += 14;
      }
      if (directOpponent) {
        const oppCap = getChampionCapabilities(directOpponent);
        if (oppCap.mobility.hasDashes && (cap.crowdControl.createsAntiDashZone || cap.crowdControl.hasGrounding || cap.crowdControl.hasPointAndClickCC)) {
          screenScore += 14;
        }
        if (oppCap.offensive.isAutoAttackReliant && cap.defensive.hasBasicAttackImmunity) {
          screenScore += 14;
        }
      }

      return { champ: c, roleAssess, cap, lp, screenScore };
    })
    .filter((x): x is NonNullable<typeof x> => Boolean(x))
    .sort((a, b) => b.screenScore - a.screenScore);
  const winrateBlend = Math.min(1, Math.max(0, scenarioContext?.winrateBlend ?? 0));
  const prescreenSize = Math.min(173, Math.max(1, Math.floor(scenarioContext?.prescreenSize ?? 26)));
  const basePool = screenedAll.slice(0, prescreenSize);
  // Con mezcla activa, los 10 campeones viables con mayor fuerza de ladder en el rol que quedaron fuera del pre-screen entran como candidatos.
  const edgeExtras = winrateBlend > 0
    ? screenedAll.slice(prescreenSize).map(x => ({ x, edge: ladderChampionEdge(x.champ.id, targetSlot) ?? 0 })).sort((a, b) => b.edge - a.edge).slice(0, 10).map(e => e.x)
    : [];
  const preScreenedPool = [...basePool, ...edgeExtras];

  const noDoubleCount = Boolean(scenarioContext?.noDoubleCount);
  const smoothComposition = Boolean(scenarioContext?.smoothComposition);
  const smoothRescueProvider = Boolean(scenarioContext?.smoothRescueProvider);
  const compFlags =
    smoothComposition || smoothRescueProvider || universalRoles
      ? {
          ...(smoothComposition ? { smoothComposition: true } : {}),
          ...(smoothRescueProvider ? { smoothRescueProvider: true } : {}),
          ...(universalRoles ? { disableRoleCost: true } : {}),
        }
      : undefined;

  const compBeforeOnce =
    allyKnown.length > 0
      ? evaluateCompositionValue({ allyTeam: allyKnown, enemyTeam: enemyKnown, allySide: side, ...compFlags })
      : undefined;

  const scoredCandidates = preScreenedPool
    .map(({ champ, roleAssess, cap, lp }) => {
      const laneRes = directOpponent
        ? calculateLaneValue({
            ally: { championId: champ.id, role: targetSlot },
            opponent: { championId: directOpponent, role: targetSlot },
            allySupport: allyBotPartner ? { championId: allyBotPartner, role: targetSlot === 'ADC' ? 'SUPPORT' : 'ADC' } : undefined,
            opponentSupport: enemyBotPartner ? { championId: enemyBotPartner, role: targetSlot === 'ADC' ? 'SUPPORT' : 'ADC' } : undefined,
          })
        : (() => {
            const bp = calculateDeterministicBlindPickLaneValue(champ.id, targetSlot, cap);
            return {
              laneValue: bp.score,
              advantages: bp.advantages,
            };
          })();

      const allyTeamAfter = [...allyKnown, { championId: champ.id, role: targetSlot }];
      const compRes = evaluateCompositionValue({ allyTeam: allyTeamAfter, enemyTeam: enemyKnown, allySide: side, ...compFlags });

      const afterState = computeTeamStrategicState({
        allyTeam: allyTeamAfter,
        enemyTeam: enemyKnown,
        side,
        roster: effectiveChampions,
      });

      const delta = computePickEvolutionDelta({
        allyTeamBefore: allyKnown,
        allyTeamAfter,
        enemyTeam: enemyKnown,
        side,
        pickedChampId: champ.id,
        pickedRole: targetSlot,
        laneScore: laneRes.laneValue,
        compScoreAfter: compRes.compositionValue,
        roster: effectiveChampions,
        precomputedCompBefore: compBeforeOnce,
        precomputedCompAfter: compRes,
        precomputedStateBefore: baselineState,
        precomputedStateAfter: afterState,
      });

      const cwRaw = scenarioContext?.compWeight;
      const cw = cwRaw === undefined ? 1 : typeof cwRaw === 'number' ? cwRaw : (cwRaw[String(targetSlot)] ?? 1);
      const cwOn = Number.isFinite(cw) && cw !== 1;
      const overall = cwOn
        ? computeOverallValue(laneRes.laneValue, 50 + (compRes.compositionValue - 50) * Math.max(0, cw))
        : computeOverallValue(laneRes.laneValue, compRes.compositionValue);
      const flexBonus = /flex|ambigu|ocult/i.test(goalLower) && roleAssess.isFlexAmbiguityRelevant ? 8 : 0;
      const comfortBonus = settings?.comfortChampions?.includes(champ.id) ? 3 : 0;
      const urgentResolutionBonus = noDoubleCount ? 0 : delta.resolvedNeeds.length * 3.5;
      const contradictionPenalty = noDoubleCount ? 0 : afterState.identity.contradictions.length * 4;
      const compDeltaBonus = noDoubleCount ? 0 : Math.max(-5, Math.min(8, delta.deltaComp * 0.4)) * (cwOn ? Math.max(0, cw) : 1);

      const sortScore = overall + flexBonus + comfortBonus + urgentResolutionBonus + compDeltaBonus - contradictionPenalty;
      const ladderDmgOverride =
        scenarioContext?.useLadderDamageLabel && scenarioContext.ladderDamageLabels
          ? scenarioContext.ladderDamageLabels[`${champ.id.toLowerCase()}@${targetSlot}`]
          : undefined;
      const { scoreBreakdown, causalReasons } = buildRecommendationScoreBreakdown({
        championId: champ.id,
        canonicalBasis: extractCanonicalBasis(
          champ.id,
          targetSlot,
          ladderDmgOverride ? { ladderDamageOverride: ladderDmgOverride } : undefined
        ),
        laneValue: laneRes.laneValue,
        compValue: compRes.compositionValue,
        overallScore: overall,
        sortScore,
        directOpponent,
        laneHighlight: laneRes.advantages[0] || null,
        resolvedNeeds: delta.resolvedNeeds,
        contradictions: afterState.identity.contradictions,
        deltaComp: delta.deltaComp,
        compDeltaBonus,
        flexBonus,
        comfortBonus,
        urgentResolutionBonus,
        contradictionPenalty,
      });

      return {
        champ,
        roleAssess,
        cap,
        lp,
        laneRes,
        compRes,
        delta,
        afterState,
        overall,
        sortScore,
        scoreBreakdown,
        causalReasons,
      };
    })
    .sort((a, b) => b.sortScore - a.sortScore);

  if (winrateBlend > 0) {
    const edgeOf = (id: string) => ladderChampionEdge(id, targetSlot) ?? 0;
    const byEdge = [...scoredCandidates].sort((a, b) => edgeOf(b.champ.id) - edgeOf(a.champ.id));
    const rankEdge = new Map(byEdge.map((it, i) => [it.champ.id, i + 1]));
    const blended = new Map(scoredCandidates.map((it, i) => [it.champ.id, winrateBlend * (rankEdge.get(it.champ.id) as number) + (1 - winrateBlend) * (i + 1)]));
    scoredCandidates.sort((a, b) => (blended.get(a.champ.id) as number) - (blended.get(b.champ.id) as number) || b.sortScore - a.sortScore);
  }

  const validRecs: BuilderRecommendation[] = [];
  const acceptedItems: typeof scoredCandidates = [];

  for (const item of scoredCandidates) {
    if (validRecs.length >= Math.max(1, Math.min(Math.max(26, prescreenSize), scenarioContext?.maxPickRecs ?? 4))) break;
    const { champ, roleAssess, cap, lp, laneRes, compRes, delta, afterState, overall } = item;
    const dmg =
      cap.damageProfile?.dealsPhysical && cap.damageProfile?.dealsMagic
        ? 'Hybrid'
        : cap.damageProfile?.primaryStyle === 'MAGIC'
        ? 'AP'
        : 'AD';

    const resolvedTag = delta.resolvedNeeds.length > 0 ? `Cubre: ${delta.resolvedNeeds.join(', ')}. ` : '';
    const reasoningRaw = directOpponent
      ? `En ${targetSlot} vs ${directOpponent} (${laneRes.laneValue}/100 línea, ${compRes.compositionValue}/100 comp): ${resolvedTag}${laneRes.advantages[0] || delta.whatChanged}`
      : `En ${targetSlot} (${roleAssess.label}): ${resolvedTag}${delta.whatChanged} (Global ${overall}/100).`;

    const peer = acceptedItems[acceptedItems.length - 1];
    const isComparableTie = peer && Math.abs(peer.sortScore - item.sortScore) <= 2.2;
    const equivalenceNote = isComparableTie
      ? `Valor equivalente a ${peer.champ.name} (${peer.overall} vs ${overall}): elegir según preferencia de ritmo (${lp?.earlyPower === 'HIGH' || lp?.earlyPower === 'VERY_HIGH' ? 'presión temprana' : 'escalado/utilidad'}).`
      : undefined;

    const marginalTradeOff =
      delta.createdOrRemainingWeaknesses[0]
        ? `Aporta ${delta.resolvedNeeds[0] || afterState.identity.primaryIdentity}; a vigilar: ${delta.createdOrRemainingWeaknesses[0]}`
        : `Aporta ${delta.resolvedNeeds[0] || afterState.identity.primaryIdentity} manteniendo flexibilidad estructural.`;

    const candidate: BuilderRecommendation = {
      championId: champ.id,
      reasoning: sanitizeCompetitiveProse(reasoningRaw),
      tier: overall >= 75 ? 'S' : overall >= 62 ? 'A' : 'B',
      playstyle: afterState.identity.primaryIdentity || compRes.primaryWinCondition.replace(/_/g, ' '),
      winCondition: afterState.winConditions[0]?.summary || compRes.primaryWinCondition,
      difficulty: lp?.cooldownDependence === 'VERY_HIGH' ? 'Alta' : 'Media',
      damageType: dmg,
      countersWhat: directOpponent
        ? `Matchup en ${targetSlot} contra ${directOpponent}`
        : roleAssess.isFlexAmbiguityRelevant
        ? 'Ambigüedad de líneas abiertas (Flex)'
        : `Estabilidad a ciegas en ${targetSlot}`,
      synergizesWithWord: compRes.strategicAdvantages[0] || afterState.identity.summary,
      overallScore: overall,
      laneScore: Math.round(laneRes.laneValue),
      compScore: Math.round(compRes.compositionValue),
      deltaLane: delta.deltaLane,
      deltaComp: delta.deltaComp,
      deltaOverall: delta.deltaOverall,
      resolvedNeeds: delta.resolvedNeeds,
      unresolvedWeaknesses: delta.createdOrRemainingWeaknesses,
      enemyResponseRisk: delta.enemyBestResponseNow,
      timingCost: afterState.waitingRisk.level !== 'LOW' ? afterState.waitingRisk.reason : undefined,
      marginalTradeOff: sanitizeCompetitiveProse(marginalTradeOff),
      equivalenceNote,
      causalReasons: item.causalReasons,
      scoreBreakdown: item.scoreBreakdown,
    };

    const matchupGuard = validateCandidateMatchupExplanation(
      candidate,
      targetSlot,
      enemyPicks.filter(e => e?.championId && e?.role && e.isAssigned !== false).map(e => ({ championId: e.championId!, role: e.role! }))
    );
    if (matchupGuard.isValid) {
      validRecs.push(candidate);
      acceptedItems.push(item);
    }
  }

  // Also annotate the first card if the second is equivalent so the user immediately sees why it's a tie
  if (validRecs.length >= 2 && validRecs[1].equivalenceNote && !validRecs[0].equivalenceNote) {
    validRecs[0].equivalenceNote = `Empate técnico con ${acceptedItems[1].champ.name} (${acceptedItems[0].overall} vs ${acceptedItems[1].overall}): diferencia principal en perfil de riesgo y picos de tiempo.`;
  }

  return {
    analysisOrigin: 'INTERNAL_ENGINE',
    recommendations: validRecs,
  };
}

/**
 * 4. ANÁLISIS AUTÓNOMO DE COMPOSICIÓN 5V5 (o parcial)
 */
export function analyzeCompositionDeterministic(
  state: DraftState,
  allChampions?: Champion[]
): CompositionAnalysis {
  const effectiveChampions = resolveChampList(allChampions);
  const bluePickedCount = (state.bluePicks || []).filter(p => Boolean(p?.championId)).length;
  const redPickedCount = (state.redPicks || []).filter(p => Boolean(p?.championId)).length;
  const isDraftComplete = state.turnIndex >= DRAFT_ORDER.length || (bluePickedCount === 5 && redPickedCount === 5);

  const hasAnyPicks =
    (state.bluePicks || []).some(p => p?.championId) ||
    (state.redPicks || []).some(p => p?.championId);

  if (!hasAnyPicks) {
    return {
      analysisOrigin: 'INTERNAL_ENGINE',
      blueTeam: {
        synergy: 'Draft recién iniciado',
        strengths: [
          'Máxima adaptabilidad estratégica abierta',
          'Todas las líneas disponibles para flex picks',
          'Sin debilidades expuestas aún en el tablero',
        ],
        weaknesses: ['Sin identidad de composición fijada todavía'],
        archetype: 'Tablero Inicial Abierto',
      },
      redTeam: {
        synergy: 'Draft recién iniciado',
        strengths: [
          'Máxima adaptabilidad estratégica abierta',
          'Conserva respuesta de contra-selección tardía (R5)',
          'Sin debilidades expuestas aún en el tablero',
        ],
        weaknesses: ['Sin identidad de composición fijada todavía'],
        archetype: 'Tablero Inicial Abierto',
      },
      overallVerdict:
        'Asegura tus primeros bloqueos prioritarios y define el núcleo inicial de la composición antes de exponer líneas.',
    };
  }

  const resolvedBlueMap = isDraftComplete
    ? resolveOptimalTeamRoles(state.bluePicks || [], state.redPicks || [], { includeConfirmed: false }).assignmentByChamp
    : null;
  const resolvedRedMap = isDraftComplete
    ? resolveOptimalTeamRoles(state.redPicks || [], state.bluePicks || [], { includeConfirmed: false }).assignmentByChamp
    : null;

  const bluePicked: TeamCompositionParticipant[] = (state.bluePicks || [])
    .filter(p => Boolean(p?.championId))
    .map(p => {
      const resolvedRole = resolvedBlueMap?.[normalizeChampionKey(p.championId!)] || (p.role || 'MID') as Role;
      return {
        championId: p.championId!,
        role: resolvedRole,
        roleConfirmed: isDraftComplete ? true : p.isAssigned !== false,
      };
    });

  const redPicked: TeamCompositionParticipant[] = (state.redPicks || [])
    .filter(p => Boolean(p?.championId))
    .map(p => {
      const resolvedRole = resolvedRedMap?.[normalizeChampionKey(p.championId!)] || (p.role || 'MID') as Role;
      return {
        championId: p.championId!,
        role: resolvedRole,
        roleConfirmed: isDraftComplete ? true : p.isAssigned !== false,
      };
    });

  const blueEval = evaluateCompositionValue({ allyTeam: bluePicked, enemyTeam: redPicked, draft: isDraftComplete ? undefined : state, allySide: 'BLUE' });
  const redEval = evaluateCompositionValue({ allyTeam: redPicked, enemyTeam: bluePicked, draft: isDraftComplete ? undefined : state, allySide: 'RED' });

  const collectSynergies = (team: TeamCompositionParticipant[]) => {
    const out: any[] = [];
    for (let i = 0; i < team.length; i++) {
      for (let j = i + 1; j < team.length; j++) {
        const cA = findChamp(team[i].championId, effectiveChampions);
        const cB = findChamp(team[j].championId, effectiveChampions);
        if (!cA || !cB) continue;
        const inter = evaluateAllMechanicalInteractions(cA, cB, 'ALLY')[0];
        if (inter) {
          out.push({
            champA: cA.id,
            champB: cB.id,
            type: 'SYNERGY',
            description: sanitizeCompetitiveProse(inter.description),
            intensity: inter.intensity,
          });
        }
      }
    }
    return out.slice(0, 4);
  };

  const crossCounters: any[] = [];
  for (const b of bluePicked) {
    for (const r of redPicked) {
      const cB = findChamp(b.championId, effectiveChampions);
      const cR = findChamp(r.championId, effectiveChampions);
      if (!cB || !cR) continue;
      const inter = evaluateAllMechanicalInteractions(cB, cR, {
        relationshipType: 'ENEMY',
        roleA: b.roleConfirmed !== false ? b.role : undefined,
        roleB: r.roleConfirmed !== false ? r.role : undefined,
      })[0];
      if (inter && inter.intensity >= 3 && inter.advantagedChampId) {
        const loser = inter.advantagedChampId.toLowerCase() === cB.id.toLowerCase() ? cR.id : cB.id;
        crossCounters.push({
          champA: inter.advantagedChampId,
          champB: loser,
          type: 'COUNTER',
          description: sanitizeCompetitiveProse(inter.description),
          intensity: inter.intensity,
        });
      }
    }
  }

  const blueWinConEs = formatWinConEs(blueEval.primaryWinCondition);
  const redWinConEs = formatWinConEs(redEval.primaryWinCondition);
  const blueVerdictEs = COMP_VERDICT_LABELS_ES[blueEval.verdict] || blueEval.verdict;
  const redVerdictEs = COMP_VERDICT_LABELS_ES[redEval.verdict] || redEval.verdict;

  let winner: 'BLUE' | 'RED' | undefined;
  let winningReason: string | undefined;
  if (bluePicked.length === 5 && redPicked.length === 5) {
    if (blueEval.compositionValue === redEval.compositionValue) {
      winner = undefined;
      winningReason = sanitizeCompetitiveProse(
        `Paridad estructural (${blueEval.compositionValue} vs ${redEval.compositionValue}): Azul depende de ejecutar ${blueWinConEs} mientras Rojo responde buscando ${redWinConEs}; la ventaja se define en la ejecución del mapa y los tiempos de pelea.`
      );
    } else {
      winner = blueEval.compositionValue > redEval.compositionValue ? 'BLUE' : 'RED';
      const fav = winner === 'BLUE' ? blueEval : redEval;
      const opp = winner === 'BLUE' ? redEval : blueEval;
      const favWinConEs = formatWinConEs(fav.primaryWinCondition);
      const oppWinConEs = formatWinConEs(opp.primaryWinCondition);
      const favDisadvantage = fav.strategicDisadvantages[0]?.trim().replace(/\.+$/, '');
      const formattedVulnerability = favDisadvantage
        ? favDisadvantage
            .replace(/\bprimera línea aliada\b/gi, 'primera línea')
            .replace(/\blínea aliada\b/gi, 'línea de ese bando')
            .replace(/\baliada\b/gi, 'de ese bando')
            .replace(/\baliado\b/gi, 'de ese bando')
            .replace(/^[A-ZÁÉÍÓÚ]/, ch => ch.toLowerCase())
        : '';
      const vulnerabilityClause = formattedVulnerability
        ? `y explotando su principal vulnerabilidad (${formattedVulnerability})`
        : 'y castigando sus ventanas de enfriamiento';
      winningReason = sanitizeCompetitiveProse(
        `Ventaja estructural para ${winner === 'BLUE' ? 'Lado Azul' : 'Lado Rojo'} (${fav.compositionValue} vs ${opp.compositionValue}) basada en ${favWinConEs}. El equipo opuesto puede disputar la partida ejecutando alrededor de ${oppWinConEs} ${vulnerabilityClause}.`
      );
    }
  }

  const collectTeamWeaknesses = (evalSelf: ReturnType<typeof evaluateCompositionValue>, evalOpp: ReturnType<typeof evaluateCompositionValue>) => {
    const raw: string[] = [
      ...(evalSelf.strategicDisadvantages || []),
      ...(evalSelf.conditionalRisks || []),
      ...(evalSelf.executionConstraints || []),
      ...((evalSelf.detailedPlans?.[0]?.limitations) || []),
    ];
    if (raw.length < 2 && evalSelf.detailedPlans?.[1]?.limitations) {
      raw.push(...evalSelf.detailedPlans[1].limitations);
    }
    if (raw.length < 2 && evalSelf.scenarioMatrix?.scenarios) {
      const oppScenarios = evalSelf.scenarioMatrix.scenarios
        .filter(s => s.advantagedSide === 'RED' && (s.relevance === 'CRITICAL' || s.relevance === 'HIGH'))
        .sort((a, b) => (b.redScore - b.blueScore) - (a.redScore - a.blueScore));
      for (const s of oppScenarios) {
        raw.push(`Desventaja táctica en ${s.titleEs.toLowerCase()} (${s.blueScore} vs ${s.redScore}): ${s.keyConditions[0] || s.rationale}`);
        if (raw.length >= 3) break;
      }
    }
    if (raw.length === 0 && !isDraftComplete) {
      raw.push(...(evalSelf.unresolvedAspects || ['Condición definitiva sujeta a picks pendientes']));
    }
    if (raw.length < 2 && evalOpp.strategicAdvantages.length > 0) {
      for (const adv of evalOpp.strategicAdvantages) {
        raw.push(`Vulnerabilidad explotable por el rival: ${adv}`);
        if (raw.length >= 3) break;
      }
    }
    return Array.from(new Set(raw.filter(Boolean)))
      .slice(0, 3)
      .map(s => sanitizeCompetitiveProse(s));
  };

  const rawAnalysis: CompositionAnalysis = {
    analysisOrigin: 'INTERNAL_ENGINE',
    blueWinConditions: blueEval.realizableWinConditions.slice(0, 3),
    redWinConditions: redEval.realizableWinConditions.slice(0, 3),
    blueTeam: {
      synergy:
        bluePicked.length < 2
          ? 'En definición (draft parcial)'
          : `${blueVerdictEs} (${blueEval.compositionValue}/100)`,
      strengths: (blueEval.strategicAdvantages.length > 0
        ? blueEval.strategicAdvantages
        : blueEval.confirmedAspects || ['Estructura inicial en construcción']
      )
        .slice(0, 3)
        .map(s => sanitizeCompetitiveProse(s)),
      weaknesses: collectTeamWeaknesses(blueEval, redEval),
      archetype: blueWinConEs,
      pairSynergies: collectSynergies(bluePicked),
    },
    redTeam: {
      synergy:
        redPicked.length < 2
          ? 'En definición (draft parcial)'
          : `${redVerdictEs} (${redEval.compositionValue}/100)`,
      strengths: (redEval.strategicAdvantages.length > 0
        ? redEval.strategicAdvantages
        : redEval.confirmedAspects || ['Estructura inicial en construcción']
      )
        .slice(0, 3)
        .map(s => sanitizeCompetitiveProse(s)),
      weaknesses: collectTeamWeaknesses(redEval, blueEval),
      archetype: redWinConEs,
      pairSynergies: collectSynergies(redPicked),
    },
    overallVerdict: sanitizeCompetitiveProse(
      isDraftComplete
        ? `Lectura estructural 5v5: Azul (${blueWinConEs}, ${blueEval.compositionValue}/100) frente a Rojo (${redWinConEs}, ${redEval.compositionValue}/100).`
        : `Evaluación parcial (${bluePicked.length}/5 Azul vs ${redPicked.length}/5 Rojo): las condiciones definitivas dependen de las selecciones restantes.`
    ),
    winner,
    winningReason,
    crossCounters: crossCounters.slice(0, 4),
    scenarioMatrix: blueEval.scenarioMatrix,
    blueCoachingPlan: blueEval.coachingPlan,
    redCoachingPlan: redEval.coachingPlan ? { ...redEval.coachingPlan, side: 'RED' } : undefined,
  };

  const auditedComp = auditCompositionAnalysis(rawAnalysis, blueEval, redEval, {
    blue: bluePicked,
    red: redPicked,
  });
  return {
    ...auditedComp.analysis,
    auditReport: auditedComp.report,
  };
}

function pickWithCalibratedVariety<T extends { score: number }>(
  ranked: T[],
  maxSpread: number,
  maxTop: number,
  temperature: number
): T {
  if (ranked.length <= 1) return ranked[0];
  const bestScore = ranked[0].score;
  const pool = ranked.filter(item => bestScore - item.score <= maxSpread).slice(0, maxTop);
  if (pool.length <= 1) return pool[0] || ranked[0];

  const weights = pool.map(item => Math.exp((item.score - bestScore) / temperature));
  const totalWeight = weights.reduce((acc, w) => acc + w, 0);
  if (!Number.isFinite(totalWeight) || totalWeight <= 0) return pool[0];

  let r = Math.random() * totalWeight;
  for (let i = 0; i < pool.length; i++) {
    r -= weights[i];
    if (r <= 0) return pool[i];
  }
  return pool[0];
}

/**
 * 5. SIMULACIÓN AUTÓNOMA DE TURNO RIVAL / ALIADO IA
 * - Evalúa bans contextuales (amenazas directas, combos rivales, roles abiertos y maestría/Team Prep).
 * - Evalúa picks en TODOS los roles abiertos con reoptimización flex y variedad estratégica calibrada.
 */
export function simulateAiTurnDeterministic(
  state: DraftState,
  allChampions?: Champion[],
  settings?: UserSettings,
  teamPrep?: SandboxDecisionContext
): { championId: string; intendedRole?: Role } {
  const effectiveChampions = resolveChampList(allChampions);
  const turn = DRAFT_ORDER[state.turnIndex];
  if (!turn) {
    return { championId: effectiveChampions[0]?.id || 'Garen' };
  }

  const side = turn.side;
  const enemySide: Side = side === 'BLUE' ? 'RED' : 'BLUE';
  const isBan = turn.type === 'BAN';
  const isPhase2 = state.turnIndex >= 12;
  const myPicks = side === 'BLUE' ? state.bluePicks || [] : state.redPicks || [];
  const enemyPicks = side === 'BLUE' ? state.redPicks || [] : state.bluePicks || [];
  const myBans = side === 'BLUE' ? state.blueBans || [] : state.redBans || [];

  const takenIds = new Set<string>();
  (state.bluePicks || []).forEach(p => { if (p?.championId) takenIds.add(p.championId.toLowerCase()); });
  (state.redPicks || []).forEach(p => { if (p?.championId) takenIds.add(p.championId.toLowerCase()); });
  (state.blueBans || []).forEach(b => { if (b) takenIds.add(b.toLowerCase()); });
  (state.redBans || []).forEach(b => { if (b) takenIds.add(b.toLowerCase()); });
  (state.fearlessLockedIds || []).forEach(f => { if (f) takenIds.add(f.toLowerCase()); });

  const available = effectiveChampions.filter(
    c => !takenIds.has(c.id.toLowerCase()) && !takenIds.has(c.name.toLowerCase())
  );
  if (available.length === 0) return { championId: 'Garen' };

  const enemyConstraints = resolveSideRoleConstraints(enemyPicks);
  const enemyConfirmedRoles = new Set<Role>();
  enemyPicks.forEach(p => {
    if (p?.championId && p.isAssigned !== false && p.role) enemyConfirmedRoles.add(p.role);
  });
  enemyConstraints.forEach(c => {
    if (c.determinedRole) enemyConfirmedRoles.add(c.determinedRole);
  });
  const enemyFilledCount = enemyPicks.filter(p => Boolean(p?.championId)).length;
  const enemyOpenRoles: Role[] =
    enemyFilledCount >= 5 ? [] : ALL_ROLES.filter(r => !enemyConfirmedRoles.has(r));

  // Núcleo unificado: la IA evalúa desde el mismo motor de decisión compartido (sin hindsight sobre roles sin confirmar)
  const sharedDecision = recommendDecision(state, effectiveChampions, {
    preset: 'RAPIDO',
    forcedTurn: { side, type: isBan ? 'BAN' : 'PICK' },
    teamPrep,
    overrides: {
      maxDepth: 2,
      rootCandidates: 14,
      evalBudget: 180,
      nodeBudget: 3500,
      timeLimitMs: 320,
      explainTop: 1,
    },
  });

  if (isBan) {
    const bannedRoleCounts = new Map<Role, number>();
    for (const bId of myBans) {
      if (!bId) continue;
      const bp = getChampionRoleProfile(bId);
      bannedRoleCounts.set(bp.primaryRole, (bannedRoleCounts.get(bp.primaryRole) || 0) + 1);
    }

    const enemyTargetingOwnUser = Boolean(teamPrep && teamPrep.ownSide === enemySide);
    const enemySqueezedMap = new Map<Role, Set<string>>();
    if (enemyTargetingOwnUser && teamPrep?.ownSqueezedRoles) {
      for (const sq of teamPrep.ownSqueezedRoles) {
        enemySqueezedMap.set(sq.role, new Set(sq.remainingProvenIds.map(id => normalizeChampionKey(id))));
      }
    }

    const activeBanOutcomes = sharedDecision.all.filter(o => o.action.kind === 'BAN' && !o.prunedEarly);
    const banPool = activeBanOutcomes.length > 0 ? activeBanOutcomes : sharedDecision.all.filter(o => o.action.kind === 'BAN');

    if (banPool.length > 0) {
      const scored: { id: string; score: number }[] = banPool
        .map(o => {
          const champ = findChamp(o.action.championId, available);
          if (!champ) return null;
          let score = rankVal(o);

          const rProf = getChampionRoleProfile(champ.id, champ.tags);
          const viableRoles = getViableRolesForChampion(champ.id, champ.tags);
          const openViableForEnemy = viableRoles.filter(r => enemyOpenRoles.includes(r));

          // En fase de picks parciales, penalizar bans que solo apuntan a carriles ya ocupados por el rival
          if (enemyOpenRoles.length > 0 && openViableForEnemy.length === 0) {
            score -= isPhase2 ? 2.2 : 1.1;
          }

          const fb = evaluateContextualBan({
            bannedChampId: champ.id,
            turnIndex: state.turnIndex,
            banningSide: side,
            playerSide: state.playerSide || side,
            stateAtBanTime: state,
            allChampions: effectiveChampions,
            comfortTargets: side === state.playerSide ? settings?.autoBanChampions || [] : [],
          });
          if (fb.classification === 'DIRECT_THREAT' || fb.classification === 'SYNERGY_DENIAL') {
            score += 0.35;
          } else if (fb.classification === 'LOW_EFFICIENCY') {
            score -= 0.45;
          }

          // Respeto acotado a maestría / pool / squeeze del jugador en carriles rivales aún abiertos
          if (enemyTargetingOwnUser && openViableForEnemy.length > 0 && (teamPrep?.hasOwnData || teamPrep?.masteryAware)) {
            let maxThreat = 0;
            const champNorm = normalizeChampionKey(champ.id);
            for (const r of openViableForEnemy) {
              const assess = getRoleViabilityAssessment(champ.id, r, champ.tags);
              if (assess.tier !== 'PRIMARY_STANDARD' && assess.tier !== 'VIABLE_FLEX' && assess.tier !== 'SITUATIONAL_FLEX') continue;
              const pp = teamPrep!.ownRoleProfiles[r]?.[champNorm];
              if (pp) {
                const t = Math.max(0, pp.prepDelta * 0.35) + (teamPrep!.masteryAware ? Math.max(0, (pp.masteryDelta ?? 0) * 0.55) : 0);
                if (t > maxThreat) maxThreat = t;
              }
              if (enemySqueezedMap.get(r)?.has(champNorm)) {
                maxThreat += 0.45;
              }
            }
            score += Math.min(0.85, maxThreat);
          }

          // Evitar concentrar más de 2 bans en el mismo rol primario si quedan otros carriles abiertos
          const alreadyBannedInRole = bannedRoleCounts.get(rProf.primaryRole) || 0;
          if (alreadyBannedInRole >= 2 && enemyOpenRoles.length > 1) {
            score -= 0.75;
          }

          return { id: champ.id, score };
        })
        .filter((x): x is { id: string; score: number } => Boolean(x))
        .sort((a, b) => b.score - a.score || a.id.localeCompare(b.id));

      if (scored.length > 0) {
        const chosen = pickWithCalibratedVariety(scored, 0.9, 4, 0.38);
        return { championId: chosen.id };
      }
    }

    return { championId: available[0].id };
  }

  // PICK: tomar el núcleo de recommendDecision y reoptimizar asignación flex sin hindsight
  const myFilledSlots = myPicks.filter(p => Boolean(p?.championId));
  const myConfirmedRoles = new Set<Role>();
  myFilledSlots.forEach(p => {
    if (p.isAssigned !== false && p.role) myConfirmedRoles.add(p.role);
  });
  const myOpenRoles: Role[] =
    myFilledSlots.length >= 5 ? [] : ALL_ROLES.filter(r => !myConfirmedRoles.has(r));

  if (myOpenRoles.length === 0) {
    return { championId: available[0].id, intendedRole: 'MID' };
  }

  const pickOutcomes = sharedDecision.all.filter(
    o => o.action.kind === 'PICK' && Boolean(o.action.role) && !o.prunedEarly
  );
  const isReliableStanding = (s?: string) => !s || s === 'ESTABLECIDO' || s === 'FLEX_VIABLE';
  const reliableOutcomes = pickOutcomes.filter(o => isReliableStanding(o.roleStanding));
  const candidateOutcomes =
    reliableOutcomes.length > 0
      ? reliableOutcomes
      : pickOutcomes.length > 0
      ? pickOutcomes
      : sharedDecision.all.filter(o => o.action.kind === 'PICK');

  const aiRivalScouting = Boolean(teamPrep && teamPrep.ownSide !== side && teamPrep.hasRivalData);
  const canMasteryDeny = Boolean(teamPrep && teamPrep.ownSide === enemySide && teamPrep.masteryAware);

  const scoredPicks: { id: string; role: Role; score: number }[] = candidateOutcomes
    .map(o => {
      const champ = findChamp(o.action.championId, available);
      const targetRole = o.action.role;
      if (!champ || !targetRole) return null;

      // Reoptimizar la distribución de roles propios existentes + nuevo pick
      const hypotheticalSlots = [
        ...myFilledSlots,
        {
          championId: champ.id,
          role: targetRole,
          isAssigned: false,
        },
      ];
      const optimalTeam = resolveOptimalTeamRoles(hypotheticalSlots, enemyPicks, {
        includeConfirmed: false,
        teamPrep,
        teamSide: side,
      });
      const assignedRole = optimalTeam.assignmentByChamp[normalizeChampionKey(champ.id)] || targetRole;
      const assignedAssess = getRoleViabilityAssessment(champ.id, assignedRole, champ.tags);
      if (assignedAssess.tier === 'NON_VIABLE') return null;

      let score = rankVal(o);
      const champNorm = normalizeChampionKey(champ.id);
      if (aiRivalScouting && (assignedAssess.tier === 'PRIMARY_STANDARD' || assignedAssess.tier === 'VIABLE_FLEX' || assignedAssess.tier === 'SITUATIONAL_FLEX')) {
        const rs = teamPrep!.rivalScoutingByRole[assignedRole]?.[champNorm];
        if (rs) {
          score += Math.min(0.65, rs.weightDelta * 0.25);
        }
      } else if (canMasteryDeny && enemyOpenRoles.includes(assignedRole) && assignedAssess.tier === 'VIABLE_FLEX') {
        const oppPp = teamPrep!.ownRoleProfiles[assignedRole]?.[champNorm];
        if (oppPp && (oppPp.masteryDelta ?? 0) > 0.3) {
          score += 0.35;
        }
      }

      return { id: champ.id, role: assignedRole, score };
    })
    .filter((x): x is { id: string; role: Role; score: number } => Boolean(x))
    .sort((a, b) => b.score - a.score || a.id.localeCompare(b.id));

  if (scoredPicks.length === 0) {
    return { championId: available[0].id, intendedRole: myOpenRoles[0] };
  }

  const chosen = pickWithCalibratedVariety(scoredPicks, 1.4, 4, 0.55);
  return {
    championId: chosen.id,
    intendedRole: chosen.role,
  };
}

/**
 * 6. GENERACIÓN AUTÓNOMA DE ESCENARIOS TÁCTICOS
 */
export function generateScenarioDeterministic(
  allChampions?: Champion[],
  playerSide?: Side | 'RANDOM',
  requestedType?: 'PICK' | 'BAN' | 'RANDOM',
  requestedPhase?: 'EARLY' | 'MID' | 'LATE' | 'RANDOM'
): DraftScenario {
  const effectiveChamps = resolveChampList(allChampions);
  const resolvedSide: Side =
    playerSide && playerSide !== 'RANDOM'
      ? playerSide
      : Math.random() < 0.5
      ? 'BLUE'
      : 'RED';

  const resolvedType: 'PICK' | 'BAN' =
    requestedType && requestedType !== 'RANDOM'
      ? requestedType
      : Math.random() < 0.7
      ? 'PICK'
      : 'BAN';

  const resolvedPhase: 'EARLY' | 'MID' | 'LATE' =
    requestedPhase && requestedPhase !== 'RANDOM'
      ? requestedPhase
      : (['EARLY', 'MID', 'LATE'] as const)[Math.floor(Math.random() * 3)];

  const arch =
    CANONICAL_SCENARIO_ARCHETYPES[
      Math.floor(Math.random() * CANONICAL_SCENARIO_ARCHETYPES.length)
    ];

  const scenario = createPristineTacticalScenario(
    effectiveChamps,
    resolvedSide,
    arch.id,
    resolvedType,
    resolvedPhase
  );
  return ensureScenarioConsistency(scenario, effectiveChamps);
}

/**
 * 7. DEBATE TÁCTICO AUTÓNOMO (Evalúa argumentos reales sobre flex, daño, frontline y línea)
 */
export function handleDebateDeterministic(
  state: DraftState,
  selectedChamp: string,
  userDefense: string,
  originalEvaluation: DraftEvaluation
): DebateResponse {
  const currentScore = Math.min(100, Math.max(0, Math.round(originalEvaluation.score || 50)));
  const text = (userDefense || '').toLowerCase();

  if (userDefense && userDefense.length > 300) {
    return {
      finalScore: currentScore,
      aiVerdict: 'La defensa supera el límite de 300 caracteres; se mantiene la evaluación original.',
      agreesWithUser: false,
    };
  }

  const profile = getChampionRoleProfile(selectedChamp);
  const caps = getChampionCapabilities(selectedChamp);
  const ev = originalEvaluation.evidencePackage;
  const playerSide = ev?.draftContext.playerSide || state.playerSide || 'BLUE';
  const alliedPicks = (playerSide === 'BLUE' ? state.bluePicks : state.redPicks) || [];
  const openRoles = ALL_ROLES.filter(r => !alliedPicks.some(p => p.championId && p.role === r));

  // Flex argument validation
  if (/flex|ambig|ocult|rotar|línea/i.test(text)) {
    const isLateTurn = state.turnIndex >= 16;
    const hasOpenAltRole = profile.isFlex && profile.plausibleRoles.some(r => openRoles.includes(r));
    if (profile.isFlex && !isLateTurn && hasOpenAltRole && currentScore < 82) {
      const adjusted = Math.min(92, currentScore + 5);
      return {
        finalScore: adjusted,
        agreesWithUser: true,
        aiVerdict: `Argumento táctico válido: ${selectedChamp} conserva flexibilidad real entre (${profile.plausibleRoles.join('/')}) con slots aliados aún abiertos en este turno temprano, dificultando la respuesta directa rival. Se ajusta la puntuación a ${adjusted}/100.`,
      };
    }
    return {
      finalScore: currentScore,
      agreesWithUser: false,
      aiVerdict: isLateTurn
        ? `La ambigüedad flex no aplica en fase tardía del draft cuando las líneas ya están prácticamente definidas. Se mantiene ${currentScore}/100.`
        : `${selectedChamp} no cuenta con ambigüedad multi-rol suficiente sobre los carriles aliados abiertos en este estado del tablero. Se mantiene ${currentScore}/100.`,
    };
  }

  // Frontline / engage / peel argument
  if (/frontline|tanque|peel|pelado|iniciaci|engage|desenganche/i.test(text)) {
    const reallyHasTool =
      caps.utility.inflatedResistancesTank ||
      caps.offensive.hasAOEInitiation ||
      caps.crowdControl.hasDisengagePeel ||
      caps.crowdControl.createsAntiDashZone;
    if (reallyHasTool && ev?.compositionEvidence.roleEconomy?.coherenceVerdict === 'COHERENT_COMPENSATION' && currentScore < 80) {
      const adjusted = Math.min(88, currentScore + 4);
      return {
        finalScore: adjusted,
        agreesWithUser: true,
        aiVerdict: `Coherencia estructural confirmada: ${selectedChamp} efectivamente aporta la herramienta solicitada y el resto de la composición compensa el recurso en otro carril. Puntuación ajustada a ${adjusted}/100.`,
      };
    }
    return {
      finalScore: currentScore,
      agreesWithUser: false,
      aiVerdict: `Las propiedades mecánicas verificadas de ${selectedChamp} y el estado de la composición ya fueron ponderadas en la evaluación base. El veredicto de ${currentScore}/100 se mantiene.`,
    };
  }

  return {
    finalScore: currentScore,
    agreesWithUser: false,
    aiVerdict: `Lectura registrada: la evaluación determinista pondera tanto el emparejamiento directo (${ev?.scoreAuthority.engineLaneValue ?? currentScore}/100) como la estructura 5v5 (${ev?.scoreAuthority.engineCompositionValue ?? currentScore}/100). Se mantiene ${currentScore}/100.`,
  };
}

/**
 * 8. RESUMEN PEDAGÓGICO POST-DRAFT AUTÓNOMO (Cero atribución ajena, Cero sesgo futuro)
 */
export function generateDraftLearningSummaryDeterministic(
  history: DraftDecisionHistoryItem[],
  finalDraftState: DraftState,
  allChampions?: Champion[]
): DraftLearningSummary {
  const effectiveChampions = resolveChampList(allChampions);
  const playerSide = finalDraftState?.playerSide || 'BLUE';

  let userDecisions = (history || []).filter(h => h.actor === 'USER');
  if (userDecisions.length === 0 && history && history.length > 0) {
    userDecisions = history.filter(h => {
      if (h.actor && h.actor !== 'USER') return false;
      if (h.side !== playerSide) return false;
      const slot = [...(finalDraftState?.bluePicks || []), ...(finalDraftState?.redPicks || [])].find(
        p => p.championId?.toLowerCase() === h.championId.toLowerCase()
      );
      if (slot && slot.actor && slot.actor !== 'USER') return false;
      if (finalDraftState?.banAttributions?.[h.championId] && finalDraftState.banAttributions[h.championId] !== 'USER') {
        return false;
      }
      return true;
    });
  }

  if (userDecisions.length === 0 && finalDraftState) {
    const myPicks = (playerSide === 'BLUE' ? finalDraftState.bluePicks : finalDraftState.redPicks) || [];
    const myBans = (playerSide === 'BLUE' ? finalDraftState.blueBans : finalDraftState.redBans) || [];
    const userPicks = myPicks.filter(p => p.championId && p.actor === 'USER');
    const userBans = myBans.filter(b => b && finalDraftState.banAttributions?.[b] === 'USER');
    userDecisions = [
      ...userBans.map((b, i) => ({
        turnIndex: i,
        type: 'BAN' as const,
        side: playerSide,
        championId: b,
        actor: 'USER' as DecisionActor,
      })),
      ...userPicks.map((p, i) => ({
        turnIndex: i + 10,
        type: 'PICK' as const,
        side: playerSide,
        championId: p.championId!,
        role: p.role || undefined,
        actor: 'USER' as DecisionActor,
      })),
    ];
  }

  const userBans = userDecisions.filter(d => d.type === 'BAN');
  const userBansFeedback: UserBanFeedback[] = userBans.map(b =>
    evaluateContextualBan({
      bannedChampId: b.championId,
      turnIndex: b.turnIndex,
      banningSide: b.side,
      playerSide,
      stateAtBanTime: buildBoardStateAtTurn(finalDraftState, b.turnIndex),
      allChampions: effectiveChampions,
      finalDraftState,
    })
  );

  const myPicksSlots = (playerSide === 'BLUE' ? finalDraftState?.bluePicks : finalDraftState?.redPicks) || [];
  const myBansList = (playerSide === 'BLUE' ? finalDraftState?.blueBans : finalDraftState?.redBans) || [];
  const preRevealedUserTurns =
    myPicksSlots.filter(p => Boolean(p?.championId && p.actor === 'PRE_REVEALED')).length +
    myBansList.filter(b => Boolean(b && finalDraftState?.banAttributions?.[b] === 'PRE_REVEALED')).length;
  const totalSideTurns = DRAFT_ORDER.filter(t => t.side === playerSide).length;
  const expectedUserActionCount = Math.max(1, totalSideTurns - preRevealedUserTurns);
  const sessionMode: DraftLearningSummary['sessionMode'] =
    userDecisions.length === 0
      ? 'SIMULATION_ONLY'
      : userDecisions.length < expectedUserActionCount
      ? 'PARTIAL_USER'
      : 'COMPLETE_USER';

  const isFinalCompletedDraft = (finalDraftState?.turnIndex || 0) >= DRAFT_ORDER.length;
  const resolvedBlueFinal = isFinalCompletedDraft
    ? resolveOptimalTeamRoles(finalDraftState.bluePicks || [], finalDraftState.redPicks || [], { includeConfirmed: false }).assignmentByChamp
    : null;
  const resolvedRedFinal = isFinalCompletedDraft
    ? resolveOptimalTeamRoles(finalDraftState.redPicks || [], finalDraftState.bluePicks || [], { includeConfirmed: false }).assignmentByChamp
    : null;

  const blueTeam = (finalDraftState.bluePicks || [])
    .filter(p => Boolean(p?.championId))
    .map(p => ({
      championId: p.championId!,
      role: resolvedBlueFinal?.[normalizeChampionKey(p.championId!)] || (p.role || 'MID') as Role,
      roleConfirmed: isFinalCompletedDraft ? true : p.isAssigned !== false,
    }));
  const redTeam = (finalDraftState.redPicks || [])
    .filter(p => Boolean(p?.championId))
    .map(p => ({
      championId: p.championId!,
      role: resolvedRedFinal?.[normalizeChampionKey(p.championId!)] || (p.role || 'MID') as Role,
      roleConfirmed: isFinalCompletedDraft ? true : p.isAssigned !== false,
    }));
  const hasBoardPicks = blueTeam.length > 0 || redTeam.length > 0;
  const blueComp = evaluateCompositionValue({ allyTeam: blueTeam, enemyTeam: redTeam, draft: isFinalCompletedDraft ? undefined : finalDraftState, allySide: 'BLUE' });
  const redComp = evaluateCompositionValue({ allyTeam: redTeam, enemyTeam: blueTeam, draft: isFinalCompletedDraft ? undefined : finalDraftState, allySide: 'RED' });

  // Lectura ejecutiva: estructura lograda, ejecutabilidad real, vulnerabilidades decisivas, decisiones y aprendizaje.
  const readTeam = (comp: typeof blueComp, count: number) => {
    if (count === 0) {
      return { primary: undefined, label: 'sin selecciones suficientes', executable: false, gaps: [] as string[], realizableLabels: [] as string[] };
    }
    const plans = comp.detailedPlans || [];
    const primary = plans.find(pl => pl.winCondition === comp.primaryWinCondition) || [...plans].sort((x, y) => y.score - x.score)[0];
    const label = primary ? WIN_CONDITION_LABELS_ES[primary.winCondition] || primary.winCondition : 'sin plan definido';
    const executable = Boolean(primary?.realizable);
    const gaps = (primary?.limitations || []).slice(0, 2);
    const realizableLabels = plans.filter(pl => pl.realizable).map(pl => WIN_CONDITION_LABELS_ES[pl.winCondition] || pl.winCondition);
    return { primary, label, executable, gaps, realizableLabels };
  };
  const bt = readTeam(blueComp, blueTeam.length);
  const rt = readTeam(redComp, redTeam.length);
  const mine = playerSide === 'BLUE' ? bt : rt;
  const theirs = playerSide === 'BLUE' ? rt : bt;
  const describe = (t: ReturnType<typeof readTeam>, simulatedPrefix = false) => {
    if (t.label === 'sin selecciones suficientes') {
      return 'Sin selecciones suficientes en el tablero para proyectar una condición de victoria.';
    }
    const body = t.executable
      ? `${t.label}: ejecutable con las herramientas presentes${t.realizableLabels.length > 1 ? ` (también: ${t.realizableLabels.filter(l => l !== t.label).slice(0, 2).join(', ')})` : ''}.`
      : `${t.label}: incompleta, no está respaldada${t.gaps.length ? ` — ${t.gaps.join('; ')}` : ''}.`;
    return simulatedPrefix ? `[Simulación automática] ${body}` : body;
  };

  if (sessionMode === 'SIMULATION_ONLY') {
    const sessionNotice =
      'Simulación automática sin decisiones reales del usuario (0 turnos propios): no se calcula puntaje personal ni se atribuyen picks o bans automáticos al jugador.';
    return {
      overallDraftValue: undefined,
      sessionMode: 'SIMULATION_ONLY',
      userActionCount: 0,
      expectedUserActionCount,
      sessionNotice,
      whatYouDidWell: [],
      keyMistakes: [],
      draftEvolution: 'Tablero completado automáticamente o desde escenario base sin turnos manuales del usuario (0 decisiones registradas).',
      compositionEvolution: hasBoardPicks
        ? `Lectura estructural del tablero simulado (sin autoría del usuario) — Azul: ${describe(bt)} Rojo: ${describe(rt)}`
        : 'Tablero sin selecciones suficientes para lectura de composición.',
      winConditions: {
        blue: describe(bt, true),
        red: describe(rt, true),
      },
      keyDecisions: [],
      nextFocus: ['Jugá tus turnos manualmente para generar un diagnóstico y evaluación personal real.'],
      strongestDecision: null,
      biggestMistake: null,
      userBansFeedback: [],
      recurringPattern: 'Sesión automática sin decisiones registradas del usuario.',
      keyLesson: 'Simulación automática sin decisiones del usuario: el estado final no evalúa desempeño personal.',
    };
  }

  const bestUserAction = [...userDecisions].sort((a, b) => (b.score ?? 70) - (a.score ?? 70))[0];
  const worstUserAction = [...userDecisions].sort((a, b) => (a.score ?? 70) - (b.score ?? 70))[0];

  const strongestDecision = bestUserAction
    ? {
        championId: bestUserAction.championId,
        role: bestUserAction.role,
        turnIndex: bestUserAction.turnIndex,
        whyItWorked: sanitizeCompetitiveProse(
          bestUserAction.insight?.keyReason ||
            `Decisión destacada del usuario en Turno ${bestUserAction.turnIndex + 1} (${bestUserAction.type} de ${bestUserAction.championId}) que fortaleció el plan del equipo.`
        ),
        conceptMastered:
          bestUserAction.insight?.strategicConcept ||
          (bestUserAction.type === 'BAN' ? 'Denegación Contextual de Amenazas' : 'Coherencia de Prioridad en Draft'),
        actor: 'USER' as DecisionActor,
      }
    : null;

  const biggestMistake =
    worstUserAction && typeof worstUserAction.score === 'number' && worstUserAction.score < 65
      ? {
          championId: worstUserAction.championId,
          role: worstUserAction.role,
          turnIndex: worstUserAction.turnIndex,
          whatWentWrong: sanitizeCompetitiveProse(
            worstUserAction.insight?.whatYouMissed ||
              `Selección comprometida en Turno ${worstUserAction.turnIndex + 1} con fricciones estructurales frente al tablero rival.`
          ),
          criticalBlindspot:
            worstUserAction.insight?.strategicConcept || 'Compromiso posicional frente a demandas globales del 5v5',
          betterPick: worstUserAction.insight?.betterAlternative?.championId || null,
          actor: 'USER' as DecisionActor,
        }
      : null;

  const scoredDecisions = userDecisions.map(d => d.score).filter((s): s is number => typeof s === 'number');
  const avgUserScore =
    scoredDecisions.length > 0
      ? Math.round(scoredDecisions.reduce((acc, v) => acc + v, 0) / scoredDecisions.length)
      : sessionMode === 'COMPLETE_USER'
      ? playerSide === 'BLUE'
        ? blueComp.compositionValue
        : redComp.compositionValue
      : undefined;

  const sessionNotice =
    sessionMode === 'PARTIAL_USER'
      ? `Draft parcial: solo ${userDecisions.length} de ${expectedUserActionCount} turnos fueron ejecutados por el usuario; los turnos restantes fueron simulados o pre-cargados y no se atribuyen al usuario.`
      : undefined;

  const userRoleSwaps = (finalDraftState?.timeline || []).filter(
    e =>
      e.actionType === 'ROLE_SWAP' &&
      e.actor === 'USER' &&
      e.provisionalRole &&
      e.finalRole &&
      e.provisionalRole !== e.finalRole
  );

  // Solo se acredita lo que tenía respaldo del propio análisis de ese turno (insight del turno), nunca por el resultado final.
  const wellDone = userDecisions
    .filter(d => typeof d.score === 'number' && d.score >= 75 && d.insight?.keyReason)
    .slice(0, 2)
    .map(d => `${d.type === 'BAN' ? 'Ban' : 'Pick'} ${d.championId}: ${sanitizeCompetitiveProse(d.insight!.keyReason!)}`);
  const swapCredits = userRoleSwaps
    .filter(s => {
      const fromAssess = getRoleViabilityAssessment(s.championId, s.provisionalRole!);
      const toAssess = getRoleViabilityAssessment(s.championId, s.finalRole!);
      return toAssess.flexScore >= fromAssess.flexScore + 15;
    })
    .slice(0, 3)
    .map(
      s =>
        `Reasignación de rol de ${s.championId} (${s.provisionalRole} → ${s.finalRole}): ajustó el campeón a una posición viable y ordenó el carril.`
    );
  const strengths = sessionMode === 'COMPLETE_USER' && mine.executable ? [`Plan ejecutable: ${mine.label}.`] : [];
  const credit = [...strengths, ...swapCredits, ...wellDone].slice(0, 5);
  const vulnerabilities =
    sessionMode === 'COMPLETE_USER'
      ? [
          ...(!mine.executable ? [`El plan principal (${mine.label}) no está respaldado${mine.gaps.length ? `: ${mine.gaps.join('; ')}` : ''}.`] : []),
          ...((playerSide === 'BLUE' ? blueComp : redComp).strategicDisadvantages || []).slice(0, 1),
        ]
      : [];
  const mistakes = (biggestMistake ? [biggestMistake.whatWentWrong] : []).concat(vulnerabilities).slice(0, 3);
  const swapEvolutionSuffix =
    userRoleSwaps.length > 0
      ? ` Reasignaciones de rol: ${userRoleSwaps.map(s => `${s.championId} (${s.provisionalRole} → ${s.finalRole})`).join(', ')}.`
      : '';
  const chronologicalKeyDecisions = [
    ...userDecisions.map(u => ({
      order: u.turnIndex,
      text: `${u.type === 'BAN' ? 'Ban' : 'Pick'} ${u.championId}${u.role ? ` (${u.role})` : ''}, turno ${u.turnIndex + 1}${typeof u.score === 'number' ? ` — ${u.score}/100` : ''}`,
    })),
    ...userRoleSwaps.map(s => ({
      order: Math.max(0, s.turnNumber - 0.5),
      text: `Swap de rol ${s.championId} (${s.provisionalRole} → ${s.finalRole}), tras turno ${s.turnNumber}`,
    })),
  ]
    .sort((a, b) => a.order - b.order)
    .slice(0, 6)
    .map(entry => entry.text);

  return {
    overallDraftValue: avgUserScore,
    sessionMode,
    userActionCount: userDecisions.length,
    expectedUserActionCount,
    sessionNotice,
    whatYouDidWell: credit.length ? credit : ['Ninguna decisión del usuario tuvo respaldo suficiente en su turno como para destacarla.'],
    keyMistakes: mistakes.length ? mistakes : ['No se identificó un error estratégico atribuible al usuario con la información disponible en sus turnos.'],
    draftEvolution:
      (sessionMode === 'PARTIAL_USER'
        ? `Evaluación parcial (${userDecisions.length}/${expectedUserActionCount} turnos propios): ${userDecisions.map(u => `${u.type === 'BAN' ? 'ban' : 'pick'} ${u.championId}`).join(', ')}.`
        : `Decisiones del usuario: ${userDecisions.map(u => `${u.type === 'BAN' ? 'ban' : 'pick'} ${u.championId}`).join(', ')}.`) +
      swapEvolutionSuffix,
    compositionEvolution: `Azul: ${describe(bt)} Rojo: ${describe(rt)}`,
    winConditions: { blue: describe(bt), red: describe(rt) },
    keyDecisions: chronologicalKeyDecisions,
    nextFocus: mine.executable
      ? [`Asegurar que el rival no pueda desarmar ${mine.label}: revisá sus respuestas (${theirs.label}).`]
      : [`Antes de apostar por ${mine.label}, verificá que estén las herramientas: ${mine.gaps[0] || 'faltan piezas confirmadas'}.`],
    strongestDecision: strongestDecision && typeof bestUserAction?.score === 'number' && bestUserAction.score >= 75 ? strongestDecision : null,
    biggestMistake,
    userBansFeedback,
    recurringPattern: 'Una sola partida: no hay patrón recurrente que afirmar.',
    keyLesson:
      sessionMode === 'PARTIAL_USER'
        ? `Diagnóstico parcial sobre ${userDecisions.length} de ${expectedUserActionCount} turnos propios: en el tablero final, el plan principal (${mine.label}) ${mine.executable ? 'cuenta con respaldo estructural' : `queda incompleto${mine.gaps[0] ? ` (${mine.gaps[0]})` : ''}`}.`
        : mine.executable
        ? `Tu composición tiene un plan ejecutable (${mine.label}); el rival responde con ${theirs.label}${theirs.executable ? '' : ', que no está respaldada'}.`
        : `El plan principal (${mine.label}) no estaba respaldado por la composición final${mine.gaps[0] ? `: ${mine.gaps[0]}` : ''}.`,
  };
}

/**
 * 9. UTILIDADES PARA LABORATORIOS COMPETITIVOS (Counterpick Lab, Mechanical Lab, Comp Builder Lab)
 */
import { assessCounter, type CounterVerdict } from './counterpickVerdict';
import { evaluatePair } from './interactions';

export interface CounterpickLabCandidate {
  champion: Champion;
  laneValue: number;
  verdict: string;
  volatility: string;
  viabilityTier: string;
  advantages: string[];
  disadvantages: string[];
  counterplay: string[];
  matchupExplanation: string;
  mechanicalEdges: MechanicalInteractionResult[];
  /** Evidencia causal (interacciones de nivel 1-2 de la habilidad que responde a algo del rival) */
  causalEvidence?: string[];
  counterVerdict?: CounterVerdict;
  counterVerdictLabel?: string;
  concreteEvidence?: string[];
  concreteCosts?: string[];
  /** Puntuación con la que se ordena la lista: laneValue menos el coste de jugar el campeón en un rol poco habitual. */
  rankScore: number;
  /** Presencia del campeón en ese rol en ladder Diamante 4+ (null = sin datos). */
  rolePresence: RoleTier | null;
  /** Puntos descontados de laneValue por rol poco habitual. */
  roleFitPenalty: number;
}

/** Puntuación mínima para que un campeón aparezca como respuesta en el Counterpick Lab. */
export const MIN_COUNTER_RANK_SCORE = 47;

export function findCounterpicksDeterministic(params: {
  role: Role;
  enemyChampionId: string;
  allyBotPartnerId?: string;
  enemyBotPartnerId?: string;
  excludeIds?: string[];
  limit?: number;
  roster?: Champion[];
  /** EXPERIMENTAL (default apagado, Tanda 4B): no descarta NON_VIABLE/RARE/sin datos ni aplica penalización fija FRINGE. */
  universalRoles?: boolean;
}): CounterpickLabCandidate[] {
  const { role, enemyChampionId, allyBotPartnerId, enemyBotPartnerId, excludeIds = [], limit = 12, roster, universalRoles = false } = params;
  const effectiveRoster = roster && roster.length > 0 ? roster : OFFICIAL_173_CHAMPIONS;
  const exclude = new Set(excludeIds.map(e => e.toLowerCase()));
  exclude.add(enemyChampionId.toLowerCase());
  const enemyChamp = findChamp(enemyChampionId, effectiveRoster);
  if (!enemyChamp) return [];

  const results: CounterpickLabCandidate[] = [];

  for (const cand of effectiveRoster) {
    if (exclude.has(cand.id.toLowerCase())) continue;
    const viability = getRoleViabilityAssessment(cand.id, role, cand.tags);
    if (!universalRoles && viability.tier === 'NON_VIABLE') continue;
    // Solo campeones con presencia real en ese rol según distribución pura de popularidad; si no hay datos, viabilidad estática.
    const presence = ladderRoleTier(cand.id, role);
    if (!universalRoles && (presence === 'RARE' || (presence === null && ladderRoleField(role, 1).length > 0))) continue;

    const isBot = role === 'ADC' || role === 'SUPPORT';
    const partnerRole: Role = role === 'ADC' ? 'SUPPORT' : 'ADC';
    const allyPartner = isBot && allyBotPartnerId ? { championId: allyBotPartnerId, role: partnerRole } : undefined;
    const enemyPartner = isBot && enemyBotPartnerId ? { championId: enemyBotPartnerId, role: partnerRole } : undefined;
    const laneRes = calculateLaneValue({
      ally: { championId: cand.id, role },
      opponent: { championId: enemyChamp.id, role },
      // Para ADC los compañeros son supports (allySupport/opponentSupport); para SUPPORT son ADC (allyAdc/opponentAdc).
      ...(role === 'ADC' ? { allySupport: allyPartner, opponentSupport: enemyPartner } : {}),
      ...(role === 'SUPPORT' ? { allyAdc: allyPartner, opponentAdc: enemyPartner } : {}),
    });

    const allMech = evaluateAllMechanicalInteractions(cand, enemyChamp, {
      relationshipType: 'ENEMY',
      roleA: role,
      roleB: role,
    });
    const edges = allMech.filter(m => m.advantagedChampId?.toLowerCase() === cand.id.toLowerCase());

    // Jugar un campeón en un rol poco habitual cuesta ejecución (runas, objetos, oleadas): marginal −6; si además es <20% de sus partidas −2.
    const ownShare = ladderRoleShare(cand.id, role)?.share;
    const roleFitPenalty = universalRoles ? 0 : (presence === 'FRINGE' ? 6 : 0) + (ownShare !== undefined && ownShare < 0.2 ? 2 : 0);
    // Evidencia empírica Diamante 4+ de este cruce de líneas (la victoria de partida incluye al resto del equipo, pero un cruce con muestra grande pesa más que una regla de kit: tope ±10 con ≥30 partidas, ±6 con 20-29).
    const lm = ladderMatchup(role, cand.id, enemyChamp.id);
    let ladderEv: string | undefined, ladderCost: string | undefined, ladderExtra = 0;
    if (lm && lm.games >= 20) {
      const shrunk = (lm.winRate * lm.games + 20) / (lm.games + 40);
      // Un cruce con muestra sólida y claramente perdedor en Diamante 4+ no es una respuesta, diga lo que diga el kit.
      if (lm.games >= 30 && shrunk < 0.475) continue;
      if (lm.games >= 20 && lm.winRate < 0.44) continue;
      const cap = lm.games >= 30 ? 14 : 8;
      ladderExtra = Math.max(-cap, Math.min(cap, (shrunk - 0.5) * 130));
      const pct = Math.round(lm.winRate * 100), n = Math.round(lm.games);
      if (shrunk >= 0.54) ladderEv = `En Diamante 4+ (${n} partidas con este cruce de ${role}) ${cand.name} gana el ${pct}% de las partidas contra ${enemyChamp.name}.`;
      else if (shrunk <= 0.46) ladderCost = `En Diamante 4+ (${n} partidas con este cruce de ${role}) ${cand.name} solo gana el ${pct}% de las partidas contra ${enemyChamp.name}.`;
    }
    // Sin cruce medido: el rendimiento general del campeón en este rol en Diamante 4+ (encogido hacia 50%) aporta hasta ±4.
    if (!lm || lm.games < 20) {
      const lr = ladderChampionStats(cand.id, role);
      if (lr && lr.games >= 60) {
        const shrunkRole = (lr.winRate * lr.games + 50) / (lr.games + 100);
        ladderExtra += Math.max(-4, Math.min(4, (shrunkRole - 0.5) * 80));
      }
    }
    // En líneas de bot, sin conocer a los supports la ventaja es provisional: se atenúa hacia 50 (×0.9 por cada support desconocido).
    const botPartnersUnknown = role === 'ADC' || role === 'SUPPORT' ? (allyBotPartnerId ? 0 : 1) + (enemyBotPartnerId ? 0 : 1) : 0;
    const shrink = Math.pow(0.9, botPartnersUnknown);
    results.push({
      champion: cand,
      rankScore: Math.round((50 + (laneRes.laneValue - 50) * shrink + ladderExtra - roleFitPenalty) * 10) / 10,
      rolePresence: presence,
      roleFitPenalty,
      laneValue: laneRes.laneValue,
      verdict: laneRes.laneVerdict,
      volatility: laneRes.laneVolatility,
      viabilityTier: viability.label,
      advantages: laneRes.advantages,
      disadvantages: ladderCost ? [ladderCost, ...laneRes.disadvantages] : laneRes.disadvantages,
      counterplay: laneRes.counterplay,
      matchupExplanation: sanitizeCompetitiveProse(laneRes.matchupExplanation),
      mechanicalEdges: edges,
      causalEvidence: [
        ...(ladderEv ? [ladderEv] : []),
        ...evaluatePair(cand.id, enemyChamp.id, 'ENEMY')
          .relevant.filter(i => i.tier <= 2 && i.kind !== 'IMPARABLE')
          .map(i => i.headline),
      ],
    });
  }

  const RANK: Record<CounterVerdict, number> = {
    COUNTER_SOLIDO: 5, FAVORABLE_SITUACIONAL: 4, FLEX_RAZONABLE: 3, RESPUESTA_FUNCIONAL: 2, OFF_META_CON_COSTES: 1, NO_RECOMENDABLE: 0,
  };
  const assessed: CounterpickLabCandidate[] = [];
  for (const r of results) {
    // Por debajo de 47 el cruce es desfavorable o neutro-malo: no es una respuesta, aunque el kit tenga alguna herramienta.
    if (r.rankScore < MIN_COUNTER_RANK_SCORE) continue;
    const a = assessCounter(r);
    if (a.verdict === 'NO_RECOMENDABLE') continue;
    assessed.push({
      ...r,
      counterVerdict: a.verdict,
      counterVerdictLabel: a.label,
      concreteEvidence: a.evidence,
      concreteCosts: a.costs,
      advantages: a.evidence,
      matchupExplanation: a.evidence[0] ?? '',
    });
  }
  return assessed
    .sort((a, b) => b.rankScore - a.rankScore || RANK[b.counterVerdict!] - RANK[a.counterVerdict!] || a.champion.id.localeCompare(b.champion.id))
    .slice(0, limit);
}

export const WIN_CONDITION_CATALOG: { id: WinConditionType; label: string; description: string }[] = [
  { id: 'FRONT_TO_BACK_TEAMFIGHT', label: 'Pelea Agrupada Front-to-Back', description: 'Primera línea sólida protegiendo daño sostenido a distancia en choques 5v5.' },
  { id: 'DIVE_ASSASSINATION', label: 'Dive Coordinado a Retaguardia', description: 'Iniciación móvil múltiple para colapsar sobre carries inmóviles rivales.' },
  { id: 'ANTI_DIVE_PEEL', label: 'Anti-Dive y Pelado Defensivo', description: 'Anclaje contra saltos, desenganche y rescate para castigar embestidas enemigas.' },
  { id: 'WOMBO_COMBO', label: 'Wombo Combo en Área', description: 'Cadena de control masivo en área sincronizada con daño explosivo AoE.' },
  { id: 'POKE_SIEGE', label: 'Poke y Asedio a Distancia', description: 'Desgaste a largo alcance y limpieza de oleadas para controlar asedios y entradas.' },
  { id: 'SPLIT_PUSH_PRESSURE', label: 'Presión Lateral 1-3-1 (Split Push)', description: 'Duelista autónomo en banda lateral apoyado por núcleo de 4 jugadores con desenganche.' },
  { id: 'PICK_ISOLATION', label: 'Aislamiento y Picks en Rotación', description: 'Control puntual de largo alcance y ráfaga rápida para capturar objetivos fuera de posición.' },
  { id: 'CATCH_COLLAPSE', label: 'Emboscada y Colapso Numérico', description: 'Herramientas de iniciación sorpresiva para forzar superioridad numérica antes del objetivo.' },
  { id: 'PROTECT_THE_HYPERCARRY', label: 'Protección de Hipercarry', description: 'Escudos, esteroides y múltiple capa defensiva centrada en un tirador de escalado extremo.' },
  { id: 'SCALING_INSURANCE', label: 'Seguro de Escalado Tardío', description: 'Curva superior de crecimiento hacia minuto 25+ compensada con limpieza defensiva temprana.' },
  { id: 'OBJECTIVE_CONTROL', label: 'Control de Foso y Objetivos', description: 'Zonificación de accesos estrechos y DPS sostenido constante sobre Dragón y Barón.' },
  { id: 'EARLY_TEMPO_SNOWBALL', label: 'Tempo Temprano y Snowball', description: 'Prioridad inmediata en múltiples carriles y escaramuzas fuertes en primeros 15 minutos.' },
  { id: 'DISENGAGE_COUNTER_ENGAGE', label: 'Desenganche y Contra-Iniciación', description: 'Neutraliza la entrada enemiga reiniciando la pelea para castigar en el contraataque.' },
  { id: 'SIDE_LANE_PRESSURE', label: 'Presión Constante de Carriles Laterales', description: 'Generación continua de ventajas de oleada y rotación en bandas para dividir al rival.' },
];
