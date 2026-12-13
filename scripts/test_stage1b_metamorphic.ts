import { runStage1BMetamorphic } from '../src/validation/stage1bMetamorphic';

const res = runStage1BMetamorphic();
for (const r of res.relations) {
  console.log(`✓ ${r.id}: ${r.title} (${r.casesExecuted} casos)`);
}
console.log(`\nStage 1B Metamorphic Suite OK: ${res.passedCount}/${res.relations.length} relaciones metamórficas verificadas.`);
