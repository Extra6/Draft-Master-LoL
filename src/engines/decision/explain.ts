/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * Explicación textual de cada candidato (extraído de decisionEngine.ts, sin cambios de comportamiento).
 */

import { Champion, DraftState, Role, Side } from '../../types';
import { analyzeJungleLaneDependencies, evaluateTemporalComparison, evaluateWinConditionSystem } from '../../utils/compositionValueEngine';
import { extractSideParticipants } from '../strategicStateEngine';
import { applyAction, championName, filledPicks } from './draftModel';
import { EvalContext, contextualFlexValuation, evaluateCompetitiveBanContext, focusLaneThreat, mechanicalAssessment, roleStanding, unconfirmedEnemyCandidatesAt } from './evaluator';
import { proChampion, proLaneMatchup, proPriority, PRO_SOURCE } from '../../utils/proMeta';
import { evaluateChampionDraftPriority, evaluateEmpiricalMatchup, evaluateTeamEmpiricalSynergies, getActiveEvidenceContextInfo } from '../evidence/statisticalEvidenceEngine';
import { actKey } from './search';
import type { CandidateOutcome } from './types';

import { epsFor, rankVal, banContext, cap, fmt } from './decisionHelpers';

export function explain(
  ctx: EvalContext,
  draft: DraftState,
  c: CandidateOutcome,
  roster: Champion[],
  best: CandidateOutcome | null,
  competitiveMode = false,
  onlyRoles?: Role[]
): CandidateOutcome['explanation'] {
  const a = c.action;
  const m = c.marginal;
  const name = c.championName;
  const worst = c.rivalResponses.find(r => r.kind === 'MEJOR_RESPUESTA_PLAUSIBLE');
  const pros: string[] = [];
  const cons: string[] = [];
  let main: string;
  let advantage: string;
  let risk: string;

  if (a.kind === 'PICK') {
    const opp = filledPicks(draft, a.side === 'BLUE' ? 'RED' : 'BLUE').find(p => p.role === a.role && p.isAssigned !== false);
    const flexInfo = contextualFlexValuation(draft, a.side, a.championId, a.role!);
    const afterPick = applyAction(draft, a);
    const enemySide: Side = a.side === 'BLUE' ? 'RED' : 'BLUE';
    const sys = afterPick
      ? (() => {
          const allyP = extractSideParticipants(afterPick, a.side);
          const enemyP = extractSideParticipants(afterPick, enemySide);
          return {
            wc: evaluateWinConditionSystem(allyP, enemyP, { draft: afterPick, allySide: a.side }),
            jg: analyzeJungleLaneDependencies(allyP, enemyP),
            temp: evaluateTemporalComparison(allyP, enemyP),
          };
        })()
      : null;

    const bits: string[] = [];
    if (c.flexSwapNote) bits.push(c.flexSwapNote);
    if (m.resolvedNeeds.length) bits.push(`cubre ${m.resolvedNeeds.join(' y ')}`);
    if (opp && m.deltaLane >= 2) bits.push(`gana ventaja de línea contra ${championName(opp.championId!, roster)} en ${a.role}`);
    if (m.deltaComp >= 1) bits.push(`mejora la composición (+${fmt(m.deltaComp)})`);
    if (sys?.jg.synergyNotes[0] && bits.length < 3) bits.push(`habilita sinergia jungla-línea`);
    main = bits.length
      ? cap(bits.join('; ')) + '.'
      : `Mejor valor de búsqueda para ${a.role}: ${name} mantiene la estructura sin abrir debilidades nuevas.`;
    if (c.flexSwapNote) pros.push(c.flexSwapNote);
    pros.push(...m.resolvedNeeds.map(n => `Cubre ${n}`));
    if (opp && m.deltaLane >= 2) pros.push(`Línea favorable vs ${championName(opp.championId!, roster)} (+${fmt(m.deltaLane)})`);
    if (flexInfo.bonus >= 0.6 && flexInfo.viableOpenRoles.length > 0) {
      pros.push(`Mantiene flex real (${[a.role!, ...flexInfo.viableOpenRoles].join('/')})`);
    }
    if (sys?.jg.synergyNotes[0]) pros.push(sys.jg.synergyNotes[0]);

    advantage = m.winConditionShifts.length
      ? `Condiciones de victoria: ${m.winConditionShifts.slice(0, 2).join('; ')}.`
      : sys?.wc.synergies[0]
      ? sys.wc.synergies[0].description
      : flexInfo.summary
      ? flexInfo.summary
      : `Deja ${Math.max(0, 5 - filledPicks(draft, a.side).length - 1)} pick(s) pendientes por seleccionar.`;
    if (m.winConditionShifts.length) pros.push(...m.winConditionShifts.slice(0, 2));

    const riskBits: string[] = [];
    if (worst) riskBits.push(`si el rival responde ${worst.championName} el valor queda en ${fmt(worst.valueForUs)}`);
    if (sys?.wc.conflicts[0]) riskBits.push(sys.wc.conflicts[0].description);
    if (sys?.jg.frictionNotes[0]) riskBits.push(sys.jg.frictionNotes[0]);
    if (m.createdNeeds.length) riskBits.push(`abre la necesidad de ${m.createdNeeds.join(' y ')}`);
    if (c.lossRiskIfWaiting >= 0.25) riskBits.push(`reservarlo es riesgoso (${Math.round(c.lossRiskIfWaiting * 100)}% de que el rival lo tome)`);
    risk = riskBits.length ? cap(riskBits.slice(0, 3).join('; ')) + '.' : 'Sin riesgo estructural destacable dentro del alcance buscado.';
    cons.push(...m.createdNeeds.map(n => `Abre necesidad de ${n}`));
    if (sys?.wc.conflicts[0]) cons.push(sys.wc.conflicts[0].description);
    if (sys?.jg.frictionNotes[0]) cons.push(sys.jg.frictionNotes[0]);
    if (sys?.temp.throwRisk === 'HIGH') cons.push('Riesgo elevado de no cerrar la ventaja temprana');
    if (worst) cons.push(`Mejor respuesta rival: ${worst.championName} → ${fmt(worst.valueForUs)}`);
  } else {
    const bc = banContext(ctx, draft, a.side, a.championId, roster, onlyRoles);
    if (competitiveMode) {
      const compBan = evaluateCompetitiveBanContext(ctx, draft, a.side, a.championId, onlyRoles);
      const concrete = compBan.concrete || (bc.role !== undefined && bc.drop >= 2.5) || bc.denial >= 0.35;
      c.banKind = concrete ? 'CONCRETA' : 'PREVENTIVA_INCIERTA';
      if (compBan.reasons.length > 0) {
        main = `Bloqueo contextual contra este draft: ${compBan.reasons.join('; ')}.`;
        compBan.reasons.forEach(r => pros.push(cap(r)));
      } else if (bc.role) {
        main = `Quita al rival una pieza clave para ${bc.role}${bc.replacement ? `; el reemplazo (${championName(bc.replacement, roster)}) rinde ${fmt(bc.drop)} puntos menos` : ''}.`;
        pros.push(`Brecha de reemplazo ${fmt(bc.drop)} en ${bc.role}`);
      } else if (bc.denial >= 0.2) {
        main = `Reduce lo que el rival puede cerrar con los picks restantes (−${fmt(bc.denial)} de potencial).`;
      } else {
        main = 'Ban contextual de apertura para restringir flexibilidad rival sin amenazas cerradas aún en el tablero.';
      }
      if (bc.contextualDetail) pros.push(bc.contextualDetail);
    } else {
      const focusInfo = onlyRoles?.length ? focusLaneThreat(ctx, draft, a.side, a.championId, onlyRoles) : null;
      const hasConfirmedFocusTarget = Boolean(focusInfo?.hasConfirmedTarget && focusInfo.vs);
      const concrete =
        (bc.role !== undefined && bc.drop >= 3) ||
        bc.denial >= 0.5 ||
        Boolean(focusInfo?.viable && hasConfirmedFocusTarget && focusInfo.threat >= 2.2);
      const pcb = proChampion(a.championId);
      const hiPriority = !concrete && pcb && pcb.reliable && (proPriority(a.championId) ?? 0) >= 55;
      c.banKind = concrete ? 'CONCRETA' : hiPriority ? 'PRIORIDAD_COMPETITIVA' : 'PREVENTIVA_INCIERTA';
      main = hiPriority
        ? `Ban de prioridad competitiva${onlyRoles?.length ? ` (foco ${onlyRoles.join('/')})` : ''}: ${name} está presente (pick o ban) en ${Math.round(pcb!.presence * 100)}% de ${PRO_SOURCE.games.toLocaleString('en-US')} partidas profesionales. No hay una amenaza específica de este draft.`
        : !concrete
        ? `Ban preventivo de impacto incierto${onlyRoles?.length ? ` en ${onlyRoles.join('/')}` : ''}: no hay una amenaza ni una sinergia concreta que este ban remueva en el estado actual.`
        : focusInfo?.viable && hasConfirmedFocusTarget && focusInfo.threat >= 2.2 && focusInfo.vs
        ? `Bloqueo con foco en ${focusInfo.role}: ${name} castiga a ${championName(focusInfo.vs, roster)} (${Math.round(50 + focusInfo.threat)}/100 de amenaza estimada en el rol).`
        : bc.role
        ? `Quita al rival su mejor opción para ${bc.role}${bc.replacement ? `; el reemplazo (${championName(bc.replacement, roster)}) rinde ${fmt(bc.drop)} puntos menos` : ''}.`
        : bc.denial >= 0.2
          ? `Reduce lo que el rival puede conseguir con el orden de picks restante (−${fmt(bc.denial)} de potencial).`
          : `Su valor para el plan rival es bajo en este estado: banearlo casi no cambia las opciones del rival.`;
      if (focusInfo?.viable && focusInfo.threat >= 1.2 && focusInfo.role) {
        pros.push(
          hasConfirmedFocusTarget && focusInfo.vs
            ? `Presión en ${focusInfo.role} vs ${championName(focusInfo.vs, roster)}`
            : `Amenaza directa sobre el rol ${focusInfo.role}`
        );
      }
      if (bc.role) pros.push(`Brecha de reemplazo ${fmt(bc.drop)} en ${bc.role}`);
      if (bc.contextualDetail) pros.push(bc.contextualDetail);
    }
    advantage = m.banClassification
      ? `Clasificación contextual: ${m.banClassification}${bc.contextualDetail ? ` — ${bc.contextualDetail}` : ''}.`
      : (m.denialValue || 0) >= 0.2 ? `Reduce el potencial rival en ${fmt(m.denialValue || 0)} puntos.` : 'Sin efecto medible sobre las opciones de ningún lado en este estado.';
    if (m.similarAlternatives?.length) cons.push(`Quedan alternativas similares: ${m.similarAlternatives.join(', ')}`);
    const rb: string[] = [];
    if ((m.selfLoss || 0) >= 0.3) rb.push(`te cuesta una opción propia (−${fmt(m.selfLoss || 0)} de potencial)`);
    if (m.similarAlternatives?.length) rb.push(`el rival conserva ${m.similarAlternatives.join(', ')}`);
    if (worst) rb.push(`la mejor respuesta rival (${worst.championName}) deja el valor en ${fmt(worst.valueForUs)}`);
    risk = rb.length ? cap(rb.join('; ')) + '.' : 'Costo propio bajo dentro del alcance buscado.';
    if ((m.selfLoss || 0) >= 0.3) cons.push(`Pierdes una opción propia (−${fmt(m.selfLoss || 0)})`);
  }

  // Cuándo elegirla (relativo a la mejor)
  let whenToChoose = 'Es la recomendación principal del motor.';
  if (best && actKey(best.action) !== actKey(a)) {
    const gap = best.searchValue - c.searchValue;
    const parts: string[] = [];
    if (c.immediateValue > best.immediateValue + 0.5 && gap > 0) {
      parts.push(`si priorizás la ventaja inmediata (+${fmt(c.immediateValue - best.immediateValue)} ahora): el lookahead la penaliza ${fmt(gap)} por las respuestas rivales`);
    }
    if (gap <= epsFor(c)) parts.push(`es equivalente en valor: elegila si querés reservar ${best.championName}${best.lossRiskIfWaiting < 0.15 ? ' (el rival difícilmente lo toma)' : ' aun a riesgo de perderlo'}`);
    if (a.kind === 'PICK' && c.lossRiskIfWaiting < 0.1) parts.push('podés reservarla: el modelo no ve al rival tomándola pronto');
    if (a.kind === 'PICK' && m.resolvedNeeds.length && !best.marginal.resolvedNeeds.some(n => m.resolvedNeeds.includes(n))) parts.push(`elegila si priorizás ${m.resolvedNeeds.join(' y ')}`);
    whenToChoose = parts.length ? cap(parts.join('; ')) + '.' : `Si el contexto cambia (p. ej. el rival ya no puede responder con ${worst?.championName || 'su mejor opción'}).`;
  }
  const evidence: string[] = [];
  const evCtx = getActiveEvidenceContextInfo();
  evidence.push(`Valor robusto ${fmt(c.searchValue)} (peor respuesta rival plausible), esperado ${fmt(c.expectedValue)}, inmediato ${fmt(c.immediateValue)}; profundidad ${c.searchedDepth}.`);
  evidence.push(`Contexto estadístico (${evCtx.patchStatus}): ${evCtx.message}`);
  const champPrio = evaluateChampionDraftPriority(a.championId, a.kind === 'PICK' ? a.role : undefined);
  if (champPrio.games > 0) {
    const ciTxt = champPrio.winRateCI ? `, IC95 [${(champPrio.winRateCI.lower * 100).toFixed(0)}–${(champPrio.winRateCI.upper * 100).toFixed(0)}%]` : '';
    const wrTxt = champPrio.shrunkWinRate !== null
      ? `WR contraído ${(champPrio.shrunkWinRate * 100).toFixed(1)}%`
      : champPrio.rawWinRate !== null
        ? `WR crudo ${(champPrio.rawWinRate * 100).toFixed(1)}% (muestra insuficiente)`
        : 'sin WR';
    evidence.push(`Prioridad estadística ${name}${a.kind === 'PICK' && a.role ? ` (${a.role})` : ''}: ${wrTxt}${ciTxt}, n=${Math.round(champPrio.games)}, playrate ${(champPrio.playRate * 100).toFixed(2)}%, fiabilidad=${champPrio.reliabilityTier}.`);
  }
  if (a.kind === 'PICK') {
    const oppPick = filledPicks(draft, a.side === 'BLUE' ? 'RED' : 'BLUE').find(p => p.role === a.role && p.isAssigned !== false);
    const unconf = oppPick ? [] : unconfirmedEnemyCandidatesAt(draft, a.side, a.role!);
    const roleConfirmTag = (draft.timeline?.length ?? 0) > 0 ? 'rol asignado en draft' : 'rol asignado en tablero';
    evidence.push(oppPick
      ? `Línea ${a.role}: ${name} vs ${championName(oppPick.championId!, roster)} (${roleConfirmTag}) → ${c.laneValue}.`
      : unconf.length
      ? `Línea ${a.role}: sin rival confirmado; expectativa ponderada ante roles ocultos [${unconf.map(u => `${championName(u.championId, roster)} ~${Math.round(u.weight * 100)}%`).join(', ')}] → ${c.laneValue}.`
      : `Línea ${a.role}: sin rival confirmado en ese rol; se usa seguridad de pick ciego (${c.laneValue}), no un matchup.`);
    if (oppPick) {
      const em = evaluateEmpiricalMatchup(a.role!, a.championId, oppPick.championId!);
      if (em.source === 'SOLOQ_26_23' || em.source === 'HYBRID' || (em.n > 0 && em.reliabilityTier === 'INSUFFICIENT_SAMPLE')) {
        evidence.push(em.explanation);
      }
      const pm = proLaneMatchup(a.role!, a.championId, oppPick.championId!);
      if (pm) evidence.push(`Evidencia pro del matchup ${name} vs ${championName(oppPick.championId!, roster)} en ${a.role}: ${pm.n.toFixed(1)} partidas efectivas (ponderadas por recencia), winrate ${(pm.rawWinRate * 100).toFixed(0)}% (contraído ${(pm.winRate * 100).toFixed(1)}%); aporta como máximo ±2 al valor de línea. Es juego profesional, no tu rival concreto.`);
    }
    evidence.push(`Composición ${c.compositionValue} (Δ ${m.deltaComp >= 0 ? '+' : ''}${fmt(m.deltaComp)}), línea Δ ${m.deltaLane >= 0 ? '+' : ''}${fmt(m.deltaLane)}, global ${c.overallValue}.`);
    evidence.push(m.remainingNeeds.length || m.resolvedNeeds.length
      ? `Necesidades urgentes: resuelve [${m.resolvedNeeds.join(', ') || '—'}], quedan [${m.remainingNeeds.join(', ') || '—'}].`
      : 'Sin necesidades urgentes detectadas en el estado actual.');
    const flexInfo = contextualFlexValuation(draft, a.side, a.championId, a.role!);
    if (flexInfo.summary) evidence.push(`Flexibilidad contextual: ${flexInfo.summary}`);
    const standing = roleStanding(a.championId, a.role!);
    if (standing === 'SITUACIONAL' || standing === 'EXPERIMENTAL' || standing === 'INCOMPATIBLE') {
      const what = standing === 'SITUACIONAL' ? 'situacional (fuera de sus roles habituales)' : standing === 'EXPERIMENTAL' ? 'experimental / fuera de meta' : 'incompatible o estructuralmente costoso';
      evidence.push(`Rol ${what}: ${a.championId} en ${a.role} se presenta como alternativa, no como opción establecida; el valor de línea y composición no modela por completo su viabilidad en ese rol.`);
    }
  } else {
    evidence.push(`Efecto del ban en el potencial restante: rival −${fmt(m.denialValue || 0)}, propio −${fmt(m.selfLoss || 0)} (simulación del orden de picks restante).`);
    if (m.banClassification) evidence.push(`Evidencia contextual del motor de bans: ${m.banClassification}.`);
  }
  if (a.kind === 'PICK') {
    // Evidencia contextual sistémica + evidencia mecánica del estado
    const after = applyAction(draft, a);
    if (after) {
      const enemySide: Side = a.side === 'BLUE' ? 'RED' : 'BLUE';
      const allyP = extractSideParticipants(after, a.side);
      const enemyP = extractSideParticipants(after, enemySide);
      const wcSys = evaluateWinConditionSystem(allyP, enemyP, { draft: after, allySide: a.side });
      const jgDep = analyzeJungleLaneDependencies(allyP, enemyP);
      const tempCmp = evaluateTemporalComparison(allyP, enemyP);
      const empSyn = evaluateTeamEmpiricalSynergies(allyP, enemyP);
      for (const syn of empSyn.confirmedSynergies.slice(0, 2)) {
        evidence.push(`Sinergia estadística+causal (${syn.evidenceKind}): ${syn.explanation}`);
        pros.push(`${syn.channel}: +${(syn.residualLift * 100).toFixed(1)}% lift residual (${syn.corroborationReasons[0] || 'kit verificado'})`);
      }
      for (const cw of empSyn.correlationWarnings.slice(0, 1)) {
        evidence.push(`Nota de correlación (${cw.evidenceKind}): ${cw.explanation}`);
      }
      if (wcSys.synergies[0]) evidence.push(`Sinergia estratégica: ${wcSys.synergies[0].description}`);
      if (wcSys.conflicts[0]) evidence.push(`Conflicto estratégico: ${wcSys.conflicts[0].description}`);
      if (jgDep.frictionNotes[0] || jgDep.synergyNotes[0]) {
        evidence.push(`Dependencia jungla–líneas: ${jgDep.frictionNotes[0] || jgDep.synergyNotes[0]}`);
      }
      evidence.push(`Curva temporal: ${tempCmp.comparativeSummary} (cierre ${tempCmp.closingCapability}, contención ${tempCmp.stallingResilience}, riesgo de pérdida ${tempCmp.throwRisk}).`);

      const before = mechanicalAssessment(draft, a.side);
      const now = mechanicalAssessment(after, a.side);
      const prev = new Set(before.items.map(i => i.id));
      const fresh = now.items.filter(i => !prev.has(i.id));
      const delta = now.net - before.net;
      for (const i of fresh.slice(0, 2)) {
        const tag = i.unverified ? ' [sin verificar]' : '';
        evidence.push(`Mecánica ${i.benefits === 'US' ? 'a favor' : 'en contra'} [nivel ${i.tier}${tag}] (${i.points >= 0 ? '+' : ''}${i.points} pts): ${i.headline}. Peso: ${i.why}.`);
        if (i.benefits === 'US') {
          const strength = i.unverified ? 'sin verificar' : i.tier === 1 ? 'confirmada' : i.tier === 2 ? 'condicional' : 'situacional';
          pros.push(i.headline.split(' puede ')[0] + ': ventaja mecánica ' + strength);
        } else {
          cons.push('Expuesto: ' + i.headline.split(' puede ')[0]);
        }
      }
      if (fresh.length) evidence.push(`Efecto neto de la evidencia mecánica sobre la valoración: ${delta >= 0 ? '+' : ''}${fmt(delta)} pts (tope ±3, solo niveles 1-3).`);
      else evidence.push('Sin interacción mecánica con peso suficiente: la valoración no se modificó por mecánica.');
    }
  }
  if (c.playerPrep) {
    evidence.push(
      `Capacidad estructural del draft: robusto ${fmt(c.searchValue)} (separado de preparación individual).`
    );
    evidence.push(
      `Preparación individual (${c.playerPrep.band}): ${c.playerPrep.reason} (ajuste acotado ${c.playerPrep.delta >= 0 ? '+' : ''}${fmt(c.playerPrep.delta)} → efectivo ${fmt(rankVal(c))}).`
    );
    if (c.playerPrep.band === 'FREQUENT' && c.playerPrep.delta > 0.3) {
      pros.push(`Pool preparado (${c.playerPrep.gamesCount}J, uso frecuente)`);
    } else if (c.playerPrep.masteryOnlyWarning) {
      cons.push('Solo maestría sin partidas recientes: sin bono de preparación');
    } else if (c.playerPrep.smallSampleWinRate) {
      cons.push(`Muestra pequeña (${c.playerPrep.gamesCount}J, n<5): WR no ponderado`);
    }
  }
  if (c.teamFlex) {
    evidence.push(
      `Cobertura flex del equipo (${c.teamFlex.coveredCount}/${c.teamFlex.allViableRoles.length} roles abiertos, +${fmt(c.teamFlex.appliedBonus)}): ${c.teamFlex.summary}.`
    );
    if (c.teamFlex.coveredCount >= 2 && c.teamFlex.appliedBonus > 0) {
      pros.push(`Flex real de equipo (${c.teamFlex.rolesCovered.join('/')})`);
    }
  }
  if (c.rivalScoutingNote) {
    evidence.push(`Scouting rival ponderado: ${c.rivalScoutingNote}.`);
  }
  evidence.push('Los matchups dependen del rol, la línea y la composición de este estado; no se asumen counters universales.');
  return { main, advantage, risk, whenToChoose, pros: pros.slice(0, 4), cons: cons.slice(0, 4), evidence };
}

/* ───────────────────────── Informe ───────────────────────── */

