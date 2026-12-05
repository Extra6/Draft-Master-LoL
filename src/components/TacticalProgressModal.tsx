import React, { useMemo, useRef, useState } from "react";
import { useTranslation } from "../i18n";
import { useAccessibleDialog } from "../hooks/useAccessibleDialog";
import {
  X,
  TrendingUp,
  AlertCircle,
  Award,
  CheckCircle2,
  AlertTriangle,
  Flame,
  ChevronRight,
  RotateCcw,
  Sparkles,
  Layers,
} from "lucide-react";
import { TacticalDecisionRecord } from "../types";
import { generateLongitudinalLearningSummary } from "../services/longitudinalLearningService";

interface TacticalProgressModalProps {
  isOpen: boolean;
  onClose: () => void;
  history: TacticalDecisionRecord[];
  onClearHistory?: () => void;
}

export const TacticalProgressModal: React.FC<TacticalProgressModalProps> = ({
  isOpen,
  onClose,
  history,
  onClearHistory,
}) => {
  const { t } = useTranslation();
  const [showClearConfirm, setShowClearConfirm] = useState(false);
  const [showAllRecent, setShowAllRecent] = useState(false);

  const summary = useMemo(() => {
    return generateLongitudinalLearningSummary(history);
  }, [history]);

  const modalRef = useRef<HTMLDivElement | null>(null);
  useAccessibleDialog({
    isOpen,
    onClose,
    containerRef: modalRef,
  });

  if (!isOpen) return null;

  return (
    <div
      id="tactical-progress-modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label={t("modals.tactical.title")}
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md animate-fade-in"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        id="tactical-progress-modal-container"
        ref={modalRef}
        tabIndex={-1}
        className="relative w-full max-w-4xl max-h-[90vh] bg-lo-deep border border-lo-gold/30 rounded-2xl shadow-2xl flex flex-col overflow-hidden text-lo-beige"
      >
        {/* Modal Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-lo-gold/20 bg-lo-navy/40">
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-xl bg-lo-gold/15 text-lo-gold border border-lo-gold/30">
              <TrendingUp className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base lg:text-lg font-serif italic text-lo-gold tracking-tight">
                {t("modals.tactical.title")}
              </h2>
              <p className="text-[11px] text-lo-silver/85">
                {t("modals.tactical.subtitle")}
              </p>
            </div>
          </div>
          <button
            id="close-tactical-progress-btn"
            type="button"
            aria-label={t("modals.tactical.close")}
            onClick={onClose}
            className="p-2 rounded-lg text-lo-silver/75 hover:text-white hover:bg-white/10 transition-colors"
            title={t("modals.tactical.closeModal")}
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Modal Body */}
        <div className="flex-1 overflow-y-auto p-6 space-y-6">
          {/* Top 4 Metric Cards */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="p-4 rounded-xl bg-white/5 border border-white/5 flex flex-col justify-between">
              <span className="text-[10px] font-bold uppercase tracking-wider text-lo-silver/80">
                {t("modals.tactical.decisions")}
              </span>
              <div className="text-2xl font-mono font-black text-white mt-1 tabular-nums">
                {summary.totalDecisions}
              </div>
              <span className="text-[9px] text-lo-gold/90 mt-1 font-mono">
                {t("modals.tactical.recorded")}
              </span>
            </div>

            <div className="p-4 rounded-xl bg-white/5 border border-white/5 flex flex-col justify-between">
              <span className="text-[10px] font-bold uppercase tracking-wider text-lo-silver/80">
                {t("modals.tactical.scenarios")}
              </span>
              <div className="text-2xl font-mono font-black text-white mt-1 tabular-nums">
                {summary.totalScenarios}
              </div>
              <span className="text-[9px] text-lo-silver/80 mt-1">
                {t("modals.tactical.completed")}
              </span>
            </div>

            <div className="p-4 rounded-xl bg-white/5 border border-white/5 flex flex-col justify-between">
              <span className="text-[10px] font-bold uppercase tracking-wider text-lo-silver/80">
                Score Promedio
              </span>
              <div className="text-2xl font-mono font-black text-lo-gold mt-1 tabular-nums">
                {summary.totalDecisions > 0 ? summary.overallAverageScore : "—"}
                {summary.totalDecisions > 0 && (
                  <span className="text-xs text-lo-silver/70 font-normal"> /100</span>
                )}
              </div>
              <span className="text-[9px] text-lo-silver/80 mt-1">
                {t("modals.tactical.general")}
              </span>
            </div>

            <div className="p-4 rounded-xl bg-white/5 border border-white/5 flex flex-col justify-between">
              <span className="text-[10px] font-bold uppercase tracking-wider text-lo-silver/80">
                {t("modals.tactical.distribution")}
              </span>
              <div className="flex items-center gap-1.5 flex-wrap mt-1">
                <span className="text-[9px] px-1.5 py-0.5 rounded font-bold bg-emerald-500/20 text-emerald-400 border border-emerald-500/30">
                  {summary.verdictDistribution.EXCELLENT} {t("modals.tactical.vEXCELLENT")}
                </span>
                <span className="text-[9px] px-1.5 py-0.5 rounded font-bold bg-blue-500/20 text-blue-400 border border-blue-500/30">
                  {summary.verdictDistribution.SOLID} {t("modals.tactical.vSOLID")}
                </span>
                <span className="text-[9px] px-1.5 py-0.5 rounded font-bold bg-amber-500/20 text-amber-400 border border-amber-500/30">
                  {summary.verdictDistribution.RISKY} {t("modals.tactical.vRISKY")}
                </span>
                <span className="text-[9px] px-1.5 py-0.5 rounded font-bold bg-rose-500/20 text-rose-400 border border-rose-500/30">
                  {summary.verdictDistribution.BLUNDER} {t("modals.tactical.vBLUNDER")}
                </span>
              </div>
              <span className="text-[9px] text-lo-silver/80 mt-1">
                {t("modals.tactical.verdicts")}
              </span>
            </div>
          </div>

          {/* Insufficient Overall Sample Notice (<8 decisions) */}
          {summary.totalDecisions < 8 && (
            <div className="p-5 rounded-2xl bg-amber-500/10 border border-amber-500/30 text-amber-200">
              <div className="flex items-start gap-3">
                <AlertCircle className="w-5 h-5 text-amber-400 shrink-0 mt-0.5" />
                <div className="space-y-1.5">
                  <h3 className="text-sm font-bold text-amber-300">
                    {t("modals.tactical.notEnoughTitle")}
                  </h3>
                  <p className="text-xs text-amber-200/80 leading-relaxed font-serif italic">
                    {t("modals.tactical.bodyPre")}<strong>{t("modals.tactical.bodyStrong")}</strong>{t("modals.tactical.bodyPost")}
                  </p>
                  <div className="flex items-center gap-2 pt-1 font-mono text-[11px] text-amber-400">
                    <span>{t("modals.tactical.sample", { n: summary.totalDecisions })}</span>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Qualified Dimensions (>= 8 decisions) */}
          {summary.qualifiedDimensions.length > 0 && (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Award className="w-4 h-4 text-lo-gold" />
                  <h3 className="text-xs font-bold uppercase tracking-wider text-lo-gold">
                    {t("modals.tactical.qualified")}
                  </h3>
                </div>
                <span className="text-[10px] text-lo-silver/75 font-mono">
                  {t("modals.tactical.activeCategories", { n: summary.qualifiedDimensions.length })}
                </span>
              </div>

              <div className="space-y-4">
                {summary.qualifiedDimensions.map((dim) => (
                  <div
                    key={dim.key}
                    className="p-5 rounded-2xl bg-white/5 border border-lo-gold/20 hover:border-lo-gold/40 transition-all space-y-3"
                  >
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-white/5 pb-3">
                      <div>
                        <h4 className="text-sm font-serif italic text-white font-bold">
                          {dim.label}
                        </h4>
                        <div className="flex items-center gap-2 mt-1">
                          <span className="text-[10px] font-mono text-lo-gold">
                            {dim.totalDecisions} decisiones
                          </span>
                          <span className="text-lo-silver/75 text-xs">•</span>
                          <span className="text-[10px] font-mono text-white/80">
                            Score prom: {dim.averageScore}/100
                          </span>
                        </div>
                      </div>

                      <div className="flex items-center gap-2 flex-wrap">
                        {dim.temporalTrend && dim.temporalTrend !== "INSUFFICIENT_DATA" && (
                          <span
                            className={`text-[9px] px-2 py-0.5 rounded-md font-mono font-bold uppercase tracking-wider tabular-nums ${
                              dim.temporalTrend === "IMPROVING"
                                ? "bg-emerald-500/20 text-emerald-400 border border-emerald-500/40"
                                : dim.temporalTrend === "DECLINING"
                                  ? "bg-rose-500/20 text-rose-400 border border-rose-500/40"
                                  : "bg-white/10 text-lo-silver border border-white/10"
                            }`}
                          >
                            {dim.temporalTrend === "IMPROVING" && t("modals.tactical.recentUp", { n: dim.temporalDelta })}
                            {dim.temporalTrend === "DECLINING" && t("modals.tactical.recentDown", { n: dim.temporalDelta })}
                            {dim.temporalTrend === "STABLE" && t("modals.tactical.homogeneous")}
                          </span>
                        )}
                        <div className="flex items-center gap-1">
                          <span className="text-[8px] px-1.5 py-0.5 rounded font-bold bg-emerald-500/15 text-emerald-400">
                            {dim.verdictDistribution.EXCELLENT} {t("modals.tactical.vEXCELLENT")}
                          </span>
                          <span className="text-[8px] px-1.5 py-0.5 rounded font-bold bg-blue-500/15 text-blue-400">
                            {dim.verdictDistribution.SOLID} Sol
                          </span>
                          <span className="text-[8px] px-1.5 py-0.5 rounded font-bold bg-amber-500/15 text-amber-400">
                            {dim.verdictDistribution.RISKY} Rsk
                          </span>
                          <span className="text-[8px] px-1.5 py-0.5 rounded font-bold bg-rose-500/15 text-rose-400">
                            {dim.verdictDistribution.BLUNDER} Blu
                          </span>
                        </div>
                      </div>
                    </div>

                    <p className="text-xs text-lo-beige/90 leading-relaxed font-serif italic">
                      {dim.observationText}
                    </p>

                    {dim.blindspotExamples && dim.blindspotExamples.length > 0 && (
                      <div className="pt-2 border-t border-white/5">
                        <span className="text-[9px] font-bold uppercase tracking-wider text-lo-silver/75 block mb-1.5">
                          {t("modals.tactical.blindspots")}
                        </span>
                        <ul className="space-y-1">
                          {dim.blindspotExamples.map((blindspot, bIdx) => (
                            <li
                              key={bIdx}
                              className="text-[11px] text-lo-silver/90 flex items-start gap-1.5"
                            >
                              <span className="text-lo-gold font-bold mt-0.5">•</span>
                              <span className="font-sans italic">"{blindspot}"</span>
                            </li>
                          ))}
                        </ul>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Behavioral Patterns Section (Evidence-Gated >= 8 decisions) */}
          {summary.behavioralPatterns && summary.behavioralPatterns.length > 0 && (
            <div className="space-y-3">
              <div className="flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-cyan-400" />
                <h3 className="text-xs font-bold uppercase tracking-wider text-cyan-300">
                  {t("modals.tactical.patterns")}
                </h3>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {summary.behavioralPatterns.map((bp) => (
                  <div
                    key={bp.id}
                    className="p-4 rounded-xl bg-cyan-500/5 border border-cyan-500/20 space-y-1.5"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-bold text-lo-beige">{bp.label}</span>
                      <span className="text-[10px] font-mono font-bold text-cyan-300 tabular-nums whitespace-nowrap">
                        {bp.evidenceCount}/{bp.totalRelevant} ({bp.ratePct}%)
                      </span>
                    </div>
                    <p className="text-[11px] text-lo-silver/90 leading-relaxed font-sans">
                      {bp.observation}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Categories in Accumulation (<8 decisions) */}
          {summary.unqualifiedDimensions.length > 0 && (
            <div className="space-y-2 pt-2">
              <div className="flex items-center gap-2">
                <Layers className="w-3.5 h-3.5 text-lo-silver/75" />
                <h4 className="text-[11px] font-bold uppercase tracking-wider text-lo-silver/75">
                  {t("modals.tactical.accumulating")}
                </h4>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {summary.unqualifiedDimensions.slice(0, 8).map((unq) => (
                  <div
                    key={unq.key}
                    className="p-2.5 rounded-lg bg-white/5 border border-white/5 flex items-center justify-between text-xs"
                  >
                    <span className="text-lo-silver text-[11px] truncate max-w-[200px]">
                      {unq.label}
                    </span>
                    <span className="text-[10px] font-mono text-lo-gold shrink-0">
                      {unq.currentCount} / {unq.neededCount}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Recent Decisions Log */}
          {history.length > 0 && (
            <div className="space-y-3 pt-3 border-t border-white/10">
              <div className="flex items-center justify-between">
                <h4 className="text-[11px] font-bold uppercase tracking-wider text-lo-silver/80">
                  {t("modals.tactical.historyLog", { n: history.length })}
                </h4>
                {history.length > 5 && (
                  <button
                    onClick={() => setShowAllRecent(!showAllRecent)}
                    className="text-[10px] text-lo-gold hover:underline"
                  >
                    {showAllRecent ? "Mostrar menos" : "Ver todas"}
                  </button>
                )}
              </div>

              <div className="space-y-2">
                {(showAllRecent ? history.slice().reverse() : history.slice(-5).reverse()).map((rec) => (
                  <div
                    key={rec.id}
                    className="p-3 rounded-xl bg-white/5 border border-white/5 flex items-center justify-between text-xs"
                  >
                    <div className="flex items-center gap-3">
                      <span
                        className={`text-[8px] font-bold px-1.5 py-0.5 rounded font-mono uppercase ${
                          rec.verdict === "EXCELLENT"
                            ? "bg-emerald-500/20 text-emerald-400 border border-emerald-500/30"
                            : rec.verdict === "SOLID"
                              ? "bg-blue-500/20 text-blue-400 border border-blue-500/30"
                              : rec.verdict === "RISKY"
                                ? "bg-amber-500/20 text-amber-400 border border-amber-500/30"
                                : "bg-rose-500/20 text-rose-400 border border-rose-500/30"
                        }`}
                      >
                        {rec.verdict}
                      </span>
                      <div>
                        <div className="flex items-center gap-1.5">
                          <span className="font-bold text-white text-xs">{rec.championId}</span>
                          <span className="text-[9px] text-lo-silver/75">
                            ({rec.decisionType} • {rec.side}{rec.role ? ` • ${rec.role}` : ""})
                          </span>
                        </div>
                        <span className="text-[9px] text-lo-silver/75 block font-serif italic truncate max-w-sm sm:max-w-md">
                          {rec.strategicConcept}
                        </span>
                      </div>
                    </div>

                    <div className="text-right">
                      <div className="font-mono font-bold text-lo-gold text-xs">
                        {rec.score}/100
                      </div>
                      <div className="text-[8px] text-lo-silver/75 font-mono">
                        {rec.turnLabel || `T${rec.turnIndex}`}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Modal Footer */}
        <div className="flex items-center justify-between px-6 py-3.5 border-t border-lo-gold/20 bg-lo-navy/60">
          <div>
            {onClearHistory && (
              <>
                {!showClearConfirm ? (
                  <button
                    id="clear-tactical-history-btn"
                    onClick={() => setShowClearConfirm(true)}
                    className="text-[10px] text-rose-400/80 hover:text-rose-400 hover:underline flex items-center gap-1 transition-colors"
                  >
                    <RotateCcw className="w-3 h-3" />
                    {t("modals.tactical.reset")}
                  </button>
                ) : (
                  <div className="flex items-center gap-2">
                    <span className="text-[10px] text-rose-300">{t("modals.tactical.confirmReset")}</span>
                    <button
                      id="confirm-clear-history-btn"
                      onClick={() => {
                        onClearHistory();
                        setShowClearConfirm(false);
                      }}
                      className="px-2 py-0.5 bg-rose-500/30 text-rose-300 border border-rose-500/50 rounded text-[9px] font-bold uppercase hover:bg-rose-500/50"
                    >
                      {t("modals.tactical.yesDelete")}
                    </button>
                    <button
                      onClick={() => setShowClearConfirm(false)}
                      className="text-[9px] text-lo-silver/75 hover:text-white"
                    >
                      {t("modals.tactical.cancel")}
                    </button>
                  </div>
                )}
              </>
            )}
          </div>

          <button
            onClick={onClose}
            className="px-4 py-1.5 bg-lo-gold text-lo-deep font-bold text-xs uppercase tracking-wider rounded-lg hover:bg-white transition-all shadow-md"
          >
            {t("modals.tactical.closeBtn")}
          </button>
        </div>
      </div>
    </div>
  );
};
