/** Parte 1/4 de CANONICAL_CHAMPION_DETAILS (extraída de codexData.ts, datos sin cambios). */
import type { ChampionDetails } from '../codexData';

export const CODEX_PART_1: Record<string, ChampionDetails> = {
  "Aatrox": {
    "championId": "Aatrox",
    "laneRole": "TOP",
    "difficulty": "Medium",
    "stats": {
      "baseHp": 650,
      "baseArmor": 38,
      "baseMr": 32,
      "attackRange": 175,
      "resourceType": "Health"
    },
    "abilities": {
      "passive": {
        "name": "Deathbringer Stance",
        "description": "Periodically, Aatrox's next basic attack deals bonus magic damage and heals him, based on the target's max health."
      },
      "q": {
        "name": "The Darkin Blade",
        "description": "Aatrox slams his greatsword down, dealing physical damage. He can swing three times, each with a different area of effect."
      },
      "w": {
        "name": "Infernal Chains",
        "description": "Aatrox smashes the ground, dealing damage to the first enemy hit. Champions and large monsters have to leave the impact area quickly or they will be dragged to the center and take the damage again."
      },
      "e": {
        "name": "Umbral Dash",
        "description": "Passively, Aatrox heals when damaging enemy champions. On activation, he dashes in a direction."
      },
      "r": {
        "name": "World Ender",
        "description": "Aatrox unleashes his demonic form, fearing nearby enemy minions and gaining attack damage, increased healing, and Move Speed. If he gets a takedown, this effect is extended."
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
      "Use Umbral Dash while casting The Darkin Blade to increase your chances of hitting the enemy.",
      "Crowd Control abilities like Infernal Chains or your allies' immobilizing effects will help you set up The Darkin Blade.",
      "Contrapartida enemiga: Aatrox's attacks are very telegraphed, so use the time to dodge the hit zones."
    ]
  },
  "Ahri": {
    "championId": "Ahri",
    "laneRole": "MID",
    "difficulty": "Medium",
    "stats": {
      "baseHp": 590,
      "baseArmor": 21,
      "baseMr": 30,
      "attackRange": 550,
      "resourceType": "Mana"
    },
    "abilities": {
      "passive": {
        "name": "Essence Theft",
        "description": "After killing 9 minions or monsters, Ahri heals.After taking down an enemy champion, Ahri heals for a greater amount."
      },
      "q": {
        "name": "Orb of Deception",
        "description": "Ahri sends out and pulls back her orb, dealing magic damage on the way out and true damage on the way back."
      },
      "w": {
        "name": "Fox-Fire",
        "description": "Ahri gains a brief burst of Move Speed and releases three fox-fires, that lock onto and attack nearby enemies."
      },
      "e": {
        "name": "Charm",
        "description": "Ahri blows a kiss that damages and charms an enemy it encounters, instantly stopping movement abilities and causing them to walk harmlessly towards her."
      },
      "r": {
        "name": "Spirit Rush",
        "description": "Ahri dashes forward and fires essence bolts, damaging nearby enemies. Spirit Rush can be cast up to three times before going on cooldown, and gains additional recasts when taking down enemy champions."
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
      "Use Charm to set up your combos, it will make landing Orb of Deception and Fox-Fire dramatically easier.",
      "Initiate team fights using Charm, and chase down stragglers with Spirit Rush.",
      "Contrapartida enemiga: Ahri's survivability is dramatically reduced when her Ultimate, Spirit Rush, is down."
    ]
  },
  "Akali": {
    "championId": "Akali",
    "laneRole": "MID",
    "difficulty": "Hard",
    "stats": {
      "baseHp": 600,
      "baseArmor": 23,
      "baseMr": 37,
      "attackRange": 125,
      "resourceType": "Energy"
    },
    "abilities": {
      "passive": {
        "name": "Assassin's Mark",
        "description": "Dealing spell damage to a champion creates a ring of energy around them. Exiting that ring empowers Akali's next Attack with bonus range and damage."
      },
      "q": {
        "name": "Five Point Strike",
        "description": "Akali throws out five kunai, dealing damage based on her bonus Attack Damage and Ability Power and slowing."
      },
      "w": {
        "name": "Twilight Shroud",
        "description": "Akali drops a cover of smoke and briefly gains Move Speed. While inside the shroud, Akali becomes invisible and unable to be selected by enemy spells and attacks. Attacking or using abilities will briefly reveal her."
      },
      "e": {
        "name": "Shuriken Flip",
        "description": "Flip backward and fire a shuriken forward, dealing magic damage. The first enemy or smoke cloud hit is marked. Re-cast to dash to the marked target, dealing additional damage."
      },
      "r": {
        "name": "Perfect Execution",
        "description": "Akali leaps in a direction, damaging enemies she strikes. Re-cast: Akali dashes in a direction, executing all enemies she strikes."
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
      "Akali excels at killing fragile champions. Let your team initiate and then strike at the people in the back.",
      "Twilight Shroud offers safety in even the most dangerous situations. Use that time to save up energy for a quick strike later.",
      "Contrapartida enemiga: Akali can still be hit by area effect spells while obscured inside Twilight Shroud. Doing so will briefly reveal her position."
    ]
  },
  "Akshan": {
    "championId": "Akshan",
    "laneRole": "MID",
    "difficulty": "Easy",
    "stats": {
      "baseHp": 610,
      "baseArmor": 26,
      "baseMr": 33,
      "attackRange": 500,
      "resourceType": "Mana"
    },
    "abilities": {
      "passive": {
        "name": "Dirty Fighting",
        "description": "Every three hits from Akshan's Attacks and Abilities deals bonus damage and grants him a Shield if the target was a champion.When Akshan Attacks, he fires an additional Attack for reduced damage. If he cancels the additional Attack, he instead gains Move Speed."
      },
      "q": {
        "name": "Avengerang",
        "description": "Akshan throws a boomerang that deals damage going out and coming back, extending its range each time it hits an enemy."
      },
      "w": {
        "name": "Going Rogue",
        "description": "Akshan passively marks enemy champions as Scoundrels when they kill his ally champions. If Akshan kills a Scoundrel, he resurrects the allies they killed, gains bonus gold, and clears all marks.When activated, Akshan enters camouflage and gains Move Speed and Mana Regen while moving towards Scoundrels. Akshan loses the camouflage quickly while he is not in brush or near terrain."
      },
      "e": {
        "name": "Heroic Swing",
        "description": "Akshan fires a grappling hook into terrain then swings around it, repeatedly firing at the nearest enemy while swinging. He can jump off early or gets knocked off when colliding with champions or terrain."
      },
      "r": {
        "name": "Comeuppance",
        "description": "Akshan locks onto an enemy champion and starts storing bullets. When released, he fires all stored bullets, dealing damage based on missing health to the first champion, minion, or structure hit."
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
      "Raising an eyebrow in the face of danger, Akshan fights evil with dashing charisma, righteous vengeance, and a conspicuous lack of shirts. He is highly skilled in the art of stealth combat, able to evade the eyes of his enemies and reappear when they least expect him. With a keen sense of justice and a legendary death-reversing weapon, he rights the wrongs of Runeterra's many scoundrels while living by his own moral code: \u201cDon't be an ass.\u201d"
    ]
  },
  "Alistar": {
    "championId": "Alistar",
    "laneRole": "SUPPORT",
    "difficulty": "Hard",
    "stats": {
      "baseHp": 685,
      "baseArmor": 40,
      "baseMr": 32,
      "attackRange": 125,
      "resourceType": "Mana"
    },
    "abilities": {
      "passive": {
        "name": "Triumphant Roar",
        "description": "Alistar charges his roar by stunning or displacing enemy champions or when nearby enemies die. When fully charged he heals himself all nearby allied champions."
      },
      "q": {
        "name": "Pulverize",
        "description": "Alistar smashes the ground, dealing damage to nearby enemies and tossing them into the air."
      },
      "w": {
        "name": "Headbutt",
        "description": "Alistar rams a target with his head, dealing damage and knocking the target back."
      },
      "e": {
        "name": "Trample",
        "description": "Alistar tramples nearby enemy units, ignoring unit collision and gaining stacks if he damages an enemy champion. At full stacks Alistar's next basic attack against an enemy champion deals additional magic damage and stuns them."
      },
      "r": {
        "name": "Unbreakable Will",
        "description": "Alistar lets out a wild roar, removing all crowd control effects on himself, and reducing incoming physical and magical damage for the duration."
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
      "Using Pulverize can allow you to establish better positioning for Headbutt.",
      "Move Speed is very important on Alistar. Consider which boots to buy carefully.",
      "Contrapartida enemiga: Alistar is very disruptive but very tough - try to target more fragile damage dealers."
    ]
  },
  "Ambessa": {
    "championId": "Ambessa",
    "laneRole": "MID",
    "difficulty": "Extreme",
    "stats": {
      "baseHp": 630,
      "baseArmor": 35,
      "baseMr": 32,
      "attackRange": 125,
      "resourceType": "Energy"
    },
    "abilities": {
      "passive": {
        "name": "Drakehound's Step",
        "description": "Entering an attack or movement command while casting an ability will cause Ambessa to dash a short distance once the ability is cast, granting her next attack bonus range, damage, and attack speed, and refunding energy."
      },
      "q": {
        "name": "Cunning Sweep / Sundering Slam",
        "description": "Ambessa sweeps her twin drakehounds in a semicircle in front of her, dealing bonus damage to enemies hit by the blades. Striking an enemy will transform the next cast of this ability for a short period of time, causing her to slam her twin drakehounds down in a line in front of her, dealing bonus damage to the first enemy hit."
      },
      "w": {
        "name": "Repudiation",
        "description": "Ambessa gains a shield, briefly braces herself, and then slams the ground to damage nearby enemies. If she blocked any non-minion damage while bracing herself, this ability will deal increased damage."
      },
      "e": {
        "name": "Lacerate",
        "description": "Ambessa whips her twin drakehounds around herself, damaging and slowing nearby enemies. Initiating Drakehound's Step from this ability causes her to strike a second time at the end of its dash."
      },
      "r": {
        "name": "Public Execution",
        "description": "Ambessa blinks to the farthest enemy champion in a line of her choosing and suppresses them upon her arrival. She then slams the enemy into the ground where they take damage and are stunned."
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
      "Optimiza las cadenas de habilidades de Ambessa aprovechando su ventaja posicional en MID.",
      "Sincroniza tus ventanas de enfriamiento antes de forzar escaramuzas en el r\u00edo o carriles laterales."
    ]
  },
  "Amumu": {
    "championId": "Amumu",
    "laneRole": "JUNGLE",
    "difficulty": "Easy",
    "stats": {
      "baseHp": 685,
      "baseArmor": 33,
      "baseMr": 32,
      "attackRange": 125,
      "resourceType": "Mana"
    },
    "abilities": {
      "passive": {
        "name": "Cursed Touch",
        "description": "Amumu's basic attacks Curse his enemies, causing them to take bonus true damage from incoming magic damage."
      },
      "q": {
        "name": "Bandage Toss",
        "description": "Amumu tosses a sticky bandage at a target, stunning and damaging the target while he pulls himself to them."
      },
      "w": {
        "name": "Despair",
        "description": "Overcome by anguish, nearby enemies lose a percentage of their maximum Health each second and have their Curses refreshed."
      },
      "e": {
        "name": "Tantrum",
        "description": "Permanently reduces the physical damage Amumu would take. Amumu can unleash his rage, dealing damage to surrounding enemies. Each time Amumu is hit, the cooldown on Tantrum is reduced."
      },
      "r": {
        "name": "Curse of the Sad Mummy",
        "description": "Amumu entangles surrounding enemy units in bandages, applying his Curse, damaging and stunning them."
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
      "Amumu is highly dependent on teammates, so try laning with your friends for maximum effectiveness.",
      "Cooldown Reduction on Amumu is very strong, but it's often difficult to itemize for it. Grab the Golem buff whenever possible to gain Cooldown Reduction without sacrificing stats.",
      "Contrapartida enemiga: Avoid bunching up with other allies when Amumu has his ultimate available."
    ]
  },
  "Anivia": {
    "championId": "Anivia",
    "laneRole": "MID",
    "difficulty": "Extreme",
    "stats": {
      "baseHp": 550,
      "baseArmor": 19,
      "baseMr": 30,
      "attackRange": 600,
      "resourceType": "Mana"
    },
    "abilities": {
      "passive": {
        "name": "Rebirth",
        "description": "Upon taking fatal damage, Anivia reverts to an egg and is reborn with full health."
      },
      "q": {
        "name": "Flash Frost",
        "description": "Anivia brings her wings together and summons a sphere of ice that flies towards her opponents, chilling and damaging anyone in its path. When the sphere explodes it does moderate damage in a radius, stunning anyone in the area."
      },
      "w": {
        "name": "Crystallize",
        "description": "Anivia condenses the moisture in the air into an impassable wall of ice to block all movement. The wall only lasts a short duration before it melts."
      },
      "e": {
        "name": "Frostbite",
        "description": "With a flap of her wings, Anivia blasts a freezing gust of wind at her target, dealing damage. If the target was recently hit by Flash Frost or damaged by a fully formed Glacial Storm, the damage they take is doubled."
      },
      "r": {
        "name": "Glacial Storm",
        "description": "Anivia summons a driving rain of ice and hail to damage her enemies and slow their advance."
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
      "Timing Flash Frost with Frostbite can lead to devastating combinations.",
      "Anivia is extremely reliant on Mana for Glacial Storm. Try getting items with Mana or going for a Crest of the Ancient Golem buff on Summoner's Rift.",
      "Contrapartida enemiga: Try to gank Anivia when she's laning. With multiple people, it is easier to ensure that her egg dies."
    ]
  },
  "Annie": {
    "championId": "Annie",
    "laneRole": "MID",
    "difficulty": "Medium",
    "stats": {
      "baseHp": 560,
      "baseArmor": 23,
      "baseMr": 30,
      "attackRange": 625,
      "resourceType": "Mana"
    },
    "abilities": {
      "passive": {
        "name": "Pyromania",
        "description": "After casting 4 spells, Annie's next offensive spell will stun the target.Annie begins the game and respawns with Pyromania available."
      },
      "q": {
        "name": "Disintegrate",
        "description": "Annie hurls a Mana infused fireball, dealing damage and refunding the Mana cost if it destroys the target."
      },
      "w": {
        "name": "Incinerate",
        "description": "Annie casts a blazing cone of fire, dealing damage to all enemies in the area."
      },
      "e": {
        "name": "Molten Shield",
        "description": "Grants Annie or an ally a shield, a burst of Move Speed, and damages enemies who strike her with attacks or spells."
      },
      "r": {
        "name": "Summon: Tibbers",
        "description": "Annie wills her bear Tibbers to life, dealing damage to units in the area. Tibbers can attack and also burns enemies that stand near him."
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
      "Storing a stun for use with her ultimate can turn the tide of a team fight.",
      "Striking killing blows on minions with Disintegrate enables Annie to farm extremely well early in the game.",
      "Contrapartida enemiga: Annie's summoned bear, Tibbers, burns opposing units around himself. Try to keep your distance from him after he's been summoned."
    ]
  },
  "Aphelios": {
    "championId": "Aphelios",
    "laneRole": "BOT",
    "difficulty": "Extreme",
    "stats": {
      "baseHp": 600,
      "baseArmor": 26,
      "baseMr": 33,
      "attackRange": 550,
      "resourceType": "Mana"
    },
    "abilities": {
      "passive": {
        "name": "The Hitman and the Seer",
        "description": "Aphelios wields 5 Lunari Weapons made by his sister Alune. He has access to two at a time: one main-hand and one off-hand. Each weapon has a unique Basic Attack and Ability. Attacks and abilities consume a weapon's ammo. When out of ammo, Aphelios discards the weapon and Alune summons the next of the 5."
      },
      "q": {
        "name": "Weapon Abilites",
        "description": "Aphelios has 5 different activated abilities, based on his main-hand weapon:Calibrum (Rifle): Long range shot that marks its target for a long-range follow-up attack.Severum (Scythe Pistol): Run fast while attacking nearby enemies with both weapons.Gravitum (Cannon): Root all enemies slowed by this weapon.Infernum (Flamethrower): Blast enemies in a cone and attack them with your off-hand weapon.Crescendum (Chakram): Deploy a sentry that shoots your off-hand weapon."
      },
      "w": {
        "name": "Phase",
        "description": "Aphelios swaps his main-hand gun with his off-hand gun, replacing his basic attack and activated ability."
      },
      "e": {
        "name": "Weapon Queue System",
        "description": "Aphelios has no third ability. This slot shows the next weapon Alune will give him. Weapon order begins fixed but may change over game time -- when a weapon is out of ammo it goes to the end of the order."
      },
      "r": {
        "name": "Moonlight Vigil",
        "description": "Fire a concentrated blast of moonlight that explodes on enemy champions. Applies the unique effect of Aphelios' main-hand gun."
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
      "Each of Aphelios' weapons have different strengths, so try to find the right situation for your current weapons.",
      "Contrapartida enemiga: Each of Aphelios' weapons have different weaknesses, try to exploit the ones that work best for your champion. Watch out for the purple Gravity gun, it can root you."
    ]
  },
  "Ashe": {
    "championId": "Ashe",
    "laneRole": "BOT",
    "difficulty": "Medium",
    "stats": {
      "baseHp": 610,
      "baseArmor": 26,
      "baseMr": 33,
      "attackRange": 600,
      "resourceType": "Mana"
    },
    "abilities": {
      "passive": {
        "name": "Frost Shot",
        "description": "Ashe's attacks slow their target, causing her to deal increased damage to these targets.Ashe's critical strikes deal no bonus damage but apply an empowered slow to the target."
      },
      "q": {
        "name": "Ranger's Focus",
        "description": "Ashe builds up Focus by attacking. At maximum Focus, Ashe can cast Ranger's Focus to consume all stacks of Focus, temporarily increasing her Attack Speed and transforming her basic attack into a powerful flurry attack for the duration."
      },
      "w": {
        "name": "Volley",
        "description": "Ashe fires arrows in a cone for increased damage. Also applies Frost Shot."
      },
      "e": {
        "name": "Hawkshot",
        "description": "Ashe sends her Hawk Spirit on a scouting mission anywhere on the map."
      },
      "r": {
        "name": "Enchanted Crystal Arrow",
        "description": "Ashe fires a missile of ice in a straight line. If the arrow collides with an enemy Champion, it deals damage and stuns the Champion, stunning for longer the farther arrow has traveled. In addition, surrounding enemy units take damage and are slowed."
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
      "Try to fire Enchanted Crystal Arrow in the same direction enemies are moving, so it is more likely to hit.",
      "Volley arrows are blocked by the first enemy they hit, so keep your distance to avoid having them all absorbed by enemy frontliners.",
      "Contrapartida enemiga: Ashe has very few defensive options, and she's a good target to gank."
    ]
  },
  "AurelionSol": {
    "championId": "AurelionSol",
    "laneRole": "MID",
    "difficulty": "Hard",
    "stats": {
      "baseHp": 600,
      "baseArmor": 22,
      "baseMr": 30,
      "attackRange": 550,
      "resourceType": "Mana"
    },
    "abilities": {
      "passive": {
        "name": "Cosmic Creator",
        "description": "Aurelion Sol's damaging Abilities break down enemies into stacks of Stardust, which permanently improves each of his abilities."
      },
      "q": {
        "name": "Breath of Light",
        "description": "Aurelion Sol channels his dragon breath for a few seconds, damaging the first enemy hit and splashing reduced damage onto nearby enemies. Each second the breath is channeled directly at an enemy will deal bonus damage, which is improved by the amount of Stardust that's been collected. This ability collects Stardust if the target is a champion."
      },
      "w": {
        "name": "Astral Flight",
        "description": "Aurelion Sol flies over terrain in a targeted direction. While in this state, he can cast other abilities. Breath of Light no longer has a cooldown or maximum channel duration and deals increased damage while flying.Astral Flight's remaining cooldown is reduced whenever an enemy champion dies after being recently damaged by Aurelion Sol.Stardust increases Astral Flight's maximum range."
      },
      "e": {
        "name": "Singularity",
        "description": "Aurelion Sol summons a black hole, damaging enemies and slowly pulling them toward its center. This ability grants Stardust each time an enemy dies within the black hole and for each second an enemy champion is caught inside it. The center of the black hole executes enemies who are below a certain percentage of their maximum health. Stardust increases Singularity's area as well as the execution threshold."
      },
      "r": {
        "name": "Falling Star / The Skies Descend",
        "description": "Falling Star: Aurelion Sol crashes a star into the earth. This impact deals magic damage and stuns enemies while also granting Stardust for each enemy champion it hits. Gathering enough Stardust transforms Aurelion Sol's next Falling Star into The Skies Descend.The Skies Descend: Aurelion Sol drags a giant star down from the heavens with an increased impact zone and increased damage, knocking up enemies rather than stunning them. A shockwave then spreads from the edge of the impact zone, which damages and slows the enemies it hits. Stardust increases the impact area of both Falling Star and The Skies Descend."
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
      "Optimiza las cadenas de habilidades de Aurelion Sol aprovechando su ventaja posicional en MID.",
      "Sincroniza tus ventanas de enfriamiento antes de forzar escaramuzas en el r\u00edo o carriles laterales."
    ]
  },
  "Aurora": {
    "championId": "Aurora",
    "laneRole": "MID",
    "difficulty": "Medium",
    "stats": {
      "baseHp": 607,
      "baseArmor": 23,
      "baseMr": 32,
      "attackRange": 550,
      "resourceType": "Mana"
    },
    "abilities": {
      "passive": {
        "name": "Spirit Abjuration",
        "description": "Aurora's spells and attacks exorcise spirits from the enemies she damages. Exorcised spirits follow Aurora around and heal her."
      },
      "q": {
        "name": "Twofold Hex",
        "description": "Aurora sends out a missile that curses any enemies it hits. She can then recast the ability to draw active curses back toward herself, damaging foes who are hit along the way."
      },
      "w": {
        "name": "Across the Veil",
        "description": "Aurora leaps in a direction of her choosing, entering the spirit realm upon landing, becoming invisible, and gaining Move Speed for a short duration of time."
      },
      "e": {
        "name": "The Weirding",
        "description": "Aurora converges the realms, sending out a blast of spirit magic that damages and slows enemies before Aurora hops backward to safety."
      },
      "r": {
        "name": "Between Worlds",
        "description": "Aurora leaps in a direction of her choosing, releasing a shockwave that damages and slows any enemies it hits. Afterward, she creates an area that slows enemies within it and allows Aurora to teleport from one side of the area to the other."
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
      "Optimiza las cadenas de habilidades de Aurora aprovechando su ventaja posicional en MID.",
      "Sincroniza tus ventanas de enfriamiento antes de forzar escaramuzas en el r\u00edo o carriles laterales."
    ]
  },
  "Azir": {
    "championId": "Azir",
    "laneRole": "MID",
    "difficulty": "Extreme",
    "stats": {
      "baseHp": 575,
      "baseArmor": 25,
      "baseMr": 30,
      "attackRange": 525,
      "resourceType": "Mana"
    },
    "abilities": {
      "passive": {
        "name": "Shurima's Legacy",
        "description": "Azir can summon the Disc of the Sun from the ruins of allied or enemy turrets."
      },
      "q": {
        "name": "Conquering Sands",
        "description": "Azir sends all Sand Soldiers towards a location. Sand Soldiers deal magic damage to enemies they pass through and apply a slow for 1 second."
      },
      "w": {
        "name": "Arise!",
        "description": "Azir summons a Sand Soldier to attack nearby targets for him, replacing his basic attack against targets within the soldier's range. Their attacks deal magic damage to enemies in a line."
      },
      "e": {
        "name": "Shifting Sands",
        "description": "Azir shields himself briefly and dashes to one of his Sand Soldiers, damaging enemies. If he hits an enemy champion, he instantly readies a new Sand Soldier for deployment and halts his dash."
      },
      "r": {
        "name": "Emperor's Divide",
        "description": "Azir summons a wall of soldiers which charge forward, knocking back and damaging enemies."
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
      "Be careful about putting down both of the soldiers stored by Arise! Unless you're going all-in, always have a soldier in your back pocket if you need to escape over a wall or if you misposition your other soldier and need damage now.",
      "In the lane, try to position your soldiers between the enemy's minions and the enemy champion. This way you can use them both to last hit and to project threat onto your lane opponent.",
      "Contrapartida enemiga: Azir relies on his soldiers to deal damage and can only move them so often. Try to capitalize on windows of time when his soldiers are stationary."
    ]
  },
  "Bard": {
    "championId": "Bard",
    "laneRole": "SUPPORT",
    "difficulty": "Extreme",
    "stats": {
      "baseHp": 630,
      "baseArmor": 32,
      "baseMr": 30,
      "attackRange": 500,
      "resourceType": "Mana"
    },
    "abilities": {
      "passive": {
        "name": "Traveler's Call",
        "description": "Meeps: Bard attracts lesser spirits that assist with his basic attacks to deal extra magic damage. When Bard has collected enough Chimes, his meeps will also deal damage in an area and slow enemies hit.Chimes: Ancient chimes randomly appear for Bard to collect. These grant experience, restore mana, and provide out of combat Move Speed."
      },
      "q": {
        "name": "Cosmic Binding",
        "description": "Bard fires a missile which will slow the first enemy struck, and continue onward. If it strikes a wall, it will stun the initial target; if it strikes another enemy, it will stun them both."
      },
      "w": {
        "name": "Caretaker's Shrine",
        "description": "Reveals a Health shrine which powers up over a short time, disappearing after healing and speeding up the first ally that touches it."
      },
      "e": {
        "name": "Magical Journey",
        "description": "Bard opens a portal in nearby terrain. Allies and enemies alike can take a one-way trip through that terrain by moving into the portal."
      },
      "r": {
        "name": "Tempered Fate",
        "description": "Bard sends spirit energy arcing to a location, putting all champions, minions, monsters, and turrets hit into stasis for a brief time."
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
      "It's important to collect chimes to improve your meep's attacks, but don't neglect your lane partner! Try to make a big entrance by bringing an ally into the lane with you with Magical Journey.",
      "Let your Caretaker's Shrines charge up - they heal for a lot more when at full power.",
      "Contrapartida enemiga: Bard's opponents can also travel through his Magical Journey doorways. You can follow him, if you think it's safe."
    ]
  },
  "Belveth": {
    "championId": "Belveth",
    "laneRole": "JUNGLE",
    "difficulty": "Extreme",
    "stats": {
      "baseHp": 580,
      "baseArmor": 28,
      "baseMr": 32,
      "attackRange": 150,
      "resourceType": "None"
    },
    "abilities": {
      "passive": {
        "name": "Death in Lavender ",
        "description": "Bel'Veth gains permanent attack speed stacks after taking down large minions and monsters and champions. She also gains temporary bonus attack speed after using an ability."
      },
      "q": {
        "name": "Void Surge",
        "description": "Bel'Veth dashes in a chosen direction and damages all enemies she passes through."
      },
      "w": {
        "name": "Above and Below",
        "description": "Bel'Veth slams her tail to the ground, damaging, knocking up, and slowing her enemies."
      },
      "e": {
        "name": "Royal Maelstrom",
        "description": "Bel'Veth roots herself in place, channeling a storm of slashes around her that targets the lowest-health enemy and grants her lifesteal and damage reduction."
      },
      "r": {
        "name": "Endless Banquet",
        "description": "Bel'Veth consumes Void coral remnants, transforming into her true form and increasing her max health, attack range, and attack speed. Consuming the Void coral remnants of a Void epic monster will grant her the power to summon Void remora."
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
      "Optimiza las cadenas de habilidades de Bel'Veth aprovechando su ventaja posicional en JUNGLE.",
      "Sincroniza tus ventanas de enfriamiento antes de forzar escaramuzas en el r\u00edo o carriles laterales."
    ]
  },
  "Blitzcrank": {
    "championId": "Blitzcrank",
    "laneRole": "SUPPORT",
    "difficulty": "Medium",
    "stats": {
      "baseHp": 600,
      "baseArmor": 37,
      "baseMr": 32,
      "attackRange": 125,
      "resourceType": "Mana"
    },
    "abilities": {
      "passive": {
        "name": "Mana Barrier",
        "description": "Blitzcrank gains a shield based on their mana when dropping to low health."
      },
      "q": {
        "name": "Rocket Grab",
        "description": "Blitzcrank fires their right hand to grab an opponent on its path, dealing damage and dragging it back to them."
      },
      "w": {
        "name": "Overdrive",
        "description": "Blitzcrank super charges themself to get dramatically increased Move and Attack Speed. They are temporarily slowed after the effect ends."
      },
      "e": {
        "name": "Power Fist",
        "description": "Blitzcrank charges up their fist to make the next attack deal double damage and pop their target up in the air."
      },
      "r": {
        "name": "Static Field",
        "description": "Enemies attacked by Blitzcrank are marked and take lightning damage after 1 second. Additionally, Blitzcrank can activate this ability to remove nearby enemies' shields, damage them, and silence them briefly."
      }
    },
    "synergizesWith": [
      "Jinx",
      "KaiSa",
      "Varus"
    ],
    "counters": [
      "Leona",
      "Nautilus"
    ],
    "counteredBy": [
      "Morgana",
      "Sivir",
      "Ezreal"
    ],
    "masteryTips": [
      "The 1-2-3 combo of Rocket Grab, Power Fist, and Static Field can devastate an individual opponent.",
      "Using Blitzcrank's grab to pull an enemy into your tower range followed by a Power Fist will allow the tower to get several hits on them.",
      "Contrapartida enemiga: Blitzcrank's passive Mana Barrier grants him a shield when he is low on health."
    ]
  },
  "Brand": {
    "championId": "Brand",
    "laneRole": "SUPPORT",
    "difficulty": "Medium",
    "stats": {
      "baseHp": 570,
      "baseArmor": 24,
      "baseMr": 30,
      "attackRange": 550,
      "resourceType": "Mana"
    },
    "abilities": {
      "passive": {
        "name": "Blaze",
        "description": "Brand's spells light his targets ablaze, dealing damage over 4 seconds, stacking up to 3 times. If Brand kills an enemy while it is ablaze he regains mana. When Blaze reaches max stacks on a Champion or large monster, it becomes unstable. It detonates in 2 seconds, applying spell effects and dealing massive damage in an area around the victim."
      },
      "q": {
        "name": "Sear",
        "description": "Brand launches a ball of fire forward that deals magic damage. If the target is ablaze, Sear will stun the target."
      },
      "w": {
        "name": "Pillar of Flame",
        "description": "After a short delay, Brand creates a Pillar of Flame at a target area, dealing magic damage to enemy units within the area. Units that are ablaze take an additional 25% damage."
      },
      "e": {
        "name": "Conflagration",
        "description": "Brand conjures a powerful blast at his target that spreads to nearby enemies, dealing magic damage. If the target is ablaze, Conflagration's spread is doubled."
      },
      "r": {
        "name": "Pyroclasm",
        "description": "Brand unleashes a devastating torrent of fire that bounces up to 5 times off of Brand and nearby enemies, dealing magic damage to enemies each time bounce. Bounces prioritize stacking Blaze to max on Champions. If a target is ablaze, Pyroclasm will briefly slow them."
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
      "You can deter enemies from standing near their minions by setting them ablaze, due to Conflagration.",
      "You can use Brand's abilities in a variety of combinations to maximize his damage in different situations.",
      "Contrapartida enemiga: Brand must land an ability before his combo is able to get started. Dodging his Sear or Pillar of Flame will disrupt his rhythm."
    ]
  },
  "Braum": {
    "championId": "Braum",
    "laneRole": "SUPPORT",
    "difficulty": "Easy",
    "stats": {
      "baseHp": 610,
      "baseArmor": 35,
      "baseMr": 32,
      "attackRange": 125,
      "resourceType": "Mana"
    },
    "abilities": {
      "passive": {
        "name": "Concussive Blows",
        "description": "Braum's basic attacks apply Concussive Blows. Once the first stack is applied, ally basic attacks also stack Concussive Blows. Upon reaching 4 stacks, the target is stunned and takes magic damage. For the next few seconds they cannot receive new stacks, but take bonus magic damage from Braum's attacks."
      },
      "q": {
        "name": "Winter's Bite",
        "description": "Braum propels freezing ice from his shield, slowing and dealing magic damage.Applies a stack of Concussive Blows."
      },
      "w": {
        "name": "Stand Behind Me",
        "description": "Braum leaps to a target allied champion or minion. On arrival, Braum and the ally gain Armor and Magic Resist for a few seconds."
      },
      "e": {
        "name": "Unbreakable",
        "description": "Braum raises his shield in a direction for several seconds, intercepting all projectiles causing them to hit him and be destroyed. He negates the damage of the first attack completely and reduces the damage of all subsequent attacks from this direction."
      },
      "r": {
        "name": "Glacial Fissure",
        "description": "Braum slams the ground, knocking up enemies nearby and in a line in front of him. A fissure is left along the line that slows enemies."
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
      "Work with your allies to stack Concussive Blows, encourage them to basic attack marked targets.",
      "Leap in front of squishy friends and shield them from projectiles with Unbreakable.",
      "Contrapartida enemiga: Braum must land Winter's Bite or a basic attack to start Concussive Blows. If you get marked, exit combat range before getting hit 3 more times to avoid the stun."
    ]
  },
  "Briar": {
    "championId": "Briar",
    "laneRole": "JUNGLE",
    "difficulty": "Easy",
    "stats": {
      "baseHp": 625,
      "baseArmor": 30,
      "baseMr": 32,
      "attackRange": 125,
      "resourceType": "Fury"
    },
    "abilities": {
      "passive": {
        "name": "Crimson Curse",
        "description": "Briar's attacks and abilities apply a stacking bleed that heals her for a portion of the damage it deals. Perpetually hungry, she gains increased healing based on her missing Health, but lacks innate Health Regeneration."
      },
      "q": {
        "name": "Head Rush",
        "description": "Briar leaps to a unit and hits enemies with The Heel Wheel (of Pain), stunning them and breaking their Armor."
      },
      "w": {
        "name": "Blood Frenzy / Snack Attack",
        "description": "Briar leaps forward and shatters her pillory, entering a Blood Frenzy that causes her to relentlessly pursue the nearest enemy (prioritizing champions). While frenzied, she gains increased Attack Speed and Move Speed, and her attacks deal damage in an area around her target.Briar can reactivate this ability while frenzied to take a CHOMP out of her target on her next attack, dealing additional damage based on their missing Health, and healing Briar based on the damage she deals."
      },
      "e": {
        "name": "Chilling Scream",
        "description": "Briar refocuses her mind, removing Blood Frenzy and channeling energy into a powerful scream that damages and slows enemies. While charging, she takes reduced damage and heals for a portion of her max Health. A fully charged scream knocks foes back, dealing additional damage and stunning those who collide with a wall."
      },
      "r": {
        "name": "Certain Death",
        "description": "Briar kicks her pillory's hemolith gemstone, marking the first champion it hits as her prey. She then beelines straight to them, fearing other surrounding enemies upon arriving at her target, and enters a state of complete hemomania. She will pursue her prey until death, gaining the benefits of Blood Frenzy as well as additional Armor, Magic Resistance, Life Steal, and Move Speed."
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
      "Optimiza las cadenas de habilidades de Briar aprovechando su ventaja posicional en JUNGLE.",
      "Sincroniza tus ventanas de enfriamiento antes de forzar escaramuzas en el r\u00edo o carriles laterales."
    ]
  },
  "Caitlyn": {
    "championId": "Caitlyn",
    "laneRole": "BOT",
    "difficulty": "Medium",
    "stats": {
      "baseHp": 580,
      "baseArmor": 27,
      "baseMr": 33,
      "attackRange": 650,
      "resourceType": "Mana"
    },
    "abilities": {
      "passive": {
        "name": "Headshot",
        "description": "Every few basic attacks, or against a target she has trapped or netted, Caitlyn will fire a headshot dealing bonus damage that scales with her critical strike chance. On trapped or netted targets, Caitlyn's Headshot attack range is doubled."
      },
      "q": {
        "name": "Piltover Peacemaker",
        "description": "Caitlyn revs up her rifle for 1 second to unleash a penetrating shot that deals physical damage (deals less damage to subsequent targets)."
      },
      "w": {
        "name": "Yordle Snap Trap",
        "description": "Caitlyn sets a trap that, when sprung, reveals and immobilizes the enemy champion for 1.5 seconds, granting Caitlyn an empowered Headshot."
      },
      "e": {
        "name": "90 Caliber Net",
        "description": "Caitlyn fires a heavy net to slow her target. The recoil knocks Caitlyn back."
      },
      "r": {
        "name": "Ace in the Hole",
        "description": "Caitlyn takes time to line up the perfect shot, dealing massive damage to a single target at a huge range. Enemy champions can intercept the bullet for their ally."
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
      "Make use of her Yordle Snap Traps by placing them pre-emptively to ensure that you'll have one off of cooldown during combat.",
      "Avoid using Ace in the Hole in large team melees as it might be blocked by the wrong target.",
      "Contrapartida enemiga: Keep behind allied minions if Caitlyn is harassing you with Piltover Peacemaker (it deals less damage with each subsequent target)."
    ]
  },
  "Camille": {
    "championId": "Camille",
    "laneRole": "TOP",
    "difficulty": "Medium",
    "stats": {
      "baseHp": 650,
      "baseArmor": 35,
      "baseMr": 32,
      "attackRange": 125,
      "resourceType": "Mana"
    },
    "abilities": {
      "passive": {
        "name": "Adaptive Defenses",
        "description": "Basic attacks on champions grant a shield equal to a percentage of Camille's maximum health against their damage type (Physical or Magic) for a brief duration."
      },
      "q": {
        "name": "Precision Protocol",
        "description": "Camille's next attack deals bonus damage and grants bonus Move Speed. This spell can be recast for a short period of time, doing significantly increased bonus damage if Camille delays a period of time between the two attacks."
      },
      "w": {
        "name": "Tactical Sweep",
        "description": "Camille blasts in a cone after a delay, dealing damage. Enemies in the outer half are slowed and take extra damage, while also healing Camille."
      },
      "e": {
        "name": "Hookshot",
        "description": "Camille pulls herself to a wall, leaping off and knocking up enemy champions upon landing."
      },
      "r": {
        "name": "The Hextech Ultimatum",
        "description": "Camille dashes to target champion, anchoring them to the area. She also deals bonus magic damage to the target with her basic attacks."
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
      "Try waiting until the other team is distracted with fighting your team, and use Hookshot to pick off vulnerable targets.",
      "Use the CC from your abilities to land both of your Precision Protocol attacks on enemies.",
      "Contrapartida enemiga: Camille's shield only works against one damage type, so hit her when she's vulnerable to your damage."
    ]
  },
  "Cassiopeia": {
    "championId": "Cassiopeia",
    "laneRole": "MID",
    "difficulty": "Extreme",
    "stats": {
      "baseHp": 630,
      "baseArmor": 18,
      "baseMr": 32,
      "attackRange": 550,
      "resourceType": "Mana"
    },
    "abilities": {
      "passive": {
        "name": "Serpentine Grace",
        "description": "All Move Speed bonuses are more effective on Cassiopeia."
      },
      "q": {
        "name": "Noxious Blast",
        "description": "Cassiopeia blasts an area with Poison after a brief delay, granting her increased Move Speed if she hits an enemy champion."
      },
      "w": {
        "name": "Miasma",
        "description": "Cassiopeia releases several clouds of poison, slowing, grounding, and lightly damaging enemies that pass through them. Grounded enemies cannot use Movement abilities."
      },
      "e": {
        "name": "Twin Fang",
        "description": "Cassiopeia lets loose an attack that deals increased damage to Poisoned targets and heals her for a percentage of the damage dealt. If the target dies from this attack, Cassiopeia regains Mana."
      },
      "r": {
        "name": "Petrifying Gaze",
        "description": "Cassiopeia releases a swirl of magical energy from her eyes, stunning any enemies in front of her that are facing her and slowing any others with their back turned."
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
      "Use Twin Fang on poisoned stationary targets like monsters and units stunned by her Petrifying Gaze for maximum damage.",
      "Lead your enemy when targeting with Noxious Blast to ensure the hit.",
      "Contrapartida enemiga: Be wary of Cassiopeia's damage potential with Twin Fang when she has you poisoned."
    ]
  },
  "Chogath": {
    "championId": "Chogath",
    "laneRole": "TOP",
    "difficulty": "Medium",
    "stats": {
      "baseHp": 644,
      "baseArmor": 38,
      "baseMr": 32,
      "attackRange": 125,
      "resourceType": "Mana"
    },
    "abilities": {
      "passive": {
        "name": "Carnivore",
        "description": "Whenever Cho'Gath kills a unit, he recovers Health and Mana. The values restored increase with Cho'Gath's level."
      },
      "q": {
        "name": "Rupture",
        "description": "Ruptures the ground at target location, popping enemy units into the air, dealing damage and slowing them."
      },
      "w": {
        "name": "Feral Scream",
        "description": "Cho'Gath unleashes a terrible scream at enemies in a cone, dealing magic damage and Silencing enemies for a few seconds."
      },
      "e": {
        "name": "Vorpal Spikes",
        "description": "Cho'Gath's attacks release deadly spikes, dealing damage and slowing all enemy units in front of him."
      },
      "r": {
        "name": "Feast",
        "description": "Devours an enemy unit, dealing a high amount of true damage. If the target is killed, Cho'Gath grows, gaining maximum Health."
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
      "Try to line up your attacks with Vorpal Spikes so that they kill minions and harass enemy champions at the same time.",
      "If you're having difficulty feasting upon champions, try eating minions until you're larger.",
      "Contrapartida enemiga: Purchasing a few HP items decreases the chances of Cho'Gath killing you quickly."
    ]
  },
  "Corki": {
    "championId": "Corki",
    "laneRole": "MID",
    "difficulty": "Medium",
    "stats": {
      "baseHp": 610,
      "baseArmor": 27,
      "baseMr": 33,
      "attackRange": 550,
      "resourceType": "Mana"
    },
    "abilities": {
      "passive": {
        "name": "Hextech Munitions",
        "description": "A percentage of Corki's basic attack damage is dealt as bonus true damage."
      },
      "q": {
        "name": "Phosphorus Bomb",
        "description": "Corki fires a flash bomb at a target location, dealing magic damage to enemies in the area. This attack additionally reveals units in the area for a duration."
      },
      "w": {
        "name": "Valkyrie",
        "description": "Corki flies a short distance, dropping bombs that create a trail of fire that damages opponents who remain in it."
      },
      "e": {
        "name": "Gatling Gun",
        "description": "Corki's gatling gun rapidly fires in a cone in front of him, dealing damage and reducing enemy Armor and Magic Resist."
      },
      "r": {
        "name": "Missile Barrage",
        "description": "Corki fires a missile toward his target location that explodes on impact, dealing damage to enemies in an area. Corki stores missiles over time, up to a maximum. Every 3rd missile fired will be a Big One, dealing extra damage."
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
      "Phosphorus Bomb can be used to reveal enemy units that might be hiding in a nearby patch of brush.",
      "Valkyrie can be used defensively as well, so try using it for a quick escape.",
      "Contrapartida enemiga: Watch out for Corki's Missile Barrage. They deal splash damage, so you can get hit even when hiding behind minions."
    ]
  },
  "Darius": {
    "championId": "Darius",
    "laneRole": "TOP",
    "difficulty": "Easy",
    "stats": {
      "baseHp": 652,
      "baseArmor": 37,
      "baseMr": 32,
      "attackRange": 175,
      "resourceType": "Mana"
    },
    "abilities": {
      "passive": {
        "name": "Hemorrhage",
        "description": "Darius' attacks and damaging abilities cause enemies to bleed for physical damage over 5 seconds, stacking up to 5 times. Darius enrages and gains massive Attack Damage when his target reaches max stacks."
      },
      "q": {
        "name": "Decimate",
        "description": "Darius winds up and swings his axe in a wide circle. Enemies struck by the blade take more damage than those struck by the handle. Darius heals based on enemy champions and large monsters hit by the blade."
      },
      "w": {
        "name": "Crippling Strike",
        "description": "Darius's next attack strikes an enemy's crucial artery. As they bleed out, their Move Speed is slowed."
      },
      "e": {
        "name": "Apprehend",
        "description": "Darius hones his axe, passively causing his physical damage to ignore a percentage of his target's Armor. When activated, Darius sweeps up his enemies with his axe's hook and pulls them to him."
      },
      "r": {
        "name": "Noxian Guillotine",
        "description": "Darius leaps to an enemy champion and strikes a lethal blow, dealing true damage. This damage is increased for each stack of Hemorrhage on the target. If Noxian Guillotine is a killing blow, its cooldown is refreshed for a brief duration."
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
      "Decimate is a powerful harassment ability. Strike an enemy from maximum range for the greatest effect.",
      "Noxian Guillotine does more damage the more attacks you can land prior to it. Use Noxian Might to deal maximum damage.",
      "Contrapartida enemiga: When Darius's axe grab is on cooldown, he is vulnerable to harassment attacks."
    ]
  },
  "Diana": {
    "championId": "Diana",
    "laneRole": "JUNGLE",
    "difficulty": "Medium",
    "stats": {
      "baseHp": 640,
      "baseArmor": 31,
      "baseMr": 32,
      "attackRange": 150,
      "resourceType": "Mana"
    },
    "abilities": {
      "passive": {
        "name": "Moonsilver Blade",
        "description": "Every third strike cleaves nearby enemies for an additional magic damage. After casting a spell, Diana gains Attack Speed for 5 seconds."
      },
      "q": {
        "name": "Crescent Strike",
        "description": "Unleashes a bolt of lunar energy in an arc dealing magic damage.Afflicts enemies struck with Moonlight, revealing them if they are not stealthed for 3 seconds."
      },
      "w": {
        "name": "Pale Cascade",
        "description": "Diana creates three orbiting spheres that detonate on contact with enemies to deal damage in an area. She also gains a temporary shield that absorbs damage. If her third sphere detonates, the shield gains additional strength."
      },
      "e": {
        "name": "Lunar Rush",
        "description": "Becomes the living embodiment of the vengeful moon, dashing to an enemy and dealing magic damage.Lunar Rush has no cooldown when used to dash to an enemy afflicted with Moonlight. All other enemies will have the Moonlight debuff removed regardless of whether they were the target of Lunar Rush."
      },
      "r": {
        "name": "Moonfall",
        "description": "Diana reveals and draws in all nearby enemies and slows them.If Diana pulls in one or more enemy champions, the moonlight crashes down onto her after a short delay, dealing magic damage in an area around her, increased for each target beyond the first pulled."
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
      "Landing Crescent Strike is critically important, but don't be afraid to miss. The cooldown is short and the mana cost is low.",
      "Consider when to cast Lunar Rush without Moonlight and when to wait for another Crescent Strike.",
      "Contrapartida enemiga: Dodge Crescent Strike, or move to safety if you are affected by Moonlight."
    ]
  },
  "Draven": {
    "championId": "Draven",
    "laneRole": "BOT",
    "difficulty": "Hard",
    "stats": {
      "baseHp": 675,
      "baseArmor": 29,
      "baseMr": 33,
      "attackRange": 550,
      "resourceType": "Mana"
    },
    "abilities": {
      "passive": {
        "name": "League of Draven",
        "description": "Draven gains his fans' Adoration when he catches a Spinning Axe or kills a minion, monster, or tower. Killing enemy champions grants Draven bonus gold based on how much Adoration he has."
      },
      "q": {
        "name": "Spinning Axe",
        "description": "Draven's next attack will deal bonus physical damage. This axe will ricochet off the target high up into the air. If Draven catches it, he automatically readies another Spinning Axe. Draven can have two Spinning Axes at once."
      },
      "w": {
        "name": "Blood Rush",
        "description": "Draven gains increased Move Speed and Attack Speed. The Move Speed bonus decreases rapidly over its duration. Catching a Spinning Axe will refresh the cooldown of Blood Rush."
      },
      "e": {
        "name": "Stand Aside",
        "description": "Draven throws his axes, dealing physical damage to targets hit and knocking them aside. Targets hit are slowed."
      },
      "r": {
        "name": "Whirling Death",
        "description": "Draven hurls two massive axes to deal physical damage to each unit struck. Whirling Death slowly reverses direction and returns to Draven after striking an enemy champion. Draven may also activate this ability while the axes are in flight to cause it to return early. Deals less damage for each unit hit and resets when the axes reverse direction. Executes enemies who have less health than Draven's number of Adoration stacks."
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
      "If Draven doesn't move, Spinning Axe will fall near his present location. It will fall directly on him, or just to the right or left.",
      "If Draven does move after attacking, Spinning Axe will lead him in the direction of his movement. Use this to control where the Spinning Axe will go.",
      "Contrapartida enemiga: Launch skillshots toward the landing position of Draven's Spinning Axes."
    ]
  },
  "DrMundo": {
    "championId": "DrMundo",
    "laneRole": "TOP",
    "difficulty": "Medium",
    "stats": {
      "baseHp": 640,
      "baseArmor": 32,
      "baseMr": 29,
      "attackRange": 125,
      "resourceType": "None"
    },
    "abilities": {
      "passive": {
        "name": "Goes Where He Pleases",
        "description": "Dr. Mundo resists the first Immobilizing effect that hits him, instead losing Health and dropping a chemical cannister nearby. Dr. Mundo can pick it up by walking over it, restoring Health and reducing this Ability's Cooldown.Dr. Mundo also has significantly increased Health regeneration."
      },
      "q": {
        "name": "Infected Bonesaw",
        "description": "Dr. Mundo throws an infected bonesaw, dealing damage to the first enemy hit based on their current health and slowing them."
      },
      "w": {
        "name": "Heart Zapper",
        "description": "Dr. Mundo electrocutes himself, dealing persistent damage to nearby enemies and storing a portion of damage he takes. At the end of the duration or on Recast, Dr. Mundo deals a burst of damage to nearby enemies. If the burst hit an enemy, he heals a percentage of the stored damage."
      },
      "e": {
        "name": "Blunt Force Trauma",
        "description": "Passive - Dr. Mundo gains bonus Attack Damage, increasing based on his max Health.Active - Dr. Mundo slams his \u201cmedical\u201d bag into an enemy, dealing additional damage based on his missing Health. If the enemy dies they are swatted away, dealing damage to enemies they pass through."
      },
      "r": {
        "name": "Maximum Dosage",
        "description": "Dr. Mundo pumps himself with chemicals, instantly healing a percent of his missing Health. He then gains Move Speed and regenerates a portion of his maximum Health over a long duration."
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
      "A well-timed Sadism can bait enemy champions into attacking you even when they lack the damage to finish you.",
      "Spirit Visage will increase the healing done by your ultimate and lower cooldowns on all of your abilities.",
      "Contrapartida enemiga: Try to coordinate high-damage abilities with your allies right after Dr. Mundo uses his ultimate, but if you're unable to kill him quickly with burst he will heal through the damage."
    ]
  },
  "Ekko": {
    "championId": "Ekko",
    "laneRole": "JUNGLE",
    "difficulty": "Hard",
    "stats": {
      "baseHp": 655,
      "baseArmor": 32,
      "baseMr": 32,
      "attackRange": 125,
      "resourceType": "Mana"
    },
    "abilities": {
      "passive": {
        "name": "Z-Drive Resonance",
        "description": "Every third attack or damaging spell on the same target deals bonus magic damage, and grants Ekko a burst of speed if the target is a champion."
      },
      "q": {
        "name": "Timewinder",
        "description": "Ekko throws a temporal grenade that expands into a time-distortion field upon hitting an enemy champion, slowing and damaging anyone caught inside. After a delay, the grenade rewinds back to Ekko, dealing damage on its return."
      },
      "w": {
        "name": "Parallel Convergence",
        "description": "Ekko's basic attacks deal bonus magic damage to low health enemies. He can cast Parallel Convergence to split the timeline, creating an anomaly after a few seconds that slows enemies caught inside. If Ekko enters the anomaly, he gains shielding and stuns enemies by suspending them in time."
      },
      "e": {
        "name": "Phase Dive",
        "description": "Ekko rolls evasively while charging up his Z-Drive. His next attack deals bonus damage and warps reality, teleporting him to his target."
      },
      "r": {
        "name": "Chronobreak",
        "description": "Ekko shatters his timeline, becoming untargetable and rewinding to a more favorable point in time. He returns to whenever he was a few seconds ago, and heals for a percentage of the damage received in that duration. Enemies near his arrival zone take massive damage."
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
      "Chronobreak is a potent escape tool, but it can also be quite powerful when used offensively. Don't underestimate its damage potential.",
      "If you can proc Z-Drive Resonance on an enemy champion, it's worth taking risks to do so. The bonus Move Speed makes it easy to escape.",
      "Contrapartida enemiga: Ekko is significantly weaker when his ultimate is down. Watch for the trail he leaves behind to determine if Chronobreak is available."
    ]
  },
  "Elise": {
    "championId": "Elise",
    "laneRole": "JUNGLE",
    "difficulty": "Extreme",
    "stats": {
      "baseHp": 620,
      "baseArmor": 30,
      "baseMr": 30,
      "attackRange": 550,
      "resourceType": "Mana"
    },
    "abilities": {
      "passive": {
        "name": "Spider Queen",
        "description": "Human Form: When Elise's abilities hit an enemy, she gains a dormant Spiderling.Spider Form: Basic attacks deal bonus magic damage and restore health to Elise."
      },
      "q": {
        "name": "Neurotoxin / Venomous Bite",
        "description": "Human Form: Deals damage based upon how high the target's Health is.Spider Form: Lunges at an enemy and deals damage based upon how low their Health is."
      },
      "w": {
        "name": "Volatile Spiderling / Skittering Frenzy",
        "description": "Human Form: Releases a venom-gorged Spiderling that explodes when it nears a target.Spider Form: Elise and her Spiderlings gain Attack Speed."
      },
      "e": {
        "name": "Cocoon / Rappel",
        "description": "Human Form: Stuns the first enemy unit hit and reveals them if they are not stealthed.Spider Form: Elise and her Spiderlings ascend into the air and then descend upon target enemy. After descending on an enemy target, Elise's bonus damage and healing from Spider Queen is increased."
      },
      "r": {
        "name": "Spider Form",
        "description": "Transforms into a menacing spider, reducing her attack range in exchange for Move Speed, new abilities, and a Spiderling swarm that will attack her foes."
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
      "Spider Form is most effective at finishing off enemies with low health; Human Form's Neurotoxin does more damage to healthy foes.",
      "When in Spider Form, Spiderlings will attack the target that Elise uses Venomous Bite on.",
      "Contrapartida enemiga: Elise's Spider Form is more dangerous when you are at low health, and her Human Form more potent when you are at high health."
    ]
  },
  "Evelynn": {
    "championId": "Evelynn",
    "laneRole": "JUNGLE",
    "difficulty": "Extreme",
    "stats": {
      "baseHp": 642,
      "baseArmor": 37,
      "baseMr": 32,
      "attackRange": 125,
      "resourceType": "Mana"
    },
    "abilities": {
      "passive": {
        "name": "Demon Shade",
        "description": "When out of combat, Evelynn enters Demon Shade. Demon Shade heals Evelynn when she is low on health and grants Camouflage after level 6."
      },
      "q": {
        "name": "Hate Spike",
        "description": "Evelynn strikes out with her Lasher, dealing damage to the first unit hit. Then, Evelynn can shoot a line of spikes at nearby foes a few times."
      },
      "w": {
        "name": "Allure",
        "description": "Evelynn curses her target, causing her next attack or spell after a delay to charm her target and reduce their magic resist."
      },
      "e": {
        "name": "Whiplash",
        "description": "Evelynn whips her target with her Lasher, dealing damage. She then gains Move Speed for a short duration."
      },
      "r": {
        "name": "Last Caress",
        "description": "Evelynn briefly goes untargetable and decimates the area in front of her before warping backwards a long distance."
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
      "Allure's arm time might seem long, but the Charm and magic resist shred put Evelynn at an exteme advantage so are worth the wait.",
      "While stealthed, pay attention to when you are (near) being detected by enemy champions. This is identified by the glowing yellow and red eyes over nearby enemy champions.",
      "Contrapartida enemiga: Purchasing Vision Wards can help you detect Evelynn's location in order to prepare for her ambushes."
    ]
  },
  "Ezreal": {
    "championId": "Ezreal",
    "laneRole": "BOT",
    "difficulty": "Hard",
    "stats": {
      "baseHp": 600,
      "baseArmor": 24,
      "baseMr": 33,
      "attackRange": 550,
      "resourceType": "Mana"
    },
    "abilities": {
      "passive": {
        "name": "Rising Spell Force",
        "description": "Ezreal gains increasing Attack Speed each time he successfully hits a spell, stacking up to 5 times."
      },
      "q": {
        "name": "Mystic Shot",
        "description": "Ezreal fires a damaging bolt of energy which reduces all of his cooldowns slightly if it strikes an enemy unit."
      },
      "w": {
        "name": "Essence Flux",
        "description": "Ezreal fires an orb that sticks to the first champion or objective hit. If Ezreal hits an enemy with the orb, it detonates and deals damage."
      },
      "e": {
        "name": "Arcane Shift",
        "description": "Ezreal teleports to a target nearby location and fires a homing bolt which strikes the nearest enemy unit. Prioritizes enemies stuck with Essence Flux."
      },
      "r": {
        "name": "Trueshot Barrage",
        "description": "Ezreal winds up before firing a powerful barrage of energy that deals massive damage to each unit it passes through (damage is reduced for minions and non-epic monsters)."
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
      "Use Arcane Shift to help line up your other skill shots.",
      "You can play Ezreal either as a Attack Damage carry or Ability Power carry depending on how you build him.",
      "Contrapartida enemiga: Ezreal is a very fragile champion so take the fight to him."
    ]
  },
  "Fiddlesticks": {
    "championId": "Fiddlesticks",
    "laneRole": "JUNGLE",
    "difficulty": "Extreme",
    "stats": {
      "baseHp": 650,
      "baseArmor": 34,
      "baseMr": 30,
      "attackRange": 480,
      "resourceType": "Mana"
    },
    "abilities": {
      "passive": {
        "name": "A Harmless Scarecrow",
        "description": "Fiddlesticks' trinket is replaced by scarecrow effigies."
      },
      "q": {
        "name": "Terrify",
        "description": "Fiddlesticks damaging enemies with spells while unseen or targeting an enemy with Terrify's activation strikes a target unit with fear, causing it to flee in terror for a duration."
      },
      "w": {
        "name": "Bountiful Harvest",
        "description": "Fiddlesticks drains health from nearby enemies, dealing bonus execute damage at the end of the duration."
      },
      "e": {
        "name": "Reap",
        "description": "Fiddlesticks slashes an area with its scythe, slowing all enemies hit and silencing enemies hit in the center of the slash."
      },
      "r": {
        "name": "Crowstorm",
        "description": "A murder of crows flock wildly around Fiddlesticks, dealing damage per second to all enemy units in the area."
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
      "Optimiza las cadenas de habilidades de Fiddlesticks aprovechando su ventaja posicional en JUNGLE.",
      "Sincroniza tus ventanas de enfriamiento antes de forzar escaramuzas en el r\u00edo o carriles laterales."
    ]
  },
  "Fiora": {
    "championId": "Fiora",
    "laneRole": "TOP",
    "difficulty": "Easy",
    "stats": {
      "baseHp": 620,
      "baseArmor": 33,
      "baseMr": 32,
      "attackRange": 150,
      "resourceType": "Mana"
    },
    "abilities": {
      "passive": {
        "name": "Duelist's Dance",
        "description": "Fiora has revealed a Vital on this Champion. If she hits the Vital, she restores Health and gains Move Speed."
      },
      "q": {
        "name": "Lunge",
        "description": "Fiora lunges in a direction and stabs a nearby enemy, dealing physical damage and applying on-hit effects."
      },
      "w": {
        "name": "Riposte",
        "description": "Fiora parries all incoming damage and disables for a short time, then stabs in a direction. This stab slows the first enemy champion hit, or stuns them if Fiora blocked an immobilizing effect with this ability."
      },
      "e": {
        "name": "Bladework",
        "description": "Fiora has increased attack speed for the next two attacks. The first attack slows the target, and the second attack will critically strike."
      },
      "r": {
        "name": "Grand Challenge",
        "description": "Fiora reveals all four Vitals on an enemy champion and gains Move Speed while near them. If Fiora hits all four Vitals or if the target dies after she has hit at least one, Fiora and her allies in the area are healed over the next few seconds."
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
      "Thanks to Duelist's Dance, Fiora excels at quick trades. Use the Move Speed boost from striking a Vital to escape unscathed or set up for the next one.",
      "Grand Challenge allows Fiora to take down even the most durable opponents and then recover if successful, so do not hesitate to attack the enemy's front line.",
      "Contrapartida enemiga: Duelist's Dance shows you where Fiora will try to attack from, so be ready to punish her when she tries."
    ]
  },
  "Fizz": {
    "championId": "Fizz",
    "laneRole": "MID",
    "difficulty": "Medium",
    "stats": {
      "baseHp": 640,
      "baseArmor": 26,
      "baseMr": 32,
      "attackRange": 175,
      "resourceType": "Mana"
    },
    "abilities": {
      "passive": {
        "name": "Nimble Fighter",
        "description": "Fizz can move through units and takes a flat amount of reduced damage from all sources"
      },
      "q": {
        "name": "Urchin Strike",
        "description": "Fizz dashes through his target, dealing magic damage and applying on hit effects."
      },
      "w": {
        "name": "Seastone Trident",
        "description": "Fizz's attacks bleed his enemies, dealing magic damage over several seconds. Fizz can empower his next attack to deal bonus damage and empower his further attacks for a short time."
      },
      "e": {
        "name": "Playful / Trickster",
        "description": "Fizz hops into the air, landing gracefully upon his spear and becoming untargetable. From this position, Fizz can either slam the ground or choose to jump again before smashing back down."
      },
      "r": {
        "name": "Chum the Waters",
        "description": "Fizz tosses a fish in a direction that attaches to any champion that touches it, slowing the target. After a short delay, a shark erupts from the ground, knocking up the target and knocking any nearby enemies aside. All enemies hit are dealt magic damage and slowed."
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
      "Since Fizz can move through units, find opportunities in lane to walk through minions and apply Seastone Trident's passive - following it up with the ability's active attack after a few seconds.",
      "Fizz's ultimate ability, Chum the Waters, can be aimed at an enemy or towards the area where you think they'll be going.",
      "Contrapartida enemiga: Fizz's attacks becomes more deadly for a few seconds after he uses his empowered attack - keep him away while his trident is glowing!"
    ]
  },
  "Galio": {
    "championId": "Galio",
    "laneRole": "MID",
    "difficulty": "Medium",
    "stats": {
      "baseHp": 600,
      "baseArmor": 24,
      "baseMr": 32,
      "attackRange": 150,
      "resourceType": "Mana"
    },
    "abilities": {
      "passive": {
        "name": "Colossal Smash",
        "description": "Every few seconds, Galio's next basic attack deals bonus magic damage in an area."
      },
      "q": {
        "name": "Winds of War",
        "description": "Galio fires two windblasts that converge into a large tornado that deals damage over time."
      },
      "w": {
        "name": "Shield of Durand",
        "description": "Galio charges a defensive stance, moving slowly. Upon releasing the charge, Galio will taunt and damage nearby enemies."
      },
      "e": {
        "name": "Justice Punch",
        "description": "Galio will briefly step back and charge, knocking up the first enemy champion he encounters."
      },
      "r": {
        "name": "Hero's Entrance",
        "description": "Galio designates an ally's position as his landing spot, granting all allies in the area a magic shield. After a delay Galio smashes down location, knocking up nearby enemies."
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
      "You can release Shield of Durand even while crowd controlled.",
      "You can use the minimap ally icons to cast Hero's Entrance.",
      "Contrapartida enemiga: Galio moves slower when he is charging Shield of Durand."
    ]
  },
  "Gangplank": {
    "championId": "Gangplank",
    "laneRole": "TOP",
    "difficulty": "Extreme",
    "stats": {
      "baseHp": 630,
      "baseArmor": 31,
      "baseMr": 32,
      "attackRange": 125,
      "resourceType": "Mana"
    },
    "abilities": {
      "passive": {
        "name": "Trial by Fire",
        "description": "Every few seconds, Gangplank's melee strike will set his opponent on fire."
      },
      "q": {
        "name": "Parrrley",
        "description": "Shoots target, plundering Gold for each enemy unit killed."
      },
      "w": {
        "name": "Remove Scurvy",
        "description": "Eats citrus to cure crowd control effects and restore Health."
      },
      "e": {
        "name": "Powder Keg",
        "description": "Gangplank uncovers a powder keg at target location. If he attacks it, it explodes, spreading the attack's damage to enemies in the area, slowing them."
      },
      "r": {
        "name": "Cannon Barrage",
        "description": "Gangplank signals his ship to bombard an area, slowing and damaging enemies."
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
      "Parrrley applies On Hit effects like Frozen Mallet or Black Cleaver.",
      "Paying attention to low-health enemies on the map can land you a surprise kill with Cannon Barrage.",
      "Contrapartida enemiga: Parrrley deals a high amount of physical damage. Items that grant Armor can help if an enemy Gangplank is doing well."
    ]
  },
  "Garen": {
    "championId": "Garen",
    "laneRole": "TOP",
    "difficulty": "Medium",
    "stats": {
      "baseHp": 690,
      "baseArmor": 38,
      "baseMr": 32,
      "attackRange": 175,
      "resourceType": "None"
    },
    "abilities": {
      "passive": {
        "name": "Perseverance",
        "description": "If Garen has not recently been struck by damage or enemy abilities, he regenerates a percentage of his total health each second."
      },
      "q": {
        "name": "Decisive Strike",
        "description": "Garen gains a burst of Move Speed, breaking free of all slows affecting him. His next attack strikes a vital area of his foe, dealing bonus damage and silencing them."
      },
      "w": {
        "name": "Courage",
        "description": "Garen passively increases his Armor and Magic Resist by killing enemies. He may also activate this ability to give him a shield and tenacity for a brief moment followed by a lesser amount of damage reduction for a longer duration."
      },
      "e": {
        "name": "Judgment",
        "description": "Garen rapidly spins his sword around his body, dealing physical damage to nearby enemies."
      },
      "r": {
        "name": "Demacian Justice",
        "description": "Garen calls upon the might of Demacia to attempt to execute an enemy champion."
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
      "Garen's regeneration greatly increases if he can avoid receiving damage for several seconds.",
      "Judgment deals maximum damage when only hitting a single target. For effective trading, try to position such that only the enemy champion is hit.",
      "Contrapartida enemiga: Stack armor items to lower the large amount of physical damage that Garen deals out."
    ]
  },
  "Gnar": {
    "championId": "Gnar",
    "laneRole": "TOP",
    "difficulty": "Hard",
    "stats": {
      "baseHp": 540,
      "baseArmor": 32,
      "baseMr": 30,
      "attackRange": 175,
      "resourceType": "Fury"
    },
    "abilities": {
      "passive": {
        "name": "Rage Gene",
        "description": "While in combat Gnar generates Rage. At maximum Rage his next ability will transform him into Mega Gnar, granting increased survivability and access to new spells."
      },
      "q": {
        "name": "Boomerang Throw / Boulder Toss",
        "description": "Gnar throws a boomerang that damages and slows enemies it hits before returning to him. If he catches the boomerang its cooldown is reduced.Mega Gnar instead throws a boulder that stops on the first unit hit, damaging and slowing everything nearby. It can then be picked up to reduce the cooldown."
      },
      "w": {
        "name": "Hyper / Wallop",
        "description": "Gnar's attacks and spells hype him up, dealing bonus damage and granting him Move Speed.Mega Gnar is too enraged to be hyper and instead can rear up on his hind legs and smash down on the area in front of him, stunning enemies in an area."
      },
      "e": {
        "name": "Hop / Crunch",
        "description": "Gnar leaps to a location and bounces off the head of any unit he lands on, traveling further.Mega Gnar is too large to bounce and instead lands with earth-shattering force, dealing damage in an area around him."
      },
      "r": {
        "name": "GNAR!",
        "description": "Mega Gnar throws everything around him in a chosen direction, dealing damage and slowing them. Any enemy that hits a wall is stunned and takes bonus damage."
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
      "Managing your Rage is very important. Try to time out your transformations so you can get maximum benefit from both forms.",
      "Position yourself next to walls to bait your enemies into getting stunned by your ultimate.",
      "Contrapartida enemiga: Gnar can't gain Rage for 15 seconds after he turns from big to little. Use this chance to engage on his team."
    ]
  },
  "Gragas": {
    "championId": "Gragas",
    "laneRole": "JUNGLE",
    "difficulty": "Medium",
    "stats": {
      "baseHp": 640,
      "baseArmor": 38,
      "baseMr": 32,
      "attackRange": 125,
      "resourceType": "Mana"
    },
    "abilities": {
      "passive": {
        "name": "Happy Hour",
        "description": "Gragas periodically heals upon using a skill."
      },
      "q": {
        "name": "Barrel Roll",
        "description": "Gragas rolls his cask to a location, which can be activated to explode or will explode on its own after 4 seconds. The potency of the explosion increases over time. Enemies struck by the blast have their Move Speed slowed."
      },
      "w": {
        "name": "Drunken Rage",
        "description": "Gragas samples his latest brew for 1 second. After finishing, he becomes boisterous and belligerent, dealing magic damage to all nearby enemies on his next basic attack and reducing damage received."
      },
      "e": {
        "name": "Body Slam",
        "description": "Gragas charges to a location and collides with the first enemy unit he comes across, dealing damage to all nearby enemy units and stunning them."
      },
      "r": {
        "name": "Explosive Cask",
        "description": "Gragas hurls his cask to a location, dealing damage and knocking back enemies caught in the blast radius."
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
      "The damage reduction from Drunken Rage is applied when you start drinking, try to use it when you see damage coming your way.",
      "Try to knock enemies back into your towers with Explosive Cask.",
      "Contrapartida enemiga: Gragas can knock everybody away with his ultimate. Be careful that you don't get knocked into him or, worse, an enemy tower."
    ]
  },
  "Graves": {
    "championId": "Graves",
    "laneRole": "JUNGLE",
    "difficulty": "Easy",
    "stats": {
      "baseHp": 625,
      "baseArmor": 33,
      "baseMr": 33,
      "attackRange": 425,
      "resourceType": "Mana"
    },
    "abilities": {
      "passive": {
        "name": "New Destiny",
        "description": "Graves' shotgun has some unique properties. He must reload when he runs out of ammo. Attacks fire 4 bullets, which cannot pass through units. Non-champions struck by multiple bullets are knocked back."
      },
      "q": {
        "name": "End of the Line",
        "description": "Graves fires an explosive shell that detonates after 1 second, or after colliding with terrain."
      },
      "w": {
        "name": "Smoke Screen",
        "description": "Graves fires a smoke canister at the target area creating a cloud of smoke that reduces sight range. Enemies caught in the initial impact are dealt magic damage and have their Move Speed reduced briefly."
      },
      "e": {
        "name": "Quickdraw",
        "description": "Graves dashes forward gaining an Armor and Magic Resist boost for several seconds. If Graves dashes towards an enemy champion, gain two stacks of True Grit instead. Hitting enemies with basic attacks lowers the cooldown of this skill and refreshes the resistance boost."
      },
      "r": {
        "name": "Collateral Damage",
        "description": "Graves fires an explosive shell dealing heavy damage to the first champion it hits. After hitting a champion or reaching the end of its range, the shell explodes dealing damage in a cone."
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
      "Smoke Screen can be used both to escape and to set up a kill.",
      "Using Quickdraw to get into range and delivering a point blank Buckshot can do lots of damage.",
      "Contrapartida enemiga: Graves deals mostly physical damage so Armor is an effective counter."
    ]
  },
  "Gwen": {
    "championId": "Gwen",
    "laneRole": "TOP",
    "difficulty": "Medium",
    "stats": {
      "baseHp": 620,
      "baseArmor": 39,
      "baseMr": 32,
      "attackRange": 150,
      "resourceType": "Mana"
    },
    "abilities": {
      "passive": {
        "name": "A Thousand Cuts",
        "description": "Gwen's attacks deal bonus magic damage based on the targets health. She heals for a portion of the damage dealt to champions by this effect."
      },
      "q": {
        "name": "Snip Snip!",
        "description": "Gwen snips her scissors in a cone up to 6 times dealing magic damage. Gwen deals true damage to units in the center and applies her passive to them on each snip."
      },
      "w": {
        "name": "Hallowed Mist",
        "description": "Gwen summons mist that protects her from enemies outside of it. She can only be targeted by enemies who enter the mist."
      },
      "e": {
        "name": "Skip 'n Slash",
        "description": "Gwen dashes a short distance then gains Attack Speed, attack range, and magic damage On-Hit for a few seconds. If she hits an enemy during that time, this Ability's cooldown is partially refunded."
      },
      "r": {
        "name": "Needlework",
        "description": "Gwen hurls a needle that slows enemies hit, deals magic damage, and applies A Thousand Cuts to champions hit. This ability can be cast up to two more times, with each cast throwing additional needles and dealing more damage."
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
      "Always be Attacking - In addition to dealing bonus damage, Gwen's Attacks empower or reset many of her Abilities.",
      "Gwen can still damage enemies outside her Hallowed Mists, especially with her Ultimate's range.",
      "Contrapartida enemiga: Gwen's Hallowed Mist shroud will only follow her once, after that it will dissipate when she leaves."
    ]
  },
  "Hecarim": {
    "championId": "Hecarim",
    "laneRole": "JUNGLE",
    "difficulty": "Medium",
    "stats": {
      "baseHp": 625,
      "baseArmor": 32,
      "baseMr": 32,
      "attackRange": 175,
      "resourceType": "Mana"
    },
    "abilities": {
      "passive": {
        "name": "Warpath",
        "description": "Hecarim gains Attack Damage equal to a percentage of his bonus Move Speed."
      },
      "q": {
        "name": "Rampage",
        "description": "Hecarim cleaves nearby enemies dealing physical damage. If Hecarim damages at least one enemy, he increases the damage and lowers the cooldown of subsequent Rampages."
      },
      "w": {
        "name": "Spirit of Dread",
        "description": "Hecarim gains Armor and Magic Resist. Hecarim deals magic damage to nearby enemies, and gains Health equal to a percentage of any damage those enemies suffer."
      },
      "e": {
        "name": "Devastating Charge",
        "description": "Hecarim gains increasing Move Speed and can move through units for a short duration. His next attack knocks the target back and deals additional physical damage based on the distance he has traveled since activating the ability."
      },
      "r": {
        "name": "Onslaught of Shadows",
        "description": "Hecarim summons spectral riders and charges forward, dealing magic damage in a line. Hecarim creates a shockwave when he finishes his charge, causing nearby enemies to flee in terror."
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
      "Spirit of Dread restores Health when nearby enemies take damage, including damage dealt by allies. Cast this during a large fight to maximize Hecarim's survivability.",
      "Devastating Charge deals more damage based on the distance traveled. Try using Onslaught of Shadows or Summoner Spells such as Ghost or Flash to maximize this damage.",
      "Contrapartida enemiga: Hecarim gains life from nearby enemies with Spirit of Dread but lacks durability, use burst damage."
    ]
  },
};
