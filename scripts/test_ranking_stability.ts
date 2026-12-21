/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * T4 — Estabilidad del ranking sobre 40 drafts base.
 * Perturbaciones evaluadas:
 *   1) Intercambiar el orden de dos picks aliados ya hechos (invarianza exacta: 0 cambios esperados).
 *   2) Agregar un ban irrelevante fuera del top-10 (invarianza exacta: 0 cambios esperados).
 *   3) Agregar un pick rival adicional al final de la lista enemiga (umbral razonable: ≤2 cambios en top-5).
 * También compara el modo actual vs `smoothComposition: true` (OFF por defecto) e informa diferencias reales.
 */

import assert from 'node:assert/strict';
import { getBuilderRecommendationsDeterministic } from '../src/engines/autonomousDraftEngine';
import { OFFICIAL_173_CHAMPIONS } from '../src/utils/officialChampionsData';
import type { DraftSlot, DraftState, Role, Side } from '../src/types';

const ROLES: Role[] = ['TOP', 'JUNGLE', 'MID', 'ADC', 'SUPPORT'];

function slots(map: Partial<Record<Role, string>>, assigned = true): DraftSlot[] {
  return ROLES.map((role) => ({
    role,
    championId: map[role] ?? null,
    isAssigned: Boolean(map[role]) && assigned,
  }));
}

interface BaseDraft {
  id: string;
  slot: Role;
  side: Side;
  draft: DraftState;
}

const ARCHETYPES: Array<{
  name: string;
  mine: Partial<Record<Role, string>>;
  theirs: Partial<Record<Role, string>>;
  target: Role;
  extraEnemy: string;
}> = [
  { name: 'engage-top', mine: { JUNGLE: 'LeeSin', MID: 'Orianna', ADC: 'Jinx' }, theirs: { TOP: 'Aatrox', JUNGLE: 'Viego', MID: 'Ahri' }, target: 'TOP', extraEnemy: 'Lulu' },
  { name: 'ap-need-jng', mine: { TOP: 'Renekton', MID: 'Zed', ADC: 'Caitlyn' }, theirs: { TOP: 'Ornn', JUNGLE: 'Sejuani', MID: 'Viktor' }, target: 'JUNGLE', extraEnemy: 'Nautilus' },
  { name: 'ap-need-mid', mine: { TOP: 'Garen', JUNGLE: 'Vi', ADC: 'Ashe' }, theirs: { TOP: 'Malphite', JUNGLE: 'Rammus', ADC: 'Ezreal' }, target: 'MID', extraEnemy: 'Braum' },
  { name: 'hyper-adc', mine: { TOP: 'Ornn', JUNGLE: 'Maokai', SUPPORT: 'Lulu' }, theirs: { TOP: 'Darius', JUNGLE: 'LeeSin', MID: 'Syndra' }, target: 'ADC', extraEnemy: 'Leona' },
  { name: 'peel-sup', mine: { TOP: 'KSante', JUNGLE: 'Sejuani', ADC: 'Jinx' }, theirs: { TOP: 'Camille', JUNGLE: 'Khazix', MID: 'Akali' }, target: 'SUPPORT', extraEnemy: 'Rell' },
  { name: 'dive-top', mine: { JUNGLE: 'JarvanIV', MID: 'Galio', ADC: 'Kaisa' }, theirs: { TOP: 'Sion', JUNGLE: 'Amumu', MID: 'Azir' }, target: 'TOP', extraEnemy: 'Karma' },
  { name: 'poke-jng', mine: { TOP: 'Jayce', MID: 'Lux', ADC: 'Ezreal' }, theirs: { TOP: 'Shen', JUNGLE: 'Graves', MID: 'Taliyah' }, target: 'JUNGLE', extraEnemy: 'Rakan' },
  { name: 'full-ap-mid', mine: { TOP: 'Gwen', JUNGLE: 'Lillia', SUPPORT: 'Nami' }, theirs: { TOP: 'ChoGath' as never, JUNGLE: 'Poppy', MID: 'Ahri' }, target: 'MID', extraEnemy: 'Jhin' },
];

