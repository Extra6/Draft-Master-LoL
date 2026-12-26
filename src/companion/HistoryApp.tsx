import { useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation, type TranslationKey } from '../i18n';
import { SafeImg } from './SafeImg';
import PracticePanel from './PracticePanel';
import { applyBackup, backupFileName, buildBackup, parseBackup } from './backup';
import { loadNotes, saveNotes } from './matchupNotes';
import type { Champion } from '../types';
import { getAllChampions } from '../services/lolService';
import { aggregateHistory, entryKey, filterHistory, loadHistory, LOCAL_PLAYER, NO_FILTER, recordEntries, saveHistory, type HistoryEntry, type HistoryFilter, type HistoryStats, type QueueFilter } from './historyStore';
import { analyzeOne, rosterTargets } from './rosterHistorySync';
import { fetchMatchAnalysis } from '../services/riotClient';
import { demoHistory } from './demoHistory';
import { demoRiotMatch } from './demoRiotMatch';
import { MatchDetailLoader, canLoadDetail } from './detail/MatchDetailLoader';
import { cacheMatch, getCachedMatch } from './detail/matchDetailStore';
import type { PostGameMatchInput } from './postGame';
import { PlaystyleMixCard } from './PlaystyleMixCard';
import { useDdragon } from './detail/useDdragon';
import { useRosterHistorySync } from './useRosterHistorySync';
import { loadTeamPrepWorkspace } from '../teamPrep/storage';
import { buildCoachReport, goalProgress, loadGoals, makeGoal, saveGoals, type CoachGoal, type CoachPriority } from '../coach/improvementCoach';
import { formatTimestamp } from '../vod/vodReview';
import { VodReviewPanel } from '../vod/VodReviewPanel';

type Tab = 'matches' | 'stats' | 'coach' | 'vod' | 'practice';
const pct = (n: number) => `${Math.round(n * 100)}%`;
const fmtDate = (ts: number) => new Date(ts).toLocaleDateString(undefined, { day: '2-digit', month: 'short' });

export function useChampions(): Map<string, Champion> {
  const [list, setList] = useState<Champion[]>([]);
  useEffect(() => { let on = true; getAllChampions().then((c) => { if (on) setList(c); }).catch(() => {}); return () => { on = false; }; }, []);
  return useMemo(() => new Map(list.map((c) => [c.id.toLowerCase(), c])), [list]);
}

export function Icon({ champs, id, size = 28 }: { champs: Map<string, Champion>; id: string | null; size?: number }) {
  const c = id ? champs.get(id.toLowerCase()) : undefined;
  return c ? <SafeImg src={c.image} alt={c.name} width={size} height={size} className="rounded border border-white/20" /> : <div style={{ width: size, height: size }} className="rounded bg-white/10 border border-white/10" />;
}

function StatBox({ label, value }: { label: string; value: string | number }) {
  return <div className="rounded-lg border border-white/10 bg-black/30 px-3 py-2"><div className="text-[10px] uppercase text-lo-silver/80">{label}</div><div className="text-lg font-bold text-lo-beige">{value}</div></div>;
}

