/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * Competitive Draft Decision Engine — fachada pública.
 *
 *   recommendDecision      → mejor decisión actual + alternativas + consecuencias
 *   compareCandidates      → comparación directa desde el mismo estado
 *   analyzeCounterfactual  → qué habría cambiado en un turno pasado (sin información futura)
 *
 * Mantiene separados Lane Value, Composition Value, Overall Value, Confidence y Search Coverage.
 */

import { Champion, DraftState, DRAFT_ORDER, Role, Side, getTurnSequenceNumber } from '../../types';
import { evaluateContextualBan, buildBoardStateAtTurn } from '../../utils/banEvaluationEngine';
import { computeTeamStrategicState, extractSideParticipants } from '../strategicStateEngine';
import { applyAction, buildCompetitiveState, championName, getActiveTurn, nextTurn, norm, openRolesOf, takenSet, resolveRoster, picksOf, bansOf, filledPicks } from './draftModel';
import { EvalContext, computeCandidateMetrics, confirmedOpponentAt, contextualFlexValuation, detectAllyVulnerabilities, earlyRevealExposure, evaluateTeamFlexCoverage, focusLaneThreat, projectRivalArchetypes, roleStanding, optionTable, potentialOf, realizedValue, stateValue, structuralPriority, orderingPriority, urgentNeedsOf } from './evaluator';
import { getChampionRoleProfile, getRoleViabilityAssessment } from '../../utils/championRoles';
import { ladderPriority } from '../../utils/ladderMeta';
import { proChampion, proPriority, proRoleShare, PRO_SOURCE } from '../../utils/proMeta';
import { evaluatePickBanUrgency } from '../evidence/statisticalEvidenceEngine';
import { generateCandidates } from './candidates';
import { executionRiskPenalty } from './executionRisk';
import { needLabel } from './rivalModel';
import { winConditionShifts, banContext, BAN_CLASS_LABEL, ROLE_STANDING_LABEL, fmt } from './decisionHelpers';
import { explain } from './explain';
import { EQUIVALENCE_EPS, BAN_EQUIVALENCE_EPS, BAN_DOMINANCE_MARGIN, epsFor, domFor, rankVal } from './decisionHelpers';
import { toLines, hiddenInfoHypotheses, hiddenInfoScenarios, buildRivalBranches } from './rivalBranches';
import { COMPETITIVE_SEARCH_OPTIONS, DEFAULT_SEARCH_OPTIONS, SEARCH_PRESETS, SearchOutcome, actKey, mergeOptions, runSearch, runSearchAsync } from './search';
import type { SandboxDecisionContext } from '../../teamPrep/types';
import type { CandidateClass, CandidateOutcome, ComparisonReport, ConfidenceInfo, CounterfactualReport, DecisionAction, DecisionReport, FutureConsequences, MarginalImpact, SearchOptions, SearchPresetId, TurnOrderAnalysis } from './types';

export interface RecommendParams {
  preset?: SearchPresetId;
  overrides?: Partial<SearchOptions>;
  forcedTurn?: { side: Side; type: 'PICK' | 'BAN' };
  onlyRoles?: Role[];
  onProgress?: (p: { depth: number; total: number }) => void;
  teamPrep?: SandboxDecisionContext;
  competitiveMode?: boolean;
}


function buildOptions(params?: RecommendParams): SearchOptions {
  const competitiveMode = Boolean(params?.competitiveMode ?? params?.overrides?.competitiveMode);
  const base =
    competitiveMode && !params?.preset
      ? COMPETITIVE_SEARCH_OPTIONS
      : SEARCH_PRESETS[params?.preset || 'EQUILIBRADO'] || DEFAULT_SEARCH_OPTIONS;
  return mergeOptions(base, {
    ...(params?.overrides || {}),
    forcedTurn: params?.forcedTurn ?? params?.overrides?.forcedTurn,
    onlyRoles: params?.onlyRoles ?? params?.overrides?.onlyRoles,
    teamPrep: params?.teamPrep ?? params?.overrides?.teamPrep,
    competitiveMode,
  });
}

/* ───────────────────────── Valor marginal ───────────────────────── */

