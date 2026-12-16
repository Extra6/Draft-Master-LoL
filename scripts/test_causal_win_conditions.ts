/**
 * Pruebas estructurales y causales de scoring:
 *  - Simetría 2v2 bot lane desde perspectiva SUPPORT vs ADC
 *  - Condiciones de victoria ejecutables vs draft parcial (<4) y contradicciones confirmadas (>=4)
 *  - Acoplamiento profundo jungla–líneas (INVADE_SKIRMISHER / FARM_SCALER / jungla rival abierta)
 *  - No doble conteo en CompositionLedger y cotas de mechanicalAssessment
 *
 * Ejecutar: npx tsx scripts/test_causal_win_conditions.ts (también dentro de npm run test:decision)
 */
import assert from 'node:assert/strict';
import { OFFICIAL_173_CHAMPIONS as ROSTER } from '../src/utils/officialChampionsData';
import { Role, DraftSlot, DraftState } from '../src/types';
import { calculateLaneValue } from '../src/utils/laneValueEngine';
import {
  analyzeJungleLaneDependencies,
  evaluateCompositionValue,
  evaluateWinConditionSystem,
  identifyTeamWinConditions,
  TeamCompositionParticipant,
} from '../src/utils/compositionValueEngine';
import { computeTeamStrategicState } from '../src/engines/strategicStateEngine';
import { mechanicalAssessment } from '../src/engines/decision/evaluator';

let failed = 0;
const ok = (cond: boolean, msg: string) => {
  console.log(`${cond ? 'PASS' : 'FAIL'}  ${msg}`);
  if (!cond) failed++;
};

const ROLES: Role[] = ['TOP', 'JUNGLE', 'MID', 'ADC', 'SUPPORT'];
const mkDraft = (blue: [string, Role][], red: [string, Role][]): DraftState => {
  const b: DraftSlot[] = ROLES.map(role => ({ championId: null, role, isAssigned: false }));
  const r: DraftSlot[] = ROLES.map(role => ({ championId: null, role, isAssigned: false }));
  blue.forEach(([id, role], i) => {
    const s = b.find(x => x.role === role)!;
    s.championId = id;
    s.isAssigned = true;
    s.pickNumber = i + 1;
  });
  red.forEach(([id, role], i) => {
    const s = r.find(x => x.role === role)!;
    s.championId = id;
    s.isAssigned = true;
    s.pickNumber = i + 1;
  });
  return { bluePicks: b, redPicks: r, blueBans: [], redBans: [], turnIndex: 20, playerSide: 'BLUE' } as DraftState;
};

// 1. Simetría 2v2 Bot Lane para SUPPORT con allyAdc/opponentAdc vs perspectiva ADC
{
  const adcPersp = calculateLaneValue({
    ally: { championId: 'Draven', role: 'ADC' },
    opponent: { championId: 'KogMaw', role: 'ADC' },
    allySupport: { championId: 'Nautilus', role: 'SUPPORT' },
    opponentSupport: { championId: 'Sona', role: 'SUPPORT' },
  }).laneValue;

  const supPersp = calculateLaneValue({
    ally: { championId: 'Nautilus', role: 'SUPPORT' },
    opponent: { championId: 'Sona', role: 'SUPPORT' },
    allyAdc: { championId: 'Draven', role: 'ADC' },
    opponentAdc: { championId: 'KogMaw', role: 'ADC' },
  }).laneValue;

  const supOtherAdc = calculateLaneValue({
    ally: { championId: 'Nautilus', role: 'SUPPORT' },
    opponent: { championId: 'Sona', role: 'SUPPORT' },
    allyAdc: { championId: 'KogMaw', role: 'ADC' },
    opponentAdc: { championId: 'Draven', role: 'ADC' },
  }).laneValue;

  ok(
    adcPersp === supPersp,
    `Simetría 2v2 bot: SUPPORT con ADCs devuelve exactamente lo mismo que ADC con supports (${supPersp} === ${adcPersp})`
  );
  ok(
    supPersp !== supOtherAdc && supPersp > supOtherAdc,
    `Perspectiva SUPPORT refleja el matchup del compañero ADC (Draven+Nautilus=${supPersp} > KogMaw+Nautilus=${supOtherAdc})`
  );
}

