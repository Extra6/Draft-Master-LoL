/**
 * Perfil del jugador (pantalla de inicio): búsqueda por Riot ID, rangos, resumen reciente, pool, roles, dúos, radar vs Diamante 4+,
 * historial de partidas con ítems/runas, maestría y partida en vivo. Todo sale de la API de Riot y de las partidas descargadas;
 * lo que Riot no entrega (posición en el ladder, rangos de temporadas pasadas, emboscadas) no se inventa.
 */
import type { FormEvent, ReactNode } from 'react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { Champion } from '../types';
import { useTranslation, type TranslationKey } from '../i18n';
import type { RiotRankedEntry, RiotRegion } from '../teamPrep/types';
import { regionLabel } from '../teamPrep/riotRegions';
import { fetchLiveGame, fetchMasteries, fetchMatchAnalysis, fetchRecentMatchIds, resolveRiotAccount, type LiveGame, type RiotMasteryRow } from '../services/riotClient';
import { getLatestVersion } from '../services/lolService';
import { aggregateHistory, entryKey, filterHistory, loadHistory, NO_FILTER, recordEntries, type HistoryEntry, type QueueFilter } from '../companion/historyStore';
import { analyzeOne } from '../companion/rosterHistorySync';
import { CoachTab, Icon, MatchesTab, StatsTab, useChampions, VodReviewSection } from '../companion/HistoryApp';
import { useDdragon } from '../companion/detail/useDdragon';
import { ladderRoleBaseline } from '../utils/ladderRelations';
import { championPool, duoPartners, perfOverview, profileScore, radar, recentSummary, rolePreference, styleTags, type RadarAxis } from './profileStats';
import { loadRankHistory, rankLabel, rankValue, recordRank, winRateOf, type RankSnap } from './rankHistory';
import ClaimProfile from './ClaimProfile';
import type { AuthUser } from '../teamPrep/types';
import { AnalysisFilterBar, ChampionsTable, MasteryList, useAnalysisFilter } from './ProfileTabs';
import { loadOwnProfile, loadRecentProfiles, parseRiotId, saveOwnProfile, setActiveProfile, type ProfileRef, type ViewProfileRequest } from './profileStore';

type Tab = 'overview' | 'matches' | 'champions' | 'mastery' | 'analysis' | 'live';
const pct = (n: number) => `${Math.round(n * 100)}%`;
const REGIONS: RiotRegion[] = ['LA2', 'LA1', 'NA1', 'BR1', 'EUW1', 'EUN1', 'KR', 'JP1'];
const UPD = (puuid: string) => `dm_profile_upd_v1_${puuid}`;
const SYNC_BATCH = 20;

function Card({ title, children, testid, className = '' }: { title?: string; children: ReactNode; testid?: string; className?: string }) {
  return <section data-testid={testid} className={`rounded-xl border border-white/10 bg-black/30 p-3 ${className}`}>{title && <h3 className="text-[11px] uppercase tracking-wider text-lo-silver mb-2">{title}</h3>}{children}</section>;
}
const wrColor = (w: number) => (w >= 0.55 ? 'text-emerald-300' : w < 0.47 ? 'text-red-300' : 'text-lo-beige');

function RankCard({ label, e, testid }: { label: string; e: RiotRankedEntry | null; testid: string }) {
  const { t } = useTranslation();
  const wr = e ? winRateOf(e) : 0;
  return (
    <Card title={label} testid={testid}>
      {e ? (
        <div className="flex items-center justify-between gap-3">
          <div>
            <div className="text-lg font-bold text-lo-gold">{e.tier} {['MASTER', 'GRANDMASTER', 'CHALLENGER'].includes(e.tier) ? '' : e.rank}</div>
            <div className="text-xs text-lo-silver">{e.leaguePoints} LP{e.hotStreak ? ` · ${t('profile.hot')}` : ''}</div>
          </div>
          <div className="text-right text-xs">
            <div className="text-lo-silver">{e.wins}{t('profile.w')} {e.losses}{t('profile.l')}</div>
            <div className={`font-bold ${wrColor(wr)}`}>{pct(wr)} {t('profile.wr')}</div>
          </div>
        </div>
      ) : <div className="text-xs text-lo-silver">{t('profile.unranked')}</div>}
    </Card>
  );
}

