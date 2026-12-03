/**
 * Sincronización automática de Riot: al abrir Team Prep, los jugadores con cuenta vinculada se completan solos
 * (historial por rondas + maestría), sin tener que apretar "Sync". Un jugador a la vez; reintenta tras fallos.
 */
import { useEffect, useRef, useState } from 'react';
import { RiotRegion, RosterPlayer, TeamPrepWorkspaceState } from './types';
import { syncRiotUntilComplete, activeRiotSyncs, requestCancelRiotSync } from './riotSyncLoop';
import { carrySyncOnto } from './storage';
import { syncRiotPlayer } from '../services/riotClient';

export const AUTO_SYNC_STALE_MS = 12 * 60 * 60 * 1000;
const RETRY_AFTER_FAILURE_MS = 5 * 60 * 1000;
/** Con historial pendiente se reintenta apenas se renueva la ventana de Riot (~2 min), no a los 5 min. */
const RETRY_WITH_BACKLOG_MS = 75 * 1000;
const TICK_MS = 20 * 1000;

export function playerNeedsRiotSync(p: RosterPlayer, nowMs: number): boolean {
  const acc = p.riotAccount;
  if (!acc?.puuid || !acc.gameName || !acc.tagLine) return false;
  if (activeRiotSyncs.has(p.id)) return false;
  if (!acc.lastSyncedAt) return true;
  if ((acc.backlogRemaining ?? 0) > 0 || acc.moreHistoryPossible) return true;
  const last = Date.parse(acc.lastSyncedAt);
  return !Number.isFinite(last) || nowMs - last > AUTO_SYNC_STALE_MS;
}

export function useAutoRiotSync(
  workspace: TeamPrepWorkspaceState,
  onUpdateWorkspace: (u: (prev: TeamPrepWorkspaceState) => TeamPrepWorkspaceState) => void,
  enabled: boolean
) {
  const busy = useRef(false);
  const mountedRef = useRef(true);
  const currentPlayerRef = useRef<string | null>(null);
  const attempted = useRef(new Map<string, number>());

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      // Al salir de Team Prep no se sigue gastando cuota de Riot en una sincronización cuyo resultado ya no se aplica.
      if (currentPlayerRef.current) requestCancelRiotSync(currentPlayerRef.current);
    };
  }, []);

  useEffect(() => {
    attempted.current.clear();
  }, [workspace.activeOwnTeamId]);

  // Reloj liviano: reevalúa periódicamente aunque el workspace no cambie (si no, tras el límite de Riot nada vuelve a disparar el efecto).
  const [tick, setTick] = useState(0);
  useEffect(() => {
    if (!enabled) return;
    const id = setInterval(() => setTick((n) => n + 1), TICK_MS);
    return () => clearInterval(id);
  }, [enabled]);

  useEffect(() => {
    if (!enabled || busy.current) return;
    const now = Date.now();
    let target: { teamId: string; player: RosterPlayer; region: RiotRegion } | null = null;
    // El equipo propio primero.
    const teams = [...workspace.teams].sort((a, b) => (a.id === workspace.activeOwnTeamId ? -1 : b.id === workspace.activeOwnTeamId ? 1 : 0));
    outer: for (const t of teams) {
      for (const p of t.roster) {
        const lastTry = attempted.current.get(p.id);
        const pending = (p.riotAccount?.backlogRemaining ?? 0) > 0 || Boolean(p.riotAccount?.moreHistoryPossible);
        if (lastTry && now - lastTry < (pending ? RETRY_WITH_BACKLOG_MS : RETRY_AFTER_FAILURE_MS)) continue;
        if (playerNeedsRiotSync(p, now)) {
          target = { teamId: t.id, player: p, region: p.riotAccount?.region || t.region };
          break outer;
        }
      }
    }
    if (!target) return;

    const { teamId, player, region } = target;
    busy.current = true;
    currentPlayerRef.current = player.id;
    attempted.current.set(player.id, now);
    const apply = (merged: RosterPlayer, note?: string) => {
      if (!mountedRef.current) return;
      onUpdateWorkspace((prev) => ({
        ...prev,
        teams: prev.teams.map((t) =>
          t.id === teamId
            ? {
                ...t,
                roster: t.roster.map((p) =>
                  p.id === player.id
                    ? carrySyncOnto(p, { ...merged, riotAccount: merged.riotAccount ? { ...merged.riotAccount, ...(note !== undefined ? { syncNote: note } : {}) } : null })
                    : p
                ),
              }
            : t
        ),
      }));
    };

    (async () => {
      try {
        const loop = await syncRiotUntilComplete(player, {
          gameName: player.riotAccount!.gameName,
          tagLine: player.riotAccount!.tagLine,
          region,
          sync: (params) => syncRiotPlayer(params),
          onProgress: ({ player: merged, backlogRemaining, waitingMs }) =>
            apply(
              { ...merged, riotAccount: merged.riotAccount ? { ...merged.riotAccount, syncState: 'SYNCING' } : null },
              waitingMs
                ? `Límite de Riot: esperando ${Math.round(waitingMs / 1000)}s…`
                : `Sincronización automática… ${backlogRemaining} partidas pendientes`
            ),
        });
        apply(loop.player, loop.stoppedReason || (loop.completed ? 'Historial completo (sincronización automática).' : undefined));
        if (loop.completed) attempted.current.delete(player.id);
        else attempted.current.set(player.id, Date.now());
      } catch (e: unknown) {
        if (!mountedRef.current) return;
        const syncErrMsg = e instanceof Error && e.message ? e.message : 'Error de sincronización automática.';
        onUpdateWorkspace((prev) => ({
          ...prev,
          teams: prev.teams.map((t) =>
            t.id === teamId
              ? {
                  ...t,
                  roster: t.roster.map((p) =>
                    p.id === player.id && p.riotAccount
                      ? { ...p, riotAccount: { ...p.riotAccount, syncState: 'ERROR', syncError: syncErrMsg } }
                      : p
                  ),
                }
              : t
          ),
        }));
      } finally {
        busy.current = false;
        currentPlayerRef.current = null;
      }
    })();
  }, [workspace, enabled, onUpdateWorkspace, tick]);
}
