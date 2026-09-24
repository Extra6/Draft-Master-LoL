import { getChampionCapabilities } from '../src/utils/championCapabilities';
import { getChampionLaneProfile } from '../src/utils/championLaneProfiles';

const topRivals = [
  'Renekton', 'Darius', 'Camille', 'Fiora', 'Jax',
  'Garen', 'Ornn', 'Malphite', 'Gwen', 'Riven',
  'Aatrox', 'Mordekaiser', 'Sion', 'Shen', 'KSante',
  'Sett', 'Illaoi', 'ChoGath', 'Nasus', 'Tryndamere'
];

console.log('Inspecting Yuumi profile:');
console.log('Prof:', getChampionLaneProfile('Yuumi'));
console.log('Cap:', getChampionCapabilities('Yuumi'));

console.log('\nInspecting rivals:');
for (const r of topRivals) {
  const prof = getChampionLaneProfile(r);
  const cap = getChampionCapabilities(r);
  if (!prof || !cap) {
    console.log(`MISSING: ${r}`);
  } else {
    console.log(`${r.padEnd(12)}: Range: ${cap.attackRange}, allIn: ${prof.allIn}, earlyPower: ${prof.earlyPower}, waveclear: ${prof.waveclear}, dashes: ${cap.mobility.hasDashes}`);
  }
}
