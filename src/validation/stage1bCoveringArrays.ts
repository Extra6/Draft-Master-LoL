import assert from 'node:assert/strict';
import { OFFICIAL_173_CHAMPIONS } from '../utils/officialChampionsData';
import { ALL_ROLES, getRoleViabilityAssessment } from '../utils/championRoles';
import { getChampionCapabilities } from '../utils/championCapabilities';
import { getChampionLaneProfile } from '../utils/championLaneProfiles';
import { getAbilityEffectProfile } from '../utils/abilityEffectProfiles';
import { evaluateCompositionValue } from '../utils/compositionValueEngine';
import { scanBoardInteractions } from '../engines/interactions';
import { evaluateAllMechanicalInteractions } from '../utils/mechanicalInteractions';
import { mechanicalAssessment, realizedValue } from '../engines/decision/evaluator';
import { recommendDecision } from '../engines/decision';
import { createSeededRng } from './stage1bProperties';
import type { Champion, DraftSlot, DraftState, Role } from '../types';

export interface CoverageDimensionSummary {
  dimension: string;
  universeType: string;
  totalPossible: number;
  covered: number;
  coveragePct: number;
  executedChecks: number;
  uncoveredCount: number;
  uncoveredSamples: string[];
  notes?: string;
}

export interface CoveringArraysReport {
  generatedAt: string;
  fullDraftsGenerated: number;
  partialDraftsGenerated: number;
  totalDraftStatesEvaluated: number;
  elapsedMs: number;
  invariantsPassed: boolean;
  dimensions: CoverageDimensionSummary[];
}

const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, '');
const unorderedKey = (a: string, b: string) => (a < b ? `${a}|${b}` : `${b}|${a}`);

const DERIVER_KINDS = [
  'DESPLAZAMIENTO_A_BORDE',
  'ESTAMPA_EN_TERRENO',
  'HABILITACION_AEREA',
  'ZONA_Y_PERIMETRO',
  'SALVACION_POR_BAJA',
  'CADENA_DE_CONTROL',
  'INTERCEPTACION_DE_DESPLAZAMIENTO',
  'CASTIGO_DE_CRUCE',
  'PARADA_DE_CONTROL',
] as const;

const THREAT_RESPONSE_CLASSES = [
  'DASH_VS_ANTI_DASH_ZONE',
  'DASH_VS_GROUNDING',
  'HARD_CC_VS_TOTAL_IMMUNITY',
  'HARD_CC_VS_SPELL_SHIELD',
  'HARD_CC_VS_PARRY',
  'NON_AIRBORNE_CC_VS_CLEANSE',
  'CHANNEL_ULT_VS_INTERRUPT',
  'SHIELD_VS_SHIELD_BREAK',
  'BURST_VS_INVULNERABILITY_OR_DEATH_DELAY',
] as const;

const ARCHETYPES = [
  'FRONTLINE_TANK',
  'AOE_ENGAGE',
  'POKE_SIEGE',
  'HYPERCARRY_PROTECT',
  'SPLIT_DUELIST',
  'ANTI_DIVE_PEEL',
  'PICK_HOOK',
] as const;

function championArchetypes(champId: string): string[] {
  const cap = getChampionCapabilities(champId);
  const lane = getChampionLaneProfile(champId);
  const ap = getAbilityEffectProfile(champId, champId);
  const out: string[] = [];
  if (cap.utility.inflatedResistancesTank) out.push('FRONTLINE_TANK');
  if (cap.offensive.hasAOEInitiation) out.push('AOE_ENGAGE');
  if (lane.poke === 'HIGH' || lane.poke === 'VERY_HIGH' || ap.pokeProfile?.hasLongRangePoke) out.push('POKE_SIEGE');
  if (cap.offensive.isOnHitHypercarry || cap.utility.hasEnchanterSteroid || cap.defensive.hasAllyRescue) out.push('HYPERCARRY_PROTECT');
  if (lane.sideLanePressure === 'HIGH' || lane.sideLanePressure === 'VERY_HIGH') out.push('SPLIT_DUELIST');
  if (cap.crowdControl.hasDisengagePeel || cap.crowdControl.createsAntiDashZone || cap.defensive.hasAllyRescue) out.push('ANTI_DIVE_PEEL');
  if (cap.crowdControl.hasHook) out.push('PICK_HOOK');
  return out;
}

function teamArchetypes(teamIds: string[]): string[] {
  const set = new Set<string>();
  for (const id of teamIds) {
    for (const a of championArchetypes(id)) set.add(a);
  }
  return [...set];
}

