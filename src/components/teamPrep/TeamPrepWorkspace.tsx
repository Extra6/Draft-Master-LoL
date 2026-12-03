/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * Workspace unificado de Team Prep (7 módulos secundarios alrededor del Sandbox principal).
 */

import React, { useCallback, useEffect, useState } from 'react';
import { ArrowLeft, Download, Upload } from 'lucide-react';
import { Champion, DraftState } from '../../types';
import { fetchIntegrationCapabilitiesWithStatus } from '../../services/riotClient';
import SectionErrorBoundary from '../SectionErrorBoundary';
import {
  getIntegrationCapabilities,
  parseImportedWorkspaceJson,
  stashPreImportBackup,
  loadPreImportBackup,
} from '../../teamPrep/storage';
import {
  AppSection,
  IntegrationCapabilities,
  SeriesPrep,
  TeamPrepWorkspaceState,
} from '../../teamPrep/types';
import CalendarView from './CalendarView';
import ChampionPoolsView from './ChampionPoolsView';
import DraftPrepView from './DraftPrepView';
import MatchHistoryView from './MatchHistoryView';
import RosterView from './RosterView';
import { useAutoRiotSync } from '../../teamPrep/useAutoRiotSync';
import StatsView from './StatsView';
import TeamManagementView from './TeamManagementView';

interface TeamPrepWorkspaceProps {
  activeSection: Exclude<AppSection, 'SANDBOX'>;
  workspace: TeamPrepWorkspaceState;
  champions: Champion[];
  currentSandboxDraft: DraftState | null;
  sandboxSessionId?: string;
  onSelectSection: (section: AppSection) => void;
  onUpdateWorkspace: (updater: (prev: TeamPrepWorkspaceState) => TeamPrepWorkspaceState) => void;
  onLaunchGameInSandbox: (series: SeriesPrep, gameNumber: number) => void;
}

const SECTION_META: Record<
  Exclude<AppSection, 'SANDBOX'>,
  { title: string; subtitle: string }
> = {
  DRAFT_PREP: {
    title: 'Preparación de Draft',
    subtitle: 'Series Bo1/Bo3/Bo5, Fearless Draft y escenarios listos para el Sandbox',
  },
  TEAM: {
    title: 'Equipo',
    subtitle: 'Equipos propios y rivales, roles, permisos e invitaciones locales',
  },
  ROSTER: {
    title: 'Plantel',
    subtitle: 'Posiciones titulares, suplentes, Riot ID y cuerpo técnico',
  },
  CHAMPION_POOLS: {
    title: 'Pools de Campeones',
    subtitle: 'Pools por jugador, equipo, rol y comparativa de scouting rival',
  },
  MATCH_HISTORY: {
    title: 'Historial de Partidas',
    subtitle: 'Scrims, oficiales, drafts del Sandbox e ingesta honesta de .rofl',
  },
  STATS: {
    title: 'Estadísticas',
    subtitle: 'Pools, scouting equipo-vs-equipo e historial real de partidas',
  },
  CALENDAR: {
    title: 'Calendario',
    subtitle: 'Agenda operativa de scrims, prácticas y partidos oficiales',
  },
};

