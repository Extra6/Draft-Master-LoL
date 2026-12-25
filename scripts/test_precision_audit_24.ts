/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * Pruebas unitarias de las mejoras de precisión y lógica (sin datos hardcodeados).
 */
import assert from 'node:assert/strict';
import {
  expectedMatchupWinRate,
  expectedSynergyWinRate,
  marginalizedEnemyResidual,
  patchAdjustedShrinkK,
  rankTierWeight,
  safeLogit,
  shrunkPairResidual,
  sigmoid,
} from '../src/utils/empiricalResiduals';
import {
  createUniformRoleParams,
  fitRoleEvidenceParams,
  phaseAdjustedWeights,
} from '../src/research/roleAdaptiveParams';
import { extractEmpiricalTeamCompFeatures } from '../src/research/teamCompFeatures';
import {
  draftPhaseBucket,
  evaluateStratified,
  pairedBrierDiffCI,
} from '../src/research/stratifiedEval';
import {
  computeEvidenceScore,
  ladderEvidenceLookup,
  normalizeRecommendMode,
  modeAlpha,
  reorderByEvidence,
  type EvidenceLookup,
} from '../src/companion/recommendMode';
import { estimateEmpiricalWinProbabilityWithConfidence } from '../src/engines/winProbability';
import { computeFocusInsight, teamStats } from '../src/companion/overlayInsights';
import {
  filterAndDecayProfile,
  personalPerformanceBonus,
  type ChampionComfort,
  type PlayerProfile,
} from '../src/companion/playerProfile';
import { priorEnhancedMatchupResidual } from '../src/research/laneSignals';
import { compareWithAndWithoutPlayerHistory } from '../src/research/playerHistory';
import { computeMatchRankWeight } from '../src/ladder/collector';
import { addRelations, compactRelations, newRelAcc } from '../src/ladder/relations';
import { addTimeline, compactTimeline, newTimelineAcc } from '../src/ladder/timeline';
import { rankImpactBans } from '../src/companion/impactBans';
import type { Role } from '../src/types';

let passed = 0;
function test(name: string, fn: () => void) {
  fn();
  passed++;
  console.log(`  ok  ${name}`);
}

const near = (a: number, b: number, eps = 1e-4) =>
  assert.ok(Math.abs(a - b) <= eps, `Expected ${a} ≈ ${b} (eps=${eps})`);

console.log('test_precision_audit_24');

// 1. empiricalResiduals
test('expectedMatchupWinRate and expectedSynergyWinRate respect logit symmetry', () => {
  near(expectedMatchupWinRate(0.55, 0.55), 0.5);
  near(expectedMatchupWinRate(0.54, 0.48) + expectedMatchupWinRate(0.48, 0.54), 1.0);
  near(expectedSynergyWinRate(0.54, 0.52), expectedSynergyWinRate(0.52, 0.54));
  assert.ok(expectedSynergyWinRate(0.54, 0.52) > 0.54);
  near(sigmoid(safeLogit(0.61)), 0.61, 1e-6);
});

test('shrunkPairResidual shrinks toward priorWr instead of 0.50 (no double-counting)', () => {
  const prior = expectedMatchupWinRate(0.56, 0.48); // ~0.58
  // Pair performs exactly at expectation → residual must be ~0!
  const resNeutral = shrunkPairResidual(prior * 100, 100, prior, 30);
  near(resNeutral.residualLogit, 0, 1e-3);
  near(resNeutral.residualPts, 0, 0.1);
  // Pair performs below expectation even though >50% WR → residual must be negative!
  const resBelow = shrunkPairResidual(52, 100, prior, 30);
  assert.ok(resBelow.residualLogit < 0, '52% vs weak opponent when expected 58% should be negative residual');
});

