/**
 * Barrido amplio de drafts legales: verifica invariantes estructurales, ausencia de errores
 * de legalidad, ausencia de NaN, coherencia vista táctica ↔ motor y cero fuga de roles ocultos.
 */
import {
  applyAction,
  buildTacticalView,
  openRolesOf,
  recommendDecision,
  validateDraft,
} from '../src/engines/decision';
import { OFFICIAL_173_CHAMPIONS } from '../src/utils/officialChampionsData';
import { buildBoardStateAtTurn } from '../src/utils/banEvaluationEngine';
import { formatReplaySlotRole, resolveReplayActedChampion } from '../src/utils/replaySnapshot';
import { DRAFT_ORDER, DraftState, Role } from '../src/types';

let failed = 0;
const ok = (cond: boolean, msg: string) => {
  if (!cond) {
    failed++;
    console.error('✗', msg);
  }
};

const ROLES: Role[] = ['TOP', 'JUNGLE', 'MID', 'ADC', 'SUPPORT'];
const makeEmptyDraft = (playerSide: 'BLUE' | 'RED' = 'BLUE'): DraftState => ({
  bluePicks: ROLES.map(role => ({ championId: null, role, isAssigned: false })),
  redPicks: ROLES.map(role => ({ championId: null, role, isAssigned: false })),
  blueBans: [],
  redBans: [],
  turnIndex: 0,
  playerSide,
});

function mk(
  blue: Array<[string, Role, boolean?]>,
  red: Array<[string, Role, boolean?]>,
  bb: string[],
  rb: string[],
  turnIndex: number,
  playerSide: 'BLUE' | 'RED' = 'BLUE'
): DraftState {
  const d = makeEmptyDraft(playerSide);
  blue.forEach(([id, role, conf], i) => {
    const s = d.bluePicks.find(x => x.role === role)!;
    s.championId = id;
    s.isAssigned = conf !== false;
    s.pickNumber = i + 1;
  });
  red.forEach(([id, role, conf], i) => {
    const s = d.redPicks.find(x => x.role === role)!;
    s.championId = id;
    s.isAssigned = conf !== false;
    s.pickNumber = i + 1;
  });
  d.blueBans = [...bb];
  d.redBans = [...rb];
  d.turnIndex = turnIndex;
  return d;
}

const scenarios: Array<{ name: string; draft: DraftState }> = [
  { name: 'Apertura vacía B1 ban', draft: makeEmptyDraft('BLUE') },
  {
    name: 'Primer pick Azul sin picks en tablero',
    draft: mk([], [], ['Zed', 'Yone', 'Aatrox'], ['Syndra', 'Camille', 'Sion'], 6, 'BLUE'),
  },
  {
    name: 'Flex rival sin confirmar 1 (Taliyah)',
    draft: mk([['Orianna', 'MID', true]], [['Taliyah', 'JUNGLE', false]], ['Zed', 'Yone', 'Aatrox'], ['Syndra', 'Camille', 'Sion'], 8, 'BLUE'),
  },
  {
    name: 'Dos flex rivales sin confirmar (Zaahen + Taliyah)',
    draft: mk([['Nocturne', 'JUNGLE', true]], [['Zaahen', 'TOP', false], ['Taliyah', 'JUNGLE', false]], ['Zed', 'Yone', 'Aatrox'], ['Syndra', 'Jax', 'Camille'], 9, 'BLUE'),
  },
  {
    name: 'Segunda fase de bans con bot parcial',
    draft: mk(
      [['Jax', 'TOP', true], ['Sejuani', 'JUNGLE', true], ['Orianna', 'MID', true]],
      [['Renekton', 'TOP', true], ['LeeSin', 'JUNGLE', true], ['Ahri', 'MID', true]],
      ['Zed', 'Yone', 'Aatrox'],
      ['Syndra', 'Camille', 'Sion'],
      12,
      'BLUE'
    ),
  },
  {
    name: 'Cierre R5 Rojo con composición completa rival',
    draft: mk(
      [['Ornn', 'TOP', true], ['Nocturne', 'JUNGLE', true], ['Galio', 'MID', true], ['Jinx', 'ADC', true], ['Lulu', 'SUPPORT', true]],
      [['Renekton', 'TOP', true], ['Vi', 'JUNGLE', true], ['Viktor', 'MID', true], ['Kaisa', 'ADC', true]],
      ['Zed', 'Yone', 'LeBlanc', 'Braum', 'Poppy'],
      ['Syndra', 'Camille', 'Sion', 'Nautilus', 'Thresh'],
      19,
      'RED'
    ),
  },
];

