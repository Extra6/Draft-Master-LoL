/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * Resolvedor dinámico de roles y optimizador 5v5 para Modo Guiado / vs IA.
 * - Garantiza invariante de biyección: los 5 slots de un equipo siempre tienen 5 roles únicos.
 * - Mantiene abiertas las posiciones viables de picks flex (Diana, Jayce, Quinn, etc.)
 *   mientras exista incertidumbre real en el draft y las estrecha con picks posteriores.
 * - Al completar (o reevaluar en curso), optimiza la distribución de los 5 campeones
 *   entre los 5 roles considerando viabilidad, matchups, composición y experiencia.
 */

import { Champion, DraftSlot, Role, Side } from '../types';
import { SandboxDecisionContext } from '../teamPrep/types';
import {
  ALL_ROLES,
  getChampionRoleProfile,
  getRoleViabilityAssessment,
  normalizeChampionKey,
} from './championRoles';
import { getChampionCapabilities } from './championCapabilities';
import { proRoles } from './proMeta';
import { ladderRolePopularity, ladderRoleWeight } from './ladderMeta';
import { calculateLaneValue } from './laneValueEngine';
import { calculateDeterministicBlindPickLaneValue } from './draftEvidenceBuilder';
import { evaluateCompositionValue } from './compositionValueEngine';
import { resolveSideRoleConstraints } from '../engines/decision/draftModel';

export type RoleConflictType =
  | 'NONE'
  | 'CONTESTED_ROLE'
  | 'NO_VIABLE_ROLE'
  | 'UNCONFIRMED_FLEX';

export interface RoleAssignmentCandidate {
  assignment: Record<string, Role>; // champId (lower) -> Role
  score: number;
  summary: string;
}

export interface OptimalTeamRolesResult {
  assignmentByChamp: Record<string, Role>;
  bestScore: number;
  confidence: number; // 0-100 equilibrium separation confidence
  conflictType: RoleConflictType;
  slotHypotheses: Record<string, Role[]>;
  alternatives: RoleAssignmentCandidate[];
  unresolvedNote?: string;
}

const norm = (id: string | null | undefined): string => normalizeChampionKey(id || '');

/**
 * Garantiza que los 5 slots de un lado mantengan una biyección estricta sobre ALL_ROLES.
 */
export function ensureUniqueSlotRoles(slots: DraftSlot[]): DraftSlot[] {
  const next = slots.map((s) => ({ ...s }));
  const seen = new Set<Role>();
  const missingRoles = () => ALL_ROLES.filter((r) => !seen.has(r));

  for (let i = 0; i < next.length; i++) {
    const r = next[i].role;
    if (r && ALL_ROLES.includes(r) && !seen.has(r)) {
      seen.add(r);
    } else {
      next[i].role = null;
    }
  }

  const remaining = missingRoles();
  let cursor = 0;
  for (let i = 0; i < next.length; i++) {
    if (!next[i].role && cursor < remaining.length) {
      next[i].role = remaining[cursor++];
    }
  }
  return next;
}

/**
 * Mueve de forma segura el rol del slot `slotIndex` a `desiredRole` sin crear duplicados:
 * si otro slot vacío (o si `allowSwapFilled`, incluso otro slot ocupado) tiene `desiredRole`,
 * intercambia ambos roles. Nunca deja dos slots con el mismo `.role`.
 */
function moveSlotToRoleSafely(
  picks: DraftSlot[],
  slotIndex: number,
  desiredRole: Role,
  allowSwapFilled = false
): void {
  if (picks[slotIndex].role === desiredRole) return;
  const holderIdx = picks.findIndex((p, idx) => idx !== slotIndex && p.role === desiredRole);
  if (holderIdx === -1) {
    // Asegurar biyección si faltaba el rol
    picks[slotIndex].role = desiredRole;
    return;
  }
  // El poseedor puede ser un pick flex SIN confirmar: su rol es solo provisional y puede cederse (conserva su ambigüedad).
  // Antes un jungla puro quedaba confirmado en TOP porque un Diana ambiguo ocupaba provisoriamente la casilla JUNGLA.
  if (!picks[holderIdx].championId || picks[holderIdx].isAssigned === false || allowSwapFilled) {
    const prevRole = picks[slotIndex].role;
    picks[slotIndex].role = desiredRole;
    picks[holderIdx].role = prevRole;
  }
}

