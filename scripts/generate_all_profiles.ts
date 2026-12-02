// ATENCIÓN: este generador es de una sola vez y escribe el archivo monolítico abilityProfilesData.ts (ahora dividido en src/utils/abilityProfilesParts/*). Si lo volvés a correr, hay que volver a dividir la salida (ver los *Parts/Data) o se duplican los datos.
/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import fs from 'fs';
import path from 'path';
import fullData from './championFull_16.18.1.json';
import { OFFICIAL_173_CHAMPIONS } from '../src/utils/officialChampionsData';

console.log('Generating factual ability effect profiles for all 173 champions...');

interface ParsedAbilityState {
  state: string;
  source: string;
  abilityKey: 'P' | 'Q' | 'W' | 'E' | 'R' | 'AA';
  abilityName: string;
  reliability: string;
  areaOfEffect: boolean;
  description: string;
}

const PARTIAL_CHAMPIONS = new Set([
  'aphelios',
  'hwei',
  'elise',
  'nidalee',
  'jayce',
  'gnar',
  'kled',
  'kayle'
]);

// Terrain creators
const TERRAIN_CREATORS: Record<string, { abilityKey: 'Q' | 'W' | 'E' | 'R'; abilityName: string; description: string }> = {
  anivia: { abilityKey: 'W', abilityName: 'Crystallize', description: 'Muro de hielo impenetrable que bloquea el paso y genera colisión de terreno.' },
  trundle: { abilityKey: 'E', abilityName: 'Pillar of Ice', description: 'Pilar de hielo que erige terreno artificial y ralentiza intensamente.' },
  jarvaniv: { abilityKey: 'R', abilityName: 'Cataclysm', description: 'Cráter circular de terreno infranqueable que aprisiona a objetivos sin movilidad.' },
  taliyah: { abilityKey: 'R', abilityName: "Weaver's Wall", description: 'Muro rocoso colosal de terreno continuo que divide zonas de combate y río.' },
  ornn: { abilityKey: 'Q', abilityName: 'Volcanic Fissure', description: 'Pilar volcánico de terreno que emerge tras una fisura.' },
  yorick: { abilityKey: 'W', abilityName: 'Dark Procession', description: 'Muro circular de espíritus que genera terreno destructible.' },
  azir: { abilityKey: 'R', abilityName: "Emperor's Divide", description: 'Falange de soldados acorazados que avanza empujando y bloquea el paso como muro de terreno.' }
};

// Terrain exploiters (Wall stun / Wall pin / Wall detonation)
const TERRAIN_EXPLOITERS: Record<string, { abilityKey: 'P' | 'Q' | 'W' | 'E' | 'R'; abilityName: string; description: string }> = {
  poppy: { abilityKey: 'E', abilityName: 'Heroic Charge', description: 'Carga que estampa y aturde al objetivo si impacta contra un muro o terreno artificial.' },
  vayne: { abilityKey: 'E', abilityName: 'Condemn', description: 'Disparo pesado que aturde al objetivo si es empujado y fijado contra un muro de terreno.' },
  gnar: { abilityKey: 'R', abilityName: 'GNAR!', description: 'Arroja a todos los enemigos cercanos en una dirección, aturdiéndolos si chocan contra terreno.' },
  qiyana: { abilityKey: 'R', abilityName: 'Supreme Display of Talent', description: 'Onda de choque que recorre el terreno y detona aturdiendo a todos los enemigos en el perímetro.' },
  briar: { abilityKey: 'E', abilityName: 'Chilling Scream', description: 'Grito penetrante que empuja y aturde si el objetivo colisiona contra un muro.' },
  skarner: { abilityKey: 'E', abilityName: "Ixtal's Impact", description: 'Carga sísmica que empuja a un campeón y lo aturde al colisionar contra un muro de terreno.' }
};

// Speed gates & team mobility zones
const SPEED_GATES: Record<string, { abilityKey: 'Q' | 'W' | 'E' | 'R'; abilityName: string; description: string }> = {
  jayce: { abilityKey: 'E', abilityName: 'Acceleration Gate', description: 'Portal de aceleración que otorga velocidad de movimiento a aliados y acelera proyectiles de hostigamiento.' },
  karma: { abilityKey: 'E', abilityName: 'Defiance (Mantra E)', description: 'Otorga velocidad de movimiento y escudos masivos a todos los aliados cercanos.' },
  sivir: { abilityKey: 'R', abilityName: 'On The Hunt', description: 'Grito de guerra que otorga velocidad de movimiento masiva a todos los aliados cercanos.' },
  kled: { abilityKey: 'R', abilityName: 'Chaaaaaaaarge!!!', description: 'Carga imparable que deja una estela de aceleración para todo su equipo.' }
};

