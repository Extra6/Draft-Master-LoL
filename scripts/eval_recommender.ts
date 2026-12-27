/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * Etapa 0 — Benchmark del recomendador del overlay basado en resultados reales.
 *
 * Uso en CI (muestra real de Diamante 4+):
 *   npx tsx scripts/eval_recommender.ts [--dir .cache/ladder] [--holdout-dir <dir>] [--max 1000] [--min-master 6] [--json out.json]
 *
 * Validación local del pipeline (400 drafts incluidos, NO concluyente estadísticamente):
 *   npx tsx scripts/eval_recommender.ts --drafts src/data/ladderDrafts.json --max 40
 */

import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import type { Role } from '../src/types';
import { OFFICIAL_173_CHAMPIONS } from '../src/utils/officialChampionsData';
import { resolveDraftmasterChampionId } from '../src/utils/championNumericKeys';
import { masterCount, type LadderMatch } from '../src/ladder/aggregate';
import { loadMasterUnion, DEFAULT_MIN_MASTER } from './_masterList';
import { selectExactSealed } from '../src/research/sealedCut';
import { ladderVs, setLadderRelationsForTest } from '../src/utils/ladderRelations';
import { getProMetaProvenance } from '../src/utils/proMeta';
import { DATA_DRAGON_VERSION } from '../src/engines/interactions/abilityModels';
import { TARGET_PATCH, validateLadderMetaShape } from '../src/engines/evidence/empiricalPolicy';
import { trainBradleyTerrySelectLambda, btStrength, btBlueProb } from '../src/research/bradleyTerry';
import { buildPlayerChampStats, makePlayerAwareRanker, playerCoverage, buildPlayerOverall, fitSkillCoefficients, skillAdjustedBlueProb } from '../src/research/playerHistory';
import { trainUnifiedVariants, makeUnifiedRanker, unifiedProb, UNIFIED_FEATURE_NAMES, HISTORY_FEATURE_INDEX } from '../src/research/unifiedRecommender';
import { trainPairLogisticSelect, makePairLogisticRanker, pairBlueProb } from '../src/research/pairLogistic';
import { allBordaCombos, memoizeRanker } from '../src/research/rankerCombos';
import { FEATURE_SUM_FAMILY, makeFeatureSumRanker, makeBordaEnsemble } from '../src/research/featureSumRankers';
import { evaluateWinPrediction, evaluateDirectWinPrediction, summarizeWinPrediction, type WinPredictionCounts } from '../src/research/winPrediction';
import {
  setPickExporter,
  buildMaskedDraft,
  computeTrainingRoleStats,
  splitTrainTest,
  sampleEvenly,
  shardEntries,
  evaluateRecommender,
  evaluatePaired,
  evaluateCommonCohort,
  EVAL_ROLES,
  makeEngineRanker,
  makeCachedRanker,
  makeHybridRanker,
  makePopularityRanker,
  makeRandomRanker,
  makeRoleWinrateRanker,
  makeRelationRanker,
  computePairTrainingStats,
  buildTemporalWindows,
  dedupeAndSortChronologically,
  type EvalDraftEntry,
  type PairedEvalReport,
  type RecommenderEvalReport,
  type NamedRanker,
} from '../src/research/recommenderEval';
import {
  DEFAULT_LOGISTIC_FEATURE_CONFIG,
  checkDisjointPartitions,
  computeSealedManifest,
  evaluateProbabilisticMetrics,
  buildLogisticStats,
  makeLogisticRanker,
  predictCandidateWinProb,
  selectLambdaTemporalCV,
  trainLogisticRecommender,
  type LogisticFeatureConfig,
  type ProbabilisticEvalReport,
  type SealedManifest,
} from '../src/research/logisticRecommender';

const arg = (n: string, d: string) => {
  const i = process.argv.indexOf(`--${n}`);
  return i > 0 ? process.argv[i + 1] : d;
};

const dir = arg('dir', '.cache/ladder');
const draftsFile = arg('drafts', '');
const holdoutDir = arg('holdout-dir', '');
const maxMatches = Math.max(10, Number(arg('max', '400')));
// Barrido de las opciones del motor ya medidas y sin efecto (noDoubleCount, smoothComposition, strictAoe, flexRoles, compWeight): apagado por defecto.
const optInSweep = process.argv.includes('--opt-in-sweep');
// Nivel "rápido": rankers SIN motor (winrate, cruce, sinergia, contracción, azar, popularidad) se evalúan con muchas más partidas,
// porque cuestan microsegundos por pick. El motor (y los híbridos que lo usan) siguen limitados por --max (cuesta ~100 ms por pick).
// Por defecto --max-fast = --max (comportamiento idéntico al anterior).
// Shards del nivel motor: `--shard i/n` reparte maxMatches×n partidas del motor en n partes disjuntas (esta corrida evalúa la parte i).
// Cada shard evalúa igual TODO el nivel rápido (barato); scripts/merge_eval_shards.ts fusiona los JSON (el nivel rápido se toma una sola vez).
const [shardIdx, shardCount] = (() => {
  const m = /^(\d+)\/(\d+)$/.exec(arg('shard', '0/1'));
  if (!m) { console.error('--shard debe tener la forma i/n (p. ej. 0/4)'); process.exit(2); }
  const i = Number(m[1]), n = Number(m[2]);
  if (n < 1 || i >= n) { console.error('--shard fuera de rango'); process.exit(2); }
  return [i, n] as const;
})();
const maxFast = Math.max(maxMatches * shardCount, Number(arg('max-fast', String(maxMatches * shardCount))));
const minMaster = Number(arg('min-master', String(DEFAULT_MIN_MASTER)));
const jsonOut = arg('json', '');
// --export-picks <archivo.jsonl>: un registro por pick evaluado y por sistema (tablero visible exacto, bans, top-5, percentil, resultado).
const exportPicks = arg('export-picks', '');
// --experimental-logistic: modelo experimental aislado (APAGADO por defecto; cero impacto en producción).
const experimentalLogistic = process.argv.includes('--experimental-logistic');
// Variantes de ENTRENAMIENTO del modelo logístico (por defecto apagadas = diseño original): estadísticas fuera de pliegue en vez de leave-one-out, y filas con distintos picks visibles.
const logisticOofFolds = Number(arg('logistic-oof-folds', '0')) || 0;
const logisticRevealKs = arg('logistic-reveal-ks', '').split(',').map((x) => Number(x)).filter((x, i, a) => x >= 0 && x <= 9 && Number.isFinite(x) && a.indexOf(x) === i && arg('logistic-reveal-ks', '') !== '');
const logisticTrainExtra = { ...(logisticOofFolds >= 2 ? { oofFolds: logisticOofFolds } : {}), ...(logisticRevealKs.length ? { revealKs: logisticRevealKs } : {}) };
// --allow-global-meta: solo si se quiere inspeccionar a sabiendas sin DM_LADDER_META_FILE bajo --holdout-dir.
const allowGlobalMeta = process.argv.includes('--allow-global-meta');
// --disable-pro-meta: desactiva proMeta.json (Oracle's Elixir) en toda la corrida experimental (OFF por defecto).
const disableProMeta = process.argv.includes('--disable-pro-meta');
if (disableProMeta) process.env.DM_DISABLE_PRO_META = '1';
// --sealed-manifest <archivo.json>: manifiesto externo de partidas selladas (bloquea entrenamiento ante solapamiento).
const sealedManifestFile = arg('sealed-manifest', '');
const CUT_MS: number = holdoutDir ? JSON.parse(fs.readFileSync(path.join(holdoutDir, 'cut.json'), 'utf8')).cutMs : 0;
const trainFrac = Math.min(0.9, Math.max(0.1, Number(arg('train-frac', '0.7'))));

const POS: Record<string, Role> = {
  TOP: 'TOP',
  JUNGLE: 'JUNGLE',
  MIDDLE: 'MID',
  BOTTOM: 'ADC',
  UTILITY: 'SUPPORT',
};

let supportEnabled = true;
let supportSource = 'bundled_ladderRelations';
const holdoutManifestFile = arg('holdout-manifest', '');
let ladderMetaSha256: string | null = null;
let ladderRelationsSha256: string | null = null;
let holdoutArtifactAudit: {
  artifactName: string | null;
  workflowRunId: string | null;
  refDate: string | null;
  trainFrac: number | null;
  manifestSha256: string | null;
  files: Record<string, { sha256: string; bytes: number }> | null;
  sourceData: {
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
  } | null;
} | null = null;

function computeMatchSupport(blue: { championId: string; role: Role }[], red: { championId: string; role: Role }[]): number {
  if (!supportEnabled) return 0;
  let games = 0;
  for (let i = 0; i < 5; i++) {
    const b = blue[i];
    const r = red[i];
    if (!b || !r) continue;
    try {
      const x = ladderVs(b.championId, b.role as never, r.championId, r.role as never);
      const y = ladderVs(r.championId, r.role as never, b.championId, b.role as never);
      games += (x?.games ?? 0) + (y?.games ?? 0);
    } catch {
      /* sin datos */
    }
  }
  return games / 10;
}

