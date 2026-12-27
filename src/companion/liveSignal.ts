/**
 * Estabilizador de la señal de la Live Client Data API (puerto 2999).
 * Problema reproducido: un único fallo/timeout (1,5 s) durante la partida —habitual con la PC cargada— devolvía `null` y el overlay
 * perdía de golpe los datos en vivo (tiempo, objetivos, oro, consejos) hasta el siguiente sondeo exitoso.
 * Regla: un `null` solo se publica tras `confirmNulls` fallos consecutivos (o de inmediato si el llamador pasa `gameActive=false`:
 * solo para señales fiables de fin de partida; `lastGame` del LCU NO lo es, cae con la misma carga que rompe el puerto 2999); mientras tanto se conserva el último dato válido. Los datos válidos se publican cuando cambia el reloj del juego.
 */
export interface LiveSignalState { sig: string; nulls: number; value: unknown }
export const initialLiveSignal = (): LiveSignalState => ({ sig: '', nulls: 0, value: null });

export function stepLiveSignal(
  st: LiveSignalState, live: unknown | null, gameActive: boolean, confirmNulls = 3,
): { state: LiveSignalState; publish: boolean; value: unknown } {
  if (live) {
    const t = (live as { gameData?: { gameTime?: number } })?.gameData?.gameTime;
    const sig = String(Math.floor((typeof t === 'number' && Number.isFinite(t) ? t : 0) / 2));
    const next = { sig, nulls: 0, value: live };
    return { state: next, publish: sig !== st.sig, value: live };
  }
  const nulls = st.nulls + 1;
  const confirmed = !gameActive || nulls >= confirmNulls;
  if (!confirmed) return { state: { ...st, nulls }, publish: false, value: st.value };
  return { state: { sig: '', nulls, value: null }, publish: st.sig !== '' || st.value !== null, value: null };
}
