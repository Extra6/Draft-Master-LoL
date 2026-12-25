/**
 * Pruebas unitarias enfocadas para las mejoras implementadas en Áreas A, B y D:
 *  - preserveModeOrder en personalizeRecommendations (#1)
 *  - contracción bayesiana suave en comfortFrom (#5)
 *  - evidencia continua logit en computeEvidenceScore / reorderByEvidence (#2)
 *  - ponderación por recencia en Bradley-Terry (#4)
 *  - banderas opt-in de logisticRecommender (#3)
 *  - señal continua de fase de línea en laneSignals (#6)
 *  - inferencia bayesiana exacta de roles enemigos (#8)
 *  - seguridad en blind pick (#9)
 *  - bans por impacto (#10)
 *  - probabilidad empírica de victoria (#11)
 */
import assert from 'node:assert/strict';
import type { BuilderRecommendation, Role } from '../src/types';
import { comfortFrom, personalizeRecommendations, RECENT_WR_SHRINK_K, type PlayerProfile } from '../src/companion/playerProfile';
import { computeEvidenceScore, reorderByEvidence } from '../src/companion/recommendMode';
import { computeRecencyWeights } from '../src/research/bradleyTerry';
import { DEFAULT_LOGISTIC_FEATURE_CONFIG, getFeatureNames } from '../src/research/logisticRecommender';
import { estimateLaneSignal10, makeMultiTargetLaneRanker } from '../src/research/laneSignals';
import { inferEnemyRoles } from '../src/companion/lcuMapper';
import { computeBlindPickSafety } from '../src/companion/blindPickSafety';
import { rankImpactBans } from '../src/companion/impactBans';
import { estimateEmpiricalWinProbabilityWithConfidence } from '../src/engines/winProbability';
import type { EvalDraftEntry } from '../src/research/recommenderEval';

let passed = 0;
const check = (name: string, fn: () => void) => {
  fn();
  passed++;
  console.log(`  PASS: ${name}`);
};

const mkRec = (championId: string, overallScore: number): BuilderRecommendation => ({
  championId,
  role: 'MID',
  overallScore,
  laneScore: 50,
  compScore: 50,
  synergyScore: 50,
  counterScore: 50,
  confidence: 'HIGH',
  reasoning: 'test',
  tier: 'A',
  winRateDelta: 0,
  playStyle: 'test',
  damageType: 'MAGIC',
  keyStrengths: [],
  watchOuts: [],
  scoreBreakdown: { components: [], sortScore: overallScore, reconciledTotal: overallScore, roundingDelta: 0 },
} as unknown as BuilderRecommendation);

const mkProfile = (mainId: string): PlayerProfile => ({
  champions: {
    [mainId]: {
      championId: mainId,
      level: 7,
      points: 200_000,
      daysSincePlayed: 1,
      recentGames: 8,
      recentWins: 6,
      recentWinRate: 0.75,
      comfort: 'MAIN',
      score: 90,
    },
  },
  recent: [],
  preferredRoles: ['MID'],
  hasData: true,
});

check('#1 personalizeRecommendations con preserveModeOrder respeta orden entrante (masteryWeight=0)', () => {
  // B tiene menor overallScore del motor (40) que A (80), pero llega primero desde modo winrate/hybrid.
  const incoming = [mkRec('B', 40), mkRec('A', 80), mkRec('C', 60)];
  const profile = mkProfile('A');
  const preservedZero = personalizeRecommendations(incoming, profile, 0, { preserveModeOrder: true });
  assert.deepEqual(preservedZero.map((r) => r.championId), ['B', 'A', 'C']);
  assert.equal(preservedZero[0].baseScore, 40);
  // Sin preserveModeOrder se reproduce el comportamiento histórico (motor + bono pisa el orden).
  const legacy = personalizeRecommendations(incoming, profile, 0);
  assert.deepEqual(legacy.map((r) => r.championId), ['A', 'C', 'B']);
});

