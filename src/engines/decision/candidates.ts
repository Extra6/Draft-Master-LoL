/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * Generación de candidatos legales y estratégicamente relevantes.
 * No enumera los ~865 pares campeón-rol: usa shortlists dependientes del estado
 * (encaje estructural + counters de la línea abierta + necesidades urgentes)
 * y deja el resto como "no explorado" (se informa en Search Coverage).
 */

import { DraftState, DRAFT_ORDER, Role, Side, TurnType } from '../../types';
import { getChampionRoleProfile, getRoleViabilityAssessment } from '../../utils/championRoles';
import type { SandboxDecisionContext } from '../../teamPrep/types';
import { proRoleShare, proTopPriority } from '../../utils/proMeta';
import {
  evaluateChampionDraftPriority,
  evaluatePickBanUrgency,
  getActiveEvidenceContextInfo,
} from '../evidence/statisticalEvidenceEngine';
import { applyAction, filledPicks, nextTurn, norm, openRolesOf, takenSet } from './draftModel';
import {
  EvalContext,
  OptionEntry,
  contextualFlexValuation,
  counterRank,
  evaluateCompetitiveBanContext,
  focusLaneThreat,
  evaluateTeamFlexCoverage,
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
  competitiveMode?: boolean;
  /** Evaluación universal de roles (Tanda 4B): evita descartes automáticos por rol tradicional. */
  universalRoles?: boolean;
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
    // Sembrar counters directos contra aliados ya revelados cuya línea rival aún está abierta
    for (const allySlot of filledPicks(draft, side)) {
      if (allySlot.isAssigned === false || !allySlot.championId || !allySlot.role) continue;
      if (!rolesR.includes(allySlot.role)) continue;
      for (const c of counterRank(allySlot.role, allySlot.championId)) {
        if (c.lane < 55) break;
        if (!taken.has(norm(c.id))) ids.add(c.id);
        if (ids.size >= 80) break;
      }
    }
    if (tp && side === tp.ownSide && tp.hasRivalData) {
      for (const r of rolesR) {
        for (const sig of tp.rivalTopCandidatesByRole[r].slice(0, 4)) {
          if (!taken.has(norm(sig.championId))) ids.add(sig.championId);
        }
      }
    }

    if (opts.competitiveMode) {
      // Modo Competitivo: ZERO prioridad ciega de pro meta; escaneo contextual sobre los 173 campeones
      // buscando sinergias rivales emergentes, counters a líneas propias/en foco y amenazas de composición.
      const rivalNeeds = urgentNeedsOf(draft, rival, ctx.roster);
      const contextualRanked: { id: string; score: number }[] = [];
      const focusTargetRoles = opts.onlyRoles?.length ? opts.onlyRoles : undefined;
      const useUniversal = Boolean(opts.universalRoles || ctx.universalRoles);
      for (const champ of ctx.roster) {
        if (taken.has(norm(champ.id)) || ids.has(champ.id)) continue;
        let bestQ = 0;
        const scanRoles = focusTargetRoles && focusTargetRoles.some(r => rolesR.includes(r))
          ? rolesR.filter(r => useUniversal || focusTargetRoles.includes(r) || getRoleViabilityAssessment(champ.id, r, champ.tags).tier !== 'NON_VIABLE')
          : rolesR;
        for (const r of scanRoles) {
          if (!useUniversal) {
            const tier = getRoleViabilityAssessment(champ.id, r, champ.tags).tier;
            if (tier === 'NON_VIABLE' || tier === 'OFF_META_PLAYABLE' || tier === 'STRUCTURALLY_COSTLY') continue;
          }
          const q = quickGain(draft, rival, champ.id, r, rivalNeeds);
          if (q > bestQ) bestQ = q;
        }
        if (bestQ >= 56) contextualRanked.push({ id: champ.id, score: bestQ });
      }
      contextualRanked.sort((a, b) => b.score - a.score || a.id.localeCompare(b.id));
      contextualRanked.slice(0, 14).forEach(x => ids.add(x.id));
    } else {
      // candidatos de alta prioridad competitiva real (solo modos estándar): un ban de prioridad no debe quedar fuera por no ser "mejor opción de rol" estática
      proTopPriority(14).forEach(id => { if (!taken.has(norm(id))) ids.add(id); });
    }

    // Foco rol propio (ban): el conjunto candidato se arma desde las amenazas reales a ese rol, no desde la tabla global.
    const focusRoles = opts.onlyRoles?.length ? opts.onlyRoles : undefined;
    // El foco de rol aplica en TODOS los modos (Competitivo y Asistente Guiado): si el usuario lo elige, los candidatos salen de ahí.
    const focusActive = Boolean(focusRoles && focusRoles.some(r => rolesR.includes(r)));
    const focusThreatCache = new Map<string, ReturnType<typeof focusLaneThreat>>();
    const getFocusThreat = (id: string) => {
      if (!focusRoles) return null;
      const hit = focusThreatCache.get(id);
      if (hit) return hit;
      const v = focusLaneThreat(ctx, draft, side, id, focusRoles);
      focusThreatCache.set(id, v);
      return v;
    };
    if (focusActive && focusRoles) {
      const scored: { id: string; t: number }[] = [];
      for (const champ of ctx.roster) {
        if (taken.has(norm(champ.id))) continue;
        const f = getFocusThreat(champ.id);
        if (f?.viable) scored.push({ id: champ.id, t: f.threat });
      }
      scored.sort((a, b) => b.t - a.t || orderingPriority(b.id) - orderingPriority(a.id) || a.id.localeCompare(b.id));
      const keep = new Set(scored.slice(0, Math.max(28, limit + 16)).map(x => x.id));
      for (const id of [...ids]) if (!keep.has(id)) ids.delete(id);
      scored.slice(0, 16).forEach(x => ids.add(x.id));
    }
    (opts.restrictChampions || []).forEach(id => { if (!taken.has(norm(id))) ids.add(id); });
    const restrict = opts.restrictChampions?.map(norm);
    const rivalNeeds = urgentNeedsOf(draft, rival, ctx.roster);
    const evCtx = getActiveEvidenceContextInfo();
    const focusRoleScale = (id: string, role?: Role): number => {
      if (!focusActive || !focusRoles) return 1;
      const targetRole = role ?? getFocusThreat(id)?.role ?? focusRoles[0];
      const pShare = proRoleShare(id, targetRole)?.share ?? null;
      if (pShare !== null) return Math.min(1, Math.max(0.25, pShare * 1.4));
      return getChampionRoleProfile(id).primaryRole === targetRole ? 1 : 0.45;
    };
    const rivalBanBoost = (id: string) => {
      let boost = 0;
      const boostRoles = focusActive && focusRoles ? rolesR.filter(r => focusRoles.includes(r)) : rolesR;
      if (tp && side === tp.ownSide && tp.hasRivalData) {
        for (const r of boostRoles) {
          const sig = tp.rivalScoutingByRole[r]?.[norm(id)];
          if (sig && sig.banThreatDelta > boost) boost = sig.banThreatDelta;
        }
      }
      if (evCtx.patchVerified) {
        const focusRoleForEp = focusActive && focusRoles ? getFocusThreat(id)?.role ?? focusRoles[0] : undefined;
        const ep = evaluateChampionDraftPriority(id, focusRoleForEp);
        if (ep.patchVerified && ep.tierScore !== null && ep.reliabilityTier === 'STATISTICALLY_RELIABLE') {
          const prof = getChampionRoleProfile(id);
          const fitsRivalOpen = prof.plausibleRoles.some(r => boostRoles.includes(r));
          const roleMult = focusRoleScale(id, focusRoleForEp);
          if (opts.competitiveMode) {
            if (fitsRivalOpen && (ep.presence >= 0.15 || (ep.shrunkWinRate ?? 0.5) >= 0.515)) {
              boost += Math.min(0.45, Math.max(0, (ep.tierScore - 50) * 0.014)) * roleMult;
            }
          } else {
            boost += Math.min(0.55, Math.max(-0.2, (ep.tierScore - 50) * 0.018)) * roleMult;
          }
        }
      }
      void rivalNeeds;
      return boost;
    };
    let list: Candidate[] = [...ids].map(id => {
      let preScore = opts.competitiveMode
        ? evaluateCompetitiveBanContext(ctx, draft, side, id, opts.onlyRoles).score + rivalBanBoost(id)
        : banSwing(ctx, draft, side, id, base).swing + rivalBanBoost(id);
      if (!opts.competitiveMode && focusActive && focusRoles) {
        const f = getFocusThreat(id);
        preScore += f?.viable ? Math.min(5, 0.75 + f.threat * 0.55) : -1.5;
      }
      return {
        action: { kind: 'BAN', side, championId: id } as DecisionAction,
        pre: preScore,
      };
    });
    if (restrict) list = list.filter(c => restrict.includes(norm(c.action.championId)));
    list.sort((a, b) => b.pre - a.pre || orderingPriority(b.action.championId) - orderingPriority(a.action.championId) || a.action.championId.localeCompare(b.action.championId));
    return list.slice(0, limit);
  }

  // PICK
  const needs = urgentNeedsOf(draft, side, ctx.roster);
  const allOpen = openRolesOf(draft, side);
  const directRoles = opts.onlyRoles?.length ? allOpen.filter(r => opts.onlyRoles!.includes(r)) : allOpen;

  // Soporte de reubicación flex cuando el rol elegido en "Foco rol propio" ya tiene un campeón flexible que puede rotar a un rol abierto
  const swapTargets: { targetRole: Role; displacedRole: Role; displacedChampId: string }[] = [];
  if (opts.onlyRoles?.length && allOpen.length > 0) {
    const filled = filledPicks(draft, side);
    for (const focusRole of opts.onlyRoles) {
      if (allOpen.includes(focusRole)) continue;
      const occupant = filled.find(p => p.role === focusRole && p.championId);
      if (!occupant?.championId) continue;
      const occProf = getChampionRoleProfile(occupant.championId);
      const validDest = allOpen.find(openR => {
        if (opts.universalRoles || ctx.universalRoles) return true;
        if (!occProf.plausibleRoles.includes(openR)) return false;
        const tier = getRoleViabilityAssessment(occupant.championId!, openR, []).tier;
        return tier !== 'NON_VIABLE' && tier !== 'STRUCTURALLY_COSTLY';
      });
      if (validDest) {
        swapTargets.push({ targetRole: focusRole, displacedRole: validDest, displacedChampId: occupant.championId });
      }
    }
  }

  const roles: Role[] = [...directRoles];
  for (const sw of swapTargets) {
    if (!roles.includes(sw.targetRole)) roles.push(sw.targetRole);
  }
  // Foco en un rol ya cubierto y sin reubicación posible: el foco no aplica; se consideran los roles abiertos en lugar de no recomendar nada.
  if (!roles.length) roles.push(...allOpen);
  if (!roles.length) return [];

  const rivalOpenRoles = openRolesOf(draft, rival);
  const rivalNeeds = urgentNeedsOf(draft, rival, ctx.roster);
  const nt = nextTurn(draft);
  const startIdx = nt ? nt.index : Math.min(draft.turnIndex, DRAFT_ORDER.length - 1);
  const tail = startIdx >= 0 ? DRAFT_ORDER.slice(startIdx + 1) : [];
  const nextOurPickIdx = tail.findIndex(t => t.side === side && t.type === 'PICK');
  const sliceBeforeNextPick = nextOurPickIdx >= 0 ? tail.slice(0, nextOurPickIdx) : tail;
  const oppPicksBeforeNext = sliceBeforeNextPick.filter(t => t.side === rival && t.type === 'PICK').length;
  const oppBansBeforeNext = sliceBeforeNextPick.filter(t => t.side === rival && t.type === 'BAN').length;

  const swapByTargetRole = new Map<Role, Role>(swapTargets.map(s => [s.targetRole, s.displacedRole]));
  const restrict = opts.restrictChampions?.map(norm);
  const rosterIdx = new Set(ctx.roster.map(c => norm(c.id)));
  const evCtx = getActiveEvidenceContextInfo();
  const useUrgency = evCtx.patchVerified || oppPicksBeforeNext > 0;
  const all: Candidate[] = [];
  for (const role of roles) {
    const displacedRole = swapByTargetRole.get(role);
    const ids = restrict
      ? ctx.roster.map(c => c.id).filter(id => restrict.includes(norm(id)) && !taken.has(norm(id)))
      : shortlistFor(ctx, draft, side, role, needs, taken);
    const idSet = new Set(ids.map(norm));
    if (!restrict && tp && side === tp.ownSide && tp.hasOwnData) {
      const useMastery = Boolean(tp.masteryAware || opts.competitiveMode);
      for (const prof of tp.ownTopChampionsByRole[role].slice(0, 4)) {
        if (prof.experienceBand === 'NO_DATA' || prof.prepDelta + (useMastery ? prof.masteryDelta ?? 0 : 0) <= 0) continue;
        if (!rosterIdx.has(norm(prof.championId)) || taken.has(norm(prof.championId))) continue;
        if (!idSet.has(norm(prof.championId))) {
          ids.push(prof.championId);
          idSet.add(norm(prof.championId));
        }
      }
      // Incluir picks flex que múltiples jugadores del equipo propio cubren en roles abiertos
      if (allOpen.length >= 2) {
        for (const prof of tp.ownTopChampionsByRole[role].slice(0, 8)) {
          if (!rosterIdx.has(norm(prof.championId)) || taken.has(norm(prof.championId))) continue;
          if (idSet.has(norm(prof.championId))) continue;
          const cov = evaluateTeamFlexCoverage(draft, side, prof.championId, role, tp, opts.competitiveMode);
          if (cov && cov.coveredCount >= 2 && cov.bonus > 0) {
            ids.push(prof.championId);
            idSet.add(norm(prof.championId));
          }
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
    const useUniversal = Boolean(opts.universalRoles || ctx.universalRoles);
    for (const id of ids) {
      if (!useUniversal && getRoleViabilityAssessment(id, role, []).tier === 'NON_VIABLE' && !restrict) continue;
      const flex = contextualFlexValuation(draft, side, id, role, useUniversal ? { universalRoles: true } : undefined).bonus;
      const useMastery = Boolean(tp?.masteryAware || opts.competitiveMode);
      const teamFlexBonus =
        tp && side === tp.ownSide
          ? (evaluateTeamFlexCoverage(draft, side, id, role, tp, opts.competitiveMode, useUniversal)?.bonus ?? 0) * 0.6
          : 0;
      const prepNudge =
        tp && side === tp.ownSide
          ? ((tp.ownRoleProfiles[role]?.[norm(id)]?.prepDelta ?? 0) +
              (useMastery ? tp.ownRoleProfiles[role]?.[norm(id)]?.masteryDelta ?? 0 : 0)) * 0.65 + teamFlexBonus
          : tp && side !== tp.ownSide
            ? (tp.rivalScoutingByRole[role]?.[norm(id)]?.weightDelta ?? 0) * 0.55
            : 0;
      const urgencyNudge = useUrgency
        ? (() => {
            const urgency = evaluatePickBanUrgency(id, role, {
              oppPicksBeforeNext,
              oppBansBeforeNext,
              substituteDrop: 2.0,
              rivalOpenRoles,
              rivalNeeds,
            });
            return Math.max(-0.2, Math.min(0.7, urgency.urgencyBonus * 0.45));
          })()
        : 0;
      all.push({
        action: { kind: 'PICK', side, championId: id, role, ...(displacedRole ? { displacedRole } : {}) },
        pre: quickGain(draft, side, id, role, needs) + flex + prepNudge + urgencyNudge,
      });
    }
  }
  all.sort((a, b) => b.pre - a.pre || a.action.championId.localeCompare(b.action.championId) || String(a.action.role).localeCompare(String(b.action.role)));
  if (restrict) return all;
  // diversidad por rol: evita que un solo rol monopolice el límite
  const effectiveLimit = opts.onlyRoles?.length === 1 ? Math.max(limit, 22) : limit;
  const perRole = Math.ceil(effectiveLimit / roles.length) + 2;
  const counts = new Map<Role, number>();
  const out: Candidate[] = [];
  for (const c of all) {
    const n = counts.get(c.action.role!) || 0;
    if (n >= perRole) continue;
    counts.set(c.action.role!, n + 1);
    out.push(c);
    if (out.length >= effectiveLimit) break;
  }
  // Cribado de recall sobre TODO el pool viable del parche:
  // En Modo Competitivo (`opts.competitiveMode === true`), se evalúan los 173 campeones sin la cota `roles.length <= 3`,
  // prefiltrando rápidamente con `quickGain` antes de verificar valor realizado para mantener velocidad <80ms.
  const canScreenFullPool = Boolean(opts.screenExtra && opts.screenExtra > 0 && (opts.competitiveMode || roles.length <= 3));
  if (canScreenFullPool) {
    const inSet = new Set(out.map(c => `${norm(c.action.championId)}@${c.action.role}`));
    const preFiltered: Candidate[] = [];
    for (const role of roles) {
      const displacedRole = swapByTargetRole.get(role);
      const roleScreen: Candidate[] = [];
      for (const champ of ctx.roster) {
        if (taken.has(norm(champ.id)) || inSet.has(`${norm(champ.id)}@${role}`)) continue;
        const st = roleStanding(champ.id, role);
        if (st !== 'ESTABLECIDO' && st !== 'FLEX_VIABLE') continue;
        const q = quickGain(draft, side, champ.id, role, needs) + contextualFlexValuation(draft, side, champ.id, role).bonus;
        roleScreen.push({
          action: { kind: 'PICK', side, championId: champ.id, role, ...(displacedRole ? { displacedRole } : {}) },
          pre: q,
        });
      }
      roleScreen.sort((a, b) => b.pre - a.pre || a.action.championId.localeCompare(b.action.championId));
      preFiltered.push(...roleScreen.slice(0, opts.competitiveMode ? 10 : roleScreen.length));
    }
    const screened: Candidate[] = [];
    for (const cand of preFiltered) {
      const child = applyAction(draft, cand.action);
      if (!child) continue;
      const rv = realizedValue(child, side);
      const exactOverall = 0.4 * rv.lane + 0.6 * rv.comp;
      screened.push({ action: cand.action, pre: exactOverall + (cand.pre - 50) * 0.2 });
    }
    screened.sort((a, b) => b.pre - a.pre || a.action.championId.localeCompare(b.action.championId) || String(a.action.role).localeCompare(String(b.action.role)));
    out.push(...screened.slice(0, opts.screenExtra));
  }
  return out;
}
