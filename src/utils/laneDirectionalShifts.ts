/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { getChampionCapabilities, ChampionCapabilities } from './championCapabilities';
import { ChampionLaneProfile, LaneRating, EffectiveRangeTier } from './championLaneProfiles';
import { getContextualLaneProfile, type LanePhase } from './contextualLaneProfile';

/** Fase con la que se leen los perfiles durante una evaluación (ver contextualLaneProfile). */
let activePhase: LanePhase = 'EARLY';
/** Peso de la fase media en el valor final: la línea decide la salida, pero los ítems core ya cuentan. */
import type { Role, LaneParticipant, LaneMatchupInput, LaneVerdict, LaneVolatility, LaneValueAnalysis, InteractionFactor, DirectionalShift } from './laneValueTypes';

/**
 * Converts discrete LaneRating to a numeric intensity level (0 to 4).
 * Used STRICTLY as input to causal comparison functions, NEVER summed or averaged.
 */
export function ratingToLevel(rating?: LaneRating): number {
  switch (rating) {
    case 'VERY_HIGH': return 4;
    case 'HIGH': return 3;
    case 'MEDIUM': return 2;
    case 'LOW': return 1;
    case 'NONE':
    default: return 0;
  }
}

/**
 * Converts discrete EffectiveRangeTier to a distance index (0 to 4).
 */
export function rangeTierToLevel(tier?: EffectiveRangeTier): number {
  switch (tier) {
    case 'EXTREME': return 4;
    case 'LONG': return 3;
    case 'MEDIUM': return 2;
    case 'SHORT': return 1;
    case 'MELEE':
    default: return 0;
  }
}


/**
 * Determines whether a champion kit possesses factual disengage or peel mechanisms
 * to physically interrupt or deny approaching melee gap-closers.
 * Evaluated 100% from ChampionCapabilities without hardcoded champion names.
 */
export function hasDisengageOrPeelCapability(cap: ChampionCapabilities | null): boolean {
  if (!cap) return false;
  return Boolean(
    cap.crowdControl.hasDisengagePeel ||
    cap.crowdControl.createsAntiDashZone ||
    cap.crowdControl.hasKnockup ||
    cap.crowdControl.hasWallStun ||
    cap.crowdControl.hasHook ||
    cap.crowdControl.hasSilence ||
    cap.crowdControl.hasGrounding
  );
}

/**
 * Identifies whether a champion possesses forward engage mobility (dash/blink) or hook/pull.
 */
export function hasEngageOrPull(cap: ChampionCapabilities | null): boolean {
  if (!cap) return false;
  return Boolean(
    (cap.mobility.hasDashes && !cap.mobility.hasLinearCharge) ||
    cap.mobility.hasBlinks ||
    cap.crowdControl.hasHook
  );
}

export function hasReliableGapClose(cap: ChampionCapabilities | null, prof: ChampionLaneProfile): boolean {
  if (!cap) return false;
  return Boolean(
    cap.mobility.hasBlinks ||
    (cap.mobility.hasDashes && cap.mobility.dashIntensity === 'HIGH') ||
    cap.crowdControl.hasHook ||
    (cap.isMelee && ratingToLevel(prof.allIn) >= 3 && cap.mobility.hasDashes)
  );
}

export function hasDisengagePeel(cap: ChampionCapabilities | null): boolean {
  if (!cap) return false;
  return Boolean(
    cap.crowdControl.hasDisengagePeel ||
    cap.crowdControl.createsAntiDashZone ||
    cap.crowdControl.hasGrounding
  );
}

