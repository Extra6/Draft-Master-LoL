/** Parte 4/5 de CAPABILITY_REGISTRY (extraída de championCapabilities.ts, datos sin cambios). */
import type { ChampionCapabilities } from '../championCapabilities';

export const CAPABILITIES_PART_4: Record<string, ChampionCapabilities> = {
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
      "hasPassiveShield": false,
      "hasDeathPrevention": true,
      "hasAllyRescue": true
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
          "Q"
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
};
