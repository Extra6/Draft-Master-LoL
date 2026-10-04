/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { DraftScenario, Role, Side, DraftSlot, Champion } from '../types';
import { BuilderRecommendation } from '../../server/geminiService';
import { OFFICIAL_173_CHAMPIONS } from './officialChampionsData';

export const ALL_ROLES: Role[] = ['TOP', 'JUNGLE', 'MID', 'ADC', 'SUPPORT'];

export interface ScenarioValidationResult {
  isValid: boolean;
  errors: string[];
  inferredTargetRole?: Role | null;
  inferredEnemyTarget?: { championId: string; role: Role } | null;
}

/**
 * Parses the role demanded by a scenario's tactical objective.
 * Inspects both English and Spanish phrasing without hardcoded champion checks.
 */
export function extractRoleFromObjective(goal?: string): Role | null {
  if (!goal || typeof goal !== 'string') return null;
  const text = goal.toLowerCase();

  // 1. Direct explicit role counter / pick patterns
  // e.g. "mid lane counter", "mid counter", "counter mid", "lock in a mid", "pick a mid", "for mid"
  if (
    /\b(mid|middle|mid\s*lane|carril\s*central)\s+(?:lane\s+)?counter\b/i.test(text) ||
    /\bcounter\s+(?:en\s+|for\s+|in\s+)?(?:the\s+)?(mid|middle|carril\s*central)\b/i.test(text) ||
    /\b(?:pick|lock in|select|draft|choose|selecciona|asegura)\s+(?:a|an)?\s*[^,.]*?\b(mid|middle|mid\s*laner|carril\s*central)\b/i.test(text) ||
    /\b(mid\s*lane|carril\s*central)\b/i.test(text)
  ) {
    return 'MID';
  }

  if (
    /\b(top|top\s*lane|carril\s*superior)\s+(?:lane\s+)?counter\b/i.test(text) ||
    /\bcounter\s+(?:en\s+|for\s+|in\s+)?(?:the\s+)?(top|carril\s*superior)\b/i.test(text) ||
    /\b(?:pick|lock in|select|draft|choose|selecciona|asegura)\s+(?:a|an)?\s*[^,.]*?\b(top|top\s*laner|carril\s*superior)\b/i.test(text) ||
    /\b(top\s*lane|carril\s*superior)\b/i.test(text)
  ) {
    return 'TOP';
  }

  if (
    /\b(jungle|jungler|jg|jungla|junglero)\s+(?:lane\s+)?counter\b/i.test(text) ||
    /\bcounter\s+(?:en\s+|for\s+|in\s+)?(?:the\s+)?(jungle|jungla)\b/i.test(text) ||
    /\b(?:pick|lock in|select|draft|choose|selecciona|asegura)\s+(?:a|an)?\s*[^,.]*?\b(jungle|jungler|jungla|junglero)\b/i.test(text) ||
    /\b(jungle|jungla)\b/i.test(text)
  ) {
    return 'JUNGLE';
  }

  if (
    /\b(adc|bot\s*lane|bottom\s*lane|bot\s*carry|marksman|tirador|carril\s*inferior)\s+(?:lane\s+)?counter\b/i.test(text) ||
    /\bcounter\s+(?:en\s+|for\s+|in\s+)?(?:the\s+)?(adc|bot|carril\s*inferior)\b/i.test(text) ||
    /\b(?:pick|lock in|select|draft|choose|selecciona|asegura)\s+(?:a|an)?\s*[^,.]*?\b(adc|marksman|tirador|bot\s*laner)\b/i.test(text) ||
    /\b(adc|bot\s*carry|marksman|tirador)\b/i.test(text)
  ) {
    return 'ADC';
  }

  if (
    /\b(support|supp|soporte)\s+(?:lane\s+)?counter\b/i.test(text) ||
    /\bcounter\s+(?:en\s+|for\s+|in\s+)?(?:the\s+)?(support|supp|soporte)\b/i.test(text) ||
    /\b(?:pick|lock in|select|draft|choose|selecciona|asegura)\s+(?:a|an)?\s*[^,.]*?\b(support|supp|soporte)\b/i.test(text) ||
    /\b(support|soporte)\b/i.test(text)
  ) {
    return 'SUPPORT';
  }

  return null;
}

/**
 * Extracts an explicit enemy target mentioned in the objective and validates it against actual enemy picks.
 */
