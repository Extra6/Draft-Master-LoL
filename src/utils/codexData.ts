/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export interface ChampionDetails {
  championId: string;
  laneRole: string;
  difficulty: "Easy" | "Medium" | "Hard" | "Vanguard" | "Extreme";
  stats: {
    baseHp: number;
    baseArmor: number;
    baseMr: number;
    attackRange: number;
    resourceType: "Mana" | "Energy" | "Fury" | "Health" | "None" | "Grit" | "Rage";
  };
  abilities: {
    passive: { name: string; description: string };
    q: { name: string; description: string };
    w: { name: string; description: string };
    e: { name: string; description: string };
    r: { name: string; description: string };
  };
  synergizesWith: string[];
  counters: string[];
  counteredBy: string[];
  masteryTips: string[];
}

const CUSTOM_DETAILS: Record<string, Partial<ChampionDetails>> = {
  Aatrox: {
    laneRole: "TOP",
    difficulty: "Hard",
    stats: { baseHp: 650, baseArmor: 38, baseMr: 32, attackRange: 175, resourceType: "None" },
    abilities: {
      passive: { name: "Deathbringer Stance", description: "Periodically empowers the next basic attack to deal bonus dynamic percentage max HP damage and heal Aatrox." },
      q: { name: "The Darkin Blade", description: "Slams his greatsword down three times in directional sweet-spots, knocking up caught targets and dealing escalating physical damage." },
      w: { name: "Infernal Chains", description: "Smashes the ground, dealing physical damage to the first enemy hit. If it is a champion, they are tethered and pulled to the center if they fail to escape." },
      e: { name: "Umbral Dash", description: "Passively gains physical vamp against enemy champions. Actively dashes in a direction, resetting his attack timer." },
      r: { name: "World Ender", description: "Unleashes his demonic form, gaining highly increased Attack Damage, increased self-healing, and decaying Movement Speed." }
    },
    synergizesWith: ["Sejuani", "Rakan", "Orianna"],
    counters: ["Gnar", "Renekton", "Sion"],
    counteredBy: ["Fiora", "Jax", "Irelia"],
    masteryTips: [
      "Stagger your Q casts with Umbral Dash (E) to reposition the sweet-spots directly onto targets.",
      "Use Infernal Chains (W) on targets that have already expended their mobility cooldowns to guarantee the pull back.",
      "Activate World Ender (R) right as teamfights break out to maximize the bonus combat healing and reset on takedowns."
    ]
  },
  Ahri: {
    laneRole: "MID",
    difficulty: "Medium",
    stats: { baseHp: 570, baseArmor: 21, baseMr: 30, attackRange: 550, resourceType: "Mana" },
    abilities: {
      passive: { name: "Essence Theft", description: "Killing minions or champions grants Ahri Essence. Acquiring enough Essence automatically consumes it to heal loaded health pools." },
      q: { name: "Orb of Deception", description: "Launches and pulls back her orb, dealing magic damage on the way out and true damage on the return path." },
      w: { name: "Fox-Fire", description: "Releases three swirling fox-fires that lock onto nearby enemies, dealing magic damage and granting a burst of movement speed." },
      e: { name: "Charm", description: "Blows a kiss that deals magic damage and charms the first enemy hit, causing them to walk harmlessly toward Ahri while amplifying incoming damage." },
      r: { name: "Spirit Rush", description: "Dashes forward and fires essence bolts at nearby enemies. Can be recast up to 3 times, with extra dashes earned on champion takedowns." }
    },
    synergizesWith: ["LeeSin", "Nautilus", "Vi", "Sejuani"],
    counters: ["Syndra", "Orianna", "Lux"],
    counteredBy: ["Yasuo", "Zed", "Sylas"],
    masteryTips: [
      "Throw Orb of Deception (Q) at max range to make the sweet-spot strike instantly and deliver immediate return true damage.",
      "Hold your Charm (E) until you have a clear line of sight, or combine it with Spirit Rush (R) for an unexpected side angle.",
      "Use Fox-Fire (W) to trigger speed boosts to dodge skillshots even list-fight when your ultimate is on cooldown."
    ]
  },
  Akali: {
    laneRole: "MID",
    difficulty: "Extreme",
    stats: { baseHp: 570, baseArmor: 23, baseMr: 37, attackRange: 125, resourceType: "Energy" },
    abilities: {
      passive: { name: "Assassin's Mark", description: "Dealing spell damage to a champion creates a ring of energy. Crossing the ring empowers her next basic attack with bonus magic damage and extra range." },
      q: { name: "Five Point Strike", description: "Throws five kunais in a narrow arc, dealing magic damage and slowing enemies caught at the maximum range." },
      w: { name: "Twilight Shroud", description: "Drops a cover of smoke that expands, granting her permanent invisibility (obscurity) and restoring energy." },
      e: { name: "Shuriken Flip", description: "Flips backward while throwing a shuriken forward, marking her target. Recasting dashes directly back to the target regardless of distance." },
      r: { name: "Perfect Execution", description: "Dashes twice. The first dash deals physical damage and micro-stuns, while the second dash executes targets based on missing health." }
    },
    synergizesWith: ["Sejuani", "Rakan", "Maokai"],
    counters: ["Yasuo", "Lux", "Syndra"],
    counteredBy: ["Vex", "Shen", "Leona"],
    masteryTips: [
      "Cross your passive ring as quickly as possible using the movement speed burst, and trigger the empowered auto-attack.",
      "You can mark your own Twilight Shroud (W) with Shuriken Flip (E) to create a safe escape anchor point inside fights.",
      "Stall for energy inside the smoke shroud rather than rushing all your actions concurrently."
    ]
  },
  Alistar: {
    laneRole: "SUPPORT",
    difficulty: "Medium",
    stats: { baseHp: 600, baseArmor: 44, baseMr: 32, attackRange: 125, resourceType: "Mana" },
    abilities: {
      passive: { name: "Triumphant Roar", description: "Charges his roar by stunning/displacing enemies or seeing minions die. At max charges, roars to heal himself and all nearby allies." },
      q: { name: "Pulverize", description: "Smashes the ground, dealing magic damage to all nearby enemies and knocking them up for 1.5 seconds." },
      w: { name: "Headbutt", description: "Charges toward an enemy and knocks them backward. Can be seamlessly combined mid-dash with Pulverize." },
      e: { name: "Trample", description: "Tramples nearby ground, gaining ghosting and damage charges. At max charges, his next basic attack stuns an enemy champion." },
      r: { name: "Unbreakable Will", description: "Removes all active crowd control, and reduces incoming physical and magic damage by up to 75% for 7 seconds." }
    },
    synergizesWith: ["Yasuo", "Samira", "Tristana", "Jinx"],
    counters: ["Leona", "Nautilus", "Blitzcrank"],
    counteredBy: ["Lulu", "Thresh", "Yuumi"],
    masteryTips: [
      "To perform the core Headbutt-Pulverize combo: press Q immediately after pressing W while your champion is in mid-air.",
      "Use Headbutt (W) defensively to throw enemy flankers or assassins away from your ADC companion.",
      "Do not activate Unbreakable Will (R) too early; wait to absorb the enemy team's main CC stuns first so you instantly cleanse them."
    ]
  },
  Ashe: {
    laneRole: "ADC",
    difficulty: "Easy",
    stats: { baseHp: 640, baseArmor: 26, baseMr: 30, attackRange: 600, resourceType: "Mana" },
    abilities: {
      passive: { name: "Frost Shot", description: "Basic attacks and abilities slow targets. Attacks against already slowed targets deal bonus critical-scaling damage." },
      q: { name: "Ranger's Focus", description: "Generates Focus by attacking. At max charges, consumes them to gain attack speed and fire a high-speed flurry of arrow barrages." },
      w: { name: "Volley", description: "Fires a wide cone of 9 arrows, dealing physical damage and applying a heightened Frost Shot slow on hits." },
      e: { name: "Hawkshot", description: "Sends a spirit hawk anywhere across the map to illuminate terrain and reveal hidden brush vision along its flight path." },
      r: { name: "Enchanted Crystal Arrow", description: "Launches a massive ice arrow across the map. The first champion hit is stunned for up to 3.5 seconds based on flight distance." }
    },
    synergizesWith: ["Nautilus", "Thresh", "Braum", "Lulu"],
    counters: ["Vayne", "Kai'Sa", "Draven"],
    counteredBy: ["Yasuo", "Zed", "Hecarim"],
    masteryTips: [
      "Use Hawkshot (E) directly towards the enemy jungle camps to track and locate the enemy jungler early in the game.",
      "Volley (W) cannot pass through minions, so clear the front wave before using it to poke champions under tower.",
      "Coordinate with your team before launching your global ultimate (R) to guarantee immediate follow-up on stunned targets."
    ]
  },
  Azir: {
    laneRole: "MID",
    difficulty: "Extreme",
    stats: { baseHp: 550, baseArmor: 22, baseMr: 30, attackRange: 525, resourceType: "Mana" },
    abilities: {
      passive: { name: "Shurima's Legacy", description: "Summons a temporary tactical Sun Disc turret from the ruins of friendly or enemy destroyed turrets." },
      q: { name: "Conquering Sands", description: "Orders all active sand soldiers to charge toward a target area, slowing and dealing magic damage to all enemies they pass through." },
      w: { name: "Arise!", description: "Summons a Sand Soldier to basic attack for him. Replaces his standard physical attacks with longer magic sweep range." },
      e: { name: "Shifting Sands", description: "Dashes to one of his active Sand Soldiers, gaining a shield. Intersecting with an enemy champion stops him and grants a soldier charge." },
      r: { name: "Emperor's Divide", description: "Summons a wall of armored soldiers that charge forward, knocking back enemies and blocking enemy pathing." }
    },
    synergizesWith: ["Orianna", "Sejuani", "Maokai", "JarvanIV"],
    counters: ["Orianna", "Viktor", "Syndra"],
    counteredBy: ["Zed", "Katarina", "Yasuo"],
    masteryTips: [
      "Execute the Shuriman Shuffle: spawn a soldier with W, cast E to dash to it, and cast Q mid-flight to curve and extend your sweep range.",
      "The Sun Disc (Passive) is excellent to block enemy flank exits or cover your team's retreat during Baron engagements.",
      "Protect your backline in teamfights by using Emperor's Divide (R) as an anti-dash peeling divider."
    ]
  },
  Blitzcrank: {
    laneRole: "SUPPORT",
    difficulty: "Easy",
    stats: { baseHp: 650, baseArmor: 40, baseMr: 32, attackRange: 125, resourceType: "Mana" },
    abilities: {
      passive: { name: "Mana Barrier", description: "Generates a shield proportional to his maximum mana when falling beneath 30% health limits." },
      q: { name: "Rocket Grab", description: "Fires his right hand to hook a target unit, dealing heavy magic damage and pulling them directly back to him." },
      w: { name: "Overdrive", description: "Gains a massive surge of movement and attack speed. After the effect decays, he is briefly slowed by 30%." },
      e: { name: "Power Fist", description: "Charges his fist, causing his next basic attack to deal double physical damage and pop the target into the air." },
      r: { name: "Static Field", description: "Passively marks enemies with lightning. Actively detonate the field to deal magic damage and silence all nearby enemies for 0.5s." }
    },
    synergizesWith: ["Jinx", "Draven", "Samira", "Caitlyn"],
    counters: ["Lulu", "Lux", "Yuumi"],
    counteredBy: ["Ezreal", "Thresh", "Morgana", "Leona"],
    masteryTips: [
      "Instead of firing Rocket Grab (Q) first, activate Overdrive (W) and use Power Fist (E) first. Hook them only when they try to flash away.",
      "Rocket Grab can pull neutral objectives (like Buffs or Dragons/Barons) to reset them or secure steals.",
      "Static Field (R) instantly destroys active shields. Cast it before Q to strip Morgana's Black Shield."
    ]
  },
  Caitlyn: {
    laneRole: "ADC",
    difficulty: "Medium",
    stats: { baseHp: 580, baseArmor: 28, baseMr: 30, attackRange: 650, resourceType: "Mana" },
    abilities: {
      passive: { name: "Headshot", description: "Every few basic attacks, or attacks against trapped/netted targets, deal a highly amplified Headshot damage sequence." },
      q: { name: "Piltover Peacemaker", description: "Fires an expansive piercing bullet that deals physical damage. Expands in width after striking the first enemy target." },
      w: { name: "Yordle Snap Trap", description: "Places a concealed trap. Stepping on the trap roots enemy champions, revealing them and granting Caitlyn a double-range Headshot." },
      e: { name: "90_Caliber Net", description: "Fires a heavy net that knocks Caitlyn backward. The net slows and marks the first target hit for a guaranteed Headshot response." },
      r: { name: "Ace in the Hole", description: "Takes time to align a perfect sniper shot, dealing massive physical damage to a single target at massive ranges. Allies can intercept it." }
    },
    synergizesWith: ["Lux", "Nautilus", "Thresh", "Leona"],
    counters: ["Vayne", "Short-Range-Adcs", "Kai'Sa"],
    counteredBy: ["Yasuo", "Zed", "Malphite"],
    masteryTips: [
      "Place Yordle Snap Traps (W) directly underneath enemies who are currently affected by your support's crowd control.",
      "Use the recoil of 90-Caliber Net (E) to dash over thin walls, escape incoming dives, or secure a gap-close peel.",
      "Anchor yourself inside active bushes to double your passive Headshot generation rate."
    ]
  },
  Darius: {
    laneRole: "TOP",
    difficulty: "Medium",
    stats: { baseHp: 652, baseArmor: 39, baseMr: 32, attackRange: 175, resourceType: "Mana" },
    abilities: {
      passive: { name: "Noxian Might", description: "Basic attacks and abilities bleed the target. At 5 stacks, Darius gains massive physical AD bonuses and applies full stacks instantly." },
      q: { name: "Decimate", description: "Swings his axe in a circle. Striking targets with the outer blade heals Darius and inflicts bleed stacks." },
      w: { name: "Crippling Strike", description: "His next basic attack empowers his damage, slows the target by 90% and resets his attack timer." },
      e: { name: "Apprehend", description: "Passively gains armor penetration. Actively sweeps all enemies in a cone toward Darius, knocking them up briefly." },
      r: { name: "Noxian Guillotine", description: "Leaps to execute an enemy. Deals true damage scaling with bleed stacks. Killing the target fully resets the cooldown." }
    },
    synergizesWith: ["Sejuani", "Vi", "Thresh"],
    counters: ["Sion", "Maokai", "Gnar"],
    counteredBy: ["Vayne", "Fiora", "Jax"],
    masteryTips: [
      "Always buffer Crippling Strike (W) immediately after a basic attack to execute a seamless attack reset.",
      "Hitting Decimate (Q) with the outer handle deals very little damage and does not heal; always reposition to hit with the outer axe blade.",
      "Use Apprehend (E) immediately followed by Decimate (Q) to guarantee the outer blade sweet-spot landing."
    ]
  },
  Draven: {
    laneRole: "ADC",
    difficulty: "Extreme",
    stats: { baseHp: 630, baseArmor: 29, baseMr: 30, attackRange: 550, resourceType: "Mana" },
    abilities: {
      passive: { name: "League of Draven", description: "Gains Adoration points by catching axes or killing minions. Getting a champion kill consumes points to cash in huge gold payouts." },
      q: { name: "Spinning Axe", description: "Empowers his next attack to deal bonus physical damage. The axe ricochets off the target, allowing Draven to catch it and recast." },
      w: { name: "Blood Rush", description: "Gains attack and movement speed. Catching a Spinning Axe instantly resets this spell's cooldown." },
      e: { name: "Stand Aside", description: "Throws his axes, dealing physical damage, displacing enemies to the side, and slowing them." },
      r: { name: "Whirling Death", description: "Launches two massive dual axes that roll across the map and return details, dealing heavy physical damage on both directions." }
    },
    synergizesWith: ["Thresh", "Nautilus", "Leona", "Alistar"],
    counters: ["Vayne", "Kai'Sa", "Ezreal"],
    counteredBy: ["Ashe", "Caitlyn", "Yasuo"],
    masteryTips: [
      "The landing location of Spinning Axe (Q) is determined by Draven's movement vector at the exact moment his auto-attack leaves his hand.",
      "Spam Blood Rush (W) right before catching an axe to maintain a permanent movement and attack speed steroid.",
      "Avoid dying at all costs when you have high Adoration stacks; dying cuts your accrued passive points in half."
    ]
  },
  Ezreal: {
    laneRole: "ADC",
    difficulty: "Hard",
    stats: { baseHp: 600, baseArmor: 24, baseMr: 30, attackRange: 550, resourceType: "Mana" },
    abilities: {
      passive: { name: "Rising Spell Force", description: "Hitting any ability grants Ezreal escalating attack speed charges (stacking up to 5 times)." },
      q: { name: "Mystic Shot", description: "Fires a rapid energy bolt. Hitting an enemy reduces all spell cooldowns by 1.5 seconds." },
      w: { name: "Essence Flux", description: "Fires an orb that clings to the first champion hit. Detonating it with a basic attack or spell refunds mana and deals magic damage." },
      e: { name: "Arcane Shift", description: "Blinks to a target location and fires a homing bolt at the nearest enemy. Can blink out of caught hooks if buffered." },
      r: { name: "Trueshot Barrage", description: "Takes 1 second to fire a massive global energy crescent, dealing high magic damage to all enemies intersected." }
    },
    synergizesWith: ["Karma", "Lulu", "Thresh", "Lux"],
    counters: ["Blitzcrank", "Nautilus", "Samira"],
    counteredBy: ["Yasuo", "Draven", "Caitlyn"],
    masteryTips: [
      "You can buffer Arcane Shift (E) right as a hook hits you. The movement will execute and pull you safely out of displacement CC.",
      "Weave basic physical attacks between your spell casts to maintain maximum stacks of Rising Spell Force (Passive).",
      "Mystic Shot (Q) applies full on-hit effects, making items like Trinity Force or Muramana extremely potent on him."
    ]
  },
  Fiora: {
    laneRole: "TOP",
    difficulty: "Extreme",
    stats: { baseHp: 550, baseArmor: 33, baseMr: 32, attackRange: 150, resourceType: "Mana" },
    abilities: {
      passive: { name: "Duelist's Dance", description: "Identifies vitals on enemy champions. Striking a vital deals bonus percent max health true damage and heals Fiora." },
      q: { name: "Lunge", description: "Dashes in a direction, stabbing a nearby enemy. Lunging into a vital triggers its effects and reduces this spell's cooldown by 60%." },
      w: { name: "Riposte", description: "Parries all incoming damage and debuffs for 0.75s, then lunges in front. If she parried hard CC, it stuns the target." },
      e: { name: "Bladework", description: "Gains attack speed for 2 attacks. The first attack slows the target, and the second attack is a guaranteed critical strike." },
      r: { name: "Grand Challenge", description: "Reveals all 4 vitals on a target. Striking all 4 or killing the target creates a massive zone that heals Fiora and her allies." }
    },
    synergizesWith: ["Sejuani", "Rakan", "Gragas"],
    counters: ["Aatrox", "Darius", "Ornn"],
    counteredBy: ["Jax", "Jayce", "Teemo"],
    masteryTips: [
      "Use Riposte (W) directly into obvious, predictable crowd-control spells like Jax's Counter Strike or Malphite's Airborn engage.",
      "Reset your primary attack timer instantly by weaving basic attack -> Bladework (E) -> Lunge (Q) in split seconds.",
      "During Grand Challenge (R), tap Lunge (Q) to hit side vitals that are hard to reach purely by walking."
    ]
  },
  Garen: {
    laneRole: "TOP",
    difficulty: "Easy",
    stats: { baseHp: 620, baseArmor: 36, baseMr: 32, attackRange: 175, resourceType: "None" },
    abilities: {
      passive: { name: "Perseverance", description: "If Garen has not been struck by damage or enemy spells recently, he regenerates a percentage of his maximum health every second." },
      q: { name: "Decisive Strike", description: "Removes all active slows, gains speed, and empowers his next attack to deal bonus physical damage and silence the target." },
      w: { name: "Courage", description: "Passively gains armor/MR by killing units. Actively gains a shield and 30% tenacity for a brief crucial window." },
      e: { name: "Judgment", description: "Rapidly spins his sword, dealing physical damage and shredding armor of enemies struck multiple times." },
      r: { name: "Demacian Justice", description: "Calls upon Demacian power to execute an enemy. Deals massive target-missing-health scaling True Damage." }
    },
    synergizesWith: ["Yuumi", "Lulu", "Sejuani"],
    counters: ["Jax", "Sion", "Riven"],
    counteredBy: ["Fiora", "Teemo", "Vayne"],
    masteryTips: [
      "Activate Decisive Strike (Q) to instantly cleanse active slows from spells like Nasus's W or Ashe's frost shots.",
      "Time the active trigger of Courage (W) right as you are hit with heavy burst damage to reduce incoming damage by 30%.",
      "Garen's spin (E) scales its rotations with bonus attack speed from items; always build items like Trinity Force or Phantom Dancer."
    ]
  },
  Gnar: {
    laneRole: "TOP",
    difficulty: "Hard",
    stats: { baseHp: 540, baseArmor: 32, baseMr: 30, attackRange: 400, resourceType: "Rage" },
    abilities: {
      passive: { name: "Rage Gene", description: "Generates Rage while fighting. At 100 Rage, transforms from Mini Gnar (ranging agile) to Mega Gnar (massive beefy tank)." },
      q: { name: "Boomerang / Boulder Toss", description: "Mini: Throws a slow-applying boomerang. Mega: Throws a heavy boulder that halts and damages all targets." },
      w: { name: "Hyper / Wallop", description: "Mini: Every 3rd hit deals percentage Health magic damage. Mega: Smashes the ground, stunning all enemies in a line." },
      e: { name: "Hop / Crunch", description: "Mini: Bounces off units, doubling his jump distance. Mega: Lands heavily in a target zone, crushing enemies." },
      r: { name: "GNAR!", description: "Mega Gnar Exclusive: Knocks all nearby enemies back in a target direction. Stuns them if they crash into terrain walls." }
    },
    synergizesWith: ["JarvanIV", "Orianna", "Yasuo", "Sejuani"],
    counters: ["Aatrox", "Renekton", "Sett"],
    counteredBy: ["Irelia", "Fiora", "Jayce"],
    masteryTips: [
      "Coordinate your Rage bar around 95% before teamfights break out so you can transform mid-air using Hop (E).",
      "In Mini Form, focus on kiting with Hyper (W) speed bursts and applying continuous percentage health magic damage.",
      "GNAR! (R) is most lethal inside compact jungle bottlenecks where surrounding walls are extremely close by."
    ]
  },
  Irelia: {
    laneRole: "MID",
    difficulty: "Extreme",
    stats: { baseHp: 590, baseArmor: 30, baseMr: 30, attackRange: 200, resourceType: "Mana" },
    abilities: {
      passive: { name: "Ionian Fervor", description: "Hitting spells builds attack speed. At 4 max stacks, her basic attacks deal bonus magic damage and melt shields." },
      q: { name: "Bladesurge", description: "Dashes through a target, dealing physical damage and healing herself. Resets and refunds cost if the target dies or was marked." },
      w: { name: "Defiant Dance", description: "Channels a defense stance. Reduces incoming physical and magic damage, releasing a sword swipe when finished." },
      e: { name: "Flawless Duet", description: "Sends two blades that converge together. Enemies caught in their intersection are damaged, stunned, and marked for Q." },
      r: { name: "Vanguard's Edge", description: "Launches a storm of blades that explodes outward. Stuns, damages, and creates a perimeter wall that slows and marks all enemies." }
    },
    synergizesWith: ["Sejuani", "Malphite", "Maokai", "Alistar"],
    counters: ["Lux", "Syndra", "Aatrox"],
    counteredBy: ["Jax", "Fiora", "Vex"],
    masteryTips: [
      "Prepare a minion wave by lowering minion health pools with auto-attacks so you can chain-dash Bladesurge (Q) for instant passive stacks.",
      "Use Bladesurge (Q) on marked targets first before consuming subsequent marks, to prevent accidentally putting the spell on cooldown.",
      "Defiant Dance (W) cannot be interrupted by crowd control; use it to survive during lethal focused enemy barrages."
    ]
  },
  Jinx: {
    laneRole: "ADC",
    difficulty: "Medium",
    stats: { baseHp: 630, baseArmor: 26, baseMr: 30, attackRange: 525, resourceType: "Mana" },
    abilities: {
      passive: { name: "Get Excited!", description: "Gains a massive surge of movement and attack speed whenever she assists in killing a champion or structural turret." },
      q: { name: "Switcheroo!", description: "Switches between Pow-Pow (fast minigun attack speed) and Fishbones (rocket launcher dealing AOE damage with bonus range)." },
      w: { name: "Zap!", description: "Fires a concentrated blast that deals physical damage, slows, and reveals the first enemy unit hit." },
      e: { name: "Flame Chompers!", description: "Tosses 3 chompers that root enemy champions walking over them, interrupting active dashes." },
      r: { name: "Super Mega Death Rocket!", description: "Fires a global rocket that scales damage with flight distance. Exploits a target's missing health in an explosive circle radius." }
    },
    synergizesWith: ["Thresh", "Lulu", "Nautilus", "Blitzcrank"],
    counters: ["Sivir", "Aphelios", "Varus"],
    counteredBy: ["Zed", "Yasuo", "Akali"],
    masteryTips: [
      "Drop Flame Chompers (E) directly underneath your support's hook target to perform a seamless CC chain.",
      "Toggle to Fishbones (Rockets) on teamfights to deal critical splash damage from maximum range, switching back to Minigun for isolated single targets.",
      "Your Rocket Ultimate (R) deals physical execute damage; save it to snipe low health targets across maps."
    ]
  },
  Kaisa: {
    laneRole: "ADC",
    difficulty: "Hard",
    stats: { baseHp: 640, baseArmor: 25, baseMr: 30, attackRange: 525, resourceType: "Mana" },
    abilities: {
      passive: { name: "Second Skin", description: "Basic attacks apply Plasma stacks. Allies' stuns also add stacks. Detonating 5 stacks deals massive percentage health magic damage." },
      q: { name: "Icathian Rain", description: "Releases a swarm of 6 missiles tracking nearby enemies. EVOLVED (requires draft items): Fires double the missiles." },
      w: { name: "Void Seeker", description: "Fires a long-range energy wave that reveals and adds 2 plasma stacks. EVOLVED: Refunds cooldown on hero hits and adds extra stacks." },
      e: { name: "Supercharge", description: "Channels to build movement speed, then gains attack speed. EVOLVED: Grants complete stealth during the supercharge channel." },
      r: { name: "Killer Instinct", description: "Blinks in a massive range to any location near an enemy champion marked by Plasma, gaining an instant adaptive shield." }
    },
    synergizesWith: ["Nautilus", "Alistar", "Thresh", "Pyke"],
    counters: ["Vayne", "Ezreal", "Jinx"],
    counteredBy: ["Caitlyn", "Draven", "Ashe"],
    masteryTips: [
      "To quickly evolve Icathian Rain (Q) in early levels, build raw Attack Damage items like Kraken Slayer and pickaxe components.",
      "Use Killer Instinct (R) defensively as a repositioning shield, or to instantly join dive flanks started by your team's vanguard CC.",
      "Isolate enemy targets before using Icathian Rain (Q) so all missiles strike the single unit, dealing triple damage."
    ]
  },
  Leona: {
    laneRole: "SUPPORT",
    difficulty: "Easy",
    stats: { baseHp: 640, baseArmor: 47, baseMr: 32, attackRange: 125, resourceType: "Mana" },
    abilities: {
      passive: { name: "Sunlight", description: "Damaging spells mark enemies. Ally champion attacks expend the mark to deal bonus magic damage." },
      q: { name: "Shield of Daybreak", description: "Empowers her shield, causing her next basic attack to deal magic damage and stun the target for 1s." },
      w: { name: "Eclipse", description: "Gains protective flat armor and MR values. Explodes when finished; if it damages an enemy, the flat defense boosts are doubled." },
      e: { name: "Zenith Blade", description: "Throws a solar sword, dealing magic damage. Leona dashes directly to the last champion hit, immobilizing them." },
      r: { name: "Solar Flare", description: "Calls down a blast of solar light, stunning enemies caught in the center circle and slowing those caught in the outer ring." }
    },
    synergizesWith: ["Samira", "Tristana", "Draven", "Jinx"],
    counters: ["Lulu", "Yuumi", "Karma"],
    counteredBy: ["Alistar", "Thresh", "Morgana"],
    masteryTips: [
      "Press Zenith Blade (E) first, and buffer Shield of Daybreak (Q) while in mid-air to stun the target the micro-second you land.",
      "Use Zenith Blade (E) to pass directly through minion waves to snare hidden targets behind them.",
      "Activate Eclipse (W) before engaging so you have maximum defensive armor and MR properties before enemy focus hits you."
    ]
  },
  Lulu: {
    laneRole: "SUPPORT",
    difficulty: "Medium",
    stats: { baseHp: 595, baseArmor: 29, baseMr: 30, attackRange: 550, resourceType: "Mana" },
    abilities: {
      passive: { name: "Pix, Fae Companion", description: "A mystical fae fires magic bolts targeting the unit Lulu is currently basic attacking." },
      q: { name: "Glitterlance", description: "Lulu and Pix fire twin magic rays that pierce enemies, dealing magic damage and heavily slowing targets hit by 80%." },
      w: { name: "Whimsy", description: "On Ally: Grants movement/attack speed. On Enemy: Polymorphs them into a helpless critter, blocking spells and basic attacks." },
      e: { name: "Help, Pix!", description: "On Ally: Sends Pix to shield them and assist their attacks. On Enemy: Deals magic damage and reveals their location." },
      r: { name: "Wild Growth", description: "Enlarges an ally, knocking up all surrounding enemies, granting the ally huge bonus health and a permanent slow aura." }
    },
    synergizesWith: ["Jinx", "Vayne", "Tristana", "KogMaw"],
    counters: ["Yasuo", "Zed", "Leona"],
    counteredBy: ["Soraka", "Sona", "Zyra"],
    masteryTips: [
      "Use Whimsy (W) on enemy assassins (like Zed or Akali) the moment they dash in, completely neutralizing their combat window.",
      "To extend Glitterlance (Q) range, cast Help Pix (E) on a forward minion or ally, then fire Q from Pix's new location.",
      "Save Wild Growth (R) to interrupt incoming dive animations (like Lee Sin Q or Katarina R) with its immediate knock-up."
    ]
  },
  Lux: {
    laneRole: "MID",
    difficulty: "Easy",
    stats: { baseHp: 560, baseArmor: 19, baseMr: 30, attackRange: 550, resourceType: "Mana" },
    abilities: {
      passive: { name: "Illumination", description: "Damaging spells charge the target with energy. Lux's next basic attack detonates the charge for high magic damage." },
      q: { name: "Light Binding", description: "Fires a light sphere that binds and damages up to two enemy units for 2 seconds." },
      w: { name: "Prismatic Barrier", description: "Throws her wand, shielding all allies in both its outgoing and returning flight paths." },
      e: { name: "Lucent Singularity", description: "Launches a light anomaly that slows nearby enemies. Can be detonated to deal AOE magic damage." },
      r: { name: "Final Spark", description: "Channels a massive beam of light, dealing extreme magic damage to all enemies in a long line, detonating passive marks." }
    },
    synergizesWith: ["Caitlyn", "Jhin", "Nautilus"],
    counters: ["Ryze", "Malzahar", "Annie"],
    counteredBy: ["Zed", "Fizz", "Yasuo"],
    masteryTips: [
      "Combine Light Binding (Q) instantly with Lucent Singularity (E) and Final Spark (R) to delete soft targets from long ranges.",
      "Throw Prismatic Barrier (W) slightly ahead of your fleeing allies so they receive the return shield quicker.",
      "Trigger passive Illumination basic attacks during early lane laning sequences to win trades against short range targets."
    ]
  },
  Malphite: {
    laneRole: "TOP",
    difficulty: "Easy",
    stats: { baseHp: 644, baseArmor: 37, baseMr: 32, attackRange: 125, resourceType: "Mana" },
    abilities: {
      passive: { name: "Granite Shield", description: "Gains a protective stone shield equal to 10% of his maximum health if he hasn't taken damage in 10 seconds." },
      q: { name: "Seismic Shard", description: "Throws a stone shard, dealing magic damage and stealing the target's movement speed for himself." },
      w: { name: "Thunderclap", description: "Passively increases his armor. Actively empowers basic attacks to deal physical cleave damage in a cone." },
      e: { name: "Ground Slam", description: "Smashes the ground, dealing magic damage scaling with armor, and reducing the attack speed of enemies hit by 50%." },
      r: { name: "Unstoppable Force", description: "Fires himself like a ballistic missile to a target location, dealing heavy magic damage and knocking up all caught enemies." }
    },
    synergizesWith: ["Yasuo", "Orianna", "Lulu", "MissFortune"],
    counters: ["Jax", "Fiora", "Tryndamere"],
    counteredBy: ["Sylas", "Vayne", "Gwen"],
    masteryTips: [
      "Against AD champions, maximize Ground Slam (E) first since its damage scales heavily with your high Armor stats.",
      "Save Unstoppable Force (R) to interrupt high priority channeled spells like Miss Fortune's R or Katarina's ultimate.",
      "Use Seismic Shard (Q) speed steals to kite difficult juggernauts or escape lanes during early gank pressure."
    ]
  },
  Nautilus: {
    laneRole: "SUPPORT",
    difficulty: "Easy",
    stats: { baseHp: 640, baseArmor: 39, baseMr: 32, attackRange: 175, resourceType: "Mana" },
    abilities: {
      passive: { name: "Staggering Blow", description: "His first basic attack against any individual target deals bonus physical damage and roots them in place." },
      q: { name: "Dredge Line", description: "Launches his massive anchor. Hitting an enemy pulls him and the enemy together. Hitting terrain pulls Nautilus to it, refunding mana." },
      w: { name: "Titan's Wrath", description: "Wraps himself in a dark energy shield, causing his basic attacks to apply magic burn damage to all surrounding enemies." },
      e: { name: "Riptide", description: "Creates three concentrated waves of water rings that expand, dealing magic damage and slowing enemies caught in their paths." },
      r: { name: "Depth Charge", description: "Releases a homing underwater shockwave that tracks an enemy champion, knocking up and stunning all enemies it passes through." }
    },
    synergizesWith: ["Kai'Sa", "Samira", "Yasuo", "Jinx", "Caitlyn"],
    counters: ["Lulu", "Yuumi", "Lux"],
    counteredBy: ["Alistar", "Thresh", "Morgana"],
    masteryTips: [
      "Use Dredge Line (Q) on terrain walls to escape dangerous situations or move across the map much faster.",
      "Depth Charge (R) cannot be dodged or blocked; always lock details on the enemy's most fed backline carry.",
      "Reset your standard basic attack instantly by tapping Titan's Wrath (W) immediately after your anchor connects."
    ]
  },
  Orianna: {
    laneRole: "MID",
    difficulty: "Hard",
    stats: { baseHp: 600, baseArmor: 20, baseMr: 30, attackRange: 525, resourceType: "Mana" },
    abilities: {
      passive: { name: "Clockwork Windup", description: "Basic attacks deal bonus magic damage, scaling and intensifying with consecutive hits on the exact same target." },
      q: { name: "Command: Attack", description: "Directs her mechanical Ball to a target location, dealing magic damage to all enemies passed through." },
      w: { name: "Command: Dissonance", description: "Commands her Ball to release an energy pulse, creating a field that slows enemies and speeds up allies." },
      e: { name: "Command: Protect", description: "Attaches her Ball to an ally, granting them bonus armor/MR, and shielding them upon arrival." },
      r: { name: "Command: Shockwave", description: "Directs her Ball to release a gravity wave, dealing heavy magic damage and pulling all surrounding enemies into the ball center." }
    },
    synergizesWith: ["JarvanIV", "Maokai", "Hecarim", "Malphite"],
    counters: ["Ryze", "Azir", "Lux"],
    counteredBy: ["Zed", "Katarina", "Kassadin"],
    masteryTips: [
      "Cast Command: Protect (E) on initiating teammates (like Jarvan or Malphite) to carry your Ball directly into center combat zones.",
      "Always keep track of the indicator arrow on Orianna; moving too far from your copper ball returns it to your body instantly.",
      "Dissonance (W) is excellent for escaping ganks; drop it directly beneath yourself and sprint away."
    ]
  },
  Ornn: {
    laneRole: "TOP",
    difficulty: "Medium",
    stats: { baseHp: 660, baseArmor: 33, baseMr: 32, attackRange: 175, resourceType: "Mana" },
    abilities: {
      passive: { name: "Living Forge", description: "Can forge items directly from his gold reserves anywhere on the map. Upgrades ally items into masterwork items." },
      q: { name: "Volcanic Rupture", description: "Smashes the ground, creating a fissure that deals physical damage and leaves a small terrain pillar at its destination." },
      w: { name: "Bellows Breath", description: "Stays unstoppable, breathing fire that shields him and breathes flame. Applying brittle makes the next CC deal high damage." },
      e: { name: "Searing Charge", description: "Charges forward. Charging into terrain walls or Q pillars creates a shockwave that knocks up and stuns enemies." },
      r: { name: "Call of the Forge God", description: "Summons a massive fiery ram that speeds toward him. Recasting directs it to headbutt forward, knocking up and brittle marking enemies." }
    },
    synergizesWith: ["Yasuo", "Orianna", "Lulu"],
    counters: ["Jax", "Sion", "Maokai"],
    counteredBy: ["Fiora", "Vayne", "Jax"],
    masteryTips: [
      "Combine Volcanic Rupture (Q) with Searing Charge (E) to create and crash into your own terrain pillars.",
      "Bellows Breath (W) grants complete crowd control immunity while channeling; use it to block obvious CC spells.",
      "Ensure you hit the active redirect (R) with correct timing to avoid misfiring the ram charge."
    ]
  },
  Pyke: {
    laneRole: "SUPPORT",
    difficulty: "Hard",
    stats: { baseHp: 640, baseArmor: 45, baseMr: 32, attackRange: 150, resourceType: "Mana" },
    abilities: {
      passive: { name: "Gift of the Drowned Ones", description: "Cannot gain bonus health from items (scales AD instead). Regenerates grey health when hidden in shadows." },
      q: { name: "Bone Skewer", description: "Channel to charge a spear, pulling the first enemy hit toward Pyke, or tap to quickly pierce targets." },
      w: { name: "Ghostwater Dive", description: "Enters camouflaged stealth, gaining a massive surge of decaying movement speed." },
      e: { name: "Phantom Undertow", description: "Dashes forward, leaving a phantom behind. The phantom returns to Pyke a second later, stunning all enemies passed." },
      r: { name: "Death from Below", description: "Strikes an X-shaped area. Champions below a health threshold are instantly executed, resetting the spell and sharing full gold." }
    },
    synergizesWith: ["Draven", "Samira", "Tristana", "Kai'Sa"],
    counters: ["Yuumi", "Lux", "Senna"],
    counteredBy: ["Alistar", "Thresh", "Lulu"],
    masteryTips: [
      "Use Death from Below (R) as a teleport blink to reposition yourself behind terrain or chase fleeing targets.",
      "Combine Ghostwater Dive (W) with Phantom Undertow (E) to rapidly move behind target lines and land stuns.",
      "Pyke's grey health (Passive) heals much faster inside un-warded bushes; use this to check for enemy vision wards."
    ]
  },
  Samira: {
    laneRole: "ADC",
    difficulty: "Hard",
    stats: { baseHp: 600, baseArmor: 26, baseMr: 30, attackRange: 500, resourceType: "Mana" },
    abilities: {
      passive: { name: "Daredevil Impulse", description: "Building combos from E to S rank by alternating spells/attacks grants speed. Dashes to CC-immobilized enemies." },
      q: { name: "Flair", description: "Fires a physical shot if at range, or slashes with her sword if in melee, dealing bonus physical damage." },
      w: { name: "Blade Whirl", description: "Slashes around herself for 0.75s, destroying all incoming enemy projectiles and dealing minor physics damage." },
      e: { name: "Wild Rush", description: "Dashes through an enemy or ally unit, slashing all intersected targets. Champion kills immediately reset this cooldown." },
      r: { name: "Inferno Trigger", description: "Can only be cast at S style ranks. Slashes her pistols in extreme speeds, dealing physical life-stealing damage to all nearby." }
    },
    synergizesWith: ["Nautilus", "Alistar", "Leona", "Rakan"],
    counters: ["Ashe", "Vayne", "Ezreal"],
    counteredBy: ["Yasuo", "Lulu", "Thresh"],
    masteryTips: [
      "Blade Whirl (W) blocks legendary ultimate projectiles of champions like Ashe, Ornn, or Ezreal. Save its high cooldown wisely.",
      "Alternate your auto-attacks and skills (e.g., Auto-Q-Auto-W-E-R) to reach S-rank and cast Inferno Trigger within 1.5 seconds.",
      "Wild Rush (E) can target friendly allies or wards to escape dangerous dive ganks."
    ]
  },
  Sejuani: {
    laneRole: "JUNGLE",
    difficulty: "Medium",
    stats: { baseHp: 630, baseArmor: 34, baseMr: 32, attackRange: 125, resourceType: "Mana" },
    abilities: {
      passive: { name: "Fury of the North", description: "Gains massive bonus armor and MR flat values (Frost Armor) when out of combat. Dealing CC renders her immune to slows." },
      q: { name: "Arctic Assault", description: "Charges forward, knocking up and dealing magic damage to the first enemy hit." },
      w: { name: "Winter's Wrath", description: "Swings her flail twice, dealing physical and magic damage based on health, and slowing targets hit." },
      e: { name: "Permafrost", description: "Melee allies auto-attacks apply frost. At 4 stacks, Sejuani can freeze and stun targets, deal percentage health damage." },
      r: { name: "Glacial Prison", description: "Throws a massive ice bolas that freezes and stuns the first champion hit. Creates a slow field around them." }
    },
    synergizesWith: ["Yasuo", "Aatrox", "Renekton", "Jax", "Fiora"],
    counters: ["Kayn", "LeeSin", "Nidalee"],
    counteredBy: ["Olaf", "Trundle", "Darius"],
    masteryTips: [
      "Draft Sejuani only when you have multiple melee champions (like Jax or Yasuo) since their basic attacks apply Permafrost stacks.",
      "Grip targets with Glacial Prison (R) from long range to catch fleeing champions off guard during neutral objectives.",
      "You can cast Arctic Assault (Q) through medium walls to secure surprise steal ganks."
    ]
  },
  Senna: {
    laneRole: "SUPPORT",
    difficulty: "Medium",
    stats: { baseHp: 530, baseArmor: 28, baseMr: 30, attackRange: 600, resourceType: "Mana" },
    abilities: {
      passive: { name: "Absolution", description: "Gains Mist wraiths from dead units. Mist increases her attack damage, crit chance, and permanent basic attack range." },
      q: { name: "Piercing Darkness", description: "Heals allies and damages enemies in a line. Basic attacks reduce this cooldown by 1 second." },
      w: { name: "Last Embrace", description: "Launches a wave of black mist. The first target hit is damaged; after 1 second, they and all surrounding units are rooted." },
      e: { name: "Curse of the Black Mist", description: "Senna transforms into a cloaked cloud of mist, hiding allies as untargetable spirits and granting speed." },
      r: { name: "Dawning Shadow", description: "Fires a global beam. Allies in its wide borders are shielded; enemies caught in the center take heavy physical damage." }
    },
    synergizesWith: ["Nautilus", "Maokai", "TahmKench", "Sion"],
    counters: ["Lulu", "Yuumi", "Janna"],
    counteredBy: ["Pyke", "Blitzcrank", "Nautilus"],
    masteryTips: [
      "Use Piercing Darkness (Q) on terrain elements, wards, or allies to strike distant enemies beyond your normal fire range.",
      "Draft Senna alongside tanky champions (Fasting Senna strategy) so she collects double the Mist souls from the farm.",
      "Senna's active stealth (E) is highly effective for confusing enemy point-and-click assassins during teamfights."
    ]
  },
  Sett: {
    laneRole: "TOP",
    difficulty: "Easy",
    stats: { baseHp: 655, baseArmor: 33, baseMr: 32, attackRange: 125, resourceType: "Grit" },
    abilities: {
      passive: { name: "Pit Grit", description: "Always alternates left and right punches (right punch is faster). Gains massive health regen scaling with missing health." },
      q: { name: "Knuckle Down", description: "Gains speed running toward enemies, and empowers his next two attacks with physical max-health scaling damage." },
      w: { name: "Haymaker", description: "Passively stores incoming damage as Grit. Actively expends Grit to gain a massive shield and punch a true-damage line." },
      e: { name: "Facebreaker", description: "Pulls in enemies from opposing sides, slowing them. If he pulls at least one target from each side, they are stunned." },
      r: { name: "The Showstopper", description: "Grabs an enemy champion and slams them into the ground, dealing damage scaling with the victim's bonus health to all nearby." }
    },
    synergizesWith: ["Sejuani", "Orianna", "Thresh"],
    counters: ["Sion", "Maokai", "Ornn"],
    counteredBy: ["Vayne", "Fiora", "Jax"],
    masteryTips: [
      "Save Haymaker (W) until your Grit resource bar is fully filled to gain a shield equal to half your maximum health.",
      "Use Showstopper (R) on the enemy's highest health tank to crush them directly into their own squishy backline.",
      "Set up Facebreaker (E) stuns by aligning yourself perfectly between an enemy champion and an allied minion."
    ]
  },
  Shen: {
    laneRole: "TOP",
    difficulty: "Medium",
    stats: { baseHp: 610, baseArmor: 34, baseMr: 32, attackRange: 125, resourceType: "Energy" },
    abilities: {
      passive: { name: "Ki Barrier", description: "Gains a temporary shield after casting an ability. Hits with other spells reduce this cooldown." },
      q: { name: "Twilight Assault", description: "Recalls his spirit blade. Basic attacks deal bonus magic damage; pulling the blade through enemies boosts damage and shields." },
      w: { name: "Spirit's Refuge", description: "Spawns a protective zone around his spirit blade that blocks all incoming enemy basic attacks for 1.75s." },
      e: { name: "Shadow Dash", description: "Dashes forward, taunting all enemy champions intersected and dealing minor physical damage." },
      r: { name: "Stand United", description: "Channels for 3s to shield a friendly ally anywhere on the map, then teleports directly to their location." }
    },
    synergizesWith: ["Yasuo", "Orianna", "TwistedFate"],
    counters: ["Jax", "Fiora", "Maokai"],
    counteredBy: ["Gwen", "Vayne", "Darius"],
    masteryTips: [
      "Stand United (R) shields scale heavily with the target's missing health; wait till they are low to guarantee saving them.",
      "Position your Spirit Blade forward so you can pull it through enemies with Twilight Assault (Q) for maximum combat damage.",
      "Spirit's Refuge (W) is excellent to protect your ADC from heavy auto-attack hypercarries like Jinx or Draven."
    ]
  },
  Sylas: {
    laneRole: "MID",
    difficulty: "Hard",
    stats: { baseHp: 575, baseArmor: 27, baseMr: 32, attackRange: 150, resourceType: "Mana" },
    abilities: {
      passive: { name: "Petricite Burst", description: "After casting a spell, his next basic attack spins his chains, dealing AOE magic damage and healing." },
      q: { name: "Chain Lash", description: "Slams his chains, creating an intersection that slows and detonates to deal high magic damage." },
      w: { name: "Kingslayer", description: "Dashes onto an enemy, dealing magic damage. If Sylas is low on health, this heals him for immense amounts." },
      e: { name: "Abscond / Abduct", description: "Actively dashes forward. Recasting launches his chains; hitting an enemy pulls him in and stuns them." },
      r: { name: "Hijack", description: "Hijacks and steals the ultimate of any target enemy champion, utilizing its properties with custom AP ratios." }
    },
    synergizesWith: ["LeeSin", "Nautilus", "Maokai", "Rakan"],
    counters: ["Malphite", "Maokai", "Lucian"],
    counteredBy: ["Cassiopeia", "Yasuo", "Zed"],
    masteryTips: [
      "Draft Sylas as a counterpick whenever the enemy team has game-changing teamfight ultimates (like Ornn, Malphite, or Alistar R).",
      "Kingslayer (W) heals the most when you are below 40% health; use this to turn close skirmishes in your favor.",
      "Consistently trigger Petricite Burst (Passive) attacks between your spell activations."
    ]
  },
  Vayne: {
    laneRole: "ADC",
    difficulty: "Extreme",
    stats: { baseHp: 550, baseArmor: 23, baseMr: 30, attackRange: 550, resourceType: "Mana" },
    abilities: {
      passive: { name: "Night Hunter", description: "Gains 30 movement speed when moving toward visible enemy champions." },
      q: { name: "Tumble", description: "Rolls a short distance, resetting her attack timer and empowering her next basic attack with physical damage." },
      w: { name: "Silver Bolts", description: "Every 3rd consecutive attack against the exact same target deals bonus percentage-maximum-health True Damage." },
      e: { name: "Condemn", description: "Fires a heavy bolt that knocks back a target. If the target hits terrain, they are stunned for 1.5s and take double damage." },
      r: { name: "Final Hour", description: "Gains bonus AD, reduces Tumble's cooldown, and causes Tumble to grant complete stealth for 1 second during rolls." }
    },
    synergizesWith: ["Lulu", "Thresh", "Alistar", "Nautilus"],
    counters: ["Sion", "Maokai", "Malphite"],
    counteredBy: ["Ashe", "Caitlyn", "Draven"],
    masteryTips: [
      "During Final Hour (R), do not basic attack immediately after tumbling; use the 1-second stealth to reposition safely.",
      "You can combine Tumble (Q) with Condemn (E) to create unexpected wall stun angles.",
      "Avoid swapping targets in teamfights so you don't reset your critical Silver Bolts (W) stacks."
    ]
  },
  Vex: {
    laneRole: "MID",
    difficulty: "Medium",
    stats: { baseHp: 590, baseArmor: 26, baseMr: 30, attackRange: 550, resourceType: "Mana" },
    abilities: {
      passive: { name: "Doom 'n Gloom", description: "Doom: Over time, charges a fear bar that interrupts dashes. Gloom: Marks dashing enemies; expending marks deals magic bonus damage." },
      q: { name: "Mistral Bolt", description: "Launches a slow, expanding wave of mist that deals magic damage and triggers Gloom marks." },
      w: { name: "Personal Space", description: "Gains a magic shield and releases an explosion wave that deals magic damage and fears flashing enemies." },
      e: { name: "Looming Dread", description: "Sends a shadow that deals magic damage and slows. Expands in width based on distance traveled." },
      r: { name: "Shadow Surge", description: "Launches a shadow projectile. Hitting an enemy lets Vex blink onto them. Recasts reset entirely upon target takedowns." }
    },
    synergizesWith: ["LeeSin", "Nautilus", "Vi"],
    counters: ["Yasuo", "Katarina", "Irelia"],
    counteredBy: ["Viktor", "Xerath", "Lux"],
    masteryTips: [
      "Vex is the ultimate counter to highly mobile dash champions. Match her against Yasuo, Irelia, or Kalista.",
      "Drop Doom-empowered Personal Space (W) on top of diving enemies to instantly freeze them in fear.",
      "Hold your Shadow Surge (R) recast until the target expends their active flash or dash spells."
    ]
  },
  Vone: {
    laneRole: "MID",
    difficulty: "Hard",
    stats: { baseHp: 590, baseArmor: 30, baseMr: 32, attackRange: 175, resourceType: "None" },
    abilities: {
      passive: { name: "Way of the Hunter", description: "Every second attack deals 50% magic damage. Critical strike chance is doubled from all sources." },
      q: { name: "Mortal Steel", description: "Thrusts forward. Hitting enemies grants stacks; at 2 stacks, dashes forward to release a line-knocking whirlwind." },
      w: { name: "Spirit Cleave", description: "Sweeps with his blade in a wide cone, dealing physical/magic damage and gaining a shield scaling with enemies hit." },
      e: { name: "Soul Unbound", description: "Leaves his physical body, gaining speed. Returning to his body repeats a portion of the damage dealt during the outbound dash." },
      r: { name: "Fate Sealed", description: "Strikes all enemies in a path, blinking behind the last champion hit and pulling all suspended targets into the center line." }
    },
    synergizesWith: ["Yasuo", "Nautilus", "Sejuani", "Rakan"],
    counters: ["Lux", "Syndra", "Aatrox"],
    counteredBy: ["Renekton", "Jax", "Fiora"],
    masteryTips: [
      "Use Soul Unbound (E) from behind terrain or safety to trading safely with zero risk of being locked down permanently.",
      "Fate Sealed (R) can pull multiple suspended targets together; align it perfectly with your team's engage.",
      "Maintain active Mortal Steel (Q) whirlwind charges to threaten enemies even during passive farming."
    ]
  },
  Yone: {
    laneRole: "MID",
    difficulty: "Hard",
    stats: { baseHp: 590, baseArmor: 30, baseMr: 32, attackRange: 175, resourceType: "None" },
    abilities: {
      passive: { name: "Way of the Hunter", description: "Every second attack deals 50% magic damage. Critical strike chance is doubled from all sources." },
      q: { name: "Mortal Steel", description: "Thrusts forward. Hitting enemies grants stacks; at 2 stacks, dashes forward to release a line-knocking whirlwind." },
      w: { name: "Spirit Cleave", description: "Sweeps with his blade in a wide cone, dealing physical/magic damage and gaining a shield scaling with enemies hit." },
      e: { name: "Soul Unbound", description: "Leaves his physical body, gaining speed. Returning to his body repeats a portion of the damage dealt during the outbound dash." },
      r: { name: "Fate Sealed", description: "Strikes all enemies in a path, blinking behind the last champion hit and pulling all suspended targets into the center line." }
    },
    synergizesWith: ["Yasuo", "Nautilus", "Sejuani", "Rakan"],
    counters: ["Lux", "Syndra", "Aatrox"],
    counteredBy: ["Renekton", "Jax", "Fiora"],
    masteryTips: [
      "Use Soul Unbound (E) from behind terrain or safety to trading safely with zero risk of being locked down permanently.",
      "Fate Sealed (R) can pull multiple suspended targets together; align it perfectly with your team's engage.",
      "Maintain active Mortal Steel (Q) whirlwind charges to threaten enemies even during passive farming."
    ]
  },
  Zed: {
    laneRole: "MID",
    difficulty: "Extreme",
    stats: { baseHp: 584, baseArmor: 32, baseMr: 32, attackRange: 125, resourceType: "Energy" },
    abilities: {
      passive: { name: "Contempt for the Weak", description: "Basic attacks against low-health targets deal a highly amplified percentage of their maximum health as bonus magic damage." },
      q: { name: "Razor Shuriken", description: "Zed and his shadows fire shurikens forward, dealing physical damage to all enemies intersected." },
      w: { name: "Living Shadow", description: "Places a raw shadow shadow clone that mimics all of Zed's active abilities. Recasting teleports and swaps places with it." },
      e: { name: "Shadow Slash", description: "Zed and his shadows spin physical blades. Hitting an enemy with a shadow clone heavily slows them." },
      r: { name: "Death Mark", description: "Blinks to marked enemy, spawning a shadow and marking them. After 3 seconds, the mark detonate-pops, repeating damage dealt." }
    },
    synergizesWith: ["LeeSin", "Maokai", "Nautilus"],
    counters: ["Lux", "Syndra", "Orianna"],
    counteredBy: ["Yasuo", "Lulu", "Malphite"],
    masteryTips: [
      "Use Razor Shuriken (Q) only when there are no minions in between, since passing through minions divides the damage output on enemies.",
      "Detonate Death Mark (R) on targets who have already consumed their active stopwatch or defensive flash spells.",
      "Weave swaps to W and R shadows to confuse enemies and dodge critical targeted skillshots."
    ]
  }
};

