/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * Genera y verifica el manifiesto SHA-256 de los archivos compartidos dentro de `.cache/holdout`
 * Y la procedencia exacta por hash de bytes de los datos crudos de entrada (`.cache/ladder`,
 * `.cache/master` y `src/data/patchChanges.json`).
 *
 * Garantiza que `prepare_holdout` y los 12 shards de GitHub Actions consuman exactamente
 * la misma versión del holdout y la misma fuente de datos (independiente de `restore-keys`
 * o de la hora UTC de inicio de cada shard).
 *
 * Uso:
 *   npx tsx scripts/holdout_manifest.ts write --dir .cache/holdout --artifact-name <name> --train-frac 0.7 --run-id <id> \
 *     [--ladder-dir .cache/ladder] [--master-dir .cache/master] [--cache-key <key>] [--patch-changes src/data/patchChanges.json]
 *   npx tsx scripts/holdout_manifest.ts verify --dir .cache/holdout [--expected-artifact-name <name>] [--expected-run-id <id>] \
 *     [--expected-train-frac 0.7] [--ladder-dir .cache/ladder] [--master-dir .cache/master] [--expected-cache-key <key>] \
 *     [--patch-changes src/data/patchChanges.json] [--require-source-data]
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

export interface DirectoryDigest {
  sha256: string;
  fileCount: number;
  totalBytes: number;
}

export interface SourceDataProvenance {
  cacheKey: string | null;
  ladderDir: string;
  ladderFileCount: number;
  ladderTotalBytes: number;
  ladderSha256: string;
  masterDir: string;
  masterFileCount: number;
  masterTotalBytes: number;
  masterSha256: string;
  patchChangesSha256: string | null;
  digestSha256: string;
}

export interface HoldoutManifest {
  version: 1 | 2;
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
  sourceData: SourceDataProvenance | null;
  createdAtUtc: string;
}

function arg(name: string, fallback = ''): string {
  const i = process.argv.indexOf(`--${name}`);
  return i >= 0 && i + 1 < process.argv.length ? process.argv[i + 1] : fallback;
}

function hasFlag(name: string): boolean {
  return process.argv.includes(`--${name}`);
}

function sha256Hex(data: Buffer | string): string {
  return crypto.createHash('sha256').update(data).digest('hex');
}

function hashFileBytes(filePath: string): HoldoutFileEntry {
  const bytes = fs.readFileSync(filePath);
  return { sha256: sha256Hex(bytes), bytes: bytes.length };
}

const cmpStr = (a: string, b: string) => (a < b ? -1 : a > b ? 1 : 0);

export function computeManifestFilesDigest(files: Record<string, HoldoutFileEntry>): string {
  const canonical = Object.keys(files)
    .sort(cmpStr)
    .map((k) => `${k}:${files[k].sha256}:${files[k].bytes}`)
    .join('\n');
  return sha256Hex(canonical);
}

export function computeSourceDataDigest(input: {
  ladderSha256: string;
  ladderFileCount: number;
  ladderTotalBytes: number;
  masterSha256: string;
  masterFileCount: number;
  masterTotalBytes: number;
  patchChangesSha256: string | null;
}): string {
  const canonical = [
    `ladder:${input.ladderSha256}:${input.ladderFileCount}:${input.ladderTotalBytes}`,
    `master:${input.masterSha256}:${input.masterFileCount}:${input.masterTotalBytes}`,
    `patchChanges:${input.patchChangesSha256 ?? 'none'}`,
  ].join('\n');
  return sha256Hex(canonical);
}

function listJsonFiles(rootDir: string, recursive: boolean): string[] {
  const out: string[] = [];
  const walk = (cur: string, relPrefix: string) => {
    const entries = fs.readdirSync(cur, { withFileTypes: true }).sort((a, b) => cmpStr(a.name, b.name));
    for (const ent of entries) {
      const full = path.join(cur, ent.name);
      const rel = relPrefix ? `${relPrefix}/${ent.name}` : ent.name;
      if (ent.isDirectory()) {
        if (recursive) walk(full, rel);
      } else if (ent.isFile() && ent.name.endsWith('.json')) {
        out.push(rel);
      }
    }
  };
  walk(rootDir, '');
  out.sort(cmpStr);
  return out;
}

/**
 * Calcula un digest SHA-256 determinista sobre todos los archivos `.json` de un directorio
 * (rutas POSIX relativas + hash de bytes de cada archivo + longitud en bytes).
 */