export function extractEnemyTargetFromObjective(
  goal: string,
  enemyPicks: { championId: string; role: Role }[]
): { championId: string; role: Role } | null {
  if (!goal || !enemyPicks || enemyPicks.length === 0) return null;
  const text = goal.toLowerCase();

  for (const pick of enemyPicks) {
    if (!pick.championId) continue;
    const champIdLower = pick.championId.toLowerCase();
    // Check if the enemy champion name is explicitly mentioned in the text
    const champObj = OFFICIAL_173_CHAMPIONS.find(c => c.id.toLowerCase() === champIdLower);
    const champNameLower = champObj?.name?.toLowerCase() || champIdLower;

    const regex = new RegExp(`\\b(${champIdLower}|${champNameLower})\\b`, 'i');
    if (regex.test(text)) {
      return { championId: pick.championId, role: pick.role };
    }
  }

  return null;
}

/**
 * Deterministically checks if a candidate's reasoning references a non-lane enemy as a direct lane opponent.
 */
export function validateCandidateMatchupExplanation(
  rec: BuilderRecommendation,
  candidateRole: Role,
  enemyPicks: { championId: string; role: Role }[]
): { isValid: boolean; error?: string } {
  if (!rec.reasoning && !rec.countersWhat) {
    return { isValid: true };
  }

  const combinedExplanation = `${rec.reasoning || ''} ${rec.countersWhat || ''}`.toLowerCase();

  // Find any enemy champion from a DIFFERENT role that is referenced as a direct lane matchup
  const directLaneMatchupPatterns = [
    /dealing with (?:the )?enemy ([a-z0-9'-]+) (top|mid|jungle|adc|bot|support)/i,
    /counters? ([a-z0-9'-]+) in lane/i,
    /laning against ([a-z0-9'-]+)/i,
    /lane matchup against ([a-z0-9'-]+)/i,
    /lane counter (?:to|against) ([a-z0-9'-]+)/i,
    /frena a ([a-z0-9'-]+) en l[íi]nea/i,
    /enfrentar a ([a-z0-9'-]+) en fase de l[íi]neas/i,
  ];

  for (const enemy of enemyPicks) {
    if (!enemy.championId || enemy.role === candidateRole) continue;

    const enemyName = enemy.championId.toLowerCase();
    const champObj = OFFICIAL_173_CHAMPIONS.find(c => c.id.toLowerCase() === enemyName);
    const displayName = champObj?.name?.toLowerCase() || enemyName;

    // Check direct pattern matches
    for (const pattern of directLaneMatchupPatterns) {
      const match = combinedExplanation.match(pattern);
      if (match) {
        const matchedName = match[1]?.toLowerCase();
        const matchedRole = match[2]?.toUpperCase();
        if (
          (matchedName === enemyName || matchedName === displayName) ||
          (matchedRole && matchedRole !== candidateRole)
        ) {
          return {
            isValid: false,
            error: `La recomendación para ${rec.championId} (${candidateRole}) razona contra ${enemy.championId} (${enemy.role}) como si fuera su matchup directo de carril.`
          };
        }
      }
    }

    // Explicit cross-lane syntax: e.g. "dealing with the enemy Akshan top" for a MID pick
    const crossLanePattern = new RegExp(`\\b${enemyName}\\s+(${ALL_ROLES.filter(r => r !== candidateRole).join('|')})\\b`, 'i');
    if (crossLanePattern.test(combinedExplanation) && !combinedExplanation.includes('teamfight') && !combinedExplanation.includes('5v5') && !combinedExplanation.includes('pelea')) {
      return {
        isValid: false,
        error: `La recomendación para ${rec.championId} (${candidateRole}) cita a ${enemy.championId} (${enemy.role}) en su explicación sin contextualizarlo como interacción 5v5.`
      };
    }
  }

  return { isValid: true };
}

/**
 * Comprehensive Deterministic Scenario Validation Engine.
 * Validates:
 * 1. Objective compatibility with draft state (Rule 1).
 * 2. Unambiguous enemy target matching slot.role (Rule 2 & 4).
 * 3. Matchup consistency in candidate picks and explanations (Rule 3 & 6).
 * 4. Deterministic rejection if any rule is violated (Rule 5).
 */
export function validateScenarioConsistency(
  scenario: DraftScenario,
  recommendations?: BuilderRecommendation[]
): ScenarioValidationResult {
  const errors: string[] = [];

  if (!scenario || !scenario.initialState) {
    return {
      isValid: false,
      errors: ['El escenario carece de initialState o es nulo.']
    };
  }

  const is = scenario.initialState;
  const playerSide: Side = is.currentTurn || scenario.playerSide || 'BLUE';
  const enemySide: Side = playerSide === 'BLUE' ? 'RED' : 'BLUE';

  const userPicks = (playerSide === 'BLUE' ? is.bluePicks : is.redPicks) || [];
  const enemyPicks = (playerSide === 'BLUE' ? is.redPicks : is.bluePicks) || [];

  // 1. Identify Target Role from Scenario Metadata or Objective
  const explicitRole = scenario.targetRole;
  const inferredRole = extractRoleFromObjective(scenario.goal);
  const targetRole = explicitRole || inferredRole;

  // 2. Rule 1: The objective MUST be compatible with the draft state
  // If the user's turn requires picking (or decisionType is PICK):
  const isPickTurn = scenario.decisionType === 'PICK' || (scenario.targetTurnIndex !== undefined && [6,7,8,9,10,11,16,17,18,19].includes(scenario.targetTurnIndex));

  if (isPickTurn && targetRole) {
    const userOccupiedSlot = userPicks.find(p => p.role === targetRole && Boolean(p.championId));
    if (userOccupiedSlot) {
      errors.push(
        `Regla 1 violada: El objetivo exige counter/pick en ${targetRole}, pero ${playerSide} ya tiene ${userOccupiedSlot.championId} bloqueado en ${targetRole}.`
      );
    }
  }

  // 3. Rule 2 & 4: The target of the scenario must be unequivocal & slot.role is authority
  // If the scenario asserts an enemy pocket pick or specific lane counter
  const goalLower = (scenario.goal || '').toLowerCase();
  const claimsEnemyPocketPick = /pocket\s*pick|unconventional\s*pocket|lane\s*counter/i.test(goalLower);

  if (targetRole && claimsEnemyPocketPick) {
    const enemyInRole = enemyPicks.find(p => p.role === targetRole && Boolean(p.championId));
    if (!enemyInRole) {
      errors.push(
        `Regla 2 violada: El escenario afirma la existencia de un pocket pick / target en ${targetRole}, pero el equipo ${enemySide} no tiene ningún campeón en ${targetRole}.`
      );
    }
  }

  // If a specific enemy champion is named in the goal, verify their slot.role matches
  const enemyTarget = extractEnemyTargetFromObjective(scenario.goal, enemyPicks);
  if (enemyTarget && targetRole && enemyTarget.role !== targetRole) {
    errors.push(
      `Regla 2 y 4 violadas: El objetivo define como target a ${enemyTarget.championId} (${enemyTarget.role}) para una selección en ${targetRole}. slot.role (${enemyTarget.role}) no coincide con el rol objetivo (${targetRole}).`
    );
  }

  // 4. Rule 3, 5 & 6: Candidate Recommendations Validation
  if (recommendations && recommendations.length > 0 && targetRole) {
    for (const rec of recommendations) {
      const matchCheck = validateCandidateMatchupExplanation(rec, targetRole, enemyPicks);
      if (!matchCheck.isValid && matchCheck.error) {
        errors.push(matchCheck.error);
      }
    }
  }

  return {
    isValid: errors.length === 0,
    errors,
    inferredTargetRole: targetRole,
    inferredEnemyTarget: enemyTarget
  };
}

/**
 * Deterministically repairs a scenario when possible or generates a structurally valid replacement.
 */
export function ensureScenarioConsistency(
  scenario: DraftScenario,
  allChampions: Champion[]
): DraftScenario {
  const validation = validateScenarioConsistency(scenario);
  if (validation.isValid) {
    return scenario;
  }

  console.warn(`[ScenarioConsistency] Inconsistent scenario detected (${validation.errors.join('; ')}). Applying deterministic structural alignment.`);

  const repaired = JSON.parse(JSON.stringify(scenario)) as DraftScenario;
  const is = repaired.initialState;
  const playerSide = is.currentTurn || repaired.playerSide || 'BLUE';
  const userPicks = playerSide === 'BLUE' ? is.bluePicks : is.redPicks;
  const enemyPicks = playerSide === 'BLUE' ? is.redPicks : is.bluePicks;

  // Determine which roles are actually open on the user side
  const occupiedUserRoles = new Set(userPicks.filter(p => Boolean(p.championId)).map(p => p.role));
  const openUserRoles = ALL_ROLES.filter(r => !occupiedUserRoles.has(r));

  // Determine which roles are actually locked on the enemy side
  const lockedEnemySlots = enemyPicks.filter(p => Boolean(p.championId));

  // Find a coherent target role: an open user role where the enemy has a pick (for a counter matchup)
  let coherentRole = openUserRoles.find(r => lockedEnemySlots.some(e => e.role === r));

  // If no counter matchup exists, choose the first open user role
  if (!coherentRole && openUserRoles.length > 0) {
    coherentRole = openUserRoles[0];
  }

  if (coherentRole) {
    repaired.targetRole = coherentRole;
    const enemyCounterpart = lockedEnemySlots.find(e => e.role === coherentRole);

    if (enemyCounterpart) {
      repaired.targetEnemyRole = coherentRole;
      repaired.targetEnemyChampionId = enemyCounterpart.championId;
      repaired.goal = `Lock in a high-impact ${coherentRole.toLowerCase()} counter against ${enemyCounterpart.championId} to neutralize their lane presence.`;
    } else {
      repaired.targetEnemyRole = undefined;
      repaired.targetEnemyChampionId = undefined;
      repaired.goal = `Draft a high-priority, versatile ${coherentRole.toLowerCase()} champion to solidify the team's composition foundation.`;
    }
  }

  // Re-verify repaired scenario
  const secondCheck = validateScenarioConsistency(repaired);
  if (secondCheck.isValid) {
    return repaired;
  }

  // Fallback to fully guaranteed pristine scenario
  return createPristineTacticalScenario(allChampions, playerSide, repaired.archetype || 'off-meta-counter');
}

/**
 * Creates a 100% verified, structurally guaranteed scenario for any archetype.
 */
export function createPristineTacticalScenario(
  allChampions: Champion[],
  playerSide: Side = 'BLUE',
  archetypeId: string = 'off-meta-counter'
): DraftScenario {
  const isBlue = playerSide === 'BLUE';

  // Standard coherent board with open MID for player side and locked enemy MID
  const bluePicks = isBlue
    ? [
        { championId: 'Renekton', role: 'TOP' as Role },
        { championId: 'Sejuani', role: 'JUNGLE' as Role }
      ]
    : [
        { championId: 'Camille', role: 'TOP' as Role },
        { championId: 'JarvanIV', role: 'JUNGLE' as Role },
        { championId: 'Syndra', role: 'MID' as Role }
      ];

  const redPicks = isBlue
    ? [
        { championId: 'Akshan', role: 'TOP' as Role },
        { championId: 'Vi', role: 'JUNGLE' as Role },
        { championId: 'Cassiopeia', role: 'MID' as Role }
      ]
    : [
        { championId: 'Aatrox', role: 'TOP' as Role },
        { championId: 'Maokai', role: 'JUNGLE' as Role }
      ];

  const targetEnemy = isBlue ? 'Cassiopeia' : 'Syndra';

  return {
    id: `pristine-${archetypeId}-${Date.now()}`,
    archetype: archetypeId,
    title: 'Unconventional Pocket Counter Dynamics',
    description: `The enemy team has deployed a high-threat pick (${targetEnemy} MID). Draft a decisive answer to maintain mid lane priority and secure river objectives.`,
    draftComplexity: {
      decisionClarity: 'OFF_META_CONTEXT',
      synergyProfile: 'SUBTLE_DISTRIBUTED',
      tacticalDilemma: 'Secure lane priority against enemy pocket pick without compromising late-game composition stability.'
    },
    goal: `Lock in a high-utility mid lane counter that disrupts ${targetEnemy} MID and secures river priority.`,
    decisionType: 'PICK',
    decisionPhase: 'MID',
    targetTurnIndex: isBlue ? 9 : 8,
    targetRole: 'MID',
    targetEnemyRole: 'MID',
    targetEnemyChampionId: targetEnemy,
    playerSide,
    initialState: {
      bluePicks,
      redPicks,
      blueBans: ['Draven', 'Leona', 'Zac'],
      redBans: ['Caitlyn', 'Lulu', 'Nautilus'],
      currentTurn: playerSide
    }
  };
}