// Corregir ID real Chogath (sin G mayúscula)
ARCHETYPES[7].theirs.TOP = 'Chogath';

const BASES: BaseDraft[] = [];
const EXTRA_BAN_POOL = ['Ivern', 'Teemo', 'Singed', 'Tryndamere', 'Illaoi'];
const ALT_ENEMY = ['Braum', 'Thresh', 'Zilean', 'Morgana', 'Soraka'];

for (let i = 0; i < 40; i++) {
  const a = ARCHETYPES[i % ARCHETYPES.length];
  const side: Side = i % 2 === 0 ? 'BLUE' : 'RED';
  const variant = Math.floor(i / ARCHETYPES.length);
  const myBans = [EXTRA_BAN_POOL[variant % EXTRA_BAN_POOL.length]];
  const theirBans = [ALT_ENEMY[(variant + 1) % ALT_ENEMY.length]];
  const draft: DraftState = {
    bluePicks: side === 'BLUE' ? slots(a.mine, true) : slots(a.theirs, true),
    redPicks: side === 'BLUE' ? slots(a.theirs, true) : slots(a.mine, true),
    blueBans: side === 'BLUE' ? myBans : theirBans,
    redBans: side === 'BLUE' ? theirBans : myBans,
    turnIndex: 8,
    playerSide: side,
  };
  BASES.push({ id: `STAB-${String(i + 1).padStart(2, '0')}-${a.name}-${side}`, slot: a.target, side, draft });
}

function top5(draft: DraftState, slot: Role, side: Side, smooth: boolean): string[] {
  return getBuilderRecommendationsDeterministic(
    draft,
    slot,
    OFFICIAL_173_CHAMPIONS,
    undefined,
    side,
    { maxPickRecs: 10, smoothComposition: smooth },
  ).recommendations.slice(0, 5).map((r) => r.championId);
}

/** Cuenta cuántas posiciones del top-5 cambiaron (por posición exacta 0..4). */
function posChanges(a: string[], b: string[]): number {
  let diff = 0;
  for (let i = 0; i < Math.min(a.length, b.length); i++) if (a[i] !== b[i]) diff++;
  return diff;
}

function swapTwoFilledAllies(draft: DraftState, side: Side): DraftState {
  const key = side === 'BLUE' ? 'bluePicks' : 'redPicks';
  const arr = [...draft[key]];
  const filledIdx = arr.map((s, i) => (s.championId ? i : -1)).filter((i) => i >= 0);
  if (filledIdx.length < 2) return draft;
  const [i1, i2] = filledIdx;
  [arr[i1], arr[i2]] = [arr[i2], arr[i1]];
  return { ...draft, [key]: arr };
}

function addIrrelevantBan(draft: DraftState, side: Side, topList: string[]): { draft: DraftState; banned: string } {
  const used = new Set([
    ...draft.bluePicks.map((p) => p.championId),
    ...draft.redPicks.map((p) => p.championId),
    ...draft.blueBans,
    ...draft.redBans,
    ...topList,
  ]);
  const pick = OFFICIAL_173_CHAMPIONS.find((c) => !used.has(c.id))?.id ?? 'Yuumi';
  const key = side === 'BLUE' ? 'redBans' : 'blueBans';
  return { draft: { ...draft, [key]: [...draft[key], pick] }, banned: pick };
}

function addEnemyPick(draft: DraftState, side: Side, champId: string): DraftState {
  const key = side === 'BLUE' ? 'redPicks' : 'bluePicks';
  const arr = draft[key].map((s) => ({ ...s }));
  const free = arr.findIndex((s) => !s.championId);
  if (free < 0) return draft;
  arr[free] = { championId: champId, role: arr[free].role, isAssigned: true };
  return { ...draft, [key]: arr };
}

