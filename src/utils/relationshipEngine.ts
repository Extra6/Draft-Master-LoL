/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { Champion, type Role } from '../types';
import { evaluateDynamicKitRelation, evaluateAllDynamicKitRelations } from './dynamicKitAnalysis';
import { getChampionCapabilities } from './championCapabilities';
import { getChampionLaneProfile } from './championLaneProfiles';
import { getAbilityEffectProfile } from './abilityEffectProfiles';
import { getChampRoles } from './championRoles';

export type RelationCategory = 'MATCHUP' | 'SYNERGY' | 'THREAT' | 'WIN_CONDITION' | 'NONE';

export interface RelationDetails {
  type: 'SYNERGY' | 'COUNTER' | 'NONE';
  category: RelationCategory;
  intensity: number; // 1-5
  description: string;
  advantagedChampId?: string; // Champion ID holding the edge for MATCHUP and THREAT
  secondaryRelations?: RelationDetails[];
}

export interface RelationContext {
  relationshipType?: 'ALLY' | 'ENEMY' | 'AUTO';
  roleA?: string;
  roleB?: string;
  sideA?: 'BLUE' | 'RED';
  sideB?: 'BLUE' | 'RED';
}

export function areSameLane(roleA?: string, roleB?: string): boolean {
  if (!roleA || !roleB) return false;
  const rA = roleA.toUpperCase();
  const rB = roleB.toUpperCase();
  if (rA === rB) return true;
  // Shared bot lane
  if ((rA === 'ADC' || rA === 'SUPPORT' || rA === 'BOT') && (rB === 'ADC' || rB === 'SUPPORT' || rB === 'BOT')) {
    return true;
  }
  return false;
}

/**
 * Evaluates whether two champions directly contest the same lane/role combat space.
 * Distinguishes direct lane MATCHUPs from cross-lane / macro strategic THREATs.
 */
export function isDirectLaneCombat(
  champA: Champion,
  champB: Champion,
  context?: RelationContext | 'ALLY' | 'ENEMY'
): boolean {
  if (typeof context === 'object' && context.roleA && context.roleB) {
    return areSameLane(context.roleA, context.roleB);
  }

  // Fallback to competitive champion roles if explicit roles are not specified
  const rolesA = getChampRoles(champA);
  const rolesB = getChampRoles(champB);

  // Check if they share any common competitive role (e.g. both TOP, both MID)
  const sharedRole = rolesA.some(r => rolesB.includes(r));
  if (sharedRole) return true;

  // Check if one is ADC/BOT and the other is SUPPORT (direct 2v2 bot lane contest)
  const isBotA = rolesA.includes('ADC') || rolesA.includes('SUPPORT');
  const isBotB = rolesB.includes('ADC') || rolesB.includes('SUPPORT');
  if (isBotA && isBotB) return true;

  return false;
}

export type TacticalRating = 'NONE' | 'LOW' | 'MEDIUM' | 'HIGH';

export interface ChampionTacticalProfile {
  frontline: TacticalRating;
  engage: TacticalRating;
}

/**
 * Evaluates whether a champion possesses general side-lane wave-management, farming, or holding capability.
 * Distinct from being a dedicated 1v1 duelist or split-push win condition.
 */
export function hasSideLaneCapability(champId: string): boolean {
  const cap = getChampionCapabilities(champId);
  const lane = getChampionLaneProfile(champId);
  if (!cap || !lane) return false;
  if (cap.utility?.inflatedResistancesTank) return false;

  const isHighOrVeryHigh = lane.sideLanePressure === 'HIGH' || lane.sideLanePressure === 'VERY_HIGH';
  const isScaling = lane.scaling === 'HIGH' || lane.scaling === 'VERY_HIGH' || lane.latePower === 'HIGH' || lane.latePower === 'VERY_HIGH';

  return isHighOrVeryHigh && isScaling;
}

/**
 * Evaluates 1v1 dueling prowess in isolated combat.
 */
