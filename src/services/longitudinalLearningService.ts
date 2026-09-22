import { TacticalDecisionRecord, LongitudinalDimensionSummary, LongitudinalLearningSummary } from "../types";

const MINIMUM_SAMPLE_SIZE = 8;

/**
 * Normalizes draft phase from turn index.
 */
function getDraftPhaseFromTurnIndex(turnIndex: number, type: "PICK" | "BAN"): { key: string; label: string } {
  if (type === "BAN") {
    if (turnIndex <= 5) {
      return { key: "ban-phase-1", label: "BAN — Fase 1 (Bans Iniciales)" };
    }
    return { key: "ban-phase-2", label: "BAN — Fase 2 (Target Bans)" };
  } else {
    if (turnIndex <= 11) {
      return { key: "pick-phase-1", label: "PICK — Fase 1 (Apertura y Núcleo)" };
    }
    return { key: "pick-phase-2", label: "PICK — Fase 2 (Contraselección y Cierre)" };
  }
}

/**
 * Format archetype id into human-readable label.
 */
function formatArchetypeLabel(archetypeId: string): string {
  switch (archetypeId.toLowerCase()) {
    case "anti-dive":
      return "Arquetipo: Anti-Dive & Resiliencia";
    case "split-push":
      return "Arquetipo: Split-Push & 1-3-1 Tempo";
    case "wombo-combo":
      return "Arquetipo: Front-to-Back Teamfight (Wombo Combo)";
    case "poke-siege":
      return "Arquetipo: Poke & Asedio a Distancia";
    case "flex-ambiguity":
      return "Arquetipo: Flex Picks & Ambigüedad";
    case "off-meta-counter":
      return "Arquetipo: Pocket Counters Poco Convencionales";
    default:
      return `Arquetipo: ${archetypeId}`;
  }
}

/**
 * Evaluates a single grouping of tactical records.
 * Strictly respects the MINIMUM_SAMPLE_SIZE rule (>= 8).
 */
