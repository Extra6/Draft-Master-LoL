import json
import re

# 1. Read existing registry from src/utils/championLaneProfiles.ts
with open('src/utils/championLaneProfiles.ts') as f:
    text = f.read()

start = text.find('LANE_PROFILES_REGISTRY: Record<string, ChampionLaneProfile> = ') + len('LANE_PROFILES_REGISTRY: Record<string, ChampionLaneProfile> = ')
end = text.find(';\n\n/**\n * Normalizes a champion ID')
registry = json.loads(text[start:end])

with open('src/utils/officialChampionsData.ts') as f:
    otext = f.read()
official_ids = list(dict.fromkeys(re.findall(r'\"id\": \"([A-Za-z0-9]+)\"', otext)))

print(f"Loaded {len(registry)} profiles for {len(official_ids)} official champions.")

# Define systematic calibrations for champions
# Every override has a verified mechanical reason.
CALIBRATIONS = {
    # === HOOK / MELEE SUPPORTS (Waveclear LOW -> LanePriority LOW, effectiveRange grounded in MELEE) ===
    "blitzcrank": {
        "effectiveRange": "MELEE",
        "waveclear": "LOW",
        "earlyPower": "MEDIUM",
        "earlyPressure": "VERY_HIGH",
        "lanePriority": "LOW",
        "midPower": "LOW",
        "allIn": "HIGH"
    },
    "leona": {
        "effectiveRange": "MELEE",
        "waveclear": "LOW",
        "earlyPower": "MEDIUM",
        "earlyPressure": "HIGH",
        "lanePriority": "LOW",
        "midPower": "MEDIUM",
        "allIn": "VERY_HIGH"
    },
    "pyke": {
        "effectiveRange": "MELEE",
        "waveclear": "LOW",
        "earlyPower": "MEDIUM",
        "earlyPressure": "HIGH",
        "lanePriority": "LOW",
        "midPower": "MEDIUM",
        "allIn": "HIGH"
    },
    "alistar": {
        "effectiveRange": "MELEE",
        "waveclear": "LOW",
        "earlyPower": "MEDIUM",
        "earlyPressure": "MEDIUM",
        "lanePriority": "LOW",
        "midPower": "MEDIUM",
        "allIn": "HIGH"
    },
    "braum": {
        "effectiveRange": "MELEE",
        "waveclear": "LOW",
        "earlyPower": "MEDIUM",
        "earlyPressure": "LOW",
        "lanePriority": "LOW",
        "midPower": "MEDIUM",
        "allIn": "MEDIUM"
    },
    "taric": {
        "effectiveRange": "MELEE",
        "waveclear": "LOW",
        "earlyPower": "MEDIUM",
        "earlyPressure": "LOW",
        "lanePriority": "LOW",
        "midPower": "MEDIUM"
    },
    "rakan": {
        "effectiveRange": "SHORT",       # 300 range whip attack
        "waveclear": "LOW",
        "earlyPower": "LOW",
        "earlyPressure": "LOW",
        "lanePriority": "LOW",
        "midPower": "HIGH",
        "allIn": "HIGH"
    },
    "rell": {
        "effectiveRange": "MELEE",
        "waveclear": "LOW",
        "earlyPower": "LOW",
        "earlyPressure": "LOW",
        "lanePriority": "LOW",
        "midPower": "HIGH",
        "allIn": "VERY_HIGH"
    },
    "nautilus": {
        "effectiveRange": "MELEE",
        "waveclear": "MEDIUM",
        "earlyPower": "MEDIUM",
        "earlyPressure": "HIGH",
        "lanePriority": "MEDIUM",
        "midPower": "HIGH",
        "allIn": "VERY_HIGH"
    },
    "thresh": {
        "effectiveRange": "MEDIUM",      # 450 range basic attack
        "waveclear": "LOW",
        "earlyPower": "MEDIUM",
        "earlyPressure": "HIGH",
        "lanePriority": "MEDIUM",
        "midPower": "HIGH",
        "allIn": "HIGH"
    },

    # === ENCHANTERS (earlyPressure vs earlyPower: poke/zoning vs squishy durability) ===
    "sona": {
        "earlyPower": "LOW",
        "earlyPressure": "HIGH",
        "lanePriority": "LOW",
        "midPower": "HIGH",
        "scaling": "VERY_HIGH",
        "latePower": "VERY_HIGH"
    },
    "soraka": {
        "earlyPower": "LOW",
        "earlyPressure": "HIGH",
        "lanePriority": "LOW",
        "midPower": "HIGH"
    },
    "lulu": {
        "earlyPower": "LOW",
        "earlyPressure": "HIGH",
        "lanePriority": "MEDIUM",
        "midPower": "HIGH"
    },
    "nami": {
        "earlyPower": "LOW",
        "earlyPressure": "HIGH",
        "lanePriority": "MEDIUM",
        "midPower": "HIGH"
    },
    "janna": {
        "earlyPower": "LOW",
        "earlyPressure": "MEDIUM",
        "lanePriority": "LOW",
        "midPower": "HIGH"
    },
    "milio": {
        "earlyPower": "LOW",
        "earlyPressure": "MEDIUM",
        "lanePriority": "LOW",
        "midPower": "HIGH"
    },
    "renata": {
        "earlyPower": "LOW",
        "earlyPressure": "MEDIUM",
        "lanePriority": "LOW",
        "midPower": "HIGH"
    },
    "yuumi": {
        "earlyPower": "LOW",
        "earlyPressure": "LOW",
        "lanePriority": "LOW",
        "midPower": "HIGH",
        "scaling": "VERY_HIGH",
        "latePower": "VERY_HIGH"
    },
    "karma": {
        "earlyPower": "HIGH",
        "earlyPressure": "VERY_HIGH",
        "lanePriority": "VERY_HIGH",
        "midPower": "MEDIUM",            # AP damage drops off; transitions to shield bot
        "scaling": "LOW",
        "latePower": "LOW"
    },

    # === LOW-WAVECLEAR / MELEE TOP LANERS ===
    "warwick": {
        "effectiveRange": "MELEE",
        "waveclear": "LOW",
        "earlyPower": "VERY_HIGH",
        "earlyPressure": "MEDIUM",
        "lanePriority": "LOW",
        "midPower": "LOW",
        "scaling": "LOW",
        "latePower": "LOW"
    },
    "trundle": {
        "effectiveRange": "MELEE",
        "waveclear": "LOW",
        "earlyPower": "VERY_HIGH",
        "earlyPressure": "MEDIUM",
        "lanePriority": "LOW",
        "midPower": "MEDIUM",
        "scaling": "HIGH",
        "latePower": "HIGH"
    },
    "shen": {
        "effectiveRange": "MELEE",
        "waveclear": "LOW",
        "earlyPower": "HIGH",
        "earlyPressure": "HIGH",
        "lanePriority": "LOW",
        "midPower": "HIGH"
    },
    "fiora": {
        "effectiveRange": "MELEE",
        "waveclear": "LOW",
        "earlyPower": "HIGH",
        "earlyPressure": "HIGH",
        "lanePriority": "MEDIUM",
        "midPower": "HIGH",
        "scaling": "VERY_HIGH",
        "latePower": "VERY_HIGH"
    },
    "camille": {
        "effectiveRange": "MELEE",
        "waveclear": "LOW",
        "earlyPower": "MEDIUM",
        "earlyPressure": "MEDIUM",
        "lanePriority": "LOW",
        "midPower": "HIGH",
        "scaling": "VERY_HIGH",
        "latePower": "VERY_HIGH"
    },
    "nasus": {
        "effectiveRange": "MELEE",
        "waveclear": "LOW",
        "earlyPower": "LOW",
        "earlyPressure": "LOW",
        "lanePriority": "LOW",
        "allIn": "LOW",
        "midPower": "HIGH",
        "scaling": "VERY_HIGH",
        "latePower": "HIGH"
    },
    "sion": {
        "effectiveRange": "MELEE",
        "earlyPower": "MEDIUM",
        "earlyPressure": "MEDIUM",
        "lanePriority": "HIGH",
        "scaling": "VERY_HIGH",
        "latePower": "HIGH"
    },
    "dr_mundo": {
        "effectiveRange": "MELEE",
        "earlyPower": "LOW",
        "earlyPressure": "LOW",
        "lanePriority": "LOW",
        "midPower": "HIGH"
    },
    "drmundo": {
        "effectiveRange": "MELEE",
        "earlyPower": "LOW",
        "earlyPressure": "LOW",
        "lanePriority": "LOW",
        "midPower": "HIGH"
    },
    "chogath": {
        "effectiveRange": "MELEE",
        "earlyPower": "MEDIUM",
        "earlyPressure": "MEDIUM",
        "lanePriority": "MEDIUM",
        "midPower": "HIGH"
    },
    "malphite": {
        "effectiveRange": "MELEE",
        "earlyPower": "LOW",
        "earlyPressure": "MEDIUM",
        "lanePriority": "LOW",
        "allIn": "MEDIUM",
        "midPower": "VERY_HIGH"
    },
    "singed": {
        "effectiveRange": "MELEE",
        "earlyPower": "MEDIUM",
        "earlyPressure": "MEDIUM",
        "lanePriority": "HIGH",
        "midPower": "HIGH"
    },
    "poppy": {
        "effectiveRange": "MELEE",
        "earlyPower": "HIGH",
        "earlyPressure": "HIGH",
        "lanePriority": "HIGH",
        "midPower": "HIGH"
    },
    "ksante": {
        "effectiveRange": "MELEE",
        "earlyPower": "MEDIUM",
        "earlyPressure": "MEDIUM",
        "lanePriority": "MEDIUM",
        "midPower": "HIGH"
    },

    # === JUGGERNAUTS / DIVERS ALL-IN AND SCALING ===
    "illaoi": {
        "allIn": "MEDIUM",
        "earlyPower": "LOW",
        "earlyPressure": "HIGH",
        "lanePriority": "HIGH",
        "midPower": "VERY_HIGH"
    },
    "yorick": {
        "allIn": "MEDIUM",
        "earlyPower": "LOW",
        "earlyPressure": "MEDIUM",
        "lanePriority": "HIGH",
        "midPower": "HIGH"
    },
    "darius": {
        "earlyPower": "VERY_HIGH",
        "earlyPressure": "HIGH",
        "lanePriority": "HIGH",
        "allIn": "VERY_HIGH",
        "midPower": "HIGH",
        "scaling": "MEDIUM",
        "latePower": "MEDIUM"
    },
    "renekton": {
        "earlyPower": "VERY_HIGH",
        "earlyPressure": "VERY_HIGH",
        "lanePriority": "VERY_HIGH",
        "allIn": "VERY_HIGH",
        "midPower": "HIGH",
        "scaling": "LOW",
        "latePower": "LOW"
    },
    "sett": {
        "earlyPower": "VERY_HIGH",
        "earlyPressure": "HIGH",
        "lanePriority": "HIGH",
        "allIn": "HIGH",
        "midPower": "HIGH"
    },
    "olaf": {
        "earlyPower": "VERY_HIGH",
        "earlyPressure": "VERY_HIGH",
        "lanePriority": "HIGH",
        "allIn": "VERY_HIGH",
        "midPower": "HIGH",
        "scaling": "LOW",
        "latePower": "LOW"
    },
    "garen": {
        "effectiveRange": "MELEE",
        "earlyPower": "MEDIUM",
        "earlyPressure": "MEDIUM",
        "lanePriority": "HIGH",
        "midPower": "HIGH"
    },
    "mordekaiser": {
        "effectiveRange": "MELEE",
        "earlyPower": "MEDIUM",
        "earlyPressure": "MEDIUM",
        "lanePriority": "HIGH",
        "midPower": "HIGH"
    },
    "aatrox": {
        "effectiveRange": "MELEE",
        "earlyPower": "HIGH",
        "earlyPressure": "HIGH",
        "lanePriority": "HIGH",
        "midPower": "VERY_HIGH"
    },

    # === HYBRID / TRANSFORM / FORM SWITCHERS ===
    "jayce": {
        "effectiveRange": "LONG",
        "waveclear": "MEDIUM",
        "earlyPower": "HIGH",
        "earlyPressure": "VERY_HIGH",
        "lanePriority": "HIGH",
        "allIn": "MEDIUM",
        "midPower": "HIGH",
        "scaling": "LOW",
        "latePower": "LOW"
    },
    "gangplank": {
        "effectiveRange": "MELEE",
        "waveclear": "HIGH",
        "earlyPower": "MEDIUM",
        "earlyPressure": "HIGH",
        "lanePriority": "MEDIUM",
        "midPower": "HIGH",
        "scaling": "VERY_HIGH",
        "latePower": "VERY_HIGH"
    },
    "gragas": {
        "effectiveRange": "MELEE",
        "waveclear": "MEDIUM",
        "earlyPower": "MEDIUM",
        "earlyPressure": "MEDIUM",
        "lanePriority": "MEDIUM",
        "midPower": "HIGH"
    },
    "gnar": {
        "effectiveRange": "MEDIUM",
        "earlyPower": "MEDIUM",
        "earlyPressure": "HIGH",
        "lanePriority": "HIGH",
        "midPower": "HIGH"
    },
    "elise": {
        "effectiveRange": "MEDIUM",
        "earlyPower": "VERY_HIGH",
        "earlyPressure": "VERY_HIGH",
        "lanePriority": "HIGH",
        "midPower": "LOW",
        "scaling": "LOW",
        "latePower": "LOW"
    },
    "nidalee": {
        "effectiveRange": "MEDIUM",
        "earlyPower": "HIGH",
        "earlyPressure": "HIGH",
        "midPower": "LOW",
        "scaling": "LOW",
        "latePower": "LOW"
    },
    "pantheon": {
        "effectiveRange": "MELEE",
        "earlyPower": "VERY_HIGH",
        "earlyPressure": "VERY_HIGH",
        "lanePriority": "HIGH",
        "midPower": "MEDIUM",
        "scaling": "LOW",
        "latePower": "LOW"
    },
    "naafiri": {
        "effectiveRange": "MELEE",
        "earlyPower": "HIGH",
        "earlyPressure": "HIGH",
        "midPower": "HIGH"
    },
    "akali": {
        "effectiveRange": "MELEE",
        "earlyPower": "LOW",
        "earlyPressure": "MEDIUM",
        "lanePriority": "LOW",
        "allIn": "HIGH",
        "midPower": "VERY_HIGH"
    },

    # === SCALING MAGES & MID-POWER RECALIBRATION ===
    "aurelionsol": {
        "waveclear": "LOW",
        "earlyPower": "LOW",
        "earlyPressure": "LOW",
        "lanePriority": "LOW",
        "midPower": "MEDIUM",
        "scaling": "VERY_HIGH",
        "latePower": "VERY_HIGH"
    },
    "veigar": {
        "waveclear": "LOW",
        "earlyPower": "LOW",
        "earlyPressure": "LOW",
        "lanePriority": "LOW",
        "allIn": "LOW",
        "midPower": "HIGH",
        "scaling": "VERY_HIGH",
        "latePower": "HIGH"
    },
    "anivia": {
        "waveclear": "HIGH",
        "earlyPower": "LOW",
        "earlyPressure": "LOW",
        "lanePriority": "MEDIUM",
        "midPower": "HIGH"
    },
    "viktor": {
        "waveclear": "HIGH",
        "earlyPower": "MEDIUM",
        "earlyPressure": "HIGH",
        "lanePriority": "HIGH",
        "midPower": "HIGH"
    },
    "azir": {
        "earlyPower": "LOW",
        "earlyPressure": "HIGH",
        "lanePriority": "HIGH",
        "midPower": "HIGH",
        "scaling": "VERY_HIGH",
        "latePower": "VERY_HIGH"
    },
    "kayle": {
        "effectiveRange": "MELEE",
        "waveclear": "LOW",
        "earlyPower": "LOW",
        "earlyPressure": "LOW",
        "lanePriority": "LOW",
        "allIn": "LOW",
        "midPower": "HIGH",
        "scaling": "VERY_HIGH",
        "latePower": "VERY_HIGH"
    },
    "smolder": {
        "effectiveRange": "MEDIUM",
        "earlyPower": "LOW",
        "earlyPressure": "LOW",
        "lanePriority": "LOW",
        "allIn": "LOW",
        "midPower": "MEDIUM",
        "scaling": "VERY_HIGH",
        "latePower": "VERY_HIGH"
    },
    "kassadin": {
        "earlyPower": "LOW",
        "earlyPressure": "LOW",
        "lanePriority": "LOW",
        "allIn": "LOW",
        "midPower": "MEDIUM",
        "scaling": "VERY_HIGH",
        "latePower": "VERY_HIGH"
    },
    "vladimir": {
        "earlyPower": "LOW",
        "earlyPressure": "LOW",
        "lanePriority": "LOW",
        "allIn": "LOW",
        "midPower": "MEDIUM",
        "scaling": "VERY_HIGH",
        "latePower": "VERY_HIGH"
    },
    "cassiopeia": {
        "earlyPower": "LOW",
        "earlyPressure": "MEDIUM",
        "lanePriority": "MEDIUM",
        "midPower": "HIGH",
        "scaling": "HIGH",
        "latePower": "VERY_HIGH"
    },
    "ryze": {
        "earlyPower": "LOW",
        "earlyPressure": "MEDIUM",
        "lanePriority": "HIGH",
        "midPower": "HIGH",
        "scaling": "HIGH",
        "latePower": "VERY_HIGH"
    },
    "karthus": {
        "earlyPower": "LOW",
        "earlyPressure": "MEDIUM",
        "lanePriority": "HIGH",
        "midPower": "HIGH",
        "scaling": "VERY_HIGH",
        "latePower": "VERY_HIGH"
    },
    "orianna": {
        "earlyPower": "MEDIUM",
        "earlyPressure": "HIGH",
        "lanePriority": "HIGH",
        "allIn": "MEDIUM",
        "midPower": "HIGH"
    },
    "syndra": {
        "earlyPower": "MEDIUM",
        "earlyPressure": "HIGH",
        "lanePriority": "HIGH",
        "midPower": "HIGH"
    },
    "hwei": {
        "earlyPower": "MEDIUM",
        "earlyPressure": "HIGH",
        "lanePriority": "HIGH",
        "midPower": "HIGH"
    },
    "annie": {
        "earlyPower": "MEDIUM",
        "earlyPressure": "HIGH",
        "lanePriority": "HIGH",
        "allIn": "HIGH",
        "midPower": "HIGH"
    },
    "malzahar": {
        "earlyPower": "LOW",
        "earlyPressure": "LOW",
        "waveclear": "MEDIUM",
        "lanePriority": "MEDIUM",
        "midPower": "HIGH"
    },

    # === MARKSMEN & BOT CARRIES ===
    "caitlyn": {
        "effectiveRange": "LONG",
        "earlyPower": "MEDIUM",
        "earlyPressure": "VERY_HIGH",
        "lanePriority": "VERY_HIGH",
        "allIn": "MEDIUM",
        "midPower": "MEDIUM",
        "scaling": "MEDIUM",
        "latePower": "HIGH"
    },
    "ashe": {
        "effectiveRange": "LONG",
        "earlyPower": "MEDIUM",
        "earlyPressure": "VERY_HIGH",
        "lanePriority": "HIGH",
        "allIn": "MEDIUM",
        "midPower": "HIGH"
    },
    "draven": {
        "earlyPower": "VERY_HIGH",
        "earlyPressure": "VERY_HIGH",
        "lanePriority": "VERY_HIGH",
        "allIn": "VERY_HIGH",
        "midPower": "MEDIUM",
        "scaling": "LOW",
        "latePower": "LOW"
    },
    "kalista": {
        "earlyPower": "VERY_HIGH",
        "earlyPressure": "VERY_HIGH",
        "lanePriority": "VERY_HIGH",
        "allIn": "HIGH",
        "midPower": "MEDIUM",
        "scaling": "LOW",
        "latePower": "LOW"
    },
    "vayne": {
        "effectiveRange": "MEDIUM",
        "earlyPower": "LOW",
        "earlyPressure": "LOW",
        "lanePriority": "LOW",
        "allIn": "LOW",
        "midPower": "HIGH",
        "scaling": "VERY_HIGH",
        "latePower": "VERY_HIGH"
    },
    "kogmaw": {
        "effectiveRange": "LONG",
        "earlyPower": "LOW",
        "earlyPressure": "LOW",
        "lanePriority": "LOW",
        "allIn": "LOW",
        "midPower": "MEDIUM",
        "scaling": "VERY_HIGH",
        "latePower": "VERY_HIGH"
    },
    "aphelios": {
        "effectiveRange": "LONG",
        "earlyPower": "LOW",
        "earlyPressure": "LOW",
        "lanePriority": "MEDIUM",
        "allIn": "MEDIUM",
        "midPower": "MEDIUM",
        "scaling": "VERY_HIGH",
        "latePower": "VERY_HIGH"
    },
    "senna": {
        "effectiveRange": "LONG",
        "earlyPower": "LOW",
        "earlyPressure": "HIGH",
        "lanePriority": "MEDIUM",
        "midPower": "HIGH",
        "scaling": "VERY_HIGH",
        "latePower": "VERY_HIGH"
    },
    "quinn": {
        "effectiveRange": "MEDIUM",
        "earlyPower": "HIGH",
        "earlyPressure": "VERY_HIGH",
        "lanePriority": "HIGH",
        "midPower": "MEDIUM",
        "scaling": "LOW",
        "latePower": "LOW"
    },
    "lucian": {
        "effectiveRange": "SHORT",
        "earlyPower": "VERY_HIGH",
        "earlyPressure": "VERY_HIGH",
        "lanePriority": "VERY_HIGH",
        "allIn": "HIGH",
        "midPower": "HIGH"
    },
    "missfortune": {
        "effectiveRange": "MEDIUM",
        "earlyPower": "HIGH",
        "earlyPressure": "VERY_HIGH",
        "lanePriority": "VERY_HIGH",
        "allIn": "HIGH",
        "midPower": "HIGH"
    },
    "tristana": {
        "effectiveRange": "MEDIUM",
        "earlyPower": "HIGH",
        "earlyPressure": "HIGH",
        "lanePriority": "VERY_HIGH",
        "allIn": "VERY_HIGH",
        "midPower": "HIGH"
    },
    "jinx": {
        "effectiveRange": "LONG",
        "earlyPower": "LOW",
        "earlyPressure": "MEDIUM",
        "lanePriority": "HIGH",
        "midPower": "HIGH",
        "scaling": "VERY_HIGH",
        "latePower": "VERY_HIGH"
    },
    "sivir": {
        "effectiveRange": "MEDIUM",
        "earlyPower": "LOW",
        "earlyPressure": "MEDIUM",
        "lanePriority": "VERY_HIGH",
        "midPower": "HIGH",
        "scaling": "HIGH",
        "latePower": "HIGH"
    },
    "ezreal": {
        "effectiveRange": "LONG",
        "earlyPower": "MEDIUM",
        "earlyPressure": "HIGH",
        "lanePriority": "MEDIUM",
        "allIn": "MEDIUM",
        "midPower": "HIGH"
    },
    "varus": {
        "effectiveRange": "LONG",
        "earlyPower": "HIGH",
        "earlyPressure": "VERY_HIGH",
        "lanePriority": "VERY_HIGH",
        "midPower": "HIGH"
    },
    "jhin": {
        "effectiveRange": "LONG",
        "earlyPower": "MEDIUM",
        "earlyPressure": "HIGH",
        "lanePriority": "HIGH",
        "midPower": "HIGH"
    },
    "samira": {
        "effectiveRange": "SHORT",
        "earlyPower": "LOW",
        "earlyPressure": "LOW",
        "lanePriority": "LOW",
        "allIn": "VERY_HIGH",
        "midPower": "HIGH"
    },
    "nilah": {
        "effectiveRange": "SHORT",
        "earlyPower": "LOW",
        "earlyPressure": "LOW",
        "lanePriority": "LOW",
        "allIn": "HIGH",
        "midPower": "HIGH"
    },
    "zeri": {
        "effectiveRange": "MEDIUM",
        "earlyPower": "LOW",
        "earlyPressure": "LOW",
        "lanePriority": "MEDIUM",
        "midPower": "HIGH",
        "scaling": "VERY_HIGH",
        "latePower": "VERY_HIGH"
    },

    # === ASSASSINS & SKIRMISHERS (Mid-Game Fall-off & Early Powers) ===
    "leesin": {
        "earlyPower": "VERY_HIGH",
        "earlyPressure": "VERY_HIGH",
        "lanePriority": "HIGH",
        "midPower": "MEDIUM",
        "scaling": "LOW",
        "latePower": "LOW"
    },
    "reksai": {
        "earlyPower": "VERY_HIGH",
        "earlyPressure": "HIGH",
        "lanePriority": "HIGH",
        "midPower": "LOW",
        "scaling": "LOW",
        "latePower": "LOW"
    },
    "shaco": {
        "earlyPower": "HIGH",
        "earlyPressure": "HIGH",
        "lanePriority": "MEDIUM",
        "midPower": "LOW"
    },
    "talon": {
        "earlyPower": "VERY_HIGH",
        "earlyPressure": "HIGH",
        "lanePriority": "HIGH",
        "midPower": "MEDIUM",
        "scaling": "LOW",
        "latePower": "LOW"
    },
    "xinzhao": {
        "earlyPower": "VERY_HIGH",
        "earlyPressure": "HIGH",
        "lanePriority": "HIGH",
        "midPower": "MEDIUM",
        "scaling": "LOW",
        "latePower": "LOW"
    },
    "nunu": {
        "earlyPower": "HIGH",
        "earlyPressure": "HIGH",
        "lanePriority": "HIGH",
        "midPower": "MEDIUM",
        "scaling": "LOW",
        "latePower": "LOW"
    },
    "fizz": {
        "earlyPower": "LOW",
        "earlyPressure": "LOW",
        "lanePriority": "LOW",
        "allIn": "VERY_HIGH",
        "midPower": "VERY_HIGH"
    },
    "katarina": {
        "earlyPower": "LOW",
        "earlyPressure": "LOW",
        "lanePriority": "LOW",
        "allIn": "HIGH",
        "midPower": "VERY_HIGH"
    },
    "zed": {
        "earlyPower": "MEDIUM",
        "earlyPressure": "HIGH",
        "lanePriority": "HIGH",
        "allIn": "VERY_HIGH",
        "midPower": "VERY_HIGH"
    },
    "leblanc": {
        "earlyPower": "HIGH",
        "earlyPressure": "VERY_HIGH",
        "lanePriority": "MEDIUM",
        "midPower": "VERY_HIGH"
    },
    "qiyana": {
        "earlyPower": "LOW",
        "earlyPressure": "MEDIUM",
        "lanePriority": "MEDIUM",
        "allIn": "VERY_HIGH",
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
        "midPower": "VERY_HIGH"
    },
    "masteryi": {
        "earlyPower": "LOW",
        "earlyPressure": "LOW",
        "lanePriority": "LOW",
        "midPower": "HIGH",
        "scaling": "VERY_HIGH",
        "latePower": "VERY_HIGH"
    },

    # === ARTILLERY & POKE (effectiveRange & early wave grounding) ===
    "shyvana": {
        "poke": "LOW",
        "earlyPower": "MEDIUM",
        "earlyPressure": "LOW",
        "lanePriority": "MEDIUM",
        "allIn": "HIGH",
        "midPower": "HIGH"
    },
    "zoe": {
        "effectiveRange": "LONG",
        "allIn": "HIGH"
    },
    "velkoz": {
        "effectiveRange": "EXTREME",
        "earlyPower": "MEDIUM",
        "earlyPressure": "HIGH",
        "lanePriority": "HIGH",
        "midPower": "HIGH"
    },
    "xerath": {
        "effectiveRange": "EXTREME",
        "earlyPower": "MEDIUM",
        "earlyPressure": "HIGH",
        "lanePriority": "HIGH",
        "midPower": "HIGH"
    },
    "ziggs": {
        "effectiveRange": "EXTREME",
        "earlyPower": "MEDIUM",
        "earlyPressure": "HIGH",
        "lanePriority": "VERY_HIGH",
        "midPower": "HIGH"
    },
    "heimerdinger": {
        "earlyPower": "HIGH",
        "earlyPressure": "VERY_HIGH",
        "lanePriority": "VERY_HIGH",
        "midPower": "MEDIUM"
    },
    "teemo": {
        "earlyPower": "MEDIUM",
        "earlyPressure": "VERY_HIGH",
        "lanePriority": "HIGH",
        "midPower": "HIGH"
    }
}