export function StatsTab({ stats, entries, champs }: { stats: HistoryStats; entries: HistoryEntry[]; champs: Map<string, Champion> }) {
  const { t } = useTranslation();
  return (
    <div className="space-y-4" data-testid="hist-stats">
      <div className="grid grid-cols-2 md:grid-cols-6 gap-2">
        <StatBox label={t('hist.winRate')} value={pct(stats.winRate)} />
        <StatBox label={t('hist.kda')} value={stats.kda} />
        <StatBox label={t('hist.csMin')} value={stats.csPerMin} />
        <StatBox label={t('hist.visMin')} value={stats.visionPerMin} />
        <StatBox label={t('hist.dmgMin')} value={stats.damagePerMin} />
        <StatBox label={t('hist.avgDeaths')} value={stats.avgDeaths} />
      </div>
      <div className="flex flex-wrap items-center gap-3 text-xs text-lo-silver">
        <span>{t('hist.form')}:</span>
        <span className="flex gap-1" data-testid="hist-form">{stats.form.map((w, i) => <span key={i} className={`w-3 h-3 rounded-sm ${w ? 'bg-emerald-400' : 'bg-red-400/80'}`} />)}</span>
        {stats.streak && stats.streak.length >= 2 && <span>{t(stats.streak.win ? 'hist.streak.win' : 'hist.streak.loss', { n: stats.streak.length })}</span>}
        {stats.trend && <span>{t('hist.trend', { a: stats.trend.recentGames, w: Math.round(stats.trend.recentWinRate * 100), b: stats.trend.previousGames, p: Math.round(stats.trend.previousWinRate * 100) })}</span>}
      </div>
      <div className="grid md:grid-cols-2 gap-4">
        <div>
          <div className="text-xs font-bold text-lo-gold uppercase mb-1">{t('hist.byChampion')}</div>
          <table className="w-full text-xs" data-testid="hist-by-champion"><thead><tr className="text-lo-silver/80 text-left"><th>{t('hist.col.champion')}</th><th>{t('hist.col.games')}</th><th>{t('hist.col.wr')}</th><th>{t('hist.kda')}</th><th>{t('hist.csMin')}</th></tr></thead>
            <tbody>{stats.byChampion.slice(0, 12).map((c) => (
              <tr key={c.championId} className="border-t border-white/5"><td className="py-1 flex items-center gap-2"><Icon champs={champs} id={c.championId} size={22} />{c.championId}</td><td>{c.games}</td><td className={c.winRate >= 0.5 ? 'text-emerald-300' : 'text-red-300'}>{pct(c.winRate)}</td><td>{c.kda}</td><td>{c.csPerMin}</td></tr>
            ))}</tbody></table>
        </div>
        <div>
          <div className="text-xs font-bold text-lo-gold uppercase mb-1">{t('hist.byRole')}</div>
          <table className="w-full text-xs" data-testid="hist-by-role"><thead><tr className="text-lo-silver/80 text-left"><th>{t('hist.col.role')}</th><th>{t('hist.col.games')}</th><th>{t('hist.col.wr')}</th><th>{t('hist.kda')}</th><th>{t('hist.csMin')}</th></tr></thead>
            <tbody>{stats.byRole.map((r) => (
              <tr key={r.role} className="border-t border-white/5"><td className="py-1">{r.role}</td><td>{r.games}</td><td className={r.winRate >= 0.5 ? 'text-emerald-300' : 'text-red-300'}>{pct(r.winRate)}</td><td>{r.kda}</td><td>{r.csPerMin}</td></tr>
            ))}</tbody></table>
        </div>
      </div>
      <PlaystyleMixCard entries={entries} champs={champs} />
    </div>
  );
}

