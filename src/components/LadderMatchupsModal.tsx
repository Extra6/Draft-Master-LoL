import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { ArrowLeft, Search } from 'lucide-react';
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
export default function LadderMatchupsModal({ onClose, allChampions }: { onClose: () => void; allChampions: Champion[] }) {
  const { t } = useTranslation();
  const [ready, setReady] = useState(false);
  const [champ, setChamp] = useState('');
  const [role, setRole] = useState('MID');
  const [enemy, setEnemy] = useState('');
  const [q, setQ] = useState('');
  const [qe, setQe] = useState('');
  const [catalog, setCatalog] = useState<ItemCatalog | null>(null);
  const [tlReady, setTlReady] = useState(false);
  const [mode, setMode] = useState<'vs' | 'with'>('vs');
  const [browseRole, setBrowseRole] = useState('MID');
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
  const browseList = useMemo(() => {
    if (!ready) return [];
    const x = q.trim().toLowerCase();
    return allChampions.filter((c) => (!x || c.name.toLowerCase().includes(x) || c.id.toLowerCase().includes(x)) && ladderFocalRoles(c.id).includes(browseRole)).sort((a, b) => a.name.localeCompare(b.name));
  }, [allChampions, ready, q, browseRole]);
  const rated = useMemo(() => lane.filter((s2) => s2.raw >= 30), [lane]);
  const best = useMemo(() => [...rated].sort((a, b) => b.shrunk - a.shrunk).filter((s2) => s2.winRate > 0.5).slice(0, 6), [rated]);
  const worst = useMemo(() => [...rated].sort((a, b) => a.shrunk - b.shrunk).filter((s2) => s2.winRate < 0.5).slice(0, 6), [rated]);
  const matches = (list: Champion[], s: string) => { const x = s.trim().toLowerCase(); return (x ? list.filter((c) => c.name.toLowerCase().includes(x) || c.id.toLowerCase().includes(x)) : list).slice(0, 24); };
  const icon = (id: string) => <img src={getChampIconUrl(id)} onError={handleChampIconError} alt="" className="w-6 h-6 rounded" />;
  const tbl = (rows: { key: string; label: string; s: RelationStat }[], onPick?: (c: string) => void) => <MatchupTable rows={rows} onPick={onPick} />;
  const sec = (title: string, children: ReactNode, tid: string) => <div className="mt-3" data-testid={tid}><div className="text-[10px] font-mono uppercase text-lo-gold font-bold mb-1">{title}</div>{children}</div>;

  return (
    <div id="ladder-matchups-page" data-testid="ladder-matchups-page" className="flex-1 min-h-0 overflow-y-auto bg-lo-deep text-lo-beige">
      <div className="max-w-6xl mx-auto p-4 lg:p-6 space-y-4">
        <div className="flex items-center gap-3">
          <button type="button" data-testid="lm-back" onClick={onClose} className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-white/15 text-xs text-lo-silver hover:text-lo-gold cursor-pointer"><ArrowLeft className="w-3.5 h-3.5" />{t('lm.back')}</button>
          <div><h1 className="text-xl font-bold text-lo-gold">{t('lm.title')}</h1><p className="text-xs text-lo-silver">{t('lm.subtitle')}</p></div>
        </div>
        <div className="text-xs space-y-3">
          {!ready && <div className="text-lo-silver">…</div>}
          <div className="grid lg:grid-cols-[19rem_1fr] gap-4 items-start">
            <aside className="rounded-xl border border-white/10 bg-black/30 p-3 space-y-2 lg:sticky lg:top-0" data-testid="lm-browser">
              <div className="relative"><Search className="w-3 h-3 absolute left-2 top-2.5 text-lo-silver" /><input data-testid="lm-champ-search" value={q} onChange={(e) => setQ(e.target.value)} placeholder={t('lm.search')} aria-label={t('lm.champ')} className="w-full bg-black/40 border border-white/15 rounded pl-7 pr-2 py-1.5 text-xs" /></div>
              <div className="flex gap-1 flex-wrap" role="group" aria-label={t('lm.role')}>
                {ROLES.map((r) => <button key={r} type="button" data-testid={`lm-browse-role-${r}`} aria-pressed={browseRole === r} onClick={() => setBrowseRole(r)} className={`px-2 py-1 rounded border text-[10px] font-mono cursor-pointer ${browseRole === r ? 'bg-lo-gold/20 border-lo-gold text-lo-gold' : 'border-white/15 text-lo-silver hover:text-lo-beige'}`}>{r}</button>)}
              </div>
              <div className="grid grid-cols-4 gap-1.5 max-h-[60vh] overflow-y-auto pr-1" data-testid="lm-grid">
                {browseList.map((c) => <button key={c.id} type="button" data-testid={`lm-pick-${c.id}`} title={c.name} aria-label={c.name} aria-pressed={champ === c.id} onClick={() => { setChamp(c.id); setRole(browseRole); setEnemy(''); setQe(''); }} className={`flex flex-col items-center gap-0.5 p-1 rounded border cursor-pointer ${champ === c.id ? 'border-lo-gold bg-lo-gold/10' : 'border-transparent hover:bg-white/5'}`}><img src={getChampIconUrl(c.id)} onError={handleChampIconError} alt="" className="w-9 h-9 rounded" /><span className="text-[9px] text-lo-silver truncate w-full text-center">{c.name}</span></button>)}
                {ready && browseList.length === 0 && <div className="col-span-4 text-lo-silver py-2">{t('lm.noneRole')}</div>}
              </div>
            </aside>
            <div className="space-y-3 min-w-0">
              {!champ && <div className="rounded-xl border border-dashed border-white/15 p-6 text-center text-lo-silver" data-testid="lm-empty">{t('lm.pickHint')}</div>}
              {champ && <div className="flex items-center gap-3 rounded-xl border border-white/10 bg-black/30 p-3"><img src={getChampIconUrl(champ)} onError={handleChampIconError} alt="" className="w-12 h-12 rounded" /><div className="flex-1 min-w-0"><div className="text-base font-bold">{name(champ)}</div><div className="flex gap-1 flex-wrap mt-1" role="group" aria-label={t('lm.role')}>{ROLES.map((r) => { const has = roles.includes(r); return <button key={r} type="button" data-testid={`lm-role-${r}`} disabled={!has} aria-pressed={role === r && has} onClick={() => { setRole(r); setEnemy(''); }} className={`px-2 py-1 rounded border text-[10px] font-mono ${role === r && has ? 'bg-lo-gold/20 border-lo-gold text-lo-gold' : has ? 'border-white/15 text-lo-silver hover:text-lo-beige cursor-pointer' : 'border-white/5 text-lo-silver/30'}`}>{r}</button>; })}</div></div></div>}
              {champ && mode === 'vs' && !enemy && (best.length > 0 || worst.length > 0) && (
                <div className="grid sm:grid-cols-2 gap-3" data-testid="lm-bestworst">
                  {([['lm.best', best, 'text-emerald-300'], ['lm.worst', worst, 'text-red-300']] as const).map(([k, list, cls]) => (
                    <div key={k} className="rounded-xl border border-white/10 bg-black/30 p-3">
                      <div className={`text-[11px] font-bold uppercase mb-1 ${cls}`}>{t(k)}</div>
                      {list.map((s2) => <button key={s2.champ} type="button" data-testid={`lm-bw-${s2.champ}`} onClick={() => setEnemy(s2.champ)} className="w-full flex items-center gap-2 py-1 border-b border-white/5 text-left hover:bg-white/5 cursor-pointer"><img src={getChampIconUrl(s2.champ)} onError={handleChampIconError} alt="" className="w-6 h-6 rounded" /><span className="flex-1 truncate">{name(s2.champ)}</span><span className={`font-bold ${s2.winRate >= 0.5 ? 'text-emerald-300' : 'text-red-300'}`}>{(s2.winRate * 100).toFixed(1)}%</span><span className="w-12 text-right text-lo-silver">{s2.raw}</span></button>)}
                    </div>
                  ))}
                </div>
              )}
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
          <div className="text-[10px] text-lo-silver/70">{t('lm.note')}</div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
