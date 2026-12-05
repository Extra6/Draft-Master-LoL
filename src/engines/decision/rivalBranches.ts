/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * Ramas de respuesta rival e hipótesis de información oculta (extraído de decisionEngine.ts, sin cambios de comportamiento).
 */

import { Champion, DraftState, Role, Side } from '../../types';
import { applyAction, championName, getSideRoleConstraintMap, norm, picksOf } from './draftModel';
import { EvalContext, realizedValue } from './evaluator';
import { getChampionRoleProfile } from '../../utils/championRoles';
import { SearchOutcome, SearchedCandidate, actKey } from './search';
import type { CandidateOutcome, FutureConsequences, RivalReplyLine } from './types';


const fmt = (n: number) => (Math.round(n * 10) / 10).toString();
interface HiddenHypothesis { text: string; base: number; value: number }

export function toLines(outcome: SearchOutcome, cand: SearchedCandidate, roster: Champion[]): RivalReplyLine[] {
  const raw = outcome.rivalLines.get(actKey(cand.action)) || [];
  if (!raw.length) return [];
  const minV = Math.min(...raw.map(l => l.value));
  const worstIdx = raw.findIndex(x => x.value === minV);
  const topProbIdx = raw.reduce((bi, l, i) => (l.reply.probability > raw[bi].reply.probability ? i : bi), 0);
  const bestRivalIdx = raw.reduce((bi, l, i) => (l.reply.rivalOwnScore > raw[bi].reply.rivalOwnScore ? i : bi), 0);

  return raw
    .map((l, i) => {
      let kind: RivalReplyLine['kind'];
      let suffix = '';
      if (i === worstIdx) {
        kind = 'MEJOR_RESPUESTA_PLAUSIBLE';
        if (i === topProbIdx && i === bestRivalIdx) {
          suffix = ' (coincide: también la más probable y mejor estratégica para el rival)';
        } else if (i === topProbIdx) {
          suffix = ' (también la más probable según el modelo)';
        } else if (i === bestRivalIdx) {
          suffix = ' (también la mejor estratégica propia para el rival)';
        }
      } else if (i === bestRivalIdx && bestRivalIdx !== topProbIdx) {
        kind = 'MEJOR_PARA_RIVAL';
        suffix = ' (mejor ganancia estratégica propia para el rival)';
      } else if (i === topProbIdx) {
        kind = 'ESTRATEGICA_PROBABLE';
        if (i === bestRivalIdx) suffix = ' (coincide con la mejor estratégica propia para el rival)';
      } else {
        kind = l.reply.kind === 'ESTRATEGICA_PROBABLE' ? 'ALTERNATIVA' : l.reply.kind;
      }
      return {
        action: l.reply.action,
        championName: championName(l.reply.action.championId, roster) + (l.reply.action.role ? ` (${l.reply.action.role})` : ''),
        probability: Math.round(l.reply.probability * 100) / 100,
        kind,
        valueForUs: Math.round(l.value * 10) / 10,
        rationale: l.reply.rationale + suffix,
      } as RivalReplyLine;
    })
    .sort((a, b) => a.valueForUs - b.valueForUs);
}


/** Valor realizado de la mejor opción bajo cada hipótesis de rol de los picks rivales sin confirmar. */
export function hiddenInfoHypotheses(draft: DraftState, best: CandidateOutcome, roster: Champion[]): HiddenHypothesis[] {
  const out: HiddenHypothesis[] = [];
  const side = best.action.side;
  const rival: Side = side === 'BLUE' ? 'RED' : 'BLUE';
  const child = applyAction(draft, best.action);
  if (!child) return out;
  const base = realizedValue(child, side).overall;
  const key = rival === 'BLUE' ? 'bluePicks' : 'redPicks';
  const slots = picksOf(child, rival);
  const constraintMap = getSideRoleConstraintMap(slots);
  for (const s of slots) {
    if (!s.championId || s.isAssigned !== false) continue;
    const prof = getChampionRoleProfile(s.championId);
    const constrained = constraintMap.get(norm(s.championId))?.possibleRoles;
    const plausible = constrained?.length ? constrained : (s.typicalRoles?.length ? s.typicalRoles : prof.plausibleRoles);
    for (const alt of plausible) {
      let moved: typeof slots;
      if (alt === s.role) {
        moved = slots.map(x => (x === s ? { ...x, isAssigned: true } : x));
      } else {
        const target = slots.find(x => x.role === alt && (!x.championId || x.isAssigned === false));
        if (!target || target === s) continue;
        moved = slots.map(x => {
          if (x === s) {
            return target.championId
              ? { ...x, championId: target.championId, isAssigned: false, typicalRoles: target.typicalRoles }
              : { ...x, championId: null };
          }
          if (x === target) {
            return { ...x, championId: s.championId, isAssigned: true, typicalRoles: s.typicalRoles };
          }
          return x;
        });
      }
      const v = realizedValue({ ...child, [key]: moved } as DraftState, side).overall;
      out.push({ base, value: v, text: `Si ${championName(s.championId, roster)} (rol sin confirmar) termina en ${alt}: tu valor realizado pasa de ${fmt(base)} a ${fmt(v)} (${v - base >= 0 ? '+' : ''}${fmt(v - base)}).` });
    }
  }
  return out;
}