const PAGE = 25;
export function MatchesTab({ entries, champs, onVod, rosterNames, onAnalyze, analysis, canAnalyze, demo, onAnalyzed }: { demo: boolean; onAnalyzed: (e: HistoryEntry) => void; entries: HistoryEntry[]; champs: Map<string, Champion>; onVod: (id: string) => void; rosterNames: Map<string, string>; onAnalyze: (e: HistoryEntry) => void; analysis: Record<string, string>; canAnalyze: (e: HistoryEntry) => boolean }) {
  const { t } = useTranslation();
  const [open, setOpen] = useState<string | null>(null);
  const [shown, setShown] = useState(PAGE);
  const dd = useDdragon();
  useEffect(() => { setShown(PAGE); }, [entries.length]);
  const closeDetail = (k: string) => { setOpen(null); requestAnimationFrame(() => document.getElementById(`hist-row-${k}`)?.scrollIntoView({ block: 'nearest' })); };
  const backBtn = (k: string, id: string) => (
    <button type="button" data-testid={id} onClick={() => closeDetail(k)} className="px-2 py-1 rounded border border-lo-gold/50 bg-[#0b0e13] text-lo-gold text-[11px] font-bold hover:bg-lo-gold/10">← {t('hist.backToList')}</button>
  );
  return (
    <div className="space-y-2" data-testid="hist-matches">
      {entries.slice(0, shown).map((e) => {
        const a = e.analysis;
        const k = entryKey(e);
        const isOpen = open === k;
        return (
          <div key={k} id={`hist-row-${k}`} data-testid="hist-match" className={`rounded-lg border ${e.win ? 'border-emerald-400/30' : 'border-red-400/30'} bg-black/30`}>
            <button type="button" className="w-full flex items-center gap-3 p-2 text-left" onClick={() => setOpen(isOpen ? null : k)} aria-expanded={isOpen}>
              <Icon champs={champs} id={e.championId} size={36} />
              <div className="flex-1 min-w-0">
                {e.puuid && <div className="text-[10px] text-lo-gold">{rosterNames.get(e.puuid) ?? e.playerName ?? ''}</div>}
                <div className="text-sm font-bold"><span className={e.win ? 'text-emerald-300' : 'text-red-300'}>{t(e.win ? 'hist.win' : 'hist.loss')}</span> · {e.championId ?? '?'} {e.role ? `· ${e.role}` : ''} {e.opponentChampionId ? <span className="text-lo-silver font-normal">{t('hist.vs', { c: e.opponentChampionId })}</span> : null}</div>
                <div className="text-[11px] text-lo-silver">{e.kills}/{e.deaths}/{e.assists}{e.partial ? '' : ` · ${Math.round(e.cs / Math.max(1, e.durationSec / 60) * 10) / 10} CS/min`} · {t('hist.dur', { m: Math.round(e.durationSec / 60) })} · {fmtDate(e.ts)}</div>
              </div>
              {e.card && (
                <div className="hidden sm:flex items-center gap-2 shrink-0" data-testid="hist-card">
                  <div className="flex flex-col gap-0.5">
                    {e.card.spells.map((sp, i) => { const u = dd.spellUrl(sp); return u ? <img key={i} src={u} alt={dd.spellName(sp)} title={dd.spellName(sp)} width={16} height={16} className="rounded" draggable={false} /> : <span key={i} className="w-4 h-4 rounded bg-white/10" />; })}
                  </div>
                  <div className="flex flex-col gap-0.5">
                    {[e.card.keystone, e.card.subStyle].map((r, i) => { const u = r ? (i === 0 ? dd.runeUrl(r) : dd.treeUrl(r)) : null; return u ? <img key={i} src={u} alt="" width={16} height={16} className="rounded-full bg-black/60" draggable={false} /> : <span key={i} className="w-4 h-4 rounded-full bg-white/10" />; })}
                  </div>
                  <div className="grid grid-cols-4 gap-0.5">
                    {e.card.items.slice(0, 7).map((it, i) => { const u = it > 0 ? dd.itemUrl(it) : null; return u ? <img key={i} src={u} alt={dd.itemName(it)} title={dd.itemName(it)} width={20} height={20} className="rounded" draggable={false} /> : <span key={i} className="w-5 h-5 rounded bg-white/10" />; })}
                  </div>
                  <div className="text-[10px] text-lo-silver leading-tight text-right w-14">
                    <div>{t('profile.m.level', { n: e.card.level })}</div>
                    {e.card.kp !== null && <div>KP {Math.round(e.card.kp * 100)}%</div>}
                    {e.card.multi >= 2 && <div className="text-amber-300">{t(`profile.m.multi${Math.min(5, e.card.multi)}` as TranslationKey)}</div>}
                  </div>
                </div>
              )}
              {a && <span className="text-[10px] text-lo-gold">{t(`hist.traj.${a.trajectory}` as TranslationKey)}</span>}
            </button>
            {isOpen && (
              <div className="border-t border-white/10 p-3 space-y-2 text-xs" data-testid="hist-match-detail">
                <div className="sticky top-0 z-10 -mx-3 -mt-3 px-3 py-1.5 bg-[#0b0e13]/95 backdrop-blur border-b border-white/10">{backBtn(k, 'hist-back-list')}</div>
                {canLoadDetail(e, demo) ? (
                  <>
                    <MatchDetailLoader entry={e} demo={demo} onAnalyzed={onAnalyzed} />
                    {a && a.moments.length > 0 && <button type="button" data-testid="hist-open-vod" className="px-2 py-1 rounded border border-lo-gold/50 text-lo-gold text-[11px]" onClick={() => onVod(e.matchId)}>{t('hist.openVod')}</button>}
                  </>
                ) : !a ? (
                  <div className="space-y-2" data-testid="hist-no-analysis">
                    <div className="text-lo-silver">{t(e.partial ? 'hist.partial' : 'hist.noAnalysis')}</div>
                    {canAnalyze(e) ? (
                      <div className="flex items-center gap-2">
                        <button type="button" data-testid="hist-analyze" disabled={analysis[k] === 'loading'} onClick={() => onAnalyze(e)} className="px-2 py-1 rounded border border-lo-gold/50 text-lo-gold text-[11px] disabled:opacity-50">{t('hist.analyze')}</button>
                        {analysis[k] === 'loading' && <span className="text-lo-silver">{t('hist.analyzing')}</span>}
                        {analysis[k] && analysis[k] !== 'loading' && <span className="text-red-300" data-testid="hist-analyze-error">{t('hist.analyzeFail', { e: analysis[k] })}</span>}
                      </div>
                    ) : <div className="text-lo-silver/80">{t('hist.analyzeNoTarget')}</div>}
                  </div>
                ) : (
                  <>
                    <div className="flex flex-wrap gap-2">
                      {a.phases.map((p) => <span key={p.phase} className="px-2 py-0.5 rounded border border-white/10 text-[10px]">{p.phase}: {p.verdict}</span>)}
                      <span className="px-2 py-0.5 rounded border border-white/10 text-[10px]">{t('hist.kda')} {Math.round(((e.kills + e.assists) / Math.max(1, e.deaths)) * 10) / 10}</span>
                      {a.killParticipationPct !== null && <span className="px-2 py-0.5 rounded border border-white/10 text-[10px]">KP {Math.round(a.killParticipationPct)}%</span>}
                    </div>
                    {a.mistakes.length > 0 && <div><div className="font-bold text-amber-300">{t('hist.mistakes')}</div>{a.mistakes.map((m) => <div key={m.id} className="text-lo-beige/85">• {m.title}{m.timestampLabel ? ` (${m.timestampLabel})` : ''}: {m.detail}</div>)}</div>}
                    {a.strengths.length > 0 && <div><div className="font-bold text-emerald-300">{t('hist.strengths')}</div>{a.strengths.map((m) => <div key={m.id} className="text-lo-beige/85">• {m.title}: {m.detail}</div>)}</div>}
                    {a.priorities.length > 0 && <div><div className="font-bold text-lo-gold">{t('hist.priorities')}</div>{a.priorities.map((p) => <div key={p.id} className="text-lo-beige/85">• {p.title}: {p.nextGameAction}</div>)}</div>}
                    {a.moments.length > 0 && <div><div className="font-bold text-lo-silver">{t('hist.moments')}</div><div className="flex flex-wrap gap-1">{a.moments.slice(0, 12).map((m, i) => <span key={i} className="px-1.5 py-0.5 rounded bg-white/5 text-[10px]">{formatTimestamp(m.sec)}</span>)}</div></div>}
                    {a.moments.length > 0 && <button type="button" data-testid="hist-open-vod" className="px-2 py-1 rounded border border-lo-gold/50 text-lo-gold text-[11px]" onClick={() => onVod(e.matchId)}>{t('hist.openVod')}</button>}
                  </>
                )}
                <div className="pt-1">{backBtn(k, 'hist-back-list-bottom')}</div>
              </div>
            )}
          </div>
        );
      })}
      {entries.length > shown && <button type="button" data-testid="hist-more" onClick={() => setShown((n) => n + PAGE)} className="w-full py-1.5 rounded border border-white/15 text-xs text-lo-silver hover:text-lo-gold">{t('hist.showMore', { n: entries.length - shown })}</button>}
    </div>
  );
}

