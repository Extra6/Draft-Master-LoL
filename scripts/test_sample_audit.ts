import { calculateLaneValue } from '../src/utils/laneValueEngine';

const sample = [
  ['Camille', 'Fiora'],
  ['Aatrox', 'JarvanIV'],
  ['Aatrox', 'MonkeyKing'],
  ['Alistar', 'Nasus'],
  ['Annie', 'Gnar'],
  ['Azir', 'Orianna'],
  ['Corki', 'Jinx'],
  ['Diana', 'Shyvana'],
  ['Ekko', 'Nocturne'],
  ['Sona', 'Janna'],
  ['Sona', 'Soraka'],
  ['Janna', 'Soraka']
];

for (const [a, b] of sample) {
  const fwd = calculateLaneValue({ ally: { championId: a, role: 'TOP' }, opponent: { championId: b, role: 'TOP' } });
  const rev = calculateLaneValue({ ally: { championId: b, role: 'TOP' }, opponent: { championId: a, role: 'TOP' } });
  console.log(a.padEnd(10) + ' vs ' + b.padEnd(10) + ' => Fwd: ' + fwd.laneValue.toString().padStart(3) + ', Rev: ' + rev.laneValue.toString().padStart(3) + ' (Sum: ' + (fwd.laneValue + rev.laneValue) + ') | Factors: ' + fwd.keyFactors.join(', '));
}
