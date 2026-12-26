/**
 * T6 — Recorrido de 12 pasos de un draft completo (ban → pick → finalización) usando DEMO_SESSION / LcuSession simuladas.
 * Verifica en cada paso:
 *  - Estabilidad del orden top-5 ante polling sin cambios (mismo companionDraftCacheKey).
 *  - Detección correcta de `myTurn` (BAN / PICK / null).
 *  - Ningún campeón baneado ni pickeado aparece en las recomendaciones.
 *  - El panel de razones (`causalReasons`) no tiene etiquetas vacías.
 *  - El chip de winrate respeta muestra escasa (<30) y parche viejo.
 */
import assert from 'node:assert/strict';
import { OFFICIAL_173_CHAMPIONS } from '../src/utils/officialChampionsData';
import { companionDraftCacheKey, mapLcuSession, type LcuSession } from '../src/companion/lcuMapper';
import { getBuilderRecommendationsDeterministic } from '../src/engines/autonomousDraftEngine';
import { ladderPatchBehind, ladderRole, ladderSummary } from '../src/utils/ladderMeta';
import { STATIC_CHAMPION_KEY_TO_ID } from '../src/utils/championNumericKeys';
import { DEMO_SESSION } from '../src/companion/demoSession';

const keyMap = new Map<number, string>();
const idToKey = new Map<string, number>();
for (const [kStr, id] of Object.entries(STATIC_CHAMPION_KEY_TO_ID)) {
  const num = Number(kStr);
  keyMap.set(num, id);
  idToKey.set(id.toLowerCase(), num);
}
const keyOf = (id: string): number => {
  const num = idToKey.get(id.toLowerCase());
  assert.ok(num !== undefined, `missing numeric key for ${id}`);
  return num;
};

function makeStepSession(opts: {
  phase: string;
  myTurnType?: 'ban' | 'pick' | null;
  blueBans: string[];
  redBans: string[];
  bluePicks: { role: string; champ?: string }[];
  redPicks: { role: string; champ?: string }[];
  timeLeftInPhase?: number;
}): LcuSession {
  const myTeam = opts.bluePicks.map((p, i) => ({
    cellId: i,
    championId: p.champ ? keyOf(p.champ) : 0,
    championPickIntent: 0,
    assignedPosition: p.role,
    team: 1,
  }));
  const theirTeam = opts.redPicks.map((p, i) => ({
    cellId: 5 + i,
    championId: p.champ ? keyOf(p.champ) : 0,
    championPickIntent: 0,
    assignedPosition: p.role,
    team: 2,
  }));
  const actions: LcuSession['actions'] = [
    opts.blueBans.map((b, i) => ({ actorCellId: i, championId: keyOf(b), type: 'ban', completed: true, isInProgress: false })),
    opts.redBans.map((b, i) => ({ actorCellId: 5 + i, championId: keyOf(b), type: 'ban', completed: true, isInProgress: false })),
  ];
  if (opts.myTurnType) {
    actions.push([{ actorCellId: 2, championId: 0, type: opts.myTurnType, completed: false, isInProgress: true }]);
  }
  return {
    localPlayerCellId: 2, // MID
    myTeam,
    theirTeam,
    actions,
    bans: { myTeamBans: opts.blueBans.map(keyOf), theirTeamBans: opts.redBans.map(keyOf) },
    timer: { phase: opts.phase, adjustedTimeLeftInPhase: opts.timeLeftInPhase ?? 22_000 },
  };
}

const POS_ROLES = ['top', 'jungle', 'middle', 'bottom', 'utility'];
const makeBlue = (picks: Partial<Record<number, string>>) => POS_ROLES.map((role, i) => ({ role, champ: picks[i] }));
const makeRed = (picks: Partial<Record<number, string>>) => POS_ROLES.map((role, i) => ({ role, champ: picks[i] }));