export default function TeamPrepWorkspace({
  activeSection,
  workspace,
  champions,
  currentSandboxDraft,
  sandboxSessionId,
  onSelectSection,
  onUpdateWorkspace,
  onLaunchGameInSandbox,
}: TeamPrepWorkspaceProps) {
  const [poolTarget, setPoolTarget] = useState<{ teamId: string; playerId: string } | null>(null);
  const [importMsg, setImportMsg] = useState<string | null>(null);
  const [canUndoImport, setCanUndoImport] = useState<boolean>(() => loadPreImportBackup() !== null);
  const [capabilities, setCapabilities] = useState<IntegrationCapabilities>(() =>
    getIntegrationCapabilities()
  );
  const [capabilitiesLoading, setCapabilitiesLoading] = useState<boolean>(true);
  const [capabilitiesError, setCapabilitiesError] = useState<boolean>(false);
  useAutoRiotSync(workspace, onUpdateWorkspace, capabilities.riotApiConfigured);
  const meta = SECTION_META[activeSection];

  const loadCapabilities = useCallback(async (isMounted?: () => boolean) => {
    setCapabilitiesLoading(true);
    const res = await fetchIntegrationCapabilitiesWithStatus();
    if (isMounted && !isMounted()) return;
    setCapabilities(res.capabilities);
    setCapabilitiesError(!res.fromServer);
    setCapabilitiesLoading(false);
  }, []);

  useEffect(() => {
    let active = true;
    void loadCapabilities(() => active);
    return () => {
      active = false;
    };
  }, [loadCapabilities]);

  const handleExportWorkspace = () => {
    const blob = new Blob([JSON.stringify(workspace, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `draftmaster-team-prep-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleImportWorkspace = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = parseImportedWorkspaceJson(text);
      if (!parsed) {
        setImportMsg('El archivo no coincide con el esquema de Team Prep v1.');
        return;
      }
      const stashed = stashPreImportBackup(workspace);
      onUpdateWorkspace(() => parsed);
      setCanUndoImport(stashed);
      setImportMsg(
        `Backup restaurado: ${parsed.teams.length} equipo(s), ${parsed.matches.length} partida(s)${stashed ? '' : ' (no se pudo guardar copia previa para deshacer)'}.`
      );
    } catch {
      setImportMsg('Error al leer el archivo JSON.');
    }
  };

  const handleUndoImport = () => {
    const previous = loadPreImportBackup();
    if (!previous) {
      setImportMsg('No hay copia previa para restaurar.');
      setCanUndoImport(false);
      return;
    }
    onUpdateWorkspace(() => previous);
    setCanUndoImport(false);
    setImportMsg('Importación deshecha: se restauró el workspace anterior.');
  };

  return (
    <div
      className="flex-1 overflow-y-auto bg-lo-deep p-4 lg:p-8"
      data-testid="team-prep-workspace"
    >
      <div className="max-w-7xl mx-auto space-y-6">
        {/* Header limpio de sección + vuelta inmediata al Sandbox */}
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-lo-border pb-4">
          <div>
            <div className="text-[11px] font-mono uppercase tracking-wider text-lo-gold">
              Team Prep · {meta.title}
            </div>
            <h1 className="text-lg lg:text-2xl font-bold text-lo-beige tracking-tight">
              {meta.title}
            </h1>
            <p className="text-xs text-lo-silver mt-0.5">{meta.subtitle}</p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {importMsg && (
              <span className="text-[11px] font-mono text-lo-gold">{importMsg}</span>
            )}
            <button
              type="button"
              onClick={handleExportWorkspace}
              className="px-3 py-1.5 rounded border border-white/15 text-xs text-lo-silver hover:text-white flex items-center gap-1.5 cursor-pointer"
              title="Exportar respaldo JSON local"
            >
              <Download className="w-3.5 h-3.5" />
              Exportar
            </button>
            {canUndoImport && (
              <button
                type="button"
                onClick={handleUndoImport}
                data-testid="undo-import-btn"
                className="px-3 py-1.5 rounded border border-white/15 text-xs text-lo-silver hover:text-white cursor-pointer"
              >
                Deshacer importación
              </button>
            )}
            <label className="px-3 py-1.5 rounded border border-white/15 text-xs text-lo-silver hover:text-white flex items-center gap-1.5 cursor-pointer">
              <Upload className="w-3.5 h-3.5" />
              Importar
              <input type="file" accept=".json" onChange={handleImportWorkspace} className="hidden" />
            </label>
            <button
              type="button"
              onClick={() => onSelectSection('SANDBOX')}
              className="px-4 py-1.5 rounded bg-lo-gold text-lo-deep text-xs font-bold uppercase tracking-wider hover:bg-white transition-colors flex items-center gap-1.5 cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              Volver al Sandbox
            </button>
          </div>
        </div>

        {/* Sub-navegación contextual dentro de Team Prep */}
        <div className="flex flex-wrap items-center gap-1.5 border-b border-white/10 pb-3">
          {(Object.keys(SECTION_META) as Exclude<AppSection, 'SANDBOX'>[]).map((sec) => (
            <button
              key={sec}
              type="button"
              onClick={() => onSelectSection(sec)}
              className={`px-3 py-1.5 rounded text-xs font-medium border transition-colors cursor-pointer ${
                activeSection === sec
                  ? 'border-lo-gold/50 bg-lo-gold/12 text-lo-gold'
                  : 'border-white/10 text-lo-silver hover:text-white'
              }`}
            >
              {SECTION_META[sec].title}
            </button>
          ))}
        </div>

        {!capabilitiesLoading && capabilitiesError && (
          <div
            role="status"
            data-testid="team-prep-capabilities-error"
            className="px-3 py-2 rounded-lg border border-amber-400/35 bg-amber-500/10 text-xs text-amber-100 flex flex-wrap items-center justify-between gap-2"
          >
            <span>No se pudieron verificar las integraciones del servidor (/api/capabilities). Operando con estado local.</span>
            <button
              type="button"
              onClick={() => void loadCapabilities()}
              className="px-2.5 py-1 rounded border border-amber-400/50 text-[11px] font-semibold text-amber-200 hover:bg-amber-400/15 cursor-pointer"
            >
              Reintentar
            </button>
          </div>
        )}

        <SectionErrorBoundary sectionName={meta.title} resetKey={activeSection}>
          {activeSection === 'DRAFT_PREP' && (
            <DraftPrepView
              workspace={workspace}
              champions={champions}
              currentSandboxDraft={currentSandboxDraft}
              onUpdateWorkspace={onUpdateWorkspace}
              onLaunchGameInSandbox={onLaunchGameInSandbox}
            />
          )}
          {activeSection === 'TEAM' && (
            <TeamManagementView
              workspace={workspace}
              capabilities={capabilities}
              onUpdateWorkspace={onUpdateWorkspace}
            />
          )}
          {activeSection === 'ROSTER' && (
            <RosterView
              champions={champions}
              workspace={workspace}
              capabilities={capabilities}
              onUpdateWorkspace={onUpdateWorkspace}
              onOpenPoolsForPlayer={(teamId, playerId) => {
                setPoolTarget({ teamId, playerId });
                onSelectSection('CHAMPION_POOLS');
              }}
            />
          )}
          {activeSection === 'CHAMPION_POOLS' && (
            <ChampionPoolsView
              workspace={workspace}
              champions={champions}
              capabilities={capabilities}
              initialTeamId={poolTarget?.teamId}
              initialPlayerId={poolTarget?.playerId}
              onUpdateWorkspace={onUpdateWorkspace}
            />
          )}
          {activeSection === 'MATCH_HISTORY' && (
            <MatchHistoryView
              workspace={workspace}
              champions={champions}
              currentSandboxDraft={currentSandboxDraft}
              sandboxSessionId={sandboxSessionId}
              onUpdateWorkspace={onUpdateWorkspace}
            />
          )}
          {activeSection === 'STATS' && (
            <StatsView workspace={workspace} champions={champions} />
          )}
          {activeSection === 'CALENDAR' && (
            <CalendarView
              workspace={workspace}
              onUpdateWorkspace={onUpdateWorkspace}
              onOpenSeriesPrep={(seriesId) => {
                onUpdateWorkspace((prev) => ({
                  ...prev,
                  activeSeriesId: seriesId,
                }));
                onSelectSection('DRAFT_PREP');
              }}
            />
          )}
        </SectionErrorBoundary>
      </div>
    </div>
  );
}