export function has1v1DuelingCapability(champId: string): boolean {
  const cap = getChampionCapabilities(champId);
  const lane = getChampionLaneProfile(champId);
  if (!cap || !lane) return false;
  if (cap.utility?.inflatedResistancesTank) return false;

  const hasDuelingSteroid = Boolean(
    cap.offensive?.hasTrueDamage ||
    cap.offensive?.hasPercentMaxHp ||
    cap.offensive?.isOnHitHypercarry ||
    cap.offensive?.hasResistanceSteal ||
    cap.defensive?.hasBasicAttackImmunity ||
    cap.defensive?.hasDeathPrevention
  );

  return hasDuelingSteroid && (lane.allIn === 'HIGH' || lane.allIn === 'VERY_HIGH');
}

/**
 * Evaluates whether a champion provides rapid structural / turret demolition threat.
 */
export function hasStructurePressure(champId: string): boolean {
  const cap = getChampionCapabilities(champId);
  const lane = getChampionLaneProfile(champId);
  if (!cap || !lane) return false;
  if (cap.utility?.inflatedResistancesTank) return false;

  // Structural siege requires high auto-attack reliance or terrain/pet summons combined with high side pressure
  const isMeleeStructureShredder = cap.isMelee && cap.offensive?.isAutoAttackReliant && (lane.sideLanePressure === 'HIGH' || lane.sideLanePressure === 'VERY_HIGH');
  const hasStructureSummons = Boolean(cap.utility?.createsTerrain);
  const hasIsolatedLethality = Boolean(lane.sideLanePressure === 'VERY_HIGH' && (cap.offensive?.hasTrueDamage || cap.offensive?.hasPercentMaxHp));

  return isMeleeStructureShredder || hasStructureSummons || hasIsolatedLethality;
}

/**
 * Evaluates whether a champion is a dedicated committed side-lane split pusher.
 * Strictly separates dedicated split-push win conditions from general side-lane dueling,
 * waveclear farming, or scaling (e.g. separates Fiora/Jax/Camille from Yasuo/Kai'Sa/Yone).
 * Derived from factual lane profiles and kit capabilities without hardcoded champion arrays.
 */
export function isGeneralizedSplitPusher(champId: string): boolean {
  const cap = getChampionCapabilities(champId);
  const lane = getChampionLaneProfile(champId);
  if (!cap || !lane) return false;

  // Pure tanks with inflated resistances are teamfight vanguards/wardens, not committed split pushers
  if (cap.utility?.inflatedResistancesTank) return false;

  // Primary ranged marksmen / bot carries are teamfight backline anchors, not dedicated split pushers
  if (!cap.isMelee) return false;

  // Must have VERY_HIGH side lane pressure, or HIGH with dedicated anti-collapse/duel survival mechanics
  const isVeryHighSide = lane.sideLanePressure === 'VERY_HIGH';
  const isHighSide = lane.sideLanePressure === 'HIGH';
  if (!isVeryHighSide && !isHighSide) return false;

  // Must scale well into mid/late game to threaten towers/duels independently
  const isScaling = lane.scaling === 'HIGH' || lane.scaling === 'VERY_HIGH' || lane.latePower === 'HIGH' || lane.latePower === 'VERY_HIGH';
  if (!isScaling) return false;

  // Must have structure pressure
  if (!hasStructurePressure(champId)) return false;

  // Dedicated split pushers require structural turret threat and isolated duel/collapse survival:
  // - Defensive unconstrained immunity/death prevention (Jax E, Tryndamere R, Fiora W)
  // - Massive single-target true damage / %maxHP shred against towers/tanks in high isolation (Camille Q, Fiora passive, Gwen)
  // - Terrain / pet structure siege (Yorick, Trundle)
  const hasDedicatedSplitPusherMechanics = Boolean(
    cap.defensive?.hasBasicAttackImmunity ||
    cap.defensive?.hasDeathPrevention ||
    cap.utility?.createsTerrain ||
    (isVeryHighSide && (cap.offensive?.hasTrueDamage || cap.offensive?.hasPercentMaxHp))
  );

  if (isVeryHighSide && hasDedicatedSplitPusherMechanics) return true;
  if (isHighSide && (cap.defensive?.hasBasicAttackImmunity || cap.defensive?.hasDeathPrevention || cap.utility?.createsTerrain)) return true;

  return false;
}

