/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * Menú secundario discreto e inicialmente oculto para Team Prep y herramientas tácticas.
 * El Sandbox permanece como superficie principal inmediata.
 */

import { BacktestHistoryPanel } from './BacktestHistoryPanel';
import { ladderSummary, ddragonToSeasonPatch, ladderPatchBehind } from '../utils/ladderMeta';
import { nextLadderRefresh, splitDuration } from '../ladder/schedule';
import { getLatestVersion } from '../services/lolService';
import React, { useRef } from 'react';
import { useAccessibleDialog } from '../hooks/useAccessibleDialog';
import {
  BarChart3,
  Calendar,
  Clock,
  Compass,
  Cpu,
  History,
  Layers,
  Shield,
  Swords,
  TrendingUp,
  Users,
  X,
  ClipboardList,
  BookOpen,
  User,
  Cloud,
  Activity,
  Download,
  Globe,
} from 'lucide-react';
import { AppSection, AuthUser } from '../teamPrep/types';
import { useTranslation } from '../i18n';

interface SecondaryNavDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  activeSection: AppSection;
  isLobbyOpen: boolean;
  isCompetitiveMode: boolean;
  onOpenSandbox: () => void;
  onOpenCompetitive: () => void;
  onSelectSection: (section: AppSection) => void;
  onOpenDraftLobby: () => void;
  onOpenMechanicalLab: () => void;
  onOpenCounterpickLab: () => void;
  onOpenLadderMatchups?: () => void;
  onOpenCompBuilderLab: () => void;
  onOpenTacticalProgress: () => void;
  onOpenImportMatch: () => void;
  onOpenDraftReplay: () => void;
  onOpenAccount?: () => void;
  authUser?: AuthUser | null;
  canOpenReplay: boolean;
  activeSeriesTitle?: string | null;
  activeOwnTeamName?: string | null;
  canInstallApp?: boolean;
  onInstallApp?: () => void;
  onOpenDiagnostics?: () => void;
}

const TEAM_PREP_ITEMS: {
  id: Exclude<AppSection, 'SANDBOX'>;
  labelKey:
    | 'drawer.itemDraftPrep'
    | 'drawer.itemTeam'
    | 'drawer.itemRoster'
    | 'drawer.itemPools'
    | 'drawer.itemHistory'
    | 'drawer.itemStats'
    | 'drawer.itemCalendar';
  hintKey:
    | 'drawer.itemDraftPrepHint'
    | 'drawer.itemTeamHint'
    | 'drawer.itemRosterHint'
    | 'drawer.itemPoolsHint'
    | 'drawer.itemHistoryHint'
    | 'drawer.itemStatsHint'
    | 'drawer.itemCalendarHint';
  icon: React.ComponentType<{ className?: string }>;
}[] = [
  { id: 'DRAFT_PREP', labelKey: 'drawer.itemDraftPrep', hintKey: 'drawer.itemDraftPrepHint', icon: ClipboardList },
  { id: 'TEAM', labelKey: 'drawer.itemTeam', hintKey: 'drawer.itemTeamHint', icon: Shield },
  { id: 'ROSTER', labelKey: 'drawer.itemRoster', hintKey: 'drawer.itemRosterHint', icon: Users },
  { id: 'CHAMPION_POOLS', labelKey: 'drawer.itemPools', hintKey: 'drawer.itemPoolsHint', icon: BookOpen },
  { id: 'MATCH_HISTORY', labelKey: 'drawer.itemHistory', hintKey: 'drawer.itemHistoryHint', icon: History },
  { id: 'STATS', labelKey: 'drawer.itemStats', hintKey: 'drawer.itemStatsHint', icon: BarChart3 },
  { id: 'CALENDAR', labelKey: 'drawer.itemCalendar', hintKey: 'drawer.itemCalendarHint', icon: Calendar },
];

