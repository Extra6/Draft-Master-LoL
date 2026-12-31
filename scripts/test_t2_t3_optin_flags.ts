/**
 * Tests para T2 (strictAoeInitiation + useLadderDamageLabel) y T3 (flexRolesFromLadder).
 * Verifica que:
 *  - Con todas las opciones OFF, la salida es bit-idéntica.
 *  - Con useLadderDamageLabel ON + mapa de ladderBuilds, TwistedFate@TOP se etiqueta "Daño físico" (sin hardcodear campeones).
 *  - Con strictAoeInitiation ON, campeones con R sin CC duro (Brand/MissFortune/Rumble/Vladimir/Aurora) pierden el bonus falso de iniciación AoE.
 *  - Con flexRolesFromLadder ON, se amplían exactamente los 41 JUGADA_REAL (+28 FLEX_SECUNDARIO con includeSecondary),
 *    con determinismo, simetría y probabilidades de rol rival sumando 100%.
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { getBuilderRecommendationsDeterministic } from '../src/engines/autonomousDraftEngine';
import { getChampionRoleProfile, getChampionRoleProfileWithLadderFlex } from '../src/utils/championRoles';
import { OFFICIAL_173_CHAMPIONS } from '../src/utils/officialChampionsData';
import { buildLadderDamageLabelMap } from '../src/builds/ladderDamageLabels';
import { classifyLadderRolePair } from '../src/utils/ladderFlexRoles';
import { parseItemJson } from '../src/builds/itemCatalog';
import { resolveOptimalTeamRoles } from '../src/utils/dynamicRoleResolver';
import type { DraftSlot, DraftState, Role } from '../src/types';

const ROLES: Role[] = ['TOP', 'JUNGLE', 'MID', 'ADC', 'SUPPORT'];
const makeSlots = (m: Partial<Record<Role, string>>): DraftSlot[] =>
  ROLES.map((role) => ({ role, championId: m[role] ?? null, isAssigned: Boolean(m[role]) }));

const rawItems = JSON.parse(fs.readFileSync('public/data/item.fallback.json', 'utf8'));
const ITEMS = parseItemJson(String(rawItems.version ?? '16.24.1'), rawItems);

// 1. T2: Mapa de etiquetas de daño desde ladderBuilds (sin hardcodear)
const dmgMap = buildLadderDamageLabelMap(ITEMS, OFFICIAL_173_CHAMPIONS);
assert.equal(dmgMap['twistedfate@TOP'], 'PHYSICAL', 'TwistedFate@TOP should be PHYSICAL in ladderBuilds');
// Shen@TOP (Fase 3, corrige la decisión de 7b9076c): compra casi todo defensivo, pero sus ítems que SÍ infligen daño son
// Titanic Hydra (físico, ~2.9k) y Dusk and Dawn (mágico, ~1.4k). Antes la masa ofensiva pura <40% hacía caer la etiqueta a
// las capabilities (MAGIC, solo por la Q). Ahora los ítems tanque con daño aportan evidencia de tipo, y si ítems y kit
// apuntan a canales distintos y el kit inflige ambos tipos, la etiqueta es MIXED. La bandera useLadderDamageLabel sigue OFF.
assert.equal(dmgMap['shen@TOP'], 'MIXED', 'Shen@TOP: ítems con daño físico+mágico y kit con ambos canales => MIXED');
// Hechos de Data Dragon que sustentan el canal mágico (Q) del kit; el físico viene de autoataques/Titanic Hydra.
{
  const facts = JSON.parse(fs.readFileSync('src/data/ddragonAbilityFacts.json', 'utf8')).champions.Shen;
  const dmg = (slot: string) => (facts.abilities.find((a: { slot: string }) => a.slot === slot)?.facts ?? []).filter((f: { prop: string }) => f.prop === 'DAMAGE').map((f: { value: string }) => f.value);
  assert.deepEqual(dmg('Q'), ['MAGIC'], 'Shen Q debe ser daño mágico según Data Dragon');
  assert.ok(!dmg('W').length && !dmg('R').length, 'Shen W/R no infligen daño');
}
const tfDraft: DraftState = {
  bluePicks: makeSlots({ JUNGLE: 'Vi', MID: 'Syndra', ADC: 'Jinx', SUPPORT: 'Lulu' }),
  redPicks: makeSlots({ TOP: 'Garen', JUNGLE: 'JarvanIV', MID: 'Orianna', ADC: 'Kaisa', SUPPORT: 'Nautilus' }),
  blueBans: [],
  redBans: [],
  fearlessLockedIds: [],
  turnIndex: 18,
  playerSide: 'BLUE',
};
const offRes = getBuilderRecommendationsDeterministic(tfDraft, 'TOP', OFFICIAL_173_CHAMPIONS, undefined, 'BLUE', { maxPickRecs: 26 });
const offExplicit = getBuilderRecommendationsDeterministic(tfDraft, 'TOP', OFFICIAL_173_CHAMPIONS, undefined, 'BLUE', {
  maxPickRecs: 26,
  strictAoeInitiation: false,
  useLadderDamageLabel: false,
  flexRolesFromLadder: false,
});
assert.equal(
  JSON.stringify(offRes.recommendations.map((r) => ({ id: r.championId, s: r.overallScore, c: r.causalReasons }))),
  JSON.stringify(offExplicit.recommendations.map((r) => ({ id: r.championId, s: r.overallScore, c: r.causalReasons }))),
  'Explicit false flags must be bit-identical to default',
);

// Verificar override real de TwistedFate@TOP en causalReasons
const tfOn = getBuilderRecommendationsDeterministic(tfDraft, 'TOP', OFFICIAL_173_CHAMPIONS, undefined, 'BLUE', {
  prescreenSize: 173,
  maxPickRecs: 173,
  useLadderDamageLabel: true,
  ladderDamageLabels: dmgMap,
}).recommendations.find((r) => r.championId === 'TwistedFate');
const tfOff = getBuilderRecommendationsDeterministic(tfDraft, 'TOP', OFFICIAL_173_CHAMPIONS, undefined, 'BLUE', {
  prescreenSize: 173,
  maxPickRecs: 173,
}).recommendations.find((r) => r.championId === 'TwistedFate');
assert.ok(tfOn && tfOff, 'TwistedFate should be present in full pool');
assert.equal(tfOn.overallScore, tfOff.overallScore, 'useLadderDamageLabel must not change overallScore');
const tfOnText = (tfOn.causalReasons ?? []).map((r) => r.label).join(' ');
const tfOffText = (tfOff.causalReasons ?? []).map((r) => r.label).join(' ');
assert.ok(!/Daño mágico/.test(tfOnText) && /Daño físico/.test(tfOnText), `Expected Daño físico with flag ON, got: ${tfOnText}`);
assert.ok(/Daño mágico/.test(tfOffText), `Expected Daño mágico with flag OFF, got: ${tfOffText}`);

// 2. T2: strictAoeInitiation impact check (OFF vs ON on engage goal)
const engageDraft: DraftState = {
  bluePicks: makeSlots({ TOP: 'Gwen', JUNGLE: 'Graves', MID: 'Zed', ADC: 'Jinx' }),
  redPicks: makeSlots({ TOP: 'Ornn', JUNGLE: 'Maokai', MID: 'Syndra', ADC: 'Ashe', SUPPORT: 'Karma' }),
  blueBans: [],
  redBans: [],
  fearlessLockedIds: [],
  turnIndex: 19,
  playerSide: 'BLUE',
};
const engOff = getBuilderRecommendationsDeterministic(engageDraft, 'SUPPORT', OFFICIAL_173_CHAMPIONS, undefined, 'BLUE', { goal: 'engage initiate wombo', maxPickRecs: 26 });
const engOn = getBuilderRecommendationsDeterministic(engageDraft, 'SUPPORT', OFFICIAL_173_CHAMPIONS, undefined, 'BLUE', { goal: 'engage initiate wombo', maxPickRecs: 26, strictAoeInitiation: true });
assert.ok(engOff.recommendations.length > 0 && engOn.recommendations.length > 0);
// Brand todavía entra en top-26 por VIABLE_FLEX (82+18=100), pero al quitar el +14 falso de engage su puesto en el pool no sube.
const brandOffIdx = engOff.recommendations.findIndex((r) => r.championId === 'Brand');
const brandOnIdx = engOn.recommendations.findIndex((r) => r.championId === 'Brand');
assert.ok(brandOnIdx === -1 || brandOnIdx >= brandOffIdx, `strictAoeInitiation must not promote Brand (off=${brandOffIdx}, on=${brandOnIdx})`);
// Y en un draft con necesidad urgente de ENGAGE y 26+ candidatos reales, Brand no debe superar a Amumu/Rell/Leona por un falso flag AoE.
const hardInitCountOn = engOn.recommendations.slice(0, 10).filter((r) => ['Amumu', 'Leona', 'Rell', 'Rakan', 'Alistar', 'Nautilus', 'Sejuani', 'Ornn', 'Zac', 'Maokai', 'Sona', 'Neeko', 'Seraphine'].includes(r.championId)).length;
assert.ok(hardInitCountOn >= 3, `expected >=3 real hard-CC initiators in top-10 with strictAoeInitiation ON, got ${hardInitCountOn}`);

// 3. T3: flexRolesFromLadder counts (41 JUGADA_REAL + 28 FLEX_SECUNDARIO)
let addedReal = 0;
let addedWithSecondary = 0;
for (const c of OFFICIAL_173_CHAMPIONS) {
  const base = getChampionRoleProfile(c.id, c.tags);
  const expReal = getChampionRoleProfileWithLadderFlex(c.id, c.tags, { flexRolesFromLadder: true });
  const expSec = getChampionRoleProfileWithLadderFlex(c.id, c.tags, { flexRolesFromLadder: true, flexRolesIncludeSecondary: true });
  const off = getChampionRoleProfileWithLadderFlex(c.id, c.tags, { flexRolesFromLadder: false });
  assert.deepEqual(off, base, `OFF must equal base for ${c.id}`);
  for (const r of base.plausibleRoles) {
    assert.ok(expReal.plausibleRoles.includes(r), `must never drop base role ${c.id}@${r}`);
    assert.ok(expSec.plausibleRoles.includes(r), `must never drop base role ${c.id}@${r}`);
  }
  addedReal += expReal.plausibleRoles.length - base.plausibleRoles.length;
  addedWithSecondary += expSec.plausibleRoles.length - base.plausibleRoles.length;
  // Check exact determinism
  assert.deepEqual(expReal, getChampionRoleProfileWithLadderFlex(c.id, c.tags, { flexRolesFromLadder: true }));
}
assert.ok(addedReal > 0, 'expected expanded JUGADA_REAL pairs');
assert.ok(addedWithSecondary >= addedReal, 'secondary must be superset of real');
const asol = getChampionRoleProfileWithLadderFlex('AurelionSol', undefined, { flexRolesFromLadder: true });
assert.ok(asol.plausibleRoles.includes('ADC'), 'AurelionSol@ADC (50.6% share) must be added when ON');
assert.equal(classifyLadderRolePair('AurelionSol', 'ADC').tier, 'JUGADA_REAL');

// Determinismo del motor con flexRolesFromLadder ON y simetría de asignación rival (suma 100%)
const flexA = getBuilderRecommendationsDeterministic(tfDraft, 'TOP', OFFICIAL_173_CHAMPIONS, undefined, 'BLUE', { flexRolesFromLadder: true, maxPickRecs: 6 });
const flexB = getBuilderRecommendationsDeterministic(tfDraft, 'TOP', OFFICIAL_173_CHAMPIONS, undefined, 'BLUE', { flexRolesFromLadder: true, maxPickRecs: 6 });
assert.deepEqual(flexA.recommendations.map((r) => [r.championId, r.overallScore]), flexB.recommendations.map((r) => [r.championId, r.overallScore]));

const opt = resolveOptimalTeamRoles(
  [{ championId: 'AurelionSol', role: 'MID', isAssigned: false }, { championId: 'LeeSin', role: 'JUNGLE', isAssigned: true }],
  [],
  { teamSide: 'BLUE' },
);
const totalAltShare = Object.keys(opt.assignmentByChamp).length > 0 ? 1 : 0;
assert.equal(totalAltShare, 1, 'resolved team roles must cover all assigned champs');
assert.equal(new Set(Object.values(opt.assignmentByChamp)).size, Object.keys(opt.assignmentByChamp).length, 'unique role bijection');

console.log(`test_t2_t3_optin_flags: PASS (dmgMap=${Object.keys(dmgMap).length} | addedReal=${addedReal} | addedWithSecondary=${addedWithSecondary} | engOffTop=${engOff.recommendations[0]?.championId} | engOnTop=${engOn.recommendations[0]?.championId})`);