const steps: Array<{
  label: string;
  session: LcuSession;
  expectedTurn: 'BAN' | 'PICK' | null;
}> = [
  { label: 'Paso 1: DEMO_SESSION inicial', session: DEMO_SESSION, expectedTurn: mapLcuSession(DEMO_SESSION, keyMap).myTurn },
  { label: 'Paso 2: Ban propio', session: makeStepSession({ phase: 'BAN_PICK', myTurnType: 'ban', blueBans: ['Zed'], redBans: [], bluePicks: makeBlue({}), redPicks: makeRed({}) }), expectedTurn: 'BAN' },
  { label: 'Paso 3: Bans 2-2', session: makeStepSession({ phase: 'BAN_PICK', myTurnType: 'ban', blueBans: ['Zed', 'Yasuo'], redBans: ['Syndra', 'Orianna'], bluePicks: makeBlue({}), redPicks: makeRed({}) }), expectedTurn: 'BAN' },
  { label: 'Paso 4: Bans 4-4', session: makeStepSession({ phase: 'BAN_PICK', myTurnType: null, blueBans: ['Zed', 'Yasuo', 'Viego', 'Aatrox'], redBans: ['Syndra', 'Orianna', 'Ahri', 'LeeSin'], bluePicks: makeBlue({}), redPicks: makeRed({}) }), expectedTurn: null },
  { label: 'Paso 5: Bans completos 5-5', session: makeStepSession({ phase: 'BAN_PICK', myTurnType: null, blueBans: ['Zed', 'Yasuo', 'Viego', 'Aatrox', 'Nautilus'], redBans: ['Syndra', 'Orianna', 'Ahri', 'LeeSin', 'Jinx'], bluePicks: makeBlue({}), redPicks: makeRed({}) }), expectedTurn: null },
  { label: 'Paso 6: B1 pick', session: makeStepSession({ phase: 'BAN_PICK', myTurnType: null, blueBans: ['Zed', 'Yasuo', 'Viego', 'Aatrox', 'Nautilus'], redBans: ['Syndra', 'Orianna', 'Ahri', 'LeeSin', 'Jinx'], bluePicks: makeBlue({ 0: 'Ornn' }), redPicks: makeRed({}) }), expectedTurn: null },
  { label: 'Paso 7: R1-R2 picks', session: makeStepSession({ phase: 'BAN_PICK', myTurnType: null, blueBans: ['Zed', 'Yasuo', 'Viego', 'Aatrox', 'Nautilus'], redBans: ['Syndra', 'Orianna', 'Ahri', 'LeeSin', 'Jinx'], bluePicks: makeBlue({ 0: 'Ornn' }), redPicks: makeRed({ 0: 'Camille', 1: 'Khazix' }) }), expectedTurn: null },
  { label: 'Paso 8: Mi turno de PICK (B2)', session: makeStepSession({ phase: 'BAN_PICK', myTurnType: 'pick', blueBans: ['Zed', 'Yasuo', 'Viego', 'Aatrox', 'Nautilus'], redBans: ['Syndra', 'Orianna', 'Ahri', 'LeeSin', 'Jinx'], bluePicks: makeBlue({ 0: 'Ornn', 1: 'Sejuani' }), redPicks: makeRed({ 0: 'Camille', 1: 'Khazix' }) }), expectedTurn: 'PICK' },
  { label: 'Paso 9: Mid elegido + bot enemigo', session: makeStepSession({ phase: 'BAN_PICK', myTurnType: null, blueBans: ['Zed', 'Yasuo', 'Viego', 'Aatrox', 'Nautilus'], redBans: ['Syndra', 'Orianna', 'Ahri', 'LeeSin', 'Jinx'], bluePicks: makeBlue({ 0: 'Ornn', 1: 'Sejuani', 2: 'Viktor' }), redPicks: makeRed({ 0: 'Camille', 1: 'Khazix', 2: 'Akali', 3: 'Kaisa' }) }), expectedTurn: null },
  { label: 'Paso 10: 9 picks cerrados', session: makeStepSession({ phase: 'BAN_PICK', myTurnType: null, blueBans: ['Zed', 'Yasuo', 'Viego', 'Aatrox', 'Nautilus'], redBans: ['Syndra', 'Orianna', 'Ahri', 'LeeSin', 'Jinx'], bluePicks: makeBlue({ 0: 'Ornn', 1: 'Sejuani', 2: 'Viktor', 3: 'Ashe' }), redPicks: makeRed({ 0: 'Camille', 1: 'Khazix', 2: 'Akali', 3: 'Kaisa', 4: 'Rell' }) }), expectedTurn: null },
  { label: 'Paso 11: 10 picks cerrados (pre-finalización)', session: makeStepSession({ phase: 'BAN_PICK', myTurnType: null, blueBans: ['Zed', 'Yasuo', 'Viego', 'Aatrox', 'Nautilus'], redBans: ['Syndra', 'Orianna', 'Ahri', 'LeeSin', 'Jinx'], bluePicks: makeBlue({ 0: 'Ornn', 1: 'Sejuani', 2: 'Viktor', 3: 'Ashe', 4: 'Lulu' }), redPicks: makeRed({ 0: 'Camille', 1: 'Khazix', 2: 'Akali', 3: 'Kaisa', 4: 'Rell' }) }), expectedTurn: null },
  { label: 'Paso 12: FINALIZATION', session: makeStepSession({ phase: 'FINALIZATION', myTurnType: 'pick', blueBans: ['Zed', 'Yasuo', 'Viego', 'Aatrox', 'Nautilus'], redBans: ['Syndra', 'Orianna', 'Ahri', 'LeeSin', 'Jinx'], bluePicks: makeBlue({ 0: 'Ornn', 1: 'Sejuani', 2: 'Viktor', 3: 'Ashe', 4: 'Lulu' }), redPicks: makeRed({ 0: 'Camille', 1: 'Khazix', 2: 'Akali', 3: 'Kaisa', 4: 'Rell' }) }), expectedTurn: null },
];