function computeTurnOrderAnalysis(
  ctx: EvalContext,
  draft: DraftState,
  c: CandidateOutcome,
  roster: Champion[],
  peerOutcomes: CandidateOutcome[] = []
): TurnOrderAnalysis {
  const side = c.action.side;
  const rival: Side = side === 'BLUE' ? 'RED' : 'BLUE';
  const nt = nextTurn(draft);
  const startIdx = nt ? nt.index : Math.min(draft.turnIndex, DRAFT_ORDER.length - 1);
  const tail = startIdx >= 0 ? DRAFT_ORDER.slice(startIdx + 1) : [];

  const nextOurPickIdx = tail.findIndex(t => t.side === side && t.type === 'PICK');
  const sliceBeforeNextPick = nextOurPickIdx >= 0 ? tail.slice(0, nextOurPickIdx) : tail;
  const oppPicksBeforeNext = sliceBeforeNextPick.filter(t => t.side === rival && t.type === 'PICK').length;
  const oppBansBeforeNext = sliceBeforeNextPick.filter(t => t.side === rival && t.type === 'BAN').length;
  const hasNextPick = nextOurPickIdx >= 0;
  const hasConsecutiveTurn = hasNextPick && oppPicksBeforeNext === 0 && oppBansBeforeNext === 0;

  const lastOurPickIdx = (() => {
    for (let i = tail.length - 1; i >= 0; i--) {
      if (tail[i].side === side && tail[i].type === 'PICK') return i;
    }
    return -1;
  })();
  const oppPicksRemaining = tail.filter(t => t.side === rival && t.type === 'PICK').length;
  const hasLaterResponseSlot = tail.some(
    (t, i) => t.side === rival && t.type === 'PICK' && lastOurPickIdx > i
  );

  if (c.action.kind === 'BAN') {
    const bc = banContext(ctx, draft, side, c.action.championId, roster);
    const waitingCost = Math.round(Math.max(0, bc.denial) * 100) / 100;
    const earlyRevealCost = Math.round(Math.max(0, bc.selfLoss) * 100) / 100;
    const netReservationValue = Math.round((waitingCost - earlyRevealCost) * 100) / 100;
    const timing: TurnOrderAnalysis['timing'] =
      bc.drop >= 3.0 || netReservationValue >= 0.8 ? 'ASEGURAR_AHORA' : 'NEUTRO';
    const optionsLostIfSkipped: string[] = [];
    if (bc.role && bc.drop >= 2.0) {
      optionsLostIfSkipped.push(`Si no bloqueás a ${c.championName}, el rival mantiene su mejor pico de ${bc.role} (+${fmt(bc.drop)} pts sobre ${bc.replacement ? championName(bc.replacement, roster) : 'alternativa'}).`);
    }
    return {
      oppPicksBeforeNext,
      oppBansBeforeNext,
      hasConsecutiveTurn,
      hasLaterResponseSlot,
      substituteDrop: Math.round(Math.max(0, bc.drop) * 10) / 10,
      bestSubstituteName: bc.replacement ? championName(bc.replacement, roster) : undefined,
      waitingCost,
      earlyRevealCost,
      netReservationValue,
      timing,
      reason: bc.role
        ? `Quita la opción principal rival en ${bc.role}${bc.replacement ? ` (siguiente alternativa: ${championName(bc.replacement, roster)}, −${fmt(bc.drop)} pts)` : ''}.`
        : 'Impacto limitado: el rival conserva sustitutos cercanos o ya cerró esa posición.',
      ...(optionsLostIfSkipped.length ? { optionsLostIfSkipped } : {}),
    };
  }

  const role = c.action.role!;
  const table = optionTable(ctx, draft, side).filter(e => e.role === role);
  const selfEntry = table.find(e => norm(e.id) === norm(c.action.championId));
  const subEntry = table.find(e => norm(e.id) !== norm(c.action.championId));
  const substituteDrop =
    selfEntry && subEntry ? Math.max(0, Math.round((selfEntry.q - subEntry.q) * 10) / 10) : 0;
  const bestSubstituteName = subEntry ? championName(subEntry.id, roster) : undefined;

  const oppRoleConfirmed = Boolean(confirmedOpponentAt(draft, side, role));
  const exposure = oppPicksRemaining > 0 && !oppRoleConfirmed
    ? earlyRevealExposure(draft, side, c.action.championId, role)
    : { cost: 0 };
  const earlyRevealCost = exposure.cost;

  const urgency = evaluatePickBanUrgency(c.action.championId, role, {
    oppPicksBeforeNext,
    oppBansBeforeNext,
    substituteDrop,
    rivalOpenRoles: openRolesOf(draft, rival),
    rivalNeeds: [],
  });

  let waitingCost = 0;
  if (hasNextPick && !hasConsecutiveTurn) {
    const gapFactor = Math.min(1.6, 0.35 + oppPicksBeforeNext * 0.4 + oppBansBeforeNext * 0.25);
    const riskFactor = Math.max(0.15, c.lossRiskIfWaiting + 0.15 * Math.min(2, oppPicksBeforeNext));
    waitingCost = Math.min(5.0, riskFactor * Math.min(10, Math.max(1.0, substituteDrop)) * gapFactor * 0.45);
    if (urgency.urgencyBonus > 0.25) {
      waitingCost = Math.min(5.0, waitingCost + urgency.urgencyBonus * 0.4);
    }
    waitingCost = Math.round(waitingCost * 100) / 100;
  }

  const optionsLostIfSkipped: string[] = [];
  if (!hasConsecutiveTurn && (oppPicksBeforeNext > 0 || oppBansBeforeNext > 0)) {
    if (c.lossRiskIfWaiting >= 0.18) {
      optionsLostIfSkipped.push(`${c.championName} (${Math.round(c.lossRiskIfWaiting * 100)}% riesgo de robo/ban antes de tu siguiente turno)`);
    } else if (urgency.stealRiskScore >= 0.45 && urgency.reasons.length > 0) {
      optionsLostIfSkipped.push(`${c.championName}: ${urgency.reasons.join('; ')}`);
    }
    for (const peer of peerOutcomes) {
      if (peer === c || peer.action.kind !== 'PICK' || peer.prunedEarly) continue;
      if (norm(peer.action.championId) === norm(c.action.championId)) continue;
      if (peer.lossRiskIfWaiting >= 0.20) {
        optionsLostIfSkipped.push(`${peer.championName}${peer.action.role ? ` (${peer.action.role})` : ''} queda expuesto (${Math.round(peer.lossRiskIfWaiting * 100)}%) si se pospone`);
      }
      if (optionsLostIfSkipped.length >= 3) break;
    }
  }

  const netReservationValue = Math.round((waitingCost - earlyRevealCost) * 100) / 100;
  let timing: TurnOrderAnalysis['timing'] = 'NEUTRO';
  if (!hasNextPick) {
    timing = 'ASEGURAR_AHORA';
  } else if (hasConsecutiveTurn) {
    timing = 'NEUTRO';
  } else if (netReservationValue >= 1.0 && substituteDrop >= 2.0) {
    timing = 'ASEGURAR_AHORA';
  } else if ((earlyRevealCost - waitingCost >= 0.6 && hasLaterResponseSlot) || (earlyRevealCost >= 1.2 && substituteDrop <= 1.8)) {
    timing = 'APLAZAR_SI_CONVIENE';
  }

  let reason = '';
  if (!hasNextPick) {
    reason = `Último turno de selección disponible para ${side === 'BLUE' ? 'Azul' : 'Rojo'}: cierra el rol sin ventana de aplazamiento.`;
  } else if (hasConsecutiveTurn) {
    const partner = c.principalVariation.find((v, i) => i > 0 && v.action.kind === 'PICK' && v.action.side === side);
    reason = partner
      ? `Doble pick (${c.championName} + ${partner.championName}, línea principal): el rival no puede intervenir entre ambos, así que el combo se asegura sin riesgo de robo; el costo es que el rival responde a los dos revelados a la vez${hasLaterResponseSlot ? ', con picks posteriores a su favor' : ''}.`
      : `Turnos consecutivos sin picks/bans rivales en medio: no hay riesgo de perderlo si invertís el orden de estos dos picks.`;
  } else if (oppPicksRemaining > 0 && draft.bluePicks.concat(draft.redPicks).every(p => !p.championId) && c.action.side === 'BLUE') {
    reason = `Primer pick de la partida: el rival responde con tu elección ya visible. ${earlyRevealCost >= 1 ? `Costo de revelarlo temprano: expone a ${exposure.worstCounterId ? championName(exposure.worstCounterId, roster) : 'counters abiertos'}. ` : ''}Criterio estructural (flexibilidad, escasez y robustez en blind).`;
  } else if (timing === 'ASEGURAR_AHORA') {
    reason = `Conviene asegurar ahora: hay ${oppPicksBeforeNext} pick(s) y ${oppBansBeforeNext} ban(s) rivales antes de tu siguiente turno${bestSubstituteName ? `, y caerías ${fmt(substituteDrop)} pts hacia ${bestSubstituteName}` : ''}.`;
  } else if (timing === 'APLAZAR_SI_CONVIENE') {
    const worstName = exposure.worstCounterId ? championName(exposure.worstCounterId, roster) : 'counters abiertos';
    reason = `Podés aplazarlo: revelarlo temprano expone a ${worstName}${bestSubstituteName ? ` y conservás sustitutos cercanos (${bestSubstituteName}, Δ ${fmt(substituteDrop)})` : ''}${hasLaterResponseSlot ? ' con respuesta posterior abierta' : ''}.`;
  } else {
    reason = `Balance neutro de turno (${oppPicksBeforeNext} pick(s) y ${oppBansBeforeNext} ban(s) rivales antes de volver a elegir${bestSubstituteName ? `; sustituto ${bestSubstituteName} a ${fmt(substituteDrop)} pts` : ''}).`;
  }

  return {
    oppPicksBeforeNext,
    oppBansBeforeNext,
    hasConsecutiveTurn,
    hasLaterResponseSlot,
    substituteDrop,
    bestSubstituteName,
    waitingCost,
    earlyRevealCost,
    netReservationValue,
    timing,
    reason,
    ...(optionsLostIfSkipped.length ? { optionsLostIfSkipped } : {}),
  };
}

function computeMarginal(
  ctx: EvalContext,
  draft: DraftState,
  child: DraftState,
  action: DecisionAction,
  roster: Champion[],
  withBanEvidence: boolean,
  onlyRoles?: Role[]
): { marginal: MarginalImpact; improvedWC: string[]; afterNeeds: string[] } {
  const side = action.side;
  const before = realizedValue(draft, side);
  const after = realizedValue(child, side);
  const needsBefore = urgentNeedsOf(draft, side, roster);
  const needsAfter = urgentNeedsOf(child, side, roster);
  const resolved = needsBefore.filter(n => !needsAfter.includes(n)).map(needLabel);
  const created = needsAfter.filter(n => !needsBefore.includes(n)).map(needLabel);

  let shifts = { all: [] as string[], improved: [] as string[] };
  if (action.kind === 'PICK') {
    const enemy: Side = side === 'BLUE' ? 'RED' : 'BLUE';
    const sb = computeTeamStrategicState({ allyTeam: extractSideParticipants(draft, side), enemyTeam: extractSideParticipants(draft, enemy), side, roster });
    const sa = computeTeamStrategicState({ allyTeam: extractSideParticipants(child, side), enemyTeam: extractSideParticipants(child, enemy), side, roster });
    shifts = winConditionShifts(sb.winConditions, sa.winConditions);
  }

  const marginal: MarginalImpact = {
    deltaLane: Math.round((after.lane - before.lane) * 10) / 10,
    deltaComp: Math.round((after.comp - before.comp) * 10) / 10,
    deltaOverall: Math.round((after.overall - before.overall) * 10) / 10,
    resolvedNeeds: resolved,
    remainingNeeds: needsAfter.map(needLabel),
    createdNeeds: created,
    winConditionShifts: shifts.all,
  };

  if (action.kind === 'BAN') {
    const bc = banContext(ctx, draft, side, action.championId, undefined, onlyRoles);
    marginal.denialValue = Math.round(bc.denial * 10) / 10;
    marginal.selfLoss = Math.round(bc.selfLoss * 10) / 10;
    marginal.similarAlternatives = bc.similar.map(id => championName(id, roster));
    if (withBanEvidence) {
      try {
        const fb = evaluateContextualBan({
          bannedChampId: action.championId,
          turnIndex: nextTurn(draft)?.index ?? draft.turnIndex,
          banningSide: side,
          playerSide: side,
          stateAtBanTime: draft,
          allChampions: roster,
        });
        // La clasificación contextual es un valor por defecto (PREVENTIVE) cuando no hay evidencia específica:
        // solo se muestra si el propio motor mide un efecto del ban (denegación o costo propio).
        const measured = Math.abs(marginal.denialValue || 0) >= 0.2 || Math.abs(marginal.selfLoss || 0) >= 0.2;
        marginal.banClassification = measured && fb.classification ? BAN_CLASS_LABEL[fb.classification] || fb.classification : undefined;
      } catch { /* evidencia complementaria: nunca bloquea la recomendación */ }
    }
  }
  return { marginal, improvedWC: shifts.improved, afterNeeds: needsAfter };
}

/* ───────────────────────── Explicaciones ───────────────────────── */