function classifyThreatResponses(attackerId: string, defenderId: string, out: Set<string>) {
  const capA = getChampionCapabilities(attackerId);
  const capD = getChampionCapabilities(defenderId);
  const apA = getAbilityEffectProfile(attackerId, attackerId);
  const apD = getAbilityEffectProfile(defenderId, defenderId);

  const dHasHardCc = Boolean(
    capD.crowdControl.hasKnockup || capD.crowdControl.hasSuppression || capD.crowdControl.hasHook ||
    capD.crowdControl.hasPointAndClickCC ||
    apD.appliesStates.some(s => ['STUN', 'ROOT', 'KNOCKUP', 'DISPLACEMENT', 'SUPPRESSION', 'CHARM', 'FEAR', 'TAUNT'].includes(s.state))
  );
  const dHasNonAirborneCc = apD.appliesStates.some(s => ['STUN', 'ROOT', 'SUPPRESSION', 'CHARM', 'FEAR', 'TAUNT', 'SLOW'].includes(s.state));

  if (capA.mobility.hasDashes && capD.crowdControl.createsAntiDashZone) out.add('DASH_VS_ANTI_DASH_ZONE');
  if (capA.mobility.hasDashes && capD.crowdControl.hasGrounding) out.add('DASH_VS_GROUNDING');
  if (dHasHardCc && apA.ccImmunity?.type === 'TOTAL_IMMUNITY') out.add('HARD_CC_VS_TOTAL_IMMUNITY');
  if (dHasHardCc && (capA.defensive.hasSpellShield || apA.spellShield)) out.add('HARD_CC_VS_SPELL_SHIELD');
  if (dHasHardCc && apA.ccImmunity?.type === 'SPELL_PARRY') out.add('HARD_CC_VS_PARRY');
  if (dHasNonAirborneCc && apA.ccImmunity?.type === 'CLEANSE') out.add('NON_AIRBORNE_CC_VS_CLEANSE');
  if ((capA.offensive.isChanneledUlt || apA.channeledSpell) && dHasHardCc) out.add('CHANNEL_ULT_VS_INTERRUPT');
  if ((capD.defensive.hasPassiveShield || apD.appliesStates.some(s => s.state === 'SHIELD')) && (capA.offensive.hasShieldBreak || apA.shieldBreak)) {
    out.add('SHIELD_VS_SHIELD_BREAK');
  }
  if ((capD.offensive.hasDelayedExecute || capD.offensive.hasAOEInitiation) && (capA.defensive.hasInvulnerability || capA.defensive.hasDeathPrevention || apA.hasDeathDelay)) {
    out.add('BURST_VS_INVULNERABILITY_OR_DEATH_DELAY');
  }
}