// 2. Win conditions ejecutables vs draft parcial (<4) y contradicciones confirmadas (>=4)
{
  // 2a. Poke expuesto sin desenganche ante doble dive en >=4 picks
  const pokeAlly: TeamCompositionParticipant[] = [
    { championId: 'Corki', role: 'TOP' },
    { championId: 'Nidalee', role: 'JUNGLE' },
    { championId: 'Xerath', role: 'MID' },
    { championId: 'Ziggs', role: 'ADC' },
  ];
  const diveEnemy: TeamCompositionParticipant[] = [
    { championId: 'Camille', role: 'TOP' },
    { championId: 'Nocturne', role: 'JUNGLE' },
    { championId: 'LeBlanc', role: 'MID' },
  ];
  const pokeSys = evaluateWinConditionSystem(pokeAlly, diveEnemy);
  const pokePlan = pokeSys.plans.find(p => p.winCondition === 'POKE_SIEGE');
  ok(
    pokeSys.conflicts.some(c => c.id.startsWith('POKE_SIEGE_EXPOSED_VS_ENGAGE_')),
    'Poke/asedio sin desenganche frente a multi-dive en >=4 picks registra POKE_SIEGE_EXPOSED_VS_ENGAGE'
  );
  ok(
    Boolean(pokePlan && !pokePlan.realizable),
    'POKE_SIEGE queda no realizable cuando no tiene pelado ante multi-dive enemigo'
  );

  // 2b. Hypercarry expuesto: <4 picks marca herramienta pendiente, >=4 picks marca conflicto
  const partialCarryAlly: TeamCompositionParticipant[] = [
    { championId: 'Garen', role: 'TOP' },
    { championId: 'Graves', role: 'JUNGLE' },
    { championId: 'Jinx', role: 'ADC' },
  ];
  const partialSys = evaluateWinConditionSystem(partialCarryAlly, diveEnemy);
  ok(
    !partialSys.conflicts.some(c => c.id.startsWith('HYPERCARRY_EXPOSED_MULTI_DIVE_')) &&
      partialSys.missingExecutionTools.some(m => /pendiente/i.test(m)),
    'En draft parcial (<4) el hypercarry sin pelado aún señala información pendiente en slots abiertos, no trampa irreversible'
  );

  const lateCarryAlly: TeamCompositionParticipant[] = [
    ...partialCarryAlly,
    { championId: 'Viktor', role: 'MID' },
  ];
  const lateSys = evaluateWinConditionSystem(lateCarryAlly, diveEnemy);
  ok(
    lateSys.conflicts.some(c => c.id.startsWith('HYPERCARRY_EXPOSED_MULTI_DIVE_')),
    'En 4+ picks el hypercarry sin cobertura ante multi-dive dispara HYPERCARRY_EXPOSED_MULTI_DIVE'
  );

  // 2c. Control de zona alrededor de objetivos sin DPS sostenido a épicos
  const zoneNoDpsAlly: TeamCompositionParticipant[] = [
    { championId: 'Braum', role: 'TOP' },
    { championId: 'Ivern', role: 'JUNGLE' },
    { championId: 'Anivia', role: 'MID' },
    { championId: 'Taliyah', role: 'SUPPORT' },
  ];
  const zoneSys = evaluateWinConditionSystem(zoneNoDpsAlly, diveEnemy);
  ok(
    zoneSys.conflicts.some(c => c.id.startsWith('OBJECTIVE_ZONE_NO_EPIC_DPS_')),
    'Control de zona sin DPS sostenido contra épicos en 4+ picks dispara OBJECTIVE_ZONE_NO_EPIC_DPS'
  );

  // 2d. StrategicStateEngine integra conflictos sistémicos en coherencia y win conditions
  const stratPoke = computeTeamStrategicState({
    allyTeam: pokeAlly,
    enemyTeam: diveEnemy,
    side: 'BLUE',
    roster: ROSTER,
  });
  ok(
    stratPoke.identity.contradictions.some(c => /poke|asedio|desenganche/i.test(c)),
    'computeTeamStrategicState expone el conflicto de poke expuesto en identity.contradictions'
  );
  const pokeAssess = stratPoke.winConditions.find(w => w.winCondition === 'POKE_SIEGE');
  ok(
    Boolean(pokeAssess && pokeAssess.status !== 'VIABLE'),
    `POKE_SIEGE no aparece como VIABLE cuando el sistema detecta conflicto (${pokeAssess?.status})`
  );
}

