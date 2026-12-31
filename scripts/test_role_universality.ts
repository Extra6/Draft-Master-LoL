/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * Tanda 4 / 4B — Suite de universalidad de roles.
 * Valida propiedades estructurales y empíricas sin hardcodear excepciones por campeón:
 *  1. Todos los casos representativos (173 campeones × cualquier rol) son evaluables bajo `universalRoles: true`.
 *  2. `universalRoles` OFF vs false es bit-idéntico; ON desactiva descarte `NON_VIABLE` y costo fijo `ROLE_COST`.
 *  3. `findCounterpicksDeterministic` con `universalRoles: true` evita descartes `NON_VIABLE`/`RARE`/sin datos y penalización `FRINGE`.
 *  4. `classifyUniversalRoleEvidence` devuelve winrate real + IC95 de Wilson + `confidenceTier` + procedencia real de parches.
 *  5. Ausencia de datos -> `UNDEMONSTRATED` + `confidenceTier: 'NONE'` (nunca inviable); evidencia negativa -> `NEGATIVE_EVIDENCE` (advertencia, no veto).
 *  6. `ladderOwnRoleHabituality` separa habitualidad propia del volumen global de pick del rol (`FRINGE`).
 *  7. Incertidumbre explícita: el ancho del IC95 de Wilson decrece al crecer la muestra.
 *  8. El pre-screen elimina bonos estáticos de rol bajo `universalRoles: true`, pero el ranking sigue respondiendo al contexto real.
 *  9. `extractDamageIdentityComparison` distingue daño intrínseco del kit vs daño dominante de build sin sobrescribir la identidad del kit.
 * 10. Cero reglas hardcodeadas para Brand en motor, clasificador universal, habitualidad o comparador de daño.
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { OFFICIAL_173_CHAMPIONS } from '../src/utils/officialChampionsData';
import { classifyUniversalRoleEvidence, wilsonInterval95 } from '../src/utils/championRoles';
import { findCounterpicksDeterministic, getBuilderRecommendationsDeterministic } from '../src/engines/autonomousDraftEngine';
import { evaluateCompositionValue } from '../src/utils/compositionValueEngine';
import { extractDamageIdentityComparison } from '../src/engines/causalBasis';
import { ladderChampionStats, ladderOwnRoleHabituality, ladderPatches, ladderSummary } from '../src/utils/ladderMeta';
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

// 1. Todos los casos representativos (incluidos los 7 supports FRINGE y los ADC bloqueados) son evaluables
check('1. universalRoles=true evalúa todos los casos representativos sin descarte automático', () => {
  const examples: Array<[string, Role]> = [
    ['Brand', 'SUPPORT'],
    ['Morgana', 'SUPPORT'],
    ['Lux', 'SUPPORT'],
    ['Velkoz', 'SUPPORT'],
    ['Swain', 'SUPPORT'],
    ['Zyra', 'SUPPORT'],
    ['Xerath', 'SUPPORT'],
    ['Annie', 'SUPPORT'],
    ['Pantheon', 'TOP'],
    ['Pantheon', 'MID'],
    ['Pantheon', 'SUPPORT'],
    ['Sion', 'JUNGLE'],
    ['Qiyana', 'MID'],
    ['TwistedFate', 'ADC'],
    ['TwistedFate', 'TOP'],
    ['Katarina', 'ADC'],
    ['Yone', 'ADC'],
    ['Riven', 'ADC'],
    ['Ekko', 'ADC'],
    ['Olaf', 'ADC'],
    ['Irelia', 'ADC'],
    ['Seraphine', 'ADC'],
    ['Yasuo', 'ADC'],
    ['Karma', 'TOP'],
  ];
  const cache = new Map<Role, Set<string>>();
  for (const [, role] of examples) {
    if (!cache.has(role)) {
      const draft = mkDraft('BLUE', {}, {});
      const recs = getBuilderRecommendationsDeterministic(
        draft,
        role,
        OFFICIAL_173_CHAMPIONS,
        undefined,
        'BLUE',
        { universalRoles: true, prescreenSize: 173, maxPickRecs: 173 },
      ).recommendations;
      cache.set(role, new Set(recs.map((r) => r.championId)));
    }
  }
  for (const [id, role] of examples) {
    assert.ok(cache.get(role)!.has(id), `${id}@${role} debe ser evaluable cuando universalRoles=true`);
  }
});