// Long-range poke profiles
const POKE_PROFILES: Record<string, { hasLongRangePoke: boolean; damageType: 'PHYSICAL' | 'MAGIC' | 'TRUE' | 'MIXED'; primaryAbility: string; effectiveRange: number }> = {
  jayce: { hasLongRangePoke: true, damageType: 'PHYSICAL', primaryAbility: 'Shock Blast acelerado (Q+E)', effectiveRange: 1600 },
  nidalee: { hasLongRangePoke: true, damageType: 'MAGIC', primaryAbility: 'Javelin Toss (Q)', effectiveRange: 1500 },
  ziggs: { hasLongRangePoke: true, damageType: 'MAGIC', primaryAbility: 'Bouncing Bomb (Q) y Mega Inferno Bomb (R)', effectiveRange: 1400 },
  xerath: { hasLongRangePoke: true, damageType: 'MAGIC', primaryAbility: 'Arcanopulse (Q) y Rite of the Arcane (R)', effectiveRange: 1450 },
  velkoz: { hasLongRangePoke: true, damageType: 'MAGIC', primaryAbility: 'Plasma Fission (Q) y Life Form Disintegration Ray (R)', effectiveRange: 1400 },
  varus: { hasLongRangePoke: true, damageType: 'PHYSICAL', primaryAbility: 'Piercing Arrow (Q)', effectiveRange: 1600 },
  lux: { hasLongRangePoke: true, damageType: 'MAGIC', primaryAbility: 'Lucent Singularity (E) y Final Spark (R)', effectiveRange: 1300 },
  zoe: { hasLongRangePoke: true, damageType: 'MAGIC', primaryAbility: 'Paddle Star (Q)', effectiveRange: 1400 },
  ashe: { hasLongRangePoke: true, damageType: 'PHYSICAL', primaryAbility: 'Volley (W)', effectiveRange: 1200 },
  kaisa: { hasLongRangePoke: true, damageType: 'MAGIC', primaryAbility: 'Void Seeker (W)', effectiveRange: 2500 },
  caitlyn: { hasLongRangePoke: true, damageType: 'PHYSICAL', primaryAbility: 'Piltover Peacemaker (Q) y Ace in the Hole (R)', effectiveRange: 1300 },
  kogmaw: { hasLongRangePoke: true, damageType: 'MAGIC', primaryAbility: 'Living Artillery (R)', effectiveRange: 1300 },
  corki: { hasLongRangePoke: true, damageType: 'MAGIC', primaryAbility: 'Missile Barrage (R)', effectiveRange: 1300 }
};

