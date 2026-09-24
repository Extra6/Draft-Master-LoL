import { evaluateDuoLaneValue } from '../src/utils/laneValueEngine';

const res = evaluateDuoLaneValue(
  { championId: 'Darius', role: 'ADC' },
  { championId: 'Blitzcrank', role: 'SUPPORT' },
  { championId: 'Yuumi', role: 'ADC' },
  { championId: 'Ivern', role: 'SUPPORT' }
);

console.log('Result:', res.laneValue);
console.log('Entries:');
// Let's inspect raw entries or re-run