function LpChart({ snaps }: { snaps: RankSnap[] }) {
  const { t } = useTranslation();
  const [q, setQ] = useState<'SOLO' | 'FLEX'>('SOLO');
  const pts = snaps.filter((s) => s.queue === q);
  const vals = pts.map((s) => rankValue(s.tier, s.rank, s.lp));
  const W = 360, H = 110, P = 8;
  const min = Math.min(...vals), max = Math.max(...vals), span = Math.max(40, max - min);
  const xy = (i: number) => [P + (pts.length < 2 ? (W - 2 * P) / 2 : (i * (W - 2 * P)) / (pts.length - 1)), H - P - ((vals[i] - min) / span) * (H - 2 * P)] as const;
  return (
    <Card title={t('profile.lpHistory')} testid="profile-lp">
      <div className="flex gap-1 mb-2">{(['SOLO', 'FLEX'] as const).map((k) => <button key={k} type="button" onClick={() => setQ(k)} className={`px-2 py-0.5 rounded text-[11px] border ${q === k ? 'border-lo-gold text-lo-gold' : 'border-white/15 text-lo-silver'}`}>{t(k === 'SOLO' ? 'profile.solo' : 'profile.flex')}</button>)}</div>
      {pts.length < 2 ? <div className="text-xs text-lo-silver" data-testid="profile-lp-empty">{t('profile.lpEmpty')}</div> : (
        <>
          <svg viewBox={`0 0 ${W} ${H}`} className="w-full h-28" role="img" aria-label={t('profile.lpHistory')}>
            <polyline fill="none" stroke="#9b8cff" strokeWidth="2" points={pts.map((_, i) => xy(i).join(',')).join(' ')} />
            {pts.map((_, i) => <circle key={i} cx={xy(i)[0]} cy={xy(i)[1]} r="2.5" fill="#eef0f8" />)}
          </svg>
          <div className="flex justify-between text-[10px] text-lo-silver"><span>{rankLabel(pts[0].tier, pts[0].rank, pts[0].lp)}</span><span>{rankLabel(pts[pts.length - 1].tier, pts[pts.length - 1].rank, pts[pts.length - 1].lp)}</span></div>
        </>
      )}
      <div className="text-[10px] text-lo-silver/70 mt-1">{t('profile.lpNote')}</div>
    </Card>
  );
}

function RadarChart({ axes }: { axes: RadarAxis[] }) {
  const { t } = useTranslation();
  const S = 190, c = S / 2, R = 70;
  const pt = (i: number, v: number) => { const a = (-90 + (360 / axes.length) * i) * (Math.PI / 180); return [c + Math.cos(a) * R * (v / 100), c + Math.sin(a) * R * (v / 100)] as const; };
  const poly = axes.map((a, i) => pt(i, a.value ?? 0).join(',')).join(' ');
  return (
    <svg viewBox={`0 0 ${S} ${S}`} className="w-full max-w-[220px] mx-auto" role="img" aria-label={t('profile.radar')} data-testid="profile-radar">
      {[25, 50, 75, 100].map((r) => <polygon key={r} fill="none" stroke="rgba(255,255,255,.12)" points={axes.map((_, i) => pt(i, r).join(',')).join(' ')} />)}
      <polygon points={poly} fill="rgba(155,140,255,.28)" stroke="#9b8cff" strokeWidth="1.5" />
      {axes.map((a, i) => { const [x, y] = pt(i, 118); return <text key={a.id} x={x} y={y} textAnchor="middle" dominantBaseline="middle" className="fill-lo-silver" fontSize="8">{t(`profile.axis.${a.id}` as TranslationKey)}{a.value === null ? ' –' : ''}</text>; })}
    </svg>
  );
}

function LiveTab({ me, champs }: { me: ProfileRef; champs: Map<string, Champion> }) {
  const { t } = useTranslation();
  const dd = useDdragon();
  const [state, setState] = useState<'loading' | 'none' | 'error' | 'game'>('loading');
  const [game, setGame] = useState<LiveGame | null>(null);
  const [err, setErr] = useState('');
  const byKey = useMemo(() => new Map([...champs.values()].filter((c) => c.key).map((c) => [Number(c.key), c])), [champs]);
  const load = useCallback(() => {
    setState('loading');
    fetchLiveGame(me.region, me.puuid).then((g) => { setGame(g); setState(g ? 'game' : 'none'); }).catch((e) => { setErr(e instanceof Error ? e.message : 'error'); setState('error'); });
  }, [me.region, me.puuid]);
  useEffect(() => { load(); }, [load]);
  const side = (team: number) => (game?.participants ?? []).filter((p) => p.teamId === team);
  return (
    <div className="space-y-2" data-testid="profile-live">
      <div className="flex items-center gap-2"><button type="button" onClick={load} className="px-2 py-1 rounded border border-white/20 text-xs text-lo-silver hover:text-lo-gold">{t('profile.refresh')}</button></div>
      {state === 'loading' && <div className="text-xs text-lo-silver">{t('profile.loading')}</div>}
      {state === 'none' && <div className="text-sm text-lo-silver" data-testid="profile-live-none">{t('profile.live.none')}</div>}
      {state === 'error' && <div className="text-sm text-red-300">{t('profile.live.error', { e: err })}</div>}
      {state === 'game' && game && (
        <div className="grid sm:grid-cols-2 gap-2">
          {[100, 200].map((team) => (
            <div key={team}><Card title={t(team === 100 ? 'profile.live.blue' : 'profile.live.red')}>
              {side(team).map((p, i) => {
                const c = byKey.get(p.championId);
                return (
                  <div key={i} className={`flex items-center gap-2 py-0.5 text-xs ${p.puuid === me.puuid ? 'text-lo-gold font-bold' : 'text-lo-beige'}`}>
                    {c ? <img src={c.image} alt={c.name} width={24} height={24} className="rounded" /> : <span className="w-6 h-6 rounded bg-white/10" />}
                    <span className="flex-1 truncate">{p.riotId ?? p.summonerName ?? '—'}</span>
                    {[p.spell1Id, p.spell2Id].map((sp, k) => { const u = sp ? dd.spellUrl(sp) : null; return u ? <img key={k} src={u} alt={dd.spellName(sp as number)} width={16} height={16} className="rounded" /> : null; })}
                  </div>
                );
              })}
            </Card></div>
          ))}
        </div>
      )}
    </div>
  );
}

