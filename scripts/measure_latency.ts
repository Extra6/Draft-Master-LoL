/** Distribución de latencia por preset (cachés frías) sobre los escenarios del benchmark, con repeticiones.
 *  Ejecutar: npx tsx scripts/measure_latency.ts [repeticiones] */
import { SCENARIOS } from './benchmark_competitive_drafts';
import { recommendDecision } from '../src/engines/decision';
import { clearPureCaches } from '../src/engines/decision/evaluator';

const reps = Number(process.argv[2]) || 3;
const pct = (a: number[], p: number) => a[Math.min(a.length - 1, Math.floor(p * a.length))];
for (const preset of ['RAPIDO', 'EQUILIBRADO', 'PROFUNDO'] as const) {
  const ts: number[] = [];
  let timeStops = 0;
  for (let r = 0; r < reps; r++) for (const s of SCENARIOS) {
    clearPureCaches();
    const t = performance.now();
    const rep = recommendDecision(s.draft, undefined, { preset });
    ts.push(performance.now() - t);
    if (rep.coverage.budgetStop === 'TIEMPO') timeStops++;
  }
  ts.sort((a, b) => a - b);
  const avg = ts.reduce((a, b) => a + b, 0) / ts.length;
  console.log(`${preset.padEnd(11)} n=${ts.length} avg=${Math.round(avg)} p50=${Math.round(pct(ts, .5))} p90=${Math.round(pct(ts, .9))} p99=${Math.round(pct(ts, .99))} max=${Math.round(ts[ts.length - 1])} ms | cortes por tiempo=${timeStops}`);
}
