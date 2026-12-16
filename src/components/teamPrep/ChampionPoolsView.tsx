/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * Champion Pools:
 *  - Vistas: Por Jugador | Por Equipo | Por Rol | Scouting Rival
 *  - Edición manual de campeones, roles plausibles, flex, prioridad (Signature/Comfort/Flex/Situacional/Learning) y notas
 *  - Sincronización real con Riot Games API (maestría, ranked, partidas recientes SR) sin inventar datos
 *  - Separación estricta: maestría sin partidas recientes ≠ experiencia competitiva actual
 */

import { filterPool, sortPool, EMPTY_POOL_FILTERS, POOL_SORT_KEYS, type PoolFilters, type PoolSortKey } from '../../teamPrep/poolSort';
import { useTranslation } from "../../i18n";
import type { TranslationKey } from '../../i18n/es';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  BookOpen,
  CheckCircle2,
  Link2,
  Loader2,
  Plus,
  RefreshCw,
  Search,
  Trash2,
} from 'lucide-react';
import { Champion, Role } from '../../types';
import { getChampIconUrl, handleChampIconError } from '../../services/lolService';
import { syncRiotPlayer } from '../../services/riotClient';
import { opggProfileUrl } from '../../teamPrep/opggLinks';
import { buildSyncKnowledge } from '../../teamPrep/riotLog';
import { useRiotWaitSeconds } from '../../teamPrep/useRiotWait';
import { syncRiotUntilComplete, activeRiotSyncs, requestCancelRiotSync, waitRiotSyncIdle } from '../../teamPrep/riotSyncLoop';
import { parseExternalChampionStats, applyExternalStatsToPlayer } from '../../teamPrep/externalImport';
import RiotAccountSummary from './RiotAccountSummary';
import PoolChips from './PoolChips';
import { useColumnSort } from '../../hooks/useColumnSort';
import { SortableTh } from '../common/SortableTh';
import { sortByColumn, nextColumnSort, DEFAULT_COLUMN_SORT, type ColumnSortState, type SortValue } from '../../utils/columnSort';
import {
  RIOT_REGIONS,
  carrySyncOnto,
  ROLES_ORDER,
  createId,
  mergeRiotSyncIntoPlayer,
} from '../../teamPrep/storage';
import { aggregateTeamPoolStats, buildScoutingComparison } from '../../teamPrep/statsAggregator';
import {
  ChampionPoolEntry,
  IntegrationCapabilities,
  PoolTier,
  RiotMasteryHighlight,
  RiotRegion,
  RiotSyncPlayerResult,
  RosterPlayer,
  TeamPrepWorkspaceState,
  TeamProfile,
} from '../../teamPrep/types';
import { regionLabel } from '../../teamPrep/riotRegions';

interface ChampionPoolsViewProps {
  workspace: TeamPrepWorkspaceState;
  champions: Champion[];
  capabilities: IntegrationCapabilities;
  initialTeamId?: string | null;
  initialPlayerId?: string | null;
  onUpdateWorkspace: (updater: (prev: TeamPrepWorkspaceState) => TeamPrepWorkspaceState) => void;
}

type PoolSubView = 'PLAYER' | 'TEAM' | 'ROLE' | 'SCOUTING';

const TIER_OPTIONS: { id: PoolTier; label: TranslationKey; cls: string }[] = [
  { id: 'SIGNATURE', label: 'teamPrep.pools.tierSignature', cls: 'text-lo-gold' },
  { id: 'COMFORT', label: 'teamPrep.pools.tierComfort', cls: 'text-emerald-300' },
  { id: 'FLEX', label: 'teamPrep.pools.tierFlex', cls: 'text-cyan-300' },
  { id: 'SITUATIONAL', label: 'teamPrep.pools.tierSituational', cls: 'text-lo-beige' },
  { id: 'LEARNING', label: 'teamPrep.pools.tierLearning', cls: 'text-lo-silver' },
];

