/**
 * Fusiona los JSON de varias corridas de eval_recommender.ts hechas con `--shard i/n` (partes DISJUNTAS de partidas del motor).
 *   npx tsx scripts/merge_eval_shards.ts --out merged.json eval_rec_0.json eval_rec_1.json ...
 * - Rankers CON motor (motor, híbridos, opciones del motor): se suman las partidas de todos los shards; las diferencias pareadas se
 *   combinan de forma exacta (poolPairedDiffCI: medias + varianza intra y entre partes).
 * - Rankers SIN motor (winrate, cruce, sinergia, azar, popularidad): cada shard los evaluó sobre las MISMAS partidas rápidas, así que se
 *   toman del shard 0 (sumarlos duplicaría la muestra).
 */
import crypto from 'node:crypto';
import fs from 'node:fs';
import { poolPairedDiffCI } from '../src/research/recommenderEval';

const argv = process.argv.slice(2);
const oi = argv.indexOf('--out');
const outFile = oi >= 0 ? argv[oi + 1] : '';
const files = argv.filter((a, i) => !a.startsWith('--') && i !== oi + 1);
if (files.length === 0) { console.error('Uso: merge_eval_shards.ts [--out merged.json] shard0.json shard1.json ...'); process.exit(2); }

type Json = any; // eslint-disable-line @typescript-eslint/no-explicit-any
const shards: Json[] = files.map((f) => JSON.parse(fs.readFileSync(f, 'utf8')));
shards.sort((a, b) => (a.shard?.index ?? 0) - (b.shard?.index ?? 0));

