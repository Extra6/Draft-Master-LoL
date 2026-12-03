import { TacticalDecisionRecord, LongitudinalDimensionSummary, LongitudinalLearningSummary, BehavioralPatternObservation } from "../types";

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
    case "flex-ambiguity":
      return "Flex Picks & Ambigüedad de Carriles";
    case "blind-pick-safety":
      return "Estabilidad en Selección a Ciegas";
    case "counterpick":
      return "Respuesta Directa (Counterpick)";
    case "lane-matchup":
      return "Dinámica de Enfrentamiento 1v1 / 2v2";
    case "composition-building":
      return "Construcción Estructural de Composición";
    case "damage-distribution":
      return "Distribución de Perfil de Daño";
    case "anti-dive":
      return "Anti-Dive & Protección de Retaguardia";
    case "dive":
      return "Zambullida Coordinada (Dive)";
    case "poke-vs-engage":
    case "poke-siege":
      return "Poke & Asedio vs Iniciación";
    case "split-push":
      return "Split-Push & Presión Lateral";
    case "front-to-back":
    case "wombo-combo":
      return "Front-to-Back & Peleas Agrupadas";
    case "scaling-vs-early":
      return "Curva de Escalado vs Ritmo Temprano";
    case "protect-the-carry":
      return "Protección de Hipercarry";
    case "objective-control":
      return "Control de Zonas & Objetivos Épicos";
    case "mechanical-counterplay":
    case "off-meta-counter":
      return "Contrajuego Mecánico Específico";
    default:
      return `Escenario: ${archetypeId}`;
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
    (r) =>
      r &&
      !(r as TacticalDecisionRecord & { isUnavailable?: boolean }).isUnavailable &&
      typeof r.score === "number" &&
      !isNaN(r.score) &&
      r.verdict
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

  // Verifiable Behavioral Patterns (Sec 16: Evidence-gated >= MINIMUM_SAMPLE_SIZE, zero psychological labels)
  const behavioralPatterns: BehavioralPatternObservation[] = [];
  if (totalDecisions >= MINIMUM_SAMPLE_SIZE) {
    const pickRecords = validRecords.filter(r => r.decisionType === "PICK");

    // 1. Blind pick preference / performance
    const blindPicks = pickRecords.filter(r => r.turnIndex <= 8 || /blind|ciegas/i.test(r.strategicConcept || "") || (r.archetype || "") === "blind-pick-safety");
    if (blindPicks.length >= 4) {
      const ratePct = Math.round((blindPicks.length / Math.max(1, pickRecords.length)) * 100);
      const blindAvg = Math.round(blindPicks.reduce((s, r) => s + r.score, 0) / blindPicks.length);
      behavioralPatterns.push({
        id: "blind-pick-tendency",
        label: "Frecuencia en selecciones a ciegas",
        evidenceCount: blindPicks.length,
        totalRelevant: pickRecords.length,
        ratePct,
        observation: `${blindPicks.length} de ${pickRecords.length} picks (${ratePct}%) se ejecutaron sin oponente directo revelado, con un promedio de ${blindAvg}/100.`
      });
    }

    // 2. Comfort champion repetition
    if (pickRecords.length >= MINIMUM_SAMPLE_SIZE) {
      const counts = new Map<string, number>();
      for (const r of pickRecords) {
        counts.set(r.championId, (counts.get(r.championId) || 0) + 1);
      }
      const maxRepeat = Math.max(...Array.from(counts.values()));
      const repeatedTop = Array.from(counts.entries()).filter(([, c]) => c >= 3);
      if (repeatedTop.length > 0 && maxRepeat >= 3) {
        const totalRepeated = repeatedTop.reduce((s, [, c]) => s + c, 0);
        const ratePct = Math.round((totalRepeated / pickRecords.length) * 100);
        behavioralPatterns.push({
          id: "comfort-repetition",
          label: "Recurrencia en campeones habituales",
          evidenceCount: totalRepeated,
          totalRelevant: pickRecords.length,
          ratePct,
          observation: `${totalRepeated} de ${pickRecords.length} selecciones (${ratePct}%) se concentraron en los mismos ${repeatedTop.length} campeón(es) (${repeatedTop.map(([n, c]) => `${n}: ${c}`).join(", ")}).`
        });
      }
    }

    // 3. Damage distribution oversights
    const damageBlindspots = validRecords.filter(r => /dañ[oa]\s*(físic|mágic|único)|resistencia|armadura|perfil\s*de\s*daño/i.test(r.missedBlindspot || ""));
    if (damageBlindspots.length >= 3) {
      const ratePct = Math.round((damageBlindspots.length / totalDecisions) * 100);
      behavioralPatterns.push({
        id: "damage-distribution-oversight",
        label: "Descuido en distribución de daño",
        evidenceCount: damageBlindspots.length,
        totalRelevant: totalDecisions,
        ratePct,
        observation: `En ${damageBlindspots.length} de ${totalDecisions} decisiones (${ratePct}%) se registró desequilibrio de daño físico/mágico en la composición.`
      });
    }

    // 4. Lane matchup underestimation (solid team value but weak lane value)
    const picksWithDualScores = pickRecords.filter(r => typeof r.laneValue === "number" && typeof r.compositionValue === "number");
    const underestimatedLane = picksWithDualScores.filter(r => (r.laneValue ?? 50) < 48 && (r.compositionValue ?? 50) >= 62);
    if (picksWithDualScores.length >= 4 && underestimatedLane.length >= 3) {
      const ratePct = Math.round((underestimatedLane.length / picksWithDualScores.length) * 100);
      behavioralPatterns.push({
        id: "lane-matchup-underestimation",
        label: "Concesión frecuente de prioridad en línea",
        evidenceCount: underestimatedLane.length,
        totalRelevant: picksWithDualScores.length,
        ratePct,
        observation: `En ${underestimatedLane.length} de ${picksWithDualScores.length} picks (${ratePct}%) la elección privilegió encaje grupal (Comp ≥62) asumiendo un enfrentamiento directo desfavorable (Lane <48).`
      });
    }

    // 5. Over-prioritizing isolated combos over team structure
    const comboOverStructure = picksWithDualScores.filter(r =>
      (r.compositionValue ?? 50) < 55 &&
      /sinergia|combo|wombo|interacción/i.test(`${r.strategicConcept || ""} ${r.missedBlindspot || ""}`)
    );
    if (picksWithDualScores.length >= 4 && comboOverStructure.length >= 3) {
      const ratePct = Math.round((comboOverStructure.length / picksWithDualScores.length) * 100);
      behavioralPatterns.push({
        id: "synergy-over-structure",
        label: "Priorización de sinergia aislada sobre estructura",
        evidenceCount: comboOverStructure.length,
        totalRelevant: picksWithDualScores.length,
        ratePct,
        observation: `En ${comboOverStructure.length} de ${picksWithDualScores.length} selecciones (${ratePct}%) se priorizó una combinación específica por encima de las necesidades estructurales del 5v5.`
      });
    }

    // 6. Win condition oversight
    const winConBlindspots = validRecords.filter(r => /condición\s*de\s*victoria|win\s*condition|split|iniciación|objetivo/i.test(r.missedBlindspot || ""));
    if (winConBlindspots.length >= 3) {
      const ratePct = Math.round((winConBlindspots.length / totalDecisions) * 100);
      behavioralPatterns.push({
        id: "win-condition-oversight",
        label: "Brechas en consolidación de condición de victoria",
        evidenceCount: winConBlindspots.length,
        totalRelevant: totalDecisions,
        ratePct,
        observation: `En ${winConBlindspots.length} de ${totalDecisions} decisiones (${ratePct}%) el punto pendiente señalado involucró el plan principal o la condición de victoria del equipo.`
      });
    }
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
    behavioralPatterns,
  };
}
