/**
 * T2 + T4 + T5 — Invariantes de runas de muestra baja (lowSampleRunes),
 * estados explícitos de builds en roles secundarios (DATOS / MUESTRA_BAJA / FALLBACK / SIN_BUILD_FIABLE),
 * y override opt-in de daño en extractCanonicalBasis.
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { OFFICIAL_173_CHAMPIONS } from '../src/utils/officialChampionsData';
import { ALL_ROLES, getChampionRoleProfile, getRoleViabilityAssessment } from '../src/utils/championRoles';
import { parseItemJson, parseRunes } from '../src/builds/itemCatalog';
import { getLadderBuild, isFallbackIncompatible, MIN_BUILD_GAMES, MIN_LOW_SAMPLE_BUILD_GAMES, resolveBuildSource } from '../src/builds/ladderBuilds';
import { LOW_SAMPLE_RUNE_MIN_GAMES, LOW_SAMPLE_RUNE_MIN_SHARE, recommendRunes, situationNeeds, teamProfile } from '../src/builds/draftBuildReasoner';
import { extractCanonicalBasis } from '../src/engines/causalBasis';

const ITEMS = parseItemJson('16.24.1', JSON.parse(fs.readFileSync(path.resolve('public/data/item.fallback.json'), 'utf8')));
const RUNES = parseRunes('16.24.1', JSON.parse(fs.readFileSync(path.resolve('public/data/en_US/runesReforged.json'), 'utf8')));
const ap = teamProfile(['Ornn', 'LeeSin', 'Orianna', 'Jinx', 'Lulu']);
const en = teamProfile(['Aatrox', 'Viego', 'Ahri', 'Kaisa', 'Nautilus']);

let passed = 0;
function check(name: string, fn: () => void) {
  fn();
  passed++;
  console.log(`  PASS: ${name}`);
}

// 1. T2: lowSampleRunes OFF (omitido vs false) → salida bit-idéntica
check('T2: lowSampleRunes OFF (omitido vs false) es bit-idéntico', () => {
  for (const [id, role] of [['Aatrox', 'TOP'], ['Akshan', 'SUPPORT'], ['KogMaw', 'SUPPORT'], ['Jinx', 'ADC']] as const) {
    const b = getLadderBuild(id, role);
    if (!b) continue;
    const needs = situationNeeds(id, ap, en);
    assert.deepEqual(recommendRunes(b, RUNES, needs, 4), recommendRunes(b, RUNES, needs, 4, { lowSampleRunes: false }));
  }
});

// 2. T2: lowSampleRunes ON rescata pares Causa A que cumplen n>=8 & share>=30%, SIEMPRE con aviso lowSample
check(`T2: lowSampleRunes ON exige n≥${LOW_SAMPLE_RUNE_MIN_GAMES} y share≥${LOW_SAMPLE_RUNE_MIN_SHARE * 100}% y siempre marca lowSample`, () => {
  let rescued = 0;
  for (const c of OFFICIAL_173_CHAMPIONS) {
    for (const r of ALL_ROLES) {
      const b = getLadderBuild(c.id, r);
      if (!b) continue;
      const needs = situationNeeds(c.id, ap, en);
      const off = recommendRunes(b, RUNES, needs, 4);
      const on = recommendRunes(b, RUNES, needs, 4, { lowSampleRunes: true });
      if (off.length > 0) {
        assert.deepEqual(on, off, `${c.id}@${r}: cuando off tiene opciones, on no debe cambiarlas`);
      } else if (on.length > 0) {
        rescued++;
        assert.equal(on.length, 1, 'solo devuelve la keystone más frecuente');
        const o = on[0];
        assert.equal(o.lowSample, true, `${c.id}@${r}: debe marcar lowSample=true`);
        assert.ok(o.why.some((w) => w.code === 'lowSample'), `${c.id}@${r}: must include lowSample WhyCode`);
        const topRaw = [...b.keystones].sort((a, z) => z[1] - a[1])[0];
        assert.ok(topRaw[1] >= LOW_SAMPLE_RUNE_MIN_GAMES && topRaw[1] / b.n >= LOW_SAMPLE_RUNE_MIN_SHARE);
      }
    }
  }
  console.log(`    Pares rescatados con aviso explícito (n≥8 & share≥30%): ${rescued}`);
  assert.ok(rescued >= 40, 'debe rescatar los ≥40 pares Causa A diagnosticados en T1');

  // Una keystone con cuota <30 % NO se rescata. Se prueba con una build sintética derivada de una real
  // (KogMaw@SUPPORT dejó de servir como fixture: con el refresh su keystone principal ya supera la muestra mínima de 25).
  const kog = getLadderBuild('KogMaw', 'SUPPORT')!;
  const thin = { ...kog, n: 100, keystones: [[kog.keystones[0][0], 20, 9] as (typeof kog.keystones)[number]] };
  const thinOn = recommendRunes(thin, RUNES, situationNeeds('KogMaw', ap, en), 4, { lowSampleRunes: true });
  assert.equal(thinOn.length, 0, 'keystone con cuota 20 % (<30 %) y n<25 no debe rescatarse');
  const edge = { ...thin, keystones: [[kog.keystones[0][0], 20, 9] as (typeof kog.keystones)[number]], n: 60 };
  const edgeOn = recommendRunes(edge, RUNES, situationNeeds('KogMaw', ap, en), 4, { lowSampleRunes: true });
  assert.equal(edgeOn.length, 1, 'keystone con cuota 33 % y n>=8 sí se rescata (con aviso)');
  assert.equal(edgeOn[0].lowSample, true);
});

// 3. T4: Invariantes de BuildDataState en 173×5 roles viables
check('T4: nunca un par muestra FALLBACK incompatible (letalidad en SUPPORT) y estados coinciden con umbrales', () => {
  const counts = { DATOS: 0, MUESTRA_BAJA: 0, FALLBACK: 0, SIN_BUILD_FIABLE: 0 };
  for (const c of OFFICIAL_173_CHAMPIONS) {
    const primary = getChampionRoleProfile(c.id).primaryRole;
    for (const r of ALL_ROLES) {
      if (getRoleViabilityAssessment(c.id, r, c.tags).tier === 'NON_VIABLE') continue;
      const src = resolveBuildSource(c.id, r, undefined, undefined, ITEMS);
      counts[src.state]++;
      if (src.state === 'DATOS') assert.ok(src.games >= MIN_BUILD_GAMES && !src.isFallbackToPrimary && src.build !== null);
      if (src.state === 'MUESTRA_BAJA') assert.ok(src.games >= MIN_LOW_SAMPLE_BUILD_GAMES && src.games < MIN_BUILD_GAMES && src.lowSample && src.build !== null);
      if (src.state === 'FALLBACK') {
        assert.equal(src.isFallbackToPrimary, true);
        assert.equal(src.sourceRole, primary);
        assert.equal(isFallbackIncompatible(src.build, r, primary, ITEMS), null, `${c.id}@${r}: no debe usar fallback incompatible`);
      }
      if (src.state === 'SIN_BUILD_FIABLE') {
        assert.equal(src.build, null, 'SIN_BUILD_FIABLE no debe presentar build principal como válida');
        assert.ok(src.incompatibleReason !== null);
      }
    }
  }
  console.log(`    Estados 760 pares viables: DATOS=${counts.DATOS}, MUESTRA_BAJA=${counts.MUESTRA_BAJA}, FALLBACK=${counts.FALLBACK}, SIN_BUILD_FIABLE=${counts.SIN_BUILD_FIABLE}`);
  assert.ok(counts.SIN_BUILD_FIABLE >= 1, 'debe detectar los fallbacks letalidad→SUPPORT reales');
});

// 4. T5: extractCanonicalBasis override es OFF por defecto y corrige TwistedFate@TOP cuando se activa
check('T5: extractCanonicalBasis sin override es idéntico y con ladderDamageOverride corrige etiqueta', () => {
  const defaultTf = extractCanonicalBasis('TwistedFate', 'TOP');
  assert.ok(defaultTf.includes('Daño mágico'), 'default (sin override) conserva comportamiento actual');
  const overrideTf = extractCanonicalBasis('TwistedFate', 'TOP', { ladderDamageOverride: 'PHYSICAL' });
  assert.ok(overrideTf.includes('Daño físico') && !overrideTf.includes('Daño mágico'));
});

console.log(`\ntest_low_sample_and_t4_invariants: ${passed}/${passed} checks passed.`);
