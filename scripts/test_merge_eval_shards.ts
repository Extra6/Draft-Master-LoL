/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * Pruebas automatizadas de scripts/merge_eval_shards.ts (A1, A2, A3, M3, ladderRelations.sha256).
 * Invoca el CLI real mediante execFileSync con directorios temporales en os.tmpdir().
 */

import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

let passed = 0;
function check(name: string, fn: () => void) {
  try {
    fn();
    passed++;
    console.log(`  PASS  ${name}`);
  } catch (err) {
    console.error(`  FAIL  ${name}`);
    console.error(err);
    process.exitCode = 1;
  }
}

function makeCI(n: number, meanDiff: number, sd = 0.1) {
  return {
    n,
    meanDiff,
    sd,
    se: n > 0 ? sd / Math.sqrt(n) : NaN,
    ciLow: n > 0 ? meanDiff - 1.96 * (sd / Math.sqrt(n)) : NaN,
    ciHigh: n > 0 ? meanDiff + 1.96 * (sd / Math.sqrt(n)) : NaN,
  };
}

function makeSlice(
  label: string,
  picks: number,
  meanPercentile: number,
  top1Rate: number,
  winnerMeanPct: number,
  loserMeanPct: number,
  winnerPicks: number | undefined,
  loserPicks: number | undefined,
  nMatches: number
) {
  return {
    label,
    picks,
    meanPercentile,
    top1Rate,
    top3Rate: top1Rate + 0.1,
    top5Rate: top1Rate + 0.2,
    top10Rate: top1Rate + 0.3,
    inRankedRate: 1,
    winnerMeanPct,
    loserMeanPct,
    ...(winnerPicks !== undefined ? { winnerPicks } : {}),
    ...(loserPicks !== undefined ? { loserPicks } : {}),
    winnerMinusLoser: makeCI(nMatches, winnerMeanPct - loserMeanPct),
  };
}

function makeReport(opts: {
  name: string;
  matches: number;
  picks: number;
  meanPercentile: number;
  top1Rate: number;
  avgLatencyMs: number;
  winnerMeanPct: number;
  loserMeanPct: number;
  winnerPicks?: number;
  loserPicks?: number;
  top1Wins: number;
  top1N: number;
  byRole: unknown[];
  byPatch: unknown[];
  bySupport: unknown[];
}) {
  const p = opts.top1N > 0 ? opts.top1Wins / opts.top1N : NaN;
  return {
    name: opts.name,
    matches: opts.matches,
    picks: opts.picks,
    offMetaPicks: 0,
    meanPercentile: opts.meanPercentile,
    meanRank: 10,
    meanPoolSize: 160,
    top1Rate: opts.top1Rate,
    top3Rate: opts.top1Rate + 0.1,
    top5Rate: opts.top1Rate + 0.2,
    top10Rate: opts.top1Rate + 0.3,
    inRankedRate: 1,
    winnerMeanPct: opts.winnerMeanPct,
    loserMeanPct: opts.loserMeanPct,
    ...(opts.winnerPicks !== undefined ? { winnerPicks: opts.winnerPicks } : {}),
    ...(opts.loserPicks !== undefined ? { loserPicks: opts.loserPicks } : {}),
    avgLatencyMs: opts.avgLatencyMs,
    winnerMinusLoser: makeCI(opts.matches, opts.winnerMeanPct - opts.loserMeanPct),
    topKWinRate: [
      { k: 1, n: opts.top1N, wins: opts.top1Wins, winRate: p, ciLow: p - 0.05, ciHigh: p + 0.05 },
    ],
    byRole: opts.byRole,
    byPatch: opts.byPatch,
    bySupport: opts.bySupport,
  };
}

