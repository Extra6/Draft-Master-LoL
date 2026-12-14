/** Parte 2/5 de CAPABILITY_REGISTRY (extraída de championCapabilities.ts, datos sin cambios). */
import type { ChampionCapabilities } from '../championCapabilities';

export const CAPABILITIES_PART_2: Record<string, ChampionCapabilities> = {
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
      "hasDisengagePeel": true,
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
          "Q",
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
          "W",
          "R"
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
};
