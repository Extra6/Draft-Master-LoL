/** Parte 2/3 de ALL_173_ABILITY_PROFILES (extraída de abilityProfilesData.ts, datos sin cambios). */
import type { AbilityEffectProfile } from "../abilityEffectProfiles";

export const ABILITY_PART_2: Record<string, AbilityEffectProfile> = {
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
    },
    "globalIntervention": {
      "abilityKey": "R",
      "abilityName": "Requiem",
      "kind": "GLOBAL_EXECUTE_CHANNEL"
    }
  },
  "kassadin": {
    "championId": "kassadin",
    "championName": "Kassadin",
    "profileCompleteness": "EXPLICIT_COMPLETE",
    "appliesStates": [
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
    "conditionalEffects": [],
    "interruptsChannel": [
      {
        "abilityKey": "Q",
        "abilityName": "Null Sphere",
        "areaOfEffect": false,
        "description": "Null Sphere (Q) interrumpe canalizaciones enemigas al impactar sin aplicar silencio."
      }
    ]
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
    "conditionalEffects": [],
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
        "state": "DISPLACEMENT",
        "source": "ABILITY_R",
        "abilityKey": "R",
        "abilityName": "Chaaaaaaaarge!!!",
        "reliability": "ULTIMATE",
        "areaOfEffect": false,
        "description": "Chaaaaaaaarge!!! (R) embiste y empuja brevemente hacia atrás (knockback) al primer campeón enemigo."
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
    "invulnerability": {
      "abilityKey": "P",
      "abilityName": "Skaarl the Cowardly Lizard",
      "type": "UNTARGETABLE",
      "durationSeconds": 0.5,
      "description": "Al desmontar de Skaarl, Kled se vuelve brevemente inseleccionable."
    },
    "trueSight": {
      "abilityKey": "Q",
      "abilityName": "Bear Trap on a Rope",
      "revealsStealth": true,
      "triggerMode": "SKILLSHOT_HIT",
      "requiresTargetVisible": false,
      "breaksCombatInvisibility": true,
      "description": "Trampa enganchada que otorga visión verdadera del objetivo durante la atadura si el disparo conecta."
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
        "description": "Dragon's Rage (R) eleva por el aire a los enemigos golpeados en la trayectoria."
      },
      {
        "state": "DISPLACEMENT",
        "source": "ABILITY_R",
        "abilityKey": "R",
        "abilityName": "Dragon's Rage",
        "reliability": "ULTIMATE",
        "areaOfEffect": true,
        "description": "Dragon's Rage (R) patea y desplaza forzadamente al campeón objetivo."
      }
    ],
    "reactsToStates": [],
    "conditionalEffects": [],
    "trueSight": {
      "abilityKey": "E",
      "abilityName": "Sonic Wave / Tempest",
      "revealsStealth": true,
      "triggerMode": "AOE_ACTIVE",
      "requiresTargetVisible": false,
      "breaksCombatInvisibility": true,
      "description": "Tempestad en área alrededor de Lee Sin y Onda Sónica revelan a enemigos impactados dentro de su alcance."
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
    "conditionalEffects": [],
    "invulnerability": {
      "abilityKey": "R",
      "abilityName": "Frozen Tomb",
      "type": "UNTARGETABLE",
      "durationSeconds": 2.5,
      "description": "Al lanzarse sobre sí misma queda encapsulada en hielo puro, volviéndose inalcanzable e invulnerable durante 2.5s."
    }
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
      "triggerMode": "TARGETED_TETHER",
      "requiresTargetVisible": true,
      "breaksCombatInvisibility": true,
      "description": "Envía a Pix sobre un objetivo visible para mantener visión verdadera mientras permanezca marcado."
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
    "conditionalEffects": [],
    "invulnerability": {
      "abilityKey": "W",
      "abilityName": "Twisted Advance",
      "type": "UNTARGETABLE",
      "durationSeconds": 0.75,
      "description": "Se transforma en masa de raíces volviéndose inalcanzable mientras avanza hasta el objetivo seleccionado."
    }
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
      "isDefensiveChannel": true,
      "description": "Canalización estacionaria de curación intensiva y reducción de daño."
    },
    "invulnerability": {
      "abilityKey": "Q",
      "abilityName": "Alpha Strike",
      "type": "UNTARGETABLE",
      "durationSeconds": 0.8,
      "description": "Desaparece del tablero volviéndose inalcanzable mientras golpea múltiples objetivos antes de reaparecer."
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
        "source": "ABILITY_R",
        "abilityKey": "R",
        "abilityName": "Hounds' Pursuit",
        "reliability": "ULTIMATE",
        "areaOfEffect": false,
        "description": "Hounds' Pursuit (R) embiste al campeón objetivo y lo ralentiza brevemente."
      }
    ],
    "reactsToStates": [],
    "conditionalEffects": [],
    "invulnerability": {
      "abilityKey": "W",
      "abilityName": "The Call of the Pack",
      "type": "UNTARGETABLE",
      "durationSeconds": 1,
      "description": "Naafiri se vuelve inalcanzable brevemente y potencia a su manada."
    }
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
      },
      {
        "state": "KNOCKUP",
        "source": "ABILITY_R",
        "abilityKey": "R",
        "abilityName": "Tidal Wave",
        "reliability": "ULTIMATE",
        "areaOfEffect": true,
        "description": "Tidal Wave (R) derriba por el aire en área a los enemigos alcanzados."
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
        "abilityName": "Javelin Toss / Takedown",
        "reliability": "CONDITIONAL",
        "areaOfEffect": false,
        "form": "HUMAN",
        "conditionality": "HIT_CONDITION",
        "description": "Javelin Toss (Q humana) y Bushwhack (W) aplican la marca de Caza solo si impacta el proyectil o se pisa la trampa."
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
      "abilityName": "Bushwhack / Javelin Toss",
      "revealsStealth": true,
      "triggerMode": "PASSIVE_TRAP",
      "requiresTargetVisible": false,
      "breaksCombatInvisibility": false,
      "description": "Trampas visibles (W) o impacto de lanza (Q) otorgan marca de Caza; no rompe sigilo proactivamente a voluntad."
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
      "description": "Inmunidad total a todo control de masas mientras dure Ragnarok (R); no otorga inmunidad al daño, sigilo ni permite atravesar muros."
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
        "state": "MARK",
        "source": "ABILITY_W",
        "abilityKey": "W",
        "abilityName": "Bellows Breath",
        "reliability": "BASIC_ABILITY",
        "areaOfEffect": true,
        "description": "Bellows Breath (W) aplica la marca Quebradizo (Brittle) al finalizar la exhalación de fuego."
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
    "conditionalEffects": [
      {
        "triggerState": "MARK",
        "source": "BASIC_ATTACK",
        "abilityKey": "AA",
        "abilityName": "Ataque básico sobre Quebradizo",
        "baseEffect": "AUTO_ATTACK",
        "upgradedEffect": "DISPLACEMENT",
        "upgradeDescription": "El ataque básico contra objetivos marcados con Quebradizo por Bellows Breath (W) los empuja hacia atrás.",
        "reliability": "CONDITIONAL"
      }
    ],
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
        "description": "Steadfast Presence (W) crea un perímetro defensivo temporal que intercepta y derriba deslizamientos enemigos dentro del área (no bloquea destellos/blinks ni inmunidad a CC)."
      },
      {
        "state": "DISPLACEMENT",
        "source": "ABILITY_E",
        "abilityKey": "E",
        "abilityName": "Heroic Charge",
        "reliability": "BASIC_ABILITY",
        "areaOfEffect": false,
        "description": "Heroic Charge (E) embiste a un enemigo desplazándolo; solo aturde si impacta contra un muro o terreno artificial."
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
        "description": "Puede proyectar al objetivo contra muros del mapa o terreno creado por aliados si la trayectoria alinea el choque (aturdimiento condicional)",
        "resultingEffect": "WALL_STUN",
        "intensity": 4
      }
    ],
    "conditionalEffects": [],
    "terrainExploiter": {
      "abilityKey": "E",
      "abilityName": "Heroic Charge",
      "description": "Carga que aturde únicamente si el ángulo de empuje impacta al objetivo contra un muro o terreno artificial."
    },
    "antiDash": {
      "abilityKey": "W",
      "abilityName": "Steadfast Presence",
      "type": "ANTI_DASH_ZONE",
      "blocksDashes": true,
      "blocksBlinks": false,
      "description": "Aura defensiva temporal que intercepta desplazamientos (dashes) enemigos dentro de su perímetro, pero no bloquea destellos (blinks), caminata ni objetivos imparables."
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
      },
      {
        "state": "DISPLACEMENT",
        "source": "ABILITY_E",
        "abilityKey": "E",
        "abilityName": "Vault",
        "reliability": "BASIC_ABILITY",
        "areaOfEffect": false,
        "description": "Vault (E) rebota sobre el objetivo y lo empuja ligeramente hacia atrás."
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
      "revealsStealth": false,
      "triggerMode": "PASSIVE_SENSE",
      "requiresTargetVisible": false,
      "breaksCombatInvisibility": false,
      "description": "Sentido sísmico que muestra pulsos de movimiento enemigo; no otorga visión verdadera ni habilita selección de objetivos en sigilo."
    },
    "reactsToStates": [],
    "conditionalEffects": [],
    "invulnerability": {
      "abilityKey": "R",
      "abilityName": "Void Rush",
      "type": "UNTARGETABLE",
      "durationSeconds": 1.5,
      "description": "Se sumerge y arremete volviéndose inalcanzable durante el desplazamiento antes de impactar al objetivo marcado."
    }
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
      },
      {
        "state": "DISPLACEMENT",
        "source": "ABILITY_R",
        "abilityKey": "R",
        "abilityName": "Magnet Storm",
        "reliability": "ULTIMATE",
        "areaOfEffect": true,
        "description": "Magnet Storm (R) atrae y arrastra forzadamente hacia Rell a todos los enemigos cercanos."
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
      "triggerMode": "PROXIMITY_REVEAL",
      "requiresTargetVisible": false,
      "breaksCombatInvisibility": true,
      "description": "Visión verdadera de depredador que expone al campeón enemigo más cercano durante la caza."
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
};
