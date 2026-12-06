/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useTranslation } from "../i18n";
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useAccessibleDialog } from '../hooks/useAccessibleDialog';
import {
  X,
  ChevronLeft,
  ChevronRight,
  Clock,
  Shield,
  Swords,
  CheckCircle2,
  AlertTriangle,
  GitCompare,
  Copy,
  Check,
} from 'lucide-react';
import {
  Champion,
  DRAFT_ORDER,
  DraftDecisionHistoryItem,
  DraftState,
  Role,
} from '../types';
import { getChampIconUrl, handleChampIconError } from '../services/lolService';
import {
  buildBoardStateAtTurn,
  evaluateContextualBan,
} from '../utils/banEvaluationEngine';
import { computeOverallValue } from '../types/draftEvidence';
import {
  computeReplayTurnSnapshot,
  formatReplaySlotRole,
  resolveReplayActedChampion,
} from '../utils/replaySnapshot';

import CounterfactualPanel from './CounterfactualPanel';

interface DraftReplayModalProps {
  isOpen: boolean;
  onClose: () => void;
  draft: DraftState | null;
  decisionLogs: DraftDecisionHistoryItem[];
  allChampions: Champion[];
}

export default function DraftReplayModal({
  isOpen,
  onClose,
  draft,
  decisionLogs,
  allChampions,
}: DraftReplayModalProps) {
  const { t } = useTranslation();
  const maxTurn = Math.min(DRAFT_ORDER.length - 1, Math.max(0, (draft?.turnIndex || 1) - 1));
  const [step, setStep] = useState<number>(maxTurn);
  const [copiedTurn, setCopiedTurn] = useState<boolean>(false);

  const clampedStep = Math.max(0, Math.min(maxTurn, step));

  const modalRef = useRef<HTMLDivElement | null>(null);
  useAccessibleDialog({
    isOpen,
    onClose,
    containerRef: modalRef,
  });

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      if (e.key === 'ArrowLeft') setStep((s) => Math.max(0, s - 1));
      else if (e.key === 'ArrowRight') setStep((s) => Math.min(maxTurn, s + 1));
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, maxTurn]);

  const boardAtTurn = useMemo(() => {
    if (!draft) return null;
    // State visible immediately up to & including clampedStep
    return buildBoardStateAtTurn(draft, clampedStep + 1);
  }, [draft, clampedStep]);

  const boardBeforeTurn = useMemo(() => {
    if (!draft) return null;
    return buildBoardStateAtTurn(draft, clampedStep);
  }, [draft, clampedStep]);

  const turnMeta = DRAFT_ORDER[clampedStep];

  const logEntry = useMemo(
    () => decisionLogs.find((d) => d.turnIndex === clampedStep) || null,
    [decisionLogs, clampedStep]
  );

  // Determine which champion was acted at clampedStep chronologically without leaking unconfirmed roles
  const actedChampion = useMemo(
    () =>
      resolveReplayActedChampion({
        boardAtTurn,
        turnMeta,
        step: clampedStep,
        logEntry,
      }),
    [boardAtTurn, turnMeta, clampedStep, logEntry]
  );

  const banContextualEval = useMemo(() => {
    if (!boardBeforeTurn || !actedChampion || !turnMeta || turnMeta.type !== 'BAN') return null;
    if (logEntry?.banFeedback) return logEntry.banFeedback;
    return evaluateContextualBan({
      bannedChampId: actedChampion.championId,
      turnIndex: clampedStep,
      banningSide: turnMeta.side,
      playerSide: draft?.playerSide || 'BLUE',
      stateAtBanTime: boardBeforeTurn,
      allChampions,
      finalDraftState: draft || undefined,
    });
  }, [boardBeforeTurn, actedChampion, turnMeta, logEntry, clampedStep, draft, allChampions]);

  // Zero-hindsight strategic reconstruction using ONLY boardAtTurn / boardBeforeTurn
  const strategicTurnSnapshot = useMemo(
    () =>
      computeReplayTurnSnapshot({
        boardAtTurn,
        boardBeforeTurn,
        turnMeta,
        actedChampion,
        logEntry,
        allChampions,
      }),
    [boardAtTurn, boardBeforeTurn, turnMeta, actedChampion, logEntry, allChampions]
  );

  if (!isOpen || !draft || !boardAtTurn) return null;

  const overallScore =
    logEntry && typeof logEntry.laneValue === 'number' && typeof logEntry.compositionValue === 'number'
      ? computeOverallValue(logEntry.laneValue, logEntry.compositionValue)
      : logEntry?.score;

  const handleCopyTurnSummary = () => {
    const bluePicksStr = boardAtTurn.bluePicks.filter(p => p.championId).map(p => `${p.championId} (${formatReplaySlotRole(p)})`).join(', ') || 'Ninguno';
    const redPicksStr = boardAtTurn.redPicks.filter(p => p.championId).map(p => `${p.championId} (${formatReplaySlotRole(p)})`).join(', ') || 'Ninguno';
    const md = [
      `### Replay Draft — Turno ${clampedStep + 1}/${maxTurn + 1} (${turnMeta?.label || ''})`,
      actedChampion ? `- **Acción:** ${turnMeta?.side === 'BLUE' ? t('modals.replay.blue') : t('modals.replay.red')} ${turnMeta?.type} **${actedChampion.championId}**` : '',
      `- **Bans Azul:** ${boardAtTurn.blueBans.filter(Boolean).join(', ') || '—'}`,
      `- **Bans Rojo:** ${boardAtTurn.redBans.filter(Boolean).join(', ') || '—'}`,
      `- **Picks Azul:** ${bluePicksStr}`,
      `- **Picks Rojo:** ${redPicksStr}`,
      strategicTurnSnapshot ? `- **Identidad:** ${strategicTurnSnapshot.stateAfter.identity.primaryIdentity} (E ${strategicTurnSnapshot.stateAfter.tempo.earlyScore} / M ${strategicTurnSnapshot.stateAfter.tempo.midScore} / L ${strategicTurnSnapshot.stateAfter.tempo.lateScore})` : '',
      strategicTurnSnapshot?.pickDelta ? `- **Cambio estratégico:** ${strategicTurnSnapshot.pickDelta.whatChanged} (ΔGlobal ${strategicTurnSnapshot.pickDelta.deltaOverall > 0 ? '+' : ''}${strategicTurnSnapshot.pickDelta.deltaOverall})` : '',
      banContextualEval ? `- **Evaluación Ban:** ${banContextualEval.classification} — ${banContextualEval.inferredMotivation}` : '',
    ].filter(Boolean).join('\n');
    navigator.clipboard?.writeText(md).then(() => {
      setCopiedTurn(true);
      setTimeout(() => setCopiedTurn(false), 1800);
    }).catch(() => {});
  };

  return (
    <div
      id="draft-replay-modal"
      role="dialog"
      aria-modal="true"
      aria-label={t("modals.replay.title")}
      className="fixed inset-0 z-[110] flex items-center justify-center p-3 sm:p-6 bg-black/85 backdrop-blur-md"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div ref={modalRef} tabIndex={-1} className="w-full max-w-5xl max-h-[92vh] bg-lo-deep border border-lo-gold/30 rounded-2xl shadow-2xl flex flex-col overflow-hidden text-lo-beige">
        {/* Header */}
        <div className="px-6 py-4 border-b border-lo-gold/20 flex items-center justify-between bg-black/30 shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center text-emerald-300">
              <Clock className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-lg font-serif italic text-lo-gold">
                {t("modals.replay.heading")}
              </h2>
              <p className="text-[10px] font-mono uppercase tracking-widest text-lo-silver/70">
                {t("modals.replay.subtitle")}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleCopyTurnSummary}
              className="px-2.5 py-1.5 rounded-lg bg-white/5 border border-white/15 hover:border-lo-gold/50 text-[11px] font-mono text-lo-silver hover:text-lo-gold flex items-center gap-1.5 transition-colors cursor-pointer"
              title={t("modals.replay.copyTitle")}
            >
              {copiedTurn ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
              {copiedTurn ? t('modals.replay.copied') : t('modals.replay.copyTurn')}
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Cerrar replay del draft"
              className="p-2 rounded-full hover:bg-white/10 text-lo-silver transition-colors"
              title="Cerrar replay (Esc)"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-5 space-y-5 custom-scrollbar">
          {/* Timeline scrubber */}
          <div className="bg-white/[0.03] border border-white/10 rounded-2xl p-4 space-y-3">
            <div className="flex items-center justify-between gap-3">
              <button
                onClick={() => setStep((s) => Math.max(0, s - 1))}
                disabled={clampedStep <= 0}
                className="px-3 py-1.5 rounded-lg bg-white/5 border border-white/15 text-xs font-mono flex items-center gap-1 disabled:opacity-30 hover:bg-white/10"
              >
                <ChevronLeft className="w-4 h-4" /> {t("modals.replay.prev")}
              </button>
              <div className="text-center">
                <div className="text-xs font-mono font-bold text-lo-gold uppercase tracking-wider">
                  {t("modals.replay.turnHeader", { step: clampedStep + 1, total: maxTurn + 1, label: turnMeta?.label || 'FIN', side: turnMeta?.side === 'BLUE' ? t('modals.replay.blue') : t('modals.replay.red'), type: turnMeta?.type ?? '' })}
                </div>
                <div className="text-[10px] text-lo-silver/70">
                  {t("modals.replay.scrubHint")}
                </div>
              </div>
              <button
                onClick={() => setStep((s) => Math.min(maxTurn, s + 1))}
                disabled={clampedStep >= maxTurn}
                className="px-3 py-1.5 rounded-lg bg-white/5 border border-white/15 text-xs font-mono flex items-center gap-1 disabled:opacity-30 hover:bg-white/10"
              >
                {t("modals.replay.next")} <ChevronRight className="w-4 h-4" />
              </button>
            </div>

            <input
              type="range"
              min={0}
              max={maxTurn}
              value={clampedStep}
              onChange={(e) => setStep(Number(e.target.value))}
              className="w-full accent-[#c8aa6e]"
            />

            <div className="flex gap-1 overflow-x-auto pb-1">
              {DRAFT_ORDER.slice(0, maxTurn + 1).map((t, i) => (
                <button
                  key={i}
                  onClick={() => setStep(i)}
                  className={`px-2 py-1 rounded text-[9px] font-mono border shrink-0 transition-all ${
                    i === clampedStep
                      ? 'bg-lo-gold text-lo-deep border-lo-gold font-bold'
                      : t.side === 'BLUE'
                      ? 'bg-lo-blue/10 border-lo-blue/30 text-[#00a3db]'
                      : 'bg-lo-red/10 border-lo-red/30 text-[#ee5a5a]'
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>
          </div>

          {/* Snapshot Board at Turn */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="bg-lo-blue/[0.06] border border-lo-blue/25 rounded-2xl p-4 space-y-2">
              <div className="text-[10px] font-mono uppercase tracking-widest text-[#00a3db] font-bold">
                Estado Azul hasta Turno {clampedStep + 1}
              </div>
              <div className="flex flex-wrap gap-1.5">
                {boardAtTurn.blueBans.map((b, i) => (
                  <span
                    key={i}
                    className="px-2 py-0.5 rounded bg-black/40 border border-white/10 text-[10px] text-lo-silver line-through"
                  >
                    {b}
                  </span>
                ))}
              </div>
              <div className="space-y-1.5 pt-1">
                {boardAtTurn.bluePicks.map((p, i) => (
                  <div
                    key={i}
                    className="flex items-center gap-2 p-2 rounded-lg bg-black/35 border border-white/10"
                  >
                    {p.championId && (
                      <img
                        src={getChampIconUrl(p.championId)}
                        alt={p.championId}
                        referrerPolicy="no-referrer"
                        onError={(e) => handleChampIconError(e, p.championId!)}
                        className="w-7 h-7 rounded border border-lo-blue/40"
                      />
                    )}
                    <span className="text-xs font-bold text-lo-beige">{p.championId}</span>
                    <span className="text-[10px] font-mono text-[#00a3db] ml-auto">
                      {formatReplaySlotRole(p)}
                    </span>
                  </div>
                ))}
              </div>
            </div>

            <div className="bg-lo-red/[0.06] border border-lo-red/25 rounded-2xl p-4 space-y-2">
              <div className="text-[10px] font-mono uppercase tracking-widest text-[#ee5a5a] font-bold">
                Estado Rojo hasta Turno {clampedStep + 1}
              </div>
              <div className="flex flex-wrap gap-1.5">
                {boardAtTurn.redBans.map((b, i) => (
                  <span
                    key={i}
                    className="px-2 py-0.5 rounded bg-black/40 border border-white/10 text-[10px] text-lo-silver line-through"
                  >
                    {b}
                  </span>
                ))}
              </div>
              <div className="space-y-1.5 pt-1">
                {boardAtTurn.redPicks.map((p, i) => (
                  <div
                    key={i}
                    className="flex items-center gap-2 p-2 rounded-lg bg-black/35 border border-white/10"
                  >
                    {p.championId && (
                      <img
                        src={getChampIconUrl(p.championId)}
                        alt={p.championId}
                        referrerPolicy="no-referrer"
                        onError={(e) => handleChampIconError(e, p.championId!)}
                        className="w-7 h-7 rounded border border-lo-red/40"
                      />
                    )}
                    <span className="text-xs font-bold text-lo-beige">{p.championId}</span>
                    <span className="text-[10px] font-mono text-[#ee5a5a] ml-auto">
                      {formatReplaySlotRole(p)}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {draft && actedChampion && (
            <CounterfactualPanel draft={draft} turnIndex={clampedStep} champions={allChampions} />
          )}

          {/* Turn Action Analysis */}
          {actedChampion && (
            <div className="bg-white/[0.03] border border-lo-gold/30 rounded-2xl p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-3 pb-2 border-b border-white/10">
                <div className="flex items-center gap-3">
                  <img
                    src={getChampIconUrl(actedChampion.championId)}
                    alt={actedChampion.championId}
                    referrerPolicy="no-referrer"
                    onError={(e) => handleChampIconError(e, actedChampion.championId)}
                    className="w-11 h-11 rounded-xl border border-lo-gold/40"
                  />
                  <div>
                    <div className="text-sm font-serif italic text-lo-gold">
                      {t("modals.replay.action", { label: turnMeta?.label ?? "", type: turnMeta?.type ?? "", champion: actedChampion.championId })}
                      {turnMeta?.type === 'PICK'
                        ? actedChampion.roleConfirmed && actedChampion.role
                          ? ` (${actedChampion.role})`
                          : ' (Rol sin confirmar)'
                        : ''}
                    </div>
                    <div className="text-[10px] font-mono text-lo-silver/70 uppercase flex flex-wrap items-center gap-2">
                      <span>Ejecutado por: {actedChampion.actor === 'USER' ? 'Jugador' : actedChampion.actor}</span>
                      {(() => {
                        const ev = draft.timeline?.find(
                          (e) =>
                            e.turnNumber === clampedStep + 1 &&
                            e.championId.toLowerCase() === actedChampion.championId.toLowerCase()
                        );
                        const swaps = draft.timeline?.filter(
                          (e) =>
                            e.actionType === 'ROLE_SWAP' &&
                            e.championId.toLowerCase() === actedChampion.championId.toLowerCase()
                        );
                        if (!ev && (!swaps || swaps.length === 0)) return null;
                        return (
                          <>
                            {ev?.provisionalRole && ev.finalRole && ev.provisionalRole !== ev.finalRole && (
                              <span className="px-1.5 py-0.5 rounded bg-amber-500/15 border border-amber-500/30 text-amber-300">
                                Flex: {ev.provisionalRole} → {ev.finalRole}
                              </span>
                            )}
                            {typeof ev?.confidence === 'number' && ev.actionType === 'PICK' && (
                              <span className="px-1.5 py-0.5 rounded bg-white/5 border border-white/15 text-lo-silver">
                                Confianza rol: {ev.confidence}%
                              </span>
                            )}
                            {swaps && swaps.length > 0 && (
                              <span className="px-1.5 py-0.5 rounded bg-cyan-500/15 border border-cyan-500/30 text-cyan-300">
                                Swap manual: {swaps[swaps.length - 1].provisionalRole} → {swaps[swaps.length - 1].finalRole}
                              </span>
                            )}
                          </>
                        );
                      })()}
                    </div>
                  </div>
                </div>

                {typeof overallScore === 'number' && (
                  <div className="flex items-center gap-2 text-xs font-mono">
                    {typeof logEntry?.laneValue === 'number' && (
                      <span className="px-2 py-1 rounded bg-amber-500/10 border border-amber-500/30 text-amber-300 flex items-center gap-1">
                        <Swords className="w-3 h-3" /> {t("modals.replay.lane", { value: logEntry.laneValue })}
                      </span>
                    )}
                    {typeof logEntry?.compositionValue === 'number' && (
                      <span className="px-2 py-1 rounded bg-cyan-500/10 border border-cyan-500/30 text-cyan-300 flex items-center gap-1">
                        <Shield className="w-3 h-3" /> {t("modals.replay.comp", { value: logEntry.compositionValue })}
                      </span>
                    )}
                    <span className="px-2.5 py-1 rounded bg-lo-gold/15 border border-lo-gold/40 text-lo-gold font-bold">
                      Global: {overallScore}/100
                    </span>
                  </div>
                )}
              </div>

              {logEntry?.insight && (
                <div className="space-y-2 text-xs">
                  <div className="p-3 rounded-xl bg-black/35 border border-white/10">
                    <span className="text-[10px] font-mono uppercase text-lo-gold block mb-0.5">
                      Lectura de ese turno ({logEntry.insight.verdict})
                    </span>
                    <p className="text-lo-beige/90">{logEntry.insight.keyReason}</p>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <div className="p-2.5 rounded-xl bg-emerald-500/[0.06] border border-emerald-500/20">
                      <div className="flex items-center gap-1 text-[10px] font-mono uppercase text-emerald-300 mb-0.5">
                        <CheckCircle2 className="w-3 h-3" /> {t("modals.replay.keyHit")}
                      </div>
                      <p className="text-lo-beige/85">{logEntry.insight.whatYouSawRight}</p>
                    </div>
                    <div className="p-2.5 rounded-xl bg-amber-500/[0.06] border border-amber-500/20">
                      <div className="flex items-center gap-1 text-[10px] font-mono uppercase text-amber-300 mb-0.5">
                        <AlertTriangle className="w-3 h-3" /> {t("modals.replay.blindSpot")}
                      </div>
                      <p className="text-lo-beige/85">{logEntry.insight.whatYouMissed}</p>
                    </div>
                  </div>
                </div>
              )}

              {banContextualEval && (
                <div className="space-y-2 text-xs">
                  <div className="flex flex-wrap gap-2 text-[10px] font-mono">
                    <span className="px-2 py-0.5 rounded bg-lo-gold/10 border border-lo-gold/30 text-lo-gold">
                      {t("modals.replay.classification", { value: banContextualEval.classification })}
                    </span>
                    <span className="px-2 py-0.5 rounded bg-white/5 border border-white/15 text-lo-silver">
                      Eficiencia: {banContextualEval.efficiency}
                    </span>
                  </div>
                  <p className="text-lo-beige/90">{banContextualEval.inferredMotivation}</p>
                  <p className="text-[11px] text-lo-silver/80 italic">
                    Contexto exacto al Turno {clampedStep + 1}:{' '}
                    {banContextualEval.temporalContext.inferableAtBanTime}
                  </p>
                </div>
              )}

              {strategicTurnSnapshot && (
                <div className="pt-3 border-t border-white/10 space-y-2.5 text-xs">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5 text-[10px] font-mono font-bold uppercase tracking-wider text-lo-gold">
                      <GitCompare className="w-3.5 h-3.5" />
                      {t("modals.replay.strategicReading", { step: clampedStep + 1 })}
                    </div>
                    <div className="text-[10px] font-mono text-lo-silver/85 tabular-nums">
                      Identidad: <strong className="text-lo-beige">{strategicTurnSnapshot.stateAfter.identity.primaryIdentity}</strong>
                      {' · '}E {strategicTurnSnapshot.stateAfter.tempo.earlyScore} / M {strategicTurnSnapshot.stateAfter.tempo.midScore} / L {strategicTurnSnapshot.stateAfter.tempo.lateScore}
                    </div>
                  </div>

                  {strategicTurnSnapshot.pickDelta && (
                    <div className="bg-black/30 border border-white/10 rounded-xl p-3 space-y-2">
                      <div className="flex flex-wrap items-center justify-between gap-2 text-[10px] font-mono tabular-nums">
                        <span className="text-lo-beige/90">{strategicTurnSnapshot.pickDelta.whatChanged}</span>
                        <div className="flex items-center gap-2 shrink-0">
                          <span className={strategicTurnSnapshot.pickDelta.deltaComp >= 0 ? 'text-emerald-300' : 'text-rose-300'}>
                            Δ Comp {strategicTurnSnapshot.pickDelta.deltaComp > 0 ? `+${strategicTurnSnapshot.pickDelta.deltaComp}` : strategicTurnSnapshot.pickDelta.deltaComp}
                          </span>
                          <span className={strategicTurnSnapshot.pickDelta.deltaOverall >= 0 ? 'text-lo-gold font-bold' : 'text-rose-300 font-bold'}>
                            Δ Global {strategicTurnSnapshot.pickDelta.deltaOverall > 0 ? `+${strategicTurnSnapshot.pickDelta.deltaOverall}` : strategicTurnSnapshot.pickDelta.deltaOverall}
                          </span>
                        </div>
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-[11px]">
                        <div className="text-lo-silver/85">
                          <strong className="text-amber-300 uppercase font-mono text-[9px] block">{t("modals.replay.opportunityClosed")}</strong>
                          {strategicTurnSnapshot.pickDelta.opportunityClosed}
                        </div>
                        <div className="text-lo-silver/85">
                          <strong className="text-rose-300 uppercase font-mono text-[9px] block">{t("modals.replay.rivalResponse")}</strong>
                          {strategicTurnSnapshot.pickDelta.enemyBestResponseNow}
                        </div>
                      </div>
                      <div className="text-[10.5px] text-emerald-300">
                        Prioridad inmediata: {strategicTurnSnapshot.pickDelta.highestPriorityNextPick}
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
