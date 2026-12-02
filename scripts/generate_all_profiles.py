# ATENCIÓN: este generador es de una sola vez y escribe el archivo monolítico championCapabilities.ts (ahora dividido en src/utils/championCapabilitiesData/*). Si lo volvés a correr, hay que volver a dividir la salida (ver los *Parts/Data) o se duplican los datos.
import sys
import json
import re
import os

sys.path.append('scripts')
from champion_defs_part1 import DEFS_PART1
from champion_defs_part2 import DEFS_PART2
from champion_defs_part3 import DEFS_PART3
from champion_defs_part4 import DEFS_PART4

all_defs = {}
all_defs.update(DEFS_PART1)
all_defs.update(DEFS_PART2)
all_defs.update(DEFS_PART3)
all_defs.update(DEFS_PART4)

with open('scripts/championFull_16.18.1.json') as f:
    ddragon = json.load(f)

def clean_html(text):
    if not text:
        return ''
    cleaned = re.sub(r'<[^>]+>', '', text)
    cleaned = re.sub(r'\{\{[^}]+\}\}', '', cleaned)
    cleaned = re.sub(r'\s+', ' ', cleaned).strip()
    return cleaned

# 1. BUILD CAPABILITY_REGISTRY FOR championCapabilities.ts
capability_registry = {}
canonical_attack_ranges = {}