function validateAndConfigureHoldout(): void {
  if (!holdoutDir) return;
  if (!process.env.DM_LADDER_META_FILE && !allowGlobalMeta) {
    console.error(
      'ERROR DE AISLAMIENTO: con --holdout-dir debés definir DM_LADDER_META_FILE=<holdout>/ladderMeta.json para evitar que el motor use src/data/ladderMeta.json global (o pasar --allow-global-meta explícitamente).'
    );
    process.exit(2);
  }
  if (process.env.DM_LADDER_META_FILE) {
    const metaPath = process.env.DM_LADDER_META_FILE;
    if (!fs.existsSync(metaPath)) {
      console.error(`ERROR DE AISLAMIENTO: DM_LADDER_META_FILE no existe físicamente (${metaPath}).`);
      process.exit(2);
    }
    try {
      const rawMetaBytes = fs.readFileSync(metaPath);
      const parsedMeta = JSON.parse(rawMetaBytes.toString('utf8'));
      validateLadderMetaShape(parsedMeta, metaPath);
      ladderMetaSha256 = crypto.createHash('sha256').update(rawMetaBytes).digest('hex');
    } catch (err) {
      console.error(`ERROR DE AISLAMIENTO: DM_LADDER_META_FILE inválido (${metaPath}): ${(err as Error).message}`);
      process.exit(2);
    }
  }
  const relFile = path.join(holdoutDir, 'ladderRelations.json');
  if (fs.existsSync(relFile)) {
    try {
      const rawRelBytes = fs.readFileSync(relFile);
      const parsedRel = JSON.parse(rawRelBytes.toString('utf8')) as Record<string, unknown>;
      if (!parsedRel || typeof parsedRel !== 'object' || Array.isArray(parsedRel) || !parsedRel.meta || !parsedRel.relations) {
        throw new Error('faltan objetos meta/relations');
      }
      ladderRelationsSha256 = crypto.createHash('sha256').update(rawRelBytes).digest('hex');
      setLadderRelationsForTest(parsedRel as never, null);
      supportEnabled = true;
      supportSource = `holdout_isolated (${relFile})`;
    } catch (err) {
      console.error(`ERROR DE AISLAMIENTO: ${relFile} inválido: ${(err as Error).message}`);
      process.exit(2);
    }
  } else {
    // Prohibir fallback silencioso a ladderRelations.json global cuando hay holdout.
    setLadderRelationsForTest(null, null);
    supportEnabled = false;
    supportSource = 'disabled_missing_holdout_relations';
    console.warn(`AVISO DE AISLAMIENTO: falta ${relFile}. Se desactiva el slice bySupport (sin recurrir a estadísticas globales).`);
  }
  if (holdoutManifestFile) {
    if (!fs.existsSync(holdoutManifestFile)) {
      console.error(`ERROR DE AISLAMIENTO: --holdout-manifest no existe (${holdoutManifestFile}).`);
      process.exit(2);
    }
    try {
      const hm = JSON.parse(fs.readFileSync(holdoutManifestFile, 'utf8')) as {
        artifactName?: string;
        workflowRunId?: string;
        refDate?: string | null;
        trainFrac?: number;
        manifestSha256?: string;
        files?: Record<string, { sha256: string; bytes: number }>;
        sourceData?: {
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
        } | null;
      };
      if (!hm || !hm.manifestSha256 || !hm.files) {
        throw new Error('faltan manifestSha256 o files');
      }
      if (hm.sourceData !== undefined && hm.sourceData !== null && !hm.sourceData.digestSha256) {
        throw new Error('sourceData carece de digestSha256');
      }
      if (ladderMetaSha256 && hm.files['ladderMeta.json']?.sha256 !== ladderMetaSha256) {
        throw new Error(`ladderMeta.json no coincide con el manifiesto (${ladderMetaSha256} vs ${hm.files['ladderMeta.json']?.sha256})`);
      }
      if (ladderRelationsSha256 && hm.files['ladderRelations.json']?.sha256 !== ladderRelationsSha256) {
        throw new Error(`ladderRelations.json no coincide con el manifiesto (${ladderRelationsSha256} vs ${hm.files['ladderRelations.json']?.sha256})`);
      }
      holdoutArtifactAudit = {
        artifactName: hm.artifactName ?? null,
        workflowRunId: hm.workflowRunId ?? null,
        refDate: hm.refDate ?? null,
        trainFrac: typeof hm.trainFrac === 'number' ? hm.trainFrac : null,
        manifestSha256: hm.manifestSha256,
        files: hm.files,
        sourceData: hm.sourceData ?? null,
      };
    } catch (err) {
      console.error(`ERROR DE AISLAMIENTO: --holdout-manifest inválido (${holdoutManifestFile}): ${(err as Error).message}`);
      process.exit(2);
    }
  }
}

function loadFromLadderCache(): {
  entries: EvalDraftEntry[];
  skipped: number;
  sourceLabel: string;
  duplicatesRemoved: number;
  invalidTimestamps: number;
} {
  if (!fs.existsSync(dir)) {
    console.error(`No existe ${dir}. Corré npm run build:ladder o usá --drafts src/data/ladderDrafts.json para validar el pipeline.`);
    process.exit(1);
  }
  const ml = loadMasterUnion();
  if (minMaster > 0 && !ml.puuids.size) {
    console.warn('AVISO: sin listas Diamante 4+ (.cache/master): no se puede verificar el rango. Se evalúa SIN verificar.');
  }

  const files: string[] = [];
  for (const r of fs.readdirSync(dir).sort()) {
    const d = path.join(dir, r);
    if (!fs.statSync(d).isDirectory()) continue;
    for (const f of fs.readdirSync(d).sort()) if (f.endsWith('.json')) files.push(path.join(d, f));
  }
  // Leemos TODAS las partidas válidas y ordenamos cronológicamente ANTES de aplicar maxFast,
  // para que el orden lexicográfico de los archivos nunca determine qué partidas entran al split.
  const rawEntries: EvalDraftEntry[] = [];
  let skipped = 0;
  for (let i = 0; i < files.length; i++) {
    let m: LadderMatch & { info?: { teams?: Array<{ teamId?: number; bans?: Array<{ championId?: number }> }> } };
    try {
      m = JSON.parse(fs.readFileSync(files[i], 'utf8'));
    } catch {
      skipped++;
      continue;
    }
    const parts = m.info?.participants;
    if (minMaster > 0 && ml.puuids.size && masterCount(m, ml.puuids) < minMaster) { skipped++; continue; }
    const ts = m.info?.gameEndTimestamp ?? m.info?.gameCreation ?? 0;
    if (!Number.isFinite(ts) || ts <= 0) { skipped++; continue; }
    if (!parts || parts.length !== 10 || m.info?.queueId !== 420 || (m.info?.gameDuration ?? 0) < 900) {
      skipped++;
      continue;
    }

    const side = (team: number) =>
      EVAL_ROLES.map((role) => {
        const p = parts.find((x) => x.teamId === team && POS[(x.teamPosition || '').toUpperCase()] === role);
        const id = p ? resolveDraftmasterChampionId({ numericKey: p.championId, riotChampionName: p.championName }) : null;
        return id ? { championId: id, role } : null;
      });
    const blue = side(100);
    const red = side(200);
    if (blue.some((s) => !s) || red.some((s) => !s)) {
      skipped++;
      continue;
    }
    const puuidOf = (team: number) => EVAL_ROLES.map((role) => parts.find((x) => x.teamId === team && POS[(x.teamPosition || '').toUpperCase()] === role)?.puuid ?? '');
    const bluePuuids = puuidOf(100), redPuuids = puuidOf(200);
    const blueClean = blue as { championId: string; role: Role }[];
    const redClean = red as { championId: string; role: Role }[];

    const bansOfTeam = (teamId: number): string[] => {
      const team = m.info?.teams?.find((t) => t.teamId === teamId);
      const out: string[] = [];
      for (const b of team?.bans ?? []) {
        if (!b?.championId || b.championId <= 0) continue;
        const id = resolveDraftmasterChampionId({ numericKey: b.championId });
        if (id && !out.includes(id)) out.push(id);
      }
      return out;
    };

    const matchId = m.metadata?.matchId || path.basename(files[i], '.json');
    rawEntries.push({
      id: matchId,
      blue: blueClean,
      red: redClean,
      blueBans: bansOfTeam(100),
      redBans: bansOfTeam(200),
      blueWon: Boolean(parts.find((x) => x.teamId === 100)?.win),
      timestampMs: ts,
      patch: String(m.info?.gameVersion ?? '').split('.').slice(0, 2).join('.') || 'unknown',
      support: computeMatchSupport(blueClean, redClean),
      ...(bluePuuids.every(Boolean) && redPuuids.every(Boolean) ? { players: { blue: bluePuuids, red: redPuuids } } : {}),
    });
  }

  const ordered = dedupeAndSortChronologically(rawEntries, { requirePositiveTimestamp: true });
  return {
    entries: ordered.entries,
    skipped,
    duplicatesRemoved: ordered.duplicateCount,
    invalidTimestamps: ordered.invalidTimestampCount,
    sourceLabel: holdoutDir
      ? `cache ladder (${dir}) con corte temporal holdout (${holdoutDir})`
      : `cache ladder (${dir})`,
  };
}

function loadFromDraftsJson(filePath: string): {
  entries: EvalDraftEntry[];
  skipped: number;
  sourceLabel: string;
  duplicatesRemoved: number;
  invalidTimestamps: number;
} {
  const raw = JSON.parse(fs.readFileSync(filePath, 'utf8')) as {
    meta?: { source?: string };
    drafts: Array<{ b: string[]; r: string[]; w: 'B' | 'R'; t?: number; p?: string }>;
  };
  setLadderRelationsForTest(null, null);
  ladderRelationsSha256 = null;
  supportEnabled = false;
  supportSource = 'disabled_drafts_json_no_isolated_relations';
  const rawEntries: EvalDraftEntry[] = [];
  let skipped = 0;
  for (let i = 0; i < raw.drafts.length; i++) {
    const d = raw.drafts[i];
    if (!Array.isArray(d.b) || !Array.isArray(d.r) || d.b.length !== 5 || d.r.length !== 5) {
      skipped++;
      continue;
    }
    const blue = EVAL_ROLES.map((role, idx) => ({ championId: d.b[idx], role }));
    const red = EVAL_ROLES.map((role, idx) => ({ championId: d.r[idx], role }));
    rawEntries.push({
      id: `draft_${i}`,
      blue,
      red,
      blueBans: [],
      redBans: [],
      blueWon: d.w === 'B',
      timestampMs: d.t ?? i,
      patch: d.p ?? 'bundled',
      support: 0,
    });
  }
  const ordered = dedupeAndSortChronologically(rawEntries);
  return {
    entries: ordered.entries,
    skipped,
    duplicatesRemoved: ordered.duplicateCount,
    invalidTimestamps: ordered.invalidTimestampCount,
    sourceLabel: `${filePath} (SOLO VALIDACIÓN DE PIPELINE — muestra chica, sin bans)`,
  };
}

function pct(x: number): string {
  return Number.isFinite(x) ? `${(x * 100).toFixed(1)}%` : 'n/d';
}

function pp(x: number): string {
  return Number.isFinite(x) ? `${x >= 0 ? '+' : ''}${(x * 100).toFixed(2)} pp` : 'n/d';
}