check('#5 comfortFrom aplica contracción suave sin salto brusco en 3 partidas', () => {
  assert.equal(RECENT_WR_SHRINK_K, 6);
  const g1 = comfortFrom(0, 0, 1, 1.0).score;
  const g2 = comfortFrom(0, 0, 2, 1.0).score;
  const g3 = comfortFrom(0, 0, 3, 1.0).score;
  const g4 = comfortFrom(0, 0, 4, 1.0).score;
  assert.ok(g1 < g2 && g2 < g3 && g3 < g4, 'el score debe crecer suavemente con partidas ganadas');
  // Un solo 100% WR no debe disparar el bono al máximo (+15): 1/7 vs 0.5 es ~+14.3% -> ~+8.6 pts de WR + 7.5 de práctica.
  assert.ok(g3 - g2 < 12, `sin salto brusco entre 2 y 3 partidas (Δ=${g3 - g2})`);
});

check('#2 computeEvidenceScore y reorderByEvidence ponderan magnitudes continuas en logit', () => {
  const lookup = {
    roleEdge: (id: string) => {
      if (id === 'Strong') return { edge: 0.04, games: 500 }; // 54% WR
      if (id === 'Slight') return { edge: 0.005, games: 500 }; // 50.5% WR
      return { edge: -0.02, games: 500 }; // 48% WR
    },
    laneEdge: (id: string, _r: Role, enemyId: string) => {
      if (id === 'Slight' && enemyId === 'Rival') return { edge: 0.08, games: 80 }; // counter fuerte 58%
      return null;
    },
  };
  const bStrong = computeEvidenceScore('Strong', 'MID', { enemies: [{ championId: 'Rival', role: 'MID' }] }, lookup);
  const bSlight = computeEvidenceScore('Slight', 'MID', { enemies: [{ championId: 'Rival', role: 'MID' }] }, lookup);
  assert.ok(bStrong.rolePts > 3.5);
  assert.ok(bSlight.lanePts > 6);
  const ordered = reorderByEvidence(
    [mkRec('Weak', 90), mkRec('Strong', 50), mkRec('Slight', 50)],
    'MID',
    1.0,
    { enemies: [{ championId: 'Rival', role: 'MID' }] },
    lookup,
  );
  assert.equal(ordered[0].championId, 'Slight');
  assert.equal(ordered[2].championId, 'Weak');
});

check('#4 computeRecencyWeights da mayor peso a partidas recientes y media 1', () => {
  const day = 86_400_000;
  const now = 1_700_000_000_000;
  const mkEntry = (id: string, ts: number): EvalDraftEntry => ({
    id,
    patch: '16.24',
    timestampMs: ts,
    blueWon: true,
    blue: [],
    red: [],
    blueBans: [],
    redBans: [],
    support: 10,
  });
  const w = computeRecencyWeights([mkEntry('old', now - 14 * day), mkEntry('new', now)], 14, now);
  assert.ok(w[1] > w[0]);
  assert.ok(Math.abs(w[1] / w[0] - 2) < 1e-9, 'con edad=halfLife el reciente vale exactamente el doble');
  assert.ok(Math.abs((w[0] + w[1]) / 2 - 1) < 1e-9, 'media normalizada a 1');
});

check('#3 logisticRecommender activa features extendidas solo bajo opt-in', () => {
  const baseNames = getFeatureNames(DEFAULT_LOGISTIC_FEATURE_CONFIG);
  const extNames = getFeatureNames({
    ...DEFAULT_LOGISTIC_FEATURE_CONFIG,
    fullAttributeFeatures: true,
    allSynergyPairs: true,
  });
  assert.ok(extNames.length > baseNames.length, `ext (${extNames.length}) debe tener más features que base (${baseNames.length})`);
});

check('#6 laneSignals devuelve estimación acotada y ranker determinista', () => {
  const est = estimateLaneSignal10('Ahri', 'MID');
  assert.ok(Number.isFinite(est.score));
  assert.ok(['timeline_matchup', 'timeline_general', 'meta_edge10', 'none'].includes(est.source));
  const ranker = makeMultiTargetLaneRanker({ laneSignalWeight: 0.25 });
  const ranked = ranker({
    draft: {
      bluePicks: [{ role: 'TOP', championId: null, isAssigned: false }],
      redPicks: [{ role: 'MID', championId: 'Syndra', isAssigned: true }],
      blueBans: [],
      redBans: [],
    } as never,
    role: 'MID',
    side: 'BLUE',
    availableCandidates: ['Ahri', 'Lux', 'Orianna'],
    entry: { id: 'e1', patch: '16.24', timestampMs: 0, blueWon: true, blue: [], red: [], blueBans: [], redBans: [], support: 10 },
  });
  assert.equal(ranked.length, 3);
  assert.equal(new Set(ranked).size, 3);
});

