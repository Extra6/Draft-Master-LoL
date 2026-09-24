import json
import re

with open('src/utils/championLaneProfiles.ts') as f:
    text = f.read()

start = text.find('LANE_PROFILES_REGISTRY: Record<string, ChampionLaneProfile> = ') + len('LANE_PROFILES_REGISTRY: Record<string, ChampionLaneProfile> = ')
end = text.find(';\n\n/**\n * Normalizes a champion ID')
registry = json.loads(text[start:end])

with open('src/utils/officialChampionsData.ts') as f:
    otext = f.read()
official_ids = list(dict.fromkeys(re.findall(r'\"id\": \"([A-Za-z0-9]+)\"', otext)))

# Group IDs into roughly 3 parts (A-L, M-S, S-Z) matching original sizes ~78, ~43, ~52
p1_ids = official_ids[:78]
p2_ids = official_ids[78:121]
p3_ids = official_ids[121:]

def write_part(filename, var_name, id_list):
    with open(filename, 'w') as f:
        f.write(f"# Strategic Lane Profiles - {var_name}\n")
        f.write(f"{var_name} = {{\n")
        for cid in id_list:
            p = registry[cid.lower()]
            f.write(f'    "{cid}": {{\n')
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
            f.write(f'        "sideLanePressure": "{p["sideLanePressure"]}",\n')
            f.write(f'        "profileStatus": "{p["profileStatus"]}",\n')
            f.write(f'        "notes": "{p.get("notes", "")}"\n')
            f.write("    },\n")
        f.write("}\n")

write_part('scripts/lane_defs_part1.py', 'LANE_DEFS_PART1', p1_ids)
write_part('scripts/lane_defs_part2.py', 'LANE_DEFS_PART2', p2_ids)
write_part('scripts/lane_defs_part3.py', 'LANE_DEFS_PART3', p3_ids)

print("Synchronized lane_defs_part1.py, part2.py, part3.py successfully!")
