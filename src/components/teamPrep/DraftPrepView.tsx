/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * Draft Prep:
 *  - Preparación de series (Bo1 / Bo3 / Bo5) con modo Standard o Fearless Draft
 *  - Seguimiento acumulativo de campeones bloqueados por Fearless en la serie
 *  - Comparativa rápida de pools propios y rivales, bans objetivo y notas
 *  - Puente directo "Enviar al Sandbox" y captura del estado actual del Sandbox
 */

import React, { useMemo, useState } from 'react';
import { Check, ClipboardList, Copy, Lock, Play, Plus, Save, Trash2 } from 'lucide-react';
import { Champion, DraftState, Side } from '../../types';
import { getChampIconUrl, handleChampIconError } from '../../services/lolService';
import { getFearlessLockedChampions } from '../../teamPrep/sandboxBridge';
import { createId, ROLES_ORDER } from '../../teamPrep/storage';
import { sortPool } from '../../teamPrep/poolSort';
import { sortChamps, CHAMP_SORT_KEYS, type ChampSortKey } from '../../utils/championListSort';
import { useTranslation, type TranslationKey } from '../../i18n';
import {
  SeriesDraftMode,
  SeriesGamePrep,
  SeriesPrep,
  TeamPrepWorkspaceState,
} from '../../teamPrep/types';

interface DraftPrepViewProps {
  workspace: TeamPrepWorkspaceState;
  champions: Champion[];
  currentSandboxDraft: DraftState | null;
  onUpdateWorkspace: (updater: (prev: TeamPrepWorkspaceState) => TeamPrepWorkspaceState) => void;
  onLaunchGameInSandbox: (series: SeriesPrep, gameNumber: number) => void;
}

function buildGames(bestOf: 1 | 3 | 5, existing: SeriesGamePrep[] = []): SeriesGamePrep[] {
  const games: SeriesGamePrep[] = [];
  for (let i = 1; i <= bestOf; i++) {
    const prev = existing.find((g) => g.gameNumber === i);
    games.push(
      prev || {
        id: createId(`game_${i}`),
        gameNumber: i,
        ourSide: i % 2 === 1 ? 'BLUE' : 'RED',
        plannedBansBlue: [],
        plannedBansRed: [],
        targetEnemyChampions: [],
        keyMatchupNotes: '',
        sandboxSnapshot: null,
        linkedMatchId: null,
      }
    );
  }
  return games;
}