export function isPureEnchanterOrSupport(cap: ChampionCapabilities | null, prof: ChampionLaneProfile): boolean {
  if (!cap) return false;
  if (cap.utility.requiresAttachedHost) return true;
  if (cap.mobility.requiresAllyTarget && !cap.mobility.hasBlinks) return true;

  const hasAutonomousDPS = Boolean(
    cap.offensive.isAutoAttackReliant ||
    cap.offensive.hasPercentMaxHp ||
    cap.offensive.hasTrueDamage ||
    cap.offensive.isOnHitHypercarry
  );
  const hasWaveContestation = prof.waveclear === 'MEDIUM' || prof.waveclear === 'HIGH' || prof.waveclear === 'VERY_HIGH';
  const hasSoloBurst = prof.earlyPower === 'HIGH' || prof.earlyPower === 'VERY_HIGH';

  if (hasAutonomousDPS || hasWaveContestation || hasSoloBurst) {
    return false;
  }

  return Boolean(
    cap.utility.hasEnchanterSteroid ||
    cap.utility.inflatedResistancesTank ||
    cap.crowdControl.hasHook ||
    (cap.crowdControl.hasKnockup && prof.resourceDependence !== 'NONE') ||
    cap.defensive.hasAllyRescue
  );
}

// -----------------------------------------------------------------------------
// DIRECTIONAL EVALUATION FUNCTIONS (Compute A's directional edge over B)
// -----------------------------------------------------------------------------

