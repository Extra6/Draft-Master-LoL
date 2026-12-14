/** Parte 3/3 de ALL_173_ABILITY_PROFILES (extraída de abilityProfilesData.ts, datos sin cambios). */
import type { AbilityEffectProfile } from "../abilityEffectProfiles";

export const ABILITY_PART_3: Record<string, AbilityEffectProfile> = {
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
      },
      {
        "state": "SUPPRESSION",
        "source": "ABILITY_R",
        "abilityKey": "R",
        "abilityName": "The Show Stopper",
        "reliability": "ULTIMATE",
        "areaOfEffect": false,
        "description": "The Show Stopper (R) suprime por completo al campeón enemigo agarrado durante el traslado."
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
    "conditionalEffects": [],
    "invulnerability": {
      "abilityKey": "R",
      "abilityName": "Hallucinate",
      "type": "UNTARGETABLE",
      "durationSeconds": 0.5,
      "description": "Desaparece brevemente volviéndose inalcanzable al dividirse junto a su clon para esquivar habilidades clave."
    }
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
    },
    "globalIntervention": {
      "abilityKey": "R",
      "abilityName": "Stand United",
      "kind": "GLOBAL_ALLY_SHIELD"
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
        "form": "DRAGON",
        "description": "Dragon's Descent (R) transforma a Shyvana en dragón y arrastra a los enemigos en su trayectoria."
      },
      {
        "state": "FEAR",
        "source": "ABILITY_R",
        "abilityKey": "R",
        "abilityName": "Dragon's Descent",
        "reliability": "ULTIMATE",
        "areaOfEffect": true,
        "form": "DRAGON",
        "description": "Dragon's Descent (R) aterroriza y obliga a huir a los enemigos alcanzados en la trayectoria."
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
      },
      {
        "state": "STUN",
        "source": "ABILITY_R",
        "abilityKey": "R",
        "abilityName": "Unstoppable Onslaught",
        "reliability": "ULTIMATE",
        "areaOfEffect": true,
        "description": "Unstoppable Onslaught (R) aturde en área cercana al impacto según distancia recorrida."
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
    "conditionalEffects": [],
    "globalIntervention": {
      "abilityKey": "R",
      "abilityName": "Wish",
      "kind": "GLOBAL_TEAM_HEAL"
    }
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
        "state": "KNOCKUP",
        "source": "ABILITY_E",
        "abilityKey": "E",
        "abilityName": "Abscond / Abduct",
        "reliability": "BASIC_ABILITY",
        "areaOfEffect": false,
        "description": "Abduct (E2) proyecta a Sylas hacia el primer enemigo alcanzado y lo derriba por el aire (KNOCKUP) brevemente."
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
        "reliability": "CONDITIONAL",
        "conditionality": "MARKED_TARGET_DEPENDENCE",
        "areaOfEffect": false,
        "description": "Tongue Lash (Q) aturde condicionalmente a objetivos que ya acumularon 3 cargas previas de Un gusto adquirido."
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
        "description": "Death Sentence (Q) arrastra forzadamente hacia Thresh al enemigo enganchado."
      },
      {
        "state": "STUN",
        "source": "ABILITY_Q",
        "abilityKey": "Q",
        "abilityName": "Death Sentence",
        "reliability": "BASIC_ABILITY",
        "areaOfEffect": false,
        "description": "Death Sentence (Q) aturde a la primera unidad impactada durante la atadura."
      },
      {
        "state": "DISPLACEMENT",
        "source": "ABILITY_E",
        "abilityKey": "E",
        "abilityName": "Flay",
        "reliability": "BASIC_ABILITY",
        "areaOfEffect": true,
        "description": "Flay (E) atrae o empuja en área a los enemigos según la dirección del latigazo."
      },
      {
        "state": "SLOW",
        "source": "ABILITY_E",
        "abilityKey": "E",
        "abilityName": "Flay",
        "reliability": "BASIC_ABILITY",
        "areaOfEffect": true,
        "description": "Flay (E) ralentiza a los enemigos desplazados."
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
      },
      {
        "state": "STUN",
        "source": "ABILITY_R",
        "abilityKey": "R",
        "abilityName": "Buster Shot",
        "reliability": "ULTIMATE",
        "areaOfEffect": true,
        "description": "Buster Shot (R) aturde al objetivo y enemigos cercanos impactados por el disparo."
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
        "areaOfEffect": true,
        "description": "Pillar of Ice (E) ralentiza el movimiento de los objetivos."
      },
      {
        "state": "DISPLACEMENT",
        "source": "ABILITY_E",
        "abilityKey": "E",
        "abilityName": "Pillar of Ice",
        "reliability": "BASIC_ABILITY",
        "areaOfEffect": false,
        "description": "Pillar of Ice (E) desplaza brevemente a quienes queden directamente sobre el pilar emergente."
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
      "description": "Drena un 40% de armadura, resistencia mágica y un porcentaje de vida máxima del objetivo (mitad al lanzamiento y el resto progresivamente durante 4 segundos); pierde valor si el objetivo se desengancha o no acumula resistencias."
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
      "triggerMode": "GLOBAL_ACTIVE",
      "requiresTargetVisible": false,
      "breaksCombatInvisibility": true,
      "description": "Otorga visión verdadera global durante la activación de Destiny (R), revelando campeones e invisibilidades en el mapa sin cancelar sigilo ni bloquear desplazamientos.",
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
      },
      {
        "state": "DISPLACEMENT",
        "source": "ABILITY_R",
        "abilityKey": "R",
        "abilityName": "Heartbreaker",
        "reliability": "ULTIMATE",
        "areaOfEffect": true,
        "description": "Heartbreaker (R) empuja hacia atrás a los enemigos cercanos distintos del objetivo principal."
      }
    ],
    "reactsToStates": [],
    "conditionalEffects": [],
    "invulnerability": {
      "abilityKey": "P",
      "abilityName": "Sovereign's Domination",
      "type": "UNTARGETABLE",
      "durationSeconds": 1,
      "description": "Durante la animación de posesión de un espectro enemigo caído se vuelve inalcanzable e invulnerable."
    }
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
    "conditionalEffects": [],
    "interruptsChannel": [
      {
        "abilityKey": "R",
        "abilityName": "Arcane Storm",
        "areaOfEffect": true,
        "description": "Arcane Storm (R) interrumpe canalizaciones enemigas en el área al conjurarse."
      }
    ]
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
    "loversDuoPartner": "rakan",
    "invulnerability": {
      "abilityKey": "R",
      "abilityName": "Featherstorm",
      "type": "UNTARGETABLE",
      "durationSeconds": 1.5,
      "description": "Salta por los aires volviéndose inalcanzable durante 1.5s mientras proyecta un abanico de plumas."
    }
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
    "conditionalEffects": [],
    "invulnerability": {
      "abilityKey": "W",
      "abilityName": "You and Me!",
      "type": "UNTARGETABLE",
      "durationSeconds": 1,
      "description": "Permanece inalcanzable mientras está adherida a un aliado, evitando habilidades de objetivo único."
    }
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
      },
      {
        "state": "DISPLACEMENT",
        "source": "ABILITY_R",
        "abilityKey": "R",
        "abilityName": "Let's Bounce!",
        "reliability": "ULTIMATE",
        "areaOfEffect": true,
        "description": "Let's Bounce! (R) empuja hacia atrás en el primer impacto contra cada enemigo."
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
    "conditionalEffects": [],
    "invulnerability": {
      "abilityKey": "R",
      "abilityName": "Death Mark",
      "type": "UNTARGETABLE",
      "durationSeconds": 0.75,
      "description": "Desaparece en sombras volviéndose inalcanzable durante 0.75s antes de marcar al objetivo prioritario."
    }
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
