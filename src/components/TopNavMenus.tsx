/**
 * Barra de navegación superior: grupos con título y flechita; los destinos se abren con hover (o clic / teclado) y llevan a un lugar concreto.
 * En pantallas chicas los grupos se muestran en una pantalla completa bajo la barra (botón "Menú").
 * Los destinos están siempre en el DOM (ocultos por CSS cuando el grupo está cerrado).
 */
import React, { useEffect, useRef, useState } from 'react';
import { BarChart3, Calendar, ChevronDown, ClipboardList, Clock, Compass, Cpu, Database, History, Layers, Menu, Shield, Swords, TrendingUp, User, Users, BookOpen, Download, X } from 'lucide-react';
import { useTranslation } from '../i18n';
import type { AppSection } from '../teamPrep/types';

export interface TopNavMenusProps {
  activeSection: AppSection;
  isLobbyOpen: boolean;
  isCompetitiveMode: boolean;
  canOpenReplay: boolean;
  onOpenSandbox: () => void;
  onOpenCompetitive: () => void;
  onSelectSection: (section: AppSection) => void;
  onOpenDraftLobby: () => void;
  onOpenMechanicalLab: () => void;
  onOpenCounterpickLab: () => void;
  onOpenCompBuilderLab: () => void;
  onOpenTacticalProgress: () => void;
  onOpenImportMatch: () => void;
  onOpenDraftReplay: () => void;
  /** Invitaciones a equipos compartidos pendientes de responder. */
  teamInvites?: number;
}

type Icon = React.ComponentType<{ className?: string }>;
interface Item { id: string; icon: Icon; title: string; hint: string; testid?: string; active?: boolean; href?: string; run?: () => void; badge?: number }
interface Group { id: string; title: string; items: Item[] }

