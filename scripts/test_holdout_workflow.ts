/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * Pruebas estáticas del workflow `.github/workflows/recommender-eval.yml` y
 * pruebas CLI reales de `scripts/holdout_manifest.ts` (incluyendo data lineage
 * de `.cache/ladder`, `.cache/master` y `patchChanges.json`) + `merge_eval_shards.ts`.
 *
 * IMPORTANTE: valida el YAML y los scripts locales; NO equivale a una ejecución real de GitHub Actions.
 */

import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import crypto from 'node:crypto';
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

function runCli(args: string[]) {
  try {
    const stdout = execFileSync('npx', ['tsx', ...args], {
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'pipe'],
    });
    return { status: 0, stdout, stderr: '' };
  } catch (err: unknown) {
    const e = err as { status?: number; stdout?: string; stderr?: string };
    return { status: e.status ?? 1, stdout: e.stdout ?? '', stderr: e.stderr ?? '' };
  }
}

function withTmpDir(fn: (dir: string) => void) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'dm-holdout-wf-'));
  try {
    fn(dir);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
}

function writeSampleHoldout(dir: string, refDate = '2026-12-23') {
  fs.writeFileSync(
    path.join(dir, 'ladderMeta.json'),
    JSON.stringify({ meta: { refDate, patches: { '26.24': 100 } }, champions: { Orianna: { n: 10, w: 5, roles: {}, roleWins: {} } } })
  );
  fs.writeFileSync(
    path.join(dir, 'ladderRelations.json'),
    JSON.stringify({ meta: { refDate, entries: 1 }, relations: { 'Orianna|MID': { E: {}, A: {} } } })
  );
  fs.writeFileSync(
    path.join(dir, 'cut.json'),
    JSON.stringify({ cutMs: 1766448000000, trainMatches: 100, trainFrac: 0.7 })
  );
}

function writeSampleSourceDirs(baseDir: string, opts?: { matchPayload?: string; masterPuuids?: string[]; patchChanges?: string }) {
  const ladderDir = path.join(baseDir, 'ladder');
  const masterDir = path.join(baseDir, 'master');
  const euwDir = path.join(ladderDir, 'EUW1');
  fs.mkdirSync(euwDir, { recursive: true });
  fs.mkdirSync(masterDir, { recursive: true });
  fs.writeFileSync(
    path.join(euwDir, 'EUW1_1001.json'),
    opts?.matchPayload ?? JSON.stringify({ metadata: { matchId: 'EUW1_1001' }, info: { gameVersion: '16.24.1', participants: [] } })
  );
  fs.writeFileSync(
    path.join(masterDir, 'EUW1.json'),
    JSON.stringify({ region: 'EUW1', fetchedAt: '2026-12-23T00:00:00Z', puuids: opts?.masterPuuids ?? ['p1', 'p2'] })
  );
  const patchChangesFile = path.join(baseDir, 'patchChanges.json');
  fs.writeFileSync(patchChangesFile, opts?.patchChanges ?? JSON.stringify({ patches: ['26.24'], champions: {}, items: {} }));
  return { ladderDir, masterDir, patchChangesFile };
}

console.log('test_holdout_workflow (estático YAML + CLI real de manifiesto y data lineage; NO es ejecución real de Actions):');

const wf = fs.readFileSync('.github/workflows/recommender-eval.yml', 'utf8');

function extractJob(yaml: string, jobName: string): string {
  const startRe = new RegExp(`^  ${jobName}:`, 'm');
  const m = startRe.exec(yaml);
  assert.ok(m, `no se encontró el job ${jobName} en recommender-eval.yml`);
  const rest = yaml.slice(m.index);
  const next = rest.slice(1).search(/^  [a-z_]+:/m);
  return next >= 0 ? rest.slice(0, next + 1) : rest;
}

