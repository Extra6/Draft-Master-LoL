import { memo, useCallback, useEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { useTranslation, type TranslationKey } from '../i18n';
import type { Champion, BuilderRecommendation, Role } from '../types';
import { getAllChampions, getLatestVersion } from '../services/lolService';
import { ladderRole, ladderSummary, ddragonToSeasonPatch, ladderPatchBehind } from '../utils/ladderMeta';
import { loadLadderRelations } from '../utils/ladderRelations';
import { loadLadderTimeline } from '../utils/ladderTimeline';
import { estimateLaneSignal10 } from '../research/laneSignals';
import { buildDiagnosticReport, type DiagnosticInput } from './diagnostics';
import { createModePickCache, DEFAULT_EDGE_SHRINK_K, engineRankDelta, modeAlpha, modeEngineOptions, reorderByEvidence, reorderByRoleWinrate, resolveVisibleRecReason, type EvidenceScoreBreakdown, type RecommendMode } from './recommendMode';
import { createSharedEvidenceContext } from './evidenceContext';
import { btBetaOf, computePickWinProbDelta, getBtArtifact } from '../utils/btArtifact';
import { loadBtArtifactOnce } from '../utils/btArtifactLoader';

loadBtArtifactOnce();
import { getBuilderRecommendationsDeterministic } from '../engines/autonomousDraftEngine';
import { getChampionRoleProfile } from '../utils/championRoles';
import { companionDraftCacheKey, mapLcuSession, type CompanionState, type LcuSession } from './lcuMapper';
import { UpdateBanner, UpdateSettingsRow, useUpdateState, type UpdateApi } from './updateState';
import { OverlayWinProbCard } from './OverlayWinProb';
import { getDesktopBridge, safeGetRecentErrors, type CompanionConnectionStatus, type ShortcutBridgeState } from './bridge';
import { OverlayEmptyNotice, OverlayWelcome } from './OverlayWelcome';
import ScoutingPanel from './ScoutingPanel';
import PostGamePanel from './PostGamePanel';
import MatchupNote from './MatchupNote';
import MatchupCoachCard from '../matchup/MatchupCoachCard';
import BuildAdvisorCard from '../builds/BuildAdvisorCard';
import InGamePanel from './InGamePanel';
import OverlayBuild from './OverlayBuild';
import OverlayVs from './OverlayVs';
import OverlayDashboard from './OverlayDashboard';
import { CARD_CLASS, Card, Chip, Portrait, PickTile, fmtSample } from './ui';
import { useRosterHistorySync } from './useRosterHistorySync';
import { loadOverlaySettings, saveOverlaySettings, DEFAULT_OVERLAY_SETTINGS, type OverlaySettings } from './overlaySettings';
import type { LiveClientData } from './inGame';
import { DEMO_LIVE_CLIENT } from './demoHistory';
import { entryFromRecentGame, historyToRecentGames, loadHistory, recordEntries, toHistoryEntry } from './historyStore';
import type { LiveGame } from './liveGame';
import { analyzePostGame, type PostGameAnalysis, type PostGameMatchInput } from './postGame';
import { DEMO_SESSION, DEMO_SESSION_DONE, DEMO_PROFILE_RAW, DEMO_LIVE_GAME, DEMO_LIVE_GAME_FULL, DEMO_POST_GAME, demoScoutData } from './demoSession';
import { sessionStats, shouldShowStreak, type SessionStats } from './sessionStats';
import { augmentProfileWithHistory, buildPlayerProfile, personalizeRecommendations, masteryPreview, EMPTY_PROFILE, type LcuProfileRaw, type PersonalizedRecommendation, type ComfortLevel, type PlayerProfile } from './playerProfile';
import { computeBlindPickSafety, type BlindPickSafety } from './blindPickSafety';
import { evaluateComfortCounterWarning } from './overlayInsights';
import { rankImpactBans } from './impactBans';
import { SafeImg } from './SafeImg';
import { RankedRecList } from './RankedRecList';
import { availableCandidateIds } from '../recommend/candidates';
import { draftContextSignal, type ContextRole, type ContextSignal } from '../recommend/draftContext';
import { createViabilityShrinkageEstimator } from '../recommend/viabilityEstimator';
import { createPersonalizationProvider } from '../recommend/personalization';
import { rankRecommendations } from '../recommend/orchestrator';
import { ladderEvidenceRows, ladderEvidenceSource } from '../recommend/ladderEvidence';
import { buildShadowReport, recordShadowReport, shadowLogAsJson } from '../recommend/shadow';
import type { CompetitiveEstimate, RankedItem, RecommendView } from '../recommend/types';
import { historySignature, orderAlliesByRole, ROLE_ORDER, roleLabel } from './overlayHelpers';

const EMPTY_RECS: OverlayRec[] = [];
const EMPTY_BANS: PersonalizedRecommendation[] = [];

function useWideLayout(min = 900): boolean {
  const [wide, setWide] = useState(() => typeof window !== 'undefined' && window.innerWidth >= min);
  useEffect(() => { const f = () => setWide(window.innerWidth >= min); window.addEventListener('resize', f); return () => window.removeEventListener('resize', f); }, [min]);
  return wide;
}

/** Carga el catálogo de campeones; si falla reintenta solo (5 s, 15 s, 30 s) y luego avisa con un botón para reintentar. */
function useChampions(): { champs: Champion[]; failed: boolean; retry: () => void } {
  const [champs, setChamps] = useState<Champion[]>([]);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let on = true; let timer: ReturnType<typeof setTimeout> | undefined;
    getAllChampions().then((c) => { if (on) { setChamps(c); setFailed(c.length === 0); } }).catch(() => {
      if (!on) return;
      const delay = [5000, 15000, 30000][attempt];
      if (delay === undefined) setFailed(true); else timer = setTimeout(() => setAttempt((a) => a + 1), delay);
    });
    return () => { on = false; clearTimeout(timer); };
  }, [attempt]);
  return { champs, failed, retry: () => { setFailed(false); setAttempt(0); } };
}

function ChampIcon({ champ, size = 28, dim = false }: { champ?: Champion; size?: number; dim?: boolean }) {
  if (!champ) return <div style={{ width: size, height: size }} className="rounded bg-white/10 border border-white/10" />;
  return <SafeImg src={champ.image} alt={champ.name} width={size} height={size} className={`rounded border border-white/20 ${dim ? 'opacity-70' : ''}`} />;
}

const sgn = (n: number) => `${n > 0 ? '+' : ''}${Math.round(n)}`;
const tone = (n: number) => (n >= 3 ? 'text-emerald-300' : n <= -3 ? 'text-red-300' : 'text-lo-silver');
const LADDER_SCARCE_GAMES = 30;
/** Puntaje absoluto 0–100 de línea / comp (50 = neutro). Si el motor no lo trae, se reconstruye desde el delta (delta = puntaje − 50). */
const absScore = (abs: number | undefined, delta: number | undefined): number | null =>
  typeof abs === 'number' ? abs : typeof delta === 'number' ? Math.round(50 + delta) : null;
const toneAbs = (v: number | null) => (v == null ? 'text-lo-silver' : tone(v - 50));

type LadderRoleInfo = ReturnType<typeof ladderRole>;
interface LadderNotice { outdated: boolean; ladderPatch: string | null; currentPatch: string | null }

const TurnTimer = memo(function TurnTimer({ timeLeftMs, receivedAt }: { timeLeftMs: number | null; receivedAt: number }) {
  const { t } = useTranslation();
  const [now, setNow] = useState(() => Date.now());
  const valid = timeLeftMs != null && Number.isFinite(timeLeftMs) && Number.isFinite(receivedAt);
  useEffect(() => {
    if (!valid) return;
    setNow(Date.now());
    const id = setInterval(() => setNow(Date.now()), 500);
    return () => clearInterval(id);
  }, [valid, timeLeftMs, receivedAt]);
  if (!valid) return null;
  const secondsLeft = Math.max(0, Math.round((timeLeftMs - (now - receivedAt)) / 1000));
  return <span className={`shrink-0 whitespace-nowrap rounded-full border px-3 py-1 font-mono text-[13px] font-bold tabular-nums ${secondsLeft <= 5 ? 'border-rose-400/40 bg-rose-500/10 text-rose-300 animate-pulse' : 'border-white/10 bg-white/[0.04] text-lo-goldtext'}`}>{t('overlay.seconds', { s: secondsLeft })}</span>;
});

const fmtPts = (n: number) => `${n > 0 ? '+' : ''}${n.toFixed(1)}`;
const tonePts = (n: number) => (n >= 0.5 ? 'text-emerald-300' : n <= -0.5 ? 'text-red-300' : 'text-lo-silver');

export type OverlayRec = PersonalizedRecommendation & { evidence?: EvidenceScoreBreakdown };

