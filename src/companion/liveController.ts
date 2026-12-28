/**
 * Cableado Live/Post-game del proceso principal, sin dependencias de Electron para poder probarlo.
 * `desktop/src/main.ts` solo aporta E/S (`fetchLive`, `publishLive`) y el temporizador.
 */
import { initialLiveSignal, markGameEnded, stepLiveSignal } from './liveSignal';

export interface LiveControllerDeps {
  fetchLive: () => Promise<unknown | null>;
  publishLive: (value: unknown) => void;
}

export function createLiveController(deps: LiveControllerDeps) {
  let state = initialLiveSignal();
  let last: unknown = null;
  return {
    /** Un sondeo. La época se captura ANTES de esperar la respuesta: si llega un post-game mientras vuela, su resultado se descarta. */
    async poll(): Promise<void> {
      const epoch = state.epoch;
      const live = await deps.fetchLive();
      // gameActive=true siempre: `lastGame` del LCU cae con la misma carga que hace fallar al puerto 2999, no sirve de atajo.
      const r = stepLiveSignal(state, live, true, 3, epoch);
      state = r.state;
      if (r.publish) { last = r.value; deps.publishLive(r.value); }
    },
    /** Callback de post-game: el panel en vivo no convive con el post-game. */
    onPostGame(pg: unknown): void {
      if (!pg) return;
      state = markGameEnded(state);
      if (last) { last = null; deps.publishLive(null); }
    },
    get last(): unknown { return last; },
    get state() { return state; },
  };
}
