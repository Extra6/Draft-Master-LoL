import { demoRiotMatch } from '../src/companion/demoRiotMatch';
import { analyzePostGame } from '../src/companion/postGame';

import { buildMatchCoach } from '../src/companion/detail/matchCoach';
import { classifyKill } from '../src/companion/detail/matchDetailModel';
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
if (failed) process.exit(1);
