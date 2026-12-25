/**
 * Comprehensive unit test suite for draft precision improvements (items 1–23).
 * Covers: BT artifact pack/inference, role/phase adaptive weights, player role history & queue decay,
 * open-role impact bans, patch drift shrinkage factor, item-adjusted champion confidence,
 * inferEnemyRoles constraints/pairPrior, suboptimal popular item detection, shared evidence context,
 * and stratified evaluation helpers.
 */
import assert from 'node:assert/strict';
import {
  btAllyResidual,
  btArtifactAvailable,
  btBetaOf,
  btCrossResidual,
  btTeamWinProbability,
  computePickWinProbDelta,
  getBtArtifact,
  packBtArtifact,
  setBtArtifact,
} from '../src/utils/btArtifact';
import {
  DEFAULT_EVIDENCE_WEIGHTS,
  evidenceWeightsForRoleAndPhase,
  ladderEvidenceLookup,
} from '../src/companion/recommendMode';
import {
  buildPlayerProfile,
  personalPerformanceBonus,
  queueWeight,
} from '../src/companion/playerProfile';
import { openRoleProbabilities, rankImpactBans } from '../src/companion/impactBans';
import { computePatchDriftFactor } from '../src/utils/empiricalResiduals';
import { getItemAdjustedChampionConfidence } from '../src/builds/ladderBuilds';
import { inferEnemyRoles } from '../src/companion/lcuMapper';
import { detectSuboptimalPopularItems } from '../src/companion/buildSuboptimality';
import { createSharedEvidenceContext } from '../src/companion/evidenceContext';
import {
  evaluateStratified,
  pairedDeltaPctSummary,
  summarizeAdcVsOthers,
  type StratifiedObservation,
} from '../src/research/stratifiedEval';
import type { CompactBuild } from '../src/ladder/builds';
import type { Role } from '../src/types';

let passed = 0;
const test = (name: string, fn: () => void) => {
  fn();
  passed++;
  console.log(`  PASS: ${name}`);
};

test('btArtifact: packBtArtifact, inference, antisymmetry, fallback when cleared', () => {
  setBtArtifact(null);
  assert.equal(btArtifactAvailable(), false);
  assert.equal(getBtArtifact(), null);
  assert.equal(btBetaOf('Ahri', 'MID'), null);
  assert.equal(btTeamWinProbability([], []), null);

  const beta = new Map<string, number>([
    ['ahri|MID', 0.14],
    ['jinx|ADC', 0.08],
    ['lulu|SUPPORT', 0.06],
    ['lee|JUNGLE', -0.04],
    ['syndra|MID', -0.10],
    ['kaisa|ADC', -0.05],
    ['nautilus|SUPPORT', 0.03],
    ['vi|JUNGLE', 0.02],
  ]);
  const ally = new Map<string, number>([
    ['a:jinx|ADC~lulu|SUPPORT', 0.09],
  ]);
  const cross = new Map<string, number>([
    ['x:ahri|MID>syndra|MID', -0.07],
  ]);
  const packed = packBtArtifact({
    meta: { trainedAt: '2026-12-25', trainMatches: 500, recencyHalfLifeDays: 14, lamChamp: 4, lamPair: 16, gamma: 0.02 },
    beta,
    ally,
    cross,
  });
  setBtArtifact(packed);
  assert.equal(btArtifactAvailable(), true);
  assert.equal(btBetaOf('ahri', 'MID'), 0.14);
  assert.equal(btBetaOf('Ahri', 'MID'), 0.14);
  assert.equal(btAllyResidual('Lulu', 'SUPPORT', 'Jinx', 'ADC'), 0.09);
  assert.equal(btCrossResidual('Ahri', 'MID', 'Syndra', 'MID'), -0.07);
  assert.equal(btCrossResidual('Syndra', 'MID', 'Ahri', 'MID'), 0.07);

  const mine = [
    { championId: 'Ahri', role: 'MID' as Role },
    { championId: 'Jinx', role: 'ADC' as Role },
    { championId: 'Lulu', role: 'SUPPORT' as Role },
    { championId: 'Lee', role: 'JUNGLE' as Role },
  ];
  const theirs = [
    { championId: 'Syndra', role: 'MID' as Role },
    { championId: 'Kaisa', role: 'ADC' as Role },
    { championId: 'Nautilus', role: 'SUPPORT' as Role },
    { championId: 'Vi', role: 'JUNGLE' as Role },
  ];
  const ab = btTeamWinProbability(mine, theirs);
  const ba = btTeamWinProbability(theirs, mine);
  assert.ok(ab && ba);
  assert.equal(ab.model, 'bt_pairs');
  assert.ok(Math.abs(ab.probability + ba.probability - 1) < 0.002, 'must be antisymmetric without side gamma');
  assert.ok(ab.probability > 0.5);

  const delta = computePickWinProbDelta({ baseTeamWinProb: 0.52, candidateEvidencePts: 2.5 });
  assert.ok(delta && delta.deltaPp > 0 && delta.afterPct > delta.beforePct);
  const negDelta = computePickWinProbDelta({ baseTeamWinProb: 0.52, candidateEvidencePts: -3.0 });
  assert.ok(negDelta && negDelta.deltaPp < 0);
  assert.equal(computePickWinProbDelta({ baseTeamWinProb: 0.5, candidateEvidencePts: null }), null);

  // Lookup uses BT artifact when present
  const lk = ladderEvidenceLookup({ btArtifact: packed });
  assert.ok(lk.roleEdge('Ahri', 'MID')!.edge > 0);
  assert.equal(lk.laneResidualLogit?.('Ahri', 'MID', 'Syndra', 'MID')?.residualLogit, -0.07);
  assert.equal(lk.synergyResidualLogit?.('Jinx', 'ADC', 'Lulu', 'SUPPORT')?.residualLogit, 0.09);

  setBtArtifact(null);
});