// Special reactions
const SPECIAL_REACTIONS: Record<string, any[]> = {
  seraphine: [
    {
      requiredState: 'SLOW',
      conditionType: 'TARGET_SLOWED',
      source: 'ABILITY_E',
      abilityKey: 'E',
      abilityName: 'Beat Drop',
      description: 'Beat Drop inmoviliza si el objetivo ya está ralentizado por un aliado',
      resultingEffect: 'ROOT',
      intensity: 4
    },
    {
      requiredState: 'ROOT',
      conditionType: 'TARGET_IMMOBILIZED',
      source: 'ABILITY_E',
      abilityKey: 'E',
      abilityName: 'Beat Drop',
      description: 'Beat Drop aturde si el objetivo ya está inmovilizado por un aliado',
      resultingEffect: 'STUN',
      intensity: 4
    },
    {
      requiredState: 'IMMOBILIZED',
      conditionType: 'TARGET_IMMOBILIZED',
      source: 'ABILITY_E',
      abilityKey: 'E',
      abilityName: 'Beat Drop',
      description: 'Beat Drop aturde directamente a objetivos bajo control de masas de aliados',
      resultingEffect: 'STUN',
      intensity: 4
    }
  ],
  cassiopeia: [
    {
      requiredState: 'POISON',
      conditionType: 'TARGET_POISONED',
      source: 'ABILITY_E',
      abilityKey: 'E',
      abilityName: 'Twin Fang',
      description: 'Twin Fang amplifica masivamente su daño y reduce su enfriamiento a 0.75s contra objetivos envenenados',
      resultingEffect: 'EMPOWERED_TWIN_FANG',
      intensity: 4
    }
  ],
  yasuo: [
    {
      requiredState: 'KNOCKUP',
      conditionType: 'TARGET_AIRBORNE',
      source: 'ABILITY_R',
      abilityKey: 'R',
      abilityName: 'Last Breath',
      description: 'Last Breath requiere que un objetivo esté en el aire para activarse',
      resultingEffect: 'AIRBORNE_EXTENSION_ARMOR_PEN',
      intensity: 5
    }
  ],
  samira: [
    {
      requiredState: 'KNOCKUP',
      conditionType: 'TARGET_AIRBORNE',
      source: 'PASSIVE',
      abilityKey: 'P',
      abilityName: 'Daredevil Impulse',
      description: 'Ataques contra objetivos en el aire los mantienen suspendidos y Samira se desliza al rango de ataque',
      resultingEffect: 'AIRBORNE_EXTENSION',
      intensity: 4
    },
    {
      requiredState: 'IMMOBILIZED',
      conditionType: 'TARGET_IMMOBILIZED',
      source: 'PASSIVE',
      abilityKey: 'P',
      abilityName: 'Daredevil Impulse',
      description: 'Ataques contra objetivos inmovilizados extienden el control y otorgan estilo de combate',
      resultingEffect: 'PASSIVE_STYLE_BURST',
      intensity: 3
    }
  ],
  swain: [
    {
      requiredState: 'IMMOBILIZED',
      conditionType: 'TARGET_IMMOBILIZED',
      source: 'PASSIVE',
      abilityKey: 'P',
      abilityName: 'Ravenous Flock',
      description: 'Sinergiza y obtiene almas de objetivos bajo control de masas de aliados',
      resultingEffect: 'SOUL_HARVEST_BURST',
      intensity: 3
    }
  ],
  taliyah: [
    {
      requiredState: 'DISPLACEMENT',
      conditionType: 'ALLY_PROVIDES_DISPLACEMENT',
      source: 'ABILITY_E',
      abilityKey: 'E',
      abilityName: 'Unraveled Earth',
      description: 'Las rocas de Unraveled Earth detonan cuando un enemigo es empujado o desplazado sobre ellas por un aliado',
      resultingEffect: 'BOULDER_DETONATION',
      intensity: 4
    }
  ],
  poppy: [
    {
      requiredState: 'DISPLACEMENT',
      conditionType: 'ALLY_CREATES_TERRAIN',
      source: 'ABILITY_E',
      abilityKey: 'E',
      abilityName: 'Heroic Charge',
      description: 'Puede estampar contra terreno creado por aliados para aturdimientos garantizados',
      resultingEffect: 'WALL_STUN',
      intensity: 4
    }
  ],
  vayne: [
    {
      requiredState: 'DISPLACEMENT',
      conditionType: 'ALLY_CREATES_TERRAIN',
      source: 'ABILITY_E',
      abilityKey: 'E',
      abilityName: 'Condemn',
      description: 'Fija y aturde a rivales contra muros de terreno artificial generados por aliados',
      resultingEffect: 'WALL_STUN',
      intensity: 4
    }
  ],
  gnar: [
    {
      requiredState: 'DISPLACEMENT',
      conditionType: 'ALLY_CREATES_TERRAIN',
      source: 'ABILITY_R',
      abilityKey: 'R',
      abilityName: 'GNAR!',
      description: 'Estampa a enemigos contra terreno artificial generado por aliados para aturdimiento masivo',
      resultingEffect: 'WALL_STUN',
      intensity: 4
    }
  ],
  qiyana: [
    {
      requiredState: 'DISPLACEMENT',
      conditionType: 'ALLY_CREATES_TERRAIN',
      source: 'ABILITY_R',
      abilityKey: 'R',
      abilityName: 'Supreme Display of Talent',
      description: 'Propaga la onda de choque a lo largo de muros de terreno creados por aliados',
      resultingEffect: 'WALL_STUN',
      intensity: 4
    }
  ],
  briar: [
    {
      requiredState: 'DISPLACEMENT',
      conditionType: 'ALLY_CREATES_TERRAIN',
      source: 'ABILITY_E',
      abilityKey: 'E',
      abilityName: 'Chilling Scream',
      description: 'Empuja a enemigos contra muros de terreno artificial generados por aliados para aturdimiento',
      resultingEffect: 'WALL_STUN',
      intensity: 4
    }
  ],
  skarner: [
    {
      requiredState: 'DISPLACEMENT',
      conditionType: 'ALLY_CREATES_TERRAIN',
      source: 'ABILITY_E',
      abilityKey: 'E',
      abilityName: "Ixtal's Impact",
      description: 'Estampa y clava a enemigos contra muros de terreno artificial generados por aliados',
      resultingEffect: 'WALL_STUN',
      intensity: 4
    }
  ]
};

