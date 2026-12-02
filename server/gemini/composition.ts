/** Análisis de composición, turno de la IA y evaluación de bans (extraído de geminiService.ts, sin cambios de comportamiento). */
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
import type { SandboxDecisionContext } from "../../src/teamPrep/types";

import { generateAIContentOrNull, buildTakenChampionSet, sanitizeSec14Prose, buildDeterministicEvaluationFromPackage } from './core';

export async function analyzeComposition(state: DraftState, scenario?: any): Promise<CompositionAnalysis | null> {
  const isDraftComplete = state.turnIndex >= DRAFT_ORDER.length;
  const resolvedBlue = isDraftComplete
    ? resolveOptimalTeamRoles(state.bluePicks || [], state.redPicks || [], { includeConfirmed: false }).assignmentByChamp
    : null;
  const resolvedRed = isDraftComplete
    ? resolveOptimalTeamRoles(state.redPicks || [], state.bluePicks || [], { includeConfirmed: false }).assignmentByChamp
    : null;
  const blueSlots = isDraftComplete && resolvedBlue
    ? (state.bluePicks || []).map(p => p.championId ? { ...p, role: resolvedBlue[p.championId.toLowerCase().replace(/[^a-z0-9]/g, '')] || p.role, isAssigned: true } : p)
    : (state.bluePicks || []);
  const redSlots = isDraftComplete && resolvedRed
    ? (state.redPicks || []).map(p => p.championId ? { ...p, role: resolvedRed[p.championId.toLowerCase().replace(/[^a-z0-9]/g, '')] || p.role, isAssigned: true } : p)
    : (state.redPicks || []);
  const bluePicks = formatCompositionForPrompt(blueSlots, 'BLUE', isDraftComplete);
  const redPicks = formatCompositionForPrompt(redSlots, 'RED', isDraftComplete);

  const hasAnyPicks = state.bluePicks.some(p => p.championId) || state.redPicks.some(p => p.championId);
  if (!hasAnyPicks) {
    return analyzeCompositionDeterministic(state);
  }

  // Anti-hallucination tracking sets
  const activeNormalized = new Set<string>();
  const activeNames = new Set<string>();
  
  state.bluePicks.forEach(p => {
    if (p.championId) {
      activeNormalized.add(p.championId.toLowerCase().replace(/[^a-z0-9]/g, ''));
      activeNames.add(p.championId.toLowerCase());
    }
  });
  state.redPicks.forEach(p => {
    if (p.championId) {
      activeNormalized.add(p.championId.toLowerCase().replace(/[^a-z0-9]/g, ''));
      activeNames.add(p.championId.toLowerCase());
    }
  });

  const isChampInDraft = (nameOrId: string): boolean => {
    if (!nameOrId) return false;
    const norm = nameOrId.toLowerCase().replace(/[^a-z0-9]/g, '');
    return activeNormalized.has(norm) || activeNames.has(nameOrId.toLowerCase());
  };

  const filterHallucinations = (res: any) => {
    if (!res) return res;
    
    if (res.blueTeam?.pairSynergies) {
      res.blueTeam.pairSynergies = res.blueTeam.pairSynergies.filter((s: any) => {
        const ok = s?.champA && s?.champB && isChampInDraft(s.champA) && isChampInDraft(s.champB);
        if (!ok) {
          console.warn(`[Composition Validator] Filtered out hallucinated same-side synergy pair: ${s?.champA} <-> ${s?.champB}`);
        }
        return ok;
      });
    }

    if (res.redTeam?.pairSynergies) {
      res.redTeam.pairSynergies = res.redTeam.pairSynergies.filter((s: any) => {
        const ok = s?.champA && s?.champB && isChampInDraft(s.champA) && isChampInDraft(s.champB);
        if (!ok) {
          console.warn(`[Composition Validator] Filtered out hallucinated same-side synergy pair: ${s?.champA} <-> ${s?.champB}`);
        }
        return ok;
      });
    }

    if (res.crossCounters) {
      res.crossCounters = res.crossCounters.filter((s: any) => {
        const ok = s?.champA && s?.champB && isChampInDraft(s.champA) && isChampInDraft(s.champB);
        if (!ok) {
          console.warn(`[Composition Validator] Filtered out hallucinated cross-team counter: ${s?.champA} <-> ${s?.champB}`);
        }
        return ok;
      });
    }
    
    return res;
  };

  let prompt = `
    Analyze the League of Legends team compositions based on the active draft picks.
    
    Blue Team Active Picks: ${bluePicks || 'None locked yet'}
    Red Team Active Picks: ${redPicks || 'None locked yet'}
    
    CRITICAL QUALITY CONTROL MANDATE (ANTI-HALLUCINATION):
    You are ONLY permitted to analyze, cite, and reference champions that are EXPLICITLY present in the "Blue Team Active Picks" and "Red Team Active Picks" lists.
    - If a champion is NOT in those lists (for example, "Kennen" or "Yasuo" when not picked), you are STRICTLY FORBIDDEN from writing their name, referencing them, or including them in the 'pairSynergies' or 'crossCounters' JSON fields under any circumstances.
    - If a team has fewer than 2 champions picked, their 'pairSynergies' array MUST be empty []. Do not assume or predict future picks; analyze only what has been locked.
    
    TASK:
    1. Identify the 'archetype' of each composition.
    2. Evaluate synergy for each side.
    3. List 3 key strengths and 3 key weaknesses for each composition.
    4. Important: Identify 1-2 specific champion-to-champion interactions (synergies or counters within the team) ONLY for the actual picked champions. If a team has fewer than 2 champions, return an empty pairSynergies list [].
    5. Identify cross-team counter interactions among the actual active picks and output them in the top-level 'crossCounters' field.
    6. Provide an overall verdict assessing draft balance and power spikes.
    7. If BOTH teams have 5 picks (the draft is complete), evaluate which side holds the primary strategic advantage ('BLUE' or 'RED') based on win conditions and composition coherence.
       - In 'winningReason', do NOT declare guaranteed victory or use deterministic predictions (strictly avoid: 'will win', 'guaranteed victory', 'effortless win', 'unbeatable').
       - Instead, provide a balanced strategic assessment: explain the strategic advantage of the favored team (e.g., how their picks generate pressure, side lane control, or engage superiority), and state the key condition and counter-play required by the opposing team to challenge that advantage.
  `;

  prompt += `
    Return the analysis in JSON format matching the CompositionAnalysis interface. 
    The 'pairSynergies' field should contain indicators of how specific pairs of champions work together on the same team (intensity 1-5).
    The 'crossCounters' field should contain cross-team counter matchups (intensity 1-5), where 'champA' is the counter-pick (the strong unit) and 'champB' is the champion being countered (on the other team).
  `;

  const properties: any = {
    blueTeam: {
      type: Type.OBJECT,
      properties: {
        synergy: { type: Type.STRING },
        strengths: { type: Type.ARRAY, items: { type: Type.STRING } },
        weaknesses: { type: Type.ARRAY, items: { type: Type.STRING } },
        archetype: { type: Type.STRING },
        pairSynergies: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              champA: { type: Type.STRING },
              champB: { type: Type.STRING },
              type: { type: Type.STRING, enum: ["SYNERGY", "COUNTER"] },
              description: { type: Type.STRING },
              intensity: { type: Type.NUMBER }
            },
            required: ["champA", "champB", "type", "description", "intensity"]
          }
        }
      },
      required: ["synergy", "strengths", "weaknesses", "archetype"]
    },
    redTeam: {
      type: Type.OBJECT,
      properties: {
        synergy: { type: Type.STRING },
        strengths: { type: Type.ARRAY, items: { type: Type.STRING } },
        weaknesses: { type: Type.ARRAY, items: { type: Type.STRING } },
        archetype: { type: Type.STRING },
        pairSynergies: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              champA: { type: Type.STRING },
              champB: { type: Type.STRING },
              type: { type: Type.STRING, enum: ["SYNERGY", "COUNTER"] },
              description: { type: Type.STRING },
              intensity: { type: Type.NUMBER }
            },
            required: ["champA", "champB", "type", "description", "intensity"]
          }
        }
      },
      required: ["synergy", "strengths", "weaknesses", "archetype"]
    },
    overallVerdict: { type: Type.STRING },
    winner: { type: Type.STRING, enum: ["BLUE", "RED"] },
    winningReason: { type: Type.STRING },
    crossCounters: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          champA: { type: Type.STRING, description: "The countering champion ID or name" },
          champB: { type: Type.STRING, description: "The countered champion ID or name" },
          type: { type: Type.STRING, enum: ["COUNTER"] },
          description: { type: Type.STRING, description: "Analytical matchup description of the counter dynamic" },
          intensity: { type: Type.NUMBER, description: "Intensity score 1-5" }
        },
        required: ["champA", "champB", "type", "description", "intensity"]
      }
    }
  };

  const required = ["blueTeam", "redTeam", "overallVerdict"];

  const schema = {
    type: Type.OBJECT,
    properties,
    required
  };

  try {
    const text = await generateAIContentOrNull(prompt, schema);
    if (!text) return analyzeCompositionDeterministic(state);
    const parsed = JSON.parse(text);
    const cleaned = filterHallucinations(parsed);
    return { ...cleaned, analysisOrigin: 'AI_ENHANCED' };
  } catch (error: any) {
    console.error('Composition analysis failed:', error);
    return analyzeCompositionDeterministic(state);
  }
}

