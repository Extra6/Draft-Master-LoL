/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * Análisis de fases, objetivos, línea y fundamentos del post-partida.
 */
import type { GamePhaseId, PhaseVerdict, PostGameParticipant, PostGameTimelineEvent, PostGameMatchInput, PhasePerformance, DeathsAnalysis, GoldAnalysis, ObjectivesAnalysis, LaningAnalysis, FundamentalsAnalysis } from './postGameTypes';
import { signed, frameAtOrNearMinute, frameAtSec, csInFrame, teamGoldInFrame } from './postGameShared';

export function analyzePhases(
  match: PostGameMatchInput,
  me: PostGameParticipant,
  opponent: PostGameParticipant | null,
  allyIds: number[],
  enemyIds: number[],
): PhasePerformance[] {
  const durationMin = match.durationSec / 60;
  const timeline = match.timeline;

  const specs: Array<{ phase: GamePhaseId; startMin: number; endMin: number; label: string }> = [
    { phase: 'EARLY', startMin: 0, endMin: Math.min(14, durationMin), label: '0–14m' },
    { phase: 'MID', startMin: 14, endMin: Math.min(25, durationMin), label: '14–25m' },
    { phase: 'LATE', startMin: 25, endMin: durationMin, label: '25m+' },
  ];

  return specs.map((spec) => {
    const happened = durationMin >= spec.startMin + 1;
    if (!happened || !timeline || timeline.frames.length < 2) {
      return {
        phase: spec.phase,
        windowLabel: spec.label,
        available: false,
        durationMin: happened ? Math.max(0, spec.endMin - spec.startMin) : 0,
        kills: 0,
        deaths: 0,
        assists: 0,
        csGained: 0,
        csPerMin: 0,
        laneGoldDiffDelta: null,
        teamGoldDiffDelta: null,
        laneCsDiffDelta: null,
        objectiveParticipations: 0,
        verdict: 'UNAVAILABLE',
        summary: !happened
          ? 'La partida terminó antes de entrar en esta fase.'
          : 'Sin línea de tiempo para desglosar esta fase.',
      };
    }

    const startSec = spec.startMin * 60;
    const endSec = Math.min(match.durationSec, spec.endMin * 60);
    const phaseMin = Math.max(1, (endSec - startSec) / 60);
    const fStart = frameAtSec(timeline.frames, startSec)!;
    const fEnd = frameAtSec(timeline.frames, endSec)!;

    const myStart = fStart.participants[me.participantId];
    const myEnd = fEnd.participants[me.participantId];
    const csGained = Math.max(0, csInFrame(myEnd) - csInFrame(myStart));
    const csPerMin = Number((csGained / phaseMin).toFixed(1));

    const tGoldStart = teamGoldInFrame(fStart, allyIds) - teamGoldInFrame(fStart, enemyIds);
    const tGoldEnd = teamGoldInFrame(fEnd, allyIds) - teamGoldInFrame(fEnd, enemyIds);
    const teamGoldDiffDelta = tGoldEnd - tGoldStart;

    let laneGoldDiffDelta: number | null = null;
    let laneCsDiffDelta: number | null = null;
    if (opponent) {
      const oppStart = fStart.participants[opponent.participantId];
      const oppEnd = fEnd.participants[opponent.participantId];
      if (myStart && myEnd && oppStart && oppEnd) {
        laneGoldDiffDelta = (myEnd.totalGold - oppEnd.totalGold) - (myStart.totalGold - oppStart.totalGold);
        laneCsDiffDelta = (csInFrame(myEnd) - csInFrame(oppEnd)) - (csInFrame(myStart) - csInFrame(oppStart));
      }
    }

    const startMs = startSec * 1000;
    const endMs = spec.phase === 'LATE' ? Infinity : endSec * 1000;
    let kills = 0;
    let deaths = 0;
    let assists = 0;
    let objectiveParticipations = 0;

    for (const ev of timeline.events) {
      if (ev.timestampMs < startMs || ev.timestampMs > endMs) continue;
      if (ev.type === 'CHAMPION_KILL') {
        if (ev.killerId === me.participantId) kills++;
        if (ev.victimId === me.participantId) deaths++;
        if (ev.assistingIds.includes(me.participantId)) assists++;
      } else if (ev.type === 'ELITE_MONSTER_KILL' && ev.killerTeamId === me.teamId) {
        if (ev.killerId === me.participantId || ev.assistingIds.includes(me.participantId)) objectiveParticipations++;
      } else if (ev.type === 'BUILDING_KILL' && ev.killerTeamId === me.teamId) {
        if (ev.killerId === me.participantId || ev.assistingIds.includes(me.participantId)) objectiveParticipations++;
      }
    }

    const metricDiff = laneGoldDiffDelta !== null ? laneGoldDiffDelta : teamGoldDiffDelta * 0.35;
    let score = 0;
    score += kills * 1.2 + assists * 0.7 - deaths * 1.6;
    score += objectiveParticipations * 0.8;
    if (metricDiff >= 450) score += 2;
    else if (metricDiff <= -450) score -= 2;
    if (me.role !== 'SUPPORT') {
      if (csPerMin >= 7.2) score += 1;
      else if (csPerMin < 4.5 && phaseMin >= 4) score -= 1.2;
    }

    const verdict: PhaseVerdict = score >= 1.8 ? 'STRONG' : score <= -1.4 ? 'BEHIND' : 'EVEN';
    const goldText =
      laneGoldDiffDelta !== null
        ? `${signed(laneGoldDiffDelta)} oro vs rival`
        : `${signed(teamGoldDiffDelta)} oro de equipo`;
    const csText = me.role === 'SUPPORT' ? '' : ` · ${csPerMin} CS/min`;
    const objText = objectiveParticipations > 0 ? ` · ${objectiveParticipations} obj` : '';
    const summary = `${kills}/${deaths}/${assists} · ${goldText}${csText}${objText}`;

    return {
      phase: spec.phase,
      windowLabel: spec.label,
      available: true,
      durationMin: Number(phaseMin.toFixed(1)),
      kills,
      deaths,
      assists,
      csGained,
      csPerMin,
      laneGoldDiffDelta,
      teamGoldDiffDelta,
      laneCsDiffDelta,
      objectiveParticipations,
      verdict,
      summary,
    };
  });
}