check('workflow genera el holdout exactamente una vez en prepare_holdout y exporta cache_matched_key', () => {
  const reprocessMatches = wf.match(/reprocess_ladder_cache\.ts/g) ?? [];
  assert.equal(reprocessMatches.length, 1, `reprocess_ladder_cache.ts debe aparecer 1 sola vez (encontradas: ${reprocessMatches.length})`);
  const prepareJob = extractJob(wf, 'prepare_holdout');
  assert.match(prepareJob, /reprocess_ladder_cache\.ts --train-frac 0\.7 --out-dir \.cache\/holdout/);
  assert.match(prepareJob, /cache_matched_key: \$\{\{ steps\.restore_cache\.outputs\.cache-matched-key \}\}/);
  assert.match(prepareJob, /holdout_manifest\.ts write/);
  assert.match(prepareJob, /--ladder-dir \.cache\/ladder/);
  assert.match(prepareJob, /--master-dir \.cache\/master/);
  assert.match(prepareJob, /--cache-key "\$CACHE_KEY"/);
  assert.match(prepareJob, /--patch-changes src\/data\/patchChanges\.json/);
  assert.match(prepareJob, /actions\/upload-artifact@v4/);
  assert.match(prepareJob, /path: \.cache\/holdout/);
  assert.match(prepareJob, /if-no-files-found: error/);
  assert.match(prepareJob, /retention-days: \d+/);
});

check('ningún shard regenera el holdout ni usa restore-keys: fijan la clave exacta de prepare_holdout y verifican sourceData', () => {
  const evalJob = extractJob(wf, 'evaluate');
  const mergeJob = extractJob(wf, 'merge');
  assert.doesNotMatch(evalJob, /reprocess_ladder_cache\.ts/);
  assert.doesNotMatch(mergeJob, /reprocess_ladder_cache\.ts/);
  assert.doesNotMatch(evalJob, /restore-keys:/, 'evaluate NO debe usar restore-keys (debe fijar la clave exacta)');
  assert.match(evalJob, /needs: \[plan, prepare_holdout\]/);
  assert.match(evalJob, /key: \$\{\{ needs\.prepare_holdout\.outputs\.cache_matched_key \}\}/);
  assert.match(evalJob, /fail-on-cache-miss: true/);
  assert.match(evalJob, /actions\/download-artifact@v4/);
  assert.match(evalJob, /name: \$\{\{ needs\.prepare_holdout\.outputs\.artifact_name \}\}/);
  assert.match(evalJob, /holdout_manifest\.ts verify/);
  assert.match(evalJob, /--expected-cache-key "\$\{\{ needs\.prepare_holdout\.outputs\.cache_matched_key \}\}"/);
  assert.match(evalJob, /--require-source-data/);
  assert.match(evalJob, /--ladder-dir \.cache\/ladder/);
  assert.match(evalJob, /--master-dir \.cache\/master/);
  assert.match(evalJob, /--holdout-manifest \.cache\/holdout\/holdout_manifest\.json/);
  assert.match(evalJob, /DM_LADDER_META_FILE: \.cache\/holdout\/ladderMeta\.json/);
  assert.match(evalJob, /if \[ -z "\$EXP_KEY" \] \|\| \[ "\$GOT_KEY" != "\$EXP_KEY" \]/);
  assert.match(mergeJob, /merge_eval_shards\.ts --require-holdout-provenance/);
  // Secuencia estricta: restore -> download -> verify -> eval
  const iRestore = evalJob.indexOf('actions/cache/restore@v4');
  const iDownload = evalJob.indexOf('actions/download-artifact@v4');
  const iVerify = evalJob.indexOf('holdout_manifest.ts verify');
  const iEval = evalJob.indexOf('eval_recommender.ts');
  assert.ok(iRestore > 0 && iRestore < iDownload && iDownload < iVerify && iVerify < iEval);
});

