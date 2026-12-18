import assert from 'node:assert/strict';
import { sessionStats, shouldShowStreak, EMPTY_SESSION } from '../src/companion/sessionStats';
import type { RecentGame } from '../src/companion/playerProfile';

const now = Date.parse('2026-12-18T22:00:00Z'); const H = 3_600_000;
const g = (agoH: number, win: boolean): RecentGame => ({ championId: 'A', role: null, win, kills: 0, deaths: 0, assists: 0, cs: 0, durationMin: 30, gold: 0, damage: 0, vision: 0, createdAt: now - agoH * H, queueId: 420 });

assert.deepEqual(sessionStats([], now), EMPTY_SESSION);
assert.deepEqual(sessionStats([g(5, false), g(6, false)], now), EMPTY_SESSION, 'última partida hace más de 3 h → sin sesión');
let s = sessionStats([g(0.5, false), g(1.2, false), g(2, false), g(2.8, true)], now);
assert.equal(s.lossStreak, 3); assert.equal(s.games, 4); assert.equal(s.wins, 1); assert.equal(s.losses, 3); assert.equal(s.hours, 2.3);
s = sessionStats([g(0.5, true), g(1.2, false), g(2, false)], now); assert.equal(s.lossStreak, 0, 'si la última fue victoria no hay racha');
// una pausa de más de 3 h separa sesiones
s = sessionStats([g(0.4, false), g(1, false), g(6, false), g(7, false), g(8, false)], now); assert.equal(s.games, 2); assert.equal(s.lossStreak, 2);
// orden de entrada indistinto y partidas sin fecha ignoradas
s = sessionStats([g(2, false), { ...g(1, true), createdAt: null }, g(0.5, false)], now); assert.equal(s.games, 2);
assert.equal(shouldShowStreak(sessionStats([g(0.5, false), g(1, false)], now), null), true);
assert.equal(shouldShowStreak(sessionStats([g(0.5, false)], now), null), false, 'una derrota no avisa');
const st = sessionStats([g(0.5, false), g(1, false)], now);
assert.equal(shouldShowStreak(st, st.lastGameAt), false, 'descartado para esta partida');
assert.equal(shouldShowStreak(sessionStats([g(0.1, false), g(0.5, false), g(1, false)], now), st.lastGameAt), true, 'reaparece con una nueva derrota');
assert.equal(shouldShowStreak(EMPTY_SESSION, null), false);
console.log('PASS  sesión: racha de derrotas, hora de corte de sesión y descarte del aviso');
