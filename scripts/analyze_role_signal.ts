/**
 * Descompone por rol (TOP/JUNGLE/MID/ADC/SUPPORT) la señal Δpct (ganador − perdedor, pareado por partida, IC95%)
 * del recomendador en cada componente real de `scoreBreakdown.components`.
 *
 * Uso en CI (con caché real):
 *   npx tsx scripts/analyze_role_signal.ts --dir .cache/ladder --holdout-dir .cache/holdout --max 800 --json role_signal.json
 *
 * Validación local del pipeline (NO concluyente estadísticamente):
 *   npx tsx scripts/analyze_role_signal.ts --drafts src/data/ladderDrafts.json --max 25
 *
 * Solo mide; no afirma mejoras ni modifica pesos.
 */
import fs from 'node:fs';
import path from 'node:path';
import type { DraftSlot, DraftState, Role, Side } from '../src/types';
import { OFFICIAL_173_CHAMPIONS } from '../src/utils/officialChampionsData';
import { resolveDraftmasterChampionId } from '../src/utils/championNumericKeys';
import { masterCount, type LadderMatch } from '../src/ladder/aggregate';
import { loadMasterUnion, DEFAULT_MIN_MASTER } from './_masterList';
import { setLadderRelationsForTest } from '../src/utils/ladderRelations';
import { getBuilderRecommendationsDeterministic } from '../src/engines/autonomousDraftEngine';
import {
  computeTrainingRoleStats,
  splitTrainTest,
  EVAL_ROLES,
  type EvalDraftEntry,
} from '../src/research/recommenderEval';
import type { ScoreComponentId } from '../src/engines/causalReasons';

const arg = (n: string, d: string) => {
  const i = process.argv.indexOf(`--${n}`);
  return i > 0 ? process.argv[i + 1] : d;
};

const dir = arg('dir', '.cache/ladder');
const draftsFile = arg('drafts', '');
const holdoutDir = arg('holdout-dir', '');
const maxMatches = Math.max(6, Number(arg('max', '400')));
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

const COMPONENTS: readonly (ScoreComponentId | 'TOTAL_SORT_SCORE' | 'ROLE_WINRATE')[] = [
  'LANE_VALUE',
  'COMP_VALUE',
  'URGENT_NEED_RESOLVED',
  'COMP_DELTA',
  'CONTRADICTION_PENALTY',
  'PERSONAL_MASTERY',
  'TOTAL_SORT_SCORE',
  'ROLE_WINRATE',
];

type CompKey = (typeof COMPONENTS)[number];

interface PairedSummary {
  n: number;
  meanDiff: number;
  ciLow: number;
  ciHigh: number;
  winnerMean: number;
  loserMean: number;
}

function summarizePaired(diffs: number[], wins: number[], loses: number[]): PairedSummary {
  const n = diffs.length;
  if (n === 0) return { n: 0, meanDiff: 0, ciLow: 0, ciHigh: 0, winnerMean: 0, loserMean: 0 };
  const mean = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / xs.length;
  const meanDiff = mean(diffs);
  const winnerMean = mean(wins);
  const loserMean = mean(loses);
  if (n < 2) return { n, meanDiff, ciLow: meanDiff, ciHigh: meanDiff, winnerMean, loserMean };
  const variance = diffs.reduce((s, d) => s + (d - meanDiff) ** 2, 0) / (n - 1);
  const se = Math.sqrt(variance / n);
  const half = 1.96 * se;
  return { n, meanDiff, ciLow: meanDiff - half, ciHigh: meanDiff + half, winnerMean, loserMean };
}

function percentileOf(values: readonly number[], target: number): number {
  if (values.length <= 1) return 0.5;
  let below = 0;
  let equal = 0;
  for (const v of values) {
    if (v < target - 1e-9) below++;
    else if (Math.abs(v - target) <= 1e-9) equal++;
  }
  return (below + 0.5 * Math.max(0, equal - 1)) / (values.length - 1);
}