export function CoachTab({ entries }: { entries: HistoryEntry[] }) {
  const { t } = useTranslation();
  const report = useMemo(() => buildCoachReport(entries), [entries]);
  const [goals, setGoals] = useState<CoachGoal[]>(() => loadGoals());
  const update = (next: CoachGoal[]) => { setGoals(next); saveGoals(next); };
  const row = (p: CoachPriority, strength: boolean) => {
    const goal = goals.find((g) => g.areaId === p.id);
    const gp = goal ? goalProgress(goal, entries) : null;
    return (
      <div key={p.id} data-testid={`coach-area-${p.id}`} className={`rounded-lg border ${strength ? 'border-emerald-400/25' : 'border-lo-gold/30'} bg-black/30 p-3 space-y-1`}>
        <div className="flex items-center gap-2"><span className="font-bold text-sm">{t(`coachp.area.${p.id}` as TranslationKey)}</span><span className="text-[10px] uppercase text-lo-silver">{t(`coachp.trend.${p.trend}` as TranslationKey)}</span></div>
        <div className="text-xs text-lo-beige/90">{t('coachp.measure', { v: p.current, t: p.target, n: p.sample })}{p.previous !== null ? ` · ${t('coachp.prev', { v: p.previous })}` : ''}</div>
        {!strength && <div className="text-xs text-lo-gold">{p.goal}</div>}
        {!strength && (
          <div className="flex items-center gap-2 text-[11px]">
            {!goal ? <button type="button" data-testid="coach-set-goal" className="px-2 py-1 rounded border border-lo-gold/50 text-lo-gold" onClick={() => update([...goals.filter((g) => g.areaId !== p.id), makeGoal(p)])}>{t('coachp.setGoal')}</button>
              : <>
                <span className="text-emerald-300">{gp?.status === 'ACHIEVED' ? t('coachp.goalAchieved') : t('coachp.goalActive')}</span>
                <span className="text-lo-silver">{gp && gp.gamesSince > 0 ? t('coachp.goalProgress', { g: gp.gamesSince, v: gp.current ?? '-', p: gp.pct }) : t('coachp.goalNone')}</span>
                <button type="button" className="px-2 py-0.5 rounded border border-white/20 text-lo-silver" onClick={() => update(goals.filter((g) => g.areaId !== p.id))}>{t('coachp.clearGoal')}</button>
              </>}
          </div>
        )}
        {!strength && p.worstMatches.length > 0 && <div className="text-[10px] text-lo-silver/80">{t('coachp.review')}: {p.worstMatches.join(', ')}</div>}
      </div>
    );
  };
  return (
    <div className="space-y-3" data-testid="hist-coach">
      <div className="text-xs font-bold text-lo-gold uppercase">{t('coachp.title')}</div>
      {report.insufficient ? <div className="text-xs text-lo-silver">{t('coachp.insufficient', { n: 3, c: report.sample })}</div> : (
        <>
          <div className="text-xs text-lo-silver">{t('coachp.priorities')}</div>
          {report.priorities.length === 0 ? <div className="text-xs text-emerald-300">{t('coachp.noPriorities')}</div> : report.priorities.map((p) => row(p, false))}
          {report.strengths.length > 0 && <><div className="text-xs text-lo-silver pt-2">{t('coachp.strengths')}</div>{report.strengths.map((p) => row(p, true))}</>}
          <div className="text-[10px] text-lo-silver/70">{t('coachp.note')}</div>
        </>
      )}
    </div>
  );
}

