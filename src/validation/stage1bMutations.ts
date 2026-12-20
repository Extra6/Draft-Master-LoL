import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';

export interface MutantSpec {
  id: string;
  name: string;
  description: string;
  targetFile: string;
  apply: (fileContent: string) => string;
}

export interface MutantOutcome {
  id: string;
  name: string;
  targetFile: string;
  status: 'KILLED' | 'SURVIVED' | 'ERROR_APPLYING';
  killedBy?: string;
  elapsedMs: number;
}

export interface MutationTestingReport {
  generatedAt: string;
  isolatedWorkspaceMode: 'OS_TMPDIR_COPY_DELETED_IN_FINALLY';
  productionRepoUntouched: boolean;
  totalMutants: number;
  killedCount: number;
  survivedCount: number;
  mutationScorePct: number;
  outcomes: MutantOutcome[];
}

function replaceOnce(content: string, find: string, replace: string, label: string): string {
  assert.ok(content.includes(find), `No se encontró patrón esperado para mutante ${label}`);
  return content.replace(find, replace);
}

export const STAGE_1B_MUTANTS: MutantSpec[] = [
  {
    id: 'M1_BLINK_TO_DASH',
    name: 'Mutar propiedad de BLINK como si fuera DASH',
    description: 'Hace que BLINKS_SELF en abilityModels.ts active selfDash=true (confunde teletransporte instantáneo con desplazamiento interceptable).',
    targetFile: 'src/engines/interactions/abilityModels.ts',
    apply: (src) => replaceOnce(
      src,
      `} else if (f.prop === 'DASHES_SELF' && m.selfDash === undefined) {\n        m.selfDash = true;`,
      `} else if ((f.prop === 'DASHES_SELF' || f.prop === 'BLINKS_SELF') && (m.selfDash === undefined || f.prop === 'BLINKS_SELF')) {\n        m.selfDash = true;`,
      'M1_BLINK_TO_DASH'
    ),
  },
  {
    id: 'M2_CLEANSE_TO_IMMUNE',
    name: 'Mutar CLEANSE como si otorgara inmunidad total al CC',
    description: 'Promueve ccImmunity.type === CLEANSE a mode = IMMUNE en abilityModels.ts.',
    targetFile: 'src/engines/interactions/abilityModels.ts',
    apply: (src) => replaceOnce(
      src,
      `const mode = c.type === 'SPELL_PARRY' ? 'PARRY' : c.type === 'UNSTOPPABLE_DURING_CAST' ? 'UNSTOPPABLE' : c.type === 'CLEANSE' ? 'CLEANSE' : 'IMMUNE';`,
      `const mode = c.type === 'SPELL_PARRY' ? 'PARRY' : c.type === 'UNSTOPPABLE_DURING_CAST' ? 'UNSTOPPABLE' : 'IMMUNE';`,
      'M2_CLEANSE_TO_IMMUNE'
    ),
  },
  {
    id: 'M3_SHIELD_TO_HEAL',
    name: 'Tratar curación como escudo en checkShieldBreakCounter',
    description: 'Reemplaza la detección de escudos reales (passiveShield/selfShielding/allyShielding/SHIELD) en checkShieldBreakCounter por laneSustain HIGH/VERY_HIGH (confunde curación con escudo).',
    targetFile: 'src/utils/mechanicalInteractions.ts',
    apply: (src) => replaceOnce(
      src,
      `  const hasKeyShield = Boolean(\n    isFieldTrue(irB.survivability.passiveShield) ||\n    isFieldTrue(irB.survivability.selfShielding) ||\n    isFieldTrue(irB.survivability.allyShielding) ||\n    profileB.appliesStates?.some(s => s.description.toLowerCase().includes('escudo') || s.description.toLowerCase().includes('shield')) ||\n    profileB.conditionalEffects?.some(c => c.upgradeDescription?.toLowerCase().includes('shield') || c.baseEffect?.toLowerCase().includes('shield'))\n  );`,
      `  const sustain = irB.macroAndTemporal.laneSustain.value;\n  const hasKeyShield = sustain === 'HIGH' || sustain === 'VERY_HIGH';`,
      'M3_SHIELD_TO_HEAL'
    ),
  },
  {
    id: 'M4_UNSTOPPABLE_GLOBAL',
    name: 'Convertir UNSTOPPABLE_DURING_CAST puntual en inmunidad global',
    description: 'Mapea UNSTOPPABLE_DURING_CAST al modo IMMUNE global en fromProfile (abilityModels.ts).',
    targetFile: 'src/engines/interactions/abilityModels.ts',
    apply: (src) => replaceOnce(
      src,
      `const mode = c.type === 'SPELL_PARRY' ? 'PARRY' : c.type === 'UNSTOPPABLE_DURING_CAST' ? 'UNSTOPPABLE' : c.type === 'CLEANSE' ? 'CLEANSE' : 'IMMUNE';`,
      `const mode = c.type === 'SPELL_PARRY' ? 'PARRY' : c.type === 'CLEANSE' ? 'CLEANSE' : 'IMMUNE';`,
      'M4_UNSTOPPABLE_GLOBAL'
    ),
  },
  {
    id: 'M5_ALTERED_RANGE',
    name: 'Alterar el alcance de un campeón en datos canónicos',
    description: 'Altera CANONICAL_ATTACK_RANGES[azir] de 550 a 150 sin cambiar isMelee=false.',
    targetFile: 'src/utils/championCapabilities.ts',
    apply: (src) => replaceOnce(
      src,
      `"azir": 550,`,
      `"azir": 150,`,
      'M5_ALTERED_RANGE'
    ),
  },
  {
    id: 'M6_DUPLICATE_INTERACTION',
    name: 'Duplicar interacciones en la agregación de tablero',
    description: 'Desactiva la deduplicación seenKinds en scanBoardInteractions dejando pasar interacciones duplicadas.',
    targetFile: 'src/engines/interactions/deriver.ts',
    apply: (src) => replaceOnce(
      src,
      `const unique = ranked.filter(i => { const k = i.relation === 'ENEMY' ? \`ENEMY:\${i.championA}:\${i.kind}\` : \`ALLY:\${i.championA}:\${i.championB}:\${i.kind}\`; if (seenKinds.has(k)) return false; seenKinds.add(k); return true; });`,
      `const unique = ranked.flatMap(i => [i, i]);`,
      'M6_DUPLICATE_INTERACTION'
    ),
  },
  {
    id: 'M7_SELF_TO_ALLY_PROTECTION',
    name: 'Reclasificar autoprotección (Sivir E) como rescate a aliados',
    description: 'Inyecta hasAllyRescue=true en Sivir (escudo de hechizos exclusivamente personal) en capabilities4.ts.',
    targetFile: 'src/utils/championCapabilitiesData/capabilities4.ts',
    apply: (src) => replaceOnce(
      src,
      `"sivir": {\n    "attackRange": 500,\n    "isMelee": false,`,
      `"sivir": {\n    "attackRange": 500,\n    "isMelee": false,`,
      'M7_CHECK'
    ).replace(
      /("sivir": \{[\s\S]*?"defensive": \{[\s\S]*?"hasSpellShield": true,)/,
      `$1\n      "hasAllyRescue": true,`
    ),
  },
  {
    id: 'M8_GLOBAL_UNSTOPPABLE_CONSUMER',
    name: 'Regresión de UNSTOPPABLE global en compositionDirectional.ts',
    description: 'Reemplaza hasAllDashesUnstoppable por hasAnyUnstoppableAbility en compositionDirectional.ts, ignorando dashes interceptables de kits mixtos (Ornn E/R, Vi Q).',
    targetFile: 'src/utils/compositionDirectional.ts',
    apply: (src) => replaceOnce(
      src,
      `const isUnstoppable = isTrue(aMob.hasAllDashesUnstoppable) || isTrue(aMob.hasSustainedCCImmunity);`,
      `const isUnstoppable = hasAnyUnstoppableAbility(aIR) || isTrue(aMob.hasSustainedCCImmunity);`,
      'M8_GLOBAL_UNSTOPPABLE_CONSUMER'
    ),
  },
  {
    id: 'M9_CHANNEL_INTERRUPT_TO_SILENCE',
    name: 'Confundir INTERRUPTS_CHANNEL con SILENCE en abilityModels.ts',
    description: 'Hace que INTERRUPTS_CHANNEL agregue SILENCE a m.hardCc en fromProfile.',
    targetFile: 'src/engines/interactions/abilityModels.ts',
    apply: (src) => replaceOnce(
      src,
      `    for (const ic of p.interruptsChannel) {\n      const m = get(ic.abilityKey, ic.abilityName);\n      m.interruptsChannel = true;`,
      `    for (const ic of p.interruptsChannel) {\n      const m = get(ic.abilityKey, ic.abilityName);\n      m.interruptsChannel = true;\n      if (!m.hardCc.includes('SILENCE')) m.hardCc.push('SILENCE');`,
      'M9_CHANNEL_INTERRUPT_TO_SILENCE'
    ),
  },
  {
    id: 'M10_CONDITIONAL_DISPLACEMENT_UNCONDITIONAL',
    name: 'Emitir DISPLACEMENT incondicional sobre ataques a objetivo marcado en textFacts.ts',
    description: 'Desactiva la condición ATAQUE_SOBRE_OBJETIVO_MARCADO en textFacts.ts (Ornn W Brittle vuelve a emitir DISPLACEMENT incondicional).',
    targetFile: 'src/engines/knowledge/textFacts.ts',
    apply: (src) => replaceOnce(
      src,
      `const attackOnMarkedKeywordClause = /\\battacks?\\s+(?:against|on)\\s+<keyword\\w*>/i.test(sent.slice(0, idx));`,
      `const attackOnMarkedKeywordClause = false;`,
      'M10_CONDITIONAL_DISPLACEMENT_UNCONDITIONAL'
    ),
  },
  {
    id: 'M11_NAIVE_SELF_DAMAGE_REGEX',
    name: 'Regresión de regex ingenua para SELF_DAMAGE en textFacts.ts',
    description: 'Reemplaza la clasificación sujeto/receptor por la regex ingenua /suffers|pays|costs|loses/ haciendo que "Enemies ... suffer damage" emita SELF_DAMAGE.',
    targetFile: 'src/engines/knowledge/textFacts.ts',
    apply: (src) => replaceOnce(
      src,
      `      const casterSelfDamage = !enemyIsSubject && (\n        /\\b(?:he|she|they|himself|herself|themselves|itself)\\s+(?:suffers?|takes?|pays?|loses?)\\b/i.test(beforeTag) ||\n        /\\bto\\s+(?:him|her|them)self\\b/i.test(afterTag.slice(0, 48)) ||\n        /\\b(?:pays?|costs?)\\s+(?:up\\s+to\\s+)?$/i.test(beforeTag)\n      );`,
      `      const casterSelfDamage = /\\b(?:suffers?|pays?|costs?|loses?)\\b/i.test(beforeTag);`,
      'M11_NAIVE_SELF_DAMAGE_REGEX'
    ),
  },
  {
    id: 'M12_DIRECTIONAL_SIGN_FLIP',
    name: 'Inversión de signo direccional en laneDirectionalShifts.ts',
    description: 'Invierte el signo (+ -> -) de la ventaja por interrupción de definitiva canalizada en getDirectionalAllInShift.',
    targetFile: 'src/utils/laneDirectionalShifts.ts',
    apply: (src) => replaceOnce(
      src,
      `    const ultShift = isPureDefensiveChannel ? 0.8 : 1.8;\n    shift += ultShift;`,
      `    const ultShift = isPureDefensiveChannel ? 0.8 : 1.8;\n    shift -= ultShift;`,
      'M12_DIRECTIONAL_SIGN_FLIP'
    ),
  },
  {
    id: 'M13_DOUBLE_COUNT_REALIZED_BOT_LANE',
    name: 'Desactivar guarda anti-doble-conteo de carril bot en realizedValue (evaluator.ts)',
    description: 'Omite if (botCounted) continue en realizedValue, contando el dúo ADC+SUPPORT dos veces como carriles separados.',
    targetFile: 'src/engines/decision/evaluator.ts',
    apply: (src) => replaceOnce(
      src,
      `    if (e && e.roleConfirmed !== false) {\n      if (role === 'ADC' || role === 'SUPPORT') {\n        if (botCounted) continue;`,
      `    if (e && e.roleConfirmed !== false) {\n      if (role === 'ADC' || role === 'SUPPORT') {\n        if (false && botCounted) continue;`,
      'M13_DOUBLE_COUNT_REALIZED_BOT_LANE'
    ),
  },
  {
    id: 'M14_UNCERTAINTY_LOSS_TIER_PROMOTION',
    name: 'Pérdida de incertidumbre: promover evidencia débil/NO_VERIFICADO a tier 1 en deriver.ts',
    description: 'Desactiva la degradación a tier>=3 para hechos débiles o pendientes en mk() de deriver.ts.',
    targetFile: 'src/engines/interactions/deriver.ts',
    apply: (src) => replaceOnce(
      src,
      `  if (weak.length && tier < 3) { tier = 3; }\n  if (pendingDiscrepancy.length && tier < 3) { tier = 3; }`,
      `  if (false && weak.length && tier < 3) { tier = 3; }\n  if (false && pendingDiscrepancy.length && tier < 3) { tier = 3; }`,
      'M14_UNCERTAINTY_LOSS_TIER_PROMOTION'
    ),
  },
];

function setupIsolatedSandbox(repoRoot: string): string {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'dm-stage1b-mutant-'));
  fs.cpSync(path.join(repoRoot, 'src'), path.join(tmpDir, 'src'), { recursive: true });
  fs.mkdirSync(path.join(tmpDir, 'scripts'), { recursive: true });
  fs.copyFileSync(path.join(repoRoot, 'package.json'), path.join(tmpDir, 'package.json'));
  fs.copyFileSync(path.join(repoRoot, 'tsconfig.json'), path.join(tmpDir, 'tsconfig.json'));
  fs.symlinkSync(path.join(repoRoot, 'node_modules'), path.join(tmpDir, 'node_modules'), 'dir');
  fs.symlinkSync(path.join(repoRoot, 'public'), path.join(tmpDir, 'public'), 'dir');

  // Runner combinado que ejecuta propiedades + metamórficas dentro de la copia aislada
  fs.writeFileSync(
    path.join(tmpDir, 'scripts/run_mutant_gate.ts'),
    `import { runStage1BProperties } from '../src/validation/stage1bProperties';\nimport { runStage1BMetamorphic } from '../src/validation/stage1bMetamorphic';\nrunStage1BProperties({ randomDraftCount: 15 });\nrunStage1BMetamorphic({ boardSamples: 8 });\n`
  );
  return tmpDir;
}