/**
 * Devuelve los roles estratégicamente viables de un campeón (primario + flex viables/situacionales).
 */
export function getViableRolesForChampion(champId: string, tags?: string[]): Role[] {
  const prof = getChampionRoleProfile(champId, tags);
  const viable = new Set<Role>(prof.plausibleRoles);
  for (const r of ALL_ROLES) {
    if (viable.has(r)) continue;
    const assess = getRoleViabilityAssessment(champId, r, tags);
    if (assess.tier === 'PRIMARY_STANDARD' || assess.tier === 'VIABLE_FLEX' || assess.tier === 'SITUATIONAL_FLEX') {
      viable.add(r);
    }
  }
  return ALL_ROLES.filter((r) => viable.has(r));
}

/**
 * Asigna metadatos de rol y mantiene `isAssigned: false` cuando `allowAmbiguous` está activo
 * y el campeón conserva >= 2 posiciones viables aún abiertas en ese equipo.
 */
export function assignSlotRoleSafely(
  picks: DraftSlot[],
  slotIndex: number,
  champ: Champion | { id: string; name?: string; tags?: string[] },
  preferredRole?: Role,
  opts?: { allowAmbiguous?: boolean }
): void {
  const champId = champ.id || champ.name || '';
  const profile = getChampionRoleProfile(champId, champ.tags);
  const viableRoles = getViableRolesForChampion(champId, champ.tags);
  picks[slotIndex].typicalRoles = [...profile.plausibleRoles];

  // Si se solicita un rol preferido, solo intercambiar si el poseedor está vacío (nunca duplicar roles).
  if (preferredRole) {
    moveSlotToRoleSafely(picks, slotIndex, preferredRole, false);
  }

  if (opts?.allowAmbiguous) {
    const confirmedTakenRoles = new Set<Role>(
      picks
        .filter((p, idx) => idx !== slotIndex && Boolean(p.championId) && p.isAssigned !== false && Boolean(p.role))
        .map((p) => p.role as Role)
    );
    const viableOpenRoles = viableRoles.filter((r) => !confirmedTakenRoles.has(r));
    if (viableOpenRoles.length >= 2) {
      picks[slotIndex].isAssigned = false;
      // Si el rol provisional actual ya fue confirmado por otro pick o no es viable, ajustarlo a uno libre viable sin duplicar
      if (
        !picks[slotIndex].role ||
        confirmedTakenRoles.has(picks[slotIndex].role as Role) ||
        !viableOpenRoles.includes(picks[slotIndex].role as Role)
      ) {
        for (const candidateRole of viableOpenRoles) {
          const holder = picks.findIndex((p, idx) => idx !== slotIndex && p.role === candidateRole);
          if (holder !== -1 && !picks[holder].championId) {
            moveSlotToRoleSafely(picks, slotIndex, candidateRole, false);
            break;
          }
        }
      }
      return;
    }
    if (viableOpenRoles.length === 1) {
      moveSlotToRoleSafely(picks, slotIndex, viableOpenRoles[0], false);
      picks[slotIndex].isAssigned = true;
      return;
    }
  }

  // Para picks con rol confirmado (usuario / builder) asegurar biyección
  if (!picks[slotIndex].role) {
    const used = new Set(picks.map((p, idx) => (idx === slotIndex ? null : p.role)).filter(Boolean));
    picks[slotIndex].role = ALL_ROLES.find((r) => !used.has(r)) || 'MID';
  }
}

