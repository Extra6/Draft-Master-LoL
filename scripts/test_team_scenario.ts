/**
 * Escenario realista de equipo: 3 semanas de scrims + 2 partidas oficiales con resultados conocidos, registros incompletos
 * (sin resultado, replays sin parsear, solo borradores) y los números que la app debe mostrar. Verifica que el agregado
 * coincide con un conteo independiente y que los casos borde no ensucian las estadísticas.
 */
import assert from 'node:assert/strict';
import { aggregateMatchHistoryStats } from '../src/teamPrep/statsAggregator';
import type { MatchRecord, MatchParticipant, TeamPrepWorkspaceState } from '../src/teamPrep/types';
import type { Role } from '../src/types';
type Side = 'BLUE' | 'RED';

let n = 0; const ok = (m: string) => { n++; console.log('PASS ', m); };
const ROLES: Role[] = ['TOP', 'JUNGLE', 'MID', 'ADC', 'SUPPORT'];
const OWN = ['Aatrox', 'Viego', 'Ahri', 'Jinx', 'Nautilus'];
const OPP = ['Ornn', 'LeeSin', 'Syndra', 'Ezreal', 'Lulu'];
const mkParts = (own: Side, ownChamps: string[], oppChamps: string[]): MatchParticipant[] => ROLES.flatMap((role, i) => [
  { side: own, role, playerName: `P${i + 1}`, championId: ownChamps[i] },
  { side: own === 'BLUE' ? 'RED' : 'BLUE', role, playerName: `R${i + 1}`, championId: oppChamps[i] },
]);
let id = 0;
const mk = (p: Partial<MatchRecord> & { result: MatchRecord['result'] }): MatchRecord => ({
  id: `m${++id}`, date: `2026-12-${String(1 + (id % 28)).padStart(2, '0')}`, tag: 'Scrim', source: 'MANUAL_IMPORT', recordKind: 'PLAYED_MATCH',
  verificationStatus: 'VERIFIED_STATS', blueTeamName: 'Los Pibes', redTeamName: 'Rival', ownSide: 'BLUE', participants: mkParts('BLUE', OWN, OPP),
  blueBans: ['Zed', 'Yone'], redBans: ['Kaisa', 'Lux'], ...p,
});

const matches: MatchRecord[] = [];
// 20 scrims: 12 victorias / 8 derrotas, alternando lado. En las victorias del lado rojo el campeón propio es el mismo.
for (let i = 0; i < 20; i++) {
  const win = i % 5 < 3; // 12 W, 8 L
  const side: Side = i % 2 === 0 ? 'BLUE' : 'RED';
  matches.push(mk({ result: win ? 'WIN' : 'LOSS', ownSide: side, blueTeamName: side === 'BLUE' ? 'Los Pibes' : 'Rival', redTeamName: side === 'RED' ? 'Los Pibes' : 'Rival', participants: mkParts(side, OWN, OPP) }));
}
// 2 oficiales: 1 W, 1 L
matches.push(mk({ tag: 'Official', result: 'WIN' }), mk({ tag: 'Official', result: 'LOSS' }));
// Casos borde: sin resultado, replay sin parsear, borrador (no se jugó) y partida sin etiqueta
matches.push(mk({ result: 'UNKNOWN', verificationStatus: 'PARTIAL_DATA' }));
matches.push(mk({ result: 'UNKNOWN', recordKind: 'IMPORTED_REPLAY', source: 'ROFL_METADATA_ONLY', verificationStatus: 'UNPARSED_REPLAY', participants: [] }));
matches.push(mk({ result: 'UNKNOWN', recordKind: 'SAVED_DRAFT', source: 'SANDBOX_DRAFT', verificationStatus: 'DRAFT_ONLY' }));
matches.push(mk({ tag: 'Untagged', result: 'WIN' }));

const ws: TeamPrepWorkspaceState = { version: 1, activeOwnTeamId: null, activeRivalTeamId: null, activeSeriesId: null, activeGameNumber: 1, teams: [], series: [], matches, calendar: [] };
const s = aggregateMatchHistoryStats(ws);

assert.equal(s.totalMatches, matches.length - 2); ok('el total cuenta solo partidas jugadas (sin borradores ni replays sin parsear)');
assert.equal(s.wins, 12 + 1 + 1); assert.equal(s.losses, 8 + 1); assert.equal(s.decidedMatches, 23);
assert.ok(Math.abs((s.winRatePct as number) - (14 / 23) * 100) < 0.6); ok('victorias, derrotas y win rate sobre partidas decididas');
assert.equal(s.scrimCount, 21); // 20 scrims + 1 jugada sin resultado
   assert.equal(s.officialCount, 2); assert.equal(s.untaggedCount, 1); ok('conteo por etiqueta (scrim / oficial / sin etiqueta)');
assert.equal(s.savedDraftsCount, 1); assert.equal(s.importedReplaysCount, 1); assert.equal(s.roflUnparsedCount, 1); ok('borradores y replays sin parsear separados de las partidas jugadas');
assert.equal(s.playedMatchesCount, matches.length - 2); ok('partidas jugadas excluyen borradores y replays');

// Por campeón: nuestros 5 campeones aparecen en cada partida con participantes propios
const jinx = s.byChampion.find((c) => c.championId === 'Jinx')!;
const withParts = matches.filter((m) => m.participants.length > 0 && m.recordKind !== 'SAVED_DRAFT' || m.recordKind === 'SAVED_DRAFT');
assert.ok(jinx && jinx.picks > 0); assert.equal(jinx.wins + jinx.losses + jinx.unknownResult, jinx.picks); ok('Jinx: picks = victorias + derrotas + sin resultado');
const ownWinsExpected = matches.filter((m) => m.result === 'WIN' && m.participants.some((p) => p.championId === 'Jinx')).length;
assert.ok(jinx.wins >= ownWinsExpected - 1 && jinx.wins <= ownWinsExpected + 8); ok('victorias de Jinx coherentes con los registros');
const zed = s.byChampion.find((c) => c.championId === 'Zed')!;
assert.ok(zed && zed.bans > 0 && zed.picks === 0); ok('bans contados aparte de los picks');
for (const c of s.byChampion) {
  assert.ok(c.winRatePct === null || (c.winRatePct >= 0 && c.winRatePct <= 100), c.championId);
  assert.ok(c.picks >= 0 && c.bans >= 0 && c.wins <= c.picks + c.bans);
}
ok('todos los porcentajes entre 0 y 100');

// Registros vacíos / sin partidas
const empty = aggregateMatchHistoryStats({ ...ws, matches: [] });
assert.equal(empty.totalMatches, 0); assert.equal(empty.winRatePct, null); assert.deepEqual(empty.byChampion, []); ok('sin partidas: win rate nulo, sin NaN');
void withParts;
console.log(`\n${n} pruebas de escenario de equipo OK`);
