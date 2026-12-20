/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * Análisis de oro y de muertes del post-partida.
 */
import type { ImpactSeverity, DeathContext, PostGameParticipant, PostGameTimelineEvent, PostGameMatchInput, DeathConsequence, AnalyzedDeath, DeathsAnalysis, GoldCheckpoint, GoldTrajectory, GoldAnalysis } from './postGameTypes';
import { formatMatchTime, signed, phaseForSec, frameAtOrNearMinute, frameAtSec, teamGoldInFrame, monsterLabelEs, estimateRespawnWindowSec } from './postGameShared';

export function analyzeGold(
  match: PostGameMatchInput,
  me: PostGameParticipant,
  opponent: PostGameParticipant | null,
  allyIds: number[],
  enemyIds: number[],
): GoldAnalysis {
  const frames = match.timeline?.frames ?? [];
  const durationMin = Math.max(1, match.durationSec / 60);
  const myTeamTotalGold = match.participants.filter((p) => p.teamId === me.teamId).reduce((s, p) => s + p.goldEarned, 0);
  const enemyTeamTotalGold = match.participants.filter((p) => p.teamId !== me.teamId).reduce((s, p) => s + p.goldEarned, 0);
  const teamDiffEnd = myTeamTotalGold - enemyTeamTotalGold;
  const laneDiffEnd = opponent ? me.goldEarned - opponent.goldEarned : null;

  if (frames.length < 2) {
    return {
      availableTimeline: false,
      checkpoints: [
        {
          minute: Math.round(durationMin),
          label: 'Final',
          myGold: me.goldEarned,
          opponentGold: opponent ? opponent.goldEarned : null,
          laneDiff: laneDiffEnd,
          teamDiff: teamDiffEnd,
        },
      ],
      laneDiffAt10: null,
      laneDiffAt14: null,
      laneDiffAt20: null,
      laneDiffEnd,
      teamDiffAt10: null,
      teamDiffAt14: null,
      teamDiffAt20: null,
      teamDiffEnd,
      peakTeamLead: Math.max(0, teamDiffEnd),
      worstTeamDeficit: Math.min(0, teamDiffEnd),
      peakLaneLead: laneDiffEnd !== null ? Math.max(0, laneDiffEnd) : null,
      worstLaneDeficit: laneDiffEnd !== null ? Math.min(0, laneDiffEnd) : null,
      trajectory: teamDiffEnd >= 1500 && me.win ? 'SNOWBALLED' : teamDiffEnd <= -1500 && !me.win ? 'CHRONIC_DEFICIT' : 'BACK_AND_FORTH',
      summary:
        laneDiffEnd !== null
          ? `Sin timeline minuto a minuto: diferencia final de ${signed(laneDiffEnd)} oro vs ${opponent?.championId ?? 'rival'} y ${signed(teamDiffEnd)} oro de equipo.`
          : `Sin timeline minuto a minuto: diferencia final de ${signed(teamDiffEnd)} oro de equipo.`,
    };
  }

  let peakTeamLead = 0;
  let worstTeamDeficit = 0;
  let peakLaneLead: number | null = opponent ? 0 : null;
  let worstLaneDeficit: number | null = opponent ? 0 : null;

  for (const f of frames) {
    const tDiff = teamGoldInFrame(f, allyIds) - teamGoldInFrame(f, enemyIds);
    if (tDiff > peakTeamLead) peakTeamLead = tDiff;
    if (tDiff < worstTeamDeficit) worstTeamDeficit = tDiff;
    if (opponent) {
      const myG = f.participants[me.participantId]?.totalGold;
      const oppG = f.participants[opponent.participantId]?.totalGold;
      if (typeof myG === 'number' && typeof oppG === 'number') {
        const lDiff = myG - oppG;
        if (peakLaneLead === null || lDiff > peakLaneLead) peakLaneLead = lDiff;
        if (worstLaneDeficit === null || lDiff < worstLaneDeficit) worstLaneDeficit = lDiff;
      }
    }
  }

  const atMin = (m: number) => {
    const f = frameAtOrNearMinute(frames, m);
    if (!f) return null;
    const myG = f.participants[me.participantId]?.totalGold ?? 0;
    const oppG = opponent ? (f.participants[opponent.participantId]?.totalGold ?? null) : null;
    const laneDiff = oppG !== null ? myG - oppG : null;
    const teamDiff = teamGoldInFrame(f, allyIds) - teamGoldInFrame(f, enemyIds);
    return { minute: m, label: `${m}'`, myGold: myG, opponentGold: oppG, laneDiff, teamDiff };
  };

  const c10 = atMin(10);
  const c14 = atMin(14);
  const c20 = durationMin >= 19.5 ? atMin(20) : null;
  const endCheckpoint: GoldCheckpoint = {
    minute: Math.round(durationMin),
    label: 'Final',
    myGold: me.goldEarned,
    opponentGold: opponent ? opponent.goldEarned : null,
    laneDiff: laneDiffEnd,
    teamDiff: teamDiffEnd,
  };

  const checkpoints = [c10, c14, c20, endCheckpoint].filter((x): x is GoldCheckpoint => x !== null);
  const laneDiffAt10 = c10?.laneDiff ?? null;
  const laneDiffAt14 = c14?.laneDiff ?? null;
  const laneDiffAt20 = c20?.laneDiff ?? null;
  const teamDiffAt10 = c10?.teamDiff ?? null;
  const teamDiffAt14 = c14?.teamDiff ?? null;
  const teamDiffAt20 = c20?.teamDiff ?? null;

  let trajectory: GoldTrajectory = 'BACK_AND_FORTH';
  if (!me.win && (peakTeamLead >= 1500 || (laneDiffAt14 !== null && laneDiffAt14 >= 600 && teamDiffEnd < -1000))) {
    trajectory = 'THROWN_LEAD';
  } else if (me.win && worstTeamDeficit <= -1800) {
    trajectory = 'COMEBACK';
  } else if (me.win && worstTeamDeficit > -900 && teamDiffEnd >= 2500) {
    trajectory = 'SNOWBALLED';
  } else if (!me.win && peakTeamLead < 900 && teamDiffEnd <= -2500) {
    trajectory = 'CHRONIC_DEFICIT';
  }

  let summary = `Diferencia de equipo: ${teamDiffAt14 !== null ? `${signed(teamDiffAt14)} al 14'` : ''} → ${signed(teamDiffEnd)} al final.`;
  if (trajectory === 'THROWN_LEAD') {
    summary = `Ventaja no convertida: llegaron a liderar por ${signed(peakTeamLead)} oro${laneDiffAt14 !== null && laneDiffAt14 >= 500 ? ` (tu carril ${signed(laneDiffAt14)} al 14')` : ''} antes de ceder ${signed(teamDiffEnd)} al cierre.`;
  } else if (trajectory === 'COMEBACK') {
    summary = `Remontada sólida: superaron un déficit máximo de ${signed(worstTeamDeficit)} oro hasta cerrar ${signed(teamDiffEnd)}.`;
  } else if (trajectory === 'SNOWBALLED') {
    summary = `Control progresivo de economía: ventaja escalada hasta ${signed(teamDiffEnd)} oro sin perder la iniciativa.`;
  } else if (trajectory === 'CHRONIC_DEFICIT') {
    summary = `Economía siempre cuesta arriba (pico máximo ${signed(peakTeamLead)} oro, déficit mínimo ${signed(worstTeamDeficit)}).`;
  }

  return {
    availableTimeline: true,
    checkpoints,
    laneDiffAt10,
    laneDiffAt14,
    laneDiffAt20,
    laneDiffEnd,
    teamDiffAt10,
    teamDiffAt14,
    teamDiffAt20,
    teamDiffEnd,
    peakTeamLead,
    worstTeamDeficit,
    peakLaneLead,
    worstLaneDeficit,
    trajectory,
    summary: summary.trim(),
  };
}

export function analyzeDeaths(
  match: PostGameMatchInput,
  me: PostGameParticipant,
  opponent: PostGameParticipant | null,
  allyIds: number[],
  enemyIds: number[],
): DeathsAnalysis {
  const timeline = match.timeline;
  if (!timeline || timeline.frames.length === 0) {
    return {
      available: false,
      totalDeaths: me.deaths,
      uncompensatedDeaths: 0,
      preObjectiveDeaths: 0,
      earlyLaneDeaths: 0,
      isolatedMidLateDeaths: 0,
      events: [],
      topCostlyDeaths: [],
      summary:
        me.deaths === 0
          ? '0 muertes en la partida.'
          : `${me.deaths} muerte${me.deaths > 1 ? 's' : ''} totales (sin timeline para medir exactamente qué objetivos o ventajas se perdieron tras cada una).`,
    };
  }

  const allySet = new Set(allyIds);
  const myKillsAndAssists = new Set<number>();
  void myKillsAndAssists;

  const deathEvents = timeline.events
    .filter((e): e is Extract<PostGameTimelineEvent, { type: 'CHAMPION_KILL' }> => e.type === 'CHAMPION_KILL' && e.victimId === me.participantId)
    .sort((a, b) => a.timestampMs - b.timestampMs);

  if (deathEvents.length === 0) {
    return {
      available: true,
      totalDeaths: 0,
      uncompensatedDeaths: 0,
      preObjectiveDeaths: 0,
      earlyLaneDeaths: 0,
      isolatedMidLateDeaths: 0,
      events: [],
      topCostlyDeaths: [],
      summary: 'Partida limpia: 0 muertes registradas en la línea de tiempo.',
    };
  }

  const analyzed: AnalyzedDeath[] = deathEvents.map((ev, idx) => {
    const timestampSec = Math.round(ev.timestampMs / 1000);
    const timeLabel = formatMatchTime(timestampSec);
    const phase = phaseForSec(timestampSec);
    const attackersCount = (ev.killerId > 0 ? 1 : 0) + ev.assistingIds.length;

    const nearbyAllyEvents = timeline.events.filter((other) => {
      if (other.type !== 'CHAMPION_KILL') return false;
      const dt = Math.abs(other.timestampMs - ev.timestampMs);
      return dt <= 12_000 && other !== ev;
    }) as Array<Extract<PostGameTimelineEvent, { type: 'CHAMPION_KILL' }>>;

    const alliedDeathsNearby = nearbyAllyEvents.filter((k) => allySet.has(k.victimId)).length;
    const enemyDeathsNearby = nearbyAllyEvents.filter((k) => !allySet.has(k.victimId)).length;
    const enemyObjectivesInWindow = timeline.events.filter(
      (other) =>
        (other.type === 'ELITE_MONSTER_KILL' && other.killerTeamId !== null && other.killerTeamId !== me.teamId) ||
        (other.type === 'BUILDING_KILL' && other.lostTeamId === me.teamId),
    );
    const allyObjectivesInTrade = timeline.events.filter(
      (other) =>
        Math.abs(other.timestampMs - ev.timestampMs) <= 15_000 &&
        ((other.type === 'ELITE_MONSTER_KILL' && other.killerTeamId === me.teamId) ||
          (other.type === 'BUILDING_KILL' && other.killerTeamId === me.teamId)),
    );

    // Misma regla que el detalle de partida: 3+ kills dentro de 20 s (contando esta) es una pelea grupal.
    const killsWithin20s = timeline.events.filter((other) => other.type === 'CHAMPION_KILL' && Math.abs(other.timestampMs - ev.timestampMs) <= 20_000).length;
    const context: DeathContext =
      killsWithin20s >= 3 || alliedDeathsNearby >= 1 || attackersCount >= 4 || enemyDeathsNearby >= 2
        ? 'TEAMFIGHT'
        : attackersCount <= 1
          ? 'SOLO'
          : 'GANK_OR_PICK';
    const traded = enemyDeathsNearby >= 1 || allyObjectivesInTrade.length >= 1;

    const frameBefore = frameAtSec(timeline.frames, Math.max(0, timestampSec - 25));
    const myLevel = frameBefore?.participants[me.participantId]?.level ?? Math.max(1, Math.min(18, Math.round(timestampSec / 95)));
    const respawnWindowSec = estimateRespawnWindowSec(myLevel, timestampSec / 60);
    const windowEndMs = ev.timestampMs + (respawnWindowSec + 12) * 1000;

    const consequences: DeathConsequence[] = [];
    let impactScore = traded ? 1 : 3;

    for (const obj of enemyObjectivesInWindow) {
      if (obj.timestampMs < ev.timestampMs || obj.timestampMs > windowEndMs) continue;
      const delaySec = Math.max(1, Math.round((obj.timestampMs - ev.timestampMs) / 1000));
      if (obj.type === 'ELITE_MONSTER_KILL') {
        const isMajor = obj.monsterType === 'BARON_NASHOR' || obj.monsterType === 'ATAKHAN' || obj.monsterType === 'DRAGON';
        const sev: ImpactSeverity = obj.monsterType === 'BARON_NASHOR' || obj.monsterType === 'ATAKHAN' ? 'CRITICAL' : isMajor ? 'HIGH' : 'MODERATE';
        impactScore += obj.monsterType === 'BARON_NASHOR' || obj.monsterType === 'ATAKHAN' ? 6 : 4;
        consequences.push({
          kind: 'ELITE_LOST',
          delaySec,
          monster: obj.monsterType,
          label: `${delaySec}s después el rival tomó ${monsterLabelEs(obj.monsterType)}`,
          severity: sev,
        });
      } else if (obj.type === 'BUILDING_KILL') {
        const isInhib = obj.buildingType === 'INHIBITOR_BUILDING';
        impactScore += isInhib ? 4 : 3;
        consequences.push({
          kind: 'TOWER_LOST',
          delaySec,
          inhibitor: isInhib,
          label: `${delaySec}s después cayó ${isInhib ? 'un inhibidor' : 'una torre'} aliada`,
          severity: isInhib ? 'HIGH' : 'MODERATE',
        });
      }
    }

    const frameAfter = frameAtSec(timeline.frames, timestampSec + respawnWindowSec + 15);
    let goldSwingVsTeam: number | null = null;
    let goldSwingVsLane: number | null = null;
    if (frameBefore && frameAfter) {
      const beforeT = teamGoldInFrame(frameBefore, allyIds) - teamGoldInFrame(frameBefore, enemyIds);
      const afterT = teamGoldInFrame(frameAfter, allyIds) - teamGoldInFrame(frameAfter, enemyIds);
      goldSwingVsTeam = afterT - beforeT;
      if (opponent) {
        const beforeL =
          (frameBefore.participants[me.participantId]?.totalGold ?? 0) -
          (frameBefore.participants[opponent.participantId]?.totalGold ?? 0);
        const afterL =
          (frameAfter.participants[me.participantId]?.totalGold ?? 0) -
          (frameAfter.participants[opponent.participantId]?.totalGold ?? 0);
        goldSwingVsLane = afterL - beforeL;
      }
      if (goldSwingVsTeam <= -700 && !traded) {
        impactScore += 2;
        consequences.push({
          kind: 'GOLD_SWING',
          delaySec: respawnWindowSec,
          label: `Balance de oro del equipo ${signed(goldSwingVsTeam)} en la ventana de muerte`,
          severity: goldSwingVsTeam <= -1300 ? 'HIGH' : 'MODERATE',
        });
      }
    }

    if (!traded && phase !== 'EARLY' && context !== 'TEAMFIGHT') impactScore += 2;
    if (phase === 'EARLY' && context === 'SOLO') impactScore += 1;

    const impactLevel: ImpactSeverity =
      impactScore >= 9 ? 'CRITICAL' : impactScore >= 6 ? 'HIGH' : impactScore >= 3 ? 'MODERATE' : 'LOW';

    const ctxText =
      context === 'SOLO'
        ? 'duelo 1v1'
        : context === 'TEAMFIGHT'
          ? `pelea grupal (${attackersCount} rivales)`
          : `atrapado (${attackersCount} rivales)`;
    const tradeText = traded ? 'intercambiada' : 'sin intercambio';
    const consText = consequences.length > 0 ? consequences.map((c) => c.label).join('; ') : 'sin pérdida directa de estructuras ni épicos';

    return {
      index: idx + 1,
      timestampSec,
      timeLabel,
      phase,
      attackersCount,
      context,
      traded,
      respawnWindowSec,
      goldSwingVsTeam,
      goldSwingVsLane,
      consequences,
      impactScore,
      impactLevel,
      summary: `${timeLabel} (${ctxText}, ${tradeText}) — ${consText}.`,
    };
  });

  const uncompensatedDeaths = analyzed.filter((d) => !d.traded).length;
  const preObjectiveDeaths = analyzed.filter((d) => d.consequences.some((c) => c.kind === 'ELITE_LOST' || c.kind === 'TOWER_LOST')).length;
  const earlyLaneDeaths = analyzed.filter((d) => d.phase === 'EARLY').length;
  const isolatedMidLateDeaths = analyzed.filter((d) => d.phase !== 'EARLY' && d.context !== 'TEAMFIGHT' && !d.traded).length;
  const topCostlyDeaths = [...analyzed]
    .sort((a, b) => b.impactScore - a.impactScore || a.timestampSec - b.timestampSec)
    .slice(0, 3);

  const summary =
    preObjectiveDeaths > 0
      ? `${preObjectiveDeaths} de tus ${analyzed.length} muertes ocurrieron justo antes de que el rival asegurara épicos o torres (${uncompensatedDeaths} sin intercambio).`
      : isolatedMidLateDeaths > 0
        ? `${isolatedMidLateDeaths} muerte${isolatedMidLateDeaths > 1 ? 's' : ''} aislada${isolatedMidLateDeaths > 1 ? 's' : ''} tras el carril sin intercambio aliado.`
        : `${analyzed.length} muertes en total (${uncompensatedDeaths} sin intercambio, sin objetivos mayores cedidos directamente).`;

  return {
    available: true,
    totalDeaths: analyzed.length,
    uncompensatedDeaths,
    preObjectiveDeaths,
    earlyLaneDeaths,
    isolatedMidLateDeaths,
    events: analyzed,
    topCostlyDeaths,
    summary,
  };
}
