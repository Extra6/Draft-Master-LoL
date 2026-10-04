/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { DraftState, DraftEvaluation, Champion, CompositionAnalysis, Role, UserSettings, Side, BuilderRecommendation } from '../types';
import { ensureScenarioConsistency } from '../utils/scenarioValidationEngine';

/**
 * Currently active Google Gemini models for the Strategic Engine.
 * Deprecated models (gemini-2.0-flash, gemini-2.5-flash-lite) have been removed.
 */
export const PRIMARY_GEMINI_MODEL = 'gemini-2.5-flash';
export const FALLBACK_GEMINI_MODEL = 'gemini-3.5-flash-lite';
export const SUPPORTED_GEMINI_MODELS = [PRIMARY_GEMINI_MODEL, FALLBACK_GEMINI_MODEL] as const;

export const PRIMARY_MODEL = PRIMARY_GEMINI_MODEL;
export const FALLBACK_MODEL = FALLBACK_GEMINI_MODEL;

// Helper to make POST requests to our secure server-side Gemini endpoints
async function callServerApi(endpoint: string, bodyObj: any): Promise<any> {
  const response = await fetch(`/api/gemini/${endpoint}`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(bodyObj),
  });

  if (!response.ok) {
    const errText = await response.text();
    throw new Error(`Server API returned error: ${response.status} - ${errText}`);
  }

  return response.json();
}

/**
 * Sends entire current draft state to the server to perform rich composition analysis
 */
export async function analyzeComposition(state: DraftState, scenario?: any): Promise<CompositionAnalysis | null> {
  try {
    return await callServerApi('analyzeComposition', { state, scenario });
  } catch (error) {
    console.error('Client composition analysis failed, using fallback:', error);
    return {
      blueTeam: { synergy: "Engine Disconnected", strengths: ["Analysis Unavailable"], weaknesses: ["Check connection"], archetype: "Offline" },
      redTeam: { synergy: "Engine Disconnected", strengths: ["Analysis Unavailable"], weaknesses: ["Check connection"], archetype: "Offline" },
      overallVerdict: "The Strategic Engine encountered a connection error. Please proceed with manual draft."
    };
  }
}

/**
 * Simulates a professional AI draft pick or ban based on current state
 */
export async function simulateAiTurn(
  state: DraftState, 
  allChampions: Champion[], 
  scenario?: any, 
  settings?: UserSettings
): Promise<{ championId: string; intendedRole?: Role }> {
  try {
    return await callServerApi('simulateAiTurn', { state, allChampions, scenario, settings });
  } catch (error) {
    console.error('Client simulateAiTurn failed, falling back to first available champion:', error);
    // client-side fail-safe fallback
    const allTaken = [
      ...state.bluePicks.map(p => p.championId),
      ...state.redPicks.map(p => p.championId),
      ...state.blueBans,
      ...state.redBans
    ].filter((id): id is string => !!id);
    const available = allChampions.filter(c => !allTaken.includes(c.id));
    return { championId: available[0]?.id || 'Garen' };
  }
}

/**
 * Submits player ban to server for strategic rating and tip generation
 */
export async function evaluateBan(
  state: DraftState,
  bannedChamp: string,
  allChampions: Champion[]
): Promise<DraftEvaluation> {
  try {
    return await callServerApi('evaluateBan', { state, bannedChamp, allChampions });
  } catch (error) {
    console.error('Client evaluateBan failed:', error);
    return {
      score: 0,
      isUnavailable: true,
      explanation: "[Live AI Evaluation Unavailable] Ban recorded. Tactical reasoning engine is currently unreachable. You may proceed with the draft.",
      pros: ["Ban recorded"],
      cons: ["Live AI review unavailable offline"],
      alternativeSuggestions: [],
      tacticalTips: []
    };
  }
}

/**
 * Asks server-side AI for builder recommendations based on the target role/slot
 */
export async function getBuilderRecommendations(
  state: DraftState,
  targetSlot: Role | 'BAN',
  allChampions: Champion[],
  settings?: UserSettings,
  targetSide?: Side,
  scenarioContext?: {
    goal?: string;
    targetRole?: Role;
    targetEnemyChampionId?: string;
    targetEnemyRole?: Role;
  }
): Promise<{ recommendations: BuilderRecommendation[] }> {
  try {
    return await callServerApi('getBuilderRecommendations', { state, targetSlot, allChampions, settings, targetSide, scenarioContext });
  } catch (error) {
    console.error('Client getBuilderRecommendations failed:', error);
    const pool = allChampions.slice(0, 3).map(c => ({ 
      championId: c.id, 
      reasoning: "Strong baseline choice.",
      tier: "S",
      playstyle: "Teamfight",
      winCondition: "Balanced mid-to-late teamfight execution",
      difficulty: "Medium",
      damageType: "Hybrid",
      countersWhat: "General front-liners",
      synergizesWithWord: "Standard setups"
    }));
    return { recommendations: pool };
  }
}

