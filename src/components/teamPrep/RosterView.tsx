/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * Roster Management:
 *  - 5 posiciones (TOP, JUNGLE, MID, ADC, SUPPORT) + suplentes
 *  - Soporte para equipo propio y equipos rivales
 *  - Riot ID + región + resolución oficial a PUUID y sincronización de Ranked/Pools
 *  - Distinción explícita entre resolución pública (LINKED) y verificación de propiedad
 *  - Sección separada de Coaching & Staff
 */

import React, { useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Link2,
  Loader2,
  Plus,
  RefreshCw,
  ShieldCheck,
  Trash2,
  Unlink,
  Users,
} from 'lucide-react';
import { Champion, Role } from '../../types';
import { opggRegionSlug } from '../../teamPrep/opggLinks';
import { launchOAuthPopup } from '../../services/authClient';
import { resolveRiotAccount, syncRiotPlayer } from '../../services/riotClient';
import { syncRiotUntilComplete } from '../../teamPrep/riotSyncLoop';
import { buildSyncKnowledge, QUEUE_GROUPS, QUEUE_GROUP_LABEL, summarizeLogByQueue } from '../../teamPrep/riotLog';
import { STAFF_ROLES } from '../../teamPrep/permissions';
import {
  RIOT_REGIONS,
  carrySyncOnto,
  ROLES_ORDER,
  applyRiotResolveToPlayer,
  createId,
  mergeRiotSyncIntoPlayer,
} from '../../teamPrep/storage';
import {
  IntegrationCapabilities,
  RiotLinkStatus,
  RiotRankedEntry,
  RiotRegion,
  RosterPlayer,
  TeamPrepWorkspaceState,
  TeamProfile,
} from '../../teamPrep/types';
import { regionLabel } from '../../teamPrep/riotRegions';

interface RosterViewProps {
  workspace: TeamPrepWorkspaceState;
  capabilities: IntegrationCapabilities;
  onUpdateWorkspace: (updater: (prev: TeamPrepWorkspaceState) => TeamPrepWorkspaceState) => void;
  onOpenPoolsForPlayer: (teamId: string, playerId: string) => void;
  champions?: Champion[];
}

const RIOT_STATUS_LABELS: Record<RiotLinkStatus, { label: string; cls: string }> = {
  UNLINKED: { label: 'Sin vincular', cls: 'text-lo-silver' },
  REGISTERED: { label: 'Identificada (sin resolver PUUID)', cls: 'text-amber-300' },
  LINKED: { label: 'Vinculada (consulta pública · sin verificar propiedad)', cls: 'text-cyan-300' },
  CLAIMED: { label: 'Reclamada en equipo', cls: 'text-emerald-300' },
};

function formatRankedBadge(entry: RiotRankedEntry | null | undefined, label: string): string | null {
  if (!entry) return null;
  const total = entry.wins + entry.losses;
  const wr = total > 0 ? Math.round((entry.wins / total) * 100) : null;
  return `${label}: ${entry.tier} ${entry.rank} (${entry.leaguePoints} LP${wr !== null ? ` · ${wr}%` : ''})`;
}

