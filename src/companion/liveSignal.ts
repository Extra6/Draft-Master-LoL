/**
 * Estabilizador de la señal de la Live Client Data API (puerto 2999) con identidad temporal de partida.
 *
 * 1) Fallos transitorios: un único fallo/timeout (1,5 s) durante la partida devolvía `null` y el overlay perdía de golpe los datos en
 *    vivo. Un `null` solo se publica tras `confirmNulls` fallos consecutivos (o de inmediato si el llamador pasa `gameActive=false`:
 *    solo para señales fiables de fin de partida; `lastGame` del LCU NO lo es, cae con la misma carga que rompe el puerto 2999).
 * 2) Precedencia del post-game: `markGameEnded` cierra la partida actual. Desde ahí se ignoran las señales de la MISMA partida (la API puede
 *    seguir respondiendo en la pantalla final) y las respuestas que estaban en vuelo (época anterior).
 * 3) Reapertura tras un cierre (regla basada en observables, sin umbral temporal):
 *      a) reloj claramente menor que el del cierre (reinicio) = partida nueva;
 *      b) reloj que AVANZA en `REOPEN_PROGRESS` lecturas consecutivas = hay una partida viva (un servidor de partida terminada solo repite
 *         su último reloj; no puede producir lecturas estrictamente crecientes). Cubre un post-game espurio a mitad de partida;
 *      c) un payload con evento `GameEnd` nunca reabre por avance (es la propia API anunciando el fin de esa partida).
 *    Una lectura repetida, decreciente leve o ilegible reinicia la cuenta de avance.
 * Los datos válidos se publican cuando cambia el reloj del juego (cubetas de 2 s).
 */
export interface LiveSignalState {
  sig: string; nulls: number; value: unknown; lastTime: number | null; endedAt: number | null; epoch: number;
  /** Cierre: última lectura vista y lecturas consecutivas estrictamente crecientes desde el cierre. */
  probe: number | null; progress: number;
}
export const initialLiveSignal = (): LiveSignalState => ({ sig: '', nulls: 0, value: null, lastTime: null, endedAt: null, epoch: 0, probe: null, progress: 0 });
const END_TOLERANCE_S = 2;
/** Lecturas crecientes consecutivas para reabrir: la misma convención que los 3 fallos para publicar null (≈ 6 s de partida viva). */
export const REOPEN_PROGRESS = 3;

const timeOf = (live: unknown): number | null => {
  const t = (live as { gameData?: { gameTime?: unknown } })?.gameData?.gameTime;
  return typeof t === 'number' && Number.isFinite(t) && t >= 0 ? t : null;
};
const hasGameEnd = (live: unknown): boolean => {
  const ev = (live as { events?: { Events?: unknown } })?.events?.Events;
  return Array.isArray(ev) && ev.some((e) => (e as { EventName?: unknown } | null)?.EventName === 'GameEnd');
};

/** Cierra la partida actual (llega el post-game). Los resultados en vuelo de la época anterior se descartan. */
export function markGameEnded(st: LiveSignalState): LiveSignalState {
  return { ...st, sig: '', nulls: 0, value: null, endedAt: st.lastTime, epoch: st.epoch + 1, probe: st.lastTime, progress: 0 };
}

export function stepLiveSignal(
  st: LiveSignalState, live: unknown | null, gameActive: boolean, confirmNulls = 3, epoch?: number,
): { state: LiveSignalState; publish: boolean; value: unknown } {
  const ignore = { state: st, publish: false, value: st.value };
  if (epoch !== undefined && epoch !== st.epoch) return ignore; // respuesta tardía de una partida ya cerrada
  if (live) {
    const t = timeOf(live);
    if (st.endedAt !== null) {
      const restarted = t !== null && t < st.endedAt - END_TOLERANCE_S;
      if (!restarted) {
        // Misma partida (datos viejos) salvo que el reloj avance de forma sostenida y la API no declare el fin.
        const advancing = t !== null && st.probe !== null && t > st.probe && t > st.endedAt && !hasGameEnd(live);
        const progress = advancing ? st.progress + 1 : 0;
        if (progress < REOPEN_PROGRESS) return { state: { ...st, probe: t ?? st.probe, progress }, publish: false, value: st.value };
      }
    }
    const sig = String(Math.floor((t ?? 0) / 2));
    return { state: { ...st, sig, nulls: 0, value: live, lastTime: t ?? st.lastTime, endedAt: null, probe: null, progress: 0 }, publish: sig !== st.sig, value: live };
  }
  if (st.endedAt !== null) return ignore; // ya cerrada: no hay nada que publicar ni que confirmar
  const nulls = st.nulls + 1;
  const confirmed = !gameActive || nulls >= confirmNulls;
  if (!confirmed) return { state: { ...st, nulls }, publish: false, value: st.value };
  return { state: { ...st, sig: '', nulls, value: null }, publish: st.sig !== '' || st.value !== null, value: null };
}
