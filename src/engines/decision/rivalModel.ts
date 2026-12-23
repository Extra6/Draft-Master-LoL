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
import type { SandboxDecisionContext } from '../../teamPrep/types';
import { getChampionCapabilities } from '../../utils/championCapabilities';
import { getChampionLaneProfile } from '../../utils/championLaneProfiles';
import { getRoleViabilityAssessment } from '../../utils/championRoles';
import { ratingToLevel } from '../../utils/compositionValueEngine';
import { isPeelerChampion } from '../../utils/relationshipEngine';
import { extractSideParticipants } from '../strategicStateEngine';
import { proPriority } from '../../utils/proMeta';
import { championName, norm, openRolesOf, takenSet } from './draftModel';
import { Candidate, generateCandidates } from './candidates';
import {
  EvalContext,
  confirmedOpponentAt,
  contextualFlexValuation,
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
  kind: 'ESTRATEGICA_PROBABLE' | 'MEJOR_PARA_RIVAL' | 'DENEGACION' | 'ALTERNATIVA';
  score: number;
  /** Valor estratégico propio para el rival (encaje + castigo de vulnerabilidad), sin peso de robo. */
  rivalOwnScore: number;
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

function punishScoreOf(
  draft: DraftState,
  perspective: Side,
  champId: string
): { bonus: number; reason: string | null } {
  const persp = extractSideParticipants(draft, perspective);
  if (persp.length === 0) return { bonus: 0, reason: null };

  const cap = getChampionCapabilities(champId);
  const prof = getChampionLaneProfile(champId);
  const pCaps = persp.map(p => ({
    id: p.championId,
    cap: getChampionCapabilities(p.championId),
    prof: getChampionLaneProfile(p.championId),
  }));

  const pPhys = pCaps.filter(p => p.cap.damageProfile.primaryStyle === 'PHYSICAL').length;
  const pMagic = pCaps.filter(p => p.cap.damageProfile.primaryStyle === 'MAGIC').length;
  const pMixed = pCaps.some(p => p.cap.damageProfile.primaryStyle === 'MIXED' || p.cap.damageProfile.primaryStyle === 'TRUE');
  const pDashes = pCaps.filter(p => p.cap.mobility.hasDashes && (p.cap.mobility.dashIntensity === 'HIGH' || p.cap.mobility.hasLinearCharge)).length;
  const pSquishies = pCaps.filter(p => !p.cap.isMelee && !p.cap.utility.inflatedResistancesTank && !isPeelerChampion(p.id)).length;
  const pHasPeel = pCaps.some(p => isPeelerChampion(p.id) || p.cap.crowdControl.hasDisengagePeel || p.cap.defensive.hasAllyRescue);
  const pWombo = pCaps.filter(p => p.cap.offensive.hasAOEInitiation).length;
  const pLowWave = pCaps.filter(p => ratingToLevel(p.prof?.waveclear) >= 3).length === 0;
  const pEarlyWeak = pCaps.length >= 2 && (pCaps.reduce((s, p) => s + ratingToLevel(p.prof?.earlyPower), 0) / pCaps.length) <= 1.8;

  const pTanks = pCaps.filter(p => p.cap.utility.inflatedResistancesTank).length;

  let bonus = 0;
  const reasons: string[] = [];

  if (pPhys >= 2 && pMagic === 0 && !pMixed && (cap.utility.inflatedResistancesTank || cap.offensive.hasResistanceSteal)) {
    bonus += 2.2;
    reasons.push('castiga exceso de daño físico');
  } else if (pMagic >= 2 && pPhys === 0 && !pMixed && cap.utility.inflatedResistancesTank) {
    bonus += 2.0;
    reasons.push('absorbe exceso de daño mágico');
  }

  if (pDashes >= 2 && (cap.crowdControl.createsAntiDashZone || cap.crowdControl.hasGrounding || cap.crowdControl.hasPointAndClickCC)) {
    bonus += 2.4;
    reasons.push('frena entradas con movilidad');
  }

  if (pSquishies >= 1 && !pHasPeel && cap.isMelee && (cap.mobility.dashIntensity === 'HIGH' || cap.mobility.hasBlinks || cap.crowdControl.hasPointAndClickCC) && !cap.utility.inflatedResistancesTank) {
    bonus += 2.2;
    reasons.push('castiga retaguardia sin peel');
  }

  if (pTanks === 0 && pSquishies >= 3 && cap.offensive.hasAOEInitiation && (cap.mobility.hasDashes || cap.mobility.hasLinearCharge || cap.mobility.hasBlinks)) {
    bonus += 2.0;
    reasons.push('fuerza iniciación sobre composición sin frontline');
  }

  if (pTanks >= 2 && (cap.offensive.hasPercentMaxHp || cap.offensive.hasTrueDamage || cap.offensive.isOnHitHypercarry)) {
    bonus += 1.8;
    reasons.push('tritura doble frontline');
  }

  if (pWombo >= 2 && (cap.crowdControl.hasDisengagePeel || cap.crowdControl.createsAntiDashZone || cap.defensive.hasAllyRescue)) {
    bonus += 2.0;
    reasons.push('desactiva iniciación agrupada');
  }

  if (pEarlyWeak && pLowWave && ratingToLevel(prof?.earlyPower) >= 3 && ratingToLevel(prof?.roamPressure) >= 3) {
    bonus += 1.6;
    reasons.push('acelera el ritmo antes de tu escalado');
  }

  return {
    bonus: Math.min(4.8, bonus),
    reason: reasons[0] || null,
  };
}

export function modelRivalReplies(
  ctx: EvalContext,
  draft: DraftState,
  rival: Side,
  perspective: Side,
  type: TurnType,
  breadth: number,
  teamPrep?: SandboxDecisionContext
): RivalModelReply[] {
  const roster = ctx.roster;
  const name = (id: string) => championName(id, roster);
  const useRivalScouting = Boolean(teamPrep && rival !== teamPrep.ownSide && teamPrep.hasRivalData);
  const useOwnComfortBanAwareness = Boolean(teamPrep && rival !== teamPrep.ownSide && teamPrep.hasOwnData);

  const tableP = optionTable(ctx, draft, perspective);
  const baseP = simulatePotentials(ctx, draft);
  /** Cuánto pierde `perspective` (en potencial medio) si el rival se lleva este campeón. */
  const stealOf = (id: string) => {
    const a = simulatePotentials(ctx, draft, new Set([id]));
    return baseP[perspective] !== null && a[perspective] !== null ? (baseP[perspective] as number) - (a[perspective] as number) : 0;
  };
  const tablePByRole = new Map<Role, typeof tableP>();
  for (const e of tableP) {
    const list = tablePByRole.get(e.role);
    if (list) list.push(e);
    else tablePByRole.set(e.role, [e]);
  }
  const topRoleOptionFor = (id: string): { role: Role; drop: number } | undefined => {
    const nid = norm(id);
    let bestMatch: { role: Role; drop: number } | undefined;
    for (const [r, entries] of tablePByRole.entries()) {
      if (!entries.length) continue;
      const topQ = entries[0].q;
      const idx = entries.findIndex(e => norm(e.id) === nid);
      if (idx === -1) continue;
      if (topQ - entries[idx].q > 0.25) continue;
      const nextDiff = entries.find(e => norm(e.id) !== nid);
      const drop = nextDiff ? entries[idx].q - nextDiff.q : 0;
      if (drop < 0.5) continue;
      if (!bestMatch || drop > bestMatch.drop) bestMatch = { role: r, drop };
    }
    return bestMatch;
  };
  const primaryTableRoleOf = (id: string): Role | undefined => tableP.find(e => norm(e.id) === norm(id))?.role;

  if (type === 'BAN') {
    const cands = generateCandidates(ctx, draft, rival, 'BAN', breadth + 4, { teamPrep });
    const adjusted = cands.map(c => {
      let comfortDelta = 0;
      if (useOwnComfortBanAwareness && teamPrep) {
        const openPersp = openRolesOf(draft, perspective);
        for (const r of openPersp) {
          const ownProf = teamPrep.ownRoleProfiles[r]?.[norm(c.action.championId)];
          if (ownProf && ownProf.prepDelta > 0) {
            comfortDelta = Math.max(comfortDelta, Math.min(0.65, ownProf.prepDelta * 0.28));
          }
        }
      }
      return { action: c.action, score: c.pre + comfortDelta, comfortDelta };
    });
    adjusted.sort((a, b) => b.score - a.score);
    const top = adjusted.slice(0, breadth);
    if (!top.length) return [];
    const probs = softmax(top.map(c => c.score), BAN_TEMPERATURE);
    return top.map((c, i) => {
      const topRole = topRoleOptionFor(c.action.championId);
      const fallbackRole = primaryTableRoleOf(c.action.championId);
      return {
        action: c.action,
        probability: probs[i],
        kind: i === 0 ? 'ESTRATEGICA_PROBABLE' : c.score > 0 ? 'DENEGACION' : 'ALTERNATIVA',
        score: c.score,
        rivalOwnScore: c.score,
        rationale: topRole
          ? `Banea ${name(c.action.championId)}, tu mejor opción para ${topRole.role}: el reemplazo disponible rinde ${topRole.drop.toFixed(1)} pts menos${c.comfortDelta > 0.25 ? ' (además figura en tu pool preparado)' : ''}.`
          : fallbackRole
            ? `Banea ${name(c.action.championId)} para recortar opciones viables en ${fallbackRole}${c.comfortDelta > 0.25 ? ' (en tu pool preparado)' : ''}.`
            : `Banea ${name(c.action.championId)} para reducir tus opciones en el orden de picks restante.`,
      };
    });
  }

  // PICK rival
  const needsR = urgentNeedsOf(draft, rival, roster);
  const rolesR = openRolesOf(draft, rival);
  if (!rolesR.length) return [];
  const taken = takenSet(draft);
  const rosterSet = new Set(roster.map(c => norm(c.id)));
  const pool = new Map<string, Candidate>();
  const keyOf = (a: DecisionAction) => `${norm(a.championId)}@${a.role}`;
  const useUniversal = Boolean(ctx.universalRoles);
  generateCandidates(ctx, draft, rival, 'PICK', breadth + 8, { teamPrep, universalRoles: useUniversal }).forEach(c => pool.set(keyOf(c.action), c));
  // robos: nuestras mejores opciones que el rival también puede jugar en un rol abierto
  for (const e of tableP.slice(0, 6)) {
    if (taken.has(norm(e.id))) continue;
    for (const r of rolesR) {
      if (!useUniversal && getRoleViabilityAssessment(e.id, r, []).tier === 'NON_VIABLE') continue;
      const action: DecisionAction = { kind: 'PICK', side: rival, championId: e.id, role: r };
      if (!pool.has(keyOf(action))) pool.set(keyOf(action), { action, pre: quickGain(draft, rival, e.id, r, needsR) });
    }
  }
  // scouting rival: añadir candidatos probables de su pool / flex por rol abierto
  if (useRivalScouting && teamPrep) {
    for (const r of rolesR) {
      for (const sig of teamPrep.rivalTopCandidatesByRole[r].slice(0, 4)) {
        if (!rosterSet.has(norm(sig.championId)) || taken.has(norm(sig.championId))) continue;
        if (!useUniversal && getRoleViabilityAssessment(sig.championId, r, []).tier === 'NON_VIABLE') continue;
        const action: DecisionAction = { kind: 'PICK', side: rival, championId: sig.championId, role: r };
        if (!pool.has(keyOf(action))) {
          pool.set(keyOf(action), { action, pre: quickGain(draft, rival, sig.championId, r, needsR) });
        }
      }
    }
  }
  const alternativesCount = useUniversal
    ? tableP.length
    : tableP.filter(
        e => getRoleViabilityAssessment(e.id, primaryTableRoleOf(e.id) || 'TOP', []).tier !== 'NON_VIABLE'
      ).length;
  const dynamicStealWeight = Math.max(4, Math.min(9, STEAL_WEIGHT + (10 - Math.min(10, alternativesCount)) * 0.3));

  const proScale = useRivalScouting && teamPrep ? Math.max(0.2, teamPrep.rivalLineupUncertainty) : 1.0;
  const scored = [...pool.values()]
    .map(c => {
      const steal = stealOf(c.action.championId);
      const punish = punishScoreOf(draft, perspective, c.action.championId);
      const scoutingSig =
        useRivalScouting && teamPrep && c.action.role
          ? teamPrep.rivalScoutingByRole[c.action.role]?.[norm(c.action.championId)] || null
          : null;
      const scoutingWeight = scoutingSig ? scoutingSig.weightDelta : 0;
      const proPr = proPriority(c.action.championId);
      const proPriorBonus = proPr !== null ? Math.round(((proPr / 100) * 0.45 * proScale) * 100) / 100 : 0;
      const rivalOwnScore = c.pre + punish.bonus + scoutingWeight;
      return {
        c,
        steal,
        punish,
        scoutingSig,
        scoutingWeight,
        proPriorBonus,
        rivalOwnScore,
        score: rivalOwnScore + dynamicStealWeight * steal,
      };
    })
    .sort((a, b) => b.score - a.score || a.c.action.championId.localeCompare(b.c.action.championId))
    .slice(0, breadth);
  if (!scored.length) return [];
  const probs = softmax(scored.map(s => s.score + s.proPriorBonus), PICK_TEMPERATURE);
  const bestOwnIdx = scored.reduce((bi, s, i) => (s.rivalOwnScore > scored[bi].rivalOwnScore ? i : bi), 0);

  const perspUnconf = extractSideParticipants(draft, perspective).filter(p => !p.roleConfirmed);
  const perspHasActiveFlex = perspUnconf.some(p => contextualFlexValuation(draft, perspective, p.championId, p.role).viableOpenRoles.length > 0);

  return scored.map((s, i) => {
    const { action } = s.c;
    const role = action.role!;
    const opp = confirmedOpponentAt(draft, rival, role);
    const covers = needsR.filter(n => needFit(action.championId, [n]) === 100).map(needLabel);
    const bits: string[] = [];
    if (covers.length) bits.push(`cubre ${covers.slice(0, 2).join(' y ')}`);
    if (s.punish.reason) bits.push(s.punish.reason);
    if (s.scoutingSig && s.scoutingWeight > 0.15) {
      bits.push(`scouting rival (${s.scoutingSig.experienceBand === 'FREQUENT' ? 'frecuente' : 'ocasional'}${s.scoutingSig.isFlexCandidate ? ', flex plausible' : ''})`);
    } else if (s.proPriorBonus >= 0.28) {
      bits.push('alta presencia pro en el meta');
    }
    if (opp) bits.push(`matchup directo contra ${name(opp)} en ${role}`);
    else if (perspHasActiveFlex) bits.push(`sujeto a incertidumbre flex en tu lado`);
    if (s.steal > 0.4) {
      const topRole = topRoleOptionFor(action.championId);
      bits.push(
        topRole
          ? `te quita ${name(action.championId)}, tu mejor opción para ${topRole.role}`
          : `te quita una opción viable (${name(action.championId)})`
      );
    }
    const kind: RivalModelReply['kind'] =
      i === 0 ? 'ESTRATEGICA_PROBABLE'
        : i === bestOwnIdx ? 'MEJOR_PARA_RIVAL'
        : s.steal > 0.4 ? 'DENEGACION'
        : 'ALTERNATIVA';
    return {
      action,
      probability: probs[i],
      kind,
      score: s.score,
      rivalOwnScore: Math.round(s.rivalOwnScore * 100) / 100,
      rationale: `${name(action.championId)} (${role}): ${bits.length ? bits.join('; ') : 'encaje estructural en un rol abierto'}.`,
    } as RivalModelReply;
  });
}

export type { Champion };