export default function RosterView({
  workspace,
  capabilities,
  onUpdateWorkspace,
  onOpenPoolsForPlayer,
  champions = [],
}: RosterViewProps) {
  const [selectedTeamId, setSelectedTeamId] = useState<string>(
    workspace.activeOwnTeamId || workspace.teams[0]?.id || ''
  );

  const [subName, setSubName] = useState('');
  const [subRole, setSubRole] = useState<Role>('MID');

  const [staffName, setStaffName] = useState('');
  const [staffRole, setStaffRole] = useState<(typeof STAFF_ROLES)[number]>('Coach');
  const [staffHandle, setStaffHandle] = useState('');

  const [riotDraftInputs, setRiotDraftInputs] = useState<Record<string, string>>({});
  const [busyByPlayer, setBusyByPlayer] = useState<Record<string, 'LINKING' | 'SYNCING' | 'RSO'>>({});
  const [rsoFeedback, setRsoFeedback] = useState<{ playerId: string; error?: string } | null>(null);

  const team: TeamProfile | undefined =
    workspace.teams.find((t) => t.id === selectedTeamId) || workspace.teams[0];

  const updateTeamById = (teamId: string, fn: (t: TeamProfile) => TeamProfile) => {
    onUpdateWorkspace((prev) => ({
      ...prev,
      teams: prev.teams.map((t) =>
        t.id === teamId ? { ...fn(t), updatedAt: new Date().toISOString() } : t
      ),
    }));
  };

  const updatePlayerById = (
    teamId: string,
    playerId: string,
    fn: (p: RosterPlayer) => RosterPlayer
  ) => {
    updateTeamById(teamId, (t) => ({
      ...t,
      roster: t.roster.map((p) => (p.id === playerId ? fn(p) : p)),
    }));
  };

  const updateTeam = (fn: (t: TeamProfile) => TeamProfile) => {
    if (!team) return;
    updateTeamById(team.id, fn);
  };

  const updatePlayer = (playerId: string, fn: (p: RosterPlayer) => RosterPlayer) => {
    if (!team) return;
    updatePlayerById(team.id, playerId, fn);
  };

  const getPlayerRiotInputValue = (player: RosterPlayer): string => {
    if (player.id in riotDraftInputs) return riotDraftInputs[player.id];
    if (!player.riotAccount?.gameName) return '';
    return player.riotAccount.tagLine
      ? `${player.riotAccount.gameName}#${player.riotAccount.tagLine}`
      : player.riotAccount.gameName;
  };

  const parseRiotInput = (raw: string): { gameName: string; tagLine: string } | null => {
    const idx = raw.lastIndexOf('#');
    if (idx <= 0 || idx >= raw.length - 1) return null;
    const gameName = raw.slice(0, idx).trim();
    const tagLine = raw.slice(idx + 1).trim();
    if (!gameName || !tagLine) return null;
    return { gameName, tagLine };
  };

  const handleResolvePlayerRiot = async (player: RosterPlayer) => {
    if (!team || busyByPlayer[player.id]) return;
    const raw = getPlayerRiotInputValue(player);
    const parsed = parseRiotInput(raw);
    const region = player.riotAccount?.region || team.region;
    const savedRiotId = player.riotAccount?.gameName
      ? player.riotAccount.tagLine
        ? `${player.riotAccount.gameName}#${player.riotAccount.tagLine}`
        : player.riotAccount.gameName
      : '';
    const hasDraftEdit = player.id in riotDraftInputs;
    const draftChanged = hasDraftEdit && raw.trim().toLowerCase() !== savedRiotId.trim().toLowerCase();

    if ((hasDraftEdit && !parsed) || (!parsed && !player.riotAccount?.puuid)) {
      updatePlayerById(team.id, player.id, (p) => ({
        ...p,
        riotAccount: {
          gameName: p.riotAccount?.gameName || '',
          tagLine: p.riotAccount?.tagLine || '',
          region,
          status: p.riotAccount?.status || 'REGISTERED',
          ...(p.riotAccount || {}),
          syncState: 'ERROR',
          syncError: 'Ingresá un Riot ID completo en formato GameName#TAG.',
        },
      }));
      return;
    }

    setBusyByPlayer((prev) => ({ ...prev, [player.id]: 'LINKING' }));
    updatePlayerById(team.id, player.id, (p) => ({
      ...p,
      riotAccount: p.riotAccount
        ? { ...p.riotAccount, syncState: 'SYNCING', syncError: null }
        : {
            gameName: parsed?.gameName || '',
            tagLine: parsed?.tagLine || '',
            region,
            status: 'REGISTERED',
            syncState: 'SYNCING',
            syncError: null,
          },
    }));

    try {
      let effectivePlayer = player;
      if (draftChanged && parsed && player.riotAccount?.puuid) {
        const resolved = await resolveRiotAccount({
          gameName: parsed.gameName,
          tagLine: parsed.tagLine,
          region,
        });
        effectivePlayer = applyRiotResolveToPlayer(player, resolved);
        updatePlayerById(team.id, player.id, () => ({
          ...effectivePlayer,
          riotAccount: effectivePlayer.riotAccount
            ? { ...effectivePlayer.riotAccount, syncState: 'SYNCING', syncError: null }
            : null,
        }));
      }

      const loop = await syncRiotUntilComplete(effectivePlayer, {
        gameName: parsed?.gameName,
        tagLine: parsed?.tagLine,
        region,
        sync: (params) => syncRiotPlayer(params),
        onProgress: ({ player: merged, backlogRemaining, waitingMs }) => {
          updatePlayerById(team.id, player.id, (cur) => carrySyncOnto(cur, {
            ...merged,
            riotAccount: merged.riotAccount
              ? {
                  ...merged.riotAccount,
                  syncState: 'SYNCING',
                  syncNote: waitingMs
                    ? `Límite de Riot alcanzado: esperando ${Math.round(waitingMs / 1000)}s para continuar…`
                    : `Descargando historial… ${backlogRemaining} partidas pendientes`,
                }
              : null,
          }));
        },
      });
      setRiotDraftInputs((prev) => {
        const next = { ...prev };
        delete next[player.id];
        return next;
      });
      updatePlayerById(team.id, player.id, (cur) => carrySyncOnto(cur, {
        ...loop.player,
        riotAccount: loop.player.riotAccount
          ? {
              ...loop.player.riotAccount,
              syncNote: loop.stoppedReason || (loop.completed ? 'Historial completo.' : loop.player.riotAccount.syncNote),
            }
          : null,
      }));
    } catch (syncErr: unknown) {
      const status =
        syncErr && typeof syncErr === 'object' && 'status' in syncErr && typeof (syncErr as { status: unknown }).status === 'number'
          ? (syncErr as { status: number }).status
          : 0;
      const shouldFallbackResolveOnly = status === 429 || status >= 500 || status === 0;
      if (shouldFallbackResolveOnly && status !== 503 && parsed) {
        try {
          const resolved = await resolveRiotAccount({
            gameName: parsed?.gameName,
            tagLine: parsed?.tagLine,
            puuid: parsed ? undefined : player.riotAccount?.puuid || undefined,
            region,
          });
          setRiotDraftInputs((prev) => {
            const next = { ...prev };
            delete next[player.id];
            return next;
          });
          updatePlayerById(team.id, player.id, (p) => {
            const base = applyRiotResolveToPlayer(p, resolved);
            return {
              ...base,
              riotAccount: base.riotAccount
                ? {
                    ...base.riotAccount,
                    syncState: 'ERROR',
                    syncError:
                      'Cuenta vinculada, pero falló la carga de partidas/maestrías. Reintentá con Sync.',
                  }
                : null,
            };
          });
          return;
        } catch {
          // continue to standard error handler
        }
      }
      const msg = syncErr instanceof Error && syncErr.message ? syncErr.message : 'No se pudo vincular el Riot ID.';
      updatePlayerById(team.id, player.id, (p) => ({
        ...p,
        riotAccount: p.riotAccount
          ? { ...p.riotAccount, syncState: 'ERROR', syncError: msg }
          : null,
      }));
    } finally {
      setBusyByPlayer((prev) => {
        const next = { ...prev };
        delete next[player.id];
        return next;
      });
    }
  };

  const handleSyncPlayerRiot = async (player: RosterPlayer) => {
    if (!team || busyByPlayer[player.id]) return;
    const raw = getPlayerRiotInputValue(player);
    const parsed = parseRiotInput(raw);
    const region = player.riotAccount?.region || team.region;
    const savedRiotId = player.riotAccount?.gameName
      ? player.riotAccount.tagLine
        ? `${player.riotAccount.gameName}#${player.riotAccount.tagLine}`
        : player.riotAccount.gameName
      : '';
    const hasDraftEdit = player.id in riotDraftInputs;
    const draftChanged = hasDraftEdit && raw.trim().toLowerCase() !== savedRiotId.trim().toLowerCase();

    if ((hasDraftEdit && !parsed) || (!parsed && !player.riotAccount?.puuid)) {
      updatePlayerById(team.id, player.id, (p) => ({
        ...p,
        riotAccount: {
          gameName: p.riotAccount?.gameName || '',
          tagLine: p.riotAccount?.tagLine || '',
          region,
          status: p.riotAccount?.status || 'REGISTERED',
          ...(p.riotAccount || {}),
          syncState: 'ERROR',
          syncError: 'Ingresá GameName#TAG antes de sincronizar.',
        },
      }));
      return;
    }

    setBusyByPlayer((prev) => ({ ...prev, [player.id]: 'SYNCING' }));
    updatePlayerById(team.id, player.id, (p) => ({
      ...p,
      riotAccount: p.riotAccount
        ? { ...p.riotAccount, syncState: 'SYNCING', syncError: null }
        : {
            gameName: parsed?.gameName || '',
            tagLine: parsed?.tagLine || '',
            region,
            status: 'REGISTERED',
            syncState: 'SYNCING',
            syncError: null,
          },
    }));

    try {
      let effectivePlayer = player;
      if (draftChanged && parsed && player.riotAccount?.puuid) {
        const resolved = await resolveRiotAccount({
          gameName: parsed.gameName,
          tagLine: parsed.tagLine,
          region,
        });
        effectivePlayer = applyRiotResolveToPlayer(player, resolved);
        updatePlayerById(team.id, player.id, () => ({
          ...effectivePlayer,
          riotAccount: effectivePlayer.riotAccount
            ? { ...effectivePlayer.riotAccount, syncState: 'SYNCING', syncError: null }
            : null,
        }));
      }

      const loop = await syncRiotUntilComplete(effectivePlayer, {
        gameName: parsed?.gameName,
        tagLine: parsed?.tagLine,
        region,
        sync: (params) => syncRiotPlayer(params),
        onProgress: ({ player: merged, backlogRemaining, waitingMs }) => {
          updatePlayerById(team.id, player.id, (cur) => carrySyncOnto(cur, {
            ...merged,
            riotAccount: merged.riotAccount
              ? {
                  ...merged.riotAccount,
                  syncState: 'SYNCING',
                  syncNote: waitingMs
                    ? `Límite de Riot alcanzado: esperando ${Math.round(waitingMs / 1000)}s para continuar…`
                    : `Descargando historial… ${backlogRemaining} partidas pendientes`,
                }
              : null,
          }));
        },
      });
      setRiotDraftInputs((prev) => {
        const next = { ...prev };
        delete next[player.id];
        return next;
      });
      updatePlayerById(team.id, player.id, (cur) => carrySyncOnto(cur, {
        ...loop.player,
        riotAccount: loop.player.riotAccount
          ? {
              ...loop.player.riotAccount,
              syncNote: loop.stoppedReason || (loop.completed ? 'Historial completo.' : loop.player.riotAccount.syncNote),
            }
          : null,
      }));
    } catch (err: unknown) {
      const msg = err instanceof Error && err.message ? err.message : 'Error al sincronizar datos desde Riot API.';
      updatePlayerById(team.id, player.id, (p) => ({
        ...p,
        riotAccount: p.riotAccount
          ? { ...p.riotAccount, syncState: 'ERROR', syncError: msg }
          : null,
      }));
    } finally {
      setBusyByPlayer((prev) => {
        const next = { ...prev };
        delete next[player.id];
        return next;
      });
    }
  };

  const handleVerifyRsoPopup = async (player: RosterPlayer) => {
    if (!team || !player.riotAccount?.region || busyByPlayer[player.id]) return;
    setRsoFeedback(null);
    setBusyByPlayer((prev) => ({ ...prev, [player.id]: 'RSO' }));
    try {
      const done = await launchOAuthPopup(
        `/api/auth/riot/start?region=${encodeURIComponent(player.riotAccount.region)}&returnTo=/`,
        'riot_rso'
      );
      if (done.ok && done.puuid) {
        updatePlayerById(team.id, player.id, (p) => {
          if (!p.riotAccount) return p;
          if (p.riotAccount.puuid && p.riotAccount.puuid !== done.puuid) {
            setRsoFeedback({
              playerId: player.id,
              error: 'La cuenta verificada por RSO no coincide con el PUUID vinculado a este jugador.',
            });
            return p;
          }
          return {
            ...p,
            riotAccount: {
              ...p.riotAccount,
              puuid: p.riotAccount.puuid || done.puuid!,
              ownershipVerified: true,
              status: 'CLAIMED',
            },
          };
        });
      }
    } catch (err: unknown) {
      setRsoFeedback({
        playerId: player.id,
        error: err instanceof Error && err.message ? err.message : 'No se pudo completar la verificación RSO.',
      });
    } finally {
      setBusyByPlayer((prev) => {
        const next = { ...prev };
        delete next[player.id];
        return next;
      });
    }
  };

  /** op.gg ya no se importa automáticamente (solo publica unos pocos campeones): se abre el perfil / multisearch. */
  const opggRegionOf = (pl: RosterPlayer) => opggRegionSlug(pl.riotAccount?.region || team?.region || 'LA2');
  const opggProfileUrlOf = (pl: RosterPlayer): string | null => {
    const parsed = parseRiotInput(getPlayerRiotInputValue(pl));
    const slug = opggRegionOf(pl);
    if (!parsed || !slug) return null;
    return `https://op.gg/es/lol/summoners/${slug}/${encodeURIComponent(parsed.gameName)}-${encodeURIComponent(parsed.tagLine)}`;
  };
  const opggTeamUrl = (): string | null => {
    if (!team) return null;
    const entries = team.roster
      .map((pl) => ({ pl, parsed: parseRiotInput(getPlayerRiotInputValue(pl)) }))
      .filter((x) => x.parsed);
    if (!entries.length) return null;
    const slug = opggRegionOf(entries[0].pl);
    if (!slug) return null;
    const q = entries.map((x) => encodeURIComponent(`${x.parsed!.gameName}#${x.parsed!.tagLine}`)).join('%2C%2C');
    return `https://op.gg/es/lol/multisearch/${slug}?summoners=${q}`;
  };

  const handleAddSub = (e: React.FormEvent) => {
    e.preventDefault();
    if (!team || !subName.trim()) return;
    updateTeam((t) => ({
      ...t,
      roster: [
        ...t.roster,
        {
          id: createId(`sub_${subRole.toLowerCase()}`),
          displayName: subName.trim(),
          position: subRole,
          isStarter: false,
          riotAccount: null,
          claimedByMemberId: null,
          pool: [],
          notes: '',
        },
      ],
    }));
    setSubName('');
  };

  const handleAddStaff = (e: React.FormEvent) => {
    e.preventDefault();
    if (!team || !staffName.trim()) return;
    updateTeam((t) => ({
      ...t,
      staff: [
        ...t.staff,
        {
          id: createId('staff'),
          displayName: staffName.trim(),
          role: staffRole,
          handleOrEmail: staffHandle.trim() || undefined,
        },
      ],
    }));
    setStaffName('');
    setStaffHandle('');
  };

  if (!team) {
    return (
      <div className="p-8 rounded-lg border border-lo-border bg-[#060f19] text-center text-xs text-lo-silver">
        No hay equipos creados todavía.
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Selector de equipo y estado real de Riot API */}
      <div className="flex flex-wrap items-center justify-between gap-3 p-3.5 rounded-lg border border-lo-border bg-[#060f19]">
        <div className="flex items-center gap-2 text-xs">
          <Users className="w-4 h-4 text-lo-gold" />
          <span className="font-semibold text-lo-beige">Equipo seleccionado:</span>
          <select
            value={team.id}
            onChange={(e) => setSelectedTeamId(e.target.value)}
            className="px-3 py-1.5 rounded bg-lo-deep border border-white/15 text-lo-beige font-medium"
          >
            {workspace.teams.map((t) => (
              <option key={t.id} value={t.id}>
                [{t.tag}] {t.name} ({t.sideType === 'OWN' ? 'Propio' : 'Rival'})
              </option>
            ))}
          </select>
        </div>

        <div className="flex items-center gap-2 text-[11px] font-mono">
          {capabilities.riotApiConfigured ? (
            <span className="inline-flex items-center gap-1.5 text-emerald-300">
              <CheckCircle2 className="w-3.5 h-3.5" />
              Riot API activa en servidor · Resolución pública de PUUID (no demuestra propiedad)
            </span>
          ) : (
            <span className="inline-flex items-center gap-1.5 text-amber-300">
              <AlertCircle className="w-3.5 h-3.5" />
              Riot API sin configurar en servidor (falta RIOT_API_KEY)
            </span>
          )}
        </div>
      </div>

      {/* 5 Posiciones + Suplentes */}
      <div className="rounded-lg border border-lo-border bg-[#060f19] overflow-hidden">
        <div className="px-4 py-3 border-b border-white/10 flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-xs font-bold uppercase tracking-wider text-lo-gold">
            Alineación y cuentas Riot
          </h3>
          <div className="flex items-center gap-2">
            {opggTeamUrl() && (
              <a
                data-testid="opgg-team-btn"
                href={opggTeamUrl()!}
                target="_blank"
                rel="noopener noreferrer"
                className="px-2.5 py-1 rounded border border-sky-400/40 text-[11px] text-sky-300 hover:bg-sky-500/10 cursor-pointer"
                title="Abre el multisearch de op.gg con todos los jugadores del equipo"
              >
                Equipo en op.gg ↗
              </a>
            )}
            <span className="text-[11px] font-mono text-lo-silver tabular-nums">
              {team.roster.filter((p) => p.displayName.trim()).length} jugadores cargados
            </span>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="border-b border-white/10 text-[11px] font-mono text-lo-silver bg-black/20">
                <th className="py-2.5 px-3">Posición</th>
                <th className="py-2.5 px-3">Jugador</th>
                <th className="py-2.5 px-3">Riot ID (Nombre#Tag)</th>
                <th className="py-2.5 px-3">Región</th>
                <th className="py-2.5 px-3">Estado & Ranked</th>
                <th className="py-2.5 px-3">Pool</th>
                <th className="py-2.5 px-3 text-right">Acciones</th>
              </tr>
            </thead>
            <tbody>
              {ROLES_ORDER.flatMap((role) =>
                team.roster.filter((p) => p.position === role)
              ).map((player) => {
                const status: RiotLinkStatus = player.riotAccount?.status || 'UNLINKED';
                const statusMeta = RIOT_STATUS_LABELS[status];
                const busyState = busyByPlayer[player.id];
                const inputVal = getPlayerRiotInputValue(player);
                const soloBadge = formatRankedBadge(player.riotAccount?.rankedSolo, 'SoloQ');
                const flexBadge = formatRankedBadge(player.riotAccount?.rankedFlex, 'Flex');

                return (
                  <tr key={player.id} className="border-b border-white/5 hover:bg-white/[0.02]">
                    <td className="py-2.5 px-3 font-mono font-bold text-lo-gold whitespace-nowrap align-top">
                      {player.position}
                      {!player.isStarter && (
                        <span className="ml-1.5 text-[10px] font-normal text-lo-silver">(Sub)</span>
                      )}
                    </td>
                    <td className="py-2.5 px-3 min-w-[140px] align-top">
                      <input
                        type="text"
                        placeholder={`Nombre ${player.position}`}
                        value={player.displayName}
                        onChange={(e) =>
                          updatePlayer(player.id, (p) => ({
                            ...p,
                            displayName: e.target.value,
                          }))
                        }
                        className="w-full px-2.5 py-1.5 rounded bg-lo-deep border border-white/15 text-lo-beige focus:outline-none focus:border-lo-gold"
                      />
                      <div className="mt-1.5 flex flex-wrap items-center gap-1" data-testid={`flex-positions-${player.position}`}>
                        <span className="text-[9px] font-mono text-lo-silver/70 mr-0.5" title="Otras posiciones que este jugador puede cubrir: el motor le considera esos roles">Flexea:</span>
                        {ROLES_ORDER.filter((r) => r !== player.position).map((r) => {
                          const on = (player.flexPositions || []).includes(r);
                          return (
                            <button
                              key={r}
                              type="button"
                              title={on ? `${player.displayName || 'El jugador'} flexea ${r} (clic para quitar)` : `Marcar ${r} como rol flex de ${player.displayName || 'este jugador'}`}
                              onClick={() =>
                                updatePlayer(player.id, (p) => ({
                                  ...p,
                                  flexPositions: on ? (p.flexPositions || []).filter((x) => x !== r) : [...(p.flexPositions || []), r],
                                }))
                              }
                              className={`px-1.5 py-0.5 rounded border text-[9px] font-mono cursor-pointer ${
                                on ? 'border-cyan-400/50 bg-cyan-500/15 text-cyan-300' : 'border-white/10 text-lo-silver/75 hover:text-lo-beige'
                              }`}
                            >
                              {r === 'SUPPORT' ? 'SUP' : r.slice(0, 3)}
                            </button>
                          );
                        })}
                      </div>
                    </td>
                    <td className="py-2.5 px-3 min-w-[180px] align-top">
                      <input
                        type="text"
                        placeholder="GameName#TAG"
                        value={inputVal}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' && capabilities.riotApiConfigured && !busyState) {
                            e.preventDefault();
                            handleResolvePlayerRiot(player);
                          }
                        }}
                        onChange={(e) => {
                          const raw = e.target.value;
                          setRiotDraftInputs((prev) => ({ ...prev, [player.id]: raw }));
                        }}
                        className="w-full px-2.5 py-1.5 rounded bg-lo-deep border border-white/15 text-lo-beige font-mono focus:outline-none focus:border-lo-gold"
                      />
                      {player.id in riotDraftInputs &&
                        riotDraftInputs[player.id] !==
                          (player.riotAccount?.gameName
                            ? player.riotAccount.tagLine
                              ? `${player.riotAccount.gameName}#${player.riotAccount.tagLine}`
                              : player.riotAccount.gameName
                            : '') && (
                          <div className="mt-1 text-[10px] font-mono text-amber-300/90">
                            Pendiente de vincular · pulsá Vincular o Enter
                          </div>
                        )}
                    </td>
                    <td className="py-2.5 px-3 align-top">
                      <select
                        value={player.riotAccount?.region || team.region}
                        onChange={(e) => {
                          const reg = e.target.value as RiotRegion;
                          updatePlayer(player.id, (p) => ({
                            ...p,
                            riotAccount: p.riotAccount
                              ? {
                                  ...p.riotAccount,
                                  region: reg,
                                  status:
                                    p.riotAccount.status === 'CLAIMED' || p.riotAccount.status === 'LINKED'
                                      ? 'REGISTERED'
                                      : p.riotAccount.status,
                                  puuid: null,
                                  ownershipVerified: false,
                                  summonerLevel: null,
                                  rankedSolo: null,
                                  rankedFlex: null,
                                  syncState: 'IDLE',
                                  syncError: null,
                                  syncNote: 'Región actualizada · pulsá Vincular para resolver.',
                                }
                              : {
                                  gameName: '',
                                  tagLine: '',
                                  region: reg,
                                  status: 'UNLINKED',
                                },
                          }));
                        }}
                        className="px-2 py-1.5 rounded bg-lo-deep border border-white/15 text-lo-beige font-mono"
                      >
                        {RIOT_REGIONS.map((r) => (
                          <option key={r} value={r}>
                            {regionLabel(r)}
                          </option>
                        ))}
                      </select>
                    </td>
                    <td className="py-2.5 px-3 min-w-[240px] align-top space-y-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span
                          className={`text-[11px] font-mono ${
                            player.riotAccount?.ownershipVerified ? 'text-emerald-300' : statusMeta.cls
                          }`}
                        >
                          {player.riotAccount?.ownershipVerified
                            ? 'Verificada vía Riot RSO'
                            : statusMeta.label}
                        </span>
                        {player.riotAccount?.puuid && !player.riotAccount.ownershipVerified && (
                          capabilities.riotRsoConfigured ? (
                            <button
                              type="button"
                              disabled={Boolean(busyState)}
                              onClick={() => handleVerifyRsoPopup(player)}
                              className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded border border-emerald-400/35 text-[10px] font-mono text-emerald-300 hover:bg-emerald-500/10 disabled:opacity-50 cursor-pointer"
                              title="Demostrar posesión oficial con Riot Sign On (RSO)"
                            >
                              <ShieldCheck className="w-3 h-3" />
                              Verificar RSO
                            </button>
                          ) : (
                            <span
                              className="text-[10px] font-mono text-lo-silver/75"
                              title="La verificación oficial de propiedad requiere credenciales RIOT_RSO_CLIENT_ID / SECRET"
                            >
                              (RSO pendiente)
                            </span>
                          )
                        )}
                      </div>
                      {player.riotAccount?.summonerLevel ? (
                        <div className="text-[10px] font-mono text-lo-silver">
                          Nv. {player.riotAccount.summonerLevel}
                          {soloBadge ? ` · ${soloBadge}` : ' · Unranked SoloQ'}
                        </div>
                      ) : null}
                      {flexBadge && (
                        <div className="text-[10px] font-mono text-lo-silver/80">{flexBadge}</div>
                      )}
                      {busyState && (
                        <div className="text-[10px] font-mono text-cyan-300 flex items-center gap-1">
                          <Loader2 className="w-3 h-3 animate-spin" />
                          {busyState === 'LINKING' ? 'Resolviendo PUUID...' : 'Sincronizando Riot API...'}
                        </div>
                      )}
                      {!busyState && player.riotAccount?.syncState === 'UPDATED' && player.riotAccount.lastSyncedAt && (() => {
                        const q = summarizeLogByQueue(player.riotAccount.matchLog);
                        const queueParts = QUEUE_GROUPS.filter((g) => q[g].games > 0).map(
                          (g) => `${QUEUE_GROUP_LABEL[g]} ${q[g].games}J`
                        );
                        return (
                          <div className="text-[10px] font-mono text-emerald-300/90 space-y-0.5">
                            <div>
                              Sync {new Date(player.riotAccount.lastSyncedAt).toLocaleString()}
                              {typeof player.riotAccount.analyzedMatchesCount === 'number'
                                ? ` · Muestra: ${player.riotAccount.analyzedMatchesCount}J SR`
                                : ''}
                            </div>
                            {queueParts.length > 0 && (
                              <div className="text-[10px] text-lo-silver/85">
                                {queueParts.join(' · ')}
                              </div>
                            )}
                          </div>
                        );
                      })()}
                      {!busyState && player.riotAccount?.syncState === 'ERROR' && player.riotAccount.syncError && (
                        <div className="text-[10px] text-lo-red leading-snug">
                          {player.riotAccount.syncError}
                        </div>
                      )}
                      {rsoFeedback?.playerId === player.id && rsoFeedback.error && (
                        <div className="text-[10px] text-lo-red leading-snug">
                          {rsoFeedback.error}
                        </div>
                      )}
                    </td>
                    <td className="py-2.5 px-3 font-mono tabular-nums text-lo-beige align-top whitespace-nowrap">
                      {player.pool.length} champs
                    </td>
                    <td className="py-2.5 px-3 text-right whitespace-nowrap align-top">
                      <div className="inline-flex items-center gap-1.5">
                        {opggProfileUrlOf(player) && (
                          <a
                            href={opggProfileUrlOf(player)!}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="px-2 py-1 rounded border border-sky-400/35 text-[11px] text-sky-300 hover:bg-sky-500/10 cursor-pointer"
                            title="Abrir el perfil en op.gg"
                          >
                            op.gg ↗
                          </a>
                        )}
                        <button
                          type="button"
                          disabled={Boolean(busyState) || !capabilities.riotApiConfigured}
                          onClick={() => handleResolvePlayerRiot(player)}
                          title={
                            capabilities.riotApiConfigured
                              ? 'Vincular Riot ID y guardar Ranked, Maestría y Champion Pool'
                              : 'Configurá RIOT_API_KEY en el servidor para vincular'
                          }
                          className="px-2 py-1 rounded border border-cyan-400/35 text-[11px] text-cyan-300 hover:bg-cyan-500/10 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer flex items-center gap-1"
                        >
                          <Link2 className="w-3 h-3" />
                          Vincular
                        </button>
                        <button
                          type="button"
                          disabled={Boolean(busyState) || !capabilities.riotApiConfigured}
                          onClick={() => handleSyncPlayerRiot(player)}
                          title={
                            capabilities.riotApiConfigured
                              ? 'Forzar actualización de maestría, rango y partidas recientes hacia Champion Pool'
                              : 'Configurá RIOT_API_KEY en el servidor para sincronizar'
                          }
                          className="px-2 py-1 rounded border border-emerald-400/35 text-[11px] text-emerald-300 hover:bg-emerald-500/10 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer flex items-center gap-1"
                        >
                          <RefreshCw className={`w-3 h-3 ${busyState === 'SYNCING' ? 'animate-spin' : ''}`} />
                          Sync
                        </button>
                        {(player.riotAccount?.puuid || player.riotAccount?.gameName) && (
                          <button
                            type="button"
                            disabled={Boolean(busyState)}
                            onClick={() => {
                              setRiotDraftInputs((prev) => {
                                const next = { ...prev };
                                delete next[player.id];
                                return next;
                              });
                              updatePlayer(player.id, (p) => ({ ...p, riotAccount: null }));
                            }}
                            className="p-1.5 text-lo-silver hover:text-amber-300 cursor-pointer"
                            title="Desvincular cuenta Riot (conserva tu pool cargado)"
                            aria-label={`Desvincular cuenta Riot de ${player.displayName || player.position}`}
                          >
                            <Unlink className="w-3.5 h-3.5" />
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => onOpenPoolsForPlayer(team.id, player.id)}
                          className="px-2.5 py-1 rounded border border-lo-gold/35 text-[11px] text-lo-gold hover:bg-lo-gold/10 cursor-pointer"
                        >
                          Pool
                        </button>
                        {!player.isStarter && (
                          <button
                            type="button"
                            onClick={() =>
                              updateTeam((t) => ({
                                ...t,
                                roster: t.roster.filter((x) => x.id !== player.id),
                              }))
                            }
                            className="p-1.5 text-lo-silver hover:text-lo-red cursor-pointer"
                            title="Quitar suplente"
                            aria-label={`Quitar suplente ${player.displayName || player.position}`}
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        <form
          onSubmit={handleAddSub}
          className="p-3 border-t border-white/10 bg-black/20 flex flex-wrap items-center gap-2 text-xs"
        >
          <span className="text-lo-silver font-mono text-[11px]">Agregar suplente:</span>
          <input
            type="text"
            placeholder="Nombre del suplente"
            value={subName}
            onChange={(e) => setSubName(e.target.value)}
            className="min-w-0 w-full sm:w-auto flex-1 sm:flex-none px-2.5 py-1.5 rounded bg-lo-deep border border-white/15 text-lo-beige"
          />
          <select
            value={subRole}
            onChange={(e) => setSubRole(e.target.value as Role)}
            className="px-2 py-1.5 rounded bg-lo-deep border border-white/15 text-lo-beige font-mono"
          >
            {ROLES_ORDER.map((r) => (
              <option key={r} value={r}>
                {r}
              </option>
            ))}
          </select>
          <button
            type="submit"
            className="px-3 py-1.5 rounded border border-white/15 text-lo-beige hover:border-lo-gold flex items-center gap-1 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            Agregar suplente
          </button>
        </form>
      </div>

      {/* Coaching & Staff */}
      <div className="p-4 rounded-lg border border-lo-border bg-[#060f19] space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="text-xs font-bold uppercase tracking-wider text-lo-gold">
            Coaching y Staff
          </h3>
          <span className="text-[11px] font-mono text-lo-silver tabular-nums">
            {team.staff.length} registrados
          </span>
        </div>

        {team.staff.length === 0 ? (
          <p className="text-xs text-lo-silver/80">
            No hay coaches, analistas ni managers registrados en este equipo todavía.
          </p>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-2.5">
            {team.staff.map((st) => (
              <div
                key={st.id}
                className="p-3 rounded border border-white/10 bg-black/25 flex items-center justify-between gap-2 text-xs"
              >
                <div className="min-w-0">
                  <div className="font-semibold text-lo-beige truncate">{st.displayName}</div>
                  <div className="text-[11px] font-mono text-lo-gold">
                    {st.role}
                    {st.handleOrEmail ? ` · ${st.handleOrEmail}` : ''}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    updateTeam((t) => ({
                      ...t,
                      staff: t.staff.filter((x) => x.id !== st.id),
                    }))
                  }
                  className="p-1.5 text-lo-silver hover:text-lo-red cursor-pointer"
                  aria-label={`Quitar del staff a ${st.displayName}`}
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            ))}
          </div>
        )}

        <form onSubmit={handleAddStaff} className="pt-2 border-t border-white/10 flex flex-wrap gap-2 text-xs">
          <input
            type="text"
            placeholder="Nombre del coach / analista"
            value={staffName}
            onChange={(e) => setStaffName(e.target.value)}
            className="flex-1 min-w-[160px] px-2.5 py-1.5 rounded bg-lo-deep border border-white/15 text-lo-beige"
          />
          <select
            value={staffRole}
            onChange={(e) => setStaffRole(e.target.value as (typeof STAFF_ROLES)[number])}
            className="px-2.5 py-1.5 rounded bg-lo-deep border border-white/15 text-lo-beige"
          >
            {STAFF_ROLES.map((r) => (
              <option key={r} value={r}>
                {r}
              </option>
            ))}
          </select>
          <input
            type="text"
            placeholder="Handle / contacto (opcional)"
            value={staffHandle}
            onChange={(e) => setStaffHandle(e.target.value)}
            className="px-2.5 py-1.5 rounded bg-lo-deep border border-white/15 text-lo-beige"
          />
          <button
            type="submit"
            className="px-3 py-1.5 rounded border border-lo-gold/40 text-lo-gold hover:bg-lo-gold/10 flex items-center gap-1 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            Añadir staff
          </button>
        </form>
      </div>
    </div>
  );
}