export function computeDirectoryDigest(rootDir: string, opts: { recursive: boolean; required: boolean; label: string }): DirectoryDigest {
  if (!fs.existsSync(rootDir)) {
    if (opts.required) {
      throw new Error(`falta directorio requerido ${opts.label} (${rootDir})`);
    }
    return { sha256: sha256Hex(''), fileCount: 0, totalBytes: 0 };
  }
  const relFiles = listJsonFiles(rootDir, opts.recursive);
  if (opts.required && relFiles.length === 0) {
    throw new Error(`el directorio ${opts.label} (${rootDir}) no contiene archivos .json`);
  }
  const hasher = crypto.createHash('sha256');
  let totalBytes = 0;
  for (const rel of relFiles) {
    const entry = hashFileBytes(path.join(rootDir, rel));
    totalBytes += entry.bytes;
    hasher.update(`${rel}:${entry.sha256}:${entry.bytes}\n`);
  }
  return {
    sha256: hasher.digest('hex'),
    fileCount: relFiles.length,
    totalBytes,
  };
}

function buildSourceData(opts: {
  ladderDir: string;
  masterDir: string;
  cacheKey: string | null;
  patchChangesFile: string;
}): SourceDataProvenance {
  const ladder = computeDirectoryDigest(opts.ladderDir, {
    recursive: true,
    required: true,
    label: '.cache/ladder',
  });
  const master = computeDirectoryDigest(opts.masterDir, {
    recursive: false,
    required: false,
    label: '.cache/master',
  });
  const patchChangesSha256 =
    opts.patchChangesFile && fs.existsSync(opts.patchChangesFile)
      ? hashFileBytes(opts.patchChangesFile).sha256
      : null;

  const core = {
    ladderSha256: ladder.sha256,
    ladderFileCount: ladder.fileCount,
    ladderTotalBytes: ladder.totalBytes,
    masterSha256: master.sha256,
    masterFileCount: master.fileCount,
    masterTotalBytes: master.totalBytes,
    patchChangesSha256,
  };
  return {
    cacheKey: opts.cacheKey || null,
    ladderDir: opts.ladderDir,
    masterDir: opts.masterDir,
    ...core,
    digestSha256: computeSourceDataDigest(core),
  };
}