export const isSplitPushViableChampion = isGeneralizedSplitPusher;

/**
 * Generalized evaluator for dedicated peelers and protectors.
 * Requires concrete evidence of ally-directed protection, rescue, or defensive space control.
 * Strictly separates self-peel (Vayne), selfish barriers (Yasuo Wind Wall), and aggressive engage (Malphite).
 */
export function isPeelerChampion(champId: string): boolean {
  const caps = getChampionCapabilities(champId);
  if (!caps) return false;

  // Primary carries use self-peel, not ally peel
  const isPrimaryCarry = Boolean(
    caps.offensive?.isOnHitHypercarry ||
    (!caps.isMelee && caps.offensive?.isAutoAttackReliant && caps.attackRange >= 525 && !caps.utility?.hasEnchanterSteroid)
  );
  if (isPrimaryCarry) return false;

  // Melee skirmishers / assassins / duelists are not peelers
  const isSelfishSkirmisherOrAssassin = Boolean(
    caps.isMelee && !caps.utility?.inflatedResistancesTank && !caps.utility?.hasEnchanterSteroid && !caps.defensive?.hasAllyRescue
  );
  if (isSelfishSkirmisherOrAssassin) return false;

  const hasAllyRescue = Boolean(caps.defensive?.hasAllyRescue);
  const hasEnchanterSteroid = Boolean(caps.utility?.hasEnchanterSteroid);
  const hasAntiDashZone = Boolean(caps.crowdControl?.createsAntiDashZone);
  const hasProtectiveInvulnerability = Boolean(caps.defensive?.hasInvulnerability && caps.utility?.inflatedResistancesTank);
  const hasProtectiveInterception = Boolean(caps.defensive?.hasProjectileWall && caps.utility?.inflatedResistancesTank);
  const hasDedicatedDisengage = Boolean(
    caps.crowdControl?.hasDisengagePeel && (caps.utility?.inflatedResistancesTank || !caps.isMelee)
  );

  return hasAllyRescue || hasEnchanterSteroid || hasAntiDashZone || hasProtectiveInvulnerability || hasProtectiveInterception || hasDedicatedDisengage;
}

