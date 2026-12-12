/** Pestañas del perfil con ordenamiento y filtros: tabla de campeones, maestría y filtros del análisis. */
import { useMemo, useState } from 'react';
import type { Champion } from '../types';
import type { RiotMasteryRow } from '../services/riotClient';
import type { HistoryEntry } from '../companion/historyStore';
import { useTranslation, type TranslationKey } from '../i18n';
import { Icon } from '../companion/HistoryApp';
import { championPool } from './profileStats';

type PoolRow = ReturnType<typeof championPool>[number];
const pct = (n: number) => `${Math.round(n * 100)}%`;
const wrColor = (w: number) => (w >= 0.55 ? 'text-emerald-300' : w < 0.47 ? 'text-red-300' : 'text-lo-beige');
const ROLES = ['TOP', 'JUNGLE', 'MID', 'ADC', 'SUPPORT'] as const;
const CLASSES = ['Tank', 'Mage', 'Assassin', 'Marksman', 'Support', 'Fighter'] as const;

type SortDir = 'asc' | 'desc';
function SortTh({ label, k, sort, onSort, testid }: { label: string; k: string; sort: { key: string; dir: SortDir }; onSort: (k: string) => void; testid: string }) {
  const active = sort.key === k;
  return (
    <th scope="col" aria-sort={active ? (sort.dir === 'asc' ? 'ascending' : 'descending') : 'none'} className="py-1">
      <button type="button" data-testid={testid} onClick={() => onSort(k)} className={`inline-flex items-center gap-1 cursor-pointer hover:text-lo-gold ${active ? 'text-lo-gold' : ''}`}>
        {label}<span aria-hidden="true" className="text-[10px]">{active ? (sort.dir === 'asc' ? '▲' : '▼') : '↕'}</span>
      </button>
    </th>
  );
}

export function ChampionsTable({ pool, champs }: { pool: PoolRow[]; champs: Map<string, Champion> }) {
  const { t } = useTranslation();
  const [sort, setSort] = useState<{ key: string; dir: SortDir }>({ key: 'games', dir: 'desc' });
  const onSort = (k: string) => setSort((s) => (s.key === k ? { key: k, dir: s.dir === 'asc' ? 'desc' : 'asc' } : { key: k, dir: k === 'name' || k === 'role' ? 'asc' : 'desc' }));
  const rows = useMemo(() => {
    const val = (c: PoolRow): number | string => {
      switch (sort.key) {
        case 'name': return c.championId.toLowerCase();
        case 'wr': return c.winRate;
        case 'kda': return c.kda;
        case 'cs': return c.csPerMin || 0;
        case 'role': return c.role ?? 'zzz';
        default: return c.games;
      }
    };
    const m = sort.dir === 'asc' ? 1 : -1;
    return [...pool].sort((a, b) => { const x = val(a), y = val(b); return (x < y ? -1 : x > y ? 1 : b.games - a.games) * m; });
  }, [pool, sort]);
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-xs" data-testid="profile-champ-table">
        <thead className="text-lo-silver text-left"><tr>
          <SortTh label={t('hist.col.champion')} k="name" sort={sort} onSort={onSort} testid="champ-sort-name" />
          <SortTh label={t('profile.games')} k="games" sort={sort} onSort={onSort} testid="champ-sort-games" />
          <SortTh label={t('profile.wr')} k="wr" sort={sort} onSort={onSort} testid="champ-sort-wr" />
          <SortTh label="KDA" k="kda" sort={sort} onSort={onSort} testid="champ-sort-kda" />
          <SortTh label="CS/min" k="cs" sort={sort} onSort={onSort} testid="champ-sort-cs" />
          <SortTh label={t('profile.rolecol')} k="role" sort={sort} onSort={onSort} testid="champ-sort-role" />
        </tr></thead>
        <tbody>{rows.map((c) => <tr key={c.championId} className="border-t border-white/5"><td className="py-1"><span className="inline-flex items-center gap-2"><Icon champs={champs} id={c.championId} size={22} />{c.championId}</span></td><td>{c.games}</td><td className={wrColor(c.winRate)}>{pct(c.winRate)}</td><td>{c.k}/{c.d}/{c.a} · {c.kda}</td><td>{c.csPerMin || '—'}</td><td>{c.role ? t(`profile.role.${c.role}` as TranslationKey) : '—'}</td></tr>)}</tbody>
      </table>
    </div>
  );
}

