/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * Pruebas estáticas del workflow `.github/workflows/recommender-eval.yml` y
 * pruebas CLI reales de `scripts/holdout_manifest.ts` + compatibilidad con `merge_eval_shards.ts`.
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

console.log('test_holdout_workflow (estático YAML + CLI real de manifiesto; NO es ejecución real de Actions):');

const wf = fs.readFileSync('.github/workflows/recommender-eval.yml', 'utf8');

function extractJob(yaml: string, jobName: string): string {
  const startRe = new RegExp(`^  ${jobName}:`, 'm');
  const m = startRe.exec(yaml);
  assert.ok(m, `no se encontró el job ${jobName} en recommender-eval.yml`);
  const rest = yaml.slice(m.index);
  const next = rest.slice(1).search(/^  [a-z_]+:/m);
  return next >= 0 ? rest.slice(0, next + 1) : rest;
}

check('workflow genera el holdout exactamente una vez en prepare_holdout', () => {
  const reprocessMatches = wf.match(/reprocess_ladder_cache\.ts/g) ?? [];
  assert.equal(reprocessMatches.length, 1, `reprocess_ladder_cache.ts debe aparecer 1 sola vez (encontradas: ${reprocessMatches.length})`);
  const prepareJob = extractJob(wf, 'prepare_holdout');
  assert.match(prepareJob, /reprocess_ladder_cache\.ts --train-frac 0\.7 --out-dir \.cache\/holdout/);
  assert.match(prepareJob, /holdout_manifest\.ts write/);
  assert.match(prepareJob, /actions\/upload-artifact@v4/);
  assert.match(prepareJob, /path: \.cache\/holdout/);
  assert.match(prepareJob, /if-no-files-found: error/);
  assert.match(prepareJob, /retention-days: \d+/);
});

check('ningún shard regenera el holdout; todos dependen de prepare_holdout, descargan y verifican el artefacto compartido', () => {
  const evalJob = extractJob(wf, 'evaluate');
  const mergeJob = extractJob(wf, 'merge');
  assert.doesNotMatch(evalJob, /reprocess_ladder_cache\.ts/);
  assert.doesNotMatch(mergeJob, /reprocess_ladder_cache\.ts/);
  assert.match(evalJob, /needs: \[plan, prepare_holdout\]/);
  assert.match(evalJob, /actions\/download-artifact@v4/);
  assert.match(evalJob, /name: \$\{\{ needs\.prepare_holdout\.outputs\.artifact_name \}\}/);
  assert.match(evalJob, /path: \.cache\/holdout/);
  assert.match(evalJob, /holdout_manifest\.ts verify/);
  assert.match(evalJob, /--holdout-manifest \.cache\/holdout\/holdout_manifest\.json/);
  assert.match(evalJob, /DM_LADDER_META_FILE: \.cache\/holdout\/ladderMeta\.json/);
});

check('inputs del workflow respetan configuración de primera evaluación (max 800, shards 12, max_fast 20000, log OFF, disable_pro_meta ON)', () => {
  assert.match(wf, /max:[\s\S]*?default: '800'/);
  assert.match(wf, /shards:[\s\S]*?default: '12'/);
  assert.match(wf, /max_fast:[\s\S]*?default: '20000'/);
  assert.match(wf, /experimental_logistic:[\s\S]*?default: false/);
  assert.match(wf, /disable_pro_meta:[\s\S]*?default: true/);
  // Expresión segura si el usuario pasa explícitamente disable_pro_meta: false
  assert.match(wf, /DIS_PRO: \$\{\{ \(github\.event\.inputs\.disable_pro_meta == 'false'\) && 'false' \|\| 'true' \}\}/);
  assert.match(wf, /DM_DISABLE_PRO_META: \$\{\{ \(github\.event\.inputs\.disable_pro_meta == 'false'\) && '' \|\| '1' \}\}/);
});

check('holdout_manifest.ts write + verify valida SHA-256 exacto de bytes, identidad del artefacto, refDate, trainFrac y runId', () => {
  withTmpDir((dir) => {
    writeSampleHoldout(dir, '2026-12-23');
    const w = runCli([
      'scripts/holdout_manifest.ts', 'write',
      '--dir', dir,
      '--artifact-name', 'recommender-holdout-999',
      '--train-frac', '0.7',
      '--run-id', '999',
    ]);
    assert.equal(w.status, 0, w.stderr);

    const m = JSON.parse(fs.readFileSync(path.join(dir, 'holdout_manifest.json'), 'utf8'));
    assert.equal(m.artifactName, 'recommender-holdout-999');
    assert.equal(m.workflowRunId, '999');
    assert.equal(m.trainFrac, 0.7);
    assert.equal(m.refDate, '2026-12-23');
    assert.equal(m.cutMs, 1766448000000);
    for (const f of ['ladderMeta.json', 'ladderRelations.json', 'cut.json']) {
      const expectedSha = crypto.createHash('sha256').update(fs.readFileSync(path.join(dir, f))).digest('hex');
      assert.equal(m.files[f].sha256, expectedSha, `SHA-256 exacto de bytes para ${f}`);
    }

    const v = runCli([
      'scripts/holdout_manifest.ts', 'verify',
      '--dir', dir,
      '--expected-artifact-name', 'recommender-holdout-999',
      '--expected-run-id', '999',
      '--expected-train-frac', '0.7',
    ]);
    assert.equal(v.status, 0, v.stderr);
  });
});

