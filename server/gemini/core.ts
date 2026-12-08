/** Núcleo del servicio Gemini: cliente, caché, circuit breaker, reintentos y utilidades comunes (extraído de geminiService.ts). */
import { GoogleGenAI, Type } from "@google/genai";
import { DraftState, DraftEvaluation, Champion, CompositionAnalysis, DRAFT_ORDER, Role, UserSettings, Side, DraftSlot, TurnType, DecisionActor, UserBanFeedback, BuilderRecommendation, getTurnSequenceNumber } from "../../src/types";
import { PRIMARY_GEMINI_MODEL, FALLBACK_GEMINI_MODEL } from "../../src/services/geminiService";
import { OFFICIAL_173_CHAMPIONS } from "../../src/utils/officialChampionsData";
import {
  getChampRoles,
  getChampionRoleProfile,
  isChampionFlex,
  resolveTeamRoleAssignments,
  resolveTeamRoleAssignmentsWithSummary,
  formatCompositionForPrompt,
  getRoleViabilityAssessment,
  ALL_ROLES
} from "../../src/utils/championRoles";
import { buildDraftEvidencePackage } from "../../src/utils/draftEvidenceBuilder";
import { DraftEvidencePackage, computeOverallValue } from "../../src/types/draftEvidence";
import { evaluateContextualBan, buildBoardStateAtTurn } from "../../src/utils/banEvaluationEngine";
import { getChampionCapabilities } from "../../src/utils/championCapabilities";
import { getChampionLaneProfile } from "../../src/utils/championLaneProfiles";
import { evaluateCompositionValue } from "../../src/utils/compositionValueEngine";
import { calculateLaneValue } from "../../src/utils/laneValueEngine";
import { evaluateAllMechanicalInteractions } from "../../src/utils/mechanicalInteractions";
import {
  CANONICAL_SCENARIO_ARCHETYPES,
  validateScenarioConsistency,
  ensureScenarioConsistency,
  validateCandidateMatchupExplanation,
  createPristineTacticalScenario
} from "../../src/utils/scenarioValidationEngine";
import {
  evaluateDraftDeterministic,
  evaluateBanDeterministic,
  getBuilderRecommendationsDeterministic,
  analyzeCompositionDeterministic,
  simulateAiTurnDeterministic,
  handleDebateDeterministic,
  generateDraftLearningSummaryDeterministic
} from "../../src/engines/autonomousDraftEngine";
import {
  buildStrategicReasoning,
  buildDecisionTraceability
} from "../../src/engines/strategicReasoningEngine";
import { resolveOptimalTeamRoles } from "../../src/utils/dynamicRoleResolver";
import { WIN_CONDITION_LABELS_ES } from "../../src/engines/strategicStateEngine";
import type { WinConditionType } from "../../src/utils/compositionValueEngine";
import type { SandboxDecisionContext } from "../../src/teamPrep/types";



// Server-side initialization of Gemini API using recommended SDK setup
export const getAi = () => {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error("GEMINI_API_KEY is not available in the server environment.");
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'Draftmaster/1.0',
      }
    }
  });
};

export const withTimeout = <T>(promise: Promise<T>, ms: number, timeoutError: string): Promise<T> => {
  return new Promise((resolve, reject) => {
    let completed = false;
    const timer = setTimeout(() => {
      if (!completed) {
        completed = true;
        reject(new Error(timeoutError));
      }
    }, ms);

    promise.then(
      (res) => {
        if (!completed) {
          completed = true;
          clearTimeout(timer);
          resolve(res);
        }
      },
      (err) => {
        if (!completed) {
          completed = true;
          clearTimeout(timer);
          reject(err);
        } else {
          // Ignore late rejection to avoid unhandled promise rejection crashes
          console.warn("[Server AI] Safely ignored late promise rejection:", err?.message || err);
        }
      }
    );
  });
};

const responseCache = new Map<string, { response: string; timestamp: number }>();
const MAX_RESPONSE_CACHE = 200;
const CACHE_TTL_MS = 15 * 60 * 1000; // cache responses for 15 minutes to save precious quota

