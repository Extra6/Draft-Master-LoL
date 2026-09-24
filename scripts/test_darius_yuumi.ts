import { calculateLaneValue } from '../src/utils/laneValueEngine';

const res = calculateLaneValue({
  ally: { championId: 'Darius', role: 'ADC' },
  allySupport: { championId: 'Blitzcrank', role: 'SUPPORT' },
  opponent: { championId: 'Yuumi', role: 'ADC' },
  opponentSupport: { championId: 'Ivern', role: 'SUPPORT' }
});

console.log('Darius + Blitz vs Yuumi + Ivern:');
console.log('Lane Value:', res.laneValue);
console.log('Verdict:', res.laneVerdict);
console.log('Key Factors:', res.keyFactors);
console.log('Advantages:', res.advantages);
console.log('Disadvantages:', res.disadvantages);
console.log('Counterplay:', res.counterplay);
