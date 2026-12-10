/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * Capa 3 — Autonomous Strategic Reasoning & Explainability Engine.
 * Zero dependency on Gemini or external APIs.
 * Transforms deterministic evidence packages into causal competitive decisions
 * and full traceability records (Section 1 & Section 13).
 */

import {
  DraftEvidencePackage,
  StrategicReasoningSummary,
  DecisionTraceability
} from '../types/draftEvidence';
import { getAbilityEffectProfile } from '../utils/abilityEffectProfiles';
import { getChampionCapabilities } from '../utils/championCapabilities';
import { getChampionLaneProfile } from '../utils/championLaneProfiles';
import { BUNDLED_PATCH_VERSION } from '../utils/patchKnowledgeService';
import { WIN_CONDITION_LABELS_ES } from './strategicStateEngine';

const winConEs = (wc?: string) => (wc && WIN_CONDITION_LABELS_ES[wc]) || wc || 'plan de composición';
const winConStateEs = (state?: string) =>
  state === 'CLEAR_WIN_CONDITION'
    ? 'consolidada'
    : state === 'WEAK_WIN_CONDITION'
    ? 'frágil'
    : 'en definición';

/**
 * Generates contextual competitive strategic reasoning directly from factual evidence.
 */
export function buildStrategicReasoning(
  ev: DraftEvidencePackage,
  goal?: string
): StrategicReasoningSummary {
  const champName = ev.selectedChampion.championName;
  const role = ev.selectedChampion.role;
  const comp = ev.compositionEvidence;
  const lane = ev.laneEvidence;
  const dmg = ev.damageContribution;
  const completeness = comp.draftCompleteness;
  const remainingAllies = ev.draftContext.remainingPicksCount.ally;

  const teamNeeds: string[] = [];
  const functioningConditions: string[] = [];
  const exploitableWeaknesses: string[] = [];
  const threatsToAvoid: string[] = [];
  const nextPickPriorities: string[] = [];

  // 1. Composition needs & missing functions (strictly respecting partial drafts + urgency)
  const strategicState = ev.teamStrategicState;
  const pickDelta = ev.pickEvolutionDelta;

  if (strategicState) {
    const urgent = strategicState.classifiedNeeds.filter(n => n.urgency === 'URGENT');
    const deferrable = strategicState.classifiedNeeds.filter(n => n.urgency === 'DEFERRABLE');
    for (const u of urgent.slice(0, 2)) {
      teamNeeds.push(`[Urgente] ${u.label}: ${u.reason}`);
    }
    for (const d of deferrable.slice(0, 2)) {
      teamNeeds.push(`[Diferible] ${d.label}: ${d.reason}`);
    }
    if (strategicState.identity.contradictions.length > 0) {
      teamNeeds.push(`Coherencia: ${strategicState.identity.contradictions[0]}`);
    }
  }

  const missingCore = comp.roleEconomy?.missingCoreFunctions || [];
  if (teamNeeds.length === 0 && missingCore.length > 0) {
    for (const fn of missingCore.slice(0, 3)) {
      teamNeeds.push(`Función estructural pendiente: ${fn}`);
    }
  }

  if (dmg?.compositionContribution.distributionType === 'ALL_PHYSICAL' && !teamNeeds.some(t => /mágic/i.test(t))) {
    teamNeeds.push(
      remainingAllies > 0
        ? 'Daño mágico real en los slots aliados restantes para impedir que el rival acumule armadura sin penalización.'
        : 'Penetración de armadura y ejecución temprana: toda la composición depende de daño físico.'
    );
  } else if (dmg?.compositionContribution.distributionType === 'ALL_MAGIC' && !teamNeeds.some(t => /físic/i.test(t))) {
    teamNeeds.push(
      remainingAllies > 0
        ? 'Fuente de daño físico sostenido en los picks pendientes para presionar estructuras y objetivos.'
        : 'Presión de objetivos y mitigación de resistencia mágica ante daño puramente mágico.'
    );
  }

  if (teamNeeds.length === 0) {
    if (!completeness?.isDraftComplete) {
      teamNeeds.push(
        ...(comp.unresolvedAspects?.slice(0, 2) || ['Consolidar la condición de victoria en las rotaciones restantes.'])
      );
    } else {
      teamNeeds.push(`Ejecución coherente alrededor de ${winConEs(strategicState?.identity.primaryIdentity || comp.primaryWinCondition)}.`);
    }
  }

  // 2. What concrete problem does this pick solve?
  let problemSolved = '';
  if (lane.isOpponentRevealed && lane.directOpponent) {
    if (lane.score >= 56) {
      problemSolved = `Resuelve el emparejamiento directo en ${role} frente a ${lane.directOpponent} (${lane.score}/100): ${lane.advantages[0] || lane.keyFactors[0] || 'control sólido de línea'}.`;
    } else if (comp.score >= 58) {
      problemSolved = `Prioriza el encaje colectivo 5v5 (${comp.score}/100) aportando a ${winConEs(comp.primaryWinCondition)} pese a ceder iniciativa directa frente a ${lane.directOpponent}.`;
    } else {
      problemSolved = `Cubre la asignación de ${role} contra ${lane.directOpponent} aportando ${ev.selectedChampion.capabilitiesSummary.damageStyle} al tablero actual.`;
    }
  } else if (ev.selectedChampion.isFlex && ev.selectedChampion.isStandardPosition) {
    problemSolved = `Mantiene flexibilidad multi-rol (${ev.selectedChampion.plausibleRoles.join('/')}) sin exponer un matchup directo temprano en ${role}.`;
  } else if (dmg?.compositionContribution.distributionType === 'DUAL_PHYSICAL_MAGIC') {
    const styleLabelEs =
      dmg.championContribution.primaryStyle === 'MAGIC'
        ? 'de daño mágico'
        : dmg.championContribution.primaryStyle === 'PHYSICAL'
        ? 'de daño físico'
        : dmg.championContribution.primaryStyle === 'MIXED'
        ? 'de daño mixto'
        : 'de daño verdadero';
    problemSolved = `Aporta balance físico/mágico al equipo actual mediante perfil ${styleLabelEs} individual sin comprometer la optimización de daño.`;
  } else {
    problemSolved = `Asegura estabilidad operativa en ${role} (${lane.score}/100) dentro del plan ${winConEs(comp.primaryWinCondition)}.`;
  }

  if (goal && /flex|ambig/i.test(goal) && !ev.selectedChampion.isFlex) {
    problemSolved = `Fija la posición de ${role} con perfil estable, aunque no conserva ambigüedad multi-rol para el objetivo planteado.`;
  }

  // 3. What concrete problem or cost does this pick create?
  let problemCreated = '';
  const concreteConstraint = (comp.executionConstraints || []).find(
    (c) => !/^Condición de victoria en definición/i.test(c)
  );
  const compDisadvantage = (comp.strategicDisadvantages || [])[0];
  const identityContradiction = strategicState?.identity?.contradictions?.[0];
  const firstEnemyThreat = ev.mechanicalInteractions.enemyThreats?.[0]?.description;
  const firstConditionalRisk = (comp.conditionalRisks || [])[0];
  if (lane.blindPickBreakdown && (lane.blindPickBreakdown.viabilityTier === 'NON_VIABLE' || lane.blindPickBreakdown.viabilityTier === 'STRUCTURALLY_COSTLY')) {
    problemCreated = lane.blindPickBreakdown.structuralCost || lane.blindPickBreakdown.executionRisk;
  } else if (concreteConstraint) {
    problemCreated = concreteConstraint;
  } else if (identityContradiction) {
    problemCreated = identityContradiction;
  } else if (compDisadvantage) {
    problemCreated = compDisadvantage;
  } else if (lane.disadvantages && lane.disadvantages.length > 0) {
    problemCreated = lane.disadvantages[0];
  } else if (firstEnemyThreat) {
    problemCreated = firstEnemyThreat;
  } else if (firstConditionalRisk) {
    problemCreated = firstConditionalRisk;
  } else {
    problemCreated = 'Sin fricciones estructurales graves detectadas; expuesto únicamente a respuestas directas en picks posteriores.';
  }

  // 4. Functioning conditions (prerequisites for pick, tempo, access & win condition)
  const activePlans = comp.detectedWinConditions || [];
  const primaryPlan = activePlans[0];
  if (primaryPlan?.prerequisites && primaryPlan.prerequisites.length > 0) {
    functioningConditions.push(...primaryPlan.prerequisites.slice(0, 2));
  }
  if (strategicState?.tempo?.snowballVsStabilization) {
    functioningConditions.push(strategicState.tempo.snowballVsStabilization);
  }
  if (strategicState?.accessAndControl?.damageProtectionNote) {
    functioningConditions.push(strategicState.accessAndControl.damageProtectionNote);
  }
  if (ev.mechanicalInteractions.alliedSynergies.length > 0) {
    const topSyn = ev.mechanicalInteractions.alliedSynergies[0];
    functioningConditions.push(`Coordinar ${topSyn.sourceChampion} + ${topSyn.targetChampion}: ${topSyn.mechanicalEvidence || topSyn.description}`);
  }
  if (functioningConditions.length === 0) {
    functioningConditions.push(`Respetar ventanas de poder en ${role} y sostener visión en río antes de comprometer objetivos.`);
  }

  // 5. Exploitable enemy weaknesses & concrete threats to avoid
  for (const c of ev.mechanicalInteractions.enemyCounters.slice(0, 2)) {
    exploitableWeaknesses.push(`${c.targetChampion}: ${c.description}`);
  }
  if (exploitableWeaknesses.length === 0 && lane.isOpponentRevealed && lane.directOpponent && lane.advantages[0]) {
    exploitableWeaknesses.push(`En línea frente a ${lane.directOpponent}: ${lane.advantages[0]}.`);
  }
  if (exploitableWeaknesses.length === 0) {
    exploitableWeaknesses.push('El rival aún no revela vulnerabilidades mecánicas críticas fijas en los picks visibles.');
  }

  for (const t of ev.mechanicalInteractions.enemyThreats.slice(0, 2)) {
    threatsToAvoid.push(`${t.sourceChampion}: ${t.description}`);
  }
  if (pickDelta?.enemyBestResponseNow) {
    threatsToAvoid.push(`Respuesta rival habilitada: ${pickDelta.enemyBestResponseNow}`);
  }
  if (threatsToAvoid.length === 0 && comp.conditionalRisks && comp.conditionalRisks.length > 0) {
    threatsToAvoid.push(comp.conditionalRisks[0]);
  }
  if (threatsToAvoid.length === 0) {
    threatsToAvoid.push('Evitar sobreextensión sin visión en rotaciones tempranas.');
  }

  // 6. Concrete next pick priorities based on urgent/deferrable needs & remaining slots
  if (remainingAllies > 0) {
    if (pickDelta?.highestPriorityNextPick) {
      nextPickPriorities.push(pickDelta.highestPriorityNextPick);
    }
    if (strategicState && strategicState.waitingRisk.level !== 'LOW') {
      nextPickPriorities.push(`Riesgo de espera (${strategicState.waitingRisk.level}): ${strategicState.waitingRisk.reason}`);
    }
    if (dmg?.compositionContribution.distributionType === 'ALL_PHYSICAL') {
      nextPickPriorities.push('Priorizar daño mágico consistente en uno de los carriles abiertos.');
    } else if (dmg?.compositionContribution.distributionType === 'ALL_MAGIC') {
      nextPickPriorities.push('Asegurar daño físico sostenido para derribar objetivos épicos y torres.');
    }
    if (!ev.selectedChampion.capabilitiesSummary.isTank && missingCore.some(m => /frontal|frontline|iniciaci/i.test(m))) {
      nextPickPriorities.push('Incorporar ancla frontal o iniciación fiable para absorber la primera línea rival.');
    }
    if (nextPickPriorities.length === 0) {
      nextPickPriorities.push(`Completar los ${remainingAllies} slot(s) aliados restantes reforzando ${winConEs(comp.primaryWinCondition)} sin duplicar debilidades.`);
    }
  } else {
    nextPickPriorities.push('Draft aliado completo: enfocar ejecución en control de visión y preparación de objetivos.');
  }

  // 7. Concise causal trade-off summary
  const tradeOffSummary = pickDelta
    ? `${pickDelta.whatChanged} ${pickDelta.opportunityClosed}`
    : `Gana ${lane.score >= 58 ? `solidez en ${role} (${lane.score}/100)` : `aporte hacia ${winConEs(comp.primaryWinCondition)}`}, a cambio de: ${problemCreated}`;

  return {
    teamNeeds,
    problemSolved,
    problemCreated,
    functioningConditions,
    exploitableWeaknesses,
    threatsToAvoid,
    nextPickPriorities,
    tradeOffSummary
  };
}

