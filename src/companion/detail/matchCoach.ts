/**
 * Feedback post-partida ACCIONABLE: hallazgos concretos (con campeones, minutos y cifras de ESTA partida)
 * derivados del detalle Match-V5. No genera consejos genéricos: cada hallazgo cita su evidencia y,
 * si no hay datos para afirmarlo, no se emite. Devuelve claves i18n + parámetros (la UI traduce).
 */
import type { ItemInfo } from '../../builds/itemCatalog';
import { classifyItem } from '../../builds/buildAdvisor';
import type { PostGameAnalysis, PostGameMatchInput } from '../postGame';
import type { MatchDetailPlayer } from '../matchDetailTypes';
import { fmtClock, laneOpponent } from './matchDetailModel';
import { champName } from './champInfo';
import { defenseProfile, laneMatchup, mapZone, type DefenseKind } from './matchComps';

export interface Txt { key: string; params?: Record<string, string | number> }
export type CoachArea = 'DEATHS' | 'LANE' | 'ITEMS' | 'VISION' | 'OBJECTIVES' | 'SKILLS' | 'DAMAGE' | 'DUELS';
export interface CoachFinding {
  id: string; kind: 'ISSUE' | 'STRENGTH'; severity: 1 | 2 | 3; area: CoachArea;
  /** Segundo de la partida al que saltar en la línea de tiempo/VOD. */
  sec?: number; title: Txt; evidence: Txt[]; action?: Txt;
}
export interface MatchCoachReport { issues: CoachFinding[]; strengths: CoachFinding[]; nextGame: Txt[]; side: 100 | 200 | null }

const pct = (n: number) => Math.round(n * 100);
const nm = (p?: MatchDetailPlayer | null) => (p ? champName(p) : '?');
const names = (ps: Array<MatchDetailPlayer | undefined>) => ps.filter(Boolean).map((p) => nm(p)).join(', ');