export default function ProfileView({ onOpenSandbox, authUser = null, onOpenAccount = () => {}, onClaimChanged = () => {}, request = null, onRequestHandled = () => {} }: { onOpenSandbox: () => void; authUser?: AuthUser | null; onOpenAccount?: () => void; onClaimChanged?: () => void; request?: ViewProfileRequest | null; onRequestHandled?: () => void }) {
  const { t } = useTranslation();
  const [active, setActive] = useState<ProfileRef | null>(null);
  const [own, setOwn] = useState(() => loadOwnProfile());
  const [ownLoading, setOwnLoading] = useState(() => !!loadOwnProfile());
  const [recents, setRecents] = useState<ProfileRef[]>(() => loadRecentProfiles());
  const [input, setInput] = useState('');
  const [region, setRegion] = useState<RiotRegion>(() => loadOwnProfile()?.region ?? 'LA2');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [solo, setSolo] = useState<RiotRankedEntry | null>(null);
  const [flex, setFlex] = useState<RiotRankedEntry | null>(null);
  const [snaps, setSnaps] = useState<RankSnap[]>([]);
  const [entries, setEntries] = useState<HistoryEntry[]>(() => loadHistory());
  const [tab, setTab] = useState<Tab>('overview');
  const [queue, setQueue] = useState<QueueFilter>('ALL');
  const [sync, setSync] = useState<{ running: boolean; done: number; total: number; error: string }>({ running: false, done: 0, total: 0, error: '' });
  const [lastUpdate, setLastUpdate] = useState<number | null>(null);
  const [masteries, setMasteries] = useState<RiotMasteryRow[] | null>(null);
  const [version, setVersion] = useState<string | null>(null);
  const [vodMatch, setVodMatch] = useState<string | null>(null);
  const [wanted, setWanted] = useState(SYNC_BATCH);
  const champs = useChampions();
  const token = useRef(0);

  useEffect(() => { getLatestVersion().then(setVersion).catch(() => {}); }, []);
  const mine = useMemo(() => (active ? entries.filter((e) => e.puuid === active.puuid) : []), [entries, active]);
  const reload = useCallback(() => setEntries(loadHistory()), []);

  const syncMatches = useCallback(async (p: ProfileRef, count: number) => {
    const my = ++token.current;
    setSync({ running: true, done: 0, total: 0, error: '' });
    try {
      const ids = await fetchRecentMatchIds(p.region, p.puuid, count);
      const have = new Set(loadHistory().filter((e) => e.analysis && e.card).map((e) => entryKey(e)));
      const todo = ids.filter((id) => !have.has(entryKey({ matchId: id, puuid: p.puuid })));
      setSync({ running: true, done: 0, total: todo.length, error: '' });
      let done = 0, errors = 0, lastErr = '';
      const queue = [...todo];
      const worker = async () => {
        for (let id = queue.shift(); id && my === token.current; id = queue.shift()) {
          try {
            const entry = await analyzeOne(id, { puuid: p.puuid, region: p.region, name: `${p.gameName}#${p.tagLine}` }, (mid, pu, rg) => fetchMatchAnalysis(mid, pu, rg));
            recordEntries([entry]);
          } catch (e) { errors++; lastErr = e instanceof Error ? e.message : 'error'; }
          done++; if (my === token.current) { setSync({ running: true, done, total: todo.length, error: '' }); reload(); }
        }
      };
      await Promise.all([worker(), worker(), worker()]);
      if (my === token.current) setSync({ running: false, done, total: todo.length, error: errors ? t('profile.sync.partial', { n: errors, e: lastErr }) : '' });
    } catch (e) {
      if (my === token.current) setSync({ running: false, done: 0, total: 0, error: e instanceof Error ? e.message : 'error' });
    }
    if (my === token.current) { const now = Date.now(); setLastUpdate(now); try { localStorage.setItem(UPD(p.puuid), String(now)); } catch { /* sin almacenamiento */ } reload(); }
  }, [reload, t]);

  const refreshAccount = useCallback(async (p: ProfileRef, force: boolean) => {
    const r = await resolveRiotAccount({ puuid: p.puuid, region: p.region, forceRefresh: force });
    setSolo(r.rankedSolo); setFlex(r.rankedFlex);
    setSnaps(recordRank(r.puuid, { solo: r.rankedSolo, flex: r.rankedFlex }));
    const next: ProfileRef = { ...p, gameName: r.gameName, tagLine: r.tagLine, iconId: r.profileIconId, level: r.summonerLevel };
    setRecents(setActiveProfile(next)); setActive(next);
    return next;
  }, []);

  // Al abrir un perfil: rangos + historial local al instante y partidas nuevas en segundo plano.
  const puuidKey = active?.puuid;
  useEffect(() => {
    if (!active) return;
    setTab('overview'); setQueue('ALL'); setMasteries(null); setSolo(null); setFlex(null); setWanted(SYNC_BATCH);
    setSnaps(loadRankHistory(active.puuid));
    try { const u = Number(localStorage.getItem(UPD(active.puuid))); setLastUpdate(u > 0 ? u : null); } catch { setLastUpdate(null); }
    let on = true;
    refreshAccount(active, false).then((n) => { if (on) void syncMatches(n, SYNC_BATCH); }).catch((e) => { if (on) setError(e instanceof Error ? e.message : 'error'); });
    return () => { on = false; token.current++; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [puuidKey]);
  useEffect(() => {
    if (tab !== 'mastery' || !active || masteries) return;
    fetchMasteries(active.region, active.puuid).then(setMasteries).catch(() => setMasteries([]));
  }, [tab, active, masteries]);

  // Al entrar siempre se abre la cuenta propia guardada.
  const requestedRef = useRef(!!request);
  const openOwn = useCallback(async () => {
    const o = loadOwnProfile();
    if (requestedRef.current) { setOwnLoading(false); return; }
    if (!o) { setOwnLoading(false); return; }
    setOwnLoading(true); setError('');
    try {
      const r = await resolveRiotAccount(o.puuid ? { puuid: o.puuid, region: o.region } : { gameName: o.gameName, tagLine: o.tagLine, region: o.region });
      const ref: ProfileRef = { puuid: r.puuid, gameName: r.gameName, tagLine: r.tagLine, region: r.region, iconId: r.profileIconId, level: r.summonerLevel };
      saveOwnProfile(ref); setOwn(ref); setRecents(setActiveProfile(ref)); setActive(ref);
    } catch (e) { setError(e instanceof Error ? e.message : 'error'); }
    finally { setOwnLoading(false); }
  }, []);
  useEffect(() => { void openOwn(); }, [openOwn]);
  // Abrir el perfil de otro jugador pedido desde Mi equipo o el detalle de una partida.
  useEffect(() => {
    if (!request) return;
    requestedRef.current = true;
    let on = true;
    setError(''); setBusy(true);
    resolveRiotAccount(request.puuid ? { puuid: request.puuid, region: request.region as RiotRegion } : { gameName: request.gameName, tagLine: request.tagLine, region: request.region as RiotRegion })
      .then((r) => {
        if (!on) return;
        const ref: ProfileRef = { puuid: r.puuid, gameName: r.gameName, tagLine: r.tagLine, region: r.region, iconId: r.profileIconId, level: r.summonerLevel };
        setRecents(setActiveProfile(ref)); setActive(ref);
      })
      .catch((e) => { if (on) setError(e instanceof Error ? e.message : 'error'); })
      .finally(() => { if (on) { setBusy(false); setOwnLoading(false); onRequestHandled(); } });
    return () => { on = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [request]);
  const isOwn = !!active && !!own && ((own.puuid !== undefined && own.puuid === active.puuid) || (own.gameName.toLowerCase() === active.gameName.toLowerCase() && own.tagLine.toLowerCase() === active.tagLine.toLowerCase()));
  const saveAsOwn = () => { if (!active) return; saveOwnProfile(active); setOwn(active); };

  const search = async (e?: FormEvent) => {
    e?.preventDefault(); setError('');
    const id = parseRiotId(input);
    if (!id) { setError(t('profile.badId')); return; }
    setBusy(true);
    try {
      const r = await resolveRiotAccount({ ...id, region });
      const ref: ProfileRef = { puuid: r.puuid, gameName: r.gameName, tagLine: r.tagLine, region: r.region, iconId: r.profileIconId, level: r.summonerLevel };
      setRecents(setActiveProfile(ref)); setActive(ref); setInput('');
    } catch (err) { setError(err instanceof Error ? err.message : 'error'); }
    finally { setBusy(false); }
  };
  const update = async () => { if (!active) return; setError(''); try { const n = await refreshAccount(active, true); await syncMatches(n, wanted); } catch (e) { setError(e instanceof Error ? e.message : 'error'); } };
  const loadMore = async () => { if (!active) return; const n = Math.min(100, wanted + SYNC_BATCH); setWanted(n); await syncMatches(active, n); };

  // ---- derivados ----
  const queued = useMemo(() => filterHistory(mine, { ...NO_FILTER, queue }).sort((a, b) => b.ts - a.ts), [mine, queue]);
  const summary = useMemo(() => recentSummary(queued, 20), [queued]);
  const roles = useMemo(() => rolePreference(queued), [queued]);
  const pool = useMemo(() => championPool(queued), [queued]);
  const duos = useMemo(() => duoPartners(queued, active?.puuid), [queued, active]);
  const perf = useMemo(() => perfOverview(queued), [queued]);
  const axes = useMemo(() => radar(queued, (r) => ladderRoleBaseline(r)), [queued]);
  const score = useMemo(() => profileScore(axes), [axes]);
  const tags = useMemo(() => styleTags(queued, axes), [queued, axes]);
  const stats = useMemo(() => aggregateHistory(queued), [queued]);
  const af = useAnalysisFilter(queued);
  const afStats = useMemo(() => aggregateHistory(af.filtered), [af.filtered]);
  const queueCounts = useMemo(() => {
    const m = new Map<string, { g: number; w: number }>();
    for (const e of mine) { const k = e.queueId === 420 ? 'SOLO' : e.queueId === 440 ? 'FLEX' : e.queueId === 450 ? 'ARAM' : e.queueId === 1700 || e.queueId === 1710 ? 'ARENA' : 'NORMAL'; const x = m.get(k) ?? { g: 0, w: 0 }; x.g++; x.w += e.win ? 1 : 0; m.set(k, x); }
    return [...m.entries()];
  }, [mine]);
  const icon = active?.iconId && version ? `https://ddragon.leagueoflegends.com/cdn/${version}/img/profileicon/${active.iconId}.png` : null;
  const byKey = useMemo(() => new Map([...champs.values()].filter((c) => c.key).map((c) => [Number(c.key), c])), [champs]);
  const tabs: Tab[] = ['overview', 'matches', 'champions', 'mastery', 'analysis', 'live'];
  const primary = roles[0]?.role;

  // ---- sin perfil: pantalla de búsqueda ----
  const searchForm = (
    <form onSubmit={search} className="flex flex-wrap items-center gap-2" data-testid="profile-search">
      <input data-testid="profile-input" value={input} onChange={(e) => setInput(e.target.value)} placeholder={t('profile.placeholder')} aria-label={t('profile.placeholder')} className="flex-1 min-w-[180px] bg-black/50 border border-white/20 rounded-lg px-3 py-2 text-sm" />
      <select data-testid="profile-region" value={region} onChange={(e) => setRegion(e.target.value as RiotRegion)} className="bg-black/50 border border-white/20 rounded-lg px-2 py-2 text-sm" aria-label={t('profile.region')}>
        {REGIONS.map((r) => <option key={r} value={r}>{regionLabel(r)}</option>)}
      </select>
      <button type="submit" disabled={busy} data-testid="profile-go" className="px-4 py-2 rounded-lg bg-lo-gold/20 border border-lo-gold/60 text-lo-gold text-sm font-bold disabled:opacity-50">{busy ? t('profile.loading') : t('profile.search')}</button>
    </form>
  );

  return (
    <div className="flex-1 overflow-y-auto bg-lo-deep text-lo-beige" data-testid="profile-view">
      <div className="max-w-6xl mx-auto p-4 space-y-3">
        {!active && ownLoading ? <div className="py-16 text-center text-sm text-lo-silver" data-testid="profile-opening">{t('profile.opening', { n: own ? `${own.gameName}#${own.tagLine}` : '' })}</div> : !active ? (
          <div className="max-w-xl mx-auto py-10 space-y-4 text-center" data-testid="profile-empty">
            <h1 className="text-2xl font-bold text-lo-gold">{t('profile.title')}</h1>
            <p className="text-sm text-lo-silver">{t('profile.intro')}</p>
            {searchForm}
            {error && <div className="text-sm text-red-300" data-testid="profile-error">{error}</div>}
            {own && <button type="button" data-testid="profile-retry-own" onClick={() => void openOwn()} className="px-3 py-1.5 rounded-lg border border-lo-gold/50 text-xs text-lo-gold">{t('profile.retryOwn', { n: `${own.gameName}#${own.tagLine}` })}</button>}
            {recents.length > 0 && <div className="flex flex-wrap justify-center gap-2">{recents.map((r) => <button key={r.puuid} type="button" onClick={() => { setActive(r); setRegion(r.region); }} className="px-2 py-1 rounded border border-white/15 text-xs text-lo-silver hover:text-lo-gold">{r.gameName}#{r.tagLine}</button>)}</div>}
            <div className="flex justify-center gap-2 pt-2">
              <button type="button" data-testid="profile-go-sandbox" onClick={onOpenSandbox} className="px-3 py-1.5 rounded border border-white/20 text-xs text-lo-silver hover:text-lo-gold">{t('profile.goSandbox')}</button>
            </div>
          </div>
        ) : (
          <>
            {/* Cabecera */}
            <div className="flex flex-wrap items-center gap-3" data-testid="profile-header">
              <div className="relative">
                {icon ? <img src={icon} alt="" width={64} height={64} className="rounded-xl border border-lo-gold/40" /> : <div className="w-16 h-16 rounded-xl bg-white/10 border border-white/10" />}
                {active.level ? <span className="absolute -bottom-1 left-1/2 -translate-x-1/2 text-[10px] px-1.5 rounded bg-black border border-white/20">{active.level}</span> : null}
              </div>
              <div className="min-w-0">
                <h1 className="text-xl font-bold truncate" data-testid="profile-name">{active.gameName}<span className="text-lo-silver font-normal">#{active.tagLine}</span></h1>
                <div className="text-xs text-lo-silver">{regionLabel(active.region)}{lastUpdate ? ` · ${t('profile.updated', { t: new Date(lastUpdate).toLocaleString() })}` : ''}</div>
              </div>
              <div className="flex-1" />
              <button type="button" data-testid="profile-update" disabled={sync.running} onClick={update} className="px-3 py-1.5 rounded-lg bg-lo-gold/20 border border-lo-gold/60 text-lo-gold text-xs font-bold disabled:opacity-50">{sync.running ? t('profile.sync.running', { d: sync.done, n: sync.total }) : t('profile.update')}</button>
              {isOwn ? <span data-testid="profile-own-badge" className="px-2 py-1 rounded-full border border-lo-gold/50 text-[11px] text-lo-gold">{t('profile.mine')}</span> : (
                <>
                  <button type="button" data-testid="profile-save-own" onClick={saveAsOwn} className="px-3 py-1.5 rounded-lg border border-white/20 text-xs text-lo-silver hover:text-lo-gold">{t('profile.saveOwn')}</button>
                  {own && <button type="button" data-testid="profile-back-own" onClick={() => void openOwn()} className="px-3 py-1.5 rounded-lg border border-white/20 text-xs text-lo-silver hover:text-lo-gold">{t('profile.backOwn')}</button>}
                </>
              )}
            </div>
            <ClaimProfile active={active} authUser={authUser} version={version} onOpenAccount={onOpenAccount} onClaimChanged={(c) => { if (c) saveAsOwn(); onClaimChanged(); }} />
            {searchForm}
            {error && <div className="text-xs text-red-300" data-testid="profile-error">{error}</div>}
            {sync.error && <div className="text-[11px] text-amber-300">{sync.error}</div>}

            <div className="flex flex-wrap items-center gap-1 border-b border-white/10" role="tablist">
              {tabs.map((k) => <button key={k} role="tab" aria-selected={tab === k} type="button" data-testid={`profile-tab-${k}`} onClick={() => setTab(k)} className={`px-3 py-1.5 text-xs font-bold uppercase ${tab === k ? 'text-lo-gold border-b-2 border-lo-gold' : 'text-lo-silver'}`}>{t(`profile.tab.${k}` as TranslationKey)}</button>)}
              <div className="flex-1" />
              {(tab === 'overview' || tab === 'matches' || tab === 'champions' || tab === 'analysis') && (
                <select data-testid="profile-queue" value={queue} onChange={(e) => setQueue(e.target.value as QueueFilter)} className="bg-black/50 border border-white/20 rounded px-1 py-0.5 text-[11px]" aria-label={t('hist.filter.queue')}>
                  {(['ALL', 'SOLO', 'FLEX', 'NORMAL', 'CLASH', 'OTHER'] as const).map((q) => <option key={q} value={q}>{t(`hist.queue.${q}` as TranslationKey)}</option>)}
                </select>
              )}
            </div>

            {tab === 'overview' && (
              <div className="grid lg:grid-cols-3 gap-3" data-testid="profile-overview">
                <div className="space-y-3">
                  <RankCard label={t('profile.solo')} e={solo} testid="profile-rank-solo" />
                  <RankCard label={t('profile.flex')} e={flex} testid="profile-rank-flex" />
                  <Card title={t('profile.otherQueues')} testid="profile-queues">
                    {queueCounts.length === 0 ? <div className="text-xs text-lo-silver">{t('profile.noGames')}</div> : queueCounts.map(([k, v]) => <div key={k} className="flex justify-between text-xs py-0.5"><span>{t(`profile.q.${k}` as TranslationKey)}</span><span className="text-lo-silver">{v.g} · <span className={wrColor(v.w / v.g)}>{pct(v.w / v.g)}</span></span></div>)}
                    <div className="text-[10px] text-lo-silver/70 mt-1">{t('profile.queuesNote')}</div>
                  </Card>
                  <LpChart snaps={snaps} />
                </div>
                <div className="space-y-3">
                  <Card title={t('profile.recent', { n: summary.games })} testid="profile-recent">
                    {summary.games === 0 ? <div className="text-xs text-lo-silver">{sync.running ? t('profile.loading') : t('profile.noGames')}</div> : (
                      <>
                        <div className="flex items-baseline gap-3">
                          <div className="text-2xl font-bold">{summary.wins}{t('profile.w')} {summary.losses}{t('profile.l')}</div>
                          <div className={`text-sm font-bold ${wrColor(summary.winRate)}`}>{pct(summary.winRate)}</div>
                          <div className="text-xs text-lo-silver">{summary.kills}/{summary.deaths}/{summary.assists} · {summary.kda} KDA{summary.kp !== null ? ` · KP ${summary.kp}%` : ''}</div>
                        </div>
                        <div className="flex gap-0.5 mt-2" aria-label={t('profile.form')} data-testid="profile-form">{summary.form.map((w, i) => <span key={i} className={`h-2 flex-1 rounded-sm ${w ? 'bg-emerald-400/80' : 'bg-red-400/80'}`} />)}</div>
                        <div className="text-[10px] text-lo-silver mt-0.5">{t('profile.formNote', { n: summary.form.length })}</div>
                      </>
                    )}
                  </Card>
                  <Card title={t('profile.roles')} testid="profile-roles">
                    {roles.length === 0 ? <div className="text-xs text-lo-silver">{t('profile.noGames')}</div> : roles.map((r) => (
                      <div key={r.role} className="flex items-center gap-2 text-xs py-0.5">
                        <span className="w-14 text-lo-silver">{t(`profile.role.${r.role}` as TranslationKey)}</span>
                        <div className="flex-1 h-2 rounded bg-white/10 overflow-hidden"><div className="h-full bg-lo-gold/70" style={{ width: pct(r.share) }} /></div>
                        <span className="w-20 text-right text-lo-silver">{r.games} · <span className={wrColor(r.winRate)}>{pct(r.winRate)}</span></span>
                      </div>
                    ))}
                  </Card>
                  <Card title={t('profile.pool')} testid="profile-pool">
                    {pool.slice(0, 6).map((c) => (
                      <div key={c.championId} className="flex items-center gap-2 text-xs py-0.5">
                        <Icon champs={champs} id={c.championId} size={24} />
                        <span className="flex-1 truncate">{c.championId}</span>
                        <span className={wrColor(c.winRate)}>{pct(c.winRate)}</span>
                        <span className="w-16 text-right text-lo-silver">{c.games}p · {c.kda}</span>
                      </div>
                    ))}
                    {pool.length === 0 && <div className="text-xs text-lo-silver">{t('profile.noGames')}</div>}
                  </Card>
                  <Card title={t('profile.duo')} testid="profile-duo">
                    {duos.length === 0 ? <div className="text-xs text-lo-silver">{t('profile.duoNone')}</div> : duos.map((d) => <div key={d.key} className="flex justify-between text-xs py-0.5"><span className="truncate">{d.name}{d.tag ? `#${d.tag}` : ''}</span><span className="text-lo-silver">{d.games}p · <span className={wrColor(d.winRate)}>{pct(d.winRate)}</span></span></div>)}
                  </Card>
                </div>
                <div className="space-y-3">
                  <Card title={t('profile.score')} testid="profile-score">
                    <div className="flex items-center gap-3">
                      <div className="text-4xl font-bold text-lo-gold" data-testid="profile-score-value">{score ?? '—'}</div>
                      <div className="text-[11px] text-lo-silver">{score === null ? t('profile.scoreNone') : t('profile.scoreHelp')}</div>
                    </div>
                    <RadarChart axes={axes} />
                    <div className="text-[10px] text-lo-silver/70">{t('profile.radarNote')}</div>
                  </Card>
                  <Card title={t('profile.style')} testid="profile-style">
                    {tags.length === 0 ? <div className="text-xs text-lo-silver">{t('profile.styleNone')}</div> : <div className="flex flex-wrap gap-1.5">{tags.map((k) => <span key={k} title={t(`profile.tagHelp.${k}` as TranslationKey)} className="px-2 py-0.5 rounded-full border border-lo-gold/40 text-[11px] text-lo-gold">{t(`profile.tag.${k}` as TranslationKey)}</span>)}</div>}
                  </Card>
                  <Card title={t('profile.perf')} testid="profile-perf">
                    {perf.sample === 0 ? <div className="text-xs text-lo-silver">{t('profile.noGames')}</div> : (
                      <div className="grid grid-cols-2 gap-1.5 text-xs">
                        {([
                          ['gd10', perf.gd10 === null ? '—' : `${perf.gd10 > 0 ? '+' : ''}${Math.round(perf.gd10)}`],
                          ['gd14', perf.gd14 === null ? '—' : `${perf.gd14 > 0 ? '+' : ''}${Math.round(perf.gd14)}`],
                          ['vision', String(perf.visionScore)], ['ctrl', String(perf.controlWards)], ['solo', String(perf.soloKills)], ['deaths', String(perf.deathsPerGame)],
                        ] as const).map(([k, v]) => <div key={k} className="rounded border border-white/10 px-2 py-1"><div className="text-[10px] text-lo-silver uppercase">{t(`profile.perf.${k}` as TranslationKey)}</div><div className="font-bold">{v}</div></div>)}
                      </div>
                    )}
                  </Card>
                  <Card title={t('profile.mainRole')} testid="profile-mainrole">
                    {!primary ? <div className="text-xs text-lo-silver">{t('profile.noGames')}</div> : (() => {
                      const inRole = queued.filter((e) => e.role === primary); const a = aggregateHistory(inRole); const champsIn = new Set(inRole.map((e) => e.championId).filter(Boolean)).size;
                      return <div className="text-xs space-y-0.5"><div className="font-bold text-lo-gold">{t(`profile.role.${primary}` as TranslationKey)}</div><div>{a.games} {t('profile.games')} · <span className={wrColor(a.winRate)}>{pct(a.winRate)}</span></div><div className="text-lo-silver">{t('profile.champsPlayed', { n: champsIn })}</div></div>;
                    })()}
                  </Card>
                </div>
              </div>
            )}

            {tab === 'matches' && (
              <div data-testid="profile-matches" className="space-y-2">
                {queued.length === 0 ? <div className="text-sm text-lo-silver">{sync.running ? t('profile.loading') : t('profile.noGames')}</div> : (
                  <MatchesTab rosterNames={new Map()} entries={queued} champs={champs} demo={false} onVod={(id) => { setVodMatch(id); setTab('analysis'); }} onAnalyzed={(d) => { recordEntries([d]); reload(); }} onAnalyze={() => {}} analysis={{}} canAnalyze={() => false} />
                )}
                {wanted < 100 && <button type="button" data-testid="profile-more" disabled={sync.running} onClick={loadMore} className="w-full py-1.5 rounded border border-white/15 text-xs text-lo-silver hover:text-lo-gold disabled:opacity-50">{t('profile.loadMore')}</button>}
              </div>
            )}

            {tab === 'champions' && (
              <Card testid="profile-champions" title={t('profile.champStats')}>
                {pool.length === 0 ? <div className="text-sm text-lo-silver">{t('profile.noGames')}</div> : (
                  <ChampionsTable pool={pool} champs={champs} />
                )}
                <div className="text-[10px] text-lo-silver/70 mt-2">{t('profile.champNote')}</div>
              </Card>
            )}

            {tab === 'mastery' && (
              <Card testid="profile-mastery" title={t('profile.mastery')}>
                {masteries === null ? <div className="text-xs text-lo-silver">{t('profile.loading')}</div> : masteries.length === 0 ? <div className="text-sm text-lo-silver">{t('profile.masteryNone')}</div> : (
                  <MasteryList masteries={masteries} byKey={byKey} />
                )}
              </Card>
            )}

            {tab === 'analysis' && (
              <div className="space-y-3" data-testid="profile-analysis">
                {vodMatch && <button type="button" data-testid="profile-back-matches" onClick={() => setTab('matches')} className="px-2 py-1 rounded border border-lo-gold/50 text-lo-gold text-[11px] font-bold hover:bg-lo-gold/10">← {t('hist.backToList')}</button>}
                {queued.length === 0 ? <div className="text-sm text-lo-silver">{t('profile.noGames')}</div> : (
                  <>
                    <AnalysisFilterBar f={af} total={queued.length} />
                    {af.filtered.length === 0 ? <div className="text-sm text-lo-silver">{t('profile.filter.none')}</div> : (
                      <>
                        <StatsTab stats={afStats} entries={af.filtered} champs={champs} />
                        <CoachTab entries={af.filtered} />
                      </>
                    )}
                    <VodReviewSection entries={queued} matchId={vodMatch} setMatchId={setVodMatch} demo={false} />
                  </>
                )}
              </div>
            )}

            {tab === 'live' && <LiveTab me={active} champs={champs} />}
          </>
        )}
      </div>
    </div>
  );
}
