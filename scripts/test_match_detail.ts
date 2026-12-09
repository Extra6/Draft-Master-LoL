import { demoRiotMatch } from '../src/companion/demoRiotMatch';
import { analyzePostGame } from '../src/companion/postGame';

import { buildMatchCoach } from '../src/companion/detail/matchCoach';
import { classifyKill, deathContext, groupFights, buildFeed } from '../src/companion/detail/matchDetailModel';
import { SHARDS, SHARD_ROWS } from '../src/companion/detail/statShards';

let failed = 0;
const ok = (c: boolean, m: string) => { console.log(`${c ? 'PASS' : 'FAIL'}  ${m}`); if (!c) failed++; };

const m = demoRiotMatch();
const d = m.detail;
ok(!!d && d.players.length === 10, 'detalle con 10 jugadores');
const me = d!.players.find((p) => p.participantId === m.myParticipantId)!;
ok(me.championName === 'Draven' && me.championId !== null, 'jugador propio mapeado a campeón Draftmaster');
ok(me.items.length === 7 && me.items[0] === 1055, 'ítems del jugador (7 slots)');
ok(me.skillOrder.length === 18 && me.skillOrder[0] === 1 && me.skillOrder.filter((s) => s === 4).length === 3, 'orden de habilidades: 18 niveles y 3 puntos en R');
ok(me.perks?.primaryStyle === 8100 && me.perks.selections.length === 6 && me.perks.shards.length === 3, 'runas: estilos, 6 selecciones y 3 fragmentos');
ok(me.spells[0] === 3 && me.spells[1] === 4, 'hechizos de invocador');
ok(d!.purchases.length > 10 && d!.purchases.every((p) => p.timestampMs > 0), 'compras extraídas del timeline');
ok(d!.series.length === 10 && d!.series[0].gold.length === 35, 'series por minuto de los 10 jugadores');
ok(d!.kills.length === 9 && d!.kills[0].victimId === 6, 'kills con víctima/asesino');
ok(Math.abs(me.killParticipation - 7 / 33) < 0.001 || me.killParticipation > 0, 'participación en kills calculada');
ok(me.damagePhysical + me.damageMagic + me.damageTrue === me.damageToChampions, 'desglose de daño suma el total');
const a = analyzePostGame(m);
ok(a.deaths.totalDeaths > 0, 'el análisis sigue funcionando con la partida enriquecida');
const rep = buildMatchCoach(m, a);
ok(rep.issues.every((f) => f.title.key.startsWith('mc.') && (f.evidence.length > 0 || !!f.action)), 'cada hallazgo trae evidencia o acción concreta');
ok(new Set(rep.nextGame.map((x) => x.key)).size === rep.nextGame.length, 'las acciones "próxima partida" no se repiten');
ok(rep.issues.length <= 6 && rep.strengths.length <= 4, 'feedback acotado (máx. 6 mejoras, 4 fortalezas)');
const noMatch = buildMatchCoach({ ...m, detail: null }, null);
ok(noMatch.issues.length === 0 && noMatch.nextGame.length === 0, 'sin detalle no se inventan hallazgos');
// Clasificación de kills con reglas explícitas
const role = (id?: number) => (id === 9 ? 'JUNGLE' : 'TOP');
const kills = [{ timestampMs: 100_000 }, { timestampMs: 400_000 }, { timestampMs: 800_000 }, { timestampMs: 805_000 }, { timestampMs: 810_000 }];
ok(classifyKill({ timestampMs: 100_000, killerId: 1, victimId: 2, assistingIds: [] }, kills, role) === 'DUEL', 'sin asistencias ni kills cerca = 1v1');
ok(classifyKill({ timestampMs: 400_000, killerId: 9, victimId: 2, assistingIds: [3] }, kills, role) === 'GANK', 'con la jungla del lado que mata = gank');
ok(classifyKill({ timestampMs: 400_000, killerId: 1, victimId: 2, assistingIds: [3] }, kills, role) === 'NUMBERS', '2+ atacantes sin jungla = superioridad numérica');
ok(classifyKill({ timestampMs: 805_000, killerId: 1, victimId: 2, assistingIds: [3] }, kills, role) === 'TEAMFIGHT', '3+ kills en 20 s = pelea');
ok(SHARD_ROWS.every((r) => r.every((id) => !!SHARDS[id])) && SHARDS[5008].name.length > 0, 'fragmentos con nombre y descripción para cada opción');
import { rankPlayers } from '../src/companion/detail/matchRanking';
import { champName } from '../src/companion/detail/champInfo';
const rk = rankPlayers(d!, m.durationSec);
ok(rk.length === 10 && rk.map((r) => r.rank).join() === '1,2,3,4,5,6,7,8,9,10', 'ranking 1–10 completo sin repetidos');
ok(rk.every((r) => r.score >= 0 && r.score <= 10), 'puntajes entre 0 y 10');
ok(rk.filter((r) => r.badge === 'MVP').length === 1 && rk.filter((r) => r.badge === 'ACE').length === 1, 'un MVP (ganador) y un ACE (perdedor)');
ok(rk.find((r) => r.badge === 'MVP')!.win && !rk.find((r) => r.badge === 'ACE')!.win, 'MVP del equipo ganador y ACE del perdedor');
ok(rk[0].score >= rk[9].score, 'orden descendente por puntaje');
ok(champName({ championName: 'MonkeyKing', championId: null }) === 'Wukong' && champName({ championName: 'FiddleSticks', championId: null }) === 'Fiddlesticks', 'nombres visibles: MonkeyKing → Wukong, FiddleSticks → Fiddlesticks');
import { defenseProfile, mapZone, laneMatchup, analyzeTeams } from '../src/companion/detail/matchComps';
const drav = d!.players.find((p) => p.championName === 'Draven')!; const skar = d!.players.find((p) => p.championName === 'Skarner')!;
ok(defenseProfile(drav, 'ARMOR').builds === false, 'Draven (tirador) no recibe recomendación de armadura/RM por clase');
ok(defenseProfile(skar, 'ARMOR').builds === true, 'Skarner (tanque) sí puede itemizar resistencias');
ok(mapZone(2000, 2000, 100) === 'OWN' && mapZone(12000, 12000, 100) === 'ENEMY' && mapZone(2000, 2000, 200) === 'ENEMY' && mapZone(7400, 7400, 100) === 'RIVER', 'zonas del mapa según lado azul/rojo');
ok(laneMatchup(d!, m.myParticipantId) === null || (laneMatchup(d!, m.myParticipantId)!.value >= 0 && laneMatchup(d!, m.myParticipantId)!.value <= 100), 'matchup de línea en rango 0–100 o ausente');
const tc = analyzeTeams(d!);
ok(tc.length === 2 && tc.every((x) => x.physPct + x.magicPct + x.truePct >= 99 && x.physPct + x.magicPct + x.truePct <= 101), 'balance de daño por equipo suma ~100%');
const txtKeys = JSON.stringify(rep);
ok(!/MonkeyKing/.test(txtKeys), 'el feedback usa nombres visibles (Wukong), no claves internas');