test('marginalizedEnemyResidual renormalizes over roles with data', () => {
  const post: Record<Role, number> = { TOP: 0.6, JUNGLE: 0.3, MID: 0.1, ADC: 0, SUPPORT: 0 };
  const m = marginalizedEnemyResidual(post, (r) =>
    r === 'TOP' ? { residualLogit: 0.2 } : r === 'JUNGLE' ? { residualLogit: -0.1 } : null,
  );
  assert.ok(m);
  near(m.coveredMass, 0.9, 1e-6);
  near(m.residualLogit, (0.6 * 0.2 + 0.3 * -0.1) / 0.9, 1e-6);
  assert.equal(m.rolesUsed, 2);
});

test('patchAdjustedShrinkK increases K for LOW/REDUCED confidence', () => {
  assert.equal(patchAdjustedShrinkK(140, 'NORMAL'), 140);
  assert.ok(patchAdjustedShrinkK(140, 'REDUCED') > 140);
  assert.ok(patchAdjustedShrinkK(140, 'LOW') > patchAdjustedShrinkK(140, 'REDUCED'));
});

test('rankTierWeight is strictly monotonic from CHALLENGER to D4', () => {
  assert.ok(rankTierWeight('CHALLENGER') > rankTierWeight('GRANDMASTER'));
  assert.ok(rankTierWeight('GRANDMASTER') > rankTierWeight('MASTER'));
  assert.ok(rankTierWeight('MASTER') > rankTierWeight('D1'));
  assert.ok(rankTierWeight('D1') > rankTierWeight('D2'));
  assert.ok(rankTierWeight('D2') > rankTierWeight('D3'));
  assert.ok(rankTierWeight('D3') > rankTierWeight('D4'));
});

// 2. roleAdaptiveParams
test('createUniformRoleParams is identical across all 5 roles (zero hardcoding)', () => {
  const p = createUniformRoleParams();
  assert.deepEqual(p.TOP, p.MID);
  assert.deepEqual(p.MID, p.SUPPORT);
});

test('phaseAdjustedWeights tapers blind risk down and raises lane weight as enemies reveal', () => {
  const early = phaseAdjustedWeights(0);
  const late = phaseAdjustedWeights(5);
  assert.ok(early.blindRiskWeight > late.blindRiskWeight);
  assert.equal(late.blindRiskWeight, 0);
  assert.ok(late.laneWeight > early.laneWeight);
});

test('fitRoleEvidenceParams selects optimal grid parameters deterministically', () => {
  const fitted = fitRoleEvidenceParams(
    (role, params) => -(Math.abs(params.roleK - (role === 'TOP' ? 220 : 80)) + Math.abs(params.laneWeight - 1.0)),
  );
  assert.equal(fitted.TOP.roleK, 220);
  assert.equal(fitted.MID.roleK, 80);
  assert.equal(fitted.TOP.laneWeight, 1.0);
});

// 3. recommendMode (evidence mode, marginalized posteriors, blindPts)
test('evidence mode normalization and alpha', () => {
  assert.equal(normalizeRecommendMode('evidence'), 'evidence');
  assert.equal(modeAlpha('evidence'), 1);
});

test('computeEvidenceScore marginalizes inferred enemy posteriors and applies blindPts by phase', () => {
  const mockLookup: EvidenceLookup = {
    roleEdge: (id) => ({ edge: id === 'ChampA' ? 0.02 : 0.02, games: 200 }),
    laneResidualLogit: (id, _r, _e, er) =>
      id === 'ChampA' && er === 'MID' ? { residualLogit: 0.12, games: 100 } :
      id === 'ChampA' && er === 'TOP' ? { residualLogit: -0.06, games: 100 } : null,
    blindResidualLogit: (id) => (id === 'ChampA' ? 0.06 : -0.06),
  };
  const post: Record<Role, number> = { TOP: 0.25, JUNGLE: 0, MID: 0.75, ADC: 0, SUPPORT: 0 };
  const early = computeEvidenceScore(
    'ChampA',
    'MID',
    { enemies: [{ championId: 'FlexX', role: null, posteriors: post }], enemyPickCount: 1 },
    mockLookup,
  );
  const late = computeEvidenceScore(
    'ChampA',
    'MID',
    { enemies: [{ championId: 'FlexX', role: null, posteriors: post }], enemyPickCount: 5 },
    mockLookup,
  );
  assert.ok(early.lanePts > 0, 'pSame=0.75 should propagate positive lane residual');
  assert.ok(early.crossPts < 0, 'remaining 0.25 TOP mass should propagate negative cross residual');
  assert.ok(early.blindPts > 0, 'early phase should include blind pick adjustment');
  assert.equal(late.blindPts, 0, 'late phase (5/5 enemies revealed) zeroes blind pick weight');
});