// 3. Acoplamiento profundo jungla–líneas
{
  // 3a. INVADE_SKIRMISHER con prioridad MID + adyacente vs sin prioridad de escolta
  const invadeSupported = analyzeJungleLaneDependencies(
    [
      { championId: 'Darius', role: 'TOP' },
      { championId: 'LeeSin', role: 'JUNGLE' },
      { championId: 'Syndra', role: 'MID' },
      { championId: 'Caitlyn', role: 'ADC' },
    ],
    [
      { championId: 'Kayle', role: 'TOP' },
      { championId: 'Kassadin', role: 'MID' },
    ]
  );
  ok(
    invadeSupported.events.some(e => e.id.startsWith('JG_INVADE_SUPPORTED_BY_PRIO_')),
    'INVADE_SKIRMISHER con MID + líneas de prioridad registra sinergia JG_INVADE_SUPPORTED_BY_PRIO'
  );

  const invadeUnsupported = analyzeJungleLaneDependencies(
    [
      { championId: 'Kayle', role: 'TOP' },
      { championId: 'LeeSin', role: 'JUNGLE' },
      { championId: 'Kassadin', role: 'MID' },
      { championId: 'Smolder', role: 'ADC' },
    ],
    [
      { championId: 'Darius', role: 'TOP' },
      { championId: 'Orianna', role: 'MID' },
      { championId: 'Draven', role: 'ADC' },
    ]
  );
  ok(
    invadeUnsupported.events.some(e => e.id.startsWith('JG_INVADE_NO_LANE_PRIO_')),
    'INVADE_SKIRMISHER sin escolta en MID/lados adyacentes registra fricción JG_INVADE_NO_LANE_PRIO'
  );

  // 3b. FARM_SCALER con líneas codiciosas sin prioridad vs invasor confirmado vs jungla rival abierta
  const scalerSquad: TeamCompositionParticipant[] = [
    { championId: 'Kayle', role: 'TOP' },
    { championId: 'Karthus', role: 'JUNGLE' },
    { championId: 'Kassadin', role: 'MID' },
    { championId: 'Smolder', role: 'ADC' },
  ];
  const scalerVsInvader = analyzeJungleLaneDependencies(scalerSquad, [
    { championId: 'LeeSin', role: 'JUNGLE' },
    { championId: 'Syndra', role: 'MID' },
  ]);
  const invaderEvt = scalerVsInvader.events.find(e => e.id.startsWith('JG_SCALER_EXPOSED_NO_PRIO_'));
  ok(
    Boolean(invaderEvt && invaderEvt.shift <= -3.0),
    `FARM_SCALER + líneas pasivas frente a invasor rival dispara severidad completa (${invaderEvt?.shift})`
  );

  const scalerOpenJg = analyzeJungleLaneDependencies(scalerSquad, [
    { championId: 'Syndra', role: 'MID' },
  ]);
  ok(
    scalerOpenJg.events.some(e => e.id.startsWith('JG_GREEDY_TRIO_EXPOSED_EARLY_')),
    'FARM_SCALER + líneas pasivas con jungla rival aún abierta dispara advertencia condicional JG_GREEDY_TRIO_EXPOSED_EARLY'
  );
}