export function analyzeObjectives(
  match: PostGameMatchInput,
  me: PostGameParticipant,
  deaths: DeathsAnalysis,
): ObjectivesAnalysis {
  const allyTeam = match.teams.find((t) => t.teamId === me.teamId);
  const enemyTeam = match.teams.find((t) => t.teamId !== me.teamId);

  const allyDragons = allyTeam?.dragons ?? 0;
  const enemyDragons = enemyTeam?.dragons ?? 0;
  const allyVoidgrubs = allyTeam?.voidgrubs ?? 0;
  const enemyVoidgrubs = enemyTeam?.voidgrubs ?? 0;
  const allyHeralds = allyTeam?.heralds ?? 0;
  const enemyHeralds = enemyTeam?.heralds ?? 0;
  const allyBarons = allyTeam?.barons ?? 0;
  const enemyBarons = enemyTeam?.barons ?? 0;
  const allyAtakhan = allyTeam?.atakhan ?? 0;
  const enemyAtakhan = enemyTeam?.atakhan ?? 0;
  const allyTowers = allyTeam?.towers ?? 0;
  const enemyTowers = enemyTeam?.towers ?? 0;

  const allies = match.participants.filter((p) => p.teamId === me.teamId);
  const teamObjDmg = allies.reduce((s, p) => s + p.damageToObjectives, 0);
  const teamObjectiveDamageSharePct = teamObjDmg > 0 ? Math.round((me.damageToObjectives / teamObjDmg) * 100) : 0;

  let playerEliteTakedowns: number | null = null;
  let playerTowerTakedowns: number | null = null;
  let totalAllyElites = allyDragons + allyHeralds + allyBarons + allyAtakhan + (allyVoidgrubs > 0 ? 1 : 0);
  let totalAllyTowers = allyTowers;

  if (match.timeline?.events.length) {
    const eliteEvents = match.timeline.events.filter(
      (e): e is Extract<PostGameTimelineEvent, { type: 'ELITE_MONSTER_KILL' }> =>
        e.type === 'ELITE_MONSTER_KILL' && e.killerTeamId === me.teamId,
    );
    const towerEvents = match.timeline.events.filter(
      (e): e is Extract<PostGameTimelineEvent, { type: 'BUILDING_KILL' }> =>
        e.type === 'BUILDING_KILL' && e.killerTeamId === me.teamId && e.buildingType === 'TOWER_BUILDING',
    );
    totalAllyElites = eliteEvents.length || totalAllyElites;
    totalAllyTowers = towerEvents.length || totalAllyTowers;
    playerEliteTakedowns = eliteEvents.filter((e) => e.killerId === me.participantId || e.assistingIds.includes(me.participantId)).length;
    playerTowerTakedowns = towerEvents.filter((e) => e.killerId === me.participantId || e.assistingIds.includes(me.participantId)).length;
  }

  const eliteParticipationPct =
    playerEliteTakedowns !== null && totalAllyElites > 0 ? Math.round((playerEliteTakedowns / totalAllyElites) * 100) : null;
  const towerParticipationPct =
    playerTowerTakedowns !== null && totalAllyTowers > 0 ? Math.round((playerTowerTakedowns / totalAllyTowers) * 100) : null;
  const missedObjectiveWindows = deaths.preObjectiveDeaths;

  let verdict: 'HIGH' | 'AVERAGE' | 'LOW' = 'AVERAGE';
  if (
    ((eliteParticipationPct !== null && eliteParticipationPct >= 60) || teamObjectiveDamageSharePct >= 28) &&
    missedObjectiveWindows <= 1
  ) {
    verdict = 'HIGH';
  } else if (
    (eliteParticipationPct !== null && totalAllyElites >= 3 && eliteParticipationPct <= 25 && teamObjectiveDamageSharePct < 14) ||
    missedObjectiveWindows >= 2
  ) {
    verdict = 'LOW';
  }

  const parts: string[] = [`Dragones ${allyDragons}-${enemyDragons}`, `Barones ${allyBarons}-${enemyBarons}`, `Torres ${allyTowers}-${enemyTowers}`];
  if (playerEliteTakedowns !== null && totalAllyElites > 0) {
    parts.push(`estuviste en ${playerEliteTakedowns}/${totalAllyElites} épicos (${eliteParticipationPct}%)`);
  } else if (teamObjectiveDamageSharePct > 0) {
    parts.push(`${teamObjectiveDamageSharePct}% del daño a objetivos`);
  }

  return {
    allyDragons,
    enemyDragons,
    allyVoidgrubs,
    enemyVoidgrubs,
    allyHeralds,
    enemyHeralds,
    allyBarons,
    enemyBarons,
    allyAtakhan,
    enemyAtakhan,
    allyTowers,
    enemyTowers,
    playerEliteTakedowns,
    totalAllyElites,
    eliteParticipationPct,
    playerTowerTakedowns,
    totalAllyTowers,
    towerParticipationPct,
    damageToObjectives: me.damageToObjectives,
    teamObjectiveDamageSharePct,
    missedObjectiveWindows,
    verdict,
    summary: parts.join(' · '),
  };
}

