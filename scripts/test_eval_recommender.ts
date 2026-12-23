/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * Pruebas unitarias sintéticas de src/research/recommenderEval.ts (Etapa 0).
 * Verifica la métrica clave Δpct (ganador - perdedor) con un set sintético
 * donde la verdad de terreno es conocida de antemano.
 */

import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import type { Champion, Role } from '../src/types';
import {
  makeRelationRanker,
  computePairTrainingStats, splitTrainTest,
  buildMaskedDraft,
  computeRankAndPercentile,
  computeTrainingRoleStats,
  evaluatePaired,
  evaluateRecommender,
  EVAL_ROLES,
  makePopularityRanker,
  makeRandomRanker,
  makeRoleWinrateRanker,
  makeHybridRanker,
  buildTemporalWindows,
  sampleEvenly,
  shardEntries,
  poolPairedDiffCI,
  setPickExporter,
  dedupeAndSortChronologically,
  makeCachedRanker,
  buildCommonObservations,
  buildEvaluationManifest,
  assertComparableManifests,
  evaluateCommonCohort,
  type PickExportRecord,
  type EvalDraftEntry,
} from '../src/research/recommenderEval';
import { ladderChampionEdgeWithShrink } from '../src/companion/recommendMode';
import {
  proChampion,
  proLaneMatchup,
  proPriority,
  proTopPriority,
  proFirstRotationBaseline,
  getProBlueWinRate,
  getProMetaProvenance,
} from '../src/utils/proMeta';
import {
  loadRawBundledOrOverrideLadderData,
  resetLadderMetaFileCacheForTest,
  validateLadderMetaShape,
} from '../src/engines/evidence/empiricalPolicy';
import { getBuilderRecommendationsDeterministic } from '../src/engines/autonomousDraftEngine';
import { OFFICIAL_173_CHAMPIONS } from '../src/utils/officialChampionsData';

const STRONG_BY_ROLE: Record<Role, string> = {
  TOP: 'Malphite',
  JUNGLE: 'Sejuani',
  MID: 'Orianna',
  ADC: 'Jinx',
  SUPPORT: 'Lulu',
};

const WEAK_BY_ROLE: Record<Role, string> = {
  TOP: 'Teemo',
  JUNGLE: 'Shaco',
  MID: 'Katarina',
  ADC: 'Vayne',
  SUPPORT: 'Sona',
};

const POOL_BY_ROLE: Record<Role, string[]> = {
  TOP: ['Malphite', 'Ornn', 'Garen', 'Darius', 'Teemo'],
  JUNGLE: ['Sejuani', 'LeeSin', 'Viego', 'Elise', 'Shaco'],
  MID: ['Orianna', 'Ahri', 'Syndra', 'Yasuo', 'Katarina'],
  ADC: ['Jinx', 'Caitlyn', 'Ezreal', 'Kaisa', 'Vayne'],
  SUPPORT: ['Lulu', 'Thresh', 'Nautilus', 'Nami', 'Sona'],
};

const MINI_ROSTER: Champion[] = Object.entries(POOL_BY_ROLE).flatMap(([role, ids]) =>
  ids.map((id) => ({
    id,
    name: id,
    title: '',
    tags: role === 'ADC' ? ['Marksman'] : role === 'SUPPORT' ? ['Support'] : ['Fighter'],
    image: '',
  }))
) as Champion[];

function buildSyntheticMatches(count: number): EvalDraftEntry[] {
  const out: EvalDraftEntry[] = [];
  for (let i = 0; i < count; i++) {
    const blueIsWinner = i % 2 === 0;
    const winnerSlots = EVAL_ROLES.map((role) => ({
      role,
      championId: i % 3 === 0 ? STRONG_BY_ROLE[role] : POOL_BY_ROLE[role][1],
    }));
    const loserSlots = EVAL_ROLES.map((role) => ({
      role,
      championId: i % 3 === 0 ? WEAK_BY_ROLE[role] : POOL_BY_ROLE[role][3],
    }));
    out.push({
      id: `syn_${i}`,
      blue: blueIsWinner ? winnerSlots : loserSlots,
      red: blueIsWinner ? loserSlots : winnerSlots,
      blueBans: ['Zed'],
      redBans: ['Riven'],
      blueWon: blueIsWinner,
      timestampMs: 1_000_000 + i * 1000,
      patch: i < count / 2 ? '26.23' : '26.24',
      support: 10 + (i % 3) * 50,
    });
  }
  return out;
}