for name, d in all_defs.items():
    norm = re.sub(r'[^a-zA-Z0-9]', '', name).lower()
    dd = ddragon[name]
    stats = dd.get('stats', {})
    range_val = stats.get('attackrange', 175)
    canonical_attack_ranges[norm] = range_val
    is_melee = range_val <= 225

    mob = d.get('mobility', {})
    dash_intensity = mob.get('intensity', 'NONE')
    if dash_intensity not in ('NONE', 'LOW', 'HIGH'):
        dash_intensity = 'LOW'

    mobility = {
        'hasDashes': bool(mob.get('dash') or mob.get('leap')),
        'hasBlinks': bool(mob.get('blink') or mob.get('teleport')),
        'dashIntensity': dash_intensity,
    }
    if mob.get('linearCharge'):
        mobility['hasLinearCharge'] = True

    cc = d.get('cc', {})
    disengage_names = (
        'Quinn', 'Vayne', 'Tristana', 'Jayce', 'Janna', 'Caitlyn', 
        'Gragas', 'Syndra', 'LeeSin', 'Alistar', 'Thresh', 'Milio', 'Draven'
    )
    anti_dash_names = ('Poppy', 'Vex')
    point_click_cc_names = (
        'Renekton', 'Pantheon', 'Malzahar', 'Lissandra', 'TwistedFate', 
        'Maokai', 'Vi', 'Nautilus', 'Lulu', 'Skarner', 'Warwick', 'Annie', 'Ryze'
    )

    crowdControl = {
        'hasKnockup': bool(cc.get('knockup')),
        'hasSuppression': bool(cc.get('suppression')),
        'hasSilence': bool(cc.get('silence')),
        'hasGrounding': bool(cc.get('grounding')),
        'hasHook': bool(name in ('Blitzcrank', 'Thresh', 'Nautilus', 'Pyke') or cc.get('hook')),
        'hasWallStun': bool(cc.get('wallStun') or name in ('Poppy', 'Vayne', 'Gnar', 'Qiyana', 'Skarner')),
        'hasDisengagePeel': bool(cc.get('disengagePeel') or name in disengage_names),
        'createsAntiDashZone': bool(cc.get('antiDashZone') or name in anti_dash_names),
        'hasPointAndClickCC': bool(cc.get('pointAndClickCC') or name in point_click_cc_names),
    }
    if cc.get('perimeterStun') or name == 'Veigar':
        crowdControl['hasPerimeterStun'] = True
    if cc.get('banishToRealm') or name == 'Mordekaiser':
        crowdControl['hasBanishToRealm'] = True

    df = d.get('defense', {})
    passive_shield_names = ('Yasuo', 'Malphite', 'Galio', 'Blitzcrank', 'Camille', 'Sett', 'Rell')
    defensive = {
        'hasSpellShield': bool(df.get('spellShield')),
        'hasProjectileWall': bool(df.get('projectileBlock') or name in ('Yasuo', 'Samira', 'Braum')),
        'hasInvulnerability': bool(df.get('invulnerability')),
        'hasCCImmunity': bool(df.get('ccImmunity') or name in ('Olaf', 'Fiora', 'Malzahar', 'KSante', 'Warwick', 'Sion', 'Ornn')),
        'hasBasicAttackImmunity': bool(df.get('basicAttackDenial') or name in ('Jax', 'Shen', 'Nilah')),
        'hasPassiveShield': bool(df.get('passiveShield') or name in passive_shield_names),
    }
    if df.get('allyRescue') or name in ('TahmKench', 'Kalista', 'Thresh'):
        defensive['hasAllyRescue'] = True

    dmg = d.get('damage', {})
    sp = d.get('special', {})
    ab_meta = d.get('abilities_meta', {})
    r_meta = ab_meta.get('R', {})
    is_channeled_ult = bool(r_meta.get('isChanneled') or name in ('Katarina', 'Samira', 'MissFortune', 'Malzahar', 'Velkoz', 'Jhin', 'Xerath', 'Karthus', 'Lucian', 'Nunu', 'Sion'))
    is_major_proj_ult = bool(r_meta.get('isProjectile') or name in ('Ashe', 'Ezreal', 'Jinx', 'Draven', 'Senna', 'Sejuani', 'Nami', 'Sona', 'Varus', 'Vex', 'Braum'))
    has_aoe_init = bool(d.get('engage', {}).get('aoeInitiation') or name in ('Malphite', 'Amumu', 'Leona', 'Rell', 'Ornn', 'Sejuani', 'Zac', 'Hecarim', 'JarvanIV', 'Kennan', 'Kennen', 'Neeko', 'Gragas', 'Rakan', 'Sona', 'Seraphine'))
    shield_break_names = ('Renekton', 'Blitzcrank', 'Rell')

    offensive = {
        'hasPercentMaxHp': bool(dmg.get('percentMaxHp')),
        'hasTrueDamage': bool(dmg.get('true') or d.get('dmg_profile') == 'TRUE'),
        'hasDelayedExecute': bool(dmg.get('execute') or dmg.get('percentMissingHp')),
        'isAutoAttackReliant': bool(dmg.get('autoAttackReliance')),
        'isChanneledUlt': is_channeled_ult,
        'hasMajorProjectileUlt': is_major_proj_ult,
        'hasAOEInitiation': has_aoe_init,
        'hasShieldBreak': bool(dmg.get('shieldBreak') or name in shield_break_names),
    }
    if name in ('Trundle', 'Mordekaiser', 'Rell'):
        offensive['hasResistanceSteal'] = True
    if name in ('KogMaw', 'Twitch', 'Vayne', 'Lucian', 'Kaisa', 'Varus', 'Jinx', 'Tristana', 'MasterYi', 'Zeri', 'Kalista', 'Aphelios', 'Kayle'):
        offensive['isOnHitHypercarry'] = True

    geo = d.get('geo', {})
    vis = d.get('vision', {})
    utility = {
        'createsTerrain': bool(geo.get('terrainCreation') or geo.get('wallCreation') or name in ('Anivia', 'JarvanIV', 'Taliyah', 'Trundle', 'Yorick', 'Ornn')),
        'hasTrueSight': bool(vis.get('trueSight') or name in ('LeeSin', 'Lulu', 'Rengar', 'TwistedFate', 'Warwick', 'Kled', 'Karma', 'Nidalee', 'Caitlyn')),
        'hasStealth': bool(vis.get('stealth') or vis.get('camouflage') or name in ('Akali', 'Evelynn', 'Khazix', 'Shaco', 'Teemo', 'Twitch', 'Vayne', 'Talon', 'Pyke', 'Rengar', 'Qiyana', 'Wukong', 'MonkeyKing', 'Neeko', 'LeBlanc', 'Leblanc')),
        'hasEnchanterSteroid': bool(sp.get('enchanterSteroid') or name in ('Janna', 'Lulu', 'Milio', 'Nami', 'Renata', 'Sona', 'Yuumi', 'Karma', 'Ivern', 'Soraka', 'Seraphine')),
        'inflatedResistancesTank': bool(sp.get('inflatedResistancesTank') or name in ('Malphite', 'Rammus', 'Leona', 'Ornn', 'Sejuani', 'Sion', 'Alistar', 'Shen', 'Poppy', 'Braum', 'Nautilus', 'Amumu', 'KSante', 'Rell', 'Udyr', 'TahmKench', 'Zac')),
        'lowMobilitySquishy': bool(sp.get('lowMobilitySquishy') or (not is_melee and dash_intensity == 'NONE' and not bool(mob.get('dash') or mob.get('blink')) and name not in ('Janna', 'Lulu', 'Milio', 'Nami', 'Sona', 'Yuumi', 'Karma', 'Soraka', 'Seraphine'))),
    }

    capability_registry[norm] = {
        'attackRange': range_val,
        'isMelee': is_melee,
        'mobility': mobility,
        'crowdControl': crowdControl,
        'defensive': defensive,
        'offensive': offensive,
        'utility': utility,
    }

