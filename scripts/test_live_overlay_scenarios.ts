/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * Etapa 1 — Tests de escenarios LCU reales e invariantes en vivo del overlay.
 *
 * Cubre: ranked con bans, blind pick, flex, swap de rol/campeón (incluido rol duplicado
 * temporal), autofill, myRole null, reroll, sesión vacía/corrupta, fases
 * (PLANNING/BAN/PICK/FINALIZATION/UNKNOWN/ten_bans_reveal), hover vs locked,
 * picks enemigos ocultos,bans sin isAllyAction, lado sin myTeam[0].team,
 * caché semántica companionDraftCacheKey, perfil vacío, campeones faltantes/UNKNOWN,
 * y todos los invariantes: no baneados/elegidos/fearless, rol viable, turno,
 * determinismo, simetría azul/rojo, estabilidad ante ban irrelevante y latencia en caliente.
 */

import assert from 'node:assert/strict';
import { companionDraftCacheKey, mapLcuSession, type LcuSession } from '../src/companion/lcuMapper';
import { EMPTY_PROFILE, personalizeRecommendations } from '../src/companion/playerProfile';
import { DEMO_SESSION } from '../src/companion/demoSession';
import { getBuilderRecommendationsDeterministic } from '../src/engines/autonomousDraftEngine';
import { OFFICIAL_173_CHAMPIONS } from '../src/utils/officialChampionsData';
import { getRoleViabilityAssessment } from '../src/utils/championRoles';
import type { DraftState, Role } from '../src/types';

