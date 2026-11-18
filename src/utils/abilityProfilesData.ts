import { AbilityEffectProfile } from "./abilityEffectProfiles";

export const ALL_173_ABILITY_PROFILES: Record<string, AbilityEffectProfile> = {
  "aatrox": {
    "championId": "aatrox",
    "championName": "Aatrox",
    "profileCompleteness": "EXPLICIT_COMPLETE",
    "appliesStates": [
      {
        "state": "KNOCKUP",
        "source": "ABILITY_Q",
        "abilityKey": "Q",
        "abilityName": "The Darkin Blade",
        "reliability": "BASIC_ABILITY",
        "areaOfEffect": true,
        "description": "The Darkin Blade (Q) lanza o suspende a los enemigos por el aire."
      }
    ],
    "reactsToStates": [],
    "conditionalEffects": []
  },
  "ahri": {
    "championId": "ahri",
    "championName": "Ahri",
    "profileCompleteness": "EXPLICIT_COMPLETE",
    "appliesStates": [
      {
        "state": "CHARM",
        "source": "ABILITY_E",
        "abilityKey": "E",
        "abilityName": "Charm",
        "reliability": "BASIC_ABILITY",
        "areaOfEffect": false,
        "description": "Charm (E) embelesa al objetivo durante 1.2-2.0s forzándolo a caminar inofensivamente hacia Ahri."
      },
      {
        "state": "SLOW",
        "source": "ABILITY_E",
        "abilityKey": "E",
        "abilityName": "Charm",
        "reliability": "BASIC_ABILITY",
        "areaOfEffect": false,
        "description": "Charm (E) ralentiza al objetivo embelesado durante la duración del efecto."
      }
    ],
    "reactsToStates": [],
    "conditionalEffects": []
  },
  "akali": {
    "championId": "akali",
    "championName": "Akali",
    "profileCompleteness": "EXPLICIT_COMPLETE",
    "appliesStates": [
      {
        "state": "SLOW",
        "source": "ABILITY_Q",
        "abilityKey": "Q",
        "abilityName": "Five Point Strike",
        "reliability": "CONDITIONAL",
        "areaOfEffect": true,
        "conditionality": "HIT_CONDITION",
        "description": "Five Point Strike (Q) ralentiza un 50% durante 0.5s únicamente a los objetivos golpeados en el borde exterior."
      },
      {
        "state": "STEALTH",
        "source": "ABILITY_W",
        "abilityKey": "W",
        "abilityName": "Twilight Shroud",
        "reliability": "BASIC_ABILITY",
        "areaOfEffect": true,
        "conditionality": "MANUAL_ACTIVATION",
        "description": "Twilight Shroud (W) crea una nube de humo que otorga invisibilidad táctica dentro del área."
      }
    ],
    "reactsToStates": [],
    "conditionalEffects": []
  },
  "akshan": {
    "championId": "akshan",
    "championName": "Akshan",
    "profileCompleteness": "EXPLICIT_COMPLETE",
    "appliesStates": [
      {
        "state": "STEALTH",
        "source": "ABILITY_W",
        "abilityKey": "W",
        "abilityName": "Going Rogue",
        "reliability": "BASIC_ABILITY",
        "areaOfEffect": false,
        "conditionality": "PROXIMITY_CONDITION",
        "description": "Going Rogue (W) otorga camuflaje prolongado junto a muros o maleza para emboscadas y rotaciones."
      }
    ],
    "reactsToStates": [],
    "conditionalEffects": [],
    "trueSight": {
      "abilityKey": "W",
      "abilityName": "Going Rogue",
      "revealsStealth": true,
      "description": "Rastreo y estela de rufianes que delata la posición de objetivos enemigos."
    }
  },
  "alistar": {
    "championId": "alistar",
    "championName": "Alistar",
    "profileCompleteness": "EXPLICIT_COMPLETE",
    "appliesStates": [
      {
        "state": "KNOCKUP",
        "source": "ABILITY_Q",
        "abilityKey": "Q",
        "abilityName": "Pulverize",
        "reliability": "BASIC_ABILITY",
        "areaOfEffect": true,
        "description": "Pulverize (Q) lanza o suspende a los enemigos por el aire."
      },
      {
        "state": "DISPLACEMENT",
        "source": "ABILITY_W",
        "abilityKey": "W",
        "abilityName": "Headbutt",
        "reliability": "BASIC_ABILITY",
        "areaOfEffect": false,
        "description": "Headbutt (W) desplaza o reposiciona forzadamente a los objetivos."
      },
      {
        "state": "STUN",
        "source": "ABILITY_E",
        "abilityKey": "E",
        "abilityName": "Trample",
        "reliability": "BASIC_ABILITY",
        "areaOfEffect": false,
        "description": "Trample (E) aturde a los objetivos impactados."
      }
    ],
    "reactsToStates": [],
    "conditionalEffects": [],
    "ccImmunity": {
      "abilityKey": "R",
      "abilityName": "Unbreakable Will",
      "type": "CLEANSE",
      "blocksAirborne": false,
      "description": "Purifica de forma inmediata todos los controles de masas activos y reduce el daño recibido un 55-75%."
    }
  },
  "ambessa": {
    "championId": "ambessa",
    "championName": "Ambessa",
    "profileCompleteness": "EXPLICIT_COMPLETE",
    "appliesStates": [
      {
        "state": "SLOW",
        "source": "ABILITY_E",
        "abilityKey": "E",
        "abilityName": "Lacerate",
        "reliability": "BASIC_ABILITY",
        "areaOfEffect": true,
        "description": "Lacerate (E) ralentiza el movimiento de los objetivos."
      },
      {
        "state": "SUPPRESSION",
        "source": "ABILITY_R",
        "abilityKey": "R",
        "abilityName": "Public Execution",
        "reliability": "ULTIMATE",
        "areaOfEffect": false,
        "description": "Public Execution (R) incapacita totalmente al objetivo mediante supresión."
      }
    ],
    "reactsToStates": [],
    "conditionalEffects": []
  },
  "amumu": {
    "championId": "amumu",
    "championName": "Amumu",
    "profileCompleteness": "EXPLICIT_COMPLETE",
    "appliesStates": [
      {
        "state": "STUN",
        "source": "ABILITY_Q",
        "abilityKey": "Q",
        "abilityName": "Bandage Toss",
        "reliability": "BASIC_ABILITY",
        "areaOfEffect": false,
        "description": "Bandage Toss (Q) aturde a los objetivos impactados."
      },
      {
        "state": "STUN",
        "source": "ABILITY_R",
        "abilityKey": "R",
        "abilityName": "Curse of the Sad Mummy",
        "reliability": "ULTIMATE",
        "areaOfEffect": true,
        "description": "Curse of the Sad Mummy (R) aturde a los objetivos impactados."
      }
    ],
    "reactsToStates": [],
    "conditionalEffects": []
  },
  "anivia": {
    "championId": "anivia",
    "championName": "Anivia",
    "profileCompleteness": "EXPLICIT_COMPLETE",
    "appliesStates": [
      {
        "state": "STUN",
        "source": "ABILITY_Q",
        "abilityKey": "Q",
        "abilityName": "Flash Frost",
        "reliability": "BASIC_ABILITY",
        "areaOfEffect": true,
        "description": "Flash Frost (Q) lanza una esfera de hielo que aturde (STUN) en área al detonar e inflige daño mágico masivo."
      },
      {
        "state": "SLOW",
        "source": "ABILITY_R",
        "abilityKey": "R",
        "abilityName": "Glacial Storm",
        "reliability": "ULTIMATE",
        "areaOfEffect": true,
        "description": "Glacial Storm (R) ralentiza el movimiento de los objetivos."
      }
    ],
    "reactsToStates": [],
    "conditionalEffects": [],
    "terrainCreator": {
      "abilityKey": "W",
      "abilityName": "Crystallize",
      "description": "Muro de hielo impenetrable que bloquea el paso y genera colisión de terreno."
    },
    "channeledSpell": {
      "abilityKey": "R",
      "abilityName": "Glacial Storm",
      "isUltimate": true,
      "canBeInterruptedBySilence": true,
      "description": "Tormenta glacial continua que se disipa inmediatamente al recibir control de masas."
    }
  },
  "annie": {
    "championId": "annie",
    "championName": "Annie",
    "profileCompleteness": "EXPLICIT_COMPLETE",
    "appliesStates": [
      {
        "state": "STUN",
        "source": "PASSIVE",
        "abilityKey": "P",
        "abilityName": "Pyromania",
        "reliability": "CONDITIONAL",
        "areaOfEffect": true,
        "description": "Pyromania (P) aturde al objetivo durante 1.25-1.75s con el siguiente hechizo ofensivo tras acumular 4 cargas."
      }
    ],
    "reactsToStates": [],
    "conditionalEffects": []
  },
  "aphelios": {
    "championId": "aphelios",
    "championName": "Aphelios",
    "profileCompleteness": "EXPLICIT_COMPLETE",
    "appliesStates": [
      {
        "state": "ROOT",
        "source": "ABILITY_Q",
        "abilityKey": "Q",
        "abilityName": "Weapon Abilites",
        "reliability": "BASIC_ABILITY",
        "areaOfEffect": true,
        "description": "Weapon Abilites (Q) inmoviliza a los objetivos impidiendo su movimiento."
      },
      {
        "state": "SLOW",
        "source": "ABILITY_Q",
        "abilityKey": "Q",
        "abilityName": "Weapon Abilites",
        "reliability": "BASIC_ABILITY",
        "areaOfEffect": true,
        "description": "Weapon Abilites (Q) ralentiza el movimiento de los objetivos."
      }
    ],
    "reactsToStates": [],
    "conditionalEffects": []
  },
  "ashe": {
    "championId": "ashe",
    "championName": "Ashe",
    "profileCompleteness": "EXPLICIT_COMPLETE",
    "appliesStates": [
      {
        "state": "SLOW",
        "source": "BASIC_ATTACK",
        "abilityKey": "P",
        "abilityName": "Frost Shot",
        "reliability": "PERMANENT",
        "areaOfEffect": false,
        "description": "Ataques básicos aplican ralentización (SLOW) continua sobre el objetivo."
      },
      {
        "state": "STUN",
        "source": "ABILITY_R",
        "abilityKey": "R",
        "abilityName": "Enchanted Crystal Arrow",
        "reliability": "ULTIMATE",
        "areaOfEffect": true,
        "description": "Enchanted Crystal Arrow (R) aturde a los objetivos impactados."
      },
      {
        "state": "SLOW",
        "source": "ABILITY_R",
        "abilityKey": "R",
        "abilityName": "Enchanted Crystal Arrow",
        "reliability": "ULTIMATE",
        "areaOfEffect": true,
        "description": "Enchanted Crystal Arrow (R) ralentiza el movimiento de los objetivos."
      }
    ],
    "reactsToStates": [],
    "conditionalEffects": [],
    "pokeProfile": {
      "hasLongRangePoke": true,
      "damageType": "PHYSICAL",
      "primaryAbility": "Volley (W)",
      "effectiveRange": 1200
    }
  },
  "aurelionsol": {
    "championId": "aurelionsol",
    "championName": "Aurelion Sol",
    "profileCompleteness": "EXPLICIT_COMPLETE",
    "appliesStates": [
      {
        "state": "DISPLACEMENT",
        "source": "ABILITY_E",
        "abilityKey": "E",
        "abilityName": "Singularity",
        "reliability": "BASIC_ABILITY",
        "areaOfEffect": true,
        "description": "Singularity (E) desplaza o reposiciona forzadamente a los objetivos."
      },
      {
        "state": "KNOCKUP",
        "source": "ABILITY_R",
        "abilityKey": "R",
        "abilityName": "Falling Star / The Skies Descend",
        "reliability": "ULTIMATE",
        "areaOfEffect": true,
        "description": "Falling Star / The Skies Descend (R) lanza o suspende a los enemigos por el aire."
      },
      {
        "state": "STUN",
        "source": "ABILITY_R",
        "abilityKey": "R",
        "abilityName": "Falling Star / The Skies Descend",
        "reliability": "ULTIMATE",
        "areaOfEffect": true,
        "description": "Falling Star / The Skies Descend (R) aturde a los objetivos impactados."
      },
      {
        "state": "SLOW",
        "source": "ABILITY_R",
        "abilityKey": "R",
        "abilityName": "Falling Star / The Skies Descend",
        "reliability": "ULTIMATE",
        "areaOfEffect": true,
        "description": "Falling Star / The Skies Descend (R) ralentiza el movimiento de los objetivos."
      }
    ],
    "reactsToStates": [],
    "conditionalEffects": []
  },
  "aurora": {
    "championId": "aurora",
    "championName": "Aurora",
    "profileCompleteness": "EXPLICIT_COMPLETE",
    "appliesStates": [
      {
        "state": "SLOW",
        "source": "ABILITY_E",
        "abilityKey": "E",
        "abilityName": "The Weirding",
        "reliability": "BASIC_ABILITY",
        "areaOfEffect": true,
        "description": "The Weirding (E) ralentiza el movimiento de los objetivos."
      },
      {
        "state": "SLOW",
        "source": "ABILITY_R",
        "abilityKey": "R",
        "abilityName": "Between Worlds",
        "reliability": "ULTIMATE",
        "areaOfEffect": true,
        "description": "Between Worlds (R) ralentiza el movimiento de los objetivos."
      }
    ],
    "reactsToStates": [],
    "conditionalEffects": []
  },
  "azir": {
    "championId": "azir",
    "championName": "Azir",
    "profileCompleteness": "EXPLICIT_COMPLETE",
    "appliesStates": [
      {
        "state": "SLOW",
        "source": "ABILITY_Q",
        "abilityKey": "Q",
        "abilityName": "Conquering Sands",
        "reliability": "BASIC_ABILITY",
        "areaOfEffect": true,
        "description": "Conquering Sands (Q) ralentiza el movimiento de los objetivos."
      },
      {
        "state": "DISPLACEMENT",
        "source": "ABILITY_R",
        "abilityKey": "R",
        "abilityName": "Emperor's Divide",
        "reliability": "ULTIMATE",
        "areaOfEffect": true,
        "description": "Emperor's Divide (R) desplaza o reposiciona forzadamente a los objetivos."
      }
    ],
    "reactsToStates": [],
    "conditionalEffects": [],
    "terrainCreator": {
      "abilityKey": "R",
      "abilityName": "Emperor's Divide",
      "description": "Falange de soldados acorazados que avanza empujando y bloquea el paso como muro de terreno."
    }
  },
  "bard": {
    "championId": "bard",
    "championName": "Bard",
    "profileCompleteness": "EXPLICIT_COMPLETE",
    "appliesStates": [
      {
        "state": "STUN",
        "source": "ABILITY_Q",
        "abilityKey": "Q",
        "abilityName": "Cosmic Binding",
        "reliability": "BASIC_ABILITY",
        "areaOfEffect": false,
        "description": "Cosmic Binding (Q) aturde a los objetivos impactados."
      },
      {
        "state": "SLOW",
        "source": "ABILITY_Q",
        "abilityKey": "Q",
        "abilityName": "Cosmic Binding",
        "reliability": "BASIC_ABILITY",
        "areaOfEffect": false,
        "description": "Cosmic Binding (Q) ralentiza el movimiento de los objetivos."
      }
    ],
    "reactsToStates": [],
    "conditionalEffects": []
  },
  "belveth": {
    "championId": "belveth",
    "championName": "Bel'Veth",
    "profileCompleteness": "EXPLICIT_COMPLETE",
    "appliesStates": [
      {
        "state": "KNOCKUP",
        "source": "ABILITY_W",
        "abilityKey": "W",
        "abilityName": "Above and Below",
        "reliability": "BASIC_ABILITY",
        "areaOfEffect": true,
        "description": "Above and Below (W) lanza o suspende a los enemigos por el aire."
      },
      {
        "state": "SLOW",
        "source": "ABILITY_W",
        "abilityKey": "W",
        "abilityName": "Above and Below",
        "reliability": "BASIC_ABILITY",
        "areaOfEffect": true,
        "description": "Above and Below (W) ralentiza el movimiento de los objetivos."
      }
    ],
    "reactsToStates": [],
    "conditionalEffects": []
  },
  "blitzcrank": {
    "championId": "blitzcrank",
    "championName": "Blitzcrank",
    "profileCompleteness": "EXPLICIT_COMPLETE",
    "appliesStates": [
      {
        "state": "DISPLACEMENT",
        "source": "ABILITY_Q",
        "abilityKey": "Q",
        "abilityName": "Rocket Grab",
        "reliability": "BASIC_ABILITY",
        "areaOfEffect": false,
        "description": "Rocket Grab (Q) dispara su mano derecha para atrapar y arrastrar forzadamente a un enemigo hacia él."
      },
      {
        "state": "KNOCKUP",
        "source": "ABILITY_E",
        "abilityKey": "E",
        "abilityName": "Power Fist",
        "reliability": "BASIC_ABILITY",
        "areaOfEffect": false,
        "description": "Power Fist (E) lanza o suspende a los enemigos por el aire."
      },
      {
        "state": "SILENCE",
        "source": "ABILITY_R",
        "abilityKey": "R",
        "abilityName": "Static Field",
        "reliability": "ULTIMATE",
        "areaOfEffect": true,
        "description": "Static Field (R) silencia a los objetivos impidiendo lanzar habilidades."
      }
    ],
    "shieldBreak": {
      "abilityKey": "R",
      "abilityName": "Static Field",
      "type": "SHATTER",
      "description": "Static Field destruye instantáneamente todos los escudos activos en los enemigos dentro del área antes de aplicar daño y silencio."
    },
    "reactsToStates": [],
    "conditionalEffects": []
  },
  "brand": {
    "championId": "brand",
    "championName": "Brand",
    "profileCompleteness": "EXPLICIT_COMPLETE",
    "appliesStates": [
      {
        "state": "STUN",
        "source": "ABILITY_Q",
        "abilityKey": "Q",
        "abilityName": "Sear",
        "reliability": "BASIC_ABILITY",
        "areaOfEffect": false,
        "description": "Sear (Q) aturde a los objetivos impactados."
      },
      {
        "state": "SLOW",
        "source": "ABILITY_R",
        "abilityKey": "R",
        "abilityName": "Pyroclasm",
        "reliability": "ULTIMATE",
        "areaOfEffect": true,
        "description": "Pyroclasm (R) ralentiza el movimiento de los objetivos."
      }
    ],
    "reactsToStates": [],
    "conditionalEffects": []
  },
  "braum": {
    "championId": "braum",
    "championName": "Braum",
    "profileCompleteness": "EXPLICIT_COMPLETE",
    "appliesStates": [
      {
        "state": "STUN",
        "source": "BASIC_ATTACK",
        "abilityKey": "P",
        "abilityName": "Concussive Blows",
        "reliability": "ON_HIT",
        "areaOfEffect": false,
        "description": "Ataques básicos aplican acumulaciones de conmoción que aturden al llegar a 4 marcas."
      },
      {
        "state": "KNOCKUP",
        "source": "ABILITY_R",
        "abilityKey": "R",
        "abilityName": "Glacial Fissure",
        "reliability": "ULTIMATE",
        "areaOfEffect": true,
        "description": "Glacial Fissure (R) lanza o suspende a los enemigos por el aire."
      },
      {
        "state": "SLOW",
        "source": "ABILITY_R",
        "abilityKey": "R",
        "abilityName": "Glacial Fissure",
        "reliability": "ULTIMATE",
        "areaOfEffect": true,
        "description": "Glacial Fissure (R) ralentiza el movimiento de los objetivos."
      }
    ],
    "reactsToStates": [],
    "conditionalEffects": [],
    "projectileWall": {
      "abilityKey": "E",
      "abilityName": "Unbreakable",
      "type": "DAMAGE_ABSORPTION_SHIELD",
      "blocksProjectiles": true,
      "description": "Escudo móvil que intercepta el primer proyectil enemigo que colisione y mitiga el daño de proyectiles subsiguientes desde esa dirección."
    },
    "stackingProcAbility": true
  },
  "briar": {
    "championId": "briar",
    "championName": "Briar",
    "profileCompleteness": "EXPLICIT_COMPLETE",
    "appliesStates": [
      {
        "state": "STUN",
        "source": "ABILITY_Q",
        "abilityKey": "Q",
        "abilityName": "Head Rush",
        "reliability": "BASIC_ABILITY",
        "areaOfEffect": false,
        "description": "Head Rush (Q) salta hacia un objetivo, aturdiéndolo durante 0.85s y reduciendo su armadura."
      },
      {
        "state": "ARMOR_REDUCTION",
        "source": "ABILITY_Q",
        "abilityKey": "Q",
        "abilityName": "Head Rush",
        "reliability": "BASIC_ABILITY",
        "areaOfEffect": false,
        "description": "Head Rush (Q) reduce la armadura del objetivo impactado un 10-20%."
      },
      {
        "state": "DISPLACEMENT",
        "source": "ABILITY_E",
        "abilityKey": "E",
        "abilityName": "Chilling Scream",
        "reliability": "BASIC_ABILITY",
        "areaOfEffect": true,
        "description": "Chilling Scream (E) libera un grito que empuja y desplaza hacia atrás a los enemigos."
      },
      {
        "state": "SLOW",
        "source": "ABILITY_E",
        "abilityKey": "E",
        "abilityName": "Chilling Scream",
        "reliability": "BASIC_ABILITY",
        "areaOfEffect": true,
        "description": "Chilling Scream (E) ralentiza a los enemigos impactados por el grito."
      },
      {
        "state": "FEAR",
        "source": "ABILITY_R",
        "abilityKey": "R",
        "abilityName": "Certain Death",
        "reliability": "ULTIMATE",
        "areaOfEffect": true,
        "description": "Certain Death (R) aterroriza (FEAR) durante 1.5s a los enemigos cercanos al aterrizar tras el impacto."
      }
    ],
    "reactsToStates": [
      {
        "requiredState": "DISPLACEMENT",
        "conditionType": "ALLY_CREATES_TERRAIN",
        "source": "ABILITY_E",
        "abilityKey": "E",
        "abilityName": "Chilling Scream",
        "description": "Empuja a enemigos contra muros de terreno artificial generados por aliados para aturdimiento",
        "resultingEffect": "WALL_STUN",
        "intensity": 4
      }
    ],
    "conditionalEffects": [],
    "terrainExploiter": {
      "abilityKey": "E",
      "abilityName": "Chilling Scream",
      "description": "Grito penetrante que empuja y aturde si el objetivo colisiona contra un muro."
    },
    "ccImmunity": {
      "abilityKey": "R",
      "abilityName": "Certain Death",
      "type": "UNSTOPPABLE_DURING_CAST",
      "blocksAirborne": true,
      "description": "Vuelo supersónico imparable que ignora todo control de masas hasta impactar a un campeón enemigo."
    }
  },
  "caitlyn": {
    "championId": "caitlyn",
    "championName": "Caitlyn",
    "profileCompleteness": "EXPLICIT_COMPLETE",
    "appliesStates": [
      {
        "state": "ROOT",
        "source": "ABILITY_W",
        "abilityKey": "W",
        "abilityName": "Yordle Snap Trap",
        "reliability": "BASIC_ABILITY",
        "areaOfEffect": false,
        "description": "Yordle Snap Trap (W) inmoviliza (ROOT) al enemigo que pisa la trampa y habilita un disparo a la cabeza."
      },
      {
        "state": "SLOW",
        "source": "ABILITY_E",
        "abilityKey": "E",
        "abilityName": "90 Caliber Net",
        "reliability": "BASIC_ABILITY",
        "areaOfEffect": false,
        "description": "90 Caliber Net (E) ralentiza un 50% durante 1s al enemigo impactado por la red."
      }
    ],
    "reactsToStates": [
      {
        "requiredState": "IMMOBILIZED",
        "conditionType": "TARGET_IMMOBILIZED",
        "source": "ABILITY_W",
        "abilityKey": "W",
        "abilityName": "Yordle Snap Trap",
        "description": "Cadena de control sobre objetivos inmovilizados para disparo a la cabeza garantizado",
        "resultingEffect": "HEADSHOT_TRAP_COMBO",
        "intensity": 4
      }
    ],
    "conditionalEffects": [],
    "pokeProfile": {
      "hasLongRangePoke": true,
      "damageType": "PHYSICAL",
      "primaryAbility": "Piltover Peacemaker (Q) y Ace in the Hole (R)",
      "effectiveRange": 1300
    },
    "trueSight": {
      "abilityKey": "W",
      "abilityName": "Yordle Snap Trap / Ace in the Hole",
      "revealsStealth": true,
      "description": "Trampas y fijación de definitiva que revelan con visión verdadera a los enemigos afectados."
    }
  },
  "camille": {
    "championId": "camille",
    "championName": "Camille",
    "profileCompleteness": "EXPLICIT_COMPLETE",
    "appliesStates": [
      {
        "state": "SLOW",
        "source": "ABILITY_W",
        "abilityKey": "W",
        "abilityName": "Tactical Sweep",
        "reliability": "BASIC_ABILITY",
        "areaOfEffect": true,
        "description": "Tactical Sweep (W) ralentiza un 80% durante 2s a los enemigos alcanzados por el cono exterior."
      },
      {
        "state": "STUN",
        "source": "ABILITY_E",
        "abilityKey": "E",
        "abilityName": "Hookshot / Wall Dive",
        "reliability": "BASIC_ABILITY",
        "areaOfEffect": false,
        "description": "Hookshot (E) se lanza desde un muro aturdiendo durante 0.75s al primer campeón impactado."
      }
    ],
    "reactsToStates": [],
    "conditionalEffects": []
  },
  "cassiopeia": {
    "championId": "cassiopeia",
    "championName": "Cassiopeia",
    "profileCompleteness": "EXPLICIT_COMPLETE",
    "appliesStates": [
      {
        "state": "POISON",
        "source": "ABILITY_Q",
        "abilityKey": "Q",
        "abilityName": "Noxious Blast",
        "reliability": "BASIC_ABILITY",
        "areaOfEffect": true,
        "description": "Noxious Blast (Q) envenena a los objetivos en el área durante 3s."
      },
      {
        "state": "GROUND",
        "source": "ABILITY_W",
        "abilityKey": "W",
        "abilityName": "Miasma",
        "reliability": "BASIC_ABILITY",
        "areaOfEffect": true,
        "description": "Miasma (W) aplica anclaje (Ground) impidiendo habilidades de desplazamiento."
      },
      {
        "state": "SLOW",
        "source": "ABILITY_W",
        "abilityKey": "W",
        "abilityName": "Miasma",
        "reliability": "BASIC_ABILITY",
        "areaOfEffect": true,
        "description": "Miasma (W) ralentiza un 40-80% a los enemigos dentro de la nube tóxica."
      },
      {
        "state": "POISON",
        "source": "ABILITY_W",
        "abilityKey": "W",
        "abilityName": "Miasma",
        "reliability": "BASIC_ABILITY",
        "areaOfEffect": true,
        "description": "Miasma (W) envenena continuamente a los objetivos dentro de la zona."
      },
      {
        "state": "STUN",
        "source": "ABILITY_R",
        "abilityKey": "R",
        "abilityName": "Petrifying Gaze",
        "reliability": "ULTIMATE",
        "areaOfEffect": true,
        "description": "Petrifying Gaze (R) aturde durante 2s a los enemigos que miran de frente a Cassiopeia."
      },
      {
        "state": "SLOW",
        "source": "ABILITY_R",
        "abilityKey": "R",
        "abilityName": "Petrifying Gaze",
        "reliability": "ULTIMATE",
        "areaOfEffect": true,
        "description": "Petrifying Gaze (R) ralentiza un 40% durante 2s a los enemigos que miran hacia otro lado."
      }
    ],
    "reactsToStates": [
      {
        "requiredState": "POISON",
        "conditionType": "TARGET_POISONED",
        "source": "ABILITY_E",
        "abilityKey": "E",
        "abilityName": "Twin Fang",
        "description": "Twin Fang amplifica masivamente su daño y reduce su enfriamiento a 0.75s contra objetivos envenenados",
        "resultingEffect": "EMPOWERED_TWIN_FANG",
        "intensity": 4
      }
    ],
    "conditionalEffects": [
      {
        "triggerState": "POISON",
        "source": "ABILITY_E",
        "abilityKey": "E",
        "abilityName": "Twin Fang",
        "baseEffect": "daño mágico base estándar",
        "upgradedEffect": "DAMAGE_AMPLIFICATION",
        "upgradeDescription": "triplica su daño mágico y reduce enfriamiento a 0.75s",
        "reliability": "SPAMMABLE"
      }
    ],
    "antiDash": {
      "abilityKey": "W",
      "abilityName": "Miasma",
      "type": "GROUNDING",
      "blocksDashes": true,
      "blocksBlinks": true,
      "description": "Zona venenosa que aplica anclaje (Grounding), impidiendo el uso de destellos, desplazamientos y embestidas."
    }
  },
  "chogath": {
    "championId": "chogath",
    "championName": "Cho'Gath",
    "profileCompleteness": "EXPLICIT_COMPLETE",
    "appliesStates": [
      {
        "state": "KNOCKUP",
        "source": "ABILITY_Q",
        "abilityKey": "Q",
        "abilityName": "Rupture",
        "reliability": "BASIC_ABILITY",
        "areaOfEffect": false,
        "description": "Rupture (Q) lanza o suspende a los enemigos por el aire."
      },
      {
        "state": "SLOW",
        "source": "ABILITY_Q",
        "abilityKey": "Q",
        "abilityName": "Rupture",
        "reliability": "BASIC_ABILITY",
        "areaOfEffect": false,
        "description": "Rupture (Q) ralentiza el movimiento de los objetivos."
      },
      {
        "state": "SILENCE",
        "source": "ABILITY_W",
        "abilityKey": "W",
        "abilityName": "Feral Scream",
        "reliability": "BASIC_ABILITY",
        "areaOfEffect": true,
        "description": "Feral Scream (W) silencia a los objetivos impidiendo lanzar habilidades."
      },
      {
        "state": "SLOW",
        "source": "ABILITY_E",
        "abilityKey": "E",
        "abilityName": "Vorpal Spikes",
        "reliability": "BASIC_ABILITY",
        "areaOfEffect": false,
        "description": "Vorpal Spikes (E) ralentiza el movimiento de los objetivos."
      }
    ],
    "reactsToStates": [],
    "conditionalEffects": []
  },
  "corki": {
    "championId": "corki",
    "championName": "Corki",
    "profileCompleteness": "EXPLICIT_COMPLETE",
    "appliesStates": [
      {
        "state": "ARMOR_REDUCTION",
        "source": "ABILITY_E",
        "abilityKey": "E",
        "abilityName": "Gatling Gun",
        "reliability": "BASIC_ABILITY",
        "areaOfEffect": true,
        "description": "Gatling Gun (E) reduce la armadura de los objetivos afectados."
      }
    ],
    "reactsToStates": [],
    "conditionalEffects": [],
    "pokeProfile": {
      "hasLongRangePoke": true,
      "damageType": "MAGIC",
      "primaryAbility": "Missile Barrage (R)",
      "effectiveRange": 1300
    }
  },
  "darius": {
    "championId": "darius",
    "championName": "Darius",
    "profileCompleteness": "EXPLICIT_COMPLETE",
    "appliesStates": [
      {
        "state": "BLEED",
        "source": "BASIC_ATTACK",
        "abilityKey": "P",
        "abilityName": "Hemorrhage",
        "reliability": "PERMANENT",
        "areaOfEffect": false,
        "description": "Ataques básicos causan sangrado acumulable al objetivo."
      },
      {
        "state": "SLOW",
        "source": "ABILITY_W",
        "abilityKey": "W",
        "abilityName": "Crippling Strike",
        "reliability": "BASIC_ABILITY",
        "areaOfEffect": false,
        "description": "Crippling Strike (W) ralentiza el movimiento de los objetivos."
      },
      {
        "state": "DISPLACEMENT",
        "source": "ABILITY_E",
        "abilityKey": "E",
        "abilityName": "Apprehend",
        "reliability": "BASIC_ABILITY",
        "areaOfEffect": true,
        "description": "Apprehend (E) desplaza o reposiciona forzadamente a los objetivos."
      }
    ],
    "reactsToStates": [],
    "conditionalEffects": []
  },
  "diana": {
    "championId": "diana",
    "championName": "Diana",
    "profileCompleteness": "EXPLICIT_COMPLETE",
    "appliesStates": [
      {
        "state": "DISPLACEMENT",
        "source": "ABILITY_R",
        "abilityKey": "R",
        "abilityName": "Moonfall",
        "reliability": "ULTIMATE",
        "areaOfEffect": true,
        "description": "Moonfall (R) atrae y desplaza hacia Diana a todos los enemigos cercanos."
      },
      {
        "state": "SLOW",
        "source": "ABILITY_R",
        "abilityKey": "R",
        "abilityName": "Moonfall",
        "reliability": "ULTIMATE",
        "areaOfEffect": true,
        "description": "Moonfall (R) ralentiza un 40-50% durante 2s a los enemigos atraídos."
      }
    ],
    "reactsToStates": [],
    "conditionalEffects": []
  },
  "draven": {
    "championId": "draven",
    "championName": "Draven",
    "profileCompleteness": "EXPLICIT_COMPLETE",
    "appliesStates": [
      {
        "state": "SLOW",
        "source": "ABILITY_E",
        "abilityKey": "E",
        "abilityName": "Stand Aside",
        "reliability": "BASIC_ABILITY",
        "areaOfEffect": false,
        "description": "Stand Aside (E) ralentiza el movimiento de los objetivos."
      }
    ],
    "reactsToStates": [],
    "conditionalEffects": []
  },
  "drmundo": {
    "championId": "drmundo",
    "championName": "Dr. Mundo",
    "profileCompleteness": "EXPLICIT_COMPLETE",
    "appliesStates": [
      {
        "state": "SLOW",
        "source": "ABILITY_Q",
        "abilityKey": "Q",
        "abilityName": "Infected Bonesaw",
        "reliability": "BASIC_ABILITY",
        "areaOfEffect": false,
        "description": "Infected Bonesaw (Q) ralentiza el movimiento de los objetivos."
      }
    ],
    "reactsToStates": [],
    "conditionalEffects": [],
    "ccImmunity": {
      "abilityKey": "P",
      "abilityName": "Goes Where He Pleases",
      "type": "PASSIVE_ABSORPTION",
      "blocksAirborne": true,
      "description": "Inmunidad pasiva que absorbe el primer efecto inmovilizador entrante y suelta un bote químico recuperable."
    }
  },
  "ekko": {
    "championId": "ekko",
    "championName": "Ekko",
    "profileCompleteness": "EXPLICIT_COMPLETE",
    "appliesStates": [
      {
        "state": "SLOW",
        "source": "ABILITY_Q",
        "abilityKey": "Q",
        "abilityName": "Timewinder",
        "reliability": "BASIC_ABILITY",
        "areaOfEffect": false,
        "description": "Timewinder (Q) ralentiza el movimiento de los objetivos."
      },
      {
        "state": "STUN",
        "source": "ABILITY_W",
        "abilityKey": "W",
        "abilityName": "Parallel Convergence",
        "reliability": "BASIC_ABILITY",
        "areaOfEffect": false,
        "description": "Parallel Convergence (W) aturde a los objetivos impactados."
      },
      {
        "state": "SLOW",
        "source": "ABILITY_W",
        "abilityKey": "W",
        "abilityName": "Parallel Convergence",
        "reliability": "BASIC_ABILITY",
        "areaOfEffect": true,
        "description": "Parallel Convergence (W) ralentiza el movimiento de los objetivos."
      }
    ],
    "reactsToStates": [],
    "conditionalEffects": []
  },
  "elise": {
    "championId": "elise",
    "championName": "Elise",
    "profileCompleteness": "EXPLICIT_COMPLETE",
    "appliesStates": [
      {
        "state": "STUN",
        "source": "ABILITY_E",
        "abilityKey": "E",
        "abilityName": "Cocoon / Rappel",
        "reliability": "BASIC_ABILITY",
        "areaOfEffect": false,
        "description": "Cocoon / Rappel (E) aturde a los objetivos impactados."
      }
    ],
    "invulnerability": {
      "abilityKey": "E",
      "abilityName": "Rappel",
      "type": "UNTARGETABLE",
      "durationSeconds": 2,
      "description": "Se eleva hacia las telarañas volviéndose inalcanzable durante hasta 2s antes de descender."
    },
    "tankBusting": {
      "abilityKey": "Q",
      "abilityName": "Neurotoxin / Venomous Bite",
      "mechanism": "PERCENT_MAX_HP_DAMAGE",
      "damageType": "MAGIC",
      "isPercentage": true,
      "amountPercent": 8,
      "description": "Daño mágico por vida actual (humana) y daño mágico por vida faltante (arácnida)."
    },
    "reactsToStates": [],
    "conditionalEffects": []
  },
  "evelynn": {
    "championId": "evelynn",
    "championName": "Evelynn",
    "profileCompleteness": "EXPLICIT_COMPLETE",
    "appliesStates": [
      {
        "state": "CHARM",
        "source": "ABILITY_W",
        "abilityKey": "W",
        "abilityName": "Allure",
        "reliability": "BASIC_ABILITY",
        "areaOfEffect": false,
        "description": "Allure (W) embelesa al objetivo durante 1.25-2.25s si se detona la marca completa de 2.5s."
      },
      {
        "state": "MR_REDUCTION",
        "source": "ABILITY_W",
        "abilityKey": "W",
        "abilityName": "Allure",
        "reliability": "BASIC_ABILITY",
        "areaOfEffect": false,
        "description": "Allure (W) reduce la resistencia mágica del objetivo un 35-45% al embelesarlo."
      },
      {
        "state": "SLOW",
        "source": "ABILITY_W",
        "abilityKey": "W",
        "abilityName": "Allure",
        "reliability": "BASIC_ABILITY",
        "areaOfEffect": false,
        "description": "Allure (W) ralentiza un 65% si la marca se detona anticipadamente antes de completar el embelesamiento."
      }
    ],
    "reactsToStates": [],
    "conditionalEffects": []
  },
  "ezreal": {
    "championId": "ezreal",
    "championName": "Ezreal",
    "profileCompleteness": "EXPLICIT_COMPLETE",
    "appliesStates": [
      {
        "state": "MARK",
        "source": "ABILITY_W",
        "abilityKey": "W",
        "abilityName": "Essence Flux",
        "reliability": "BASIC_ABILITY",
        "areaOfEffect": false,
        "conditionality": "HIT_CONDITION",
        "description": "Essence Flux (W) adhiere un orbe que marca a campeones o estructuras para detonar daño mágico adicional al impactar con ataque o habilidad."
      }
    ],
    "reactsToStates": [],
    "conditionalEffects": []
  },
  "fiddlesticks": {
    "championId": "fiddlesticks",
    "championName": "Fiddlesticks",
    "profileCompleteness": "EXPLICIT_COMPLETE",
    "appliesStates": [
      {
        "state": "FEAR",
        "source": "ABILITY_Q",
        "abilityKey": "Q",
        "abilityName": "Terrify",
        "reliability": "BASIC_ABILITY",
        "areaOfEffect": false,
        "description": "Terrify (Q) aterroriza (FEAR) al objetivo durante 1.25-2.25s."
      },
      {
        "state": "SILENCE",
        "source": "ABILITY_E",
        "abilityKey": "E",
        "abilityName": "Reap",
        "reliability": "BASIC_ABILITY",
        "areaOfEffect": true,
        "description": "Reap (E) silencia a los objetivos en el centro de la guadaña."
      },
      {
        "state": "SLOW",
        "source": "ABILITY_E",
        "abilityKey": "E",
        "abilityName": "Reap",
        "reliability": "BASIC_ABILITY",
        "areaOfEffect": true,
        "description": "Reap (E) ralentiza a los enemigos impactados."
      }
    ],
    "reactsToStates": [],
    "conditionalEffects": [],
    "channeledSpell": {
      "abilityKey": "W",
      "abilityName": "Bountiful Harvest",
      "isUltimate": false,
      "canBeInterruptedBySilence": true,
      "description": "Canalización de drenaje de vida sobre todos los enemigos cercanos."
    }
  },
  "fiora": {
    "championId": "fiora",
    "championName": "Fiora",
    "profileCompleteness": "EXPLICIT_COMPLETE",
    "appliesStates": [
      {
        "state": "SLOW",
        "source": "ABILITY_W",
        "abilityKey": "W",
        "abilityName": "Riposte",
        "reliability": "BASIC_ABILITY",
        "areaOfEffect": false,
        "description": "Riposte (W) ralentiza un 50% el movimiento y la velocidad de ataque del primer campeón impactado."
      },
      {
        "state": "STUN",
        "source": "ABILITY_W",
        "abilityKey": "W",
        "abilityName": "Riposte",
        "reliability": "CONDITIONAL",
        "areaOfEffect": false,
        "description": "Riposte (W) aturde al objetivo si Fiora para un efecto de inmovilización enemigo durante la guardia."
      }
    ],
    "reactsToStates": [],
    "conditionalEffects": [],
    "ccImmunity": {
      "abilityKey": "W",
      "abilityName": "Riposte",
      "type": "SPELL_PARRY",
      "blocksAirborne": true,
      "description": "Parada total de todo daño y control de masas durante 0.75s, respondiendo con un aturdimiento si neutraliza un CC duro."
    },
    "tankBusting": {
      "abilityKey": "P",
      "abilityName": "Duelist's Dance",
      "mechanism": "PERCENT_MAX_HP_DAMAGE",
      "damageType": "TRUE",
      "isPercentage": true,
      "amountPercent": 15,
      "description": "Golpear puntos vitales inflige daño verdadero porcentual de vida máxima que elude por completo las defensas."
    }
  },
  "fizz": {
    "championId": "fizz",
    "championName": "Fizz",
    "profileCompleteness": "EXPLICIT_COMPLETE",
    "appliesStates": [
      {
        "state": "KNOCKUP",
        "source": "ABILITY_R",
        "abilityKey": "R",
        "abilityName": "Chum the Waters",
        "reliability": "ULTIMATE",
        "areaOfEffect": true,
        "description": "Chum the Waters (R) lanza o suspende a los enemigos por el aire."
      },
      {
        "state": "SLOW",
        "source": "ABILITY_R",
        "abilityKey": "R",
        "abilityName": "Chum the Waters",
        "reliability": "ULTIMATE",
        "areaOfEffect": true,
        "description": "Chum the Waters (R) ralentiza el movimiento de los objetivos."
      }
    ],
    "reactsToStates": [],
    "conditionalEffects": [],
    "invulnerability": {
      "abilityKey": "E",
      "abilityName": "Playful / Trickster",
      "type": "UNTARGETABLE",
      "durationSeconds": 0.75,
      "description": "Salta sobre su tridente alcanzando estado inobjetable y esquivando habilidades y ráfagas letales."
    }
  },
  "galio": {
    "championId": "galio",
    "championName": "Galio",
    "profileCompleteness": "EXPLICIT_COMPLETE",
    "appliesStates": [
      {
        "state": "KNOCKUP",
        "source": "ABILITY_E",
        "abilityKey": "E",
        "abilityName": "Justice Punch",
        "reliability": "BASIC_ABILITY",
        "areaOfEffect": false,
        "description": "Justice Punch (E) lanza o suspende a los enemigos por el aire."
      },
      {
        "state": "KNOCKUP",
        "source": "ABILITY_R",
        "abilityKey": "R",
        "abilityName": "Hero's Entrance",
        "reliability": "ULTIMATE",
        "areaOfEffect": true,
        "description": "Hero's Entrance (R) lanza o suspende a los enemigos por el aire."
      }
    ],
    "reactsToStates": [],
    "conditionalEffects": []
  },
  "gangplank": {
    "championId": "gangplank",
    "championName": "Gangplank",
    "profileCompleteness": "EXPLICIT_COMPLETE",
    "appliesStates": [
      {
        "state": "SLOW",
        "source": "ABILITY_E",
        "abilityKey": "E",
        "abilityName": "Powder Keg",
        "reliability": "BASIC_ABILITY",
        "areaOfEffect": true,
        "description": "Powder Keg (E) ralentiza el movimiento de los objetivos."
      },
      {
        "state": "SLOW",
        "source": "ABILITY_R",
        "abilityKey": "R",
        "abilityName": "Cannon Barrage",
        "reliability": "ULTIMATE",
        "areaOfEffect": true,
        "description": "Cannon Barrage (R) ralentiza el movimiento de los objetivos."
      }
    ],
    "reactsToStates": [],
    "conditionalEffects": [],
    "ccImmunity": {
      "abilityKey": "W",
      "abilityName": "Remove Scurvy",
      "type": "CLEANSE",
      "blocksAirborne": false,
      "description": "Consume cítricos para purificar instantáneamente todo efecto de control de masas y restaurar una porción de vida."
    }
  },
  "garen": {
    "championId": "garen",
    "championName": "Garen",
    "profileCompleteness": "EXPLICIT_COMPLETE",
    "appliesStates": [
      {
        "state": "SILENCE",
        "source": "ABILITY_Q",
        "abilityKey": "Q",
        "abilityName": "Decisive Strike",
        "reliability": "BASIC_ABILITY",
        "areaOfEffect": false,
        "description": "Decisive Strike (Q) silencia a los objetivos impidiendo lanzar habilidades."
      }
    ],
    "reactsToStates": [],
    "conditionalEffects": []
  },
  "gnar": {
    "championId": "gnar",
    "championName": "Gnar",
    "profileCompleteness": "EXPLICIT_COMPLETE",
    "appliesStates": [
      {
        "state": "SLOW",
        "source": "ABILITY_Q",
        "abilityKey": "Q",
        "abilityName": "Boomerang Throw / Boulder Toss",
        "reliability": "BASIC_ABILITY",
        "areaOfEffect": true,
        "description": "Lanza un búmeran o peñasco que ralentiza a los enemigos impactados."
      },
      {
        "state": "STUN",
        "source": "ABILITY_W",
        "abilityKey": "W",
        "abilityName": "Wallop",
        "reliability": "BASIC_ABILITY",
        "areaOfEffect": true,
        "description": "Wallop (Mega W) golpea el suelo aturdiendo durante 1.25s a los enemigos en el área."
      },
      {
        "state": "DISPLACEMENT",
        "source": "ABILITY_R",
        "abilityKey": "R",
        "abilityName": "GNAR!",
        "reliability": "ULTIMATE",
        "areaOfEffect": true,
        "description": "GNAR! (Mega R) arroja y desplaza a todos los enemigos cercanos en una dirección."
      }
    ],
    "tankBusting": {
      "abilityKey": "W",
      "abilityName": "Hyper",
      "mechanism": "PERCENT_MAX_HP_DAMAGE",
      "damageType": "MAGIC",
      "isPercentage": true,
      "amountPercent": 6,
      "description": "Cada tercer impacto consecutivo en Mini Gnar inflige daño mágico porcentual por vida máxima."
    },
    "reactsToStates": [
      {
        "requiredState": "DISPLACEMENT",
        "conditionType": "ALLY_CREATES_TERRAIN",
        "source": "ABILITY_R",
        "abilityKey": "R",
        "abilityName": "GNAR!",
        "description": "Estampa a enemigos contra terreno artificial generado por aliados para aturdimiento masivo",
        "resultingEffect": "WALL_STUN",
        "intensity": 4
      }
    ],
    "conditionalEffects": [],
    "terrainExploiter": {
      "abilityKey": "R",
      "abilityName": "GNAR!",
      "description": "Arroja a todos los enemigos cercanos en una dirección, aturdiéndolos si chocan contra terreno."
    }
  },
  "gragas": {
    "championId": "gragas",
    "championName": "Gragas",
    "profileCompleteness": "EXPLICIT_COMPLETE",
    "appliesStates": [
      {
        "state": "SLOW",
        "source": "ABILITY_Q",
        "abilityKey": "Q",
        "abilityName": "Barrel Roll",
        "reliability": "BASIC_ABILITY",
        "areaOfEffect": true,
        "description": "Barrel Roll (Q) ralentiza el movimiento de los objetivos."
      },
      {
        "state": "STUN",
        "source": "ABILITY_E",
        "abilityKey": "E",
        "abilityName": "Body Slam",
        "reliability": "BASIC_ABILITY",
        "areaOfEffect": false,
        "description": "Body Slam (E) aturde a los objetivos impactados."
      },
      {
        "state": "DISPLACEMENT",
        "source": "ABILITY_R",
        "abilityKey": "R",
        "abilityName": "Explosive Cask",
        "reliability": "ULTIMATE",
        "areaOfEffect": true,
        "description": "Explosive Cask (R) desplaza o reposiciona forzadamente a los objetivos."
      }
    ],
    "reactsToStates": [],
    "conditionalEffects": []
  },
  "graves": {
    "championId": "graves",
    "championName": "Graves",
    "profileCompleteness": "EXPLICIT_COMPLETE",
    "appliesStates": [
      {
        "state": "SLOW",
        "source": "ABILITY_W",
        "abilityKey": "W",
        "abilityName": "Smoke Screen",
        "reliability": "BASIC_ABILITY",
        "areaOfEffect": true,
        "description": "Smoke Screen (W) reduce la visión y ralentiza un 50% a los enemigos dentro de la nube de humo."
      }
    ],
    "reactsToStates": [],
    "conditionalEffects": []
  },
  "gwen": {
    "championId": "gwen",
    "championName": "Gwen",
    "profileCompleteness": "EXPLICIT_COMPLETE",
    "appliesStates": [
      {
        "state": "SLOW",
        "source": "ABILITY_R",
        "abilityKey": "R",
        "abilityName": "Needlework",
        "reliability": "ULTIMATE",
        "areaOfEffect": true,
        "description": "Needlework (R) ralentiza el movimiento de los objetivos."
      }
    ],
    "reactsToStates": [],
    "conditionalEffects": [],
    "tankBusting": {
      "abilityKey": "P",
      "abilityName": "A Thousand Cuts",
      "mechanism": "TANK_BUSTING",
      "damageType": "MIXED",
      "isPercentage": true,
      "amountPercent": 6,
      "description": "Tijeretazos continuos de daño mágico porcentual por vida máxima con conversión parcial a daño verdadero central en Snip Snip."
    }
  },
  "hecarim": {
    "championId": "hecarim",
    "championName": "Hecarim",
    "profileCompleteness": "EXPLICIT_COMPLETE",
    "appliesStates": [
      {
        "state": "DISPLACEMENT",
        "source": "ABILITY_E",
        "abilityKey": "E",
        "abilityName": "Devastating Charge",
        "reliability": "BASIC_ABILITY",
        "areaOfEffect": false,
        "description": "Devastating Charge (E) empuja y desplaza hacia atrás al objetivo con un ataque veloz."
      },
      {
        "state": "FEAR",
        "source": "ABILITY_R",
        "abilityKey": "R",
        "abilityName": "Onslaught of Shadows",
        "reliability": "ULTIMATE",
        "areaOfEffect": true,
        "description": "Onslaught of Shadows (R) aterroriza (FEAR) a los enemigos alcanzados por los jinetes espectrales."
      }
    ],
    "reactsToStates": [],
    "conditionalEffects": []
  },
  "heimerdinger": {
    "championId": "heimerdinger",
    "championName": "Heimerdinger",
    "profileCompleteness": "EXPLICIT_COMPLETE",
    "appliesStates": [
      {
        "state": "STUN",
        "source": "ABILITY_E",
        "abilityKey": "E",
        "abilityName": "CH-2 Electron Storm Grenade",
        "reliability": "BASIC_ABILITY",
        "areaOfEffect": false,
        "description": "CH-2 Electron Storm Grenade (E) aturde a los objetivos impactados."
      },
      {
        "state": "SLOW",
        "source": "ABILITY_E",
        "abilityKey": "E",
        "abilityName": "CH-2 Electron Storm Grenade",
        "reliability": "BASIC_ABILITY",
        "areaOfEffect": false,
        "description": "CH-2 Electron Storm Grenade (E) ralentiza el movimiento de los objetivos."
      }
    ],
    "reactsToStates": [],
    "conditionalEffects": []
  },
  "hwei": {
    "championId": "hwei",
    "championName": "Hwei",
    "profileCompleteness": "EXPLICIT_COMPLETE",
    "appliesStates": [
      {
        "state": "FEAR",
        "source": "ABILITY_E",
        "abilityKey": "E",
        "abilityName": "Subject: Torment (Grim Visage EQ)",
        "reliability": "BASIC_ABILITY",
        "areaOfEffect": false,
        "description": "Grim Visage (EQ) dispara un rostro espeluznante que aterroriza (FEAR) al primer enemigo alcanzado."
      },
      {
        "state": "ROOT",
        "source": "ABILITY_E",
        "abilityKey": "E",
        "abilityName": "Subject: Torment (Gaze of the Abyss EW)",
        "reliability": "BASIC_ABILITY",
        "areaOfEffect": true,
        "description": "Gaze of the Abyss (EW) crea un ojo que vigila un área e inmoviliza (ROOT) al enemigo fijado."
      },
      {
        "state": "DISPLACEMENT",
        "source": "ABILITY_E",
        "abilityKey": "E",
        "abilityName": "Subject: Torment (Crushing Maw EE)",
        "reliability": "BASIC_ABILITY",
        "areaOfEffect": true,
        "description": "Crushing Maw (EE) aplasta a los enemigos y los arrastra (DISPLACEMENT) hacia el centro."
      },
      {
        "state": "SLOW",
        "source": "ABILITY_R",
        "abilityKey": "R",
        "abilityName": "Spiraling Despair",
        "reliability": "ULTIMATE",
        "areaOfEffect": true,
        "description": "Spiraling Despair (R) ralentiza el movimiento de los objetivos."
      }
    ],
    "reactsToStates": [],
    "conditionalEffects": []
  },
  "illaoi": {
    "championId": "illaoi",
    "championName": "Illaoi",
    "profileCompleteness": "EXPLICIT_COMPLETE",
    "appliesStates": [
      {
        "state": "SLOW",
        "source": "ABILITY_E",
        "abilityKey": "E",
        "abilityName": "Test of Spirit",
        "reliability": "BASIC_ABILITY",
        "areaOfEffect": false,
        "description": "Test of Spirit (E) ralentiza un 80% durante 1.5s al objetivo convertido en recipiente."
      }
    ],
    "reactsToStates": [],
    "conditionalEffects": []
  },
  "irelia": {
    "championId": "irelia",
    "championName": "Irelia",
    "profileCompleteness": "EXPLICIT_COMPLETE",
    "appliesStates": [
      {
        "state": "STUN",
        "source": "ABILITY_E",
        "abilityKey": "E",
        "abilityName": "Flawless Duet",
        "reliability": "BASIC_ABILITY",
        "areaOfEffect": false,
        "description": "Flawless Duet (E) aturde a los objetivos impactados."
      },
      {
        "state": "SLOW",
        "source": "ABILITY_R",
        "abilityKey": "R",
        "abilityName": "Vanguard's Edge",
        "reliability": "ULTIMATE",
        "areaOfEffect": true,
        "description": "Vanguard's Edge (R) ralentiza el movimiento de los objetivos."
      }
    ],
    "reactsToStates": [],
    "conditionalEffects": []
  },
  "ivern": {
    "championId": "ivern",
    "championName": "Ivern",
    "profileCompleteness": "EXPLICIT_COMPLETE",
    "appliesStates": [
      {
        "state": "ROOT",
        "source": "ABILITY_Q",
        "abilityKey": "Q",
        "abilityName": "Rootcaller",
        "reliability": "BASIC_ABILITY",
        "areaOfEffect": false,
        "description": "Rootcaller (Q) inmoviliza a los objetivos impidiendo su movimiento."
      },
      {
        "state": "SLOW",
        "source": "ABILITY_E",
        "abilityKey": "E",
        "abilityName": "Triggerseed",
        "reliability": "BASIC_ABILITY",
        "areaOfEffect": true,
        "description": "Triggerseed (E) ralentiza el movimiento de los objetivos."
      }
    ],
    "reactsToStates": [],
    "conditionalEffects": [],
    "createsBrush": true
  },
  "janna": {
    "championId": "janna",
    "championName": "Janna",
    "profileCompleteness": "EXPLICIT_COMPLETE",
    "appliesStates": [
      {
        "state": "KNOCKUP",
        "source": "ABILITY_Q",
        "abilityKey": "Q",
        "abilityName": "Howling Gale",
        "reliability": "BASIC_ABILITY",
        "areaOfEffect": true,
        "description": "Howling Gale (Q) lanza o suspende a los enemigos por el aire."
      },
      {
        "state": "DISPLACEMENT",
        "source": "ABILITY_Q",
        "abilityKey": "Q",
        "abilityName": "Howling Gale",
        "reliability": "BASIC_ABILITY",
        "areaOfEffect": true,
        "description": "Howling Gale (Q) desplaza o reposiciona forzadamente a los objetivos."
      },
      {
        "state": "SLOW",
        "source": "ABILITY_W",
        "abilityKey": "W",
        "abilityName": "Zephyr",
        "reliability": "BASIC_ABILITY",
        "areaOfEffect": false,
        "description": "Zephyr (W) ralentiza el movimiento de los objetivos."
      },
      {
        "state": "DISPLACEMENT",
        "source": "ABILITY_R",
        "abilityKey": "R",
        "abilityName": "Monsoon",
        "reliability": "ULTIMATE",
        "areaOfEffect": true,
        "description": "Monsoon (R) desplaza o reposiciona forzadamente a los objetivos."
      }
    ],
    "reactsToStates": [],
    "conditionalEffects": []
  },
  "jarvaniv": {
    "championId": "jarvaniv",
    "championName": "Jarvan IV",
    "profileCompleteness": "EXPLICIT_COMPLETE",
    "appliesStates": [
      {
        "state": "KNOCKUP",
        "source": "ABILITY_Q",
        "abilityKey": "Q",
        "abilityName": "Dragon Strike",
        "reliability": "BASIC_ABILITY",
        "areaOfEffect": true,
        "description": "Dragon Strike (Q) lanza o suspende a los enemigos por el aire."
      },
      {
        "state": "SLOW",
        "source": "ABILITY_W",
        "abilityKey": "W",
        "abilityName": "Golden Aegis",
        "reliability": "BASIC_ABILITY",
        "areaOfEffect": true,
        "description": "Golden Aegis (W) ralentiza el movimiento de los objetivos."
      }
    ],
    "reactsToStates": [],
    "conditionalEffects": [],
    "terrainCreator": {
      "abilityKey": "R",
      "abilityName": "Cataclysm",
      "description": "Cráter circular de terreno infranqueable que aprisiona a objetivos sin movilidad."
    }
  },
  "jax": {
    "championId": "jax",
    "championName": "Jax",
    "profileCompleteness": "EXPLICIT_COMPLETE",
    "appliesStates": [
      {
        "state": "STUN",
        "source": "ABILITY_E",
        "abilityKey": "E",
        "abilityName": "Counter Strike",
        "reliability": "BASIC_ABILITY",
        "areaOfEffect": false,
        "description": "Counter Strike (E) aturde a los objetivos impactados."
      }
    ],
    "reactsToStates": [],
    "conditionalEffects": [],
    "antiAttack": {
      "abilityKey": "E",
      "abilityName": "Counter Strike",
      "type": "DODGE",
      "durationSeconds": 2,
      "description": "Entra en postura defensiva esquivando todos los ataques básicos entrantes y reduciendo un 25% el daño de habilidades de área."
    }
  },
  "jayce": {
    "championId": "jayce",
    "championName": "Jayce",
    "profileCompleteness": "EXPLICIT_COMPLETE",
    "appliesStates": [
      {
        "state": "SLOW",
        "source": "ABILITY_Q",
        "abilityKey": "Q",
        "abilityName": "To the Skies! / Shock Blast",
        "reliability": "BASIC_ABILITY",
        "areaOfEffect": true,
        "description": "To the Skies! / Shock Blast (Q) ralentiza el movimiento de los objetivos."
      },
      {
        "state": "DISPLACEMENT",
        "source": "ABILITY_E",
        "abilityKey": "E",
        "abilityName": "Thundering Blow / Acceleration Gate",
        "reliability": "BASIC_ABILITY",
        "areaOfEffect": false,
        "description": "Thundering Blow / Acceleration Gate (E) desplaza o reposiciona forzadamente a los objetivos."
      }
    ],
    "tankBusting": {
      "abilityKey": "E",
      "abilityName": "Thundering Blow",
      "mechanism": "PERCENT_MAX_HP_DAMAGE",
      "damageType": "MAGIC",
      "isPercentage": true,
      "amountPercent": 8,
      "description": "Thundering Blow en forma de martillo inflige un 8-22% de la vida máxima del objetivo como daño mágico."
    },
    "reactsToStates": [],
    "conditionalEffects": [],
    "pokeProfile": {
      "hasLongRangePoke": true,
      "damageType": "PHYSICAL",
      "primaryAbility": "Shock Blast acelerado (Q+E)",
      "effectiveRange": 1600
    },
    "speedGate": {
      "abilityKey": "E",
      "abilityName": "Acceleration Gate",
      "description": "Portal de aceleración que otorga velocidad de movimiento a aliados y acelera proyectiles de hostigamiento."
    }
  },
  "jhin": {
    "championId": "jhin",
    "championName": "Jhin",
    "profileCompleteness": "EXPLICIT_COMPLETE",
    "appliesStates": [
      {
        "state": "ROOT",
        "source": "ABILITY_W",
        "abilityKey": "W",
        "abilityName": "Deadly Flourish",
        "reliability": "BASIC_ABILITY",
        "areaOfEffect": false,
        "description": "Deadly Flourish (W) inmoviliza a los objetivos impidiendo su movimiento."
      },
      {
        "state": "SLOW",
        "source": "ABILITY_E",
        "abilityKey": "E",
        "abilityName": "Captive Audience",
        "reliability": "BASIC_ABILITY",
        "areaOfEffect": true,
        "description": "Captive Audience (E) ralentiza el movimiento de los objetivos."
      },
      {
        "state": "SLOW",
        "source": "ABILITY_R",
        "abilityKey": "R",
        "abilityName": "Curtain Call",
        "reliability": "ULTIMATE",
        "areaOfEffect": true,
        "description": "Curtain Call (R) ralentiza el movimiento de los objetivos."
      }
    ],
    "reactsToStates": [],
    "conditionalEffects": [],
    "channeledSpell": {
      "abilityKey": "R",
      "abilityName": "Curtain's Call",
      "isUltimate": true,
      "canBeInterruptedBySilence": true,
      "description": "Canalización de francotirador de 4 disparos de largo alcance."
    }
  },
  "jinx": {
    "championId": "jinx",
    "championName": "Jinx",
    "profileCompleteness": "EXPLICIT_COMPLETE",
    "appliesStates": [
      {
        "state": "SLOW",
        "source": "ABILITY_W",
        "abilityKey": "W",
        "abilityName": "Zap!",
        "reliability": "BASIC_ABILITY",
        "areaOfEffect": false,
        "description": "Zap! (W) ralentiza el movimiento de los objetivos."
      },
      {
        "state": "ROOT",
        "source": "ABILITY_E",
        "abilityKey": "E",
        "abilityName": "Flame Chompers!",
        "reliability": "BASIC_ABILITY",
        "areaOfEffect": true,
        "description": "Flame Chompers! (E) inmoviliza a los objetivos impidiendo su movimiento."
      }
    ],
    "grantsBonusRange": true,
    "reactsToStates": [],
    "conditionalEffects": []
  },
  "kaisa": {
    "championId": "kaisa",
    "championName": "Kai'Sa",
    "profileCompleteness": "EXPLICIT_COMPLETE",
    "appliesStates": [
      {
        "state": "MARK",
        "source": "PASSIVE",
        "abilityKey": "P",
        "abilityName": "Caustic Wounds",
        "reliability": "ON_HIT",
        "areaOfEffect": false,
        "conditionality": "HIT_CONDITION",
        "description": "Caustic Wounds (P) aplica acumulaciones de Plasma que detonan a 5 cargas infligiendo daño mágico según vida faltante."
      },
      {
        "state": "STEALTH",
        "source": "ABILITY_E",
        "abilityKey": "E",
        "abilityName": "Supercharge (Evolucionada)",
        "reliability": "CONDITIONAL",
        "areaOfEffect": false,
        "conditionality": "TRANSFORMATION_DEPENDENCE",
        "description": "Supercharge (E) otorga invisibilidad breve al evolucionar con velocidad de ataque."
      }
    ],
    "reactsToStates": [
      {
        "requiredState": "IMMOBILIZED",
        "conditionType": "TARGET_IMMOBILIZED",
        "source": "PASSIVE",
        "abilityKey": "P",
        "abilityName": "Caustic Wounds",
        "description": "Los efectos inmovilizadores de campeones aliados aplican acumulaciones automáticas de plasma",
        "resultingEffect": "PLASMA_STACK_BURST",
        "intensity": 4
      }
    ],
    "conditionalEffects": [],
    "pokeProfile": {
      "hasLongRangePoke": true,
      "damageType": "MAGIC",
      "primaryAbility": "Void Seeker (W)",
      "effectiveRange": 2500
    }
  },
  "kalista": {
    "championId": "kalista",
    "championName": "Kalista",
    "profileCompleteness": "EXPLICIT_COMPLETE",
    "appliesStates": [
      {
        "state": "SLOW",
        "source": "ABILITY_E",
        "abilityKey": "E",
        "abilityName": "Rend",
        "reliability": "BASIC_ABILITY",
        "areaOfEffect": false,
        "description": "Rend (E) ralentiza el movimiento de los objetivos."
      },
      {
        "state": "DISPLACEMENT",
        "source": "ABILITY_R",
        "abilityKey": "R",
        "abilityName": "Fate's Call",
        "reliability": "ULTIMATE",
        "areaOfEffect": false,
        "description": "Fate's Call (R) desplaza o reposiciona forzadamente a los objetivos."
      }
    ],
    "reactsToStates": [],
    "conditionalEffects": []
  },
  "karma": {
    "championId": "karma",
    "championName": "Karma",
    "profileCompleteness": "EXPLICIT_COMPLETE",
    "appliesStates": [
      {
        "state": "ROOT",
        "source": "ABILITY_W",
        "abilityKey": "W",
        "abilityName": "Focused Resolve",
        "reliability": "BASIC_ABILITY",
        "areaOfEffect": false,
        "description": "Focused Resolve (W) inmoviliza a los objetivos impidiendo su movimiento."
      }
    ],
    "reactsToStates": [],
    "conditionalEffects": [],
    "speedGate": {
      "abilityKey": "E",
      "abilityName": "Defiance (Mantra E)",
      "description": "Otorga velocidad de movimiento y escudos masivos a todos los aliados cercanos."
    },
    "trueSight": {
      "abilityKey": "W",
      "abilityName": "Focused Resolve",
      "revealsStealth": true,
      "description": "Enlace místico que otorga visión verdadera continua del enemigo durante toda la duración de la atadura."
    }
  },
  "karthus": {
    "championId": "karthus",
    "championName": "Karthus",
    "profileCompleteness": "EXPLICIT_COMPLETE",
    "appliesStates": [
      {
        "state": "SLOW",
        "source": "ABILITY_W",
        "abilityKey": "W",
        "abilityName": "Wall of Pain",
        "reliability": "BASIC_ABILITY",
        "areaOfEffect": true,
        "description": "Wall of Pain (W) ralentiza un 40-80% a los enemigos que cruzan el muro durante 5s."
      },
      {
        "state": "MR_REDUCTION",
        "source": "ABILITY_W",
        "abilityKey": "W",
        "abilityName": "Wall of Pain",
        "reliability": "BASIC_ABILITY",
        "areaOfEffect": true,
        "description": "Wall of Pain (W) reduce la resistencia mágica un 15% a los objetivos que cruzan la pantalla."
      }
    ],
    "reactsToStates": [],
    "conditionalEffects": [],
    "abilityDeliveries": [
      {
        "abilityKey": "Q",
        "abilityName": "Lay Waste",
        "deliveryType": "AREA",
        "isBlockableByProjectileWall": false,
        "description": "Detonación en área circular sobre el terreno, no interceptable por muros de proyectiles."
      },
      {
        "abilityKey": "W",
        "abilityName": "Wall of Pain",
        "deliveryType": "AREA",
        "isBlockableByProjectileWall": false,
        "description": "Muro etéreo posicionado en el terreno, no interceptable."
      },
      {
        "abilityKey": "E",
        "abilityName": "Defile",
        "deliveryType": "AREA",
        "isBlockableByProjectileWall": false,
        "description": "Aura de daño mágico en área circundante, no interceptable."
      },
      {
        "abilityKey": "R",
        "abilityName": "Requiem",
        "deliveryType": "CHANNEL",
        "isBlockableByProjectileWall": false,
        "description": "Canalización global directa sobre todos los objetivos, no interceptable."
      }
    ],
    "channeledSpell": {
      "abilityKey": "R",
      "abilityName": "Requiem",
      "isUltimate": true,
      "canBeInterruptedBySilence": true,
      "description": "Canalización de 3 segundos que inflige daño masivo a todos los campeones enemigos vivos."
    }
  },
  "kassadin": {
    "championId": "kassadin",
    "championName": "Kassadin",
    "profileCompleteness": "EXPLICIT_COMPLETE",
    "appliesStates": [
      {
        "state": "SILENCE",
        "source": "ABILITY_Q",
        "abilityKey": "Q",
        "abilityName": "Null Sphere",
        "reliability": "BASIC_ABILITY",
        "areaOfEffect": false,
        "description": "Null Sphere (Q) dispara un orbe de energía que inflige daño mágico e interrumpe canalizaciones hostiles (SILENCE breve/interrupt)."
      },
      {
        "state": "SLOW",
        "source": "ABILITY_E",
        "abilityKey": "E",
        "abilityName": "Force Pulse",
        "reliability": "BASIC_ABILITY",
        "areaOfEffect": true,
        "description": "Force Pulse (E) ralentiza el movimiento de los objetivos."
      }
    ],
    "reactsToStates": [],
    "conditionalEffects": []
  },
  "katarina": {
    "championId": "katarina",
    "championName": "Katarina",
    "profileCompleteness": "EXPLICIT_COMPLETE",
    "appliesStates": [
      {
        "state": "ANTI_HEAL",
        "source": "ABILITY_R",
        "abilityKey": "R",
        "abilityName": "Death Lotus",
        "reliability": "ULTIMATE",
        "areaOfEffect": true,
        "conditionality": "ULTIMATE_DEPENDENCE",
        "description": "Death Lotus (R) aplica Heridas Graves (reducción de curación) sobre los objetivos alcanzados por las dagas."
      }
    ],
    "reactsToStates": [],
    "conditionalEffects": [],
    "channeledSpell": {
      "abilityKey": "R",
      "abilityName": "Death Lotus",
      "isUltimate": true,
      "canBeInterruptedBySilence": true,
      "description": "Canalización de dagas giratorias de daño masivo en área."
    }
  },
  "kayle": {
    "championId": "kayle",
    "championName": "Kayle",
    "profileCompleteness": "EXPLICIT_COMPLETE",
    "appliesStates": [
      {
        "state": "SLOW",
        "source": "ABILITY_Q",
        "abilityKey": "Q",
        "abilityName": "Radiant Blast",
        "reliability": "BASIC_ABILITY",
        "areaOfEffect": true,
        "description": "Radiant Blast (Q) ralentiza el movimiento de los objetivos."
      }
    ],
    "reactsToStates": [],
    "conditionalEffects": [],
    "invulnerability": {
      "abilityKey": "R",
      "abilityName": "Divine Judgment",
      "type": "DAMAGE_IMMUNITY",
      "durationSeconds": 3,
      "description": "Otorga invulnerabilidad total a todo daño a sí misma o a un aliado durante varios segundos."
    },
    "resistanceShred": {
      "abilityKey": "Q",
      "abilityName": "Radiant Blast",
      "type": "TOTAL_RESISTANCE_REDUCTION",
      "shredType": "TOTAL_RESISTANCE_REDUCTION",
      "isPercentage": true,
      "amountPercent": 15,
      "description": "Ráfaga de luz que reduce un 15% tanto la armadura como la resistencia mágica del objetivo."
    }
  },
  "kayn": {
    "championId": "kayn",
    "championName": "Kayn",
    "profileCompleteness": "EXPLICIT_COMPLETE",
    "appliesStates": [
      {
        "state": "KNOCKUP",
        "source": "ABILITY_W",
        "abilityKey": "W",
        "abilityName": "Blade's Reach (Rhaast)",
        "reliability": "BASIC_ABILITY",
        "areaOfEffect": true,
        "description": "Blade's Reach (W - Forma Darkin/Rhaast) derriba por el aire (KNOCKUP) a los enemigos impactados durante 1 segundo."
      },
      {
        "state": "SLOW",
        "source": "ABILITY_W",
        "abilityKey": "W",
        "abilityName": "Blade's Reach",
        "reliability": "BASIC_ABILITY",
        "areaOfEffect": true,
        "description": "Blade's Reach (W) ralentiza el movimiento de los objetivos."
      }
    ],
    "invulnerability": {
      "abilityKey": "R",
      "abilityName": "Umbral Trespass",
      "type": "UNTARGETABLE",
      "durationSeconds": 2.5,
      "description": "Infesta el cuerpo de un campeón enemigo volviéndose inalcanzable durante hasta 2.5s antes de emerger infligiendo daño masivo."
    },
    "tankBusting": {
      "abilityKey": "Q",
      "abilityName": "Reaping Slash / Umbral Trespass (Rhaast)",
      "mechanism": "PERCENT_MAX_HP_DAMAGE",
      "damageType": "PHYSICAL",
      "isPercentage": true,
      "amountPercent": 5,
      "description": "En forma Darkin (Rhaast), sus habilidades infligen daño físico porcentual por vida máxima curando a Kayn."
    },
    "reactsToStates": [],
    "conditionalEffects": []
  },
  "kennen": {
    "championId": "kennen",
    "championName": "Kennen",
    "profileCompleteness": "EXPLICIT_COMPLETE",
    "appliesStates": [
      {
        "state": "STUN",
        "source": "PASSIVE",
        "abilityKey": "P",
        "abilityName": "Mark of the Storm",
        "reliability": "CONDITIONAL",
        "areaOfEffect": true,
        "description": "Mark of the Storm (P) aturde al objetivo durante 1.25s al acumular 3 marcas de tormenta con sus habilidades."
      }
    ],
    "reactsToStates": [],
    "conditionalEffects": []
  },
  "khazix": {
    "championId": "khazix",
    "championName": "Kha'Zix",
    "profileCompleteness": "EXPLICIT_COMPLETE",
    "appliesStates": [
      {
        "state": "SLOW",
        "source": "ABILITY_W",
        "abilityKey": "W",
        "abilityName": "Void Spike",
        "reliability": "BASIC_ABILITY",
        "areaOfEffect": true,
        "description": "Void Spike (W) ralentiza el movimiento de los objetivos."
      }
    ],
    "reactsToStates": [],
    "conditionalEffects": []
  },
  "kindred": {
    "championId": "kindred",
    "championName": "Kindred",
    "profileCompleteness": "EXPLICIT_COMPLETE",
    "appliesStates": [
      {
        "state": "SLOW",
        "source": "ABILITY_E",
        "abilityKey": "E",
        "abilityName": "Mounting Dread",
        "reliability": "BASIC_ABILITY",
        "areaOfEffect": false,
        "description": "Mounting Dread (E) ralentiza el movimiento de los objetivos."
      }
    ],
    "reactsToStates": [],
    "conditionalEffects": [],
    "invulnerability": {
      "abilityKey": "R",
      "abilityName": "Lamb's Respite",
      "type": "DEATH_PREVENTION",
      "durationSeconds": 4,
      "description": "Zona sagrada donde ninguna unidad viva puede descender por debajo del 10% de su vida máxima ni morir."
    }
  },
  "kled": {
    "championId": "kled",
    "championName": "Kled",
    "profileCompleteness": "EXPLICIT_COMPLETE",
    "appliesStates": [
      {
        "state": "DISPLACEMENT",
        "source": "ABILITY_Q",
        "abilityKey": "Q",
        "abilityName": "Bear Trap on a Rope",
        "reliability": "BASIC_ABILITY",
        "areaOfEffect": false,
        "description": "Bear Trap on a Rope (Q) desplaza o reposiciona forzadamente a los objetivos."
      },
      {
        "state": "KNOCKUP",
        "source": "ABILITY_R",
        "abilityKey": "R",
        "abilityName": "Chaaaaaaaarge!!!",
        "reliability": "ULTIMATE",
        "areaOfEffect": true,
        "description": "Chaaaaaaaarge!!! (R) lanza o suspende a los enemigos por el aire."
      },
      {
        "state": "ANTI_HEAL",
        "source": "ABILITY_Q",
        "abilityKey": "Q",
        "abilityName": "Bear Trap on a Rope",
        "reliability": "CONDITIONAL",
        "areaOfEffect": false,
        "conditionality": "HIT_CONDITION",
        "description": "Bear Trap on a Rope (Q) aplica Heridas Graves (reducción de curación) al completar el tirón de la trampa."
      }
    ],
    "tankBusting": {
      "abilityKey": "W",
      "abilityName": "Violent Tendencies",
      "mechanism": "PERCENT_MAX_HP_DAMAGE",
      "damageType": "PHYSICAL",
      "isPercentage": true,
      "amountPercent": 6.5,
      "description": "El cuarto impacto consecutivo de ráfaga de ataques inflige daño físico masivo porcentual por vida máxima adicional."
    },
    "reactsToStates": [],
    "conditionalEffects": [],
    "speedGate": {
      "abilityKey": "R",
      "abilityName": "Chaaaaaaaarge!!!",
      "description": "Carga imparable que deja una estela de aceleración para todo su equipo."
    },
    "trueSight": {
      "abilityKey": "Q",
      "abilityName": "Bear Trap on a Rope",
      "revealsStealth": true,
      "description": "Trampa enganchada que otorga visión verdadera del objetivo durante el tirón."
    }
  },
  "kogmaw": {
    "championId": "kogmaw",
    "championName": "Kog'Maw",
    "profileCompleteness": "EXPLICIT_COMPLETE",
    "appliesStates": [
      {
        "state": "SLOW",
        "source": "ABILITY_E",
        "abilityKey": "E",
        "abilityName": "Void Ooze",
        "reliability": "BASIC_ABILITY",
        "areaOfEffect": true,
        "description": "Void Ooze (E) ralentiza el movimiento de los objetivos."
      }
    ],
    "reactsToStates": [],
    "conditionalEffects": [],
    "pokeProfile": {
      "hasLongRangePoke": true,
      "damageType": "MAGIC",
      "primaryAbility": "Living Artillery (R)",
      "effectiveRange": 1300
    },
    "tankBusting": {
      "abilityKey": "W",
      "abilityName": "Bio-Arcane Barrage",
      "mechanism": "PERCENT_MAX_HP_DAMAGE",
      "damageType": "MAGIC",
      "isPercentage": true,
      "amountPercent": 6,
      "description": "Ataques a distancia porcentuales que desgastan progresivamente la reserva masiva de vida de los tanques mediante daño mágico por vida máxima."
    }
  },
  "ksante": {
    "championId": "ksante",
    "championName": "K'Sante",
    "profileCompleteness": "EXPLICIT_COMPLETE",
    "appliesStates": [
      {
        "state": "DISPLACEMENT",
        "source": "ABILITY_Q",
        "abilityKey": "Q",
        "abilityName": "Ntofo Strikes",
        "reliability": "BASIC_ABILITY",
        "areaOfEffect": true,
        "description": "Ntofo Strikes (Q) desplaza o reposiciona forzadamente a los objetivos."
      },
      {
        "state": "SLOW",
        "source": "ABILITY_Q",
        "abilityKey": "Q",
        "abilityName": "Ntofo Strikes",
        "reliability": "BASIC_ABILITY",
        "areaOfEffect": true,
        "description": "Ntofo Strikes (Q) ralentiza el movimiento de los objetivos."
      },
      {
        "state": "STUN",
        "source": "ABILITY_W",
        "abilityKey": "W",
        "abilityName": "Path Maker",
        "reliability": "BASIC_ABILITY",
        "areaOfEffect": false,
        "description": "Path Maker (W) aturde a los objetivos impactados."
      },
      {
        "state": "DISPLACEMENT",
        "source": "ABILITY_W",
        "abilityKey": "W",
        "abilityName": "Path Maker",
        "reliability": "BASIC_ABILITY",
        "areaOfEffect": true,
        "description": "Path Maker (W) desplaza o reposiciona forzadamente a los objetivos."
      },
      {
        "state": "DISPLACEMENT",
        "source": "ABILITY_R",
        "abilityKey": "R",
        "abilityName": "All Out",
        "reliability": "ULTIMATE",
        "areaOfEffect": false,
        "description": "All Out (R) desplaza o reposiciona forzadamente a los objetivos."
      }
    ],
    "reactsToStates": [],
    "conditionalEffects": [],
    "ccImmunity": {
      "abilityKey": "W",
      "abilityName": "Path Maker",
      "type": "UNSTOPPABLE_DURING_CAST",
      "blocksAirborne": true,
      "description": "Carga defensiva imparable que reduce drásticamente el daño e ignora todo control de masas durante la canalización."
    }
  },
  "leblanc": {
    "championId": "leblanc",
    "championName": "LeBlanc",
    "profileCompleteness": "EXPLICIT_COMPLETE",
    "appliesStates": [
      {
        "state": "ROOT",
        "source": "ABILITY_E",
        "abilityKey": "E",
        "abilityName": "Ethereal Chains",
        "reliability": "BASIC_ABILITY",
        "areaOfEffect": false,
        "description": "Ethereal Chains (E) inmoviliza a los objetivos impidiendo su movimiento."
      }
    ],
    "reactsToStates": [],
    "conditionalEffects": []
  },
  "leesin": {
    "championId": "leesin",
    "championName": "Lee Sin",
    "profileCompleteness": "EXPLICIT_COMPLETE",
    "appliesStates": [
      {
        "state": "KNOCKUP",
        "source": "ABILITY_R",
        "abilityKey": "R",
        "abilityName": "Dragon's Rage",
        "reliability": "ULTIMATE",
        "areaOfEffect": true,
        "description": "Dragon's Rage (R) lanza o suspende a los enemigos por el aire."
      }
    ],
    "reactsToStates": [],
    "conditionalEffects": [],
    "trueSight": {
      "abilityKey": "Q",
      "abilityName": "Sonic Wave / Tempest",
      "revealsStealth": true,
      "description": "Onda sónica y tempestad que marcan y revelan con visión verdadera a cualquier objetivo impactado."
    }
  },
  "leona": {
    "championId": "leona",
    "championName": "Leona",
    "profileCompleteness": "EXPLICIT_COMPLETE",
    "appliesStates": [
      {
        "state": "STUN",
        "source": "ABILITY_Q",
        "abilityKey": "Q",
        "abilityName": "Shield of Daybreak",
        "reliability": "BASIC_ABILITY",
        "areaOfEffect": false,
        "description": "Shield of Daybreak (Q) aturde a los objetivos impactados."
      },
      {
        "state": "ROOT",
        "source": "ABILITY_E",
        "abilityKey": "E",
        "abilityName": "Zenith Blade",
        "reliability": "BASIC_ABILITY",
        "areaOfEffect": true,
        "description": "Zenith Blade (E) inmoviliza a los objetivos impidiendo su movimiento."
      },
      {
        "state": "STUN",
        "source": "ABILITY_R",
        "abilityKey": "R",
        "abilityName": "Solar Flare",
        "reliability": "ULTIMATE",
        "areaOfEffect": true,
        "description": "Solar Flare (R) aturde a los objetivos impactados."
      },
      {
        "state": "SLOW",
        "source": "ABILITY_R",
        "abilityKey": "R",
        "abilityName": "Solar Flare",
        "reliability": "ULTIMATE",
        "areaOfEffect": true,
        "description": "Solar Flare (R) ralentiza el movimiento de los objetivos."
      }
    ],
    "reactsToStates": [],
    "conditionalEffects": []
  },
  "lillia": {
    "championId": "lillia",
    "championName": "Lillia",
    "profileCompleteness": "EXPLICIT_COMPLETE",
    "appliesStates": [
      {
        "state": "SLEEP",
        "source": "ABILITY_R",
        "abilityKey": "R",
        "abilityName": "Lilting Lullaby",
        "reliability": "ULTIMATE",
        "areaOfEffect": true,
        "description": "Lilting Lullaby (R) adormece y duerme (SLEEP) durante 1.5-2.5s a todos los objetivos afectados por su polvo de sueños."
      },
      {
        "state": "SLOW",
        "source": "ABILITY_E",
        "abilityKey": "E",
        "abilityName": "Swirlseed",
        "reliability": "BASIC_ABILITY",
        "areaOfEffect": true,
        "description": "Swirlseed (E) rueda impactando y ralentizando un 40% a los enemigos."
      }
    ],
    "reactsToStates": [],
    "conditionalEffects": []
  },
  "lissandra": {
    "championId": "lissandra",
    "championName": "Lissandra",
    "profileCompleteness": "EXPLICIT_COMPLETE",
    "appliesStates": [
      {
        "state": "SLOW",
        "source": "ABILITY_Q",
        "abilityKey": "Q",
        "abilityName": "Ice Shard",
        "reliability": "BASIC_ABILITY",
        "areaOfEffect": true,
        "description": "Ice Shard (Q) ralentiza el movimiento de los objetivos."
      },
      {
        "state": "ROOT",
        "source": "ABILITY_W",
        "abilityKey": "W",
        "abilityName": "Ring of Frost",
        "reliability": "BASIC_ABILITY",
        "areaOfEffect": true,
        "description": "Ring of Frost (W) inmoviliza a los objetivos impidiendo su movimiento."
      },
      {
        "state": "STUN",
        "source": "ABILITY_R",
        "abilityKey": "R",
        "abilityName": "Frozen Tomb",
        "reliability": "ULTIMATE",
        "areaOfEffect": true,
        "description": "Frozen Tomb (R) aturde a los objetivos impactados."
      },
      {
        "state": "SLOW",
        "source": "ABILITY_R",
        "abilityKey": "R",
        "abilityName": "Frozen Tomb",
        "reliability": "ULTIMATE",
        "areaOfEffect": true,
        "description": "Frozen Tomb (R) ralentiza el movimiento de los objetivos."
      }
    ],
    "reactsToStates": [],
    "conditionalEffects": []
  },
  "locke": {
    "championId": "locke",
    "championName": "Locke",
    "profileCompleteness": "EXPLICIT_COMPLETE",
    "appliesStates": [
      {
        "state": "MARK",
        "source": "ABILITY_Q",
        "abilityKey": "Q",
        "abilityName": "Ritual Nails",
        "reliability": "BASIC_ABILITY",
        "areaOfEffect": false,
        "conditionality": "HIT_CONDITION",
        "description": "Ritual Nails (Q) marca a los objetivos impactados; los ataques consumen la marca para infligir daño mágico adicional."
      }
    ],
    "reactsToStates": [],
    "conditionalEffects": []
  },
  "lucian": {
    "championId": "lucian",
    "championName": "Lucian",
    "profileCompleteness": "EXPLICIT_COMPLETE",
    "appliesStates": [
      {
        "state": "MARK",
        "source": "ABILITY_W",
        "abilityKey": "W",
        "abilityName": "Ardent Blaze",
        "reliability": "BASIC_ABILITY",
        "areaOfEffect": true,
        "conditionality": "HIT_CONDITION",
        "description": "Ardent Blaze (W) marca brevemente a los enemigos; dañar objetivos marcados otorga velocidad de movimiento."
      }
    ],
    "reactsToStates": [],
    "conditionalEffects": [],
    "channeledSpell": {
      "abilityKey": "R",
      "abilityName": "The Culling",
      "isUltimate": true,
      "canBeInterruptedBySilence": true,
      "description": "Canalización lineal de disparos que puede ser interrumpida por control duro."
    },
    "rapidAttackConsumer": true
  },
  "lulu": {
    "championId": "lulu",
    "championName": "Lulu",
    "profileCompleteness": "EXPLICIT_COMPLETE",
    "appliesStates": [
      {
        "state": "SLOW",
        "source": "ABILITY_Q",
        "abilityKey": "Q",
        "abilityName": "Glitterlance",
        "reliability": "BASIC_ABILITY",
        "areaOfEffect": true,
        "description": "Glitterlance (Q) ralentiza el movimiento de los objetivos."
      },
      {
        "state": "KNOCKUP",
        "source": "ABILITY_R",
        "abilityKey": "R",
        "abilityName": "Wild Growth",
        "reliability": "ULTIMATE",
        "areaOfEffect": true,
        "description": "Wild Growth (R) lanza o suspende a los enemigos por el aire."
      },
      {
        "state": "SLOW",
        "source": "ABILITY_R",
        "abilityKey": "R",
        "abilityName": "Wild Growth",
        "reliability": "ULTIMATE",
        "areaOfEffect": true,
        "description": "Wild Growth (R) ralentiza el movimiento de los objetivos."
      }
    ],
    "reactsToStates": [],
    "conditionalEffects": [],
    "trueSight": {
      "abilityKey": "E",
      "abilityName": "Help, Pix!",
      "revealsStealth": true,
      "description": "Envía a Pix sobre el enemigo fijando visión verdadera continua y disipando su camuflaje."
    },
    "onHitBuffProvider": true,
    "grantsAttackSpeed": true
  },
  "lux": {
    "championId": "lux",
    "championName": "Lux",
    "profileCompleteness": "EXPLICIT_COMPLETE",
    "appliesStates": [
      {
        "state": "ROOT",
        "source": "ABILITY_Q",
        "abilityKey": "Q",
        "abilityName": "Light Binding",
        "reliability": "BASIC_ABILITY",
        "areaOfEffect": false,
        "description": "Light Binding (Q) inmoviliza (ROOT) hasta a dos objetivos por 2 segundos e inflige daño mágico."
      },
      {
        "state": "SLOW",
        "source": "ABILITY_E",
        "abilityKey": "E",
        "abilityName": "Lucent Singularity",
        "reliability": "BASIC_ABILITY",
        "areaOfEffect": true,
        "description": "Lucent Singularity (E) ralentiza el movimiento de los objetivos."
      }
    ],
    "reactsToStates": [],
    "conditionalEffects": [],
    "abilityDeliveries": [
      {
        "abilityKey": "Q",
        "abilityName": "Light Binding",
        "deliveryType": "PROJECTILE",
        "isBlockableByProjectileWall": true,
        "description": "Proyectil de luz lineal interceptable por muros de viento."
      },
      {
        "abilityKey": "E",
        "abilityName": "Lucent Singularity",
        "deliveryType": "PROJECTILE",
        "isBlockableByProjectileWall": true,
        "description": "Orbe de luz proyectil interceptable durante su trayectoria."
      },
      {
        "abilityKey": "R",
        "abilityName": "Final Spark",
        "deliveryType": "BEAM",
        "isBlockableByProjectileWall": false,
        "description": "Haz láser luminoso continuo instantáneo (BEAM) que atraviesa e ignora por completo cualquier muro de proyectiles."
      }
    ],
    "pokeProfile": {
      "hasLongRangePoke": true,
      "damageType": "MAGIC",
      "primaryAbility": "Light Binding (Q) y Lucent Singularity (E)",
      "projectileAbilities": "Light Binding (Q) y Lucent Singularity (E)",
      "nonProjectileAbilities": "Final Spark (R) [Haz láser continuo no interceptable]",
      "effectiveRange": 1300
    }
  },
  "malphite": {
    "championId": "malphite",
    "championName": "Malphite",
    "profileCompleteness": "EXPLICIT_COMPLETE",
    "appliesStates": [
      {
        "state": "KNOCKUP",
        "source": "ABILITY_R",
        "abilityKey": "R",
        "abilityName": "Unstoppable Force",
        "reliability": "ULTIMATE",
        "areaOfEffect": true,
        "description": "Unstoppable Force (R) lanza o suspende a los enemigos por el aire."
      }
    ],
    "reactsToStates": [],
    "conditionalEffects": [],
    "ccImmunity": {
      "abilityKey": "R",
      "abilityName": "Unstoppable Force",
      "type": "UNSTOPPABLE_DURING_CAST",
      "blocksAirborne": true,
      "description": "Embestida aérea colosal imparable e inmune a todo tipo de interrupción de control."
    }
  },
  "malzahar": {
    "championId": "malzahar",
    "championName": "Malzahar",
    "profileCompleteness": "EXPLICIT_COMPLETE",
    "appliesStates": [
      {
        "state": "SILENCE",
        "source": "ABILITY_Q",
        "abilityKey": "Q",
        "abilityName": "Call of the Void",
        "reliability": "BASIC_ABILITY",
        "areaOfEffect": true,
        "description": "Call of the Void (Q) silencia a los objetivos impidiendo lanzar habilidades."
      },
      {
        "state": "SUPPRESSION",
        "source": "ABILITY_R",
        "abilityKey": "R",
        "abilityName": "Nether Grasp",
        "reliability": "ULTIMATE",
        "areaOfEffect": false,
        "description": "Nether Grasp (R) incapacita totalmente al objetivo mediante supresión."
      }
    ],
    "reactsToStates": [],
    "conditionalEffects": [],
    "spellShield": {
      "abilityKey": "P",
      "abilityName": "Void Shift",
      "shieldType": "SPELL_SHIELD",
      "description": "Otorga un escudo de anulación pasivo que absorbe efectos de control y reduce drásticamente el daño recibido durante una breve ventana tras activarse."
    },
    "ccImmunity": {
      "abilityKey": "P",
      "abilityName": "Void Shift",
      "type": "PASSIVE_ABSORPTION",
      "blocksAirborne": true,
      "description": "Protección pasiva que absorbe el primer efecto de control entrante y reduce el daño brevemente hasta ser retirada por daño o habilidad."
    },
    "channeledSpell": {
      "abilityKey": "R",
      "abilityName": "Nether Grasp",
      "isUltimate": true,
      "canBeInterruptedBySilence": true,
      "description": "Canalización de supresión fija que inflige daño porcentual."
    }
  },
  "maokai": {
    "championId": "maokai",
    "championName": "Maokai",
    "profileCompleteness": "EXPLICIT_COMPLETE",
    "appliesStates": [
      {
        "state": "DISPLACEMENT",
        "source": "ABILITY_Q",
        "abilityKey": "Q",
        "abilityName": "Bramble Smash",
        "reliability": "BASIC_ABILITY",
        "areaOfEffect": false,
        "description": "Bramble Smash (Q) empuja hacia atrás a los enemigos cercanos al impacto."
      },
      {
        "state": "SLOW",
        "source": "ABILITY_Q",
        "abilityKey": "Q",
        "abilityName": "Bramble Smash",
        "reliability": "BASIC_ABILITY",
        "areaOfEffect": true,
        "description": "Bramble Smash (Q) ralentiza a los enemigos alcanzados por la onda expansiva."
      },
      {
        "state": "ROOT",
        "source": "ABILITY_W",
        "abilityKey": "W",
        "abilityName": "Twisted Advance",
        "reliability": "BASIC_ABILITY",
        "areaOfEffect": false,
        "description": "Twisted Advance (W) inmoviliza (ROOT) al objetivo seleccionado mientras Maokai se desliza hacia él."
      },
      {
        "state": "SLOW",
        "source": "ABILITY_E",
        "abilityKey": "E",
        "abilityName": "Sapling Toss",
        "reliability": "BASIC_ABILITY",
        "areaOfEffect": true,
        "description": "Sapling Toss (E) detona ralentizando a los enemigos en el área de explosión."
      },
      {
        "state": "ROOT",
        "source": "ABILITY_R",
        "abilityKey": "R",
        "abilityName": "Nature's Grasp",
        "reliability": "ULTIMATE",
        "areaOfEffect": true,
        "description": "Nature's Grasp (R) avanza en un colosal muro de zarzas que inmoviliza (ROOT) a los enemigos impactados."
      }
    ],
    "reactsToStates": [],
    "conditionalEffects": []
  },
  "masteryi": {
    "championId": "masteryi",
    "championName": "Master Yi",
    "profileCompleteness": "EXPLICIT_COMPLETE",
    "appliesStates": [],
    "reactsToStates": [],
    "conditionalEffects": [],
    "channeledSpell": {
      "abilityKey": "W",
      "abilityName": "Meditate",
      "isUltimate": false,
      "canBeInterruptedBySilence": true,
      "description": "Canalización estacionaria de curación intensiva y reducción de daño."
    }
  },
  "mel": {
    "championId": "mel",
    "championName": "Mel",
    "profileCompleteness": "EXPLICIT_COMPLETE",
    "appliesStates": [
      {
        "state": "ROOT",
        "source": "ABILITY_E",
        "abilityKey": "E",
        "abilityName": "Solar Snare",
        "reliability": "BASIC_ABILITY",
        "areaOfEffect": true,
        "description": "Solar Snare (E) inmoviliza a los objetivos impidiendo su movimiento."
      },
      {
        "state": "SLOW",
        "source": "ABILITY_E",
        "abilityKey": "E",
        "abilityName": "Solar Snare",
        "reliability": "BASIC_ABILITY",
        "areaOfEffect": true,
        "description": "Solar Snare (E) ralentiza el movimiento de los objetivos."
      }
    ],
    "reactsToStates": [],
    "conditionalEffects": []
  },
  "milio": {
    "championId": "milio",
    "championName": "Milio",
    "profileCompleteness": "EXPLICIT_COMPLETE",
    "appliesStates": [
      {
        "state": "DISPLACEMENT",
        "source": "ABILITY_Q",
        "abilityKey": "Q",
        "abilityName": "Ultra Mega Fire Kick",
        "reliability": "BASIC_ABILITY",
        "areaOfEffect": true,
        "description": "Ultra Mega Fire Kick (Q) desplaza o reposiciona forzadamente a los objetivos."
      },
      {
        "state": "SLOW",
        "source": "ABILITY_Q",
        "abilityKey": "Q",
        "abilityName": "Ultra Mega Fire Kick",
        "reliability": "BASIC_ABILITY",
        "areaOfEffect": true,
        "description": "Ultra Mega Fire Kick (Q) ralentiza el movimiento de los objetivos."
      }
    ],
    "reactsToStates": [],
    "conditionalEffects": [],
    "grantsBonusRange": true,
    "onHitBuffProvider": true
  },
  "missfortune": {
    "championId": "missfortune",
    "championName": "Miss Fortune",
    "profileCompleteness": "EXPLICIT_COMPLETE",
    "appliesStates": [
      {
        "state": "SLOW",
        "source": "ABILITY_E",
        "abilityKey": "E",
        "abilityName": "Make It Rain",
        "reliability": "BASIC_ABILITY",
        "areaOfEffect": true,
        "description": "Make It Rain (E) ralentiza a los enemigos en el área de impacto un 40-60% durante 2 segundos."
      }
    ],
    "reactsToStates": [],
    "conditionalEffects": [],
    "channeledSpell": {
      "abilityKey": "R",
      "abilityName": "Bullet Time",
      "isUltimate": true,
      "canBeInterruptedBySilence": true,
      "description": "Canalización cónica de oleadas de proyectiles críticos."
    }
  },
  "monkeyking": {
    "championId": "monkeyking",
    "championName": "Wukong",
    "profileCompleteness": "EXPLICIT_COMPLETE",
    "appliesStates": [
      {
        "state": "KNOCKUP",
        "source": "ABILITY_R",
        "abilityKey": "R",
        "abilityName": "Cyclone",
        "reliability": "ULTIMATE",
        "areaOfEffect": true,
        "description": "Cyclone (R) suspende por el aire (KNOCKUP) durante 0.6s a los enemigos impactados durante el giro (hasta 2 lanzamientos)."
      },
      {
        "state": "ARMOR_REDUCTION",
        "source": "ABILITY_Q",
        "abilityKey": "Q",
        "abilityName": "Crushing Blow",
        "reliability": "BASIC_ABILITY",
        "areaOfEffect": false,
        "description": "Crushing Blow (Q) reduce la armadura del objetivo un 10-30% durante 3 segundos."
      }
    ],
    "reactsToStates": [],
    "conditionalEffects": []
  },
  "mordekaiser": {
    "championId": "mordekaiser",
    "championName": "Mordekaiser",
    "profileCompleteness": "EXPLICIT_COMPLETE",
    "appliesStates": [
      {
        "state": "DISPLACEMENT",
        "source": "ABILITY_E",
        "abilityKey": "E",
        "abilityName": "Death's Grasp",
        "reliability": "BASIC_ABILITY",
        "areaOfEffect": true,
        "description": "Death's Grasp (E) desplaza o reposiciona forzadamente a los objetivos."
      }
    ],
    "reactsToStates": [],
    "conditionalEffects": [],
    "resistanceShred": {
      "abilityKey": "R",
      "abilityName": "Realm of Death",
      "type": "RESISTANCE_STEAL",
      "shredType": "RESISTANCE_STEAL",
      "isPercentage": true,
      "amountPercent": 10,
      "description": "Roba el 10% de todas las estadísticas defensivas y ofensivas del objetivo en el Reino de la Muerte."
    }
  },
  "morgana": {
    "championId": "morgana",
    "championName": "Morgana",
    "profileCompleteness": "EXPLICIT_COMPLETE",
    "appliesStates": [
      {
        "state": "ROOT",
        "source": "ABILITY_Q",
        "abilityKey": "Q",
        "abilityName": "Dark Binding",
        "reliability": "BASIC_ABILITY",
        "areaOfEffect": false,
        "description": "Dark Binding (Q) inmoviliza (ROOT) al primer objetivo impactado por hasta 3 segundos."
      },
      {
        "state": "STUN",
        "source": "ABILITY_R",
        "abilityKey": "R",
        "abilityName": "Soul Shackles",
        "reliability": "ULTIMATE",
        "areaOfEffect": true,
        "description": "Soul Shackles (R) aturde a los objetivos impactados."
      },
      {
        "state": "SLOW",
        "source": "ABILITY_R",
        "abilityKey": "R",
        "abilityName": "Soul Shackles",
        "reliability": "ULTIMATE",
        "areaOfEffect": true,
        "description": "Soul Shackles (R) ralentiza el movimiento de los objetivos."
      }
    ],
    "reactsToStates": [],
    "conditionalEffects": [],
    "spellShield": {
      "abilityKey": "E",
      "abilityName": "Black Shield",
      "shieldType": "BLACK_SHIELD",
      "description": "Coloca un escudo mágico protector que absorbe daño mágico y bloquea por completo todo efecto de control o estado alterado enemigo mientras persista."
    }
  },
  "naafiri": {
    "championId": "naafiri",
    "championName": "Naafiri",
    "profileCompleteness": "EXPLICIT_COMPLETE",
    "appliesStates": [
      {
        "state": "BLEED",
        "source": "ABILITY_Q",
        "abilityKey": "Q",
        "abilityName": "Darkin Daggers",
        "reliability": "BASIC_ABILITY",
        "areaOfEffect": false,
        "description": "Darkin Daggers (Q) aplica sangrado (BLEED) de daño físico durante 5s acumulable."
      },
      {
        "state": "SLOW",
        "source": "ABILITY_W",
        "abilityKey": "W",
        "abilityName": "The Call of the Pack",
        "reliability": "BASIC_ABILITY",
        "areaOfEffect": false,
        "description": "The Call of the Pack (W) ralentiza al objetivo impactado un 70% durante 0.5s."
      }
    ],
    "reactsToStates": [],
    "conditionalEffects": []
  },
  "nami": {
    "championId": "nami",
    "championName": "Nami",
    "profileCompleteness": "EXPLICIT_COMPLETE",
    "appliesStates": [
      {
        "state": "STUN",
        "source": "ABILITY_Q",
        "abilityKey": "Q",
        "abilityName": "Aqua Prison",
        "reliability": "BASIC_ABILITY",
        "areaOfEffect": true,
        "description": "Aqua Prison (Q) aturde a los objetivos impactados."
      },
      {
        "state": "SLOW",
        "source": "ABILITY_E",
        "abilityKey": "E",
        "abilityName": "Tidecaller's Blessing",
        "reliability": "BASIC_ABILITY",
        "areaOfEffect": false,
        "description": "Tidecaller's Blessing (E) ralentiza el movimiento de los objetivos."
      },
      {
        "state": "SLOW",
        "source": "ABILITY_R",
        "abilityKey": "R",
        "abilityName": "Tidal Wave",
        "reliability": "ULTIMATE",
        "areaOfEffect": true,
        "description": "Tidal Wave (R) ralentiza el movimiento de los objetivos."
      }
    ],
    "reactsToStates": [],
    "conditionalEffects": [],
    "onHitBuffProvider": true
  },
  "nasus": {
    "championId": "nasus",
    "championName": "Nasus",
    "profileCompleteness": "EXPLICIT_COMPLETE",
    "appliesStates": [
      {
        "state": "SLOW",
        "source": "ABILITY_W",
        "abilityKey": "W",
        "abilityName": "Wither",
        "reliability": "BASIC_ABILITY",
        "areaOfEffect": false,
        "description": "Wither (W) ralentiza el movimiento de los objetivos."
      },
      {
        "state": "ARMOR_REDUCTION",
        "source": "ABILITY_E",
        "abilityKey": "E",
        "abilityName": "Spirit Fire",
        "reliability": "BASIC_ABILITY",
        "areaOfEffect": true,
        "description": "Spirit Fire (E) reduce la armadura de los objetivos afectados."
      }
    ],
    "reactsToStates": [],
    "conditionalEffects": [],
    "resistanceShred": {
      "abilityKey": "E",
      "abilityName": "Spirit Fire",
      "type": "ARMOR_REDUCTION",
      "shredType": "ARMOR_REDUCTION",
      "isPercentage": true,
      "amountPercent": 45,
      "description": "Zona espiritual que reduce hasta un 45% la armadura total de quienes permanezcan dentro."
    }
  },
  "nautilus": {
    "championId": "nautilus",
    "championName": "Nautilus",
    "profileCompleteness": "EXPLICIT_COMPLETE",
    "appliesStates": [
      {
        "state": "ROOT",
        "source": "BASIC_ATTACK",
        "abilityKey": "P",
        "abilityName": "Staggering Blow",
        "reliability": "ON_HIT",
        "areaOfEffect": false,
        "description": "Ataques básicos inmovilizan al objetivo."
      },
      {
        "state": "DISPLACEMENT",
        "source": "ABILITY_Q",
        "abilityKey": "Q",
        "abilityName": "Dredge Line",
        "reliability": "BASIC_ABILITY",
        "areaOfEffect": false,
        "description": "Dredge Line (Q) desplaza o reposiciona forzadamente a los objetivos."
      },
      {
        "state": "SLOW",
        "source": "ABILITY_E",
        "abilityKey": "E",
        "abilityName": "Riptide",
        "reliability": "BASIC_ABILITY",
        "areaOfEffect": true,
        "description": "Riptide (E) ralentiza el movimiento de los objetivos."
      },
      {
        "state": "KNOCKUP",
        "source": "ABILITY_R",
        "abilityKey": "R",
        "abilityName": "Depth Charge",
        "reliability": "ULTIMATE",
        "areaOfEffect": true,
        "description": "Depth Charge (R) lanza o suspende a los enemigos por el aire."
      },
      {
        "state": "STUN",
        "source": "ABILITY_R",
        "abilityKey": "R",
        "abilityName": "Depth Charge",
        "reliability": "ULTIMATE",
        "areaOfEffect": true,
        "description": "Depth Charge (R) aturde a los objetivos impactados."
      }
    ],
    "reactsToStates": [],
    "conditionalEffects": []
  },
  "neeko": {
    "championId": "neeko",
    "championName": "Neeko",
    "profileCompleteness": "EXPLICIT_COMPLETE",
    "appliesStates": [
      {
        "state": "ROOT",
        "source": "ABILITY_E",
        "abilityKey": "E",
        "abilityName": "Tangle-Barbs",
        "reliability": "BASIC_ABILITY",
        "areaOfEffect": false,
        "description": "Tangle-Barbs (E) inmoviliza a los objetivos impidiendo su movimiento."
      },
      {
        "state": "KNOCKUP",
        "source": "ABILITY_R",
        "abilityKey": "R",
        "abilityName": "Pop Blossom",
        "reliability": "ULTIMATE",
        "areaOfEffect": true,
        "description": "Pop Blossom (R) lanza o suspende a los enemigos por el aire."
      },
      {
        "state": "STUN",
        "source": "ABILITY_R",
        "abilityKey": "R",
        "abilityName": "Pop Blossom",
        "reliability": "ULTIMATE",
        "areaOfEffect": true,
        "description": "Pop Blossom (R) aturde a los objetivos impactados."
      }
    ],
    "reactsToStates": [],
    "conditionalEffects": []
  },
  "nidalee": {
    "championId": "nidalee",
    "championName": "Nidalee",
    "profileCompleteness": "EXPLICIT_COMPLETE",
    "appliesStates": [
      {
        "state": "MARK",
        "source": "ABILITY_Q",
        "abilityKey": "Q",
        "abilityName": "Javelin Toss / Bushwhack (Hunted)",
        "reliability": "CONDITIONAL",
        "areaOfEffect": false,
        "conditionality": "HIT_CONDITION",
        "description": "Javelin Toss (Q) y Bushwhack (W) aplican la marca de Caza, revelando al objetivo y potenciando el salto de Pounce en forma felina."
      }
    ],
    "reactsToStates": [],
    "conditionalEffects": [],
    "pokeProfile": {
      "hasLongRangePoke": true,
      "damageType": "MAGIC",
      "primaryAbility": "Javelin Toss (Q)",
      "effectiveRange": 1500
    },
    "trueSight": {
      "abilityKey": "W",
      "abilityName": "Bushwhack",
      "revealsStealth": true,
      "description": "Trampas que aplican la marca de Caza y visión verdadera a los enemigos que las detonen."
    }
  },
  "nilah": {
    "championId": "nilah",
    "championName": "Nilah",
    "profileCompleteness": "EXPLICIT_COMPLETE",
    "appliesStates": [
      {
        "state": "DISPLACEMENT",
        "source": "ABILITY_R",
        "abilityKey": "R",
        "abilityName": "Apotheosis",
        "reliability": "ULTIMATE",
        "areaOfEffect": true,
        "description": "Apotheosis (R) desplaza o reposiciona forzadamente a los objetivos."
      }
    ],
    "reactsToStates": [],
    "conditionalEffects": [],
    "antiAttack": {
      "abilityKey": "W",
      "abilityName": "Jubilant Veil",
      "type": "BASIC_ATTACK_IMMUNITY",
      "durationSeconds": 2.25,
      "description": "Se envuelve en un velo jubilante que le otorga inmunidad y evasión total contra ataques básicos y reduce el daño mágico recibido."
    }
  },
  "nocturne": {
    "championId": "nocturne",
    "championName": "Nocturne",
    "profileCompleteness": "EXPLICIT_COMPLETE",
    "appliesStates": [
      {
        "state": "FEAR",
        "source": "ABILITY_E",
        "abilityKey": "E",
        "abilityName": "Unspeakable Horror",
        "reliability": "BASIC_ABILITY",
        "areaOfEffect": false,
        "description": "Unspeakable Horror (E) aterroriza (FEAR) al objetivo durante 1.25-2.25s si la atadura se mantiene durante 2s."
      }
    ],
    "reactsToStates": [],
    "conditionalEffects": [],
    "spellShield": {
      "abilityKey": "W",
      "abilityName": "Shroud of Darkness",
      "shieldType": "SPELL_SHIELD",
      "description": "Genera una barrera que bloquea la siguiente habilidad hostil enemiga y duplica temporalmente su velocidad de ataque al bloquear con éxito."
    }
  },
  "nunu": {
    "championId": "nunu",
    "championName": "Nunu & Willump",
    "profileCompleteness": "EXPLICIT_COMPLETE",
    "appliesStates": [
      {
        "state": "KNOCKUP",
        "source": "ABILITY_W",
        "abilityKey": "W",
        "abilityName": "Biggest Snowball Ever!",
        "reliability": "BASIC_ABILITY",
        "areaOfEffect": true,
        "description": "Biggest Snowball Ever! (W) lanza o suspende a los enemigos por el aire."
      },
      {
        "state": "ROOT",
        "source": "ABILITY_E",
        "abilityKey": "E",
        "abilityName": "Snowball Barrage",
        "reliability": "BASIC_ABILITY",
        "areaOfEffect": true,
        "description": "Snowball Barrage (E) inmoviliza a los objetivos impidiendo su movimiento."
      },
      {
        "state": "SLOW",
        "source": "ABILITY_E",
        "abilityKey": "E",
        "abilityName": "Snowball Barrage",
        "reliability": "BASIC_ABILITY",
        "areaOfEffect": true,
        "description": "Snowball Barrage (E) ralentiza el movimiento de los objetivos."
      },
      {
        "state": "SLOW",
        "source": "ABILITY_R",
        "abilityKey": "R",
        "abilityName": "Absolute Zero",
        "reliability": "ULTIMATE",
        "areaOfEffect": true,
        "description": "Absolute Zero (R) ralentiza el movimiento de los objetivos."
      }
    ],
    "reactsToStates": [],
    "conditionalEffects": [],
    "channeledSpell": {
      "abilityKey": "R",
      "abilityName": "Absolute Zero",
      "isUltimate": true,
      "canBeInterruptedBySilence": true,
      "description": "Canalización de ventisca glacial que carga una detonación masiva."
    }
  },
  "olaf": {
    "championId": "olaf",
    "championName": "Olaf",
    "profileCompleteness": "EXPLICIT_COMPLETE",
    "appliesStates": [
      {
        "state": "SLOW",
        "source": "ABILITY_Q",
        "abilityKey": "Q",
        "abilityName": "Undertow",
        "reliability": "BASIC_ABILITY",
        "areaOfEffect": true,
        "description": "Undertow (Q) arroja hachas que ralentizan un 25-45% a todos los enemigos alcanzados durante 1.5-2.5s."
      }
    ],
    "reactsToStates": [],
    "conditionalEffects": [],
    "ccImmunity": {
      "abilityKey": "R",
      "abilityName": "Ragnarok",
      "type": "TOTAL_IMMUNITY",
      "blocksAirborne": true,
      "description": "Inmunidad total a todo control de masas e incapacitación mientras dure la furia de Ragnarok."
    }
  },
  "orianna": {
    "championId": "orianna",
    "championName": "Orianna",
    "profileCompleteness": "EXPLICIT_COMPLETE",
    "appliesStates": [
      {
        "state": "KNOCKUP",
        "source": "ABILITY_R",
        "abilityKey": "R",
        "abilityName": "Command: Shockwave",
        "reliability": "ULTIMATE",
        "areaOfEffect": true,
        "description": "Command: Shockwave (R) emite una onda de choque que atrae y derriba (KNOCKUP/DISPLACEMENT) en el aire a todos los enemigos circundantes hacia la esfera."
      },
      {
        "state": "DISPLACEMENT",
        "source": "ABILITY_R",
        "abilityKey": "R",
        "abilityName": "Command: Shockwave",
        "reliability": "ULTIMATE",
        "areaOfEffect": true,
        "description": "Command: Shockwave (R) desplaza y atrae a los objetivos hacia el centro de la esfera."
      },
      {
        "state": "SLOW",
        "source": "ABILITY_W",
        "abilityKey": "W",
        "abilityName": "Command: Dissonance",
        "reliability": "BASIC_ABILITY",
        "areaOfEffect": true,
        "description": "Command: Dissonance (W) ralentiza el movimiento de los objetivos."
      }
    ],
    "reactsToStates": [],
    "conditionalEffects": [],
    "isBallDeliveryHost": true
  },
  "ornn": {
    "championId": "ornn",
    "championName": "Ornn",
    "profileCompleteness": "EXPLICIT_COMPLETE",
    "appliesStates": [
      {
        "state": "SLOW",
        "source": "ABILITY_Q",
        "abilityKey": "Q",
        "abilityName": "Volcanic Rupture",
        "reliability": "BASIC_ABILITY",
        "areaOfEffect": true,
        "description": "Volcanic Rupture (Q) ralentiza el movimiento de los objetivos."
      },
      {
        "state": "KNOCKUP",
        "source": "ABILITY_E",
        "abilityKey": "E",
        "abilityName": "Searing Charge",
        "reliability": "BASIC_ABILITY",
        "areaOfEffect": true,
        "description": "Searing Charge (E) lanza o suspende a los enemigos por el aire."
      },
      {
        "state": "KNOCKUP",
        "source": "ABILITY_R",
        "abilityKey": "R",
        "abilityName": "Call of the Forge God",
        "reliability": "ULTIMATE",
        "areaOfEffect": true,
        "description": "Call of the Forge God (R) lanza o suspende a los enemigos por el aire."
      },
      {
        "state": "SLOW",
        "source": "ABILITY_R",
        "abilityKey": "R",
        "abilityName": "Call of the Forge God",
        "reliability": "ULTIMATE",
        "areaOfEffect": true,
        "description": "Call of the Forge God (R) ralentiza el movimiento de los objetivos."
      }
    ],
    "reactsToStates": [],
    "conditionalEffects": [],
    "terrainCreator": {
      "abilityKey": "Q",
      "abilityName": "Volcanic Fissure",
      "description": "Pilar volcánico de terreno que emerge tras una fisura."
    },
    "ccImmunity": {
      "abilityKey": "W",
      "abilityName": "Bellows Breath",
      "type": "UNSTOPPABLE_DURING_CAST",
      "blocksAirborne": true,
      "description": "Estado imparable durante la exhalación de fuego, evitando desplazamientos mientras canaliza la dirección."
    }
  },
  "pantheon": {
    "championId": "pantheon",
    "championName": "Pantheon",
    "profileCompleteness": "EXPLICIT_COMPLETE",
    "appliesStates": [
      {
        "state": "STUN",
        "source": "ABILITY_W",
        "abilityKey": "W",
        "abilityName": "Shield Vault",
        "reliability": "BASIC_ABILITY",
        "areaOfEffect": false,
        "description": "Shield Vault (W) aturde a los objetivos impactados."
      }
    ],
    "reactsToStates": [],
    "conditionalEffects": [],
    "invulnerability": {
      "abilityKey": "E",
      "abilityName": "Aegis Assault",
      "type": "DAMAGE_IMMUNITY",
      "durationSeconds": 1.5,
      "description": "Escudo protector que bloquea el 100% del daño frontal recibido durante la embestida."
    }
  },
  "poppy": {
    "championId": "poppy",
    "championName": "Poppy",
    "profileCompleteness": "EXPLICIT_COMPLETE",
    "appliesStates": [
      {
        "state": "SLOW",
        "source": "ABILITY_Q",
        "abilityKey": "Q",
        "abilityName": "Hammer Shock",
        "reliability": "BASIC_ABILITY",
        "areaOfEffect": true,
        "description": "Hammer Shock (Q) agrieta el suelo ralentizando a los enemigos en el área."
      },
      {
        "state": "GROUND",
        "source": "ABILITY_W",
        "abilityKey": "W",
        "abilityName": "Steadfast Presence",
        "reliability": "BASIC_ABILITY",
        "areaOfEffect": true,
        "description": "Steadfast Presence (W) aplica anclaje e interrumpe desplazamientos enemigos."
      },
      {
        "state": "DISPLACEMENT",
        "source": "ABILITY_E",
        "abilityKey": "E",
        "abilityName": "Heroic Charge",
        "reliability": "BASIC_ABILITY",
        "areaOfEffect": false,
        "description": "Heroic Charge (E) embiste a un enemigo desplazándolo hacia atrás."
      },
      {
        "state": "KNOCKUP",
        "source": "ABILITY_R",
        "abilityKey": "R",
        "abilityName": "Keeper's Verdict",
        "reliability": "ULTIMATE",
        "areaOfEffect": true,
        "description": "Keeper's Verdict (R instantáneo) suspende por el aire (KNOCKUP) a los enemigos impactados."
      },
      {
        "state": "DISPLACEMENT",
        "source": "ABILITY_R",
        "abilityKey": "R",
        "abilityName": "Keeper's Verdict",
        "reliability": "ULTIMATE",
        "areaOfEffect": true,
        "description": "Keeper's Verdict (R cargado) desplaza a los enemigos a una distancia colosal hacia su base."
      }
    ],
    "reactsToStates": [
      {
        "requiredState": "DISPLACEMENT",
        "conditionType": "ALLY_CREATES_TERRAIN",
        "source": "ABILITY_E",
        "abilityKey": "E",
        "abilityName": "Heroic Charge",
        "description": "Puede estampar contra terreno creado por aliados para aturdimientos garantizados",
        "resultingEffect": "WALL_STUN",
        "intensity": 4
      }
    ],
    "conditionalEffects": [],
    "terrainExploiter": {
      "abilityKey": "E",
      "abilityName": "Heroic Charge",
      "description": "Carga que estampa y aturde al objetivo si impacta contra un muro o terreno artificial."
    },
    "antiDash": {
      "abilityKey": "W",
      "abilityName": "Steadfast Presence",
      "type": "ANTI_DASH_ZONE",
      "blocksDashes": true,
      "blocksBlinks": false,
      "description": "Aura defensiva que intercepta cualquier desplazamiento enemigo, derribando e interrumpiendo la embestida."
    }
  },
  "pyke": {
    "championId": "pyke",
    "championName": "Pyke",
    "profileCompleteness": "EXPLICIT_COMPLETE",
    "appliesStates": [
      {
        "state": "DISPLACEMENT",
        "source": "ABILITY_Q",
        "abilityKey": "Q",
        "abilityName": "Bone Skewer",
        "reliability": "BASIC_ABILITY",
        "areaOfEffect": false,
        "description": "Bone Skewer (Q) canaliza un arpón que ensarta y arrastra forzadamente al primer enemigo hacia Pyke."
      },
      {
        "state": "STUN",
        "source": "ABILITY_E",
        "abilityKey": "E",
        "abilityName": "Phantom Undertow",
        "reliability": "BASIC_ABILITY",
        "areaOfEffect": false,
        "description": "Phantom Undertow (E) aturde a los objetivos impactados."
      }
    ],
    "reactsToStates": [],
    "conditionalEffects": []
  },
  "qiyana": {
    "championId": "qiyana",
    "championName": "Qiyana",
    "profileCompleteness": "EXPLICIT_COMPLETE",
    "appliesStates": [
      {
        "state": "ROOT",
        "source": "ABILITY_Q",
        "abilityKey": "Q",
        "abilityName": "Edge of Ixtal (River)",
        "reliability": "BASIC_ABILITY",
        "areaOfEffect": false,
        "description": "Edge of Ixtal (Q - Río) inmoviliza (ROOT) brevemente al objetivo y luego lo ralentiza."
      },
      {
        "state": "SLOW",
        "source": "ABILITY_Q",
        "abilityKey": "Q",
        "abilityName": "Edge of Ixtal (River)",
        "reliability": "BASIC_ABILITY",
        "areaOfEffect": false,
        "description": "Edge of Ixtal (Q - Río) ralentiza un 20% al objetivo tras inmovilizarlo."
      },
      {
        "state": "DISPLACEMENT",
        "source": "ABILITY_R",
        "abilityKey": "R",
        "abilityName": "Supreme Display of Talent",
        "reliability": "ULTIMATE",
        "areaOfEffect": true,
        "description": "Supreme Display of Talent (R) emite una onda de choque que empuja y desplaza a los enemigos."
      }
    ],
    "reactsToStates": [
      {
        "requiredState": "DISPLACEMENT",
        "conditionType": "ALLY_CREATES_TERRAIN",
        "source": "ABILITY_R",
        "abilityKey": "R",
        "abilityName": "Supreme Display of Talent",
        "description": "Propaga la onda de choque a lo largo de muros de terreno creados por aliados",
        "resultingEffect": "WALL_STUN",
        "intensity": 4
      }
    ],
    "conditionalEffects": [],
    "terrainExploiter": {
      "abilityKey": "R",
      "abilityName": "Supreme Display of Talent",
      "description": "Onda de choque que recorre el terreno y detona aturdiendo a todos los enemigos en el perímetro."
    }
  },
  "quinn": {
    "championId": "quinn",
    "championName": "Quinn",
    "profileCompleteness": "EXPLICIT_COMPLETE",
    "appliesStates": [
      {
        "state": "SLOW",
        "source": "ABILITY_E",
        "abilityKey": "E",
        "abilityName": "Vault",
        "reliability": "BASIC_ABILITY",
        "areaOfEffect": false,
        "description": "Vault (E) ralentiza el movimiento de los objetivos."
      }
    ],
    "reactsToStates": [],
    "conditionalEffects": []
  },
  "rakan": {
    "championId": "rakan",
    "championName": "Rakan",
    "profileCompleteness": "EXPLICIT_COMPLETE",
    "appliesStates": [
      {
        "state": "KNOCKUP",
        "source": "ABILITY_W",
        "abilityKey": "W",
        "abilityName": "Grand Entrance",
        "reliability": "BASIC_ABILITY",
        "areaOfEffect": true,
        "description": "Grand Entrance (W) suspende por el aire (KNOCKUP) durante 1s a todos los enemigos en el área de aterrizaje."
      },
      {
        "state": "CHARM",
        "source": "ABILITY_R",
        "abilityKey": "R",
        "abilityName": "The Quickness",
        "reliability": "ULTIMATE",
        "areaOfEffect": true,
        "description": "The Quickness (R) embelesa (CHARM) a cada enemigo tocado por Rakan durante 1-1.5s."
      },
      {
        "state": "SLOW",
        "source": "ABILITY_R",
        "abilityKey": "R",
        "abilityName": "The Quickness",
        "reliability": "ULTIMATE",
        "areaOfEffect": true,
        "description": "The Quickness (R) ralentiza a los enemigos embelesados."
      }
    ],
    "reactsToStates": [],
    "conditionalEffects": [],
    "loversDuoPartner": "xayah"
  },
  "rammus": {
    "championId": "rammus",
    "championName": "Rammus",
    "profileCompleteness": "EXPLICIT_COMPLETE",
    "appliesStates": [
      {
        "state": "TAUNT",
        "source": "ABILITY_E",
        "abilityKey": "E",
        "abilityName": "Frenzying Taunt",
        "reliability": "BASIC_ABILITY",
        "areaOfEffect": false,
        "description": "Frenzying Taunt (E) provoca (TAUNT) al objetivo durante hasta 2 segundos, obligándolo a atacarlo."
      },
      {
        "state": "DISPLACEMENT",
        "source": "ABILITY_Q",
        "abilityKey": "Q",
        "abilityName": "Powerball",
        "reliability": "BASIC_ABILITY",
        "areaOfEffect": false,
        "description": "Powerball (Q) empuja levemente hacia atrás (DISPLACEMENT) a la víctima al colisionar."
      },
      {
        "state": "SLOW",
        "source": "ABILITY_Q",
        "abilityKey": "Q",
        "abilityName": "Powerball",
        "reliability": "BASIC_ABILITY",
        "areaOfEffect": true,
        "description": "Powerball (Q) ralentiza el movimiento de los objetivos."
      },
      {
        "state": "SLOW",
        "source": "ABILITY_R",
        "abilityKey": "R",
        "abilityName": "Soaring Slam",
        "reliability": "ULTIMATE",
        "areaOfEffect": true,
        "description": "Soaring Slam (R) ralentiza el movimiento de los objetivos."
      }
    ],
    "reactsToStates": [],
    "conditionalEffects": []
  },
  "reksai": {
    "championId": "reksai",
    "championName": "Rek'Sai",
    "profileCompleteness": "EXPLICIT_COMPLETE",
    "appliesStates": [
      {
        "state": "KNOCKUP",
        "source": "ABILITY_W",
        "abilityKey": "W",
        "abilityName": "Burrow / Un-burrow",
        "reliability": "BASIC_ABILITY",
        "areaOfEffect": true,
        "description": "Burrow / Un-burrow (W) lanza o suspende a los enemigos por el aire."
      }
    ],
    "trueSight": {
      "abilityKey": "W",
      "abilityName": "Burrow / Tremor Sense",
      "revealsStealth": true,
      "description": "Rastrea la posición de unidades ocultas, en niebla de guerra o en sigilo mediante vibraciones subterráneas."
    },
    "reactsToStates": [],
    "conditionalEffects": []
  },
  "rell": {
    "championId": "rell",
    "championName": "Rell",
    "profileCompleteness": "EXPLICIT_COMPLETE",
    "appliesStates": [
      {
        "state": "STUN",
        "source": "ABILITY_Q",
        "abilityKey": "Q",
        "abilityName": "Shattering Strike",
        "reliability": "BASIC_ABILITY",
        "areaOfEffect": false,
        "description": "Shattering Strike (Q) aturde a los objetivos impactados."
      },
      {
        "state": "KNOCKUP",
        "source": "ABILITY_W",
        "abilityKey": "W",
        "abilityName": "Ferromancy: Crash Down",
        "reliability": "BASIC_ABILITY",
        "areaOfEffect": true,
        "description": "Ferromancy: Crash Down (W) lanza o suspende a los enemigos por el aire."
      },
      {
        "state": "SLOW",
        "source": "ABILITY_W",
        "abilityKey": "W",
        "abilityName": "Ferromancy: Crash Down",
        "reliability": "BASIC_ABILITY",
        "areaOfEffect": true,
        "description": "Ferromancy: Crash Down (W) ralentiza el movimiento de los objetivos."
      }
    ],
    "shieldBreak": {
      "abilityKey": "Q",
      "abilityName": "Shattering Strike",
      "type": "SHATTER",
      "description": "Shattering Strike destruye instantáneamente todos los escudos existentes del objetivo impactado antes de infligir daño."
    },
    "reactsToStates": [],
    "conditionalEffects": []
  },
  "renata": {
    "championId": "renata",
    "championName": "Renata Glasc",
    "profileCompleteness": "EXPLICIT_COMPLETE",
    "appliesStates": [
      {
        "state": "ROOT",
        "source": "ABILITY_Q",
        "abilityKey": "Q",
        "abilityName": "Handshake",
        "reliability": "BASIC_ABILITY",
        "areaOfEffect": false,
        "description": "Handshake (Q) inmoviliza a los objetivos impidiendo su movimiento."
      },
      {
        "state": "SLOW",
        "source": "ABILITY_E",
        "abilityKey": "E",
        "abilityName": "Loyalty Program",
        "reliability": "BASIC_ABILITY",
        "areaOfEffect": true,
        "description": "Loyalty Program (E) ralentiza el movimiento de los objetivos."
      }
    ],
    "reactsToStates": [],
    "conditionalEffects": [],
    "hasDeathDelay": true,
    "grantsAttackSpeed": true
  },
  "renekton": {
    "championId": "renekton",
    "championName": "Renekton",
    "profileCompleteness": "EXPLICIT_COMPLETE",
    "appliesStates": [
      {
        "state": "STUN",
        "source": "ABILITY_W",
        "abilityKey": "W",
        "abilityName": "Ruthless Predator",
        "reliability": "BASIC_ABILITY",
        "areaOfEffect": false,
        "description": "Ruthless Predator (W) aturde a los objetivos impactados."
      }
    ],
    "shieldBreak": {
      "abilityKey": "W",
      "abilityName": "Ruthless Predator (Empowered)",
      "type": "SHATTER",
      "description": "Con 50+ de Furia, destruye todos los escudos del objetivo antes de infligir daño triplicado y aturdir durante 1.5s."
    },
    "reactsToStates": [],
    "conditionalEffects": []
  },
  "rengar": {
    "championId": "rengar",
    "championName": "Rengar",
    "profileCompleteness": "EXPLICIT_COMPLETE",
    "appliesStates": [
      {
        "state": "ROOT",
        "source": "ABILITY_E",
        "abilityKey": "E",
        "abilityName": "Bola Strike",
        "reliability": "BASIC_ABILITY",
        "areaOfEffect": false,
        "description": "Bola Strike (E) inmoviliza a los objetivos impidiendo su movimiento."
      },
      {
        "state": "SLOW",
        "source": "ABILITY_E",
        "abilityKey": "E",
        "abilityName": "Bola Strike",
        "reliability": "BASIC_ABILITY",
        "areaOfEffect": false,
        "description": "Bola Strike (E) ralentiza el movimiento de los objetivos."
      }
    ],
    "reactsToStates": [],
    "conditionalEffects": [],
    "trueSight": {
      "abilityKey": "R",
      "abilityName": "Thrill of the Hunt",
      "revealsStealth": true,
      "description": "Visión verdadera del depredador que expone al campeón enemigo más cercano."
    },
    "benefitsFromBrush": true
  },
  "riven": {
    "championId": "riven",
    "championName": "Riven",
    "profileCompleteness": "EXPLICIT_COMPLETE",
    "appliesStates": [
      {
        "state": "DISPLACEMENT",
        "source": "ABILITY_Q",
        "abilityKey": "Q",
        "abilityName": "Broken Wings",
        "reliability": "BASIC_ABILITY",
        "areaOfEffect": true,
        "description": "Broken Wings (Q) desplaza o reposiciona forzadamente a los objetivos."
      },
      {
        "state": "STUN",
        "source": "ABILITY_W",
        "abilityKey": "W",
        "abilityName": "Ki Burst",
        "reliability": "BASIC_ABILITY",
        "areaOfEffect": false,
        "description": "Ki Burst (W) aturde a los objetivos impactados."
      }
    ],
    "reactsToStates": [],
    "conditionalEffects": []
  },
  "rumble": {
    "championId": "rumble",
    "championName": "Rumble",
    "profileCompleteness": "EXPLICIT_COMPLETE",
    "appliesStates": [
      {
        "state": "SLOW",
        "source": "ABILITY_E",
        "abilityKey": "E",
        "abilityName": "Electro Harpoon",
        "reliability": "BASIC_ABILITY",
        "areaOfEffect": false,
        "description": "Electro Harpoon (E) ralentiza el movimiento de los objetivos."
      },
      {
        "state": "SLOW",
        "source": "ABILITY_R",
        "abilityKey": "R",
        "abilityName": "The Equalizer",
        "reliability": "ULTIMATE",
        "areaOfEffect": true,
        "description": "The Equalizer (R) ralentiza el movimiento de los objetivos."
      }
    ],
    "reactsToStates": [],
    "conditionalEffects": []
  },
  "ryze": {
    "championId": "ryze",
    "championName": "Ryze",
    "profileCompleteness": "EXPLICIT_COMPLETE",
    "appliesStates": [
      {
        "state": "ROOT",
        "source": "ABILITY_W",
        "abilityKey": "W",
        "abilityName": "Rune Prison",
        "reliability": "BASIC_ABILITY",
        "areaOfEffect": false,
        "description": "Rune Prison (W) inmoviliza a los objetivos impidiendo su movimiento."
      },
      {
        "state": "SLOW",
        "source": "ABILITY_W",
        "abilityKey": "W",
        "abilityName": "Rune Prison",
        "reliability": "BASIC_ABILITY",
        "areaOfEffect": false,
        "description": "Rune Prison (W) ralentiza el movimiento de los objetivos."
      }
    ],
    "reactsToStates": [],
    "conditionalEffects": []
  },
  "samira": {
    "championId": "samira",
    "championName": "Samira",
    "profileCompleteness": "EXPLICIT_COMPLETE",
    "appliesStates": [],
    "reactsToStates": [
      {
        "requiredState": "KNOCKUP",
        "conditionType": "TARGET_AIRBORNE",
        "source": "PASSIVE",
        "abilityKey": "P",
        "abilityName": "Daredevil Impulse",
        "description": "Ataques contra objetivos en el aire los mantienen suspendidos y Samira se desliza al rango de ataque",
        "resultingEffect": "AIRBORNE_EXTENSION",
        "intensity": 4
      },
      {
        "requiredState": "IMMOBILIZED",
        "conditionType": "TARGET_IMMOBILIZED",
        "source": "PASSIVE",
        "abilityKey": "P",
        "abilityName": "Daredevil Impulse",
        "description": "Ataques contra objetivos inmovilizados extienden el control y otorgan estilo de combate",
        "resultingEffect": "PASSIVE_STYLE_BURST",
        "intensity": 3
      }
    ],
    "conditionalEffects": [],
    "projectileWall": {
      "abilityKey": "W",
      "abilityName": "Blade Whirl",
      "type": "SPIN_INTERCEPTION",
      "blocksProjectiles": true,
      "description": "Giro de espadas circundante en 360 grados que puede interceptar proyectiles hostiles que cruzan su área durante su breve activación."
    },
    "channeledSpell": {
      "abilityKey": "R",
      "abilityName": "Inferno Trigger",
      "isUltimate": true,
      "canBeInterruptedBySilence": true,
      "description": "Canalización de ráfaga de disparos en área con robo de vida."
    }
  },
  "sejuani": {
    "championId": "sejuani",
    "championName": "Sejuani",
    "profileCompleteness": "EXPLICIT_COMPLETE",
    "appliesStates": [
      {
        "state": "KNOCKUP",
        "source": "ABILITY_Q",
        "abilityKey": "Q",
        "abilityName": "Arctic Assault",
        "reliability": "BASIC_ABILITY",
        "areaOfEffect": true,
        "description": "Arctic Assault (Q) lanza o suspende a los enemigos por el aire."
      },
      {
        "state": "SLOW",
        "source": "ABILITY_W",
        "abilityKey": "W",
        "abilityName": "Winter's Wrath",
        "reliability": "BASIC_ABILITY",
        "areaOfEffect": true,
        "description": "Winter's Wrath (W) ralentiza el movimiento de los objetivos."
      },
      {
        "state": "STUN",
        "source": "ABILITY_E",
        "abilityKey": "E",
        "abilityName": "Permafrost",
        "reliability": "BASIC_ABILITY",
        "areaOfEffect": false,
        "description": "Permafrost (E) aturde a los objetivos impactados."
      },
      {
        "state": "STUN",
        "source": "ABILITY_R",
        "abilityKey": "R",
        "abilityName": "Glacial Prison",
        "reliability": "ULTIMATE",
        "areaOfEffect": true,
        "description": "Glacial Prison (R) aturde a los objetivos impactados."
      },
      {
        "state": "SLOW",
        "source": "ABILITY_R",
        "abilityKey": "R",
        "abilityName": "Glacial Prison",
        "reliability": "ULTIMATE",
        "areaOfEffect": true,
        "description": "Glacial Prison (R) ralentiza el movimiento de los objetivos."
      }
    ],
    "reactsToStates": [],
    "conditionalEffects": []
  },
  "senna": {
    "championId": "senna",
    "championName": "Senna",
    "profileCompleteness": "EXPLICIT_COMPLETE",
    "appliesStates": [
      {
        "state": "ROOT",
        "source": "ABILITY_W",
        "abilityKey": "W",
        "abilityName": "Last Embrace",
        "reliability": "BASIC_ABILITY",
        "areaOfEffect": false,
        "description": "Last Embrace (W) inmoviliza a los objetivos impidiendo su movimiento."
      }
    ],
    "reactsToStates": [],
    "conditionalEffects": []
  },
  "seraphine": {
    "championId": "seraphine",
    "championName": "Seraphine",
    "profileCompleteness": "EXPLICIT_COMPLETE",
    "appliesStates": [
      {
        "state": "SLOW",
        "source": "ABILITY_E",
        "abilityKey": "E",
        "abilityName": "Beat Drop",
        "reliability": "BASIC_ABILITY",
        "areaOfEffect": true,
        "description": "Beat Drop (E) ralentiza a los enemigos en una línea durante 1.25s."
      },
      {
        "state": "CHARM",
        "source": "ABILITY_R",
        "abilityKey": "R",
        "abilityName": "Encore",
        "reliability": "ULTIMATE",
        "areaOfEffect": true,
        "description": "Encore (R) embelesa a todos los enemigos impactados durante 1.25-1.75s, extendiéndose al golpear campeones."
      },
      {
        "state": "SLOW",
        "source": "ABILITY_R",
        "abilityKey": "R",
        "abilityName": "Encore",
        "reliability": "ULTIMATE",
        "areaOfEffect": true,
        "description": "Encore (R) ralentiza a los enemigos embelesados un 40% durante la duración."
      }
    ],
    "reactsToStates": [
      {
        "requiredState": "SLOW",
        "conditionType": "TARGET_SLOWED",
        "source": "ABILITY_E",
        "abilityKey": "E",
        "abilityName": "Beat Drop",
        "description": "Beat Drop inmoviliza si el objetivo ya está ralentizado por un aliado",
        "resultingEffect": "ROOT",
        "intensity": 4
      },
      {
        "requiredState": "ROOT",
        "conditionType": "TARGET_IMMOBILIZED",
        "source": "ABILITY_E",
        "abilityKey": "E",
        "abilityName": "Beat Drop",
        "description": "Beat Drop aturde si el objetivo ya está inmovilizado por un aliado",
        "resultingEffect": "STUN",
        "intensity": 4
      },
      {
        "requiredState": "IMMOBILIZED",
        "conditionType": "TARGET_IMMOBILIZED",
        "source": "ABILITY_E",
        "abilityKey": "E",
        "abilityName": "Beat Drop",
        "description": "Beat Drop aturde directamente a objetivos bajo control de masas de aliados",
        "resultingEffect": "STUN",
        "intensity": 4
      }
    ],
    "conditionalEffects": [
      {
        "triggerState": "SLOW",
        "source": "ABILITY_E",
        "abilityKey": "E",
        "abilityName": "Beat Drop",
        "baseEffect": "ralentización (SLOW)",
        "upgradedEffect": "ROOT",
        "upgradeDescription": "garantizada sin requerir su pasiva de Eco",
        "reliability": "BASIC_ABILITY"
      },
      {
        "triggerState": "ROOT",
        "source": "ABILITY_E",
        "abilityKey": "E",
        "abilityName": "Beat Drop",
        "baseEffect": "inmovilización (ROOT)",
        "upgradedEffect": "STUN",
        "upgradeDescription": "sin requerir su pasiva de Eco",
        "reliability": "BASIC_ABILITY"
      },
      {
        "triggerState": "IMMOBILIZED",
        "source": "ABILITY_E",
        "abilityKey": "E",
        "abilityName": "Beat Drop",
        "baseEffect": "ralentización (SLOW)",
        "upgradedEffect": "STUN",
        "upgradeDescription": "sobre objetivos ya inmovilizados por aliados",
        "reliability": "BASIC_ABILITY"
      }
    ]
  },
  "sett": {
    "championId": "sett",
    "championName": "Sett",
    "profileCompleteness": "EXPLICIT_COMPLETE",
    "appliesStates": [
      {
        "state": "STUN",
        "source": "ABILITY_E",
        "abilityKey": "E",
        "abilityName": "Facebreaker",
        "reliability": "BASIC_ABILITY",
        "areaOfEffect": false,
        "description": "Facebreaker (E) aturde a los objetivos impactados."
      },
      {
        "state": "SLOW",
        "source": "ABILITY_E",
        "abilityKey": "E",
        "abilityName": "Facebreaker",
        "reliability": "BASIC_ABILITY",
        "areaOfEffect": true,
        "description": "Facebreaker (E) ralentiza el movimiento de los objetivos."
      },
      {
        "state": "SLOW",
        "source": "ABILITY_R",
        "abilityKey": "R",
        "abilityName": "The Show Stopper",
        "reliability": "ULTIMATE",
        "areaOfEffect": true,
        "description": "The Show Stopper (R) ralentiza el movimiento de los objetivos."
      }
    ],
    "reactsToStates": [],
    "conditionalEffects": []
  },
  "shaco": {
    "championId": "shaco",
    "championName": "Shaco",
    "profileCompleteness": "EXPLICIT_COMPLETE",
    "appliesStates": [
      {
        "state": "FEAR",
        "source": "ABILITY_W",
        "abilityKey": "W",
        "abilityName": "Jack in the Box",
        "reliability": "BASIC_ABILITY",
        "areaOfEffect": true,
        "description": "Jack in the Box (W) aterroriza (FEAR) a los enemigos cercanos cuando la caja se activa."
      },
      {
        "state": "SLOW",
        "source": "ABILITY_E",
        "abilityKey": "E",
        "abilityName": "Two-Shiv Poison",
        "reliability": "BASIC_ABILITY",
        "areaOfEffect": false,
        "description": "Two-Shiv Poison (E) ralentiza pasivamente con ataques y activamente al arrojar la daga."
      }
    ],
    "reactsToStates": [],
    "conditionalEffects": []
  },
  "shen": {
    "championId": "shen",
    "championName": "Shen",
    "profileCompleteness": "EXPLICIT_COMPLETE",
    "appliesStates": [
      {
        "state": "TAUNT",
        "source": "ABILITY_E",
        "abilityKey": "E",
        "abilityName": "Shadow Dash",
        "reliability": "BASIC_ABILITY",
        "areaOfEffect": true,
        "description": "Shadow Dash (E) se desliza provocando (TAUNT) a todos los enemigos atravesados durante 1.5s."
      },
      {
        "state": "SLOW",
        "source": "ABILITY_Q",
        "abilityKey": "Q",
        "abilityName": "Twilight Assault",
        "reliability": "BASIC_ABILITY",
        "areaOfEffect": true,
        "description": "Twilight Assault (Q) ralentiza el movimiento de los objetivos."
      }
    ],
    "reactsToStates": [],
    "conditionalEffects": [],
    "antiAttack": {
      "abilityKey": "W",
      "abilityName": "Spirit's Refuge",
      "type": "AUTO_BLOCK",
      "durationSeconds": 1.75,
      "description": "Genera un refugio espiritual que bloquea por completo todos los ataques básicos dirigidos contra Shen o aliados en la zona."
    }
  },
  "shyvana": {
    "championId": "shyvana",
    "championName": "Shyvana",
    "profileCompleteness": "EXPLICIT_COMPLETE",
    "appliesStates": [
      {
        "state": "SLOW",
        "source": "ABILITY_E",
        "abilityKey": "E",
        "abilityName": "Flame Breath / Molten Burst",
        "reliability": "BASIC_ABILITY",
        "areaOfEffect": true,
        "description": "Flame Breath (E) marca y en forma de dragón ralentiza el movimiento de los objetivos."
      },
      {
        "state": "DISPLACEMENT",
        "source": "ABILITY_R",
        "abilityKey": "R",
        "abilityName": "Dragon's Descent",
        "reliability": "ULTIMATE",
        "areaOfEffect": true,
        "description": "Dragon's Descent (R) transforma a Shyvana en dragón y arrastra/empuja forzadamente a los enemigos en su trayectoria."
      }
    ],
    "tankBusting": {
      "abilityKey": "E",
      "abilityName": "Flame Breath",
      "mechanism": "PERCENT_MAX_HP_DAMAGE",
      "damageType": "MAGIC",
      "isPercentage": true,
      "amountPercent": 3,
      "description": "Ataques básicos contra objetivos marcados por Flame Breath infligen 3% de la vida máxima como daño mágico en cada impacto."
    },
    "reactsToStates": [],
    "conditionalEffects": []
  },
  "singed": {
    "championId": "singed",
    "championName": "Singed",
    "profileCompleteness": "EXPLICIT_COMPLETE",
    "appliesStates": [
      {
        "state": "POISON",
        "source": "ABILITY_Q",
        "abilityKey": "Q",
        "abilityName": "Poison Trail",
        "reliability": "PERMANENT",
        "areaOfEffect": true,
        "description": "Poison Trail (Q) deja un rastro que envenena continuamente a los objetivos que lo atraviesan."
      },
      {
        "state": "GROUND",
        "source": "ABILITY_W",
        "abilityKey": "W",
        "abilityName": "Mega Adhesive",
        "reliability": "BASIC_ABILITY",
        "areaOfEffect": true,
        "description": "Mega Adhesive (W) aplica anclaje (Ground) impidiendo habilidades de desplazamiento."
      },
      {
        "state": "SLOW",
        "source": "ABILITY_W",
        "abilityKey": "W",
        "abilityName": "Mega Adhesive",
        "reliability": "BASIC_ABILITY",
        "areaOfEffect": true,
        "description": "Mega Adhesive (W) ralentiza un 60% a los enemigos en el charco de pegamento."
      },
      {
        "state": "DISPLACEMENT",
        "source": "ABILITY_E",
        "abilityKey": "E",
        "abilityName": "Fling",
        "reliability": "BASIC_ABILITY",
        "areaOfEffect": false,
        "description": "Fling (E) arroja al enemigo seleccionado por encima de Singed hacia atrás."
      }
    ],
    "reactsToStates": [],
    "conditionalEffects": [],
    "antiDash": {
      "abilityKey": "W",
      "abilityName": "Mega Adhesive",
      "type": "GROUNDING",
      "blocksDashes": true,
      "blocksBlinks": true,
      "description": "Charco viscoso que aplica anclaje (Grounding) y ralentización extrema, inhabilitando todo desplazamiento."
    }
  },
  "sion": {
    "championId": "sion",
    "championName": "Sion",
    "profileCompleteness": "EXPLICIT_COMPLETE",
    "appliesStates": [
      {
        "state": "KNOCKUP",
        "source": "ABILITY_Q",
        "abilityKey": "Q",
        "abilityName": "Decimating Smash",
        "reliability": "BASIC_ABILITY",
        "areaOfEffect": true,
        "description": "Decimating Smash (Q) lanza o suspende a los enemigos por el aire."
      },
      {
        "state": "STUN",
        "source": "ABILITY_Q",
        "abilityKey": "Q",
        "abilityName": "Decimating Smash",
        "reliability": "BASIC_ABILITY",
        "areaOfEffect": true,
        "description": "Decimating Smash (Q) aturde a los objetivos impactados."
      },
      {
        "state": "DISPLACEMENT",
        "source": "ABILITY_E",
        "abilityKey": "E",
        "abilityName": "Roar of the Slayer",
        "reliability": "BASIC_ABILITY",
        "areaOfEffect": true,
        "description": "Roar of the Slayer (E) desplaza o reposiciona forzadamente a los objetivos."
      },
      {
        "state": "SLOW",
        "source": "ABILITY_E",
        "abilityKey": "E",
        "abilityName": "Roar of the Slayer",
        "reliability": "BASIC_ABILITY",
        "areaOfEffect": true,
        "description": "Roar of the Slayer (E) ralentiza el movimiento de los objetivos."
      },
      {
        "state": "KNOCKUP",
        "source": "ABILITY_R",
        "abilityKey": "R",
        "abilityName": "Unstoppable Onslaught",
        "reliability": "ULTIMATE",
        "areaOfEffect": true,
        "description": "Unstoppable Onslaught (R) lanza o suspende a los enemigos por el aire."
      }
    ],
    "reactsToStates": [],
    "conditionalEffects": [],
    "ccImmunity": {
      "abilityKey": "R",
      "abilityName": "Unstoppable Onslaught",
      "type": "UNSTOPPABLE_DURING_CAST",
      "blocksAirborne": true,
      "description": "Carga destructiva a través del mapa totalmente imparable e inmune a interrupciones de control."
    },
    "channeledSpell": {
      "abilityKey": "Q",
      "abilityName": "Decimating Smash",
      "isUltimate": false,
      "canBeInterruptedBySilence": true,
      "description": "Canalización de impacto de hacha que prepara un derribo en área."
    }
  },
  "sivir": {
    "championId": "sivir",
    "championName": "Sivir",
    "profileCompleteness": "EXPLICIT_COMPLETE",
    "appliesStates": [],
    "reactsToStates": [],
    "conditionalEffects": [],
    "spellShield": {
      "abilityKey": "E",
      "abilityName": "Spell Shield",
      "shieldType": "SPELL_SHIELD",
      "description": "Crea una barrera mágica temporal que bloquea la siguiente habilidad hostil enemiga que impacte a Sivir y recupera maná o vida."
    },
    "speedGate": {
      "abilityKey": "R",
      "abilityName": "On The Hunt",
      "description": "Grito de guerra que otorga velocidad de movimiento masiva a todos los aliados cercanos."
    }
  },
  "skarner": {
    "championId": "skarner",
    "championName": "Skarner",
    "profileCompleteness": "EXPLICIT_COMPLETE",
    "appliesStates": [
      {
        "state": "SLOW",
        "source": "ABILITY_Q",
        "abilityKey": "Q",
        "abilityName": "Shattered Earth",
        "reliability": "BASIC_ABILITY",
        "areaOfEffect": true,
        "description": "Shattered Earth (Q) ralentiza a los objetivos al lanzar o golpear con la roca."
      },
      {
        "state": "SLOW",
        "source": "ABILITY_W",
        "abilityKey": "W",
        "abilityName": "Seismic Bastion",
        "reliability": "BASIC_ABILITY",
        "areaOfEffect": true,
        "description": "Seismic Bastion (W) desata una onda de choque que ralentiza a todos los enemigos alrededor."
      },
      {
        "state": "DISPLACEMENT",
        "source": "ABILITY_E",
        "abilityKey": "E",
        "abilityName": "Ixtal's Impact",
        "reliability": "BASIC_ABILITY",
        "areaOfEffect": false,
        "description": "Ixtal's Impact (E) embiste a través del terreno y arrastra/desplaza al primer campeón atrapado."
      },
      {
        "state": "SUPPRESSION",
        "source": "ABILITY_R",
        "abilityKey": "R",
        "abilityName": "Impale",
        "reliability": "ULTIMATE",
        "areaOfEffect": true,
        "description": "Impale (R) suprime totalmente hasta a 3 campeones enemigos durante 1.5s."
      },
      {
        "state": "DISPLACEMENT",
        "source": "ABILITY_R",
        "abilityKey": "R",
        "abilityName": "Impale",
        "reliability": "ULTIMATE",
        "areaOfEffect": true,
        "description": "Impale (R) arrastra y desplaza a los campeones suprimidos junto con Skarner."
      }
    ],
    "reactsToStates": [
      {
        "requiredState": "DISPLACEMENT",
        "conditionType": "ALLY_CREATES_TERRAIN",
        "source": "ABILITY_E",
        "abilityKey": "E",
        "abilityName": "Ixtal's Impact",
        "description": "Estampa y clava a enemigos contra muros de terreno artificial generados por aliados",
        "resultingEffect": "WALL_STUN",
        "intensity": 4
      }
    ],
    "conditionalEffects": [],
    "terrainExploiter": {
      "abilityKey": "E",
      "abilityName": "Ixtal's Impact",
      "description": "Carga sísmica que empuja a un campeón y lo aturde al colisionar contra un muro de terreno."
    }
  },
  "smolder": {
    "championId": "smolder",
    "championName": "Smolder",
    "profileCompleteness": "EXPLICIT_COMPLETE",
    "appliesStates": [
      {
        "state": "SLOW",
        "source": "ABILITY_R",
        "abilityKey": "R",
        "abilityName": "MMOOOMMMM!",
        "reliability": "ULTIMATE",
        "areaOfEffect": true,
        "description": "MMOOOMMMM! (R) ralentiza el movimiento de los objetivos."
      }
    ],
    "reactsToStates": [],
    "conditionalEffects": []
  },
  "sona": {
    "championId": "sona",
    "championName": "Sona",
    "profileCompleteness": "EXPLICIT_COMPLETE",
    "appliesStates": [
      {
        "state": "STUN",
        "source": "ABILITY_R",
        "abilityKey": "R",
        "abilityName": "Crescendo",
        "reliability": "ULTIMATE",
        "areaOfEffect": true,
        "description": "Crescendo (R) aturde a los objetivos impactados."
      }
    ],
    "reactsToStates": [],
    "conditionalEffects": []
  },
  "soraka": {
    "championId": "soraka",
    "championName": "Soraka",
    "profileCompleteness": "EXPLICIT_COMPLETE",
    "appliesStates": [
      {
        "state": "SLOW",
        "source": "ABILITY_Q",
        "abilityKey": "Q",
        "abilityName": "Starcall",
        "reliability": "BASIC_ABILITY",
        "areaOfEffect": true,
        "description": "Starcall (Q) ralentiza el movimiento de los objetivos."
      },
      {
        "state": "SILENCE",
        "source": "ABILITY_E",
        "abilityKey": "E",
        "abilityName": "Equinox",
        "reliability": "BASIC_ABILITY",
        "areaOfEffect": true,
        "description": "Equinox (E) silencia a los objetivos impidiendo lanzar habilidades."
      },
      {
        "state": "ROOT",
        "source": "ABILITY_E",
        "abilityKey": "E",
        "abilityName": "Equinox",
        "reliability": "BASIC_ABILITY",
        "areaOfEffect": true,
        "description": "Equinox (E) inmoviliza a los objetivos impidiendo su movimiento."
      }
    ],
    "reactsToStates": [],
    "conditionalEffects": []
  },
  "swain": {
    "championId": "swain",
    "championName": "Swain",
    "profileCompleteness": "EXPLICIT_COMPLETE",
    "appliesStates": [
      {
        "state": "SLOW",
        "source": "ABILITY_W",
        "abilityKey": "W",
        "abilityName": "Vision of Empire",
        "reliability": "BASIC_ABILITY",
        "areaOfEffect": true,
        "description": "Vision of Empire (W) ralentiza el movimiento de los objetivos."
      },
      {
        "state": "ROOT",
        "source": "ABILITY_E",
        "abilityKey": "E",
        "abilityName": "Nevermove",
        "reliability": "BASIC_ABILITY",
        "areaOfEffect": true,
        "description": "Nevermove (E) inmoviliza a los objetivos impidiendo su movimiento."
      },
      {
        "state": "DISPLACEMENT",
        "source": "ABILITY_E",
        "abilityKey": "E",
        "abilityName": "Nevermove",
        "reliability": "BASIC_ABILITY",
        "areaOfEffect": true,
        "description": "Nevermove (E) desplaza o reposiciona forzadamente a los objetivos."
      },
      {
        "state": "SLOW",
        "source": "ABILITY_R",
        "abilityKey": "R",
        "abilityName": "Demonic Ascension",
        "reliability": "ULTIMATE",
        "areaOfEffect": true,
        "description": "Demonic Ascension (R) ralentiza el movimiento de los objetivos."
      }
    ],
    "reactsToStates": [
      {
        "requiredState": "IMMOBILIZED",
        "conditionType": "TARGET_IMMOBILIZED",
        "source": "PASSIVE",
        "abilityKey": "P",
        "abilityName": "Ravenous Flock",
        "description": "Sinergiza y obtiene almas de objetivos bajo control de masas de aliados",
        "resultingEffect": "SOUL_HARVEST_BURST",
        "intensity": 3
      }
    ],
    "conditionalEffects": []
  },
  "sylas": {
    "championId": "sylas",
    "championName": "Sylas",
    "profileCompleteness": "EXPLICIT_COMPLETE",
    "appliesStates": [
      {
        "state": "DISPLACEMENT",
        "source": "ABILITY_E",
        "abilityKey": "E",
        "abilityName": "Abscond / Abduct",
        "reliability": "BASIC_ABILITY",
        "areaOfEffect": false,
        "description": "Abduct (E2) arroja sus cadenas tirando de sí mismo hacia el enemigo y aturdiendo al objetivo."
      },
      {
        "state": "STUN",
        "source": "ABILITY_E",
        "abilityKey": "E",
        "abilityName": "Abscond / Abduct",
        "reliability": "BASIC_ABILITY",
        "areaOfEffect": false,
        "description": "Abduct (E2) aturde (STUN) brevemente al primer enemigo alcanzado por las cadenas."
      },
      {
        "state": "SLOW",
        "source": "ABILITY_Q",
        "abilityKey": "Q",
        "abilityName": "Chain Lash",
        "reliability": "BASIC_ABILITY",
        "areaOfEffect": true,
        "description": "Chain Lash (Q) ralentiza el movimiento de los objetivos."
      }
    ],
    "reactsToStates": [],
    "conditionalEffects": [],
    "hijacksEnemyUlt": true
  },
  "syndra": {
    "championId": "syndra",
    "championName": "Syndra",
    "profileCompleteness": "EXPLICIT_COMPLETE",
    "appliesStates": [
      {
        "state": "SLOW",
        "source": "ABILITY_W",
        "abilityKey": "W",
        "abilityName": "Force of Will",
        "reliability": "BASIC_ABILITY",
        "areaOfEffect": true,
        "description": "Force of Will (W) ralentiza el movimiento de los objetivos."
      },
      {
        "state": "STUN",
        "source": "ABILITY_E",
        "abilityKey": "E",
        "abilityName": "Scatter the Weak",
        "reliability": "BASIC_ABILITY",
        "areaOfEffect": false,
        "description": "Scatter the Weak (E) aturde a los objetivos impactados."
      },
      {
        "state": "DISPLACEMENT",
        "source": "ABILITY_E",
        "abilityKey": "E",
        "abilityName": "Scatter the Weak",
        "reliability": "BASIC_ABILITY",
        "areaOfEffect": true,
        "description": "Scatter the Weak (E) desplaza o reposiciona forzadamente a los objetivos."
      }
    ],
    "reactsToStates": [],
    "conditionalEffects": []
  },
  "tahmkench": {
    "championId": "tahmkench",
    "championName": "Tahm Kench",
    "profileCompleteness": "EXPLICIT_COMPLETE",
    "appliesStates": [
      {
        "state": "STUN",
        "source": "ABILITY_Q",
        "abilityKey": "Q",
        "abilityName": "Tongue Lash",
        "reliability": "BASIC_ABILITY",
        "areaOfEffect": false,
        "description": "Tongue Lash (Q) aturde a los objetivos impactados."
      },
      {
        "state": "SLOW",
        "source": "ABILITY_Q",
        "abilityKey": "Q",
        "abilityName": "Tongue Lash",
        "reliability": "BASIC_ABILITY",
        "areaOfEffect": false,
        "description": "Tongue Lash (Q) ralentiza el movimiento de los objetivos."
      },
      {
        "state": "KNOCKUP",
        "source": "ABILITY_W",
        "abilityKey": "W",
        "abilityName": "Abyssal Dive",
        "reliability": "BASIC_ABILITY",
        "areaOfEffect": true,
        "description": "Abyssal Dive (W) lanza o suspende a los enemigos por el aire."
      }
    ],
    "reactsToStates": [],
    "conditionalEffects": []
  },
  "taliyah": {
    "championId": "taliyah",
    "championName": "Taliyah",
    "profileCompleteness": "EXPLICIT_COMPLETE",
    "appliesStates": [
      {
        "state": "KNOCKUP",
        "source": "ABILITY_W",
        "abilityKey": "W",
        "abilityName": "Seismic Shove",
        "reliability": "BASIC_ABILITY",
        "areaOfEffect": true,
        "description": "Seismic Shove (W) suspende por el aire (KNOCKUP) y empuja a los objetivos en la dirección elegida."
      },
      {
        "state": "DISPLACEMENT",
        "source": "ABILITY_W",
        "abilityKey": "W",
        "abilityName": "Seismic Shove",
        "reliability": "BASIC_ABILITY",
        "areaOfEffect": true,
        "description": "Seismic Shove (W) desplaza direccionalmente a los objetivos."
      },
      {
        "state": "SLOW",
        "source": "ABILITY_E",
        "abilityKey": "E",
        "abilityName": "Unraveled Earth",
        "reliability": "BASIC_ABILITY",
        "areaOfEffect": true,
        "description": "Unraveled Earth (E) esparce un campo de rocas que ralentiza a los enemigos que caminan sobre él."
      }
    ],
    "reactsToStates": [
      {
        "requiredState": "DISPLACEMENT",
        "conditionType": "ALLY_PROVIDES_DISPLACEMENT",
        "source": "ABILITY_E",
        "abilityKey": "E",
        "abilityName": "Unraveled Earth",
        "description": "Las rocas de Unraveled Earth detonan cuando un enemigo es empujado o desplazado sobre ellas por un aliado",
        "resultingEffect": "BOULDER_DETONATION",
        "intensity": 4
      }
    ],
    "conditionalEffects": [],
    "terrainCreator": {
      "abilityKey": "R",
      "abilityName": "Weaver's Wall",
      "description": "Muro rocoso colosal de terreno continuo que divide zonas de combate y río."
    },
    "antiDash": {
      "abilityKey": "E",
      "abilityName": "Unraveled Earth",
      "type": "DASH_PUNISH",
      "blocksDashes": false,
      "blocksBlinks": false,
      "description": "Campo de rocas reactivas que detonan y aturden a los enemigos que osen deslizarse sobre ellas."
    }
  },
  "talon": {
    "championId": "talon",
    "championName": "Talon",
    "profileCompleteness": "EXPLICIT_COMPLETE",
    "appliesStates": [
      {
        "state": "SLOW",
        "source": "ABILITY_W",
        "abilityKey": "W",
        "abilityName": "Rake",
        "reliability": "BASIC_ABILITY",
        "areaOfEffect": false,
        "description": "Rake (W) ralentiza el movimiento de los objetivos."
      }
    ],
    "reactsToStates": [],
    "conditionalEffects": []
  },
  "taric": {
    "championId": "taric",
    "championName": "Taric",
    "profileCompleteness": "EXPLICIT_COMPLETE",
    "appliesStates": [
      {
        "state": "STUN",
        "source": "ABILITY_E",
        "abilityKey": "E",
        "abilityName": "Dazzle",
        "reliability": "BASIC_ABILITY",
        "areaOfEffect": false,
        "description": "Dazzle (E) aturde a los objetivos impactados."
      }
    ],
    "reactsToStates": [],
    "conditionalEffects": [],
    "invulnerability": {
      "abilityKey": "R",
      "abilityName": "Cosmic Radiance",
      "type": "INVULNERABLE",
      "durationSeconds": 2.5,
      "description": "Tras un breve retardo, baña a todos los aliados cercanos en invulnerabilidad total cósmica."
    },
    "tetheredAbilityProxy": true
  },
  "teemo": {
    "championId": "teemo",
    "championName": "Teemo",
    "profileCompleteness": "EXPLICIT_COMPLETE",
    "appliesStates": [
      {
        "state": "POISON",
        "source": "BASIC_ATTACK",
        "abilityKey": "E",
        "abilityName": "Toxic Shot",
        "reliability": "PERMANENT",
        "areaOfEffect": false,
        "description": "Ataques básicos envenenan continuamente al objetivo en cada impacto (Toxic Shot)."
      },
      {
        "state": "BLIND",
        "source": "ABILITY_Q",
        "abilityKey": "Q",
        "abilityName": "Blinding Dart",
        "reliability": "BASIC_ABILITY",
        "areaOfEffect": false,
        "description": "Blinding Dart (Q) ciega al objetivo impidiendo que sus ataques básicos conecten."
      },
      {
        "state": "POISON",
        "source": "ABILITY_R",
        "abilityKey": "R",
        "abilityName": "Noxious Trap",
        "reliability": "ULTIMATE",
        "areaOfEffect": true,
        "description": "Noxious Trap (R) detona aplicando veneno en área durante 4 segundos."
      },
      {
        "state": "SLOW",
        "source": "ABILITY_R",
        "abilityKey": "R",
        "abilityName": "Noxious Trap",
        "reliability": "ULTIMATE",
        "areaOfEffect": true,
        "description": "Noxious Trap (R) ralentiza a los enemigos alcanzados por la explosión de la seta."
      }
    ],
    "reactsToStates": [],
    "conditionalEffects": [],
    "antiAttack": {
      "abilityKey": "Q",
      "abilityName": "Blinding Dart",
      "type": "BLIND",
      "durationSeconds": 2.5,
      "description": "Ciega al objetivo haciendo que el 100% de sus ataques básicos y efectos de impacto fallen durante la duración."
    }
  },
  "thresh": {
    "championId": "thresh",
    "championName": "Thresh",
    "profileCompleteness": "EXPLICIT_COMPLETE",
    "appliesStates": [
      {
        "state": "DISPLACEMENT",
        "source": "ABILITY_Q",
        "abilityKey": "Q",
        "abilityName": "Death Sentence",
        "reliability": "BASIC_ABILITY",
        "areaOfEffect": false,
        "description": "Death Sentence (Q) desplaza o reposiciona forzadamente a los objetivos."
      }
    ],
    "reactsToStates": [],
    "conditionalEffects": []
  },
  "tristana": {
    "championId": "tristana",
    "championName": "Tristana",
    "profileCompleteness": "EXPLICIT_COMPLETE",
    "appliesStates": [
      {
        "state": "DISPLACEMENT",
        "source": "ABILITY_R",
        "abilityKey": "R",
        "abilityName": "Buster Shot",
        "reliability": "ULTIMATE",
        "areaOfEffect": false,
        "description": "Buster Shot (R) desplaza o reposiciona forzadamente a los objetivos."
      }
    ],
    "reactsToStates": [],
    "conditionalEffects": []
  },
  "trundle": {
    "championId": "trundle",
    "championName": "Trundle",
    "profileCompleteness": "EXPLICIT_COMPLETE",
    "appliesStates": [
      {
        "state": "SLOW",
        "source": "ABILITY_E",
        "abilityKey": "E",
        "abilityName": "Pillar of Ice",
        "reliability": "BASIC_ABILITY",
        "areaOfEffect": false,
        "description": "Pillar of Ice (E) ralentiza el movimiento de los objetivos."
      }
    ],
    "reactsToStates": [],
    "conditionalEffects": [],
    "terrainCreator": {
      "abilityKey": "E",
      "abilityName": "Pillar of Ice",
      "description": "Pilar de hielo que erige terreno artificial y ralentiza intensamente."
    },
    "resistanceShred": {
      "abilityKey": "R",
      "abilityName": "Subjugate",
      "type": "RESISTANCE_STEAL",
      "shredType": "RESISTANCE_STEAL",
      "isPercentage": true,
      "amountPercent": 40,
      "description": "Roba instantáneamente el 40% de la armadura, resistencia mágica y vida del objetivo."
    }
  },
  "tryndamere": {
    "championId": "tryndamere",
    "championName": "Tryndamere",
    "profileCompleteness": "EXPLICIT_COMPLETE",
    "appliesStates": [
      {
        "state": "SLOW",
        "source": "ABILITY_W",
        "abilityKey": "W",
        "abilityName": "Mocking Shout",
        "reliability": "BASIC_ABILITY",
        "areaOfEffect": true,
        "description": "Mocking Shout (W) ralentiza un 30-60% durante 4s a los enemigos que dan la espalda a Tryndamere."
      }
    ],
    "reactsToStates": [],
    "conditionalEffects": [],
    "invulnerability": {
      "abilityKey": "R",
      "abilityName": "Undying Rage",
      "type": "DEATH_PREVENTION",
      "durationSeconds": 5,
      "description": "Inmunidad a la muerte durante 5 segundos, impidiendo que su vida caiga por debajo de 1 punto de vida."
    }
  },
  "twistedfate": {
    "championId": "twistedfate",
    "championName": "Twisted Fate",
    "profileCompleteness": "EXPLICIT_COMPLETE",
    "appliesStates": [
      {
        "state": "STUN",
        "source": "ABILITY_W",
        "abilityKey": "W",
        "abilityName": "Pick a Card (Gold Card)",
        "reliability": "BASIC_ABILITY",
        "areaOfEffect": false,
        "description": "Pick a Card (W - Carta Dorada) aturde al objetivo impactado con ataque básico durante 1-2s."
      },
      {
        "state": "SLOW",
        "source": "ABILITY_W",
        "abilityKey": "W",
        "abilityName": "Pick a Card (Red Card)",
        "reliability": "BASIC_ABILITY",
        "areaOfEffect": true,
        "description": "Pick a Card (W - Carta Roja) ralentiza a los enemigos en el área de impacto un 30-50%."
      }
    ],
    "reactsToStates": [],
    "conditionalEffects": [],
    "pokeProfile": {
      "hasLongRangePoke": true,
      "damageType": "MAGIC",
      "primaryAbility": "Wild Cards (Q)",
      "effectiveRange": 1450
    },
    "trueSight": {
      "abilityKey": "R",
      "abilityName": "Destiny",
      "revealsStealth": true,
      "description": "Otorga visión verdadera global revelando a todos los campeones enemigos e invisibilidades en todo el mapa.",
      "isGlobal": true
    }
  },
  "twitch": {
    "championId": "twitch",
    "championName": "Twitch",
    "profileCompleteness": "EXPLICIT_COMPLETE",
    "appliesStates": [
      {
        "state": "POISON",
        "source": "BASIC_ATTACK",
        "abilityKey": "P",
        "abilityName": "Deadly Venom",
        "reliability": "PERMANENT",
        "areaOfEffect": false,
        "description": "Ataques básicos aplican acumulación de veneno letal continuo (Deadly Venom) de daño verdadero."
      },
      {
        "state": "POISON",
        "source": "ABILITY_W",
        "abilityKey": "W",
        "abilityName": "Venom Cask",
        "reliability": "BASIC_ABILITY",
        "areaOfEffect": true,
        "description": "Venom Cask (W) aplica veneno tóxico continuo a los enemigos en el área."
      },
      {
        "state": "SLOW",
        "source": "ABILITY_W",
        "abilityKey": "W",
        "abilityName": "Venom Cask",
        "reliability": "BASIC_ABILITY",
        "areaOfEffect": true,
        "description": "Venom Cask (W) ralentiza a los enemigos dentro del tonel de veneno un 30-50%."
      }
    ],
    "reactsToStates": [],
    "conditionalEffects": []
  },
  "udyr": {
    "championId": "udyr",
    "championName": "Udyr",
    "profileCompleteness": "EXPLICIT_COMPLETE",
    "appliesStates": [
      {
        "state": "STUN",
        "source": "ABILITY_E",
        "abilityKey": "E",
        "abilityName": "Blazing Stampede",
        "reliability": "BASIC_ABILITY",
        "areaOfEffect": false,
        "description": "Blazing Stampede (E) aturde durante 0.75s al objetivo con el primer ataque básico en posición de estampida."
      },
      {
        "state": "SLOW",
        "source": "ABILITY_R",
        "abilityKey": "R",
        "abilityName": "Wingborne Storm",
        "reliability": "BASIC_ABILITY",
        "areaOfEffect": true,
        "description": "Wingborne Storm (R) genera una tormenta de hielo que ralentiza un 15-30% a los enemigos en el vórtice."
      }
    ],
    "reactsToStates": [],
    "conditionalEffects": [],
    "ccImmunity": {
      "abilityKey": "E",
      "abilityName": "Blazing Stampede (Despertada)",
      "type": "UNSTOPPABLE_DURING_CAST",
      "blocksAirborne": true,
      "description": "Al potenciar Estampida Ardiente con la pasiva despertada, Udyr obtiene inmunidad breve a desplazamientos y control de masas."
    }
  },
  "urgot": {
    "championId": "urgot",
    "championName": "Urgot",
    "profileCompleteness": "EXPLICIT_COMPLETE",
    "appliesStates": [
      {
        "state": "SUPPRESSION",
        "source": "ABILITY_R",
        "abilityKey": "R",
        "abilityName": "Fear Beyond Death",
        "reliability": "ULTIMATE",
        "areaOfEffect": false,
        "description": "Fear Beyond Death (R) dispara un taladro químico que ralentiza y suprime (SUPPRESSION) al objetivo para arrastrarlo y ejecutarlo si cae bajo el 25% de vida."
      },
      {
        "state": "FEAR",
        "source": "ABILITY_R",
        "abilityKey": "R",
        "abilityName": "Fear Beyond Death",
        "reliability": "ULTIMATE",
        "areaOfEffect": true,
        "description": "Fear Beyond Death (R) aterroriza (FEAR) en área a todos los enemigos cercanos al ejecutar con éxito a su víctima."
      },
      {
        "state": "DISPLACEMENT",
        "source": "ABILITY_E",
        "abilityKey": "E",
        "abilityName": "Disdain",
        "reliability": "BASIC_ABILITY",
        "areaOfEffect": false,
        "description": "Disdain (E) se abalanza hacia adelante, lanzando al primer campeón impactado hacia atrás (DISPLACEMENT) y aturdiéndolo brevemente."
      },
      {
        "state": "STUN",
        "source": "ABILITY_E",
        "abilityKey": "E",
        "abilityName": "Disdain",
        "reliability": "BASIC_ABILITY",
        "areaOfEffect": false,
        "description": "Disdain (E) aturde (STUN) brevemente al objetivo tras lanzarlo por el aire."
      },
      {
        "state": "SLOW",
        "source": "ABILITY_Q",
        "abilityKey": "Q",
        "abilityName": "Corrosive Charge",
        "reliability": "BASIC_ABILITY",
        "areaOfEffect": true,
        "description": "Corrosive Charge (Q) ralentiza el movimiento de los objetivos."
      }
    ],
    "reactsToStates": [],
    "conditionalEffects": []
  },
  "varus": {
    "championId": "varus",
    "championName": "Varus",
    "profileCompleteness": "EXPLICIT_COMPLETE",
    "appliesStates": [
      {
        "state": "ROOT",
        "source": "ABILITY_R",
        "abilityKey": "R",
        "abilityName": "Chain of Corruption",
        "reliability": "ULTIMATE",
        "areaOfEffect": true,
        "description": "Chain of Corruption (R) inmoviliza (ROOT) durante 2s al primer campeón impactado y se propaga a campeones cercanos."
      },
      {
        "state": "SLOW",
        "source": "ABILITY_E",
        "abilityKey": "E",
        "abilityName": "Hail of Arrows",
        "reliability": "BASIC_ABILITY",
        "areaOfEffect": true,
        "description": "Hail of Arrows (E) ralentiza a los enemigos en el área profanada un 30-46%."
      },
      {
        "state": "ANTI_HEAL",
        "source": "ABILITY_E",
        "abilityKey": "E",
        "abilityName": "Hail of Arrows",
        "reliability": "BASIC_ABILITY",
        "areaOfEffect": true,
        "conditionality": "HIT_CONDITION",
        "description": "Hail of Arrows (E) aplica Heridas Graves reduciendo la curación en el área profanada."
      }
    ],
    "reactsToStates": [],
    "conditionalEffects": [],
    "pokeProfile": {
      "hasLongRangePoke": true,
      "damageType": "PHYSICAL",
      "primaryAbility": "Piercing Arrow (Q)",
      "effectiveRange": 1600
    }
  },
  "vayne": {
    "championId": "vayne",
    "championName": "Vayne",
    "profileCompleteness": "EXPLICIT_COMPLETE",
    "appliesStates": [
      {
        "state": "DISPLACEMENT",
        "source": "ABILITY_E",
        "abilityKey": "E",
        "abilityName": "Condemn",
        "reliability": "BASIC_ABILITY",
        "areaOfEffect": false,
        "description": "Condemn (E) dispara un proyectil pesado que empuja y desplaza hacia atrás al objetivo."
      }
    ],
    "reactsToStates": [
      {
        "requiredState": "DISPLACEMENT",
        "conditionType": "ALLY_CREATES_TERRAIN",
        "source": "ABILITY_E",
        "abilityKey": "E",
        "abilityName": "Condemn",
        "description": "Fija y aturde a rivales contra muros de terreno artificial generados por aliados",
        "resultingEffect": "WALL_STUN",
        "intensity": 4
      }
    ],
    "conditionalEffects": [],
    "terrainExploiter": {
      "abilityKey": "E",
      "abilityName": "Condemn",
      "description": "Disparo pesado que aturde al objetivo si es empujado y fijado contra un muro de terreno."
    },
    "tankBusting": {
      "abilityKey": "W",
      "abilityName": "Silver Bolts",
      "mechanism": "PERCENT_MAX_HP_DAMAGE",
      "damageType": "TRUE",
      "isPercentage": true,
      "amountPercent": 10,
      "description": "Cada tercer ataque consecutivo inflige daño verdadero porcentual de la vida máxima que ignora el 100% de las defensas."
    }
  },
  "veigar": {
    "championId": "veigar",
    "championName": "Veigar",
    "profileCompleteness": "EXPLICIT_COMPLETE",
    "appliesStates": [
      {
        "state": "STUN",
        "source": "ABILITY_E",
        "abilityKey": "E",
        "abilityName": "Event Horizon",
        "reliability": "BASIC_ABILITY",
        "areaOfEffect": false,
        "description": "Event Horizon (E) aturde a los objetivos impactados."
      }
    ],
    "reactsToStates": [],
    "conditionalEffects": []
  },
  "velkoz": {
    "championId": "velkoz",
    "championName": "Vel'Koz",
    "profileCompleteness": "EXPLICIT_COMPLETE",
    "appliesStates": [
      {
        "state": "SLOW",
        "source": "ABILITY_Q",
        "abilityKey": "Q",
        "abilityName": "Plasma Fission",
        "reliability": "BASIC_ABILITY",
        "areaOfEffect": false,
        "description": "Plasma Fission (Q) ralentiza el movimiento de los objetivos."
      },
      {
        "state": "KNOCKUP",
        "source": "ABILITY_E",
        "abilityKey": "E",
        "abilityName": "Tectonic Disruption",
        "reliability": "BASIC_ABILITY",
        "areaOfEffect": true,
        "description": "Tectonic Disruption (E) lanza o suspende a los enemigos por el aire."
      }
    ],
    "reactsToStates": [],
    "conditionalEffects": [],
    "abilityDeliveries": [
      {
        "abilityKey": "Q",
        "abilityName": "Plasma Fission",
        "deliveryType": "PROJECTILE",
        "isBlockableByProjectileWall": true,
        "description": "Disparo de plasma proyectil divisible en 90 grados, bloqueable por muros de viento."
      },
      {
        "abilityKey": "W",
        "abilityName": "Void Rift",
        "deliveryType": "PROJECTILE",
        "isBlockableByProjectileWall": true,
        "description": "Apertura dimensional con proyectil inicial interceptable."
      },
      {
        "abilityKey": "E",
        "abilityName": "Tectonic Disruption",
        "deliveryType": "AREA",
        "isBlockableByProjectileWall": false,
        "description": "Detonación circular en área que surge del suelo, no interceptable por muros de viento."
      },
      {
        "abilityKey": "R",
        "abilityName": "Life Form Disintegration Ray",
        "deliveryType": "BEAM",
        "isBlockableByProjectileWall": false,
        "description": "Rayo láser canalizado continuo (BEAM) que atraviesa e ignora por completo cualquier muro de viento o interceptor de proyectiles."
      }
    ],
    "pokeProfile": {
      "hasLongRangePoke": true,
      "damageType": "MAGIC",
      "primaryAbility": "Plasma Fission (Q) y Void Rift (W)",
      "projectileAbilities": "Plasma Fission (Q) y Void Rift (W)",
      "nonProjectileAbilities": "Life Form Disintegration Ray (R) [Rayo canalizado continuo no interceptable]",
      "effectiveRange": 1400
    },
    "channeledSpell": {
      "abilityKey": "R",
      "abilityName": "Life Form Disintegration Ray",
      "isUltimate": true,
      "canBeInterruptedBySilence": true,
      "description": "Rayo desintegrador de canalización continua de daño mágico y verdadero."
    }
  },
  "vex": {
    "championId": "vex",
    "championName": "Vex",
    "profileCompleteness": "EXPLICIT_COMPLETE",
    "appliesStates": [
      {
        "state": "FEAR",
        "source": "PASSIVE",
        "abilityKey": "P",
        "abilityName": "Doom 'n Gloom",
        "reliability": "CONDITIONAL",
        "areaOfEffect": true,
        "description": "Doom (P) aterroriza (FEAR) a los enemigos impactados por la siguiente habilidad básica cuando Doom está cargado."
      },
      {
        "state": "SLOW",
        "source": "ABILITY_E",
        "abilityKey": "E",
        "abilityName": "Looming Darkness",
        "reliability": "BASIC_ABILITY",
        "areaOfEffect": true,
        "description": "Looming Darkness (E) ralentiza a los enemigos en el área de impacto."
      }
    ],
    "reactsToStates": [],
    "conditionalEffects": [],
    "antiDash": {
      "abilityKey": "P",
      "abilityName": "Doom 'n Gloom",
      "type": "DASH_PUNISH",
      "blocksDashes": false,
      "blocksBlinks": false,
      "description": "Marca a los enemigos que se desplazan otorgando daño bonus e interrumpiéndolos con temor pasivo."
    }
  },
  "vi": {
    "championId": "vi",
    "championName": "Vi",
    "profileCompleteness": "EXPLICIT_COMPLETE",
    "appliesStates": [
      {
        "state": "KNOCKUP",
        "source": "ABILITY_Q",
        "abilityKey": "Q",
        "abilityName": "Vault Breaker",
        "reliability": "BASIC_ABILITY",
        "areaOfEffect": true,
        "description": "Vault Breaker (Q) lanza o suspende a los enemigos por el aire."
      },
      {
        "state": "DISPLACEMENT",
        "source": "ABILITY_Q",
        "abilityKey": "Q",
        "abilityName": "Vault Breaker",
        "reliability": "BASIC_ABILITY",
        "areaOfEffect": true,
        "description": "Vault Breaker (Q) desplaza o reposiciona forzadamente a los objetivos."
      },
      {
        "state": "KNOCKUP",
        "source": "ABILITY_R",
        "abilityKey": "R",
        "abilityName": "Cease and Desist",
        "reliability": "ULTIMATE",
        "areaOfEffect": true,
        "description": "Cease and Desist (R) lanza o suspende a los enemigos por el aire."
      },
      {
        "state": "DISPLACEMENT",
        "source": "ABILITY_R",
        "abilityKey": "R",
        "abilityName": "Cease and Desist",
        "reliability": "ULTIMATE",
        "areaOfEffect": false,
        "description": "Cease and Desist (R) desplaza o reposiciona forzadamente a los objetivos."
      }
    ],
    "reactsToStates": [],
    "conditionalEffects": [],
    "resistanceShred": {
      "abilityKey": "W",
      "abilityName": "Denting Blows",
      "type": "ARMOR_REDUCTION",
      "shredType": "ARMOR_REDUCTION",
      "isPercentage": true,
      "amountPercent": 20,
      "description": "Cada tercer impacto destruye el 20% de la armadura total del objetivo."
    }
  },
  "viego": {
    "championId": "viego",
    "championName": "Viego",
    "profileCompleteness": "EXPLICIT_COMPLETE",
    "appliesStates": [
      {
        "state": "STUN",
        "source": "ABILITY_W",
        "abilityKey": "W",
        "abilityName": "Spectral Maw",
        "reliability": "BASIC_ABILITY",
        "areaOfEffect": false,
        "description": "Spectral Maw (W) aturde a los objetivos impactados."
      }
    ],
    "reactsToStates": [],
    "conditionalEffects": []
  },
  "viktor": {
    "championId": "viktor",
    "championName": "Viktor",
    "profileCompleteness": "EXPLICIT_COMPLETE",
    "appliesStates": [
      {
        "state": "STUN",
        "source": "ABILITY_W",
        "abilityKey": "W",
        "abilityName": "Gravity Field",
        "reliability": "BASIC_ABILITY",
        "areaOfEffect": true,
        "description": "Gravity Field (W) aturde a los objetivos impactados."
      },
      {
        "state": "SLOW",
        "source": "ABILITY_W",
        "abilityKey": "W",
        "abilityName": "Gravity Field",
        "reliability": "BASIC_ABILITY",
        "areaOfEffect": true,
        "description": "Gravity Field (W) ralentiza el movimiento de los objetivos."
      }
    ],
    "reactsToStates": [],
    "conditionalEffects": []
  },
  "vladimir": {
    "championId": "vladimir",
    "championName": "Vladimir",
    "profileCompleteness": "EXPLICIT_COMPLETE",
    "appliesStates": [
      {
        "state": "SLOW",
        "source": "ABILITY_W",
        "abilityKey": "W",
        "abilityName": "Sanguine Pool",
        "reliability": "BASIC_ABILITY",
        "areaOfEffect": true,
        "description": "Sanguine Pool (W) ralentiza el movimiento de los objetivos."
      }
    ],
    "reactsToStates": [],
    "conditionalEffects": [],
    "invulnerability": {
      "abilityKey": "W",
      "abilityName": "Sanguine Pool",
      "type": "UNTARGETABLE",
      "durationSeconds": 2,
      "description": "Se sumerge volviéndose inobjetable e inmune a impactos directos y habilidades enemigas."
    }
  },
  "volibear": {
    "championId": "volibear",
    "championName": "Volibear",
    "profileCompleteness": "EXPLICIT_COMPLETE",
    "appliesStates": [
      {
        "state": "STUN",
        "source": "ABILITY_Q",
        "abilityKey": "Q",
        "abilityName": "Thundering Smash",
        "reliability": "BASIC_ABILITY",
        "areaOfEffect": false,
        "description": "Thundering Smash (Q) aturde a los objetivos impactados."
      },
      {
        "state": "SLOW",
        "source": "ABILITY_E",
        "abilityKey": "E",
        "abilityName": "Sky Splitter",
        "reliability": "BASIC_ABILITY",
        "areaOfEffect": true,
        "description": "Sky Splitter (E) ralentiza el movimiento de los objetivos."
      },
      {
        "state": "SLOW",
        "source": "ABILITY_R",
        "abilityKey": "R",
        "abilityName": "Stormbringer",
        "reliability": "ULTIMATE",
        "areaOfEffect": true,
        "description": "Stormbringer (R) ralentiza el movimiento de los objetivos."
      }
    ],
    "reactsToStates": [],
    "conditionalEffects": []
  },
  "warwick": {
    "championId": "warwick",
    "championName": "Warwick",
    "profileCompleteness": "EXPLICIT_COMPLETE",
    "appliesStates": [
      {
        "state": "FEAR",
        "source": "ABILITY_E",
        "abilityKey": "E",
        "abilityName": "Primal Howl",
        "reliability": "BASIC_ABILITY",
        "areaOfEffect": true,
        "description": "Primal Howl (E) aterroriza (FEAR) a todos los enemigos cercanos durante 1s tras aullar."
      },
      {
        "state": "SUPPRESSION",
        "source": "ABILITY_R",
        "abilityKey": "R",
        "abilityName": "Infinite Duress",
        "reliability": "ULTIMATE",
        "areaOfEffect": false,
        "description": "Infinite Duress (R) se abalanza y suprime totalmente al objetivo durante 1.5s."
      }
    ],
    "reactsToStates": [],
    "conditionalEffects": [],
    "ccImmunity": {
      "abilityKey": "R",
      "abilityName": "Infinite Duress",
      "type": "UNSTOPPABLE_DURING_CAST",
      "blocksAirborne": true,
      "description": "Imparable durante el salto inicial de Infinite Duress (R) y resistente a desplazamientos durante el agarre de Q."
    },
    "channeledSpell": {
      "abilityKey": "R",
      "abilityName": "Infinite Duress",
      "isUltimate": true,
      "canBeInterruptedBySilence": true,
      "description": "Canalización de supresión y zarpazos continuos sobre el objetivo."
    }
  },
  "xayah": {
    "championId": "xayah",
    "championName": "Xayah",
    "profileCompleteness": "EXPLICIT_COMPLETE",
    "appliesStates": [
      {
        "state": "ROOT",
        "source": "ABILITY_E",
        "abilityKey": "E",
        "abilityName": "Bladecaller",
        "reliability": "BASIC_ABILITY",
        "areaOfEffect": true,
        "description": "Bladecaller (E) inmoviliza a los objetivos impidiendo su movimiento."
      }
    ],
    "reactsToStates": [],
    "conditionalEffects": [],
    "loversDuoPartner": "rakan"
  },
  "xerath": {
    "championId": "xerath",
    "championName": "Xerath",
    "profileCompleteness": "EXPLICIT_COMPLETE",
    "appliesStates": [
      {
        "state": "SLOW",
        "source": "ABILITY_W",
        "abilityKey": "W",
        "abilityName": "Eye of Destruction",
        "reliability": "BASIC_ABILITY",
        "areaOfEffect": true,
        "description": "Eye of Destruction (W) ralentiza el movimiento de los objetivos."
      },
      {
        "state": "STUN",
        "source": "ABILITY_E",
        "abilityKey": "E",
        "abilityName": "Shocking Orb",
        "reliability": "BASIC_ABILITY",
        "areaOfEffect": false,
        "description": "Shocking Orb (E) aturde a los objetivos impactados."
      }
    ],
    "reactsToStates": [],
    "conditionalEffects": [],
    "pokeProfile": {
      "hasLongRangePoke": true,
      "damageType": "MAGIC",
      "primaryAbility": "Arcanopulse (Q) y Rite of the Arcane (R)",
      "effectiveRange": 1450
    }
  },
  "xinzhao": {
    "championId": "xinzhao",
    "championName": "Xin Zhao",
    "profileCompleteness": "EXPLICIT_COMPLETE",
    "appliesStates": [
      {
        "state": "KNOCKUP",
        "source": "ABILITY_Q",
        "abilityKey": "Q",
        "abilityName": "Three Talon Strike",
        "reliability": "BASIC_ABILITY",
        "areaOfEffect": false,
        "description": "Three Talon Strike (Q) lanza o suspende a los enemigos por el aire."
      },
      {
        "state": "SLOW",
        "source": "ABILITY_W",
        "abilityKey": "W",
        "abilityName": "Wind Becomes Lightning",
        "reliability": "BASIC_ABILITY",
        "areaOfEffect": true,
        "description": "Wind Becomes Lightning (W) ralentiza el movimiento de los objetivos."
      },
      {
        "state": "SLOW",
        "source": "ABILITY_E",
        "abilityKey": "E",
        "abilityName": "Audacious Charge",
        "reliability": "BASIC_ABILITY",
        "areaOfEffect": true,
        "description": "Audacious Charge (E) ralentiza el movimiento de los objetivos."
      },
      {
        "state": "DISPLACEMENT",
        "source": "ABILITY_R",
        "abilityKey": "R",
        "abilityName": "Crescent Guard",
        "reliability": "ULTIMATE",
        "areaOfEffect": true,
        "description": "Crescent Guard (R) desplaza o reposiciona forzadamente a los objetivos."
      }
    ],
    "reactsToStates": [],
    "conditionalEffects": []
  },
  "yasuo": {
    "championId": "yasuo",
    "championName": "Yasuo",
    "profileCompleteness": "EXPLICIT_COMPLETE",
    "appliesStates": [
      {
        "state": "KNOCKUP",
        "source": "ABILITY_Q",
        "abilityKey": "Q",
        "abilityName": "Steel Tempest (Whirlwind)",
        "reliability": "CONDITIONAL",
        "areaOfEffect": true,
        "description": "Steel Tempest (Q3) desata un tornado que suspende en el aire (KNOCKUP) durante 0.75-0.9s."
      }
    ],
    "reactsToStates": [
      {
        "requiredState": "KNOCKUP",
        "conditionType": "TARGET_AIRBORNE",
        "source": "ABILITY_R",
        "abilityKey": "R",
        "abilityName": "Last Breath",
        "description": "Last Breath requiere que un objetivo esté en el aire para activarse",
        "resultingEffect": "AIRBORNE_EXTENSION_ARMOR_PEN",
        "intensity": 5
      }
    ],
    "conditionalEffects": [],
    "projectileWall": {
      "abilityKey": "W",
      "abilityName": "Wind Wall",
      "type": "WIND_WALL",
      "blocksProjectiles": true,
      "description": "Barrera direccional que puede interceptar proyectiles hostiles que colisionan con su trayectoria durante su vigencia."
    }
  },
  "yone": {
    "championId": "yone",
    "championName": "Yone",
    "profileCompleteness": "EXPLICIT_COMPLETE",
    "appliesStates": [
      {
        "state": "KNOCKUP",
        "source": "ABILITY_Q",
        "abilityKey": "Q",
        "abilityName": "Mortal Steel (Q3)",
        "reliability": "CONDITIONAL",
        "areaOfEffect": true,
        "description": "Mortal Steel (Q3 tras 2 acumulaciones de Tempestad Recolectora) desata una ráfaga con desplazamiento que suspende en el aire (KNOCKUP)."
      },
      {
        "state": "KNOCKUP",
        "source": "ABILITY_R",
        "abilityKey": "R",
        "abilityName": "Fate Sealed",
        "reliability": "ULTIMATE",
        "areaOfEffect": true,
        "description": "Fate Sealed (R) lanza o suspende a los enemigos por el aire."
      },
      {
        "state": "DISPLACEMENT",
        "source": "ABILITY_R",
        "abilityKey": "R",
        "abilityName": "Fate Sealed",
        "reliability": "ULTIMATE",
        "areaOfEffect": true,
        "description": "Fate Sealed (R) desplaza o reposiciona forzadamente a los objetivos."
      }
    ],
    "reactsToStates": [],
    "conditionalEffects": []
  },
  "yorick": {
    "championId": "yorick",
    "championName": "Yorick",
    "profileCompleteness": "EXPLICIT_COMPLETE",
    "appliesStates": [
      {
        "state": "SLOW",
        "source": "ABILITY_E",
        "abilityKey": "E",
        "abilityName": "Mourning Mist",
        "reliability": "BASIC_ABILITY",
        "areaOfEffect": true,
        "description": "Mourning Mist (E) ralentiza el movimiento de los objetivos."
      }
    ],
    "reactsToStates": [],
    "conditionalEffects": [],
    "terrainCreator": {
      "abilityKey": "W",
      "abilityName": "Dark Procession",
      "description": "Muro circular de espíritus que genera terreno destructible."
    }
  },
  "yunara": {
    "championId": "yunara",
    "championName": "Yunara",
    "profileCompleteness": "EXPLICIT_COMPLETE",
    "appliesStates": [
      {
        "state": "SLOW",
        "source": "ABILITY_W",
        "abilityKey": "W",
        "abilityName": "Arc of Judgment | Arc of Ruin",
        "reliability": "BASIC_ABILITY",
        "areaOfEffect": true,
        "description": "Arc of Judgment | Arc of Ruin (W) ralentiza el movimiento de los objetivos."
      }
    ],
    "reactsToStates": [],
    "conditionalEffects": []
  },
  "yuumi": {
    "championId": "yuumi",
    "championName": "Yuumi",
    "profileCompleteness": "EXPLICIT_COMPLETE",
    "appliesStates": [
      {
        "state": "SLOW",
        "source": "ABILITY_Q",
        "abilityKey": "Q",
        "abilityName": "Prowling Projectile",
        "reliability": "BASIC_ABILITY",
        "areaOfEffect": false,
        "description": "Prowling Projectile (Q) ralentiza el movimiento de los objetivos."
      }
    ],
    "reactsToStates": [],
    "conditionalEffects": []
  },
  "zaahen": {
    "championId": "zaahen",
    "championName": "Zaahen",
    "profileCompleteness": "EXPLICIT_COMPLETE",
    "appliesStates": [
      {
        "state": "DISPLACEMENT",
        "source": "ABILITY_W",
        "abilityKey": "W",
        "abilityName": "Dreaded Return",
        "reliability": "BASIC_ABILITY",
        "areaOfEffect": true,
        "description": "Dreaded Return (W) desplaza o reposiciona forzadamente a los objetivos."
      }
    ],
    "reactsToStates": [],
    "conditionalEffects": []
  },
  "zac": {
    "championId": "zac",
    "championName": "Zac",
    "profileCompleteness": "EXPLICIT_COMPLETE",
    "appliesStates": [
      {
        "state": "KNOCKUP",
        "source": "ABILITY_E",
        "abilityKey": "E",
        "abilityName": "Elastic Slingshot",
        "reliability": "BASIC_ABILITY",
        "areaOfEffect": false,
        "description": "Elastic Slingshot (E) lanza o suspende a los enemigos por el aire."
      },
      {
        "state": "KNOCKUP",
        "source": "ABILITY_R",
        "abilityKey": "R",
        "abilityName": "Let's Bounce!",
        "reliability": "ULTIMATE",
        "areaOfEffect": true,
        "description": "Let's Bounce! (R) lanza o suspende a los enemigos por el aire."
      },
      {
        "state": "SLOW",
        "source": "ABILITY_R",
        "abilityKey": "R",
        "abilityName": "Let's Bounce!",
        "reliability": "ULTIMATE",
        "areaOfEffect": true,
        "description": "Let's Bounce! (R) ralentiza el movimiento de los objetivos."
      }
    ],
    "reactsToStates": [],
    "conditionalEffects": []
  },
  "zed": {
    "championId": "zed",
    "championName": "Zed",
    "profileCompleteness": "EXPLICIT_COMPLETE",
    "appliesStates": [
      {
        "state": "SLOW",
        "source": "ABILITY_E",
        "abilityKey": "E",
        "abilityName": "Shadow Slash",
        "reliability": "BASIC_ABILITY",
        "areaOfEffect": true,
        "description": "Shadow Slash (E) ralentiza el movimiento de los objetivos."
      }
    ],
    "reactsToStates": [],
    "conditionalEffects": []
  },
  "zeri": {
    "championId": "zeri",
    "championName": "Zeri",
    "profileCompleteness": "EXPLICIT_COMPLETE",
    "appliesStates": [
      {
        "state": "SLOW",
        "source": "ABILITY_W",
        "abilityKey": "W",
        "abilityName": "Ultrashock Laser",
        "reliability": "BASIC_ABILITY",
        "areaOfEffect": false,
        "description": "Ultrashock Laser (W) ralentiza el movimiento de los objetivos."
      }
    ],
    "reactsToStates": [],
    "conditionalEffects": []
  },
  "ziggs": {
    "championId": "ziggs",
    "championName": "Ziggs",
    "profileCompleteness": "EXPLICIT_COMPLETE",
    "appliesStates": [
      {
        "state": "DISPLACEMENT",
        "source": "ABILITY_W",
        "abilityKey": "W",
        "abilityName": "Satchel Charge",
        "reliability": "BASIC_ABILITY",
        "areaOfEffect": true,
        "description": "Satchel Charge (W) desplaza o reposiciona forzadamente a los objetivos."
      },
      {
        "state": "SLOW",
        "source": "ABILITY_E",
        "abilityKey": "E",
        "abilityName": "Hexplosive Minefield",
        "reliability": "BASIC_ABILITY",
        "areaOfEffect": false,
        "description": "Hexplosive Minefield (E) ralentiza el movimiento de los objetivos."
      }
    ],
    "reactsToStates": [],
    "conditionalEffects": [],
    "pokeProfile": {
      "hasLongRangePoke": true,
      "damageType": "MAGIC",
      "primaryAbility": "Bouncing Bomb (Q) y Mega Inferno Bomb (R)",
      "effectiveRange": 1400
    }
  },
  "zilean": {
    "championId": "zilean",
    "championName": "Zilean",
    "profileCompleteness": "EXPLICIT_COMPLETE",
    "appliesStates": [
      {
        "state": "STUN",
        "source": "ABILITY_Q",
        "abilityKey": "Q",
        "abilityName": "Time Bomb",
        "reliability": "BASIC_ABILITY",
        "areaOfEffect": true,
        "description": "Time Bomb (Q) aturde a los objetivos impactados."
      },
      {
        "state": "SLOW",
        "source": "ABILITY_E",
        "abilityKey": "E",
        "abilityName": "Time Warp",
        "reliability": "BASIC_ABILITY",
        "areaOfEffect": false,
        "description": "Time Warp (E) ralentiza el movimiento de los objetivos."
      }
    ],
    "reactsToStates": [],
    "conditionalEffects": [],
    "invulnerability": {
      "abilityKey": "R",
      "abilityName": "Chronoshift",
      "type": "DEATH_PREVENTION",
      "durationSeconds": 5,
      "description": "Marca temporal que resucita al objetivo con alta salud si recibe daño letal dentro de su vigencia."
    }
  },
  "zoe": {
    "championId": "zoe",
    "championName": "Zoe",
    "profileCompleteness": "EXPLICIT_COMPLETE",
    "appliesStates": [
      {
        "state": "SLEEP",
        "source": "ABILITY_E",
        "abilityKey": "E",
        "abilityName": "Sleepy Trouble Bubble",
        "reliability": "BASIC_ABILITY",
        "areaOfEffect": false,
        "description": "Sleepy Trouble Bubble (E) aplica somnolencia progresiva que culmina en sueño (SLEEP) de 2.25s."
      },
      {
        "state": "SLOW",
        "source": "ABILITY_E",
        "abilityKey": "E",
        "abilityName": "Sleepy Trouble Bubble",
        "reliability": "BASIC_ABILITY",
        "areaOfEffect": false,
        "description": "Sleepy Trouble Bubble (E) ralentiza progresivamente al objetivo durante el estado de somnolencia."
      }
    ],
    "reactsToStates": [],
    "conditionalEffects": []
  },
  "zyra": {
    "championId": "zyra",
    "championName": "Zyra",
    "profileCompleteness": "EXPLICIT_COMPLETE",
    "appliesStates": [
      {
        "state": "ROOT",
        "source": "ABILITY_E",
        "abilityKey": "E",
        "abilityName": "Grasping Roots",
        "reliability": "BASIC_ABILITY",
        "areaOfEffect": true,
        "description": "Grasping Roots (E) inmoviliza (ROOT) en línea recta a los enemigos alcanzados durante 1.25-2s."
      },
      {
        "state": "KNOCKUP",
        "source": "ABILITY_R",
        "abilityKey": "R",
        "abilityName": "Stranglethorns",
        "reliability": "ULTIMATE",
        "areaOfEffect": true,
        "description": "Stranglethorns (R) suspende por el aire (KNOCKUP) durante 1s a todos los enemigos dentro del matorral al expandirse."
      }
    ],
    "reactsToStates": [],
    "conditionalEffects": []
  }
};
