/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { Champion } from '../types';
import { RelationCategory, RelationDetails, RelationContext, areSameLane, isDirectLaneCombat } from './relationshipEngine';
import { getChampionCapabilities } from './championCapabilities';
import { getChampionLaneProfile } from './championLaneProfiles';
import { getAbilityEffectProfile } from './abilityEffectProfiles';
import { evaluateMechanicalInteractions, evaluateAllMechanicalInteractions } from './mechanicalInteractions';

interface DynamicRelationResult {
  category: RelationCategory;
  intensity: number; // 1-5 (calibrated: 1-2 minor/situational, 3 relevant, 4 highly relevant, 5 exceptional)
  description: string;
  advantagedChampId?: string;
}

/**
 * Dynamic Kit & Mechanics Evaluator.
 * Analyzes all mechanical interactions between champions with strategic prudence.
 */
export function evaluateAllDynamicKitRelations(
  champA: Champion,
  champB: Champion,
  context?: RelationContext | 'ALLY' | 'ENEMY'
): RelationDetails[] {
  if (!champA || !champB || champA.id === champB.id) {
    return [];
  }

  const list: RelationDetails[] = [];

  // 1. Level 3 & Level 2 Cross-Ability & Mechanical Interaction Engine
  const mechanicalMatches = evaluateAllMechanicalInteractions(champA, champB, context);
  for (const m of mechanicalMatches) {
    list.push({
      type: m.category === 'SYNERGY' ? 'SYNERGY' : 'COUNTER',
      category: m.category,
      intensity: m.intensity,
      description: m.description,
      advantagedChampId: m.advantagedChampId
    });
  }

  // 2. Check generalized mechanics analyzer
  const dynamicMatch = analyzeGeneralizedMechanics(champA, champB, context);
  if (dynamicMatch) {
    const isDup = list.some(r => r.description.slice(0, 30) === dynamicMatch.description.slice(0, 30));
    if (!isDup) {
      list.push({
        type: dynamicMatch.category === 'SYNERGY' ? 'SYNERGY' : 'COUNTER',
        category: dynamicMatch.category,
        intensity: dynamicMatch.intensity,
        description: dynamicMatch.description,
        advantagedChampId: dynamicMatch.advantagedChampId
      });
    }
  }

  return list;
}

/**
 * Returns the primary (highest priority) dynamic kit relation between two champions.
 */
export function evaluateDynamicKitRelation(
  champA: Champion,
  champB: Champion,
  context?: RelationContext | 'ALLY' | 'ENEMY'
): RelationDetails | null {
  const all = evaluateAllDynamicKitRelations(champA, champB, context);
  return all.length > 0 ? all[0] : null;
}

/**
 * Disambiguates two asymmetric roles between champA and champB.
 * Guarantees that role1Champ.id !== role2Champ.id and no ambiguous double-assignment.
 */
function resolveRoles(
  champA: Champion,
  champB: Champion,
  aHasRole1: boolean,
  bHasRole1: boolean,
  aHasRole2: boolean,
  bHasRole2: boolean
): { role1Champ: Champion; role2Champ: Champion } | null {
  if (champA.id === champB.id) return null;
  // Exclusive assignment (preferred)
  if (aHasRole1 && !bHasRole1 && bHasRole2 && !aHasRole2) {
    return { role1Champ: champA, role2Champ: champB };
  }
  if (bHasRole1 && !aHasRole1 && aHasRole2 && !bHasRole2) {
    return { role1Champ: champB, role2Champ: champA };
  }
  // Asymmetric assignment where one champion uniquely fulfills role 1
  if (aHasRole1 && !bHasRole1 && bHasRole2) {
    return { role1Champ: champA, role2Champ: champB };
  }
  if (bHasRole1 && !aHasRole1 && aHasRole2) {
    return { role1Champ: champB, role2Champ: champA };
  }
  return null;
}

