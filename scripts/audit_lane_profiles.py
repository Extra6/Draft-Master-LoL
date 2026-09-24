import json
import re
import sys

def run_audit():
    print("========================================")
    print("STRATEGIC LANE PROFILES AUDIT (173 CHAMPIONS)")
    print("========================================")

    with open('src/utils/championLaneProfiles.ts') as f:
        text = f.read()

    # Extract JSON object
    start = text.find('LANE_PROFILES_REGISTRY: Record<string, ChampionLaneProfile> = ') + len('LANE_PROFILES_REGISTRY: Record<string, ChampionLaneProfile> = ')
    end = text.find(';\n\n/**\n * Normalizes a champion ID')
    registry = json.loads(text[start:end])

    with open('src/utils/officialChampionsData.ts') as f:
        otext = f.read()
    official_ids = list(dict.fromkeys(re.findall(r'\"id\": \"([A-Za-z0-9]+)\"', otext)))

    print(f"\n1. COVERAGE CHECK:")
    print(f"Total official champions: {len(official_ids)}")
    print(f"Total profiles in registry: {len(registry)}")

    status_counts = {'COMPLETE': 0, 'PARTIAL': 0, 'UNKNOWN': 0}
    missing_ids = []
    for cid in official_ids:
        key = cid.lower()
        if key not in registry:
            missing_ids.append(cid)
        else:
            st = registry[key].get('profileStatus', 'UNKNOWN')
            status_counts[st] = status_counts.get(st, 0) + 1

    print(f"Missing champions: {len(missing_ids)} {missing_ids}")
    print(f"Status distribution: {status_counts}")

    # 2. DIMENSIONS COMPLETENESS
    print(f"\n2. DIMENSION COMPLETENESS CHECK:")
    required_dims = [
        'waveclear', 'earlyPressure', 'laneSustain', 'poke', 'allIn',
        'lanePriority', 'scaling', 'earlyPower', 'midPower', 'latePower',
        'effectiveRange', 'resourceDependence', 'cooldownDependence',
        'laneNeutralization', 'sideLanePressure'
    ]

    valid_ratings = {'NONE', 'LOW', 'MEDIUM', 'HIGH', 'VERY_HIGH'}
    valid_ranges = {'MELEE', 'SHORT', 'MEDIUM', 'LONG', 'EXTREME'}

    dim_stats = {d: {'COMPLETE': 0, 'PARTIAL': 0, 'UNKNOWN': 0} for d in required_dims}
    for cid in official_ids:
        prof = registry[cid.lower()]
        for d in required_dims:
            val = prof.get(d)
            if val is None or val == 'UNKNOWN':
                dim_stats[d]['UNKNOWN'] += 1
            elif d == 'effectiveRange' and val in valid_ranges:
                dim_stats[d]['COMPLETE'] += 1
            elif d != 'effectiveRange' and val in valid_ratings:
                dim_stats[d]['COMPLETE'] += 1
            else:
                dim_stats[d]['PARTIAL'] += 1

    for d, counts in dim_stats.items():
        print(f"  {d:20} -> COMPLETE: {counts['COMPLETE']:3}, PARTIAL: {counts['PARTIAL']:3}, UNKNOWN: {counts['UNKNOWN']:3}")

    # 3. SYNTHETIC & DEFAULT SCAN
    print(f"\n3. SYNTHETIC & DEFAULT CHECK:")
    synthetic_phrases = [
        'Tactical Specialization', 'Signature Striker', 'Fortress Shielding Profile',
        'placeholder', 'default_value', 'fallback_profile'
    ]
    found_synth = []
    for phrase in synthetic_phrases:
        cnt = text.count(phrase)
        if cnt > 0:
            found_synth.append((phrase, cnt))
    print(f"Synthetic phrases found: {found_synth} (Expected: 0)")

    # 4. LOGICAL CONSISTENCY CHECK
    print(f"\n4. LOGICAL CONSISTENCY CHECK:")
    inconsistencies = []
    for cid in official_ids:
        prof = registry[cid.lower()]
        # Check waveclear HIGH/VERY_HIGH + lanePriority NONE without explanation
        if prof['waveclear'] in ('HIGH', 'VERY_HIGH') and prof['lanePriority'] == 'NONE':
            inconsistencies.append((cid, f"waveclear {prof['waveclear']} but lanePriority NONE"))
        # Check earlyPower NONE + earlyPressure VERY_HIGH
        if prof['earlyPower'] == 'NONE' and prof['earlyPressure'] == 'VERY_HIGH':
            inconsistencies.append((cid, f"earlyPower NONE but earlyPressure VERY_HIGH"))
        # Check latePower LOW + scaling VERY_HIGH
        if prof['latePower'] == 'LOW' and prof['scaling'] == 'VERY_HIGH':
            inconsistencies.append((cid, f"latePower LOW but scaling VERY_HIGH"))

    print(f"Potential red-flag logical inconsistencies: {len(inconsistencies)}")
    for inc in inconsistencies:
        print(f"  ! {inc[0]}: {inc[1]}")

    # 5. BENCHMARK OF 27 CHAMPIONS
    benchmark_champs = [
        'Anivia', 'Azir', 'Caitlyn', 'Cassiopeia', 'Darius', 'Fiora', 'Gangplank',
        'Gwen', 'Jinx', 'Kassadin', 'Kayle', 'KogMaw', 'Malphite', 'Nasus',
        'Orianna', 'Quinn', 'Renekton', 'Sion', 'Singed', 'Sivir', 'Smolder',
        'Tristana', 'Vayne', 'Veigar', 'Vladimir', 'Yorick'
    ]
    print(f"\n5. MANDATORY BENCHMARK ({len(benchmark_champs)} CHAMPIONS):")
    print(f"{'Champ':12} | {'Wave':9} | {'EarlyPr':7} | {'Poke':7} | {'AllIn':7} | {'Prio':7} | {'Scaling':9} | {'Range':7} | {'SideLane':8}")
    print("-" * 90)
    for cid in benchmark_champs:
        prof = registry.get(cid.lower())
        if not prof:
            print(f"MISSING: {cid}")
            continue
        print(f"{cid:12} | {prof['waveclear']:9} | {prof['earlyPressure']:7} | {prof['poke']:7} | {prof['allIn']:7} | {prof['lanePriority']:7} | {prof['scaling']:9} | {prof['effectiveRange']:7} | {prof['sideLanePressure']:8}")

    # 6. RANDOM SAMPLE OF 30 ADDITIONAL CHAMPIONS
    import random
    random.seed(42)
    pool = [c for c in official_ids if c not in benchmark_champs]
    sample_30 = sorted(random.sample(pool, 30))

    print(f"\n6. RANDOM SAMPLE OF 30 ADDITIONAL CHAMPIONS:")
    print(f"{'Champ':12} | {'Wave':9} | {'EarlyPr':7} | {'Sustain':7} | {'AllIn':7} | {'Prio':7} | {'Scaling':9} | {'Range':7} | {'SideLane':8}")
    print("-" * 90)
    for cid in sample_30:
        prof = registry.get(cid.lower())
        print(f"{cid:12} | {prof['waveclear']:9} | {prof['earlyPressure']:7} | {prof['laneSustain']:7} | {prof['allIn']:7} | {prof['lanePriority']:7} | {prof['scaling']:9} | {prof['effectiveRange']:7} | {prof['sideLanePressure']:8}")

if __name__ == '__main__':
    run_audit()