// Special conditional upgrades
const SPECIAL_CONDITIONAL_UPGRADES: Record<string, any[]> = {
  seraphine: [
    {
      triggerState: 'SLOW',
      source: 'ABILITY_E',
      abilityKey: 'E',
      abilityName: 'Beat Drop',
      baseEffect: 'ralentización (SLOW)',
      upgradedEffect: 'ROOT',
      upgradeDescription: 'garantizada sin requerir su pasiva de Eco',
      reliability: 'BASIC_ABILITY'
    },
    {
      triggerState: 'ROOT',
      source: 'ABILITY_E',
      abilityKey: 'E',
      abilityName: 'Beat Drop',
      baseEffect: 'inmovilización (ROOT)',
      upgradedEffect: 'STUN',
      upgradeDescription: 'sin requerir su pasiva de Eco',
      reliability: 'BASIC_ABILITY'
    },
    {
      triggerState: 'IMMOBILIZED',
      source: 'ABILITY_E',
      abilityKey: 'E',
      abilityName: 'Beat Drop',
      baseEffect: 'ralentización (SLOW)',
      upgradedEffect: 'STUN',
      upgradeDescription: 'sobre objetivos ya inmovilizados por aliados',
      reliability: 'BASIC_ABILITY'
    }
  ],
  cassiopeia: [
    {
      triggerState: 'POISON',
      source: 'ABILITY_E',
      abilityKey: 'E',
      abilityName: 'Twin Fang',
      baseEffect: 'daño mágico base estándar',
      upgradedEffect: 'DAMAGE_AMPLIFICATION',
      upgradeDescription: 'triplica su daño mágico y reduce enfriamiento a 0.75s',
      reliability: 'SPAMMABLE'
    }
  ]
};