function computeConfidence(
  outcomes: CandidateOutcome[],
  coverage: DecisionReport['coverage'],
  state: DecisionReport['state'],
  side: Side,
  hypothesisSpread = 0,
  botSpread = 0
): ConfidenceInfo {
  const reasons: string[] = [];
  const best = outcomes[0];
  if (!best) return { value: 0, label: 'BAJA', reasons: ['No hay candidatos legales evaluables.'] };
  const depthF = coverage.requestedDepth ? coverage.completedDepth / coverage.requestedDepth : 0;
  const second = outcomes.find(o => !o.prunedEarly && o !== best);
  const margin = second ? rankVal(best) - rankVal(second) : 6;
  // La ventaja solo cuenta por encima de lo que las hipótesis de rol sin confirmar pueden mover el valor.
  const marginF = Math.max(0, Math.min(1, (margin - Math.max(hypothesisSpread, botSpread)) / 6));
  const immRank = [...outcomes].filter(o => !o.prunedEarly).sort((a, b) => b.immediateValue - a.immediateValue).findIndex(o => o === best);
  const agreeF = immRank <= 0 ? 1 : immRank === 1 ? 0.8 : immRank === 2 ? 0.65 : 0.5;
  const vals = best.rivalResponses.map(r => r.valueForUs);
  const replySpread = vals.length > 1 ? Math.max(...vals) - Math.min(...vals) : 0;
  // Con roles rivales sin confirmar el valor se promedia entre hipótesis, lo que APLANA las respuestas y puede
  // subir la confianza por falta de información. La dispersión entre hipótesis de rol es incertidumbre real.
  const spread = Math.max(replySpread, hypothesisSpread, botSpread);
  const volF = 1 - Math.min(0.4, spread / 10);
  const enemy: Side = side === 'BLUE' ? 'RED' : 'BLUE';
  const unknownSlots = Math.max(0, 5 - state.sides[enemy].picks.length);
  const unconfirmed = state.sides[enemy].unknownRoleSlots.length;
  const hiddenF = Math.max(0.15, 1 - 0.08 * unknownSlots - 0.14 * unconfirmed);

  reasons.push(`Profundidad completada ${coverage.completedDepth}/${coverage.requestedDepth}.`);
  reasons.push(second ? `Ventaja sobre la segunda opción: ${fmt(margin)} puntos.` : 'No hay una segunda opción comparable a la misma profundidad.');
  if (immRank > 0) reasons.push('El ranking inmediato y el del lookahead no coinciden: depende de las respuestas rivales.');
  if (replySpread >= 3) reasons.push(`Las respuestas rivales plausibles dispersan el valor (${fmt(replySpread)} puntos).`);
  if (botSpread >= 1.5) reasons.push(`El soporte/ADC rival aún oculto cambia el valor global hasta ${fmt(botSpread)} puntos según su identidad.`);
  if (hypothesisSpread >= 1.5) reasons.push(`El rol sin confirmar de picks rivales cambia el valor hasta ${fmt(hypothesisSpread)} puntos según la hipótesis.`);
  if (unknownSlots > 0 || unconfirmed > 0) {
    reasons.push(`El rival tiene ${unknownSlots} pick(s) por revelar${unconfirmed ? ` y ${unconfirmed} rol(es) sin confirmar` : ''}.`);
  }
  if (coverage.budgetStop !== 'NINGUNO') reasons.push('La búsqueda se detuvo por presupuesto.');

  let value = Math.round(100 * (0.3 * depthF + 0.25 * marginF + 0.15 * agreeF + 0.15 * volF + 0.15 * hiddenF));
  if (unconfirmed >= 2) {
    value = Math.min(value, 54);
    reasons.push('Confianza acotada: múltiples roles rivales sin confirmar impiden proyectar los enfrentamientos reales.');
  } else if (unconfirmed === 1 && unknownSlots >= 2) {
    value = Math.min(value, 55);
    reasons.push('Confianza acotada: rol rival sin confirmar con varios picks abiertos.');
  } else if (unknownSlots >= 3) {
    value = Math.min(value, 66);
    reasons.push('Confianza acotada: el rival aún tiene al menos 3 picks ocultos por revelar.');
  }
  // Con roles rivales sin confirmar, una ventaja que no supera la dispersión entre hipótesis (más un margen mínimo)
  // no es distinguible de la incertidumbre de rol: se trata igual que una diferencia no significativa.
  if (unconfirmed > 0 && second && margin - spread < 1) {
    value = Math.min(value, 55);
    reasons.push('La ventaja no supera lo que cambian las hipótesis de rol sin confirmar.');
  }
  // Roles propios sin confirmar (picks flex sin asignar): la composición real no está definida, así que la ventaja
  // numérica de una opción no es una garantía. Antes dependía de que el margen fuera chico por casualidad.
  const ownUnconfirmed = state.sides[side].unknownRoleSlots.length;
  if (ownUnconfirmed >= 2) {
    value = Math.min(value, 55);
    reasons.push(`Confianza acotada: ${ownUnconfirmed} picks propios con rol sin confirmar.`);
  }
  if (best.roleStanding && best.roleStanding !== 'ESTABLECIDO' && best.roleStanding !== 'FLEX_VIABLE') {
    value = Math.min(value, 54);
    reasons.push(`Confianza acotada: ${best.championName} aparece en rol ${best.roleStanding.toLowerCase()}.`);
  }
  return { value, label: value >= 70 ? 'ALTA' : value >= 50 ? 'MEDIA' : 'BAJA', reasons };
}

function classify(outcomes: CandidateOutcome[]) {
  if (!outcomes.length) return;
  const comparable = outcomes.filter(o => !o.prunedEarly);
  const isReliable = (o: CandidateOutcome) =>
    !o.roleStanding || o.roleStanding === 'ESTABLECIDO' || o.roleStanding === 'FLEX_VIABLE';
  const reliableComparable = comparable.filter(isReliable);
  const best = reliableComparable[0] || comparable[0] || outcomes[0];
  const eps = epsFor(best);
  outcomes.forEach((o, i) => {
    o.rank = i + 1;
    if (o === best) {
      const tied = reliableComparable.some(x => x !== best && Math.abs(rankVal(best) - rankVal(x)) < eps);
      o.classification = tied ? 'EQUIVALENTE' : 'SUPERIOR';
      return;
    }
    if (o.prunedEarly) {
      // Podada por poco prometedora: solo es "dominada" si supera el umbral tanto en valor inmediato como en el valor final de `best`.
      if (best.immediateValue - o.immediateValue >= domFor(o) && rankVal(best) - rankVal(o) >= domFor(o)) {
        o.classification = 'DOMINADA';
        o.dominatedBy = best.championName;
      } else {
        o.classification = 'ALTERNATIVA';
      }
      return;
    }
    // Un pick situacional, experimental o incompatible nunca domina a una opción establecida/flex viable.
    const dominatorPool = isReliable(o) ? reliableComparable : comparable;
    const dominator = dominatorPool.find(
      x => x !== o && rankVal(x) >= rankVal(o) + domFor(o) && x.immediateValue >= o.immediateValue - eps / 2
    );
    // un ban sin efecto medible sobre las opciones de ningún lado nunca es equivalente a uno que sí lo tiene con margen claro
    const noEffectBan =
      o.action.kind === 'BAN' && Math.abs(o.marginal.denialValue || 0) < 0.15 && Math.abs(o.marginal.selfLoss || 0) < 0.15 &&
      ((best.marginal.denialValue || 0) - (best.marginal.selfLoss || 0)) >= BAN_DOMINANCE_MARGIN;
    if (dominator) { o.classification = 'DOMINADA'; o.dominatedBy = dominator.championName; }
    else if (noEffectBan) { o.classification = 'DOMINADA'; o.dominatedBy = best.championName; }
    else if (Math.abs(rankVal(best) - rankVal(o)) < eps) o.classification = 'EQUIVALENTE';
    else if (rankVal(o) > rankVal(best)) o.classification = 'ALTERNATIVA';
    else o.classification = 'ALTERNATIVA';
  });
  // Un pick en rol situacional, experimental o incompatible nunca se presenta como superior ni equivalente
  // a las opciones establecidas: es, como máximo, una alternativa declarada como tal (no se prohíbe ni se cambia su valor).
  outcomes.forEach(o => {
    if (!isReliable(o) && (o.classification === 'SUPERIOR' || o.classification === 'EQUIVALENTE')) {
      o.classification = 'ALTERNATIVA';
    }
  });
}

const MASTERY_GATE = 1.0;