const selCls = 'bg-black/50 border border-white/20 rounded px-1.5 py-1 text-[11px]';

export function MasteryList({ masteries, byKey }: { masteries: RiotMasteryRow[]; byKey: Map<number, Champion> }) {
  const { t } = useTranslation();
  const [q, setQ] = useState('');
  const [minLevel, setMinLevel] = useState(0);
  const [cls, setCls] = useState('');
  const [sortBy, setSortBy] = useState<'points' | 'level' | 'name'>('points');
  const [all, setAll] = useState(false);
  const list = useMemo(() => {
    const needle = q.trim().toLowerCase();
    const f = masteries.filter((m) => {
      const c = byKey.get(m.championId);
      if (m.championLevel < minLevel) return false;
      if (cls && !(c?.tags ?? []).includes(cls)) return false;
      if (needle && !(c?.name ?? `#${m.championId}`).toLowerCase().includes(needle)) return false;
      return true;
    });
    f.sort((a, b) => sortBy === 'name'
      ? (byKey.get(a.championId)?.name ?? '').localeCompare(byKey.get(b.championId)?.name ?? '')
      : sortBy === 'level' ? b.championLevel - a.championLevel || b.championPoints - a.championPoints : b.championPoints - a.championPoints);
    return f;
  }, [masteries, byKey, q, minLevel, cls, sortBy]);
  const shown = all ? list : list.slice(0, 20);
  const dirty = q !== '' || minLevel !== 0 || cls !== '';
  return (
    <div>
      <div className="flex flex-wrap items-center gap-2 mb-2" data-testid="mastery-filters">
        <input data-testid="mastery-search" type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder={t('profile.filter.search')} aria-label={t('profile.filter.search')} className={`${selCls} w-36`} />
        <select data-testid="mastery-level" value={minLevel} onChange={(e) => setMinLevel(Number(e.target.value))} aria-label={t('profile.filter.minLevel')} className={selCls}>
          <option value={0}>{t('profile.filter.minLevel')}</option>
          {[4, 5, 6, 7].map((l) => <option key={l} value={l}>M{l}+</option>)}
        </select>
        <select data-testid="mastery-class" value={cls} onChange={(e) => setCls(e.target.value)} aria-label={t('board.classesLabel')} className={selCls}>
          <option value="">{t('board.classAll')}</option>
          {CLASSES.map((c) => <option key={c} value={c}>{t(`board.class${c}` as TranslationKey)}</option>)}
        </select>
        <select data-testid="mastery-sort" value={sortBy} onChange={(e) => setSortBy(e.target.value as typeof sortBy)} aria-label={t('profile.filter.sortBy')} className={selCls}>
          <option value="points">{t('profile.filter.byPoints')}</option>
          <option value="level">{t('profile.filter.byLevel')}</option>
          <option value="name">{t('profile.filter.byName')}</option>
        </select>
        {dirty && <button type="button" onClick={() => { setQ(''); setMinLevel(0); setCls(''); }} className="text-[11px] underline text-lo-silver hover:text-lo-gold">{t('hist.filter.clear')}</button>}
        <span className="text-[11px] text-lo-silver ml-auto" data-testid="mastery-count">{t('profile.filter.shown', { n: shown.length, total: list.length })}</span>
      </div>
      {list.length === 0 ? <div className="text-sm text-lo-silver">{t('profile.filter.none')}</div> : (
        <div className="grid sm:grid-cols-2 gap-x-6">
          {shown.map((m) => { const c = byKey.get(m.championId); return (
            <div key={m.championId} className="flex items-center gap-2 text-xs py-1 border-b border-white/5">
              {c ? <img src={c.image} alt={c.name} width={28} height={28} className="rounded" /> : <span className="w-7 h-7 rounded bg-white/10" />}
              <span className="flex-1 truncate">{c?.name ?? `#${m.championId}`}</span>
              <span className="px-1.5 rounded bg-lo-gold/20 text-lo-gold">M{m.championLevel}</span>
              <span className="w-20 text-right text-lo-silver">{m.championPoints.toLocaleString()}</span>
            </div>
          ); })}
        </div>
      )}
      {list.length > 20 && <button type="button" data-testid="mastery-all" onClick={() => setAll((v) => !v)} className="mt-2 w-full py-1 rounded border border-white/15 text-xs text-lo-silver hover:text-lo-gold">{all ? t('profile.filter.less') : t('profile.filter.more', { n: list.length })}</button>}
    </div>
  );
}

