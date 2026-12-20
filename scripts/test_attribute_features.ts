/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * Pruebas unitarias de src/research/attributeFeatures.ts (E2).
 * Verifica presupuesto de features, simetría exacta, drafts parciales,
 * IDs desconocidos/nulos, determinismo, finitud y signos causales esperados.
 */

import assert from 'node:assert/strict';
import {
  ATTRIBUTE_FEATURE_METADATA,
  ATTRIBUTE_FEATURE_NAMES,
  draftKeysAttributeFeatures,
  teamAttributeFeatures,
  teamAttributeFeaturesWithDetails,
  teamAttributeVector,
  type ResearchSlotInput,
} from '../src/research/attributeFeatures';
import { getCanonicalChampionIR, type CanonicalChampionIR } from '../src/engines/canonical';

function featureMap(res: { names: string[]; values: number[] }): Map<string, number> {
  assert.equal(res.names.length, res.values.length, 'names y values deben tener igual longitud');
  const m = new Map<string, number>();
  for (let i = 0; i < res.names.length; i++) {
    m.set(res.names[i], res.values[i]);
  }
  return m;
}

function assertAllFinite(values: number[], label: string): void {
  for (let i = 0; i < values.length; i++) {
    assert.ok(Number.isFinite(values[i]), `${label}: valor no finito en índice ${i}`);
  }
}