export function runStage1BCoveringArrays(opts: { seed?: number; maxRounds?: number } = {}): CoveringArraysReport {
  const t0 = Date.now();
  const seed = opts.seed ?? 20261213;
  const maxRounds = opts.maxRounds ?? 2100;
  const rng = createSeededRng(seed + 404);

  const champMap = new Map<string, Champion>(OFFICIAL_173_CHAMPIONS.map(c => [c.id, c]));

  // Pools por rol respetando tiers viables (PRIMARY_STANDARD | VIABLE_FLEX)
  const viableByRole = new Map<Role, string[]>();
  const viableChampRoleSet = new Set<string>();
  const flexChamps = new Map<string, Role[]>();
  for (const r of ALL_ROLES) viableByRole.set(r, []);

  for (const c of OFFICIAL_173_CHAMPIONS) {
    const rolesForChamp: Role[] = [];
    for (const r of ALL_ROLES) {
      const tier = getRoleViabilityAssessment(c.id, r).tier;
      if (tier === 'PRIMARY_STANDARD' || tier === 'VIABLE_FLEX') {
        viableByRole.get(r)!.push(c.id);
        viableChampRoleSet.add(`${c.id}@${r}`);
        rolesForChamp.push(r);
      }
    }
    if (rolesForChamp.length >= 2) flexChamps.set(c.id, rolesForChamp);
  }

  // Universos combinatorios
  const allMatchupsByRole = new Map<Role, Array<[string, string]>>();
  const allMatchupKeys = new Set<string>();
  for (const r of ALL_ROLES) {
    const list = viableByRole.get(r)!;
    const pairs: Array<[string, string]> = [];
    for (let i = 0; i < list.length; i++) {
      for (let j = i + 1; j < list.length; j++) {
        pairs.push([list[i], list[j]]);
        allMatchupKeys.add(`${r}:${unorderedKey(list[i], list[j])}`);
      }
    }
    allMatchupsByRole.set(r, pairs);
  }

  const allBotSynergyKeys = new Set<string>();
  for (const adc of viableByRole.get('ADC')!) {
    for (const sup of viableByRole.get('SUPPORT')!) {
      if (adc !== sup) allBotSynergyKeys.add(`${adc}+${sup}`);
    }
  }

  const roleCompatibleAllyKeys = new Set<string>();
  for (let ri = 0; ri < ALL_ROLES.length; ri++) {
    for (let rj = ri + 1; rj < ALL_ROLES.length; rj++) {
      for (const a of viableByRole.get(ALL_ROLES[ri])!) {
        for (const b of viableByRole.get(ALL_ROLES[rj])!) {
          if (a !== b) roleCompatibleAllyKeys.add(unorderedKey(a, b));
        }
      }
    }
  }

  const totalTheoreticalPairs = (OFFICIAL_173_CHAMPIONS.length * (OFFICIAL_173_CHAMPIONS.length - 1)) / 2;
  const totalRoleArchetypePairs = ALL_ROLES.length * (ALL_ROLES.length - 1) / 2; // 10 pares de roles
  const allFlexRoleKeys = new Set<string>();
  for (const [id, roles] of flexChamps) {
    for (const r of roles) allFlexRoleKeys.add(`${id}@${r}`);
  }

  // Estructuras de cobertura observada
  const coveredChamps = new Set<string>();
  const coveredChampRoles = new Set<string>();
  const coveredFlexRoles = new Set<string>();
  const coveredMatchups = new Set<string>();
  const coveredBotSynergies = new Set<string>();
  const coveredRoleSynergyKinds = new Set<string>();
  const coveredAllyPairs = new Set<string>();
  const coveredEnemyPairs = new Set<string>();
  const coveredDeriverKinds = new Set<string>();
  const coveredMechInteractionTypes = new Set<string>();
  const coveredThreatResponses = new Set<string>();
  const coveredArchetypeMatchups = new Set<string>();
  const coveredAllyArchetypeCombos = new Set<string>();

  // Descubrir cuántas interactionTypes existen en el motor (muestra amplia + drafts)
  const interactionSampleDrafts = new Set<string>();
  void interactionSampleDrafts;

  // Cobertura greedy guiada: en cada ronda, intentar seleccionar pares no cubiertos para cada rol sin colisión
  const uncoveredMatchupsList = new Map<Role, Array<[string, string]>>();
  for (const r of ALL_ROLES) {
    const arr = [...allMatchupsByRole.get(r)!];
    // barajar determinísticamente para evitar sesgo alfabético
    for (let i = arr.length - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1));
      [arr[i], arr[j]] = [arr[j], arr[i]];
    }
    uncoveredMatchupsList.set(r, arr);
  }
  const matchupCursor = new Map<Role, number>(ALL_ROLES.map(r => [r, 0]));

  // Cola de sinergias ADC+SUPPORT para maximizar pares de bot lane
  const botPairsList = [...allBotSynergyKeys];
  for (let i = botPairsList.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [botPairsList[i], botPairsList[j]] = [botPairsList[j], botPairsList[i]];
  }
  let botCursor = 0;

  // Drafts semilla dirigidos para garantizar mecanismos de nicho (Renata+Kalista, Yasuo+Malphite, Anivia+Vayne, Veigar+Alistar, Poppy vs Lucian, Fiora vs Leona, Renekton vs Shen)
  const anchorDrafts: Array<{
    blue: Array<{ championId: string; role: Role; roleConfirmed: boolean }>;
    red: Array<{ championId: string; role: Role; roleConfirmed: boolean }>;
  }> = [
    {
      blue: [
        { championId: 'Malphite', role: 'TOP', roleConfirmed: true },
        { championId: 'Trundle', role: 'JUNGLE', roleConfirmed: true },
        { championId: 'Yasuo', role: 'MID', roleConfirmed: true },
        { championId: 'Kalista', role: 'ADC', roleConfirmed: true },
        { championId: 'Renata', role: 'SUPPORT', roleConfirmed: true },
      ],
      red: [
        { championId: 'Poppy', role: 'TOP', roleConfirmed: true },
        { championId: 'LeeSin', role: 'JUNGLE', roleConfirmed: true },
        { championId: 'Veigar', role: 'MID', roleConfirmed: true },
        { championId: 'Lucian', role: 'ADC', roleConfirmed: true },
        { championId: 'Alistar', role: 'SUPPORT', roleConfirmed: true },
      ],
    },
    {
      blue: [
        { championId: 'Vayne', role: 'TOP', roleConfirmed: true },
        { championId: 'Sejuani', role: 'JUNGLE', roleConfirmed: true },
        { championId: 'Anivia', role: 'MID', roleConfirmed: true },
        { championId: 'Ashe', role: 'ADC', roleConfirmed: true },
        { championId: 'Braum', role: 'SUPPORT', roleConfirmed: true },
      ],
      red: [
        { championId: 'Fiora', role: 'TOP', roleConfirmed: true },
        { championId: 'Briar', role: 'JUNGLE', roleConfirmed: true },
        { championId: 'Cassiopeia', role: 'MID', roleConfirmed: true },
        { championId: 'Sivir', role: 'ADC', roleConfirmed: true },
        { championId: 'Leona', role: 'SUPPORT', roleConfirmed: true },
      ],
    },
    {
      blue: [
        { championId: 'Olaf', role: 'TOP', roleConfirmed: true },
        { championId: 'JarvanIV', role: 'JUNGLE', roleConfirmed: true },
        { championId: 'Malzahar', role: 'MID', roleConfirmed: true },
        { championId: 'Jinx', role: 'ADC', roleConfirmed: true },
        { championId: 'Blitzcrank', role: 'SUPPORT', roleConfirmed: true },
      ],
      red: [
        { championId: 'Gangplank', role: 'TOP', roleConfirmed: true },
        { championId: 'Kindred', role: 'JUNGLE', roleConfirmed: true },
        { championId: 'Sylas', role: 'MID', roleConfirmed: true },
        { championId: 'Xayah', role: 'ADC', roleConfirmed: true },
        { championId: 'Shen', role: 'SUPPORT', roleConfirmed: true },
      ],
    },
    {
      blue: [
        { championId: 'Renekton', role: 'TOP', roleConfirmed: true },
        { championId: 'Skarner', role: 'JUNGLE', roleConfirmed: true },
        { championId: 'Orianna', role: 'MID', roleConfirmed: true },
        { championId: 'Caitlyn', role: 'ADC', roleConfirmed: true },
        { championId: 'Milio', role: 'SUPPORT', roleConfirmed: true },
      ],
      red: [
        { championId: 'Gragas', role: 'TOP', roleConfirmed: true },
        { championId: 'Nocturne', role: 'JUNGLE', roleConfirmed: true },
        { championId: 'Fizz', role: 'MID', roleConfirmed: true },
        { championId: 'Kaisa', role: 'ADC', roleConfirmed: true },
        { championId: 'Thresh', role: 'SUPPORT', roleConfirmed: true },
      ],
    },
  ];

  // Track used counts so every champ and flex role gets visited fairly
  const roleVisitCounts = new Map<string, number>();
  let fullDraftsGenerated = 0;

  const evaluateFullDraft = (
    blue: Array<{ championId: string; role: Role; roleConfirmed: boolean }>,
    red: Array<{ championId: string; role: Role; roleConfirmed: boolean }>,
    computeDeepInteractions: boolean
  ) => {
    fullDraftsGenerated++;
    const comp = evaluateCompositionValue({ allyTeam: blue, enemyTeam: red, lightweight: true });
    assert.ok(Number.isFinite(comp.compositionValue), 'CoveringArray finite compositionValue');

    const blueIds = blue.map(x => x.championId);
    const redIds = red.map(x => x.championId);
    const scan = scanBoardInteractions(blueIds, redIds, { max: 40 });
    assert.ok(Number.isFinite(scan.strategicImportance), 'CoveringArray finite strategicImportance');
    for (const inter of scan.relevant) coveredDeriverKinds.add(inter.kind);

    if (computeDeepInteractions) {
      const draftState: DraftState = {
        bluePicks: blue.map(p => ({ championId: p.championId, role: p.role, isAssigned: true })),
        redPicks: red.map(p => ({ championId: p.championId, role: p.role, isAssigned: true })),
        blueBans: [],
        redBans: [],
        turnIndex: 20,
        playerSide: 'BLUE',
      };
      const ma = mechanicalAssessment(draftState, 'BLUE');
      assert.ok(Number.isFinite(ma.net), 'CoveringArray finite mechanicalAssessment');

      for (let i = 0; i < 5; i++) {
        for (let j = i + 1; j < 5; j++) {
          for (const rel of evaluateAllMechanicalInteractions(champMap.get(blueIds[i])!, champMap.get(blueIds[j])!, 'ALLY')) {
            coveredMechInteractionTypes.add(rel.interactionType);
          }
          for (const rel of evaluateAllMechanicalInteractions(champMap.get(redIds[i])!, champMap.get(redIds[j])!, 'ALLY')) {
            coveredMechInteractionTypes.add(rel.interactionType);
          }
        }
        for (const rId of redIds) {
          for (const rel of evaluateAllMechanicalInteractions(champMap.get(blueIds[i])!, champMap.get(rId)!, 'ENEMY')) {
            coveredMechInteractionTypes.add(rel.interactionType);
          }
        }
      }
    }

    // Cobertura combinatoria
    for (let i = 0; i < 5; i++) {
      const b = blue[i];
      const r = red[i];
      coveredChamps.add(b.championId);
      coveredChamps.add(r.championId);
      if (viableChampRoleSet.has(`${b.championId}@${b.role}`)) coveredChampRoles.add(`${b.championId}@${b.role}`);
      if (viableChampRoleSet.has(`${r.championId}@${r.role}`)) coveredChampRoles.add(`${r.championId}@${r.role}`);
      if (allFlexRoleKeys.has(`${b.championId}@${b.role}`)) coveredFlexRoles.add(`${b.championId}@${b.role}`);
      if (allFlexRoleKeys.has(`${r.championId}@${r.role}`)) coveredFlexRoles.add(`${r.championId}@${r.role}`);
      if (b.role === r.role && allMatchupKeys.has(`${b.role}:${unorderedKey(b.championId, r.championId)}`)) {
        coveredMatchups.add(`${b.role}:${unorderedKey(b.championId, r.championId)}`);
      }
    }

    const bAdc = blue.find(x => x.role === 'ADC')?.championId;
    const bSup = blue.find(x => x.role === 'SUPPORT')?.championId;
    const rAdc = red.find(x => x.role === 'ADC')?.championId;
    const rSup = red.find(x => x.role === 'SUPPORT')?.championId;
    if (bAdc && bSup && allBotSynergyKeys.has(`${bAdc}+${bSup}`)) coveredBotSynergies.add(`${bAdc}+${bSup}`);
    if (rAdc && rSup && allBotSynergyKeys.has(`${rAdc}+${rSup}`)) coveredBotSynergies.add(`${rAdc}+${rSup}`);

    for (let i = 0; i < 5; i++) {
      for (let j = i + 1; j < 5; j++) {
        coveredAllyPairs.add(unorderedKey(blue[i].championId, blue[j].championId));
        coveredAllyPairs.add(unorderedKey(red[i].championId, red[j].championId));
        const rPair = blue[i].role < blue[j].role ? `${blue[i].role}+${blue[j].role}` : `${blue[j].role}+${blue[i].role}`;
        coveredRoleSynergyKinds.add(rPair);
      }
      for (let j = 0; j < 5; j++) {
        coveredEnemyPairs.add(unorderedKey(blue[i].championId, red[j].championId));
        classifyThreatResponses(blue[i].championId, red[j].championId, coveredThreatResponses);
        classifyThreatResponses(red[j].championId, blue[i].championId, coveredThreatResponses);
      }
    }

    const archBlue = teamArchetypes(blueIds);
    const archRed = teamArchetypes(redIds);
    for (let i = 0; i < archBlue.length; i++) {
      for (let j = i + 1; j < archBlue.length; j++) coveredAllyArchetypeCombos.add(unorderedKey(archBlue[i], archBlue[j]));
    }
    for (let i = 0; i < archRed.length; i++) {
      for (let j = i + 1; j < archRed.length; j++) coveredAllyArchetypeCombos.add(unorderedKey(archRed[i], archRed[j]));
    }
    for (const ab of archBlue) for (const ar of archRed) coveredArchetypeMatchups.add(`${ab}_VS_${ar}`);
  };

  for (const ad of anchorDrafts) evaluateFullDraft(ad.blue, ad.red, true);

  // Fase combinatoria principal: Covering Array greedy sin tope artificial en 300-350
  const pickNextMatchupForRole = (role: Role, used: Set<string>): [string, string] => {
    const queue = uncoveredMatchupsList.get(role)!;
    const cur = matchupCursor.get(role)!;
    for (let tries = 0; tries < queue.length; tries++) {
      const idx = (cur + tries) % queue.length;
      const [a, b] = queue[idx];
      const mKey = `${role}:${unorderedKey(a, b)}`;
      if (!coveredMatchups.has(mKey) && !used.has(a) && !used.has(b)) {
        matchupCursor.set(role, (idx + 1) % queue.length);
        return rng() < 0.5 ? [a, b] : [b, a];
      }
    }
    // Fallback cuando el rol ya cubrió todos sus matchups: priorizar flex roles no cubiertos o menor frecuencia
    const pool = viableByRole.get(role)!.filter(id => !used.has(id));
    const sorted = [...pool].sort((x, y) => {
      const fx = allFlexRoleKeys.has(`${x}@${role}`) && !coveredFlexRoles.has(`${x}@${role}`) ? -1000 : 0;
      const fy = allFlexRoleKeys.has(`${y}@${role}`) && !coveredFlexRoles.has(`${y}@${role}`) ? -1000 : 0;
      const vx = (roleVisitCounts.get(`${x}@${role}`) ?? 0) + fx;
      const vy = (roleVisitCounts.get(`${y}@${role}`) ?? 0) + fy;
      return vx - vy;
    });
    const topSlice = sorted.slice(0, Math.max(2, Math.min(6, sorted.length)));
    const a = topSlice[Math.floor(rng() * topSlice.length)];
    const rem = sorted.filter(id => id !== a);
    const b = rem[Math.floor(rng() * Math.min(8, rem.length))];
    return [a, b];
  };

  for (let round = 0; round < maxRounds; round++) {
    // Parada temprana solo cuando TODOS los matchups viables (5617) Y todos los pares ADC+SUP (1332) Y todos los flex (122) estén cubiertos
    if (
      coveredMatchups.size >= allMatchupKeys.size &&
      coveredBotSynergies.size >= allBotSynergyKeys.size &&
      coveredFlexRoles.size >= allFlexRoleKeys.size &&
      coveredChampRoles.size >= viableChampRoleSet.size
    ) {
      break;
    }

    const used = new Set<string>();
    const blue: Array<{ championId: string; role: Role; roleConfirmed: boolean }> = [];
    const red: Array<{ championId: string; role: Role; roleConfirmed: boolean }> = [];

    // Si aún quedan sinergias bot ADC+SUPPORT sin cubrir y TOP/JG/MID también avanzan, inyectar par bot no cubierto en lado azul/rojo
    let forcedBotBlue: [string, string] | null = null;
    while (botCursor < botPairsList.length) {
      const key = botPairsList[botCursor++];
      if (!coveredBotSynergies.has(key)) {
        const [adc, sup] = key.split('+');
        forcedBotBlue = [adc, sup];
        break;
      }
    }

    // Ordenar roles: primero bot si forzamos par bot, luego el resto
    const roleOrder: Role[] = forcedBotBlue ? ['ADC', 'SUPPORT', 'TOP', 'JUNGLE', 'MID'] : ALL_ROLES;
    for (const r of roleOrder) {
      let bChamp: string;
      let rChamp: string;
      if (forcedBotBlue && (r === 'ADC' || r === 'SUPPORT') && !used.has(r === 'ADC' ? forcedBotBlue[0] : forcedBotBlue[1])) {
        bChamp = r === 'ADC' ? forcedBotBlue[0] : forcedBotBlue[1];
        const rCands = viableByRole.get(r)!.filter(id => id !== bChamp && !used.has(id));
        const uncovOpp = rCands.find(id => !coveredMatchups.has(`${r}:${unorderedKey(bChamp, id)}`));
        rChamp = uncovOpp ?? rCands[Math.floor(rng() * rCands.length)];
      } else {
        [bChamp, rChamp] = pickNextMatchupForRole(r, used);
      }
      used.add(bChamp);
      used.add(rChamp);
      roleVisitCounts.set(`${bChamp}@${r}`, (roleVisitCounts.get(`${bChamp}@${r}`) ?? 0) + 1);
      roleVisitCounts.set(`${rChamp}@${r}`, (roleVisitCounts.get(`${rChamp}@${r}`) ?? 0) + 1);
      blue.push({ championId: bChamp, role: r, roleConfirmed: true });
      red.push({ championId: rChamp, role: r, roleConfirmed: true });
    }

    // Calcular evaluateAllMechanicalInteractions profundamente en muestra estratificada periódica (cada 8 drafts) para cubrir interactionTypes con presupuesto rápido
    evaluateFullDraft(blue, red, round % 8 === 0);
  }

  // Fase de cobertura de drafts parciales y flex no asignados (turnos 2, 4, 6, 8 picks y roles flex sin asignar)
  const partialCounts = [2, 4, 6, 8];
  const flexIds = [...flexChamps.keys()];
  let partialDraftsGenerated = 0;
  const partialTurnDepthsCovered = new Set<number>();
  const partialUnassignedFlexCovered = new Set<string>();

  for (let p = 0; p < 80; p++) {
    const revealedTotal = partialCounts[p % partialCounts.length];
    const used = new Set<string>();
    const pickRandomRoleSlot = (role: Role, forceFlex: boolean) => {
      const pool = forceFlex
        ? flexIds.filter(id => !used.has(id) && flexChamps.get(id)!.includes(role))
        : viableByRole.get(role)!.filter(id => !used.has(id));
      const cands = pool.length ? pool : viableByRole.get(role)!.filter(id => !used.has(id));
      const cid = cands[Math.floor(rng() * cands.length)];
      used.add(cid);
      return cid;
    };

    const blueSlots: DraftSlot[] = ALL_ROLES.map(r => ({ championId: null, role: r, isAssigned: false }));
    const redSlots: DraftSlot[] = ALL_ROLES.map(r => ({ championId: null, role: r, isAssigned: false }));

    const orderBlue = [0, 3, 4, 1, 2]; // TOP, ADC, SUP, JG, MID
    const orderRed = [0, 3, 4, 2, 1];
    let bIdx = 0;
    let rIdx = 0;
    for (let k = 0; k < revealedTotal; k++) {
      const isBlueTurn = k % 2 === 0;
      if (isBlueTurn && bIdx < 5) {
        const slotIdx = orderBlue[bIdx++];
        const role = ALL_ROLES[slotIdx];
        const isFlexUnassigned = k === revealedTotal - 1 && p % 2 === 0;
        const cid = pickRandomRoleSlot(role, isFlexUnassigned);
        if (isFlexUnassigned) partialUnassignedFlexCovered.add(cid);
        blueSlots[slotIdx] = {
          championId: cid,
          role: isFlexUnassigned ? undefined : role,
          isAssigned: !isFlexUnassigned,
        };
      } else if (rIdx < 5) {
        const slotIdx = orderRed[rIdx++];
        const role = ALL_ROLES[slotIdx];
        const isFlexUnassigned = k === revealedTotal - 1 && p % 2 === 1;
        const cid = pickRandomRoleSlot(role, isFlexUnassigned);
        if (isFlexUnassigned) partialUnassignedFlexCovered.add(cid);
        redSlots[slotIdx] = {
          championId: cid,
          role: isFlexUnassigned ? undefined : role,
          isAssigned: !isFlexUnassigned,
        };
      }
    }

    const partialState: DraftState = {
      bluePicks: blueSlots,
      redPicks: redSlots,
      blueBans: ['Aatrox', 'Akali', 'Braum'].slice(0, p % 4),
      redBans: ['Zed', 'Zoe', 'Jinx'].slice(0, p % 4),
      turnIndex: 6 + revealedTotal,
      playerSide: p % 2 === 0 ? 'BLUE' : 'RED',
    };

    const rv = realizedValue(partialState, partialState.playerSide);
    const ma = mechanicalAssessment(partialState, partialState.playerSide);
    assert.ok(Number.isFinite(rv.overall), `Partial draft ${p} non-finite realizedValue`);
    assert.ok(Number.isFinite(ma.net), `Partial draft ${p} non-finite mechanicalAssessment`);

    if (p < 8) {
      const rec = recommendDecision(partialState, OFFICIAL_173_CHAMPIONS, { preset: 'RAPIDO' });
      assert.ok(rec.best && Number.isFinite(rec.best.expectedValue), `Partial draft ${p} invalid recommendation`);
    }

    partialTurnDepthsCovered.add(revealedTotal);
    partialDraftsGenerated++;
  }

  // Construcción de resumen de las 8 dimensiones
  const mkUncoveredList = (universe: Set<string>, covered: Set<string>, limit = 15) => {
    const out: string[] = [];
    let count = 0;
    for (const item of universe) {
      if (!covered.has(item)) {
        count++;
        if (out.length < limit) out.push(item);
      }
    }
    return { count, samples: out };
  };

  const pct = (cov: number, tot: number) => (tot === 0 ? 100 : +((cov / tot) * 100).toFixed(2));

  const missingMatchups = mkUncoveredList(allMatchupKeys, coveredMatchups);
  const missingFlex = mkUncoveredList(allFlexRoleKeys, coveredFlexRoles);
  const missingBotSyn = mkUncoveredList(allBotSynergyKeys, coveredBotSynergies);
  const missingChampRoles = mkUncoveredList(viableChampRoleSet, coveredChampRoles);
  const missingChamps = mkUncoveredList(new Set(OFFICIAL_173_CHAMPIONS.map(c => c.id)), coveredChamps);
  const missingDeriver = DERIVER_KINDS.filter(k => !coveredDeriverKinds.has(k));
  const missingThreats = THREAT_RESPONSE_CLASSES.filter(k => !coveredThreatResponses.has(k));

  const allArchMatchupsUniverse = new Set<string>();
  const allArchAllyUniverse = new Set<string>();
  for (let i = 0; i < ARCHETYPES.length; i++) {
    for (let j = 0; j < ARCHETYPES.length; j++) allArchMatchupsUniverse.add(`${ARCHETYPES[i]}_VS_${ARCHETYPES[j]}`);
    for (let j = i + 1; j < ARCHETYPES.length; j++) allArchAllyUniverse.add(unorderedKey(ARCHETYPES[i], ARCHETYPES[j]));
  }
  const missingArchMatchups = mkUncoveredList(allArchMatchupsUniverse, coveredArchetypeMatchups);

  const roleCompatMissing = mkUncoveredList(roleCompatibleAllyKeys, coveredAllyPairs);
  const totalRoleCompatAlly = roleCompatibleAllyKeys.size;
  const coveredRoleCompatAlly = totalRoleCompatAlly - roleCompatMissing.count;

  const dimensions: CoverageDimensionSummary[] = [
    {
      dimension: 'Campeones individuales & slots viables',
      universeType: '173 campeones / 235 pares (campeón, rol)',
      totalPossible: viableChampRoleSet.size,
      covered: coveredChampRoles.size,
      coveragePct: pct(coveredChampRoles.size, viableChampRoleSet.size),
      executedChecks: fullDraftsGenerated * 10,
      uncoveredCount: missingChampRoles.count,
      uncoveredSamples: [...missingChamps.samples, ...missingChampRoles.samples].slice(0, 15),
      notes: `Campeones distintos cubiertos: ${coveredChamps.size}/173`,
    },
    {
      dimension: 'Pares de campeones (aliados rol-compatibles / enemigos)',
      universeType: `${totalRoleCompatAlly} pares aliados rol-compatibles; ${totalTheoreticalPairs} pares teóricos C(173,2)`,
      totalPossible: totalRoleCompatAlly,
      covered: coveredRoleCompatAlly,
      coveragePct: pct(coveredRoleCompatAlly, totalRoleCompatAlly),
      executedChecks: fullDraftsGenerated * 45,
      uncoveredCount: roleCompatMissing.count,
      uncoveredSamples: roleCompatMissing.samples,
      notes: `Pares aliados totales observados=${coveredAllyPairs.size}/${totalTheoreticalPairs} (${pct(coveredAllyPairs.size, totalTheoreticalPairs)}%); pares enemigos=${coveredEnemyPairs.size}/${totalTheoreticalPairs} (${pct(coveredEnemyPairs.size, totalTheoreticalPairs)}%)`,
    },
    {
      dimension: 'Matchups de carril viables (TOP/JG/MID/ADC/SUP)',
      universeType: 'Todos los pares viables PRIMARY_STANDARD | VIABLE_FLEX en mismo carril',
      totalPossible: allMatchupKeys.size,
      covered: coveredMatchups.size,
      coveragePct: pct(coveredMatchups.size, allMatchupKeys.size),
      executedChecks: fullDraftsGenerated * 5,
      uncoveredCount: missingMatchups.count,
      uncoveredSamples: missingMatchups.samples,
    },
    {
      dimension: 'Sinergias por rol (ADC+SUPPORT viables + 10 pares de roles)',
      universeType: `${allBotSynergyKeys.size} dúos ADC+SUPPORT viables (${coveredRoleSynergyKinds.size}/${totalRoleArchetypePairs} pares entre roles)`,
      totalPossible: allBotSynergyKeys.size,
      covered: coveredBotSynergies.size,
      coveragePct: pct(coveredBotSynergies.size, allBotSynergyKeys.size),
      executedChecks: fullDraftsGenerated * 2,
      uncoveredCount: missingBotSyn.count,
      uncoveredSamples: missingBotSyn.samples,
    },
    {
      dimension: 'Interacciones mecánicas (deriver causal + motor mecánico)',
      universeType: `${DERIVER_KINDS.length} clases causales en deriver.ts (+ tipos en mechanicalInteractions)`,
      totalPossible: DERIVER_KINDS.length,
      covered: coveredDeriverKinds.size,
      coveragePct: pct(coveredDeriverKinds.size, DERIVER_KINDS.length),
      executedChecks: fullDraftsGenerated,
      uncoveredCount: missingDeriver.length,
      uncoveredSamples: [...missingDeriver],
      notes: `Tipos distintos observados en mechanicalInteractions.ts: ${coveredMechInteractionTypes.size}`,
    },
    {
      dimension: 'Amenazas y respuestas defensivas',
      universeType: '9 familias amenaza/contra-respuesta mecánica',
      totalPossible: THREAT_RESPONSE_CLASSES.length,
      covered: coveredThreatResponses.size,
      coveragePct: pct(coveredThreatResponses.size, THREAT_RESPONSE_CLASSES.length),
      executedChecks: fullDraftsGenerated * 25,
      uncoveredCount: missingThreats.length,
      uncoveredSamples: [...missingThreats],
    },
    {
      dimension: 'Combinaciones de arquetipos',
      universeType: `7x7=${allArchMatchupsUniverse.size} enfrentamientos entre arquetipos (y ${allArchAllyUniverse.size} pares aliados)`,
      totalPossible: allArchMatchupsUniverse.size,
      covered: coveredArchetypeMatchups.size,
      coveragePct: pct(coveredArchetypeMatchups.size, allArchMatchupsUniverse.size),
      executedChecks: fullDraftsGenerated,
      uncoveredCount: missingArchMatchups.count,
      uncoveredSamples: missingArchMatchups.samples,
      notes: `Combinaciones internas de arquetipos aliados cubiertas: ${coveredAllyArchetypeCombos.size}/${allArchAllyUniverse.size}`,
    },
    {
      dimension: 'Drafts parciales (2, 4, 6, 8 picks y flex sin confirmar)',
      universeType: '4 profundidades de turno parcial + recomendaciones RAPIDO + rollouts bot oculto',
      totalPossible: partialCounts.length,
      covered: partialTurnDepthsCovered.size,
      coveragePct: pct(partialTurnDepthsCovered.size, partialCounts.length),
      executedChecks: partialDraftsGenerated,
      uncoveredCount: 0,
      uncoveredSamples: [],
      notes: `Campeones flex evaluados sin rol fijado (isAssigned=false): ${partialUnassignedFlexCovered.size}`,
    },
    {
      dimension: 'Flex picks en todos sus roles viables',
      universeType: `${flexChamps.size} campeones flex / ${allFlexRoleKeys.size} asignaciones (campeón, rol)`,
      totalPossible: allFlexRoleKeys.size,
      covered: coveredFlexRoles.size,
      coveragePct: pct(coveredFlexRoles.size, allFlexRoleKeys.size),
      executedChecks: fullDraftsGenerated * 10,
      uncoveredCount: missingFlex.count,
      uncoveredSamples: missingFlex.samples,
    },
  ];

  // Cotas mínimas de verificación para asegurar que las dimensiones principales mantienen alta cobertura
  assert.equal(coveredChamps.size, 173, `Se esperaban 173/173 campeones cubiertos, observados ${coveredChamps.size}`);
  assert.equal(coveredChampRoles.size, viableChampRoleSet.size, `Faltan roles viables por cubrir: ${missingChampRoles.samples.join(',')}`);
  assert.equal(coveredFlexRoles.size, allFlexRoleKeys.size, `Faltan flex picks por cubrir: ${missingFlex.samples.join(',')}`);
  assert.ok(pct(coveredMatchups.size, allMatchupKeys.size) >= 95, `Cobertura de matchups de carril insuficiente: ${pct(coveredMatchups.size, allMatchupKeys.size)}%`);
  assert.ok(pct(coveredBotSynergies.size, allBotSynergyKeys.size) >= 95, `Cobertura de dúos ADC+SUPPORT insuficiente: ${pct(coveredBotSynergies.size, allBotSynergyKeys.size)}%`);
  assert.equal(coveredDeriverKinds.size, DERIVER_KINDS.length, `Faltan interacciones del deriver: ${missingDeriver.join(',')}`);
  assert.equal(coveredThreatResponses.size, THREAT_RESPONSE_CLASSES.length, `Faltan pares amenaza/respuesta: ${missingThreats.join(',')}`);
  assert.equal(coveredArchetypeMatchups.size, allArchMatchupsUniverse.size, `Faltan combinaciones de arquetipos: ${missingArchMatchups.samples.join(',')}`);
  assert.equal(partialTurnDepthsCovered.size, partialCounts.length, 'Faltan profundidades de drafts parciales');

  return {
    generatedAt: new Date().toISOString(),
    fullDraftsGenerated,
    partialDraftsGenerated,
    totalDraftStatesEvaluated: fullDraftsGenerated + partialDraftsGenerated,
    elapsedMs: Date.now() - t0,
    invariantsPassed: true,
    dimensions,
  };
}
