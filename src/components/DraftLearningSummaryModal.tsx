/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from "react";
import {
  GraduationCap,
  Trophy,
  AlertTriangle,
  Lightbulb,
  Repeat,
  X,
  Sparkles,
} from "lucide-react";
import { DraftLearningSummary, DraftDecisionHistoryItem } from "../types";
import { getChampIconUrl } from "../services/lolService";

interface DraftLearningSummaryModalProps {
  isOpen: boolean;
  summary: DraftLearningSummary | null;
  history?: DraftDecisionHistoryItem[];
  isLoading: boolean;
  onClose: () => void;
  onStartNewDraft?: () => void;
}

export default function DraftLearningSummaryModal({
  isOpen,
  summary,
  history = [],
  isLoading,
  onClose,
  onStartNewDraft,
}: DraftLearningSummaryModalProps) {
  if (!isOpen) return null;
  return (
    <div
      id="draft-learning-summary-modal"
      className="fixed inset-0 z-[160] flex items-center justify-center p-4 bg-black/85 backdrop-blur-md overflow-y-auto animate-in fade-in"
    >
      <div className="relative w-full max-w-3xl bg-lo-deep/95 border-2 border-lo-gold/40 rounded-3xl p-6 lg:p-8 shadow-[0_0_60px_rgba(0,0,0,0.9)] max-h-[90vh] overflow-y-auto custom-scrollbar space-y-6">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-lo-gold/20 pb-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-lo-gold/15 border border-lo-gold/40 flex items-center justify-center text-lo-gold shadow-[0_0_15px_rgba(200,170,110,0.2)]">
              <GraduationCap className="w-5 h-5" />
            </div>
            <div>
              <div className="text-[10px] font-mono uppercase tracking-[0.25em] text-lo-gold font-bold">
                Síntesis Pedagógica del Draft
              </div>
              <h2 className="text-xl lg:text-2xl font-serif italic text-lo-beige">
                Evaluación Estratégica Post-Draft
              </h2>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-2 hover:bg-white/5 rounded-full text-lo-silver hover:text-white transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Loading State */}
        {isLoading && (
          <div className="py-20 flex flex-col items-center justify-center gap-4 text-center">
            <div className="w-12 h-12 border-2 border-lo-gold border-t-transparent rounded-full animate-spin" />
            <div className="text-xs font-mono uppercase tracking-widest text-lo-gold font-bold animate-pulse">
              Sintetizando patrones tácticos y resultados de decisión...
            </div>
            <p className="text-xs text-lo-silver/60 font-serif italic max-w-md">
              Analizando balances de fase de líneas, sinergias 5v5 y decisiones tomadas en cada turno.
            </p>
          </div>
        )}

        {/* Content */}
        {!isLoading && summary && (
          <div className="space-y-6">
            {/* Key Takeaway Banner */}
            <div className="p-5 rounded-2xl bg-gradient-to-r from-lo-gold/15 via-lo-gold/5 to-transparent border border-lo-gold/30 space-y-2">
              <div className="flex items-center gap-2 text-lo-gold font-mono text-[10px] font-bold uppercase tracking-widest">
                <Sparkles className="w-4 h-4 text-lo-gold" />
                Lección Táctica Principal
              </div>
              <p className="text-sm lg:text-base text-lo-beige font-serif italic leading-relaxed">
                "{summary.keyLesson}"
              </p>
            </div>

            {/* Recurring Cognitive Pattern */}
            <div className="p-4 rounded-2xl bg-white/5 border border-white/10 space-y-2">
              <div className="flex items-center gap-2 text-cyan-400 font-mono text-[10px] font-bold uppercase tracking-widest">
                <Repeat className="w-4 h-4 text-cyan-400" />
                Tendencia de Draft Observada
              </div>
              <p className="text-xs lg:text-sm text-lo-silver/90 leading-relaxed font-sans">
                {summary.recurringPattern}
              </p>
            </div>

            {/* Grid: Strongest Decision vs Biggest Blindspot */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {/* Strongest Decision */}
              {summary.strongestDecision ? (
                <div className="p-4 rounded-2xl bg-emerald-500/10 border border-emerald-500/30 space-y-3">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2 text-emerald-400 font-mono text-[10px] font-bold uppercase tracking-wider">
                      <Trophy className="w-4 h-4" />
                      Decisión de Mayor Impacto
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
                        src={getChampIconUrl(summary.strongestDecision.championId)}
                        alt={summary.strongestDecision.championId}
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
              ) : (
                <div className="p-4 rounded-2xl bg-white/5 border border-white/10 flex items-center justify-center text-xs text-lo-silver/50 font-mono italic">
                  No se registraron decisiones destacadas.
                </div>
              )}

              {/* Biggest Mistake */}
              {summary.biggestMistake ? (
                <div className="p-4 rounded-2xl bg-rose-500/10 border border-rose-500/30 space-y-3">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2 text-rose-400 font-mono text-[10px] font-bold uppercase tracking-wider">
                      <AlertTriangle className="w-4 h-4" />
                      Punto Ciego Crítico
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
                        src={getChampIconUrl(summary.biggestMistake.championId)}
                        alt={summary.biggestMistake.championId}
                        className="w-full h-full object-cover"
                      />
                    </div>
                    <div>
                      <div className="text-sm font-bold text-lo-beige uppercase">
                        {summary.biggestMistake.championId}
                      </div>
                      {summary.biggestMistake.betterPick && (
                        <div className="text-[9px] font-mono text-lo-gold">
                          Opción Superior: {summary.biggestMistake.betterPick}
                        </div>
                      )}
                    </div>
                  </div>

                  <p className="text-xs text-lo-silver/90 leading-relaxed font-sans">
                    {summary.biggestMistake.whatWentWrong}
                  </p>
                  <div className="text-[10px] text-rose-300/80 font-mono italic">
                    Factor omitido: {summary.biggestMistake.criticalBlindspot}
                  </div>
                </div>
              ) : (
                <div className="p-4 rounded-2xl bg-emerald-500/5 border border-emerald-500/20 flex items-center justify-center text-xs text-emerald-400/70 font-mono text-center p-6">
                  Ejecución de draft limpia. No se detectaron errores críticos en tus selecciones.
                </div>
              )}
            </div>

            {/* Decision Log Mini-Timeline */}
            {history.length > 0 && (
              <div className="space-y-2">
                <div className="text-[10px] font-mono uppercase tracking-widest text-lo-silver/60 font-bold">
                  Tus Decisiones de Draft en Secuencia
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-2">
                  {history.map((h, i) => (
                    <div
                      key={i}
                      className="p-2.5 rounded-xl bg-white/5 border border-white/5 flex items-center gap-2"
                    >
                      <div className="w-8 h-8 rounded-lg overflow-hidden border border-white/10 shrink-0 bg-lo-deep">
                        <img
                          src={getChampIconUrl(h.championId)}
                          alt={h.championId}
                          className="w-full h-full object-cover"
                        />
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="text-[9px] font-bold text-lo-beige truncate uppercase">
                          {h.championId}
                        </div>
                        <div className="text-[8px] font-mono text-lo-silver/60">
                          {h.type} {h.role ? `• ${h.role}` : ""}
                        </div>
                        {typeof h.score === "number" && (
                          <div
                            className={`text-[8px] font-mono font-bold ${
                              h.score >= 75
                                ? "text-emerald-400"
                                : h.score >= 50
                                ? "text-amber-400"
                                : "text-rose-400"
                            }`}
                          >
                            {h.score}/100
                          </div>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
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
            Ver Tablero
          </button>
          <button
            onClick={onStartNewDraft}
            className="w-full sm:w-auto px-6 py-2.5 rounded-xl bg-lo-gold text-lo-deep text-xs font-bold uppercase tracking-widest hover:bg-lo-beige transition-all shadow-lg shadow-lo-gold/20 flex items-center justify-center gap-2"
          >
            Iniciar Nuevo Draft
          </button>
        </div>
      </div>
    </div>
  );
}