// 2. OFF vs false bit-idéntico; ON evalúa 164/164 disponibles y disableRoleCost neutraliza ROLE_COST
check('2. universalRoles OFF vs false bit-idéntico; ON elimina descarte NON_VIABLE y ROLE_COST fijo', () => {
  const d = mkDraft(
    'BLUE',
    { TOP: 'Ornn', JUNGLE: 'Vi', MID: 'Ahri', SUPPORT: 'Lulu' },
    { TOP: 'Aatrox', JUNGLE: 'LeeSin', MID: 'Syndra', ADC: 'Jinx', SUPPORT: 'Nautilus' },
  );
  const offA = getBuilderRecommendationsDeterministic(d, 'ADC', OFFICIAL_173_CHAMPIONS, undefined, 'BLUE', { maxPickRecs: 10 });
  const offB = getBuilderRecommendationsDeterministic(d, 'ADC', OFFICIAL_173_CHAMPIONS, undefined, 'BLUE', { maxPickRecs: 10, universalRoles: false });
  assert.deepEqual(offA.recommendations, offB.recommendations, 'OFF y universalRoles:false deben ser idénticos');

  const on = getBuilderRecommendationsDeterministic(d, 'ADC', OFFICIAL_173_CHAMPIONS, undefined, 'BLUE', {
    universalRoles: true,
    prescreenSize: 173,
    maxPickRecs: 173,
  }).recommendations;
  assert.equal(on.length, 173 - 9, 'Todos los campeones disponibles (164) deben ser evaluados en ADC');
  assert.ok(on.some((r) => r.championId === 'Katarina'), 'Katarina (937.1 partidas ADC D4+) debe ser evaluable en ADC');

  // Verificar disableRoleCost en composición 5v5 con Katarina@ADC (tier NON_VIABLE estático)
  const allyTeam = [
    { championId: 'Ornn', role: 'TOP' as Role },
    { championId: 'Vi', role: 'JUNGLE' as Role },
    { championId: 'Ahri', role: 'MID' as Role },
    { championId: 'Katarina', role: 'ADC' as Role },
    { championId: 'Lulu', role: 'SUPPORT' as Role },
  ];
  const enemyTeam = [
    { championId: 'Aatrox', role: 'TOP' as Role },
    { championId: 'LeeSin', role: 'JUNGLE' as Role },
    { championId: 'Syndra', role: 'MID' as Role },
    { championId: 'Jinx', role: 'ADC' as Role },
    { championId: 'Nautilus', role: 'SUPPORT' as Role },
  ];
  const withCost = evaluateCompositionValue({ allyTeam, enemyTeam, allySide: 'BLUE' });
  const withoutCost = evaluateCompositionValue({ allyTeam, enemyTeam, allySide: 'BLUE', disableRoleCost: true });
  assert.ok(
    withoutCost.compositionValue > withCost.compositionValue,
    `disableRoleCost=true debe remover el castigo fijo de ROLE_COST (${withoutCost.compositionValue} vs ${withCost.compositionValue})`,
  );
});

// 3. findCounterpicksDeterministic soporta universalRoles: true sin alterar default
check('3. findCounterpicksDeterministic: OFF vs false bit-idéntico; ON anula roleFitPenalty y permite candidatos universales', () => {
  const cOff = findCounterpicksDeterministic({ role: 'SUPPORT', enemyChampionId: 'Nautilus', limit: 20 });
  const cFalse = findCounterpicksDeterministic({ role: 'SUPPORT', enemyChampionId: 'Nautilus', limit: 20, universalRoles: false });
  assert.deepEqual(cOff, cFalse, 'OFF y universalRoles:false deben ser idénticos en counterpicks');

  const cOn = findCounterpicksDeterministic({ role: 'SUPPORT', enemyChampionId: 'Nautilus', limit: 173, universalRoles: true });
  assert.ok(cOn.length > 0, 'Debe devolver candidatos con universalRoles=true');
  assert.ok(cOn.every((c) => c.roleFitPenalty === 0), 'roleFitPenalty debe ser 0 cuando universalRoles=true');
});

