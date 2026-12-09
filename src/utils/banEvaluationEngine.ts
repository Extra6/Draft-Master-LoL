/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import {
  Champion,
  DraftState,
  Role,
  Side,
  DRAFT_ORDER,
  UserBanFeedback,
  BanEfficiency,
  BanClassification
} from '../types';
import { getChampionCapabilities } from './championCapabilities';
import { getChampionLaneProfile } from './championLaneProfiles';
import { getChampionRoleProfile } from './championRoles';
import { getAbilityEffectProfile } from './abilityEffectProfiles';
import { evaluateAllMechanicalInteractions } from './mechanicalInteractions';
import { OFFICIAL_173_CHAMPIONS } from './officialChampionsData';
import { proPriority } from './proMeta';
import { ladderAvailable, ladderPriority, ladderRoleShare } from './ladderMeta';

/**
 * Deterministic Contextual Ban Evaluation Engine.
 *
 * Strict Grounding & No-Hindsight Rules:
 * 1. At turnIndex, ONLY information revealed at or prior to turnIndex is used for inferableAtBanTime.
 * 2. Distinguishes 5 canonical ban classifications:
 *    - DIRECT_THREAT: Removes direct mechanical counter/threat against locked allies or unfilled enemy lanes.
 *    - SYNERGY_DENIAL: Breaks a concrete mechanical synergy/combo with already revealed enemy champions.
 *    - PREVENTIVE: Opening/early flex-priority or high-presence anchor denial before enemy reveals picks.
 *    - COMFORT_EXCLUSION: Niche/personal-comfort matchup ban not backed by broad meta priority or mechanical counter.
 *    - LOW_EFFICIENCY: Targets roles already locked by enemy or lacks demonstrable tactical justification while high-priority threats remain open.
 * 3. Zero invented combos or threats on unrevealed enemy slots.
 * 4. Zero hardcoded champion whitelists or exceptions.
 */
/**
 * Reconstructs the exact board state visible prior to targetTurnIdx without hindsight leakage.
 * Preserves chronological pick order using slot.pickNumber when available.
 */
export function buildBoardStateAtTurn(state: DraftState, targetTurnIdx: number): DraftState {
  const prior = DRAFT_ORDER.slice(0, Math.max(0, targetTurnIdx));
  const blueBansCount = prior.filter(t => t.side === 'BLUE' && t.type === 'BAN').length;
  const redBansCount = prior.filter(t => t.side === 'RED' && t.type === 'BAN').length;
  const bluePicksCount = prior.filter(t => t.side === 'BLUE' && t.type === 'PICK').length;
  const redPicksCount = prior.filter(t => t.side === 'RED' && t.type === 'PICK').length;

  const timelinePickTurn = new Map<string, number>();
  if (state.timeline?.length) {
    for (const ev of state.timeline) {
      if (ev.actionType === 'PICK' && !timelinePickTurn.has(ev.championId.toLowerCase())) {
        timelinePickTurn.set(ev.championId.toLowerCase(), ev.turnNumber);
      }
    }
  }

  const sortChronological = (picks: DraftState['bluePicks']) =>
    (picks || [])
      .map((p, idx) => ({ p, idx }))
      .filter(({ p }) => Boolean(p?.championId))
      .sort((a, b) => {
        const ta = a.p.championId ? timelinePickTurn.get(a.p.championId.toLowerCase()) : undefined;
        const tb = b.p.championId ? timelinePickTurn.get(b.p.championId.toLowerCase()) : undefined;
        if (typeof ta === 'number' && typeof tb === 'number' && ta !== tb) return ta - tb;
        return (a.p.pickNumber ?? (100 + a.idx)) - (b.p.pickNumber ?? (100 + b.idx));
      })
      .map(({ p }) => p);

  const slicedTimeline = state.timeline?.filter(ev => ev.turnNumber <= targetTurnIdx);
  const fullTimeline = state.timeline || [];

  const restoreTemporalRole = (picks: DraftState['bluePicks'], side: Side): DraftState['bluePicks'] => {
    if (!slicedTimeline || fullTimeline.length === 0) return picks;
    return picks.map((slot) => {
      if (!slot.championId) return slot;
      const cid = slot.championId.toLowerCase();
      const pickEv = slicedTimeline.find(
        (ev) => ev.side === side && ev.actionType === 'PICK' && ev.championId.toLowerCase() === cid
      );
      if (!pickEv) return slot;
      const pastSwaps = slicedTimeline.filter(
        (ev) => ev.side === side && ev.actionType === 'ROLE_SWAP' && ev.championId.toLowerCase() === cid
      );
      if (pastSwaps.length > 0) {
        const lastSwap = pastSwaps[pastSwaps.length - 1];
        return {
          ...slot,
          role: lastSwap.finalRole ?? slot.role,
          isAssigned: true,
        };
      }
      const hadFutureSwap = fullTimeline.some(
        (ev) => ev.side === side && ev.actionType === 'ROLE_SWAP' && ev.turnNumber > targetTurnIdx && ev.championId.toLowerCase() === cid
      );
      if (hadFutureSwap || (typeof pickEv.confidence === 'number' && pickEv.confidence < 100)) {
        return {
          ...slot,
          role: pickEv.provisionalRole ?? slot.role,
          isAssigned: (pickEv.confidence ?? 100) >= 100,
        };
      }
      return slot;
    });
  };

  return {
    ...state,
    turnIndex: targetTurnIdx,
    blueBans: (state.blueBans || []).filter(Boolean).slice(0, blueBansCount),
    redBans: (state.redBans || []).filter(Boolean).slice(0, redBansCount),
    bluePicks: restoreTemporalRole(sortChronological(state.bluePicks).slice(0, bluePicksCount), 'BLUE'),
    redPicks: restoreTemporalRole(sortChronological(state.redPicks).slice(0, redPicksCount), 'RED'),
    ...(slicedTimeline ? { timeline: slicedTimeline } : {}),
  };
}

const ROLE_LABELS_ES: Record<Role, string> = {
  TOP: 'Top',
  JUNGLE: 'Jungla',
  MID: 'Mid',
  ADC: 'Tirador',
  SUPPORT: 'Soporte',
};