# Apply calibrations to the loaded registry
applied_champs = []
dim_changes = {}

for cid in official_ids:
    key = cid.lower()
    if key not in registry:
        print(f"Error: {key} not found in registry!")
        continue
    prof = registry[key]
    if key in CALIBRATIONS:
        overrides = CALIBRATIONS[key]
        champ_changed = False
        for d, new_val in overrides.items():
            old_val = prof.get(d)
            if old_val != new_val:
                dim_changes[d] = dim_changes.get(d, 0) + 1
                prof[d] = new_val
                champ_changed = True
        if champ_changed:
            applied_champs.append(cid)

print(f"Successfully recalibrated {len(applied_champs)} champions.")
print("Dimension adjustments count:")
for d, count in sorted(dim_changes.items(), key=lambda x: -x[1]):
    print(f"  {d:20}: {count} changes")

# Write out the full TypeScript file cleanly
ts_code = """/**
 * Strategic Lane and Wave Profiles for all 173 League of Legends Champions.
 * 
 * Factual, canonical competitive definitions based on Riot Data Dragon 16.18.1,
 * mechanical kit attributes, and strategic lane phase interaction patterns.
 * 
 * This file serves as the Strategic Lane Profile layer:
 * 173 champions -> Factual/Mechanical Profile -> Strategic Lane Profile -> Analysis
 */

export type LaneRating = 'NONE' | 'LOW' | 'MEDIUM' | 'HIGH' | 'VERY_HIGH';
export type EffectiveRangeTier = 'MELEE' | 'SHORT' | 'MEDIUM' | 'LONG' | 'EXTREME';
export type ProfileStatus = 'COMPLETE' | 'PARTIAL' | 'UNKNOWN';

export interface ChampionLaneProfile {
  championId: string;
  waveclear: LaneRating;
  earlyPressure: LaneRating;
  laneSustain: LaneRating;
  poke: LaneRating;
  allIn: LaneRating;
  lanePriority: LaneRating;
  scaling: LaneRating;
  earlyPower: LaneRating;
  midPower: LaneRating;
  latePower: LaneRating;
  effectiveRange: EffectiveRangeTier;
  resourceDependence: LaneRating;
  cooldownDependence: LaneRating;
  laneNeutralization: LaneRating;
  sideLanePressure: LaneRating;
  profileStatus: ProfileStatus;
  notes?: string;
}

/**
 * Registry of all 173 Champion Strategic Lane Profiles.
 * Keyed by normalized lowercase champion ID.
 */
export const LANE_PROFILES_REGISTRY: Record<string, ChampionLaneProfile> = """ + json.dumps(registry, indent=2) + """;

/**
 * Normalizes a champion ID to lowercase alphanumeric characters.
 */
function normalizeId(id: string): string {
  return id.toLowerCase().replace(/[^a-z0-9]/g, '');
}

/**
 * Retrieves the Strategic Lane Profile for a given champion.
 * Returns null if no champion is provided or if champion is not found.
 */
export function getChampionLaneProfile(champId?: string): ChampionLaneProfile | null {
  if (!champId) return null;
  const key = normalizeId(champId);
  return LANE_PROFILES_REGISTRY[key] || null;
}
"""

with open('src/utils/championLaneProfiles.ts', 'w') as f:
    f.write(ts_code)

print("Updated src/utils/championLaneProfiles.ts successfully!")
