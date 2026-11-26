/**
 * Sincronización automática de Riot: al abrir Team Prep, los jugadores con cuenta vinculada se completan solos
 * (historial por rondas + maestría), sin tener que apretar "Sync". Un jugador a la vez; reintenta tras fallos.
 */
import { useEffect, useRef } from 'react';
import { RosterPlayer, TeamPrepWorkspaceState } from './types';
import { syncRiotUntilComplete } from './riotSyncLoop';
import { syncRiotPlayer } from '../services/riotClient';

export const AUTO_SYNC_STALE_MS = 12 * 60 * 60 * 1000;
const RETRY_AFTER_FAILURE_MS = 5 * 60 * 1000;

export function playerNeedsRiotSync(p: RosterPlayer, nowMs: number): boolean {
  const acc = p.riotAccount;
  if (!acc?.puuid || !acc.gameName || !acc.tagLine) return false;
  if (acc.syncState === 'SYNCING') return false;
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
  const attempted = useRef(new Map<string, number>());

  useEffect(() => {
    if (!enabled || busy.current) return;
    const now = Date.now();
    let target: { teamId: string; player: RosterPlayer; region: any } | null = null;
    // El equipo propio primero.
    const teams = [...workspace.teams].sort((a, b) => (a.id === workspace.activeOwnTeamId ? -1 : b.id === workspace.activeOwnTeamId ? 1 : 0));
    outer: for (const t of teams) {
      for (const p of t.roster) {
        const lastTry = attempted.current.get(p.id);
        if (lastTry && now - lastTry < RETRY_AFTER_FAILURE_MS) continue;
        if (playerNeedsRiotSync(p, now)) {
          target = { teamId: t.id, player: p, region: p.riotAccount?.region || t.region };
          break outer;
        }
      }
    }
    if (!target) return;

    const { teamId, player, region } = target;
    busy.current = true;
    attempted.current.set(player.id, now);
    const apply = (merged: RosterPlayer, note?: string) =>
      onUpdateWorkspace((prev) => ({
        ...prev,
        teams: prev.teams.map((t) =>
          t.id === teamId
            ? {
                ...t,
                roster: t.roster.map((p) =>
                  p.id === player.id
                    ? { ...merged, riotAccount: merged.riotAccount ? { ...merged.riotAccount, ...(note !== undefined ? { syncNote: note } : {}) } : null }
                    : p
                ),
              }
            : t
        ),
      }));

    (async () => {
      try {
        const loop = await syncRiotUntilComplete(player, {
          gameName: player.riotAccount!.gameName,
          tagLine: player.riotAccount!.tagLine,
          region,
          sync: (params) => syncRiotPlayer(params as any),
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
      } catch (e: any) {
        onUpdateWorkspace((prev) => ({
          ...prev,
          teams: prev.teams.map((t) =>
            t.id === teamId
              ? {
                  ...t,
                  roster: t.roster.map((p) =>
                    p.id === player.id && p.riotAccount
                      ? { ...p, riotAccount: { ...p.riotAccount, syncState: 'ERROR', syncError: e?.message || 'Error de sincronización automática.' } }
                      : p
                  ),
                }
              : t
          ),
        }));
      } finally {
        busy.current = false;
      }
    })();
  }, [workspace, enabled, onUpdateWorkspace]);
}
