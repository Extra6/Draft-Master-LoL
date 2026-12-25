/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * Decision Center — superficie del Competitive Draft Decision Engine.
 * Tres niveles: vista táctica (≈5 s), detalle estratégico y evidencia técnica (expandibles).
 * Todo se calcula localmente; no se envía nada a servicios externos.
 */

import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Brain, Check, Copy, GitCompare, Loader2, Search, ShieldAlert, Target } from 'lucide-react';
import { Champion, DraftState, Role, Side } from '../types';
import InteractionsPanel from './InteractionsPanel';
import { getChampIconUrl, handleChampIconError } from '../services/lolService';
import { getChampionRoleProfile } from '../utils/championRoles';
import {
  ComparisonReport,
  DecisionReport,
  SearchPresetId,
  compareCandidates,
  recommendDecisionAsync,
  buildTacticalView,
} from '../engines/decision';
import type { SandboxDecisionContext } from '../teamPrep/types';
import { sortChamps, CHAMP_SORT_KEYS, type ChampSortKey } from '../utils/championListSort';
import { ladderRole, ladderMatchup } from '../utils/ladderMeta';
import { loadLadderRelations } from '../utils/ladderRelations';
import { computeBlindPickSafety } from '../companion/blindPickSafety';
import { computeEvidenceScore, ladderEvidenceLookup, reorderByEvidence } from '../companion/recommendMode';
import { useTranslation, type TranslationKey } from '../i18n';

export interface DecisionSelectionMeta {
  role?: Role;
  displacedRole?: Role;
}

interface Props {
  draft: DraftState;
  champions: Champion[];
  /** Turno forzado (modo libre / sandbox / competitivo). */
  forcedTurn?: { side: Side; type: 'PICK' | 'BAN' } | null;
  onlyRole?: Role | null;
  /** Ejecutar automáticamente cuando cambia el estado. */
  autoRun: boolean;
  /** Modo Competitivo en vivo: roles rivales ocultos/flex, maestría activa y picks flex del equipo. */
  competitiveMode?: boolean;
  /** Modo Guiado / vs IA: guía permanente con profundidad máxima, foco de rol, maestría configurable y ramas flex rivales. */
  guidedMode?: boolean;
  /** Sandbox sin espacio activo: no hay decisión que calcular, solo lectura del tablero. */
  idle?: boolean;
  /** Contexto causal opcional proveniente de Team Prep (pools, scouting rival y Fearless). */
  teamPrep?: SandboxDecisionContext;
  onSelectChampion?: (champ: Champion, roleMeta?: DecisionSelectionMeta) => void;
  onOpenTeamPrep?: () => void;
  onOpenSettings?: () => void;
}

const COMP_ROLES: ('ALL' | Role)[] = ['ALL', 'TOP', 'JUNGLE', 'MID', 'ADC', 'SUPPORT'];

const PRESETS: { id: SearchPresetId; labelKey: 'modals.decision.preset.fast' | 'modals.decision.preset.balanced' | 'modals.decision.preset.deep' }[] = [
  { id: 'RAPIDO', labelKey: 'modals.decision.preset.fast' },
  { id: 'EQUILIBRADO', labelKey: 'modals.decision.preset.balanced' },
  { id: 'PROFUNDO', labelKey: 'modals.decision.preset.deep' },
];

const CONF_STYLE: Record<string, string> = {
  ALTA: 'text-emerald-300',
  MEDIA: 'text-amber-300',
  BAJA: 'text-rose-300',
};
const TIMING_LABEL: Record<string, { textKey: 'modals.decision.timing.secureNow' | 'modals.decision.timing.deferIfWorthwhile' | 'modals.decision.timing.neutral'; cls: string }> = {
  ASEGURAR_AHORA: { textKey: 'modals.decision.timing.secureNow', cls: 'text-amber-300' },
  APLAZAR_SI_CONVIENE: { textKey: 'modals.decision.timing.deferIfWorthwhile', cls: 'text-cyan-300' },
  NEUTRO: { textKey: 'modals.decision.timing.neutral', cls: 'text-lo-silver' },
};

const fmt = (n: number) => (Math.round(n * 10) / 10).toString();

