import assert from 'node:assert/strict';
import fs from 'node:fs';
import { runStage1BMutationTesting } from '../src/validation/stage1bMutations';

const report = runStage1BMutationTesting();
fs.mkdirSync('reports', { recursive: true });
fs.writeFileSync('reports/stage1b_mutations.json', JSON.stringify(report, null, 2));

console.log(`Mutation Testing Stage 1B (aislamiento: ${report.isolatedWorkspaceMode}): ${report.killedCount}/${report.totalMutants} mutantes detectados (${report.mutationScorePct}%)`);
for (const o of report.outcomes) {
  const icon = o.status === 'KILLED' ? '✓ KILLED' : `✗ ${o.status}`;
  console.log(`${icon} ${o.id} [${o.elapsedMs}ms] — ${o.name}`);
  if (o.killedBy) console.log(`    causa: ${o.killedBy}`);
}

assert.equal(report.killedCount, report.totalMutants, `Sobrevivieron ${report.survivedCount} mutantes`);