export function setCachedResponse(key: string, response: string, now: number): void {
  if (responseCache.has(key)) {
    responseCache.delete(key);
  }
  responseCache.set(key, { response, timestamp: now });
  while (responseCache.size > MAX_RESPONSE_CACHE) {
    const oldestKey = responseCache.keys().next().value;
    if (oldestKey === undefined) break;
    responseCache.delete(oldestKey);
  }
}

const modelLockouts = new Map<string, number>(); // model name -> lockout end timestamp
const LOCKOUT_DURATION_MS = 2 * 60 * 1000; // Cooldown of 2 minutes for a specific model failure (highly responsive)

let isCircuitBroken = false;
let lastCircuitBrokenTime = 0;
const CIRCUIT_RECOVERY_MS = 1 * 60 * 1000; // Cooldown of 1 minute for global circuit breaker (RPM resets)

export function isQuotaError(errStr: string): boolean {
  const s = errStr.toLowerCase();
  return (
    s.includes("429") ||
    s.includes("resource_exhausted") ||
    s.includes("quota") ||
    s.includes("rate limit") ||
    s.includes("user_location_rate_limit_exceeded") ||
    s.includes("billing details") ||
    s.includes("exceeded your current quota") ||
    s.includes("quota limit")
  );
}

export function getCacheKey(prompt: string, schema?: any): string {
  const normPrompt = prompt.replace(/\s+/g, ' ').trim();
  const schemaStr = schema ? JSON.stringify(schema) : '';
  return `${normPrompt}__${schemaStr}`;
}

export function buildTakenChampionSet(
  state: DraftState,
  champions: Champion[] = OFFICIAL_173_CHAMPIONS,
  extraChampion?: string
): Set<string> {
  const taken = new Set<string>();
  const addEntry = (raw?: string | null) => {
    if (!raw) return;
    const lower = raw.toLowerCase();
    taken.add(lower);
    const match = champions.find(
      (c) => c.id.toLowerCase() === lower || c.name.toLowerCase() === lower
    );
    if (match) {
      taken.add(match.id.toLowerCase());
      taken.add(match.name.toLowerCase());
    }
  };
  (state?.bluePicks || []).forEach((p) => addEntry(p?.championId));
  (state?.redPicks || []).forEach((p) => addEntry(p?.championId));
  (state?.blueBans || []).forEach((b) => addEntry(b));
  (state?.redBans || []).forEach((b) => addEntry(b));
  (state?.fearlessLockedIds || []).forEach((f) => addEntry(f));
  if (extraChampion) addEntry(extraChampion);
  return taken;
}