function formatRolesEs(roles: Role[]): string {
  return roles.map(r => ROLE_LABELS_ES[r] || r).join('/');
}

function cleanMechanicalDetail(raw: string): string {
  if (!raw) return '';
  const withoutTitle = raw.includes(': ') ? raw.split(': ').slice(1).join(': ') : raw;
  const firstClause = withoutTitle.split(/\.\s+No obstante/i)[0].trim().replace(/\.$/, '');
  if (/^(El|La|Los|Las|Un|Una|Su|Sus)\b/.test(firstClause)) {
    return firstClause.charAt(0).toLowerCase() + firstClause.slice(1);
  }
  return firstClause;
}

export interface ContextualBanRichDetails {
  enemyRolesExplicitlyConfirmed: boolean;
  hasUnconfirmedEnemyRoles: boolean;
  enemyRemainingSlots: number;
  sameRolePeer: string;
  contextualAlternatives: string[];
  distinctPros: string[];
  distinctCons: string[];
  distinctKeyReason: string;
  distinctWhatYouSawRight: string;
  distinctWhatYouMissed: string;
  actionableTips: string[];
  summaryExplanation: string;
  boardUncertainties: string[];
}

export function buildContextualBanAnalysis(params: {
  bannedChampId: string;
  turnIndex: number;
  banningSide: Side;
  playerSide: Side;
  stateAtBanTime: DraftState;
  allChampions: Champion[];
  finalDraftState?: DraftState;
  comfortTargets?: string[];
}): { feedback: UserBanFeedback; details: ContextualBanRichDetails } {
  const {
    bannedChampId,
    turnIndex,
    banningSide,
    stateAtBanTime,
    allChampions,
    finalDraftState,
    comfortTargets = []
  } = params;

  const effectiveChampions = (allChampions && allChampions.length > 0) ? allChampions : OFFICIAL_173_CHAMPIONS;
  const isPhase1 = turnIndex < 6;
  const enemySide: Side = banningSide === 'BLUE' ? 'RED' : 'BLUE';

  const bannedChamp = effectiveChampions.find(
    c => c.id.toLowerCase() === bannedChampId.toLowerCase() || c.name.toLowerCase() === bannedChampId.toLowerCase()
  );
  const champName = bannedChamp ? bannedChamp.name : bannedChampId;
  const canonicalId = bannedChamp ? bannedChamp.id : bannedChampId;
  const caps = getChampionCapabilities(canonicalId);
  const effectProf = getAbilityEffectProfile(canonicalId, champName);
  const laneProf = getChampionLaneProfile(canonicalId);
  const roleProf = getChampionRoleProfile(canonicalId);

  // 1. Identify which picks were already revealed at turnIndex
  const myPicksKey = banningSide === 'BLUE' ? 'bluePicks' : 'redPicks';
  const enemyPicksKey = enemySide === 'BLUE' ? 'bluePicks' : 'redPicks';

  const allyLockedAtTurn = (stateAtBanTime[myPicksKey] || []).filter(p => Boolean(p.championId));
  const enemyLockedAtTurn = (stateAtBanTime[enemyPicksKey] || []).filter(p => Boolean(p.championId));
  const allyUnfilledRoles = (['TOP', 'JUNGLE', 'MID', 'ADC', 'SUPPORT'] as Role[]).filter(
    r => !allyLockedAtTurn.some(p => p.isAssigned !== false && p.role === r)
  );

  // 2. Strictly distinguish confirmed enemy roles vs unconfirmed/blind enemy picks
  const enemyConfirmedPicks = enemyLockedAtTurn.filter(p => p.isAssigned !== false && Boolean(p.role));
  const hasUnconfirmedEnemyRoles = enemyLockedAtTurn.some(p => p.isAssigned === false || !p.role);
  const enemyRolesExplicitlyConfirmed = enemyLockedAtTurn.length === 0 || !hasUnconfirmedEnemyRoles;
  const enemyRemainingSlots = Math.max(0, 5 - enemyLockedAtTurn.length);

  const enemyLockedRoles = new Set<Role>(
    enemyConfirmedPicks
      .map(p => p.role)
      .filter((r): r is Role => Boolean(r))
  );
  const ALL_ROLES: Role[] = ['TOP', 'JUNGLE', 'MID', 'ADC', 'SUPPORT'];
  const enemyUnfilledRoles = enemyLockedAtTurn.length >= 5
    ? []
    : ALL_ROLES.filter(r => !enemyLockedRoles.has(r));

  // Publicly observable enemy pool traits (without leaking hidden assignments)
  const revealedEnemyChamps = enemyLockedAtTurn
    .map(p => effectiveChampions.find(
      c => c.id.toLowerCase() === p.championId!.toLowerCase() || c.name.toLowerCase() === p.championId!.toLowerCase()
    ))
    .filter((c): c is Champion => Boolean(c));

  const revealedAllyChamps = allyLockedAtTurn
    .map(p => effectiveChampions.find(
      c => c.id.toLowerCase() === p.championId!.toLowerCase() || c.name.toLowerCase() === p.championId!.toLowerCase()
    ))
    .filter((c): c is Champion => Boolean(c));

  const enemyPrimaryRoleCounts = new Map<Role, number>();
  const enemyPlausibleRoleCounts = new Map<Role, number>();
  for (const ec of revealedEnemyChamps) {
    const er = getChampionRoleProfile(ec.id);
    enemyPrimaryRoleCounts.set(er.primaryRole, (enemyPrimaryRoleCounts.get(er.primaryRole) || 0) + 1);
    for (const pr of er.plausibleRoles) {
      enemyPlausibleRoleCounts.set(pr, (enemyPlausibleRoleCounts.get(pr) || 0) + 1);
    }
  }

  // 3. Mechanical Justification: Extract concrete toolkit threats removed
  const mechanicalTraits: string[] = [];
  if (caps.crowdControl?.hasKnockup || caps.crowdControl?.hasSuppression) {
    mechanicalTraits.push('control de masas duro (derribo o supresión)');
  }
  if (caps.offensive?.hasTrueDamage) {
    mechanicalTraits.push('daño verdadero capaz de eludir resistencias acumuladas');
  } else if (caps.offensive?.hasPercentMaxHp) {
    mechanicalTraits.push('daño porcentual sobre vida máxima contra primera línea');
  }
  if (caps.offensive?.isOnHitHypercarry) {
    mechanicalTraits.push('escalado de daño sostenido continuo (hipercarry)');
  }
  if (caps.defensive?.hasProjectileWall) {
    mechanicalTraits.push('muro direccional capaz de interceptar proyectiles clave');
  }
  if (caps.crowdControl?.createsAntiDashZone || caps.crowdControl?.hasGrounding) {
    mechanicalTraits.push('bloqueo o anclaje activo contra desplazamientos');
  }
  if (caps.offensive?.hasAOEInitiation) {
    mechanicalTraits.push('iniciación masiva en área');
  }
  if (caps.mobility?.dashIntensity === 'HIGH') {
    mechanicalTraits.push('alta movilidad y capacidad de acceso hacia retaguardia');
  }
  if (caps.defensive?.hasUntargetability || caps.defensive?.hasInvulnerability) {
    mechanicalTraits.push('ventanas temporales de invulnerabilidad o intargetabilidad');
  }
  if (effectProf.appliesStates?.some(s => s.state === 'ANTI_HEAL')) {
    mechanicalTraits.push('reducción directa de curación');
  }
  if (
    effectProf.trueSight &&
    effectProf.trueSight.revealsStealth !== false &&
    effectProf.trueSight.triggerMode !== 'PASSIVE_TRAP' &&
    effectProf.trueSight.triggerMode !== 'PASSIVE_SENSE'
  ) {
    mechanicalTraits.push('revelación de sigilo mediante visión verdadera');
  }

  if (mechanicalTraits.length === 0) {
    if (laneProf?.earlyPressure === 'VERY_HIGH' || laneProf?.allIn === 'VERY_HIGH') {
      mechanicalTraits.push('presión temprana de línea y amenaza de intercambio agresivo');
    } else if (laneProf?.poke === 'VERY_HIGH') {
      mechanicalTraits.push('desgaste continuo a larga distancia');
    } else {
      mechanicalTraits.push('herramientas estándar de ejecución en carril');
    }
  }

  const mechanicalJustification = `Elimina del pool ${mechanicalTraits.slice(0, 2).join(' y ')}.`;

  // 4. Inspect concrete mechanical threats to locked allies & synergies with revealed enemies
  let directThreatReason: string | null = null;
  let directThreatAllyName: string | null = null;
  let directThreatDetail: string | null = null;
  let conditionalThreatCaveat: string | null = null;
  const threatenedAllies: string[] = [];

  const isUnconditionalDirectRel = (r: { intensity: number; isConditional?: boolean; strategicWeight?: string; directness?: string }) =>
    !r.isConditional && r.strategicWeight !== 'LOW' && r.strategicWeight !== 'SITUATIONAL' && r.directness !== 'INDIRECT';

  if (bannedChamp && allyLockedAtTurn.length > 0) {
    for (const ally of allyLockedAtTurn) {
      if (!ally.championId) continue;
      const allyChamp = effectiveChampions.find(
        c => c.id.toLowerCase() === ally.championId!.toLowerCase() || c.name.toLowerCase() === ally.championId!.toLowerCase()
      );
      if (!allyChamp) continue;
      const rels = evaluateAllMechanicalInteractions(bannedChamp, allyChamp, {
        relationshipType: 'ENEMY',
        roleA: roleProf?.isFlex ? undefined : roleProf?.primaryRole,
        roleB: ally.isAssigned !== false ? (ally.role || undefined) : undefined
      });
      const highCounter = rels.find(
        r => r.advantagedChampId?.toLowerCase() === bannedChamp.id.toLowerCase() && r.intensity >= 3 && isUnconditionalDirectRel(r)
      );
      if (highCounter) {
        threatenedAllies.push(allyChamp.name);
        if (!directThreatReason) {
          directThreatAllyName = allyChamp.name;
          directThreatDetail = cleanMechanicalDetail(highCounter.description) || `${highCounter.interactionType.toLowerCase().replace(/_/g, ' ')} (${highCounter.sourceAbility || champName})`;
          directThreatReason = `protege a ${allyChamp.name} frente a ${highCounter.interactionType.toLowerCase().replace(/_/g, ' ')} (${highCounter.sourceAbility || champName})`;
        }
      } else if (!conditionalThreatCaveat) {
        const condCounter = rels.find(
          r => r.advantagedChampId?.toLowerCase() === bannedChamp.id.toLowerCase() && r.intensity >= 3
        );
        if (condCounter) {
          conditionalThreatCaveat = `interacción condicional/situacional con ${allyChamp.name} (${condCounter.sourceAbility || champName}), insuficiente por sí sola para confirmar amenaza directa`;
        }
      }
    }
  }

  let synergyDenialReason: string | null = null;
  let synergyPartnerName: string | null = null;
  let synergyConcreteDetail: string | null = null;
  if (bannedChamp && enemyLockedAtTurn.length > 0) {
    for (const enemy of enemyLockedAtTurn) {
      if (!enemy.championId) continue;
      const enemyChamp = effectiveChampions.find(
        c => c.id.toLowerCase() === enemy.championId!.toLowerCase() || c.name.toLowerCase() === enemy.championId!.toLowerCase()
      );
      if (!enemyChamp) continue;
      const allyRels = evaluateAllMechanicalInteractions(bannedChamp, enemyChamp, 'ALLY');
      const strongCombo = allyRels.find(r => r.category === 'SYNERGY' && r.intensity >= 4 && isUnconditionalDirectRel(r));
      if (strongCombo) {
        synergyPartnerName = enemyChamp.name;
        synergyConcreteDetail = cleanMechanicalDetail(strongCombo.description) || strongCombo.description.split(':')[0];
        synergyDenialReason = `corta la sinergia directa con ${enemyChamp.name} ya revelado (${synergyConcreteDetail})`;
        break;
      }
    }
  }

  // 5. Relevant Alternative Left Open & Board-Contextual Ban Alternatives
  const bannedRole = roleProf?.primaryRole || 'MID';
  const takenNames = new Set<string>();
  (stateAtBanTime.bluePicks || []).forEach(p => { if (p.championId) takenNames.add(p.championId.toLowerCase()); });
  (stateAtBanTime.redPicks || []).forEach(p => { if (p.championId) takenNames.add(p.championId.toLowerCase()); });
  (stateAtBanTime.blueBans || []).forEach(b => { if (b) takenNames.add(b.toLowerCase()); });
  (stateAtBanTime.redBans || []).forEach(b => { if (b) takenNames.add(b.toLowerCase()); });
  (stateAtBanTime.fearlessLockedIds || []).forEach(f => { if (f) takenNames.add(f.toLowerCase()); });
  takenNames.add(canonicalId.toLowerCase());
  takenNames.add(champName.toLowerCase());

  const getMetaPresence = (champId: string): number | null => {
    const proPrio = proPriority(champId);
    const ladPrio = ladderAvailable() ? ladderPriority(champId) : null;
    if (proPrio !== null && ladPrio !== null) return proPrio * 0.55 + ladPrio * 0.45;
    return proPrio ?? ladPrio;
  };

  const priorityScore = (c: Champion): number => {
    const r = getChampionRoleProfile(c.id);
    const lp = getChampionLaneProfile(c.id);
    const cap = getChampionCapabilities(c.id);
    const metaPresence = getMetaPresence(c.id);
    const nicheWeight = metaPresence !== null && metaPresence < 12 ? 0.45 : 1;

    let sc = 0;
    if (metaPresence !== null) {
      sc += Math.round((metaPresence / 100) * 38);
    }
    if (r.isFlex) sc += Math.round(16 * nicheWeight);
    if (lp?.lanePriority === 'VERY_HIGH') sc += Math.round(16 * nicheWeight);
    else if (lp?.lanePriority === 'HIGH') sc += Math.round(10 * nicheWeight);
    if (lp?.earlyPressure === 'VERY_HIGH') sc += Math.round(10 * nicheWeight);
    if (lp?.scaling === 'VERY_HIGH') sc += Math.round(8 * nicheWeight);
    if (cap.offensive?.hasAOEInitiation) sc += 8;
    if (cap.crowdControl?.createsAntiDashZone || cap.crowdControl?.hasGrounding) sc += 8;
    if (!isPhase1 && enemyRolesExplicitlyConfirmed && enemyUnfilledRoles.length > 0) {
      if (enemyUnfilledRoles.includes(r.primaryRole)) sc += 18;
      else if (r.plausibleRoles.some(pr => enemyUnfilledRoles.includes(pr))) sc += 8;
    }
    if (r.primaryRole === bannedRole) sc += 14;
    else if (r.plausibleRoles.includes(bannedRole)) sc += 6;
    return sc;
  };

  const availablePeers = effectiveChampions
    .filter(c => !takenNames.has(c.id.toLowerCase()) && !takenNames.has(c.name.toLowerCase()));

  const targetRoleList = (roleProf?.plausibleRoles?.length ? roleProf.plausibleRoles : [bannedRole]);
  const openTargetRoles = (enemyRolesExplicitlyConfirmed && enemyUnfilledRoles.length > 0)
    ? targetRoleList.filter(r => enemyUnfilledRoles.includes(r))
    : targetRoleList;
  const activeTargetSet = new Set<Role>(openTargetRoles.length > 0 ? openTargetRoles : targetRoleList);

  const effectiveTargetRole = activeTargetSet.has(bannedRole)
    ? bannedRole
    : (openTargetRoles[0] ?? bannedRole);

  const peerSimilarityScore = (c: Champion): number => {
    const r = getChampionRoleProfile(c.id);
    const cap = getChampionCapabilities(c.id);
    let sc = priorityScore(c);
    // Strong weight on sharing primaryRole when that primary role is still open/plausible
    if (r.primaryRole === effectiveTargetRole && activeTargetSet.has(effectiveTargetRole)) sc += 26;
    else if (activeTargetSet.has(r.primaryRole)) sc += 18;

    // Reward proven ladder role commitment in the active open target role, penalize rare off-roles
    const roleShare = ladderAvailable() ? ladderRoleShare(c.id, effectiveTargetRole)?.share : undefined;
    if (typeof roleShare === 'number') {
      if (roleShare >= 0.45) sc += 12;
      else if (roleShare < 0.15) sc -= 16;
    }

    // Tactical profile similarity (damage style / frontline / engage / catch / peel / melee-ranged)
    if (cap.damageProfile.primaryStyle === caps.damageProfile.primaryStyle) sc += 8;
    if (Boolean(cap.offensive?.hasAOEInitiation) === Boolean(caps.offensive?.hasAOEInitiation)) sc += 10;
    if (Boolean(cap.utility?.inflatedResistancesTank) === Boolean(caps.utility?.inflatedResistancesTank)) sc += 10;
    if (
      Boolean(cap.crowdControl?.hasKnockup || cap.crowdControl?.hasHook) ===
      Boolean(caps.crowdControl?.hasKnockup || caps.crowdControl?.hasHook)
    ) {
      sc += 10;
    }
    if (
      Boolean(cap.utility?.hasEnchanterSteroid || cap.crowdControl?.hasDisengagePeel) ===
      Boolean(caps.utility?.hasEnchanterSteroid || caps.crowdControl?.hasDisengagePeel)
    ) {
      sc += 8;
    }
    if (Boolean(cap.isMelee) === Boolean(caps.isMelee)) sc += 6;
    return sc;
  };

  const sameRolePeers = availablePeers
    .filter(c => getChampionRoleProfile(c.id).plausibleRoles.some(r => activeTargetSet.has(r)))
    .sort((a, b) => peerSimilarityScore(b) - peerSimilarityScore(a));

  const sortedGeneralPeers = [...availablePeers].sort((a, b) => priorityScore(b) - priorityScore(a));
  const alternative = sameRolePeers[0] ?? sortedGeneralPeers[0];
  const relevantAlternativeLeftOpen = alternative ? alternative.name : 'Alternativas de rol estándar';
  const bannedSelfPriority = bannedChamp ? priorityScore(bannedChamp) : 20;

  // Board-contextual top 3 ban alternatives (counters against our locked allies + synergies with revealed enemies + unshown enemy needs)
  const preRankedCandidates = availablePeers
    .map(c => {
      const r = getChampionRoleProfile(c.id);
      let pre = priorityScore(c);
      if (enemyRolesExplicitlyConfirmed && enemyUnfilledRoles.length > 0) {
        const fitsOpen = r.plausibleRoles.some(pr => enemyUnfilledRoles.includes(pr));
        pre += fitsOpen ? 18 : -28;
      } else if (revealedEnemyChamps.length > 0) {
        const primCount = enemyPrimaryRoleCounts.get(r.primaryRole) || 0;
        const plausCount = enemyPlausibleRoleCounts.get(r.primaryRole) || 0;
        if (primCount === 0 && plausCount === 0) pre += 14;
        else if (primCount >= 2 || plausCount >= 2) pre -= 8;
      }
      return { c, pre };
    })
    .sort((a, b) => b.pre - a.pre)
    .slice(0, 36);

  const contextualRanked = preRankedCandidates
    .map(({ c, pre }) => {
      let threatBonus = 0;
      for (const allyChamp of revealedAllyChamps) {
        const rels = evaluateAllMechanicalInteractions(c, allyChamp, { relationshipType: 'ENEMY' });
        if (rels.some(rel => rel.advantagedChampId?.toLowerCase() === c.id.toLowerCase() && rel.intensity >= 3 && isUnconditionalDirectRel(rel))) {
          threatBonus += 16;
        }
      }
      let comboBonus = 0;
      for (const enemyChamp of revealedEnemyChamps) {
        const rels = evaluateAllMechanicalInteractions(c, enemyChamp, 'ALLY');
        if (rels.some(rel => rel.category === 'SYNERGY' && rel.intensity >= 4 && isUnconditionalDirectRel(rel))) {
          comboBonus += 15;
        }
      }
      return {
        c,
        total: pre + Math.min(28, threatBonus) + Math.min(24, comboBonus),
      };
    })
    .sort((a, b) => b.total - a.total);

  const contextualAlternatives = contextualRanked.slice(0, 3).map(x => x.c.id);
  const topBoardAltName = contextualRanked[0]?.c.name || relevantAlternativeLeftOpen;

  // 6. Classification, Motivation & Efficiency Calculation
  let classification: BanClassification = 'PREVENTIVE';
  let efficiency: BanEfficiency = 'NEUTRAL';
  let impactLevel: 'HIGH' | 'MEDIUM' | 'LOW' = 'MEDIUM';
  let inferredMotivation = '';
  let inferableAtBanTime = '';

  const isComfortTarget = comfortTargets.some(
    t => t.toLowerCase() === canonicalId.toLowerCase() || t.toLowerCase() === champName.toLowerCase()
  );
  const isFlex = (roleProf?.plausibleRoles?.length || 1) >= 2;
  const isHighPriorityAnchor =
    laneProf?.lanePriority === 'HIGH' ||
    laneProf?.lanePriority === 'VERY_HIGH' ||
    laneProf?.allIn === 'VERY_HIGH' ||
    laneProf?.earlyPressure === 'VERY_HIGH';
  const isTopOpeningAnchor =
    (isFlex && isHighPriorityAnchor) ||
    laneProf?.lanePriority === 'VERY_HIGH' ||
    laneProf?.earlyPressure === 'VERY_HIGH';

  const enemyOpenScopeText = enemyRolesExplicitlyConfirmed && enemyConfirmedPicks.length > 0
    ? `los carriles abiertos del rival (${formatRolesEs(enemyUnfilledRoles)})`
    : enemyLockedAtTurn.length > 0
    ? `los ${enemyRemainingSlots} espacios aún por cerrar del rival (roles sin confirmar)`
    : 'las selecciones pendientes del rival';

  const champRolesFormatted = formatRolesEs(roleProf?.plausibleRoles?.length ? roleProf.plausibleRoles : [bannedRole]);

  // Publicly observable crowding/coverage summary (no leaked assignments)
  const unshownRoles = ALL_ROLES.filter(r => (enemyPrimaryRoleCounts.get(r) || 0) === 0 && (enemyPlausibleRoleCounts.get(r) || 0) === 0);
  const samePrimaryOverlapCount = enemyPlausibleRoleCounts.get(bannedRole) || 0;
  const isCrowdedPrimaryRole = revealedEnemyChamps.length >= 2 && samePrimaryOverlapCount >= 2;

  if (isPhase1 && enemyLockedAtTurn.length === 0 && allyLockedAtTurn.length === 0) {
    if (isFlex && isHighPriorityAnchor) {
      classification = 'PREVENTIVE';
      efficiency = 'EFFICIENT';
      impactLevel = 'HIGH';
      inferredMotivation = `Ban preventivo de flex-pick prioritario (${champRolesFormatted}) para restringir la primera rotación rival sin exponer plan propio.`;
      inferableAtBanTime = `En fase de apertura a ciegas (sin picks revelados), bloquear a ${champName} niega versatilidad multirrol antes del primer turno.`;
    } else if (isTopOpeningAnchor) {
      classification = 'PREVENTIVE';
      efficiency = 'EFFICIENT';
      impactLevel = 'HIGH';
      inferredMotivation = `Ban preventivo de ancla con alta presencia en carril para limitar aperturas dominantes en primera rotación.`;
      inferableAtBanTime = `En fase de apertura a ciegas (sin composiciones reveladas), remueve una selección de alta prioridad temprana mientras ${relevantAlternativeLeftOpen} permanece disponible.`;
    } else if (isComfortTarget) {
      classification = 'COMFORT_EXCLUSION';
      efficiency = 'NEUTRAL';
      impactLevel = 'MEDIUM';
      inferredMotivation = `Ban de comodidad personal dirigido a evitar un enfrentamiento específico, cediendo prioridad sobre amenazas globales abiertas como ${relevantAlternativeLeftOpen}.`;
      inferableAtBanTime = `Fase de apertura: bloqueo de confort personal sin evidencia composicional aún revelada en el tablero.`;
    } else if (bannedSelfPriority < 18) {
      classification = 'LOW_EFFICIENCY';
      efficiency = 'LOW_IMPACT';
      impactLevel = 'LOW';
      inferredMotivation = `Ban de baja eficiencia: ${champName} presenta prioridad estructural limitada en apertura a ciegas mientras opciones de mayor peso estructural como ${relevantAlternativeLeftOpen} siguen abiertas.`;
      inferableAtBanTime = `Con cero picks revelados, no existe amenaza demostrada que justifique gastar una prohibición de apertura antes que negar picks con mayor impacto estructural.`;
    } else {
      classification = 'PREVENTIVE';
      efficiency = 'NEUTRAL';
      impactLevel = 'MEDIUM';
      inferredMotivation = `Ban preventivo estándar para reducir variantes de enfrentamiento sin comprometer información propia.`;
      inferableAtBanTime = `Fase de apertura a ciegas: denegación preventiva general; no existen combos rivales ni counters activos que predecir en este turno.`;
    }
  } else {
    const targetRoles = roleProf?.plausibleRoles || [];
    const targetsUnfilledRole = !enemyRolesExplicitlyConfirmed || enemyUnfilledRoles.length === 0 || targetRoles.some(r => enemyUnfilledRoles.includes(r));
    const onlyTargetsFilledRole = enemyRolesExplicitlyConfirmed && enemyUnfilledRoles.length > 0 && targetRoles.length > 0 && targetRoles.every(r => enemyLockedRoles.has(r));

    if (onlyTargetsFilledRole) {
      classification = 'LOW_EFFICIENCY';
      efficiency = 'LOW_IMPACT';
      impactLevel = 'LOW';
      const filledList = formatRolesEs(Array.from(enemyLockedRoles));
      inferredMotivation = `Ban de baja eficiencia: apunta a roles (${formatRolesEs(targetRoles)}) que el rival ya ocupó (${filledList}), sin restringir sus carriles vacantes (${formatRolesEs(enemyUnfilledRoles)}).`;
      inferableAtBanTime = `Al Turno ${turnIndex + 1}, el oponente ya tenía confirmados esos carriles; el ban no condiciona sus selecciones pendientes.`;
    } else if (targetsUnfilledRole && directThreatReason) {
      classification = 'DIRECT_THREAT';
      efficiency = 'EFFICIENT';
      impactLevel = 'HIGH';
      inferredMotivation = `Ban de amenaza directa sobre ${champRolesFormatted} hacia ${enemyOpenScopeText}: ${directThreatReason}.`;
      inferableAtBanTime = `Con los campeones visibles al Turno ${turnIndex + 1}, ${champName} representaba una respuesta mecánica verificada contra tus selecciones ya fijadas.`;
    } else if (targetsUnfilledRole && synergyDenialReason) {
      classification = 'SYNERGY_DENIAL';
      efficiency = 'EFFICIENT';
      impactLevel = 'HIGH';
      inferredMotivation = `Ban de sinergia dirigido (${champRolesFormatted}): ${synergyDenialReason} dentro de ${enemyOpenScopeText}.`;
      inferableAtBanTime = `Con ${revealedEnemyChamps.map(c => c.name).join(', ')} ya mostrados, el rival aún puede completar este combo en sus ${enemyRemainingSlots || 'últimas'} selecciones abiertas.`;
    } else if (targetsUnfilledRole && (isHighPriorityAnchor || isFlex)) {
      classification = 'PREVENTIVE';
      efficiency = 'NEUTRAL';
      impactLevel = 'MEDIUM';
      inferredMotivation = `Ban preventivo de reducción de opciones (${champRolesFormatted}) hacia ${enemyOpenScopeText}: no remueve una amenaza ni sinergia confirmada en el tablero actual${conditionalThreatCaveat ? ` (${conditionalThreatCaveat})` : ''}.`;
      inferableAtBanTime = `Recorta versatilidad de respuesta para los últimos huecos rivales, sin amenaza directa confirmada frente a los picks actuales.`;
    } else if (isComfortTarget) {
      classification = 'COMFORT_EXCLUSION';
      efficiency = 'NEUTRAL';
      impactLevel = 'MEDIUM';
      inferredMotivation = `Ban de comodidad en ${formatRolesEs(targetRoles)} sin contrarrestar una amenaza mecánica crítica ya expuesta; deja abierta una alternativa de mayor impacto como ${topBoardAltName}.`;
      inferableAtBanTime = `Decisión orientada a confort personal que cede margen ante amenazas activas para tu composición.`;
    } else {
      classification = 'LOW_EFFICIENCY';
      efficiency = bannedSelfPriority >= 22 ? 'NEUTRAL' : 'LOW_IMPACT';
      impactLevel = bannedSelfPriority >= 22 ? 'MEDIUM' : 'LOW';
      inferredMotivation = bannedSelfPriority >= 22
        ? `Ban de impacto moderado sobre perfil secundario sin evidencia de combo directo ni counter crítico en los picks ya revelados.`
        : `Ban sin justificación táctica demostrable en el tablero actual: no protege contra counters activos ni niega sinergias visibles del rival (alternativa prioritaria: ${topBoardAltName}).`;
      inferableAtBanTime = `En el estado visible del Turno ${turnIndex + 1}, no existía amenaza directa ni sinergia enemiga confirmada que justificara priorizar este bloqueo sobre ${topBoardAltName}.`;
    }
  }

  // 7. Hindsight Outcome (strictly separated from inferableAtBanTime)
  let hindsightOutcome: string | undefined = undefined;
  if (finalDraftState && finalDraftState.turnIndex >= DRAFT_ORDER.length) {
    const finalEnemyPicks = (enemySide === 'BLUE' ? finalDraftState.bluePicks : finalDraftState.redPicks) || [];
    const enemyDraftedAlt = alternative && finalEnemyPicks.some(p => p.championId?.toLowerCase() === alternative.id.toLowerCase());
    if (enemyDraftedAlt) {
      hindsightOutcome = `Con el draft completo, el rival terminó asegurando ${alternative?.name} como alternativa en esa rotación.`;
    } else if (efficiency === 'EFFICIENT') {
      hindsightOutcome = `Con el draft completo, el rival recurrió a opciones con menor presión directa sobre tus selecciones.`;
    } else if (efficiency === 'LOW_IMPACT') {
      hindsightOutcome = `El bloqueo no condicionó el cierre de draft del rival al no presionar sus carriles vacantes.`;
    } else {
      hindsightOutcome = `El draft rival cerró dentro de parámetros estándar sin depender del campeón bloqueado.`;
    }
  }

  // 8. Build rich, zero-duplication UI fields grounded in board state
  const allyListText = revealedAllyChamps.map(c => c.name).join(', ');
  const enemyListText = revealedEnemyChamps.map(c => c.name).join(', ');
  const enemyRoleOverlapNames = revealedEnemyChamps
    .filter(c => getChampionRoleProfile(c.id).plausibleRoles.includes(bannedRole))
    .map(c => c.name)
    .join(' y ');

  // Check allied damage bias to explain magic/physical impact (e.g. if allies are AD-heavy and user still needs AP in open slots)
  const allyPhysicalCount = revealedAllyChamps.filter(c => getChampionCapabilities(c.id).damageProfile.primaryStyle === 'PHYSICAL').length;
  const allyMagicCount = revealedAllyChamps.filter(c => getChampionCapabilities(c.id).damageProfile.primaryStyle === 'MAGIC').length;
  const needsMagicIntoOpenAllySlots = allyLockedAtTurn.length >= 2 && allyPhysicalCount >= 2 && allyMagicCount === 0 && allyUnfilledRoles.length > 0;

  const distinctPros: string[] = [];
  distinctPros.push(mechanicalJustification);

  if (synergyDenialReason && synergyPartnerName) {
    distinctPros.push(
      `Desactiva junto a ${synergyPartnerName} una ventana de iniciación encadenada que habría castigado a ${allyListText || 'tu núcleo'} en peleas por objetivos.`
    );
  } else if (directThreatReason && directThreatAllyName) {
    const extraAllies = threatenedAllies.length > 1 ? ` (y cubre también a ${threatenedAllies.slice(1).join(', ')})` : '';
    distinctPros.push(
      `Libera presión directa sobre ${directThreatAllyName}${extraAllies}: ${directThreatDetail}.`
    );
  } else if (isPhase1 && enemyLockedAtTurn.length === 0) {
    distinctPros.push(
      `Mantiene oculta la estructura de tu composición al bloquear un perfil de ${champRolesFormatted} sin comprometer información temprana.`
    );
  } else if (isFlex) {
    distinctPros.push(
      `Su flexibilidad en ${champRolesFormatted} habría dificultado anticipar los últimos emparejamientos en tus líneas aún abiertas (${formatRolesEs(allyUnfilledRoles) || 'cierre'}).`
    );
  }

  if (needsMagicIntoOpenAllySlots && caps.damageProfile.primaryStyle === 'MAGIC' && caps.utility?.inflatedResistancesTank === false) {
    distinctPros.push(
      `Al sumar daño físico temprano con ${allyListText}, retirar a ${champName} también reduce opciones de respuesta mágica o mitigación en ${formatRolesEs(allyUnfilledRoles)}.`
    );
  }

  const distinctCons: string[] = [];
  if (classification === 'LOW_EFFICIENCY' || classification === 'COMFORT_EXCLUSION') {
    distinctCons.push(
      `Deja disponibles amenazas de mayor urgencia para este tablero como ${topBoardAltName}.`
    );
  } else if (isCrowdedPrimaryRole && unshownRoles.length > 0 && revealedEnemyChamps.length >= 2 && enemyRoleOverlapNames) {
    distinctCons.push(
      `${enemyRoleOverlapNames} ya cubren opciones de ${ROLE_LABELS_ES[bannedRole]}, mientras el rival aún tiene ${enemyRemainingSlots} huecos disponibles.`
    );
  } else {
    distinctCons.push(
      `Permite que el rival conserve intactas piezas prioritarias del tablero como ${topBoardAltName}.`
    );
  }
  if (relevantAlternativeLeftOpen !== topBoardAltName && !distinctCons[0].includes(relevantAlternativeLeftOpen)) {
    distinctCons.push(
      `Dentro de su mismo perfil (${ROLE_LABELS_ES[bannedRole]}), ${relevantAlternativeLeftOpen} sigue disponible como reemplazo funcional.`
    );
  }

  const distinctKeyReason = (() => {
    if (classification === 'SYNERGY_DENIAL' && synergyPartnerName) {
      return `Ban táctico sólido en Fase 2: rompe el combo potencial de ${champName} con ${synergyPartnerName} antes de que el rival complete sus ${enemyRemainingSlots || 'últimas'} selecciones.`;
    }
    if (classification === 'DIRECT_THREAT' && directThreatAllyName) {
      return `Bloqueo prioritario bien dirigido: retira a ${champName} por su presión mecánica directa sobre ${directThreatAllyName} en este tablero.`;
    }
    if (classification === 'LOW_EFFICIENCY') {
      return inferredMotivation;
    }
    if (classification === 'PREVENTIVE' && isPhase1) {
      return `Ban de apertura prudente sobre ${champName} (${champRolesFormatted}) para recortar opciones antes de exponer selecciones propias.`;
    }
    return `Ban preventivo moderado sobre ${champName} que limita flexibilidad en ${champRolesFormatted}, aunque con impacto acotado frente a las piezas aún abiertas.`;
  })();

  const distinctWhatYouSawRight = (() => {
    if (classification === 'SYNERGY_DENIAL' && synergyPartnerName) {
      return `Detectaste que ${synergyPartnerName} ya revelado necesitaba una pieza de seguimiento como ${champName} (${synergyConcreteDetail || 'entrada coordinada'}).`;
    }
    if (classification === 'DIRECT_THREAT' && directThreatAllyName) {
      return `Identificaste correctamente que ${champName} castiga de forma directa a ${directThreatAllyName} (${directThreatDetail}).`;
    }
    if (classification === 'LOW_EFFICIENCY') {
      return `La intención de despejar ${mechanicalTraits[0]} del pool es comprensible, aunque el tablero actual no presentaba urgencia real sobre ${champName}.`;
    }
    return `Anticipaste la versatilidad de ${champName} (${champRolesFormatted}) y el peso de ${mechanicalTraits[0]} antes del cierre de la rotación.`;
  })();

  const distinctWhatYouMissed = (() => {
    if (classification === 'LOW_EFFICIENCY') {
      return `Priorizaste excluir a ${champName} en lugar de responder a amenazas reales del tablero como ${topBoardAltName}.`;
    }
    if (isCrowdedPrimaryRole && unshownRoles.length > 0 && enemyRoleOverlapNames) {
      return `Con ${enemyRoleOverlapNames} ya mostrando presencia en ${ROLE_LABELS_ES[bannedRole]}, el mayor peligro pendiente del rival apunta hacia ${formatRolesEs(unshownRoles.slice(0, 2))}, donde ${topBoardAltName} sigue libre.`;
    }
    return `El coste de oportunidad recae en dejar abierto a ${topBoardAltName} (y a ${relevantAlternativeLeftOpen} como reemplazo en ${ROLE_LABELS_ES[bannedRole]}).`;
  })();

  const actionableTips: string[] = [];
  if (allyUnfilledRoles.length > 0 && allyLockedAtTurn.length > 0) {
    if (needsMagicIntoOpenAllySlots) {
      actionableTips.push(
        `Tu núcleo actual (${allyListText}) concentra daño físico; prioriza daño mágico o iniciación complementaria en ${formatRolesEs(allyUnfilledRoles)} para evitar que el rival acumule armadura.`
      );
    } else {
      actionableTips.push(
        `Con ${formatRolesEs(allyUnfilledRoles)} aún por cerrar, asegura una condición de pelado o control fiable frente a ${enemyListText || 'la presión rival'}.`
      );
    }
  } else {
    actionableTips.push(
      `Tras la fase de apertura, ajusta las primeras selecciones hacia campeones flexibles que no revelen tus matchups clave.`
    );
  }

  if (unshownRoles.length > 0 && revealedEnemyChamps.length > 0) {
    actionableTips.push(
      `El rival aún no ha mostrado ${formatRolesEs(unshownRoles.slice(0, 2))}; vigila si asegura ${topBoardAltName} en sus próximas selecciones.`
    );
  } else {
    actionableTips.push(
      `Monitorea si el rival responde asegurando ${topBoardAltName} o ${relevantAlternativeLeftOpen} en la rotación inmediata.`
    );
  }

  if (revealedEnemyChamps.length > 0) {
    const enemySummaryNames = revealedEnemyChamps.slice(0, 2).map(c => c.name).join(' y ');
    actionableTips.push(
      `Aunque ${champName} quede fuera, planifica tus espaciados alrededor de las herramientas ya confirmadas en ${enemySummaryNames}.`
    );
  }

  const summaryExplanation = (() => {
    if (classification === 'SYNERGY_DENIAL' && synergyPartnerName) {
      return `Bloquear a ${champName} corta su sinergia directa con ${synergyPartnerName} sobre ${allyListText || 'tu alineación'}, aunque exige seguir cubriendo opciones abiertas como ${topBoardAltName}.`;
    }
    if (classification === 'DIRECT_THREAT' && directThreatAllyName) {
      return `Prohibición justificada para proteger a ${directThreatAllyName} frente a ${champName}, manteniendo vigilancia sobre ${topBoardAltName} en los cierres pendientes.`;
    }
    if (classification === 'LOW_EFFICIENCY') {
      return `Este bloqueo tiene bajo retorno frente al tablero visible; opciones abiertas como ${topBoardAltName} representan una prioridad mayor.`;
    }
    if (isPhase1 && enemyLockedAtTurn.length === 0) {
      return `Bloqueo de apertura sobre ${champName} (${champRolesFormatted}) que reduce variantes tempranas manteniendo abierta la lectura hasta las primeras rotaciones.`;
    }
    return `Bloqueo preventivo sobre ${champName} que acota alternativas en ${champRolesFormatted} antes de las selecciones finales, dejando a ${topBoardAltName} como principal foco abierto.`;
  })();

  const boardUncertainties: string[] = [];
  if (hasUnconfirmedEnemyRoles) {
    boardUncertainties.push(
      `Los ${enemyLockedAtTurn.length} picks rivales visibles aún no tienen carril confirmado; sus ${enemyRemainingSlots} huecos finales siguen abiertos.`
    );
  } else if (enemyRemainingSlots > 0) {
    boardUncertainties.push(
      `Quedan ${enemyRemainingSlots} selecciones rivales por revelar que definirán la amenaza exacta sobre tus líneas abiertas.`
    );
  } else {
    boardUncertainties.push('Evaluado con ambos equipos completos al momento del turno.');
  }

  const feedback: UserBanFeedback = {
    championId: champName,
    turnIndex,
    classification,
    inferredMotivation,
    mechanicalJustification,
    impactLevel,
    efficiency,
    relevantAlternativeLeftOpen,
    temporalContext: {
      inferableAtBanTime,
      hindsightOutcome
    }
  };

  return {
    feedback,
    details: {
      enemyRolesExplicitlyConfirmed,
      hasUnconfirmedEnemyRoles,
      enemyRemainingSlots,
      sameRolePeer: relevantAlternativeLeftOpen,
      contextualAlternatives,
      distinctPros: distinctPros.slice(0, 3),
      distinctCons: distinctCons.slice(0, 2),
      distinctKeyReason,
      distinctWhatYouSawRight,
      distinctWhatYouMissed,
      actionableTips: actionableTips.slice(0, 3),
      summaryExplanation,
      boardUncertainties,
    }
  };
}

export function evaluateContextualBan(params: {
  bannedChampId: string;
  turnIndex: number;
  banningSide: Side;
  playerSide: Side;
  stateAtBanTime: DraftState;
  allChampions: Champion[];
  finalDraftState?: DraftState;
  comfortTargets?: string[];
}): UserBanFeedback {
  return buildContextualBanAnalysis(params).feedback;
}
