import { runStage1BProperties } from '../src/validation/stage1bProperties';

const res = runStage1BProperties({ seed: 20261213, randomDraftCount: 60 });
for (const c of res.checks) console.log(`✓ ${c}`);
console.log(`\nStage 1B Property-Based Suite OK: ${res.passedCount} propiedades verificadas (${res.randomDraftsChecked} drafts aleatorios válidos, ${res.pairsChecked} pares mecánicos evaluados).`);
