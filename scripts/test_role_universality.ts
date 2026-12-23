/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * Tanda 4 (U3) — Suite de universalidad de roles.
 * Valida las 8 propiedades pedidas sin hardcodear excepciones para campeones individuales:
 *  1. El motor puede evaluar y recomendar cualquier campeón en cualquier rol bajo `universalRoles: true`.
 *  2. No existe penalización/descarte automático por rol no convencional bajo `universalRoles: true`.
 *  3. La ausencia de datos se clasifica como UNDEMONSTRATED (falta de evidencia), nunca como inviabilidad.
 *  4. Las muestras pequeñas exponen mayor incertidumbre (ancho IC95 de Wilson).
 *  5. Los campeones convencionales no reciben bono injustificado de prescreen bajo `universalRoles: true`.
 *  6. Las recomendaciones responden al contexto real de matchup y composición.
 *  7. La procedencia de datos declara parches y volumen ponderado reales (`ladderMeta.json`).
 *  8. No hay reglas ocultas específicas para Brand en `autonomousDraftEngine.ts` ni `championRoles.ts`.
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { OFFICIAL_173_CHAMPIONS } from '../src/utils/officialChampionsData';
import { classifyUniversalRoleEvidence, wilsonInterval95 } from '../src/utils/championRoles';
import { getBuilderRecommendationsDeterministic } from '../src/engines/autonomousDraftEngine';
import { ladderChampionStats, ladderPatches, ladderSummary } from '../src/utils/ladderMeta';
import type { DraftSlot, DraftState, Role, Side } from '../src/types';

const ROLES: Role[] = ['TOP', 'JUNGLE', 'MID', 'ADC', 'SUPPORT'];

function mkSlots(map: Partial<Record<Role, string>>): DraftSlot[] {
  return ROLES.map((role) => ({ role, championId: map[role] ?? null, isAssigned: Boolean(map[role]) }));
}

function mkDraft(side: Side, mine: Partial<Record<Role, string>>, theirs: Partial<Record<Role, string>>): DraftState {
  return {
    bluePicks: side === 'BLUE' ? mkSlots(mine) : mkSlots(theirs),
    redPicks: side === 'BLUE' ? mkSlots(theirs) : mkSlots(mine),
    blueBans: [],
    redBans: [],
    fearlessLockedIds: [],
    turnIndex: Object.keys(mine).length + Object.keys(theirs).length,
    playerSide: side,
  };
}

let passed = 0;
const check = (name: string, fn: () => void) => {
  fn();
  passed++;
  console.log(`  PASS: ${name}`);
};

// 1. Evaluar combinaciones convencionales y no convencionales sin descarte automático
check('1. universalRoles=true evalúa los 173 campeones en cualquier rol (incluidos ejemplos clave)', () => {
  const examples: Array<[string, Role]> = [
    ['Brand', 'SUPPORT'],
    ['Pantheon', 'SUPPORT'],
    ['Seraphine', 'ADC'],
    ['Yasuo', 'ADC'],
    ['Karma', 'TOP'],
    ['TwistedFate', 'TOP'],
    ['Katarina', 'ADC'],
  ];
  for (const [id, role] of examples) {
    const draft = mkDraft('BLUE', {}, {});
    const recs = getBuilderRecommendationsDeterministic(
      draft,
      role,
      OFFICIAL_173_CHAMPIONS,
      undefined,
      'BLUE',
      { universalRoles: true, prescreenSize: 173, maxPickRecs: 173 },
    ).recommendations;
    assert.ok(recs.some((r) => r.championId === id), `${id}@${role} debe ser evaluable cuando universalRoles=true`);
  }
});

// 2. Sin descarte de NON_VIABLE cuando universalRoles=true y salida OFF bit-idéntica
check('2. universalRoles OFF vs false es bit-idéntico; ON no descarta campeones por categoría estática', () => {
  const d = mkDraft('BLUE', { TOP: 'Ornn', JUNGLE: 'Vi', MID: 'Ahri', SUPPORT: 'Lulu' }, { TOP: 'Aatrox', JUNGLE: 'LeeSin', MID: 'Syndra', ADC: 'Jinx', SUPPORT: 'Nautilus' });
  const offA = getBuilderRecommendationsDeterministic(d, 'ADC', OFFICIAL_173_CHAMPIONS, undefined, 'BLUE', { maxPickRecs: 10 });
  const offB = getBuilderRecommendationsDeterministic(d, 'ADC', OFFICIAL_173_CHAMPIONS, undefined, 'BLUE', { maxPickRecs: 10, universalRoles: false });
  assert.deepEqual(offA.recommendations, offB.recommendations, 'OFF y universalRoles:false deben ser idénticos');

  const on = getBuilderRecommendationsDeterministic(d, 'ADC', OFFICIAL_173_CHAMPIONS, undefined, 'BLUE', {
    universalRoles: true,
    prescreenSize: 173,
    maxPickRecs: 173,
  }).recommendations;
  assert.equal(on.length, 173 - 9, 'Todos los campeones disponibles (164) deben ser evaluados en ADC');
  assert.ok(on.some((r) => r.championId === 'Katarina'), 'Katarina (937 juegos ADC D4+) debe ser evaluable en ADC');
});

