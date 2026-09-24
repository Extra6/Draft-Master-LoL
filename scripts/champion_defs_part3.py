# Part 3: Champions MissFortune to Sion (41 champions)

DEFS_PART3 = {
  "MissFortune": {
    "dmg_profile": "PHYSICAL",
    "damage": {"physical": True, "magic": True, "burst": True, "abilityReliance": True},
    "mobility": {"ms": True, "intensity": "LOW"},
    "cc": {"slow": True},
    "engage": {"aoeInitiation": True},
    "defense": {},
    "vision": {},
    "geo": {},
    "special": {"antiCarry": True, "lowMobilitySquishy": True},
    "abilities_meta": {
      "P": {"draftRelevance": "Love Tap basic attacks against new targets deal heavy bonus physical damage", "damageTypes": ["PHYSICAL"], "crowdControl": []},
      "Q": {"draftRelevance": "Double Up ricochet bullet critically striking second target behind first unit", "damageTypes": ["PHYSICAL"], "crowdControl": [], "isPointAndClick": True, "isProjectile": True},
      "W": {"draftRelevance": "Strut passive out-of-combat movement speed and active maximum attack speed steroid", "damageTypes": [], "crowdControl": []},
      "E": {"draftRelevance": "Make It Rain rain of bullets dealing magic damage and applying heavy slow in zone", "damageTypes": ["MAGIC"], "crowdControl": ["slow"], "isSkillshot": True},
      "R": {"draftRelevance": "Bullet Time massive channeled cone bullet storm critically striking entire teamfights", "damageTypes": ["PHYSICAL"], "crowdControl": [], "isChanneled": True, "isProjectile": True}
    }
  },
  "MonkeyKing": {
    "dmg_profile": "PHYSICAL",
    "damage": {"physical": True, "magic": True, "burst": True, "sustained": True, "percentMaxHp": True, "autoAttackReliance": True},
    "mobility": {"dash": True, "intensity": "MEDIUM"},
    "cc": {"knockup": True, "interrupt": True},
    "engage": {"hardEngage": True, "diveAccess": True, "aoeInitiation": True, "peel": True},
    "defense": {"damageReduction": False},
    "vision": {"stealth": True},
    "geo": {},
    "special": {"antiCarry": True, "antiDive": True},
    "abilities_meta": {
      "P": {"draftRelevance": "Stone Skin stacking Armor and health regeneration when fighting champions", "damageTypes": [], "crowdControl": []},
      "Q": {"draftRelevance": "Crushing Blow empowered staff strike gaining range, bonus damage and shredding armor by up to 30%", "damageTypes": ["PHYSICAL"], "crowdControl": []},
      "W": {"draftRelevance": "Warrior Trickster dashes into stealth leaving stationary clone that mirrors Wukong's spells", "damageTypes": ["MAGIC"], "crowdControl": []},
      "E": {"draftRelevance": "Nimbus Strike dashes to target and 2 nearby enemies granting attack speed steroid", "damageTypes": ["MAGIC"], "crowdControl": [], "isPointAndClick": True},
      "R": {"draftRelevance": "Cyclone 2-cast spinning staff knocking up enemies in path each cast and dealing % max HP", "damageTypes": ["PHYSICAL"], "crowdControl": ["knockup"]}
    }
  },
  "Mordekaiser": {
    "dmg_profile": "MAGIC",
    "damage": {"magic": True, "burst": True, "sustained": True, "percentMaxHp": True, "abilityReliance": True},
    "mobility": {"intensity": "NONE"},
    "cc": {"displacement": True, "slow": True, "banishToRealm": True, "interrupt": True},
    "engage": {"peel": True, "counterEngage": True},
    "defense": {"shield": True, "selfHealing": True},
    "vision": {},
    "geo": {},
    "special": {"antiTank": True, "antiDive": True, "antiCarry": True},
    "abilities_meta": {
      "P": {"draftRelevance": "Darkness Rise damaging aura dealing % max HP magic damage and granting movement speed", "damageTypes": ["MAGIC"], "crowdControl": []},
      "Q": {"draftRelevance": "Obliterate mace slam dealing amplified damage against single isolated enemies", "damageTypes": ["MAGIC"], "crowdControl": [], "isSkillshot": True},
      "W": {"draftRelevance": "Indestructible stores damage dealt/taken as shield with second cast converting into heal", "damageTypes": [], "crowdControl": []},
      "E": {"draftRelevance": "Death's Grasp passive magic penetration and iron claw pull dragging enemies inward", "damageTypes": ["MAGIC"], "crowdControl": ["displacement"], "isSkillshot": True},
      "R": {"draftRelevance": "Realm of Death banishes target into Death Realm 1v1 for 7s and steals 10% of their core stats", "damageTypes": ["MAGIC"], "crowdControl": ["banishToRealm"], "isPointAndClick": True}
    }
  },
  "Morgana": {
    "dmg_profile": "MAGIC",
    "damage": {"magic": True, "burst": True, "percentMissingHp": True, "abilityReliance": True},
    "mobility": {"intensity": "NONE"},
    "cc": {"root": True, "stun": True, "slow": True, "interrupt": True},
    "engage": {"peel": True, "counterEngage": True, "disengage": True},
    "defense": {"spellShield": True, "ccImmunity": True, "selfHealing": True},
    "vision": {},
    "geo": {},
    "special": {"antiCC": True, "antiDive": True, "antiEngage": True},
    "abilities_meta": {
      "P": {"draftRelevance": "Soul Siphon heals Morgana whenever she deals ability damage to champions or monsters", "damageTypes": [], "crowdControl": []},
      "Q": {"draftRelevance": "Dark Binding premier long-duration skillshot root locking enemies in place for up to 3 seconds", "damageTypes": ["MAGIC"], "crowdControl": ["root"], "isSkillshot": True, "isProjectile": True},
      "W": {"draftRelevance": "Tormented Shadow pool of cursed ground dealing damage scaling with enemy missing health", "damageTypes": ["MAGIC"], "crowdControl": []},
      "E": {"draftRelevance": "Black Shield targeted spell shield blocking all incoming crowd control until shattered", "damageTypes": [], "crowdControl": [], "isPointAndClick": True},
      "R": {"draftRelevance": "Soul Shackles tethers all nearby enemies granting MS, dealing magic damage and stunning after delay", "damageTypes": ["MAGIC"], "crowdControl": ["stun", "slow"], "isChanneled": True}
    }
  },
  "Naafiri": {
    "dmg_profile": "PHYSICAL",
    "damage": {"physical": True, "burst": True, "execute": True, "abilityReliance": True},
    "mobility": {"dash": True, "intensity": "HIGH"},
    "cc": {"slow": True},
    "engage": {"diveAccess": True, "backlineAccess": True},
    "defense": {"shield": True, "selfHealing": True},
    "vision": {},
    "geo": {},
    "special": {"antiCarry": True},
    "abilities_meta": {
      "P": {"draftRelevance": "We Are More spawns Packmates that attack Naafiri's targets and block skillshots", "damageTypes": ["PHYSICAL"], "crowdControl": []},
      "Q": {"draftRelevance": "Darkin Daggers 2-cast skillshot applying bleed and heavy execute damage on second hit", "damageTypes": ["PHYSICAL"], "crowdControl": [], "isSkillshot": True, "isProjectile": True},
      "W": {"draftRelevance": "Hounds' Pursuit target dash charging through terrain with pack to collide with champion", "damageTypes": ["PHYSICAL"], "crowdControl": ["slow"], "isPointAndClick": True},
      "E": {"draftRelevance": "Eviscerate short repositioning dash recalling packmates and dealing AOE physical damage", "damageTypes": ["PHYSICAL"], "crowdControl": []},
      "R": {"draftRelevance": "The Call of the Pack empowers hounds, grants true sight vision, massive movespeed and barrier", "damageTypes": [], "crowdControl": []}
    }
  },
  "Nami": {
    "dmg_profile": "MAGIC",
    "damage": {"magic": True, "burst": True, "abilityReliance": True},
    "mobility": {"ms": True, "intensity": "LOW"},
    "cc": {"knockup": True, "slow": True, "stun": True, "interrupt": True},
    "engage": {"counterEngage": True, "disengage": True, "peel": True, "aoeInitiation": True},
    "defense": {"allyHealing": True, "selfHealing": True},
    "vision": {},
    "geo": {},
    "special": {"antiDive": True, "enchanterSteroid": True},
    "abilities_meta": {
      "P": {"draftRelevance": "Surging Tides allies touched by Nami's abilities gain burst of movement speed", "damageTypes": [], "crowdControl": []},
      "Q": {"draftRelevance": "Aqua Prison bubble skillshot suspending enemies in air for 1.5s as airborne knockup", "damageTypes": ["MAGIC"], "crowdControl": ["knockup", "stun"], "isSkillshot": True},
      "W": {"draftRelevance": "Ebb and Flow stream of water bouncing between allies to heal and enemies to damage", "damageTypes": ["MAGIC"], "crowdControl": [], "isPointAndClick": True},
      "E": {"draftRelevance": "Tidecaller's Blessing buffs ally's next 3 basic attacks or spells with magic damage and slows", "damageTypes": ["MAGIC"], "crowdControl": ["slow"], "isPointAndClick": True},
      "R": {"draftRelevance": "Tidal Wave colossal tidal wave knocking up and heavily slowing all enemies across lane", "damageTypes": ["MAGIC"], "crowdControl": ["knockup", "slow"], "isSkillshot": True}
    }
  },
  "Nasus": {
    "dmg_profile": "PHYSICAL",
    "damage": {"physical": True, "magic": True, "sustained": True, "percentMaxHp": True, "autoAttackReliance": True},
    "mobility": {"intensity": "NONE"},
    "cc": {"slow": True, "cripple": True},
    "engage": {"peel": True},
    "defense": {"selfHealing": True},
    "vision": {},
    "geo": {},
    "special": {"antiAA": True, "antiTank": True, "antiCarry": True},
    "abilities_meta": {
      "P": {"draftRelevance": "Soul Eater innate lifesteal granting scaling sustain on all basic attacks and Qs", "damageTypes": [], "crowdControl": []},
      "Q": {"draftRelevance": "Siphoning Strike infinitely stacking physical damage on last-hitting units", "damageTypes": ["PHYSICAL"], "crowdControl": []},
      "W": {"draftRelevance": "Wither point-and-click crippling slow reducing enemy movement speed by up to 95% and attack speed by 50%", "damageTypes": [], "crowdControl": ["slow", "cripple"], "isPointAndClick": True},
      "E": {"draftRelevance": "Spirit Fire circular fire field shredding up to 35% of enemy armor in zone", "damageTypes": ["MAGIC"], "crowdControl": []},
      "R": {"draftRelevance": "Fury of the Sands gains bonus health, Armor/MR, halves Q cooldown and burns nearby enemies for % max HP", "damageTypes": ["MAGIC"], "crowdControl": []}
    }
  },
  "Nautilus": {
    "dmg_profile": "MAGIC",
    "damage": {"magic": True, "burst": True, "percentMaxHp": True, "abilityReliance": True},
    "mobility": {"dash": True, "intensity": "LOW"},
    "cc": {"knockup": True, "root": True, "displacement": True, "slow": True, "interrupt": True},
    "engage": {"hardEngage": True, "longRangeEngage": True, "peel": True, "counterEngage": True},
    "defense": {"shield": True},
    "vision": {},
    "geo": {"wallInteraction": True},
    "special": {"antiCarry": True, "antiDive": True, "inflatedResistancesTank": True},
    "abilities_meta": {
      "P": {"draftRelevance": "Staggering Blow basic attacks deal bonus magic damage and root targets point-and-click", "damageTypes": ["MAGIC"], "crowdControl": ["root"]},
      "Q": {"draftRelevance": "Dredge Line anchor hook pulling target and Nautilus together, pulls to terrain with CDR", "damageTypes": ["MAGIC"], "crowdControl": ["displacement"], "isSkillshot": True, "isProjectile": True, "isTerrainDependent": True},
      "W": {"draftRelevance": "Titan's Wrath grants max health scaling shield and infuses basic attacks with AOE burn", "damageTypes": ["MAGIC"], "crowdControl": []},
      "E": {"draftRelevance": "Riptide triple explosive water ripple radiating outward dealing magic damage and slowing", "damageTypes": ["MAGIC"], "crowdControl": ["slow"]},
      "R": {"draftRelevance": "Depth Charge unavoidable point-and-click homing seismic charge knocking up targets in path and prime target", "damageTypes": ["MAGIC"], "crowdControl": ["knockup", "stun"], "isPointAndClick": True}
    }
  },
  "Neeko": {
    "dmg_profile": "MAGIC",
    "damage": {"magic": True, "burst": True, "abilityReliance": True},
    "mobility": {"ms": True, "intensity": "LOW"},
    "cc": {"knockup": True, "root": True, "slow": True, "stun": True, "interrupt": True},
    "engage": {"hardEngage": True, "aoeInitiation": True, "peel": True},
    "defense": {"shield": True},
    "vision": {"stealth": True},
    "geo": {},
    "special": {"antiDive": True, "antiEngage": True},
    "abilities_meta": {
      "P": {"draftRelevance": "Inherent Glamour shapeshifts into allied champions, minions, monsters or wards for deception", "damageTypes": [], "crowdControl": []},
      "Q": {"draftRelevance": "Blooming Burst flower petal explosion blooming up to 2 additional times if hitting champions/killing units", "damageTypes": ["MAGIC"], "crowdControl": [], "isSkillshot": True},
      "W": {"draftRelevance": "Shapesplitter passive 3-hit magic burst/MS and active momentary invisibility sending forward clone", "damageTypes": ["MAGIC"], "crowdControl": []},
      "E": {"draftRelevance": "Tangle-Barbs projectile root empowering in speed, size and root duration when passing through units", "damageTypes": ["MAGIC"], "crowdControl": ["root"], "isSkillshot": True, "isProjectile": True},
      "R": {"draftRelevance": "Pop Blossom leaps into air suspending and knocking up all nearby enemies before crashing with massive AP stun", "damageTypes": ["MAGIC"], "crowdControl": ["knockup", "stun"]}
    }
  },
  "Nidalee": {
    "dmg_profile": "MAGIC",
    "damage": {"magic": True, "physical": True, "burst": True, "percentMissingHp": True, "percentCurrentHp": True, "abilityReliance": True},
    "mobility": {"leap": True, "ms": True, "intensity": "HIGH", "reset": True},
    "cc": {},
    "engage": {"diveAccess": True},
    "defense": {"allyHealing": True, "selfHealing": True},
    "vision": {"scouting": True, "reveal": True},
    "geo": {},
    "special": {"antiCarry": True, "antiSiege": True},
    "abilities_meta": {
      "P": {"draftRelevance": "Prowl movement speed through brush and Hunt mark granting cougar leaps extended range", "damageTypes": [], "crowdControl": []},
      "Q": {"draftRelevance": "Javelin Toss extreme range sniper spear / Takedown cougar execute scaling with missing health", "damageTypes": ["MAGIC"], "crowdControl": [], "isSkillshot": True, "isProjectile": True},
      "W": {"draftRelevance": "Bushwhack stealth traps revealing enemies / Pounce cougar leap resetting on hunted targets", "damageTypes": ["MAGIC"], "crowdControl": []},
      "E": {"draftRelevance": "Primal Surge single target heal granting massive attack speed / Swipe cougar claw sweep", "damageTypes": ["MAGIC"], "crowdControl": [], "isPointAndClick": True},
      "R": {"draftRelevance": "Aspect of the Cougar transforms between ranged human form and aggressive melee cougar form", "damageTypes": [], "crowdControl": []}
    }
  },
  "Nilah": {
    "dmg_profile": "PHYSICAL",
    "damage": {"physical": True, "burst": True, "sustained": True, "onHit": True, "autoAttackReliance": True},
    "mobility": {"dash": True, "intensity": "MEDIUM"},
    "cc": {"displacement": True, "slow": True, "interrupt": True},
    "engage": {"hardEngage": True, "diveAccess": True, "aoeInitiation": True},
    "defense": {"basicAttackDenial": True, "damageReduction": True, "selfHealing": True, "allyHealing": True, "shield": True},
    "vision": {},
    "geo": {},
    "special": {"antiAA": True, "antiDive": True},
    "abilities_meta": {
      "P": {"draftRelevance": "Joy Unending shares bonus XP with laning partner and amplifies allied heals and shields", "damageTypes": [], "crowdControl": []},
      "Q": {"draftRelevance": "Formless Blade whip strike granting bonus attack range, attack speed and cleaving auto-attacks", "damageTypes": ["PHYSICAL"], "crowdControl": [], "isSkillshot": True},
      "W": {"draftRelevance": "Jubilant Veil dodges all basic attacks, reduces magic damage taken by 25% and shares shroud with allies", "damageTypes": [], "crowdControl": []},
      "E": {"draftRelevance": "Slipstream 2-charge dash passing through units and buffing next Q", "damageTypes": ["PHYSICAL"], "crowdControl": []},
      "R": {"draftRelevance": "Apotheosis vortex whip pulling all nearby enemies into center and healing Nilah and allies", "damageTypes": ["PHYSICAL"], "crowdControl": ["displacement", "slow"]}
    }
  },
  "Nocturne": {
    "dmg_profile": "PHYSICAL",
    "damage": {"physical": True, "magic": True, "burst": True, "sustained": True, "autoAttackReliance": True},
    "mobility": {"dash": True, "ms": True, "intensity": "HIGH", "linearCharge": True},
    "cc": {"fear": True, "nearsight": True, "interrupt": True},
    "engage": {"hardEngage": True, "longRangeEngage": True, "diveAccess": True, "backlineAccess": True},
    "defense": {"spellShield": True, "selfHealing": True},
    "vision": {"nearsight": True},
    "geo": {},
    "special": {"antiCarry": True, "antiMage": True},
    "abilities_meta": {
      "P": {"draftRelevance": "Umbra Blades periodic cleaving basic attack healing Nocturne per unit hit", "damageTypes": ["PHYSICAL"], "crowdControl": []},
      "Q": {"draftRelevance": "Duskbringer dusk trail granting bonus AD, movement speed and ghosting along path", "damageTypes": ["PHYSICAL"], "crowdControl": [], "isSkillshot": True, "isProjectile": True},
      "W": {"draftRelevance": "Shroud of Darkness passive attack speed and spell shield blocking an enemy ability to double AS", "damageTypes": [], "crowdControl": []},
      "E": {"draftRelevance": "Unspeakable Horror psychic tether dealing magic damage and fearing target if leash maintained", "damageTypes": ["MAGIC"], "crowdControl": ["fear"], "isPointAndClick": True},
      "R": {"draftRelevance": "Paranoia global darkness removing allied vision and launching unstoppable long-range dash to target", "damageTypes": ["PHYSICAL"], "crowdControl": ["nearsight"], "isPointAndClick": True}
    }
  },
  "Nunu": {
    "dmg_profile": "MAGIC",
    "damage": {"magic": True, "true": True, "burst": True, "abilityReliance": True},
    "mobility": {"ms": True, "intensity": "MEDIUM", "linearCharge": True},
    "cc": {"knockup": True, "root": True, "slow": True, "interrupt": True},
    "engage": {"hardEngage": True, "longRangeEngage": True, "peel": True, "counterEngage": True},
    "defense": {"selfHealing": True, "shield": True},
    "vision": {},
    "geo": {},
    "special": {"antiDive": True, "antiObjective": True, "inflatedResistancesTank": True},
    "abilities_meta": {
      "P": {"draftRelevance": "Call of the Freljord attacking champions or monsters buffs Nunu and closest ally with attack/movespeed", "damageTypes": [], "crowdControl": []},
      "Q": {"draftRelevance": "Consume massive true damage bite on monsters/minions and magic damage heal on champions", "damageTypes": ["TRUE", "MAGIC"], "crowdControl": [], "isPointAndClick": True},
      "W": {"draftRelevance": "Biggest Snowball Ever! rolls growing snowball accelerating, turning and knocking up targets hit", "damageTypes": ["MAGIC"], "crowdControl": ["knockup"]},
      "E": {"draftRelevance": "Snowball Barrage flurries snowballs slowing targets and rooting all bound enemies after delay", "damageTypes": ["MAGIC"], "crowdControl": ["root", "slow"], "isSkillshot": True},
      "R": {"draftRelevance": "Absolute Zero channeled blizzard granting massive shield, crippling slow and colossal AP blast", "damageTypes": ["MAGIC"], "crowdControl": ["slow"], "isChanneled": True}
    }
  },
  "Olaf": {
    "dmg_profile": "PHYSICAL",
    "damage": {"physical": True, "true": True, "burst": True, "sustained": True, "autoAttackReliance": True},
    "mobility": {"ms": True, "intensity": "MEDIUM"},
    "cc": {"slow": True},
    "engage": {"diveAccess": True, "backlineAccess": True},
    "defense": {"ccImmunity": True, "selfHealing": True, "shield": True},
    "vision": {},
    "geo": {},
    "special": {"antiCC": True, "antiCarry": True, "antiTank": True},
    "abilities_meta": {
      "P": {"draftRelevance": "Berserker Rage gains up to 100% attack speed and lifesteal based on missing health", "damageTypes": [], "crowdControl": []},
      "Q": {"draftRelevance": "Undertow throwing axe slowing enemies, shredding armor and resetting cooldown on pickup", "damageTypes": ["PHYSICAL"], "crowdControl": ["slow"], "isSkillshot": True, "isProjectile": True},
      "W": {"draftRelevance": "Tough It Out resets basic attack, grants attack speed and provides emergency shield", "damageTypes": [], "crowdControl": []},
      "E": {"draftRelevance": "Reckless Swing true damage strike consuming health, cooldown reduced by basic attacks", "damageTypes": ["TRUE"], "crowdControl": [], "isPointAndClick": True},
      "R": {"draftRelevance": "Ragnarok completely immune to all disables and CC while gaining bonus AD and extending on hit", "damageTypes": [], "crowdControl": []}
    }
  },
  "Orianna": {
    "dmg_profile": "MAGIC",
    "damage": {"magic": True, "burst": True, "sustained": True, "abilityReliance": True},
    "mobility": {"ms": True, "intensity": "NONE"},
    "cc": {"displacement": True, "knockup": True, "slow": True, "interrupt": True},
    "engage": {"peel": True, "counterEngage": True, "aoeInitiation": True},
    "defense": {"shield": True},
    "vision": {"scouting": True},
    "geo": {},
    "special": {"antiDive": True, "enchanterSteroid": True, "lowMobilitySquishy": True},
    "abilities_meta": {
      "P": {"draftRelevance": "Clockwork Windup basic attacks deal bonus magic damage ramping on consecutive hits", "damageTypes": ["MAGIC"], "crowdControl": []},
      "Q": {"draftRelevance": "Command: Attack sends The Ball to target location dealing magic damage along path", "damageTypes": ["MAGIC"], "crowdControl": [], "isSkillshot": True},
      "W": {"draftRelevance": "Command: Dissonance energy pulse dealing magic damage, slowing enemies and speeding allies", "damageTypes": ["MAGIC"], "crowdControl": ["slow"]},
      "E": {"draftRelevance": "Command: Protect attaches The Ball to ally granting shield and bonus Armor and MR", "damageTypes": ["MAGIC"], "crowdControl": [], "isPointAndClick": True},
      "R": {"draftRelevance": "Command: Shockwave vortex shockwave pulling all nearby enemies into center and knocking up", "damageTypes": ["MAGIC"], "crowdControl": ["displacement", "knockup"]}
    }
  },
  "Ornn": {
    "dmg_profile": "MIXED",
    "damage": {"magic": True, "physical": True, "burst": True, "percentMaxHp": True, "abilityReliance": True},
    "mobility": {"dash": True, "intensity": "LOW"},
    "cc": {"knockup": True, "displacement": True, "slow": True, "brittle": True, "interrupt": True},
    "engage": {"hardEngage": True, "longRangeEngage": True, "peel": True, "counterEngage": True, "aoeInitiation": True},
    "defense": {"ccImmunity": True, "shield": False},
    "vision": {},
    "geo": {"terrainCreation": True, "wallInteraction": True},
    "special": {"antiDive": True, "antiTank": True, "inflatedResistancesTank": True},
    "abilities_meta": {
      "P": {"draftRelevance": "Living Forge crafts items anywhere on map and upgrades mythic/masterwork items for team", "damageTypes": [], "crowdControl": []},
      "Q": {"draftRelevance": "Volcanic Rupture fissures ground to slow and erupt into a terrain magma pillar", "damageTypes": ["PHYSICAL"], "crowdControl": ["slow"], "isSkillshot": True, "isTerrainDependent": True},
      "W": {"draftRelevance": "Bellows Breath unstoppable % max HP fire breath applying Brittle debuff to extend CC", "damageTypes": ["MAGIC"], "crowdControl": ["brittle"]},
      "E": {"draftRelevance": "Searing Charge charges forward knocking up enemies in large radius upon hitting terrain/pillar", "damageTypes": ["PHYSICAL"], "crowdControl": ["knockup"], "isTerrainDependent": True},
      "R": {"draftRelevance": "Call of the Forge God summons elemental ram redirected to launch colossal multi-target knockup", "damageTypes": ["MAGIC"], "crowdControl": ["knockup", "slow"], "isSkillshot": True}
    }
  },
  "Pantheon": {
    "dmg_profile": "PHYSICAL",
    "damage": {"physical": True, "magic": True, "burst": True, "execute": True, "abilityReliance": True},
    "mobility": {"leap": True, "intensity": "LOW"},
    "cc": {"stun": True, "slow": True, "interrupt": True},
    "engage": {"hardEngage": True, "semiGlobalEngage": True, "diveAccess": True, "peel": True},
    "defense": {"invulnerability": True},
    "vision": {},
    "geo": {},
    "special": {"antiCarry": True, "antiBurst": True},
    "abilities_meta": {
      "P": {"draftRelevance": "Mortal Will 5-spell/attack stack empowering next basic ability with lethal bonus effects", "damageTypes": [], "crowdControl": []},
      "Q": {"draftRelevance": "Comet Spear thrust or thrown spear critically striking targets below 20% health", "damageTypes": ["PHYSICAL"], "crowdControl": ["slow"], "isSkillshot": True, "isProjectile": True},
      "W": {"draftRelevance": "Shield Vault point-and-click leap stun delivering 3 rapid basic attacks when empowered", "damageTypes": ["PHYSICAL"], "crowdControl": ["stun"], "isPointAndClick": True},
      "E": {"draftRelevance": "Aegis Assault invulnerability shield facing direction blocking 100% of damage taken", "damageTypes": ["PHYSICAL"], "crowdControl": [], "isChanneled": True},
      "R": {"draftRelevance": "Grand Starfall semi-global celestial leap crashing down across map to slow and burst", "damageTypes": ["MAGIC"], "crowdControl": ["slow"], "isSkillshot": True}
    }
  },
  "Poppy": {
    "dmg_profile": "PHYSICAL",
    "damage": {"physical": True, "magic": True, "burst": True, "percentMaxHp": True, "abilityReliance": True},
    "mobility": {"dash": True, "ms": True, "intensity": "MEDIUM"},
    "cc": {"knockup": True, "displacement": True, "stun": True, "slow": True, "grounding": True, "interrupt": True, "wallStun": True},
    "engage": {"peel": True, "counterEngage": True, "diveAccess": True},
    "defense": {"shield": True},
    "vision": {},
    "geo": {"wallInteraction": True},
    "special": {"antiDash": True, "antiDive": True, "antiEngage": True, "inflatedResistancesTank": True},
    "abilities_meta": {
      "P": {"draftRelevance": "Iron Ambassador throws buckler as ranged basic attack granting pickup shield", "damageTypes": ["MAGIC"], "crowdControl": []},
      "Q": {"draftRelevance": "Hammer Shock ground slam dealing % max HP physical damage twice and slowing", "damageTypes": ["PHYSICAL"], "crowdControl": ["slow"], "isSkillshot": True},
      "W": {"draftRelevance": "Steadfast Presence passive bonus Armor/MR and active anti-dash grounded interruption field", "damageTypes": ["MAGIC"], "crowdControl": ["grounding", "knockup"]},
      "E": {"draftRelevance": "Heroic Charge tackles target into wall to stun them or push them away from allies", "damageTypes": ["PHYSICAL"], "crowdControl": ["displacement", "stun"], "isPointAndClick": True, "isTerrainDependent": True},
      "R": {"draftRelevance": "Keeper's Verdict hammer swing knocking enemies airborne or sending them flying back to base", "damageTypes": ["PHYSICAL"], "crowdControl": ["displacement", "knockup"], "isChanneled": True, "isSkillshot": True}
    }
  },
  "Pyke": {
    "dmg_profile": "PHYSICAL",
    "damage": {"physical": True, "burst": True, "execute": True, "abilityReliance": True},
    "mobility": {"dash": True, "ms": True, "intensity": "HIGH"},
    "cc": {"stun": True, "slow": True, "displacement": True, "interrupt": True},
    "engage": {"hardEngage": True, "diveAccess": True, "peel": True},
    "defense": {"selfHealing": True},
    "vision": {"camouflage": True},
    "geo": {},
    "special": {"antiCarry": True, "goldGeneration": True},
    "abilities_meta": {
      "P": {"draftRelevance": "Gift of the Drowned Ones converts bonus health into AD and regenerates grey health unseen", "damageTypes": [], "crowdControl": []},
      "Q": {"draftRelevance": "Bone Skewer channel to hook and flip enemy or tap for melee physical slow pierce", "damageTypes": ["PHYSICAL"], "crowdControl": ["displacement", "slow"], "isSkillshot": True, "isProjectile": True, "isChanneled": True},
      "W": {"draftRelevance": "Ghostwater Dive enters camouflage gaining extreme movement speed", "damageTypes": [], "crowdControl": []},
      "E": {"draftRelevance": "Phantom Undertow dashes forward leaving phantom that returns to stun all enemies in path", "damageTypes": ["PHYSICAL"], "crowdControl": ["stun"]},
      "R": {"draftRelevance": "Death From Below true damage X-execute resetting on kill and granting full kill gold to assisting ally", "damageTypes": ["TRUE"], "crowdControl": [], "isSkillshot": True}
    }
  },
  "Qiyana": {
    "dmg_profile": "PHYSICAL",
    "damage": {"physical": True, "magic": True, "burst": True, "execute": True, "abilityReliance": True},
    "mobility": {"dash": True, "intensity": "HIGH"},
    "cc": {"stun": True, "root": True, "slow": True, "knockback": True, "interrupt": True, "wallStun": True},
    "engage": {"hardEngage": True, "diveAccess": True, "backlineAccess": True, "aoeInitiation": True},
    "defense": {"untargetability": False},
    "vision": {"stealth": True},
    "geo": {"wallInteraction": True, "terrainDependent": True},
    "special": {"antiCarry": True},
    "abilities_meta": {
      "P": {"draftRelevance": "Royal Privilege basic attacks deal bonus physical damage, resetting upon gathering new element", "damageTypes": ["PHYSICAL"], "crowdControl": []},
      "Q": {"draftRelevance": "Edge of Ixtal elemental slashes: River (root), Wall (% execute damage), Brush (stealth canopy)", "damageTypes": ["PHYSICAL"], "crowdControl": ["root", "slow"], "isSkillshot": True},
      "W": {"draftRelevance": "Terrashape dashes and enchants blade with selected terrain element while resetting Q", "damageTypes": [], "crowdControl": [], "isTerrainDependent": True},
      "E": {"draftRelevance": "Audacious Blade fixed distance target dash slicing through enemy champions", "damageTypes": ["PHYSICAL"], "crowdControl": [], "isPointAndClick": True},
      "R": {"draftRelevance": "Supreme Display of Talent wind blast detonating entire terrain walls, rivers and bushes in stun & burst", "damageTypes": ["PHYSICAL"], "crowdControl": ["displacement", "stun"], "isSkillshot": True, "isTerrainDependent": True}
    }
  },
  "Quinn": {
    "dmg_profile": "PHYSICAL",
    "damage": {"physical": True, "magic": True, "burst": True, "sustained": True, "autoAttackReliance": True},
    "mobility": {"dash": True, "ms": True, "intensity": "HIGH"},
    "cc": {"nearsight": True, "slow": True, "displacement": True, "interrupt": True},
    "engage": {"diveAccess": True, "roaming": True},
    "defense": {},
    "vision": {"scouting": True, "reveal": True},
    "geo": {},
    "special": {"antiCarry": True, "antiMelee": True},
    "abilities_meta": {
      "P": {"draftRelevance": "Harrier Valor marks enemies making Quinn's next basic attack deal critical physical damage", "damageTypes": ["PHYSICAL"], "crowdControl": []},
      "Q": {"draftRelevance": "Blinding Assault launches Valor inflicting nearsight and physical damage", "damageTypes": ["PHYSICAL"], "crowdControl": ["nearsight"], "isSkillshot": True, "isProjectile": True},
      "W": {"draftRelevance": "Heightened Senses passive attack/movespeed on Harrier procs and active area reveal", "damageTypes": [], "crowdControl": []},
      "E": {"draftRelevance": "Vault leaps onto enemy interrupting channels, kicking off to slow and marking Harrier", "damageTypes": ["PHYSICAL"], "crowdControl": ["displacement", "slow"], "isPointAndClick": True},
      "R": {"draftRelevance": "Behind Enemy Lines channels Valor to fly across map with 130% bonus movement speed", "damageTypes": ["PHYSICAL"], "crowdControl": [], "isChanneled": True}
    }
  },
  "Rakan": {
    "dmg_profile": "MAGIC",
    "damage": {"magic": True, "abilityReliance": True},
    "mobility": {"dash": True, "ms": True, "intensity": "HIGH"},
    "cc": {"charm": True, "knockup": True, "interrupt": True},
    "engage": {"hardEngage": True, "diveAccess": True, "aoeInitiation": True, "peel": True, "counterEngage": True},
    "defense": {"shield": True, "allyHealing": True},
    "vision": {},
    "geo": {},
    "special": {"antiCarry": True, "antiDive": True},
    "abilities_meta": {
      "P": {"draftRelevance": "Fey Feathers generates periodic shield and enables shared recall with Xayah", "damageTypes": [], "crowdControl": []},
      "Q": {"draftRelevance": "Gleaming Quill skillshot projectile healing Rakan and nearby allies on hit", "damageTypes": ["MAGIC"], "crowdControl": [], "isSkillshot": True, "isProjectile": True},
      "W": {"draftRelevance": "Grand Entrance dash to area knocking up all enemies in circular epicenter", "damageTypes": ["MAGIC"], "crowdControl": ["knockup"]},
      "E": {"draftRelevance": "Battle Dance 2-charge dash to allied champions granting shield (range tripled to Xayah)", "damageTypes": [], "crowdControl": [], "isPointAndClick": True},
      "R": {"draftRelevance": "The Quickness movement speed rush enchanting Rakan to charm and damage every enemy touched", "damageTypes": ["MAGIC"], "crowdControl": ["charm"]}
    }
  },
  "Rammus": {
    "dmg_profile": "MAGIC",
    "damage": {"magic": True, "sustained": True, "abilityReliance": True},
    "mobility": {"ms": True, "leap": True, "intensity": "HIGH", "linearCharge": True},
    "cc": {"taunt": True, "knockup": True, "slow": True, "interrupt": True},
    "engage": {"hardEngage": True, "diveAccess": True, "peel": True},
    "defense": {"damageReduction": True, "reflectedDamage": True},
    "vision": {},
    "geo": {},
    "special": {"antiAA": True, "antiCarry": True, "inflatedResistancesTank": True},
    "abilities_meta": {
      "P": {"draftRelevance": "Spiked Shell basic attacks deal bonus magic damage scaling with total Armor", "damageTypes": ["MAGIC"], "crowdControl": []},
      "Q": {"draftRelevance": "Powerball accelerates into high speed ball knocking back and slowing first enemy hit", "damageTypes": ["MAGIC"], "crowdControl": ["knockback", "slow"]},
      "W": {"draftRelevance": "Defensive Ball Curl spikes armor/MR and reflects heavy magic damage back to basic attackers", "damageTypes": ["MAGIC"], "crowdControl": []},
      "E": {"draftRelevance": "Frenzying Taunt point-and-click taunt forcing enemy to attack Rammus while shredding their armor", "damageTypes": [], "crowdControl": ["taunt"], "isPointAndClick": True},
      "R": {"draftRelevance": "Soaring Slam leaps into air slamming down for initial knockup and lingering slow aftershocks", "damageTypes": ["MAGIC"], "crowdControl": ["knockup", "slow"], "isSkillshot": True}
    }
  },
  "RekSai": {
    "dmg_profile": "PHYSICAL",
    "damage": {"physical": True, "true": True, "burst": True, "percentMaxHp": True, "abilityReliance": True},
    "mobility": {"dash": True, "leap": True, "intensity": "MEDIUM"},
    "cc": {"knockup": True, "slow": True, "interrupt": True},
    "engage": {"hardEngage": True, "diveAccess": True, "peel": True},
    "defense": {"selfHealing": True, "untargetability": True},
    "vision": {"tremorSense": True},
    "geo": {"terrainTraversal": True},
    "special": {"antiCarry": True, "antiStealth": True},
    "abilities_meta": {
      "P": {"draftRelevance": "Fury of the Xer'Sai generates Fury consumed to regenerate health while Burrowed", "damageTypes": [], "crowdControl": []},
      "Q": {"draftRelevance": "Queen's Wrath 3 fast attack cleaves / Prey Seeker burrowed linear magic missile", "damageTypes": ["PHYSICAL", "MAGIC"], "crowdControl": []},
      "W": {"draftRelevance": "Burrow grants Tremor Sense tracking unseen movement / Unburrow knocks up enemy target", "damageTypes": ["PHYSICAL"], "crowdControl": ["knockup"]},
      "E": {"draftRelevance": "Furious Bite true damage bite at max Fury / Tunnel digs persistent terrain tunnel network", "damageTypes": ["PHYSICAL", "TRUE"], "crowdControl": []},
      "R": {"draftRelevance": "Void Rush targets damaged enemy, burrows underground untargetable and leaps to execute", "damageTypes": ["PHYSICAL"], "crowdControl": [], "isPointAndClick": True}
    }
  },
  "Rell": {
    "dmg_profile": "MAGIC",
    "damage": {"magic": True, "abilityReliance": True},
    "mobility": {"dash": True, "ms": True, "intensity": "LOW"},
    "cc": {"knockup": True, "stun": True, "displacement": True, "slow": True, "interrupt": True},
    "engage": {"hardEngage": True, "aoeInitiation": True, "counterEngage": True, "peel": True},
    "defense": {"shield": True, "damageReduction": True},
    "vision": {},
    "geo": {},
    "special": {"antiShield": True, "antiDive": True, "inflatedResistancesTank": True},
    "abilities_meta": {
      "P": {"draftRelevance": "Break the Mold basic attacks and spells steal Armor and Magic Resist from targets", "damageTypes": ["MAGIC"], "crowdControl": []},
      "Q": {"draftRelevance": "Shattering Strike spear thrust instantly shattering all shields on targets and stunning", "damageTypes": ["MAGIC"], "crowdControl": ["stun"], "isSkillshot": True},
      "W": {"draftRelevance": "Crash Down leaps and slams creating massive AOE knockup and shield / Mount Up flips target", "damageTypes": ["MAGIC"], "crowdControl": ["knockup", "displacement"]},
      "E": {"draftRelevance": "Full Tilt grants ramping movement speed to Rell and tethered ally empowering next attack", "damageTypes": ["MAGIC"], "crowdControl": []},
      "R": {"draftRelevance": "Magnet Storm magnetic vortex erupting in gravitational pull dragging enemies along with Rell", "damageTypes": ["MAGIC"], "crowdControl": ["displacement"]}
    }
  },
  "Renata": {
    "dmg_profile": "MAGIC",
    "damage": {"magic": True, "percentMaxHp": True, "abilityReliance": True},
    "mobility": {"intensity": "NONE"},
    "cc": {"berserk": True, "root": True, "displacement": True, "slow": True, "interrupt": True},
    "engage": {"counterEngage": True, "disengage": True, "peel": True},
    "defense": {"shield": True, "deathDefy": True},
    "vision": {},
    "geo": {},
    "special": {"antiAA": True, "antiCarry": True, "antiDive": True, "enchanterSteroid": True},
    "abilities_meta": {
      "P": {"draftRelevance": "Leverage basic attacks mark enemies to take % max HP magic damage when struck by allies", "damageTypes": ["MAGIC"], "crowdControl": []},
      "Q": {"draftRelevance": "Handshake fires missile rooting first enemy hit with recast throwing target in chosen direction", "damageTypes": ["MAGIC"], "crowdControl": ["root", "displacement"], "isSkillshot": True, "isProjectile": True},
      "W": {"draftRelevance": "Bailout buffs ally with attack/movespeed and delays lethal damage, reviving them on takedown", "damageTypes": [], "crowdControl": [], "isPointAndClick": True},
      "E": {"draftRelevance": "Loyalty Program sends rockets shielding allies and damaging/slowing enemies", "damageTypes": ["MAGIC"], "crowdControl": ["slow"], "isSkillshot": True, "isProjectile": True},
      "R": {"draftRelevance": "Hostile Takeover chemical wave sending enemy champions into Berserk attacking their own teammates", "damageTypes": [], "crowdControl": ["berserk"], "isSkillshot": True}
    }
  },
  "Renekton": {
    "dmg_profile": "PHYSICAL",
    "damage": {"physical": True, "magic": True, "burst": True, "sustained": True, "abilityReliance": True},
    "mobility": {"dash": True, "intensity": "MEDIUM"},
    "cc": {"stun": True, "interrupt": True},
    "engage": {"hardEngage": True, "diveAccess": True, "peel": True},
    "defense": {"selfHealing": True},
    "vision": {},
    "geo": {},
    "special": {"antiShield": True, "antiCarry": True, "antiDive": True},
    "abilities_meta": {
      "P": {"draftRelevance": "Reign of Anger generates Fury to empower basic abilities with 50% amplified effects", "damageTypes": [], "crowdControl": []},
      "Q": {"draftRelevance": "Cull the Meek spins blade dealing physical damage and healing Renekton per unit hit", "damageTypes": ["PHYSICAL"], "crowdControl": []},
      "W": {"draftRelevance": "Ruthless Predator strikes target 2-3 times, destroying all shields instantly when empowered and stunning for 1.5s", "damageTypes": ["PHYSICAL"], "crowdControl": ["stun"], "isPointAndClick": True},
      "E": {"draftRelevance": "Slice and Dice double dash shredding up to 35% enemy armor when empowered", "damageTypes": ["PHYSICAL"], "crowdControl": []},
      "R": {"draftRelevance": "Dominus transforms into giant gaining bonus health, fury per second and magic damage aura", "damageTypes": ["MAGIC"], "crowdControl": []}
    }
  },
  "Rengar": {
    "dmg_profile": "PHYSICAL",
    "damage": {"physical": True, "magic": True, "burst": True, "autoAttackReliance": True},
    "mobility": {"leap": True, "ms": True, "intensity": "HIGH"},
    "cc": {"root": True, "slow": True, "interrupt": True},
    "engage": {"diveAccess": True, "backlineAccess": True},
    "defense": {"selfHealing": True, "ccCleanse": True},
    "vision": {"camouflage": True, "trueSight": True},
    "geo": {},
    "special": {"antiCarry": True},
    "abilities_meta": {
      "P": {"draftRelevance": "Unseen Predator leaps from brush or camouflage and generates Ferocity to empower spells", "damageTypes": [], "crowdControl": []},
      "Q": {"draftRelevance": "Savagery resets basic attack for physical burst and massive attack speed steroid", "damageTypes": ["PHYSICAL"], "crowdControl": []},
      "W": {"draftRelevance": "Battle Roar magic roar healing grey health; empowered cast cleanses all CC and grants MS", "damageTypes": ["MAGIC"], "crowdControl": []},
      "E": {"draftRelevance": "Bola Strike skillshot projectile slowing target; empowered cast roots target for 1.75s", "damageTypes": ["PHYSICAL"], "crowdControl": ["root", "slow"], "isSkillshot": True, "isProjectile": True},
      "R": {"draftRelevance": "Thrill of the Hunt enters camouflage gaining true sight of closest enemy and leap capability", "damageTypes": [], "crowdControl": []}
    }
  },
  "Riven": {
    "dmg_profile": "PHYSICAL",
    "damage": {"physical": True, "burst": True, "sustained": True, "execute": True, "abilityReliance": True},
    "mobility": {"dash": True, "leap": True, "intensity": "HIGH"},
    "cc": {"knockup": True, "stun": True, "interrupt": True},
    "engage": {"hardEngage": True, "diveAccess": True, "peel": True},
    "defense": {"shield": True},
    "vision": {},
    "geo": {},
    "special": {"antiCarry": True, "antiDive": True},
    "abilities_meta": {
      "P": {"draftRelevance": "Runic Blade ability casts charge sword to empower subsequent basic attacks with bonus AD", "damageTypes": ["PHYSICAL"], "crowdControl": []},
      "Q": {"draftRelevance": "Broken Wings 3-cast slash series with Q3 hopping over walls and knocking up all enemies", "damageTypes": ["PHYSICAL"], "crowdControl": ["knockup"]},
      "W": {"draftRelevance": "Ki Burst instant circular blade burst stunning all nearby enemies for 0.75s", "damageTypes": ["PHYSICAL"], "crowdControl": ["stun"]},
      "E": {"draftRelevance": "Valor dashes in cursor direction and shields Riven for 1.5s", "damageTypes": [], "crowdControl": []},
      "R": {"draftRelevance": "Blade of the Exile reforms runic blade gaining 20% bonus AD, range and Wind Slash execute wave", "damageTypes": ["PHYSICAL"], "crowdControl": [], "isSkillshot": True, "isProjectile": True}
    }
  },
  "Rumble": {
    "dmg_profile": "MAGIC",
    "damage": {"magic": True, "burst": True, "sustained": True, "percentMaxHp": True, "onHit": True, "abilityReliance": True},
    "mobility": {"ms": True, "intensity": "LOW"},
    "cc": {"slow": True},
    "engage": {"aoeInitiation": True, "counterEngage": True},
    "defense": {"shield": True},
    "vision": {},
    "geo": {},
    "special": {"antiDive": True, "antiTank": True},
    "abilities_meta": {
      "P": {"draftRelevance": "Junkyard Titan heat management entering Danger Zone at 50+ heat and Overheating with on-hit magic damage", "damageTypes": ["MAGIC"], "crowdControl": []},
      "Q": {"draftRelevance": "Flamespitter cone flamethrower dealing % max HP magic damage and melting minion waves", "damageTypes": ["MAGIC"], "crowdControl": []},
      "W": {"draftRelevance": "Scrap Shield grants shield and movement speed burst scaling with heat", "damageTypes": [], "crowdControl": []},
      "E": {"draftRelevance": "Electro Harpoon 2-charge taser projectile slowing enemies and shredding magic resist", "damageTypes": ["MAGIC"], "crowdControl": ["slow"], "isSkillshot": True, "isProjectile": True},
      "R": {"draftRelevance": "The Equalizer long-range line of incendiary rockets slowing and burning teamfight choke points", "damageTypes": ["MAGIC"], "crowdControl": ["slow"], "isSkillshot": True}
    }
  },
  "Ryze": {
    "dmg_profile": "MAGIC",
    "damage": {"magic": True, "burst": True, "sustained": True, "abilityReliance": True},
    "mobility": {"ms": True, "intensity": "LOW"},
    "cc": {"root": True, "slow": True, "interrupt": True},
    "engage": {"diveAccess": True, "roaming": True},
    "defense": {},
    "vision": {},
    "geo": {},
    "special": {"antiCarry": True, "waveclear": True},
    "abilities_meta": {
      "P": {"draftRelevance": "Arcane Mastery Ryze's abilities deal extra damage based on his bonus Mana and AP increases max Mana", "damageTypes": [], "crowdControl": []},
      "Q": {"draftRelevance": "Overload skillshot rune discharge resetting upon casting other spells and granting shield/MS on rune discharge", "damageTypes": ["MAGIC"], "crowdControl": [], "isSkillshot": True, "isProjectile": True},
      "W": {"draftRelevance": "Rune Prison point-and-click slow; instantly roots target if consuming Spell Flux mark", "damageTypes": ["MAGIC"], "crowdControl": ["root", "slow"], "isPointAndClick": True},
      "E": {"draftRelevance": "Spell Flux applies flux marking enemies and spreading to nearby units when hit or killed", "damageTypes": ["MAGIC"], "crowdControl": [], "isPointAndClick": True, "isProjectile": True},
      "R": {"draftRelevance": "Realm Warp opens teleport portal transporting Ryze and all nearby allies across map", "damageTypes": [], "crowdControl": []}
    }
  },
  "Samira": {
    "dmg_profile": "PHYSICAL",
    "damage": {"physical": True, "magic": True, "burst": True, "abilityReliance": True},
    "mobility": {"dash": True, "intensity": "HIGH", "reset": True},
    "cc": {"knockup": True, "interrupt": True},
    "engage": {"hardEngage": True, "diveAccess": True, "aoeInitiation": True},
    "defense": {"projectileBlock": True},
    "vision": {},
    "geo": {},
    "special": {"antiProjectile": True, "antiCarry": True},
    "abilities_meta": {
      "P": {"draftRelevance": "Daredevil Impulse weaves attacks/spells to build Style rank to S and extends knockups on immobilized targets", "damageTypes": ["MAGIC"], "crowdControl": ["knockup"]},
      "Q": {"draftRelevance": "Flair shoots bullet at range or slashes with sword in melee cone", "damageTypes": ["PHYSICAL"], "crowdControl": [], "isSkillshot": True, "isProjectile": True},
      "W": {"draftRelevance": "Blade Whirl 360-degree slash destroying all incoming enemy projectiles for 1.25s", "damageTypes": ["PHYSICAL"], "crowdControl": []},
      "E": {"draftRelevance": "Wild Rush dashes through enemies/allies gaining attack speed and resetting on champion takedown", "damageTypes": ["MAGIC"], "crowdControl": [], "isPointAndClick": True},
      "R": {"draftRelevance": "Inferno Trigger channeled bullet storm at S-rank firing 10 shots with lifesteal and critical strikes", "damageTypes": ["PHYSICAL"], "crowdControl": [], "isChanneled": True}
    }
  },
  "Sejuani": {
    "dmg_profile": "MAGIC",
    "damage": {"magic": True, "burst": True, "percentMaxHp": True, "abilityReliance": True},
    "mobility": {"dash": True, "intensity": "LOW"},
    "cc": {"stun": True, "knockup": True, "slow": True, "interrupt": True},
    "engage": {"hardEngage": True, "longRangeEngage": True, "peel": True, "counterEngage": True},
    "defense": {"damageReduction": True},
    "vision": {},
    "geo": {},
    "special": {"antiDive": True, "antiCarry": True, "inflatedResistancesTank": True},
    "abilities_meta": {
      "P": {"draftRelevance": "Fury of the North grants Frost Armor doubling resistances and granting slow immunity", "damageTypes": ["MAGIC"], "crowdControl": []},
      "Q": {"draftRelevance": "Arctic Assault charges forward knocking up first enemy champion hit", "damageTypes": ["MAGIC"], "crowdControl": ["knockup"]},
      "W": {"draftRelevance": "Winter's Wrath double flail swing knocking back and applying Frost stacks", "damageTypes": ["PHYSICAL", "MAGIC"], "crowdControl": ["slow"], "isSkillshot": True},
      "E": {"draftRelevance": "Permafrost point-and-click stun on targets afflicted with 4 Frost stacks from melee allies", "damageTypes": ["MAGIC"], "crowdControl": ["stun"], "isPointAndClick": True},
      "R": {"draftRelevance": "Glacial Prison long range bola projectile stunning first champion hit and leaving storm slow", "damageTypes": ["MAGIC"], "crowdControl": ["stun", "slow"], "isSkillshot": True, "isProjectile": True}
    }
  },
  "Senna": {
    "dmg_profile": "PHYSICAL",
    "damage": {"physical": True, "burst": True, "sustained": True, "percentCurrentHp": True, "autoAttackReliance": True},
    "mobility": {"ms": True, "intensity": "LOW"},
    "cc": {"root": True},
    "engage": {"longRangeEngage": True, "peel": True},
    "defense": {"allyHealing": True, "shield": True, "selfHealing": True},
    "vision": {"camouflage": True},
    "geo": {},
    "special": {"antiCarry": True, "lowMobilitySquishy": True},
    "abilities_meta": {
      "P": {"draftRelevance": "Absolution mist wraiths grant infinitely scaling Attack Range, Attack Damage and Critical Strike", "damageTypes": ["PHYSICAL"], "crowdControl": []},
      "Q": {"draftRelevance": "Piercing Darkness beam passing through allies to heal and enemies to damage and slow", "damageTypes": ["PHYSICAL"], "crowdControl": ["slow"], "isPointAndClick": True},
      "W": {"draftRelevance": "Last Embrace mist snare projectile rooting target and all surrounding enemies after 1s", "damageTypes": ["PHYSICAL"], "crowdControl": ["root"], "isSkillshot": True, "isProjectile": True},
      "E": {"draftRelevance": "Curse of the Black Mist camouflage cloud granting movement speed and disguising allies as wraiths", "damageTypes": [], "crowdControl": []},
      "R": {"draftRelevance": "Dawning Shadow global beam damaging enemies in center beam and granting global teamwide shields", "damageTypes": ["PHYSICAL"], "crowdControl": [], "isSkillshot": True}
    }
  },
  "Seraphine": {
    "dmg_profile": "MAGIC",
    "damage": {"magic": True, "burst": True, "percentMissingHp": True, "abilityReliance": True},
    "mobility": {"ms": True, "intensity": "NONE"},
    "cc": {"charm": True, "root": True, "stun": True, "slow": True, "interrupt": True},
    "engage": {"hardEngage": True, "counterEngage": True, "disengage": True, "peel": True, "aoeInitiation": True},
    "defense": {"shield": True, "allyHealing": True},
    "vision": {},
    "geo": {},
    "special": {"antiDive": True, "antiEngage": True, "enchanterSteroid": True, "lowMobilitySquishy": True},
    "abilities_meta": {
      "P": {"draftRelevance": "Stage Presence every 3rd basic spell echoes twice; casting near allies grants Notes extending AA range", "damageTypes": ["MAGIC"], "crowdControl": []},
      "Q": {"draftRelevance": "High Note circular magic blast dealing amplified damage based on enemy missing health", "damageTypes": ["MAGIC"], "crowdControl": [], "isSkillshot": True, "isProjectile": True},
      "W": {"draftRelevance": "Surround Sound teamwide AOE shield and movement speed; heals team if already shielded", "damageTypes": [], "crowdControl": []},
      "E": {"draftRelevance": "Beat Drop soundwave slowing enemies, rooting slowed enemies, or stunning immobilized enemies", "damageTypes": ["MAGIC"], "crowdControl": ["root", "slow", "stun"], "isSkillshot": True, "isProjectile": True},
      "R": {"draftRelevance": "Encore charming wave extending range indefinitely whenever hitting an allied or enemy champion", "damageTypes": ["MAGIC"], "crowdControl": ["charm", "slow"], "isSkillshot": True, "isProjectile": True}
    }
  },
  "Sett": {
    "dmg_profile": "PHYSICAL",
    "damage": {"physical": True, "true": True, "burst": True, "sustained": True, "percentMaxHp": True, "autoAttackReliance": True},
    "mobility": {"ms": True, "intensity": "LOW"},
    "cc": {"suppression": True, "stun": True, "slow": True, "displacement": True, "interrupt": True},
    "engage": {"hardEngage": True, "peel": True, "counterEngage": True, "diveAccess": True},
    "defense": {"shield": True, "selfHealing": True},
    "vision": {},
    "geo": {},
    "special": {"antiTank": True, "antiDive": True, "antiCarry": True},
    "abilities_meta": {
      "P": {"draftRelevance": "Pit Grit left-right punch combination and massive health regeneration scaling with missing health", "damageTypes": ["PHYSICAL"], "crowdControl": []},
      "Q": {"draftRelevance": "Knuckle Down gains movement speed toward enemies and infuses next 2 punches with % max HP physical damage", "damageTypes": ["PHYSICAL"], "crowdControl": []},
      "W": {"draftRelevance": "Haymaker converts 100% stored Grit into massive shield and discharges colossal true damage blast down center", "damageTypes": ["PHYSICAL", "TRUE"], "crowdControl": [], "isSkillshot": True},
      "E": {"draftRelevance": "Facebreaker pulls enemies from both sides inward, stunning if at least one was caught on each side", "damageTypes": ["PHYSICAL"], "crowdControl": ["displacement", "stun", "slow"], "isSkillshot": True},
      "R": {"draftRelevance": "The Show Stopper suppresses targeted champion, leaps into air and slams them into enemy team for % bonus HP damage", "damageTypes": ["PHYSICAL"], "crowdControl": ["suppression", "displacement", "slow"], "isPointAndClick": True}
    }
  },
  "Shaco": {
    "dmg_profile": "MIXED",
    "damage": {"physical": True, "magic": True, "burst": True, "percentMissingHp": True, "autoAttackReliance": True},
    "mobility": {"blink": True, "intensity": "HIGH"},
    "cc": {"fear": True, "slow": True, "interrupt": True},
    "engage": {"diveAccess": True, "backlineAccess": True},
    "defense": {"untargetability": True},
    "vision": {"stealth": True, "scouting": True},
    "geo": {},
    "special": {"antiCarry": True},
    "abilities_meta": {
      "P": {"draftRelevance": "Backstab basic attacks and abilities critically strike when hitting enemies from behind", "damageTypes": ["PHYSICAL", "MAGIC"], "crowdControl": []},
      "Q": {"draftRelevance": "Deceive instant blink into invisibility empowering next basic attack with critical strike", "damageTypes": ["PHYSICAL"], "crowdControl": []},
      "W": {"draftRelevance": "Jack in the Box concealed trap boxes fearing enemies upon triggering and firing magic shots", "damageTypes": ["MAGIC"], "crowdControl": ["fear"]},
      "E": {"draftRelevance": "Two-Shiv Poison passive basic attack slow and active poison dagger execute", "damageTypes": ["PHYSICAL", "MAGIC"], "crowdControl": ["slow"], "isPointAndClick": True, "isProjectile": True},
      "R": {"draftRelevance": "Hallucination vanishes momentarily and summons controllable clone that explodes into 3 fear boxes on death", "damageTypes": ["MAGIC"], "crowdControl": ["fear"]}
    }
  },
  "Shen": {
    "dmg_profile": "MAGIC",
    "damage": {"magic": True, "percentMaxHp": True, "sustained": True, "autoAttackReliance": True},
    "mobility": {"dash": True, "intensity": "LOW"},
    "cc": {"taunt": True, "interrupt": True},
    "engage": {"hardEngage": True, "peel": True, "counterEngage": True},
    "defense": {"basicAttackDenial": True, "shield": True},
    "vision": {},
    "geo": {},
    "special": {"antiAA": True, "antiDive": True, "antiCarry": True, "inflatedResistancesTank": True},
    "abilities_meta": {
      "P": {"draftRelevance": "Ki Barrier gains a shield upon completing an ability cast, cooldown reduced when affecting champions", "damageTypes": [], "crowdControl": []},
      "Q": {"draftRelevance": "Twilight Assault recalls spirit blade dealing % max HP magic damage and slowing if blade passes through enemy", "damageTypes": ["MAGIC"], "crowdControl": ["slow"]},
      "W": {"draftRelevance": "Spirit's Refuge creates protective zone blocking all incoming basic attacks for Shen and nearby allies", "damageTypes": [], "crowdControl": []},
      "E": {"draftRelevance": "Shadow Dash dashes forward taunting all enemies collided with and refunding energy", "damageTypes": ["PHYSICAL"], "crowdControl": ["taunt"]},
      "R": {"draftRelevance": "Stand United global ally shield channeling before teleporting Shen to targeted ally across map", "damageTypes": [], "crowdControl": [], "isPointAndClick": True, "isChanneled": True}
    }
  },
  "Shyvana": {
    "dmg_profile": "MIXED",
    "damage": {"magic": True, "physical": True, "burst": True, "sustained": True, "percentMaxHp": True, "onHit": True, "autoAttackReliance": True},
    "mobility": {"leap": True, "ms": True, "intensity": "MEDIUM", "linearCharge": True},
    "cc": {"knockback": True, "displacement": True, "interrupt": True},
    "engage": {"hardEngage": True, "diveAccess": True},
    "defense": {},
    "vision": {},
    "geo": {},
    "special": {"antiTank": True, "antiCarry": True},
    "abilities_meta": {
      "P": {"draftRelevance": "Fury of the Dragonborn gains bonus Armor and MR increasing with elemental dragons slain", "damageTypes": [], "crowdControl": []},
      "Q": {"draftRelevance": "Twin Bite strikes twice in rapid succession, cleaving in Dragon Form and applying on-hits", "damageTypes": ["PHYSICAL", "MAGIC"], "crowdControl": []},
      "W": {"draftRelevance": "Burnout surrounds Shyvana with flame dealing magic damage and granting movement speed", "damageTypes": ["MAGIC"], "crowdControl": []},
      "E": {"draftRelevance": "Flame Breath fires fireball marking enemies to take % max HP magic damage on hit; massive blast in Dragon Form", "damageTypes": ["MAGIC"], "crowdControl": [], "isSkillshot": True, "isProjectile": True},
      "R": {"draftRelevance": "Dragon's Descent transforms into dragon leaping forward and knocking all enemies along path", "damageTypes": ["MAGIC"], "crowdControl": ["displacement", "knockback"], "isSkillshot": True}
    }
  },
  "Singed": {
    "dmg_profile": "MAGIC",
    "damage": {"magic": True, "percentMaxHp": True, "sustained": True, "abilityReliance": True},
    "mobility": {"ms": True, "intensity": "MEDIUM"},
    "cc": {"grounding": True, "displacement": True, "root": True, "slow": True, "interrupt": True},
    "engage": {"peel": True, "counterEngage": True},
    "defense": {"damageReduction": False},
    "vision": {},
    "geo": {},
    "special": {"antiDash": True, "antiDive": True, "antiEngage": True, "inflatedResistancesTank": True},
    "abilities_meta": {
      "P": {"draftRelevance": "Noxian Slipstream drafts off nearby champions to gain explosive stacking movement speed", "damageTypes": [], "crowdControl": []},
      "Q": {"draftRelevance": "Poison Trail toggled trail of toxic gas dealing continuous magic damage to pursuing units", "damageTypes": ["MAGIC"], "crowdControl": []},
      "W": {"draftRelevance": "Mega Adhesive grounding adhesive puddle preventing all dashes and blinks and slowing", "damageTypes": [], "crowdControl": ["grounding", "slow"], "isSkillshot": True},
      "E": {"draftRelevance": "Fling flips targeted enemy backward over Singed's head, rooting them if landing into Mega Adhesive", "damageTypes": ["MAGIC"], "crowdControl": ["displacement", "root"], "isPointAndClick": True},
      "R": {"draftRelevance": "Insanity Potion drinks chemical brew gaining massive AP, Armor, MR, MS, Health and Mana regen", "damageTypes": [], "crowdControl": []}
    }
  },
  "Sion": {
    "dmg_profile": "PHYSICAL",
    "damage": {"physical": True, "magic": True, "burst": True, "percentMaxHp": True, "abilityReliance": True},
    "mobility": {"ms": True, "intensity": "MEDIUM", "linearCharge": True},
    "cc": {"knockup": True, "stun": True, "slow": True, "interrupt": True},
    "engage": {"hardEngage": True, "longRangeEngage": True, "peel": True, "counterEngage": True},
    "defense": {"shield": True},
    "vision": {},
    "geo": {},
    "special": {"antiDive": True, "antiSiege": True, "inflatedResistancesTank": True},
    "abilities_meta": {
      "P": {"draftRelevance": "Glory in Death reanimates upon dying gaining extreme attack speed and 100% lifesteal", "damageTypes": ["PHYSICAL"], "crowdControl": []},
      "Q": {"draftRelevance": "Decimating Smash heavy axe charge knocking up and stunning all enemies in forward area", "damageTypes": ["PHYSICAL"], "crowdControl": ["knockup", "stun"], "isChanneled": True},
      "W": {"draftRelevance": "Soul Furnace passively stacks permanent maximum health on unit kills and detonates shield for % max HP", "damageTypes": ["MAGIC"], "crowdControl": []},
      "E": {"draftRelevance": "Roar of the Slayer kicks minion or shockwave slowing, damaging and shredding 20% enemy armor", "damageTypes": ["MAGIC"], "crowdControl": ["slow"], "isSkillshot": True, "isProjectile": True},
      "R": {"draftRelevance": "Unstoppable Onslaught unstoppable linear charge steering across map and ramming into knockup stun", "damageTypes": ["PHYSICAL"], "crowdControl": ["knockup", "stun"]}
    }
  }
}
