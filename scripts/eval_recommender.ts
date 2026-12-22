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

import fs from 'node:fs';
import path from 'node:path';
import type { Role } from '../src/types';
import { OFFICIAL_173_CHAMPIONS } from '../src/utils/officialChampionsData';
import { resolveDraftmasterChampionId } from '../src/utils/championNumericKeys';
import { masterCount, type LadderMatch } from '../src/ladder/aggregate';
import { loadMasterUnion, DEFAULT_MIN_MASTER } from './_masterList';
import { ladderVs, setLadderRelationsForTest } from '../src/utils/ladderRelations';
import {
  computeTrainingRoleStats,
  splitTrainTest,
  evaluateRecommender,
  EVAL_ROLES,
  makeEngineRanker,
  makeCachedRanker,
  makeHybridRanker,
  makePopularityRanker,
  makeRandomRanker,
  makeRoleWinrateRanker,
  makeRelationRanker,
  computePairTrainingStats,
  type EvalDraftEntry,
  type RecommenderEvalReport,
} from '../src/research/recommenderEval';

const arg = (n: string, d: string) => {
  const i = process.argv.indexOf(`--${n}`);
  return i > 0 ? process.argv[i + 1] : d;
};

const dir = arg('dir', '.cache/ladder');
const draftsFile = arg('drafts', '');
const holdoutDir = arg('holdout-dir', '');
const maxMatches = Math.max(10, Number(arg('max', '400')));
const minMaster = Number(arg('min-master', String(DEFAULT_MIN_MASTER)));
const jsonOut = arg('json', '');
const CUT_MS: number = holdoutDir ? JSON.parse(fs.readFileSync(path.join(holdoutDir, 'cut.json'), 'utf8')).cutMs : 0;
const trainFrac = Math.min(0.9, Math.max(0.1, Number(arg('train-frac', '0.7'))));

const POS: Record<string, Role> = {
  TOP: 'TOP',
  JUNGLE: 'JUNGLE',
  MIDDLE: 'MID',
  BOTTOM: 'ADC',
  UTILITY: 'SUPPORT',
};