// 1) Sweep de escenarios curados
for (const sc of scenarios) {
  const issues = validateDraft(sc.draft, OFFICIAL_173_CHAMPIONS);
  ok(issues.length === 0, `[${sc.name}] draft base legal (${issues.join('; ')})`);
  const rep = recommendDecision(sc.draft, OFFICIAL_173_CHAMPIONS, { preset: 'RAPIDO' });
  const tv = buildTacticalView(rep);
  ok(Boolean(rep.best && tv), `[${sc.name}] devuelve best y TacticalView`);
  if (rep.best && tv) {
    ok(Number.isFinite(rep.best.searchValue) && Number.isFinite(rep.best.immediateValue), `[${sc.name}] valores finitos`);
    ok(rep.currentValue.overall >= 0 && rep.currentValue.overall <= 100, `[${sc.name}] currentValue en rango 0-100`);
    ok(tv.championId === rep.best.action.championId, `[${sc.name}] coherencia TacticalView ↔ best`);
    const nextState = applyAction(sc.draft, rep.best.action);
    ok(nextState !== null && validateDraft(nextState, OFFICIAL_173_CHAMPIONS).length === 0, `[${sc.name}] acción recomendada produce estado legal`);
    if (rep.best.action.kind === 'BAN' && rep.best.banKind === 'PREVENTIVA_INCIERTA') {
      ok(rep.best.classification !== 'SUPERIOR' && tv.verdict !== 'CLARA', `[${sc.name}] ban preventivo no se declara SUPERIOR/CLARA`);
    }
    const unconfRed = rep.state.sides.RED.picks.filter(p => !p.roleConfirmed);
    ok(unconfRed.every(p => p.role === 'UNKNOWN'), `[${sc.name}] picks sin confirmar exponen role=UNKNOWN`);
    if (unconfRed.length > 0) {
      ok(openRolesOf(sc.draft, 'RED').length === 5 - rep.state.sides.RED.picks.filter(p => p.roleConfirmed).length, `[${sc.name}] openRolesOf conserva roles sin confirmar`);
    }
  }
}

// 2) Simulación completa de 2 drafts legales de 20 turnos (Blue y Red) usando el motor
for (const playerSide of ['BLUE', 'RED'] as const) {
  let simDraft = makeEmptyDraft(playerSide);
  let steps = 0;
  for (let turn = 0; turn < DRAFT_ORDER.length; turn++) {
    const rep = recommendDecision(simDraft, OFFICIAL_173_CHAMPIONS, { preset: 'RAPIDO' });
    ok(Boolean(rep.best), `[Sim ${playerSide} T${turn + 1}] recomendación no nula`);
    if (!rep.best) break;
    const tv = buildTacticalView(rep);
    ok(Boolean(tv && tv.championId === rep.best.action.championId), `[Sim ${playerSide} T${turn + 1}] vista táctica coherente`);
    const next = applyAction(simDraft, rep.best.action);
    ok(next !== null, `[Sim ${playerSide} T${turn + 1}] applyAction válido`);
    if (!next) break;
    ok(validateDraft(next, OFFICIAL_173_CHAMPIONS).length === 0, `[Sim ${playerSide} T${turn + 1}] sin duplicados ni ilegalidades`);
    simDraft = next;
    steps++;
  }
  ok(steps === DRAFT_ORDER.length, `[Sim ${playerSide}] completó los 20 turnos legales (${steps}/20)`);

  // Verificar replay turno por turno sobre el draft completo
  for (let t = 0; t < DRAFT_ORDER.length; t++) {
    const bAt = buildBoardStateAtTurn(simDraft, t + 1);
    const acted = resolveReplayActedChampion({
      boardAtTurn: bAt,
      turnMeta: DRAFT_ORDER[t],
      step: t,
      logEntry: null,
    });
    ok(Boolean(acted?.championId), `[Replay ${playerSide} T${t + 1}] campeón reconstruido`);
    ok(
      bAt.bluePicks.concat(bAt.redPicks).every(s => formatReplaySlotRole(s).length > 0),
      `[Replay ${playerSide} T${t + 1}] formato de rol seguro`
    );
  }
}

if (failed > 0) {
  console.error(`\n${failed} verificación(es) fallida(s) en el barrido de drafts legales`);
  process.exit(1);
}
console.log(`\nLegal draft sweep OK (${scenarios.length} escenarios + 2 drafts completos de 20 turnos).`);