export function getChampionTacticalProfile(champId: string): ChampionTacticalProfile {
  const caps = getChampionCapabilities(champId);
  const lane = getChampionLaneProfile(champId);
  if (!caps) return { frontline: 'NONE', engage: 'NONE' };

  let frontline: TacticalRating = 'NONE';
  let engage: TacticalRating = 'NONE';

  const isTank = Boolean(caps.utility?.inflatedResistancesTank);
  const isMelee = Boolean(caps.isMelee);
  const isLowMobilitySquishy = Boolean(caps.utility?.lowMobilitySquishy);

  // Frontline:
  // Pure tanks with inflated resistances: HIGH
  // Durable melee bruisers / juggernauts with sustain / shields / damage mitigation: MEDIUM
  // Fragile melee assassins / skirmishers: LOW
  // Ranged backline / squishies: NONE
  if (isTank) {
    frontline = 'HIGH';
  } else if (!isMelee) {
    frontline = 'NONE';
  } else {
    const hasDurableMechanic = Boolean(
      caps.defensive?.hasPassiveShield ||
      caps.defensive?.hasCCImmunity ||
      caps.defensive?.hasBasicAttackImmunity ||
      caps.defensive?.hasDeathPrevention ||
      caps.offensive?.hasResistanceSteal ||
      (lane && (lane.laneSustain === 'HIGH' || lane.laneSustain === 'VERY_HIGH'))
    );

    const isFragileCarryOrAssassin = Boolean(
      caps.offensive?.isOnHitHypercarry ||
      caps.utility?.hasStealth ||
      caps.mobility?.hasBlinks ||
      (caps.mobility?.dashIntensity === 'HIGH' && !caps.defensive?.hasPassiveShield && !caps.defensive?.hasCCImmunity && (lane?.laneSustain !== 'HIGH' && lane?.laneSustain !== 'VERY_HIGH')) ||
      caps.utility?.lowMobilitySquishy
    );

    if (isFragileCarryOrAssassin) {
      frontline = 'LOW';
    } else if (hasDurableMechanic) {
      frontline = 'MEDIUM';
    } else {
      frontline = 'LOW';
    }
  }

  // Engage:
  // HIGH: Dedicated AoE initiators or Hook champions on frontline/tanks, or linear charging tanks
  // MEDIUM: Secondary divers / skirmishers with mobility/CC, OR ranged champions with major projectile initiation ultimates containing hard CC (e.g. Ashe R)
  // LOW: Defensive / disruptive tanks that lack AoE hard engage, or melee gap closers
  // NONE: No engage tools, or ranged carries with escape/kiting dashes (Caitlyn, Lucian, Vayne)
  const abilityProfile = getAbilityEffectProfile(champId);
  const hasRangedHardCCUlt = Boolean(
    abilityProfile?.appliesStates?.some(s =>
      (s.state === 'STUN' || s.state === 'SUPPRESSION' || s.state === 'KNOCKUP' || s.state === 'SLEEP') &&
      s.abilityKey === 'R'
    )
  );

  const hasAoEInit = Boolean(caps.offensive?.hasAOEInitiation);
  const hasHook = Boolean(caps.crowdControl?.hasHook);
  const hasCharge = Boolean(caps.mobility?.hasLinearCharge);
  const hasDashes = Boolean(caps.mobility?.hasDashes);
  const hasMajorProjUlt = Boolean(caps.offensive?.hasMajorProjectileUlt);
  const hasHardCC = Boolean(
    caps.crowdControl?.hasKnockup ||
    caps.crowdControl?.hasSuppression ||
    caps.crowdControl?.hasPointAndClickCC ||
    hasRangedHardCCUlt
  );

  const hasAoEEngage = hasAoEInit && (hasHardCC || Boolean(caps.crowdControl?.hasPerimeterStun) || isTank);

  if (hasAoEEngage || (hasHook && (isMelee || isTank))) {
    engage = 'HIGH';
  } else if (hasCharge && isMelee) {
    engage = 'HIGH';
  } else if (!isMelee && hasMajorProjUlt && (hasHardCC || hasRangedHardCCUlt)) {
    engage = 'MEDIUM';
  } else if (isMelee && hasDashes && hasHardCC) {
    engage = 'MEDIUM';
  } else if (isTank) {
    engage = 'LOW';
  } else if ((isMelee && hasDashes) || (hasMajorProjUlt && hasAoEInit)) {
    engage = 'LOW';
  } else {
    engage = 'NONE';
  }

  return { frontline, engage };
}

export interface WinConditionDefinition {
  side: 'BLUE' | 'RED';
  title: string;
  description: string;
  keyChampions: string[];
}

/**
 * Evaluates ALL valid mechanical interactions and synergies between two champions.
 * Sanitizes according to alignment and lane context, returning them sorted by priority.
 */