function makeShard(overrides: Record<string, unknown> & { index: number; matchIds: string[]; obsHash: string }) {
  const base = {
    shard: { index: overrides.index, count: 2 },
    testCount: 100,
    engineTestCount: overrides.matchIds.length,
    supportSource: 'holdout_ladderRelations',
    metadataAudit: {
      manifests: { trainManifest: { sha256: 'train_sha_aaa' } },
      ladderMeta: {
        envOverride: '.cache/holdout/ladderMeta.json',
        allowGlobalMeta: false,
        sha256: 'lm_sha_bbb',
      },
      ladderRelations: {
        supportSource: 'holdout_ladderRelations',
        enabled: true,
        sha256: 'lr_sha_ccc',
      },
      proMeta: { disabled: true },
      evalConfig: {
        trainFrac: 0.7,
        maxMatches: 20,
        maxFast: 100,
        minMaster: 6,
        shardCount: 2,
        disableProMeta: true,
        experimentalLogistic: false,
        cutMs: 1700000000000,
      },
    },
    reports: [],
    paired: [],
    partialSweep: [],
    temporalSummary: [],
    commonCohort: {
      manifest: {
        version: 1,
        conditions: { filterViablePool: false, revealK: 9, strictNoHiddenPoolInjection: true },
        matchIds: overrides.matchIds,
        matchIdsSha256: `mid_sha_${overrides.index}`,
        observationCount: overrides.matchIds.length * 10,
        droppedObservationCount: 0,
        observationsSha256: overrides.obsHash,
      },
      systemNames: ['winrate', 'engine'],
      dropped: [],
      reports: [
        makeReport({
          name: 'winrate',
          matches: overrides.matchIds.length,
          picks: overrides.matchIds.length * 10,
          meanPercentile: 0.55,
          top1Rate: 0.05,
          avgLatencyMs: 0.2,
          winnerMeanPct: 0.56,
          loserMeanPct: 0.54,
          winnerPicks: overrides.matchIds.length * 5,
          loserPicks: overrides.matchIds.length * 5,
          top1Wins: 1,
          top1N: 2,
          byRole: [makeSlice('MID', overrides.matchIds.length * 2, 0.55, 0.05, 0.56, 0.54, overrides.matchIds.length, overrides.matchIds.length, overrides.matchIds.length)],
          byPatch: [makeSlice('26.24', overrides.matchIds.length * 10, 0.55, 0.05, 0.56, 0.54, overrides.matchIds.length * 5, overrides.matchIds.length * 5, overrides.matchIds.length)],
          bySupport: [makeSlice('HIGH', overrides.matchIds.length * 10, 0.55, 0.05, 0.56, 0.54, overrides.matchIds.length * 5, overrides.matchIds.length * 5, overrides.matchIds.length)],
        }),
        makeReport({
          name: 'engine',
          matches: overrides.matchIds.length,
          picks: overrides.matchIds.length * 10,
          meanPercentile: 0.52,
          top1Rate: 0.03,
          avgLatencyMs: 10,
          winnerMeanPct: 0.53,
          loserMeanPct: 0.51,
          winnerPicks: overrides.matchIds.length * 5,
          loserPicks: overrides.matchIds.length * 5,
          top1Wins: 1,
          top1N: 2,
          byRole: [makeSlice('MID', overrides.matchIds.length * 2, 0.52, 0.03, 0.53, 0.51, overrides.matchIds.length, overrides.matchIds.length, overrides.matchIds.length)],
          byPatch: [makeSlice('26.24', overrides.matchIds.length * 10, 0.52, 0.03, 0.53, 0.51, overrides.matchIds.length * 5, overrides.matchIds.length * 5, overrides.matchIds.length)],
          bySupport: [makeSlice('HIGH', overrides.matchIds.length * 10, 0.52, 0.03, 0.53, 0.51, overrides.matchIds.length * 5, overrides.matchIds.length * 5, overrides.matchIds.length)],
        }),
      ],
      paired: [
        {
          nameA: 'winrate',
          nameB: 'engine',
          matches: overrides.matchIds.length,
          meanDeltaA: 0.02,
          meanDeltaB: 0.01,
          diffAminusB: makeCI(overrides.matchIds.length, 0.01),
        },
      ],
    },
  };
  return { ...base, ...overrides };
}

function runMerge(tmpDir: string, shards: unknown[]) {
  const shardPaths = shards.map((s, i) => {
    const p = path.join(tmpDir, `shard_${i}.json`);
    fs.writeFileSync(p, JSON.stringify(s, null, 2));
    return p;
  });
  const outPath = path.join(tmpDir, 'merged.json');
  try {
    const stdout = execFileSync(
      'npx',
      ['tsx', 'scripts/merge_eval_shards.ts', '--out', outPath, ...shardPaths],
      { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }
    );
    const merged = fs.existsSync(outPath) ? JSON.parse(fs.readFileSync(outPath, 'utf8')) : null;
    return { status: 0, stdout, stderr: '', merged };
  } catch (err: unknown) {
    const e = err as { status?: number; stdout?: string; stderr?: string };
    return {
      status: e.status ?? 1,
      stdout: e.stdout ?? '',
      stderr: e.stderr ?? '',
      merged: null,
    };
  }
}