test('evidenceWeightsForRoleAndPhase: Run 6 balance, bot duo synergy, phase shift', () => {
  assert.ok(DEFAULT_EVIDENCE_WEIGHTS.cross > DEFAULT_EVIDENCE_WEIGHTS.synergy);
  assert.ok(DEFAULT_EVIDENCE_WEIGHTS.engine <= 0.15);

  const adcEarly = evidenceWeightsForRoleAndPhase('ADC', 0);
  const adcLate = evidenceWeightsForRoleAndPhase('ADC', 5);
  const midEarly = evidenceWeightsForRoleAndPhase('MID', 0);
  const jgMid = evidenceWeightsForRoleAndPhase('JUNGLE', 3);

  assert.ok(adcEarly.blind > adcLate.blind);
  assert.equal(adcLate.blind, 0);
  assert.ok(adcEarly.lane < adcLate.lane);
  assert.ok(adcEarly.synergy > midEarly.synergy);
  assert.ok(midEarly.lane > adcEarly.lane);
  assert.ok(jgMid.cross > evidenceWeightsForRoleAndPhase('ADC', 3).cross);
});

test('playerProfile: queueWeight, byRole time decay, negative WR main gets no positive masteryTie', () => {
  assert.equal(queueWeight(420), 1.0);
  assert.equal(queueWeight(440), 1.0);
  assert.equal(queueWeight(400), 0.5);
  assert.equal(queueWeight(450), 0.25);
  assert.equal(queueWeight(null), 1.0);

  const now = 1_800_000_000_000;
  const dayMs = 86_400_000;
  const keyMap = new Map<number, string>([[103, 'Ahri']]);
  const prof = buildPlayerProfile(
    {
      mastery: [{ championId: 103, championLevel: 7, championPoints: 250_000, lastPlayTime: now - dayMs }],
      games: [
        ...Array.from({ length: 8 }, (_, i) => ({
          gameCreation: now - (i + 1) * dayMs,
          queueId: 420,
          gameDuration: 1800,
          participants: [{ championId: 103, stats: { win: false }, timeline: { lane: 'MIDDLE', role: 'SOLO' } }],
        })),
        ...Array.from({ length: 2 }, (_, i) => ({
          gameCreation: now - (i + 90) * dayMs,
          queueId: 450,
          gameDuration: 900,
          participants: [{ championId: 103, stats: { win: true }, timeline: { lane: 'MIDDLE', role: 'SOLO' } }],
        })),
      ],
    },
    keyMap,
    now,
  );
  const c = prof.champions.Ahri;
  assert.ok(c?.byRole?.MID);
  assert.equal(c.byRole.MID!.games, 10);
  assert.ok(c.byRole.MID!.weightedGames < 10 && c.byRole.MID!.weightedGames > 6);

  // Losing main must receive strictly negative bonus (masteryTie zeroed)
  const losingBonus = personalPerformanceBonus(c, 10, 2.0, { role: 'MID', baselineWr: 0.52 });
  assert.ok(losingBonus < -0.5, `expected negative bonus for losing main, got ${losingBonus}`);

  // Neutral / fresh main without losses keeps positive masteryTie
  const freshMain = { ...c, recentGames: 0, recentWins: 0, recentWinRate: null, byRole: undefined };
  const neutralBonus = personalPerformanceBonus(freshMain, 10, 2.0, { role: 'MID', baselineWr: 0.5 });
  assert.equal(neutralBonus, 0.3);
});