export function evaluateChampionRelations(
  champA: Champion,
  champB: Champion,
  context?: RelationContext | 'ALLY' | 'ENEMY'
): RelationDetails[] {
  if (!champA || !champB || champA.id === champB.id) {
    return [];
  }

  const relType: 'ALLY' | 'ENEMY' | 'AUTO' = typeof context === 'string'
    ? context
    : (context?.relationshipType || (context?.sideA && context?.sideB ? (context.sideA === context.sideB ? 'ALLY' : 'ENEMY') : 'AUTO'));

  const roleA = typeof context === 'object' ? context.roleA : undefined;
  const roleB = typeof context === 'object' ? context.roleB : undefined;

  const sanitizeRelation = (rel: RelationDetails): RelationDetails | null => {
    if (!rel || rel.category === 'NONE') {
      return null;
    }

    // 1. Team alignment filter:
    if (relType === 'ALLY' && rel.category !== 'SYNERGY') {
      return null;
    }
    if (relType === 'ENEMY' && rel.category === 'SYNERGY') {
      return null;
    }

    // 2. Lane Matchup filter:
    if (roleA && roleB && rel.category === 'MATCHUP' && !areSameLane(roleA, roleB)) {
      return null;
    }

    // 3. Absolute Identity Invariant:
    if (rel.advantagedChampId && (
      (rel.advantagedChampId.toLowerCase() === champA.id.toLowerCase() &&
       rel.description.includes(`de ${champA.name} mitiga la ventaja de vida y armadura de ${champA.name}`)) ||
      (rel.advantagedChampId.toLowerCase() === champB.id.toLowerCase() &&
       rel.description.includes(`de ${champB.name} mitiga la ventaja de vida y armadura de ${champB.name}`))
    )) {
      return null;
    }

    return rel;
  };

  const dynamicRels = evaluateAllDynamicKitRelations(champA, champB, context);
  const sanitized: RelationDetails[] = [];
  for (const r of dynamicRels) {
    const s = sanitizeRelation(r);
    if (s && s.category !== 'NONE') {
      sanitized.push(s);
    }
  }

  return sanitized;
}

/**
 * Returns the primary verified relationship between two champions symmetrically.
 * Always produces a single, non-contradictory verdict.
 * Stores secondary interactions in `secondaryRelations` without data loss.
 * Takes optional context to strictly enforce ALLY vs ENEMY and Lane Matchup integrity.
 */
export function getPairRelation(
  champA: Champion,
  champB: Champion,
  context?: RelationContext | 'ALLY' | 'ENEMY'
): RelationDetails {
  const all = evaluateChampionRelations(champA, champB, context);
  if (all.length === 0) {
    return { type: 'NONE', category: 'NONE', intensity: 0, description: '' };
  }

  const primary: RelationDetails = {
    ...all[0],
    secondaryRelations: all.slice(1)
  };
  return primary;
}

/**
 * Evaluates the synergy/counter relationship from the perspective of champA.
 * Preserves backwards compatibility while guaranteeing matchup consistency.
 * Champ A is the reference unit (e.g., candidate pick or banned champion).
 * Champ B is the active target on the board.
 * Secondary relations are preserved and formatted for perspective.
 */
export function evaluateChampionRelation(
  champA: Champion,
  champB: Champion,
  context?: RelationContext | 'ALLY' | 'ENEMY'
): RelationDetails {
  const pairRel = getPairRelation(champA, champB, context);
  if (pairRel.category === 'NONE') {
    return pairRel;
  }

  const formatForPerspective = (rel: RelationDetails): RelationDetails => {
    if (rel.category === 'NONE' || rel.category === 'SYNERGY') {
      return rel;
    }
    if (rel.advantagedChampId) {
      if (rel.advantagedChampId.toLowerCase() === champA.id.toLowerCase()) {
        return {
          type: 'COUNTER',
          category: rel.category,
          intensity: rel.intensity,
          description: rel.description,
          advantagedChampId: champA.id
        };
      } else {
        return {
          type: 'NONE',
          category: rel.category,
          intensity: rel.intensity,
          description: rel.description,
          advantagedChampId: rel.advantagedChampId
        };
      }
    }
    return rel;
  };

  const formattedPrimary = formatForPerspective(pairRel);
  if (pairRel.secondaryRelations && pairRel.secondaryRelations.length > 0) {
    formattedPrimary.secondaryRelations = pairRel.secondaryRelations.map(formatForPerspective);
  }
  return formattedPrimary;
}

