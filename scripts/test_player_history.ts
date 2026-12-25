/** Personalización por historia propia: residuo contraído, cobertura y ranker (sintético). */
import assert from 'node:assert/strict';
import { buildPlayerOverall, fitSkillCoefficients, skillAdjustedBlueProb, buildPlayerChampStats, makePlayerAwareRanker, playerCoverage, playerResidual, playerOfSlot } from '../src/research/playerHistory';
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
check('predicción con jugadores: a1 > 0 cuando la habilidad del jugador es real y mejora la log-loss fuera de muestra', () => {
  let sd = 7; const rnd = () => (sd = (sd * 1664525 + 1013904223) % 4294967296) / 4294967296;
  const skill: Record<string, number> = {}; const P = Array.from({ length: 60 }, (_, i) => { skill[`p${i}`] = (rnd() - 0.5) * 1.6; return `p${i}`; });
  const game = (i: number): EvalDraftEntry => {
    const pick = () => R.map(() => P[Math.floor(rnd() * P.length)]);
    const bp = pick(), rp = pick(); const z = bp.reduce((a, p) => a + skill[p], 0) - rp.reduce((a, p) => a + skill[p], 0);
    return { id: `g${i}`, blueBans: [], redBans: [], blueWon: rnd() < 1 / (1 + Math.exp(-z * 0.4)), timestampMs: i, patch: 'p', support: 1,
      blue: R.map((role) => ({ role, championId: `c${role}` })), red: R.map((role) => ({ role, championId: `d${role}` })), players: { blue: bp, red: rp } } as unknown as EvalDraftEntry;
  };
  const all = Array.from({ length: 9000 }, (_, i) => game(i)); const tr = all.slice(0, 7000), te = all.slice(7000);
  const ov = buildPlayerOverall(tr), ch = buildPlayerChampStats(tr); const base = () => 0.5;
  const a = fitSkillCoefficients(tr, ov, ch, base); assert.ok(a[0] > 0.5, `a1=${a[0]}`);
  const ll = (f: (e: EvalDraftEntry) => number | null) => te.reduce((s, e) => { const q = Math.min(1 - 1e-9, Math.max(1e-9, f(e)!)); return s - (e.blueWon ? Math.log(q) : Math.log(1 - q)); }, 0) / te.length;
  assert.ok(ll((e) => skillAdjustedBlueProb(e, ov, ch, a, base)) < ll(() => 0.5) - 0.01, 'mejora la log-loss fuera de muestra');
});
console.log(`\ntest_player_history: ${passed}/${passed} checks passed (SOLO verificación sintética).`);