export function analyzeLaning(
  match: PostGameMatchInput,
  me: PostGameParticipant,
  opponent: PostGameParticipant | null,
  gold: GoldAnalysis,
): LaningAnalysis {
  const frames = match.timeline?.frames ?? [];
  if (frames.length < 2) {
    return {
      available: false,
      opponentChampionId: opponent?.championId ?? null,
      opponentRole: opponent?.role ?? null,
      csAt10: null,
      csDiffAt10: null,
      csAt14: null,
      csDiffAt14: null,
      goldDiffAt10: gold.laneDiffAt10,
      goldDiffAt14: gold.laneDiffAt14,
      xpDiffAt14: null,
      levelDiffAt14: null,
      earlyKills: null,
      earlyDeaths: null,
      earlyAssists: null,
      platesTaken: null,
      platesLost: null,
      verdict: 'UNAVAILABLE',
      summary: opponent
        ? `Rival directo: ${opponent.championId ?? opponent.role}. Sin timeline no hay corte exacto al min 10/14.`
        : 'Sin timeline ni rol rival confirmado para aislar la fase de líneas.',
    };
  }

  const f10 = frameAtOrNearMinute(frames, 10);
  const f14 = frameAtOrNearMinute(frames, 14) ?? frames[frames.length - 1];
  // Un participante sin frame (dato ilegible omitido) NO cuenta como 0 CS/XP/nivel: la métrica queda en null.
  const csOf = (f: typeof f10, pid: number): number | null => { const pf = f?.participants[pid]; return pf ? csInFrame(pf) : null; };
  const csAt10 = csOf(f10, me.participantId);
  const csAt14 = csOf(f14, me.participantId);
  const diff = (a: number | null | undefined, b: number | null | undefined): number | null => (a == null || b == null ? null : a - b);
  const csDiffAt10 = opponent ? diff(csOf(f10, me.participantId), csOf(f10, opponent.participantId)) : null;
  const csDiffAt14 = opponent ? diff(csOf(f14, me.participantId), csOf(f14, opponent.participantId)) : null;
  const xpDiffAt14 = f14 && opponent ? diff(f14.participants[me.participantId]?.xp, f14.participants[opponent.participantId]?.xp) : null;
  const levelDiffAt14 = f14 && opponent ? diff(f14.participants[me.participantId]?.level, f14.participants[opponent.participantId]?.level) : null;

  let earlyKills = 0;
  let earlyDeaths = 0;
  let earlyAssists = 0;
  let platesTaken = 0;
  let platesLost = 0;
  for (const ev of match.timeline?.events ?? []) {
    if (ev.timestampMs > 14 * 60_000) continue;
    if (ev.type === 'CHAMPION_KILL') {
      if (ev.killerId === me.participantId) earlyKills++;
      if (ev.victimId === me.participantId) earlyDeaths++;
      if (ev.assistingIds.includes(me.participantId)) earlyAssists++;
    } else if (ev.type === 'TURRET_PLATE_DESTROYED') {
      if (ev.killerId === me.participantId) platesTaken++;
      else if (ev.lostTeamId === me.teamId && me.role !== 'JUNGLE') platesLost++;
    }
  }

  const g14 = gold.laneDiffAt14;
  let verdict: LaningAnalysis['verdict'] = 'EVEN';
  if (g14 !== null) {
    if (g14 >= 850 || (g14 >= 550 && earlyDeaths === 0)) verdict = 'DOMINANT';
    else if (g14 >= 300) verdict = 'AHEAD';
    else if (g14 <= -500 || earlyDeaths >= 2 && g14 <= -250) verdict = 'BEHIND';
  } else if (earlyDeaths >= 2 && earlyKills === 0) {
    verdict = 'BEHIND';
  } else if (earlyKills + earlyAssists >= 3 && earlyDeaths === 0) {
    verdict = 'AHEAD';
  }

  const oppName = opponent?.championId ?? (opponent?.role || 'rival de rol');
  const pieces: string[] = [];
  if (g14 !== null) pieces.push(`${signed(g14)} oro al 14' vs ${oppName}`);
  if (csDiffAt14 !== null && me.role !== 'SUPPORT') pieces.push(`${signed(csDiffAt14)} CS`);
  else if (csAt14 !== null && me.role !== 'SUPPORT') pieces.push(`${csAt14} CS al 14'`);
  pieces.push(`${earlyKills}/${earlyDeaths}/${earlyAssists} antes del 14'`);

  return {
    available: true,
    opponentChampionId: opponent?.championId ?? null,
    opponentRole: opponent?.role ?? null,
    csAt10,
    csDiffAt10,
    csAt14,
    csDiffAt14,
    goldDiffAt10: gold.laneDiffAt10,
    goldDiffAt14: g14,
    xpDiffAt14,
    levelDiffAt14,
    earlyKills,
    earlyDeaths,
    earlyAssists,
    platesTaken,
    platesLost,
    verdict,
    summary: pieces.join(' · '),
  };
}

