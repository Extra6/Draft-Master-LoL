/**
 * Fusiona los JSON de varias corridas de eval_recommender.ts hechas con `--shard i/n` (partes DISJUNTAS de partidas del motor).
 *   npx tsx scripts/merge_eval_shards.ts --out merged.json eval_rec_0.json eval_rec_1.json ...
 * - `commonCohort` (FUENTE PRINCIPAL comparativa): verifica consistencia total de configuración, manifiesto de entrenamiento,
 *   fuentes de datos, `proMeta.disabled`, `supportSource`, sistemas y Match IDs disjuntos; preserva `dropped[]` con shardIndex;
 *   fusiona `byRole`, `byPatch`, `bySupport` y `avgLatencyMs` con ponderación exacta por denominadores; separa `topKRate` y `topKWinRate`.
 * - `reports`, `partialSweep`, `temporalSummary` (LEGADO / DIAGNÓSTICO SEPARADO): no mezclar sus denominadores con `commonCohort`.
 */
import crypto from 'node:crypto';
import { mergeWinPrediction, summarizeWinPrediction } from '../src/research/winPrediction';
import fs from 'node:fs';
import { poolPairedDiffCI } from '../src/research/recommenderEval';

const argv = process.argv.slice(2);
const oi = argv.indexOf('--out');
const outFile = oi >= 0 ? argv[oi + 1] : '';
const requireHoldoutProvenance = argv.includes('--require-holdout-provenance');
const files = argv.filter((a, i) => !a.startsWith('--') && i !== oi + 1);
if (files.length === 0) {
  console.error('Uso: merge_eval_shards.ts [--out merged.json] shard0.json shard1.json ...');
  process.exit(2);
}

type Json = any; // eslint-disable-line @typescript-eslint/no-explicit-any
const shards: Json[] = files.map((f) => JSON.parse(fs.readFileSync(f, 'utf8')));
shards.sort((a, b) => (a.shard?.index ?? 0) - (b.shard?.index ?? 0));

