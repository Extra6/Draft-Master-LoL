import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { X, Search } from 'lucide-react';
import { useAccessibleDialog } from '../hooks/useAccessibleDialog';
import { useTranslation } from '../i18n';
import type { Champion } from '../types';
import type { TranslationKey } from '../i18n';
import { getChampIconUrl, handleChampIconError } from '../services/lolService';
import { ladderFocalRoles, ladderItemContext, ladderLaneMatchups, ladderMatchupView, ladderSynergyView, loadLadderRelations, type RelationStat } from '../utils/ladderRelations';
import { ladderLaneTimeline, loadLadderTimeline } from '../utils/ladderTimeline';
import { loadItemCatalog, type ItemCatalog } from '../builds/itemCatalog';
import { MatchupBuild, MatchupTable, TimelineChart, WrSummary } from './LadderMatchupParts';

const ROLES = ['TOP', 'JUNGLE', 'MID', 'ADC', 'SUPPORT'];

/** Matchups Diamante 4+: un campeón en un rol contra otro campeón, primero en la misma línea, después en general y después en los demás roles. */
export default function LadderMatchupsModal({ isOpen, onClose, allChampions }: { isOpen: boolean; onClose: () => void; allChampions: Champion[] }) {
  const { t } = useTranslation();
  const ref = useRef<HTMLDivElement | null>(null);
  useAccessibleDialog({ isOpen, onClose, containerRef: ref });
  const [ready, setReady] = useState(false);
  const [champ, setChamp] = useState('');
  const [role, setRole] = useState('MID');
  const [enemy, setEnemy] = useState('');
  const [q, setQ] = useState('');
  const [qe, setQe] = useState('');
  const [catalog, setCatalog] = useState<ItemCatalog | null>(null);
  const [tlReady, setTlReady] = useState(false);
  const [mode, setMode] = useState<'vs' | 'with'>('vs');
  useEffect(() => { let on = true; loadLadderRelations().then(() => on && setReady(true)); return () => { on = false; }; }, []);
  useEffect(() => { let on = true; loadLadderTimeline().then(() => on && setTlReady(true)); loadItemCatalog().then((c) => on && setCatalog(c)).catch(() => {}); return () => { on = false; }; }, []);
  const name = (id: string) => allChampions.find((c) => c.id === id)?.name ?? id;
  const roles = useMemo(() => (champ && ready ? ladderFocalRoles(champ) : []), [champ, ready]);
  useEffect(() => { if (roles.length && !roles.includes(role)) setRole(roles[0]); }, [roles, role]);
  const lane = useMemo(() => (champ && ready ? ladderLaneMatchups(champ, role) : []), [champ, role, ready]);
  const view = useMemo(() => (champ && enemy && ready ? ladderMatchupView(champ, role, enemy) : null), [champ, role, enemy, ready]);
  const tl = useMemo(() => (champ && enemy && ready && tlReady && mode === 'vs' ? ladderLaneTimeline(champ, role, enemy) : null), [champ, role, enemy, ready, tlReady, mode]);
  const bld = useMemo(() => (champ && enemy && ready && mode === 'vs' ? { lane: ladderItemContext(champ, role, `el:${enemy}`), team: ladderItemContext(champ, role, `ec:${enemy}`) } : null), [champ, role, enemy, ready, mode]);
  const syn = useMemo(() => (champ && enemy && ready && mode === 'with' ? ladderSynergyView(champ, role, enemy) : null), [champ, role, enemy, ready, mode]);
  const matches = (list: Champion[], s: string) => { const x = s.trim().toLowerCase(); return (x ? list.filter((c) => c.name.toLowerCase().includes(x) || c.id.toLowerCase().includes(x)) : list).slice(0, 24); };
  if (!isOpen) return null;

  const icon = (id: string) => <img src={getChampIconUrl(id)} onError={handleChampIconError} alt="" className="w-6 h-6 rounded" />;
  const tbl = (rows: { key: string; label: string; s: RelationStat }[], onPick?: (c: string) => void) => <MatchupTable rows={rows} onPick={onPick} />;
  const sec = (title: string, children: ReactNode, tid: string) => <div className="mt-3" data-testid={tid}><div className="text-[10px] font-mono uppercase text-lo-gold font-bold mb-1">{title}</div>{children}</div>;

  return (
    <div id="ladder-matchups-modal" role="dialog" aria-modal="true" aria-label={t('lm.title')} className="fixed inset-0 z-[110] flex items-center justify-center p-3 sm:p-6 bg-black/85 backdrop-blur-md" onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div ref={ref} tabIndex={-1} className="w-full max-w-4xl max-h-[92vh] bg-lo-deep border border-lo-gold/30 rounded-2xl shadow-2xl flex flex-col overflow-hidden text-lo-beige">
        <div className="px-5 py-3 border-b border-lo-gold/20 flex items-center justify-between bg-black/30 shrink-0">
          <div><h2 className="text-lg font-serif italic text-lo-gold">{t('lm.title')}</h2><p className="text-[10px] font-mono uppercase tracking-widest text-lo-silver/75">{t('lm.subtitle')}</p></div>
          <button onClick={onClose} aria-label={t('common.close')} className="p-1.5 text-lo-silver hover:text-lo-beige cursor-pointer"><X className="w-5 h-5" /></button>
        </div>
        <div className="p-4 overflow-y-auto space-y-3 text-xs">
          {!ready && <div className="text-lo-silver">…</div>}
          <div className="grid sm:grid-cols-2 gap-3">
            <div>
              <label className="text-[9px] font-mono uppercase text-lo-silver/70 block mb-1">{t('lm.champ')}</label>
              <div className="relative"><Search className="w-3 h-3 absolute left-2 top-2 text-lo-silver" /><input data-testid="lm-champ-search" value={champ ? name(champ) : q} onChange={(e) => { setChamp(''); setEnemy(''); setQ(e.target.value); }} placeholder={t('lm.search')} className="w-full bg-black/40 border border-white/15 rounded-lg pl-7 pr-2 py-1.5 text-[11px]" /></div>
              {!champ && q && <div className="mt-1 flex flex-wrap gap-1">{matches(allChampions, q).map((c) => <button key={c.id} data-testid={`lm-pick-${c.id}`} onClick={() => { setChamp(c.id); setQ(''); }} className="flex items-center gap-1 px-1.5 py-0.5 rounded bg-white/5 hover:bg-white/10 cursor-pointer">{icon(c.id)}{c.name}</button>)}</div>}
            </div>
            <div>
              <label className="text-[9px] font-mono uppercase text-lo-silver/70 block mb-1">{t('lm.role')}</label>
              <div className="flex gap-1 flex-wrap">{ROLES.map((r) => { const has = roles.includes(r); return <button key={r} data-testid={`lm-role-${r}`} disabled={!has} onClick={() => { setRole(r); setEnemy(''); }} className={`px-2 py-1 rounded border text-[10px] font-mono ${role === r && has ? 'bg-lo-gold/20 border-lo-gold text-lo-gold' : 'border-white/15 text-lo-silver'} ${has ? 'cursor-pointer' : 'opacity-35'}`}>{r}</button>; })}</div>
            </div>
          </div>
          {champ && ready && roles.length === 0 && <div className="text-lo-silver" data-testid="lm-nodata">{t('lm.noData')}</div>}
          {champ && roles.length > 0 && (
            <>
              <div className="flex gap-1">{(['vs', 'with'] as const).map((m) => <button key={m} data-testid={`lm-mode-${m}`} onClick={() => { setMode(m); setEnemy(''); setQe(''); }} className={`px-2 py-1 rounded border text-[10px] font-mono cursor-pointer ${mode === m ? 'bg-lo-gold/20 border-lo-gold text-lo-gold' : 'border-white/15 text-lo-silver'}`}>{t(`lm.mode.${m}` as TranslationKey)}</button>)}</div>
              <div>
                <label className="text-[9px] font-mono uppercase text-lo-silver/70 block mb-1">{t(mode === 'vs' ? 'lm.enemy' : 'lm.ally')}</label>
                <div className="relative"><Search className="w-3 h-3 absolute left-2 top-2 text-lo-silver" /><input data-testid="lm-enemy-search" value={enemy ? name(enemy) : qe} onChange={(e) => { setEnemy(''); setQe(e.target.value); }} placeholder={t('lm.searchEnemy')} className="w-full bg-black/40 border border-white/15 rounded-lg pl-7 pr-2 py-1.5 text-[11px]" /></div>
                {!enemy && qe && <div className="mt-1 flex flex-wrap gap-1">{matches(allChampions, qe).map((c) => <button key={c.id} data-testid={`lm-enemy-${c.id}`} onClick={() => { setEnemy(c.id); setQe(''); }} className="flex items-center gap-1 px-1.5 py-0.5 rounded bg-white/5 hover:bg-white/10 cursor-pointer">{icon(c.id)}{c.name}</button>)}</div>}
              </div>
              {mode === 'vs' && !enemy && sec(t('lm.laneList', { c: name(champ), r: role }), lane.length ? tbl([...lane].sort((a, b) => b.games - a.games).map((s) => ({ key: s.champ, label: `${name(s.champ)} ${role}`, s })), (c) => setEnemy(c)) : <div className="text-lo-silver">{t('lm.noLane')}</div>, 'lm-lane-list')}
              {mode === 'with' && enemy && syn && (
                <>
                  {syn.general && <WrSummary title={t('lm.synGeneral')} wr={syn.general.winRate} raw={syn.general.raw} />}
                  {sec(t('lm.synGeneral'), syn.general ? tbl(syn.mine.map((s2) => ({ key: 'm' + s2.role, label: `${name(champ)} ${role} + ${name(enemy)} ${s2.role}`, s: s2 }))) : <div className="text-lo-silver">{t('lm.noSample')}</div>, 'lm-syn')}
                  {sec(t('lm.synOthers'), syn.others.length ? tbl(syn.others.map((o) => ({ key: `${o.focalRole}-${o.stat.role}`, label: `${name(champ)} ${o.focalRole} + ${name(enemy)} ${o.stat.role}`, s: o.stat }))) : <div className="text-lo-silver">{t('lm.noSample')}</div>, 'lm-syn-others')}
                </>
              )}
              {mode === 'vs' && enemy && view && (
                <>
                  {(view.lane ?? view.general) && <WrSummary title={view.lane ? t('lm.sameLane', { r: role }) : t('lm.general')} wr={view.lane ? view.lane.winRate : view.general!.winRate} raw={view.lane ? view.lane.raw : view.general!.raw} />}
                  {sec(t('lm.sameLane', { r: role }), view.lane ? tbl([{ key: 'lane', label: `${name(champ)} ${role} vs ${name(enemy)} ${role}`, s: view.lane }]) : <div className="text-lo-silver">{t('lm.noSample')}</div>, 'lm-same-lane')}
                  {view.lane && sec(t('lm.tl.title'), <TimelineChart matchup={tl?.matchup ?? null} general={tl?.general ?? null} enemyName={name(enemy)} />, 'lm-tl-sec')}
                  {view.lane && sec(t('lm.b.title'), <MatchupBuild ctx={bld?.lane ?? null} ctxTeam={bld?.team ?? null} catalog={catalog} />, 'lm-build-sec')}
                  {sec(t('lm.general'), view.general ? <div><div className="text-[12px] mb-1"><span className={view.general.winRate >= 0.5 ? 'text-emerald-400 font-bold' : 'text-[#ee5a5a] font-bold'}>{(view.general.winRate * 100).toFixed(1)}%</span> <span className="text-lo-silver">({view.general.raw} {t('lm.games')})</span></div>{(view.general.byEnemyRole.length > 1 || !view.lane) && tbl(view.general.byEnemyRole.map((s) => ({ key: 'g' + s.role, label: `${name(champ)} ${role} vs ${name(enemy)} ${s.role}`, s })))}</div> : <div className="text-lo-silver">{t('lm.noSample')}</div>, 'lm-general')}
                  {sec(t('lm.others'), view.others.length ? tbl(view.others.map((o) => ({ key: `${o.focalRole}-${o.enemyRole}`, label: `${name(champ)} ${o.focalRole} vs ${name(enemy)} ${o.enemyRole}`, s: o.stat }))) : <div className="text-lo-silver">{t('lm.noSample')}</div>, 'lm-others')}
                </>
              )}
            </>
          )}
          <div className="text-[9px] text-lo-silver/70">{t('lm.note')}</div>
        </div>
      </div>
    </div>
  );
}
