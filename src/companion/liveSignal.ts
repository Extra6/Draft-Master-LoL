/**
 * Estabilizador de la señal de la Live Client Data API (puerto 2999) con identidad temporal de partida.
 *
 * 1) Fallos transitorios: un único fallo/timeout (1,5 s) durante la partida devolvía `null` y el overlay perdía de golpe los datos en
 *    vivo. Un `null` solo se publica tras `confirmNulls` fallos consecutivos (o de inmediato si el llamador pasa `gameActive=false`:
 *    solo para señales fiables de fin de partida; `lastGame` del LCU NO lo es, cae con la misma carga que rompe el puerto 2999).
 * 2) Precedencia del post-game: `markGameEnded` cierra la partida actual. Desde ahí se ignoran las señales de la MISMA partida (la API puede
 *    seguir respondiendo en la pantalla final con reloj ≥ al último visto) y las respuestas que estaban en vuelo (época anterior).
 *    Una señal con reloj claramente menor (partida nueva) reabre el flujo.
 * Los datos válidos se publican cuando cambia el reloj del juego (cubetas de 2 s).
 */
export interface LiveSignalState { sig: string; nulls: number; value: unknown; lastTime: number | null; endedAt: number | null; epoch: number }
export const initialLiveSignal = (): LiveSignalState => ({ sig: '', nulls: 0, value: null, lastTime: null, endedAt: null, epoch: 0 });
const END_TOLERANCE_S = 2;
const REOPEN_ADVANCE_S = 10;

const timeOf = (live: unknown): number | null => {
  const t = (live as { gameData?: { gameTime?: unknown } })?.gameData?.gameTime;
  return typeof t === 'number' && Number.isFinite(t) && t >= 0 ? t : null;
};

/** Cierra la partida actual (llega el post-game). Los resultados en vuelo de la época anterior se descartan. */
export function markGameEnded(st: LiveSignalState): LiveSignalState {
  return { ...st, sig: '', nulls: 0, value: null, endedAt: st.lastTime, epoch: st.epoch + 1 };
}

export function stepLiveSignal(
  st: LiveSignalState, live: unknown | null, gameActive: boolean, confirmNulls = 3, epoch?: number,
): { state: LiveSignalState; publish: boolean; value: unknown } {
  const ignore = { state: st, publish: false, value: st.value };
  if (epoch !== undefined && epoch !== st.epoch) return ignore; // respuesta tardía de una partida ya cerrada
  if (live) {
    const t = timeOf(live);
    if (st.endedAt !== null) {
      // Partida cerrada: reloj ≥ al del cierre (o ilegible) = misma partida / datos viejos; reloj menor = partida nueva.
      // Un reloj que avanza claramente más allá del cierre indica partida en curso (post-game espurio): se reabre.
      if (t === null || (t >= st.endedAt - END_TOLERANCE_S && t < st.endedAt + REOPEN_ADVANCE_S)) return ignore;
    }
    const sig = String(Math.floor((t ?? 0) / 2));
    return { state: { ...st, sig, nulls: 0, value: live, lastTime: t ?? st.lastTime, endedAt: null }, publish: sig !== st.sig, value: live };
  }
  if (st.endedAt !== null) return ignore; // ya cerrada: no hay nada que publicar ni que confirmar
  const nulls = st.nulls + 1;
  const confirmed = !gameActive || nulls >= confirmNulls;
  if (!confirmed) return { state: { ...st, nulls }, publish: false, value: st.value };
  return { state: { ...st, sig: '', nulls, value: null }, publish: st.sig !== '' || st.value !== null, value: null };
}