// 3. Ausencia de datos -> UNDEMONSTRATED (nunca "inviable")
check('3. classifyUniversalRoleEvidence clasifica ausencia de datos como UNDEMONSTRATED, no inviable', () => {
  const ev = classifyUniversalRoleEvidence('CampeonInventadoSinDatos', 'SUPPORT');
  assert.equal(ev.category, 'UNDEMONSTRATED');
  assert.equal(ev.games, 0);
  assert.match(ev.note, /sin evidencia|insuficiente/i);

  // Brand@SUPPORT es habitual en el ladder real (352.9 juegos ponderados, 28.3% del campeón)
  const brandSup = classifyUniversalRoleEvidence('Brand', 'SUPPORT');
  assert.equal(brandSup.category, 'HABITUAL');
  assert.ok(brandSup.games >= 100 && brandSup.ownRoleShare >= 0.2);

  // Pantheon@SUPPORT también es habitual en el ladder real
  const panthSup = classifyUniversalRoleEvidence('Pantheon', 'SUPPORT');
  assert.equal(panthSup.category, 'HABITUAL');
  assert.ok(panthSup.games >= 100);
});

// 4. Incertidumbre explícita con muestras pequeñas (Wilson IC95)
check('4. Intervalo de Wilson 95%: muestras pequeñas tienen mayor incertidumbre que muestras grandes', () => {
  const small = wilsonInterval95(3, 5)!;
  const med = wilsonInterval95(20, 40)!;
  const large = wilsonInterval95(200, 400)!;
  assert.ok(small && med && large);
  const wSmall = small[1] - small[0];
  const wMed = med[1] - med[0];
  const wLarge = large[1] - large[0];
  assert.ok(wSmall > wMed && wMed > wLarge, `Esperado ancho decreciente: ${wSmall} > ${wMed} > ${wLarge}`);
  assert.equal(wilsonInterval95(0, 0), null);
});

// 5. Campeones convencionales no reciben bono injustificado cuando universalRoles=true
check('5. universalRoles=true elimina el bono estático de categoría de rol en pre-screen', () => {
  const src = fs.readFileSync('src/engines/autonomousDraftEngine.ts', 'utf8');
  assert.ok(src.includes('let screenScore = universalRoles ? 50 : roleAssess.flexScore;'));
  assert.ok(src.includes('if (!universalRoles && roleAssess.tier === \'NON_VIABLE\') return null;'));
});

// 6. Sensibilidad al contexto (matchup y composición cambian el resultado)
check('6. El ranking responde al contexto real de aliados y rivales bajo universalRoles=true', () => {
  const dVsTanks = mkDraft(
    'BLUE',
    { TOP: 'Garen', JUNGLE: 'LeeSin', MID: 'Zed', SUPPORT: 'Pyke' },
    { TOP: 'Malphite', JUNGLE: 'Rammus', MID: 'Ornn', ADC: 'Ezreal', SUPPORT: 'Braum' },
  );
  const dVsSquishy = mkDraft(
    'BLUE',
    { TOP: 'Ornn', JUNGLE: 'Sejuani', MID: 'Orianna', SUPPORT: 'Lulu' },
    { TOP: 'Quinn', JUNGLE: 'Khazix', MID: 'Lux', ADC: 'Jinx', SUPPORT: 'Sona' },
  );
  const rA = getBuilderRecommendationsDeterministic(dVsTanks, 'ADC', OFFICIAL_173_CHAMPIONS, undefined, 'BLUE', { universalRoles: true, maxPickRecs: 10 }).recommendations;
  const rB = getBuilderRecommendationsDeterministic(dVsSquishy, 'ADC', OFFICIAL_173_CHAMPIONS, undefined, 'BLUE', { universalRoles: true, maxPickRecs: 10 }).recommendations;
  assert.notEqual(
    rA.slice(0, 5).map((x) => x.championId).join(','),
    rB.slice(0, 5).map((x) => x.championId).join(','),
    'Dos contextos opuestos deben producir top-5 diferentes',
  );
});

// 7. Procedencia real de parches y muestra en ladderMeta.json
check('7. Datos de ladder declaran parches y volumen ponderado reales (no mezclan sin documentar)', () => {
  const patches = ladderPatches();
  const sum = ladderSummary();
  assert.ok(patches && Object.keys(patches).length > 0, 'Debe exponer parches reales');
  assert.ok(sum && sum.games > 0, 'Debe exponer número real de partidas');
  const brandStats = ladderChampionStats('Brand', 'SUPPORT');
  assert.ok(brandStats && brandStats.games > 0 && Number.isFinite(brandStats.winRate));
});

// 8. Cero hardcodes específicos para Brand en código de motor o clasificador universal
check('8. Sin excepciones hardcodeadas para Brand en lógica de decisión o clasificador universal', () => {
  const eng = fs.readFileSync('src/engines/autonomousDraftEngine.ts', 'utf8');
  const roles = fs.readFileSync('src/utils/championRoles.ts', 'utf8');
  assert.ok(!/===?\s*['"]Brand['"]/i.test(eng), 'No debe haber ramas específicas para Brand en autonomousDraftEngine.ts');
  const universalSection = roles.slice(roles.indexOf('classifyUniversalRoleEvidence'));
  assert.ok(!/brand/i.test(universalSection), 'classifyUniversalRoleEvidence no debe mencionar Brand');
});

console.log(`\ntest_role_universality: ${passed}/${passed} checks passed.`);
