import { execSync } from 'child_process';
import * as fs from 'fs';
import * as path from 'path';

interface RepetitionResult {
  draftId: string;
  draftName: string;
  repIndex: number;
  laneValue: number;
  compositionValue: number;
  overallValue: number;
  score: number;
  isUnavailable: boolean;
  formulaCheck: boolean;
  scoreMatch: boolean;
}

interface MetricStats {
  min: number;
  max: number;
  range: number;
  mean: number;
  median: number;
  stdDev: number;
}

interface DraftSummary {
  draftId: string;
  draftName: string;
  laneStats: MetricStats;
  compStats: MetricStats;
  overallStats: MetricStats;
  allFormulaMatches: boolean;
  allScoreMatches: boolean;
  allAvailable: boolean;
  repetitions: RepetitionResult[];
}

function calculateStats(values: number[]): MetricStats {
  if (values.length === 0) {
    return { min: 0, max: 0, range: 0, mean: 0, median: 0, stdDev: 0 };
  }
  const min = Math.min(...values);
  const max = Math.max(...values);
  const range = max - min;
  const mean = Number((values.reduce((a, b) => a + b, 0) / values.length).toFixed(2));

  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  const median = sorted.length % 2 !== 0
    ? sorted[mid]
    : Number(((sorted[mid - 1] + sorted[mid]) / 2).toFixed(2));

  const variance = values.reduce((sum, val) => sum + Math.pow(val - mean, 2), 0) / values.length;
  const stdDev = Number(Math.sqrt(variance).toFixed(2));

  return { min, max, range, mean, median, stdDev };
}

function sleep(ms: number) {
  return new Promise(resolve => setTimeout(resolve, ms));
}

async function main() {
  console.log('=== STARTING 5 DRAFTS x 10 REPETITIONS CONSISTENCY AUDIT ===');
  const resultsByDraft: Record<number, RepetitionResult[]> = {
    0: [],
    1: [],
    2: [],
    3: [],
    4: []
  };

  const draftNames = [
    'Draft 1: Renekton TOP vs Yasuo TOP (Favorable)',
    'Draft 2: Renekton TOP vs Quinn TOP (Desfavorable)',
    'Draft 3: Fiora TOP vs Camille TOP (Skill Matchup)',
    'Draft 4: Malphite ADC + Braum vs Caitlyn + Lulu (Off-Role)',
    'Draft 5: Yasuo MID con Wombo Combo Knockups (Sinergia Clara)'
  ];

  for (let d = 0; d < 5; d++) {
    console.log(`\n--------------------------------------------------`);
    console.log(`EVALUATING DRAFT ${d + 1}/5: ${draftNames[d]}`);
    console.log(`--------------------------------------------------`);

    for (let r = 0; r < 10; r++) {
      console.log(`[Draft ${d + 1} - Rep ${r + 1}/10] Invoking fresh sub-process...`);
      let success = false;
      let attempts = 0;

      while (!success && attempts < 3) {
        attempts++;
        try {
          const rawOutput = execSync(`npx tsx scripts/consistency_worker.ts ${d} ${r}`, {
            encoding: 'utf-8',
            timeout: 60000
          });

          const match = rawOutput.match(/RESULT_JSON_START(.*?)RESULT_JSON_END/s);
          if (!match || !match[1]) {
            throw new Error(`Failed to parse worker output: ${rawOutput}`);
          }

          const parsed = JSON.parse(match[1]);
          const expectedOverall = Math.round(parsed.laneValue * 0.4 + parsed.compositionValue * 0.6);
          const formulaCheck = parsed.overallValue === expectedOverall;
          const scoreMatch = parsed.score === parsed.overallValue;

          const record: RepetitionResult = {
            draftId: parsed.draftId,
            draftName: parsed.draftName,
            repIndex: r,
            laneValue: parsed.laneValue,
            compositionValue: parsed.compositionValue,
            overallValue: parsed.overallValue,
            score: parsed.score,
            isUnavailable: parsed.isUnavailable,
            formulaCheck,
            scoreMatch
          };

          resultsByDraft[d].push(record);
          console.log(`  -> Rep ${r + 1}: Lane=${parsed.laneValue}, Comp=${parsed.compositionValue}, Overall=${parsed.overallValue} (Match=${formulaCheck})`);
          success = true;
        } catch (err: any) {
          console.error(`  [WARN] Rep ${r + 1} attempt ${attempts} failed: ${err.message}. Retrying in 5s...`);
          await sleep(5000);
        }
      }

      // Small pause between runs to respect RPM
      await sleep(2500);
    }
  }

  // Compile final summaries
  const summaries: DraftSummary[] = [];

  for (let d = 0; d < 5; d++) {
    const reps = resultsByDraft[d];
    const laneValues = reps.map(r => r.laneValue);
    const compValues = reps.map(r => r.compositionValue);
    const overallValues = reps.map(r => r.overallValue);

    summaries.push({
      draftId: reps[0]?.draftId || `draft_${d}`,
      draftName: reps[0]?.draftName || draftNames[d],
      laneStats: calculateStats(laneValues),
      compStats: calculateStats(compValues),
      overallStats: calculateStats(overallValues),
      allFormulaMatches: reps.every(r => r.formulaCheck),
      allScoreMatches: reps.every(r => r.scoreMatch),
      allAvailable: reps.every(r => !r.isUnavailable),
      repetitions: reps
    });
  }

  const finalOutput = {
    timestamp: new Date().toISOString(),
    totalEvaluations: 50,
    summaries
  };

  const outputPath = path.join(process.cwd(), 'consistency_results.json');
  fs.writeFileSync(outputPath, JSON.stringify(finalOutput, null, 2), 'utf-8');
  console.log(`\n=== AUDIT COMPLETE. Saved results to ${outputPath} ===`);
}

main().catch(err => {
  console.error('Fatal error in benchmark runner:', err);
  process.exit(1);
});
