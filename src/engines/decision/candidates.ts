/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * Generación de candidatos legales y estratégicamente relevantes.
 * No enumera los ~865 pares campeón-rol: usa shortlists dependientes del estado
 * (encaje estructural + counters de la línea abierta + necesidades urgentes)
 * y deja el resto como "no explorado" (se informa en Search Coverage).
 */

import { DraftState, Role, Side, TurnType } from '../../types';
import { getChampionRoleProfile, getRoleViabilityAssessment } from '../../utils/championRoles';
import { norm, openRolesOf, takenSet } from './draftModel';
import {
  EvalContext,
  OptionEntry,
  optionTable,
  quickGain,
  shortlistFor,
  simulatePotentials,
  urgentNeedsOf,
} from './evaluator';
import type { DecisionAction } from './types';

export interface Candidate {
  action: DecisionAction;
  /** Puntaje previo barato (ganancia rápida o valor de denegación) usado para ordenar/podar. */
  pre: number;
}

export interface CandidateOptions {
  onlyRoles?: Role[];
  restrictChampions?: string[];
}

/**
 * Efecto de quitar `id` del pool (ban o pick del otro lado) sobre el diferencial de potencial
 * (potencial propio − potencial rival) del lado `owner`. Positivo = nos conviene.
 */
export function banSwing(ctx: EvalContext, draft: DraftState, owner: Side, id: string, base?: Record<Side, number | null>): {
  swing: number; denial: number; selfLoss: number;
} {
  const rival: Side = owner === 'BLUE' ? 'RED' : 'BLUE';
  const b = base || simulatePotentials(ctx, draft);
  const a = simulatePotentials(ctx, draft, new Set([id]));
  const denial = b[rival] !== null && a[rival] !== null ? (b[rival] as number) - (a[rival] as number) : 0;
  const selfLoss = b[owner] !== null && a[owner] !== null ? (b[owner] as number) - (a[owner] as number) : 0;
  return { swing: denial - selfLoss, denial, selfLoss };
}

export function generateCandidates(
  ctx: EvalContext,
  draft: DraftState,
  side: Side,
  type: TurnType,
  limit: number,
  opts: CandidateOptions = {}
): Candidate[] {
  const taken = takenSet(draft);
  const rival: Side = side === 'BLUE' ? 'RED' : 'BLUE';

  if (type === 'BAN') {
    const tableR = optionTable(ctx, draft, rival);
    const tableS = optionTable(ctx, draft, side);
    const base = simulatePotentials(ctx, draft);
    const ids = new Set<string>();
    [...tableR, ...tableS].forEach(e => { if (!taken.has(norm(e.id))) ids.add(e.id); });
    (opts.restrictChampions || []).forEach(id => { if (!taken.has(norm(id))) ids.add(id); });
    const restrict = opts.restrictChampions?.map(norm);
    let list: Candidate[] = [...ids].map(id => ({
      action: { kind: 'BAN', side, championId: id } as DecisionAction,
      pre: banSwing(ctx, draft, side, id, base).swing,
    }));
    if (restrict) list = list.filter(c => restrict.includes(norm(c.action.championId)));
    list.sort((a, b) => b.pre - a.pre || a.action.championId.localeCompare(b.action.championId));
    return list.slice(0, limit);
  }

  // PICK
  const needs = urgentNeedsOf(draft, side, ctx.roster);
  let roles = openRolesOf(draft, side);
  if (opts.onlyRoles?.length) roles = roles.filter(r => opts.onlyRoles!.includes(r));
  if (!roles.length) return [];
  const restrict = opts.restrictChampions?.map(norm);
  const all: Candidate[] = [];
  for (const role of roles) {
    const ids = restrict
      ? ctx.roster.map(c => c.id).filter(id => restrict.includes(norm(id)) && !taken.has(norm(id)))
      : shortlistFor(ctx, draft, side, role, needs, taken);
    for (const id of ids) {
      if (getRoleViabilityAssessment(id, role, []).tier === 'NON_VIABLE' && !restrict) continue;
      const flex = getChampionRoleProfile(id).isFlex ? 1.5 : 0; // desempate: preserva opciones de rol
      all.push({
        action: { kind: 'PICK', side, championId: id, role },
        pre: quickGain(draft, side, id, role, needs) + flex,
      });
    }
  }
  all.sort((a, b) => b.pre - a.pre || a.action.championId.localeCompare(b.action.championId) || String(a.action.role).localeCompare(String(b.action.role)));
  if (restrict) return all;
  // diversidad por rol: evita que un solo rol monopolice el límite
  const perRole = Math.ceil(limit / roles.length) + 2;
  const counts = new Map<Role, number>();
  const out: Candidate[] = [];
  for (const c of all) {
    const n = counts.get(c.action.role!) || 0;
    if (n >= perRole) continue;
    counts.set(c.action.role!, n + 1);
    out.push(c);
    if (out.length >= limit) break;
  }
  return out;
}
