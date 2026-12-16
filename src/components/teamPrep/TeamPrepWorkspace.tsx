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
import { useTranslation, type TranslationKey } from '../../i18n';
import CalendarView from './CalendarView';
import ChampionPoolsView from './ChampionPoolsView';
import DraftPrepView from './DraftPrepView';
import MatchHistoryView from './MatchHistoryView';
import RosterView from './RosterView';
import { useAutoRiotSync } from '../../teamPrep/useAutoRiotSync';
import StatsView from './StatsView';
import TeamManagementView from './TeamManagementView';
import type { SharedSyncStatus } from '../../teamPrep/useSharedTeamSync';

interface TeamPrepWorkspaceProps {
  activeSection: Exclude<AppSection, 'SANDBOX' | 'PROFILE' | 'MATCHUPS' | 'DATA'>;
  workspace: TeamPrepWorkspaceState;
  champions: Champion[];
  currentSandboxDraft: DraftState | null;
  sandboxSessionId?: string;
  onSelectSection: (section: AppSection) => void;
  onUpdateWorkspace: (updater: (prev: TeamPrepWorkspaceState) => TeamPrepWorkspaceState) => void;
  onLaunchGameInSandbox: (series: SeriesPrep, gameNumber: number) => void;
  onOpenAccount?: () => void;
  sharedSyncStatus?: SharedSyncStatus;
}

const SECTION_META: Record<
  Exclude<AppSection, 'SANDBOX' | 'PROFILE' | 'MATCHUPS' | 'DATA'>,
  { title: TranslationKey; subtitle: TranslationKey }
> = {
  DRAFT_PREP: {
    title: 'teamPrep.ws.draftPrep.title',
    subtitle: 'teamPrep.ws.draftPrep.subtitle',
  },
  TEAM: {
    title: 'teamPrep.ws.team.title',
    subtitle: 'teamPrep.ws.team.subtitle',
  },
  ROSTER: {
    title: 'teamPrep.ws.roster.title',
    subtitle: 'teamPrep.ws.roster.subtitle',
  },
  CHAMPION_POOLS: {
    title: 'teamPrep.ws.pools.title',
    subtitle: 'teamPrep.ws.pools.subtitle',
  },
  MATCH_HISTORY: {
    title: 'teamPrep.ws.history.title',
    subtitle: 'teamPrep.ws.history.subtitle',
  },
  STATS: {
    title: 'teamPrep.ws.stats.title',
    subtitle: 'teamPrep.ws.stats.subtitle',
  },
  CALENDAR: {
    title: 'teamPrep.ws.calendar.title',
    subtitle: 'teamPrep.ws.calendar.subtitle',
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
  onOpenAccount,
  sharedSyncStatus,
}: TeamPrepWorkspaceProps) {
  const { t } = useTranslation();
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
        setImportMsg(t('teamPrep.ws.importBadSchema'));
        return;
      }
      const stashed = stashPreImportBackup(workspace);
      onUpdateWorkspace(() => parsed);
      setCanUndoImport(stashed);
      setImportMsg(
        t('teamPrep.ws.importRestored', {
          teams: parsed.teams.length,
          matches: parsed.matches.length,
          note: stashed ? '' : t('teamPrep.ws.importNoUndoCopy'),
        })
      );
    } catch {
      setImportMsg(t('teamPrep.ws.importReadError'));
    }
  };

  const handleUndoImport = () => {
    const previous = loadPreImportBackup();
    if (!previous) {
      setImportMsg(t('teamPrep.ws.noPreviousCopy'));
      setCanUndoImport(false);
      return;
    }
    onUpdateWorkspace(() => previous);
    setCanUndoImport(false);
    setImportMsg(t('teamPrep.ws.importUndone'));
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
              {t('teamPrep.ws.headerLabel', { title: t(meta.title) })}
            </div>
            <h1 className="text-lg lg:text-2xl font-bold text-lo-beige tracking-tight">
              {t(meta.title)}
            </h1>
            <p className="text-xs text-lo-silver mt-0.5">{t(meta.subtitle)}</p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {importMsg && (
              <span className="text-[11px] font-mono text-lo-gold">{importMsg}</span>
            )}
            <button
              type="button"
              onClick={handleExportWorkspace}
              className="px-3 py-1.5 rounded border border-white/15 text-xs text-lo-silver hover:text-white flex items-center gap-1.5 cursor-pointer"
              title={t('teamPrep.ws.exportTitle')}
            >
              <Download className="w-3.5 h-3.5" />
              {t('teamPrep.ws.export')}
            </button>
            {canUndoImport && (
              <button
                type="button"
                onClick={handleUndoImport}
                data-testid="undo-import-btn"
                className="px-3 py-1.5 rounded border border-white/15 text-xs text-lo-silver hover:text-white cursor-pointer"
              >
                {t('teamPrep.ws.undoImport')}
              </button>
            )}
            <label className="px-3 py-1.5 rounded border border-white/15 text-xs text-lo-silver hover:text-white flex items-center gap-1.5 cursor-pointer">
              <Upload className="w-3.5 h-3.5" />
              {t('teamPrep.ws.import')}
              <input aria-label={t('teamPrep.ws.import')} type="file" accept=".json" onChange={handleImportWorkspace} className="hidden" />
            </label>
            <button
              type="button"
              onClick={() => onSelectSection('SANDBOX')}
              className="px-4 py-1.5 rounded bg-lo-gold text-lo-deep text-xs font-bold uppercase tracking-wider hover:bg-white transition-colors flex items-center gap-1.5 cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              {t('teamPrep.ws.backToSandbox')}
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
              {t(SECTION_META[sec].title)}
            </button>
          ))}
        </div>

        {!capabilitiesLoading && capabilitiesError && (
          <div
            role="status"
            data-testid="team-prep-capabilities-error"
            className="px-3 py-2 rounded-lg border border-amber-400/35 bg-amber-500/10 text-xs text-amber-100 flex flex-wrap items-center justify-between gap-2"
          >
            <span>{t('teamPrep.ws.capabilitiesError')}</span>
            <button
              type="button"
              onClick={() => void loadCapabilities()}
              className="px-2.5 py-1 rounded border border-amber-400/50 text-[11px] font-semibold text-amber-200 hover:bg-amber-400/15 cursor-pointer"
            >
              {t('teamPrep.ws.retry')}
            </button>
          </div>
        )}

        <SectionErrorBoundary sectionName={t(meta.title)} resetKey={activeSection}>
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
              onOpenAccount={onOpenAccount}
              syncStatus={sharedSyncStatus}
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
