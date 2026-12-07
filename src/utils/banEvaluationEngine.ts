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

  // 2. Identify remaining unfilled/unconfirmed enemy roles at turnIndex
  const enemyLockedRoles = new Set<Role>(
    enemyLockedAtTurn
      .filter(p => p.isAssigned !== false)
      .map(p => p.role)
      .filter((r): r is Role => Boolean(r))
  );
  const ALL_ROLES: Role[] = ['TOP', 'JUNGLE', 'MID', 'ADC', 'SUPPORT'];
  const enemyUnfilledRoles = enemyLockedAtTurn.length >= 5
    ? []
    : ALL_ROLES.filter(r => !enemyLockedRoles.has(r));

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
      mechanicalTraits.push('perfil estándar de ejecución en carril sin mecánicas disruptivas críticas');
    }
  }

  const mechanicalJustification = `Elimina del pool ${mechanicalTraits.slice(0, 2).join(' y ')}.`;

  // 4. Inspect concrete mechanical threats to locked allies & synergies with revealed enemies
  let directThreatReason: string | null = null;
  let conditionalThreatCaveat: string | null = null;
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
        directThreatReason = `protege a ${allyChamp.name} frente a ${highCounter.interactionType.toLowerCase().replace(/_/g, ' ')} (${highCounter.sourceAbility || champName})`;
        break;
      }
      if (!conditionalThreatCaveat) {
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
        synergyDenialReason = `corta la sinergia directa con ${enemyChamp.name} ya revelado (${strongCombo.description.split(':')[0]})`;
        break;
      }
    }
  }

  // 5. Relevant Alternative Left Open (Score unbanned, unpicked candidates objectively)
  const bannedRole = roleProf?.primaryRole || 'MID';
  const takenNames = new Set<string>();
  (stateAtBanTime.bluePicks || []).forEach(p => { if (p.championId) takenNames.add(p.championId.toLowerCase()); });
  (stateAtBanTime.redPicks || []).forEach(p => { if (p.championId) takenNames.add(p.championId.toLowerCase()); });
  (stateAtBanTime.blueBans || []).forEach(b => { if (b) takenNames.add(b.toLowerCase()); });
  (stateAtBanTime.redBans || []).forEach(b => { if (b) takenNames.add(b.toLowerCase()); });
  takenNames.add(canonicalId.toLowerCase());
  takenNames.add(champName.toLowerCase());

  const priorityScore = (c: Champion): number => {
    const r = getChampionRoleProfile(c.id);
    const lp = getChampionLaneProfile(c.id);
    const cap = getChampionCapabilities(c.id);
    let sc = 0;
    if (r.isFlex) sc += 25;
    if (lp?.lanePriority === 'VERY_HIGH') sc += 22;
    else if (lp?.lanePriority === 'HIGH') sc += 14;
    if (lp?.earlyPressure === 'VERY_HIGH') sc += 12;
    if (lp?.scaling === 'VERY_HIGH') sc += 10;
    if (cap.offensive?.hasAOEInitiation) sc += 8;
    if (cap.crowdControl?.createsAntiDashZone || cap.crowdControl?.hasGrounding) sc += 8;
    if (!isPhase1 && enemyUnfilledRoles.length > 0) {
      if (r.plausibleRoles.some(pr => enemyUnfilledRoles.includes(pr))) sc += 20;
    }
    if (r.primaryRole === bannedRole || r.plausibleRoles.includes(bannedRole)) sc += 10;
    return sc;
  };

  const availablePeers = effectiveChampions
    .filter(c => !takenNames.has(c.id.toLowerCase()) && !takenNames.has(c.name.toLowerCase()))
    .sort((a, b) => priorityScore(b) - priorityScore(a));

  const targetRoleList = (roleProf?.plausibleRoles?.length ? roleProf.plausibleRoles : [bannedRole]);
  const openTargetRoles = enemyUnfilledRoles.length > 0
    ? targetRoleList.filter(r => enemyUnfilledRoles.includes(r))
    : targetRoleList;
  const activeTargetSet = new Set<Role>(openTargetRoles.length > 0 ? openTargetRoles : targetRoleList);
  const sameRolePeers = availablePeers.filter(c =>
    getChampionRoleProfile(c.id).plausibleRoles.some(r => activeTargetSet.has(r))
  );
  const alternative = sameRolePeers[0] ?? availablePeers[0];
  const relevantAlternativeLeftOpen = alternative ? alternative.name : 'Alternativas de rol estándar';
  const bannedSelfPriority = bannedChamp ? priorityScore(bannedChamp) : 20;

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

  if (isPhase1 && enemyLockedAtTurn.length === 0 && allyLockedAtTurn.length === 0) {
    // Phase 1: Opening bans. Zero picks revealed on either side. Never invent combos!
    if (isFlex && isHighPriorityAnchor) {
      classification = 'PREVENTIVE';
      efficiency = 'EFFICIENT';
      impactLevel = 'HIGH';
      inferredMotivation = `Ban preventivo de flex-pick prioritario (${roleProf?.plausibleRoles.join('/')}) para restringir la primera rotación rival sin exponer plan propio.`;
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
    // Mid/Late Ban Phase (or scenario with revealed picks)
    const targetRoles = roleProf?.plausibleRoles || [];
    const targetsUnfilledRole = enemyUnfilledRoles.length === 0 || targetRoles.some(r => enemyUnfilledRoles.includes(r));
    const onlyTargetsFilledRole = enemyUnfilledRoles.length > 0 && targetRoles.length > 0 && targetRoles.every(r => enemyLockedRoles.has(r));

    if (onlyTargetsFilledRole) {
      classification = 'LOW_EFFICIENCY';
      efficiency = 'LOW_IMPACT';
      impactLevel = 'LOW';
      const filledList = Array.from(enemyLockedRoles).join(', ');
      inferredMotivation = `Ban de baja eficiencia: apunta a roles (${targetRoles.join('/')}) que el rival ya ocupó (${filledList}), sin justificación táctica sobre los carriles vacantes (${enemyUnfilledRoles.join('/')}).`;
      inferableAtBanTime = `Al Turno ${turnIndex + 1}, el oponente ya tenía ocupados esos roles; el ban no restringe sus selecciones pendientes ni corta combos confirmados.`;
    } else if (targetsUnfilledRole && directThreatReason) {
      classification = 'DIRECT_THREAT';
      efficiency = 'EFFICIENT';
      impactLevel = 'HIGH';
      inferredMotivation = `Ban de amenaza directa hacia los roles vacantes del rival (${enemyUnfilledRoles.join('/') || bannedRole}): ${directThreatReason}.`;
      inferableAtBanTime = `Con los picks actuales en tablero, ${champName} representaba una respuesta mecánica verificada contra tus selecciones ya fijadas.`;
    } else if (targetsUnfilledRole && synergyDenialReason) {
      classification = 'SYNERGY_DENIAL';
      efficiency = 'EFFICIENT';
      impactLevel = 'HIGH';
      inferredMotivation = `Ban de sinergia dirigido: ${synergyDenialReason} en las posiciones aún abiertas del rival (${enemyUnfilledRoles.join('/') || bannedRole}).`;
      inferableAtBanTime = `Basado estrictamente en los campeones enemigos ya revelados, este bloqueo impide completar una combinación mecánica de alto impacto.`;
    } else if (targetsUnfilledRole && (isHighPriorityAnchor || isFlex)) {
      classification = 'PREVENTIVE';
      efficiency = 'NEUTRAL';
      impactLevel = 'MEDIUM';
      inferredMotivation = `Ban preventivo especulativo de reducción de opciones hacia líneas abiertas/sin confirmar (${enemyUnfilledRoles.join('/') || bannedRole}): no remueve una amenaza ni sinergia confirmada en el tablero actual${conditionalThreatCaveat ? ` (${conditionalThreatCaveat})` : ''}.`;
      inferableAtBanTime = `Limita opciones estructurales para posiciones pendientes del rival, sin evidencia confirmada de amenaza directa en los picks revelados.`;
    } else if (isComfortTarget) {
      classification = 'COMFORT_EXCLUSION';
      efficiency = 'NEUTRAL';
      impactLevel = 'MEDIUM';
      inferredMotivation = `Ban de comodidad en ${targetRoles.join('/')} sin contrarrestar una amenaza mecánica crítica ya expuesta; deja abierta una alternativa de mayor impacto como ${relevantAlternativeLeftOpen}.`;
      inferableAtBanTime = `Decisión orientada a comodidad individual que no aborda las principales sinergias ni amenazas visibles del tablero actual.`;
    } else {
      classification = 'LOW_EFFICIENCY';
      efficiency = bannedSelfPriority >= 22 ? 'NEUTRAL' : 'LOW_IMPACT';
      impactLevel = bannedSelfPriority >= 22 ? 'MEDIUM' : 'LOW';
      inferredMotivation = bannedSelfPriority >= 22
        ? `Ban de impacto moderado sobre perfil secundario sin evidencia de combo directo ni counter crítico en los picks ya revelados.`
        : `Ban sin justificación táctica demostrable en el tablero actual: no protege contra counters activos ni niega sinergias visibles del rival (alternativa abierta: ${relevantAlternativeLeftOpen}).`;
      inferableAtBanTime = `En el estado visible del Turno ${turnIndex + 1}, no existía amenaza directa ni sinergia enemiga confirmada que justificara priorizar este bloqueo sobre ${relevantAlternativeLeftOpen}.`;
    }
  }

  // 7. Hindsight Outcome (ONLY for post-draft temporal reflection; strictly separated from inferableAtBanTime)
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

  return {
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
}