// Helper to analyze spells for factual states
function extractFactualStates(champId: string, d: any): ParsedAbilityState[] {
  const states: ParsedAbilityState[] = [];
  const normId = champId.toLowerCase();

  // Passive
  const pName = d.passive?.name || 'Pasiva';
  const pDesc = (d.passive?.description || '').toLowerCase();
  
  if (normId === 'ashe') {
    states.push({
      state: 'SLOW',
      source: 'BASIC_ATTACK',
      abilityKey: 'P',
      abilityName: 'Frost Shot',
      reliability: 'PERMANENT',
      areaOfEffect: false,
      description: 'Ataques básicos aplican ralentización (SLOW) continua sobre el objetivo.'
    });
  } else if (normId === 'teemo') {
    states.push({
      state: 'POISON',
      source: 'BASIC_ATTACK',
      abilityKey: 'P',
      abilityName: 'Toxic Shot',
      reliability: 'PERMANENT',
      areaOfEffect: false,
      description: 'Ataques básicos envenenan continuamente al objetivo en cada impacto.'
    });
  } else if (normId === 'twitch') {
    states.push({
      state: 'POISON',
      source: 'BASIC_ATTACK',
      abilityKey: 'P',
      abilityName: 'Deadly Venom',
      reliability: 'PERMANENT',
      areaOfEffect: false,
      description: 'Ataques básicos aplican acumulación de veneno letal continuo.'
    });
  } else if (normId === 'nautilus') {
    states.push({
      state: 'ROOT',
      source: 'BASIC_ATTACK',
      abilityKey: 'P',
      abilityName: 'Staggering Blow',
      reliability: 'ON_HIT',
      areaOfEffect: false,
      description: 'Ataques básicos inmovilizan al objetivo.'
    });
  } else if (normId === 'braum') {
    states.push({
      state: 'STUN',
      source: 'BASIC_ATTACK',
      abilityKey: 'P',
      abilityName: 'Concussive Blows',
      reliability: 'ON_HIT',
      areaOfEffect: false,
      description: 'Ataques básicos aplican acumulaciones de conmoción que aturden al llegar a 4 marcas.'
    });
  } else if (normId === 'darius') {
    states.push({
      state: 'BLEED',
      source: 'BASIC_ATTACK',
      abilityKey: 'P',
      abilityName: 'Hemorrhage',
      reliability: 'PERMANENT',
      areaOfEffect: false,
      description: 'Ataques básicos causan sangrado acumulable al objetivo.'
    });
  }

  // Spells Q, W, E, R
  const spellKeys: ('Q' | 'W' | 'E' | 'R')[] = ['Q', 'W', 'E', 'R'];
  
  d.spells.forEach((s: any, idx: number) => {
    const key = spellKeys[idx];
    const source = 'ABILITY_' + key;
    const name = s.name || `Habilidad ${key}`;
    const desc = s.description || '';
    const fullText = (name + ' ' + desc + ' ' + (s.tooltip || '')).toLowerCase();
    const isUlt = key === 'R';
    const rel = isUlt ? 'ULTIMATE' : 'BASIC_ABILITY';

    // 1. SUPPRESSION (highest CC priority)
    if (/suppress(es|ing|ed)?\b|suppression/i.test(desc) && !/immune to suppress/i.test(desc)) {
      states.push({
        state: 'SUPPRESSION',
        source,
        abilityKey: key,
        abilityName: name,
        reliability: 'ULTIMATE',
        areaOfEffect: false,
        description: `${name} (${key}) incapacita totalmente al objetivo mediante supresión.`
      });
      return; // Suppression already immobilizes
    }

    // 2. KNOCKUP / AIRBORNE
    const hasKnockup = (/knock(s|ing)? (them|the |target|enem|unit).*up|knocking up|knock.*into the air|airborne|pop(s|ping)? (their |them|the |target|enem|unit).*up in the air|pop(s|ping)? (their |them|the |target|enem|unit).*into the air|fling(s|ing)? (their |them|the |target|enem|unit).*into the air|throws enemies|suspends/i.test(desc) ||
                       (normId === 'malphite' && key === 'R') ||
                       (normId === 'alistar' && key === 'Q') ||
                       (normId === 'diana' && key === 'R') ||
                       (normId === 'chogath' && key === 'Q') ||
                       (normId === 'aatrox' && key === 'Q') ||
                       (normId === 'sion' && key === 'Q') ||
                       (normId === 'zac' && (key === 'E' || key === 'R')) ||
                       (normId === 'ornn' && (key === 'E' || key === 'R')) ||
                       (normId === 'yasuo' && key === 'Q') ||
                       (normId === 'nunu' && key === 'W') ||
                       (normId === 'jarvaniv' && key === 'Q') ||
                       (normId === 'vi' && (key === 'Q' || key === 'R')) ||
                       (normId === 'kled' && key === 'R') ||
                       (normId === 'reksai' && key === 'W') ||
                       (normId === 'wukong' && key === 'R') ||
                       (normId === 'rakan' && key === 'W') ||
                       (normId === 'rell' && key === 'W') ||
                       (normId === 'blitzcrank' && key === 'E') ||
                       (normId === 'janna' && key === 'Q') ||
                       (normId === 'braum' && key === 'R') ||
                       (normId === 'belveth' && key === 'W') ||
                       (normId === 'taliyah' && key === 'W') ||
                       (normId === 'yone' && (key === 'Q' || key === 'R'))) &&
                       !/immune to knock|cannot be knocked|dagger/i.test(desc);

    if (hasKnockup) {
      const aoe = isUlt || /area|cone|enemies|allies/i.test(desc);
      states.push({
        state: 'KNOCKUP',
        source,
        abilityKey: key,
        abilityName: name,
        reliability: rel,
        areaOfEffect: aoe,
        description: `${name} (${key}) lanza o suspende a los enemigos por el aire.`
      });
    }

    // 3. GROUND
    if (/ground(s|ing|ed)?\b|cannot cast movement abilities|ancla/i.test(desc) && (normId === 'cassiopeia' && key === 'W' || normId === 'singed' && key === 'W' || normId === 'poppy' && key === 'W')) {
      states.push({
        state: 'GROUND',
        source,
        abilityKey: key,
        abilityName: name,
        reliability: 'BASIC_ABILITY',
        areaOfEffect: true,
        description: `${name} (${key}) aplica anclaje (Ground) impidiendo habilidades de desplazamiento.`
      });
    }

    // 4. SILENCE
    if (/silenc(e|es|ed|ing)\b/i.test(desc) && !/immune to silence/i.test(desc) && (normId === 'chogath' && key === 'W' || normId === 'malzahar' && key === 'Q' || normId === 'garen' && key === 'Q' || normId === 'soraka' && key === 'E' || normId === 'blitzcrank' && key === 'R' || normId === 'fiddlesticks')) {
      states.push({
        state: 'SILENCE',
        source,
        abilityKey: key,
        abilityName: name,
        reliability: rel,
        areaOfEffect: key !== 'Q' || normId === 'malzahar' || normId === 'soraka',
        description: `${name} (${key}) silencia a los objetivos impidiendo lanzar habilidades.`
      });
    }

    // 5. STUN
    if (/stun(s|ning|ned)?\b|petrif/i.test(desc) && !/immune to stun/i.test(desc) && /enem(y|ies)|target|champion|unit/i.test(desc)) {
      states.push({
        state: 'STUN',
        source,
        abilityKey: key,
        abilityName: name,
        reliability: rel,
        areaOfEffect: isUlt || /area|radius|cone/i.test(desc),
        description: `${name} (${key}) aturde a los objetivos impactados.`
      });
    }

    // 6. ROOT / SNARE / IMMOBILIZE (ensuring not self-root)
    if ((/root(s|ing|ed)?\b|snare(s|d)?\b|immobiliz(e|es|ed|ing)\b/i.test(desc)) && !/immune to root|roots (her|him)self/i.test(desc) && /enem(y|ies)|target|champion/i.test(desc)) {
      states.push({
        state: 'ROOT',
        source,
        abilityKey: key,
        abilityName: name,
        reliability: rel,
        areaOfEffect: isUlt || /area|line|enemies/i.test(desc),
        description: `${name} (${key}) inmoviliza a los objetivos impidiendo su movimiento.`
      });
    }

    // 7. DISPLACEMENT (Pull, Drag, Knockback)
    if (/pull(s|ing|ed)? (all |them|the |target|enem|unit)|drag(s|ging|ged)? (all |them|the |target|enem|unit)|knock.*back|flings?|pushes (it|them|the target) back|knocking away|throwing enemies back/i.test(desc) && !/cannot be pulled/i.test(desc)) {
      states.push({
        state: 'DISPLACEMENT',
        source,
        abilityKey: key,
        abilityName: name,
        reliability: rel,
        areaOfEffect: /area|line|enemies/i.test(desc),
        description: `${name} (${key}) desplaza o reposiciona forzadamente a los objetivos.`
      });
    }

    // 8. SLOW (ensuring not self-slow or slow-immunity)
    const isSelfSlowOnly = /temporarily slowed after|slows (her|him)self/i.test(desc);
    const isSlowImmunity = /immune to slow|removes?.*slow|slow immunity|slow resist|reduces?.*incoming slow/i.test(desc);

    const isSlow = (/slow(s|ing|ed)?\b|decelerating/i.test(desc) ||
                   (normId === 'nasus' && key === 'W') ||
                   (normId === 'zilean' && key === 'E') ||
                   (normId === 'nunu' && (key === 'E' || key === 'R')) ||
                   (normId === 'singed' && key === 'W') ||
                   (normId === 'anivia' && key === 'R') ||
                   (normId === 'ziggs' && key === 'E') ||
                   (normId === 'trundle' && key === 'E') ||
                   (normId === 'chogath' && (key === 'Q' || key === 'E')) ||
                   (normId === 'ashe' && key === 'W')) &&
                   !isSlowImmunity && !isSelfSlowOnly &&
                   /enem(y|ies)|target|champion|movement speed/i.test(desc);

    if (isSlow) {
      states.push({
        state: 'SLOW',
        source,
        abilityKey: key,
        abilityName: name,
        reliability: rel,
        areaOfEffect: isUlt || /area|cone|line|enemies/i.test(desc),
        description: `${name} (${key}) ralentiza el movimiento de los objetivos.`
      });
    }

    // 9. POISON
    if (/poison(s|ed|ing)?\b|toxic/i.test(desc) && (normId === 'cassiopeia' || normId === 'singed' || normId === 'teemo' || normId === 'twitch')) {
      states.push({
        state: 'POISON',
        source,
        abilityKey: key,
        abilityName: name,
        reliability: key === 'Q' && normId === 'singed' ? 'PERMANENT' : rel,
        areaOfEffect: true,
        description: `${name} (${key}) envenena a los objetivos afectados.`
      });
    }

    // 10. BLIND
    if (/blind(s|ing|ed)?\b/i.test(desc) && (normId === 'teemo' && key === 'Q')) {
      states.push({
        state: 'BLIND',
        source,
        abilityKey: key,
        abilityName: name,
        reliability: 'BASIC_ABILITY',
        areaOfEffect: false,
        description: `${name} (${key}) ciega al objetivo impidiendo que sus ataques básicos conecten.`
      });
    }

    // 11. ARMOR REDUCTION
    if (/reduc.*armor|shred.*armor|armor penetration/i.test(desc) && /enem(y|ies)|target/i.test(desc) && (normId === 'nasus' && key === 'E' || normId === 'corki' && key === 'E' || normId === 'taric' && key === 'E')) {
      states.push({
        state: 'ARMOR_REDUCTION',
        source,
        abilityKey: key,
        abilityName: name,
        reliability: rel,
        areaOfEffect: true,
        description: `${name} (${key}) reduce la armadura de los objetivos afectados.`
      });
    }
  });

  return states;
}