export default function DraftPrepView({
  workspace,
  champions,
  currentSandboxDraft,
  onUpdateWorkspace,
  onLaunchGameInSandbox,
}: DraftPrepViewProps) {
  const { t: tr } = useTranslation();
  const [title, setTitle] = useState('');
  const [bestOf, setBestOf] = useState<1 | 3 | 5>(3);
  const [mode, setMode] = useState<SeriesDraftMode>('FEARLESS');
  const [ownTeamId, setOwnTeamId] = useState<string>(
    workspace.activeOwnTeamId || workspace.teams.find((t) => t.sideType === 'OWN')?.id || ''
  );
  const [rivalTeamId, setRivalTeamId] = useState<string>(
    workspace.activeRivalTeamId || workspace.teams.find((t) => t.sideType === 'RIVAL')?.id || ''
  );
  const [banSearch, setBanSearch] = useState('');
  const [banSort, setBanSort] = useState<ChampSortKey>('ALPHA');
  const [banSortDesc, setBanSortDesc] = useState(true);
  const [banTarget, setBanTarget] = useState<'BLUE' | 'RED' | 'TARGET'>('RED');
  const [copiedSeries, setCopiedSeries] = useState(false);

  const activeSeries =
    workspace.series.find((s) => s.id === workspace.activeSeriesId) || workspace.series[0] || null;
  const activeGame =
    activeSeries?.games.find((g) => g.gameNumber === workspace.activeGameNumber) ||
    activeSeries?.games[0] ||
    null;

  const ownTeam = workspace.teams.find((t) => t.id === (activeSeries?.ownTeamId || ownTeamId)) || null;
  const rivalTeam = workspace.teams.find((t) => t.id === (activeSeries?.rivalTeamId || rivalTeamId)) || null;

  const fearlessLocked = useMemo(
    () =>
      activeSeries && activeGame
        ? getFearlessLockedChampions(activeSeries, activeGame.gameNumber, workspace.matches)
        : [],
    [activeSeries, activeGame, workspace.matches]
  );

  const champNameOf = (id: string) =>
    champions.find((c) => c.id.toLowerCase() === id.toLowerCase())?.name || id;

  const champMatches = useMemo(() => {
    const q = banSearch.trim().toLowerCase();
    if (q.length < 2) return [];
    const matched = champions.filter((c) => c.name.toLowerCase().includes(q) || c.id.toLowerCase().includes(q));
    return sortChamps(matched, banSort, banSortDesc, null).slice(0, 8);
  }, [champions, banSearch, banSort, banSortDesc]);

  const handleCreateSeries = (e: React.FormEvent) => {
    e.preventDefault();
    const own = workspace.teams.find((t) => t.id === ownTeamId);
    const rival = workspace.teams.find((t) => t.id === rivalTeamId);
    const seriesTitle =
      title.trim() ||
      tr('teamPrep.dp.defaultSeriesTitle', {
        own: own?.tag || tr('teamPrep.dp.ownTagFallback'),
        rival: rival?.tag || tr('teamPrep.dp.rivalTagFallback'),
        mode: mode === 'FEARLESS' ? tr('teamPrep.dp.modeFearlessShort') : tr('teamPrep.dp.modeStandardShort'),
      });
    const created: SeriesPrep = {
      id: createId('series'),
      title: seriesTitle,
      ownTeamId,
      rivalTeamId,
      bestOf,
      mode,
      scoutingSummary: '',
      games: buildGames(bestOf),
      updatedAt: new Date().toISOString(),
    };

    onUpdateWorkspace((prev) => ({
      ...prev,
      activeSeriesId: created.id,
      activeGameNumber: 1,
      activeOwnTeamId: ownTeamId || prev.activeOwnTeamId,
      activeRivalTeamId: rivalTeamId || prev.activeRivalTeamId,
      series: [created, ...prev.series],
    }));
    setTitle('');
  };

  const updateActiveSeries = (fn: (s: SeriesPrep) => SeriesPrep) => {
    if (!activeSeries) return;
    onUpdateWorkspace((prev) => ({
      ...prev,
      series: prev.series.map((s) =>
        s.id === activeSeries.id ? { ...fn(s), updatedAt: new Date().toISOString() } : s
      ),
    }));
  };

  const updateActiveGame = (fn: (g: SeriesGamePrep) => SeriesGamePrep) => {
    if (!activeGame) return;
    updateActiveSeries((s) => ({
      ...s,
      games: s.games.map((g) => (g.gameNumber === activeGame.gameNumber ? fn(g) : g)),
    }));
  };

  const addChampToGameList = (champId: string) => {
    if (!activeGame) return;
    updateActiveGame((g) => {
      if (banTarget === 'BLUE') {
        return {
          ...g,
          plannedBansBlue: Array.from(new Set([...g.plannedBansBlue, champId])).slice(0, 5),
        };
      }
      if (banTarget === 'RED') {
        return {
          ...g,
          plannedBansRed: Array.from(new Set([...g.plannedBansRed, champId])).slice(0, 5),
        };
      }
      return {
        ...g,
        targetEnemyChampions: Array.from(new Set([...g.targetEnemyChampions, champId])),
      };
    });
    setBanSearch('');
  };

  const captureSandboxIntoGame = () => {
    if (!currentSandboxDraft || !activeGame) return;
    updateActiveGame((g) => ({
      ...g,
      ourSide: currentSandboxDraft.playerSide,
      sandboxSnapshot: {
        bluePicks: currentSandboxDraft.bluePicks,
        redPicks: currentSandboxDraft.redPicks,
        blueBans: currentSandboxDraft.blueBans.filter(Boolean),
        redBans: currentSandboxDraft.redBans.filter(Boolean),
      },
    }));
  };

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Lista de series + creación */}
        <div className="lg:col-span-4 space-y-4">
          <form
            onSubmit={handleCreateSeries}
            className="p-4 rounded-lg border border-lo-border bg-[#060f19] space-y-3 text-xs"
          >
            <h3 className="text-xs font-bold uppercase tracking-wider text-lo-gold flex items-center gap-1.5">
              <Plus className="w-3.5 h-3.5" />
              {tr('teamPrep.dp.newSeriesHeading')}
            </h3>
            <input
              type="text"
              aria-label={tr('teamPrep.dp.seriesNamePlaceholder')} placeholder={tr('teamPrep.dp.seriesNamePlaceholder')}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="w-full px-2.5 py-1.5 rounded bg-lo-deep border border-white/15 text-lo-beige"
            />
            <div className="grid grid-cols-2 gap-2">
              <select aria-label={tr('teamPrep.dp.ownTeamOption')}
                value={ownTeamId}
                onChange={(e) => setOwnTeamId(e.target.value)}
                className="px-2 py-1.5 rounded bg-lo-deep border border-white/15 text-lo-beige"
              >
                <option value="">{tr('teamPrep.dp.ownTeamOption')}</option>
                {[...workspace.teams]
                  .filter((t) => t.sideType === 'OWN')
                  .sort((a, b) => a.name.localeCompare(b.name))
                  .map((t) => (
                    <option key={t.id} value={t.id}>
                      [{t.tag}] {t.name}
                    </option>
                  ))}
              </select>
              <select aria-label={tr('teamPrep.dp.rivalTeamOption')}
                value={rivalTeamId}
                onChange={(e) => setRivalTeamId(e.target.value)}
                className="px-2 py-1.5 rounded bg-lo-deep border border-white/15 text-lo-beige"
              >
                <option value="">{tr('teamPrep.dp.rivalTeamOption')}</option>
                {[...workspace.teams]
                  .filter((t) => t.sideType === 'RIVAL')
                  .sort((a, b) => a.name.localeCompare(b.name))
                  .map((t) => (
                    <option key={t.id} value={t.id}>
                      [{t.tag}] {t.name}
                    </option>
                  ))}
              </select>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <select aria-label={tr('teamPrep.a11y.bestOf')}
                value={bestOf}
                onChange={(e) => setBestOf(Number(e.target.value) as 1 | 3 | 5)}
                className="px-2 py-1.5 rounded bg-lo-deep border border-white/15 text-lo-beige font-mono"
              >
                <option value={1}>Bo1</option>
                <option value={3}>Bo3</option>
                <option value={5}>Bo5</option>
              </select>
              <select aria-label={tr('teamPrep.a11y.mode')}
                value={mode}
                onChange={(e) => setMode(e.target.value as SeriesDraftMode)}
                className="px-2 py-1.5 rounded bg-lo-deep border border-white/15 text-lo-beige font-mono"
              >
                <option value="FEARLESS">{tr('teamPrep.dp.fearlessDraft')}</option>
                <option value="STANDARD">{tr('teamPrep.dp.standardDraft')}</option>
              </select>
            </div>
            <button
              type="submit"
              className="w-full py-2 rounded bg-lo-gold text-lo-deep font-bold uppercase tracking-wider text-[11px] hover:bg-white transition-colors cursor-pointer"
            >
              {tr('teamPrep.dp.createSeries')}
            </button>
          </form>

          <div className="p-4 rounded-lg border border-lo-border bg-[#060f19] space-y-2">
            <h3 className="text-xs font-bold uppercase tracking-wider text-lo-silver">
              {tr('teamPrep.dp.savedSeries', { n: workspace.series.length })}
            </h3>
            {workspace.series.length === 0 ? (
              <p className="text-xs text-lo-silver/70">
                {tr('teamPrep.dp.noSeries')}
              </p>
            ) : (
              <div className="space-y-1.5">
                {workspace.series.map((s) => {
                  const active = activeSeries?.id === s.id;
                  return (
                    <div
                      key={s.id}
                      className={`p-2.5 rounded border flex items-center justify-between gap-2 text-xs ${
                        active
                          ? 'border-lo-gold/50 bg-lo-gold/10'
                          : 'border-white/10 bg-black/20'
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() =>
                          onUpdateWorkspace((prev) => ({
                            ...prev,
                            activeSeriesId: s.id,
                            activeGameNumber: 1,
                            activeOwnTeamId: s.ownTeamId || prev.activeOwnTeamId,
                            activeRivalTeamId: s.rivalTeamId || prev.activeRivalTeamId,
                          }))
                        }
                        className="flex-1 text-left min-w-0 cursor-pointer"
                      >
                        <div className="font-semibold text-lo-beige truncate">{s.title}</div>
                        <div className="text-[10px] font-mono text-lo-silver">
                          Bo{s.bestOf} · {s.mode}
                        </div>
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          onUpdateWorkspace((prev) => ({
                            ...prev,
                            series: prev.series.filter((x) => x.id !== s.id),
                            activeSeriesId:
                              prev.activeSeriesId === s.id ? null : prev.activeSeriesId,
                          }))
                        }
                        className="p-1.5 text-lo-silver hover:text-lo-red cursor-pointer"
                        aria-label={tr('teamPrep.dp.deleteSeriesAria', { title: s.title })}
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        {/* Workspace de la serie activa */}
        <div className="lg:col-span-8 space-y-5">
          {activeSeries && activeGame ? (
            <>
              <div className="p-4 rounded-lg border border-lo-border bg-[#060f19] space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 pb-3">
                  <div>
                    <div className="flex items-center gap-2">
                      <ClipboardList className="w-4 h-4 text-lo-gold" />
                      <h3 className="text-sm font-bold text-lo-beige">{activeSeries.title}</h3>
                    </div>
                    <div className="text-[11px] font-mono text-lo-silver mt-0.5">
                      {tr('teamPrep.dp.seriesHeaderLine', { own: ownTeam?.name || tr('teamPrep.dp.ownTeamFallback'), rival: rivalTeam?.name || tr('teamPrep.dp.rivalUnassigned'), bo: activeSeries.bestOf })}
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <select
                      aria-label={tr('teamPrep.dp.seriesFormatAria')}
                      value={activeSeries.bestOf}
                      onChange={(e) => {
                        const nextBo = Number(e.target.value) as 1 | 3 | 5;
                        onUpdateWorkspace((prev) => ({
                          ...prev,
                          activeGameNumber: Math.min(prev.activeGameNumber, nextBo),
                          series: prev.series.map((s) =>
                            s.id === activeSeries.id
                              ? {
                                  ...s,
                                  bestOf: nextBo,
                                  games: buildGames(nextBo, s.games),
                                  updatedAt: new Date().toISOString(),
                                }
                              : s
                          ),
                        }));
                      }}
                      className="px-2.5 py-1.5 rounded bg-lo-deep border border-white/15 text-xs font-mono text-lo-beige"
                    >
                      <option value={1}>Bo1</option>
                      <option value={3}>Bo3</option>
                      <option value={5}>Bo5</option>
                    </select>
                    <select aria-label={tr('teamPrep.a11y.mode')}
                      value={activeSeries.mode}
                      onChange={(e) =>
                        updateActiveSeries((s) => ({
                          ...s,
                          mode: e.target.value as SeriesDraftMode,
                        }))
                      }
                      className="px-2.5 py-1.5 rounded bg-lo-deep border border-white/15 text-xs font-mono text-lo-gold"
                    >
                      <option value="FEARLESS">{tr('teamPrep.dp.fearlessDraft')}</option>
                      <option value="STANDARD">{tr('teamPrep.dp.standardDraft')}</option>
                    </select>
                    <button
                      type="button"
                      onClick={() => {
                        const lines = [
                          `## ${activeSeries.title} (Bo${activeSeries.bestOf} · ${activeSeries.mode})`,
                          tr('teamPrep.dp.md.teams', { own: ownTeam?.name || tr('teamPrep.dp.ownTeamFallback'), rival: rivalTeam?.name || tr('teamPrep.dp.md.rivalFallback') }),
                          activeSeries.scoutingSummary ? tr('teamPrep.dp.md.scouting', { text: activeSeries.scoutingSummary }) : '',
                          ...activeSeries.games.map(g => [
                            `\n${tr('teamPrep.dp.md.game', { n: g.gameNumber, side: g.ourSide })}`,
                            tr('teamPrep.dp.md.bansBlue', { list: g.plannedBansBlue.map(champNameOf).join(', ') || '—' }),
                            tr('teamPrep.dp.md.bansRed', { list: g.plannedBansRed.map(champNameOf).join(', ') || '—' }),
                            tr('teamPrep.dp.md.targets', { list: g.targetEnemyChampions.map(champNameOf).join(', ') || '—' }),
                            g.keyMatchupNotes ? tr('teamPrep.dp.md.notes', { text: g.keyMatchupNotes }) : '',
                          ].filter(Boolean).join('\n')),
                        ].filter(Boolean).join('\n');
                        navigator.clipboard?.writeText(lines).then(() => {
                          setCopiedSeries(true);
                          setTimeout(() => setCopiedSeries(false), 1800);
                        }).catch(() => {});
                      }}
                      className="px-2.5 py-1.5 rounded border border-white/15 bg-white/5 hover:border-lo-gold/50 text-xs font-mono text-lo-silver hover:text-lo-gold flex items-center gap-1.5 cursor-pointer transition-colors"
                      title={tr('teamPrep.dp.copyPlanTitle')}
                    >
                      {copiedSeries ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                      {copiedSeries ? tr('teamPrep.dp.copied') : tr('teamPrep.dp.export')}
                    </button>
                    <button
                      type="button"
                      onClick={() => onLaunchGameInSandbox(activeSeries, activeGame.gameNumber)}
                      className="px-3.5 py-1.5 rounded bg-lo-gold text-lo-deep text-xs font-bold uppercase tracking-wider hover:bg-white transition-colors flex items-center gap-1.5 cursor-pointer"
                    >
                      <Play className="w-3.5 h-3.5" />
                      {tr('teamPrep.dp.openGameInSandbox', { n: activeGame.gameNumber })}
                    </button>
                  </div>
                </div>

                {/* Tabs Juego 1..N */}
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5">
                    {activeSeries.games.map((g) => (
                      <button
                        key={g.id}
                        type="button"
                        onClick={() =>
                          onUpdateWorkspace((prev) => ({
                            ...prev,
                            activeGameNumber: g.gameNumber,
                          }))
                        }
                        className={`px-3 py-1.5 rounded border text-xs font-mono cursor-pointer ${
                          activeGame.gameNumber === g.gameNumber
                            ? 'border-lo-gold/60 bg-lo-gold/15 text-lo-gold'
                            : 'border-white/10 text-lo-silver hover:text-white'
                        }`}
                      >
                        {tr('teamPrep.dp.gameTab', { n: g.gameNumber, side: g.ourSide === 'BLUE' ? tr('teamPrep.dp.sideBlue') : tr('teamPrep.dp.sideRed') })}
                      </button>
                    ))}
                  </div>

                  <div className="flex items-center gap-2 text-xs">
                    <span className="text-lo-silver">{tr('teamPrep.dp.ourSide')}</span>
                    <button
                      type="button"
                      onClick={() =>
                        updateActiveGame((g) => ({
                          ...g,
                          ourSide: g.ourSide === 'BLUE' ? 'RED' : 'BLUE',
                        }))
                      }
                      className={`px-2.5 py-1 rounded border font-mono text-[11px] cursor-pointer ${
                        activeGame.ourSide === 'BLUE'
                          ? 'border-lo-blue/50 text-lo-blue bg-lo-blue/10'
                          : 'border-lo-red/50 text-lo-red bg-lo-red/10'
                      }`}
                    >
                      {activeGame.ourSide === 'BLUE' ? 'BLUE (B1)' : 'RED (R5)'}
                    </button>
                    {currentSandboxDraft && (
                      <button
                        type="button"
                        onClick={captureSandboxIntoGame}
                        className="px-2.5 py-1 rounded border border-white/15 text-lo-beige hover:border-lo-gold text-[11px] flex items-center gap-1 cursor-pointer"
                      >
                        <Save className="w-3 h-3" />
                        {tr('teamPrep.dp.captureBoard')}
                      </button>
                    )}
                  </div>
                </div>

                {/* Tracker Fearless Draft */}
                {activeSeries.mode === 'FEARLESS' && (
                  <div className="p-3 rounded border border-amber-500/30 bg-amber-500/5 space-y-1.5 text-xs">
                    <div className="flex items-center justify-between">
                      <span className="font-semibold text-amber-200 flex items-center gap-1.5">
                        <Lock className="w-3.5 h-3.5" />
                        {tr('teamPrep.dp.fearlessTracker', { n: activeGame.gameNumber })}
                      </span>
                      <span className="font-mono text-[11px] text-amber-300 tabular-nums">
                        {tr('teamPrep.dp.lockedCount', { n: fearlessLocked.length })}
                      </span>
                    </div>
                    {fearlessLocked.length === 0 ? (
                      <p className="text-[11px] text-lo-silver">
                        {tr('teamPrep.dp.noLocks')}
                      </p>
                    ) : (
                      <div className="flex flex-wrap gap-1.5">
                        {fearlessLocked.map((f) => (
                          <span
                            key={f.championId}
                            className="px-2 py-0.5 rounded border border-amber-400/30 bg-black/30 text-[11px] font-mono text-amber-200 flex items-center gap-1.5"
                          >
                            <img
                              src={getChampIconUrl(f.championId)}
                              alt={champNameOf(f.championId)}
                              referrerPolicy="no-referrer"
                              onError={(e) => handleChampIconError(e, f.championId)}
                              className="w-4 h-4 rounded-sm"
                            />
                            {champNameOf(f.championId)} · J{f.usedInGame}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>
                )}

                {/* Planificador de bans / prioridades */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
                  <div className="p-3 rounded border border-white/10 bg-black/25 space-y-2">
                    <div className="font-semibold text-lo-beige">
                      {tr('teamPrep.dp.banPlanHeading')}
                    </div>
                    <div className="flex gap-1.5">
                      {(
                        [
                          { id: 'RED', label: tr('teamPrep.dp.optBanRed') },
                          { id: 'BLUE', label: tr('teamPrep.dp.optBanBlue') },
                          { id: 'TARGET', label: tr('teamPrep.dp.optTarget') },
                        ] as const
                      ).map((opt) => (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => setBanTarget(opt.id)}
                          className={`px-2 py-1 rounded border text-[10px] font-mono cursor-pointer ${
                            banTarget === opt.id
                              ? 'border-lo-gold text-lo-gold bg-lo-gold/10'
                              : 'border-white/10 text-lo-silver'
                          }`}
                        >
                          {opt.label}
                        </button>
                      ))}
                    </div>
                    <div className="flex items-center gap-1.5">
                      <div className="relative flex-1">
                        <input
                          type="text"
                          aria-label={tr('teamPrep.dp.searchChampPlaceholder')} placeholder={tr('teamPrep.dp.searchChampPlaceholder')}
                          value={banSearch}
                          onChange={(e) => setBanSearch(e.target.value)}
                          className="w-full px-2.5 py-1.5 rounded bg-lo-deep border border-white/15 text-lo-beige font-mono"
                        />
                        {champMatches.length > 0 && (
                          <div className="absolute z-20 mt-1 w-full bg-lo-deep border border-white/20 rounded shadow-xl max-h-40 overflow-y-auto" data-testid="dp-ban-matches">
                            {champMatches.map((c) => (
                              <button
                                key={c.id}
                                type="button"
                                onClick={() => addChampToGameList(c.id)}
                                className="w-full px-2.5 py-1.5 text-left text-xs hover:bg-white/10 flex items-center gap-2 cursor-pointer"
                              >
                                <img src={getChampIconUrl(c.id)} alt={c.name} referrerPolicy="no-referrer" onError={(e) => handleChampIconError(e, c.id)} className="w-5 h-5 rounded" />
                                {c.name}
                              </button>
                            ))}
                          </div>
                        )}
                      </div>
                      <select
                        data-testid="dp-ban-sort"
                        value={banSort}
                        onChange={(e) => { setBanSort(e.target.value as ChampSortKey); setBanSortDesc(true); }}
                        aria-label={tr('board.sortBy')}
                        title={tr('board.sortBy')}
                        className="px-2 py-1.5 rounded bg-lo-deep border border-white/15 text-[11px] text-lo-beige"
                      >
                        {CHAMP_SORT_KEYS.map((k) => (
                          <option key={k} value={k}>{tr(`board.sort.${k}` as TranslationKey)}</option>
                        ))}
                      </select>
                      <button
                        type="button"
                        data-testid="dp-ban-sort-dir"
                        onClick={() => setBanSortDesc((d) => !d)}
                        aria-label={tr('board.reverseOrder')}
                        title={tr('board.reverseOrder')}
                        className="px-2 py-1.5 rounded border border-white/15 text-lo-silver hover:text-lo-beige cursor-pointer"
                      >
                        {banSortDesc ? '↓' : '↑'}
                      </button>
                    </div>

                    <div className="space-y-2 pt-1 text-[11px]">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="font-mono text-lo-blue">{tr('teamPrep.dp.bansBlueLabel')}</span>
                        {activeGame.plannedBansBlue.length > 0 ? (
                          activeGame.plannedBansBlue.map((cid) => (
                            <span
                              key={cid}
                              className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-lo-blue/10 border border-lo-blue/30 text-lo-beige font-mono text-[10px]"
                            >
                              {champNameOf(cid)}
                              <button
                                type="button"
                                aria-label={tr('teamPrep.dp.removeBlueBan', { champ: champNameOf(cid) })}
                                onClick={() =>
                                  updateActiveGame((g) => ({
                                    ...g,
                                    plannedBansBlue: g.plannedBansBlue.filter((x) => x !== cid),
                                  }))
                                }
                                className="text-lo-silver hover:text-lo-red cursor-pointer"
                              >
                                ×
                              </button>
                            </span>
                          ))
                        ) : (
                          <span className="text-lo-silver">{tr('teamPrep.dp.none')}</span>
                        )}
                      </div>
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="font-mono text-lo-red">{tr('teamPrep.dp.bansRedLabel')}</span>
                        {activeGame.plannedBansRed.length > 0 ? (
                          activeGame.plannedBansRed.map((cid) => (
                            <span
                              key={cid}
                              className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-lo-red/10 border border-lo-red/30 text-lo-beige font-mono text-[10px]"
                            >
                              {champNameOf(cid)}
                              <button
                                type="button"
                                aria-label={tr('teamPrep.dp.removeRedBan', { champ: champNameOf(cid) })}
                                onClick={() =>
                                  updateActiveGame((g) => ({
                                    ...g,
                                    plannedBansRed: g.plannedBansRed.filter((x) => x !== cid),
                                  }))
                                }
                                className="text-lo-silver hover:text-lo-red cursor-pointer"
                              >
                                ×
                              </button>
                            </span>
                          ))
                        ) : (
                          <span className="text-lo-silver">{tr('teamPrep.dp.none')}</span>
                        )}
                      </div>
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="font-mono text-lo-gold">{tr('teamPrep.dp.focusLabel')}</span>
                        {activeGame.targetEnemyChampions.length > 0 ? (
                          activeGame.targetEnemyChampions.map((cid) => (
                            <span
                              key={cid}
                              className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-lo-gold/10 border border-lo-gold/30 text-lo-beige font-mono text-[10px]"
                            >
                              {champNameOf(cid)}
                              <button
                                type="button"
                                aria-label={tr('teamPrep.dp.removeFocus', { champ: champNameOf(cid) })}
                                onClick={() =>
                                  updateActiveGame((g) => ({
                                    ...g,
                                    targetEnemyChampions: g.targetEnemyChampions.filter((x) => x !== cid),
                                  }))
                                }
                                className="text-lo-silver hover:text-lo-red cursor-pointer"
                              >
                                ×
                              </button>
                            </span>
                          ))
                        ) : (
                          <span className="text-lo-silver">{tr('teamPrep.dp.none')}</span>
                        )}
                      </div>
                    </div>
                  </div>

                  <div className="p-3 rounded border border-white/10 bg-black/25 space-y-2">
                    <div className="font-semibold text-lo-beige">{tr('teamPrep.dp.tacticalNotes')}</div>
                    <textarea
                      rows={5}
                      placeholder={tr('teamPrep.dp.tacticalNotesPlaceholder')}
                      value={activeGame.keyMatchupNotes}
                      onChange={(e) =>
                        updateActiveGame((g) => ({ ...g, keyMatchupNotes: e.target.value }))
                      }
                      className="w-full px-2.5 py-1.5 rounded bg-lo-deep border border-white/15 text-xs text-lo-beige"
                    />
                    {activeGame.sandboxSnapshot && (
                      <div className="text-[11px] font-mono text-emerald-300">
                        {tr('teamPrep.dp.snapshotSaved', {
                          blue: activeGame.sandboxSnapshot.bluePicks.filter((p) => p.championId).length,
                          red: activeGame.sandboxSnapshot.redPicks.filter((p) => p.championId).length,
                        })}
                      </div>
                    )}
                  </div>
                </div>
              </div>

              {/* Resumen rápido de pools propio vs rival */}
              <div className="p-4 rounded-lg border border-lo-border bg-[#060f19] space-y-3">
                <h4 className="text-xs font-bold uppercase tracking-wider text-lo-gold">
                  {tr('teamPrep.dp.poolsHeading')}
                </h4>
                <div className="grid grid-cols-1 md:grid-cols-5 gap-2.5 text-xs">
                  {ROLES_ORDER.map((role) => {
                    const ownP = ownTeam?.roster.find((p) => p.position === role && p.isStarter);
                    const rivP = rivalTeam?.roster.find((p) => p.position === role && p.isStarter);
                    return (
                      <div key={role} className="p-2.5 rounded border border-white/10 bg-black/25 space-y-1.5">
                        <div className="font-mono font-bold text-lo-gold">{role}</div>
                        <div className="text-[11px]">
                          <span className="text-lo-blue">{ownP?.displayName || tr('teamPrep.dp.ownFallback')}: </span>
                          <span className="text-lo-silver">
                            {ownP?.pool.length
                              ? sortPool(ownP.pool, 'MOST_PLAYED', true, champNameOf).slice(0, 4).map((e) => champNameOf(e.championId)).join(', ')
                              : tr('teamPrep.dp.noPool')}
                          </span>
                        </div>
                        <div className="text-[11px]">
                          <span className="text-lo-red">{rivP?.displayName || tr('teamPrep.dp.rivalFallback')}: </span>
                          <span className="text-lo-silver">
                            {rivP?.pool.length
                              ? sortPool(rivP.pool, 'MOST_PLAYED', true, champNameOf).slice(0, 4).map((e) => champNameOf(e.championId)).join(', ')
                              : tr('teamPrep.dp.noScouting')}
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </>
          ) : (
            <div className="p-10 rounded-lg border border-lo-border bg-[#060f19] text-center space-y-2">
              <ClipboardList className="w-7 h-7 text-lo-silver/40 mx-auto" />
              <p className="text-xs text-lo-silver">
                {tr('teamPrep.dp.selectSeries')}
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