function buildOutcomes(
  outcome: SearchOutcome,
  draft: DraftState,
  roster: Champion[],
  teamPrep?: SandboxDecisionContext,
  competitiveMode = false,
  onlyRoles?: Role[]
): CandidateOutcome[] {
  const { ctx } = outcome;
  const bestBase = outcome.candidates.reduce((m, c) => Math.max(m, c.value), -Infinity);
  const bestBaseByRole = new Map<Role, number>();
  for (const c of outcome.candidates) {
    if (c.action.kind === 'PICK' && c.action.role) {
      const prev = bestBaseByRole.get(c.action.role);
      if (prev === undefined || c.value > prev) {
        bestBaseByRole.set(c.action.role, c.value);
      }
    }
  }
  const openRivalRoles = openRolesOf(draft, teamPrep ? (teamPrep.ownSide === 'BLUE' ? 'RED' : 'BLUE') : 'RED');
  const outs: CandidateOutcome[] = outcome.candidates.map(sc => {
    const child = applyAction(draft, sc.action)!;
    const { marginal, improvedWC } = computeMarginal(ctx, draft, child, sc.action, roster, true, onlyRoles);
    const real = realizedValue(child, sc.action.side);
    const lines = toLines(outcome, sc, roster);
    const totalP = lines.reduce((s, l) => s + l.probability, 0);
    const expected = lines.length && totalP > 0 ? lines.reduce((s, l) => s + l.probability * l.valueForUs, 0) / totalP : sc.value;
    void improvedWC;
    const baseSearch = Math.round(sc.value * 100) / 100;
    let playerPrep: CandidateOutcome['playerPrep'];
    let teamFlex: CandidateOutcome['teamFlex'];
    let rivalScoutingNote: string | undefined;
    let effectiveValue: number | undefined;
    let flexSwapNote: string | undefined;

    if (sc.action.kind === 'PICK' && sc.action.displacedRole && sc.action.role) {
      const displacedSlot = picksOf(draft, sc.action.side).find(s => s.role === sc.action.role && s.championId);
      if (displacedSlot?.championId) {
        flexSwapNote = `Reubica a ${championName(displacedSlot.championId, roster)} de ${sc.action.role} → ${sc.action.displacedRole} para abrir ${sc.action.role}`;
      }
    }

    if (teamPrep && sc.action.side === teamPrep.ownSide) {
      const useMastery = Boolean(teamPrep.masteryAware || competitiveMode);
      if (sc.action.kind === 'PICK' && sc.action.role && (teamPrep.hasOwnData || (teamPrep.ownSqueezedRoles?.length ?? 0) > 0 || competitiveMode)) {
        const prof = teamPrep.ownRoleProfiles[sc.action.role]?.[norm(sc.action.championId)];
        playerPrep = prof
          ? {
              band: prof.experienceBand,
              quality: prof.evidenceQuality,
              delta: prof.prepDelta,
              gamesCount: prof.gamesCount,
              winRatePct: prof.winRatePct,
              smallSampleWinRate: prof.smallSampleWinRate,
              masteryOnlyWarning: prof.masteryOnlyWarning,
              isPrimaryRole: prof.isPrimaryRole,
              reason: prof.reason,
              ...(prof.masteryPoints
                ? (() => {
                    const bonus = prof.masteryDelta ?? 0;
                    const bestInRole = bestBaseByRole.get(sc.action.role!) ?? bestBase;
                    const nearBest = baseSearch >= bestInRole - MASTERY_GATE;
                    const viable =
                      getRoleViabilityAssessment(sc.action.championId, sc.action.role!, []).tier !== 'NON_VIABLE';
                    const applied = useMastery && bonus > 0 && nearBest && viable;
                    const pts = `${Math.round(prof.masteryPoints / 1000)}k pts`;
                    const note = !useMastery
                      ? `Maestría ${pts} (opción de maestría desactivada).`
                      : bonus <= 0
                        ? `Maestría ${pts}: sin bono (puntos/recencia insuficientes).`
                        : applied
                          ? `Maestría ${pts}: +${bonus.toFixed(2)} sobre una jugada estructuralmente competitiva.`
                          : `Maestría ${pts} NO aplicada: el pick está ${(bestInRole - baseSearch).toFixed(2)} por debajo de la mejor opción (counterpick/estructura) o no es viable en el rol.`;
                    return {
                      mastery: { points: prof.masteryPoints, level: prof.masteryLevel ?? null, bonus: applied ? bonus : 0, applied, note },
                    };
                  })()
                : {}),
            }
          : {
              band: 'NO_DATA',
              quality: 'NONE',
              delta: 0,
              gamesCount: 0,
              winRatePct: null,
              smallSampleWinRate: false,
              masteryOnlyWarning: false,
              isPrimaryRole: false,
              reason: 'Sin historial ni pool registrado para este campeón en el rol.',
            };
        let extraSqueeze = 0;
        if (teamPrep.mode === 'FEARLESS' && teamPrep.ownSqueezedRoles?.length) {
          const squeeze = teamPrep.ownSqueezedRoles.find((s) => s.role === sc.action.role);
          if (squeeze && squeeze.remainingProvenIds.some((id) => norm(id) === norm(sc.action.championId))) {
            extraSqueeze = squeeze.remainingProvenCount <= 1 ? 0.45 : 0.25;
            playerPrep.delta = Math.round((playerPrep.delta + extraSqueeze) * 100) / 100;
            playerPrep.reason = `${playerPrep.reason} Prioridad Fearless (+${extraSqueeze.toFixed(2)}): ${squeeze.note}`;
          }
        }
        const rawFlex = evaluateTeamFlexCoverage(
          draft,
          sc.action.side,
          sc.action.championId,
          sc.action.role,
          teamPrep,
          competitiveMode
        );
        let appliedFlexBonus = 0;
        if (rawFlex) {
          const viaTier = getRoleViabilityAssessment(sc.action.championId, sc.action.role, []).tier;
          const viable = viaTier !== 'NON_VIABLE' && (!competitiveMode || viaTier !== 'OFF_META_PLAYABLE');
          const bestInRole = bestBaseByRole.get(sc.action.role) ?? bestBase;
          const nearBestForFlex = baseSearch >= bestInRole - (competitiveMode ? 3.0 : 1.5);
          appliedFlexBonus = rawFlex.bonus > 0 && viable && nearBestForFlex ? rawFlex.bonus : 0;
          teamFlex = { ...rawFlex, appliedBonus: appliedFlexBonus };
        }
        const exec = playerPrep.masteryOnlyWarning
          ? { penalty: 0, difficulty: null }
          : executionRiskPenalty(sc.action.championId, playerPrep.band, playerPrep.mastery?.points ?? null);
        if (exec.penalty < 0) {
          playerPrep.reason = `${playerPrep.reason} Riesgo de ejecución (${exec.difficulty}, ${exec.penalty.toFixed(2)}): campeón exigente con poca práctica del jugador.`;
        }
        effectiveValue = Math.round(
          (baseSearch + playerPrep.delta + (playerPrep.mastery?.bonus ?? 0) + appliedFlexBonus + exec.penalty) * 100
        ) / 100;
      } else if (sc.action.kind === 'BAN' && (teamPrep.hasRivalData || (teamPrep.rivalSqueezedRoles?.length ?? 0) > 0)) {
        let bestSig = null as (typeof teamPrep.rivalScoutingByRole)[Role][string] | null;
        for (const r of openRivalRoles) {
          const sig = teamPrep.rivalScoutingByRole[r]?.[norm(sc.action.championId)];
          if (sig && (!bestSig || sig.banThreatDelta > bestSig.banThreatDelta)) {
            bestSig = sig;
          }
        }
        let banDelta = bestSig && bestSig.banThreatDelta > 0 ? bestSig.banThreatDelta : 0;
        const notes: string[] = [];
        if (bestSig && bestSig.banThreatDelta > 0) notes.push(bestSig.reason);
        if (teamPrep.mode === 'FEARLESS' && teamPrep.rivalSqueezedRoles?.length) {
          const matchedSqueeze = teamPrep.rivalSqueezedRoles
            .filter(
              (s) =>
                openRivalRoles.includes(s.role) &&
                s.remainingProvenIds.some((id) => norm(id) === norm(sc.action.championId))
            )
            .sort((a, b) => a.remainingProvenCount - b.remainingProvenCount)[0];
          if (matchedSqueeze) {
            const chokeBonus = matchedSqueeze.remainingProvenCount <= 1 ? 0.55 : 0.3;
            banDelta += chokeBonus;
            notes.push(`Choke Fearless en ${matchedSqueeze.role} (+${chokeBonus.toFixed(2)}): ${matchedSqueeze.note}`);
          }
        }
        if (banDelta > 0) {
          effectiveValue = Math.round((baseSearch + banDelta) * 100) / 100;
          rivalScoutingNote = notes.join(' · ');
        } else {
          effectiveValue = baseSearch;
        }
      }
    }

    const metrics = computeCandidateMetrics(ctx, draft, child, sc.action, real);

    return {
      action: sc.action,
      championName: championName(sc.action.championId, roster),
      rank: 0,
      classification: 'ALTERNATIVA' as CandidateClass,
      searchValue: baseSearch,
      ...(effectiveValue !== undefined ? { structuralSearchValue: baseSearch, effectiveValue } : {}),
      ...(playerPrep ? { playerPrep } : {}),
      ...(teamFlex ? { teamFlex } : {}),
      ...(rivalScoutingNote ? { rivalScoutingNote } : {}),
      ...(flexSwapNote ? { flexSwapNote } : {}),
      expectedValue: Math.round(expected * 100) / 100,
      immediateValue: Math.round(sc.immediate * 100) / 100,
      laneValue: Math.round(real.lane),
      compositionValue: Math.round(real.comp),
      overallValue: Math.round(real.overall),
      metrics,
      searchedDepth: sc.searchedDepth,
      prunedEarly: sc.prunedEarly,
      ...(sc.action.kind === 'PICK' && sc.action.role ? { roleStanding: roleStanding(sc.action.championId, sc.action.role) } : {}),
      principalVariation: sc.pv.map(a => ({ action: a, championName: championName(a.championId, roster) })),
      rivalResponses: lines,
      marginal,
      lossRiskIfWaiting: 0,
      explanation: { main: '', advantage: '', risk: '', whenToChoose: '', pros: [], cons: [], evidence: [] },
    };
  });
  // En modos estándar se conserva el prior competitivo pro (≤+0.15).
  // En Modo Competitivo los bans responden 100% al contexto específico del draft (sin sesgo ciego de pro meta).
  if (outs.length && outs[0].action.kind === 'BAN') {
    // Con el tablero vacío no hay contexto del draft: devolver 50 para todos y desempatar por orden alfabético/estructural
    // no informa nada. Ahí (y solo ahí) el prior pro reciente (≤+0.15) sirve de desempate también en Modo Competitivo.
    const boardHasNoPicks = filledPicks(draft, 'BLUE').length === 0 && filledPicks(draft, 'RED').length === 0;
    const focusRoles = onlyRoles?.length ? onlyRoles : undefined;
    const focusRoleScale = (id: string): number => {
      if (!focusRoles) return 1;
      let bestScale = 0;
      const prim = getChampionRoleProfile(id).primaryRole;
      for (const r of focusRoles) {
        const share = proRoleShare(id, r)?.share ?? null;
        const sc = share !== null ? Math.min(1, Math.max(0.2, share * 1.4)) : prim === r ? 1 : 0.4;
        if (sc > bestScale) bestScale = sc;
      }
      return bestScale;
    };
    if (!competitiveMode || boardHasNoPicks) {
      for (const o of outs) {
        const pr = proPriority(o.action.championId) ?? ladderPriority(o.action.championId);
        if (pr !== null && !o.prunedEarly) {
          const bonus = Math.round(0.15 * (pr / 100) * focusRoleScale(o.action.championId) * 100) / 100;
          if (bonus > 0) {
            o.searchValue = Math.round((o.searchValue + bonus) * 100) / 100;
            o.priorBonus = bonus;
          }
        }
      }
    }
    if (focusRoles) {
      const rivalSide: Side = outs[0].action.side === 'BLUE' ? 'RED' : 'BLUE';
      const rivalOpen = openRolesOf(draft, rivalSide);
      if (focusRoles.some(r => rivalOpen.includes(r))) {
        for (const o of outs) {
          if (o.prunedEarly) continue;
          const f = focusLaneThreat(ctx, draft, o.action.side, o.action.championId, focusRoles);
          const focusAdj = f.viable ? Math.min(0.85, Math.max(0, f.threat * 0.12)) : -0.5;
          o.searchValue = Math.round((o.searchValue + focusAdj) * 100) / 100;
        }
      }
    }
    const cmp = outs.filter(o => !o.prunedEarly).sort((a, b) => b.searchValue - a.searchValue);
    if (cmp.length && !focusRoles?.length) {
      const top = cmp[0].searchValue;
      const swing = (o: CandidateOutcome) => (o.marginal.denialValue || 0) - (o.marginal.selfLoss || 0);
      const near = cmp.filter(o => top - o.searchValue <= 0.25).sort((a, b) => swing(b) - swing(a) || b.searchValue - a.searchValue);
      cmp.splice(0, near.length, ...near);
    }
    outs.splice(0, outs.length, ...cmp, ...outs.filter(o => o.prunedEarly));
  }
  const isReliableRole = (o: CandidateOutcome) => !o.roleStanding || o.roleStanding === 'ESTABLECIDO' || o.roleStanding === 'FLEX_VIABLE';
  if (outs.some(isReliableRole)) {
    const lead = outs.filter(o => !o.prunedEarly);
    const rest = outs.filter(o => o.prunedEarly);
    const reliableLead = lead.filter(isReliableRole);
    if (teamPrep && (teamPrep.hasOwnData || teamPrep.hasRivalData || competitiveMode)) {
      const maxD = Math.max(...reliableLead.map(o => o.searchedDepth), 0);
      reliableLead.sort((x, y) => {
        const dx = x.searchedDepth === maxD ? 1 : 0;
        const dy = y.searchedDepth === maxD ? 1 : 0;
        if (dx !== dy) return dy - dx;
        const diff = rankVal(y) - rankVal(x);
        if (Math.abs(diff) >= 0.01) return diff;
        return (x.roleStanding === 'FLEX_VIABLE' ? 1 : 0) - (y.roleStanding === 'FLEX_VIABLE' ? 1 : 0)
          || y.immediateValue - x.immediateValue
          || orderingPriority(y.action.championId) - orderingPriority(x.action.championId)
          || x.championName.localeCompare(y.championName);
      });
      const ordered = [...reliableLead, ...lead.filter(o => !isReliableRole(o)), ...rest];
      outs.splice(0, outs.length, ...ordered);
    } else {
      const tieRank = (o: CandidateOutcome) => (o.roleStanding === 'FLEX_VIABLE' ? 1 : 0);
      const tied: CandidateOutcome[] = [];
      for (let i = 0; i < reliableLead.length;) {
        let j = i + 1;
        while (j < reliableLead.length && Math.abs(reliableLead[j].searchValue - reliableLead[i].searchValue) < 0.01) j++;
        tied.push(...reliableLead.slice(i, j).sort((x, y) => tieRank(x) - tieRank(y) || y.immediateValue - x.immediateValue || orderingPriority(y.action.championId) - orderingPriority(x.action.championId) || x.championName.localeCompare(y.championName)));
        i = j;
      }
      const ordered = [...tied, ...lead.filter(o => !isReliableRole(o)), ...rest];
      outs.splice(0, outs.length, ...ordered);
    }
  }
  const best = outs[0];
  const second = outs.find(o => o !== best && !o.prunedEarly);
  const riskFrom = (src?: CandidateOutcome) => (id: string) =>
    src ? src.rivalResponses.filter(l => norm(l.action.championId) === norm(id)).reduce((s, l) => s + l.probability, 0) : 0;
  const riskFromBest = riskFrom(best);
  const riskFromSecond = riskFrom(second);
  outs.forEach(o => {
    if (o.action.kind === 'BAN') o.structuralPriority = structuralPriority(o.action.championId);
    const pc = proChampion(o.action.championId);
    if (pc && pc.reliable) {
      o.proData = { n: pc.n, effectiveGames: pc.effectiveGames, presence: pc.presence, pickRate: pc.pickRate, banRate: pc.banRate, winRate: pc.winRate, earlyBanShare: pc.earlyBanShare, source: PRO_SOURCE.label };
    }
    o.lossRiskIfWaiting = Math.round((o === best ? riskFromSecond(o.action.championId) : riskFromBest(o.action.championId)) * 100) / 100;
  });
  outs.forEach(o => {
    if (!o.prunedEarly) {
      o.turnOrder = computeTurnOrderAnalysis(ctx, draft, o, roster, outs);
    }
    if (o.action.kind === 'PICK' && o.action.role) {
      const flexInfo = contextualFlexValuation(draft, o.action.side, o.action.championId, o.action.role);
      const standingLabel = o.roleStanding ? ROLE_STANDING_LABEL[o.roleStanding] : 'Rol establecido';
      o.flexImpact = flexInfo.summary
        ? `${standingLabel} · ${flexInfo.summary}`
        : standingLabel;
    }
  });
  classify(outs);
  const topBest = outs[0];
  outs.forEach(o => { o.explanation = explain(ctx, draft, o, roster, topBest || null, competitiveMode, onlyRoles); });
  if (topBest && topBest.action.kind === 'BAN' && topBest.banKind === 'PREVENTIVA_INCIERTA') {
    const compBans = outs.filter(o => !o.prunedEarly && o.action.kind === 'BAN' && o !== topBest);
    const sameUncertainPeers = compBans.filter(
      o =>
        o.banKind === 'PREVENTIVA_INCIERTA' &&
        (Math.abs(topBest.searchValue - o.searchValue) < BAN_EQUIVALENCE_EPS ||
          (Math.abs((topBest.marginal.denialValue || 0) - (o.marginal.denialValue || 0)) < 0.25 &&
            Math.abs((topBest.marginal.selfLoss || 0) - (o.marginal.selfLoss || 0)) < 0.25))
    );
    if (sameUncertainPeers.length > 0) {
      topBest.classification = 'EQUIVALENTE';
      sameUncertainPeers.forEach(p => { p.classification = 'EQUIVALENTE'; });
    } else if (topBest.classification === 'SUPERIOR') {
      topBest.classification = 'ALTERNATIVA';
    }
  }
  if (topBest && topBest.classification === 'EQUIVALENTE') topBest.explanation.main = 'Sin ventaja significativa sobre otras opciones. ' + topBest.explanation.main;
  return outs;
}

