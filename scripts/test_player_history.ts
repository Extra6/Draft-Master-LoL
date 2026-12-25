/** Personalización por historia propia: residuo contraído, cobertura y ranker (sintético). */
import assert from 'node:assert/strict';
import { buildPlayerChampStats, makePlayerAwareRanker, playerCoverage, playerResidual, playerOfSlot } from '../src/research/playerHistory';
import type { EvalDraftEntry } from '../src/research/recommenderEval';
let passed = 0; const check = (n: string, f: () => void) => { f(); passed++; console.log(`  PASS: ${n}`); };
const R = ['TOP', 'JUNGLE', 'MID', 'ADC', 'SUPPORT'] as const;
const mk = (id: string, topChamp: string, won: boolean): EvalDraftEntry => ({
  id, blueBans: [], redBans: [], blueWon: won, timestampMs: 1, patch: 'p', support: 1,
  blue: R.map((role) => ({ role, championId: role === 'TOP' ? topChamp : `b${role}` })),
  red: R.map((role) => ({ role, championId: `r${role}` })),
  players: { blue: ['alice', 'a2', 'a3', 'a4', 'a5'], red: ['r1', 'r2', 'r3', 'r4', 'r5'] },
}) as EvalDraftEntry;
const train = [...Array(10)].map((_, i) => mk(`t${i}`, 'Garen', true)).concat([...Array(10)].map((_, i) => mk(`u${i}`, 'Teemo', false)));
const st = buildPlayerChampStats(train);
check('residuo: positivo si gana más, negativo si pierde, 0 sin historia', () => {
  assert.ok(playerResidual(st, 'alice', 'Garen', 'TOP') > 0.2);
  assert.ok(playerResidual(st, 'alice', 'Teemo', 'TOP') < -0.2);
  assert.equal(playerResidual(st, 'alice', 'Zed', 'TOP'), 0);
  assert.equal(playerResidual(st, 'otro', 'Garen', 'TOP'), 0);
});
check('ranker: sube lo que al jugador le va bien y baja lo que le va mal; sin jugador deja el orden base', () => {
  const base = ({ availableCandidates }: any) => [...availableCandidates].sort();
  const e = mk('x', 'Zed', true);
  const r = makePlayerAwareRanker(base as never, st, 1.5);
  const out = r({ draft: {} as never, role: 'TOP', side: 'BLUE', availableCandidates: ['Teemo', 'Zed', 'Garen', 'Ahri'], entry: e });
  assert.equal(out[0], 'Garen'); assert.equal(out[out.length - 1], 'Teemo');
  const noP = { ...e, players: undefined } as EvalDraftEntry;
  assert.deepEqual(r({ draft: {} as never, role: 'TOP', side: 'BLUE', availableCandidates: ['b', 'a'], entry: noP }), ['a', 'b']);
  assert.equal(playerOfSlot(noP, 'BLUE', 'TOP'), null);
});
check('cobertura cuenta picks con ≥3 partidas propias', () => {
  const c = playerCoverage(st, [mk('z', 'Garen', true)], 3);
  assert.equal(c.picks, 10); assert.equal(c.covered, 10); // los 10 jugadores (azul y rojo) tienen ≥3 partidas de train con esos campeones
  assert.equal(playerCoverage(st, [mk("z2", "Zed", true)], 3).covered, 9, "Zed no tiene historia");
});
console.log(`\ntest_player_history: ${passed}/${passed} checks passed (SOLO verificación sintética).`);
