/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { Champion, DraftState, Role, Side, DRAFT_ORDER, UserBanFeedback, BanEfficiency } from '../types';
import { getChampionCapabilities } from './championCapabilities';
import { getChampionLaneProfile } from './championLaneProfiles';
import { getChampionRoleProfile } from './championRoles';

/**
 * Deterministic Contextual Ban Evaluation Engine.
 * 
 * Strict Grounding & No-Hindsight Rules:
 * 1. At turnIndex, ONLY information revealed at or prior to turnIndex is used for inferableAtBanTime.
 * 2. Phase 1 bans (turns 0-5) occur when zero picks are locked: evaluated on flex-priority denial and power-pick presence.
 * 3. Phase 2 bans (turns 12-15) occur when each team has 3 picks locked: evaluated on targeted role pinch and counter-threat removal.
 * 4. Zero hardcoded champion whitelists or exceptions.
 */
export function evaluateContextualBan(params: {
  bannedChampId: string;
  turnIndex: number;
  banningSide: Side;
  playerSide: Side;
  stateAtBanTime: DraftState;
  allChampions: Champion[];
  finalDraftState?: DraftState;
}): UserBanFeedback {
  const { bannedChampId, turnIndex, banningSide, stateAtBanTime, allChampions, finalDraftState } = params;
  const isPhase1 = turnIndex < 6;
  const enemySide: Side = banningSide === 'BLUE' ? 'RED' : 'BLUE';

  const bannedChamp = allChampions.find(
    c => c.id.toLowerCase() === bannedChampId.toLowerCase() || c.name.toLowerCase() === bannedChampId.toLowerCase()
  );
  const champName = bannedChamp ? bannedChamp.name : bannedChampId;
  const caps = getChampionCapabilities(bannedChampId);
  const laneProf = getChampionLaneProfile(bannedChampId);
  const roleProf = getChampionRoleProfile(bannedChampId);

  // 1. Identify which picks were already revealed at turnIndex
  const myPicksKey = banningSide === 'BLUE' ? 'bluePicks' : 'redPicks';
  const enemyPicksKey = enemySide === 'BLUE' ? 'bluePicks' : 'redPicks';

  const allyLockedAtTurn = (stateAtBanTime[myPicksKey] || []).filter(p => Boolean(p.championId));
  const enemyLockedAtTurn = (stateAtBanTime[enemyPicksKey] || []).filter(p => Boolean(p.championId));

  // 2. Identify remaining unfilled enemy roles at turnIndex
  const enemyLockedRoles = new Set<Role>(enemyLockedAtTurn.map(p => p.role));
  const ALL_ROLES: Role[] = ['TOP', 'JUNGLE', 'MID', 'ADC', 'SUPPORT'];
  const enemyUnfilledRoles = ALL_ROLES.filter(r => !enemyLockedRoles.has(r));

  // 3. Mechanical Justification: Extract concrete toolkit threats removed
  const mechanicalTraits: string[] = [];
  if (caps.crowdControl?.hasKnockup || caps.crowdControl?.hasSuppression) {
    mechanicalTraits.push('control de masas duro no mitigable (derribo/supresión)');
  }
  if (caps.offensive?.hasTrueDamage) {
    mechanicalTraits.push('daño verdadero que sobrepasa mitigación de armadura/resistencia mágica');
  }
  if (caps.offensive?.isOnHitHypercarry) {
    mechanicalTraits.push('escalado de hipercarry de daño sostenido continuo');
  }
  if (caps.defensive?.hasProjectileWall) {
    mechanicalTraits.push('muro/intercepción direccional de proyectiles');
  }
  if (caps.crowdControl?.createsAntiDashZone) {
    mechanicalTraits.push('bloqueo y castigo activo de desplazamientos');
  }
  if (caps.offensive?.hasAOEInitiation) {
    mechanicalTraits.push('iniciación masiva en área');
  }
  if (caps.mobility?.dashIntensity === 'HIGH') {
    mechanicalTraits.push('alta capacidad de zambullida y reubicación ágil');
  }
  if (caps.defensive?.hasUntargetability || caps.defensive?.hasInvulnerability) {
    mechanicalTraits.push('ventanas de invulnerabilidad temporal');
  }
  if (mechanicalTraits.length === 0) {
    if (laneProf?.earlyPressure === 'VERY_HIGH' || laneProf?.allIn === 'VERY_HIGH') {
      mechanicalTraits.push('presión asfixiante de línea y amenaza de choque temprano');
    } else if (laneProf?.poke === 'VERY_HIGH') {
      mechanicalTraits.push('hostigamiento de largo alcance de desgaste continuo');
    } else {
      mechanicalTraits.push('estabilidad táctica en su rol y perfil competitivo consolidado');
    }
  }

  const mechanicalJustification = `Elimina del pool ${mechanicalTraits.slice(0, 2).join(' y ')}.`;

  // 4. Inferred Motivation & Efficiency calculation
  let efficiency: BanEfficiency = 'NEUTRAL';
  let impactLevel: 'HIGH' | 'MEDIUM' | 'LOW' = 'MEDIUM';
  let inferredMotivation = '';
  let inferableAtBanTime = '';

  if (isPhase1) {
    // Phase 1: Opening bans. Zero picks locked.
    const isFlex = (roleProf?.plausibleRoles?.length || 1) >= 2;
    const isHighPriorityAnchor = laneProf?.lanePriority === 'HIGH' || laneProf?.lanePriority === 'VERY_HIGH' || laneProf?.allIn === 'VERY_HIGH';

    if (isFlex && isHighPriorityAnchor) {
      efficiency = 'EFFICIENT';
      impactLevel = 'HIGH';
      inferredMotivation = `Denegación de flex-pick dominante (${roleProf?.plausibleRoles.join('/')}) para restringir el primer turno de selección rival sin revelar intenciones propias.`;
      inferableAtBanTime = `En la apertura de draft, ${champName} representaba una amenaza de primera rotación con flexibilidad multirrol, impidiendo que el oponente asegure un ancla de línea sin comprometer posición.`;
    } else if (isHighPriorityAnchor) {
      efficiency = 'EFFICIENT';
      impactLevel = 'HIGH';
      inferredMotivation = `Bloqueo de ancla de alta presencia en carril para impedir una fase temprana dominante del rival.`;
      inferableAtBanTime = `Fase de apertura a ciegas: remueve un campeón con fuerte prioridad de línea y presión de choque antes de que se defina la estructura del draft.`;
    } else {
      efficiency = 'NEUTRAL';
      impactLevel = 'MEDIUM';
      inferredMotivation = `Bloqueo preventivo de confort o arquetipo para reducir variantes complejas en la primera rotación.`;
      inferableAtBanTime = `Fase de apertura: ban estándar de control de amenazas generales sin comprometer roles específicos.`;
    }
  } else {
    // Phase 2: Targeted bans. 3 picks locked per side.
    const targetRoles = roleProf?.plausibleRoles || [];
    const targetsUnfilledRole = targetRoles.some(r => enemyUnfilledRoles.includes(r));
    const onlyTargetsFilledRole = targetRoles.length > 0 && targetRoles.every(r => enemyLockedRoles.has(r));

    // Check if banned champ poses direct mechanical threat to ally's locked champions
    let countersLockedAlly = false;
    let allyCounteredName = '';
    for (const ally of allyLockedAtTurn) {
      const allyCap = getChampionCapabilities(ally.championId);
      // If ally is tank and banned champ has true damage / tank buster
      if (allyCap.utility?.inflatedResistancesTank && (caps.offensive?.hasTrueDamage || caps.offensive?.isOnHitHypercarry)) {
        countersLockedAlly = true;
        allyCounteredName = ally.championId;
        break;
      }
      // If ally has high dash dependency and banned champ has anti-dash
      if (allyCap.mobility?.hasDashes && caps.crowdControl?.createsAntiDashZone) {
        countersLockedAlly = true;
        allyCounteredName = ally.championId;
        break;
      }
      // If ally relies on projectiles and banned champ has projectile wall
      if (allyCap.offensive?.hasMajorProjectileUlt && caps.defensive?.hasProjectileWall) {
        countersLockedAlly = true;
        allyCounteredName = ally.championId;
        break;
      }
    }

    if (onlyTargetsFilledRole) {
      efficiency = 'LOW_IMPACT';
      impactLevel = 'LOW';
      const filledList = Array.from(enemyLockedRoles).join(', ');
      inferredMotivation = `Bloqueo hacia un rol que el rival ya había asegurado (${filledList}), reduciendo la presión sobre sus carriles vacantes.`;
      inferableAtBanTime = `Al Turno ${turnIndex + 1}, el oponente ya tenía fijados sus picks en ${targetRoles.join('/')}; el bloqueo no limitó las dos posiciones restantes que aún debían seleccionar.`;
    } else if (targetsUnfilledRole && countersLockedAlly) {
      efficiency = 'EFFICIENT';
      impactLevel = 'HIGH';
      inferredMotivation = `Target-ban directo al rol pendiente del rival (${enemyUnfilledRoles.join('/')}), protegiendo a ${allyCounteredName} de un counter mecánico severo.`;
      inferableAtBanTime = `Con 3 picks asegurados, este bloqueo cerró una respuesta crítica contra ${allyCounteredName} en los carriles que el enemigo aún no había cubierto.`;
    } else if (targetsUnfilledRole) {
      efficiency = 'EFFICIENT';
      impactLevel = 'HIGH';
      inferredMotivation = `Pinch de rol enfocado en las posiciones pendientes del rival (${enemyUnfilledRoles.join('/')}) para forzar opciones secundarias.`;
      inferableAtBanTime = `Restringe el abanico de selecciones en las líneas vacantes del enemigo antes de la segunda fase de selección.`;
    } else {
      efficiency = 'NEUTRAL';
      impactLevel = 'MEDIUM';
      inferredMotivation = `Bloqueo de arquetipo secundario para limitar sinergias de seguimiento del rival.`;
      inferableAtBanTime = `Bloqueo complementario de sinergias generales basado en los 3 primeros campeones visibles.`;
    }
  }

  // 5. Relevant Alternative Left Open (Finding an unbanned, unpicked peer)
  const bannedRole = roleProf?.primaryRole || 'MID';
  const takenNames = new Set<string>();
  (stateAtBanTime.bluePicks || []).forEach(p => { if (p.championId) takenNames.add(p.championId.toLowerCase()); });
  (stateAtBanTime.redPicks || []).forEach(p => { if (p.championId) takenNames.add(p.championId.toLowerCase()); });
  (stateAtBanTime.blueBans || []).forEach(b => { if (b) takenNames.add(b.toLowerCase()); });
  (stateAtBanTime.redBans || []).forEach(b => { if (b) takenNames.add(b.toLowerCase()); });
  takenNames.add(bannedChampId.toLowerCase());

  const alternative = allChampions.find(c => {
    if (takenNames.has(c.id.toLowerCase()) || takenNames.has(c.name.toLowerCase())) return false;
    const r = getChampionRoleProfile(c.id);
    return r.primaryRole === bannedRole || r.plausibleRoles.includes(bannedRole);
  });
  const relevantAlternativeLeftOpen = alternative ? alternative.name : 'Alternativas de rol estándar';

  // 6. Hindsight Outcome (if final draft is available)
  let hindsightOutcome: string | undefined = undefined;
  if (finalDraftState && finalDraftState.turnIndex >= DRAFT_ORDER.length) {
    const finalEnemyPicks = (enemySide === 'BLUE' ? finalDraftState.bluePicks : finalDraftState.redPicks) || [];
    const enemyDraftedAlt = alternative && finalEnemyPicks.some(p => p.championId?.toLowerCase() === alternative.id.toLowerCase());
    if (enemyDraftedAlt) {
      hindsightOutcome = `El oponente terminó respondiendo con ${alternative?.name}, validando que buscaba ese arquetipo.`;
    } else if (efficiency === 'EFFICIENT') {
      hindsightOutcome = `El rival se vio forzado a recurrir a opciones con menor presión directa sobre tu composición.`;
    } else if (efficiency === 'LOW_IMPACT') {
      hindsightOutcome = `El bloqueo no condicionó las selecciones finales del rival al no presionar sus roles libres.`;
    } else {
      hindsightOutcome = `El draft rival se resolvió dentro de los parámetros esperados sin depender del campeón bloqueado.`;
    }
  }

  return {
    championId: champName,
    turnIndex,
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
