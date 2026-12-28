/** Integración del cableado Live/Post-game (liveController: el mismo código que usa desktop/src/main.ts) con E/S simulada y respuestas controladas a mano. */
import assert from 'node:assert/strict';
import { createLiveController } from '../src/companion/liveController';

const G = (t: number, tag = 'A') => ({ gameData: { gameTime: t }, tag });
type Def = { resolve: (v: unknown) => void };
function rig() {
  const published: unknown[] = []; const pending: Def[] = [];
  const ctl = createLiveController({
    fetchLive: () => new Promise((resolve) => { pending.push({ resolve }); }),
    publishLive: (v) => published.push(v),
  });
  const poll = (resp: unknown) => { const p = ctl.poll(); pending.shift()!.resolve(resp); return p; };
  const start = () => { const p = ctl.poll(); const d = pending.shift()!; return { p, answer: (v: unknown) => { d.resolve(v); return p; } }; };
  return { ctl, published, poll, start };
}
let n = 0; const ok = (m: string) => { n++; console.log('PASS ', m); };

(async () => {
  // 1) Partida normal → publica; post-game legítimo limpia el panel UNA vez y la misma partida no reaparece
  { const r = rig(); await r.poll(G(100)); await r.poll(G(102)); assert.equal(r.published.length, 2);
    r.ctl.onPostGame({ matchId: 'M1' }); assert.deepEqual(r.published.at(-1), null); assert.equal(r.ctl.last, null);
    const before = r.published.length; await r.poll(G(102)); await r.poll(G(102)); await r.poll(null); assert.equal(r.published.length, before); assert.equal(r.ctl.last, null);
    r.ctl.onPostGame({ matchId: 'M1' }); assert.equal(r.published.length, before, 'un segundo post-game no republica null'); ok('post-game legítimo: precedencia y no reaparición de la partida cerrada'); }

  // 2) Época capturada ANTES del await: la respuesta en vuelo cuando llega el post-game se descarta
  { const r = rig(); await r.poll(G(500)); const inflight = r.start(); r.ctl.onPostGame({ matchId: 'M1' }); const before = r.published.length;
    await inflight.answer(G(504)); assert.equal(r.published.length, before); assert.equal(r.ctl.last, null); assert.equal(r.ctl.state.value, null);
    await r.poll(G(4, 'B')); assert.equal((r.ctl.last as { tag: string }).tag, 'B'); ok('respuesta en vuelo durante el post-game: descartada; partida nueva abre Live limpia'); }

  // 3) Partida nueva tras post-game no hereda el estado terminal
  { const r = rig(); await r.poll(G(1800)); r.ctl.onPostGame({}); await r.poll(G(1800)); await r.poll(G(6, 'B')); await r.poll(G(8, 'B'));
    assert.equal((r.ctl.last as { tag: string }).tag, 'B'); assert.equal(r.ctl.state.endedAt, null); ok('partida nueva después de un post-game legítimo'); }

  // 4) Post-game espurio durante una partida activa: no bloquea indefinidamente
  { const r = rig(); await r.poll(G(600)); r.ctl.onPostGame({ matchId: 'ANTERIOR' }); assert.equal(r.ctl.last, null);
    await r.poll(G(602)); await r.poll(G(604)); assert.equal(r.ctl.last, null, 'aún no demostrado'); await r.poll(G(606)); assert.deepEqual(r.ctl.last, G(606));
    await r.poll(G(608)); assert.deepEqual(r.ctl.last, G(608)); ok('post-game espurio: Live reabre al comprobarse que el reloj avanza'); }

  // 5) Fallos temporales de la API no borran datos válidos; el 3.º consecutivo sí; recuperación
  { const r = rig(); await r.poll(G(300)); await r.poll(null); await r.poll(null); assert.deepEqual(r.ctl.last, G(300)); assert.equal(r.published.length, 1);
    await r.poll(G(306)); await r.poll(null); await r.poll(null); await r.poll(null); assert.equal(r.ctl.last, null); assert.equal(r.published.at(-1), null); ok('fallos temporales: 1-2 no borran; 3 confirman; recuperación'); }

  // 6) Fallos con el cierre: un null tras el post-game no publica nada nuevo; la excepción de E/S no rompe el estado
  { const r = rig(); await r.poll(G(300)); r.ctl.onPostGame({}); const c = r.published.length; await r.poll(null); await r.poll(null); await r.poll(null); assert.equal(r.published.length, c); ok('nulls tras el cierre: sin publicaciones'); }

  // 7) post-game nulo (el watcher lo emite al entrar a champ select) no cierra la partida
  { const r = rig(); await r.poll(G(300)); r.ctl.onPostGame(null); assert.deepEqual(r.ctl.last, G(300)); assert.equal(r.ctl.state.epoch, 0); ok('onPostGame(null) no es un cierre'); }

  // 8) Respuestas fuera de orden entre épocas: la de la partida cerrada llega tras abrirse la nueva
  { const r = rig(); await r.poll(G(900)); const old = r.start(); r.ctl.onPostGame({}); await r.poll(G(3, 'B')); await r.poll(G(5, 'B'));
    await old.answer(G(904, 'A')); assert.equal((r.ctl.last as { tag: string }).tag, 'B'); ok('fuera de orden entre partidas: la época vieja no pisa a la nueva'); }

  console.log(`test_live_controller OK (${n})`);
})().catch((e) => { console.error(e); process.exit(1); });
