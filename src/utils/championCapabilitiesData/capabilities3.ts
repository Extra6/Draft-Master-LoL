/** Parte 3/5 de CAPABILITY_REGISTRY (extraída de championCapabilities.ts, datos sin cambios). */
import type { ChampionCapabilities } from '../championCapabilities';

export const CAPABILITIES_PART_3: Record<string, ChampionCapabilities> = {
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
};
