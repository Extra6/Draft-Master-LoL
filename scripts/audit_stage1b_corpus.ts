import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import { runChampionCoverageAudit } from '../src/validation/championCoverageAudit';

const report = runChampionCoverageAudit(process.cwd());

assert.equal(report.totalChampions, 173, `Expected 173 champions, got ${report.totalChampions}`);
assert.equal(report.totalAbilitySlots, 865, `Expected 865 ability slots, got ${report.totalAbilitySlots}`);

fs.mkdirSync(path.join(process.cwd(), 'reports'), { recursive: true });
fs.writeFileSync(
  path.join(process.cwd(), 'reports/stage1b_champion_coverage_audit.json'),
  JSON.stringify(report, null, 2)
);

const lines: string[] = [
  '# Stage 1B — Auditoría Universal de Cobertura (173 Campeones / 865 Habilidades)',
  '',
  `- **Fecha:** ${report.generatedAt}`,
  `- **Data Dragon:** ${report.ddragonVersion}`,
  `- **Campeones auditados (registro verificable):** ${report.totalChampions} / 173`,
  `- **Habilidades auditadas (P/Q/W/E/R):** ${report.totalAbilitySlots} / 865`,
  `- **1. Campeones 100% verificados sin lagunas ni conflictos:** ${report.completelyVerifiedChampions.length}`,
  `- **2. Campeones pendientes o parciales:** ${report.partialOrPendingChampions.length}`,
  `- **3. Habilidades con discrepancias registradas:** ${report.abilitiesWithDiscrepancies.length}`,
  `- **4. Contradicciones entre fuentes detectadas:** ${report.crossSourceContradictions.length}`,
  `- **5. Errores reales detectados y corregidos en Etapa 1B:** ${report.errorsFixedInStage1B.length}`,
  '',
  '## Totales por estado de clasificación',
  '',
  `- **Campos de campeón (12 categorías × 173 = 2076):** ${JSON.stringify(report.championFieldStatusTotals)}`,
  `- **Slots de habilidad (5 slots × 173 = 865):** ${JSON.stringify(report.abilitySlotStatusTotals)}`,
  '',
  '## Campos con evidencia insuficiente o parcial en el corpus',
  '',
  ...Object.entries(report.fieldsWithInsufficientEvidenceSummary)
    .sort((a, b) => b[1] - a[1])
    .map(([k, v]) => `- \`${k}\`: ${v} / ${report.totalChampions} campeones`),
  '',
  '## Errores detectados y corregidos en Etapa 1B',
  '',
  ...report.errorsFixedInStage1B.map(e => `- **${e.target}** (${e.category}): ${e.description}`),
  '',
  '## Contradicciones abiertas entre fuentes (top 60 de ' + report.crossSourceContradictions.length + ')',
  '',
  ...report.crossSourceContradictions.slice(0, 60).map(c => `- **${c.championId}** [${c.field}]: ${c.detail}`),
];

fs.writeFileSync(
  path.join(process.cwd(), 'reports/stage1b_champion_coverage_audit.md'),
  lines.join('\n')
);

console.log(`Auditado: ${report.totalChampions} campeones, ${report.totalAbilitySlots} slots.`);
console.log(`Completos sin lagunas: ${report.completelyVerifiedChampions.length} | Parciales/Pendientes: ${report.partialOrPendingChampions.length}`);
console.log(`Campos de campeón:`, report.championFieldStatusTotals);
console.log(`Slots de habilidad:`, report.abilitySlotStatusTotals);
console.log(`Habilidades con discrepancias: ${report.abilitiesWithDiscrepancies.length}`);
console.log(`Contradicciones cruzadas: ${report.crossSourceContradictions.length}`);
console.log(`Errores corregidos Etapa 1B: ${report.errorsFixedInStage1B.length}`);