function printReport(r: RecommenderEvalReport): void {
  const ci = r.winnerMinusLoser;
  const sig =
    Number.isFinite(ci.ciLow) && ci.ciLow > 0
      ? 'SIGNIFICATIVO (+)'
      : Number.isFinite(ci.ciHigh) && ci.ciHigh < 0
      ? 'SIGNIFICATIVO (−)'
      : 'no concluyente (cruza 0)';
  console.log(`\n== ${r.name} ==`);
  if (r.topKWinRate?.length) {
    console.log('  win rate del equipo si su pick real quedó en el top K: ' + r.topKWinRate.map((t) => `top${t.k}=${Number.isFinite(t.winRate) ? (t.winRate * 100).toFixed(1) : 'n/a'}% [${Number.isFinite(t.ciLow) ? (t.ciLow * 100).toFixed(1) : '–'}, ${Number.isFinite(t.ciHigh) ? (t.ciHigh * 100).toFixed(1) : '–'}] (n=${t.n})`).join(' · '));
  }
  console.log(
    `  picks=${r.picks} (off-meta=${r.offMetaPicks}) · pool medio=${r.meanPoolSize.toFixed(1)} · en ranking=${pct(r.inRankedRate)} · latencia=${r.avgLatencyMs.toFixed(1)} ms/pick`
  );
  console.log(
    `  percentil medio=${pct(r.meanPercentile)} · rango medio=${r.meanRank.toFixed(1)} · top1=${pct(r.top1Rate)} · top3=${pct(r.top3Rate)} · top5=${pct(r.top5Rate)} · top10=${pct(r.top10Rate)}`
  );
  console.log(
    `  CLAVE Δpct (ganador − perdedor): ${pp(ci.meanDiff)}  [IC95%: ${pp(ci.ciLow)}, ${pp(ci.ciHigh)}]  (win=${pct(r.winnerMeanPct)} vs lose=${pct(r.loserMeanPct)}, n=${ci.n}) → ${sig}`
  );
  console.log('  Por rol:');
  for (const s of r.byRole) {
    console.log(
      `    ${s.label.padEnd(8)} pct=${pct(s.meanPercentile)}  top3=${pct(s.top3Rate)}  Δ(W−L)=${pp(s.winnerMinusLoser.meanDiff)} [${pp(s.winnerMinusLoser.ciLow)}, ${pp(s.winnerMinusLoser.ciHigh)}] (n=${s.winnerMinusLoser.n})`
    );
  }
  if (r.byPatch.length > 1) {
    console.log('  Por parche:');
    for (const s of r.byPatch) {
      console.log(
        `    ${s.label.padEnd(8)} pct=${pct(s.meanPercentile)}  top3=${pct(s.top3Rate)}  Δ(W−L)=${pp(s.winnerMinusLoser.meanDiff)} (n=${s.winnerMinusLoser.n})`
      );
    }
  }
  console.log('  Por respaldo de datos:');
  for (const s of r.bySupport) {
    console.log(
      `    ${s.label.padEnd(18)} pct=${pct(s.meanPercentile)}  top3=${pct(s.top3Rate)}  Δ(W−L)=${pp(s.winnerMinusLoser.meanDiff)} (n=${s.winnerMinusLoser.n})`
    );
  }
}

function printProbabilisticReport(r: ProbabilisticEvalReport): void {
  const db = r.brierDiffVsConstant;
  const dl = r.logLossDiffVsConstant;
  console.log(`\n== Métricas PROBABILÍSTICAS [SEPARADAS de Δpct/Top-K]: ${r.name} ==`);
  console.log(`  n=${r.n} picks (${r.matches} partidas) · tasa positiva=${(r.positiveRate * 100).toFixed(2)}% · revealK=${r.revealK} · orden=${r.pickOrderMode}`);
  console.log(`  Brier=${r.brier.toFixed(5)} (const=${r.constantBaselineBrier.toFixed(5)}, diff=${db.meanDiff.toFixed(5)} [${db.ciLow.toFixed(5)}, ${db.ciHigh.toFixed(5)}])`);
  console.log(`  LogLoss=${r.logLoss.toFixed(5)} (const=${r.constantBaselineLogLoss.toFixed(5)}, diff=${dl.meanDiff.toFixed(5)} [${dl.ciLow.toFixed(5)}, ${dl.ciHigh.toFixed(5)}])`);
  console.log(`  ECE (10 bins)=${r.ece.toFixed(5)}`);
  const populated = r.bins.filter((b) => b.count > 0);
  for (const b of populated) {
    console.log(`    [${b.low.toFixed(1)}, ${b.high.toFixed(1)}) n=${String(b.count).padStart(5)}  pred=${(b.meanPred * 100).toFixed(1)}%  obs=${(b.obsRate * 100).toFixed(1)}%`);
  }
  console.log(`  Nota: ${r.note}`);
}