/**
 * Returns complete, high-precision analytical details for any champion.
 * Generates beautifully descriptive fallback statistics if a champion lacks an explicit override.
 */
export function getChampionCodexDetails(champ: { id: string; name: string; title: string; tags: string[] }): ChampionDetails {
  const custom = CUSTOM_DETAILS[champ.name] || CUSTOM_DETAILS[champ.id] || {};
  
  // Base fallback stats calculated mathematically from champion name string
  let numVal = 0;
  for (let i = 0; i < champ.name.length; i++) {
    numVal += champ.name.charCodeAt(i);
  }
  
  const tags = champ.tags || [];
  const isMage = tags.includes("Mage");
  const isAssassin = tags.includes("Assassin");
  const isSupport = tags.includes("Support");
  const isMarksman = tags.includes("Marksman");
  const isTank = tags.includes("Tank");
  const isFighter = tags.includes("Fighter");

  let defaultDifficulty: "Easy" | "Medium" | "Hard" | "Vanguard" | "Extreme" = "Medium";
  if (isAssassin || champ.id === "Riven" || champ.id === "Yasuo") {
    defaultDifficulty = "Extreme";
  } else if (isFighter || isMage) {
    defaultDifficulty = "Hard";
  } else if (isSupport || isTank) {
    defaultDifficulty = "Medium";
  } else {
    defaultDifficulty = "Easy";
  }

  const baseHp = isTank ? 640 : isFighter ? 610 : isMarksman ? 580 : 560;
  const baseArmor = isTank ? 38 : isFighter ? 32 : isSupport ? 28 : 24;
  const baseMr = isAssassin || isFighter ? 32 : 30;
  const attackRange = isMarksman ? 550 : isMage ? 525 : isSupport ? 350 : 125;
  const resourceType = (isAssassin && !isMage) ? "Energy" : (isFighter && numVal % 2 === 0) ? "None" : "Mana";

  const fallback: ChampionDetails = {
    championId: champ.id,
    laneRole: isTank ? "TOP" : isSupport ? "SUPPORT" : isMarksman ? "ADC" : isMage ? "MID" : "JUNGLE",
    difficulty: defaultDifficulty,
    stats: {
      baseHp,
      baseArmor,
      baseMr,
      attackRange,
      resourceType
    },
    abilities: {
      passive: { 
        name: "Tactical Specialization", 
        description: `Empowers ${champ.name}'s kit with custom properties matching their role as a ${tags.join(" and ")}.` 
      },
      q: { 
        name: `${champ.name}'s Signature Striker`, 
        description: `Delivers an impactful initial skirmishing burst, striking targets in range and applying role specific status disruptions.` 
      },
      w: { 
        name: "Fortress Shielding Profile", 
        description: "Creates solid defenses: absorbing incoming physical bursts or shielding close allies." 
      },
      e: { 
        name: "Combat Reposition Link", 
        description: "Repositions through an agile step, granting speed or resetting basic attack cooldowns." 
      },
      r: { 
        name: "Elite Teamfight Turning Ult", 
        description: "Unleashes their ultimate battle impact: dealing critical scaling damage, binding enemies, or shielding standard lines." 
      }
    },
    synergizesWith: isMarksman ? ["Nautilus", "Thresh", "Lulu"] : isMage ? ["LeeSin", "Sejuani", "Vi"] : ["Orianna", "Ahri", "Ezreal"],
    counters: isAssassin ? ["Lux", "Ashe", "Jinx"] : isTank ? ["Yone", "Yasuo", "Aatrox"] : ["Sylas", "Viego", "Darius"],
    counteredBy: isMage ? ["Zed", "Katarina", "Yasuo"] : isFighter ? ["Jax", "Fiora", "Teemo"] : ["Vi", "Malphite", "Maokai"],
    masteryTips: [
      `Maintain clean trading patterns around your priority lane matchups. As a ${tags.join("/")}, timing is everything.`,
      "Combine your crowd control effects seamlessly with allied engagements to lock in clean kills.",
      "Never wander isolated into side-lanes past river lines without deep defensive vision ward placements."
    ]
  };

  return {
    championId: champ.id,
    laneRole: custom.laneRole || fallback.laneRole,
    difficulty: custom.difficulty || fallback.difficulty,
    stats: { 
      baseHp: custom.stats?.baseHp || fallback.stats.baseHp,
      baseArmor: custom.stats?.baseArmor || fallback.stats.baseArmor,
      baseMr: custom.stats?.baseMr || fallback.stats.baseMr,
      attackRange: custom.stats?.attackRange || fallback.stats.attackRange,
      resourceType: custom.stats?.resourceType || fallback.stats.resourceType
    },
    abilities: {
      passive: custom.abilities?.passive || fallback.abilities.passive,
      q: custom.abilities?.q || fallback.abilities.q,
      w: custom.abilities?.w || fallback.abilities.w,
      e: custom.abilities?.e || fallback.abilities.e,
      r: custom.abilities?.r || fallback.abilities.r,
    },
    synergizesWith: custom.synergizesWith || fallback.synergizesWith,
    counters: custom.counters || fallback.counters,
    counteredBy: custom.counteredBy || fallback.counteredBy,
    masteryTips: custom.masteryTips || fallback.masteryTips,
  };
}
