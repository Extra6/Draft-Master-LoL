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
  Search,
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

type Cat = 'draft' | 'analyze' | 'team' | 'labs';
interface Feature {
  id: string; cat: Cat; icon: React.ComponentType<{ className?: string }>;
  title: string; hint: string; keywords: string; testid?: string; active?: boolean; href?: string; run?: () => void;
}

export default function SecondaryNavDrawer({
  isOpen, onClose, activeSection, isLobbyOpen, isCompetitiveMode,
  onOpenSandbox, onOpenCompetitive, onSelectSection, onOpenDraftLobby, onOpenMechanicalLab, onOpenCounterpickLab, onOpenLadderMatchups,
  onOpenCompBuilderLab, onOpenTacticalProgress, onOpenImportMatch, onOpenDraftReplay, onOpenAccount, authUser, canOpenReplay,
  activeSeriesTitle, activeOwnTeamName, canInstallApp, onInstallApp, onOpenDiagnostics,
}: SecondaryNavDrawerProps) {
  const { locale, setLocale, t } = useTranslation();
  const drawerRef = useRef<HTMLElement | null>(null);
  const [q, setQ] = React.useState('');
  const searchRef = useRef<HTMLInputElement | null>(null);
  useAccessibleDialog({ isOpen, onClose, containerRef: drawerRef });
  // El foco al buscador se da DESPUÉS de que el diálogo recuerde el elemento previo (para devolverle el foco al cerrar).
  React.useEffect(() => { if (isOpen) { const id = setTimeout(() => searchRef.current?.focus(), 0); return () => clearTimeout(id); } }, [isOpen]);
  React.useEffect(() => { if (!isOpen) setQ(''); }, [isOpen]);
  if (!isOpen) return null;

  const go = (fn?: () => void) => () => { fn?.(); onClose(); };
  const inSandbox = activeSection === 'SANDBOX' && !isLobbyOpen;
  const features: Feature[] = [
    { id: 'profile', cat: 'analyze', icon: User, title: t('profile.title'), hint: t('hub.hint.profile'), keywords: 'perfil profile jugador player rango rank lp maestria mastery en vivo live riot cuenta', testid: 'nav-profile', active: activeSection === 'PROFILE' && !isLobbyOpen, run: () => onSelectSection('PROFILE') },
    { id: 'sandbox', cat: 'draft', icon: Compass, title: t('drawer.sandboxTitle'), hint: t('drawer.sandboxHint'), keywords: 'sandbox draft practicar practice pick ban', testid: 'nav-sandbox', active: inSandbox && !isCompetitiveMode, run: onOpenSandbox },
    { id: 'competitive', cat: 'draft', icon: Shield, title: t('drawer.competitiveTitle'), hint: t('drawer.competitiveHint'), keywords: 'competitivo competitive live vivo rival oculto', testid: 'nav-competitive', active: inSandbox && isCompetitiveMode, run: onOpenCompetitive },
    { id: 'lobby', cat: 'draft', icon: Swords, title: t('drawer.labLobby'), hint: t('hub.hint.lobby'), keywords: 'torneo tournament escenarios scenarios lobby', active: isLobbyOpen, run: onOpenDraftLobby },
    ...(canOpenReplay ? [{ id: 'replay', cat: 'draft' as const, icon: Clock, title: t('drawer.labReplay'), hint: t('hub.hint.replay'), keywords: 'replay repetir revisar', run: onOpenDraftReplay }] : []),
    { id: 'history-app', cat: 'analyze', icon: History, title: t('hist.title'), hint: t('hist.navHint'), keywords: 'historial history partidas matches vod coach rofl', testid: 'nav-match-history-app', href: '/?history=1' },
    { id: 'import', cat: 'analyze', icon: Download, title: t('importMatch.menu'), hint: t('hub.hint.import'), keywords: 'importar import partida match analizar', testid: 'nav-import-match', run: onOpenImportMatch },
    { id: 'progress', cat: 'analyze', icon: TrendingUp, title: t('drawer.labProgress'), hint: t('hub.hint.progress'), keywords: 'progreso progress evolucion tactico', run: onOpenTacticalProgress },
    ...(onOpenLadderMatchups ? [{ id: 'matchups', cat: 'labs' as const, icon: BarChart3, title: t('drawer.labMatchups'), hint: t('hub.hint.matchups'), keywords: 'matchups winrate duelo linea ladder diamante build oro', testid: 'nav-lab-matchups', run: onOpenLadderMatchups }] : []),
    { id: 'counterpick', cat: 'labs', icon: Swords, title: t('drawer.labCounterpick'), hint: t('hub.hint.counterpick'), keywords: 'counter counterpick pick contra', testid: 'nav-lab-counterpick', run: onOpenCounterpickLab },
    { id: 'comp', cat: 'labs', icon: Layers, title: t('drawer.labCompBuilder'), hint: t('hub.hint.comp'), keywords: 'composicion comp builder 5v5 constructor', run: onOpenCompBuilderLab },
    { id: 'mechanical', cat: 'labs', icon: Cpu, title: t('drawer.labMechanical'), hint: t('hub.hint.mechanical'), keywords: 'mecanicas mechanical habilidades interacciones', run: onOpenMechanicalLab },
    ...TEAM_PREP_ITEMS.map((it): Feature => ({ id: it.id, cat: 'team', icon: it.icon, title: it.id === 'MATCH_HISTORY' ? t('hub.teamHistory') : t(it.labelKey), hint: t(it.hintKey), keywords: `${it.id} equipo team prep`, testid: `nav-${it.id.toLowerCase()}`, active: activeSection === it.id && !isLobbyOpen, run: () => onSelectSection(it.id) })),
  ];
  const norm = (s: string) => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
  const query = norm(q.trim());
  const results = query ? features.filter((f) => query.split(/\s+/).every((w) => norm(`${f.title} ${f.hint} ${f.keywords}`).includes(w))) : [];
  const start = ['profile', 'sandbox', 'import', 'matchups'].map((id) => features.find((f) => f.id === id)).filter(Boolean) as Feature[];

  const card = (f: Feature, key: string, big?: boolean) => {
    const Icon = f.icon;
    const cls = `group flex items-start gap-3 rounded-xl border text-left transition-all cursor-pointer ${big ? 'p-4' : 'p-3'} ${f.active ? 'border-lo-gold/60 bg-lo-gold/10' : 'border-white/10 bg-white/[0.03] hover:border-lo-gold/40 hover:bg-white/[0.06]'}`;
    const body = (<>
      <span className={`shrink-0 rounded-lg grid place-items-center ${big ? 'w-10 h-10' : 'w-8 h-8'} ${f.active ? 'bg-lo-gold text-lo-deep' : 'bg-lo-gold/15 text-lo-gold group-hover:bg-lo-gold/25'}`}><Icon className={big ? 'w-5 h-5' : 'w-4 h-4'} /></span>
      <span className="min-w-0"><span className={`block font-semibold text-lo-beige ${big ? 'text-sm' : 'text-xs'}`}>{f.title}</span><span className="block text-[11px] leading-snug text-lo-silver/80 mt-0.5">{f.hint}</span></span>
    </>);
    return f.href ? <a key={key} href={f.href} data-testid={f.testid} className={cls}>{body}</a> : <button key={key} type="button" data-testid={f.testid} onClick={go(f.run)} className={cls}>{body}</button>;
  };
  const cats: { id: Cat; title: string; sub: string }[] = [
    { id: 'draft', title: t('hub.cat.draft'), sub: t('hub.cat.draftSub') },
    { id: 'analyze', title: t('hub.cat.analyze'), sub: t('hub.cat.analyzeSub') },
    { id: 'labs', title: t('hub.cat.labs'), sub: t('hub.cat.labsSub') },
    { id: 'team', title: t('hub.cat.team'), sub: activeSeriesTitle ? `${t('hub.cat.teamSub')} · ${activeSeriesTitle}` : t('hub.cat.teamSub') },
  ];

  return (
    <div className="fixed inset-0 z-[70] flex items-start justify-center p-3 sm:p-8 overflow-y-auto" role="dialog" aria-modal="true" aria-label={t('drawer.dialogAria')} id="secondary-nav-drawer">
      <div className="fixed inset-0 bg-black/75 backdrop-blur-sm" onClick={onClose} />
      <aside ref={drawerRef} tabIndex={-1} className="relative z-10 w-full max-w-5xl rounded-2xl border border-white/10 bg-lo-deep shadow-2xl">
        <div className="flex items-center gap-3 px-4 sm:px-6 py-4 border-b border-white/10">
          <div className="hidden sm:block shrink-0"><div className="text-sm font-bold text-lo-beige">Draftmaster</div><div className="text-[10px] text-lo-silver">{activeOwnTeamName ?? t('drawer.subtitleDefault')}</div></div>
          <div className="relative flex-1">
            <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-lo-silver" />
            <input data-testid="hub-search" ref={searchRef} value={q} onChange={(e) => setQ(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter' && results[0]) { e.preventDefault(); if (results[0].href) window.location.href = results[0].href; else go(results[0].run)(); } }} placeholder={t('hub.search')} aria-label={t('hub.search')} className="w-full rounded-xl bg-white/[0.05] border border-white/15 pl-9 pr-3 py-2.5 text-sm text-lo-beige placeholder:text-lo-silver/60 focus:border-lo-gold/60 outline-none" />
          </div>
          <button type="button" onClick={onClose} aria-label={t('nav.closeMenuAria')} className="p-2 rounded-lg border border-white/10 text-lo-silver hover:text-white hover:border-white/25 cursor-pointer"><X className="w-4 h-4" /></button>
        </div>

        <div className="p-4 sm:p-6 space-y-7">
          {query ? (
            <div data-testid="hub-results">
              {results.length ? <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-2">{results.map((f) => card(f, f.id))}</div> : <div className="text-sm text-lo-silver">{t('hub.noResults')}</div>}
            </div>
          ) : (
            <>
              <section data-testid="hub-start">
                <h3 className="text-[11px] font-bold uppercase tracking-widest text-lo-gold mb-1">{t('hub.start')}</h3>
                <p className="text-xs text-lo-silver mb-3">{t('hub.startSub')}</p>
                <div className="grid md:grid-cols-3 gap-3">{start.map((f) => card({ ...f, testid: undefined }, 's' + f.id, true))}</div>
              </section>
              <div className="grid md:grid-cols-2 gap-x-8 gap-y-7">
                {cats.map((c) => (
                  <section key={c.id}>
                    <h3 className="text-[11px] font-bold uppercase tracking-widest text-lo-gold">{c.title}</h3>
                    <p className="text-[11px] text-lo-silver/80 mb-2">{c.sub}</p>
                    <div className="grid sm:grid-cols-2 gap-2">{features.filter((f) => f.cat === c.id).map((f) => card(f, f.id))}</div>
                  </section>
                ))}
              </div>
              <details className="rounded-xl border border-white/10 bg-white/[0.02] p-3" data-testid="hub-data">
                <summary className="cursor-pointer text-xs font-semibold text-lo-beige">{t('hub.data')}</summary>
                <div className="mt-3 space-y-3"><LadderEvidenceInfo /><BacktestHistoryPanel /></div>
              </details>
            </>
          )}

          <div className="pt-4 border-t border-white/10 flex flex-wrap items-center gap-3 text-[11px] text-lo-silver">
            <span className="inline-flex items-center gap-1.5"><Globe className="w-3.5 h-3.5 text-lo-gold" />{t('common.language')}
              <span className="inline-flex rounded-md border border-white/15 overflow-hidden">
                {(['es', 'en'] as const).map((l) => <button key={l} type="button" data-testid={`locale-toggle-${l}`} onClick={() => setLocale(l)} aria-pressed={locale === l} className={`px-2 py-0.5 text-[10px] font-bold cursor-pointer ${locale === l ? 'bg-lo-gold text-lo-deep' : 'text-lo-silver hover:text-white'}`}>{l.toUpperCase()}</button>)}
              </span>
            </span>
            {canInstallApp && onInstallApp && <button type="button" data-testid="pwa-install-btn" onClick={go(onInstallApp)} className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border border-lo-gold/30 bg-lo-gold/10 text-lo-gold cursor-pointer"><Download className="w-3.5 h-3.5" />{t('drawer.installApp')}</button>}
            {onOpenDiagnostics && <button type="button" data-testid="drawer-diagnostics-btn" onClick={go(onOpenDiagnostics)} className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border border-white/10 hover:border-lo-gold/30 cursor-pointer"><Activity className="w-3.5 h-3.5 text-lo-gold" />{t('drawer.diagnostics')}</button>}
            {onOpenAccount && <button type="button" onClick={go(onOpenAccount)} className="ml-auto inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border border-white/10 hover:border-lo-gold/40 cursor-pointer">{authUser ? <Cloud className="w-3.5 h-3.5 text-emerald-300" /> : <User className="w-3.5 h-3.5 text-lo-gold" />}{authUser ? `@${authUser.username}` : t('drawer.signInAccount')}</button>}
            <span className="hidden sm:inline text-lo-silver/60">{t('hub.shortcut')}</span>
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
