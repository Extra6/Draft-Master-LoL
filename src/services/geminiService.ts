/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * Capa 4 — Cliente de Inteligencia Mixta (IA Opcional + Fallback Autónomo 100%).
 * Nunca bloquea ni falla ante desconexión, rate limit, timeout o salida inválida de Gemini:
 * el Motor Determinista Autónomo (Capas 1–3) garantiza continuidad total end-to-end.
 */

import {
  DraftState,
  DraftScenario,
  DraftEvaluation,
  Champion,
  CompositionAnalysis,
  Role,
  UserSettings,
  Side,
  BuilderRecommendation,
  DebateResponse,
  DraftLearningSummary,
  DraftDecisionHistoryItem,
} from '../types';
import type { SandboxDecisionContext } from '../teamPrep/types';
import { computeOverallValue, AnalysisOrigin } from '../types/draftEvidence';
import { ensureScenarioConsistency, validateCandidateMatchupExplanation } from '../utils/scenarioValidationEngine';
import { OFFICIAL_173_CHAMPIONS } from '../utils/officialChampionsData';
import {
  evaluateDraftDeterministic,
  evaluateBanDeterministic,
  getBuilderRecommendationsDeterministic,
  analyzeCompositionDeterministic,
  simulateAiTurnDeterministic,
  generateScenarioDeterministic,
  handleDebateDeterministic,
  generateDraftLearningSummaryDeterministic,
} from '../engines/autonomousDraftEngine';
import { buildStrategicReasoning, buildDecisionTraceability } from '../engines/strategicReasoningEngine';

/** Resultado local inmediato (sin red): se muestra al instante y luego la IA lo mejora si responde. */
export const analyzeCompositionLocal = analyzeCompositionDeterministic;
export const learningSummaryLocal = generateDraftLearningSummaryDeterministic;

export const PRIMARY_GEMINI_MODEL = 'gemini-4-hydrogen';
export const FALLBACK_GEMINI_MODEL = 'gemini-3.1-flash-lite';
export const SUPPORTED_GEMINI_MODELS = [PRIMARY_GEMINI_MODEL, FALLBACK_GEMINI_MODEL] as const;

export const PRIMARY_MODEL = PRIMARY_GEMINI_MODEL;
export const FALLBACK_MODEL = FALLBACK_GEMINI_MODEL;

const OFFLINE_MODE_STORAGE_KEY = 'draftmaster_autonomous_offline_mode_v1';
const CLIENT_API_TIMEOUT_MS = 14000;

export function isAutonomousOfflineMode(): boolean {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return false;
    return window.localStorage.getItem(OFFLINE_MODE_STORAGE_KEY) === 'true';
  } catch {
    return false;
  }
}

export function setAutonomousOfflineMode(enabled: boolean): void {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.setItem(OFFLINE_MODE_STORAGE_KEY, enabled ? 'true' : 'false');
    }
  } catch {
    // ignore storage limits
  }
}

function getTakenChampionIds(state: DraftState, allChampions?: Champion[]): Set<string> {
  const taken = new Set<string>();
  const roster = allChampions && allChampions.length > 0 ? allChampions : OFFICIAL_173_CHAMPIONS;
  const addEntry = (raw?: string | null) => {
    if (!raw) return;
    const lower = raw.toLowerCase();
    taken.add(lower);
    const match = roster.find(c => c.id.toLowerCase() === lower || c.name.toLowerCase() === lower);
    if (match) {
      taken.add(match.id.toLowerCase());
      taken.add(match.name.toLowerCase());
    }
  };
  (state?.bluePicks || []).forEach(p => addEntry(p?.championId));
  (state?.redPicks || []).forEach(p => addEntry(p?.championId));
  (state?.blueBans || []).forEach(b => addEntry(b));
  (state?.redBans || []).forEach(b => addEntry(b));
  (state?.fearlessLockedIds || []).forEach(f => addEntry(f));
  return taken;
}

function isValidRosterId(champId: string, allChampions?: Champion[]): boolean {
  const lower = (champId || '').toLowerCase();
  if (!lower) return false;
  const list = allChampions && allChampions.length > 0 ? allChampions : OFFICIAL_173_CHAMPIONS;
  return list.some(c => c.id.toLowerCase() === lower || c.name.toLowerCase() === lower);
}