function computeMatchSupport(blue: { championId: string; role: Role }[], red: { championId: string; role: Role }[]): number {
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

function loadFromLadderCache(): { entries: EvalDraftEntry[]; skipped: number; sourceLabel: string } {
  if (!fs.existsSync(dir)) {
    console.error(`No existe ${dir}. Corré npm run build:ladder o usá --drafts src/data/ladderDrafts.json para validar el pipeline.`);
    process.exit(1);
  }
  const ml = loadMasterUnion();
  if (minMaster > 0 && !ml.puuids.size) {
    console.warn('AVISO: sin listas Diamante 4+ (.cache/master): no se puede verificar el rango. Se evalúa SIN verificar.');
  }
  if (holdoutDir && fs.existsSync(path.join(holdoutDir, 'ladderRelations.json'))) {
    setLadderRelationsForTest(JSON.parse(fs.readFileSync(path.join(holdoutDir, 'ladderRelations.json'), 'utf8')), null);
  }

  const files: string[] = [];
  for (const r of fs.readdirSync(dir)) {
    const d = path.join(dir, r);
    if (!fs.statSync(d).isDirectory()) continue;
    for (const f of fs.readdirSync(d)) if (f.endsWith('.json')) files.push(path.join(d, f));
  }
  files.sort();
  // Con holdout se leen TODAS las partidas (las anteriores al corte entrenan los baselines, las posteriores se evalúan).
  const step = holdoutDir ? 1 : Math.max(1, Math.floor(files.length / maxMatches));
  let testCount = 0;

  const entries: EvalDraftEntry[] = [];
  let skipped = 0;
  for (let i = 0; i < files.length && (holdoutDir ? testCount < maxMatches : entries.length < maxMatches); i += step) {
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

    if (ts >= CUT_MS) testCount++;
    entries.push({
      id: path.basename(files[i], '.json'),
      blue: blueClean,
      red: redClean,
      blueBans: bansOfTeam(100),
      redBans: bansOfTeam(200),
      blueWon: Boolean(parts.find((x) => x.teamId === 100)?.win),
      timestampMs: ts,
      patch: String(m.info?.gameVersion ?? '').split('.').slice(0, 2).join('.') || 'unknown',
      support: computeMatchSupport(blueClean, redClean),
    });
  }

  return {
    entries,
    skipped,
    sourceLabel: holdoutDir
      ? `cache ladder (${dir}) con corte temporal holdout (${holdoutDir})`
      : `cache ladder (${dir})`,
  };
}

function loadFromDraftsJson(filePath: string): { entries: EvalDraftEntry[]; skipped: number; sourceLabel: string } {
  const raw = JSON.parse(fs.readFileSync(filePath, 'utf8')) as {
    meta?: { source?: string };
    drafts: Array<{ b: string[]; r: string[]; w: 'B' | 'R'; t?: number; p?: string }>;
  };
  const entries: EvalDraftEntry[] = [];
  let skipped = 0;
  for (let i = 0; i < raw.drafts.length; i++) {
    const d = raw.drafts[i];
    if (!Array.isArray(d.b) || !Array.isArray(d.r) || d.b.length !== 5 || d.r.length !== 5) {
      skipped++;
      continue;
    }
    const blue = EVAL_ROLES.map((role, idx) => ({ championId: d.b[idx], role }));
    const red = EVAL_ROLES.map((role, idx) => ({ championId: d.r[idx], role }));
    entries.push({
      id: `draft_${i}`,
      blue,
      red,
      blueBans: [],
      redBans: [],
      blueWon: d.w === 'B',
      timestampMs: d.t ?? i,
      patch: d.p ?? 'bundled',
      support: computeMatchSupport(blue, red),
    });
  }
  return {
    entries,
    skipped,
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
  console.log(
    `  picks=${r.picks} (off-meta=${r.offMetaPicks}) · pool medio=${r.meanPoolSize.toFixed(1)} · en ranking=${pct(r.inRankedRate)} · latencia=${r.avgLatencyMs.toFixed(1)} ms/pick`
  );
  console.log(
    `  percentil medio=${pct(r.meanPercentile)} · rango medio=${r.meanRank.toFixed(1)} · top1=${pct(r.top1Rate)} · top3=${pct(r.top3Rate)} · top5=${pct(r.top5Rate)}`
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

function main(): void {
  const loaded = draftsFile ? loadFromDraftsJson(draftsFile) : loadFromLadderCache();
  const entries = [...loaded.entries].sort((a, b) => a.timestampMs - b.timestampMs);

  console.log(`Fuente: ${loaded.sourceLabel}`);
  console.log(`Partidas cargadas: ${entries.length} (omitidas: ${loaded.skipped})`);

  if (entries.length < 10) {
    console.error(`Muy pocas partidas evaluables (${entries.length}).`);
    process.exit(2);
  }

  // Corte temporal entrenamiento (para baselines sin fuga) / prueba (evaluación).
  // CON holdout: entrenan los baselines SOLO las partidas anteriores al corte y se evalúan las posteriores (antes se entrenaba con las mismas partidas de prueba: fuga).
  const { trainEntries, testEntries } = splitTrainTest(entries, { cutMs: holdoutDir ? CUT_MS : 0, trainFrac, maxTest: maxMatches });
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
  const fullPoolRanker = makeCachedRanker(makeEngineRanker(OFFICIAL_173_CHAMPIONS, 173, 0, 173));
  const reports: RecommenderEvalReport[] = [
    evaluateRecommender('Motor actual (getBuilderRecommendationsDeterministic)', testEntries, OFFICIAL_173_CHAMPIONS, engineRanker),
    evaluateRecommender('Baseline (a): Winrate de rol (contraído, sin fuga)', testEntries, OFFICIAL_173_CHAMPIONS, makeRoleWinrateRanker(baselineStats)),
    evaluateRecommender('Candidato: winrate de rol + cruce directo de línea (contraído, sin fuga)', testEntries, OFFICIAL_173_CHAMPIONS, makeRelationRanker(baselineStats, pairStats, { lane: true })),
    evaluateRecommender('Candidato: winrate de rol + sinergia con aliados (contraído, sin fuga)', testEntries, OFFICIAL_173_CHAMPIONS, makeRelationRanker(baselineStats, pairStats, { synergy: true })),
    evaluateRecommender('Candidato: winrate de rol + cruce + sinergia (contraído, sin fuga)', testEntries, OFFICIAL_173_CHAMPIONS, makeRelationRanker(baselineStats, pairStats, { lane: true, synergy: true })),
    evaluateRecommender('Baseline (b): Azar determinista', testEntries, OFFICIAL_173_CHAMPIONS, makeRandomRanker(20261220)),
    evaluateRecommender('Baseline (c): Popularidad en rol', testEntries, OFFICIAL_173_CHAMPIONS, makePopularityRanker(baselineStats)),
    evaluateRecommender('Motor puntuando TODO el pool (prescreenSize=173)', testEntries, OFFICIAL_173_CHAMPIONS, fullPoolRanker),
    evaluateRecommender('Motor + noDoubleCount (opt-in)', testEntries, OFFICIAL_173_CHAMPIONS, makeCachedRanker(makeEngineRanker(OFFICIAL_173_CHAMPIONS, 26, 0, 26, { noDoubleCount: true }))),
    evaluateRecommender('Motor + smoothComposition (opt-in)', testEntries, OFFICIAL_173_CHAMPIONS, makeCachedRanker(makeEngineRanker(OFFICIAL_173_CHAMPIONS, 26, 0, 26, { smoothComposition: true }))),
    evaluateRecommender('Motor + strictAoeInitiation (opt-in)', testEntries, OFFICIAL_173_CHAMPIONS, makeCachedRanker(makeEngineRanker(OFFICIAL_173_CHAMPIONS, 26, 0, 26, { strictAoeInitiation: true }))),
    evaluateRecommender('Motor + flexRolesFromLadder (opt-in, 41 pares)', testEntries, OFFICIAL_173_CHAMPIONS, makeCachedRanker(makeEngineRanker(OFFICIAL_173_CHAMPIONS, 26, 0, 26, { flexRolesFromLadder: true }))),
    evaluateRecommender('Motor + flexRolesFromLadder + secundarios (opt-in, 69 pares)', testEntries, OFFICIAL_173_CHAMPIONS, makeCachedRanker(makeEngineRanker(OFFICIAL_173_CHAMPIONS, 26, 0, 26, { flexRolesFromLadder: true, flexRolesIncludeSecondary: true }))),
    evaluateRecommender('Motor + compWeight MID=0 (opt-in)', testEntries, OFFICIAL_173_CHAMPIONS, makeCachedRanker(makeEngineRanker(OFFICIAL_173_CHAMPIONS, 26, 0, 26, { compWeight: { MID: 0 } }))),
    evaluateRecommender('Motor + compWeight MID=0,5 (opt-in)', testEntries, OFFICIAL_173_CHAMPIONS, makeCachedRanker(makeEngineRanker(OFFICIAL_173_CHAMPIONS, 26, 0, 26, { compWeight: { MID: 0.5 } }))),
    evaluateRecommender('Motor + compWeight todos=0,5 (opt-in)', testEntries, OFFICIAL_173_CHAMPIONS, makeCachedRanker(makeEngineRanker(OFFICIAL_173_CHAMPIONS, 26, 0, 26, { compWeight: 0.5 }))),
    evaluateRecommender('Motor + ambas opciones (opt-in)', testEntries, OFFICIAL_173_CHAMPIONS, makeCachedRanker(makeEngineRanker(OFFICIAL_173_CHAMPIONS, 26, 0, 26, { noDoubleCount: true, smoothComposition: true }))),
    ...[0.25, 0.5, 0.75].map((a) => evaluateRecommender(`Híbrido (investigación): ${(a * 100).toFixed(0)}% winrate de rol + ${((1 - a) * 100).toFixed(0)}% motor`, testEntries, OFFICIAL_173_CHAMPIONS, makeHybridRanker(engineRanker, wrRanker, a))),
    ...[0.25, 0.5, 0.75].map((a) => evaluateRecommender(`Híbrido sobre pool completo: ${(a * 100).toFixed(0)}% winrate de rol + ${((1 - a) * 100).toFixed(0)}% motor (todo el pool)`, testEntries, OFFICIAL_173_CHAMPIONS, makeHybridRanker(fullPoolRanker, wrRanker, a))),
  ];

  for (const r of reports) printReport(r);

  if (jsonOut) {
    fs.writeFileSync(
      jsonOut,
      JSON.stringify(
        {
          source: loaded.sourceLabel,
          totalLoaded: entries.length,
          trainCount: trainEntries.length,
          testCount: testEntries.length,
          skipped: loaded.skipped,
          reports,
        },
        null,
        2
      )
    );
    console.log(`\nJSON guardado en ${jsonOut}`);
  }
}

main();