// Unified helper to query Gemini from the server side; returns null transparently when API key is missing or Gemini fails
export async function generateAIContentOrNull(prompt: string, schema?: any): Promise<string | null> {
  const cacheKey = getCacheKey(prompt, schema);
  const now = Date.now();

  if (!process.env.GEMINI_API_KEY) {
    return null;
  }

  const cached = responseCache.get(cacheKey);
  if (cached) {
    if (now - cached.timestamp < CACHE_TTL_MS) {
      responseCache.delete(cacheKey);
      responseCache.set(cacheKey, cached);
      console.log(`[Server AI] Serving cached Strategic response.`);
      return cached.response;
    }
    responseCache.delete(cacheKey);
  }

  if (isCircuitBroken) {
    if (now - lastCircuitBrokenTime < CIRCUIT_RECOVERY_MS) {
      return null;
    } else {
      isCircuitBroken = false;
      console.log(`[Server AI] Circuit breaker recovery interval elapsed. Re-attempting connection to Gemini.`);
    }
  }

  const modelsToTry = [
    PRIMARY_GEMINI_MODEL,
    FALLBACK_GEMINI_MODEL
  ];
  let lastError: any = null;
  let successfulResponse: string | null = null;
  
  const startTime = Date.now();
  const GLOBAL_TIMEOUT_MS = 25000; // Expanded unified time budget to prevent client gateway timeouts under heavy load

  for (const modelName of modelsToTry) {
    if (isCircuitBroken) {
      break;
    }

    const elapsed = Date.now() - startTime;
    const timeLeft = GLOBAL_TIMEOUT_MS - elapsed;
    if (timeLeft <= 1800) {
      console.warn(`[Server AI] Insufficient budget time (${timeLeft}ms) remaining to attempt model ${modelName}. Aborting query loop early.`);
      break;
    }

    // Skip if model is currently locked out (e.g. got a recent 429)
    const lockoutEnd = modelLockouts.get(modelName) || 0;
    if (lockoutEnd > now) {
      continue;
    }

    let attempt = 0;
    const maxAttempts = 1; // On quota bounds, minimize retries to keep application interaction responsive

    while (attempt < maxAttempts) {
      try {
        const ai = getAi();
        
        const config = schema ? {
          responseMimeType: "application/json",
          responseSchema: schema
        } : undefined;

        console.log(`[Server AI] Contacting strategic engine model: ${modelName}`);
        
        const responsePromise = ai.models.generateContent({
          model: modelName,
          contents: prompt,
          config
        });

        // Fail fast dynamically, allocating at most what is left in the unified budget
        const preferredModelTimeout = (modelName === PRIMARY_GEMINI_MODEL) ? 15000 : 10000;
        const timeoutMs = Math.min(preferredModelTimeout, timeLeft);

        const response = await withTimeout(
          responsePromise,
          timeoutMs,
          `Strategic Engine timeout on ${modelName}`
        );

        const responseText = response.text || "";
        if (responseText) {
          if (modelName !== PRIMARY_GEMINI_MODEL) {
            console.warn(`[Server AI] High load fallback successfully routed to secondary model: ${modelName}`);
          }
          successfulResponse = responseText;
          break;
        }
      } catch (error: any) {
        lastError = error;
        attempt++;
        
        // Extract full error description
        let errorString = "";
        if (error) {
          if (error.message) {
            errorString = error.message;
          } else {
            try {
              errorString = typeof error === "object" ? JSON.stringify(error) : String(error);
            } catch (e) {
              errorString = String(error);
            }
          }
        }

        const isQuota = isQuotaError(errorString);

        if (isQuota) {
          let cleanMsg = errorString;
          try {
            const parsed = JSON.parse(errorString);
            if (parsed?.error?.message) {
              cleanMsg = parsed.error.message;
            }
          } catch {
            const match = errorString.match(/\{"error":.*\}/);
            if (match) {
              try {
                const parsed = JSON.parse(match[0]);
                if (parsed?.error?.message) {
                  cleanMsg = parsed.error.message;
                }
              } catch {}
            }
          }
          if (cleanMsg.length > 250) {
            cleanMsg = cleanMsg.slice(0, 247) + "...";
          }

          console.warn(`[Server AI] Key Quota Limit reached on ${modelName}: [${cleanMsg}].`);
          console.log(`[Server AI] Locking out ${modelName} for ${LOCKOUT_DURATION_MS / 60000} mins. Proceeding to next fallback model.`);
          
          // Lock out this specific model
          modelLockouts.set(modelName, Date.now() + LOCKOUT_DURATION_MS);
          
          // Break current attempt loop for this model, allowing outer loop to try next model
          break;
        }

        console.warn(`[Server AI] Connection limit/timeout on ${modelName}:`, errorString.slice(0, 160) + (errorString.length > 160 ? "..." : ""));

        const isTemporary = 
          errorString.includes("503") || 
          errorString.includes("UNAVAILABLE") ||
          errorString.includes("overloaded") ||
          errorString.includes("demand");

        if (isTemporary) {
          // Lock out the model temporarily to avoid lagging subsequent clicks
          const temporaryLockoutMs = LOCKOUT_DURATION_MS;
          console.log(`[Server AI] Locking out overloaded model ${modelName} for ${temporaryLockoutMs / 60000} minutes for UI responsiveness.`);
          modelLockouts.set(modelName, Date.now() + temporaryLockoutMs);
          
          if (attempt < maxAttempts) {
            await new Promise(resolve => setTimeout(resolve, 800));
          } else {
            break;
          }
        } else {
          break;
        }
      }
    }

    if (successfulResponse) {
      break;
    }
  }

  if (successfulResponse) {
    setCachedResponse(cacheKey, successfulResponse, Date.now());
    return successfulResponse;
  }

  let errorString = "";
  if (lastError) {
    if (lastError.message) {
      errorString = lastError.message;
    } else {
      try {
        errorString = typeof lastError === "object" ? JSON.stringify(lastError) : String(lastError);
      } catch (e) {
        errorString = String(lastError);
      }
    }
  }

  const isQuota = isQuotaError(errorString);
  const isInvalidKey = errorString.includes('API_KEY_INVALID') || errorString.includes('key is invalid') || errorString.includes('key not valid') || errorString.includes('unauthorized') || errorString.includes('401') || errorString.includes('403');

  if (isQuota || isInvalidKey) {
    // Engage circuit breaker only for safety on quota bounds or invalid states
    isCircuitBroken = true;
    lastCircuitBrokenTime = Date.now();
    if (isInvalidKey) {
      console.error("[Server AI] Strategic Engine key invalid or missing. Check Settings > Secrets.");
    }
  } else {
    // For transient failures (like timeouts or overloads), do NOT trip the circuit breaker.
    // This maintains resilience so subsequent requests can recover and query the Gemini API.
  }
  console.warn(`[Server AI] Gemini request unreachable:`, errorString.slice(0, 160));
  return null;
}