async function callServerApi<T>(endpoint: string, bodyObj: Record<string, unknown>): Promise<T> {
  if (isAutonomousOfflineMode()) {
    throw new Error('AUTONOMOUS_OFFLINE_MODE_ENABLED');
  }

  const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
  const timer = controller ? setTimeout(() => controller.abort(), CLIENT_API_TIMEOUT_MS) : null;

  try {
    const response = await fetch(`/api/gemini/${endpoint}`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(bodyObj),
      signal: controller?.signal,
    });

    if (!response.ok) {
      const errText = await response.text();
      throw new Error(`Server API returned error: ${response.status} - ${errText}`);
    }

    return (await response.json()) as T;
  } finally {
    if (timer) clearTimeout(timer);
  }
}

/**
 * Analiza la composición actual (IA opcional + motor determinista autónomo).
 */
export async function analyzeComposition(state: DraftState, scenario?: DraftScenario | null): Promise<CompositionAnalysis | null> {
  try {
    const res = await callServerApi<Partial<CompositionAnalysis>>('analyzeComposition', { state, scenario });
    if (!res || !res.blueTeam || !res.redTeam || typeof res.overallVerdict !== 'string') {
      throw new Error('Invalid composition analysis payload');
    }
    const fallbackComp = analyzeCompositionDeterministic(state);
    return {
      ...fallbackComp,
      ...res,
      analysisOrigin: (res.analysisOrigin as AnalysisOrigin) || 'AI_ENHANCED',
    };
  } catch {
    return analyzeCompositionDeterministic(state);
  }
}

/**
 * Simula turno de pick/ban de la IA rival o aliada.
 */
export async function simulateAiTurn(
  state: DraftState,
  allChampions: Champion[],
  scenario?: DraftScenario | null,
  settings?: UserSettings,
  teamPrep?: SandboxDecisionContext
): Promise<{ championId: string; intendedRole?: Role }> {
  const taken = getTakenChampionIds(state, allChampions);
  try {
    const res = await callServerApi<{ championId?: string; intendedRole?: Role }>('simulateAiTurn', { state, allChampions, scenario, settings, teamPrep });
    if (
      res &&
      typeof res.championId === 'string' &&
      isValidRosterId(res.championId, allChampions) &&
      !taken.has(res.championId.toLowerCase())
    ) {
      return { championId: res.championId, intendedRole: res.intendedRole };
    }
    throw new Error('Invalid or duplicate AI turn champion');
  } catch {
    return simulateAiTurnDeterministic(state, allChampions, settings, teamPrep);
  }
}

/**
 * Evalúa un ban táctico en su turno exacto sin sesgo posterior.
 */
export async function evaluateBan(
  state: DraftState,
  bannedChamp: string,
  allChampions: Champion[],
  settings?: UserSettings
): Promise<DraftEvaluation> {
  try {
    const res = await callServerApi<Partial<DraftEvaluation>>('evaluateBan', { state, bannedChamp, allChampions, settings });
    if (!res || res.isUnavailable || typeof res.score !== 'number' || res.score <= 0) {
      throw new Error('Ban evaluation unavailable or invalid');
    }
    const det = evaluateBanDeterministic(state, bannedChamp, allChampions, settings);
    return {
      ...det,
      ...res,
      isUnavailable: false,
      decisionTrace: res.decisionTrace || det.decisionTrace,
      analysisOrigin: (res.analysisOrigin as AnalysisOrigin) || 'AI_ENHANCED',
    };
  } catch {
    return evaluateBanDeterministic(state, bannedChamp, allChampions, settings);
  }
}