function permutations<T>(items: T[]): T[][] {
  if (items.length <= 1) return [items];
  const result: T[][] = [];
  for (let i = 0; i < items.length; i++) {
    const head = items[i];
    const rest = [...items.slice(0, i), ...items.slice(i + 1)];
    for (const tail of permutations(rest)) {
      result.push([head, ...tail]);
    }
  }
  return result;
}

/**
 * Evalúa todas las permutaciones válidas de los campeones ya elegidos de un equipo
 * entre los roles disponibles (hasta 5! = 120) y devuelve la asignación óptima junto
 * con las alternativas plausibles cercanas.
 */
export function resolveOptimalTeamRoles(
  teamSlots: DraftSlot[],
  enemySlots: DraftSlot[],
  opts?: {
    includeConfirmed?: boolean;
    teamPrep?: SandboxDecisionContext;
    teamSide?: Side;
  }
): OptimalTeamRolesResult {
  const filled = teamSlots.filter((s) => Boolean(s.championId));
  if (filled.length === 0) {
    return {
      assignmentByChamp: {},
      bestScore: 0,
      confidence: 100,
      conflictType: 'NONE',
      slotHypotheses: {},
      alternatives: [],
    };
  }

  const fixedSlots = opts?.includeConfirmed
    ? []
    : filled.filter((s) => s.isAssigned !== false && Boolean(s.role));
  const flexibleSlots = opts?.includeConfirmed
    ? filled
    : filled.filter((s) => s.isAssigned === false || !s.role);

  const fixedRoles = new Set<Role>(fixedSlots.map((s) => s.role as Role));
  const availableRoles = ALL_ROLES.filter((r) => !fixedRoles.has(r));

  const fixedAssignment: Record<string, Role> = {};
  for (const s of fixedSlots) {
    fixedAssignment[norm(s.championId)] = s.role as Role;
  }

  const sideConstraints = resolveSideRoleConstraints(teamSlots);
  const slotHypotheses: Record<string, Role[]> = {};
  for (const s of filled) {
    const c = sideConstraints.find((x) => norm(x.championId) === norm(s.championId));
    slotHypotheses[norm(s.championId)] =
      c?.possibleRoles?.length ? c.possibleRoles : getViableRolesForChampion(s.championId!);
  }

  if (flexibleSlots.length === 0) {
    return {
      assignmentByChamp: fixedAssignment,
      bestScore: 0,
      confidence: 100,
      conflictType: 'NONE',
      slotHypotheses,
      alternatives: [],
    };
  }

  // Resolver roles enemigos mediante propagación de restricciones (evita asignaciones prematuras)
  const enemyConstraints = resolveSideRoleConstraints(enemySlots);
  const enemyConfirmed = new Map<Role, string>();
  const enemyUncertainAtRole = new Map<Role, { championId: string; weight: number }[]>();
  const enemyExpectedList: { championId: string; role: Role }[] = [];

  for (const ec of enemyConstraints) {
    if (ec.roleConfirmed && ec.slotRole) {
      enemyConfirmed.set(ec.slotRole, ec.championId);
      enemyExpectedList.push({ championId: ec.championId, role: ec.slotRole });
    } else if (ec.determinedRole) {
      enemyConfirmed.set(ec.determinedRole, ec.championId);
      enemyExpectedList.push({ championId: ec.championId, role: ec.determinedRole });
    } else {
      const possible = ec.possibleRoles.length ? ec.possibleRoles : getViableRolesForChampion(ec.championId);
      const w = 1 / Math.max(1, possible.length);
      for (const r of possible) {
        const list = enemyUncertainAtRole.get(r) || [];
        list.push({ championId: ec.championId, weight: w });
        enemyUncertainAtRole.set(r, list);
      }
      // Para compValue agregamos la hipótesis más probable que no choque con roles ya ocupados
      const fallbackRole =
        possible.find((r) => !enemyExpectedList.some((x) => x.role === r)) ||
        possible[0] ||
        getChampionRoleProfile(ec.championId).primaryRole;
      enemyExpectedList.push({ championId: ec.championId, role: fallbackRole });
    }
  }

  const roleCombos = permutations(availableRoles);
  const scored: { assignment: Record<string, Role>; score: number; hadNonViable: boolean }[] = [];

  for (const perm of roleCombos) {
    const candidateRoles = perm.slice(0, flexibleSlots.length);
    let score = 0;
    let hadNonViable = false;
    const assignment: Record<string, Role> = { ...fixedAssignment };
    const fullTeam: { championId: string; role: Role }[] = fixedSlots.map((s) => ({
      championId: s.championId!,
      role: s.role as Role,
    }));

    for (let i = 0; i < flexibleSlots.length; i++) {
      const champId = flexibleSlots[i].championId!;
      const role = candidateRoles[i];
      assignment[norm(champId)] = role;
      fullTeam.push({ championId: champId, role });

      const prof = getChampionRoleProfile(champId);
      const assess = getRoleViabilityAssessment(champId, role);
      const plausibleIdx = prof.plausibleRoles.indexOf(role);

      if (assess.tier === 'NON_VIABLE') {
        score -= 220;
        hadNonViable = true;
      } else if (assess.tier === 'STRUCTURALLY_COSTLY') {
        score -= 65;
      } else if (prof.primaryRole === role) {
        score += 6.5;
      } else if (plausibleIdx >= 1) {
        if (prof.isFlex) {
          score += plausibleIdx === 1 ? 2.5 : 1.2;
        } else {
          score -= 3.5;
        }
      } else if (assess.tier === 'OFF_META_PLAYABLE') {
        score -= 24;
      } else if (assess.tier === 'PRIMARY_STANDARD') {
        score += 6.5;
      } else if (assess.tier === 'SITUATIONAL_FLEX') {
        score -= 5.0;
      } else if (assess.tier === 'VIABLE_FLEX') {
        score += 1.5;
      }

      // Evidencia empírica de popularidad por rol en Diamante 4+ (con atenuación suave por tamaño de muestra)
      const ladW = ladderRoleWeight(champId, role);
      const ladPop = ladderRolePopularity(champId, role);
      if (ladPop && ladPop.total >= 25) {
        const sampleFactor = Math.min(1, ladPop.total / 60);
        if (ladW > 0) {
          score += ladW * 4.5 * sampleFactor;
        } else if (ladPop.share < 0.01 && ladPop.total >= 120) {
          score -= 9.5 * sampleFactor;
        }
      }

      const pro = proRoles(champId, 0.03);
      if (pro && pro.length > 0) {
        const shareEntry = pro.find((p) => p.role === role);
        const topShare = pro[0]?.share ?? 0;
        if (shareEntry) {
          if (shareEntry.share >= 0.7) score += 1.8;
          else if (shareEntry.share >= 0.5) score += 1.2;
          else if (shareEntry.share >= 0.15) score += 0.6;
          else if (shareEntry.share >= 0.05) score += 0.25;
        } else if (topShare >= 0.7) {
          score -= 2.2;
        }
      }

      // Matchup de carril directo (confirmado o esperado sobre hipótesis flex rivales)
      const oppId = enemyConfirmed.get(role);
      if (oppId) {
        const lane = calculateLaneValue({
          ally: { championId: champId, role },
          opponent: { championId: oppId, role },
        }).laneValue;
        score += (lane - 50) * 0.24;
      } else {
        const uncertainOpps = enemyUncertainAtRole.get(role);
        if (uncertainOpps && uncertainOpps.length > 0) {
          const totalW = uncertainOpps.reduce((s, u) => s + u.weight, 0);
          let expectedLane = 0;
          for (const u of uncertainOpps) {
            expectedLane +=
              calculateLaneValue({
                ally: { championId: champId, role },
                opponent: { championId: u.championId, role },
              }).laneValue * (u.weight / totalW);
          }
          score += (expectedLane - 50) * 0.18;
        } else {
          const cap = getChampionCapabilities(champId);
          const blind = calculateDeterministicBlindPickLaneValue(champId, role, cap).score;
          score += (blind - 50) * 0.18;
        }
      }

      // Experiencia / Scouting si Team Prep aporta señales para ese lado y rol
      if (opts?.teamPrep && opts.teamSide) {
        if (opts.teamSide === opts.teamPrep.ownSide) {
          const pp = opts.teamPrep.ownRoleProfiles[role]?.[norm(champId)];
          if (pp) {
            score += pp.prepDelta * 1.4 + (opts.teamPrep.masteryAware ? (pp.masteryDelta ?? 0) * 1.2 : 0);
          }
        } else {
          const rs = opts.teamPrep.rivalScoutingByRole[role]?.[norm(champId)];
          if (rs) {
            score += rs.banThreatDelta * 1.1;
          }
        }
      }
    }

    const compScore = evaluateCompositionValue({
      allyTeam: fullTeam,
      enemyTeam: enemyExpectedList,
    }).compositionValue;
    score += (compScore - 50) * 0.45;

    scored.push({ assignment, score: Math.round(score * 100) / 100, hadNonViable });
  }

  scored.sort((a, b) => b.score - a.score);
  const best = scored[0] || { assignment: fixedAssignment, score: 0, hadNonViable: false };
  const second = scored[1];
  const margin = second ? Math.max(0, best.score - second.score) : 25;

  // Confianza de la asignación óptima (0-100): combina margen de equilibrio y completitud del tablero
  const completionBase = filled.length >= 5 ? 65 : 40 + filled.length * 4;
  const marginBoost = Math.min(35, Math.round(margin * 3.5));
  const confidence = best.hadNonViable
    ? Math.max(15, Math.min(45, Math.round(marginBoost)))
    : Math.max(25, Math.min(100, completionBase + marginBoost));

  // Clasificación explícita de conflictos cuando existan
  let conflictType: RoleConflictType = 'NONE';
  if (best.hadNonViable) {
    conflictType = 'NO_VIABLE_ROLE';
  } else {
    const roleCounts = new Map<Role, number>();
    for (const s of filled) {
      const prim = getChampionRoleProfile(s.championId!).primaryRole;
      roleCounts.set(prim, (roleCounts.get(prim) || 0) + 1);
    }
    if ([...roleCounts.values()].some((cnt) => cnt >= 2)) {
      conflictType = 'CONTESTED_ROLE';
    } else if (filled.some((s) => s.isAssigned === false)) {
      conflictType = 'UNCONFIRMED_FLEX';
    }
  }

  const formatSummary = (asg: Record<string, Role>) =>
    filled
      .map((s) => `${s.championId} (${asg[norm(s.championId)] || s.role})`)
      .join(' · ');

  const alternatives: RoleAssignmentCandidate[] = scored
    .slice(1, 5)
    .filter((cand) => best.score - cand.score <= 4.5)
    .map((cand) => ({
      assignment: cand.assignment,
      score: cand.score,
      summary: formatSummary(cand.assignment),
    }));

  const unresolvedNote =
    alternatives.length > 0
      ? `Distribución principal: ${formatSummary(best.assignment)}. Alternativa plausible cercana: ${alternatives[0].summary}.`
      : undefined;

  return {
    assignmentByChamp: best.assignment,
    bestScore: best.score,
    confidence,
    conflictType,
    slotHypotheses,
    alternatives,
    unresolvedNote,
  };
}

