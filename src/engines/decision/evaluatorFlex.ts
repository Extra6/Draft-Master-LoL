/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * Evaluación heurística determinista de estados de draft.
 *
 *   V(estado, P) = Realizado(P) + Potencial(P, rival)
 *
 *  - Realizado: valor de composición + lanes ya confirmadas (motores existentes:
 *    evaluateCompositionValue / calculateLaneValue). Cada interacción se cuenta
 *    una sola vez: el motor de composición ya integra sinergias y amenazas, y las
 *    lanes se promedian sin volver a sumar sus factores.
 *  - Potencial: lo que cada lado todavía puede conseguir con los roles abiertos
 *    dado el pool disponible (ganancia rápida del mejor campeón disponible por rol).
 *    Es lo único que permite que un BAN tenga valor medible y dependiente del estado:
 *    banear al mejor campeón de un rol reduce el potencial solo en la brecha contra
 *    su reemplazo (valor de reemplazo ⇒ "existencia de alternativas similares").
 *
 * No hay estadísticas inventadas: solo se combinan perfiles ya presentes en el repo.
 */

import { ladderMatchupAdjustment, ladderPriority } from '../../utils/ladderMeta';
import { proChampion, proFirstRotationBaseline, proLaneMatchup, proPriority, proRoleShare, proSupportGivenAdc } from '../../utils/proMeta';
import { Champion, DraftState, DRAFT_ORDER, Role, Side } from '../../types';
import { computeOverallValue } from '../../types/draftEvidence';
import { OFFICIAL_173_CHAMPIONS } from '../../utils/officialChampionsData';
import { ALL_ROLES, getChampionRoleProfile, getRoleViabilityAssessment } from '../../utils/championRoles';
import { getChampionCapabilities } from '../../utils/championCapabilities';
import { getAbilityEffectProfile } from '../../utils/abilityEffectProfiles';
import { getChampionLaneProfile } from '../../utils/championLaneProfiles';
import { calculateLaneValue } from '../../utils/laneValueEngine';
import { assessCarryProtection, evaluateCompositionValue, evaluateParticipants, hasHardCcUlt, isMeleeTfOf, ratingToLevel, TeamCompositionParticipant, type EvaluatedParticipant } from '../../utils/compositionValueEngine';
import { isGeneralizedSplitPusher, isPeelerChampion } from '../../utils/relationshipEngine';
import { calculateDeterministicBlindPickLaneValue } from '../../utils/draftEvidenceBuilder';
import { computeTeamStrategicState, extractSideParticipants } from '../strategicStateEngine';
import { getAbilityModels, scanBoardInteractions, type CausalInteraction } from '../interactions';
import {
  evaluateChampionDraftPriority,
  evaluateEmpiricalMatchup,
  evaluateTeamEmpiricalSynergies,
  getActiveEvidenceContextInfo,
  registerEvidenceCacheReset,
} from '../evidence/statisticalEvidenceEngine';
import {
  buildHolisticProfile,
  computePickNeedFulfillmentScore,
  type HolisticCompositionProfile,
} from '../composition/compInteractionEngine';
import { applyAction, championName, draftKey, filledPicks, getSideRoleConstraintMap, nextTurn, norm, openRolesOf, picksOf, takenSet } from './draftModel';
import type { SandboxDecisionContext } from '../../teamPrep/types';
import type { CandidateOutcome } from './types';

/** Oponente confirmado en el mismo rol (si existe). */
export type RoleStanding = 'ESTABLECIDO' | 'FLEX_VIABLE' | 'SITUACIONAL' | 'EXPERIMENTAL' | 'INCOMPATIBLE';

/**
 * Estatus del rol de un pick según los perfiles existentes (sin datos nuevos):
 *  ESTABLECIDO  = rol primario del campeón; FLEX_VIABLE = otro rol plausible del perfil flex;
 *  SITUACIONAL  = rol fuera de sus roles plausibles pero con herramientas (tier situacional);
 *  EXPERIMENTAL = fuera de meta jugable; INCOMPATIBLE = estructuralmente costoso o no viable.
 */
export function roleStanding(champId: string, role: Role, opts?: { universalRoles?: boolean }): RoleStanding {
  const prof = getChampionRoleProfile(champId);
  if (opts?.universalRoles) {
    const ev = classifyUniversalRoleEvidence(champId, role);
    if (ev.category === 'HABITUAL') return prof.primaryRole === role ? 'ESTABLECIDO' : 'FLEX_VIABLE';
    if (ev.category === 'EMPIRICALLY_VIABLE') return 'FLEX_VIABLE';
    if (ev.category === 'SITUATIONAL') return 'SITUATIONAL';
    return 'EXPERIMENTAL';
  }
  const tier = getRoleViabilityAssessment(champId, role, []).tier;
  if (tier === 'NON_VIABLE' || tier === 'STRUCTURALLY_COSTLY') return 'INCOMPATIBLE';
  if (tier === 'OFF_META_PLAYABLE') return 'EXPERIMENTAL';
  if (tier === 'PRIMARY_STANDARD' || prof.primaryRole === role) return 'ESTABLECIDO';
  if (prof.plausibleRoles.includes(role)) return 'FLEX_VIABLE';
  return 'SITUACIONAL';
}