function withTmpDir(fn: (dir: string) => void) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'dm-merge-test-'));
  try {
    fn(dir);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
}

console.log('test_merge_eval_shards:');

check('pondera exactamente byRole, byPatch, bySupport, avgLatencyMs y winnerPicks/loserPicks entre shards desbalanceados', () => {
  withTmpDir((dir) => {
    // Shard 0: 100 picks (50 win, 50 lose), valores bajos
    // Shard 1: 300 picks (150 win, 150 lose), valores altos
    // Si se copiara shard 0 o se hiciera promedio simple, fallaría.
    const s0 = makeShard({ index: 0, matchIds: ['M1', 'M2'], obsHash: 'aaa' });
    const s1 = makeShard({ index: 1, matchIds: ['M3', 'M4', 'M5'], obsHash: 'bbb' });

    s0.commonCohort.manifest.observationCount = 100;
    s0.commonCohort.reports[0] = makeReport({
      name: 'winrate',
      matches: 10,
      picks: 100,
      meanPercentile: 0.40,
      top1Rate: 0.10,
      avgLatencyMs: 2,
      winnerMeanPct: 0.42,
      loserMeanPct: 0.38,
      winnerPicks: 40,
      loserPicks: 60,
      top1Wins: 4,
      top1N: 10,
      byRole: [makeSlice('MID', 20, 0.20, 0.10, 0.25, 0.15, 8, 12, 10)],
      byPatch: [makeSlice('26.24', 100, 0.40, 0.10, 0.42, 0.38, 40, 60, 10)],
      bySupport: [makeSlice('HIGH', 100, 0.40, 0.10, 0.42, 0.38, 40, 60, 10)],
    });

    s1.commonCohort.manifest.observationCount = 300;
    s1.commonCohort.reports[0] = makeReport({
      name: 'winrate',
      matches: 30,
      picks: 300,
      meanPercentile: 0.80,
      top1Rate: 0.50,
      avgLatencyMs: 10,
      winnerMeanPct: 0.82,
      loserMeanPct: 0.78,
      winnerPicks: 160,
      loserPicks: 140,
      top1Wins: 18,
      top1N: 30,
      byRole: [makeSlice('MID', 80, 0.70, 0.50, 0.75, 0.65, 42, 38, 30)],
      byPatch: [makeSlice('26.24', 300, 0.80, 0.50, 0.82, 0.78, 160, 140, 30)],
      bySupport: [makeSlice('HIGH', 300, 0.80, 0.50, 0.82, 0.78, 160, 140, 30)],
    });

    const res = runMerge(dir, [s1, s0]); // desordenados a propósito
    assert.equal(res.status, 0, res.stderr);
    const wr = res.merged.commonCohort.reports.find((r: { name: string }) => r.name === 'winrate');

    assert.equal(wr.picks, 400);
    assert.ok(Math.abs(wr.meanPercentile - (0.4 * 100 + 0.8 * 300) / 400) < 1e-9);
    assert.ok(Math.abs(wr.top1Rate - (0.1 * 100 + 0.5 * 300) / 400) < 1e-9);
    assert.ok(Math.abs(wr.avgLatencyMs - (2 * 100 + 10 * 300) / 400) < 1e-9);
    assert.ok(Math.abs(wr.winnerMeanPct - (0.42 * 40 + 0.82 * 160) / 200) < 1e-9);
    assert.ok(Math.abs(wr.loserMeanPct - (0.38 * 60 + 0.78 * 140) / 200) < 1e-9);
    assert.equal(wr.winnerPicks, 200);
    assert.equal(wr.loserPicks, 200);
    assert.equal(wr.topKWinRate[0].n, 40);
    assert.equal(wr.topKWinRate[0].wins, 22);

    const mid = wr.byRole.find((x: { label: string }) => x.label === 'MID');
    assert.equal(mid.picks, 100);
    assert.ok(Math.abs(mid.meanPercentile - (0.2 * 20 + 0.7 * 80) / 100) < 1e-9);
    assert.ok(Math.abs(mid.top1Rate - (0.1 * 20 + 0.5 * 80) / 100) < 1e-9);
    assert.ok(Math.abs(mid.winnerMeanPct - (0.25 * 8 + 0.75 * 42) / 50) < 1e-9);
    assert.ok(Math.abs(mid.loserMeanPct - (0.15 * 12 + 0.65 * 38) / 50) < 1e-9);
    assert.equal(mid.mergedShards, 2);

    const p2624 = wr.byPatch.find((x: { label: string }) => x.label === '26.24');
    assert.equal(p2624.picks, 400);
    assert.ok(Math.abs(p2624.meanPercentile - 0.70) < 1e-9);

    const supHigh = wr.bySupport.find((x: { label: string }) => x.label === 'HIGH');
    assert.equal(supHigh.picks, 400);
    assert.ok(Math.abs(supHigh.meanPercentile - 0.70) < 1e-9);

    // Manifiesto honesto: shardObservationManifestsSha256 existe y NO observationsSha256
    assert.ok(typeof res.merged.commonCohort.manifest.shardObservationManifestsSha256 === 'string');
    assert.equal(res.merged.metadataAudit.ladderRelations.sha256, 'lr_sha_ccc');
    assert.equal(res.merged.metadataAudit.ladderRelations.enabled, true);
    assert.equal(res.merged.commonCohort.manifest.observationsSha256, undefined);
    assert.match(res.stdout, /top1Rate=/);
    assert.match(res.stdout, /topKWinRate/);
    assert.match(res.stdout, /NO es accuracy/);
    assert.match(res.stdout, /LEGADO \/ DIAGNÓSTICO SEPARADO/);
  });
});