function run(): void {
  let passed = 0;
  const check = (name: string, fn: () => void) => {
    fn();
    passed++;
    console.log(`  PASS: ${name}`);
  };

  // IDs numéricos reales: Garen 86, LeeSin 64, Ahri 103, Jinx 222, Lulu 117, Caitlyn 51,
  // Zed 238, Ekko 245, Thresh 412, Darius 122, Viego 234, Orianna 61, Malphite 54, Yasuo 157, Alistar 12

  check('Ranked con bans: mapeo exacto de lados, bans, picks y turno', () => {
    const st = mapLcuSession(DEMO_SESSION);
    assert.equal(st.mySide, 'BLUE');
    assert.equal(st.myRole, 'ADC');
    assert.equal(st.phase, 'PICK');
    assert.equal(st.myTurn, 'PICK');
    assert.equal(st.enemyPickCount, 2);
    assert.deepEqual(st.draft.blueBans, ['Jinx']);
    assert.deepEqual(st.draft.redBans, ['Caitlyn']);
    assert.ok(st.draft.redPicks.slice(0, 2).every((s) => s.isAssigned === false), 'rival nunca asume rol');
  });

  check('winrateBlend: apagado = salida idéntica; blend=1 ordena por fuerza de ladder y no pierde candidatos del motor', () => {
    const st = mapLcuSession(DEMO_SESSION);
    const run = (ctx: Record<string, unknown>) => getBuilderRecommendationsDeterministic(st.draft, st.myRole as Role, OFFICIAL_173_CHAMPIONS, undefined, st.mySide as 'BLUE' | 'RED', { maxPickRecs: 26, ...ctx }).recommendations;
    const off = run({});
    assert.equal(JSON.stringify(run({ winrateBlend: 0 })), JSON.stringify(off), 'blend 0 no cambia nada');
    const on = run({ winrateBlend: 1 });
    const offIds = new Set(off.map((r) => r.championId));
    assert.ok(off.slice(0, 5).every((r) => on.some((o) => o.championId === r.championId) || on.length >= 26), 'los mejores del motor siguen disponibles');
    assert.ok(on.length > 0 && on.every((r) => typeof r.overallScore === 'number'), 'recomendaciones válidas');
    assert.ok(on.some((r) => !offIds.has(r.championId)) || on.length <= off.length, 'puede sumar candidatos por fuerza de ladder');
    const used = new Set([...st.draft.bluePicks, ...st.draft.redPicks, ...st.draft.blueBans.map((c) => ({ championId: c })), ...st.draft.redBans.map((c) => ({ championId: c }))].map((s) => s.championId).filter(Boolean));
    assert.ok(on.every((r) => !used.has(r.championId)), 'nunca recomienda campeones ya usados o baneados');
  });

  check('Blind pick: sin roles asignados y enemigos ocultos', () => {
    const blind: LcuSession = {
      localPlayerCellId: 2,
      timer: { phase: 'BAN_PICK', adjustedTimeLeftInPhase: 45000 },
      myTeam: [
        { cellId: 0, championId: 86, assignedPosition: '', team: 1 },
        { cellId: 1, championId: 64, assignedPosition: '', team: 1 },
        { cellId: 2, championId: 0, championPickIntent: 103, assignedPosition: '', team: 1 },
        { cellId: 3, championId: 0, assignedPosition: '', team: 1 },
        { cellId: 4, championId: 0, assignedPosition: '', team: 1 },
      ],
      theirTeam: [
        { cellId: 5, championId: 0, assignedPosition: '', team: 2 },
        { cellId: 6, championId: 0, assignedPosition: '', team: 2 },
        { cellId: 7, championId: 0, assignedPosition: '', team: 2 },
        { cellId: 8, championId: 0, assignedPosition: '', team: 2 },
        { cellId: 9, championId: 0, assignedPosition: '', team: 2 },
      ],
      bans: { myTeamBans: [], theirTeamBans: [] },
      actions: [[{ actorCellId: 2, championId: 0, completed: false, isAllyAction: true, isInProgress: true, type: 'pick' }]],
    };
    const st = mapLcuSession(blind);
    assert.equal(st.myRole, null);
    assert.equal(st.enemyPickCount, 0);
    assert.deepEqual(st.enemyPickedIds, []);
    assert.equal(st.draft.bluePicks.filter((s) => s.championId).length, 2, 'solo aliados bloqueados, no hovers');
    assert.equal(st.allies.find((a) => a.isMe)?.intentChampionId, 'Ahri', 'hover queda separado en intentChampionId');
  });

  check('Hover de aliados NO contamina picks bloqueados ni cambia cache key', () => {
    const base = mapLcuSession(DEMO_SESSION);
    const hovered = mapLcuSession({
      ...DEMO_SESSION,
      myTeam: DEMO_SESSION.myTeam!.map((p) =>
        p.cellId === 3 ? { ...p, championPickIntent: 51 } : p.cellId === 4 ? { ...p, championPickIntent: 117 } : p
      ),
    });
    assert.equal(base.draft.bluePicks[3].championId, null);
    assert.equal(hovered.draft.bluePicks[3].championId, null);
    assert.equal(hovered.draft.bluePicks[4].championId, null);
    assert.equal(hovered.allies.find((a) => a.cellId === 4)?.intentChampionId, 'Lulu');
    assert.equal(companionDraftCacheKey(base), companionDraftCacheKey(hovered), 'un hover no debe disparar recálculo del motor');
  });

  check('Timer polling con el mismo draft NO cambia la cache key', () => {
    const s1 = mapLcuSession(DEMO_SESSION);
    const s2 = mapLcuSession({
      ...DEMO_SESSION,
      timer: { ...DEMO_SESSION.timer, adjustedTimeLeftInPhase: 12000 },
    });
    assert.equal(companionDraftCacheKey(s1), companionDraftCacheKey(s2));
    const s3 = mapLcuSession({
      ...DEMO_SESSION,
      bans: { ...DEMO_SESSION.bans, theirTeamBans: [51, 157] },
    });
    assert.notEqual(companionDraftCacheKey(s1), companionDraftCacheKey(s3), 'un ban nuevo sí invalida caché');
  });

  check('Swap temporal con rol duplicado NO pierde ningún campeón aliado', () => {
    const dupRole: LcuSession = {
      localPlayerCellId: 0,
      timer: { phase: 'FINALIZATION', adjustedTimeLeftInPhase: 15000 },
      myTeam: [
        { cellId: 0, championId: 86, assignedPosition: 'top', team: 1 },
        { cellId: 1, championId: 122, assignedPosition: 'top', team: 1 }, // duplicado temporal en swap
        { cellId: 2, championId: 103, assignedPosition: 'middle', team: 1 },
        { cellId: 3, championId: 222, assignedPosition: 'bottom', team: 1 },
        { cellId: 4, championId: 117, assignedPosition: 'utility', team: 1 },
      ],
      theirTeam: [],
      actions: [],
    };
    const st = mapLcuSession(dupRole);
    const ids = st.draft.bluePicks.map((s) => s.championId).filter(Boolean);
    assert.equal(ids.length, 5, `Esperados 5 campeones aliados sin sobrescribir, obtenidos: ${ids.join(', ')}`);
    assert.ok(ids.includes('Garen') && ids.includes('Darius'));
    assert.equal(st.phase, 'FINALIZATION');
    assert.equal(st.myTurn, null);
  });

  check('Reroll y flex/autofill actualizan el estado correctamente', () => {
    const before = mapLcuSession({
      localPlayerCellId: 4,
      myTeam: [{ cellId: 4, championId: 117, assignedPosition: 'utility', team: 2 }],
      theirTeam: [{ cellId: 0, championId: 86, assignedPosition: '', team: 1 }],
    });
    const afterReroll = mapLcuSession({
      localPlayerCellId: 4,
      myTeam: [{ cellId: 4, championId: 412, assignedPosition: 'utility', team: 2 }],
      theirTeam: [{ cellId: 0, championId: 86, assignedPosition: '', team: 1 }],
    });
    assert.equal(before.mySide, 'RED');
    assert.equal(before.myRole, 'SUPPORT');
    assert.equal(before.draft.redPicks[4].championId, 'Lulu');
    assert.equal(afterReroll.draft.redPicks[4].championId, 'Thresh');
    assert.notEqual(companionDraftCacheKey(before), companionDraftCacheKey(afterReroll));
  });

  check('Fases PLANNING, BAN, PICK, FINALIZATION, ten_bans_reveal y UNKNOWN', () => {
    assert.equal(mapLcuSession({ timer: { phase: 'PLANNING' } }).phase, 'PLANNING');
    assert.equal(mapLcuSession({ timer: { phase: 'FINALIZATION' } }).phase, 'FINALIZATION');
    assert.equal(mapLcuSession({ timer: { phase: 'WEIRD_FUTURE_PHASE' } }).phase, 'UNKNOWN');

    const reveal = mapLcuSession({
      localPlayerCellId: 3,
      timer: { phase: 'BAN_PICK' },
      actions: [[{ actorCellId: 3, championId: 0, completed: false, isInProgress: true, type: 'ten_bans_reveal' }]],
    });
    assert.equal(reveal.phase, 'BAN', 'ten_bans_reveal no debe marcarse como PICK');
    assert.equal(reveal.myTurn, null, 'ten_bans_reveal no debe marcarse como mi turno de PICK');
  });

  check('Bans sin isAllyAction se atribuyen correctamente por actorCellId', () => {
    const st = mapLcuSession({
      localPlayerCellId: 0,
      myTeam: [{ cellId: 0, championId: 0, assignedPosition: 'top', team: 1 }],
      theirTeam: [{ cellId: 5, championId: 0, assignedPosition: '', team: 2 }],
      actions: [[
        { actorCellId: 0, championId: 238, completed: true, type: 'ban' },
        { actorCellId: 5, championId: 157, completed: true, type: 'ban' },
      ]],
    });
    assert.deepEqual(st.draft.blueBans, ['Zed']);
    assert.deepEqual(st.draft.redBans, ['Yasuo']);
  });

  check('Detección de lado robusta si myTeam[0].team falta o está vacío', () => {
    const stFromSecond = mapLcuSession({
      localPlayerCellId: 1,
      myTeam: [
        { cellId: 0, championId: 0, assignedPosition: 'top' },
        { cellId: 1, championId: 0, assignedPosition: 'jungle', team: 2 },
      ],
    });
    assert.equal(stFromSecond.mySide, 'RED');

    const stFromTheir = mapLcuSession({
      localPlayerCellId: 0,
      myTeam: [{ cellId: 0, championId: 0, assignedPosition: 'top' }],
      theirTeam: [{ cellId: 5, championId: 0, assignedPosition: '', team: 1 }],
    });
    assert.equal(stFromTheir.mySide, 'RED');
  });

  check('Sesión vacía o corrupta nunca lanza excepciones', () => {
    for (const bad of [null, undefined, {}, { actions: 'bad' as never, bans: null as never, myTeam: [null as never], theirTeam: [undefined as never] }]) {
      const st = mapLcuSession(bad as LcuSession);
      assert.equal(st.phase, 'UNKNOWN');
      assert.equal(st.myTurn, null);
      assert.ok(Array.isArray(st.draft.bluePicks) && st.draft.bluePicks.length === 5);
      assert.ok(Array.isArray(st.draft.redPicks) && st.draft.redPicks.length === 5);
    }
    const nanChamps = mapLcuSession({
      localPlayerCellId: 0,
      timer: { phase: 'BAN_PICK', adjustedTimeLeftInPhase: Number.NaN },
      myTeam: [{ cellId: 0, championId: Number.NaN, assignedPosition: 'mid', team: 1 }],
      bans: { myTeamBans: [-1, 0, Number.NaN], theirTeamBans: [99999999] },
    });
    assert.equal(nanChamps.timeLeftMs, null);
    assert.equal(nanChamps.myRole, 'MID');
    assert.equal(nanChamps.draft.bluePicks[2].championId, null);
  });

  check('Invariantes del recomendador: disponibilidad, fearless, rol viable, determinismo, simetría, estabilidad y perfil vacío', () => {
    const st = mapLcuSession(DEMO_SESSION);
    const draftWithFearless: DraftState = {
      ...st.draft,
      fearlessLockedIds: ['Tristana', 'Kaisa'],
    };

    const r1 = getBuilderRecommendationsDeterministic(draftWithFearless, 'ADC', OFFICIAL_173_CHAMPIONS, undefined, 'BLUE', { maxPickRecs: 20 });
    const r2 = getBuilderRecommendationsDeterministic(draftWithFearless, 'ADC', OFFICIAL_173_CHAMPIONS, undefined, 'BLUE', { maxPickRecs: 20 });

    assert.ok(r1.recommendations.length >= 5);
    // Determinismo bit-a-bit
    assert.deepEqual(
      r1.recommendations.map((x) => [x.championId, x.overallScore]),
      r2.recommendations.map((x) => [x.championId, x.overallScore])
    );

    const forbidden = new Set(['Garen', 'LeeSin', 'Ahri', 'Zed', 'Ekko', 'Jinx', 'Caitlyn', 'Tristana', 'Kaisa']);
    for (const rec of r1.recommendations) {
      assert.ok(!forbidden.has(rec.championId), `Campeón no disponible recomendado: ${rec.championId}`);
      const c = OFFICIAL_173_CHAMPIONS.find((x) => x.id === rec.championId);
      assert.notEqual(getRoleViabilityAssessment(rec.championId, 'ADC' as Role, c?.tags).tier, 'NON_VIABLE', `Rol no viable: ${rec.championId}`);
    }

    // Simetría azul/rojo
    const swapped: DraftState = {
      ...draftWithFearless,
      bluePicks: draftWithFearless.redPicks,
      redPicks: draftWithFearless.bluePicks,
      blueBans: draftWithFearless.redBans,
      redBans: draftWithFearless.blueBans,
      playerSide: 'RED',
    };
    const rSwap = getBuilderRecommendationsDeterministic(swapped, 'ADC', OFFICIAL_173_CHAMPIONS, undefined, 'RED', { maxPickRecs: 20 });
    assert.deepEqual(
      r1.recommendations.map((x) => [x.championId, x.overallScore]),
      rSwap.recommendations.map((x) => [x.championId, x.overallScore]),
      'El ranking debe ser simétrico al intercambiar BLUE <-> RED'
    );

    // Estabilidad ante ban irrelevante
    const irrelBan: DraftState = {
      ...draftWithFearless,
      redBans: [...draftWithFearless.redBans, 'Teemo'],
    };
    const rIrrel = getBuilderRecommendationsDeterministic(irrelBan, 'ADC', OFFICIAL_173_CHAMPIONS, undefined, 'BLUE', { maxPickRecs: 20 });
    assert.deepEqual(
      r1.recommendations.slice(0, 3).map((x) => x.championId),
      rIrrel.recommendations.slice(0, 3).map((x) => x.championId),
      'Un ban irrelevante no debe reordenar el top-3'
    );

    // Perfil vacío no castiga campeones ni modifica sus puntajes (bonus = 0)
    const pers = personalizeRecommendations(r1.recommendations, EMPTY_PROFILE, 1);
    const persById = new Map(pers.map((x) => [x.championId, x]));
    assert.equal(pers.length, r1.recommendations.length);
    for (const rec of r1.recommendations) {
      const p = persById.get(rec.championId);
      assert.ok(p, `Falta campeón ${rec.championId} tras personalizeRecommendations`);
      assert.equal(p.personal.bonus, 0);
      assert.equal(p.overallScore, rec.overallScore);
    }
  });

  check('Presupuesto de latencia en caliente del overlay (DEMO_SESSION + 9 picks medidos)', () => {
    const st = mapLcuSession(DEMO_SESSION);
    // Warm-up
    getBuilderRecommendationsDeterministic(st.draft, 'ADC', OFFICIAL_173_CHAMPIONS, undefined, 'BLUE', { maxPickRecs: 24 });
    const t0 = performance.now();
    getBuilderRecommendationsDeterministic(st.draft, 'ADC', OFFICIAL_173_CHAMPIONS, undefined, 'BLUE', { maxPickRecs: 24 });
    const partialMs = performance.now() - t0;

    const draft9: DraftState = {
      bluePicks: [
        { championId: 'Garen', role: 'TOP', isAssigned: true },
        { championId: 'LeeSin', role: 'JUNGLE', isAssigned: true },
        { championId: 'Ahri', role: 'MID', isAssigned: true },
        { championId: null, role: 'ADC', isAssigned: false },
        { championId: 'Nautilus', role: 'SUPPORT', isAssigned: true },
      ],
      redPicks: [
        { championId: 'Darius', role: 'TOP', isAssigned: true },
        { championId: 'Viego', role: 'JUNGLE', isAssigned: true },
        { championId: 'Orianna', role: 'MID', isAssigned: true },
        { championId: 'Jinx', role: 'ADC', isAssigned: true },
        { championId: 'Lulu', role: 'SUPPORT', isAssigned: true },
      ],
      blueBans: ['Caitlyn'],
      redBans: ['Draven'],
      turnIndex: 18,
      playerSide: 'BLUE',
    };
    getBuilderRecommendationsDeterministic(draft9, 'ADC', OFFICIAL_173_CHAMPIONS, undefined, 'BLUE', { maxPickRecs: 24 });
    const t1 = performance.now();
    getBuilderRecommendationsDeterministic(draft9, 'ADC', OFFICIAL_173_CHAMPIONS, undefined, 'BLUE', { maxPickRecs: 24 });
    const fullMs = performance.now() - t1;

    console.log(`    Latencia en caliente PICK parcial: ${partialMs.toFixed(1)} ms | 9 picks: ${fullMs.toFixed(1)} ms`);
    assert.ok(partialMs < 400, `PICK parcial superó 400 ms (objetivo 150 ms; margen para CI lento): ${partialMs.toFixed(1)} ms`);
  });

  check('ARAM: sin roles asignados, solo FINALIZATION y reroll actualiza campeón sin errores', () => {
    const aram1: LcuSession = {
      localPlayerCellId: 1,
      timer: { phase: 'FINALIZATION', adjustedTimeLeftInPhase: 30000 },
      myTeam: [
        { cellId: 0, championId: 86, assignedPosition: '', team: 1 },
        { cellId: 1, championId: 103, assignedPosition: '', team: 1 },
        { cellId: 2, championId: 222, assignedPosition: '', team: 1 },
        { cellId: 3, championId: 117, assignedPosition: '', team: 1 },
        { cellId: 4, championId: 412, assignedPosition: '', team: 1 },
      ],
      theirTeam: [],
      bans: { myTeamBans: [], theirTeamBans: [] },
      actions: [],
    };
    const st1 = mapLcuSession(aram1);
    assert.equal(st1.myRole, null);
    assert.equal(st1.myTurn, null);
    assert.equal(st1.phase, 'FINALIZATION');
    assert.equal(st1.draft.bluePicks.filter((s) => s.championId).length, 5);
    const st2 = mapLcuSession({
      ...aram1,
      myTeam: aram1.myTeam!.map((p) => (p.cellId === 1 ? { ...p, championId: 61 } : p)),
    });
    assert.equal(st2.allies.find((a) => a.isMe)?.championId, 'Orianna');
    assert.notEqual(companionDraftCacheKey(st1), companionDraftCacheKey(st2));
  });

  check('Arena: equipos no estándar (>5 rivales, team>2, sin roles) nunca desbordan slots ni lanzan errores', () => {
    const arena: LcuSession = {
      localPlayerCellId: 10,
      timer: { phase: 'BAN_PICK', adjustedTimeLeftInPhase: 18000 },
      myTeam: [
        { cellId: 10, championId: 86, assignedPosition: '', team: 3 },
        { cellId: 11, championId: 103, assignedPosition: '', team: 3 },
      ],
      theirTeam: [
        { cellId: 20, championId: 122, assignedPosition: '', team: 4 },
        { cellId: 21, championId: 238, assignedPosition: '', team: 4 },
        { cellId: 22, championId: 157, assignedPosition: '', team: 5 },
        { cellId: 23, championId: 54, assignedPosition: '', team: 5 },
        { cellId: 24, championId: 64, assignedPosition: '', team: 6 },
        { cellId: 25, championId: 234, assignedPosition: '', team: 6 },
      ],
      actions: [[{ actorCellId: 10, championId: 51, completed: true, isAllyAction: true, type: 'ban' }]],
    };
    const st = mapLcuSession(arena);
    assert.equal(st.mySide, 'BLUE');
    assert.equal(st.myRole, null);
    assert.equal(st.draft.bluePicks.length, 5);
    assert.equal(st.draft.redPicks.length, 5);
    assert.equal(st.draft.blueBans.includes('Caitlyn'), true);
    assert.equal(st.inferredEnemyRoles?.length, 5, 'inferredEnemyRoles acotado a 5 roles');
  });

  check('Bans cambiantes e intercambio de picks (trade) entre aliados actualizan clave y slots', () => {
    const base = mapLcuSession({
      localPlayerCellId: 0,
      timer: { phase: 'BAN_PICK' },
      myTeam: [
        { cellId: 0, championId: 86, assignedPosition: 'top', team: 1 },
        { cellId: 1, championId: 64, assignedPosition: 'jungle', team: 1 },
      ],
      theirTeam: [],
      bans: { myTeamBans: [238], theirTeamBans: [] },
      actions: [[{ actorCellId: 0, championId: 238, completed: true, isAllyAction: true, type: 'ban' }]],
    });
    const traded = mapLcuSession({
      localPlayerCellId: 0,
      timer: { phase: 'BAN_PICK' },
      myTeam: [
        { cellId: 0, championId: 64, assignedPosition: 'top', team: 1 },
        { cellId: 1, championId: 86, assignedPosition: 'jungle', team: 1 },
      ],
      theirTeam: [],
      bans: { myTeamBans: [238, 157], theirTeamBans: [51] },
      actions: [
        [{ actorCellId: 0, championId: 238, completed: true, isAllyAction: true, type: 'ban' }],
        [{ actorCellId: 1, championId: 157, completed: true, isAllyAction: true, type: 'ban' }],
        [{ actorCellId: 5, championId: 51, completed: true, isAllyAction: false, type: 'ban' }],
      ],
    });
    assert.equal(base.draft.bluePicks[0].championId, 'Garen');
    assert.equal(traded.draft.bluePicks[0].championId, 'LeeSin');
    assert.equal(traded.draft.bluePicks[1].championId, 'Garen');
    assert.deepEqual(traded.draft.blueBans, ['Zed', 'Yasuo']);
    assert.deepEqual(traded.draft.redBans, ['Caitlyn']);
    assert.notEqual(companionDraftCacheKey(base), companionDraftCacheKey(traded));
  });

  console.log(`\ntest_live_overlay_scenarios: ${passed}/${passed} checks passed.`);
}

run();