export default function TopNavMenus(p: TopNavMenusProps) {
  const { t } = useTranslation();
  const [open, setOpen] = useState<string | null>(null);
  const [mobile, setMobile] = useState(false);
  const rootRef = useRef<HTMLDivElement | null>(null);
  const closeTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const inSandbox = p.activeSection === 'SANDBOX' && !p.isLobbyOpen;

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') { setOpen(null); setMobile(false); } };
    const onDown = (e: MouseEvent) => { if (rootRef.current && !rootRef.current.contains(e.target as Node)) { setOpen(null); } };
    window.addEventListener('keydown', onKey); window.addEventListener('mousedown', onDown);
    return () => { window.removeEventListener('keydown', onKey); window.removeEventListener('mousedown', onDown); };
  }, []);

  const section = (id: AppSection, icon: Icon, title: string, hint: string, testid: string): Item => ({ id, icon, title, hint, testid, active: p.activeSection === id && !p.isLobbyOpen, run: () => p.onSelectSection(id) });
  const groups: Group[] = [
    { id: 'draft', title: t('hub.cat.draft'), items: [
      { id: 'sandbox', icon: Compass, title: t('drawer.sandboxTitle'), hint: t('drawer.sandboxHint'), testid: 'nav-sandbox', active: inSandbox && !p.isCompetitiveMode, run: p.onOpenSandbox },
      { id: 'competitive', icon: Shield, title: t('drawer.competitiveTitle'), hint: t('drawer.competitiveHint'), testid: 'nav-competitive', active: inSandbox && p.isCompetitiveMode, run: p.onOpenCompetitive },
      { id: 'lobby', icon: Swords, title: t('drawer.labLobby'), hint: t('hub.hint.lobby'), active: p.isLobbyOpen, run: p.onOpenDraftLobby },
      ...(p.canOpenReplay ? [{ id: 'replay', icon: Clock, title: t('drawer.labReplay'), hint: t('hub.hint.replay'), run: p.onOpenDraftReplay }] : []),
    ] },
    { id: 'analyze', title: t('hub.cat.analyze'), items: [
      section('PROFILE', User, t('profile.title'), t('hub.hint.profile'), 'nav-profile'),
      { id: 'history-app', icon: History, title: t('hist.title'), hint: t('hist.navHint'), testid: 'nav-match-history-app', href: '/?history=1' },
      { id: 'import', icon: Download, title: t('importMatch.menu'), hint: t('hub.hint.import'), testid: 'nav-import-match', run: p.onOpenImportMatch },
      { id: 'progress', icon: TrendingUp, title: t('drawer.labProgress'), hint: t('hub.hint.progress'), run: p.onOpenTacticalProgress },
    ] },
    { id: 'labs', title: t('hub.cat.labs'), items: [
      section('MATCHUPS', BarChart3, t('drawer.labMatchups'), t('hub.hint.matchups'), 'nav-lab-matchups'),
      { id: 'counterpick', icon: Swords, title: t('drawer.labCounterpick'), hint: t('hub.hint.counterpick'), testid: 'nav-lab-counterpick', run: p.onOpenCounterpickLab },
      { id: 'comp', icon: Layers, title: t('drawer.labCompBuilder'), hint: t('hub.hint.comp'), run: p.onOpenCompBuilderLab },
      { id: 'mechanical', icon: Cpu, title: t('drawer.labMechanical'), hint: t('hub.hint.mechanical'), run: p.onOpenMechanicalLab },
      section('DATA', Database, t('hub.data'), t('data.hint'), 'nav-data'),
    ] },
    { id: 'team', title: t('hub.cat.team'), items: [
      section('DRAFT_PREP', ClipboardList, t('drawer.itemDraftPrep'), t('drawer.itemDraftPrepHint'), 'nav-draft_prep'),
      section('TEAM', Users, t('drawer.itemTeam'), t('drawer.itemTeamHint'), 'nav-team'),
      section('ROSTER', Users, t('drawer.itemRoster'), t('drawer.itemRosterHint'), 'nav-roster'),
      section('CHAMPION_POOLS', BookOpen, t('drawer.itemPools'), t('drawer.itemPoolsHint'), 'nav-champion_pools'),
      section('MATCH_HISTORY', History, t('hub.teamHistory'), t('drawer.itemHistoryHint'), 'nav-match_history'),
      section('STATS', BarChart3, t('drawer.itemStats'), t('drawer.itemStatsHint'), 'nav-stats'),
      section('CALENDAR', Calendar, t('drawer.itemCalendar'), t('drawer.itemCalendarHint'), 'nav-calendar'),
    ] },
  ];

  for (const g of groups) for (const it of g.items) if (it.id === 'TEAM' && p.teamInvites) it.badge = p.teamInvites;

  const hoverOpen = (id: string) => { if (closeTimer.current) clearTimeout(closeTimer.current); setOpen(id); };
  const hoverClose = () => { if (closeTimer.current) clearTimeout(closeTimer.current); closeTimer.current = setTimeout(() => setOpen(null), 160); };
  const pick = (it: Item) => () => { setOpen(null); setMobile(false); it.run?.(); };

  return (
    <div ref={rootRef} className="contents">
      <button id="secondary-menu-trigger" type="button" data-testid="nav-menu-toggle" aria-expanded={mobile} aria-controls="secondary-nav-drawer" aria-label={t('nav.menuAria')} onClick={() => setMobile((v) => !v)} className="order-1 lg:hidden flex items-center justify-center w-10 h-10 rounded-lg border border-white/15 bg-white/[0.04] text-lo-gold cursor-pointer shrink-0">
        {mobile ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
      </button>
      <div id="secondary-nav-drawer" data-testid="top-nav-menus" aria-label={t('nav.menuAria')} className={`${mobile ? 'flex' : 'hidden'} lg:flex flex-col lg:flex-row lg:items-center lg:order-3 gap-1 fixed lg:static top-12 inset-x-0 bottom-0 lg:bottom-auto z-40 overflow-y-auto lg:overflow-visible bg-lo-deep lg:bg-transparent p-3 lg:p-0`}>
        {groups.map((g) => {
          const isOpen = open === g.id;
          const hasActive = g.items.some((i) => i.active);
          return (
            <div key={g.id} className="relative" onMouseEnter={() => hoverOpen(g.id)} onMouseLeave={hoverClose} onFocus={() => hoverOpen(g.id)} onBlur={(e) => { if (!e.currentTarget.contains(e.relatedTarget as Node | null)) hoverClose(); }}>
              <button type="button" data-testid={`nav-group-${g.id}`} aria-haspopup="true" aria-expanded={isOpen} onClick={() => hoverOpen(g.id)} className={`hidden lg:flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-bold uppercase tracking-wider cursor-pointer transition-colors ${hasActive ? 'text-lo-gold' : 'text-lo-silver hover:text-lo-beige'} ${isOpen ? 'bg-white/[0.06]' : ''}`}>
                {g.title}{g.items.some((i) => i.badge) && <span data-testid="nav-team-badge" className="ml-1 min-w-4 h-4 px-1 rounded-full bg-lo-gold text-lo-deep text-[10px] leading-4 text-center">{g.items.reduce((n, i) => n + (i.badge ?? 0), 0)}</span>}<ChevronDown className={`w-3.5 h-3.5 transition-transform ${isOpen ? 'rotate-180' : ''}`} aria-hidden="true" />
              </button>
              <div className="lg:hidden text-[11px] font-bold uppercase tracking-widest text-lo-gold mt-3 mb-1">{g.title}</div>
              <div role="menu" className={`flex flex-col gap-0.5 lg:absolute lg:left-0 lg:top-full lg:pt-1 lg:w-80 lg:z-50 ${isOpen ? 'lg:flex' : 'lg:hidden'}`}>
                <div className="lg:rounded-xl lg:border lg:border-white/10 lg:bg-lo-deep lg:shadow-2xl lg:p-1.5 flex flex-col gap-0.5">
                  {g.items.map((it) => {
                    const Ico = it.icon;
                    const cls = `flex items-start gap-3 rounded-lg p-2 text-left cursor-pointer transition-colors ${it.active ? 'bg-lo-gold/10 text-lo-gold' : 'hover:bg-white/[0.06] text-lo-beige'}`;
                    const body = (<>
                      <span className={`shrink-0 w-7 h-7 rounded-md grid place-items-center ${it.active ? 'bg-lo-gold text-lo-deep' : 'bg-lo-gold/15 text-lo-gold'}`}><Ico className="w-4 h-4" /></span>
                      <span className="min-w-0"><span className="block text-xs font-semibold">{it.title}{it.badge ? <span className="ml-1.5 px-1.5 rounded-full bg-lo-gold text-lo-deep text-[10px]">{it.badge}</span> : null}</span><span className="block text-[11px] leading-snug text-lo-silver/80">{it.hint}</span></span>
                    </>);
                    return it.href
                      ? <a key={it.id} role="menuitem" href={it.href} data-testid={it.testid} className={cls}>{body}</a>
                      : <button key={it.id} role="menuitem" type="button" data-testid={it.testid} aria-current={it.active ? 'page' : undefined} onClick={pick(it)} className={cls}>{body}</button>;
                  })}
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