const SEC14_HYPERBOLE_REPLACEMENTS: Array<[RegExp, string]> = [
  [/\bunstoppable\b/gi, 'difícil de interrumpir'],
  [/\bexceptional\b/gi, 'sólido'],
  [/\bfundamentally superior\b/gi, 'estructuralmente favorable'],
  [/\bcompletely negates\b/gi, 'mitiga significativamente'],
  [/\bneutraliza por completo\b/gi, 'reduce la efectividad de'],
  [/\bcritical weakness\b/gi, 'riesgo estructural identificado'],
  [/\bsevere vulnerability\b/gi, 'vulnerabilidad condicional'],
  [/\bunparalleled\b/gi, 'destacado'],
  [/\bwill win\b/gi, 'mantiene ventaja condicional'],
  [/\bguaranteed victory\b/gi, 'condición favorable de victoria'],
  [/\beffortless win\b/gi, 'ejecución directa favorable'],
  [/\bunbeatable\b/gi, 'altamente resiliente']
];

export function sanitizeSec14Prose(txt: string, allowUnstoppable = false): string {
  if (typeof txt !== 'string') return txt;
  let out = txt;
  for (const [pattern, replacement] of SEC14_HYPERBOLE_REPLACEMENTS) {
    if (allowUnstoppable && pattern.source.includes('unstoppable')) continue;
    out = out.replace(pattern, replacement);
  }
  return out.trim();
}

function toClauseFragmentCore(s: string, asInfinitive = false): string {
  const cleaned = (s || '').trim().replace(/\.+$/, '');
  if (!cleaned) return '';
  let lowered = /^[A-ZÁÉÍÓÚ]{2,}/.test(cleaned)
    ? cleaned
    : cleaned.charAt(0).toLowerCase() + cleaned.slice(1);
  if (asInfinitive) {
    lowered = lowered
      .replace(/^cede\b/, 'ceder')
      .replace(/^sacrifica\b/, 'sacrificar')
      .replace(/^pierde\b/, 'perder')
      .replace(/^expone\b/, 'exponer')
      .replace(/^reduce\b/, 'reducir')
      .replace(/^asume\b/, 'asumir')
      .replace(/^depende\b/, 'depender')
      .replace(/^cambia\b/, 'cambiar');
  }
  return lowered;
}

