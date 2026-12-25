import { memo, useCallback, useEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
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

const ROLE_ORDER: Role[] = ['TOP', 'JUNGLE', 'MID', 'ADC', 'SUPPORT'];
const ROLE_ES: Record<Role, string> = { TOP: 'TOP', JUNGLE: 'JUNGLA', MID: 'MID', ADC: 'ADC', SUPPORT: 'SUPPORT' };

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
  return <img src={champ.image} alt={champ.name} width={size} height={size} className={`rounded border border-white/20 ${dim ? 'opacity-70' : ''}`} draggable={false} />;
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
  useEffect(() => {
    if (timeLeftMs == null) return;
    setNow(Date.now());
    const id = setInterval(() => setNow(Date.now()), 500);
    return () => clearInterval(id);
  }, [timeLeftMs, receivedAt]);
  if (timeLeftMs == null) return null;
  const secondsLeft = Math.max(0, Math.round((timeLeftMs - (now - receivedAt)) / 1000));
  return <span className={`font-mono ${secondsLeft <= 5 ? 'text-red-400 animate-pulse' : 'text-lo-gold'}`}>{t('overlay.seconds', { s: secondsLeft })}</span>;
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
    <div className="flex flex-wrap items-baseline justify-between gap-x-2 gap-y-0.5 mb-1">
      <button type="button" data-testid={`${testid}-toggle`} aria-expanded={!collapsed} onClick={onToggle} className="text-[10px] uppercase text-lo-silver/80 hover:text-lo-gold flex items-center gap-1"><span className="inline-block w-2">{collapsed ? '▸' : '▾'}</span>{title}<span className="text-lo-silver/50">({recs.length})</span></button>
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
  if (collapsed) return <section data-testid={testid}>{heading}</section>;
  if (cfg.compact) {
    return (
      <section data-testid={testid}>
        {heading}
        <ol className="grid grid-cols-4 gap-1" data-testid={testid === 'overlay-picks' ? 'overlay-recs' : undefined}>
          {recs.length === 0 && <li className="col-span-4 text-lo-silver text-[11px]">{emptyText ?? t('overlay.rec.loading')}</li>}
          {recs.map((r, i) => {
            const c = champ(r.championId);
            const score = Math.round(r.overallScore ?? r.baseScore);
            return (
              <li key={r.championId} data-testid="overlay-rec" title={`${c?.name ?? r.championId} · ${t('ovl.col.lane')} ${typeof r.deltaLane === 'number' ? sgn(r.deltaLane) : '–'} · ${t('ovl.col.comp')} ${typeof r.deltaComp === 'number' ? sgn(r.deltaComp) : '–'}`} className={`relative flex flex-col items-center rounded border p-1 ${i === 0 ? 'border-lo-gold/60 bg-lo-gold/10' : 'border-white/10 bg-white/5'}`}>
                <ChampIcon champ={c} size={34} />
                <span className="text-[9px] truncate max-w-full text-lo-silver">{c?.name ?? r.championId}</span>
                {cfg.showScores && <span data-testid="overlay-score-total" className={showModeMeta ? 'text-[9px] tabular-nums font-bold text-lo-gold leading-none whitespace-nowrap' : 'text-[11px] tabular-nums font-bold text-lo-gold leading-none'}>{showModeMeta ? t('ovl.mode.scoreMotor', { s: score }) : score}</span>}
                {cfg.showScores && !isBan && <>
                  <span className="text-[9px] leading-none tabular-nums whitespace-nowrap text-lo-silver/80">
                    {t('ovl.col.laneShort')} <span data-testid="overlay-score-lane" className={toneAbs(absScore(r.laneScore, r.deltaLane))}>{absScore(r.laneScore, r.deltaLane) ?? '–'}</span>
                    {' · '}{t('ovl.col.compShort')} <span data-testid="overlay-score-comp" className={toneAbs(absScore(r.compScore, r.deltaComp))}>{absScore(r.compScore, r.deltaComp) ?? '–'}</span>
                  </span>
                </>}
              </li>
            );
          })}
        </ol>
      </section>
    );
  }
  return (
    <section data-testid={testid}>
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
      {cfg.showScores && recs.length > 0 && (
        <div className="flex items-center gap-2 px-1.5 text-[9px] uppercase text-lo-silver/60">
          <span className="w-3" /><span className="w-[34px]" /><span className="flex-1" />
          {!isBan && <><span className="w-9 text-right" title={t('ovl.tip.lane')}>{t('ovl.col.lane')}</span><span className="w-9 text-right" title={t('ovl.tip.comp')}>{t('ovl.col.comp')}</span></>}
          <span className={showModeMeta ? 'w-14 text-right whitespace-nowrap' : 'w-9 text-right'}>{isBan ? t('ovl.col.priority') : t('ovl.col.total')}</span>
        </div>
      )}
      <ol className="space-y-1" data-testid={testid === 'overlay-picks' ? 'overlay-recs' : undefined}>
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
                ? t('ovl.wr.scarceTip', { n: lr.games })
                : t('ovl.wr.tip', { n: lr.games })) +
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
                  ladder: lr ? { winRate: lr.winRate, games: lr.games } : null,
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
          return (
            <li key={r.championId} data-testid="overlay-rec" className={`relative overflow-hidden rounded border ${i === 0 ? 'border-lo-gold/60 bg-lo-gold/10' : 'border-white/10 bg-white/5'}`}>
              {cfg.showScores && <span aria-hidden className="absolute left-0 bottom-0 h-0.5 bg-lo-gold/50" style={{ width: `${Math.max(4, Math.min(100, top > 0 ? (score / top) * 100 : 0))}%` }} />}
              <button type="button" data-testid="overlay-rec-toggle" aria-expanded={isOpen} onClick={() => setOpen(isOpen ? null : r.championId)} className="w-full flex items-center gap-2 px-1.5 py-1 text-left">
                <span className="text-lo-gold font-bold w-3 text-center">{i + 1}</span>
                <ChampIcon champ={c} size={30} />
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1.5 min-w-0 flex-wrap"><span className="font-bold truncate">{c?.name ?? r.championId}</span>
                    {lr && <span data-testid="overlay-role-wr" className={showModeMeta ? `text-[9px] shrink-0 tabular-nums font-bold px-1 rounded ${lr.winRate >= 0.5 ? 'text-emerald-200 bg-emerald-500/15' : 'text-red-200 bg-red-500/15'}` : `text-[9px] shrink-0 tabular-nums ${lr.winRate >= 0.5 ? 'text-emerald-300' : 'text-red-300'}`} title={wrTip}>{t('ovl.wr.chip', { wr: (lr.winRate * 100).toFixed(1) })}</span>}
                    {isEvidenceMode && ev && (
                      <span data-testid="overlay-evidence-total" className={`text-[9px] shrink-0 tabular-nums font-bold px-1 rounded ${ev.totalEvidencePts >= 0 ? 'text-emerald-200 bg-emerald-500/15' : 'text-red-200 bg-red-500/15'}`} title={t('ovl.ev.totalTip', { v: fmtPts(ev.totalEvidencePts) })}>
                        {t('ovl.ev.totalChip', { v: fmtPts(ev.totalEvidencePts) })}
                      </span>
                    )}
                    {showShift && <span data-testid="overlay-mode-shift" className={`text-[9px] shrink-0 font-medium ${rankDelta > 0 ? 'text-emerald-300' : 'text-amber-300'}`} title={t(rankDelta > 0 ? 'ovl.mode.shift.upTip' : 'ovl.mode.shift.downTip', { d: Math.abs(rankDelta), engine: engRank, shown: i + 1 })}>{t(rankDelta > 0 ? 'ovl.mode.shift.up' : 'ovl.mode.shift.down')}</span>}
                    {lr && <span data-testid="overlay-role-n" className={`text-[9px] shrink-0 tabular-nums ${isScarce ? 'text-amber-300' : 'text-lo-silver/70'}`} title={wrTip}>{t('ovl.wr.sample', { n: lr.games })}</span>}
                    {lr && isScarce && <span data-testid="overlay-role-scarce" className="text-[9px] shrink-0 text-amber-300" title={t('ovl.wr.scarceTip', { n: lr.games })}>⚠ {t('ovl.wr.scarce')}</span>}
                    {bs && (() => {
                      const cls = bs.tier === 'SAFE' ? 'text-emerald-300 bg-emerald-500/10' : bs.tier === 'RISKY' ? 'text-rose-300 bg-rose-500/10' : 'text-lo-silver bg-white/5';
                      const key = bs.tier === 'SAFE' ? 'ovl.blind.safe' : bs.tier === 'RISKY' ? 'ovl.blind.risky' : 'ovl.blind.neutral';
                      return <span data-testid="overlay-blind-chip" className={`text-[9px] shrink-0 px-1 rounded ${cls}`} title={t('ovl.blind.tip', { score: bs.score, wr: (bs.expectedWr * 100).toFixed(1), n: bs.matchupsUsed, worst: worstLabel })}>{t(key as TranslationKey)}</span>;
                    })()}
                    {personal && pc && pc.level > 0 && <span className="text-[9px] text-lo-gold shrink-0" title={`${pc.points.toLocaleString()} pts`}>M{pc.level}</span>}
                    {personal && r.personal.comfort !== 'NONE' && <span className="text-[9px] text-sky-300 shrink-0">{t(`overlay.comfort.${r.personal.comfort}` as TranslationKey)}</span>}
                    {comfortWarn && (
                      <span data-testid="overlay-comfort-warning" className="text-[9px] shrink-0 px-1 rounded text-amber-200 bg-amber-500/15 border border-amber-400/30 font-medium" title={comfortWarnText}>
                        {t(comfortChipKey as TranslationKey)}
                      </span>
                    )}
                  </div>
                  {cfg.showReasons && <div className={`text-[10px] text-lo-silver leading-snug ${isOpen ? '' : 'line-clamp-1'}`}>{line}</div>}
                </div>
                {cfg.showScores && !isBan && <>
                  <span data-testid="overlay-score-lane" className={`w-9 text-right tabular-nums text-[11px] ${toneAbs(absScore(r.laneScore, r.deltaLane))}`} title={typeof r.deltaLane === 'number' ? `${t('ovl.tip.lane')} (${sgn(r.deltaLane)})` : undefined}>{absScore(r.laneScore, r.deltaLane) ?? '–'}</span>
                  <span data-testid="overlay-score-comp" className={`w-9 text-right tabular-nums text-[11px] ${toneAbs(absScore(r.compScore, r.deltaComp))}`} title={typeof r.deltaComp === 'number' ? `${t('ovl.tip.comp')} (${sgn(r.deltaComp)})` : undefined}>{absScore(r.compScore, r.deltaComp) ?? '–'}</span>
                </>}
                {cfg.showScores && <span data-testid="overlay-score-total" className={showModeMeta ? 'w-14 text-right tabular-nums text-[10px] whitespace-nowrap font-bold text-lo-gold' : 'w-9 text-right tabular-nums font-bold text-lo-gold'} title={personal && r.personal.bonus ? `${Math.round(r.baseScore)} ${sgn(r.personal.bonus)}` : undefined}>{showModeMeta ? t('ovl.mode.scoreMotor', { s: score }) : score}</span>}
              </button>
              {isOpen && (
                <div data-testid="overlay-rec-detail" className="px-2 pb-2 pt-1 space-y-1.5 text-[10px] text-lo-silver border-t border-white/10">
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
                          ? t('ovl.blind.worst', { name: champ(bs.worstCounter.enemyId)?.name ?? bs.worstCounter.enemyId, wr: (bs.worstCounter.winRate * 100).toFixed(1), n: bs.worstCounter.games })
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
              )}
            </li>
          );
        })}
      </ol>
    </section>
  );
});