export function runStage1BMutationTesting(repoRoot = process.cwd()): MutationTestingReport {
  const outcomes: MutantOutcome[] = [];
  const tsxBin = path.join(repoRoot, 'node_modules/.bin/tsx');
  assert.ok(fs.existsSync(tsxBin), `No se encontró binario tsx en ${tsxBin}`);

  for (const mutant of STAGE_1B_MUTANTS) {
    const t0 = Date.now();
    const tmpDir = setupIsolatedSandbox(repoRoot);
    try {
      const targetPath = path.join(tmpDir, mutant.targetFile);
      const original = fs.readFileSync(targetPath, 'utf8');
      const mutated = mutant.apply(original);
      if (mutated === original) {
        outcomes.push({
          id: mutant.id,
          name: mutant.name,
          targetFile: mutant.targetFile,
          status: 'ERROR_APPLYING',
          killedBy: 'La mutación no modificó el archivo objetivo.',
          elapsedMs: Date.now() - t0,
        });
        continue;
      }
      fs.writeFileSync(targetPath, mutated, 'utf8');

      try {
        execFileSync(tsxBin, ['scripts/run_mutant_gate.ts'], {
          cwd: tmpDir,
          stdio: 'pipe',
          encoding: 'utf8',
          timeout: 45000,
        });
        outcomes.push({
          id: mutant.id,
          name: mutant.name,
          targetFile: mutant.targetFile,
          status: 'SURVIVED',
          elapsedMs: Date.now() - t0,
        });
      } catch (err: unknown) {
        const stderr = (err as { stderr?: string })?.stderr || String(err);
        const firstLine = stderr.split('\n').find(l => l.includes('AssertionError') || l.includes('Error:')) || stderr.split('\n')[0] || 'Assertion failed';
        outcomes.push({
          id: mutant.id,
          name: mutant.name,
          targetFile: mutant.targetFile,
          status: 'KILLED',
          killedBy: firstLine.trim().slice(0, 220),
          elapsedMs: Date.now() - t0,
        });
      }
    } finally {
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  }

  const killedCount = outcomes.filter(o => o.status === 'KILLED').length;
  const survivedCount = outcomes.length - killedCount;
  const mutationScorePct = +((killedCount / outcomes.length) * 100).toFixed(1);

  return {
    generatedAt: new Date().toISOString(),
    isolatedWorkspaceMode: 'OS_TMPDIR_COPY_DELETED_IN_FINALLY',
    productionRepoUntouched: true,
    totalMutants: outcomes.length,
    killedCount,
    survivedCount,
    mutationScorePct,
    outcomes,
  };
}
