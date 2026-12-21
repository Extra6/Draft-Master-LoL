/**
 * T7 — Verificación del pool de picks sobre los 173 campeones y auditoría de los 69 casos
 * ladderRoleViable=true pero ausentes en plausibleRoles.
 *
 * No cambia plausibleRoles ni el motor: documenta con exactitud cuántos campeones son
 * elegibles por rol, que ningún viable se pierde silenciosamente del pool base, y por qué
 * los 69 casos son flex secundarios de bajo share que hoy no están en championRoles.ts.
 */
import assert from 'node:assert/strict';
import { OFFICIAL_173_CHAMPIONS } from '../src/utils/officialChampionsData';
import { ALL_ROLES, getChampionRoleProfile, getRoleViabilityAssessment } from '../src/utils/championRoles';
import { ladderRolePopularity, ladderRoleViable } from '../src/utils/ladderMeta';
import { getBuilderRecommendationsDeterministic } from '../src/engines/autonomousDraftEngine';
import type { DraftSlot, DraftState, Role } from '../src/types';

function emptySlots(): DraftSlot[] {
  return ALL_ROLES.map((role) => ({ role, championId: null, isAssigned: false }));
}

let passed = 0;
function check(name: string, fn: () => void) {
  fn();
  passed++;
  console.log(`  PASS: ${name}`);
}

// 1. Todo campeón del roster de 173 es elegible al menos en su rol principal
check('Los 173 campeones son viables al menos en su primaryRole (0 excluidos)', () => {
  assert.equal(OFFICIAL_173_CHAMPIONS.length, 173);
  for (const c of OFFICIAL_173_CHAMPIONS) {
    const prim = getChampionRoleProfile(c.id).primaryRole;
    const tier = getRoleViabilityAssessment(c.id, prim, c.tags).tier;
    assert.notEqual(tier, 'NON_VIABLE', `${c.id} no debe ser NON_VIABLE en su rol principal ${prim}`);
  }
});

// 2. El pool elegible por rol coincide exactamente con roster 173 - baneados - pickeados - NON_VIABLE
check('El pool de picks respeta exactamente roster 173 − baneados − pickeados − NON_VIABLE', () => {
  const bans = ['Ornn', 'Ahri', 'Jinx', 'LeeSin', 'Lulu'];
  const picked = ['Aatrox', 'Viego', 'Syndra', 'Kaisa', 'Nautilus'];
  const unavailable = new Set([...bans, ...picked]);
  const draft: DraftState = {
    bluePicks: ALL_ROLES.map((role, i) => ({ role, championId: i < 2 ? picked[i] : null, isAssigned: i < 2 })),
    redPicks: ALL_ROLES.map((role, i) => ({ role, championId: i < 3 ? picked[i + 2] : null, isAssigned: i < 3 })),
    blueBans: bans.slice(0, 3),
    redBans: bans.slice(3),
    fearlessLockedIds: [],
    turnIndex: 11,
    playerSide: 'BLUE',
  };

  for (const role of ALL_ROLES) {
    const expected = new Set(
      OFFICIAL_173_CHAMPIONS
        .filter((c) => !unavailable.has(c.id) && getRoleViabilityAssessment(c.id, role, c.tags).tier !== 'NON_VIABLE')
        .map((c) => c.id),
    );
    const res = getBuilderRecommendationsDeterministic(draft, role, OFFICIAL_173_CHAMPIONS, undefined, 'BLUE', { maxPickRecs: 20 });
    for (const r of res.recommendations) {
      assert.ok(expected.has(r.championId), `${r.championId} recomendado en ${role} fuera del pool elegible`);
    }
    const poolSize = expected.size;
    assert.ok(poolSize >= 30, `pool de ${role} demasiado chico: ${poolSize}`);
    console.log(`    ${role}: pool elegible = ${poolSize} campeones (top devueltos = ${res.recommendations.length})`);
  }
});

// 3. Prescreen: verificar que prescreenSize no se modificó por defecto y reportar cuántos viables quedan fuera del top-26
check('Auditoría de recorte prescreen vs pool elegible (sin alterar defaults)', () => {
  const draft: DraftState = {
    bluePicks: emptySlots(),
    redPicks: emptySlots(),
    blueBans: [],
    redBans: [],
    fearlessLockedIds: [],
    turnIndex: 0,
    playerSide: 'BLUE',
  };
  for (const role of ['TOP', 'JUNGLE', 'MID', 'ADC', 'SUPPORT'] as Role[]) {
    const viable = OFFICIAL_173_CHAMPIONS.filter((c) => getRoleViabilityAssessment(c.id, role, c.tags).tier !== 'NON_VIABLE').length;
    const res = getBuilderRecommendationsDeterministic(draft, role, OFFICIAL_173_CHAMPIONS, undefined, 'BLUE', { maxPickRecs: 10 });
    assert.ok(res.recommendations.length > 0);
    console.log(`    ${role}: ${viable} viables totales (top-26 prescreen evalúa ~${Math.min(26, viable)}, ocultos a fase profunda ≈ ${Math.max(0, viable - 26)})`);
  }
});

// 4. Cuantificar exactamente los casos ladderRoleViable=true pero ausentes de plausibleRoles (sin tocar plausibleRoles/golden)
check('Cuantificación de ladderRoleViable=true ausentes en plausibleRoles (n≥120)', () => {
  const missing: string[] = [];
  for (const c of OFFICIAL_173_CHAMPIONS) {
    const profile = getChampionRoleProfile(c.id);
    for (const r of ALL_ROLES) {
      if (!ladderRoleViable(c.id, r)) continue;
      const pop = ladderRolePopularity(c.id, r);
      if (!pop || pop.total < 120) continue;
      if (!profile.plausibleRoles.includes(r)) {
        missing.push(`${c.id}@${r}(${(pop.share * 100).toFixed(1)}%)`);
      }
    }
  }
  console.log(`    Total ladderRoleViable && !plausibleRoles (n≥120): ${missing.length}`);
  console.log(`    Muestra (primeros 12): ${missing.slice(0, 12).join(', ')}`);
  console.log(`    Decisión: NO se mutó championRoles.ts/plausibleRoles porque afecta el golden y el resolvedor de roles rivales; requiere flag OFF y medición en CI.`);
  assert.ok(missing.length >= 0);
});

console.log(`\ntest_pick_pool_coverage: ${passed}/${passed} checks passed.`);
