/** Parte 4/4 de CANONICAL_CHAMPION_DETAILS (extraída de codexData.ts, datos sin cambios). */
import type { ChampionDetails } from '../codexData';

export const CODEX_PART_4: Record<string, ChampionDetails> = {
  "Syndra": {
    "championId": "Syndra",
    "laneRole": "MID",
    "difficulty": "Hard",
    "stats": {
      "baseHp": 583,
      "baseArmor": 25,
      "baseMr": 30,
      "attackRange": 550,
      "resourceType": "Mana"
    },
    "abilities": {
      "passive": {
        "name": "Transcendent",
        "description": "Syndra collects Splinters of Wrath from gaining levels and damaging enemies which upgrade her abilities.Dark Sphere: Syndra can hold an additional chargeForce of Will: Bonus true damage.Scatter the Weak: Increased width and slows all targetsUnleashed Power: Executes low health targets"
      },
      "q": {
        "name": "Dark Sphere",
        "description": "Syndra conjures a Dark Sphere dealing magic damage. The sphere remains and can be manipulated by her other powers."
      },
      "w": {
        "name": "Force of Will",
        "description": "Syndra picks up and throws a Dark Sphere or enemy minion dealing magic damage and slowing the Move Speed of enemies."
      },
      "e": {
        "name": "Scatter the Weak",
        "description": "Syndra knocks enemies and Dark Spheres back dealing magic damage. Enemies hit by Dark Spheres become stunned."
      },
      "r": {
        "name": "Unleashed Power",
        "description": "Syndra bombards an enemy Champion with all of her Dark Spheres."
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
      "To maximize your ultimate's damage use it when there are many spheres on the battlefield.",
      "After you hit an enemy champion with Force of Will follow up with Dark Sphere, they'll be slowed and have a hard time avoiding it.",
      "Contrapartida enemiga: Get boots early when playing against Syndra, they'll help you avoid many of her spells."
    ]
  },
  "TahmKench": {
    "championId": "TahmKench",
    "laneRole": "TOP",
    "difficulty": "Medium",
    "stats": {
      "baseHp": 640,
      "baseArmor": 39,
      "baseMr": 32,
      "attackRange": 175,
      "resourceType": "Mana"
    },
    "abilities": {
      "passive": {
        "name": "An Acquired Taste",
        "description": "Tahm Kench puts the heft of his immense body behind his attacks, gaining extra damage based on his total health. Damaging enemy champions builds stacks of An Acquired Taste. At three stacks, he can use Devour on an enemy champion."
      },
      "q": {
        "name": "Tongue Lash",
        "description": "Tahm Kench lashes out with his tongue, damaging and slowing the first unit hit and healing himself if he strikes an enemy champion.Applies a stack of An Acquired Taste to enemy champions. If the champion already has 3 stacks of An Acquired Taste, they are stunned and the stacks are consumed."
      },
      "w": {
        "name": "Abyssal Dive",
        "description": "Dive down and then re-appear at target location, damaging and knocking up all enemies in an area."
      },
      "e": {
        "name": "Thick Skin",
        "description": "Passive: Tahm Kench stores a percent of the damage he takes and heals based on it while out of combat.Active: Convert all stored damage into a temporary shield."
      },
      "r": {
        "name": "Devour",
        "description": "Tahm Kench devours a champion for a few seconds, dealing magic damage if they are an enemy, or shielding them if they are an ally."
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
      "Your most important function as a support is to keep fragile allies safe. Keep Devour's range and cooldown in mind and position accordingly!",
      "Consider carefully when to use Thick Skin's active. Sometimes shielding early to avoid further damage is good, but sometimes the healing is more beneficial.",
      "Contrapartida enemiga: When you see Tahm Kench use the shield from Thick Skin, remember that he just opted out of a good deal of healing. He will also not accumulate new gray health until Thick Skin comes off cooldown. Use this to your advantage!"
    ]
  },
  "Taliyah": {
    "championId": "Taliyah",
    "laneRole": "MID",
    "difficulty": "Medium",
    "stats": {
      "baseHp": 550,
      "baseArmor": 18,
      "baseMr": 28,
      "attackRange": 525,
      "resourceType": "Mana"
    },
    "abilities": {
      "passive": {
        "name": "Rock Surfing",
        "description": "Taliyah gains Move Speed near walls."
      },
      "q": {
        "name": "Threaded Volley",
        "description": "Taliyah throws a volley of rocks in a target direction, moving freely as she casts. This creates Worked Ground below her. If Taliyah casts Threaded Volley on Worked Ground, she consumes the ground to throw a stronger boulder that slows enemies."
      },
      "w": {
        "name": "Seismic Shove",
        "description": "Taliyah causes an area of ground to erupt and throws enemies within it in a direction of her choosing."
      },
      "e": {
        "name": "Unraveled Earth",
        "description": "Taliyah creates a slowing minefield. If enemies dash through it or are knocked through it, the mines explode and stun them."
      },
      "r": {
        "name": "Weaver's Wall",
        "description": "Taliyah creates a very long wall and then surfs it."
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
      "Try to throw enemies into Unraveled Earth using Seismic Shove.",
      "Remember, you don't always have to ride Weaver's Wall.",
      "Contrapartida enemiga: When Taliyah casts Unraveled Earth in the lane, be on the lookout for Seismic Shove. If she throws you into her minefield, the throws and stones will break your bones."
    ]
  },
  "Talon": {
    "championId": "Talon",
    "laneRole": "MID",
    "difficulty": "Hard",
    "stats": {
      "baseHp": 658,
      "baseArmor": 30,
      "baseMr": 36,
      "attackRange": 125,
      "resourceType": "Mana"
    },
    "abilities": {
      "passive": {
        "name": "Blade's End",
        "description": "Talon's spells Wound champions and large monsters, stacking up to 3 times. When Talon attacks a champion with 3 stacks of Wound, they bleed for heavy damage over time."
      },
      "q": {
        "name": "Noxian Diplomacy",
        "description": "Talon stabs the target unit. If they are within melee range, this attack deals critical damage. If they are outside melee range, Talon will leap at his target before stabbing them. Talon refunds some health and cooldown if this ability kills the target."
      },
      "w": {
        "name": "Rake",
        "description": "Talon sends out a volley of daggers that then return back to him, dealing physical damage every time it passes through an enemy. The returning blades deal bonus damage and slow units hit."
      },
      "e": {
        "name": "Assassin's Path",
        "description": "Talon vaults over any terrain or structure, up to a max distance. This ability has a low cooldown, but puts the used terrain on a long cooldown."
      },
      "r": {
        "name": "Shadow Assault",
        "description": "Talon disperses a ring of blades and becomes Invisible while gaining additional Move Speed. When Talon emerges from Invisibility, the blades converge on his location. Each time the blades move, Shadow Assault deals physical damage to enemies hit by at least one blade."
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
      "You can use Assassin's Path to get behind the enemy and set up for Noxian Diplomacy's melee attack.",
      "Shadow Assault is a powerful escape tool, but can also be offensively used to assault a group.",
      "Contrapartida enemiga: Talon's attacks are all physical damage. Build armor early to counter his burst damage."
    ]
  },
  "Taric": {
    "championId": "Taric",
    "laneRole": "SUPPORT",
    "difficulty": "Easy",
    "stats": {
      "baseHp": 645,
      "baseArmor": 40,
      "baseMr": 28,
      "attackRange": 150,
      "resourceType": "Mana"
    },
    "abilities": {
      "passive": {
        "name": "Bravado",
        "description": "Spellcasts empower Taric's next 2 basic attacks to deal bonus magic damage, reduce his spell cooldowns, and attack in quick succession."
      },
      "q": {
        "name": "Starlight's Touch",
        "description": "Heals nearby allied champions based on charges stored. Bravado-empowered attacks grant a charge of Starlight's Touch."
      },
      "w": {
        "name": "Bastion",
        "description": "Passively increase the Armor of Taric and any allied champion with Bastion.Actively shields an ally and grants them Bastion for as long as they remain near Taric. Taric's spells also cast off the ally with Bastion."
      },
      "e": {
        "name": "Dazzle",
        "description": "Taric readies a beam of starlight that, after a brief delay, deals magic damage and stuns enemies."
      },
      "r": {
        "name": "Cosmic Radiance",
        "description": "Pulses cosmic energy onto nearby allied champions after a delay, making them invulnerable for a short duration."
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
      "The cooldown reducing component of Bravado makes Cooldown Reduction items like Frozen Heart, Iceborn Gauntlet, and Spirit Visage exceptionally powerful on Taric.",
      "Using Starlight's Touch at lower charges makes its healing less Mana efficient, but can greatly increase Taric's sustained damage via Bravado.",
      "Contrapartida enemiga: Taric's ultimate, Cosmic Radiance, has a long delay before its effect. Try to quickly assess whether to disengage the fight or attempt to kill his allies before it goes off."
    ]
  },
  "Teemo": {
    "championId": "Teemo",
    "laneRole": "TOP",
    "difficulty": "Medium",
    "stats": {
      "baseHp": 615,
      "baseArmor": 24,
      "baseMr": 30,
      "attackRange": 500,
      "resourceType": "Mana"
    },
    "abilities": {
      "passive": {
        "name": "Guerrilla Warfare",
        "description": "If Teemo stands still and takes no actions for a short duration, he becomes Invisible indefinitely. If he's in brush, Teemo can enter and maintain his Invisibility while moving. After leaving Invisibility, Teemo gains the Element of Surprise, increasing his Attack Speed for a few seconds."
      },
      "q": {
        "name": "Blinding Dart",
        "description": "Obscures an enemy's vision with a powerful venom, dealing damage to the target unit and blinding it for the duration."
      },
      "w": {
        "name": "Move Quick",
        "description": "Teemo scampers around, passively increasing his Move Speed until he is struck by an enemy champion or turret. Teemo can sprint to gain bonus Move Speed that isn't stopped by being struck for a short time."
      },
      "e": {
        "name": "Toxic Shot",
        "description": "Each of Teemo's attacks will poison the target %i:OnHit% On-Hit, dealing damage on impact and each second after for 4 seconds."
      },
      "r": {
        "name": "Noxious Trap",
        "description": "Teemo throws an explosive poisonous trap using one of the mushrooms stored in his pack. If an enemy steps on the trap, it will release a poisonous cloud, slowing enemies and damaging them over time. If Teemo throws a mushroom onto another mushroom it will bounce, gaining additional range."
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
      "Teemo's mushrooms can be used to farm creep waves very effectively.",
      "Place your mushrooms at key locations on the map, such as by the Dragon or Baron Nashor, to reveal when your enemies might be attempting to kill them.",
      "Contrapartida enemiga: Teemo's Toxic Shot punishes players who get hit and back out, so stay at a safe range until you're ready to commit."
    ]
  },
  "Thresh": {
    "championId": "Thresh",
    "laneRole": "SUPPORT",
    "difficulty": "Hard",
    "stats": {
      "baseHp": 620,
      "baseArmor": 33,
      "baseMr": 30,
      "attackRange": 450,
      "resourceType": "Mana"
    },
    "abilities": {
      "passive": {
        "name": "Damnation",
        "description": "Thresh can harvest the souls of enemies that die near him, permanently granting him Armor and Ability Power."
      },
      "q": {
        "name": "Death Sentence",
        "description": "Thresh binds an enemy in chains and pulls them toward him. Activating this ability a second time pulls Thresh to the enemy."
      },
      "w": {
        "name": "Dark Passage",
        "description": "Thresh throws out a lantern that shields nearby allied Champions from damage. Allies can click the lantern to dash to Thresh."
      },
      "e": {
        "name": "Flay",
        "description": "Thresh's attacks wind up, dealing more damage the longer he waits between attacks. When activated, Thresh sweeps his chain, knocking all enemies hit in the direction of the blow."
      },
      "r": {
        "name": "The Box",
        "description": "A prison of walls that slow and deal damage if broken."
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
      "Communication is key when making use of Thresh's lantern. Let your teammates know how you like to use it.",
      "Death Sentence and Flay can be combined in either cast order for powerful combinations.",
      "Contrapartida enemiga: Thresh's Death Sentence has a long cast time. Watch for the cast to begin to take evasive actions."
    ]
  },
  "Tristana": {
    "championId": "Tristana",
    "laneRole": "BOT",
    "difficulty": "Medium",
    "stats": {
      "baseHp": 640,
      "baseArmor": 30,
      "baseMr": 33,
      "attackRange": 550,
      "resourceType": "Mana"
    },
    "abilities": {
      "passive": {
        "name": "Draw a Bead",
        "description": "Increases Tristana's Attack Range as she levels."
      },
      "q": {
        "name": "Rapid Fire",
        "description": "Tristana fires her weapon rapidly, increasing her Attack Speed for a short time."
      },
      "w": {
        "name": "Rocket Jump",
        "description": "Tristana fires at the ground to propel her to a distant location, dealing damage and slowing surrounding units for a brief period where she lands."
      },
      "e": {
        "name": "Explosive Charge",
        "description": "When Tristana kills a unit, her cannonballs burst into shrapnel, dealing damage to surrounding enemies. Can be activated to place a bomb on a target enemy that explodes after a short duration dealing damage to surrounding units."
      },
      "r": {
        "name": "Buster Shot",
        "description": "Tristana loads a massive cannonball into her weapon and fires it at an enemy unit. This deals Magic Damage and knocks the target back. If the target is carrying the Explosive Charge bomb, the bomb detonation radius is doubled."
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
      "Her massive gun allows Tristana to fire on targets at a great distance. Utilize this to prevent your enemies from ever laying a hand on you.",
      "Use Rocket Jump after you have stacked up your Explosive Charge on an enemy to finish them off with a burst of damage.",
      "Contrapartida enemiga: If you see Tristana activate Rapid Fire in a fight, stun her and try to back off until the spell dissipates."
    ]
  },
  "Trundle": {
    "championId": "Trundle",
    "laneRole": "TOP",
    "difficulty": "Medium",
    "stats": {
      "baseHp": 650,
      "baseArmor": 37,
      "baseMr": 32,
      "attackRange": 175,
      "resourceType": "Mana"
    },
    "abilities": {
      "passive": {
        "name": "King's Tribute",
        "description": "When an enemy unit dies near Trundle, he heals for a percent of its maximum Health."
      },
      "q": {
        "name": "Chomp",
        "description": "Trundle bites his opponent, dealing damage, briefly slowing and sapping some of their Attack Damage."
      },
      "w": {
        "name": "Frozen Domain",
        "description": "Trundle turns target location into his domain, gaining Attack Speed, Move Speed, and increased healing from all sources while on it."
      },
      "e": {
        "name": "Pillar of Ice",
        "description": "Trundle creates an ice pillar at target location, becoming impassable terrain and slowing all nearby enemy units."
      },
      "r": {
        "name": "Subjugate",
        "description": "Trundle immediately steals a percent of his target's Health, Armor and Magic Resistance. Over the next 4 seconds the amount of Health, Armor, and Magic Resistance stolen is doubled."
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
      "Trundle excels at fighting within his Frozen Domain. Try to draw enemies onto it.",
      "Use Subjugate to soften a powerful enemy tank or to create a target for your team to focus fire.",
      "Contrapartida enemiga: Trundle is very powerful at location-based combat. Try to draw him off of his Frozen Domain."
    ]
  },
  "Tryndamere": {
    "championId": "Tryndamere",
    "laneRole": "TOP",
    "difficulty": "Medium",
    "stats": {
      "baseHp": 696,
      "baseArmor": 33,
      "baseMr": 32,
      "attackRange": 175,
      "resourceType": "Fury"
    },
    "abilities": {
      "passive": {
        "name": "Battle Fury",
        "description": "Tryndamere gains Fury for each attack, critical strike, and killing blow he makes. Fury passively increases his Critical Strike Chance and can be consumed with his Bloodlust spell."
      },
      "q": {
        "name": "Bloodlust",
        "description": "Tryndamere thrives on the thrills of combat, increasing his Attack Damage as he is more and more wounded. He can cast Bloodlust to consume his Fury and heal himself."
      },
      "w": {
        "name": "Mocking Shout",
        "description": "Tryndamere lets out an insulting cry, decreasing surrounding champions' Attack Damage. Enemies with their backs turned to Tryndamere also have their Move Speed reduced."
      },
      "e": {
        "name": "Spinning Slash",
        "description": "Tryndamere slices toward a target unit, dealing damage to enemies in his path."
      },
      "r": {
        "name": "Undying Rage",
        "description": "Tryndamere's lust for battle becomes so strong that he is unable to die, no matter how wounded he becomes."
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
      "Delaying the activation of Undying Rage is a very effective way to make an enemy champion over-commit to trying to kill you.",
      "Bloodlust is an excellent way to heal Tryndamere. Try not to let it fade off before you activate it.",
      "Contrapartida enemiga: Try harassing Tryndamere early so he can't kill minions and heal with Bloodlust."
    ]
  },
  "TwistedFate": {
    "championId": "TwistedFate",
    "laneRole": "MID",
    "difficulty": "Extreme",
    "stats": {
      "baseHp": 604,
      "baseArmor": 24,
      "baseMr": 30,
      "attackRange": 525,
      "resourceType": "Mana"
    },
    "abilities": {
      "passive": {
        "name": "Loaded Dice",
        "description": "Upon killing a unit, Twisted Fate rolls his 'lucky' dice receiving 1 to 6 bonus gold."
      },
      "q": {
        "name": "Wild Cards",
        "description": "Twisted Fate throws three cards, dealing damage to each enemy unit they pass through."
      },
      "w": {
        "name": "Pick a Card",
        "description": "Twisted Fate chooses a magic card from his deck, and uses that for his next attack, causing bonus effects."
      },
      "e": {
        "name": "Stacked Deck",
        "description": "Every 4 attacks, Twisted Fate deals bonus damage. In addition, his Attack Speed is increased."
      },
      "r": {
        "name": "Destiny",
        "description": "Twisted Fate predicts the fortunes of his foes, revealing all enemy champions and enabling the use of Gate, which teleports Twisted Fate to any target location in 1.5 seconds."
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
      "Coordinate with your allies for the best time to use Destiny to ambush enemies.",
      "Stealth characters often escape a battle with very low hit points. Take advantage of Destiny's ability to reveal stealthed units to finish them off.",
      "Contrapartida enemiga: Focus on dodging Wild Cards early when your champion doesn't have the hit points to afford getting hit."
    ]
  },
  "Twitch": {
    "championId": "Twitch",
    "laneRole": "BOT",
    "difficulty": "Medium",
    "stats": {
      "baseHp": 630,
      "baseArmor": 27,
      "baseMr": 33,
      "attackRange": 550,
      "resourceType": "Mana"
    },
    "abilities": {
      "passive": {
        "name": "Deadly Venom",
        "description": "Twitch's basic attacks infect the target %i:OnHit% On-Hit, dealing true damage each second."
      },
      "q": {
        "name": "Ambush",
        "description": "Twitch becomes Camouflaged for a short duration and gains Move Speed. When leaving Camouflage, Twitch gains Attack Speed for a short duration.When an enemy champion with Deadly Venom dies, Ambush's cooldown is reset."
      },
      "w": {
        "name": "Venom Cask",
        "description": "Twitch hurls a cask of venom that explodes in an area, slowing targets and applying deadly venom to the target."
      },
      "e": {
        "name": "Contaminate",
        "description": "Twitch wreaks further havoc on poisoned enemies with a blast of his vile diseases."
      },
      "r": {
        "name": "Spray and Pray",
        "description": "Twitch unleashes the full power of his crossbow, shooting bolts over a great distance that pierce all enemies caught in their path."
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
      "Twitch's Attack Speed is among the highest in the game; try purchasing items with on-hit effects such as Black Cleaver or Wit's End.",
      "Contaminate has a large range; apply as many stacks of Deadly Venom as possible before using it.",
      "Contrapartida enemiga: Twitch is fragile. Work with teammates to focus on him when you're able to catch him out of Camouflage."
    ]
  },
  "Udyr": {
    "championId": "Udyr",
    "laneRole": "JUNGLE",
    "difficulty": "Hard",
    "stats": {
      "baseHp": 664,
      "baseArmor": 31,
      "baseMr": 32,
      "attackRange": 125,
      "resourceType": "Mana"
    },
    "abilities": {
      "passive": {
        "name": "Bridge Between",
        "description": "Udyr has four basic Abilities that swap between Stances and can Recast an Ability to renew it with Ultimate benefits. Additionally, after using an Ability, Udyr's next two Attacks gain Attack Speed."
      },
      "q": {
        "name": "Wilding Claw",
        "description": "Udyr gains attack speed and his next two attacks deal bonus physical damage. Recast: Gain even more attack speed, and the next two attacks call lightning to strike the target."
      },
      "w": {
        "name": "Iron Mantle",
        "description": "Udyr gains a shield and his next two attacks heal him. Recast: Gain an even bigger shield and heal based on max health over the next couple seconds."
      },
      "e": {
        "name": "Blazing Stampede",
        "description": "Udyr gains movement speed and his first attack against each target will Stun them. Recast: Gain even more movement speed and immunity to immobilizing effects for a couple seconds."
      },
      "r": {
        "name": "Wingborne Storm",
        "description": "Udyr surrounds himself in a glacial storm, damaging and slowing nearby enemies. Recast: Empower and unleash the storm, causing it to track enemies and deal additional damage."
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
      "Damage is applied to turtle shield post-mitigation. Therefore, buying defensive items can drastically increase your survivability.",
      "Udyr is one of the best junglers in the game. Taking advantage of this can give your team a large XP advantage and map control.",
      "Contrapartida enemiga: Udyr has limited ranged options, try to keep distance."
    ]
  },
  "Urgot": {
    "championId": "Urgot",
    "laneRole": "TOP",
    "difficulty": "Hard",
    "stats": {
      "baseHp": 655,
      "baseArmor": 36,
      "baseMr": 32,
      "attackRange": 350,
      "resourceType": "Mana"
    },
    "abilities": {
      "passive": {
        "name": "Echoing Flames",
        "description": "Urgot's basic attacks and Purge periodically trigger blasts of flame from his legs, dealing physical damage."
      },
      "q": {
        "name": "Corrosive Charge",
        "description": "Fires an explosive charge at the target location, dealing physical damage and slowing enemies caught in the explosion."
      },
      "w": {
        "name": "Purge",
        "description": "Urgot slows himself while he unloads his weapon on nearby enemies. Prioritizes enemy champions Urgot has recently struck with other abilities and triggers Echoing Flames."
      },
      "e": {
        "name": "Disdain",
        "description": "Urgot charges in a direction, shielding himself and trampling non-champion enemies. If he catches an enemy champion, he will stop and hurl them out of his way."
      },
      "r": {
        "name": "Fear Beyond Death",
        "description": "Urgot fires a chem-drill that impales the first enemy champion hit. If that champion falls below a health threshold, Urgot judges them weak and can execute them."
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
      "Pay attention to your individual leg's cooldowns, as they make for a signficiant portion of your damage",
      "Land Corrosive Charge or Disdain to lock on to target's with Purge - a great way to trigger multiple legs in rapid succession.",
      "Contrapartida enemiga: Urgot relies heavily on blasting opponents with his legs, which have their own cooldowns and only detonate when he attacks in the direction they are facing. Avoid getting hit by multiple."
    ]
  },
  "Varus": {
    "championId": "Varus",
    "laneRole": "BOT",
    "difficulty": "Easy",
    "stats": {
      "baseHp": 600,
      "baseArmor": 24,
      "baseMr": 33,
      "attackRange": 575,
      "resourceType": "Mana"
    },
    "abilities": {
      "passive": {
        "name": "Living Vengeance",
        "description": "On kill or assist, Varus temporarily gains Attack Damage and Ability Power. This bonus is larger if the enemy is a champion."
      },
      "q": {
        "name": "Piercing Arrow",
        "description": "Varus readies and then fires a powerful shot that gains extra range and damage the longer he spends preparing to fire."
      },
      "w": {
        "name": "Blighted Quiver",
        "description": "Passive: Varus' basic attacks deal bonus magic damage and apply Blight. Varus' other abilities detonate Blight, dealing magic damage based on the target's maximum Health. Active: Varus empowers his next Piercing Arrow."
      },
      "e": {
        "name": "Hail of Arrows",
        "description": "Varus fires a hail of arrows that deal physical damage and desecrate the ground. Desecrated ground slows enemies' Move Speed and reduces their self healing and regeneration."
      },
      "r": {
        "name": "Chain of Corruption",
        "description": "Varus flings out a damaging tendril of corruption that immobilizes the first enemy champion hit and then spreads towards nearby uninfected champions, immobilizing them too on contact."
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
      "An early point in Blighted Quiver helps harass enemy champions and get killing blows on minions.",
      "During short range fights it's sometimes best to fire Piercing Arrow quickly, rather than charging it to full power.",
      "Contrapartida enemiga: If you are affected by Blight, Varus' abilities will deal extra damage to you."
    ]
  },
  "Vayne": {
    "championId": "Vayne",
    "laneRole": "BOT",
    "difficulty": "Hard",
    "stats": {
      "baseHp": 580,
      "baseArmor": 23,
      "baseMr": 33,
      "attackRange": 550,
      "resourceType": "Mana"
    },
    "abilities": {
      "passive": {
        "name": "Night Hunter",
        "description": "Vayne ruthlessly hunts evil-doers, gaining Move Speed when moving toward nearby enemy champions."
      },
      "q": {
        "name": "Tumble",
        "description": "Vayne tumbles, maneuvering to carefully place her next shot. Her next attack deals bonus damage."
      },
      "w": {
        "name": "Silver Bolts",
        "description": "Vayne tips her bolts with a rare metal, toxic to evil things. The third consecutive attack or ability against the same target deals a percentage of the target's max health as bonus true damage."
      },
      "e": {
        "name": "Condemn",
        "description": "Vayne draws a heavy crossbow from her back, and fires a huge bolt at her target, knocking them back and dealing damage. If they collide with terrain, they are impaled, dealing bonus damage and stunning them."
      },
      "r": {
        "name": "Final Hour",
        "description": "Readying herself for an epic confrontation, Vayne gains increased Attack Damage, Invisibility during Tumble, reduced Tumble cooldown, and more bonus Move Speed from Night Hunter"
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
      "Tumble has many uses, but it cannot pass over walls.",
      "Condemn can be used to both pin targets to walls to ensure a kill, or to escape a pursuer.",
      "Contrapartida enemiga: Vayne is fragile - turn the pressure up on her and she will be forced to play cautiously."
    ]
  },
  "Veigar": {
    "championId": "Veigar",
    "laneRole": "MID",
    "difficulty": "Hard",
    "stats": {
      "baseHp": 580,
      "baseArmor": 18,
      "baseMr": 32,
      "attackRange": 550,
      "resourceType": "Mana"
    },
    "abilities": {
      "passive": {
        "name": "Phenomenal Evil Power",
        "description": "Veigar is the greatest Evil to ever strike at the hearts of Runeterra - and he's only getting bigger! Striking an enemy Champion with a spell or scoring a takedown grants Veigar permanently increased Ability Power."
      },
      "q": {
        "name": "Baleful Strike",
        "description": "Veigar unleashes a bolt of dark energy that deals magic damage to the first two enemies hit. Units killed by this bolt grant Veigar some ability power permanently."
      },
      "w": {
        "name": "Dark Matter",
        "description": "Veigar calls a great mass of dark matter to fall from the sky to the target location, dealing magic damage when it lands. Stacks of Phenomenal Evil reduce Dark Matter's cooldown."
      },
      "e": {
        "name": "Event Horizon",
        "description": "Veigar twists the edges of space, creating a cage that Stuns enemies that pass through."
      },
      "r": {
        "name": "Primordial Burst",
        "description": "Blasts target enemy champion, dealing a large amount of magic damage, increasing based on the target's missing health."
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
      "Use Event Horizon to increase your chances of landing Dark Matter.",
      "Veigar is extremely Mana and Cooldown Reduction dependent. Try buying items with these stats in order to increase the effectiveness of your passive and Baleful Strike.",
      "Contrapartida enemiga: Dark Matter deals very high damage, but it can be avoided. Pay attention to the sound and visual indicator to be aware of when and where the spell will land."
    ]
  },
  "Velkoz": {
    "championId": "Velkoz",
    "laneRole": "MID",
    "difficulty": "Hard",
    "stats": {
      "baseHp": 590,
      "baseArmor": 22,
      "baseMr": 30,
      "attackRange": 525,
      "resourceType": "Mana"
    },
    "abilities": {
      "passive": {
        "name": "Organic Deconstruction",
        "description": "Vel'Koz's abilities apply Organic Deconstruction to enemies on hit. If 3 stacks are accumulated, the enemy will take a burst of true damage."
      },
      "q": {
        "name": "Plasma Fission",
        "description": "Vel'Koz shoots a bolt of plasma that splits in two on reactivation or upon hitting an enemy. The bolt slows and damages on hit."
      },
      "w": {
        "name": "Void Rift",
        "description": "Vel'Koz opens a rift to the void that deals an initial burst of damage, then explodes for a second burst of damage after a delay."
      },
      "e": {
        "name": "Tectonic Disruption",
        "description": "Vel'Koz causes an area to explode, knocking up enemies, and knocking close enemies slightly away."
      },
      "r": {
        "name": "Life Form Disintegration Ray",
        "description": "Vel'Koz unleashes a channelled beam that follows the cursor for 2.5 seconds that deals magic damage. Organic Deconstruction Researches enemy champions causing them to take true damage instead."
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
      "When laning, use Void Rift to kill minions while building stacks of Organic Deconstruction on your opponent. You can then follow up with your other abilities.",
      "Shooting Plasma Fission diagonally and splitting at maximum range allows you to hit opponents that are out of the range of the initial missile, but is more challenging to pull off.",
      "Contrapartida enemiga: Vel'Koz is very dangerous if left alone in a fight. Try to focus him down early."
    ]
  },
  "Vex": {
    "championId": "Vex",
    "laneRole": "MID",
    "difficulty": "Easy",
    "stats": {
      "baseHp": 590,
      "baseArmor": 23,
      "baseMr": 28,
      "attackRange": 550,
      "resourceType": "Mana"
    },
    "abilities": {
      "passive": {
        "name": "Doom 'n Gloom",
        "description": "Vex periodically becomes empowered, causing her next basic Ability to fear enemies and interrupt dashes. Whenever a nearby enemy dashes, Vex applies a mark that can be consumed for bonus damage that also reduces the cooldown of her empowered state."
      },
      "q": {
        "name": "Mistral Bolt",
        "description": "Launch a damaging missile that accelerates mid-flight."
      },
      "w": {
        "name": "Personal Space",
        "description": "Gain a shield and damage nearby enemies."
      },
      "e": {
        "name": "Looming Darkness",
        "description": "Summon a damaging and slowing zone that applies Gloom to enemies."
      },
      "r": {
        "name": "Shadow Surge",
        "description": "Fire a missile that marks an enemy champion. Recast to dash to them and deal damage."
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
      "Optimiza las cadenas de habilidades de Vex aprovechando su ventaja posicional en MID.",
      "Sincroniza tus ventanas de enfriamiento antes de forzar escaramuzas en el r\u00edo o carriles laterales."
    ]
  },
  "Vi": {
    "championId": "Vi",
    "laneRole": "JUNGLE",
    "difficulty": "Medium",
    "stats": {
      "baseHp": 655,
      "baseArmor": 30,
      "baseMr": 32,
      "attackRange": 125,
      "resourceType": "Mana"
    },
    "abilities": {
      "passive": {
        "name": "Blast Shield",
        "description": "Vi charges a shield over time. The shield can be activated by hitting an enemy with an ability."
      },
      "q": {
        "name": "Vault Breaker",
        "description": "Vi charges her gauntlets and unleashes a vault shattering punch, carrying her forward. Enemies she hits are knocked back and receive a stack of Denting Blows."
      },
      "w": {
        "name": "Denting Blows",
        "description": "Vi's punches break her opponent's Armor, dealing bonus damage and granting her Attack Speed."
      },
      "e": {
        "name": "Relentless Force",
        "description": "Vi's next attack blasts through her target, dealing damage to enemies behind it."
      },
      "r": {
        "name": "Cease and Desist",
        "description": "Vi runs down an enemy, knocking aside anyone in the way. When she reaches her target she knocks it into the air, jumps after it, and slams it back into the ground."
      }
    },
    "synergizesWith": [
      "JarvanIV",
      "Sejuani",
      "Galio"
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
      "A fully charged Vault Breaker will deal double damage. It's great for catching and finishing off fleeing enemies.",
      "Relentless Force does full damage to anyone caught in the shockwave. Use it on minions in lane to hit enemies hiding behind them.",
      "Contrapartida enemiga: A fully charged Vault breaker deals double damage. If you see Vi start to charge you should back off or try to dodge it."
    ]
  },
  "Viego": {
    "championId": "Viego",
    "laneRole": "JUNGLE",
    "difficulty": "Medium",
    "stats": {
      "baseHp": 630,
      "baseArmor": 34,
      "baseMr": 32,
      "attackRange": 200,
      "resourceType": "None"
    },
    "abilities": {
      "passive": {
        "name": "Sovereign's Domination",
        "description": "Enemies who fall before Viego become wraiths. By attacking a wraith, Viego temporarily seizes control of the dead enemy's body, healing for a percentage of his target's max health and gaining access to their basic abilities and items. He replaces their Ultimate with a free cast of his own."
      },
      "q": {
        "name": "Blade of the Ruined King",
        "description": "Viego's spectral blade passively deals bonus percent current Health damage On-Hit and strikes twice vs. enemies he recently hit with an Ability, stealing Health.Viego can activate this Ability to thrust his zweihander forward, impaling enemies in front of him."
      },
      "w": {
        "name": "Spectral Maw",
        "description": "Viego charges up before dashing forward, releasing a ball of concentrated Black Mist that stuns the first enemy hit."
      },
      "e": {
        "name": "Harrowed Path",
        "description": "Viego commands the Black Mist to haunt and surround a piece of terrain. Viego can hide in the Mist as a wraith, gaining camouflage, Move Speed, and Attack Speed."
      },
      "r": {
        "name": "Heartbreaker",
        "description": "Viego teleports to a nearby location and executes an enemy champion on arrival, piercing their heart and causing a destructive shockwave around them that knocks away their allies."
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
      "Optimiza las cadenas de habilidades de Viego aprovechando su ventaja posicional en JUNGLE.",
      "Sincroniza tus ventanas de enfriamiento antes de forzar escaramuzas en el r\u00edo o carriles laterales."
    ]
  },
  "Viktor": {
    "championId": "Viktor",
    "laneRole": "MID",
    "difficulty": "Extreme",
    "stats": {
      "baseHp": 600,
      "baseArmor": 23,
      "baseMr": 30,
      "attackRange": 525,
      "resourceType": "Mana"
    },
    "abilities": {
      "passive": {
        "name": "Glorious Evolution",
        "description": "Viktor gains Hex Fragments whenever he kills an enemy. With every 100 Hex Fragments he obtains, Viktor permanently augments an active ability. After upgrading all of his basic abilities, he can gather 100 Hex Fragments to augment his ultimate ability."
      },
      "q": {
        "name": "Siphon Power",
        "description": "Viktor blasts an enemy unit with magic damage, which grants him a shield and empowers his next basic attack.Augment: Siphon Power's shield is increased by 60% and Viktor gains bonus move speed after casting the Ability."
      },
      "w": {
        "name": "Gravity Field",
        "description": "Viktor conjures a heavy gravitational field that slows enemies caught within its radius. Enemies who stay in the field for too long become stunned.Augment: Viktor's spells apply a slow to enemies."
      },
      "e": {
        "name": "Hextech Ray",
        "description": "Viktor uses his biomechanical arm to fire a Hextech Ray that cuts across the field in a line, dealing damage to all enemies in its path.Augment: An explosion follows in the Hextech Ray's wake, dealing magic damage."
      },
      "r": {
        "name": "Arcane Storm",
        "description": "Viktor conjures an Arcane Storm on the field, dealing magic damage and interrupting enemy channels. The storm periodically does magic damage to all nearby enemies and can be redirected by Viktor.Augment: The Arcane Storm moves 25% faster, and whenever champions die after taking damage from it, the storm grows and increases in its duration."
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
      "Hextech Ray is a powerful poke and a strong area of denial tool. Use it in combination with Gravity Field to control your enemy's position.",
      "Make sure you choose the right augment at the right time.",
      "Contrapartida enemiga: Be careful about how close you let Viktor get to you. Viktor's control of the battlefield increases with his proximity to his opponent."
    ]
  },
  "Vladimir": {
    "championId": "Vladimir",
    "laneRole": "MID",
    "difficulty": "Hard",
    "stats": {
      "baseHp": 600,
      "baseArmor": 24,
      "baseMr": 30,
      "attackRange": 450,
      "resourceType": "Health"
    },
    "abilities": {
      "passive": {
        "name": "Crimson Pact",
        "description": "Every 30 points of bonus Health gives Vladimir 1 Ability Power and every 1 point of Ability Power gives Vladimir 1.6 bonus Health (does not stack with itself)."
      },
      "q": {
        "name": "Transfusion",
        "description": "Vladimir steals life from the target enemy. When Vladimir's resource is full, Transfusion will benefit from massively increased damage and healing for a brief time."
      },
      "w": {
        "name": "Sanguine Pool",
        "description": "Vladimir sinks into a pool of blood, becoming untargetable for 2 seconds. Additionally, enemies on the pool are slowed and Vladimir siphons life from them."
      },
      "e": {
        "name": "Tides of Blood",
        "description": "Vladimir pays his own health to charge up a reservoir of blood which, when released, deals damage in the area around him but can be blocked by enemy units."
      },
      "r": {
        "name": "Hemoplague",
        "description": "Vladimir infects an area with a virulent plague. Affected enemies take increased damage for the duration. After a few seconds, Hemoplague deals magic damage to infected enemies and heals Vladimir for each enemy Champion hit."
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
      "Transfusion instantly deals damage to the enemy before healing Vladimir, making it one of the best last hitting tools in the game.",
      "Cast Hemoplague where it will afflict the most units.",
      "Contrapartida enemiga: Try to take Vladimir down before Hemoplague detonates, as it will heal him for each afflicted enemy Champion."
    ]
  },
  "Volibear": {
    "championId": "Volibear",
    "laneRole": "TOP",
    "difficulty": "Easy",
    "stats": {
      "baseHp": 650,
      "baseArmor": 35,
      "baseMr": 32,
      "attackRange": 150,
      "resourceType": "Mana"
    },
    "abilities": {
      "passive": {
        "name": "The Relentless Storm",
        "description": "Volibear's Attacks and abilities grant Attack Speed, and eventually cause his Attacks to deal bonus magic damage to nearby enemies."
      },
      "q": {
        "name": "Thundering Smash",
        "description": "Volibear gains speed towards enemies, Stunning and damaging the first one he Attacks."
      },
      "w": {
        "name": "Frenzied Maul",
        "description": "Volibear damages an enemy, applying on-hit effects and marking them. Casting this ability again on the same target deals bonus damage and Heals Volibear."
      },
      "e": {
        "name": "Sky Splitter",
        "description": "Volibear summons a lightning bolt at a location, dealing damage and Slowing enemies while granting Volibear a Shield if he's inside the blast radius."
      },
      "r": {
        "name": "Stormbringer",
        "description": "Volibear leaps to a target location, Slowing and damaging enemies beneath him while gaining bonus Health. Enemy towers near his landing location become temporarily disabled."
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
      "Optimiza las cadenas de habilidades de Volibear aprovechando su ventaja posicional en TOP.",
      "Sincroniza tus ventanas de enfriamiento antes de forzar escaramuzas en el r\u00edo o carriles laterales."
    ]
  },
  "Warwick": {
    "championId": "Warwick",
    "laneRole": "TOP",
    "difficulty": "Easy",
    "stats": {
      "baseHp": 620,
      "baseArmor": 33,
      "baseMr": 32,
      "attackRange": 125,
      "resourceType": "Mana"
    },
    "abilities": {
      "passive": {
        "name": "Eternal Hunger",
        "description": "Warwick's basic attacks deal bonus magic damage. If Warwick is below 50% health, he heals the same amount. If Warwick is below 25% health, this healing triples."
      },
      "q": {
        "name": "Jaws of the Beast",
        "description": "Warwick lunges forward and bites his target, dealing damage based on their maximum health and healing for damage dealt."
      },
      "w": {
        "name": "Blood Hunt",
        "description": "Warwick senses enemies below 50% health, gaining Move Speed toward and attack speed against them. When they fall below 25% health, he frenzies and these bonuses triple."
      },
      "e": {
        "name": "Primal Howl",
        "description": "Warwick gains damage reduction for 2.5 seconds. At the end, or if re-activated, he howls, causing nearby enemies to flee for 1 second."
      },
      "r": {
        "name": "Infinite Duress",
        "description": "Warwick leaps in a direction (scaling with his bonus Move Speed), suppressing the first champion he collides with for 1.5 seconds."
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
      "Follow your Blood Hunt trails to low health enemy champions.",
      "Infinite Duress (R)'s distance scales with any Move Speed you gain, even from ally buffs and summoner spells.",
      "Contrapartida enemiga: Warwick's attacks heal him at low health. Save your disables to finish him off."
    ]
  },
  "Xayah": {
    "championId": "Xayah",
    "laneRole": "BOT",
    "difficulty": "Medium",
    "stats": {
      "baseHp": 630,
      "baseArmor": 25,
      "baseMr": 33,
      "attackRange": 525,
      "resourceType": "Mana"
    },
    "abilities": {
      "passive": {
        "name": "Clean Cuts",
        "description": "After using an ability, Xayah's next basic attacks will hit all targets along their path and leave a Feather."
      },
      "q": {
        "name": "Double Daggers",
        "description": "Xayah throws two damaging daggers that also drop Feathers she can recall."
      },
      "w": {
        "name": "Deadly Plumage",
        "description": "Xayah creates a storm of blades that increase her Attack Speed and damage while also granting her Move Speed if she attacks a champion."
      },
      "e": {
        "name": "Bladecaller",
        "description": "Xayah calls back all her dropped Feathers dealing damage and rooting enemies."
      },
      "r": {
        "name": "Featherstorm",
        "description": "Xayah leaps into the air becoming untargetable and throwing out a fan of daggers, dropping Feathers she can recall."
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
      "Xayah's attacks and abilities leave Feathers on the ground that she can later recall for massive area damage and control.",
      "Xayah can use Featherstorm to dodge almost any ability while also creating a ton of Feathers. Try to utilize the offensive and defensive aspects of this ability.",
      "Contrapartida enemiga: Xayah's Bladecaller will only root targets hit by 3 or more returning Feathers."
    ]
  },
  "Xerath": {
    "championId": "Xerath",
    "laneRole": "MID",
    "difficulty": "Hard",
    "stats": {
      "baseHp": 575,
      "baseArmor": 22,
      "baseMr": 30,
      "attackRange": 525,
      "resourceType": "Mana"
    },
    "abilities": {
      "passive": {
        "name": "Mana Surge",
        "description": "Xerath's basic attacks periodically restore Mana. Whenever Xerath kills a unit, this cooldown is reduced."
      },
      "q": {
        "name": "Arcanopulse",
        "description": "Fires a long-range beam of energy, dealing magic damage to all targets hit."
      },
      "w": {
        "name": "Eye of Destruction",
        "description": "Calls down a barrage of arcane energy, slowing and dealing magic damage to all enemies in an area. Targets in the middle receive additional damage and a stronger slow."
      },
      "e": {
        "name": "Shocking Orb",
        "description": "Deals magic damage to an enemy and stuns them."
      },
      "r": {
        "name": "Rite of the Arcane",
        "description": "Xerath immobilizes himself and gains numerous long-range barrages."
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
      "It's easier to land Arcanopulse on an enemy when they're moving toward or away from you, rather than side to side.",
      "Eye of Destruction will make landing Arcanopulse easier as the target will be slowed.",
      "Contrapartida enemiga: Xerath's range can be intimidating, but most champions who close distance with him can trade favorably."
    ]
  },
  "XinZhao": {
    "championId": "XinZhao",
    "laneRole": "JUNGLE",
    "difficulty": "Easy",
    "stats": {
      "baseHp": 620,
      "baseArmor": 35,
      "baseMr": 32,
      "attackRange": 175,
      "resourceType": "Mana"
    },
    "abilities": {
      "passive": {
        "name": "Determination",
        "description": "Every third attack deals bonus damage and heals Xin Zhao."
      },
      "q": {
        "name": "Three Talon Strike",
        "description": "Xin Zhao's next 3 standard attacks deal increased damage with the third attack knocking an opponent into the air."
      },
      "w": {
        "name": "Wind Becomes Lightning",
        "description": "Xin Zhao slashes in front of himself with his spear, then thrusts it forward, slowing affected enemies and marking them as Challenged."
      },
      "e": {
        "name": "Audacious Charge",
        "description": "Xin Zhao charges to an enemy, gaining increased Attack Speed and dealing damage to all enemies in the area, slowing them briefly. This Ability gains increased range against Challenged targets."
      },
      "r": {
        "name": "Crescent Guard",
        "description": "Xin Zhao passively challenges an enemy he damaged recently. When activated, Xin Zhao deals damage to nearby enemies based on their current Health and knocks non-challenged targets back, becoming impervious to damage dealt by champions outside of the circle created."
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
      "Xin Zhao is a great initiator to combat. Lead the front to start a fight and use your ultimate to do the most damage possible.",
      "Try to position yourself so your ultimate's knockback is most effective.",
      "Contrapartida enemiga: Xin Zhao is a powerful initiator with both his charge and ultimate dealing damage to all units around him. Try having your team stay spread out until he's used his ultimate."
    ]
  },
  "Yasuo": {
    "championId": "Yasuo",
    "laneRole": "MID",
    "difficulty": "Extreme",
    "stats": {
      "baseHp": 590,
      "baseArmor": 32,
      "baseMr": 32,
      "attackRange": 175,
      "resourceType": "None"
    },
    "abilities": {
      "passive": {
        "name": "Way of the Wanderer",
        "description": "Yasuo's Critical Strike Chance is increased. Additionally, Yasuo builds toward a shield whenever he is moving. The shield triggers when he takes damage from a champion or monster."
      },
      "q": {
        "name": "Steel Tempest",
        "description": "Thrusts forward, damaging all enemies in a line.On hit, grants a stack of Gathering Storm for a few seconds. At 2 stacks, Steel Tempest fires a whirlwind that knocks Airborne.Steel Tempest is treated as a basic attack and scales with all the same things."
      },
      "w": {
        "name": "Wind Wall",
        "description": "Creates a moving wall that blocks all enemy projectiles for 4 seconds."
      },
      "e": {
        "name": "Sweeping Blade",
        "description": "Dashes through target enemy, dealing magic damage. Each cast increases subsequent dash's damage, up to a max amount.Cannot be re-cast on the same enemy for a few seconds.If Steel Tempest is cast while dashing, it will strike as a circle."
      },
      "r": {
        "name": "Last Breath",
        "description": "Blinks to an Airborne enemy champion, dealing physical damage and holding all Airborne enemies in the area in the air. Grants maximum Flow but resets all stacks of Gathering Storm.For a moderate time afterwards, Yasuo's critical strikes gain significant Bonus Armor Penetration."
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
      "Dash through a minion to have Sweeping Blade available to chase your opponent should they flee; Dash directly to your opponent to preserve a minion as your escape route.",
      "At level 18, Yasuo's Steel Tempest reaches its Attack Speed cap with 55% Attack Speed from items.",
      "Contrapartida enemiga: Steel Tempest is very narrow. Dodge laterally if possible."
    ]
  },
  "Yone": {
    "championId": "Yone",
    "laneRole": "MID",
    "difficulty": "Hard",
    "stats": {
      "baseHp": 620,
      "baseArmor": 33,
      "baseMr": 32,
      "attackRange": 175,
      "resourceType": "None"
    },
    "abilities": {
      "passive": {
        "name": "Way of the Hunter",
        "description": "Yone deals magic damage with every second Attack. In addition, his critical strike chance is increased."
      },
      "q": {
        "name": "Mortal Steel",
        "description": "Thrusts forward, damaging all enemies in a line.On hit, grants a stack of Gathering Storm for a few seconds. At 2 stacks, Mortal Steel dashes Yone forward with a gust of wind knocking enemies Airborne."
      },
      "w": {
        "name": "Spirit Cleave",
        "description": "Cleaves forward, damaging all enemies in a cone. Grants a shield to Yone, the value is increased by the number of champions hit by the swipe.Spirit Cleave's cooldown and cast time scale with attack speed."
      },
      "e": {
        "name": "Soul Unbound",
        "description": "Yone's spirit leaves his body behind, gaining Move Speed. When this ability ends, Yone's spirit is forced back to his body and he repeats a portion of the damage he dealt as a spirit."
      },
      "r": {
        "name": "Fate Sealed",
        "description": "Yone blinks behind the last champion in a line with a slash so powerful it pulls all enemies hit towards him."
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
      "Optimiza las cadenas de habilidades de Yone aprovechando su ventaja posicional en MID.",
      "Sincroniza tus ventanas de enfriamiento antes de forzar escaramuzas en el r\u00edo o carriles laterales."
    ]
  },
  "Yorick": {
    "championId": "Yorick",
    "laneRole": "TOP",
    "difficulty": "Medium",
    "stats": {
      "baseHp": 650,
      "baseArmor": 36,
      "baseMr": 32,
      "attackRange": 175,
      "resourceType": "Mana"
    },
    "abilities": {
      "passive": {
        "name": "Shepherd of Souls",
        "description": "The Cursed Horde: Yorick can summon Mist Walkers to swarm and attack nearby enemies."
      },
      "q": {
        "name": "Last Rites",
        "description": "Yorick deals bonus damage on his next attack and heals himself. If the target is a champion or large monster or if the target dies, a grave will be dug."
      },
      "w": {
        "name": "Dark Procession",
        "description": "Yorick summons a destructible wall at target location that will block enemy movement."
      },
      "e": {
        "name": "Mourning Mist",
        "description": "Yorick throws a globule of Black Mist that reduces armor, damages, slows and marks enemies. Summoned units gain move speed when moving towards marked targets."
      },
      "r": {
        "name": "Eulogy of the Isles",
        "description": "Yorick summons the Maiden of the Mist that causes Yorick's attacks against the Maiden's target to deal bonus damage. The Maiden will also automatically raise Walkers from dead enemies."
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
      "You do not need to cast Awakening to regain the ability to cast Last Rites.",
      "The Maiden will attempt to assist you in a fight, so choose your targets well.",
      "Contrapartida enemiga: You can cast Smite on Mist Walkers and the Maiden of the Mist to damage or kill them."
    ]
  },
  "Yunara": {
    "championId": "Yunara",
    "laneRole": "BOT",
    "difficulty": "Medium",
    "stats": {
      "baseHp": 590,
      "baseArmor": 25,
      "baseMr": 33,
      "attackRange": 575,
      "resourceType": "Mana"
    },
    "abilities": {
      "passive": {
        "name": "Vow of the First Lands",
        "description": "Yunara's Critical Strikes deal bonus magic damage."
      },
      "q": {
        "name": "Cultivation of Spirit",
        "description": "Yunara gains Attack Speed, bonus damage On-Hit, and her Attacks spread to nearby enemies."
      },
      "w": {
        "name": "Arc of Judgment | Arc of Ruin",
        "description": "Yunara fires a spinning prayer bead that deals damage and slows enemies. While in her Transcendent State she instead fires off a laser that deals damage and slows enemies."
      },
      "e": {
        "name": "Kanmei's Steps | Untouchable Shadow",
        "description": "Yunara gains Move Speed and becomes Ghosted. While in her Transcendent State she instead dashes in a direction."
      },
      "r": {
        "name": "Transcend One's Self",
        "description": "Yunara enters a Transcendent State that upgrades her basic Abilities."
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
      "Optimiza las cadenas de habilidades de Yunara aprovechando su ventaja posicional en BOT.",
      "Sincroniza tus ventanas de enfriamiento antes de forzar escaramuzas en el r\u00edo o carriles laterales."
    ]
  },
  "Yuumi": {
    "championId": "Yuumi",
    "laneRole": "SUPPORT",
    "difficulty": "Easy",
    "stats": {
      "baseHp": 500,
      "baseArmor": 25,
      "baseMr": 25,
      "attackRange": 425,
      "resourceType": "Mana"
    },
    "abilities": {
      "passive": {
        "name": "Feline Friendship",
        "description": "Periodically, when Yuumi strikes a champion with an attack or ability, she restores health to herself and the next ally she Attaches to.While Attached, Yuumi generates a special bond with her allies. The ally with the strongest bond enhances Yuumi's abilities while she is Attached to them."
      },
      "q": {
        "name": "Prowling Projectile",
        "description": "Yuumi fires a missile, dealing damage and slowing first target hit. It deals bonus damage and an enchanced slow if it takes at least 1.35 seconds to get to its target. While on her Best Friend, the slow is always enhanced and grants bonus On-Hit damage to her ally.While Attached, the missile can be controlled with your cursor for a brief period."
      },
      "w": {
        "name": "You and Me!",
        "description": "Yuumi dashes to a target ally, becoming untargetable from everything except turrets. While on her Best Friend, she gains Heal & Shield Power and grants her Ally On-Hit healing."
      },
      "e": {
        "name": "Zoomies",
        "description": "Shields Yuumi and boosts Move Speed and Attack Speed. If she's attached, she passes it to her ally instead."
      },
      "r": {
        "name": "Final Chapter",
        "description": "Yuumi channels five waves that damage enemies and heal allies. Yuumi can move, attach, and cast Zoomies! while channeling. While on her Best Friend, this spell also follows her mouse."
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
      "Optimiza las cadenas de habilidades de Yuumi aprovechando su ventaja posicional en SUPPORT.",
      "Sincroniza tus ventanas de enfriamiento antes de forzar escaramuzas en el r\u00edo o carriles laterales."
    ]
  },
  "Zaahen": {
    "championId": "Zaahen",
    "laneRole": "TOP",
    "difficulty": "Easy",
    "stats": {
      "baseHp": 640,
      "baseArmor": 36,
      "baseMr": 32,
      "attackRange": 175,
      "resourceType": "Mana"
    },
    "abilities": {
      "passive": {
        "name": "Cultivation of War",
        "description": "Zaahen's attacks and abilities against enemy champions grant him stacks of Determination, gaining bonus Attack Damage per stack. When filled with Determination, Zaahen gains increased Attack Damage and can revive."
      },
      "q": {
        "name": "The Darkin Glaive",
        "description": "Zaahen slashes twice on his next attack, dealing bonus damage and healing himself. Zaahen can recast this ability to have his next attack deal bonus damage and knock up his target."
      },
      "w": {
        "name": "Dreaded Return",
        "description": "Zaahen stabs in a direction, damaging enemies hit, then pulls them toward him."
      },
      "e": {
        "name": "Aureate Rush",
        "description": "Zaahen dashes to a location and slices around himself."
      },
      "r": {
        "name": "Grim Deliverance",
        "description": "Zaahen rises then stabs downward, damaging enemies and healing for a portion of the damage dealt."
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
      "Optimiza las cadenas de habilidades de Zaahen aprovechando su ventaja posicional en TOP.",
      "Sincroniza tus ventanas de enfriamiento antes de forzar escaramuzas en el r\u00edo o carriles laterales."
    ]
  },
  "Zac": {
    "championId": "Zac",
    "laneRole": "JUNGLE",
    "difficulty": "Hard",
    "stats": {
      "baseHp": 685,
      "baseArmor": 33,
      "baseMr": 32,
      "attackRange": 175,
      "resourceType": "None"
    },
    "abilities": {
      "passive": {
        "name": "Cell Division",
        "description": "Each time Zac hits an enemy with an ability, he sheds a chunk of himself that can be reabsorbed to restore Health. Upon taking fatal damage, Zac splits into 4 bloblets that attempt to recombine. If any bloblets remain, he will revive with an amount of Health depending on the Health of the surviving bloblets. Each bloblet has a percentage of Zac's maximum Health, Armor and Magic Resistance. This ability has a 5 minute cooldown."
      },
      "q": {
        "name": "Stretching Strikes",
        "description": "Zac stretches an arm, grabbing an enemy. Attacking a different enemy will cause him to throw both targets towards each other."
      },
      "w": {
        "name": "Unstable Matter",
        "description": "Zac explodes outward towards nearby enemies, dealing a percentage of their maximum health as magic damage."
      },
      "e": {
        "name": "Elastic Slingshot",
        "description": "Zac attaches his arms to the ground and stretches back, launching himself forward."
      },
      "r": {
        "name": "Let's Bounce!",
        "description": "Zac bounces four times, knocking up enemies hit and slowing them."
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
      "Picking up goo chunks is very important to staying alive.",
      "When Cell Division is ready, try to die in a position that makes it difficult for the enemy team to kill your bloblets.",
      "Contrapartida enemiga: Zac heals from the goo that separates from him. You can crush the goo pieces by stepping on them."
    ]
  },
  "Zed": {
    "championId": "Zed",
    "laneRole": "MID",
    "difficulty": "Hard",
    "stats": {
      "baseHp": 654,
      "baseArmor": 32,
      "baseMr": 29,
      "attackRange": 125,
      "resourceType": "Energy"
    },
    "abilities": {
      "passive": {
        "name": "Contempt for the Weak",
        "description": "Zed's basic attacks against low health targets deals bonus Magic Damage. This effect can only occur once every few seconds against the same enemy champion."
      },
      "q": {
        "name": "Razor Shuriken",
        "description": "Zed and his shadows throw their shurikens.Each shuriken deals damage to every enemy hit."
      },
      "w": {
        "name": "Living Shadow",
        "description": "Passive: Zed gains energy whenever he and his shadows strike an enemy with the same ability. Energy can only be gained once per cast ability.Active: Zed's shadow dashes forward, remaining in place for a few seconds. Reactivating Living Shadow will cause Zed to switch positions with this shadow."
      },
      "e": {
        "name": "Shadow Slash",
        "description": "Zed and his Shadows slash, dealing damage to nearby enemies. Enemies hit by a Shadow's slash are slowed."
      },
      "r": {
        "name": "Death Mark",
        "description": "Zed becomes untargetable and dashes to an enemy champion, marking them. After 3 seconds the mark triggers, repeating a portion of all the damage Zed dealt to the target while they were marked."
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
      "Saving energy and spell cooldowns until you use your ultimate will maximize Death Mark's damage.",
      "Quickly double tapping Living Shadow will teleport Zed to his shadow immediately for rapid escapes.",
      "Contrapartida enemiga: Zed receives bonus effect from Attack Damage items he purchases, so Armor is super effective against him."
    ]
  },
  "Zeri": {
    "championId": "Zeri",
    "laneRole": "BOT",
    "difficulty": "Medium",
    "stats": {
      "baseHp": 600,
      "baseArmor": 24,
      "baseMr": 33,
      "attackRange": 550,
      "resourceType": "Mana"
    },
    "abilities": {
      "passive": {
        "name": "Living Battery",
        "description": "Zeri's Attacks deal magic damage and are treated as Abilities. Moving and casting Burst Fire stores up energy in Zeri's Sparkpack. When fully charged her next Attack deals bonus damage."
      },
      "q": {
        "name": "Burst Fire",
        "description": "Burst Fire shoots a burst of 7 rounds that deal attack damage to the first enemy hit. This Ability is treated as an Attack."
      },
      "w": {
        "name": "Ultrashock Laser",
        "description": "Zeri fires an electric pulse that slows and damages the first enemy hit. If the pulse hits a wall it expands into a long range laser."
      },
      "e": {
        "name": "Spark Surge",
        "description": "Zeri dashes a short distance and energizes Burst Fire to pierce through enemies. She will vault and grind over any terrain she touches."
      },
      "r": {
        "name": "Lightning Crash",
        "description": "Zeri discharges a nova of electricity and overcharges herself, gaining increased damage and stacking Move Speed that refreshes and gets stronger every time she hits an enemy champion. While overcharged, Burst fire becomes a faster triple shot that chains lightning between enemies."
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
      "Optimiza las cadenas de habilidades de Zeri aprovechando su ventaja posicional en BOT.",
      "Sincroniza tus ventanas de enfriamiento antes de forzar escaramuzas en el r\u00edo o carriles laterales."
    ]
  },
  "Ziggs": {
    "championId": "Ziggs",
    "laneRole": "MID",
    "difficulty": "Medium",
    "stats": {
      "baseHp": 606,
      "baseArmor": 21,
      "baseMr": 30,
      "attackRange": 550,
      "resourceType": "Mana"
    },
    "abilities": {
      "passive": {
        "name": "Short Fuse",
        "description": "Periodically, Ziggs' next basic attack deals bonus magic damage. This cooldown is reduced whenever Ziggs uses an ability."
      },
      "q": {
        "name": "Bouncing Bomb",
        "description": "Ziggs throws a bouncing bomb that deals magic damage."
      },
      "w": {
        "name": "Satchel Charge",
        "description": "Ziggs flings an explosive charge that detonates after a delay, or when this ability is activated again. The explosion deals magic damage to enemies, knocking them away. Ziggs is also knocked away, but takes no damage. Ziggs can use the Satchel to hexplode vulnerable enemy turrets."
      },
      "e": {
        "name": "Hexplosive Minefield",
        "description": "Ziggs scatters proximity mines that detonate on enemy contact, dealing magic damage and slowing. Successive mine detonations on the same target deal reduced damage."
      },
      "r": {
        "name": "Mega Inferno Bomb",
        "description": "Ziggs deploys his ultimate creation, the Mega Inferno Bomb, hurling it an enormous distance. Enemies in the primary blast zone take more damage than those farther away."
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
      "Even if you're far from a fight you can still help from afar with Mega Inferno Bomb.",
      "Slowing your enemies with Hexplosive Minefield makes it easier to land other abilities.",
      "Contrapartida enemiga: Don't step on Ziggs' mines! They'll slow you and make it much easier for him to hit you with his other abiltiies."
    ]
  },
  "Zilean": {
    "championId": "Zilean",
    "laneRole": "SUPPORT",
    "difficulty": "Medium",
    "stats": {
      "baseHp": 574,
      "baseArmor": 24,
      "baseMr": 30,
      "attackRange": 550,
      "resourceType": "Mana"
    },
    "abilities": {
      "passive": {
        "name": "Time In A Bottle",
        "description": "Zilean stores time as Experience and can grant it to his allies. When he has enough Experience to finish an ally's level up, he can right-click them to impart it. Zilean receives as much Experience as he gives."
      },
      "q": {
        "name": "Time Bomb",
        "description": "Tosses a bomb to target area that sticks to units that come near it (prioritizes Champions). It detonates after 3 seconds, dealing area of effect damage. If a Time Bomb is detonated early by another Time Bomb, it also stuns enemies."
      },
      "w": {
        "name": "Rewind",
        "description": "Zilean can prepare himself for future confrontations, reducing the cooldowns of his other basic abilities."
      },
      "e": {
        "name": "Time Warp",
        "description": "Zilean bends time around any unit, decreasing an enemy's Move Speed or increasing an ally's Move Speed for a short time."
      },
      "r": {
        "name": "Chronoshift",
        "description": "Zilean places a protective time rune on an allied champion, teleporting the champion back in time if they take lethal damage."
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
      "You can combine the use of Time Bomb and Rewind to place two Time Bombs on a target quickly. Placing the second bomb will detonate the first and stun all nearby enemies.",
      "Time Warp is an effective way to enable allies to finish off enemies, or escape from a losing battle.",
      "Contrapartida enemiga: If you're able to match Zilean's speed, it can sometimes be beneficial to wait until his ultimate has faded before landing the killing blow."
    ]
  },
  "Zoe": {
    "championId": "Zoe",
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
        "name": "More Sparkles!",
        "description": "Zoe's next basic attack after casting a spell deals bonus magic damage."
      },
      "q": {
        "name": "Paddle Star!",
        "description": "Zoe fires a missile that she can redirect in flight. Deals more damage the longer it flies in a straight line."
      },
      "w": {
        "name": "Spell Thief",
        "description": "Zoe can pick up the remnants of enemy summoner spell and active item casts and cast them once herself. Whenever she casts a summoner spell, she gains 3 missiles that fire at the nearest target."
      },
      "e": {
        "name": "Sleepy Trouble Bubble",
        "description": "Causes the target to become drowsy, then fall asleep. While asleep, the target's Magic Resist is reduced. The first source of damage that breaks the sleep is doubled, up to a cap."
      },
      "r": {
        "name": "Portal Jump",
        "description": "Blink to a nearby position for 1 second. Then blink back."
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
      "Paddle Star deals more damage the further it has flown. Casting it behind yourself before redirecting can deal tons of damage.",
      "Break Sleep with your biggest damage source, since enemies who are asleep take double damage.",
      "Contrapartida enemiga: Zoe's Paddle Star deals more damage the further it has flown."
    ]
  },
  "Zyra": {
    "championId": "Zyra",
    "laneRole": "SUPPORT",
    "difficulty": "Hard",
    "stats": {
      "baseHp": 574,
      "baseArmor": 29,
      "baseMr": 30,
      "attackRange": 575,
      "resourceType": "Mana"
    },
    "abilities": {
      "passive": {
        "name": "Garden of Thorns",
        "description": "Seeds spawn around Zyra periodically, becoming faster with level. Zyra can cast Deadly Spines or Grasping Roots near seeds to grow plants, who fight for Zyra."
      },
      "q": {
        "name": "Deadly Spines",
        "description": "Thick vines spread through the ground and explode into spines, dealing magic damage to enemies within the area. If cast near a seed, Deadly Spines grows a Thorn Spitter plant, which fires at enemies from afar."
      },
      "w": {
        "name": "Rampant Growth",
        "description": "Zyra plants a seed, lasting up to 60 seconds. Deadly Spines and Grasping Roots cast near seeds will turn them into plants who fight for Zyra. Zyra can store multiple seeds at once, and killing enemies reduces Rampant Growth's recharge time."
      },
      "e": {
        "name": "Grasping Roots",
        "description": "Zyra sends forth vines through the ground to ensnare her target, dealing damage and rooting enemies they come across. If cast near a seed, Grasping Roots grows a Vine Lasher, whose short range attacks reduce enemy Move Speed."
      },
      "r": {
        "name": "Stranglethorns",
        "description": "Zyra summons a twisted thicket at her target location, dealing damage to enemies as it expands and knocking them airborne as it contracts. Plants within the thicket are enraged."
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
      "Placing a seed in your spell's path after you have cast it gives you the best chance of having a seed in the proper spot.",
      "Seeds grant vision to your team.",
      "Contrapartida enemiga: Zyra's seeds can be destroyed by stepping on them. If she tries to grow them as you do, dodge back at the last moment."
    ]
  }
};