function loadFromLadderCache(): { entries: EvalDraftEntry[]; skipped: number; sourceLabel: string } {
  if (!fs.existsSync(dir)) {
    console.error(`No existe ${dir}. Corré npm run build:ladder o usá --drafts src/data/ladderDrafts.json para validar.`);
    process.exit(1);
  }
  const ml = loadMasterUnion();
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
  const step = holdoutDir ? 1 : Math.max(1, Math.floor(files.length / maxMatches));
  let testCount = 0;
  const entries: EvalDraftEntry[] = [];
  let skipped = 0;
  for (let i = 0; i < files.length && (holdoutDir ? testCount < maxMatches : entries.length < maxMatches); i += step) {
    let m: LadderMatch;
    try { m = JSON.parse(fs.readFileSync(files[i], 'utf8')); } catch { skipped++; continue; }
    const parts = m.info?.participants;
    if (minMaster > 0 && ml.puuids.size && masterCount(m, ml.puuids) < minMaster) { skipped++; continue; }
    const ts = m.info?.gameEndTimestamp ?? m.info?.gameCreation ?? 0;
    if (!parts || parts.length !== 10 || m.info?.queueId !== 420 || (m.info?.gameDuration ?? 0) < 900) { skipped++; continue; }
    const side = (team: number) =>
      EVAL_ROLES.map((role) => {
        const p = parts.find((x) => x.teamId === team && POS[(x.teamPosition || '').toUpperCase()] === role);
        const id = p ? resolveDraftmasterChampionId({ numericKey: p.championId, riotChampionName: p.championName }) : null;
        return id ? { championId: id, role } : null;
      });
    const blue = side(100);
    const red = side(200);
    if (blue.some((s) => !s) || red.some((s) => !s)) { skipped++; continue; }
    if (ts >= CUT_MS) testCount++;
    entries.push({
      id: path.basename(files[i], '.json'),
      blue: blue as { championId: string; role: Role }[],
      red: red as { championId: string; role: Role }[],
      blueBans: [],
      redBans: [],
      blueWon: Boolean(parts.find((x) => x.teamId === 100)?.win),
      timestampMs: ts,
      patch: String(m.info?.gameVersion ?? '').split('.').slice(0, 2).join('.') || 'unknown',
      support: 0,
    });
  }
  return { entries, skipped, sourceLabel: holdoutDir ? `cache ladder (${dir}) + holdout (${holdoutDir})` : `cache ladder (${dir})` };
}

function loadFromDraftsJson(filePath: string): { entries: EvalDraftEntry[]; skipped: number; sourceLabel: string } {
  const raw = JSON.parse(fs.readFileSync(filePath, 'utf8')) as {
    drafts: Array<{ b: string[]; r: string[]; w: 'B' | 'R'; t?: number; p?: string }>;
  };
  const entries: EvalDraftEntry[] = [];
  let skipped = 0;
  for (let i = 0; i < raw.drafts.length; i++) {
    const d = raw.drafts[i];
    if (!Array.isArray(d.b) || !Array.isArray(d.r) || d.b.length !== 5 || d.r.length !== 5) { skipped++; continue; }
    entries.push({
      id: `draft_${i}`,
      blue: EVAL_ROLES.map((role, idx) => ({ championId: d.b[idx], role })),
      red: EVAL_ROLES.map((role, idx) => ({ championId: d.r[idx], role })),
      blueBans: [],
      redBans: [],
      blueWon: d.w === 'B',
      timestampMs: d.t ?? i,
      patch: d.p ?? 'bundled',
      support: 0,
    });
  }
  return { entries, skipped, sourceLabel: `${filePath} (SOLO VALIDACIÓN DE PIPELINE — no concluyente)` };
}

function evaluatePickPercentiles(
  entry: EvalDraftEntry,
  side: Side,
  role: Role,
  roleWrLookup: (champId: string, role: Role) => number,
): Record<CompKey, number> | null {
  const myTeam = side === 'BLUE' ? entry.blue : entry.red;
  const enemyTeam = side === 'BLUE' ? entry.red : entry.blue;
  const picked = myTeam.find((p) => p.role === role);
  if (!picked) return null;
  const toSlots = (team: { championId: string; role: Role }[], hideRole?: Role): DraftSlot[] =>
    EVAL_ROLES.map((r) => {
      if (r === hideRole) return { role: r, championId: null, isAssigned: false };
      const p = team.find((x) => x.role === r);
      return { role: r, championId: p?.championId ?? null, isAssigned: Boolean(p?.championId) };
    });
  const draft: DraftState = {
    bluePicks: side === 'BLUE' ? toSlots(myTeam, role) : toSlots(enemyTeam),
    redPicks: side === 'BLUE' ? toSlots(enemyTeam) : toSlots(myTeam, role),
    blueBans: entry.blueBans,
    redBans: entry.redBans,
    fearlessLockedIds: [],
    turnIndex: 19,
    playerSide: side,
  };
  const recs = getBuilderRecommendationsDeterministic(draft, role, OFFICIAL_173_CHAMPIONS, undefined, side, {
    prescreenSize: 173,
    maxPickRecs: 173,
  }).recommendations;
  const idx = recs.findIndex((r) => r.championId.toLowerCase() === picked.championId.toLowerCase());
  if (idx < 0 || recs.length < 2) return null;

  const compVal = (r: (typeof recs)[number], cid: ScoreComponentId) =>
    r.scoreBreakdown?.components.find((c) => c.id === cid)?.points ?? 0;

  const out = {} as Record<CompKey, number>;
  for (const k of COMPONENTS) {
    if (k === 'TOTAL_SORT_SCORE') {
      const vals = recs.map((r) => r.scoreBreakdown?.sortScore ?? r.overallScore ?? 0);
      out[k] = percentileOf(vals, vals[idx]);
    } else if (k === 'ROLE_WINRATE') {
      const vals = recs.map((r) => roleWrLookup(r.championId, role));
      out[k] = percentileOf(vals, vals[idx]);
    } else {
      const vals = recs.map((r) => compVal(r, k));
      out[k] = percentileOf(vals, vals[idx]);
    }
  }
  return out;
}