// 4. classifyUniversalRoleEvidence devuelve winRate e IC95 reales + confidenceTier + patchProvenance
check('4. classifyUniversalRoleEvidence expone winRate real, IC95 Wilson, confidenceTier y procedencia de parches', () => {
  const brandSup = classifyUniversalRoleEvidence('Brand', 'SUPPORT');
  assert.equal(brandSup.category, 'HABITUAL');
  assert.equal(brandSup.confidenceTier, 'STRONG');
  assert.ok(brandSup.games >= 100 && brandSup.ownRoleShare >= 0.2);
  assert.ok(brandSup.winRate !== null && brandSup.winRate > 0 && brandSup.winRate < 1, 'Brand@SUPPORT winRate real debe estar poblado');
  assert.ok(brandSup.winRateCI95 !== null && brandSup.winRateCI95[0] < brandSup.winRate && brandSup.winRate < brandSup.winRateCI95[1], 'IC95 debe contener winRate');
  assert.ok(brandSup.patchProvenance && brandSup.patchProvenance.patches['26.24'] > 0, 'Debe incluir procedencia real de parches');

  const panthSup = classifyUniversalRoleEvidence('Pantheon', 'SUPPORT');
  assert.equal(panthSup.category, 'HABITUAL');
  assert.ok(panthSup.winRate !== null && panthSup.winRateCI95 !== null);

  // Evidencia negativa real: Karma@MID (~39.8% WR, cota sup IC95 < 48%) -> NEGATIVE_EVIDENCE (advertencia, no veto)
  const karmaMid = classifyUniversalRoleEvidence('Karma', 'MID');
  assert.equal(karmaMid.confidenceTier, 'NEGATIVE_EVIDENCE');
  assert.match(karmaMid.note, /no prohibición/i);

  // Muestra con alta incertidumbre (Varus@MID: IC95 amplio que cruza 50%) -> no es NEGATIVE_EVIDENCE
  const varusMid = classifyUniversalRoleEvidence('Varus', 'MID');
  assert.ok(varusMid.winRateCI95 !== null && varusMid.winRateCI95[1] >= 0.48);
  assert.notEqual(varusMid.confidenceTier, 'NEGATIVE_EVIDENCE');
});

// 5. Ausencia de datos -> UNDEMONSTRATED + NONE (nunca inviable)
check('5. Ausencia de datos se clasifica como UNDEMONSTRATED / NONE (falta de evidencia, no inviabilidad)', () => {
  const ev = classifyUniversalRoleEvidence('CampeonInventadoSinDatos', 'SUPPORT');
  assert.equal(ev.category, 'UNDEMONSTRATED');
  assert.equal(ev.confidenceTier, 'NONE');
  assert.equal(ev.games, 0);
  assert.equal(ev.winRate, null);
  assert.equal(ev.winRateCI95, null);
  assert.match(ev.note, /sin evidencia|insuficiente/i);
});

// 6. Habitualidad propia vs volumen global de pick del rol (`FRINGE`)
check('6. ladderOwnRoleHabituality distingue rol propio habitual de etiqueta global FRINGE', () => {
  const fringeHabitualSupports = ['Brand', 'Morgana', 'Lux', 'Velkoz', 'Swain', 'Zyra', 'Xerath', 'Annie'];
  for (const id of fringeHabitualSupports) {
    const h = ladderOwnRoleHabituality(id, 'SUPPORT');
    assert.equal(h.globalTier, 'FRINGE', `${id}@SUPPORT actualmente es FRINGE por cuota global`);
    assert.equal(h.habituality, 'HABITUAL_OWN_ROLE', `${id}@SUPPORT es rol propio habitual (>=60 partidas y >=10% del campeón)`);
  }
});