test('reorderByEvidence ranks by continuous log-odds advantage', () => {
  const lookup: EvidenceLookup = {
    roleEdge: (id) => ({ edge: id === 'High' ? 0.05 : 0.01, games: 500 }),
    laneResidualLogit: (id) => ({ residualLogit: id === 'Counter' ? 0.24 : 0, games: 200 }),
  };
  const out = reorderByEvidence(
    [{ championId: 'Plain', overallScore: 60 }, { championId: 'High', overallScore: 50 }, { championId: 'Counter', overallScore: 45 }],
    'TOP',
    1,
    { enemies: [{ championId: 'Opp', role: 'TOP' }], enemyPickCount: 3 },
    lookup,
  );
  assert.equal(out[0].championId, 'Counter');
  assert.equal(out[1].championId, 'High');
  assert.ok(typeof out[0].evidence?.totalEvidencePts === 'number');
  // Ensure ladderEvidenceLookup constructs without throwing
  assert.equal(typeof ladderEvidenceLookup().roleEdge, 'function');
});

// 4. winProbability antisymmetry & no double-counting
test('estimateEmpiricalWinProbabilityWithConfidence is antisymmetric', () => {
  const blue = [
    { championId: 'Aatrox', role: 'TOP' as Role },
    { championId: 'LeeSin', role: 'JUNGLE' as Role },
    { championId: 'Ahri', role: 'MID' as Role },
  ];
  const red = [
    { championId: 'Darius', role: 'TOP' as Role },
    { championId: 'Viego', role: 'JUNGLE' as Role },
    { championId: 'Syndra', role: 'MID' as Role },
  ];
  const p1 = estimateEmpiricalWinProbabilityWithConfidence(blue, red);
  const p2 = estimateEmpiricalWinProbabilityWithConfidence(red, blue);
  assert.ok(p1 && p2);
  near(p1.probability + p2.probability, 1.0, 0.01);
});

// 5. overlayInsights (teamStats prefers real damageLabels)
test('teamStats uses real ladderDamageLabels when provided', () => {
  const labels = { 'aatrox@TOP': 'MAGIC' as const, 'ahri@MID': 'MAGIC' as const };
  const st = teamStats(['Aatrox', 'Ahri'], [{ id: 'Aatrox', role: 'TOP' }, { id: 'Ahri', role: 'MID' }], labels);
  near(st.physical ?? -1, 0, 1e-6);
  // computeFocusInsight handles optional posteriors cleanly
  const fi = computeFocusInsight(
    'Aatrox',
    'TOP',
    [],
    ['Darius'],
    new Map([['Darius', { TOP: 0.9, JUNGLE: 0.1, MID: 0, ADC: 0, SUPPORT: 0 }]]),
  );
  assert.ok(Array.isArray(fi.counter));
  assert.equal(fi.counter.length, 1);
});

// 6. impactBans accepts ally targets without throwing
test('rankImpactBans accepts ally targets and respects exclusions', () => {
  const ranked = rankImpactBans({
    championIds: ['Aatrox', 'Darius', 'Malphite'],
    myChampionId: 'Aatrox',
    myRole: 'TOP',
    allies: [{ championId: 'Ahri', role: 'MID' }],
    excludedIds: new Set(['Darius']),
    limit: 5,
  });
  assert.ok(!ranked.some((r) => r.championId === 'Darius'));
});