check('inputs del workflow respetan configuración de primera evaluación (max 800, shards 12, max_fast 20000, log OFF, disable_pro_meta ON)', () => {
  assert.match(wf, /max:[\s\S]*?default: '800'/);
  assert.match(wf, /shards:[\s\S]*?default: '12'/);
  assert.match(wf, /max_fast:[\s\S]*?default: '20000'/);
  assert.match(wf, /experimental_logistic:[\s\S]*?default: false/);
  assert.match(wf, /disable_pro_meta:[\s\S]*?default: true/);
  assert.match(wf, /DIS_PRO: \$\{\{ \(github\.event\.inputs\.disable_pro_meta == 'false'\) && 'false' \|\| 'true' \}\}/);
  assert.match(wf, /DM_DISABLE_PRO_META: \$\{\{ \(github\.event\.inputs\.disable_pro_meta == 'false'\) && '' \|\| '1' \}\}/);
});

check('dos versiones diferentes de caché (mismo matchId/conteo, distintos bytes o master) generan identidades sourceData distintas', () => {
  withTmpDir((dir) => {
    const h1 = path.join(dir, 'h1');
    const h2 = path.join(dir, 'h2');
    const h3 = path.join(dir, 'h3');
    fs.mkdirSync(h1);
    fs.mkdirSync(h2);
    fs.mkdirSync(h3);
    writeSampleHoldout(h1);
    writeSampleHoldout(h2);
    writeSampleHoldout(h3);

    const srcA = writeSampleSourceDirs(path.join(dir, 'srcA'));
    // Mismo matchId y cantidad de archivos, distinto contenido JSON en .cache/ladder
    const srcB = writeSampleSourceDirs(path.join(dir, 'srcB'), {
      matchPayload: JSON.stringify({ metadata: { matchId: 'EUW1_1001' }, info: { gameVersion: '16.24.1', participants: ['x'] } }),
    });
    // Mismo .cache/ladder, distinta lista .cache/master
    const srcC = writeSampleSourceDirs(path.join(dir, 'srcC'), {
      masterPuuids: ['p1', 'p2', 'p3'],
    });

    for (const [h, s, key] of [
      [h1, srcA, 'ladder-v1'],
      [h2, srcB, 'ladder-v1'],
      [h3, srcC, 'ladder-v1'],
    ] as const) {
      const r = runCli([
        'scripts/holdout_manifest.ts', 'write',
        '--dir', h, '--artifact-name', 'art-1', '--train-frac', '0.7', '--run-id', '1',
        '--ladder-dir', s.ladderDir, '--master-dir', s.masterDir, '--cache-key', key, '--patch-changes', s.patchChangesFile,
      ]);
      assert.equal(r.status, 0, r.stderr);
    }

    const m1 = JSON.parse(fs.readFileSync(path.join(h1, 'holdout_manifest.json'), 'utf8'));
    const m2 = JSON.parse(fs.readFileSync(path.join(h2, 'holdout_manifest.json'), 'utf8'));
    const m3 = JSON.parse(fs.readFileSync(path.join(h3, 'holdout_manifest.json'), 'utf8'));

    assert.notEqual(m1.sourceData.ladderSha256, m2.sourceData.ladderSha256);
    assert.notEqual(m1.sourceData.digestSha256, m2.sourceData.digestSha256);
    assert.equal(m1.sourceData.ladderSha256, m3.sourceData.ladderSha256);
    assert.notEqual(m1.sourceData.masterSha256, m3.sourceData.masterSha256);
    assert.notEqual(m1.sourceData.digestSha256, m3.sourceData.digestSha256);
  });
});