function evaluateDimension(
  dimensionType: "concept" | "decisionType" | "role" | "archetype" | "draftPhase",
  key: string,
  label: string,
  records: TacticalDecisionRecord[]
): LongitudinalDimensionSummary {
  const totalDecisions = records.length;
  const sampleSufficient = totalDecisions >= MINIMUM_SAMPLE_SIZE;

  // Compute verdict distribution
  const verdictDistribution = {
    EXCELLENT: 0,
    SOLID: 0,
    RISKY: 0,
    BLUNDER: 0,
  };

  let totalScore = 0;
  for (const r of records) {
    totalScore += r.score;
    if (r.verdict in verdictDistribution) {
      verdictDistribution[r.verdict]++;
    } else {
      verdictDistribution.SOLID++;
    }
  }

  const averageScore = totalDecisions > 0 ? Math.round(totalScore / totalDecisions) : 0;

  // Extract distinct blindspots
  const blindspotExamples: string[] = [];
  const seenBlindspots = new Set<string>();
  for (const r of records) {
    const b = r.missedBlindspot?.trim();
    if (b && b !== "No major tactical blindspots detected." && !seenBlindspots.has(b.toLowerCase())) {
      seenBlindspots.add(b.toLowerCase());
      blindspotExamples.push(b);
      if (blindspotExamples.length >= 4) break;
    }
  }

  // Temporal analysis (if enough sample)
  let temporalTrend: "IMPROVING" | "STABLE" | "DECLINING" | "INSUFFICIENT_DATA" = "INSUFFICIENT_DATA";
  let temporalDelta: number | undefined;

  if (sampleSufficient && records.length >= 6) {
    const midpoint = Math.floor(records.length / 2);
    const firstHalf = records.slice(0, midpoint);
    const secondHalf = records.slice(midpoint);

    const avgFirst = firstHalf.reduce((s, r) => s + r.score, 0) / firstHalf.length;
    const avgSecond = secondHalf.reduce((s, r) => s + r.score, 0) / secondHalf.length;

    temporalDelta = Math.round(avgSecond - avgFirst);
    if (temporalDelta >= 5) {
      temporalTrend = "IMPROVING";
    } else if (temporalDelta <= -5) {
      temporalTrend = "DECLINING";
    } else {
      temporalTrend = "STABLE";
    }
  }

  // Strict observation text: factual, probabilistic, no ungrounded psychobabble
  let observationText = "";

  if (!sampleSufficient) {
    observationText = "Todavía no hay suficientes decisiones para detectar un patrón.";
  } else {
    const excellentPct = Math.round((verdictDistribution.EXCELLENT / totalDecisions) * 100);
    const solidPct = Math.round((verdictDistribution.SOLID / totalDecisions) * 100);
    const riskyPct = Math.round((verdictDistribution.RISKY / totalDecisions) * 100);
    const blunderPct = Math.round((verdictDistribution.BLUNDER / totalDecisions) * 100);
    const highQualityPct = excellentPct + solidPct;

    let synthesis = `En una muestra de ${totalDecisions} decisiones registradas para ${label} (score promedio: ${averageScore}/100), el ${highQualityPct}% de las elecciones resultaron óptimas o sólidas (${verdictDistribution.EXCELLENT} EXCELLENT, ${verdictDistribution.SOLID} SOLID).`;

    if (verdictDistribution.RISKY + verdictDistribution.BLUNDER > 0) {
      const suboptimalCount = verdictDistribution.RISKY + verdictDistribution.BLUNDER;
      synthesis += ` En ${suboptimalCount} de ${totalDecisions} casos (${riskyPct + blunderPct}%), se identificaron desvíos tácticos (${verdictDistribution.RISKY} RISKY, ${verdictDistribution.BLUNDER} BLUNDER) generalmente asociados a priorizar respuestas secundarias o desatender el factor de escala o iniciación.`;
    } else {
      synthesis += ` No se registraron selecciones catalogadas como RISKY o BLUNDER en esta categoría.`;
    }

    if (temporalTrend === "IMPROVING") {
      synthesis += ` La trayectoria temporal muestra una evolución favorable (+${temporalDelta} puntos en la mitad más reciente respecto a las primeras decisiones).`;
    } else if (temporalTrend === "DECLINING") {
      synthesis += ` La trayectoria temporal muestra una leve dispersión reciente (${temporalDelta} puntos en las decisiones más recientes).`;
    } else if (temporalTrend === "STABLE") {
      synthesis += ` El rendimiento se mantiene regular y homogéneo a lo largo de la serie histórica observada.`;
    }

    observationText = synthesis;
  }

  return {
    dimensionType,
    key,
    label,
    totalDecisions,
    averageScore,
    verdictDistribution,
    sampleSufficient,
    observationText,
    blindspotExamples,
    temporalTrend,
    temporalDelta,
  };
}

/**
 * Pure function: Analyzes exclusively the persisted tactical history array
 * and extracts longitudinal patterns using a strict sample size of at least 8 decisions.
 */
