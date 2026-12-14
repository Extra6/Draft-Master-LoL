/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export type DamageCategory = 'PHYSICAL' | 'MAGIC' | 'MIXED' | 'TRUE';

export interface AbilityDamageDetail {
  physical: ('P' | 'Q' | 'W' | 'E' | 'R' | 'AA')[];
  magic: ('P' | 'Q' | 'W' | 'E' | 'R' | 'AA')[];
  true: ('P' | 'Q' | 'W' | 'E' | 'R' | 'AA')[];
}

export interface ChampionDamageProfile {
  primaryStyle: DamageCategory;
  dealsPhysical: boolean;
  dealsMagic: boolean;
  dealsTrue: boolean;
  sources: AbilityDamageDetail;
  hasPercentMaxHp?: boolean;
  hasOnHit?: boolean;
}

/**
 * Champion Capability Profile.
 * Represents factual, reusable mechanical kit properties across all 173 League of Legends champions.
 * Enables generalizable analysis without relying on hardcoded ID arrays or pair whitelists.
 */
export interface ChampionCapabilities {
  // Range & Dynamic Attack Profile
  attackRange: number;
  isMelee: boolean;
  attackProfile?: {
    earlyRange: number;
    teamfightRange: number;
    isMeleeEarly: boolean;
    isMeleeTeamfight: boolean;
  };

  // Mobility
  mobility: {
    hasDashes: boolean;
    hasBlinks: boolean;
    dashIntensity: 'NONE' | 'LOW' | 'HIGH';
    hasLinearCharge?: boolean;
    requiresAllyTarget?: boolean;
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
    hasBanishToRealm?: boolean;
    hasDisengagePeel?: boolean;
    createsAntiDashZone?: boolean;
    hasPointAndClickCC?: boolean;
    hasBlind?: boolean;
    hasChannelInterrupt?: boolean;
  };

  // Defensive & Counterplay Tools
  defensive: {
    hasSpellShield: boolean;
    hasProjectileWall: boolean;
    hasInvulnerability: boolean;
    hasUntargetability: boolean;
    hasCCImmunity: boolean;
    hasBasicAttackImmunity: boolean;
    hasAllyRescue?: boolean;
    hasPassiveShield?: boolean;
    hasPerimeterDamageImmunitySelf?: boolean;
    hasDeathPrevention?: boolean;
  };

  // Damage & Combos
  offensive: {
    hasPercentMaxHp: boolean;
    hasTrueDamage: boolean;
    hasDelayedExecute: boolean;
    hasResistanceSteal?: boolean;
    isAutoAttackReliant: boolean;
    isOnHitHypercarry?: boolean;
    isChanneledUlt: boolean;
    isDefensiveChannelUlt?: boolean;
    hasMajorProjectileUlt: boolean;
    hasAOEInitiation: boolean;
    hasShieldBreak?: boolean;
  };

  // Utility & Geometry
  utility: {
    createsTerrain: boolean;
    hasTrueSight: boolean;
    hasStealth: boolean;
    hasEnchanterSteroid: boolean;
    inflatedResistancesTank: boolean;
    lowMobilitySquishy: boolean;
    requiresAttachedHost?: boolean;
  };

  // Damage Profile
  damageProfile: ChampionDamageProfile;
}

export const DEFAULT_CAPABILITIES: ChampionCapabilities = {
  attackRange: 175,
  isMelee: true,
  mobility: { hasDashes: false, hasBlinks: false, dashIntensity: 'NONE' },
  crowdControl: { hasKnockup: false, hasSuppression: false, hasSilence: false, hasGrounding: false, hasHook: false, hasWallStun: false },
  defensive: { hasSpellShield: false, hasProjectileWall: false, hasInvulnerability: false, hasUntargetability: false, hasCCImmunity: false, hasBasicAttackImmunity: false },
  offensive: { hasPercentMaxHp: false, hasTrueDamage: false, hasDelayedExecute: false, isAutoAttackReliant: false, isOnHitHypercarry: false, isChanneledUlt: false, isDefensiveChannelUlt: false, hasMajorProjectileUlt: false, hasAOEInitiation: false },
  utility: { createsTerrain: false, hasTrueSight: false, hasStealth: false, hasEnchanterSteroid: false, inflatedResistancesTank: false, lowMobilitySquishy: false },
  damageProfile: {
    primaryStyle: 'PHYSICAL',
    dealsPhysical: true,
    dealsMagic: false,
    dealsTrue: false,
    sources: { physical: ['AA'], magic: [], true: [] }
  }
};

/**
 * Verified base attack ranges for all 173 champions from official Riot Data Dragon 16.19.1 (Patch 26.19).
 */