export function VodReviewSection({
  entries,
  matchId,
  setMatchId,
  demo,
}: {
  entries: HistoryEntry[];
  matchId: string | null;
  setMatchId: (id: string) => void;
  demo: boolean;
}) {
  const { t } = useTranslation();
  const analyzed = useMemo(() => entries.filter((e) => e.analysis), [entries]);
  const entry = analyzed.find((e) => e.matchId === matchId) ?? analyzed[0] ?? null;
  const [loaded, setLoaded] = useState<{ key: string; match: PostGameMatchInput | null; error: string | null }>({
    key: '',
    match: null,
    error: null,
  });

  const cached = useMemo(() => {
    if (!entry) return null;
    if (demo) return demoRiotMatch();
    if (entry.puuid && canLoadDetail(entry, false)) {
      return getCachedMatch(entry.matchId, entry.puuid);
    }
    return null;
  }, [demo, entry]);

  const entryKeyStr = entry ? entryKey(entry) : '';
  const needsFetch = Boolean(entry && !demo && !cached && entry.puuid && canLoadDetail(entry, false));

  useEffect(() => {
    if (!entry || !needsFetch || !entry.puuid) return;
    let on = true;
    fetchMatchAnalysis(entry.matchId, entry.puuid)
      .then((m) => {
        if (!on) return;
        cacheMatch(entry.matchId, entry.puuid!, m);
        setLoaded({ key: entryKeyStr, match: m, error: null });
      })
      .catch((err) => {
        if (on) {
          setLoaded({ key: entryKeyStr, match: null, error: err instanceof Error ? err.message : 'error' });
        }
      });
    return () => {
      on = false;
    };
  }, [entry, entryKeyStr, needsFetch]);

  if (!entry) return <div className="text-xs text-lo-silver" data-testid="hist-vod">{t('vod.noMatches')}</div>;

  const match = cached ?? (loaded.key === entryKeyStr ? loaded.match : null);
  const matchError = !cached && loaded.key === entryKeyStr ? loaded.error : null;
  const loadingMatch = needsFetch && loaded.key !== entryKeyStr && !matchError;

  return (
    <VodReviewPanel
      entry={entry}
      match={match}
      matchOptions={analyzed}
      onSelectMatch={setMatchId}
      loadingMatch={loadingMatch}
      matchError={matchError}
    />
  );
}

