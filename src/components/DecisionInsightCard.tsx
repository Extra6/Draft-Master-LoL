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
  ShieldCheck,
  Clock,
  Scale,
  Swords,
} from "lucide-react";
import { DecisionInsight } from "../types";
import { DraftEvidencePackage, EvaluationConfidence } from "../types/draftEvidence";
import { getChampIconUrl } from "../services/lolService";

interface DecisionInsightCardProps {
  insight: DecisionInsight | null | undefined;
  evidencePackage?: DraftEvidencePackage;
  confidence?: EvaluationConfidence;
  isLoading?: boolean;
  isUnavailable?: boolean;
}

export default function DecisionInsightCard({
  insight,
  evidencePackage,
  confidence,
  isLoading = false,
  isUnavailable = false,
}: DecisionInsightCardProps) {
  const [expanded, setExpanded] = useState<boolean>(true);

  const effectiveConfidence = confidence || evidencePackage?.confidence;

  if (isLoading) {
    return (
      <div
        id="decision-insight-loading"
        className="w-full bg-lo-deep/60 border border-lo-gold/20 rounded-2xl p-4 flex items-center justify-between gap-3"
      >
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 rounded-xl bg-lo-gold/10 border border-lo-gold/30 flex items-center justify-center text-lo-gold">
            <Sparkles className="w-4 h-4 text-lo-gold" />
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

  const compEvidence = evidencePackage?.compositionEvidence;
  const draftCompleteness = compEvidence?.draftCompleteness;
  const damageContrib = evidencePackage?.damageContribution;
  const alternatives = evidencePackage?.evaluatedAlternatives || [];

  const confidenceBadge = effectiveConfidence
    ? {
        HIGH: {
          label: "Confianza Alta",
          classes: "bg-emerald-500/10 border-emerald-500/30 text-emerald-300",
        },
        MEDIUM: {
          label: "Confianza Media",
          classes: "bg-amber-500/10 border-amber-500/30 text-amber-300",
        },
        LOW: {
          label: "Confianza Baja",
          classes: "bg-rose-500/10 border-rose-500/30 text-rose-300",
        },
      }[effectiveConfidence.level]
    : null;

  return (
    <div
      id="decision-insight-card"
      className="w-full bg-lo-deep/80 border border-lo-gold/30 rounded-2xl overflow-hidden shadow-xl backdrop-blur-md transition-all"
    >
      {/* Header Bar */}
      <div
        onClick={() => setExpanded(!expanded)}
        className="px-4 py-3 bg-gradient-to-r from-lo-gold/10 via-transparent to-transparent flex items-center justify-between cursor-pointer border-b border-white/5 select-none hover:bg-lo-gold/15 transition-colors gap-3"
      >
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-7 h-7 rounded-lg bg-lo-gold/15 border border-lo-gold/30 flex items-center justify-center text-lo-gold shrink-0">
            <Lightbulb className="w-4 h-4" />
          </div>
          <div className="flex items-center gap-2 flex-wrap">
            <span className="text-[10px] font-bold uppercase tracking-widest text-lo-gold font-mono whitespace-nowrap">
              Análisis Táctico
            </span>
            <span
              className={`text-[9px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-md border ${style.bg} ${style.border} ${style.text} flex items-center gap-1 whitespace-nowrap`}
            >
              {style.icon}
              {style.label}
            </span>
            {confidenceBadge && effectiveConfidence && (
              <span
                className={`text-[9px] font-mono font-bold uppercase tracking-wider px-2 py-0.5 rounded-md border flex items-center gap-1 whitespace-nowrap tabular-nums ${confidenceBadge.classes}`}
                title={effectiveConfidence.caveats?.join(" ") || effectiveConfidence.factors?.[0] || ""}
              >
                <ShieldCheck className="w-3 h-3 shrink-0" />
                {confidenceBadge.label} ({effectiveConfidence.score}%)
              </span>
            )}
            {insight.strategicConcept && (
              <span className="text-[9px] font-mono uppercase tracking-wider text-lo-silver/85 px-2 py-0.5 rounded-md bg-white/5 border border-white/10 hidden sm:inline-block">
                Concepto: {insight.strategicConcept}
              </span>
            )}
          </div>
        </div>

        <button
          type="button"
          className="text-lo-silver hover:text-lo-gold p-1 shrink-0"
          aria-label={expanded ? "Plegar análisis" : "Desplegar análisis"}
        >
          {expanded ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
        </button>
      </div>

      {/* Body Content */}
      {expanded && (
        <div className="p-4 space-y-4 text-xs">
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

          {/* Epistemic Separation: Confirmed vs Unresolved vs Conditional Risk (Partial/Full Draft) */}
          {compEvidence && (
            <div className="p-3 rounded-xl bg-white/[0.03] border border-white/10 space-y-2.5">
              <div className="flex items-center justify-between flex-wrap gap-2">
                <div className="flex items-center gap-1.5 text-cyan-300 font-mono text-[9px] font-bold uppercase tracking-wider">
                  <Clock className="w-3.5 h-3.5 shrink-0" />
                  Estado Epistémico del Tablero
                </div>
                {draftCompleteness && (
                  <span className="text-[9px] font-mono text-lo-silver/80 tabular-nums">
                    Aliados: {draftCompleteness.knownPicks}/5 • Rivales: {draftCompleteness.knownEnemyPicks}/5
                  </span>
                )}
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5 text-[11px]">
                <div className="p-2.5 rounded-lg bg-emerald-500/5 border border-emerald-500/15 space-y-1">
                  <div className="text-[9px] font-mono uppercase font-bold text-emerald-300">
                    Confirmado en Tablero
                  </div>
                  <p className="text-lo-beige/90 leading-snug">
                    {compEvidence.confirmedAspects?.[0] || "Propiedades verificadas en selecciones fijadas."}
                  </p>
                </div>

                <div className="p-2.5 rounded-lg bg-amber-500/5 border border-amber-500/15 space-y-1">
                  <div className="text-[9px] font-mono uppercase font-bold text-amber-300">
                    Pendiente por Definir
                  </div>
                  <p className="text-lo-beige/90 leading-snug">
                    {compEvidence.unresolvedAspects?.[0] || "Composición completa (5/5 por lado)."}
                  </p>
                </div>

                <div className="p-2.5 rounded-lg bg-white/5 border border-white/10 space-y-1">
                  <div className="text-[9px] font-mono uppercase font-bold text-lo-silver">
                    Riesgo Condicional
                  </div>
                  <p className="text-lo-beige/90 leading-snug">
                    {compEvidence.conditionalRisks?.[0] || "Sin riesgo condicional dominante detectado."}
                  </p>
                </div>
              </div>

              {effectiveConfidence && effectiveConfidence.caveats && effectiveConfidence.caveats.length > 0 && (
                <div className="text-[10px] font-mono text-lo-silver/80 border-t border-white/5 pt-2">
                  <strong className="text-lo-gold/90">Criterio de confianza: </strong>
                  {effectiveConfidence.caveats[0]}
                </div>
              )}
            </div>
          )}

          {/* Damage Profile Separation: Champion Contribution vs Collective Composition */}
          {damageContrib && (
            <div className="p-3 rounded-xl bg-white/[0.03] border border-white/10 grid grid-cols-1 md:grid-cols-2 gap-3 text-[11px]">
              <div className="space-y-1">
                <div className="flex items-center gap-1.5 text-[9px] font-mono uppercase font-bold text-lo-gold">
                  <Swords className="w-3.5 h-3.5 shrink-0" />
                  Aporte del Campeón ({damageContrib.championContribution.championId})
                </div>
                <p className="text-lo-beige/90 leading-snug">
                  {damageContrib.championContribution.damageDescription}
                </p>
              </div>
              <div className="space-y-1">
                <div className="flex items-center gap-1.5 text-[9px] font-mono uppercase font-bold text-cyan-300">
                  <Scale className="w-3.5 h-3.5 shrink-0" />
                  Balance Colectivo de la Composición
                </div>
                <p className="text-lo-beige/90 leading-snug">
                  {damageContrib.compositionContribution.summary}
                </p>
              </div>
            </div>
          )}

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

              <div className="shrink-0 flex items-center gap-1 text-[9px] font-mono text-lo-gold uppercase tracking-wider self-end sm:self-center whitespace-nowrap">
                <span>Disponible en el turno</span>
                <ArrowRight className="w-3 h-3 text-lo-gold" />
              </div>
            </div>
          )}

          {/* Comparative Trade-offs across Top Evaluated Alternatives */}
          {alternatives.length > 0 && (
            <div className="space-y-2 pt-1">
              <div className="text-[9px] font-mono font-bold uppercase tracking-wider text-lo-silver/80">
                Comparativa de Alternativas (Qué mejora vs Qué sacrifica)
              </div>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5">
                {alternatives.slice(0, 3).map((alt) => (
                  <div
                    key={alt.championId}
                    className="p-2.5 rounded-xl bg-white/[0.03] border border-white/10 space-y-1.5"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2 min-w-0">
                        <img
                          src={getChampIconUrl(alt.championId)}
                          alt={alt.championName}
                          className="w-6 h-6 rounded object-cover border border-white/15 shrink-0"
                        />
                        <span className="text-[11px] font-bold text-lo-beige truncate uppercase">
                          {alt.championName}
                        </span>
                      </div>
                      <span className="text-[10px] font-mono font-bold text-lo-gold tabular-nums shrink-0">
                        {alt.overallScore}/100
                      </span>
                    </div>
                    <div className="text-[10px] text-emerald-300/90 leading-snug">
                      <span className="font-bold">Mejora: </span>
                      {alt.improves?.[0] || alt.strategicDifferences?.[0] || "Estabilidad alternativa."}
                    </div>
                    <div className="text-[10px] text-amber-300/90 leading-snug">
                      <span className="font-bold">Sacrifica: </span>
                      {alt.sacrifices?.[0] || "Cambia el perfil de ejecución."}
                    </div>
                    {alt.bestContext && (
                      <div className="text-[9.5px] text-lo-silver/80 leading-snug italic border-t border-white/5 pt-1">
                        {alt.bestContext}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Strategic Concept Footer */}
          {insight.strategicConcept && (
            <div className="pt-2 border-t border-white/5 flex flex-wrap items-center justify-between gap-2 text-[9px] text-lo-silver/80 font-mono">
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
