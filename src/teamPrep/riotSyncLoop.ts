/**
 * Sincronización completa de Riot: repite sincronizaciones incrementales (cada una limitada por presupuesto) hasta
 * agotar el backlog descubierto, respetando los límites de la API (espera y reintento ante 429).
 * Es pura respecto de la UI: recibe el jugador, devuelve el jugador fusionado y reporta progreso por callback.
 */
import { RosterPlayer, RiotRegion, RiotSyncPlayerResult } from './types';
import { buildSyncKnowledge } from './riotLog';
import { mergeRiotSyncIntoPlayer } from './storage';

export interface SyncLoopOptions {
  gameName?: string;
  tagLine?: string;
  region: RiotRegion;
  maxRounds?: number;
  interRoundDelayMs?: number;
  rateLimitWaitMs?: number;
  shouldCancel?: () => boolean;
  onProgress?: (info: { round: number; player: RosterPlayer; backlogRemaining: number; waitingMs?: number }) => void;
  sync: (params: Record<string, unknown>) => Promise<RiotSyncPlayerResult>;
  sleep?: (ms: number) => Promise<void>;
}

const defaultSleep = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));
const isRateLimit = (e: unknown) => /429|límite|limite|rate/i.test(String((e as Error)?.message || e));

export async function syncRiotUntilComplete(
  initial: RosterPlayer,
  opts: SyncLoopOptions
): Promise<{ player: RosterPlayer; rounds: number; completed: boolean; stoppedReason: string | null }> {
  const sleep = opts.sleep ?? defaultSleep;
  const maxRounds = opts.maxRounds ?? 60;
  let player = initial;
  let rounds = 0;
  let retries = 0;
  let stoppedReason: string | null = null;

  while (rounds < maxRounds) {
    if (opts.shouldCancel?.()) {
      stoppedReason = 'Cancelado por el usuario.';
      break;
    }
    try {
      const first = !player.riotAccount?.puuid;
      const result = await opts.sync({
        ...(first || !player.riotAccount?.puuid
          ? { gameName: opts.gameName, tagLine: opts.tagLine }
          : { puuid: player.riotAccount.puuid }),
        region: opts.region,
        ...buildSyncKnowledge(player.riotAccount),
        forceRefresh: true,
      });
      player = mergeRiotSyncIntoPlayer(player, result);
      rounds++;
      retries = 0;
      const backlog = result.backlogRemaining || 0;
      opts.onProgress?.({ round: rounds, player, backlogRemaining: backlog });
      const gotNew = (result.newMatches?.length || 0) + (result.ignoredMatchIds?.length || 0) > 0;
      if (backlog <= 0 && !result.moreHistoryPossible) return { player, rounds, completed: true, stoppedReason };
      if (!gotNew) {
        // Sin avance: no insistir (evita bucles infinitos si el upstream no devuelve nada nuevo).
        stoppedReason = 'La sincronización no trajo partidas nuevas.';
        break;
      }
      await sleep(opts.interRoundDelayMs ?? 400);
    } catch (err) {
      if (isRateLimit(err) && retries < 6) {
        retries++;
        // El servidor informa "Reintentá en Ns": se respeta (con margen); si no, la ventana de 2 min de Riot.
        const hinted = Number(String((err as Error)?.message || '').match(/(\d{1,3})\s*s\b/)?.[1]);
        const wait = opts.rateLimitWaitMs ?? (Number.isFinite(hinted) && hinted > 0 ? Math.min(130, hinted + 2) * 1000 : 65_000);
        opts.onProgress?.({
          round: rounds,
          player,
          backlogRemaining: player.riotAccount?.backlogRemaining ?? 0,
          waitingMs: wait,
        });
        await sleep(wait);
        continue;
      }
      if (rounds === 0) throw err;
      stoppedReason = (err as Error)?.message || 'Error durante la sincronización.';
      break;
    }
  }
  const backlog = player.riotAccount?.backlogRemaining ?? 0;
  if (!stoppedReason && rounds >= maxRounds) stoppedReason = 'Se alcanzó el máximo de rondas; volvé a sincronizar para seguir.';
  return { player, rounds, completed: backlog <= 0 && !player.riotAccount?.moreHistoryPossible, stoppedReason };
}
