/**
 * Regresión: el overlay no mostraba recomendaciones cuando el usuario ya tenía un campeón en hover (su slot quedaba "ocupado" para el motor).
 * - Un campeón en hover (pick NO bloqueado) no ocupa el slot del draft: las recomendaciones son idénticas a las de "sin hover" y el hover se expone aparte.
 * - Con el pick bloqueado el slot sí queda ocupado.
 * - El hover no cambia la clave de caché del draft (no recalcula el motor por cada hover).
 * - Sin posición asignada (normal/blind) myRole queda null y roleSource null: el overlay ofrece selector de rol y deduce el rol del campeón.
 */
import assert from 'node:assert/strict';
import { companionDraftCacheKey, mapLcuSession, type LcuSession } from '../src/companion/lcuMapper';
import { getBuilderRecommendationsDeterministic } from '../src/engines/autonomousDraftEngine';
import { OFFICIAL_173_CHAMPIONS } from '../src/utils/officialChampionsData';
import { STATIC_CHAMPION_KEY_TO_ID } from '../src/utils/championNumericKeys';

const keyMap = new Map<number, string>(); for (const [k, id] of Object.entries(STATIC_CHAMPION_KEY_TO_ID)) keyMap.set(Number(k), id as string);
const AHRI = 103;
const session = (o: { champ: number; locked: boolean; positions?: boolean; withActions?: boolean }): LcuSession => ({
  localPlayerCellId: 2, timer: { phase: 'BAN_PICK', adjustedTimeLeftInPhase: 20000 },
  myTeam: [0, 1, 2, 3, 4].map((c) => ({ cellId: c, team: 1, assignedPosition: o.positions === false ? '' : ['top', 'jungle', 'middle', 'bottom', 'utility'][c], championId: c === 2 ? o.champ : 0, championPickIntent: 0 })),
  theirTeam: [5, 6, 7, 8, 9].map((c) => ({ cellId: c, team: 2, assignedPosition: '', championId: c < 7 ? 20 + c : 0 })),
  bans: { myTeamBans: [], theirTeamBans: [] },
  actions: o.withActions === false ? [] : [[{ id: 1, actorCellId: 2, type: 'pick', championId: o.champ, completed: o.locked, isInProgress: !o.locked, isAllyAction: true }]],
} as unknown as LcuSession);

const none = mapLcuSession(session({ champ: 0, locked: false }), keyMap);
const hover = mapLcuSession(session({ champ: AHRI, locked: false }), keyMap);
const locked = mapLcuSession(session({ champ: AHRI, locked: true }), keyMap);

assert.equal(hover.myPickLocked, false); assert.equal(hover.myHoverChampionId, 'Ahri');
assert.equal(hover.draft.bluePicks[2].championId, null, 'el hover no ocupa el slot del draft');
assert.equal(hover.allies.find((a) => a.isMe)?.championId, 'Ahri', 'el tablero sigue mostrando el hover');
assert.equal(locked.myPickLocked, true); assert.equal(locked.draft.bluePicks[2].championId, 'Ahri', 'bloqueado sí ocupa el slot');
assert.equal(companionDraftCacheKey(hover), companionDraftCacheKey(none), 'el hover no cambia la clave de caché');
assert.notEqual(companionDraftCacheKey(locked), companionDraftCacheKey(none));

const rec = (st: typeof hover) => getBuilderRecommendationsDeterministic(st.draft, st.myRole!, OFFICIAL_173_CHAMPIONS, undefined, st.mySide, { maxPickRecs: 6 }).recommendations.map((r) => r.championId);
assert.ok(rec(hover).length >= 4, 'con hover debe haber recomendaciones');
assert.deepEqual(rec(hover), rec(none), 'con hover las recomendaciones son las mismas que sin hover');

// sin acciones en la sesión (demo/clientes antiguos): comportamiento heredado, un campeón propio cuenta como bloqueado
assert.equal(mapLcuSession(session({ champ: AHRI, locked: false, withActions: false }), keyMap).myPickLocked, true);

// sin posición asignada
const noPos = mapLcuSession(session({ champ: AHRI, locked: false, positions: false }), keyMap);
assert.equal(noPos.myRole, null); assert.equal(noPos.roleSource, null);
assert.equal(hover.roleSource, 'lcu');
console.log('test_overlay_hover_role: OK');