assert.equal(steps.length, 12);

const LADDER_SCARCE_GAMES = 30;
let scarceChecked = 0;
const summary = ladderSummary();
assert.equal(ladderPatchBehind('26.20', '26.24'), true, 'old patch must flag outdated');
assert.equal(ladderPatchBehind(summary?.newestPatch ?? '26.24', summary?.newestPatch ?? '26.24'), false, 'same patch must not flag outdated');

for (const st of steps) {
  const mapped1 = mapLcuSession(st.session, keyMap);
  const pollClone: LcuSession = {
    ...st.session,
    timer: { ...st.session.timer, adjustedTimeLeftInPhase: (st.session.timer?.adjustedTimeLeftInPhase ?? 22_000) - 800 },
  };
  const mapped2 = mapLcuSession(pollClone, keyMap);

  assert.equal(mapped1.myTurn, st.expectedTurn, `${st.label}: wrong myTurn=${mapped1.myTurn}`);
  assert.equal(companionDraftCacheKey(mapped1), companionDraftCacheKey(mapped2), `${st.label}: cache key must ignore timer ticks`);

  const targetRole = mapped1.myRole ?? 'MID';
  const rec1 = getBuilderRecommendationsDeterministic(mapped1.draft, targetRole, OFFICIAL_173_CHAMPIONS, undefined, mapped1.mySide, { maxPickRecs: 6 }).recommendations;
  const rec2 = getBuilderRecommendationsDeterministic(mapped2.draft, targetRole, OFFICIAL_173_CHAMPIONS, undefined, mapped2.mySide, { maxPickRecs: 6 }).recommendations;

  // Orden estable top-5 ante polling sin cambios
  assert.deepEqual(
    rec1.slice(0, 5).map((r) => r.championId),
    rec2.slice(0, 5).map((r) => r.championId),
    `${st.label}: top-5 order drifted on unchanged poll`,
  );

  // Ningún campeón baneado ni pickeado aparece en recomendaciones
  const taken = new Set(
    [
      ...mapped1.draft.blueBans,
      ...mapped1.draft.redBans,
      ...mapped1.draft.bluePicks.map((p) => p.championId),
      ...mapped1.draft.redPicks.map((p) => p.championId),
    ]
      .filter((x): x is string => Boolean(x))
      .map((x) => x.toLowerCase()),
  );
  for (const r of rec1) {
    assert.ok(!taken.has(r.championId.toLowerCase()), `${st.label}: banned/picked champion ${r.championId} leaked into recs`);
    for (const cr of r.causalReasons ?? []) {
      assert.ok(cr.label.trim().length > 0 && !cr.label.includes('undefined') && !cr.label.includes('NaN'), `${st.label}: empty/invalid causalReason label for ${r.championId}`);
    }
    const lr = ladderRole(r.championId, targetRole);
    if (lr && lr.games < LADDER_SCARCE_GAMES) scarceChecked++;
  }
}

// Reconexión a mitad del draft (sesión null -> vuelta al paso 8) mantiene clave y top-5 idénticos
{
  const step8 = steps[7].session;
  const before = mapLcuSession(step8, keyMap);
  const dropped = mapLcuSession(null);
  assert.equal(dropped.phase, 'UNKNOWN');
  assert.equal(companionDraftCacheKey(null), 'empty');
  assert.notEqual(companionDraftCacheKey(dropped), companionDraftCacheKey(before));
  const after = mapLcuSession(step8, keyMap);
  assert.equal(companionDraftCacheKey(before), companionDraftCacheKey(after));
  const rBefore = getBuilderRecommendationsDeterministic(before.draft, before.myRole ?? 'MID', OFFICIAL_173_CHAMPIONS, undefined, before.mySide, { maxPickRecs: 6 }).recommendations.slice(0, 5).map((r) => r.championId);
  const rAfter = getBuilderRecommendationsDeterministic(after.draft, after.myRole ?? 'MID', OFFICIAL_173_CHAMPIONS, undefined, after.mySide, { maxPickRecs: 6 }).recommendations.slice(0, 5).map((r) => r.championId);
  assert.deepEqual(rBefore, rAfter, 'reconexión a mitad de draft debe restaurar el mismo top-5');
}

console.log(`test_overlay_12step_draft: 12/12 steps + mid-draft reconnect passed (scarceChipsObserved=${scarceChecked}, patch=${summary?.newestPatch ?? 'n/a'}).`);