export const CANONICAL_ATTACK_RANGES: Record<string, number> = {
  "aatrox": 175,
  "ahri": 550,
  "akali": 125,
  "akshan": 500,
  "alistar": 125,
  "ambessa": 125,
  "amumu": 125,
  "anivia": 600,
  "annie": 625,
  "aphelios": 550,
  "ashe": 600,
  "aurelionsol": 550,
  "aurora": 550,
  "azir": 550,
  "bard": 500,
  "belveth": 150,
  "blitzcrank": 125,
  "brand": 550,
  "braum": 125,
  "briar": 125,
  "caitlyn": 650,
  "camille": 125,
  "cassiopeia": 550,
  "chogath": 125,
  "corki": 550,
  "darius": 175,
  "diana": 150,
  "draven": 550,
  "drmundo": 125,
  "ekko": 125,
  "elise": 550,
  "evelynn": 125,
  "ezreal": 550,
  "fiddlesticks": 480,
  "fiora": 150,
  "fizz": 175,
  "galio": 150,
  "gangplank": 125,
  "garen": 175,
  "gnar": 175,
  "gragas": 125,
  "graves": 425,
  "gwen": 150,
  "hecarim": 175,
  "heimerdinger": 550,
  "hwei": 550,
  "illaoi": 125,
  "irelia": 200,
  "ivern": 475,
  "janna": 550,
  "jarvaniv": 175,
  "jax": 125,
  "jayce": 125,
  "jhin": 550,
  "jinx": 525,
  "kaisa": 525,
  "kalista": 525,
  "karma": 525,
  "karthus": 450,
  "kassadin": 150,
  "katarina": 125,
  "kayle": 175,
  "kayn": 175,
  "kennen": 550,
  "khazix": 125,
  "kindred": 500,
  "kled": 125,
  "kogmaw": 500,
  "ksante": 150,
  "leblanc": 525,
  "leesin": 125,
  "leona": 125,
  "lillia": 325,
  "lissandra": 550,
  "locke": 125,
  "lucian": 500,
  "lulu": 550,
  "lux": 550,
  "malphite": 125,
  "malzahar": 500,
  "maokai": 125,
  "masteryi": 175,
  "mel": 550,
  "milio": 525,
  "missfortune": 550,
  "monkeyking": 175,
  "mordekaiser": 175,
  "morgana": 450,
  "naafiri": 125,
  "nami": 550,
  "nasus": 125,
  "nautilus": 175,
  "neeko": 550,
  "nidalee": 525,
  "nilah": 225,
  "nocturne": 125,
  "nunu": 125,
  "olaf": 125,
  "orianna": 525,
  "ornn": 175,
  "pantheon": 175,
  "poppy": 125,
  "pyke": 150,
  "qiyana": 150,
  "quinn": 525,
  "rakan": 300,
  "rammus": 125,
  "reksai": 175,
  "rell": 175,
  "renata": 550,
  "renekton": 125,
  "rengar": 125,
  "riven": 125,
  "rumble": 125,
  "ryze": 550,
  "samira": 500,
  "sejuani": 150,
  "senna": 600,
  "seraphine": 525,
  "sett": 125,
  "shaco": 125,
  "shen": 125,
  "shyvana": 150,
  "singed": 125,
  "sion": 175,
  "sivir": 500,
  "skarner": 150,
  "smolder": 550,
  "sona": 550,
  "soraka": 550,
  "swain": 525,
  "sylas": 175,
  "syndra": 550,
  "tahmkench": 175,
  "taliyah": 525,
  "talon": 125,
  "taric": 150,
  "teemo": 500,
  "thresh": 450,
  "tristana": 550,
  "trundle": 175,
  "tryndamere": 175,
  "twistedfate": 525,
  "twitch": 550,
  "udyr": 125,
  "urgot": 350,
  "varus": 575,
  "vayne": 550,
  "veigar": 550,
  "velkoz": 525,
  "vex": 550,
  "vi": 125,
  "viego": 200,
  "viktor": 525,
  "vladimir": 450,
  "volibear": 150,
  "warwick": 125,
  "xayah": 525,
  "xerath": 525,
  "xinzhao": 175,
  "yasuo": 175,
  "yone": 175,
  "yorick": 175,
  "yunara": 575,
  "yuumi": 425,
  "zaahen": 175,
  "zac": 175,
  "zed": 125,
  "zeri": 550,
  "ziggs": 550,
  "zilean": 550,
  "zoe": 550,
  "zyra": 575
};

/**
 * Normalized Champion Capability Registry.
 * Populated with factual mechanical capabilities extracted from canonical in-game kits for all 173 champions.
 */
import { CAPABILITIES_PART_1 } from './championCapabilitiesData/capabilities1';
import { CAPABILITIES_PART_2 } from './championCapabilitiesData/capabilities2';
import { CAPABILITIES_PART_3 } from './championCapabilitiesData/capabilities3';
import { CAPABILITIES_PART_4 } from './championCapabilitiesData/capabilities4';
import { CAPABILITIES_PART_5 } from './championCapabilitiesData/capabilities5';

export const CAPABILITY_REGISTRY: Record<string, ChampionCapabilities> = {
  ...CAPABILITIES_PART_1,
  ...CAPABILITIES_PART_2,
  ...CAPABILITIES_PART_3,
  ...CAPABILITIES_PART_4,
  ...CAPABILITIES_PART_5,
};

export function normalizeId(id?: string): string {
  if (!id) return '';
  return id.replace(/[^a-zA-Z0-9]/g, '').toLowerCase();
}

/**
 * Returns factual mechanical capabilities for a given champion ID.
 * Falls back safely to default melee baseline if champion is unmapped.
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
    attackProfile: registered.attackProfile,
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
    },
    damageProfile: registered.damageProfile || DEFAULT_CAPABILITIES.damageProfile
  };
}