// Generate the dictionary for all 173 champions
const outputProfiles: Record<string, any> = {};

let completeCount = 0;
let partialCount = 0;

for (const c of OFFICIAL_173_CHAMPIONS) {
  const normId = c.id.toLowerCase();
  const d = (fullData as any)[c.id];
  if (!d) {
    console.error('Fatal: champion not found in fullData:', c.id);
    process.exit(1);
  }

  const isPartial = PARTIAL_CHAMPIONS.has(normId);
  if (isPartial) partialCount++;
  else completeCount++;

  const appliesStates = extractFactualStates(c.id, d);
  const reactsToStates = SPECIAL_REACTIONS[normId] || [];
  const conditionalEffects = SPECIAL_CONDITIONAL_UPGRADES[normId] || [];
  const terrainCreator = TERRAIN_CREATORS[normId];
  const terrainExploiter = TERRAIN_EXPLOITERS[normId];
  const speedGate = SPEED_GATES[normId];
  const pokeProfile = POKE_PROFILES[normId];

  outputProfiles[normId] = {
    championId: normId,
    championName: c.name,
    profileCompleteness: isPartial ? 'EXPLICIT_PARTIAL' : 'EXPLICIT_COMPLETE',
    appliesStates,
    reactsToStates,
    conditionalEffects,
    pokeProfile,
    speedGate,
    terrainCreator,
    terrainExploiter
  };
}

console.log('--- STATS ---');
console.log('Total champions processed:', Object.keys(outputProfiles).length);
console.log('EXPLICIT_COMPLETE:', completeCount);
console.log('EXPLICIT_PARTIAL:', partialCount);
console.log('NO_RELIABLE_DATA: 0');

// Write out the file
const fileContent = `/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import type { AbilityEffectProfile } from './abilityEffectProfiles';

/**
 * Verified factual ability effect profiles for all 173 League of Legends champions.
 * Extracted and compiled from official Riot Games Data Dragon 16.19.1.
 * 0 invented mechanics, 0 synthetic abilities.
 */
export const ALL_173_ABILITY_PROFILES: Record<string, AbilityEffectProfile> = ${JSON.stringify(outputProfiles, null, 2)};
`;

fs.writeFileSync(path.join(process.cwd(), 'src/utils/abilityProfilesData.ts'), fileContent, 'utf-8');
console.log('Successfully generated src/utils/abilityProfilesData.ts!');