// 7. playerProfile (bounded residual bonus + temporal decay)
test('personalPerformanceBonus rewards positive WR residual and penalizes low WR even with high mastery', () => {
  const highMasteryBadWr: ChampionComfort = {
    championId: 'BadMain',
    points: 500_000,
    level: 25,
    daysSincePlayed: 1,
    recentGames: 20,
    recentWins: 6,
    recentWinRate: 0.3,
    comfort: 'MAIN',
    score: 85,
  };
  const lowMasteryGoodWr: ChampionComfort = {
    championId: 'GoodPocket',
    points: 30_000,
    level: 6,
    daysSincePlayed: 1,
    recentGames: 20,
    recentWins: 14,
    recentWinRate: 0.7,
    comfort: 'COMFORT',
    score: 55,
  };
  const bBad = personalPerformanceBonus(highMasteryBadWr);
  const bGood = personalPerformanceBonus(lowMasteryGoodWr);
  assert.ok(bBad < 0 && bBad >= -2.0, `Expected negative bounded bonus, got ${bBad}`);
  assert.ok(bGood > 0 && bGood <= 2.0, `Expected positive bounded bonus, got ${bGood}`);
  assert.ok(bGood > bBad);
});

test('filterAndDecayProfile applies exponential decay and role share', () => {
  const now = 1_700_000_000_000;
  const day = 86_400_000;
  const gameBase = { kills: 5, deaths: 3, assists: 6, cs: 180, durationMin: 30, gold: 12000, damage: 20000, vision: 20, queueId: 420 };
  const profile: PlayerProfile = {
    champions: {},
    preferredRoles: ['MID'],
    hasData: true,
    recent: [
      { ...gameBase, championId: 'Ahri', role: 'MID', win: true, createdAt: now },
      { ...gameBase, championId: 'Ahri', role: 'MID', win: false, createdAt: now - 90 * day }, // 2 half-lives = 0.25 weight
      { ...gameBase, championId: 'Aatrox', role: 'TOP', win: true, createdAt: now },
    ],
  };
  const res = filterAndDecayProfile(profile, 'MID', 45, now);
  near(res.decayedChampions.Ahri.weightedGames, 1.25, 0.01);
  assert.ok((res.decayedChampions.Ahri.decayedWr ?? 0) > 0.7, 'recent win should outweigh old loss');
  assert.equal(res.playsRole, true);
});

// 8. teamCompFeatures
test('extractEmpiricalTeamCompFeatures returns finite bounded metrics and skew penalty', () => {
  const labels = {
    'a@TOP': 'PHYSICAL' as const,
    'b@JUNGLE': 'PHYSICAL' as const,
    'c@MID': 'PHYSICAL' as const,
    'd@ADC': 'PHYSICAL' as const,
    'e@TOP': 'MAGIC' as const,
    'f@MID': 'MAGIC' as const,
  };
  const v = extractEmpiricalTeamCompFeatures(
    [{ championId: 'a', role: 'TOP' }, { championId: 'b', role: 'JUNGLE' }, { championId: 'c', role: 'MID' }, { championId: 'd', role: 'ADC' }],
    [{ championId: 'e', role: 'TOP' }, { championId: 'f', role: 'MID' }],
    labels,
  );
  near(v.physicalShareDiff, 1.0, 1e-3);
  assert.ok(v.ownDamageSkewPenalty > 0, 'all-AD team should trigger skew penalty');
});

// 9. stratifiedEval
test('evaluateStratified groups by phase, role, and visibility', () => {
  assert.equal(draftPhaseBucket(1), 'early');
  assert.equal(draftPhaseBucket(3), 'mid');
  assert.equal(draftPhaseBucket(5), 'late');
  const obsA = [
    { role: 'TOP' as Role, enemyPickCount: 1, visibility: 'hidden_inferred' as const, predProb: 0.5, won: true, inTopHalf: true },
    { role: 'MID' as Role, enemyPickCount: 4, visibility: 'revealed' as const, predProb: 0.5, won: false, inTopHalf: false },
  ];
  const obsB = [
    { ...obsA[0], predProb: 0.7 },
    { ...obsA[1], predProb: 0.3 },
  ];
  const rep = evaluateStratified(obsB);
  assert.equal(rep.byPhase.early.n, 1);
  assert.equal(rep.byPhase.late.n, 1);
  assert.equal(rep.byVisibility.hidden_inferred.n, 1);
  assert.equal(rep.byVisibility.revealed.n, 1);
  const ci = pairedBrierDiffCI(obsA, obsB);
  assert.ok(ci.meanDiff > 0, 'model B should have lower Brier than A');
});