check('modificar 1 byte o eliminar un archivo del artefacto descargado hace fallar holdout_manifest.ts verify (exit 2)', () => {
  withTmpDir((dir) => {
    writeSampleHoldout(dir, '2026-12-23');
    assert.equal(
      runCli(['scripts/holdout_manifest.ts', 'write', '--dir', dir, '--artifact-name', 'art-1', '--train-frac', '0.7', '--run-id', '1']).status,
      0
    );

    // Modificar 1 byte en ladderRelations.json (espacio final: mismo JSON lógico, bytes distintos)
    const relPath = path.join(dir, 'ladderRelations.json');
    const orig = fs.readFileSync(relPath);
    fs.writeFileSync(relPath, Buffer.concat([orig, Buffer.from(' ')]));
    const vBadRel = runCli(['scripts/holdout_manifest.ts', 'verify', '--dir', dir]);
    assert.equal(vBadRel.status, 2);
    assert.match(vBadRel.stderr, /ladderRelations\.json alterado/);
    fs.writeFileSync(relPath, orig);

    // Modificar runId esperado
    const vBadRun = runCli(['scripts/holdout_manifest.ts', 'verify', '--dir', dir, '--expected-run-id', '2']);
    assert.equal(vBadRun.status, 2);
    assert.match(vBadRun.stderr, /workflowRunId no coincide/);

    // Eliminar cut.json
    fs.unlinkSync(path.join(dir, 'cut.json'));
    const vMissing = runCli(['scripts/holdout_manifest.ts', 'verify', '--dir', dir]);
    assert.equal(vMissing.status, 2);
    assert.match(vMissing.stderr, /falta archivo/);
  });
});

check('shards iniciados en distintos días UTC con el mismo artefacto holdout se fusionan OK; distinta identidad de artefacto aborta (exit 2)', () => {
  withTmpDir((dir) => {
    writeSampleHoldout(dir, '2026-12-23');
    assert.equal(
      runCli(['scripts/holdout_manifest.ts', 'write', '--dir', dir, '--artifact-name', 'recommender-holdout-77', '--train-frac', '0.7', '--run-id', '77']).status,
      0
    );
    const hm = JSON.parse(fs.readFileSync(path.join(dir, 'holdout_manifest.json'), 'utf8'));

    const makeMinimalShard = (idx: number, mid: string, startedAtUtc: string, haOverride?: Record<string, unknown>) => ({
      shard: { index: idx, count: 2 },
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
          ...haOverride,
        },
        proMeta: { disabled: true },
        evalConfig: { trainFrac: 0.7, maxMatches: 800, maxFast: 20000, minMaster: 6, shardCount: 2, disableProMeta: true, experimentalLogistic: false, cutMs: hm.cutMs },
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

    const p0 = path.join(dir, 's0.json');
    const p1 = path.join(dir, 's1.json');
    const out = path.join(dir, 'merged.json');
    // Shard 0 inició el 2026-12-23T23:55Z y shard 1 el 2026-12-24T00:05Z (días UTC distintos), pero ambos consumen el mismo holdout
    fs.writeFileSync(p0, JSON.stringify(makeMinimalShard(0, 'M1', '2026-12-23T23:55:00Z')));
    fs.writeFileSync(p1, JSON.stringify(makeMinimalShard(1, 'M2', '2026-12-24T00:05:00Z')));
    const ok = runCli(['scripts/merge_eval_shards.ts', '--out', out, p0, p1]);
    assert.equal(ok.status, 0, ok.stderr);
    const merged = JSON.parse(fs.readFileSync(out, 'utf8'));
    assert.equal(merged.metadataAudit.holdoutArtifact.manifestSha256, hm.manifestSha256);

    // Distinto manifestSha256 (mismo ladderRelations.sha256 y supportSource) → exit 2
    fs.writeFileSync(p1, JSON.stringify(makeMinimalShard(1, 'M2', '2026-12-24T00:05:00Z', { manifestSha256: 'deadbeef' })));
    const badHa = runCli(['scripts/merge_eval_shards.ts', '--out', out, p0, p1]);
    assert.equal(badHa.status, 2);
    assert.match(badHa.stderr, /holdoutArtifact\.manifestSha256/);

    // Distinto workflowRunId → exit 2
    fs.writeFileSync(p1, JSON.stringify(makeMinimalShard(1, 'M2', '2026-12-24T00:05:00Z', { workflowRunId: '88' })));
    const badRun = runCli(['scripts/merge_eval_shards.ts', '--out', out, p0, p1]);
    assert.equal(badRun.status, 2);
    assert.match(badRun.stderr, /holdoutArtifact\.workflowRunId/);
  });
});

console.log(`\ntest_holdout_workflow: ${passed}/${passed} checks passed.`);
