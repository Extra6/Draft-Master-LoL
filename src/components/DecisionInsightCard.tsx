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
  Cpu,
  Layers,
  GitBranch,
  GitCompare,
  EyeOff,
} from "lucide-react";
import { DecisionInsight } from "../types";
import {
  DraftEvidencePackage,
  EvaluationConfidence,
  AnalysisOrigin,
  StrategicReasoningSummary,
  DecisionTraceability,
  BlindPickBreakdown,
} from "../types/draftEvidence";
import { getChampIconUrl, handleChampIconError } from "../services/lolService";
import { useTranslation } from "../i18n";

interface DecisionInsightCardProps {
  insight: DecisionInsight | null | undefined;
  evidencePackage?: DraftEvidencePackage;
  confidence?: EvaluationConfidence;
  analysisOrigin?: AnalysisOrigin;
  strategicReasoning?: StrategicReasoningSummary;
  decisionTrace?: DecisionTraceability;
  blindPickBreakdown?: BlindPickBreakdown;
  isLoading?: boolean;
  isUnavailable?: boolean;
}

export default function DecisionInsightCard({
  insight,
  evidencePackage,
  confidence,
  analysisOrigin,
  strategicReasoning,
  decisionTrace,
  blindPickBreakdown,
  isLoading = false,
  isUnavailable = false,
}: DecisionInsightCardProps) {
  const { t } = useTranslation();
  const [expanded, setExpanded] = useState<boolean>(true);
  const [traceExpanded, setTraceExpanded] = useState<boolean>(false);

  const effectiveConfidence = confidence || evidencePackage?.confidence;
  const effectiveOrigin = analysisOrigin || evidencePackage?.analysisOrigin || "INTERNAL_ENGINE";
  const effectiveReasoning = strategicReasoning || evidencePackage?.strategicReasoning;
  const effectiveTrace = decisionTrace || evidencePackage?.decisionTrace;
  const effectiveBlind = blindPickBreakdown || evidencePackage?.laneEvidence?.blindPickBreakdown;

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
              {t('modals.insight.loadingTitle')}
            </div>
            <div className="text-xs text-lo-silver/85 font-serif italic">
              {t('modals.insight.loadingText')}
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
            {t('modals.insight.unavailable')}
          </span>
        </div>
        <span className="text-[9px] text-lo-silver/70 italic">
          {t('modals.insight.engineOffline')}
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
      label: t('modals.insight.verdict.excellent'),
      icon: <CheckCircle2 className="w-4 h-4 text-emerald-400" />,
    },
    SOLID: {
      bg: "bg-blue-500/10",
      border: "border-blue-500/30",
      text: "text-blue-400",
      label: t('modals.insight.verdict.solid'),
      icon: <CheckCircle2 className="w-4 h-4 text-blue-400" />,
    },
    RISKY: {
      bg: "bg-amber-500/10",
      border: "border-amber-500/30",
      text: "text-amber-400",
      label: t('modals.insight.verdict.risky'),
      icon: <AlertTriangle className="w-4 h-4 text-amber-400" />,
    },
    BLUNDER: {
      bg: "bg-rose-500/10",
      border: "border-rose-500/30",
      text: "text-rose-400",
      label: t('modals.insight.verdict.blunder'),
      icon: <Flame className="w-4 h-4 text-rose-400" />,
    },
  };

  const style = verdictStyles[insight.verdict] || verdictStyles.SOLID;

  const compEvidence = evidencePackage?.compositionEvidence;
  const draftCompleteness = compEvidence?.draftCompleteness;
  const damageContrib = evidencePackage?.damageContribution;
  const alternatives = evidencePackage?.evaluatedAlternatives || [];
  const pickEvolution = evidencePackage?.pickEvolutionDelta;
  const teamStrategicState = evidencePackage?.teamStrategicState;
  const interactionTiers = evidencePackage?.interactionClassification;

  const confidenceBadge = effectiveConfidence
    ? {
        HIGH: {
          label: t('modals.insight.conf.high'),
          classes: "bg-emerald-500/10 border-emerald-500/30 text-emerald-300",
        },
        MEDIUM: {
          label: t('modals.insight.conf.medium'),
          classes: "bg-amber-500/10 border-amber-500/30 text-amber-300",
        },
        LOW: {
          label: t('modals.insight.conf.low'),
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
              {t('modals.insight.title')}
            </span>
            <span
              className={`text-[9px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-md border ${style.bg} ${style.border} ${style.text} flex items-center gap-1 whitespace-nowrap`}
            >
              {style.icon}
              {style.label}
            </span>
            <span
              className={`text-[9px] font-mono font-bold uppercase tracking-wider px-2 py-0.5 rounded-md border flex items-center gap-1 whitespace-nowrap ${
                effectiveOrigin === "AI_ENHANCED"
                  ? "bg-cyan-500/10 border-cyan-500/30 text-cyan-300"
                  : "bg-lo-gold/10 border-lo-gold/30 text-lo-gold"
              }`}
              title={
                effectiveOrigin === "AI_ENHANCED"
                  ? t('modals.insight.originAiTitle')
                  : t('modals.insight.originEngineTitle')
              }
            >
              <Cpu className="w-3 h-3 shrink-0" />
              {effectiveOrigin === "AI_ENHANCED" ? t('modals.insight.originAi') : t('modals.insight.originEngine')}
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
                {t('modals.insight.concept', { concept: insight.strategicConcept })}
              </span>
            )}
          </div>
        </div>

        <button
          type="button"
          className="text-lo-silver hover:text-lo-gold p-1 shrink-0"
          aria-label={expanded ? t('modals.insight.collapse') : t('modals.insight.expand')}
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
              {t('modals.insight.mainConclusion')}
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
                {t('modals.insight.sawRight')}
              </div>
              <p className="text-lo-beige/95 leading-relaxed font-sans text-xs">
                {insight.whatYouSawRight}
              </p>
            </div>

            <div className="p-3 rounded-xl bg-rose-500/5 border border-rose-500/20 space-y-1">
              <div className="flex items-center gap-1.5 text-rose-400 font-mono text-[9px] font-bold uppercase tracking-wider">
                <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                {t('modals.insight.missed')}
              </div>
              <p className="text-lo-beige/95 leading-relaxed font-sans text-xs">
                {insight.whatYouMissed}
              </p>
            </div>
          </div>

          {/* Capa 3: Strategic Reasoning Synthesis */}
          {effectiveReasoning && (
            <div className="p-3.5 rounded-xl bg-lo-gold/[0.04] border border-lo-gold/25 space-y-3">
              <div className="flex items-center justify-between flex-wrap gap-2">
                <div className="flex items-center gap-1.5 text-lo-gold font-mono text-[9px] font-bold uppercase tracking-wider">
                  <Layers className="w-3.5 h-3.5 shrink-0" />
                  {t('modals.insight.synthesis')}
                </div>
                <span className="text-[9px] font-mono text-lo-silver/70">
                  {t('modals.insight.tradeoff')}
                </span>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5 text-[11px]">
                <div className="p-2.5 rounded-lg bg-emerald-500/5 border border-emerald-500/15 space-y-1">
                  <div className="text-[9px] font-mono uppercase font-bold text-emerald-300">
                    {t('modals.insight.problemSolved')}
                  </div>
                  <p className="text-lo-beige/90 leading-snug">{effectiveReasoning.problemSolved}</p>
                </div>
                <div className="p-2.5 rounded-lg bg-amber-500/5 border border-amber-500/15 space-y-1">
                  <div className="text-[9px] font-mono uppercase font-bold text-amber-300">
                    {t('modals.insight.problemCreated')}
                  </div>
                  <p className="text-lo-beige/90 leading-snug">{effectiveReasoning.problemCreated}</p>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5 text-[11px]">
                <div className="p-2.5 rounded-lg bg-white/[0.03] border border-white/10 space-y-1">
                  <div className="text-[9px] font-mono uppercase font-bold text-cyan-300">
                    {t('modals.insight.teamNeeds')}
                  </div>
                  <ul className="space-y-1 text-lo-beige/85">
                    {effectiveReasoning.teamNeeds.slice(0, 2).map((n, i) => (
                      <li key={i} className="leading-snug">• {n}</li>
                    ))}
                  </ul>
                </div>
                <div className="p-2.5 rounded-lg bg-white/[0.03] border border-white/10 space-y-1">
                  <div className="text-[9px] font-mono uppercase font-bold text-lo-gold">
                    {t('modals.insight.execConditions')}
                  </div>
                  <ul className="space-y-1 text-lo-beige/85">
                    {effectiveReasoning.functioningConditions.slice(0, 2).map((c, i) => (
                      <li key={i} className="leading-snug">• {c}</li>
                    ))}
                  </ul>
                </div>
                <div className="p-2.5 rounded-lg bg-white/[0.03] border border-white/10 space-y-1">
                  <div className="text-[9px] font-mono uppercase font-bold text-emerald-300">
                    {t('modals.insight.nextPriorities')}
                  </div>
                  <ul className="space-y-1 text-lo-beige/85">
                    {effectiveReasoning.nextPickPriorities.slice(0, 2).map((p, i) => (
                      <li key={i} className="leading-snug">• {p}</li>
                    ))}
                  </ul>
                </div>
              </div>
            </div>
          )}

          {/* Blind Pick Breakdown when direct opponent is hidden/unknown */}
          {effectiveBlind && (
            <div className="p-3 rounded-xl bg-white/[0.03] border border-white/10 space-y-2">
              <div className="flex items-center justify-between flex-wrap gap-2">
                <div className="flex items-center gap-1.5 text-amber-300 font-mono text-[9px] font-bold uppercase tracking-wider">
                  <EyeOff className="w-3.5 h-3.5 shrink-0" />
                  {evidencePackage?.draftContext?.enemyRevealedPicks?.some(p => !p.isRoleConfirmed || !p.role)
                    ? t('modals.insight.blindTitleProvisional')
                    : t('modals.insight.blindTitle')}
                </div>
                <span className="text-[9px] font-mono text-lo-silver/80 tabular-nums">
                  {t('modals.insight.blindStats', { safety: effectiveBlind.individualSafety, viability: effectiveBlind.roleViabilityScore, uncertainty: effectiveBlind.matchupUncertainty })}
                </span>
              </div>
              <p className="text-[11px] text-lo-beige/90 leading-snug">
                {effectiveBlind.structuralCost ? `${effectiveBlind.structuralCost} ` : ""}
                {effectiveBlind.executionRisk}
              </p>
            </div>
          )}

          {/* Epistemic Separation: Confirmed vs Unresolved vs Conditional Risk */}
          {compEvidence && (
            <div className="p-3 rounded-xl bg-white/[0.03] border border-white/10 space-y-2.5">
              <div className="flex items-center justify-between flex-wrap gap-2">
                <div className="flex items-center gap-1.5 text-cyan-300 font-mono text-[9px] font-bold uppercase tracking-wider">
                  <Clock className="w-3.5 h-3.5 shrink-0" />
                  {t('modals.insight.epistemic')}
                </div>
                {draftCompleteness && (
                  <span className="text-[9px] font-mono text-lo-silver/80 tabular-nums">
                    {t('modals.insight.knownPicks', { allies: draftCompleteness.knownPicks, enemies: draftCompleteness.knownEnemyPicks })}
                  </span>
                )}
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5 text-[11px]">
                <div className="p-2.5 rounded-lg bg-emerald-500/5 border border-emerald-500/15 space-y-1">
                  <div className="text-[9px] font-mono uppercase font-bold text-emerald-300">
                    {t('modals.insight.confirmed')}
                  </div>
                  <p className="text-lo-beige/90 leading-snug">
                    {compEvidence.confirmedAspects?.[0] || t('modals.insight.confirmedDefault')}
                  </p>
                </div>

                <div className="p-2.5 rounded-lg bg-amber-500/5 border border-amber-500/15 space-y-1">
                  <div className="text-[9px] font-mono uppercase font-bold text-amber-300">
                    {t('modals.insight.pending')}
                  </div>
                  <p className="text-lo-beige/90 leading-snug">
                    {compEvidence.unresolvedAspects?.[0] ||
                      (draftCompleteness && !draftCompleteness.isDraftComplete
                        ? t('modals.insight.pendingPartial')
                        : t('modals.insight.pendingDefault'))}
                  </p>
                </div>

                <div className="p-2.5 rounded-lg bg-white/5 border border-white/10 space-y-1">
                  <div className="text-[9px] font-mono uppercase font-bold text-lo-silver">
                    {t('modals.insight.conditionalRisk')}
                  </div>
                  <p className="text-lo-beige/90 leading-snug">
                    {compEvidence.conditionalRisks?.[0] || t('modals.insight.conditionalRiskDefault')}
                  </p>
                </div>
              </div>

              {effectiveConfidence && effectiveConfidence.caveats && effectiveConfidence.caveats.length > 0 && (
                <div className="text-[10px] font-mono text-lo-silver/80 border-t border-white/5 pt-2">
                  <strong className="text-lo-gold/90">{t('modals.insight.confidenceCriterion')} </strong>
                  {effectiveConfidence.caveats[0]}
                </div>
              )}
            </div>
          )}

          {/* Damage Profile Separation */}
          {damageContrib && (
            <div className="p-3 rounded-xl bg-white/[0.03] border border-white/10 grid grid-cols-1 md:grid-cols-2 gap-3 text-[11px]">
              <div className="space-y-1">
                <div className="flex items-center gap-1.5 text-[9px] font-mono uppercase font-bold text-lo-gold">
                  <Swords className="w-3.5 h-3.5 shrink-0" />
                  {t('modals.insight.championContribution', { champion: damageContrib.championContribution.championId })}
                </div>
                <p className="text-lo-beige/90 leading-snug">
                  {damageContrib.championContribution.damageDescription}
                </p>
              </div>
              <div className="space-y-1">
                <div className="flex items-center gap-1.5 text-[9px] font-mono uppercase font-bold text-cyan-300">
                  <Scale className="w-3.5 h-3.5 shrink-0" />
                  {t('modals.insight.collectiveBalance')}
                </div>
                <p className="text-lo-beige/90 leading-snug">
                  {damageContrib.compositionContribution.summary}
                </p>
              </div>
            </div>
          )}

          {/* Evolución del Pick, Estado Estratégico y Análisis Contrafactual */}
          {(pickEvolution || teamStrategicState || interactionTiers) && (
            <div className="p-3.5 rounded-xl bg-black/25 border border-lo-gold/25 space-y-3 text-[11px]">
              <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-white/10">
                <div className="flex items-center gap-1.5 text-lo-gold font-mono text-[9.5px] font-bold uppercase tracking-wider">
                  <GitCompare className="w-3.5 h-3.5 shrink-0" />
                  {t('modals.insight.evolution')}
                </div>
                {pickEvolution && (
                  <div className="flex items-center gap-2.5 font-mono text-[10px] tabular-nums">
                    <span className={pickEvolution.deltaLane >= 0 ? "text-emerald-300" : "text-rose-300"}>
                      {t('modals.insight.deltaLane')} {pickEvolution.deltaLane > 0 ? `+${pickEvolution.deltaLane}` : pickEvolution.deltaLane}
                    </span>
                    <span className={pickEvolution.deltaComp >= 0 ? "text-emerald-300" : "text-rose-300"}>
                      {t('modals.insight.deltaComp')} {pickEvolution.deltaComp > 0 ? `+${pickEvolution.deltaComp}` : pickEvolution.deltaComp}
                    </span>
                    <span className={pickEvolution.deltaOverall >= 0 ? "text-lo-gold font-bold" : "text-rose-300 font-bold"}>
                      {t('modals.insight.deltaOverall')} {pickEvolution.deltaOverall > 0 ? `+${pickEvolution.deltaOverall}` : pickEvolution.deltaOverall}
                    </span>
                  </div>
                )}
              </div>

              {pickEvolution && (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                  <div className="p-2.5 rounded-lg bg-white/[0.03] border border-white/10 space-y-1">
                    <div className="text-[9px] font-mono uppercase font-bold text-lo-gold">
                      {t('modals.insight.whatChanged')}
                    </div>
                    <p className="text-lo-beige/90 leading-snug">{pickEvolution.whatChanged}</p>
                    <p className="text-[10px] text-cyan-300/90 leading-snug">
                      {t('modals.insight.transition', { shift: pickEvolution.winConditionShift })}
                    </p>
                  </div>
                  <div className="p-2.5 rounded-lg bg-white/[0.03] border border-white/10 space-y-1">
                    <div className="text-[9px] font-mono uppercase font-bold text-amber-300">
                      {t('modals.insight.opportunityClosed')}
                    </div>
                    <p className="text-lo-beige/90 leading-snug">{pickEvolution.opportunityClosed}</p>
                    <p className="text-[10px] text-rose-300/90 leading-snug">
                      {t('modals.insight.rivalResponse', { response: pickEvolution.enemyBestResponseNow })}
                    </p>
                  </div>
                </div>
              )}

              {teamStrategicState && (
                <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5">
                  <div className="p-2.5 rounded-lg bg-white/[0.03] border border-white/10 space-y-1">
                    <div className="text-[9px] font-mono uppercase font-bold text-cyan-300">
                      {t('modals.insight.identityTempo')}
                    </div>
                    <div className="text-lo-beige font-semibold">{teamStrategicState.identity.primaryIdentity}</div>
                    <div className="text-[10px] font-mono text-lo-silver/85 tabular-nums">
                      {t('modals.insight.tempoScores', { early: teamStrategicState.tempo.earlyScore, mid: teamStrategicState.tempo.midScore, late: teamStrategicState.tempo.lateScore })}
                    </div>
                    <p className="text-[10px] text-lo-silver/80 leading-snug">
                      {teamStrategicState.tempo.snowballVsStabilization}
                    </p>
                  </div>

                  <div className="p-2.5 rounded-lg bg-white/[0.03] border border-white/10 space-y-1">
                    <div className="text-[9px] font-mono uppercase font-bold text-emerald-300">
                      {t('modals.insight.accessControl')}
                    </div>
                    {teamStrategicState.accessAndControl.engageTaxonomy.length > 0 ? (
                      <ul className="space-y-0.5 text-[10px] text-lo-beige/90">
                        {teamStrategicState.accessAndControl.engageTaxonomy.slice(0, 3).map((tool, i) => (
                          <li key={i}>
                            <strong className="text-lo-gold">{tool.championId}</strong> ({tool.mode}): {tool.reliable ? t('modals.insight.reliable') : t('modals.insight.conditional')}
                          </li>
                        ))}
                      </ul>
                    ) : (
                      <p className="text-[10px] text-lo-silver/75">{t('modals.insight.noEngage')}</p>
                    )}
                    <p className="text-[10px] text-lo-silver/80 leading-snug">
                      {teamStrategicState.accessAndControl.damageProtectionNote}
                    </p>
                  </div>

                  <div className="p-2.5 rounded-lg bg-white/[0.03] border border-white/10 space-y-1">
                    <div className="text-[9px] font-mono uppercase font-bold text-rose-300">
                      {t('modals.insight.urgency', { level: teamStrategicState.waitingRisk.level })}
                    </div>
                    <p className="text-[10px] text-lo-beige/85 leading-snug">
                      {teamStrategicState.waitingRisk.reason}
                    </p>
                    {pickEvolution?.highestPriorityNextPick && (
                      <p className="text-[10px] text-emerald-300 leading-snug">
                        {t('modals.insight.nextFocus', { focus: pickEvolution.highestPriorityNextPick })}
                      </p>
                    )}
                  </div>
                </div>
              )}

              {pickEvolution?.alternativeComparison && (
                <div className="px-2.5 py-2 rounded-lg bg-lo-gold/5 border border-lo-gold/20 text-[10.5px] text-lo-beige/90">
                  <strong className="text-lo-gold font-mono uppercase text-[9.5px] mr-1.5">{t('modals.insight.counterfactual')}</strong>
                  {pickEvolution.alternativeComparison}
                </div>
              )}

              {interactionTiers &&
                (interactionTiers.confirmedMechanical.length > 0 ||
                  interactionTiers.probableStrategic.length > 0 ||
                  interactionTiers.conditionalSynergy.length > 0) && (
                  <div className="pt-2 border-t border-white/10 grid grid-cols-1 md:grid-cols-3 gap-2 text-[10px]">
                    <div>
                      <span className="font-mono uppercase text-[9px] text-emerald-300 block mb-0.5">
                        {t('modals.insight.mechConfirmed')}
                      </span>
                      <span className="text-lo-silver/85">
                        {interactionTiers.confirmedMechanical[0] || t('modals.insight.noMechCombo')}
                      </span>
                    </div>
                    <div>
                      <span className="font-mono uppercase text-[9px] text-cyan-300 block mb-0.5">
                        {t('modals.insight.probableSynergy')}
                      </span>
                      <span className="text-lo-silver/85">
                        {interactionTiers.probableStrategic[0] || t('modals.insight.roleAlignment')}
                      </span>
                    </div>
                    <div>
                      <span className="font-mono uppercase text-[9px] text-amber-300 block mb-0.5">
                        {t('modals.insight.conditionalSynergy')}
                      </span>
                      <span className="text-lo-silver/85">
                        {interactionTiers.conditionalSynergy[0] || t('modals.insight.noWindowReq')}
                      </span>
                    </div>
                  </div>
                )}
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
                    referrerPolicy="no-referrer"
                    onError={(e) => handleChampIconError(e, insight.betterAlternative!.championId!)}
                    className="w-full h-full object-cover"
                  />
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <span className="text-[9px] font-bold uppercase tracking-widest text-lo-gold font-mono">
                      {insight.betterAlternative.isClearlySuperior
                        ? t('modals.insight.altSuperior')
                        : t('modals.insight.altViable')}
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
                <span>{t('modals.insight.availableThisTurn')}</span>
                <ArrowRight className="w-3 h-3 text-lo-gold" />
              </div>
            </div>
          )}

          {/* Comparative Trade-offs across Top Evaluated Alternatives */}
          {alternatives.length > 0 && (
            <div className="space-y-2 pt-1">
              <div className="text-[9px] font-mono font-bold uppercase tracking-wider text-lo-silver/80">
                {t('modals.insight.altComparison')}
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
                          referrerPolicy="no-referrer"
                          onError={(e) => handleChampIconError(e, alt.championId)}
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
                      <span className="font-bold">{t('modals.insight.improves')} </span>
                      {alt.improves?.[0] || alt.strategicDifferences?.[0] || t('modals.insight.improvesDefault')}
                    </div>
                    <div className="text-[10px] text-amber-300/90 leading-snug">
                      <span className="font-bold">{t('modals.insight.sacrifices')} </span>
                      {alt.sacrifices?.[0] || t('modals.insight.sacrificesDefault')}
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

          {/* Expandable Full Decision Traceability Drawer (Section 13) */}
          {effectiveTrace && (
            <div className="border border-white/10 rounded-xl overflow-hidden bg-black/25">
              <button
                type="button"
                id="toggle-decision-trace-btn"
                onClick={() => setTraceExpanded(!traceExpanded)}
                className="w-full px-3.5 py-2.5 flex items-center justify-between text-left hover:bg-white/5 transition-colors"
              >
                <div className="flex items-center gap-2 text-[10px] font-mono font-bold uppercase tracking-wider text-cyan-300">
                  <GitBranch className="w-3.5 h-3.5" />
                  {t('modals.insight.trace')}
                </div>
                {traceExpanded ? (
                  <ChevronUp className="w-4 h-4 text-lo-silver" />
                ) : (
                  <ChevronDown className="w-4 h-4 text-lo-silver" />
                )}
              </button>

              {traceExpanded && (
                <div className="p-3.5 border-t border-white/10 space-y-3 text-[11px] bg-black/30">
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    <div className="space-y-1">
                      <div className="text-[9px] font-mono font-bold uppercase text-lo-gold">
                        {t('modals.insight.dataSources')}
                      </div>
                      <ul className="space-y-1 text-lo-silver/90">
                        {effectiveTrace.dataSourcesUsed.map((s, idx) => (
                          <li key={idx}>• {s}</li>
                        ))}
                      </ul>
                    </div>

                    <div className="space-y-1">
                      <div className="text-[9px] font-mono font-bold uppercase text-lo-gold">
                        {t('modals.insight.rules')}
                      </div>
                      <ul className="space-y-1 text-lo-silver/90">
                        {effectiveTrace.appliedRules.map((r, idx) => (
                          <li key={idx}>• {r}</li>
                        ))}
                      </ul>
                    </div>
                  </div>

                  {effectiveTrace.relevantAbilities.length > 0 && (
                    <div className="space-y-1.5">
                      <div className="text-[9px] font-mono font-bold uppercase text-cyan-300">
                        {t('modals.insight.abilities')}
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                        {effectiveTrace.relevantAbilities.map((ab, idx) => (
                          <div
                            key={idx}
                            className="p-2 rounded bg-white/5 border border-white/10 text-[10px]"
                          >
                            <span className="font-bold text-lo-gold">{ab.ability}</span>
                            <span className="text-lo-silver/85 block">{ab.effect}</span>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    <div className="space-y-1">
                      <div className="text-[9px] font-mono font-bold uppercase text-emerald-300">
                        {t('modals.insight.satisfied')}
                      </div>
                      <ul className="space-y-1 text-lo-silver/90">
                        {(effectiveTrace.satisfiedConditions.length > 0
                          ? effectiveTrace.satisfiedConditions
                          : [t('modals.insight.satisfiedDefault')]).map((c, idx) => (
                          <li key={idx}>• {c}</li>
                        ))}
                      </ul>
                    </div>
                    <div className="space-y-1">
                      <div className="text-[9px] font-mono font-bold uppercase text-amber-300">
                        {t('modals.insight.hidden')}
                      </div>
                      <ul className="space-y-1 text-lo-silver/90">
                        {(effectiveTrace.hiddenOrUnknownInfo.length > 0
                          ? effectiveTrace.hiddenOrUnknownInfo
                          : [t('modals.insight.hiddenDefault')]).map((h, idx) => (
                          <li key={idx}>• {h}</li>
                        ))}
                      </ul>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-1 border-t border-white/5">
                    <div className="space-y-1">
                      <div className="text-[9px] font-mono font-bold uppercase text-lo-silver">
                        {t('modals.insight.assumptions')}
                      </div>
                      <ul className="space-y-1 text-lo-silver/80">
                        {effectiveTrace.assumptions.map((a, idx) => (
                          <li key={idx}>• {a}</li>
                        ))}
                      </ul>
                    </div>
                    <div className="space-y-1">
                      <div className="text-[9px] font-mono font-bold uppercase text-rose-300">
                        {t('modals.insight.whatWouldChange')}
                      </div>
                      <ul className="space-y-1 text-lo-silver/85">
                        {effectiveTrace.whatWouldChangeConclusion.map((w, idx) => (
                          <li key={idx}>• {w}</li>
                        ))}
                      </ul>
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Strategic Concept Footer */}
          {insight.strategicConcept && (
            <div className="pt-2 border-t border-white/5 flex flex-wrap items-center justify-between gap-2 text-[9px] text-lo-silver/80 font-mono">
              <span className="uppercase tracking-wider">
                {t('modals.insight.competitiveConcept')} <strong className="text-lo-gold">{insight.strategicConcept}</strong>
              </span>
              <span className="italic">{t('modals.insight.evaluatedInContext')}</span>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