export async function simulateAiTurn(
  state: DraftState,
  allChampions: Champion[],
  scenario?: any,
  settings?: UserSettings,
  teamPrep?: SandboxDecisionContext
): Promise<{ championId: string; intendedRole?: Role }> {
  const effectiveAllChampions = (allChampions && allChampions.length > 0)
    ? allChampions
    : OFFICIAL_173_CHAMPIONS;

  const turn = DRAFT_ORDER[state.turnIndex];
  if (!turn) {
    console.warn(`[AI] No turn defined for index ${state.turnIndex}. Draft might be complete.`);
    return { championId: effectiveAllChampions[0]?.id || 'Garen' };
  }
  const isBan = turn.type === 'BAN';
  const side = turn.side;
  const enemySide = side === 'BLUE' ? 'RED' : 'BLUE';

  const myPicks = side === 'BLUE' ? state.bluePicks : state.redPicks;
  const enemyPicks = side === 'BLUE' ? state.redPicks : state.bluePicks;
  
  const isDraftComplete = state.turnIndex >= DRAFT_ORDER.length;
  const myComposition = formatCompositionForPrompt(myPicks, side, isDraftComplete);
  const enemyComposition = formatCompositionForPrompt(enemyPicks, enemySide, isDraftComplete);
  
  const myBans = side === 'BLUE' ? state.blueBans : state.redBans;
  const enemyBans = side === 'BLUE' ? state.redBans : state.blueBans;

  const takenSet = buildTakenChampionSet(state, effectiveAllChampions);
  const availableChamps = effectiveAllChampions.filter(
    (c) => !takenSet.has(c.id.toLowerCase()) && !takenSet.has(c.name.toLowerCase())
  );

  // Determine needed roles for the team based on confirmed unfilled slots (keep ambiguous flexes open)
  const filledRoles = new Set<Role>(
    myPicks.filter(p => !!p.championId && !!p.role && p.isAssigned !== false).map(p => p.role!)
  );
  const neededRoles = myPicks.filter(p => !!p.championId).length >= 5 ? [] : ALL_ROLES.filter(r => !filledRoles.has(r));

  let poolToRecommendFrom = availableChamps;
  if (!isBan && neededRoles.length > 0) {
    const primaryCandidates = availableChamps.filter(c => 
      getChampRoles(c).some(r => neededRoles.includes(r))
    );
    const flexAndCreative = availableChamps.filter(c => 
      !primaryCandidates.includes(c)
    );
    poolToRecommendFrom = [...primaryCandidates, ...flexAndCreative];
  } else {
    poolToRecommendFrom = availableChamps;
  }

  const enemyFilledRoles = enemyPicks.filter(p => !!p.championId && !!p.role && p.isAssigned !== false).map(p => p.role!);
  const enemyOpenRoles = enemyPicks.filter(p => !!p.championId).length >= 5 ? [] : ALL_ROLES.filter(r => !enemyFilledRoles.includes(r));
  const roleBanStrategy = isBan
    ? `Target open enemy roles [${enemyOpenRoles.join(', ')}], protect your revealed picks from hard counters, or break explicit synergy combos with revealed enemy picks. Avoid wasting >2 bans on one role.`
    : '';

  // Team Prep / Mastery awareness note (only bounded competitive threats/comforts, never blind picking off-meta)
  const masteryThreatSummary = (() => {
    if (!teamPrep || (!teamPrep.hasOwnData && !teamPrep.masteryAware)) return '';
    const highlights: string[] = [];
    const targetRoles = side === teamPrep.ownSide ? neededRoles : enemyOpenRoles;
    for (const r of targetRoles) {
      const list = (teamPrep.ownTopChampionsByRole?.[r] || [])
        .filter(p => (p.prepDelta > 0.4 || (teamPrep.masteryAware && (p.masteryDelta ?? 0) > 0.25)))
        .slice(0, 2)
        .map(p => p.championId);
      if (list.length) highlights.push(`${r}: ${list.join(', ')}`);
    }
    return highlights.length
      ? `PLAYER POOL / MASTERY CONTEXT (${teamPrep.ownSide}, masteryAware=${Boolean(teamPrep.masteryAware)}): ${highlights.join(' | ')} (Consider alongside strategic viability & comp fit; never prioritize mastery over strategic sense).`
      : '';
  })();

  const prompt = `
    You are a professional League of Legends drafting analyst for the ${side} team.
    Current Draft Phase: ${turn.label} (${isBan ? 'BANNING' : 'PICKING'})
    
    ${scenario ? `SCENARIO CONTEXT:
    - Title: ${scenario.title}
    - Description: ${scenario.description}
    - Goal: ${scenario.goal}` : ''}

    COMPOSITIONS (WITH ROLE CERTAINTY):
    - Your Team (${side}): [${myComposition}] (Bans: ${myBans.join(', ') || 'None'})
    - Enemy Team (${enemySide}): [${enemyComposition}] (Bans: ${enemyBans.join(', ') || 'None'})
    
    STRATEGIC CONTEXT:
    1. Open Roles for your team: ${neededRoles.join(', ') || 'All roles filled'} (Do NOT blindly draft TOP->JUNGLE->MID->ADC->SUPPORT sequentially; pick the best role order for Phase 1 flex/priority vs Phase 2 counterpick).
    2. Analyze enemy strengths & combos: Look for dive, poke, scaling threats, or synergy pairings with already revealed enemies.
    3. Analyze your synergy & comp gaps: Do you have frontline, mixed damage, engage, and a clear win condition?
    4. ROLE UNCERTAINTY & FLEX DYNAMICS:
       - Notice if picks are marked [UNCONFIRMED FLEX]. Their lane is not locked—keep viable flex options open and avoid fragile counters into unconfirmed flexes.
       - You may draft flex picks covering multiple open roles (e.g. TOP/MID/JUNGLE) and re-optimize role assignments later as teammates lock in.
    5. Draft Depth & Strategic Variety:
       - Avoid repetitive drafting across games: rotate strategically valid answers across the full 173-champion roster.
    ${masteryThreatSummary ? `6. ${masteryThreatSummary}` : ''}
    
    GOAL:
    ${isBan 
      ? `Identify the highest-value contextual ban (direct counter to your picks, combo piece for enemy picks, open-role choke, or comfort/mastery threat). ${roleBanStrategy}` 
      : `Select the strongest strategic champion for ANY of your open roles: [${neededRoles.join(', ')}], specifying intendedRole.`
    }
    
    CHAMPION POOL (Complete Available Roster):
    ${poolToRecommendFrom.map(c => `${c.id} (Tags: ${c.tags.join(', ')})`).join('\n')}
    
    USER PREFERENCES:
    ${settings ? `- Preferred Roles: ${settings.preferredRoles.join(', ')}
    - Comfort Champions: ${settings.comfortChampions.join(', ')}
    - Auto-Ban Targets: ${settings.autoBanChampions.join(', ')}` : 'No specific preferences.'}
    
    CRITICAL INSTRUCTIONS:
    1. Return JSON: { "championId": "ID", "intendedRole": "ROLE", "reasoning": "Quick strategic explanation" }.
    2. "championId" MUST exactly match one ID from the pool.
    3. "intendedRole" MUST be one of: ${neededRoles.join(', ') || 'TOP, JUNGLE, MID, ADC, SUPPORT'}.
    4. Provide genuine strategic reasoning justifying the pick/ban in the context of the team's composition and enemy threats.
  `;

  try {
    const schema = {
      type: Type.OBJECT,
      properties: {
        championId: { type: Type.STRING, description: "The ID of the chosen champion" },
        intendedRole: { type: Type.STRING, enum: ["TOP", "JUNGLE", "MID", "ADC", "SUPPORT"] },
        reasoning: { type: Type.STRING, description: "Brief strategic explanation" }
      },
      required: ["championId"]
    };
    
    const text = await generateAIContentOrNull(prompt, schema);
    if (!text) return simulateAiTurnDeterministic(state, effectiveAllChampions, settings, teamPrep);

    let result: any;
    try {
      result = JSON.parse(text);
    } catch (e) {
      const match = text.match(/"championId":\s*"([^"]+)"/);
      if (match) result = { championId: match[1] };
      else return simulateAiTurnDeterministic(state, effectiveAllChampions, settings, teamPrep);
    }

    const found = poolToRecommendFrom.find(c => 
      c.id.toLowerCase() === result?.championId?.toLowerCase() || 
      c.name.toLowerCase() === result?.championId?.toLowerCase()
    );

    if (!found) {
       return simulateAiTurnDeterministic(state, effectiveAllChampions, settings, teamPrep);
    }

    return { 
      championId: found.id, 
      intendedRole: result.intendedRole || neededRoles[0] 
    };
  } catch (error) {
    console.error("[AI] Strategic simulation failed:", error);
    return simulateAiTurnDeterministic(state, effectiveAllChampions, settings, teamPrep);
  }
}

