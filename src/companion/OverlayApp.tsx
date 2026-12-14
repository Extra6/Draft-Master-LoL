import { useEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import { useTranslation, type TranslationKey } from '../i18n';
import type { Champion, BuilderRecommendation, Role } from '../types';
import { getAllChampions } from '../services/lolService';
import { getBuilderRecommendationsDeterministic } from '../engines/autonomousDraftEngine';
import { mapLcuSession, type CompanionState, type LcuSession } from './lcuMapper';
import { getDesktopBridge, type CompanionConnectionStatus } from './bridge';
import ScoutingPanel from './ScoutingPanel';
import PostGamePanel from './PostGamePanel';
import MatchupCoachCard from '../matchup/MatchupCoachCard';
import BuildAdvisorCard from '../builds/BuildAdvisorCard';
import InGamePanel from './InGamePanel';
import OverlayBuild from './OverlayBuild';
import { useRosterHistorySync } from './useRosterHistorySync';
import { loadOverlaySettings, saveOverlaySettings, DEFAULT_OVERLAY_SETTINGS, type OverlaySettings } from './overlaySettings';
import type { LiveClientData } from './inGame';
import { DEMO_LIVE_CLIENT } from './demoHistory';
import { entryFromRecentGame, historyToRecentGames, loadHistory, recordEntries, toHistoryEntry } from './historyStore';
import type { LiveGame } from './liveGame';
import { analyzePostGame, type PostGameAnalysis, type PostGameMatchInput } from './postGame';
import { DEMO_SESSION, DEMO_SESSION_DONE, DEMO_PROFILE_RAW, DEMO_LIVE_GAME, DEMO_POST_GAME, demoScoutData } from './demoSession';
import { augmentProfileWithHistory, buildPlayerProfile, personalizeRecommendations, EMPTY_PROFILE, type LcuProfileRaw, type PersonalizedRecommendation, type ComfortLevel, type PlayerProfile } from './playerProfile';

const ROLE_ES: Record<Role, string> = { TOP: 'TOP', JUNGLE: 'JUNGLA', MID: 'MID', ADC: 'ADC', SUPPORT: 'SUPPORT' };

function useChampions(): Champion[] {
  const [champs, setChamps] = useState<Champion[]>([]);
  useEffect(() => { let on = true; getAllChampions().then((c) => { if (on) setChamps(c); }).catch(() => {}); return () => { on = false; }; }, []);
  return champs;
}

function ChampIcon({ champ, size = 28, dim = false }: { champ?: Champion; size?: number; dim?: boolean }) {
  if (!champ) return <div style={{ width: size, height: size }} className="rounded bg-white/10 border border-white/10" />;
  return <img src={champ.image} alt={champ.name} width={size} height={size} className={`rounded border border-white/20 ${dim ? 'opacity-70' : ''}`} draggable={false} />;
}

const sgn = (n: number) => `${n > 0 ? '+' : ''}${Math.round(n)}`;
const tone = (n: number) => (n >= 3 ? 'text-emerald-300' : n <= -3 ? 'text-red-300' : 'text-lo-silver');

function RecList({ testid, title, recs, champ, personal, hint, cfg, profile, isBan = false }: { testid: string; title: string; recs: PersonalizedRecommendation[]; champ: (id: string) => Champion | undefined; personal: boolean; hint: string; cfg: OverlaySettings; profile: PlayerProfile; isBan?: boolean }) {
  const { t } = useTranslation();
  return (
    <section data-testid={testid}>
      <div className="flex items-baseline justify-between mb-1"><h3 className="text-[10px] uppercase text-lo-silver/80">{title}</h3>{hint && <span className="text-[9px] text-amber-300/80">{hint}</span>}</div>
      {cfg.showScores && recs.length > 0 && (
        <div className="flex items-center gap-2 px-1.5 text-[9px] uppercase text-lo-silver/60">
          <span className="w-3" /><span className="w-[30px]" /><span className="flex-1" />
          {!isBan && <><span className="w-9 text-right">{t('ovl.col.lane')}</span><span className="w-9 text-right">{t('ovl.col.comp')}</span></>}
          <span className="w-9 text-right">{isBan ? t('ovl.col.priority') : t('ovl.col.total')}</span>
        </div>
      )}
      <ol className="space-y-1" data-testid={testid === 'overlay-picks' ? 'overlay-recs' : undefined}>
        {recs.length === 0 && <li className="text-lo-silver text-[11px]">{t('overlay.rec.loading')}</li>}
        {recs.map((r, i) => {
          const c = champ(r.championId);
          const line = r.resolvedNeeds?.[0] ? `+ ${r.resolvedNeeds[0]}` : r.reasoning;
          const pc = profile.champions[r.championId];
          return (
            <li key={r.championId} data-testid="overlay-rec" className="flex items-center gap-2 rounded border border-white/10 bg-white/5 p-1.5">
              <span className="text-lo-gold font-bold w-3 text-center">{i + 1}</span>
              <ChampIcon champ={c} size={30} />
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-1.5 min-w-0"><span className="font-bold truncate">{c?.name ?? r.championId}</span>
                  {personal && pc && pc.level > 0 && <span className="text-[9px] text-lo-gold/80 shrink-0" title={`${pc.points.toLocaleString()} pts`}>M{pc.level}</span>}
                  {personal && r.personal.comfort !== 'NONE' && <span className="text-[9px] text-sky-300 shrink-0">{t(`overlay.comfort.${r.personal.comfort}` as TranslationKey)}</span>}
                </div>
                {cfg.showReasons && <div className="text-[10px] text-lo-silver leading-snug line-clamp-1">{line}</div>}
              </div>
              {cfg.showScores && !isBan && <>
                <span data-testid="overlay-score-lane" className={`w-9 text-right tabular-nums text-[11px] ${tone(r.deltaLane ?? 0)}`}>{typeof r.deltaLane === 'number' ? sgn(r.deltaLane) : '–'}</span>
                <span data-testid="overlay-score-comp" className={`w-9 text-right tabular-nums text-[11px] ${tone(r.deltaComp ?? 0)}`}>{typeof r.deltaComp === 'number' ? sgn(r.deltaComp) : '–'}</span>
              </>}
              {cfg.showScores && <span data-testid="overlay-score-total" className="w-9 text-right tabular-nums font-bold text-lo-gold" title={personal && r.personal.bonus ? `${Math.round(r.baseScore)} ${sgn(r.personal.bonus)}` : undefined}>{Math.round(r.overallScore ?? r.baseScore)}</span>}
            </li>
          );
        })}
      </ol>
    </section>
  );
}

function Toggle({ label, value, onChange, id }: { label: string; value: boolean; onChange: (v: boolean) => void; id: string }) {
  return <label className="flex items-center justify-between gap-2 text-[11px]"><span>{label}</span><input data-testid={id} type="checkbox" checked={value} onChange={(e) => onChange(e.target.checked)} /></label>;
}
function Slider({ label, value, min, max, step = 1, fmt, onChange, id }: { label: string; value: number; min: number; max: number; step?: number; fmt?: (v: number) => string; onChange: (v: number) => void; id: string }) {
  return (
    <label className="block text-[11px]"><div className="flex justify-between"><span>{label}</span><span className="text-lo-gold tabular-nums">{fmt ? fmt(value) : value}</span></div>
      <input data-testid={id} type="range" className="w-full accent-amber-400" min={min} max={max} step={step} value={value} onChange={(e) => onChange(Number(e.target.value))} /></label>
  );
}

function SettingsPanel({ cfg, set, hasProfile }: { cfg: OverlaySettings; set: (p: Partial<OverlaySettings>) => void; hasProfile: boolean }) {
  const { t } = useTranslation();
  return (
    <div data-testid="overlay-settings" className="rounded border border-lo-gold/30 bg-white/5 p-2 space-y-2">
      <Slider id="set-picks" label={t('ovl.set.picks')} value={cfg.picks} min={3} max={20} onChange={(v) => set({ picks: v })} />
      <Slider id="set-bans" label={t('ovl.set.bans')} value={cfg.bans} min={3} max={12} onChange={(v) => set({ bans: v })} />
      <Slider id="set-mastery" label={t('ovl.set.mastery')} value={cfg.masteryWeight} min={0} max={2} step={0.25} fmt={(v) => (v === 0 ? t('ovl.set.masteryOff') : `×${v}`)} onChange={(v) => set({ masteryWeight: v })} />
      <div className="text-[9px] text-lo-silver/70 -mt-1">{hasProfile ? t('ovl.set.masteryHelp') : t('ovl.set.masteryNoData')}</div>
      <label className="flex items-center justify-between gap-2 text-[11px]"><span>{t('ovl.set.sort')}</span>
        <select data-testid="set-sort" value={cfg.sort} onChange={(e) => set({ sort: e.target.value as OverlaySettings['sort'] })} className="bg-black/60 border border-white/20 rounded px-1 text-[11px]">
          <option value="total">{t('ovl.col.total')}</option><option value="lane">{t('ovl.col.lane')}</option><option value="comp">{t('ovl.col.comp')}</option>
        </select></label>
      <Toggle id="set-scores" label={t('ovl.set.scores')} value={cfg.showScores} onChange={(v) => set({ showScores: v })} />
      <Toggle id="set-reasons" label={t('ovl.set.reasons')} value={cfg.showReasons} onChange={(v) => set({ showReasons: v })} />
      <Toggle id="set-banned" label={t('ovl.set.banned')} value={cfg.showBanned} onChange={(v) => set({ showBanned: v })} />
      <Toggle id="set-hide-unknown" label={t('ovl.set.hideUnknown')} value={cfg.hideUnknown} onChange={(v) => set({ hideUnknown: v })} />
      <Slider id="set-opacity" label={t('ovl.set.opacity')} value={cfg.opacity} min={40} max={100} step={5} fmt={(v) => `${v}%`} onChange={(v) => set({ opacity: v })} />
      <Slider id="set-scale" label={t('ovl.set.scale')} value={cfg.scale} min={85} max={140} step={5} fmt={(v) => `${v}%`} onChange={(v) => set({ scale: v })} />
      <button type="button" data-testid="set-reset" onClick={() => set({ ...DEFAULT_OVERLAY_SETTINGS })} className="text-[10px] text-lo-silver hover:text-lo-gold underline">{t('ovl.set.reset')}</button>
    </div>
  );
}

export default function OverlayApp() {
  const { t } = useTranslation();
  const bridge = getDesktopBridge();
  const demo = !bridge;
  const demoParams = useMemo(() => (typeof window !== 'undefined' ? new URLSearchParams(window.location.search) : new URLSearchParams()), []);
  const demoScout = demo && demoParams.get('scout') === '1';
  const demoPost = demo && demoParams.get('postgame') === '1';
  const demoLive = demo && demoParams.get('live') === '1';
  const demoBuild = demo && demoParams.get('build') === '1';
  const champions = useChampions();
  const [session, setSession] = useState<LcuSession | null>(demo && !demoPost ? (demoBuild ? DEMO_SESSION_DONE : DEMO_SESSION) : null);
  const [status, setStatus] = useState<CompanionConnectionStatus>(demo && !demoPost ? 'CHAMP_SELECT' : 'CLIENT_CLOSED');
  const [profileRaw, setProfileRaw] = useState<LcuProfileRaw | null>(demo ? DEMO_PROFILE_RAW : null);
  const [game, setGame] = useState<LiveGame | null>(demoScout ? DEMO_LIVE_GAME : null);
  const [postGame, setPostGame] = useState<PostGameMatchInput | null>(demoPost ? DEMO_POST_GAME : null);
  const [lastSavedPostGame, setLastSavedPostGame] = useState<PostGameMatchInput | null>(demoPost ? DEMO_POST_GAME : null);
  const [recentAnalyses, setRecentAnalyses] = useState<Array<Omit<PostGameAnalysis, 'recurringPatterns'>>>([]);
  const [live, setLive] = useState<LiveClientData | null>(demoLive ? DEMO_LIVE_CLIENT : null);
  const [historyVersion, setHistoryVersion] = useState(0);
  useRosterHistorySync(!demo, () => setHistoryVersion((v) => v + 1));
  const [clickThrough, setClickThrough] = useState(false);
  const [cfg, setCfg] = useState<OverlaySettings>(() => loadOverlaySettings());
  const [showSettings, setShowSettings] = useState(false);
  const setSettings = (p: Partial<OverlaySettings>) => setCfg((prev) => { const n = { ...prev, ...p }; saveOverlaySettings(n); return n; });
  const [now, setNow] = useState(Date.now());
  const receivedAt = useRef(Date.now());

  useEffect(() => {
    document.documentElement.style.background = 'transparent';
    document.body.style.background = 'transparent';
    if (!bridge) return;
    const offS = bridge.onSession((s) => { receivedAt.current = Date.now(); setSession(s); });
    const offT = bridge.onStatus((st) => {
      setStatus(st);
      if (st === 'CHAMP_SELECT') setPostGame(null);
    });
    const offG = bridge.onGame ? bridge.onGame((g) => { setGame(g); if (g) setPostGame(null); }) : () => {};
    const offP = bridge.onProfile ? bridge.onProfile((p) => setProfileRaw(p)) : () => {};
    const offPg = bridge.onPostGame
      ? bridge.onPostGame((pg) => {
          setPostGame(pg);
          if (pg) {
            setLastSavedPostGame(pg);
            const analyzed = analyzePostGame(pg);
            // Cada partida terminada queda en el historial local y suma a las estadísticas del jugador.
            try { recordEntries([toHistoryEntry(pg, analyzed)]); setHistoryVersion((v) => v + 1); } catch { /* sin almacenamiento */ }
            setRecentAnalyses((prev) => [analyzed, ...prev.filter((a) => a.matchId !== analyzed.matchId)].slice(0, 10));
          }
        })
      : () => {};
    const offL = bridge.onLive ? bridge.onLive((d) => setLive((d as LiveClientData | null) ?? null)) : () => {};
    return () => { offS(); offT(); offP(); offG(); offPg(); offL(); };
  }, [bridge]);

  useEffect(() => { const id = setInterval(() => setNow(Date.now()), 500); return () => clearInterval(id); }, []);

  const keyMap = useMemo(() => {
    const m = new Map<number, string>();
    for (const c of champions) if (c.key && /^\d+$/.test(c.key)) m.set(Number(c.key), c.id);
    return m;
  }, [champions]);

  const baseProfile = useMemo(() => (profileRaw ? buildPlayerProfile(profileRaw, keyMap) : EMPTY_PROFILE), [profileRaw, keyMap]);
  // Partidas del cliente → historial local (solo con la app de escritorio); y el historial propio vuelve al perfil.
  useEffect(() => {
    if (demo || baseProfile.recent.length === 0) return;
    try { recordEntries(baseProfile.recent.map(entryFromRecentGame).filter((e): e is NonNullable<typeof e> => !!e).map((e) => (profileRaw?.puuid ? { ...e, puuid: profileRaw.puuid } : e))); setHistoryVersion((v) => v + 1); } catch { /* sin almacenamiento */ }
  }, [baseProfile, demo]);
  const profile = useMemo(() => (demo ? baseProfile : augmentProfileWithHistory(baseProfile, historyToRecentGames(loadHistory()))), [baseProfile, demo, historyVersion]);
  const state: CompanionState | null = useMemo(() => (session ? mapLcuSession(session, keyMap) : null), [session, keyMap]);
  const byId = useMemo(() => new Map(champions.map((c) => [c.id.toLowerCase(), c])), [champions]);
  const champ = (id: string | null | undefined) => (id ? byId.get(id.toLowerCase()) : undefined);

  // Picks (tu rol) y bans se calculan siempre: ambos usan el draft aliado y lo que el rival fue eligiendo.
  const pickRecs: PersonalizedRecommendation[] = useMemo(() => {
    if (!state?.myRole || champions.length === 0) return [];
    try {
      let out = personalizeRecommendations(getBuilderRecommendationsDeterministic(state.draft, state.myRole, champions, undefined, state.mySide, { maxPickRecs: 24 }).recommendations, profile, cfg.masteryWeight);
      if (cfg.hideUnknown && profile.hasData) { const known = out.filter((r) => r.personal.comfort !== 'NONE'); if (known.length >= 3) out = known; }
      if (cfg.sort === 'lane') out = [...out].sort((a, b) => (b.deltaLane ?? -99) - (a.deltaLane ?? -99));
      else if (cfg.sort === 'comp') out = [...out].sort((a, b) => (b.deltaComp ?? -99) - (a.deltaComp ?? -99));
      return out.slice(0, cfg.picks);
    } catch { return []; }
  }, [state, champions, profile, cfg.masteryWeight, cfg.hideUnknown, cfg.sort, cfg.picks]);
  const banRecs: PersonalizedRecommendation[] = useMemo(() => {
    if (!state || champions.length === 0) return [];
    try { return getBuilderRecommendationsDeterministic(state.draft, 'BAN', champions, undefined, state.mySide, { maxBanRecs: cfg.bans }).recommendations.slice(0, cfg.bans).map((r) => ({ ...r, baseScore: r.overallScore ?? 50, personal: { comfort: 'KNOWN' as ComfortLevel, bonus: 0, note: '' } })); } catch { return []; }
  }, [state, champions, cfg.bans]);
  const [tab, setTab] = useState<'auto' | 'draft' | 'build'>('auto');
  const me = state?.allies.find((a) => a.isMe);
  const buildChamp = me?.championId ?? null;
  const allyIds = state ? state.allies.filter((a) => !a.isMe && a.championId).map((a) => a.championId as string) : [];
  const draftDone = !!state && !!buildChamp && !!state.myRole && (state.phase === 'FINALIZATION' || (state.enemyPickCount >= 5 && state.allies.every((a) => a.championId)));
  const showBuild = !!buildChamp && !!state?.myRole && (tab === 'build' || (tab === 'auto' && draftDone));
  const bansOpen = !!state && (state.myTurn === 'BAN' || state.draft.blueBans.length + state.draft.redBans.length < 10) && state.phase !== 'FINALIZATION';

  // El estado puede cambiar desde la bandeja o el atajo: se sincroniza con la app de escritorio.
  useEffect(() => bridge?.onClickThrough?.((v) => setClickThrough(v)), [bridge]);
  // Con clic-a-través solo la barra de controles recibe clics: se reactiva al pasar el mouse por encima y se vuelve a ignorar al salir.
  useEffect(() => {
    if (!clickThrough || !bridge?.setHover) return;
    let over = false;
    const move = (e: MouseEvent) => {
      const now = !!(document.elementFromPoint(e.clientX, e.clientY) as HTMLElement | null)?.closest('[data-overlay-interactive]');
      if (now !== over) { over = now; bridge.setHover?.(now); }
    };
    window.addEventListener('mousemove', move);
    return () => { window.removeEventListener('mousemove', move); bridge.setHover?.(false); };
  }, [clickThrough, bridge]);
  const toggleClickThrough = () => { const next = !clickThrough; setClickThrough(next); bridge?.setClickThrough(next); };
  const secondsLeft = state?.timeLeftMs != null ? Math.max(0, Math.round((state.timeLeftMs - (now - receivedAt.current)) / 1000)) : null;

  const statusText = status === 'CHAMP_SELECT' ? t('overlay.status.select') : status === 'IN_CLIENT' ? t('overlay.status.client') : t('overlay.status.closed');
  const turnText = !state ? '' : state.myTurn === 'PICK' ? t('overlay.turn.pick') : state.myTurn === 'BAN' ? t('overlay.turn.ban') : t('overlay.turn.wait');
  const myPicks = state ? state.draft[state.mySide === 'BLUE' ? 'bluePicks' : 'redPicks'] : [];

  return (
    <div data-testid="overlay-root" className="w-full h-full min-h-screen p-2 text-[12px] text-lo-beige select-none" style={{ zoom: cfg.scale / 100 } as CSSProperties}>
      <div className="rounded-xl border border-lo-gold/40 backdrop-blur-md shadow-2xl overflow-y-auto" style={{ backgroundColor: `rgba(0,0,0,${cfg.opacity / 100})`, maxHeight: `calc(${100 / (cfg.scale / 100)}vh - 1rem)` }}>
        <div data-overlay-interactive className="flex items-center justify-between px-3 py-2 bg-white/5 border-b border-white/10" style={{ WebkitAppRegion: 'drag' } as CSSProperties}>
          <div className="flex items-center gap-2">
            <span className={`inline-block w-2 h-2 rounded-full ${status === 'CHAMP_SELECT' ? 'bg-emerald-400' : status === 'IN_CLIENT' ? 'bg-amber-400' : 'bg-red-500'}`} title={demo ? t('overlay.demo') : statusText} data-testid="overlay-dot" />
            <div className="font-bold tracking-wider text-lo-gold text-[11px] uppercase">{t('overlay.title')}</div>
          </div>
          <div className="flex gap-1" style={{ WebkitAppRegion: 'no-drag' } as CSSProperties}>
            {bridge?.openHistory && (
              <button type="button" data-testid="overlay-history" onClick={() => bridge.openHistory?.()} className="px-2 py-0.5 rounded border border-white/15 text-[10px] hover:text-lo-gold">{t('overlay.history')}</button>
            )}
            <button type="button" data-testid="overlay-settings-btn" aria-pressed={showSettings} onClick={() => setShowSettings((v) => !v)} className={`px-2 py-0.5 rounded border text-[10px] ${showSettings ? 'border-lo-gold text-lo-gold' : 'border-white/15 hover:text-lo-gold'}`}>⚙ {t('ovl.set.title')}</button>
            {bridge && (
              <>
                <button type="button" data-testid="overlay-clickthrough" onClick={toggleClickThrough} className="px-2 py-0.5 rounded border border-white/15 text-[10px] hover:text-lo-gold">
                  {clickThrough ? t('overlay.interactive') : t('overlay.clickThrough')}
                </button>
                <button type="button" data-testid="overlay-hide" onClick={() => bridge.hide()} className="px-2 py-0.5 rounded border border-white/15 text-[10px] hover:text-lo-gold">{t('overlay.hide')}</button>
              </>
            )}
          </div>
        </div>

        <div className="px-3 py-2 space-y-2">
          {showSettings && <SettingsPanel cfg={cfg} set={setSettings} hasProfile={profile.hasData} />}
          <div className="flex items-center justify-between text-[11px] text-lo-silver" data-testid="overlay-status">
            {state && !game ? (
              <div className="flex gap-1" role="tablist">
                {(['draft', 'build'] as const).map((k) => <button key={k} type="button" role="tab" data-testid={`overlay-tab-${k}`} aria-selected={(k === 'build') === showBuild} disabled={k === 'build' && !buildChamp} onClick={() => setTab(k)} className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase disabled:opacity-30 ${(k === 'build') === showBuild ? 'bg-lo-gold/20 text-lo-gold' : 'text-lo-silver'}`}>{t(`ovl.tab.${k}` as TranslationKey)}</button>)}
              </div>
            ) : <span>{demo ? t('overlay.demo') : statusText}</span>}
            {secondsLeft !== null && state && <span className="font-mono text-lo-gold">{t('overlay.seconds', { s: secondsLeft })}</span>}
          </div>

          {game && (() => {
            const me = game.allies.find((p) => p.puuid === game.myPuuid);
            const opp = me?.role ? game.enemies.find((e) => e.role === me.role) : undefined;
            if (!me?.championId || !me.role || !opp?.championId) return null;
            const partnerRole = me.role === 'ADC' ? 'SUPPORT' : me.role === 'SUPPORT' ? 'ADC' : null;
            const ally = partnerRole ? game.allies.find((p) => p.role === partnerRole)?.championId : undefined;
            const enemyP = partnerRole ? game.enemies.find((p) => p.role === partnerRole)?.championId : undefined;
            return (
              <div data-testid="overlay-coach">
                <div className="text-[10px] uppercase text-lo-silver/80 mb-1">{t('overlay.coach.title')}</div>
                <MatchupCoachCard role={me.role} you={me.championId} enemy={opp.championId} allyPartner={ally ?? undefined} enemyPartner={enemyP ?? undefined} compact />
                <div className="mt-2"><BuildAdvisorCard champion={me.championId} role={me.role} enemies={game.enemies.map((e) => e.championId).filter((x): x is string => !!x)} compact /></div>
              </div>
            );
          })()}

          {game && game.enemies.length > 0 && (
            <ScoutingPanel game={game} champions={champions} demo={demo} fetcher={demo ? async (p) => demoScoutData(p.puuid) : undefined} />
          )}

          {live && <InGamePanel data={live} champions={champions} />}

          {postGame && !game && !state && (
            <PostGamePanel
              match={postGame}
              profile={profile}
              champions={champions}
              recentAnalyses={recentAnalyses}
              demo={demo}
              onDismiss={() => setPostGame(null)}
            />
          )}

          {!postGame && !game && !state && lastSavedPostGame && (
            <button
              type="button"
              data-testid="overlay-open-postgame"
              onClick={() => setPostGame(lastSavedPostGame)}
              className="w-full py-2 px-3 rounded border border-lo-gold/30 bg-lo-gold/10 text-[11px] font-semibold text-lo-gold hover:bg-lo-gold/20"
            >
              {t('overlay.post.openLast')}
            </button>
          )}

          {state && !game && (
            <>
              <div className={`font-bold text-sm ${state.myTurn ? 'text-lo-gold animate-pulse' : 'text-lo-silver'}`} data-testid="overlay-turn">{turnText}</div>
              <div className="flex items-center gap-2" data-testid="overlay-teams">
                <div className="flex gap-0.5" data-testid="overlay-allies">{myPicks.map((s, i) => <span key={i}><ChampIcon champ={champ(s.championId)} size={22} /></span>)}</div>
                <span className="text-lo-silver/60">vs</span>
                <div className="flex gap-0.5" data-testid="overlay-enemies">
                  {Array.from({ length: 5 }, (_, i) => { const id = state.enemyPickedIds[i]; return <span key={i} title={t('overlay.enemyPick', { n: i + 1 })}><ChampIcon champ={champ(id)} size={22} /></span>; })}
                </div>
              </div>

              {cfg.showBanned && (state.draft.blueBans.length + state.draft.redBans.length > 0) && (() => {
                const mine = state.mySide === 'BLUE' ? state.draft.blueBans : state.draft.redBans;
                const theirs = state.mySide === 'BLUE' ? state.draft.redBans : state.draft.blueBans;
                const row = (ids: string[], label: string, id: string) => (
                  <div className="flex items-center gap-1" data-testid={id}><span className="text-[9px] uppercase text-lo-silver/70 w-14 shrink-0">{label}</span>
                    <div className="flex flex-wrap gap-0.5">{ids.filter(Boolean).map((b, i) => <span key={`${b}${i}`} title={champ(b)?.name ?? b}><ChampIcon champ={champ(b)} size={20} dim /></span>)}</div></div>);
                return <div className="space-y-0.5" data-testid="overlay-banned">{row(mine, t('ovl.banned.mine'), 'overlay-banned-mine')}{row(theirs, t('ovl.banned.theirs'), 'overlay-banned-theirs')}</div>;
              })()}

              {showBuild && buildChamp ? (
                <OverlayBuild championId={buildChamp} championName={champ(buildChamp)?.name ?? buildChamp} role={state.myRole as Role} allies={allyIds} enemies={state.enemyPickedIds} />
              ) : (
                <>
                  <RecList testid="overlay-picks" title={state.myRole ? t('ovl.picks', { role: ROLE_ES[state.myRole] }) : t('overlay.rec.noRole')} recs={state.myRole ? pickRecs : []} champ={champ} personal={profile.hasData} hint={state.enemyPickCount < 5 ? t('ovl.pending', { n: 5 - state.enemyPickCount }) : ''} cfg={cfg} profile={profile} />
                  {bansOpen && <RecList testid="overlay-bans-recs" title={t('ovl.bans')} recs={banRecs} champ={champ} personal={false} hint="" cfg={cfg} profile={profile} isBan />}
                </>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