export default function SecondaryNavDrawer({
  isOpen,
  onClose,
  activeSection,
  isLobbyOpen,
  isCompetitiveMode,
  onOpenSandbox,
  onOpenCompetitive,
  onSelectSection,
  onOpenDraftLobby,
  onOpenMechanicalLab,
  onOpenCounterpickLab,
  onOpenLadderMatchups,
  onOpenCompBuilderLab,
  onOpenTacticalProgress,
  onOpenImportMatch,
  onOpenDraftReplay,
  onOpenAccount,
  authUser,
  canOpenReplay,
  activeSeriesTitle,
  activeOwnTeamName,
  canInstallApp,
  onInstallApp,
  onOpenDiagnostics,
}: SecondaryNavDrawerProps) {
  const { locale, setLocale, t } = useTranslation();
  const drawerRef = useRef<HTMLElement | null>(null);
  useAccessibleDialog({
    isOpen,
    onClose,
    containerRef: drawerRef,
  });

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-[70] flex"
      role="dialog"
      aria-modal="true"
      aria-label={t('drawer.dialogAria')}
      id="secondary-nav-drawer"
    >
      <div
        className="fixed inset-0 bg-black/65"
        onClick={onClose}
      />
      <aside ref={drawerRef} tabIndex={-1} className="relative z-10 w-[264px] max-w-[85vw] h-full bg-[#060f19] border-r border-lo-border flex flex-col overflow-y-auto custom-scrollbar">
        <div className="px-4 py-3.5 border-b border-lo-border flex items-center justify-between">
          <div>
            <div className="text-xs font-bold tracking-wide text-lo-beige">
              Draftmaster
            </div>
            <div className="text-[10px] font-mono text-lo-silver">
              {activeOwnTeamName ? activeOwnTeamName : t('drawer.subtitleDefault')}
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={t('nav.closeMenuAria')}
            className="p-1.5 rounded border border-white/10 text-lo-silver hover:text-white hover:border-white/25 transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-3 space-y-5 flex-1">
          {/* Principal */}
          <div>
            <div className="px-2 pb-1.5 text-[10px] font-mono uppercase tracking-wider text-lo-silver/75">
              {t('drawer.sectionMain')}
            </div>
            <div className="space-y-0.5">
              <button
                type="button"
                data-testid="nav-sandbox"
                onClick={() => {
                  onOpenSandbox();
                  onClose();
                }}
                className={`w-full flex items-center gap-2.5 px-2.5 py-2 rounded-md text-left text-xs transition-colors cursor-pointer ${
                  activeSection === 'SANDBOX' && !isLobbyOpen && !isCompetitiveMode
                    ? 'bg-lo-gold/12 text-lo-gold border border-lo-gold/30 font-semibold'
                    : 'text-lo-beige hover:bg-white/5 border border-transparent'
                }`}
              >
                <Compass className="w-4 h-4 shrink-0" />
                <div className="min-w-0 flex-1">
                  <div>{t('drawer.sandboxTitle')}</div>
                  <div className="text-[10px] text-lo-silver/70 font-normal">
                    {t('drawer.sandboxHint')}
                  </div>
                </div>
              </button>
              <button
                type="button"
                data-testid="nav-competitive"
                onClick={() => {
                  onOpenCompetitive();
                  onClose();
                }}
                className={`w-full flex items-center gap-2.5 px-2.5 py-2 rounded-md text-left text-xs transition-colors cursor-pointer ${
                  activeSection === 'SANDBOX' && !isLobbyOpen && isCompetitiveMode
                    ? 'bg-emerald-500/12 text-emerald-200 border border-emerald-400/40 font-semibold'
                    : 'text-lo-beige hover:bg-white/5 border border-transparent'
                }`}
              >
                <Shield className="w-4 h-4 shrink-0" />
                <div className="min-w-0 flex-1">
                  <div>{t('drawer.competitiveTitle')}</div>
                  <div className="text-[10px] text-lo-silver/70 font-normal">
                    {t('drawer.competitiveHint')}
                  </div>
                </div>
              </button>
            </div>
          </div>

          {/* Team Prep */}
          <div>
            <div className="px-2 pb-1.5 flex items-center justify-between">
              <span className="text-[10px] font-mono uppercase tracking-wider text-lo-silver/75">
                {t('drawer.sectionTeamPrep')}
              </span>
              {activeSeriesTitle && (
                <span className="text-[9px] font-mono text-lo-gold truncate max-w-[120px]">
                  {activeSeriesTitle}
                </span>
              )}
            </div>
            <div className="space-y-0.5">
              {TEAM_PREP_ITEMS.map((item) => {
                const Icon = item.icon;
                const active = activeSection === item.id && !isLobbyOpen;
                return (
                  <button
                    key={item.id}
                    type="button"
                    data-testid={`nav-${item.id.toLowerCase()}`}
                    onClick={() => {
                      onSelectSection(item.id);
                      onClose();
                    }}
                    className={`w-full flex items-center gap-2.5 px-2.5 py-2 rounded-md text-left text-xs transition-colors cursor-pointer ${
                      active
                        ? 'bg-lo-gold/12 text-lo-gold border border-lo-gold/30 font-semibold'
                        : 'text-lo-beige/90 hover:bg-white/5 border border-transparent'
                    }`}
                  >
                    <Icon className="w-4 h-4 shrink-0 text-lo-silver" />
                    <div className="min-w-0 flex-1">
                      <div>{t(item.labelKey)}</div>
                      <div className="text-[10px] text-lo-silver/75">{t(item.hintKey)}</div>
                    </div>
                  </button>
                );
              })}
              <a
                href="/?history=1"
                data-testid="nav-match-history-app"
                className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-md text-left text-xs text-lo-beige/90 hover:bg-white/5 border border-transparent cursor-pointer"
              >
                <div className="min-w-0 flex-1">
                  <div>{t('hist.title')}</div>
                  <div className="text-[10px] text-lo-silver/75">{t('hist.navHint')}</div>
                </div>
              </a>
            </div>
          </div>

          {/* Modos y Laboratorios */}
          <div>
            <div className="px-2 pb-1.5 text-[10px] font-mono uppercase tracking-wider text-lo-silver/75">
              {t('drawer.sectionLabs')}
            </div>
            <div className="space-y-0.5">
              <button
                type="button"
                onClick={() => {
                  onOpenDraftLobby();
                  onClose();
                }}
                className={`w-full flex items-center gap-2.5 px-2.5 py-1.5 rounded-md text-left text-xs transition-colors cursor-pointer ${
                  isLobbyOpen
                    ? 'bg-lo-gold/12 text-lo-gold border border-lo-gold/30 font-semibold'
                    : 'text-lo-silver hover:text-lo-beige hover:bg-white/5 border border-transparent'
                }`}
              >
                <Swords className="w-3.5 h-3.5 shrink-0" />
                <span>{t('drawer.labLobby')}</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  onOpenMechanicalLab();
                  onClose();
                }}
                className="w-full flex items-center gap-2.5 px-2.5 py-1.5 rounded-md text-left text-xs text-lo-silver hover:text-lo-beige hover:bg-white/5 cursor-pointer"
              >
                <Cpu className="w-3.5 h-3.5 shrink-0" />
                <span>{t('drawer.labMechanical')}</span>
              </button>
              <button
                type="button"
                data-testid="nav-lab-counterpick"
                onClick={() => {
                  onOpenCounterpickLab();
                  onClose();
                }}
                className="w-full flex items-center gap-2.5 px-2.5 py-1.5 rounded-md text-left text-xs text-lo-silver hover:text-lo-beige hover:bg-white/5 cursor-pointer"
              >
                <Swords className="w-3.5 h-3.5 shrink-0" />
                <span>{t('drawer.labCounterpick')}</span>
              </button>
              {onOpenLadderMatchups && (
                <button
                  data-testid="nav-lab-matchups"
                  onClick={() => { onOpenLadderMatchups(); onClose(); }}
                  className="w-full flex items-center gap-2.5 px-2.5 py-1.5 rounded-md text-left text-xs text-lo-silver hover:text-lo-beige hover:bg-white/5 cursor-pointer"
                >
                  <Swords className="w-3.5 h-3.5 shrink-0" />
                  <span>{t('drawer.labMatchups')}</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  onOpenCompBuilderLab();
                  onClose();
                }}
                className="w-full flex items-center gap-2.5 px-2.5 py-1.5 rounded-md text-left text-xs text-lo-silver hover:text-lo-beige hover:bg-white/5 cursor-pointer"
              >
                <Layers className="w-3.5 h-3.5 shrink-0" />
                <span>{t('drawer.labCompBuilder')}</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  onOpenTacticalProgress();
                  onClose();
                }}
                className="w-full flex items-center gap-2.5 px-2.5 py-1.5 rounded-md text-left text-xs text-lo-silver hover:text-lo-beige hover:bg-white/5 cursor-pointer"
              >
                <TrendingUp className="w-3.5 h-3.5 shrink-0" />
                <span>{t('drawer.labProgress')}</span>
              </button>
              <button
                type="button"
                data-testid="nav-import-match"
                onClick={() => {
                  onOpenImportMatch();
                  onClose();
                }}
                className="w-full flex items-center gap-2.5 px-2.5 py-1.5 rounded-md text-left text-xs text-lo-silver hover:text-lo-beige hover:bg-white/5 cursor-pointer"
              >
                <Download className="w-3.5 h-3.5 shrink-0" />
                <span>{t('importMatch.menu')}</span>
              </button>
              {canOpenReplay && (
                <button
                  type="button"
                  onClick={() => {
                    onOpenDraftReplay();
                    onClose();
                  }}
                  className="w-full flex items-center gap-2.5 px-2.5 py-1.5 rounded-md text-left text-xs text-lo-silver hover:text-lo-beige hover:bg-white/5 cursor-pointer"
                >
                  <Clock className="w-3.5 h-3.5 shrink-0" />
                  <span>{t('drawer.labReplay')}</span>
                </button>
              )}
            </div>
          </div>

          <LadderEvidenceInfo />
          <BacktestHistoryPanel />

          <div className="pt-2 border-t border-white/10 space-y-2">
            {/* Selector de idioma */}
            <div className="flex items-center justify-between px-2 py-1 text-[11px] text-lo-silver">
              <span className="inline-flex items-center gap-1.5">
                <Globe className="w-3.5 h-3.5 text-lo-gold" />
                {t('common.language')}
              </span>
              <div className="inline-flex rounded-md border border-white/15 overflow-hidden">
                <button
                  type="button"
                  data-testid="locale-toggle-es"
                  onClick={() => setLocale('es')}
                  aria-pressed={locale === 'es'}
                  className={`px-2 py-0.5 text-[10px] font-mono font-bold cursor-pointer ${
                    locale === 'es'
                      ? 'bg-lo-gold text-lo-deep'
                      : 'bg-transparent text-lo-silver hover:text-white'
                  }`}
                >
                  ES
                </button>
                <button
                  type="button"
                  data-testid="locale-toggle-en"
                  onClick={() => setLocale('en')}
                  aria-pressed={locale === 'en'}
                  className={`px-2 py-0.5 text-[10px] font-mono font-bold cursor-pointer ${
                    locale === 'en'
                      ? 'bg-lo-gold text-lo-deep'
                      : 'bg-transparent text-lo-silver hover:text-white'
                  }`}
                >
                  EN
                </button>
              </div>
            </div>

            {canInstallApp && onInstallApp && (
              <button
                type="button"
                data-testid="pwa-install-btn"
                onClick={() => {
                  onInstallApp();
                  onClose();
                }}
                className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-md border border-lo-gold/30 bg-lo-gold/10 hover:bg-lo-gold/20 text-left text-xs text-lo-gold transition-colors cursor-pointer"
              >
                <Download className="w-4 h-4 shrink-0" />
                <div className="min-w-0 flex-1">
                  <div className="font-semibold">{t('drawer.installApp')}</div>
                  <div className="text-[10px] text-lo-silver/80 truncate">
                    {t('drawer.installAppHint')}
                  </div>
                </div>
              </button>
            )}

            {onOpenDiagnostics && (
              <button
                type="button"
                data-testid="drawer-diagnostics-btn"
                onClick={() => {
                  onOpenDiagnostics();
                  onClose();
                }}
                className="w-full flex items-center gap-2.5 px-2.5 py-1.5 rounded-md border border-white/10 hover:border-lo-gold/30 text-left text-xs text-lo-silver hover:text-lo-beige transition-colors cursor-pointer"
              >
                <Activity className="w-3.5 h-3.5 text-lo-gold shrink-0" />
                <div className="min-w-0 flex-1">
                  <div>{t('drawer.diagnostics')}</div>
                  <div className="text-[10px] text-lo-silver/70 truncate">
                    {t('drawer.diagnosticsHint')}
                  </div>
                </div>
              </button>
            )}

            {onOpenAccount && (
              <button
                type="button"
                onClick={() => {
                  onOpenAccount();
                  onClose();
                }}
                className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-md border border-white/10 bg-black/25 hover:border-lo-gold/40 text-left text-xs transition-colors cursor-pointer"
              >
                {authUser ? (
                  <Cloud className="w-4 h-4 text-emerald-300 shrink-0" />
                ) : (
                  <User className="w-4 h-4 text-lo-gold shrink-0" />
                )}
                <div className="min-w-0 flex-1">
                  <div className="text-lo-beige font-medium truncate">
                    {authUser ? `@${authUser.username}` : t('drawer.signInAccount')}
                  </div>
                  <div className="text-[10px] text-lo-silver/70 truncate">
                    {authUser ? t('drawer.syncActive') : t('drawer.syncDevices')}
                  </div>
                </div>
              </button>
            )}
          </div>
        </div>
      </aside>
    </div>
  );
}