// 4. No doble conteo y cotas simétricas de evidencia mecánica
{
  const comp = evaluateCompositionValue({
    allyTeam: [
      { championId: 'Garen', role: 'TOP' },
      { championId: 'KhaZix', role: 'JUNGLE' },
      { championId: 'Zed', role: 'MID' },
      { championId: 'Lucian', role: 'ADC' },
      { championId: 'Pyke', role: 'SUPPORT' },
    ],
    enemyTeam: [{ championId: 'Malphite', role: 'TOP' }],
  });
  assert.ok(comp.compositionValue >= 0 && comp.compositionValue <= 100);
  const dmgPenalties = comp.trace.filter(t => t.accepted && t.mechanicalEventId === 'DAMAGE_PROFILE_RESISTANCE' && t.netShift < 0);
  ok(dmgPenalties.length <= 1, `Sin doble penalización de daño mono-AD (${dmgPenalties.length} evento)`);

  const draft = mkDraft(
    [['Yasuo', 'MID'], ['Malphite', 'TOP'], ['Jinx', 'ADC']],
    [['Poppy', 'JUNGLE'], ['Morgana', 'SUPPORT'], ['Ahri', 'MID']]
  );
  const mBlue = mechanicalAssessment(draft, 'BLUE');
  const mRed = mechanicalAssessment(draft, 'RED');
  ok(
    Math.abs(mBlue.net) <= 3.0 && Math.abs(mBlue.net + mRed.net) < 0.01,
    `Evidencia mecánica acotada ±3 y suma cero simétrica (BLUE=${mBlue.net}, RED=${mRed.net})`
  );

  // Early tempo blocked by stallers when closing tools absent
  const earlyPlans = identifyTeamWinConditions(
    [
      { championId: 'Renekton', role: 'TOP' },
      { championId: 'Elise', role: 'JUNGLE' },
      { championId: 'Pantheon', role: 'MID' },
    ],
    [
      { championId: 'Anivia', role: 'MID' },
      { championId: 'Sivir', role: 'ADC' },
    ]
  );
  const earlyWc = earlyPlans.find(p => p.winCondition === 'EARLY_TEMPO_SNOWBALL');
  ok(
    Boolean(earlyWc && !earlyWc.realizable && earlyWc.limitations.some(l => /limpieza rival/i.test(l))),
    'EARLY_TEMPO_SNOWBALL sin asedio ni dive ante doble anti-snowball queda bloqueado causalmente'
  );

  // 5. Inmunidad a CC y guardias por habilidad en ANTI_DIVE_PEEL, DISENGAGE_COUNTER_ENGAGE y ZONE_CONTROL
  const wcAllies: TeamCompositionParticipant[] = [
    { championId: 'Poppy', role: 'TOP' },
    { championId: 'Maokai', role: 'JUNGLE' },
    { championId: 'Anivia', role: 'MID' },
    { championId: 'Jinx', role: 'ADC' },
    { championId: 'Janna', role: 'SUPPORT' },
  ];
  const baselineZone = identifyTeamWinConditions(wcAllies, [{ championId: 'Garen', role: 'TOP' }])
    .find(p => p.winCondition === 'ZONE_CONTROL')!.score;

  for (const id of ['Ornn', 'Fiora', 'KSante', 'Warwick', 'Vi']) {
    const plans = identifyTeamWinConditions(wcAllies, [{ championId: id, role: 'TOP' }]);
    const antiDive = plans.find(p => p.winCondition === 'ANTI_DIVE_PEEL')!;
    const disengage = plans.find(p => p.winCondition === 'DISENGAGE_COUNTER_ENGAGE')!;
    const zone = plans.find(p => p.winCondition === 'ZONE_CONTROL')!;
    ok(
      !antiDive.counterEvidence.some(e => e.includes(id)) &&
      !disengage.counterEvidence.some(e => e.includes(id)) &&
      zone.score === baselineZone,
      `${id} (protección/unstoppable puntual) no se promueve a inmunidad global ni penaliza ZONE_CONTROL`
    );
  }

  const olafPlans = identifyTeamWinConditions(wcAllies, [{ championId: 'Olaf', role: 'TOP' }]);
  const olafAnti = olafPlans.find(p => p.winCondition === 'ANTI_DIVE_PEEL')!;
  const olafDis = olafPlans.find(p => p.winCondition === 'DISENGAGE_COUNTER_ENGAGE')!;
  const olafZone = olafPlans.find(p => p.winCondition === 'ZONE_CONTROL')!;
  ok(
    olafAnti.counterEvidence.some(e => e.includes('Olaf (R)')) &&
    olafDis.counterEvidence.some(e => e.includes('Olaf (R)')) &&
    olafZone.score === baselineZone - 10,
    'Olaf (R) con inmunidad sostenida real sí contrarresta ANTI_DIVE_PEEL, DISENGAGE_COUNTER_ENGAGE y ZONE_CONTROL'
  );
}

console.log(failed ? `\n${failed} prueba(s) estructural(es) fallaron` : '\nTodas las pruebas estructurales pasaron');
process.exit(failed ? 1 : 0);
