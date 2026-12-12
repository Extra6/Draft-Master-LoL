/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * Separa lo que una recomendación tiene como DATO CONFIRMADO (Diamante 4+), como HIPÓTESIS (lectura de kit/composición)
 * y como PREDICCIÓN (lo que depende de picks rivales aún ocultos). Función pura.
 */
import type { BuilderRecommendation, Role } from '../types';
import { getChampionRoleProfile } from '../utils/championRoles';
import { ladderMatchup, ladderChampionStats } from '../utils/ladderMeta';
import type { CompanionState } from './lcuMapper';

export type Certainty = 'FIRM' | 'PROVISIONAL' | 'TENTATIVE';

export interface RecEvidence {
  confirmed: string[];
  hypotheses: string[];
  predictions: string[];
  certainty: Certainty;
}

/** Firme solo con rival completo; provisional con 3-4 picks rivales; tentativa con menos. */
export function certaintyFor(enemyPickCount: number): Certainty {
  return enemyPickCount >= 5 ? 'FIRM' : enemyPickCount >= 3 ? 'PROVISIONAL' : 'TENTATIVE';
}

export function buildEvidence(rec: BuilderRecommendation, role: Role, state: CompanionState): RecEvidence {
  const confirmed: string[] = [];
  const hypotheses: string[] = [];
  const predictions: string[] = [];

  const rs = ladderChampionStats(rec.championId, role);
  if (rs && rs.games >= 100) confirmed.push(`Diamante 4+ en ${role}: ${Math.round(rs.winRate * 1000) / 10}% de victorias (${Math.round(rs.games)} partidas)`);

  // Cruces medidos contra rivales ya visibles que pueden jugar este rol
  for (const enemy of state.enemyPickedIds) {
    if (!getChampionRoleProfile(enemy).plausibleRoles.includes(role)) continue;
    const m = ladderMatchup(role, rec.championId, enemy);
    if (m && m.games >= 30) confirmed.push(`vs ${enemy}: ${Math.round(m.winRate * 1000) / 10}% (${m.games} partidas Diamante 4+)`);
  }

  if (rec.resolvedNeeds?.length) hypotheses.push(`Cubre ${rec.resolvedNeeds.slice(0, 2).join(' y ')} (lectura de kit/composición, no medida)`);
  if (rec.winCondition) hypotheses.push(rec.winCondition);

  const hidden = 5 - state.enemyPickCount;
  if (hidden > 0) predictions.push(`Faltan ${hidden} picks rivales: el valor contra ellos es estimado`);
  if (rec.enemyResponseRisk) predictions.push(rec.enemyResponseRisk);
  if (rec.timingCost) predictions.push(rec.timingCost);

  return { confirmed, hypotheses, predictions, certainty: certaintyFor(state.enemyPickCount) };
}