function main(): void {
  let exportFd: number | null = null;
  if (exportPicks) {
    exportFd = fs.openSync(exportPicks, 'w');
    const fd = exportFd;
    setPickExporter((r) => {
      fs.writeSync(fd, JSON.stringify(r) + '\n');
    });
  }
  try {
  validateAndConfigureHoldout();
  const loaded = draftsFile ? loadFromDraftsJson(draftsFile) : loadFromLadderCache();
  const entries = loaded.entries;

  // Exporta las partidas (sin puuids) para entrenar el artefacto BT del producto (build_bt_artifact.ts) y termina.
  const exportEntriesPath = arg('export-entries', '');
  if (exportEntriesPath) {
    const slim = entries.map(({ players: _players, ...rest }) => rest);
    fs.writeFileSync(exportEntriesPath, JSON.stringify(slim));
    console.log(`Exportadas ${slim.length} partidas a ${exportEntriesPath} (sin identificadores de jugador).`);
    return;
  }

  console.log(`Fuente: ${loaded.sourceLabel}`);
  console.log(`Fuente de soporte (bySupport): ${supportSource}`);
  console.log(
    `Partidas cargadas (ordenadas cronológicamente y deduplicadas): ${entries.length} (omitidas: ${loaded.skipped}, duplicadas: ${loaded.duplicatesRemoved}, timestamps inválidos: ${loaded.invalidTimestamps})`
  );

  if (entries.length < 10) {
    console.error(`Muy pocas partidas evaluables (${entries.length}).`);
    process.exit(2);
  }

  // Corte temporal entrenamiento (para baselines sin fuga) / prueba (evaluación).
  // Con --sealed-manifest la prueba es EXACTAMENTE la cohorte del manifiesto (sin truncar ni muestrear); requiere holdout con corte explícito.
  let sealedSel: { trainEntries: typeof entries; testEntries: typeof entries } | null = null;
  if (sealedManifestFile) {
    if (!holdoutDir) throw new Error('--sealed-manifest requiere --holdout-dir (cut.json con corte explícito).');
    const cj = JSON.parse(fs.readFileSync(path.join(holdoutDir, 'cut.json'), 'utf8'));
    if (!cj.explicitCut) throw new Error('--sealed-manifest requiere un holdout generado con --cut-ms (cut.json.explicitCut).');
    const mf = JSON.parse(fs.readFileSync(sealedManifestFile, 'utf8')) as { manifest?: { matchIdsSha256?: string }; matchIds?: string[] };
    if (!mf.matchIds || !mf.manifest?.matchIdsSha256) throw new Error('manifiesto sellado inválido');
    sealedSel = selectExactSealed(entries, mf.matchIds, mf.manifest.matchIdsSha256, CUT_MS, maxFast);
    console.log(`Prueba SELLADA exacta: ${sealedSel.testEntries.length} partidas del manifiesto · train ${sealedSel.trainEntries.length}`);
  }
  const { trainEntries, testEntries } = sealedSel ?? splitTrainTest(entries, { cutMs: holdoutDir ? CUT_MS : 0, trainFrac, maxTest: maxFast });
  const disj = checkDisjointPartitions(trainEntries, testEntries);
  if (!disj.disjoint) {
    console.error(`ERROR DE AISLAMIENTO: solapamiento entre train y test (${disj.overlapCount} partidas).`);
    process.exit(2);
  }
  if (trainEntries.length > 0 && testEntries.length > 0) {
    const maxTrainTs = trainEntries[trainEntries.length - 1].timestampMs;
    const minTestTs = testEntries[0].timestampMs;
    if (holdoutDir && maxTrainTs >= minTestTs) {
      console.error(`ERROR TEMPORAL: max(train.ts)=${maxTrainTs} >= min(test.ts)=${minTestTs}.`);
      process.exit(2);
    }
  }
  // Partidas para el motor: submuestra uniforme y determinista de las del nivel rápido (misma muestra siempre).
  const enginePool = maxFast > maxMatches ? sampleEvenly(testEntries, maxMatches * shardCount) : testEntries;
  const engineEntries = shardEntries(enginePool, shardIdx, shardCount);
  if (shardCount > 1) console.log(`Shard ${shardIdx}/${shardCount}: ${engineEntries.length} partidas para el motor (de ${enginePool.length}).`);
  const baselineStats = computeTrainingRoleStats(trainEntries, 40);

  if (draftsFile) {
    console.log(
      `AVISO: modo validación con ${entries.length} drafts (${trainEntries.length} train para baselines / ${testEntries.length} test). No sacar conclusiones estadísticas.`
    );
  } else {
    console.log(
      `Split temporal: ${trainEntries.length} partidas para baselines (WR/popularidad) · ${testEntries.length} partidas evaluadas.`
    );
  }

  const engineRanker = makeCachedRanker(makeEngineRanker(OFFICIAL_173_CHAMPIONS, 26));
  const wrRanker = makeRoleWinrateRanker(baselineStats);
  const pairStats = computePairTrainingStats(trainEntries);
  const wrLaneRanker = makeRelationRanker(baselineStats, pairStats, { lane: true });
  const wrSynRanker = makeRelationRanker(baselineStats, pairStats, { synergy: true });
  const wrBothRanker = makeRelationRanker(baselineStats, pairStats, { lane: true, synergy: true });
  const hybrid75Ranker = makeHybridRanker(engineRanker, wrRanker, 0.75);
  const hybrid75LaneRanker = makeHybridRanker(engineRanker, wrLaneRanker, 0.75);
  const hybrid75BothRanker = makeHybridRanker(engineRanker, wrBothRanker, 0.75);
  const shrinkKs = [10, 30, 100] as const;
  const hybrid75ShrinkRankers = shrinkKs.map((k) => ({
    k,
    ranker: makeHybridRanker(engineRanker, makeRoleWinrateRanker(baselineStats, { extraShrinkK: k }), 0.75),
  }));
  const fullPoolRanker = makeCachedRanker(makeEngineRanker(OFFICIAL_173_CHAMPIONS, 173, 0, 173));
  const reports: RecommenderEvalReport[] = [
    evaluateRecommender('Motor actual (getBuilderRecommendationsDeterministic)', engineEntries, OFFICIAL_173_CHAMPIONS, engineRanker),
    evaluateRecommender('Baseline (a): Winrate de rol (contraído, sin fuga)', testEntries, OFFICIAL_173_CHAMPIONS, wrRanker),
    evaluateRecommender('Candidato: winrate de rol + cruce directo de línea (contraído, sin fuga)', testEntries, OFFICIAL_173_CHAMPIONS, wrLaneRanker),
    evaluateRecommender('Candidato: winrate de rol + sinergia con aliados (contraído, sin fuga)', testEntries, OFFICIAL_173_CHAMPIONS, wrSynRanker),
    evaluateRecommender('Candidato: winrate de rol + cruce + sinergia (contraído, sin fuga)', testEntries, OFFICIAL_173_CHAMPIONS, wrBothRanker),
    evaluateRecommender('Baseline (b): Azar determinista', testEntries, OFFICIAL_173_CHAMPIONS, makeRandomRanker(20261220)),
    evaluateRecommender('Baseline (c): Popularidad en rol', testEntries, OFFICIAL_173_CHAMPIONS, makePopularityRanker(baselineStats)),
    evaluateRecommender('Motor puntuando TODO el pool (prescreenSize=173)', engineEntries, OFFICIAL_173_CHAMPIONS, fullPoolRanker),
    evaluateRecommender('Motor + smoothRescueProvider (opt-in)', engineEntries, OFFICIAL_173_CHAMPIONS, makeCachedRanker(makeEngineRanker(OFFICIAL_173_CHAMPIONS, 26, 0, 26, { smoothRescueProvider: true }))),
    // Opciones ya medidas (sin efecto, ver docs/recommender_eval.md): solo con --opt-in-sweep para no gastar ~60 % del tiempo del motor.
    ...(optInSweep ? [
      evaluateRecommender('Motor + noDoubleCount (opt-in)', engineEntries, OFFICIAL_173_CHAMPIONS, makeCachedRanker(makeEngineRanker(OFFICIAL_173_CHAMPIONS, 26, 0, 26, { noDoubleCount: true }))),
      evaluateRecommender('Motor + smoothComposition (opt-in)', engineEntries, OFFICIAL_173_CHAMPIONS, makeCachedRanker(makeEngineRanker(OFFICIAL_173_CHAMPIONS, 26, 0, 26, { smoothComposition: true }))),
      evaluateRecommender('Motor + strictAoeInitiation (opt-in)', engineEntries, OFFICIAL_173_CHAMPIONS, makeCachedRanker(makeEngineRanker(OFFICIAL_173_CHAMPIONS, 26, 0, 26, { strictAoeInitiation: true }))),
      evaluateRecommender('Motor + flexRolesFromLadder (opt-in, 41 pares)', engineEntries, OFFICIAL_173_CHAMPIONS, makeCachedRanker(makeEngineRanker(OFFICIAL_173_CHAMPIONS, 26, 0, 26, { flexRolesFromLadder: true }))),
      evaluateRecommender('Motor + flexRolesFromLadder + secundarios (opt-in, 69 pares)', engineEntries, OFFICIAL_173_CHAMPIONS, makeCachedRanker(makeEngineRanker(OFFICIAL_173_CHAMPIONS, 26, 0, 26, { flexRolesFromLadder: true, flexRolesIncludeSecondary: true }))),
      evaluateRecommender('Motor + compWeight MID=0 (opt-in)', engineEntries, OFFICIAL_173_CHAMPIONS, makeCachedRanker(makeEngineRanker(OFFICIAL_173_CHAMPIONS, 26, 0, 26, { compWeight: { MID: 0 } }))),
      evaluateRecommender('Motor + compWeight MID=0,5 (opt-in)', engineEntries, OFFICIAL_173_CHAMPIONS, makeCachedRanker(makeEngineRanker(OFFICIAL_173_CHAMPIONS, 26, 0, 26, { compWeight: { MID: 0.5 } }))),
      evaluateRecommender('Motor + compWeight todos=0,5 (opt-in)', engineEntries, OFFICIAL_173_CHAMPIONS, makeCachedRanker(makeEngineRanker(OFFICIAL_173_CHAMPIONS, 26, 0, 26, { compWeight: 0.5 }))),
      evaluateRecommender('Motor + ambas opciones (opt-in)', engineEntries, OFFICIAL_173_CHAMPIONS, makeCachedRanker(makeEngineRanker(OFFICIAL_173_CHAMPIONS, 26, 0, 26, { noDoubleCount: true, smoothComposition: true }))),
    ] : []),
    ...[0.25, 0.5, 0.75].map((a) => evaluateRecommender(`Híbrido (investigación): ${(a * 100).toFixed(0)}% winrate de rol + ${((1 - a) * 100).toFixed(0)}% motor`, engineEntries, OFFICIAL_173_CHAMPIONS, a === 0.75 ? hybrid75Ranker : makeHybridRanker(engineRanker, wrRanker, a))),
    ...hybrid75ShrinkRankers.map(({ k, ranker }) => evaluateRecommender(`hybrid75 + edgeShrink k=${k} (totalK=${40 + k})`, engineEntries, OFFICIAL_173_CHAMPIONS, ranker)),
    evaluateRecommender('hybrid75+lane (75% wr+cruce / 25% motor)', engineEntries, OFFICIAL_173_CHAMPIONS, hybrid75LaneRanker),
    evaluateRecommender('hybrid75+lane+synergy (75% wr+cruce+sinergia / 25% motor)', engineEntries, OFFICIAL_173_CHAMPIONS, hybrid75BothRanker),
    ...[0.25, 0.5, 0.75].map((a) => evaluateRecommender(`Híbrido sobre pool completo: ${(a * 100).toFixed(0)}% winrate de rol + ${((1 - a) * 100).toFixed(0)}% motor (todo el pool)`, engineEntries, OFFICIAL_173_CHAMPIONS, makeHybridRanker(fullPoolRanker, wrRanker, a))),
  ];

  console.log('\n[LEGADO / DIAGNÓSTICO SEPARADO — NO mezclar denominadores ni pools con commonCohort]');
  for (const r of reports) printReport(r);

  // Comparaciones pareadas por partida (A − B sobre Δpct ganador − perdedor)
  const paired: PairedEvalReport[] = [
    evaluatePaired('winrate', 'wr+lane', testEntries, OFFICIAL_173_CHAMPIONS, wrRanker, wrLaneRanker),
    evaluatePaired('winrate', 'wr+synergy', testEntries, OFFICIAL_173_CHAMPIONS, wrRanker, wrSynRanker),
    evaluatePaired('winrate', 'wr+lane+synergy', testEntries, OFFICIAL_173_CHAMPIONS, wrRanker, wrBothRanker),
    evaluatePaired('engine', 'hybrid 75%', engineEntries, OFFICIAL_173_CHAMPIONS, engineRanker, hybrid75Ranker),
    evaluatePaired('hybrid 75%', 'winrate', engineEntries, OFFICIAL_173_CHAMPIONS, hybrid75Ranker, wrRanker),
    ...hybrid75ShrinkRankers.map(({ k, ranker }) => evaluatePaired(`hybrid75+shrink(${k})`, 'hybrid 75%', engineEntries, OFFICIAL_173_CHAMPIONS, ranker, hybrid75Ranker)),
    evaluatePaired('hybrid75+lane', 'hybrid 75%', engineEntries, OFFICIAL_173_CHAMPIONS, hybrid75LaneRanker, hybrid75Ranker),
    evaluatePaired('hybrid75+lane', 'winrate', engineEntries, OFFICIAL_173_CHAMPIONS, hybrid75LaneRanker, wrRanker),
    evaluatePaired('hybrid75+lane+synergy', 'hybrid 75%', engineEntries, OFFICIAL_173_CHAMPIONS, hybrid75BothRanker, hybrid75Ranker),
    evaluatePaired('hybrid75+lane+synergy', 'winrate', engineEntries, OFFICIAL_173_CHAMPIONS, hybrid75BothRanker, wrRanker),
  ];
  console.log('\n== Comparaciones pareadas por partida (A − B en Δpct W−L) ==');
  for (const p of paired) {
    const ci = p.diffAminusB;
    const verdict =
      Number.isFinite(ci.ciLow) && ci.ciLow > 0
        ? `${p.nameA} > ${p.nameB} (sig.)`
        : Number.isFinite(ci.ciHigh) && ci.ciHigh < 0
        ? `${p.nameB} > ${p.nameA} (sig.)`
        : 'no concluyente';
    console.log(
      `  ${`${p.nameA} vs ${p.nameB}`.padEnd(38)} A=${pp(p.meanDeltaA)}  B=${pp(p.meanDeltaB)}  diff=${pp(ci.meanDiff)} [${pp(ci.ciLow)}, ${pp(ci.ciHigh)}] (n=${ci.n}) → ${verdict}`
    );
  }

  // Visibilidad parcial determinista (revealK ∈ {0, 3, 6, 9}; ladderDrafts.json no tiene orden real de picks)
  const partialSweep: RecommenderEvalReport[] = [];
  console.log('\n== Visibilidad parcial (revealK, semilla fija por partida; sin orden real de picks en ladderDrafts.json) ==');
  for (const k of [0, 3, 6, 9]) {
    // Cacheado seguro por estado visible exacto: evita recomputar el motor 2 veces por revealK
    // y reutiliza la caché de engineRanker cuando k === 9 (salida bit-idéntica).
    const cachedEngineForK = k === 9 ? engineRanker : makeCachedRanker(makeEngineRanker(OFFICIAL_173_CHAMPIONS, 26));
    const rWr = evaluateRecommender(`winrate (revealK=${k})`, testEntries, OFFICIAL_173_CHAMPIONS, wrRanker, { revealK: k, scope: 'partialSweep' });
    const rHyb = evaluateRecommender(`hybrid 75% (revealK=${k})`, engineEntries, OFFICIAL_173_CHAMPIONS, makeHybridRanker(cachedEngineForK, wrRanker, 0.75), { revealK: k, scope: 'partialSweep' });
    const rHybBoth = evaluateRecommender(`hybrid75+lane+syn (revealK=${k})`, engineEntries, OFFICIAL_173_CHAMPIONS, makeHybridRanker(cachedEngineForK, wrBothRanker, 0.75), { revealK: k, scope: 'partialSweep' });
    // Sin motor: se evalúan con todas las partidas del nivel rápido.
    const rWrLane = evaluateRecommender(`wr+lane (revealK=${k})`, testEntries, OFFICIAL_173_CHAMPIONS, wrLaneRanker, { revealK: k, scope: 'partialSweep' });
    const rWrBoth = evaluateRecommender(`wr+lane+syn (revealK=${k})`, testEntries, OFFICIAL_173_CHAMPIONS, wrBothRanker, { revealK: k, scope: 'partialSweep' });
    partialSweep.push(rWr, rWrLane, rWrBoth, rHyb, rHybBoth);
    for (const r of [rWr, rWrLane, rWrBoth, rHyb, rHybBoth]) {
      const ci = r.winnerMinusLoser;
      console.log(`  ${r.name.padEnd(32)} pct=${pct(r.meanPercentile)}  Δ(W−L)=${pp(ci.meanDiff)} [${pp(ci.ciLow)}, ${pp(ci.ciHigh)}] (n=${ci.n})`);
    }
  }

  // Evaluación por parche o ventanas temporales (≥3 si los datos lo permiten)
  // Ventanas: los rankers sin motor usan todas las partidas rápidas (hasta 6 ventanas); los híbridos usan la submuestra del motor.
  const windows = buildTemporalWindows(testEntries, { targetWindows: maxFast > maxMatches ? 6 : 3, minPerWindow: 10 });
  const engineWindows = buildTemporalWindows(engineEntries, { targetWindows: maxFast > maxMatches ? 6 : 3, minPerWindow: 10 });
  const temporalSummary = windows.map((w, idx) => {
    const ew = engineWindows[idx] ?? w;
    return {
      label: w.label,
      kind: w.kind,
      matches: w.entries.length,
      engineMatches: ew.entries.length,
      hybrid75: evaluateRecommender(`hybrid75 [${ew.label}]`, ew.entries, OFFICIAL_173_CHAMPIONS, hybrid75Ranker, { scope: 'temporalWindow' }).winnerMinusLoser,
      hybrid75Lane: evaluateRecommender(`hybrid75+lane [${ew.label}]`, ew.entries, OFFICIAL_173_CHAMPIONS, hybrid75LaneRanker, { scope: 'temporalWindow' }).winnerMinusLoser,
      hybrid75Both: evaluateRecommender(`hybrid75+lane+syn [${ew.label}]`, ew.entries, OFFICIAL_173_CHAMPIONS, hybrid75BothRanker, { scope: 'temporalWindow' }).winnerMinusLoser,
      winrate: evaluateRecommender(`winrate [${w.label}]`, w.entries, OFFICIAL_173_CHAMPIONS, wrRanker, { scope: 'temporalWindow' }).winnerMinusLoser,
      wrLane: evaluateRecommender(`wr+lane [${w.label}]`, w.entries, OFFICIAL_173_CHAMPIONS, wrLaneRanker, { scope: 'temporalWindow' }).winnerMinusLoser,
      wrBoth: evaluateRecommender(`wr+lane+syn [${w.label}]`, w.entries, OFFICIAL_173_CHAMPIONS, wrBothRanker, { scope: 'temporalWindow' }).winnerMinusLoser,
    };
  });
  console.log(`\n== Ventanas temporales / por parche (${windows.length} ventana${windows.length === 1 ? '' : 's'}, tipo=${windows[0]?.kind ?? 'none'}) ==`);
  for (const w of temporalSummary) {
    console.log(
      `  ${w.label.padEnd(18)} (n=${w.matches}/motor ${w.engineMatches})  wr=${pp(w.winrate.meanDiff)}  wr+lane=${pp(w.wrLane.meanDiff)}  wr+lane+syn=${pp(w.wrBoth.meanDiff)}  h75=${pp(w.hybrid75.meanDiff)}  h75+lane=${pp(w.hybrid75Lane.meanDiff)}  h75+lane+syn=${pp(w.hybrid75Both.meanDiff)}`
    );
  }

  let logisticPayload: Record<string, unknown> | undefined;
  let logRankerForCommon: NamedRanker | null = null;
const winPredExtra: Record<string, WinPredictionCounts> = {};
let winPredictionCounts: WinPredictionCounts | null = null; let winPredictionBaseRate = 0.5;
  let externalSealedInfo: { manifest?: SealedManifest; matchIds?: string[] } | undefined;
  const trainManifest = computeSealedManifest(trainEntries);
  const testManifest = computeSealedManifest(testEntries);

  if (experimentalLogistic) {
    console.log('\n================================================================');
    console.log('MODELO EXPERIMENTAL: REGRESIÓN LOGÍSTICA L2 (ASOCIACIONAL, OFF)');
    console.log('================================================================');
    const testIds = testEntries.map((e) => e.id);
    if (sealedManifestFile) {
      externalSealedInfo = JSON.parse(fs.readFileSync(sealedManifestFile, 'utf8')) as {
        manifest?: SealedManifest;
        matchIds?: string[];
      };
    }
    const sealedGuardIds = new Set<string>([...testIds, ...(externalSealedInfo?.matchIds ?? [])]);
    const cv = selectLambdaTemporalCV(trainEntries, DEFAULT_LOGISTIC_FEATURE_CONFIG, [0.1, 1, 10, 100], {
      ...(logisticOofFolds >= 2 ? { oofFolds: logisticOofFolds } : {}),
      ...(logisticRevealKs.length ? { trainRevealKs: logisticRevealKs } : {}),
      sealedManifestGuard: externalSealedInfo?.manifest ?? testManifest,
      sealedMatchIds: sealedGuardIds,
    });
    console.log(`  Validación interna temporal (solo train) → λ seleccionado=${cv.bestLambda}`);
    for (const row of cv.results) {
      console.log(`    λ=${String(row.lambda).padEnd(5)} valLogLoss=${row.valLogLoss.toFixed(5)} valBrier=${row.valBrier.toFixed(5)} valECE=${row.valEce.toFixed(5)} converged=${row.converged}`);
    }
    const logModel = trainLogisticRecommender(trainEntries, DEFAULT_LOGISTIC_FEATURE_CONFIG, {
      ...logisticTrainExtra,
      lambda: cv.bestLambda,
      sealedManifestGuard: externalSealedInfo?.manifest ?? testManifest,
      sealedMatchIds: sealedGuardIds,
    });
    if (logModel.zeroedFeatures?.length) console.log(`  AVISO: características anuladas por desvío ~0 en el entrenamiento: ${logModel.zeroedFeatures.join(', ')}`);
    const logRanker = makeLogisticRanker(logModel);
    // Predicción del ganador con el draft completo (métrica aparte del ranking de picks).
    winPredictionCounts = evaluateWinPrediction(engineEntries, (entry, side, role, championId) => {
      const draft = buildMaskedDraft(entry, side, role, 9);
      const pr = predictCandidateWinProb(logModel, draft, side, role, championId);
      return Number.isFinite(pr.prob) ? pr.prob : null;
    });
    winPredictionBaseRate = trainEntries.length ? trainEntries.filter((e) => e.blueWon).length / trainEntries.length : 0.5;
    { const w = summarizeWinPrediction(winPredictionCounts, winPredictionBaseRate);
      console.log(`\n== Predicción del ganador con el draft completo (modelo logístico, n=${w.n}) ==\n  accuracy=${(w.accuracy * 100).toFixed(2)}% [${(w.accCiLow * 100).toFixed(2)}, ${(w.accCiHigh * 100).toFixed(2)}] · mayoría=${(w.majorityAccuracy * 100).toFixed(2)}% · Brier=${w.brier.toFixed(5)} (const ${w.brierConst.toFixed(5)}) · LogLoss=${w.logLoss.toFixed(5)} (const ${w.logLossConst.toFixed(5)}) · ECE=${w.ece.toFixed(4)}`); }
    logRankerForCommon = { name: 'logistic_L2', ranker: logRanker };

    const logReport = evaluateRecommender('Experimental: Regresión logística L2 (nivel rápido testCount)', testEntries, OFFICIAL_173_CHAMPIONS, logRanker, { scope: 'experimentalLogisticFast' });
    printReport(logReport);

    const logPartialSweep = [0, 3, 6, 9].map((k) =>
      evaluateRecommender(`logistic_L2 (revealK=${k})`, testEntries, OFFICIAL_173_CHAMPIONS, logRanker, { revealK: k, scope: 'experimentalLogisticSweep' })
    );
    console.log('\n== Visibilidad parcial de Regresión Logística L2 (nivel rápido testCount) ==');
    for (const r of logPartialSweep) {
      const ci = r.winnerMinusLoser;
      console.log(`  ${r.name.padEnd(32)} pct=${pct(r.meanPercentile)}  Δ(W−L)=${pp(ci.meanDiff)} [${pp(ci.ciLow)}, ${pp(ci.ciHigh)}] (n=${ci.n})`);
    }

    const logPaired: PairedEvalReport[] = [
      evaluatePaired('logistic_L2', 'winrate', testEntries, OFFICIAL_173_CHAMPIONS, logRanker, wrRanker),
      evaluatePaired('logistic_L2', 'wr+lane', testEntries, OFFICIAL_173_CHAMPIONS, logRanker, wrLaneRanker),
      evaluatePaired('logistic_L2', 'wr+lane+synergy', testEntries, OFFICIAL_173_CHAMPIONS, logRanker, wrBothRanker),
      evaluatePaired('logistic_L2', 'engine', engineEntries, OFFICIAL_173_CHAMPIONS, logRanker, engineRanker),
      evaluatePaired('logistic_L2', 'hybrid 75%', engineEntries, OFFICIAL_173_CHAMPIONS, logRanker, hybrid75Ranker),
    ];
    console.log('\n== Comparaciones pareadas de Regresión Logística (legado: fast vs engine) ==');
    for (const p of logPaired) {
      const ci = p.diffAminusB;
      const v = Number.isFinite(ci.ciLow) && ci.ciLow > 0 ? `${p.nameA} > ${p.nameB} (sig.)` : Number.isFinite(ci.ciHigh) && ci.ciHigh < 0 ? `${p.nameB} > ${p.nameA} (sig.)` : 'no concluyente';
      console.log(`  ${`${p.nameA} vs ${p.nameB}`.padEnd(38)} A=${pp(p.meanDeltaA)}  B=${pp(p.meanDeltaB)}  diff=${pp(ci.meanDiff)} [${pp(ci.ciLow)}, ${pp(ci.ciHigh)}] (n=${ci.n}) → ${v}`);
    }

    const logProbFast = evaluateProbabilisticMetrics('Regresión logística L2 (nivel rápido)', logModel, testEntries, { revealK: 9 });
    const logProbCommon = evaluateProbabilisticMetrics('Regresión logística L2 (cohorte común)', logModel, engineEntries, { revealK: 9 });
    printProbabilisticReport(logProbCommon);
    printProbabilisticReport(logProbFast);

    const ablationConfigs: Array<[string, LogisticFeatureConfig]> = [
      ['solo roleWR', { roleWR: true, supportFeature: false, laneMatchup: false, allySynergy: false, crossEnemy: false, compFeatures: false, side: false, interactions: false }],
      ['roleWR + support', { roleWR: true, supportFeature: true, laneMatchup: false, allySynergy: false, crossEnemy: false, compFeatures: false, side: false, interactions: false }],
      ['roleWR + lane', { roleWR: true, supportFeature: false, laneMatchup: true, allySynergy: false, crossEnemy: false, compFeatures: false, side: false, interactions: false }],
      ['roleWR + synergy', { roleWR: true, supportFeature: false, laneMatchup: false, allySynergy: true, crossEnemy: false, compFeatures: false, side: false, interactions: false }],
      ['roleWR + lane + syn', { roleWR: true, supportFeature: false, laneMatchup: true, allySynergy: true, crossEnemy: false, compFeatures: false, side: false, interactions: false }],
      ['roleWR + lane + syn + comp', { roleWR: true, supportFeature: false, laneMatchup: true, allySynergy: true, crossEnemy: false, compFeatures: true, side: false, interactions: false }],
      ['full (+side +interactions)', { roleWR: true, supportFeature: false, laneMatchup: true, allySynergy: true, crossEnemy: false, compFeatures: true, side: true, interactions: true }],
    ];
    console.log('\n== Ablación fuera de muestra (ranking Δpct y probabilidad por separado, cohorte común) ==');
    const ablations = ablationConfigs.map(([label, cfg]) => {
      const m = trainLogisticRecommender(trainEntries, cfg, {
        ...logisticTrainExtra,
        lambda: cv.bestLambda,
        sealedManifestGuard: externalSealedInfo?.manifest ?? testManifest,
        sealedMatchIds: sealedGuardIds,
      });
      const rk = evaluateRecommender(`abl:${label}`, engineEntries, OFFICIAL_173_CHAMPIONS, makeLogisticRanker(m), { filterViablePool: false, strictNoHiddenPoolInjection: true, scope: 'experimentalAblationCommon' });
      const pr = evaluateProbabilisticMetrics(`abl:${label}`, m, engineEntries, { revealK: 9 });
      console.log(`  ${label.padEnd(28)} Δpct=${pp(rk.winnerMinusLoser.meanDiff)} [${pp(rk.winnerMinusLoser.ciLow)}, ${pp(rk.winnerMinusLoser.ciHigh)}] | Brier=${pr.brier.toFixed(5)} LogLoss=${pr.logLoss.toFixed(5)} ECE=${pr.ece.toFixed(5)}`);
      return { label, config: cfg, ranking: rk, probabilistic: pr };
    });

    logisticPayload = {
      enabled: true,
      testManifest,
      cv,
      trainSummary: {
        trainMatchCount: logModel.trainMatchCount,
        trainRowCount: logModel.trainRowCount,
        converged: logModel.converged,
        iterations: logModel.iterations,
        finalLoss: logModel.finalLoss,
        lambda: logModel.lambda,
        featureNames: logModel.featureNames,
        weights: logModel.weights,
        bias: logModel.bias,
        pickOrderMode: logModel.pickOrderMode,
      },
      report: logReport,
      partialSweep: logPartialSweep,
      paired: logPaired,
      probabilistic: logProbCommon,
      probabilisticFast: logProbFast,
      ablations,
    };
  }

  // =========================================================================
  // COMPARACIÓN COMÚN ESTRICTA (mismos Match IDs, estados, roles, lados y pool)
  // =========================================================================
  // Métodos alternativos de ranking (declarados antes de medir; solo entrenamiento, sin ajustar nada con el test):
  // familia de sumas de pesos unitarios + Bradley–Terry (fuerza de campeón desconfundida de aliados/enemigos).
  const extraPickMethods: NamedRanker[] = [];
  let fsStatsO!: ReturnType<typeof buildLogisticStats>; let btO!: ReturnType<typeof trainBradleyTerrySelectLambda>;
  {
    const fsStats = buildLogisticStats(trainEntries); fsStatsO = fsStats;
    for (const f of FEATURE_SUM_FAMILY) extraPickMethods.push({ name: f.name, ranker: makeFeatureSumRanker(fsStats, f.spec) });
    const bt = trainBradleyTerrySelectLambda(trainEntries); btO = bt;
    console.log(`\n  Bradley–Terry: λ=${bt.model.lambda} (validación temporal interna solo-train: ${bt.table.map((t) => `${t.lambda}→${t.valLogLoss.toFixed(5)}`).join(', ')})`);
    const btRole = (c: string, r: Role) => btStrength(bt.model, c, r);
    extraPickMethods.push({ name: 'BT: solo fuerza', ranker: makeFeatureSumRanker(fsStats, { role: true, lane: false, syn: false, cross: false, roleOverride: btRole }) });
    extraPickMethods.push({ name: 'BT+línea', ranker: makeFeatureSumRanker(fsStats, { role: true, lane: true, syn: false, cross: false, roleOverride: btRole }) });
    extraPickMethods.push({ name: 'BT+línea+sinergia+cruce', ranker: makeFeatureSumRanker(fsStats, { role: true, lane: true, syn: true, cross: true, roleOverride: btRole }) });
  }
  // Combinaciones por votación de rangos (declaradas antes de medir; sin pesos ajustados).
  {
    const by = (n: string) => [{ name: 'winrate', ranker: wrRanker }, { name: 'wr+lane', ranker: wrLaneRanker }, { name: 'wr+lane+syn', ranker: wrBothRanker }, ...extraPickMethods].find((m) => m.name === n)!.ranker;
    const all = [{ name: 'winrate', ranker: wrRanker }, { name: 'wr+lane', ranker: wrLaneRanker }, { name: 'wr+lane+syn', ranker: wrBothRanker }, ...extraPickMethods.slice()];
    const combos: NamedRanker[] = [
      { name: 'combo: wr+lane & BT+línea', ranker: makeBordaEnsemble([by('wr+lane'), by('BT+línea')]) },
      { name: 'combo: wr+lane & equipo-vs-equipo & BT+todo', ranker: makeBordaEnsemble([by('wr+lane'), by('fs: equipo-vs-equipo (promedios)'), by('BT+línea+sinergia+cruce')]) },
      { name: 'combo: diverso (winrate, wr+lane, BT fuerza, enemigos, aliados)', ranker: makeBordaEnsemble([by('winrate'), by('wr+lane'), by('BT: solo fuerza'), by('fs: solo enemigos (línea+cruce, sin rol)'), by('fs: solo aliados (sinergia, sin rol)')]) },
      { name: 'combo: todos los de pesos unitarios y BT', ranker: makeBordaEnsemble(all.map((m) => m.ranker)) },
    ];
    if (logRankerForCommon) combos.push({ name: 'combo: wr+lane & logistic', ranker: makeBordaEnsemble([by('wr+lane'), logRankerForCommon.ranker]) });
    extraPickMethods.push(...combos);
  }
  // Personalización: historia propia del jugador con cada campeón (solo train; λ declarados: 0,5 y 1,5).
  {
    const ps = buildPlayerChampStats(trainEntries);
    const cov = playerCoverage(ps, engineEntries, 3);
    console.log(`\n  Personalización: train con jugadores=${ps.entriesWithPlayers}/${trainEntries.length} · picks reales evaluados con ≥3 partidas propias del campeón: ${cov.covered}/${cov.picks} (${cov.picks ? ((cov.covered / cov.picks) * 100).toFixed(1) : 'n/d'}%)`);
    if (ps.entriesWithPlayers > 0) {
      for (const lam of [0.5, 1.5]) {
        extraPickMethods.push({ name: `personal λ${lam}: wr+lane`, ranker: makePlayerAwareRanker(wrLaneRanker, ps, lam) });
        extraPickMethods.push({ name: `personal λ${lam}: combo BT+línea`, ranker: makePlayerAwareRanker(extraPickMethods.find((m) => m.name === 'combo: wr+lane & BT+línea')!.ranker, ps, lam) });
      }
    }
  }
  // =========================================================================
  // ESPACIO COMPLETO DE COMBINACIONES + MODELOS NUEVOS (declarado antes de medir; todo entrenado solo con train).
  // Modelos nuevos: BT con ponderación por recencia (vida media 14 y 28 días) y regresión logística de equipos con pares (BT-pairs: fuerza + sinergia de
  // aliados + cruces aliado↔enemigo, pares descontando la fuerza individual) y sus ablaciones por componente.
  // Pool (8 miembros, códigos): W winrate · L wr+lane · S wr+lane+syn · E fs rol+cruce-todos · Q fs equipo-vs-equipo (suma) · B BT fuerza · T BT+línea+sinergia+cruce · P BT-pairs completo.
  // Combinaciones: TODOS los subconjuntos de ≥2 miembros por votación de rangos (Borda, voto igual). Personalización sobre bases declaradas con λ ∈ {1,5; 3; 6}.
  // Con cientos de sistemas: las comparaciones se ajustan por comparaciones múltiples (Holm) en el merge; un IC suelto NO es evidencia.
  const pairByName = (n: string) => extraPickMethods.find((m) => m.name === n)!.ranker;
  const POOL_LEGEND: string[] = [];
  let allBordaNames: string[] = [];
  {
    const btRec14 = trainBradleyTerrySelectLambda(trainEntries, [5, 20, 80, 320], { recencyHalfLifeDays: 14 });
    const btRec28 = trainBradleyTerrySelectLambda(trainEntries, [5, 20, 80, 320], { recencyHalfLifeDays: 28 });
    console.log(`  BT recencia 14d: λ=${btRec14.model.lambda} · 28d: λ=${btRec28.model.lambda}`);
    extraPickMethods.push({ name: 'BT-rec14: solo fuerza', ranker: makeFeatureSumRanker(fsStatsO, { role: true, lane: false, syn: false, cross: false, roleOverride: (c, r) => btStrength(btRec14.model, c, r) }) });
    extraPickMethods.push({ name: 'BT-rec28: solo fuerza', ranker: makeFeatureSumRanker(fsStatsO, { role: true, lane: false, syn: false, cross: false, roleOverride: (c, r) => btStrength(btRec28.model, c, r) }) });
    const pl = trainPairLogisticSelect(trainEntries, btO.model.lambda);
    {
      // Predicción del ganador con el draft completo (probabilidad directa del modelo de equipos), métrica APARTE del ranking.
      const wpBase = trainEntries.length ? trainEntries.filter((e) => e.blueWon).length / trainEntries.length : 0.5;
      winPredExtra['BT (fuerza de campeón)'] = evaluateDirectWinPrediction(engineEntries, (e) => btBlueProb(btO.model, e));
      winPredExtra['BT recencia 14d'] = evaluateDirectWinPrediction(engineEntries, (e) => btBlueProb(btRec14.model, e));
      winPredExtra['BT-pairs (fuerza+sinergia+cruces)'] = evaluateDirectWinPrediction(engineEntries, (e) => pairBlueProb(pl.model, e));
      winPredExtra['promedio BT + BT-pairs'] = evaluateDirectWinPrediction(engineEntries, (e) => { const a = btBlueProb(btO.model, e), b = pairBlueProb(pl.model, e); return a === null || b === null ? null : (a + b) / 2; });
      {
        const chS = buildPlayerChampStats(trainEntries); const ovS = buildPlayerOverall(trainEntries);
        if (chS.entriesWithPlayers > 0) {
          const base = (e: typeof engineEntries[number]) => pairBlueProb(pl.model, e);
          const a = fitSkillCoefficients(trainEntries, ovS, chS, base);
          console.log(`  Con historia de jugadores: coeficientes a1(skill global)=${a[0].toFixed(3)} a2(campeón propio)=${a[1].toFixed(3)} (ajustados solo en train, leave-one-out) — TECHO informativo: en partida real no se conoce el historial de los rivales`);
          winPredExtra['BT-pairs + historia de jugadores (techo informativo)'] = evaluateDirectWinPrediction(engineEntries, (e) => skillAdjustedBlueProb(e, ovS, chS, a, base));
        }
      }
      for (const [name, c] of Object.entries(winPredExtra)) { const w = summarizeWinPrediction(c, wpBase); console.log(`  [predicción del ganador · ${name}] n=${w.n} accuracy=${(w.accuracy * 100).toFixed(2)}% · mayoría=${(w.majorityAccuracy * 100).toFixed(2)}% · Brier=${w.brier.toFixed(5)} (const ${w.brierConst.toFixed(5)}) · LogLoss=${w.logLoss.toFixed(5)} (const ${w.logLossConst.toFixed(5)}) · ECE=${w.ece.toFixed(4)}`); }
    }
    console.log(`  BT-pairs: λ_campeón=${pl.model.lamChamp} λ_pares=${pl.model.lamPair} (validación temporal interna solo-train: ${pl.table.map((t) => `${t.lamPair}→${t.valLogLoss.toFixed(5)}`).join(', ')})`);
    extraPickMethods.push({ name: 'BT-pairs: completo (fuerza+sinergia+cruces)', ranker: makePairLogisticRanker(pl.model, { champ: true, ally: true, cross: true }) });
    extraPickMethods.push({ name: 'BT-pairs: fuerza+sinergia', ranker: makePairLogisticRanker(pl.model, { champ: true, ally: true, cross: false }) });
    extraPickMethods.push({ name: 'BT-pairs: fuerza+cruces', ranker: makePairLogisticRanker(pl.model, { champ: true, ally: false, cross: true }) });
    extraPickMethods.push({ name: 'BT-pairs: solo sinergia', ranker: makePairLogisticRanker(pl.model, { champ: false, ally: true, cross: false }) });
    extraPickMethods.push({ name: 'BT-pairs: solo cruces', ranker: makePairLogisticRanker(pl.model, { champ: false, ally: false, cross: true }) });
    const memoShared = new Map<NamedRanker['ranker'], NamedRanker['ranker']>();
    const shareMemo = (r: NamedRanker['ranker']): NamedRanker['ranker'] => {
      let m = memoShared.get(r);
      if (!m) { m = memoizeRanker(r); memoShared.set(r, m); }
      return m;
    };
    const pool: NamedRanker[] = [
      { name: 'W', ranker: shareMemo(wrRanker) }, { name: 'L', ranker: shareMemo(wrLaneRanker) }, { name: 'S', ranker: shareMemo(wrBothRanker) },
      { name: 'E', ranker: shareMemo(pairByName('fs: rol+cruce-todos-enemigos')) }, { name: 'Q', ranker: shareMemo(pairByName('fs: equipo-vs-equipo (suma por par)')) },
      { name: 'B', ranker: shareMemo(pairByName('BT: solo fuerza')) }, { name: 'T', ranker: shareMemo(pairByName('BT+línea+sinergia+cruce')) }, { name: 'P', ranker: shareMemo(pairByName('BT-pairs: completo (fuerza+sinergia+cruces)')) },
    ];
    POOL_LEGEND.push('W=winrate L=wr+lane S=wr+lane+syn E=fs rol+cruce-todos Q=fs equipo-vs-equipo(suma) B=BT fuerza T=BT+línea+sinergia+cruce P=BT-pairs completo');
    console.log(`  Pool de combinaciones: ${POOL_LEGEND[0]}`);
    const combos = allBordaCombos(pool, 2);
    allBordaNames = combos.map((c) => c.name);
    extraPickMethods.push(...combos);
    console.log(`  Combinaciones Borda declaradas: ${combos.length} (todos los subconjuntos de ≥2 miembros del pool)`);
    // MODELO ÚNICO «todo en uno» (pesos aprendidos en conjunto, características fuera de pliegue): hipótesis principal declarada.
    {
      const btRecU = trainBradleyTerrySelectLambda(trainEntries, [5, 20, 80, 320], { recencyHalfLifeDays: 14 });
      const plRecU = trainPairLogisticSelect(trainEntries, btRecU.model.lambda, [100, 400, 1600], 200, 14);
      const hyper = { lamBT: btO.model.lambda, lamBTRec: btRecU.model.lambda, lamChamp: btO.model.lambda, lamPair: pl.model.lamPair, lamPairRec: plRecU.model.lamPair, recencyDays: 14 };
      const U = trainUnifiedVariants(trainEntries, hyper, [{ name: 'UNIFICADO (todo en uno, con historia propia)', zero: [] }, { name: 'UNIFICADO sin historia de jugador (usable en partida)', zero: [HISTORY_FEATURE_INDEX] }]);
      for (const [name, m] of Object.entries(U)) {
        console.log(`  ${name}: filas=${m.trainRows} λ=${m.lambda} (validación temporal solo-train: ${m.table.map((t) => `${t.lambda}→${t.valLogLoss.toFixed(5)}`).join(', ')})`);
        console.log(`    pesos estandarizados: ${UNIFIED_FEATURE_NAMES.map((nm, j) => `${nm}=${m.weights[j].toFixed(3)}`).join(' · ')}`);
        extraPickMethods.push({ name, ranker: makeUnifiedRanker(m) });
        winPredExtra[`${name} (prob. por pick, draft completo)`] = evaluateWinPrediction(engineEntries, (entry, side, role, championId) => { const pr = unifiedProb(m, buildMaskedDraft(entry, side, role, 9), side, role, championId, entry); return Number.isFinite(pr) ? pr : null; });
      }
    }
    // Segunda familia declarada: modelos con recencia (BT 14 días ya mostró mejor predicción del ganador). Pool R: L, E, Q, B14, T14, P14 → 57 combinaciones.
    const btRec7 = trainBradleyTerrySelectLambda(trainEntries, [5, 20, 80, 320], { recencyHalfLifeDays: 7 });
    const pl14 = trainPairLogisticSelect(trainEntries, btRec14.model.lambda, [100, 400, 1600], 200, 14);
    console.log(`  BT recencia 7d: λ=${btRec7.model.lambda} · BT-pairs recencia 14d: λ_pares=${pl14.model.lamPair}`);
    const b14 = (c: string, r: Role) => btStrength(btRec14.model, c, r);
    extraPickMethods.push({ name: 'BT-rec7: solo fuerza', ranker: makeFeatureSumRanker(fsStatsO, { role: true, lane: false, syn: false, cross: false, roleOverride: (c, r) => btStrength(btRec7.model, c, r) }) });
    extraPickMethods.push({ name: 'BT-rec14: línea+sinergia+cruce', ranker: makeFeatureSumRanker(fsStatsO, { role: true, lane: true, syn: true, cross: true, roleOverride: b14 }) });
    extraPickMethods.push({ name: 'BT-pairs-rec14: completo', ranker: makePairLogisticRanker(pl14.model, { champ: true, ally: true, cross: true }) });
    winPredExtra['BT recencia 7d'] = evaluateDirectWinPrediction(engineEntries, (e) => btBlueProb(btRec7.model, e));
    winPredExtra['BT-pairs recencia 14d'] = evaluateDirectWinPrediction(engineEntries, (e) => pairBlueProb(pl14.model, e));
    {
      const poolR: NamedRanker[] = [
        { name: 'L', ranker: shareMemo(wrLaneRanker) }, { name: 'E', ranker: shareMemo(pairByName('fs: rol+cruce-todos-enemigos')) }, { name: 'Q', ranker: shareMemo(pairByName('fs: equipo-vs-equipo (suma por par)')) },
        { name: 'b', ranker: shareMemo(pairByName('BT-rec14: solo fuerza')) }, { name: 't', ranker: shareMemo(pairByName('BT-rec14: línea+sinergia+cruce')) }, { name: 'p', ranker: shareMemo(pairByName('BT-pairs-rec14: completo')) },
      ];
      console.log('  Pool R (recencia 14d): L=wr+lane E=fs rol+cruce-todos Q=fs equipo-vs-equipo(suma) b=BT-rec14 fuerza t=BT-rec14+línea+sinergia+cruce p=BT-pairs-rec14');
      const combosR = allBordaCombos(poolR, 2).map((c) => ({ ...c, name: `R${c.name}` }));
      extraPickMethods.push(...combosR);
      console.log(`  Combinaciones Borda pool R: ${combosR.length}`);
      var allR = combosR.find((c) => c.name === 'RΣ{L+E+Q+b+t+p}')!.ranker; var pRec = poolR[5].ranker;
    }
    const ps2 = buildPlayerChampStats(trainEntries);
    if (ps2.entriesWithPlayers > 0) {
      for (const lam of [3, 6]) { extraPickMethods.push({ name: `personal λ${lam}: BT-pairs-rec14`, ranker: makePlayerAwareRanker(pRec, ps2, lam) }); extraPickMethods.push({ name: `personal λ${lam}: RΣ{todos}`, ranker: makePlayerAwareRanker(allR, ps2, lam) }); }
    }
    if (ps2.entriesWithPlayers > 0) {
      const allSix = combos.find((c) => c.name === 'Σ{W+L+S+E+Q+B+T+P}')!.ranker;
      const bases: NamedRanker[] = [
        { name: 'P', ranker: pool[7].ranker }, { name: 'Q', ranker: pool[4].ranker }, { name: 'T', ranker: pool[6].ranker }, { name: 'B', ranker: pool[5].ranker }, { name: 'Σ{todos}', ranker: allSix },
      ];
      for (const b of bases) for (const lam of [1.5, 3, 6]) extraPickMethods.push({ name: `personal λ${lam}: ${b.name}`, ranker: makePlayerAwareRanker(b.ranker, ps2, lam) });
      for (const lam of [3, 6]) extraPickMethods.push({ name: `personal λ${lam}: wr+lane`, ranker: makePlayerAwareRanker(shareMemo(wrLaneRanker), ps2, lam) });
    }
    for (let i = 0; i < extraPickMethods.length; i++) {
      const shared = memoShared.get(extraPickMethods[i].ranker);
      if (shared) extraPickMethods[i] = { ...extraPickMethods[i], ranker: shared };
    }
    var shareCommonMemo = shareMemo;
  }
  const commonSystems: NamedRanker[] = [
    { name: 'winrate', ranker: shareCommonMemo(wrRanker) },
    { name: 'wr+lane', ranker: shareCommonMemo(wrLaneRanker) },
    { name: 'wr+lane+syn', ranker: shareCommonMemo(wrBothRanker) },
    { name: 'engine', ranker: engineRanker },
    { name: 'hybrid 75%', ranker: hybrid75Ranker },
    ...(logRankerForCommon ? [logRankerForCommon] : []),
    ...extraPickMethods,
  ];
  const commonCohort = evaluateCommonCohort(engineEntries, OFFICIAL_173_CHAMPIONS, commonSystems, {
    filterViablePool: false,
    revealK: 9,
    pickOrderMode: 'simulated',
    strictNoHiddenPoolInjection: true,
    scope: 'commonCohort',
    // Solo pares contra las líneas base (con ~300 sistemas, todos-contra-todos no es viable ni informativo).
    pairFilter: (a, b) => ['winrate', 'wr+lane', 'hybrid 75%', 'engine'].includes(a) || ['winrate', 'wr+lane', 'hybrid 75%', 'engine'].includes(b),
  });
  void allBordaNames;
  console.log('\n================================================================');
  console.log(`COHORTE COMÚN ESTRICTA (${commonSystems.length} sistemas · mismas observaciones exactas)`);
  console.log('================================================================');
  console.log(
    `  matches=${commonCohort.manifest.matchIds.length} · obs=${commonCohort.manifest.observationCount} · dropped=${commonCohort.manifest.droppedObservationCount} · matchIdsSha256=${commonCohort.manifest.matchIdsSha256.slice(0, 16)} · obsSha256=${commonCohort.manifest.observationsSha256.slice(0, 16)}`
  );
  console.log(`  condiciones=${JSON.stringify(commonCohort.manifest.conditions)}`);
  if (commonCohort.dropped.length > 0) {
    console.log(`  AVISO: ${commonCohort.dropped.length} observaciones excluidas de TODOS los sistemas por fallo en algún sistema.`);
  }
  console.log('\n  [A] Métrica principal (Δpct W−L) y topKRate (hit-rate: frecuencia en que el pick real aparece en el top K):');
  for (const r of commonCohort.reports) {
    const ci = r.winnerMinusLoser;
    console.log(
      `    ${r.name.padEnd(14)} Δ=${pp(ci.meanDiff)} [${pp(ci.ciLow)}, ${pp(ci.ciHigh)}] (n=${ci.n}) | top1Rate=${pct(r.top1Rate)} top3Rate=${pct(r.top3Rate)} top5Rate=${pct(r.top5Rate)} top10Rate=${pct(r.top10Rate)}`
    );
  }
  console.log('  [B] topKWinRate (resultado condicional: winrate de equipos cuyo pick real cayó en el top K; NO es accuracy convencional):');
  for (const r of commonCohort.reports) {
    console.log(
      `    ${r.name.padEnd(14)} ` +
        (r.topKWinRate ?? [])
          .map((t) => `top${t.k}WR=${Number.isFinite(t.winRate) ? (t.winRate * 100).toFixed(1) : 'n/a'}% (n=${t.n})`)
          .join('  ')
    );
  }
  console.log('  Pares (A − B sobre la misma intersección):');
  const BASE_NAMES = new Set(['winrate', 'wr+lane']);
  const extraNames = new Set(extraPickMethods.map((m) => m.name));
  console.log(`  (con ${commonSystems.length} sistemas hay ${commonCohort.paired.length} pares; se imprimen los pares contra winrate/wr+lane y los clásicos. Comparaciones múltiples: un IC que excluye 0 entre muchos pares NO es evidencia por sí solo; vale lo que se reproduzca en parches nuevos.)`);
  for (const p of commonCohort.paired.filter((q) => !(extraNames.has(q.nameA) && extraNames.has(q.nameB)) && (BASE_NAMES.has(q.nameA) || BASE_NAMES.has(q.nameB) || !(extraNames.has(q.nameA) || extraNames.has(q.nameB))))) {
    const ci = p.diffAminusB;
    const v = Number.isFinite(ci.ciLow) && ci.ciLow > 0 ? `${p.nameA} > ${p.nameB} (sig.)` : Number.isFinite(ci.ciHigh) && ci.ciHigh < 0 ? `${p.nameB} > ${p.nameA} (sig.)` : 'no concluyente';
    console.log(
      `    ${`${p.nameA} vs ${p.nameB}`.padEnd(28)} diff=${pp(ci.meanDiff)} [${pp(ci.ciLow)}, ${pp(ci.ciHigh)}] (n=${ci.n}) → ${v}`
    );
  }

  // Auditoría de metadatos y posibles solapamientos temporales
  const proProv = getProMetaProvenance();
  const proEndStr = proProv.dateRange[1];
  const proEndMs = proEndStr ? Date.parse(`${proEndStr}T23:59:59Z`) : NaN;
  const minTestTs = testEntries.length > 0 ? testEntries[0].timestampMs : NaN;
  const proTemporalOverlap =
    !proProv.disabled && Number.isFinite(proEndMs) && Number.isFinite(minTestTs) && minTestTs <= proEndMs;
  if (proTemporalOverlap) {
    console.warn(
      `\nAVISO DE SOLAPAMIENTO PRO-META: proMeta.json llega hasta ${proEndStr} y hay partidas evaluadas desde ${new Date(minTestTs).toISOString().slice(0, 10)}. Para evaluación histórica limpia usá --disable-pro-meta.`
    );
  }
  let patchChangesMeta: { patches: string[]; changedChampions: number } = { patches: [], changedChampions: 0 };
  try {
    const pc = JSON.parse(fs.readFileSync(path.resolve('src/data/patchChanges.json'), 'utf8')) as {
      patches?: string[];
      champions?: Record<string, unknown>;
    };
    patchChangesMeta = { patches: pc.patches ?? [], changedChampions: Object.keys(pc.champions ?? {}).length };
  } catch { /* opcional */ }

  const metadataAudit = {
    proMeta: { ...proProv, temporalOverlapWithTest: proTemporalOverlap },
    ladderMeta: {
      envOverride: process.env.DM_LADDER_META_FILE ?? null,
      allowGlobalMeta,
      sha256: ladderMetaSha256,
    },
    evalConfig: {
      trainFrac,
      maxMatches,
      maxFast,
      minMaster,
      shardCount,
      disableProMeta,
      experimentalLogistic,
      cutMs: holdoutDir ? CUT_MS : 0,
    },
    ladderRelations: { supportSource, enabled: supportEnabled, sha256: ladderRelationsSha256 },
    ...(holdoutArtifactAudit ? { holdoutArtifact: holdoutArtifactAudit } : {}),
    canonicalAttributes: {
      dataDragonVersion: DATA_DRAGON_VERSION,
      capabilityRegistryVersion: '16.19.1',
      empiricalTargetPatch: TARGET_PATCH,
      patchChangesTracked: patchChangesMeta,
      historicalSnapshotsAvailable: false,
    },
    manifests: {
      trainManifest,
      testManifest,
      commonEvalManifest: commonCohort.manifest,
      sealedManifest: externalSealedInfo?.manifest ?? null,
    },
    engineNotes: {
      productionEnginePrescreenSize: 26,
      fullPoolVariantIncludedInReports: true,
      note: 'engine usa su prescreen interno (26) como parte del comportamiento del producto; todos los sistemas reciben el mismo availableCandidates (pool completo sin inyección del pick oculto).',
    },
  };

  if (jsonOut) {
    fs.writeFileSync(
      jsonOut,
      JSON.stringify(
        {
          source: loaded.sourceLabel,
          supportSource,
          totalLoaded: entries.length,
          duplicatesRemoved: loaded.duplicatesRemoved,
          invalidTimestamps: loaded.invalidTimestamps,
          trainCount: trainEntries.length,
          testCount: testEntries.length,
          engineTestCount: engineEntries.length,
          shard: { index: shardIdx, count: shardCount },
          skipped: loaded.skipped,
          metadataAudit,
          commonCohort,
          reports,
          paired,
          partialSweep,
          temporalSummary,
          ...(logisticPayload ? { experimentalLogistic: logisticPayload } : {}),
          ...(Object.keys(winPredExtra).length ? { winPredictionExtra: { counts: winPredExtra, trainBlueRate: winPredictionBaseRate || 0.5 } } : {}),
          ...(winPredictionCounts ? { winPrediction: { counts: winPredictionCounts, trainBlueRate: winPredictionBaseRate } } : {}),
        },
        null,
        2
      )
    );
    console.log(`\nJSON guardado en ${jsonOut}`);
  }
  } finally {
    setPickExporter(null);
    if (exportFd !== null) fs.closeSync(exportFd);
  }
}

main();
