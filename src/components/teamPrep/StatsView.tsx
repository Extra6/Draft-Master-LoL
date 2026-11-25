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

interface StatsViewProps {
  workspace: TeamPrepWorkspaceState;
  champions: Champion[];
}

type StatsTab = 'POOLS' | 'SCOUTING' | 'MATCHES';

export default function StatsView({ workspace, champions }: StatsViewProps) {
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
              { id: 'POOLS', label: 'Pools' },
              { id: 'SCOUTING', label: 'Scouting' },
              { id: 'MATCHES', label: 'Matches' },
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
          Cifras reales locales (sin estimaciones ni estadísticas pro mezcladas)
        </span>
      </div>

      {/* POOLS */}
      {tab === 'POOLS' && (
        <div className="p-4 rounded-lg border border-lo-border bg-[#060f19] space-y-3">
          <h3 className="text-xs font-bold uppercase tracking-wider text-lo-gold">
            Cobertura y desempeño de Pools — {ownTeam?.name || 'Sin equipo activo'}
          </h3>
          {poolStats.length === 0 ? (
            <div className="py-10 text-center text-xs text-lo-silver">
              Cargá campeones en Champion Pools para analizar amplitud, flex y uso en partidas registradas.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse tabular-nums">
                <thead>
                  <tr className="border-b border-white/10 text-[11px] font-mono text-lo-silver">
                    <th className="py-2 pr-3">Campeón</th>
                    <th className="py-2 px-2">Tier</th>
                    <th className="py-2 px-2">Roles</th>
                    <th className="py-2 px-2">Flex</th>
                    <th className="py-2 px-2">Local (Scrim/Manual)</th>
                    <th className="py-2 px-2">Win Rate Local</th>
                    <th className="py-2 pl-2">Riot API (Reciente)</th>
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
                      <td className="py-2 px-2 font-mono">{row.isFlexInTeam ? 'Sí' : 'No'}</td>
                      <td className="py-2 px-2 font-mono">{row.loggedGames}</td>
                      <td className="py-2 px-2 font-mono">
                        {row.winRatePct !== null ? `${row.winRatePct}%` : 'N/D'}
                      </td>
                      <td className="py-2 pl-2 font-mono text-lo-silver">
                        {row.riotGamesTotal !== null
                          ? row.riotGamesTotal > 0
                            ? `${row.riotGamesTotal}J`
                            : '0J (solo maestría)'
                          : 'Sin sync'}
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
            Comparativa de preparación por carril: {ownTeam?.name || 'Propio'} vs{' '}
            {rivalTeam?.name || 'Rival'}
          </h3>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse tabular-nums">
              <thead>
                <tr className="border-b border-white/10 text-[11px] font-mono text-lo-silver">
                  <th className="py-2 pr-3">Rol</th>
                  <th className="py-2 px-2">Propio</th>
                  <th className="py-2 px-2">Pool propio</th>
                  <th className="py-2 px-2">Rival</th>
                  <th className="py-2 px-2">Scouting rival</th>
                  <th className="py-2 pl-2">Solapamiento</th>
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
                        : 'Ninguno'}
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
              <div className="text-[10px] font-mono uppercase text-lo-silver">Partidas disputadas</div>
              <div className="text-xl font-bold font-mono text-lo-beige mt-1">
                {matchSummary.playedMatchesCount}
              </div>
              <div className="text-[11px] text-lo-silver font-mono mt-0.5">
                {matchSummary.scrimCount} scrim · {matchSummary.officialCount} oficial
              </div>
            </div>
            <div className="p-3.5 rounded-lg border border-lo-border bg-[#060f19]">
              <div className="text-[10px] font-mono uppercase text-lo-silver">Balance decidido</div>
              <div className="text-xl font-bold font-mono text-lo-gold mt-1">
                {matchSummary.wins}W - {matchSummary.losses}L
              </div>
              <div className="text-[11px] text-lo-silver font-mono mt-0.5">
                {matchSummary.winRatePct !== null
                  ? `${matchSummary.winRatePct}% WR (${matchSummary.verifiedMatchesCount} verif.)`
                  : 'Sin resultados cargados'}
              </div>
            </div>
            <div className="p-3.5 rounded-lg border border-lo-border bg-[#060f19]">
              <div className="text-[10px] font-mono uppercase text-lo-silver">Drafts guardados (excluidos)</div>
              <div className="text-xl font-bold font-mono text-cyan-300 mt-1">
                {matchSummary.savedDraftsCount}
              </div>
              <div className="text-[11px] text-lo-silver font-mono mt-0.5">
                No cuentan como partidas
              </div>
            </div>
            <div className="p-3.5 rounded-lg border border-lo-border bg-[#060f19]">
              <div className="text-[10px] font-mono uppercase text-lo-silver">ROFL sin parsear (excluidos)</div>
              <div className="text-xl font-bold font-mono text-amber-300 mt-1">
                {matchSummary.roflUnparsedCount}
              </div>
              <div className="text-[11px] text-lo-silver font-mono mt-0.5">
                Parser binario pendiente
              </div>
            </div>
          </div>

          <div className="p-4 rounded-lg border border-lo-border bg-[#060f19]">
            <h3 className="text-xs font-bold uppercase tracking-wider text-lo-gold mb-3 flex items-center gap-1.5">
              <BarChart3 className="w-3.5 h-3.5" />
              Presencia por campeón en Match History
            </h3>
            {matchSummary.byChampion.length === 0 ? (
              <p className="text-xs text-lo-silver py-6 text-center">
                No hay campeones en el historial todavía.
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs border-collapse tabular-nums">
                  <thead>
                    <tr className="border-b border-white/10 text-[11px] font-mono text-lo-silver">
                      <th className="py-2 pr-3">Campeón</th>
                      <th className="py-2 px-2">Picks</th>
                      <th className="py-2 px-2">Bans</th>
                      <th className="py-2 px-2">W / L</th>
                      <th className="py-2 pl-2">Win Rate</th>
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
                          {row.winRatePct !== null ? `${row.winRatePct}%` : 'N/D'}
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