function runWrite(): void {
  const dir = arg('dir');
  const artifactName = arg('artifact-name');
  const runId = arg('run-id');
  const trainFracRaw = arg('train-frac', '0.7');
  const trainFrac = Number(trainFracRaw);
  const ladderDir = arg('ladder-dir');
  const masterDir = arg('master-dir', '.cache/master');
  const cacheKey = arg('cache-key') || null;
  const patchChangesFile = arg('patch-changes');

  if (!dir || !artifactName || !runId || !Number.isFinite(trainFrac) || trainFrac <= 0 || trainFrac >= 1) {
    console.error(
      'Uso: holdout_manifest.ts write --dir <dir> --artifact-name <name> --train-frac <0..1> --run-id <id> [--ladder-dir <dir>] [--master-dir <dir>] [--cache-key <key>] [--patch-changes <file>]'
    );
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

  let sourceData: SourceDataProvenance | null = null;
  if (ladderDir) {
    try {
      sourceData = buildSourceData({ ladderDir, masterDir, cacheKey, patchChangesFile });
    } catch (err) {
      console.error(`ERROR DE PROCEDENCIA: ${(err as Error).message}`);
      process.exit(2);
    }
  }

  const manifest: HoldoutManifest = {
    version: 2,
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
    sourceData,
    createdAtUtc: new Date().toISOString(),
  };

  const outPath = path.join(dir, HOLDOUT_MANIFEST_FILENAME);
  fs.writeFileSync(outPath, JSON.stringify(manifest, null, 2));
  console.log(
    `Manifiesto holdout escrito: ${outPath} (artifact=${artifactName} · runId=${runId} · refDate=${refDate ?? 'n/d'} · manifestSha256=${manifest.manifestSha256.slice(0, 16)}` +
      (sourceData
        ? ` · sourceDigest=${sourceData.digestSha256.slice(0, 16)} · cacheKey=${sourceData.cacheKey ?? 'n/d'} · ladderFiles=${sourceData.ladderFileCount} · masterFiles=${sourceData.masterFileCount})`
        : ')')
  );
}

function runVerify(): void {
  const dir = arg('dir');
  if (!dir) {
    console.error(
      'Uso: holdout_manifest.ts verify --dir <dir> [--expected-artifact-name <name>] [--expected-run-id <id>] [--expected-train-frac <0..1>] [--ladder-dir <dir>] [--master-dir <dir>] [--expected-cache-key <key>] [--patch-changes <file>] [--require-source-data]'
    );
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

  if (!manifest || (manifest.version !== 1 && manifest.version !== 2) || !manifest.files || typeof manifest.files !== 'object') {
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

  const ladderDir = arg('ladder-dir');
  const masterDir = arg('master-dir', manifest.sourceData?.masterDir ?? '.cache/master');
  const expectedCacheKey = arg('expected-cache-key');
  const patchChangesFile = arg('patch-changes');
  const requireSourceData = hasFlag('require-source-data') || Boolean(expectedCacheKey);

  if (requireSourceData && !manifest.sourceData) {
    console.error(`ERROR DE PROCEDENCIA: el manifiesto ${manifestPath} no incluye sourceData.`);
    process.exit(2);
  }

  if (manifest.sourceData) {
    const expSrc = manifest.sourceData;
    const recomputedSrcCore = computeSourceDataDigest({
      ladderSha256: expSrc.ladderSha256,
      ladderFileCount: expSrc.ladderFileCount,
      ladderTotalBytes: expSrc.ladderTotalBytes,
      masterSha256: expSrc.masterSha256,
      masterFileCount: expSrc.masterFileCount,
      masterTotalBytes: expSrc.masterTotalBytes,
      patchChangesSha256: expSrc.patchChangesSha256,
    });
    if (expSrc.digestSha256 !== recomputedSrcCore) {
      console.error(
        `ERROR DE PROCEDENCIA: sourceData.digestSha256 inconsistente (declarado=${expSrc.digestSha256}; recalculado=${recomputedSrcCore}).`
      );
      process.exit(2);
    }
    if (expectedCacheKey && expSrc.cacheKey !== expectedCacheKey) {
      console.error(
        `ERROR DE PROCEDENCIA: cacheKey no coincide (${expSrc.cacheKey} !== ${expectedCacheKey}).`
      );
      process.exit(2);
    }
    if (ladderDir) {
      let actualSrc: SourceDataProvenance;
      try {
        actualSrc = buildSourceData({
          ladderDir,
          masterDir,
          cacheKey: expectedCacheKey || expSrc.cacheKey,
          patchChangesFile,
        });
      } catch (err) {
        console.error(`ERROR DE PROCEDENCIA: ${(err as Error).message}`);
        process.exit(2);
      }
      if (actualSrc.ladderSha256 !== expSrc.ladderSha256 || actualSrc.ladderFileCount !== expSrc.ladderFileCount || actualSrc.ladderTotalBytes !== expSrc.ladderTotalBytes) {
        console.error(
          `ERROR DE PROCEDENCIA: .cache/ladder no coincide con la fuente de prepare_holdout (esperado sha256=${expSrc.ladderSha256}, files=${expSrc.ladderFileCount}, bytes=${expSrc.ladderTotalBytes}; obtenido sha256=${actualSrc.ladderSha256}, files=${actualSrc.ladderFileCount}, bytes=${actualSrc.ladderTotalBytes}).`
        );
        process.exit(2);
      }
      if (actualSrc.masterSha256 !== expSrc.masterSha256 || actualSrc.masterFileCount !== expSrc.masterFileCount || actualSrc.masterTotalBytes !== expSrc.masterTotalBytes) {
        console.error(
          `ERROR DE PROCEDENCIA: .cache/master no coincide con la fuente de prepare_holdout (esperado sha256=${expSrc.masterSha256}, files=${expSrc.masterFileCount}, bytes=${expSrc.masterTotalBytes}; obtenido sha256=${actualSrc.masterSha256}, files=${actualSrc.masterFileCount}, bytes=${actualSrc.masterTotalBytes}).`
        );
        process.exit(2);
      }
      if (patchChangesFile && actualSrc.patchChangesSha256 !== expSrc.patchChangesSha256) {
        console.error(
          `ERROR DE PROCEDENCIA: patchChanges.json no coincide con la fuente de prepare_holdout (esperado=${expSrc.patchChangesSha256}; obtenido=${actualSrc.patchChangesSha256}).`
        );
        process.exit(2);
      }
      if (actualSrc.digestSha256 !== expSrc.digestSha256) {
        console.error(
          `ERROR DE PROCEDENCIA: sourceData.digestSha256 no coincide (esperado=${expSrc.digestSha256}; obtenido=${actualSrc.digestSha256}).`
        );
        process.exit(2);
      }
    }
  }

  console.log(
    `Manifiesto holdout VERIFICADO: artifact=${manifest.artifactName} · runId=${manifest.workflowRunId} · refDate=${manifest.refDate ?? 'n/d'} · manifestSha256=${manifest.manifestSha256.slice(0, 16)}` +
      (manifest.sourceData ? ` · sourceDigest=${manifest.sourceData.digestSha256.slice(0, 16)} · cacheKey=${manifest.sourceData.cacheKey ?? 'n/d'}` : '')
  );
}

const cmd = process.argv[2];
if (cmd === 'write') runWrite();
else if (cmd === 'verify') runVerify();
else {
  console.error('Uso: holdout_manifest.ts <write|verify> ...');
  process.exit(2);
}
