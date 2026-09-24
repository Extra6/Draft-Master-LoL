/**
 * Full test suite verifying Phase 2.3.7 neutrality audit and individual champion viability.
 */
import { calculateLaneValue, evaluateSoloLaneValue, evaluateDuoLaneValue, mapShiftToLaneValue } from '../src/utils/laneValueEngine';
import { LANE_PROFILES_REGISTRY, getChampionLaneProfile } from '../src/utils/championLaneProfiles';
import { getChampionCapabilities } from '../src/utils/championCapabilities';

console.log('Testing existing engine behavior before edits...');
const soloChecks = [
  ['Yuumi', 'Sona'],
  ['Yuumi', 'Soraka'],
  ['Yuumi', 'Janna'],
  ['Yuumi', 'Renekton'],
  ['Trundle', 'Warwick'],
  ['Aatrox', 'Riven'],
  ['Aatrox', 'Fiora'],
  ['Lux', 'Zoe'],
  ['Sion', 'ChoGath'],
  ['Renekton', 'Quinn'],
  ['Renekton', 'Yasuo'],
  ['Poppy', 'Riven'],
  ['Orianna', 'Viktor'],
  ['Vayne', 'Darius']
];

for (const [a, b] of soloChecks) {
  const fwd = calculateLaneValue({ ally: { championId: a, role: 'TOP' }, opponent: { championId: b, role: 'TOP' } });
  const rev = calculateLaneValue({ ally: { championId: b, role: 'TOP' }, opponent: { championId: a, role: 'TOP' } });
  console.log(`${a.padEnd(10)} vs ${b.padEnd(10)} => Fwd: ${fwd.laneValue.toString().padStart(3)}, Rev: ${rev.laneValue.toString().padStart(3)} (Sum: ${fwd.laneValue + rev.laneValue}) | Factors: ${fwd.keyFactors.join(', ')}`);
}
