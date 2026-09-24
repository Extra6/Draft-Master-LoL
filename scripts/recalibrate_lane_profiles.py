import sys
import json
sys.path.append('scripts')
from lane_defs_part1 import LANE_DEFS_PART1
from lane_defs_part2 import LANE_DEFS_PART2
from lane_defs_part3 import LANE_DEFS_PART3

# We maintain all 173 profiles and perform targeted conceptual recalibration on the 5 prioritized dimensions
# (earlyPressure vs earlyPower, scaling vs latePower, midPower decompression, lanePriority wave grounding, effectiveRange interaction grounding)
# plus allIn de-inflation and early waveclear adjustments where warranted.

def recalibrate_all():
    # Load all existing
    all_defs = {}
    all_defs.update(LANE_DEFS_PART1)
    all_defs.update(LANE_DEFS_PART2)
    all_defs.update(LANE_DEFS_PART3)

    print(f"Loaded {len(all_defs)} profiles for calibration.")

    # Calibration dictionary mapping championId (lowercase) to dimension overrides
    # Every override is grounded in kit mechanics and competitive play
    CALIBRATIONS = {
        # Melee supports with low waveclear: lanePriority -> LOW, earlyPower vs earlyPressure differentiated
        "blitzcrank": {
            "effectiveRange": "MELEE",       # Autoattack 125, operates in melee; Q hook is reach threat, not ranged basic attacks
            "earlyPower": "MEDIUM",          # Raw stats at level 1-2 are weak; loses direct stat-check if Q is on cooldown
            "earlyPressure": "VERY_HIGH",    # Hook threat denies entire lane space
            "lanePriority": "LOW",           # Zero waveclear, easily shoved under tower by ranged duos
            "midPower": "LOW",               # Struggles in 5v5 mid-game front-to-back if unable to get single picks
            "allIn": "HIGH"                  # Single-target displacement into knockup
        },
        "leona": {
            "effectiveRange": "MELEE",
            "earlyPower": "MEDIUM",          # Level 1 has only melee Q, zero gap close, vulnerable to ranged harass
            "earlyPressure": "HIGH",         # Level 2-3 E-Q all-in threat zones opponents
            "lanePriority": "LOW",           # Zero waveclear; pushed under tower against ranged supports
            "midPower": "MEDIUM"             # One-way engage; vulnerable in mid-game 5v5 without full tank items
        },
        "pyke": {
            "effectiveRange": "MELEE",
            "earlyPower": "MEDIUM",          # Squishy base stats, cannot gain bonus health from items
            "earlyPressure": "HIGH",         # Q charge and camouflage pressure
            "lanePriority": "LOW",           # Zero waveclear; cannot push waves to roam without sacrificing minions
            "midPower": "MEDIUM",            # Highly volatile in 5v5 mid game; falls off if not getting R resets
            "allIn": "HIGH"
        },
        "alistar": {
            "lanePriority": "LOW",
            "earlyPower": "MEDIUM",
            "earlyPressure": "MEDIUM"
        },
        "braum": {
            "lanePriority": "LOW",
            "earlyPower": "MEDIUM",
            "earlyPressure": "LOW",
            "allIn": "MEDIUM"
        },
        "taric": {
            "lanePriority": "LOW",
            "earlyPower": "MEDIUM",
            "earlyPressure": "LOW"
        },
        "rakan": {
            "effectiveRange": "SHORT",       # 300 range whip attack
            "lanePriority": "LOW",
            "earlyPower": "LOW",
            "earlyPressure": "LOW"
        },
        "rell": {
            "lanePriority": "LOW",
            "earlyPower": "LOW",
            "earlyPressure": "LOW"
        },
        "nautilus": {
            "lanePriority": "MEDIUM",        # Has E AoE to assist waveclear, but out-shoved by ranged mages
            "earlyPower": "MEDIUM",
            "earlyPressure": "HIGH"
        },

        # Low waveclear top laners
        "warwick": {
            "effectiveRange": "MELEE",
            "earlyPower": "VERY_HIGH",       # Massive 1v1 duel strength below 25% HP + Q bite
            "earlyPressure": "MEDIUM",       # Cannot force trades if opponent spaces or freezes; zero ranged poke
            "lanePriority": "LOW",           # Zero AoE pre-Tiamat; pushed in by AoE top laners
            "midPower": "LOW"                # Kited, ignited, and peeled easily in grouped mid-game 5v5
        },
        "trundle": {
            "effectiveRange": "MELEE",
            "earlyPower": "VERY_HIGH",       # Q steals AD, dominates melee stat-check
            "earlyPressure": "MEDIUM",       # No gap closer, easily spaced by ranged/kiting champions
            "lanePriority": "LOW",           # Single target Q; out-pushed by AoE champions pre-Tiamat
            "midPower": "MEDIUM"             # Kiteable in 5v5 mid-game fights; better in splitpush
        },
        "shen": {
            "lanePriority": "LOW",           # Zero waveclear pre-Tiamat/Bami's
            "earlyPower": "HIGH",
            "earlyPressure": "HIGH"
        },
        "fiora": {
            "lanePriority": "MEDIUM",        # High dueling, but waveclear is low pre-Tiamat
            "earlyPower": "HIGH",
            "earlyPressure": "HIGH"
        },

        # Transform and hybrid champions (effectiveRange & early pacing)
        "jayce": {
            "effectiveRange": "LONG",        # Cannon form autoattack is 500, Hammer is 125; Shockblast poke is long range (not artillery EXTREME)
            "waveclear": "MEDIUM",           # Early lane Shockblast costs high mana and doesn't one-shot waves without AD items
            "earlyPower": "HIGH",            # 6 abilities at level 3 provide high burst
            "earlyPressure": "VERY_HIGH",    # Ranged poke + gate + hammer disengage denies melee CS
            "lanePriority": "HIGH",          # Controls wave with poke and range
            "allIn": "MEDIUM",               # Jayce pokes enemies down before committing; not a pure 100-0 all-in engager
            "midPower": "HIGH"
        },
        "gangplank": {
            "effectiveRange": "MELEE",       # Autoattack 125, operates in melee zone with barrels
            "waveclear": "HIGH",             # Barrels clean waves once leveled, but pre-7 is moderate
            "earlyPower": "MEDIUM",          # Parrrley harass is strong, but loses direct melee stat-checks vs Darius/Olaf
            "earlyPressure": "HIGH",         # Grasp Parrrley + barrel zoning
            "lanePriority": "MEDIUM"         # Pre-level 7 barrel tick rate is slow, can be defused by ranged opponents
        },
        "gragas": {
            "effectiveRange": "MELEE",       # Autoattack 125, trade pattern is Body Slam E / W melee slam with Q poke
            "waveclear": "MEDIUM",           # Q costs high mana early
            "earlyPower": "MEDIUM",
            "earlyPressure": "MEDIUM",
            "lanePriority": "MEDIUM"
        },
        "gnar": {
            "effectiveRange": "MEDIUM",      # Mini-Gnar 400-500 range
            "earlyPower": "MEDIUM",          # Mini-Gnar is squishy in raw stat-checks
            "earlyPressure": "HIGH",         # Boomerang kiting and hyper W procs
            "lanePriority": "HIGH"
        },
        "elise": {
            "effectiveRange": "MEDIUM",      # Human form 550 range
            "earlyPower": "VERY_HIGH",       # Cocoon + 6 abilities + spiderlings
            "earlyPressure": "VERY_HIGH",
            "lanePriority": "HIGH",
            "midPower": "LOW"                # Falls off heavily in 5v5 mid-game teamfights; fragile spider form
        },
        "nidalee": {
            "effectiveRange": "MEDIUM",      # Human form autoattack 525, Cougar melee
            "earlyPower": "HIGH",
            "earlyPressure": "HIGH",
            "midPower": "LOW"                # In 5v5 mid-game teamfights, spears are blocked by tanks; cougar is squishy
        },
        "pantheon": {
            "effectiveRange": "MELEE",       # Autoattack 175, plays as melee point-and-click stunner
            "earlyPower": "VERY_HIGH",
            "earlyPressure": "VERY_HIGH",
            "lanePriority": "HIGH",
            "midPower": "MEDIUM"             # Falls off in front-to-back 5v5 teamfights
        },
        "naafiri": {
            "effectiveRange": "MELEE",       # Autoattack 125, melee assassin
            "earlyPower": "HIGH",
            "earlyPressure": "HIGH"
        },
        "akali": {
            "effectiveRange": "MELEE",       # Autoattack 125
            "earlyPower": "LOW",             # Levels 1-2 weak, high Q energy cost (130)
            "earlyPressure": "MEDIUM",       # W shroud enables safe trades
            "lanePriority": "LOW",
            "allIn": "HIGH"
        },

        # Scaling mages and early waveclear corrections
        "aurelionsol": {
            "waveclear": "LOW",              # Early lane (levels 1-5) Singularity does not clear waves, Q channel leaves him static
            "earlyPower": "LOW",
            "earlyPressure": "LOW",
            "lanePriority": "LOW",
            "midPower": "MEDIUM",            # Needs Rylai's + items to truly come online
            "scaling": "VERY_HIGH",
            "latePower": "VERY_HIGH"
        },
        "veigar": {
            "waveclear": "LOW",              # Pre-Lost Chapter, Q hits 2 minions, W costs 60-80 mana with 1.2s delay
            "earlyPower": "LOW",
            "earlyPressure": "LOW",
            "lanePriority": "LOW",
            "allIn": "LOW",
            "midPower": "HIGH",              # Cage + R burst comes online
            "scaling": "VERY_HIGH",
            "latePower": "HIGH"              # Short/medium range makes 6-item late game vulnerable to Banshee's/QSS
        },
        "anivia": {
            "waveclear": "HIGH",             # Pre-6 waveclear is LOW, post-6 is VERY_HIGH; lane average is HIGH
            "lanePriority": "MEDIUM",        # Pre-6 pushed in, post-6 pushes
            "earlyPower": "LOW",
            "earlyPressure": "LOW",
            "midPower": "HIGH"
        },
        "viktor": {
            "waveclear": "HIGH",             # Pre-augment is MEDIUM, post-augment is VERY_HIGH
            "earlyPower": "MEDIUM",
            "earlyPressure": "HIGH",
            "lanePriority": "HIGH",
            "midPower": "HIGH"
        },
        "azir": {
            "earlyPower": "LOW",             # Level 1-3 combat power is low
            "earlyPressure": "HIGH",         # Soldier reach zones opponents from safe distance
            "lanePriority": "HIGH",
            "midPower": "HIGH"               # At 2 items (Nashor + Liandry/Shadowflame), Shurima Shuffle + soldier DPS is strong
        },
        "kayle": {
            "effectiveRange": "MELEE",       # Levels 1-5 melee
            "waveclear": "LOW",              # Pre-11 waveclear is single target melee
            "earlyPower": "LOW",
            "earlyPressure": "LOW",
            "lanePriority": "LOW",
            "allIn": "LOW",
            "midPower": "HIGH"               # Level 11 transforms her with ranged waves and Nashor's Tooth
        },
        "smolder": {
            "effectiveRange": "MEDIUM",      # Base attack range is 500, Q is 550 (not LONG artillery)
            "earlyPower": "LOW",
            "earlyPressure": "LOW",
            "lanePriority": "LOW",
            "allIn": "LOW",
            "midPower": "MEDIUM"             # At 125 stacks, still in mid-game transition before 225 true execute
        },
        "kassadin": {
            "earlyPower": "LOW",
            "earlyPressure": "LOW",
            "lanePriority": "LOW",
            "allIn": "LOW",
            "midPower": "MEDIUM"             # Level 6-10 is still vulnerable; needs level 11 + RoA + Archangel
        },
        "vladimir": {
            "earlyPower": "LOW",
            "earlyPressure": "LOW",
            "lanePriority": "LOW",
            "allIn": "LOW",
            "midPower": "MEDIUM"             # Needs 2-3 items and high AP to achieve burst/drain tanking
        },

        # ADCs and Marksmen earlyPower vs earlyPressure
        "caitlyn": {
            "earlyPower": "MEDIUM",          # Loses extended melee 1v1 stat-checks; power is in spacing
            "earlyPressure": "VERY_HIGH",    # 650 range + headshot + traps denies space
            "lanePriority": "VERY_HIGH",
            "scaling": "MEDIUM",
            "latePower": "HIGH"
        },
        "ashe": {
            "earlyPower": "MEDIUM",          # Moderate raw DPS, but slows and 600 range
            "earlyPressure": "VERY_HIGH",    # Volley W + 600 range kiting
            "lanePriority": "HIGH",
            "allIn": "MEDIUM"
        },
        "draven": {
            "earlyPower": "VERY_HIGH",       # Spinning axe Q hits for massive damage level 1
            "earlyPressure": "VERY_HIGH",
            "lanePriority": "VERY_HIGH",
            "midPower": "MEDIUM"             # Highly volatile; if shutdown or even, mid-game is risky
        },
        "kalista": {
            "earlyPower": "VERY_HIGH",       # Rend stacking from level 1
            "earlyPressure": "VERY_HIGH",
            "lanePriority": "VERY_HIGH",
            "midPower": "MEDIUM"             # Starts falling off relative to crit ADCs at 2 items
        },
        "vayne": {
            "earlyPower": "LOW",
            "earlyPressure": "LOW",
            "lanePriority": "LOW",
            "allIn": "LOW"
        },
        "kogmaw": {
            "earlyPower": "LOW",
            "earlyPressure": "LOW",
            "lanePriority": "LOW",
            "midPower": "MEDIUM"             # Needs 2-3 on-hit items
        },
        "aphelios": {
            "earlyPower": "LOW",
            "earlyPressure": "LOW",
            "lanePriority": "MEDIUM",
            "midPower": "MEDIUM"             # Needs 2-3 items for full teamfight presence
        },
        "senna": {
            "earlyPower": "LOW",             # Low base attack speed and durability
            "earlyPressure": "HIGH",         # 600 range + Q poke through minions
            "lanePriority": "MEDIUM"
        },
        "quinn": {
            "earlyPower": "HIGH",
            "earlyPressure": "VERY_HIGH",    # Harrier + Vault denies melee top laners
            "lanePriority": "HIGH",          # Adjusted from VERY_HIGH because waveclear is low
            "midPower": "MEDIUM"             # Side-lane assassin, but 5v5 mid game front-to-back is poor
        },

        # Enchanters: earlyPressure vs earlyPower
        "sona": {
            "earlyPower": "LOW",             # Lowest base health in the game, dies to any all-in
            "earlyPressure": "HIGH",         # Q poke + power chord harass
            "lanePriority": "LOW"
        },
        "soraka": {
            "earlyPower": "LOW",
            "earlyPressure": "HIGH",         # Starcall Q spam + rejuvenation
            "lanePriority": "LOW"
        },
        "lulu": {
            "earlyPower": "LOW",
            "earlyPressure": "HIGH",         # Pix autoattacks + E poke
            "lanePriority": "MEDIUM"
        },
        "nami": {
            "earlyPower": "LOW",
            "earlyPressure": "HIGH",         # W bounce trades
            "lanePriority": "MEDIUM"
        },
        "janna": {
            "earlyPower": "LOW",
            "earlyPressure": "MEDIUM",
            "lanePriority": "LOW"
        },
        "karma": {
            "earlyPower": "HIGH",
            "earlyPressure": "VERY_HIGH",    # Mantra Q level 1
            "lanePriority": "VERY_HIGH",
            "midPower": "MEDIUM"             # AP ratios fall off in mid game, transitions into shield bot
        },
        "yuumi": {
            "earlyPower": "LOW",
            "earlyPressure": "LOW",
            "lanePriority": "LOW"
        },

        # Juggernauts & Bruisers (allIn and midPower de-inflation)
        "illaoi": {
            "allIn": "MEDIUM",               # Has NO gap close and NO hard CC. Cannot force all-in; enemies can walk away
            "earlyPower": "LOW",             # Pre-6 and pre-E is very weak
            "earlyPressure": "HIGH",         # Pulls souls once E is available
            "lanePriority": "HIGH",
            "midPower": "VERY_HIGH"          # Peak in 1v2 side lane skirmishes around objectives
        },
        "yorick": {
            "allIn": "MEDIUM",               # Conditional on 4 graves + Maiden + hitting E skillshot
            "earlyPower": "LOW",
            "earlyPressure": "MEDIUM",
            "lanePriority": "HIGH"
        },
        "darius": {
            "earlyPower": "VERY_HIGH",       # 5-stack Noxian Might wins almost all level 1-2 trades
            "earlyPressure": "HIGH",         # Threat zones enemies, but kiteable
            "lanePriority": "HIGH",
            "allIn": "VERY_HIGH",
            "scaling": "MEDIUM",
            "latePower": "MEDIUM"            # Kiteable in 6-item 5v5 teamfights
        },
        "nasus": {
            "effectiveRange": "MELEE",
            "earlyPower": "LOW",
            "earlyPressure": "LOW",
            "lanePriority": "LOW",
            "allIn": "LOW",
            "midPower": "HIGH",              # Sheen + 200 stacks + R at level 9 is a massive 1v1 spike
            "scaling": "VERY_HIGH",
            "latePower": "HIGH"              # In late game 5v5, gets kited and melted by Lord Dominik's/BORK
        },
        "sion": {
            "earlyPower": "MEDIUM",
            "earlyPressure": "MEDIUM",
            "lanePriority": "HIGH",
            "scaling": "VERY_HIGH",
            "latePower": "HIGH"              # Infinite HP stacks, but % HP items mitigate late power
        },
        "renekton": {
            "earlyPower": "VERY_HIGH",
            "earlyPressure": "VERY_HIGH",
            "lanePriority": "VERY_HIGH",
            "allIn": "VERY_HIGH",
            "midPower": "HIGH",              # 1-2 items Shojin/Sundered peak at level 9-11
            "scaling": "LOW",
            "latePower": "LOW"
        },
        "sett": {
            "earlyPower": "VERY_HIGH",
            "earlyPressure": "HIGH",
            "lanePriority": "HIGH",
            "allIn": "HIGH"
        },

        # Mid Power Decompressions (Elise, Lee Sin, Shaco, Rek'Sai, etc.)
        "leesin": {
            "earlyPower": "VERY_HIGH",
            "earlyPressure": "VERY_HIGH",
            "lanePriority": "HIGH",
            "midPower": "MEDIUM",            # 5v5 teamfights at 20 mins are difficult unless finding an Insec kick
            "scaling": "LOW",
            "latePower": "LOW"
        },
        "reksai": {
            "earlyPower": "VERY_HIGH",
            "earlyPressure": "HIGH",
            "lanePriority": "HIGH",
            "midPower": "LOW",               # Falls off heavily in mid-game 5v5 teamfights
            "allIn": "VERY_HIGH"
        },
        "shaco": {
            "earlyPower": "HIGH",
            "earlyPressure": "HIGH",
            "lanePriority": "MEDIUM",
            "midPower": "LOW"                # Very difficult to contribute in grouped mid-game 5v5
        },
        "talon": {
            "earlyPower": "VERY_HIGH",
            "earlyPressure": "HIGH",
            "lanePriority": "HIGH",
            "midPower": "MEDIUM"             # Mid-game front-to-back teamfights are tough against defensive items
        },
        "xinzhao": {
            "earlyPower": "VERY_HIGH",
            "earlyPressure": "HIGH",
            "lanePriority": "HIGH",
            "midPower": "MEDIUM",            # Single-target engage, kiteable post-R in mid game
            "scaling": "LOW",
            "latePower": "LOW"
        },
        "nunu": {
            "earlyPower": "HIGH",
            "earlyPressure": "HIGH",
            "lanePriority": "HIGH",
            "midPower": "MEDIUM"             # Snowball ganks peak early; in mid game becomes objective/CC tank
        },

        # Artillery / Poke corrections
        "shyvana": {
            "poke": "LOW",                   # In lane phase levels 1-5, human form E is a basic single skillshot
            "earlyPower": "MEDIUM",
            "earlyPressure": "LOW",
            "lanePriority": "MEDIUM",
            "allIn": "HIGH",
            "midPower": "HIGH"
        },
        "zoe": {
            "effectiveRange": "LONG",        # Paddle Star reach is long range, not extreme artillery like Xerath
            "allIn": "HIGH"                  # Bubble sleep burst
        },

        # Assassins and skirmishers
        "fizz": {
            "earlyPower": "LOW",             # Concedes wave levels 1-2
            "earlyPressure": "LOW",
            "lanePriority": "LOW",
            "allIn": "VERY_HIGH",
            "midPower": "VERY_HIGH"
        },
        "katarina": {
            "earlyPower": "LOW",             # Concedes early lane
            "earlyPressure": "LOW",
            "lanePriority": "LOW",
            "allIn": "HIGH",
            "midPower": "VERY_HIGH"
        },
        "zed": {
            "earlyPower": "MEDIUM",          # Levels 1-2 is Q farming
            "earlyPressure": "HIGH",         # W-E-Q shadow combo chunks at level 3
            "lanePriority": "HIGH",
            "allIn": "VERY_HIGH",
            "midPower": "VERY_HIGH"
        },
        "leblanc": {
            "earlyPower": "HIGH",
            "earlyPressure": "VERY_HIGH",
            "lanePriority": "MEDIUM",        # Low waveclear; spending W on wave leaves her vulnerable
            "midPower": "VERY_HIGH"
        },
        "sylas": {
            "earlyPower": "MEDIUM",
            "earlyPressure": "MEDIUM",
            "lanePriority": "MEDIUM",
            "midPower": "VERY_HIGH"
        },
        "ekko": {
            "earlyPower": "MEDIUM",
            "earlyPressure": "MEDIUM",
            "lanePriority": "HIGH",
            "midPower": "VERY_HIGH"
        },
        "diana": {
            "earlyPower": "MEDIUM",
            "earlyPressure": "MEDIUM",
            "lanePriority": "HIGH",
            "allIn": "VERY_HIGH",
            "midPower": "VERY_HIGH"
        },
        "nilah": {
            "earlyPower": "LOW",             # Concedes pre-6
            "earlyPressure": "LOW",
            "lanePriority": "LOW",
            "allIn": "HIGH",
            "midPower": "HIGH"
        },
        "samira": {
            "earlyPower": "LOW",             # Weak level 1
            "earlyPressure": "LOW",
            "lanePriority": "LOW",
            "allIn": "VERY_HIGH",
            "midPower": "HIGH"
        },
        "malphite": {
            "effectiveRange": "MELEE",
            "earlyPower": "LOW",             # Pre-6 melee, high mana costs
            "earlyPressure": "MEDIUM",       # Q comet poke
            "lanePriority": "LOW",
            "allIn": "MEDIUM",
            "midPower": "VERY_HIGH"          # Level 6 and 11 Unstoppable Force R
        },
        "malzahar": {
            "earlyPower": "LOW",
            "earlyPressure": "LOW",
            "waveclear": "MEDIUM",           # Pre-Lost Chapter waveclear is moderate
            "lanePriority": "MEDIUM",
            "midPower": "HIGH"
        },
        "annie": {
            "earlyPower": "MEDIUM",
            "earlyPressure": "HIGH",         # Stun zoning
            "allIn": "HIGH"
        },
        "hwei": {
            "earlyPower": "MEDIUM",
            "earlyPressure": "HIGH",
            "lanePriority": "HIGH"
        }
    }

    # Apply calibrations
    applied_count = 0
    dim_change_counts = {
        "earlyPressure": 0,
        "earlyPower": 0,
        "scaling": 0,
        "latePower": 0,
        "midPower": 0,
        "lanePriority": 0,
        "effectiveRange": 0,
        "allIn": 0,
        "waveclear": 0,
        "poke": 0
    }

    modified_profiles = {}
    for cid, prof in all_defs.items():
        key = cid.lower()
        new_prof = dict(prof)
        if key in CALIBRATIONS:
            overrides = CALIBRATIONS[key]
            changed = False
            for dim, val in overrides.items():
                if new_prof.get(dim) != val:
                    dim_change_counts[dim] = dim_change_counts.get(dim, 0) + 1
                    new_prof[dim] = val
                    changed = True
            if changed:
                applied_count += 1
        modified_profiles[key] = new_prof

    print(f"Applied calibrations to {applied_count} champions.")
    print("Dimension change counts:")
    for dim, count in dim_change_counts.items():
        print(f"  {dim:20}: {count}")

    # Now split back into Part 1, Part 2, Part 3 according to original keys
    part1_keys = set(k.lower() for k in LANE_DEFS_PART1.keys())
    part2_keys = set(k.lower() for k in LANE_DEFS_PART2.keys())
    part3_keys = set(k.lower() for k in LANE_DEFS_PART3.keys())

    new_part1 = {k: modified_profiles[k.lower()] for k in LANE_DEFS_PART1.keys()}
    new_part2 = {k: modified_profiles[k.lower()] for k in LANE_DEFS_PART2.keys()}
    new_part3 = {k: modified_profiles[k.lower()] for k in LANE_DEFS_PART3.keys()}

    # Write out files cleanly
    def write_py_file(filename, var_name, data):
        with open(filename, 'w') as f:
            f.write("# Strategic Lane Profiles - Calibrated\n")
            f.write(f"{var_name} = {{\n")
            for cid, p in data.items():
                f.write(f'    "{cid}": {{\n')
                f.write(f'        "championId": "{p["championId"]}",\n')
                f.write(f'        "waveclear": "{p["waveclear"]}",\n')
                f.write(f'        "earlyPressure": "{p["earlyPressure"]}",\n')
                f.write(f'        "laneSustain": "{p["laneSustain"]}",\n')
                f.write(f'        "poke": "{p["poke"]}",\n')
                f.write(f'        "allIn": "{p["allIn"]}",\n')
                f.write(f'        "lanePriority": "{p["lanePriority"]}",\n')
                f.write(f'        "scaling": "{p["scaling"]}",\n')
                f.write(f'        "earlyPower": "{p["earlyPower"]}",\n')
                f.write(f'        "midPower": "{p["midPower"]}",\n')
                f.write(f'        "latePower": "{p["latePower"]}",\n')
                f.write(f'        "effectiveRange": "{p["effectiveRange"]}",\n')
                f.write(f'        "resourceDependence": "{p["resourceDependence"]}",\n')
                f.write(f'        "cooldownDependence": "{p["cooldownDependence"]}",\n')
                f.write(f'        "laneNeutralization": "{p["laneNeutralization"]}",\n')
                f.write(f'        "sideLanePressure": "{p["sideLanePressure"]}"\n')
                f.write("    },\n")
            f.write("}\n")

    write_py_file('scripts/lane_defs_part1.py', 'LANE_DEFS_PART1', new_part1)
    write_py_file('scripts/lane_defs_part2.py', 'LANE_DEFS_PART2', new_part2)
    write_py_file('scripts/lane_defs_part3.py', 'LANE_DEFS_PART3', new_part3)
    print("Updated scripts/lane_defs_part1.py, part2.py, part3.py.")

if __name__ == '__main__':
    recalibrate_all()