export function hiddenInfoScenarios(
  _ctx: EvalContext,
  draft: DraftState,
  best: CandidateOutcome,
  roster: Champion[]
): string[] {
  const lines = hiddenInfoHypotheses(draft, best, roster).map(h => h.text);
  const child = applyAction(draft, best.action);
  const bh = child ? realizedValue(child, best.action.side).botHidden : undefined;
  if (bh) {
    const rolEs = bh.missingRole === 'SUPPORT' ? 'soporte' : 'ADC';
    const lo = [...bh.hypotheses].sort((a, b) => a.lane - b.lane);
    const worst = lo.slice(0, 1)[0], bestH = lo[lo.length - 1];
    lines.unshift(`El ${rolEs} rival sigue oculto: valor esperado del dúo ${fmt(bh.duoLane)} (sin el dúo, ${fmt(bh.soloLane)}); entre las hipótesis va de ${fmt(worst.lane)} (${championName(worst.id, roster)}) a ${fmt(bestH.lane)} (${championName(bestH.id, roster)}).`);
  }
  return lines.slice(0, 4);
}

export function buildRivalBranches(
  draft: DraftState,
  best: CandidateOutcome,
  roster: Champion[]
): NonNullable<FutureConsequences['rivalBranches']> {
  const side = best.action.side;
  const rival: Side = side === 'BLUE' ? 'RED' : 'BLUE';
  const child = applyAction(draft, best.action);
  if (!child) return [];
  const base = realizedValue(child, side).overall;
  const key = rival === 'BLUE' ? 'bluePicks' : 'redPicks';
  const slots = picksOf(child, rival);
  const constraintMap = getSideRoleConstraintMap(slots);
  const branches: NonNullable<FutureConsequences['rivalBranches']> = [];

  for (const s of slots) {
    if (!s.championId || s.isAssigned !== false) continue;
    const prof = getChampionRoleProfile(s.championId);
    const constrained = constraintMap.get(norm(s.championId))?.possibleRoles;
    const baseRoles = constrained?.length ? constrained : (s.typicalRoles?.length ? s.typicalRoles : prof.plausibleRoles);
    const candidates: Role[] = [];
    for (const r of baseRoles) {
      if (!candidates.includes(r) && !slots.some(x => x.role === r && x.championId && x.isAssigned !== false && x !== s)) {
        candidates.push(r);
      }
    }
    if (!candidates.length && s.role) candidates.push(s.role as Role);

    const candidateRoles: { role: Role; impact: string }[] = [];
    let minV = Infinity;
    let maxV = -Infinity;
    for (const r of candidates.slice(0, 3)) {
      let moved: typeof slots;
      if (r === s.role) {
        moved = slots.map(x => (x === s ? { ...x, isAssigned: true } : x));
      } else {
        const target = slots.find(x => x.role === r && (!x.championId || x.isAssigned === false));
        if (!target || target === s) continue;
        moved = slots.map(x => {
          if (x === s) {
            return target.championId
              ? { ...x, championId: target.championId, isAssigned: false, typicalRoles: target.typicalRoles }
              : { ...x, championId: null };
          }
          if (x === target) {
            return { ...x, championId: s.championId, isAssigned: true, typicalRoles: s.typicalRoles };
          }
          return x;
        });
      }
      const v = realizedValue({ ...child, [key]: moved } as DraftState, side).overall;
      minV = Math.min(minV, v);
      maxV = Math.max(maxV, v);
      const diff = v - base;
      candidateRoles.push({
        role: r,
        impact: `Valor ${fmt(v)} (${diff >= 0 ? '+' : ''}${fmt(diff)})`,
      });
    }
    if (candidateRoles.length > 0) {
      const spread = minV < Infinity ? Math.round((maxV - minV) * 10) / 10 : 0;
      branches.push({
        championName: championName(s.championId, roster),
        candidateRoles,
        certaintyNote: spread >= 1.5
          ? `Rol sin confirmar (?): su asignación mueve tu valor en ${fmt(spread)} pts.`
          : 'Rol sin confirmar (?): impacto moderado entre carriles plausibles.',
      });
    }
  }
  return branches.slice(0, 2);
}

