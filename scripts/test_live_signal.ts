import assert from 'node:assert/strict';
import { stepLiveSignal, initialLiveSignal } from '../src/companion/liveSignal';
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
console.log('test_live_signal OK');