export const RecList = memo(function RecList({ testid, title, recs, champ, personal, hint, cfg, profile, isBan = false, collapsed, onToggle, emptyText, role, ladderByChamp, blindByChamp, ladderNotice, recommendMode, engineRanks, defaultOpenId, defaultCompareIds, baseTeamWinProb }: { testid: string; title: string; recs: OverlayRec[]; champ: (id: string) => Champion | undefined; personal: boolean; hint: string; cfg: OverlaySettings; profile: PlayerProfile; isBan?: boolean; collapsed: boolean; onToggle: () => void; emptyText?: string; role?: Role | null; ladderByChamp?: ReadonlyMap<string, LadderRoleInfo>; blindByChamp?: ReadonlyMap<string, BlindPickSafety | null>; ladderNotice?: LadderNotice; recommendMode?: RecommendMode; engineRanks?: ReadonlyMap<string, number>; defaultOpenId?: string; defaultCompareIds?: string[]; baseTeamWinProb?: number | null }) {
  const { t } = useTranslation();
  const [open, setOpen] = useState<string | null>(defaultOpenId ?? null);
  const [compareIds, setCompareIds] = useState<string[]>(() => (defaultCompareIds ?? []).slice(0, 3));
  const toggleCompare = useCallback((id: string) => {
    setCompareIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : prev.length >= 3 ? [...prev.slice(1), id] : [...prev, id]));
  }, []);
  const top = useMemo(() => recs.reduce((m, r) => Math.max(m, r.overallScore ?? r.baseScore), 0), [recs]);
  const showModeMeta = !isBan && !!recommendMode && recommendMode !== 'engine';
  const isEvidenceMode = !isBan && recommendMode === 'evidence';
  const compareItems = useMemo(
    () => (isBan ? [] : compareIds.map((id) => recs.find((r) => r.championId === id)).filter((r): r is OverlayRec => !!r)),
    [isBan, compareIds, recs],
  );
  const heading = (
    <div className="mb-3 flex flex-wrap items-center justify-between gap-x-2 gap-y-1">
      <button type="button" data-testid={`${testid}-toggle`} aria-expanded={!collapsed} onClick={onToggle} className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.12em] text-lo-silver hover:text-lo-beige"><span className="inline-block w-2">{collapsed ? '▸' : '▾'}</span>{title}<span className="rounded-full bg-white/10 px-1.5 text-[10px] font-medium text-lo-silver/80">({recs.length})</span></button>
      {!collapsed && (
        <div className="flex items-center gap-2 min-w-0">
          {!isBan && ladderNotice?.outdated && recs.length > 0 && (
            <span data-testid="overlay-ladder-outdated" className="text-[9px] text-amber-300 tabular-nums shrink-0" title={t('ovl.wr.outdatedTip', { ladder: ladderNotice.ladderPatch ?? '—', current: ladderNotice.currentPatch ?? '—' })}>
              ⚠ {t('ovl.wr.outdated', { ladder: ladderNotice.ladderPatch ?? '—', current: ladderNotice.currentPatch ?? '—' })}
            </span>
          )}
          {hint && <span className="text-[9px] text-amber-300/80">{hint}</span>}
        </div>
      )}
    </div>
  );
  if (collapsed) return <section data-testid={testid} className={`${CARD_CLASS} !py-3`}>{heading}</section>;
  let openDetail: ReactNode = null;
  return (
    <section data-testid={testid} className={CARD_CLASS}>
      {heading}
      {!isBan && compareItems.length >= 2 && (
        <div data-testid="overlay-compare-strip" className="mb-1.5 rounded border border-lo-gold/40 bg-black/35 p-1.5 text-[10px]">
          <div className="flex items-center justify-between gap-2 mb-1">
            <span className="text-[9px] uppercase tracking-wide text-lo-gold font-semibold">{t('ovl.compare.title', { n: compareItems.length })}</span>
            <button type="button" data-testid="overlay-compare-clear" onClick={() => setCompareIds([])} className="text-[9px] text-lo-silver hover:text-lo-gold underline">{t('ovl.compare.clear')}</button>
          </div>
          <div className="grid gap-1" style={{ gridTemplateColumns: `auto repeat(${compareItems.length}, minmax(0, 1fr))` }}>
            <span />
            {compareItems.map((item) => {
              const ci = champ(item.championId);
              return (
                <div key={item.championId} className="flex items-center gap-1 min-w-0 font-bold text-lo-beige">
                  <ChampIcon champ={ci} size={18} />
                  <span className="truncate">{ci?.name ?? item.championId}</span>
                </div>
              );
            })}
            <span className="text-lo-silver/70">{t('ovl.compare.wr')}</span>
            {compareItems.map((item) => {
              const lri = role ? (ladderByChamp ? ladderByChamp.get(item.championId) ?? null : ladderRole(item.championId, role)) : null;
              return <span key={item.championId} className="tabular-nums">{lri ? `${(lri.winRate * 100).toFixed(1)}%` : '–'}</span>;
            })}
            <span className="text-lo-silver/70">{t('ovl.compare.lane')}</span>
            {compareItems.map((item) => {
              const v = item.evidence?.lanePts;
              return <span key={item.championId} className={`tabular-nums ${typeof v === 'number' ? tonePts(v) : toneAbs(absScore(item.laneScore, item.deltaLane))}`}>{typeof v === 'number' ? fmtPts(v) : (absScore(item.laneScore, item.deltaLane) ?? '–')}</span>;
            })}
            <span className="text-lo-silver/70">{t('ovl.compare.cross')}</span>
            {compareItems.map((item) => {
              const v = item.evidence ? item.evidence.crossPts + item.evidence.synergyPts : null;
              return <span key={item.championId} className={`tabular-nums ${typeof v === 'number' ? tonePts(v) : 'text-lo-silver'}`}>{typeof v === 'number' ? fmtPts(v) : '–'}</span>;
            })}
            <span className="text-lo-silver/70">{t('ovl.compare.blind')}</span>
            {compareItems.map((item) => {
              const bsi = blindByChamp?.get(item.championId) ?? null;
              return <span key={item.championId} className="tabular-nums truncate">{bsi ? `${bsi.score}/100` : '–'}</span>;
            })}
            <span className="text-lo-silver/70">{t('ovl.compare.you')}</span>
            {compareItems.map((item) => (
              <span key={item.championId} className={`tabular-nums ${tonePts(item.personal.bonus)}`}>{fmtPts(item.personal.bonus)}</span>
            ))}
          </div>
        </div>
      )}
      <ol className="grid gap-3" style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(136px, 1fr))' }} data-testid={testid === 'overlay-picks' ? 'overlay-recs' : undefined}>
        {recs.length === 0 && <li className="text-lo-silver text-[11px]">{emptyText ?? t('overlay.rec.loading')}</li>}
        {recs.map((r, i) => {
          const c = champ(r.championId);
          const pc = profile.champions[r.championId];
          const score = Math.round(r.overallScore ?? r.baseScore);
          const isOpen = open === r.championId;
          const lr = !isBan && role ? (ladderByChamp ? ladderByChamp.get(r.championId) ?? null : ladderRole(r.championId, role)) : null;
          const isScarce = !!lr && lr.games < LADDER_SCARCE_GAMES;
          const wrTip = lr
            ? (isScarce
                ? t('ovl.wr.scarceTip', { n: Math.round(lr.games) })
                : t('ovl.wr.tip', { n: Math.round(lr.games) })) +
              (ladderNotice?.outdated
                ? ` · ${t('ovl.wr.outdatedTip', { ladder: ladderNotice.ladderPatch ?? '—', current: ladderNotice.currentPatch ?? '—' })}`
                : '')
            : '';
          const engRank = showModeMeta ? engineRanks?.get(r.championId) : undefined;
          const rankDelta = showModeMeta ? engineRankDelta(i + 1, engRank) : 0;
          const showShift = showModeMeta && Math.abs(rankDelta) >= 3 && typeof engRank === 'number';
          const line = isBan
            ? (r.resolvedNeeds?.[0] ? `+ ${r.resolvedNeeds[0]}` : r.reasoning)
            : resolveVisibleRecReason(
                {
                  displayRank: i + 1,
                  rankDelta,
                  showModeMeta,
                  causalReasons: r.causalReasons,
                  resolvedNeeds: r.resolvedNeeds,
                  reasoning: r.reasoning,
                  ladder: lr ? { winRate: lr.winRate, games: Math.round(lr.games) } : null,
                },
                (key, params) => t(key as TranslationKey, params),
              ).text;
          const bs = !isBan ? blindByChamp?.get(r.championId) ?? null : null;
          const worstLabel = bs?.worstCounter ? `${champ(bs.worstCounter.enemyId)?.name ?? bs.worstCounter.enemyId} ${(bs.worstCounter.winRate * 100).toFixed(1)}%` : '–';
          const comfortWarn = !isBan && personal
            ? evaluateComfortCounterWarning({
                comfort: r.personal.comfort,
                evidenceLanePts: r.evidence?.lanePts ?? null,
                laneScore: r.laneScore ?? null,
                deltaLane: r.deltaLane ?? null,
                blindSafety: bs,
              })
            : null;
          const laneWarnValue = comfortWarn
            ? (comfortWarn.lanePts !== null ? `${fmtPts(comfortWarn.lanePts)} pp` : comfortWarn.laneScore !== null ? `${Math.round(comfortWarn.laneScore)}/100` : comfortWarn.deltaLane !== null ? sgn(comfortWarn.deltaLane) : '–')
            : '';
          const comfortWarnText = comfortWarn
            ? comfortWarn.reason === 'both'
              ? t('ovl.comfort.warn.both', { v: laneWarnValue, score: comfortWarn.blindScore ?? '–', worst: worstLabel })
              : comfortWarn.reason === 'blind'
                ? t('ovl.comfort.warn.blind', { score: comfortWarn.blindScore ?? '–', worst: worstLabel })
                : t('ovl.comfort.warn.lane', { v: laneWarnValue })
            : '';
          const comfortChipKey = comfortWarn?.reason === 'both'
            ? 'ovl.comfort.warn.chipBoth'
            : comfortWarn?.reason === 'blind'
              ? 'ovl.comfort.warn.chipBlind'
              : 'ovl.comfort.warn.chip';
          const ev = !isBan ? r.evidence : undefined;
          const laneV = absScore(r.laneScore, r.deltaLane);
          const compV = absScore(r.compScore, r.deltaComp);
          const chips = (
            <>
              {personal && pc && pc.level > 0 && <Chip tone="brand" title={`${pc.points.toLocaleString()} pts`}>M{pc.level}</Chip>}
              {personal && r.personal.comfort !== 'NONE' && <Chip tone="info">{t(`overlay.comfort.${r.personal.comfort}` as TranslationKey)}</Chip>}
              {bs && <Chip testid="overlay-blind-chip" tone={bs.tier === 'SAFE' ? 'good' : bs.tier === 'RISKY' ? 'bad' : 'neutral'} title={t('ovl.blind.tip', { score: bs.score, wr: (bs.expectedWr * 100).toFixed(1), n: bs.matchupsUsed, worst: worstLabel })}>{t((bs.tier === 'SAFE' ? 'ovl.blind.safe' : bs.tier === 'RISKY' ? 'ovl.blind.risky' : 'ovl.blind.neutral') as TranslationKey)}</Chip>}
              {comfortWarn && <Chip testid="overlay-comfort-warning" tone="warn" title={comfortWarnText}>{t(comfortChipKey as TranslationKey)}</Chip>}
            </>
          );
          const sub = lr ? (
            <>
              <span data-testid="overlay-role-wr" className={lr.winRate >= 0.5 ? 'text-emerald-300' : 'text-rose-300'} title={wrTip}>{t('ovl.wr.chip', { wr: (lr.winRate * 100).toFixed(1) })}</span>
              <span data-testid="overlay-role-n" className={isScarce ? 'text-amber-300' : ''} title={wrTip}> · {t('ovl.wr.sample', { n: fmtSample(lr.games) })}</span>
              {isScarce && <span data-testid="overlay-role-scarce" className="text-amber-300" title={t('ovl.wr.scarceTip', { n: Math.round(lr.games) })}> ⚠ {t('ovl.wr.scarce')}</span>}
            </>
          ) : undefined;
          if (isOpen) openDetail = (
            <div key={`d-${r.championId}`} className="mt-3 rounded-2xl border border-lo-gold/30 bg-black/25 p-4">
              <div className="mb-3 flex items-center gap-3">
                <Portrait champ={c} size={40} />
                <div className="min-w-0">
                  <div className="truncate text-[14px] font-semibold text-lo-beige">{c?.name ?? r.championId}</div>
                  {cfg.showReasons && <div className="text-[12px] leading-snug text-lo-silver">{line}</div>}
                </div>
              </div>
              <div data-testid="overlay-rec-detail" className="space-y-2 text-[12px] leading-relaxed text-lo-silver">
                  {comfortWarn && (
                    <div data-testid="overlay-comfort-warning-detail" className="rounded border border-amber-400/30 bg-amber-500/10 px-1.5 py-1 text-amber-200 leading-snug">
                      {comfortWarnText}
                    </div>
                  )}
                  {ev && (
                    <div data-testid="overlay-evidence-breakdown" className="rounded border border-white/10 bg-black/25 p-1.5 space-y-1">
                      <div className="text-[9px] uppercase tracking-wide text-lo-gold/90 font-semibold">{t('modals.decision.evBreakdown.title')}</div>
                      <div className="grid grid-cols-6 gap-1 text-center tabular-nums">
                        {([
                          ['modals.decision.evBreakdown.role', ev.rolePts],
                          ['modals.decision.evBreakdown.lane', ev.lanePts],
                          ['modals.decision.evBreakdown.synergy', ev.synergyPts],
                          ['modals.decision.evBreakdown.cross', ev.crossPts],
                          ['modals.decision.evBreakdown.blind', ev.blindPts],
                          ['modals.decision.evBreakdown.total', ev.totalEvidencePts],
                        ] as const).map(([labelKey, val], idx) => (
                          <div key={labelKey} className={`rounded px-0.5 py-0.5 ${idx === 5 ? 'bg-white/10 font-bold' : 'bg-white/5'}`}>
                            <div className="text-[8px] text-lo-silver/70 truncate">{t(labelKey as TranslationKey)}</div>
                            <div className={tonePts(val)}>{fmtPts(val)}</div>
                          </div>
                        ))}
                      </div>
                      {(() => {
                        const d = computePickWinProbDelta({ baseTeamWinProb, candidateEvidencePts: ev.totalEvidencePts });
                        return d ? (
                          <div data-testid="overlay-winprob-delta" className={`text-[9px] tabular-nums font-medium ${tonePts(d.deltaPp)}`}>
                            {t('ovl.ev.deltaP', { v: fmtPts(d.deltaPp) })}
                          </div>
                        ) : null;
                      })()}
                      <div className="text-[9px] text-lo-silver/70 tabular-nums">{t('ovl.ev.sample', { g: ev.roleGames, p: ev.pairCount })}</div>
                    </div>
                  )}
                  {bs && (
                    <div data-testid="overlay-blind-detail" className="rounded border border-white/10 bg-black/20 px-1.5 py-1 space-y-0.5 tabular-nums">
                      <div className={bs.tier === 'SAFE' ? 'text-emerald-300 font-medium' : bs.tier === 'RISKY' ? 'text-rose-300 font-medium' : 'text-lo-silver font-medium'}>
                        {t('ovl.blind.detail', { score: bs.score, wr: (bs.expectedWr * 100).toFixed(1), n: bs.matchupsUsed })}
                      </div>
                      <div className="text-[9px] text-lo-silver/80">
                        {bs.worstCounter
                          ? t('ovl.blind.worst', { name: champ(bs.worstCounter.enemyId)?.name ?? bs.worstCounter.enemyId, wr: (bs.worstCounter.winRate * 100).toFixed(1), n: Math.round(bs.worstCounter.games) })
                          : t('ovl.blind.noWorst')}
                      </div>
                    </div>
                  )}
                  {!isBan && r.causalReasons && r.causalReasons.length > 0 && (
                    <ul data-testid="overlay-causal-reasons" className="space-y-0.5 pb-1 border-b border-white/5">
                      {r.causalReasons.map((cr) => (
                        <li key={cr.id} className={cr.direction === 'POSITIVE' ? 'text-emerald-300' : 'text-red-300'}>
                          {cr.label}
                        </li>
                      ))}
                    </ul>
                  )}
                  <p className="text-lo-beige leading-snug">{r.reasoning}</p>
                  {r.resolvedNeeds && r.resolvedNeeds.length > 0 && <p><b className="text-emerald-300">{t('ovl.det.covers')}</b> {r.resolvedNeeds.join(' · ')}</p>}
                  {r.unresolvedWeaknesses && r.unresolvedWeaknesses.length > 0 && <p><b className="text-amber-300">{t('ovl.det.lacks')}</b> {r.unresolvedWeaknesses.join(' · ')}</p>}
                  {r.enemyResponseRisk && <p><b className="text-red-300">{t('ovl.det.risk')}</b> {r.enemyResponseRisk}</p>}
                  {r.marginalTradeOff && <p><b className="text-lo-gold">{t('ovl.det.tradeoff')}</b> {r.marginalTradeOff}</p>}
                  {personal && r.personal.note && <p><b className="text-sky-300">{t('ovl.det.you')}</b> {r.personal.note}{r.personal.bonus ? ` (${sgn(r.personal.bonus)})` : ''}</p>}
                  {showModeMeta && recs.length >= 2 && (
                    <button
                      type="button"
                      data-testid="overlay-compare-toggle"
                      aria-pressed={compareIds.includes(r.championId)}
                      onClick={() => toggleCompare(r.championId)}
                      className={`px-1.5 py-0.5 rounded border text-[9px] ${compareIds.includes(r.championId) ? 'border-lo-gold text-lo-gold bg-lo-gold/10' : 'border-white/15 text-lo-silver hover:text-lo-gold'}`}
                    >
                      {t('ovl.compare.toggle')}
                    </button>
                  )}
              </div>
            </div>
          );
          return (
            <PickTile
              key={r.championId}
              rank={i + 1}
              champ={c}
              fallbackName={r.championId}
              total={score}
              lane={isBan ? null : laneV}
              comp={isBan ? null : compV}
              best={i === 0}
              ban={isBan}
              selected={isOpen}
              expanded={isOpen}
              top={top}
              showScores={cfg.showScores}
              subline={isBan ? (r.resolvedNeeds?.[0] ? `+ ${r.resolvedNeeds[0]}` : undefined) : sub}
              chips={chips}
              title={typeof r.deltaLane === 'number' ? `${t('ovl.tip.lane')} (${sgn(r.deltaLane)})` : undefined}
              testids={{ tile: 'overlay-rec', toggle: 'overlay-rec-toggle' }}
              onClick={() => setOpen(isOpen ? null : r.championId)}
            />
          );
        })}
      </ol>
      {openDetail}
    </section>
  );
});

