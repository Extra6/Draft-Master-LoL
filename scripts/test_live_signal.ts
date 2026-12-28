import assert from 'node:assert/strict';
import { stepLiveSignal, initialLiveSignal, markGameEnded } from '../src/companion/liveSignal';
const G = (t: number) => ({ gameData: { gameTime: t } });
// Reproducción del defecto: con confirmNulls=1 (comportamiento anterior) un solo fallo borra los datos en vivo.
{ let s = stepLiveSignal(initialLiveSignal(), G(100), true, 1); assert.equal(s.publish, true);
  s = stepLiveSignal(s.state, null, true, 1); assert.equal(s.publish, true); assert.equal(s.value, null); }
// Comportamiento corregido: un fallo transitorio no publica null; el siguiente dato válido continúa sin parpadeo
{ let s = stepLiveSignal(initialLiveSignal(), G(100), true); assert.equal(s.publish, true);
  s = stepLiveSignal(s.state, null, true); assert.equal(s.publish, false); assert.deepEqual(s.value, G(100));
  s = stepLiveSignal(s.state, null, true); assert.equal(s.publish, false);
  s = stepLiveSignal(s.state, G(100.5), true); assert.equal(s.publish, false);            // mismo bucket de 2 s tras recuperarse
  s = stepLiveSignal(s.state, G(104), true); assert.equal(s.publish, true); }
// Fallos sostenidos (3 seguidos) ⇒ se confirma el fin
{ let s = stepLiveSignal(initialLiveSignal(), G(50), true); const pubs: boolean[] = [];
  for (let i = 0; i < 3; i++) { s = stepLiveSignal(s.state, null, true); pubs.push(s.publish); }
  assert.deepEqual(pubs, [false, false, true]); assert.equal(s.value, null);
  assert.equal(stepLiveSignal(s.state, null, true).publish, false); }                       // sin repetir null
// El cliente dice que no hay partida ⇒ null inmediato (el post-game no se demora)
{ const s = stepLiveSignal(initialLiveSignal(), G(900), true); const e = stepLiveSignal(s.state, null, false); assert.equal(e.publish, true); assert.equal(e.value, null); }
// Sin partida y sin datos previos: nada que publicar
assert.equal(stepLiveSignal(initialLiveSignal(), null, false).publish, false);
// gameTime ausente/no finito no rompe la señal
assert.equal(stepLiveSignal(initialLiveSignal(), { gameData: {} }, true).publish, true);
assert.equal(stepLiveSignal(initialLiveSignal(), { gameData: { gameTime: NaN } }, true).state.sig, '0');
// partida nueva tras fin confirmado, aunque caiga en el mismo bucket de reloj: se republica
{ let s = stepLiveSignal(initialLiveSignal(), G(10), true); for (let i = 0; i < 3; i++) s = stepLiveSignal(s.state, null, true);
  assert.equal(s.value, null); const n = stepLiveSignal(s.state, G(10), true); assert.equal(n.publish, true); assert.deepEqual(n.value, G(10)); }
// confirmNulls personalizado y dato válido con gameActive=false (se publica; el filtro de actividad solo afecta a los null)
{ let s = stepLiveSignal(initialLiveSignal(), G(10), true, 2); s = stepLiveSignal(s.state, null, true, 2); assert.equal(s.publish, false); s = stepLiveSignal(s.state, null, true, 2); assert.equal(s.publish, true);
  assert.equal(stepLiveSignal(initialLiveSignal(), G(3), false).publish, true); }
// partida nueva con reloj menor tras null NO confirmado: el dato nuevo reemplaza al viejo
{ let s = stepLiveSignal(initialLiveSignal(), G(900), true); s = stepLiveSignal(s.state, null, true); const n = stepLiveSignal(s.state, G(4), true); assert.equal(n.publish, true); assert.deepEqual(n.value, G(4)); }

// ═══ Transiciones de partida (post-game, época, respuestas tardías, API que sigue respondiendo) ═══
const play = (until: number) => { let st = initialLiveSignal(); for (let t = 0; t <= until; t += 2) st = stepLiveSignal(st, G(t), true).state; return st; };
// Fin de partida: el post-game cierra el panel y la misma partida NO reaparece aunque la API siga respondiendo en la pantalla final
{ let st = markGameEnded(play(1800)); assert.equal(st.value, null);
  for (const t of [1800, 1801, 1800, 1801, 1800, 1799]) { const r = stepLiveSignal(st, G(t), true); assert.equal(r.publish, false, `t=${t}`); st = r.state; }
  const n = stepLiveSignal(st, null, true); assert.equal(n.publish, false); }              // y los null posteriores no publican
