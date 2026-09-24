# Part 4: Champions Sivir to Zyra (48 champions)

DEFS_PART4 = {
  "Sivir": {
    "dmg_profile": "PHYSICAL",
    "damage": {"physical": True, "burst": True, "sustained": True, "autoAttackReliance": True},
    "mobility": {"ms": True, "intensity": "MEDIUM"},
    "cc": {},
    "engage": {"hardEngage": True, "disengage": True},
    "defense": {"spellShield": True, "selfHealing": True},
    "vision": {},
    "geo": {},
    "special": {"antiDive": True, "antiMage": True, "antiEngage": True},
    "abilities_meta": {
      "P": {"draftRelevance": "Fleet of Foot gains short burst of movement speed when basic attacking enemy champions", "damageTypes": [], "crowdControl": []},
      "Q": {"draftRelevance": "Boomerang Blade crossblade dealing physical damage twice on outward and return path", "damageTypes": ["PHYSICAL"], "crowdControl": [], "isSkillshot": True, "isProjectile": True},
      "W": {"draftRelevance": "Ricochet basic attacks bounce up to 8 times between targets applying on-hits and waveclear", "damageTypes": ["PHYSICAL"], "crowdControl": []},
      "E": {"draftRelevance": "Spell Shield blocks next incoming hostile ability and restores health to Sivir", "damageTypes": [], "crowdControl": []},
      "R": {"draftRelevance": "On the Hunt teamwide surge granting massive movement speed and reducing basic ability cooldowns on takedowns", "damageTypes": [], "crowdControl": []}
    }
  },
  "Skarner": {
    "dmg_profile": "MIXED",
    "damage": {"physical": True, "magic": True, "burst": True, "percentMaxHp": True, "abilityReliance": True},
    "mobility": {"ms": True, "intensity": "LOW", "linearCharge": True},
    "cc": {"suppression": True, "slow": True, "stun": True, "displacement": True, "interrupt": True},
    "engage": {"hardEngage": True, "peel": True, "counterEngage": True},
    "defense": {"shield": True},
    "vision": {},
    "geo": {"wallInteraction": True, "terrainTraversal": True},
    "special": {"antiCarry": True, "antiDive": True, "inflatedResistancesTank": True},
    "abilities_meta": {
      "P": {"draftRelevance": "Threads of Vibration applies stacking Quaking debuff dealing % max HP magic damage", "damageTypes": ["MAGIC"], "crowdControl": []},
      "Q": {"draftRelevance": "Shattered Earth / Upheaval rips boulder from ground empowering 3 attacks and throwing rock for slow", "damageTypes": ["PHYSICAL"], "crowdControl": ["slow"], "isSkillshot": True},
      "W": {"draftRelevance": "Seismic Bastion gains shield and emits seismic shockwave damaging and slowing nearby enemies", "damageTypes": ["MAGIC"], "crowdControl": ["slow"]},
      "E": {"draftRelevance": "Ixtal's Impact charges through terrain walls ramming into champion to stun against walls", "damageTypes": ["PHYSICAL"], "crowdControl": ["displacement", "stun"], "isTerrainDependent": True},
      "R": {"draftRelevance": "Impale suppresses up to 3 enemy champions simultaneously dragging them along with Skarner", "damageTypes": ["MAGIC"], "crowdControl": ["suppression", "displacement"], "isSkillshot": True}
    }
  },
  "Smolder": {
    "dmg_profile": "PHYSICAL",
    "damage": {"physical": True, "magic": True, "true": True, "burst": True, "sustained": True, "percentMaxHp": True, "execute": True, "abilityReliance": True},
    "mobility": {"flight": True, "ms": True, "intensity": "MEDIUM"},
    "cc": {"slow": True},
    "engage": {"peel": False},
    "defense": {"selfHealing": True},
    "vision": {},
    "geo": {"terrainTraversal": True},
    "special": {"antiTank": True, "lowMobilitySquishy": True},
    "abilities_meta": {
      "P": {"draftRelevance": "Dragon Practice stacks Dragon Practice granting AOE splash, burn and % max HP true damage execution threshold", "damageTypes": ["TRUE"], "crowdControl": []},
      "Q": {"draftRelevance": "Super Scorcher Breath targeted fireball evolving from single target to AOE, splitting blasts and % HP true execute", "damageTypes": ["PHYSICAL", "TRUE"], "crowdControl": [], "isPointAndClick": True, "isProjectile": True},
      "W": {"draftRelevance": "Achooo! fiery sneeze exploding in slow zone and dealing magic damage", "damageTypes": ["PHYSICAL", "MAGIC"], "crowdControl": ["slow"], "isSkillshot": True, "isProjectile": True},
      "E": {"draftRelevance": "Flap, Flap, Flap flies over terrain gaining movement speed and firing automated rapid attacks", "damageTypes": ["PHYSICAL"], "crowdControl": []},
      "R": {"draftRelevance": "MMOOOMMMM! calls mother dragon across lane to scorch enemies with massive fire wave and heal Smolder", "damageTypes": ["PHYSICAL"], "crowdControl": ["slow"], "isSkillshot": True}
    }
  },
  "Sona": {
    "dmg_profile": "MAGIC",
    "damage": {"magic": True, "burst": True, "abilityReliance": True},
    "mobility": {"ms": True, "intensity": "LOW"},
    "cc": {"stun": True, "slow": True, "interrupt": True},
    "engage": {"hardEngage": True, "counterEngage": True, "disengage": True, "peel": True, "aoeInitiation": True},
    "defense": {"allyHealing": True, "shield": True, "selfHealing": True, "damageReduction": True},
    "vision": {},
    "geo": {},
    "special": {"antiDive": True, "enchanterSteroid": True, "lowMobilitySquishy": True},
    "abilities_meta": {
      "P": {"draftRelevance": "Power Chord 3rd spell infuses basic attack with damage, slow or 25% damage reduction debuff", "damageTypes": ["MAGIC"], "crowdControl": ["slow"]},
      "Q": {"draftRelevance": "Hymn of Valor shoots bolts at 2 nearest enemies and buffs allied basic attacks with bonus AP", "damageTypes": ["MAGIC"], "crowdControl": [], "isProjectile": True},
      "W": {"draftRelevance": "Aria of Perseverance heals lowest health ally and Sona, granting shield aura to all touched allies", "damageTypes": [], "crowdControl": []},
      "E": {"draftRelevance": "Song of Celerity grants movement speed to Sona and teamwide movespeed aura to allies", "damageTypes": [], "crowdControl": []},
      "R": {"draftRelevance": "Crescendo unavoidable wave of music forcing all enemy champions hit to dance and stun for 1.5s", "damageTypes": ["MAGIC"], "crowdControl": ["stun"], "isSkillshot": True}
    }
  },
  "Soraka": {
    "dmg_profile": "MAGIC",
    "damage": {"magic": True, "abilityReliance": True},
    "mobility": {"ms": True, "intensity": "LOW"},
    "cc": {"silence": True, "root": True, "slow": True, "interrupt": True},
    "engage": {"peel": True, "disengage": True, "counterEngage": True},
    "defense": {"allyHealing": True, "selfHealing": True},
    "vision": {},
    "geo": {},
    "special": {"antiDive": True, "antiMage": True, "enchanterSteroid": True, "antiChannel": True, "lowMobilitySquishy": True},
    "abilities_meta": {
      "P": {"draftRelevance": "Salvation gains 70% massive movement speed when running toward low-health allied champions", "damageTypes": [], "crowdControl": []},
      "Q": {"draftRelevance": "Starcall calls star from sky slowing enemies, dealing magic damage and granting Rejuvenation heal", "damageTypes": ["MAGIC"], "crowdControl": ["slow"], "isSkillshot": True},
      "W": {"draftRelevance": "Astral Infusion sacrifices Soraka's health to rapidly heal targeted ally on ultra low cooldown", "damageTypes": [], "crowdControl": [], "isPointAndClick": True},
      "E": {"draftRelevance": "Equinox creates instant circular silence zone preventing all enemy spellcasting and rooting on expiration", "damageTypes": ["MAGIC"], "crowdControl": ["silence", "root"]},
      "R": {"draftRelevance": "Wish global team heal restoring health to all 5 allied champions and cleansing Grievous Wounds", "damageTypes": [], "crowdControl": []}
    }
  },
  "Swain": {
    "dmg_profile": "MAGIC",
    "damage": {"magic": True, "burst": True, "sustained": True, "abilityReliance": True},
    "mobility": {"intensity": "NONE"},
    "cc": {"root": True, "displacement": True, "slow": True, "interrupt": True},
    "engage": {"hardEngage": True, "peel": True, "counterEngage": True},
    "defense": {"selfHealing": True},
    "vision": {"scouting": True, "reveal": True},
    "geo": {},
    "special": {"antiDive": True, "antiTank": True},
    "abilities_meta": {
      "P": {"draftRelevance": "Ravenous Flock collects Soul Fragments from champions to permanently stack max health and heal", "damageTypes": [], "crowdControl": []},
      "Q": {"draftRelevance": "Death's Hand shotgun blast of eldritch bolts piercing through killed units for close range AP burst", "damageTypes": ["MAGIC"], "crowdControl": [], "isSkillshot": True},
      "W": {"draftRelevance": "Vision of Empire extreme range demonic eye revealing area, slowing and dealing magic damage", "damageTypes": ["MAGIC"], "crowdControl": ["slow"]},
      "E": {"draftRelevance": "Nevermove demon wave rooting all enemies hit on return and allowing recast to pull them inward", "damageTypes": ["MAGIC"], "crowdControl": ["root", "displacement"], "isSkillshot": True},
      "R": {"draftRelevance": "Demonic Ascension infinite duration drain tank transformation draining health and casting Demonflare slow", "damageTypes": ["MAGIC"], "crowdControl": ["slow"]}
    }
  },
  "Sylas": {
    "dmg_profile": "MAGIC",
    "damage": {"magic": True, "burst": True, "sustained": True, "abilityReliance": True},
    "mobility": {"dash": True, "intensity": "HIGH"},
    "cc": {"knockup": True, "slow": True, "interrupt": True},
    "engage": {"hardEngage": True, "diveAccess": True, "backlineAccess": True},
    "defense": {"selfHealing": True},
    "vision": {},
    "geo": {},
    "special": {"antiCarry": True, "antiDive": True},
    "abilities_meta": {
      "P": {"draftRelevance": "Petricite Burst ability casts empower basic attacks to spin chains dealing cleaving magic damage", "damageTypes": ["MAGIC"], "crowdControl": []},
      "Q": {"draftRelevance": "Chain Lash crosses chains slowing enemies and detonating intersection for magic burst", "damageTypes": ["MAGIC"], "crowdControl": ["slow"], "isSkillshot": True},
      "W": {"draftRelevance": "Kingslayer lunges at target dealing heavy magic damage and restoring high missing health", "damageTypes": ["MAGIC"], "crowdControl": [], "isPointAndClick": True},
      "E": {"draftRelevance": "Abscond / Abduct dashes forward and hooks chains to target pulling Sylas and knocking up", "damageTypes": ["MAGIC"], "crowdControl": ["knockup"], "isSkillshot": True, "isProjectile": True},
      "R": {"draftRelevance": "Hijack steals targeted enemy champion's ultimate ability to use against enemy team", "damageTypes": ["MAGIC"], "crowdControl": [], "isPointAndClick": True}
    }
  },
  "Syndra": {
    "dmg_profile": "MAGIC",
    "damage": {"magic": True, "true": True, "burst": True, "execute": True, "abilityReliance": True},
    "mobility": {"intensity": "NONE"},
    "cc": {"stun": True, "knockback": True, "displacement": True, "slow": True, "interrupt": True},
    "engage": {"peel": True, "counterEngage": True, "longRangeEngage": True},
    "defense": {},
    "vision": {},
    "geo": {},
    "special": {"antiDive": True, "antiCarry": True, "lowMobilitySquishy": True},
    "abilities_meta": {
      "P": {"draftRelevance": "Transcendent gathers Splinters of Wrath from champions to upgrade all basic abilities and grant execute", "damageTypes": [], "crowdControl": []},
      "Q": {"draftRelevance": "Dark Sphere conjures dark sphere dealing magic damage, stores 2 charges when upgraded", "damageTypes": ["MAGIC"], "crowdControl": []},
      "W": {"draftRelevance": "Force of Will picks up and flings dark sphere or minion to deal true damage and slow", "damageTypes": ["MAGIC", "TRUE"], "crowdControl": ["slow"], "isPointAndClick": True},
      "E": {"draftRelevance": "Scatter the Weak wave knocking back enemies and launching spheres in long range AOE stun", "damageTypes": ["MAGIC"], "crowdControl": ["displacement", "stun"], "isSkillshot": True},
      "R": {"draftRelevance": "Unleashed Power bombards enemy with all active dark spheres executing targets below 15% health", "damageTypes": ["MAGIC"], "crowdControl": [], "isPointAndClick": True, "isProjectile": True}
    }
  },
  "TahmKench": {
    "dmg_profile": "MAGIC",
    "damage": {"magic": True, "burst": True, "sustained": True, "percentMaxHp": True, "autoAttackReliance": True},
    "mobility": {"dash": True, "intensity": "LOW"},
    "cc": {"suppression": True, "knockup": True, "stun": True, "slow": True, "interrupt": True},
    "engage": {"hardEngage": True, "peel": True, "counterEngage": True},
    "defense": {"allyRescue": True, "shield": True, "selfHealing": True},
    "vision": {},
    "geo": {},
    "special": {"antiDive": True, "antiCarry": True, "inflatedResistancesTank": True},
    "abilities_meta": {
      "P": {"draftRelevance": "An Acquired Taste basic attacks deal % max HP magic damage and apply stacks up to 3 for CC", "damageTypes": ["MAGIC"], "crowdControl": []},
      "Q": {"draftRelevance": "Tongue Lash skillshot tongue whip slowing enemies, healing Tahm and stunning at 3 stacks", "damageTypes": ["MAGIC"], "crowdControl": ["stun", "slow"], "isSkillshot": True, "isProjectile": True},
      "W": {"draftRelevance": "Abyssal Dive burrows and emerges at target location knocking up all enemies in radius", "damageTypes": ["MAGIC"], "crowdControl": ["knockup"]},
      "E": {"draftRelevance": "Thick Skin stores damage as grey health with active converting 100% of grey health into shield", "damageTypes": [], "crowdControl": []},
      "R": {"draftRelevance": "Devour swallows allied champion to shield and grant complete untargetability, or suppresses 3-stack enemy", "damageTypes": ["MAGIC"], "crowdControl": ["suppression"], "isPointAndClick": True}
    }
  },
  "Taliyah": {
    "dmg_profile": "MAGIC",
    "damage": {"magic": True, "burst": True, "sustained": True, "abilityReliance": True},
    "mobility": {"ms": True, "intensity": "LOW"},
    "cc": {"knockup": True, "stun": True, "displacement": True, "slow": True, "interrupt": True},
    "engage": {"counterEngage": True, "disengage": True, "peel": True, "longRangeEngage": True},
    "defense": {},
    "vision": {},
    "geo": {"terrainCreation": True, "wallCreation": True},
    "special": {"antiDash": True, "antiDive": True, "antiSiege": True, "lowMobilitySquishy": True},
    "abilities_meta": {
      "P": {"draftRelevance": "Rock Surfing gains movement speed when gliding near terrain walls out of combat", "damageTypes": [], "crowdControl": []},
      "Q": {"draftRelevance": "Threaded Volley rapid volley of 5 rock shards with single big rock on Worked Ground slowing", "damageTypes": ["MAGIC"], "crowdControl": ["slow"], "isSkillshot": True, "isProjectile": True},
      "W": {"draftRelevance": "Seismic Shove erupts ground pushing enemy in selected vector direction", "damageTypes": ["MAGIC"], "crowdControl": ["displacement", "knockup"], "isSkillshot": True},
      "E": {"draftRelevance": "Unraveled Earth anti-dash boulder minefield detonating and stunning any enemy dashing through", "damageTypes": ["MAGIC"], "crowdControl": ["stun", "slow"]},
      "R": {"draftRelevance": "Weaver's Wall weaves massive impassable stone wall across map allowing Taliyah to ride along top", "damageTypes": [], "crowdControl": [], "isTerrainDependent": True}
    }
  },
  "Talon": {
    "dmg_profile": "PHYSICAL",
    "damage": {"physical": True, "burst": True, "abilityReliance": True},
    "mobility": {"dash": True, "leap": True, "ms": True, "intensity": "HIGH"},
    "cc": {"slow": True},
    "engage": {"diveAccess": True, "backlineAccess": True},
    "defense": {"untargetability": False},
    "vision": {"stealth": True},
    "geo": {"terrainTraversal": True, "wallInteraction": True},
    "special": {"antiCarry": True},
    "abilities_meta": {
      "P": {"draftRelevance": "Blade's End spells wound champions up to 3 stacks, auto-attacking wounded targets causes massive bleed", "damageTypes": ["PHYSICAL"], "crowdControl": []},
      "Q": {"draftRelevance": "Noxian Diplomacy dashes to target or strikes in melee range for critical strike and heal on kill", "damageTypes": ["PHYSICAL"], "crowdControl": [], "isPointAndClick": True},
      "W": {"draftRelevance": "Rake throws fan of daggers dealing physical damage and returning to apply heavy slow", "damageTypes": ["PHYSICAL"], "crowdControl": ["slow"], "isSkillshot": True, "isProjectile": True},
      "E": {"draftRelevance": "Assassin's Path parkours and vaults over any terrain wall on map with unique per-wall cooldown", "damageTypes": [], "crowdControl": [], "isTerrainDependent": True},
      "R": {"draftRelevance": "Shadow Assault disperses ring of blades gaining invisibility and burst of movement speed", "damageTypes": ["PHYSICAL"], "crowdControl": []}
    }
  },
  "Taric": {
    "dmg_profile": "MAGIC",
    "damage": {"magic": True, "abilityReliance": True},
    "mobility": {"intensity": "NONE"},
    "cc": {"stun": True, "interrupt": True},
    "engage": {"peel": True, "counterEngage": True},
    "defense": {"invulnerability": True, "allyHealing": True, "shield": True, "selfHealing": True},
    "vision": {},
    "geo": {},
    "special": {"antiDive": True, "antiBurst": True, "inflatedResistancesTank": True},
    "abilities_meta": {
      "P": {"draftRelevance": "Bravado ability casts empower next 2 basic attacks with attack speed, CDR and magic damage", "damageTypes": ["MAGIC"], "crowdControl": []},
      "Q": {"draftRelevance": "Starlight's Touch multi-charge heal healing Taric and all nearby allies", "damageTypes": [], "crowdControl": []},
      "W": {"draftRelevance": "Bastion tethers to ally granting bonus Armor, shielding and casting all spells simultaneously from both", "damageTypes": [], "crowdControl": [], "isPointAndClick": True},
      "E": {"draftRelevance": "Dazzle line stun fired simultaneously from Taric and tethered ally after short delay", "damageTypes": ["MAGIC"], "crowdControl": ["stun"], "isSkillshot": True},
      "R": {"draftRelevance": "Cosmic Radiance celestial beam granting complete teamwide damage invulnerability after 2.5s", "damageTypes": [], "crowdControl": []}
    }
  },
  "Teemo": {
    "dmg_profile": "MAGIC",
    "damage": {"magic": True, "burst": True, "sustained": True, "percentMaxHp": False, "onHit": True, "autoAttackReliance": True},
    "mobility": {"ms": True, "intensity": "LOW"},
    "cc": {"blind": True, "slow": True},
    "engage": {"peel": False},
    "defense": {},
    "vision": {"stealth": True, "scouting": True},
    "geo": {},
    "special": {"antiAA": True, "antiCarry": True, "lowMobilitySquishy": True},
    "abilities_meta": {
      "P": {"draftRelevance": "Guerrilla Warfare enters complete stealth when standing still or inside brush, gaining attack speed upon exiting", "damageTypes": [], "crowdControl": []},
      "Q": {"draftRelevance": "Blinding Dart point-and-click dart blinding enemy champion causing all basic attacks to miss", "damageTypes": ["MAGIC"], "crowdControl": ["blind"], "isPointAndClick": True, "isProjectile": True},
      "W": {"draftRelevance": "Move Quick passive movement speed and active sprint doubling bonus MS", "damageTypes": [], "crowdControl": []},
      "E": {"draftRelevance": "Toxic Shot infuses basic attacks with on-hit magic damage and lingering poison over 4s", "damageTypes": ["MAGIC"], "crowdControl": []},
      "R": {"draftRelevance": "Noxious Trap places bouncing invisible poisonous mushrooms slowing and revealing map territory", "damageTypes": ["MAGIC"], "crowdControl": ["slow"]}
    }
  },
  "Thresh": {
    "dmg_profile": "MAGIC",
    "damage": {"magic": True, "burst": True, "abilityReliance": True},
    "mobility": {"dash": True, "intensity": "LOW"},
    "cc": {"displacement": True, "stun": True, "slow": True, "interrupt": True},
    "engage": {"hardEngage": True, "peel": True, "counterEngage": True, "disengage": True},
    "defense": {"allyRescue": True, "shield": True},
    "vision": {"scouting": True},
    "geo": {},
    "special": {"antiDive": True, "antiDash": True, "antiCarry": True, "inflatedResistancesTank": True},
    "abilities_meta": {
      "P": {"draftRelevance": "Damnation harvests souls from fallen enemies to infinitely stack Armor and Ability Power", "damageTypes": [], "crowdControl": []},
      "Q": {"draftRelevance": "Death Sentence hook stunning target and pulling Thresh toward them on recast", "damageTypes": ["MAGIC"], "crowdControl": ["displacement", "stun"], "isSkillshot": True, "isProjectile": True},
      "W": {"draftRelevance": "Dark Passage throws lantern granting shield and allowing ally to click lantern to dash to Thresh", "damageTypes": [], "crowdControl": []},
      "E": {"draftRelevance": "Flay sweeps chain displacing enemies in chosen vector, interrupting dashes and slowing", "damageTypes": ["MAGIC"], "crowdControl": ["displacement", "slow"], "isSkillshot": True},
      "R": {"draftRelevance": "The Box spectral prison creating 5 walls that deal magic damage and inflict 99% slow when broken", "damageTypes": ["MAGIC"], "crowdControl": ["slow"]}
    }
  },
  "Tristana": {
    "dmg_profile": "PHYSICAL",
    "damage": {"physical": True, "magic": True, "burst": True, "sustained": True, "autoAttackReliance": True},
    "mobility": {"leap": True, "intensity": "HIGH", "reset": True},
    "cc": {"knockback": True, "displacement": True, "slow": True, "interrupt": True},
    "engage": {"diveAccess": True, "disengage": True, "peel": True},
    "defense": {},
    "vision": {},
    "geo": {},
    "special": {"antiCarry": True, "antiSiege": True, "towerShred": True},
    "abilities_meta": {
      "P": {"draftRelevance": "Draw a Bead gains scaling Attack Range per level reaching up to 661 attack range", "damageTypes": [], "crowdControl": []},
      "Q": {"draftRelevance": "Rapid Fire massive attack speed steroid increasing attack speed by up to 125%", "damageTypes": [], "crowdControl": []},
      "W": {"draftRelevance": "Rocket Jump long distance leap resetting on champion takedown or fully detonating Explosive Charge", "damageTypes": ["MAGIC"], "crowdControl": ["slow"]},
      "E": {"draftRelevance": "Explosive Charge attaches bomb to champions or towers ticking and detonating with 4 basic attack charges", "damageTypes": ["PHYSICAL"], "crowdControl": [], "isPointAndClick": True},
      "R": {"draftRelevance": "Buster Shot massive cannonball blasting targeted enemy champion back and knocking away surrounding units", "damageTypes": ["MAGIC"], "crowdControl": ["displacement", "knockback"], "isPointAndClick": True, "isProjectile": True}
    }
  },
  "Trundle": {
    "dmg_profile": "PHYSICAL",
    "damage": {"physical": True, "magic": True, "sustained": True, "percentMaxHp": True, "autoAttackReliance": True},
    "mobility": {"ms": True, "intensity": "LOW"},
    "cc": {"displacement": True, "slow": True, "interrupt": True},
    "engage": {"peel": True, "counterEngage": True},
    "defense": {"selfHealing": True},
    "vision": {},
    "geo": {"terrainCreation": True},
    "special": {"antiTank": True, "antiCarry": True, "antiSplitPush": True},
    "abilities_meta": {
      "P": {"draftRelevance": "King's Tribute heals Trundle for a percentage of nearby dying enemy units' maximum health", "damageTypes": [], "crowdControl": []},
      "Q": {"draftRelevance": "Chomp bites target dealing physical damage, slowing momentarily and stealing enemy attack damage", "damageTypes": ["PHYSICAL"], "crowdControl": ["slow"]},
      "W": {"draftRelevance": "Frozen Domain covers territory in ice granting Trundle up to 100% attack speed, 40% MS and amplified healing", "damageTypes": [], "crowdControl": []},
      "E": {"draftRelevance": "Pillar of Ice erupts impassable terrain pillar displacing units at epicenter and heavily slowing around it", "damageTypes": [], "crowdControl": ["displacement", "slow"], "isTerrainDependent": True},
      "R": {"draftRelevance": "Subjugate steals 40% of target's Armor, Magic Resist and % max HP over duration turning tanks brittle", "damageTypes": ["MAGIC"], "crowdControl": [], "isPointAndClick": True}
    }
  },
  "Tryndamere": {
    "dmg_profile": "PHYSICAL",
    "damage": {"physical": True, "burst": True, "sustained": True, "autoAttackReliance": True},
    "mobility": {"dash": True, "intensity": "MEDIUM", "reset": True},
    "cc": {"slow": True, "adReduction": True},
    "engage": {"diveAccess": True},
    "defense": {"invulnerability": True, "selfHealing": True},
    "vision": {},
    "geo": {},
    "special": {"antiSplitPush": True, "antiBurst": True},
    "abilities_meta": {
      "P": {"draftRelevance": "Battle Fury generates Fury to gain up to 40% passive critical strike chance", "damageTypes": [], "crowdControl": []},
      "Q": {"draftRelevance": "Bloodlust passive bonus AD scaling with missing health and active consuming Fury to heal", "damageTypes": [], "crowdControl": []},
      "W": {"draftRelevance": "Mocking Shout reduces nearby enemy AD and inflicts heavy slow on enemies facing away", "damageTypes": [], "crowdControl": ["slow"]},
      "E": {"draftRelevance": "Spinning Slash dashes slicing through enemies, cooldown reduced by critical strikes", "damageTypes": ["PHYSICAL"], "crowdControl": []},
      "R": {"draftRelevance": "Undying Rage completely immune to death for 5 seconds preventing health from dropping below 1 HP", "damageTypes": [], "crowdControl": []}
    }
  },
  "TwistedFate": {
    "dmg_profile": "MAGIC",
    "damage": {"magic": True, "burst": True, "abilityReliance": True},
    "mobility": {"teleport": True, "intensity": "LOW"},
    "cc": {"stun": True, "slow": True, "interrupt": True},
    "engage": {"hardEngage": True, "longRangeEngage": True, "peel": True},
    "defense": {},
    "vision": {"trueSight": True, "globalVision": True, "reveal": True},
    "geo": {},
    "special": {"antiStealth": True, "antiCarry": True, "lowMobilitySquishy": True},
    "abilities_meta": {
      "P": {"draftRelevance": "Loaded Dice rolls die on each unit kill granting 1 to 6 bonus gold for accelerated item spikes", "damageTypes": [], "crowdControl": []},
      "Q": {"draftRelevance": "Wild Cards throws 3 cards in fan piercing through all units for long range waveclear", "damageTypes": ["MAGIC"], "crowdControl": [], "isSkillshot": True, "isProjectile": True},
      "W": {"draftRelevance": "Pick a Card cycles Blue Card (mana/burst), Red Card (AOE slow), Gold Card (point-and-click stun)", "damageTypes": ["MAGIC"], "crowdControl": ["stun", "slow"], "isPointAndClick": True},
      "E": {"draftRelevance": "Stacked Deck passive attack speed and bonus magic damage every 4th basic attack", "damageTypes": ["MAGIC"], "crowdControl": []},
      "R": {"draftRelevance": "Destiny reveals all enemy champions on map including stealth and Gate teleports TF up to 5500 range", "damageTypes": [], "crowdControl": []}
    }
  },
  "Twitch": {
    "dmg_profile": "PHYSICAL",
    "damage": {"physical": True, "magic": True, "true": True, "burst": True, "sustained": True, "autoAttackReliance": True},
    "mobility": {"ms": True, "intensity": "LOW", "reset": True},
    "cc": {"slow": True},
    "engage": {"diveAccess": True, "backlineAccess": True},
    "defense": {},
    "vision": {"camouflage": True},
    "geo": {},
    "special": {"antiCarry": True, "lowMobilitySquishy": True},
    "abilities_meta": {
      "P": {"draftRelevance": "Deadly Venom basic attacks apply stacking true damage poison over time", "damageTypes": ["TRUE"], "crowdControl": []},
      "Q": {"draftRelevance": "Ambush enters camouflage gaining movement speed and massive attack speed on exiting, resets on kill", "damageTypes": [], "crowdControl": []},
      "W": {"draftRelevance": "Venom Cask throws cask splashing slow puddle and adding 2 Deadly Venom stacks", "damageTypes": ["MAGIC"], "crowdControl": ["slow"], "isSkillshot": True, "isProjectile": True},
      "E": {"draftRelevance": "Contaminate detonates all active Deadly Venom stacks on all nearby poisoned targets for physical/magic burst", "damageTypes": ["PHYSICAL", "MAGIC"], "crowdControl": []},
      "R": {"draftRelevance": "Spray and Pray gains 300 attack range and fires piercing bolts passing through entire enemy teams", "damageTypes": ["PHYSICAL"], "crowdControl": []}
    }
  },
  "Udyr": {
    "dmg_profile": "MIXED",
    "damage": {"physical": True, "magic": True, "burst": True, "sustained": True, "percentMaxHp": True, "autoAttackReliance": True},
    "mobility": {"ms": True, "intensity": "MEDIUM"},
    "cc": {"stun": True, "slow": True, "interrupt": True},
    "engage": {"peel": True, "diveAccess": True},
    "defense": {"shield": True, "selfHealing": True, "ccImmunity": True},
    "vision": {},
    "geo": {},
    "special": {"antiTank": True, "antiDive": True, "inflatedResistancesTank": True},
    "abilities_meta": {
      "P": {"draftRelevance": "Bridge Between Awaken stance recasts empower abilities with amplified effects and CC immunity", "damageTypes": [], "crowdControl": []},
      "Q": {"draftRelevance": "Wilding Claw attack speed steroid and heavy physical burst with % max HP lightning", "damageTypes": ["PHYSICAL", "MAGIC"], "crowdControl": []},
      "W": {"draftRelevance": "Iron Mantle massive shield and lifesteal sustain", "damageTypes": [], "crowdControl": []},
      "E": {"draftRelevance": "Blazing Stampede movement speed sprint, point-and-click stun and Awakened CC immunity/ghosting", "damageTypes": [], "crowdControl": ["stun"]},
      "R": {"draftRelevance": "Wingborne Storm chilling blizzard aura dealing % max HP magic damage and slowing", "damageTypes": ["MAGIC"], "crowdControl": ["slow"]}
    }
  },
  "Urgot": {
    "dmg_profile": "PHYSICAL",
    "damage": {"physical": True, "burst": True, "sustained": True, "percentMaxHp": True, "execute": True, "onHit": True, "autoAttackReliance": True},
    "mobility": {"dash": True, "intensity": "LOW"},
    "cc": {"suppression": True, "displacement": True, "fear": True, "slow": True, "interrupt": True},
    "engage": {"hardEngage": True, "peel": True, "counterEngage": True},
    "defense": {"shield": True},
    "vision": {},
    "geo": {},
    "special": {"antiTank": True, "antiDive": True, "antiCarry": True},
    "abilities_meta": {
      "P": {"draftRelevance": "Echoing Flames 6 shotgun leg blasts dealing % max HP physical damage in outward arc", "damageTypes": ["PHYSICAL"], "crowdControl": []},
      "Q": {"draftRelevance": "Corrosive Charge explosive canister dealing physical damage and slowing targets in radius", "damageTypes": ["PHYSICAL"], "crowdControl": ["slow"], "isSkillshot": True, "isProjectile": True},
      "W": {"draftRelevance": "Purge rapid-fire machinegun locking on to recent targets and applying on-hits continuously", "damageTypes": ["PHYSICAL"], "crowdControl": []},
      "E": {"draftRelevance": "Disdain dashes forward gaining shield and flipping first enemy champion collided with behind Urgot", "damageTypes": ["PHYSICAL"], "crowdControl": ["displacement", "stun"]},
      "R": {"draftRelevance": "Fear Beyond Death drills target, suppresses and grinds them to death if below 25% health, fearing all nearby enemies", "damageTypes": ["PHYSICAL", "TRUE"], "crowdControl": ["suppression", "fear", "slow"], "isSkillshot": True, "isProjectile": True}
    }
  },
  "Varus": {
    "dmg_profile": "MIXED",
    "damage": {"physical": True, "magic": True, "burst": True, "sustained": True, "percentMaxHp": True, "percentMissingHp": True, "onHit": True, "autoAttackReliance": True},
    "mobility": {"intensity": "NONE"},
    "cc": {"root": True, "slow": True, "interrupt": True},
    "engage": {"hardEngage": True, "longRangeEngage": True, "peel": True, "counterEngage": True},
    "defense": {},
    "vision": {},
    "geo": {},
    "special": {"antiTank": True, "antiHeal": True, "lowMobilitySquishy": True},
    "abilities_meta": {
      "P": {"draftRelevance": "Living Vengeance gains attack speed upon killing units, increased heavily on champion takedowns", "damageTypes": [], "crowdControl": []},
      "Q": {"draftRelevance": "Piercing Arrow extreme range sniper arrow dealing physical damage scaling with channel and Blight procs", "damageTypes": ["PHYSICAL"], "crowdControl": [], "isSkillshot": True, "isProjectile": True, "isChanneled": True},
      "W": {"draftRelevance": "Blighted Quiver passive on-hit magic damage stacking Blight detonated for % max HP magic damage", "damageTypes": ["MAGIC"], "crowdControl": []},
      "E": {"draftRelevance": "Hail of Arrows rain of arrows inflicting 40% Grievous Wounds and lingering slow zone", "damageTypes": ["PHYSICAL"], "crowdControl": ["slow"], "isSkillshot": True},
      "R": {"draftRelevance": "Chain of Corruption projectile tendril rooting first champion hit and spreading to all nearby enemies", "damageTypes": ["MAGIC"], "crowdControl": ["root"], "isSkillshot": True, "isProjectile": True}
    }
  },
  "Vayne": {
    "dmg_profile": "TRUE",
    "damage": {"true": True, "physical": True, "burst": True, "sustained": True, "percentMaxHp": True, "autoAttackReliance": True},
    "mobility": {"dash": True, "ms": True, "intensity": "HIGH"},
    "cc": {"stun": True, "knockback": True, "displacement": True, "interrupt": True, "wallStun": True},
    "engage": {"peel": True, "diveAccess": True},
    "defense": {},
    "vision": {"stealth": True},
    "geo": {"wallInteraction": True},
    "special": {"antiTank": True, "antiDive": True, "antiCarry": True},
    "abilities_meta": {
      "P": {"draftRelevance": "Night Hunter gains up to 90 movement speed when moving toward visible enemy champions", "damageTypes": [], "crowdControl": []},
      "Q": {"draftRelevance": "Tumble short roll resetting basic attack and granting 1s invisibility when cast during Final Hour", "damageTypes": ["PHYSICAL"], "crowdControl": []},
      "W": {"draftRelevance": "Silver Bolts 3rd consecutive basic attack or ability deals % max HP true damage (cannot be mitigated)", "damageTypes": ["TRUE"], "crowdControl": []},
      "E": {"draftRelevance": "Condemn heavy crossbow bolt knocking enemy back and stunning for 1.5s if colliding with terrain wall", "damageTypes": ["PHYSICAL"], "crowdControl": ["displacement", "stun"], "isPointAndClick": True, "isProjectile": True, "isTerrainDependent": True},
      "R": {"draftRelevance": "Final Hour gains massive bonus Attack Damage, triples passive movement speed and enables Tumble invisibility", "damageTypes": [], "crowdControl": []}
    }
  },
  "Veigar": {
    "dmg_profile": "MAGIC",
    "damage": {"magic": True, "burst": True, "percentMissingHp": True, "execute": True, "abilityReliance": True},
    "mobility": {"intensity": "NONE"},
    "cc": {"stun": True, "perimeterStun": True, "interrupt": True},
    "engage": {"counterEngage": True, "peel": True, "disengage": True},
    "defense": {},
    "vision": {},
    "geo": {},
    "special": {"antiDash": True, "antiDive": True, "antiMage": True, "lowMobilitySquishy": True},
    "abilities_meta": {
      "P": {"draftRelevance": "Phenomenal Evil Power infinitely stacks Ability Power upon hitting champions and last-hitting with spells", "damageTypes": [], "crowdControl": []},
      "Q": {"draftRelevance": "Baleful Strike double-pierce skillshot bolt last hitting 2 minions or poking champions for AP stacks", "damageTypes": ["MAGIC"], "crowdControl": [], "isSkillshot": True, "isProjectile": True},
      "W": {"draftRelevance": "Dark Matter delayed cosmic meteor dealing astronomical magic burst, cooldown reduced by AP stacks", "damageTypes": ["MAGIC"], "crowdControl": [], "isSkillshot": True},
      "E": {"draftRelevance": "Event Horizon creates cage stunning any enemy touching its perimeter border for up to 2.5s and stopping dashes", "damageTypes": [], "crowdControl": ["stun", "perimeterStun"]},
      "R": {"draftRelevance": "Primordial Burst point-and-click execute missile dealing double damage based on enemy missing health", "damageTypes": ["MAGIC"], "crowdControl": [], "isPointAndClick": True, "isProjectile": True}
    }
  },
  "Velkoz": {
    "dmg_profile": "TRUE",
    "damage": {"true": True, "magic": True, "burst": True, "sustained": True, "abilityReliance": True},
    "mobility": {"intensity": "NONE"},
    "cc": {"knockup": True, "displacement": True, "slow": True, "interrupt": True},
    "engage": {"peel": True, "counterEngage": True},
    "defense": {},
    "vision": {},
    "geo": {},
    "special": {"antiTank": True, "antiSiege": True, "lowMobilitySquishy": True},
    "abilities_meta": {
      "P": {"draftRelevance": "Organic Deconstruction 3-spell stack detonates for massive true damage burst and researches targets", "damageTypes": ["TRUE"], "crowdControl": []},
      "Q": {"draftRelevance": "Plasma Fission plasma bolt splitting at 90-degree angle on recast or collision to slow and poke around waves", "damageTypes": ["MAGIC"], "crowdControl": ["slow"], "isSkillshot": True, "isProjectile": True},
      "W": {"draftRelevance": "Void Rift opens rift in ground dealing magic damage on opening and secondary delayed burst", "damageTypes": ["MAGIC"], "crowdControl": [], "isSkillshot": True},
      "E": {"draftRelevance": "Tectonic Disruption circular plasma explosion knocking up and displacing nearby enemies", "damageTypes": ["MAGIC"], "crowdControl": ["knockup", "displacement"], "isSkillshot": True},
      "R": {"draftRelevance": "Life Form Disintegration Ray channeled giant laser beam dealing true damage to Researched enemies", "damageTypes": ["MAGIC", "TRUE"], "crowdControl": ["slow"], "isChanneled": True}
    }
  },
  "Vex": {
    "dmg_profile": "MAGIC",
    "damage": {"magic": True, "burst": True, "abilityReliance": True},
    "mobility": {"dash": True, "intensity": "MEDIUM", "reset": True},
    "cc": {"fear": True, "slow": True, "interrupt": True},
    "engage": {"hardEngage": True, "diveAccess": True, "peel": True, "counterEngage": True},
    "defense": {"shield": True},
    "vision": {},
    "geo": {},
    "special": {"antiDash": True, "antiCarry": True, "antiDive": True},
    "abilities_meta": {
      "P": {"draftRelevance": "Doom 'n Gloom interrupts dashes and inflicts Fear on next basic ability; marks dashing enemies for burst", "damageTypes": ["MAGIC"], "crowdControl": ["fear"]},
      "Q": {"draftRelevance": "Mistral Bolt wave accelerating into fast high damage piercing missile", "damageTypes": ["MAGIC"], "crowdControl": [], "isSkillshot": True, "isProjectile": True},
      "W": {"draftRelevance": "Personal Space instant circular barrier and magic shockwave triggering instant Doom fear", "damageTypes": ["MAGIC"], "crowdControl": ["fear"]},
      "E": {"draftRelevance": "Looming Darkness expanding shadow zone slowing enemies and applying Gloom marks", "damageTypes": ["MAGIC"], "crowdControl": ["slow"], "isSkillshot": True},
      "R": {"draftRelevance": "Shadow Surge extreme range missile marking enemy champion and allowing recast dash that resets on takedown", "damageTypes": ["MAGIC"], "crowdControl": [], "isSkillshot": True, "isProjectile": True}
    }
  },
  "Vi": {
    "dmg_profile": "PHYSICAL",
    "damage": {"physical": True, "burst": True, "percentMaxHp": True, "abilityReliance": True},
    "mobility": {"dash": True, "intensity": "MEDIUM"},
    "cc": {"knockup": True, "displacement": True, "suppression": True, "interrupt": True},
    "engage": {"hardEngage": True, "diveAccess": True, "backlineAccess": True, "peel": True},
    "defense": {"shield": True},
    "vision": {},
    "geo": {},
    "special": {"antiCarry": True, "antiTank": True, "antiDive": True},
    "abilities_meta": {
      "P": {"draftRelevance": "Blast Shield passive barrier absorbing percentage of max health when landing an ability", "damageTypes": [], "crowdControl": []},
      "Q": {"draftRelevance": "Vault Breaker charging punch dashing forward to knock back, damage and interrupt champions", "damageTypes": ["PHYSICAL"], "crowdControl": ["displacement", "knockup"], "isChanneled": True},
      "W": {"draftRelevance": "Denting Blows every 3rd attack shreds 20% enemy armor, deals % max HP physical damage and grants attack speed", "damageTypes": ["PHYSICAL"], "crowdControl": []},
      "E": {"draftRelevance": "Relentless Force resets basic attack sending shockwave cone through target to damage enemies behind", "damageTypes": ["PHYSICAL"], "crowdControl": []},
      "R": {"draftRelevance": "Cease and Desist unstoppable lock-on charge knocking aside all enemies in path and slamming target airborne", "damageTypes": ["PHYSICAL"], "crowdControl": ["suppression", "knockup"], "isPointAndClick": True}
    }
  },
  "Viego": {
    "dmg_profile": "PHYSICAL",
    "damage": {"physical": True, "magic": True, "burst": True, "sustained": True, "percentCurrentHp": True, "execute": True, "onHit": True, "autoAttackReliance": True},
    "mobility": {"dash": True, "blink": True, "ms": True, "intensity": "HIGH", "reset": True},
    "cc": {"stun": True, "slow": True, "displacement": True, "interrupt": True},
    "engage": {"diveAccess": True, "backlineAccess": True},
    "defense": {"invulnerability": True, "selfHealing": True, "untargetability": True},
    "vision": {"camouflage": True},
    "geo": {"wallInteraction": True},
    "special": {"antiCarry": True, "possessionReset": True},
    "abilities_meta": {
      "P": {"draftRelevance": "Sovereign's Domination possesses fallen enemy champions healing Viego and copying their abilities and items", "damageTypes": [], "crowdControl": []},
      "Q": {"draftRelevance": "Blade of the Ruined King % current health on-hit passive and stabbing forward strike", "damageTypes": ["PHYSICAL"], "crowdControl": [], "isSkillshot": True},
      "W": {"draftRelevance": "Spectral Maw charging dash releasing spectral mist stun to first enemy struck", "damageTypes": ["MAGIC"], "crowdControl": ["stun"], "isSkillshot": True, "isProjectile": True, "isChanneled": True},
      "E": {"draftRelevance": "Harrowed Path spreads mist along terrain walls entering camouflage and gaining attack/movespeed", "damageTypes": [], "crowdControl": [], "isTerrainDependent": True},
      "R": {"draftRelevance": "Heartbreaker blinks and strikes lowest health champion knocking back nearby enemies and executing", "damageTypes": ["PHYSICAL"], "crowdControl": ["displacement", "slow"]}
    }
  },
  "Viktor": {
    "dmg_profile": "MAGIC",
    "damage": {"magic": True, "burst": True, "sustained": True, "abilityReliance": True},
    "mobility": {"ms": True, "intensity": "LOW"},
    "cc": {"stun": True, "slow": True, "silence": True, "interrupt": True},
    "engage": {"peel": True, "counterEngage": True, "aoeInitiation": True},
    "defense": {"shield": True},
    "vision": {},
    "geo": {},
    "special": {"antiDive": True, "antiChannel": True, "lowMobilitySquishy": True},
    "abilities_meta": {
      "P": {"draftRelevance": "Glorious Evolution gathers Hex fragments on takedowns to permanently augment all basic spells", "damageTypes": [], "crowdControl": []},
      "Q": {"draftRelevance": "Siphon Power fires dart granting shield and empowering next basic attack with heavy magic burst and MS", "damageTypes": ["MAGIC"], "crowdControl": [], "isPointAndClick": True, "isProjectile": True},
      "W": {"draftRelevance": "Gravity Field deployment zone slowing enemies and stunning them if remaining inside for 1.5s", "damageTypes": [], "crowdControl": ["stun", "slow"]},
      "E": {"draftRelevance": "Death Ray vector-targeted laser beam carving through minion waves and leaving explosive aftershock", "damageTypes": ["MAGIC"], "crowdControl": [], "isSkillshot": True},
      "R": {"draftRelevance": "Chaos Storm summons hovering singularity instantly interrupting enemy channels and discharging AOE magic bursts", "damageTypes": ["MAGIC"], "crowdControl": ["silence"]}
    }
  },
  "Vladimir": {
    "dmg_profile": "MAGIC",
    "damage": {"magic": True, "burst": True, "sustained": True, "abilityReliance": True},
    "mobility": {"ms": True, "intensity": "LOW"},
    "cc": {"slow": True},
    "engage": {"diveAccess": True, "aoeInitiation": True},
    "defense": {"untargetability": True, "selfHealing": True},
    "vision": {},
    "geo": {},
    "special": {"antiDive": True, "antiBurst": True},
    "abilities_meta": {
      "P": {"draftRelevance": "Crimson Pact converts bonus Health into AP and bonus AP into bonus Health", "damageTypes": [], "crowdControl": []},
      "Q": {"draftRelevance": "Transfusion point-and-click life drain with Crimson Rush empowering damage and massive missing health heal", "damageTypes": ["MAGIC"], "crowdControl": [], "isPointAndClick": True},
      "W": {"draftRelevance": "Sanguine Pool sinks into pool of blood becoming untargetable for 2s while slowing and healing", "damageTypes": ["MAGIC"], "crowdControl": ["slow"]},
      "E": {"draftRelevance": "Tides of Blood channeled health sacrifice discharging 360-degree wave of blood missiles", "damageTypes": ["MAGIC"], "crowdControl": ["slow"], "isChanneled": True},
      "R": {"draftRelevance": "Hemoplague infects enemies causing them to take 10% amplified damage before detonating in massive heal burst", "damageTypes": ["MAGIC"], "crowdControl": []}
    }
  },
  "Volibear": {
    "dmg_profile": "MIXED",
    "damage": {"physical": True, "magic": True, "burst": True, "sustained": True, "percentMissingHp": True, "abilityReliance": True},
    "mobility": {"ms": True, "leap": True, "intensity": "MEDIUM"},
    "cc": {"stun": True, "slow": True, "interrupt": True},
    "engage": {"hardEngage": True, "diveAccess": True, "peel": True},
    "defense": {"shield": True, "selfHealing": True},
    "vision": {},
    "geo": {},
    "special": {"antiDive": True, "towerDisable": True, "inflatedResistancesTank": True},
    "abilities_meta": {
      "P": {"draftRelevance": "The Relentless Storm basic attacks stack attack speed, triggering chain lightning magic damage at 5 stacks", "damageTypes": ["MAGIC"], "crowdControl": []},
      "Q": {"draftRelevance": "Thundering Smash quadrupedal sprint gaining movespeed toward enemies and stunning target on hit", "damageTypes": ["PHYSICAL"], "crowdControl": ["stun"]},
      "W": {"draftRelevance": "Frenzied Maul wounds target with bite, second bite dealing 50% amplified damage and healing missing health", "damageTypes": ["PHYSICAL"], "crowdControl": [], "isPointAndClick": True},
      "E": {"draftRelevance": "Sky Splitter summons lightning storm slowing enemies and granting Volibear a massive shield", "damageTypes": ["MAGIC"], "crowdControl": ["slow"], "isSkillshot": True},
      "R": {"draftRelevance": "Stormbringer leaps into air gaining bonus health, attack range, and disabling enemy turrets for 3-5 seconds", "damageTypes": ["PHYSICAL"], "crowdControl": ["slow"], "isSkillshot": True}
    }
  },
  "Warwick": {
    "dmg_profile": "MIXED",
    "damage": {"magic": True, "physical": True, "burst": True, "sustained": True, "percentMaxHp": True, "autoAttackReliance": True},
    "mobility": {"leap": True, "ms": True, "intensity": "MEDIUM", "unstoppableMovement": True},
    "cc": {"suppression": True, "fear": True, "interrupt": True},
    "engage": {"hardEngage": True, "diveAccess": True, "peel": True},
    "defense": {"damageReduction": True, "selfHealing": True, "ccImmunity": True},
    "vision": {"trueSight": True},
    "geo": {},
    "special": {"antiCarry": True, "antiDive": True},
    "abilities_meta": {
      "P": {"draftRelevance": "Eternal Hunger basic attacks deal bonus magic damage and heal Warwick for 100-250% when below 50% HP", "damageTypes": ["MAGIC"], "crowdControl": []},
      "Q": {"draftRelevance": "Jaws of the Beast lunges biting for % max HP magic damage, holding attaches to target following dashes/flashes", "damageTypes": ["MAGIC"], "crowdControl": [], "isPointAndClick": True},
      "W": {"draftRelevance": "Blood Hunt senses low health enemies gaining global trails, massive out-of-combat movespeed and attack speed", "damageTypes": [], "crowdControl": []},
      "E": {"draftRelevance": "Primal Howl reduces all incoming damage by up to 55% with second cast fearing all surrounding enemies", "damageTypes": [], "crowdControl": ["fear"]},
      "R": {"draftRelevance": "Infinite Duress unstoppable leap suppressing target for 1.5s while applying 3 on-hit strikes and 100% healing", "damageTypes": ["MAGIC"], "crowdControl": ["suppression"], "isSkillshot": True}
    }
  },
  "Xayah": {
    "dmg_profile": "PHYSICAL",
    "damage": {"physical": True, "burst": True, "sustained": True, "autoAttackReliance": True},
    "mobility": {"ms": True, "intensity": "LOW"},
    "cc": {"root": True},
    "engage": {"peel": True, "counterEngage": True},
    "defense": {"untargetability": True},
    "vision": {},
    "geo": {},
    "special": {"antiDive": True, "antiCarry": True},
    "abilities_meta": {
      "P": {"draftRelevance": "Clean Cuts basic attacks pierce through enemies and leave feathers on ground", "damageTypes": ["PHYSICAL"], "crowdControl": []},
      "Q": {"draftRelevance": "Double Daggers throws 2 feather daggers dealing physical damage and dropping feathers", "damageTypes": ["PHYSICAL"], "crowdControl": [], "isSkillshot": True, "isProjectile": True},
      "W": {"draftRelevance": "Deadly Plumage attack speed and damage buff, grants movement speed on basic attacks and buffs nearby Rakan", "damageTypes": ["PHYSICAL"], "crowdControl": []},
      "E": {"draftRelevance": "Bladecaller pulls all grounded feathers back, dealing physical burst and rooting targets hit by 3+ feathers", "damageTypes": ["PHYSICAL"], "crowdControl": ["root"]},
      "R": {"draftRelevance": "Featherstorm leaps into air becoming untargetable for 1.5s and raining 5 feathers in a cone", "damageTypes": ["PHYSICAL"], "crowdControl": []}
    }
  },
  "Xerath": {
    "dmg_profile": "MAGIC",
    "damage": {"magic": True, "burst": True, "abilityReliance": True},
    "mobility": {"intensity": "NONE"},
    "cc": {"stun": True, "slow": True, "interrupt": True},
    "engage": {"peel": True, "counterEngage": True, "longRangeEngage": True},
    "defense": {},
    "vision": {},
    "geo": {},
    "special": {"antiSiege": True, "lowMobilitySquishy": True},
    "abilities_meta": {
      "P": {"draftRelevance": "Mana Surge periodic basic attack restoring massive mana, doubled when striking champions", "damageTypes": [], "crowdControl": []},
      "Q": {"draftRelevance": "Arcanopulse charging long-range beam piercing in line for extreme poke damage", "damageTypes": ["MAGIC"], "crowdControl": [], "isSkillshot": True, "isChanneled": True},
      "W": {"draftRelevance": "Eye of Destruction cosmic explosion slowing enemies by up to 90% and dealing 50% extra in epicenter", "damageTypes": ["MAGIC"], "crowdControl": ["slow"], "isSkillshot": True},
      "E": {"draftRelevance": "Shocking Orb linear orb projectile stunning first enemy hit for up to 2.25s based on travel distance", "damageTypes": ["MAGIC"], "crowdControl": ["stun"], "isSkillshot": True, "isProjectile": True},
      "R": {"draftRelevance": "Rite of the Arcane immobilizes Xerath to fire up to 5 extreme range artillery barrages (5000 range)", "damageTypes": ["MAGIC"], "crowdControl": [], "isChanneled": True, "isSkillshot": True}
    }
  },
  "XinZhao": {
    "dmg_profile": "PHYSICAL",
    "damage": {"physical": True, "magic": True, "burst": True, "sustained": True, "percentCurrentHp": True, "autoAttackReliance": True},
    "mobility": {"dash": True, "intensity": "MEDIUM"},
    "cc": {"knockup": True, "knockback": True, "displacement": True, "slow": True, "interrupt": True},
    "engage": {"hardEngage": True, "diveAccess": True, "peel": True},
    "defense": {"projectileBlock": True, "selfHealing": True, "invulnerability": True},
    "vision": {},
    "geo": {},
    "special": {"antiRanged": True, "antiCarry": True, "antiDive": True},
    "abilities_meta": {
      "P": {"draftRelevance": "Determination 3rd attack deals bonus damage and heals Xin Zhao for scaling missing health", "damageTypes": ["PHYSICAL"], "crowdControl": []},
      "Q": {"draftRelevance": "Three Talon Strike empowers next 3 attacks with bonus physical damage, reducing CDR and knocking up on 3rd", "damageTypes": ["PHYSICAL"], "crowdControl": ["knockup"]},
      "W": {"draftRelevance": "Wind Becomes Lightning slashing arc and long-range thrust challenging target and slowing", "damageTypes": ["PHYSICAL"], "crowdControl": ["slow"], "isSkillshot": True},
      "E": {"draftRelevance": "Audacious Charge long-range dash to challenged target gaining attack speed and slowing target", "damageTypes": ["MAGIC"], "crowdControl": ["slow"], "isPointAndClick": True},
      "R": {"draftRelevance": "Crescent Guard sweeping spear knocking back non-challenged enemies and granting damage immunity from outside circle", "damageTypes": ["PHYSICAL"], "crowdControl": ["displacement", "knockback"]}
    }
  },
  "Yasuo": {
    "dmg_profile": "PHYSICAL",
    "damage": {"physical": True, "burst": True, "sustained": True, "autoAttackReliance": True},
    "mobility": {"dash": True, "intensity": "HIGH"},
    "cc": {"knockup": True, "interrupt": True, "airborneRequirement": True},
    "engage": {"hardEngage": True, "diveAccess": True, "backlineAccess": True},
    "defense": {"projectileBlock": True, "shield": True},
    "vision": {},
    "geo": {},
    "special": {"antiProjectile": True, "antiRanged": True, "antiCarry": True},
    "abilities_meta": {
      "P": {"draftRelevance": "Way of the Wanderer doubles critical strike chance and generates Flow shield upon taking damage", "damageTypes": [], "crowdControl": []},
      "Q": {"draftRelevance": "Steel Tempest linear thrust gathering storm stacks to fire Q3 tornado knocking up enemies in path", "damageTypes": ["PHYSICAL"], "crowdControl": ["knockup"], "isSkillshot": True, "isProjectile": True},
      "W": {"draftRelevance": "Wind Wall impassable wind barrier completely destroying all incoming enemy projectiles for 4s", "damageTypes": [], "crowdControl": []},
      "E": {"draftRelevance": "Sweeping Blade dashes through enemy units gaining ramping damage with unique cooldown per target", "damageTypes": ["MAGIC"], "crowdControl": [], "isPointAndClick": True},
      "R": {"draftRelevance": "Last Breath blinks to airborne enemies suspending them in air, dealing damage and gaining 50% bonus armor pen", "damageTypes": ["PHYSICAL"], "crowdControl": ["knockup"], "isPointAndClick": True}
    }
  },
  "Yone": {
    "dmg_profile": "MIXED",
    "damage": {"physical": True, "magic": True, "true": True, "burst": True, "sustained": True, "percentMaxHp": True, "autoAttackReliance": True},
    "mobility": {"dash": True, "blink": True, "ms": True, "intensity": "HIGH"},
    "cc": {"knockup": True, "displacement": True, "interrupt": True},
    "engage": {"hardEngage": True, "diveAccess": True, "backlineAccess": True, "aoeInitiation": True},
    "defense": {"shield": True},
    "vision": {},
    "geo": {},
    "special": {"antiCarry": True, "antiDive": True},
    "abilities_meta": {
      "P": {"draftRelevance": "Way of the Hunter doubles critical strike chance and alternates attacks dealing 50% magic damage", "damageTypes": ["MAGIC", "PHYSICAL"], "crowdControl": []},
      "Q": {"draftRelevance": "Mortal Steel linear thrust generating Gathering Storm to dash forward on Q3 and knock up enemies", "damageTypes": ["PHYSICAL"], "crowdControl": ["knockup"], "isSkillshot": True},
      "W": {"draftRelevance": "Spirit Cleave sweeping crescent dealing % max HP physical/magic damage and granting scaling shield", "damageTypes": ["PHYSICAL", "MAGIC"], "crowdControl": [], "isSkillshot": True},
      "E": {"draftRelevance": "Soul Unbound leaves body in spirit form gaining ramping MS and snapping back to deal 25-35% true damage repeat", "damageTypes": ["TRUE"], "crowdControl": []},
      "R": {"draftRelevance": "Fate Sealed unstoppable blink strike sweeping all enemies in line together and knocking them airborne", "damageTypes": ["PHYSICAL", "MAGIC"], "crowdControl": ["displacement", "knockup"], "isSkillshot": True}
    }
  },
  "Yorick": {
    "dmg_profile": "PHYSICAL",
    "damage": {"physical": True, "magic": True, "sustained": True, "percentMaxHp": True, "autoAttackReliance": True},
    "mobility": {"intensity": "NONE"},
    "cc": {"slow": True},
    "engage": {"peel": False},
    "defense": {"selfHealing": True},
    "vision": {},
    "geo": {"terrainCreation": True, "wallCreation": True},
    "special": {"antiSplitPush": True, "antiSiege": True, "towerShred": True},
    "abilities_meta": {
      "P": {"draftRelevance": "Shepherd of Souls spawns graves from fallen units to summon Mist Walkers pushing lanes", "damageTypes": ["PHYSICAL"], "crowdControl": []},
      "Q": {"draftRelevance": "Last Rites empowered shovel strike healing Yorick and digging grave, awakening ghouls", "damageTypes": ["PHYSICAL"], "crowdControl": []},
      "W": {"draftRelevance": "Dark Procession creates circular destructible corpse wall trapping champions inside", "damageTypes": [], "crowdControl": [], "isTerrainDependent": True},
      "E": {"draftRelevance": "Mourning Mist throws glob of Black Mist marking enemies, slowing them and commanding ghoul leap attack", "damageTypes": ["MAGIC"], "crowdControl": ["slow"], "isSkillshot": True, "isProjectile": True},
      "R": {"draftRelevance": "Maiden of the Mist summons Maiden permanently pushing lane and dealing % max HP magic damage procs", "damageTypes": ["MAGIC"], "crowdControl": []}
    }
  },
  "Yunara": {
    "dmg_profile": "MIXED",
    "damage": {"physical": True, "magic": True, "sustained": True, "autoAttackReliance": True},
    "mobility": {"dash": True, "intensity": "MEDIUM"},
    "cc": {"slow": True},
    "engage": {"peel": True},
    "defense": {},
    "vision": {},
    "geo": {},
    "special": {"antiDive": True},
    "abilities_meta": {
      "P": {"draftRelevance": "Cultivation of Spirit weaves spiritual energy into attack cadence", "damageTypes": ["MAGIC"], "crowdControl": []},
      "Q": {"draftRelevance": "Arc of Judgment / Ruin fires twin spirit arcs piercing through targets", "damageTypes": ["PHYSICAL", "MAGIC"], "crowdControl": [], "isSkillshot": True, "isProjectile": True},
      "W": {"draftRelevance": "Kanmei's Steps / Untouchable Shadow dashes into spirit stance gaining attack speed", "damageTypes": [], "crowdControl": []},
      "E": {"draftRelevance": "Spiritual binding slowing enemies in tethered zone", "damageTypes": ["MAGIC"], "crowdControl": ["slow"]},
      "R": {"draftRelevance": "Transcend One's Self unleashes ancestral spirit empowering all basic attacks with explosive AP DPS", "damageTypes": ["MAGIC"], "crowdControl": []}
    }
  },
  "Yuumi": {
    "dmg_profile": "MAGIC",
    "damage": {"magic": True, "abilityReliance": True},
    "mobility": {"dash": True, "intensity": "LOW"},
    "cc": {"root": True, "slow": True, "interrupt": True},
    "engage": {"peel": True, "counterEngage": True},
    "defense": {"untargetability": True, "allyHealing": True, "shield": True},
    "vision": {},
    "geo": {},
    "special": {"enchanterSteroid": True},
    "abilities_meta": {
      "P": {"draftRelevance": "Fop Paws basic attacks against champions grant a shield and restore mana to Yuumi and Best Friend", "damageTypes": [], "crowdControl": []},
      "Q": {"draftRelevance": "Prowling Projectile steerable missile slowing targets and granting on-hit damage to ally", "damageTypes": ["MAGIC"], "crowdControl": ["slow"], "isSkillshot": True, "isProjectile": True},
      "W": {"draftRelevance": "You and Me! permanently attaches to ally granting untargetability and adaptive force share", "damageTypes": [], "crowdControl": [], "isPointAndClick": True},
      "E": {"draftRelevance": "Zoomies grants shield, attack speed and movement speed to attached ally", "damageTypes": [], "crowdControl": []},
      "R": {"draftRelevance": "Final Chapter channels 5 waves of magical pages healing allies and applying stacking wave slow/root", "damageTypes": ["MAGIC"], "crowdControl": ["root", "slow"], "isChanneled": True}
    }
  },
  "Zaahen": {
    "dmg_profile": "PHYSICAL",
    "damage": {"physical": True, "burst": True, "sustained": True, "percentMaxHp": True, "abilityReliance": True},
    "mobility": {"dash": True, "intensity": "MEDIUM", "linearCharge": True},
    "cc": {"knockup": True, "displacement": True, "slow": True, "interrupt": True},
    "engage": {"hardEngage": True, "diveAccess": True},
    "defense": {"selfHealing": True, "damageReduction": True},
    "vision": {},
    "geo": {},
    "special": {"antiCarry": True, "antiDive": True},
    "abilities_meta": {
      "P": {"draftRelevance": "Unsundered Will accumulates fury in battle to empower physical strikes with lifesteal", "damageTypes": ["PHYSICAL"], "crowdControl": []},
      "Q": {"draftRelevance": "The Darkin Glaive sweeps broad glaive arc cleaving physical damage and slowing", "damageTypes": ["PHYSICAL"], "crowdControl": ["slow"], "isSkillshot": True},
      "W": {"draftRelevance": "Dreaded Return pulls chain back dragging target closer and grounding briefly", "damageTypes": ["PHYSICAL"], "crowdControl": ["displacement"], "isSkillshot": True},
      "E": {"draftRelevance": "Aureate Rush dashing shoulder barge granting temporary damage reduction", "damageTypes": ["PHYSICAL"], "crowdControl": []},
      "R": {"draftRelevance": "Grim Deliverance unstoppable charge leaping forward and slamming glaive for % max HP execute", "damageTypes": ["PHYSICAL"], "crowdControl": ["knockup"], "isSkillshot": True}
    }
  },
  "Zac": {
    "dmg_profile": "MAGIC",
    "damage": {"magic": True, "burst": True, "percentMaxHp": True, "abilityReliance": True},
    "mobility": {"leap": True, "intensity": "HIGH"},
    "cc": {"knockup": True, "displacement": True, "slow": True, "interrupt": True},
    "engage": {"hardEngage": True, "longRangeEngage": True, "diveAccess": True, "aoeInitiation": True, "peel": True},
    "defense": {"selfHealing": True},
    "vision": {},
    "geo": {"wallInteraction": True},
    "special": {"antiDive": True, "antiCarry": True, "inflatedResistancesTank": True},
    "abilities_meta": {
      "P": {"draftRelevance": "Cell Division revives upon fatal damage into 4 blobs and drops chunks to heal upon landing spells", "damageTypes": [], "crowdControl": []},
      "Q": {"draftRelevance": "Stretching Strikes double-arm punch slamming two targets into each other for knockup", "damageTypes": ["MAGIC"], "crowdControl": ["displacement", "knockup"], "isSkillshot": True},
      "W": {"draftRelevance": "Unstable Matter erupts dealing % max HP magic damage, cooldown reduced by picking up blobs", "damageTypes": ["MAGIC"], "crowdControl": []},
      "E": {"draftRelevance": "Elastic Slingshot charges extreme range jump from fog of war knocking up all enemies on impact", "damageTypes": ["MAGIC"], "crowdControl": ["knockup"], "isChanneled": True},
      "R": {"draftRelevance": "Let's Bounce! bounces 4 times knocking up enemies and disrupting enemy team positioning", "damageTypes": ["MAGIC"], "crowdControl": ["knockup", "slow"]}
    }
  },
  "Zed": {
    "dmg_profile": "PHYSICAL",
    "damage": {"physical": True, "magic": True, "burst": True, "percentMaxHp": True, "execute": True, "abilityReliance": True},
    "mobility": {"blink": True, "intensity": "HIGH"},
    "cc": {"slow": True},
    "engage": {"diveAccess": True, "backlineAccess": True},
    "defense": {"untargetability": True},
    "vision": {},
    "geo": {},
    "special": {"antiCarry": True},
    "abilities_meta": {
      "P": {"draftRelevance": "Contempt for the Weak basic attacks deal % max HP magic damage against targets below 50% health", "damageTypes": ["MAGIC"], "crowdControl": []},
      "Q": {"draftRelevance": "Razor Shuriken throws shuriken from Zed and shadows dealing heavy physical damage", "damageTypes": ["PHYSICAL"], "crowdControl": [], "isSkillshot": True, "isProjectile": True},
      "W": {"draftRelevance": "Living Shadow creates shadow clone copying spells with recast swapping positions with shadow", "damageTypes": [], "crowdControl": []},
      "E": {"draftRelevance": "Shadow Slash circular shadow strike slowing enemies struck by shadow clone and reducing W cooldown", "damageTypes": ["PHYSICAL"], "crowdControl": ["slow"]},
      "R": {"draftRelevance": "Death Mark becomes untargetable and marks target, detonating after 3 seconds for % of accumulated damage dealt", "damageTypes": ["PHYSICAL"], "crowdControl": [], "isPointAndClick": True}
    }
  },
  "Zeri": {
    "dmg_profile": "PHYSICAL",
    "damage": {"physical": True, "magic": True, "burst": True, "sustained": True, "autoAttackReliance": True},
    "mobility": {"dash": True, "ms": True, "intensity": "HIGH"},
    "cc": {"slow": True},
    "engage": {"diveAccess": True},
    "defense": {"shield": True},
    "vision": {},
    "geo": {"terrainTraversal": True, "wallInteraction": True},
    "special": {"antiDive": True, "antiShield": True},
    "abilities_meta": {
      "P": {"draftRelevance": "Living Battery absorbs shields to gain movement speed when shielded by allies or damaging enemy shields", "damageTypes": [], "crowdControl": []},
      "Q": {"draftRelevance": "Burst Fire basic attack is a 7-shot skillshot burst treated as attack; right-click is magic zap execute", "damageTypes": ["PHYSICAL", "MAGIC"], "crowdControl": [], "isSkillshot": True},
      "W": {"draftRelevance": "Ultrashock Laser electric pulse through air slowing target; converts into giant laser beam through walls", "damageTypes": ["PHYSICAL"], "crowdControl": ["slow"], "isSkillshot": True, "isTerrainDependent": True},
      "E": {"draftRelevance": "Spark Surge short dash that vaults over and slides along entire terrain walls infinitely", "damageTypes": [], "crowdControl": [], "isTerrainDependent": True},
      "R": {"draftRelevance": "Lightning Crash nova burst discharging electric chain lightning and infinitely stacking movement speed in combat", "damageTypes": ["MAGIC"], "crowdControl": []}
    }
  },
  "Ziggs": {
    "dmg_profile": "MAGIC",
    "damage": {"magic": True, "burst": True, "abilityReliance": True},
    "mobility": {"leap": True, "intensity": "LOW"},
    "cc": {"knockback": True, "displacement": True, "slow": True, "interrupt": True},
    "engage": {"peel": True, "counterEngage": True},
    "defense": {},
    "vision": {},
    "geo": {},
    "special": {"antiSiege": True, "towerExecute": True, "lowMobilitySquishy": True},
    "abilities_meta": {
      "P": {"draftRelevance": "Short Fuse empowered basic attack dealing bonus magic damage, doubled against enemy towers", "damageTypes": ["MAGIC"], "crowdControl": []},
      "Q": {"draftRelevance": "Bouncing Bomb bouncing explosive bomb clearing waves and poking at extreme range", "damageTypes": ["MAGIC"], "crowdControl": [], "isSkillshot": True, "isProjectile": True},
      "W": {"draftRelevance": "Satchel Charge explosive charge knocking Ziggs and enemies back, and instantly executing towers below 25-35% HP", "damageTypes": ["MAGIC"], "crowdControl": ["displacement", "knockback"]},
      "E": {"draftRelevance": "Hexplosive Minefield field of proximity mines heavily slowing and damaging enemies walking through", "damageTypes": ["MAGIC"], "crowdControl": ["slow"]},
      "R": {"draftRelevance": "Mega Inferno Bomb extreme range giant bomb dealing massive AP damage across entire teamfight zones", "damageTypes": ["MAGIC"], "crowdControl": [], "isSkillshot": True}
    }
  },
  "Zilean": {
    "dmg_profile": "MAGIC",
    "damage": {"magic": True, "burst": True, "abilityReliance": True},
    "mobility": {"ms": True, "intensity": "MEDIUM"},
    "cc": {"stun": True, "slow": True, "interrupt": True},
    "engage": {"counterEngage": True, "peel": True, "disengage": True},
    "defense": {"allyRescue": True, "revive": True},
    "vision": {},
    "geo": {},
    "special": {"antiDive": True, "enchanterSteroid": True, "lowMobilitySquishy": True},
    "abilities_meta": {
      "P": {"draftRelevance": "Time in a Bottle stores experience granting level ups to allied champions in lane", "damageTypes": [], "crowdControl": []},
      "Q": {"draftRelevance": "Time Bomb attaches ticking bomb to units; landing 2nd bomb detonates both instantly for AOE stun", "damageTypes": ["MAGIC"], "crowdControl": ["stun"], "isSkillshot": True},
      "W": {"draftRelevance": "Rewind reduces all basic ability cooldowns by 10 seconds allowing double bomb combo", "damageTypes": [], "crowdControl": []},
      "E": {"draftRelevance": "Time Warp grants ally up to 99% movement speed or slows enemy champion by 99% for 2.5s", "damageTypes": [], "crowdControl": ["slow"], "isPointAndClick": True},
      "R": {"draftRelevance": "Chrono Shift protective temporal seal reviving target ally upon fatal damage with high health", "damageTypes": [], "crowdControl": [], "isPointAndClick": True}
    }
  },
  "Zoe": {
    "dmg_profile": "MAGIC",
    "damage": {"magic": True, "true": True, "burst": True, "abilityReliance": True},
    "mobility": {"blink": True, "ms": True, "intensity": "MEDIUM"},
    "cc": {"sleep": True, "drowsy": True, "slow": True, "interrupt": True},
    "engage": {"longRangeEngage": True, "pick": True},
    "defense": {},
    "vision": {},
    "geo": {"wallInteraction": True},
    "special": {"antiCarry": True, "spellSteal": True, "lowMobilitySquishy": True},
    "abilities_meta": {
      "P": {"draftRelevance": "More Sparkles! ability casts empower next basic attack with magic damage", "damageTypes": ["MAGIC"], "crowdControl": []},
      "Q": {"draftRelevance": "Paddle Star star missile redirected mid-flight dealing astronomical damage scaling with distance traveled", "damageTypes": ["MAGIC"], "crowdControl": [], "isSkillshot": True, "isProjectile": True},
      "W": {"draftRelevance": "Spell Thief collects Summoner Spell and item active shards used by enemies to cast them with bonus MS", "damageTypes": ["MAGIC"], "crowdControl": []},
      "E": {"draftRelevance": "Sleepy Trouble Bubble bubble drowsy/sleeping target, traveling infinitely through walls and doubling next damage", "damageTypes": ["MAGIC", "TRUE"], "crowdControl": ["sleep", "slow"], "isSkillshot": True, "isProjectile": True, "isTerrainDependent": True},
      "R": {"draftRelevance": "Portal Jump blinks to target location for 1 second before snapping back to origin", "damageTypes": [], "crowdControl": []}
    }
  },
  "Zyra": {
    "dmg_profile": "MAGIC",
    "damage": {"magic": True, "burst": True, "sustained": True, "abilityReliance": True},
    "mobility": {"intensity": "NONE"},
    "cc": {"knockup": True, "root": True, "slow": True, "interrupt": True},
    "engage": {"peel": True, "counterEngage": True, "disengage": True, "aoeInitiation": True},
    "defense": {},
    "vision": {"scouting": True},
    "geo": {},
    "special": {"antiDive": True, "antiEngage": True, "antiSiege": True, "lowMobilitySquishy": True},
    "abilities_meta": {
      "P": {"draftRelevance": "Garden of Thorns periodically spawns seeds around Zyra blooming into Thorn Spitter / Vine Lasher plants", "damageTypes": ["MAGIC"], "crowdControl": []},
      "Q": {"draftRelevance": "Deadly Spines line of thorns blooming Thorn Spitter ranged plants", "damageTypes": ["MAGIC"], "crowdControl": [], "isSkillshot": True},
      "W": {"draftRelevance": "Rampant Growth plants up to 2 targeted seeds granting vision in brush", "damageTypes": [], "crowdControl": []},
      "E": {"draftRelevance": "Grasping Roots forward root vines piercing through units to root and blooming Vine Lasher slow plants", "damageTypes": ["MAGIC"], "crowdControl": ["root", "slow"], "isSkillshot": True, "isProjectile": True},
      "R": {"draftRelevance": "Stranglethorns colossal thicket dealing magic damage, enraging plants and knocking up all enemies after 2s", "damageTypes": ["MAGIC"], "crowdControl": ["knockup"]}
    }
  }
}