function emptyConfidence(msg: string): ConfidenceInfo {
  return { value: 0, label: 'BAJA', reasons: [msg] };
}

function assemble(outcome: SearchOutcome, draft: DraftState, roster: Champion[], options: SearchOptions): DecisionReport {
  const state = buildCompetitiveState(draft, roster, options.forcedTurn);
  const side = outcome.perspective;
  const all = buildOutcomes(outcome, draft, roster, options.teamPrep, options.competitiveMode, options.onlyRoles);
  // Sin picks ni bans no hay información para declarar una opción superior
  if (state.sides.BLUE.picks.length + state.sides.RED.picks.length === 0 && (state.sides.BLUE.bans?.length ?? 0) + (state.sides.RED.bans?.length ?? 0) === 0) {
    for (const o of all) if (o.classification === 'SUPERIOR') o.classification = 'EQUIVALENTE';
  }
  const best = all[0] || null;
  const comparable = all.filter(o => !o.prunedEarly);
  const alternatives = comparable.filter(o => o !== best && o.classification !== 'DOMINADA').slice(0, 5);
  const hyp = best ? hiddenInfoHypotheses(draft, best, roster) : [];
  const hypothesisSpread = hyp.length ? Math.max(...hyp.map(h => h.value), hyp[0].base) - Math.min(...hyp.map(h => h.value), hyp[0].base) : 0;
  const bestChild = best ? applyAction(draft, best.action) : null;
  const botHidden = bestChild && best ? realizedValue(bestChild, side).botHidden : undefined;
  const botSpread = botHidden?.overallSpread ?? 0;
  const confidence = best ? computeConfidence(all, outcome.coverage, state, side, hypothesisSpread, botSpread) : emptyConfidence('Sin candidatos.');
  if (options.teamPrep?.rivalUncertaintyNotes.length) {
    confidence.reasons.push(...options.teamPrep.rivalUncertaintyNotes.slice(0, 2));
  }
  if (best && options.teamPrep && best.effectiveValue !== undefined && Math.abs(best.effectiveValue - best.searchValue) >= 0.3) {
    const weakQuality = best.playerPrep && ['MANUAL_DECLARED', 'VERIFIED_LOW_SAMPLE', 'MASTERY_ONLY_CAVEAT'].includes(best.playerPrep.quality);
    const weakScouting = Boolean(best.rivalScoutingNote) && options.teamPrep.rivalLineupUncertainty >= 0.3;
    if ((weakQuality || weakScouting) && confidence.value > 69) {
      confidence.value = 69;
      confidence.label = 'MEDIA';
      confidence.reasons.push(
        weakQuality
          ? 'La preparación individual que favorece esta opción es solo declarada o de muestra pequeña: la confianza no supera MEDIA.'
          : `El scouting rival que favorece este ban descansa en una alineación incierta (${Math.round(options.teamPrep.rivalLineupUncertainty * 100)}%): la confianza no supera MEDIA.`
      );
    }
  }
  const emptyBoard = state.sides.BLUE.picks.length + state.sides.RED.picks.length === 0;
  if (best && emptyBoard) {
    confidence.value = Math.min(confidence.value, 35);
    confidence.label = 'BAJA';
    confidence.reasons.unshift('Tablero sin picks: no existe información estratégica sobre la que apoyar la decisión.');
  }
  if (best && best.classification === 'EQUIVALENTE') {
    confidence.value = Math.min(confidence.value, 55);
    if (confidence.label === 'ALTA') confidence.label = 'MEDIA';
    confidence.reasons.push('La mejor opción no se distingue significativamente de otras.');
  }
  const cur = realizedValue(draft, side);
  const warnings: string[] = [...state.issues];
  const uninformedBoard =
    state.sides.BLUE.picks.length + state.sides.RED.picks.length === 0 &&
    state.sides.BLUE.bans.length + state.sides.RED.bans.length === 0;
  if (uninformedBoard) {
    warnings.push('Tablero sin picks ni bans: no hay matchups ni composición que evaluar. La sugerencia solo refleja perfiles estructurales de rol y pool; tomala como orientación débil.');
  }
  const differencesNotSignificant = Boolean(best && best.classification === 'EQUIVALENTE');
  if (!options.competitiveMode && differencesNotSignificant && best?.action.kind === 'BAN' && best.banKind === 'PRIORIDAD_COMPETITIVA') {
    warnings.push('El tablero no muestra una amenaza específica: el orden de los bans se apoya en presencia competitiva profesional (dato real), no en una ventaja medida en este draft.');
  } else if (differencesNotSignificant) {
    warnings.push('Las diferencias entre las mejores opciones no son significativas: tratalas como equivalentes y decidí por criterios que el motor no ve (pool, comodidad, comunicación).');
  }
  if (outcome.coverage.budgetStop !== 'NINGUNO') warnings.push('El presupuesto de búsqueda se agotó antes de completar la profundidad pedida.');

  let consequences: FutureConsequences | null = null;
  if (best) {
    const child = applyAction(draft, best.action)!;
    const sb = computeTeamStrategicState({
      allyTeam: extractSideParticipants(child, side),
      enemyTeam: extractSideParticipants(child, side === 'BLUE' ? 'RED' : 'BLUE'),
      side,
      roster,
    });
    const atRisk = [...alternatives, ...all.filter(o => o.classification === 'DOMINADA' && !o.prunedEarly)]
      .filter(o => o !== best)
      .filter((o, i, arr) => arr.findIndex(x => norm(x.action.championId) === norm(o.action.championId)) === i)
      .map(o => ({ championId: o.action.championId, championName: o.championName, probability: o.lossRiskIfWaiting }))
      .filter(x => x.probability > 0)
      .sort((a, b) => b.probability - a.probability)
      .slice(0, 4);
    const rivalArchetypeProjection = projectRivalArchetypes(child, side, roster);
    const exposedAllies = detectAllyVulnerabilities(child, side, roster);
    consequences = {
      plausibleRivalResponses: best.rivalResponses,
      picksAtRisk: atRisk,
      openNeedsAfter: best.marginal.remainingNeeds,
      winConditionsEnabled: best.marginal.winConditionShifts,
      waitingRisk: sb.waitingRisk.reason ? `${sb.waitingRisk.level === 'HIGH' ? 'Alto' : sb.waitingRisk.level === 'MEDIUM' ? 'Medio' : 'Bajo'}: ${sb.waitingRisk.reason}` : 'Sin riesgo de espera identificado.',
      hiddenInfoScenarios: best.action.kind === 'PICK' ? hiddenInfoScenarios(outcome.ctx, draft, best, roster) : [],
      rivalBranches: best.action.kind === 'PICK' ? buildRivalBranches(draft, best, roster) : [],
      deferrableWindow: best.turnOrder?.reason,
      ...(rivalArchetypeProjection.length ? { rivalArchetypeProjection } : {}),
      ...(exposedAllies.length ? { exposedAllies } : {}),
    };
  }

  return {
    state,
    turn: outcome.turn,
    perspective: side,
    best,
    alternatives,
    all,
    consequences,
    confidence,
    coverage: outcome.coverage,
    options,
    currentValue: { lane: Math.round(cur.lane), composition: Math.round(cur.comp), overall: Math.round(cur.overall) },
    warnings,
    uninformedBoard,
    differencesNotSignificant,
  };
}