test('impactBans: openRoleProbabilities locks filled roles and preserves empty state', () => {
  const allOpen = openRoleProbabilities();
  assert.deepEqual(allOpen, { TOP: 1, JUNGLE: 1, MID: 1, ADC: 1, SUPPORT: 1 });

  const midLocked = openRoleProbabilities([
    { posteriors: { TOP: 0, JUNGLE: 0, MID: 0.99, ADC: 0.01, SUPPORT: 0 } },
    { posteriors: { TOP: 0.5, JUNGLE: 0.5, MID: 0, ADC: 0, SUPPORT: 0 } },
  ]);
  assert.ok(midLocked.MID <= 0.05);
  assert.equal(midLocked.TOP, 0.5);
  assert.equal(midLocked.ADC, 0.99);

  // Smoke check: rankImpactBans runs cleanly with inferredEnemyRoles and btBetaOf
  const res = rankImpactBans({
    championIds: ['Ahri', 'Syndra', 'Orianna'],
    inferredEnemyRoles: [{ posteriors: { TOP: 0, JUNGLE: 0, MID: 1, ADC: 0, SUPPORT: 0 } }],
    btBetaOf: () => 0.1,
    limit: 3,
  });
  for (const r of res) assert.notEqual(r.topRole, 'MID', 'must skip locked MID role');
});

test('computePatchDriftFactor: stable vs volatile cross-patch win rates', () => {
  assert.equal(computePatchDriftFactor([]), 1.0);
  assert.equal(computePatchDriftFactor([{ winRate: 0.50, games: 100 }, { winRate: 0.51, games: 100 }]), 1.0);
  const volatile = computePatchDriftFactor([
    { winRate: 0.46, games: 120 },
    { winRate: 0.54, games: 120 },
  ]);
  assert.ok(volatile > 1.5 && volatile <= 2.2, `expected elevated drift factor, got ${volatile}`);
  // Low-game patches are ignored
  assert.equal(computePatchDriftFactor([{ winRate: 0.30, games: 5 }, { winRate: 0.70, games: 5 }]), 1.0);
});

test('getItemAdjustedChampionConfidence: links core item changes without hardcoding', () => {
  const build: CompactBuild = {
    n: 100,
    w: 50,
    items: [[3157, 60, 32], [3089, 50, 26], [3165, 10, 5]], // 3157 (60%), 3089 (50%) core; 3165 (10%) niche
    pairs: [],
    keystones: [],
    pages: [],
    spells: [],
    patches: { '26.22': [100, 50] },
  };
  const oneCoreChanged = getItemAdjustedChampionConfidence('TestChamp', 'MID', {
    build,
    changes: { patches: ['26.22', '26.23'], champions: {}, items: { '3157': ['26.23'] } },
  });
  assert.equal(oneCoreChanged.confidence, 'REDUCED');
  assert.deepEqual(oneCoreChanged.affectedCoreItemIds, [3157]);

  const twoCoreChanged = getItemAdjustedChampionConfidence('TestChamp', 'MID', {
    build,
    changes: { patches: ['26.22', '26.23'], champions: {}, items: { '3157': ['26.23'], '3089': ['26.23'] } },
  });
  assert.equal(twoCoreChanged.confidence, 'LOW');
  assert.equal(twoCoreChanged.affectedCoreItemIds.length, 2);

  const nicheOnly = getItemAdjustedChampionConfidence('TestChamp', 'MID', {
    build,
    changes: { patches: ['26.22', '26.23'], champions: {}, items: { '3165': ['26.23'] } },
  });
  assert.equal(nicheOnly.confidence, 'NORMAL');
  assert.equal(nicheOnly.affectedCoreItemIds.length, 0);
});