/**
 * Evalúa una selección en su doble dimensión (Línea + Composición) con trazabilidad completa.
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
    return evaluateDraftDeterministic(state, selectedChamp, role, goal, allChampions, settings);
  }

  const deterministicBaseline = evaluateDraftDeterministic(
    state,
    selectedChamp,
    role,
    goal,
    allChampions,
    settings
  );

  try {
    const res = await callServerApi<Partial<DraftEvaluation>>('evaluateDraft', {
      state,
      selectedChamp,
      role,
      goal,
      allChampions,
      settings,
    });

    if (!res || res.isUnavailable || typeof res.laneValue !== 'number' || typeof res.compositionValue !== 'number') {
      throw new Error('Evaluation payload incomplete or unavailable');
    }

    const overall = computeOverallValue(res.laneValue, res.compositionValue);
    const evPkg = res.evidencePackage || deterministicBaseline.evidencePackage;
    const strategicReasoning =
      res.strategicReasoning ||
      (evPkg ? buildStrategicReasoning(evPkg, goal) : deterministicBaseline.strategicReasoning);
    const decisionTrace =
      res.decisionTrace ||
      (evPkg ? buildDecisionTraceability(evPkg) : deterministicBaseline.decisionTrace);

    return {
      ...deterministicBaseline,
      ...res,
      score: overall,
      overallValue: overall,
      isUnavailable: false,
      evidencePackage: evPkg,
      strategicReasoning,
      decisionTrace,
      blindPickBreakdown:
        res.blindPickBreakdown ||
        evPkg?.laneEvidence?.blindPickBreakdown ||
        deterministicBaseline.blindPickBreakdown,
      teamStrategicState:
        res.teamStrategicState ||
        evPkg?.teamStrategicState ||
        deterministicBaseline.teamStrategicState,
      pickEvolutionDelta:
        res.pickEvolutionDelta ||
        evPkg?.pickEvolutionDelta ||
        deterministicBaseline.pickEvolutionDelta,
      analysisOrigin: (res.analysisOrigin as AnalysisOrigin) || 'AI_ENHANCED',
    };
  } catch {
    return deterministicBaseline;
  }
}

/**
 * Genera un escenario táctico consistente y validado.
 */
export async function generateScenario(
  allChampions: Champion[],
  playerSide?: Side | 'RANDOM',
  decisionType?: 'PICK' | 'BAN' | 'RANDOM',
  phase?: 'EARLY' | 'MID' | 'LATE' | 'RANDOM'
): Promise<DraftScenario & { analysisOrigin?: AnalysisOrigin }> {
  try {
    const raw = await callServerApi<DraftScenario & { analysisOrigin?: AnalysisOrigin }>('generateScenario', {
      allChampions,
      playerSide,
      decisionType,
      phase,
    });
    const checked = ensureScenarioConsistency(raw, allChampions);
    return {
      ...checked,
      analysisOrigin: raw?.analysisOrigin || 'AI_ENHANCED',
    };
  } catch {
    const localScenario = generateScenarioDeterministic(
      allChampions,
      playerSide,
      decisionType,
      phase
    );
    return {
      ...localScenario,
      analysisOrigin: 'INTERNAL_ENGINE',
    };
  }
}

/**
 * Evalúa el argumento de defensa del jugador sobre su selección.
 */
export async function handleDebate(
  state: DraftState,
  selectedChamp: string,
  userDefense: string,
  originalEvaluation: DraftEvaluation
): Promise<DebateResponse> {
  try {
    const res = await callServerApi<DebateResponse>('handleDebate', {
      state,
      selectedChamp,
      userDefense,
      originalEvaluation,
    });
    if (!res || typeof res.finalScore !== 'number' || typeof res.aiVerdict !== 'string') {
      throw new Error('Invalid debate payload');
    }
    return res;
  } catch {
    return handleDebateDeterministic(state, selectedChamp, userDefense, originalEvaluation);
  }
}

/**
 * Genera el resumen pedagógico de aprendizaje post-draft sin atribuir jugadas ajenas.
 */
export async function generateDraftLearningSummary(
  history: DraftDecisionHistoryItem[],
  finalDraftState: DraftState,
  allChampions: Champion[]
): Promise<DraftLearningSummary> {
  try {
    const res = await callServerApi<DraftLearningSummary>('generateDraftLearningSummary', {
      history,
      finalDraftState,
      allChampions,
    });
    if (!res || res.isUnavailable || !res.keyLesson) {
      throw new Error('Summary payload unavailable or incomplete');
    }
    return {
      ...res,
      isUnavailable: false,
    };
  } catch {
    return generateDraftLearningSummaryDeterministic(history, finalDraftState, allChampions);
  }
}