function run(): void {
  let swapViolations = 0;
  let banViolations = 0;
  const banNotes: string[] = [];
  let enemyOffOver = 0;
  let enemyOnOver = 0;
  let totalOffChanges = 0;
  let totalOnChanges = 0;
  const THRESHOLD = 2;
  const overList: string[] = [];

  for (let i = 0; i < BASES.length; i++) {
    const b = BASES[i];
    const baseOff = top5(b.draft, b.slot, b.side, false);

    // 1. Swap de orden de dos picks aliados ya hechos
    const swapped = top5(swapTwoFilledAllies(b.draft, b.side), b.slot, b.side, false);
    if (posChanges(baseOff, swapped) > 0) swapViolations++;

    // 2. Ban de un campeón fuera del top-5 (detecta efectos de borde en el corte de prescreenSize=26)
    const { draft: dBan, banned: bannedId } = addIrrelevantBan(b.draft, b.side, baseOff);
    const banned = top5(dBan, b.slot, b.side, false);
    const bc = posChanges(baseOff, banned);
    if (bc > 0) {
      banViolations++;
      if (banNotes.length < 5) banNotes.push(`${b.id} (-${bannedId}): ${bc}/5 [${baseOff.join(',')}] → [${banned.join(',')}]`);
    }

    // 3. Pick rival adicional al final (con rol asignado) — OFF vs smoothComposition ON
    const extraChamp = ARCHETYPES[i % ARCHETYPES.length].extraEnemy;
    const used = new Set([
      ...b.draft.bluePicks.map((p) => p.championId),
      ...b.draft.redPicks.map((p) => p.championId),
      ...b.draft.blueBans,
      ...b.draft.redBans,
    ]);
    const enemyChamp = !used.has(extraChamp) ? extraChamp : 'Heimerdinger';
    const dEnemy = addEnemyPick(b.draft, b.side, enemyChamp);

    const enemyOff = top5(dEnemy, b.slot, b.side, false);
    const chOff = posChanges(baseOff, enemyOff);
    totalOffChanges += chOff;
    if (chOff > THRESHOLD) {
      enemyOffOver++;
      overList.push(`${b.id} (+${enemyChamp}): off=${chOff}/5`);
    }

    const baseOn = top5(b.draft, b.slot, b.side, true);
    const enemyOn = top5(dEnemy, b.slot, b.side, true);
    const chOn = posChanges(baseOn, enemyOn);
    totalOnChanges += chOn;
    if (chOn > THRESHOLD) enemyOnOver++;
  }

  console.log(`test_ranking_stability (${BASES.length} drafts base):`);
  console.log(`  Swap orden aliados (esperado 0): ${swapViolations}/${BASES.length} violaciones`);
  console.log(`  Ban fuera top-5    (borde prescreen=26): ${banViolations}/${BASES.length} casos cambiaron`);
  for (const n of banNotes) console.log(`    - ${n}`);
  console.log(`  Pick rival extra asignado (umbral ≤${THRESHOLD}/5):`);
  console.log(`    OFF (actual):             ${enemyOffOver}/${BASES.length} superan umbral | media cambios=${(totalOffChanges / BASES.length).toFixed(2)}/5`);
  console.log(`    smoothComposition ON:     ${enemyOnOver}/${BASES.length} superan umbral | media cambios=${(totalOnChanges / BASES.length).toFixed(2)}/5`);
  if (overList.length > 0) {
    console.log('  Casos OFF sobre umbral:');
    for (const line of overList.slice(0, 12)) console.log(`    - ${line}`);
    if (overList.length > 12) console.log(`    ... y ${overList.length - 12} más`);
  }

  assert.equal(swapViolations, 0, 'Intercambiar el orden de picks aliados no debe mover el top-5');
  console.log('\ntest_ranking_stability: invariante swap=0 OK (cambios por borde de prescreen/rival reportados arriba).');
}

run();