export function getDirectionalRangeShift(
  aProf: ChampionLaneProfile,
  aCap: ChampionCapabilities | null,
  bProf: ChampionLaneProfile,
  bCap: ChampionCapabilities | null
): DirectionalShift {
  let shift = 0;
  let adv: string | undefined;
  let disadv: string | undefined;

  const aRange = rangeTierToLevel(aProf.effectiveRange);
  const bRange = rangeTierToLevel(bProf.effectiveRange);

  // 1. Ranged vs Melee interaction
  if (aCap?.utility.requiresAttachedHost) {
    return { shift: 0 };
  }
  if (bCap?.utility.requiresAttachedHost) {
    shift += rangeTierToLevel(aProf.effectiveRange) * 3.0 + 8.0;
    adv = `${aProf.championId} tiene control absoluto del espaciado y el posicionamiento porque ${bProf.championId} carece de un aliado al que acoplarse.`;
    return { shift, advantage: adv };
  }

  if (aRange > 0 && bRange === 0) {
    const rangeDelta = aRange;
    const bHasGapClose = hasReliableGapClose(bCap, bProf);
    const aHasPeel = hasDisengagePeel(aCap);
    const bIsUntargetableOrBlinker = Boolean((bCap?.defensive.hasInvulnerability || bCap?.mobility.hasBlinks) && (ratingToLevel(bProf.allIn) >= 3 || ratingToLevel(bProf.earlyPower) >= 3));

    if (bIsUntargetableOrBlinker && aCap?.utility.lowMobilitySquishy) {
      // Untargetable / blinking burst assassins bypass ranged spacing
      shift -= 2.5;
      disadv = `El gap-close y la intargetabilidad de ${bProf.championId} superan el espaciado de ${aProf.championId} y amenazan con un burst letal.`;
    } else if (bHasGapClose && aHasPeel) {
      // Ranged with peel shuts down melee gap-close (e.g. Quinn vs Renekton)
      shift += rangeDelta * 3.0 + 4.5;
      const peelTool = aCap?.crowdControl.hasGrounding ? 'su anclaje (grounding)' : aCap?.crowdControl.createsAntiDashZone ? 'su zona anti-dash' : null;
      adv = peelTool
        ? `${aProf.championId} corta el gap-close de ${bProf.championId} con ${peelTool}, que cancela la entrada antes de llegar a rango melee.`
        : `${aProf.championId} gana espaciado genérico por rango frente al gap-close de ${bProf.championId} (sin herramienta específica de desenganche).`;
    } else if (bHasGapClose && !aHasPeel) {
      // Melee has gap-close on vulnerable ranged
      const bKillThreat = ratingToLevel(bProf.allIn) >= 3 && ratingToLevel(bProf.earlyPower) >= 2 && ratingToLevel(bProf.earlyPower) >= ratingToLevel(aProf.earlyPower);
      if (bKillThreat) {
        shift -= 5.5;
        disadv = `El alcance de iniciación de ${bProf.championId} cubre el rango de ataque de ${aProf.championId} y convierte el espaciado en ángulos de all-in letales.`;
      } else {
        shift += rangeDelta * 1.5 + 1.0;
        adv = `${aProf.championId} mantiene superioridad de rango y castiga el alcance de iniciación temprano débil de ${bProf.championId}.`;
      }
    } else {
      // Melee lacks gap-close: uncontested kiting
      const bHasRangedTools = bProf.effectiveRange !== 'MELEE' || ratingToLevel(bProf.poke) >= 3 || Boolean(bCap?.mobility.hasBlinks);
      if (bHasRangedTools) {
        shift += 3.0;
        adv = `${aProf.championId} tiene prioridad de rango de ataque frente al espaciado basado en habilidades de ${bProf.championId}.`;
      } else {
        shift += rangeDelta * 3.0 + 5.0;
        adv = `${aProf.championId} tiene una gran ventaja de espaciado contra un rival cuerpo a cuerpo inmóvil y gana los intercambios en cada súbdito.`;
      }
    }
  } else if (aRange > 0 && bRange > 0 && aRange !== bRange) {
    // Ranged vs Ranged tier disparity
    const rangeDelta = aRange - bRange;
    shift += rangeDelta * 2.0;
    if (rangeDelta > 0) {
      adv = `${aProf.championId} tiene ventaja de nivel de rango (habilidades y ataque) sobre ${bProf.championId}.`;
    } else {
      disadv = `${bProf.championId} tiene ventaja de nivel de rango (habilidades y ataque) sobre ${aProf.championId}.`;
    }
  } else if (aRange === bRange && aCap && bCap) {
    // Same tier: check attack range delta
    const attackDelta = aCap.attackRange - bCap.attackRange;
    if (!aCap.isMelee && !bCap.isMelee && Math.abs(attackDelta) >= 25) {
      const rShift = attackDelta >= 100 ? 3.0 : (attackDelta >= 50 ? 2.0 : 1.0);
      shift += attackDelta > 0 ? rShift : -rShift;
      if (attackDelta > 0) adv = `${aProf.championId} tiene ventaja de rango de ataque (${aCap.attackRange} vs ${bCap.attackRange}) y puede hostigar con autoataques.`;
    } else if (aCap.isMelee && bCap.isMelee && Math.abs(attackDelta) >= 25) {
      const bHasGapClose = (bCap.mobility.hasDashes || bCap.mobility.hasBlinks) && (bCap.crowdControl.hasPointAndClickCC || bCap.crowdControl.hasKnockup || bCap.offensive.isAutoAttackReliant);
      if (!(attackDelta > 0 && bHasGapClose)) {
        const mShift = attackDelta >= 75 ? 2.0 : (attackDelta >= 50 ? 1.4 : 1.0);
        shift += attackDelta > 0 ? mShift : -mShift;
        if (attackDelta > 0) adv = `${aProf.championId} tiene ventaja de alcance cuerpo a cuerpo (${aCap.attackRange} vs ${bCap.attackRange}) y pega primero en los intercambios cortos.`;
      }
    }
  }

  return { shift, advantage: adv, disadvantage: disadv };
}

