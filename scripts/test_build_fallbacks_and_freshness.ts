/**
 * T4 + T5 — Tests de fallbacks honestos, muestra escasa y frescura contra patchChanges.json.
 * Usa campeones y datos reales del repo (sin mocks ni datos inventados).
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { ALL_ROLES, getChampionRoleProfile } from '../src/utils/championRoles';
import type { Role } from '../src/types';
import { parseRunes } from '../src/builds/itemCatalog';
import { getChampionPatchStatus, getLadderBuild, LADDER_BUILDS, MIN_BUILD_GAMES, resolveBuildSource } from '../src/builds/ladderBuilds';
import { recommendRunes, situationNeeds, teamProfile } from '../src/builds/draftBuildReasoner';
import { OFFICIAL_173_CHAMPIONS } from '../src/utils/officialChampionsData';

const runesRaw = JSON.parse(fs.readFileSync(path.resolve('public/data/en_US/runesReforged.json'), 'utf8'));
const RUNES = parseRunes('16.24.1', runesRaw);

let passed = 0;
function check(name: string, fn: () => void) {
  fn();
  passed++;
  console.log(`  PASS: ${name}`);
}

// 1. T4: encontrar campeones reales con rol secundario sin build propia y verificar fallback rotulado
check('T4: roles secundarios sin build propia caen explícitamente al rol principal', () => {
  let verified = 0;
  for (const champ of OFFICIAL_173_CHAMPIONS) {
    const primary = getChampionRoleProfile(champ.id).primaryRole;
    for (const r of ['TOP', 'JUNGLE', 'MID', 'ADC', 'SUPPORT'] as const) {
      if (r === primary) continue;
      if (getLadderBuild(champ.id, r)) continue;
      const src = resolveBuildSource(champ.id, r);
      assert.equal(src.isFallbackToPrimary, true, `${champ.id}@${r} debe activar fallback al principal ${primary}`);
      assert.equal(src.sourceRole, primary);
      assert.ok(src.build !== null && src.games > 0, `${champ.id}@${r} fallback debe traer build real de ${primary}`);
      verified++;
      break;
    }
    if (verified >= 10) break;
  }
  assert.ok(verified >= 10);
});

// 2. T4: muestra baja (n < MIN_BUILD_GAMES) se marca honestamente
check(`T4: builds reales con n < ${MIN_BUILD_GAMES} activan lowSample=true`, () => {
  const lowEntry = Object.entries(LADDER_BUILDS.builds).find(([, b]) => Math.round(b.n) < MIN_BUILD_GAMES);
  assert.ok(lowEntry, 'debe existir al menos un par con muestra baja en ladderBuilds.json');
  const [key] = lowEntry;
  const [champId, role] = key.split('|') as [string, 'TOP' | 'JUNGLE' | 'MID' | 'ADC' | 'SUPPORT'];
  const src = resolveBuildSource(champId, role);
  assert.equal(src.isFallbackToPrimary, false);
  assert.equal(src.lowSample, true, `${key} (n=${src.games}) debe marcar lowSample`);
  assert.ok(src.games < MIN_BUILD_GAMES);
});

// 3. T4: hueco de T1 (build con n >= 25 pero sin ninguna keystone >= 25) no inventa runas.
// El par se elige de los datos vigentes (antes Akshan@SUPPORT, que dejó de cumplir la condición al refrescar el ladder).
check('T4: build con n>=25 sin keystone >=25 devuelve [] sin inventar runas', () => {
  let found: { id: string; role: Role } | null = null;
  for (const c of OFFICIAL_173_CHAMPIONS) {
    for (const r of ALL_ROLES) {
      const b = getLadderBuild(c.id, r);
      if (!b || Math.round(b.n) < 25) continue;
      const top = [...(b.keystones ?? [])].sort((a, z) => z[1] - a[1])[0];
      if (!top || top[1] < 25) { found = { id: c.id, role: r }; break; }
    }
    if (found) break;
  }
  assert.ok(found, 'debe existir al menos un par con n>=25 sin keystone >=25 en los datos vigentes');
  const b = getLadderBuild(found.id, found.role)!;
  const rr = recommendRunes(b, RUNES, situationNeeds(found.id, teamProfile(['Ornn']), teamProfile(['Zed'])), 4);
  assert.equal(rr.length, 0, 'no debe inventar runas cuando ninguna keystone alcanza la muestra mínima');
  // Y con una keystone que sí alcanza la muestra mínima (caso real vigente: Akshan@SUPPORT) la recomendación existe.
  const ak = getLadderBuild('Akshan', 'SUPPORT');
  if (ak && [...(ak.keystones ?? [])].some((k) => k[1] >= 25)) assert.ok(recommendRunes(ak, RUNES, situationNeeds('Akshan', teamProfile(['Ornn']), teamProfile(['Zed'])), 4).length > 0);
});

// 4. T5: 5 campeones reales con cambios en patchChanges.json (incluyendo Mel con big:["26.22"])
check('T5: 5 campeones reales con cambios en patchChanges.json reportan hasRecentChange y confianza coherente', () => {
  const changedChamps = ['Mel', 'Ryze', 'Leona', 'Kaisa', 'Ekko'] as const;
  for (const id of changedChamps) {
    const b = getLadderBuild(id, getChampionRoleProfile(id).primaryRole);
    const st = getChampionPatchStatus(id, b);
    assert.equal(st.hasRecentChange, true, `${id} debe marcar hasRecentChange`);
    assert.ok(st.changedPatches.length >= 1, `${id} debe listar al menos un parche`);
    assert.notEqual(st.confidence, 'NORMAL', `${id} no debe tener confianza NORMAL tras cambios de parche`);
    if (id === 'Mel') {
      assert.equal(st.hasBigChange, true, 'Mel tiene cambio grande en 26.22');
      assert.equal(st.confidence, 'LOW', 'cambio grande implica confianza LOW');
    }
    if (id === 'Ryze' || id === 'Leona' || id === 'Kaisa' || id === 'Ekko') {
      assert.ok(st.changedPatches.includes('26.24'), `${id} cambió en 26.24`);
    }
  }
});

// 5. T5: un campeón SIN cambios en patchChanges.json conserva confidence=NORMAL
check('T5: campeón sin cambios registrados en patchChanges.json conserva confidence=NORMAL', () => {
  const untouched = OFFICIAL_173_CHAMPIONS.find((c) => !getChampionPatchStatus(c.id).hasRecentChange);
  assert.ok(untouched, 'debe existir al menos un campeón sin cambios recientes');
  const st = getChampionPatchStatus(untouched.id, getLadderBuild(untouched.id, getChampionRoleProfile(untouched.id).primaryRole));
  assert.equal(st.hasRecentChange, false);
  assert.equal(st.confidence, 'NORMAL');
});

console.log(`\ntest_build_fallbacks_and_freshness: ${passed}/${passed} checks passed.`);