// ── Regla de reapertura (sin umbral temporal): lecturas CONSECUTIVAS estrictamente crecientes tras el cierre ──
const feed = (st0: ReturnType<typeof initialLiveSignal>, ts: number[], mk: (t: number) => unknown = G) => { let st = st0; const pub: boolean[] = []; for (const t of ts) { const r = stepLiveSignal(st, mk(t), true); st = r.state; pub.push(r.publish); } return { st, pub }; };
// Post-game espurio a mitad de partida: el reloj sigue avanzando → se reabre en la REOPEN_PROGRESS-ésima lectura creciente (no queda bloqueado)
{ const r = feed(markGameEnded(play(600)), [602, 604, 606]); assert.deepEqual(r.pub, [false, false, true]); assert.equal(r.st.endedAt, null); assert.deepEqual(r.st.value, G(606)); }
// Partida terminada que solo repite su último reloj (API congelada): NUNCA reabre, por larga que sea la espera
{ const r = feed(markGameEnded(play(1800)), Array(200).fill(1800)); assert.ok(r.pub.every((x) => !x)); assert.notEqual(r.st.endedAt, null); }
// Límite del umbral: REOPEN_PROGRESS-1 lecturas crecientes no reabren; una lectura repetida reinicia la cuenta
{ let r = feed(markGameEnded(play(600)), [602, 604]); assert.deepEqual(r.pub, [false, false]);
  r = feed(r.st, [604, 606, 608]); assert.deepEqual(r.pub, [false, false, false], 'la repetición reinició la cuenta'); r = feed(r.st, [610]); assert.deepEqual(r.pub, [true]); }
// Una lectura decreciente (fuera de orden, mismo juego) tampoco acumula progreso
{ const r = feed(markGameEnded(play(600)), [604, 602, 606, 604, 608]); assert.ok(r.pub.every((x) => !x)); }
// GameEnd en el payload: la propia API declara el fin → aunque el reloj avance NO reabre
{ const withEnd = (t: number) => ({ gameData: { gameTime: t }, events: { Events: [{ EventName: 'GameEnd' }] } });
  const r = feed(markGameEnded(play(1800)), [1802, 1804, 1806, 1808, 1810], withEnd); assert.ok(r.pub.every((x) => !x)); assert.notEqual(r.st.endedAt, null); }
// Datos viejos (frozen) intercalados con un reinicio real: la partida nueva abre aunque haya lecturas congeladas antes
{ let r = feed(markGameEnded(play(1800)), [1800, 1800, 1800]); r = feed(r.st, [5]); assert.deepEqual(r.pub, [true]); assert.equal(r.st.endedAt, null); }
// Reinicio dentro de la tolerancia (reloj apenas menor que el cierre) = misma partida; claramente menor (> tolerancia) = nueva
{ const st = markGameEnded(play(100)); assert.equal(stepLiveSignal(st, G(99), true).publish, false); assert.equal(stepLiveSignal(st, G(97), true).publish, true); }
// Remake: partida que termina a los ~20 s y la siguiente arranca de 0
{ const r = feed(markGameEnded(play(20)), [0]); assert.deepEqual(r.pub, [true]); }
// Partida nueva (reloj menor) reabre el flujo; la siguiente ya no está suprimida
{ let st = markGameEnded(play(1500)); const r = stepLiveSignal(st, G(4), true); assert.equal(r.publish, true); assert.equal(r.state.endedAt, null);
  assert.equal(stepLiveSignal(r.state, G(8), true).publish, true); }
// Respuesta en vuelo de la partida anterior (época vieja) llega DESPUÉS del post-game: se descarta aunque su reloj sea bajo
{ const before = play(600); const epoch = before.epoch; const ended = markGameEnded(before);
  const late = stepLiveSignal(ended, G(10), true, 3, epoch); assert.equal(late.publish, false); assert.equal(late.state, ended);
  const fresh = stepLiveSignal(ended, G(10), true, 3, ended.epoch); assert.equal(fresh.publish, true); }   // misma señal con la época vigente sí cuenta
// Respuestas desordenadas dentro de una misma partida (época igual): la lógica solo publica cambios de cubeta y no pierde el último valor
{ let st = play(300); const a = stepLiveSignal(st, G(310), true); const b = stepLiveSignal(a.state, G(306), true); assert.deepEqual(b.state.value, G(306)); assert.equal(b.publish, true); }
// Dos fallos seguidos y recuperación: sin parpadeo; tres: se confirma el fin
{ let st = play(200); let r = stepLiveSignal(st, null, true); r = stepLiveSignal(r.state, null, true); assert.equal(r.publish, false); assert.deepEqual(r.value, G(200));
  const rec = stepLiveSignal(r.state, G(206), true); assert.equal(rec.publish, true); assert.equal(rec.state.nulls, 0); }
// Post-game sin haber visto nunca datos en vivo: no se suprime nada (no hay partida que cerrar) pero sí se invalidan respuestas en vuelo
{ const st = markGameEnded(initialLiveSignal()); assert.equal(st.endedAt, null); assert.equal(stepLiveSignal(st, G(30), true, 3, st.epoch - 1).publish, false); assert.equal(stepLiveSignal(st, G(30), true).publish, true); }
// Reloj ilegible tras el cierre = no se puede demostrar que sea partida nueva ⇒ se ignora
{ const st = markGameEnded(play(100)); assert.equal(stepLiveSignal(st, { gameData: {} }, true).publish, false); assert.equal(stepLiveSignal(st, { gameData: { gameTime: -5 } }, true).publish, false); }
console.log('test_live_signal OK');
