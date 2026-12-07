/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * Utilidades compartidas del motor de decisión (extraído de decisionEngine.ts, sin cambios de comportamiento).
 */

import { Champion, DraftState, Role, Side } from '../../types';
import { WinConditionAssessment, WinConditionStatusV2 } from '../../types/draftEvidence';
import { evaluateContextualBan } from '../../utils/banEvaluationEngine';
import { nextTurn, norm, openRolesOf } from './draftModel';
import { EvalContext, optionTable } from './evaluator';
import { banSwing } from './candidates';
import type { CandidateOutcome, DecisionAction } from './types';

export const STATUS_RANK: Record<WinConditionStatusV2, number> = {
  VIABLE: 4, VIABLE_WITH_REQUIREMENTS: 3, SECONDARY: 2, UNRESOLVED: 1, CONTRADICTORY: 0,
};
export const STATUS_LABEL: Record<WinConditionStatusV2, string> = {
  VIABLE: 'Viable', VIABLE_WITH_REQUIREMENTS: 'Viable con requisitos', SECONDARY: 'Secundaria',
  UNRESOLVED: 'Indeterminada', CONTRADICTORY: 'Contradictoria',
};

export function winConditionShifts(before: WinConditionAssessment[], after: WinConditionAssessment[]): { all: string[]; improved: string[] } {
  const all: string[] = [];
  const improved: string[] = [];
  const b = new Map(before.map(w => [w.winCondition, w]));
  for (const w of after) {
    const prev = b.get(w.winCondition);
    if (!prev || prev.status === w.status) continue;
    const text = `${w.labelEs}: ${STATUS_LABEL[prev.status]} → ${STATUS_LABEL[w.status]}`;
    all.push(text);
    if (STATUS_RANK[w.status] > STATUS_RANK[prev.status] && STATUS_RANK[w.status] >= 3) improved.push(w.labelEs);
  }
  return { all, improved };
}

export function banContext(ctx: EvalContext, draft: DraftState, side: Side, id: string, roster?: Champion[], onlyRoles?: Role[]) {
  const rival: Side = side === 'BLUE' ? 'RED' : 'BLUE';
  const allRolesR = openRolesOf(draft, rival);
  const focusedRolesR = onlyRoles?.length ? allRolesR.filter(r => onlyRoles.includes(r)) : [];
  const rolesR = focusedRolesR.length ? focusedRolesR : allRolesR;
  const table = optionTable(ctx, draft, rival);
  let role: Role | undefined;
  let replacement: string | undefined;
  let drop = 0;
  const similar: string[] = [];
  for (const r of rolesR) {
    const inRole = table.filter(e => e.role === r);
    const idx = inRole.findIndex(e => norm(e.id) === norm(id));
    if (idx === 0) {
      role = r;
      replacement = inRole[1]?.id;
      drop = inRole[0].q - (inRole[1]?.q ?? inRole[0].q - 8);
      inRole.slice(1, 4).filter(e => inRole[0].q - e.q <= 3).forEach(e => similar.push(e.id));
      break;
    } else if (focusedRolesR.length && idx > 0 && idx <= 2 && !role) {
      role = r;
      const topAlt = inRole.find(e => norm(e.id) !== norm(id));
      replacement = topAlt?.id;
      drop = topAlt ? Math.max(0, inRole[idx].q - (inRole[idx + 1]?.q ?? inRole[idx].q - 2)) : 0;
      inRole.slice(0, 4).filter(e => norm(e.id) !== norm(id) && Math.abs(inRole[idx].q - e.q) <= 3).forEach(e => similar.push(e.id));
    }
  }
  const sw = banSwing(ctx, draft, side, id);
  let contextualDetail: string | undefined;
  try {
    const fb = evaluateContextualBan({
      bannedChampId: id,
      turnIndex: nextTurn(draft)?.index ?? draft.turnIndex,
      banningSide: side,
      playerSide: side,
      stateAtBanTime: draft,
      allChampions: roster || ctx.roster,
    });
    if (fb.classification === 'SYNERGY_DENIAL' || fb.classification === 'DIRECT_THREAT') {
      contextualDetail = fb.inferredMotivation || fb.mechanicalJustification;
    }
  } catch { /* non-blocking */ }
  return {
    role,
    replacement,
    drop,
    similar,
    denial: sw.denial,
    selfLoss: sw.selfLoss,
    contextualDetail,
  };
}

export const BAN_CLASS_LABEL: Record<string, string> = {
  DIRECT_THREAT: 'amenaza directa',
  PREVENTIVE: 'denegación preventiva',
  SYNERGY_DENIAL: 'negación de sinergia',
  COMFORT_EXCLUSION: 'exclusión de comodidad',
  LOW_EFFICIENCY: 'baja eficiencia',
};

export const ROLE_STANDING_LABEL: Record<NonNullable<CandidateOutcome['roleStanding']>, string> = {
  ESTABLECIDO: 'Rol establecido',
  FLEX_VIABLE: 'Flex viable',
  SITUACIONAL: 'Flex situacional',
  EXPERIMENTAL: 'Rol experimental',
  INCOMPATIBLE: 'Rol incompatible',
};

export const cap = (s: string) => (s ? s[0].toUpperCase() + s.slice(1) : s);
export const fmt = (n: number) => (Math.round(n * 10) / 10).toString();


export const EQUIVALENCE_EPS = 1.25;
export const DOMINANCE_MARGIN = 2.5;
/** Los bans se miden en puntos de potencial (escala menor que un pick realizado). */
export const BAN_EQUIVALENCE_EPS = 0.5;
export const BAN_DOMINANCE_MARGIN = 1.0;
export const epsFor = (o: { action: DecisionAction }) => (o.action.kind === 'BAN' ? BAN_EQUIVALENCE_EPS : EQUIVALENCE_EPS);
export const domFor = (o: { action: DecisionAction }) => (o.action.kind === 'BAN' ? BAN_DOMINANCE_MARGIN : DOMINANCE_MARGIN);
export const rankVal = (o: CandidateOutcome) => o.effectiveValue ?? o.searchValue;
