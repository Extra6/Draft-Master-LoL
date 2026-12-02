/** Parte 2/4 de CANONICAL_CHAMPION_DETAILS (extraída de codexData.ts, datos sin cambios). */
import type { ChampionDetails } from '../codexData';

export const CODEX_PART_2: Record<string, ChampionDetails> = {
  "Heimerdinger": {
    "championId": "Heimerdinger",
    "laneRole": "SUPPORT",
    "difficulty": "Hard",
    "stats": {
      "baseHp": 558,
      "baseArmor": 19,
      "baseMr": 30,
      "attackRange": 550,
      "resourceType": "Mana"
    },
    "abilities": {
      "passive": {
        "name": "Hextech Affinity",
        "description": "Gain Move Speed while near allied towers and turrets deployed by Heimerdinger."
      },
      "q": {
        "name": "H-28 G Evolution Turret",
        "description": "Heimerdinger lays down a rapid-fire cannon turret equipped with a secondary pass-through beam attack (turrets deal half damage to towers)."
      },
      "w": {
        "name": "Hextech Micro-Rockets",
        "description": "Heimerdinger fires long-range rockets that converge on his cursor."
      },
      "e": {
        "name": "CH-2 Electron Storm Grenade",
        "description": "Heimerdinger lobs a grenade at a location, dealing damage to enemy units, as well as stunning anyone directly hit and slowing surrounding units."
      },
      "r": {
        "name": "UPGRADE!!!",
        "description": "Heimerdinger invents an upgrade, causing his next spell to have increased effects."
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
      "Turret placement can be a deciding factor in a battle. Against most enemies turrets are best when they can support each other, but if the enemy has a lot of area of effect damage your turrets can be destroyed quickly. Placing turrets in brush can lead to a surprise attack in your favor.",
      "The success of Electron Storm Grenade is very important to Heimerdinger's survival. The slow and stun both are capable of keeping enemies in place long enough to punish them, but it is also the first line of defense against a surprise attack.",
      "Contrapartida enemiga: It's better to destroy all of Heimerdinger's turrets at once with the help of creeps than to fight them one at a time."
    ]
  },
  "Hwei": {
    "championId": "Hwei",
    "laneRole": "MID",
    "difficulty": "Extreme",
    "stats": {
      "baseHp": 580,
      "baseArmor": 21,
      "baseMr": 30,
      "attackRange": 550,
      "resourceType": "Mana"
    },
    "abilities": {
      "passive": {
        "name": "Signature of the Visionary",
        "description": "Hwei primes enemy champions he damages with his abilities for his signature finishing touch.Hitting an enemy with a second damaging spell completes his signature, leaving it beneath them. The signature detonates after a short delay, dealing magic damage to all enemies in range."
      },
      "q": {
        "name": "Subject: Disaster",
        "description": "Hwei envisions a series of disasters, allowing him to paint a devastating blow.This ability replaces Hwei's abilities with damaging abilities: Devastating Fire, Severing Bolt, and Molten Fissure."
      },
      "w": {
        "name": "Subject: Serenity",
        "description": "Hwei envisions a series of serenities, allowing him to paint invigorating settings.This ability replaces Hwei's abilities with utility abilities: Fleeting Current, Pool of Reflection, and Stirring Lights."
      },
      "e": {
        "name": "Subject: Torment",
        "description": "Hwei envisions a series of torments, allowing him to paint controlling visages.This ability replaces Hwei's abilities with crowd control abilities: Grim Visage, Gaze of the Abyss, and Crushing Maw."
      },
      "r": {
        "name": "Spiraling Despair",
        "description": "Hwei paints a vision of pure despair. The first enemy champion struck becomes the center of an expanding painting that slows and damages nearby enemies. The vision explodes after reaching its maximum size or when the champion dies."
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
      "Calm down, breathe, and focus.",
      "Each stroke requires precision and intention.",
      "Contrapartida enemiga: Hwei needs to predict your positioning and take time to cast, catch him by surprise."
    ]
  },
  "Illaoi": {
    "championId": "Illaoi",
    "laneRole": "TOP",
    "difficulty": "Medium",
    "stats": {
      "baseHp": 656,
      "baseArmor": 35,
      "baseMr": 32,
      "attackRange": 125,
      "resourceType": "Mana"
    },
    "abilities": {
      "passive": {
        "name": "Prophet of an Elder God",
        "description": "Illaoi and the Vessels she creates spawn Tentacles on nearby impassible terrain. Tentacles swing at spirits, Vessels, and victims of Illaoi's Harsh lesson. Tentacles deal physical damage to enemies hit, and will heal Illaoi if they damage a champion."
      },
      "q": {
        "name": "Tentacle Smash",
        "description": "Increases the damage dealt by Tentacles. When activated, Illaoi smashes down a Tentacle that deals physical damage."
      },
      "w": {
        "name": "Harsh Lesson",
        "description": "Illaoi leaps to her target, dealing physical damage and causing nearby Tentacles to also swing at the target."
      },
      "e": {
        "name": "Test of Spirit",
        "description": "Illaoi rips the spirit from a foe's body, forcing it to stand before her. Spirits echo a percentage of the damage they take to the original target. If killed, or if the target gets too far from the spirit, the target will become a Vessel and begin spawning Tentacles."
      },
      "r": {
        "name": "Leap of Faith",
        "description": "Illaoi smashes her idol into the ground, dealing physical damage to nearby enemies. A Tentacle spawns for each enemy champion hit."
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
      "Tentacles are an immense source of power. Don't fight without them.",
      "Spirits inherit their target's current health. If making a",
      "Contrapartida enemiga: Killing Tentacles whenever possible will make it much easier to win a fight against Illaoi."
    ]
  },
  "Irelia": {
    "championId": "Irelia",
    "laneRole": "TOP",
    "difficulty": "Medium",
    "stats": {
      "baseHp": 630,
      "baseArmor": 36,
      "baseMr": 30,
      "attackRange": 200,
      "resourceType": "Mana"
    },
    "abilities": {
      "passive": {
        "name": "Ionian Fervor",
        "description": "When Irelia strikes enemies with spells she gains stacking bonus Attack Speed. At maximum stacks she also gains bonus damage on hit."
      },
      "q": {
        "name": "Bladesurge",
        "description": "Irelia dashes forward to strike her target, healing herself. If the target is Marked or dies to Bladesurge, its cooldown refreshes."
      },
      "w": {
        "name": "Defiant Dance",
        "description": "Irelia charges a strike that deals more damage as she charges. She takes reduced physical damage during the charge."
      },
      "e": {
        "name": "Flawless Duet",
        "description": "Irelia sends out two blades which converge on each other. Enemies caught in between are damaged, stunned and Marked."
      },
      "r": {
        "name": "Vanguard's Edge",
        "description": "Irelia fires a massive number of blades that explode outward upon hitting an enemy champion. Enemies hit by the blades are damaged and Marked. Afterwards the blades form a wall that will damage and slow enemies that walk through it."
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
      "Use Bladesurge to cover great distances by targeting low life minions on your way to champion targets.",
      "Defiant Dance is not interrupted by crowd control, try timing it for incoming disables.",
      "Contrapartida enemiga: Pay attention to Ionian Fervor stacks and try to engage Irelia when it is down."
    ]
  },
  "Ivern": {
    "championId": "Ivern",
    "laneRole": "JUNGLE",
    "difficulty": "Hard",
    "stats": {
      "baseHp": 630,
      "baseArmor": 27,
      "baseMr": 30,
      "attackRange": 475,
      "resourceType": "Mana"
    },
    "abilities": {
      "passive": {
        "name": "Friend of the Forest",
        "description": "Ivern cannot attack or be attacked by non-epic monsters. Ivern can create magical groves on jungle camps which grow over time. When the grove is fully grown, Ivern may free the monsters to receive gold and experience."
      },
      "q": {
        "name": "Rootcaller",
        "description": "Ivern conjures a vine, dealing damage and rooting enemy targets hit. Ivern's allies can dash to the rooted target."
      },
      "w": {
        "name": "Brushmaker",
        "description": "In brush, Ivern and his nearby allies attacks deal bonus magic damage. Ivern can activate this ability to create a patch of brush."
      },
      "e": {
        "name": "Triggerseed",
        "description": "Ivern places a shield on an ally which explodes after a short duration slowing and damaging enemies. The shield refreshes if it hits no enemies."
      },
      "r": {
        "name": "Daisy!",
        "description": "Ivern summons his Sentinel friend Daisy to fight with him. Re-cast command Daisy to attack or move."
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
      "Try to help allies follow up a good Rootcaller hit with Triggerseed!",
      "Use Brushmaker to set up future ambush spots!",
      "Contrapartida enemiga: Ivern can be deceptively slippery. Be careful chasing him too far."
    ]
  },
  "Janna": {
    "championId": "Janna",
    "laneRole": "SUPPORT",
    "difficulty": "Hard",
    "stats": {
      "baseHp": 570,
      "baseArmor": 28,
      "baseMr": 30,
      "attackRange": 550,
      "resourceType": "Mana"
    },
    "abilities": {
      "passive": {
        "name": "Tailwind",
        "description": "Janna's allies gain Move Speed moving towards her.Janna deals a portion of bonus Move Speed as bonus magic damage on hit and with Zephyr."
      },
      "q": {
        "name": "Howling Gale",
        "description": "By creating a localized change in pressure and temperature, Janna is able to create a small storm that grows in size with time. She can activate the spell again to release the storm. On release this storm will fly towards the direction it was cast in, dealing damage and knocking away any enemies in its path."
      },
      "w": {
        "name": "Zephyr",
        "description": "Janna summons an air elemental that passively increases her Move Speed and enables her to pass through units. She may also activate this ability to deal damage and slow an enemy's Move Speed."
      },
      "e": {
        "name": "Eye Of The Storm",
        "description": "Janna conjures a defensive gale that shields an ally champion or turret from incoming damage and increases their Attack Damage."
      },
      "r": {
        "name": "Monsoon",
        "description": "Janna surrounds herself in a magical storm, throwing enemies back. After the storm has settled, soothing winds heal nearby allies while the ability is active."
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
      "Eye of the Storm can be used on allied turrets.",
      "Quickly firing a Howling Gale without the charge up can be used to heavily disable the other team.",
      "Contrapartida enemiga: Save an interrupt ability for when Janna uses her ultimate."
    ]
  },
  "JarvanIV": {
    "championId": "JarvanIV",
    "laneRole": "JUNGLE",
    "difficulty": "Medium",
    "stats": {
      "baseHp": 640,
      "baseArmor": 36,
      "baseMr": 32,
      "attackRange": 175,
      "resourceType": "Mana"
    },
    "abilities": {
      "passive": {
        "name": "Martial Cadence",
        "description": "Jarvan's first basic attack on an enemy deals bonus physical damage based on their current Health. This effect cannot occur again on the same enemy for a few seconds."
      },
      "q": {
        "name": "Dragon Strike",
        "description": "Jarvan IV extends his lance, dealing physical damage and lowering the Armor of enemies in its path. Additionally, this will pull Jarvan to his Demacian Standard, knocking up enemies in his path."
      },
      "w": {
        "name": "Golden Aegis",
        "description": "Jarvan IV calls upon the ancient kings of Demacia to shield him from harm and slow surrounding enemies."
      },
      "e": {
        "name": "Demacian Standard",
        "description": "Jarvan IV carries the pride of Demacia, passively granting him bonus Attack Speed. Activating Demacian Standard allows Jarvan IV to place a Demacian flag that deals magic damage on impact and grants Attack Speed to nearby allied champions."
      },
      "r": {
        "name": "Cataclysm",
        "description": "Jarvan IV heroically leaps into battle at a target with such force that he terraforms the surrounding area to create an arena around them. Nearby enemies are damaged at the moment of impact."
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
      "You can use the Dragon Strike / Demacian Standard combo to get out of your own Cataclysm arenas.",
      "Split your basic attacks on different champions at the beginning of fights to maximize damage.",
      "Contrapartida enemiga: Keep out of the path between Jarvan IV and his Demacian Standard to avoid being knocked up in the air."
    ]
  },
  "Jax": {
    "championId": "Jax",
    "laneRole": "TOP",
    "difficulty": "Medium",
    "stats": {
      "baseHp": 650,
      "baseArmor": 36,
      "baseMr": 32,
      "attackRange": 125,
      "resourceType": "Mana"
    },
    "abilities": {
      "passive": {
        "name": "Relentless Assault",
        "description": "Jax's consecutive basic attacks continuously increase his Attack Speed."
      },
      "q": {
        "name": "Leap Strike",
        "description": "Jax leaps toward a unit. If they are an enemy, he strikes them with his weapon."
      },
      "w": {
        "name": "Empower",
        "description": "Jax charges his weapon with energy, causing his next attack to deal additional damage."
      },
      "e": {
        "name": "Counter Strike",
        "description": "Jax's combat prowess allows him to dodge all incoming attacks for a short duration and then quickly counterattack, stunning all surrounding enemies."
      },
      "r": {
        "name": "Grandmaster-at-Arms",
        "description": "Every third consecutive attack deals additional Magic Damage. Additionally, Jax can activate this ability to deal damage around himself and strengthen his resolve, increasing his Armor and Magic Resist for a short duration."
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
      "Fiora",
      "Malzahar"
    ],
    "masteryTips": [
      "Jax can Leap Strike to friendly units, including wards. You can use them to plan your escape.",
      "Jax benefits greatly from items that have both Ability Power and Attack Damage such as Guinsoo's Rageblade and Hextech Gunblade.",
      "Contrapartida enemiga: Try to engage him in short bursts instead of going toe-to-toe with him. Preventing him from attacking consecutively drastically lowers his damage output."
    ]
  },
  "Jayce": {
    "championId": "Jayce",
    "laneRole": "TOP",
    "difficulty": "Hard",
    "stats": {
      "baseHp": 590,
      "baseArmor": 22,
      "baseMr": 30,
      "attackRange": 125,
      "resourceType": "Mana"
    },
    "abilities": {
      "passive": {
        "name": "Hextech Capacitor",
        "description": "When Jayce swaps weapons he gains Move Speed for a short duration."
      },
      "q": {
        "name": "To the Skies! / Shock Blast",
        "description": "Hammer Stance: Leaps to an enemy dealing physical damage and slowing enemies.Cannon Stance: Fires an orb of electricity that detonates upon hitting an enemy (or reaching the end of its path) dealing physical damage to all enemies hit."
      },
      "w": {
        "name": "Lightning Field / Hyper Charge",
        "description": "Hammer Stance: Passive: Restores Mana per strike. Active: Creates a field of lightning damaging nearby enemies for several seconds.Cannon Stance: Gains a burst of energy, increasing Attack Speed to maximum for several attacks."
      },
      "e": {
        "name": "Thundering Blow / Acceleration Gate",
        "description": "Hammer Stance: Deals magic damage to an enemy and knocks them back a short distance.Cannon Stance: Deploys an Acceleration Gate increasing the Move Speed of all allied champions who pass through it. If Shock Blast is fired through the gate the missile speed, range, and damage will increase."
      },
      "r": {
        "name": "Mercury Cannon / Mercury Hammer",
        "description": "Hammer Stance: Transforms the Mercury Hammer into the Mercury Cannon gaining new abilities and increased range. The first attack in this form reduces the target's Armor and Magic Resist.Cannon Stance: Transforms the Mercury Cannon into the Mercury Hammer gaining new abilities and increasing Armor and Magic Resist. The first attack in this form deals additional magic damage."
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
      "Be sure to switch stances often. It will enhance your attacks and grant you quick bursts of speed.",
      "If you find yourself taking lots of damage, try using Jayce's Hammer Stance, as it grants you additional defenses.",
      "Contrapartida enemiga: Jayce can attack in melee or at range. Pay attention to his stance and weapon color to know how he is going to attack."
    ]
  },
  "Jhin": {
    "championId": "Jhin",
    "laneRole": "BOT",
    "difficulty": "Medium",
    "stats": {
      "baseHp": 655,
      "baseArmor": 24,
      "baseMr": 33,
      "attackRange": 550,
      "resourceType": "Mana"
    },
    "abilities": {
      "passive": {
        "name": "Whisper",
        "description": "Jhin's hand cannon, Whisper, is a precise instrument designed to deal superior damage. It fires at a fixed rate and carries only four shots. Jhin imbues the final bullet with dark magics to critically strike and deal bonus execute damage. Whenever Whisper crits, it inspires Jhin with a burst of Move Speed."
      },
      "q": {
        "name": "Dancing Grenade",
        "description": "Jhin launches a magical cartridge at an enemy. It can hit up to four targets and gains damage each time it kills."
      },
      "w": {
        "name": "Deadly Flourish",
        "description": "Jhin brandishes his cane, firing a single shot with incredible range. It pierces through minions and monsters, but stops on the first champion hit. If the target was recently struck by Jhin's allies, lotus traps, or damaged by Jhin, they are rooted."
      },
      "e": {
        "name": "Captive Audience",
        "description": "Jhin places an invisible lotus trap that blooms when walked over. It slows nearby enemies before dealing damage with an explosion of serrated petals. Beauty in Death - When Jhin kills an enemy champion, a lotus trap will bloom near their corpse."
      },
      "r": {
        "name": "Curtain Call",
        "description": "Jhin channels, transforming Whisper into a shoulder-mounted mega-cannon. It is able to fire 4 super shots at extreme range that pierce through minions and monsters, but stop on the first champion impacted. Whisper cripples enemies hit, which slows them and deals execute damage. The 4th shot is perfectly crafted, epically powerful, and guaranteed to critically strike."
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
      "Deadly Flourish has incredible range. When approaching a fight be sure to look ahead for enemies that could be rooted.",
      "Your ultimate deals significantly less damage to enemies with full health. Look to pick off weakened targets as they run away.",
      "Contrapartida enemiga: Deadly Flourish only roots those hit by one of Jhin's basic attacks, traps, or allies within the last 4 seconds."
    ]
  },
  "Jinx": {
    "championId": "Jinx",
    "laneRole": "BOT",
    "difficulty": "Medium",
    "stats": {
      "baseHp": 630,
      "baseArmor": 26,
      "baseMr": 33,
      "attackRange": 525,
      "resourceType": "Mana"
    },
    "abilities": {
      "passive": {
        "name": "Get Excited!",
        "description": "Jinx receives massively increased Move Speed and Attack Speed whenever she helps kill or destroy an enemy champions epic jungle monster, or structure."
      },
      "q": {
        "name": "Switcheroo!",
        "description": "Jinx modifies her basic attacks by swapping between Pow-Pow, her minigun and Fishbones, her rocket launcher. Attacks with Pow-Pow grant Attack Speed, while attacks with Fishbones deal area of effect damage, gain increased range, but drain Mana and attack slower."
      },
      "w": {
        "name": "Zap!",
        "description": "Jinx uses Zapper, her shock pistol, to fire a blast that deals damage to the first enemy hit, slowing and revealing it."
      },
      "e": {
        "name": "Flame Chompers!",
        "description": "Jinx throws out a line of snare grenades that explode after 5 seconds, lighting enemies on fire. Flame Chompers will bite enemy champions who walk over them, rooting them in place."
      },
      "r": {
        "name": "Super Mega Death Rocket!",
        "description": "Jinx fires a super rocket across the map that gains damage as it travels. The rocket will explode upon colliding with an enemy champion, dealing damage to it and surrounding enemies based on their missing Health."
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
      "Rockets aren't always the best choice! Jinx's minigun is incredibly powerful when fully ramped up. Switch to it whenever an enemy champion gets too close.",
      "Jinx's rockets deal full damage to all enemies in the explosion. Use them on minions in lane to hit nearby enemy champions without drawing minion aggro.",
      "Contrapartida enemiga: Jinx's minigun takes time to ramp up. If you see her poking with rockets try to jump on her and burst her down."
    ]
  },
  "Kaisa": {
    "championId": "Kaisa",
    "laneRole": "BOT",
    "difficulty": "Medium",
    "stats": {
      "baseHp": 640,
      "baseArmor": 25,
      "baseMr": 33,
      "attackRange": 525,
      "resourceType": "Mana"
    },
    "abilities": {
      "passive": {
        "name": "Second Skin",
        "description": "Kai'Sa's basic attacks stack Plasma, dealing increasing bonus magic damage. Allies' immobilizing effects help stack Plasma. Additionally, Kai'Sa's item purchases upgrade her basic spells to have more powerful properties."
      },
      "q": {
        "name": "Icathian Rain",
        "description": "Kai'Sa shoots a swarm of missiles that seek out nearby targets.Living Weapon: Icathian Rain is upgraded to shoot more missiles."
      },
      "w": {
        "name": "Void Seeker",
        "description": "Kai'Sa shoots a long range missile, marking enemies with her passive.Living Weapon: Void Seeker is upgraded to apply more passive marks and reduce cooldown on champion hit."
      },
      "e": {
        "name": "Supercharge",
        "description": "Kai'Sa briefly increases her Move Speed, then increases her Attack Speed.Living Weapon: Supercharge is upgraded to briefly grant Invisibility."
      },
      "r": {
        "name": "Killer Instinct",
        "description": "Kai'Sa dashes near an enemy champion."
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
      "Try to catch enemy carries alone to burst them with Icathian Rain.",
      "Work with your teammates to set up your Ultimate and optimize damage with your passive.",
      "Contrapartida enemiga: Kai'Sa is very good at picking off isolated enemies. Stick together against her."
    ]
  },
  "Kalista": {
    "championId": "Kalista",
    "laneRole": "BOT",
    "difficulty": "Hard",
    "stats": {
      "baseHp": 560,
      "baseArmor": 24,
      "baseMr": 33,
      "attackRange": 525,
      "resourceType": "Mana"
    },
    "abilities": {
      "passive": {
        "name": "Martial Poise",
        "description": "Enter a movement command while winding up Kalista's basic attack or Pierce to lunge a short distance when she launches her attack."
      },
      "q": {
        "name": "Pierce",
        "description": "Throw a fast moving spear that passes through enemies it kills."
      },
      "w": {
        "name": "Sentinel",
        "description": "Gain bonus damage when Kalista and her Oathsworn strike the same target. Activate to send a soul to scout out the path, revealing the area in front of it."
      },
      "e": {
        "name": "Rend",
        "description": "Attacks impale their targets with spears. Activate to rip the spears out, slowing and dealing escalating damage."
      },
      "r": {
        "name": "Fate's Call",
        "description": "Kalista teleports the Oathsworn ally to herself. They gain the ability to dash toward a position, knocking enemy champions back."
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
      "Rend is a valuable last hitting aid, since its cooldown resets if it kills a target.",
      "Entering a move order once to trigger Martial Poise will not clear Kalista's basic attack target.",
      "Contrapartida enemiga: Kalista's mobility is dependent upon attacking. This means it is low when she is outside of her attack range and that Attack Speed slows reduce the amount of distance she can cover in an engagement."
    ]
  },
  "Karma": {
    "championId": "Karma",
    "laneRole": "SUPPORT",
    "difficulty": "Medium",
    "stats": {
      "baseHp": 630,
      "baseArmor": 28,
      "baseMr": 30,
      "attackRange": 525,
      "resourceType": "Mana"
    },
    "abilities": {
      "passive": {
        "name": "Gathering Fire",
        "description": "Karma's damaging abilities will reduce the cooldown of Mantra."
      },
      "q": {
        "name": "Inner Flame",
        "description": "Karma sends forth a ball of spirit energy that explodes and deals damage upon hitting an enemy unit.Mantra Bonus: In addition to the explosion, Mantra increases the destructive power of her Inner Flame, creating a cataclysm which deals damage after a short delay."
      },
      "w": {
        "name": "Focused Resolve",
        "description": "Karma creates a tether between herself and a targeted enemy, dealing damage and revealing them. If the tether is not broken, the enemy will be rooted and damaged again.Mantra Bonus: Karma strengthens the link, healing herself and extending the root duration."
      },
      "e": {
        "name": "Inspire",
        "description": "Karma summons a protective shield that absorbs incoming damage and increases the Move Speed of the protected ally.Mantra Bonus: Energy radiates out from her target, strengthening the initial shield and applying Inspire to nearby allied champions."
      },
      "r": {
        "name": "Mantra",
        "description": "Karma empowers her next ability to do an additional effect. Mantra is available at level 1 and does not require a skill point."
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
      "Gathering Fire rewards aggressive play. Look to land abilities and basic attacks on your opponent to lower Mantra's cooldown and stay on the offensive.",
      "When using Focused Resolve, slow your opponents with Inner Flame or speed yourself up with Inspire if you're having trouble sticking to a target.",
      "Contrapartida enemiga: Karma's passive lowers her Mantra cooldown when she hits enemy champions with abilities and basic attacks. Deny her from getting free hits on you."
    ]
  },
  "Karthus": {
    "championId": "Karthus",
    "laneRole": "JUNGLE",
    "difficulty": "Hard",
    "stats": {
      "baseHp": 620,
      "baseArmor": 21,
      "baseMr": 30,
      "attackRange": 450,
      "resourceType": "Mana"
    },
    "abilities": {
      "passive": {
        "name": "Death Defied",
        "description": "Upon dying, Karthus enters a spirit form that allows him to continue casting spells."
      },
      "q": {
        "name": "Lay Waste",
        "description": "Karthus unleashes a delayed blast at a location, dealing damage to nearby enemies. Deals increased damage to isolated enemies."
      },
      "w": {
        "name": "Wall of Pain",
        "description": "Karthus creates a passable screen of leeching energy. Any enemy units that walk through the screen have their Move Speed and Magic Resist reduced for a period."
      },
      "e": {
        "name": "Defile",
        "description": "Karthus passively steals energy from his victims, gaining Mana on each kill. Alternatively, Karthus can surround himself in the souls of his prey, dealing damage to nearby enemies, but quickly draining his own Mana."
      },
      "r": {
        "name": "Requiem",
        "description": "After channeling for 3 seconds, Karthus deals damage to all enemy champions."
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
      "Ask your allies to help point out when you should use Requiem to get kills in different lanes.",
      "Lay Waste is very strong at farming minions and harassing enemy champions.",
      "Contrapartida enemiga: Karthus can cast spells for a short duration after he is killed. Move away from his corpse to be safe."
    ]
  },
  "Kassadin": {
    "championId": "Kassadin",
    "laneRole": "MID",
    "difficulty": "Hard",
    "stats": {
      "baseHp": 646,
      "baseArmor": 21,
      "baseMr": 30,
      "attackRange": 150,
      "resourceType": "Mana"
    },
    "abilities": {
      "passive": {
        "name": "Void Stone",
        "description": "Kassadin takes reduced magic damage and ignores unit collision."
      },
      "q": {
        "name": "Null Sphere",
        "description": "Kassadin fires an orb of void energy at a target, dealing damage and interrupting channels. The excess energy forms around himself, granting a temporary shield that absorbs magic damage."
      },
      "w": {
        "name": "Nether Blade",
        "description": "Passive: Kassadin's basic attacks deal bonus magic damage. Active: Kassadin's next basic attack deals significant bonus magic damage and restores Mana."
      },
      "e": {
        "name": "Force Pulse",
        "description": "Kassadin draws energy from spells cast in his vicinity. Upon charging up, Kassadin can use Force Pulse to damage and slow enemies in a cone in front of him."
      },
      "r": {
        "name": "Riftwalk",
        "description": "Kassadin teleports to a nearby location dealing damage to nearby enemy units. Multiple Riftwalks in a short period of time cost additional Mana but also deal additional damage."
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
      "Kassadin has multiple item paths; he can go caster via Mana and Ability Power or anti-caster with Cooldown Reduction and Magic Resist.",
      "Kassadin's ultimate has many uses and is on a shorter cooldown than most, use it often.",
      "Contrapartida enemiga: Kassadin deals mostly magic damage. If he's doing well consider buying magic resist items like Mercury's Treads and Banshee's Veil."
    ]
  },
  "Katarina": {
    "championId": "Katarina",
    "laneRole": "MID",
    "difficulty": "Hard",
    "stats": {
      "baseHp": 672,
      "baseArmor": 32,
      "baseMr": 32,
      "attackRange": 125,
      "resourceType": "None"
    },
    "abilities": {
      "passive": {
        "name": "Voracity",
        "description": "Whenever an enemy champion dies that Katarina has damaged recently, her remaining ability cooldowns are dramatically reduced.If Katarina picks up a Dagger, she uses it to slash through all nearby enemies, dealing magic damage."
      },
      "q": {
        "name": "Bouncing Blade",
        "description": "Katarina throws a Dagger at the target that then bounces to nearby enemies before ricocheting onto the ground."
      },
      "w": {
        "name": "Preparation",
        "description": "Katarina gains a burst of Move Speed, tossing a Dagger into the air directly above herself."
      },
      "e": {
        "name": "Shunpo",
        "description": "Katarina blinks to the target, striking it if its an enemy, or striking the nearest enemy otherwise."
      },
      "r": {
        "name": "Death Lotus",
        "description": "Katarina becomes a flurry of blades, dealing massive magic damage while she channels to the 3 nearest enemy champions."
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
      "Picking up Daggers will significantly reduce Shunpo's cooldown.",
      "Try waiting until the other team is distracted with fighting your team, and use Shunpo to teleport into the fray and unleash a devastating Death Lotus.",
      "Contrapartida enemiga: Katarina's abilities deal magic damage, so even if she's building Attack Damage items, get magic resistance to counter her."
    ]
  },
  "Kayle": {
    "championId": "Kayle",
    "laneRole": "TOP",
    "difficulty": "Hard",
    "stats": {
      "baseHp": 670,
      "baseArmor": 26,
      "baseMr": 22,
      "attackRange": 175,
      "resourceType": "Mana"
    },
    "abilities": {
      "passive": {
        "name": "Divine Ascent",
        "description": "Kayle's attacks are empowered by the heavens as she levels up and spends skill points. Her wings are lit aflame as she progressively gains Attack Speed, Move Speed, Attack Range, and waves of fire on her attacks."
      },
      "q": {
        "name": "Radiant Blast",
        "description": "Kayle conjures a portal, summoning a celestial sword that pierces through enemies, slowing, damaging, and reducing the resistances of all hit."
      },
      "w": {
        "name": "Celestial Blessing",
        "description": "Blessed by the divine, Kayle heals and grants Move Speed to herself and the nearest ally."
      },
      "e": {
        "name": "Starfire Spellblade",
        "description": "Passive: Kayle's celestial sword, Virtue, deals bonus magic damage to enemies she attacks.Active: Kayle's next attack smites her target with celestial fire, dealing bonus damage proportionate to their missing health."
      },
      "r": {
        "name": "Divine Judgment",
        "description": "Kayle makes an ally invulnerable and calls upon former Aspects of Justice to purify the area around her target with a holy rain of swords."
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
      "Using Divine Judgment on a high-DPS ally can turn the tides of battle by giving your ally free reign to attack.",
      "Kayle's attacks become incredibly powerful once she gains attack range from Divine Ascent. Play safe until then.",
      "Contrapartida enemiga: Divine Judgment only grants Kayle or her allies immunity to damage. Slows and stuns can still be applied, so trap them if they're being overzealous."
    ]
  },
  "Kayn": {
    "championId": "Kayn",
    "laneRole": "JUNGLE",
    "difficulty": "Hard",
    "stats": {
      "baseHp": 655,
      "baseArmor": 38,
      "baseMr": 32,
      "attackRange": 175,
      "resourceType": "Mana"
    },
    "abilities": {
      "passive": {
        "name": "The Darkin Scythe",
        "description": "Kayn wields an ancient weapon and fights Rhaast, the darkin within it, for control. Either the Darkin will triumph, or Kayn will master Rhaast and become the Shadow Assassin.Darkin: Heal for a percentage of spell damage dealt to champions.Shadow Assassin: For the first few seconds in combat with enemy champions, deal bonus damage."
      },
      "q": {
        "name": "Reaping Slash",
        "description": "Kayn dashes, then slashes. Both deal damage."
      },
      "w": {
        "name": "Blade's Reach",
        "description": "Kayn damages and slows targets in a line."
      },
      "e": {
        "name": "Shadow Step",
        "description": "Kayn can walk through terrain."
      },
      "r": {
        "name": "Umbral Trespass",
        "description": "Kayn hides in an enemy's body, dealing massive damage when he bursts out."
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
      "Look at the line-up of both your team and the enemy's team when picking your form.",
      "Remember that nearby enemies can see which wall you're in.",
      "Contrapartida enemiga: Umbral Trespass requires Kayn to damage a target first. Try to dodge Blade's Reach to deny him a long range cast of Umbral Trespass."
    ]
  },
  "Kennen": {
    "championId": "Kennen",
    "laneRole": "MID",
    "difficulty": "Medium",
    "stats": {
      "baseHp": 580,
      "baseArmor": 29,
      "baseMr": 30,
      "attackRange": 550,
      "resourceType": "Energy"
    },
    "abilities": {
      "passive": {
        "name": "Mark of the Storm",
        "description": "Kennen stuns enemies he hits 3 times with his abilities."
      },
      "q": {
        "name": "Thundering Shuriken",
        "description": "Kennen throws a fast moving shuriken towards a location, causing damage and adding a Mark of the Storm to any opponent that it hits."
      },
      "w": {
        "name": "Electrical Surge",
        "description": "Kennen passively deals extra damage and adds a Mark of the Storm to his target every few attacks, and he can activate this ability to damage and add another Mark of the Storm to targets who are already marked."
      },
      "e": {
        "name": "Lightning Rush",
        "description": "Kennen morphs into a lightning form, enabling him to pass through units and apply a Mark of the Storm. Kennen gains Move Speed when entering this form, and attack speed when leaving it."
      },
      "r": {
        "name": "Slicing Maelstrom",
        "description": "Kennen summons a storm that strikes at nearby enemy champions for magical damage."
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
      "You can stun your opponents by inflicting 3 Marks of the Storm upon them.",
      "Lightning Rush can be used to initiate fights with its Energy return component, allowing him to use other abilities afterward.",
      "Contrapartida enemiga: Consider playing a bit more cautiously around Kennen when you have a Mark of the Storm debuff. If he hits you with 3 Marks of the Storm, you will get stunned."
    ]
  },
  "Khazix": {
    "championId": "Khazix",
    "laneRole": "JUNGLE",
    "difficulty": "Medium",
    "stats": {
      "baseHp": 643,
      "baseArmor": 32,
      "baseMr": 32,
      "attackRange": 125,
      "resourceType": "Mana"
    },
    "abilities": {
      "passive": {
        "name": "Unseen Threat",
        "description": "Nearby enemies that are Isolated from their allies are marked. Kha'Zix's abilities have interactions with Isolated targets.When Kha'Zix is not visible to the enemy team, he gains Unseen Threat, causing his next basic attack against an enemy champion to deal bonus magic damage and slow them for a few seconds."
      },
      "q": {
        "name": "Taste Their Fear",
        "description": "Deals physical damage to the target. Damage increased on Isolated targets. If he chooses to Evolve Reaper Claws, this refunds a percent of it's cooldown against Isolated targets. Kha'Zix also gains increased range on his basic attacks and Taste Their Fear."
      },
      "w": {
        "name": "Void Spike",
        "description": "Kha'Zix fires exploding spikes that deal physical damage to enemies hit. Kha'Zix is healed if he is also within the explosion radius. If he chooses to Evolve Spike Racks, Void Spike now fires three spikes in a cone, slow enemies hit, and reveals enemy champions hit for 2 seconds. Isolated targets are slowed for extra."
      },
      "e": {
        "name": "Leap",
        "description": "Kha'Zix leaps to an area, dealing physical damage upon landing. If he chooses to Evolve Wings, Leap's range increases by 200 and the cooldown resets on champion kill or assist."
      },
      "r": {
        "name": "Void Assault",
        "description": "Each rank allows Kha'Zix to evolve one of his abilities, giving it a unique additional effect. When activated, Kha'Zix becomes Invisible, triggering Unseen Threat and increasing Move Speed. If he chooses to Evolve Adaptive Cloaking, Void Assault gains increased Invisibility duration, and an additional use."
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
      "Enemies are considered isolated if they have no allies within a short distance. The damage of Taste Their Fear is massively increased against these targets.",
      "Unseen Threat activates when Kha'Zix cannot be seen by the enemy team. Reactivate by using brush or Void Assault. Don't forget to apply Unseen Threat by autoattacking enemy champions.",
      "Contrapartida enemiga: Taste Their Fear deals bonus damage to targets that are isolated. Gain an advantage by fighting near allied minions, champions, or turrets."
    ]
  },
  "Kindred": {
    "championId": "Kindred",
    "laneRole": "JUNGLE",
    "difficulty": "Medium",
    "stats": {
      "baseHp": 595,
      "baseArmor": 29,
      "baseMr": 33,
      "attackRange": 500,
      "resourceType": "Mana"
    },
    "abilities": {
      "passive": {
        "name": "Mark of the Kindred",
        "description": "Kindred can mark targets to Hunt. Successfully completing a Hunt permanently empowers Kindred's basic abilities. Every 4 hunts completed also increases Kindred's basic attack range."
      },
      "q": {
        "name": "Dance of Arrows",
        "description": "Kindred tumbles and shoots up to three arrows at nearby targets."
      },
      "w": {
        "name": "Wolf's Frenzy",
        "description": "Wolf enrages and attacks enemies around him. Lamb passively gains stacks by moving and attacking. When fully charged, Lamb's next attack restores health."
      },
      "e": {
        "name": "Mounting Dread",
        "description": "Lamb fires a carefully placed shot, slowing the target. If Lamb attacks the target two more times, her third attack instead directs Wolf to pounce on the enemy, savaging them for massive damage."
      },
      "r": {
        "name": "Lamb's Respite",
        "description": "Lamb grants all living things inside a zone a respite from death. Until the effect ends, nothing can die. At the end, units are healed."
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
      "Moving around between attacks while jungling will help you avoid damage and also generate more heals from Wolf's Frenzy.",
      "Pick which Hunts you want to pursue carefully; getting many of them is the key to success as the game goes on.",
      "Contrapartida enemiga: Kindred is fragile - turn the pressure up on her, and she will be forced to play cautiously."
    ]
  },
  "Kled": {
    "championId": "Kled",
    "laneRole": "TOP",
    "difficulty": "Hard",
    "stats": {
      "baseHp": 410,
      "baseArmor": 35,
      "baseMr": 28,
      "attackRange": 125,
      "resourceType": "None"
    },
    "abilities": {
      "passive": {
        "name": "Skaarl, the Cowardly Lizard",
        "description": "Kled rides his trusty steed, Skaarl, who takes damage for him. When Skaarl's health depletes, Kled dismounts.While dismounted, Kled's abilities change and he deals less damage to champions. Kled can restore Skaarl's courage by fighting enemies. At maximum courage, Kled remounts with a portion of Skaarl's health."
      },
      "q": {
        "name": "Bear Trap on a Rope",
        "description": "Kled throws a bear trap that damages and hooks an enemy champion. If shackled for a short duration, the target takes additional physical damage and is yanked toward Kled.When dismounted, this ability is replaced by Pocket Pistol, a ranged gun blast that knocks back Kled and restores courage."
      },
      "w": {
        "name": "Violent Tendencies",
        "description": "Kled gains massive attack speed for four attacks. The fourth attack deals more damage."
      },
      "e": {
        "name": "Jousting",
        "description": "Kled dashes, dealing physical damage and gaining a short burst of speed. Kled can cast this ability again to dash back through his initial target, dealing the same damage."
      },
      "r": {
        "name": "Chaaaaaaaarge!!!",
        "description": "Kled and Skaarl charge to a location, leaving a speed-granting trail behind them and gaining a shield. Skaarl locks onto and rams the first enemy champion encountered."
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
      "Kled generates some courage by killing minions, but gets much more from fighting Champions.",
      "The last hit of Violent Tendencies deals more damage than the first three - make sure you hit it!",
      "Contrapartida enemiga: Kled generates courage by damaging enemies with his Pocket Pistol and basic attacks, killing minions, and attacking structures or epic monsters."
    ]
  },
  "KogMaw": {
    "championId": "KogMaw",
    "laneRole": "BOT",
    "difficulty": "Medium",
    "stats": {
      "baseHp": 635,
      "baseArmor": 24,
      "baseMr": 33,
      "attackRange": 500,
      "resourceType": "Mana"
    },
    "abilities": {
      "passive": {
        "name": "Icathian Surprise",
        "description": "4 seconds after dying, Kogmaw explodes, dealing true damage to surrounding enemies."
      },
      "q": {
        "name": "Caustic Spittle",
        "description": "Kog'Maw launches a corrosive projectile which deals magic damage and corrodes the target's armor and magic resist for a short time. Kog'Maw also gains additional attack speed."
      },
      "w": {
        "name": "Bio-Arcane Barrage",
        "description": "Kog'Maw's attacks gain range and deal a percent of the target's maximum health as magic damage %i:OnHit% On-Hit."
      },
      "e": {
        "name": "Void Ooze",
        "description": "Kog'Maw launches a peculiar ooze which damages all enemies it passes through and leaves a trail which slows enemies who stand on it."
      },
      "r": {
        "name": "Living Artillery",
        "description": "Kog'Maw fires an artillery shell at a great distance dealing magic damage (increased significantly on low health enemies) and revealing non-stealthed targets. Additionally, multiple Living Artilleries in a short period of time cause them to cost additional Mana."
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
      "Kog'Maw can outrange most champions with his Bio-Arcane Barrage ability.",
      "Use Void Ooze to set up a perfect Living Artillery.",
      "Contrapartida enemiga: Kog'Maw doesn't have a good escape ability, so he is especially prone to ganks."
    ]
  },
  "KSante": {
    "championId": "KSante",
    "laneRole": "TOP",
    "difficulty": "Extreme",
    "stats": {
      "baseHp": 625,
      "baseArmor": 36,
      "baseMr": 30,
      "attackRange": 150,
      "resourceType": "Mana"
    },
    "abilities": {
      "passive": {
        "name": "Dauntless Instinct",
        "description": "K'Sante's Abilities mark targets to take more damage on his next Attack.When All Out, K'Sante deals more damage with all Attacks and Abilities."
      },
      "q": {
        "name": "Ntofo Strikes",
        "description": "K'Sante strikes, damaging and slowing enemies in a short line.On hit, grants a stack of Ntofo Strikes. At 2 stacks, K'Sante fires a shockwave that pulls enemies in.When All Out, cooldown is reduced."
      },
      "w": {
        "name": "Path Maker",
        "description": "K'Sante charges up, taking reduced damage, then dashes, knocking back and stunning enemies.When All Out, deals increased damage and no longer knocks back or stuns."
      },
      "e": {
        "name": "Footwork",
        "description": "K'Sante dashes and gains a shield. If targeting an ally, K'Sante dashes to the ally with increased range and both gain a shield.When All Out, cooldown is reduced and speed is increased."
      },
      "r": {
        "name": "All Out",
        "description": "K'Sante knocks an enemy back, launching them through any wall in their path. Then, K'Sante goes All Out and dashes after them, gaining increased damage, healing, and transformed abilities at the cost of reduced defenses."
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
      "Use Sonic Wave before Dragon's Rage so you can chase the target with Resonating Strike.",
      "Take advantage of Flurry by weaving in basic attacks between spell casts - this maximizes damage output and minimizes Energy loss.",
      "Contrapartida enemiga: Stay spread out to minimize the impact of Lee Sin's ultimate, Dragon's Rage."
    ]
  },
  "Leblanc": {
    "championId": "Leblanc",
    "laneRole": "MID",
    "difficulty": "Extreme",
    "stats": {
      "baseHp": 598,
      "baseArmor": 22,
      "baseMr": 30,
      "attackRange": 525,
      "resourceType": "Mana"
    },
    "abilities": {
      "passive": {
        "name": "Mirror Image",
        "description": "When LeBlanc drops below 40% Health, she becomes invisible for 1 second and creates a Mirror Image that deals no damage and lasts for up to 8 seconds."
      },
      "q": {
        "name": "Sigil of Malice",
        "description": "LeBlanc projects a sigil, dealing damage and marking the target for 3.5 seconds. Damaging the marked target with an ability detonates the sigil, dealing additional damage. If either part kills the target, Leblanc refunds the Mana cost and part of this spell's remaining Cooldown."
      },
      "w": {
        "name": "Distortion",
        "description": "LeBlanc dashes to a location, dealing damage to enemies near her destination. For the next 4 seconds, activate Distortion again to return LeBlanc to her starting location."
      },
      "e": {
        "name": "Ethereal Chains",
        "description": "LeBlanc launches a chain that shackles the first enemy hit. If the target remains shackled for 1.5 seconds, LeBlanc roots them and deals additional damage."
      },
      "r": {
        "name": "Mimic",
        "description": "LeBlanc casts a mimicked version of one of her basic spells."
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
      "Distortion allows you to be aggressive with your other spells while being able to return to safety.",
      "Using Distortion can help your positioning to land Ethereal Chains.",
      "Contrapartida enemiga: LeBlanc's ultimate can create fake LeBlancs during her spellcast or, rarely, at a distant position."
    ]
  },
  "LeeSin": {
    "championId": "LeeSin",
    "laneRole": "JUNGLE",
    "difficulty": "Medium",
    "stats": {
      "baseHp": 645,
      "baseArmor": 36,
      "baseMr": 32,
      "attackRange": 125,
      "resourceType": "Energy"
    },
    "abilities": {
      "passive": {
        "name": "Flurry",
        "description": "After Lee Sin uses an ability, his next 2 basic attacks gain Attack Speed and return Energy."
      },
      "q": {
        "name": "Sonic Wave / Resonating Strike",
        "description": "Sonic Wave: Lee Sin projects a discordant wave of sound to locate his enemies, dealing physical damage to the first enemy it encounters. If Sonic Wave hits, Lee Sin can cast Resonating Strike for the next 3 seconds.Resonating Strike: Lee Sin dashes to the enemy hit by Sonic Wave, dealing physical damage based on the target's missing Health."
      },
      "w": {
        "name": "Safeguard / Iron Will",
        "description": "Safeguard: Lee Sin rushes to target ally, shielding himself from damage. If the ally is a champion, they are also shielded. After using Safeguard, Lee Sin can cast Iron Will.Iron Will: Lee Sin's intense training allows him to thrive in battle. Lee Sin gains Omnivamp."
      },
      "e": {
        "name": "Tempest / Cripple",
        "description": "Tempest: Lee Sin smashes the ground, sending out a shockwave that deals magic damage and reveals enemy units hit. If Tempest hits an enemy, Lee Sin can cast cripple.Cripple: Lee Sin cripples nearby enemies damaged by Tempest, reducing their Move Speed. Move Speed recovers gradually over the duration."
      },
      "r": {
        "name": "Dragon's Rage",
        "description": "Lee Sin performs a powerful roundhouse kick launching his target back, dealing physical damage to the target and any enemies they collide with. Enemies the target collides with are knocked into the air for a short duration. This technique was taught to him by Jesse Perring, although Lee Sin does not kick players off the map."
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
      "Use Sonic Wave before Dragon's Rage so you can chase the target with Resonating Strike.",
      "Take advantage of Flurry by weaving in basic attacks between spell casts - this maximizes damage output and minimizes Energy loss.",
      "Contrapartida enemiga: Stay spread out to minimize the impact of Lee Sin's ultimate, Dragon's Rage."
    ]
  },
  "Leona": {
    "championId": "Leona",
    "laneRole": "SUPPORT",
    "difficulty": "Medium",
    "stats": {
      "baseHp": 646,
      "baseArmor": 43,
      "baseMr": 32,
      "attackRange": 125,
      "resourceType": "Mana"
    },
    "abilities": {
      "passive": {
        "name": "Sunlight",
        "description": "Damaging spells afflict enemies with Sunlight for 1.5 seconds. When allied Champions deal damage to those targets, they consume the Sunlight to deal additional magic damage."
      },
      "q": {
        "name": "Shield of Daybreak",
        "description": "Leona uses her shield to perform her next basic attack, dealing bonus magic damage and stunning the target."
      },
      "w": {
        "name": "Eclipse",
        "description": "Leona raises her shield to gain Damage Reduction, Armor, and Magic Resist. When the duration first ends, if there are nearby enemies, she will deal magic damage to them and prolong the duration of the effect."
      },
      "e": {
        "name": "Zenith Blade",
        "description": "Leona projects a solar image of her sword, dealing magic damage to all enemies in a line. When the image fades, the last enemy champion struck will be briefly immobilized and Leona will dash to them."
      },
      "r": {
        "name": "Solar Flare",
        "description": "Leona calls down a beam of solar energy, dealing damage to enemies in an area. Enemies in the center of the area are stunned, while enemies on the outside are slowed."
      }
    },
    "synergizesWith": [
      "Jinx",
      "KaiSa",
      "Varus"
    ],
    "counters": [
      "Nautilus",
      "Blitzcrank"
    ],
    "counteredBy": [
      "Morgana",
      "Sivir",
      "Ezreal"
    ],
    "masteryTips": [
      "Lead the charge and mark your foes with Sunlight before your allies deal damage.",
      "Shield of Daybreak and Zenith Blade form a powerful offensive combo.",
      "Contrapartida enemiga: When Leona activates Eclipse, you have three seconds to get away from her before she deals damage."
    ]
  },
  "Lillia": {
    "championId": "Lillia",
    "laneRole": "JUNGLE",
    "difficulty": "Hard",
    "stats": {
      "baseHp": 605,
      "baseArmor": 24,
      "baseMr": 32,
      "attackRange": 325,
      "resourceType": "Mana"
    },
    "abilities": {
      "passive": {
        "name": "Dream-Laden Bough",
        "description": "Hitting a champion or monster with a skill will deal additional max Health damage over time."
      },
      "q": {
        "name": "Blooming Blows",
        "description": "Passively, Lillia gains stacking Move Speed when hitting enemies with spells. She can activate this to deal magic damage to nearby enemies, dealing extra true damage on the edge."
      },
      "w": {
        "name": "Watch Out! Eep!",
        "description": "Lillia deals damage in a nearby area, dealing heavy damage in the center."
      },
      "e": {
        "name": "Swirlseed",
        "description": "Lillia hurls a seed that damages and slows those it lands on. If it doesn't hit anything, it will continue rolling until it hits a wall or target."
      },
      "r": {
        "name": "Lilting Lullaby",
        "description": "Lillia causes all enemies with Dream Dust on them to become Drowsy before falling asleep. Those enemies will take extra damage on being forcibly woken up."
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
      "Optimiza las cadenas de habilidades de Lillia aprovechando su ventaja posicional en JUNGLE.",
      "Sincroniza tus ventanas de enfriamiento antes de forzar escaramuzas en el r\u00edo o carriles laterales."
    ]
  },
  "Lissandra": {
    "championId": "Lissandra",
    "laneRole": "MID",
    "difficulty": "Medium",
    "stats": {
      "baseHp": 620,
      "baseArmor": 22,
      "baseMr": 30,
      "attackRange": 550,
      "resourceType": "Mana"
    },
    "abilities": {
      "passive": {
        "name": "Iceborn Subjugation",
        "description": "When an enemy champion dies near Lissandra they become a Frozen Thrall. Frozen Thralls slow nearby enemies and then, after a delay, shatter from the intense cold, dealing magic damage to nearby targets."
      },
      "q": {
        "name": "Ice Shard",
        "description": "Throws a spear of ice that shatters when it hits an enemy, dealing magic damage and slowing Move Speed. Shards pass through the target, dealing the same damage to other enemies hit."
      },
      "w": {
        "name": "Ring of Frost",
        "description": "Freezes nearby enemies in ice, dealing magic damage and rooting them."
      },
      "e": {
        "name": "Glacial Path",
        "description": "Lissandra creates an ice claw that deals magic damage. Reactivating this ability transports Lissandra to the claw's current location."
      },
      "r": {
        "name": "Frozen Tomb",
        "description": "If cast on an enemy champion, the target is frozen solid, stunning it. If cast on Lissandra, she encases herself in dark ice, healing herself while becoming untargetable and invulnerable. Dark ice then emanates from the target dealing magic damage to enemies and slowing Move Speed."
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
      "You can instantly use your ultimate on yourself by pressing the self cast key and the ultimate key at once (alt+R by default).",
      "Casting Glacial Path and then running in the opposite direction will leave your enemies uncertain which way you will actually go.",
      "Contrapartida enemiga: The best way to stop Lissandra from moving using her Glacial Path is to immobilize her before she reactivates it."
    ]
  },
  "Locke": {
    "championId": "Locke",
    "laneRole": "MID",
    "difficulty": "Medium",
    "stats": {
      "baseHp": 620,
      "baseArmor": 32,
      "baseMr": 32,
      "attackRange": 125,
      "resourceType": "Mana"
    },
    "abilities": {
      "passive": {
        "name": "Silver Stake",
        "description": "Locke's attacks deal additional magic damage On-Hit, increased based on enemy missing Health."
      },
      "q": {
        "name": "Ritual Nails",
        "description": "Locke readies a set of Soul Nails to throw, dealing damage to and marking enemies hit. Locke can consume the marks to deal bonus damage with his attacks."
      },
      "w": {
        "name": "Soul Ignition",
        "description": "Locke ignites his soul, gaining Attack Speed and Move Speed, and dealing damage to himself. At the end of the duration, Locke will heal back a portion of the damage he takes during the effect."
      },
      "e": {
        "name": "Ashen Pursuit",
        "description": "Locke teleports to a location before dashing to attack his next target, dealing damage to enemies passed through."
      },
      "r": {
        "name": "Purgatory",
        "description": "Locke throws a binding artifact that deals damage and potentially executes enemies hit. Locke gains additional power for sealing away enemy champions."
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
      "Optimiza las cadenas de habilidades de Locke aprovechando su ventaja posicional en MID.",
      "Sincroniza tus ventanas de enfriamiento antes de forzar escaramuzas en el r\u00edo o carriles laterales."
    ]
  },
  "Lucian": {
    "championId": "Lucian",
    "laneRole": "BOT",
    "difficulty": "Medium",
    "stats": {
      "baseHp": 641,
      "baseArmor": 28,
      "baseMr": 33,
      "attackRange": 500,
      "resourceType": "Mana"
    },
    "abilities": {
      "passive": {
        "name": "Lightslinger",
        "description": "Whenever Lucian uses an ability, his next attack becomes a double-shot. When Lucian is healed or shielded by an ally, or when a nearby enemy Champion is immobilized, his next 2 basic attacks will deal bonus magic damage."
      },
      "q": {
        "name": "Piercing Light",
        "description": "Lucian shoots a bolt of piercing light through a target."
      },
      "w": {
        "name": "Ardent Blaze",
        "description": "Lucian shoots a missile that explodes in a star shape, marking and briefly revealing enemies. Lucian gains Move Speed for attacking marked enemies."
      },
      "e": {
        "name": "Relentless Pursuit",
        "description": "Lucian quickly dashes a short distance. Lightslinger attacks reduce Relentless Pursuit's cooldown."
      },
      "r": {
        "name": "The Culling",
        "description": "Lucian unleashes a torrent of shots from his weapons."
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
      "For optimal burst, try to combine Relentless Pursuit into Piercing Light.",
      "Ardent Blaze actually explodes in a star pattern. Try to line it up so the spokes hit enemy champions.",
      "Contrapartida enemiga: Lucian has strong burst, but little sustained damage."
    ]
  },
  "Lulu": {
    "championId": "Lulu",
    "laneRole": "SUPPORT",
    "difficulty": "Medium",
    "stats": {
      "baseHp": 565,
      "baseArmor": 26,
      "baseMr": 30,
      "attackRange": 550,
      "resourceType": "Mana"
    },
    "abilities": {
      "passive": {
        "name": "Pix, Faerie Companion",
        "description": "Pix fires magical bolts of energy whenever the champion he's following attacks another enemy unit. These bolts are homing, but can be intercepted by other units."
      },
      "q": {
        "name": "Glitterlance",
        "description": "Pix and Lulu each fire a bolt of magical energy that damages and heavily slows all enemies it hits."
      },
      "w": {
        "name": "Whimsy",
        "description": "If cast on an ally, grants them Attack Speed and Move Speed for a short time. If cast on an enemy, turns them into an adorable critter that can't attack or cast spells."
      },
      "e": {
        "name": "Help, Pix!",
        "description": "If cast on an ally, commands Pix to jump to an ally and shield them. He then follows them and aids their attacks. If cast on an enemy, commands Pix to jump to an enemy and damage them. He then follows them and grants you vision of that enemy."
      },
      "r": {
        "name": "Wild Growth",
        "description": "Lulu enlarges an ally, knocking nearby enemies into the air and granting the ally a large amount of bonus health. For the next few seconds, that ally gains an aura that slows nearby enemies."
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
      "Glitterlance can be fired at odd angles depending on where your cursor is - Moving your cursor closer to Pix and Lulu will change your area of effect size considerably.",
      "Consider casting Help, Pix! on ranged attackers for the Pix boost and Wild Growth on Tanks or Fighters for the added initiation power.",
      "Contrapartida enemiga: The shots from Lulu's faerie can be intercepted - hide behind your minions to avoid the additional Faerie attacks."
    ]
  },
  "Lux": {
    "championId": "Lux",
    "laneRole": "MID",
    "difficulty": "Medium",
    "stats": {
      "baseHp": 580,
      "baseArmor": 21,
      "baseMr": 30,
      "attackRange": 550,
      "resourceType": "Mana"
    },
    "abilities": {
      "passive": {
        "name": "Illumination",
        "description": "Lux's damaging spells charge the target with energy for a few seconds. Lux's next attack ignites the energy, dealing bonus magic damage (depending on Lux's level) to the target."
      },
      "q": {
        "name": "Light Binding",
        "description": "Lux releases a sphere of light that binds and deals damage to up to two enemy units."
      },
      "w": {
        "name": "Prismatic Barrier",
        "description": "Lux throws her wand and bends the light around any friendly target it touches, protecting them from enemy damage."
      },
      "e": {
        "name": "Lucent Singularity",
        "description": "Fires an anomaly of twisted light to an area, which slows nearby enemies. Lux can detonate it to damage enemies in the area of effect."
      },
      "r": {
        "name": "Final Spark",
        "description": "After gathering energy, Lux fires a beam of light that deals damage to all targets in the area. In addition, triggers Lux's passive ability and refreshes the Illumination debuff duration."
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
      "Lux has great zone control abilities. Try to set up Lucent Singularity to prevent an enemy's advance or escape.",
      "If you have trouble landing Prismatic Barrier, remember that it returns to you after it reaches max range. Try positioning yourself to hit your allies with its return trip.",
      "Contrapartida enemiga: Lux has powerful zone control abilities. Try to spread out and attack from different directions so she cannot lock down a specific area."
    ]
  },
  "Malphite": {
    "championId": "Malphite",
    "laneRole": "TOP",
    "difficulty": "Easy",
    "stats": {
      "baseHp": 665,
      "baseArmor": 40,
      "baseMr": 28,
      "attackRange": 125,
      "resourceType": "Mana"
    },
    "abilities": {
      "passive": {
        "name": "Granite Shield",
        "description": "Malphite is shielded by a layer of rock which absorbs damage up to 10% of his maximum Health. If Malphite has not been hit for a few seconds, this effect recharges."
      },
      "q": {
        "name": "Seismic Shard",
        "description": "Malphite sends a shard of the earth through the ground at his foe, dealing damage upon impact and stealing Move Speed for 3 seconds."
      },
      "w": {
        "name": "Thunderclap",
        "description": "Malphite attacks with such force that it creates a sonic boom. For the next few seconds, his attacks create aftershocks in front of him."
      },
      "e": {
        "name": "Ground Slam",
        "description": "Malphite slams the ground, sending out a shockwave that deals magic damage based on his Armor and reduces the Attack Speed of enemies for a short duration."
      },
      "r": {
        "name": "Unstoppable Force",
        "description": "Malphite launches himself to a location at high speed, damaging enemies and knocking them into the air."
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
      "Armor naturally reduces the rate that attacks go through Granite Shield, so Brutal Strikes will strengthen the shield against physical damage.",
      "Despite his abilities scaling on Armor, some games require Malphite to get Magic Resist. When those games occur, try getting Aegis of the Legion, Mercury's Treads, and Guardian Angel.",
      "Contrapartida enemiga: If you're a physical damage character stay behind your allies when fighting Malphite. Ground Slam can significantly reduce your damage output."
    ]
  },
  "Malzahar": {
    "championId": "Malzahar",
    "laneRole": "MID",
    "difficulty": "Medium",
    "stats": {
      "baseHp": 580,
      "baseArmor": 18,
      "baseMr": 30,
      "attackRange": 500,
      "resourceType": "Mana"
    },
    "abilities": {
      "passive": {
        "name": "Void Shift",
        "description": "When he hasn't recently taken damage or been crowd controlled, Malzahar gains massive damage reduction and crowd control immunity, lingering for a short period after taking damage."
      },
      "q": {
        "name": "Call of the Void",
        "description": "Malzahar opens up two portals to the Void. After a short delay, they fire projectiles that deal Magic Damage and silence enemy champions."
      },
      "w": {
        "name": "Void Swarm",
        "description": "Malzahar summons Voidlings to attack nearby enemies."
      },
      "e": {
        "name": "Malefic Visions",
        "description": "Malzahar infects his target's mind with cruel visions of their demise, dealing damage over time. Using Malzahar's other spells on the target will refresh the visions.If the target dies while afflicted by the visions, they pass on to a nearby enemy unit and Malzahar gains Mana. Malzahar's Voidlings are attracted to affected units."
      },
      "r": {
        "name": "Nether Grasp",
        "description": "Malzahar channels the essence of the Void to suppress an enemy champion over a zone of damaging negative energy."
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
      "Fiora"
    ],
    "masteryTips": [
      "Wait to cast Void Swarm until there are nearby enemies for the Voidling to attack or kill.",
      "Use Call of the Void and Nether Grasp to renew the duration of Malefic Visions on enemies.",
      "Contrapartida enemiga: When Malzahar hits a spell on enemies affected by Malefic Visions, the Visions are refreshed."
    ]
  },
  "Maokai": {
    "championId": "Maokai",
    "laneRole": "SUPPORT",
    "difficulty": "Easy",
    "stats": {
      "baseHp": 665,
      "baseArmor": 35,
      "baseMr": 32,
      "attackRange": 125,
      "resourceType": "Mana"
    },
    "abilities": {
      "passive": {
        "name": "Sap Magic",
        "description": "Maokai's basic attack also heals him and deals additional damage on a moderate cooldown. Each time Maokai casts a spell or is struck by an enemy's spell, this cooldown is reduced."
      },
      "q": {
        "name": "Bramble Smash",
        "description": "Maokai knocks back nearby enemies with a shockwave, dealing magic damage and slowing them."
      },
      "w": {
        "name": "Twisted Advance",
        "description": "Maokai contorts into a mass of moving roots, becoming untargetable and dashing to the target. Upon arrival, he roots the target."
      },
      "e": {
        "name": "Sapling Toss",
        "description": "Maokai flings a sapling to the target area to stand guard. More effective in brush."
      },
      "r": {
        "name": "Nature's Grasp",
        "description": "Maokai summons a colossal wall of brambles and thorns that slowly advances forwards, damaging and rooting any enemies in the path."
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
      "Saplings can be tossed into brush for empowered effect - but don't stack well.",
      "Try looking for flanks or other situations where Nature's Grasp is unavoidable or takes enemies by surprise.",
      "Contrapartida enemiga: Saplings will chase the first enemy that gets too close, but detonate after a few seconds or if they collide with other enemies. Be especially careful around brush sapling, as they are much more dangerous."
    ]
  },
  "MasterYi": {
    "championId": "MasterYi",
    "laneRole": "JUNGLE",
    "difficulty": "Medium",
    "stats": {
      "baseHp": 640,
      "baseArmor": 33,
      "baseMr": 32,
      "attackRange": 175,
      "resourceType": "Mana"
    },
    "abilities": {
      "passive": {
        "name": "Double Strike",
        "description": "Every few consecutive basic attack, Master Yi strikes twice."
      },
      "q": {
        "name": "Alpha Strike",
        "description": "Master Yi teleports across the battlefield with blinding speed, dealing physical damage to multiple units in his path, while simultaneously becoming untargetable. Alpha Strike can critically strike and deals bonus physical damage to monsters. Basic attacks reduce Alpha Strike's cooldown."
      },
      "w": {
        "name": "Meditate",
        "description": "Master Yi rejuvenates his body by focus of mind, restoring Health and taking reduced damage for a short time. In addition, Master Yi will gain stacks of Double Strike and pause the remaining duration on Wuju Style and Highlander for each second he channels."
      },
      "e": {
        "name": "Wuju Style",
        "description": "Grants bonus true damage on basic attacks."
      },
      "r": {
        "name": "Highlander",
        "description": "Master Yi moves with unparalleled agility, temporarily increasing his Move Speed and Attack Speed as well as making him immune to all slowing effects. While active, Champion kills or assists extend Highlander's duration. Passively reduces cooldown for his other abilities on a kill or assist."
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
      "If you're in a lane against ranged players, leveling up Meditate can allow you to stay in the lane longer and gain levels faster than they will.",
      "Wuju Style is very strong early for last hitting minions.",
      "Contrapartida enemiga: Meditate is an effective method of healing damage over time, but Master Yi is susceptible to coordinated team ganks early in the game."
    ]
  },
  "Mel": {
    "championId": "Mel",
    "laneRole": "MID",
    "difficulty": "Medium",
    "stats": {
      "baseHp": 630,
      "baseArmor": 21,
      "baseMr": 30,
      "attackRange": 550,
      "resourceType": "Mana"
    },
    "abilities": {
      "passive": {
        "name": "Searing Brilliance",
        "description": "Whenever Mel uses an ability, she gains three bonus projectiles (up to nine maximum) on her next attack.When Mel deals damage through an ability or attack, she applies Overwhelm, which can stack infinitely. If the enemy is hit by Mel with enough Overwhelm damage, the stacks are consumed to execute the target."
      },
      "q": {
        "name": "Radiant Volley",
        "description": "Mel fires a barrage of projectiles that explode around a target location, dealing damage repeatedly to enemies within the area."
      },
      "w": {
        "name": "Rebuttal",
        "description": "Mel forms a barrier around herself that reflects enemy projectiles back at the attacker, prevents her from taking damage, and grants her movement speed."
      },
      "e": {
        "name": "Solar Snare",
        "description": "Mel fires a radiant orb forward, rooting those at its center while the area around it slows enemies and deals damage over time."
      },
      "r": {
        "name": "Golden Eclipse",
        "description": "Mel strikes all enemies marked with Overwhelm regardless of their distance from her, dealing additional damage for each stack of Overwhelm.Ranks of Golden Eclipse increase Overwhelm's damage."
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
      "Mel can reflect enemy projectiles, including powerful spells. Wait until she casts Rebuttal before throwing powerful projectiles her way.",
      "The more Mel hits you, the more Overwhelm stacks she applies. If your health drops too low her next hit will kill you, so back off for a couple seconds to let the Overwhelm stacks fall off.",
      "Contrapartida enemiga: Mel can reflect enemy projectiles, including powerful spells. Wait until she casts Rebuttal before throwing powerful projectiles her way."
    ]
  },
  "Milio": {
    "championId": "Milio",
    "laneRole": "SUPPORT",
    "difficulty": "Medium",
    "stats": {
      "baseHp": 560,
      "baseArmor": 26,
      "baseMr": 30,
      "attackRange": 525,
      "resourceType": "Mana"
    },
    "abilities": {
      "passive": {
        "name": "Fired Up!",
        "description": "Milio's abilities enchant allies on touch, making their next damage deal a burst of extra damage and burn the target."
      },
      "q": {
        "name": "Ultra Mega Fire Kick",
        "description": "Kick a ball that knocks back an enemy. The ball launches upward on hit and falls toward the enemy, damaging and slowing enemies in the area upon impact."
      },
      "w": {
        "name": "Cozy Campfire",
        "description": "Create an empowering zone that heals allies and increases attack range to those inside. The zone follows the ally nearest to the cast point."
      },
      "e": {
        "name": "Warm Hugs",
        "description": "Milio tosses a shield to an ally, temporarily increasing their movement speed. This ability has 2 charges."
      },
      "r": {
        "name": "Breath of Life",
        "description": "Milio unleashes a wave of soothing flames that heal and remove crowd control effects from allies in range."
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
      "Milio requires allies near him to make the most out of his tools.",
      "Milio's dash speeds increase with his movement speed. Use the extra speed to surprise your enemies!",
      "Contrapartida enemiga: Milio's movement abilities forecast their destination. Try to use this to your advantage."
    ]
  },
  "MissFortune": {
    "championId": "MissFortune",
    "laneRole": "BOT",
    "difficulty": "Easy",
    "stats": {
      "baseHp": 625,
      "baseArmor": 25,
      "baseMr": 33,
      "attackRange": 550,
      "resourceType": "Mana"
    },
    "abilities": {
      "passive": {
        "name": "Love Tap",
        "description": "Miss Fortune deals bonus physical damage whenever she basic attacks a new target."
      },
      "q": {
        "name": "Double Up",
        "description": "Miss Fortune fires a bullet at an enemy, damaging them and a target behind them. Both strikes can also apply Love Tap."
      },
      "w": {
        "name": "Strut",
        "description": "Miss Fortune passively gains Move Speed when not attacked. This ability can be activated to grant bonus Attack Speed for a short duration. While it's on cooldown, Love Taps reduce the remaining cooldown of Strut."
      },
      "e": {
        "name": "Make It Rain",
        "description": "Miss Fortune reveals an area with a flurry of bullets, dealing waves of damage to opponents and slowing them."
      },
      "r": {
        "name": "Bullet Time",
        "description": "Miss Fortune channels a barrage of bullets into a cone in front of her, dealing large amounts of damage to enemies. Each wave of Bullet Time can critically strike"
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
      "Miss Fortune ramps up speed if she hasn't recently taken damage. Avoid getting hit to move very fast.",
      "Use Double Up on the furthest enemy minion if enemy champions are hiding in back; it will bounce to them for lots of damage.",
      "Contrapartida enemiga: Miss Fortune's speed boost is removed if she is damaged by an enemy."
    ]
  },
  "MonkeyKing": {
    "championId": "MonkeyKing",
    "laneRole": "TOP",
    "difficulty": "Easy",
    "stats": {
      "baseHp": 610,
      "baseArmor": 31,
      "baseMr": 28,
      "attackRange": 175,
      "resourceType": "Mana"
    },
    "abilities": {
      "passive": {
        "name": "Stone Skin",
        "description": "Wukong gains stacking armor and max health regeneration while fighting champions and monsters."
      },
      "q": {
        "name": "Crushing Blow",
        "description": "Wukong's next attack gains attack range, deals bonus damage, and reduces the target's armor for a few seconds."
      },
      "w": {
        "name": "Warrior Trickster",
        "description": "Wukong becomes Invisible and dashes in a direction, leaving behind a clone that will attack nearby enemies."
      },
      "e": {
        "name": "Nimbus Strike",
        "description": "Wukong dashes to a targeted enemy and sends out images to attack enemies near his target, dealing damage to each enemy struck."
      },
      "r": {
        "name": "Cyclone",
        "description": "Wukong's extends his staff and spins it around repeatedly, gaining Move Speed.Enemies struck take damage and are knocked up."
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
      "Decoy and Nimbus Strike work well together to quickly strike your enemy and get out before they can retaliate.",
      "Try using Decoy near brush to make an enemy overreact to your movement.",
      "Contrapartida enemiga: Wukong will often use Decoy after Nimbus Strike. Try delaying your abilities by a short amount of time to ensure that you're hitting the real Wukong."
    ]
  },
  "Mordekaiser": {
    "championId": "Mordekaiser",
    "laneRole": "TOP",
    "difficulty": "Medium",
    "stats": {
      "baseHp": 645,
      "baseArmor": 37,
      "baseMr": 32,
      "attackRange": 175,
      "resourceType": "None"
    },
    "abilities": {
      "passive": {
        "name": "Darkness Rise",
        "description": "Mordekaiser gains a powerful damage aura and Move Speed after landing 3 attacks or spells against champions or monsters."
      },
      "q": {
        "name": "Obliterate",
        "description": "Mordekaiser smashes the ground with his mace dealing damage to each enemy struck. Damage is increased when hitting a single enemy."
      },
      "w": {
        "name": "Indestructible",
        "description": "Mordekaiser stores damage he deals and takes to create a shield. He may consume the shield to heal."
      },
      "e": {
        "name": "Death's Grasp",
        "description": "Mordekaiser pulls all enemies in an area."
      },
      "r": {
        "name": "Realm of Death",
        "description": "Mordekaiser drags his victim to a different dimension with him and steals a portion of their stats. If he kills them, he keeps the stats until the victim respawns."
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
      "Offense is your defense. Keep fighting to build up larger Indestructible shields.",
      "Hitting multiple champions with the same ability can help quickly activate Darkness Rise.",
      "Contrapartida enemiga: Mordekaiser builds up a powerful damage aura when fighting champions, so keep your distance."
    ]
  },
  "Morgana": {
    "championId": "Morgana",
    "laneRole": "SUPPORT",
    "difficulty": "Easy",
    "stats": {
      "baseHp": 630,
      "baseArmor": 25,
      "baseMr": 30,
      "attackRange": 450,
      "resourceType": "Mana"
    },
    "abilities": {
      "passive": {
        "name": "Soul Siphon",
        "description": "Morgana drains spirit from her enemies, healing as she deals damage to champions, large minions, and medium and larger jungler monsters."
      },
      "q": {
        "name": "Dark Binding",
        "description": "Morgana binds an enemy in place with dark magic, forcing them to feel the pain they've caused and dealing magic damage."
      },
      "w": {
        "name": "Tormented Shadow",
        "description": "Morgana casts a cursed shadow on an area, damaging enemies who dare stand in her dark circle. They receive magic damage over time, which increases the lower health they are."
      },
      "e": {
        "name": "Black Shield",
        "description": "Morgana anoints an ally with a protective barrier of starfire, which absorbs magical damage and disabling effects until it is broken."
      },
      "r": {
        "name": "Soul Shackles",
        "description": "Morgana unleashes the full force of her Celestial power as she unbinds her wings and hovers above the ground. She lashes chains of dark pain onto nearby enemy champions, gaining Move Speed. The chains slow and deal initial damage and, after a delay, stun those who are unable to break them."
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
      "Sivir",
      "Ezreal"
    ],
    "masteryTips": [
      "Shrewd use of Black Shield can determine the outcome of team fights.",
      "Items that provide survivability allow Morgana to become extremely difficult to kill in conjunction with Black Shield and Soul Shackles.",
      "Contrapartida enemiga: Tormented Shadow deals tons of damage to units missing large amounts of Health. When low on Health, be wary of Morgana's attempts to trap you within its reach."
    ]
  },
};