/**
 * Reconcilia dinámicamente los roles del equipo de la IA en Modo Guiado / vs IA:
 * - Durante el draft: resuelve restricciones por eliminación (si un pick flex queda con
 *   un único rol abierto plausible, lo deduce y confirma) sin fijar prematuramente los que
 *   aún tienen >= 2 opciones viables.
 * - Al finalizar el draft: ejecuta `resolveOptimalTeamRoles` para optimizar los 5 campeones
 *   en los 5 roles únicos y marca `isAssigned: true`.
 */
export function reconcileGuidedAiRoles(
  aiSlots: DraftSlot[],
  enemySlots: DraftSlot[],
  isDraftComplete: boolean,
  opts?: { teamPrep?: SandboxDecisionContext; teamSide?: Side }
): { slots: DraftSlot[]; optimal?: OptimalTeamRolesResult } {
  const next = ensureUniqueSlotRoles(aiSlots);
  const filledCount = next.filter((s) => Boolean(s.championId)).length;
  if (filledCount === 0) return { slots: next };

  if (isDraftComplete) {
    const optimal = resolveOptimalTeamRoles(next, enemySlots, {
      includeConfirmed: true,
      teamPrep: opts?.teamPrep,
      teamSide: opts?.teamSide,
    });
    // Aplicar la biyección óptima conservando pickNumber, actor y typicalRoles
    const roleToSlotData = new Map<Role, DraftSlot>();
    for (const s of next) {
      if (!s.championId) continue;
      const targetRole = optimal.assignmentByChamp[norm(s.championId)] || (s.role as Role);
      roleToSlotData.set(targetRole, {
        ...s,
        role: targetRole,
        isAssigned: true,
      });
    }
    const finalized: DraftSlot[] = ALL_ROLES.map((role) => {
      const assigned = roleToSlotData.get(role);
      if (assigned) return assigned;
      return {
        championId: null,
        role,
        isAssigned: false,
      };
    });
    return { slots: finalized, optimal };
  }

  // Durante el draft: deducir automáticamente picks cuya ambigüedad ya colapsó a 1 rol único
  const constraints = resolveSideRoleConstraints(next);
  for (const c of constraints) {
    if (!c.determinedRole) continue;
    const idx = next.findIndex((s) => s.championId && norm(s.championId) === norm(c.championId));
    if (idx === -1) continue;
    if (next[idx].role !== c.determinedRole) {
      // Intentar mover a `c.determinedRole` intercambiando con un slot vacío o no confirmado
      const targetIdx = next.findIndex((s, j) => j !== idx && s.role === c.determinedRole);
      if (targetIdx !== -1 && (!next[targetIdx].championId || next[targetIdx].isAssigned === false)) {
        const oldRole = next[idx].role;
        next[idx].role = c.determinedRole;
        next[targetIdx].role = oldRole;
      }
    }
    if (next[idx].role === c.determinedRole) {
      next[idx].isAssigned = true;
    }
  }

  // Si un pick sigue con isAssigned === false pero su rol provisional actual ya lo tiene un pick confirmado,
  // reasignar su rol provisional a uno de sus posibles roles abiertos intercambiando con un slot vacío
  const confirmedRoles = new Set(
    next.filter((s) => s.championId && s.isAssigned !== false && s.role).map((s) => s.role as Role)
  );
  for (let i = 0; i < next.length; i++) {
    const s = next[i];
    if (!s.championId || s.isAssigned !== false) continue;
    const c = constraints.find((x) => norm(x.championId) === norm(s.championId));
    const possible = c?.possibleRoles?.length ? c.possibleRoles : getViableRolesForChampion(s.championId);
    const openPossible = possible.filter((r) => !confirmedRoles.has(r));
    if (openPossible.length >= 1 && (!s.role || !openPossible.includes(s.role))) {
      for (const cand of openPossible) {
        const targetIdx = next.findIndex((p, j) => j !== i && p.role === cand && !p.championId);
        if (targetIdx !== -1) {
          const oldRole = next[i].role;
          next[i].role = cand;
          next[targetIdx].role = oldRole;
          break;
        }
      }
    }
  }

  return { slots: ensureUniqueSlotRoles(next) };
}
