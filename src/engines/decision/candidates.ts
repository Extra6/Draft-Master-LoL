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
import { getRoleViabilityAssessment } from '../../utils/championRoles';
import type { SandboxDecisionContext } from '../../teamPrep/types';
import { proTopPriority } from '../../utils/proMeta';
import { applyAction } from './draftModel';
import { norm, openRolesOf, takenSet } from './draftModel';
import {
  EvalContext,
  OptionEntry,
  contextualFlexValuation,
  optionTable,
  quickGain,
  shortlistFor,
  realizedValue,
  roleStanding,
  simulatePotentials,
  orderingPriority,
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
  /** Cribado de valor inmediato sobre todo el pool viable: añade hasta N candidatos que la shortlist omitió. */
  screenExtra?: number;
  teamPrep?: SandboxDecisionContext;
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
  const tp = opts.teamPrep;

  if (type === 'BAN') {
    const tableR = optionTable(ctx, draft, rival);
    const tableS = optionTable(ctx, draft, side);
    const base = simulatePotentials(ctx, draft);
    const ids = new Set<string>();
    [...tableR, ...tableS].forEach(e => { if (!taken.has(norm(e.id))) ids.add(e.id); });
    const rolesR = openRolesOf(draft, rival);
    if (tp && side === tp.ownSide && tp.hasRivalData) {
      for (const r of rolesR) {
        for (const sig of tp.rivalTopCandidatesByRole[r].slice(0, 4)) {
          if (!taken.has(norm(sig.championId))) ids.add(sig.championId);
        }
      }
    }
    // candidatos de alta prioridad competitiva real: un ban de prioridad no debe quedar fuera por no ser "mejor opción de rol" estática
    proTopPriority(14).forEach(id => { if (!taken.has(norm(id))) ids.add(id); });
    (opts.restrictChampions || []).forEach(id => { if (!taken.has(norm(id))) ids.add(id); });
    const restrict = opts.restrictChampions?.map(norm);
    const rivalBanBoost = (id: string) => {
      if (!tp || side !== tp.ownSide || !tp.hasRivalData) return 0;
      let best = 0;
      for (const r of rolesR) {
        const sig = tp.rivalScoutingByRole[r]?.[norm(id)];
        if (sig && sig.banThreatDelta > best) best = sig.banThreatDelta;
      }
      return best;
    };
    let list: Candidate[] = [...ids].map(id => ({
      action: { kind: 'BAN', side, championId: id } as DecisionAction,
      pre: banSwing(ctx, draft, side, id, base).swing + rivalBanBoost(id),
    }));
    if (restrict) list = list.filter(c => restrict.includes(norm(c.action.championId)));
    list.sort((a, b) => b.pre - a.pre || orderingPriority(b.action.championId) - orderingPriority(a.action.championId) || a.action.championId.localeCompare(b.action.championId));
    return list.slice(0, limit);
  }

  // PICK
  const needs = urgentNeedsOf(draft, side, ctx.roster);
  let roles = openRolesOf(draft, side);
  if (opts.onlyRoles?.length) roles = roles.filter(r => opts.onlyRoles!.includes(r));
  if (!roles.length) return [];
  const restrict = opts.restrictChampions?.map(norm);
  const rosterIdx = new Set(ctx.roster.map(c => norm(c.id)));
  const all: Candidate[] = [];
  for (const role of roles) {
    const ids = restrict
      ? ctx.roster.map(c => c.id).filter(id => restrict.includes(norm(id)) && !taken.has(norm(id)))
      : shortlistFor(ctx, draft, side, role, needs, taken);
    const idSet = new Set(ids.map(norm));
    if (!restrict && tp && side === tp.ownSide && tp.hasOwnData) {
      for (const prof of tp.ownTopChampionsByRole[role].slice(0, 4)) {
        if (prof.experienceBand === 'NO_DATA' || prof.prepDelta + (tp.masteryAware ? prof.masteryDelta ?? 0 : 0) <= 0) continue;
        if (!rosterIdx.has(norm(prof.championId)) || taken.has(norm(prof.championId))) continue;
        if (!idSet.has(norm(prof.championId))) {
          ids.push(prof.championId);
          idSet.add(norm(prof.championId));
        }
      }
    }
    if (!restrict && tp && side !== tp.ownSide && tp.hasRivalData) {
      for (const sig of tp.rivalTopCandidatesByRole[role].slice(0, 4)) {
        if (sig.weightDelta <= 0) continue;
        if (!rosterIdx.has(norm(sig.championId)) || taken.has(norm(sig.championId))) continue;
        if (!idSet.has(norm(sig.championId))) {
          ids.push(sig.championId);
          idSet.add(norm(sig.championId));
        }
      }
    }
    for (const id of ids) {
      if (getRoleViabilityAssessment(id, role, []).tier === 'NON_VIABLE' && !restrict) continue;
      const flex = contextualFlexValuation(draft, side, id, role).bonus;
      const prepNudge =
        tp && side === tp.ownSide
          ? ((tp.ownRoleProfiles[role]?.[norm(id)]?.prepDelta ?? 0) +
              (tp.masteryAware ? tp.ownRoleProfiles[role]?.[norm(id)]?.masteryDelta ?? 0 : 0)) * 0.65
          : tp && side !== tp.ownSide
            ? (tp.rivalScoutingByRole[role]?.[norm(id)]?.weightDelta ?? 0) * 0.55
            : 0;
      all.push({
        action: { kind: 'PICK', side, championId: id, role },
        pre: quickGain(draft, side, id, role, needs) + flex + prepNudge,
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
  // Cribado de recall: la shortlist es heurística y puede omitir opciones fuertes. Se evalúa el valor inmediato
  // (realizado, con caché) de todo el pool viable del rol y se añaden las mejores que no entraron.
  // Con 4-5 roles abiertos el tablero casi no aporta información (los valores inmediatos son casi planos) y el cribado
  // costaría ~2 s: se aplica cuando quedan ≤3 roles, donde sí discrimina.
  if (opts.screenExtra && opts.screenExtra > 0 && roles.length <= 3) {
    const inSet = new Set(out.map(c => `${norm(c.action.championId)}@${c.action.role}`));
    const screened: Candidate[] = [];
    for (const role of roles) {
      for (const champ of ctx.roster) {
        if (taken.has(norm(champ.id)) || inSet.has(`${norm(champ.id)}@${role}`)) continue;
        // solo roles confiables: un rol situacional/experimental nunca sería recomendación principal (ver classify)
        const st = roleStanding(champ.id, role);
        if (st !== 'ESTABLECIDO' && st !== 'FLEX_VIABLE') continue;
        const action = { kind: 'PICK', side, championId: champ.id, role } as DecisionAction;
        const child = applyAction(draft, action);
        if (!child) continue;
        screened.push({ action, pre: realizedValue(child, side).overall });
      }
    }
    screened.sort((a, b) => b.pre - a.pre || a.action.championId.localeCompare(b.action.championId) || String(a.action.role).localeCompare(String(b.action.role)));
    // el orden raíz es por `pre`; los añadidos usan su valor inmediato como `pre` (misma escala 0-100 aprox.)
    out.push(...screened.slice(0, opts.screenExtra));
  }
  return out;
}