export async function evaluateBan(
  state: DraftState,
  bannedChamp: string,
  allChampions: Champion[],
  settings?: UserSettings
): Promise<DraftEvaluation> {
  const effectiveChampions = (allChampions && allChampions.length > 0) ? allChampions : OFFICIAL_173_CHAMPIONS;
  const currentTurn = DRAFT_ORDER[state.turnIndex];
  const playerSide = currentTurn?.side || state.playerSide || 'BLUE';
  const isPhase1 = state.turnIndex < 6;

  // Authoritative Deterministic Ban Evidence Engine
  const banEvidence = evaluateContextualBan({
    bannedChampId: bannedChamp,
    turnIndex: state.turnIndex,
    banningSide: playerSide,
    playerSide,
    stateAtBanTime: state,
    allChampions: effectiveChampions,
    comfortTargets: settings?.autoBanChampions || []
  });

  const takenChampNames = buildTakenChampionSet(state, effectiveChampions, bannedChamp);

  const baseScoreFromClass =
    banEvidence.classification === 'DIRECT_THREAT' ? 86 :
    banEvidence.classification === 'SYNERGY_DENIAL' ? 84 :
    banEvidence.classification === 'PREVENTIVE' && banEvidence.efficiency === 'EFFICIENT' ? 78 :
    banEvidence.classification === 'PREVENTIVE' ? 66 :
    banEvidence.classification === 'COMFORT_EXCLUSION' ? 58 :
    banEvidence.efficiency === 'NEUTRAL' ? 52 : 34;

  const altPeers = effectiveChampions
    .filter(c => !takenChampNames.has(c.id.toLowerCase()) && !takenChampNames.has(c.name.toLowerCase()))
    .map(c => {
      const r = getChampionRoleProfile(c.id);
      const lp = getChampionLaneProfile(c.id);
      const sc = (r.isFlex ? 25 : 0) + (lp?.lanePriority === 'VERY_HIGH' ? 20 : lp?.lanePriority === 'HIGH' ? 12 : 0);
      return { name: c.name, id: c.id, sc };
    })
    .sort((a, b) => b.sc - a.sc)
    .slice(0, 3)
    .map(a => a.id);

  const deterministicBanResponse = (): DraftEvaluation => {
    const verdict: 'EXCELLENT' | 'SOLID' | 'RISKY' | 'BLUNDER' =
      baseScoreFromClass >= 85 ? 'EXCELLENT' :
      baseScoreFromClass >= 70 ? 'SOLID' :
      baseScoreFromClass >= 50 ? 'RISKY' : 'BLUNDER';

    const classLabelMap: Record<string, string> = {
      DIRECT_THREAT: 'Ban de amenaza directa',
      SYNERGY_DENIAL: 'Ban de sinergia',
      PREVENTIVE: 'Ban preventivo',
      COMFORT_EXCLUSION: 'Ban de comodidad',
      LOW_EFFICIENCY: 'Ban de baja eficiencia'
    };

    return {
      score: baseScoreFromClass,
      isUnavailable: false,
      explanation: sanitizeSec14Prose(`${banEvidence.inferredMotivation} ${banEvidence.mechanicalJustification} ${banEvidence.temporalContext.inferableAtBanTime}`),
      pros: [
        sanitizeSec14Prose(banEvidence.mechanicalJustification),
        sanitizeSec14Prose(banEvidence.inferredMotivation)
      ],
      cons: banEvidence.classification === 'LOW_EFFICIENCY' || banEvidence.classification === 'COMFORT_EXCLUSION'
        ? [`Deja abierta una prioridad superior como ${banEvidence.relevantAlternativeLeftOpen}.`]
        : [`Coste de oportunidad frente a ${banEvidence.relevantAlternativeLeftOpen}.`],
      alternativeSuggestions: altPeers,
      tacticalTips: [
        sanitizeSec14Prose(banEvidence.temporalContext.inferableAtBanTime),
        `Monitorea si el rival responde asegurando ${banEvidence.relevantAlternativeLeftOpen}.`
      ],
      insight: {
        verdict,
        keyReason: sanitizeSec14Prose(banEvidence.inferredMotivation),
        whatYouSawRight: sanitizeSec14Prose(banEvidence.mechanicalJustification),
        whatYouMissed: banEvidence.classification === 'LOW_EFFICIENCY'
          ? `Falta de justificación táctica directa sobre las prioridades abiertas (${banEvidence.relevantAlternativeLeftOpen}).`
          : `Alternativa de prioridad paralela disponible: ${banEvidence.relevantAlternativeLeftOpen}.`,
        betterAlternative: baseScoreFromClass < 70 && banEvidence.relevantAlternativeLeftOpen
          ? {
              championId: banEvidence.relevantAlternativeLeftOpen,
              reason: `Mayor impacto estratégico sobre los carriles abiertos respecto a ${bannedChamp}.`,
              isClearlySuperior: baseScoreFromClass < 45
            }
          : null,
        strategicConcept: classLabelMap[banEvidence.classification || 'PREVENTIVE'] || 'Evaluación Contextual de Ban'
      }
    };
  };

  const prompt = `
    Context: League of Legends Professional Drafting Phase - BAN EVALUATION.
    You are an objective League of Legends draft coach. Respond strictly in Spanish with consistent competitive terminology.
    
    Current Draft State:
    User Side: ${playerSide}
    Draft Phase: ${isPhase1 ? 'Fase 1 Bans de Apertura (sin picks aún)' : 'Fase 2 Target Bans (selecciones parciales reveladas)'}
    Blue Side Picks: ${(state.bluePicks || []).map(p => p.championId ? `${p.championId} (${p.role})` : 'Vacío').join(', ')}
    Red Side Picks: ${(state.redPicks || []).map(p => p.championId ? `${p.championId} (${p.role})` : 'Vacío').join(', ')}
    Blue Side Bans: ${(state.blueBans || []).filter(Boolean).join(', ') || 'Ninguno'}
    Red Side Bans: ${(state.redBans || []).filter(Boolean).join(', ') || 'Ninguno'}
    
    User wants to BAN: ${bannedChamp}.
    
    AUTHORITATIVE DETERMINISTIC BAN EVIDENCE:
    - Classification: ${banEvidence.classification}
    - Efficiency: ${banEvidence.efficiency} (Baseline score: ${baseScoreFromClass}/100, allowed range [${Math.max(0, baseScoreFromClass - 8)}, ${Math.min(100, baseScoreFromClass + 8)}])
    - Motivation: ${banEvidence.inferredMotivation}
    - Mechanical Justification: ${banEvidence.mechanicalJustification}
    - Temporal Boundary: ${banEvidence.temporalContext.inferableAtBanTime}
    - Strongest Unbanned Alternative: ${banEvidence.relevantAlternativeLeftOpen}
    
    CRITICAL GROUNDING RULES:
    1. NEVER invent active enemy combos or direct lane counters that do not exist yet in the board picks.
    2. If classification is LOW_EFFICIENCY, state honestly why there is no demonstrable tactical justification.
    3. Follow 5-step causal clarity (Fact -> Cause -> Impact -> Conditions -> Certainty vs Possibility). Avoid hyperbole.
    4. Do NOT recommend any already picked/banned champion (${Array.from(takenChampNames).join(', ')}).
  `;

  const schema = {
    type: Type.OBJECT,
    properties: {
      score: { type: Type.NUMBER },
      explanation: { type: Type.STRING },
      pros: { type: Type.ARRAY, items: { type: Type.STRING } },
      cons: { type: Type.ARRAY, items: { type: Type.STRING } },
      alternativeSuggestions: { type: Type.ARRAY, items: { type: Type.STRING } },
      tacticalTips: { type: Type.ARRAY, items: { type: Type.STRING } },
      insight: {
        type: Type.OBJECT,
        properties: {
          verdict: { type: Type.STRING, enum: ["EXCELLENT", "SOLID", "RISKY", "BLUNDER"] },
          keyReason: { type: Type.STRING },
          whatYouSawRight: { type: Type.STRING },
          whatYouMissed: { type: Type.STRING },
          betterAlternative: {
            type: Type.OBJECT,
            properties: {
              championId: { type: Type.STRING },
              reason: { type: Type.STRING }
            },
            required: ["championId", "reason"]
          },
          strategicConcept: { type: Type.STRING }
        },
        required: ["verdict", "keyReason", "whatYouSawRight", "whatYouMissed", "strategicConcept"]
      }
    },
    required: ["score", "explanation", "pros", "cons", "alternativeSuggestions", "tacticalTips", "insight"],
  };

  try {
    const text = await generateAIContentOrNull(prompt, schema);
    if (!text) return evaluateBanDeterministic(state, bannedChamp, effectiveChampions, settings);

    const parsed = JSON.parse(text);
    const detBan = evaluateBanDeterministic(state, bannedChamp, effectiveChampions, settings);
    if (parsed) {
      const minB = Math.max(0, baseScoreFromClass - 8);
      const maxB = Math.min(100, baseScoreFromClass + 8);
      const rawScore = typeof parsed.score === 'number' ? Math.round(parsed.score) : baseScoreFromClass;
      parsed.score = Math.min(maxB, Math.max(minB, rawScore));
      if (parsed.insight?.betterAlternative?.championId && takenChampNames.has(parsed.insight.betterAlternative.championId.toLowerCase())) {
        parsed.insight.betterAlternative = null;
      }
      if (Array.isArray(parsed.alternativeSuggestions)) {
        parsed.alternativeSuggestions = parsed.alternativeSuggestions.filter(
          (name: string) => typeof name === 'string' && !takenChampNames.has(name.toLowerCase())
        );
      }
      parsed.explanation = sanitizeSec14Prose(parsed.explanation);
      parsed.decisionTrace = detBan.decisionTrace;
      parsed.analysisOrigin = 'AI_ENHANCED';
    }
    return parsed || detBan;
  } catch (error) {
    console.error("[Server AI] evaluateBan failed, returning deterministic ban analysis:", error);
    return evaluateBanDeterministic(state, bannedChamp, effectiveChampions, settings);
  }
}

