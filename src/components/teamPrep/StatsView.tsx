/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * Stats:
 *  - 3 vistas accionables para preparación de draft: Pools | Scouting | Matches
 *  - Solo muestra cifras derivadas de datos reales cargados por el usuario; nunca inventa métricas.
 */

import React, { useMemo, useState } from 'react';
import { BarChart3 } from 'lucide-react';
import { Champion } from '../../types';
import { getChampIconUrl, handleChampIconError } from '../../services/lolService';
import {
  aggregateMatchHistoryStats,
  aggregateTeamPoolStats,
  buildScoutingComparison,
} from '../../teamPrep/statsAggregator';
import { TeamPrepWorkspaceState } from '../../teamPrep/types';
import { useTranslation } from '../../i18n';

interface StatsViewProps {
  workspace: TeamPrepWorkspaceState;
  champions: Champion[];
}

type StatsTab = 'POOLS' | 'SCOUTING' | 'MATCHES';

export default function StatsView({ workspace, champions }: StatsViewProps) {
  const { t: tr } = useTranslation();
  const [tab, setTab] = useState<StatsTab>('POOLS');

  const ownTeam = workspace.teams.find((t) => t.id === workspace.activeOwnTeamId) || null;
  const rivalTeam = workspace.teams.find((t) => t.id === workspace.activeRivalTeamId) || null;

  const poolStats = useMemo(
    () => aggregateTeamPoolStats(ownTeam, workspace.matches),
    [ownTeam, workspace.matches]
  );
  const scoutingRows = useMemo(
    () => buildScoutingComparison(ownTeam, rivalTeam),
    [ownTeam, rivalTeam]
  );
  const matchSummary = useMemo(
    () => aggregateMatchHistoryStats(workspace),
    [workspace]
  );

  const champNameOf = (id: string) =>
    champions.find((c) => c.id.toLowerCase() === id.toLowerCase())?.name || id;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3 p-3.5 rounded-lg border border-lo-border bg-[#060f19]">
        <div className="flex items-center gap-1.5">
          {(
            [
              { id: 'POOLS', label: tr('teamPrep.stats.tabPools') },
              { id: 'SCOUTING', label: tr('teamPrep.stats.tabScouting') },
              { id: 'MATCHES', label: tr('teamPrep.stats.tabMatches') },
            ] as { id: StatsTab; label: string }[]
          ).map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={`px-3 py-1.5 rounded border text-xs font-medium cursor-pointer ${
                tab === t.id
                  ? 'border-lo-gold/50 bg-lo-gold/12 text-lo-gold'
                  : 'border-white/10 text-lo-silver hover:text-white'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
        <span className="text-[11px] font-mono text-lo-silver">
          {tr('teamPrep.stats.realLocalFigures')}
        </span>
      </div>

      {/* POOLS */}
      {tab === 'POOLS' && (
        <div className="p-4 rounded-lg border border-lo-border bg-[#060f19] space-y-3">
          <h3 className="text-xs font-bold uppercase tracking-wider text-lo-gold">
            {tr('teamPrep.stats.poolsHeading', { team: ownTeam?.name || tr('teamPrep.stats.noActiveTeam') })}
          </h3>
          {poolStats.length === 0 ? (
            <div className="py-10 text-center text-xs text-lo-silver">
              {tr('teamPrep.stats.poolsEmpty')}
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse tabular-nums">
                <thead>
                  <tr className="border-b border-white/10 text-[11px] font-mono text-lo-silver">
                    <th className="py-2 pr-3">{tr('teamPrep.stats.colChampion')}</th>
                    <th className="py-2 px-2">{tr('teamPrep.stats.colTier')}</th>
                    <th className="py-2 px-2">{tr('teamPrep.stats.colRoles')}</th>
                    <th className="py-2 px-2">{tr('teamPrep.stats.colFlex')}</th>
                    <th className="py-2 px-2">{tr('teamPrep.stats.colLocal')}</th>
                    <th className="py-2 px-2">{tr('teamPrep.stats.colLocalWr')}</th>
                    <th className="py-2 pl-2">{tr('teamPrep.stats.colRiotApi')}</th>
                  </tr>
                </thead>
                <tbody>
                  {poolStats.map((row) => (
                    <tr key={row.championId} className="border-b border-white/5">
                      <td className="py-2 pr-3 font-medium text-lo-beige flex items-center gap-2">
                        <img
                          src={getChampIconUrl(row.championId)}
                          alt={champNameOf(row.championId)}
                          referrerPolicy="no-referrer"
                          onError={(e) => handleChampIconError(e, row.championId)}
                          className="w-6 h-6 rounded"
                        />
                        {champNameOf(row.championId)}
                      </td>
                      <td className="py-2 px-2 font-mono text-lo-gold">{row.highestTier}</td>
                      <td className="py-2 px-2 font-mono text-lo-silver">{row.roles.join('/')}</td>
                      <td className="py-2 px-2 font-mono">{row.isFlexInTeam ? tr('teamPrep.stats.yes') : tr('teamPrep.stats.no')}</td>
                      <td className="py-2 px-2 font-mono">{row.loggedGames}</td>
                      <td className="py-2 px-2 font-mono">
                        {row.winRatePct !== null ? `${row.winRatePct}%` : tr('teamPrep.stats.na')}
                      </td>
                      <td className="py-2 pl-2 font-mono text-lo-silver">
                        {row.riotGamesTotal !== null
                          ? row.riotGamesTotal > 0
                            ? tr('teamPrep.stats.riotGames', { n: row.riotGamesTotal })
                            : tr('teamPrep.stats.riotMasteryOnly')
                          : tr('teamPrep.stats.noSync')}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* SCOUTING */}
      {tab === 'SCOUTING' && (
        <div className="p-4 rounded-lg border border-lo-border bg-[#060f19] space-y-3">
          <h3 className="text-xs font-bold uppercase tracking-wider text-lo-gold">
            {tr('teamPrep.stats.scoutingHeading', { own: ownTeam?.name || tr('teamPrep.stats.ownFallback'), rival: rivalTeam?.name || tr('teamPrep.stats.rivalFallback') })}
          </h3>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse tabular-nums">
              <thead>
                <tr className="border-b border-white/10 text-[11px] font-mono text-lo-silver">
                  <th className="py-2 pr-3">{tr('teamPrep.stats.colRole')}</th>
                  <th className="py-2 px-2">{tr('teamPrep.stats.colOwn')}</th>
                  <th className="py-2 px-2">{tr('teamPrep.stats.colOwnPool')}</th>
                  <th className="py-2 px-2">{tr('teamPrep.stats.colRival')}</th>
                  <th className="py-2 px-2">{tr('teamPrep.stats.colRivalScouting')}</th>
                  <th className="py-2 pl-2">{tr('teamPrep.stats.colOverlap')}</th>
                </tr>
              </thead>
              <tbody>
                {scoutingRows.map((row) => (
                  <tr key={row.role} className="border-b border-white/5">
                    <td className="py-2.5 pr-3 font-mono font-bold text-lo-gold">{row.role}</td>
                    <td className="py-2.5 px-2 text-lo-blue">{row.ownPlayerName || '—'}</td>
                    <td className="py-2.5 px-2 font-mono">{row.ownPool.length}</td>
                    <td className="py-2.5 px-2 text-lo-red">{row.rivalPlayerName || '—'}</td>
                    <td className="py-2.5 px-2 font-mono">{row.rivalPool.length}</td>
                    <td className="py-2.5 pl-2 text-lo-beige">
                      {row.contestedChampions.length > 0
                        ? row.contestedChampions.map(champNameOf).join(', ')
                        : tr('teamPrep.stats.none')}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* MATCHES */}
      {tab === 'MATCHES' && (
        <div className="space-y-4">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3 tabular-nums">
            <div className="p-3.5 rounded-lg border border-lo-border bg-[#060f19]">
              <div className="text-[10px] font-mono uppercase text-lo-silver">{tr('teamPrep.stats.playedMatches')}</div>
              <div className="text-xl font-bold font-mono text-lo-beige mt-1">
                {matchSummary.playedMatchesCount}
              </div>
              <div className="text-[11px] text-lo-silver font-mono mt-0.5">
                {tr('teamPrep.stats.scrimOfficial', { scrims: matchSummary.scrimCount, official: matchSummary.officialCount })}
              </div>
            </div>
            <div className="p-3.5 rounded-lg border border-lo-border bg-[#060f19]">
              <div className="text-[10px] font-mono uppercase text-lo-silver">{tr('teamPrep.stats.decidedBalance')}</div>
              <div className="text-xl font-bold font-mono text-lo-gold mt-1">
                {matchSummary.wins}W - {matchSummary.losses}L
              </div>
              <div className="text-[11px] text-lo-silver font-mono mt-0.5">
                {matchSummary.winRatePct !== null
                  ? tr('teamPrep.stats.wrVerified', { pct: matchSummary.winRatePct, n: matchSummary.verifiedMatchesCount })
                  : tr('teamPrep.stats.noResults')}
              </div>
            </div>
            <div className="p-3.5 rounded-lg border border-lo-border bg-[#060f19]">
              <div className="text-[10px] font-mono uppercase text-lo-silver">{tr('teamPrep.stats.savedDrafts')}</div>
              <div className="text-xl font-bold font-mono text-cyan-300 mt-1">
                {matchSummary.savedDraftsCount}
              </div>
              <div className="text-[11px] text-lo-silver font-mono mt-0.5">
                {tr('teamPrep.stats.notCountedAsMatches')}
              </div>
            </div>
            <div className="p-3.5 rounded-lg border border-lo-border bg-[#060f19]">
              <div className="text-[10px] font-mono uppercase text-lo-silver">{tr('teamPrep.stats.roflUnparsed')}</div>
              <div className="text-xl font-bold font-mono text-amber-300 mt-1">
                {matchSummary.roflUnparsedCount}
              </div>
              <div className="text-[11px] text-lo-silver font-mono mt-0.5">
                {tr('teamPrep.stats.binaryParserPending')}
              </div>
            </div>
          </div>

          <div className="p-4 rounded-lg border border-lo-border bg-[#060f19]">
            <h3 className="text-xs font-bold uppercase tracking-wider text-lo-gold mb-3 flex items-center gap-1.5">
              <BarChart3 className="w-3.5 h-3.5" />
              {tr('teamPrep.stats.presenceHeading')}
            </h3>
            {matchSummary.byChampion.length === 0 ? (
              <p className="text-xs text-lo-silver py-6 text-center">
                {tr('teamPrep.stats.noChampsInHistory')}
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs border-collapse tabular-nums">
                  <thead>
                    <tr className="border-b border-white/10 text-[11px] font-mono text-lo-silver">
                      <th className="py-2 pr-3">{tr('teamPrep.stats.colChampion')}</th>
                      <th className="py-2 px-2">{tr('teamPrep.stats.colPicks')}</th>
                      <th className="py-2 px-2">{tr('teamPrep.stats.colBans')}</th>
                      <th className="py-2 px-2">{tr('teamPrep.stats.colWL')}</th>
                      <th className="py-2 pl-2">{tr('teamPrep.stats.colWinRate')}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {matchSummary.byChampion.map((row) => (
                      <tr key={row.championId} className="border-b border-white/5">
                        <td className="py-2 pr-3 font-medium text-lo-beige">
                          {champNameOf(row.championId)}
                        </td>
                        <td className="py-2 px-2 font-mono">{row.picks}</td>
                        <td className="py-2 px-2 font-mono">{row.bans}</td>
                        <td className="py-2 px-2 font-mono">
                          {row.wins}/{row.losses}
                        </td>
                        <td className="py-2 pl-2 font-mono text-lo-gold">
                          {row.winRatePct !== null ? `${row.winRatePct}%` : tr('teamPrep.stats.na')}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