check('un shard con otra caché, 1 byte modificado o archivo agregado/eliminado falla verify antes de evaluar (exit 2)', () => {
  withTmpDir((dir) => {
    const hDir = path.join(dir, 'holdout');
    fs.mkdirSync(hDir);
    writeSampleHoldout(hDir);
    const src = writeSampleSourceDirs(path.join(dir, 'src'));

    const w = runCli([
      'scripts/holdout_manifest.ts', 'write',
      '--dir', hDir, '--artifact-name', 'recommender-holdout-55', '--train-frac', '0.7', '--run-id', '55',
      '--ladder-dir', src.ladderDir, '--master-dir', src.masterDir, '--cache-key', 'ladder-exact-v1', '--patch-changes', src.patchChangesFile,
    ]);
    assert.equal(w.status, 0, w.stderr);

    // Caso válido exacto
    const ok = runCli([
      'scripts/holdout_manifest.ts', 'verify',
      '--dir', hDir, '--expected-artifact-name', 'recommender-holdout-55', '--expected-run-id', '55', '--expected-train-frac', '0.7',
      '--ladder-dir', src.ladderDir, '--master-dir', src.masterDir, '--expected-cache-key', 'ladder-exact-v1',
      '--patch-changes', src.patchChangesFile, '--require-source-data',
    ]);
    assert.equal(ok.status, 0, ok.stderr);

    // Otra clave de caché
    const badKey = runCli([
      'scripts/holdout_manifest.ts', 'verify',
      '--dir', hDir, '--ladder-dir', src.ladderDir, '--master-dir', src.masterDir,
      '--expected-cache-key', 'ladder-exact-v2', '--require-source-data',
    ]);
    assert.equal(badKey.status, 2);
    assert.match(badKey.stderr, /cacheKey no coincide/);

    // 1 byte alterado en .cache/ladder/EUW1/EUW1_1001.json
    const matchPath = path.join(src.ladderDir, 'EUW1', 'EUW1_1001.json');
    const origMatch = fs.readFileSync(matchPath);
    fs.writeFileSync(matchPath, Buffer.concat([origMatch, Buffer.from(' ')]));
    const badLadder = runCli([
      'scripts/holdout_manifest.ts', 'verify',
      '--dir', hDir, '--ladder-dir', src.ladderDir, '--master-dir', src.masterDir,
      '--patch-changes', src.patchChangesFile, '--require-source-data',
    ]);
    assert.equal(badLadder.status, 2);
    assert.match(badLadder.stderr, /\.cache\/ladder no coincide/);
    fs.writeFileSync(matchPath, origMatch);

    // Archivo extra en .cache/ladder
    const extraPath = path.join(src.ladderDir, 'EUW1', 'EUW1_9999.json');
    fs.writeFileSync(extraPath, '{}');
    const extraFile = runCli([
      'scripts/holdout_manifest.ts', 'verify',
      '--dir', hDir, '--ladder-dir', src.ladderDir, '--master-dir', src.masterDir,
      '--patch-changes', src.patchChangesFile, '--require-source-data',
    ]);
    assert.equal(extraFile.status, 2);
    assert.match(extraFile.stderr, /\.cache\/ladder no coincide/);
    fs.unlinkSync(extraPath);

    // 1 byte alterado en .cache/master/EUW1.json
    const masterPath = path.join(src.masterDir, 'EUW1.json');
    const origMaster = fs.readFileSync(masterPath);
    fs.writeFileSync(masterPath, Buffer.concat([origMaster, Buffer.from(' ')]));
    const badMaster = runCli([
      'scripts/holdout_manifest.ts', 'verify',
      '--dir', hDir, '--ladder-dir', src.ladderDir, '--master-dir', src.masterDir,
      '--patch-changes', src.patchChangesFile, '--require-source-data',
    ]);
    assert.equal(badMaster.status, 2);
    assert.match(badMaster.stderr, /\.cache\/master no coincide/);
    fs.writeFileSync(masterPath, origMaster);

    // 1 byte alterado en ladderRelations.json dentro del holdout
    const relPath = path.join(hDir, 'ladderRelations.json');
    const origRel = fs.readFileSync(relPath);
    fs.writeFileSync(relPath, Buffer.concat([origRel, Buffer.from(' ')]));
    const badRel = runCli(['scripts/holdout_manifest.ts', 'verify', '--dir', hDir]);
    assert.equal(badRel.status, 2);
    assert.match(badRel.stderr, /ladderRelations\.json alterado/);
    fs.writeFileSync(relPath, origRel);

    // Confirmar que manifest.files coincide byte a byte con sha256 real
    const hm = JSON.parse(fs.readFileSync(path.join(hDir, 'holdout_manifest.json'), 'utf8'));
    for (const f of ['ladderMeta.json', 'ladderRelations.json', 'cut.json']) {
      assert.equal(hm.files[f].sha256, crypto.createHash('sha256').update(fs.readFileSync(path.join(hDir, f))).digest('hex'));
    }
  });
});