function Toggle({ label, value, onChange, id }: { label: string; value: boolean; onChange: (v: boolean) => void; id: string }) {
  return <label className="flex items-center justify-between gap-2 text-[11px]"><span>{label}</span><input data-testid={id} type="checkbox" checked={value} onChange={(e) => onChange(e.target.checked)} /></label>;
}
function Slider({ label, value, min, max, step = 1, fmt, onChange, id }: { label: string; value: number; min: number; max: number; step?: number; fmt?: (v: number) => string; onChange: (v: number) => void; id: string }) {
  return (
    <label className="block text-[11px]"><div className="flex justify-between"><span>{label}</span><span className="text-lo-gold tabular-nums">{fmt ? fmt(value) : value}</span></div>
      <input data-testid={id} type="range" className="w-full accent-amber-400" min={min} max={max} step={step} value={value} onChange={(e) => onChange(Number(e.target.value))} /></label>
  );
}

function SettingsPanel({ cfg, set, profile, update, getDiagnostic }: { cfg: OverlaySettings; set: (p: Partial<OverlaySettings>) => void; profile: PlayerProfile; update: UpdateApi; getDiagnostic: () => Promise<DiagnosticInput> }) {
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
  const { t } = useTranslation();
  const hasProfile = profile.hasData;
  const prev = masteryPreview(profile, cfg.masteryWeight);
  const sign = (n: number) => (n > 0 ? `+${n}` : `${n}`);
  const PRESETS: [string, number][] = [['off', 0], ['low', 0.5], ['normal', 1], ['high', 1.5], ['max', 2]];
  return (
    <div data-testid="overlay-settings" className="rounded border border-lo-gold/30 bg-white/5 p-2 space-y-2">
      <Slider id="set-picks" label={t('ovl.set.picks')} value={cfg.picks} min={3} max={20} onChange={(v) => set({ picks: v })} />
      <Slider id="set-bans" label={t('ovl.set.bans')} value={cfg.bans} min={3} max={12} onChange={(v) => set({ bans: v })} />
      <Slider id="set-mastery" label={t('ovl.set.mastery')} value={cfg.masteryWeight} min={0} max={2} step={0.25} fmt={(v) => (v === 0 ? t('ovl.set.masteryOff') : `×${v}`)} onChange={(v) => set({ masteryWeight: v })} />
      <div className="flex gap-1" role="group" aria-label={t('ovl.set.mastery')}>
        {PRESETS.map(([k, v]) => (
          <button key={k} type="button" data-testid={`set-mastery-${k}`} aria-pressed={cfg.masteryWeight === v} onClick={() => set({ masteryWeight: v })}
            className={`flex-1 px-1 py-0.5 rounded border text-[10px] ${cfg.masteryWeight === v ? 'border-lo-gold text-lo-gold bg-lo-gold/10' : 'border-white/15 text-lo-silver hover:text-white'}`}>{t(`ovl.set.mastery.${k}` as TranslationKey)}</button>
        ))}
      </div>
      <div data-testid="set-mastery-preview" className="text-[9px] text-lo-silver/70 -mt-1">
        {hasProfile && prev.best
          ? (cfg.masteryWeight === 0 ? t('ovl.set.masteryOffNote') : t('ovl.set.masteryPreview', { best: sign(prev.best.bonus), none: sign(prev.unknown) }))
          : t('ovl.set.masteryNoData')}
      </div>
      <label className="flex items-center justify-between gap-2 text-[11px]"><span>{t('ovl.set.sort')}</span>
        <select data-testid="set-sort" value={cfg.sort} onChange={(e) => set({ sort: e.target.value as OverlaySettings['sort'] })} className="bg-black/60 border border-white/20 rounded px-1 text-[11px]">
          <option value="total">{t('ovl.col.total')}</option><option value="lane">{t('ovl.col.lane')}</option><option value="comp">{t('ovl.col.comp')}</option>
        </select></label>
      <label className="flex items-center justify-between gap-2 text-[11px]"><span>{t('ovl.set.mode')}</span>
        <select data-testid="set-mode" value={cfg.recommendMode} onChange={(e) => set({ recommendMode: e.target.value as OverlaySettings['recommendMode'] })} className="bg-black/60 border border-white/20 rounded px-1 text-[11px]">
          <option value="engine">{t('ovl.set.mode.engine')}</option><option value="hybrid">{t('ovl.set.mode.hybrid')}</option><option value="winrate">{t('ovl.set.mode.winrate')}</option><option value="evidence">{t('ovl.set.mode.evidence')}</option>
        </select></label>
      <div data-testid="set-mode-note" className="text-[9px] text-lo-silver/70 -mt-1">{t('ovl.set.mode.note')}</div>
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
                className="bg-black/60 border border-amber-300/30 rounded px-1 text-[10px] text-amber-100"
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
      <div className="text-[9px] text-lo-silver/70" data-testid="set-keys">{t('ovl.set.keys')}</div>
      <Toggle id="set-compact" label={t('ovl.set.compact')} value={cfg.compact} onChange={(v) => set({ compact: v })} />
      <Toggle id="set-scores" label={t('ovl.set.scores')} value={cfg.showScores} onChange={(v) => set({ showScores: v })} />
      <Toggle id="set-reasons" label={t('ovl.set.reasons')} value={cfg.showReasons} onChange={(v) => set({ showReasons: v })} />
      <Toggle id="set-banned" label={t('ovl.set.banned')} value={cfg.showBanned} onChange={(v) => set({ showBanned: v })} />
      {(getDesktopBridge() || new URLSearchParams(window.location.search).get('importdemo') === '1') && <Toggle id="set-auto-import" label={t('ovl.set.autoImport')} value={cfg.autoImport} onChange={(v) => set({ autoImport: v })} />}
      <Toggle id="set-streak" label={t('ovl.set.streak')} value={cfg.streakAlert} onChange={(v) => set({ streakAlert: v })} />
      <Toggle id="set-winprob-range" label={t('ovl.set.winProbRange')} value={cfg.showWinProbRange} onChange={(v) => set({ showWinProbRange: v })} />
      <Toggle id="set-hide-unknown" label={t('ovl.set.hideUnknown')} value={cfg.hideUnknown} onChange={(v) => set({ hideUnknown: v })} />
      <Slider id="set-scale" label={t('ovl.set.scale')} value={cfg.scale} min={85} max={140} step={5} fmt={(v) => `${v}%`} onChange={(v) => set({ scale: v })} />
      <button type="button" data-testid="set-diagnostic" onClick={() => void copyDiagnostic()} className="text-[10px] text-lo-silver hover:text-lo-gold underline text-left">{t('ovl.set.diag')}</button>
      {diagMsg && <div role="status" data-testid="set-diagnostic-msg" className="text-[9px] text-lo-silver/80">{diagMsg}</div>}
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
  const [cfg, setCfg] = useState<OverlaySettings>(() => loadOverlaySettings());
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
  useEffect(() => {
    if (demo || baseProfile.recent.length === 0) return;
    try { recordEntries(baseProfile.recent.map(entryFromRecentGame).filter((e): e is NonNullable<typeof e> => !!e).map((e) => (profileRaw?.puuid ? { ...e, puuid: profileRaw.puuid } : e))); setHistoryVersion((v) => v + 1); } catch { /* sin almacenamiento */ }
  }, [baseProfile, demo]);
  const profile = useMemo(() => (demo ? baseProfile : augmentProfileWithHistory(baseProfile, historyToRecentGames(loadHistory()))), [baseProfile, demo, historyVersion]);
  const [streakDismissed, setStreakDismissed] = useState<number | null>(null);
  const streakDemo = demoParams.get('streakdemo') === '1';
  const streak = useMemo<SessionStats>(() => (streakDemo
    ? { games: 5, wins: 2, losses: 3, lossStreak: 3, hours: 2.4, lastGameAt: 1 } : sessionStats(profile.recent)), [profile, streakDemo]);
  const state: CompanionState | null = useMemo(() => (session ? mapLcuSession(session, keyMap) : null), [session, keyMap]);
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

  const pickRecs: OverlayRec[] = useMemo(() => {
    if (basePickResult.recs.length === 0) return [];
    const isEvidence = cfg.recommendMode === 'evidence';
    const myRole = stateRef.current?.myRole ?? null;
    let out: OverlayRec[] = profile.hasData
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
  }, [basePickResult, profile, cfg.masteryWeight, cfg.hideUnknown, cfg.sort, cfg.picks, cfg.recommendMode, wide, tlReady]);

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
              ? t('ovl.ban.impactCounter', { diff: b.counterThreatPts.toFixed(1), pr: b.pickRate.toFixed(1), role: ROLE_ES[b.topRole] })
              : b.reason === 'team_counter'
                ? t('ovl.ban.impactTeamCounter', { pr: b.pickRate.toFixed(1), role: ROLE_ES[b.topRole] })
                : t('ovl.ban.impactMeta', { pr: b.pickRate.toFixed(1), wr: (b.winRate * 100).toFixed(1), role: ROLE_ES[b.topRole] }),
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
  const [tab, setTab] = useState<'auto' | 'draft' | 'vs' | 'build'>(demoBuild ? 'build' : 'auto');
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
  const me = state?.allies.find((a) => a.isMe);
  const buildChamp = me?.championId ?? null;
  const allyIds = state ? state.allies.filter((a) => !a.isMe && a.championId).map((a) => a.championId as string) : [];
  const draftDone = !!state && !!buildChamp && !!state.myRole && (state.phase === 'FINALIZATION' || (state.enemyPickCount >= 5 && state.allies.every((a) => a.championId)));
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

  const bansEl = state && !game && cfg.showBanned && (state.draft.blueBans.length + state.draft.redBans.length > 0) ? (() => {
    const mine = state.mySide === 'BLUE' ? state.draft.blueBans : state.draft.redBans;
    const theirs = state.mySide === 'BLUE' ? state.draft.redBans : state.draft.blueBans;
    const group = (ids: string[], label: string, id: string, cls = '') => (
      <div className={`flex items-center gap-1 min-w-0 ${cls}`} data-testid={id}><span className="text-[9px] uppercase text-lo-silver/70 shrink-0">{label}</span>
        <div className="flex flex-wrap gap-0.5">{ids.filter(Boolean).map((b, i) => <span key={`${b}${i}`} title={champ(b)?.name ?? b}><ChampIcon champ={champ(b)} size={22} dim /></span>)}</div></div>);
    // Panel ancho: los bans van a los costados de la fila de equipos (ahorra una fila entera de alto).
    if (wide) return <div data-testid="overlay-banned">{group(mine, t('ovl.banned.mine'), 'overlay-banned-mine', 'absolute left-0 top-7')}{group(theirs, t('ovl.banned.theirs'), 'overlay-banned-theirs', 'absolute right-0 top-0')}</div>;
    return <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1" data-testid="overlay-banned">{group(mine, t('ovl.banned.mine'), 'overlay-banned-mine')}{group(theirs, t('ovl.banned.theirs'), 'overlay-banned-theirs')}</div>;
  })() : null;

  return (
    <main data-testid="overlay-root" className="w-full h-full min-h-screen text-[12px] text-lo-beige select-none bg-[#08101a]" style={{ zoom: cfg.scale / 100 } as CSSProperties}>
      <h1 className="sr-only">{t('overlay.title')}</h1>
      <div className="overflow-y-auto" style={{ maxHeight: `${100 / (cfg.scale / 100)}vh` }}>
        <div data-overlay-interactive className="flex items-center justify-between px-3 py-2 bg-white/5 border-b border-white/10" style={{ WebkitAppRegion: 'drag' } as CSSProperties}>
          <div className="flex items-center gap-2">
            <span className={`inline-block w-2 h-2 rounded-full ${status === 'CHAMP_SELECT' ? 'bg-emerald-400' : status === 'IN_CLIENT' ? 'bg-amber-400' : 'bg-red-500'}`} title={demo ? t('overlay.demo') : statusText} data-testid="overlay-dot" />
            <div className="font-bold tracking-wider text-lo-gold text-[11px] uppercase">{t('overlay.title')}</div>
          </div>
          <div className="flex gap-1" style={{ WebkitAppRegion: 'no-drag' } as CSSProperties}>
            {bridge?.openHistory && (
              <button type="button" data-testid="overlay-history" onClick={() => bridge.openHistory?.()} className="px-2 py-0.5 rounded border border-white/15 text-[10px] hover:text-lo-gold">{t('overlay.history')}</button>
            )}
            {bridge?.setExpanded && <button type="button" data-testid="overlay-expand" aria-label={wide ? t('ovl.dash.shrink') : t('ovl.dash.expand')} title={wide ? t('ovl.dash.shrink') : t('ovl.dash.expand')} onClick={() => bridge.setExpanded?.(!wide)} className="px-2 py-0.5 rounded border border-white/15 text-[10px] hover:text-lo-gold">{wide ? '⤡' : '⤢'}</button>}
            <button type="button" data-testid="overlay-compact-btn" aria-pressed={cfg.compact} aria-label={t('ovl.set.compact')} title={t('ovl.set.compact')} onClick={() => setSettings({ compact: !cfg.compact })} className={`px-2 py-0.5 rounded border text-[10px] ${cfg.compact ? 'border-lo-gold text-lo-gold' : 'border-white/15 hover:text-lo-gold'}`}>▦</button>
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
        <div className="px-3 py-2 space-y-2">
          {showSettings && <SettingsPanel cfg={cfg} set={setSettings} profile={profile} update={update} getDiagnostic={getDiagnostic} />}
          {!(postGame && !game && !state) && (
          <div className="flex items-center justify-between text-[11px] text-lo-silver" data-testid="overlay-status">
            {state && !game ? (
              <div className="flex gap-1" role="tablist">
                {(['draft', 'vs', 'build'] as const).map((k) => <button key={k} type="button" role="tab" data-testid={`overlay-tab-${k}`} aria-selected={k === activeTab} disabled={k === 'build' && !buildChamp} onClick={() => setTab(k)} className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase disabled:opacity-30 ${k === activeTab ? 'bg-lo-gold/30 text-white' : 'text-lo-silver'}`}>{t(`ovl.tab.${k}` as TranslationKey)}</button>)}
              </div>
            ) : game && game.enemies.length > 0 ? (
              <div className="flex gap-1" role="tablist">
                {(['lane', 'scout'] as const).map((k) => <button key={k} type="button" role="tab" data-testid={`overlay-tab-game-${k}`} aria-selected={gameTab === k} onClick={() => setGameTab(k)} className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase ${gameTab === k ? 'bg-lo-gold/30 text-white' : 'text-lo-silver'}`}>{t(k === 'lane' ? 'ovl.tab.lane' : 'ovl.tab.scout')}</button>)}
              </div>
            ) : <span>{demo ? t('overlay.demo') : statusText}</span>}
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
                <div className="mt-2"><BuildAdvisorCard champion={me.championId} role={me.role} enemies={game.enemies.map((e) => e.championId).filter((x): x is string => !!x)} compact /></div>
              </div>
            );
          })()}

          {game && game.enemies.length > 0 && gameTab === 'scout' && (
            <ScoutingPanel game={game} champions={champions} demo={demo} fetcher={demo ? async (p) => demoScoutData(p.puuid) : undefined} />
          )}

          {live && <InGamePanel data={live} champions={champions} role={(game as { me?: { role?: Role | null } } | null)?.me?.role ?? state?.myRole ?? null} />}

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
              <div className={wide ? 'relative' : 'space-y-2'}>
              <div className={`font-bold text-sm ${state.myTurn ? 'text-lo-gold' : 'text-lo-silver'} ${wide ? 'absolute left-0 top-0' : ''}`} data-testid="overlay-turn">{turnText}</div>
              <div className={`flex items-start gap-2 ${wide ? 'justify-center gap-8' : 'justify-between'}`} data-testid="overlay-teams">
                <div className="flex gap-1" data-testid="overlay-allies">
                  {ROLE_ORDER.map((role, i) => {
                    const a = state.allies.find((x) => x.role === role) ?? state.allies[i];
                    const id = a?.championId ?? myPicks[i]?.championId ?? null;
                    const intent = !id ? a?.intentChampionId : null;
                    return (
                      <span key={role} className="flex flex-col items-center gap-0.5" title={champ(id ?? intent)?.name ?? ROLE_ES[role]}>
                        <span className={`rounded ${a?.isMe ? 'ring-2 ring-lo-gold' : ''}`}><ChampIcon champ={champ(id ?? intent)} size={34} dim={!id && !!intent} /></span>
                        <span className={`text-[8px] leading-none ${a?.isMe ? 'text-lo-gold font-bold' : 'text-lo-silver/70'}`}>{ROLE_ES[role]}</span>
                      </span>
                    );
                  })}
                </div>
                <span className="text-lo-silver/60 self-center">vs</span>
                <div className="flex gap-1" data-testid="overlay-enemies">
                  {Array.from({ length: 5 }, (_, i) => {
                    const id = state.enemyPickedIds[i];
                    return (
                    <span key={i} className="flex flex-col items-center gap-0.5" title={t('overlay.enemyPick', { n: i + 1 })}>
                      <ChampIcon champ={champ(id)} size={34} /><span className="text-[8px] leading-none text-lo-silver/70">Pick {i + 1}</span>
                    </span>); })}
                </div>
              </div>
              {wide && bansEl}
              </div>

              {!wide && bansEl}

              {wide && state.myRole ? (
                <OverlayDashboard state={state} champ={champ} recs={pickRecs} banRecs={bansOpen ? banRecs : []} profile={profile} personal={profile.hasData} allyIds={allyIds} showBuild={showBuild || (wide && draftDone && tab === 'auto')} autoImport={cfg.autoImport && draftDone} recommendMode={cfg.recommendMode} />
              ) : showVs ? (
                <OverlayVs
                  allies={ROLE_ORDER.map((role, i) => { const a = state.allies.find((x) => x.role === role) ?? state.allies[i]; return a?.championId ? { id: a.championId, role, isMe: !!a.isMe } : null; }).filter((x): x is { id: string; role: Role; isMe: boolean } => !!x)}
                  enemyIds={state.enemyPickedIds.filter(Boolean) as string[]}
                  champ={champ}
                />
              ) : showBuild && buildChamp ? (
                <OverlayBuild championId={buildChamp} championName={champ(buildChamp)?.name ?? buildChamp} role={state.myRole as Role} allies={allyIds} enemies={state.enemyPickedIds} autoImport={cfg.autoImport && draftDone} />
              ) : (
                <>
                  {ladderMeta === null && <OverlayEmptyNotice kind="noLadder" />}
                  <RecList role={state.myRole} testid="overlay-picks" title={state.myRole ? t('ovl.picks', { role: ROLE_ES[state.myRole] }) + (cfg.recommendMode === 'engine' ? '' : ` · ${t(cfg.recommendMode === 'hybrid' ? 'ovl.mode.badge.hybrid' : cfg.recommendMode === 'evidence' ? 'ovl.mode.badge.evidence' : 'ovl.mode.badge.winrate')}`) : t('overlay.rec.noRole')} recs={state.myRole ? pickRecs : []} emptyText={!state.myRole ? t('overlay.rec.noRole') : basePickResult.failed ? t('ovl.data.error') : champsFailed && champions.length === 0 ? t('ovl.data.error') : undefined} champ={champ} personal={profile.hasData} hint={state.enemyPickCount < 5 ? t('ovl.pending', { n: 5 - state.enemyPickCount }) : ''} cfg={cfg} profile={profile} collapsed={cfg.collapsePicks} onToggle={toggleCollapsePicks} ladderByChamp={ladderByChamp} blindByChamp={blindByChamp} ladderNotice={ladderNotice} recommendMode={cfg.recommendMode} engineRanks={basePickResult.engineRanks} />
                  {bansOpen && <RecList testid="overlay-bans-recs" title={t('ovl.bans')} recs={banRecs} emptyText={banRecResult.failed || (champsFailed && champions.length === 0) ? t('ovl.data.error') : undefined} champ={champ} personal={false} hint="" cfg={cfg} profile={profile} isBan collapsed={cfg.collapseBans} onToggle={toggleCollapseBans} />}
                </>
              )}
            </>
          )}
        </div>
      </div>
    </main>
  );
}