check('preserva dropped[] con shardIndex y devuelve null (NaN en JSON) para side means legados sin winnerPicks bajo drops parciales', () => {
  withTmpDir((dir) => {
    const s0 = makeShard({ index: 0, matchIds: ['M1'], obsHash: 'aaa' });
    const s1 = makeShard({ index: 1, matchIds: ['M2'], obsHash: 'bbb' });

    s0.commonCohort.manifest.observationCount = 8;
    s0.commonCohort.manifest.droppedObservationCount = 2;
    s0.commonCohort.dropped = [
      { key: 'M1|BLUE|TOP', matchId: 'M1', side: 'BLUE', role: 'TOP', failedSystem: 'engine', reason: 'boom1' },
      { key: 'M1|BLUE|MID', matchId: 'M1', side: 'BLUE', role: 'MID', failedSystem: 'engine', reason: 'boom2' },
    ];
    // Simula shard legado sin winnerPicks/loserPicks en el reporte de engine
    delete (s0.commonCohort.reports[1] as { winnerPicks?: number }).winnerPicks;
    delete (s0.commonCohort.reports[1] as { loserPicks?: number }).loserPicks;

    s1.commonCohort.manifest.observationCount = 9;
    s1.commonCohort.manifest.droppedObservationCount = 1;
    s1.commonCohort.dropped = [
      { key: 'M2|RED|ADC', matchId: 'M2', side: 'RED', role: 'ADC', failedSystem: 'engine', reason: 'boom3' },
    ];

    const res = runMerge(dir, [s0, s1]);
    assert.equal(res.status, 0, res.stderr);
    assert.equal(res.merged.commonCohort.manifest.droppedObservationCount, 3);
    assert.equal(res.merged.commonCohort.dropped.length, 3);
    assert.deepEqual(
      res.merged.commonCohort.dropped.map((d: { shardIndex: number; key: string }) => [d.shardIndex, d.key]),
      [
        [0, 'M1|BLUE|TOP'],
        [0, 'M1|BLUE|MID'],
        [1, 'M2|RED|ADC'],
      ]
    );
    const eng = res.merged.commonCohort.reports.find((r: { name: string }) => r.name === 'engine');
    // JSON.stringify(NaN) === null
    assert.equal(eng.winnerMeanPct, null);
    assert.equal(eng.loserMeanPct, null);
  });
});

