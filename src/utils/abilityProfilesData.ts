import { AbilityEffectProfile } from "./abilityEffectProfiles";

import { ABILITY_PART_1 } from './abilityProfilesParts/abilityProfiles1';
import { ABILITY_PART_2 } from './abilityProfilesParts/abilityProfiles2';
import { ABILITY_PART_3 } from './abilityProfilesParts/abilityProfiles3';

export const ALL_173_ABILITY_PROFILES: Record<string, AbilityEffectProfile> = {
  ...ABILITY_PART_1,
  ...ABILITY_PART_2,
  ...ABILITY_PART_3,
};
