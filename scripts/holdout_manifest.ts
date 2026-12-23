/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * Genera y verifica el manifiesto SHA-256 de los archivos compartidos dentro de `.cache/holdout`.
 * Garantiza que todos los shards de GitHub Actions consuman exactamente el mismo holdout
 * generado una sola vez por ejecución (independiente de la hora UTC de inicio de cada shard).
 *
 * Uso:
 *   npx tsx scripts/holdout_manifest.ts write --dir .cache/holdout --artifact-name <name> --train-frac 0.7 --run-id <id>
 *   npx tsx scripts/holdout_manifest.ts verify --dir .cache/holdout [--expected-artifact-name <name>] [--expected-run-id <id>] [--expected-train-frac 0.7]
 */

import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

export const REQUIRED_HOLDOUT_FILES = ['ladderMeta.json', 'ladderRelations.json', 'cut.json'] as const;
export const HOLDOUT_MANIFEST_FILENAME = 'holdout_manifest.json';

export interface HoldoutFileEntry {
  sha256: string;
  bytes: number;
}

export interface HoldoutManifest {
  version: 1;
  artifactName: string;
  workflowRunId: string;
  trainFrac: number;
  refDate: string | null;
  cutMs: number | null;
  trainMatches: number | null;
  patches: Record<string, number> | null;
  processingConfig: {
    command: string;
    trainFrac: number;
    outDir: string;
  };
  files: Record<string, HoldoutFileEntry>;
  manifestSha256: string;
  createdAtUtc: string;
}

function arg(name: string, fallback = ''): string {
  const i = process.argv.indexOf(`--${name}`);
  return i >= 0 && i + 1 < process.argv.length ? process.argv[i + 1] : fallback;
}

function hashFileBytes(filePath: string): HoldoutFileEntry {
  const bytes = fs.readFileSync(filePath);
  return {
    sha256: crypto.createHash('sha256').update(bytes).digest('hex'),
    bytes: bytes.length,
  };
}

export function computeManifestFilesDigest(files: Record<string, HoldoutFileEntry>): string {
  const canonical = Object.keys(files)
    .sort((a, b) => a.localeCompare(b))
    .map((k) => `${k}:${files[k].sha256}:${files[k].bytes}`)
    .join('\n');
  return crypto.createHash('sha256').update(canonical).digest('hex');
}

function runWrite(): void {
  const dir = arg('dir');
  const artifactName = arg('artifact-name');
  const runId = arg('run-id');
  const trainFracRaw = arg('train-frac', '0.7');
  const trainFrac = Number(trainFracRaw);

  if (!dir || !artifactName || !runId || !Number.isFinite(trainFrac) || trainFrac <= 0 || trainFrac >= 1) {
    console.error('Uso: holdout_manifest.ts write --dir <dir> --artifact-name <name> --train-frac <0..1> --run-id <id>');
    process.exit(2);
  }

  const files: Record<string, HoldoutFileEntry> = {};
  for (const name of REQUIRED_HOLDOUT_FILES) {
    const full = path.join(dir, name);
    if (!fs.existsSync(full)) {
      console.error(`ERROR DE MANIFIESTO: falta archivo requerido del holdout (${full}).`);
      process.exit(2);
    }
    files[name] = hashFileBytes(full);
  }

  let refDate: string | null = null;
  let patches: Record<string, number> | null = null;
  let cutMs: number | null = null;
  let trainMatches: number | null = null;
  try {
    const metaJson = JSON.parse(fs.readFileSync(path.join(dir, 'ladderMeta.json'), 'utf8')) as {
      meta?: { refDate?: string; patches?: Record<string, number> };
    };
    refDate = typeof metaJson.meta?.refDate === 'string' ? metaJson.meta.refDate : null;
    patches = metaJson.meta?.patches && typeof metaJson.meta.patches === 'object' ? metaJson.meta.patches : null;
  } catch (err) {
    console.error(`ERROR DE MANIFIESTO: ladderMeta.json inválido: ${(err as Error).message}`);
    process.exit(2);
  }
  try {
    const cutJson = JSON.parse(fs.readFileSync(path.join(dir, 'cut.json'), 'utf8')) as {
      cutMs?: number;
      trainMatches?: number;
    };
    cutMs = typeof cutJson.cutMs === 'number' && Number.isFinite(cutJson.cutMs) ? cutJson.cutMs : null;
    trainMatches =
      typeof cutJson.trainMatches === 'number' && Number.isFinite(cutJson.trainMatches) ? cutJson.trainMatches : null;
  } catch (err) {
    console.error(`ERROR DE MANIFIESTO: cut.json inválido: ${(err as Error).message}`);
    process.exit(2);
  }

  const manifest: HoldoutManifest = {
    version: 1,
    artifactName,
    workflowRunId: runId,
    trainFrac,
    refDate,
    cutMs,
    trainMatches,
    patches,
    processingConfig: {
      command: `npx tsx scripts/reprocess_ladder_cache.ts --train-frac ${trainFracRaw} --out-dir ${dir}`,
      trainFrac,
      outDir: dir,
    },
    files,
    manifestSha256: computeManifestFilesDigest(files),
    createdAtUtc: new Date().toISOString(),
  };

  const outPath = path.join(dir, HOLDOUT_MANIFEST_FILENAME);
  fs.writeFileSync(outPath, JSON.stringify(manifest, null, 2));
  console.log(
    `Manifiesto holdout escrito: ${outPath} (artifact=${artifactName} · runId=${runId} · refDate=${refDate ?? 'n/d'} · manifestSha256=${manifest.manifestSha256.slice(0, 16)})`
  );
}

