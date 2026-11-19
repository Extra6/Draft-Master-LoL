/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * Modelo de respuesta del rival.
 *
 * No asume aleatoriedad ni preferencias personales. El rival se modela como un
 * equipo que (a) cubre sus necesidades y maximiza su ganancia con los roles que le
 * quedan abiertos y (b) valora quitarnos nuestras mejores opciones. La distribución
 * es un softmax determinista sobre ese puntaje: es un MODELO, no una predicción.
 *
 *   ESTRATEGICA_PROBABLE  → la de mayor probabilidad según el modelo
 *   DENEGACION            → respuesta cuyo valor principal es quitarnos una opción
 *   ALTERNATIVA           → plausible pero menos probable
 *   (MEJOR_RESPUESTA_PLAUSIBLE se asigna después de la búsqueda: la que más nos perjudica)
 */

import { Champion, DraftState, Role, Side, TurnType } from '../../types';
import { getRoleViabilityAssessment } from '../../utils/championRoles';
import { championName, norm, openRolesOf, takenSet } from './draftModel';
import { Candidate, banSwing, generateCandidates } from './candidates';
import {
  EvalContext,
  confirmedOpponentAt,
  needFit,
  optionTable,
  quickGain,
  simulatePotentials,
  urgentNeedsOf,
} from './evaluator';
import type { DecisionAction } from './types';

export interface RivalModelReply {
  action: DecisionAction;
  probability: number;
  kind: 'ESTRATEGICA_PROBABLE' | 'DENEGACION' | 'ALTERNATIVA';
  score: number;
  rationale: string;
}

const PICK_TEMPERATURE = 5; // puntos de ganancia rápida
const BAN_TEMPERATURE = 0.8; // puntos de potencial medio
const STEAL_WEIGHT = 6; // el potencial medio está en escala menor que la ganancia rápida de un pick

function softmax(scores: number[], tau: number): number[] {
  const max = Math.max(...scores);
  const exps = scores.map(s => Math.exp((s - max) / tau));
  const sum = exps.reduce((a, b) => a + b, 0) || 1;
  return exps.map(e => e / sum);
}

const NEED_LABELS: Record<string, string> = {
  MAGIC_DAMAGE: 'daño mágico',
  PHYSICAL_DAMAGE: 'daño físico',
  FRONTLINE: 'frontline',
  ENGAGE: 'iniciación',
  RANGED_DPS: 'DPS a distancia',
  PEEL_DISENGAGE: 'peel/disengage',
};
export const needLabel = (id: string) => NEED_LABELS[id] || id.toLowerCase();

export function modelRivalReplies(
  ctx: EvalContext,
  draft: DraftState,
  rival: Side,
  perspective: Side,
  type: TurnType,
  breadth: number
): RivalModelReply[] {
  const roster = ctx.roster;
  const name = (id: string) => championName(id, roster);

  const tableP = optionTable(ctx, draft, perspective);
  const baseP = simulatePotentials(ctx, draft);
  /** Cuánto pierde `perspective` (en potencial medio) si el rival se lleva este campeón. */
  const stealOf = (id: string) => {
    const a = simulatePotentials(ctx, draft, new Set([id]));
    return baseP[perspective] !== null && a[perspective] !== null ? (baseP[perspective] as number) - (a[perspective] as number) : 0;
  };
  const bestRoleOf = (id: string): Role | undefined => tableP.find(e => norm(e.id) === norm(id))?.role;

  if (type === 'BAN') {
    const cands = generateCandidates(ctx, draft, rival, 'BAN', breadth + 4);
    const top = cands.slice(0, breadth);
    if (!top.length) return [];
    const probs = softmax(top.map(c => c.pre), BAN_TEMPERATURE);
    return top.map((c, i) => {
      const role = bestRoleOf(c.action.championId);
      return {
        action: c.action,
        probability: probs[i],
        kind: i === 0 ? 'ESTRATEGICA_PROBABLE' : c.pre > 0 ? 'DENEGACION' : 'ALTERNATIVA',
        score: c.pre,
        rationale: role
          ? `Banea ${name(c.action.championId)}, tu mejor opción para ${role}: el reemplazo disponible rinde menos.`
          : `Banea ${name(c.action.championId)} para reducir tus opciones en el orden de picks restante.`,
      };
    });
  }

  // PICK rival
  const needsR = urgentNeedsOf(draft, rival, roster);
  const rolesR = openRolesOf(draft, rival);
  if (!rolesR.length) return [];
  const taken = takenSet(draft);
  const pool = new Map<string, Candidate>();
  const keyOf = (a: DecisionAction) => `${norm(a.championId)}@${a.role}`;
  generateCandidates(ctx, draft, rival, 'PICK', breadth + 8).forEach(c => pool.set(keyOf(c.action), c));
  // robos: nuestras mejores opciones que el rival también puede jugar en un rol abierto
  for (const e of tableP.slice(0, 6)) {
    if (taken.has(norm(e.id))) continue;
    for (const r of rolesR) {
      if (getRoleViabilityAssessment(e.id, r, []).tier === 'NON_VIABLE') continue;
      const action: DecisionAction = { kind: 'PICK', side: rival, championId: e.id, role: r };
      if (!pool.has(keyOf(action))) pool.set(keyOf(action), { action, pre: quickGain(draft, rival, e.id, r, needsR) });
    }
  }
  const scored = [...pool.values()]
    .map(c => {
      const steal = stealOf(c.action.championId);
      return { c, steal, score: c.pre + STEAL_WEIGHT * steal };
    })
    .sort((a, b) => b.score - a.score || a.c.action.championId.localeCompare(b.c.action.championId))
    .slice(0, breadth);
  if (!scored.length) return [];
  const probs = softmax(scored.map(s => s.score), PICK_TEMPERATURE);
  return scored.map((s, i) => {
    const { action } = s.c;
    const role = action.role!;
    const opp = confirmedOpponentAt(draft, rival, role);
    const covers = needsR.filter(n => needFit(action.championId, [n]) === 100).map(needLabel);
    const bits: string[] = [];
    if (covers.length) bits.push(`cubre ${covers.slice(0, 2).join(' y ')}`);
    if (opp) bits.push(`matchup directo contra ${name(opp)} en ${role}`);
    if (s.steal > 0.4) bits.push(`te quita ${name(action.championId)}, tu mejor opción${bestRoleOf(action.championId) ? ' para ' + bestRoleOf(action.championId) : ''}`);
    return {
      action,
      probability: probs[i],
      kind: i === 0 ? 'ESTRATEGICA_PROBABLE' : s.steal > 0.4 ? 'DENEGACION' : 'ALTERNATIVA',
      score: s.score,
      rationale: `${name(action.championId)} (${role}): ${bits.length ? bits.join('; ') : 'encaje estructural en un rol abierto'}.`,
    } as RivalModelReply;
  });
}

export type { Champion };