const rejectionCases: Array<{ name: string; mutate: (s1: ReturnType<typeof makeShard>) => void; expectedStderr: RegExp }> = [
  {
    name: 'rechaza trainManifest.sha256 distinto (exit 2)',
    mutate: (s1) => { s1.metadataAudit.manifests.trainManifest.sha256 = 'train_sha_DIFFERENT'; },
    expectedStderr: /trainManifest\.sha256/,
  },
  {
    name: 'rechaza supportSource distinto (exit 2)',
    mutate: (s1) => { s1.supportSource = 'bundled_ladderRelations'; },
    expectedStderr: /supportSource/,
  },
  {
    name: 'rechaza ladderMeta.envOverride distinto (exit 2)',
    mutate: (s1) => { s1.metadataAudit.ladderMeta.envOverride = 'otro/ladderMeta.json'; },
    expectedStderr: /ladderMeta\.envOverride/,
  },
  {
    name: 'rechaza ladderMeta.allowGlobalMeta distinto (exit 2)',
    mutate: (s1) => { s1.metadataAudit.ladderMeta.allowGlobalMeta = true; },
    expectedStderr: /ladderMeta\.allowGlobalMeta/,
  },
  {
    name: 'rechaza ladderMeta.sha256 distinto (exit 2)',
    mutate: (s1) => { s1.metadataAudit.ladderMeta.sha256 = 'lm_sha_DIFFERENT'; },
    expectedStderr: /ladderMeta\.sha256/,
  },
  {
    name: 'rechaza ladderRelations.sha256 distinto aunque supportSource sea idéntico (exit 2)',
    mutate: (s1) => { s1.metadataAudit.ladderRelations.sha256 = 'lr_sha_DIFFERENT'; },
    expectedStderr: /ladderRelations\.sha256/,
  },
  {
    name: 'rechaza ladderRelations.sha256 ausente en un shard cuando otro lo tiene (exit 2)',
    mutate: (s1) => { s1.metadataAudit.ladderRelations.sha256 = null as unknown as string; },
    expectedStderr: /ladderRelations\.sha256/,
  },
  {
    name: 'rechaza proMeta.disabled distinto (exit 2)',
    mutate: (s1) => { s1.metadataAudit.proMeta.disabled = false; },
    expectedStderr: /proMeta\.disabled/,
  },
  {
    name: 'rechaza evalConfig distinto (exit 2)',
    mutate: (s1) => { s1.metadataAudit.evalConfig.maxMatches = 99; },
    expectedStderr: /evalConfig/,
  },
  {
    name: 'rechaza testCount distinto (exit 2)',
    mutate: (s1) => { s1.testCount = 101; },
    expectedStderr: /testCount/,
  },
  {
    name: 'rechaza matchIds solapados (exit 2)',
    mutate: (s1) => { s1.commonCohort.manifest.matchIds = ['M1', 'M9']; },
    expectedStderr: /solapamiento/,
  },
  {
    name: 'rechaza dropped.length !== droppedObservationCount (exit 2)',
    mutate: (s1) => {
      s1.commonCohort.manifest.droppedObservationCount = 2;
      s1.commonCohort.dropped = [];
    },
    expectedStderr: /dropped\.length/,
  },
  {
    name: 'rechaza conditions de commonCohort distintas (exit 2)',
    mutate: (s1) => { s1.commonCohort.manifest.conditions.revealK = 5; },
    expectedStderr: /condiciones/,
  },
  {
    name: 'rechaza systemNames de commonCohort distintos (exit 2)',
    mutate: (s1) => { s1.commonCohort.systemNames = ['winrate', 'random']; },
    expectedStderr: /conjuntos de sistemas/,
  },
];

for (const tc of rejectionCases) {
  check(tc.name, () => {
    withTmpDir((dir) => {
      const s0 = makeShard({ index: 0, matchIds: ['M1', 'M2'], obsHash: 'aaa' });
      const s1 = makeShard({ index: 1, matchIds: ['M3', 'M4'], obsHash: 'bbb' });
      tc.mutate(s1);
      const res = runMerge(dir, [s0, s1]);
      assert.equal(res.status, 2, `esperaba exit 2, obtuvo ${res.status} (stderr=${res.stderr})`);
      assert.match(res.stderr, tc.expectedStderr);
    });
  });
}