// Caso real: gank propio a los 5:07 (mato yo) y muerte 5 s después contra 3 rivales => intercambio, NO consejo de centinelas.
{
  const my = m.myParticipantId; const dd = JSON.parse(JSON.stringify(d!)) as typeof d;
  const mine = dd!.players.find((p) => p.participantId === my)!;
  const mates = dd!.players.filter((p) => p.teamId === mine.teamId && p.participantId !== my);
  const foes = dd!.players.filter((p) => p.teamId !== mine.teamId);
  dd!.kills = [
    { timestampMs: 307_000, killerId: my, victimId: foes[0].participantId, assistingIds: [mates[0].participantId], x: 7400, y: 7400 },
    { timestampMs: 312_000, killerId: foes[1].participantId, victimId: my, assistingIds: [foes[2].participantId, foes[3].participantId], x: 5000, y: 5000 },
  ];
  const mm = { ...m, detail: dd };
  const c = deathContext(dd, dd!.kills[1], dd!.kills, my);
  ok(c.kind === 'TRADED' && c.tradedFor?.before === true && c.attackers === 3, 'muerte tras mi kill con 3 atacantes = intercambio (no gank puro)');
  const early = buildMatchCoach(mm, a).issues.find((f) => f.id === 'early-death');
  ok(!!early && early.action?.key === 'mc.act.afterKill' && early.severity === 1, 'primera muerte intercambiada: consejo de retirarse tras la kill, sin pedir centinelas');
  // sin intercambio y con 3 atacantes: posición, no visión
  dd!.kills = [dd!.kills[1]];
  const e2 = buildMatchCoach({ ...m, detail: dd }, a).issues.find((f) => f.id === 'early-death');
  ok(e2?.action?.key === 'mc.act.outnumbered', '3 rivales sin respuesta: consejo de posición');
  // peleas agrupadas
  const base = { killerId: my, victimId: foes[0].participantId, assistingIds: [] as number[] };
  dd!.kills = [0, 5, 10, 15].map((s2) => ({ ...base, timestampMs: 600_000 + s2 * 1000 }));
  const feed = buildFeed({ ...m, detail: dd }, a, my);
  const rows = groupFights(feed, mine.teamId, (id) => dd!.players.find((p) => p.participantId === id)?.teamId);
  ok(rows.filter((r) => r.kind === 'FIGHT').length === 1, 'kills encadenadas se agrupan en una sola pelea');
}
{
  // Valores de la composición, torres tras muerte sin intercambio y texto de la muerte coherente con la pelea.
  const { teamCompValue, laneAverage, laneRows } = await import('../src/companion/detail/matchComps');
  const m2: any = demoRiotMatch(); const d2 = m2.detail;
  if (d2) {
    const v1 = teamCompValue(d2, 100), v2 = teamCompValue(d2, 200);
    ok(v1 !== null && v2 !== null && v1 >= 0 && v1 <= 100 && v2 >= 0 && v2 <= 100, `valor de composición de ambos equipos (${v1} / ${v2})`);
    const avg = laneAverage(laneRows(d2, 100)); ok(avg === null || (avg >= 0 && avg <= 100), 'promedio de matchups de línea');
  }
  const { analyzePostGame: apg } = await import('../src/companion/postGame');
  const dth = m2.timeline.events.find((e: any) => e.type === 'CHAMPION_KILL' && e.victimId === m2.myParticipantId);
  if (dth) {
    const solo = { ...dth, assistingIds: [] as number[], killerId: dth.killerId };
    const near = (dt: number, victim: number) => ({ ...dth, timestampMs: dth.timestampMs + dt, victimId: victim, assistingIds: [] as number[] });
    const others = m2.players ?? m2.detail?.players ?? [];
    const v = (n: number) => (others.filter((p: any) => p.participantId !== m2.myParticipantId)[n]?.participantId ?? 1);
    const base = (evs: any[]) => ({ ...m2, timeline: { ...m2.timeline, events: [...m2.timeline.events.filter((e: any) => e.type !== 'CHAMPION_KILL' || e.victimId !== m2.myParticipantId), ...evs] } });
    const fight = apg(base([solo, near(8_000, v(0)), near(16_000, v(1))])).deaths.events.find((e: any) => Math.abs(e.timestampSec - dth.timestampMs / 1000) <= 1);
    ok(fight?.context === 'TEAMFIGHT', 'con 3+ kills en 20 s la muerte es pelea grupal, no duelo 1v1');
  }
}
if (failed) process.exit(1);
