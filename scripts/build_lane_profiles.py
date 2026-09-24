import sys
import json
import re

sys.path.append('scripts')
from lane_defs_part1 import LANE_DEFS_PART1
from lane_defs_part2 import LANE_DEFS_PART2
from lane_defs_part3 import LANE_DEFS_PART3

all_defs = {}
all_defs.update(LANE_DEFS_PART1)
all_defs.update(LANE_DEFS_PART2)
all_defs.update(LANE_DEFS_PART3)

with open('src/utils/officialChampionsData.ts') as f:
    text = f.read()

official_ids = list(dict.fromkeys(re.findall(r'\"id\": \"([A-Za-z0-9]+)\"', text)))

print(f"Loaded {len(all_defs)} lane definitions for {len(official_ids)} official champions.")

# Build dictionary indexed by normalized lowercase champion ID
registry = {}
for cid in official_ids:
    if cid not in all_defs:
        raise ValueError(f"Missing champion definition: {cid}")
    prof = dict(all_defs[cid])
    prof["championId"] = cid
    registry[cid.lower()] = prof

ts_code = """/**
 * Strategic Lane and Wave Profiles for all 173 League of Legends Champions.
 * 
 * Factual, canonical competitive definitions based on Riot Data Dragon 16.18.1
 * and mechanical kit attributes.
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

print("Generated src/utils/championLaneProfiles.ts successfully!")