function runVerify(): void {
  const dir = arg('dir');
  if (!dir) {
    console.error('Uso: holdout_manifest.ts verify --dir <dir> [--expected-artifact-name <name>] [--expected-run-id <id>] [--expected-train-frac <0..1>]');
    process.exit(2);
  }
  const manifestPath = path.join(dir, HOLDOUT_MANIFEST_FILENAME);
  if (!fs.existsSync(manifestPath)) {
    console.error(`ERROR DE INTEGRIDAD: falta ${manifestPath}.`);
    process.exit(2);
  }

  let manifest: HoldoutManifest;
  try {
    manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8')) as HoldoutManifest;
  } catch (err) {
    console.error(`ERROR DE INTEGRIDAD: ${manifestPath} contiene JSON inválido: ${(err as Error).message}`);
    process.exit(2);
  }

  if (!manifest || manifest.version !== 1 || !manifest.files || typeof manifest.files !== 'object') {
    console.error(`ERROR DE INTEGRIDAD: estructura inválida en ${manifestPath}.`);
    process.exit(2);
  }

  const expectedArtifact = arg('expected-artifact-name');
  if (expectedArtifact && manifest.artifactName !== expectedArtifact) {
    console.error(`ERROR DE INTEGRIDAD: artifactName no coincide (${manifest.artifactName} !== ${expectedArtifact}).`);
    process.exit(2);
  }
  const expectedRunId = arg('expected-run-id');
  if (expectedRunId && manifest.workflowRunId !== expectedRunId) {
    console.error(`ERROR DE INTEGRIDAD: workflowRunId no coincide (${manifest.workflowRunId} !== ${expectedRunId}).`);
    process.exit(2);
  }
  const expectedTrainFrac = arg('expected-train-frac');
  if (expectedTrainFrac && Number(expectedTrainFrac) !== manifest.trainFrac) {
    console.error(`ERROR DE INTEGRIDAD: trainFrac no coincide (${manifest.trainFrac} !== ${expectedTrainFrac}).`);
    process.exit(2);
  }

  for (const name of REQUIRED_HOLDOUT_FILES) {
    const expected = manifest.files[name];
    if (!expected || typeof expected.sha256 !== 'string' || typeof expected.bytes !== 'number') {
      console.error(`ERROR DE INTEGRIDAD: falta entrada de ${name} en ${manifestPath}.`);
      process.exit(2);
    }
    const full = path.join(dir, name);
    if (!fs.existsSync(full)) {
      console.error(`ERROR DE INTEGRIDAD: falta archivo ${full}.`);
      process.exit(2);
    }
    const actual = hashFileBytes(full);
    if (actual.sha256 !== expected.sha256 || actual.bytes !== expected.bytes) {
      console.error(
        `ERROR DE INTEGRIDAD: ${name} alterado (esperado sha256=${expected.sha256}, bytes=${expected.bytes}; obtenido sha256=${actual.sha256}, bytes=${actual.bytes}).`
      );
      process.exit(2);
    }
  }

  const recomputedDigest = computeManifestFilesDigest(manifest.files);
  if (manifest.manifestSha256 !== recomputedDigest) {
    console.error(
      `ERROR DE INTEGRIDAD: manifestSha256 no coincide (declarado=${manifest.manifestSha256}; recalculado=${recomputedDigest}).`
    );
    process.exit(2);
  }

  console.log(
    `Manifiesto holdout VERIFICADO: artifact=${manifest.artifactName} · runId=${manifest.workflowRunId} · refDate=${manifest.refDate ?? 'n/d'} · manifestSha256=${manifest.manifestSha256.slice(0, 16)}`
  );
}

const cmd = process.argv[2];
if (cmd === 'write') runWrite();
else if (cmd === 'verify') runVerify();
else {
  console.error('Uso: holdout_manifest.ts <write|verify> ...');
  process.exit(2);
}