check('#8 inferEnemyRoles marginaliza sin repetir roles en una misma asignación', () => {
  const shares: Record<string, Partial<Record<Role, number>>> = {
    A: { MID: 0.9, TOP: 0.1 },
    B: { MID: 0.6, SUPPORT: 0.4 },
  };
  const res = inferEnemyRoles(['A', 'B'], (id, r) => shares[id]?.[r] ?? 0.001);
  assert.equal(res.length, 2);
  assert.equal(res[0].bestRole, 'MID');
  assert.equal(res[1].bestRole, 'SUPPORT');
  const sumA = Object.values(res[0].posteriors).reduce((s, x) => s + x, 0);
  const sumB = Object.values(res[1].posteriors).reduce((s, x) => s + x, 0);
  assert.ok(Math.abs(sumA - 1) < 0.01);
  assert.ok(Math.abs(sumB - 1) < 0.01);
});

check('#9 computeBlindPickSafety distingue campeón seguro, riesgoso y sin muestra', () => {
  const safe = computeBlindPickSafety('SafeChamp', 'TOP', {
    available: () => true,
    field: () => ['E1', 'E2', 'E3'],
    pickRate: () => 5,
    vs: () => ({ winRate: 0.56, raw: 100, games: 100 }),
  });
  assert.equal(safe?.tier, 'SAFE');
  assert.ok((safe?.score ?? 0) >= 54);

  const risky = computeBlindPickSafety('RiskyChamp', 'TOP', {
    available: () => true,
    field: () => ['E1', 'E2', 'E3'],
    pickRate: () => 5,
    vs: (_c, _r, e) => (e === 'E1' ? { winRate: 0.36, raw: 100, games: 100 } : { winRate: 0.48, raw: 100, games: 100 }),
  });
  assert.equal(risky?.tier, 'RISKY');
  assert.equal(risky?.worstCounter?.enemyId, 'E1');

  const missing = computeBlindPickSafety('Unknown', 'TOP', {
    available: () => true,
    field: () => ['E1', 'E2'],
    pickRate: () => 5,
    vs: () => ({ winRate: 0.5, raw: 5, games: 5 }),
  });
  assert.equal(missing, null);
});

check('#10 rankImpactBans ordena por impacto y respeta excluidos', () => {
  const bans = rankImpactBans({
    championIds: ['Ahri', 'Darius', 'Jinx', 'Thresh', 'LeeSin', 'Orianna', 'Yasuo', 'Zed', 'Lulu', 'Kaisa'],
    excludedIds: new Set(['Ahri']),
    limit: 5,
  });
  assert.ok(bans.every((b) => b.championId !== 'Ahri'));
  for (let i = 1; i < bans.length; i++) {
    assert.ok(bans[i - 1].score >= bans[i].score);
  }
});

check('#11 estimateEmpiricalWinProbabilityWithConfidence devuelve rango válido y fuente clara', () => {
  const mine = [
    { championId: 'Darius', role: 'TOP' as Role },
    { championId: 'LeeSin', role: 'JUNGLE' as Role },
    { championId: 'Ahri', role: 'MID' as Role },
    { championId: 'Jinx', role: 'ADC' as Role },
    { championId: 'Thresh', role: 'SUPPORT' as Role },
  ];
  const theirs = [
    { championId: 'Garen', role: 'TOP' as Role },
    { championId: 'Viego', role: 'JUNGLE' as Role },
    { championId: 'Orianna', role: 'MID' as Role },
    { championId: 'Kaisa', role: 'ADC' as Role },
    { championId: 'Lulu', role: 'SUPPORT' as Role },
  ];
  const est = estimateEmpiricalWinProbabilityWithConfidence(mine, theirs);
  assert.ok(est !== null && est.probability >= 0.4 && est.probability <= 0.6);
  assert.ok(est.source === 'empirical_ladder' || est.source === 'deterministic_fallback');
});

console.log(`\ntest_sprint_improvements: ${passed}/${passed} checks passed.`);