export function analyzeFundamentals(
  match: PostGameMatchInput,
  me: PostGameParticipant,
  phases: PhasePerformance[],
): FundamentalsAnalysis {
  const durationMin = Math.max(1, match.durationSec / 60);
  const allies = match.participants.filter((p) => p.teamId === me.teamId);
  const teamKills = allies.reduce((s, p) => s + p.kills, 0);
  const teamDmg = allies.reduce((s, p) => s + p.damageToChampions, 0);
  const teamGold = allies.reduce((s, p) => s + p.goldEarned, 0);

  const kda = Number(((me.kills + me.assists) / Math.max(1, me.deaths)).toFixed(2));
  const killParticipationPct = teamKills > 0 ? Math.min(100, Math.round(((me.kills + me.assists) / teamKills) * 100)) : null;
  const damagePerMin = Math.round(me.damageToChampions / durationMin);
  const damageSharePct = teamDmg > 0 ? Math.round((me.damageToChampions / teamDmg) * 100) : 0;
  const goldSharePct = teamGold > 0 ? Math.round((me.goldEarned / teamGold) * 100) : 0;
  const damagePerGold = me.goldEarned > 0 ? Number((me.damageToChampions / me.goldEarned).toFixed(2)) : 0;

  const csPerMin = Number((me.cs / durationMin).toFixed(1));
  const earlyPhase = phases.find((p) => p.phase === 'EARLY' && p.available);
  const postPhases = phases.filter((p) => p.phase !== 'EARLY' && p.available);
  const earlyCsPerMin = earlyPhase ? earlyPhase.csPerMin : null;
  const postMin = postPhases.reduce((s, p) => s + p.durationMin, 0);
  const postCs = postPhases.reduce((s, p) => s + p.csGained, 0);
  const postLaneCsPerMin = postMin >= 3 ? Number((postCs / postMin).toFixed(1)) : null;
  const csDropOffPerMin =
    earlyCsPerMin !== null && postLaneCsPerMin !== null ? Number((earlyCsPerMin - postLaneCsPerMin).toFixed(1)) : null;

  const visionPerMin = Number((me.visionScore / durationMin).toFixed(2));

  let csVerdict: FundamentalsAnalysis['csVerdict'] = 'SOLID';
  if (me.role === 'SUPPORT') csVerdict = 'NOT_APPLICABLE';
  else if (me.role === 'JUNGLE') csVerdict = csPerMin >= 6.0 ? 'HIGH' : csPerMin >= 4.7 ? 'SOLID' : 'LOW';
  else csVerdict = csPerMin >= 7.2 ? 'HIGH' : csPerMin >= 5.6 ? 'SOLID' : 'LOW';

  const dmgExpect = me.role === 'SUPPORT' ? 11 : me.role === 'JUNGLE' ? 16 : 22;
  const damageVerdict: FundamentalsAnalysis['damageVerdict'] =
    damageSharePct >= dmgExpect + 6 || (me.role !== 'SUPPORT' && damagePerGold >= 1.75)
      ? 'HIGH'
      : damageSharePct < Math.max(8, dmgExpect - 6) && me.role !== 'SUPPORT'
        ? 'LOW'
        : 'SOLID';

  const visTarget = me.role === 'SUPPORT' ? 1.55 : me.role === 'JUNGLE' ? 0.85 : 0.65;
  const visionVerdict: FundamentalsAnalysis['visionVerdict'] =
    visionPerMin >= visTarget * 1.25 ? 'HIGH' : visionPerMin < visTarget * 0.65 ? 'LOW' : 'SOLID';

  const summary =
    me.role === 'SUPPORT'
      ? `Visión ${visionPerMin}/min (${me.controlWardsBought} Control Wards) · KP ${killParticipationPct ?? '—'}% · ${damageSharePct}% del daño.`
      : `${csPerMin} CS/min · ${damagePerMin} DPM (${damageSharePct}% daño) · Visión ${visionPerMin}/min (${me.controlWardsBought} Control).`;

  return {
    kda,
    killParticipationPct,
    damagePerMin,
    damageSharePct,
    goldSharePct,
    damagePerGold,
    csTotal: me.cs,
    csPerMin,
    earlyCsPerMin,
    postLaneCsPerMin,
    csDropOffPerMin,
    visionScore: me.visionScore,
    visionPerMin,
    wardsPlaced: me.wardsPlaced,
    wardsKilled: me.wardsKilled,
    controlWardsBought: me.controlWardsBought,
    csVerdict,
    damageVerdict,
    visionVerdict,
    summary,
  };
}

// ---------- Errores, Aciertos y Prioridades de mejora ----------
