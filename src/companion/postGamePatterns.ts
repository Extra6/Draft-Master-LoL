/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * Patrones recurrentes entre partidas del post-partida.
 */
import type { RecurringPattern, RecurringPatternsReport, PostGameAnalysis } from './postGameTypes';
import { laneToRole, type RecentGame } from './playerProfile';

export const MIN_PATTERN_GAMES = 4;

export function analyzeRecurringPatterns(
  recentGames: RecentGame[],
  currentAnalysis?: Omit<PostGameAnalysis, 'recurringPatterns'> | null,
  recentAnalyses: Array<Omit<PostGameAnalysis, 'recurringPatterns'>> = [],
): RecurringPatternsReport {
  // Combinamos análisis ricos disponibles con el historial reciente sin duplicar la partida actual.
  const combinedGames: RecentGame[] = [...recentGames];
  if (currentAnalysis) {
    const alreadyInRecent = combinedGames.some(
      (g) =>
        (currentAnalysis.matchId && g.championId === currentAnalysis.me.championId && Math.abs(g.durationMin - currentAnalysis.durationSec / 60) < 0.25 && g.kills === currentAnalysis.me.kills && g.deaths === currentAnalysis.me.deaths),
    );
    if (!alreadyInRecent) {
      combinedGames.unshift({
        championId: currentAnalysis.me.championId,
        role: currentAnalysis.me.role,
        win: currentAnalysis.win,
        kills: currentAnalysis.me.kills,
        deaths: currentAnalysis.me.deaths,
        assists: currentAnalysis.me.assists,
        cs: currentAnalysis.fundamentals.csTotal,
        durationMin: Math.max(1, currentAnalysis.durationSec / 60),
        gold: 0,
        damage: 0,
        vision: currentAnalysis.fundamentals.visionScore,
        createdAt: Date.now(),
        queueId: currentAnalysis.queueId,
      });
    }
  }

  // Solo partidas reales de Grieta (filtrar remakes < 5 min)
  const validGames = combinedGames.filter((g) => g.durationMin >= 5).slice(0, 20);
  const n = validGames.length;
  if (n < MIN_PATTERN_GAMES) {
    return {
      sampleSize: n,
      insufficientSample: true,
      patterns: [],
      summary: `Muestra insuficiente (${n}/${MIN_PATTERN_GAMES} partidas recientes) para identificar patrones recurrentes sin inventar lecturas.`,
    };
  }

  const patterns: RecurringPattern[] = [];

  // 1. Patrones profundos sobre análisis con timeline (si se acumularon ≥ 3 análisis en sesión)
  const allAnalyses = currentAnalysis
    ? [currentAnalysis, ...recentAnalyses.filter((a) => a.matchId !== currentAnalysis.matchId)]
    : [...recentAnalyses];
  const withTimeline = allAnalyses.filter((a) => a.hasTimeline);

  if (withTimeline.length >= 3) {
    const preObjCount = withTimeline.filter((a) => a.deaths.preObjectiveDeaths >= 1).length;
    if (preObjCount >= Math.ceil(withTimeline.length * 0.5)) {
      patterns.push({
        id: 'pattern-pre-objective-deaths',
        kind: 'IMPROVE',
        sampleSize: withTimeline.length,
        affectedGames: preObjCount,
        title: 'Muertes repetidas antes de objetivos',
        metricText: `${preObjCount}/${withTimeline.length} partidas con timeline`,
        action: 'Poné alarma mental 60s antes de cada Dragón/Barón para reiniciar oleadas y no quedar expuesto.',
      });
    }

    const thrownLeads = withTimeline.filter(
      (a) => a.gold.trajectory === 'THROWN_LEAD' || ((a.gold.laneDiffAt14 ?? 0) >= 500 && !a.win),
    ).length;
    if (thrownLeads >= 2) {
      patterns.push({
        id: 'pattern-leads-not-converted',
        kind: 'IMPROVE',
        sampleSize: withTimeline.length,
        affectedGames: thrownLeads,
        title: 'Ventajas al 14\' no convertidas en victoria',
        metricText: `${thrownLeads}/${withTimeline.length} partidas analizadas`,
        action: 'Traducí tu ventaja temprana en torres exteriores y visión profunda antes de forzar peleas en solitario.',
      });
    }

    const nonSupAnalyses = withTimeline.filter((a) => a.me.role !== 'SUPPORT');
    if (nonSupAnalyses.length >= 3) {
      const drops = nonSupAnalyses.filter(
        (a) => a.fundamentals.csDropOffPerMin !== null && a.fundamentals.csDropOffPerMin >= 1.8 && (a.fundamentals.postLaneCsPerMin ?? 9) < 5.6,
      ).length;
      if (drops >= Math.ceil(nonSupAnalyses.length * 0.5)) {
        patterns.push({
          id: 'pattern-midgame-cs-drop',
          kind: 'IMPROVE',
          sampleSize: nonSupAnalyses.length,
          affectedGames: drops,
          title: 'Caída recurrente de farmeo tras el minuto 14',
          metricText: `${drops}/${nonSupAnalyses.length} partidas con caída ≥ 1.8 CS/min`,
          action: 'Evitá quedarte en ARAM de mid sin motivo: recolectá la oleada lateral antes de cada agrupación.',
        });
      }
    }
  }

  // 2. Patrones transversales sobre historial reciente (hasta 20 partidas)
  const avgDeaths = validGames.reduce((s, g) => s + g.deaths, 0) / n;
  const highDeathGames = validGames.filter((g) => g.deaths >= 6).length;
  const losses = validGames.filter((g) => !g.win);
  const avgDeathsLoss = losses.length > 0 ? losses.reduce((s, g) => s + g.deaths, 0) / losses.length : null;

  if (avgDeaths >= 5.8 || highDeathGames >= Math.ceil(n * 0.5)) {
    patterns.push({
      id: 'pattern-high-deaths',
      kind: 'IMPROVE',
      sampleSize: n,
      affectedGames: highDeathGames,
      title: 'Exceso recurrente de muertes',
      metricText: `${avgDeaths.toFixed(1)} muertes/partida (${highDeathGames}/${n} con ≥6)${avgDeathsLoss !== null ? ` · ${avgDeathsLoss.toFixed(1)} en derrotas` : ''}`,
      action: 'Reducí riesgos sin visión y priorizá no ceder muertes evitables en mid-game.',
    });
  } else if (avgDeaths <= 3.8) {
    patterns.push({
      id: 'pattern-clean-survival',
      kind: 'STRENGTH',
      sampleSize: n,
      affectedGames: validGames.filter((g) => g.deaths <= 4).length,
      title: 'Consistencia para evitar muertes innecesarias',
      metricText: `${avgDeaths.toFixed(1)} muertes promedio en ${n} partidas`,
      action: 'Mantené ese criterio de posicionamiento incluso cuando tu equipo va por detrás.',
    });
  }

  const nonSupGames = validGames.filter((g) => g.role !== 'SUPPORT');
  if (nonSupGames.length >= MIN_PATTERN_GAMES) {
    const csValues = nonSupGames.map((g) => g.cs / g.durationMin);
    const avgCs = csValues.reduce((s, x) => s + x, 0) / nonSupGames.length;
    const lowCsCount = csValues.filter((x) => x < 5.3).length;
    const highCsCount = csValues.filter((x) => x >= 7.0).length;

    if (lowCsCount >= Math.ceil(nonSupGames.length * 0.6)) {
      patterns.push({
        id: 'pattern-low-cs',
        kind: 'IMPROVE',
        sampleSize: nonSupGames.length,
        affectedGames: lowCsCount,
        title: 'Ritmo de farmeo por debajo del objetivo',
        metricText: `${avgCs.toFixed(1)} CS/min promedio (${lowCsCount}/${nonSupGames.length} bajo 5.3)`,
        action: 'Mejorá last-hit temprano y asignación de oleadas laterales después del minuto 14.',
      });
    } else if (highCsCount >= Math.ceil(nonSupGames.length * 0.5) && avgCs >= 6.8) {
      patterns.push({
        id: 'pattern-strong-farm',
        kind: 'STRENGTH',
        sampleSize: nonSupGames.length,
        affectedGames: highCsCount,
        title: 'Ritmo de economía sólido',
        metricText: `${avgCs.toFixed(1)} CS/min en ${nonSupGames.length} partidas`,
        action: 'Usá esa ventaja consistente de recursos para liderar las peleas de tercer objeto.',
      });
    }
  }

  const visionGames = validGames.filter((g) => g.vision > 0 || g.durationMin >= 15);
  if (visionGames.length >= MIN_PATTERN_GAMES) {
    const isLowVision = (g: RecentGame) => {
      const vpm = g.vision / g.durationMin;
      const minNeed = g.role === 'SUPPORT' ? 1.15 : g.role === 'JUNGLE' ? 0.65 : 0.45;
      return vpm < minNeed;
    };
    const isHighVision = (g: RecentGame) => {
      const vpm = g.vision / g.durationMin;
      const target = g.role === 'SUPPORT' ? 1.65 : g.role === 'JUNGLE' ? 0.95 : 0.72;
      return vpm >= target;
    };
    const lowVisCount = visionGames.filter(isLowVision).length;
    const highVisCount = visionGames.filter(isHighVision).length;
    const avgVpm = visionGames.reduce((s, g) => s + g.vision / g.durationMin, 0) / visionGames.length;

    if (lowVisCount >= Math.ceil(visionGames.length * 0.6)) {
      patterns.push({
        id: 'pattern-low-vision',
        kind: 'IMPROVE',
        sampleSize: visionGames.length,
        affectedGames: lowVisCount,
        title: 'Hábito bajo de visión en el mapa',
        metricText: `${avgVpm.toFixed(2)} visión/min (${lowVisCount}/${visionGames.length} por debajo de su rol)`,
        action: 'Comprá Control Wards con regularidad y usá trinket en entradas de río antes de empujar.',
      });
    } else if (highVisCount >= Math.ceil(visionGames.length * 0.5)) {
      patterns.push({
        id: 'pattern-strong-vision',
        kind: 'STRENGTH',
        sampleSize: visionGames.length,
        affectedGames: highVisCount,
        title: 'Control de visión constante',
        metricText: `${avgVpm.toFixed(2)} visión/min en ${visionGames.length} partidas`,
        action: 'Seguí colocando visión adelantada antes de rotar con tu jungla o soporte.',
      });
    }
  }

  const summary =
    patterns.length > 0
      ? `${patterns.filter((p) => p.kind === 'IMPROVE').length} hábito(s) a corregir y ${patterns.filter((p) => p.kind === 'STRENGTH').length} fortaleza(s) en ${n} partidas.`
      : `Sin desvíos marcados en tus últimas ${n} partidas.`;

  return {
    sampleSize: n,
    insufficientSample: false,
    patterns: patterns.slice(0, 5),
    summary,
  };
}

// ---------- Orquestador principal ----------
