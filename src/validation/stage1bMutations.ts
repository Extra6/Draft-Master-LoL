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
    description: 'Reemplaza la detección de escudos reales (hasPassiveShield/SHIELD) en checkShieldBreakCounter por laneSustain HIGH/VERY_HIGH (confunde curación con escudo).',
    targetFile: 'src/utils/mechanicalInteractions.ts',
    apply: (src) => replaceOnce(
      src,
      `  const hasKeyShield = Boolean(\n    capsB?.defensive?.hasPassiveShield ||\n    profileB.appliesStates?.some(s => s.description.toLowerCase().includes('escudo') || s.description.toLowerCase().includes('shield')) ||\n    profileB.conditionalEffects?.some(c => c.upgradeDescription?.toLowerCase().includes('shield') || c.baseEffect?.toLowerCase().includes('shield'))\n  );`,
      `  const sustain = getChampionLaneProfile(champB.id)?.laneSustain;\n  const hasKeyShield = sustain === 'HIGH' || sustain === 'VERY_HIGH';`,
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