export function confirmedOpponentAt(draft: DraftState, side: Side, role: Role): string | null {
  const enemy: Side = side === 'BLUE' ? 'RED' : 'BLUE';
  const e = filledPicks(draft, enemy).find(p => p.role === role && p.isAssigned !== false);
  return e?.championId || null;
}

export interface ContextualFlexResult {
  bonus: number;
  viableOpenRoles: Role[];
  deducible: boolean;
  summary: string;
}

/**
 * Valora la flexibilidad estratégica real de elegir `champId` en `role` según:
 *  - roles genuinamente viables que siguen abiertos en nuestro lado;
 *  - si el rival todavía tiene respuestas abiertas/sin confirmar para contrarrestar la línea;
 *  - si el rival ya puede deducir el rol al estar cerrados los demás carriles plausibles.
 */
export function contextualFlexValuation(
  draft: DraftState,
  side: Side,
  champId: string,
  role: Role,
  opts?: { universalRoles?: boolean }
): ContextualFlexResult {
  const prof = getChampionRoleProfile(champId);
  const viabilityHere = getRoleViabilityAssessment(champId, role, []);
  if (!opts?.universalRoles && (!prof.isFlex || viabilityHere.tier === 'NON_VIABLE' || viabilityHere.tier === 'STRUCTURALLY_COSTLY')) {
    return { bonus: 0, viableOpenRoles: [], deducible: false, summary: '' };
  }
  if (opts?.universalRoles && !prof.isFlex) {
    return { bonus: 0, viableOpenRoles: [], deducible: false, summary: '' };
  }

  const myOpen = openRolesOf(draft, side);
  const enemySide: Side = side === 'BLUE' ? 'RED' : 'BLUE';
  const enemyFilled = filledPicks(draft, enemySide);
  const enemyOpenCount = 5 - enemyFilled.length;
  const enemyUnconfirmedCount = enemyFilled.filter(p => p.isAssigned === false).length;
  const directOppConfirmed = Boolean(confirmedOpponentAt(draft, side, role));

  const otherViableOpen = prof.plausibleRoles.filter(r => {
    if (r === role || !myOpen.includes(r)) return false;
    if (opts?.universalRoles) return true;
    const t = getRoleViabilityAssessment(champId, r, []).tier;
    return t === 'PRIMARY_STANDARD' || t === 'VIABLE_FLEX' || t === 'SITUATIONAL_FLEX';
  });

  if (otherViableOpen.length === 0) {
    return {
      bonus: 0,
      viableOpenRoles: [],
      deducible: true,
      summary: `Flex deducible: los demás roles viables de ${champId} (${prof.plausibleRoles.filter(r => r !== role).join('/')}) ya están ocupados.`,
    };
  }

  // ¿El rival ya fijó ambos posibles oponentes directos de esos carriles flex?
  const enemyOpenOrUnconfInFlex = [role, ...otherViableOpen].filter(
    r => !enemyFilled.some(e => e.role === r && e.isAssigned !== false)
  ).length;

  let bonus = 0;
  if (!directOppConfirmed && enemyOpenOrUnconfInFlex >= 2) {
    bonus += otherViableOpen.length >= 2 ? 1.8 : 1.3;
  } else if (enemyOpenCount > 0 || enemyUnconfirmedCount > 0) {
    bonus += 0.65;
  }
  // Extra cuando el rival tiene ambigüedad activa y necesitamos respuesta adaptable entre líneas
  if (enemyUnconfirmedCount >= 1 && otherViableOpen.length >= 1) {
    bonus += 0.35;
  }
  bonus = Math.round(bonus * 100) / 100;

  const summary = bonus > 0
    ? `Mantiene ambigüedad flex real entre ${[role, ...otherViableOpen].join('/')} ante ${enemyOpenOrUnconfInFlex} carril(es) abierto(s)/sin confirmar del rival.`
    : `Sin valor adicional de ocultamiento (el rival ya fijó sus líneas en ${[role, ...otherViableOpen].join('/')}).`;

  return {
    bonus,
    viableOpenRoles: otherViableOpen,
    deducible: false,
    summary,
  };
}

/**
 * Evalúa la flexibilidad real de `champId` PARA NUESTRO EQUIPO:
 * mide qué roles abiertos viables del campeón están cubiertos con comodidad,
 * experiencia en partidas o maestría por los distintos jugadores titulares del roster.
 */