test('inferEnemyRoles: respects fixedRoles and pairPrior', () => {
  const shares = (id: string, role: Role) => {
    if (id === 'FlexA' && (role === 'TOP' || role === 'MID')) return 0.5;
    if (id === 'FlexB' && (role === 'TOP' || role === 'MID')) return 0.5;
    return 0.01;
  };
  const fixed = inferEnemyRoles(['FlexA', 'FlexB'], shares, { fixedRoles: ['TOP', null] });
  assert.equal(fixed[0].bestRole, 'TOP');
  assert.equal(fixed[0].confidence, 1);
  assert.equal(fixed[1].bestRole, 'MID');
  assert.equal(fixed[1].posteriors.TOP, 0);
  assert.ok(fixed[1].confidence > 0.94 && fixed[1].confidence < 0.95);

  const withPair = inferEnemyRoles(['FlexA', 'FlexB'], shares, {
    pairPrior: (a, ra, b, rb) => (a === 'FlexA' && ra === 'MID' && b === 'FlexB' && rb === 'TOP' ? 10 : 1),
  });
  assert.equal(withPair[0].bestRole, 'MID');
  assert.equal(withPair[1].bestRole, 'TOP');
});

test('detectSuboptimalPopularItems: flags popular trap items only', () => {
  const build: CompactBuild = {
    n: 200,
    w: 100, // 50% base
    items: [
      [1001, 60, 20], // 30% pick, 33% WR (shrunk clearly below -2 pp)
      [1002, 80, 46], // 40% pick, 57.5% WR (good)
      [1003, 10, 1],  // 5% pick (below minPickRatePct)
    ],
    pairs: [],
    keystones: [],
    pages: [],
    spells: [],
  };
  const flags = detectSuboptimalPopularItems(build);
  assert.equal(flags.length, 1);
  assert.equal(flags[0].itemId, 1001);
  assert.ok(flags[0].deltaPtsVsBase <= -2.0);
});

test('createSharedEvidenceContext: shares blind cache across repeated queries', () => {
  const ctx = createSharedEvidenceContext({ relReady: false, useLanePrior: true, btArtifact: null });
  assert.equal(ctx.getBlind('Ahri', 'MID'), null);
  assert.equal(ctx.blindMap.size, 0);
  assert.equal(typeof ctx.lookup.roleEdge, 'function');
  assert.equal(typeof ctx.lookup.laneResidualLogit, 'function');
});

test('stratifiedEval: summarizeAdcVsOthers and pairedDeltaPctSummary', () => {
  const obsA: StratifiedObservation[] = [
    { role: 'ADC', enemyPickCount: 1, visibility: 'hidden_inferred', predProb: 0.50, won: true, inTopHalf: false },
    { role: 'ADC', enemyPickCount: 4, visibility: 'revealed', predProb: 0.50, won: false, inTopHalf: true },
    { role: 'MID', enemyPickCount: 2, visibility: 'hidden_inferred', predProb: 0.55, won: true, inTopHalf: true },
    { role: 'TOP', enemyPickCount: 5, visibility: 'revealed', predProb: 0.45, won: false, inTopHalf: false },
  ];
  const obsB: StratifiedObservation[] = [
    { role: 'ADC', enemyPickCount: 1, visibility: 'hidden_inferred', predProb: 0.56, won: true, inTopHalf: true },
    { role: 'ADC', enemyPickCount: 4, visibility: 'revealed', predProb: 0.44, won: false, inTopHalf: false },
    { role: 'MID', enemyPickCount: 2, visibility: 'hidden_inferred', predProb: 0.58, won: true, inTopHalf: true },
    { role: 'TOP', enemyPickCount: 5, visibility: 'revealed', predProb: 0.42, won: false, inTopHalf: false },
  ];
  const report = evaluateStratified(obsB);
  assert.equal(report.overall.n, 4);
  const split = summarizeAdcVsOthers(obsB);
  assert.equal(split.adc.n, 2);
  assert.equal(split.nonAdc.n, 2);
  const paired = pairedDeltaPctSummary(obsA, obsB);
  assert.equal(paired.n, 4);
  assert.equal(paired.disagreements, 2);
  assert.ok(paired.liftDiffPp !== null && paired.liftDiffPp > 0);
});

console.log(`\ntest_draft_precision_suite: ${passed}/${passed} checks passed.`);