export default function DecisionCenter({
  draft,
  champions,
  forcedTurn,
  onlyRole,
  autoRun,
  competitiveMode,
  guidedMode,
  idle,
  teamPrep,
  onSelectChampion,
  onOpenTeamPrep,
  onOpenSettings,
}: Props) {
  const { t } = useTranslation();
  const [preset, setPreset] = useState<SearchPresetId>('EQUILIBRADO');
  const [competitiveRoleFilter, setCompetitiveRoleFilter] = useState<'ALL' | Role>('ALL');
  const [report, setReport] = useState<DecisionReport | null>(null);
  const [running, setRunning] = useState(false);
  const [progress, setProgress] = useState<string>('');
  const [compareIds, setCompareIds] = useState<string[]>([]);
  const [comparison, setComparison] = useState<ComparisonReport | null>(null);
  const [compareQuery, setCompareQuery] = useState('');
  const [compareSort, setCompareSort] = useState<ChampSortKey>('ALPHA');
  const [compareSortDesc, setCompareSortDesc] = useState(true);
  const [copiedBrief, setCopiedBrief] = useState(false);
  const [decisionMode, setDecisionMode] = useState<'evidence' | 'hybrid' | 'engine'>('engine');
  const [relReady, setRelReady] = useState(false);
  const token = useRef(0);

  useEffect(() => {
    let alive = true;
    loadLadderRelations().then(() => { if (alive) setRelReady(true); }).catch(() => {});
    return () => { alive = false; };
  }, []);

  const isAdvisorLiveMode = Boolean(competitiveMode || guidedMode);

  const effectiveOnlyRoles = isAdvisorLiveMode
    ? competitiveRoleFilter !== 'ALL'
      ? [competitiveRoleFilter]
      : undefined
    : onlyRole
      ? [onlyRole]
      : undefined;

  const stateSig = useMemo(
    () =>
      JSON.stringify([
        draft.bluePicks.map(p => [p.championId, p.role, p.isAssigned]),
        draft.redPicks.map(p => [p.championId, p.role, p.isAssigned]),
        draft.blueBans,
        draft.redBans,
        draft.fearlessLockedIds,
        draft.turnIndex,
        draft.playerSide,
        forcedTurn,
        onlyRole,
        isAdvisorLiveMode ? competitiveRoleFilter : null,
        Boolean(competitiveMode),
        Boolean(guidedMode),
        competitiveMode ? 'COMP_MAX' : guidedMode ? 'PROFUNDO' : preset,
        teamPrep?.signature || null,
      ]),
    [
      draft.bluePicks,
      draft.redPicks,
      draft.blueBans,
      draft.redBans,
      draft.fearlessLockedIds,
      draft.turnIndex,
      draft.playerSide,
      forcedTurn,
      onlyRole,
      competitiveMode,
      guidedMode,
      isAdvisorLiveMode,
      competitiveRoleFilter,
      preset,
      teamPrep?.signature,
    ]
  );

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && (compareQuery || compareIds.length > 0)) {
        setCompareQuery('');
        setCompareIds([]);
        setComparison(null);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [compareQuery, compareIds.length]);

  const run = async () => {
    const my = ++token.current;
    setRunning(true);
    setComparison(null);
    setProgress(t('modals.decision.progress.starting'));
    try {
      const rep = await recommendDecisionAsync(draft, champions, {
        preset: competitiveMode ? undefined : guidedMode ? 'PROFUNDO' : preset,
        forcedTurn: forcedTurn || undefined,
        onlyRoles: effectiveOnlyRoles,
        teamPrep,
        competitiveMode: Boolean(competitiveMode),
        onProgress: p => token.current === my && setProgress(t('modals.decision.progress.depth', { depth: p.depth, total: p.total })),
      });
      if (token.current === my) setReport(rep);
    } catch (e) {
      console.error('Decision engine error', e);
      if (token.current === my) setReport(null);
    } finally {
      if (token.current === my) {
        setRunning(false);
        setProgress('');
      }
    }
  };

  useEffect(() => {
    if (!isAdvisorLiveMode) {
      setCompetitiveRoleFilter('ALL');
    }
  }, [isAdvisorLiveMode]);

  useEffect(() => {
    if (!(isAdvisorLiveMode && autoRun)) {
      setReport(null);
    }
    setComparison(null);
    setCompareIds([]);
    if (!autoRun || idle) return;
    const h = setTimeout(run, isAdvisorLiveMode ? 180 : 250);
    return () => {
      clearTimeout(h);
      token.current++;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stateSig, autoRun, idle]);

  const champOf = (id: string) => champions.find(c => c.id.toLowerCase() === id.toLowerCase());

  const runCompare = (ids: string[]) => {
    if (ids.length < 2) {
      setComparison(null);
      return;
    }
    setComparison(
      compareCandidates(draft, ids, champions, {
        preset: competitiveMode ? undefined : guidedMode ? 'PROFUNDO' : preset,
        forcedTurn: forcedTurn || undefined,
        onlyRoles: effectiveOnlyRoles,
        teamPrep,
        competitiveMode: Boolean(competitiveMode),
      })
    );
  };

  const toggleCompare = (id: string) => {
    const next = compareIds.includes(id) ? compareIds.filter(x => x !== id) : [...compareIds, id].slice(-3);
    setCompareIds(next);
    runCompare(next);
  };

  const compareRoleCtx = effectiveOnlyRoles?.length === 1 ? effectiveOnlyRoles[0] : null;
  const matches = useMemo(() => {
    const q = compareQuery.trim().toLowerCase();
    if (q.length < 2) return [];
    const filtered = champions.filter(c => c.name.toLowerCase().includes(q) || c.id.toLowerCase().includes(q));
    return sortChamps(filtered, compareSort, compareSortDesc, compareRoleCtx).slice(0, 8);
  }, [champions, compareQuery, compareSort, compareSortDesc, compareRoleCtx]);

  if (idle) {
    return (
      <div className="mb-6 p-4 rounded-xl bg-lo-border/30 border border-lo-gold/25 space-y-3" id="decision-center">
        <div className="flex items-center gap-2 text-lo-gold text-xs font-semibold tracking-wide">
          <Brain className="w-4 h-4 shrink-0" /> Decision Center
        </div>
        <p className="text-[11px] text-lo-silver leading-relaxed">
          {t('modals.decision.idle')}
        </p>
        <InteractionsPanel draft={draft} perspective="BOTH" />
      </div>
    );
  }

  const best = report?.best || null;
  const bestChamp = best ? champOf(best.action.championId) : undefined;
  const bestTiming = best?.turnOrder ? TIMING_LABEL[best.turnOrder.timing] : null;
  const sideLabel = (s?: Side) => (s === 'BLUE' ? t('modals.decision.side.blue') : t('modals.decision.side.red'));
  const view = report ? buildTacticalView(report) : null;

  const ownSide: Side = forcedTurn?.side ?? draft.playerSide;
  const ownPicks = ownSide === 'BLUE' ? draft.bluePicks : draft.redPicks;
  const openOwnRoles = ownPicks.filter(p => !p.championId).map(p => p.role);
  const compRoleStates = new Map<
    Role,
    { status: 'OPEN' | 'FLEX_SWAP' | 'FIXED'; champId?: string; swapTargets: Role[] }
  >();
  if (isAdvisorLiveMode) {
    for (const r of COMP_ROLES) {
      if (r === 'ALL') continue;
      const slot = ownPicks.find(p => p.role === r && p.championId);
      if (!slot?.championId) {
        compRoleStates.set(r, { status: 'OPEN', swapTargets: [] });
      } else {
        const prof = getChampionRoleProfile(slot.championId);
        const swapTargets = openOwnRoles.filter(or => prof.plausibleRoles.includes(or));
        compRoleStates.set(r, {
          status: swapTargets.length > 0 ? 'FLEX_SWAP' : 'FIXED',
          champId: slot.championId,
          swapTargets,
        });
      }
    }
  }
  const activeFocusState =
    isAdvisorLiveMode && competitiveRoleFilter !== 'ALL' ? compRoleStates.get(competitiveRoleFilter) : undefined;
  const nextOwnTurnType = forcedTurn?.type ?? report?.turn?.type ?? 'PICK';

  return (
    <div className="mb-6 p-4 rounded-xl bg-lo-border/30 border border-lo-gold/25 space-y-4" id="decision-center">
      {/* Cabecera de control */}
      <div className="flex flex-wrap items-center gap-2 border-b border-white/10 pb-3">
        <Brain className="w-4 h-4 text-lo-gold shrink-0" />
        <h4 className="text-xs font-semibold tracking-wide text-lo-gold">
          {competitiveMode
            ? t('modals.decision.title.competitive')
            : guidedMode
              ? t('modals.decision.title.guided')
              : 'Decision Center'}
        </h4>
        {report && !running && (
          <span
            className="text-[10px] font-mono text-lo-silver/80 px-2 py-0.5 rounded bg-white/[0.04] border border-white/10 whitespace-nowrap"
            title={report.coverage.summary}
          >
            {t('modals.decision.depthShort', { done: report.coverage.completedDepth, requested: report.coverage.requestedDepth, ms: report.coverage.elapsedMs })}
          </span>
        )}
        <div className="ml-auto flex items-center gap-1.5">
          <div className="flex items-center rounded border border-white/15 overflow-hidden shrink-0" data-testid="decision-mode-selector">
            {([
              { id: 'evidence', key: 'modals.decision.mode.evidence' },
              { id: 'hybrid', key: 'modals.decision.mode.hybrid' },
              { id: 'engine', key: 'modals.decision.mode.engine' },
            ] as const).map((m) => (
              <button
                key={m.id}
                type="button"
                onClick={() => setDecisionMode(m.id)}
                className={`text-[10px] font-medium px-2 py-1 cursor-pointer whitespace-nowrap transition-colors ${
                  decisionMode === m.id ? 'bg-lo-gold/20 text-lo-gold' : 'text-lo-silver hover:text-white'
                }`}
              >
                {t(m.key)}
              </button>
            ))}
          </div>
          {isAdvisorLiveMode ? (
            <span
              className="text-[10px] font-mono px-2.5 py-1 rounded border border-emerald-400/30 bg-emerald-500/10 text-emerald-200 whitespace-nowrap shrink-0"
              title={t('modals.decision.maxDepthTitle')}
            >
              {t('modals.decision.maxDepthActive')}
            </span>
          ) : (
            PRESETS.map(p => (
              <button
                key={p.id}
                onClick={() => setPreset(p.id)}
                className={`text-[10px] font-medium px-2.5 py-1 rounded border cursor-pointer whitespace-nowrap shrink-0 transition-colors ${
                  preset === p.id ? 'border-lo-gold text-lo-gold bg-lo-gold/10' : 'border-white/15 text-lo-silver hover:text-white'
                }`}
              >
                {t(p.labelKey)}
              </button>
            ))
          )}
          {report && best && view && (
            <button
              type="button"
              onClick={() => {
                const lines = [
                  t(view.action === 'BAN' ? 'modals.decision.brief.banHeading' : 'modals.decision.brief.pickHeading', { champion: view.championName, role: view.role ? ` (${view.role})` : '' }),
                  t('modals.decision.brief.turn', { side: sideLabel(report.turn?.side), label: report.turn?.label || '', confidence: view.confidence.label }),
                  view.reasons.length ? t('modals.decision.brief.why', { list: view.reasons.join(' | ') }) : '',
                  view.alternatives.length ? t('modals.decision.brief.alternatives', { list: view.alternatives.map(a => `${a.championName}${a.role ? ` (${a.role})` : ''}`).join(', ') }) : '',
                  view.risk ? t('modals.decision.brief.risk', { risk: view.risk }) : '',
                  report.consequences?.rivalBranches?.length
                    ? t('modals.decision.brief.rivalBranches', { list: report.consequences.rivalBranches.map(b => `${b.championName} [${b.candidateRoles.map(cr => `${cr.role}: ${cr.impact}`).join(', ')}]`).join(' · ') })
                    : '',
                ].filter(Boolean).join('\n');
                navigator.clipboard?.writeText(lines).then(() => {
                  setCopiedBrief(true);
                  setTimeout(() => setCopiedBrief(false), 1800);
                }).catch(() => {});
              }}
              className="text-[10px] font-mono px-2.5 py-1 rounded border border-white/15 bg-white/[0.03] text-lo-silver hover:text-lo-gold hover:border-lo-gold/40 cursor-pointer flex items-center gap-1 whitespace-nowrap shrink-0 transition-colors"
              title={t('modals.decision.copyBriefTitle')}
            >
              {copiedBrief ? <Check className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3" />}
              {copiedBrief ? t('modals.decision.copied') : 'Brief'}
            </button>
          )}
          <button
            onClick={run}
            disabled={running}
            className="text-[10px] font-semibold px-3 py-1 rounded border border-lo-gold/50 text-lo-gold hover:bg-lo-gold/10 cursor-pointer disabled:opacity-50 flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors"
          >
            {running ? <Loader2 className="w-3 h-3 animate-spin" /> : <Target className="w-3 h-3" />}
            {running ? progress || t('modals.decision.analyzing') : t('modals.decision.analyze')}
          </button>
        </div>
      </div>

      {isAdvisorLiveMode && (
        <div className="space-y-1.5 pb-1.5 border-b border-white/5" data-testid="competitive-role-scope">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-1">
              <span className="text-[10px] font-mono text-lo-silver/80 mr-1">
                {nextOwnTurnType === 'BAN' ? t('modals.decision.focus.ownRoleBan') : t('modals.decision.focus.ownRole')}
              </span>
              {COMP_ROLES.map((r) => {
                const st = r === 'ALL' ? null : compRoleStates.get(r);
                const selected = competitiveRoleFilter === r;
                const suffix =
                  st?.status === 'FLEX_SWAP' ? ' ⇄' : st?.status === 'FIXED' ? ' ·' : '';
                const tip =
                  r === 'ALL'
                    ? t('modals.decision.focus.tipAll')
                    : st?.status === 'FLEX_SWAP'
                      ? t('modals.decision.focus.tipFlex', { role: r, champion: st.champId ?? '', targets: st.swapTargets.join('/') })
                      : st?.status === 'FIXED'
                        ? t('modals.decision.focus.tipFixed', { role: r, champion: st.champId ?? '' })
                        : t('modals.decision.focus.tipOpen', { role: r });
                return (
                  <button
                    key={r}
                    type="button"
                    title={tip}
                    onClick={() => setCompetitiveRoleFilter(r)}
                    className={`text-[10px] font-mono px-2 py-0.5 rounded border cursor-pointer whitespace-nowrap shrink-0 transition-colors ${
                      selected
                        ? 'border-lo-gold text-lo-gold bg-lo-gold/10'
                        : st?.status === 'FLEX_SWAP'
                          ? 'border-cyan-400/35 text-cyan-200/90 hover:border-cyan-300'
                          : st?.status === 'FIXED'
                            ? 'border-white/10 text-lo-silver/75 hover:text-white'
                            : 'border-white/10 text-lo-silver hover:text-white'
                    }`}
                  >
                    {r === 'ALL' ? t('modals.decision.focus.all') : `${r}${suffix}`}
                  </button>
                );
              })}
            </div>
            {(!teamPrep || !teamPrep.hasOwnData) && (
              <div className="text-[10px] text-amber-200/90 flex flex-wrap items-center gap-2">
                <span>{t('modals.decision.noOwnPools')}</span>
                {onOpenTeamPrep && (
                  <button
                    type="button"
                    onClick={onOpenTeamPrep}
                    className="underline text-lo-gold hover:text-white cursor-pointer whitespace-nowrap shrink-0"
                  >
                    {t('modals.decision.loadTeamPrep')}
                  </button>
                )}
                {onOpenSettings && (
                  <button
                    type="button"
                    onClick={onOpenSettings}
                    className="underline text-lo-silver hover:text-white cursor-pointer whitespace-nowrap shrink-0"
                  >
                    {t('modals.decision.preferences')}
                  </button>
                )}
              </div>
            )}
          </div>
          {activeFocusState?.status === 'FLEX_SWAP' && nextOwnTurnType === 'PICK' && (
            <p className="text-[10.5px] font-mono text-cyan-200/90">
              {t('modals.decision.focus.flexNote', { role: competitiveRoleFilter, champion: activeFocusState.champId ?? '', targets: activeFocusState.swapTargets.join('/') })}
            </p>
          )}
          {activeFocusState?.status === 'FIXED' && nextOwnTurnType === 'PICK' && (
            <p className="text-[10.5px] font-mono text-amber-200/85">
              {t('modals.decision.focus.fixedNote', { role: competitiveRoleFilter, champion: activeFocusState.champId ?? '' })}
            </p>
          )}
        </div>
      )}

      {!report && !running && (
        <p className="text-[11px] text-lo-silver leading-relaxed">
          {t('modals.decision.explainer')}
        </p>
      )}

      {report && !best && (
        <p className="text-[11px] text-lo-silver">{report.warnings[0] || t('modals.decision.noCandidates')}</p>
      )}

      {report && best && view && (
        <div className={`space-y-3 transition-opacity ${running && isAdvisorLiveMode ? 'opacity-70' : ''}`} data-testid="decision-tactical">
          <p className="text-[10.5px] font-mono text-lo-silver">
            {isAdvisorLiveMode && report.turn?.forced ? t('modals.decision.nextOwnTurn') : t('modals.decision.turn')}: {sideLabel(report.turn?.side)} · {report.turn?.type === 'PICK' ? 'Pick' : 'Ban'} {report.turn?.label}
            {' · '}
            <span className={CONF_STYLE[view.confidence.label]} title={report.confidence.reasons.join('\n')}>
              {t('modals.decision.confidence', { level: view.confidence.label })}
            </span>
          </p>

          {/* NIVEL 1 — Vista táctica */}
          <section aria-label={t('modals.decision.recommendationAria')} className="border-t border-white/10 pt-3 space-y-3">
            <div className="flex items-start gap-3">
              {bestChamp ? (
                <button
                  onClick={() =>
                    onSelectChampion?.(bestChamp, {
                      role: best.action.kind === 'PICK' ? best.action.role : undefined,
                      displacedRole: best.action.kind === 'PICK' ? best.action.displacedRole : undefined,
                    })
                  }
                  className="shrink-0 cursor-pointer"
                  title={t('modals.decision.selectChampion', { champion: view.championName })}
                >
                  <img key={bestChamp.id} src={getChampIconUrl(bestChamp.id)} alt={bestChamp.name} referrerPolicy="no-referrer" onError={(e) => handleChampIconError(e, bestChamp.id)} className="w-16 h-16 rounded-lg border-2 border-lo-gold/60 object-cover" />
                </button>
              ) : (
                <div className="w-16 h-16 rounded-lg border-2 border-lo-gold/60 bg-black/30 flex items-center justify-center text-sm font-semibold text-lo-gold shrink-0">
                  {view.championName.slice(0, 2)}
                </div>
              )}
              <div className="min-w-0 flex-1">
                <p className="text-[10px] font-semibold tracking-wider text-lo-silver">{view.action === 'BAN' ? t('modals.decision.banLabel') : t('modals.decision.recommendationLabel')}</p>
                <p className="text-xl font-bold text-lo-gold leading-tight">
                  {view.championName}
                  {view.role && <span className="ml-2 text-xs font-mono text-lo-silver align-middle">{view.role}{view.roleNote ? ` · ${view.roleNote}` : ''}</span>}
                </p>
                <p className="text-[11px] mt-0.5 tabular-nums">
                  {view.verdict === 'CLARA' && <span className="text-emerald-300">{view.informativeGap !== undefined ? t('modals.decision.verdict.clearGap', { gap: fmt(view.informativeGap) }) : t('modals.decision.verdict.clear')}</span>}
                  {view.verdict === 'LEVE' && <span className="text-lo-silver">{t('modals.decision.verdict.slight')}</span>}
                  {view.verdict === 'SIN_DIFERENCIA' && <span className="text-cyan-300">{t('modals.decision.verdict.none')}</span>}
                  {bestTiming && best.action.kind === 'PICK' && bestTiming.textKey !== 'modals.decision.timing.neutral' && <span className={bestTiming.cls}> · {t(bestTiming.textKey)}</span>}
                </p>
                {best.action.kind === 'PICK' && best.action.role && (() => {
                  const recId = best.action.championId;
                  const recRole = best.action.role;
                  const lr = ladderRole(recId, recRole);
                  const allySide = report.turn?.side === 'BLUE' ? draft.bluePicks : draft.redPicks;
                  const oppSide = report.turn?.side === 'BLUE' ? draft.redPicks : draft.bluePicks;
                  const laneOpp = oppSide.find((s) => s.role === recRole && s.isAssigned && s.championId)?.championId;
                  const lm = laneOpp ? ladderMatchup(recRole, recId, laneOpp) : null;
                  const alliesCtx = allySide
                    .filter((s) => s.championId && s.championId !== recId && s.role)
                    .map((s) => ({ championId: s.championId as string, role: s.role }));
                  const enemiesCtx = oppSide
                    .filter((s) => s.championId)
                    .map((s) => ({ championId: s.championId as string, role: s.isAssigned ? s.role : null }));
                  const evLookup = ladderEvidenceLookup({
                    blindScoreOf: (id, r) => (relReady ? computeBlindPickSafety(id, r)?.score ?? null : null),
                  });
                  const ev = computeEvidenceScore(
                    recId,
                    recRole,
                    { allies: alliesCtx, enemies: enemiesCtx, enemyPickCount: enemiesCtx.length },
                    evLookup,
                  );
                  const fmtPt = (n: number) => `${n >= 0 ? '+' : ''}${n.toFixed(2)}`;
                  const ptCls = (n: number) => (n > 0.15 ? 'text-emerald-300' : n < -0.15 ? 'text-rose-300' : 'text-lo-silver');
                  return (
                    <>
                      {(lr || lm) && (
                        <div data-testid="decision-empirical-ref" className="flex flex-wrap items-center gap-1.5 mt-1 text-[10px] font-mono tabular-nums">
                          {lr && (
                            <span className={`px-1.5 py-0.5 rounded border ${lr.winRate >= 0.51 ? 'text-emerald-300 border-emerald-500/30 bg-emerald-500/10' : lr.winRate <= 0.49 ? 'text-rose-300 border-rose-500/30 bg-rose-500/10' : 'text-lo-silver border-white/15 bg-white/5'}`}>
                              {t('modals.decision.empiricalWr', { wr: (lr.winRate * 100).toFixed(1), n: Math.round(lr.games) })}
                            </span>
                          )}
                          {lm && (
                            <span className={`px-1.5 py-0.5 rounded border ${lm.winRate >= 0.51 ? 'text-emerald-300 border-emerald-500/30 bg-emerald-500/10' : lm.winRate <= 0.49 ? 'text-rose-300 border-rose-500/30 bg-rose-500/10' : 'text-lo-silver border-white/15 bg-white/5'}`}>
                              {t('modals.decision.empiricalLane', { wr: (lm.winRate * 100).toFixed(1), n: Math.round(lm.games) })}
                            </span>
                          )}
                        </div>
                      )}
                      {ev.roleGames > 0 && (
                        <div data-testid="decision-evidence-breakdown" className="mt-1.5 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[10px] font-mono tabular-nums px-2 py-1 rounded border border-white/10 bg-black/25">
                          <span className="text-lo-silver/80">{t('modals.decision.evBreakdown.title')}:</span>
                          <span>{t('modals.decision.evBreakdown.role')} <b className={ptCls(ev.rolePts)}>{fmtPt(ev.rolePts)}</b></span>
                          <span>{t('modals.decision.evBreakdown.lane')} <b className={ptCls(ev.lanePts)}>{fmtPt(ev.lanePts)}</b></span>
                          <span>{t('modals.decision.evBreakdown.synergy')} <b className={ptCls(ev.synergyPts)}>{fmtPt(ev.synergyPts)}</b></span>
                          <span>{t('modals.decision.evBreakdown.cross')} <b className={ptCls(ev.crossPts)}>{fmtPt(ev.crossPts)}</b></span>
                          <span>{t('modals.decision.evBreakdown.blind')} <b className={ptCls(ev.blindPts)}>{fmtPt(ev.blindPts)}</b></span>
                          <span className="border-l border-white/15 pl-2">{t('modals.decision.evBreakdown.total')} <b className={ptCls(ev.totalEvidencePts)}>{fmtPt(ev.totalEvidencePts)}</b></span>
                        </div>
                      )}
                    </>
                  );
                })()}
              </div>
              <button
                onClick={() => toggleCompare(best.action.championId)}
                title={t('modals.decision.compare')}
                className={`shrink-0 p-1.5 rounded border cursor-pointer transition-colors ${compareIds.includes(best.action.championId) ? 'border-lo-gold text-lo-gold bg-lo-gold/10' : 'border-white/15 text-lo-silver hover:border-lo-silver'}`}
              >
                <GitCompare className="w-3.5 h-3.5" />
              </button>
            </div>

            {view.banNote && <p className="text-[11px] text-amber-300/95">{view.banNote}</p>}

            {view.flexSwapNote && (
              <p className="text-[11px] text-cyan-200/95 leading-snug" data-testid="decision-flex-swap">
                {view.flexSwapNote}
              </p>
            )}

            {view.teamPrepNote && (
              <p className="text-[11px] text-cyan-200/90 leading-snug tabular-nums" data-testid="decision-team-prep-note">
                {view.teamPrepNote}
              </p>
            )}

            {view.teamFlexSummary && (
              <div className="text-[11px] text-emerald-200/90 leading-snug space-y-0.5 tabular-nums" data-testid="decision-team-flex">
                <p>{view.teamFlexSummary}</p>
                {view.flexCoverage && view.flexCoverage.playersByRole.length > 0 && (
                  <p className="text-[10.5px] font-mono text-lo-silver">
                    {view.flexCoverage.playersByRole
                      .map((p) => {
                        const meta = [
                          p.gamesCount > 0 ? `${p.gamesCount}J` : p.manualTier || null,
                          p.masteryPoints && p.masteryPoints > 0 ? `${Math.round(p.masteryPoints / 1000)}k pts` : null,
                        ]
                          .filter(Boolean)
                          .join(', ');
                        return `${p.role} (${p.playerName || t('modals.decision.starter')}${meta ? ` · ${meta}` : ''})`;
                      })
                      .join(' · ')}
                  </p>
                )}
              </div>
            )}

            {teamPrep && (teamPrep.fearlessLockedIds.length > 0 || teamPrep.rivalUncertaintyNotes.length > 0) && (
              <p className="text-[10.5px] font-mono text-lo-silver/85 leading-snug">
                {teamPrep.fearlessLockedIds.length > 0
                  ? `${t('modals.decision.fearlessActive', { count: teamPrep.fearlessLockedIds.length })} `
                  : ''}
                {teamPrep.rivalUncertaintyNotes[0] || ''}
              </p>
            )}

            {view.reasons.length > 0 && (
              <div>
                <p className="text-[10.5px] font-semibold text-lo-gold">{t('modals.decision.why')}</p>
                <ul className="text-xs text-white/95 leading-snug list-disc pl-4 space-y-0.5">
                  {view.reasons.map((r, i) => <li key={i}>{r}</li>)}
                </ul>
              </div>
            )}

            {view.equivalenceNote && <p className="text-[11px] text-cyan-300/95 leading-snug">{view.equivalenceNote}</p>}

            {view.alternatives.length > 0 && (() => {
              const displayAlts = (() => {
                if (decisionMode === 'engine' || best.action.kind !== 'PICK' || !best.action.role) return view.alternatives;
                const allySide = report.turn?.side === 'BLUE' ? draft.bluePicks : draft.redPicks;
                const oppSide = report.turn?.side === 'BLUE' ? draft.redPicks : draft.bluePicks;
                const alliesCtx = allySide
                  .filter((s) => s.championId && s.role)
                  .map((s) => ({ championId: s.championId as string, role: s.role }));
                const enemiesCtx = oppSide
                  .filter((s) => s.championId)
                  .map((s) => ({ championId: s.championId as string, role: s.isAssigned ? s.role : null }));
                const evLookup = ladderEvidenceLookup({
                  blindScoreOf: (id, r) => (relReady ? computeBlindPickSafety(id, r)?.score ?? null : null),
                });
                const alpha = decisionMode === 'evidence' ? 1 : 0.75;
                const altRole = best.action.role;
                return reorderByEvidence(
                  view.alternatives.map((a, i) => ({ ...a, overallScore: 100 - i * 4 })),
                  altRole,
                  alpha,
                  { allies: alliesCtx, enemies: enemiesCtx, enemyPickCount: enemiesCtx.length },
                  evLookup,
                );
              })();
              return (
              <div aria-label={t('modals.decision.alternatives')}>
                <p className="text-[10px] font-semibold text-lo-gold">{displayAlts.length > 1 ? t('modals.decision.alternatives') : t('modals.decision.alternative')}</p>
                <div className="space-y-1">
                  {displayAlts.map(a => {
                    const ch = champOf(a.championId);
                    return (
                      <div key={a.championId + (a.role || '') + (a.displacedRole || '')} className="flex items-center gap-2 text-xs">
                        {ch && (
                          <button
                            onClick={() =>
                              onSelectChampion?.(ch, {
                                role: a.role as Role | undefined,
                                displacedRole: a.displacedRole as Role | undefined,
                              })
                            }
                            className="shrink-0 cursor-pointer"
                            title={t('modals.decision.selectChampion', { champion: a.championName })}
                          >
                            <img key={ch.id} src={getChampIconUrl(ch.id)} alt={ch.name} referrerPolicy="no-referrer" onError={(e) => handleChampIconError(e, ch.id)} className="w-7 h-7 rounded border border-white/15 object-cover" />
                          </button>
                        )}
                        <span className="min-w-0 flex-1 leading-snug">
                          <b className="text-white">{a.championName}</b>
                          {a.role && <span className="font-mono text-[10px] text-lo-silver"> {a.role}</span>}
                          {a.displacedRole && <span className="font-mono text-[10px] text-cyan-300"> ⇄{a.displacedRole}</span>}
                          {a.motive && <span className="text-white/80"> — {a.motive}</span>}
                        </span>
                        <button
                          onClick={() => toggleCompare(a.championId)}
                          title={t('modals.decision.compare')}
                          className={`shrink-0 p-1 rounded border cursor-pointer ${compareIds.includes(a.championId) ? 'border-lo-gold text-lo-gold bg-lo-gold/10' : 'border-white/15 text-lo-silver hover:border-lo-silver'}`}
                        >
                          <GitCompare className="w-3 h-3" />
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>
              );
            })()}

            <div>
              <p className="text-[10.5px] font-semibold text-amber-300">{t('modals.decision.risk')}</p>
              <p className="text-xs text-amber-200/95 leading-snug">{view.risk}</p>
            </div>

            {view.optionsLostIfSkipped && view.optionsLostIfSkipped.length > 0 && (
              <p className="text-[11px] text-amber-200/90 leading-snug tabular-nums" data-testid="decision-options-lost">
                <span className="font-semibold text-amber-300">{t('modals.decision.turnWindow')}</span> {view.optionsLostIfSkipped[0]}
              </p>
            )}

            {view.rivalThreat && (
              <p className="text-[11px] text-rose-300/95 leading-snug">
                <ShieldAlert className="inline w-3 h-3 mr-1" />
                {view.rivalThreat}
              </p>
            )}

            {isAdvisorLiveMode && ((view.rivalArchetypeProjection?.length ?? 0) > 0 || (view.exposedAllies?.length ?? 0) > 0) && (
              <div className="text-[11px] text-lo-silver leading-snug space-y-0.5 tabular-nums" data-testid="decision-competitive-outlook">
                {view.rivalArchetypeProjection && view.rivalArchetypeProjection.length > 0 && (
                  <p>
                    <span className="font-semibold text-white/85">{t('modals.decision.openRivalRead')}</span>{' '}
                    {view.rivalArchetypeProjection[0]}
                  </p>
                )}
                {view.exposedAllies && view.exposedAllies.length > 0 && (
                  <p className="text-amber-200/90">
                    <span className="font-semibold text-amber-300">{t('modals.decision.ownExposure')}</span>{' '}
                    {view.exposedAllies[0]}
                  </p>
                )}
              </div>
            )}

            {report.consequences?.rivalBranches && report.consequences.rivalBranches.length > 0 && (
              <div
                className="text-[10.5px] font-mono text-cyan-200/90 bg-cyan-500/5 border border-cyan-400/20 rounded px-2.5 py-1.5 space-y-0.5 tabular-nums"
                data-testid="decision-rival-ambiguity"
              >
                <p className="font-semibold text-cyan-300">{t('modals.decision.unconfirmedFlex')}</p>
                {report.consequences.rivalBranches.map((br) => (
                  <p key={br.championName} className="text-lo-silver leading-snug">
                    • <span className="text-white">{br.championName}</span>:{' '}
                    {br.candidateRoles.map((cr) => `${cr.role} (${cr.impact})`).join(' · ')}
                  </p>
                ))}
              </div>
            )}
          </section>

          {/* NIVEL 2 — Detalle estratégico */}
          <details className="border-t border-white/10 pt-2" data-testid="decision-strategic-detail">
            <summary className="cursor-pointer text-[11px] font-semibold text-lo-silver hover:text-white">{t('modals.decision.strategicDetail')}</summary>
            <div className="mt-2 grid md:grid-cols-2 gap-x-4 gap-y-2 text-[11px] text-white/85 leading-snug">
              {view.detail.map((d, i) => (
                <div key={i} className="space-y-0.5">
                  <p className="font-semibold text-lo-gold">{d.title}</p>
                  {d.lines.map((l, j) => <p key={j} className="tabular-nums">• {l}</p>)}
                </div>
              ))}
            </div>
          </details>

          {/* NIVEL 3 — Evidencia técnica */}
          <details className="border-t border-white/10 pt-2" data-testid="decision-technical-evidence">
            <summary className="cursor-pointer text-[11px] font-semibold text-lo-silver hover:text-white">{t('modals.decision.technicalEvidence')}</summary>
            <div className="mt-2 space-y-2 text-[10.5px] text-lo-silver leading-snug">
              {view.evidence.map((d, i) => (
                <div key={i} className="space-y-0.5">
                  <p className="font-semibold text-white/85">{d.title}</p>
                  {d.lines.map((l, j) => <p key={j} className="tabular-nums">• {l}</p>)}
                </div>
              ))}
            </div>
          </details>

          {/* Comparador directo */}
          <details className="border-t border-white/10 pt-2" open={compareIds.length > 0}>
            <summary className="cursor-pointer text-[11px] font-semibold text-lo-silver hover:text-white flex items-center gap-1.5">
              <GitCompare className="w-3.5 h-3.5 inline" /> {t('modals.decision.compareCandidates')}
            </summary>
            <div className="mt-2 space-y-2">
              <div className="flex items-center gap-1.5">
                <div className="relative flex-1">
                  <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-lo-silver" />
                  <input
                    value={compareQuery}
                    onChange={e => setCompareQuery(e.target.value)}
                    placeholder={t('modals.decision.addChampionPlaceholder')}
                    className="w-full bg-lo-deep/60 border border-lo-gray/50 rounded-lg py-1.5 pl-8 pr-3 text-[11px] focus:outline-none font-mono"
                  />
                  {matches.length > 0 && (
                    <div className="absolute z-20 mt-1 w-full bg-lo-deep border border-lo-gray/50 rounded-lg overflow-hidden max-h-48 overflow-y-auto" data-testid="decision-compare-matches">
                      {matches.map(c => (
                        <button key={c.id} onClick={() => { toggleCompare(c.id); setCompareQuery(''); }} className="block w-full text-left px-3 py-1.5 text-[11px] hover:bg-white/5 cursor-pointer">
                          {c.name}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
                <select
                  data-testid="decision-compare-sort"
                  value={compareSort}
                  onChange={e => { setCompareSort(e.target.value as ChampSortKey); setCompareSortDesc(true); }}
                  aria-label={t('board.sortBy')}
                  title={t('board.sortBy')}
                  className="bg-lo-deep/60 border border-lo-gray/50 rounded-lg py-1.5 px-2 text-[11px] font-mono text-lo-beige focus:outline-none"
                >
                  {CHAMP_SORT_KEYS.map(k => (
                    <option key={k} value={k}>{t(`board.sort.${k}` as TranslationKey)}</option>
                  ))}
                </select>
                <button
                  type="button"
                  data-testid="decision-compare-sort-dir"
                  onClick={() => setCompareSortDesc(d => !d)}
                  aria-label={t('board.reverseOrder')}
                  title={t('board.reverseOrder')}
                  className="bg-lo-deep/60 border border-lo-gray/50 rounded-lg py-1.5 px-2 text-[11px] font-mono text-lo-silver hover:text-lo-beige cursor-pointer"
                >
                  {compareSortDesc ? '↓' : '↑'}
                </button>
              </div>
              {compareIds.length > 0 && (
                <p className="text-[10px] font-mono text-lo-silver">{t('modals.decision.selected', { list: compareIds.map(id => champOf(id)?.name || id).join(' · ') })}</p>
              )}
              {comparison && comparison.compared.length > 0 && (
                <div className="space-y-1 text-[11px] tabular-nums">
                  <p className="text-lo-gold font-semibold">{comparison.verdict}</p>
                  {comparison.differences.map((d, i) => <p key={i} className="text-white/80">• {d}</p>)}
                </div>
              )}
            </div>
          </details>

          {report.warnings.length > 0 && <p className="text-[10.5px] text-amber-300">{report.warnings.join(' ')}</p>}
        </div>
      )}

      <InteractionsPanel draft={draft} perspective={report?.turn?.side ?? forcedTurn?.side ?? draft.playerSide} />
    </div>
  );
}