function Slider({ label, value, min, max, step = 1, fmt, onChange, id }: { label: string; value: number; min: number; max: number; step?: number; fmt?: (v: number) => string; onChange: (v: number) => void; id: string }) {
  return (
    <label className="block text-[11px]"><div className="flex justify-between"><span>{label}</span><span className="text-lo-gold tabular-nums">{fmt ? fmt(value) : value}</span></div>
      <input data-testid={id} type="range" className="w-full accent-amber-400 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-lo-gold" min={min} max={max} step={step} value={value} onChange={(e) => onChange(Number(e.target.value))} /></label>
  );
}

function SettingsPanel({ cfg, set, profile, update, getDiagnostic }: { cfg: OverlaySettings; set: (p: Partial<OverlaySettings>) => void; profile: PlayerProfile; update: UpdateApi; getDiagnostic: () => Promise<DiagnosticInput> }) {
  const { t } = useTranslation();
  const [diagMsg, setDiagMsg] = useState<string | null>(null);
  const [shortcuts, setShortcuts] = useState<ShortcutBridgeState | null>(null);
  const bridge = getDesktopBridge();
  useEffect(() => {
    let alive = true;
    bridge?.getShortcuts?.().then((s) => { if (alive && s) setShortcuts(s); }).catch(() => {});
    return () => { alive = false; };
  }, [bridge]);
  const copyDiagnostic = async () => {
    try { await navigator.clipboard.writeText(buildDiagnosticReport(await getDiagnostic())); setDiagMsg(t('ovl.set.diag.ok')); }
    catch { setDiagMsg(t('ovl.set.diag.err')); }
  };
  const hasProfile = profile.hasData;
  const prev = masteryPreview(profile, cfg.masteryWeight);
  const sign = (n: number) => (n > 0 ? `+${n}` : `${n}`);
  const PRESETS: [string, number][] = [['off', 0], ['low', 0.5], ['normal', 1], ['high', 1.5], ['max', 2]];
  return (
    <div data-testid="overlay-settings" className="rounded border border-lo-gold/30 bg-white/5 p-2 space-y-2">
      <label className="flex items-start gap-1.5 text-[11px]"><input data-testid="set-v2" type="checkbox" checked={cfg.recommendArchitecture === 'v2'} onChange={(e) => set({ recommendArchitecture: e.target.checked ? 'v2' : 'legacy' })} className="mt-0.5 accent-amber-400" /><span>{t('ovl.set.v2')}<span className="block text-[10px] text-lo-silver/80">{t('ovl.set.v2.note')}</span></span></label>
      <label className="flex items-center gap-1.5 text-[11px]"><input data-testid="set-shadow" type="checkbox" checked={cfg.shadowMode} onChange={(e) => set({ shadowMode: e.target.checked })} className="accent-amber-400" /><span>{t('ovl.set.shadow')}</span></label>
      {cfg.shadowMode && (
        <div className="flex items-center gap-2">
          <button type="button" data-testid="set-shadow-copy" onClick={async () => { try { await navigator.clipboard.writeText(shadowLogAsJson()); setDiagMsg(t('ovl.set.shadow.ok')); } catch { setDiagMsg(t('ovl.set.shadow.err')); } }} className="rounded border border-white/15 px-1.5 py-0.5 text-[10px] text-lo-silver hover:text-white focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-lo-gold">{t('ovl.set.shadow.copy')}</button>
        </div>
      )}
      {cfg.recommendArchitecture === 'v2' ? (
        <div data-testid="set-mastery-v2-note" className="text-[10px] text-lo-silver/80">{t('ovl.set.v2.masteryNote')}</div>
      ) : (<>
      <Slider id="set-mastery" label={t('ovl.set.mastery')} value={cfg.masteryWeight} min={0} max={2} step={0.25} fmt={(v) => (v === 0 ? t('ovl.set.masteryOff') : `×${v}`)} onChange={(v) => set({ masteryWeight: v })} />
      <div className="flex gap-1" role="group" aria-label={t('ovl.set.mastery')}>
        {PRESETS.map(([k, v]) => (
          <button key={k} type="button" data-testid={`set-mastery-${k}`} aria-pressed={cfg.masteryWeight === v} onClick={() => set({ masteryWeight: v })}
            className={`flex-1 px-1 py-0.5 rounded border text-[10px] focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-lo-gold ${cfg.masteryWeight === v ? 'border-lo-gold text-lo-gold bg-lo-gold/10' : 'border-white/15 text-lo-silver hover:text-white'}`}>{t(`ovl.set.mastery.${k}` as TranslationKey)}</button>
        ))}
      </div>
      <div data-testid="set-mastery-preview" className="text-[10px] text-lo-silver/80 -mt-1">
        {hasProfile && prev.best
          ? (cfg.masteryWeight === 0 ? t('ovl.set.masteryOffNote') : t('ovl.set.masteryPreview', { best: sign(prev.best.bonus), none: sign(prev.unknown) }))
          : t('ovl.set.masteryNoData')}
      </div>
      </>)}
      <UpdateSettingsRow api={update} />
      {shortcuts && shortcuts.failed.length > 0 && (
        <div data-testid="set-shortcuts-warning" role="status" className="rounded border border-amber-400/30 bg-amber-500/10 p-1.5 space-y-1 text-[10px] text-amber-200">
          <div className="font-semibold">{t('ovl.set.shortcut.title')}</div>
          {shortcuts.failed.map((f) => (
            <div key={f.id} className="flex items-center justify-between gap-2">
              <span className="truncate">{t(f.id === 'toggle' ? 'ovl.set.shortcut.toggleLabel' : 'ovl.set.shortcut.clickLabel')} · {t('ovl.set.shortcut.conflict', { combo: f.accelerator })}</span>
              <select
                data-testid={`set-shortcut-select-${f.id}`}
                value={shortcuts.wanted[f.id]}
                onChange={(e) => {
                  const next = e.target.value;
                  bridge?.setShortcut?.(f.id, next).then((s) => { if (s) setShortcuts(s); }).catch(() => {});
                }}
                className="bg-black/60 border border-amber-300/30 rounded px-1 text-[10px] text-amber-100 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-lo-gold"
                aria-label={t('ovl.set.shortcut.change')}
              >
                {(shortcuts.alternatives[f.id] ?? [f.accelerator]).map((alt) => (
                  <option key={alt} value={alt}>{alt}</option>
                ))}
              </select>
            </div>
          ))}
        </div>
      )}
      <div className="flex flex-col items-start gap-1">
        <button type="button" data-testid="set-diagnostic" onClick={() => void copyDiagnostic()} className="text-[10px] text-lo-silver hover:text-lo-gold underline text-left focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-lo-gold rounded">{t('ovl.set.diag')}</button>
        {diagMsg && <div role="status" data-testid="set-diagnostic-msg" className="text-[10px] text-lo-silver/85">{diagMsg}</div>}
        <button type="button" data-testid="set-reset" onClick={() => set({ ...DEFAULT_OVERLAY_SETTINGS })} className="text-[10px] text-lo-silver hover:text-lo-gold underline focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-lo-gold rounded">{t('ovl.set.reset')}</button>
      </div>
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
  const demoVs = demo && demoParams.get('vs') === '1';
  const demoIdle = demo && demoParams.get('idle') === '1'; // sin cliente ni draft: muestra la tarjeta de bienvenida
  const { champs: champions, failed: champsFailed, retry: retryChamps } = useChampions();
  const wide = useWideLayout();
  const [session, setSession] = useState<LcuSession | null>(demo && !demoPost && !demoIdle ? (demoBuild ? DEMO_SESSION_DONE : DEMO_SESSION) : null);
  const [status, setStatus] = useState<CompanionConnectionStatus>(demo && !demoPost && !demoIdle ? 'CHAMP_SELECT' : 'CLIENT_CLOSED');
  const [profileRaw, setProfileRaw] = useState<LcuProfileRaw | null>(demo && !demoIdle ? DEMO_PROFILE_RAW : null);
  const [game, setGame] = useState<LiveGame | null>(demoScout ? (demoParams.get('full') === '1' ? DEMO_LIVE_GAME_FULL : DEMO_LIVE_GAME) : null);
  const [postGame, setPostGame] = useState<PostGameMatchInput | null>(demoPost ? DEMO_POST_GAME : null);
  const [lastSavedPostGame, setLastSavedPostGame] = useState<PostGameMatchInput | null>(demoPost ? DEMO_POST_GAME : null);
  const [recentAnalyses, setRecentAnalyses] = useState<Array<Omit<PostGameAnalysis, 'recurringPatterns'>>>([]);
  const [live, setLive] = useState<LiveClientData | null>(demoLive ? DEMO_LIVE_CLIENT : null);
  const [historyVersion, setHistoryVersion] = useState(0);
  useRosterHistorySync(!demo, () => setHistoryVersion((v) => v + 1));
  const [clickThrough, setClickThrough] = useState(false);
  const [cfg, setCfg] = useState<OverlaySettings>(() => {
    const base = loadOverlaySettings();
    if (!demo) return base;
    // Solo en la demo web (sin app de escritorio): permite abrir v2 / sombra por URL sin persistir nada.
    return {
      ...base,
      recommendArchitecture: demoParams.get('rec') === 'v2' ? 'v2' : demoParams.get('rec') === 'legacy' ? 'legacy' : base.recommendArchitecture,
      recommendView: demoParams.get('view') === 'personalized' ? 'personalized' : demoParams.get('view') === 'competitive' ? 'competitive' : base.recommendView,
      shadowMode: demoParams.get('shadow') === '1' ? true : base.shadowMode,
    };
  });
  const effectiveCfg = cfg;
  const [showSettings, setShowSettings] = useState(false);
  const setSettings = useCallback((p: Partial<OverlaySettings>) => setCfg((prev) => { const n = { ...prev, ...p }; saveOverlaySettings(n); return n; }), []);
  const receivedAt = useRef(Date.now());
  const ladderMeta = useMemo(() => ladderSummary(), []);
  const [relReady, setRelReady] = useState(false);
  const [tlReady, setTlReady] = useState(false);
  useEffect(() => {
    let alive = true;
    loadLadderRelations().then(() => { if (alive) setRelReady(true); }).catch(() => {});
    loadLadderTimeline().then(() => { if (alive) setTlReady(true); }).catch(() => {});
    return () => { alive = false; };
  }, []);
  const [gamePatch, setGamePatch] = useState<string | null>(null);
  useEffect(() => {
    let alive = true;
    getLatestVersion().then((v) => { if (alive) setGamePatch(ddragonToSeasonPatch(v)); }).catch(() => {});
    return () => { alive = false; };
  }, []);
  const ladderNotice = useMemo<LadderNotice>(() => ({
    outdated: ladderPatchBehind(ladderMeta?.newestPatch ?? null, gamePatch),
    ladderPatch: ladderMeta?.newestPatch ?? null,
    currentPatch: gamePatch,
  }), [ladderMeta?.newestPatch, gamePatch]);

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

  const keyMap = useMemo(() => {
    const m = new Map<number, string>();
    for (const c of champions) if (c.key && /^\d+$/.test(c.key)) m.set(Number(c.key), c.id);
    return m;
  }, [champions]);

  const baseProfile = useMemo(() => (profileRaw ? buildPlayerProfile(profileRaw, keyMap) : EMPTY_PROFILE), [profileRaw, keyMap]);
  // Partidas del cliente → historial local (solo con la app de escritorio); y el historial propio vuelve al perfil.
  const profilePuuid = profileRaw?.puuid ?? null;
  useEffect(() => {
    if (demo || baseProfile.recent.length === 0) return;
    try {
      const incoming = baseProfile.recent
        .map(entryFromRecentGame)
        .filter((e): e is NonNullable<typeof e> => !!e)
        .map((e) => (profilePuuid ? { ...e, puuid: profilePuuid } : e));
      if (incoming.length === 0) return;
      const beforeSig = historySignature(loadHistory());
      const merged = recordEntries(incoming);
      if (historySignature(merged) !== beforeSig) setHistoryVersion((v) => v + 1);
    } catch { /* sin almacenamiento */ }
  }, [baseProfile, demo, profilePuuid]);
  const profile = useMemo(() => (demo ? baseProfile : augmentProfileWithHistory(baseProfile, historyToRecentGames(loadHistory()))), [baseProfile, demo, historyVersion]);
  const [streakDismissed, setStreakDismissed] = useState<number | null>(null);
  const streakDemo = demoParams.get('streakdemo') === '1';
  const streak = useMemo<SessionStats>(() => (streakDemo
    ? { games: 5, wins: 2, losses: 3, lossStreak: 3, hours: 2.4, lastGameAt: 1 } : sessionStats(profile.recent)), [profile, streakDemo]);
  const lcuState: CompanionState | null = useMemo(() => (session ? mapLcuSession(session, keyMap) : null), [session, keyMap]);
  // Sin posición asignada por el cliente (normal/blind, Swiftplay, roles sin confirmar) no había recomendaciones. Respaldo: rol elegido a mano o, si no,
  // el rol habitual del campeón que el usuario tiene en hover/bloqueado.
  const [manualRole, setManualRole] = useState<Role | null>(null);
  const state: CompanionState | null = useMemo(() => {
    if (!lcuState || lcuState.myRole) return lcuState;
    const mine = lcuState.allies.find((a) => a.isMe);
    const cid = mine?.championId ?? lcuState.myHoverChampionId ?? mine?.intentChampionId ?? null;
    const inferred = cid ? (getChampionRoleProfile(cid).plausibleRoles[0] ?? null) : null;
    const role = manualRole ?? inferred;
    return role ? { ...lcuState, myRole: role, roleSource: manualRole ? 'manual' : 'inferred' } : lcuState;
  }, [lcuState, manualRole]);
  const byId = useMemo(() => new Map(champions.map((c) => [c.id.toLowerCase(), c])), [champions]);
  const champ = useCallback((id: string | null | undefined) => (id ? byId.get(id.toLowerCase()) : undefined), [byId]);

  const draftKey = useMemo(() => companionDraftCacheKey(state), [state]);
  const stateRef = useRef<CompanionState | null>(state);
  stateRef.current = state;
  const bansOpen = !!state && (state.myTurn === 'BAN' || state.draft.blueBans.length + state.draft.redBans.length < 10) && state.phase !== 'FINALIZATION';

  // Caché de picks por (draftKey, nivel de pool): cambiar hybrid <-> winrate o un poll sin cambios dispara 0 llamadas extra al motor.
  const champsRef = useRef<Champion[]>([]);
  const modePickCacheRef = useRef<ReturnType<typeof createModePickCache<BuilderRecommendation>> | null>(null);
  if (!modePickCacheRef.current) {
    modePickCacheRef.current = createModePickCache<BuilderRecommendation>((_dk, mode) => {
      const st = stateRef.current;
      const list = champsRef.current;
      if (!st?.myRole || list.length === 0) return { recs: [], failed: false };
      try {
        return {
          recs: getBuilderRecommendationsDeterministic(st.draft, st.myRole, list, undefined, st.mySide, modeEngineOptions(mode)).recommendations,
          failed: false,
        };
      } catch {
        return { recs: [], failed: true };
      }
    });
  }
  if (champsRef.current !== champions) {
    champsRef.current = champions;
    modePickCacheRef.current.clear();
  }
  const basePickResult = useMemo<{ recs: Array<BuilderRecommendation & { evidence?: EvidenceScoreBreakdown }>; engineRanks: ReadonlyMap<string, number>; blindMap: ReadonlyMap<string, BlindPickSafety | null>; failed: boolean }>(() => {
    const st = stateRef.current;
    if (!st?.myRole || champions.length === 0) return { recs: [], engineRanks: new Map(), blindMap: new Map(), failed: false };
    const cached = modePickCacheRef.current!.get(draftKey, cfg.recommendMode);
    if (cached.failed) return { recs: [], engineRanks: new Map(), blindMap: new Map(), failed: true };
    if (cfg.recommendMode === 'evidence') {
      const alliesCtx = st.allies
        .filter((a) => !a.isMe && (a.championId || a.intentChampionId) && a.role)
        .map((a) => ({ championId: (a.championId ?? a.intentChampionId) as string, role: a.role as Role }));
      const enemiesCtx = st.enemyPickedIds.filter(Boolean).map((id) => {
        const inf = st.inferredEnemyRoles?.find((x) => x.championId === id);
        return { championId: id, role: null, posteriors: inf?.posteriors };
      });
      const evCtx = createSharedEvidenceContext({
        relReady,
        useLanePrior: tlReady,
        btArtifact: getBtArtifact(),
      });
      const ordered = reorderByEvidence(
        cached.engineRecs,
        st.myRole,
        1.0,
        { allies: alliesCtx, enemies: enemiesCtx, enemyPickCount: st.enemyPickCount },
        evCtx.lookup,
      );
      return { recs: ordered, engineRanks: cached.engineRanks, blindMap: evCtx.blindMap, failed: false };
    }
    const ordered = reorderByRoleWinrate(cached.engineRecs, st.myRole, modeAlpha(cfg.recommendMode), undefined, DEFAULT_EDGE_SHRINK_K);
    return { recs: ordered, engineRanks: cached.engineRanks, blindMap: new Map(), failed: false };
  }, [draftKey, champions, cfg.recommendMode, relReady, tlReady]);

  const legacyPersonalized: OverlayRec[] = useMemo(() => {
    if (basePickResult.recs.length === 0) return [];
    const isEvidence = cfg.recommendMode === 'evidence';
    const myRole = stateRef.current?.myRole ?? null;
    return profile.hasData
      ? personalizeRecommendations(basePickResult.recs, profile, cfg.masteryWeight, {
          preserveModeOrder: isEvidence, // fuera del modo experimental 'evidence' se conserva el comportamiento medido/previo (la maestría reordena)
          useResidualBonus: isEvidence,
          maxPersonalBonus: isEvidence ? 2.0 : undefined,
          role: isEvidence ? myRole : null,
          baselineWrOf: isEvidence ? (id, r) => ladderRole(id, r)?.winRate ?? null : undefined,
        })
      : basePickResult.recs.map((r) => ({
          ...r,
          baseScore: typeof r.overallScore === 'number' ? r.overallScore : 50,
          personal: { comfort: 'NONE' as ComfortLevel, bonus: 0, note: '' },
        }));
  }, [basePickResult, profile, cfg.masteryWeight, cfg.recommendMode]);

  const pickRecs: OverlayRec[] = useMemo(() => {
    if (legacyPersonalized.length === 0) return [];
    let out: OverlayRec[] = legacyPersonalized;
    if (cfg.hideUnknown && profile.hasData) { const known = out.filter((r) => r.personal.comfort !== 'NONE'); if (known.length >= 3) out = known; }
    const role = stateRef.current?.myRole;
    if (cfg.sort === 'lane') {
      out = [...out].sort((a, b) => {
        if (cfg.recommendMode !== 'engine' && role) {
          const al = a.evidence?.lanePts ?? (tlReady ? estimateLaneSignal10(a.championId, role).score : (a.deltaLane ?? -99));
          const bl = b.evidence?.lanePts ?? (tlReady ? estimateLaneSignal10(b.championId, role).score : (b.deltaLane ?? -99));
          if (bl !== al) return bl - al;
        }
        return (b.deltaLane ?? -99) - (a.deltaLane ?? -99);
      });
    } else if (cfg.sort === 'comp') {
      out = [...out].sort((a, b) => {
        if (cfg.recommendMode !== 'engine') {
          const ac = (a.evidence?.synergyPts ?? 0) + (a.evidence?.crossPts ?? 0);
          const bc = (b.evidence?.synergyPts ?? 0) + (b.evidence?.crossPts ?? 0);
          if (bc !== ac) return bc - ac;
        }
        return (b.deltaComp ?? -99) - (a.deltaComp ?? -99);
      });
    }
    return out.slice(0, wide ? Math.max(cfg.picks, 15) : cfg.picks);
  }, [legacyPersonalized, profile.hasData, cfg.hideUnknown, cfg.sort, cfg.picks, cfg.recommendMode, wide, tlReady]);

  // ---- Arquitectura v2: ranking competitivo independiente del perfil + señales personales separadas ----
  const v2Estimator = useMemo(() => createViabilityShrinkageEstimator({ rows: ladderEvidenceRows() }), []);
  const v2Personalization = useMemo(() => createPersonalizationProvider(), []);
  const v2CacheRef = useRef(new Map<string, CompetitiveEstimate>());
  const v2Active = cfg.recommendArchitecture === 'v2';
  const v2Needed = v2Active || cfg.shadowMode;
  const v2Role = state?.myRole ?? null;
  const v2CandidateIds = useMemo(
    () => (v2Needed && state && champions.length > 0 ? availableCandidateIds(state.draft, champions.map((c) => c.id)) : []),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [v2Needed, draftKey, champions],
  );
  const v2Limit = wide ? Math.max(cfg.picks, 15) : cfg.picks;
  const v2Items: RankedItem[] = useMemo(() => (v2Active && v2Role && v2CandidateIds.length > 0
    ? rankRecommendations({ view: cfg.recommendView, role: v2Role, candidateIds: v2CandidateIds, evidence: ladderEvidenceSource, estimator: v2Estimator, personalization: v2Personalization, profile, limit: v2Limit, cache: v2CacheRef.current })
    : []), [v2Active, v2Role, v2CandidateIds, cfg.recommendView, v2Estimator, v2Personalization, profile, v2Limit]);
  const v2Search = useCallback((query: string): RankedItem[] => {
    if (!v2Role) return [];
    const q = query.toLowerCase();
    const ids = v2CandidateIds.filter((id) => id.toLowerCase().includes(q) || (champ(id)?.name ?? '').toLowerCase().includes(q)).slice(0, 6);
    if (ids.length === 0) return [];
    const byId = new Map(rankRecommendations({ view: cfg.recommendView, role: v2Role, candidateIds: v2CandidateIds, evidence: ladderEvidenceSource, estimator: v2Estimator, personalization: v2Personalization, profile, limit: 0, pinnedIds: ids, cache: v2CacheRef.current }).map((i) => [i.championId, i] as const));
    return ids.map((id) => byId.get(id)).filter((i): i is RankedItem => !!i).sort((a, b) => a.position - b.position);
  }, [v2Role, v2CandidateIds, cfg.recommendView, v2Estimator, v2Personalization, profile, champ]);
  const setRecommendView = useCallback((v: RecommendView) => setSettings({ recommendView: v }), [setSettings]);

  // Modo sombra: compara v2 con el heredado y lo registra en diagnóstico. No modifica nada visible.
  useEffect(() => {
    if (!cfg.shadowMode || !v2Role || v2CandidateIds.length === 0 || legacyPersonalized.length === 0) return;
    const common = { role: v2Role, candidateIds: v2CandidateIds, evidence: ladderEvidenceSource, estimator: v2Estimator, personalization: v2Personalization, view: 'competitive' as const, cache: v2CacheRef.current };
    const withProfile = rankRecommendations({ ...common, profile });
    const noProfile = rankRecommendations({ ...common, profile: null });
    const bonus = new Map(legacyPersonalized.map((r) => [r.championId, r.personal.bonus] as const));
    recordShadowReport(buildShadowReport({
      legacyVisible: legacyPersonalized.map((r) => r.championId),
      legacyNoProfile: basePickResult.recs.map((r) => r.championId),
      v2: withProfile, v2NoProfile: noProfile, legacyMasteryBonus: bonus,
    }));
    if (typeof window !== 'undefined') (window as unknown as { __dmShadow?: () => string }).__dmShadow = shadowLogAsJson;
  }, [cfg.shadowMode, v2Role, v2CandidateIds, legacyPersonalized, basePickResult.recs, profile, v2Estimator, v2Personalization]);

  const ladderByChamp = useMemo(() => {
    const role = state?.myRole;
    const m = new Map<string, LadderRoleInfo>();
    if (!role) return m;
    for (const r of pickRecs) m.set(r.championId, ladderRole(r.championId, role));
    return m;
  }, [pickRecs, state?.myRole]);
  const blindByChamp = useMemo(() => {
    const role = state?.myRole;
    const m = new Map<string, BlindPickSafety | null>();
    if (cfg.recommendMode !== 'evidence' || !role || !relReady || (state?.enemyPickCount ?? 0) > 2) return m;
    for (const r of pickRecs) {
      const k = `${r.championId}@${role}`;
      m.set(r.championId, basePickResult.blindMap.has(k) ? basePickResult.blindMap.get(k) ?? null : computeBlindPickSafety(r.championId, role));
    }
    return m;
  }, [pickRecs, basePickResult.blindMap, state?.myRole, state?.enemyPickCount, relReady, cfg.recommendMode]);
  const toggleCollapsePicks = useCallback(() => setCfg((prev) => { const n = { ...prev, collapsePicks: !prev.collapsePicks }; saveOverlaySettings(n); return n; }), []);
  const toggleCollapseBans = useCallback(() => setCfg((prev) => { const n = { ...prev, collapseBans: !prev.collapseBans }; saveOverlaySettings(n); return n; }), []);

  const banRecResult = useMemo<{ recs: PersonalizedRecommendation[]; failed: boolean }>(() => {
    const st = stateRef.current;
    if (!st || !bansOpen || champions.length === 0) return { recs: [], failed: false };
    try {
      const meSlot = st.allies.find((a) => a.isMe);
      const allyIntents = st.allies.map((a) => a.intentChampionId).filter((x): x is string => !!x);
      const excluded = new Set<string>([
        ...st.draft.blueBans,
        ...st.draft.redBans,
        ...st.draft.bluePicks.map((p) => p.championId).filter((x): x is string => !!x),
        ...st.draft.redPicks.map((p) => p.championId).filter((x): x is string => !!x),
        ...allyIntents,
      ]);
      const allyTargets = st.allies
        .filter((a) => !a.isMe && (a.championId || a.intentChampionId))
        .map((a) => ({ championId: (a.championId ?? a.intentChampionId) as string, role: a.role }));
      // Bans por impacto: experimental, solo en modo 'evidence' (sin medición fuera de muestra todavía).
      const artifact = getBtArtifact();
      const impact = cfg.recommendMode !== 'evidence' ? [] : rankImpactBans({
        championIds: champions.map((c) => c.id),
        excludedIds: excluded,
        myChampionId: meSlot?.championId ?? meSlot?.intentChampionId ?? null,
        myRole: st.myRole,
        allies: allyTargets,
        inferredEnemyRoles: st.inferredEnemyRoles,
        btBetaOf: artifact ? (id, r) => btBetaOf(id, r, artifact) : undefined,
        limit: cfg.bans,
      });
      if (impact.length >= Math.min(3, cfg.bans)) {
        return {
          recs: impact.map((b) => ({
            championId: b.championId,
            championName: champ(b.championId)?.name ?? b.championId,
            role: 'BAN',
            overallScore: b.score,
            baseScore: b.score,
            reasoning: b.reason === 'counter' && b.counterThreatPts !== null
              ? t('ovl.ban.impactCounter', { diff: b.counterThreatPts.toFixed(1), pr: b.pickRate.toFixed(1), role: roleLabel(b.topRole, t, 'upper') })
              : b.reason === 'team_counter'
                ? t('ovl.ban.impactTeamCounter', { pr: b.pickRate.toFixed(1), role: roleLabel(b.topRole, t, 'upper') })
                : t('ovl.ban.impactMeta', { pr: b.pickRate.toFixed(1), wr: (b.winRate * 100).toFixed(1), role: roleLabel(b.topRole, t, 'upper') }),
            personal: { comfort: 'KNOWN' as ComfortLevel, bonus: 0, note: '' },
          } as PersonalizedRecommendation)),
          failed: false,
        };
      }
      return {
        recs: getBuilderRecommendationsDeterministic(st.draft, 'BAN', champions, undefined, st.mySide, { maxBanRecs: cfg.bans }).recommendations.slice(0, cfg.bans).map((r) => ({ ...r, baseScore: r.overallScore ?? 50, personal: { comfort: 'KNOWN' as ComfortLevel, bonus: 0, note: '' } })),
        failed: false,
      };
    } catch {
      return { recs: [], failed: true };
    }
  }, [draftKey, bansOpen, champions, cfg.bans, champ, t, relReady, cfg.recommendMode]);
  const banRecs = banRecResult.recs;
  const [tab, setTab] = useState<'auto' | 'draft' | 'vs' | 'build'>(demoBuild ? 'build' : demoVs ? 'vs' : 'auto');
  const update = useUpdateState();
  const [gameTab, setGameTab] = useState<'lane' | 'scout'>('lane');
  const getDiagnostic = useCallback(async (): Promise<DiagnosticInput> => {
    const sm = ladderSummary();
    const d = stateRef.current?.draft;
    const recentErrors = await safeGetRecentErrors(bridge, 20);
    return {
      appVersion: update.installedVersion, userAgent: typeof navigator !== 'undefined' ? navigator.userAgent : null,
      platform: typeof navigator !== 'undefined' ? navigator.platform : null,
      lcuStatus: status, phase: stateRef.current?.phase ?? null, myRole: stateRef.current?.myRole ?? null, mySide: stateRef.current?.mySide ?? null,
      clientVersion: null,
      msSinceLastSessionEvent: stateRef.current ? Math.max(0, Date.now() - receivedAt.current) : null,
      update: { kind: update.info.kind, version: (update.info as { version?: string }).version ?? null },
      ladder: sm ? { mainPatch: sm.mainPatch, games: sm.games, refDate: sm.refDate } : null,
      gamePatch, settings: cfg,
      draft: d ? { bluePicks: d.bluePicks.map((x) => x.championId), redPicks: d.redPicks.map((x) => x.championId), blueBans: d.blueBans, redBans: d.redBans } : null,
      recentErrors,
    };
  }, [bridge, update.installedVersion, update.info, status, gamePatch, cfg]);
  const me = useMemo(() => stateRef.current?.allies.find((a) => a.isMe), [draftKey]); // eslint-disable-line react-hooks/exhaustive-deps
  const buildChamp = me?.championId ?? null;
  const allyIds = useMemo(() => {
    const st = stateRef.current;
    return st ? st.allies.filter((a) => !a.isMe && a.championId).map((a) => a.championId as string) : [];
  }, [draftKey]); // eslint-disable-line react-hooks/exhaustive-deps
  const draftDone = useMemo(() => {
    const st = stateRef.current;
    return !!st && !!buildChamp && !!st.myRole && (st.phase === 'FINALIZATION' || (st.enemyPickCount >= 5 && st.allies.every((a) => a.championId)));
  }, [draftKey, buildChamp]); // eslint-disable-line react-hooks/exhaustive-deps
  const orderedAllies = useMemo(() => {
    const st = stateRef.current;
    return st ? orderAlliesByRole(st.allies) : [];
  }, [draftKey]); // eslint-disable-line react-hooks/exhaustive-deps
  const vsAllies = useMemo(
    () => ROLE_ORDER.map((role, i) => {
      const a = orderedAllies[i];
      return a?.championId ? { id: a.championId, role: a.role ?? role, isMe: !!a.isMe } : null;
    }).filter((x): x is { id: string; role: Role; isMe: boolean } => !!x),
    [orderedAllies],
  );
  const enemyPickedIds = useMemo(() => {
    const st = stateRef.current;
    return st ? (st.enemyPickedIds.filter(Boolean) as string[]) : [];
  }, [draftKey]); // eslint-disable-line react-hooks/exhaustive-deps
  const v2ContextFor = useCallback((id: string): ContextSignal | null => {
    if (!v2Role) return null;
    const enemies = enemyPickedIds.map((e) => ({ championId: e }));
    const allies = vsAllies.filter((x) => !x.isMe).map((x) => ({ championId: x.id, role: x.role as ContextRole }));
    return draftContextSignal(id, v2Role as ContextRole, enemies, allies);
  }, [v2Role, enemyPickedIds, vsAllies, relReady]);
  // Con el draft cerrado se muestran primero los cruces (tu equipo vs el rival); la build pasa a ser lo principal cuando empieza la partida.
  const showBuild = !!buildChamp && !!state?.myRole && tab === 'build';
  const showVs = !showBuild && !!state && (tab === 'vs' || (tab === 'auto' && draftDone));
  const activeTab: 'draft' | 'vs' | 'build' = showBuild ? 'build' : showVs ? 'vs' : 'draft';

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
  // Atajos con la ventana enfocada (se ignoran al escribir en un campo o con Ctrl/Alt/Meta): Esc cierra, S ajustes, 1/2 pestañas, E panel completo.
  const keyActions = useRef<(e: KeyboardEvent) => void>(() => {});
  keyActions.current = (e) => {
    if (e.ctrlKey || e.altKey || e.metaKey) return;
    const el = e.target as HTMLElement | null;
    if (el && (el.tagName === 'INPUT' || el.tagName === 'SELECT' || el.tagName === 'TEXTAREA' || el.isContentEditable)) return;
    const k = e.key.toLowerCase();
    if (k === 'escape') { if (showSettings) setShowSettings(false); else if (postGame && !game && !state) setPostGame(null); }
    else if (k === 's') setShowSettings((v) => !v);
    else if (k === 'e' && bridge?.setExpanded) bridge.setExpanded(!wide);
    else if (k === '1' || k === '2') {
      if (game && game.enemies.length > 0) setGameTab(k === '1' ? 'lane' : 'scout');
      else if (state && !game) { if (k === '1') setTab('draft'); else setTab('vs'); }
    }
  };
  useEffect(() => { const h = (e: KeyboardEvent) => keyActions.current(e); window.addEventListener('keydown', h); return () => window.removeEventListener('keydown', h); }, []);
  const toggleClickThrough = () => { const next = !clickThrough; setClickThrough(next); bridge?.setClickThrough(next); };

  const statusText = status === 'CHAMP_SELECT' ? t('overlay.status.select') : status === 'IN_CLIENT' ? t('overlay.status.client') : status === 'DEGRADED_LCU' ? t('ovl.welcome.clientDegraded') : t('overlay.status.closed');
  const turnText = !state ? '' : state.myTurn === 'PICK' ? t('overlay.turn.pick') : state.myTurn === 'BAN' ? t('overlay.turn.ban') : t('overlay.turn.wait');
  const myPicks = state ? state.draft[state.mySide === 'BLUE' ? 'bluePicks' : 'redPicks'] : [];

  const bansEl = useMemo(() => {
    const st = stateRef.current;
    if (!st || game || !cfg.showBanned || st.draft.blueBans.length + st.draft.redBans.length === 0) return null;
    const mine = st.mySide === 'BLUE' ? st.draft.blueBans : st.draft.redBans;
    const theirs = st.mySide === 'BLUE' ? st.draft.redBans : st.draft.blueBans;
    const group = (ids: string[], label: string, id: string, cls = '') => (
      <div className={`flex min-w-0 items-center gap-2 ${cls}`} data-testid={id}><span className="shrink-0 text-[10px] font-semibold uppercase tracking-wider text-lo-silver/70">{label}</span>
        <div className="flex flex-wrap gap-1">{ids.filter(Boolean).map((b, i) => <span key={`${b}${i}`} title={champ(b)?.name ?? b}><ChampIcon champ={champ(b)} size={26} dim /></span>)}</div></div>);
    return <div className="mt-3 flex flex-wrap items-center justify-between gap-x-4 gap-y-2 border-t border-white/10 pt-3" data-testid="overlay-banned">{group(mine, t('ovl.banned.mine'), 'overlay-banned-mine')}{group(theirs, t('ovl.banned.theirs'), 'overlay-banned-theirs')}</div>;
  }, [draftKey, game, cfg.showBanned, wide, champ, t]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <main data-testid="overlay-root" className="w-full h-full min-h-screen text-[13px] text-lo-beige select-none bg-[#0a0d16] bg-[radial-gradient(900px_420px_at_50%_-120px,rgba(155,140,255,0.14),transparent)]" style={{ zoom: cfg.scale / 100 } as CSSProperties}>
      <h1 className="sr-only">{t('overlay.title')}</h1>
      <div className="overflow-y-auto" style={{ maxHeight: `${100 / (cfg.scale / 100)}vh` }}>
        <div data-overlay-interactive className="sticky top-0 z-10 flex items-center justify-between px-4 py-2.5 bg-[#0a0d16]/85 backdrop-blur border-b border-white/10" style={{ WebkitAppRegion: 'drag' } as CSSProperties}>
          <div className="flex items-center gap-2">
            <span className={`inline-block w-2 h-2 rounded-full ${status === 'CHAMP_SELECT' ? 'bg-emerald-400' : status === 'IN_CLIENT' ? 'bg-amber-400' : status === 'DEGRADED_LCU' ? 'bg-orange-400' : 'bg-red-500'}`} title={demo ? t('overlay.demo') : statusText} data-testid="overlay-dot" />
            <div className="font-bold tracking-[0.2em] text-lo-beige text-[12px] uppercase">{t('overlay.title')}</div>
          </div>
          <div className="flex gap-1" style={{ WebkitAppRegion: 'no-drag' } as CSSProperties}>
            {bridge?.openHistory && (
              <button type="button" data-testid="overlay-history" onClick={() => bridge.openHistory?.()} className="rounded-lg border border-white/12 bg-white/[0.04] px-2.5 py-1 text-[11px] text-lo-silver transition hover:bg-white/10 hover:text-lo-beige focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-lo-gold">{t('overlay.history')}</button>
            )}
            {bridge?.setExpanded && <button type="button" data-testid="overlay-expand" aria-label={wide ? t('ovl.dash.shrink') : t('ovl.dash.expand')} title={wide ? t('ovl.dash.shrink') : t('ovl.dash.expand')} onClick={() => bridge.setExpanded?.(!wide)} className="rounded-lg border border-white/12 bg-white/[0.04] px-2.5 py-1 text-[11px] text-lo-silver transition hover:bg-white/10 hover:text-lo-beige focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-lo-gold">{wide ? '⤡' : '⤢'}</button>}
            <button type="button" data-testid="overlay-settings-btn" aria-pressed={showSettings} aria-label={t('ovl.set.title')} onClick={() => setShowSettings((v) => !v)} className={`px-2 py-0.5 rounded border text-[10px] focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-lo-gold ${showSettings ? 'border-lo-gold text-lo-gold' : 'border-white/15 hover:text-lo-gold'}`}>⚙ {t('ovl.set.title')}</button>
            {bridge && (
              <>
                <button type="button" data-testid="overlay-clickthrough" onClick={toggleClickThrough} className="rounded-lg border border-white/12 bg-white/[0.04] px-2.5 py-1 text-[11px] text-lo-silver transition hover:bg-white/10 hover:text-lo-beige focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-lo-gold">
                  {clickThrough ? t('overlay.interactive') : t('overlay.clickThrough')}
                </button>
                <button type="button" data-testid="overlay-hide" onClick={() => bridge.hide()} className="rounded-lg border border-white/12 bg-white/[0.04] px-2.5 py-1 text-[11px] text-lo-silver transition hover:bg-white/10 hover:text-lo-beige focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-lo-gold">{t('overlay.hide')}</button>
              </>
            )}
          </div>
        </div>

        <UpdateBanner api={update} />
        {cfg.streakAlert && shouldShowStreak(streak, streakDismissed) && (
          <div role="status" data-testid="overlay-streak" className="px-3 py-1 bg-sky-500/10 border-b border-sky-400/20 text-[10px] text-sky-100 flex items-start justify-between gap-2">
            <span>
              <b>{t('ovl.streak.title', { n: streak.lossStreak })}</b> · {t('ovl.streak.session', { w: streak.wins, l: streak.losses, h: streak.hours })}
              {streak.lossStreak >= 3 && <> {t('ovl.streak.rest')}</>}
            </span>
            <button type="button" data-testid="overlay-streak-close" aria-label={t('ovl.streak.dismiss')} onClick={() => setStreakDismissed(streak.lastGameAt)} className="shrink-0 hover:text-white">✕</button>
          </div>
        )}
        {champsFailed && champions.length === 0 && (
          <div role="alert" data-testid="overlay-data-error" className="px-3 py-1 bg-amber-500/10 border-b border-amber-400/20 text-[10px] text-amber-200 flex items-center justify-between gap-2">
            <span>{t('ovl.data.error')}</span>
            <button type="button" data-testid="overlay-data-retry" onClick={retryChamps} className="px-2 py-0.5 rounded border border-amber-300/40 hover:text-white">{t('ovl.data.retry')}</button>
          </div>
        )}
        <div className="px-4 py-4 space-y-4">
          {showSettings && <SettingsPanel cfg={cfg} set={setSettings} profile={profile} update={update} getDiagnostic={getDiagnostic} />}
          {!(postGame && !game && !state) && (
          <div className="flex items-center justify-between text-[12px] text-lo-silver" data-testid="overlay-status">
            {state && !game ? (
              <div className="inline-flex gap-1 rounded-xl border border-white/10 bg-white/[0.04] p-1" role="tablist">
                {((wide && state.myRole) ? (['draft', 'build'] as const) : (['draft', 'vs', 'build'] as const)).map((k) => <button key={k} type="button" role="tab" data-testid={`overlay-tab-${k}`} aria-selected={k === activeTab} disabled={k === 'build' && !buildChamp} onClick={() => setTab(k)} className={`px-4 py-1.5 rounded-lg text-[11px] font-semibold uppercase tracking-wide transition disabled:opacity-30 ${k === activeTab ? 'bg-lo-gold text-[#14131f] shadow' : 'text-lo-silver hover:text-lo-beige'}`}>{t(`ovl.tab.${k}` as TranslationKey)}</button>)}
              </div>
            ) : game && game.enemies.length > 0 ? (
              <div className="inline-flex gap-1 rounded-xl border border-white/10 bg-white/[0.04] p-1" role="tablist">
                {(['lane', 'scout'] as const).map((k) => <button key={k} type="button" role="tab" data-testid={`overlay-tab-game-${k}`} aria-selected={gameTab === k} onClick={() => setGameTab(k)} className={`px-4 py-1.5 rounded-lg text-[11px] font-semibold uppercase tracking-wide transition ${gameTab === k ? 'bg-lo-gold text-[#14131f] shadow' : 'text-lo-silver hover:text-lo-beige'}`}>{t(k === 'lane' ? 'ovl.tab.lane' : 'ovl.tab.scout')}</button>)}
              </div>
            ) : <span role="status" aria-live="polite">{demo ? t('overlay.demo') : statusText}</span>}
            {state && <TurnTimer timeLeftMs={state.timeLeftMs} receivedAt={receivedAt.current} />}
          </div>
          )}

          {game && gameTab === 'lane' && (
            <OverlayWinProbCard allies={game.allies} enemies={game.enemies} patchGames={ladderMeta?.games ?? null} />
          )}
          {game && (gameTab === 'lane' || game.enemies.length === 0) && (() => {
            const me = game.allies.find((p) => p.puuid === game.myPuuid);
            const opp = me?.role ? game.enemies.find((e) => e.role === me.role) : undefined;
            if (!me?.championId || !me.role || !opp?.championId) return null;
            const partnerRole = me.role === 'ADC' ? 'SUPPORT' : me.role === 'SUPPORT' ? 'ADC' : null;
            const ally = partnerRole ? game.allies.find((p) => p.role === partnerRole)?.championId : undefined;
            const enemyP = partnerRole ? game.enemies.find((p) => p.role === partnerRole)?.championId : undefined;
            return (
              <div data-testid="overlay-coach">
                {game.enemies.length === 0 && <div className="text-[10px] uppercase text-lo-silver/80 mb-1">{t('overlay.coach.title')}</div>}
                <MatchupCoachCard role={me.role} you={me.championId} enemy={opp.championId} allyPartner={ally ?? undefined} enemyPartner={enemyP ?? undefined} compact />
                <div className="mt-2"><MatchupNote you={me.championId} enemy={opp.championId} /></div>
                {!live && <div className="mt-2"><BuildAdvisorCard champion={me.championId} role={me.role} enemies={game.enemies.map((e) => e.championId).filter((x): x is string => !!x)} compact /></div>}
              </div>
            );
          })()}

          {game && game.enemies.length > 0 && gameTab === 'scout' && (
            <ScoutingPanel game={game} champions={champions} demo={demo} fetcher={demo ? async (p) => demoScoutData(p.puuid) : undefined} />
          )}

          {/* Invariante: el panel en vivo y el post-game son estados incompatibles; el post-game visible tiene precedencia sobre señales en vivo antiguas. */}
          {live && !(postGame && !game && !state) && <InGamePanel data={live} champions={champions} role={(game as { me?: { role?: Role | null } } | null)?.me?.role ?? state?.myRole ?? null} />}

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

          {!state && !game && !postGame && !live && <OverlayWelcome status={status} hasAccount={!!profileRaw?.puuid} demo={demo} hasHistory={profile.recent.length > 0} ladderLoaded={ladderMeta !== null} offline={typeof navigator !== 'undefined' && navigator.onLine === false} />}

          {state && !game && (
            <>
              <Card testid="overlay-board" className="!p-4">
                <div role="status" aria-live="polite" data-testid="overlay-turn" className={`mb-4 inline-flex items-center gap-2 rounded-full px-3.5 py-1.5 text-[13px] font-semibold ${state.myTurn ? 'bg-lo-gold/20 text-lo-goldtext ring-1 ring-lo-gold/40' : 'bg-white/[0.05] text-lo-silver'}`}><span aria-hidden className="h-2 w-2 rounded-full bg-current" />{turnText}</div>
                {state.roleSource !== 'lcu' && (
                  <div data-testid="overlay-role-picker" className="mb-3 flex flex-wrap items-center gap-1.5" role="group" aria-label={t('ovl.role.pickLabel')}>
                    <span className="text-[10px] font-semibold uppercase tracking-wider text-lo-silver/70">{t('ovl.role.pickLabel')}</span>
                    {(['TOP', 'JUNGLE', 'MID', 'ADC', 'SUPPORT'] as const).map((r) => (
                      <button key={r} type="button" data-testid={`overlay-role-${r}`} aria-pressed={state.myRole === r} onClick={() => setManualRole(manualRole === r ? null : r)}
                        className={`rounded-lg border px-2 py-0.5 text-[10px] font-semibold uppercase focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-lo-gold ${state.myRole === r ? 'border-lo-gold bg-lo-gold/15 text-lo-goldtext' : 'border-white/15 text-lo-silver hover:text-lo-beige'}`}>{roleLabel(r, t, 'upper')}</button>
                    ))}
                    {state.roleSource === 'inferred' && <span className="text-[9px] text-amber-300/80">{t('ovl.role.inferred')}</span>}
                  </div>
                )}
                <div className="grid items-start gap-4" style={{ gridTemplateColumns: wide ? 'minmax(0,1fr) auto minmax(0,1fr)' : 'minmax(0,1fr)' }} data-testid="overlay-teams">
                  <div className="min-w-0">
                    <div className={`mb-2 text-[10px] font-semibold uppercase tracking-wider text-sky-300/90 ${wide ? 'text-right' : ''}`}>{t('ovl.dash.myTeam')}</div>
                    <div className={`flex gap-2 ${wide ? 'justify-end' : 'justify-start'}`} data-testid="overlay-allies">
                      {ROLE_ORDER.map((role, i) => {
                        const a = orderedAllies[i];
                        const id = a?.championId ?? myPicks[i]?.championId ?? null;
                        const intent = !id ? a?.intentChampionId : null;
                        const label = roleLabel(a?.role ?? role, t, 'upper');
                        return (
                          <span key={role} className="flex w-[60px] min-w-0 flex-col items-center gap-1" title={champ(id ?? intent)?.name ?? label}>
                            <Portrait champ={champ(id ?? intent)} size={wide ? 56 : 46} dim={!id && !!intent} ring={a?.isMe ? 'ring-2 ring-lo-gold' : 'ring-1 ring-sky-400/30'} />
                            <span className={`text-[9px] font-semibold leading-none ${a?.isMe ? 'text-lo-goldtext' : 'text-lo-silver/70'}`}>{label}</span>
                          </span>
                        );
                      })}
                    </div>
                  </div>
                  {wide && <span className="self-center px-2 pt-4 text-[11px] font-bold tracking-widest text-lo-silver/40">VS</span>}
                  <div className="min-w-0">
                    <div className="mb-2 text-[10px] font-semibold uppercase tracking-wider text-rose-300/90">{t('ovl.dash.enemyTeam')}</div>
                    <div className="flex justify-start gap-2" data-testid="overlay-enemies">
                      {Array.from({ length: 5 }, (_, i) => {
                        const id = state.enemyPickedIds[i];
                        return (
                          <span key={i} className="flex w-[60px] min-w-0 flex-col items-center gap-1" title={t('overlay.enemyPick', { n: i + 1 })}>
                            <Portrait champ={champ(id)} size={wide ? 56 : 46} ring="ring-1 ring-rose-400/30" /><span className="text-[9px] font-semibold leading-none text-lo-silver/70">Pick {i + 1}</span>
                          </span>);
                      })}
                    </div>
                  </div>
                </div>
                {bansEl}
              </Card>

              {wide && state.myRole ? (
                <OverlayDashboard state={state} champ={champ} recs={v2Active ? EMPTY_RECS : pickRecs} v2Panel={v2Active ? <RankedRecList testid="dash-recs-v2" title={t('ovl.dash.recs')} items={state.myRole ? v2Items : []} champ={champ} view={cfg.recommendView} onViewChange={setRecommendView} collapsed={false} search={v2Search} contextFor={v2ContextFor} /> : undefined} v2FocusId={v2Active ? v2Items[0]?.championId ?? null : null} banRecs={bansOpen ? banRecs : EMPTY_BANS} profile={profile} personal={profile.hasData} allyIds={allyIds} showBuild={showBuild || (wide && draftDone && tab === 'auto')} autoImport={cfg.autoImport && draftDone} recommendMode={cfg.recommendMode} />
              ) : showVs ? (
                <OverlayVs
                  allies={vsAllies}
                  enemyIds={enemyPickedIds}
                  champ={champ}
                />
              ) : showBuild && buildChamp ? (
                <OverlayBuild championId={buildChamp} championName={champ(buildChamp)?.name ?? buildChamp} role={state.myRole as Role} allies={allyIds} enemies={enemyPickedIds} autoImport={cfg.autoImport && draftDone} />
              ) : (
                <>
                  {ladderMeta === null && <OverlayEmptyNotice kind="noLadder" />}
                  {v2Active ? (
                    <RankedRecList testid="overlay-picks" title={state.myRole ? t('ovl.picks', { role: roleLabel(state.myRole, t, 'upper') }) : t('overlay.rec.noRole')} items={state.myRole ? v2Items : []} champ={champ} view={cfg.recommendView} onViewChange={setRecommendView} collapsed={cfg.collapsePicks} onToggle={toggleCollapsePicks} hint={state.enemyPickCount < 5 ? t('ovl.pending', { n: 5 - state.enemyPickCount }) : ''} emptyText={!state.myRole ? t('overlay.rec.noRole') : champsFailed && champions.length === 0 ? t('ovl.data.error') : undefined} search={v2Search} contextFor={v2ContextFor} />
                  ) : (
                    <RecList role={state.myRole} testid="overlay-picks" title={state.myRole ? t('ovl.picks', { role: roleLabel(state.myRole, t, 'upper') }) : t('overlay.rec.noRole')} recs={state.myRole ? pickRecs : []} emptyText={!state.myRole ? t('overlay.rec.noRole') : basePickResult.failed ? t('ovl.data.error') : champsFailed && champions.length === 0 ? t('ovl.data.error') : undefined} champ={champ} personal={profile.hasData} hint={state.enemyPickCount < 5 ? t('ovl.pending', { n: 5 - state.enemyPickCount }) : ''} cfg={effectiveCfg} profile={profile} collapsed={cfg.collapsePicks} onToggle={toggleCollapsePicks} ladderByChamp={ladderByChamp} blindByChamp={blindByChamp} ladderNotice={ladderNotice} recommendMode={cfg.recommendMode} engineRanks={basePickResult.engineRanks} />
                  )}
                  {bansOpen && <RecList testid="overlay-bans-recs" title={t('ovl.bans')} recs={banRecs} emptyText={banRecResult.failed || (champsFailed && champions.length === 0) ? t('ovl.data.error') : undefined} champ={champ} personal={false} hint="" cfg={effectiveCfg} profile={profile} isBan collapsed={cfg.collapseBans} onToggle={toggleCollapseBans} />}
                </>
              )}
            </>
          )}
        </div>
      </div>
    </main>
  );
}