// 7. Incertidumbre explícita con muestras pequeñas (Wilson IC95)
check('7. Intervalo de Wilson 95%: muestras pequeñas tienen mayor incertidumbre que muestras grandes', () => {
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

// 8. Pre-screen neutro + sensibilidad real al contexto
check('8. universalRoles=true neutraliza el bono estático de rol pero responde al contexto estratégico', () => {
  const src = fs.readFileSync('src/engines/autonomousDraftEngine.ts', 'utf8');
  assert.ok(src.includes('let screenScore = universalRoles ? 50 : roleAssess.flexScore;'));
  assert.ok(src.includes('if (!universalRoles && roleAssess.tier === \'NON_VIABLE\') return null;'));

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

  // Procedencia real de parches
  const patches = ladderPatches();
  const sum = ladderSummary();
  const metaFile = JSON.parse(fs.readFileSync('src/data/ladderMeta.json', 'utf8')).meta;
  assert.deepEqual({ ...patches }, { ...metaFile.patches }, 'Debe coincidir con los parches reales de ladderMeta.json (se lee el archivo, no constantes de un refresh anterior)');
  assert.ok(sum && sum.games === metaFile.games, `Debe declarar las partidas combinadas del meta (${metaFile.games}), no solo las del último parche`);
  assert.ok(sum && sum.games === Object.values(metaFile.patches as Record<string, number>).reduce((a, b) => a + b, 0), 'El total debe ser la suma de los parches');
  const brandStats = ladderChampionStats('Brand', 'SUPPORT');
  assert.ok(brandStats && brandStats.games > 0 && Number.isFinite(brandStats.winRate));
});

// 9. Separación entre daño intrínseco del kit y daño observado de la build
check('9. extractDamageIdentityComparison separa kit vs build dominante sin sobrescribir la identidad del kit', () => {
  const tfAd = extractDamageIdentityComparison('TwistedFate', 'TOP', 'PHYSICAL');
  assert.equal(tfAd.kitDamageStyle, 'MAGIC');
  assert.equal(tfAd.buildDamageStyle, 'PHYSICAL');
  assert.equal(tfAd.diverges, true);

  const brandAp = extractDamageIdentityComparison('Brand', 'SUPPORT', 'MAGIC');
  assert.equal(brandAp.kitDamageStyle, 'MAGIC');
  assert.equal(brandAp.buildDamageStyle, 'MAGIC');
  assert.equal(brandAp.diverges, false);
});

// 10. Cero hardcodes específicos para Brand en código de producción tocado
check('10. Sin excepciones hardcodeadas para Brand en motor, clasificador universal, habitualidad o daño', () => {
  const eng = fs.readFileSync('src/engines/autonomousDraftEngine.ts', 'utf8');
  const roles = fs.readFileSync('src/utils/championRoles.ts', 'utf8');
  const ladder = fs.readFileSync('src/utils/ladderMeta.ts', 'utf8');
  const basis = fs.readFileSync('src/engines/causalBasis.ts', 'utf8');
  assert.ok(!/===?\s*['"]Brand['"]/i.test(eng), 'Sin ramas específicas para Brand en autonomousDraftEngine.ts');
  assert.ok(!/brand/i.test(roles.slice(roles.indexOf('classifyUniversalRoleEvidence'))), 'Sin mención a Brand en classifyUniversalRoleEvidence');
  assert.ok(!/===?\s*['"]Brand['"]/i.test(ladder.slice(ladder.indexOf('ladderOwnRoleHabituality'))), 'Sin ramas específicas para Brand en ladderOwnRoleHabituality');
  assert.ok(!/brand/i.test(basis), 'Sin mención a Brand en causalBasis.ts');
});

console.log(`\ntest_role_universality: ${passed}/${passed} checks passed.`);