const isFastReport = (n: string) => /^(Baseline \([abc]\)|Candidato: winrate de rol \+ (cruce|sinergia))/.test(n);
const isFastSweep = (n: string) => /^(winrate|wr\+lane|wr\+lane\+syn) \(revealK/.test(n);
const isFastPaired = (a: string, b: string) => a === 'winrate' && b.startsWith('wr+');

const wavg = (xs: Array<[number, number]>) => {
  const valid = xs.filter(([v, k]) => Number.isFinite(v) && Number.isFinite(k) && k > 0);
  const w = valid.reduce((s, [, k]) => s + k, 0);
  return w > 0 ? valid.reduce((s, [v, k]) => s + v * k, 0) / w : NaN;
};

/**
 * Fusiona winnerMeanPct / loserMeanPct usando cantidades exactas de observaciones por lado (`winnerPicks`/`loserPicks`).
 * Si falta ese campo y hubo descartes parciales, devuelve NaN (evita mostrar una media ponderada errónea por `matches`).
 */
function mergeSideMean(
  parts: Json[],
  meanKey: 'winnerMeanPct' | 'loserMeanPct',
  picksKey: 'winnerPicks' | 'loserPicks',
  hasPartialDrops: boolean
): number {
  const allHavePicks = parts.every((r) => typeof r[picksKey] === 'number' && Number.isFinite(r[picksKey]));
  if (allHavePicks) {
    return wavg(parts.map((r) => [r[meanKey], r[picksKey]] as [number, number]));
  }
  if (hasPartialDrops) return NaN;
  return wavg(parts.map((r) => [r[meanKey], r.winnerMinusLoser?.n ?? r.matches ?? 0] as [number, number]));
}

/**
 * Fusiona slices (`byRole`, `byPatch`, `bySupport`) entre todos los shards usando numeradores/denominadores reales.
 */
function mergeSlices(lists: Json[][], hasPartialDrops: boolean): Json[] {
  const labels: string[] = [];
  const seen = new Set<string>();
  for (const list of lists) {
    for (const s of list ?? []) {
      if (!seen.has(s.label)) {
        seen.add(s.label);
        labels.push(s.label);
      }
    }
  }
  return labels.map((label) => {
    const parts = lists.map((l) => (l ?? []).find((s: Json) => s.label === label)).filter(Boolean) as Json[];
    const totalPicks = parts.reduce((sum, s) => sum + (s.picks ?? 0), 0);
    const byPicks = (k: string) => wavg(parts.map((s) => [s[k], s.picks ?? 0] as [number, number]));
    const hasWinPicks = parts.every((s) => typeof s.winnerPicks === 'number' && Number.isFinite(s.winnerPicks));
    const hasLosePicks = parts.every((s) => typeof s.loserPicks === 'number' && Number.isFinite(s.loserPicks));
    return {
      label,
      picks: totalPicks,
      meanPercentile: byPicks('meanPercentile'),
      top1Rate: byPicks('top1Rate'),
      top3Rate: byPicks('top3Rate'),
      top5Rate: byPicks('top5Rate'),
      top10Rate: byPicks('top10Rate'),
      inRankedRate: byPicks('inRankedRate'),
      winnerMeanPct: mergeSideMean(parts, 'winnerMeanPct', 'winnerPicks', hasPartialDrops),
      loserMeanPct: mergeSideMean(parts, 'loserMeanPct', 'loserPicks', hasPartialDrops),
      ...(hasWinPicks ? { winnerPicks: parts.reduce((sum, s) => sum + s.winnerPicks, 0) } : {}),
      ...(hasLosePicks ? { loserPicks: parts.reduce((sum, s) => sum + s.loserPicks, 0) } : {}),
      winnerMinusLoser: poolPairedDiffCI(parts.map((s) => s.winnerMinusLoser).filter(Boolean)),
      mergedShards: parts.length,
    };
  });
}

function mergeReports(lists: Json[][], isFast: (n: string) => boolean, hasPartialDrops: boolean): Json[] {
  const base = lists[0] ?? [];
  return base.map((r0: Json) => {
    if (isFast(r0.name)) return r0;
    const parts = lists.map((l) => l.find((r: Json) => r.name === r0.name)).filter(Boolean) as Json[];
    const sumP = (k: string) => parts.reduce((s, r) => s + (r[k] ?? 0), 0);
    const byPicks = (k: string) => wavg(parts.map((r) => [r[k], r.picks ?? 0] as [number, number]));
    const hasWinPicks = parts.every((r) => typeof r.winnerPicks === 'number' && Number.isFinite(r.winnerPicks));
    const hasLosePicks = parts.every((r) => typeof r.loserPicks === 'number' && Number.isFinite(r.loserPicks));
    const hasLatency = parts.every((r) => typeof r.avgLatencyMs === 'number' && Number.isFinite(r.avgLatencyMs));
    return {
      ...r0,
      matches: sumP('matches'),
      picks: sumP('picks'),
      offMetaPicks: sumP('offMetaPicks'),
      meanPercentile: byPicks('meanPercentile'),
      meanRank: byPicks('meanRank'),
      meanPoolSize: byPicks('meanPoolSize'),
      top1Rate: byPicks('top1Rate'),
      top3Rate: byPicks('top3Rate'),
      top5Rate: byPicks('top5Rate'),
      top10Rate: byPicks('top10Rate'),
      inRankedRate: byPicks('inRankedRate'),
      winnerMeanPct: mergeSideMean(parts, 'winnerMeanPct', 'winnerPicks', hasPartialDrops),
      loserMeanPct: mergeSideMean(parts, 'loserMeanPct', 'loserPicks', hasPartialDrops),
      ...(hasWinPicks ? { winnerPicks: parts.reduce((sum, r) => sum + r.winnerPicks, 0) } : {}),
      ...(hasLosePicks ? { loserPicks: parts.reduce((sum, r) => sum + r.loserPicks, 0) } : {}),
      avgLatencyMs: hasLatency ? byPicks('avgLatencyMs') : NaN,
      winnerMinusLoser: poolPairedDiffCI(parts.map((r) => r.winnerMinusLoser)),
      topKWinRate: (r0.topKWinRate ?? []).map((t0: Json) => {
        const n = parts.reduce((a, r) => a + (r.topKWinRate?.find((t: Json) => t.k === t0.k)?.n ?? 0), 0);
        const wins = parts.reduce((a, r) => a + (r.topKWinRate?.find((t: Json) => t.k === t0.k)?.wins ?? 0), 0);
        if (n === 0) return { k: t0.k, n: 0, wins: 0, winRate: NaN, ciLow: NaN, ciHigh: NaN };
        const p = wins / n;
        const z = 1.959963984540054;
        const z2 = z * z;
        const den = 1 + z2 / n;
        const c = (p + z2 / (2 * n)) / den;
        const h = (z * Math.sqrt((p * (1 - p)) / n + z2 / (4 * n * n))) / den;
        return { k: t0.k, n, wins, winRate: p, ciLow: c - h, ciHigh: c + h };
      }),
      byRole: mergeSlices(parts.map((r) => r.byRole ?? []), hasPartialDrops),
      byPatch: mergeSlices(parts.map((r) => r.byPatch ?? []), hasPartialDrops),
      bySupport: mergeSlices(parts.map((r) => r.bySupport ?? []), hasPartialDrops),
      mergedShards: parts.length,
    };
  });
}

// ---------------------------------------------------------------------------
// Validación global de consistencia entre shards (A1)
// ---------------------------------------------------------------------------
const s0 = shards[0];
const refSupportSource = s0.supportSource ?? null;
const refTrainManifestSha = s0.metadataAudit?.manifests?.trainManifest?.sha256 ?? null;
const refEnvOverride = s0.metadataAudit?.ladderMeta?.envOverride ?? null;
const refAllowGlobalMeta = s0.metadataAudit?.ladderMeta?.allowGlobalMeta ?? null;
const refLadderMetaSha = s0.metadataAudit?.ladderMeta?.sha256 ?? null;
const refLadderRelationsSha = s0.metadataAudit?.ladderRelations?.sha256 ?? null;
const refLadderRelationsEnabled = s0.metadataAudit?.ladderRelations?.enabled ?? null;
const refHoldoutArtifactSha = s0.metadataAudit?.holdoutArtifact?.manifestSha256 ?? null;
const refHoldoutArtifactName = s0.metadataAudit?.holdoutArtifact?.artifactName ?? null;
const refHoldoutRunId = s0.metadataAudit?.holdoutArtifact?.workflowRunId ?? null;
const refSourceDigest = s0.metadataAudit?.holdoutArtifact?.sourceData?.digestSha256 ?? null;
const refSourceCacheKey = s0.metadataAudit?.holdoutArtifact?.sourceData?.cacheKey ?? null;
const refSourceLadderSha = s0.metadataAudit?.holdoutArtifact?.sourceData?.ladderSha256 ?? null;
const refSourceMasterSha = s0.metadataAudit?.holdoutArtifact?.sourceData?.masterSha256 ?? null;
const refSourcePatchChangesSha = s0.metadataAudit?.holdoutArtifact?.sourceData?.patchChangesSha256 ?? null;
const refProDisabled = s0.metadataAudit?.proMeta?.disabled ?? null;
const refEvalConfig = s0.metadataAudit?.evalConfig ? JSON.stringify(s0.metadataAudit.evalConfig) : null;
const refTestCount = s0.testCount ?? null;

for (const s of shards) {
  const idx = s.shard?.index ?? '?';
  if (requireHoldoutProvenance) {
    const missing: string[] = [];
    if (!s.metadataAudit?.ladderMeta?.sha256) missing.push('ladderMeta.sha256');
    if (!s.metadataAudit?.holdoutArtifact?.manifestSha256) missing.push('holdoutArtifact.manifestSha256');
    if (!s.metadataAudit?.holdoutArtifact?.artifactName) missing.push('holdoutArtifact.artifactName');
    if (!s.metadataAudit?.holdoutArtifact?.workflowRunId) missing.push('holdoutArtifact.workflowRunId');
    if (!s.metadataAudit?.holdoutArtifact?.sourceData?.digestSha256) missing.push('holdoutArtifact.sourceData.digestSha256');
    if (!s.metadataAudit?.holdoutArtifact?.sourceData?.cacheKey) missing.push('holdoutArtifact.sourceData.cacheKey');
    if (!s.metadataAudit?.holdoutArtifact?.sourceData?.ladderSha256) missing.push('holdoutArtifact.sourceData.ladderSha256');
    if (!s.metadataAudit?.holdoutArtifact?.sourceData?.masterSha256) missing.push('holdoutArtifact.sourceData.masterSha256');
    if (missing.length > 0) {
      console.error(`ERROR: metadata de procedencia incompleta en shard ${idx} (faltan: ${missing.join(', ')}); no se fusiona.`);
      process.exit(2);
    }
  }
  if ((s.supportSource ?? null) !== refSupportSource) {
    console.error(`ERROR: supportSource distinto en shard ${idx} (${s.supportSource} vs ${refSupportSource}); no se fusiona.`);
    process.exit(2);
  }
  const trainSha = s.metadataAudit?.manifests?.trainManifest?.sha256 ?? null;
  if (refTrainManifestSha !== null || trainSha !== null) {
    if (trainSha !== refTrainManifestSha) {
      console.error(`ERROR: trainManifest.sha256 distinto en shard ${idx} (${trainSha} vs ${refTrainManifestSha}); no se fusiona.`);
      process.exit(2);
    }
  }
  const envOv = s.metadataAudit?.ladderMeta?.envOverride ?? null;
  if (envOv !== refEnvOverride) {
    console.error(`ERROR: ladderMeta.envOverride distinto en shard ${idx} (${envOv} vs ${refEnvOverride}); no se fusiona.`);
    process.exit(2);
  }
  const allowG = s.metadataAudit?.ladderMeta?.allowGlobalMeta ?? null;
  if (allowG !== refAllowGlobalMeta) {
    console.error(`ERROR: ladderMeta.allowGlobalMeta distinto en shard ${idx} (${allowG} vs ${refAllowGlobalMeta}); no se fusiona.`);
    process.exit(2);
  }
  const lmSha = s.metadataAudit?.ladderMeta?.sha256 ?? null;
  if (refLadderMetaSha !== null || lmSha !== null) {
    if (lmSha !== refLadderMetaSha) {
      console.error(`ERROR: ladderMeta.sha256 distinto en shard ${idx} (${lmSha} vs ${refLadderMetaSha}); no se fusiona.`);
      process.exit(2);
    }
  }
  const lrSha = s.metadataAudit?.ladderRelations?.sha256 ?? null;
  if (refLadderRelationsSha !== null || lrSha !== null) {
    if (lrSha !== refLadderRelationsSha) {
      console.error(`ERROR: ladderRelations.sha256 distinto en shard ${idx} (${lrSha} vs ${refLadderRelationsSha}); no se fusiona.`);
      process.exit(2);
    }
  }
  const lrEn = s.metadataAudit?.ladderRelations?.enabled ?? null;
  if (refLadderRelationsEnabled !== null || lrEn !== null) {
    if (lrEn !== refLadderRelationsEnabled) {
      console.error(`ERROR: ladderRelations.enabled distinto en shard ${idx} (${lrEn} vs ${refLadderRelationsEnabled}); no se fusiona.`);
      process.exit(2);
    }
  }
  const haSha = s.metadataAudit?.holdoutArtifact?.manifestSha256 ?? null;
  if (refHoldoutArtifactSha !== null || haSha !== null) {
    if (haSha !== refHoldoutArtifactSha) {
      console.error(`ERROR: holdoutArtifact.manifestSha256 distinto en shard ${idx} (${haSha} vs ${refHoldoutArtifactSha}); no se fusiona.`);
      process.exit(2);
    }
  }
  const haName = s.metadataAudit?.holdoutArtifact?.artifactName ?? null;
  if (refHoldoutArtifactName !== null || haName !== null) {
    if (haName !== refHoldoutArtifactName) {
      console.error(`ERROR: holdoutArtifact.artifactName distinto en shard ${idx} (${haName} vs ${refHoldoutArtifactName}); no se fusiona.`);
      process.exit(2);
    }
  }
  const haRun = s.metadataAudit?.holdoutArtifact?.workflowRunId ?? null;
  if (refHoldoutRunId !== null || haRun !== null) {
    if (haRun !== refHoldoutRunId) {
      console.error(`ERROR: holdoutArtifact.workflowRunId distinto en shard ${idx} (${haRun} vs ${refHoldoutRunId}); no se fusiona.`);
      process.exit(2);
    }
  }
  const sdDigest = s.metadataAudit?.holdoutArtifact?.sourceData?.digestSha256 ?? null;
  if (refSourceDigest !== null || sdDigest !== null) {
    if (sdDigest !== refSourceDigest) {
      console.error(`ERROR: holdoutArtifact.sourceData.digestSha256 distinto en shard ${idx} (${sdDigest} vs ${refSourceDigest}); no se fusiona.`);
      process.exit(2);
    }
  }
  const sdKey = s.metadataAudit?.holdoutArtifact?.sourceData?.cacheKey ?? null;
  if (refSourceCacheKey !== null || sdKey !== null) {
    if (sdKey !== refSourceCacheKey) {
      console.error(`ERROR: holdoutArtifact.sourceData.cacheKey distinto en shard ${idx} (${sdKey} vs ${refSourceCacheKey}); no se fusiona.`);
      process.exit(2);
    }
  }
  const sdLadder = s.metadataAudit?.holdoutArtifact?.sourceData?.ladderSha256 ?? null;
  if (refSourceLadderSha !== null || sdLadder !== null) {
    if (sdLadder !== refSourceLadderSha) {
      console.error(`ERROR: holdoutArtifact.sourceData.ladderSha256 distinto en shard ${idx} (${sdLadder} vs ${refSourceLadderSha}); no se fusiona.`);
      process.exit(2);
    }
  }
  const sdMaster = s.metadataAudit?.holdoutArtifact?.sourceData?.masterSha256 ?? null;
  if (refSourceMasterSha !== null || sdMaster !== null) {
    if (sdMaster !== refSourceMasterSha) {
      console.error(`ERROR: holdoutArtifact.sourceData.masterSha256 distinto en shard ${idx} (${sdMaster} vs ${refSourceMasterSha}); no se fusiona.`);
      process.exit(2);
    }
  }
  const sdPatch = s.metadataAudit?.holdoutArtifact?.sourceData?.patchChangesSha256 ?? null;
  if (refSourcePatchChangesSha !== null || sdPatch !== null) {
    if (sdPatch !== refSourcePatchChangesSha) {
      console.error(`ERROR: holdoutArtifact.sourceData.patchChangesSha256 distinto en shard ${idx} (${sdPatch} vs ${refSourcePatchChangesSha}); no se fusiona.`);
      process.exit(2);
    }
  }
  const proDis = s.metadataAudit?.proMeta?.disabled ?? null;
  if (proDis !== refProDisabled) {
    console.error(`ERROR: proMeta.disabled distinto en shard ${idx} (${proDis} vs ${refProDisabled}); no se fusiona.`);
    process.exit(2);
  }
  const eCfg = s.metadataAudit?.evalConfig ? JSON.stringify(s.metadataAudit.evalConfig) : null;
  if (refEvalConfig !== null || eCfg !== null) {
    if (eCfg !== refEvalConfig) {
      console.error(`ERROR: evalConfig distinto en shard ${idx}; no se fusiona.`);
      process.exit(2);
    }
  }
  if ((s.testCount ?? null) !== refTestCount) {
    console.error(`ERROR: testCount distinto en shard ${idx} (${s.testCount} vs ${refTestCount}); no se fusiona.`);
    process.exit(2);
  }
}

const anyLegacyDrops = shards.some((s) => (s.commonCohort?.manifest?.droppedObservationCount ?? 0) > 0);
const reports = mergeReports(shards.map((s) => s.reports ?? []), isFastReport, anyLegacyDrops);
const partialSweep = mergeReports(shards.map((s) => s.partialSweep ?? []), isFastSweep, anyLegacyDrops);

const paired = (s0.paired ?? []).map((p0: Json) => {
  if (isFastPaired(p0.nameA, p0.nameB)) return p0;
  const parts = shards.map((s) => (s.paired ?? []).find((p: Json) => p.nameA === p0.nameA && p.nameB === p0.nameB)).filter(Boolean) as Json[];
  return {
    ...p0,
    matches: parts.reduce((sum, p) => sum + p.matches, 0),
    meanDeltaA: wavg(parts.map((p) => [p.meanDeltaA, p.matches] as [number, number])),
    meanDeltaB: wavg(parts.map((p) => [p.meanDeltaB, p.matches] as [number, number])),
    diffAminusB: poolPairedDiffCI(parts.map((p) => p.diffAminusB)),
    mergedShards: parts.length,
  };
});

const temporalSummary = (s0.temporalSummary ?? []).map((w0: Json, i: number) => {
  const parts = shards.map((s) => s.temporalSummary?.[i]).filter(Boolean) as Json[];
  const pool = (k: string) => poolPairedDiffCI(parts.map((w) => w[k]));
  return {
    ...w0,
    engineMatches: parts.reduce((sum, w) => sum + (w.engineMatches ?? 0), 0),
    hybrid75: pool('hybrid75'),
    hybrid75Lane: pool('hybrid75Lane'),
    hybrid75Both: pool('hybrid75Both'),
  };
});

const isFastLogPaired = (a: string, b: string) => a === 'logistic_L2' && (b === 'winrate' || b.startsWith('wr+'));
let mergedLogistic: Json | undefined;
if (shards.some((s) => s.experimentalLogistic?.enabled)) {
  const l0 = s0.experimentalLogistic;
  if (l0?.enabled) {
    const manifestHash = l0.testManifest?.sha256;
    const mismatch = shards.find((s) => s.experimentalLogistic?.testManifest?.sha256 && s.experimentalLogistic.testManifest.sha256 !== manifestHash);
    if (mismatch) {
      console.error('ERROR: los shards tienen testManifest.sha256 distintos para experimentalLogistic; no se fusiona.');
      process.exit(2);
    }
    const logPaired = (l0.paired ?? []).map((p0: Json) => {
      if (isFastLogPaired(p0.nameA, p0.nameB)) return p0;
      const parts = shards.map((s) => (s.experimentalLogistic?.paired ?? []).find((p: Json) => p.nameA === p0.nameA && p.nameB === p0.nameB)).filter(Boolean) as Json[];
      return {
        ...p0,
        matches: parts.reduce((sum, p) => sum + p.matches, 0),
        meanDeltaA: wavg(parts.map((p) => [p.meanDeltaA, p.matches] as [number, number])),
        meanDeltaB: wavg(parts.map((p) => [p.meanDeltaB, p.matches] as [number, number])),
        diffAminusB: poolPairedDiffCI(parts.map((p) => p.diffAminusB)),
        mergedShards: parts.length,
      };
    });
    mergedLogistic = { ...l0, paired: logPaired };
  }
}

let mergedCommonCohort: Json | undefined;
if (shards.some((s) => s.commonCohort?.manifest)) {
  if (!shards.every((s) => s.commonCohort?.manifest)) {
    console.error('ERROR: algunos shards incluyen commonCohort y otros no; no se fusiona.');
    process.exit(2);
  }
  const c0 = s0.commonCohort;
  const cond0 = JSON.stringify(c0.manifest.conditions);
  const sys0 = JSON.stringify(c0.systemNames);
  const seenMatchIds = new Set<string>();
  const allMatchIds: string[] = [];
  const mergedDropped: Json[] = [];
  let totalObs = 0;
  let totalDropped = 0;

  for (const s of shards) {
    const cc = s.commonCohort;
    const shardIndex = s.shard?.index ?? null;
    if (JSON.stringify(cc.manifest.conditions) !== cond0) {
      console.error(`ERROR: los shards tienen condiciones de commonCohort distintas (shard ${shardIndex}); no se fusiona.`);
      process.exit(2);
    }
    if (JSON.stringify(cc.systemNames) !== sys0) {
      console.error(`ERROR: los shards evaluaron conjuntos de sistemas distintos en commonCohort (shard ${shardIndex}); no se fusiona.`);
      process.exit(2);
    }
    for (const id of cc.manifest.matchIds ?? []) {
      if (seenMatchIds.has(id)) {
        console.error(`ERROR: solapamiento de Match ID (${id}) entre shards de commonCohort; no se fusiona.`);
        process.exit(2);
      }
      seenMatchIds.add(id);
      allMatchIds.push(id);
    }
    const shardDroppedList = Array.isArray(cc.dropped) ? cc.dropped : [];
    const shardDroppedCount = cc.manifest.droppedObservationCount ?? 0;
    if (shardDroppedList.length !== shardDroppedCount) {
      console.error(
        `ERROR: inconsistencia en shard ${shardIndex}: dropped.length (${shardDroppedList.length}) !== droppedObservationCount (${shardDroppedCount}); no se fusiona.`
      );
      process.exit(2);
    }
    for (const rec of shardDroppedList) {
      mergedDropped.push({ ...rec, shardIndex });
    }
    totalObs += cc.manifest.observationCount ?? 0;
    totalDropped += shardDroppedCount;
  }

  allMatchIds.sort((a, b) => a.localeCompare(b));
  const combinedMatchIdsSha = crypto.createHash('sha256').update(allMatchIds.join('\n')).digest('hex');
  const hasCommonDrops = totalDropped > 0;
  const commonReports = mergeReports(shards.map((s) => s.commonCohort.reports ?? []), () => false, hasCommonDrops);
  const commonPaired = (c0.paired ?? []).map((p0: Json) => {
    const parts = shards.map((s) => (s.commonCohort.paired ?? []).find((p: Json) => p.nameA === p0.nameA && p.nameB === p0.nameB)).filter(Boolean) as Json[];
    return {
      ...p0,
      matches: parts.reduce((sum, p) => sum + p.matches, 0),
      meanDeltaA: wavg(parts.map((p) => [p.meanDeltaA, p.matches] as [number, number])),
      meanDeltaB: wavg(parts.map((p) => [p.meanDeltaB, p.matches] as [number, number])),
      diffAminusB: poolPairedDiffCI(parts.map((p) => p.diffAminusB)),
      mergedShards: parts.length,
    };
  });

  // Nota honesta: sin exportar hashes individuales por observación en los JSON de shard,
  // este hash identifica los manifiestos de observaciones de cada shard (depende del particionado).
  const shardObsManifestsSha = crypto
    .createHash('sha256')
    .update(shards.map((s) => `${s.shard?.index ?? '?'}:${s.commonCohort.manifest.observationsSha256}`).join('\n'))
    .digest('hex');

  mergedCommonCohort = {
    manifest: {
      version: 1,
      conditions: c0.manifest.conditions,
      matchIds: allMatchIds,
      matchIdsSha256: combinedMatchIdsSha,
      observationCount: totalObs,
      droppedObservationCount: totalDropped,
      shardObservationManifestsSha256: shardObsManifestsSha,
      shardObservationManifestsNote:
        'SHA-256 sobre los hashes observationsSha256 por shard ordenados por shard.index. No equivale al hash canónico independiente del particionado porque los shards no almacenan hashes por observación.',
    },
    systemNames: c0.systemNames,
    dropped: mergedDropped,
    reports: commonReports,
    paired: commonPaired,
  };
}

const pp = (v: number) => (Number.isFinite(v) ? `${v >= 0 ? '+' : ''}${(v * 100).toFixed(2)} pp` : 'n/a');
const pct = (v: number) => (Number.isFinite(v) ? `${(v * 100).toFixed(1)}%` : 'n/a');
const ci = (c: Json) => `${pp(c.meanDiff)} [${pp(c.ciLow)}, ${pp(c.ciHigh)}] (n=${c.n})`;

console.log(`Fusionados ${shards.length} shards (${shards.map((s) => s.shard?.index ?? '?').join(', ')}).`);
console.log(`Partidas rápidas (nivel diagnóstico): ${s0.testCount} · partidas del motor (suma shards): ${shards.reduce((s, x) => s + (x.engineTestCount ?? 0), 0)}`);
if (s0.supportSource) console.log(`Fuente de soporte (bySupport): ${s0.supportSource}`);

if (mergedCommonCohort) {
  console.log(`\n== COHORTE COMÚN FUSIONADA [FUENTE PRINCIPAL COMPARATIVA] (${mergedCommonCohort.systemNames.length} sistemas · n=${mergedCommonCohort.manifest.matchIds.length} partidas · obs=${mergedCommonCohort.manifest.observationCount} · dropped=${mergedCommonCohort.manifest.droppedObservationCount} · matchIdsSha256=${mergedCommonCohort.manifest.matchIdsSha256.slice(0, 16)}) ==`);
  const many = mergedCommonCohort.reports.length > 40;
  const sortedReports = [...mergedCommonCohort.reports].sort((x: Json, y: Json) => (y.winnerMinusLoser?.meanDiff ?? -1e9) - (x.winnerMinusLoser?.meanDiff ?? -1e9));
  console.log(`  [A] Métrica principal (Δpct W−L) y topKRate (hit-rate: frecuencia en que el pick real aparece en las primeras K recomendaciones)${many ? ` — ordenado por Δ; se muestran los 40 mejores de ${sortedReports.length} y los 5 peores` : ''}:`);
  const shownA = many ? [...sortedReports.slice(0, 40), ...sortedReports.slice(-5)] : mergedCommonCohort.reports;
  for (const r of shownA) {
    console.log(
      `    ${String(r.name).padEnd(14)} Δ=${ci(r.winnerMinusLoser)} | top1Rate=${pct(r.top1Rate)} top3Rate=${pct(r.top3Rate)} top5Rate=${pct(r.top5Rate)} top10Rate=${pct(r.top10Rate)}`
    );
  }
  console.log('  [B] topKWinRate (resultado condicional: winrate de equipos cuyo pick real cayó en el top K; NO es accuracy convencional):');
  for (const r of (many ? sortedReports.slice(0, 10) : mergedCommonCohort.reports)) {
    console.log(
      `    ${String(r.name).padEnd(14)} ` +
        (r.topKWinRate ?? []).map((t: Json) => `top${t.k}WR=${pct(t.winRate)} (n=${t.n})`).join('  ')
    );
  }
  console.log('  [C] Comparaciones pareadas (A − B sobre exactamente la misma intersección):');
  const pairedAll: Json[] = mergedCommonCohort.paired;
  const BASES = ['winrate', 'wr+lane'];
  const vsBase = (base: string) => pairedAll.filter((x: Json) => x.diffAminusB && Number.isFinite(x.diffAminusB.meanDiff) && (x.nameA === base || x.nameB === base)).map((x: Json) => {
    const flip = x.nameB === base; const d = x.diffAminusB; // diferencia del otro sistema MENOS la base
    const other = flip ? x.nameA : x.nameB; return { other, mean: flip ? d.meanDiff : -d.meanDiff, lo: flip ? d.ciLow : -d.ciHigh, hi: flip ? d.ciHigh : -d.ciLow };
  }).filter((r: Json) => !['engine', 'hybrid 75%', 'winrate', 'wr+lane'].includes(r.other)).sort((u: Json, v: Json) => v.mean - u.mean);
  const shownC = many ? [] : pairedAll;
  if (many) for (const base of BASES) {
    const rows = vsBase(base);
    console.log(`    — sistemas menos la base «${base}» (${rows.length} comparaciones; mejores 15 y peores 3):`);
    for (const r of [...rows.slice(0, 15), ...rows.slice(-3)]) console.log(`      ${String(r.other).padEnd(44)} diff=${pp(r.mean)} [${pp(r.lo)}, ${pp(r.hi)}]`);
  }
  // Ajuste por comparaciones múltiples (Holm, α=0,05) sobre TODOS los pares calculados; p aproximado normal con se = ancho IC95 / (2·1,96).
  {
    const erfc = (x: number) => { const z = Math.abs(x); const t = 1 / (1 + 0.5 * z); const r = t * Math.exp(-z * z - 1.26551223 + t * (1.00002368 + t * (0.37409196 + t * (0.09678418 + t * (-0.18628806 + t * (0.27886807 + t * (-1.13520398 + t * (1.48851587 + t * (-0.82215223 + t * 0.17087277))))))))); return x >= 0 ? r : 2 - r; };
    const isConfirm = (x: Json) => (BASES.includes(x.nameA) !== BASES.includes(x.nameB)) && ![x.nameA, x.nameB].some((n: string) => n === 'engine' || n === 'hybrid 75%');
    const items = pairedAll.filter((x: Json) => isConfirm(x) && x.diffAminusB && Number.isFinite(x.diffAminusB.meanDiff)).map((x: Json) => {
      const d = x.diffAminusB; const se = (d.ciHigh - d.ciLow) / (2 * 1.96); const z = se > 0 ? d.meanDiff / se : 0; return { x, p: erfc(Math.abs(z) / Math.SQRT2) };
    }).sort((u, v) => u.p - v.p);
    const m = items.length; let survive = 0;
    for (let i = 0; i < m; i++) { if (items[i].p <= 0.05 / (m - i)) survive = i + 1; else break; }
    console.log(`  [C2] Ajuste por comparaciones múltiples (Holm, α=0,05) sobre la familia confirmatoria = cada sistema vs winrate y vs wr+lane (excluye motor/híbrido), m=${m}: ${survive} diferencia(s) sobreviven.`);
    for (const it of items.slice(0, Math.min(survive, 30))) console.log(`    ✔ ${`${it.x.nameA} vs ${it.x.nameB}`.padEnd(40)} diff=${ci(it.x.diffAminusB)} p≈${it.p.toExponential(2)}`);
    if (survive === 0) console.log('    (ninguna: las diferencias observadas son compatibles con ruido tras corregir por la cantidad de comparaciones)');
  }
}

console.log('\n== [LEGADO / DIAGNÓSTICO SEPARADO — NO mezclar denominadores con commonCohort] ==');
console.log('  Δpct(W−L) por ranker:');
for (const r of reports) console.log(`    ${String(r.name).padEnd(76)} ${ci(r.winnerMinusLoser)}`);
console.log('  topKRate (hit-rate):');
for (const r of reports) {
  console.log(`    ${String(r.name).slice(0, 60).padEnd(60)} top1Rate=${pct(r.top1Rate)} top3Rate=${pct(r.top3Rate)} top5Rate=${pct(r.top5Rate)} top10Rate=${pct(r.top10Rate)}`);
}
console.log('  topKWinRate (winrate condicional si el pick real quedó en top K — NO es accuracy):');
for (const r of reports) {
  console.log(`    ${String(r.name).slice(0, 60).padEnd(60)} ` + (r.topKWinRate ?? []).map((t: Json) => `top${t.k}WR=${pct(t.winRate)} (n=${t.n})`).join('  '));
}
console.log('  Comparaciones pareadas (legado):');
for (const p of paired) {
  const c = p.diffAminusB;
  const v = c.ciLow > 0 ? `${p.nameA} > ${p.nameB} (sig.)` : c.ciHigh < 0 ? `${p.nameB} > ${p.nameA} (sig.)` : 'no concluyente';
  console.log(`    ${`${p.nameA} vs ${p.nameB}`.padEnd(44)} diff=${ci(c)} → ${v}`);
}
console.log('  Visibilidad parcial (revealK, legado):');
for (const r of partialSweep) console.log(`    ${String(r.name).padEnd(34)} ${ci(r.winnerMinusLoser)}`);
console.log('  Ventanas temporales (legado):');
for (const w of temporalSummary) {
  console.log(`    ${String(w.label).padEnd(10)} (n=${w.matches}/motor ${w.engineMatches}) wr=${pp(w.winrate.meanDiff)} wr+lane=${pp(w.wrLane.meanDiff)} wr+lane+syn=${pp(w.wrBoth.meanDiff)} h75=${pp(w.hybrid75.meanDiff)} h75+lane=${pp(w.hybrid75Lane.meanDiff)} h75+lane+syn=${pp(w.hybrid75Both.meanDiff)}`);
}

if (mergedLogistic) {
  const p = mergedLogistic.probabilistic;
  console.log('\n== Regresión logística L2 (experimental, ASOCIACIONAL) ==');
  console.log(`  manifest sha256=${mergedLogistic.testManifest?.sha256 ?? 'n/d'} · λ=${mergedLogistic.trainSummary?.lambda}`);
  console.log(`  RANKING Δpct(W−L): ${ci(mergedLogistic.report.winnerMinusLoser)}`);
  for (const x of mergedLogistic.paired ?? []) {
    console.log(`    ${`${x.nameA} vs ${x.nameB}`.padEnd(38)} diff=${ci(x.diffAminusB)}`);
  }
  console.log(`  PROBABILIDAD (separada): Brier=${p.brier.toFixed(5)} (const=${p.constantBaselineBrier.toFixed(5)}) · LogLoss=${p.logLoss.toFixed(5)} (const=${p.constantBaselineLogLoss.toFixed(5)}) · ECE=${p.ece.toFixed(5)}`);
}

const wpParts = shards.map((x: Json) => x.winPrediction).filter(Boolean);
let mergedWinPrediction: Json | null = null;
if (wpParts.length === shards.length && wpParts.length > 0) {
  const counts = mergeWinPrediction(wpParts.map((x: Json) => x.counts));
  const trainBlueRate = wpParts.reduce((a: number, x: Json) => a + x.trainBlueRate, 0) / wpParts.length;
  const w = summarizeWinPrediction(counts, trainBlueRate);
  mergedWinPrediction = { counts, trainBlueRate, summary: w };
  console.log('\n== Predicción del ganador con el draft completo (modelo logístico; métrica APARTE del ranking de picks) ==');
  console.log(`  n=${w.n} · accuracy=${(w.accuracy * 100).toFixed(2)}% [${(w.accCiLow * 100).toFixed(2)}%, ${(w.accCiHigh * 100).toFixed(2)}%] · siempre-el-lado-mayoritario=${(w.majorityAccuracy * 100).toFixed(2)}%`);
  console.log(`  Brier=${w.brier.toFixed(5)} (const=${w.brierConst.toFixed(5)}) · LogLoss=${w.logLoss.toFixed(5)} (const=${w.logLossConst.toFixed(5)}) · ECE=${w.ece.toFixed(4)}`);
} else if (wpParts.length) console.log(`\n(predicción del ganador: solo ${wpParts.length}/${shards.length} shards la traen; no se fusiona)`);

{
  const parts = shards.map((x: Json) => x.winPredictionExtra).filter(Boolean);
  if (parts.length === shards.length && parts.length > 0) {
    const names = Object.keys(parts[0].counts);
    const trainBlueRate = parts.reduce((a: number, x: Json) => a + x.trainBlueRate, 0) / parts.length;
    console.log('\n== Predicción del ganador con el draft completo: modelos de equipos (BT / BT-pairs; métrica APARTE) ==');
    for (const nme of names) {
      const counts = mergeWinPrediction(parts.map((x: Json) => x.counts[nme]));
      const w = summarizeWinPrediction(counts, trainBlueRate);
      console.log(`  ${nme.padEnd(36)} n=${w.n} accuracy=${(w.accuracy * 100).toFixed(2)}% [${(w.accCiLow * 100).toFixed(2)}%, ${(w.accCiHigh * 100).toFixed(2)}%] · mayoría=${(w.majorityAccuracy * 100).toFixed(2)}% · Brier=${w.brier.toFixed(5)} (const ${w.brierConst.toFixed(5)}) · LogLoss=${w.logLoss.toFixed(5)} (const ${w.logLossConst.toFixed(5)}) · ECE=${w.ece.toFixed(4)}`);
    }
  }
}

if (outFile) {
  fs.writeFileSync(
    outFile,
    JSON.stringify(
      {
        merged: true,
        shards: shards.length,
        supportSource: s0.supportSource,
        ...(s0.metadataAudit ? { metadataAudit: s0.metadataAudit } : {}),
        ...(mergedCommonCohort ? { commonCohort: mergedCommonCohort } : {}),
        ...(mergedWinPrediction ? { winPrediction: mergedWinPrediction } : {}),
        reports,
        paired,
        partialSweep,
        temporalSummary,
        ...(mergedLogistic ? { experimentalLogistic: mergedLogistic } : {}),
      },
      null,
      2
    )
  );
  console.log(`\nJSON fusionado en ${outFile}`);
}