/**
 * Builds an auditable, traceable record showing exact data, abilities, rules,
 * hidden information, assumptions, and counterfactual triggers behind the conclusion.
 */
export function buildDecisionTraceability(
  ev: DraftEvidencePackage
): DecisionTraceability {
  const champId = ev.selectedChampion.championId;
  const champName = ev.selectedChampion.championName;
  const role = ev.selectedChampion.role;
  const abilityProf = getAbilityEffectProfile(champId, champName);
  const caps = getChampionCapabilities(champId);
  const laneProf = getChampionLaneProfile(champId);
  const comp = ev.compositionEvidence;
  const ctx = ev.draftContext;

  const dataSourcesUsed: string[] = [
    `Riot Data Dragon Patch ${BUNDLED_PATCH_VERSION} (Base local verificada)`,
    `ChampionCapabilities (${champName}: rango ${caps.attackRange}, daño ${caps.damageProfile.primaryStyle})`,
    `AbilityEffectProfiles (${abilityProf.profileCompleteness || 'EXPLICIT'})`,
    `ChampionLaneProfiles (${champName}: prioridad ${laneProf?.lanePriority || 'MEDIUM'}, waveclear ${laneProf?.waveclear || 'MEDIUM'})`,
    `Motor Determinista (Lane ${ev.scoreAuthority.engineLaneValue} × 0.40 + Comp ${ev.scoreAuthority.engineCompositionValue} × 0.60)`
  ];

  const relevantAbilities: { championId: string; ability: string; effect: string }[] = [];
  for (const app of (abilityProf.appliesStates || []).slice(0, 4)) {
    relevantAbilities.push({
      championId: champName,
      ability: `${app.abilityKey}: ${app.abilityName}`,
      effect: `${app.state} (${app.conditionality || 'MANUAL_ACTIVATION'})`
    });
  }
  if (abilityProf.antiDash) {
    relevantAbilities.push({
      championId: champName,
      ability: `${abilityProf.antiDash.abilityKey}: ${abilityProf.antiDash.abilityName}`,
      effect: abilityProf.antiDash.description
    });
  }
  if (abilityProf.spellShield) {
    relevantAbilities.push({
      championId: champName,
      ability: `${abilityProf.spellShield.abilityKey}: ${abilityProf.spellShield.abilityName}`,
      effect: abilityProf.spellShield.description
    });
  }
  if (abilityProf.projectileWall) {
    relevantAbilities.push({
      championId: champName,
      ability: `${abilityProf.projectileWall.abilityKey}: ${abilityProf.projectileWall.abilityName}`,
      effect: abilityProf.projectileWall.description
    });
  }

  const satisfiedConditions: string[] = [];
  if (ev.laneEvidence.isOpponentRevealed && ev.laneEvidence.directOpponent) {
    satisfiedConditions.push(`Matchup directo confirmado: ${champName} (${role}) vs ${ev.laneEvidence.directOpponent} (${role}).`);
  }
  for (const a of (comp.confirmedAspects || []).slice(0, 3)) {
    satisfiedConditions.push(a);
  }

  const hiddenOrUnknownInfo: string[] = [];
  const hiddenEnemySlots = ctx.enemyRevealedPicks.filter(p => !p.isRoleConfirmed || !p.role);
  if (!ev.laneEvidence.isOpponentRevealed) {
    if (hiddenEnemySlots.length > 0) {
      hiddenOrUnknownInfo.push(`Asignación directa en ${role} sin confirmar entre picks rivales visibles (${hiddenEnemySlots.map(p => p.championId).join(', ')}) o pendiente de cierre.`);
    } else {
      hiddenOrUnknownInfo.push(`Oponente directo en ${role} aún no revelado al momento de la decisión.`);
    }
  }
  if (hiddenEnemySlots.length > 0) {
    hiddenOrUnknownInfo.push(`Roles rivales ocultos/flex sin asignar: ${hiddenEnemySlots.map(p => p.championId).join(', ')}.`);
  }
  if (ctx.remainingPicksCount.ally > 0 || ctx.remainingPicksCount.enemy > 0) {
    hiddenOrUnknownInfo.push(`Slots pendientes por revelar: ${ctx.remainingPicksCount.ally} aliado(s), ${ctx.remainingPicksCount.enemy} rival(es).`);
  }

  const assumptions: string[] = [
    `slot.role ('${role}') es la autoridad absoluta de asignación posicional por encima de etiquetas históricas.`,
    `UNKNOWN ≠ ABSENT: los slots vacíos no se penalizan como carencias permanentes ni asumen counters rivales inexistentes.`
  ];
  if (ev.laneEvidence.blindPickBreakdown) {
    const modeLabel = hiddenEnemySlots.length > 0 ? 'estabilidad provisional' : 'selección a ciegas';
    assumptions.push(`Evaluación por ${modeLabel} ponderando seguridad individual (${ev.laneEvidence.blindPickBreakdown.individualSafety}) y viabilidad en ${role} (${ev.laneEvidence.blindPickBreakdown.roleViabilityScore}).`);
  }

  const appliedRules: string[] = [
    `Autoridad Matemática Central: round(${ev.scoreAuthority.engineLaneValue} × 0.40 + ${ev.scoreAuthority.engineCompositionValue} × 0.60) = ${ev.scoreAuthority.calculatedOverallValue}.`,
    `Desacoplamiento Epistémico: Confianza (${ev.confidence?.score ?? 50}%, ${ev.confidence?.level ?? 'MEDIUM'}) separada del puntaje de rendimiento.`,
    `Separación de Niveles: Aporte individual (${ev.damageContribution?.championContribution.primaryStyle || 'MIXED'}) desacoplado de distribución grupal (${ev.damageContribution?.compositionContribution.distributionType || 'UNRESOLVED'}).`
  ];

  const uncertainAspects: string[] = [
    ...(comp.unresolvedAspects || []),
    ...(comp.conditionalRisks || [])
  ].slice(0, 4);

  const whatWouldChangeConclusion: string[] = [];
  if (ev.pickEvolutionDelta?.alternativeComparison) {
    whatWouldChangeConclusion.push(ev.pickEvolutionDelta.alternativeComparison);
  }
  if (ev.pickEvolutionDelta?.enemyBestResponseNow) {
    whatWouldChangeConclusion.push(`Respuesta rival inmediata: ${ev.pickEvolutionDelta.enemyBestResponseNow}`);
  }
  if (!ev.laneEvidence.isOpponentRevealed) {
    whatWouldChangeConclusion.push(`Si el rival asigna un counter directo de línea a ${role}, el Lane Value (${ev.laneEvidence.score}) cambiaría según ese emparejamiento real.`);
  }
  if (ctx.remainingPicksCount.ally > 0) {
    whatWouldChangeConclusion.push(`Si los ${ctx.remainingPicksCount.ally} picks aliados pendientes cubren las funciones faltantes, la condición de victoria pasaría de ${winConStateEs(comp.winConditionState)} a realizable.`);
  }
  if (ctx.remainingPicksCount.enemy > 0) {
    whatWouldChangeConclusion.push(`Si el rival incorpora daño verdadero/%HP o anclaje anti-dash en sus últimos ${ctx.remainingPicksCount.enemy} picks, aumentarían las restricciones de ejecución.`);
  }
  if (whatWouldChangeConclusion.length === 0) {
    whatWouldChangeConclusion.push('Draft completo con información total: la evaluación solo cambiaría ante reasignación manual de carriles (flex swap) en sala.');
  }

  return {
    dataSourcesUsed,
    relevantAbilities: relevantAbilities.slice(0, 6),
    satisfiedConditions: satisfiedConditions.slice(0, 5),
    hiddenOrUnknownInfo,
    assumptions,
    appliedRules,
    uncertainAspects,
    whatWouldChangeConclusion
  };
}
