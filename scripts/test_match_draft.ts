/** Importar un draft real: Match-V5 → draft (sin datos personales) → tablero libre. Simulado: no consulta Riot real. */
import assert from 'node:assert/strict';
import { parseMatchDraft, createRiotService } from '../server/riotService';
import { extractMatchId, regionFromMatchId, matchDraftToDraftState } from '../src/utils/matchDraftImport';

const parts = (team: number, base: number) => ['TOP', 'JUNGLE', 'MIDDLE', 'BOTTOM', 'UTILITY'].map((pos, i) => ({
  teamId: team, puuid: `SECRETO-${team}-${i}`, championId: base + i, championName: `Champ${base + i}`, teamPosition: pos, summonerName: 'privado',
}));
const dto: any = { metadata: { matchId: 'LA2_123456' }, info: {
  gameVersion: '16.23.704.1', queueId: 420, gameDuration: 1800,
  participants: [...parts(100, 10), ...parts(200, 20)],
  teams: [
    { teamId: 100, win: true, bans: [{ championId: 1, pickTurn: 2 }, { championId: -1, pickTurn: 1 }] },
    { teamId: 200, win: false, bans: [{ championId: 2, pickTurn: 1 }] },
  ],
} };

const md = parseMatchDraft(dto, 'LA2_123456')!;
assert.equal(md.patch, '26.23');
assert.equal(md.queueId, 420);
assert.deepEqual(md.blue.picks.map((p) => p.role), ['TOP', 'JUNGLE', 'MID', 'ADC', 'SUPPORT']);
assert.deepEqual(md.blue.bans, [-1, 1], 'los bans salen en orden de turno');
assert.equal(md.blue.win, true);
assert.ok(!JSON.stringify(md).includes('SECRETO') && !JSON.stringify(md).includes('privado'), 'el draft no expone PUUIDs ni nombres de invocador');
assert.equal(parseMatchDraft({ info: { participants: [] } } as any, 'X_1'), null);
assert.equal(parseMatchDraft(null, 'X_1'), null);

assert.equal(extractMatchId('mirá esta: LA2_3456789012 gg'), 'LA2_3456789012');
assert.equal(extractMatchId('na1-5000000000'), 'NA1_5000000000');
assert.equal(extractMatchId('basura'), null);
assert.equal(regionFromMatchId('EUW1_123'), 'EUW1');

// Conversión a tablero: campeones desconocidos se omiten sin romper; bans sin dato quedan vacíos.
const real: any = { ...md, blue: { ...md.blue, picks: [{ role: 'MID', championKey: 103, championName: 'Ahri' }, { role: null, championKey: 266, championName: 'Aatrox' }], bans: [-1, 103] } };
const st = matchDraftToDraftState(real);
assert.equal(st.bluePicks.length, 5);
assert.equal(st.bluePicks[2].championId, 'Ahri');
assert.ok(st.bluePicks.some((s) => s.championId === 'Aatrox'), 'un pick sin rol ocupa un hueco libre');
assert.equal(st.blueBans.length, 5);
assert.equal(st.blueBans[0], '');
assert.equal(st.blueBans[1], 'Ahri');

// Servicio: usa Match-V5 con la clave sin filtrarla en la respuesta.
const svc = createRiotService({ apiKey: 'RGAPI-test-key-1234', fetchFn: async (url: string) => {
  assert.ok(url.includes('/lol/match/v5/matches/LA2_123456'));
  return new Response(JSON.stringify(dto), { status: 200, headers: { 'content-type': 'application/json' } });
}, nowFn: () => 1, sleepFn: async () => {} } as any);
const viaSvc = await (svc as any).getMatchDraft('LA2_123456', 'LA2');
assert.equal(viaSvc.blue.picks.length, 5);
assert.ok(!JSON.stringify(viaSvc).includes('RGAPI'));
await assert.rejects(() => (svc as any).getMatchDraft('../etc/passwd', 'LA2'), /matchId/i);
console.log('PASS  importar draft real: parseo, privacidad, bans, conversión a tablero y servicio');
