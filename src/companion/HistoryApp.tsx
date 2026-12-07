import { useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation, type TranslationKey } from '../i18n';
import type { Champion } from '../types';
import { getAllChampions } from '../services/lolService';
import { aggregateHistory, loadHistory, type HistoryEntry, type HistoryStats } from './historyStore';
import { demoHistory } from './demoHistory';
import { useRosterHistorySync } from './useRosterHistorySync';
import { loadTeamPrepWorkspace } from '../teamPrep/storage';
import { buildCoachReport, goalProgress, loadGoals, makeGoal, saveGoals, type CoachGoal, type CoachPriority } from '../coach/improvementCoach';
import { NOTE_TAGS, addNote, formatTimestamp, loadNotes, parseTimestamp, removeNote, reviewPoints, saveNotes, videoTimeFor, type NoteTag, type VodNote } from '../vod/vodReview';

type Tab = 'matches' | 'stats' | 'coach' | 'vod';
const pct = (n: number) => `${Math.round(n * 100)}%`;
const fmtDate = (ts: number) => new Date(ts).toLocaleDateString(undefined, { day: '2-digit', month: 'short' });

function useChampions(): Map<string, Champion> {
  const [list, setList] = useState<Champion[]>([]);
  useEffect(() => { let on = true; getAllChampions().then((c) => { if (on) setList(c); }).catch(() => {}); return () => { on = false; }; }, []);
  return useMemo(() => new Map(list.map((c) => [c.id.toLowerCase(), c])), [list]);
}

function Icon({ champs, id, size = 28 }: { champs: Map<string, Champion>; id: string | null; size?: number }) {
  const c = id ? champs.get(id.toLowerCase()) : undefined;
  return c ? <img src={c.image} alt={c.name} width={size} height={size} className="rounded border border-white/20" draggable={false} /> : <div style={{ width: size, height: size }} className="rounded bg-white/10 border border-white/10" />;
}

function StatBox({ label, value }: { label: string; value: string | number }) {
  return <div className="rounded-lg border border-white/10 bg-black/30 px-3 py-2"><div className="text-[10px] uppercase text-lo-silver/80">{label}</div><div className="text-lg font-bold text-lo-beige">{value}</div></div>;
}

function StatsTab({ stats, champs }: { stats: HistoryStats; champs: Map<string, Champion> }) {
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
    </div>
  );
}