export function getDirectionalPokeShift(
  aProf: ChampionLaneProfile,
  aCap: ChampionCapabilities | null,
  bProf: ChampionLaneProfile,
  bCap: ChampionCapabilities | null
): DirectionalShift {
  let shift = 0;
  let adv: string | undefined;
  let disadv: string | undefined;

  const aPoke = ratingToLevel(aProf.poke);
  const bSustain = ratingToLevel(bProf.laneSustain) + (ratingToLevel(bProf.laneNeutralization) >= 3 ? 1 : 0);
  const aRange = rangeTierToLevel(aProf.effectiveRange);
  const bRange = rangeTierToLevel(bProf.effectiveRange);

  if (aCap?.utility.requiresAttachedHost) {
    return { shift: 0 };
  }
  if (bCap?.utility.requiresAttachedHost) {
    shift += 6.0;
    adv = `El poke de ${aProf.championId} impacta sin oposición contra la posición aislada y vulnerable de ${bProf.championId}.`;
    return { shift, advantage: adv };
  }

  const aIsSupport = isPureEnchanterOrSupport(aCap, aProf);
  const bIsSupport = isPureEnchanterOrSupport(bCap, bProf);

  const bIsUntargetableAssassin = Boolean(bCap?.defensive.hasInvulnerability && (ratingToLevel(bProf.allIn) >= 3 || ratingToLevel(bProf.earlyPower) >= 3));
  const aCanPokeSafely = aPoke >= 3 && (aRange >= bRange || aRange >= 2) && !bIsUntargetableAssassin && !(aIsSupport && !bIsSupport);
  const bHasAllInCounter = ratingToLevel(bProf.allIn) >= 3 && (bCap?.mobility.hasDashes || bCap?.mobility.hasBlinks) && !hasDisengagePeel(aCap);

  if (aCanPokeSafely) {
    if (bSustain <= 1) {
      if (bHasAllInCounter) {
        shift += 3.5;
        adv = `${aProf.championId} puede desgastar a ${bProf.championId} de forma constante, pero debe mantener el espaciado ante amenazas de all-in.`;
      } else {
        shift += 6.0;
        adv = `El poke de ${aProf.championId} quita bastante vida a ${bProf.championId}, que no tiene sustain innato para absorber daño continuo.`;
      }
    } else if (bSustain >= 3) {
      shift += bHasAllInCounter ? -1.5 : 2.0;
      if (!bHasAllInCounter) {
        adv = `${aProf.championId} desgasta de forma constante el alto sustain de ${bProf.championId} y mantiene la prioridad de línea.`;
      }
    } else {
      shift += bHasAllInCounter ? 1.5 : 3.0;
      adv = `El poke de ${aProf.championId} va desgastando poco a poco la vida de ${bProf.championId}.`;
    }
  }

  // Innate sustain attrition in prolonged laning
  const aSustain = ratingToLevel(aProf.laneSustain) + (ratingToLevel(aProf.laneNeutralization) >= 3 ? 1 : 0);
  const sustainDiff = aSustain - bSustain;
  const bHasBurst = ratingToLevel(bProf.earlyPower) >= 3 && ratingToLevel(bProf.allIn) >= 3;

  if (sustainDiff >= 2 && !bHasBurst) {
    shift += 3.0;
    adv = adv || `El sustain innato superior de ${aProf.championId} le permite recuperar vida entre intercambios y ganar el desgaste contra ${bProf.championId}.`;
  }

  return { shift, advantage: adv, disadvantage: disadv };
}

