/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from "react";
import {
  Lightbulb,
  CheckCircle2,
  AlertTriangle,
  Flame,
  ArrowRight,
  BookOpen,
  ChevronDown,
  ChevronUp,
  Sparkles,
} from "lucide-react";
import { DecisionInsight } from "../types";
import { getChampIconUrl } from "../services/lolService";

interface DecisionInsightCardProps {
  insight: DecisionInsight | null | undefined;
  isLoading?: boolean;
  isUnavailable?: boolean;
}

export default function DecisionInsightCard({
  insight,
  isLoading = false,
  isUnavailable = false,
}: DecisionInsightCardProps) {
  const [expanded, setExpanded] = useState<boolean>(true);

  if (isLoading) {
    return (
      <div
        id="decision-insight-loading"
        className="w-full bg-lo-deep/60 border border-lo-gold/20 rounded-2xl p-4 flex items-center justify-between gap-3 animate-pulse"
      >
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 rounded-xl bg-lo-gold/10 border border-lo-gold/30 flex items-center justify-center text-lo-gold">
            <Sparkles className="w-4 h-4 animate-spin text-lo-gold" />
          </div>
          <div>
            <div className="text-[10px] font-mono uppercase tracking-widest text-lo-gold font-bold">
              Análisis Táctico de la Decisión
            </div>
            <div className="text-xs text-lo-silver/85 font-serif italic">
              Generando conclusiones de aprendizaje estratégico...
            </div>
          </div>
        </div>
        <div className="w-4 h-4 border-2 border-lo-gold border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  if (isUnavailable || !insight) {
    return (
      <div
        id="decision-insight-unavailable"
        className="w-full bg-white/5 border border-white/10 rounded-2xl p-3.5 flex items-center justify-between text-xs text-lo-silver/80 font-mono"
      >
        <div className="flex items-center gap-2.5">
          <BookOpen className="w-4 h-4 text-lo-silver/70" />
          <span className="uppercase tracking-wider text-[10px]">
            Análisis de Aprendizaje: No disponible
          </span>
        </div>
        <span className="text-[9px] text-lo-silver/70 italic">
          (motor táctico fuera de línea)
        </span>
      </div>
    );
  }

  const verdictStyles: Record<
    DecisionInsight["verdict"],
    { bg: string; border: string; text: string; label: string; icon: React.ReactNode }
  > = {
    EXCELLENT: {
      bg: "bg-emerald-500/10",
      border: "border-emerald-500/30",
      text: "text-emerald-400",
      label: "Elección Excelente",
      icon: <CheckCircle2 className="w-4 h-4 text-emerald-400" />,
    },
    SOLID: {
      bg: "bg-blue-500/10",
      border: "border-blue-500/30",
      text: "text-blue-400",
      label: "Elección Sólida",
      icon: <CheckCircle2 className="w-4 h-4 text-blue-400" />,
    },
    RISKY: {
      bg: "bg-amber-500/10",
      border: "border-amber-500/30",
      text: "text-amber-400",
      label: "Elección Riesgosa",
      icon: <AlertTriangle className="w-4 h-4 text-amber-400" />,
    },
    BLUNDER: {
      bg: "bg-rose-500/10",
      border: "border-rose-500/30",
      text: "text-rose-400",
      label: "Punto Ciego Crítico",
      icon: <Flame className="w-4 h-4 text-rose-400" />,
    },
  };

  const style = verdictStyles[insight.verdict] || verdictStyles.SOLID;

  return (
    <div
      id="decision-insight-card"
      className="w-full bg-lo-deep/80 border border-lo-gold/30 rounded-2xl overflow-hidden shadow-xl backdrop-blur-md transition-all"
    >
      {/* Header Bar */}
      <div
        onClick={() => setExpanded(!expanded)}
        className="px-4 py-3 bg-gradient-to-r from-lo-gold/10 via-transparent to-transparent flex items-center justify-between cursor-pointer border-b border-white/5 select-none hover:bg-lo-gold/15 transition-colors"
      >
        <div className="flex items-center gap-3">
          <div className="w-7 h-7 rounded-lg bg-lo-gold/15 border border-lo-gold/30 flex items-center justify-center text-lo-gold shrink-0">
            <Lightbulb className="w-4 h-4" />
          </div>
          <div className="flex items-center gap-2 flex-wrap">
            <span className="text-[10px] font-bold uppercase tracking-widest text-lo-gold font-mono">
              Análisis Táctico
            </span>
            <span
              className={`text-[9px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full border ${style.bg} ${style.border} ${style.text} flex items-center gap-1`}
            >
              {style.icon}
              {style.label}
            </span>
            {insight.strategicConcept && (
              <span className="text-[8.5px] font-mono uppercase tracking-wider text-lo-silver/80 px-2 py-0.5 rounded bg-white/5 border border-white/10 hidden sm:inline-block">
                Concepto: {insight.strategicConcept}
              </span>
            )}
          </div>
        </div>

        <button
          className="text-lo-silver hover:text-lo-gold p-1"
          aria-label={expanded ? "Plegar análisis" : "Desplegar análisis"}
        >
          {expanded ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
        </button>
      </div>

      {/* Body Content */}
      {expanded && (
        <div className="p-4 space-y-3.5 text-xs">
          {/* Key Reason */}
          <div className="p-3 rounded-xl bg-white/5 border border-white/5">
            <div className="text-[9px] font-bold uppercase tracking-widest text-lo-silver/80 mb-1 font-mono">
              Conclusión Principal
            </div>
            <p className="text-lo-beige leading-relaxed font-serif italic text-sm">
              "{insight.keyReason}"
            </p>
          </div>

          {/* Breakdown Grid: What You Saw Right vs What You Missed */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <div className="p-3 rounded-xl bg-emerald-500/5 border border-emerald-500/20 space-y-1">
              <div className="flex items-center gap-1.5 text-emerald-400 font-mono text-[9px] font-bold uppercase tracking-wider">
                <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                Lo que evaluaste correctamente
              </div>
              <p className="text-lo-beige/95 leading-relaxed font-sans text-xs">
                {insight.whatYouSawRight}
              </p>
            </div>

            <div className="p-3 rounded-xl bg-rose-500/5 border border-rose-500/20 space-y-1">
              <div className="flex items-center gap-1.5 text-rose-400 font-mono text-[9px] font-bold uppercase tracking-wider">
                <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                El punto ciego / desventaja táctica
              </div>
              <p className="text-lo-beige/95 leading-relaxed font-sans text-xs">
                {insight.whatYouMissed}
              </p>
            </div>
          </div>

          {/* Better Alternative if present */}
          {insight.betterAlternative && insight.betterAlternative.championId && (
            <div className="p-3 rounded-xl bg-lo-gold/5 border border-lo-gold/25 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-lg overflow-hidden border border-lo-gold/40 shrink-0 bg-lo-deep">
                  <img
                    src={getChampIconUrl(insight.betterAlternative.championId)}
                    alt={insight.betterAlternative.championId}
                    className="w-full h-full object-cover"
                  />
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <span className="text-[9px] font-bold uppercase tracking-widest text-lo-gold font-mono">
                      {insight.betterAlternative.isClearlySuperior
                        ? "Alternativa claramente superior:"
                        : "Otra opción viable:"}
                    </span>
                    <span className="text-xs font-bold text-lo-gold uppercase">
                      {insight.betterAlternative.championId}
                    </span>
                  </div>
                  <p className="text-xs text-lo-beige/90 font-serif italic leading-snug">
                    {insight.betterAlternative.reason}
                  </p>
                </div>
              </div>

              <div className="shrink-0 flex items-center gap-1 text-[9px] font-mono text-lo-gold uppercase tracking-wider self-end sm:self-center">
                <span>Disponible en el turno</span>
                <ArrowRight className="w-3 h-3 text-lo-gold" />
              </div>
            </div>
          )}

          {/* Strategic Concept Footer */}
          {insight.strategicConcept && (
            <div className="pt-1 border-t border-white/5 flex items-center justify-between text-[9px] text-lo-silver/80 font-mono">
              <span className="uppercase tracking-wider">
                Concepto Competitivo: <strong className="text-lo-gold">{insight.strategicConcept}</strong>
              </span>
              <span className="italic">Evaluado en el contexto del turno (sin sesgo posterior)</span>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
