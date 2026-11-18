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
  "azir": 525,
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
export const CAPABILITY_REGISTRY: Record<string, ChampionCapabilities> = {
  "aatrox": {
    "attackRange": 175,
    "isMelee": true,
    "mobility": {
      "hasDashes": true,
      "hasBlinks": false,
      "dashIntensity": "LOW"
    },
    "crowdControl": {
      "hasKnockup": true,
      "hasSuppression": false,
      "hasSilence": false,
      "hasGrounding": false,
      "hasHook": false,
      "hasWallStun": false,
      "hasDisengagePeel": false,
      "createsAntiDashZone": false,
      "hasPointAndClickCC": false
    },
    "defensive": {
      "hasSpellShield": false,
      "hasProjectileWall": false,
      "hasInvulnerability": false,
      "hasUntargetability": false,
      "hasCCImmunity": false,
      "hasBasicAttackImmunity": false,
      "hasPassiveShield": false
    },
    "offensive": {
      "hasPercentMaxHp": true,
      "hasTrueDamage": false,
      "hasDelayedExecute": false,
      "isAutoAttackReliant": false,
      "isChanneledUlt": false,
      "hasMajorProjectileUlt": false,
      "hasAOEInitiation": false,
      "hasShieldBreak": false
    },
    "utility": {
      "createsTerrain": false,
      "hasTrueSight": false,
      "hasStealth": false,
      "hasEnchanterSteroid": false,
      "inflatedResistancesTank": false,
      "lowMobilitySquishy": false
    },
    "damageProfile": {
      "primaryStyle": "PHYSICAL",
      "dealsPhysical": true,
      "dealsMagic": false,
      "dealsTrue": false,
      "sources": {
        "physical": [
          "AA",
          "P",
          "Q",
          "W"
        ],
        "magic": [],
        "true": []
      }
    }
  },
  "ahri": {
    "attackRange": 550,
    "isMelee": false,
    "mobility": {
      "hasDashes": true,
      "hasBlinks": false,
      "dashIntensity": "HIGH"
    },
    "crowdControl": {
      "hasKnockup": false,
      "hasSuppression": false,
      "hasSilence": false,
      "hasGrounding": false,
      "hasHook": false,
      "hasWallStun": false,
      "hasDisengagePeel": false,
      "createsAntiDashZone": false,
      "hasPointAndClickCC": false
    },
    "defensive": {
      "hasSpellShield": false,
      "hasProjectileWall": false,
      "hasInvulnerability": false,
      "hasUntargetability": false,
      "hasCCImmunity": false,
      "hasBasicAttackImmunity": false,
      "hasPassiveShield": false
    },
    "offensive": {
      "hasPercentMaxHp": false,
      "hasTrueDamage": true,
      "hasDelayedExecute": false,
      "isAutoAttackReliant": false,
      "isChanneledUlt": false,
      "hasMajorProjectileUlt": true,
      "hasAOEInitiation": false,
      "hasShieldBreak": false
    },
    "utility": {
      "createsTerrain": false,
      "hasTrueSight": false,
      "hasStealth": false,
      "hasEnchanterSteroid": false,
      "inflatedResistancesTank": false,
      "lowMobilitySquishy": false
    },
    "damageProfile": {
      "primaryStyle": "MAGIC",
      "dealsPhysical": true,
      "dealsMagic": true,
      "dealsTrue": true,
      "sources": {
        "physical": [
          "AA"
        ],
        "magic": [
          "Q",
          "W",
          "E",
          "R"
        ],
        "true": [
          "Q"
        ]
      }
    }
  },
  "akali": {
    "attackRange": 125,
    "isMelee": true,
    "mobility": {
      "hasDashes": true,
      "hasBlinks": false,
      "dashIntensity": "HIGH"
    },
    "crowdControl": {
      "hasKnockup": false,
      "hasSuppression": false,
      "hasSilence": false,
      "hasGrounding": false,
      "hasHook": false,
      "hasWallStun": false,
      "hasDisengagePeel": false,
      "createsAntiDashZone": false,
      "hasPointAndClickCC": false
    },
    "defensive": {
      "hasSpellShield": false,
      "hasProjectileWall": false,
      "hasInvulnerability": false,
      "hasUntargetability": false,
      "hasCCImmunity": false,
      "hasBasicAttackImmunity": false,
      "hasPassiveShield": false
    },
    "offensive": {
      "hasPercentMaxHp": false,
      "hasTrueDamage": false,
      "hasDelayedExecute": true,
      "isAutoAttackReliant": false,
      "isChanneledUlt": false,
      "hasMajorProjectileUlt": false,
      "hasAOEInitiation": false,
      "hasShieldBreak": false
    },
    "utility": {
      "createsTerrain": false,
      "hasTrueSight": false,
      "hasStealth": true,
      "hasEnchanterSteroid": false,
      "inflatedResistancesTank": false,
      "lowMobilitySquishy": false
    },
    "damageProfile": {
      "primaryStyle": "MAGIC",
      "dealsPhysical": true,
      "dealsMagic": true,
      "dealsTrue": false,
      "sources": {
        "physical": [
          "AA",
          "R"
        ],
        "magic": [
          "P",
          "Q",
          "E",
          "R"
        ],
        "true": []
      }
    }
  },
  "akshan": {
    "attackRange": 500,
    "isMelee": false,
    "mobility": {
      "hasDashes": true,
      "hasBlinks": false,
      "dashIntensity": "HIGH"
    },
    "crowdControl": {
      "hasKnockup": false,
      "hasSuppression": false,
      "hasSilence": false,
      "hasGrounding": false,
      "hasHook": false,
      "hasWallStun": false,
      "hasDisengagePeel": false,
      "createsAntiDashZone": false,
      "hasPointAndClickCC": false
    },
    "defensive": {
      "hasSpellShield": false,
      "hasProjectileWall": false,
      "hasInvulnerability": false,
      "hasUntargetability": false,
      "hasCCImmunity": false,
      "hasBasicAttackImmunity": false,
      "hasPassiveShield": false
    },
    "offensive": {
      "hasPercentMaxHp": false,
      "hasTrueDamage": false,
      "hasDelayedExecute": false,
      "isAutoAttackReliant": true,
      "isChanneledUlt": true,
      "hasMajorProjectileUlt": true,
      "hasAOEInitiation": false,
      "hasShieldBreak": false
    },
    "utility": {
      "createsTerrain": false,
      "hasTrueSight": false,
      "hasStealth": true,
      "hasEnchanterSteroid": false,
      "inflatedResistancesTank": false,
      "lowMobilitySquishy": false
    },
    "damageProfile": {
      "primaryStyle": "PHYSICAL",
      "dealsPhysical": true,
      "dealsMagic": false,
      "dealsTrue": false,
      "sources": {
        "physical": [
          "AA",
          "P",
          "Q",
          "E",
          "R"
        ],
        "magic": [],
        "true": []
      }
    }
  },
  "alistar": {
    "attackRange": 125,
    "isMelee": true,
    "mobility": {
      "hasDashes": true,
      "hasBlinks": false,
      "dashIntensity": "LOW"
    },
    "crowdControl": {
      "hasKnockup": true,
      "hasSuppression": false,
      "hasSilence": false,
      "hasGrounding": false,
      "hasHook": false,
      "hasWallStun": false,
      "hasDisengagePeel": true,
      "createsAntiDashZone": false,
      "hasPointAndClickCC": false
    },
    "defensive": {
      "hasSpellShield": false,
      "hasProjectileWall": false,
      "hasInvulnerability": false,
      "hasUntargetability": false,
      "hasCCImmunity": false,
      "hasBasicAttackImmunity": false,
      "hasPassiveShield": false
    },
    "offensive": {
      "hasPercentMaxHp": false,
      "hasTrueDamage": false,
      "hasDelayedExecute": false,
      "isAutoAttackReliant": false,
      "isChanneledUlt": false,
      "hasMajorProjectileUlt": false,
      "hasAOEInitiation": false,
      "hasShieldBreak": false
    },
    "utility": {
      "createsTerrain": false,
      "hasTrueSight": false,
      "hasStealth": false,
      "hasEnchanterSteroid": false,
      "inflatedResistancesTank": true,
      "lowMobilitySquishy": false
    },
    "damageProfile": {
      "primaryStyle": "MAGIC",
      "dealsPhysical": true,
      "dealsMagic": true,
      "dealsTrue": false,
      "sources": {
        "physical": [
          "AA"
        ],
        "magic": [
          "Q",
          "W",
          "E"
        ],
        "true": []
      }
    }
  },
  "ambessa": {
    "attackRange": 125,
    "isMelee": true,
    "mobility": {
      "hasDashes": true,
      "hasBlinks": false,
      "dashIntensity": "HIGH"
    },
    "crowdControl": {
      "hasKnockup": false,
      "hasSuppression": true,
      "hasSilence": false,
      "hasGrounding": false,
      "hasHook": false,
      "hasWallStun": false,
      "hasDisengagePeel": false,
      "createsAntiDashZone": false,
      "hasPointAndClickCC": false
    },
    "defensive": {
      "hasSpellShield": false,
      "hasProjectileWall": false,
      "hasInvulnerability": false,
      "hasUntargetability": false,
      "hasCCImmunity": false,
      "hasBasicAttackImmunity": false,
      "hasPassiveShield": false
    },
    "offensive": {
      "hasPercentMaxHp": false,
      "hasTrueDamage": false,
      "hasDelayedExecute": false,
      "isAutoAttackReliant": false,
      "isChanneledUlt": false,
      "hasMajorProjectileUlt": false,
      "hasAOEInitiation": false,
      "hasShieldBreak": false
    },
    "utility": {
      "createsTerrain": false,
      "hasTrueSight": false,
      "hasStealth": false,
      "hasEnchanterSteroid": false,
      "inflatedResistancesTank": false,
      "lowMobilitySquishy": false
    },
    "damageProfile": {
      "primaryStyle": "PHYSICAL",
      "dealsPhysical": true,
      "dealsMagic": false,
      "dealsTrue": false,
      "sources": {
        "physical": [
          "AA",
          "P",
          "Q",
          "W",
          "E",
          "R"
        ],
        "magic": [],
        "true": []
      }
    }
  },
  "amumu": {
    "attackRange": 125,
    "isMelee": true,
    "mobility": {
      "hasDashes": true,
      "hasBlinks": false,
      "dashIntensity": "LOW"
    },
    "crowdControl": {
      "hasKnockup": false,
      "hasSuppression": false,
      "hasSilence": false,
      "hasGrounding": false,
      "hasHook": false,
      "hasWallStun": false,
      "hasDisengagePeel": false,
      "createsAntiDashZone": false,
      "hasPointAndClickCC": false
    },
    "defensive": {
      "hasSpellShield": false,
      "hasProjectileWall": false,
      "hasInvulnerability": false,
      "hasUntargetability": false,
      "hasCCImmunity": false,
      "hasBasicAttackImmunity": false,
      "hasPassiveShield": false
    },
    "offensive": {
      "hasPercentMaxHp": true,
      "hasTrueDamage": true,
      "hasDelayedExecute": false,
      "isAutoAttackReliant": false,
      "isChanneledUlt": false,
      "hasMajorProjectileUlt": false,
      "hasAOEInitiation": true,
      "hasShieldBreak": false
    },
    "utility": {
      "createsTerrain": false,
      "hasTrueSight": false,
      "hasStealth": false,
      "hasEnchanterSteroid": false,
      "inflatedResistancesTank": true,
      "lowMobilitySquishy": false
    },
    "damageProfile": {
      "primaryStyle": "MAGIC",
      "dealsPhysical": true,
      "dealsMagic": true,
      "dealsTrue": true,
      "sources": {
        "physical": [
          "AA"
        ],
        "magic": [
          "Q",
          "W",
          "E",
          "R"
        ],
        "true": [
          "P"
        ]
      }
    }
  },
  "anivia": {
    "attackRange": 600,
    "isMelee": false,
    "mobility": {
      "hasDashes": false,
      "hasBlinks": false,
      "dashIntensity": "NONE"
    },
    "crowdControl": {
      "hasKnockup": false,
      "hasSuppression": false,
      "hasSilence": false,
      "hasGrounding": false,
      "hasHook": false,
      "hasWallStun": false,
      "hasDisengagePeel": false,
      "createsAntiDashZone": false,
      "hasPointAndClickCC": false
    },
    "defensive": {
      "hasSpellShield": false,
      "hasProjectileWall": false,
      "hasInvulnerability": false,
      "hasUntargetability": false,
      "hasCCImmunity": false,
      "hasBasicAttackImmunity": false,
      "hasPassiveShield": false
    },
    "offensive": {
      "hasPercentMaxHp": false,
      "hasTrueDamage": false,
      "hasDelayedExecute": false,
      "isAutoAttackReliant": false,
      "isChanneledUlt": true,
      "hasMajorProjectileUlt": false,
      "hasAOEInitiation": false,
      "hasShieldBreak": false
    },
    "utility": {
      "createsTerrain": true,
      "hasTrueSight": false,
      "hasStealth": false,
      "hasEnchanterSteroid": false,
      "inflatedResistancesTank": false,
      "lowMobilitySquishy": true
    },
    "damageProfile": {
      "primaryStyle": "MAGIC",
      "dealsPhysical": true,
      "dealsMagic": true,
      "dealsTrue": false,
      "sources": {
        "physical": [
          "AA"
        ],
        "magic": [
          "Q",
          "E",
          "R"
        ],
        "true": []
      }
    }
  },
  "annie": {
    "attackRange": 625,
    "isMelee": false,
    "mobility": {
      "hasDashes": false,
      "hasBlinks": false,
      "dashIntensity": "NONE"
    },
    "crowdControl": {
      "hasKnockup": false,
      "hasSuppression": false,
      "hasSilence": false,
      "hasGrounding": false,
      "hasHook": false,
      "hasWallStun": false,
      "hasDisengagePeel": false,
      "createsAntiDashZone": false,
      "hasPointAndClickCC": true
    },
    "defensive": {
      "hasSpellShield": false,
      "hasProjectileWall": false,
      "hasInvulnerability": false,
      "hasUntargetability": false,
      "hasCCImmunity": false,
      "hasBasicAttackImmunity": false,
      "hasPassiveShield": false
    },
    "offensive": {
      "hasPercentMaxHp": false,
      "hasTrueDamage": false,
      "hasDelayedExecute": false,
      "isAutoAttackReliant": false,
      "isChanneledUlt": false,
      "hasMajorProjectileUlt": false,
      "hasAOEInitiation": true,
      "hasShieldBreak": false
    },
    "utility": {
      "createsTerrain": false,
      "hasTrueSight": false,
      "hasStealth": false,
      "hasEnchanterSteroid": false,
      "inflatedResistancesTank": false,
      "lowMobilitySquishy": true
    },
    "damageProfile": {
      "primaryStyle": "MAGIC",
      "dealsPhysical": true,
      "dealsMagic": true,
      "dealsTrue": false,
      "sources": {
        "physical": [
          "AA"
        ],
        "magic": [
          "Q",
          "W",
          "E",
          "R"
        ],
        "true": []
      }
    }
  },
  "aphelios": {
    "attackRange": 550,
    "isMelee": false,
    "mobility": {
      "hasDashes": false,
      "hasBlinks": false,
      "dashIntensity": "NONE"
    },
    "crowdControl": {
      "hasKnockup": false,
      "hasSuppression": false,
      "hasSilence": false,
      "hasGrounding": false,
      "hasHook": false,
      "hasWallStun": false,
      "hasDisengagePeel": false,
      "createsAntiDashZone": false,
      "hasPointAndClickCC": false
    },
    "defensive": {
      "hasSpellShield": false,
      "hasProjectileWall": false,
      "hasInvulnerability": false,
      "hasUntargetability": false,
      "hasCCImmunity": false,
      "hasBasicAttackImmunity": false,
      "hasPassiveShield": false
    },
    "offensive": {
      "hasPercentMaxHp": false,
      "hasTrueDamage": false,
      "hasDelayedExecute": false,
      "isAutoAttackReliant": true,
      "isChanneledUlt": false,
      "hasMajorProjectileUlt": true,
      "hasAOEInitiation": false,
      "hasShieldBreak": false,
      "isOnHitHypercarry": true
    },
    "utility": {
      "createsTerrain": false,
      "hasTrueSight": false,
      "hasStealth": false,
      "hasEnchanterSteroid": false,
      "inflatedResistancesTank": false,
      "lowMobilitySquishy": true
    },
    "damageProfile": {
      "primaryStyle": "PHYSICAL",
      "dealsPhysical": true,
      "dealsMagic": true,
      "dealsTrue": false,
      "sources": {
        "physical": [
          "AA",
          "P",
          "Q",
          "R"
        ],
        "magic": [
          "Q"
        ],
        "true": []
      }
    }
  },
  "ashe": {
    "attackRange": 600,
    "isMelee": false,
    "mobility": {
      "hasDashes": false,
      "hasBlinks": false,
      "dashIntensity": "NONE"
    },
    "crowdControl": {
      "hasKnockup": false,
      "hasSuppression": false,
      "hasSilence": false,
      "hasGrounding": false,
      "hasHook": false,
      "hasWallStun": false,
      "hasDisengagePeel": false,
      "createsAntiDashZone": false,
      "hasPointAndClickCC": false
    },
    "defensive": {
      "hasSpellShield": false,
      "hasProjectileWall": false,
      "hasInvulnerability": false,
      "hasUntargetability": false,
      "hasCCImmunity": false,
      "hasBasicAttackImmunity": false,
      "hasPassiveShield": false
    },
    "offensive": {
      "hasPercentMaxHp": false,
      "hasTrueDamage": false,
      "hasDelayedExecute": false,
      "isAutoAttackReliant": true,
      "isChanneledUlt": false,
      "hasMajorProjectileUlt": true,
      "hasAOEInitiation": false,
      "hasShieldBreak": false
    },
    "utility": {
      "createsTerrain": false,
      "hasTrueSight": false,
      "hasStealth": false,
      "hasEnchanterSteroid": false,
      "inflatedResistancesTank": false,
      "lowMobilitySquishy": true
    },
    "damageProfile": {
      "primaryStyle": "PHYSICAL",
      "dealsPhysical": true,
      "dealsMagic": true,
      "dealsTrue": false,
      "sources": {
        "physical": [
          "AA",
          "P",
          "Q",
          "W"
        ],
        "magic": [
          "R"
        ],
        "true": []
      }
    }
  },
  "aurelionsol": {
    "attackRange": 550,
    "isMelee": false,
    "mobility": {
      "hasDashes": false,
      "hasBlinks": false,
      "dashIntensity": "LOW"
    },
    "crowdControl": {
      "hasKnockup": true,
      "hasSuppression": false,
      "hasSilence": false,
      "hasGrounding": false,
      "hasHook": false,
      "hasWallStun": false,
      "hasDisengagePeel": false,
      "createsAntiDashZone": false,
      "hasPointAndClickCC": false
    },
    "defensive": {
      "hasSpellShield": false,
      "hasProjectileWall": false,
      "hasInvulnerability": false,
      "hasUntargetability": false,
      "hasCCImmunity": false,
      "hasBasicAttackImmunity": false,
      "hasPassiveShield": false
    },
    "offensive": {
      "hasPercentMaxHp": true,
      "hasTrueDamage": false,
      "hasDelayedExecute": false,
      "isAutoAttackReliant": false,
      "isChanneledUlt": false,
      "hasMajorProjectileUlt": false,
      "hasAOEInitiation": true,
      "hasShieldBreak": false
    },
    "utility": {
      "createsTerrain": false,
      "hasTrueSight": false,
      "hasStealth": false,
      "hasEnchanterSteroid": false,
      "inflatedResistancesTank": false,
      "lowMobilitySquishy": false
    },
    "damageProfile": {
      "primaryStyle": "MAGIC",
      "dealsPhysical": true,
      "dealsMagic": true,
      "dealsTrue": false,
      "sources": {
        "physical": [
          "AA"
        ],
        "magic": [
          "P",
          "Q",
          "E",
          "R"
        ],
        "true": []
      }
    }
  },
  "aurora": {
    "attackRange": 550,
    "isMelee": false,
    "mobility": {
      "hasDashes": true,
      "hasBlinks": false,
      "dashIntensity": "HIGH"
    },
    "crowdControl": {
      "hasKnockup": false,
      "hasSuppression": false,
      "hasSilence": false,
      "hasGrounding": false,
      "hasHook": false,
      "hasWallStun": false,
      "hasDisengagePeel": false,
      "createsAntiDashZone": false,
      "hasPointAndClickCC": false
    },
    "defensive": {
      "hasSpellShield": false,
      "hasProjectileWall": false,
      "hasInvulnerability": false,
      "hasUntargetability": false,
      "hasCCImmunity": false,
      "hasBasicAttackImmunity": false,
      "hasPassiveShield": false
    },
    "offensive": {
      "hasPercentMaxHp": true,
      "hasTrueDamage": false,
      "hasDelayedExecute": false,
      "isAutoAttackReliant": false,
      "isChanneledUlt": false,
      "hasMajorProjectileUlt": false,
      "hasAOEInitiation": true,
      "hasShieldBreak": false
    },
    "utility": {
      "createsTerrain": false,
      "hasTrueSight": false,
      "hasStealth": true,
      "hasEnchanterSteroid": false,
      "inflatedResistancesTank": false,
      "lowMobilitySquishy": false
    },
    "damageProfile": {
      "primaryStyle": "MAGIC",
      "dealsPhysical": true,
      "dealsMagic": true,
      "dealsTrue": false,
      "sources": {
        "physical": [
          "AA"
        ],
        "magic": [
          "P",
          "Q",
          "E",
          "R"
        ],
        "true": []
      }
    }
  },
  "azir": {
    "attackRange": 525,
    "isMelee": false,
    "mobility": {
      "hasDashes": true,
      "hasBlinks": false,
      "dashIntensity": "LOW"
    },
    "crowdControl": {
      "hasKnockup": true,
      "hasSuppression": false,
      "hasSilence": false,
      "hasGrounding": false,
      "hasHook": false,
      "hasWallStun": false,
      "hasDisengagePeel": true,
      "createsAntiDashZone": false,
      "hasPointAndClickCC": false
    },
    "defensive": {
      "hasSpellShield": false,
      "hasProjectileWall": false,
      "hasInvulnerability": false,
      "hasUntargetability": false,
      "hasCCImmunity": false,
      "hasBasicAttackImmunity": false,
      "hasPassiveShield": false
    },
    "offensive": {
      "hasPercentMaxHp": false,
      "hasTrueDamage": false,
      "hasDelayedExecute": false,
      "isAutoAttackReliant": false,
      "isChanneledUlt": false,
      "hasMajorProjectileUlt": false,
      "hasAOEInitiation": true,
      "hasShieldBreak": false
    },
    "utility": {
      "createsTerrain": true,
      "hasTrueSight": false,
      "hasStealth": false,
      "hasEnchanterSteroid": false,
      "inflatedResistancesTank": false,
      "lowMobilitySquishy": false
    },
    "damageProfile": {
      "primaryStyle": "MAGIC",
      "dealsPhysical": true,
      "dealsMagic": true,
      "dealsTrue": false,
      "sources": {
        "physical": [
          "AA"
        ],
        "magic": [
          "Q",
          "W",
          "E",
          "R"
        ],
        "true": []
      }
    }
  },
  "bard": {
    "attackRange": 500,
    "isMelee": false,
    "mobility": {
      "hasDashes": false,
      "hasBlinks": false,
      "dashIntensity": "LOW"
    },
    "crowdControl": {
      "hasKnockup": false,
      "hasSuppression": false,
      "hasSilence": false,
      "hasGrounding": false,
      "hasHook": false,
      "hasWallStun": false,
      "hasDisengagePeel": false,
      "createsAntiDashZone": false,
      "hasPointAndClickCC": false
    },
    "defensive": {
      "hasSpellShield": false,
      "hasProjectileWall": false,
      "hasInvulnerability": true,
      "hasUntargetability": false,
      "hasCCImmunity": false,
      "hasBasicAttackImmunity": false,
      "hasPassiveShield": false
    },
    "offensive": {
      "hasPercentMaxHp": false,
      "hasTrueDamage": false,
      "hasDelayedExecute": false,
      "isAutoAttackReliant": false,
      "isChanneledUlt": false,
      "hasMajorProjectileUlt": false,
      "hasAOEInitiation": false,
      "hasShieldBreak": false
    },
    "utility": {
      "createsTerrain": false,
      "hasTrueSight": false,
      "hasStealth": false,
      "hasEnchanterSteroid": false,
      "inflatedResistancesTank": false,
      "lowMobilitySquishy": false
    },
    "damageProfile": {
      "primaryStyle": "MAGIC",
      "dealsPhysical": true,
      "dealsMagic": true,
      "dealsTrue": false,
      "sources": {
        "physical": [
          "AA"
        ],
        "magic": [
          "P",
          "Q"
        ],
        "true": []
      }
    }
  },
  "belveth": {
    "attackRange": 150,
    "isMelee": true,
    "mobility": {
      "hasDashes": true,
      "hasBlinks": false,
      "dashIntensity": "HIGH"
    },
    "crowdControl": {
      "hasKnockup": true,
      "hasSuppression": false,
      "hasSilence": false,
      "hasGrounding": false,
      "hasHook": false,
      "hasWallStun": false,
      "hasDisengagePeel": false,
      "createsAntiDashZone": false,
      "hasPointAndClickCC": false
    },
    "defensive": {
      "hasSpellShield": false,
      "hasProjectileWall": false,
      "hasInvulnerability": false,
      "hasUntargetability": false,
      "hasCCImmunity": false,
      "hasBasicAttackImmunity": false,
      "hasPassiveShield": false
    },
    "offensive": {
      "hasPercentMaxHp": false,
      "hasTrueDamage": true,
      "hasDelayedExecute": false,
      "isAutoAttackReliant": true,
      "isChanneledUlt": false,
      "hasMajorProjectileUlt": false,
      "hasAOEInitiation": false,
      "hasShieldBreak": false
    },
    "utility": {
      "createsTerrain": false,
      "hasTrueSight": false,
      "hasStealth": false,
      "hasEnchanterSteroid": false,
      "inflatedResistancesTank": false,
      "lowMobilitySquishy": false
    },
    "damageProfile": {
      "primaryStyle": "MIXED",
      "dealsPhysical": true,
      "dealsMagic": true,
      "dealsTrue": true,
      "sources": {
        "physical": [
          "AA",
          "Q",
          "E"
        ],
        "magic": [
          "W"
        ],
        "true": [
          "P",
          "R"
        ]
      }
    }
  },
  "blitzcrank": {
    "attackRange": 125,
    "isMelee": true,
    "mobility": {
      "hasDashes": false,
      "hasBlinks": false,
      "dashIntensity": "LOW"
    },
    "crowdControl": {
      "hasKnockup": true,
      "hasSuppression": false,
      "hasSilence": true,
      "hasGrounding": false,
      "hasHook": true,
      "hasWallStun": false,
      "hasDisengagePeel": false,
      "createsAntiDashZone": false,
      "hasPointAndClickCC": false
    },
    "defensive": {
      "hasSpellShield": false,
      "hasProjectileWall": false,
      "hasInvulnerability": false,
      "hasUntargetability": false,
      "hasCCImmunity": false,
      "hasBasicAttackImmunity": false,
      "hasPassiveShield": true
    },
    "offensive": {
      "hasPercentMaxHp": false,
      "hasTrueDamage": false,
      "hasDelayedExecute": false,
      "isAutoAttackReliant": false,
      "isChanneledUlt": false,
      "hasMajorProjectileUlt": false,
      "hasAOEInitiation": false,
      "hasShieldBreak": true
    },
    "utility": {
      "createsTerrain": false,
      "hasTrueSight": false,
      "hasStealth": false,
      "hasEnchanterSteroid": false,
      "inflatedResistancesTank": false,
      "lowMobilitySquishy": false
    },
    "damageProfile": {
      "primaryStyle": "MAGIC",
      "dealsPhysical": true,
      "dealsMagic": true,
      "dealsTrue": false,
      "sources": {
        "physical": [
          "AA",
          "E"
        ],
        "magic": [
          "Q",
          "R"
        ],
        "true": []
      }
    }
  },
  "brand": {
    "attackRange": 550,
    "isMelee": false,
    "mobility": {
      "hasDashes": false,
      "hasBlinks": false,
      "dashIntensity": "NONE"
    },
    "crowdControl": {
      "hasKnockup": false,
      "hasSuppression": false,
      "hasSilence": false,
      "hasGrounding": false,
      "hasHook": false,
      "hasWallStun": false,
      "hasDisengagePeel": false,
      "createsAntiDashZone": false,
      "hasPointAndClickCC": false
    },
    "defensive": {
      "hasSpellShield": false,
      "hasProjectileWall": false,
      "hasInvulnerability": false,
      "hasUntargetability": false,
      "hasCCImmunity": false,
      "hasBasicAttackImmunity": false,
      "hasPassiveShield": false
    },
    "offensive": {
      "hasPercentMaxHp": true,
      "hasTrueDamage": false,
      "hasDelayedExecute": false,
      "isAutoAttackReliant": false,
      "isChanneledUlt": false,
      "hasMajorProjectileUlt": true,
      "hasAOEInitiation": true,
      "hasShieldBreak": false
    },
    "utility": {
      "createsTerrain": false,
      "hasTrueSight": false,
      "hasStealth": false,
      "hasEnchanterSteroid": false,
      "inflatedResistancesTank": false,
      "lowMobilitySquishy": true
    },
    "damageProfile": {
      "primaryStyle": "MAGIC",
      "dealsPhysical": true,
      "dealsMagic": true,
      "dealsTrue": false,
      "sources": {
        "physical": [
          "AA"
        ],
        "magic": [
          "P",
          "Q",
          "W",
          "E",
          "R"
        ],
        "true": []
      }
    }
  },
  "braum": {
    "attackRange": 125,
    "isMelee": true,
    "mobility": {
      "hasDashes": true,
      "hasBlinks": false,
      "dashIntensity": "LOW",
      "requiresAllyTarget": true
    },
    "crowdControl": {
      "hasKnockup": true,
      "hasSuppression": false,
      "hasSilence": false,
      "hasGrounding": false,
      "hasHook": false,
      "hasWallStun": false,
      "hasDisengagePeel": false,
      "createsAntiDashZone": false,
      "hasPointAndClickCC": false
    },
    "defensive": {
      "hasSpellShield": false,
      "hasProjectileWall": true,
      "hasInvulnerability": false,
      "hasUntargetability": false,
      "hasCCImmunity": false,
      "hasBasicAttackImmunity": false,
      "hasPassiveShield": false
    },
    "offensive": {
      "hasPercentMaxHp": false,
      "hasTrueDamage": false,
      "hasDelayedExecute": false,
      "isAutoAttackReliant": false,
      "isChanneledUlt": false,
      "hasMajorProjectileUlt": true,
      "hasAOEInitiation": false,
      "hasShieldBreak": false
    },
    "utility": {
      "createsTerrain": false,
      "hasTrueSight": false,
      "hasStealth": false,
      "hasEnchanterSteroid": false,
      "inflatedResistancesTank": true,
      "lowMobilitySquishy": false
    },
    "damageProfile": {
      "primaryStyle": "MAGIC",
      "dealsPhysical": true,
      "dealsMagic": true,
      "dealsTrue": false,
      "sources": {
        "physical": [
          "AA"
        ],
        "magic": [
          "P",
          "Q",
          "R"
        ],
        "true": []
      }
    }
  },
  "briar": {
    "attackRange": 125,
    "isMelee": true,
    "mobility": {
      "hasDashes": true,
      "hasBlinks": false,
      "dashIntensity": "HIGH"
    },
    "crowdControl": {
      "hasKnockup": false,
      "hasSuppression": false,
      "hasSilence": false,
      "hasGrounding": false,
      "hasHook": false,
      "hasWallStun": true,
      "hasDisengagePeel": false,
      "createsAntiDashZone": false,
      "hasPointAndClickCC": false
    },
    "defensive": {
      "hasSpellShield": false,
      "hasProjectileWall": false,
      "hasInvulnerability": false,
      "hasUntargetability": false,
      "hasCCImmunity": false,
      "hasBasicAttackImmunity": false,
      "hasPassiveShield": false
    },
    "offensive": {
      "hasPercentMaxHp": false,
      "hasTrueDamage": false,
      "hasDelayedExecute": false,
      "isAutoAttackReliant": false,
      "isChanneledUlt": false,
      "hasMajorProjectileUlt": true,
      "hasAOEInitiation": false,
      "hasShieldBreak": false
    },
    "utility": {
      "createsTerrain": false,
      "hasTrueSight": false,
      "hasStealth": false,
      "hasEnchanterSteroid": false,
      "inflatedResistancesTank": false,
      "lowMobilitySquishy": false
    },
    "damageProfile": {
      "primaryStyle": "PHYSICAL",
      "dealsPhysical": true,
      "dealsMagic": true,
      "dealsTrue": false,
      "sources": {
        "physical": [
          "AA",
          "P",
          "Q",
          "W",
          "R"
        ],
        "magic": [
          "E",
          "R"
        ],
        "true": []
      }
    }
  },
  "caitlyn": {
    "attackRange": 650,
    "isMelee": false,
    "mobility": {
      "hasDashes": true,
      "hasBlinks": false,
      "dashIntensity": "LOW"
    },
    "crowdControl": {
      "hasKnockup": false,
      "hasSuppression": false,
      "hasSilence": false,
      "hasGrounding": false,
      "hasHook": false,
      "hasWallStun": false,
      "hasDisengagePeel": true,
      "createsAntiDashZone": false,
      "hasPointAndClickCC": false
    },
    "defensive": {
      "hasSpellShield": false,
      "hasProjectileWall": false,
      "hasInvulnerability": false,
      "hasUntargetability": false,
      "hasCCImmunity": false,
      "hasBasicAttackImmunity": false,
      "hasPassiveShield": false
    },
    "offensive": {
      "hasPercentMaxHp": false,
      "hasTrueDamage": false,
      "hasDelayedExecute": false,
      "isAutoAttackReliant": true,
      "isChanneledUlt": false,
      "hasMajorProjectileUlt": true,
      "hasAOEInitiation": false,
      "hasShieldBreak": false
    },
    "utility": {
      "createsTerrain": false,
      "hasTrueSight": true,
      "hasStealth": false,
      "hasEnchanterSteroid": false,
      "inflatedResistancesTank": false,
      "lowMobilitySquishy": false
    },
    "damageProfile": {
      "primaryStyle": "PHYSICAL",
      "dealsPhysical": true,
      "dealsMagic": true,
      "dealsTrue": false,
      "sources": {
        "physical": [
          "AA",
          "P",
          "Q",
          "R"
        ],
        "magic": [
          "E"
        ],
        "true": []
      }
    }
  },
  "camille": {
    "attackRange": 125,
    "isMelee": true,
    "mobility": {
      "hasDashes": true,
      "hasBlinks": false,
      "dashIntensity": "HIGH"
    },
    "crowdControl": {
      "hasKnockup": false,
      "hasSuppression": false,
      "hasSilence": false,
      "hasGrounding": false,
      "hasHook": false,
      "hasWallStun": false,
      "hasDisengagePeel": false,
      "createsAntiDashZone": false,
      "hasPointAndClickCC": false
    },
    "defensive": {
      "hasSpellShield": false,
      "hasProjectileWall": false,
      "hasInvulnerability": false,
      "hasUntargetability": true,
      "hasCCImmunity": false,
      "hasBasicAttackImmunity": false,
      "hasPassiveShield": true
    },
    "offensive": {
      "hasPercentMaxHp": true,
      "hasTrueDamage": true,
      "hasDelayedExecute": false,
      "isAutoAttackReliant": true,
      "isChanneledUlt": false,
      "hasMajorProjectileUlt": false,
      "hasAOEInitiation": false,
      "hasShieldBreak": false
    },
    "utility": {
      "createsTerrain": false,
      "hasTrueSight": false,
      "hasStealth": false,
      "hasEnchanterSteroid": false,
      "inflatedResistancesTank": false,
      "lowMobilitySquishy": false
    },
    "damageProfile": {
      "primaryStyle": "TRUE",
      "dealsPhysical": true,
      "dealsMagic": true,
      "dealsTrue": true,
      "sources": {
        "physical": [
          "AA",
          "Q",
          "W",
          "E"
        ],
        "magic": [
          "R"
        ],
        "true": [
          "Q"
        ]
      }
    }
  },
  "cassiopeia": {
    "attackRange": 550,
    "isMelee": false,
    "mobility": {
      "hasDashes": false,
      "hasBlinks": false,
      "dashIntensity": "NONE"
    },
    "crowdControl": {
      "hasKnockup": false,
      "hasSuppression": false,
      "hasSilence": false,
      "hasGrounding": true,
      "hasHook": false,
      "hasWallStun": false,
      "hasDisengagePeel": false,
      "createsAntiDashZone": false,
      "hasPointAndClickCC": false
    },
    "defensive": {
      "hasSpellShield": false,
      "hasProjectileWall": false,
      "hasInvulnerability": false,
      "hasUntargetability": false,
      "hasCCImmunity": false,
      "hasBasicAttackImmunity": false,
      "hasPassiveShield": false
    },
    "offensive": {
      "hasPercentMaxHp": false,
      "hasTrueDamage": false,
      "hasDelayedExecute": false,
      "isAutoAttackReliant": false,
      "isChanneledUlt": false,
      "hasMajorProjectileUlt": false,
      "hasAOEInitiation": false,
      "hasShieldBreak": false
    },
    "utility": {
      "createsTerrain": false,
      "hasTrueSight": false,
      "hasStealth": false,
      "hasEnchanterSteroid": false,
      "inflatedResistancesTank": false,
      "lowMobilitySquishy": true
    },
    "damageProfile": {
      "primaryStyle": "MAGIC",
      "dealsPhysical": true,
      "dealsMagic": true,
      "dealsTrue": false,
      "sources": {
        "physical": [
          "AA"
        ],
        "magic": [
          "Q",
          "W",
          "E",
          "R"
        ],
        "true": []
      }
    }
  },
  "chogath": {
    "attackRange": 125,
    "isMelee": true,
    "mobility": {
      "hasDashes": false,
      "hasBlinks": false,
      "dashIntensity": "NONE"
    },
    "crowdControl": {
      "hasKnockup": true,
      "hasSuppression": false,
      "hasSilence": true,
      "hasGrounding": false,
      "hasHook": false,
      "hasWallStun": false,
      "hasDisengagePeel": false,
      "createsAntiDashZone": false,
      "hasPointAndClickCC": false
    },
    "defensive": {
      "hasSpellShield": false,
      "hasProjectileWall": false,
      "hasInvulnerability": false,
      "hasUntargetability": false,
      "hasCCImmunity": false,
      "hasBasicAttackImmunity": false,
      "hasPassiveShield": false
    },
    "offensive": {
      "hasPercentMaxHp": true,
      "hasTrueDamage": true,
      "hasDelayedExecute": false,
      "isAutoAttackReliant": false,
      "isChanneledUlt": false,
      "hasMajorProjectileUlt": false,
      "hasAOEInitiation": false,
      "hasShieldBreak": false
    },
    "utility": {
      "createsTerrain": false,
      "hasTrueSight": false,
      "hasStealth": false,
      "hasEnchanterSteroid": false,
      "inflatedResistancesTank": true,
      "lowMobilitySquishy": false
    },
    "damageProfile": {
      "primaryStyle": "MAGIC",
      "dealsPhysical": true,
      "dealsMagic": true,
      "dealsTrue": true,
      "sources": {
        "physical": [
          "AA"
        ],
        "magic": [
          "Q",
          "W",
          "E"
        ],
        "true": [
          "R"
        ]
      }
    }
  },
  "corki": {
    "attackRange": 550,
    "isMelee": false,
    "mobility": {
      "hasDashes": true,
      "hasBlinks": false,
      "dashIntensity": "LOW"
    },
    "crowdControl": {
      "hasKnockup": false,
      "hasSuppression": false,
      "hasSilence": false,
      "hasGrounding": false,
      "hasHook": false,
      "hasWallStun": false,
      "hasDisengagePeel": false,
      "createsAntiDashZone": false,
      "hasPointAndClickCC": false
    },
    "defensive": {
      "hasSpellShield": false,
      "hasProjectileWall": false,
      "hasInvulnerability": false,
      "hasUntargetability": false,
      "hasCCImmunity": false,
      "hasBasicAttackImmunity": false,
      "hasPassiveShield": false
    },
    "offensive": {
      "hasPercentMaxHp": false,
      "hasTrueDamage": true,
      "hasDelayedExecute": false,
      "isAutoAttackReliant": true,
      "isChanneledUlt": false,
      "hasMajorProjectileUlt": true,
      "hasAOEInitiation": false,
      "hasShieldBreak": false
    },
    "utility": {
      "createsTerrain": false,
      "hasTrueSight": false,
      "hasStealth": false,
      "hasEnchanterSteroid": false,
      "inflatedResistancesTank": false,
      "lowMobilitySquishy": true
    },
    "damageProfile": {
      "primaryStyle": "PHYSICAL",
      "dealsPhysical": true,
      "dealsMagic": true,
      "dealsTrue": true,
      "sources": {
        "physical": [
          "AA",
          "E",
          "R"
        ],
        "magic": [
          "Q",
          "W"
        ],
        "true": [
          "P"
        ]
      }
    }
  },
  "darius": {
    "attackRange": 175,
    "isMelee": true,
    "mobility": {
      "hasDashes": false,
      "hasBlinks": false,
      "dashIntensity": "NONE"
    },
    "crowdControl": {
      "hasKnockup": false,
      "hasSuppression": false,
      "hasSilence": false,
      "hasGrounding": false,
      "hasHook": false,
      "hasWallStun": false,
      "hasDisengagePeel": false,
      "createsAntiDashZone": false,
      "hasPointAndClickCC": false
    },
    "defensive": {
      "hasSpellShield": false,
      "hasProjectileWall": false,
      "hasInvulnerability": false,
      "hasUntargetability": false,
      "hasCCImmunity": false,
      "hasBasicAttackImmunity": false,
      "hasPassiveShield": false
    },
    "offensive": {
      "hasPercentMaxHp": false,
      "hasTrueDamage": true,
      "hasDelayedExecute": true,
      "isAutoAttackReliant": true,
      "isChanneledUlt": false,
      "hasMajorProjectileUlt": false,
      "hasAOEInitiation": false,
      "hasShieldBreak": false
    },
    "utility": {
      "createsTerrain": false,
      "hasTrueSight": false,
      "hasStealth": false,
      "hasEnchanterSteroid": false,
      "inflatedResistancesTank": false,
      "lowMobilitySquishy": false
    },
    "damageProfile": {
      "primaryStyle": "PHYSICAL",
      "dealsPhysical": true,
      "dealsMagic": false,
      "dealsTrue": true,
      "sources": {
        "physical": [
          "AA",
          "P",
          "Q",
          "W"
        ],
        "magic": [],
        "true": [
          "R"
        ]
      }
    }
  },
  "diana": {
    "attackRange": 150,
    "isMelee": true,
    "mobility": {
      "hasDashes": true,
      "hasBlinks": false,
      "dashIntensity": "HIGH"
    },
    "crowdControl": {
      "hasKnockup": true,
      "hasSuppression": false,
      "hasSilence": false,
      "hasGrounding": false,
      "hasHook": false,
      "hasWallStun": false,
      "hasDisengagePeel": false,
      "createsAntiDashZone": false,
      "hasPointAndClickCC": false
    },
    "defensive": {
      "hasSpellShield": false,
      "hasProjectileWall": false,
      "hasInvulnerability": false,
      "hasUntargetability": false,
      "hasCCImmunity": false,
      "hasBasicAttackImmunity": false,
      "hasPassiveShield": false
    },
    "offensive": {
      "hasPercentMaxHp": false,
      "hasTrueDamage": false,
      "hasDelayedExecute": false,
      "isAutoAttackReliant": false,
      "isChanneledUlt": false,
      "hasMajorProjectileUlt": false,
      "hasAOEInitiation": true,
      "hasShieldBreak": false
    },
    "utility": {
      "createsTerrain": false,
      "hasTrueSight": false,
      "hasStealth": false,
      "hasEnchanterSteroid": false,
      "inflatedResistancesTank": false,
      "lowMobilitySquishy": false
    },
    "damageProfile": {
      "primaryStyle": "MAGIC",
      "dealsPhysical": true,
      "dealsMagic": true,
      "dealsTrue": false,
      "sources": {
        "physical": [
          "AA"
        ],
        "magic": [
          "P",
          "Q",
          "W",
          "E",
          "R"
        ],
        "true": []
      }
    }
  },
  "draven": {
    "attackRange": 550,
    "isMelee": false,
    "mobility": {
      "hasDashes": false,
      "hasBlinks": false,
      "dashIntensity": "LOW"
    },
    "crowdControl": {
      "hasKnockup": false,
      "hasSuppression": false,
      "hasSilence": false,
      "hasGrounding": false,
      "hasHook": false,
      "hasWallStun": false,
      "hasDisengagePeel": true,
      "createsAntiDashZone": false,
      "hasPointAndClickCC": false
    },
    "defensive": {
      "hasSpellShield": false,
      "hasProjectileWall": false,
      "hasInvulnerability": false,
      "hasUntargetability": false,
      "hasCCImmunity": false,
      "hasBasicAttackImmunity": false,
      "hasPassiveShield": false
    },
    "offensive": {
      "hasPercentMaxHp": false,
      "hasTrueDamage": false,
      "hasDelayedExecute": false,
      "isAutoAttackReliant": true,
      "isChanneledUlt": false,
      "hasMajorProjectileUlt": true,
      "hasAOEInitiation": false,
      "hasShieldBreak": false
    },
    "utility": {
      "createsTerrain": false,
      "hasTrueSight": false,
      "hasStealth": false,
      "hasEnchanterSteroid": false,
      "inflatedResistancesTank": false,
      "lowMobilitySquishy": true
    },
    "damageProfile": {
      "primaryStyle": "PHYSICAL",
      "dealsPhysical": true,
      "dealsMagic": false,
      "dealsTrue": false,
      "sources": {
        "physical": [
          "AA",
          "Q",
          "E",
          "R"
        ],
        "magic": [],
        "true": []
      }
    }
  },
  "drmundo": {
    "attackRange": 125,
    "isMelee": true,
    "mobility": {
      "hasDashes": false,
      "hasBlinks": false,
      "dashIntensity": "NONE"
    },
    "crowdControl": {
      "hasKnockup": false,
      "hasSuppression": false,
      "hasSilence": false,
      "hasGrounding": false,
      "hasHook": false,
      "hasWallStun": false,
      "hasDisengagePeel": false,
      "createsAntiDashZone": false,
      "hasPointAndClickCC": false
    },
    "defensive": {
      "hasSpellShield": false,
      "hasProjectileWall": false,
      "hasInvulnerability": false,
      "hasUntargetability": false,
      "hasCCImmunity": true,
      "hasBasicAttackImmunity": false,
      "hasPassiveShield": false
    },
    "offensive": {
      "hasPercentMaxHp": false,
      "hasTrueDamage": false,
      "hasDelayedExecute": false,
      "isAutoAttackReliant": false,
      "isChanneledUlt": false,
      "hasMajorProjectileUlt": false,
      "hasAOEInitiation": false,
      "hasShieldBreak": false
    },
    "utility": {
      "createsTerrain": false,
      "hasTrueSight": false,
      "hasStealth": false,
      "hasEnchanterSteroid": false,
      "inflatedResistancesTank": true,
      "lowMobilitySquishy": false
    },
    "damageProfile": {
      "primaryStyle": "PHYSICAL",
      "dealsPhysical": true,
      "dealsMagic": true,
      "dealsTrue": false,
      "sources": {
        "physical": [
          "AA",
          "E"
        ],
        "magic": [
          "Q",
          "W"
        ],
        "true": []
      }
    }
  },
  "ekko": {
    "attackRange": 125,
    "isMelee": true,
    "mobility": {
      "hasDashes": true,
      "hasBlinks": true,
      "dashIntensity": "HIGH"
    },
    "crowdControl": {
      "hasKnockup": false,
      "hasSuppression": false,
      "hasSilence": false,
      "hasGrounding": false,
      "hasHook": false,
      "hasWallStun": false,
      "hasDisengagePeel": false,
      "createsAntiDashZone": false,
      "hasPointAndClickCC": false
    },
    "defensive": {
      "hasSpellShield": false,
      "hasProjectileWall": false,
      "hasInvulnerability": false,
      "hasUntargetability": true,
      "hasCCImmunity": false,
      "hasBasicAttackImmunity": false,
      "hasPassiveShield": false
    },
    "offensive": {
      "hasPercentMaxHp": true,
      "hasTrueDamage": false,
      "hasDelayedExecute": false,
      "isAutoAttackReliant": false,
      "isChanneledUlt": false,
      "hasMajorProjectileUlt": false,
      "hasAOEInitiation": false,
      "hasShieldBreak": false
    },
    "utility": {
      "createsTerrain": false,
      "hasTrueSight": false,
      "hasStealth": false,
      "hasEnchanterSteroid": false,
      "inflatedResistancesTank": false,
      "lowMobilitySquishy": false
    },
    "damageProfile": {
      "primaryStyle": "MAGIC",
      "dealsPhysical": true,
      "dealsMagic": true,
      "dealsTrue": false,
      "sources": {
        "physical": [
          "AA"
        ],
        "magic": [
          "P",
          "Q",
          "E",
          "R"
        ],
        "true": []
      }
    }
  },
  "elise": {
    "attackRange": 550,
    "isMelee": false,
    "mobility": {
      "hasDashes": true,
      "hasBlinks": false,
      "dashIntensity": "LOW"
    },
    "crowdControl": {
      "hasKnockup": false,
      "hasSuppression": false,
      "hasSilence": false,
      "hasGrounding": false,
      "hasHook": false,
      "hasWallStun": false,
      "hasDisengagePeel": false,
      "createsAntiDashZone": false,
      "hasPointAndClickCC": false
    },
    "defensive": {
      "hasSpellShield": false,
      "hasProjectileWall": false,
      "hasInvulnerability": false,
      "hasUntargetability": true,
      "hasCCImmunity": false,
      "hasBasicAttackImmunity": false,
      "hasPassiveShield": false
    },
    "offensive": {
      "hasPercentMaxHp": true,
      "hasTrueDamage": false,
      "hasDelayedExecute": false,
      "isAutoAttackReliant": false,
      "isChanneledUlt": false,
      "hasMajorProjectileUlt": false,
      "hasAOEInitiation": false,
      "hasShieldBreak": false
    },
    "utility": {
      "createsTerrain": false,
      "hasTrueSight": false,
      "hasStealth": false,
      "hasEnchanterSteroid": false,
      "inflatedResistancesTank": false,
      "lowMobilitySquishy": false
    },
    "damageProfile": {
      "primaryStyle": "MAGIC",
      "dealsPhysical": true,
      "dealsMagic": true,
      "dealsTrue": false,
      "sources": {
        "physical": [
          "AA"
        ],
        "magic": [
          "P",
          "Q",
          "W"
        ],
        "true": []
      }
    }
  },
  "evelynn": {
    "attackRange": 125,
    "isMelee": true,
    "mobility": {
      "hasDashes": true,
      "hasBlinks": true,
      "dashIntensity": "LOW"
    },
    "crowdControl": {
      "hasKnockup": false,
      "hasSuppression": false,
      "hasSilence": false,
      "hasGrounding": false,
      "hasHook": false,
      "hasWallStun": false,
      "hasDisengagePeel": false,
      "createsAntiDashZone": false,
      "hasPointAndClickCC": false
    },
    "defensive": {
      "hasSpellShield": false,
      "hasProjectileWall": false,
      "hasInvulnerability": false,
      "hasUntargetability": true,
      "hasCCImmunity": false,
      "hasBasicAttackImmunity": false,
      "hasPassiveShield": false
    },
    "offensive": {
      "hasPercentMaxHp": true,
      "hasTrueDamage": false,
      "hasDelayedExecute": true,
      "isAutoAttackReliant": false,
      "isChanneledUlt": false,
      "hasMajorProjectileUlt": false,
      "hasAOEInitiation": false,
      "hasShieldBreak": false
    },
    "utility": {
      "createsTerrain": false,
      "hasTrueSight": false,
      "hasStealth": true,
      "hasEnchanterSteroid": false,
      "inflatedResistancesTank": false,
      "lowMobilitySquishy": false
    },
    "damageProfile": {
      "primaryStyle": "MAGIC",
      "dealsPhysical": true,
      "dealsMagic": true,
      "dealsTrue": false,
      "sources": {
        "physical": [
          "AA"
        ],
        "magic": [
          "Q",
          "E",
          "R"
        ],
        "true": []
      }
    }
  },
  "ezreal": {
    "attackRange": 550,
    "isMelee": false,
    "mobility": {
      "hasDashes": false,
      "hasBlinks": true,
      "dashIntensity": "HIGH"
    },
    "crowdControl": {
      "hasKnockup": false,
      "hasSuppression": false,
      "hasSilence": false,
      "hasGrounding": false,
      "hasHook": false,
      "hasWallStun": false,
      "hasDisengagePeel": false,
      "createsAntiDashZone": false,
      "hasPointAndClickCC": false
    },
    "defensive": {
      "hasSpellShield": false,
      "hasProjectileWall": false,
      "hasInvulnerability": false,
      "hasUntargetability": false,
      "hasCCImmunity": false,
      "hasBasicAttackImmunity": false,
      "hasPassiveShield": false
    },
    "offensive": {
      "hasPercentMaxHp": false,
      "hasTrueDamage": false,
      "hasDelayedExecute": false,
      "isAutoAttackReliant": true,
      "isChanneledUlt": false,
      "hasMajorProjectileUlt": true,
      "hasAOEInitiation": false,
      "hasShieldBreak": false
    },
    "utility": {
      "createsTerrain": false,
      "hasTrueSight": false,
      "hasStealth": false,
      "hasEnchanterSteroid": false,
      "inflatedResistancesTank": false,
      "lowMobilitySquishy": true
    },
    "damageProfile": {
      "primaryStyle": "MIXED",
      "dealsPhysical": true,
      "dealsMagic": true,
      "dealsTrue": false,
      "sources": {
        "physical": [
          "AA",
          "Q"
        ],
        "magic": [
          "W",
          "E",
          "R"
        ],
        "true": []
      }
    }
  },
  "fiddlesticks": {
    "attackRange": 480,
    "isMelee": false,
    "mobility": {
      "hasDashes": false,
      "hasBlinks": true,
      "dashIntensity": "LOW"
    },
    "crowdControl": {
      "hasKnockup": false,
      "hasSuppression": false,
      "hasSilence": true,
      "hasGrounding": false,
      "hasHook": false,
      "hasWallStun": false,
      "hasDisengagePeel": false,
      "createsAntiDashZone": false,
      "hasPointAndClickCC": false
    },
    "defensive": {
      "hasSpellShield": false,
      "hasProjectileWall": false,
      "hasInvulnerability": false,
      "hasUntargetability": false,
      "hasCCImmunity": false,
      "hasBasicAttackImmunity": false,
      "hasPassiveShield": false
    },
    "offensive": {
      "hasPercentMaxHp": true,
      "hasTrueDamage": false,
      "hasDelayedExecute": false,
      "isAutoAttackReliant": false,
      "isChanneledUlt": true,
      "hasMajorProjectileUlt": false,
      "hasAOEInitiation": true,
      "hasShieldBreak": false
    },
    "utility": {
      "createsTerrain": false,
      "hasTrueSight": false,
      "hasStealth": false,
      "hasEnchanterSteroid": false,
      "inflatedResistancesTank": false,
      "lowMobilitySquishy": false
    },
    "damageProfile": {
      "primaryStyle": "MAGIC",
      "dealsPhysical": true,
      "dealsMagic": true,
      "dealsTrue": false,
      "sources": {
        "physical": [
          "AA"
        ],
        "magic": [
          "Q",
          "W",
          "E",
          "R"
        ],
        "true": []
      }
    }
  },
  "fiora": {
    "attackRange": 150,
    "isMelee": true,
    "mobility": {
      "hasDashes": true,
      "hasBlinks": false,
      "dashIntensity": "HIGH"
    },
    "crowdControl": {
      "hasKnockup": false,
      "hasSuppression": false,
      "hasSilence": false,
      "hasGrounding": false,
      "hasHook": false,
      "hasWallStun": false,
      "hasDisengagePeel": false,
      "createsAntiDashZone": false,
      "hasPointAndClickCC": false
    },
    "defensive": {
      "hasSpellShield": false,
      "hasProjectileWall": false,
      "hasInvulnerability": false,
      "hasUntargetability": false,
      "hasCCImmunity": true,
      "hasBasicAttackImmunity": false,
      "hasPassiveShield": false
    },
    "offensive": {
      "hasPercentMaxHp": true,
      "hasTrueDamage": true,
      "hasDelayedExecute": false,
      "isAutoAttackReliant": true,
      "isChanneledUlt": false,
      "hasMajorProjectileUlt": false,
      "hasAOEInitiation": false,
      "hasShieldBreak": false
    },
    "utility": {
      "createsTerrain": false,
      "hasTrueSight": false,
      "hasStealth": false,
      "hasEnchanterSteroid": false,
      "inflatedResistancesTank": false,
      "lowMobilitySquishy": false
    },
    "damageProfile": {
      "primaryStyle": "TRUE",
      "dealsPhysical": true,
      "dealsMagic": true,
      "dealsTrue": true,
      "sources": {
        "physical": [
          "AA",
          "Q",
          "E"
        ],
        "magic": [
          "W"
        ],
        "true": [
          "P",
          "R"
        ]
      }
    }
  },
  "fizz": {
    "attackRange": 175,
    "isMelee": true,
    "mobility": {
      "hasDashes": true,
      "hasBlinks": false,
      "dashIntensity": "HIGH"
    },
    "crowdControl": {
      "hasKnockup": true,
      "hasSuppression": false,
      "hasSilence": false,
      "hasGrounding": false,
      "hasHook": false,
      "hasWallStun": false,
      "hasDisengagePeel": false,
      "createsAntiDashZone": false,
      "hasPointAndClickCC": false
    },
    "defensive": {
      "hasSpellShield": false,
      "hasProjectileWall": false,
      "hasInvulnerability": false,
      "hasUntargetability": true,
      "hasCCImmunity": false,
      "hasBasicAttackImmunity": false,
      "hasPassiveShield": false
    },
    "offensive": {
      "hasPercentMaxHp": false,
      "hasTrueDamage": false,
      "hasDelayedExecute": true,
      "isAutoAttackReliant": false,
      "isChanneledUlt": false,
      "hasMajorProjectileUlt": true,
      "hasAOEInitiation": false,
      "hasShieldBreak": false
    },
    "utility": {
      "createsTerrain": false,
      "hasTrueSight": false,
      "hasStealth": false,
      "hasEnchanterSteroid": false,
      "inflatedResistancesTank": false,
      "lowMobilitySquishy": false
    },
    "damageProfile": {
      "primaryStyle": "MAGIC",
      "dealsPhysical": true,
      "dealsMagic": true,
      "dealsTrue": false,
      "sources": {
        "physical": [
          "AA",
          "Q"
        ],
        "magic": [
          "Q",
          "W",
          "E",
          "R"
        ],
        "true": []
      }
    }
  },
  "galio": {
    "attackRange": 150,
    "isMelee": true,
    "mobility": {
      "hasDashes": true,
      "hasBlinks": false,
      "dashIntensity": "LOW"
    },
    "crowdControl": {
      "hasKnockup": true,
      "hasSuppression": false,
      "hasSilence": false,
      "hasGrounding": false,
      "hasHook": false,
      "hasWallStun": false,
      "hasDisengagePeel": false,
      "createsAntiDashZone": false,
      "hasPointAndClickCC": false
    },
    "defensive": {
      "hasSpellShield": false,
      "hasProjectileWall": false,
      "hasInvulnerability": false,
      "hasUntargetability": false,
      "hasCCImmunity": false,
      "hasBasicAttackImmunity": false,
      "hasPassiveShield": true
    },
    "offensive": {
      "hasPercentMaxHp": true,
      "hasTrueDamage": false,
      "hasDelayedExecute": false,
      "isAutoAttackReliant": false,
      "isChanneledUlt": false,
      "hasMajorProjectileUlt": false,
      "hasAOEInitiation": true,
      "hasShieldBreak": false
    },
    "utility": {
      "createsTerrain": false,
      "hasTrueSight": false,
      "hasStealth": false,
      "hasEnchanterSteroid": false,
      "inflatedResistancesTank": false,
      "lowMobilitySquishy": false
    },
    "damageProfile": {
      "primaryStyle": "MAGIC",
      "dealsPhysical": true,
      "dealsMagic": true,
      "dealsTrue": false,
      "sources": {
        "physical": [
          "AA"
        ],
        "magic": [
          "P",
          "Q",
          "W",
          "E",
          "R"
        ],
        "true": []
      }
    }
  },
  "gangplank": {
    "attackRange": 125,
    "isMelee": true,
    "mobility": {
      "hasDashes": false,
      "hasBlinks": false,
      "dashIntensity": "NONE"
    },
    "crowdControl": {
      "hasKnockup": false,
      "hasSuppression": false,
      "hasSilence": false,
      "hasGrounding": false,
      "hasHook": false,
      "hasWallStun": false,
      "hasDisengagePeel": false,
      "createsAntiDashZone": false,
      "hasPointAndClickCC": false
    },
    "defensive": {
      "hasSpellShield": false,
      "hasProjectileWall": false,
      "hasInvulnerability": false,
      "hasUntargetability": false,
      "hasCCImmunity": false,
      "hasBasicAttackImmunity": false,
      "hasPassiveShield": false
    },
    "offensive": {
      "hasPercentMaxHp": false,
      "hasTrueDamage": true,
      "hasDelayedExecute": false,
      "isAutoAttackReliant": true,
      "isChanneledUlt": false,
      "hasMajorProjectileUlt": false,
      "hasAOEInitiation": false,
      "hasShieldBreak": false
    },
    "utility": {
      "createsTerrain": false,
      "hasTrueSight": false,
      "hasStealth": false,
      "hasEnchanterSteroid": false,
      "inflatedResistancesTank": false,
      "lowMobilitySquishy": false
    },
    "damageProfile": {
      "primaryStyle": "PHYSICAL",
      "dealsPhysical": true,
      "dealsMagic": true,
      "dealsTrue": true,
      "sources": {
        "physical": [
          "AA",
          "Q",
          "E"
        ],
        "magic": [
          "R"
        ],
        "true": [
          "P"
        ]
      }
    }
  },
  "garen": {
    "attackRange": 175,
    "isMelee": true,
    "mobility": {
      "hasDashes": false,
      "hasBlinks": false,
      "dashIntensity": "NONE"
    },
    "crowdControl": {
      "hasKnockup": false,
      "hasSuppression": false,
      "hasSilence": true,
      "hasGrounding": false,
      "hasHook": false,
      "hasWallStun": false,
      "hasDisengagePeel": false,
      "createsAntiDashZone": false,
      "hasPointAndClickCC": false
    },
    "defensive": {
      "hasSpellShield": false,
      "hasProjectileWall": false,
      "hasInvulnerability": false,
      "hasUntargetability": false,
      "hasCCImmunity": false,
      "hasBasicAttackImmunity": false,
      "hasPassiveShield": false
    },
    "offensive": {
      "hasPercentMaxHp": false,
      "hasTrueDamage": true,
      "hasDelayedExecute": false,
      "isAutoAttackReliant": true,
      "isChanneledUlt": false,
      "hasMajorProjectileUlt": false,
      "hasAOEInitiation": false,
      "hasShieldBreak": false
    },
    "utility": {
      "createsTerrain": false,
      "hasTrueSight": false,
      "hasStealth": false,
      "hasEnchanterSteroid": false,
      "inflatedResistancesTank": false,
      "lowMobilitySquishy": false
    },
    "damageProfile": {
      "primaryStyle": "PHYSICAL",
      "dealsPhysical": true,
      "dealsMagic": false,
      "dealsTrue": true,
      "sources": {
        "physical": [
          "AA",
          "Q",
          "E"
        ],
        "magic": [],
        "true": [
          "R"
        ]
      }
    }
  },
  "gnar": {
    "attackRange": 175,
    "isMelee": true,
    "attackProfile": {
      "earlyRange": 400,
      "teamfightRange": 175,
      "isMeleeEarly": false,
      "isMeleeTeamfight": true
    },
    "mobility": {
      "hasDashes": true,
      "hasBlinks": false,
      "dashIntensity": "LOW"
    },
    "crowdControl": {
      "hasKnockup": false,
      "hasSuppression": false,
      "hasSilence": false,
      "hasGrounding": false,
      "hasHook": false,
      "hasWallStun": true,
      "hasDisengagePeel": false,
      "createsAntiDashZone": false,
      "hasPointAndClickCC": false
    },
    "defensive": {
      "hasSpellShield": false,
      "hasProjectileWall": false,
      "hasInvulnerability": false,
      "hasUntargetability": false,
      "hasCCImmunity": false,
      "hasBasicAttackImmunity": false,
      "hasPassiveShield": false
    },
    "offensive": {
      "hasPercentMaxHp": true,
      "hasTrueDamage": false,
      "hasDelayedExecute": false,
      "isAutoAttackReliant": true,
      "isChanneledUlt": false,
      "hasMajorProjectileUlt": false,
      "hasAOEInitiation": true,
      "hasShieldBreak": false
    },
    "utility": {
      "createsTerrain": false,
      "hasTrueSight": false,
      "hasStealth": false,
      "hasEnchanterSteroid": false,
      "inflatedResistancesTank": false,
      "lowMobilitySquishy": false
    },
    "damageProfile": {
      "primaryStyle": "PHYSICAL",
      "dealsPhysical": true,
      "dealsMagic": true,
      "dealsTrue": false,
      "sources": {
        "physical": [
          "AA",
          "Q",
          "W",
          "E",
          "R"
        ],
        "magic": [
          "W"
        ],
        "true": []
      }
    }
  },
  "gragas": {
    "attackRange": 125,
    "isMelee": true,
    "mobility": {
      "hasDashes": true,
      "hasBlinks": false,
      "dashIntensity": "LOW"
    },
    "crowdControl": {
      "hasKnockup": true,
      "hasSuppression": false,
      "hasSilence": false,
      "hasGrounding": false,
      "hasHook": false,
      "hasWallStun": false,
      "hasDisengagePeel": true,
      "createsAntiDashZone": false,
      "hasPointAndClickCC": false
    },
    "defensive": {
      "hasSpellShield": false,
      "hasProjectileWall": false,
      "hasInvulnerability": false,
      "hasUntargetability": false,
      "hasCCImmunity": false,
      "hasBasicAttackImmunity": false,
      "hasPassiveShield": false
    },
    "offensive": {
      "hasPercentMaxHp": true,
      "hasTrueDamage": false,
      "hasDelayedExecute": false,
      "isAutoAttackReliant": false,
      "isChanneledUlt": false,
      "hasMajorProjectileUlt": true,
      "hasAOEInitiation": true,
      "hasShieldBreak": false
    },
    "utility": {
      "createsTerrain": false,
      "hasTrueSight": false,
      "hasStealth": false,
      "hasEnchanterSteroid": false,
      "inflatedResistancesTank": false,
      "lowMobilitySquishy": false
    },
    "damageProfile": {
      "primaryStyle": "MAGIC",
      "dealsPhysical": true,
      "dealsMagic": true,
      "dealsTrue": false,
      "sources": {
        "physical": [
          "AA"
        ],
        "magic": [
          "Q",
          "W",
          "E",
          "R"
        ],
        "true": []
      }
    }
  },
  "graves": {
    "attackRange": 425,
    "isMelee": false,
    "mobility": {
      "hasDashes": true,
      "hasBlinks": false,
      "dashIntensity": "LOW"
    },
    "crowdControl": {
      "hasKnockup": false,
      "hasSuppression": false,
      "hasSilence": false,
      "hasGrounding": false,
      "hasHook": false,
      "hasWallStun": false,
      "hasDisengagePeel": false,
      "createsAntiDashZone": false,
      "hasPointAndClickCC": false
    },
    "defensive": {
      "hasSpellShield": false,
      "hasProjectileWall": false,
      "hasInvulnerability": false,
      "hasUntargetability": false,
      "hasCCImmunity": false,
      "hasBasicAttackImmunity": false,
      "hasPassiveShield": false
    },
    "offensive": {
      "hasPercentMaxHp": false,
      "hasTrueDamage": false,
      "hasDelayedExecute": false,
      "isAutoAttackReliant": true,
      "isChanneledUlt": false,
      "hasMajorProjectileUlt": true,
      "hasAOEInitiation": false,
      "hasShieldBreak": false
    },
    "utility": {
      "createsTerrain": false,
      "hasTrueSight": false,
      "hasStealth": false,
      "hasEnchanterSteroid": false,
      "inflatedResistancesTank": false,
      "lowMobilitySquishy": false
    },
    "damageProfile": {
      "primaryStyle": "PHYSICAL",
      "dealsPhysical": true,
      "dealsMagic": true,
      "dealsTrue": false,
      "sources": {
        "physical": [
          "AA",
          "P",
          "Q",
          "R"
        ],
        "magic": [
          "W"
        ],
        "true": []
      }
    }
  },
  "gwen": {
    "attackRange": 150,
    "isMelee": true,
    "mobility": {
      "hasDashes": true,
      "hasBlinks": false,
      "dashIntensity": "LOW"
    },
    "crowdControl": {
      "hasKnockup": false,
      "hasSuppression": false,
      "hasSilence": false,
      "hasGrounding": false,
      "hasHook": false,
      "hasWallStun": false,
      "hasDisengagePeel": false,
      "createsAntiDashZone": false,
      "hasPointAndClickCC": false
    },
    "defensive": {
      "hasSpellShield": false,
      "hasProjectileWall": false,
      "hasInvulnerability": false,
      "hasUntargetability": true,
      "hasCCImmunity": false,
      "hasBasicAttackImmunity": false,
      "hasPassiveShield": false
    },
    "offensive": {
      "hasPercentMaxHp": true,
      "hasTrueDamage": true,
      "hasDelayedExecute": false,
      "isAutoAttackReliant": false,
      "isChanneledUlt": false,
      "hasMajorProjectileUlt": true,
      "hasAOEInitiation": false,
      "hasShieldBreak": false
    },
    "utility": {
      "createsTerrain": false,
      "hasTrueSight": false,
      "hasStealth": false,
      "hasEnchanterSteroid": false,
      "inflatedResistancesTank": false,
      "lowMobilitySquishy": false
    },
    "damageProfile": {
      "primaryStyle": "MAGIC",
      "dealsPhysical": true,
      "dealsMagic": true,
      "dealsTrue": true,
      "sources": {
        "physical": [
          "AA"
        ],
        "magic": [
          "P",
          "E",
          "R"
        ],
        "true": [
          "Q"
        ]
      },
      "hasPercentMaxHp": true
    }
  },
  "hecarim": {
    "attackRange": 175,
    "isMelee": true,
    "mobility": {
      "hasDashes": true,
      "hasBlinks": false,
      "dashIntensity": "HIGH",
      "hasLinearCharge": true
    },
    "crowdControl": {
      "hasKnockup": false,
      "hasSuppression": false,
      "hasSilence": false,
      "hasGrounding": false,
      "hasHook": false,
      "hasWallStun": false,
      "hasDisengagePeel": false,
      "createsAntiDashZone": false,
      "hasPointAndClickCC": false
    },
    "defensive": {
      "hasSpellShield": false,
      "hasProjectileWall": false,
      "hasInvulnerability": false,
      "hasUntargetability": false,
      "hasCCImmunity": false,
      "hasBasicAttackImmunity": false,
      "hasPassiveShield": false
    },
    "offensive": {
      "hasPercentMaxHp": false,
      "hasTrueDamage": false,
      "hasDelayedExecute": false,
      "isAutoAttackReliant": false,
      "isChanneledUlt": false,
      "hasMajorProjectileUlt": false,
      "hasAOEInitiation": true,
      "hasShieldBreak": false
    },
    "utility": {
      "createsTerrain": false,
      "hasTrueSight": false,
      "hasStealth": false,
      "hasEnchanterSteroid": false,
      "inflatedResistancesTank": false,
      "lowMobilitySquishy": false
    },
    "damageProfile": {
      "primaryStyle": "PHYSICAL",
      "dealsPhysical": true,
      "dealsMagic": true,
      "dealsTrue": false,
      "sources": {
        "physical": [
          "AA",
          "Q",
          "E"
        ],
        "magic": [
          "W",
          "R"
        ],
        "true": []
      }
    }
  },
  "heimerdinger": {
    "attackRange": 550,
    "isMelee": false,
    "mobility": {
      "hasDashes": false,
      "hasBlinks": false,
      "dashIntensity": "NONE"
    },
    "crowdControl": {
      "hasKnockup": false,
      "hasSuppression": false,
      "hasSilence": false,
      "hasGrounding": false,
      "hasHook": false,
      "hasWallStun": false,
      "hasDisengagePeel": false,
      "createsAntiDashZone": false,
      "hasPointAndClickCC": false
    },
    "defensive": {
      "hasSpellShield": false,
      "hasProjectileWall": false,
      "hasInvulnerability": false,
      "hasUntargetability": false,
      "hasCCImmunity": false,
      "hasBasicAttackImmunity": false,
      "hasPassiveShield": false
    },
    "offensive": {
      "hasPercentMaxHp": false,
      "hasTrueDamage": false,
      "hasDelayedExecute": false,
      "isAutoAttackReliant": false,
      "isChanneledUlt": false,
      "hasMajorProjectileUlt": false,
      "hasAOEInitiation": false,
      "hasShieldBreak": false
    },
    "utility": {
      "createsTerrain": false,
      "hasTrueSight": false,
      "hasStealth": false,
      "hasEnchanterSteroid": false,
      "inflatedResistancesTank": false,
      "lowMobilitySquishy": true
    },
    "damageProfile": {
      "primaryStyle": "MAGIC",
      "dealsPhysical": true,
      "dealsMagic": true,
      "dealsTrue": false,
      "sources": {
        "physical": [
          "AA"
        ],
        "magic": [
          "Q",
          "W",
          "E",
          "R"
        ],
        "true": []
      }
    }
  },
  "hwei": {
    "attackRange": 550,
    "isMelee": false,
    "mobility": {
      "hasDashes": false,
      "hasBlinks": false,
      "dashIntensity": "NONE"
    },
    "crowdControl": {
      "hasKnockup": false,
      "hasSuppression": false,
      "hasSilence": false,
      "hasGrounding": false,
      "hasHook": false,
      "hasWallStun": false,
      "hasDisengagePeel": false,
      "createsAntiDashZone": false,
      "hasPointAndClickCC": false
    },
    "defensive": {
      "hasSpellShield": false,
      "hasProjectileWall": false,
      "hasInvulnerability": false,
      "hasUntargetability": false,
      "hasCCImmunity": false,
      "hasBasicAttackImmunity": false,
      "hasPassiveShield": false
    },
    "offensive": {
      "hasPercentMaxHp": true,
      "hasTrueDamage": false,
      "hasDelayedExecute": false,
      "isAutoAttackReliant": false,
      "isChanneledUlt": false,
      "hasMajorProjectileUlt": true,
      "hasAOEInitiation": true,
      "hasShieldBreak": false
    },
    "utility": {
      "createsTerrain": false,
      "hasTrueSight": false,
      "hasStealth": false,
      "hasEnchanterSteroid": false,
      "inflatedResistancesTank": false,
      "lowMobilitySquishy": true
    },
    "damageProfile": {
      "primaryStyle": "MAGIC",
      "dealsPhysical": true,
      "dealsMagic": true,
      "dealsTrue": false,
      "sources": {
        "physical": [
          "AA"
        ],
        "magic": [
          "P",
          "Q",
          "E",
          "R"
        ],
        "true": []
      }
    }
  },
  "illaoi": {
    "attackRange": 125,
    "isMelee": true,
    "mobility": {
      "hasDashes": true,
      "hasBlinks": false,
      "dashIntensity": "NONE"
    },
    "crowdControl": {
      "hasKnockup": false,
      "hasSuppression": false,
      "hasSilence": false,
      "hasGrounding": false,
      "hasHook": false,
      "hasWallStun": false,
      "hasDisengagePeel": false,
      "createsAntiDashZone": false,
      "hasPointAndClickCC": false
    },
    "defensive": {
      "hasSpellShield": false,
      "hasProjectileWall": false,
      "hasInvulnerability": false,
      "hasUntargetability": false,
      "hasCCImmunity": false,
      "hasBasicAttackImmunity": false,
      "hasPassiveShield": false
    },
    "offensive": {
      "hasPercentMaxHp": true,
      "hasTrueDamage": false,
      "hasDelayedExecute": false,
      "isAutoAttackReliant": false,
      "isChanneledUlt": false,
      "hasMajorProjectileUlt": false,
      "hasAOEInitiation": false,
      "hasShieldBreak": false
    },
    "utility": {
      "createsTerrain": false,
      "hasTrueSight": false,
      "hasStealth": false,
      "hasEnchanterSteroid": false,
      "inflatedResistancesTank": false,
      "lowMobilitySquishy": false
    },
    "damageProfile": {
      "primaryStyle": "PHYSICAL",
      "dealsPhysical": true,
      "dealsMagic": false,
      "dealsTrue": false,
      "sources": {
        "physical": [
          "AA",
          "P",
          "Q",
          "W",
          "E",
          "R"
        ],
        "magic": [],
        "true": []
      }
    }
  },
  "irelia": {
    "attackRange": 200,
    "isMelee": true,
    "mobility": {
      "hasDashes": true,
      "hasBlinks": false,
      "dashIntensity": "HIGH"
    },
    "crowdControl": {
      "hasKnockup": false,
      "hasSuppression": false,
      "hasSilence": false,
      "hasGrounding": false,
      "hasHook": false,
      "hasWallStun": false,
      "hasDisengagePeel": false,
      "createsAntiDashZone": false,
      "hasPointAndClickCC": false
    },
    "defensive": {
      "hasSpellShield": false,
      "hasProjectileWall": false,
      "hasInvulnerability": false,
      "hasUntargetability": false,
      "hasCCImmunity": false,
      "hasBasicAttackImmunity": false,
      "hasPassiveShield": false
    },
    "offensive": {
      "hasPercentMaxHp": false,
      "hasTrueDamage": false,
      "hasDelayedExecute": false,
      "isAutoAttackReliant": true,
      "isChanneledUlt": false,
      "hasMajorProjectileUlt": true,
      "hasAOEInitiation": false,
      "hasShieldBreak": false
    },
    "utility": {
      "createsTerrain": false,
      "hasTrueSight": false,
      "hasStealth": false,
      "hasEnchanterSteroid": false,
      "inflatedResistancesTank": false,
      "lowMobilitySquishy": false
    },
    "damageProfile": {
      "primaryStyle": "PHYSICAL",
      "dealsPhysical": true,
      "dealsMagic": true,
      "dealsTrue": false,
      "sources": {
        "physical": [
          "AA",
          "Q",
          "W"
        ],
        "magic": [
          "P",
          "E",
          "R"
        ],
        "true": []
      }
    }
  },
  "ivern": {
    "attackRange": 475,
    "isMelee": false,
    "mobility": {
      "hasDashes": true,
      "hasBlinks": false,
      "dashIntensity": "LOW"
    },
    "crowdControl": {
      "hasKnockup": true,
      "hasSuppression": false,
      "hasSilence": false,
      "hasGrounding": false,
      "hasHook": false,
      "hasWallStun": false,
      "hasDisengagePeel": false,
      "createsAntiDashZone": false,
      "hasPointAndClickCC": false
    },
    "defensive": {
      "hasSpellShield": false,
      "hasProjectileWall": false,
      "hasInvulnerability": false,
      "hasUntargetability": false,
      "hasCCImmunity": false,
      "hasBasicAttackImmunity": false,
      "hasPassiveShield": false
    },
    "offensive": {
      "hasPercentMaxHp": false,
      "hasTrueDamage": false,
      "hasDelayedExecute": false,
      "isAutoAttackReliant": false,
      "isChanneledUlt": false,
      "hasMajorProjectileUlt": false,
      "hasAOEInitiation": false,
      "hasShieldBreak": false
    },
    "utility": {
      "createsTerrain": true,
      "hasTrueSight": false,
      "hasStealth": false,
      "hasEnchanterSteroid": true,
      "inflatedResistancesTank": false,
      "lowMobilitySquishy": false
    },
    "damageProfile": {
      "primaryStyle": "MAGIC",
      "dealsPhysical": true,
      "dealsMagic": true,
      "dealsTrue": false,
      "sources": {
        "physical": [
          "AA"
        ],
        "magic": [
          "Q",
          "W",
          "E",
          "R"
        ],
        "true": []
      }
    }
  },
  "janna": {
    "attackRange": 550,
    "isMelee": false,
    "mobility": {
      "hasDashes": false,
      "hasBlinks": false,
      "dashIntensity": "LOW"
    },
    "crowdControl": {
      "hasKnockup": true,
      "hasSuppression": false,
      "hasSilence": false,
      "hasGrounding": false,
      "hasHook": false,
      "hasWallStun": false,
      "hasDisengagePeel": true,
      "createsAntiDashZone": false,
      "hasPointAndClickCC": false
    },
    "defensive": {
      "hasSpellShield": false,
      "hasProjectileWall": false,
      "hasInvulnerability": false,
      "hasUntargetability": false,
      "hasCCImmunity": false,
      "hasBasicAttackImmunity": false,
      "hasPassiveShield": false
    },
    "offensive": {
      "hasPercentMaxHp": false,
      "hasTrueDamage": false,
      "hasDelayedExecute": false,
      "isAutoAttackReliant": false,
      "isChanneledUlt": true,
      "hasMajorProjectileUlt": false,
      "hasAOEInitiation": false,
      "hasShieldBreak": false,
      "isDefensiveChannelUlt": true
    },
    "utility": {
      "createsTerrain": false,
      "hasTrueSight": false,
      "hasStealth": false,
      "hasEnchanterSteroid": true,
      "inflatedResistancesTank": false,
      "lowMobilitySquishy": false
    },
    "damageProfile": {
      "primaryStyle": "MAGIC",
      "dealsPhysical": true,
      "dealsMagic": true,
      "dealsTrue": false,
      "sources": {
        "physical": [
          "AA"
        ],
        "magic": [
          "P",
          "Q",
          "W"
        ],
        "true": []
      }
    }
  },
  "jarvaniv": {
    "attackRange": 175,
    "isMelee": true,
    "mobility": {
      "hasDashes": true,
      "hasBlinks": false,
      "dashIntensity": "LOW"
    },
    "crowdControl": {
      "hasKnockup": true,
      "hasSuppression": false,
      "hasSilence": false,
      "hasGrounding": false,
      "hasHook": false,
      "hasWallStun": false,
      "hasDisengagePeel": false,
      "createsAntiDashZone": false,
      "hasPointAndClickCC": false
    },
    "defensive": {
      "hasSpellShield": false,
      "hasProjectileWall": false,
      "hasInvulnerability": false,
      "hasUntargetability": false,
      "hasCCImmunity": false,
      "hasBasicAttackImmunity": false,
      "hasPassiveShield": false
    },
    "offensive": {
      "hasPercentMaxHp": false,
      "hasTrueDamage": false,
      "hasDelayedExecute": false,
      "isAutoAttackReliant": false,
      "isChanneledUlt": false,
      "hasMajorProjectileUlt": false,
      "hasAOEInitiation": true,
      "hasShieldBreak": false
    },
    "utility": {
      "createsTerrain": true,
      "hasTrueSight": false,
      "hasStealth": false,
      "hasEnchanterSteroid": false,
      "inflatedResistancesTank": false,
      "lowMobilitySquishy": false
    },
    "damageProfile": {
      "primaryStyle": "PHYSICAL",
      "dealsPhysical": true,
      "dealsMagic": true,
      "dealsTrue": false,
      "sources": {
        "physical": [
          "AA",
          "P",
          "Q",
          "R"
        ],
        "magic": [
          "E"
        ],
        "true": []
      }
    }
  },
  "jax": {
    "attackRange": 125,
    "isMelee": true,
    "mobility": {
      "hasDashes": true,
      "hasBlinks": false,
      "dashIntensity": "LOW"
    },
    "crowdControl": {
      "hasKnockup": false,
      "hasSuppression": false,
      "hasSilence": false,
      "hasGrounding": false,
      "hasHook": false,
      "hasWallStun": false,
      "hasDisengagePeel": false,
      "createsAntiDashZone": false,
      "hasPointAndClickCC": false
    },
    "defensive": {
      "hasSpellShield": false,
      "hasProjectileWall": false,
      "hasInvulnerability": false,
      "hasUntargetability": false,
      "hasCCImmunity": false,
      "hasBasicAttackImmunity": true,
      "hasPassiveShield": false
    },
    "offensive": {
      "hasPercentMaxHp": false,
      "hasTrueDamage": false,
      "hasDelayedExecute": false,
      "isAutoAttackReliant": true,
      "isChanneledUlt": false,
      "hasMajorProjectileUlt": false,
      "hasAOEInitiation": false,
      "hasShieldBreak": false
    },
    "utility": {
      "createsTerrain": false,
      "hasTrueSight": false,
      "hasStealth": false,
      "hasEnchanterSteroid": false,
      "inflatedResistancesTank": false,
      "lowMobilitySquishy": false
    },
    "damageProfile": {
      "primaryStyle": "MIXED",
      "dealsPhysical": true,
      "dealsMagic": true,
      "dealsTrue": false,
      "sources": {
        "physical": [
          "AA",
          "Q",
          "E"
        ],
        "magic": [
          "W",
          "R"
        ],
        "true": []
      }
    }
  },
  "jayce": {
    "attackRange": 125,
    "isMelee": true,
    "attackProfile": {
      "earlyRange": 500,
      "teamfightRange": 125,
      "isMeleeEarly": false,
      "isMeleeTeamfight": true
    },
    "mobility": {
      "hasDashes": true,
      "hasBlinks": false,
      "dashIntensity": "LOW"
    },
    "crowdControl": {
      "hasKnockup": false,
      "hasSuppression": false,
      "hasSilence": false,
      "hasGrounding": false,
      "hasHook": false,
      "hasWallStun": false,
      "hasDisengagePeel": true,
      "createsAntiDashZone": false,
      "hasPointAndClickCC": false
    },
    "defensive": {
      "hasSpellShield": false,
      "hasProjectileWall": false,
      "hasInvulnerability": false,
      "hasUntargetability": false,
      "hasCCImmunity": false,
      "hasBasicAttackImmunity": false,
      "hasPassiveShield": false
    },
    "offensive": {
      "hasPercentMaxHp": true,
      "hasTrueDamage": false,
      "hasDelayedExecute": false,
      "isAutoAttackReliant": false,
      "isChanneledUlt": false,
      "hasMajorProjectileUlt": false,
      "hasAOEInitiation": false,
      "hasShieldBreak": false
    },
    "utility": {
      "createsTerrain": false,
      "hasTrueSight": false,
      "hasStealth": false,
      "hasEnchanterSteroid": false,
      "inflatedResistancesTank": false,
      "lowMobilitySquishy": false
    },
    "damageProfile": {
      "primaryStyle": "PHYSICAL",
      "dealsPhysical": true,
      "dealsMagic": true,
      "dealsTrue": false,
      "sources": {
        "physical": [
          "AA",
          "Q",
          "W"
        ],
        "magic": [
          "W",
          "E"
        ],
        "true": []
      }
    }
  },
  "jhin": {
    "attackRange": 550,
    "isMelee": false,
    "mobility": {
      "hasDashes": false,
      "hasBlinks": false,
      "dashIntensity": "LOW"
    },
    "crowdControl": {
      "hasKnockup": false,
      "hasSuppression": false,
      "hasSilence": false,
      "hasGrounding": false,
      "hasHook": false,
      "hasWallStun": false,
      "hasDisengagePeel": false,
      "createsAntiDashZone": false,
      "hasPointAndClickCC": false
    },
    "defensive": {
      "hasSpellShield": false,
      "hasProjectileWall": false,
      "hasInvulnerability": false,
      "hasUntargetability": false,
      "hasCCImmunity": false,
      "hasBasicAttackImmunity": false,
      "hasPassiveShield": false
    },
    "offensive": {
      "hasPercentMaxHp": false,
      "hasTrueDamage": false,
      "hasDelayedExecute": true,
      "isAutoAttackReliant": true,
      "isChanneledUlt": true,
      "hasMajorProjectileUlt": true,
      "hasAOEInitiation": false,
      "hasShieldBreak": false
    },
    "utility": {
      "createsTerrain": false,
      "hasTrueSight": false,
      "hasStealth": false,
      "hasEnchanterSteroid": false,
      "inflatedResistancesTank": false,
      "lowMobilitySquishy": true
    },
    "damageProfile": {
      "primaryStyle": "PHYSICAL",
      "dealsPhysical": true,
      "dealsMagic": true,
      "dealsTrue": false,
      "sources": {
        "physical": [
          "AA",
          "P",
          "Q",
          "W",
          "R"
        ],
        "magic": [
          "E"
        ],
        "true": []
      }
    }
  },
  "jinx": {
    "attackRange": 525,
    "isMelee": false,
    "attackProfile": {
      "earlyRange": 525,
      "teamfightRange": 725,
      "isMeleeEarly": false,
      "isMeleeTeamfight": false
    },
    "mobility": {
      "hasDashes": false,
      "hasBlinks": false,
      "dashIntensity": "LOW"
    },
    "crowdControl": {
      "hasKnockup": false,
      "hasSuppression": false,
      "hasSilence": false,
      "hasGrounding": false,
      "hasHook": false,
      "hasWallStun": false,
      "hasDisengagePeel": false,
      "createsAntiDashZone": false,
      "hasPointAndClickCC": false
    },
    "defensive": {
      "hasSpellShield": false,
      "hasProjectileWall": false,
      "hasInvulnerability": false,
      "hasUntargetability": false,
      "hasCCImmunity": false,
      "hasBasicAttackImmunity": false,
      "hasPassiveShield": false
    },
    "offensive": {
      "hasPercentMaxHp": false,
      "hasTrueDamage": false,
      "hasDelayedExecute": true,
      "isAutoAttackReliant": true,
      "isChanneledUlt": false,
      "hasMajorProjectileUlt": true,
      "hasAOEInitiation": false,
      "hasShieldBreak": false,
      "isOnHitHypercarry": true
    },
    "utility": {
      "createsTerrain": false,
      "hasTrueSight": false,
      "hasStealth": false,
      "hasEnchanterSteroid": false,
      "inflatedResistancesTank": false,
      "lowMobilitySquishy": true
    },
    "damageProfile": {
      "primaryStyle": "PHYSICAL",
      "dealsPhysical": true,
      "dealsMagic": true,
      "dealsTrue": false,
      "sources": {
        "physical": [
          "AA",
          "Q",
          "W",
          "R"
        ],
        "magic": [
          "E"
        ],
        "true": []
      }
    }
  },
  "kaisa": {
    "attackRange": 525,
    "isMelee": false,
    "mobility": {
      "hasDashes": true,
      "hasBlinks": false,
      "dashIntensity": "HIGH"
    },
    "crowdControl": {
      "hasKnockup": false,
      "hasSuppression": false,
      "hasSilence": false,
      "hasGrounding": false,
      "hasHook": false,
      "hasWallStun": false,
      "hasDisengagePeel": false,
      "createsAntiDashZone": false,
      "hasPointAndClickCC": false
    },
    "defensive": {
      "hasSpellShield": false,
      "hasProjectileWall": false,
      "hasInvulnerability": false,
      "hasUntargetability": false,
      "hasCCImmunity": false,
      "hasBasicAttackImmunity": false,
      "hasPassiveShield": false
    },
    "offensive": {
      "hasPercentMaxHp": false,
      "hasTrueDamage": false,
      "hasDelayedExecute": true,
      "isAutoAttackReliant": true,
      "isChanneledUlt": false,
      "hasMajorProjectileUlt": false,
      "hasAOEInitiation": false,
      "hasShieldBreak": false,
      "isOnHitHypercarry": true
    },
    "utility": {
      "createsTerrain": false,
      "hasTrueSight": false,
      "hasStealth": true,
      "hasEnchanterSteroid": false,
      "inflatedResistancesTank": false,
      "lowMobilitySquishy": false
    },
    "damageProfile": {
      "primaryStyle": "MIXED",
      "dealsPhysical": true,
      "dealsMagic": true,
      "dealsTrue": false,
      "sources": {
        "physical": [
          "AA",
          "Q"
        ],
        "magic": [
          "P",
          "W"
        ],
        "true": []
      }
    }
  },
  "kalista": {
    "attackRange": 525,
    "isMelee": false,
    "mobility": {
      "hasDashes": true,
      "hasBlinks": false,
      "dashIntensity": "HIGH"
    },
    "crowdControl": {
      "hasKnockup": true,
      "hasSuppression": false,
      "hasSilence": false,
      "hasGrounding": false,
      "hasHook": false,
      "hasWallStun": false,
      "hasDisengagePeel": false,
      "createsAntiDashZone": false,
      "hasPointAndClickCC": false
    },
    "defensive": {
      "hasSpellShield": false,
      "hasProjectileWall": false,
      "hasInvulnerability": false,
      "hasUntargetability": false,
      "hasCCImmunity": false,
      "hasBasicAttackImmunity": false,
      "hasPassiveShield": false,
      "hasAllyRescue": true
    },
    "offensive": {
      "hasPercentMaxHp": false,
      "hasTrueDamage": false,
      "hasDelayedExecute": false,
      "isAutoAttackReliant": true,
      "isChanneledUlt": false,
      "hasMajorProjectileUlt": false,
      "hasAOEInitiation": false,
      "hasShieldBreak": false,
      "isOnHitHypercarry": true
    },
    "utility": {
      "createsTerrain": false,
      "hasTrueSight": false,
      "hasStealth": false,
      "hasEnchanterSteroid": false,
      "inflatedResistancesTank": false,
      "lowMobilitySquishy": false
    },
    "damageProfile": {
      "primaryStyle": "PHYSICAL",
      "dealsPhysical": true,
      "dealsMagic": true,
      "dealsTrue": false,
      "sources": {
        "physical": [
          "AA",
          "Q",
          "E"
        ],
        "magic": [
          "W",
          "R"
        ],
        "true": []
      }
    }
  },
  "karma": {
    "attackRange": 525,
    "isMelee": false,
    "mobility": {
      "hasDashes": false,
      "hasBlinks": false,
      "dashIntensity": "LOW"
    },
    "crowdControl": {
      "hasKnockup": false,
      "hasSuppression": false,
      "hasSilence": false,
      "hasGrounding": false,
      "hasHook": false,
      "hasWallStun": false,
      "hasDisengagePeel": false,
      "createsAntiDashZone": false,
      "hasPointAndClickCC": false
    },
    "defensive": {
      "hasSpellShield": false,
      "hasProjectileWall": false,
      "hasInvulnerability": false,
      "hasUntargetability": false,
      "hasCCImmunity": false,
      "hasBasicAttackImmunity": false,
      "hasPassiveShield": false
    },
    "offensive": {
      "hasPercentMaxHp": false,
      "hasTrueDamage": false,
      "hasDelayedExecute": false,
      "isAutoAttackReliant": false,
      "isChanneledUlt": false,
      "hasMajorProjectileUlt": false,
      "hasAOEInitiation": false,
      "hasShieldBreak": false
    },
    "utility": {
      "createsTerrain": false,
      "hasTrueSight": true,
      "hasStealth": false,
      "hasEnchanterSteroid": true,
      "inflatedResistancesTank": false,
      "lowMobilitySquishy": false
    },
    "damageProfile": {
      "primaryStyle": "MAGIC",
      "dealsPhysical": true,
      "dealsMagic": true,
      "dealsTrue": false,
      "sources": {
        "physical": [
          "AA"
        ],
        "magic": [
          "Q",
          "W"
        ],
        "true": []
      }
    }
  },
  "karthus": {
    "attackRange": 450,
    "isMelee": false,
    "mobility": {
      "hasDashes": false,
      "hasBlinks": false,
      "dashIntensity": "NONE"
    },
    "crowdControl": {
      "hasKnockup": false,
      "hasSuppression": false,
      "hasSilence": false,
      "hasGrounding": false,
      "hasHook": false,
      "hasWallStun": false,
      "hasDisengagePeel": false,
      "createsAntiDashZone": false,
      "hasPointAndClickCC": false
    },
    "defensive": {
      "hasSpellShield": false,
      "hasProjectileWall": false,
      "hasInvulnerability": false,
      "hasUntargetability": false,
      "hasCCImmunity": false,
      "hasBasicAttackImmunity": false,
      "hasPassiveShield": false
    },
    "offensive": {
      "hasPercentMaxHp": false,
      "hasTrueDamage": false,
      "hasDelayedExecute": false,
      "isAutoAttackReliant": false,
      "isChanneledUlt": true,
      "hasMajorProjectileUlt": false,
      "hasAOEInitiation": false,
      "hasShieldBreak": false
    },
    "utility": {
      "createsTerrain": false,
      "hasTrueSight": false,
      "hasStealth": false,
      "hasEnchanterSteroid": false,
      "inflatedResistancesTank": false,
      "lowMobilitySquishy": true
    },
    "damageProfile": {
      "primaryStyle": "MAGIC",
      "dealsPhysical": true,
      "dealsMagic": true,
      "dealsTrue": false,
      "sources": {
        "physical": [
          "AA"
        ],
        "magic": [
          "Q",
          "E",
          "R"
        ],
        "true": []
      }
    }
  },
  "kassadin": {
    "attackRange": 150,
    "isMelee": true,
    "mobility": {
      "hasDashes": false,
      "hasBlinks": true,
      "dashIntensity": "HIGH"
    },
    "crowdControl": {
      "hasKnockup": false,
      "hasSuppression": false,
      "hasSilence": true,
      "hasGrounding": false,
      "hasHook": false,
      "hasWallStun": false,
      "hasDisengagePeel": false,
      "createsAntiDashZone": false,
      "hasPointAndClickCC": false
    },
    "defensive": {
      "hasSpellShield": false,
      "hasProjectileWall": false,
      "hasInvulnerability": false,
      "hasUntargetability": false,
      "hasCCImmunity": false,
      "hasBasicAttackImmunity": false,
      "hasPassiveShield": false
    },
    "offensive": {
      "hasPercentMaxHp": false,
      "hasTrueDamage": false,
      "hasDelayedExecute": false,
      "isAutoAttackReliant": false,
      "isChanneledUlt": false,
      "hasMajorProjectileUlt": false,
      "hasAOEInitiation": false,
      "hasShieldBreak": false
    },
    "utility": {
      "createsTerrain": false,
      "hasTrueSight": false,
      "hasStealth": false,
      "hasEnchanterSteroid": false,
      "inflatedResistancesTank": false,
      "lowMobilitySquishy": false
    },
    "damageProfile": {
      "primaryStyle": "MAGIC",
      "dealsPhysical": true,
      "dealsMagic": true,
      "dealsTrue": false,
      "sources": {
        "physical": [
          "AA"
        ],
        "magic": [
          "Q",
          "W",
          "E",
          "R"
        ],
        "true": []
      }
    }
  },
  "katarina": {
    "attackRange": 125,
    "isMelee": true,
    "mobility": {
      "hasDashes": false,
      "hasBlinks": true,
      "dashIntensity": "HIGH"
    },
    "crowdControl": {
      "hasKnockup": false,
      "hasSuppression": false,
      "hasSilence": false,
      "hasGrounding": false,
      "hasHook": false,
      "hasWallStun": false,
      "hasDisengagePeel": false,
      "createsAntiDashZone": false,
      "hasPointAndClickCC": false
    },
    "defensive": {
      "hasSpellShield": false,
      "hasProjectileWall": false,
      "hasInvulnerability": false,
      "hasUntargetability": false,
      "hasCCImmunity": false,
      "hasBasicAttackImmunity": false,
      "hasPassiveShield": false
    },
    "offensive": {
      "hasPercentMaxHp": false,
      "hasTrueDamage": false,
      "hasDelayedExecute": false,
      "isAutoAttackReliant": false,
      "isChanneledUlt": true,
      "hasMajorProjectileUlt": false,
      "hasAOEInitiation": false,
      "hasShieldBreak": false
    },
    "utility": {
      "createsTerrain": false,
      "hasTrueSight": false,
      "hasStealth": false,
      "hasEnchanterSteroid": false,
      "inflatedResistancesTank": false,
      "lowMobilitySquishy": false
    },
    "damageProfile": {
      "primaryStyle": "MIXED",
      "dealsPhysical": true,
      "dealsMagic": true,
      "dealsTrue": false,
      "sources": {
        "physical": [
          "AA",
          "R"
        ],
        "magic": [
          "P",
          "Q",
          "E",
          "R"
        ],
        "true": []
      }
    }
  },
  "kayle": {
    "attackRange": 175,
    "isMelee": true,
    "mobility": {
      "hasDashes": false,
      "hasBlinks": false,
      "dashIntensity": "LOW"
    },
    "crowdControl": {
      "hasKnockup": false,
      "hasSuppression": false,
      "hasSilence": false,
      "hasGrounding": false,
      "hasHook": false,
      "hasWallStun": false,
      "hasDisengagePeel": false,
      "createsAntiDashZone": false,
      "hasPointAndClickCC": false
    },
    "defensive": {
      "hasSpellShield": false,
      "hasProjectileWall": false,
      "hasInvulnerability": true,
      "hasUntargetability": false,
      "hasCCImmunity": false,
      "hasBasicAttackImmunity": false,
      "hasPassiveShield": false
    },
    "offensive": {
      "hasPercentMaxHp": false,
      "hasTrueDamage": false,
      "hasDelayedExecute": true,
      "isAutoAttackReliant": true,
      "isChanneledUlt": false,
      "hasMajorProjectileUlt": false,
      "hasAOEInitiation": false,
      "hasShieldBreak": false,
      "isOnHitHypercarry": true
    },
    "utility": {
      "createsTerrain": false,
      "hasTrueSight": false,
      "hasStealth": false,
      "hasEnchanterSteroid": false,
      "inflatedResistancesTank": false,
      "lowMobilitySquishy": false
    },
    "damageProfile": {
      "primaryStyle": "MIXED",
      "dealsPhysical": true,
      "dealsMagic": true,
      "dealsTrue": false,
      "sources": {
        "physical": [
          "AA"
        ],
        "magic": [
          "P",
          "Q",
          "E",
          "R"
        ],
        "true": []
      },
      "hasOnHit": true
    },
    "attackProfile": {
      "earlyRange": 175,
      "teamfightRange": 525,
      "isMeleeEarly": true,
      "isMeleeTeamfight": false
    }
  },
  "kayn": {
    "attackRange": 175,
    "isMelee": true,
    "mobility": {
      "hasDashes": true,
      "hasBlinks": false,
      "dashIntensity": "HIGH"
    },
    "crowdControl": {
      "hasKnockup": true,
      "hasSuppression": false,
      "hasSilence": false,
      "hasGrounding": false,
      "hasHook": false,
      "hasWallStun": false,
      "hasDisengagePeel": false,
      "createsAntiDashZone": false,
      "hasPointAndClickCC": false
    },
    "defensive": {
      "hasSpellShield": false,
      "hasProjectileWall": false,
      "hasInvulnerability": false,
      "hasUntargetability": true,
      "hasCCImmunity": false,
      "hasBasicAttackImmunity": false,
      "hasPassiveShield": false
    },
    "offensive": {
      "hasPercentMaxHp": true,
      "hasTrueDamage": false,
      "hasDelayedExecute": false,
      "isAutoAttackReliant": false,
      "isChanneledUlt": false,
      "hasMajorProjectileUlt": false,
      "hasAOEInitiation": false,
      "hasShieldBreak": false
    },
    "utility": {
      "createsTerrain": false,
      "hasTrueSight": false,
      "hasStealth": false,
      "hasEnchanterSteroid": false,
      "inflatedResistancesTank": false,
      "lowMobilitySquishy": false
    },
    "damageProfile": {
      "primaryStyle": "PHYSICAL",
      "dealsPhysical": true,
      "dealsMagic": true,
      "dealsTrue": false,
      "sources": {
        "physical": [
          "AA",
          "P",
          "Q",
          "W",
          "R"
        ],
        "magic": [
          "P"
        ],
        "true": []
      }
    }
  },
  "kennen": {
    "attackRange": 550,
    "isMelee": false,
    "mobility": {
      "hasDashes": false,
      "hasBlinks": false,
      "dashIntensity": "LOW"
    },
    "crowdControl": {
      "hasKnockup": false,
      "hasSuppression": false,
      "hasSilence": false,
      "hasGrounding": false,
      "hasHook": false,
      "hasWallStun": false,
      "hasDisengagePeel": false,
      "createsAntiDashZone": false,
      "hasPointAndClickCC": false
    },
    "defensive": {
      "hasSpellShield": false,
      "hasProjectileWall": false,
      "hasInvulnerability": false,
      "hasUntargetability": false,
      "hasCCImmunity": false,
      "hasBasicAttackImmunity": false,
      "hasPassiveShield": false
    },
    "offensive": {
      "hasPercentMaxHp": false,
      "hasTrueDamage": false,
      "hasDelayedExecute": false,
      "isAutoAttackReliant": false,
      "isChanneledUlt": false,
      "hasMajorProjectileUlt": false,
      "hasAOEInitiation": true,
      "hasShieldBreak": false
    },
    "utility": {
      "createsTerrain": false,
      "hasTrueSight": false,
      "hasStealth": false,
      "hasEnchanterSteroid": false,
      "inflatedResistancesTank": false,
      "lowMobilitySquishy": false
    },
    "damageProfile": {
      "primaryStyle": "MAGIC",
      "dealsPhysical": true,
      "dealsMagic": true,
      "dealsTrue": false,
      "sources": {
        "physical": [
          "AA"
        ],
        "magic": [
          "Q",
          "W",
          "E",
          "R"
        ],
        "true": []
      }
    }
  },
  "khazix": {
    "attackRange": 125,
    "isMelee": true,
    "mobility": {
      "hasDashes": true,
      "hasBlinks": false,
      "dashIntensity": "HIGH"
    },
    "crowdControl": {
      "hasKnockup": false,
      "hasSuppression": false,
      "hasSilence": false,
      "hasGrounding": false,
      "hasHook": false,
      "hasWallStun": false,
      "hasDisengagePeel": false,
      "createsAntiDashZone": false,
      "hasPointAndClickCC": false
    },
    "defensive": {
      "hasSpellShield": false,
      "hasProjectileWall": false,
      "hasInvulnerability": false,
      "hasUntargetability": false,
      "hasCCImmunity": false,
      "hasBasicAttackImmunity": false,
      "hasPassiveShield": false
    },
    "offensive": {
      "hasPercentMaxHp": false,
      "hasTrueDamage": false,
      "hasDelayedExecute": false,
      "isAutoAttackReliant": false,
      "isChanneledUlt": false,
      "hasMajorProjectileUlt": false,
      "hasAOEInitiation": false,
      "hasShieldBreak": false
    },
    "utility": {
      "createsTerrain": false,
      "hasTrueSight": false,
      "hasStealth": true,
      "hasEnchanterSteroid": false,
      "inflatedResistancesTank": false,
      "lowMobilitySquishy": false
    },
    "damageProfile": {
      "primaryStyle": "PHYSICAL",
      "dealsPhysical": true,
      "dealsMagic": true,
      "dealsTrue": false,
      "sources": {
        "physical": [
          "AA",
          "Q",
          "W",
          "E"
        ],
        "magic": [
          "P"
        ],
        "true": []
      }
    }
  },
  "kindred": {
    "attackRange": 500,
    "isMelee": false,
    "mobility": {
      "hasDashes": true,
      "hasBlinks": false,
      "dashIntensity": "LOW"
    },
    "crowdControl": {
      "hasKnockup": false,
      "hasSuppression": false,
      "hasSilence": false,
      "hasGrounding": false,
      "hasHook": false,
      "hasWallStun": false,
      "hasDisengagePeel": false,
      "createsAntiDashZone": false,
      "hasPointAndClickCC": false
    },
    "defensive": {
      "hasSpellShield": false,
      "hasProjectileWall": false,
      "hasInvulnerability": false,
      "hasUntargetability": false,
      "hasCCImmunity": false,
      "hasBasicAttackImmunity": false,
      "hasPassiveShield": false,
      "hasDeathPrevention": true
    },
    "offensive": {
      "hasPercentMaxHp": false,
      "hasTrueDamage": false,
      "hasDelayedExecute": true,
      "isAutoAttackReliant": true,
      "isChanneledUlt": false,
      "hasMajorProjectileUlt": false,
      "hasAOEInitiation": false,
      "hasShieldBreak": false
    },
    "utility": {
      "createsTerrain": false,
      "hasTrueSight": false,
      "hasStealth": false,
      "hasEnchanterSteroid": false,
      "inflatedResistancesTank": false,
      "lowMobilitySquishy": false
    },
    "damageProfile": {
      "primaryStyle": "PHYSICAL",
      "dealsPhysical": true,
      "dealsMagic": true,
      "dealsTrue": false,
      "sources": {
        "physical": [
          "AA",
          "P",
          "Q",
          "E"
        ],
        "magic": [
          "W"
        ],
        "true": []
      }
    }
  },
  "kled": {
    "attackRange": 125,
    "isMelee": true,
    "mobility": {
      "hasDashes": true,
      "hasBlinks": false,
      "dashIntensity": "HIGH",
      "hasLinearCharge": true
    },
    "crowdControl": {
      "hasKnockup": true,
      "hasSuppression": false,
      "hasSilence": false,
      "hasGrounding": false,
      "hasHook": false,
      "hasWallStun": false,
      "hasDisengagePeel": false,
      "createsAntiDashZone": false,
      "hasPointAndClickCC": false
    },
    "defensive": {
      "hasSpellShield": false,
      "hasProjectileWall": false,
      "hasInvulnerability": false,
      "hasUntargetability": true,
      "hasCCImmunity": false,
      "hasBasicAttackImmunity": false,
      "hasPassiveShield": false
    },
    "offensive": {
      "hasPercentMaxHp": true,
      "hasTrueDamage": false,
      "hasDelayedExecute": false,
      "isAutoAttackReliant": true,
      "isChanneledUlt": false,
      "hasMajorProjectileUlt": false,
      "hasAOEInitiation": false,
      "hasShieldBreak": false
    },
    "utility": {
      "createsTerrain": false,
      "hasTrueSight": true,
      "hasStealth": false,
      "hasEnchanterSteroid": false,
      "inflatedResistancesTank": false,
      "lowMobilitySquishy": false
    },
    "damageProfile": {
      "primaryStyle": "PHYSICAL",
      "dealsPhysical": true,
      "dealsMagic": false,
      "dealsTrue": false,
      "sources": {
        "physical": [
          "AA",
          "Q",
          "W",
          "E",
          "R"
        ],
        "magic": [],
        "true": []
      }
    }
  },
  "kogmaw": {
    "attackRange": 500,
    "isMelee": false,
    "mobility": {
      "hasDashes": false,
      "hasBlinks": false,
      "dashIntensity": "NONE"
    },
    "crowdControl": {
      "hasKnockup": false,
      "hasSuppression": false,
      "hasSilence": false,
      "hasGrounding": false,
      "hasHook": false,
      "hasWallStun": false,
      "hasDisengagePeel": false,
      "createsAntiDashZone": false,
      "hasPointAndClickCC": false
    },
    "defensive": {
      "hasSpellShield": false,
      "hasProjectileWall": false,
      "hasInvulnerability": false,
      "hasUntargetability": false,
      "hasCCImmunity": false,
      "hasBasicAttackImmunity": false,
      "hasPassiveShield": false
    },
    "offensive": {
      "hasPercentMaxHp": true,
      "hasTrueDamage": true,
      "hasDelayedExecute": true,
      "isAutoAttackReliant": true,
      "isChanneledUlt": false,
      "hasMajorProjectileUlt": false,
      "hasAOEInitiation": false,
      "hasShieldBreak": false,
      "isOnHitHypercarry": true
    },
    "utility": {
      "createsTerrain": false,
      "hasTrueSight": false,
      "hasStealth": false,
      "hasEnchanterSteroid": false,
      "inflatedResistancesTank": false,
      "lowMobilitySquishy": true
    },
    "damageProfile": {
      "primaryStyle": "MIXED",
      "dealsPhysical": true,
      "dealsMagic": true,
      "dealsTrue": true,
      "sources": {
        "physical": [
          "AA"
        ],
        "magic": [
          "Q",
          "W",
          "E",
          "R"
        ],
        "true": [
          "P"
        ]
      }
    }
  },
  "ksante": {
    "attackRange": 150,
    "isMelee": true,
    "mobility": {
      "hasDashes": true,
      "hasBlinks": false,
      "dashIntensity": "HIGH"
    },
    "crowdControl": {
      "hasKnockup": true,
      "hasSuppression": false,
      "hasSilence": false,
      "hasGrounding": false,
      "hasHook": false,
      "hasWallStun": false,
      "hasDisengagePeel": false,
      "createsAntiDashZone": false,
      "hasPointAndClickCC": false
    },
    "defensive": {
      "hasSpellShield": false,
      "hasProjectileWall": false,
      "hasInvulnerability": false,
      "hasUntargetability": false,
      "hasCCImmunity": true,
      "hasBasicAttackImmunity": false,
      "hasPassiveShield": false
    },
    "offensive": {
      "hasPercentMaxHp": true,
      "hasTrueDamage": true,
      "hasDelayedExecute": false,
      "isAutoAttackReliant": false,
      "isChanneledUlt": false,
      "hasMajorProjectileUlt": false,
      "hasAOEInitiation": false,
      "hasShieldBreak": false
    },
    "utility": {
      "createsTerrain": false,
      "hasTrueSight": false,
      "hasStealth": false,
      "hasEnchanterSteroid": false,
      "inflatedResistancesTank": true,
      "lowMobilitySquishy": false
    },
    "damageProfile": {
      "primaryStyle": "PHYSICAL",
      "dealsPhysical": true,
      "dealsMagic": false,
      "dealsTrue": true,
      "sources": {
        "physical": [
          "AA",
          "P",
          "Q",
          "W",
          "R"
        ],
        "magic": [],
        "true": [
          "P"
        ]
      }
    }
  },
  "leblanc": {
    "attackRange": 525,
    "isMelee": false,
    "mobility": {
      "hasDashes": true,
      "hasBlinks": true,
      "dashIntensity": "HIGH"
    },
    "crowdControl": {
      "hasKnockup": false,
      "hasSuppression": false,
      "hasSilence": false,
      "hasGrounding": false,
      "hasHook": false,
      "hasWallStun": false,
      "hasDisengagePeel": false,
      "createsAntiDashZone": false,
      "hasPointAndClickCC": false
    },
    "defensive": {
      "hasSpellShield": false,
      "hasProjectileWall": false,
      "hasInvulnerability": false,
      "hasUntargetability": false,
      "hasCCImmunity": false,
      "hasBasicAttackImmunity": false,
      "hasPassiveShield": false
    },
    "offensive": {
      "hasPercentMaxHp": false,
      "hasTrueDamage": false,
      "hasDelayedExecute": false,
      "isAutoAttackReliant": false,
      "isChanneledUlt": false,
      "hasMajorProjectileUlt": false,
      "hasAOEInitiation": false,
      "hasShieldBreak": false
    },
    "utility": {
      "createsTerrain": false,
      "hasTrueSight": false,
      "hasStealth": true,
      "hasEnchanterSteroid": false,
      "inflatedResistancesTank": false,
      "lowMobilitySquishy": false
    },
    "damageProfile": {
      "primaryStyle": "MAGIC",
      "dealsPhysical": true,
      "dealsMagic": true,
      "dealsTrue": false,
      "sources": {
        "physical": [
          "AA"
        ],
        "magic": [
          "Q",
          "W",
          "E",
          "R"
        ],
        "true": []
      }
    }
  },
  "leesin": {
    "attackRange": 125,
    "isMelee": true,
    "mobility": {
      "hasDashes": true,
      "hasBlinks": false,
      "dashIntensity": "HIGH"
    },
    "crowdControl": {
      "hasKnockup": true,
      "hasSuppression": false,
      "hasSilence": false,
      "hasGrounding": false,
      "hasHook": false,
      "hasWallStun": false,
      "hasDisengagePeel": true,
      "createsAntiDashZone": false,
      "hasPointAndClickCC": false
    },
    "defensive": {
      "hasSpellShield": false,
      "hasProjectileWall": false,
      "hasInvulnerability": false,
      "hasUntargetability": false,
      "hasCCImmunity": false,
      "hasBasicAttackImmunity": false,
      "hasPassiveShield": false
    },
    "offensive": {
      "hasPercentMaxHp": false,
      "hasTrueDamage": false,
      "hasDelayedExecute": true,
      "isAutoAttackReliant": false,
      "isChanneledUlt": false,
      "hasMajorProjectileUlt": false,
      "hasAOEInitiation": false,
      "hasShieldBreak": false
    },
    "utility": {
      "createsTerrain": false,
      "hasTrueSight": true,
      "hasStealth": false,
      "hasEnchanterSteroid": false,
      "inflatedResistancesTank": false,
      "lowMobilitySquishy": false
    },
    "damageProfile": {
      "primaryStyle": "PHYSICAL",
      "dealsPhysical": true,
      "dealsMagic": true,
      "dealsTrue": false,
      "sources": {
        "physical": [
          "AA",
          "Q",
          "R"
        ],
        "magic": [
          "E"
        ],
        "true": []
      }
    }
  },
  "leona": {
    "attackRange": 125,
    "isMelee": true,
    "mobility": {
      "hasDashes": true,
      "hasBlinks": false,
      "dashIntensity": "LOW"
    },
    "crowdControl": {
      "hasKnockup": false,
      "hasSuppression": false,
      "hasSilence": false,
      "hasGrounding": false,
      "hasHook": false,
      "hasWallStun": false,
      "hasDisengagePeel": false,
      "createsAntiDashZone": false,
      "hasPointAndClickCC": true
    },
    "defensive": {
      "hasSpellShield": false,
      "hasProjectileWall": false,
      "hasInvulnerability": false,
      "hasUntargetability": false,
      "hasCCImmunity": false,
      "hasBasicAttackImmunity": false,
      "hasPassiveShield": false
    },
    "offensive": {
      "hasPercentMaxHp": false,
      "hasTrueDamage": false,
      "hasDelayedExecute": false,
      "isAutoAttackReliant": false,
      "isChanneledUlt": false,
      "hasMajorProjectileUlt": false,
      "hasAOEInitiation": true,
      "hasShieldBreak": false
    },
    "utility": {
      "createsTerrain": false,
      "hasTrueSight": false,
      "hasStealth": false,
      "hasEnchanterSteroid": false,
      "inflatedResistancesTank": true,
      "lowMobilitySquishy": false
    },
    "damageProfile": {
      "primaryStyle": "MAGIC",
      "dealsPhysical": true,
      "dealsMagic": true,
      "dealsTrue": false,
      "sources": {
        "physical": [
          "AA"
        ],
        "magic": [
          "P",
          "Q",
          "W",
          "E",
          "R"
        ],
        "true": []
      }
    }
  },
  "lillia": {
    "attackRange": 325,
    "isMelee": false,
    "mobility": {
      "hasDashes": false,
      "hasBlinks": false,
      "dashIntensity": "HIGH"
    },
    "crowdControl": {
      "hasKnockup": false,
      "hasSuppression": false,
      "hasSilence": false,
      "hasGrounding": false,
      "hasHook": false,
      "hasWallStun": false,
      "hasDisengagePeel": false,
      "createsAntiDashZone": false,
      "hasPointAndClickCC": false
    },
    "defensive": {
      "hasSpellShield": false,
      "hasProjectileWall": false,
      "hasInvulnerability": false,
      "hasUntargetability": false,
      "hasCCImmunity": false,
      "hasBasicAttackImmunity": false,
      "hasPassiveShield": false
    },
    "offensive": {
      "hasPercentMaxHp": true,
      "hasTrueDamage": true,
      "hasDelayedExecute": false,
      "isAutoAttackReliant": false,
      "isChanneledUlt": false,
      "hasMajorProjectileUlt": false,
      "hasAOEInitiation": true,
      "hasShieldBreak": false
    },
    "utility": {
      "createsTerrain": false,
      "hasTrueSight": false,
      "hasStealth": false,
      "hasEnchanterSteroid": false,
      "inflatedResistancesTank": false,
      "lowMobilitySquishy": false
    },
    "damageProfile": {
      "primaryStyle": "MAGIC",
      "dealsPhysical": true,
      "dealsMagic": true,
      "dealsTrue": true,
      "sources": {
        "physical": [
          "AA"
        ],
        "magic": [
          "P",
          "Q",
          "W",
          "E",
          "R"
        ],
        "true": [
          "Q"
        ]
      }
    }
  },
  "lissandra": {
    "attackRange": 550,
    "isMelee": false,
    "mobility": {
      "hasDashes": true,
      "hasBlinks": true,
      "dashIntensity": "LOW"
    },
    "crowdControl": {
      "hasKnockup": false,
      "hasSuppression": false,
      "hasSilence": false,
      "hasGrounding": false,
      "hasHook": false,
      "hasWallStun": false,
      "hasDisengagePeel": false,
      "createsAntiDashZone": false,
      "hasPointAndClickCC": true
    },
    "defensive": {
      "hasSpellShield": false,
      "hasProjectileWall": false,
      "hasInvulnerability": true,
      "hasUntargetability": true,
      "hasCCImmunity": false,
      "hasBasicAttackImmunity": false,
      "hasPassiveShield": false
    },
    "offensive": {
      "hasPercentMaxHp": false,
      "hasTrueDamage": false,
      "hasDelayedExecute": false,
      "isAutoAttackReliant": false,
      "isChanneledUlt": false,
      "hasMajorProjectileUlt": false,
      "hasAOEInitiation": true,
      "hasShieldBreak": false
    },
    "utility": {
      "createsTerrain": false,
      "hasTrueSight": false,
      "hasStealth": false,
      "hasEnchanterSteroid": false,
      "inflatedResistancesTank": false,
      "lowMobilitySquishy": false
    },
    "damageProfile": {
      "primaryStyle": "MAGIC",
      "dealsPhysical": true,
      "dealsMagic": true,
      "dealsTrue": false,
      "sources": {
        "physical": [
          "AA"
        ],
        "magic": [
          "P",
          "Q",
          "W",
          "E",
          "R"
        ],
        "true": []
      }
    }
  },
  "locke": {
    "attackRange": 125,
    "isMelee": true,
    "mobility": {
      "hasDashes": true,
      "hasBlinks": true,
      "dashIntensity": "HIGH"
    },
    "crowdControl": {
      "hasKnockup": false,
      "hasSuppression": false,
      "hasSilence": false,
      "hasGrounding": false,
      "hasHook": false,
      "hasWallStun": false,
      "hasDisengagePeel": false,
      "createsAntiDashZone": false,
      "hasPointAndClickCC": false
    },
    "defensive": {
      "hasSpellShield": false,
      "hasProjectileWall": false,
      "hasInvulnerability": false,
      "hasUntargetability": false,
      "hasCCImmunity": false,
      "hasBasicAttackImmunity": false,
      "hasPassiveShield": false
    },
    "offensive": {
      "hasPercentMaxHp": false,
      "hasTrueDamage": false,
      "hasDelayedExecute": true,
      "isAutoAttackReliant": false,
      "isChanneledUlt": false,
      "hasMajorProjectileUlt": false,
      "hasAOEInitiation": false,
      "hasShieldBreak": false
    },
    "utility": {
      "createsTerrain": false,
      "hasTrueSight": false,
      "hasStealth": false,
      "hasEnchanterSteroid": false,
      "inflatedResistancesTank": false,
      "lowMobilitySquishy": false
    },
    "damageProfile": {
      "primaryStyle": "MAGIC",
      "dealsPhysical": true,
      "dealsMagic": true,
      "dealsTrue": false,
      "sources": {
        "physical": [
          "AA"
        ],
        "magic": [
          "P",
          "Q",
          "W",
          "E",
          "R"
        ],
        "true": []
      }
    }
  },
  "lucian": {
    "attackRange": 500,
    "isMelee": false,
    "mobility": {
      "hasDashes": true,
      "hasBlinks": false,
      "dashIntensity": "HIGH"
    },
    "crowdControl": {
      "hasKnockup": false,
      "hasSuppression": false,
      "hasSilence": false,
      "hasGrounding": false,
      "hasHook": false,
      "hasWallStun": false,
      "hasDisengagePeel": false,
      "createsAntiDashZone": false,
      "hasPointAndClickCC": false
    },
    "defensive": {
      "hasSpellShield": false,
      "hasProjectileWall": false,
      "hasInvulnerability": false,
      "hasUntargetability": false,
      "hasCCImmunity": false,
      "hasBasicAttackImmunity": false,
      "hasPassiveShield": false
    },
    "offensive": {
      "hasPercentMaxHp": false,
      "hasTrueDamage": false,
      "hasDelayedExecute": false,
      "isAutoAttackReliant": true,
      "isChanneledUlt": true,
      "hasMajorProjectileUlt": true,
      "hasAOEInitiation": false,
      "hasShieldBreak": false,
      "isOnHitHypercarry": true
    },
    "utility": {
      "createsTerrain": false,
      "hasTrueSight": false,
      "hasStealth": false,
      "hasEnchanterSteroid": false,
      "inflatedResistancesTank": false,
      "lowMobilitySquishy": false
    },
    "damageProfile": {
      "primaryStyle": "PHYSICAL",
      "dealsPhysical": true,
      "dealsMagic": true,
      "dealsTrue": false,
      "sources": {
        "physical": [
          "AA",
          "P",
          "Q",
          "R"
        ],
        "magic": [
          "P",
          "W"
        ],
        "true": []
      }
    }
  },
  "lulu": {
    "attackRange": 550,
    "isMelee": false,
    "mobility": {
      "hasDashes": false,
      "hasBlinks": false,
      "dashIntensity": "LOW"
    },
    "crowdControl": {
      "hasKnockup": true,
      "hasSuppression": false,
      "hasSilence": false,
      "hasGrounding": false,
      "hasHook": false,
      "hasWallStun": false,
      "hasDisengagePeel": false,
      "createsAntiDashZone": false,
      "hasPointAndClickCC": true
    },
    "defensive": {
      "hasSpellShield": false,
      "hasProjectileWall": false,
      "hasInvulnerability": false,
      "hasUntargetability": false,
      "hasCCImmunity": false,
      "hasBasicAttackImmunity": false,
      "hasPassiveShield": false
    },
    "offensive": {
      "hasPercentMaxHp": false,
      "hasTrueDamage": false,
      "hasDelayedExecute": false,
      "isAutoAttackReliant": false,
      "isChanneledUlt": false,
      "hasMajorProjectileUlt": false,
      "hasAOEInitiation": false,
      "hasShieldBreak": false
    },
    "utility": {
      "createsTerrain": false,
      "hasTrueSight": true,
      "hasStealth": false,
      "hasEnchanterSteroid": true,
      "inflatedResistancesTank": false,
      "lowMobilitySquishy": false
    },
    "damageProfile": {
      "primaryStyle": "MAGIC",
      "dealsPhysical": true,
      "dealsMagic": true,
      "dealsTrue": false,
      "sources": {
        "physical": [
          "AA"
        ],
        "magic": [
          "P",
          "Q",
          "E"
        ],
        "true": []
      }
    }
  },
  "lux": {
    "attackRange": 550,
    "isMelee": false,
    "mobility": {
      "hasDashes": false,
      "hasBlinks": false,
      "dashIntensity": "NONE"
    },
    "crowdControl": {
      "hasKnockup": false,
      "hasSuppression": false,
      "hasSilence": false,
      "hasGrounding": false,
      "hasHook": false,
      "hasWallStun": false,
      "hasDisengagePeel": false,
      "createsAntiDashZone": false,
      "hasPointAndClickCC": false
    },
    "defensive": {
      "hasSpellShield": false,
      "hasProjectileWall": false,
      "hasInvulnerability": false,
      "hasUntargetability": false,
      "hasCCImmunity": false,
      "hasBasicAttackImmunity": false,
      "hasPassiveShield": false
    },
    "offensive": {
      "hasPercentMaxHp": false,
      "hasTrueDamage": false,
      "hasDelayedExecute": false,
      "isAutoAttackReliant": false,
      "isChanneledUlt": false,
      "hasMajorProjectileUlt": false,
      "hasAOEInitiation": false,
      "hasShieldBreak": false
    },
    "utility": {
      "createsTerrain": false,
      "hasTrueSight": false,
      "hasStealth": false,
      "hasEnchanterSteroid": false,
      "inflatedResistancesTank": false,
      "lowMobilitySquishy": true
    },
    "damageProfile": {
      "primaryStyle": "MAGIC",
      "dealsPhysical": true,
      "dealsMagic": true,
      "dealsTrue": false,
      "sources": {
        "physical": [
          "AA"
        ],
        "magic": [
          "P",
          "Q",
          "E",
          "R"
        ],
        "true": []
      }
    }
  },
  "malphite": {
    "attackRange": 125,
    "isMelee": true,
    "mobility": {
      "hasDashes": true,
      "hasBlinks": false,
      "dashIntensity": "LOW",
      "hasLinearCharge": true
    },
    "crowdControl": {
      "hasKnockup": true,
      "hasSuppression": false,
      "hasSilence": false,
      "hasGrounding": false,
      "hasHook": false,
      "hasWallStun": false,
      "hasDisengagePeel": false,
      "createsAntiDashZone": false,
      "hasPointAndClickCC": false
    },
    "defensive": {
      "hasSpellShield": false,
      "hasProjectileWall": false,
      "hasInvulnerability": false,
      "hasUntargetability": false,
      "hasCCImmunity": false,
      "hasBasicAttackImmunity": false,
      "hasPassiveShield": true
    },
    "offensive": {
      "hasPercentMaxHp": false,
      "hasTrueDamage": false,
      "hasDelayedExecute": false,
      "isAutoAttackReliant": false,
      "isChanneledUlt": false,
      "hasMajorProjectileUlt": false,
      "hasAOEInitiation": true,
      "hasShieldBreak": false
    },
    "utility": {
      "createsTerrain": false,
      "hasTrueSight": false,
      "hasStealth": false,
      "hasEnchanterSteroid": false,
      "inflatedResistancesTank": true,
      "lowMobilitySquishy": false
    },
    "damageProfile": {
      "primaryStyle": "MAGIC",
      "dealsPhysical": true,
      "dealsMagic": true,
      "dealsTrue": false,
      "sources": {
        "physical": [
          "AA",
          "W"
        ],
        "magic": [
          "Q",
          "E",
          "R"
        ],
        "true": []
      }
    }
  },
  "malzahar": {
    "attackRange": 500,
    "isMelee": false,
    "mobility": {
      "hasDashes": false,
      "hasBlinks": false,
      "dashIntensity": "NONE"
    },
    "crowdControl": {
      "hasKnockup": false,
      "hasSuppression": true,
      "hasSilence": true,
      "hasGrounding": false,
      "hasHook": false,
      "hasWallStun": false,
      "hasDisengagePeel": false,
      "createsAntiDashZone": false,
      "hasPointAndClickCC": true
    },
    "defensive": {
      "hasSpellShield": true,
      "hasProjectileWall": false,
      "hasInvulnerability": false,
      "hasUntargetability": false,
      "hasCCImmunity": true,
      "hasBasicAttackImmunity": false,
      "hasPassiveShield": false
    },
    "offensive": {
      "hasPercentMaxHp": true,
      "hasTrueDamage": false,
      "hasDelayedExecute": false,
      "isAutoAttackReliant": false,
      "isChanneledUlt": true,
      "hasMajorProjectileUlt": false,
      "hasAOEInitiation": false,
      "hasShieldBreak": false
    },
    "utility": {
      "createsTerrain": false,
      "hasTrueSight": false,
      "hasStealth": false,
      "hasEnchanterSteroid": false,
      "inflatedResistancesTank": false,
      "lowMobilitySquishy": true
    },
    "damageProfile": {
      "primaryStyle": "MAGIC",
      "dealsPhysical": true,
      "dealsMagic": true,
      "dealsTrue": false,
      "sources": {
        "physical": [
          "AA"
        ],
        "magic": [
          "Q",
          "W",
          "E",
          "R"
        ],
        "true": []
      }
    }
  },
  "maokai": {
    "attackRange": 125,
    "isMelee": true,
    "mobility": {
      "hasDashes": true,
      "hasBlinks": false,
      "dashIntensity": "LOW"
    },
    "crowdControl": {
      "hasKnockup": true,
      "hasSuppression": false,
      "hasSilence": false,
      "hasGrounding": false,
      "hasHook": false,
      "hasWallStun": false,
      "hasDisengagePeel": false,
      "createsAntiDashZone": false,
      "hasPointAndClickCC": true
    },
    "defensive": {
      "hasSpellShield": false,
      "hasProjectileWall": false,
      "hasInvulnerability": false,
      "hasUntargetability": true,
      "hasCCImmunity": false,
      "hasBasicAttackImmunity": false,
      "hasPassiveShield": false
    },
    "offensive": {
      "hasPercentMaxHp": true,
      "hasTrueDamage": false,
      "hasDelayedExecute": false,
      "isAutoAttackReliant": false,
      "isChanneledUlt": false,
      "hasMajorProjectileUlt": false,
      "hasAOEInitiation": true,
      "hasShieldBreak": false
    },
    "utility": {
      "createsTerrain": false,
      "hasTrueSight": false,
      "hasStealth": false,
      "hasEnchanterSteroid": false,
      "inflatedResistancesTank": true,
      "lowMobilitySquishy": false
    },
    "damageProfile": {
      "primaryStyle": "MAGIC",
      "dealsPhysical": true,
      "dealsMagic": true,
      "dealsTrue": false,
      "sources": {
        "physical": [
          "AA"
        ],
        "magic": [
          "Q",
          "W",
          "E",
          "R"
        ],
        "true": []
      }
    }
  },
  "masteryi": {
    "attackRange": 175,
    "isMelee": true,
    "mobility": {
      "hasDashes": false,
      "hasBlinks": false,
      "dashIntensity": "HIGH"
    },
    "crowdControl": {
      "hasKnockup": false,
      "hasSuppression": false,
      "hasSilence": false,
      "hasGrounding": false,
      "hasHook": false,
      "hasWallStun": false,
      "hasDisengagePeel": false,
      "createsAntiDashZone": false,
      "hasPointAndClickCC": false
    },
    "defensive": {
      "hasSpellShield": false,
      "hasProjectileWall": false,
      "hasInvulnerability": false,
      "hasUntargetability": true,
      "hasCCImmunity": false,
      "hasBasicAttackImmunity": false,
      "hasPassiveShield": false
    },
    "offensive": {
      "hasPercentMaxHp": false,
      "hasTrueDamage": true,
      "hasDelayedExecute": false,
      "isAutoAttackReliant": true,
      "isChanneledUlt": false,
      "hasMajorProjectileUlt": false,
      "hasAOEInitiation": false,
      "hasShieldBreak": false,
      "isOnHitHypercarry": true
    },
    "utility": {
      "createsTerrain": false,
      "hasTrueSight": false,
      "hasStealth": false,
      "hasEnchanterSteroid": false,
      "inflatedResistancesTank": false,
      "lowMobilitySquishy": false
    },
    "damageProfile": {
      "primaryStyle": "TRUE",
      "dealsPhysical": true,
      "dealsMagic": false,
      "dealsTrue": true,
      "sources": {
        "physical": [
          "AA",
          "P",
          "Q"
        ],
        "magic": [],
        "true": [
          "E"
        ]
      }
    }
  },
  "mel": {
    "attackRange": 550,
    "isMelee": false,
    "mobility": {
      "hasDashes": false,
      "hasBlinks": false,
      "dashIntensity": "NONE"
    },
    "crowdControl": {
      "hasKnockup": false,
      "hasSuppression": false,
      "hasSilence": false,
      "hasGrounding": false,
      "hasHook": false,
      "hasWallStun": false,
      "hasDisengagePeel": false,
      "createsAntiDashZone": false,
      "hasPointAndClickCC": false
    },
    "defensive": {
      "hasSpellShield": false,
      "hasProjectileWall": false,
      "hasInvulnerability": false,
      "hasUntargetability": false,
      "hasCCImmunity": false,
      "hasBasicAttackImmunity": false,
      "hasPassiveShield": false
    },
    "offensive": {
      "hasPercentMaxHp": false,
      "hasTrueDamage": false,
      "hasDelayedExecute": false,
      "isAutoAttackReliant": false,
      "isChanneledUlt": false,
      "hasMajorProjectileUlt": false,
      "hasAOEInitiation": false,
      "hasShieldBreak": false
    },
    "utility": {
      "createsTerrain": false,
      "hasTrueSight": false,
      "hasStealth": false,
      "hasEnchanterSteroid": false,
      "inflatedResistancesTank": false,
      "lowMobilitySquishy": true
    },
    "damageProfile": {
      "primaryStyle": "MAGIC",
      "dealsPhysical": true,
      "dealsMagic": true,
      "dealsTrue": false,
      "sources": {
        "physical": [
          "AA"
        ],
        "magic": [
          "P",
          "Q",
          "E",
          "R"
        ],
        "true": []
      }
    }
  },
  "milio": {
    "attackRange": 525,
    "isMelee": false,
    "mobility": {
      "hasDashes": false,
      "hasBlinks": false,
      "dashIntensity": "LOW"
    },
    "crowdControl": {
      "hasKnockup": false,
      "hasSuppression": false,
      "hasSilence": false,
      "hasGrounding": false,
      "hasHook": false,
      "hasWallStun": false,
      "hasDisengagePeel": true,
      "createsAntiDashZone": false,
      "hasPointAndClickCC": false
    },
    "defensive": {
      "hasSpellShield": false,
      "hasProjectileWall": false,
      "hasInvulnerability": false,
      "hasUntargetability": false,
      "hasCCImmunity": false,
      "hasBasicAttackImmunity": false,
      "hasPassiveShield": false
    },
    "offensive": {
      "hasPercentMaxHp": false,
      "hasTrueDamage": false,
      "hasDelayedExecute": false,
      "isAutoAttackReliant": false,
      "isChanneledUlt": false,
      "hasMajorProjectileUlt": false,
      "hasAOEInitiation": false,
      "hasShieldBreak": false
    },
    "utility": {
      "createsTerrain": false,
      "hasTrueSight": false,
      "hasStealth": false,
      "hasEnchanterSteroid": true,
      "inflatedResistancesTank": false,
      "lowMobilitySquishy": false
    },
    "damageProfile": {
      "primaryStyle": "MAGIC",
      "dealsPhysical": true,
      "dealsMagic": true,
      "dealsTrue": false,
      "sources": {
        "physical": [
          "AA"
        ],
        "magic": [
          "P",
          "Q"
        ],
        "true": []
      }
    }
  },
  "missfortune": {
    "attackRange": 550,
    "isMelee": false,
    "mobility": {
      "hasDashes": false,
      "hasBlinks": false,
      "dashIntensity": "LOW"
    },
    "crowdControl": {
      "hasKnockup": false,
      "hasSuppression": false,
      "hasSilence": false,
      "hasGrounding": false,
      "hasHook": false,
      "hasWallStun": false,
      "hasDisengagePeel": false,
      "createsAntiDashZone": false,
      "hasPointAndClickCC": false
    },
    "defensive": {
      "hasSpellShield": false,
      "hasProjectileWall": false,
      "hasInvulnerability": false,
      "hasUntargetability": false,
      "hasCCImmunity": false,
      "hasBasicAttackImmunity": false,
      "hasPassiveShield": false
    },
    "offensive": {
      "hasPercentMaxHp": false,
      "hasTrueDamage": false,
      "hasDelayedExecute": false,
      "isAutoAttackReliant": false,
      "isChanneledUlt": true,
      "hasMajorProjectileUlt": true,
      "hasAOEInitiation": true,
      "hasShieldBreak": false
    },
    "utility": {
      "createsTerrain": false,
      "hasTrueSight": false,
      "hasStealth": false,
      "hasEnchanterSteroid": false,
      "inflatedResistancesTank": false,
      "lowMobilitySquishy": true
    },
    "damageProfile": {
      "primaryStyle": "PHYSICAL",
      "dealsPhysical": true,
      "dealsMagic": true,
      "dealsTrue": false,
      "sources": {
        "physical": [
          "AA",
          "P",
          "Q",
          "R"
        ],
        "magic": [
          "E"
        ],
        "true": []
      }
    }
  },
  "monkeyking": {
    "attackRange": 175,
    "isMelee": true,
    "mobility": {
      "hasDashes": true,
      "hasBlinks": false,
      "dashIntensity": "LOW"
    },
    "crowdControl": {
      "hasKnockup": true,
      "hasSuppression": false,
      "hasSilence": false,
      "hasGrounding": false,
      "hasHook": false,
      "hasWallStun": false,
      "hasDisengagePeel": false,
      "createsAntiDashZone": false,
      "hasPointAndClickCC": false
    },
    "defensive": {
      "hasSpellShield": false,
      "hasProjectileWall": false,
      "hasInvulnerability": false,
      "hasUntargetability": false,
      "hasCCImmunity": false,
      "hasBasicAttackImmunity": false,
      "hasPassiveShield": false
    },
    "offensive": {
      "hasPercentMaxHp": true,
      "hasTrueDamage": false,
      "hasDelayedExecute": false,
      "isAutoAttackReliant": true,
      "isChanneledUlt": false,
      "hasMajorProjectileUlt": false,
      "hasAOEInitiation": true,
      "hasShieldBreak": false
    },
    "utility": {
      "createsTerrain": false,
      "hasTrueSight": false,
      "hasStealth": true,
      "hasEnchanterSteroid": false,
      "inflatedResistancesTank": false,
      "lowMobilitySquishy": false
    },
    "damageProfile": {
      "primaryStyle": "PHYSICAL",
      "dealsPhysical": true,
      "dealsMagic": true,
      "dealsTrue": false,
      "sources": {
        "physical": [
          "AA",
          "Q",
          "R"
        ],
        "magic": [
          "W",
          "E"
        ],
        "true": []
      }
    }
  },
  "mordekaiser": {
    "attackRange": 175,
    "isMelee": true,
    "mobility": {
      "hasDashes": false,
      "hasBlinks": false,
      "dashIntensity": "NONE"
    },
    "crowdControl": {
      "hasKnockup": false,
      "hasSuppression": false,
      "hasSilence": false,
      "hasGrounding": false,
      "hasHook": false,
      "hasWallStun": false,
      "hasDisengagePeel": false,
      "createsAntiDashZone": false,
      "hasPointAndClickCC": false,
      "hasBanishToRealm": true
    },
    "defensive": {
      "hasSpellShield": false,
      "hasProjectileWall": false,
      "hasInvulnerability": false,
      "hasUntargetability": false,
      "hasCCImmunity": false,
      "hasBasicAttackImmunity": false,
      "hasPassiveShield": false
    },
    "offensive": {
      "hasPercentMaxHp": true,
      "hasTrueDamage": false,
      "hasDelayedExecute": false,
      "isAutoAttackReliant": false,
      "isChanneledUlt": false,
      "hasMajorProjectileUlt": false,
      "hasAOEInitiation": false,
      "hasShieldBreak": false,
      "hasResistanceSteal": true
    },
    "utility": {
      "createsTerrain": false,
      "hasTrueSight": false,
      "hasStealth": false,
      "hasEnchanterSteroid": false,
      "inflatedResistancesTank": false,
      "lowMobilitySquishy": false
    },
    "damageProfile": {
      "primaryStyle": "MAGIC",
      "dealsPhysical": true,
      "dealsMagic": true,
      "dealsTrue": false,
      "sources": {
        "physical": [
          "AA"
        ],
        "magic": [
          "P",
          "Q",
          "E",
          "R"
        ],
        "true": []
      }
    }
  },
  "morgana": {
    "attackRange": 450,
    "isMelee": false,
    "mobility": {
      "hasDashes": false,
      "hasBlinks": false,
      "dashIntensity": "NONE"
    },
    "crowdControl": {
      "hasKnockup": false,
      "hasSuppression": false,
      "hasSilence": false,
      "hasGrounding": false,
      "hasHook": false,
      "hasWallStun": false,
      "hasDisengagePeel": false,
      "createsAntiDashZone": false,
      "hasPointAndClickCC": false
    },
    "defensive": {
      "hasSpellShield": true,
      "hasProjectileWall": false,
      "hasInvulnerability": false,
      "hasUntargetability": false,
      "hasCCImmunity": true,
      "hasBasicAttackImmunity": false,
      "hasPassiveShield": false
    },
    "offensive": {
      "hasPercentMaxHp": false,
      "hasTrueDamage": false,
      "hasDelayedExecute": true,
      "isAutoAttackReliant": false,
      "isChanneledUlt": false,
      "hasMajorProjectileUlt": false,
      "hasAOEInitiation": false,
      "hasShieldBreak": false
    },
    "utility": {
      "createsTerrain": false,
      "hasTrueSight": false,
      "hasStealth": false,
      "hasEnchanterSteroid": false,
      "inflatedResistancesTank": false,
      "lowMobilitySquishy": true
    },
    "damageProfile": {
      "primaryStyle": "MAGIC",
      "dealsPhysical": true,
      "dealsMagic": true,
      "dealsTrue": false,
      "sources": {
        "physical": [
          "AA"
        ],
        "magic": [
          "Q",
          "W",
          "R"
        ],
        "true": []
      }
    }
  },
  "naafiri": {
    "attackRange": 125,
    "isMelee": true,
    "mobility": {
      "hasDashes": true,
      "hasBlinks": false,
      "dashIntensity": "HIGH"
    },
    "crowdControl": {
      "hasKnockup": false,
      "hasSuppression": false,
      "hasSilence": false,
      "hasGrounding": false,
      "hasHook": false,
      "hasWallStun": false,
      "hasDisengagePeel": false,
      "createsAntiDashZone": false,
      "hasPointAndClickCC": false
    },
    "defensive": {
      "hasSpellShield": false,
      "hasProjectileWall": false,
      "hasInvulnerability": false,
      "hasUntargetability": false,
      "hasCCImmunity": false,
      "hasBasicAttackImmunity": false,
      "hasPassiveShield": false
    },
    "offensive": {
      "hasPercentMaxHp": false,
      "hasTrueDamage": false,
      "hasDelayedExecute": true,
      "isAutoAttackReliant": false,
      "isChanneledUlt": false,
      "hasMajorProjectileUlt": false,
      "hasAOEInitiation": false,
      "hasShieldBreak": false
    },
    "utility": {
      "createsTerrain": false,
      "hasTrueSight": false,
      "hasStealth": false,
      "hasEnchanterSteroid": false,
      "inflatedResistancesTank": false,
      "lowMobilitySquishy": false
    },
    "damageProfile": {
      "primaryStyle": "PHYSICAL",
      "dealsPhysical": true,
      "dealsMagic": false,
      "dealsTrue": false,
      "sources": {
        "physical": [
          "AA",
          "P",
          "Q",
          "W",
          "E"
        ],
        "magic": [],
        "true": []
      }
    }
  },
  "nami": {
    "attackRange": 550,
    "isMelee": false,
    "mobility": {
      "hasDashes": false,
      "hasBlinks": false,
      "dashIntensity": "LOW"
    },
    "crowdControl": {
      "hasKnockup": true,
      "hasSuppression": false,
      "hasSilence": false,
      "hasGrounding": false,
      "hasHook": false,
      "hasWallStun": false,
      "hasDisengagePeel": false,
      "createsAntiDashZone": false,
      "hasPointAndClickCC": false
    },
    "defensive": {
      "hasSpellShield": false,
      "hasProjectileWall": false,
      "hasInvulnerability": false,
      "hasUntargetability": false,
      "hasCCImmunity": false,
      "hasBasicAttackImmunity": false,
      "hasPassiveShield": false
    },
    "offensive": {
      "hasPercentMaxHp": false,
      "hasTrueDamage": false,
      "hasDelayedExecute": false,
      "isAutoAttackReliant": false,
      "isChanneledUlt": false,
      "hasMajorProjectileUlt": true,
      "hasAOEInitiation": true,
      "hasShieldBreak": false
    },
    "utility": {
      "createsTerrain": false,
      "hasTrueSight": false,
      "hasStealth": false,
      "hasEnchanterSteroid": true,
      "inflatedResistancesTank": false,
      "lowMobilitySquishy": false
    },
    "damageProfile": {
      "primaryStyle": "MAGIC",
      "dealsPhysical": true,
      "dealsMagic": true,
      "dealsTrue": false,
      "sources": {
        "physical": [
          "AA"
        ],
        "magic": [
          "Q",
          "W",
          "E",
          "R"
        ],
        "true": []
      }
    }
  },
  "nasus": {
    "attackRange": 125,
    "isMelee": true,
    "mobility": {
      "hasDashes": false,
      "hasBlinks": false,
      "dashIntensity": "NONE"
    },
    "crowdControl": {
      "hasKnockup": false,
      "hasSuppression": false,
      "hasSilence": false,
      "hasGrounding": false,
      "hasHook": false,
      "hasWallStun": false,
      "hasDisengagePeel": false,
      "createsAntiDashZone": false,
      "hasPointAndClickCC": false
    },
    "defensive": {
      "hasSpellShield": false,
      "hasProjectileWall": false,
      "hasInvulnerability": false,
      "hasUntargetability": false,
      "hasCCImmunity": false,
      "hasBasicAttackImmunity": false,
      "hasPassiveShield": false
    },
    "offensive": {
      "hasPercentMaxHp": true,
      "hasTrueDamage": false,
      "hasDelayedExecute": false,
      "isAutoAttackReliant": true,
      "isChanneledUlt": false,
      "hasMajorProjectileUlt": false,
      "hasAOEInitiation": false,
      "hasShieldBreak": false
    },
    "utility": {
      "createsTerrain": false,
      "hasTrueSight": false,
      "hasStealth": false,
      "hasEnchanterSteroid": false,
      "inflatedResistancesTank": false,
      "lowMobilitySquishy": false
    },
    "damageProfile": {
      "primaryStyle": "PHYSICAL",
      "dealsPhysical": true,
      "dealsMagic": true,
      "dealsTrue": false,
      "sources": {
        "physical": [
          "AA",
          "Q"
        ],
        "magic": [
          "E",
          "R"
        ],
        "true": []
      }
    }
  },
  "nautilus": {
    "attackRange": 175,
    "isMelee": true,
    "mobility": {
      "hasDashes": true,
      "hasBlinks": false,
      "dashIntensity": "LOW"
    },
    "crowdControl": {
      "hasKnockup": true,
      "hasSuppression": false,
      "hasSilence": false,
      "hasGrounding": false,
      "hasHook": true,
      "hasWallStun": false,
      "hasDisengagePeel": false,
      "createsAntiDashZone": false,
      "hasPointAndClickCC": true
    },
    "defensive": {
      "hasSpellShield": false,
      "hasProjectileWall": false,
      "hasInvulnerability": false,
      "hasUntargetability": false,
      "hasCCImmunity": false,
      "hasBasicAttackImmunity": false,
      "hasPassiveShield": false
    },
    "offensive": {
      "hasPercentMaxHp": true,
      "hasTrueDamage": false,
      "hasDelayedExecute": false,
      "isAutoAttackReliant": false,
      "isChanneledUlt": false,
      "hasMajorProjectileUlt": false,
      "hasAOEInitiation": false,
      "hasShieldBreak": false
    },
    "utility": {
      "createsTerrain": false,
      "hasTrueSight": false,
      "hasStealth": false,
      "hasEnchanterSteroid": false,
      "inflatedResistancesTank": true,
      "lowMobilitySquishy": false
    },
    "damageProfile": {
      "primaryStyle": "MAGIC",
      "dealsPhysical": true,
      "dealsMagic": true,
      "dealsTrue": false,
      "sources": {
        "physical": [
          "AA"
        ],
        "magic": [
          "P",
          "Q",
          "W",
          "E",
          "R"
        ],
        "true": []
      }
    }
  },
  "neeko": {
    "attackRange": 550,
    "isMelee": false,
    "mobility": {
      "hasDashes": false,
      "hasBlinks": false,
      "dashIntensity": "LOW"
    },
    "crowdControl": {
      "hasKnockup": true,
      "hasSuppression": false,
      "hasSilence": false,
      "hasGrounding": false,
      "hasHook": false,
      "hasWallStun": false,
      "hasDisengagePeel": false,
      "createsAntiDashZone": false,
      "hasPointAndClickCC": false
    },
    "defensive": {
      "hasSpellShield": false,
      "hasProjectileWall": false,
      "hasInvulnerability": false,
      "hasUntargetability": false,
      "hasCCImmunity": false,
      "hasBasicAttackImmunity": false,
      "hasPassiveShield": false
    },
    "offensive": {
      "hasPercentMaxHp": false,
      "hasTrueDamage": false,
      "hasDelayedExecute": false,
      "isAutoAttackReliant": false,
      "isChanneledUlt": false,
      "hasMajorProjectileUlt": false,
      "hasAOEInitiation": true,
      "hasShieldBreak": false
    },
    "utility": {
      "createsTerrain": false,
      "hasTrueSight": false,
      "hasStealth": true,
      "hasEnchanterSteroid": false,
      "inflatedResistancesTank": false,
      "lowMobilitySquishy": false
    },
    "damageProfile": {
      "primaryStyle": "MAGIC",
      "dealsPhysical": true,
      "dealsMagic": true,
      "dealsTrue": false,
      "sources": {
        "physical": [
          "AA"
        ],
        "magic": [
          "Q",
          "W",
          "E",
          "R"
        ],
        "true": []
      }
    }
  },
  "nidalee": {
    "attackRange": 525,
    "isMelee": false,
    "mobility": {
      "hasDashes": true,
      "hasBlinks": false,
      "dashIntensity": "HIGH"
    },
    "crowdControl": {
      "hasKnockup": false,
      "hasSuppression": false,
      "hasSilence": false,
      "hasGrounding": false,
      "hasHook": false,
      "hasWallStun": false,
      "hasDisengagePeel": false,
      "createsAntiDashZone": false,
      "hasPointAndClickCC": false
    },
    "defensive": {
      "hasSpellShield": false,
      "hasProjectileWall": false,
      "hasInvulnerability": false,
      "hasUntargetability": false,
      "hasCCImmunity": false,
      "hasBasicAttackImmunity": false,
      "hasPassiveShield": false
    },
    "offensive": {
      "hasPercentMaxHp": false,
      "hasTrueDamage": false,
      "hasDelayedExecute": true,
      "isAutoAttackReliant": false,
      "isChanneledUlt": false,
      "hasMajorProjectileUlt": false,
      "hasAOEInitiation": false,
      "hasShieldBreak": false
    },
    "utility": {
      "createsTerrain": false,
      "hasTrueSight": true,
      "hasStealth": false,
      "hasEnchanterSteroid": false,
      "inflatedResistancesTank": false,
      "lowMobilitySquishy": false
    },
    "damageProfile": {
      "primaryStyle": "MAGIC",
      "dealsPhysical": true,
      "dealsMagic": true,
      "dealsTrue": false,
      "sources": {
        "physical": [
          "AA"
        ],
        "magic": [
          "Q",
          "W",
          "E"
        ],
        "true": []
      }
    }
  },
  "nilah": {
    "attackRange": 225,
    "isMelee": true,
    "mobility": {
      "hasDashes": true,
      "hasBlinks": false,
      "dashIntensity": "LOW"
    },
    "crowdControl": {
      "hasKnockup": false,
      "hasSuppression": false,
      "hasSilence": false,
      "hasGrounding": false,
      "hasHook": false,
      "hasWallStun": false,
      "hasDisengagePeel": false,
      "createsAntiDashZone": false,
      "hasPointAndClickCC": false
    },
    "defensive": {
      "hasSpellShield": false,
      "hasProjectileWall": false,
      "hasInvulnerability": false,
      "hasUntargetability": false,
      "hasCCImmunity": false,
      "hasBasicAttackImmunity": true,
      "hasPassiveShield": false
    },
    "offensive": {
      "hasPercentMaxHp": false,
      "hasTrueDamage": false,
      "hasDelayedExecute": false,
      "isAutoAttackReliant": true,
      "isChanneledUlt": false,
      "hasMajorProjectileUlt": false,
      "hasAOEInitiation": true,
      "hasShieldBreak": false
    },
    "utility": {
      "createsTerrain": false,
      "hasTrueSight": false,
      "hasStealth": false,
      "hasEnchanterSteroid": false,
      "inflatedResistancesTank": false,
      "lowMobilitySquishy": false
    },
    "damageProfile": {
      "primaryStyle": "PHYSICAL",
      "dealsPhysical": true,
      "dealsMagic": false,
      "dealsTrue": false,
      "sources": {
        "physical": [
          "AA",
          "Q",
          "E",
          "R"
        ],
        "magic": [],
        "true": []
      }
    }
  },
  "nocturne": {
    "attackRange": 125,
    "isMelee": true,
    "mobility": {
      "hasDashes": true,
      "hasBlinks": false,
      "dashIntensity": "HIGH",
      "hasLinearCharge": true
    },
    "crowdControl": {
      "hasKnockup": false,
      "hasSuppression": false,
      "hasSilence": false,
      "hasGrounding": false,
      "hasHook": false,
      "hasWallStun": false,
      "hasDisengagePeel": false,
      "createsAntiDashZone": false,
      "hasPointAndClickCC": false
    },
    "defensive": {
      "hasSpellShield": true,
      "hasProjectileWall": false,
      "hasInvulnerability": false,
      "hasUntargetability": false,
      "hasCCImmunity": false,
      "hasBasicAttackImmunity": false,
      "hasPassiveShield": false
    },
    "offensive": {
      "hasPercentMaxHp": false,
      "hasTrueDamage": false,
      "hasDelayedExecute": false,
      "isAutoAttackReliant": true,
      "isChanneledUlt": false,
      "hasMajorProjectileUlt": false,
      "hasAOEInitiation": false,
      "hasShieldBreak": false
    },
    "utility": {
      "createsTerrain": false,
      "hasTrueSight": false,
      "hasStealth": false,
      "hasEnchanterSteroid": false,
      "inflatedResistancesTank": false,
      "lowMobilitySquishy": false
    },
    "damageProfile": {
      "primaryStyle": "PHYSICAL",
      "dealsPhysical": true,
      "dealsMagic": true,
      "dealsTrue": false,
      "sources": {
        "physical": [
          "AA",
          "P",
          "Q",
          "R"
        ],
        "magic": [
          "E"
        ],
        "true": []
      }
    }
  },
  "nunu": {
    "attackRange": 125,
    "isMelee": true,
    "mobility": {
      "hasDashes": false,
      "hasBlinks": false,
      "dashIntensity": "LOW",
      "hasLinearCharge": true
    },
    "crowdControl": {
      "hasKnockup": true,
      "hasSuppression": false,
      "hasSilence": false,
      "hasGrounding": false,
      "hasHook": false,
      "hasWallStun": false,
      "hasDisengagePeel": false,
      "createsAntiDashZone": false,
      "hasPointAndClickCC": false
    },
    "defensive": {
      "hasSpellShield": false,
      "hasProjectileWall": false,
      "hasInvulnerability": false,
      "hasUntargetability": false,
      "hasCCImmunity": false,
      "hasBasicAttackImmunity": false,
      "hasPassiveShield": false
    },
    "offensive": {
      "hasPercentMaxHp": false,
      "hasTrueDamage": true,
      "hasDelayedExecute": false,
      "isAutoAttackReliant": false,
      "isChanneledUlt": true,
      "hasMajorProjectileUlt": false,
      "hasAOEInitiation": false,
      "hasShieldBreak": false
    },
    "utility": {
      "createsTerrain": false,
      "hasTrueSight": false,
      "hasStealth": false,
      "hasEnchanterSteroid": false,
      "inflatedResistancesTank": true,
      "lowMobilitySquishy": false
    },
    "damageProfile": {
      "primaryStyle": "MAGIC",
      "dealsPhysical": true,
      "dealsMagic": true,
      "dealsTrue": true,
      "sources": {
        "physical": [
          "AA"
        ],
        "magic": [
          "Q",
          "W",
          "E",
          "R"
        ],
        "true": [
          "Q"
        ]
      }
    }
  },
  "olaf": {
    "attackRange": 125,
    "isMelee": true,
    "mobility": {
      "hasDashes": false,
      "hasBlinks": false,
      "dashIntensity": "LOW"
    },
    "crowdControl": {
      "hasKnockup": false,
      "hasSuppression": false,
      "hasSilence": false,
      "hasGrounding": false,
      "hasHook": false,
      "hasWallStun": false,
      "hasDisengagePeel": false,
      "createsAntiDashZone": false,
      "hasPointAndClickCC": false
    },
    "defensive": {
      "hasSpellShield": false,
      "hasProjectileWall": false,
      "hasInvulnerability": false,
      "hasUntargetability": false,
      "hasCCImmunity": true,
      "hasBasicAttackImmunity": false,
      "hasPassiveShield": false
    },
    "offensive": {
      "hasPercentMaxHp": false,
      "hasTrueDamage": true,
      "hasDelayedExecute": false,
      "isAutoAttackReliant": true,
      "isChanneledUlt": false,
      "hasMajorProjectileUlt": false,
      "hasAOEInitiation": false,
      "hasShieldBreak": false
    },
    "utility": {
      "createsTerrain": false,
      "hasTrueSight": false,
      "hasStealth": false,
      "hasEnchanterSteroid": false,
      "inflatedResistancesTank": false,
      "lowMobilitySquishy": false
    },
    "damageProfile": {
      "primaryStyle": "PHYSICAL",
      "dealsPhysical": true,
      "dealsMagic": false,
      "dealsTrue": true,
      "sources": {
        "physical": [
          "AA",
          "Q"
        ],
        "magic": [],
        "true": [
          "E"
        ]
      }
    }
  },
  "orianna": {
    "attackRange": 525,
    "isMelee": false,
    "mobility": {
      "hasDashes": false,
      "hasBlinks": false,
      "dashIntensity": "NONE"
    },
    "crowdControl": {
      "hasKnockup": true,
      "hasSuppression": false,
      "hasSilence": false,
      "hasGrounding": false,
      "hasHook": false,
      "hasWallStun": false,
      "hasDisengagePeel": false,
      "createsAntiDashZone": false,
      "hasPointAndClickCC": false
    },
    "defensive": {
      "hasSpellShield": false,
      "hasProjectileWall": false,
      "hasInvulnerability": false,
      "hasUntargetability": false,
      "hasCCImmunity": false,
      "hasBasicAttackImmunity": false,
      "hasPassiveShield": false
    },
    "offensive": {
      "hasPercentMaxHp": false,
      "hasTrueDamage": false,
      "hasDelayedExecute": false,
      "isAutoAttackReliant": false,
      "isChanneledUlt": false,
      "hasMajorProjectileUlt": false,
      "hasAOEInitiation": true,
      "hasShieldBreak": false
    },
    "utility": {
      "createsTerrain": false,
      "hasTrueSight": false,
      "hasStealth": false,
      "hasEnchanterSteroid": true,
      "inflatedResistancesTank": false,
      "lowMobilitySquishy": true
    },
    "damageProfile": {
      "primaryStyle": "MAGIC",
      "dealsPhysical": true,
      "dealsMagic": true,
      "dealsTrue": false,
      "sources": {
        "physical": [
          "AA"
        ],
        "magic": [
          "P",
          "Q",
          "W",
          "E",
          "R"
        ],
        "true": []
      }
    }
  },
  "ornn": {
    "attackRange": 175,
    "isMelee": true,
    "mobility": {
      "hasDashes": true,
      "hasBlinks": false,
      "dashIntensity": "LOW"
    },
    "crowdControl": {
      "hasKnockup": true,
      "hasSuppression": false,
      "hasSilence": false,
      "hasGrounding": false,
      "hasHook": false,
      "hasWallStun": false,
      "hasDisengagePeel": false,
      "createsAntiDashZone": false,
      "hasPointAndClickCC": false
    },
    "defensive": {
      "hasSpellShield": false,
      "hasProjectileWall": false,
      "hasInvulnerability": false,
      "hasUntargetability": false,
      "hasCCImmunity": true,
      "hasBasicAttackImmunity": false,
      "hasPassiveShield": false
    },
    "offensive": {
      "hasPercentMaxHp": true,
      "hasTrueDamage": false,
      "hasDelayedExecute": false,
      "isAutoAttackReliant": false,
      "isChanneledUlt": false,
      "hasMajorProjectileUlt": false,
      "hasAOEInitiation": true,
      "hasShieldBreak": false
    },
    "utility": {
      "createsTerrain": true,
      "hasTrueSight": false,
      "hasStealth": false,
      "hasEnchanterSteroid": false,
      "inflatedResistancesTank": true,
      "lowMobilitySquishy": false
    },
    "damageProfile": {
      "primaryStyle": "MIXED",
      "dealsPhysical": true,
      "dealsMagic": true,
      "dealsTrue": false,
      "sources": {
        "physical": [
          "AA",
          "Q",
          "E"
        ],
        "magic": [
          "W",
          "R"
        ],
        "true": []
      }
    }
  },
  "pantheon": {
    "attackRange": 175,
    "isMelee": true,
    "mobility": {
      "hasDashes": true,
      "hasBlinks": false,
      "dashIntensity": "LOW"
    },
    "crowdControl": {
      "hasKnockup": false,
      "hasSuppression": false,
      "hasSilence": false,
      "hasGrounding": false,
      "hasHook": false,
      "hasWallStun": false,
      "hasDisengagePeel": false,
      "createsAntiDashZone": false,
      "hasPointAndClickCC": true
    },
    "defensive": {
      "hasSpellShield": false,
      "hasProjectileWall": false,
      "hasInvulnerability": true,
      "hasUntargetability": false,
      "hasCCImmunity": false,
      "hasBasicAttackImmunity": false,
      "hasPassiveShield": false
    },
    "offensive": {
      "hasPercentMaxHp": false,
      "hasTrueDamage": false,
      "hasDelayedExecute": true,
      "isAutoAttackReliant": false,
      "isChanneledUlt": false,
      "hasMajorProjectileUlt": false,
      "hasAOEInitiation": false,
      "hasShieldBreak": false
    },
    "utility": {
      "createsTerrain": false,
      "hasTrueSight": false,
      "hasStealth": false,
      "hasEnchanterSteroid": false,
      "inflatedResistancesTank": false,
      "lowMobilitySquishy": false
    },
    "damageProfile": {
      "primaryStyle": "PHYSICAL",
      "dealsPhysical": true,
      "dealsMagic": true,
      "dealsTrue": false,
      "sources": {
        "physical": [
          "AA",
          "Q",
          "W",
          "E"
        ],
        "magic": [
          "R"
        ],
        "true": []
      }
    }
  },
  "poppy": {
    "attackRange": 125,
    "isMelee": true,
    "mobility": {
      "hasDashes": true,
      "hasBlinks": false,
      "dashIntensity": "LOW"
    },
    "crowdControl": {
      "hasKnockup": true,
      "hasSuppression": false,
      "hasSilence": false,
      "hasGrounding": true,
      "hasHook": false,
      "hasWallStun": true,
      "hasDisengagePeel": true,
      "createsAntiDashZone": true,
      "hasPointAndClickCC": false
    },
    "defensive": {
      "hasSpellShield": false,
      "hasProjectileWall": false,
      "hasInvulnerability": false,
      "hasUntargetability": false,
      "hasCCImmunity": false,
      "hasBasicAttackImmunity": false,
      "hasPassiveShield": false
    },
    "offensive": {
      "hasPercentMaxHp": true,
      "hasTrueDamage": false,
      "hasDelayedExecute": false,
      "isAutoAttackReliant": false,
      "isChanneledUlt": false,
      "hasMajorProjectileUlt": false,
      "hasAOEInitiation": false,
      "hasShieldBreak": false
    },
    "utility": {
      "createsTerrain": false,
      "hasTrueSight": false,
      "hasStealth": false,
      "hasEnchanterSteroid": false,
      "inflatedResistancesTank": true,
      "lowMobilitySquishy": false
    },
    "damageProfile": {
      "primaryStyle": "PHYSICAL",
      "dealsPhysical": true,
      "dealsMagic": true,
      "dealsTrue": false,
      "sources": {
        "physical": [
          "AA",
          "Q",
          "E",
          "R"
        ],
        "magic": [
          "P",
          "W"
        ],
        "true": []
      }
    }
  },
  "pyke": {
    "attackRange": 150,
    "isMelee": true,
    "mobility": {
      "hasDashes": true,
      "hasBlinks": false,
      "dashIntensity": "HIGH"
    },
    "crowdControl": {
      "hasKnockup": false,
      "hasSuppression": false,
      "hasSilence": false,
      "hasGrounding": false,
      "hasHook": true,
      "hasWallStun": false,
      "hasDisengagePeel": false,
      "createsAntiDashZone": false,
      "hasPointAndClickCC": false
    },
    "defensive": {
      "hasSpellShield": false,
      "hasProjectileWall": false,
      "hasInvulnerability": false,
      "hasUntargetability": false,
      "hasCCImmunity": false,
      "hasBasicAttackImmunity": false,
      "hasPassiveShield": false
    },
    "offensive": {
      "hasPercentMaxHp": false,
      "hasTrueDamage": true,
      "hasDelayedExecute": true,
      "isAutoAttackReliant": false,
      "isChanneledUlt": false,
      "hasMajorProjectileUlt": false,
      "hasAOEInitiation": false,
      "hasShieldBreak": false
    },
    "utility": {
      "createsTerrain": false,
      "hasTrueSight": false,
      "hasStealth": true,
      "hasEnchanterSteroid": false,
      "inflatedResistancesTank": false,
      "lowMobilitySquishy": false
    },
    "damageProfile": {
      "primaryStyle": "PHYSICAL",
      "dealsPhysical": true,
      "dealsMagic": false,
      "dealsTrue": true,
      "sources": {
        "physical": [
          "AA",
          "Q",
          "E"
        ],
        "magic": [],
        "true": [
          "R"
        ]
      }
    }
  },
  "qiyana": {
    "attackRange": 150,
    "isMelee": true,
    "mobility": {
      "hasDashes": true,
      "hasBlinks": false,
      "dashIntensity": "HIGH"
    },
    "crowdControl": {
      "hasKnockup": false,
      "hasSuppression": false,
      "hasSilence": false,
      "hasGrounding": false,
      "hasHook": false,
      "hasWallStun": true,
      "hasDisengagePeel": false,
      "createsAntiDashZone": false,
      "hasPointAndClickCC": false
    },
    "defensive": {
      "hasSpellShield": false,
      "hasProjectileWall": false,
      "hasInvulnerability": false,
      "hasUntargetability": false,
      "hasCCImmunity": false,
      "hasBasicAttackImmunity": false,
      "hasPassiveShield": false
    },
    "offensive": {
      "hasPercentMaxHp": false,
      "hasTrueDamage": false,
      "hasDelayedExecute": true,
      "isAutoAttackReliant": false,
      "isChanneledUlt": false,
      "hasMajorProjectileUlt": false,
      "hasAOEInitiation": true,
      "hasShieldBreak": false
    },
    "utility": {
      "createsTerrain": false,
      "hasTrueSight": false,
      "hasStealth": true,
      "hasEnchanterSteroid": false,
      "inflatedResistancesTank": false,
      "lowMobilitySquishy": false
    },
    "damageProfile": {
      "primaryStyle": "PHYSICAL",
      "dealsPhysical": true,
      "dealsMagic": true,
      "dealsTrue": false,
      "sources": {
        "physical": [
          "AA",
          "P",
          "Q",
          "E",
          "R"
        ],
        "magic": [],
        "true": []
      }
    }
  },
  "quinn": {
    "attackRange": 525,
    "isMelee": false,
    "mobility": {
      "hasDashes": true,
      "hasBlinks": false,
      "dashIntensity": "HIGH"
    },
    "crowdControl": {
      "hasKnockup": false,
      "hasSuppression": false,
      "hasSilence": false,
      "hasGrounding": false,
      "hasHook": false,
      "hasWallStun": false,
      "hasDisengagePeel": true,
      "createsAntiDashZone": false,
      "hasPointAndClickCC": false
    },
    "defensive": {
      "hasSpellShield": false,
      "hasProjectileWall": false,
      "hasInvulnerability": false,
      "hasUntargetability": false,
      "hasCCImmunity": false,
      "hasBasicAttackImmunity": false,
      "hasPassiveShield": false
    },
    "offensive": {
      "hasPercentMaxHp": false,
      "hasTrueDamage": false,
      "hasDelayedExecute": false,
      "isAutoAttackReliant": true,
      "isChanneledUlt": false,
      "hasMajorProjectileUlt": false,
      "hasAOEInitiation": false,
      "hasShieldBreak": false
    },
    "utility": {
      "createsTerrain": false,
      "hasTrueSight": false,
      "hasStealth": false,
      "hasEnchanterSteroid": false,
      "inflatedResistancesTank": false,
      "lowMobilitySquishy": false
    },
    "damageProfile": {
      "primaryStyle": "PHYSICAL",
      "dealsPhysical": true,
      "dealsMagic": true,
      "dealsTrue": false,
      "sources": {
        "physical": [
          "AA",
          "P",
          "Q",
          "E",
          "R"
        ],
        "magic": [],
        "true": []
      }
    }
  },
  "rakan": {
    "attackRange": 300,
    "isMelee": false,
    "mobility": {
      "hasDashes": true,
      "hasBlinks": false,
      "dashIntensity": "HIGH"
    },
    "crowdControl": {
      "hasKnockup": true,
      "hasSuppression": false,
      "hasSilence": false,
      "hasGrounding": false,
      "hasHook": false,
      "hasWallStun": false,
      "hasDisengagePeel": false,
      "createsAntiDashZone": false,
      "hasPointAndClickCC": false
    },
    "defensive": {
      "hasSpellShield": false,
      "hasProjectileWall": false,
      "hasInvulnerability": false,
      "hasUntargetability": false,
      "hasCCImmunity": false,
      "hasBasicAttackImmunity": false,
      "hasPassiveShield": false
    },
    "offensive": {
      "hasPercentMaxHp": false,
      "hasTrueDamage": false,
      "hasDelayedExecute": false,
      "isAutoAttackReliant": false,
      "isChanneledUlt": false,
      "hasMajorProjectileUlt": false,
      "hasAOEInitiation": true,
      "hasShieldBreak": false
    },
    "utility": {
      "createsTerrain": false,
      "hasTrueSight": false,
      "hasStealth": false,
      "hasEnchanterSteroid": false,
      "inflatedResistancesTank": false,
      "lowMobilitySquishy": false
    },
    "damageProfile": {
      "primaryStyle": "MAGIC",
      "dealsPhysical": true,
      "dealsMagic": true,
      "dealsTrue": false,
      "sources": {
        "physical": [
          "AA"
        ],
        "magic": [
          "Q",
          "W",
          "R"
        ],
        "true": []
      }
    }
  },
  "rammus": {
    "attackRange": 125,
    "isMelee": true,
    "mobility": {
      "hasDashes": true,
      "hasBlinks": false,
      "dashIntensity": "HIGH",
      "hasLinearCharge": true
    },
    "crowdControl": {
      "hasKnockup": true,
      "hasSuppression": false,
      "hasSilence": false,
      "hasGrounding": false,
      "hasHook": false,
      "hasWallStun": false,
      "hasDisengagePeel": false,
      "createsAntiDashZone": false,
      "hasPointAndClickCC": false
    },
    "defensive": {
      "hasSpellShield": false,
      "hasProjectileWall": false,
      "hasInvulnerability": false,
      "hasUntargetability": false,
      "hasCCImmunity": false,
      "hasBasicAttackImmunity": false,
      "hasPassiveShield": false
    },
    "offensive": {
      "hasPercentMaxHp": false,
      "hasTrueDamage": false,
      "hasDelayedExecute": false,
      "isAutoAttackReliant": false,
      "isChanneledUlt": false,
      "hasMajorProjectileUlt": false,
      "hasAOEInitiation": false,
      "hasShieldBreak": false
    },
    "utility": {
      "createsTerrain": false,
      "hasTrueSight": false,
      "hasStealth": false,
      "hasEnchanterSteroid": false,
      "inflatedResistancesTank": true,
      "lowMobilitySquishy": false
    },
    "damageProfile": {
      "primaryStyle": "MAGIC",
      "dealsPhysical": true,
      "dealsMagic": true,
      "dealsTrue": false,
      "sources": {
        "physical": [
          "AA"
        ],
        "magic": [
          "P",
          "Q",
          "W",
          "R"
        ],
        "true": []
      }
    }
  },
  "reksai": {
    "attackRange": 175,
    "isMelee": true,
    "mobility": {
      "hasDashes": true,
      "hasBlinks": false,
      "dashIntensity": "LOW"
    },
    "crowdControl": {
      "hasKnockup": true,
      "hasSuppression": false,
      "hasSilence": false,
      "hasGrounding": false,
      "hasHook": false,
      "hasWallStun": false,
      "hasDisengagePeel": false,
      "createsAntiDashZone": false,
      "hasPointAndClickCC": false
    },
    "defensive": {
      "hasSpellShield": false,
      "hasProjectileWall": false,
      "hasInvulnerability": false,
      "hasUntargetability": true,
      "hasCCImmunity": false,
      "hasBasicAttackImmunity": false,
      "hasPassiveShield": false
    },
    "offensive": {
      "hasPercentMaxHp": true,
      "hasTrueDamage": true,
      "hasDelayedExecute": false,
      "isAutoAttackReliant": false,
      "isChanneledUlt": false,
      "hasMajorProjectileUlt": false,
      "hasAOEInitiation": false,
      "hasShieldBreak": false
    },
    "utility": {
      "createsTerrain": false,
      "hasTrueSight": true,
      "hasStealth": false,
      "hasEnchanterSteroid": false,
      "inflatedResistancesTank": false,
      "lowMobilitySquishy": false
    },
    "damageProfile": {
      "primaryStyle": "PHYSICAL",
      "dealsPhysical": true,
      "dealsMagic": true,
      "dealsTrue": true,
      "sources": {
        "physical": [
          "AA",
          "Q",
          "W",
          "E",
          "R"
        ],
        "magic": [
          "Q"
        ],
        "true": [
          "E"
        ]
      }
    }
  },
  "rell": {
    "attackRange": 175,
    "isMelee": true,
    "mobility": {
      "hasDashes": true,
      "hasBlinks": false,
      "dashIntensity": "LOW"
    },
    "crowdControl": {
      "hasKnockup": true,
      "hasSuppression": false,
      "hasSilence": false,
      "hasGrounding": false,
      "hasHook": false,
      "hasWallStun": false,
      "hasDisengagePeel": true,
      "createsAntiDashZone": false,
      "hasPointAndClickCC": false
    },
    "defensive": {
      "hasSpellShield": false,
      "hasProjectileWall": false,
      "hasInvulnerability": false,
      "hasUntargetability": false,
      "hasCCImmunity": false,
      "hasBasicAttackImmunity": false,
      "hasPassiveShield": true
    },
    "offensive": {
      "hasPercentMaxHp": false,
      "hasTrueDamage": false,
      "hasDelayedExecute": false,
      "isAutoAttackReliant": false,
      "isChanneledUlt": false,
      "hasMajorProjectileUlt": false,
      "hasAOEInitiation": true,
      "hasShieldBreak": true,
      "hasResistanceSteal": true
    },
    "utility": {
      "createsTerrain": false,
      "hasTrueSight": false,
      "hasStealth": false,
      "hasEnchanterSteroid": false,
      "inflatedResistancesTank": true,
      "lowMobilitySquishy": false
    },
    "damageProfile": {
      "primaryStyle": "MAGIC",
      "dealsPhysical": true,
      "dealsMagic": true,
      "dealsTrue": false,
      "sources": {
        "physical": [
          "AA"
        ],
        "magic": [
          "P",
          "Q",
          "W",
          "E",
          "R"
        ],
        "true": []
      }
    }
  },
  "renata": {
    "attackRange": 550,
    "isMelee": false,
    "mobility": {
      "hasDashes": false,
      "hasBlinks": false,
      "dashIntensity": "NONE"
    },
    "crowdControl": {
      "hasKnockup": false,
      "hasSuppression": false,
      "hasSilence": false,
      "hasGrounding": false,
      "hasHook": false,
      "hasWallStun": false,
      "hasDisengagePeel": false,
      "createsAntiDashZone": false,
      "hasPointAndClickCC": false
    },
    "defensive": {
      "hasSpellShield": false,
      "hasProjectileWall": false,
      "hasInvulnerability": false,
      "hasUntargetability": false,
      "hasCCImmunity": false,
      "hasBasicAttackImmunity": false,
      "hasPassiveShield": false
    },
    "offensive": {
      "hasPercentMaxHp": true,
      "hasTrueDamage": false,
      "hasDelayedExecute": false,
      "isAutoAttackReliant": false,
      "isChanneledUlt": false,
      "hasMajorProjectileUlt": false,
      "hasAOEInitiation": false,
      "hasShieldBreak": false
    },
    "utility": {
      "createsTerrain": false,
      "hasTrueSight": false,
      "hasStealth": false,
      "hasEnchanterSteroid": true,
      "inflatedResistancesTank": false,
      "lowMobilitySquishy": true
    },
    "damageProfile": {
      "primaryStyle": "MAGIC",
      "dealsPhysical": true,
      "dealsMagic": true,
      "dealsTrue": false,
      "sources": {
        "physical": [
          "AA"
        ],
        "magic": [
          "P",
          "Q",
          "E"
        ],
        "true": []
      }
    }
  },
  "renekton": {
    "attackRange": 125,
    "isMelee": true,
    "mobility": {
      "hasDashes": true,
      "hasBlinks": false,
      "dashIntensity": "LOW"
    },
    "crowdControl": {
      "hasKnockup": false,
      "hasSuppression": false,
      "hasSilence": false,
      "hasGrounding": false,
      "hasHook": false,
      "hasWallStun": false,
      "hasDisengagePeel": false,
      "createsAntiDashZone": false,
      "hasPointAndClickCC": true
    },
    "defensive": {
      "hasSpellShield": false,
      "hasProjectileWall": false,
      "hasInvulnerability": false,
      "hasUntargetability": false,
      "hasCCImmunity": false,
      "hasBasicAttackImmunity": false,
      "hasPassiveShield": false
    },
    "offensive": {
      "hasPercentMaxHp": false,
      "hasTrueDamage": false,
      "hasDelayedExecute": false,
      "isAutoAttackReliant": false,
      "isChanneledUlt": false,
      "hasMajorProjectileUlt": false,
      "hasAOEInitiation": false,
      "hasShieldBreak": true
    },
    "utility": {
      "createsTerrain": false,
      "hasTrueSight": false,
      "hasStealth": false,
      "hasEnchanterSteroid": false,
      "inflatedResistancesTank": false,
      "lowMobilitySquishy": false
    },
    "damageProfile": {
      "primaryStyle": "PHYSICAL",
      "dealsPhysical": true,
      "dealsMagic": true,
      "dealsTrue": false,
      "sources": {
        "physical": [
          "AA",
          "Q",
          "W",
          "E"
        ],
        "magic": [
          "R"
        ],
        "true": []
      }
    }
  },
  "rengar": {
    "attackRange": 125,
    "isMelee": true,
    "mobility": {
      "hasDashes": true,
      "hasBlinks": false,
      "dashIntensity": "HIGH"
    },
    "crowdControl": {
      "hasKnockup": false,
      "hasSuppression": false,
      "hasSilence": false,
      "hasGrounding": false,
      "hasHook": false,
      "hasWallStun": false,
      "hasDisengagePeel": false,
      "createsAntiDashZone": false,
      "hasPointAndClickCC": false
    },
    "defensive": {
      "hasSpellShield": false,
      "hasProjectileWall": false,
      "hasInvulnerability": false,
      "hasUntargetability": false,
      "hasCCImmunity": false,
      "hasBasicAttackImmunity": false,
      "hasPassiveShield": false
    },
    "offensive": {
      "hasPercentMaxHp": false,
      "hasTrueDamage": false,
      "hasDelayedExecute": false,
      "isAutoAttackReliant": true,
      "isChanneledUlt": false,
      "hasMajorProjectileUlt": false,
      "hasAOEInitiation": false,
      "hasShieldBreak": false
    },
    "utility": {
      "createsTerrain": false,
      "hasTrueSight": true,
      "hasStealth": true,
      "hasEnchanterSteroid": false,
      "inflatedResistancesTank": false,
      "lowMobilitySquishy": false
    },
    "damageProfile": {
      "primaryStyle": "PHYSICAL",
      "dealsPhysical": true,
      "dealsMagic": true,
      "dealsTrue": false,
      "sources": {
        "physical": [
          "AA",
          "Q",
          "E"
        ],
        "magic": [
          "W"
        ],
        "true": []
      }
    }
  },
  "riven": {
    "attackRange": 125,
    "isMelee": true,
    "mobility": {
      "hasDashes": true,
      "hasBlinks": false,
      "dashIntensity": "HIGH"
    },
    "crowdControl": {
      "hasKnockup": true,
      "hasSuppression": false,
      "hasSilence": false,
      "hasGrounding": false,
      "hasHook": false,
      "hasWallStun": false,
      "hasDisengagePeel": false,
      "createsAntiDashZone": false,
      "hasPointAndClickCC": false
    },
    "defensive": {
      "hasSpellShield": false,
      "hasProjectileWall": false,
      "hasInvulnerability": false,
      "hasUntargetability": false,
      "hasCCImmunity": false,
      "hasBasicAttackImmunity": false,
      "hasPassiveShield": false
    },
    "offensive": {
      "hasPercentMaxHp": false,
      "hasTrueDamage": false,
      "hasDelayedExecute": true,
      "isAutoAttackReliant": false,
      "isChanneledUlt": false,
      "hasMajorProjectileUlt": true,
      "hasAOEInitiation": false,
      "hasShieldBreak": false
    },
    "utility": {
      "createsTerrain": false,
      "hasTrueSight": false,
      "hasStealth": false,
      "hasEnchanterSteroid": false,
      "inflatedResistancesTank": false,
      "lowMobilitySquishy": false
    },
    "damageProfile": {
      "primaryStyle": "PHYSICAL",
      "dealsPhysical": true,
      "dealsMagic": false,
      "dealsTrue": false,
      "sources": {
        "physical": [
          "AA",
          "P",
          "Q",
          "W",
          "R"
        ],
        "magic": [],
        "true": []
      }
    }
  },
  "rumble": {
    "attackRange": 125,
    "isMelee": true,
    "mobility": {
      "hasDashes": false,
      "hasBlinks": false,
      "dashIntensity": "LOW"
    },
    "crowdControl": {
      "hasKnockup": false,
      "hasSuppression": false,
      "hasSilence": false,
      "hasGrounding": false,
      "hasHook": false,
      "hasWallStun": false,
      "hasDisengagePeel": false,
      "createsAntiDashZone": false,
      "hasPointAndClickCC": false
    },
    "defensive": {
      "hasSpellShield": false,
      "hasProjectileWall": false,
      "hasInvulnerability": false,
      "hasUntargetability": false,
      "hasCCImmunity": false,
      "hasBasicAttackImmunity": false,
      "hasPassiveShield": false
    },
    "offensive": {
      "hasPercentMaxHp": true,
      "hasTrueDamage": false,
      "hasDelayedExecute": false,
      "isAutoAttackReliant": false,
      "isChanneledUlt": false,
      "hasMajorProjectileUlt": false,
      "hasAOEInitiation": true,
      "hasShieldBreak": false
    },
    "utility": {
      "createsTerrain": false,
      "hasTrueSight": false,
      "hasStealth": false,
      "hasEnchanterSteroid": false,
      "inflatedResistancesTank": false,
      "lowMobilitySquishy": false
    },
    "damageProfile": {
      "primaryStyle": "MAGIC",
      "dealsPhysical": true,
      "dealsMagic": true,
      "dealsTrue": false,
      "sources": {
        "physical": [
          "AA"
        ],
        "magic": [
          "P",
          "Q",
          "E",
          "R"
        ],
        "true": []
      }
    }
  },
  "ryze": {
    "attackRange": 550,
    "isMelee": false,
    "mobility": {
      "hasDashes": false,
      "hasBlinks": false,
      "dashIntensity": "LOW"
    },
    "crowdControl": {
      "hasKnockup": false,
      "hasSuppression": false,
      "hasSilence": false,
      "hasGrounding": false,
      "hasHook": false,
      "hasWallStun": false,
      "hasDisengagePeel": false,
      "createsAntiDashZone": false,
      "hasPointAndClickCC": true
    },
    "defensive": {
      "hasSpellShield": false,
      "hasProjectileWall": false,
      "hasInvulnerability": false,
      "hasUntargetability": false,
      "hasCCImmunity": false,
      "hasBasicAttackImmunity": false,
      "hasPassiveShield": false
    },
    "offensive": {
      "hasPercentMaxHp": false,
      "hasTrueDamage": false,
      "hasDelayedExecute": false,
      "isAutoAttackReliant": false,
      "isChanneledUlt": false,
      "hasMajorProjectileUlt": false,
      "hasAOEInitiation": false,
      "hasShieldBreak": false
    },
    "utility": {
      "createsTerrain": false,
      "hasTrueSight": false,
      "hasStealth": false,
      "hasEnchanterSteroid": false,
      "inflatedResistancesTank": false,
      "lowMobilitySquishy": false
    },
    "damageProfile": {
      "primaryStyle": "MAGIC",
      "dealsPhysical": true,
      "dealsMagic": true,
      "dealsTrue": false,
      "sources": {
        "physical": [
          "AA"
        ],
        "magic": [
          "Q",
          "W",
          "E"
        ],
        "true": []
      }
    }
  },
  "samira": {
    "attackRange": 500,
    "isMelee": false,
    "mobility": {
      "hasDashes": true,
      "hasBlinks": false,
      "dashIntensity": "HIGH"
    },
    "crowdControl": {
      "hasKnockup": true,
      "hasSuppression": false,
      "hasSilence": false,
      "hasGrounding": false,
      "hasHook": false,
      "hasWallStun": false,
      "hasDisengagePeel": false,
      "createsAntiDashZone": false,
      "hasPointAndClickCC": false
    },
    "defensive": {
      "hasSpellShield": false,
      "hasProjectileWall": true,
      "hasInvulnerability": false,
      "hasUntargetability": false,
      "hasCCImmunity": false,
      "hasBasicAttackImmunity": false,
      "hasPassiveShield": false
    },
    "offensive": {
      "hasPercentMaxHp": false,
      "hasTrueDamage": false,
      "hasDelayedExecute": false,
      "isAutoAttackReliant": false,
      "isChanneledUlt": true,
      "hasMajorProjectileUlt": false,
      "hasAOEInitiation": true,
      "hasShieldBreak": false
    },
    "utility": {
      "createsTerrain": false,
      "hasTrueSight": false,
      "hasStealth": false,
      "hasEnchanterSteroid": false,
      "inflatedResistancesTank": false,
      "lowMobilitySquishy": false
    },
    "damageProfile": {
      "primaryStyle": "PHYSICAL",
      "dealsPhysical": true,
      "dealsMagic": true,
      "dealsTrue": false,
      "sources": {
        "physical": [
          "AA",
          "Q",
          "W",
          "R"
        ],
        "magic": [
          "P",
          "E"
        ],
        "true": []
      }
    }
  },
  "sejuani": {
    "attackRange": 150,
    "isMelee": true,
    "mobility": {
      "hasDashes": true,
      "hasBlinks": false,
      "dashIntensity": "LOW"
    },
    "crowdControl": {
      "hasKnockup": true,
      "hasSuppression": false,
      "hasSilence": false,
      "hasGrounding": false,
      "hasHook": false,
      "hasWallStun": false,
      "hasDisengagePeel": false,
      "createsAntiDashZone": false,
      "hasPointAndClickCC": false
    },
    "defensive": {
      "hasSpellShield": false,
      "hasProjectileWall": false,
      "hasInvulnerability": false,
      "hasUntargetability": false,
      "hasCCImmunity": false,
      "hasBasicAttackImmunity": false,
      "hasPassiveShield": false
    },
    "offensive": {
      "hasPercentMaxHp": true,
      "hasTrueDamage": false,
      "hasDelayedExecute": false,
      "isAutoAttackReliant": false,
      "isChanneledUlt": false,
      "hasMajorProjectileUlt": true,
      "hasAOEInitiation": true,
      "hasShieldBreak": false
    },
    "utility": {
      "createsTerrain": false,
      "hasTrueSight": false,
      "hasStealth": false,
      "hasEnchanterSteroid": false,
      "inflatedResistancesTank": true,
      "lowMobilitySquishy": false
    },
    "damageProfile": {
      "primaryStyle": "MAGIC",
      "dealsPhysical": true,
      "dealsMagic": true,
      "dealsTrue": false,
      "sources": {
        "physical": [
          "AA",
          "W"
        ],
        "magic": [
          "P",
          "Q",
          "W",
          "E",
          "R"
        ],
        "true": []
      }
    }
  },
  "senna": {
    "attackRange": 600,
    "isMelee": false,
    "mobility": {
      "hasDashes": false,
      "hasBlinks": false,
      "dashIntensity": "LOW"
    },
    "crowdControl": {
      "hasKnockup": false,
      "hasSuppression": false,
      "hasSilence": false,
      "hasGrounding": false,
      "hasHook": false,
      "hasWallStun": false,
      "hasDisengagePeel": false,
      "createsAntiDashZone": false,
      "hasPointAndClickCC": false
    },
    "defensive": {
      "hasSpellShield": false,
      "hasProjectileWall": false,
      "hasInvulnerability": false,
      "hasUntargetability": false,
      "hasCCImmunity": false,
      "hasBasicAttackImmunity": false,
      "hasPassiveShield": false
    },
    "offensive": {
      "hasPercentMaxHp": false,
      "hasTrueDamage": false,
      "hasDelayedExecute": false,
      "isAutoAttackReliant": true,
      "isChanneledUlt": false,
      "hasMajorProjectileUlt": true,
      "hasAOEInitiation": false,
      "hasShieldBreak": false
    },
    "utility": {
      "createsTerrain": false,
      "hasTrueSight": false,
      "hasStealth": true,
      "hasEnchanterSteroid": false,
      "inflatedResistancesTank": false,
      "lowMobilitySquishy": true
    },
    "damageProfile": {
      "primaryStyle": "PHYSICAL",
      "dealsPhysical": true,
      "dealsMagic": false,
      "dealsTrue": false,
      "sources": {
        "physical": [
          "AA",
          "P",
          "Q",
          "W",
          "R"
        ],
        "magic": [],
        "true": []
      }
    }
  },
  "seraphine": {
    "attackRange": 525,
    "isMelee": false,
    "mobility": {
      "hasDashes": false,
      "hasBlinks": false,
      "dashIntensity": "NONE"
    },
    "crowdControl": {
      "hasKnockup": false,
      "hasSuppression": false,
      "hasSilence": false,
      "hasGrounding": false,
      "hasHook": false,
      "hasWallStun": false,
      "hasDisengagePeel": false,
      "createsAntiDashZone": false,
      "hasPointAndClickCC": false
    },
    "defensive": {
      "hasSpellShield": false,
      "hasProjectileWall": false,
      "hasInvulnerability": false,
      "hasUntargetability": false,
      "hasCCImmunity": false,
      "hasBasicAttackImmunity": false,
      "hasPassiveShield": false
    },
    "offensive": {
      "hasPercentMaxHp": false,
      "hasTrueDamage": false,
      "hasDelayedExecute": true,
      "isAutoAttackReliant": false,
      "isChanneledUlt": false,
      "hasMajorProjectileUlt": true,
      "hasAOEInitiation": true,
      "hasShieldBreak": false
    },
    "utility": {
      "createsTerrain": false,
      "hasTrueSight": false,
      "hasStealth": false,
      "hasEnchanterSteroid": true,
      "inflatedResistancesTank": false,
      "lowMobilitySquishy": true
    },
    "damageProfile": {
      "primaryStyle": "MAGIC",
      "dealsPhysical": true,
      "dealsMagic": true,
      "dealsTrue": false,
      "sources": {
        "physical": [
          "AA"
        ],
        "magic": [
          "P",
          "Q",
          "E",
          "R"
        ],
        "true": []
      }
    }
  },
  "sett": {
    "attackRange": 125,
    "isMelee": true,
    "mobility": {
      "hasDashes": false,
      "hasBlinks": false,
      "dashIntensity": "LOW"
    },
    "crowdControl": {
      "hasKnockup": false,
      "hasSuppression": true,
      "hasSilence": false,
      "hasGrounding": false,
      "hasHook": false,
      "hasWallStun": false,
      "hasDisengagePeel": false,
      "createsAntiDashZone": false,
      "hasPointAndClickCC": false
    },
    "defensive": {
      "hasSpellShield": false,
      "hasProjectileWall": false,
      "hasInvulnerability": false,
      "hasUntargetability": false,
      "hasCCImmunity": false,
      "hasBasicAttackImmunity": false,
      "hasPassiveShield": true
    },
    "offensive": {
      "hasPercentMaxHp": true,
      "hasTrueDamage": true,
      "hasDelayedExecute": false,
      "isAutoAttackReliant": true,
      "isChanneledUlt": false,
      "hasMajorProjectileUlt": false,
      "hasAOEInitiation": false,
      "hasShieldBreak": false
    },
    "utility": {
      "createsTerrain": false,
      "hasTrueSight": false,
      "hasStealth": false,
      "hasEnchanterSteroid": false,
      "inflatedResistancesTank": false,
      "lowMobilitySquishy": false
    },
    "damageProfile": {
      "primaryStyle": "PHYSICAL",
      "dealsPhysical": true,
      "dealsMagic": false,
      "dealsTrue": true,
      "sources": {
        "physical": [
          "AA",
          "P",
          "Q",
          "W",
          "E",
          "R"
        ],
        "magic": [],
        "true": [
          "W"
        ]
      }
    }
  },
  "shaco": {
    "attackRange": 125,
    "isMelee": true,
    "mobility": {
      "hasDashes": false,
      "hasBlinks": true,
      "dashIntensity": "HIGH"
    },
    "crowdControl": {
      "hasKnockup": false,
      "hasSuppression": false,
      "hasSilence": false,
      "hasGrounding": false,
      "hasHook": false,
      "hasWallStun": false,
      "hasDisengagePeel": false,
      "createsAntiDashZone": false,
      "hasPointAndClickCC": false
    },
    "defensive": {
      "hasSpellShield": false,
      "hasProjectileWall": false,
      "hasInvulnerability": false,
      "hasUntargetability": true,
      "hasCCImmunity": false,
      "hasBasicAttackImmunity": false,
      "hasPassiveShield": false
    },
    "offensive": {
      "hasPercentMaxHp": false,
      "hasTrueDamage": false,
      "hasDelayedExecute": true,
      "isAutoAttackReliant": true,
      "isChanneledUlt": false,
      "hasMajorProjectileUlt": false,
      "hasAOEInitiation": false,
      "hasShieldBreak": false
    },
    "utility": {
      "createsTerrain": false,
      "hasTrueSight": false,
      "hasStealth": true,
      "hasEnchanterSteroid": false,
      "inflatedResistancesTank": false,
      "lowMobilitySquishy": false
    },
    "damageProfile": {
      "primaryStyle": "MIXED",
      "dealsPhysical": true,
      "dealsMagic": true,
      "dealsTrue": false,
      "sources": {
        "physical": [
          "AA",
          "P",
          "Q",
          "E"
        ],
        "magic": [
          "P",
          "W",
          "E",
          "R"
        ],
        "true": []
      }
    }
  },
  "shen": {
    "attackRange": 125,
    "isMelee": true,
    "mobility": {
      "hasDashes": true,
      "hasBlinks": false,
      "dashIntensity": "LOW"
    },
    "crowdControl": {
      "hasKnockup": false,
      "hasSuppression": false,
      "hasSilence": false,
      "hasGrounding": false,
      "hasHook": false,
      "hasWallStun": false,
      "hasDisengagePeel": false,
      "createsAntiDashZone": false,
      "hasPointAndClickCC": false
    },
    "defensive": {
      "hasSpellShield": false,
      "hasProjectileWall": false,
      "hasInvulnerability": false,
      "hasUntargetability": false,
      "hasCCImmunity": false,
      "hasBasicAttackImmunity": true,
      "hasPassiveShield": true,
      "hasAllyRescue": true
    },
    "offensive": {
      "hasPercentMaxHp": true,
      "hasTrueDamage": false,
      "hasDelayedExecute": false,
      "isAutoAttackReliant": true,
      "isChanneledUlt": false,
      "hasMajorProjectileUlt": false,
      "hasAOEInitiation": false,
      "hasShieldBreak": false
    },
    "utility": {
      "createsTerrain": false,
      "hasTrueSight": false,
      "hasStealth": false,
      "hasEnchanterSteroid": false,
      "inflatedResistancesTank": true,
      "lowMobilitySquishy": false
    },
    "damageProfile": {
      "primaryStyle": "MAGIC",
      "dealsPhysical": true,
      "dealsMagic": true,
      "dealsTrue": false,
      "sources": {
        "physical": [
          "AA",
          "E"
        ],
        "magic": [
          "Q"
        ],
        "true": []
      }
    }
  },
  "shyvana": {
    "attackRange": 150,
    "isMelee": true,
    "mobility": {
      "hasDashes": true,
      "hasBlinks": false,
      "dashIntensity": "LOW",
      "hasLinearCharge": true
    },
    "crowdControl": {
      "hasKnockup": false,
      "hasSuppression": false,
      "hasSilence": false,
      "hasGrounding": false,
      "hasHook": false,
      "hasWallStun": false,
      "hasDisengagePeel": false,
      "createsAntiDashZone": false,
      "hasPointAndClickCC": false
    },
    "defensive": {
      "hasSpellShield": false,
      "hasProjectileWall": false,
      "hasInvulnerability": false,
      "hasUntargetability": false,
      "hasCCImmunity": false,
      "hasBasicAttackImmunity": false,
      "hasPassiveShield": false
    },
    "offensive": {
      "hasPercentMaxHp": true,
      "hasTrueDamage": false,
      "hasDelayedExecute": false,
      "isAutoAttackReliant": true,
      "isChanneledUlt": false,
      "hasMajorProjectileUlt": false,
      "hasAOEInitiation": false,
      "hasShieldBreak": false
    },
    "utility": {
      "createsTerrain": false,
      "hasTrueSight": false,
      "hasStealth": false,
      "hasEnchanterSteroid": false,
      "inflatedResistancesTank": false,
      "lowMobilitySquishy": false
    },
    "damageProfile": {
      "primaryStyle": "MIXED",
      "dealsPhysical": true,
      "dealsMagic": true,
      "dealsTrue": false,
      "sources": {
        "physical": [
          "AA",
          "Q"
        ],
        "magic": [
          "Q",
          "W",
          "E",
          "R"
        ],
        "true": []
      }
    }
  },
  "singed": {
    "attackRange": 125,
    "isMelee": true,
    "mobility": {
      "hasDashes": false,
      "hasBlinks": false,
      "dashIntensity": "LOW"
    },
    "crowdControl": {
      "hasKnockup": false,
      "hasSuppression": false,
      "hasSilence": false,
      "hasGrounding": true,
      "hasHook": false,
      "hasWallStun": false,
      "hasDisengagePeel": false,
      "createsAntiDashZone": false,
      "hasPointAndClickCC": false
    },
    "defensive": {
      "hasSpellShield": false,
      "hasProjectileWall": false,
      "hasInvulnerability": false,
      "hasUntargetability": false,
      "hasCCImmunity": false,
      "hasBasicAttackImmunity": false,
      "hasPassiveShield": false
    },
    "offensive": {
      "hasPercentMaxHp": true,
      "hasTrueDamage": false,
      "hasDelayedExecute": false,
      "isAutoAttackReliant": false,
      "isChanneledUlt": false,
      "hasMajorProjectileUlt": false,
      "hasAOEInitiation": false,
      "hasShieldBreak": false
    },
    "utility": {
      "createsTerrain": false,
      "hasTrueSight": false,
      "hasStealth": false,
      "hasEnchanterSteroid": false,
      "inflatedResistancesTank": true,
      "lowMobilitySquishy": false
    },
    "damageProfile": {
      "primaryStyle": "MAGIC",
      "dealsPhysical": true,
      "dealsMagic": true,
      "dealsTrue": false,
      "sources": {
        "physical": [
          "AA"
        ],
        "magic": [
          "Q",
          "E"
        ],
        "true": []
      }
    }
  },
  "sion": {
    "attackRange": 175,
    "isMelee": true,
    "mobility": {
      "hasDashes": false,
      "hasBlinks": false,
      "dashIntensity": "LOW",
      "hasLinearCharge": true
    },
    "crowdControl": {
      "hasKnockup": true,
      "hasSuppression": false,
      "hasSilence": false,
      "hasGrounding": false,
      "hasHook": false,
      "hasWallStun": false,
      "hasDisengagePeel": false,
      "createsAntiDashZone": false,
      "hasPointAndClickCC": false
    },
    "defensive": {
      "hasSpellShield": false,
      "hasProjectileWall": false,
      "hasInvulnerability": false,
      "hasUntargetability": false,
      "hasCCImmunity": true,
      "hasBasicAttackImmunity": false,
      "hasPassiveShield": false
    },
    "offensive": {
      "hasPercentMaxHp": true,
      "hasTrueDamage": false,
      "hasDelayedExecute": false,
      "isAutoAttackReliant": false,
      "isChanneledUlt": false,
      "hasMajorProjectileUlt": false,
      "hasAOEInitiation": false,
      "hasShieldBreak": false
    },
    "utility": {
      "createsTerrain": false,
      "hasTrueSight": false,
      "hasStealth": false,
      "hasEnchanterSteroid": false,
      "inflatedResistancesTank": true,
      "lowMobilitySquishy": false
    },
    "damageProfile": {
      "primaryStyle": "PHYSICAL",
      "dealsPhysical": true,
      "dealsMagic": true,
      "dealsTrue": false,
      "sources": {
        "physical": [
          "AA",
          "P",
          "Q",
          "R"
        ],
        "magic": [
          "W",
          "E"
        ],
        "true": []
      }
    }
  },
  "sivir": {
    "attackRange": 500,
    "isMelee": false,
    "mobility": {
      "hasDashes": false,
      "hasBlinks": false,
      "dashIntensity": "LOW"
    },
    "crowdControl": {
      "hasKnockup": false,
      "hasSuppression": false,
      "hasSilence": false,
      "hasGrounding": false,
      "hasHook": false,
      "hasWallStun": false,
      "hasDisengagePeel": false,
      "createsAntiDashZone": false,
      "hasPointAndClickCC": false
    },
    "defensive": {
      "hasSpellShield": true,
      "hasProjectileWall": false,
      "hasInvulnerability": false,
      "hasUntargetability": false,
      "hasCCImmunity": false,
      "hasBasicAttackImmunity": false,
      "hasPassiveShield": false
    },
    "offensive": {
      "hasPercentMaxHp": false,
      "hasTrueDamage": false,
      "hasDelayedExecute": false,
      "isAutoAttackReliant": true,
      "isChanneledUlt": false,
      "hasMajorProjectileUlt": false,
      "hasAOEInitiation": false,
      "hasShieldBreak": false
    },
    "utility": {
      "createsTerrain": false,
      "hasTrueSight": false,
      "hasStealth": false,
      "hasEnchanterSteroid": false,
      "inflatedResistancesTank": false,
      "lowMobilitySquishy": false
    },
    "damageProfile": {
      "primaryStyle": "PHYSICAL",
      "dealsPhysical": true,
      "dealsMagic": false,
      "dealsTrue": false,
      "sources": {
        "physical": [
          "AA",
          "Q",
          "W"
        ],
        "magic": [],
        "true": []
      }
    }
  },
  "skarner": {
    "attackRange": 150,
    "isMelee": true,
    "mobility": {
      "hasDashes": false,
      "hasBlinks": false,
      "dashIntensity": "LOW",
      "hasLinearCharge": true
    },
    "crowdControl": {
      "hasKnockup": false,
      "hasSuppression": true,
      "hasSilence": false,
      "hasGrounding": false,
      "hasHook": false,
      "hasWallStun": true,
      "hasDisengagePeel": false,
      "createsAntiDashZone": false,
      "hasPointAndClickCC": true
    },
    "defensive": {
      "hasSpellShield": false,
      "hasProjectileWall": false,
      "hasInvulnerability": false,
      "hasUntargetability": false,
      "hasCCImmunity": false,
      "hasBasicAttackImmunity": false,
      "hasPassiveShield": false
    },
    "offensive": {
      "hasPercentMaxHp": true,
      "hasTrueDamage": false,
      "hasDelayedExecute": false,
      "isAutoAttackReliant": false,
      "isChanneledUlt": false,
      "hasMajorProjectileUlt": false,
      "hasAOEInitiation": false,
      "hasShieldBreak": false
    },
    "utility": {
      "createsTerrain": false,
      "hasTrueSight": false,
      "hasStealth": false,
      "hasEnchanterSteroid": false,
      "inflatedResistancesTank": true,
      "lowMobilitySquishy": false
    },
    "damageProfile": {
      "primaryStyle": "MIXED",
      "dealsPhysical": true,
      "dealsMagic": true,
      "dealsTrue": false,
      "sources": {
        "physical": [
          "AA",
          "Q",
          "E"
        ],
        "magic": [
          "P",
          "W",
          "R"
        ],
        "true": []
      }
    }
  },
  "smolder": {
    "attackRange": 550,
    "isMelee": false,
    "mobility": {
      "hasDashes": false,
      "hasBlinks": false,
      "dashIntensity": "LOW"
    },
    "crowdControl": {
      "hasKnockup": false,
      "hasSuppression": false,
      "hasSilence": false,
      "hasGrounding": false,
      "hasHook": false,
      "hasWallStun": false,
      "hasDisengagePeel": false,
      "createsAntiDashZone": false,
      "hasPointAndClickCC": false
    },
    "defensive": {
      "hasSpellShield": false,
      "hasProjectileWall": false,
      "hasInvulnerability": false,
      "hasUntargetability": false,
      "hasCCImmunity": false,
      "hasBasicAttackImmunity": false,
      "hasPassiveShield": false
    },
    "offensive": {
      "hasPercentMaxHp": true,
      "hasTrueDamage": true,
      "hasDelayedExecute": true,
      "isAutoAttackReliant": false,
      "isChanneledUlt": false,
      "hasMajorProjectileUlt": false,
      "hasAOEInitiation": false,
      "hasShieldBreak": false
    },
    "utility": {
      "createsTerrain": false,
      "hasTrueSight": false,
      "hasStealth": false,
      "hasEnchanterSteroid": false,
      "inflatedResistancesTank": false,
      "lowMobilitySquishy": true
    },
    "damageProfile": {
      "primaryStyle": "PHYSICAL",
      "dealsPhysical": true,
      "dealsMagic": true,
      "dealsTrue": true,
      "sources": {
        "physical": [
          "AA",
          "Q",
          "W",
          "E",
          "R"
        ],
        "magic": [
          "W"
        ],
        "true": [
          "P",
          "Q"
        ]
      }
    }
  },
  "sona": {
    "attackRange": 550,
    "isMelee": false,
    "mobility": {
      "hasDashes": false,
      "hasBlinks": false,
      "dashIntensity": "LOW"
    },
    "crowdControl": {
      "hasKnockup": false,
      "hasSuppression": false,
      "hasSilence": false,
      "hasGrounding": false,
      "hasHook": false,
      "hasWallStun": false,
      "hasDisengagePeel": false,
      "createsAntiDashZone": false,
      "hasPointAndClickCC": false
    },
    "defensive": {
      "hasSpellShield": false,
      "hasProjectileWall": false,
      "hasInvulnerability": false,
      "hasUntargetability": false,
      "hasCCImmunity": false,
      "hasBasicAttackImmunity": false,
      "hasPassiveShield": false
    },
    "offensive": {
      "hasPercentMaxHp": false,
      "hasTrueDamage": false,
      "hasDelayedExecute": false,
      "isAutoAttackReliant": false,
      "isChanneledUlt": false,
      "hasMajorProjectileUlt": true,
      "hasAOEInitiation": true,
      "hasShieldBreak": false
    },
    "utility": {
      "createsTerrain": false,
      "hasTrueSight": false,
      "hasStealth": false,
      "hasEnchanterSteroid": true,
      "inflatedResistancesTank": false,
      "lowMobilitySquishy": true
    },
    "damageProfile": {
      "primaryStyle": "MAGIC",
      "dealsPhysical": true,
      "dealsMagic": true,
      "dealsTrue": false,
      "sources": {
        "physical": [
          "AA"
        ],
        "magic": [
          "P",
          "Q",
          "R"
        ],
        "true": []
      }
    }
  },
  "soraka": {
    "attackRange": 550,
    "isMelee": false,
    "mobility": {
      "hasDashes": false,
      "hasBlinks": false,
      "dashIntensity": "LOW"
    },
    "crowdControl": {
      "hasKnockup": false,
      "hasSuppression": false,
      "hasSilence": true,
      "hasGrounding": false,
      "hasHook": false,
      "hasWallStun": false,
      "hasDisengagePeel": false,
      "createsAntiDashZone": false,
      "hasPointAndClickCC": false
    },
    "defensive": {
      "hasSpellShield": false,
      "hasProjectileWall": false,
      "hasInvulnerability": false,
      "hasUntargetability": false,
      "hasCCImmunity": false,
      "hasBasicAttackImmunity": false,
      "hasPassiveShield": false
    },
    "offensive": {
      "hasPercentMaxHp": false,
      "hasTrueDamage": false,
      "hasDelayedExecute": false,
      "isAutoAttackReliant": false,
      "isChanneledUlt": false,
      "hasMajorProjectileUlt": false,
      "hasAOEInitiation": false,
      "hasShieldBreak": false
    },
    "utility": {
      "createsTerrain": false,
      "hasTrueSight": false,
      "hasStealth": false,
      "hasEnchanterSteroid": true,
      "inflatedResistancesTank": false,
      "lowMobilitySquishy": true
    },
    "damageProfile": {
      "primaryStyle": "MAGIC",
      "dealsPhysical": true,
      "dealsMagic": true,
      "dealsTrue": false,
      "sources": {
        "physical": [
          "AA"
        ],
        "magic": [
          "Q",
          "E"
        ],
        "true": []
      }
    }
  },
  "swain": {
    "attackRange": 525,
    "isMelee": false,
    "mobility": {
      "hasDashes": false,
      "hasBlinks": false,
      "dashIntensity": "NONE"
    },
    "crowdControl": {
      "hasKnockup": false,
      "hasSuppression": false,
      "hasSilence": false,
      "hasGrounding": false,
      "hasHook": false,
      "hasWallStun": false,
      "hasDisengagePeel": false,
      "createsAntiDashZone": false,
      "hasPointAndClickCC": false
    },
    "defensive": {
      "hasSpellShield": false,
      "hasProjectileWall": false,
      "hasInvulnerability": false,
      "hasUntargetability": false,
      "hasCCImmunity": false,
      "hasBasicAttackImmunity": false,
      "hasPassiveShield": false
    },
    "offensive": {
      "hasPercentMaxHp": false,
      "hasTrueDamage": false,
      "hasDelayedExecute": false,
      "isAutoAttackReliant": false,
      "isChanneledUlt": false,
      "hasMajorProjectileUlt": false,
      "hasAOEInitiation": false,
      "hasShieldBreak": false
    },
    "utility": {
      "createsTerrain": false,
      "hasTrueSight": false,
      "hasStealth": false,
      "hasEnchanterSteroid": false,
      "inflatedResistancesTank": false,
      "lowMobilitySquishy": true
    },
    "damageProfile": {
      "primaryStyle": "MAGIC",
      "dealsPhysical": true,
      "dealsMagic": true,
      "dealsTrue": false,
      "sources": {
        "physical": [
          "AA"
        ],
        "magic": [
          "Q",
          "W",
          "E",
          "R"
        ],
        "true": []
      }
    }
  },
  "sylas": {
    "attackRange": 175,
    "isMelee": true,
    "mobility": {
      "hasDashes": true,
      "hasBlinks": false,
      "dashIntensity": "HIGH"
    },
    "crowdControl": {
      "hasKnockup": true,
      "hasSuppression": false,
      "hasSilence": false,
      "hasGrounding": false,
      "hasHook": false,
      "hasWallStun": false,
      "hasDisengagePeel": false,
      "createsAntiDashZone": false,
      "hasPointAndClickCC": false
    },
    "defensive": {
      "hasSpellShield": false,
      "hasProjectileWall": false,
      "hasInvulnerability": false,
      "hasUntargetability": false,
      "hasCCImmunity": false,
      "hasBasicAttackImmunity": false,
      "hasPassiveShield": false
    },
    "offensive": {
      "hasPercentMaxHp": false,
      "hasTrueDamage": false,
      "hasDelayedExecute": false,
      "isAutoAttackReliant": false,
      "isChanneledUlt": false,
      "hasMajorProjectileUlt": false,
      "hasAOEInitiation": false,
      "hasShieldBreak": false
    },
    "utility": {
      "createsTerrain": false,
      "hasTrueSight": false,
      "hasStealth": false,
      "hasEnchanterSteroid": false,
      "inflatedResistancesTank": false,
      "lowMobilitySquishy": false
    },
    "damageProfile": {
      "primaryStyle": "MAGIC",
      "dealsPhysical": true,
      "dealsMagic": true,
      "dealsTrue": false,
      "sources": {
        "physical": [
          "AA"
        ],
        "magic": [
          "P",
          "Q",
          "W",
          "E",
          "R"
        ],
        "true": []
      }
    }
  },
  "syndra": {
    "attackRange": 550,
    "isMelee": false,
    "mobility": {
      "hasDashes": false,
      "hasBlinks": false,
      "dashIntensity": "NONE"
    },
    "crowdControl": {
      "hasKnockup": false,
      "hasSuppression": false,
      "hasSilence": false,
      "hasGrounding": false,
      "hasHook": false,
      "hasWallStun": false,
      "hasDisengagePeel": true,
      "createsAntiDashZone": false,
      "hasPointAndClickCC": false
    },
    "defensive": {
      "hasSpellShield": false,
      "hasProjectileWall": false,
      "hasInvulnerability": false,
      "hasUntargetability": false,
      "hasCCImmunity": false,
      "hasBasicAttackImmunity": false,
      "hasPassiveShield": false
    },
    "offensive": {
      "hasPercentMaxHp": false,
      "hasTrueDamage": true,
      "hasDelayedExecute": true,
      "isAutoAttackReliant": false,
      "isChanneledUlt": false,
      "hasMajorProjectileUlt": true,
      "hasAOEInitiation": false,
      "hasShieldBreak": false
    },
    "utility": {
      "createsTerrain": false,
      "hasTrueSight": false,
      "hasStealth": false,
      "hasEnchanterSteroid": false,
      "inflatedResistancesTank": false,
      "lowMobilitySquishy": true
    },
    "damageProfile": {
      "primaryStyle": "MAGIC",
      "dealsPhysical": true,
      "dealsMagic": true,
      "dealsTrue": true,
      "sources": {
        "physical": [
          "AA"
        ],
        "magic": [
          "Q",
          "W",
          "E",
          "R"
        ],
        "true": [
          "W"
        ]
      }
    }
  },
  "tahmkench": {
    "attackRange": 175,
    "isMelee": true,
    "mobility": {
      "hasDashes": true,
      "hasBlinks": false,
      "dashIntensity": "LOW"
    },
    "crowdControl": {
      "hasKnockup": true,
      "hasSuppression": true,
      "hasSilence": false,
      "hasGrounding": false,
      "hasHook": false,
      "hasWallStun": false,
      "hasDisengagePeel": false,
      "createsAntiDashZone": false,
      "hasPointAndClickCC": false
    },
    "defensive": {
      "hasSpellShield": false,
      "hasProjectileWall": false,
      "hasInvulnerability": false,
      "hasUntargetability": false,
      "hasCCImmunity": false,
      "hasBasicAttackImmunity": false,
      "hasPassiveShield": true,
      "hasAllyRescue": true
    },
    "offensive": {
      "hasPercentMaxHp": true,
      "hasTrueDamage": false,
      "hasDelayedExecute": false,
      "isAutoAttackReliant": true,
      "isChanneledUlt": false,
      "hasMajorProjectileUlt": false,
      "hasAOEInitiation": false,
      "hasShieldBreak": false
    },
    "utility": {
      "createsTerrain": false,
      "hasTrueSight": false,
      "hasStealth": false,
      "hasEnchanterSteroid": false,
      "inflatedResistancesTank": true,
      "lowMobilitySquishy": false
    },
    "damageProfile": {
      "primaryStyle": "MAGIC",
      "dealsPhysical": true,
      "dealsMagic": true,
      "dealsTrue": false,
      "sources": {
        "physical": [
          "AA"
        ],
        "magic": [
          "P",
          "Q",
          "W",
          "R"
        ],
        "true": []
      }
    }
  },
  "taliyah": {
    "attackRange": 525,
    "isMelee": false,
    "mobility": {
      "hasDashes": false,
      "hasBlinks": false,
      "dashIntensity": "LOW"
    },
    "crowdControl": {
      "hasKnockup": true,
      "hasSuppression": false,
      "hasSilence": false,
      "hasGrounding": false,
      "hasHook": false,
      "hasWallStun": false,
      "hasDisengagePeel": false,
      "createsAntiDashZone": false,
      "hasPointAndClickCC": false
    },
    "defensive": {
      "hasSpellShield": false,
      "hasProjectileWall": false,
      "hasInvulnerability": false,
      "hasUntargetability": false,
      "hasCCImmunity": false,
      "hasBasicAttackImmunity": false,
      "hasPassiveShield": false
    },
    "offensive": {
      "hasPercentMaxHp": false,
      "hasTrueDamage": false,
      "hasDelayedExecute": false,
      "isAutoAttackReliant": false,
      "isChanneledUlt": false,
      "hasMajorProjectileUlt": false,
      "hasAOEInitiation": false,
      "hasShieldBreak": false
    },
    "utility": {
      "createsTerrain": true,
      "hasTrueSight": false,
      "hasStealth": false,
      "hasEnchanterSteroid": false,
      "inflatedResistancesTank": false,
      "lowMobilitySquishy": true
    },
    "damageProfile": {
      "primaryStyle": "MAGIC",
      "dealsPhysical": true,
      "dealsMagic": true,
      "dealsTrue": false,
      "sources": {
        "physical": [
          "AA"
        ],
        "magic": [
          "Q",
          "W",
          "E"
        ],
        "true": []
      }
    }
  },
  "talon": {
    "attackRange": 125,
    "isMelee": true,
    "mobility": {
      "hasDashes": true,
      "hasBlinks": false,
      "dashIntensity": "HIGH"
    },
    "crowdControl": {
      "hasKnockup": false,
      "hasSuppression": false,
      "hasSilence": false,
      "hasGrounding": false,
      "hasHook": false,
      "hasWallStun": false,
      "hasDisengagePeel": false,
      "createsAntiDashZone": false,
      "hasPointAndClickCC": false
    },
    "defensive": {
      "hasSpellShield": false,
      "hasProjectileWall": false,
      "hasInvulnerability": false,
      "hasUntargetability": false,
      "hasCCImmunity": false,
      "hasBasicAttackImmunity": false,
      "hasPassiveShield": false
    },
    "offensive": {
      "hasPercentMaxHp": false,
      "hasTrueDamage": false,
      "hasDelayedExecute": false,
      "isAutoAttackReliant": false,
      "isChanneledUlt": false,
      "hasMajorProjectileUlt": false,
      "hasAOEInitiation": false,
      "hasShieldBreak": false
    },
    "utility": {
      "createsTerrain": false,
      "hasTrueSight": false,
      "hasStealth": true,
      "hasEnchanterSteroid": false,
      "inflatedResistancesTank": false,
      "lowMobilitySquishy": false
    },
    "damageProfile": {
      "primaryStyle": "PHYSICAL",
      "dealsPhysical": true,
      "dealsMagic": false,
      "dealsTrue": false,
      "sources": {
        "physical": [
          "AA",
          "P",
          "Q",
          "W",
          "R"
        ],
        "magic": [],
        "true": []
      }
    }
  },
  "taric": {
    "attackRange": 150,
    "isMelee": true,
    "mobility": {
      "hasDashes": false,
      "hasBlinks": false,
      "dashIntensity": "NONE"
    },
    "crowdControl": {
      "hasKnockup": false,
      "hasSuppression": false,
      "hasSilence": false,
      "hasGrounding": false,
      "hasHook": false,
      "hasWallStun": false,
      "hasDisengagePeel": false,
      "createsAntiDashZone": false,
      "hasPointAndClickCC": false
    },
    "defensive": {
      "hasSpellShield": false,
      "hasProjectileWall": false,
      "hasInvulnerability": true,
      "hasUntargetability": false,
      "hasCCImmunity": false,
      "hasBasicAttackImmunity": false,
      "hasPassiveShield": false
    },
    "offensive": {
      "hasPercentMaxHp": false,
      "hasTrueDamage": false,
      "hasDelayedExecute": false,
      "isAutoAttackReliant": false,
      "isChanneledUlt": false,
      "hasMajorProjectileUlt": false,
      "hasAOEInitiation": false,
      "hasShieldBreak": false
    },
    "utility": {
      "createsTerrain": false,
      "hasTrueSight": false,
      "hasStealth": false,
      "hasEnchanterSteroid": false,
      "inflatedResistancesTank": true,
      "lowMobilitySquishy": false
    },
    "damageProfile": {
      "primaryStyle": "MAGIC",
      "dealsPhysical": true,
      "dealsMagic": true,
      "dealsTrue": false,
      "sources": {
        "physical": [
          "AA"
        ],
        "magic": [
          "P",
          "E"
        ],
        "true": []
      }
    }
  },
  "teemo": {
    "attackRange": 500,
    "isMelee": false,
    "mobility": {
      "hasDashes": false,
      "hasBlinks": false,
      "dashIntensity": "LOW"
    },
    "crowdControl": {
      "hasKnockup": false,
      "hasSuppression": false,
      "hasSilence": false,
      "hasGrounding": false,
      "hasHook": false,
      "hasWallStun": false,
      "hasDisengagePeel": false,
      "createsAntiDashZone": false,
      "hasPointAndClickCC": false,
      "hasBlind": true
    },
    "defensive": {
      "hasSpellShield": false,
      "hasProjectileWall": false,
      "hasInvulnerability": false,
      "hasUntargetability": false,
      "hasCCImmunity": false,
      "hasBasicAttackImmunity": false,
      "hasPassiveShield": false
    },
    "offensive": {
      "hasPercentMaxHp": false,
      "hasTrueDamage": false,
      "hasDelayedExecute": false,
      "isAutoAttackReliant": true,
      "isChanneledUlt": false,
      "hasMajorProjectileUlt": false,
      "hasAOEInitiation": false,
      "hasShieldBreak": false,
      "isOnHitHypercarry": true
    },
    "utility": {
      "createsTerrain": false,
      "hasTrueSight": false,
      "hasStealth": true,
      "hasEnchanterSteroid": false,
      "inflatedResistancesTank": false,
      "lowMobilitySquishy": true
    },
    "damageProfile": {
      "primaryStyle": "MAGIC",
      "dealsPhysical": true,
      "dealsMagic": true,
      "dealsTrue": false,
      "sources": {
        "physical": [
          "AA"
        ],
        "magic": [
          "Q",
          "E",
          "R"
        ],
        "true": []
      },
      "hasOnHit": true
    }
  },
  "thresh": {
    "attackRange": 450,
    "isMelee": false,
    "mobility": {
      "hasDashes": true,
      "hasBlinks": false,
      "dashIntensity": "LOW"
    },
    "crowdControl": {
      "hasKnockup": false,
      "hasSuppression": false,
      "hasSilence": false,
      "hasGrounding": false,
      "hasHook": true,
      "hasWallStun": false,
      "hasDisengagePeel": true,
      "createsAntiDashZone": false,
      "hasPointAndClickCC": false
    },
    "defensive": {
      "hasSpellShield": false,
      "hasProjectileWall": false,
      "hasInvulnerability": false,
      "hasUntargetability": false,
      "hasCCImmunity": false,
      "hasBasicAttackImmunity": false,
      "hasPassiveShield": false,
      "hasAllyRescue": true
    },
    "offensive": {
      "hasPercentMaxHp": false,
      "hasTrueDamage": false,
      "hasDelayedExecute": false,
      "isAutoAttackReliant": false,
      "isChanneledUlt": false,
      "hasMajorProjectileUlt": false,
      "hasAOEInitiation": false,
      "hasShieldBreak": false
    },
    "utility": {
      "createsTerrain": false,
      "hasTrueSight": false,
      "hasStealth": false,
      "hasEnchanterSteroid": false,
      "inflatedResistancesTank": true,
      "lowMobilitySquishy": false
    },
    "damageProfile": {
      "primaryStyle": "MAGIC",
      "dealsPhysical": true,
      "dealsMagic": true,
      "dealsTrue": false,
      "sources": {
        "physical": [
          "AA"
        ],
        "magic": [
          "Q",
          "E",
          "R"
        ],
        "true": []
      }
    }
  },
  "tristana": {
    "attackRange": 550,
    "isMelee": false,
    "mobility": {
      "hasDashes": true,
      "hasBlinks": false,
      "dashIntensity": "HIGH"
    },
    "crowdControl": {
      "hasKnockup": false,
      "hasSuppression": false,
      "hasSilence": false,
      "hasGrounding": false,
      "hasHook": false,
      "hasWallStun": false,
      "hasDisengagePeel": true,
      "createsAntiDashZone": false,
      "hasPointAndClickCC": false
    },
    "defensive": {
      "hasSpellShield": false,
      "hasProjectileWall": false,
      "hasInvulnerability": false,
      "hasUntargetability": false,
      "hasCCImmunity": false,
      "hasBasicAttackImmunity": false,
      "hasPassiveShield": false
    },
    "offensive": {
      "hasPercentMaxHp": false,
      "hasTrueDamage": false,
      "hasDelayedExecute": false,
      "isAutoAttackReliant": true,
      "isChanneledUlt": false,
      "hasMajorProjectileUlt": true,
      "hasAOEInitiation": false,
      "hasShieldBreak": false,
      "isOnHitHypercarry": true
    },
    "utility": {
      "createsTerrain": false,
      "hasTrueSight": false,
      "hasStealth": false,
      "hasEnchanterSteroid": false,
      "inflatedResistancesTank": false,
      "lowMobilitySquishy": false
    },
    "damageProfile": {
      "primaryStyle": "PHYSICAL",
      "dealsPhysical": true,
      "dealsMagic": true,
      "dealsTrue": false,
      "sources": {
        "physical": [
          "AA",
          "E"
        ],
        "magic": [
          "W",
          "R"
        ],
        "true": []
      }
    }
  },
  "trundle": {
    "attackRange": 175,
    "isMelee": true,
    "mobility": {
      "hasDashes": false,
      "hasBlinks": false,
      "dashIntensity": "LOW"
    },
    "crowdControl": {
      "hasKnockup": false,
      "hasSuppression": false,
      "hasSilence": false,
      "hasGrounding": false,
      "hasHook": false,
      "hasWallStun": false,
      "hasDisengagePeel": false,
      "createsAntiDashZone": false,
      "hasPointAndClickCC": false
    },
    "defensive": {
      "hasSpellShield": false,
      "hasProjectileWall": false,
      "hasInvulnerability": false,
      "hasUntargetability": false,
      "hasCCImmunity": false,
      "hasBasicAttackImmunity": false,
      "hasPassiveShield": false
    },
    "offensive": {
      "hasPercentMaxHp": true,
      "hasTrueDamage": false,
      "hasDelayedExecute": false,
      "isAutoAttackReliant": true,
      "isChanneledUlt": false,
      "hasMajorProjectileUlt": false,
      "hasAOEInitiation": false,
      "hasShieldBreak": false,
      "hasResistanceSteal": true
    },
    "utility": {
      "createsTerrain": true,
      "hasTrueSight": false,
      "hasStealth": false,
      "hasEnchanterSteroid": false,
      "inflatedResistancesTank": false,
      "lowMobilitySquishy": false
    },
    "damageProfile": {
      "primaryStyle": "PHYSICAL",
      "dealsPhysical": true,
      "dealsMagic": true,
      "dealsTrue": false,
      "sources": {
        "physical": [
          "AA",
          "Q"
        ],
        "magic": [
          "R"
        ],
        "true": []
      }
    }
  },
  "tryndamere": {
    "attackRange": 175,
    "isMelee": true,
    "mobility": {
      "hasDashes": true,
      "hasBlinks": false,
      "dashIntensity": "LOW"
    },
    "crowdControl": {
      "hasKnockup": false,
      "hasSuppression": false,
      "hasSilence": false,
      "hasGrounding": false,
      "hasHook": false,
      "hasWallStun": false,
      "hasDisengagePeel": false,
      "createsAntiDashZone": false,
      "hasPointAndClickCC": false
    },
    "defensive": {
      "hasSpellShield": false,
      "hasProjectileWall": false,
      "hasInvulnerability": false,
      "hasUntargetability": false,
      "hasCCImmunity": false,
      "hasBasicAttackImmunity": false,
      "hasPassiveShield": false,
      "hasDeathPrevention": true
    },
    "offensive": {
      "hasPercentMaxHp": false,
      "hasTrueDamage": false,
      "hasDelayedExecute": false,
      "isAutoAttackReliant": true,
      "isChanneledUlt": false,
      "hasMajorProjectileUlt": false,
      "hasAOEInitiation": false,
      "hasShieldBreak": false
    },
    "utility": {
      "createsTerrain": false,
      "hasTrueSight": false,
      "hasStealth": false,
      "hasEnchanterSteroid": false,
      "inflatedResistancesTank": false,
      "lowMobilitySquishy": false
    },
    "damageProfile": {
      "primaryStyle": "PHYSICAL",
      "dealsPhysical": true,
      "dealsMagic": false,
      "dealsTrue": false,
      "sources": {
        "physical": [
          "AA",
          "E"
        ],
        "magic": [],
        "true": []
      }
    }
  },
  "twistedfate": {
    "attackRange": 525,
    "isMelee": false,
    "mobility": {
      "hasDashes": false,
      "hasBlinks": true,
      "dashIntensity": "LOW"
    },
    "crowdControl": {
      "hasKnockup": false,
      "hasSuppression": false,
      "hasSilence": false,
      "hasGrounding": false,
      "hasHook": false,
      "hasWallStun": false,
      "hasDisengagePeel": false,
      "createsAntiDashZone": false,
      "hasPointAndClickCC": true
    },
    "defensive": {
      "hasSpellShield": false,
      "hasProjectileWall": false,
      "hasInvulnerability": false,
      "hasUntargetability": false,
      "hasCCImmunity": false,
      "hasBasicAttackImmunity": false,
      "hasPassiveShield": false
    },
    "offensive": {
      "hasPercentMaxHp": false,
      "hasTrueDamage": false,
      "hasDelayedExecute": false,
      "isAutoAttackReliant": false,
      "isChanneledUlt": false,
      "hasMajorProjectileUlt": false,
      "hasAOEInitiation": false,
      "hasShieldBreak": false
    },
    "utility": {
      "createsTerrain": false,
      "hasTrueSight": true,
      "hasStealth": false,
      "hasEnchanterSteroid": false,
      "inflatedResistancesTank": false,
      "lowMobilitySquishy": true
    },
    "damageProfile": {
      "primaryStyle": "MAGIC",
      "dealsPhysical": true,
      "dealsMagic": true,
      "dealsTrue": false,
      "sources": {
        "physical": [
          "AA"
        ],
        "magic": [
          "Q",
          "W",
          "E"
        ],
        "true": []
      }
    }
  },
  "twitch": {
    "attackRange": 550,
    "isMelee": false,
    "mobility": {
      "hasDashes": false,
      "hasBlinks": false,
      "dashIntensity": "LOW"
    },
    "crowdControl": {
      "hasKnockup": false,
      "hasSuppression": false,
      "hasSilence": false,
      "hasGrounding": false,
      "hasHook": false,
      "hasWallStun": false,
      "hasDisengagePeel": false,
      "createsAntiDashZone": false,
      "hasPointAndClickCC": false
    },
    "defensive": {
      "hasSpellShield": false,
      "hasProjectileWall": false,
      "hasInvulnerability": false,
      "hasUntargetability": false,
      "hasCCImmunity": false,
      "hasBasicAttackImmunity": false,
      "hasPassiveShield": false
    },
    "offensive": {
      "hasPercentMaxHp": false,
      "hasTrueDamage": true,
      "hasDelayedExecute": false,
      "isAutoAttackReliant": true,
      "isChanneledUlt": false,
      "hasMajorProjectileUlt": false,
      "hasAOEInitiation": false,
      "hasShieldBreak": false,
      "isOnHitHypercarry": true
    },
    "utility": {
      "createsTerrain": false,
      "hasTrueSight": false,
      "hasStealth": true,
      "hasEnchanterSteroid": false,
      "inflatedResistancesTank": false,
      "lowMobilitySquishy": true
    },
    "damageProfile": {
      "primaryStyle": "PHYSICAL",
      "dealsPhysical": true,
      "dealsMagic": true,
      "dealsTrue": true,
      "sources": {
        "physical": [
          "AA",
          "E",
          "R"
        ],
        "magic": [
          "W",
          "E"
        ],
        "true": [
          "P"
        ]
      }
    }
  },
  "udyr": {
    "attackRange": 125,
    "isMelee": true,
    "mobility": {
      "hasDashes": false,
      "hasBlinks": false,
      "dashIntensity": "LOW"
    },
    "crowdControl": {
      "hasKnockup": false,
      "hasSuppression": false,
      "hasSilence": false,
      "hasGrounding": false,
      "hasHook": false,
      "hasWallStun": false,
      "hasDisengagePeel": false,
      "createsAntiDashZone": false,
      "hasPointAndClickCC": false
    },
    "defensive": {
      "hasSpellShield": false,
      "hasProjectileWall": false,
      "hasInvulnerability": false,
      "hasUntargetability": false,
      "hasCCImmunity": true,
      "hasBasicAttackImmunity": false,
      "hasPassiveShield": false
    },
    "offensive": {
      "hasPercentMaxHp": true,
      "hasTrueDamage": false,
      "hasDelayedExecute": false,
      "isAutoAttackReliant": true,
      "isChanneledUlt": false,
      "hasMajorProjectileUlt": false,
      "hasAOEInitiation": false,
      "hasShieldBreak": false
    },
    "utility": {
      "createsTerrain": false,
      "hasTrueSight": false,
      "hasStealth": false,
      "hasEnchanterSteroid": false,
      "inflatedResistancesTank": true,
      "lowMobilitySquishy": false
    },
    "damageProfile": {
      "primaryStyle": "MIXED",
      "dealsPhysical": true,
      "dealsMagic": true,
      "dealsTrue": false,
      "sources": {
        "physical": [
          "AA",
          "Q"
        ],
        "magic": [
          "Q",
          "R"
        ],
        "true": []
      }
    }
  },
  "urgot": {
    "attackRange": 350,
    "isMelee": false,
    "mobility": {
      "hasDashes": true,
      "hasBlinks": false,
      "dashIntensity": "LOW"
    },
    "crowdControl": {
      "hasKnockup": false,
      "hasSuppression": true,
      "hasSilence": false,
      "hasGrounding": false,
      "hasHook": false,
      "hasWallStun": false,
      "hasDisengagePeel": false,
      "createsAntiDashZone": false,
      "hasPointAndClickCC": false
    },
    "defensive": {
      "hasSpellShield": false,
      "hasProjectileWall": false,
      "hasInvulnerability": false,
      "hasUntargetability": false,
      "hasCCImmunity": false,
      "hasBasicAttackImmunity": false,
      "hasPassiveShield": false
    },
    "offensive": {
      "hasPercentMaxHp": true,
      "hasTrueDamage": true,
      "hasDelayedExecute": true,
      "isAutoAttackReliant": true,
      "isChanneledUlt": false,
      "hasMajorProjectileUlt": true,
      "hasAOEInitiation": false,
      "hasShieldBreak": false
    },
    "utility": {
      "createsTerrain": false,
      "hasTrueSight": false,
      "hasStealth": false,
      "hasEnchanterSteroid": false,
      "inflatedResistancesTank": false,
      "lowMobilitySquishy": false
    },
    "damageProfile": {
      "primaryStyle": "PHYSICAL",
      "dealsPhysical": true,
      "dealsMagic": false,
      "dealsTrue": true,
      "sources": {
        "physical": [
          "AA",
          "P",
          "Q",
          "W",
          "E",
          "R"
        ],
        "magic": [],
        "true": [
          "R"
        ]
      }
    }
  },
  "varus": {
    "attackRange": 575,
    "isMelee": false,
    "mobility": {
      "hasDashes": false,
      "hasBlinks": false,
      "dashIntensity": "NONE"
    },
    "crowdControl": {
      "hasKnockup": false,
      "hasSuppression": false,
      "hasSilence": false,
      "hasGrounding": false,
      "hasHook": false,
      "hasWallStun": false,
      "hasDisengagePeel": false,
      "createsAntiDashZone": false,
      "hasPointAndClickCC": false
    },
    "defensive": {
      "hasSpellShield": false,
      "hasProjectileWall": false,
      "hasInvulnerability": false,
      "hasUntargetability": false,
      "hasCCImmunity": false,
      "hasBasicAttackImmunity": false,
      "hasPassiveShield": false
    },
    "offensive": {
      "hasPercentMaxHp": true,
      "hasTrueDamage": false,
      "hasDelayedExecute": true,
      "isAutoAttackReliant": true,
      "isChanneledUlt": false,
      "hasMajorProjectileUlt": true,
      "hasAOEInitiation": false,
      "hasShieldBreak": false,
      "isOnHitHypercarry": true
    },
    "utility": {
      "createsTerrain": false,
      "hasTrueSight": false,
      "hasStealth": false,
      "hasEnchanterSteroid": false,
      "inflatedResistancesTank": false,
      "lowMobilitySquishy": true
    },
    "damageProfile": {
      "primaryStyle": "MIXED",
      "dealsPhysical": true,
      "dealsMagic": true,
      "dealsTrue": false,
      "sources": {
        "physical": [
          "AA",
          "Q",
          "E"
        ],
        "magic": [
          "W",
          "R"
        ],
        "true": []
      }
    }
  },
  "vayne": {
    "attackRange": 550,
    "isMelee": false,
    "mobility": {
      "hasDashes": true,
      "hasBlinks": false,
      "dashIntensity": "HIGH"
    },
    "crowdControl": {
      "hasKnockup": false,
      "hasSuppression": false,
      "hasSilence": false,
      "hasGrounding": false,
      "hasHook": false,
      "hasWallStun": true,
      "hasDisengagePeel": true,
      "createsAntiDashZone": false,
      "hasPointAndClickCC": false
    },
    "defensive": {
      "hasSpellShield": false,
      "hasProjectileWall": false,
      "hasInvulnerability": false,
      "hasUntargetability": false,
      "hasCCImmunity": false,
      "hasBasicAttackImmunity": false,
      "hasPassiveShield": false
    },
    "offensive": {
      "hasPercentMaxHp": true,
      "hasTrueDamage": true,
      "hasDelayedExecute": false,
      "isAutoAttackReliant": true,
      "isChanneledUlt": false,
      "hasMajorProjectileUlt": false,
      "hasAOEInitiation": false,
      "hasShieldBreak": false,
      "isOnHitHypercarry": true
    },
    "utility": {
      "createsTerrain": false,
      "hasTrueSight": false,
      "hasStealth": true,
      "hasEnchanterSteroid": false,
      "inflatedResistancesTank": false,
      "lowMobilitySquishy": false
    },
    "damageProfile": {
      "primaryStyle": "TRUE",
      "dealsPhysical": true,
      "dealsMagic": false,
      "dealsTrue": true,
      "sources": {
        "physical": [
          "AA",
          "Q",
          "E"
        ],
        "magic": [],
        "true": [
          "W"
        ]
      }
    }
  },
  "veigar": {
    "attackRange": 550,
    "isMelee": false,
    "mobility": {
      "hasDashes": false,
      "hasBlinks": false,
      "dashIntensity": "NONE"
    },
    "crowdControl": {
      "hasKnockup": false,
      "hasSuppression": false,
      "hasSilence": false,
      "hasGrounding": false,
      "hasHook": false,
      "hasWallStun": false,
      "hasDisengagePeel": false,
      "createsAntiDashZone": false,
      "hasPointAndClickCC": false,
      "hasPerimeterStun": true
    },
    "defensive": {
      "hasSpellShield": false,
      "hasProjectileWall": false,
      "hasInvulnerability": false,
      "hasUntargetability": false,
      "hasCCImmunity": false,
      "hasBasicAttackImmunity": false,
      "hasPassiveShield": false
    },
    "offensive": {
      "hasPercentMaxHp": false,
      "hasTrueDamage": false,
      "hasDelayedExecute": true,
      "isAutoAttackReliant": false,
      "isChanneledUlt": false,
      "hasMajorProjectileUlt": true,
      "hasAOEInitiation": false,
      "hasShieldBreak": false
    },
    "utility": {
      "createsTerrain": false,
      "hasTrueSight": false,
      "hasStealth": false,
      "hasEnchanterSteroid": false,
      "inflatedResistancesTank": false,
      "lowMobilitySquishy": true
    },
    "damageProfile": {
      "primaryStyle": "MAGIC",
      "dealsPhysical": true,
      "dealsMagic": true,
      "dealsTrue": false,
      "sources": {
        "physical": [
          "AA"
        ],
        "magic": [
          "Q",
          "W",
          "R"
        ],
        "true": []
      }
    }
  },
  "velkoz": {
    "attackRange": 525,
    "isMelee": false,
    "mobility": {
      "hasDashes": false,
      "hasBlinks": false,
      "dashIntensity": "NONE"
    },
    "crowdControl": {
      "hasKnockup": true,
      "hasSuppression": false,
      "hasSilence": false,
      "hasGrounding": false,
      "hasHook": false,
      "hasWallStun": false,
      "hasDisengagePeel": false,
      "createsAntiDashZone": false,
      "hasPointAndClickCC": false
    },
    "defensive": {
      "hasSpellShield": false,
      "hasProjectileWall": false,
      "hasInvulnerability": false,
      "hasUntargetability": false,
      "hasCCImmunity": false,
      "hasBasicAttackImmunity": false,
      "hasPassiveShield": false
    },
    "offensive": {
      "hasPercentMaxHp": false,
      "hasTrueDamage": true,
      "hasDelayedExecute": false,
      "isAutoAttackReliant": false,
      "isChanneledUlt": true,
      "hasMajorProjectileUlt": false,
      "hasAOEInitiation": false,
      "hasShieldBreak": false
    },
    "utility": {
      "createsTerrain": false,
      "hasTrueSight": false,
      "hasStealth": false,
      "hasEnchanterSteroid": false,
      "inflatedResistancesTank": false,
      "lowMobilitySquishy": true
    },
    "damageProfile": {
      "primaryStyle": "TRUE",
      "dealsPhysical": true,
      "dealsMagic": true,
      "dealsTrue": true,
      "sources": {
        "physical": [
          "AA"
        ],
        "magic": [
          "Q",
          "W",
          "E",
          "R"
        ],
        "true": [
          "P",
          "R"
        ]
      }
    }
  },
  "vex": {
    "attackRange": 550,
    "isMelee": false,
    "mobility": {
      "hasDashes": true,
      "hasBlinks": false,
      "dashIntensity": "LOW"
    },
    "crowdControl": {
      "hasKnockup": false,
      "hasSuppression": false,
      "hasSilence": false,
      "hasGrounding": false,
      "hasHook": false,
      "hasWallStun": false,
      "hasDisengagePeel": false,
      "createsAntiDashZone": false,
      "hasPointAndClickCC": false
    },
    "defensive": {
      "hasSpellShield": false,
      "hasProjectileWall": false,
      "hasInvulnerability": false,
      "hasUntargetability": false,
      "hasCCImmunity": false,
      "hasBasicAttackImmunity": false,
      "hasPassiveShield": false
    },
    "offensive": {
      "hasPercentMaxHp": false,
      "hasTrueDamage": false,
      "hasDelayedExecute": false,
      "isAutoAttackReliant": false,
      "isChanneledUlt": false,
      "hasMajorProjectileUlt": true,
      "hasAOEInitiation": false,
      "hasShieldBreak": false
    },
    "utility": {
      "createsTerrain": false,
      "hasTrueSight": false,
      "hasStealth": false,
      "hasEnchanterSteroid": false,
      "inflatedResistancesTank": false,
      "lowMobilitySquishy": false
    },
    "damageProfile": {
      "primaryStyle": "MAGIC",
      "dealsPhysical": true,
      "dealsMagic": true,
      "dealsTrue": false,
      "sources": {
        "physical": [
          "AA"
        ],
        "magic": [
          "P",
          "Q",
          "W",
          "E",
          "R"
        ],
        "true": []
      }
    }
  },
  "vi": {
    "attackRange": 125,
    "isMelee": true,
    "mobility": {
      "hasDashes": true,
      "hasBlinks": false,
      "dashIntensity": "LOW"
    },
    "crowdControl": {
      "hasKnockup": true,
      "hasSuppression": false,
      "hasSilence": false,
      "hasGrounding": false,
      "hasHook": false,
      "hasWallStun": false,
      "hasDisengagePeel": false,
      "createsAntiDashZone": false,
      "hasPointAndClickCC": true
    },
    "defensive": {
      "hasSpellShield": false,
      "hasProjectileWall": false,
      "hasInvulnerability": false,
      "hasUntargetability": false,
      "hasCCImmunity": false,
      "hasBasicAttackImmunity": false,
      "hasPassiveShield": false
    },
    "offensive": {
      "hasPercentMaxHp": true,
      "hasTrueDamage": false,
      "hasDelayedExecute": false,
      "isAutoAttackReliant": false,
      "isChanneledUlt": false,
      "hasMajorProjectileUlt": false,
      "hasAOEInitiation": false,
      "hasShieldBreak": false
    },
    "utility": {
      "createsTerrain": false,
      "hasTrueSight": false,
      "hasStealth": false,
      "hasEnchanterSteroid": false,
      "inflatedResistancesTank": false,
      "lowMobilitySquishy": false
    },
    "damageProfile": {
      "primaryStyle": "PHYSICAL",
      "dealsPhysical": true,
      "dealsMagic": false,
      "dealsTrue": false,
      "sources": {
        "physical": [
          "AA",
          "Q",
          "W",
          "E",
          "R"
        ],
        "magic": [],
        "true": []
      }
    }
  },
  "viego": {
    "attackRange": 200,
    "isMelee": true,
    "mobility": {
      "hasDashes": true,
      "hasBlinks": true,
      "dashIntensity": "HIGH"
    },
    "crowdControl": {
      "hasKnockup": false,
      "hasSuppression": false,
      "hasSilence": false,
      "hasGrounding": false,
      "hasHook": false,
      "hasWallStun": false,
      "hasDisengagePeel": false,
      "createsAntiDashZone": false,
      "hasPointAndClickCC": false
    },
    "defensive": {
      "hasSpellShield": false,
      "hasProjectileWall": false,
      "hasInvulnerability": true,
      "hasUntargetability": true,
      "hasCCImmunity": false,
      "hasBasicAttackImmunity": false,
      "hasPassiveShield": false
    },
    "offensive": {
      "hasPercentMaxHp": false,
      "hasTrueDamage": false,
      "hasDelayedExecute": true,
      "isAutoAttackReliant": true,
      "isChanneledUlt": false,
      "hasMajorProjectileUlt": false,
      "hasAOEInitiation": false,
      "hasShieldBreak": false
    },
    "utility": {
      "createsTerrain": false,
      "hasTrueSight": false,
      "hasStealth": true,
      "hasEnchanterSteroid": false,
      "inflatedResistancesTank": false,
      "lowMobilitySquishy": false
    },
    "damageProfile": {
      "primaryStyle": "PHYSICAL",
      "dealsPhysical": true,
      "dealsMagic": true,
      "dealsTrue": false,
      "sources": {
        "physical": [
          "AA",
          "Q",
          "R"
        ],
        "magic": [
          "W"
        ],
        "true": []
      }
    }
  },
  "viktor": {
    "attackRange": 525,
    "isMelee": false,
    "mobility": {
      "hasDashes": false,
      "hasBlinks": false,
      "dashIntensity": "LOW"
    },
    "crowdControl": {
      "hasKnockup": false,
      "hasSuppression": false,
      "hasSilence": true,
      "hasGrounding": false,
      "hasHook": false,
      "hasWallStun": false,
      "hasDisengagePeel": false,
      "createsAntiDashZone": false,
      "hasPointAndClickCC": false
    },
    "defensive": {
      "hasSpellShield": false,
      "hasProjectileWall": false,
      "hasInvulnerability": false,
      "hasUntargetability": false,
      "hasCCImmunity": false,
      "hasBasicAttackImmunity": false,
      "hasPassiveShield": false
    },
    "offensive": {
      "hasPercentMaxHp": false,
      "hasTrueDamage": false,
      "hasDelayedExecute": false,
      "isAutoAttackReliant": false,
      "isChanneledUlt": false,
      "hasMajorProjectileUlt": false,
      "hasAOEInitiation": true,
      "hasShieldBreak": false
    },
    "utility": {
      "createsTerrain": false,
      "hasTrueSight": false,
      "hasStealth": false,
      "hasEnchanterSteroid": false,
      "inflatedResistancesTank": false,
      "lowMobilitySquishy": true
    },
    "damageProfile": {
      "primaryStyle": "MAGIC",
      "dealsPhysical": true,
      "dealsMagic": true,
      "dealsTrue": false,
      "sources": {
        "physical": [
          "AA"
        ],
        "magic": [
          "Q",
          "E",
          "R"
        ],
        "true": []
      }
    }
  },
  "vladimir": {
    "attackRange": 450,
    "isMelee": false,
    "mobility": {
      "hasDashes": false,
      "hasBlinks": false,
      "dashIntensity": "LOW"
    },
    "crowdControl": {
      "hasKnockup": false,
      "hasSuppression": false,
      "hasSilence": false,
      "hasGrounding": false,
      "hasHook": false,
      "hasWallStun": false,
      "hasDisengagePeel": false,
      "createsAntiDashZone": false,
      "hasPointAndClickCC": false
    },
    "defensive": {
      "hasSpellShield": false,
      "hasProjectileWall": false,
      "hasInvulnerability": false,
      "hasUntargetability": true,
      "hasCCImmunity": false,
      "hasBasicAttackImmunity": false,
      "hasPassiveShield": false
    },
    "offensive": {
      "hasPercentMaxHp": false,
      "hasTrueDamage": false,
      "hasDelayedExecute": false,
      "isAutoAttackReliant": false,
      "isChanneledUlt": false,
      "hasMajorProjectileUlt": false,
      "hasAOEInitiation": true,
      "hasShieldBreak": false
    },
    "utility": {
      "createsTerrain": false,
      "hasTrueSight": false,
      "hasStealth": false,
      "hasEnchanterSteroid": false,
      "inflatedResistancesTank": false,
      "lowMobilitySquishy": false
    },
    "damageProfile": {
      "primaryStyle": "MAGIC",
      "dealsPhysical": true,
      "dealsMagic": true,
      "dealsTrue": false,
      "sources": {
        "physical": [
          "AA"
        ],
        "magic": [
          "Q",
          "W",
          "E",
          "R"
        ],
        "true": []
      }
    }
  },
  "volibear": {
    "attackRange": 150,
    "isMelee": true,
    "mobility": {
      "hasDashes": true,
      "hasBlinks": false,
      "dashIntensity": "LOW"
    },
    "crowdControl": {
      "hasKnockup": false,
      "hasSuppression": false,
      "hasSilence": false,
      "hasGrounding": false,
      "hasHook": false,
      "hasWallStun": false,
      "hasDisengagePeel": false,
      "createsAntiDashZone": false,
      "hasPointAndClickCC": true
    },
    "defensive": {
      "hasSpellShield": false,
      "hasProjectileWall": false,
      "hasInvulnerability": false,
      "hasUntargetability": false,
      "hasCCImmunity": false,
      "hasBasicAttackImmunity": false,
      "hasPassiveShield": false
    },
    "offensive": {
      "hasPercentMaxHp": false,
      "hasTrueDamage": false,
      "hasDelayedExecute": true,
      "isAutoAttackReliant": false,
      "isChanneledUlt": false,
      "hasMajorProjectileUlt": false,
      "hasAOEInitiation": false,
      "hasShieldBreak": false
    },
    "utility": {
      "createsTerrain": false,
      "hasTrueSight": false,
      "hasStealth": false,
      "hasEnchanterSteroid": false,
      "inflatedResistancesTank": true,
      "lowMobilitySquishy": false
    },
    "damageProfile": {
      "primaryStyle": "MIXED",
      "dealsPhysical": true,
      "dealsMagic": true,
      "dealsTrue": false,
      "sources": {
        "physical": [
          "AA",
          "Q",
          "W",
          "R"
        ],
        "magic": [
          "P",
          "E"
        ],
        "true": []
      }
    }
  },
  "warwick": {
    "attackRange": 125,
    "isMelee": true,
    "mobility": {
      "hasDashes": true,
      "hasBlinks": false,
      "dashIntensity": "LOW"
    },
    "crowdControl": {
      "hasKnockup": false,
      "hasSuppression": true,
      "hasSilence": false,
      "hasGrounding": false,
      "hasHook": false,
      "hasWallStun": false,
      "hasDisengagePeel": false,
      "createsAntiDashZone": false,
      "hasPointAndClickCC": true
    },
    "defensive": {
      "hasSpellShield": false,
      "hasProjectileWall": false,
      "hasInvulnerability": false,
      "hasUntargetability": false,
      "hasCCImmunity": true,
      "hasBasicAttackImmunity": false,
      "hasPassiveShield": false
    },
    "offensive": {
      "hasPercentMaxHp": true,
      "hasTrueDamage": false,
      "hasDelayedExecute": false,
      "isAutoAttackReliant": true,
      "isChanneledUlt": false,
      "hasMajorProjectileUlt": false,
      "hasAOEInitiation": false,
      "hasShieldBreak": false
    },
    "utility": {
      "createsTerrain": false,
      "hasTrueSight": true,
      "hasStealth": false,
      "hasEnchanterSteroid": false,
      "inflatedResistancesTank": false,
      "lowMobilitySquishy": false
    },
    "damageProfile": {
      "primaryStyle": "MIXED",
      "dealsPhysical": true,
      "dealsMagic": true,
      "dealsTrue": false,
      "sources": {
        "physical": [
          "AA"
        ],
        "magic": [
          "P",
          "Q",
          "R"
        ],
        "true": []
      }
    }
  },
  "xayah": {
    "attackRange": 525,
    "isMelee": false,
    "mobility": {
      "hasDashes": false,
      "hasBlinks": false,
      "dashIntensity": "LOW"
    },
    "crowdControl": {
      "hasKnockup": false,
      "hasSuppression": false,
      "hasSilence": false,
      "hasGrounding": false,
      "hasHook": false,
      "hasWallStun": false,
      "hasDisengagePeel": false,
      "createsAntiDashZone": false,
      "hasPointAndClickCC": false
    },
    "defensive": {
      "hasSpellShield": false,
      "hasProjectileWall": false,
      "hasInvulnerability": false,
      "hasUntargetability": true,
      "hasCCImmunity": false,
      "hasBasicAttackImmunity": false,
      "hasPassiveShield": false
    },
    "offensive": {
      "hasPercentMaxHp": false,
      "hasTrueDamage": false,
      "hasDelayedExecute": false,
      "isAutoAttackReliant": true,
      "isChanneledUlt": false,
      "hasMajorProjectileUlt": false,
      "hasAOEInitiation": false,
      "hasShieldBreak": false
    },
    "utility": {
      "createsTerrain": false,
      "hasTrueSight": false,
      "hasStealth": false,
      "hasEnchanterSteroid": false,
      "inflatedResistancesTank": false,
      "lowMobilitySquishy": false
    },
    "damageProfile": {
      "primaryStyle": "PHYSICAL",
      "dealsPhysical": true,
      "dealsMagic": false,
      "dealsTrue": false,
      "sources": {
        "physical": [
          "AA",
          "P",
          "Q",
          "W",
          "E",
          "R"
        ],
        "magic": [],
        "true": []
      }
    }
  },
  "xerath": {
    "attackRange": 525,
    "isMelee": false,
    "mobility": {
      "hasDashes": false,
      "hasBlinks": false,
      "dashIntensity": "NONE"
    },
    "crowdControl": {
      "hasKnockup": false,
      "hasSuppression": false,
      "hasSilence": false,
      "hasGrounding": false,
      "hasHook": false,
      "hasWallStun": false,
      "hasDisengagePeel": false,
      "createsAntiDashZone": false,
      "hasPointAndClickCC": false
    },
    "defensive": {
      "hasSpellShield": false,
      "hasProjectileWall": false,
      "hasInvulnerability": false,
      "hasUntargetability": false,
      "hasCCImmunity": false,
      "hasBasicAttackImmunity": false,
      "hasPassiveShield": false
    },
    "offensive": {
      "hasPercentMaxHp": false,
      "hasTrueDamage": false,
      "hasDelayedExecute": false,
      "isAutoAttackReliant": false,
      "isChanneledUlt": true,
      "hasMajorProjectileUlt": false,
      "hasAOEInitiation": false,
      "hasShieldBreak": false
    },
    "utility": {
      "createsTerrain": false,
      "hasTrueSight": false,
      "hasStealth": false,
      "hasEnchanterSteroid": false,
      "inflatedResistancesTank": false,
      "lowMobilitySquishy": true
    },
    "damageProfile": {
      "primaryStyle": "MAGIC",
      "dealsPhysical": true,
      "dealsMagic": true,
      "dealsTrue": false,
      "sources": {
        "physical": [
          "AA"
        ],
        "magic": [
          "Q",
          "W",
          "E",
          "R"
        ],
        "true": []
      }
    }
  },
  "xinzhao": {
    "attackRange": 175,
    "isMelee": true,
    "mobility": {
      "hasDashes": true,
      "hasBlinks": false,
      "dashIntensity": "LOW"
    },
    "crowdControl": {
      "hasKnockup": true,
      "hasSuppression": false,
      "hasSilence": false,
      "hasGrounding": false,
      "hasHook": false,
      "hasWallStun": false,
      "hasDisengagePeel": false,
      "createsAntiDashZone": false,
      "hasPointAndClickCC": false
    },
    "defensive": {
      "hasSpellShield": false,
      "hasProjectileWall": false,
      "hasInvulnerability": false,
      "hasUntargetability": false,
      "hasCCImmunity": false,
      "hasBasicAttackImmunity": false,
      "hasPassiveShield": false,
      "hasPerimeterDamageImmunitySelf": true
    },
    "offensive": {
      "hasPercentMaxHp": false,
      "hasTrueDamage": false,
      "hasDelayedExecute": false,
      "isAutoAttackReliant": true,
      "isChanneledUlt": false,
      "hasMajorProjectileUlt": false,
      "hasAOEInitiation": false,
      "hasShieldBreak": false
    },
    "utility": {
      "createsTerrain": false,
      "hasTrueSight": false,
      "hasStealth": false,
      "hasEnchanterSteroid": false,
      "inflatedResistancesTank": false,
      "lowMobilitySquishy": false
    },
    "damageProfile": {
      "primaryStyle": "PHYSICAL",
      "dealsPhysical": true,
      "dealsMagic": true,
      "dealsTrue": false,
      "sources": {
        "physical": [
          "AA",
          "P",
          "Q",
          "W",
          "R"
        ],
        "magic": [
          "E"
        ],
        "true": []
      }
    }
  },
  "yasuo": {
    "attackRange": 175,
    "isMelee": true,
    "mobility": {
      "hasDashes": true,
      "hasBlinks": false,
      "dashIntensity": "HIGH"
    },
    "crowdControl": {
      "hasKnockup": true,
      "hasSuppression": false,
      "hasSilence": false,
      "hasGrounding": false,
      "hasHook": false,
      "hasWallStun": false,
      "hasDisengagePeel": false,
      "createsAntiDashZone": false,
      "hasPointAndClickCC": false
    },
    "defensive": {
      "hasSpellShield": false,
      "hasProjectileWall": true,
      "hasInvulnerability": false,
      "hasUntargetability": false,
      "hasCCImmunity": false,
      "hasBasicAttackImmunity": false,
      "hasPassiveShield": true
    },
    "offensive": {
      "hasPercentMaxHp": false,
      "hasTrueDamage": false,
      "hasDelayedExecute": false,
      "isAutoAttackReliant": true,
      "isChanneledUlt": false,
      "hasMajorProjectileUlt": false,
      "hasAOEInitiation": false,
      "hasShieldBreak": false
    },
    "utility": {
      "createsTerrain": false,
      "hasTrueSight": false,
      "hasStealth": false,
      "hasEnchanterSteroid": false,
      "inflatedResistancesTank": false,
      "lowMobilitySquishy": false
    },
    "damageProfile": {
      "primaryStyle": "PHYSICAL",
      "dealsPhysical": true,
      "dealsMagic": true,
      "dealsTrue": false,
      "sources": {
        "physical": [
          "AA",
          "Q",
          "R"
        ],
        "magic": [
          "E"
        ],
        "true": []
      }
    }
  },
  "yone": {
    "attackRange": 175,
    "isMelee": true,
    "mobility": {
      "hasDashes": true,
      "hasBlinks": true,
      "dashIntensity": "HIGH"
    },
    "crowdControl": {
      "hasKnockup": true,
      "hasSuppression": false,
      "hasSilence": false,
      "hasGrounding": false,
      "hasHook": false,
      "hasWallStun": false,
      "hasDisengagePeel": false,
      "createsAntiDashZone": false,
      "hasPointAndClickCC": false
    },
    "defensive": {
      "hasSpellShield": false,
      "hasProjectileWall": false,
      "hasInvulnerability": false,
      "hasUntargetability": false,
      "hasCCImmunity": false,
      "hasBasicAttackImmunity": false,
      "hasPassiveShield": false
    },
    "offensive": {
      "hasPercentMaxHp": true,
      "hasTrueDamage": true,
      "hasDelayedExecute": false,
      "isAutoAttackReliant": true,
      "isChanneledUlt": false,
      "hasMajorProjectileUlt": false,
      "hasAOEInitiation": true,
      "hasShieldBreak": false
    },
    "utility": {
      "createsTerrain": false,
      "hasTrueSight": false,
      "hasStealth": false,
      "hasEnchanterSteroid": false,
      "inflatedResistancesTank": false,
      "lowMobilitySquishy": false
    },
    "damageProfile": {
      "primaryStyle": "MIXED",
      "dealsPhysical": true,
      "dealsMagic": true,
      "dealsTrue": true,
      "sources": {
        "physical": [
          "AA",
          "P",
          "Q",
          "W",
          "R"
        ],
        "magic": [
          "P",
          "W",
          "R"
        ],
        "true": [
          "E"
        ]
      }
    }
  },
  "yorick": {
    "attackRange": 175,
    "isMelee": true,
    "mobility": {
      "hasDashes": false,
      "hasBlinks": false,
      "dashIntensity": "NONE"
    },
    "crowdControl": {
      "hasKnockup": false,
      "hasSuppression": false,
      "hasSilence": false,
      "hasGrounding": false,
      "hasHook": false,
      "hasWallStun": false,
      "hasDisengagePeel": false,
      "createsAntiDashZone": false,
      "hasPointAndClickCC": false
    },
    "defensive": {
      "hasSpellShield": false,
      "hasProjectileWall": false,
      "hasInvulnerability": false,
      "hasUntargetability": false,
      "hasCCImmunity": false,
      "hasBasicAttackImmunity": false,
      "hasPassiveShield": false
    },
    "offensive": {
      "hasPercentMaxHp": true,
      "hasTrueDamage": false,
      "hasDelayedExecute": false,
      "isAutoAttackReliant": true,
      "isChanneledUlt": false,
      "hasMajorProjectileUlt": false,
      "hasAOEInitiation": false,
      "hasShieldBreak": false
    },
    "utility": {
      "createsTerrain": true,
      "hasTrueSight": false,
      "hasStealth": false,
      "hasEnchanterSteroid": false,
      "inflatedResistancesTank": false,
      "lowMobilitySquishy": false
    },
    "damageProfile": {
      "primaryStyle": "PHYSICAL",
      "dealsPhysical": true,
      "dealsMagic": true,
      "dealsTrue": false,
      "sources": {
        "physical": [
          "AA",
          "P",
          "Q"
        ],
        "magic": [
          "E",
          "R"
        ],
        "true": []
      }
    }
  },
  "yunara": {
    "attackRange": 575,
    "isMelee": false,
    "mobility": {
      "hasDashes": true,
      "hasBlinks": false,
      "dashIntensity": "LOW"
    },
    "crowdControl": {
      "hasKnockup": false,
      "hasSuppression": false,
      "hasSilence": false,
      "hasGrounding": false,
      "hasHook": false,
      "hasWallStun": false,
      "hasDisengagePeel": false,
      "createsAntiDashZone": false,
      "hasPointAndClickCC": false
    },
    "defensive": {
      "hasSpellShield": false,
      "hasProjectileWall": false,
      "hasInvulnerability": false,
      "hasUntargetability": false,
      "hasCCImmunity": false,
      "hasBasicAttackImmunity": false,
      "hasPassiveShield": false
    },
    "offensive": {
      "hasPercentMaxHp": false,
      "hasTrueDamage": false,
      "hasDelayedExecute": false,
      "isAutoAttackReliant": true,
      "isChanneledUlt": false,
      "hasMajorProjectileUlt": false,
      "hasAOEInitiation": false,
      "hasShieldBreak": false
    },
    "utility": {
      "createsTerrain": false,
      "hasTrueSight": false,
      "hasStealth": false,
      "hasEnchanterSteroid": false,
      "inflatedResistancesTank": false,
      "lowMobilitySquishy": false
    },
    "damageProfile": {
      "primaryStyle": "MIXED",
      "dealsPhysical": true,
      "dealsMagic": true,
      "dealsTrue": false,
      "sources": {
        "physical": [
          "AA",
          "Q"
        ],
        "magic": [
          "P",
          "Q",
          "E",
          "R"
        ],
        "true": []
      }
    }
  },
  "yuumi": {
    "attackRange": 425,
    "isMelee": false,
    "mobility": {
      "hasDashes": true,
      "hasBlinks": false,
      "dashIntensity": "LOW",
      "requiresAllyTarget": true
    },
    "crowdControl": {
      "hasKnockup": false,
      "hasSuppression": false,
      "hasSilence": false,
      "hasGrounding": false,
      "hasHook": false,
      "hasWallStun": false,
      "hasDisengagePeel": false,
      "createsAntiDashZone": false,
      "hasPointAndClickCC": false
    },
    "defensive": {
      "hasSpellShield": false,
      "hasProjectileWall": false,
      "hasInvulnerability": false,
      "hasUntargetability": true,
      "hasCCImmunity": false,
      "hasBasicAttackImmunity": false,
      "hasPassiveShield": false
    },
    "offensive": {
      "hasPercentMaxHp": false,
      "hasTrueDamage": false,
      "hasDelayedExecute": false,
      "isAutoAttackReliant": false,
      "isChanneledUlt": false,
      "hasMajorProjectileUlt": false,
      "hasAOEInitiation": false,
      "hasShieldBreak": false
    },
    "utility": {
      "createsTerrain": false,
      "hasTrueSight": false,
      "hasStealth": false,
      "hasEnchanterSteroid": true,
      "inflatedResistancesTank": false,
      "lowMobilitySquishy": true,
      "requiresAttachedHost": true
    },
    "damageProfile": {
      "primaryStyle": "MAGIC",
      "dealsPhysical": true,
      "dealsMagic": true,
      "dealsTrue": false,
      "sources": {
        "physical": [
          "AA"
        ],
        "magic": [
          "Q",
          "R"
        ],
        "true": []
      }
    }
  },
  "zaahen": {
    "attackRange": 175,
    "isMelee": true,
    "mobility": {
      "hasDashes": true,
      "hasBlinks": false,
      "dashIntensity": "LOW",
      "hasLinearCharge": true
    },
    "crowdControl": {
      "hasKnockup": true,
      "hasSuppression": false,
      "hasSilence": false,
      "hasGrounding": false,
      "hasHook": false,
      "hasWallStun": false,
      "hasDisengagePeel": false,
      "createsAntiDashZone": false,
      "hasPointAndClickCC": false
    },
    "defensive": {
      "hasSpellShield": false,
      "hasProjectileWall": false,
      "hasInvulnerability": false,
      "hasUntargetability": false,
      "hasCCImmunity": false,
      "hasBasicAttackImmunity": false,
      "hasPassiveShield": false
    },
    "offensive": {
      "hasPercentMaxHp": true,
      "hasTrueDamage": false,
      "hasDelayedExecute": false,
      "isAutoAttackReliant": false,
      "isChanneledUlt": false,
      "hasMajorProjectileUlt": false,
      "hasAOEInitiation": false,
      "hasShieldBreak": false
    },
    "utility": {
      "createsTerrain": false,
      "hasTrueSight": false,
      "hasStealth": false,
      "hasEnchanterSteroid": false,
      "inflatedResistancesTank": false,
      "lowMobilitySquishy": false
    },
    "damageProfile": {
      "primaryStyle": "PHYSICAL",
      "dealsPhysical": true,
      "dealsMagic": false,
      "dealsTrue": false,
      "sources": {
        "physical": [
          "AA",
          "P",
          "Q",
          "W",
          "E",
          "R"
        ],
        "magic": [],
        "true": []
      }
    }
  },
  "zac": {
    "attackRange": 175,
    "isMelee": true,
    "mobility": {
      "hasDashes": true,
      "hasBlinks": false,
      "dashIntensity": "HIGH"
    },
    "crowdControl": {
      "hasKnockup": true,
      "hasSuppression": false,
      "hasSilence": false,
      "hasGrounding": false,
      "hasHook": false,
      "hasWallStun": false,
      "hasDisengagePeel": false,
      "createsAntiDashZone": false,
      "hasPointAndClickCC": false
    },
    "defensive": {
      "hasSpellShield": false,
      "hasProjectileWall": false,
      "hasInvulnerability": false,
      "hasUntargetability": false,
      "hasCCImmunity": false,
      "hasBasicAttackImmunity": false,
      "hasPassiveShield": false
    },
    "offensive": {
      "hasPercentMaxHp": true,
      "hasTrueDamage": false,
      "hasDelayedExecute": false,
      "isAutoAttackReliant": false,
      "isChanneledUlt": false,
      "hasMajorProjectileUlt": false,
      "hasAOEInitiation": true,
      "hasShieldBreak": false
    },
    "utility": {
      "createsTerrain": false,
      "hasTrueSight": false,
      "hasStealth": false,
      "hasEnchanterSteroid": false,
      "inflatedResistancesTank": true,
      "lowMobilitySquishy": false
    },
    "damageProfile": {
      "primaryStyle": "MAGIC",
      "dealsPhysical": true,
      "dealsMagic": true,
      "dealsTrue": false,
      "sources": {
        "physical": [
          "AA"
        ],
        "magic": [
          "Q",
          "W",
          "E",
          "R"
        ],
        "true": []
      }
    }
  },
  "zed": {
    "attackRange": 125,
    "isMelee": true,
    "mobility": {
      "hasDashes": false,
      "hasBlinks": true,
      "dashIntensity": "HIGH"
    },
    "crowdControl": {
      "hasKnockup": false,
      "hasSuppression": false,
      "hasSilence": false,
      "hasGrounding": false,
      "hasHook": false,
      "hasWallStun": false,
      "hasDisengagePeel": false,
      "createsAntiDashZone": false,
      "hasPointAndClickCC": false
    },
    "defensive": {
      "hasSpellShield": false,
      "hasProjectileWall": false,
      "hasInvulnerability": false,
      "hasUntargetability": true,
      "hasCCImmunity": false,
      "hasBasicAttackImmunity": false,
      "hasPassiveShield": false
    },
    "offensive": {
      "hasPercentMaxHp": true,
      "hasTrueDamage": false,
      "hasDelayedExecute": true,
      "isAutoAttackReliant": false,
      "isChanneledUlt": false,
      "hasMajorProjectileUlt": false,
      "hasAOEInitiation": false,
      "hasShieldBreak": false
    },
    "utility": {
      "createsTerrain": false,
      "hasTrueSight": false,
      "hasStealth": false,
      "hasEnchanterSteroid": false,
      "inflatedResistancesTank": false,
      "lowMobilitySquishy": false
    },
    "damageProfile": {
      "primaryStyle": "PHYSICAL",
      "dealsPhysical": true,
      "dealsMagic": true,
      "dealsTrue": false,
      "sources": {
        "physical": [
          "AA",
          "Q",
          "E",
          "R"
        ],
        "magic": [
          "P"
        ],
        "true": []
      }
    }
  },
  "zeri": {
    "attackRange": 550,
    "isMelee": false,
    "mobility": {
      "hasDashes": true,
      "hasBlinks": false,
      "dashIntensity": "HIGH"
    },
    "crowdControl": {
      "hasKnockup": false,
      "hasSuppression": false,
      "hasSilence": false,
      "hasGrounding": false,
      "hasHook": false,
      "hasWallStun": false,
      "hasDisengagePeel": false,
      "createsAntiDashZone": false,
      "hasPointAndClickCC": false
    },
    "defensive": {
      "hasSpellShield": false,
      "hasProjectileWall": false,
      "hasInvulnerability": false,
      "hasUntargetability": false,
      "hasCCImmunity": false,
      "hasBasicAttackImmunity": false,
      "hasPassiveShield": false
    },
    "offensive": {
      "hasPercentMaxHp": false,
      "hasTrueDamage": false,
      "hasDelayedExecute": false,
      "isAutoAttackReliant": true,
      "isChanneledUlt": false,
      "hasMajorProjectileUlt": false,
      "hasAOEInitiation": false,
      "hasShieldBreak": false,
      "isOnHitHypercarry": true
    },
    "utility": {
      "createsTerrain": false,
      "hasTrueSight": false,
      "hasStealth": false,
      "hasEnchanterSteroid": false,
      "inflatedResistancesTank": false,
      "lowMobilitySquishy": false
    },
    "damageProfile": {
      "primaryStyle": "PHYSICAL",
      "dealsPhysical": true,
      "dealsMagic": true,
      "dealsTrue": false,
      "sources": {
        "physical": [
          "AA",
          "Q",
          "W"
        ],
        "magic": [
          "Q",
          "R"
        ],
        "true": []
      }
    }
  },
  "ziggs": {
    "attackRange": 550,
    "isMelee": false,
    "mobility": {
      "hasDashes": true,
      "hasBlinks": false,
      "dashIntensity": "LOW"
    },
    "crowdControl": {
      "hasKnockup": false,
      "hasSuppression": false,
      "hasSilence": false,
      "hasGrounding": false,
      "hasHook": false,
      "hasWallStun": false,
      "hasDisengagePeel": false,
      "createsAntiDashZone": false,
      "hasPointAndClickCC": false
    },
    "defensive": {
      "hasSpellShield": false,
      "hasProjectileWall": false,
      "hasInvulnerability": false,
      "hasUntargetability": false,
      "hasCCImmunity": false,
      "hasBasicAttackImmunity": false,
      "hasPassiveShield": false
    },
    "offensive": {
      "hasPercentMaxHp": false,
      "hasTrueDamage": false,
      "hasDelayedExecute": false,
      "isAutoAttackReliant": false,
      "isChanneledUlt": false,
      "hasMajorProjectileUlt": false,
      "hasAOEInitiation": false,
      "hasShieldBreak": false
    },
    "utility": {
      "createsTerrain": false,
      "hasTrueSight": false,
      "hasStealth": false,
      "hasEnchanterSteroid": false,
      "inflatedResistancesTank": false,
      "lowMobilitySquishy": true
    },
    "damageProfile": {
      "primaryStyle": "MAGIC",
      "dealsPhysical": true,
      "dealsMagic": true,
      "dealsTrue": false,
      "sources": {
        "physical": [
          "AA"
        ],
        "magic": [
          "P",
          "Q",
          "W",
          "E",
          "R"
        ],
        "true": []
      }
    }
  },
  "zilean": {
    "attackRange": 550,
    "isMelee": false,
    "mobility": {
      "hasDashes": false,
      "hasBlinks": false,
      "dashIntensity": "LOW"
    },
    "crowdControl": {
      "hasKnockup": false,
      "hasSuppression": false,
      "hasSilence": false,
      "hasGrounding": false,
      "hasHook": false,
      "hasWallStun": false,
      "hasDisengagePeel": false,
      "createsAntiDashZone": false,
      "hasPointAndClickCC": false
    },
    "defensive": {
      "hasSpellShield": false,
      "hasProjectileWall": false,
      "hasInvulnerability": false,
      "hasUntargetability": false,
      "hasCCImmunity": false,
      "hasBasicAttackImmunity": false,
      "hasPassiveShield": false,
      "hasAllyRescue": true
    },
    "offensive": {
      "hasPercentMaxHp": false,
      "hasTrueDamage": false,
      "hasDelayedExecute": false,
      "isAutoAttackReliant": false,
      "isChanneledUlt": false,
      "hasMajorProjectileUlt": false,
      "hasAOEInitiation": false,
      "hasShieldBreak": false
    },
    "utility": {
      "createsTerrain": false,
      "hasTrueSight": false,
      "hasStealth": false,
      "hasEnchanterSteroid": true,
      "inflatedResistancesTank": false,
      "lowMobilitySquishy": true
    },
    "damageProfile": {
      "primaryStyle": "MAGIC",
      "dealsPhysical": true,
      "dealsMagic": true,
      "dealsTrue": false,
      "sources": {
        "physical": [
          "AA"
        ],
        "magic": [
          "Q"
        ],
        "true": []
      }
    }
  },
  "zoe": {
    "attackRange": 550,
    "isMelee": false,
    "mobility": {
      "hasDashes": false,
      "hasBlinks": true,
      "dashIntensity": "LOW"
    },
    "crowdControl": {
      "hasKnockup": false,
      "hasSuppression": false,
      "hasSilence": false,
      "hasGrounding": false,
      "hasHook": false,
      "hasWallStun": false,
      "hasDisengagePeel": false,
      "createsAntiDashZone": false,
      "hasPointAndClickCC": false
    },
    "defensive": {
      "hasSpellShield": false,
      "hasProjectileWall": false,
      "hasInvulnerability": false,
      "hasUntargetability": false,
      "hasCCImmunity": false,
      "hasBasicAttackImmunity": false,
      "hasPassiveShield": false
    },
    "offensive": {
      "hasPercentMaxHp": false,
      "hasTrueDamage": true,
      "hasDelayedExecute": false,
      "isAutoAttackReliant": false,
      "isChanneledUlt": false,
      "hasMajorProjectileUlt": false,
      "hasAOEInitiation": false,
      "hasShieldBreak": false
    },
    "utility": {
      "createsTerrain": false,
      "hasTrueSight": false,
      "hasStealth": false,
      "hasEnchanterSteroid": false,
      "inflatedResistancesTank": false,
      "lowMobilitySquishy": true
    },
    "damageProfile": {
      "primaryStyle": "MAGIC",
      "dealsPhysical": true,
      "dealsMagic": true,
      "dealsTrue": true,
      "sources": {
        "physical": [
          "AA"
        ],
        "magic": [
          "P",
          "Q",
          "W",
          "E"
        ],
        "true": [
          "E"
        ]
      }
    }
  },
  "zyra": {
    "attackRange": 575,
    "isMelee": false,
    "mobility": {
      "hasDashes": false,
      "hasBlinks": false,
      "dashIntensity": "NONE"
    },
    "crowdControl": {
      "hasKnockup": true,
      "hasSuppression": false,
      "hasSilence": false,
      "hasGrounding": false,
      "hasHook": false,
      "hasWallStun": false,
      "hasDisengagePeel": false,
      "createsAntiDashZone": false,
      "hasPointAndClickCC": false
    },
    "defensive": {
      "hasSpellShield": false,
      "hasProjectileWall": false,
      "hasInvulnerability": false,
      "hasUntargetability": false,
      "hasCCImmunity": false,
      "hasBasicAttackImmunity": false,
      "hasPassiveShield": false
    },
    "offensive": {
      "hasPercentMaxHp": false,
      "hasTrueDamage": false,
      "hasDelayedExecute": false,
      "isAutoAttackReliant": false,
      "isChanneledUlt": false,
      "hasMajorProjectileUlt": false,
      "hasAOEInitiation": true,
      "hasShieldBreak": false
    },
    "utility": {
      "createsTerrain": false,
      "hasTrueSight": false,
      "hasStealth": false,
      "hasEnchanterSteroid": false,
      "inflatedResistancesTank": false,
      "lowMobilitySquishy": true
    },
    "damageProfile": {
      "primaryStyle": "MAGIC",
      "dealsPhysical": true,
      "dealsMagic": true,
      "dealsTrue": false,
      "sources": {
        "physical": [
          "AA"
        ],
        "magic": [
          "P",
          "Q",
          "E",
          "R"
        ],
        "true": []
      }
    }
  }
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
