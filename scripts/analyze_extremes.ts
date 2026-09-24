import { calculateLaneValue } from '../src/utils/laneValueEngine';

const candidateAdcs = ['Ashe', 'Caitlyn', 'Draven', 'Ezreal', 'Jhin', 'Jinx', 'Kaisa', 'Kalista', 'KogMaw', 'Lucian', 'MissFortune', 'Samira', 'Sivir', 'Tristana', 'Twitch', 'Varus', 'Vayne', 'Xayah', 'Zeri', 'Ziggs', 'Yasuo'];
const candidateSupps = ['Alistar', 'Bard', 'Blitzcrank', 'Braum', 'Janna', 'Karma', 'Leona', 'Lulu', 'Lux', 'Morgana', 'Nami', 'Nautilus', 'Pyke', 'Rakan', 'Renata', 'Senna', 'Sona', 'Soraka', 'TahmKench', 'Taric', 'Thresh', 'Yuumi', 'Zyra'];

interface ExtremeRecord {
  a1: string; s1: string; a2: string; s2: string;
  laneValue: number;
  keyFactors: string[];
  advantages: string[];
  disadvantages: string[];
  counterplay: string[];
  explanation: string;
}

const allMatchups: ExtremeRecord[] = [];

for (let i = 0; i < candidateAdcs.length; i++) {
  const a1 = candidateAdcs[i];
  for (let j = 0; j < candidateSupps.length; j++) {
    const s1 = candidateSupps[j];

    for (let k = i + 1; k < candidateAdcs.length; k++) {
      const a2 = candidateAdcs[k];
      for (let l = 0; l < candidateSupps.length; l++) {
        if (l === j) continue;
        const s2 = candidateSupps[l];

        const fwd = calculateLaneValue({
          ally: { championId: a1, role: 'ADC' },
          allySupport: { championId: s1, role: 'SUPPORT' },
          opponent: { championId: a2, role: 'ADC' },
          opponentSupport: { championId: s2, role: 'SUPPORT' }
        });

        allMatchups.push({
          a1, s1, a2, s2,
          laneValue: fwd.laneValue,
          keyFactors: fwd.keyFactors,
          advantages: fwd.advantages,
          disadvantages: fwd.disadvantages,
          counterplay: fwd.counterplay,
          explanation: fwd.matchupExplanation
        });
      }
    }
  }
}

allMatchups.sort((a, b) => b.laneValue - a.laneValue);

console.log('========================================================================');
console.log('TOP 20 HIGHEST LANE VALUE MATCHUPS');
console.log('========================================================================');
for (let i = 0; i < 20; i++) {
  const m = allMatchups[i];
  console.log(`\n#${i + 1}: ${m.a1} + ${m.s1} vs ${m.a2} + ${m.s2} => Lane Value: ${m.laneValue}`);
  console.log(`Key Factors: ${m.keyFactors.join(', ')}`);
  console.log(`Advantages:  ${m.advantages.join(' | ')}`);
  console.log(`Counterplay: ${m.counterplay.join(' | ')}`);
  console.log(`Why Extreme: ${m.explanation}`);
}

console.log('\n========================================================================');
console.log('TOP 20 LOWEST LANE VALUE MATCHUPS');
console.log('========================================================================');
const lowest = [...allMatchups].sort((a, b) => a.laneValue - b.laneValue);
for (let i = 0; i < 20; i++) {
  const m = lowest[i];
  console.log(`\n#${i + 1}: ${m.a1} + ${m.s1} vs ${m.a2} + ${m.s2} => Lane Value: ${m.laneValue}`);
  console.log(`Key Factors:   ${m.keyFactors.join(', ')}`);
  console.log(`Disadvantages: ${m.disadvantages.join(' | ')}`);
  console.log(`Counterplay:   ${m.counterplay.join(' | ')}`);
  console.log(`Why Extreme:   ${m.explanation}`);
}