export function generateLongitudinalLearningSummary(
  history: TacticalDecisionRecord[]
): LongitudinalLearningSummary {
  const validRecords = (history || []).filter(
    (r) => r && !(r as any).isUnavailable && typeof r.score === "number" && !isNaN(r.score) && r.verdict
  );

  if (validRecords.length === 0) {
    return {
      totalScenarios: 0,
      totalDecisions: 0,
      overallAverageScore: 0,
      verdictDistribution: {
        EXCELLENT: 0,
        SOLID: 0,
        RISKY: 0,
        BLUNDER: 0,
      },
      sufficientSampleAvailable: false,
      globalNotice: "Todavía no hay suficientes decisiones para detectar un patrón.",
      qualifiedDimensions: [],
      unqualifiedDimensions: [],
    };
  }

  const totalDecisions = validRecords.length;
  const uniqueScenarios = new Set(validRecords.map(r => r.scenarioId || r.id)).size;

  // Overall verdict distribution
  const verdictDistribution = {
    EXCELLENT: 0,
    SOLID: 0,
    RISKY: 0,
    BLUNDER: 0,
  };

  let sumScore = 0;
  for (const r of validRecords) {
    sumScore += r.score;
    if (r.verdict in verdictDistribution) {
      verdictDistribution[r.verdict]++;
    } else {
      verdictDistribution.SOLID++;
    }
  }

  const overallAverageScore = Math.round(sumScore / totalDecisions);

  // Groupings by dimensions
  const groups: Map<string, { dimensionType: "concept" | "decisionType" | "role" | "archetype" | "draftPhase"; key: string; label: string; records: TacticalDecisionRecord[] }> = new Map();

  function addToGroup(
    groupKey: string,
    dimensionType: "concept" | "decisionType" | "role" | "archetype" | "draftPhase",
    label: string,
    record: TacticalDecisionRecord
  ) {
    if (!groups.has(groupKey)) {
      groups.set(groupKey, { dimensionType, key: groupKey, label, records: [] });
    }
    groups.get(groupKey)!.records.push(record);
  }

  for (const r of validRecords) {
    // 1. Draft Phase & Decision Type
    const phaseInfo = getDraftPhaseFromTurnIndex(r.turnIndex, r.decisionType);
    addToGroup(phaseInfo.key, "draftPhase", phaseInfo.label, r);

    // 2. Decision Type
    addToGroup(`type-${r.decisionType.toLowerCase()}`, "decisionType", `Decisiones de ${r.decisionType}`, r);

    // 3. Role (if pick)
    if (r.role) {
      addToGroup(`role-${r.role.toLowerCase()}`, "role", `Rol: ${r.role}`, r);
    }

    // 4. Archetype
    if (r.archetype) {
      const archLabel = formatArchetypeLabel(r.archetype);
      addToGroup(`archetype-${r.archetype.toLowerCase()}`, "archetype", archLabel, r);
    }

    // 5. Strategic Concept
    if (r.strategicConcept && r.strategicConcept.trim().length > 3) {
      const conceptKey = `concept-${r.strategicConcept.trim().toLowerCase().replace(/[^a-z0-9]/g, "-")}`;
      addToGroup(conceptKey, "concept", `Concepto: "${r.strategicConcept.trim()}"`, r);
    }
  }

  const qualifiedDimensions: LongitudinalDimensionSummary[] = [];
  const unqualifiedDimensions: { key: string; label: string; currentCount: number; neededCount: number }[] = [];

  for (const group of groups.values()) {
    const evaluated = evaluateDimension(group.dimensionType, group.key, group.label, group.records);
    if (evaluated.sampleSufficient) {
      qualifiedDimensions.push(evaluated);
    } else {
      unqualifiedDimensions.push({
        key: group.key,
        label: group.label,
        currentCount: group.records.length,
        neededCount: MINIMUM_SAMPLE_SIZE,
      });
    }
  }

  // Sort qualified dimensions by total decisions descending
  qualifiedDimensions.sort((a, b) => b.totalDecisions - a.totalDecisions);

  // Sort unqualified dimensions by proximity to target (highest count first)
  unqualifiedDimensions.sort((a, b) => b.currentCount - a.currentCount);

  const sufficientSampleAvailable = qualifiedDimensions.length > 0 || totalDecisions >= MINIMUM_SAMPLE_SIZE;

  let globalNotice = "";
  if (!sufficientSampleAvailable) {
    globalNotice = "Todavía no hay suficientes decisiones para detectar un patrón.";
  } else if (qualifiedDimensions.length === 0) {
    globalNotice = `Se han registrado ${totalDecisions} decisiones en total, pero ninguna categoría específica ha alcanzado las ${MINIMUM_SAMPLE_SIZE} observaciones requeridas para confirmar un patrón recurrente.`;
  } else {
    globalNotice = `Análisis longitudinal activo con ${qualifiedDimensions.length} dimensión(es) que cuentan con muestra suficiente (≥${MINIMUM_SAMPLE_SIZE} decisiones).`;
  }

  return {
    totalScenarios: uniqueScenarios,
    totalDecisions,
    overallAverageScore,
    verdictDistribution,
    sufficientSampleAvailable,
    globalNotice,
    qualifiedDimensions,
    unqualifiedDimensions,
  };
}