const CORE_COMP_VERDICT_ES: Record<string, string> = {
  EXTREMELY_DISADVANTAGED: 'muy desfavorable',
  DISADVANTAGED: 'desfavorable',
  SLIGHTLY_DISADVANTAGED: 'levemente desfavorable',
  NEUTRAL: 'equilibrada',
  SLIGHTLY_FAVORED: 'levemente favorable',
  FAVORED: 'favorable',
  EXTREMELY_FAVORED: 'muy favorable',
};

const CORE_LANE_VERDICT_ES: Record<string, string> = {
  FAVORABLE: 'favorable',
  SLIGHTLY_FAVORABLE: 'levemente favorable',
  NEUTRAL: 'neutra',
  SLIGHTLY_UNFAVORABLE: 'levemente desfavorable',
  UNFAVORABLE: 'desfavorable',
};

const CORE_WIN_STATE_ES: Record<string, string> = {
  UNRESOLVED: 'en definición',
  NO_WAR_CONDITION_YET: 'en definición',
  WEAK_WIN_CONDITION: 'incipiente',
  CLEAR_WIN_CONDITION: 'consolidada',
};

export function buildDeterministicEvaluationFromPackage(pkg: DraftEvidencePackage): DraftEvaluation & { isAiNarrativeOffline?: boolean } {
  const overall = pkg.scoreAuthority.calculatedOverallValue;
  const lane = pkg.scoreAuthority.engineLaneValue;
  const comp = pkg.scoreAuthority.engineCompositionValue;

  const bestAlt = pkg.evaluatedAlternatives.find(a => a.isClearlySuperior) || pkg.evaluatedAlternatives[0];
  const champContrib = pkg.damageContribution?.championContribution.damageDescription || `${pkg.selectedChampion.championName} aporta su perfil base de daño.`;
  const compContrib = pkg.damageContribution?.compositionContribution.summary || '';
  const isPartial = Boolean(pkg.compositionEvidence.draftCompleteness && !pkg.compositionEvidence.draftCompleteness.isDraftComplete);
  const knownCount = pkg.compositionEvidence.draftCompleteness?.knownPicks ?? 1;
  const primaryWinConEs = WIN_CONDITION_LABELS_ES[pkg.compositionEvidence.primaryWinCondition as WinConditionType] || pkg.compositionEvidence.primaryWinCondition;
  const winConStateEs = CORE_WIN_STATE_ES[pkg.compositionEvidence.winConditionState || 'UNRESOLVED'] || 'en definición';
  const compVerdictEs = CORE_COMP_VERDICT_ES[pkg.compositionEvidence.verdict] || pkg.compositionEvidence.verdict;
  const laneVerdictEs = CORE_LANE_VERDICT_ES[pkg.laneEvidence.verdict] || pkg.laneEvidence.verdict;

  const compHeader = !isPartial
    ? 'Composición completa'
    : knownCount >= 5
    ? 'Composición aliada completa (5/5, con selecciones rivales aún pendientes)'
    : `Draft parcial (${knownCount}/5 aliados)`;

  const laneAnalysis = sanitizeSec14Prose(pkg.laneEvidence.matchupExplanation);
  const compAnalysis = isPartial
    ? `${compHeader}: ${champContrib} ${compContrib} Condición de victoria ${winConStateEs}: ${primaryWinConEs}.`
    : `${compHeader}: ${champContrib} ${compContrib} Condición principal: ${primaryWinConEs} (${compVerdictEs}).`;

  const altCompare = bestAlt
    ? ` Alternativa comparativa destacada: ${bestAlt.championName} (${bestAlt.overallScore}/100), que ${toClauseFragmentCore(bestAlt.improves[0] || 'ofrece otro perfil')} a costa de ${toClauseFragmentCore(bestAlt.sacrifices[0] || 'distinto enfoque', true)}.`
    : '';

  const confidenceNote = pkg.confidence
    ? ` Confianza de evaluación: ${pkg.confidence.level} (${pkg.confidence.score}%).`
    : '';

  const pros = Array.from(new Set([
    ...pkg.compositionEvidence.strategicAdvantages.slice(0, 2),
    ...pkg.laneEvidence.advantages.slice(0, 2)
  ])).slice(0, 4).map(s => sanitizeSec14Prose(s));

  const cons = Array.from(new Set([
    ...pkg.compositionEvidence.strategicDisadvantages.slice(0, 2),
    ...pkg.laneEvidence.disadvantages.slice(0, 2)
  ])).slice(0, 4).map(s => sanitizeSec14Prose(s));

  const tacticalTips = Array.from(new Set([
    ...pkg.laneEvidence.counterplay.slice(0, 2),
    ...pkg.compositionEvidence.executionConstraints.slice(0, 2)
  ])).slice(0, 3).map(s => sanitizeSec14Prose(s));

  const structuralGap =
    pkg.laneEvidence.blindPickBreakdown?.viabilityTier === 'STRUCTURALLY_COSTLY' ||
    pkg.laneEvidence.blindPickBreakdown?.viabilityTier === 'OFF_META_PLAYABLE'
      ? pkg.laneEvidence.blindPickBreakdown.structuralCost
      : undefined;

  return {
    score: overall,
    overallValue: overall,
    laneValue: lane,
    compositionValue: comp,
    isUnavailable: false,
    laneAnalysis,
    compositionAnalysis: sanitizeSec14Prose(compAnalysis),
    overallAnalysis: sanitizeSec14Prose(
      `${pkg.selectedChampion.championName} (${pkg.selectedChampion.role}) registra ${lane}/100 en línea (${laneVerdictEs}) y ${comp}/100 en composición (${compVerdictEs}), resultando en ${overall}/100.${confidenceNote}${altCompare}`
    ),
    explanation: sanitizeSec14Prose(
      `Evaluación determinista (${pkg.selectedChampion.viabilityTier || 'ESTÁNDAR'}): ${pkg.selectedChampion.championName} en ${pkg.selectedChampion.role} alcanza ${overall}/100.${confidenceNote} ${(pkg.confidence?.caveats?.[0] || '')}`
    ),
    pros: pros.length > 0 ? pros : ['Aporte estructural coherente con los picks actualmente revelados.'],
    cons: cons.length > 0 ? cons : ['Sujeto a ajustes tácticos según las respuestas restantes del draft.'],
    alternativeSuggestions: pkg.evaluatedAlternatives.map(a => a.championId),
    tacticalTips: tacticalTips.length > 0 ? tacticalTips : ['Ajustar control de visión y rotaciones a los picos de poder confirmados.'],
    insight: {
      verdict: overall >= 85 ? 'EXCELLENT' : overall >= 70 ? 'SOLID' : overall >= 50 ? 'RISKY' : 'BLUNDER',
      keyReason: sanitizeSec14Prose(`Impacto orientado a ${primaryWinConEs} con estabilidad de línea ${laneVerdictEs}.`),
      whatYouSawRight: sanitizeSec14Prose(pkg.laneEvidence.advantages[0] || pkg.compositionEvidence.confirmedAspects?.[0] || 'Cobertura funcional para el estado actual del tablero.'),
      whatYouMissed: sanitizeSec14Prose(structuralGap || pkg.laneEvidence.disadvantages[0] || pkg.compositionEvidence.strategicDisadvantages[0] || pkg.compositionEvidence.conditionalRisks?.[0] || 'Dependencia de las elecciones restantes para consolidar el 5v5.'),
      betterAlternative: bestAlt ? {
        championId: bestAlt.championId,
        reason: sanitizeSec14Prose(`${bestAlt.improves[0] || bestAlt.strategicDifferences[0] || 'Perfil alternativo viable'}`),
        isClearlySuperior: bestAlt.isClearlySuperior
      } : null,
      strategicConcept: isPartial ? 'Lectura de Draft Parcial y Confianza' : 'Coherencia Línea-Composición'
    },
    evidencePackage: pkg,
    confidence: pkg.confidence
  };
}