export function getDirectionalAllInShift(
  aProf: ChampionLaneProfile,
  aCap: ChampionCapabilities | null,
  bProf: ChampionLaneProfile,
  bCap: ChampionCapabilities | null,
  isSoloLane = true
): DirectionalShift {
  let shift = 0;
  const advs: string[] = [];
  const disadvs: string[] = [];

  const aIsSupport = isPureEnchanterOrSupport(aCap, aProf);
  const bIsSupport = isPureEnchanterOrSupport(bCap, bProf);

  // 1. Projectile Wall vs Projectile kits
  const bReliesOnProjectiles = bCap?.offensive.hasMajorProjectileUlt || (bProf.effectiveRange !== 'MELEE' && !bCap?.offensive.isAutoAttackReliant);
  if (aCap?.defensive.hasProjectileWall && bReliesOnProjectiles) {
    shift += 4.5;
    advs.push(`El muro de proyectiles de ${aProf.championId} bloquea las habilidades principales y el daño a distancia de ${bProf.championId}.`);
  }

  // 2. Spell Shield vs Decisive Single Spell
  const bHasDecisiveSpell = Boolean(bCap?.crowdControl.hasHook || bCap?.crowdControl.hasKnockup || bCap?.crowdControl.hasSuppression);
  if (aCap?.defensive.hasSpellShield && bHasDecisiveSpell) {
    shift += 3.5;
    advs.push(`El escudo de hechizos de ${aProf.championId} absorbe la iniciación o el control principal de ${bProf.championId}.`);
  }

  // 3. Basic Attack Immunity vs Autoattack-Reliant Champions
  if (aCap?.defensive.hasBasicAttackImmunity && bCap?.offensive.isAutoAttackReliant) {
    shift += 7.0;
    advs.push(`La inmunidad a ataques básicos de ${aProf.championId} anula el daño por autoataques y los intercambios on-hit de ${bProf.championId}.`);
  }

  // 4. Disengage Peel vs Melee Dash Initiation (e.g. Quinn E vs Renekton E)
  if (aCap && bCap) {
    if (!aCap.isMelee && bCap.isMelee && aCap.crowdControl.hasDisengagePeel && (bCap.mobility.hasDashes || bCap.mobility.hasLinearCharge) && !bCap.defensive.hasInvulnerability) {
      shift += 4.5;
      advs.push(`El desenganche dirigido de ${aProf.championId} cancela la entrada con salto cuerpo a cuerpo de ${bProf.championId} y le niega el all-in.`);
    }
  }

  // 5. Point-and-Click CC vs High-Mobility Dashes (only if reachable!)
  const aCanReachBWithPointAndClick = !(aCap?.isMelee && bCap && !bCap.isMelee && bCap.crowdControl.hasDisengagePeel);
  if (aCap?.crowdControl.hasPointAndClickCC && bCap?.mobility.dashIntensity === 'HIGH' && aCanReachBWithPointAndClick) {
    shift += 3.0;
    advs.push(`El control dirigido (point-and-click) de ${aProf.championId} fija la movilidad evasiva de ${bProf.championId}.`);
  }

  // 6. Suppression (Warwick R, Malzahar R)
  if (aCap?.crowdControl.hasSuppression && !bCap?.defensive.hasCCImmunity) {
    shift += 3.0;
    advs.push(`La supresión de ${aProf.championId} inmoviliza a ${bProf.championId} y esquiva la purga estándar.`);
  }

  // 7. Temporary Damage Immunity / Parry Frames (Fizz E, Vladimir W, Fiora W, Kayle R)
  if (aCap?.defensive.hasInvulnerability) {
    const isMageMatchup = bCap?.utility.lowMobilitySquishy && bProf.cooldownDependence === 'HIGH';
    const invulnShift = isMageMatchup ? 4.5 : 2.5;
    shift += invulnShift;
    advs.push(`${aProf.championId} tiene ventanas de inmunidad o parry que absorben el burst y esquivan habilidades decisivas.`);
  }

  // 8. Recurring Passive Shield (Camille, Malphite, Yasuo, Sett)
  if (aCap?.defensive.hasPassiveShield && !bCap?.offensive.hasShieldBreak) {
    shift += 2.0;
    advs.push(`El escudo pasivo recurrente de ${aProf.championId} absorbe daño y le da vida efectiva gratis en intercambios cortos.`);
  }

  // 9. Grounding CC vs Mobility
  const bIsMobile = Boolean(bCap?.mobility.hasDashes || bCap?.mobility.hasBlinks);
  if (aCap?.crowdControl.hasGrounding && bIsMobile) {
    shift += 3.5;
    advs.push(`La zona de anclaje de ${aProf.championId} desactiva los saltos y destellos de ${bProf.championId}.`);
  }

  // 10. Hook Mechanics
  const bIsMeleeCombatant = bCap?.isMelee && (ratingToLevel(bProf.earlyPower) >= 2 || ratingToLevel(bProf.allIn) >= 2 || bCap?.offensive.isAutoAttackReliant);
  if (aCap?.crowdControl.hasHook) {
    if (isSoloLane && bIsMeleeCombatant) {
      shift -= 2.5;
      disadvs.push(`El gancho de ${aProf.championId} arrastra a ${bProf.championId} a rango cuerpo a cuerpo letal, lo que perjudica a ${aProf.championId} en el 1v1.`);
    } else {
      shift += 2.0;
      advs.push(`${aProf.championId} tiene un gancho para forzar intercambios agresivos.`);
    }
  }

  // 11. Channeled Ultimate Interruption (Level 6 Interaction)
  // Only applies to genuine combat channeled ultimates
  const aHasHardCC = Boolean(aCap?.crowdControl.hasKnockup || aCap?.crowdControl.hasSilence || aCap?.crowdControl.hasChannelInterrupt || aCap?.crowdControl.hasSuppression || aCap?.crowdControl.hasHook || aCap?.crowdControl.hasPointAndClickCC);
  if (bCap?.offensive.isChanneledUlt && aHasHardCC) {
    const isPureDefensiveChannel = Boolean(bCap?.offensive.isDefensiveChannelUlt);
    const ultShift = isPureDefensiveChannel ? 0.8 : 1.8;
    shift += ultShift;
    advs.push(`${aProf.championId} tiene control fiable para interrumpir la definitiva canalizada de ${bProf.championId} desde nivel 6.`);
  }

  // 12. Percentage Max HP / True Damage vs high HP or tank sustain
  const aHpShred = Boolean((aCap?.offensive.hasPercentMaxHp || aCap?.offensive.hasTrueDamage) && (bProf.laneSustain === 'HIGH' || bProf.laneSustain === 'VERY_HIGH' || bCap?.utility.inflatedResistancesTank));
  if (aHpShred) {
    shift += 2.5;
    advs.push(`El daño porcentual a vida máxima o daño verdadero de ${aProf.championId} atraviesa la durabilidad de ${bProf.championId}.`);
  }

  // 13. Solo Combatant vs Non-Autonomous Support Dueling Power
  const aEffectivePower = (isSoloLane && aIsSupport) ? 1 : ratingToLevel(aProf.earlyPower);
  const bEffectivePower = (isSoloLane && bIsSupport) ? 1 : ratingToLevel(bProf.earlyPower);
  const powerDelta = aEffectivePower - bEffectivePower;
  if (powerDelta > 0) {
    shift += powerDelta * 1.8;
    advs.push(`${aProf.championId} tiene más poder bruto temprano en duelos directos (stat-check).`);
  }

  return { shift, advantage: advs.join(' '), disadvantage: disadvs.join(' ') };
}