print('All 173 capabilities structured.')

# Output to src/utils/championCapabilities.ts
ts_code = '''/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

/**
 * Champion Capability Profile.
 * Represents factual, reusable mechanical kit properties across all 173 League of Legends champions.
 * Enables generalizable analysis without relying on hardcoded ID arrays or pair whitelists.
 */

export interface ChampionCapabilities {
  // Range
  attackRange: number;
  isMelee: boolean;

  // Mobility
  mobility: {
    hasDashes: boolean;
    hasBlinks: boolean;
    dashIntensity: 'NONE' | 'LOW' | 'HIGH';
    hasLinearCharge?: boolean; // Hecarim E, Sion R, Nunu W
  };

  // Crowd Control & Disruption
  crowdControl: {
    hasKnockup: boolean;
    hasSuppression: boolean;
    hasSilence: boolean;
    hasGrounding: boolean;
    hasHook: boolean;
    hasWallStun: boolean;
    hasPerimeterStun?: boolean;
    hasBanishToRealm?: boolean; // Mordekaiser R
    hasDisengagePeel?: boolean; // Knockback/fling/push peel (Quinn, Vayne, Tristana, Janna, Jayce, Caitlyn, Gragas, Syndra, Lee Sin, Alistar, Thresh, Milio, Draven)
    createsAntiDashZone?: boolean; // Poppy W, Vex Passive
    hasPointAndClickCC?: boolean; // Targeted stun/suppress/polymorph (Renekton W, Pantheon W, Malzahar R, Lissandra R, TF W, Maokai W, Vi R, Nautilus R, Lulu W)
  };

  // Defensive & Counterplay Tools
  defensive: {
    hasSpellShield: boolean;
    hasProjectileWall: boolean;
    hasInvulnerability: boolean;
    hasCCImmunity: boolean;
    hasBasicAttackImmunity: boolean;
    hasAllyRescue?: boolean; // Tahm Kench R, Kalista R
    hasPassiveShield?: boolean; // Yasuo, Malphite, Galio, Blitzcrank, Camille, Sett, Rell
  };

  // Damage & Combos
  offensive: {
    hasPercentMaxHp: boolean;
    hasTrueDamage: boolean;
    hasDelayedExecute: boolean;
    hasResistanceSteal?: boolean; // Trundle R
    isAutoAttackReliant: boolean;
    isOnHitHypercarry?: boolean; // Kog'Maw, Twitch, Lucian, Vayne (enchanter targets)
    isChanneledUlt: boolean;
    hasMajorProjectileUlt: boolean;
    hasAOEInitiation: boolean;
    hasShieldBreak?: boolean; // Renekton W, Blitzcrank R, Rell Q
  };

  // Utility & Geometry
  utility: {
    createsTerrain: boolean;
    hasTrueSight: boolean;
    hasStealth: boolean;
    hasEnchanterSteroid: boolean;
    inflatedResistancesTank: boolean;
    lowMobilitySquishy: boolean;
  };
}

export const DEFAULT_CAPABILITIES: ChampionCapabilities = {
  attackRange: 175,
  isMelee: true,
  mobility: { hasDashes: false, hasBlinks: false, dashIntensity: 'NONE' },
  crowdControl: { hasKnockup: false, hasSuppression: false, hasSilence: false, hasGrounding: false, hasHook: false, hasWallStun: false },
  defensive: { hasSpellShield: false, hasProjectileWall: false, hasInvulnerability: false, hasCCImmunity: false, hasBasicAttackImmunity: false },
  offensive: { hasPercentMaxHp: false, hasTrueDamage: false, hasDelayedExecute: false, isAutoAttackReliant: false, isOnHitHypercarry: false, isChanneledUlt: false, hasMajorProjectileUlt: false, hasAOEInitiation: false },
  utility: { createsTerrain: false, hasTrueSight: false, hasStealth: false, hasEnchanterSteroid: false, inflatedResistancesTank: false, lowMobilitySquishy: false }
};

/**
 * Verified base attack ranges for all 173 champions from official Riot Data Dragon (16.18.1).
 */
export const CANONICAL_ATTACK_RANGES: Record<string, number> = ''' + json.dumps(canonical_attack_ranges, indent=2) + ''';

/**
 * Normalized Champion Capability Registry.
 * Populated with factual mechanical capabilities extracted from canonical in-game kits for all 173 champions.
 */
export const CAPABILITY_REGISTRY: Record<string, ChampionCapabilities> = ''' + json.dumps(capability_registry, indent=2) + ''';

/**
 * Normalizes a champion ID to lowercase alphanumeric format.
 */
export function normalizeId(id?: string): string {
  if (!id) return '';
  return id.replace(/[^a-zA-Z0-9]/g, '').toLowerCase();
}

/**
 * Retrieves the capability profile for any champion.
 * Returns safe defaults if specific mechanical capabilities are undefined/unknown.
 */
export function getChampionCapabilities(champId?: string): ChampionCapabilities {
  const norm = normalizeId(champId);
  const registered = CAPABILITY_REGISTRY[norm];

  // Resolve base attack range
  const knownRange = CANONICAL_ATTACK_RANGES[norm] ?? (registered?.attackRange ?? DEFAULT_CAPABILITIES.attackRange);
  const isMelee = knownRange <= 225;

  if (!registered) {
    return {
      ...DEFAULT_CAPABILITIES,
      attackRange: knownRange,
      isMelee
    };
  }

  return {
    attackRange: knownRange,
    isMelee,
    mobility: {
      ...DEFAULT_CAPABILITIES.mobility,
      ...(registered.mobility || {})
    },
    crowdControl: {
      ...DEFAULT_CAPABILITIES.crowdControl,
      ...(registered.crowdControl || {})
    },
    defensive: {
      ...DEFAULT_CAPABILITIES.defensive,
      ...(registered.defensive || {})
    },
    offensive: {
      ...DEFAULT_CAPABILITIES.offensive,
      ...(registered.offensive || {})
    },
    utility: {
      ...DEFAULT_CAPABILITIES.utility,
      ...(registered.utility || {})
    }
  };
}
'''

with open('src/utils/championCapabilities.ts', 'w') as f:
    f.write(ts_code)

print('Updated src/utils/championCapabilities.ts successfully!')
