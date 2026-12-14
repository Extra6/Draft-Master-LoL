/**
 * Sincroniza los equipos compartidos del workspace con el servidor:
 * - cada ~15 s (y al volver a la ventana) trae la revisión nueva si la hay;
 * - tras editar, sube los cambios (con control de revisión) si el rol lo permite.
 * Ante conflicto gana la versión del servidor y se avisa.
 */
import { useCallback, useEffect, useRef, useState } from 'react';
import { teamsApi } from '../services/teamsClient';
import { applySharedPack, buildSharedPack, sharedLocalId, unlinkSharedTeam } from './sharedTeamSync';
import type { TeamPrepWorkspaceState, TeamRole } from './types';

const POLL_MS = 15_000;
const PUSH_DEBOUNCE_MS = 1_500;
const CAN_WRITE: TeamRole[] = ['Owner', 'Coach', 'Assistant Coach', 'Analyst', 'Manager'];

export interface SharedSyncStatus { state: 'idle' | 'syncing' | 'error' | 'conflict'; message?: string }

export function useSharedTeamSync(
  workspace: TeamPrepWorkspaceState,
  update: (fn: (prev: TeamPrepWorkspaceState) => TeamPrepWorkspaceState) => void,
  enabled: boolean
): { status: SharedSyncStatus; syncNow: () => void } {
  const [status, setStatus] = useState<SharedSyncStatus>({ state: 'idle' });
  const wsRef = useRef(workspace);
  wsRef.current = workspace;
  /** JSON del último paquete que coincide con el servidor, por equipo compartido. */
  const synced = useRef<Map<string, string>>(new Map());
  const busy = useRef(false);

  const sharedIds = workspace.teams.filter((t) => t.sharedTeamId).map((t) => t.sharedTeamId as string).join(',');

  const pull = useCallback(async (sid: string) => {
    const remote = await teamsApi.getData(sid);
    const detailRole = wsRef.current.teams.find((t) => t.sharedTeamId === sid)?.sharedRole ?? 'View Only';
    let role = detailRole;
    try { role = (await teamsApi.get(sid)).myRole; } catch { /* mantiene el rol */ }
    const meta = { name: remote.name, tag: remote.tag, region: remote.region, revision: remote.revision, role };
    const next = applySharedPack(wsRef.current, sid, meta, remote.data);
    const pack = buildSharedPack(next, sharedLocalId(sid));
    synced.current.set(sid, JSON.stringify(pack));
    update((prev) => applySharedPack(prev, sid, meta, remote.data));
  }, [update]);

  const cycle = useCallback(async () => {
    if (!enabled || busy.current) return;
    busy.current = true;
    try {
      const teams = wsRef.current.teams.filter((t) => t.sharedTeamId);
      if (teams.length === 0) return;
      setStatus((s) => (s.state === 'error' ? { state: 'syncing' } : s));
      for (const t of teams) {
        const sid = t.sharedTeamId as string;
        const localId = sharedLocalId(sid);
        const pack = buildSharedPack(wsRef.current, localId);
        if (!pack) continue;
        const json = JSON.stringify(pack);
        const known = synced.current.get(sid);
        const dirty = known !== undefined && known !== json;
        if (known === undefined) {
          // Primera vez en esta sesión: si el servidor tiene algo más nuevo, traerlo; si no, no subir nada.
          await pull(sid);
          continue;
        }
        if (dirty && CAN_WRITE.includes(t.sharedRole ?? 'View Only')) {
          try {
            const r = await teamsApi.putData(sid, { expectedRevision: t.sharedRevision ?? 0, data: pack, name: pack.team.name, tag: pack.team.tag });
            synced.current.set(sid, json);
            update((prev) => ({ ...prev, teams: prev.teams.map((x) => (x.sharedTeamId === sid ? { ...x, sharedRevision: r.revision } : x)) }));
          } catch (e) {
            const code = (e as { code?: string }).code;
            if (code === 'TEAM_REVISION_CONFLICT') { await pull(sid); setStatus({ state: 'conflict', message: 'Otro miembro modificó el equipo: se aplicaron sus cambios.' }); continue; }
            throw e;
          }
        } else if (dirty && t.sharedRole === 'Player') {
          // Un Player solo puede subir el pool de la ficha que reclamó.
          const det = await teamsApi.get(sid);
          const meId = det.members.find((m) => m.isMe)?.userId;
          const slotId = meId ? pack.team.memberClaims?.[meId] : undefined;
          const slotOf = (raw: string | undefined) => { try { return JSON.stringify((JSON.parse(raw ?? '{}') as { team?: { roster?: { id: string; pool: unknown }[] } }).team?.roster?.find((p) => p.id === slotId)?.pool ?? null); } catch { return null; } };
          if (slotId && slotOf(known) !== slotOf(json)) {
            const mine = pack.team.roster.find((p) => p.id === slotId);
            try { await teamsApi.putMyPool(sid, slotId, mine?.pool ?? []); } catch (e) { if ((e as { code?: string }).code !== 'TEAM_REVISION_CONFLICT') throw e; }
          }
          await pull(sid);
        } else {
          const remote = await teamsApi.getData(sid);
          if (remote.revision !== (t.sharedRevision ?? 0)) { await pull(sid); }
        }
      }
      setStatus((s) => (s.state === 'conflict' ? s : { state: 'idle' }));
    } catch (e) {
      const code = (e as { code?: string }).code;
      if (code === 'TEAM_NOT_FOUND') {
        // Te sacaron del equipo o lo eliminaron: queda una copia local.
        for (const t of wsRef.current.teams.filter((x) => x.sharedTeamId)) {
          try { await teamsApi.get(t.sharedTeamId as string); } catch (err) {
            if ((err as { code?: string }).code === 'TEAM_NOT_FOUND') update((prev) => unlinkSharedTeam(prev, t.sharedTeamId as string));
          }
        }
        setStatus({ state: 'conflict', message: 'Ya no sos miembro de un equipo compartido: quedó una copia local.' });
      } else if ((e as { status?: number }).status === 401) {
        setStatus({ state: 'idle' });
      } else {
        setStatus({ state: 'error', message: (e as Error).message });
      }
    } finally { busy.current = false; }
  }, [enabled, pull, update]);

  // Subida con debounce al editar
  useEffect(() => {
    if (!enabled || !sharedIds) return;
    const h = setTimeout(() => { void cycle(); }, PUSH_DEBOUNCE_MS);
    return () => clearTimeout(h);
  }, [workspace, enabled, sharedIds, cycle]);

  // Sondeo periódico y al volver a la ventana
  useEffect(() => {
    if (!enabled || !sharedIds) return;
    const id = setInterval(() => { void cycle(); }, POLL_MS);
    const onFocus = () => { void cycle(); };
    window.addEventListener('focus', onFocus);
    return () => { clearInterval(id); window.removeEventListener('focus', onFocus); };
  }, [enabled, sharedIds, cycle]);

  return { status, syncNow: () => { void cycle(); } };
}

/** Cantidad de invitaciones a equipos compartidos pendientes (se refresca cada minuto y al volver a la ventana). */
export function usePendingTeamInvites(enabled: boolean): number {
  const [n, setN] = useState(0);
  useEffect(() => {
    if (!enabled) { setN(0); return; }
    let live = true;
    const load = () => { teamsApi.list().then((r) => { if (live) setN(r.invites.length); }).catch(() => { /* sin sesión o sin servidor */ }); };
    load();
    const id = setInterval(load, 60_000);
    window.addEventListener('focus', load);
    return () => { live = false; clearInterval(id); window.removeEventListener('focus', load); };
  }, [enabled]);
  return n;
}