export function getDirectionalWaveShift(
  aProf: ChampionLaneProfile,
  aCap: ChampionCapabilities | null,
  bProf: ChampionLaneProfile,
  bCap: ChampionCapabilities | null
): DirectionalShift {
  let shift = 0;
  let adv: string | undefined;
  let disadv: string | undefined;

  const aWave = ratingToLevel(aProf.waveclear);
  const bWave = ratingToLevel(bProf.waveclear);
  const aRange = rangeTierToLevel(aProf.effectiveRange);
  const bRange = rangeTierToLevel(bProf.effectiveRange);

  const waveDelta = aWave - bWave;
  if (waveDelta >= 2) {
    const bHasHarass = (ratingToLevel(bProf.poke) >= 2 || ratingToLevel(bProf.earlyPower) >= 2) && bRange >= 2;
    if (aRange === 0 && bRange > 0 && bHasHarass) {
      shift += 2.0;
      adv = `${aProf.championId} tiene limpieza de oleadas, pero debe respetar el hostigamiento a distancia de ${bProf.championId} al acercarse a los súbditos.`;
    } else {
      shift += 5.5;
      adv = `${aProf.championId} domina la limpieza de oleadas y la prioridad de empuje, marcando el ritmo de la línea y las rotaciones al río.`;
    }
  } else if (waveDelta === 1) {
    shift += 2.0;
    adv = `${aProf.championId} tiene una leve ventaja de limpieza de oleadas, con picos de nivel y empuje más rápidos.`;
  }

  const priorityDelta = ratingToLevel(aProf.lanePriority) - ratingToLevel(bProf.lanePriority);
  if (priorityDelta >= 2) {
    shift += 1.8;
    adv = (adv ? adv + ' ' : '') + `${aProf.championId} logra mejor prioridad de línea para las escaramuzas tempranas en el río y la jungla.`;
  }

  return { shift, advantage: adv, disadvantage: disadv };
}