/**
 * Analyzes composition patterns to extract high-level team win conditions.
 */
export function detectTeamWinConditions(
  blueChamps: Array<Champion | { champ: Champion; role?: Role | null }>,
  redChamps: Array<Champion | { champ: Champion; role?: Role | null }>
): WinConditionDefinition[] {
  const conditions: WinConditionDefinition[] = [];

  const toSlot = (entry: Champion | { champ: Champion; role?: Role | null }): { champ: Champion; role?: Role | null } =>
    'champ' in entry ? entry : { champ: entry, role: undefined };

  const checkTeam = (rawEntries: Array<Champion | { champ: Champion; role?: Role | null }>, side: 'BLUE' | 'RED') => {
    const slots = rawEntries.map(toSlot);
    const champs = slots.map(s => s.champ);

    // 1. Area Hard Engage / Wombo Combo (High engage rating + AOE follow-up)
    const isAoeFollowup = (c: Champion) => {
      const caps = getChampionCapabilities(c.id);
      return Boolean(caps?.offensive?.hasAOEInitiation || caps?.offensive?.hasMajorProjectileUlt || caps?.crowdControl?.hasKnockup);
    };
    const hasInitiator = champs.some(c => getChampionTacticalProfile(c.id).engage === 'HIGH');
    const hasAoeFollowup = champs.some(isAoeFollowup);
    if (hasInitiator && hasAoeFollowup) {
      const initChamp = champs.find(c => getChampionTacticalProfile(c.id).engage === 'HIGH')!;
      const aoeChamp = champs.find(c => c.id !== initChamp.id && isAoeFollowup(c)) || initChamp;
      conditions.push({
        side,
        title: 'Iniciación Frontal Coordinada (Wombo Combo)',
        description: `Buscar peleas agrupadas en cuellos de botella de río mediante la iniciación de ${initChamp.name} coordinada con el impacto en área de ${aoeChamp.name} antes de que el rival pueda dispersarse.`,
        keyChampions: [initChamp.id, aoeChamp.id]
      });
    }

    // 2. Side Lane Split-Push Condition (Dedicated split pusher in solo lane + waveclear/stall in 4-man core)
    const isSoloLaneSplitPusher = (s: { champ: Champion; role?: Role | null }) =>
      (!s.role || s.role === 'TOP' || s.role === 'MID') && isGeneralizedSplitPusher(s.champ.id);
    const splitSlot = slots.find(isSoloLaneSplitPusher);
    const splitChamp = splitSlot?.champ;
    if (splitChamp) {
      const remaining4Man = champs.filter(c => c.id !== splitChamp.id);
      const has4ManStall = remaining4Man.some(c => {
        const caps = getChampionCapabilities(c.id);
        return (!caps?.isMelee && (caps?.attackRange ?? 0) >= 500) || Boolean(caps?.crowdControl?.hasDisengagePeel);
      });

      if (has4ManStall) {
        conditions.push({
          side,
          title: `Presión de Side Lane (${splitChamp.name})`,
          description: `${splitChamp.name} crea una condición favorable de avance lateral continuo; el núcleo de 4 miembros debe asegurar visión en río y demorar líneas con control de oleadas para evitar que el rival fuerce un 5v4.`,
          keyChampions: [splitChamp.id]
        });
      }
    }

    // 3. Protect the Hypercarry (Dedicated Peeler + Hypercarry, prioritizing ranged ADC over melee carries)
    const isPeeler = (c: Champion) => isPeelerChampion(c.id);

    const isHypercarry = (s: { champ: Champion; role?: Role | null }) => {
      if (s.role === 'SUPPORT' || s.role === 'JUNGLE') return false;
      const caps = getChampionCapabilities(s.champ.id);
      if (!caps || caps.utility?.inflatedResistancesTank) return false;
      const lane = getChampionLaneProfile(s.champ.id);
      if (!lane) return false;
      if (lane.earlyPower === 'VERY_HIGH' && lane.latePower !== 'VERY_HIGH') return false;

      const isLateMonster = lane.latePower === 'VERY_HIGH' && (lane.scaling === 'HIGH' || lane.scaling === 'VERY_HIGH');
      const isDedicatedOnHit = Boolean(caps.offensive?.isOnHitHypercarry);

      return isLateMonster || isDedicatedOnHit;
    };

    const hypercarryPriority = (s: { champ: Champion; role?: Role | null }) => {
      const caps = getChampionCapabilities(s.champ.id);
      let score = 0;
      if (s.role === 'ADC') score += 4;
      if (!caps?.isMelee && (caps?.attackRange ?? 0) >= 500) score += 3;
      if (caps?.offensive?.isOnHitHypercarry) score += 2;
      return score;
    };

    const hasPeeler = champs.some(isPeeler);
    if (hasPeeler) {
      const peeler = champs.find(isPeeler)!;
      const carrySlot = slots
        .filter(s => s.champ.id !== peeler.id && isHypercarry(s))
        .sort((a, b) => hypercarryPriority(b) - hypercarryPriority(a))[0];
      if (carrySlot) {
        const carry = carrySlot.champ;
        conditions.push({
          side,
          title: `Protección de Hipercarry (${carry.name})`,
          description: `Mantener una formación frontal defensiva con ${peeler.name} absorbiendo la presión enemiga, permitiendo que ${carry.name} alcance sus picos de daño sostenido en peleas front-to-back.`,
          keyChampions: [peeler.id, carry.id]
        });
      }
    }

    // 4. Targeted Pick & Dive (Lockdown initiator + Assassins/Divers)
    const isPointClickLockdown = (c: Champion) => {
      const caps = getChampionCapabilities(c.id);
      return Boolean(caps?.crowdControl?.hasPointAndClickCC || caps?.crowdControl?.hasSuppression || (caps?.crowdControl?.hasHook && caps?.isMelee));
    };
    const isBurstDiver = (c: Champion) => {
      const caps = getChampionCapabilities(c.id);
      return Boolean(caps?.mobility?.dashIntensity === 'HIGH' && (caps?.offensive?.hasDelayedExecute || caps?.offensive?.hasPercentMaxHp || caps?.offensive?.hasTrueDamage || caps?.crowdControl?.hasKnockup || caps?.damageProfile?.primaryStyle === 'MAGIC') && !caps?.utility?.inflatedResistancesTank && !caps?.offensive?.isOnHitHypercarry);
    };

    const hasPointClickLockdown = champs.some(isPointClickLockdown);
    const hasBurstDiver = champs.some(isBurstDiver);
    if (hasPointClickLockdown && hasBurstDiver && !conditions.some(c => c.side === side && c.title.includes('Side Lane'))) {
      const lock = champs.find(isPointClickLockdown)!;
      const diver = champs.find(c => c.id !== lock.id && isBurstDiver(c));
      if (diver) {
        conditions.push({
          side,
          title: 'Caza Focalizada y Control de Visión',
          description: `Aislar y neutralizar objetivos prioritarios mediante el control punto por punto de ${lock.name} junto al daño de seguimiento de ${diver.name} antes de que comience una pelea grupal.`,
          keyChampions: [lock.id, diver.id]
        });
      }
    }
  };

  checkTeam(blueChamps, 'BLUE');
  checkTeam(redChamps, 'RED');

  return conditions;
}

/**
 * Calculates current active picks for both sides.
 */
export function getActivePickIds(draft: { bluePicks?: { championId: string | null }[]; redPicks?: { championId: string | null }[] } | null | undefined): { blue: string[]; red: string[]; all: string[] } {
  if (!draft) return { blue: [], red: [], all: [] };
  const blue = (draft.bluePicks || []).map((p) => p?.championId).filter((id): id is string => Boolean(id));
  const red = (draft.redPicks || []).map((p) => p?.championId).filter((id): id is string => Boolean(id));
  return {
    blue,
    red,
    all: [...blue, ...red]
  };
}