function run(): void {
  let passed = 0;
  const check = (name: string, fn: () => void) => {
    fn();
    passed++;
    console.log(`  PASS: ${name}`);
  };

  const blueStandard: ResearchSlotInput[] = [
    { championId: 'Malphite', role: 'TOP' },
    { championId: 'Sejuani', role: 'JUNGLE' },
    { championId: 'Orianna', role: 'MID' },
    { championId: 'Jinx', role: 'ADC' },
    { championId: 'Lulu', role: 'SUPPORT' },
  ];

  const redSquishyNoPeel: ResearchSlotInput[] = [
    { championId: 'Quinn', role: 'TOP' },
    { championId: 'Khazix', role: 'JUNGLE' },
    { championId: 'Lux', role: 'MID' },
    { championId: 'Ezreal', role: 'ADC' },
    { championId: 'Xerath', role: 'SUPPORT' },
  ];

  check('Presupuesto exacto: 20 features (14 H1 + 6 H3) sin duplicados ni pares', () => {
    assert.equal(ATTRIBUTE_FEATURE_NAMES.length, 20);
    assert.equal(ATTRIBUTE_FEATURE_METADATA.length, 20);
    assert.equal(new Set(ATTRIBUTE_FEATURE_NAMES).size, 20);
    const h1 = ATTRIBUTE_FEATURE_METADATA.filter(m => m.hypothesis === 'H1');
    const h3 = ATTRIBUTE_FEATURE_METADATA.filter(m => m.hypothesis === 'H3');
    assert.equal(h1.length, 14);
    assert.equal(h3.length, 6);
    for (const n of ATTRIBUTE_FEATURE_NAMES) {
      assert.ok(!n.includes('pair') && !n.includes('duration'), `Feature prohibida: ${n}`);
    }
  });

  check('Simetría antisimétrica exacta: f(B, R) = -f(R, B)', () => {
    const ab = teamAttributeFeatures(blueStandard, redSquishyNoPeel);
    const ba = teamAttributeFeatures(redSquishyNoPeel, blueStandard);
    assert.deepEqual(ab.names, ba.names);
    assertAllFinite(ab.values, 'ab');
    assertAllFinite(ba.values, 'ba');
    for (let i = 0; i < ab.values.length; i++) {
      assert.ok(
        Math.abs(ab.values[i] + ba.values[i]) < 1e-12,
        `Asimetría en ${ab.names[i]}: ${ab.values[i]} vs ${ba.values[i]}`
      );
    }
  });

  check('Identidad exacta en espejo: f(B, B) = 0', () => {
    const res = teamAttributeFeatures(blueStandard, blueStandard);
    for (let i = 0; i < res.values.length; i++) {
      assert.equal(res.values[i], 0, `Esperado 0 en ${res.names[i]}, obtenido ${res.values[i]}`);
    }
  });

  check('Determinismo bit a bit en llamadas repetidas', () => {
    const r1 = teamAttributeFeatures(blueStandard, redSquishyNoPeel);
    const r2 = teamAttributeFeatures(blueStandard, redSquishyNoPeel);
    assert.deepEqual(r1, r2);
  });

  check('Drafts parciales, vacíos y claves string "Champion|ROLE"', () => {
    const empty = teamAttributeFeatures([], []);
    assert.equal(empty.values.length, 20);
    assertAllFinite(empty.values, 'empty');
    assert.ok(empty.values.every(v => v === 0));

    const partial = teamAttributeFeatures(
      [{ championId: 'Malphite', role: 'TOP' }, null, undefined],
      ['Jinx|ADC']
    );
    assert.equal(partial.values.length, 20);
    assertAllFinite(partial.values, 'partial');

    const partialSwap = teamAttributeFeatures(
      ['Jinx|ADC'],
      [{ championId: 'Malphite', role: 'TOP' }, null, undefined]
    );
    for (let i = 0; i < 20; i++) {
      assert.ok(Math.abs(partial.values[i] + partialSwap.values[i]) < 1e-12);
    }

    const fromKeys = draftKeysAttributeFeatures([
      'Malphite|TOP',
      'Sejuani|JUNGLE',
      'Orianna|MID',
      'Jinx|ADC',
      'Lulu|SUPPORT',
      'Quinn|TOP',
      'Khazix|JUNGLE',
      'Lux|MID',
      'Ezreal|ADC',
      'Xerath|SUPPORT',
    ]);
    assert.deepEqual(fromKeys, teamAttributeFeatures(blueStandard, redSquishyNoPeel));
  });

  check('IDs desconocidos o faltantes degradan sin lanzar ni generar NaN', () => {
    const unknownOnly = teamAttributeVector([
      { championId: 'DefinitelyNotAChampion12345', role: 'TOP' },
      { championId: '', role: 'MID' },
      { championId: null, role: 'ADC' },
    ]);
    assert.equal(unknownOnly.resolvedCount, 0);
    assert.equal(unknownOnly.missingCount, 1);
    for (const [k, v] of Object.entries(unknownOnly)) {
      assert.ok(Number.isFinite(v), `Campo no finito en unknownOnly.${k}`);
    }

    const mixed = teamAttributeFeatures(
      [{ championId: 'DefinitelyNotAChampion12345', role: 'TOP' }, 'Malphite|TOP'],
      ['Lux|MID', 'MissingChampXYZ|SUPPORT']
    );
    assertAllFinite(mixed.values, 'mixed');
  });

  check('Soporta mapa canonicalById explícito (Map y Record)', () => {
    const overrideMap = new Map<string, CanonicalChampionIR>([
      ['Malphite', getCanonicalChampionIR('Malphite')],
      ['Lulu', getCanonicalChampionIR('Lulu')],
    ]);
    const overrideObj: Record<string, CanonicalChampionIR> = {
      Malphite: getCanonicalChampionIR('Malphite'),
      Lulu: getCanonicalChampionIR('Lulu'),
    };
    const rMap = teamAttributeFeatures(['Malphite|TOP'], ['Lulu|SUPPORT'], overrideMap);
    const rObj = teamAttributeFeatures(['Malphite|TOP'], ['Lulu|SUPPORT'], overrideObj);
    assert.deepEqual(rMap, rObj);
  });

  check('Verificación causal: iniciación dura y frontline frente a composición sin peel', () => {
    const details = teamAttributeFeaturesWithDetails(blueStandard, redSquishyNoPeel);
    const fm = featureMap(details);
    assert.ok(details.blue.hardEngage > details.red.hardEngage, 'blue debe tener más hard engage');
    assert.ok(details.blue.frontlineTank > details.red.frontlineTank, 'blue debe tener más frontline');
    assert.ok(details.blue.allyRescue >= details.red.allyRescue, 'Lulu debe aportar rescate aliado');
    assert.ok(fm.get('attr_diff_hard_engage')! > 0);
    assert.ok(fm.get('int_engage_vs_unpeeled')! > 0);
  });

  check('Verificación causal: anti-tanque y daño mixto contra triple tanque', () => {
    const antiTankTeam: ResearchSlotInput[] = [
      'Vayne|TOP',
      'Lillia|JUNGLE',
      'Azir|MID',
      'KogMaw|ADC',
      'Lulu|SUPPORT',
    ];
    const tripleTankTeam: ResearchSlotInput[] = [
      'Ornn|TOP',
      'Sejuani|JUNGLE',
      'Galio|MID',
      'Ezreal|ADC',
      'Leona|SUPPORT',
    ];
    const fm = featureMap(teamAttributeFeatures(antiTankTeam, tripleTankTeam));
    assert.ok(
      fm.get('attr_diff_anti_tank_threat')! > 0,
      `Esperado anti-tanque > 0, obtenido ${fm.get('attr_diff_anti_tank_threat')}`
    );
    assert.ok(
      fm.get('int_anti_tank_vs_frontline')! > 0,
      `Esperado int_anti_tank_vs_frontline > 0, obtenido ${fm.get('int_anti_tank_vs_frontline')}`
    );
  });

  check('Verificación causal: poke supera a equipo sin poke, bajo sustain y sin iniciación', () => {
    const pokeTeam: ResearchSlotInput[] = [
      'Jayce|TOP',
      'Nidalee|JUNGLE',
      'Xerath|MID',
      'Ezreal|ADC',
      'Lux|SUPPORT',
    ];
    const lowSustainLowEngage: ResearchSlotInput[] = [
      'Quinn|TOP',
      'MasterYi|JUNGLE',
      'Veigar|MID',
      'Jinx|ADC',
      'Brand|SUPPORT',
    ];
    const details = teamAttributeFeaturesWithDetails(pokeTeam, lowSustainLowEngage);
    const fm = featureMap(details);
    assert.ok(fm.get('attr_diff_poke')! > 0, 'pokeTeam debe tener mayor poke');
    assert.ok(
      fm.get('int_poke_vs_low_sustain_engage')! > 0,
      `Esperado int_poke_vs_low_sustain_engage > 0, obtenido ${fm.get('int_poke_vs_low_sustain_engage')} (blue=${JSON.stringify({ poke: details.blue.poke, sustain: details.blue.sustainNorm, engage: details.blue.hardEngage })}, red=${JSON.stringify({ poke: details.red.poke, sustain: details.red.sustainNorm, engage: details.red.hardEngage })})`
    );
  });

  check('Verificación causal: balance AD/AP discrimina contra composición full AD frente a tanques', () => {
    const fullAd: ResearchSlotInput[] = [
      'Riven|TOP',
      'Graves|JUNGLE',
      'Zed|MID',
      'Caitlyn|ADC',
      'Pyke|SUPPORT',
    ];
    const balanced: ResearchSlotInput[] = [
      'Ornn|TOP',
      'Viego|JUNGLE',
      'Orianna|MID',
      'Jinx|ADC',
      'Lulu|SUPPORT',
    ];
    const vb = teamAttributeVector(balanced);
    const va = teamAttributeVector(fullAd);
    assert.ok(
      vb.mixedDamageBalance > va.mixedDamageBalance,
      `Balance AD/AP (${vb.mixedDamageBalance}) debe superar a full AD (${va.mixedDamageBalance})`
    );
    assert.ok(va.physicalShare > vb.physicalShare, 'full AD debe tener mayor physicalShare');
  });

  check('Rangos finitos y acotados en atributos normalizados', () => {
    const v = teamAttributeVector(blueStandard);
    assert.ok(v.physicalShare >= 0 && v.physicalShare <= 1);
    assert.ok(v.magicShare >= 0 && v.magicShare <= 1);
    assert.ok(v.mixedDamageBalance >= 0 && v.mixedDamageBalance <= 1);
    assert.ok(v.sustainNorm >= 0 && v.sustainNorm <= 1);
    assert.ok(v.effectiveRange >= 0 && v.effectiveRange <= 4);
    assert.ok(v.waveclear >= 0 && v.waveclear <= 4);
    assert.ok(v.poke >= 0 && v.poke <= 4);
    assert.ok(v.scalingLateMinusEarly >= -4 && v.scalingLateMinusEarly <= 4);
  });

  console.log(`\ntest_attribute_features: ${passed}/${passed} checks passed.`);
}

run();