function run(): void {
  let passed = 0;
  const check = (name: string, fn: () => void) => {
    fn();
    passed++;
    console.log(`  PASS: ${name}`);
  };

  const matches = buildSyntheticMatches(60);

  check('sampleEvenly: determinista, ordenada, sin repetidos y respeta n', () => {
    const xs = Array.from({ length: 1000 }, (_, i) => i);
    const a = sampleEvenly(xs, 100);
    assert.equal(a.length, 100);
    assert.deepEqual(a, sampleEvenly(xs, 100));
    assert.ok(a.every((v, i) => i === 0 || v > a[i - 1]));
    assert.ok(a[99] > 900 && a[0] === 0, 'cubre todo el rango temporal');
    assert.deepEqual(sampleEvenly(xs, 5000), xs);
    assert.deepEqual(sampleEvenly(xs, 0), []);
  });

  check('shardEntries: partes disjuntas que cubren todo; poolPairedDiffCI reproduce el IC de la muestra completa', () => {
    const xs = Array.from({ length: 500 }, (_, i) => i);
    const parts = [0, 1, 2, 3].map((i) => shardEntries(xs, i, 4));
    assert.equal(parts.reduce((s, p) => s + p.length, 0), 500);
    assert.equal(new Set(parts.flat()).size, 500);
    const ci = (v: number[]) => {
      const n = v.length, m = v.reduce((a, b) => a + b, 0) / n;
      const se = Math.sqrt(v.reduce((a, b) => a + (b - m) ** 2, 0) / (n - 1) / n);
      return { meanDiff: m, se, ciLow: m - 1.959963984540054 * se, ciHigh: m + 1.959963984540054 * se, n };
    };
    const diffs = xs.map((i) => Math.sin(i * 1.7) * 3 + (i % 7) * 0.2);
    const full = ci(diffs);
    const pooled = poolPairedDiffCI([0, 1, 2, 3].map((k) => ci(shardEntries(diffs, k, 4))));
    for (const key of ['meanDiff', 'se', 'ciLow', 'ciHigh'] as const) assert.ok(Math.abs(full[key] - pooled[key]) < 1e-9, key);
    assert.equal(pooled.n, 500);
    assert.equal(poolPairedDiffCI([]).n, 0);
  });

  check('computeRankAndPercentile exacto y cola no rankeada insesgada', () => {
    const r1 = computeRankAndPercentile('A', ['A', 'B', 'C', 'D', 'E'], 5);
    assert.equal(r1.rank, 1);
    assert.equal(r1.percentile, 1);
    assert.equal(r1.inRanked, true);

    const rLast = computeRankAndPercentile('E', ['A', 'B', 'C', 'D', 'E'], 5);
    assert.equal(rLast.rank, 5);
    assert.equal(rLast.percentile, 0);

    const rTail = computeRankAndPercentile('Z', [], 11);
    assert.equal(rTail.inRanked, false);
    assert.equal(rTail.rank, 6);
    assert.equal(rTail.percentile, 0.5);
  });

  check('Oráculo perfecto obtiene Δpct(W−L) > 0 con IC95% > 0 y bans excluidos', () => {
    const oracleRanker = ({ role, availableCandidates }: { role: Role; availableCandidates: string[] }) => {
      assert.ok(!availableCandidates.includes('Zed'), 'Zed baneado no debe estar disponible');
      assert.ok(!availableCandidates.includes('Riven'), 'Riven baneada no debe estar disponible');
      const order = POOL_BY_ROLE[role];
      return [...availableCandidates].sort((a, b) => order.indexOf(a) - order.indexOf(b));
    };

    const rep = evaluateRecommender('Oráculo', matches, MINI_ROSTER, oracleRanker, { filterViablePool: false });
    assert.equal(rep.matches, 60);
    assert.equal(rep.picks, 600);
    assert.deepEqual(rep.topKWinRate.map((t) => t.k), [1, 3, 5, 10]);
    for (let i = 1; i < rep.topKWinRate.length; i++) assert.ok(rep.topKWinRate[i].n >= rep.topKWinRate[i - 1].n, 'n del top K es no decreciente');
    for (const t of rep.topKWinRate) if (t.n > 0) assert.ok(t.ciLow <= t.winRate && t.winRate <= t.ciHigh && t.wins <= t.n);
    assert.ok(rep.winnerMeanPct > rep.loserMeanPct);
    assert.ok(rep.winnerMinusLoser.ciLow > 0, `IC95% inferior debe ser > 0, obtenido ${rep.winnerMinusLoser.ciLow}`);
    assert.equal(rep.byRole.length, 5);
    assert.equal(rep.byPatch.length, 2);
    assert.equal(rep.bySupport.length, 3);
  });

  check('Anti-oráculo obtiene Δpct(W−L) < 0 con IC95% < 0', () => {
    const antiRanker = ({ role, availableCandidates }: { role: Role; availableCandidates: string[] }) => {
      const order = [...POOL_BY_ROLE[role]].reverse();
      return [...availableCandidates].sort((a, b) => order.indexOf(a) - order.indexOf(b));
    };
    const rep = evaluateRecommender('Anti-oráculo', matches, MINI_ROSTER, antiRanker, { filterViablePool: false });
    assert.ok(rep.winnerMinusLoser.ciHigh < 0, `IC95% superior debe ser < 0, obtenido ${rep.winnerMinusLoser.ciHigh}`);
  });

  check('Baseline de winrate de rol aprende la verdad en entrenamiento y supera al azar', () => {
    const stats = computeTrainingRoleStats(matches.slice(0, 30), 10);
    const wrRep = evaluateRecommender('WR rol', matches.slice(30), MINI_ROSTER, makeRoleWinrateRanker(stats), { filterViablePool: false });
    const rndRep = evaluateRecommender('Azar', matches.slice(30), MINI_ROSTER, makeRandomRanker(42), { filterViablePool: false });
    const popRep = evaluateRecommender('Pop', matches.slice(30), MINI_ROSTER, makePopularityRanker(stats), { filterViablePool: false });

    assert.ok(wrRep.winnerMinusLoser.ciLow > 0, 'WR rol debe separar ganadores de perdedores');
    assert.ok(Math.abs(rndRep.meanPercentile - 0.5) < 0.1, `Azar debe rondar 50%, obtenido ${rndRep.meanPercentile}`);
    assert.ok(Math.abs(rndRep.winnerMinusLoser.meanDiff) < 0.1);
    assert.ok(Number.isFinite(popRep.meanPercentile));
  });

  check('buildMaskedDraft oculta solo el pick objetivo y preserva los otros 9 + bans', () => {
    const m = matches[0];
    const masked = buildMaskedDraft(m, 'BLUE', 'MID');
    assert.equal(masked.bluePicks.find((s) => s.role === 'MID')?.championId, null);
    assert.equal(masked.bluePicks.filter((s) => s.championId).length, 4);
    assert.equal(masked.redPicks.filter((s) => s.championId).length, 5);
    assert.deepEqual(masked.blueBans, ['Zed']);
    assert.deepEqual(masked.redBans, ['Riven']);
  });

  check('Ranker vacío degrada sin sesgo (percentil = 0.5, Δpct = 0)', () => {
    const rep = evaluateRecommender('Vacío', matches, MINI_ROSTER, () => [], { filterViablePool: false });
    assert.equal(rep.meanPercentile, 0.5);
    assert.equal(rep.inRankedRate, 0);
    assert.equal(rep.winnerMinusLoser.meanDiff, 0);
  });

  check('splitTrainTest: sin fuga (train < corte ≤ test) y respeta el máximo de prueba', () => {
    const es = Array.from({ length: 100 }, (_, i) => ({ id: `e${i}`, timestampMs: 1000 + i }));
    const h = splitTrainTest(es, { cutMs: 1070, trainFrac: 0.7, maxTest: 20 });
    assert.equal(h.trainEntries.length, 70);
    assert.equal(h.testEntries.length, 20);
    const trainIds = new Set(h.trainEntries.map((e) => e.id));
    assert.ok(h.testEntries.every((e) => !trainIds.has(e.id) && e.timestampMs >= 1070), 'ninguna partida de prueba entrena un baseline');
    const f = splitTrainTest([...es].reverse(), { trainFrac: 0.7, maxTest: 1000 });
    assert.equal(f.trainEntries.length + f.testEntries.length, 100);
    assert.ok(Math.max(...f.trainEntries.map((e) => e.timestampMs)) < Math.min(...f.testEntries.map((e) => e.timestampMs)));
  });

  check('Rankers de cruce/sinergia: calculados solo con entrenamiento, contraídos, deterministas y sin datos = winrate de rol', () => {
    const mk = (id: string, blue: [string, string][], red: [string, string][], blueWon: boolean) => ({
      id, blue: blue.map(([role, championId]) => ({ role: role as never, championId })), red: red.map(([role, championId]) => ({ role: role as never, championId })),
      blueBans: [], redBans: [], blueWon, timestampMs: Number(id.replace(/\D/g, '')) || 1, patch: '26.24', support: 1,
    });
    // Ahri gana siempre contra Zed en MID (40 partidas) y pierde siempre contra Yone (40 partidas)
    const train = [
      ...Array.from({ length: 40 }, (_, i) => mk(`t${i}`, [['MID', 'Ahri']], [['MID', 'Zed']], true)),
      ...Array.from({ length: 40 }, (_, i) => mk(`u${i}`, [['MID', 'Ahri']], [['MID', 'Yone']], false)),
    ] as never[];
    const rs = computeTrainingRoleStats(train, 40);
    const ps = computePairTrainingStats(train);
    const rk = makeRelationRanker(rs, ps, { lane: true });
    const draftVs = (opp: string) => ({ bluePicks: [{ championId: null, role: 'MID', isAssigned: false }], redPicks: [{ championId: opp, role: 'MID', isAssigned: true }], blueBans: [], redBans: [], turnIndex: 9, playerSide: 'BLUE' }) as never;
    const cand = ['Ahri', 'Orianna'];
    const vsZed = rk({ draft: draftVs('Zed'), role: 'MID', side: 'BLUE', availableCandidates: cand, entry: train[0] });
    const vsYone = rk({ draft: draftVs('Yone'), role: 'MID', side: 'BLUE', availableCandidates: cand, entry: train[0] });
    assert.deepEqual(vsZed, ['Ahri', 'Orianna'], 'contra Zed el cruce favorece a Ahri');
    assert.deepEqual(vsYone, ['Orianna', 'Ahri'], 'contra Yone el cruce la perjudica');
    assert.deepEqual(rk({ draft: draftVs('Zed'), role: 'MID', side: 'BLUE', availableCandidates: cand, entry: train[0] }), vsZed, 'determinista');
    const none = rk({ draft: draftVs('Nasus'), role: 'MID', side: 'BLUE', availableCandidates: cand, entry: train[0] });
    const plain = makeRoleWinrateRanker(rs)({ draft: draftVs('Nasus'), role: 'MID', side: 'BLUE', availableCandidates: cand, entry: train[0] });
    assert.deepEqual(none, plain, 'sin datos de cruce = winrate de rol');
  });

  check('evaluatePaired: par idéntico da diff=0 con IC incluyendo 0; ranker superior da diff > 0', () => {
    const oracle = ({ role, availableCandidates }: { role: Role; availableCandidates: string[] }) => {
      const order = POOL_BY_ROLE[role];
      return [...availableCandidates].sort((a, b) => order.indexOf(a) - order.indexOf(b));
    };
    const anti = ({ role, availableCandidates }: { role: Role; availableCandidates: string[] }) => {
      const order = [...POOL_BY_ROLE[role]].reverse();
      return [...availableCandidates].sort((a, b) => order.indexOf(a) - order.indexOf(b));
    };
    const same = evaluatePaired('oracle', 'oracle', matches, MINI_ROSTER, oracle, oracle, { filterViablePool: false });
    assert.equal(same.diffAminusB.meanDiff, 0);
    assert.ok(same.diffAminusB.ciLow <= 0 && same.diffAminusB.ciHigh >= 0, 'IC debe contener 0');
    assert.equal(same.matches, matches.length);

    const better = evaluatePaired('oracle', 'anti', matches, MINI_ROSTER, oracle, anti, { filterViablePool: false });
    assert.ok(better.diffAminusB.meanDiff > 0);
    assert.ok(better.diffAminusB.ciLow > 0, `oracle debe superar significativamente a anti, obtenido ${better.diffAminusB.ciLow}`);
  });

  check('revealK: determinista, respeta k en {0, 3, 6, 9} y nunca revela el pick enmascarado', () => {
    const m = matches[0];
    for (const k of [0, 3, 6, 9]) {
      const d1 = buildMaskedDraft(m, 'RED', 'ADC', k);
      const d2 = buildMaskedDraft(m, 'RED', 'ADC', k);
      assert.deepEqual(d1, d2, `revealK=${k} debe ser determinista`);
      const visibleCount = [...d1.bluePicks, ...d1.redPicks].filter((s) => s.championId !== null).length;
      assert.equal(visibleCount, k, `revealK=${k} debe mostrar exactamente ${k} picks`);
      assert.equal(d1.redPicks.find((s) => s.role === 'ADC')?.championId, null, `revealK=${k} nunca revela el pick enmascarado`);
    }
  });

  check('U3 edgeShrink: 3 partidas a 100% WR no supera a 400 partidas a 56% WR (tanto en recomendador como en eval)', () => {
    // 1) En ladderChampionEdgeWithShrink (minGames=30, totalK = 40 + k)
    const mockStats = (id: string) =>
      id === 'Tiny' ? { games: 3, wins: 3, winRate: 1 } : id === 'Solid' ? { games: 400, wins: 224, winRate: 0.56 } : null;
    for (const k of [10, 30, 100]) {
      const eTiny = ladderChampionEdgeWithShrink('Tiny', 'MID', k, mockStats) ?? 0;
      const eSolid = ladderChampionEdgeWithShrink('Solid', 'MID', k, mockStats) ?? 0;
      assert.equal(ladderChampionEdgeWithShrink('Tiny', 'MID', k, mockStats), null, `k=${k}: Tiny (<30) debe devolver null`);
      assert.ok(eSolid > eTiny, `k=${k}: Solid (${eSolid}) debe superar a Tiny (${eTiny})`);
    }
    // 2) En makeRoleWinrateRanker con extraShrinkK (sin corte minGames)
    const stats = {
      entries: new Map([
        ['tiny|MID', { games: 3, wins: 3 }],
        ['solid|MID', { games: 400, wins: 224 }],
      ]),
      priorGames: 40,
      priorWinRate: 0.5,
    };
    const dummyDraft = { bluePicks: [], redPicks: [], blueBans: [], redBans: [], turnIndex: 0, playerSide: 'BLUE' as const };
    for (const k of [10, 30, 100]) {
      const ranked = makeRoleWinrateRanker(stats, { extraShrinkK: k })({
        draft: dummyDraft, role: 'MID', side: 'BLUE', availableCandidates: ['Tiny', 'Solid'], entry: matches[0],
      });
      assert.deepEqual(ranked, ['Solid', 'Tiny'], `extraShrinkK=${k}: 3/3 (100%) no debe superar a 400 (56%)`);
    }
  });

  check('U4 hybrid75+relations y buildTemporalWindows funcionan de forma determinista', () => {
    const rs = computeTrainingRoleStats(matches.slice(0, 30), 40);
    const ps = computePairTrainingStats(matches.slice(0, 30));
    const dummyEngine = ({ availableCandidates }: { availableCandidates: string[] }) => [...availableCandidates].reverse();
    const h75Lane = makeHybridRanker(dummyEngine, makeRelationRanker(rs, ps, { lane: true }), 0.75);
    const h75Both = makeHybridRanker(dummyEngine, makeRelationRanker(rs, ps, { lane: true, synergy: true }), 0.75);
    const repLane = evaluateRecommender('h75+lane', matches.slice(30), MINI_ROSTER, h75Lane, { filterViablePool: false, revealK: 6 });
    const repBoth = evaluateRecommender('h75+lane+syn', matches.slice(30), MINI_ROSTER, h75Both, { filterViablePool: false, revealK: 6 });
    assert.ok(Number.isFinite(repLane.meanPercentile) && Number.isFinite(repBoth.meanPercentile));

    // Parches suficientes -> separa por parche
    const wPatch = buildTemporalWindows(matches, { targetWindows: 3, minPerWindow: 10 });
    assert.equal(wPatch.length, 2);
    assert.equal(wPatch[0].kind, 'patch');
    // Un solo parche -> divide en 3 ventanas cronológicas
    const singlePatch = matches.map((m) => ({ ...m, patch: '26.24' }));
    const wChrono = buildTemporalWindows(singlePatch, { targetWindows: 3, minPerWindow: 10 });
    assert.equal(wChrono.length, 3);
    assert.equal(wChrono[0].kind, 'chronological');
    assert.equal(wChrono.reduce((s, w) => s + w.entries.length, 0), singlePatch.length);
  });

  check('Exportador por pick: un registro por pick, reconstructible sin fuga, no altera las métricas y se puede quitar', () => {
    const ranker = ({ role, availableCandidates }: { role: Role; availableCandidates: string[] }) => {
      const order = POOL_BY_ROLE[role];
      return [...availableCandidates].sort((a, b) => order.indexOf(a) - order.indexOf(b));
    };
    const base = evaluateRecommender('X', matches, MINI_ROSTER, ranker, { filterViablePool: false });
    const recs: PickExportRecord[] = [];
    setPickExporter((r) => recs.push(r));
    const withExp = evaluateRecommender('X', matches, MINI_ROSTER, ranker, { filterViablePool: false, scope: 'full', pickOrderMode: 'simulated' });
    const partialRecs: PickExportRecord[] = [];
    setPickExporter((r) => partialRecs.push(r));
    evaluateRecommender('X', matches.slice(0, 2), MINI_ROSTER, ranker, { filterViablePool: false, revealK: 3, scope: 'partialSweep' });
    setPickExporter(null);
    assert.equal(recs.length, withExp.picks);
    assert.deepEqual(withExp.winnerMinusLoser, base.winnerMinusLoser);
    assert.ok(recs.every((r) => {
      const targetSide = r.side === 'BLUE' ? r.visibleBlue : r.visibleRed;
      const targetSlot = targetSide.find((s) => s.role === r.role);
      const visCount = [...r.visibleBlue, ...r.visibleRed].filter((s) => s.championId !== null).length;
      return r.ranker === 'X' && r.visiblePicks === 9 && visCount === 9 && targetSlot?.championId === null
        && r.revealK === 9 && r.pickOrderMode === 'simulated' && r.scope === 'full'
        && typeof r.inRanked === 'boolean' && Array.isArray(r.blueBans) && Array.isArray(r.redBans)
        && r.top5.length <= 5 && r.percentile >= 0 && r.percentile <= 1;
    }));
    assert.ok(partialRecs.every((r) => r.scope === 'partialSweep' && r.revealK === 3 && r.visiblePicks === 3
      && [...r.visibleBlue, ...r.visibleRed].filter((s) => s.championId !== null).length === 3
      && (r.side === 'BLUE' ? r.visibleBlue : r.visibleRed).find((s) => s.role === r.role)?.championId === null));
    const n0 = recs.length;
    evaluateRecommender('X', matches, MINI_ROSTER, ranker, { filterViablePool: false });
    assert.equal(recs.length, n0, 'sin exportador no se registra nada');
  });

  check('dedupeAndSortChronologically: invariante al orden, elimina duplicados y rechaza timestamps inválidos', () => {
    const raw = [
      { id: 'm3', timestampMs: 200 },
      { id: 'm2', timestampMs: 100 },
      { id: 'm1', timestampMs: 100 },
      { id: 'm2', timestampMs: 100 },
      { id: 'bad0', timestampMs: 0 },
      { id: 'badNeg', timestampMs: -5 },
      { id: 'badNaN', timestampMs: Number.NaN },
    ];
    const forward = dedupeAndSortChronologically(raw, { requirePositiveTimestamp: true });
    const reversed = dedupeAndSortChronologically([...raw].reverse(), { requirePositiveTimestamp: true });
    assert.equal(forward.duplicateCount, 1);
    assert.equal(forward.invalidTimestampCount, 3);
    assert.deepEqual(forward.entries.map((e) => e.id), ['m1', 'm2', 'm3']);
    assert.deepEqual(reversed.entries.map((e) => e.id), forward.entries.map((e) => e.id));

    const keepZero = dedupeAndSortChronologically(raw, { requirePositiveTimestamp: false });
    assert.equal(keepZero.invalidTimestampCount, 1, 'NaN sigue siendo inválido aunque requirePositiveTimestamp=false');
    assert.equal(keepZero.entries.some((e) => e.id === 'bad0'), true);
  });

  check('splitTrainTest: tie-break determinista por id cuando timestampMs empata', () => {
    const tied = [
      { id: 'c', timestampMs: 500 },
      { id: 'a', timestampMs: 500 },
      { id: 'd', timestampMs: 500 },
      { id: 'b', timestampMs: 500 },
      { id: 'e', timestampMs: 600 },
      { id: 'f', timestampMs: 700 },
    ];
    const s1 = splitTrainTest(tied, { trainFrac: 0.5, maxTest: 10 });
    const s2 = splitTrainTest([...tied].reverse(), { trainFrac: 0.5, maxTest: 10 });
    assert.deepEqual(s1.trainEntries.map((e) => e.id), s2.trainEntries.map((e) => e.id));
    assert.deepEqual(s1.testEntries.map((e) => e.id), s2.testEntries.map((e) => e.id));
    assert.deepEqual(s1.trainEntries.map((e) => e.id), ['a', 'b', 'c']);
    assert.deepEqual(s1.testEntries.map((e) => e.id), ['d', 'e', 'f']);
  });

  check('makeCachedRanker: reutiliza exactamente el mismo estado visible y no colisiona entre revealK distintos', () => {
    let calls = 0;
    const inner = ({ draft, availableCandidates }: { draft: ReturnType<typeof buildMaskedDraft>; availableCandidates: string[] }) => {
      calls++;
      const visibleCount = [...draft.bluePicks, ...draft.redPicks].filter((s) => s.championId !== null).length;
      return visibleCount >= 6 ? [...availableCandidates] : [...availableCandidates].reverse();
    };
    const cached = makeCachedRanker(inner);
    const e = matches[0];
    const d3 = buildMaskedDraft(e, 'BLUE', 'MID', 3);
    const d9 = buildMaskedDraft(e, 'BLUE', 'MID', 9);
    const cands = ['Orianna', 'Ahri', 'Syndra'];

    const r3a = cached({ draft: d3, role: 'MID', side: 'BLUE', availableCandidates: cands, entry: e });
    const r3b = cached({ draft: d3, role: 'MID', side: 'BLUE', availableCandidates: cands, entry: e });
    const r9a = cached({ draft: d9, role: 'MID', side: 'BLUE', availableCandidates: cands, entry: e });
    const r9b = cached({ draft: d9, role: 'MID', side: 'BLUE', availableCandidates: cands, entry: e });

    assert.equal(calls, 2, 'debe evaluar una sola vez cada estado visible distinto');
    assert.deepEqual(r3a, ['Syndra', 'Ahri', 'Orianna']);
    assert.deepEqual(r3b, r3a);
    assert.deepEqual(r9a, ['Orianna', 'Ahri', 'Syndra']);
    assert.deepEqual(r9b, r9a);
  });

  check('top10Rate está poblado y cumple monotonicidad top1 <= top3 <= top5 <= top10', () => {
    const ranker = ({ role, availableCandidates }: { role: Role; availableCandidates: string[] }) => {
      const order = POOL_BY_ROLE[role];
      return [...availableCandidates].sort((a, b) => order.indexOf(a) - order.indexOf(b));
    };
    const rep = evaluateRecommender('OracleTop10', matches, MINI_ROSTER, ranker, { filterViablePool: false });
    assert.ok(Number.isFinite(rep.top10Rate) && rep.top10Rate >= 0 && rep.top10Rate <= 1);
    assert.ok(rep.top1Rate <= rep.top3Rate && rep.top3Rate <= rep.top5Rate && rep.top5Rate <= rep.top10Rate);
    for (const s of [...rep.byRole, ...rep.byPatch, ...rep.bySupport]) {
      if (s.picks === 0) {
        assert.ok(Number.isNaN(s.top10Rate));
      } else {
        assert.ok(Number.isFinite(s.top10Rate));
        assert.ok(s.top1Rate <= s.top3Rate && s.top3Rate <= s.top5Rate && s.top5Rate <= s.top10Rate);
      }
    }
  });

  check('buildEvaluationManifest determinista y assertComparableManifests rechaza muestras/estados/pools/condiciones distintas', () => {
    const cond = { filterViablePool: false, revealK: 9, pickOrderMode: 'simulated' as const, strictNoHiddenPoolInjection: true };
    const subset = matches.slice(0, 6);
    const obsA = buildCommonObservations(subset, MINI_ROSTER, cond);
    const obsB = buildCommonObservations([...subset].reverse(), MINI_ROSTER, cond);
    const mA = buildEvaluationManifest(obsA, cond);
    const mB = buildEvaluationManifest(obsB, cond);
    assert.equal(mA.matchIdsSha256, mB.matchIdsSha256);
    assert.equal(mA.observationsSha256, mB.observationsSha256);
    assert.doesNotThrow(() => assertComparableManifests(mA, mB));

    // Distintos Match IDs
    const mDiffMatch = buildEvaluationManifest(buildCommonObservations(matches.slice(1, 7), MINI_ROSTER, cond), cond);
    assert.throws(() => assertComparableManifests(mA, mDiffMatch), /Match IDs distintos/);

    // Distinta cantidad de observaciones
    const mDiffCount = buildEvaluationManifest(obsA.slice(0, obsA.length - 1), cond);
    assert.throws(() => assertComparableManifests(mA, mDiffCount), /cantidad de observaciones distinta/);

    // Distinto revealK (condición)
    const condK6 = { ...cond, revealK: 6 };
    const mDiffCond = buildEvaluationManifest(buildCommonObservations(subset, MINI_ROSTER, condK6), condK6);
    assert.throws(() => assertComparableManifests(mA, mDiffCond), /condiciones distintas/);

    // Distinto estado visible / pick oculto (mismos matchIds y cantidad, contenido alterado)
    const altered = subset.map((e, i) =>
      i === 0 ? { ...e, blueBans: ['Aatrox'] } : e
    );
    const mDiffState = buildEvaluationManifest(buildCommonObservations(altered, MINI_ROSTER, cond), cond);
    assert.throws(() => assertComparableManifests(mA, mDiffState), /estados visibles|candidatos/);

    // Distinto rol/pool de candidatos (simulado alterando candidatesHash de una observación)
    const alteredObs = obsA.map((o, i) => (i === 0 ? { ...o, observationHash: '0'.repeat(64) } : o));
    const mDiffHash = buildEvaluationManifest(alteredObs, cond);
    assert.throws(() => assertComparableManifests(mA, mDiffHash), /estados visibles|candidatos/);
  });

  check('evaluateCommonCohort: intersección estricta ante fallos, sin mutación de candidatos y pares sobre misma muestra', () => {
    const subset = matches.slice(0, 6);
    const seenPools = new Map<string, string[]>();
    const mutatingSys = ({ entry, side, role, availableCandidates }: { entry: EvalDraftEntry; side: string; role: Role; availableCandidates: string[] }) => {
      const k = `${entry.id}|${side}|${role}`;
      seenPools.set(k, [...availableCandidates]);
      const copy = [...availableCandidates];
      // Intenta mutar el arreglo recibido para verificar copia defensiva
      availableCandidates.reverse();
      availableCandidates.pop();
      return copy;
    };
    const failingOnOne = ({ entry, side, role, availableCandidates }: { entry: EvalDraftEntry; side: string; role: Role; availableCandidates: string[] }) => {
      const k = `${entry.id}|${side}|${role}`;
      assert.deepEqual(availableCandidates, seenPools.get(k), 'todos los sistemas deben recibir exactamente el mismo pool sin mutación');
      if (entry.id === subset[0].id && side === 'BLUE' && role === 'MID') {
        throw new Error('fallo simulado');
      }
      return [...availableCandidates].reverse();
    };
    const oracleSys = ({ role, availableCandidates }: { role: Role; availableCandidates: string[] }) => {
      const order = POOL_BY_ROLE[role];
      return [...availableCandidates].sort((a, b) => order.indexOf(a) - order.indexOf(b));
    };

    const coh = evaluateCommonCohort(
      subset,
      MINI_ROSTER,
      [
        { name: 'mutating', ranker: mutatingSys },
        { name: 'failing', ranker: failingOnOne },
        { name: 'oracle', ranker: oracleSys },
      ],
      { filterViablePool: false, revealK: 9, strictNoHiddenPoolInjection: true }
    );

    assert.equal(coh.dropped.length, 1);
    assert.equal(coh.dropped[0].failedSystem, 'failing');
    assert.equal(coh.manifest.droppedObservationCount, 1);
    assert.equal(coh.manifest.observationCount, subset.length * 10 - 1);
    assert.ok(coh.reports.every((r) => r.picks === coh.manifest.observationCount), 'todos los sistemas deben reportar exactamente el mismo número de picks');
    assert.equal(coh.paired.length, 3, 'debe generar todos los pares C(3,2)');
    assert.ok(coh.paired.every((p) => p.matches === subset.length));
  });

  check('DM_DISABLE_PRO_META=1 desactiva limpiamente proMeta sin alterar el modo por defecto (M1)', () => {
    const prev = process.env.DM_DISABLE_PRO_META;
    try {
      delete process.env.DM_DISABLE_PRO_META;
      assert.equal(getProMetaProvenance().disabled, false);
      assert.ok(proTopPriority(3).length > 0, 'en modo normal proMeta devuelve prioridades');
      const enabledFirstRot = proFirstRotationBaseline();
      const enabledBlueWr = getProBlueWinRate();

      // Alternar 1 -> unset -> 1 no debe envenenar ninguna caché
      process.env.DM_DISABLE_PRO_META = '1';
      assert.equal(getProMetaProvenance().disabled, true);
      assert.equal(proChampion('Rumble'), null);
      assert.equal(proPriority('Rumble'), null);
      assert.equal(proLaneMatchup('TOP', 'Rumble', 'Aatrox'), null);
      assert.deepEqual(proTopPriority(5), []);
      assert.equal(proFirstRotationBaseline(), 0.5);
      assert.equal(getProBlueWinRate(), 0.5);

      delete process.env.DM_DISABLE_PRO_META;
      assert.equal(proFirstRotationBaseline(), enabledFirstRot, 'no debe quedar cacheado 0.5 al reactivar proMeta');
      assert.equal(getProBlueWinRate(), enabledBlueWr);

      process.env.DM_DISABLE_PRO_META = '1';
      assert.equal(proFirstRotationBaseline(), 0.5);
      assert.equal(getProBlueWinRate(), 0.5);

      // Integración con el motor determinista (getBuilderRecommendationsDeterministic)
      const draftState = {
        bluePicks: [],
        redPicks: [{ championId: 'Aatrox', role: 'TOP' as Role, isAssigned: true }],
        blueBans: ['LeeSin'],
        redBans: ['Orianna'],
        turnIndex: 1,
        playerSide: 'BLUE' as const,
      };
      const recsDisabledA = getBuilderRecommendationsDeterministic(draftState, 'TOP', OFFICIAL_173_CHAMPIONS, undefined, 'BLUE', { maxPickRecs: 10 }).recommendations;
      const recsDisabledB = getBuilderRecommendationsDeterministic(draftState, 'TOP', OFFICIAL_173_CHAMPIONS, undefined, 'BLUE', { maxPickRecs: 10 }).recommendations;
      assert.ok(recsDisabledA.length > 0, 'el motor debe devolver recomendaciones válidas con proMeta desactivado');
      assert.deepEqual(
        recsDisabledA.map((r) => r.championId),
        recsDisabledB.map((r) => r.championId),
        'la ejecución con DM_DISABLE_PRO_META=1 debe ser determinista'
      );
      assert.equal(getProMetaProvenance().disabled, true);
    } finally {
      if (prev === undefined) delete process.env.DM_DISABLE_PRO_META;
      else process.env.DM_DISABLE_PRO_META = prev;
    }
  });

  check('C1: loadRawBundledOrOverrideLadderData nunca hace fallback silencioso a bundledData ante archivo inválido', () => {
    const prev = process.env.DM_LADDER_META_FILE;
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'dm-c1-test-'));
    const sentinel = { meta: { source: 'GLOBAL_SENTINEL' }, champions: { Aatrox: { n: 1 } } };
    try {
      resetLadderMetaFileCacheForTest();
      delete process.env.DM_LADDER_META_FILE;
      assert.equal(loadRawBundledOrOverrideLadderData(sentinel), sentinel);

      // (a) Archivo inexistente
      const missingPath = path.join(tmpDir, 'does_not_exist.json');
      process.env.DM_LADDER_META_FILE = missingPath;
      resetLadderMetaFileCacheForTest();
      assert.throws(() => loadRawBundledOrOverrideLadderData(sentinel), /no existe físicamente/);

      // (b) JSON corrupto
      const corruptPath = path.join(tmpDir, 'corrupt.json');
      fs.writeFileSync(corruptPath, '{not valid json');
      process.env.DM_LADDER_META_FILE = corruptPath;
      resetLadderMetaFileCacheForTest();
      assert.throws(() => loadRawBundledOrOverrideLadderData(sentinel), /JSON corrupto/);

      // (c) Estructura inválida: objeto vacío y champions vacío
      const emptyObjPath = path.join(tmpDir, 'empty_obj.json');
      fs.writeFileSync(emptyObjPath, JSON.stringify({}));
      process.env.DM_LADDER_META_FILE = emptyObjPath;
      resetLadderMetaFileCacheForTest();
      assert.throws(() => loadRawBundledOrOverrideLadderData(sentinel), /falta objeto 'meta'/);
      assert.throws(() => validateLadderMetaShape([], 'arr'), /se esperaba un objeto/);

      const emptyChampsPath = path.join(tmpDir, 'empty_champs.json');
      fs.writeFileSync(emptyChampsPath, JSON.stringify({ meta: {}, champions: {} }));
      process.env.DM_LADDER_META_FILE = emptyChampsPath;
      resetLadderMetaFileCacheForTest();
      assert.throws(() => loadRawBundledOrOverrideLadderData(sentinel), /'champions' está vacío/);

      // (d) Archivo válido devuelve el override (no el sentinel global)
      const validOverride = { meta: { source: 'HOLDOUT_OK' }, champions: { Orianna: { n: 10, w: 5, roles: {}, roleWins: {} } } };
      const validPath = path.join(tmpDir, 'valid.json');
      fs.writeFileSync(validPath, JSON.stringify(validOverride));
      process.env.DM_LADDER_META_FILE = validPath;
      resetLadderMetaFileCacheForTest();
      const loaded = loadRawBundledOrOverrideLadderData(sentinel);
      assert.notEqual(loaded, sentinel);
      assert.deepEqual(loaded, validOverride);
    } finally {
      resetLadderMetaFileCacheForTest();
      if (prev === undefined) delete process.env.DM_LADDER_META_FILE;
      else process.env.DM_LADDER_META_FILE = prev;
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  });

  console.log(`\ntest_eval_recommender: ${passed}/${passed} checks passed.`);
}

run();
