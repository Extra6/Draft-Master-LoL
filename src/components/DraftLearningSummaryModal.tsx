/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useTranslation } from "../i18n";
import React, { useRef } from "react";
import { useAccessibleDialog } from "../hooks/useAccessibleDialog";
import {
  GraduationCap,
  Trophy,
  AlertTriangle,
  Lightbulb,
  Repeat,
  X,
  Sparkles,
  CheckCircle2,
  TrendingUp,
  Target,
  Compass,
  Swords,
} from "lucide-react";
import { DraftLearningSummary, DraftDecisionHistoryItem, DraftTimelineEvent } from "../types";
import { getChampIconUrl, handleChampIconError } from "../services/lolService";

interface DraftLearningSummaryModalProps {
  isOpen: boolean;
  summary: DraftLearningSummary | null;
  history?: DraftDecisionHistoryItem[];
  timeline?: DraftTimelineEvent[];
  isLoading: boolean;
  onClose: () => void;
  onStartNewDraft?: () => void;
}

export default function DraftLearningSummaryModal({
  isOpen,
  summary,
  history = [],
  timeline = [],
  isLoading,
  onClose,
  onStartNewDraft,
}: DraftLearningSummaryModalProps) {
  const { t } = useTranslation();
  const modalRef = useRef<HTMLDivElement | null>(null);
  useAccessibleDialog({
    isOpen,
    onClose,
    containerRef: modalRef,
  });

  if (!isOpen) return null;

  const isSimulationOnly = summary?.sessionMode === "SIMULATION_ONLY";
  const hasScore = !isSimulationOnly && typeof summary?.overallDraftValue === "number";
  const score = hasScore ? summary!.overallDraftValue! : null;
  const scoreColor =
    score === null
      ? "text-lo-silver border-white/20 bg-white/5"
      : score >= 85
      ? "text-emerald-400 border-emerald-500/40 bg-emerald-500/10"
      : score >= 70
      ? "text-lo-gold border-lo-gold/40 bg-lo-gold/10"
      : score >= 50
      ? "text-amber-400 border-amber-500/40 bg-amber-500/10"
      : "text-rose-400 border-rose-500/40 bg-rose-500/10";

  return (
    <div
      id="draft-learning-summary-modal"
      role="dialog"
      aria-modal="true"
      aria-label={t("modals.learning.heading")}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className="fixed inset-0 z-[160] flex items-center justify-center p-4 bg-black/85 backdrop-blur-md overflow-y-auto animate-in fade-in"
    >
      <div ref={modalRef} tabIndex={-1} className="relative w-full max-w-4xl bg-lo-deep/95 border-2 border-lo-gold/40 rounded-3xl p-6 lg:p-8 shadow-[0_0_60px_rgba(0,0,0,0.9)] max-h-[92vh] overflow-y-auto custom-scrollbar space-y-6">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-lo-gold/20 pb-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-lo-gold/15 border border-lo-gold/40 flex items-center justify-center text-lo-gold shadow-[0_0_15px_rgba(155, 140, 255,0.2)]">
              <GraduationCap className="w-5 h-5" />
            </div>
            <div>
              <div className="text-[10px] font-mono uppercase tracking-[0.25em] text-lo-gold font-bold">
                {t("modals.learning.postDraft")}
              </div>
              <h2 className="text-xl lg:text-2xl font-serif italic text-lo-beige">
                {t("modals.learning.heading")}
              </h2>
            </div>
          </div>

          <div className="flex items-center gap-4">
            {summary && (
              <div
                className={`px-4 py-1.5 rounded-xl border flex items-center gap-2 font-mono text-xs font-bold tabular-nums ${scoreColor}`}
              >
                {hasScore && score !== null ? (
                  <>
                    <span className="text-[10px] tracking-wider uppercase opacity-80 whitespace-nowrap">
                      {summary.sessionMode === "PARTIAL_USER"
                        ? t("modals.learning.partial", { done: summary.userActionCount ?? 0, total: summary.expectedUserActionCount ?? 10 })
                        : t("modals.learning.globalValue")}
                    </span>
                    <span className="text-base font-black">{score}/100</span>
                  </>
                ) : (
                  <span className="text-[10px] tracking-wider uppercase whitespace-nowrap">
                    {isSimulationOnly ? t("modals.learning.simNoScore") : t("modals.learning.noScore")}
                  </span>
                )}
              </div>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label={t("modals.learning.close")}
              className="p-2 hover:bg-white/5 rounded-full text-lo-silver hover:text-white transition-colors"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Loading State */}
        {isLoading && (
          <div className="py-20 flex flex-col items-center justify-center gap-4 text-center">
            <div className="w-12 h-12 border-2 border-lo-gold border-t-transparent rounded-full animate-spin" />
            <div className="text-xs font-mono uppercase tracking-widest text-lo-gold font-bold animate-pulse">
              {t("modals.learning.analyzing")}
            </div>
            <p className="text-xs text-lo-silver/75 font-serif italic max-w-md">
              {t("modals.learning.analyzingDetail")}
            </p>
          </div>
        )}

        {/* Content */}
        {!isLoading && summary && (
          <div className="space-y-6">
            {summary.sessionNotice && (
              <div className="p-4 rounded-2xl bg-amber-500/10 border border-amber-500/35 text-xs text-amber-200 leading-relaxed font-sans">
                {summary.sessionNotice}
              </div>
            )}

            {/* Key Takeaway Banner */}
            {summary.keyLesson && (
              <div className="p-5 rounded-2xl bg-gradient-to-r from-lo-gold/15 via-lo-gold/5 to-transparent border border-lo-gold/30 space-y-2">
                <div className="flex items-center gap-2 text-lo-gold font-mono text-[10px] font-bold uppercase tracking-widest">
                  <Sparkles className="w-4 h-4 text-lo-gold" />
                  {t("modals.learning.keyLesson")}
                </div>
                <p className="text-sm lg:text-base text-lo-beige font-serif italic leading-relaxed">
                  "{summary.keyLesson}"
                </p>
              </div>
            )}

            {/* Grid: Lo que hiciste bien vs Principales errores */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {/* Lo que hiciste bien */}
              <div className="p-5 rounded-2xl bg-emerald-500/10 border border-emerald-500/30 space-y-3">
                <div className="flex items-center gap-2 text-emerald-400 font-mono text-[11px] font-bold uppercase tracking-wider">
                  <CheckCircle2 className="w-4 h-4" />
                  {t("modals.learning.didWell")}
                </div>
                {summary.whatYouDidWell && summary.whatYouDidWell.length > 0 ? (
                  <ul className="space-y-2.5">
                    {summary.whatYouDidWell.map((item, idx) => (
                      <li key={idx} className="flex items-start gap-2.5 text-xs text-lo-silver/90 leading-relaxed font-sans">
                        <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 shrink-0 mt-1.5" />
                        <span>{item}</span>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="text-xs text-lo-silver/70 italic">
                    {isSimulationOnly
                      ? "Sin decisiones reales del usuario: no se atribuyen aciertos propios."
                      : "Sin aciertos individuales destacados en los turnos del usuario."}
                  </p>
                )}
              </div>

              {/* Principales errores */}
              <div className="p-5 rounded-2xl bg-rose-500/10 border border-rose-500/30 space-y-3">
                <div className="flex items-center gap-2 text-rose-400 font-mono text-[11px] font-bold uppercase tracking-wider">
                  <AlertTriangle className="w-4 h-4" />
                  {t("modals.learning.mainMistakes")}
                </div>
                {summary.keyMistakes && summary.keyMistakes.length > 0 ? (
                  <ul className="space-y-2.5">
                    {summary.keyMistakes.map((item, idx) => (
                      <li key={idx} className="flex items-start gap-2.5 text-xs text-lo-silver/90 leading-relaxed font-sans">
                        <span className="w-1.5 h-1.5 rounded-full bg-rose-400 shrink-0 mt-1.5" />
                        <span>{item}</span>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="text-xs text-lo-silver/70 italic font-mono">
                    {isSimulationOnly
                      ? t("modals.learning.noRealDecisions")
                      : t("modals.learning.noCriticalErrors")}
                  </p>
                )}
              </div>
            </div>

            {/* Cómo evolucionó tu draft */}
            {summary.draftEvolution && (
              <div className="p-5 rounded-2xl bg-white/5 border border-white/10 space-y-2">
                <div className="flex items-center gap-2 text-lo-gold font-mono text-[10px] font-bold uppercase tracking-widest">
                  <TrendingUp className="w-4 h-4 text-lo-gold" />
                  {t("modals.learning.evolution")}
                </div>
                <p className="text-xs lg:text-sm text-lo-silver/90 leading-relaxed font-sans">
                  {summary.draftEvolution}
                </p>
              </div>
            )}

            {/* Condiciones de victoria */}
            {summary.winConditions && (
              <div className="p-5 rounded-2xl bg-lo-border/40 border border-lo-gold/20 space-y-3">
                <div className="flex items-center gap-2 text-cyan-400 font-mono text-[10px] font-bold uppercase tracking-widest">
                  <Target className="w-4 h-4 text-cyan-400" />
                  {t("modals.learning.winConditions")}
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="p-3.5 rounded-xl bg-lo-blue/10 border border-lo-blue/30 space-y-1">
                    <div className="text-[10px] font-mono font-bold text-[#00a3db] uppercase tracking-wider">
                      {t("modals.learning.blueTeam")}
                    </div>
                    <p className="text-xs text-lo-beige/90 leading-relaxed font-sans">
                      {summary.winConditions.blue}
                    </p>
                  </div>
                  <div className="p-3.5 rounded-xl bg-lo-red/10 border border-lo-red/30 space-y-1">
                    <div className="text-[10px] font-mono font-bold text-lo-red uppercase tracking-wider">
                      {t("modals.learning.redTeam")}
                    </div>
                    <p className="text-xs text-lo-beige/90 leading-relaxed font-sans">
                      {summary.winConditions.red}
                    </p>
                  </div>
                </div>
              </div>
            )}

            {/* Puntos clave y Próximo enfoque */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {/* Puntos clave */}
              {summary.keyDecisions && summary.keyDecisions.length > 0 && (
                <div className="p-5 rounded-2xl bg-white/5 border border-white/10 space-y-3">
                  <div className="flex items-center gap-2 text-lo-gold font-mono text-[10px] font-bold uppercase tracking-widest">
                    <Swords className="w-4 h-4 text-lo-gold" />
                    {t("modals.learning.keyPoints")}
                  </div>
                  <ul className="space-y-2">
                    {summary.keyDecisions.map((pt, i) => (
                      <li key={i} className="flex items-start gap-2 text-xs text-lo-silver/90 font-sans leading-relaxed">
                        <span className="font-mono text-lo-gold font-bold text-[10px] shrink-0 mt-0.5">{i + 1}.</span>
                        <span>{pt}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {/* Próximo enfoque */}
              {summary.nextFocus && summary.nextFocus.length > 0 && (
                <div className="p-5 rounded-2xl bg-white/5 border border-white/10 space-y-3">
                  <div className="flex items-center gap-2 text-cyan-400 font-mono text-[10px] font-bold uppercase tracking-widest">
                    <Compass className="w-4 h-4 text-cyan-400" />
                    {t("modals.learning.nextFocus")}
                  </div>
                  <ul className="space-y-2">
                    {summary.nextFocus.map((focus, i) => (
                      <li key={i} className="flex items-start gap-2 text-xs text-lo-silver/90 font-sans leading-relaxed">
                        <Lightbulb className="w-3.5 h-3.5 text-cyan-400 shrink-0 mt-0.5" />
                        <span>{focus}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>

            {/* Strongest Decision & Biggest Mistake Spotlight (if available) */}
            {(summary.strongestDecision || summary.biggestMistake) && (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {summary.strongestDecision && (
                  <div className="p-4 rounded-2xl bg-emerald-500/10 border border-emerald-500/30 space-y-3">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2 text-emerald-400 font-mono text-[10px] font-bold uppercase tracking-wider">
                        <Trophy className="w-4 h-4" />
                        {t("modals.learning.topDecision")}
                      </div>
                      {summary.strongestDecision.role && (
                        <span className="text-[9px] font-mono px-2 py-0.5 rounded bg-emerald-500/20 text-emerald-300 font-bold">
                          {summary.strongestDecision.role}
                        </span>
                      )}
                    </div>

                    <div className="flex items-center gap-3">
                      <div className="w-12 h-12 rounded-xl overflow-hidden border border-emerald-500/40 shrink-0 bg-lo-deep">
                        <img
                          key={summary.strongestDecision.championId}
                          src={getChampIconUrl(summary.strongestDecision.championId)}
                          alt={summary.strongestDecision.championId}
                          referrerPolicy="no-referrer"
                          onError={(e) => handleChampIconError(e, summary.strongestDecision!.championId)}
                          className="w-full h-full object-cover"
                        />
                      </div>
                      <div>
                        <div className="text-sm font-bold text-lo-beige uppercase">
                          {summary.strongestDecision.championId}
                        </div>
                        <div className="text-[9px] font-mono text-emerald-400">
                          Principio: {summary.strongestDecision.conceptMastered}
                        </div>
                      </div>
                    </div>

                    <p className="text-xs text-lo-silver/90 leading-relaxed font-sans">
                      {summary.strongestDecision.whyItWorked}
                    </p>
                  </div>
                )}

                {summary.biggestMistake && (
                  <div className="p-4 rounded-2xl bg-rose-500/10 border border-rose-500/30 space-y-3">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2 text-rose-400 font-mono text-[10px] font-bold uppercase tracking-wider">
                        <AlertTriangle className="w-4 h-4" />
                        {t("modals.learning.blindSpot")}
                      </div>
                      {summary.biggestMistake.role && (
                        <span className="text-[9px] font-mono px-2 py-0.5 rounded bg-rose-500/20 text-rose-300 font-bold">
                          {summary.biggestMistake.role}
                        </span>
                      )}
                    </div>

                    <div className="flex items-center gap-3">
                      <div className="w-12 h-12 rounded-xl overflow-hidden border border-rose-500/40 shrink-0 bg-lo-deep">
                        <img
                          key={summary.biggestMistake.championId}
                          src={getChampIconUrl(summary.biggestMistake.championId)}
                          alt={summary.biggestMistake.championId}
                          referrerPolicy="no-referrer"
                          onError={(e) => handleChampIconError(e, summary.biggestMistake!.championId)}
                          className="w-full h-full object-cover"
                        />
                      </div>
                      <div>
                        <div className="text-sm font-bold text-lo-beige uppercase">
                          {summary.biggestMistake.championId}
                        </div>
                        {summary.biggestMistake.betterPick && (
                          <div className="text-[9px] font-mono text-lo-gold">
                            {t("modals.learning.suggested", { champion: summary.biggestMistake.betterPick })}
                          </div>
                        )}
                      </div>
                    </div>

                    <p className="text-xs text-lo-silver/90 leading-relaxed font-sans">
                      {summary.biggestMistake.whatWentWrong}
                    </p>
                  </div>
                )}
              </div>
            )}

            {/* Decision Log Mini-Timeline - STRICTLY USER DECISIONS */}
            {(() => {
              const userHistory = history.filter(h => h.actor === 'USER');
              const userSwaps = (timeline || []).filter(
                e =>
                  e.actionType === 'ROLE_SWAP' &&
                  e.actor === 'USER' &&
                  e.provisionalRole &&
                  e.finalRole &&
                  e.provisionalRole !== e.finalRole
              );
              const sequenceItems = [
                ...userHistory.map((h) => ({
                  key: `act-${h.turnIndex}-${h.championId}`,
                  sortOrder: h.turnIndex,
                  championId: h.championId,
                  label: `${h.type} ${h.role ? `• ${h.role}` : ""}`,
                  score: h.score,
                })),
                ...userSwaps.map((s, idx) => ({
                  key: `swap-${s.turnNumber}-${s.championId}-${idx}`,
                  sortOrder: Math.max(0, s.turnNumber - 0.5) + idx * 0.01,
                  championId: s.championId,
                  label: t("modals.learning.swapAction", {
                    from: s.provisionalRole || "",
                    to: s.finalRole || "",
                  }),
                  score: undefined as number | undefined,
                })),
              ].sort((a, b) => a.sortOrder - b.sortOrder);

              if (sequenceItems.length === 0) return null;
              return (
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <div className="text-[10px] font-mono uppercase tracking-widest text-lo-gold font-bold">
                      {t("modals.learning.sequence")}
                    </div>
                    <span className="text-[9px] font-mono text-lo-silver/75">
                      {t("modals.learning.userActions", { n: sequenceItems.length })}
                    </span>
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-2">
                    {sequenceItems.map((item) => (
                      <div
                        key={item.key}
                        className="p-2.5 rounded-xl bg-white/5 border border-white/5 flex items-center gap-2"
                      >
                        <div className="w-8 h-8 rounded-lg overflow-hidden border border-white/10 shrink-0 bg-lo-deep">
                          <img
                            key={item.championId}
                            src={getChampIconUrl(item.championId)}
                            alt={item.championId}
                            referrerPolicy="no-referrer"
                            onError={(e) => handleChampIconError(e, item.championId)}
                            className="w-full h-full object-cover"
                          />
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="text-[9px] font-bold text-lo-beige truncate uppercase">
                            {item.championId}
                          </div>
                          <div className="text-[8px] font-mono text-lo-silver/75">
                            {item.label}
                          </div>
                          {typeof item.score === "number" && (
                            <div
                              className={`text-[8px] font-mono font-bold ${
                                item.score >= 75
                                  ? "text-emerald-400"
                                  : item.score >= 50
                                  ? "text-amber-400"
                                  : "text-rose-400"
                              }`}
                            >
                              {item.score}/100
                            </div>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              );
            })()}

            {/* Structured User Bans Feedback */}
            {summary.userBansFeedback && summary.userBansFeedback.length > 0 && (
              <div className="p-5 rounded-2xl bg-white/5 border border-white/10 space-y-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2 text-lo-gold font-mono text-[10px] font-bold uppercase tracking-widest">
                    <X className="w-4 h-4 text-rose-400" />
                    {t("modals.learning.banImpact")}
                  </div>
                  <span className="text-[9px] font-mono text-lo-silver/75">
                    {t("modals.learning.banContext")}
                  </span>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {summary.userBansFeedback.map((ban, idx) => {
                    const badgeColor =
                      ban.efficiency === 'EFFICIENT'
                        ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-300'
                        : ban.efficiency === 'NEUTRAL'
                        ? 'bg-amber-500/15 border-amber-500/40 text-amber-300'
                        : 'bg-rose-500/15 border-rose-500/40 text-rose-300';
                    const badgeLabel =
                      ban.efficiency === 'EFFICIENT'
                        ? t("modals.learning.banEfficient")
                        : ban.efficiency === 'NEUTRAL'
                        ? t("modals.learning.banNeutral")
                        : t("modals.learning.banLow");

                    return (
                      <div
                        key={`${ban.turnIndex}-${ban.championId}`}
                        className="p-3.5 rounded-xl bg-lo-deep/60 border border-white/10 space-y-2.5"
                      >
                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-2.5">
                            <div className="w-8 h-8 rounded-lg overflow-hidden border border-rose-500/30 shrink-0 bg-black/40">
                              <img
                                key={ban.championId}
                                src={getChampIconUrl(ban.championId)}
                                alt={ban.championId}
                                referrerPolicy="no-referrer"
                                onError={(e) => handleChampIconError(e, ban.championId)}
                                className="w-full h-full object-cover"
                              />
                            </div>
                            <div>
                              <div className="text-xs font-bold text-lo-beige uppercase">
                                {ban.championId}
                              </div>
                              <div className="text-[8px] font-mono text-lo-silver/75">
                                Turno {ban.turnIndex + 1}
                              </div>
                            </div>
                          </div>
                          <span className={`text-[8px] font-mono px-2 py-0.5 rounded-md border font-bold ${badgeColor}`}>
                            {badgeLabel}
                          </span>
                        </div>

                        <p className="text-xs text-lo-silver/90 leading-relaxed font-sans">
                          {ban.inferredMotivation}
                        </p>

                        <div className="text-[9px] font-mono text-lo-silver/75 space-y-1 border-t border-white/5 pt-2">
                          <div>
                            <span className="text-lo-gold/90 font-bold">{t("modals.learning.evidence")} </span>
                            {ban.mechanicalJustification}
                          </div>
                          <div>
                            <span className="text-cyan-400 font-bold">{t("modals.learning.altOpen")} </span>
                            {ban.relevantAlternativeLeftOpen}
                          </div>
                          {ban.temporalContext?.hindsightOutcome && (
                            <div className="text-lo-silver/75 italic font-serif text-[10px]">
                              {ban.temporalContext.hindsightOutcome}
                            </div>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Evolución General de la Composición (Neutral 5v5 Context) */}
            {summary.compositionEvolution && (
              <div className="p-4 rounded-xl bg-white/[0.02] border border-white/5 space-y-1.5">
                <div className="text-[9px] font-mono uppercase tracking-widest text-lo-silver/75 font-bold">
                  {t("modals.learning.compEvolution")}
                </div>
                <p className="text-xs text-lo-silver/80 leading-relaxed font-sans">
                  {summary.compositionEvolution}
                </p>
              </div>
            )}
          </div>
        )}

        {/* Footer Actions */}
        <div className="flex flex-col sm:flex-row items-center justify-between gap-3 pt-4 border-t border-white/10">
          <button
            onClick={onClose}
            className="w-full sm:w-auto px-5 py-2.5 rounded-xl bg-white/5 border border-white/10 text-xs font-mono uppercase tracking-wider text-lo-silver hover:text-white hover:bg-white/10 transition-colors"
          >
            {t("modals.learning.viewBoard")}
          </button>
          <button
            onClick={onStartNewDraft}
            className="w-full sm:w-auto px-6 py-2.5 rounded-xl bg-lo-gold text-lo-deep text-xs font-bold uppercase tracking-widest hover:bg-lo-beige transition-all shadow-lg shadow-lo-gold/20 flex items-center justify-center gap-2"
          >
            {t("modals.learning.newDraft")}
          </button>
        </div>
      </div>
    </div>
  );
}
