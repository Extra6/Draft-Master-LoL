/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * Síntesis de lecciones y prioridades del post-partida.
 */
import type { ImpactSeverity, PostGameParticipant, PostGameMatchInput, PhasePerformance, DeathsAnalysis, GoldAnalysis, ObjectivesAnalysis, LaningAnalysis, FundamentalsAnalysis, PostGameInsight, ActionablePriority } from './postGameTypes';

export function synthesizeInsights(
  match: PostGameMatchInput,
  me: PostGameParticipant,
  phases: PhasePerformance[],
  deaths: DeathsAnalysis,
  gold: GoldAnalysis,
  objectives: ObjectivesAnalysis,
  laning: LaningAnalysis,
  fundamentals: FundamentalsAnalysis,
): {
  keyStrengths: PostGameInsight[];
  keyMistakes: PostGameInsight[];
  topActionablePriority: ActionablePriority[];
} {
  const strengths: PostGameInsight[] = [];
  const mistakes: PostGameInsight[] = [];
  const durationMin = Math.max(1, match.durationSec / 60);

  // ---- ERRORES ----
  if (deaths.topCostlyDeaths.length > 0 && deaths.topCostlyDeaths[0].impactScore >= 6) {
    const worst = deaths.topCostlyDeaths[0];
    mistakes.push({
      id: 'costly-death',
      kind: 'MISTAKE',
      severity: worst.impactLevel,
      title: `Muerte de alto costo al ${worst.timeLabel}`,
      detail: worst.summary,
      timestampLabel: worst.timeLabel,
    });
  }

  if (gold.trajectory === 'THROWN_LEAD') {
    mistakes.push({
      id: 'thrown-lead',
      kind: 'MISTAKE',
      severity: 'HIGH',
      title: 'Ventaja temprana no convertida',
      detail: gold.summary,
    });
  }

  if (
    me.role !== 'SUPPORT' &&
    fundamentals.csDropOffPerMin !== null &&
    fundamentals.csDropOffPerMin >= 1.8 &&
    fundamentals.postLaneCsPerMin !== null &&
    fundamentals.postLaneCsPerMin < 5.5
  ) {
    mistakes.push({
      id: 'post-lane-cs-drop',
      kind: 'MISTAKE',
      severity: 'HIGH',
      title: `Caída de farmeo tras el 14' (−${fundamentals.csDropOffPerMin} CS/min)`,
      detail: `Pasaste de ${fundamentals.earlyCsPerMin} CS/min en carril a ${fundamentals.postLaneCsPerMin} CS/min en mid/late al rotar sin recoger oleadas.`,
    });
  } else if (fundamentals.csVerdict === 'LOW') {
    mistakes.push({
      id: 'low-cs',
      kind: 'MISTAKE',
      severity: 'MODERATE',
      title: `Ingreso de súbditos bajo (${fundamentals.csPerMin} CS/min)`,
      detail: `Cerraste con ${fundamentals.csTotal} CS en ${Math.round(durationMin)} min; limitó tu acceso a picos de objetos.`,
    });
  }

  if (laning.verdict === 'BEHIND' && laning.available) {
    mistakes.push({
      id: 'lane-deficit',
      kind: 'MISTAKE',
      severity: (laning.earlyDeaths ?? 0) >= 2 ? 'HIGH' : 'MODERATE',
      title: 'Desventaja en fase de líneas (0–14m)',
      detail: laning.summary,
    });
  }

  if (deaths.isolatedMidLateDeaths >= 2) {
    mistakes.push({
      id: 'isolated-deaths',
      kind: 'MISTAKE',
      severity: 'HIGH',
      title: `${deaths.isolatedMidLateDeaths} muertes aisladas en mid/late`,
      detail: 'Moriste lejos de tu equipo o sin intercambio en momentos donde el mapa requería control de oleadas o setup.',
    });
  } else if (!deaths.available && me.deaths >= 7) {
    mistakes.push({
      id: 'high-deaths',
      kind: 'MISTAKE',
      severity: 'HIGH',
      title: `Exceso de muertes (${me.deaths})`,
      detail: `${me.deaths} muertes en ${Math.round(durationMin)} min regalaron tiempo fuera del mapa y presión de mapa.`,
    });
  }

  if (fundamentals.visionVerdict === 'LOW' || (durationMin >= 20 && fundamentals.controlWardsBought === 0 && (me.role === 'SUPPORT' || me.role === 'JUNGLE'))) {
    mistakes.push({
      id: 'low-vision',
      kind: 'MISTAKE',
      severity: me.role === 'SUPPORT' ? 'HIGH' : 'MODERATE',
      title: 'Control de visión insuficiente',
      detail: `${fundamentals.visionPerMin} visión/min (${fundamentals.wardsPlaced} wards puestos, ${fundamentals.controlWardsBought} Control Wards comprados).`,
    });
  }

  if (objectives.verdict === 'LOW') {
    mistakes.push({
      id: 'low-objectives',
      kind: 'MISTAKE',
      severity: 'HIGH',
      title: 'Baja incidencia en objetivos',
      detail:
        objectives.missedObjectiveWindows >= 2
          ? `Faltaste a ${objectives.missedObjectiveWindows} ventanas de objetivos rivales por estar muerto.`
          : objectives.summary,
    });
  }

  if (
    me.role !== 'SUPPORT' &&
    fundamentals.goldSharePct >= 23 &&
    fundamentals.damageSharePct <= fundamentals.goldSharePct - 7
  ) {
    mistakes.push({
      id: 'low-dmg-conversion',
      kind: 'MISTAKE',
      severity: 'MODERATE',
      title: 'Baja conversión de oro en daño',
      detail: `Concentraste ${fundamentals.goldSharePct}% del oro del equipo pero generaste solo ${fundamentals.damageSharePct}% del daño a campeones.`,
    });
  }

  // ---- ACIERTOS ----
  if (laning.verdict === 'DOMINANT' || laning.verdict === 'AHEAD') {
    strengths.push({
      id: 'strong-lane',
      kind: 'STRENGTH',
      severity: laning.verdict === 'DOMINANT' ? 'HIGH' : 'MODERATE',
      title: 'Línea ganada al minuto 14',
      detail: laning.summary,
    });
  }

  if (objectives.verdict === 'HIGH') {
    strengths.push({
      id: 'high-objectives',
      kind: 'STRENGTH',
      severity: 'HIGH',
      title: 'Presencia decisiva en objetivos',
      detail: objectives.summary,
    });
  }

  if (deaths.totalDeaths <= 3 && durationMin >= 20 && deaths.preObjectiveDeaths === 0) {
    strengths.push({
      id: 'clean-survival',
      kind: 'STRENGTH',
      severity: 'HIGH',
      title: `Disciplina de supervivencia (${deaths.totalDeaths} muertes)`,
      detail: `No regalaste ninguna muerte antes de objetivos rivales en ${Math.round(durationMin)} min.`,
    });
  }

  if (fundamentals.damageVerdict === 'HIGH') {
    strengths.push({
      id: 'high-damage',
      kind: 'STRENGTH',
      severity: 'HIGH',
      title: `Impacto ofensivo (${fundamentals.damageSharePct}% del daño)`,
      detail: `${fundamentals.damagePerMin} DPM con eficiencia de ${fundamentals.damagePerGold} daño por cada punto de oro.`,
    });
  }

  if (fundamentals.csVerdict === 'HIGH' && (fundamentals.csDropOffPerMin === null || fundamentals.csDropOffPerMin < 1.5)) {
    strengths.push({
      id: 'consistent-farm',
      kind: 'STRENGTH',
      severity: 'MODERATE',
      title: `Farmeo sostenido (${fundamentals.csPerMin} CS/min)`,
      detail:
        fundamentals.postLaneCsPerMin !== null
          ? `Mantuviste ${fundamentals.postLaneCsPerMin} CS/min después del minuto 14 sin perder oleadas.`
          : `${fundamentals.csTotal} CS totales para sostener tus picos de poder.`,
    });
  }

  if (fundamentals.visionVerdict === 'HIGH') {
    strengths.push({
      id: 'strong-vision',
      kind: 'STRENGTH',
      severity: 'MODERATE',
      title: `Control de visión destacado (${fundamentals.visionPerMin}/min)`,
      detail: `${fundamentals.controlWardsBought} Control Wards y ${fundamentals.wardsKilled} wards rivales denegados.`,
    });
  }

  if (gold.trajectory === 'COMEBACK') {
    strengths.push({
      id: 'comeback',
      kind: 'STRENGTH',
      severity: 'HIGH',
      title: 'Capacidad de remontada',
      detail: gold.summary,
    });
  }

  const sevRank: Record<ImpactSeverity, number> = { CRITICAL: 4, HIGH: 3, MODERATE: 2, LOW: 1 };
  const keyMistakes = [...mistakes].sort((a, b) => sevRank[b.severity] - sevRank[a.severity]).slice(0, 3);
  const keyStrengths = [...strengths].sort((a, b) => sevRank[b.severity] - sevRank[a.severity]).slice(0, 3);

  const topActionablePriority: ActionablePriority[] = [];
  for (const m of keyMistakes.slice(0, 2)) {
    if (m.id === 'costly-death' || m.id === 'isolated-deaths' || m.id === 'high-deaths') {
      topActionablePriority.push({
        id: 'priority-deaths',
        title: 'Evitar muertes 45s antes de objetivos y sin visión lateral',
        why: m.detail,
        nextGameAction: 'Antes de cruzar río o empujar tier 2 tras min 14, verificá temporizador de Dragón/Barón y posición de los 5 rivales.',
      });
    } else if (m.id === 'post-lane-cs-drop' || m.id === 'low-cs') {
      topActionablePriority.push({
        id: 'priority-cs',
        title: 'Sostener el farmeo tras la fase de líneas (14m+)',
        why: m.detail,
        nextGameAction: 'Limpiá la oleada lateral asignada antes de agrupar hacia medio para no quedar atrás en experiencia y oro.',
      });
    } else if (m.id === 'thrown-lead') {
      topActionablePriority.push({
        id: 'priority-convert-lead',
        title: 'Convertir ventajas tempranas en torres y épicos sin forzar',
        why: m.detail,
        nextGameAction: 'Con ventaja al 14\', rotá a torres exteriores y visión profunda en la jungla rival antes de buscar peleas 5v5.',
      });
    } else if (m.id === 'lane-deficit') {
      topActionablePriority.push({
        id: 'priority-lane',
        title: 'Proteger los primeros niveles y los timers de gank (0–14m)',
        why: m.detail,
        nextGameAction: 'Si perdés el push temprano, priorizá XP y control de oleada cerca de torre en vez de intercambiar sin información del jungla.',
      });
    } else if (m.id === 'low-vision') {
      topActionablePriority.push({
        id: 'priority-vision',
        title: 'Comprar Control Wards y limpiar visión antes de objetivos',
        why: m.detail,
        nextGameAction: 'Llevá al menos 1 Control Ward en cada back relevante previo a Dragón o Barón.',
      });
    } else if (m.id === 'low-objectives') {
      topActionablePriority.push({
        id: 'priority-objectives',
        title: 'Llegar 30s antes al río en ventanas de objetivos neutros',
        why: m.detail,
        nextGameAction: 'Empujá tu línea 40s antes del spawn para rotar primero junto a tu jungla/soporte.',
      });
    } else if (m.id === 'low-dmg-conversion') {
      topActionablePriority.push({
        id: 'priority-dmg',
        title: 'Transformar el oro acumulado en presencia real en teamfights',
        why: m.detail,
        nextGameAction: 'Jugá alrededor de tus picos de 2 y 3 objetos forzando objetivos con ventaja numérica.',
      });
    }
  }

  if (topActionablePriority.length === 0) {
    const worstPhase = phases.find((p) => p.available && p.verdict === 'BEHIND');
    topActionablePriority.push({
      id: 'priority-clean',
      title: worstPhase ? `Ajustar consistencia en fase ${worstPhase.windowLabel}` : 'Mantener disciplina de mapa y objetivos',
      why: worstPhase ? worstPhase.summary : 'No se detectaron errores críticos estructurales en esta partida.',
      nextGameAction: worstPhase
        ? 'Revisá las transiciones al inicio de esa ventana para sostener ritmo de oro y presión.'
        : 'Repetí la gestión de oleadas, control de visión y presencia en objetivos de esta partida.',
    });
  }

  return { keyStrengths, keyMistakes, topActionablePriority };
}

// ---------- Patrones recurrentes multi-partida ----------