/** Filtros del análisis y coach: rol, campeón, resultado y últimas N partidas. */
export function useAnalysisFilter(entries: HistoryEntry[]) {
  const [role, setRole] = useState('');
  const [champ, setChamp] = useState('');
  const [result, setResult] = useState<'ALL' | 'WIN' | 'LOSS'>('ALL');
  const [last, setLast] = useState(0);
  const champsIn = useMemo(() => [...new Set(entries.map((e) => e.championId).filter((c): c is string => !!c))].sort(), [entries]);
  const filtered = useMemo(() => {
    const f = entries.filter((e) => (!role || e.role === role) && (!champ || e.championId === champ) && (result === 'ALL' || (result === 'WIN') === e.win));
    return last > 0 ? f.slice(0, last) : f; // entries ya vienen de más reciente a más antigua
  }, [entries, role, champ, result, last]);
  const dirty = !!role || !!champ || result !== 'ALL' || last > 0;
  const reset = () => { setRole(''); setChamp(''); setResult('ALL'); setLast(0); };
  return { filtered, dirty, role, setRole, champ, setChamp, result, setResult, last, setLast, champsIn, reset };
}

export function AnalysisFilterBar({ f, total }: { f: ReturnType<typeof useAnalysisFilter>; total: number }) {
  const { t } = useTranslation();
  return (
    <div className="flex flex-wrap items-center gap-2" data-testid="analysis-filters" role="group" aria-label={t('profile.filter.analysis')}>
      <select data-testid="analysis-role" value={f.role} onChange={(e) => f.setRole(e.target.value)} aria-label={t('profile.rolecol')} className={selCls}>
        <option value="">{t('profile.rolecol')}: {t('board.classAll')}</option>
        {ROLES.map((r) => <option key={r} value={r}>{t(`profile.role.${r}` as TranslationKey)}</option>)}
      </select>
      <select data-testid="analysis-champ" value={f.champ} onChange={(e) => f.setChamp(e.target.value)} aria-label={t('hist.col.champion')} className={selCls}>
        <option value="">{t('hist.col.champion')}: {t('board.classAll')}</option>
        {f.champsIn.map((c) => <option key={c} value={c}>{c}</option>)}
      </select>
      <select data-testid="analysis-result" value={f.result} onChange={(e) => f.setResult(e.target.value as 'ALL' | 'WIN' | 'LOSS')} aria-label={t('hist.filter.result')} className={selCls}>
        {(['ALL', 'WIN', 'LOSS'] as const).map((r) => <option key={r} value={r}>{t(`hist.result.${r}` as TranslationKey)}</option>)}
      </select>
      <select data-testid="analysis-last" value={f.last} onChange={(e) => f.setLast(Number(e.target.value))} aria-label={t('profile.filter.last')} className={selCls}>
        <option value={0}>{t('profile.filter.last')}: {t('board.classAll')}</option>
        {[10, 20, 50].map((n) => <option key={n} value={n}>{t('profile.filter.lastN', { n })}</option>)}
      </select>
      {f.dirty && <button type="button" onClick={f.reset} className="text-[11px] underline text-lo-silver hover:text-lo-gold">{t('hist.filter.clear')}</button>}
      <span className="text-[11px] text-lo-silver ml-auto" data-testid="analysis-count">{t('profile.filter.games', { n: f.filtered.length, total })}</span>
    </div>
  );
}