export function getDirectionalViabilityShift(
  aProf: ChampionLaneProfile,
  aCap: ChampionCapabilities | null,
  bProf: ChampionLaneProfile,
  bCap: ChampionCapabilities | null,
  isSoloLane = true
): DirectionalShift {
  if (!isSoloLane) return { shift: 0 };

  let shift = 0;
  let adv: string | undefined;
  let disadv: string | undefined;

  const aIsSupport = isPureEnchanterOrSupport(aCap, aProf);
  const bIsSupport = isPureEnchanterOrSupport(bCap, bProf);

  // Attached host dependency (Yuumi)
  if (aCap?.utility.requiresAttachedHost && !bCap?.utility.requiresAttachedHost) {
    shift -= 14.0;
    disadv = `El kit de ${aProf.championId} depende de un aliado al que acoplarse, por lo que no funciona en una línea en solitario.`;
  } else if (!aCap?.utility.requiresAttachedHost && bCap?.utility.requiresAttachedHost) {
    shift += 14.0;
    adv = `${aProf.championId} aprovecha que ${bProf.championId} depende de un aliado y controla cada oleada e intercambio en solitario.`;
  }

  // Pure Support facing a Solo Combatant
  if (aIsSupport && !bIsSupport) {
    const bHasSustainOrFarming = ratingToLevel(bProf.laneSustain) >= 3 || ratingToLevel(bProf.laneNeutralization) >= 3 || bCap?.offensive.isAutoAttackReliant;
    if (bHasSustainOrFarming) {
      shift -= 10.5;
      disadv = `${aProf.championId} no tiene daño ni limpieza de oleadas autónomos para disputar a ${bProf.championId}, que farmea sin oposición, se sostiene en los intercambios y puede congelar la línea.`;
    } else {
      shift -= 8.5;
      disadv = `${aProf.championId} no puede pelear en solitario y no logra disputar las oleadas contra el perfil de combate de ${bProf.championId}.`;
    }
  } else if (!aIsSupport && bIsSupport) {
    const aHasSustainOrFarming = ratingToLevel(aProf.laneSustain) >= 3 || ratingToLevel(aProf.laneNeutralization) >= 3 || aCap?.offensive.isAutoAttackReliant;
    if (aHasSustainOrFarming) {
      shift += 10.5;
      adv = `${aProf.championId} farmea sin oposición y controla la oleada contra el perfil no combatiente de ${bProf.championId}, sosteniéndose en los intercambios.`;
    } else {
      shift += 8.5;
      adv = `${aProf.championId} domina la oleada y los intercambios porque ${bProf.championId} no puede pelear en solitario.`;
    }
  }

  // Zero waveclear freeze penalty
  if (aProf.waveclear === 'NONE' && bProf.waveclear !== 'NONE') {
    shift -= 6.0;
    disadv = (disadv ? disadv + ' ' : '') + `${bProf.championId} puede congelar la oleada de forma permanente porque ${aProf.championId} no tiene limpieza de oleadas.`;
  } else if (bProf.waveclear === 'NONE' && aProf.waveclear !== 'NONE') {
    shift += 6.0;
    adv = (adv ? adv + ' ' : '') + `${aProf.championId} puede congelar la oleada a voluntad y dejar a ${bProf.championId} sin oro ni experiencia de súbditos.`;
  }

  return { shift, advantage: adv, disadvantage: disadv };
}