/**
 * 4. Generalized Mechanics Matcher
 * Evaluates mechanical archetypes across the 173 champions (e.g. anti-dash, channeled ult interrupts, knockups + airborne)
 * WITHOUT generic boilerplate text. If no specific mechanical link fits, returns null.
 */
function analyzeGeneralizedMechanics(
  champA: Champion,
  champB: Champion,
  context?: RelationContext | 'ALLY' | 'ENEMY'
): DynamicRelationResult | null {
  if (champA.id === champB.id) return null;

  const isAlly = context === 'ALLY' || (typeof context === 'object' && (context.relationshipType === 'ALLY' || (context.sideA && context.sideB && context.sideA === context.sideB)));
  const isEnemy = context === 'ENEMY' || (typeof context === 'object' && (context.relationshipType === 'ENEMY' || (context.sideA && context.sideB && context.sideA !== context.sideB)));

  const capA = getChampionCapabilities(champA.id);
  const capB = getChampionCapabilities(champB.id);
  const isDirectLane = isDirectLaneCombat(champA, champB, context);

  // 2. Channeled ultimates vs point-and-click suppression (Threat - enemies only)
  if (!isAlly) {
    const roles2 = resolveRoles(
      champA,
      champB,
      capA.crowdControl.hasSuppression,
      capB.crowdControl.hasSuppression,
      capA.offensive.isChanneledUlt,
      capB.offensive.isChanneledUlt
    );
    if (roles2 && roles2.role1Champ.id !== roles2.role2Champ.id) {
      const supp = roles2.role1Champ;
      const chan = roles2.role2Champ;
      return {
        category: isDirectLane ? 'MATCHUP' : 'THREAT',
        advantagedChampId: supp.id,
        intensity: 4,
        description: `Supresión directa contra canalización: El control de supresión de ${supp.name} corta inmediatamente la definitiva canalizada de ${chan.name}. El portador de la definitiva canalizada debe esperar a que la supresión sea usada en un aliado o adquirir Fajín de Mercurio (QSS).`
      };
    }
  }

  // 4. Attack-blocking or Blind vs auto-attack reliant hypercarries/bruisers (Matchup - enemies only)
  if (!isAlly) {
    const roles4 = resolveRoles(
      champA,
      champB,
      capA.defensive.hasBasicAttackImmunity,
      capB.defensive.hasBasicAttackImmunity,
      capA.offensive.isAutoAttackReliant,
      capB.offensive.isAutoAttackReliant
    );
    if (roles4 && roles4.role1Champ.id !== roles4.role2Champ.id) {
      const denier = roles4.role1Champ;
      const aaChamp = roles4.role2Champ;
      return {
        category: isDirectLane ? 'MATCHUP' : 'THREAT',
        advantagedChampId: denier.id,
        intensity: 3,
        description: `Negación de autoataques: Las herramientas defensivas de ${denier.name} anulan temporalmente los ataques básicos de ${aaChamp.name}. El atacante puede responder extendiendo el combate una vez finalizada la ventana de bloqueo o desenganchando con movilidad.`
      };
    }
  }

  // 5. Projectile wall / interception vs heavy projectile ultimates (Matchup - enemies only)
  if (!isAlly) {
    const roles5 = resolveRoles(
      champA,
      champB,
      capA.defensive.hasProjectileWall,
      capB.defensive.hasProjectileWall,
      capA.offensive.hasMajorProjectileUlt,
      capB.offensive.hasMajorProjectileUlt
    );
    if (roles5 && roles5.role1Champ.id !== roles5.role2Champ.id) {
      const defender = roles5.role1Champ;
      const projChamp = roles5.role2Champ;
      return {
        category: isDirectLane ? 'MATCHUP' : 'THREAT',
        advantagedChampId: defender.id,
        intensity: 3,
        description: `Intercepción frontal de proyectiles: El muro defensivo de ${defender.name} puede bloquear la trayectoria de la definitiva de ${projChamp.name}. El lanzador debe esperar a que el muro sea consumido o buscar ángulos de flanqueo.`
      };
    }
  }

  // 6. CC Immunity vs Banish to Realm (e.g. Olaf vs Mordekaiser) (Matchup - enemies only)
  if (!isAlly) {
    const roles6 = resolveRoles(
      champA,
      champB,
      capA.defensive.hasCCImmunity,
      capB.defensive.hasCCImmunity,
      Boolean(capA.crowdControl.hasBanishToRealm),
      Boolean(capB.crowdControl.hasBanishToRealm)
    );
    if (roles6 && roles6.role1Champ.id !== roles6.role2Champ.id) {
      const immuneChamp = roles6.role1Champ;
      const realmChamp = roles6.role2Champ;
      return {
        category: isDirectLane ? 'MATCHUP' : 'THREAT',
        advantagedChampId: immuneChamp.id,
        intensity: 4,
        description: `Inmunidad ante confinamiento en reino: El estado imparable de ${immuneChamp.name} disipa o bloquea la absorción hacia Realm of Death de ${realmChamp.name}. ${realmChamp.name} debe esperar a que la inmunidad expire o forzar duelos cuando la habilidad esté en enfriamiento.`
      };
    }
  }

  // 7. True Sight vs Stealth Shroud (e.g. Twisted Fate vs Akali) (Matchup - enemies only)
  if (!isAlly) {
    const roles7 = resolveRoles(
      champA,
      champB,
      capA.utility.hasTrueSight,
      capB.utility.hasTrueSight,
      capA.utility.hasStealth,
      capB.utility.hasStealth
    );
    if (roles7 && roles7.role1Champ.id !== roles7.role2Champ.id) {
      const sightChamp = roles7.role1Champ;
      const stealthChamp = roles7.role2Champ;
      return {
        category: isDirectLane ? 'MATCHUP' : 'THREAT',
        advantagedChampId: sightChamp.id,
        intensity: 3,
        description: `Revelación de sigilo táctico: La visión verdadera de ${sightChamp.name} expone las zonas de ocultamiento de ${stealthChamp.name} durante escaramuzas. El usuario de sigilo debe demorar su entrada o posicionarse en los bordes de la pelea.`
      };
    }
  }

  // 8. Invulnerability vs Delayed Burst / Execute (e.g. Kayle vs Zed) - STRICT IDENTITY INTEGRITY
  if (!isAlly) {
    const roles8 = resolveRoles(
      champA,
      champB,
      capA.defensive.hasInvulnerability,
      capB.defensive.hasInvulnerability,
      capA.offensive.hasDelayedExecute,
      capB.offensive.hasDelayedExecute
    );
    if (roles8 && roles8.role1Champ.id !== roles8.role2Champ.id) {
      const invulnChamp = roles8.role1Champ;
      const burstChamp = roles8.role2Champ;
      return {
        category: isDirectLane ? 'MATCHUP' : 'THREAT',
        advantagedChampId: invulnChamp.id,
        intensity: 3,
        description: `Mitigación de ráfaga retardada: La invulnerabilidad de ${invulnChamp.name} absorbe la detonación acumulada del remate de ${burstChamp.name}. El asesino debe amagar entradas, desgastar previamente o forzar la definitiva antes de comprometer todos sus recursos.`
      };
    }
  }

  // 9. Resistance Steal vs Inflated Resistance Supertank (e.g. Trundle vs Sejuani)
  if (!isAlly) {
    const roles9 = resolveRoles(
      champA,
      champB,
      Boolean(capA.offensive.hasResistanceSteal),
      Boolean(capB.offensive.hasResistanceSteal),
      capA.utility.inflatedResistancesTank,
      capB.utility.inflatedResistancesTank
    );
    if (roles9 && roles9.role1Champ.id !== roles9.role2Champ.id) {
      const stealChamp = roles9.role1Champ;
      const tankChamp = roles9.role2Champ;
      return {
        category: isDirectLane ? 'MATCHUP' : 'THREAT',
        advantagedChampId: stealChamp.id,
        intensity: 4,
        description: `Drenaje porcentual de defensas: La absorción de estadísticas de ${stealChamp.name} roba un porcentaje masivo de las resistencias de ${tankChamp.name}, debilitándolo gravemente. El tanque debe desenganchar con movilidad y evitar duelos estáticos prolongados.`
      };
    }
  }

  // 10. Silence vs Linear Charge (e.g. Soraka vs Nunu)
  if (!isAlly) {
    const roles10 = resolveRoles(
      champA,
      champB,
      capA.crowdControl.hasSilence,
      capB.crowdControl.hasSilence,
      Boolean(capA.mobility.hasLinearCharge),
      Boolean(capB.mobility.hasLinearCharge)
    );
    if (roles10 && roles10.role1Champ.id !== roles10.role2Champ.id) {
      const silenceChamp = roles10.role1Champ;
      const chargeChamp = roles10.role2Champ;
      return {
        category: isDirectLane ? 'MATCHUP' : 'THREAT',
        advantagedChampId: silenceChamp.id,
        intensity: 3,
        description: `Interrupción de carga frontal: El silencio de ${silenceChamp.name} corta inmediatamente la aceleración y conducción de la embestida de ${chargeChamp.name}. El iniciador debe rodear la zona de control o esperar a que la habilidad defensiva sea gastada.`
      };
    }
  }

  // 11. Perimeter Stun Cage vs Linear Charge (e.g. Veigar vs Hecarim)
  if (!isAlly) {
    const roles11 = resolveRoles(
      champA,
      champB,
      Boolean(capA.crowdControl.hasPerimeterStun),
      Boolean(capB.crowdControl.hasPerimeterStun),
      Boolean(capA.mobility.hasLinearCharge),
      Boolean(capB.mobility.hasLinearCharge)
    );
    if (roles11 && roles11.role1Champ.id !== roles11.role2Champ.id) {
      const cageChamp = roles11.role1Champ;
      const chargeChamp = roles11.role2Champ;
      return {
        category: isDirectLane ? 'MATCHUP' : 'THREAT',
        advantagedChampId: cageChamp.id,
        intensity: 3,
        description: `Barrera perimetral contra embestida: El perímetro de aturdimiento de ${cageChamp.name} frena en seco las carreras lineales de ${chargeChamp.name}. El campeón de embestida debe buscar ángulos de flanqueo con visión o esperar a que la jaula sea colocada.`
      };
    }
  }

  // 12. Ally Rescue vs Suppression (e.g. Tahm Kench + Skarner / enemy)
  if (!isAlly) {
    const roles12 = resolveRoles(
      champA,
      champB,
      Boolean(capA.defensive.hasAllyRescue),
      Boolean(capB.defensive.hasAllyRescue),
      capA.crowdControl.hasSuppression,
      capB.crowdControl.hasSuppression
    );
    if (roles12 && roles12.role1Champ.id !== roles12.role2Champ.id) {
      const rescueChamp = roles12.role1Champ;
      const suppChamp = roles12.role2Champ;
      return {
        category: isDirectLane ? 'MATCHUP' : 'THREAT',
        advantagedChampId: rescueChamp.id,
        intensity: 4,
        description: `Rescate ante control terminal: La habilidad de absorción aliada de ${rescueChamp.name} permite extraer a un aliado atrapado por la supresión de ${suppChamp.name}, neutralizando el aislamiento. El supresor debe intentar aislar al protector primero.`
      };
    }
  }

  // 13. Meaningful Range Advantage in Lane (e.g. Caitlyn 650 vs Vayne 550 / short marksmen) - STRICT LANE INTEGRITY
  if (!isAlly && !capA.isMelee && !capB.isMelee) {
    const isDifferentLane = typeof context === 'object' && context.roleA && context.roleB && !areSameLane(context.roleA, context.roleB);
    if (!isDifferentLane) {
      // 1. Attached / untargetable support check (e.g. Yuumi): Cannot be auto-attack zoned in lane
      const isAttachedOrDependent = Boolean(capA.mobility?.requiresAllyTarget || capB.mobility?.requiresAllyTarget);

      // 2. Role symmetry in Duo Lane:
      // An ADC does not have a 1v1 auto-attack range lane matchup against an enemy Support (e.g. Ziggs ADC vs Yuumi SUPP, Vayne ADC vs Yuumi SUPP).
      // Direct lane matchup is between symmetric counterparts (ADC vs ADC, or SUPPORT vs SUPPORT)
      const roleA = typeof context === 'object' ? context.roleA?.toUpperCase() : undefined;
      const roleB = typeof context === 'object' ? context.roleB?.toUpperCase() : undefined;
      const isDuoCrossRole = (roleA === 'ADC' && roleB === 'SUPPORT') || (roleA === 'SUPPORT' && roleB === 'ADC');

      if (!isAttachedOrDependent && !isDuoCrossRole) {
        const higher = capA.attackRange > capB.attackRange ? champA : champB;
        const lower = capA.attackRange > capB.attackRange ? champB : champA;
        const higherCap = capA.attackRange > capB.attackRange ? capA : capB;
        const lowerCap = capA.attackRange > capB.attackRange ? capB : capA;
        const rangeDiff = higherCap.attackRange - lowerCap.attackRange;

        // 3. Meaningful Range Advantage check:
        // Must have sufficient range difference (>= 100) AND lower range is within vulnerability window (<= 550)
        if (rangeDiff >= 100 && lowerCap.attackRange <= 550 && higher.id !== lower.id) {
          // Dynamic range extensions: if the lower base range champion has abilities expanding range
          // (e.g. Jinx Switcheroo rockets giving 725 range, Kog'Maw Bio-Arcane Barrage, Twitch ult),
          // they do not suffer a one-way range deficit.
          const profileLower = getAbilityEffectProfile(lower.id);
          const hasLowerDynamicRangeExtension = Boolean(
            (lowerCap.attackProfile && lowerCap.attackProfile.teamfightRange >= higherCap.attackRange) ||
            profileLower?.grantsBonusRange
          );
          if (hasLowerDynamicRangeExtension) {
            return null;
          }

          // Blind negates auto-attack advantage
          if (higherCap.crowdControl?.hasBlind || lowerCap.crowdControl?.hasBlind) {
            return null;
          }

          // 4. Must NOT be mutual spell-based mages whose lane trading is determined by ability ranges rather than auto-attacks
          // (e.g. Cassiopeia 550 vs Karthus 450 where Karthus spams Q with 875 range)
          const higherLane = getChampionLaneProfile(higher.id);
          const lowerLane = getChampionLaneProfile(lower.id);

          const bothSpellcasters = !higherCap.offensive?.isAutoAttackReliant &&
            !lowerCap.offensive?.isAutoAttackReliant &&
            higherCap.damageProfile?.primaryStyle === 'MAGIC' &&
            lowerCap.damageProfile?.primaryStyle === 'MAGIC';

          // If both are mages, higher only has range advantage if their effective range / poke genuinely out-ranges the lower range champion
          const lowerHasEqualOrGreaterAbilityRange = bothSpellcasters && (
            lowerLane?.effectiveRange === 'LONG' ||
            (lowerLane?.poke === 'HIGH' || lowerLane?.poke === 'VERY_HIGH')
          );

          if (!bothSpellcasters || !lowerHasEqualOrGreaterAbilityRange) {
            // A meaningful range advantage requires that the higher range champion actually relies on basic attacks
            // to harass and zone in lane, OR has extreme sniper range (>= 650) with poke.
            // Non-AA spellcasters (e.g. Annie 625) do not zone marksmen with basic attacks.
            const higherTradesWithBasicAttacks = Boolean(
              higherCap.offensive?.isAutoAttackReliant ||
              (higherCap.attackRange >= 650 && higherLane?.poke !== 'NONE')
            );

            if (higherTradesWithBasicAttacks) {
              return {
                category: 'MATCHUP',
                advantagedChampId: higher.id,
                intensity: 3,
                description: `Ventaja de rango y presión de hostigamiento: El mayor alcance de ataques básicos de ${higher.name} (${higherCap.attackRange}) le permite desgastar y zonear a ${lower.name} (${lowerCap.attackRange}) en fases tempranas. No obstante, ${lower.name} puede responder con all-in si ${higher.name} gasta sus recursos de desenganche.`
              };
            }
          }
        }
      }
    }
  }

  // 14. Grounding vs high-dash mobility
  if (!isAlly) {
    const roles14 = resolveRoles(
      champA,
      champB,
      capA.crowdControl.hasGrounding,
      capB.crowdControl.hasGrounding,
      capA.mobility.dashIntensity === 'HIGH',
      capB.mobility.dashIntensity === 'HIGH'
    );
    if (roles14 && roles14.role1Champ.id !== roles14.role2Champ.id) {
      const grounder = roles14.role1Champ;
      const dasher = roles14.role2Champ;
      return {
        category: isDirectLane ? 'MATCHUP' : 'THREAT',
        advantagedChampId: grounder.id,
        intensity: 3,
        description: `Anclaje contra movilidad: La zona de anclaje (grounding) de ${grounder.name} bloquea temporalmente los desplazamientos de ${dasher.name}. El campeón móvil debe evitar pelear dentro de la zona y buscar castigar en cuanto la habilidad entre en enfriamiento.`
      };
    }
  }

  // 15. Terrain generation + Wall stun collision (Synergy - allies only)
  if (!isEnemy) {
    const roles16 = resolveRoles(
      champA,
      champB,
      capA.utility.createsTerrain,
      capB.utility.createsTerrain,
      capA.crowdControl.hasWallStun,
      capB.crowdControl.hasWallStun
    );
    if (roles16 && roles16.role1Champ.id !== roles16.role2Champ.id) {
      const creator = roles16.role1Champ;
      const stunner = roles16.role2Champ;
      return {
        category: 'SYNERGY',
        intensity: 3,
        description: `Creación de muro para aturdimiento forzado: El terreno artificial creado por ${creator.name} proporciona superficies inmediatas para que ${stunner.name} estampe a los rivales y active su aturdimiento en campo abierto.`
      };
    }
  }

  // 17. Area vortex / grouping into AOE wombo combo (Synergy - allies only, distinct champions)
  if (!isEnemy && capA.offensive.hasAOEInitiation && capB.offensive.hasAOEInitiation && champA.id !== champB.id) {
    return {
      category: 'SYNERGY',
      intensity: 4,
      description: `Iniciación y daño concentrado en área: Las capacidades de control e impacto masivo de ${champA.name} y ${champB.name} se complementan en peleas agrupadas para ejecutar una cadena de daño en área letal.`
    };
  }

  // 18. Enchanter attack steroid with on-hit hypercarries (Synergy - allies only)
  if (!isEnemy) {
    const roles18 = resolveRoles(
      champA,
      champB,
      capA.utility.hasEnchanterSteroid,
      capB.utility.hasEnchanterSteroid,
      Boolean(capA.offensive.isOnHitHypercarry),
      Boolean(capB.offensive.isOnHitHypercarry)
    );
    if (roles18 && roles18.role1Champ.id !== roles18.role2Champ.id) {
      const ench = roles18.role1Champ;
      const carry = roles18.role2Champ;
      return {
        category: 'SYNERGY',
        intensity: 4,
        description: `Potenciación de ataques en ráfaga: Las mejoras de impacto y velocidad de ${ench.name} multiplican el daño al golpear de ${carry.name}, acelerando sus picos de eliminación de objetivos.`
      };
    }
  }

  // Rule 19 ELIMINATED: generic %HP/true damage vs tanks removed to prevent false boilerplate relations

  return null;
}
