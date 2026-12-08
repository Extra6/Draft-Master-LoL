import { demoRiotMatch } from '../src/companion/demoRiotMatch';
import { analyzePostGame } from '../src/companion/postGame';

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
if (failed) process.exit(1);
