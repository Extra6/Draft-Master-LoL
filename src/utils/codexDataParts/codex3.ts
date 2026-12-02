/** Parte 3/4 de CANONICAL_CHAMPION_DETAILS (extraída de codexData.ts, datos sin cambios). */
import type { ChampionDetails } from '../codexData';

export const CODEX_PART_3: Record<string, ChampionDetails> = {
  "Naafiri": {
    "championId": "Naafiri",
    "laneRole": "MID",
    "difficulty": "Easy",
    "stats": {
      "baseHp": 610,
      "baseArmor": 28,
      "baseMr": 32,
      "attackRange": 125,
      "resourceType": "Mana"
    },
    "abilities": {
      "passive": {
        "name": "We Are More",
        "description": "Naafiri spawns packmates that attack the targets of her attacks and abilities."
      },
      "q": {
        "name": "Darkin Daggers",
        "description": "Naafiri hurls up to two daggers, each inflicting bleed, or each inflicting bonus damage if the target is already bleeding.Packmates leap to attack the first champion or monster hit by this skill."
      },
      "w": {
        "name": "The Call of the Pack",
        "description": "Naafiri becomes Untargetable and empowers her pack, spawning additional packmates and gaining increased Move Speed and Attack Damage."
      },
      "e": {
        "name": "Eviscerate",
        "description": "Naafiri dashes and damages enemies in an area around her, recalling her packmates and fully healing them."
      },
      "r": {
        "name": "Hounds' Pursuit",
        "description": "Naafiri and her packmates dash at a champion, dealing damage. Naafiri reveals nearby enemies if she scores a takedown and can recast this Ability once. The second cast grants a shield."
      }
    },
    "synergizesWith": [
      "JarvanIV",
      "Sejuani",
      "Vi"
    ],
    "counters": [
      "Lux",
      "Ashe",
      "Jhin"
    ],
    "counteredBy": [
      "Lulu",
      "Malzahar",
      "Zhonya"
    ],
    "masteryTips": [
      "Across the sands of Shurima, a chorus of howls rings out. It is the call of the dune hounds, voracious predators who form packs and compete for the right to hunt in these barren lands. Among them, one pack stands above all, for they are driven not only by canine instincts, but by the ancient power of the Darkin."
    ]
  },
  "Nami": {
    "championId": "Nami",
    "laneRole": "SUPPORT",
    "difficulty": "Medium",
    "stats": {
      "baseHp": 560,
      "baseArmor": 29,
      "baseMr": 30,
      "attackRange": 550,
      "resourceType": "Mana"
    },
    "abilities": {
      "passive": {
        "name": "Surging Tides",
        "description": "When Nami's Abilities hit allied champions they gain Move Speed for a short duration."
      },
      "q": {
        "name": "Aqua Prison",
        "description": "Sends a bubble to a target area, dealing damage and stunning all enemies on impact."
      },
      "w": {
        "name": "Ebb and Flow",
        "description": "Unleashes a stream of water that bounces back and forth between allied and enemy champions, healing allies and damaging enemies."
      },
      "e": {
        "name": "Tidecaller's Blessing",
        "description": "Empowers an allied champion for a short duration. The ally's basic attacks and spells deal bonus magic damage and slow the target."
      },
      "r": {
        "name": "Tidal Wave",
        "description": "Summons a massive Tidal Wave that knocks up, slows, and damages enemies. Allies hit gain double the effect of Surging Tides."
      }
    },
    "synergizesWith": [
      "Jinx",
      "KaiSa",
      "Varus"
    ],
    "counters": [
      "Leona",
      "Nautilus",
      "Blitzcrank"
    ],
    "counteredBy": [
      "Morgana",
      "Sivir",
      "Ezreal"
    ],
    "masteryTips": [
      "Aqua Prison has a long cooldown, make sure to use it at the right moment.",
      "Using Ebb and Flow during an engagement with enemy champions will help sway the battle in your favor.",
      "Contrapartida enemiga: Aqua Prison is a very powerful ability with a long cooldown, take advantage of the situation if Nami misses this ability."
    ]
  },
  "Nasus": {
    "championId": "Nasus",
    "laneRole": "TOP",
    "difficulty": "Medium",
    "stats": {
      "baseHp": 650,
      "baseArmor": 34,
      "baseMr": 32,
      "attackRange": 125,
      "resourceType": "Mana"
    },
    "abilities": {
      "passive": {
        "name": "Soul Eater",
        "description": "Nasus drains his foe's spiritual energy, giving him bonus Life Steal."
      },
      "q": {
        "name": "Siphoning Strike",
        "description": "Nasus strikes his foe, dealing damage and increasing the power of his future Siphoning Strikes if he slays his target."
      },
      "w": {
        "name": "Wither",
        "description": "Nasus ages an enemy champion, decelerating their Move Speed and Attack Speed over time."
      },
      "e": {
        "name": "Spirit Fire",
        "description": "Nasus unleashes a spirit flame at a location, dealing damage and reducing the Armor of enemies who stand on it."
      },
      "r": {
        "name": "Fury of the Sands",
        "description": "Nasus unleashes a mighty sandstorm that batters nearby enemies. While the storm rages, he gains increased Health, Attack Range, damages nearby enemies, has a reduced cooldown on Siphoning Strike, and gains bonus Armor and Magic Resistance."
      }
    },
    "synergizesWith": [
      "Orianna",
      "MissFortune",
      "Yasuo"
    ],
    "counters": [
      "Zed",
      "Talon",
      "Katarina"
    ],
    "counteredBy": [
      "Fiora",
      "Vayne",
      "Gwen"
    ],
    "masteryTips": [
      "Paying attention to last hitting with Siphoning Strike will have a large impact at the end of a game.",
      "If you're solo, Spirit Fire is a great way to farm a lane. It can be bad if you're in a lane with 2 and you push too far. Find the right balance between Siphoning Strike last hits and AoE farming.",
      "Contrapartida enemiga: While transformed by his ultimate, Nasus is stronger than most champions in the League. Engage him only if you have a clear advantage."
    ]
  },
  "Nautilus": {
    "championId": "Nautilus",
    "laneRole": "SUPPORT",
    "difficulty": "Medium",
    "stats": {
      "baseHp": 646,
      "baseArmor": 39,
      "baseMr": 32,
      "attackRange": 175,
      "resourceType": "Mana"
    },
    "abilities": {
      "passive": {
        "name": "Staggering Blow",
        "description": "Nautilus' first Attack against a target deals increased physical damage and roots them briefly."
      },
      "q": {
        "name": "Dredge Line",
        "description": "Nautilus hurls his anchor forward. Colliding with an enemy pulls them and Nautilus together, dealing magic damage. Colliding with terrain pulls Nautilus towards it."
      },
      "w": {
        "name": "Titan's Wrath",
        "description": "Nautilus gains a temporary Shield. While it persists, his Attacks deal damage over time to his target and surrounding enemies."
      },
      "e": {
        "name": "Riptide",
        "description": "Nautilus creates three exploding waves around himself. Each explosion damages and slows enemies."
      },
      "r": {
        "name": "Depth Charge",
        "description": "Nautilus fires a shockwave into the earth that chases an opponent. This shockwave rips up the earth above it, knocking enemies into the air. When it reaches the opponent, the shockwave erupts, knocking his target into the air and stunning them."
      }
    },
    "synergizesWith": [
      "Jinx",
      "KaiSa",
      "Varus"
    ],
    "counters": [
      "Leona",
      "Blitzcrank"
    ],
    "counteredBy": [
      "Morgana",
      "Sivir",
      "Ezreal"
    ],
    "masteryTips": [
      "While ganking, consider aiming Dredge Line at nearby terrain and following it up with Riptide for a higher hit rate.",
      "Riptide has a delayed blast timing on activation - you can use this while running away or when enemies are incoming to serve as a deterrent.",
      "Contrapartida enemiga: If Nautilus uses Riptide right next to you, hold in place until the ripple effect finishes before running. Running early will run straight into the secondary explosions, causing you to take additional damage and slow."
    ]
  },
  "Neeko": {
    "championId": "Neeko",
    "laneRole": "MID",
    "difficulty": "Medium",
    "stats": {
      "baseHp": 610,
      "baseArmor": 21,
      "baseMr": 30,
      "attackRange": 550,
      "resourceType": "Mana"
    },
    "abilities": {
      "passive": {
        "name": "Inherent Glamour",
        "description": "Neeko can look like an ally champion or as other units on the map. Receiving immobilizing crowd control, casting damaging spells, damaging enemy towers as a non-champion, or your disguise taking damage equal to its healthbar breaks the disguise."
      },
      "q": {
        "name": "Blooming Burst",
        "description": "Neeko throws a seed dealing magic damage. The seed blooms again on hitting champions or killing units."
      },
      "w": {
        "name": "Shapesplitter",
        "description": "Neeko passively deals bonus magic damage every third attack, briefly increasing her move speed. Neeko can activate to send a clone in a direction and recast to change the direction of the clone."
      },
      "e": {
        "name": "Tangle-Barbs",
        "description": "Neeko slings a tangle that damages and roots everything it passes through. If the tangle kills an enemy or passes through a champion, it becomes larger, faster, and roots for longer."
      },
      "r": {
        "name": "Pop Blossom",
        "description": "After a short preparation, Neeko leaps into the air, knocking up all nearby enemies. Upon landing, nearby enemies are damaged and stunned. The preparation is hidden if Neeko is disguised."
      }
    },
    "synergizesWith": [
      "Jinx",
      "KaiSa",
      "Varus"
    ],
    "counters": [
      "Leona",
      "Nautilus",
      "Blitzcrank"
    ],
    "counteredBy": [
      "Morgana",
      "Sivir",
      "Ezreal"
    ],
    "masteryTips": [
      "You can set her passive to use hotkeys in the options menu. The default is Shift+F1~F5",
      "Try to use Inherent Glamour sparingly, ineffective uses will put enemies on the alert.",
      "Contrapartida enemiga: Standing behind minions against Neeko is very dangerous as Tangle-Barbs become stronger."
    ]
  },
  "Nidalee": {
    "championId": "Nidalee",
    "laneRole": "JUNGLE",
    "difficulty": "Hard",
    "stats": {
      "baseHp": 610,
      "baseArmor": 32,
      "baseMr": 30,
      "attackRange": 525,
      "resourceType": "Mana"
    },
    "abilities": {
      "passive": {
        "name": "Prowl",
        "description": "Moving through brush increases Nidalee's Move Speed by 10% for 2 seconds, increased to 30% toward visible enemy champions within 1400 range.Hitting champions or monsters with Javelin Toss or Bushwhack triggers a Hunt, granting True Sight of them for 4 seconds. During this time, Nidalee gains 10% Move Speed (increased to 30% toward the Hunted target) and her Takedown and Pounce are enhanced against them."
      },
      "q": {
        "name": "Javelin Toss / Takedown",
        "description": "In human form, Nidalee throws a spiked javelin at her target that gains damage as it flies. As a cougar, her next attack will attempt to fatally wound her target, dealing more damage the less life they have."
      },
      "w": {
        "name": "Bushwhack / Pounce",
        "description": "In human form, Nidalee lays a trap for unwary opponents that, when sprung, damages and reveals its target. As a cougar, she jumps in a direction, dealing damage in an area where she lands."
      },
      "e": {
        "name": "Primal Surge / Swipe",
        "description": "In human form, Nidalee channels the spirit of the cougar to heal her allies and imbue them with Attack Speed for a short duration. As a cougar, she claws in a direction, dealing damage to enemies in front of her."
      },
      "r": {
        "name": "Aspect Of The Cougar",
        "description": "Nidalee transforms into a cougar, gaining new abilities."
      }
    },
    "synergizesWith": [
      "JarvanIV",
      "Sejuani",
      "Vi"
    ],
    "counters": [
      "Lux",
      "Ashe",
      "Jhin"
    ],
    "counteredBy": [
      "Lulu",
      "Malzahar",
      "Zhonya"
    ],
    "masteryTips": [
      "Use brush to your advantage! Moving in and out of brush can heavily alter your effectiveness in battle.",
      "Start team fights by harassing with your Javelin Toss, and then switch to cougar form to chase down Hunted targets.",
      "Contrapartida enemiga: Nidalee's Hunt debuff is only applied with Javelin Toss and Bushwhack. Avoiding being hit by these abilities will impair her ability to deal follow-up damage."
    ]
  },
  "Nilah": {
    "championId": "Nilah",
    "laneRole": "BOT",
    "difficulty": "Extreme",
    "stats": {
      "baseHp": 570,
      "baseArmor": 27,
      "baseMr": 32,
      "attackRange": 225,
      "resourceType": "Mana"
    },
    "abilities": {
      "passive": {
        "name": "Joy Unending",
        "description": "Nilah gains increased experience from last-hitting minions along with the ability to enhance and share nearby healing and shielding from her allies."
      },
      "q": {
        "name": "Formless Blade",
        "description": "With a snap of her whip-blade, Nilah damages any enemies she hits in a straight line in her chosen direction. This action extends her attack range for a short duration."
      },
      "w": {
        "name": "Jubilant Veil",
        "description": "Nilah envelops herself in mist, increasing her movement speed and allowing her to gracefully dodge all incoming attacks. Any allies she touches during the mist's duration will also gain this effect."
      },
      "e": {
        "name": "Slipstream",
        "description": "Nilah enthusiastically dashes toward her target, dealing damage to any enemies she passes through on the way."
      },
      "r": {
        "name": "Apotheosis",
        "description": "Twirling her whip-blade in joyful exuberance, Nilah deals damage to enemies around her before pulling them closer with her weapon."
      }
    },
    "synergizesWith": [
      "Lulu",
      "Nautilus",
      "Thresh"
    ],
    "counters": [
      "Sion",
      "ChoGath",
      "Darius"
    ],
    "counteredBy": [
      "Zed",
      "Rengar",
      "Malphite"
    ],
    "masteryTips": [
      "Optimiza las cadenas de habilidades de Nilah aprovechando su ventaja posicional en BOT.",
      "Sincroniza tus ventanas de enfriamiento antes de forzar escaramuzas en el r\u00edo o carriles laterales."
    ]
  },
  "Nocturne": {
    "championId": "Nocturne",
    "laneRole": "JUNGLE",
    "difficulty": "Medium",
    "stats": {
      "baseHp": 640,
      "baseArmor": 36,
      "baseMr": 32,
      "attackRange": 125,
      "resourceType": "Mana"
    },
    "abilities": {
      "passive": {
        "name": "Umbra Blades",
        "description": "Every few seconds, Nocturne's next attack strikes surrounding enemies for bonus physical damage and heals himself. Nocturne's basic attacks reduce this cooldown."
      },
      "q": {
        "name": "Duskbringer",
        "description": "Nocturne throws a shadow blade that deals damage, leaves a Dusk Trail, and causes champions to leave a Dusk Trail. While on the trail, Nocturne can move through units and has increased Move Speed and Attack Damage."
      },
      "w": {
        "name": "Shroud of Darkness",
        "description": "Nocturne empowers his blades, passively gaining Attack Speed. Activating Shroud of Darkness allows Nocturne to fade into the shadows, creating a magical barrier which blocks a single enemy ability and doubles his passive Attack Speed if successful."
      },
      "e": {
        "name": "Unspeakable Horror",
        "description": "Nocturne plants a nightmare into his target's mind, dealing damage each second and applying fear to the target if they do not get out of range by the end of the duration."
      },
      "r": {
        "name": "Paranoia",
        "description": "Nocturne reduces the sight radius of all enemy champions and removes their ally vision in the process. He can then launch himself at a nearby enemy champion."
      }
    },
    "synergizesWith": [
      "JarvanIV",
      "Sejuani",
      "Vi"
    ],
    "counters": [
      "Lux",
      "Ashe",
      "Jhin"
    ],
    "counteredBy": [
      "Lulu",
      "Malzahar",
      "Zhonya"
    ],
    "masteryTips": [
      "Using Paranoia at a critical moment is well worth it even if you cannot use the dash.",
      "Duskbringer isn't only an offensive ability. It can be used to close distance out of combat or escape from certain death.",
      "Contrapartida enemiga: Stay close to your allies when Paranoia is cast - there is strength in numbers!"
    ]
  },
  "Nunu": {
    "championId": "Nunu",
    "laneRole": "JUNGLE",
    "difficulty": "Medium",
    "stats": {
      "baseHp": 610,
      "baseArmor": 29,
      "baseMr": 32,
      "attackRange": 125,
      "resourceType": "Mana"
    },
    "abilities": {
      "passive": {
        "name": "Call of the Freljord",
        "description": "Nunu increases the attack speed and Move Speed of Willump and a nearby ally, and causes Willump's basic attacks to damage enemies around the target."
      },
      "q": {
        "name": "Consume",
        "description": "Willump takes a bite out of a minion, monster, or enemy champion, dealing damage and healing himself."
      },
      "w": {
        "name": "Biggest Snowball Ever!",
        "description": "Willump creates a snowball that grows in size and speed as he rolls it. The snowball damages and knocks up enemies."
      },
      "e": {
        "name": "Snowball Barrage",
        "description": "Nunu throws multiple snowballs that damage enemies. When he's finished, Willump roots any champions or large monsters that were hit by a snowball."
      },
      "r": {
        "name": "Absolute Zero",
        "description": "Nunu & Willump create a powerful blizzard in an area that slows enemies and deals massive damage at the end."
      }
    },
    "synergizesWith": [
      "Orianna",
      "MissFortune",
      "Yasuo"
    ],
    "counters": [
      "Zed",
      "Talon",
      "Katarina"
    ],
    "counteredBy": [
      "Fiora",
      "Vayne",
      "Gwen"
    ],
    "masteryTips": [
      "Consume allows Nunu to stay in a lane against ranged opponents.",
      "You can choose to interrupt Absolute Zero early for partial damage if an opponent is about to run out of range.",
      "Contrapartida enemiga: Interrupting the charge up on Absolute Zero will lower the amount of damage your team takes."
    ]
  },
  "Olaf": {
    "championId": "Olaf",
    "laneRole": "TOP",
    "difficulty": "Easy",
    "stats": {
      "baseHp": 645,
      "baseArmor": 35,
      "baseMr": 32,
      "attackRange": 125,
      "resourceType": "Mana"
    },
    "abilities": {
      "passive": {
        "name": "Berserker Rage",
        "description": "Olaf gains Attack Speed and Life Steal based on his missing Health."
      },
      "q": {
        "name": "Undertow",
        "description": "Olaf throws an axe into the ground at a target location, dealing damage to enemies it passes through and reducing their Armor and Move Speed. If Olaf picks up the axe, the ability's cooldown is reset."
      },
      "w": {
        "name": "Tough It Out",
        "description": "Olaf's Attack Speed is increased and he gains a Shield."
      },
      "e": {
        "name": "Reckless Swing",
        "description": "Olaf attacks with such force that it deals true damage to his target and himself, refunding the Health cost if he destroys the target."
      },
      "r": {
        "name": "Ragnarok",
        "description": "Olaf passively gains increased armor and magic resist. He can activate this ability to become immune to disables for as long as he keeps attacking."
      }
    },
    "synergizesWith": [
      "Orianna",
      "MissFortune",
      "Yasuo"
    ],
    "counters": [
      "Zed",
      "Talon",
      "Katarina"
    ],
    "counteredBy": [
      "Fiora",
      "Vayne",
      "Gwen"
    ],
    "masteryTips": [
      "Olaf can combine Berserker Rage, Vicious Strikes, and Ragnarok at low life to become deceptively strong.",
      "The bonus healing granted by Vicious Strikes amplifies your Life Steal from all sources as well as heals from allies.",
      "Contrapartida enemiga: Olaf becomes more dangerous the lower life he is. Save your disables to finish him off."
    ]
  },
  "Orianna": {
    "championId": "Orianna",
    "laneRole": "MID",
    "difficulty": "Hard",
    "stats": {
      "baseHp": 565,
      "baseArmor": 20,
      "baseMr": 26,
      "attackRange": 525,
      "resourceType": "Mana"
    },
    "abilities": {
      "passive": {
        "name": "Clockwork Windup",
        "description": "Orianna's Attacks deal additional magic damage. This damage increases the more Orianna Attacks the same target."
      },
      "q": {
        "name": "Command: Attack",
        "description": "Orianna commands her Ball to fire toward a target location, dealing magic damage to targets along the way (deals less damage to subsequent targets). Her Ball remains at the target location after."
      },
      "w": {
        "name": "Command: Dissonance",
        "description": "Orianna commands her Ball to release a pulse of energy, dealing magic damage around it. This leaves a field behind that speeds up allies and slows enemies."
      },
      "e": {
        "name": "Command: Protect",
        "description": "Orianna commands her Ball to attach to an allied champion, Shielding them and dealing magic damage to any enemies it passes through on the way. Additionally, the Ball grants additional Armor and Magic Resist to the champion it is attached to."
      },
      "r": {
        "name": "Command: Shockwave",
        "description": "Orianna commands her Ball to unleash a shockwave, dealing magic damage and launching nearby enemies towards the Ball after a short delay."
      }
    },
    "synergizesWith": [
      "Jinx",
      "KaiSa",
      "Varus"
    ],
    "counters": [
      "Leona",
      "Nautilus",
      "Blitzcrank"
    ],
    "counteredBy": [
      "Morgana",
      "Sivir",
      "Ezreal"
    ],
    "masteryTips": [
      "Command: Protect can be used on yourself to return the Ball back to you quickly. Combine this with Command: Attack for a quick harassment.",
      "Command: Dissonance is a very powerful escape tool if Orianna has the Ball. The combination of speed and leaving a slowing obstacle can be quite powerful.",
      "Contrapartida enemiga: Orianna can only affect the area the Ball is around. Use this to your advantage."
    ]
  },
  "Ornn": {
    "championId": "Ornn",
    "laneRole": "TOP",
    "difficulty": "Medium",
    "stats": {
      "baseHp": 660,
      "baseArmor": 33,
      "baseMr": 32,
      "attackRange": 175,
      "resourceType": "Mana"
    },
    "abilities": {
      "passive": {
        "name": "Living Forge",
        "description": "Ornn gains an additional bonus Armor and Magic Resist from all sources.Ornn can spend gold to forge non-consumable items anywhere.Additionally, he can create masterwork items for himself and for his allies."
      },
      "q": {
        "name": "Volcanic Rupture",
        "description": "Ornn slams the ground, sending out a fissure dealing damage and slowing enemies hit. After a small delay, a magma pillar forms at the end location."
      },
      "w": {
        "name": "Bellows Breath",
        "description": "Ornn advances, breathing fire. Enemies hit by the final gout of flame become Brittle."
      },
      "e": {
        "name": "Searing Charge",
        "description": "Ornn charges, dealing damage to enemies he passes through. If Ornn collides with terrain while charging, the impact creates a shockwave around him which deals damage and knocks up enemies."
      },
      "r": {
        "name": "Call of the Forge God",
        "description": "Ornn summons a massive elemental at a location which travels toward him with increasing speed. Enemies run over by the elemental take damage, are slowed and are made Brittle. Ornn can recast the ability to charge into the elemental, redirecting it in the direction he hits it, causing the elemental to affect any enemies it runs over to be knocked up, dealing the same damage and re-applying Brittle."
      }
    },
    "synergizesWith": [
      "Orianna",
      "MissFortune",
      "Yasuo"
    ],
    "counters": [
      "Zed",
      "Talon",
      "Katarina"
    ],
    "counteredBy": [
      "Fiora",
      "Vayne",
      "Gwen"
    ],
    "masteryTips": [
      "Learning build paths of items can help quickly select upgrades in lane.",
      "Volcanic Rupture can be used to set up zoning areas to threaten enemies.",
      "Contrapartida enemiga: Try to stay away from walls. Ornn is much less strong if he cannot stun you."
    ]
  },
  "Pantheon": {
    "championId": "Pantheon",
    "laneRole": "TOP",
    "difficulty": "Medium",
    "stats": {
      "baseHp": 650,
      "baseArmor": 40,
      "baseMr": 28,
      "attackRange": 175,
      "resourceType": "Mana"
    },
    "abilities": {
      "passive": {
        "name": "Mortal Will",
        "description": "Every few spells or attacks, Pantheon's next spell is empowered."
      },
      "q": {
        "name": "Comet Spear",
        "description": "Pantheon either thrusts his spear or throws his spear in the chosen direction."
      },
      "w": {
        "name": "Shield Vault",
        "description": "Pantheon dashes to a target, damaging and stunning them."
      },
      "e": {
        "name": "Aegis Assault",
        "description": "Pantheon sets his shield, becoming invulnerable to damage from the front and striking repeatedly with his spear."
      },
      "r": {
        "name": "Grand Starfall",
        "description": "Pantheon composes himself and then leaps into the air, landing at a chosen location as a comet."
      }
    },
    "synergizesWith": [
      "JarvanIV",
      "Sejuani",
      "Vi"
    ],
    "counters": [
      "Lux",
      "Ashe",
      "Jhin"
    ],
    "counteredBy": [
      "Lulu",
      "Malzahar",
      "Zhonya"
    ],
    "masteryTips": [
      "Mortal Will activates after 5 spells or basic attacks - plan your way through fights to allow you to activate it more than once.",
      "Whittle the enemy down with Comet Spears before you jump in.",
      "Contrapartida enemiga: Pantheon's Aegis Assault makes him invulnerable from the front. Get behind him or wait it out."
    ]
  },
  "Poppy": {
    "championId": "Poppy",
    "laneRole": "TOP",
    "difficulty": "Medium",
    "stats": {
      "baseHp": 610,
      "baseArmor": 35,
      "baseMr": 32,
      "attackRange": 125,
      "resourceType": "Mana"
    },
    "abilities": {
      "passive": {
        "name": "Iron Ambassador",
        "description": "Poppy throws her buckler that bounces off the target. Poppy can pick it up to gain a temporary shield."
      },
      "q": {
        "name": "Hammer Shock",
        "description": "Poppy swings her hammer, dealing damage and creating a zone that will slow enemies and explode after a delay."
      },
      "w": {
        "name": "Steadfast Presence",
        "description": "Poppy passively gains Armor and Magic Resist. This bonus increases when she is low on Health. Poppy can activate Steadfast Presence to gain Move Speed and stop enemy dashes around her. If a dash is stopped, the enemy is slowed and grounded."
      },
      "e": {
        "name": "Heroic Charge",
        "description": "Poppy dashes to the target and pushes it back. If the target is pushed into a wall, it is stunned."
      },
      "r": {
        "name": "Keeper's Verdict",
        "description": "Poppy channels a hammer strike that knocks enemies very far away."
      }
    },
    "synergizesWith": [
      "Orianna",
      "MissFortune",
      "Yasuo"
    ],
    "counters": [
      "Zed",
      "Talon",
      "Katarina"
    ],
    "counteredBy": [
      "Fiora",
      "Vayne",
      "Gwen"
    ],
    "masteryTips": [
      "Iron Ambassador tends to land near walls, try to take advantage of this with Heroic Charge.",
      "Keeper's Verdict can be released immediately to send the enemy straight up, take advantage of this in duels.",
      "Contrapartida enemiga: Poppy can stop nearby enemies from dashing with Steadfast Presence."
    ]
  },
  "Pyke": {
    "championId": "Pyke",
    "laneRole": "SUPPORT",
    "difficulty": "Hard",
    "stats": {
      "baseHp": 670,
      "baseArmor": 37,
      "baseMr": 32,
      "attackRange": 150,
      "resourceType": "Mana"
    },
    "abilities": {
      "passive": {
        "name": "Gift of the Drowned Ones",
        "description": "When Pyke is hidden from enemies, he regenerates damage that he has recently taken from champions. Pyke also cannot gain extra Maximum Health from any source, and instead gains Bonus AD."
      },
      "q": {
        "name": "Bone Skewer",
        "description": "Pyke either stabs an enemy in front of him or pulls an enemy towards him."
      },
      "w": {
        "name": "Ghostwater Dive",
        "description": "Pyke enters Camouflage and gains significant Move Speed that decays over time."
      },
      "e": {
        "name": "Phantom Undertow",
        "description": "Pyke dashes and leaves behind a phantom that will return to him, stunning enemy champions along its path."
      },
      "r": {
        "name": "Death From Below",
        "description": "Pyke blinks to and executes low health enemies, allowing him to cast this spell again and granting additional gold to an ally who assists."
      }
    },
    "synergizesWith": [
      "Jinx",
      "KaiSa",
      "Varus"
    ],
    "counters": [
      "Leona",
      "Nautilus",
      "Blitzcrank"
    ],
    "counteredBy": [
      "Morgana",
      "Sivir",
      "Ezreal"
    ],
    "masteryTips": [
      "Pyke is very fragile so don't be afraid to temporarily run from a fight. You can regenerate a significant amount of health from Gift of the Drowned Ones when enemies can't see you.",
      "Hitting an enemy with the Hold version of Bone Skewer will always pull them the same distance. Use it in melee range to throw targets behind you.",
      "Contrapartida enemiga: Pyke regenerates a significant amount of damage he has taken from enemy champions, but only when you can't see him!"
    ]
  },
  "Qiyana": {
    "championId": "Qiyana",
    "laneRole": "MID",
    "difficulty": "Hard",
    "stats": {
      "baseHp": 590,
      "baseArmor": 31,
      "baseMr": 32,
      "attackRange": 150,
      "resourceType": "Mana"
    },
    "abilities": {
      "passive": {
        "name": "Royal Privilege",
        "description": "Qiyana's first basic attack or ability against each enemy deals bonus damage."
      },
      "q": {
        "name": "Elemental Wrath / Edge of Ixtal",
        "description": "Qiyana swings her weapon, dealing damage with a bonus effect based on her element."
      },
      "w": {
        "name": "Terrashape",
        "description": "Qiyana dashes to a location and enchants her weapon with an element. Her attacks and abilities deal bonus damage while her weapon is enchanted."
      },
      "e": {
        "name": "Audacity",
        "description": "Qiyana dashes to an enemy, damaging them."
      },
      "r": {
        "name": "Supreme Display of Talent",
        "description": "Qiyana sends out a shockwave that detonates whatever elements she hits with it, stunning and damaging nearby enemies."
      }
    },
    "synergizesWith": [
      "JarvanIV",
      "Sejuani",
      "Vi"
    ],
    "counters": [
      "Lux",
      "Ashe",
      "Jhin"
    ],
    "counteredBy": [
      "Lulu",
      "Malzahar",
      "Zhonya"
    ],
    "masteryTips": [
      "Optimiza las cadenas de habilidades de Qiyana aprovechando su ventaja posicional en MID.",
      "Sincroniza tus ventanas de enfriamiento antes de forzar escaramuzas en el r\u00edo o carriles laterales."
    ]
  },
  "Quinn": {
    "championId": "Quinn",
    "laneRole": "TOP",
    "difficulty": "Medium",
    "stats": {
      "baseHp": 565,
      "baseArmor": 28,
      "baseMr": 33,
      "attackRange": 525,
      "resourceType": "Mana"
    },
    "abilities": {
      "passive": {
        "name": "Harrier",
        "description": "Valor, Quinn's Demacian eagle, periodically marks enemies with Harrier. Quinn's first basic attack against Harrier targets will deal bonus physical damage."
      },
      "q": {
        "name": "Blinding Assault",
        "description": "Quinn calls Valor to mark an enemy and hinder its vision before damaging all enemies in the immediate area."
      },
      "w": {
        "name": "Heightened Senses",
        "description": "Passively grants Quinn Attack Speed and Move Speed after she attacks a Harrier target. Activate to have Valor reveal a large area nearby."
      },
      "e": {
        "name": "Vault",
        "description": "Quinn dashes to an enemy, dealing physical damage and slowing the target's Move Speed. Upon reaching the target, she leaps off the target, briefly interrupting it, and lands near her maximum Attack Range away from the target."
      },
      "r": {
        "name": "Behind Enemy Lines",
        "description": "Quinn and Valor team up to fly around at great speed. Ending the ability casts Skystrike, which deals damage to nearby enemies and marks champions with Harrier."
      }
    },
    "synergizesWith": [
      "Lulu",
      "Nautilus",
      "Thresh"
    ],
    "counters": [
      "Sion",
      "ChoGath",
      "Darius"
    ],
    "counteredBy": [
      "Zed",
      "Rengar",
      "Malphite"
    ],
    "masteryTips": [
      "Attacking a",
      "Vulnerable",
      "Contrapartida enemiga: After being marked, move away from Quinn so she can't take advantage of it."
    ]
  },
  "Rakan": {
    "championId": "Rakan",
    "laneRole": "SUPPORT",
    "difficulty": "Medium",
    "stats": {
      "baseHp": 610,
      "baseArmor": 30,
      "baseMr": 32,
      "attackRange": 300,
      "resourceType": "Mana"
    },
    "abilities": {
      "passive": {
        "name": "Fey Feathers",
        "description": "Rakan periodically gains a shield."
      },
      "q": {
        "name": "Gleaming Quill",
        "description": "Flings a magical feather that deals magic damage. Striking a champion or epic monster enables Rakan to heal his allies."
      },
      "w": {
        "name": "Grand Entrance",
        "description": "Dashes to a location, knocking up nearby enemies on arrival."
      },
      "e": {
        "name": "Battle Dance",
        "description": "Flies to an allied champion granting them a shield. Can be re-cast for free for a short duration."
      },
      "r": {
        "name": "The Quickness",
        "description": "Gains Move Speed, charming and dealing magic damage to enemies touched."
      }
    },
    "synergizesWith": [
      "Jinx",
      "KaiSa",
      "Varus"
    ],
    "counters": [
      "Leona",
      "Nautilus",
      "Blitzcrank"
    ],
    "counteredBy": [
      "Morgana",
      "Sivir",
      "Ezreal"
    ],
    "masteryTips": [
      "Rakan requires allies near him to make the most out of his tools.",
      "Rakan's dash speeds increase with his Move Speed. Use the extra speed to surprise your enemies!",
      "Contrapartida enemiga: Rakan's movement abilities forecast their destination. Try to use this to your advantage."
    ]
  },
  "Rammus": {
    "championId": "Rammus",
    "laneRole": "JUNGLE",
    "difficulty": "Medium",
    "stats": {
      "baseHp": 645,
      "baseArmor": 35,
      "baseMr": 32,
      "attackRange": 125,
      "resourceType": "Mana"
    },
    "abilities": {
      "passive": {
        "name": "Spiked Shell",
        "description": "Rammus gains bonus Attack Damage scaling with his Armor and Magic Resistance."
      },
      "q": {
        "name": "Powerball",
        "description": "Rammus accelerates in a ball towards his enemies, dealing damage and slowing targets affected by the impact."
      },
      "w": {
        "name": "Defensive Ball Curl",
        "description": "Rammus goes into a defensive formation, vastly increasing his Armor and Magic Resistance, and returning damage to enemies that attack him."
      },
      "e": {
        "name": "Frenzying Taunt",
        "description": "Rammus taunts an enemy champion or monster into a reckless assault against him."
      },
      "r": {
        "name": "Soaring Slam",
        "description": "Rammus hops into the air and slams down at a target area, dealing magic damage and slowing enemies. If cast while Rammus is in Powerball, Rammus knocks up enemies near the center as well."
      }
    },
    "synergizesWith": [
      "Orianna",
      "MissFortune",
      "Yasuo"
    ],
    "counters": [
      "Zed",
      "Talon",
      "Katarina"
    ],
    "counteredBy": [
      "Fiora",
      "Vayne",
      "Gwen"
    ],
    "masteryTips": [
      "Powerball can be used as an effective escape mechanism.",
      "Using taunt on a champion by your tower can cause the tower to attack your enemy.",
      "Contrapartida enemiga: Pay particular attention to when his Defensive Ball Curl is off. Rammus has much lower stats than a normal tank when he's out of the stance."
    ]
  },
  "RekSai": {
    "championId": "RekSai",
    "laneRole": "JUNGLE",
    "difficulty": "Easy",
    "stats": {
      "baseHp": 600,
      "baseArmor": 35,
      "baseMr": 32,
      "attackRange": 175,
      "resourceType": "Fury"
    },
    "abilities": {
      "passive": {
        "name": "Fury of the Xer'Sai",
        "description": "Rek'Sai generates Fury by Attacking and hitting with basic Abilities. She consumes this Fury while Burrowed to restore health."
      },
      "q": {
        "name": "Queen's Wrath / Prey Seeker",
        "description": "Rek'Sai's next 3 basic attacks deal bonus Physical Damage to nearby enemies.While Burrowed, Rek'Sai launches a burst of void-charged earth that damages and reveals enemies hit."
      },
      "w": {
        "name": "Burrow / Un-burrow",
        "description": "Rek'Sai burrows into the ground, gaining new abilities and increased Move Speed. Her vision range is reduced and she cannot use basic attacks.While Burrowed, Rek'Sai may cast Unburrow to knock up and damage nearby enemies."
      },
      "e": {
        "name": "Furious Bite / Tunnel",
        "description": "Rek'Sai bites her target, dealing physical damage, or bonus true damage if she has max Fury.While Burrowed, Rek'Sai creates a re-usable, long lasting tunnel. Enemies can destroy it by standing on top of either entrance."
      },
      "r": {
        "name": "Void Rush",
        "description": "Rek'Sai passively marks targets by damaging them. She can activate this ability to become briefly untargetable and lunge at a marked target for heavy damage based on their maximum health."
      }
    },
    "synergizesWith": [
      "Orianna",
      "MissFortune",
      "Yasuo"
    ],
    "counters": [
      "Zed",
      "Talon",
      "Katarina"
    ],
    "counteredBy": [
      "Fiora",
      "Vayne",
      "Gwen"
    ],
    "masteryTips": [
      "Keeping tunnels spread out across the map will ensure you have choices when you want to cast Void Rush.",
      "Cast Burrow before travelling around the map to take advantage of the increased Move Speed and the safety provided by Tremor Sense.",
      "Contrapartida enemiga: If you see one of Rek'Sai's tunnels, briefly stand on one of the entrances to destroy it."
    ]
  },
  "Rell": {
    "championId": "Rell",
    "laneRole": "SUPPORT",
    "difficulty": "Easy",
    "stats": {
      "baseHp": 620,
      "baseArmor": 30,
      "baseMr": 28,
      "attackRange": 175,
      "resourceType": "Mana"
    },
    "abilities": {
      "passive": {
        "name": "Break the Mold",
        "description": "Rell's Attacks and Abilities deal additional magic damage and steal Armor and Magic Resist on hit."
      },
      "q": {
        "name": "Shattering Strike",
        "description": "Rell deals magic damage to units in a line, breaking their shields and stunning them."
      },
      "w": {
        "name": "Ferromancy: Crash Down",
        "description": "Mounted: Rell Dismounts, crashing down in her armor, Knocking enemies up and gaining a large Shield. While dismounted, she gains Armor, Magic Resist, Attack Speed, and Attack Range, but is Slowed.Dismounted: Rell forms her Mount, gaining a burst of speed and Knocking Up the next enemy she attacks."
      },
      "e": {
        "name": "Full Tilt",
        "description": "Passive: Rell gains out of combat Move Speed.Active: Rell and an ally gain ramping Move Speed, doubled toward enemies and each other. Her next Attack explodes, dealing magic damage."
      },
      "r": {
        "name": "Magnet Storm",
        "description": "Rell explodes in a magnetic fury, violently Pulling nearby enemies toward herself. Then Rell constantly Drags nearby enemies toward herself for a short while, dealing magic damage over time."
      }
    },
    "synergizesWith": [
      "Jinx",
      "KaiSa",
      "Varus"
    ],
    "counters": [
      "Leona",
      "Nautilus",
      "Blitzcrank"
    ],
    "counteredBy": [
      "Morgana",
      "Sivir",
      "Ezreal"
    ],
    "masteryTips": [
      "Optimiza las cadenas de habilidades de Rell aprovechando su ventaja posicional en SUPPORT.",
      "Sincroniza tus ventanas de enfriamiento antes de forzar escaramuzas en el r\u00edo o carriles laterales."
    ]
  },
  "Renata": {
    "championId": "Renata",
    "laneRole": "SUPPORT",
    "difficulty": "Hard",
    "stats": {
      "baseHp": 545,
      "baseArmor": 27,
      "baseMr": 30,
      "attackRange": 550,
      "resourceType": "Mana"
    },
    "abilities": {
      "passive": {
        "name": "Leverage",
        "description": "Renata's Attacks deal bonus damage and mark enemies. Renata's allies can damage marked enemies to deal bonus damage."
      },
      "q": {
        "name": "Handshake",
        "description": "Renata sends out a missile rooting the first enemy hit, and can recast the ability to throw the unit in a direction."
      },
      "w": {
        "name": "Bailout",
        "description": "Renata buffs an allied champion to fight harder, delaying their death and potentially saving them if they get a takedown."
      },
      "e": {
        "name": "Loyalty Program",
        "description": "Renata sends out a pair of chemtech missiles, shielding allies and damaging and slowing enemies hit."
      },
      "r": {
        "name": "Hostile Takeover",
        "description": "Renata sends out a wave of chemicals, causing any enemies hit to go Berserk."
      }
    },
    "synergizesWith": [
      "Jinx",
      "KaiSa",
      "Varus"
    ],
    "counters": [
      "Leona",
      "Nautilus",
      "Blitzcrank"
    ],
    "counteredBy": [
      "Morgana",
      "Sivir",
      "Ezreal"
    ],
    "masteryTips": [
      "Optimiza las cadenas de habilidades de Renata Glasc aprovechando su ventaja posicional en SUPPORT.",
      "Sincroniza tus ventanas de enfriamiento antes de forzar escaramuzas en el r\u00edo o carriles laterales."
    ]
  },
  "Renekton": {
    "championId": "Renekton",
    "laneRole": "TOP",
    "difficulty": "Easy",
    "stats": {
      "baseHp": 660,
      "baseArmor": 35,
      "baseMr": 28,
      "attackRange": 125,
      "resourceType": "Fury"
    },
    "abilities": {
      "passive": {
        "name": "Reign of Anger",
        "description": "Renekton's attacks generate Fury, increased when he is low on life. This Fury can empower his abilities with bonus effects."
      },
      "q": {
        "name": "Cull the Meek",
        "description": "Renekton swings his blade, dealing moderate physical damage to all targets around him, and heals for a small portion of the damage dealt. If he has more than 50 Fury, his damage and heal are increased."
      },
      "w": {
        "name": "Ruthless Predator",
        "description": "Renekton slashes his target twice, dealing moderate physical damage and stuns them for 0.75 seconds. If Renekton has more than 50 Fury, he slashes his target three times, destroying damage shields on the target, dealing high physical damage, and stunning them for 1.5 seconds."
      },
      "e": {
        "name": "Slice and Dice",
        "description": "Renekton dashes, dealing damage to units along the way. Empowered, Renekton deals bonus damage and reduces the Armor of units hit."
      },
      "r": {
        "name": "Dominus",
        "description": "Renekton transforms into the Tyrant form, gaining bonus Health and dealing damage to enemies around him. While in this form, Renekton gains Fury periodically."
      }
    },
    "synergizesWith": [
      "Orianna",
      "MissFortune",
      "Yasuo"
    ],
    "counters": [
      "Zed",
      "Talon",
      "Katarina"
    ],
    "counteredBy": [
      "Fiora",
      "Vayne",
      "Gwen"
    ],
    "masteryTips": [
      "Slice and Dice excels at harassing maneuvers. Slice in, follow up with another skill and then Dice back out to safety.",
      "Cull the Meek drains an enormous amount of life when used in the middle of the fray. You can use this to bait opponents into thinking you are weaker than you really are.",
      "Contrapartida enemiga: Pay close attention to Renekton's Fury gauge as that will usually signify when he is about to attack."
    ]
  },
  "Rengar": {
    "championId": "Rengar",
    "laneRole": "JUNGLE",
    "difficulty": "Hard",
    "stats": {
      "baseHp": 590,
      "baseArmor": 34,
      "baseMr": 32,
      "attackRange": 125,
      "resourceType": "None"
    },
    "abilities": {
      "passive": {
        "name": "Unseen Predator",
        "description": "While in Brush, Rengar leaps at his target with his basic attack.Rengar generates Ferocity whenever he casts an ability. At Max Ferocity, his next ability is empowered.Killing enemy champions awards trophies on Rengar's Bonetooth Necklace, granting bonus attack damage."
      },
      "q": {
        "name": "Savagery",
        "description": "Rengar's next Attack brutally stabs his target for bonus damage.Ferocity effect: deals increased damage and grants Attack Speed."
      },
      "w": {
        "name": "Battle Roar",
        "description": "Rengar lets out a battle roar, damaging enemies and healing for some of the recent damage he has taken.Ferocity effect: additionally breaks crowd control effects."
      },
      "e": {
        "name": "Bola Strike",
        "description": "Rengar throws a bola, slowing the first target hit for a short duration.Ferocity effect: roots the target."
      },
      "r": {
        "name": "Thrill of the Hunt",
        "description": "Rengar's predatory instincts take over, Camouflaging him and revealing the nearest enemy champion in a large radius around him. During Thrill of the Hunt, Rengar gains Move Speed and he can leap to the tracked enemy without being in brush, reducing their armor."
      }
    },
    "synergizesWith": [
      "JarvanIV",
      "Sejuani",
      "Vi"
    ],
    "counters": [
      "Lux",
      "Ashe",
      "Jhin"
    ],
    "counteredBy": [
      "Lulu",
      "Malzahar",
      "Zhonya"
    ],
    "masteryTips": [
      "Use Rengar's ultimate to find and assassinate high priority targets in team fights and skirmishes.",
      "A lot of Rengar's power comes from empowered abilities he uses at the right moment - choose wisely!",
      "Contrapartida enemiga: Rengar gains an empowered ability when his resource bar is full. Try to confront him when it's low."
    ]
  },
  "Riven": {
    "championId": "Riven",
    "laneRole": "TOP",
    "difficulty": "Hard",
    "stats": {
      "baseHp": 630,
      "baseArmor": 33,
      "baseMr": 32,
      "attackRange": 125,
      "resourceType": "None"
    },
    "abilities": {
      "passive": {
        "name": "Runic Blade",
        "description": "Riven's abilities charge her blade, and her basic attacks expend charges to deal an additional damage."
      },
      "q": {
        "name": "Broken Wings",
        "description": "Riven lashes out in a series of strikes. This ability can be reactivated three times in a short time frame with the third hit knocking back nearby enemies."
      },
      "w": {
        "name": "Ki Burst",
        "description": "Riven emits a Ki Burst, damaging and stunning nearby enemies."
      },
      "e": {
        "name": "Valor",
        "description": "Riven steps forward a short distance and blocks incoming damage."
      },
      "r": {
        "name": "Blade of the Exile",
        "description": "Riven empowers her keepsake weapon with energy, and gains Attack Damage and Range. During this time, she also gains the ability to use Wind Slash, a powerful ranged attack, once."
      }
    },
    "synergizesWith": [
      "JarvanIV",
      "Sejuani",
      "Vi"
    ],
    "counters": [
      "Lux",
      "Ashe",
      "Jhin"
    ],
    "counteredBy": [
      "Lulu",
      "Malzahar",
      "Zhonya"
    ],
    "masteryTips": [
      "Riven's Broken Wings locks onto the champion your cursor is over at the time of cast. If you want to move past your opponent, make sure that your cursor is past your opponent as well.",
      "Riven lacks a source of healing or strong defense and must compensate with burst combos. Lead into fights with Broken Wings and Ki Burst, while using Valor to escape and absorb counter-harass.",
      "Contrapartida enemiga: Riven has a great deal of mobility but she cannot move very far with any one skill. Rooting or silencing her during her combo will greatly reduce her effectiveness."
    ]
  },
  "Rumble": {
    "championId": "Rumble",
    "laneRole": "TOP",
    "difficulty": "Extreme",
    "stats": {
      "baseHp": 640,
      "baseArmor": 36,
      "baseMr": 28,
      "attackRange": 125,
      "resourceType": "None"
    },
    "abilities": {
      "passive": {
        "name": "Junkyard Titan",
        "description": "Every spell Rumble casts gives him Heat. When he reaches 50% Heat he reaches Danger Zone, granting all his basic abilities bonus effects. When he reaches 100% Heat, he starts Overheating, gaining bonus Attack Speed and granting his basic attacks bonus damage, but making him unable to cast spells for a few seconds."
      },
      "q": {
        "name": "Flamespitter",
        "description": "Rumble torches opponents in front of him, dealing magic damage in a cone for 3 seconds. While in Danger Zone this damage is increased."
      },
      "w": {
        "name": "Scrap Shield",
        "description": "Rumble pulls up a shield, protecting him from damage and granting him a quick burst of speed. While in Danger Zone, the shield strength and speed bonus is increased."
      },
      "e": {
        "name": "Electro Harpoon",
        "description": "Rumble launches a harpoon, electrocuting his target with magic damage, slowing their Move Speed, and reducing their Magic Resist. Rumble can carry 2 harpoons at a time. While in Danger Zone the damage and slow percentage is increased."
      },
      "r": {
        "name": "The Equalizer",
        "description": "Rumble fires off a group of rockets, creating a wall of flames that damages and slows enemies."
      }
    },
    "synergizesWith": [
      "Sejuani",
      "Amumu",
      "Rakan"
    ],
    "counters": [
      "Garen",
      "Sion",
      "Renekton"
    ],
    "counteredBy": [
      "Jax",
      "Fiora",
      "Malzahar"
    ],
    "masteryTips": [
      "Try and pace yourself to stay in the Danger Zone to maximize your effectiveness. It is easy to overheat if you rapidly use your abilities.",
      "Try and keep targets in the range of your Flamespitter. It can deal a lot of damage overtime.",
      "Contrapartida enemiga: Watch Rumble's Heat bar carefully. If you see him Overheat, go in for the kill while his skills are disabled."
    ]
  },
  "Ryze": {
    "championId": "Ryze",
    "laneRole": "MID",
    "difficulty": "Hard",
    "stats": {
      "baseHp": 620,
      "baseArmor": 22,
      "baseMr": 32,
      "attackRange": 550,
      "resourceType": "Mana"
    },
    "abilities": {
      "passive": {
        "name": "Arcane Mastery",
        "description": "Ryze's spells deal extra damage based on his Bonus Mana, and he gains a percentage increase to his maximum Mana based on his Ability Power."
      },
      "q": {
        "name": "Overload",
        "description": "Passively, Ryze's other basic abilities reset the cooldown of Overload and charge a rune. When Ryze casts Overload with 2 runes charged, he gains a brief burst of Move Speed.On cast, Ryze throws a charge of pure energy in a line, dealing damage to the first enemy struck. If the target has Flux on it, Overload deals extra damage and bounces to nearby enemies with Flux."
      },
      "w": {
        "name": "Rune Prison",
        "description": "Ryze traps a target in a cage of runes, damaging them and slowing their movement. If the target has Flux on it, they are instead rooted."
      },
      "e": {
        "name": "Spell Flux",
        "description": "Ryze releases an orb of pure magical power that damages an enemy and debuffs all nearby enemies. Ryze's spells have additional effects against the debuffed enemy."
      },
      "r": {
        "name": "Realm Warp",
        "description": "Passively, Overload deals even more damage against targets with Flux.On cast, Ryze creates a portal to a nearby location. After a few seconds, allies standing near the portal are teleported to the target location."
      }
    },
    "synergizesWith": [
      "Sejuani",
      "Amumu",
      "Rakan"
    ],
    "counters": [
      "Garen",
      "Sion",
      "Renekton"
    ],
    "counteredBy": [
      "Jax",
      "Fiora",
      "Malzahar"
    ],
    "masteryTips": [
      "Use Overload's passive to optimize for maximum damage or maximum speed.",
      "Spell Flux's short cooldown allows it to be used to spread Flux to many enemies.",
      "Contrapartida enemiga: Ryze is especially dangerous to opponents that are marked with Flux."
    ]
  },
  "Samira": {
    "championId": "Samira",
    "laneRole": "BOT",
    "difficulty": "Medium",
    "stats": {
      "baseHp": 630,
      "baseArmor": 26,
      "baseMr": 33,
      "attackRange": 500,
      "resourceType": "Mana"
    },
    "abilities": {
      "passive": {
        "name": "Daredevil Impulse",
        "description": "Samira builds a combo by hitting attacks or abilities unique from the previous hit. Samira's attacks in melee range deal additional magic damage. Samira's attacks against enemies affected by Immobilizing effects will dash her to her attack range. If the enemy is Knocked Up, she also keeps them Knocked Up briefly."
      },
      "q": {
        "name": "Flair",
        "description": "Samira fires a shot or swings her sword, dealing damage. If cast during Wild Rush, strike all enemies in her path upon completion."
      },
      "w": {
        "name": "Blade Whirl",
        "description": "Samira slashes around her, damaging enemies and destroying enemy missiles."
      },
      "e": {
        "name": "Wild Rush",
        "description": "Samira dashes through an enemy (including structures), slashing enemies she passes through and gaining Attack Speed. Killing an enemy champion refreshes this ability's cooldown."
      },
      "r": {
        "name": "Inferno Trigger",
        "description": "Samira unleashes a torrent of shots from her weapons, wildly shooting all enemies surrounding her."
      }
    },
    "synergizesWith": [
      "Lulu",
      "Nautilus",
      "Thresh"
    ],
    "counters": [
      "Sion",
      "ChoGath",
      "Darius"
    ],
    "counteredBy": [
      "Zed",
      "Rengar",
      "Malphite"
    ],
    "masteryTips": [
      "Optimiza las cadenas de habilidades de Samira aprovechando su ventaja posicional en BOT.",
      "Sincroniza tus ventanas de enfriamiento antes de forzar escaramuzas en el r\u00edo o carriles laterales."
    ]
  },
  "Sejuani": {
    "championId": "Sejuani",
    "laneRole": "JUNGLE",
    "difficulty": "Medium",
    "stats": {
      "baseHp": 630,
      "baseArmor": 34,
      "baseMr": 32,
      "attackRange": 150,
      "resourceType": "Mana"
    },
    "abilities": {
      "passive": {
        "name": "Fury of the North",
        "description": "After being out of combat, Sejuani gains Frost Armor which grants Armor and Magic Resist and immunity to slows. Frost Armor persists for a short time after Sejuani takes damage. Sejuani can damage a stunned enemy to shatter it, dealing massive magic damage."
      },
      "q": {
        "name": "Arctic Assault",
        "description": "Sejuani charges forward, knocking enemies into the air. The charge stops after hitting an enemy champion."
      },
      "w": {
        "name": "Winter's Wrath",
        "description": "Sejuani swings her mace twice, dealing damage, slowing enemies and applying Frost stacks."
      },
      "e": {
        "name": "Permafrost",
        "description": "Sejuani freezes and stuns an enemy champion that has maximum Frost stacks."
      },
      "r": {
        "name": "Glacial Prison",
        "description": "Sejuani throws her bola that freezes and stuns the first champion hit and creates an ice storm that slows other enemies."
      }
    },
    "synergizesWith": [
      "Orianna",
      "MissFortune",
      "Yasuo"
    ],
    "counters": [
      "Zed",
      "Talon",
      "Katarina"
    ],
    "counteredBy": [
      "Fiora",
      "Vayne",
      "Gwen"
    ],
    "masteryTips": [
      "Use Arctic Assault to escape bad situations, interupt channeled spells or chase runners.",
      "Melee allies can stack Frost for your Permafrost, keep an eye on who they are attacking.",
      "Contrapartida enemiga: Dodging Arctic Assault and Glacial Prison can give you a huge advantage."
    ]
  },
  "Senna": {
    "championId": "Senna",
    "laneRole": "BOT",
    "difficulty": "Hard",
    "stats": {
      "baseHp": 530,
      "baseArmor": 25,
      "baseMr": 33,
      "attackRange": 600,
      "resourceType": "Mana"
    },
    "abilities": {
      "passive": {
        "name": "Absolution",
        "description": "When units die near Senna, their souls are periodically trapped by the Black Mist. Senna can attack these souls to free them, absorbing the Mist that held them in death. Mist fuels her Relic Cannon's power with increased Attack Damage, Attack Range, and Critical Strike Chance. Attacks from Senna's Relic Cannon take longer to fire, deal bonus damage, and briefly grant her a portion of her target's Move Speed."
      },
      "q": {
        "name": "Piercing Darkness",
        "description": "From the twin barrels of her Relic Cannon, Senna fires a unified beam of light and shadow through a target, healing allies and damaging enemies."
      },
      "w": {
        "name": "Last Embrace",
        "description": "Senna sends forth a wave of Black Mist. If it hits an enemy it latches onto them hungrily, rooting them and everything nearby after a brief delay."
      },
      "e": {
        "name": "Curse of the Black Mist",
        "description": "Senna draws the Mist she has stored in her weapon into a storm around her, embracing darkness and becoming a wraith within. Allies who enter the area are camouflaged and also appear as wraiths as the Mist shrouds them. Wraiths gain increased Move Speed, are unselectable, and hide their identities."
      },
      "r": {
        "name": "Dawning Shadow",
        "description": "Senna calls upon the relic stones of fallen Sentinels, splitting her relic cannon into a holy array of shadow and light. She then fires a global beam that shields allies from harm, while damaging enemies caught in the center."
      }
    },
    "synergizesWith": [
      "Lulu",
      "Nautilus",
      "Thresh"
    ],
    "counters": [
      "Sion",
      "ChoGath",
      "Darius"
    ],
    "counteredBy": [
      "Zed",
      "Rengar",
      "Malphite"
    ],
    "masteryTips": [
      "Optimiza las cadenas de habilidades de Senna aprovechando su ventaja posicional en BOT.",
      "Sincroniza tus ventanas de enfriamiento antes de forzar escaramuzas en el r\u00edo o carriles laterales."
    ]
  },
  "Seraphine": {
    "championId": "Seraphine",
    "laneRole": "SUPPORT",
    "difficulty": "Easy",
    "stats": {
      "baseHp": 570,
      "baseArmor": 26,
      "baseMr": 30,
      "attackRange": 525,
      "resourceType": "Mana"
    },
    "abilities": {
      "passive": {
        "name": "Stage Presence",
        "description": "Every third basic spell will cast twice from Seraphine. Additionally, casting spells near allies grants her bonus magic damage and range on her next basic attack."
      },
      "q": {
        "name": "High Note",
        "description": "Seraphine deals damage in an area."
      },
      "w": {
        "name": "Surround Sound",
        "description": "Seraphine Shields and Hastes nearby allies. If she is already Shielded she will Heal nearby allies as well."
      },
      "e": {
        "name": "Beat Drop",
        "description": "Seraphine deals damage and impairs the movement of enemies in a line."
      },
      "r": {
        "name": "Encore",
        "description": "Seraphine deals damage and charms enemies hit, refreshing the range with every allied or enemy champion hit."
      }
    },
    "synergizesWith": [
      "Jinx",
      "KaiSa",
      "Varus"
    ],
    "counters": [
      "Leona",
      "Nautilus",
      "Blitzcrank"
    ],
    "counteredBy": [
      "Morgana",
      "Sivir",
      "Ezreal"
    ],
    "masteryTips": [
      "Optimiza las cadenas de habilidades de Seraphine aprovechando su ventaja posicional en SUPPORT.",
      "Sincroniza tus ventanas de enfriamiento antes de forzar escaramuzas en el r\u00edo o carriles laterales."
    ]
  },
  "Sett": {
    "championId": "Sett",
    "laneRole": "TOP",
    "difficulty": "Easy",
    "stats": {
      "baseHp": 670,
      "baseArmor": 33,
      "baseMr": 28,
      "attackRange": 125,
      "resourceType": "Grit"
    },
    "abilities": {
      "passive": {
        "name": "Pit Grit",
        "description": "Sett's basic attacks alternate between left and right punch. Right punch is slightly stronger and faster. Sett also hates losing, gaining additional health regeneration based off of his missing health."
      },
      "q": {
        "name": "Knuckle Down",
        "description": "Sett's next two attacks deal additional damage based off of the target's max health. Sett also gains Move Speed while moving towards enemy champions."
      },
      "w": {
        "name": "Haymaker",
        "description": "Sett passively stores damage he takes as Grit. On cast, Sett expends all stored Grit to gain a shield and punch an area, dealing true damage in the center and physical damage on the sides."
      },
      "e": {
        "name": "Facebreaker",
        "description": "Sett pulls in all enemies on opposite sides of him, dealing damage and stunning them. If enemies were only on one side, they are slowed instead of stunned."
      },
      "r": {
        "name": "The Show Stopper",
        "description": "Sett carries an enemy champion through the air and slams them into the ground, dealing damage and slowing all enemies near where they land."
      }
    },
    "synergizesWith": [
      "Orianna",
      "MissFortune",
      "Yasuo"
    ],
    "counters": [
      "Zed",
      "Talon",
      "Katarina"
    ],
    "counteredBy": [
      "Fiora",
      "Vayne",
      "Gwen"
    ],
    "masteryTips": [
      "Optimiza las cadenas de habilidades de Sett aprovechando su ventaja posicional en TOP.",
      "Sincroniza tus ventanas de enfriamiento antes de forzar escaramuzas en el r\u00edo o carriles laterales."
    ]
  },
  "Shaco": {
    "championId": "Shaco",
    "laneRole": "JUNGLE",
    "difficulty": "Extreme",
    "stats": {
      "baseHp": 630,
      "baseArmor": 30,
      "baseMr": 32,
      "attackRange": 125,
      "resourceType": "Mana"
    },
    "abilities": {
      "passive": {
        "name": "Backstab",
        "description": "Shaco's basic attacks and Two-Shiv Poison deal additional damage when striking from behind."
      },
      "q": {
        "name": "Deceive",
        "description": "Shaco becomes Invisible and teleports to target location.His first attack while Invisible is empowered, dealing bonus damage and critically striking if he attacks from behind."
      },
      "w": {
        "name": "Jack In The Box",
        "description": "Shaco creates a hidden animated Jack-in-the-Box. When triggered, it will fear and attack nearby enemies."
      },
      "e": {
        "name": "Two-Shiv Poison",
        "description": "Shaco's Shivs passively poison targets on hit, slowing their Move Speed. He can throw his Shivs to deal damage and poison the target. The thrown Shiv deals bonus damage if the target is below 30% health."
      },
      "r": {
        "name": "Hallucinate",
        "description": "Shaco creates an illusion of himself near him, which can attack nearby enemies (Deals reduced damage to turrets). Upon death, it explodes, spawning three mini Jack in the Boxes and dealing damage to nearby enemies."
      }
    },
    "synergizesWith": [
      "JarvanIV",
      "Sejuani",
      "Vi"
    ],
    "counters": [
      "Lux",
      "Ashe",
      "Jhin"
    ],
    "counteredBy": [
      "Lulu",
      "Malzahar",
      "Zhonya"
    ],
    "masteryTips": [
      "Using Deceive over terrain can help you make a clean escape.",
      "Try getting items with on-hit effects. These will also benefit your Hallucination clone.",
      "Contrapartida enemiga: If Shaco is doing well early-game, it is worth the investment to place Stealth Wards near his Jungle camps."
    ]
  },
  "Shen": {
    "championId": "Shen",
    "laneRole": "TOP",
    "difficulty": "Medium",
    "stats": {
      "baseHp": 610,
      "baseArmor": 34,
      "baseMr": 32,
      "attackRange": 125,
      "resourceType": "Energy"
    },
    "abilities": {
      "passive": {
        "name": "Ki Barrier",
        "description": "After casting a spell, Shen gets a shield. Affecting other champions reduces the cooldown of this effect."
      },
      "q": {
        "name": "Twilight Assault",
        "description": "Shen recalls his spirit blade to attack with it, dealing damage based on the target's max health. The attacks are greatly empowered if it collides with an enemy champion, and all collided enemies are slowed while running away from Shen."
      },
      "w": {
        "name": "Spirit's Refuge",
        "description": "Attacks that would hit Shen or his allies near his spirit blade are blocked."
      },
      "e": {
        "name": "Shadow Dash",
        "description": "Shen dashes in a direction, taunting enemies in his path."
      },
      "r": {
        "name": "Stand United",
        "description": "Shen shields target allied champion from incoming damage, and soon after teleports to their location."
      }
    },
    "synergizesWith": [
      "Orianna",
      "MissFortune",
      "Yasuo"
    ],
    "counters": [
      "Zed",
      "Talon",
      "Katarina"
    ],
    "counteredBy": [
      "Fiora",
      "Vayne",
      "Gwen"
    ],
    "masteryTips": [
      "Keep an eye on allies and be ready to save them with your teleport.",
      "Leverage your Energy to get a long-term advantage over Mana users.",
      "Contrapartida enemiga: Be ready to dodge Shen's taunt and punish him if he misses."
    ]
  },
  "Shyvana": {
    "championId": "Shyvana",
    "laneRole": "JUNGLE",
    "difficulty": "Medium",
    "stats": {
      "baseHp": 625,
      "baseArmor": 35,
      "baseMr": 32,
      "attackRange": 150,
      "resourceType": "Fury"
    },
    "abilities": {
      "passive": {
        "name": "Scalemail",
        "description": "Takedowns on enemy champions, large minions, and large monsters grant Shyvana Scalemail stacks, improving her defenses."
      },
      "q": {
        "name": "Emberstrike",
        "description": "Shyvana's next attack strikes both the target and the surrounding area. This Ability can be recast. While in Dragon Form, it gains an additional recast, dealing massive damage to a single target."
      },
      "w": {
        "name": "Inferno Aegis",
        "description": "Shyvana gains a shield, movement speed, and after a short delay, the area around her detonates. While in Dragon Form, the explosion will heal her if it strikes an enemy champion."
      },
      "e": {
        "name": "Molten Burst",
        "description": "Shyvana launches a fireball that explodes upon striking a large target and slows them. In Dragon Form, it passes through and explodes upon striking large enemies, leaving behind a trail of fire."
      },
      "r": {
        "name": "Dragon's Descent",
        "description": "Shyvana transforms into a Dragon and leaps forward causing enemies along her path to flee. While in Dragon form she becomes larger and her basic abilities are empowered."
      }
    },
    "synergizesWith": [
      "Orianna",
      "MissFortune",
      "Yasuo"
    ],
    "counters": [
      "Zed",
      "Talon",
      "Katarina"
    ],
    "counteredBy": [
      "Fiora",
      "Vayne",
      "Gwen"
    ],
    "masteryTips": [
      "Shyvana's abilities all benefit from attacking units. As a result, Attack Speed items are more valuable on her than most champions.",
      "Flame Breath is great to level-up against difficult lane opponents.",
      "Contrapartida enemiga: A significant portion of Shyvana's power is generated through aggression, making her weak against opponents who are able to keep their distance."
    ]
  },
  "Singed": {
    "championId": "Singed",
    "laneRole": "TOP",
    "difficulty": "Medium",
    "stats": {
      "baseHp": 650,
      "baseArmor": 34,
      "baseMr": 32,
      "attackRange": 125,
      "resourceType": "Mana"
    },
    "abilities": {
      "passive": {
        "name": "Noxious Slipstream",
        "description": "Singed drafts off nearby champions, gaining a burst of Move Speed when passing them."
      },
      "q": {
        "name": "Poison Trail",
        "description": "Leaves a trail of poison behind Singed, dealing damage to enemies caught in the path."
      },
      "w": {
        "name": "Mega Adhesive",
        "description": "Throws a vial of mega adhesive on the ground, slowing and grounding enemies who walk on it."
      },
      "e": {
        "name": "Fling",
        "description": "Damages target enemy unit and flings them into the air behind Singed. If the target Singed flings lands in his Mega Adhesive, they are also rooted."
      },
      "r": {
        "name": "Insanity Potion",
        "description": "Singed drinks a potent brew of chemicals, granting him increased combat stats, and making his Poison Trail apply Grievous Wounds."
      }
    },
    "synergizesWith": [
      "Orianna",
      "MissFortune",
      "Yasuo"
    ],
    "counters": [
      "Zed",
      "Talon",
      "Katarina"
    ],
    "counteredBy": [
      "Fiora",
      "Vayne",
      "Gwen"
    ],
    "masteryTips": [
      "Poison Trail is very effective at farming and harassing, allowing Singed to dominate the flow of whatever lane he's in.",
      "Use Insanity Potion to trick your opponents into chasing you through your Poison Trail.",
      "Contrapartida enemiga: Keep your distance to avoid being Flung back into Singed's allies."
    ]
  },
  "Sion": {
    "championId": "Sion",
    "laneRole": "TOP",
    "difficulty": "Medium",
    "stats": {
      "baseHp": 655,
      "baseArmor": 36,
      "baseMr": 32,
      "attackRange": 175,
      "resourceType": "Mana"
    },
    "abilities": {
      "passive": {
        "name": "Glory in Death",
        "description": "After being killed, Sion will temporarily reanimate with rapidly decaying Health. His attacks become very rapid, heal him, and deal bonus damage based on his target's maximum Health."
      },
      "q": {
        "name": "Decimating Smash",
        "description": "Sion charges a powerful swing in an area in front of himself that will deal damage to enemies when released. If he charges for enough time, enemies hit by the swing will also be knocked up and stunned."
      },
      "w": {
        "name": "Soul Furnace",
        "description": "Sion shields himself and can reactivate after 3 seconds to deal Magic Damage to enemies nearby. When Sion kills enemies, he passively gains maximum Health."
      },
      "e": {
        "name": "Roar of the Slayer",
        "description": "Sion fires a short range shockwave that damages and slows and reduces the Armor of the first enemy hit. If the shockwave hits a minion or monster, it will be knocked back, damaging, slowing, and reducing the Armor of all enemies that it passes through."
      },
      "r": {
        "name": "Unstoppable Onslaught",
        "description": "Sion charges in a direction, ramping up speed over time. He can steer his charge slightly with the mouse cursor location. When he collides with an enemy he deals damage and knocks them up based on the distance he has charged."
      }
    },
    "synergizesWith": [
      "Orianna",
      "MissFortune",
      "Yasuo"
    ],
    "counters": [
      "Zed",
      "Talon",
      "Katarina"
    ],
    "counteredBy": [
      "Fiora",
      "Vayne",
      "Gwen"
    ],
    "masteryTips": [
      "You only have very slight turning ability during Unstoppable Onslaught, so make sure to use it in straight paths.",
      "Roar of the Slayer is a great setup ability to land a very powerful Decimating Smash.",
      "Contrapartida enemiga: Even if Sion still hits a Decimating Smash, making him release the charge earlier reduces its impact."
    ]
  },
  "Sivir": {
    "championId": "Sivir",
    "laneRole": "BOT",
    "difficulty": "Medium",
    "stats": {
      "baseHp": 600,
      "baseArmor": 30,
      "baseMr": 33,
      "attackRange": 500,
      "resourceType": "Mana"
    },
    "abilities": {
      "passive": {
        "name": "Fleet of Foot",
        "description": "Sivir gains a short burst of Move Speed when she attacks an enemy champion."
      },
      "q": {
        "name": "Boomerang Blade",
        "description": "Sivir hurls her crossblade like a boomerang, dealing damage each way."
      },
      "w": {
        "name": "Ricochet",
        "description": "Sivir's next few basic attacks gain additional attack speed and bounce to nearby targets, dealing reduced damage while bouncing."
      },
      "e": {
        "name": "Spell Shield",
        "description": "Creates a magical barrier that blocks a single enemy ability cast on Sivir. She receives health and a burst of movement speed if a spell is blocked."
      },
      "r": {
        "name": "On The Hunt",
        "description": "Sivir leads her allies in battle, granting them a surge of Move Speed for a period of time. In addition, Sivir's attacks reduce her spell cooldowns."
      }
    },
    "synergizesWith": [
      "Lulu",
      "Nautilus",
      "Thresh"
    ],
    "counters": [
      "Sion",
      "ChoGath",
      "Darius"
    ],
    "counteredBy": [
      "Zed",
      "Rengar",
      "Malphite"
    ],
    "masteryTips": [
      "Sivir's Boomerang Blade returns to her after reaching the max range, so you can shift position to hit enemies who would otherwise have evaded it.",
      "Ricochet resets Sivir's basic attack timer on activation, so activating this immediately after landing a normal basic attack will maximize damage output.",
      "Contrapartida enemiga: Boomerang Blade costs a lot of mana to cast, so dodging it sets Sivir back. If it hits you on the way out, avoid its path on the way back."
    ]
  },
  "Skarner": {
    "championId": "Skarner",
    "laneRole": "JUNGLE",
    "difficulty": "Medium",
    "stats": {
      "baseHp": 630,
      "baseArmor": 33,
      "baseMr": 32,
      "attackRange": 150,
      "resourceType": "Mana"
    },
    "abilities": {
      "passive": {
        "name": "Threads of Vibration",
        "description": "Skarner's Attacks, Shattered Earth, Upheaval, and Impale, apply Quaking. At max stacks of Quaking, enemies take max Health magic damage over its duration."
      },
      "q": {
        "name": "Shattered Earth / Upheaval",
        "description": "Skarner rips a boulder from the earth that empowers his attacks and can be thrown as a powerful projectile."
      },
      "w": {
        "name": "Seismic Bastion",
        "description": "Skarner gains a shield and creates an earthquake whose shockwave damages and slows foes."
      },
      "e": {
        "name": "Ixtal's Impact",
        "description": "Skarner charges forward and passes through terrain. If he collides with a champion or large monster, he'll slam them into the next wall he hits to damage and stun them."
      },
      "r": {
        "name": "Impale",
        "description": "Skarner's tails lash forward to suppress enemy champions. Once suppressed, the victims will be dragged along by Skarner as he moves around."
      }
    },
    "synergizesWith": [
      "Orianna",
      "MissFortune",
      "Yasuo"
    ],
    "counters": [
      "Zed",
      "Talon",
      "Katarina"
    ],
    "counteredBy": [
      "Fiora",
      "Vayne",
      "Gwen"
    ],
    "masteryTips": [
      "Basic attacks apply Quaking. Stick to your target and re-apply it for maximum damage.",
      "Capturing Crystal Spires before attempting neutral objectives or team fights around them improves Skarner's performance in said fights dramatically.",
      "Contrapartida enemiga: Ixtal's Impact can be stopped by any stun, root, or knock-up. Save a key cooldown if he's coming for a gank!"
    ]
  },
  "Smolder": {
    "championId": "Smolder",
    "laneRole": "BOT",
    "difficulty": "Medium",
    "stats": {
      "baseHp": 575,
      "baseArmor": 24,
      "baseMr": 33,
      "attackRange": 550,
      "resourceType": "Mana"
    },
    "abilities": {
      "passive": {
        "name": "Dragon Practice",
        "description": "Hitting champions with Abilities and killing enemies with Super Scorcher Breath grants a stack of Dragon Practice. Stacks increase the damage of Smolders basic Abilities."
      },
      "q": {
        "name": "Super Scorcher Breath",
        "description": "Smolder breathes fire on an enemy. As he gains more stacks, this ability becomes more powerful."
      },
      "w": {
        "name": "Achooo!",
        "description": "Smolder lets out an adorable flaming sneeze that explodes when hitting enemy champions."
      },
      "e": {
        "name": "Flap, Flap, Flap",
        "description": "Smolder takes flight ignoring terrain and bombarding the lowest health enemy."
      },
      "r": {
        "name": "MMOOOMMMM!",
        "description": "Smolder calls his mom to breath fire from above, dealing extra damage and slowing enemies in the center of her fire."
      }
    },
    "synergizesWith": [
      "Lulu",
      "Nautilus",
      "Thresh"
    ],
    "counters": [
      "Sion",
      "ChoGath",
      "Darius"
    ],
    "counteredBy": [
      "Zed",
      "Rengar",
      "Malphite"
    ],
    "masteryTips": [
      "Smolder has a vulnerable early game. Focus on passive stacking and staying alive to become a strong dragon later!",
      "Smolder relies on his team to keep him safe. Try to find allies who can help you against enemy threats.",
      "Contrapartida enemiga: Smolder relies on his team for safety. Attack him when his team can't save him."
    ]
  },
  "Sona": {
    "championId": "Sona",
    "laneRole": "SUPPORT",
    "difficulty": "Medium",
    "stats": {
      "baseHp": 550,
      "baseArmor": 26,
      "baseMr": 30,
      "attackRange": 550,
      "resourceType": "Mana"
    },
    "abilities": {
      "passive": {
        "name": "Power Chord",
        "description": "Accelerando: Sona gains non-Ultimate ability haste permanently for her basic abilities as she uses her abilities well, up to a cap. Beyond that cap, further successful uses reduce her ultimate's remaining cooldown instead.Power Chord: Every few spell casts, Sona's next attack will deal bonus magic damage in addition to an additional effect based on what basic Ability Sona last activated."
      },
      "q": {
        "name": "Hymn of Valor",
        "description": "Sona plays the Hymn of Valor, sends out bolts of sound, dealing magic damage to two nearby enemies, prioritizing champions and monsters. Sona gains a temporary aura that grants allies tagged by the zone bonus damage on their next attack against enemies."
      },
      "w": {
        "name": "Aria of Perseverance",
        "description": "Sona plays the Aria of Perseverance, sending out protective melodies, healing Sona and a nearby wounded ally. Sona gains a temporary aura that grants allies tagged by the zone a temporary shield."
      },
      "e": {
        "name": "Song of Celerity",
        "description": "Sona plays the Song of Celerity, granting nearby allies bonus Move Speed. Sona gains a temporary aura that grants allied champions tagged by the zone bonus Move Speed."
      },
      "r": {
        "name": "Crescendo",
        "description": "Sona plays her ultimate chord, stunning enemy champions and forcing them to dance and dealing magic damage to them."
      }
    },
    "synergizesWith": [
      "Jinx",
      "KaiSa",
      "Varus"
    ],
    "counters": [
      "Leona",
      "Nautilus",
      "Blitzcrank"
    ],
    "counteredBy": [
      "Morgana",
      "Sivir",
      "Ezreal"
    ],
    "masteryTips": [
      "Make sure to tag your allies while Sona's auras are active, but avoid getting caught out by enemies.",
      "Save Crescendo for the game-altering moment.",
      "Contrapartida enemiga: Spread out when you see Sona so she can't make your entire team dance."
    ]
  },
  "Soraka": {
    "championId": "Soraka",
    "laneRole": "SUPPORT",
    "difficulty": "Easy",
    "stats": {
      "baseHp": 605,
      "baseArmor": 32,
      "baseMr": 30,
      "attackRange": 550,
      "resourceType": "Mana"
    },
    "abilities": {
      "passive": {
        "name": "Salvation",
        "description": "Soraka runs faster towards nearby low health allies."
      },
      "q": {
        "name": "Starcall",
        "description": "A star falls from the sky at the target location dealing magic damage and slowing enemies. If an enemy champion is hit by Starcall, Soraka recovers Health."
      },
      "w": {
        "name": "Astral Infusion",
        "description": "Soraka sacrifices a portion of her own health to heal another friendly champion."
      },
      "e": {
        "name": "Equinox",
        "description": "Creates a zone at a location that silences all enemies inside. When the zone expires, all enemies still inside are rooted."
      },
      "r": {
        "name": "Wish",
        "description": "Soraka fills her allies with hope, instantly restoring health to herself and all allied champions."
      }
    },
    "synergizesWith": [
      "Jinx",
      "KaiSa",
      "Varus"
    ],
    "counters": [
      "Leona",
      "Nautilus",
      "Blitzcrank"
    ],
    "counteredBy": [
      "Morgana",
      "Sivir",
      "Ezreal"
    ],
    "masteryTips": [
      "Soraka is a powerful ally in battle, using her strong healing to keep the party moving forward.",
      "You can use Wish on your allies from across the map to save them from otherwise fatal events.",
      "Contrapartida enemiga: Focus on attacking Soraka when she ever ventures to the frontline to heal her allies."
    ]
  },
  "Swain": {
    "championId": "Swain",
    "laneRole": "MID",
    "difficulty": "Hard",
    "stats": {
      "baseHp": 595,
      "baseArmor": 25,
      "baseMr": 31,
      "attackRange": 525,
      "resourceType": "Mana"
    },
    "abilities": {
      "passive": {
        "name": "Ravenous Flock",
        "description": "Swain's ravens collect Soul Fragments that heal him and permanently increase his maximum health."
      },
      "q": {
        "name": "Death's Hand",
        "description": "Swain unleashes several bolts of eldritch power that pierce through enemies. Enemies hit take more damage for each bolt they are struck by."
      },
      "w": {
        "name": "Vision of Empire",
        "description": "Swain opens a demon eye that deals damage and slows enemies. Champions hit are revealed and also grant Swain a Soul Fragment."
      },
      "e": {
        "name": "Nevermove",
        "description": "Swain launches a wave of demonic power forward. It then returns to Swain and roots enemies it hits. Swain can then choose to pull all rooted champions closer. This ability has a shorter cooldown during Demonic Ascension."
      },
      "r": {
        "name": "Demonic Ascension",
        "description": "Swain transforms into a demon and drains health from nearby enemy champions, minions, and neutral monsters. Swain can cast Demonflare to decimate and slow nearby enemies with a nova of soulfire. This form is indefinite as long as Swain drains enemy champions."
      }
    },
    "synergizesWith": [
      "Jinx",
      "KaiSa",
      "Varus"
    ],
    "counters": [
      "Leona",
      "Nautilus",
      "Blitzcrank"
    ],
    "counteredBy": [
      "Morgana",
      "Sivir",
      "Ezreal"
    ],
    "masteryTips": [
      "If you're having trouble rooting an enemy with Nevermove, try throwing it at opponents when they are near their minions so the explosion surprises them.",
      "While laning, try to use Death's Hand's piercing damage to damage opponents from a safe distance.",
      "Contrapartida enemiga: Swain's passive is very potent if you are immobilized. Make sure to be extra careful around enemies who have immobilizing effects."
    ]
  },
  "Sylas": {
    "championId": "Sylas",
    "laneRole": "MID",
    "difficulty": "Medium",
    "stats": {
      "baseHp": 600,
      "baseArmor": 29,
      "baseMr": 32,
      "attackRange": 175,
      "resourceType": "Mana"
    },
    "abilities": {
      "passive": {
        "name": "Petricite Burst",
        "description": "After casting a spell, Sylas stores a charge of Petricite Burst. Sylas's basic attacks will expend a charge and whirl his energized chains around him dealing bonus magic damage to enemies hit. While Sylas has a charge of Petricite Burst, he gains attack speed."
      },
      "q": {
        "name": "Chain Lash",
        "description": "Sylas lashes his chains out, intersecting at his targeted location dealing damage to and slowing enemies. After a delay, magical energy explodes from the intersection point dealing damage."
      },
      "w": {
        "name": "Kingslayer",
        "description": "Sylas lunges at an enemy with magical force dealing damage and healing himself against enemy champions."
      },
      "e": {
        "name": "Abscond / Abduct",
        "description": "Sylas dashes to a location. Sylas can recast the ability to throw his chains out, pulling himself to an enemy he hits."
      },
      "r": {
        "name": "Hijack",
        "description": "Sylas steals the enemy's ultimate ability and can cast it freely."
      }
    },
    "synergizesWith": [
      "JarvanIV",
      "Sejuani",
      "Vi"
    ],
    "counters": [
      "Lux",
      "Ashe",
      "Jhin"
    ],
    "counteredBy": [
      "Lulu",
      "Malzahar",
      "Zhonya"
    ],
    "masteryTips": [
      "Wait for you or your enemy to reach low health before using Kingslayer for maximum effect.",
      "Space out your ability usage to get maximum effect from Petricite Burst.",
      "Contrapartida enemiga: Sylas's healthbar can be deceptive, watch out for his Kingslayer!"
    ]
  },
};
