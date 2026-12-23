/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * U1 — Perfilado de latencia del modo híbrido (173 candidatos, 9 picks consecutivos sobre DEMO_SESSION).
 * Mide cold (1.ª corrida sin calentamiento) vs warm (después de 2 pasadas de calentamiento),
 * 5 repeticiones cada uno, reportando mediana, p95, max y desglose motor vs reorderByRoleWinrate.
 */

import { modeEngineOptions, reorderByRoleWinrate } from '../src/companion/recommendMode';
import { getBuilderRecommendationsDeterministic } from '../src/engines/autonomousDraftEngine';
import { DEMO_SESSION } from '../src/companion/demoSession';
import { mapLcuSession } from '../src/companion/lcuMapper';
import { OFFICIAL_173_CHAMPIONS } from '../src/utils/officialChampionsData';
import type { DraftState, Role } from '../src/types';

const FILL_ORDER: Array<{ side: 'blue' | 'red'; idx: number; champ: string }> = [
  { side: 'blue', idx: 0, champ: 'Garen' },
  { side: 'red', idx: 0, champ: 'Darius' },
  { side: 'red', idx: 1, champ: 'Viego' },
  { side: 'blue', idx: 1, champ: 'LeeSin' },
  { side: 'blue', idx: 2, champ: 'Ahri' },
  { side: 'red', idx: 2, champ: 'Syndra' },
  { side: 'red', idx: 3, champ: 'Ezreal' },
  { side: 'blue', idx: 4, champ: 'Lulu' },
  { side: 'red', idx: 4, champ: 'Thresh' },
];

interface RunSample {
  totalMs: number;
  engineMs: number;
  reorderMs: number;
  stepTotals: number[];
}

function runSequence(): RunSample {
  const st = mapLcuSession(DEMO_SESSION);
  const role: Role = st.myRole ?? 'ADC';
  const baseDraft: DraftState = {
    ...st.draft,
    bluePicks: st.draft.bluePicks.map((p) => ({ ...p, championId: null, isAssigned: false })),
    redPicks: st.draft.redPicks.map((p) => ({ ...p, championId: null, isAssigned: false })),
  };
  const opts = modeEngineOptions('hybrid');
  let engineMs = 0;
  let reorderMs = 0;
  const stepTotals: number[] = [];

  for (const f of FILL_ORDER) {
    const target = f.side === 'blue' ? baseDraft.bluePicks[f.idx] : baseDraft.redPicks[f.idx];
    target.championId = f.champ;
    target.isAssigned = true;

    const t0 = performance.now();
    const raw = getBuilderRecommendationsDeterministic(baseDraft, role, OFFICIAL_173_CHAMPIONS, undefined, st.mySide, opts).recommendations;
    const t1 = performance.now();
    reorderByRoleWinrate(raw, role, 0.75);
    const t2 = performance.now();

    engineMs += t1 - t0;
    reorderMs += t2 - t1;
    stepTotals.push(t2 - t0);
  }
  return { totalMs: engineMs + reorderMs, engineMs, reorderMs, stepTotals };
}

function pct(vals: number[], p: number): number {
  const s = [...vals].sort((a, b) => a - b);
  const idx = Math.min(s.length - 1, Math.max(0, Math.ceil((p / 100) * s.length) - 1));
  return s[idx];
}

function fmt(vals: number[]): string {
  const med = pct(vals, 50);
  const p95 = pct(vals, 95);
  const max = Math.max(...vals);
  const min = Math.min(...vals);
  return `med=${med.toFixed(1)} ms · p95=${p95.toFixed(1)} ms · max=${max.toFixed(1)} ms · min=${min.toFixed(1)} ms`;
}

// Cold: primera corrida del proceso
const cold = runSequence();
console.log('=== COLD (1.ª pasada del proceso) ===');
console.log(`  9 picks total=${cold.totalMs.toFixed(1)} ms (motor=${cold.engineMs.toFixed(1)} ms, reorder=${cold.reorderMs.toFixed(1)} ms)`);
console.log(`  por pick: ${fmt(cold.stepTotals)}`);
console.log(`  detalle=[${cold.stepTotals.map((x) => x.toFixed(1)).join(', ')}]`);

// Warmup: 2 pasadas adicionales
runSequence();
runSequence();

// Warm: 5 corridas medidas
const warmRuns: RunSample[] = [];
const allStepTotals: number[] = [];
const allEngineTotals: number[] = [];
const allReorderTotals: number[] = [];
for (let r = 0; r < 5; r++) {
  const sample = runSequence();
  warmRuns.push(sample);
  allStepTotals.push(...sample.stepTotals);
  allEngineTotals.push(sample.totalMs);
  allReorderTotals.push(sample.reorderMs);
}

console.log('\n=== WARM (tras 2 calentamientos, 5 repeticiones × 9 picks = 45 llamadas) ===');
console.log(`  total 9 picks: ${fmt(warmRuns.map((w) => w.totalMs))}`);
console.log(`  motor 9 picks: ${fmt(warmRuns.map((w) => w.engineMs))}`);
console.log(`  reorder 9 picks: ${fmt(warmRuns.map((w) => w.reorderMs))}`);
console.log(`  por pick (n=45): ${fmt(allStepTotals)}`);
console.log(`  detalle corrida 5: [${warmRuns[4].stepTotals.map((x) => x.toFixed(1)).join(', ')}]`);
const avgPerPick = allStepTotals.reduce((a, b) => a + b, 0) / allStepTotals.length;
const avgEngine = warmRuns.reduce((a, b) => a + b.engineMs, 0) / warmRuns.length;
const avgReorder = warmRuns.reduce((a, b) => a + b.reorderMs, 0) / warmRuns.length;
console.log(`  media por pick: ${avgPerPick.toFixed(1)} ms · media motor/9=${avgEngine.toFixed(1)} ms · media reorder/9=${avgReorder.toFixed(1)} ms`);