export default function HistoryApp() {
  const { t } = useTranslation();
  const demo = typeof window !== 'undefined' && new URLSearchParams(window.location.search).get('demo') === '1';
  const [entries, setEntries] = useState<HistoryEntry[]>(() => (demo ? demoHistory() : loadHistory()));
  const [backupMsg, setBackupMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const exportBackup = () => {
    const blob = new Blob([JSON.stringify(buildBackup(entries, loadNotes()), null, 1)], { type: 'application/json' });
    const url = URL.createObjectURL(blob); const a = document.createElement('a');
    a.href = url; a.download = backupFileName(); document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 2000);
    setBackupMsg({ ok: true, text: t('hist.backup.exported', { n: entries.length }) });
  };
  const importBackup = async (file: File | undefined) => {
    if (!file) return;
    let text = '';
    try { text = await file.text(); } catch { setBackupMsg({ ok: false, text: t('hist.backup.err.invalid-json') }); return; }
    const parsed = parseBackup(text);
    if (parsed.ok === false) { setBackupMsg({ ok: false, text: t(`hist.backup.err.${parsed.error}` as TranslationKey) }); return; }
    const r = applyBackup({ history: loadHistory(), notes: loadNotes() }, { history: parsed.history, notes: parsed.notes });
    saveHistory(r.history); saveNotes(r.notes); setEntries(demo ? r.history : loadHistory());
    setBackupMsg({ ok: true, text: t('hist.backup.imported', { g: r.addedGames, n: r.addedNotes, s: parsed.skipped }) });
  };
  const [tab, setTab] = useState<Tab>('matches');
  const [vodMatch, setVodMatch] = useState<string | null>(null);
  const champs = useChampions();
  const [filter, setFilter] = useState<HistoryFilter>(() => {
    try { const raw = localStorage.getItem('dm_history_filter_v1'); return raw ? { ...NO_FILTER, ...JSON.parse(raw) } : NO_FILTER; } catch { return NO_FILTER; }
  });
  const setF = (patch: Partial<HistoryFilter>) => setFilter((f) => { const n = { ...f, ...patch }; try { localStorage.setItem('dm_history_filter_v1', JSON.stringify(n)); } catch { /* sin almacenamiento */ } return n; });
  const reload = () => setEntries((prev) => { const next = loadHistory(); return next.length === prev.length && next[0]?.ts === prev[0]?.ts && next.filter((e) => e.analysis).length === prev.filter((e) => e.analysis).length ? prev : next; });
  const sync = useRosterHistorySync(!demo, reload);
  const workspace = useMemo(() => { try { return loadTeamPrepWorkspace(); } catch { return null; } }, [entries.length]);
  const targets = useMemo(() => (workspace ? rosterTargets(workspace) : []), [workspace]);
  const rosterNames = useMemo(() => new Map(targets.map((x) => [x.puuid, x.name])), [targets]);
  const [analysis, setAnalysis] = useState<Record<string, string>>({});
  const mountedRef = useRef(true);
  useEffect(() => {
    mountedRef.current = true;
    if (demo) return () => { mountedRef.current = false; };
    window.addEventListener('storage', reload);
    const id = setInterval(reload, 5000);
    return () => { mountedRef.current = false; window.removeEventListener('storage', reload); clearInterval(id); };
  }, [demo]);
  const players = useMemo(() => {
    const ids = new Map<string, string>();
    for (const e of entries) if (e.puuid) ids.set(e.puuid, rosterNames.get(e.puuid) ?? e.playerName ?? e.puuid.slice(0, 6));
    return [...ids.entries()];
  }, [entries, rosterNames]);
  const hasLocal = useMemo(() => entries.some((e) => !e.puuid), [entries]);
  const championsInHistory = useMemo(() => [...new Set(entries.map((e) => e.championId).filter((x): x is string => !!x))].sort(), [entries]);
  const sorted = useMemo(() => filterHistory(entries, filter).sort((a, b) => b.ts - a.ts), [entries, filter]);
  const stats = useMemo(() => aggregateHistory(sorted), [sorted]);
  const tabs: Tab[] = ['matches', 'stats', 'coach', 'vod', 'practice'];
  const targetFor = (e: HistoryEntry) => (e.puuid ? targets.find((x) => x.puuid === e.puuid) : undefined);
  const analyze = async (e: HistoryEntry) => {
    const tg = targetFor(e); const k = entryKey(e);
    if (!tg) return;
    setAnalysis((a) => ({ ...a, [k]: 'loading' }));
    try {
      const done = await analyzeOne(e.matchId, tg, (id, puuid, region) => fetchMatchAnalysis(id, puuid, region));
      recordEntries([done]);
      if (!mountedRef.current) return;
      reload();
      setAnalysis((a) => { const n = { ...a }; delete n[k]; return n; });
    } catch (err) {
      if (mountedRef.current) setAnalysis((a) => ({ ...a, [k]: err instanceof Error ? err.message : 'error' }));
    }
  };
  const goBack = () => {
    if (window.location.hash === '#history') { window.close(); return; } // ventana de escritorio
    if (window.history.length > 1 && document.referrer.startsWith(window.location.origin)) window.history.back(); else window.location.assign('/');
  };
  const sel = 'bg-black/50 border border-white/20 rounded px-1 py-0.5 text-[11px]';
  return (
    <div className="min-h-screen bg-[#0b0e13] text-lo-beige p-4" data-testid="history-app">
      <div className="max-w-5xl mx-auto space-y-3">
        <div className="flex items-center gap-3">
          <button type="button" data-testid="hist-back" onClick={goBack} className="px-2 py-1 rounded border border-white/20 text-xs text-lo-silver hover:text-lo-gold">← {t('hist.back')}</button>
          <h1 className="text-lg font-bold text-lo-gold">{t('hist.title')}</h1>
          <span className="text-xs text-lo-silver" data-testid="hist-count">{t('hist.games', { n: stats.games })} · {t('hist.winRate')} {pct(stats.winRate)}</span>
          {demo && <span className="text-[10px] uppercase px-2 py-0.5 rounded bg-amber-400/20 text-amber-300">{t('hist.demo')}</span>}
        </div>
        <div className="flex flex-wrap items-center gap-2 text-[11px] text-lo-silver" data-testid="hist-filters">
          <label className="flex items-center gap-1">{t('hist.filter.player')}
            <select data-testid="hist-filter-player" className={sel} value={filter.player} onChange={(e) => setF({ player: e.target.value })}>
              <option value="ALL">{t('hist.player.all')}</option>
              {players.map(([id, name]) => <option key={id} value={id}>{name}</option>)}
              {hasLocal && <option value={LOCAL_PLAYER}>{t('hist.local')}</option>}
            </select>
          </label>
          <label className="flex items-center gap-1">{t('hist.filter.queue')}
            <select data-testid="hist-filter-queue" className={sel} value={filter.queue} onChange={(e) => setF({ queue: e.target.value as QueueFilter })}>
              {(['ALL', 'SOLO', 'FLEX', 'NORMAL', 'CLASH', 'OTHER'] as const).map((q) => <option key={q} value={q}>{t(`hist.queue.${q}` as TranslationKey)}</option>)}
            </select>
          </label>
          <label className="flex items-center gap-1">{t('hist.filter.result')}
            <select data-testid="hist-filter-result" className={sel} value={filter.result} onChange={(e) => setF({ result: e.target.value as HistoryFilter['result'] })}>
              {(['ALL', 'WIN', 'LOSS'] as const).map((r) => <option key={r} value={r}>{t(`hist.result.${r}` as TranslationKey)}</option>)}
            </select>
          </label>
          <label className="flex items-center gap-1">{t('hist.col.champion')}
            <select data-testid="hist-filter-champion" className={sel} value={filter.champion} onChange={(e) => setF({ champion: e.target.value })}>
              <option value="ALL">{t('hist.player.all')}</option>
              {championsInHistory.map((c) => <option key={c} value={c}>{c}</option>)}
            </select>
          </label>
          {(filter.player !== 'ALL' || filter.queue !== 'ALL' || filter.result !== 'ALL' || filter.champion !== 'ALL') && <button type="button" data-testid="hist-filter-clear" className="px-2 py-0.5 rounded border border-white/20 hover:text-lo-gold" onClick={() => setF(NO_FILTER)}>{t('hist.filter.clear')}</button>}
        </div>
        <div className="flex flex-wrap items-center gap-2 text-[10px] text-lo-silver/80" data-testid="hist-backup">
          <span>{t('hist.backup.title')}</span>
          <button type="button" data-testid="hist-backup-export" onClick={exportBackup} className="px-1.5 py-0.5 rounded border border-white/20 hover:text-lo-gold">{t('hist.backup.export')}</button>
          <label className="px-1.5 py-0.5 rounded border border-white/20 hover:text-lo-gold cursor-pointer">{t('hist.backup.import')}
            <input type="file" accept="application/json,.json" data-testid="hist-backup-import" className="sr-only" onChange={(e) => { void importBackup(e.target.files?.[0]); e.target.value = ''; }} /></label>
          {backupMsg && <span role="status" data-testid="hist-backup-msg" className={backupMsg.ok ? 'text-emerald-300' : 'text-red-300'}>{backupMsg.text}</span>}
        </div>
        {!demo && (
          <div className="flex flex-wrap items-center gap-2 text-[10px] text-lo-silver/80" data-testid="hist-sync-status">
            <span>
              {sync.state === 'running' ? t('hist.sync.running') : sync.state === 'unconfigured' ? t('hist.sync.unconfigured') : sync.state === 'no-roster' ? t('hist.sync.noRoster')
                : sync.lastRunAt ? t('hist.sync.last', { n: sync.tracked, t: new Date(sync.lastRunAt).toLocaleTimeString() }) : ''}
              {sync.pending > 0 ? ` · ${t('hist.sync.pending', { n: sync.pending })}` : ''}
              {sync.errors.length > 0 ? ` · ${t('hist.sync.errors', { e: sync.errors[0] })}` : ''}
            </span>
            {sync.state !== 'no-roster' && <button type="button" data-testid="hist-sync-now" className="px-1.5 py-0.5 rounded border border-white/20 hover:text-lo-gold disabled:opacity-50" disabled={sync.state === 'running'} onClick={sync.runNow}>{t('hist.sync.now')}</button>}
          </div>
        )}
        <div className="flex gap-2 border-b border-white/10" role="tablist">
          {tabs.map((k) => (
            <button key={k} type="button" role="tab" aria-selected={tab === k} id={`hist-tab-btn-${k}`} aria-controls="hist-tabpanel" data-testid={`hist-tab-${k}`} onClick={() => setTab(k)} className={`px-3 py-1.5 text-xs font-bold uppercase ${tab === k ? 'text-lo-gold border-b-2 border-lo-gold' : 'text-lo-silver'}`}>{t(`hist.tab.${k}` as TranslationKey)}</button>
          ))}
        </div>
        {entries.length === 0 ? <div className="text-sm text-lo-silver" data-testid="hist-empty">{t('hist.empty')}</div> : sorted.length === 0 ? <div className="text-sm text-lo-silver" data-testid="hist-no-results">{t('hist.noResults')}</div> : (
          <div id="hist-tabpanel" role="tabpanel">
            {tab === 'matches' && <MatchesTab rosterNames={rosterNames} entries={sorted} champs={champs} onVod={(id) => { setVodMatch(id); setTab('vod'); }} demo={demo} onAnalyzed={(d) => { recordEntries([d]); reload(); }} onAnalyze={analyze} analysis={analysis} canAnalyze={(e) => !demo && !!targetFor(e) && e.matchId.includes('_') && !e.matchId.startsWith('LCU_') && !e.matchId.startsWith('EOG_')} />}
            {tab === 'stats' && <StatsTab stats={stats} entries={sorted} champs={champs} />}
            {tab === 'coach' && <CoachTab entries={sorted} />}
            {tab === 'practice' && <PracticePanel entries={sorted} />}
            {tab === 'vod' && <VodReviewSection entries={sorted} matchId={vodMatch} setMatchId={setVodMatch} demo={demo} />}
          </div>
        )}
      </div>
    </div>
  );
}
