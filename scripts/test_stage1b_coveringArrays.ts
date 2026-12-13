import fs from 'node:fs';
import { runStage1BCoveringArrays } from '../src/validation/stage1bCoveringArrays';

const report = runStage1BCoveringArrays();
fs.mkdirSync('reports', { recursive: true });
fs.writeFileSync('reports/stage1b_covering_arrays.json', JSON.stringify(report, null, 2));

console.log(`Covering Arrays Stage 1B: ${report.totalDraftStatesEvaluated} drafts evaluados (${report.fullDraftsGenerated} completos + ${report.partialDraftsGenerated} parciales) en ${report.elapsedMs}ms`);
for (const d of report.dimensions) {
  console.log(`- ${d.dimension}: ${d.covered}/${d.totalPossible} (${d.coveragePct}%) · checks=${d.executedChecks} · no_cubiertos=${d.uncoveredCount}`);
  if (d.notes) console.log(`    ${d.notes}`);
  if (d.uncoveredCount > 0) console.log(`    ejemplos no cubiertos: ${d.uncoveredSamples.slice(0, 5).join(', ')}`);
}