function MatchesTab({ entries, champs, onVod, rosterNames }: { entries: HistoryEntry[]; champs: Map<string, Champion>; onVod: (id: string) => void; rosterNames: Map<string, string> }) {
  const { t } = useTranslation();
  const [open, setOpen] = useState<string | null>(null);
  return (
    <div className="space-y-2" data-testid="hist-matches">
      {entries.map((e) => {
        const a = e.analysis;
        const isOpen = open === e.matchId;
        return (
          <div key={e.matchId} data-testid="hist-match" className={`rounded-lg border ${e.win ? 'border-emerald-400/30' : 'border-red-400/30'} bg-black/30`}>
            <button type="button" className="w-full flex items-center gap-3 p-2 text-left" onClick={() => setOpen(isOpen ? null : e.matchId)} aria-expanded={isOpen}>
              <Icon champs={champs} id={e.championId} size={36} />
              <div className="flex-1 min-w-0">
                {e.puuid && <div className="text-[10px] text-lo-gold">{rosterNames.get(e.puuid) ?? e.playerName ?? ''}</div>}
                <div className="text-sm font-bold"><span className={e.win ? 'text-emerald-300' : 'text-red-300'}>{t(e.win ? 'hist.win' : 'hist.loss')}</span> · {e.championId ?? '?'} {e.role ? `· ${e.role}` : ''} {e.opponentChampionId ? <span className="text-lo-silver font-normal">{t('hist.vs', { c: e.opponentChampionId })}</span> : null}</div>
                <div className="text-[11px] text-lo-silver">{e.kills}/{e.deaths}/{e.assists}{e.partial ? '' : ` · ${Math.round(e.cs / Math.max(1, e.durationSec / 60) * 10) / 10} CS/min`} · {t('hist.dur', { m: Math.round(e.durationSec / 60) })} · {fmtDate(e.ts)}</div>
              </div>
              {a && <span className="text-[10px] text-lo-gold">{a.trajectory}</span>}
            </button>
            {isOpen && (
              <div className="border-t border-white/10 p-3 space-y-2 text-xs" data-testid="hist-match-detail">
                {!a ? <div className="text-lo-silver">{t(e.partial ? 'hist.partial' : 'hist.noAnalysis')}</div> : (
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
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}

function CoachTab({ entries }: { entries: HistoryEntry[] }) {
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

function VodTab({ entries, matchId, setMatchId }: { entries: HistoryEntry[]; matchId: string | null; setMatchId: (id: string) => void }) {
  const { t } = useTranslation();
  const analyzed = entries.filter((e) => e.analysis);
  const entry = analyzed.find((e) => e.matchId === matchId) ?? analyzed[0] ?? null;
  const [notes, setNotes] = useState<VodNote[]>([]);
  const [videoUrl, setVideoUrl] = useState<string | null>(null);
  const [offset, setOffset] = useState('0');
  const [tag, setTag] = useState<NoteTag>('MACRO');
  const [text, setText] = useState('');
  const [nowSec, setNowSec] = useState(0);
  const video = useRef<HTMLVideoElement>(null);
  useEffect(() => { setNotes(entry ? loadNotes(entry.matchId) : []); }, [entry?.matchId]);
  useEffect(() => () => { if (videoUrl) URL.revokeObjectURL(videoUrl); }, [videoUrl]);
  const off = Number(offset) || 0;
  const points = useMemo(() => reviewPoints(entry, notes), [entry, notes]);
  if (!entry) return <div className="text-xs text-lo-silver" data-testid="hist-vod">{t('vod.noMatches')}</div>;
  const gameSecNow = () => Math.max(0, Math.round((video.current?.currentTime ?? 0) - off));
  const persist = (n: VodNote[]) => { setNotes(n); saveNotes(entry.matchId, n); };
  return (
    <div className="space-y-3" data-testid="hist-vod">
      <div className="text-xs font-bold text-lo-gold uppercase">{t('vod.title')}</div>
      <div className="text-xs text-lo-silver">{t('vod.intro')}</div>
      <div className="flex flex-wrap items-center gap-3 text-xs">
        <label className="flex items-center gap-1">{t('vod.pickMatch')}
          <select data-testid="vod-match" className="bg-black/50 border border-white/20 rounded px-1 py-0.5" value={entry.matchId} onChange={(e) => setMatchId(e.target.value)}>
            {analyzed.map((e) => <option key={e.matchId} value={e.matchId}>{fmtDate(e.ts)} · {e.championId} · {e.win ? 'W' : 'L'}</option>)}
          </select>
        </label>
        <label className="flex items-center gap-1">{t('vod.file')}
          <input data-testid="vod-file" type="file" accept="video/*" onChange={(e) => { const f = e.target.files?.[0]; if (f) setVideoUrl(URL.createObjectURL(f)); }} />
        </label>
        <label className="flex items-center gap-1">{t('vod.offset')}
          <input data-testid="vod-offset" className="w-16 bg-black/50 border border-white/20 rounded px-1 py-0.5" value={offset} onChange={(e) => setOffset(e.target.value)} inputMode="numeric" />
        </label>
      </div>
      {videoUrl ? <video ref={video} src={videoUrl} controls className="w-full max-h-[360px] rounded bg-black" onTimeUpdate={() => setNowSec(gameSecNow())} /> : <div className="text-xs text-lo-silver/80">{t('vod.noVideo')}</div>}
      {videoUrl && <div className="text-[11px] text-lo-silver">{t('vod.nowAt', { t: formatTimestamp(nowSec) })}</div>}
      <form className="flex flex-wrap gap-2 items-center" onSubmit={(ev) => { ev.preventDefault(); const next = addNote(notes, videoUrl ? gameSecNow() : parseTimestamp(text.split(' ')[0]) ?? 0, tag, videoUrl ? text : text.split(' ').slice(1).join(' ')); persist(next); setText(''); }}>
        <select data-testid="vod-tag" className="bg-black/50 border border-white/20 rounded px-1 py-0.5 text-xs" value={tag} onChange={(e) => setTag(e.target.value as NoteTag)}>
          {NOTE_TAGS.map((k) => <option key={k} value={k}>{t(`vod.tag.${k}` as TranslationKey)}</option>)}
        </select>
        <input data-testid="vod-note-text" className="flex-1 min-w-[200px] bg-black/50 border border-white/20 rounded px-2 py-1 text-xs" placeholder={t('vod.noteText')} value={text} onChange={(e) => setText(e.target.value)} />
        <button type="submit" data-testid="vod-add" className="px-2 py-1 rounded border border-lo-gold/50 text-lo-gold text-xs">{t('vod.add')}</button>
      </form>
      <div className="text-xs font-bold text-lo-silver">{t('vod.points')}</div>
      <div className="space-y-1" data-testid="vod-points">
        {points.map((p, i) => (
          <div key={`${p.sec}-${i}`} className="flex items-center gap-2 text-xs rounded border border-white/10 px-2 py-1">
            <button type="button" className="font-mono text-lo-gold underline disabled:no-underline disabled:text-lo-silver" disabled={!videoUrl} title={t('vod.jump')} onClick={() => { if (video.current) video.current.currentTime = videoTimeFor(p.sec, off); }}>{formatTimestamp(p.sec)}</button>
            <span className="text-[10px] uppercase text-lo-silver">{p.tag ? t(`vod.tag.${p.tag}` as TranslationKey) : t(`vod.kind.${p.kind}` as TranslationKey)}</span>
            <span className="flex-1 text-lo-beige/90">{p.label}</span>
            {p.noteId && <button type="button" className="text-red-300 text-[10px]" onClick={() => persist(removeNote(notes, p.noteId!))}>{t('vod.remove')}</button>}
          </div>
        ))}
      </div>
    </div>
  );
}

export default function HistoryApp() {
  const { t } = useTranslation();
  const demo = typeof window !== 'undefined' && new URLSearchParams(window.location.search).get('demo') === '1';
  const [entries, setEntries] = useState<HistoryEntry[]>(() => (demo ? demoHistory() : loadHistory()));
  const [tab, setTab] = useState<Tab>('matches');
  const [vodMatch, setVodMatch] = useState<string | null>(null);
  const champs = useChampions();
  const [player, setPlayer] = useState<string>('ALL');
  const sync = useRosterHistorySync(!demo, () => setEntries(loadHistory()));
  const rosterNames = useMemo(() => {
    const m = new Map<string, string>();
    try { for (const t of loadTeamPrepWorkspace().teams) for (const p of t.roster) if (p.riotAccount?.puuid) m.set(p.riotAccount.puuid, p.displayName || p.riotAccount.gameName); } catch { /* sin workspace */ }
    return m;
  }, [entries.length]);
  useEffect(() => {
    if (demo) return;
    const refresh = () => setEntries(loadHistory());
    window.addEventListener('storage', refresh);
    const id = setInterval(refresh, 5000);
    return () => { window.removeEventListener('storage', refresh); clearInterval(id); };
  }, [demo]);
  const players = useMemo(() => {
    const ids = new Map<string, string>();
    for (const e of entries) if (e.puuid) ids.set(e.puuid, rosterNames.get(e.puuid) ?? e.playerName ?? e.puuid.slice(0, 6));
    return [...ids.entries()];
  }, [entries, rosterNames]);
  const sorted = useMemo(() => [...entries].filter((e) => player === 'ALL' || e.puuid === player).sort((a, b) => b.ts - a.ts), [entries, player]);
  const stats = useMemo(() => aggregateHistory(sorted), [sorted]);
  const tabs: Tab[] = ['matches', 'stats', 'coach', 'vod'];
  return (
    <div className="min-h-screen bg-[#0b0e13] text-lo-beige p-4" data-testid="history-app">
      <div className="max-w-5xl mx-auto space-y-4">
        <div className="flex items-center gap-3">
          <h1 className="text-lg font-bold text-lo-gold">{t('hist.title')}</h1>
          <span className="text-xs text-lo-silver">{t('hist.games', { n: stats.games })} · {t('hist.winRate')} {pct(stats.winRate)}</span>
          {demo && <span className="text-[10px] uppercase px-2 py-0.5 rounded bg-amber-400/20 text-amber-300">{t('hist.demo')}</span>}
        </div>
        {players.length > 1 && (
          <div className="flex flex-wrap gap-2" data-testid="hist-players">
            {[['ALL', t('hist.player.all')] as [string, string], ...players].map(([id, name]) => (
              <button key={id} type="button" onClick={() => setPlayer(id)} className={`px-2 py-0.5 rounded border text-[11px] ${player === id ? 'border-lo-gold text-lo-gold' : 'border-white/15 text-lo-silver'}`}>{name}</button>
            ))}
          </div>
        )}
        {!demo && (
          <div className="text-[10px] text-lo-silver/80" data-testid="hist-sync-status">
            {sync.state === 'running' ? t('hist.sync.running') : sync.state === 'unconfigured' ? t('hist.sync.unconfigured') : sync.state === 'no-roster' ? t('hist.sync.noRoster')
              : sync.lastRunAt ? t('hist.sync.last', { n: sync.tracked, t: new Date(sync.lastRunAt).toLocaleTimeString() }) : ''}
            {sync.errors.length > 0 ? ` · ${t('hist.sync.errors', { e: sync.errors[0] })}` : ''}
          </div>
        )}
        <div className="flex gap-2 border-b border-white/10">
          {tabs.map((k) => (
            <button key={k} type="button" data-testid={`hist-tab-${k}`} onClick={() => setTab(k)} className={`px-3 py-1.5 text-xs font-bold uppercase ${tab === k ? 'text-lo-gold border-b-2 border-lo-gold' : 'text-lo-silver'}`}>{t(`hist.tab.${k}` as TranslationKey)}</button>
          ))}
        </div>
        {sorted.length === 0 ? <div className="text-sm text-lo-silver" data-testid="hist-empty">{t('hist.empty')}</div> : (
          <>
            {tab === 'matches' && <MatchesTab rosterNames={rosterNames} entries={sorted} champs={champs} onVod={(id) => { setVodMatch(id); setTab('vod'); }} />}
            {tab === 'stats' && <StatsTab stats={stats} champs={champs} />}
            {tab === 'coach' && <CoachTab entries={sorted} />}
            {tab === 'vod' && <VodTab entries={sorted} matchId={vodMatch} setMatchId={setVodMatch} />}
          </>
        )}
      </div>
    </div>
  );
}
