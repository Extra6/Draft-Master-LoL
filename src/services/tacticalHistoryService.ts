import { TacticalDecisionRecord, DraftScenario, DraftState, Champion, Role, Side, DraftEvaluation, DRAFT_ORDER } from "../types";

export const TACTICAL_HISTORY_STORAGE_KEY = "lol-draft-tactical-history-v1";

/**
 * Validates the minimal required shape of a stored TacticalDecisionRecord.
 * Protects against corrupted or malformed data in localStorage.
 */
export function validateTacticalDecisionRecord(raw: unknown): raw is TacticalDecisionRecord {
  if (!raw || typeof raw !== "object") return false;
  const item = raw as Record<string, unknown>;
  if (item.isUnavailable === true) return false;
  if (typeof item.id !== "string" || item.id.trim() === "") return false;
  if (typeof item.timestamp !== "string") return false;
  if (typeof item.turnIndex !== "number") return false;
  if (item.decisionType !== "PICK" && item.decisionType !== "BAN") return false;
  if (item.side !== "BLUE" && item.side !== "RED") return false;
  if (typeof item.championId !== "string") return false;
  if (typeof item.score !== "number" || isNaN(item.score)) return false;
  if (typeof item.verdict !== "string" || !["EXCELLENT", "SOLID", "RISKY", "BLUNDER"].includes(item.verdict)) return false;
  
  if (!item.boardStateSnapshot || typeof item.boardStateSnapshot !== "object") return false;
  const snap = item.boardStateSnapshot as Record<string, unknown>;
  if (!Array.isArray(snap.bluePicks)) return false;
  if (!Array.isArray(snap.redPicks)) return false;
  if (!Array.isArray(snap.blueBans)) return false;
  if (!Array.isArray(snap.redBans)) return false;

  return true;
}

/**
 * Loads the persisted tactical history from localStorage.
 * If data is corrupt, missing, or not an array, returns an empty array safely without throwing.
 */
export function loadTacticalHistory(): TacticalDecisionRecord[] {
  try {
    const raw = localStorage.getItem(TACTICAL_HISTORY_STORAGE_KEY);
    if (!raw) return [];
    
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) {
      console.warn("[TacticalHistory] Stored data is not an array. Ignoring safely.");
      return [];
    }

    const validRecords = parsed.filter(validateTacticalDecisionRecord);
    return validRecords;
  } catch (err) {
    console.warn("[TacticalHistory] Failed to load or parse stored history safely:", err);
    return [];
  }
}

/**
 * Persists the tactical history array to localStorage using the versioned key.
 */
export function saveTacticalHistory(history: TacticalDecisionRecord[]): void {
  try {
    localStorage.setItem(TACTICAL_HISTORY_STORAGE_KEY, JSON.stringify(history));
  } catch (err) {
    console.error("[TacticalHistory] Failed to write to localStorage:", err);
  }
}

/**
 * Clears the stored tactical history safely.
 */
export function clearTacticalHistory(): void {
  try {
    localStorage.removeItem(TACTICAL_HISTORY_STORAGE_KEY);
  } catch (err) {
    console.error("[TacticalHistory] Failed to clear stored history:", err);
  }
}

export const CANONICAL_TACTICAL_ARCHETYPES = [
  "flex-ambiguity",
  "blind-pick-safety",
  "counterpick",
  "lane-matchup",
  "composition-building",
  "damage-distribution",
  "anti-dive",
  "dive",
  "poke-vs-engage",
  "poke-siege",
  "split-push",
  "front-to-back",
  "wombo-combo",
  "scaling-vs-early",
  "protect-the-carry",
  "objective-control",
  "mechanical-counterplay",
  "off-meta-counter",
] as const;

/**
 * Constructs a TacticalDecisionRecord capturing only the visible state
 * the player had before the decision was applied.
 */
export function buildTacticalDecisionRecord(params: {
  scenario?: DraftScenario | null;
  draft: DraftState;
  champ: Champion;
  role?: Role;
  type: "PICK" | "BAN";
  side: Side;
  evaluation: DraftEvaluation;
}): TacticalDecisionRecord | null {
  // Offline or failed evaluations must never generate a statistical decision record
  if (params.evaluation.isUnavailable) {
    return null;
  }

  const turn = DRAFT_ORDER[params.draft.turnIndex];
  const turnLabel = turn ? turn.label : `Turn ${params.draft.turnIndex + 1}`;
  const scenarioId = params.scenario?.id;
  
  // 1. Prioritize scenario.archetype directly
  let archetype = params.scenario?.archetype?.trim();

  // 2. If missing, robustly match against canonical archetypes from scenarioId
  if (!archetype && scenarioId) {
    const normalized = scenarioId.toLowerCase();
    const matched = CANONICAL_TACTICAL_ARCHETYPES.find(
      (id) => normalized === id || normalized.startsWith(`fallback-${id}`) || normalized.includes(id)
    );
    if (matched) {
      archetype = matched;
    } else if (scenarioId.startsWith("fallback-")) {
      archetype = scenarioId.replace("fallback-", "").trim();
    }
  }

  // Board state snapshot represents strictly visible picks/bans BEFORE this decision is committed
  const bluePicks = (params.draft.bluePicks || [])
    .filter(p => !!p.championId)
    .map(p => p.championId as string);

  const redPicks = (params.draft.redPicks || [])
    .filter(p => !!p.championId)
    .map(p => p.championId as string);

  const blueBans = (params.draft.blueBans || []).filter(Boolean) as string[];
  const redBans = (params.draft.redBans || []).filter(Boolean) as string[];

  const insight = params.evaluation.insight;
  const strategicConcept = insight?.strategicConcept?.trim() || 
    (params.type === "BAN" ? "Targeted Power Denial" : "Composition Role Execution");
  
  const missedBlindspot = insight?.whatYouMissed?.trim() || 
    "No major tactical blindspots detected.";

  let verdict: "EXCELLENT" | "SOLID" | "RISKY" | "BLUNDER" = "SOLID";
  if (insight?.verdict && ["EXCELLENT", "SOLID", "RISKY", "BLUNDER"].includes(insight.verdict)) {
    verdict = insight.verdict as "EXCELLENT" | "SOLID" | "RISKY" | "BLUNDER";
  } else {
    if (params.evaluation.score >= 80) verdict = "EXCELLENT";
    else if (params.evaluation.score >= 65) verdict = "SOLID";
    else if (params.evaluation.score >= 45) verdict = "RISKY";
    else verdict = "BLUNDER";
  }

  // Stable, deterministic identity distinguishing: scenarioId, turnIndex, side, decisionType, championId
  const id = `tactical-${scenarioId || "sandbox"}-T${params.draft.turnIndex}-${params.side}-${params.type}-${params.champ.name}`;

  return {
    id,
    timestamp: new Date().toISOString(),
    scenarioId,
    archetype,
    turnIndex: params.draft.turnIndex,
    turnLabel,
    decisionType: params.type,
    side: params.side,
    championId: params.champ.name,
    role: params.role,
    boardStateSnapshot: {
      bluePicks,
      redPicks,
      blueBans,
      redBans,
      turnIndex: params.draft.turnIndex,
    },
    score: params.evaluation.score,
    laneValue: params.evaluation.laneValue,
    compositionValue: params.evaluation.compositionValue,
    verdict,
    strategicConcept,
    missedBlindspot,
  };
}