const isFastReport = (n: string) => /^(Baseline \([abc]\)|Candidato: winrate de rol \+ (cruce|sinergia))/.test(n);
const isFastSweep = (n: string) => /^(winrate|wr\+lane|wr\+lane\+syn) \(revealK/.test(n);
const isFastPaired = (a: string, b: string) => a === 'winrate' && b.startsWith('wr+');

const wavg = (xs: Array<[number, number]>) => {
  const w = xs.reduce((s, [, k]) => s + k, 0);
  return w > 0 ? xs.reduce((s, [v, k]) => s + v * k, 0) / w : NaN;
};

function mergeReports(lists: Json[][], isFast: (n: string) => boolean): Json[] {
  const base = lists[0] ?? [];
  return base.map((r0: Json) => {
    if (isFast(r0.name)) return r0;
    const parts = lists.map((l) => l.find((r: Json) => r.name === r0.name)).filter(Boolean) as Json[];
    const sumP = (k: string) => parts.reduce((s, r) => s + (r[k] ?? 0), 0);
    const byPicks = (k: string) => wavg(parts.map((r) => [r[k], r.picks] as [number, number]));
    return {
      ...r0,
      matches: sumP('matches'), picks: sumP('picks'), offMetaPicks: sumP('offMetaPicks'),
      meanPercentile: byPicks('meanPercentile'), meanRank: byPicks('meanRank'), meanPoolSize: byPicks('meanPoolSize'),
      top1Rate: byPicks('top1Rate'), top3Rate: byPicks('top3Rate'), top5Rate: byPicks('top5Rate'), top10Rate: byPicks('top10Rate'), inRankedRate: byPicks('inRankedRate'),
      winnerMeanPct: wavg(parts.map((r) => [r.winnerMeanPct, r.matches] as [number, number])),
      loserMeanPct: wavg(parts.map((r) => [r.loserMeanPct, r.matches] as [number, number])),
      winnerMinusLoser: poolPairedDiffCI(parts.map((r) => r.winnerMinusLoser)),
      topKWinRate: (r0.topKWinRate ?? []).map((t0: Json) => {
        const n = parts.reduce((a, r) => a + (r.topKWinRate?.find((t: Json) => t.k === t0.k)?.n ?? 0), 0);
        const wins = parts.reduce((a, r) => a + (r.topKWinRate?.find((t: Json) => t.k === t0.k)?.wins ?? 0), 0);
        if (n === 0) return { k: t0.k, n: 0, wins: 0, winRate: NaN, ciLow: NaN, ciHigh: NaN };
        const p = wins / n, z = 1.959963984540054, z2 = z * z, den = 1 + z2 / n, c = (p + z2 / (2 * n)) / den, h = (z * Math.sqrt((p * (1 - p)) / n + z2 / (4 * n * n))) / den;
        return { k: t0.k, n, wins, winRate: p, ciLow: c - h, ciHigh: c + h };
      }),
      byRole: r0.byRole, byPatch: r0.byPatch, bySupport: r0.bySupport, // desgloses: solo del shard 0 (no se fusionan)
      mergedShards: parts.length,
    };
  });
}

const reports = mergeReports(shards.map((s) => s.reports ?? []), isFastReport);
const partialSweep = mergeReports(shards.map((s) => s.partialSweep ?? []), isFastSweep);

const paired = (shards[0].paired ?? []).map((p0: Json) => {
  if (isFastPaired(p0.nameA, p0.nameB)) return p0;
  const parts = shards.map((s) => (s.paired ?? []).find((p: Json) => p.nameA === p0.nameA && p.nameB === p0.nameB)).filter(Boolean) as Json[];
  return {
    ...p0,
    matches: parts.reduce((s, p) => s + p.matches, 0),
    meanDeltaA: wavg(parts.map((p) => [p.meanDeltaA, p.matches] as [number, number])),
    meanDeltaB: wavg(parts.map((p) => [p.meanDeltaB, p.matches] as [number, number])),
    diffAminusB: poolPairedDiffCI(parts.map((p) => p.diffAminusB)),
    mergedShards: parts.length,
  };
});

const temporalSummary = (shards[0].temporalSummary ?? []).map((w0: Json, i: number) => {
  const parts = shards.map((s) => s.temporalSummary?.[i]).filter(Boolean) as Json[];
  const pool = (k: string) => poolPairedDiffCI(parts.map((w) => w[k]));
  return {
    ...w0,
    engineMatches: parts.reduce((s, w) => s + (w.engineMatches ?? 0), 0),
    hybrid75: pool('hybrid75'), hybrid75Lane: pool('hybrid75Lane'), hybrid75Both: pool('hybrid75Both'),
    // winrate / wrLane / wrBoth: nivel rápido, idéntico en todos los shards → shard 0
  };
});

const isFastLogPaired = (a: string, b: string) => a === 'logistic_L2' && (b === 'winrate' || b.startsWith('wr+'));
let mergedLogistic: Json | undefined;
if (shards.some((s) => s.experimentalLogistic?.enabled)) {
  const l0 = shards[0].experimentalLogistic;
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
        matches: parts.reduce((s, p) => s + p.matches, 0),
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
  const c0 = shards[0].commonCohort;
  const cond0 = JSON.stringify(c0.manifest.conditions);
  const sys0 = JSON.stringify(c0.systemNames);
  const pro0 = shards[0].metadataAudit?.proMeta?.disabled;
  const seenMatchIds = new Set<string>();
  const allMatchIds: string[] = [];
  let totalObs = 0;
  let totalDropped = 0;
  for (const s of shards) {
    const cc = s.commonCohort;
    if (JSON.stringify(cc.manifest.conditions) !== cond0) {
      console.error('ERROR: los shards tienen condiciones de commonCohort distintas; no se fusiona.');
      process.exit(2);
    }
    if (JSON.stringify(cc.systemNames) !== sys0) {
      console.error('ERROR: los shards evaluaron conjuntos de sistemas distintos en commonCohort; no se fusiona.');
      process.exit(2);
    }
    if (s.metadataAudit?.proMeta?.disabled !== pro0) {
      console.error('ERROR: los shards mezclan corridas con proMeta habilitado y deshabilitado; no se fusiona.');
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
    totalObs += cc.manifest.observationCount ?? 0;
    totalDropped += cc.manifest.droppedObservationCount ?? 0;
  }
  allMatchIds.sort((a, b) => a.localeCompare(b));
  const combinedMatchIdsSha = crypto.createHash('sha256').update(allMatchIds.join('\n')).digest('hex');
  const commonReports = mergeReports(shards.map((s) => s.commonCohort.reports ?? []), () => false);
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
  mergedCommonCohort = {
    manifest: {
      version: 1,
      conditions: c0.manifest.conditions,
      matchIds: allMatchIds,
      matchIdsSha256: combinedMatchIdsSha,
      observationCount: totalObs,
      droppedObservationCount: totalDropped,
      observationsSha256: crypto.createHash('sha256').update(shards.map((s) => s.commonCohort.manifest.observationsSha256).join('\n')).digest('hex'),
    },
    systemNames: c0.systemNames,
    reports: commonReports,
    paired: commonPaired,
  };
}

const pp = (v: number) => (Number.isFinite(v) ? `${v >= 0 ? '+' : ''}${(v * 100).toFixed(2)} pp` : 'n/a');
const ci = (c: Json) => `${pp(c.meanDiff)} [${pp(c.ciLow)}, ${pp(c.ciHigh)}] (n=${c.n})`;
console.log(`Fusionados ${shards.length} shards (${shards.map((s) => s.shard?.index ?? '?').join(', ')}).`);
console.log(`Partidas rápidas: ${shards[0].testCount} · partidas del motor (suma): ${shards.reduce((s, x) => s + (x.engineTestCount ?? 0), 0)}`);
if (shards[0].supportSource) console.log(`Fuente de soporte (bySupport): ${shards[0].supportSource}`);
console.log('\n== Δpct(W−L) por ranker ==');
for (const r of reports) console.log(`  ${String(r.name).padEnd(78)} ${ci(r.winnerMinusLoser)}`);
console.log('\n== Ranking hit-rate (Top-1/3/5/10) ==');
for (const r of reports) {
  const fmt = (x: number) => (Number.isFinite(x) ? `${(x * 100).toFixed(1)}%` : 'n/a');
  console.log(`  ${String(r.name).slice(0, 60).padEnd(60)} top1=${fmt(r.top1Rate)} top3=${fmt(r.top3Rate)} top5=${fmt(r.top5Rate)} top10=${fmt(r.top10Rate)}`);
}
console.log('\n== Win rate del equipo según el rango de su pick real (top K) — correlación, NO accuracy ==');
for (const r of reports) console.log(`  ${String(r.name).slice(0, 60).padEnd(60)} ` + (r.topKWinRate ?? []).map((t: Json) => `top${t.k}=${Number.isFinite(t.winRate) ? (t.winRate * 100).toFixed(1) : 'n/a'}% (n=${t.n})`).join('  '));
console.log('\n== Comparaciones pareadas (A − B) ==');
for (const p of paired) {
  const c = p.diffAminusB;
  const v = c.ciLow > 0 ? `${p.nameA} > ${p.nameB} (sig.)` : c.ciHigh < 0 ? `${p.nameB} > ${p.nameA} (sig.)` : 'no concluyente';
  console.log(`  ${`${p.nameA} vs ${p.nameB}`.padEnd(44)} diff=${ci(c)} → ${v}`);
}
console.log('\n== Visibilidad parcial (revealK) ==');
for (const r of partialSweep) console.log(`  ${String(r.name).padEnd(34)} ${ci(r.winnerMinusLoser)}`);
console.log('\n== Ventanas temporales ==');
for (const w of temporalSummary) {
  console.log(`  ${String(w.label).padEnd(10)} (n=${w.matches}/motor ${w.engineMatches}) wr=${pp(w.winrate.meanDiff)} wr+lane=${pp(w.wrLane.meanDiff)} wr+lane+syn=${pp(w.wrBoth.meanDiff)} h75=${pp(w.hybrid75.meanDiff)} h75+lane=${pp(w.hybrid75Lane.meanDiff)} h75+lane+syn=${pp(w.hybrid75Both.meanDiff)}`);
}
if (mergedCommonCohort) {
  console.log(`\n== COHORTE COMÚN FUSIONADA (${mergedCommonCohort.systemNames.length} sistemas · n=${mergedCommonCohort.manifest.matchIds.length} partidas · obs=${mergedCommonCohort.manifest.observationCount} · sha256=${mergedCommonCohort.manifest.matchIdsSha256.slice(0, 16)}) ==`);
  for (const r of mergedCommonCohort.reports) {
    console.log(`  ${String(r.name).padEnd(14)} Δ=${ci(r.winnerMinusLoser)} | top1=${(r.top1Rate * 100).toFixed(1)}% top3=${(r.top3Rate * 100).toFixed(1)}% top5=${(r.top5Rate * 100).toFixed(1)}% top10=${(r.top10Rate * 100).toFixed(1)}%`);
  }
  for (const x of mergedCommonCohort.paired) {
    console.log(`    ${`${x.nameA} vs ${x.nameB}`.padEnd(28)} diff=${ci(x.diffAminusB)}`);
  }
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
if (outFile) {
  fs.writeFileSync(
    outFile,
    JSON.stringify(
      {
        merged: true,
        shards: shards.length,
        supportSource: shards[0].supportSource,
        ...(shards[0].metadataAudit ? { metadataAudit: shards[0].metadataAudit } : {}),
        ...(mergedCommonCohort ? { commonCohort: mergedCommonCohort } : {}),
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