check('12 shards con igual ladderRelations.sha256 (bytes reales) se fusionan; 1 distinto aborta (exit 2)', () => {
  withTmpDir((dir) => {
    const fileA = path.join(dir, 'relA.json');
    const fileB = path.join(dir, 'relB.json');
    // Mismo JSON lógico, bytes distintos (espacio final distinto) → SHA-256 distinto
    fs.writeFileSync(fileA, '{"meta":{"entries":1},"relations":{"a":{}}}');
    fs.writeFileSync(fileB, '{"meta":{"entries":1},"relations":{"a":{}}} ');
    const shaA = crypto.createHash('sha256').update(fs.readFileSync(fileA)).digest('hex');
    const shaB = crypto.createHash('sha256').update(fs.readFileSync(fileB)).digest('hex');
    assert.notEqual(shaA, shaB);
    assert.notEqual(shaA, crypto.createHash('sha256').update(fileA).digest('hex'));

    const shardsOk = Array.from({ length: 12 }, (_, i) => {
      const s = makeShard({ index: i, matchIds: [`M_${i}_1`, `M_${i}_2`], obsHash: `obs_${i}` });
      s.shard.count = 12;
      s.metadataAudit.ladderRelations.sha256 = shaA;
      return s;
    });
    const okRes = runMerge(dir, shardsOk);
    assert.equal(okRes.status, 0, okRes.stderr);
    assert.equal(okRes.merged.shards, 12);
    assert.equal(okRes.merged.metadataAudit.ladderRelations.sha256, shaA);

    const shardsBad = shardsOk.map((s, i) => {
      const copy = JSON.parse(JSON.stringify(s));
      if (i === 11) copy.metadataAudit.ladderRelations.sha256 = shaB;
      return copy;
    });
    const badRes = runMerge(dir, shardsBad);
    assert.equal(badRes.status, 2);
    assert.match(badRes.stderr, /ladderRelations\.sha256/);
  });
});

check('archivo ladderRelations.json ausente: estado explícito y consistente entre shards (enabled=false, sha256=null)', () => {
  withTmpDir((dir) => {
    const s0 = makeShard({ index: 0, matchIds: ['M1'], obsHash: 'aaa' });
    const s1 = makeShard({ index: 1, matchIds: ['M2'], obsHash: 'bbb' });
    for (const s of [s0, s1]) {
      s.supportSource = 'disabled_missing_holdout_relations';
      s.metadataAudit.ladderRelations = {
        supportSource: 'disabled_missing_holdout_relations',
        enabled: false,
        sha256: null as unknown as string,
      };
    }
    const res = runMerge(dir, [s0, s1]);
    assert.equal(res.status, 0, res.stderr);
    assert.equal(res.merged.metadataAudit.ladderRelations.enabled, false);
    assert.equal(res.merged.metadataAudit.ladderRelations.sha256, null);
    assert.equal(res.merged.supportSource, 'disabled_missing_holdout_relations');

    // Mezclar enabled=true con enabled=false falla con exit 2
    s1.metadataAudit.ladderRelations.enabled = true;
    const mismatch = runMerge(dir, [s0, s1]);
    assert.equal(mismatch.status, 2);
    assert.match(mismatch.stderr, /ladderRelations\.enabled/);
  });
});

check('archivo holdout/ladderRelations.json inválido aborta eval_recommender.ts (exit 2)', () => {
  withTmpDir((dir) => {
    const metaPath = path.join(dir, 'ladderMeta.json');
    fs.writeFileSync(metaPath, JSON.stringify({ meta: {}, champions: { Orianna: { n: 10, w: 5, roles: {}, roleWins: {} } } }));
    fs.writeFileSync(path.join(dir, 'cut.json'), JSON.stringify({ cutMs: 1700000000000 }));
    fs.writeFileSync(path.join(dir, 'ladderRelations.json'), '{invalid json');
    let exitCode = 0;
    let stderr = '';
    try {
      execFileSync(
        'npx',
        ['tsx', 'scripts/eval_recommender.ts', '--holdout-dir', dir, '--dir', path.join(dir, 'no_cache')],
        {
          encoding: 'utf8',
          stdio: ['ignore', 'pipe', 'pipe'],
          env: { ...process.env, DM_LADDER_META_FILE: metaPath },
        }
      );
    } catch (err: unknown) {
      const e = err as { status?: number; stderr?: string };
      exitCode = e.status ?? 1;
      stderr = e.stderr ?? '';
    }
    assert.equal(exitCode, 2, `esperaba exit 2, obtuvo ${exitCode} (stderr=${stderr})`);
    assert.match(stderr, /ladderRelations\.json inválido/);
  });
});

console.log(`\ntest_merge_eval_shards: ${passed}/${passed} checks passed.`);
