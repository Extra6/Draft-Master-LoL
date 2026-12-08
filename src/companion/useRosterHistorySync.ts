import { useEffect, useRef, useState } from 'react';
import { loadTeamPrepWorkspace } from '../teamPrep/storage';
import { fetchIntegrationCapabilities, fetchMatchAnalysis, fetchRecentMatchIds } from '../services/riotClient';
import { loadHistory, recordEntries } from './historyStore';
import { loadFailed, rosterTargets, runRosterSync, saveFailed, seedFromMatchLog } from './rosterHistorySync';

export const ROSTER_SYNC_INTERVAL_MS = 3 * 60 * 1000;

export interface RosterSyncStatus { state: 'idle' | 'running' | 'unconfigured' | 'no-roster'; lastRunAt: number | null; tracked: number; pending: number; errors: string[] }

/**
 * Mantiene el historial al día mientras la app esté abierta: siembra con lo ya descargado por Team Prep y,
 * cada pocos minutos, baja y analiza las partidas nuevas de los jugadores del roster. `onChange` avisa cuando hay cambios.
 */
export function useRosterHistorySync(enabled: boolean, onChange?: () => void): RosterSyncStatus & { runNow: () => void } {
  const [status, setStatus] = useState<RosterSyncStatus>({ state: 'idle', lastRunAt: null, tracked: 0, pending: 0, errors: [] });
  const busy = useRef(false);
  const runner = useRef<() => void>(() => {});
  const cb = useRef(onChange); cb.current = onChange;
  useEffect(() => {
    if (!enabled) return;
    let alive = true;
    const run = async () => {
      if (busy.current) return;
      busy.current = true;
      try {
        const ws = loadTeamPrepWorkspace();
        const targets = rosterTargets(ws);
        if (targets.length === 0) { if (alive) setStatus({ state: 'no-roster', lastRunAt: Date.now(), tracked: 0, pending: 0, errors: [] }); return; }
        const seeded = seedFromMatchLog(ws);
        if (seeded.length) { recordEntries(seeded); cb.current?.(); }
        let configured = true;
        try { configured = (await fetchIntegrationCapabilities()).riotApiConfigured; } catch { configured = false; }
        if (!configured) { if (alive) setStatus({ state: 'unconfigured', lastRunAt: Date.now(), tracked: targets.length, pending: 0, errors: [] }); return; }
        if (alive) setStatus((s) => ({ ...s, state: 'running', tracked: targets.length }));
        const res = await runRosterSync({
          targets, history: loadHistory(), failed: loadFailed(),
          fetchIds: fetchRecentMatchIds, fetchMatch: (id, puuid, region) => fetchMatchAnalysis(id, puuid, region),
        });
        saveFailed(res.failed);
        if (res.entries.length) { recordEntries(res.entries); cb.current?.(); }
        if (alive) setStatus({ state: 'idle', lastRunAt: Date.now(), tracked: targets.length, pending: res.pending, errors: res.errors.slice(0, 3) });
      } catch (e) {
        if (alive) setStatus((s) => ({ ...s, state: 'idle', errors: [e instanceof Error ? e.message : 'error'] }));
      } finally { busy.current = false; }
    };
    runner.current = () => { void run(); };
    void run();
    const id = setInterval(run, ROSTER_SYNC_INTERVAL_MS);
    return () => { alive = false; clearInterval(id); };
  }, [enabled]);
  return { ...status, runNow: () => runner.current() };
}