function emptyReport(draft: DraftState, roster: Champion[], options: SearchOptions, why: string): DecisionReport {
  const state = buildCompetitiveState(draft, roster, options.forcedTurn);
  return {
    state, turn: null, perspective: draft.playerSide || 'BLUE', best: null, alternatives: [], all: [],
    consequences: null,
    confidence: emptyConfidence(why),
    coverage: {
      requestedDepth: options.maxDepth, completedDepth: 0, legalActions: 0, candidatesGenerated: 0,
      candidatesSearchedAtMaxDepth: 0, nodesVisited: 0, evaluations: 0, cacheHits: 0, transpositionHits: 0,
      prunedAlphaBeta: 0, prunedByBeam: 0, budgetStop: 'NINGUNO', coveragePct: 0, exhaustive: false,
      elapsedMs: 0, summary: why, rivalLinesPartial: false,
    },
    options,
    currentValue: { lane: 50, composition: 50, overall: 50 },
    warnings: [why, ...state.issues],
    uninformedBoard: false,
    differencesNotSignificant: false,
  };
}

/* ───────────────────────── API pública ───────────────────────── */

export function recommendDecision(draft: DraftState, roster?: Champion[], params?: RecommendParams): DecisionReport {
  const champs = resolveRoster(roster);
  const options = buildOptions(params);
  const turn = getActiveTurn(draft, options.forcedTurn);
  if (!turn) return emptyReport(draft, champs, options, 'El draft ya está completo: no hay decisión pendiente.');
  const outcome = runSearch(draft, champs, turn, options);
  return assemble(outcome, draft, champs, options);
}

