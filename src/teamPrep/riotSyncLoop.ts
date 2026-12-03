/**
 * Sincronización completa de Riot: repite sincronizaciones incrementales (cada una limitada por presupuesto) hasta
 * agotar el backlog descubierto, respetando los límites de la API (espera y reintento ante 429).
 * Es pura respecto de la UI: recibe el jugador, devuelve el jugador fusionado y reporta progreso por callback.
 */
import { RosterPlayer, RiotRegion, RiotSyncPlayerParams, RiotSyncPlayerResult } from './types';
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
  forceRefresh?: boolean;
  onProgress?: (info: { round: number; player: RosterPlayer; backlogRemaining: number; waitingMs?: number }) => void;
  sync: (params: RiotSyncPlayerParams) => Promise<RiotSyncPlayerResult>;
  sleep?: (ms: number) => Promise<void>;
}

/** Jugadores con una sincronización en curso en ESTA sesión (un 'SYNCING' persistido de una sesión anterior no cuenta). */
export const activeRiotSyncs = new Set<string>();
const cancelRequests = new Set<string>();
/** Hasta cuándo (epoch ms) está esperando la ventana de Riot cada jugador: la UI muestra una cuenta regresiva real. */
export const riotWaitUntil = new Map<string, number>();
export function riotWaitRemainingMs(playerId: string, now = Date.now()): number {
  const t = riotWaitUntil.get(playerId);
  return t ? Math.max(0, t - now) : 0;
}
/** Pide detener la sincronización en curso de un jugador (se corta en el próximo punto de espera o ronda). */
export function requestCancelRiotSync(playerId: string) {
  if (activeRiotSyncs.has(playerId)) cancelRequests.add(playerId);
}
/** Espera hasta que no haya sincronización activa del jugador (o venza el plazo). */
export async function waitRiotSyncIdle(playerId: string, maxMs = 15_000): Promise<boolean> {
  const t0 = Date.now();
  while (activeRiotSyncs.has(playerId) && Date.now() - t0 < maxMs) await new Promise((r) => setTimeout(r, 150));
  return !activeRiotSyncs.has(playerId);
}

// Espera interrumpible: si se pide cancelar mientras se aguarda la ventana de Riot, no hay que esperar los 65 s completos.
const makeSleep = (playerId: string) => async (ms: number) => {
  const end = Date.now() + ms;
  while (Date.now() < end && !cancelRequests.has(playerId)) await new Promise<void>((r) => setTimeout(r, Math.min(500, Math.max(0, end - Date.now()))));
};
const isTransient = (e: unknown) =>
  /\b50[0-4]\b|timeout|timed out|tiempo|network|failed to fetch|fetch failed|FUNCTION_INVOCATION|ECONNRESET|upstream/i.test(String((e as Error)?.message || e));
const isRateLimit = (e: unknown) => /429|límite|limite|rate/i.test(String((e as Error)?.message || e));

export async function syncRiotUntilComplete(
  initial: RosterPlayer,
  opts: SyncLoopOptions
): Promise<{ player: RosterPlayer; rounds: number; completed: boolean; stoppedReason: string | null }> {
  activeRiotSyncs.add(initial.id);
  cancelRequests.delete(initial.id);
  try {
    return await runLoop(initial, { ...opts, shouldCancel: () => cancelRequests.has(initial.id) || Boolean(opts.shouldCancel?.()), sleep: opts.sleep ?? makeSleep(initial.id) });
  } finally {
    activeRiotSyncs.delete(initial.id);
    cancelRequests.delete(initial.id);
    riotWaitUntil.delete(initial.id);
  }
}

async function runLoop(
  initial: RosterPlayer,
  opts: SyncLoopOptions
): Promise<{ player: RosterPlayer; rounds: number; completed: boolean; stoppedReason: string | null }> {
  const rawSleep = opts.sleep ?? makeSleep(initial.id);
  // Toda espera larga queda registrada para mostrar la cuenta regresiva; al terminar se limpia.
  const sleep = async (ms: number) => {
    if (ms >= 1500) riotWaitUntil.set(initial.id, Date.now() + ms);
    try {
      await rawSleep(ms);
    } finally {
      riotWaitUntil.delete(initial.id);
    }
  };
  const maxRounds = opts.maxRounds ?? 60;
  let player = initial;
  let rounds = 0;
  let retries = 0;
  let emptyRetries = 0;
  let transientRetries = 0;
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
        forceRefresh: opts.forceRefresh ?? true,
      });
      player = mergeRiotSyncIntoPlayer(player, result);
      rounds++;
      retries = 0;
      transientRetries = 0;
      const backlog = result.backlogRemaining || 0;
      opts.onProgress?.({ round: rounds, player, backlogRemaining: backlog });
      const gotNew = (result.newMatches?.length || 0) + (result.ignoredMatchIds?.length || 0) > 0;
      if (backlog <= 0 && !result.moreHistoryPossible) return { player, rounds, completed: true, stoppedReason };
      if (gotNew) emptyRetries = 0;
      if (!gotNew && (result.matchesFailed || 0) > 0 && emptyRetries < 6) {
        // Hubo partidas que no se pudieron descargar (típicamente límite de Riot): es transitorio, se espera y se reintenta.
        emptyRetries++;
        const wait = opts.rateLimitWaitMs ?? 65_000;
        opts.onProgress?.({ round: rounds, player, backlogRemaining: backlog, waitingMs: wait });
        await sleep(wait);
        continue;
      }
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
      if (isTransient(err) && transientRetries < 4) {
        // Corte puntual (timeout de la función, red, 5xx): se reintenta con espera creciente antes de rendirse.
        transientRetries++;
        const wait = 2000 * transientRetries;
        opts.onProgress?.({ round: rounds, player, backlogRemaining: player.riotAccount?.backlogRemaining ?? 0, waitingMs: wait });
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