// 10. laneSignals priorEnhancedMatchupResidual
test('priorEnhancedMatchupResidual returns finite residual and priorWr', () => {
  const res = priorEnhancedMatchupResidual('NonExistentA', 'TOP', 'NonExistentB', 15, 25, 0.52, 30);
  assert.ok(Number.isFinite(res.residualLogit));
  near(res.priorWr, 0.52, 1e-2);
});

// 11. playerHistory compareWithAndWithoutPlayerHistory
test('compareWithAndWithoutPlayerHistory runs deterministically', () => {
  const res = compareWithAndWithoutPlayerHistory(
    ({ availableCandidates }) => [...availableCandidates],
    { cell: new Map(), entriesWithPlayers: 0 },
    [],
  );
  assert.equal(res.n, 0);
  assert.equal(res.coverageRate, 0);
});

// 12. collector computeMatchRankWeight
test('computeMatchRankWeight averages rankTierWeight across dmRanks', () => {
  const wt = computeMatchRankWeight({
    metadata: { matchId: 'm1' },
    info: { participants: [], gameCreation: 0, gameDuration: 1800, gameVersion: '16.24.1' },
    dmRanks: { p1: 'CHALLENGER', p2: 'D4' },
  } as never);
  near(wt, (rankTierWeight('CHALLENGER') + rankTierWeight('D4')) / 2, 1e-3);
});

// 13. relations compactMinRaw
test('compactRelations preserves slim pair entries between compactMinRaw and minRaw', () => {
  const acc = newRelAcc();
  for (let i = 0; i < 6; i++) {
    addRelations(acc, [
      { champ: 'A', role: 'TOP', win: i % 2 === 0, team: 100, p: {} as never },
      { champ: 'B', role: 'TOP', win: i % 2 !== 0, team: 200, p: {} as never },
    ], 1);
  }
  const out = compactRelations(acc, { minRaw: 10, compactMinRaw: 5 });
  assert.ok(out.compactCount >= 2, `Expected slim pairs kept, got compactCount=${out.compactCount}`);
  assert.equal(out.relations['A|TOP'].E.TOP[0][3], 6);
});

// 14. timeline weight & patches
test('addTimeline applies recency weight and tracks patch counts', () => {
  const acc = newTimelineAcc();
  const m = {
    metadata: { matchId: 'm1' },
    info: {
      gameCreation: 0,
      gameDuration: 1800,
      gameVersion: '16.24.1',
      participants: [
        { participantId: 1, championName: 'A', teamPosition: 'TOP', teamId: 100, win: true },
        { participantId: 2, championName: 'B', teamPosition: 'TOP', teamId: 200, win: false },
        ...Array.from({ length: 8 }, (_, i) => ({
          participantId: i + 3,
          championName: `X${i}`,
          teamPosition: '',
          teamId: i < 4 ? 100 : 200,
          win: i < 4,
        })),
      ],
    },
  };
  const snap = {
    s: Array.from({ length: 10 }, (_, i) =>
      i === 0 ? [500, 300, 10, 3200, 2100, 75, 5000, 4200, 120, 7000, 6200, 160] :
      i === 1 ? [500, 300, 10, 2800, 2000, 65, 4500, 4000, 110, 6500, 6000, 150] :
      [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
    ),
  };
  const used = addTimeline(acc, m as never, snap as never, (p) => p.championName ?? null, { weight: 0.5, patch: '16.24' });
  assert.equal(used, true);
  assert.equal(acc.patches['16.24'], 1);
  const comp = compactTimeline(acc, { minAll: 0.1, minVs: 0.1 });
  near(comp.lane['A|TOP'].all[0], 0.5, 1e-3);
  near(comp.lane['A|TOP'].vs.B[0], 0.5, 1e-3);
});

console.log(`ALL ${passed}/${passed} TESTS PASSED`);