/**
 * Sends a newly locked-in champion to the server for a full review against the current draft
 */
export async function evaluateDraft(
  state: DraftState,
  selectedChamp: string,
  role: Role,
  goal: string,
  allChampions: Champion[],
  settings?: UserSettings
): Promise<DraftEvaluation> {
  if (typeof goal === 'string' && goal.length > 500) {
    console.warn(`[Client evaluateDraft] Goal validation failed: exceeds 500 characters (${goal.length}). Aborting request.`);
    return {
      score: 0,
      isUnavailable: true,
      explanation: `[Validación de Objetivo] El objetivo estratégico supera el límite permitido de 500 caracteres (longitud actual: ${goal.length}). Por favor, reduzca la longitud del objetivo para continuar.`,
      pros: [],
      cons: ["El objetivo configurado excede los 500 caracteres"],
      alternativeSuggestions: [],
      tacticalTips: ["Reduzca la longitud del objetivo a menos de 500 caracteres antes de evaluar."]
    };
  }

  try {
    return await callServerApi('evaluateDraft', { state, selectedChamp, role, goal, allChampions, settings });
  } catch (error) {
    console.error('Client evaluateDraft failed:', error);
    return {
      score: 0,
      isUnavailable: true,
      explanation: "[Live AI Evaluation Unavailable] Selection recorded. Tactical reasoning engine is currently unreachable. You may proceed to the next draft phase.",
      pros: ["Champion locked in successfully"],
      cons: ["Live AI tactical review unavailable offline"],
      alternativeSuggestions: [],
      tacticalTips: []
    };
  }
}

/**
 * Creates dynamic LoL drafting scenario challenges on the server
 */
export async function generateScenario(
  allChampions: Champion[],
  playerSide?: Side | 'RANDOM',
  decisionType?: 'PICK' | 'BAN' | 'RANDOM',
  phase?: 'EARLY' | 'MID' | 'LATE' | 'RANDOM'
): Promise<any> {
  try {
    const raw = await callServerApi('generateScenario', { allChampions, playerSide, decisionType, phase });
    return ensureScenarioConsistency(raw, allChampions);
  } catch (error) {
    console.error('Client generateScenario failed, using default offline challenge:', error);
    const fallback: any = {
      id: "fallback-1",
      archetype: "anti-dive",
      title: "Tactical Response: Anti-Dive Composition",
      description: "The enemy has drafted a powerful hard-engage frontline. You need to secure a pick that can survive or disrupt their dive.",
      draftComplexity: {
        decisionClarity: "HIGH_TRADE_OFFS",
        synergyProfile: "OBVIOUS_COMBO",
        tacticalDilemma: "Counter enemy engage without compromising team damage balance"
      },
      goal: "Counter the enemy's Vi/Alistar engage while maintaining team synergy.",
      decisionType: "PICK",
      initialState: {
        bluePicks: [
          { championId: "Aatrox", role: "TOP" },
          { championId: "Jinx", role: "ADC" },
          { championId: "Thresh", role: "SUPPORT" }
        ],
        redPicks: [
          { championId: "Vi", role: "JUNGLE" },
          { championId: "Alistar", role: "SUPPORT" },
          { championId: "Ahri", role: "MID" }
        ],
        blueBans: ["Draven", "Leona", "Zac", "Yasuo", "Yone"],
        redBans: ["Caitlyn", "Lulu", "Nautilus", "Maokai", "KSante"],
        currentTurn: "BLUE"
      }
    };
    return ensureScenarioConsistency(fallback, allChampions);
  }
}

/**
 * Handles post-pick strategic defense debate submissions
 */
export async function handleDebate(
  state: DraftState,
  selectedChamp: string,
  userDefense: string,
  originalEvaluation: DraftEvaluation
): Promise<{ finalScore: number, aiVerdict: string, agreesWithUser: boolean }> {
  try {
    return await callServerApi('handleDebate', { state, selectedChamp, userDefense, originalEvaluation });
  } catch (error) {
    console.error('Client handleDebate failed:', error);
    return {
      finalScore: originalEvaluation.score,
      aiVerdict: "Strategic debate service is temporarily unreachable. The original score remains unchanged.",
      agreesWithUser: false
    };
  }
}

/**
 * Requests an end-of-draft learning summary across all user draft decisions
 */
export async function generateDraftLearningSummary(
  history: any[],
  finalDraftState: DraftState,
  allChampions: Champion[]
): Promise<any> {
  try {
    return await callServerApi('generateDraftLearningSummary', { history, finalDraftState, allChampions });
  } catch (error) {
    console.error('Client generateDraftLearningSummary failed:', error);
    return {
      strongestDecision: null,
      biggestMistake: null,
      recurringPattern: "Tactical review engine is currently offline. Review individual decision evaluations for historical feedback.",
      keyLesson: "Drafting Mastery: Balance direct lane control with cohesive 5v5 team win conditions in every pick.",
      isUnavailable: true
    };
  }
}