export default function ChampionPoolsView({
  workspace,
  champions,
  capabilities,
  initialTeamId,
  initialPlayerId,
  onUpdateWorkspace,
}: ChampionPoolsViewProps) {
  const { t } = useTranslation();
  const [subView, setSubView] = useState<PoolSubView>('PLAYER');
  const [selectedTeamId, setSelectedTeamId] = useState<string>(
    initialTeamId || workspace.activeOwnTeamId || workspace.teams[0]?.id || ''
  );

  const selectedTeam: TeamProfile | undefined =
    workspace.teams.find((t) => t.id === selectedTeamId) || workspace.teams[0];

  const [selectedPlayerId, setSelectedPlayerId] = useState<string>(
    initialPlayerId || selectedTeam?.roster[0]?.id || ''
  );
  const [selectedRoleFilter, setSelectedRoleFilter] = useState<Role>('TOP');

  const [champQuery, setChampQuery] = useState('');
  const [newTier, setNewTier] = useState<PoolTier>('COMFORT');
  const [newNotes, setNewNotes] = useState('');
  const [newFlexRoles, setNewFlexRoles] = useState<Role[]>([]);

  const [syncingPlayerId, setSyncingPlayerId] = useState<string | null>(null);
  const [syncNoticeByPlayer, setSyncNoticeByPlayer] = useState<Record<string, string>>({});
  const [masteryHighlightsByPlayer, setMasteryHighlightsByPlayer] = useState<
    Record<string, RiotMasteryHighlight[]>
  >({});
  const [inlineRiotIdByPlayer, setInlineRiotIdByPlayer] = useState<Record<string, string>>({});
  const [inlineRegionByPlayer, setInlineRegionByPlayer] = useState<Record<string, RiotRegion>>({});

  const selectedPlayer: RosterPlayer | undefined =
    selectedTeam?.roster.find((p) => p.id === selectedPlayerId) || selectedTeam?.roster[0];

  const champMatches = useMemo(() => {
    const q = champQuery.trim().toLowerCase();
    if (!q) return champions.slice(0, 12);
    return champions.filter((c) => c.name.toLowerCase().includes(q)).slice(0, 12);
  }, [champions, champQuery]);

  const teamPoolRows = useMemo(
    () => aggregateTeamPoolStats(selectedTeam || null, workspace.matches),
    [selectedTeam, workspace.matches]
  );

  const ownTeam = workspace.teams.find((t) => t.id === workspace.activeOwnTeamId) || null;
  const rivalTeam = workspace.teams.find((t) => t.id === workspace.activeRivalTeamId) || null;
  const scoutingRows = useMemo(
    () => buildScoutingComparison(ownTeam, rivalTeam),
    [ownTeam, rivalTeam]
  );

  const addChampToPlayer = (champ: Champion, overrideTier?: PoolTier, overrideNotes?: string) => {
    if (!selectedTeam || !selectedPlayer) return;
    const roles = Array.from(new Set<Role>([selectedPlayer.position, ...newFlexRoles]));
    const tierToUse = overrideTier ?? newTier;
    const notesToUse = overrideNotes ?? newNotes.trim();
    const entry: ChampionPoolEntry = {
      id: createId('pool'),
      championId: champ.id,
      primaryRole: selectedPlayer.position,
      plausibleRoles: roles,
      tier: tierToUse,
      isFlex: tierToUse === 'FLEX' || roles.length > 1,
      notes: notesToUse || undefined,
      updatedAt: new Date().toISOString(),
      riotStats: null,
    };

    onUpdateWorkspace((prev) => ({
      ...prev,
      teams: prev.teams.map((t) => {
        if (t.id !== selectedTeam.id) return t;
        return {
          ...t,
          updatedAt: new Date().toISOString(),
          roster: t.roster.map((p) => {
            if (p.id !== selectedPlayer.id) return p;
            const prevEntry = p.pool.find((e) => e.championId.toLowerCase() === champ.id.toLowerCase());
            const filtered = p.pool.filter((e) => e.championId.toLowerCase() !== champ.id.toLowerCase());
            // Si ya existía (p. ej. venía de Riot), se conservan sus estadísticas y su id; se actualizan tier/roles/notas.
            const merged: ChampionPoolEntry = prevEntry
              ? {
                  ...prevEntry,
                  tier: tierToUse,
                  plausibleRoles: Array.from(new Set<Role>([...prevEntry.plausibleRoles, ...roles])),
                  isFlex: tierToUse === 'FLEX' || new Set([...prevEntry.plausibleRoles, ...roles]).size > 1,
                  notes: notesToUse || prevEntry.notes,
                  updatedAt: entry.updatedAt,
                }
              : entry;
            return { ...p, pool: [...filtered, merged] };
          }),
        };
      }),
    }));

    if (!overrideTier) {
      setChampQuery('');
      setNewNotes('');
      setNewFlexRoles([]);
    }
  };

  const removePoolEntry = (teamId: string, playerId: string, entryId: string) => {
    onUpdateWorkspace((prev) => ({
      ...prev,
      teams: prev.teams.map((t) => {
        if (t.id !== teamId) return t;
        return {
          ...t,
          updatedAt: new Date().toISOString(),
          roster: t.roster.map((p) =>
            p.id === playerId ? { ...p, pool: p.pool.filter((e) => e.id !== entryId) } : p
          ),
        };
      }),
    }));
  };

  const updatePoolTier = (teamId: string, playerId: string, entryId: string, tier: PoolTier) => {
    onUpdateWorkspace((prev) => ({
      ...prev,
      teams: prev.teams.map((t) => {
        if (t.id !== teamId) return t;
        return {
          ...t,
          updatedAt: new Date().toISOString(),
          roster: t.roster.map((p) =>
            p.id === playerId
              ? {
                  ...p,
                  pool: p.pool.map((e) =>
                    e.id === entryId ? { ...e, tier, updatedAt: new Date().toISOString() } : e
                  ),
                }
              : p
          ),
        };
      }),
    }));
  };

  const togglePoolEntryRole = (teamId: string, playerId: string, entryId: string, role: Role) => {
    const nowIso = new Date().toISOString();
    onUpdateWorkspace((prev) => ({
      ...prev,
      teams: prev.teams.map((t) => {
        if (t.id !== teamId) return t;
        return {
          ...t,
          updatedAt: nowIso,
          roster: t.roster.map((p) =>
            p.id !== playerId
              ? p
              : {
                  ...p,
                  pool: p.pool.map((e) => {
                    if (e.id !== entryId) return e;
                    const has = e.plausibleRoles.includes(role);
                    // El rol principal del jugador no se puede quitar: siempre queda al menos un rol.
                    if (has && (role === e.primaryRole || e.plausibleRoles.length <= 1)) return e;
                    const next = has ? e.plausibleRoles.filter((r) => r !== role) : [...e.plausibleRoles, role];
                    return { ...e, plausibleRoles: next, isFlex: e.tier === 'FLEX' || next.length > 1, updatedAt: nowIso };
                  }),
                }
          ),
        };
      }),
    }));
  };

  const [poolFilters, setPoolFilters] = useState<PoolFilters>(EMPTY_POOL_FILTERS);
  const [poolSortKey, setPoolSortKey] = useState<PoolSortKey>('MOST_PLAYED');
  const [poolSortDesc, setPoolSortDesc] = useState(true);
  const patchFilters = (patch: Partial<PoolFilters>) => setPoolFilters((f) => ({ ...f, ...patch }));
  const [externalText, setExternalText] = useState('');
  const [externalLabel, setExternalLabel] = useState('op.gg');
  const [externalNotice, setExternalNotice] = useState<string | null>(null);

  // Pool ordenado por experiencia real (partidas Riot / externas) y filtrable por nombre: con 100+ campeones es ilegible sin esto.
  const sortedPool = useMemo((): ChampionPoolEntry[] => {
    const nameOf = (id: string) => champions.find((c) => c.id.toLowerCase() === id.toLowerCase())?.name || id;
    return sortPool(filterPool(selectedPlayer?.pool ?? [], poolFilters, nameOf), poolSortKey, poolSortDesc, nameOf);
  }, [selectedPlayer, poolFilters, poolSortKey, poolSortDesc, champions]);

  const TIER_RANK: Record<string, number> = { SIGNATURE: 1, COMFORT: 2, FLEX: 3, SITUATIONAL: 4, LEARNING: 5 };
  const poolGetters = useMemo<Record<string, (e: ChampionPoolEntry) => SortValue>>(() => ({
    champion: (e) => champNameOf(e.championId),
    tier: (e) => TIER_RANK[e.tier] ?? 99,
    roles: (e) => e.plausibleRoles.join('/'),
    riot: (e) => (e.riotStats ? e.riotStats.games : null),
    notes: (e) => (e.notes ?? '').trim() || null,
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }), [champions]);
  const poolColSort = useColumnSort(sortedPool, poolGetters);

  type TeamRow = (typeof teamPoolRows)[number];
  const teamGetters = useMemo<Record<string, (r: TeamRow) => SortValue>>(() => ({
    champion: (r) => champNameOf(r.championId),
    priority: (r) => TIER_RANK[r.highestTier] ?? 99,
    roles: (r) => r.roles.join('/'),
    players: (r) => r.playerNames.join(', '),
    local: (r) => (r.loggedGames > 0 ? r.loggedGames : null),
    riot: (r) => r.riotGamesTotal,
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }), [champions]);
  const teamColSort = useColumnSort(teamPoolRows, teamGetters);

  const [roleSort, setRoleSort] = useState<ColumnSortState>(DEFAULT_COLUMN_SORT);
  const [scoutSort, setScoutSort] = useState<ColumnSortState>(DEFAULT_COLUMN_SORT);

  const updatePoolNotes = (teamId: string, playerId: string, entryId: string, notes: string) => {
    const nowIso = new Date().toISOString();
    onUpdateWorkspace((prev) => ({
      ...prev,
      teams: prev.teams.map((t) =>
        t.id !== teamId ? t : {
          ...t,
          updatedAt: nowIso,
          roster: t.roster.map((p) =>
            p.id !== playerId ? p : {
              ...p,
              pool: p.pool.map((e) => (e.id === entryId ? { ...e, notes: notes.trim() ? notes : undefined, updatedAt: nowIso } : e)),
            }
          ),
        }
      ),
    }));
  };

  const handleExternalImport = () => {
    if (!selectedTeam || !selectedPlayer) return;
    const { rows, rejected } = parseExternalChampionStats(
      externalText,
      champions.map((c) => ({ id: c.id, name: c.name }))
    );
    if (rows.length === 0) {
      setExternalNotice(t('teamPrep.pools.noValidRows') + (rejected.length ? '\n' + t('teamPrep.pools.notRecognized', { rows: rejected.slice(0, 5).join(' | ') }) : ''));
      return;
    }
    const nowIso = new Date().toISOString();
    const targetTeamId = selectedTeam.id;
    const targetPlayerId = selectedPlayer.id;
    onUpdateWorkspace((prev) => ({
      ...prev,
      teams: prev.teams.map((t) =>
        t.id === targetTeamId
          ? {
              ...t,
              updatedAt: nowIso,
              roster: t.roster.map((p) =>
                p.id === targetPlayerId ? applyExternalStatsToPlayer(p, rows, externalLabel.trim() || 'Externa', nowIso) : p
              ),
            }
          : t
      ),
    }));
    setExternalNotice(
      t('teamPrep.pools.imported', { n: rows.length, source: externalLabel.trim() || t('teamPrep.pools.external') }) + (rejected.length ? '\n' + t('teamPrep.pools.ignored', { n: rejected.length, rows: rejected.slice(0, 3).join(' | ') }) : '')
    );
    setExternalText('');
  };

  const mountedRef = useRef(true);
  const retrySyncTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      if (retrySyncTimerRef.current) {
        clearTimeout(retrySyncTimerRef.current);
        retrySyncTimerRef.current = null;
      }
    };
  }, []);

  const waitSec = useRiotWaitSeconds(selectedPlayer?.id);
  const handleSyncRef = useRef<(f?: boolean) => Promise<void>>(async () => {});
  const handleSyncSelectedPlayer = async (forceRefresh = false) => {
    if (!selectedTeam || !selectedPlayer || syncingPlayerId) return;
    if (activeRiotSyncs.has(selectedPlayer.id)) {
      // La automática puede estar esperando la ventana de Riot: se la detiene y esta toma el control de inmediato.
      setSyncNoticeByPlayer((prev) => ({ ...prev, [selectedPlayer.id]: t('teamPrep.pools.stoppingAuto') }));
      requestCancelRiotSync(selectedPlayer.id);
      await waitRiotSyncIdle(selectedPlayer.id);
      if (!mountedRef.current) return;
      // Se vuelve a invocar tras el siguiente render para tomar el jugador ya actualizado por la automática.
      if (retrySyncTimerRef.current) clearTimeout(retrySyncTimerRef.current);
      retrySyncTimerRef.current = setTimeout(() => {
        retrySyncTimerRef.current = null;
        if (mountedRef.current) void handleSyncRef.current(forceRefresh);
      }, 350);
      return;
    }
    const acc = selectedPlayer.riotAccount;
    if (!acc || (!acc.puuid && (!acc.gameName || !acc.tagLine))) {
      setSyncNoticeByPlayer((prev) => ({
        ...prev,
        [selectedPlayer.id]: t('teamPrep.pools.needRiotId'),
      }));
      return;
    }

    const targetTeamId = selectedTeam.id;
    const targetPlayerId = selectedPlayer.id;
    setSyncingPlayerId(targetPlayerId);

    onUpdateWorkspace((prev) => ({
      ...prev,
      teams: prev.teams.map((t) =>
        t.id === targetTeamId
          ? {
              ...t,
              roster: t.roster.map((p) =>
                p.id === targetPlayerId && p.riotAccount
                  ? { ...p, riotAccount: { ...p.riotAccount, syncState: 'SYNCING', syncError: null } }
                  : p
              ),
            }
          : t
      ),
    }));

    try {
      const loop = await syncRiotUntilComplete(selectedPlayer, {
        gameName: acc.gameName || undefined,
        tagLine: acc.tagLine || undefined,
        region: acc.region || selectedTeam.region,
        forceRefresh,
        sync: (params) => syncRiotPlayer(params),
        onProgress: ({ player: merged, backlogRemaining, waitingMs }) => {
          if (!mountedRef.current) return;
          setSyncNoticeByPlayer((prev) => ({
            ...prev,
            [targetPlayerId]: waitingMs
              ? t('teamPrep.pools.rateWaiting', { s: Math.round(waitingMs / 1000) })
              : `Descargando historial… ${merged.riotAccount?.analyzedMatchesCount ?? 0} partidas (${backlogRemaining} pendientes)`,
          }));
          onUpdateWorkspace((prev) => ({
            ...prev,
            teams: prev.teams.map((t) =>
              t.id === targetTeamId
                ? { ...t, roster: t.roster.map((p) => (p.id === targetPlayerId ? carrySyncOnto(p, merged) : p)) }
                : t
            ),
          }));
        },
      });
      if (!mountedRef.current) return;
      const finalAcc = loop.player.riotAccount;
      const syncedAtNow = finalAcc?.lastSyncedAt || new Date().toISOString();
      onUpdateWorkspace((prev) => ({
        ...prev,
        teams: prev.teams.map((t) =>
          t.id === targetTeamId
            ? { ...t, updatedAt: syncedAtNow, roster: t.roster.map((p) => (p.id === targetPlayerId ? carrySyncOnto(p, loop.player) : p)) }
            : t
        ),
      }));
      const result = { masteryHighlights: finalAcc?.masteryHighlights || [] };
      setSyncNoticeByPlayer((prev) => ({
        ...prev,
        [targetPlayerId]: t('teamPrep.pools.synced', { rounds: loop.rounds, games: finalAcc?.analyzedMatchesCount ?? 0, backlog: (finalAcc?.backlogRemaining ?? 0) > 0 ? t('teamPrep.pools.backlog', { n: finalAcc?.backlogRemaining ?? 0 }) : '', tail: loop.stoppedReason || (loop.completed ? t('teamPrep.pools.fullHistory') : '') }),
      }));

      setMasteryHighlightsByPlayer((prev) => ({
        ...prev,
        [targetPlayerId]: result.masteryHighlights,
      }));
    } catch (err: unknown) {
      if (!mountedRef.current) return;
      const msg = err instanceof Error && err.message ? err.message : t('teamPrep.pools.syncError');
      onUpdateWorkspace((prev) => ({
        ...prev,
        teams: prev.teams.map((t) =>
          t.id === targetTeamId
            ? {
                ...t,
                roster: t.roster.map((p) =>
                  p.id === targetPlayerId && p.riotAccount
                    ? { ...p, riotAccount: { ...p.riotAccount, syncState: 'ERROR', syncError: msg } }
                    : p
                ),
              }
            : t
        ),
      }));
      setSyncNoticeByPlayer((prev) => ({
        ...prev,
        [targetPlayerId]: msg,
      }));
    } finally {
      if (mountedRef.current) {
        setSyncingPlayerId(null);
      }
    }
  };

  const handleLinkAndSyncInline = async () => {
    if (!selectedTeam || !selectedPlayer || syncingPlayerId) return;
    const raw =
      inlineRiotIdByPlayer[selectedPlayer.id] ??
      (selectedPlayer.riotAccount?.gameName
        ? `${selectedPlayer.riotAccount.gameName}${selectedPlayer.riotAccount.tagLine ? `#${selectedPlayer.riotAccount.tagLine}` : ''}`
        : '');
    const idx = raw.lastIndexOf('#');
    if (idx <= 0 || idx >= raw.length - 1) {
      setSyncNoticeByPlayer((prev) => ({
        ...prev,
        [selectedPlayer.id]: t('teamPrep.pools.needFullRiotId'),
      }));
      return;
    }
    const gameName = raw.slice(0, idx).trim();
    const tagLine = raw.slice(idx + 1).trim();
    const region =
      inlineRegionByPlayer[selectedPlayer.id] ||
      selectedPlayer.riotAccount?.region ||
      selectedTeam.region;

    const targetTeamId = selectedTeam.id;
    const targetPlayerId = selectedPlayer.id;
    setSyncingPlayerId(targetPlayerId);

    try {
      const result: RiotSyncPlayerResult = await syncRiotPlayer({
        gameName,
        tagLine,
        region,
        ...buildSyncKnowledge(selectedPlayer.riotAccount),
        forceRefresh: false,
      });

      onUpdateWorkspace((prev) => ({
        ...prev,
        teams: prev.teams.map((t) =>
          t.id === targetTeamId
            ? {
                ...t,
                updatedAt: result.syncedAt,
                roster: t.roster.map((p) =>
                  p.id === targetPlayerId ? mergeRiotSyncIntoPlayer(p, result) : p
                ),
              }
            : t
        ),
      }));

      setInlineRiotIdByPlayer((prev) => {
        const next = { ...prev };
        delete next[targetPlayerId];
        return next;
      });
      setMasteryHighlightsByPlayer((prev) => ({
        ...prev,
        [targetPlayerId]: result.masteryHighlights,
      }));
      setSyncNoticeByPlayer((prev) => ({
        ...prev,
        [targetPlayerId]: t('teamPrep.pools.linked', { games: result.analyzedMatchesCount, backlog: result.backlogRemaining > 0 ? t('teamPrep.pools.backlogAgain', { n: result.backlogRemaining }) : '', mastery: result.totalMasteryCount }),
      }));
    } catch (err: unknown) {
      setSyncNoticeByPlayer((prev) => ({
        ...prev,
        [targetPlayerId]: err instanceof Error && err.message ? err.message : t('teamPrep.pools.linkFailed'),
      }));
    } finally {
      setSyncingPlayerId(null);
    }
  };

  handleSyncRef.current = handleSyncSelectedPlayer;

  const toggleFlexRole = (role: Role) => {
    setNewFlexRoles((prev) =>
      prev.includes(role) ? prev.filter((r) => r !== role) : [...prev, role]
    );
  };

  const champNameOf = (id: string) =>
    champions.find((c) => c.id.toLowerCase() === id.toLowerCase())?.name || id;

  const persistedHighlights = selectedPlayer
    ? masteryHighlightsByPlayer[selectedPlayer.id] || selectedPlayer.riotAccount?.masteryHighlights || []
    : [];

  const selectedHighlights = selectedPlayer
    ? persistedHighlights.filter(
        (h) =>
          !selectedPlayer.pool.some(
            (e) => e.championId.toLowerCase() === h.championId.toLowerCase()
          )
      )
    : [];

  return (
    <div className="space-y-5">
      {/* Barra superior de sub-vistas y equipo */}
      <div className="flex flex-wrap items-center justify-between gap-3 p-3.5 rounded-lg border border-lo-border bg-[#060f19]">
        <div className="flex flex-wrap items-center gap-1.5">
          {(
            [
              { id: 'PLAYER', label: t('teamPrep.pools.tabPlayer') },
              { id: 'TEAM', label: t('teamPrep.pools.tabTeam') },
              { id: 'ROLE', label: t('teamPrep.pools.tabRole') },
              { id: 'SCOUTING', label: t('teamPrep.pools.tabScouting') },
            ] as { id: PoolSubView; label: string }[]
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setSubView(tab.id)}
              className={`px-3 py-1.5 rounded text-xs font-medium border transition-colors cursor-pointer ${
                subView === tab.id
                  ? 'border-lo-gold/50 bg-lo-gold/12 text-lo-gold'
                  : 'border-white/10 text-lo-silver hover:text-white'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2 text-xs">
          <span className="text-lo-silver">{t("teamPrep.pools.team")}</span>
          <select aria-label={t('teamPrep.pools.team')}
            value={selectedTeam?.id || ''}
            onChange={(e) => {
              const id = e.target.value;
              setSelectedTeamId(id);
              const t = workspace.teams.find((x) => x.id === id);
              if (t?.roster[0]) setSelectedPlayerId(t.roster[0].id);
            }}
            className="px-2.5 py-1.5 rounded bg-lo-deep border border-white/15 text-lo-beige"
          >
            {workspace.teams.map((t) => (
              <option key={t.id} value={t.id}>
                [{t.tag}] {t.name} ({t.sideType === 'OWN' ? 'Propio' : 'Rival'})
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Contrato Riot API */}
      <div className="p-3 rounded-lg border border-white/10 bg-[#060f19] flex flex-wrap items-center justify-between gap-3 text-xs">
        <div className="flex items-center gap-2.5">
          {capabilities.riotApiConfigured ? (
            <CheckCircle2 className="w-4 h-4 text-emerald-300 shrink-0" />
          ) : (
            <AlertCircle className="w-4 h-4 text-cyan-300 shrink-0" />
          )}
          <div className="text-[11px] text-lo-silver">
            <span className="font-semibold text-lo-beige">{t("teamPrep.pools.syncRiot")}</span>{' '}
            {capabilities.riotApiConfigured
              ? t('teamPrep.pools.apiActive')
              : t('teamPrep.pools.apiPending')}
          </div>
        </div>
        <span className="text-[10px] font-mono text-lo-silver">
          {t("teamPrep.pools.separation")}
        </span>
      </div>

      {/* VISTA 1: POR JUGADOR */}
      {subView === 'PLAYER' && selectedTeam && selectedPlayer && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          {/* Selector de jugador y formulario */}
          <div className="lg:col-span-5 space-y-4">
            <div className="p-4 rounded-lg border border-lo-border bg-[#060f19] space-y-2">
              <div className="text-[11px] font-mono uppercase text-lo-silver mb-2">
                Jugadores de [{selectedTeam.tag}] {selectedTeam.name}
              </div>
              <div className="space-y-1">
                {selectedTeam.roster.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => setSelectedPlayerId(p.id)}
                    className={`w-full px-3 py-2 rounded border text-left text-xs flex items-center justify-between cursor-pointer ${
                      selectedPlayer.id === p.id
                        ? 'border-lo-gold/50 bg-lo-gold/10 text-lo-beige'
                        : 'border-white/10 bg-black/20 text-lo-silver hover:text-white'
                    }`}
                  >
                    <span>
                      <strong className="font-mono text-lo-gold mr-2">{p.position}</strong>
                      {p.displayName.trim() || 'Sin nombre'}
                    </span>
                    <span className="font-mono tabular-nums text-[11px]">
                      {p.pool.length} champs
                    </span>
                  </button>
                ))}
              </div>
            </div>

            <div className="p-4 rounded-lg border border-lo-border bg-[#060f19] space-y-3 text-xs">
              <div className="font-semibold text-lo-gold flex items-center gap-1.5">
                <Plus className="w-3.5 h-3.5" />
                {t("teamPrep.pools.addChampTo", { name: selectedPlayer.displayName.trim() || selectedPlayer.position })}
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-[10px] font-mono text-lo-silver mb-1">
                    Prioridad / Comfort
                  </label>
                  <select aria-label={t('teamPrep.a11y.tier')}
                    value={newTier}
                    onChange={(e) => setNewTier(e.target.value as PoolTier)}
                    className="w-full px-2.5 py-1.5 rounded bg-lo-deep border border-white/15 text-lo-beige"
                  >
                    {TIER_OPTIONS.map((o) => (
                      <option key={o.id} value={o.id}>
                        {t(o.label)}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-[10px] font-mono text-lo-silver mb-1">
                    Notas (opcional)
                  </label>
                  <input
                    type="text"
                    aria-label={t("teamPrep.pools.notesPlaceholder")} placeholder={t("teamPrep.pools.notesPlaceholder")}
                    value={newNotes}
                    onChange={(e) => setNewNotes(e.target.value)}
                    className="w-full px-2.5 py-1.5 rounded bg-lo-deep border border-white/15 text-lo-beige"
                  />
                </div>
              </div>

              <div>
                <div className="text-[10px] font-mono text-lo-silver mb-1">
                  Roles flex adicionales (opcional):
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {ROLES_ORDER.filter((r) => r !== selectedPlayer.position).map((role) => (
                    <button
                      key={role}
                      type="button"
                      onClick={() => toggleFlexRole(role)}
                      className={`px-2 py-1 rounded border text-[10px] font-mono cursor-pointer ${
                        newFlexRoles.includes(role)
                          ? 'border-cyan-400/50 bg-cyan-500/15 text-cyan-300'
                          : 'border-white/10 text-lo-silver'
                      }`}
                    >
                      {role}
                    </button>
                  ))}
                </div>
              </div>

              <div className="relative">
                <Search className="w-3.5 h-3.5 text-lo-silver absolute left-2.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  aria-label={t("teamPrep.pools.searchPlaceholder")} placeholder={t("teamPrep.pools.searchPlaceholder")}
                  value={champQuery}
                  onChange={(e) => setChampQuery(e.target.value)}
                  className="w-full pl-8 pr-3 py-1.5 rounded bg-lo-deep border border-white/15 text-lo-beige font-mono"
                />
              </div>

              <div className="grid grid-cols-3 gap-1.5 max-h-48 overflow-y-auto">
                {champMatches.map((c) => (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => addChampToPlayer(c)}
                    className="p-1.5 rounded border border-white/10 bg-black/25 hover:border-lo-gold/50 flex items-center gap-1.5 text-left cursor-pointer"
                  >
                    <img
                      src={getChampIconUrl(c.id)}
                      alt={c.name}
                      referrerPolicy="no-referrer"
                      onError={(e) => handleChampIconError(e, c.id)}
                      className="w-6 h-6 rounded object-cover shrink-0"
                    />
                    <span className="truncate text-[11px] text-lo-beige">{c.name}</span>
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Pool actual del jugador */}
          <div className="lg:col-span-7 space-y-4">
            <div className="p-4 rounded-lg border border-lo-border bg-[#060f19] space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 pb-3">
                <div>
                  <h3 className="text-sm font-bold text-lo-beige">
                    {selectedPlayer.position} · {selectedPlayer.displayName.trim() || t('teamPrep.pools.unnamedPlayer')}
                  </h3>
                  <div className="text-[11px] font-mono text-lo-silver">
                    {selectedPlayer.riotAccount?.gameName
                      ? `${selectedPlayer.riotAccount.gameName}#${selectedPlayer.riotAccount.tagLine} (${regionLabel(selectedPlayer.riotAccount.region)}) · ${t('teamPrep.pools.accountStatus')}: ${selectedPlayer.riotAccount.status}`
                      : t('teamPrep.pools.noRiotAccount')}
                  </div>
                  <RiotAccountSummary account={selectedPlayer.riotAccount} />
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {!selectedPlayer.riotAccount?.puuid && (
                    <div className="flex flex-wrap items-center gap-1.5">
                      <input
                        type="text"
                        placeholder="GameName#TAG"
                        value={
                          inlineRiotIdByPlayer[selectedPlayer.id] ??
                          (selectedPlayer.riotAccount?.gameName
                            ? `${selectedPlayer.riotAccount.gameName}${selectedPlayer.riotAccount.tagLine ? `#${selectedPlayer.riotAccount.tagLine}` : ''}`
                            : '')
                        }
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' && capabilities.riotApiConfigured && !syncingPlayerId) {
                            e.preventDefault();
                            handleLinkAndSyncInline();
                          }
                        }}
                        onChange={(e) =>
                          setInlineRiotIdByPlayer((prev) => ({
                            ...prev,
                            [selectedPlayer.id]: e.target.value,
                          }))
                        }
                        className="w-36 px-2 py-1 rounded bg-lo-deep border border-white/15 text-[11px] font-mono text-lo-beige focus:outline-none focus:border-lo-gold"
                      />
                      <select aria-label={t('teamPrep.a11y.accountRegion')}
                        value={
                          inlineRegionByPlayer[selectedPlayer.id] ||
                          selectedPlayer.riotAccount?.region ||
                          selectedTeam.region
                        }
                        onChange={(e) =>
                          setInlineRegionByPlayer((prev) => ({
                            ...prev,
                            [selectedPlayer.id]: e.target.value as RiotRegion,
                          }))
                        }
                        className="px-2 py-1 rounded bg-lo-deep border border-white/15 text-[11px] font-mono text-lo-beige"
                      >
                        {RIOT_REGIONS.map((r) => (
                          <option key={r} value={r}>
                            {regionLabel(r)}
                          </option>
                        ))}
                      </select>
                      <button
                        type="button"
                        disabled={!capabilities.riotApiConfigured || syncingPlayerId === selectedPlayer.id}
                        onClick={handleLinkAndSyncInline}
                        title={
                          capabilities.riotApiConfigured
                            ? t('teamPrep.pools.linkTitle')
                            : t('teamPrep.pools.configKey')
                        }
                        className="px-2.5 py-1 rounded border border-cyan-400/40 text-[11px] text-cyan-300 hover:bg-cyan-500/10 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer flex items-center gap-1"
                      >
                        {syncingPlayerId === selectedPlayer.id ? (
                          <Loader2 className="w-3 h-3 animate-spin" />
                        ) : (
                          <Link2 className="w-3 h-3" />
                        )}
                        Vincular y guardar
                      </button>
                    </div>
                  )}
                  {selectedPlayer.riotAccount?.puuid && (
                    <button
                      type="button"
                      disabled={
                        !capabilities.riotApiConfigured ||
                        syncingPlayerId === selectedPlayer.id
                      }
                      onClick={() => handleSyncSelectedPlayer(true)}
                      className="px-3 py-1.5 rounded border border-emerald-400/40 text-xs text-emerald-300 hover:bg-emerald-500/10 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer flex items-center gap-1.5"
                    >
                      {syncingPlayerId === selectedPlayer.id ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <RefreshCw className="w-3.5 h-3.5" />
                      )}
                      {syncingPlayerId === selectedPlayer.id ? 'Sincronizando...' : 'Sincronizar Riot'}
                    </button>
                  )}
                  <span className="text-xs font-mono text-lo-gold tabular-nums">
                    {selectedPlayer.pool.length} campeones
                  </span>
                </div>
              </div>

              {(waitSec > 0 || syncNoticeByPlayer[selectedPlayer.id] || selectedPlayer.riotAccount?.syncError || (activeRiotSyncs.has(selectedPlayer.id) && selectedPlayer.riotAccount?.syncNote)) && (
                <div
                  className={`p-2 rounded border text-[11px] font-mono ${
                    selectedPlayer.riotAccount?.syncState === 'ERROR'
                      ? 'border-lo-red/40 bg-lo-red/10 text-lo-red'
                      : 'border-emerald-500/30 bg-emerald-500/10 text-emerald-200'
                  }`}
                >
                  {waitSec > 0
                    ? t('teamPrep.pools.rateAuto', { s: waitSec })
                    : selectedPlayer.riotAccount?.syncState === 'ERROR'
                      ? selectedPlayer.riotAccount.syncError
                      : syncNoticeByPlayer[selectedPlayer.id] || selectedPlayer.riotAccount?.syncNote}
                </div>
              )}

              <details className="rounded border border-sky-400/20 bg-sky-500/5 text-[11px]" data-testid="external-import">
                <summary className="px-2 py-1.5 cursor-pointer text-sky-300">
                  {t("teamPrep.pools.importStats")}
                </summary>
                <div className="p-2 space-y-2">
                  {selectedPlayer.riotAccount?.gameName && selectedPlayer.riotAccount?.tagLine && (
                    <a
                      data-testid="opgg-fetch-btn"
                      href={opggProfileUrl(selectedPlayer.riotAccount.region || selectedTeam.region, selectedPlayer.riotAccount.gameName, selectedPlayer.riotAccount.tagLine) || '#'}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-block px-3 py-1 rounded border border-sky-400/40 text-sky-300 hover:bg-sky-500/10 cursor-pointer"
                    >
                      Abrir perfil en op.gg ↗
                    </a>
                  )}
                  <p className="text-lo-silver">
                    {t("teamPrep.pools.importHelp")}
                  </p>
                  <input
                    value={externalLabel}
                    onChange={(e) => setExternalLabel(e.target.value)}
                    className="px-2 py-1 rounded bg-lo-deep border border-white/15 text-lo-beige w-40"
                    aria-label={t("teamPrep.pools.sourcePlaceholder")} placeholder={t("teamPrep.pools.sourcePlaceholder")}
                  />
                  <textarea
                    value={externalText}
                    onChange={(e) => setExternalText(e.target.value)}
                    rows={5}
                    className="w-full px-2 py-1 rounded bg-lo-deep border border-white/15 text-lo-beige font-mono"
                    placeholder={'Ziggs 8 5W 3L\nMilio 12 7W 5L'}
                  />
                  <button
                    type="button"
                    onClick={handleExternalImport}
                    className="px-3 py-1 rounded border border-sky-400/40 text-sky-300 hover:bg-sky-500/10 cursor-pointer"
                  >
                    {t("teamPrep.pools.importBtn")}
                  </button>
                  {externalNotice && <div className="text-lo-silver whitespace-pre-line">{externalNotice}</div>}
                </div>
              </details>

              {selectedPlayer.pool.length > 1 && (
                <div className="flex flex-wrap items-center gap-2 text-[11px]" data-testid="pool-controls">
                  <input
                    value={poolFilters.query}
                    onChange={(e) => patchFilters({ query: e.target.value })}
                    aria-label={t('teamPrep.pools.filterN', { n: selectedPlayer.pool.length })} placeholder={t('teamPrep.pools.filterN', { n: selectedPlayer.pool.length })}
                    data-testid="pool-filter"
                    className="w-full sm:w-56 px-2 py-1 rounded bg-lo-deep border border-white/15 text-lo-beige"
                  />
                  <label className="flex items-center gap-1 text-lo-silver">
                    {t('teamPrep.pools.sortBy')}
                    <select aria-label={t('teamPrep.pools.sortBy')}
                      value={poolSortKey}
                      onChange={(e) => { setPoolSortKey(e.target.value as PoolSortKey); setPoolSortDesc(true); }}
                      data-testid="pool-sort"
                      className="px-2 py-1 rounded bg-lo-deep border border-white/15 text-lo-beige"
                    >
                      {POOL_SORT_KEYS.map((k) => (
                        <option key={k} value={k}>{t(`teamPrep.pools.sort.${k}` as TranslationKey)}</option>
                      ))}
                    </select>
                  </label>
                  <button
                    type="button"
                    onClick={() => setPoolSortDesc((d) => !d)}
                    title={t('teamPrep.pools.reverseOrder')}
                    aria-label={t('teamPrep.pools.reverseOrder')}
                    data-testid="pool-sort-dir"
                    className="px-2 py-1 rounded border border-white/15 text-lo-silver hover:text-lo-beige cursor-pointer"
                  >
                    {poolSortDesc ? '↓' : '↑'}
                  </button>
                  <select
                    value={poolFilters.tier ?? ''}
                    onChange={(e) => patchFilters({ tier: (e.target.value || null) as PoolTier | null })}
                    aria-label={t('teamPrep.pools.colTier')}
                    className="px-2 py-1 rounded bg-lo-deep border border-white/15 text-lo-beige"
                  >
                    <option value="">{t('teamPrep.pools.allTiers')}</option>
                    {TIER_OPTIONS.map((o) => (<option key={o.id} value={o.id}>{t(o.label)}</option>))}
                  </select>
                  <select
                    value={poolFilters.role ?? ''}
                    onChange={(e) => patchFilters({ role: (e.target.value || null) as Role | null })}
                    aria-label={t('teamPrep.pools.colRoles')}
                    className="px-2 py-1 rounded bg-lo-deep border border-white/15 text-lo-beige"
                  >
                    <option value="">{t('teamPrep.pools.allRoles')}</option>
                    {ROLES_ORDER.map((r) => (<option key={r} value={r}>{r}</option>))}
                  </select>
                  <select
                    value={poolFilters.minGames}
                    onChange={(e) => patchFilters({ minGames: Number(e.target.value) })}
                    aria-label={t('teamPrep.pools.minGames')}
                    className="px-2 py-1 rounded bg-lo-deep border border-white/15 text-lo-beige"
                  >
                    {[0, 1, 5, 10, 20, 50].map((n) => (<option key={n} value={n}>{n === 0 ? t('teamPrep.pools.anyGames') : t('teamPrep.pools.minGamesN', { n })}</option>))}
                  </select>
                  <label className="flex items-center gap-1 text-lo-silver cursor-pointer">
                    <input type="checkbox" checked={poolFilters.mastery4} onChange={(e) => patchFilters({ mastery4: e.target.checked })} />
                    {t('teamPrep.pools.mastery4')}
                  </label>
                  {(poolFilters.query || poolFilters.tier || poolFilters.role || poolFilters.minGames > 0 || poolFilters.mastery4) && (
                    <button type="button" onClick={() => setPoolFilters(EMPTY_POOL_FILTERS)} className="px-2 py-1 rounded border border-white/15 text-lo-silver hover:text-lo-beige cursor-pointer">
                      {t('teamPrep.pools.clearFilters')}
                    </button>
                  )}
                  <span className="text-lo-silver/70" data-testid="pool-count">{t('teamPrep.pools.showingN', { n: sortedPool.length, m: selectedPlayer.pool.length })}</span>
                </div>
              )}

              {selectedPlayer.pool.length === 0 ? (
                <div className="py-12 text-center space-y-2">
                  <BookOpen className="w-6 h-6 text-lo-silver/40 mx-auto" />
                  <p className="text-xs text-lo-silver">
                    {t("teamPrep.pools.empty")}
                  </p>
                  <p className="text-[11px] text-lo-silver/70">
                    {t("teamPrep.pools.emptyHint")}
                  </p>
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs border-collapse">
                    <thead>
                      <tr className="border-b border-white/10 text-[11px] font-mono text-lo-silver">
                        <SortableTh sortKey="champion" state={poolColSort.state} onToggle={poolColSort.toggle} className="py-2 pr-3">{t("teamPrep.pools.colChampion")}</SortableTh>
                        <SortableTh sortKey="tier" state={poolColSort.state} onToggle={poolColSort.toggle} className="py-2 px-2">{t("teamPrep.pools.colTier")}</SortableTh>
                        <SortableTh sortKey="roles" state={poolColSort.state} onToggle={poolColSort.toggle} className="py-2 px-2">{t("teamPrep.pools.colRoles")}</SortableTh>
                        <SortableTh sortKey="riot" state={poolColSort.state} onToggle={poolColSort.toggle} className="py-2 px-2">{t("teamPrep.pools.colRiotStats")}</SortableTh>
                        <SortableTh sortKey="notes" state={poolColSort.state} onToggle={poolColSort.toggle} className="py-2 px-2">{t("teamPrep.pools.colNotes")}</SortableTh>
                        <th className="py-2 pl-2 text-right">{t("teamPrep.pools.colRemove")}</th>
                      </tr>
                    </thead>
                    <tbody>
                      {poolColSort.sorted.map((entry) => {
                        const rs = entry.riotStats;
                        const decided = rs ? rs.wins + rs.losses : 0;
                        const wrPct = decided > 0 && rs ? Math.round((rs.wins / decided) * 100) : null;
                        const isMasteryOnly = Boolean(
                          rs && rs.games === 0 && (rs.masteryPoints || 0) > 0
                        );

                        return (
                          <tr key={entry.id} className="border-b border-white/5">
                            <td className="py-2 pr-3 font-medium text-lo-beige">
                              <div className="flex items-center gap-2">
                                <img
                                  src={getChampIconUrl(entry.championId)}
                                  alt={champNameOf(entry.championId)}
                                  referrerPolicy="no-referrer"
                                  onError={(e) => handleChampIconError(e, entry.championId)}
                                  className="w-7 h-7 rounded object-cover"
                                />
                                <span>{champNameOf(entry.championId)}</span>
                              </div>
                            </td>
                            <td className="py-2 px-2">
                              <select aria-label={t('teamPrep.a11y.tier')}
                                value={entry.tier}
                                onChange={(e) =>
                                  updatePoolTier(
                                    selectedTeam.id,
                                    selectedPlayer.id,
                                    entry.id,
                                    e.target.value as PoolTier
                                  )
                                }
                                className="px-2 py-1 rounded bg-lo-deep border border-white/15 text-[11px] text-lo-beige"
                              >
                                {TIER_OPTIONS.map((o) => (
                                  <option key={o.id} value={o.id}>
                                    {t(o.label)}
                                  </option>
                                ))}
                              </select>
                            </td>
                            <td className="py-2 px-2 font-mono text-[11px] text-lo-silver">
                              <div className="flex flex-wrap gap-1">
                                {ROLES_ORDER.map((role) => {
                                  const on = entry.plausibleRoles.includes(role);
                                  return (
                                    <button
                                      key={role}
                                      type="button"
                                      title={on ? `Quitar ${role} de los roles posibles` : `Agregar ${role} como rol flex`}
                                      onClick={() => togglePoolEntryRole(selectedTeam.id, selectedPlayer.id, entry.id, role)}
                                      className={`px-1 py-0.5 rounded border text-[9px] cursor-pointer ${
                                        on ? 'border-cyan-400/50 bg-cyan-500/15 text-cyan-300' : 'border-white/10 text-lo-silver/75 hover:text-lo-beige'
                                      }`}
                                    >
                                      {role === 'SUPPORT' ? 'SUP' : role.slice(0, 3)}
                                    </button>
                                  );
                                })}
                              </div>
                            </td>
                            <td className="py-2 px-2 font-mono text-[11px] tabular-nums">
                              {rs ? (
                                isMasteryOnly ? (
                                  <div className="text-amber-300">
                                    {t("teamPrep.pools.masteryOnly")}
                                    <div className="text-[10px] text-lo-silver">
                                      M{rs.masteryLevel ?? '?'} ({Math.round((rs.masteryPoints || 0) / 1000)}k pts)
                                    </div>
                                  </div>
                                ) : (
                                  <div className="text-lo-beige" title={rs.byQueue ? (Object.entries(rs.byQueue) as Array<[string, { wins: number; losses: number }]>).map(([k, v]) => `${k}: ${v.wins}W-${v.losses}L`).join(' · ') : undefined}>
                                    {rs.games}J · {rs.wins}W-{rs.losses}L
                                    {wrPct !== null ? ` (${wrPct}%${rs.games < 5 ? ' · n<5' : ''})` : ''}
                                    {(rs.kda || rs.masteryPoints) && (
                                      <div className="text-[10px] text-lo-silver">
                                        {rs.kda ? `${rs.kda} KDA` : ''}
                                        {rs.kda && rs.masteryPoints ? ' · ' : ''}
                                        {rs.masteryPoints
                                          ? `${Math.round(rs.masteryPoints / 1000)}k pts`
                                          : ''}
                                      </div>
                                    )}
                                  </div>
                                )
                              ) : (
                                <span className="text-lo-silver">{t("teamPrep.pools.noSync")}</span>
                              )}
                              {entry.externalStats && (
                                <div className="text-[10px] text-sky-300" title={t("teamPrep.pools.importedTitle")}>
                                  {entry.externalStats.label}: {entry.externalStats.games}J · {entry.externalStats.wins}W-{entry.externalStats.losses}L
                                </div>
                              )}
                            </td>
                            <td className="py-2 px-2 text-[11px] text-lo-silver min-w-[160px] max-w-[260px]">
                              <textarea
                                defaultValue={entry.notes ?? ''}
                                key={`${entry.id}:${entry.updatedAt}`}
                                rows={Math.min(4, Math.max(1, Math.ceil((entry.notes ?? '').length / 28)))}
                                placeholder={t('teamPrep.pools.notePlaceholder')}
                                aria-label={t('teamPrep.pools.noteFor', { name: champNameOf(entry.championId) })}
                                data-testid="pool-note"
                                onBlur={(e) => {
                                  if (e.target.value !== (entry.notes ?? '')) updatePoolNotes(selectedTeam.id, selectedPlayer.id, entry.id, e.target.value);
                                }}
                                className="w-full resize-y px-1.5 py-1 rounded bg-black/30 border border-white/10 text-lo-beige focus:outline-none focus:border-lo-gold/50"
                              />
                            </td>
                            <td className="py-2 pl-2 text-right">
                              <button
                                type="button"
                                onClick={() =>
                                  removePoolEntry(selectedTeam.id, selectedPlayer.id, entry.id)
                                }
                                className="p-1.5 text-lo-silver hover:text-lo-red cursor-pointer"
                                aria-label={`Quitar ${champNameOf(entry.championId)} del pool`}
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </div>

            {selectedHighlights.length > 0 && (
              <div className="p-4 rounded-lg border border-amber-500/25 bg-amber-500/5 space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <div className="text-xs font-semibold text-amber-200">
                    {t("teamPrep.pools.histMastery")}
                  </div>
                  <span className="text-[10px] font-mono text-amber-300/80">
                    {t("teamPrep.pools.notCurrent")}
                  </span>
                </div>
                <div className="flex flex-wrap gap-2">
                  {selectedHighlights.slice(0, 8).map((h) => {
                    const champObj = champions.find(
                      (c) => c.id.toLowerCase() === h.championId.toLowerCase()
                    );
                    return (
                      <div
                        key={h.championId}
                        className="px-2.5 py-1.5 rounded border border-white/10 bg-black/30 flex items-center gap-2 text-[11px]"
                      >
                        <img
                          src={getChampIconUrl(h.championId)}
                          alt={champNameOf(h.championId)}
                          referrerPolicy="no-referrer"
                          onError={(e) => handleChampIconError(e, h.championId)}
                          className="w-5 h-5 rounded object-cover"
                        />
                        <span className="text-lo-beige">{champNameOf(h.championId)}</span>
                        <span className="font-mono text-lo-silver">
                          M{h.masteryLevel} · {Math.round(h.masteryPoints / 1000)}k
                        </span>
                        {champObj && (
                          <button
                            type="button"
                            onClick={() =>
                              addChampToPlayer(champObj, 'SITUATIONAL', t('teamPrep.pools.addedFromMastery'))
                            }
                            className="text-lo-gold hover:text-white font-mono cursor-pointer"
                            title={t("teamPrep.pools.addSituational")}
                          >
                            +Pool
                          </button>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* VISTA 2: POR EQUIPO */}
      {subView === 'TEAM' && selectedTeam && (
        <div className="p-4 rounded-lg border border-lo-border bg-[#060f19] space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-bold uppercase tracking-wider text-lo-gold">
              {t("teamPrep.pools.teamPool", { tag: selectedTeam.tag, name: selectedTeam.name })}
            </h3>
            <span className="text-[11px] font-mono text-lo-silver tabular-nums">
              {t("teamPrep.pools.uniqueChamps", { n: teamPoolRows.length })}
            </span>
          </div>
          {teamPoolRows.length === 0 ? (
            <p className="text-xs text-lo-silver py-6 text-center">
              No hay campeones cargados en el roster de este equipo.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse tabular-nums">
                <thead>
                  <tr className="border-b border-white/10 text-[11px] font-mono text-lo-silver">
                    <SortableTh sortKey="champion" state={teamColSort.state} onToggle={teamColSort.toggle} className="py-2 pr-3">{t("teamPrep.pools.colChampion")}</SortableTh>
                    <SortableTh sortKey="priority" state={teamColSort.state} onToggle={teamColSort.toggle} className="py-2 px-2">{t("teamPrep.pools.colMaxPriority")}</SortableTh>
                    <SortableTh sortKey="roles" state={teamColSort.state} onToggle={teamColSort.toggle} className="py-2 px-2">{t("teamPrep.pools.colRoles")}</SortableTh>
                    <SortableTh sortKey="players" state={teamColSort.state} onToggle={teamColSort.toggle} className="py-2 px-2">{t("teamPrep.pools.colPlayers")}</SortableTh>
                    <SortableTh sortKey="local" state={teamColSort.state} onToggle={teamColSort.toggle} className="py-2 px-2">{t("teamPrep.pools.colLocalHistory")}</SortableTh>
                    <SortableTh sortKey="riot" state={teamColSort.state} onToggle={teamColSort.toggle} className="py-2 px-2">{t("teamPrep.pools.colRiotRecent")}</SortableTh>
                  </tr>
                </thead>
                <tbody>
                  {teamColSort.sorted.map((row) => (
                    <tr key={row.championId} className="border-b border-white/5">
                      <td className="py-2 pr-3 font-medium text-lo-beige flex items-center gap-2">
                        <img
                          src={getChampIconUrl(row.championId)}
                          alt={champNameOf(row.championId)}
                          referrerPolicy="no-referrer"
                          onError={(e) => handleChampIconError(e, row.championId)}
                          className="w-6 h-6 rounded object-cover"
                        />
                        {champNameOf(row.championId)}
                      </td>
                      <td className="py-2 px-2 font-mono text-[11px] text-lo-gold">
                        {row.highestTier}
                        {row.isFlexInTeam ? ' · FLEX' : ''}
                      </td>
                      <td className="py-2 px-2 font-mono text-[11px] text-lo-silver">
                        {row.roles.join(' / ')}
                      </td>
                      <td className="py-2 px-2 text-lo-beige">{row.playerNames.join(', ')}</td>
                      <td className="py-2 px-2 font-mono text-[11px] text-lo-silver">
                        {row.loggedGames > 0
                          ? `${row.loggedGames}J (${row.winRatePct !== null ? `${row.winRatePct}% WR` : 'resultado N/D'})`
                          : 'Sin partidas registradas'}
                      </td>
                      <td className="py-2 px-2 font-mono text-[11px] text-cyan-300">
                        {row.riotGamesTotal !== null
                          ? row.riotGamesTotal > 0
                            ? `${row.riotGamesTotal}J`
                            : t('teamPrep.pools.masteryOnlyShort')
                          : '—'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* VISTA 3: POR ROL */}
      {subView === 'ROLE' && selectedTeam && (
        <div className="p-4 rounded-lg border border-lo-border bg-[#060f19] space-y-4">
          <div className="flex flex-wrap items-center gap-2">
            {ROLES_ORDER.map((r) => (
              <button
                key={r}
                type="button"
                onClick={() => setSelectedRoleFilter(r)}
                className={`px-3 py-1.5 rounded border text-xs font-mono cursor-pointer ${
                  selectedRoleFilter === r
                    ? 'border-lo-gold/50 bg-lo-gold/15 text-lo-gold'
                    : 'border-white/10 text-lo-silver'
                }`}
              >
                {r}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-2 text-[11px] text-lo-silver" data-testid="role-sort-bar">
            {([['player', t('teamPrep.pools.sortPlayer')], ['inRole', t('teamPrep.pools.sortInRole')], ['total', t('teamPrep.pools.sortTotal')]] as const).map(([k, label]) => (
              <button
                key={k}
                type="button"
                data-testid={`th-sort-${k}`}
                onClick={() => setRoleSort((st) => nextColumnSort(st, k))}
                className={`px-2 py-1 rounded border cursor-pointer ${roleSort.key === k ? 'border-lo-gold/50 text-lo-gold' : 'border-white/10 hover:text-lo-beige'}`}
              >
                {label} {roleSort.key === k ? (roleSort.dir === 'asc' ? '▲' : '▼') : '↕'}
              </button>
            ))}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {sortByColumn<RosterPlayer>(
              selectedTeam.roster.filter(
                (p) =>
                  p.position === selectedRoleFilter ||
                  p.pool.some((e) => e.plausibleRoles.includes(selectedRoleFilter))
              ),
              roleSort,
              {
                player: (p) => p.displayName.trim() || null,
                inRole: (p) => p.pool.filter((e) => e.primaryRole === selectedRoleFilter || e.plausibleRoles.includes(selectedRoleFilter)).length,
                total: (p) => p.pool.length,
              }
            ).map((player) => (
                <div
                  key={player.id}
                  className="p-3 rounded border border-white/10 bg-black/25 space-y-2 text-xs"
                >
                  <div className="font-semibold text-lo-beige flex items-center justify-between">
                    <span>
                      {player.displayName.trim() || 'Sin nombre'} ({player.position})
                    </span>
                    <span className="text-[11px] text-lo-silver tabular-nums">
                      {player.pool.filter((e) => e.primaryRole === selectedRoleFilter || e.plausibleRoles.includes(selectedRoleFilter)).length} en este rol · {player.pool.length} en total
                    </span>
                  </div>
                  <PoolChips
                    entries={player.pool.filter(
                      (e) => e.primaryRole === selectedRoleFilter || e.plausibleRoles.includes(selectedRoleFilter)
                    )}
                    masteries={player.riotAccount?.masteries}
                    champNameOf={champNameOf}
                    limit={8}
                  />
                </div>
              ))}
          </div>
        </div>
      )}

      {/* VISTA 4: SCOUTING RIVAL */}
      {subView === 'SCOUTING' && (
        <div className="p-4 rounded-lg border border-lo-border bg-[#060f19] space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-xs font-bold uppercase tracking-wider text-lo-gold">
                {t("teamPrep.pools.scoutCompare")}
              </h3>
              <p className="text-[11px] text-lo-silver">
                {ownTeam ? ownTeam.name : t('teamPrep.pools.noOwnTeam')} vs{' '}
                {rivalTeam ? rivalTeam.name : t('teamPrep.pools.noRivalTeam')}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 text-[11px] text-lo-silver" data-testid="scout-sort-bar">
            {([['role', t('teamPrep.pools.sortRole')], ['own', t('teamPrep.pools.sortOwn')], ['rival', t('teamPrep.pools.sortRival')], ['contested', t('teamPrep.pools.sortContested')], ['ownPool', t('teamPrep.pools.sortOwnPool')], ['rivalPool', t('teamPrep.pools.sortRivalPool')]] as const).map(([k, label]) => (
              <button
                key={k}
                type="button"
                data-testid={`th-sort-scout-${k}`}
                onClick={() => setScoutSort((st) => nextColumnSort(st, k))}
                className={`px-2 py-1 rounded border cursor-pointer ${scoutSort.key === k ? 'border-lo-gold/50 text-lo-gold' : 'border-white/10 hover:text-lo-beige'}`}
              >
                {label} {scoutSort.key === k ? (scoutSort.dir === 'asc' ? '▲' : '▼') : '↕'}
              </button>
            ))}
          </div>

          <div className="space-y-3">
            {sortByColumn<(typeof scoutingRows)[number]>(scoutingRows, scoutSort, {
              role: (r) => ROLES_ORDER.indexOf(r.role),
              own: (r) => r.ownPlayerName || null,
              rival: (r) => r.rivalPlayerName || null,
              contested: (r) => r.contestedChampions.length,
              ownPool: (r) => r.ownPool.length,
              rivalPool: (r) => r.rivalPool.length,
            }).map((row) => {
              const ownPlayer = ownTeam?.roster.find((p) => p.position === row.role && (p.displayName.trim() || 'Sin nombre') === (row.ownPlayerName || 'Sin nombre'));
              return (
                <section key={row.role} className="rounded-xl border border-white/10 bg-black/20 overflow-hidden">
                  <header className="flex items-center justify-between px-3 py-2 border-b border-white/10 bg-white/[0.03]">
                    <span className="text-[11px] font-bold uppercase tracking-wider text-lo-gold">{row.role}</span>
                    <span className="text-[11px] text-lo-silver">
                      {row.contestedChampions.length > 0
                        ? `${row.contestedChampions.length} en disputa`
                        : 'Sin campeones en disputa'}
                    </span>
                  </header>
                  <div className="grid grid-cols-1 lg:grid-cols-2 gap-px bg-white/5">
                    <div className="bg-[#060f19] p-3 space-y-2">
                      <div className="text-[11px] font-semibold text-lo-blue">
                        Propio · <span className="text-lo-beige">{row.ownPlayerName || 'Sin asignar'}</span>
                      </div>
                      <PoolChips entries={row.ownPool} masteries={ownPlayer?.riotAccount?.masteries} champNameOf={champNameOf} limit={6} emptyText={t("teamPrep.pools.emptyPool")} />
                    </div>
                    <div className="bg-[#060f19] p-3 space-y-2">
                      <div className="text-[11px] font-semibold text-lo-red">
                        Rival · <span className="text-lo-beige">{row.rivalPlayerName || 'Sin asignar'}</span>
                      </div>
                      <PoolChips entries={row.rivalPool} champNameOf={champNameOf} limit={6} emptyText="Sin scouting registrado" />
                    </div>
                  </div>
                  {(row.contestedChampions.length > 0 || row.rivalPriorityChampions.length > 0) && (
                    <footer className="px-3 py-2 border-t border-white/10 flex flex-wrap gap-x-5 gap-y-1.5 text-[11px]">
                      {row.contestedChampions.length > 0 && (
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="text-lo-silver">{t("teamPrep.pools.contested")}</span>
                          {row.contestedChampions.map((c) => (
                            <span key={c} className="px-1.5 py-0.5 rounded bg-amber-400/10 border border-amber-400/30 text-amber-200">{champNameOf(c)}</span>
                          ))}
                        </div>
                      )}
                      {row.rivalPriorityChampions.length > 0 && (
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="text-lo-silver">{t("teamPrep.pools.rivalPriority")}</span>
                          {row.rivalPriorityChampions.map((c) => (
                            <span key={c} className="px-1.5 py-0.5 rounded bg-lo-red/10 border border-lo-red/30 text-red-200">{champNameOf(c)}</span>
                          ))}
                        </div>
                      )}
                    </footer>
                  )}
                </section>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
