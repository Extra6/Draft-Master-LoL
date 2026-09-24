# Part 2: Champions Hecarim to Milio (41 champions)

DEFS_PART2 = {
  "Hecarim": {
    "dmg_profile": "PHYSICAL",
    "damage": {"physical": True, "burst": True, "sustained": True, "abilityReliance": True},
    "mobility": {"dash": True, "ms": True, "intensity": "HIGH", "linearCharge": True},
    "cc": {"fear": True, "knockback": True, "displacement": True, "slow": True, "interrupt": True},
    "engage": {"hardEngage": True, "diveAccess": True, "backlineAccess": True, "aoeInitiation": True},
    "defense": {"selfHealing": True, "damageReduction": False},
    "vision": {},
    "geo": {},
    "special": {"antiCarry": True, "antiDive": True},
    "abilities_meta": {
      "P": {"draftRelevance": "Warpath converts bonus movement speed directly into bonus attack damage", "damageTypes": [], "crowdControl": []},
      "Q": {"draftRelevance": "Rampage short cooldown cleave reducing its cooldown and increasing damage on consecutive hits", "damageTypes": ["PHYSICAL"], "crowdControl": []},
      "W": {"draftRelevance": "Spirit of Dread aura dealing magic damage and healing Hecarim for damage taken by enemies", "damageTypes": ["MAGIC"], "crowdControl": []},
      "E": {"draftRelevance": "Devastating Charge accelerating movement speed charge that knocks back target", "damageTypes": ["PHYSICAL"], "crowdControl": ["knockback"], "isPointAndClick": True},
      "R": {"draftRelevance": "Onslaught of Shadows unstoppable ghost riders charge delivering massive AOE fear engage", "damageTypes": ["MAGIC"], "crowdControl": ["fear"], "isSkillshot": True}
    }
  },
  "Heimerdinger": {
    "dmg_profile": "MAGIC",
    "damage": {"magic": True, "burst": True, "sustained": True, "abilityReliance": True},
    "mobility": {"ms": True, "intensity": "NONE"},
    "cc": {"stun": True, "blind": True, "slow": True, "interrupt": True},
    "engage": {"peel": True, "counterEngage": True},
    "defense": {},
    "vision": {"scouting": True},
    "geo": {},
    "special": {"antiDive": True, "antiSiege": True, "lowMobilitySquishy": True},
    "abilities_meta": {
      "P": {"draftRelevance": "Hextech Affinity gains movement speed when near turrets and structures", "damageTypes": [], "crowdControl": []},
      "Q": {"draftRelevance": "H-28G Evolution Turret deploys autonomous firing turrets commanding zone control", "damageTypes": ["MAGIC"], "crowdControl": []},
      "W": {"draftRelevance": "Hextech Micro-Rockets converging rocket barrage for concentrated poke burst", "damageTypes": ["MAGIC"], "crowdControl": [], "isSkillshot": True, "isProjectile": True},
      "E": {"draftRelevance": "CH-2 Electron Storm Grenade bouncing grenade stunning enemies in center and slowing edge", "damageTypes": ["MAGIC"], "crowdControl": ["stun", "slow"], "isSkillshot": True, "isProjectile": True},
      "R": {"draftRelevance": "UPGRADE!!! empowers next ability into super turret, rocket swarm or multi-bounce grenade", "damageTypes": ["MAGIC"], "crowdControl": ["stun", "slow"]}
    }
  },
  "Hwei": {
    "dmg_profile": "MAGIC",
    "damage": {"magic": True, "burst": True, "sustained": True, "percentMaxHp": True, "abilityReliance": True},
    "mobility": {"ms": True, "intensity": "NONE"},
    "cc": {"fear": True, "root": True, "slow": True, "displacement": True, "interrupt": True},
    "engage": {"peel": True, "counterEngage": True, "aoeInitiation": True},
    "defense": {"shield": True},
    "vision": {},
    "geo": {},
    "special": {"antiDive": True, "antiSiege": True, "lowMobilitySquishy": True},
    "abilities_meta": {
      "P": {"draftRelevance": "Signature of the Visionary marking enemies with multiple spells to detonate AOE burst", "damageTypes": ["MAGIC"], "crowdControl": []},
      "Q": {"draftRelevance": "Disaster spells: QQ (% max HP fire), QW (long range execute snipe), QE (lava path slow)", "damageTypes": ["MAGIC"], "crowdControl": ["slow"], "isSkillshot": True},
      "W": {"draftRelevance": "Serenity spells: WQ (movement speed current), WW (pool shield), WE (mana and on-hit damage)", "damageTypes": [], "crowdControl": []},
      "E": {"draftRelevance": "Torment spells: EQ (linear fear skillshot), EW (clamping root eye), EE (crushing jaws pull)", "damageTypes": ["MAGIC"], "crowdControl": ["fear", "root", "displacement"], "isSkillshot": True},
      "R": {"draftRelevance": "Spiral of Despair expanding torus attaching to enemy champion, slowing and detonating", "damageTypes": ["MAGIC"], "crowdControl": ["slow"], "isSkillshot": True, "isProjectile": True}
    }
  },
  "Illaoi": {
    "dmg_profile": "PHYSICAL",
    "damage": {"physical": True, "burst": True, "sustained": True, "percentMaxHp": True, "abilityReliance": True},
    "mobility": {"leap": True, "intensity": "NONE"},
    "cc": {"slow": True},
    "engage": {"counterEngage": True},
    "defense": {"selfHealing": True},
    "vision": {},
    "geo": {"wallInteraction": True},
    "special": {"antiDive": True, "antiTank": True},
    "abilities_meta": {
      "P": {"draftRelevance": "Prophet of an Elder God spawns tentacles on nearby walls that slam on command", "damageTypes": ["PHYSICAL"], "crowdControl": []},
      "Q": {"draftRelevance": "Tentacle Smash slams a tentacle forward dealing heavy physical damage and healing Illaoi", "damageTypes": ["PHYSICAL"], "crowdControl": [], "isSkillshot": True},
      "W": {"draftRelevance": "Harsh Lesson target leap that commands all nearby tentacles to slam target", "damageTypes": ["PHYSICAL"], "crowdControl": [], "isPointAndClick": True},
      "E": {"draftRelevance": "Test of Spirit pulls enemy spirit to transfer damage and spawn vessel tentacles", "damageTypes": ["PHYSICAL"], "crowdControl": ["slow"], "isSkillshot": True, "isProjectile": True},
      "R": {"draftRelevance": "Leap of Faith leaps unstoppably and slams, spawning a tentacle for each enemy champion hit", "damageTypes": ["PHYSICAL"], "crowdControl": []}
    }
  },
  "Irelia": {
    "dmg_profile": "PHYSICAL",
    "damage": {"physical": True, "magic": True, "burst": True, "sustained": True, "onHit": True, "autoAttackReliance": True},
    "mobility": {"dash": True, "intensity": "HIGH", "reset": True},
    "cc": {"stun": True, "slow": True, "disarm": True, "interrupt": True},
    "engage": {"hardEngage": True, "diveAccess": True, "backlineAccess": True},
    "defense": {"damageReduction": True, "selfHealing": True},
    "vision": {},
    "geo": {},
    "special": {"antiCarry": True, "antiMage": True},
    "abilities_meta": {
      "P": {"draftRelevance": "Ionian Fervor stacking attack speed and bonus on-hit magic damage at max stacks", "damageTypes": ["MAGIC"], "crowdControl": []},
      "Q": {"draftRelevance": "Bladesurge targeted dash resetting cooldown on target kill or consuming marks", "damageTypes": ["PHYSICAL"], "crowdControl": [], "isPointAndClick": True},
      "W": {"draftRelevance": "Defiant Dance channeled stance reducing incoming physical and magic damage", "damageTypes": ["PHYSICAL"], "crowdControl": [], "isChanneled": True},
      "E": {"draftRelevance": "Flawless Duet places two blades that converge to stun enemies and mark them", "damageTypes": ["MAGIC"], "crowdControl": ["stun"], "isSkillshot": True},
      "R": {"draftRelevance": "Vanguard's Edge launches barrage of blades creating perimeter cage that slows and marks", "damageTypes": ["MAGIC"], "crowdControl": ["slow"], "isSkillshot": True, "isProjectile": True}
    }
  },
  "Ivern": {
    "dmg_profile": "MAGIC",
    "damage": {"magic": True, "abilityReliance": True},
    "mobility": {"dash": True, "intensity": "LOW"},
    "cc": {"root": True, "knockup": True, "slow": True, "interrupt": True},
    "engage": {"peel": True, "disengage": True, "counterEngage": True},
    "defense": {"shield": True},
    "vision": {"scouting": True},
    "geo": {"terrainCreation": True},
    "special": {"enchanterSteroid": True, "antiDive": True},
    "abilities_meta": {
      "P": {"draftRelevance": "Friend of the Forest frees jungle camps without attacking, sharing buffs with allies", "damageTypes": [], "crowdControl": []},
      "Q": {"draftRelevance": "Rootcaller skillshot root enabling Ivern and all allies to dash directly to target", "damageTypes": ["MAGIC"], "crowdControl": ["root"], "isSkillshot": True, "isProjectile": True},
      "W": {"draftRelevance": "Brushmaker grows bushes granting vision control and empowering ranged basic attacks", "damageTypes": ["MAGIC"], "crowdControl": []},
      "E": {"draftRelevance": "Triggerseed targeted shield detonating to slow enemies and deal magic damage", "damageTypes": ["MAGIC"], "crowdControl": ["slow"], "isPointAndClick": True},
      "R": {"draftRelevance": "Daisy! summons friendly golem buddy whose 3rd hit knocks up enemies in a line", "damageTypes": ["MAGIC"], "crowdControl": ["knockup"]}
    }
  },
  "Janna": {
    "dmg_profile": "MAGIC",
    "damage": {"magic": True, "abilityReliance": True},
    "mobility": {"ms": True, "intensity": "LOW"},
    "cc": {"knockup": True, "knockback": True, "displacement": True, "slow": True, "interrupt": True},
    "engage": {"disengage": True, "peel": True, "counterEngage": True},
    "defense": {"shield": True, "allyHealing": True},
    "vision": {},
    "geo": {},
    "special": {"antiDive": True, "antiEngage": True, "enchanterSteroid": True},
    "abilities_meta": {
      "P": {"draftRelevance": "Tailwind grants movement speed to Janna and bonus MS to allies moving toward her", "damageTypes": ["MAGIC"], "crowdControl": []},
      "Q": {"draftRelevance": "Howling Gale charging tornado launching forward to knock up all enemies in path", "damageTypes": ["MAGIC"], "crowdControl": ["knockup"], "isSkillshot": True, "isProjectile": True},
      "W": {"draftRelevance": "Zephyr point-and-click magic poke applying heavy decaying slow", "damageTypes": ["MAGIC"], "crowdControl": ["slow"], "isPointAndClick": True, "isProjectile": True},
      "E": {"draftRelevance": "Eye of the Storm targeted shield granting high bonus Attack Damage while active", "damageTypes": [], "crowdControl": [], "isPointAndClick": True},
      "R": {"draftRelevance": "Monsoon instant 360-degree knockback disengaging all divers and channeling massive team heal", "damageTypes": [], "crowdControl": ["displacement", "knockback"], "isChanneled": True}
    }
  },
  "JarvanIV": {
    "dmg_profile": "PHYSICAL",
    "damage": {"physical": True, "burst": True, "percentCurrentHp": True, "abilityReliance": True},
    "mobility": {"dash": True, "intensity": "MEDIUM"},
    "cc": {"knockup": True, "slow": True, "interrupt": True},
    "engage": {"hardEngage": True, "diveAccess": True, "aoeInitiation": True, "peel": True},
    "defense": {"shield": True},
    "vision": {"scouting": True},
    "geo": {"terrainCreation": True, "wallCreation": True},
    "special": {"antiCarry": True, "antiDive": True},
    "abilities_meta": {
      "P": {"draftRelevance": "Martial Cadence basic attacks deal % current health bonus physical damage", "damageTypes": ["PHYSICAL"], "crowdControl": []},
      "Q": {"draftRelevance": "Dragon Strike spear thrust shredding enemy armor and pulling Jarvan to Demacian Standard", "damageTypes": ["PHYSICAL"], "crowdControl": [], "isSkillshot": True},
      "W": {"draftRelevance": "Golden Aegis slows nearby enemies and grants a shield scaling with champions nearby", "damageTypes": [], "crowdControl": ["slow"]},
      "E": {"draftRelevance": "Demacian Standard drops teamwide attack speed banner enabling E-Q knockup combo", "damageTypes": ["MAGIC"], "crowdControl": ["knockup"], "isSkillshot": True},
      "R": {"draftRelevance": "Cataclysm leaps onto target creating impassable circular arena wall trapping champions", "damageTypes": ["PHYSICAL"], "crowdControl": [], "isPointAndClick": True, "isTerrainDependent": True}
    }
  },
  "Jax": {
    "dmg_profile": "MIXED",
    "damage": {"physical": True, "magic": True, "burst": True, "sustained": True, "onHit": True, "autoAttackReliance": True},
    "mobility": {"leap": True, "intensity": "MEDIUM"},
    "cc": {"stun": True, "interrupt": True},
    "engage": {"hardEngage": True, "diveAccess": True, "peel": True},
    "defense": {"basicAttackDenial": True, "damageReduction": True},
    "vision": {},
    "geo": {},
    "special": {"antiCarry": True, "antiAA": True, "antiSplitPush": True},
    "abilities_meta": {
      "P": {"draftRelevance": "Relentless Assault stacking attack speed on consecutive basic attacks", "damageTypes": [], "crowdControl": []},
      "Q": {"draftRelevance": "Leap Strike leaps to target enemy, ally, minion or ward dealing physical damage", "damageTypes": ["PHYSICAL"], "crowdControl": [], "isPointAndClick": True},
      "W": {"draftRelevance": "Empower resets basic attack and infuses strike with heavy bonus magic damage", "damageTypes": ["MAGIC"], "crowdControl": []},
      "E": {"draftRelevance": "Counter Strike dodges all basic attacks, reduces AOE damage by 25% and stuns nearby enemies", "damageTypes": ["PHYSICAL"], "crowdControl": ["stun"]},
      "R": {"draftRelevance": "Grandmaster's Might passive 3rd hit magic burst and active swing granting bonus Armor and MR", "damageTypes": ["MAGIC"], "crowdControl": []}
    }
  },
  "Jayce": {
    "dmg_profile": "PHYSICAL",
    "damage": {"physical": True, "magic": True, "burst": True, "percentMaxHp": True, "abilityReliance": True},
    "mobility": {"leap": True, "ms": True, "intensity": "LOW"},
    "cc": {"knockback": True, "slow": True, "displacement": True, "interrupt": True},
    "engage": {"peel": True, "diveAccess": True},
    "defense": {},
    "vision": {},
    "geo": {},
    "special": {"antiDive": True, "antiSiege": True},
    "abilities_meta": {
      "P": {"draftRelevance": "Hextech Capacitor gains movement speed and ignores unit collision on stance swap", "damageTypes": [], "crowdControl": []},
      "Q": {"draftRelevance": "Shock Blast (Ranged heavy poke projectile) / To the Skies! (Melee leap slam slow)", "damageTypes": ["PHYSICAL"], "crowdControl": ["slow"], "isSkillshot": True, "isProjectile": True},
      "W": {"draftRelevance": "Hyper Charge (Ranged 3 max attack speed shots) / Lightning Field (Melee mana regen aura)", "damageTypes": ["PHYSICAL", "MAGIC"], "crowdControl": []},
      "E": {"draftRelevance": "Acceleration Gate (Ranged gate accelerating skillshots & allies) / Thundering Blow (Melee % max HP knockback)", "damageTypes": ["MAGIC"], "crowdControl": ["knockback"], "isPointAndClick": True},
      "R": {"draftRelevance": "Transform Mercury Cannon / Hammer switching between ranged poke and melee execution", "damageTypes": [], "crowdControl": []}
    }
  },
  "Jhin": {
    "dmg_profile": "PHYSICAL",
    "damage": {"physical": True, "magic": True, "burst": True, "execute": True, "autoAttackReliance": True},
    "mobility": {"ms": True, "intensity": "LOW"},
    "cc": {"root": True, "slow": True},
    "engage": {"longRangeEngage": True, "peel": True},
    "defense": {},
    "vision": {"scouting": True, "reveal": True},
    "geo": {},
    "special": {"antiCarry": True, "lowMobilitySquishy": True},
    "abilities_meta": {
      "P": {"draftRelevance": "Whisper 4-shot fixed attack speed magazine with 4th shot dealing % missing HP execute crit", "damageTypes": ["PHYSICAL"], "crowdControl": []},
      "Q": {"draftRelevance": "Dancing Grenade bouncing canister increasing damage if it executes prior targets", "damageTypes": ["PHYSICAL"], "crowdControl": [], "isPointAndClick": True, "isProjectile": True},
      "W": {"draftRelevance": "Deadly Flourish extreme range sniper shot rooting enemies damaged by allies or traps", "damageTypes": ["PHYSICAL"], "crowdControl": ["root"], "isSkillshot": True},
      "E": {"draftRelevance": "Captive Audience invisible lotus traps slowing enemies, revealing them and detonating", "damageTypes": ["MAGIC"], "crowdControl": ["slow"]},
      "R": {"draftRelevance": "Curtain's Call massive sniper cone firing 4 super long range shots slowing and executing", "damageTypes": ["PHYSICAL"], "crowdControl": ["slow"], "isChanneled": True, "isSkillshot": True, "isProjectile": True}
    }
  },
  "Jinx": {
    "dmg_profile": "PHYSICAL",
    "damage": {"physical": True, "magic": True, "burst": True, "sustained": True, "execute": True, "autoAttackReliance": True},
    "mobility": {"ms": True, "intensity": "MEDIUM", "reset": True},
    "cc": {"root": True, "slow": True},
    "engage": {"peel": True},
    "defense": {},
    "vision": {"reveal": True},
    "geo": {},
    "special": {"antiSiege": True, "antiCarry": True, "lowMobilitySquishy": True},
    "abilities_meta": {
      "P": {"draftRelevance": "Get Excited! massive movement speed and attack speed steroid upon champion or structure takedown", "damageTypes": [], "crowdControl": []},
      "Q": {"draftRelevance": "Switcheroo! toggles between Pow-Pow minigun attack speed and Fishbones rocket launcher range/AOE", "damageTypes": ["PHYSICAL"], "crowdControl": []},
      "W": {"draftRelevance": "Zap! long range shock blast revealing and heavily slowing first enemy hit", "damageTypes": ["PHYSICAL"], "crowdControl": ["slow"], "isSkillshot": True, "isProjectile": True},
      "E": {"draftRelevance": "Flame Chompers! snare grenades chomping and rooting enemy champions in path", "damageTypes": ["MAGIC"], "crowdControl": ["root"]},
      "R": {"draftRelevance": "Super Mega Death Rocket! global projectile rocket dealing massive % missing HP execute", "damageTypes": ["PHYSICAL"], "crowdControl": [], "isSkillshot": True, "isProjectile": True}
    }
  },
  "Kaisa": {
    "dmg_profile": "MIXED",
    "damage": {"physical": True, "magic": True, "burst": True, "sustained": True, "percentMissingHp": True, "onHit": True, "autoAttackReliance": True},
    "mobility": {"dash": True, "ms": True, "intensity": "HIGH"},
    "cc": {},
    "engage": {"diveAccess": True, "backlineAccess": True},
    "defense": {"shield": True},
    "vision": {"reveal": True, "stealth": True},
    "geo": {},
    "special": {"antiCarry": True, "antiTank": True},
    "abilities_meta": {
      "P": {"draftRelevance": "Second Skin stacking plasma dealing % missing HP magic burst and ability stat evolutions", "damageTypes": ["MAGIC"], "crowdControl": []},
      "Q": {"draftRelevance": "Icathian Rain missile swarm concentrating lethal burst on isolated targets", "damageTypes": ["PHYSICAL"], "crowdControl": [], "isProjectile": True},
      "W": {"draftRelevance": "Void Seeker extreme range sniper projectile applying plasma stacks and revealing target", "damageTypes": ["MAGIC"], "crowdControl": [], "isSkillshot": True, "isProjectile": True},
      "E": {"draftRelevance": "Supercharge movement speed charging into attack speed steroid and granting invisibility when evolved", "damageTypes": [], "crowdControl": []},
      "R": {"draftRelevance": "Killer Instinct long range dash to any enemy marked by CC or plasma, granting massive shield", "damageTypes": [], "crowdControl": [], "isPointAndClick": True}
    }
  },
  "Kalista": {
    "dmg_profile": "PHYSICAL",
    "damage": {"physical": True, "magic": True, "sustained": True, "autoAttackReliance": True},
    "mobility": {"dash": True, "intensity": "HIGH"},
    "cc": {"slow": True, "knockup": True, "interrupt": True},
    "engage": {"hardEngage": True, "peel": True, "counterEngage": True},
    "defense": {"allyRescue": True},
    "vision": {"scouting": True},
    "geo": {},
    "special": {"antiMelee": True, "antiTank": True},
    "abilities_meta": {
      "P": {"draftRelevance": "Martial Poise leaps following every basic attack and binds Oathsworn ally", "damageTypes": [], "crowdControl": []},
      "Q": {"draftRelevance": "Pierce fast spear projectile transferring all Rend spears upon executing target", "damageTypes": ["PHYSICAL"], "crowdControl": [], "isSkillshot": True, "isProjectile": True},
      "W": {"draftRelevance": "Sentinel patrols territory granting vision and triggers % max HP magic damage with Oathsworn", "damageTypes": ["MAGIC"], "crowdControl": []},
      "E": {"draftRelevance": "Rend stacks spears infinitely in target and rips them out to slow and deal physical damage", "damageTypes": ["PHYSICAL"], "crowdControl": ["slow"]},
      "R": {"draftRelevance": "Fate's Call pulls Oathsworn ally into untargetability to launch them as a knockup missile", "damageTypes": ["MAGIC"], "crowdControl": ["knockup"], "isPointAndClick": True}
    }
  },
  "Karma": {
    "dmg_profile": "MAGIC",
    "damage": {"magic": True, "burst": True, "abilityReliance": True},
    "mobility": {"ms": True, "intensity": "LOW"},
    "cc": {"root": True, "slow": True, "interrupt": True},
    "engage": {"disengage": True, "peel": True, "counterEngage": True},
    "defense": {"shield": True, "selfHealing": True},
    "vision": {"reveal": True},
    "geo": {},
    "special": {"antiDive": True, "enchanterSteroid": True},
    "abilities_meta": {
      "P": {"draftRelevance": "Gathering Fire damaging enemy champions reduces Mantra cooldown", "damageTypes": [], "crowdControl": []},
      "Q": {"draftRelevance": "Inner Flame energy blast / Mantra Soulflare massive delayed eruption slow", "damageTypes": ["MAGIC"], "crowdControl": ["slow"], "isSkillshot": True, "isProjectile": True},
      "W": {"draftRelevance": "Focused Resolve tether revealing and rooting target / Mantra Renewal healing Karma", "damageTypes": ["MAGIC"], "crowdControl": ["root"], "isPointAndClick": True},
      "E": {"draftRelevance": "Inspire grants shield and movement speed / Mantra Defiance grants teamwide AOE shields & MS", "damageTypes": [], "crowdControl": [], "isPointAndClick": True},
      "R": {"draftRelevance": "Mantra empowers next basic ability with amplified secondary effects", "damageTypes": [], "crowdControl": []}
    }
  },
  "Karthus": {
    "dmg_profile": "MAGIC",
    "damage": {"magic": True, "burst": True, "sustained": True, "abilityReliance": True},
    "mobility": {"intensity": "NONE"},
    "cc": {"slow": True},
    "engage": {"counterEngage": True},
    "defense": {},
    "vision": {"globalVision": True, "reveal": True},
    "geo": {},
    "special": {"antiSiege": True, "lowMobilitySquishy": True},
    "abilities_meta": {
      "P": {"draftRelevance": "Death Defied remains active as a spirit casting spells for 7 seconds after dying", "damageTypes": [], "crowdControl": []},
      "Q": {"draftRelevance": "Lay Waste rapid delayed explosion dealing double damage to isolated targets", "damageTypes": ["MAGIC"], "crowdControl": [], "isSkillshot": True},
      "W": {"draftRelevance": "Wall of Pain impassable wall debuffing enemy magic resist and heavily slowing", "damageTypes": [], "crowdControl": ["slow"]},
      "E": {"draftRelevance": "Defile toggled aura dealing continuous AOE magic damage and restoring mana on kills", "damageTypes": ["MAGIC"], "crowdControl": []},
      "R": {"draftRelevance": "Requiem global channeled ult striking all 5 enemy champions across map regardless of distance", "damageTypes": ["MAGIC"], "crowdControl": [], "isChanneled": True}
    }
  },
  "Kassadin": {
    "dmg_profile": "MAGIC",
    "damage": {"magic": True, "burst": True, "abilityReliance": True},
    "mobility": {"blink": True, "intensity": "HIGH"},
    "cc": {"silence": True, "slow": True, "interrupt": True},
    "engage": {"diveAccess": True, "backlineAccess": True},
    "defense": {"shield": True, "damageReduction": True},
    "vision": {},
    "geo": {},
    "special": {"antiMage": True, "antiCarry": True, "antiChannel": True},
    "abilities_meta": {
      "P": {"draftRelevance": "Void Stone takes 10% reduced magic damage and ignores unit collision", "damageTypes": [], "crowdControl": []},
      "Q": {"draftRelevance": "Null Sphere fires magic sphere granting magic shield and interrupting enemy channels", "damageTypes": ["MAGIC"], "crowdControl": ["silence"], "isPointAndClick": True, "isProjectile": True},
      "W": {"draftRelevance": "Nether Blade passive on-hit magic damage and active empowered AA restoring missing mana", "damageTypes": ["MAGIC"], "crowdControl": []},
      "E": {"draftRelevance": "Force Pulse cone magic pulse slowing enemies after nearby spell casts charge it", "damageTypes": ["MAGIC"], "crowdControl": ["slow"], "isSkillshot": True},
      "R": {"draftRelevance": "Riftwalk ultra low cooldown blink stacking damage and mana cost for hyper-mobile teamfighting", "damageTypes": ["MAGIC"], "crowdControl": []}
    }
  },
  "Katarina": {
    "dmg_profile": "MIXED",
    "damage": {"magic": True, "physical": True, "burst": True, "onHit": True, "abilityReliance": True},
    "mobility": {"blink": True, "intensity": "HIGH", "reset": True},
    "cc": {},
    "engage": {"diveAccess": True, "backlineAccess": True},
    "defense": {},
    "vision": {},
    "geo": {},
    "special": {"antiCarry": True, "antiHeal": True},
    "abilities_meta": {
      "P": {"draftRelevance": "Voracity champion takedowns reduce all ability cooldowns by 15s and daggers deal AOE burst", "damageTypes": ["MAGIC"], "crowdControl": []},
      "Q": {"draftRelevance": "Bouncing Blade throws dagger bouncing to nearby enemies and dropping on ground", "damageTypes": ["MAGIC"], "crowdControl": [], "isPointAndClick": True, "isProjectile": True},
      "W": {"draftRelevance": "Preparation tosses dagger into air and grants decaying burst of movement speed", "damageTypes": [], "crowdControl": []},
      "E": {"draftRelevance": "Shunpo instant targeted blink to daggers, enemies or allies applying on-hits and resetting", "damageTypes": ["MAGIC"], "crowdControl": [], "isPointAndClick": True},
      "R": {"draftRelevance": "Death Lotus channeled storm throwing daggers at up to 3 enemies inflicting 60% Grievous Wounds", "damageTypes": ["MAGIC", "PHYSICAL"], "crowdControl": [], "isChanneled": True}
    }
  },
  "Kayle": {
    "dmg_profile": "MIXED",
    "damage": {"magic": True, "physical": True, "burst": True, "sustained": True, "execute": True, "onHit": True, "autoAttackReliance": True},
    "mobility": {"ms": True, "intensity": "LOW"},
    "cc": {"slow": True},
    "engage": {"peel": True},
    "defense": {"invulnerability": True, "selfHealing": True, "allyHealing": True},
    "vision": {},
    "geo": {},
    "special": {"antiTank": True, "antiCarry": True},
    "abilities_meta": {
      "P": {"draftRelevance": "Divine Ascent ascends through levels gaining range (lvl 6), fire waves (lvl 11) and permanent exalted (lvl 16)", "damageTypes": ["MAGIC"], "crowdControl": []},
      "Q": {"draftRelevance": "Radiant Blast launches celestial sword shredding Armor and Magic Resist while slowing", "damageTypes": ["MAGIC"], "crowdControl": ["slow"], "isSkillshot": True, "isProjectile": True},
      "W": {"draftRelevance": "Celestial Blessing heals Kayle and targeted ally while granting bonus movement speed", "damageTypes": [], "crowdControl": [], "isPointAndClick": True},
      "E": {"draftRelevance": "Starfire Spellblade passive on-hit magic damage and active ranged missing HP execute", "damageTypes": ["MAGIC"], "crowdControl": []},
      "R": {"draftRelevance": "Divine Judgment grants targeted ally or self complete damage invulnerability followed by sword rain", "damageTypes": ["MAGIC"], "crowdControl": [], "isPointAndClick": True}
    }
  },
  "Kayn": {
    "dmg_profile": "PHYSICAL",
    "damage": {"physical": True, "magic": True, "burst": True, "sustained": True, "percentMaxHp": True, "abilityReliance": True},
    "mobility": {"dash": True, "ms": True, "intensity": "HIGH"},
    "cc": {"knockup": True, "slow": True, "interrupt": True},
    "engage": {"diveAccess": True, "backlineAccess": True},
    "defense": {"untargetability": True, "selfHealing": True},
    "vision": {},
    "geo": {"terrainTraversal": True},
    "special": {"antiCarry": True, "antiTank": True},
    "abilities_meta": {
      "P": {"draftRelevance": "The Darkin Scythe transforms into Rhaast (% max HP drain tank) or Shadow Assassin (long-range burst)", "damageTypes": ["PHYSICAL", "MAGIC"], "crowdControl": []},
      "Q": {"draftRelevance": "Reaping Slash dashes forward and spins scythe dealing physical damage to all enemies hit", "damageTypes": ["PHYSICAL"], "crowdControl": []},
      "W": {"draftRelevance": "Blade's Reach scythe sweep slowing enemies (knocks up in Rhaast form, casts via shadow in Assassin)", "damageTypes": ["PHYSICAL"], "crowdControl": ["knockup", "slow"], "isSkillshot": True},
      "E": {"draftRelevance": "Shadow Step walks through terrain walls freely gaining movement speed and healing", "damageTypes": [], "crowdControl": []},
      "R": {"draftRelevance": "Umbral Trespass infests target becoming untargetable and bursting out for lethal damage", "damageTypes": ["PHYSICAL"], "crowdControl": [], "isPointAndClick": True}
    }
  },
  "Kennen": {
    "dmg_profile": "MAGIC",
    "damage": {"magic": True, "burst": True, "abilityReliance": True},
    "mobility": {"ms": True, "intensity": "MEDIUM"},
    "cc": {"stun": True, "interrupt": True},
    "engage": {"hardEngage": True, "aoeInitiation": True, "diveAccess": True},
    "defense": {"damageReduction": False},
    "vision": {},
    "geo": {},
    "special": {"antiCarry": True, "antiDive": True},
    "abilities_meta": {
      "P": {"draftRelevance": "Mark of the Storm applying 3 marks to an enemy stuns them for 1.25s", "damageTypes": [], "crowdControl": ["stun"]},
      "Q": {"draftRelevance": "Thundering Shuriken fast shuriken skillshot applying storm mark", "damageTypes": ["MAGIC"], "crowdControl": [], "isSkillshot": True, "isProjectile": True},
      "W": {"draftRelevance": "Electrical Surge passive 5th attack bonus damage and active shock on all marked targets", "damageTypes": ["MAGIC"], "crowdControl": []},
      "E": {"draftRelevance": "Lightning Rush transforms into lightning ball gaining movement speed and ghosting", "damageTypes": ["MAGIC"], "crowdControl": []},
      "R": {"draftRelevance": "Slicing Maelstrom massive swirling lightning storm striking all enemies repeatedly to chain stun", "damageTypes": ["MAGIC"], "crowdControl": ["stun"]}
    }
  },
  "Khazix": {
    "dmg_profile": "PHYSICAL",
    "damage": {"physical": True, "burst": True, "abilityReliance": True},
    "mobility": {"leap": True, "ms": True, "intensity": "HIGH", "reset": True},
    "cc": {"slow": True},
    "engage": {"diveAccess": True, "backlineAccess": True},
    "defense": {"untargetability": False},
    "vision": {"stealth": True},
    "geo": {},
    "special": {"antiCarry": True},
    "abilities_meta": {
      "P": {"draftRelevance": "Unseen Threat attacking from unseen deals bonus magic damage and slows target", "damageTypes": ["MAGIC"], "crowdControl": ["slow"]},
      "Q": {"draftRelevance": "Taste Their Fear deals astronomical physical burst against isolated targets", "damageTypes": ["PHYSICAL"], "crowdControl": [], "isPointAndClick": True},
      "W": {"draftRelevance": "Void Spike fires spike cluster healing Kha'Zix and heavily slowing when evolved", "damageTypes": ["PHYSICAL"], "crowdControl": ["slow"], "isSkillshot": True, "isProjectile": True},
      "E": {"draftRelevance": "Leap long range jump resetting cooldown on champion takedowns when evolved", "damageTypes": ["PHYSICAL"], "crowdControl": []},
      "R": {"draftRelevance": "Void Assault active invisibility and movement speed bursts allowing re-triggering of passive", "damageTypes": [], "crowdControl": []}
    }
  },
  "Kindred": {
    "dmg_profile": "PHYSICAL",
    "damage": {"physical": True, "magic": True, "burst": True, "sustained": True, "percentCurrentHp": True, "percentMissingHp": True, "autoAttackReliance": True},
    "mobility": {"dash": True, "intensity": "MEDIUM"},
    "cc": {"slow": True},
    "engage": {"peel": True},
    "defense": {"invulnerability": True, "selfHealing": True, "allyHealing": True},
    "vision": {},
    "geo": {},
    "special": {"antiTank": True, "antiBurst": True},
    "abilities_meta": {
      "P": {"draftRelevance": "Mark of the Kindred hunting enemy champions and camps granting attack range and ability scaling", "damageTypes": ["PHYSICAL"], "crowdControl": []},
      "Q": {"draftRelevance": "Dance of Arrows hops and fires 3 arrows, cooldown reduced to 2s inside Wolf's Frenzy", "damageTypes": ["PHYSICAL"], "crowdControl": []},
      "W": {"draftRelevance": "Wolf's Frenzy territory where Wolf attacks % current HP magic damage independently", "damageTypes": ["MAGIC"], "crowdControl": []},
      "E": {"draftRelevance": "Mounting Dread slows target and 3rd attack commands Wolf to pounce for % missing HP execute", "damageTypes": ["PHYSICAL"], "crowdControl": ["slow"], "isPointAndClick": True},
      "R": {"draftRelevance": "Lamb's Respite zone preventing all units from dropping below 10% HP and healing all at end", "damageTypes": [], "crowdControl": []}
    }
  },
  "Kled": {
    "dmg_profile": "PHYSICAL",
    "damage": {"physical": True, "burst": True, "sustained": True, "percentMaxHp": True, "autoAttackReliance": True},
    "mobility": {"dash": True, "ms": True, "intensity": "HIGH", "linearCharge": True},
    "cc": {"displacement": True, "slow": True, "knockup": True, "interrupt": True},
    "engage": {"hardEngage": True, "longRangeEngage": True, "diveAccess": True},
    "defense": {"untargetability": True, "shield": True},
    "vision": {"trueSight": True},
    "geo": {},
    "special": {"antiHeal": True, "antiCarry": True, "antiDive": True},
    "abilities_meta": {
      "P": {"draftRelevance": "Skaarl the Cowardly Lizard dual health bars and untargetability during dismount animation", "damageTypes": [], "crowdControl": []},
      "Q": {"draftRelevance": "Bear Trap on a Rope pulls target, applies heavy slow and inflicts 60% Grievous Wounds", "damageTypes": ["PHYSICAL"], "crowdControl": ["displacement", "slow"], "isSkillshot": True, "isProjectile": True},
      "W": {"draftRelevance": "Violent Tendencies passive frenzy granting extreme attack speed for 4 hits with 4th % max HP", "damageTypes": ["PHYSICAL"], "crowdControl": []},
      "E": {"draftRelevance": "Jousting double dash shredding through units and gaining bonus movement speed", "damageTypes": ["PHYSICAL"], "crowdControl": []},
      "R": {"draftRelevance": "Chargin'! unstoppable long range linear charge leaving team movespeed wake and ramming target", "damageTypes": ["PHYSICAL"], "crowdControl": ["knockup"], "isPointAndClick": True}
    }
  },
  "KogMaw": {
    "dmg_profile": "MIXED",
    "damage": {"magic": True, "physical": True, "true": True, "sustained": True, "percentMaxHp": True, "execute": True, "onHit": True, "autoAttackReliance": True},
    "mobility": {"intensity": "NONE"},
    "cc": {"slow": True},
    "engage": {"peel": False},
    "defense": {},
    "vision": {"reveal": True},
    "geo": {},
    "special": {"antiTank": True, "lowMobilitySquishy": True},
    "abilities_meta": {
      "P": {"draftRelevance": "Icathian Surprise explodes upon dying dealing true damage to all nearby enemies", "damageTypes": ["TRUE"], "crowdControl": []},
      "Q": {"draftRelevance": "Caustic Spittle passive attack speed and skillshot shredding enemy Armor and Magic Resist", "damageTypes": ["MAGIC"], "crowdControl": [], "isSkillshot": True, "isProjectile": True},
      "W": {"draftRelevance": "Bio-Arcane Barrage expands attack range up to 710 and adds % max HP magic damage on every hit", "damageTypes": ["MAGIC"], "crowdControl": []},
      "E": {"draftRelevance": "Void Ooze slime trail dealing magic damage and slowing all enemies walking through", "damageTypes": ["MAGIC"], "crowdControl": ["slow"], "isSkillshot": True, "isProjectile": True},
      "R": {"draftRelevance": "Living Artillery long-range mortar dealing ramping execute damage to low health targets", "damageTypes": ["MAGIC"], "crowdControl": [], "isSkillshot": True}
    }
  },
  "KSante": {
    "dmg_profile": "PHYSICAL",
    "damage": {"physical": True, "true": True, "burst": True, "percentMaxHp": True, "abilityReliance": True},
    "mobility": {"dash": True, "intensity": "MEDIUM"},
    "cc": {"knockup": True, "displacement": True, "slow": True, "interrupt": True},
    "engage": {"hardEngage": True, "peel": True, "counterEngage": True, "diveAccess": True},
    "defense": {"damageReduction": True, "shield": True, "ccImmunity": True},
    "vision": {},
    "geo": {"wallInteraction": True},
    "special": {"antiCarry": True, "antiDive": True, "inflatedResistancesTank": True},
    "abilities_meta": {
      "P": {"draftRelevance": "Dauntless Instinct marks enemies with abilities to consume for % max HP physical/true damage", "damageTypes": ["PHYSICAL", "TRUE"], "crowdControl": []},
      "Q": {"draftRelevance": "Noto Strikes short cooldown slam with Q3 releasing shockwave pulling and knocking up enemies", "damageTypes": ["PHYSICAL"], "crowdControl": ["knockup", "displacement"], "isSkillshot": True},
      "W": {"draftRelevance": "Path Maker unstoppable charge reducing damage taken and slamming to displace and stun", "damageTypes": ["PHYSICAL"], "crowdControl": ["stun", "displacement"], "isChanneled": True},
      "E": {"draftRelevance": "Footwork dash granting shield, increased distance when targeting allied champions", "damageTypes": [], "crowdControl": []},
      "R": {"draftRelevance": "All Out shatters defenses to knock enemy through terrain, converting into lethal skirmisher", "damageTypes": ["PHYSICAL"], "crowdControl": ["displacement"], "isPointAndClick": True, "isTerrainDependent": True}
    }
  },
  "Leblanc": {
    "dmg_profile": "MAGIC",
    "damage": {"magic": True, "burst": True, "abilityReliance": True},
    "mobility": {"dash": True, "blink": True, "intensity": "HIGH"},
    "cc": {"root": True, "slow": True, "interrupt": True},
    "engage": {"diveAccess": True, "backlineAccess": True, "peel": True},
    "defense": {"untargetability": False},
    "vision": {"stealth": True},
    "geo": {},
    "special": {"antiCarry": True},
    "abilities_meta": {
      "P": {"draftRelevance": "Mirror Image low health trigger turning LeBlanc invisible and spawning controllable clone", "damageTypes": [], "crowdControl": []},
      "Q": {"draftRelevance": "Sigil of Malice marks target detonating for massive secondary magic burst on spell hit", "damageTypes": ["MAGIC"], "crowdControl": [], "isPointAndClick": True, "isProjectile": True},
      "W": {"draftRelevance": "Distortion dashes to location dealing AOE damage with instant return blink pad recast", "damageTypes": ["MAGIC"], "crowdControl": []},
      "E": {"draftRelevance": "Ethereal Chains tether dealing magic damage, slowing and rooting target after delay", "damageTypes": ["MAGIC"], "crowdControl": ["root", "slow"], "isSkillshot": True, "isProjectile": True},
      "R": {"draftRelevance": "Mimic casts an empowered copy of LeBlanc's most recently used basic ability", "damageTypes": ["MAGIC"], "crowdControl": ["root", "slow"]}
    }
  },
  "LeeSin": {
    "dmg_profile": "PHYSICAL",
    "damage": {"physical": True, "magic": True, "burst": True, "execute": True, "abilityReliance": True},
    "mobility": {"dash": True, "intensity": "HIGH"},
    "cc": {"knockback": True, "knockup": True, "displacement": True, "slow": True, "interrupt": True},
    "engage": {"hardEngage": True, "diveAccess": True, "peel": True, "insec": True},
    "defense": {"shield": True, "selfHealing": True},
    "vision": {"trueSight": True, "reveal": True},
    "geo": {},
    "special": {"antiCarry": True, "antiStealth": True},
    "abilities_meta": {
      "P": {"draftRelevance": "Flurry grants attack speed and energy return on basic attacks following ability casts", "damageTypes": [], "crowdControl": []},
      "Q": {"draftRelevance": "Sonic Wave skillshot reveal and Resonating Strike dash dealing % missing HP execute", "damageTypes": ["PHYSICAL"], "crowdControl": [], "isSkillshot": True, "isProjectile": True},
      "W": {"draftRelevance": "Safeguard dash to ally or ward granting shield and Iron Will lifesteal/omnivamp", "damageTypes": [], "crowdControl": [], "isPointAndClick": True},
      "E": {"draftRelevance": "Tempest magic strike revealing invisible units and Cripple decaying slow", "damageTypes": ["MAGIC"], "crowdControl": ["slow"]},
      "R": {"draftRelevance": "Dragon's Rage kick knocking enemy back and knocking up any units collided with in flight", "damageTypes": ["PHYSICAL"], "crowdControl": ["displacement", "knockback", "knockup"], "isPointAndClick": True}
    }
  },
  "Leona": {
    "dmg_profile": "MAGIC",
    "damage": {"magic": True, "abilityReliance": True},
    "mobility": {"dash": True, "intensity": "LOW"},
    "cc": {"stun": True, "root": True, "slow": True, "interrupt": True},
    "engage": {"hardEngage": True, "longRangeEngage": True, "diveAccess": True, "peel": True},
    "defense": {"damageReduction": True},
    "vision": {},
    "geo": {},
    "special": {"antiDive": True, "antiCarry": True, "inflatedResistancesTank": True},
    "abilities_meta": {
      "P": {"draftRelevance": "Sunlight marks targets with solar energy detonated by allied champion damage", "damageTypes": ["MAGIC"], "crowdControl": []},
      "Q": {"draftRelevance": "Shield of Daybreak resets basic attack to deliver point-and-click stun", "damageTypes": ["MAGIC"], "crowdControl": ["stun"]},
      "W": {"draftRelevance": "Eclipse grants massive bonus Armor and Magic Resist exploding for magic damage", "damageTypes": ["MAGIC"], "crowdControl": []},
      "E": {"draftRelevance": "Zenith Blade solar sword piercing through units to root and pull Leona to last champion hit", "damageTypes": ["MAGIC"], "crowdControl": ["root"], "isSkillshot": True, "isProjectile": True},
      "R": {"draftRelevance": "Solar Flare long-range solar beam stunning enemies in epicenter and slowing surrounding area", "damageTypes": ["MAGIC"], "crowdControl": ["stun", "slow"], "isSkillshot": True}
    }
  },
  "Lillia": {
    "dmg_profile": "MAGIC",
    "damage": {"magic": True, "true": True, "burst": True, "sustained": True, "percentMaxHp": True, "abilityReliance": True},
    "mobility": {"ms": True, "intensity": "HIGH"},
    "cc": {"sleep": True, "slow": True, "interrupt": True},
    "engage": {"aoeInitiation": True, "counterEngage": True},
    "defense": {"selfHealing": True},
    "vision": {},
    "geo": {},
    "special": {"antiTank": True, "antiDive": True},
    "abilities_meta": {
      "P": {"draftRelevance": "Dream-Laden Bough marks targets with % max HP magic burn and heals Lillia over time", "damageTypes": ["MAGIC"], "crowdControl": []},
      "Q": {"draftRelevance": "Blooming Blows spins censer dealing magic damage and true damage on outer edge while stacking MS", "damageTypes": ["MAGIC", "TRUE"], "crowdControl": []},
      "W": {"draftRelevance": "Watch Out! Eep! leaps and slams dealing 3x critical magic damage in epicenter", "damageTypes": ["MAGIC"], "crowdControl": []},
      "E": {"draftRelevance": "Swirlseed rolls rolling seed bowling ball indefinitely across map until hitting terrain/enemy", "damageTypes": ["MAGIC"], "crowdControl": ["slow"], "isSkillshot": True, "isProjectile": True},
      "R": {"draftRelevance": "Lilting Lullaby makes all enemies affected by Dream Dust drowsy before putting them to Sleep", "damageTypes": ["MAGIC"], "crowdControl": ["sleep", "slow"], "isPointAndClick": True}
    }
  },
  "Lissandra": {
    "dmg_profile": "MAGIC",
    "damage": {"magic": True, "burst": True, "abilityReliance": True},
    "mobility": {"dash": True, "blink": True, "intensity": "MEDIUM"},
    "cc": {"root": True, "stun": True, "slow": True, "interrupt": True},
    "engage": {"hardEngage": True, "diveAccess": True, "aoeInitiation": True, "peel": True},
    "defense": {"invulnerability": True, "selfHealing": True, "untargetability": True},
    "vision": {},
    "geo": {},
    "special": {"antiCarry": True, "antiDive": True},
    "abilities_meta": {
      "P": {"draftRelevance": "Iceborn Subjugation fallen enemy champions rise as frozen thralls chasing enemies and detonating", "damageTypes": ["MAGIC"], "crowdControl": ["slow"]},
      "Q": {"draftRelevance": "Ice Shard linear ice spear shattering on first unit to slow and pierce enemies behind", "damageTypes": ["MAGIC"], "crowdControl": ["slow"], "isSkillshot": True, "isProjectile": True},
      "W": {"draftRelevance": "Ring of Frost freezes surrounding area instantly rooting all nearby enemies in place", "damageTypes": ["MAGIC"], "crowdControl": ["root"]},
      "E": {"draftRelevance": "Glacial Path throws ice claw forward allowing recast to teleport Lissandra to its location", "damageTypes": ["MAGIC"], "crowdControl": [], "isSkillshot": True},
      "R": {"draftRelevance": "Frozen Tomb point-and-click stun on enemy or self-cast Golden Stasis invulnerability + heal", "damageTypes": ["MAGIC"], "crowdControl": ["stun", "slow"], "isPointAndClick": True}
    }
  },
  "Locke": {
    "dmg_profile": "PHYSICAL",
    "damage": {"physical": True, "magic": True, "burst": True, "abilityReliance": True},
    "mobility": {"dash": True, "intensity": "MEDIUM"},
    "cc": {"suppression": True, "slow": True, "interrupt": True},
    "engage": {"hardEngage": True, "diveAccess": True},
    "defense": {"shield": True},
    "vision": {},
    "geo": {},
    "special": {"antiCarry": True},
    "abilities_meta": {
      "P": {"draftRelevance": "Exorcist passive marking targets with ashen branded seals", "damageTypes": ["PHYSICAL"], "crowdControl": []},
      "Q": {"draftRelevance": "Ritual Nails launches piercing ashen nails slowing enemies in line", "damageTypes": ["PHYSICAL"], "crowdControl": ["slow"], "isSkillshot": True, "isProjectile": True},
      "W": {"draftRelevance": "Soul Ignition ignites seals to detonate magic burst and grant barrier", "damageTypes": ["MAGIC"], "crowdControl": []},
      "E": {"draftRelevance": "Ashen Pursuit forward dash slashing enemies and resetting on branded kills", "damageTypes": ["PHYSICAL"], "crowdControl": []},
      "R": {"draftRelevance": "Purgatory suppresses target in ritual judgment isolating them from allies", "damageTypes": ["PHYSICAL"], "crowdControl": ["suppression"], "isPointAndClick": True}
    }
  },
  "Lucian": {
    "dmg_profile": "PHYSICAL",
    "damage": {"physical": True, "magic": True, "burst": True, "sustained": True, "autoAttackReliance": True},
    "mobility": {"dash": True, "intensity": "HIGH"},
    "cc": {},
    "engage": {"diveAccess": True},
    "defense": {},
    "vision": {},
    "geo": {},
    "special": {"enchanterSynergy": True, "antiDive": True},
    "abilities_meta": {
      "P": {"draftRelevance": "Lightslinger ability casts grant double-shot basic attack; Vigilance enchanter magic bonus", "damageTypes": ["PHYSICAL", "MAGIC"], "crowdControl": []},
      "Q": {"draftRelevance": "Piercing Light laser bolt piercing through target unit to strike enemies behind in line", "damageTypes": ["PHYSICAL"], "crowdControl": [], "isPointAndClick": True},
      "W": {"draftRelevance": "Ardent Blaze cross-shaped missile marking enemies to grant movement speed when hit", "damageTypes": ["MAGIC"], "crowdControl": [], "isSkillshot": True, "isProjectile": True},
      "E": {"draftRelevance": "Relentless Pursuit dash cleansing all slows and reducing cooldown on Lightslinger double-taps", "damageTypes": [], "crowdControl": []},
      "R": {"draftRelevance": "The Culling rapid channeled barrage of bullets firing in fixed direction while moving", "damageTypes": ["PHYSICAL"], "crowdControl": [], "isChanneled": True, "isSkillshot": True, "isProjectile": True}
    }
  },
  "Lulu": {
    "dmg_profile": "MAGIC",
    "damage": {"magic": True, "abilityReliance": True},
    "mobility": {"ms": True, "intensity": "LOW"},
    "cc": {"polymorph": True, "knockup": True, "slow": True, "interrupt": True},
    "engage": {"peel": True, "disengage": True, "counterEngage": True},
    "defense": {"shield": True},
    "vision": {"reveal": True, "trueSight": True},
    "geo": {},
    "special": {"antiDive": True, "antiCarry": True, "enchanterSteroid": True},
    "abilities_meta": {
      "P": {"draftRelevance": "Pix, Faerie Companion fires homing magic bolts assisting user or shielded ally", "damageTypes": ["MAGIC"], "crowdControl": []},
      "Q": {"draftRelevance": "Glitterlance dual magic lasers from Lulu and Pix applying heavy decaying slow", "damageTypes": ["MAGIC"], "crowdControl": ["slow"], "isSkillshot": True, "isProjectile": True},
      "W": {"draftRelevance": "Whimsy premier anti-diver polymorph disabling enemy attacks/spells or buffing ally attack speed/MS", "damageTypes": [], "crowdControl": ["polymorph"], "isPointAndClick": True},
      "E": {"draftRelevance": "Help, Pix! shields ally attaching Pix or damages enemy champion revealing their position", "damageTypes": ["MAGIC"], "crowdControl": [], "isPointAndClick": True},
      "R": {"draftRelevance": "Wild Growth enlarges ally granting massive bonus HP aura and knocking up nearby enemies", "damageTypes": [], "crowdControl": ["knockup", "slow"], "isPointAndClick": True}
    }
  },
  "Lux": {
    "dmg_profile": "MAGIC",
    "damage": {"magic": True, "burst": True, "abilityReliance": True},
    "mobility": {"intensity": "NONE"},
    "cc": {"root": True, "slow": True},
    "engage": {"longRangeEngage": True, "peel": True},
    "defense": {"shield": True},
    "vision": {"scouting": True, "reveal": True},
    "geo": {},
    "special": {"antiSiege": True, "lowMobilitySquishy": True},
    "abilities_meta": {
      "P": {"draftRelevance": "Illumination damaging spells mark enemies to be detonated by basic attacks or ult", "damageTypes": ["MAGIC"], "crowdControl": []},
      "Q": {"draftRelevance": "Light Binding two-target skillshot root binding first two enemies struck", "damageTypes": ["MAGIC"], "crowdControl": ["root"], "isSkillshot": True, "isProjectile": True},
      "W": {"draftRelevance": "Prismatic Barrier boomerang wand applying stacking shields on outward and return path", "damageTypes": [], "crowdControl": [], "isSkillshot": True, "isProjectile": True},
      "E": {"draftRelevance": "Lucent Singularity expanding light zone revealing area, slowing and detonating for AP burst", "damageTypes": ["MAGIC"], "crowdControl": ["slow"], "isSkillshot": True},
      "R": {"draftRelevance": "Final Spark extreme range giant laser beam igniting and refreshing Illumination marks", "damageTypes": ["MAGIC"], "crowdControl": [], "isSkillshot": True}
    }
  },
  "Malphite": {
    "dmg_profile": "MAGIC",
    "damage": {"magic": True, "burst": True, "abilityReliance": True},
    "mobility": {"dash": True, "intensity": "MEDIUM", "linearCharge": True},
    "cc": {"knockup": True, "slow": True, "interrupt": True},
    "engage": {"hardEngage": True, "aoeInitiation": True, "counterEngage": True, "peel": True},
    "defense": {"shield": True},
    "vision": {},
    "geo": {},
    "special": {"antiCarry": True, "antiDive": True, "antiAA": True, "inflatedResistancesTank": True},
    "abilities_meta": {
      "P": {"draftRelevance": "Granite Shield passive barrier absorbing 10% maximum health resetting out of combat", "damageTypes": [], "crowdControl": []},
      "Q": {"draftRelevance": "Seismic Shard point-and-click earth shard stealing percentage of target's movement speed", "damageTypes": ["MAGIC"], "crowdControl": ["slow"], "isPointAndClick": True, "isProjectile": True},
      "W": {"draftRelevance": "Thunderclap passive armor scaling multiplier and empowered cleaving basic attacks", "damageTypes": ["PHYSICAL"], "crowdControl": []},
      "E": {"draftRelevance": "Ground Slam slams ground dealing magic damage scaling with armor and reducing enemy attack speed by 50%", "damageTypes": ["MAGIC"], "crowdControl": []},
      "R": {"draftRelevance": "Unstoppable Force premier unstoppable high-speed charge knocking up all enemies in radius", "damageTypes": ["MAGIC"], "crowdControl": ["knockup"], "isSkillshot": True}
    }
  },
  "Malzahar": {
    "dmg_profile": "MAGIC",
    "damage": {"magic": True, "burst": True, "sustained": True, "percentMaxHp": True, "abilityReliance": True},
    "mobility": {"intensity": "NONE"},
    "cc": {"suppression": True, "silence": True, "interrupt": True},
    "engage": {"peel": True, "counterEngage": True},
    "defense": {"spellShield": True, "damageReduction": True, "ccImmunity": True},
    "vision": {},
    "geo": {},
    "special": {"antiCarry": True, "antiDive": True, "lowMobilitySquishy": True},
    "abilities_meta": {
      "P": {"draftRelevance": "Void Shift passive spell shield granting 90% damage reduction and complete crowd control immunity", "damageTypes": [], "crowdControl": []},
      "Q": {"draftRelevance": "Call of the Void twin void gates opening to silence enemies and refresh Malefic Visions", "damageTypes": ["MAGIC"], "crowdControl": ["silence"], "isSkillshot": True},
      "W": {"draftRelevance": "Void Swarm summons voidlings swarming targets afflicted with Malefic Visions", "damageTypes": ["MAGIC"], "crowdControl": []},
      "E": {"draftRelevance": "Malefic Visions point-and-click DOT spreading to nearest enemy upon target death and refunding mana", "damageTypes": ["MAGIC"], "crowdControl": [], "isPointAndClick": True},
      "R": {"draftRelevance": "Nether Grasp point-and-click suppression laser tethering target for 2.5s over % max HP Null Zone", "damageTypes": ["MAGIC"], "crowdControl": ["suppression"], "isPointAndClick": True, "isChanneled": True}
    }
  },
  "Maokai": {
    "dmg_profile": "MAGIC",
    "damage": {"magic": True, "burst": True, "percentMaxHp": True, "abilityReliance": True},
    "mobility": {"dash": True, "intensity": "LOW"},
    "cc": {"root": True, "knockup": True, "displacement": True, "slow": True, "interrupt": True},
    "engage": {"hardEngage": True, "longRangeEngage": True, "peel": True, "counterEngage": True, "aoeInitiation": True},
    "defense": {"selfHealing": True, "untargetability": True},
    "vision": {"scouting": True},
    "geo": {},
    "special": {"antiDive": True, "antiEngage": True, "inflatedResistancesTank": True},
    "abilities_meta": {
      "P": {"draftRelevance": "Sap Magic heals Maokai upon basic attacking, cooldown reduced whenever spells are cast nearby", "damageTypes": [], "crowdControl": []},
      "Q": {"draftRelevance": "Bramble Smash shockwave knocking back nearby enemies and slowing in a line", "damageTypes": ["MAGIC"], "crowdControl": ["displacement", "knockup", "slow"], "isSkillshot": True},
      "W": {"draftRelevance": "Twisted Advance becomes untargetable and dashes directly to target rooting them point-and-click", "damageTypes": ["MAGIC"], "crowdControl": ["root"], "isPointAndClick": True},
      "E": {"draftRelevance": "Sapling Toss tosses saplings into brush granting vision and slowing/damaging approaching enemies", "damageTypes": ["MAGIC"], "crowdControl": ["slow"], "isSkillshot": True},
      "R": {"draftRelevance": "Nature's Grasp massive colossus wave of roots spanning entire lanes to root all enemies in path", "damageTypes": ["MAGIC"], "crowdControl": ["root"], "isSkillshot": True}
    }
  },
  "MasterYi": {
    "dmg_profile": "TRUE",
    "damage": {"true": True, "physical": True, "burst": True, "sustained": True, "onHit": True, "autoAttackReliance": True},
    "mobility": {"ms": True, "intensity": "HIGH", "reset": True},
    "cc": {},
    "engage": {"diveAccess": True},
    "defense": {"untargetability": True, "damageReduction": True, "selfHealing": True, "slowImmunity": True},
    "vision": {},
    "geo": {},
    "special": {"antiTank": True, "antiSlow": True},
    "abilities_meta": {
      "P": {"draftRelevance": "Double Strike strikes twice every 4th consecutive basic attack", "damageTypes": ["PHYSICAL"], "crowdControl": []},
      "Q": {"draftRelevance": "Alpha Strike becomes untargetable teleporting between up to 4 targets and reducing cooldown on AA", "damageTypes": ["PHYSICAL"], "crowdControl": [], "isPointAndClick": True},
      "W": {"draftRelevance": "Meditate channeled damage reduction reducing incoming damage by up to 90% and healing rapidly", "damageTypes": [], "crowdControl": [], "isChanneled": True},
      "E": {"draftRelevance": "Wuju Style passive bonus AD and active true damage on every basic attack for 5 seconds", "damageTypes": ["TRUE"], "crowdControl": []},
      "R": {"draftRelevance": "Highlander complete immunity to all slows, bonus attack speed, movement speed and takedown extensions", "damageTypes": [], "crowdControl": []}
    }
  },
  "Mel": {
    "dmg_profile": "MAGIC",
    "damage": {"magic": True, "burst": True, "abilityReliance": True},
    "mobility": {"intensity": "NONE"},
    "cc": {"root": True, "slow": True, "interrupt": True},
    "engage": {"peel": True, "counterEngage": True},
    "defense": {"shield": True},
    "vision": {},
    "geo": {},
    "special": {"antiDive": True, "lowMobilitySquishy": True},
    "abilities_meta": {
      "P": {"draftRelevance": "Soul Reflection mirrors spell damage into defensive energy weaves", "damageTypes": ["MAGIC"], "crowdControl": []},
      "Q": {"draftRelevance": "Radiant Volley fires volley of golden soul bolts piercing line", "damageTypes": ["MAGIC"], "crowdControl": [], "isSkillshot": True, "isProjectile": True},
      "W": {"draftRelevance": "Rebuttal defensive barrier reflecting projectile damage and granting shielding", "damageTypes": [], "crowdControl": []},
      "E": {"draftRelevance": "Solar Snare golden tether snare trapping and rooting enemies after brief windup", "damageTypes": ["MAGIC"], "crowdControl": ["root"], "isSkillshot": True},
      "R": {"draftRelevance": "Golden Eclipse solar detonation unleashing wide radius burst and blinding brilliance", "damageTypes": ["MAGIC"], "crowdControl": ["slow"]}
    }
  },
  "Milio": {
    "dmg_profile": "MAGIC",
    "damage": {"magic": True, "abilityReliance": True},
    "mobility": {"ms": True, "intensity": "LOW"},
    "cc": {"knockback": True, "slow": True, "interrupt": True},
    "engage": {"peel": True, "disengage": True, "counterEngage": True},
    "defense": {"allyHealing": True, "shield": True, "ccCleanse": True},
    "vision": {},
    "geo": {},
    "special": {"antiDive": True, "antiCC": True, "enchanterSteroid": True},
    "abilities_meta": {
      "P": {"draftRelevance": "Fired Up! touching Milio's spells buffs allies to deal extra burn damage and ignite targets", "damageTypes": ["MAGIC"], "crowdControl": []},
      "Q": {"draftRelevance": "Ultra Mega Fire Kick kicks fireball kicking back first enemy hit and expanding in slow zone", "damageTypes": ["MAGIC"], "crowdControl": ["knockback", "slow"], "isSkillshot": True, "isProjectile": True},
      "W": {"draftRelevance": "Cozy Campfire area expanding allied attack range by 10-20% and healing over duration", "damageTypes": [], "crowdControl": []},
      "E": {"draftRelevance": "Warm Hugs 2-charge targeted shield granting bonus movement speed to recipient", "damageTypes": [], "crowdControl": [], "isPointAndClick": True},
      "R": {"draftRelevance": "Breath of Life instant teamwide AOE crowd control cleanse and massive heal", "damageTypes": [], "crowdControl": []}
    }
  }
}