export async function recommendDecisionAsync(draft: DraftState, roster?: Champion[], params?: RecommendParams): Promise<DecisionReport> {
  const champs = resolveRoster(roster);
  const options = buildOptions(params);
  const turn = getActiveTurn(draft, options.forcedTurn);
  if (!turn) return emptyReport(draft, champs, options, 'El draft ya está completo: no hay decisión pendiente.');
  const outcome = await runSearchAsync(draft, champs, turn, options, params?.onProgress);
  return assemble(outcome, draft, champs, options);
}

/** Compara directamente 2+ campeones desde el mismo estado (cada uno en su mejor rol abierto). */
export function compareCandidates(
  draft: DraftState,
  championIds: string[],
  roster?: Champion[],
  params?: RecommendParams
): ComparisonReport {
  const champs = resolveRoster(roster);
  const options = buildOptions(params);
  const turn = getActiveTurn(draft, options.forcedTurn);
  const ids = [...new Set(championIds.map(norm))];
  if (!turn) {
    const r = emptyReport(draft, champs, options, 'El draft ya está completo: no hay decisión pendiente.');
    return { report: r, compared: [], verdict: r.warnings[0], differences: [] };
  }
  // Comparar = MISMA búsqueda que recomendar (misma shortlist, poda y profundidad) con los campeones pedidos
  // añadidos y fijados a profundidad completa. Así `compare` y `recommend` trabajan sobre el mismo problema y
  // sus valores son comparables; la presupuesto crece con los candidatos añadidos (no se degrada la profundidad).
  const taken = takenSet(draft);
  const extraActions: DecisionAction[] = [];
  const idToChamp = new Map(champs.map(c => [norm(c.id), c]));
  for (const id of ids) {
    const champ = idToChamp.get(id) || champs.find(c => norm(c.name) === id);
    if (!champ || taken.has(norm(champ.id))) continue;
    if (turn.type === 'BAN') { extraActions.push({ kind: 'BAN', side: turn.side, championId: champ.id }); continue; }
    const open = openRolesOf(draft, turn.side);
    const standings = open.map(r => ({ r, st: roleStanding(champ.id, r) }));
    const reliable = standings.filter(x => x.st === 'ESTABLECIDO' || x.st === 'FLEX_VIABLE');
    const usable = reliable.length ? reliable : standings.filter(x => x.st !== 'INCOMPATIBLE');
    for (const x of (usable.length ? usable : standings)) extraActions.push({ kind: 'PICK', side: turn.side, championId: champ.id, role: x.r });
  }
  const scale = 1 + extraActions.length / Math.max(1, options.rootCandidates);
  const opts = mergeOptions(options, {
    includeActions: [...(options.includeActions || []), ...extraActions],
    evalBudget: Math.ceil(options.evalBudget * scale),
    nodeBudget: Math.ceil(options.nodeBudget * scale),
    ...(options.timeLimitMs ? { timeLimitMs: Math.ceil(options.timeLimitMs * scale) } : {}),
  });
  const outcome = runSearch(draft, champs, turn, opts);
  const report = assemble(outcome, draft, champs, opts);
  // mejor rol por campeón pedido: primero rol confiable y luego mayor valor (un rol incompatible no gana por puntaje)
  const wanted = new Set(ids);
  const isRel = (o: CandidateOutcome) => !o.roleStanding || o.roleStanding === 'ESTABLECIDO' || o.roleStanding === 'FLEX_VIABLE';
  const byChamp = new Map<string, CandidateOutcome>();
  for (const o of report.all) {
    const k = norm(o.action.championId);
    if (!wanted.has(k) && !wanted.has(norm(championName(o.action.championId, champs)))) continue;
    const prev = byChamp.get(k);
    if (!prev || (isRel(o) && !isRel(prev)) || (isRel(o) === isRel(prev) && rankVal(o) > rankVal(prev))) byChamp.set(k, o);
  }
  const compared = [...byChamp.values()].sort((a, b) => rankVal(b) - rankVal(a));
  compared.forEach((o, i) => (o.rank = i + 1));
  const differences: string[] = [];
  let verdict = 'Sin candidatos comparables.';
  if (compared.length >= 2) {
    const [a, b] = compared;
    const gap = rankVal(a) - rankVal(b);
    const eqEps = epsFor(a);
    const bothUncertainBans =
      a.action.kind === 'BAN' &&
      b.action.kind === 'BAN' &&
      a.banKind === 'PREVENTIVA_INCIERTA' &&
      b.banKind === 'PREVENTIVA_INCIERTA' &&
      Math.abs((a.marginal.denialValue || 0) - (b.marginal.denialValue || 0)) < 0.25 &&
      Math.abs((a.marginal.selfLoss || 0) - (b.marginal.selfLoss || 0)) < 0.25;
    const indistinguishable = gap < eqEps || bothUncertainBans;
    const tag = (c: CandidateOutcome) => (c.action.kind === 'PICK' && c.action.role ? `${c.championName} (${c.action.role}${c.roleStanding && c.roleStanding !== 'ESTABLECIDO' ? ', ' + (c.roleStanding === 'FLEX_VIABLE' ? 'flex viable' : c.roleStanding === 'SITUACIONAL' ? 'rol situacional' : c.roleStanding === 'EXPERIMENTAL' ? 'rol experimental' : 'rol incompatible') : ''})` : c.championName);
    const noInfo = report.uninformedBoard || state0NoPicks(report);
    verdict = indistinguishable
      ? bothUncertainBans
        ? `El motor no distingue entre ${tag(a)} y ${tag(b)} como ban superior (diferencia de búsqueda ${fmt(gap)}): ambos son bloqueos preventivos sin amenaza ni sinergia diferenciadora confirmada, lo que no significa que sean equivalentes en la práctica.`
        : `El motor no distingue entre ${tag(a)} y ${tag(b)} (diferencia ${fmt(gap)})${noInfo ? ': no hay información suficiente en el tablero para separarlos, y eso no significa que sean equivalentes en la práctica' : ''}.`
      : `${tag(a)} supera a ${tag(b)} por ${fmt(gap)} puntos${params?.teamPrep ? ' (valor efectivo con Team Prep)' : ' de valor robusto'}.`;
    if (indistinguishable) {
      differences.push(`Diferencias estructurales (no estadísticas de meta ni superioridad confirmada): ${compared.map(c => `${c.championName} roles plausibles ${getChampionRoleProfile(c.action.championId).plausibleRoles.join('/')}, prioridad estructural ${structuralPriority(c.action.championId)}`).join(' · ')}.`);
    }
    differences.push(`Valor inmediato: ${compared.map(c => `${c.championName} ${fmt(c.immediateValue)}`).join(' · ')}.`);
    differences.push(`Valor robusto (peor respuesta rival plausible): ${compared.map(c => `${c.championName} ${fmt(c.searchValue)}`).join(' · ')}.`);
    differences.push(`Valor esperado según el modelo rival: ${compared.map(c => `${c.championName} ${fmt(c.expectedValue)}`).join(' · ')}.`);
    if (compared.some(c => c.playerPrep)) {
      differences.push(`Preparación individual (Team Prep): ${compared.map(c => c.playerPrep ? `${c.championName} ${c.playerPrep.band} (${c.playerPrep.delta >= 0 ? '+' : ''}${fmt(c.playerPrep.delta)})` : `${c.championName} NO_DATA`).join(' · ')}.`);
    }
    compared.forEach(c => {
      if (c.marginal.resolvedNeeds.length) differences.push(`${c.championName} cubre ${c.marginal.resolvedNeeds.join(' y ')}.`);
      if (c.lossRiskIfWaiting >= 0.2) differences.push(`${c.championName}: ${Math.round(c.lossRiskIfWaiting * 100)}% de riesgo de perderlo si se espera.`);
      const mechEv = c.explanation.evidence.find(e => e.startsWith('Efecto neto de la evidencia mecánica') || e.startsWith('Sin interacción mecánica'));
      if (mechEv) differences.push(`${c.championName}: ${mechEv}`);
    });
  } else if (compared.length === 1) {
    verdict = `Solo ${compared[0].championName} es legal en este estado.`;
  }
  return { report, compared, verdict, differences };
}