const fmtPp = (x: number) => `${x >= 0 ? '+' : ''}${(x * 100).toFixed(2)} pp`;

function main(): void {
  const loaded = draftsFile ? loadFromDraftsJson(draftsFile) : loadFromLadderCache();
  const entries = [...loaded.entries].sort((a, b) => a.timestampMs - b.timestampMs);
  console.log(`Fuente: ${loaded.sourceLabel}`);
  console.log(`Partidas cargadas: ${entries.length} (omitidas: ${loaded.skipped})`);
  if (entries.length < 6) {
    console.error(`Muy pocas partidas evaluables (${entries.length}).`);
    process.exit(2);
  }
  const { trainEntries, testEntries } = splitTrainTest(entries, {
    cutMs: holdoutDir ? CUT_MS : 0,
    trainFrac,
    maxTest: maxMatches,
  });
  const stats = computeTrainingRoleStats(trainEntries, 40);
  const roleWrLookup = (champId: string, role: Role): number => {
    const e = stats.entries.get(`${champId}|${role}`);
    if (!e) return stats.priorWinRate;
    return (e.wins + stats.priorGames * stats.priorWinRate) / (e.games + stats.priorGames);
  };
  console.log(`Split temporal: ${trainEntries.length} train / ${testEntries.length} test (sin fuga).`);

  const byRole = new Map<Role, Record<CompKey, { diffs: number[]; wins: number[]; loses: number[] }>>();
  for (const r of EVAL_ROLES) {
    const rec = {} as Record<CompKey, { diffs: number[]; wins: number[]; loses: number[] }>;
    for (const c of COMPONENTS) rec[c] = { diffs: [], wins: [], loses: [] };
    byRole.set(r, rec);
  }

  for (const entry of testEntries) {
    const winSide: Side = entry.blueWon ? 'BLUE' : 'RED';
    const loseSide: Side = entry.blueWon ? 'RED' : 'BLUE';
    for (const role of EVAL_ROLES) {
      const w = evaluatePickPercentiles(entry, winSide, role, roleWrLookup);
      const l = evaluatePickPercentiles(entry, loseSide, role, roleWrLookup);
      if (!w || !l) continue;
      const bucket = byRole.get(role)!;
      for (const c of COMPONENTS) {
        bucket[c].diffs.push(w[c] - l[c]);
        bucket[c].wins.push(w[c]);
        bucket[c].loses.push(l[c]);
      }
    }
  }

  const report: Record<string, Record<string, PairedSummary>> = {};
  for (const role of EVAL_ROLES) {
    report[role] = {};
    const bucket = byRole.get(role)!;
    console.log(`\n== ${role} ==`);
    for (const c of COMPONENTS) {
      const s = summarizePaired(bucket[c].diffs, bucket[c].wins, bucket[c].loses);
      report[role][c] = s;
      console.log(
        `  ${c.padEnd(22)} Δpct=${fmtPp(s.meanDiff).padStart(9)}  [${fmtPp(s.ciLow)}, ${fmtPp(s.ciHigh)}]  (n=${s.n})`
      );
    }
  }

  if (jsonOut) {
    fs.writeFileSync(
      jsonOut,
      JSON.stringify(
        {
          source: loaded.sourceLabel,
          trainCount: trainEntries.length,
          testCount: testEntries.length,
          note: 'Solo medición. PERSONAL_MASTERY es 0 en evaluación neutra sin perfil de jugador.',
          byRole: report,
        },
        null,
        2,
      ),
    );
    console.log(`\nJSON guardado en ${jsonOut}`);
  }
}

main();
