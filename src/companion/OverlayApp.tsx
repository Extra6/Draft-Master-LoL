import { useEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import { useTranslation } from '../i18n';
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
import DraftBuildPanel from './DraftBuildPanel';
import { useRosterHistorySync } from './useRosterHistorySync';
import type { LiveClientData } from './inGame';
import { DEMO_LIVE_CLIENT } from './demoHistory';
import { entryFromRecentGame, historyToRecentGames, loadHistory, recordEntries, toHistoryEntry } from './historyStore';
import type { LiveGame } from './liveGame';
import { analyzePostGame, type PostGameAnalysis, type PostGameMatchInput } from './postGame';
import { buildEvidence, certaintyFor } from './evidence';
import { DEMO_SESSION, DEMO_PROFILE_RAW, DEMO_LIVE_GAME, DEMO_POST_GAME, demoScoutData } from './demoSession';
import { augmentProfileWithHistory, buildPlayerProfile, personalizeRecommendations, EMPTY_PROFILE, type LcuProfileRaw, type PersonalizedRecommendation, type ComfortLevel } from './playerProfile';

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

export default function OverlayApp() {
  const { t } = useTranslation();
  const bridge = getDesktopBridge();
  const demo = !bridge;
  const demoParams = useMemo(() => (typeof window !== 'undefined' ? new URLSearchParams(window.location.search) : new URLSearchParams()), []);
  const demoScout = demo && demoParams.get('scout') === '1';
  const demoPost = demo && demoParams.get('postgame') === '1';
  const demoLive = demo && demoParams.get('live') === '1';
  const champions = useChampions();
  const [session, setSession] = useState<LcuSession | null>(demo && !demoPost ? DEMO_SESSION : null);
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

  const target: Role | 'BAN' | null = state ? (state.myTurn === 'BAN' ? 'BAN' : state.myRole) : null;
  const recs: PersonalizedRecommendation[] | null = useMemo(() => {
    if (!state || !target || champions.length === 0) return null;
    try {
      const base = getBuilderRecommendationsDeterministic(state.draft, target, champions, undefined, state.mySide).recommendations;
      // Para elegir (no para banear) se pondera lo que el jugador realmente sabe ejecutar.
      const list = target === 'BAN'
        ? base.map((r) => ({ ...r, baseScore: r.overallScore ?? 50, personal: { comfort: 'KNOWN' as ComfortLevel, bonus: 0, note: '' } }))
        : personalizeRecommendations(base, profile);
      return list.slice(0, 5);
    } catch { return []; }
  }, [state, target, champions, profile]);

  const toggleClickThrough = () => { const next = !clickThrough; setClickThrough(next); bridge?.setClickThrough(next); };
  const secondsLeft = state?.timeLeftMs != null ? Math.max(0, Math.round((state.timeLeftMs - (now - receivedAt.current)) / 1000)) : null;

  const statusText = status === 'CHAMP_SELECT' ? t('overlay.status.select') : status === 'IN_CLIENT' ? t('overlay.status.client') : t('overlay.status.closed');
  const turnText = !state ? '' : state.myTurn === 'PICK' ? t('overlay.turn.pick') : state.myTurn === 'BAN' ? t('overlay.turn.ban') : t('overlay.turn.wait');
  const bans = state ? [...state.draft[state.mySide === 'BLUE' ? 'blueBans' : 'redBans'], ...state.draft[state.mySide === 'BLUE' ? 'redBans' : 'blueBans']] : [];
  const myPicks = state ? state.draft[state.mySide === 'BLUE' ? 'bluePicks' : 'redPicks'] : [];

  return (
    <div data-testid="overlay-root" className="w-full h-full min-h-screen p-2 text-[12px] text-lo-beige select-none">
      <div className="rounded-xl border border-lo-gold/40 bg-black/80 backdrop-blur-md shadow-2xl overflow-hidden">
        <div className="flex items-center justify-between px-3 py-2 bg-white/5 border-b border-white/10" style={{ WebkitAppRegion: 'drag' } as CSSProperties}>
          <div className="font-bold tracking-wider text-lo-gold text-[11px] uppercase">{t('overlay.title')}</div>
          <div className="flex gap-1" style={{ WebkitAppRegion: 'no-drag' } as CSSProperties}>
            {bridge?.openHistory && (
              <button type="button" data-testid="overlay-history" onClick={() => bridge.openHistory?.()} className="px-2 py-0.5 rounded border border-white/15 text-[10px] hover:text-lo-gold">{t('overlay.history')}</button>
            )}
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
          <div className="flex items-center justify-between text-[11px] text-lo-silver" data-testid="overlay-status">
            <span>{demo ? t('overlay.demo') : statusText}</span>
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

              <div>
                <div className="text-[10px] uppercase text-lo-silver/80 mb-1" data-testid="overlay-rec-title">
                  {target === 'BAN' ? t('overlay.rec.ban') : state.myRole ? t('overlay.rec.pick', { role: ROLE_ES[state.myRole] }) : t('overlay.rec.noRole')}
                </div>
                {target && target !== 'BAN' && (
                  <div data-testid="overlay-confidence" data-certainty={certaintyFor(state.enemyPickCount)} className={`mb-1 text-[10px] ${state.enemyPickCount >= 5 ? 'text-emerald-300' : state.enemyPickCount >= 3 ? 'text-amber-300' : 'text-orange-400'}`}>
                    {state.enemyPickCount >= 5 ? t('overlay.conf.firm') : state.enemyPickCount >= 3 ? t('overlay.conf.provisional', { n: 5 - state.enemyPickCount }) : t('overlay.conf.tentative', { n: 5 - state.enemyPickCount })}
                  </div>
                )}
                {target && recs === null && <div className="text-lo-silver">{t('overlay.rec.loading')}</div>}
                <ol className="space-y-1" data-testid="overlay-recs">
                  {(recs ?? []).map((r, i) => {
                    const c = champ(r.championId);
                    return (
                      <li key={r.championId} className="flex items-start gap-2 rounded border border-white/10 bg-white/5 p-1.5" data-testid="overlay-rec">
                        <span className="text-lo-gold font-bold w-3 text-center">{i + 1}</span>
                        <ChampIcon champ={c} size={32} />
                        <div className="min-w-0 flex-1">
                          <div className="flex justify-between gap-2">
                            <span className="font-bold truncate">{c?.name ?? r.championId}</span>
                            {typeof r.overallScore === 'number' && <span className="text-lo-gold text-[10px]">{t('overlay.score', { n: Math.round(r.overallScore) })}</span>}
                          </div>
                          {profile.hasData && target !== 'BAN' && (
                            <div className="text-[10px] text-sky-300 leading-snug" data-testid="overlay-personal">
                              {r.personal.comfort === 'MAIN' ? t('overlay.comfort.MAIN') : r.personal.comfort === 'COMFORT' ? t('overlay.comfort.COMFORT') : r.personal.comfort === 'KNOWN' ? t('overlay.comfort.KNOWN') : t('overlay.comfort.NONE')}
                              {r.personal.note ? ` · ${r.personal.note}` : ''}{r.personal.bonus !== 0 ? ` (${t('overlay.baseScore', { n: Math.round(r.baseScore) })})` : ''}
                            </div>
                          )}
                          {r.resolvedNeeds?.[0] && <div className="text-[10px] text-emerald-300 leading-snug">+ {t('overlay.gain')}: {r.resolvedNeeds[0]}</div>}
                          {(r.unresolvedWeaknesses?.[0] || r.enemyResponseRisk) && (
                            <div className="text-[10px] text-amber-300 leading-snug line-clamp-2">− {r.unresolvedWeaknesses?.[0] ? t('overlay.cost') + ': ' + r.unresolvedWeaknesses[0] : t('overlay.risk') + ': ' + r.enemyResponseRisk}</div>
                          )}
                          {target !== 'BAN' && state.myRole && (() => {
                            const ev = buildEvidence(r, state.myRole, state);
                            return (
                              <div className="mt-0.5 space-y-px text-[9.5px] leading-snug" data-testid="overlay-evidence">
                                {ev.confirmed.slice(0, 2).map((x, k) => <div key={'c' + k} className="text-emerald-300">● {t('overlay.ev.confirmed')}: {x}</div>)}
                                {ev.hypotheses[0] && <div className="text-lo-silver">◐ {t('overlay.ev.hypothesis')}: {ev.hypotheses[0]}</div>}
                                {ev.predictions[0] && <div className="text-amber-200/80">○ {t('overlay.ev.prediction')}: {ev.predictions[0]}</div>}
                              </div>
                            );
                          })()}
                          {!r.resolvedNeeds?.[0] && <div className="text-[10px] text-lo-silver leading-snug line-clamp-2">{r.reasoning}</div>}
                        </div>
                      </li>
                    );
                  })}
                </ol>
              </div>

              {target && target !== 'BAN' && state.myRole && (() => {
                const me = state.allies.find((a) => a.isMe);
                const myChamp = me?.championId ?? me?.intentChampionId ?? null;
                const id = myChamp ?? recs?.[0]?.championId ?? null;
                if (!id) return null;
                return <DraftBuildPanel championId={id} championName={champ(id)?.name ?? id} role={state.myRole} enemies={state.enemyPickedIds} allies={state.allies.filter((a) => !a.isMe && a.championId).map((a) => a.championId as string)} mine={!!myChamp} />;
              })()}

              <div>
                <div className="text-[10px] uppercase text-lo-silver/80 mb-1">{t('overlay.bans')}</div>
                <div className="flex flex-wrap gap-1" data-testid="overlay-bans">
                  {bans.length === 0 ? <span className="text-lo-silver">{t('overlay.none')}</span> : bans.map((id) => <span key={id}><ChampIcon champ={champ(id)} size={24} dim /></span>)}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <div className="text-[10px] uppercase text-lo-blue mb-1">{t('overlay.allies')}</div>
                  <div className="space-y-1" data-testid="overlay-allies">
                    {myPicks.map((s, i) => (
                      <div key={i} className="flex items-center gap-1.5">
                        <ChampIcon champ={champ(s.championId)} size={22} />
                        <span className="truncate text-[11px]">{champ(s.championId)?.name ?? (s.role ? ROLE_ES[s.role] : t('overlay.none'))}</span>
                      </div>
                    ))}
                  </div>
                </div>
                <div>
                  <div className="text-[10px] uppercase text-lo-red mb-1">{t('overlay.enemies')}</div>
                  <div className="space-y-1" data-testid="overlay-enemies">
                    {/* El rival solo muestra "Pick N": su rol no se conoce hasta que termina el draft. */}
                    {Array.from({ length: 5 }, (_, i) => {
                      const id = state.enemyPickedIds[i];
                      return (
                        <div key={i} className="flex items-center gap-1.5">
                          <ChampIcon champ={champ(id)} size={22} />
                          <span className="truncate text-[11px]">{id ? (champ(id)?.name ?? id) : t('overlay.enemyPick', { n: i + 1 })}</span>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