export function evaluateTeamFlexCoverage(
  draft: DraftState,
  side: Side,
  champId: string,
  primaryRole: Role,
  teamPrep?: SandboxDecisionContext,
  competitiveMode = false,
  universalRoles = false
): NonNullable<CandidateOutcome['teamFlex']> | null {
  const prof = getChampionRoleProfile(champId);
  const viabilityHere = getRoleViabilityAssessment(champId, primaryRole, []);
  if (!universalRoles && (viabilityHere.tier === 'NON_VIABLE' || viabilityHere.tier === 'STRUCTURALLY_COSTLY')) {
    return null;
  }

  const myOpen = openRolesOf(draft, side);
  const otherViableOpen = prof.plausibleRoles.filter(r => {
    if (r === primaryRole || !myOpen.includes(r)) return false;
    if (universalRoles) return true;
    const t = getRoleViabilityAssessment(champId, r, []).tier;
    return t === 'PRIMARY_STANDARD' || t === 'VIABLE_FLEX' || t === 'SITUATIONAL_FLEX';
  });
  if (otherViableOpen.length === 0) return null;

  const flex = contextualFlexValuation(draft, side, champId, primaryRole, universalRoles ? { universalRoles: true } : undefined);
  const allViableRoles: Role[] = [primaryRole, ...otherViableOpen];
  const useMastery = Boolean(teamPrep?.masteryAware || competitiveMode);

  const playersByRole = allViableRoles.map(role => {
    const rawProf = teamPrep?.ownRoleProfiles[role]?.[norm(champId)];
    const prof = rawProf && rawProf.isPrimaryRole ? rawProf : undefined;
    const band = prof?.experienceBand ?? 'NO_DATA';
    const masteryPoints = prof?.masteryPoints ?? null;
    const masteryDelta = useMastery ? (prof?.masteryDelta ?? 0) : 0;
    const manualTier = prof?.manualTier ?? null;
    const gamesCount = prof?.gamesCount ?? 0;
    const winRatePct = prof?.winRatePct ?? null;

    let comfortScore = 0;
    if (band === 'FREQUENT') comfortScore += 1.0;
    else if (band === 'OCCASIONAL') comfortScore += 0.65;
    else if (band === 'INSUFFICIENT' && gamesCount >= 1) comfortScore += 0.25;

    if (manualTier === 'SIGNATURE') comfortScore += 0.55;
    else if (manualTier === 'COMFORT') comfortScore += 0.4;
    else if (manualTier === 'FLEX') comfortScore += 0.3;

    if (useMastery && masteryPoints && masteryPoints >= 40_000) {
      comfortScore += Math.min(0.6, 0.25 + masteryDelta * 0.5);
    }
    if (prof && prof.prepDelta > 0) {
      comfortScore += Math.min(0.35, prof.prepDelta * 0.25);
    }

    const covered =
      band === 'FREQUENT' ||
      band === 'OCCASIONAL' ||
      manualTier === 'SIGNATURE' ||
      manualTier === 'COMFORT' ||
      manualTier === 'FLEX' ||
      (useMastery && (masteryPoints ?? 0) >= 40_000);

    return {
      role,
      playerName: prof?.playerName ?? null,
      covered,
      band,
      masteryPoints,
      manualTier,
      gamesCount,
      winRatePct,
      comfortScore: Math.round(comfortScore * 100) / 100,
    };
  });

  const coveredEntries = playersByRole.filter(p => p.covered);
  const rolesCovered = coveredEntries.map(p => p.role);
  const coveredCount = rolesCovered.length;

  let bonus = 0;
  if (coveredCount >= 2 && coveredEntries.some(p => p.role === primaryRole)) {
    const sorted = [...coveredEntries].sort((a, b) => b.comfortScore - a.comfortScore);
    const avgComfort = sorted.slice(0, 3).reduce((s, p) => s + p.comfortScore, 0) / Math.min(3, sorted.length);
    const extraRolesFactor = coveredCount >= 3 ? 1.25 : 1.0;
    const rivalAmbiguityScale = flex.bonus > 0 ? 1.0 : 0.65;
    const modeBoost = competitiveMode ? 1.15 : 1.0;
    bonus = Math.min(0.95, Math.round(avgComfort * 0.42 * extraRolesFactor * rivalAmbiguityScale * modeBoost * 100) / 100);
  }

  const fmtPlayer = (p: (typeof playersByRole)[number]) => {
    const who = p.playerName || p.role;
    const parts: string[] = [];
    if (p.gamesCount > 0) parts.push(`${p.gamesCount}J`);
    else if (p.manualTier) parts.push(p.manualTier);
    if (p.masteryPoints && p.masteryPoints >= 10_000) {
      parts.push(`${Math.round(p.masteryPoints / 1000)}k pts`);
    }
    return parts.length ? `${p.role}: ${who} (${parts.join(', ')})` : `${p.role}: ${who}`;
  };

  const summary = coveredCount >= 2
    ? `Flex cubierto en ${coveredCount} roles (${coveredEntries.map(fmtPlayer).join(' · ')})`
    : coveredCount === 1
      ? `Flex teórico (${allViableRoles.join('/')}): solo ${fmtPlayer(coveredEntries[0])} tiene respaldo real en el equipo`
      : `Flex teórico (${allViableRoles.join('/')}): sin historial ni maestría del equipo registrada en los roles abiertos`;

  return {
    allViableRoles,
    rolesCovered,
    coveredCount,
    playersByRole,
    bonus,
    appliedBonus: 0,
    summary,
  };
}
