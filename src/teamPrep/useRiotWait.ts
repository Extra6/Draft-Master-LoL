/**
 * Cuenta regresiva (segundos) de la espera por el límite de Riot de un jugador; 0 si no está esperando.
 * Se actualiza cada segundo solo mientras hay una espera activa.
 */
import { useEffect, useState } from 'react';
import { riotWaitRemainingMs } from './riotSyncLoop';

export function useRiotWaitSeconds(playerId: string | undefined | null): number {
  const read = () => (playerId ? Math.ceil(riotWaitRemainingMs(playerId) / 1000) : 0);
  const [sec, setSec] = useState(read);
  useEffect(() => {
    setSec(read());
    const id = setInterval(() => setSec((prev) => {
      const next = read();
      return next === prev ? prev : next;
    }), 1000);
    return () => clearInterval(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [playerId]);
  return sec;
}
