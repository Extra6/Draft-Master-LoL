/** Parte 1/3 de ALL_173_ABILITY_PROFILES (extraída de abilityProfilesData.ts, datos sin cambios). */
import type { AbilityEffectProfile } from "../abilityEffectProfiles";

export const ABILITY_PART_1: Record<string, AbilityEffectProfile> = {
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
      "revealsStealth": false,
      "triggerMode": "PASSIVE_SENSE",
      "requiresTargetVisible": false,
      "breaksCombatInvisibility": false,
      "description": "Rastreo de estela de rufianes; orienta hacia asesinos recientes pero no otorga visión verdadera ni revela combate invisible."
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
      },
      {
        "state": "STUN",
        "source": "ABILITY_R",
        "abilityKey": "R",
        "abilityName": "Public Execution",
        "reliability": "ULTIMATE",
        "areaOfEffect": false,
        "description": "Public Execution (R) aturde al objetivo tras estamparlo contra el suelo."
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
        "description": "Colocación de trampa sobre objetivo inmovilizado para habilitar disparo a la cabeza (condicional al tiempo de armado, alcance y ausencia de Limpiar/Tenacidad)",
        "resultingEffect": "HEADSHOT_TRAP_COMBO",
        "intensity": 3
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
      "triggerMode": "PASSIVE_TRAP",
      "requiresTargetVisible": true,
      "breaksCombatInvisibility": false,
      "description": "Trampas visibles (W) revelan solo si el rival las pisa; la definitiva (R) exige objetivo ya visible para fijarlo."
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
      },
      {
        "state": "DISPLACEMENT",
        "source": "ABILITY_R",
        "abilityKey": "R",
        "abilityName": "The Hextech Ultimatum",
        "reliability": "ULTIMATE",
        "areaOfEffect": true,
        "description": "The Hextech Ultimatum (R) empuja lejos del área a los demás enemigos cercanos al aterrizar."
      }
    ],
    "reactsToStates": [],
    "conditionalEffects": [],
    "invulnerability": {
      "abilityKey": "R",
      "abilityName": "The Hextech Ultimatum",
      "type": "UNTARGETABLE",
      "durationSeconds": 0.5,
      "description": "Salta sobre el objetivo volviéndose brevemente inalcanzable durante el desplazamiento antes de encerrarlo en el hexágono."
    },
    "interruptsChannel": [
      {
        "abilityKey": "R",
        "abilityName": "The Hextech Ultimatum",
        "areaOfEffect": false,
        "description": "The Hextech Ultimatum (R) interrumpe canalizaciones del objetivo principal al encerrarlo."
      }
    ]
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
      },
      {
        "state": "DISPLACEMENT",
        "source": "ABILITY_E",
        "abilityKey": "E",
        "abilityName": "Stand Aside",
        "reliability": "BASIC_ABILITY",
        "areaOfEffect": true,
        "description": "Stand Aside (E) aparta y desplaza lateralmente a los enemigos golpeados."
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
    "conditionalEffects": [],
    "invulnerability": {
      "abilityKey": "R",
      "abilityName": "Chronobreak",
      "type": "UNTARGETABLE",
      "durationSeconds": 0.5,
      "description": "Rebobina hacia su holograma volviéndose brevemente inalcanzable e invulnerable durante el retroceso."
    }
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
        "form": "HUMAN",
        "description": "Cocoon (E en forma Humana) lanza una telaraña que aturde al primer enemigo impactado; Rappel corresponde a la forma Arácnida."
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
    "conditionalEffects": [],
    "invulnerability": {
      "abilityKey": "R",
      "abilityName": "Last Caress",
      "type": "UNTARGETABLE",
      "durationSeconds": 0.5,
      "description": "Desata un corte semicircular y retrocede volviéndose brevemente inalcanzable al reposicionarse."
    }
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
        "state": "TAUNT",
        "source": "ABILITY_W",
        "abilityKey": "W",
        "abilityName": "Shield of Durand",
        "reliability": "BASIC_ABILITY",
        "areaOfEffect": true,
        "description": "Shield of Durand (W) provoca en área a los enemigos cercanos tras cargar su postura defensiva mientras reduce el daño recibido."
      },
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
        "description": "Hero's Entrance (R) otorga reducción de daño al aliado objetivo y lanza por el aire a los enemigos en el área de aterrizaje."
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
        "form": "MINI / MEGA",
        "description": "Lanza un búmeran (Mini) o peñasco (Mega) que ralentiza a los enemigos impactados."
      },
      {
        "state": "STUN",
        "source": "ABILITY_W",
        "abilityKey": "W",
        "abilityName": "Hyper / Wallop",
        "reliability": "BASIC_ABILITY",
        "areaOfEffect": true,
        "form": "MEGA",
        "conditionality": "TRANSFORMATION_DEPENDENCE",
        "description": "Wallop (Mega W) golpea el suelo aturdiendo durante 1.25s a los enemigos en el área."
      },
      {
        "state": "DISPLACEMENT",
        "source": "ABILITY_R",
        "abilityKey": "R",
        "abilityName": "GNAR!",
        "reliability": "ULTIMATE",
        "areaOfEffect": true,
        "form": "MEGA",
        "conditionality": "TRANSFORMATION_DEPENDENCE",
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
    },
    "invulnerability": {
      "abilityKey": "W",
      "abilityName": "Hallowed Mist",
      "type": "UNTARGETABLE",
      "durationSeconds": 4,
      "description": "Invoca una niebla sagrada que la vuelve inalcanzable frente a todos los enemigos situados fuera del área."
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
      },
      {
        "state": "STUN",
        "source": "ABILITY_R",
        "abilityKey": "R",
        "abilityName": "UPGRADE!!!",
        "reliability": "ULTIMATE",
        "areaOfEffect": true,
        "description": "UPGRADE!!! (RE) amplía el radio de aturdimiento en múltiples botes de la granada."
      },
      {
        "state": "SLOW",
        "source": "ABILITY_R",
        "abilityKey": "R",
        "abilityName": "UPGRADE!!!",
        "reliability": "ULTIMATE",
        "areaOfEffect": true,
        "description": "UPGRADE!!! (RE) ralentiza un área extendida en cada rebote."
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
      },
      {
        "state": "KNOCKUP",
        "source": "ABILITY_R",
        "abilityKey": "R",
        "abilityName": "Daisy!",
        "reliability": "ULTIMATE",
        "areaOfEffect": true,
        "description": "Daisy! (R) lanza por los aires en onda expansiva en cada tercer ataque consecutivo de Margarita."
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
    "conditionalEffects": [],
    "channeledSpell": {
      "abilityKey": "R",
      "abilityName": "Monsoon",
      "isUltimate": true,
      "canBeInterruptedBySilence": true,
      "canBeInterruptedByHardCC": true,
      "isDefensiveChannel": true,
      "description": "Canalización defensiva de empuje radial y curación continua en área para aliados."
    }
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
        "form": "HAMMER",
        "description": "To the Skies! (Q en forma de Martillo) ralentiza el movimiento de los objetivos; Shock Blast es la variante a distancia de Cañón."
      },
      {
        "state": "DISPLACEMENT",
        "source": "ABILITY_E",
        "abilityKey": "E",
        "abilityName": "Thundering Blow / Acceleration Gate",
        "reliability": "BASIC_ABILITY",
        "areaOfEffect": false,
        "form": "HAMMER",
        "description": "Thundering Blow (E en forma de Martillo) empuja forzadamente al objetivo; Acceleration Gate es el portal de Cañón."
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
      "primaryAbility": "Shock Blast acelerado (Q+E Cañón)",
      "effectiveRange": 1600
    },
    "speedGate": {
      "abilityKey": "E",
      "abilityName": "Acceleration Gate",
      "description": "Portal de aceleración en forma de Cañón que otorga velocidad de movimiento a aliados y acelera Shock Blast."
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
        "abilityName": "Supercharge",
        "reliability": "CONDITIONAL",
        "areaOfEffect": false,
        "conditionality": "TRANSFORMATION_DEPENDENCE",
        "description": "Supercharge (E evolucionada) otorga invisibilidad breve al alcanzar el umbral de velocidad de ataque."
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
      },
      {
        "state": "ROOT",
        "source": "ABILITY_R",
        "abilityKey": "R",
        "abilityName": "Mantra",
        "reliability": "ULTIMATE",
        "areaOfEffect": false,
        "conditionality": "PRIOR_ABILITY_DEPENDENCE",
        "description": "Mantra (R) potencia Focused Resolve extendiendo la duración de la inmovilización (ROOT)."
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
      "triggerMode": "TARGETED_TETHER",
      "requiresTargetVisible": true,
      "breaksCombatInvisibility": true,
      "description": "Enlace dirigido que exige seleccionar un objetivo visible para mantener visión verdadera durante la atadura."
    }
  },
};
