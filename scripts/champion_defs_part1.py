# Part 1: Champions Aatrox to Gwen (43 champions)

DEFS_PART1 = {
  "Aatrox": {
    "dmg_profile": "PHYSICAL",
    "damage": {"physical": True, "burst": True, "sustained": True, "percentMaxHp": True, "abilityReliance": True},
    "mobility": {"dash": True, "ms": True, "intensity": "LOW"},
    "cc": {"knockup": True, "slow": True, "displacement": True, "interrupt": True},
    "engage": {"softEngage": True, "peel": True, "diveAccess": True},
    "defense": {"selfHealing": True, "damageReduction": False},
    "vision": {},
    "geo": {},
    "special": {"antiCarry": True, "antiDive": True},
    "abilities_meta": {
      "P": {"draftRelevance": "% max HP physical strike and innate self healing", "damageTypes": ["PHYSICAL"], "crowdControl": []},
      "Q": {"draftRelevance": "3-cast sweetspot edge knockups for zoning and lane prio", "damageTypes": ["PHYSICAL"], "crowdControl": ["knockup"], "isSkillshot": True},
      "W": {"draftRelevance": "Tether zone slow and displacement pull if enemy fails to exit", "damageTypes": ["PHYSICAL"], "crowdControl": ["slow", "displacement"], "isSkillshot": True, "isProjectile": True},
      "E": {"draftRelevance": "Short repositioning dash that resets basic attack and passive healing", "damageTypes": [], "crowdControl": []},
      "R": {"draftRelevance": "Massive self healing amplification, movement speed and AD steroid on takedowns", "damageTypes": [], "crowdControl": ["fear"]}
    }
  },
  "Ahri": {
    "dmg_profile": "MAGIC",
    "damage": {"magic": True, "true": True, "burst": True, "abilityReliance": True},
    "mobility": {"dash": True, "ms": True, "intensity": "HIGH", "reset": True},
    "cc": {"charm": True, "slow": True, "interrupt": True},
    "engage": {"softEngage": True, "peel": True, "diveAccess": True, "backlineAccess": True},
    "defense": {"selfHealing": True},
    "vision": {},
    "geo": {},
    "special": {"antiCarry": True, "antiDive": True},
    "abilities_meta": {
      "P": {"draftRelevance": "Sustained healing on minion and champion takedowns", "damageTypes": [], "crowdControl": []},
      "Q": {"draftRelevance": "Orb waveclear dealing magic on outward pass and true damage on return", "damageTypes": ["MAGIC", "TRUE"], "crowdControl": [], "isSkillshot": True, "isProjectile": True},
      "W": {"draftRelevance": "Fox-fire auto-targeting magic burst and decaying movement speed boost", "damageTypes": ["MAGIC"], "crowdControl": [], "isProjectile": True},
      "E": {"draftRelevance": "Skillshot Charm that cancels enemy dashes and grants damage amplification", "damageTypes": ["MAGIC"], "crowdControl": ["charm"], "isSkillshot": True, "isProjectile": True, "interrupt": True},
      "R": {"draftRelevance": "Triple dash repositioning with takedown resets for extreme teamfight elusiveness", "damageTypes": ["MAGIC"], "crowdControl": [], "isProjectile": True}
    }
  },
  "Akali": {
    "dmg_profile": "MAGIC",
    "damage": {"magic": True, "physical": True, "burst": True, "execute": True, "abilityReliance": True},
    "mobility": {"dash": True, "leap": True, "ms": True, "intensity": "HIGH"},
    "cc": {"slow": True, "microStun": True, "interrupt": True},
    "engage": {"hardEngage": True, "diveAccess": True, "backlineAccess": True},
    "defense": {"untargetability": False},
    "vision": {"stealth": True},
    "geo": {},
    "special": {"antiCarry": True, "antiDive": True},
    "abilities_meta": {
      "P": {"draftRelevance": "Ring crossing movement speed and empowered long reach auto-attack", "damageTypes": ["MAGIC"], "crowdControl": []},
      "Q": {"draftRelevance": "Five Point Strike fan poke and slow at tip range", "damageTypes": ["MAGIC"], "crowdControl": ["slow"], "isSkillshot": True},
      "W": {"draftRelevance": "Twilight Shroud obscurity granting invisibility, energy restoration and movement speed", "damageTypes": [], "crowdControl": []},
      "E": {"draftRelevance": "Shuriken Flip backward flip and global recast dash to marked target", "damageTypes": ["MAGIC"], "crowdControl": [], "isSkillshot": True, "isProjectile": True},
      "R": {"draftRelevance": "Perfect Execution double dash with micro-stun on R1 and execute magic burst on R2", "damageTypes": ["PHYSICAL", "MAGIC"], "crowdControl": ["microStun"], "isSkillshot": True}
    }
  },
  "Akshan": {
    "dmg_profile": "PHYSICAL",
    "damage": {"physical": True, "burst": True, "sustained": True, "onHit": True, "autoAttackReliance": True},
    "mobility": {"dash": True, "ms": True, "intensity": "HIGH", "reset": True},
    "cc": {},
    "engage": {"backlineAccess": True},
    "defense": {"shield": True},
    "vision": {"camouflage": True},
    "geo": {"wallInteraction": True},
    "special": {"antiCarry": True},
    "abilities_meta": {
      "P": {"draftRelevance": "Double tap basic attacks with cancellation yielding shield and bonus MS", "damageTypes": ["PHYSICAL"], "crowdControl": []},
      "Q": {"draftRelevance": "Avengerang boomerang revealing and extending reach on unit hits", "damageTypes": ["PHYSICAL"], "crowdControl": [], "isSkillshot": True, "isProjectile": True},
      "W": {"draftRelevance": "Going Rogue camouflage near terrain and unique ally resurrection on Scoundrel kill", "damageTypes": [], "crowdControl": []},
      "E": {"draftRelevance": "Heroic Swing terrain hookshot rotation with takedown reset for dive mobility", "damageTypes": ["PHYSICAL"], "crowdControl": [], "isTerrainDependent": True},
      "R": {"draftRelevance": "Comeuppance channeled lock-on execution bullets blockable by structures/units", "damageTypes": ["PHYSICAL"], "crowdControl": [], "isChanneled": True, "isPointAndClick": True, "isProjectile": True}
    }
  },
  "Alistar": {
    "dmg_profile": "MAGIC",
    "damage": {"magic": True, "abilityReliance": True},
    "mobility": {"dash": True, "intensity": "LOW"},
    "cc": {"knockup": True, "knockback": True, "displacement": True, "stun": True, "interrupt": True},
    "engage": {"hardEngage": True, "disengage": True, "peel": True, "counterEngage": True, "diveAccess": True},
    "defense": {"damageReduction": True, "allyHealing": True, "selfHealing": True},
    "vision": {},
    "geo": {},
    "special": {"antiDive": True, "antiEngage": True, "antiCarry": True},
    "abilities_meta": {
      "P": {"draftRelevance": "Triumphant Roar team passive healing upon nearby enemy deaths", "damageTypes": [], "crowdControl": []},
      "Q": {"draftRelevance": "Pulverize instant AOE airborne knockup for teamfight initiation or peel", "damageTypes": ["MAGIC"], "crowdControl": ["knockup"]},
      "W": {"draftRelevance": "Headbutt point-and-click displacement knockback comboed with Q or used for peel", "damageTypes": ["MAGIC"], "crowdControl": ["knockback"], "isPointAndClick": True},
      "E": {"draftRelevance": "Trample ghosting magic pulse stacking into empowered stun auto-attack", "damageTypes": ["MAGIC"], "crowdControl": ["stun"]},
      "R": {"draftRelevance": "Unbreakable Will cleanses all CC on cast and grants 55-75% flat damage reduction for diving", "damageTypes": [], "crowdControl": []}
    }
  },
  "Ambessa": {
    "dmg_profile": "PHYSICAL",
    "damage": {"physical": True, "burst": True, "sustained": True, "abilityReliance": True},
    "mobility": {"dash": True, "intensity": "HIGH"},
    "cc": {"suppression": True, "slow": True, "stun": True, "interrupt": True},
    "engage": {"hardEngage": True, "diveAccess": True, "backlineAccess": True},
    "defense": {"shield": True},
    "vision": {},
    "geo": {},
    "special": {"antiCarry": True, "antiDive": True},
    "abilities_meta": {
      "P": {"draftRelevance": "Drakehound Step issuing rapid repositioning dash after every spell cast", "damageTypes": ["PHYSICAL"], "crowdControl": []},
      "Q": {"draftRelevance": "Cunning Sweep crescent cleave chaining into forward slam", "damageTypes": ["PHYSICAL"], "crowdControl": [], "isSkillshot": True},
      "W": {"draftRelevance": "Repudiation frontal shield and heavy shockwave slam", "damageTypes": ["PHYSICAL"], "crowdControl": [], "isSkillshot": True},
      "E": {"draftRelevance": "Lacerate sweeping whip strike slowing enemies in radius", "damageTypes": ["PHYSICAL"], "crowdControl": ["slow"]},
      "R": {"draftRelevance": "Public Execution long-range blink suppressing and slamming priority target", "damageTypes": ["PHYSICAL"], "crowdControl": ["suppression", "stun"], "isPointAndClick": True}
    }
  },
  "Amumu": {
    "dmg_profile": "MAGIC",
    "damage": {"magic": True, "true": True, "sustained": True, "percentMaxHp": True, "abilityReliance": True},
    "mobility": {"dash": True, "intensity": "LOW"},
    "cc": {"stun": True, "root": True, "interrupt": True},
    "engage": {"hardEngage": True, "aoeInitiation": True, "counterEngage": True, "peel": True},
    "defense": {"damageReduction": True},
    "vision": {},
    "geo": {},
    "special": {"antiDive": True, "antiTank": True, "antiEngage": True},
    "abilities_meta": {
      "P": {"draftRelevance": "Cursed Touch causes targets to take 10% bonus true damage from all magic sources", "damageTypes": ["TRUE"], "crowdControl": []},
      "Q": {"draftRelevance": "Bandage Toss 2-charge skillshot stun pulling Amumu to target", "damageTypes": ["MAGIC"], "crowdControl": ["stun"], "isSkillshot": True, "isProjectile": True},
      "W": {"draftRelevance": "Despair toggle aura dealing continuous % max HP magic damage", "damageTypes": ["MAGIC"], "crowdControl": []},
      "E": {"draftRelevance": "Tantrum passive flat physical damage reduction and reset on taking basic attacks", "damageTypes": ["MAGIC"], "crowdControl": []},
      "R": {"draftRelevance": "Curse of the Sad Mummy massive AOE stun and disarm decisive for teamfight drafts", "damageTypes": ["MAGIC"], "crowdControl": ["stun"]}
    }
  },
  "Anivia": {
    "dmg_profile": "MAGIC",
    "damage": {"magic": True, "burst": True, "sustained": True, "abilityReliance": True},
    "mobility": {"intensity": "NONE"},
    "cc": {"stun": True, "slow": True, "interrupt": True},
    "engage": {"disengage": True, "peel": True, "counterEngage": True},
    "defense": {"selfHealing": False},
    "vision": {},
    "geo": {"terrainCreation": True, "wallCreation": True},
    "special": {"antiSiege": True, "antiDive": True, "antiEngage": True, "lowMobilitySquishy": True},
    "abilities_meta": {
      "P": {"draftRelevance": "Rebirth reviving Anivia into egg upon fatal damage with resistance bonuses", "damageTypes": [], "crowdControl": []},
      "Q": {"draftRelevance": "Flash Frost slow projectile with manual detonation for double damage and AOE stun", "damageTypes": ["MAGIC"], "crowdControl": ["stun", "slow"], "isSkillshot": True, "isProjectile": True},
      "W": {"draftRelevance": "Crystallize creates impassable ice wall cutting off choke points and isolating targets", "damageTypes": [], "crowdControl": [], "isTerrainDependent": True},
      "E": {"draftRelevance": "Frostbite targeted spike dealing double critical magic damage against chilled targets", "damageTypes": ["MAGIC"], "crowdControl": [], "isPointAndClick": True, "isProjectile": True},
      "R": {"draftRelevance": "Glacial Storm channeled continuous expanding blizzard slowing and chilling for waveclear", "damageTypes": ["MAGIC"], "crowdControl": ["slow"], "isChanneled": True}
    }
  },
  "Annie": {
    "dmg_profile": "MAGIC",
    "damage": {"magic": True, "burst": True, "abilityReliance": True},
    "mobility": {"ms": True, "intensity": "NONE"},
    "cc": {"stun": True, "interrupt": True},
    "engage": {"hardEngage": True, "aoeInitiation": True, "counterEngage": True, "peel": True},
    "defense": {"shield": True, "damageReduction": True},
    "vision": {},
    "geo": {},
    "special": {"antiCarry": True, "antiDive": True},
    "abilities_meta": {
      "P": {"draftRelevance": "Pyromania charges causing next offensive spell to instantly stun targets", "damageTypes": [], "crowdControl": ["stun"]},
      "Q": {"draftRelevance": "Disintegrate targeted fireball refunding mana and cooldown on minion execute", "damageTypes": ["MAGIC"], "crowdControl": [], "isPointAndClick": True, "isProjectile": True},
      "W": {"draftRelevance": "Incinerate cone magic burst triggering instant AOE stun", "damageTypes": ["MAGIC"], "crowdControl": [], "isSkillshot": True},
      "E": {"draftRelevance": "Molten Shield targeted shield granting movement speed and reflecting magic damage", "damageTypes": ["MAGIC"], "crowdControl": [], "isPointAndClick": True},
      "R": {"draftRelevance": "Summon: Tibbers instant massive AOE magic burst stun and persistent burn pet", "damageTypes": ["MAGIC"], "crowdControl": ["stun"]}
    }
  },
  "Aphelios": {
    "dmg_profile": "PHYSICAL",
    "damage": {"physical": True, "magic": True, "burst": True, "sustained": True, "onHit": True, "autoAttackReliance": True},
    "mobility": {"ms": True, "intensity": "NONE"},
    "cc": {"root": True, "slow": True},
    "engage": {"longRangeEngage": True, "peel": True},
    "defense": {"selfHealing": True, "shield": True},
    "vision": {},
    "geo": {},
    "special": {"antiCarry": True, "lowMobilitySquishy": True},
    "abilities_meta": {
      "P": {"draftRelevance": "The Hitman and the Seer 5-weapon arsenal cycling distinct strategic properties", "damageTypes": ["PHYSICAL"], "crowdControl": []},
      "Q": {"draftRelevance": "Weapon active abilities (snipe, lifesteal run, Gravitum root, turret placement, wave AOE)", "damageTypes": ["PHYSICAL", "MAGIC"], "crowdControl": ["root", "slow"]},
      "W": {"draftRelevance": "Phase weapon swap alternating main and off-hand arms", "damageTypes": [], "crowdControl": []},
      "E": {"draftRelevance": "Weapon queue indicator showing upcoming weapon in rotation", "damageTypes": [], "crowdControl": []},
      "R": {"draftRelevance": "Moonlight Vigil long range projectile cluster exploding with main weapon secondary effect", "damageTypes": ["PHYSICAL"], "crowdControl": ["root", "slow"], "isSkillshot": True, "isProjectile": True}
    }
  },
  "Ashe": {
    "dmg_profile": "PHYSICAL",
    "damage": {"physical": True, "magic": True, "sustained": True, "autoAttackReliance": True},
    "mobility": {"intensity": "NONE"},
    "cc": {"stun": True, "slow": True, "interrupt": True},
    "engage": {"hardEngage": True, "longRangeEngage": True, "peel": True, "counterEngage": True},
    "defense": {},
    "vision": {"globalVision": True, "scouting": True, "reveal": True},
    "geo": {},
    "special": {"antiDive": True, "antiCarry": True, "lowMobilitySquishy": True},
    "abilities_meta": {
      "P": {"draftRelevance": "Frost Shot basic attacks inherently slow and deal bonus damage to frosted targets", "damageTypes": ["PHYSICAL"], "crowdControl": ["slow"]},
      "Q": {"draftRelevance": "Ranger's Focus flurry attack speed steroid delivering heavy sustained DPS", "damageTypes": ["PHYSICAL"], "crowdControl": []},
      "W": {"draftRelevance": "Volley wide cone projectile poke and lane zoning slow", "damageTypes": ["PHYSICAL"], "crowdControl": ["slow"], "isSkillshot": True, "isProjectile": True},
      "E": {"draftRelevance": "Hawkshot global map scouting revealing fog of war and tracking enemy jungler pathing", "damageTypes": [], "crowdControl": []},
      "R": {"draftRelevance": "Enchanted Crystal Arrow global projectile stun decisive for pick comp and cross-map initiation", "damageTypes": ["MAGIC"], "crowdControl": ["stun", "slow"], "isSkillshot": True, "isProjectile": True}
    }
  },
  "AurelionSol": {
    "dmg_profile": "MAGIC",
    "damage": {"magic": True, "burst": True, "sustained": True, "percentMaxHp": True, "abilityReliance": True},
    "mobility": {"flight": True, "ms": True, "intensity": "LOW"},
    "cc": {"knockup": True, "slow": True, "displacement": True, "interrupt": True},
    "engage": {"counterEngage": True, "disengage": True, "aoeInitiation": True},
    "defense": {},
    "vision": {},
    "geo": {"terrainTraversal": True},
    "special": {"antiSiege": True, "antiTank": True, "antiDive": True},
    "abilities_meta": {
      "P": {"draftRelevance": "Cosmic Creator infinite Stardust scaling amplifying all ability sizes and execution thresholds", "damageTypes": ["MAGIC"], "crowdControl": []},
      "Q": {"draftRelevance": "Breath of Light continuous channeled % max HP magic beam melting frontlines", "damageTypes": ["MAGIC"], "crowdControl": [], "isChanneled": True},
      "W": {"draftRelevance": "Astral Flight unobstructed terrain traversal allowing roaming while casting Q", "damageTypes": [], "crowdControl": []},
      "E": {"draftRelevance": "Singularity black hole vortex pulling enemies to center and executing below HP threshold", "damageTypes": ["MAGIC"], "crowdControl": ["displacement", "slow"]},
      "R": {"draftRelevance": "Falling Star / The Skies Descend massive shockwave knockup wiping teamfights", "damageTypes": ["MAGIC"], "crowdControl": ["knockup", "slow"], "isSkillshot": True}
    }
  },
  "Aurora": {
    "dmg_profile": "MAGIC",
    "damage": {"magic": True, "burst": True, "percentMaxHp": True, "abilityReliance": True},
    "mobility": {"leap": True, "ms": True, "intensity": "HIGH"},
    "cc": {"slow": True, "displacement": True},
    "engage": {"hardEngage": True, "aoeInitiation": True, "diveAccess": True},
    "defense": {"untargetability": False},
    "vision": {"stealth": True},
    "geo": {"terrainTraversal": True},
    "special": {"antiCarry": True, "antiEngage": True},
    "abilities_meta": {
      "P": {"draftRelevance": "Spirit Abjuration 3-hit stack dealing % max HP magic damage and boosting movement speed", "damageTypes": ["MAGIC"], "crowdControl": []},
      "Q": {"draftRelevance": "Twofold Hex curse marking targets and second cast drawing spirits back", "damageTypes": ["MAGIC"], "crowdControl": [], "isSkillshot": True},
      "W": {"draftRelevance": "Across the Veil hopping invisibility and reset on champion takedowns", "damageTypes": [], "crowdControl": []},
      "E": {"draftRelevance": "The Weirding backward hop slow blast used for kiting and peel", "damageTypes": ["MAGIC"], "crowdControl": ["slow"], "isSkillshot": True},
      "R": {"draftRelevance": "Between Worlds trapping enemies inside spirit ring and teleporting Aurora across borders", "damageTypes": ["MAGIC"], "crowdControl": ["displacement", "slow"]}
    }
  },
  "Azir": {
    "dmg_profile": "MAGIC",
    "damage": {"magic": True, "burst": True, "sustained": True, "abilityReliance": True},
    "mobility": {"dash": True, "intensity": "MEDIUM"},
    "cc": {"knockback": True, "slow": True, "interrupt": True},
    "engage": {"hardEngage": True, "disengage": True, "peel": True, "counterEngage": True, "aoeInitiation": True},
    "defense": {"shield": True},
    "vision": {},
    "geo": {"terrainCreation": True, "wallCreation": True},
    "special": {"antiDive": True, "antiEngage": True, "antiSiege": True},
    "abilities_meta": {
      "P": {"draftRelevance": "Disc of the Sun raises temporary Sun Disc turret over ruined towers for siege control", "damageTypes": ["PHYSICAL"], "crowdControl": []},
      "Q": {"draftRelevance": "Conquering Sands commands Sand Soldiers to dash and slow enemies", "damageTypes": ["MAGIC"], "crowdControl": ["slow"], "isSkillshot": True},
      "W": {"draftRelevance": "Arise! summons untargetable Sand Soldiers to deliver high range continuous AP DPS", "damageTypes": ["MAGIC"], "crowdControl": []},
      "E": {"draftRelevance": "Shifting Sands dashes Azir to a soldier granting a shield and enabling Shurima Shuffle", "damageTypes": ["MAGIC"], "crowdControl": []},
      "R": {"draftRelevance": "Emperor's Divide impassable phalanx wall knocking back enemies and blocking advances", "damageTypes": ["MAGIC"], "crowdControl": ["knockback"], "isTerrainDependent": True}
    }
  },
  "Bard": {
    "dmg_profile": "MAGIC",
    "damage": {"magic": True, "burst": True, "abilityReliance": True},
    "mobility": {"ms": True, "intensity": "LOW"},
    "cc": {"stun": True, "slow": True, "stasis": True, "interrupt": True},
    "engage": {"longRangeEngage": True, "disengage": True, "peel": True, "counterEngage": True},
    "defense": {"allyHealing": True, "selfHealing": True, "invulnerability": True},
    "vision": {},
    "geo": {"wallInteraction": True},
    "special": {"antiDive": True, "antiSiege": True},
    "abilities_meta": {
      "P": {"draftRelevance": "Traveler's Call chimes provide roaming movement speed and Meep empowered splash slow", "damageTypes": ["MAGIC"], "crowdControl": ["slow"]},
      "Q": {"draftRelevance": "Cosmic Binding skillshot piercing one target to stun on second unit or wall collision", "damageTypes": ["MAGIC"], "crowdControl": ["stun", "slow"], "isSkillshot": True, "isProjectile": True, "isTerrainDependent": True},
      "W": {"draftRelevance": "Caretaker's Shrine healing shrines providing sustaining movespeed boosts", "damageTypes": [], "crowdControl": []},
      "E": {"draftRelevance": "Magical Journey opens one-way portal through any wall terrain for team roams", "damageTypes": [], "crowdControl": [], "isTerrainDependent": True},
      "R": {"draftRelevance": "Tempered Fate long range AOE Golden Stasis freezing champions, towers and monsters for 2.5s", "damageTypes": [], "crowdControl": ["stasis"], "isSkillshot": True}
    }
  },
  "Belveth": {
    "dmg_profile": "MIXED",
    "damage": {"physical": True, "true": True, "sustained": True, "onHit": True, "autoAttackReliance": True},
    "mobility": {"dash": True, "intensity": "HIGH"},
    "cc": {"knockup": True, "slow": True, "interrupt": True},
    "engage": {"diveAccess": True, "counterEngage": True},
    "defense": {"damageReduction": True, "selfHealing": True},
    "vision": {},
    "geo": {},
    "special": {"antiTank": True, "antiCarry": True, "antiSplitPush": True},
    "abilities_meta": {
      "P": {"draftRelevance": "Death in Lavender infinite attack speed scaling without attack speed cap", "damageTypes": ["TRUE"], "crowdControl": []},
      "Q": {"draftRelevance": "Void Surge 4 directional dashes each on independent cooldowns triggering on-hits", "damageTypes": ["PHYSICAL"], "crowdControl": []},
      "W": {"draftRelevance": "Above and Below tail slam knocking up enemies and resetting Q direction", "damageTypes": ["MAGIC"], "crowdControl": ["knockup", "slow"], "isSkillshot": True},
      "E": {"draftRelevance": "Royal Maelstrom channel granting high damage reduction, lifesteal and slashing strikes", "damageTypes": ["PHYSICAL"], "crowdControl": [], "isChanneled": True},
      "R": {"draftRelevance": "Endless Banquet consumes coral to assume True Form with bonus HP, MS, attack range and Remora spawns", "damageTypes": ["TRUE"], "crowdControl": ["slow"]}
    }
  },
  "Blitzcrank": {
    "dmg_profile": "MAGIC",
    "damage": {"magic": True, "burst": True, "abilityReliance": True},
    "mobility": {"ms": True, "intensity": "LOW"},
    "cc": {"knockup": True, "displacement": True, "silence": True, "interrupt": True},
    "engage": {"hardEngage": True, "longRangeEngage": True, "peel": True},
    "defense": {"shield": True},
    "vision": {},
    "geo": {},
    "special": {"antiCarry": True, "antiDive": True, "antiChannel": True},
    "abilities_meta": {
      "P": {"draftRelevance": "Mana Barrier emergency shield triggered upon falling below 30% HP", "damageTypes": [], "crowdControl": []},
      "Q": {"draftRelevance": "Rocket Grab premier long-range hook displacement isolating enemy priority targets", "damageTypes": ["MAGIC"], "crowdControl": ["displacement"], "isSkillshot": True, "isProjectile": True},
      "W": {"draftRelevance": "Overdrive sudden movement speed and attack speed burst followed by decaying slow", "damageTypes": [], "crowdControl": []},
      "E": {"draftRelevance": "Power Fist empowered basic attack knocking target into air", "damageTypes": ["PHYSICAL"], "crowdControl": ["knockup"]},
      "R": {"draftRelevance": "Static Field instant AOE silence that breaks active enemy shields", "damageTypes": ["MAGIC"], "crowdControl": ["silence"]}
    }
  },
  "Brand": {
    "dmg_profile": "MAGIC",
    "damage": {"magic": True, "burst": True, "sustained": True, "percentMaxHp": True, "abilityReliance": True},
    "mobility": {"intensity": "NONE"},
    "cc": {"stun": True, "slow": True, "interrupt": True},
    "engage": {"counterEngage": True, "aoeInitiation": True},
    "defense": {},
    "vision": {},
    "geo": {},
    "special": {"antiTank": True, "antiDive": True, "lowMobilitySquishy": True},
    "abilities_meta": {
      "P": {"draftRelevance": "Blaze % max HP burn stacking up to 3 to detonate in massive teamfight AOE", "damageTypes": ["MAGIC"], "crowdControl": []},
      "Q": {"draftRelevance": "Sear linear skillshot projectile stunning targets already ablaze", "damageTypes": ["MAGIC"], "crowdControl": ["stun"], "isSkillshot": True, "isProjectile": True},
      "W": {"draftRelevance": "Pillar of Flame delayed AOE eruption dealing bonus damage to blazed targets", "damageTypes": ["MAGIC"], "crowdControl": [], "isSkillshot": True},
      "E": {"draftRelevance": "Conflagration point-and-click fire blast spreading Blaze to nearby clusters", "damageTypes": ["MAGIC"], "crowdControl": [], "isPointAndClick": True},
      "R": {"draftRelevance": "Pyroclasm fire tornado bouncing up to 5 times between champions and slowing them", "damageTypes": ["MAGIC"], "crowdControl": ["slow"], "isPointAndClick": True, "isProjectile": True}
    }
  },
  "Braum": {
    "dmg_profile": "MAGIC",
    "damage": {"magic": True, "abilityReliance": True},
    "mobility": {"dash": True, "intensity": "LOW"},
    "cc": {"stun": True, "knockup": True, "slow": True, "interrupt": True},
    "engage": {"counterEngage": True, "disengage": True, "peel": True},
    "defense": {"projectileBlock": True, "damageReduction": True, "shield": True},
    "vision": {},
    "geo": {},
    "special": {"antiProjectile": True, "antiDive": True, "antiEngage": True},
    "abilities_meta": {
      "P": {"draftRelevance": "Concussive Blows team-stacking passive that stuns target upon reaching 4 hits", "damageTypes": ["MAGIC"], "crowdControl": ["stun"]},
      "Q": {"draftRelevance": "Winter's Bite skillshot poke dealing magic damage and applying heavy slow + passive stack", "damageTypes": ["MAGIC"], "crowdControl": ["slow"], "isSkillshot": True, "isProjectile": True},
      "W": {"draftRelevance": "Stand Behind Me leaps to ally and grants both bonus Armor and Magic Resist", "damageTypes": [], "crowdControl": [], "isPointAndClick": True},
      "E": {"draftRelevance": "Unbreakable shield completely negating first incoming damage and intercepting projectiles with DR", "damageTypes": [], "crowdControl": []},
      "R": {"draftRelevance": "Glacial Fissure ground slam knocking up first champion and leaving continuous slow zone", "damageTypes": ["MAGIC"], "crowdControl": ["knockup", "slow"], "isSkillshot": True}
    }
  },
  "Briar": {
    "dmg_profile": "PHYSICAL",
    "damage": {"physical": True, "burst": True, "sustained": True, "abilityReliance": True},
    "mobility": {"dash": True, "leap": True, "ms": True, "intensity": "HIGH"},
    "cc": {"stun": True, "knockback": True, "fear": True, "interrupt": True, "wallStun": True},
    "engage": {"hardEngage": True, "longRangeEngage": True, "diveAccess": True},
    "defense": {"selfHealing": True, "damageReduction": True},
    "vision": {},
    "geo": {"wallInteraction": True},
    "special": {"antiCarry": True, "antiDive": True},
    "abilities_meta": {
      "P": {"draftRelevance": "Crimson Curse passive stacking bleed that increases Briar's healing based on missing HP", "damageTypes": ["PHYSICAL"], "crowdControl": []},
      "Q": {"draftRelevance": "Head Rush target leap stunning enemy and reducing their physical resistances", "damageTypes": ["PHYSICAL"], "crowdControl": ["stun"], "isPointAndClick": True},
      "W": {"draftRelevance": "Blood Frenzy berserk state forcing auto-targeting and chomp execute healing", "damageTypes": ["PHYSICAL"], "crowdControl": []},
      "E": {"draftRelevance": "Chilling Scream channeled knockback and wall stun that cleanses berserk and restores health", "damageTypes": ["MAGIC"], "crowdControl": ["knockback", "stun"], "isChanneled": True, "isSkillshot": True, "isTerrainDependent": True},
      "R": {"draftRelevance": "Certain Death semi-global projectile causing Briar to fly across map and fear nearby enemies", "damageTypes": ["PHYSICAL", "MAGIC"], "crowdControl": ["fear"], "isSkillshot": True, "isProjectile": True}
    }
  },
  "Caitlyn": {
    "dmg_profile": "PHYSICAL",
    "damage": {"physical": True, "burst": True, "sustained": True, "autoAttackReliance": True},
    "mobility": {"dash": True, "intensity": "LOW"},
    "cc": {"root": True, "slow": True},
    "engage": {"disengage": True, "peel": True},
    "defense": {},
    "vision": {"reveal": True},
    "geo": {},
    "special": {"antiDive": True, "antiSiege": True},
    "abilities_meta": {
      "P": {"draftRelevance": "Headshot massive basic attack critical burst amplified by traps and net hits", "damageTypes": ["PHYSICAL"], "crowdControl": []},
      "Q": {"draftRelevance": "Piltover Peacemaker piercing rifle shot for early wave push and poke", "damageTypes": ["PHYSICAL"], "crowdControl": [], "isSkillshot": True, "isProjectile": True},
      "W": {"draftRelevance": "Yordle Snap Trap area denial rooting enemies, revealing them and granting full range headshot", "damageTypes": [], "crowdControl": ["root"]},
      "E": {"draftRelevance": "90 Caliber Net recoil dash launching Caitlyn backward while slowing enemy hit", "damageTypes": ["MAGIC"], "crowdControl": ["slow"], "isSkillshot": True, "isProjectile": True},
      "R": {"draftRelevance": "Ace in the Hole extreme range point-and-click sniper shot that can be body-blocked", "damageTypes": ["PHYSICAL"], "crowdControl": [], "isPointAndClick": True, "isProjectile": True, "isChanneled": True}
    }
  },
  "Camille": {
    "dmg_profile": "TRUE",
    "damage": {"true": True, "physical": True, "burst": True, "percentMaxHp": True, "autoAttackReliance": True},
    "mobility": {"dash": True, "intensity": "HIGH"},
    "cc": {"stun": True, "slow": True, "interrupt": True},
    "engage": {"hardEngage": True, "diveAccess": True, "backlineAccess": True, "peel": True},
    "defense": {"shield": True, "selfHealing": True, "untargetability": True},
    "vision": {},
    "geo": {"wallInteraction": True},
    "special": {"antiCarry": True, "antiSplitPush": True},
    "abilities_meta": {
      "P": {"draftRelevance": "Adaptive Defenses basic attacking grants adaptive physical or magic shield", "damageTypes": [], "crowdControl": []},
      "Q": {"draftRelevance": "Precision Protocol converts 100% of second strike damage into true damage burst", "damageTypes": ["PHYSICAL", "TRUE"], "crowdControl": []},
      "W": {"draftRelevance": "Tactical Sweep sweeping cone dealing % max HP physical damage and healing Camille", "damageTypes": ["PHYSICAL"], "crowdControl": ["slow"], "isSkillshot": True},
      "E": {"draftRelevance": "Hookshot grapples to wall and launches long-range dash stunning enemy champions", "damageTypes": ["PHYSICAL"], "crowdControl": ["stun"], "isSkillshot": True, "isTerrainDependent": True},
      "R": {"draftRelevance": "The Hextech Ultimatum untargetable leap locking target inside inescapable perimeter zone", "damageTypes": ["MAGIC"], "crowdControl": ["displacement"], "isPointAndClick": True}
    }
  },
  "Cassiopeia": {
    "dmg_profile": "MAGIC",
    "damage": {"magic": True, "burst": True, "sustained": True, "abilityReliance": True},
    "mobility": {"ms": True, "intensity": "NONE"},
    "cc": {"grounding": True, "stun": True, "slow": True, "interrupt": True},
    "engage": {"counterEngage": True, "disengage": True, "peel": True},
    "defense": {"selfHealing": True},
    "vision": {},
    "geo": {},
    "special": {"antiDash": True, "antiDive": True, "antiEngage": True, "lowMobilitySquishy": True},
    "abilities_meta": {
      "P": {"draftRelevance": "Serpentine Grace gains movement speed per level but cannot purchase boots items", "damageTypes": [], "crowdControl": []},
      "Q": {"draftRelevance": "Noxious Blast poison blast granting explosive decaying movement speed", "damageTypes": ["MAGIC"], "crowdControl": [], "isSkillshot": True},
      "W": {"draftRelevance": "Miasma grounding poison puddle preventing all dashes, blinks and movement abilities", "damageTypes": ["MAGIC"], "crowdControl": ["grounding", "slow"], "isSkillshot": True},
      "E": {"draftRelevance": "Twin Fang rapid single-target machinegun DPS healing Cassiopeia against poisoned targets", "damageTypes": ["MAGIC"], "crowdControl": [], "isPointAndClick": True, "isProjectile": True},
      "R": {"draftRelevance": "Petrifying Gaze cone gaze stunning enemies facing her and slowing enemies facing away", "damageTypes": ["MAGIC"], "crowdControl": ["stun", "slow"], "isSkillshot": True}
    }
  },
  "Chogath": {
    "dmg_profile": "MAGIC",
    "damage": {"magic": True, "true": True, "burst": True, "percentMaxHp": True, "abilityReliance": True},
    "mobility": {"intensity": "NONE"},
    "cc": {"knockup": True, "silence": True, "slow": True, "interrupt": True},
    "engage": {"peel": True, "counterEngage": True},
    "defense": {"selfHealing": True},
    "vision": {},
    "geo": {},
    "special": {"antiChannel": True, "antiDive": True, "inflatedResistancesTank": True},
    "abilities_meta": {
      "P": {"draftRelevance": "Carnivore restores health and mana on killing units for consistent lane sustain", "damageTypes": [], "crowdControl": []},
      "Q": {"draftRelevance": "Rupture delayed ground eruption knocking up and heavily slowing targets", "damageTypes": ["MAGIC"], "crowdControl": ["knockup", "slow"], "isSkillshot": True},
      "W": {"draftRelevance": "Feral Scream wide cone silence preventing enemy spellcasting and dash escape", "damageTypes": ["MAGIC"], "crowdControl": ["silence"], "isSkillshot": True},
      "E": {"draftRelevance": "Vorpal Spikes basic attacks shoot % max HP magic spikes that slow targets", "damageTypes": ["MAGIC"], "crowdControl": ["slow"]},
      "R": {"draftRelevance": "Feast targeted true damage execute stacking permanent max health and model size", "damageTypes": ["TRUE"], "crowdControl": [], "isPointAndClick": True}
    }
  },
  "Corki": {
    "dmg_profile": "PHYSICAL",
    "damage": {"physical": True, "true": True, "burst": True, "sustained": True, "autoAttackReliance": True},
    "mobility": {"dash": True, "intensity": "MEDIUM"},
    "cc": {},
    "engage": {"backlineAccess": True},
    "defense": {},
    "vision": {"reveal": True},
    "geo": {},
    "special": {"antiTank": True, "lowMobilitySquishy": True},
    "abilities_meta": {
      "P": {"draftRelevance": "Hextech Munitions converts percentage of basic attack damage into bonus true damage", "damageTypes": ["TRUE"], "crowdControl": []},
      "Q": {"draftRelevance": "Phosphorus Bomb reveals area and deals magic damage to units in blast", "damageTypes": ["MAGIC"], "crowdControl": [], "isSkillshot": True, "isProjectile": True},
      "W": {"draftRelevance": "Valkyrie long range escape or repositioning dash leaving burning flame trail", "damageTypes": ["MAGIC"], "crowdControl": []},
      "E": {"draftRelevance": "Gatling Gun cone rapid spray shredding both enemy Armor and Magic Resist", "damageTypes": ["PHYSICAL"], "crowdControl": []},
      "R": {"draftRelevance": "Missile Barrage stores long range rocket charges with every 3rd being Big One", "damageTypes": ["PHYSICAL"], "crowdControl": [], "isSkillshot": True, "isProjectile": True}
    }
  },
  "Darius": {
    "dmg_profile": "PHYSICAL",
    "damage": {"physical": True, "true": True, "burst": True, "sustained": True, "execute": True, "autoAttackReliance": True},
    "mobility": {"ms": True, "intensity": "NONE"},
    "cc": {"displacement": True, "slow": True, "interrupt": True},
    "engage": {"peel": True, "counterEngage": True},
    "defense": {"selfHealing": True},
    "vision": {},
    "geo": {},
    "special": {"antiTank": True, "antiDive": True, "antiCarry": True},
    "abilities_meta": {
      "P": {"draftRelevance": "Hemorrhage passive stacking bleed triggering Noxian Might bonus AD at 5 stacks", "damageTypes": ["PHYSICAL"], "crowdControl": []},
      "Q": {"draftRelevance": "Decimate outer blade axe swing healing Darius based on enemy champions hit", "damageTypes": ["PHYSICAL"], "crowdControl": [], "isSkillshot": True},
      "W": {"draftRelevance": "Crippling Strike empowered basic attack applying 90% slow", "damageTypes": ["PHYSICAL"], "crowdControl": ["slow"]},
      "E": {"draftRelevance": "Apprehend passive armor penetration and cone pull displacement", "damageTypes": [], "crowdControl": ["displacement", "slow"], "isSkillshot": True},
      "R": {"draftRelevance": "Noxian Guillotine targeted true damage leap executing and resetting on kill", "damageTypes": ["TRUE"], "crowdControl": [], "isPointAndClick": True}
    }
  },
  "Diana": {
    "dmg_profile": "MAGIC",
    "damage": {"magic": True, "burst": True, "sustained": True, "abilityReliance": True},
    "mobility": {"dash": True, "intensity": "HIGH", "reset": True},
    "cc": {"knockup": True, "displacement": True, "slow": True, "interrupt": True},
    "engage": {"hardEngage": True, "diveAccess": True, "aoeInitiation": True},
    "defense": {"shield": True},
    "vision": {"reveal": True},
    "geo": {},
    "special": {"antiCarry": True, "antiDive": True},
    "abilities_meta": {
      "P": {"draftRelevance": "Moonsilver Blade grants attack speed and cleaves magic damage every 3 attacks", "damageTypes": ["MAGIC"], "crowdControl": []},
      "Q": {"draftRelevance": "Crescent Strike curving arc projectile revealing and applying Moonlight debuff", "damageTypes": ["MAGIC"], "crowdControl": [], "isSkillshot": True, "isProjectile": True},
      "W": {"draftRelevance": "Pale Cascade creates rotating orbs that detonate dealing magic damage and refreshing shield", "damageTypes": ["MAGIC"], "crowdControl": []},
      "E": {"draftRelevance": "Lunar Rush targeted dash resetting its cooldown when consuming Moonlight mark", "damageTypes": ["MAGIC"], "crowdControl": [], "isPointAndClick": True},
      "R": {"draftRelevance": "Moonfall pulls all nearby enemies, reveals them, slows them and crashes with massive AP burst", "damageTypes": ["MAGIC"], "crowdControl": ["displacement", "knockup", "slow"]}
    }
  },
  "Draven": {
    "dmg_profile": "PHYSICAL",
    "damage": {"physical": True, "burst": True, "sustained": True, "autoAttackReliance": True},
    "mobility": {"ms": True, "intensity": "LOW"},
    "cc": {"displacement": True, "slow": True, "interrupt": True},
    "engage": {"peel": True},
    "defense": {},
    "vision": {},
    "geo": {},
    "special": {"antiCarry": True, "antiChannel": True, "lowMobilitySquishy": True},
    "abilities_meta": {
      "P": {"draftRelevance": "League of Draven adoration stacks cashing out massive bonus gold upon champion kills", "damageTypes": [], "crowdControl": []},
      "Q": {"draftRelevance": "Spinning Axe catches dramatically increase basic attack physical damage burst", "damageTypes": ["PHYSICAL"], "crowdControl": []},
      "W": {"draftRelevance": "Blood Rush sudden movement speed and attack speed burst resetting upon axe catch", "damageTypes": [], "crowdControl": []},
      "E": {"draftRelevance": "Stand Aside launches axes knocking enemies aside, slowing and interrupting channels", "damageTypes": ["PHYSICAL"], "crowdControl": ["displacement", "slow"], "isSkillshot": True, "isProjectile": True},
      "R": {"draftRelevance": "Whirling Death global double-axe projectile striking across map and reversing", "damageTypes": ["PHYSICAL"], "crowdControl": [], "isSkillshot": True, "isProjectile": True}
    }
  },
  "DrMundo": {
    "dmg_profile": "PHYSICAL",
    "damage": {"physical": True, "magic": True, "sustained": True, "percentCurrentHp": True},
    "mobility": {"ms": True, "intensity": "NONE"},
    "cc": {"slow": True},
    "engage": {"softEngage": True},
    "defense": {"ccImmunity": True, "selfHealing": True},
    "vision": {},
    "geo": {},
    "special": {"antiTank": True, "inflatedResistancesTank": True},
    "abilities_meta": {
      "P": {"draftRelevance": "Goes Where He Pleases ignores next immobilizing CC, dropping canister to heal", "damageTypes": [], "crowdControl": []},
      "Q": {"draftRelevance": "Infected Bonesaw % current HP magic cleaver poke applying heavy slow", "damageTypes": ["MAGIC"], "crowdControl": ["slow"], "isSkillshot": True, "isProjectile": True},
      "W": {"draftRelevance": "Heart Zapper stores incoming damage as grey health and discharges in AOE blast", "damageTypes": ["MAGIC"], "crowdControl": []},
      "E": {"draftRelevance": "Blunt Force Trauma passive bonus AD based on missing HP and minion swatter active", "damageTypes": ["PHYSICAL"], "crowdControl": []},
      "R": {"draftRelevance": "Maximum Dosage massive instant base HP boost and explosive health regen + movement speed", "damageTypes": [], "crowdControl": []}
    }
  },
  "Ekko": {
    "dmg_profile": "MAGIC",
    "damage": {"magic": True, "burst": True, "percentMaxHp": True, "abilityReliance": True},
    "mobility": {"dash": True, "blink": True, "ms": True, "intensity": "HIGH"},
    "cc": {"stun": True, "slow": True, "interrupt": True},
    "engage": {"diveAccess": True, "backlineAccess": True, "peel": True},
    "defense": {"shield": True, "selfHealing": True, "untargetability": True},
    "vision": {},
    "geo": {},
    "special": {"antiCarry": True, "antiDive": True},
    "abilities_meta": {
      "P": {"draftRelevance": "Z-Drive Resonance 3-hit stack deals magic burst and grants massive movespeed", "damageTypes": ["MAGIC"], "crowdControl": []},
      "Q": {"draftRelevance": "Timewinder expanding temporal grenade slowing units and returning to Ekko", "damageTypes": ["MAGIC"], "crowdControl": ["slow"], "isSkillshot": True, "isProjectile": True},
      "W": {"draftRelevance": "Parallel Convergence delayed chrono-sphere granting huge shield and 2.25s stun", "damageTypes": [], "crowdControl": ["stun", "slow"], "isSkillshot": True},
      "E": {"draftRelevance": "Phase Dive roll dash followed by long-range targeted blink strike", "damageTypes": ["MAGIC"], "crowdControl": [], "isPointAndClick": True},
      "R": {"draftRelevance": "Chronobreak untargetable time rewind restoring health and detonating massive AP burst", "damageTypes": ["MAGIC"], "crowdControl": []}
    }
  },
  "Elise": {
    "dmg_profile": "MAGIC",
    "damage": {"magic": True, "burst": True, "percentCurrentHp": True, "percentMaxHp": True, "abilityReliance": True},
    "mobility": {"leap": True, "ms": True, "intensity": "MEDIUM"},
    "cc": {"stun": True, "slow": True, "interrupt": True},
    "engage": {"hardEngage": True, "diveAccess": True},
    "defense": {"untargetability": True, "selfHealing": True},
    "vision": {"scouting": True},
    "geo": {},
    "special": {"antiCarry": True, "antiDive": True},
    "abilities_meta": {
      "P": {"draftRelevance": "Spider Queen generates spiderlings providing sustained attack damage and blocking skillshots", "damageTypes": ["MAGIC"], "crowdControl": []},
      "Q": {"draftRelevance": "Neurotoxin (Human % current HP poke) / Venomous Bite (Spider % missing HP execute)", "damageTypes": ["MAGIC"], "crowdControl": [], "isPointAndClick": True},
      "W": {"draftRelevance": "Volatile Spiderling scouting homing spider / Skittering Frenzy spider attack speed", "damageTypes": ["MAGIC"], "crowdControl": [], "isSkillshot": True},
      "E": {"draftRelevance": "Cocoon skillshot stun / Rappel untargetable ascension into air for tower dive aggro drop", "damageTypes": [], "crowdControl": ["stun"], "isSkillshot": True, "isProjectile": True},
      "R": {"draftRelevance": "Spider Form transforms between ranged human mage and melee spider assassin", "damageTypes": [], "crowdControl": []}
    }
  },
  "Evelynn": {
    "dmg_profile": "MAGIC",
    "damage": {"magic": True, "burst": True, "execute": True, "percentMaxHp": True, "abilityReliance": True},
    "mobility": {"dash": True, "blink": True, "ms": True, "intensity": "MEDIUM"},
    "cc": {"charm": True, "slow": True, "interrupt": True},
    "engage": {"diveAccess": True, "backlineAccess": True},
    "defense": {"untargetability": True, "selfHealing": True},
    "vision": {"camouflage": True},
    "geo": {},
    "special": {"antiCarry": True},
    "abilities_meta": {
      "P": {"draftRelevance": "Demon Shade permanent camouflage at level 6+ and rapid out-of-combat health regeneration", "damageTypes": [], "crowdControl": []},
      "Q": {"draftRelevance": "Hate Spike skillshot dart enabling 3 rapid spikes of magic damage", "damageTypes": ["MAGIC"], "crowdControl": [], "isSkillshot": True, "isProjectile": True},
      "W": {"draftRelevance": "Allure point-and-click curse shredding magic resist and charming target on attack", "damageTypes": [], "crowdControl": ["charm", "slow"], "isPointAndClick": True},
      "E": {"draftRelevance": "Whiplash % max HP magic dash granting decaying movement speed", "damageTypes": ["MAGIC"], "crowdControl": [], "isPointAndClick": True},
      "R": {"draftRelevance": "Last Caress untargetable wide slash dealing double damage below 30% HP and blinking backward", "damageTypes": ["MAGIC"], "crowdControl": []}
    }
  },
  "Ezreal": {
    "dmg_profile": "MIXED",
    "damage": {"physical": True, "magic": True, "burst": True, "sustained": True, "onHit": True, "autoAttackReliance": True},
    "mobility": {"blink": True, "intensity": "HIGH"},
    "cc": {},
    "engage": {"disengage": True, "peel": True},
    "defense": {},
    "vision": {},
    "geo": {},
    "special": {"antiDive": True, "lowMobilitySquishy": True},
    "abilities_meta": {
      "P": {"draftRelevance": "Rising Spell Force stacking attack speed on hitting abilities", "damageTypes": [], "crowdControl": []},
      "Q": {"draftRelevance": "Mystic Shot long range skillshot applying on-hits and reducing all ability cooldowns by 1.5s", "damageTypes": ["PHYSICAL"], "crowdControl": [], "isSkillshot": True, "isProjectile": True},
      "W": {"draftRelevance": "Essence Flux orb sticking to champions or towers detonating for magic burst", "damageTypes": ["MAGIC"], "crowdControl": [], "isSkillshot": True, "isProjectile": True},
      "E": {"draftRelevance": "Arcane Shift instant blink repositioning firing homing magic dart", "damageTypes": ["MAGIC"], "crowdControl": []},
      "R": {"draftRelevance": "Trueshot Barrage global projectile wave for cross-map waveclear or teamfight damage", "damageTypes": ["MAGIC"], "crowdControl": [], "isSkillshot": True, "isProjectile": True, "isChanneled": True}
    }
  },
  "Fiddlesticks": {
    "dmg_profile": "MAGIC",
    "damage": {"magic": True, "burst": True, "sustained": True, "percentCurrentHp": True, "percentMaxHp": True, "abilityReliance": True},
    "mobility": {"blink": True, "intensity": "LOW"},
    "cc": {"fear": True, "silence": True, "slow": True, "interrupt": True},
    "engage": {"hardEngage": True, "aoeInitiation": True, "ambush": True},
    "defense": {"selfHealing": True},
    "vision": {"scouting": True},
    "geo": {},
    "special": {"antiDive": True, "antiEngage": True, "antiChannel": True},
    "abilities_meta": {
      "P": {"draftRelevance": "A Harmless Scarecrow effigies mimicking Fiddle and granting sweeping vision", "damageTypes": [], "crowdControl": []},
      "Q": {"draftRelevance": "Terrify point-and-click fear and passive AOE fear when damaging enemies unseen", "damageTypes": ["MAGIC"], "crowdControl": ["fear"], "isPointAndClick": True},
      "W": {"draftRelevance": "Bountiful Harvest multi-target channeled drain % missing HP execute heal", "damageTypes": ["MAGIC"], "crowdControl": [], "isChanneled": True},
      "E": {"draftRelevance": "Reap scythe crescent slowing enemies and silencing in center", "damageTypes": ["MAGIC"], "crowdControl": ["silence", "slow"], "isSkillshot": True},
      "R": {"draftRelevance": "Crowstorm channeled blink launching massive swirling murder of crows AOE", "damageTypes": ["MAGIC"], "crowdControl": [], "isChanneled": True}
    }
  },
  "Fiora": {
    "dmg_profile": "TRUE",
    "damage": {"true": True, "physical": True, "burst": True, "sustained": True, "percentMaxHp": True, "autoAttackReliance": True},
    "mobility": {"dash": True, "ms": True, "intensity": "HIGH"},
    "cc": {"stun": True, "slow": True, "interrupt": True},
    "engage": {"diveAccess": True, "peel": True},
    "defense": {"invulnerability": True, "selfHealing": True, "allyHealing": True},
    "vision": {},
    "geo": {},
    "special": {"antiTank": True, "antiCC": True, "antiCarry": True, "antiSplitPush": True},
    "abilities_meta": {
      "P": {"draftRelevance": "Duelist's Dance reveals vitals dealing % max HP true damage and granting movespeed + healing", "damageTypes": ["TRUE"], "crowdControl": []},
      "Q": {"draftRelevance": "Lunge short dash stabbing priority vital and reducing cooldown significantly on hit", "damageTypes": ["PHYSICAL"], "crowdControl": []},
      "W": {"draftRelevance": "Riposte parries all incoming damage and crowd control, turning enemy CC into a retaliatory stun", "damageTypes": ["MAGIC"], "crowdControl": ["stun", "slow"], "isSkillshot": True, "isProjectile": True},
      "E": {"draftRelevance": "Bladework attack speed steroid with guaranteed slow on 1st hit and critical strike on 2nd", "damageTypes": ["PHYSICAL"], "crowdControl": ["slow"]},
      "R": {"draftRelevance": "Grand Challenge reveals all 4 vitals dealing massive % true damage and spawning victory heal zone", "damageTypes": ["TRUE"], "crowdControl": [], "isPointAndClick": True}
    }
  },
  "Fizz": {
    "dmg_profile": "MAGIC",
    "damage": {"magic": True, "burst": True, "percentMissingHp": True, "abilityReliance": True},
    "mobility": {"dash": True, "intensity": "HIGH"},
    "cc": {"knockup": True, "slow": True, "interrupt": True},
    "engage": {"hardEngage": True, "diveAccess": True, "backlineAccess": True},
    "defense": {"untargetability": True, "damageReduction": True},
    "vision": {},
    "geo": {},
    "special": {"antiCarry": True},
    "abilities_meta": {
      "P": {"draftRelevance": "Nimble Fighter ignores unit collision and reduces flat incoming basic attack damage", "damageTypes": [], "crowdControl": []},
      "Q": {"draftRelevance": "Urchin Strike targeted piercing dash applying on-hit magic damage", "damageTypes": ["PHYSICAL", "MAGIC"], "crowdControl": [], "isPointAndClick": True},
      "W": {"draftRelevance": "Seastone Trident bleeding passive and empowered reset basic attack", "damageTypes": ["MAGIC"], "crowdControl": []},
      "E": {"draftRelevance": "Playful / Trickster hops onto trident becoming untargetable and splashing AOE slow", "damageTypes": ["MAGIC"], "crowdControl": ["slow"]},
      "R": {"draftRelevance": "Chum the Waters long range fish toss summoning massive shark knockup and slow", "damageTypes": ["MAGIC"], "crowdControl": ["knockup", "slow"], "isSkillshot": True, "isProjectile": True}
    }
  },
  "Galio": {
    "dmg_profile": "MAGIC",
    "damage": {"magic": True, "burst": True, "percentMaxHp": True, "abilityReliance": True},
    "mobility": {"dash": True, "intensity": "LOW"},
    "cc": {"taunt": True, "knockup": True, "interrupt": True},
    "engage": {"hardEngage": True, "counterEngage": True, "peel": True, "aoeInitiation": True},
    "defense": {"shield": True, "damageReduction": True},
    "vision": {},
    "geo": {},
    "special": {"antiDive": True, "antiEngage": True, "antiMage": True},
    "abilities_meta": {
      "P": {"draftRelevance": "Colossal Smash massive periodic AOE magic punch scaling with MR and bonus AD", "damageTypes": ["MAGIC"], "crowdControl": []},
      "Q": {"draftRelevance": "Winds of War twin wind blasts converging into % max HP magic tornado", "damageTypes": ["MAGIC"], "crowdControl": [], "isSkillshot": True, "isProjectile": True},
      "W": {"draftRelevance": "Shield of Durand magic damage shield, channeled damage reduction and AOE taunt", "damageTypes": ["MAGIC"], "crowdControl": ["taunt"], "isChanneled": True},
      "E": {"draftRelevance": "Justice Punch wind-up dash knocking up first enemy champion hit", "damageTypes": ["MAGIC"], "crowdControl": ["knockup"]},
      "R": {"draftRelevance": "Hero's Entrance semi-global jump to allied champion granting shield and knocking up enemies", "damageTypes": ["MAGIC"], "crowdControl": ["knockup"], "isPointAndClick": True}
    }
  },
  "Gangplank": {
    "dmg_profile": "PHYSICAL",
    "damage": {"physical": True, "true": True, "burst": True, "autoAttackReliance": True},
    "mobility": {"ms": True, "intensity": "NONE"},
    "cc": {"slow": True},
    "engage": {"disengage": True, "counterEngage": True},
    "defense": {"selfHealing": True, "ccCleanse": True},
    "vision": {},
    "geo": {},
    "special": {"antiSiege": True, "antiTank": True},
    "abilities_meta": {
      "P": {"draftRelevance": "Trial by Fire ignited blade dealing true damage burn and granting movement speed", "damageTypes": ["TRUE"], "crowdControl": []},
      "Q": {"draftRelevance": "Parrrley ranged gun shot applying on-hit effects and plundering Silver Serpents", "damageTypes": ["PHYSICAL"], "crowdControl": [], "isPointAndClick": True, "isProjectile": True},
      "W": {"draftRelevance": "Remove Scurvy instantly cleanses all crowd control and heals based on missing health", "damageTypes": [], "crowdControl": []},
      "E": {"draftRelevance": "Powder Keg explosive barrel chains ignoring 40% enemy armor and dealing massive critical AOE", "damageTypes": ["PHYSICAL"], "crowdControl": ["slow"]},
      "R": {"draftRelevance": "Cannon Barrage global projectile barrage slowing and shelling enemies in large radius", "damageTypes": ["MAGIC"], "crowdControl": ["slow"]}
    }
  },
  "Garen": {
    "dmg_profile": "PHYSICAL",
    "damage": {"physical": True, "true": True, "burst": True, "sustained": True, "execute": True, "autoAttackReliance": True},
    "mobility": {"ms": True, "intensity": "NONE"},
    "cc": {"silence": True, "interrupt": True},
    "engage": {"diveAccess": True},
    "defense": {"damageReduction": True, "shield": True, "selfHealing": True, "tenacity": True},
    "vision": {},
    "geo": {},
    "special": {"antiCarry": True, "antiTank": True},
    "abilities_meta": {
      "P": {"draftRelevance": "Perseverance extreme out-of-combat passive health regeneration", "damageTypes": [], "crowdControl": []},
      "Q": {"draftRelevance": "Decisive Strike breaks slows, grants movement speed and silences target on next hit", "damageTypes": ["PHYSICAL"], "crowdControl": ["silence"]},
      "W": {"draftRelevance": "Courage passive armor/MR stacking and active shield with 60% tenacity and DR", "damageTypes": [], "crowdControl": []},
      "E": {"draftRelevance": "Judgment rapid sword spin shredding enemy armor by 25% after 6 hits", "damageTypes": ["PHYSICAL"], "crowdControl": []},
      "R": {"draftRelevance": "Demacian Justice targeted true damage execute scaling with enemy missing health", "damageTypes": ["TRUE"], "crowdControl": [], "isPointAndClick": True}
    }
  },
  "Gnar": {
    "dmg_profile": "PHYSICAL",
    "damage": {"physical": True, "magic": True, "burst": True, "sustained": True, "percentMaxHp": True, "autoAttackReliance": True},
    "mobility": {"leap": True, "ms": True, "intensity": "MEDIUM"},
    "cc": {"stun": True, "slow": True, "knockback": True, "displacement": True, "interrupt": True, "wallStun": True},
    "engage": {"hardEngage": True, "aoeInitiation": True, "peel": True},
    "defense": {"selfHealing": False},
    "vision": {},
    "geo": {"wallInteraction": True},
    "special": {"antiTank": True, "antiDive": True},
    "abilities_meta": {
      "P": {"draftRelevance": "Rage Gene transforms between mobile ranged Mini Gnar and CC juggernaut Mega Gnar", "damageTypes": [], "crowdControl": []},
      "Q": {"draftRelevance": "Boomerang Throw (Mini slow poke) / Boulder Toss (Mega heavy projectile slow)", "damageTypes": ["PHYSICAL"], "crowdControl": ["slow"], "isSkillshot": True, "isProjectile": True},
      "W": {"draftRelevance": "Hyper (Mini % max HP magic 3-hit stack) / Wallop (Mega telegraph AOE stun)", "damageTypes": ["MAGIC", "PHYSICAL"], "crowdControl": ["stun"]},
      "E": {"draftRelevance": "Hop / Crunch bounces off units to double jump and engage", "damageTypes": ["PHYSICAL"], "crowdControl": ["slow"]},
      "R": {"draftRelevance": "GNAR! massive Mega throw knocking enemies into walls to trigger multi-target stun", "damageTypes": ["PHYSICAL"], "crowdControl": ["displacement", "stun"], "isTerrainDependent": True}
    }
  },
  "Gragas": {
    "dmg_profile": "MAGIC",
    "damage": {"magic": True, "burst": True, "percentMaxHp": True, "abilityReliance": True},
    "mobility": {"dash": True, "intensity": "LOW"},
    "cc": {"knockup": True, "knockback": True, "displacement": True, "slow": True, "stun": True, "interrupt": True},
    "engage": {"hardEngage": True, "disengage": True, "peel": True, "counterEngage": True, "aoeInitiation": True},
    "defense": {"damageReduction": True, "selfHealing": True},
    "vision": {},
    "geo": {},
    "special": {"antiDive": True, "antiEngage": True, "antiCarry": True},
    "abilities_meta": {
      "P": {"draftRelevance": "Happy Hour periodically heals Gragas upon ability usage", "damageTypes": [], "crowdControl": []},
      "Q": {"draftRelevance": "Barrel Roll rolling cask with fermenting damage and heavy slow", "damageTypes": ["MAGIC"], "crowdControl": ["slow"], "isSkillshot": True},
      "W": {"draftRelevance": "Drunken Rage damage reduction buffer and % max HP magic punch", "damageTypes": ["MAGIC"], "crowdControl": []},
      "E": {"draftRelevance": "Body Slam dash colliding with enemies to stun and knock up in radius", "damageTypes": ["MAGIC"], "crowdControl": ["knockup", "stun"]},
      "R": {"draftRelevance": "Explosive Cask massive explosive barrel scattering and displacing enemy team formations", "damageTypes": ["MAGIC"], "crowdControl": ["displacement", "knockback"], "isSkillshot": True, "isProjectile": True}
    }
  },
  "Graves": {
    "dmg_profile": "PHYSICAL",
    "damage": {"physical": True, "burst": True, "sustained": True, "autoAttackReliance": True},
    "mobility": {"dash": True, "intensity": "MEDIUM"},
    "cc": {"slow": True, "nearsight": True},
    "engage": {"diveAccess": True},
    "defense": {"damageReduction": False},
    "vision": {},
    "geo": {"wallInteraction": True},
    "special": {"antiCarry": True, "antiDive": True},
    "abilities_meta": {
      "P": {"draftRelevance": "New Destiny double-barrel shotgun firing pellets that knock back minions and stop on first unit", "damageTypes": ["PHYSICAL"], "crowdControl": []},
      "Q": {"draftRelevance": "End of the Line gunpowder round rebounding instantly off terrain walls for explosive burst", "damageTypes": ["PHYSICAL"], "crowdControl": [], "isSkillshot": True, "isProjectile": True, "isTerrainDependent": True},
      "W": {"draftRelevance": "Smoke Screen smoke canister creating nearsight vision blackout and slow zone", "damageTypes": ["MAGIC"], "crowdControl": ["slow", "nearsight"], "isSkillshot": True, "isProjectile": True},
      "E": {"draftRelevance": "Quickdraw dashes, reloads a shell and stacks True Grit bonus armor", "damageTypes": [], "crowdControl": []},
      "R": {"draftRelevance": "Collateral Damage explosive shell dealing heavy burst and recoiling Graves backward", "damageTypes": ["PHYSICAL"], "crowdControl": [], "isSkillshot": True, "isProjectile": True}
    }
  },
  "Gwen": {
    "dmg_profile": "MAGIC",
    "damage": {"magic": True, "true": True, "burst": True, "sustained": True, "percentMaxHp": True, "abilityReliance": True},
    "mobility": {"dash": True, "intensity": "MEDIUM"},
    "cc": {"slow": True},
    "engage": {"diveAccess": True},
    "defense": {"untargetability": True, "selfHealing": True},
    "vision": {},
    "geo": {},
    "special": {"antiTank": True, "antiRanged": True, "antiDive": True},
    "abilities_meta": {
      "P": {"draftRelevance": "Thousand Cuts basic attacks deal % max HP magic damage and heal Gwen", "damageTypes": ["MAGIC"], "crowdControl": []},
      "Q": {"draftRelevance": "Snip Snip! rapid scissor snips converting center damage to true damage and % max HP", "damageTypes": ["MAGIC", "TRUE"], "crowdControl": [], "isSkillshot": True},
      "W": {"draftRelevance": "Hallowed Mist untargetability zone making Gwen immune to all enemies outside mist boundary", "damageTypes": [], "crowdControl": []},
      "E": {"draftRelevance": "Skip 'n Slash short dash granting attack speed, attack range and on-hit magic damage", "damageTypes": ["MAGIC"], "crowdControl": []},
      "R": {"draftRelevance": "Needlework 3-cast needle projectile barrage slowing enemies and healing Gwen", "damageTypes": ["MAGIC"], "crowdControl": ["slow"], "isSkillshot": True, "isProjectile": True}
    }
  }
}