function state0NoPicks(report: DecisionReport): boolean {
  return report.state.sides.BLUE.picks.length + report.state.sides.RED.picks.length === 0;
}

/* ───────────────────────── Contrafactual ───────────────────────── */

function extractActualAction(finalDraft: DraftState, turnIndex: number): { action: DecisionAction | null; unconfirmedRole?: boolean } {
  const t = DRAFT_ORDER[turnIndex];
  if (!t) return { action: null };
  const seq = getTurnSequenceNumber(turnIndex);
  if (t.type === 'BAN') {
    const id = bansOf(finalDraft, t.side)[seq - 1];
    return { action: id ? { kind: 'BAN', side: t.side, championId: id } : null };
  }
  const ordered = picksOf(finalDraft, t.side)
    .map((p, idx) => ({ p, idx }))
    .filter(({ p }) => Boolean(p.championId))
    .sort((a, b) => (a.p.pickNumber ?? 100 + a.idx) - (b.p.pickNumber ?? 100 + b.idx));
  const pick = ordered[seq - 1]?.p;
  if (!pick?.championId) return { action: null };
  if (pick.isAssigned === false || !pick.role) {
    return { action: null, unconfirmedRole: true };
  }
  return { action: { kind: 'PICK', side: t.side, championId: pick.championId, role: pick.role } };
}

/** Mejor valor inmediato disponible en nuestro próximo turno, tras la respuesta rival más probable. */
function nextOwnTurnValue(ctx: EvalContext, start: DraftState, side: Side): { value: number; label: string } | null {
  let node = start;
  for (let guard = 0; guard < 6; guard++) {
    const t = nextTurn(node);
    if (!t) return null;
    if (t.side === side) {
      const cands = generateCandidates(ctx, node, side, t.type, 8);
      let bestV = -Infinity;
      let bestC: DecisionAction | null = null;
      for (const c of cands) {
        const ch = applyAction(node, c.action);
        if (!ch) continue;
        const v = stateValue(ctx, ch, side);
        if (v > bestV) { bestV = v; bestC = c.action; }
      }
      return bestC ? { value: bestV, label: `${bestC.kind === 'PICK' ? 'pick' : 'ban'} ${championName(bestC.championId, ctx.roster)}` } : null;
    }
    const replies = generateCandidates(ctx, node, t.side, t.type, 1);
    if (!replies[0]) return null;
    const nn = applyAction(node, replies[0].action);
    if (!nn) return null;
    node = nn;
  }
  return null;
}

export function analyzeCounterfactual(
  finalDraft: DraftState,
  turnIndex: number,
  roster?: Champion[],
  params?: RecommendParams
): CounterfactualReport {
  const champs = resolveRoster(roster);
  const t = DRAFT_ORDER[turnIndex];
  const board = buildBoardStateAtTurn(finalDraft, turnIndex);
  const extracted = extractActualAction(finalDraft, turnIndex);
  const actionActual = extracted.action;
  const info =
    `Tablero reconstruido con la información disponible antes del turno ${t?.label ?? turnIndex}; no se usa ningún pick o ban posterior. ` +
    'Las respuestas rivales provienen del modelo, no de lo que realmente ocurrió.';
  const blank = (verdict: CounterfactualReport['verdict'], note: string): CounterfactualReport => ({
    turnIndex, turnLabel: t?.label || String(turnIndex), side: t?.side || 'BLUE', kind: t?.type || 'PICK', boardAtTurn: board,
    actual: null, engineBest: null, valueGap: 0, verdict,
    whatWouldHaveChanged: [note], opportunitiesLost: [], threatsRivalCanUse: [], optionsLeftOpen: [],
    futureDecisionsImproved: [], winConditionShifts: [], coverage: null, informationNote: info,
  });
  if (!t || !actionActual) {
    return blank(
      'NO_EVALUABLE',
      extracted.unconfirmedRole
        ? 'El rol del pick en este turno sigue sin confirmar: no se evalúa un enfrentamiento de línea ficticio.'
        : 'No se encontró la decisión real de ese turno en el draft.'
    );
  }

  const options = mergeOptions(buildOptions(params), { forcedTurn: undefined, includeActions: [actionActual] });
  const turn = getActiveTurn(board);
  if (!turn || turn.side !== t.side || turn.type !== t.type) return blank('NO_EVALUABLE', 'El orden del draft no permite reconstruir ese turno.');
  const outcome = runSearch(board, champs, turn, options);
  const report = assemble(outcome, board, champs, options);
  const actual = report.all.find(o => actKey(o.action) === actKey(actionActual)) || null;
  const best = report.best;
  if (!actual || !best) return blank('NO_EVALUABLE', 'No fue posible evaluar la decisión real dentro del presupuesto.');

  const gap = Math.round((best.searchValue - actual.searchValue) * 100) / 100;
  const same = actKey(best.action) === actKey(actual.action);
  const verdict: CounterfactualReport['verdict'] = same || gap < 0.01 ? 'DECISION_OPTIMA' : gap < EQUIVALENCE_EPS ? 'EQUIVALENTE' : gap < 4 ? 'MEJORABLE' : 'COSTOSA';

  const changes: string[] = [];
  const lost: string[] = [];
  const threats: string[] = [];
  const left: string[] = [];
  const future: string[] = [];
  if (!same) {
    changes.push(`Con ${best.championName}${best.action.role ? ` (${best.action.role})` : ''} en lugar de ${actual.championName}: valor robusto ${fmt(best.searchValue)} vs ${fmt(actual.searchValue)} (${fmt(gap)} de diferencia).`);
    if (best.marginal.deltaOverall !== actual.marginal.deltaOverall) {
      changes.push(`Impacto inmediato: ${best.marginal.deltaOverall >= 0 ? '+' : ''}${fmt(best.marginal.deltaOverall)} vs ${actual.marginal.deltaOverall >= 0 ? '+' : ''}${fmt(actual.marginal.deltaOverall)} (composición ${fmt(best.marginal.deltaComp)} vs ${fmt(actual.marginal.deltaComp)}; línea ${fmt(best.marginal.deltaLane)} vs ${fmt(actual.marginal.deltaLane)}).`);
    }
    best.marginal.resolvedNeeds.filter(n => !actual.marginal.resolvedNeeds.includes(n)).forEach(n => lost.push(`No se cubrió ${n}, que ${best.championName} sí resolvía.`));
    best.marginal.winConditionShifts.filter(s => !actual.marginal.winConditionShifts.includes(s)).forEach(s => lost.push(`Condición de victoria no alcanzada: ${s}.`));
    if (best.lossRiskIfWaiting >= 0.2) lost.push(`${best.championName} tenía ${Math.round(best.lossRiskIfWaiting * 100)}% de riesgo de perderse si no se tomaba entonces.`);
  } else {
    changes.push('La decisión real coincide con la mejor opción del motor para ese estado.');
  }
  const worst = actual.rivalResponses.find(r => r.kind === 'MEJOR_RESPUESTA_PLAUSIBLE');
  if (worst) threats.push(`${worst.championName}: ${worst.rationale} (valor para el lado: ${fmt(worst.valueForUs)}).`);
  actual.marginal.createdNeeds.forEach(n => threats.push(`Quedó abierta la necesidad de ${n}.`));
  report.all
    .filter(o => actKey(o.action) !== actKey(actual.action) && !o.prunedEarly && o.classification !== 'DOMINADA')
    .slice(0, 3)
    .forEach(o => left.push(`${o.championName}${o.action.role ? ` (${o.action.role})` : ''} seguía disponible; riesgo de perderse: ${Math.round(o.lossRiskIfWaiting * 100)}%.`));

  const ctx = outcome.ctx;
  const childActual = applyAction(board, actual.action);
  const childBest = applyAction(board, best.action);
  if (childActual && childBest && !same) {
    const na = nextOwnTurnValue(ctx, childActual, t.side);
    const nb = nextOwnTurnValue(ctx, childBest, t.side);
    if (na && nb) {
      const d = nb.value - na.value;
      future.push(
        Math.abs(d) < 0.5
          ? `Tu siguiente turno rinde parecido en ambas líneas (≈${fmt(na.value)}).`
          : `Tu siguiente turno rinde ${fmt(nb.value)} tras ${best.championName} (${nb.label}) vs ${fmt(na.value)} tras ${actual.championName} (${na.label}).`
      );
    }
  }

  return {
    turnIndex, turnLabel: t.label, side: t.side, kind: t.type, boardAtTurn: board,
    actual, engineBest: best, valueGap: gap, verdict,
    whatWouldHaveChanged: changes, opportunitiesLost: lost, threatsRivalCanUse: threats,
    optionsLeftOpen: left, futureDecisionsImproved: future,
    winConditionShifts: actual.marginal.winConditionShifts,
    coverage: report.coverage, informationNote: info,
  };
}

export { potentialOf };