/** Qué datos reales de ladder alimentan al motor: parche, tamaño de muestra, fechas y antigüedad. */
function LadderEvidenceInfo() {
  const { t, locale } = useTranslation();
  const s = ladderSummary();
  const [gamePatch, setGamePatch] = React.useState<string | null>(null);
  React.useEffect(() => {
    let alive = true;
    getLatestVersion().then((v) => { if (alive) setGamePatch(ddragonToSeasonPatch(v)); }).catch(() => {});
    return () => { alive = false; };
  }, []);
  const [now, setNow] = React.useState(() => Date.now());
  React.useEffect(() => { const id = setInterval(() => setNow(Date.now()), 60_000); return () => clearInterval(id); }, []);
  if (!s) return (
    <div data-testid="ladder-evidence" className="pt-2 border-t border-white/10 text-[10px] text-lo-silver/75">{t("modals.ladder.noData")}</div>
  );
  const multi = Object.keys(s.patches).length > 1;
  return (
    <div data-testid="ladder-evidence" className="pt-2 border-t border-white/10 text-[10px] leading-relaxed text-lo-silver/75">
      <div className="uppercase tracking-widest text-[9px] text-lo-silver/75 mb-1">{t("modals.ladder.title")}</div>
      <div className="text-lo-beige/90">{s.tier} · {multi ? t('modals.ladder.patchRange', { from: s.oldestPatch ?? '—', to: s.newestPatch ?? '—' }) : t('modals.ladder.patch', { patch: s.mainPatch ?? '—' })}</div>
      {multi && <div data-testid="ladder-patches">{Object.entries(s.patches).sort((a, b) => b[0].localeCompare(a[0], undefined, { numeric: true })).map(([p, n]) => `${p}: ${n.toLocaleString(locale === 'en' ? 'en-US' : 'es-AR')}`).join(' · ')}</div>}
      <div>{t('modals.ladder.games', { n: s.games.toLocaleString(locale === 'en' ? 'en-US' : 'es-AR') })} · {s.regions.replace(/\+/g, ', ')}</div>
      {s.dateRange && <div>{s.dateRange[0]} → {s.dateRange[1]}{s.ageDays != null ? ' · ' + t('modals.ladder.agoDays', { n: s.ageDays }) : ''}</div>}
      <div data-testid="ladder-last-update" className="text-lo-beige/80">{s.generatedAt || s.refDate ? t('modals.ladder.lastUpdate', { date: (s.generatedAt ?? s.refDate ?? '').slice(0, 10) }) : null}{s.added !== null ? ' · ' + t('modals.ladder.added', { n: s.added.toLocaleString(locale === 'en' ? 'en-US' : 'es-AR') }) : ''}</div>
      <div data-testid="ladder-next-update">{(() => { const c = splitDuration(nextLadderRefresh(now) - now); return t('modals.ladder.nextUpdate', { d: c.d, h: c.h, m: c.m }); })()}</div>
      <div data-testid="ladder-master-status" className={s.masterVerified ? 'text-emerald-300/90' : 'text-amber-300/90'}>{s.masterVerified ? (s.masterMinPlayers != null && s.masterMinPlayers < 10 ? t('modals.ladder.masterMajority', { n: s.masterMinPlayers }) : t('modals.ladder.masterAll')) : t('modals.ladder.masterUnverified')}</div>
      <div data-testid="ladder-calibration-note" className="mt-1 text-lo-silver/75">{t("modals.ladder.calibration")}</div>
      {s.stale && <div className="text-amber-300/90">{t("modals.ladder.stale")}</div>}
      {ladderPatchBehind(s.newestPatch, gamePatch) && <div data-testid="ladder-patch-behind" className="text-amber-300/90">{t("modals.ladder.patchBehind", { ladder: s.newestPatch ?? "—", current: gamePatch ?? "—" })}</div>}
    </div>
  );
}
