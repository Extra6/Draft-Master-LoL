/** Parte 5/5 de CAPABILITY_REGISTRY (extraída de championCapabilities.ts, datos sin cambios). */
import type { ChampionCapabilities } from '../championCapabilities';

export const CAPABILITIES_PART_5: Record<string, ChampionCapabilities> = {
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
      "hasSilence": false,
      "hasGrounding": false,
      "hasHook": false,
      "hasWallStun": false,
      "hasDisengagePeel": false,
      "createsAntiDashZone": false,
      "hasPointAndClickCC": false,
      "hasChannelInterrupt": true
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
      "dealsMagic": true,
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
        "magic": [
          "E"
        ],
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