export function buildMatchCoach(match: PostGameMatchInput, analysis: PostGameAnalysis | null, opts: { itemInfo?: (id: number) => ItemInfo | undefined } = {}): MatchCoachReport {
  const d = match.detail;
  const issues: CoachFinding[] = []; const strengths: CoachFinding[] = [];
  const empty = { issues, strengths, nextGame: [] as Txt[], side: null as 100 | 200 | null };
  if (!d) return empty;
  const me = d.players.find((p) => p.participantId === match.myParticipantId);
  if (!me) return empty;
  const pl = (id: number) => d.players.find((p) => p.participantId === id);
  const enemies = d.players.filter((p) => p.teamId !== me.teamId);
  const allies = d.players.filter((p) => p.teamId === me.teamId);
  const opp = laneOpponent(d, me.participantId);
  const myDeaths = d.kills.filter((k) => k.victimId === me.participantId).sort((a, b) => a.timestampMs - b.timestampMs);
  const events = match.timeline?.events ?? [];
  const myWards = d.wards.filter((w) => w.participantId === me.participantId && w.kind === 'PLACED');

  // 1. Primera muerte temprana: con quién, cuántos y qué visión tenías.
  const first = myDeaths[0];
  if (first && first.timestampMs < 600_000) {
    const attackers = [first.killerId, ...first.assistingIds].map(pl);
    const jungle = attackers.find((a) => a?.role === 'JUNGLE');
    const wardsBefore = myWards.filter((w) => w.timestampMs < first.timestampMs).length;
    issues.push({
      id: 'early-death', kind: 'ISSUE', severity: 2, area: 'DEATHS', sec: Math.round(first.timestampMs / 1000),
      title: { key: 'mc.earlyDeath', params: { time: fmtClock(first.timestampMs / 1000), killer: nm(pl(first.killerId)) } },
      evidence: [
        { key: 'mc.ev.attackers', params: { n: attackers.length, who: names(attackers) } },
        { key: wardsBefore === 0 ? 'mc.ev.noWardsBefore' : 'mc.ev.wardsBefore', params: { n: wardsBefore } },
      ],
      action: jungle ? { key: 'mc.act.jungleGank', params: { champ: nm(jungle) } } : { key: 'mc.act.earlyPos', params: { champ: nm(pl(first.killerId)) } },
    });
  }

  // 2. Un mismo enemigo te mata varias veces: perfil de daño y qué resistencia cubre.
  const byKiller = new Map<number, number[]>();
  for (const k of myDeaths) byKiller.set(k.killerId, [...(byKiller.get(k.killerId) ?? []), k.timestampMs]);
  const repeat = [...byKiller.entries()].filter(([, v]) => v.length >= 2).sort((a, b) => b[1].length - a[1].length)[0];
  if (repeat) {
    const killer = pl(repeat[0]);
    if (killer) {
      const tot = Math.max(1, killer.damagePhysical + killer.damageMagic + killer.damageTrue);
      const phys = killer.damagePhysical / tot;
      issues.push({
        id: 'repeat-killer', kind: 'ISSUE', severity: repeat[1].length >= 3 ? 3 : 2, area: 'DEATHS', sec: Math.round(repeat[1][0] / 1000),
        title: { key: 'mc.repeatKiller', params: { champ: nm(killer), n: repeat[1].length } },
        evidence: [
          { key: 'mc.ev.times', params: { times: repeat[1].map((t) => fmtClock(t / 1000)).join(', ') } },
          { key: 'mc.ev.dmgProfile', params: { champ: nm(killer), phys: pct(phys), magic: pct(killer.damageMagic / tot) } },
        ],
        action: (() => {
          const kind: DefenseKind | null = phys >= 0.6 ? 'ARMOR' : killer.damageMagic / tot >= 0.6 ? 'MAGIC_RESIST' : null;
          if (!kind) return { key: 'mc.act.killerRespect', params: { champ: nm(killer) } };
          const prof = defenseProfile(me, kind, opts.itemInfo);
          // Solo se recomienda resistencia si el campeón suele itemizarla; si no, el consejo es de juego.
          return { key: prof.builds ? (kind === 'ARMOR' ? 'mc.act.killerPhys' : 'mc.act.killerMagic') : 'mc.act.killerRespect', params: { champ: nm(killer) } };
        })(),
      });
    }
  }

  // 3. Muertes que precedieron a un objetivo rival (el equipo quedó en inferioridad).
  const enemyTeam = me.teamId === 100 ? 200 : 100;
  const enemyObjs = events.filter((e) => (e.type === 'ELITE_MONSTER_KILL' && e.killerTeamId === enemyTeam) || (e.type === 'BUILDING_KILL' && e.killerTeamId === enemyTeam && e.buildingType === 'TOWER_BUILDING'));
  const costly = myDeaths.map((k) => ({ k, obj: enemyObjs.find((o) => o.timestampMs > k.timestampMs && o.timestampMs - k.timestampMs <= 60_000) })).filter((x) => x.obj);
  if (costly.length > 0) {
    issues.push({
      id: 'death-objective', kind: 'ISSUE', severity: costly.length >= 2 ? 3 : 2, area: 'OBJECTIVES', sec: Math.round(costly[0].k.timestampMs / 1000),
      title: { key: 'mc.deathObjective', params: { n: costly.length } },
      evidence: costly.slice(0, 3).map((x) => ({ key: x.obj!.type === 'ELITE_MONSTER_KILL' ? 'mc.ev.deathThenElite' : 'mc.ev.deathThenTower', params: { time: fmtClock(x.k.timestampMs / 1000), s: Math.round((x.obj!.timestampMs - x.k.timestampMs) / 1000), what: x.obj!.type === 'ELITE_MONSTER_KILL' ? x.obj!.monsterType : '' } })),
      action: { key: 'mc.act.noDeathBeforeObj' },
    });
  }

  // 4. Muertes mid/late sin intercambio (de aquí salen los 4v5).
  const isolated = (analysis?.deaths.events ?? []).filter((e) => e.timestampSec >= 14 * 60 && !e.traded);
  if (isolated.length >= 2) {
    issues.push({
      id: 'late-untraded', kind: 'ISSUE', severity: 2, area: 'DEATHS', sec: isolated[0].timestampSec,
      title: { key: 'mc.lateUntraded', params: { n: isolated.length } },
      evidence: [{ key: 'mc.ev.times', params: { times: isolated.map((e) => e.timeLabel).join(', ') } }, { key: 'mc.ev.attackersAvg', params: { n: Math.round((isolated.reduce((a, e) => a + e.attackersCount, 0) / isolated.length) * 10) / 10 } }],
      action: { key: 'mc.act.groupLate' },
    });
  }

  // 4b. Dónde mueres respecto a tu lado del mapa (azul/rojo): muertes en la mitad rival sin visión.
  const withPos = myDeaths.filter((k) => k.x !== undefined && k.y !== undefined && k.timestampMs > 180_000);
  const inEnemy = withPos.filter((k) => mapZone(k.x!, k.y!, me.teamId) === 'ENEMY');
  if (inEnemy.length >= 2 && inEnemy.length >= Math.ceil(withPos.length / 3)) {
    issues.push({ id: 'deaths-enemy-half', kind: 'ISSUE', severity: 2, area: 'DEATHS', sec: Math.round(inEnemy[0].timestampMs / 1000),
      title: { key: me.teamId === 100 ? 'mc.enemyHalf.100' : 'mc.enemyHalf.200', params: { n: inEnemy.length, of: withPos.length } },
      evidence: [{ key: 'mc.ev.times', params: { times: inEnemy.map((k) => fmtClock(k.timestampMs / 1000)).join(', ') } }],
      action: { key: 'mc.act.enemyHalf' } });
  }

  // 5. Línea: diferencia real de oro/CS contra el rival a los 10 min y qué la explica.
  if (opp) {
    const at = (key: 'gold' | 'cs', m: number) => { const a = d.series.find((s) => s.participantId === me.participantId)?.[key]?.[m]; const b = d.series.find((s) => s.participantId === opp.participantId)?.[key]?.[m]; return a === undefined || b === undefined ? null : a - b; };
    const g10 = at('gold', 10); const c10 = at('cs', 10);
    const deathsBefore10 = myDeaths.filter((k) => k.timestampMs < 600_000).length;
    const mu = laneMatchup(d, me.participantId);
    if (g10 !== null && c10 !== null) {
      if (g10 <= -300) issues.push({
        id: 'lane-behind', kind: 'ISSUE', severity: g10 <= -600 ? 3 : 2, area: 'LANE', sec: 600,
        title: { key: 'mc.laneBehind', params: { gold: Math.abs(g10), champ: nm(opp) } },
        evidence: [{ key: 'mc.ev.csDiff', params: { cs: c10 } }, { key: 'mc.ev.deathsBefore10', params: { n: deathsBefore10 } }, ...(mu ? [{ key: mu.value >= 53 ? 'mc.ev.matchupFav' : mu.value <= 47 ? 'mc.ev.matchupUnfav' : 'mc.ev.matchupNeutral', params: { v: mu.value } }] : [])],
        action: { key: c10 <= -8 ? 'mc.act.csFocus' : 'mc.act.laneSafety' },
      });
      else if (g10 >= 300) strengths.push({ id: 'lane-ahead', kind: 'STRENGTH', severity: 2, area: 'LANE', sec: 600, title: { key: mu && mu.value <= 47 ? 'mc.laneAheadHard' : 'mc.laneAhead', params: { gold: g10, champ: nm(opp) } }, evidence: [{ key: 'mc.ev.csDiff', params: { cs: c10 } }, ...(mu ? [{ key: mu.value >= 53 ? 'mc.ev.matchupFav' : mu.value <= 47 ? 'mc.ev.matchupUnfav' : 'mc.ev.matchupNeutral', params: { v: mu.value } }] : [])] });
    }
  }

  // 6. Itemización vs el daño real del enemigo — solo si el campeón suele itemizar esa resistencia (datos Master+).
  if (opts.itemInfo) {
    const phys = enemies.reduce((a, p) => a + p.damagePhysical, 0); const mag = enemies.reduce((a, p) => a + p.damageMagic, 0);
    const tot = Math.max(1, phys + mag);
    const mine = me.items.filter((x) => x > 0).map((x) => opts.itemInfo!(x)).filter((x): x is ItemInfo => !!x).map(classifyItem);
    const top = (k: 'damagePhysical' | 'damageMagic') => names([...enemies].sort((a, b) => b[k] - a[k]).slice(0, 2));
    const names2 = (ids: number[]) => ids.map((id) => opts.itemInfo!(id)?.name).filter(Boolean).join(', ');
    for (const [kind, share, key, dmgKey] of [['ARMOR', phys / tot, 'armor', 'damagePhysical'], ['MAGIC_RESIST', mag / tot, 'mr', 'damageMagic']] as const) {
      const has = mine.some((c) => c.needs.includes(kind));
      if (share < 0.65 || has || me.deaths < 4 || mine.length < 3) continue; // sin ítems resueltos del catálogo no se afirma nada
      const prof = defenseProfile(me, kind, opts.itemInfo);
      const ev = [{ key: 'mc.ev.topDmg', params: { who: top(dmgKey) } }, { key: 'mc.ev.deathsN', params: { n: me.deaths } }];
      if (prof.builds) {
        issues.push({ id: `no-${key}`, kind: 'ISSUE', severity: 3, area: 'ITEMS', title: { key: `mc.no${key === 'armor' ? 'Armor' : 'Mr'}`, params: { pct: pct(share) } }, evidence: ev,
          action: prof.commonItemIds.length ? { key: `mc.act.${key}Named`, params: { items: names2(prof.commonItemIds) } } : { key: key === 'armor' ? 'mc.act.buildArmor' : 'mc.act.buildMr' } });
      } else {
        // El campeón no suele itemizar resistencias (p. ej. tiradores/magos): el problema es de posicionamiento, no de build.
        issues.push({ id: `squishy-${key}`, kind: 'ISSUE', severity: 2, area: 'DEATHS', title: { key: 'mc.squishy', params: { champ: nm(me), pct: pct(share), type: key === 'armor' ? 'físico' : 'mágico' } },
          evidence: [...ev, ...(prof.topItemIds.length ? [{ key: 'mc.ev.ladderBuild', params: { champ: nm(me), items: names2(prof.topItemIds) } }] : [])],
          action: { key: 'mc.act.squishyPos', params: { who: top(dmgKey) } } });
      }
    }
  }

  // 7. Visión: centinelas de control y comparación con el rival de línea.
  if (me.role !== 'UTILITY' && match.durationSec >= 900 && me.controlWards === 0) {
    issues.push({ id: 'no-control', kind: 'ISSUE', severity: 1, area: 'VISION',
      title: { key: 'mc.noControl', params: { min: Math.round(match.durationSec / 60) } },
      evidence: [{ key: 'mc.ev.enemyControl', params: { n: enemies.reduce((a, p) => a + p.controlWards, 0) } }, { key: 'mc.ev.visionScore', params: { v: me.visionScore } }],
      action: { key: 'mc.act.buyControl' } });
  } else if (opp && me.visionScore >= opp.visionScore * 1.5 && me.visionScore >= 20) {
    strengths.push({ id: 'vision-good', kind: 'STRENGTH', severity: 1, area: 'VISION', title: { key: 'mc.visionGood', params: { me: me.visionScore, opp: opp.visionScore, champ: nm(opp) } }, evidence: [] });
  }

  // 8. Objetivos rivales tomados mientras estabas muerto (ventana de reaparición del análisis).
  const dead = analysis?.deaths.events ?? [];
  const missed = enemyObjs.filter((o) => o.type === 'ELITE_MONSTER_KILL' && dead.some((e) => o.timestampMs / 1000 >= e.timestampSec && o.timestampMs / 1000 <= e.timestampSec + e.respawnWindowSec));
  if (missed.length > 0) {
    issues.push({ id: 'missed-obj', kind: 'ISSUE', severity: 2, area: 'OBJECTIVES', sec: Math.round(missed[0].timestampMs / 1000),
      title: { key: 'mc.missedObj', params: { n: missed.length } },
      evidence: missed.slice(0, 3).map((o) => ({ key: 'mc.ev.eliteAt', params: { time: fmtClock(o.timestampMs / 1000), what: (o as { monsterType: string }).monsterType } })),
      action: { key: 'mc.act.noDeathBeforeObj' } });
  }

  // 9. Habilidades: R al nivel 6.
  if (me.skillOrder.length >= 6 && me.skillOrder[5] !== 4 && !me.skillOrder.slice(0, 5).includes(4)) {
    const lvl = me.skillOrder.indexOf(4) + 1;
    issues.push({ id: 'late-ult', kind: 'ISSUE', severity: 1, area: 'SKILLS', title: { key: 'mc.lateUlt', params: { lvl: lvl || 0 } }, evidence: [], action: { key: 'mc.act.ult6' } });
  }

  // 10. Conversión de oro en daño dentro del equipo.
  const teamGold = allies.reduce((a, p) => a + p.goldEarned, 0); const teamDmg = allies.reduce((a, p) => a + p.damageToChampions, 0);
  if (me.role !== 'UTILITY' && teamGold > 0 && teamDmg > 0) {
    const g = me.goldEarned / teamGold; const dm = me.damageToChampions / teamDmg;
    if (g - dm >= 0.07) issues.push({ id: 'low-dmg', kind: 'ISSUE', severity: 2, area: 'DAMAGE', title: { key: 'mc.lowDmg', params: { gold: pct(g), dmg: pct(dm) } }, evidence: [], action: { key: 'mc.act.convertGold' } });
    else if (dm - g >= 0.07) strengths.push({ id: 'high-dmg', kind: 'STRENGTH', severity: 2, area: 'DAMAGE', title: { key: 'mc.highDmg', params: { gold: pct(g), dmg: pct(dm) } }, evidence: [] });
  }

  // 11. Duelos 1v1 contra cualquiera (sin asistencias ni otras kills en 20 s).
  const duelKills = d.kills.filter((k) => k.assistingIds.length === 0 && d.kills.filter((o) => Math.abs(o.timestampMs - k.timestampMs) <= 20_000).length < 3 && (k.killerId === me.participantId || k.victimId === me.participantId));
  const won = duelKills.filter((k) => k.killerId === me.participantId).length; const lost = duelKills.length - won;
  if (duelKills.length >= 2) {
    if (lost > won) issues.push({ id: 'duels-lost', kind: 'ISSUE', severity: 2, area: 'DUELS', sec: Math.round(duelKills[0].timestampMs / 1000), title: { key: 'mc.duelsLost', params: { w: won, l: lost, t: duelKills.length } }, evidence: [{ key: 'mc.ev.times', params: { times: duelKills.map((k) => fmtClock(k.timestampMs / 1000)).join(', ') } }], action: { key: 'mc.act.pickDuels' } });
    else if (won > lost) strengths.push({ id: 'duels-won', kind: 'STRENGTH', severity: 2, area: 'DUELS', title: { key: 'mc.duelsWon', params: { w: won, l: lost } }, evidence: [] });
  }

  // 12. Fortalezas objetivas.
  if (me.killParticipation >= 0.6 && me.kills + me.assists >= 8) strengths.push({ id: 'kp', kind: 'STRENGTH', severity: 2, area: 'OBJECTIVES', title: { key: 'mc.kpHigh', params: { kp: pct(me.killParticipation) } }, evidence: [] });
  if (analysis && analysis.objectives.eliteParticipationPct !== null && analysis.objectives.eliteParticipationPct >= 70 && analysis.objectives.totalAllyElites >= 3) strengths.push({ id: 'elite', kind: 'STRENGTH', severity: 2, area: 'OBJECTIVES', title: { key: 'mc.eliteHigh', params: { p: Math.round(analysis.objectives.eliteParticipationPct) } }, evidence: [] });
  if (me.deaths <= 2 && match.durationSec >= 1500) strengths.push({ id: 'few-deaths', kind: 'STRENGTH', severity: 2, area: 'DEATHS', title: { key: 'mc.fewDeaths', params: { n: me.deaths, min: Math.round(match.durationSec / 60) } }, evidence: [] });

  issues.sort((a, b) => b.severity - a.severity || (a.sec ?? 1e9) - (b.sec ?? 1e9));
  strengths.sort((a, b) => b.severity - a.severity);
  const seen = new Set<string>(); const nextGame: Txt[] = [];
  for (const f of issues) { if (f.action && !seen.has(f.action.key)) { seen.add(f.action.key); nextGame.push(f.action); } if (nextGame.length >= 3) break; }
  return { issues: issues.slice(0, 6), strengths: strengths.slice(0, 4), nextGame, side: me.teamId };
}