check('12 shards en distintos días UTC con la misma procedencia se fusionan OK; distinta sourceData o cacheKey aborta (exit 2)', () => {
  withTmpDir((dir) => {
    const hDir = path.join(dir, 'holdout');
    fs.mkdirSync(hDir);
    writeSampleHoldout(hDir, '2026-12-23');
    const src = writeSampleSourceDirs(path.join(dir, 'src'));
    assert.equal(
      runCli([
        'scripts/holdout_manifest.ts', 'write',
        '--dir', hDir, '--artifact-name', 'recommender-holdout-77', '--train-frac', '0.7', '--run-id', '77',
        '--ladder-dir', src.ladderDir, '--master-dir', src.masterDir, '--cache-key', 'ladder-exact-77', '--patch-changes', src.patchChangesFile,
      ]).status,
      0
    );
    const hm = JSON.parse(fs.readFileSync(path.join(hDir, 'holdout_manifest.json'), 'utf8'));

    const makeMinimalShard = (idx: number, mid: string, startedAtUtc: string, haOverride?: Record<string, unknown>, sdOverride?: Record<string, unknown>) => ({
      shard: { index: idx, count: 12 },
      startedAtUtc,
      testCount: 10,
      engineTestCount: 1,
      supportSource: 'holdout_isolated (.cache/holdout/ladderRelations.json)',
      metadataAudit: {
        manifests: { trainManifest: { sha256: 't_sha' } },
        ladderMeta: { envOverride: '.cache/holdout/ladderMeta.json', allowGlobalMeta: false, sha256: hm.files['ladderMeta.json'].sha256 },
        ladderRelations: { supportSource: 'holdout_isolated (.cache/holdout/ladderRelations.json)', enabled: true, sha256: hm.files['ladderRelations.json'].sha256 },
        holdoutArtifact: {
          artifactName: hm.artifactName,
          workflowRunId: hm.workflowRunId,
          refDate: hm.refDate,
          trainFrac: hm.trainFrac,
          manifestSha256: hm.manifestSha256,
          sourceData: { ...hm.sourceData, ...sdOverride },
          ...haOverride,
        },
        proMeta: { disabled: true },
        evalConfig: { trainFrac: 0.7, maxMatches: 800, maxFast: 20000, minMaster: 6, shardCount: 12, disableProMeta: true, experimentalLogistic: false, cutMs: hm.cutMs },
      },
      reports: [],
      paired: [],
      partialSweep: [],
      temporalSummary: [],
      commonCohort: {
        manifest: {
          version: 1,
          conditions: { filterViablePool: false, revealK: 9, strictNoHiddenPoolInjection: true },
          matchIds: [mid],
          matchIdsSha256: mid,
          observationCount: 10,
          droppedObservationCount: 0,
          observationsSha256: `obs_${idx}`,
        },
        systemNames: ['winrate'],
        dropped: [],
        reports: [],
        paired: [],
      },
    });

    const shardPaths = Array.from({ length: 12 }, (_, i) => {
      const p = path.join(dir, `s${i}.json`);
      const started = i < 6 ? `2026-12-23T23:5${i}:00Z` : `2026-12-24T00:0${i - 6}:00Z`;
      fs.writeFileSync(p, JSON.stringify(makeMinimalShard(i, `M${i}`, started)));
      return p;
    });
    const out = path.join(dir, 'merged.json');
    const ok = runCli(['scripts/merge_eval_shards.ts', '--require-holdout-provenance', '--out', out, ...shardPaths]);
    assert.equal(ok.status, 0, ok.stderr);
    const merged = JSON.parse(fs.readFileSync(out, 'utf8'));
    assert.equal(merged.shards, 12);
    assert.equal(merged.metadataAudit.holdoutArtifact.sourceData.digestSha256, hm.sourceData.digestSha256);
    assert.equal(merged.metadataAudit.holdoutArtifact.sourceData.cacheKey, 'ladder-exact-77');

    // Todos los shards sin holdoutArtifact / sourceData → rechazado bajo --require-holdout-provenance (exit 2)
    const strippedPaths = Array.from({ length: 2 }, (_, i) => {
      const s = makeMinimalShard(i, `S${i}`, '2026-12-23T23:55:00Z');
      delete (s.metadataAudit as { holdoutArtifact?: unknown }).holdoutArtifact;
      const p = path.join(dir, `stripped_${i}.json`);
      fs.writeFileSync(p, JSON.stringify(s));
      return p;
    });
    const strippedRes = runCli(['scripts/merge_eval_shards.ts', '--require-holdout-provenance', '--out', out, ...strippedPaths]);
    assert.equal(strippedRes.status, 2);
    assert.match(strippedRes.stderr, /metadata de procedencia incompleta/);

    // Distinto sourceData.digestSha256 en el último shard → exit 2
    const badPath = shardPaths[11];
    fs.writeFileSync(badPath, JSON.stringify(makeMinimalShard(11, 'M11', '2026-12-24T00:05:00Z', undefined, { digestSha256: 'deadbeef' })));
    const badDigest = runCli(['scripts/merge_eval_shards.ts', '--out', out, ...shardPaths]);
    assert.equal(badDigest.status, 2);
    assert.match(badDigest.stderr, /holdoutArtifact\.sourceData\.digestSha256/);

    // Distinto sourceData.cacheKey → exit 2
    fs.writeFileSync(badPath, JSON.stringify(makeMinimalShard(11, 'M11', '2026-12-24T00:05:00Z', undefined, { cacheKey: 'ladder-other' })));
    const badKey = runCli(['scripts/merge_eval_shards.ts', '--out', out, ...shardPaths]);
    assert.equal(badKey.status, 2);
    assert.match(badKey.stderr, /holdoutArtifact\.sourceData\.cacheKey/);

    // Distinto sourceData.ladderSha256 → exit 2
    fs.writeFileSync(badPath, JSON.stringify(makeMinimalShard(11, 'M11', '2026-12-24T00:05:00Z', undefined, { ladderSha256: 'bad_ladder' })));
    const badLad = runCli(['scripts/merge_eval_shards.ts', '--out', out, ...shardPaths]);
    assert.equal(badLad.status, 2);
    assert.match(badLad.stderr, /holdoutArtifact\.sourceData\.ladderSha256/);

    // Distinto sourceData.masterSha256 → exit 2
    fs.writeFileSync(badPath, JSON.stringify(makeMinimalShard(11, 'M11', '2026-12-24T00:05:00Z', undefined, { masterSha256: 'bad_master' })));
    const badMas = runCli(['scripts/merge_eval_shards.ts', '--out', out, ...shardPaths]);
    assert.equal(badMas.status, 2);
    assert.match(badMas.stderr, /holdoutArtifact\.sourceData\.masterSha256/);

    // Distinto holdoutArtifact.manifestSha256 → exit 2
    fs.writeFileSync(badPath, JSON.stringify(makeMinimalShard(11, 'M11', '2026-12-24T00:05:00Z', { manifestSha256: 'bad_manifest' })));
    const badMan = runCli(['scripts/merge_eval_shards.ts', '--out', out, ...shardPaths]);
    assert.equal(badMan.status, 2);
    assert.match(badMan.stderr, /holdoutArtifact\.manifestSha256/);
  });
});

console.log(`\ntest_holdout_workflow: ${passed}/${passed} checks passed.`);
