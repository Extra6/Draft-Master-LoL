/**
 * Panel de resultado de evaluación (escenarios/duelo de debate) (extraído de App.tsx, sin cambios de comportamiento).
 */
import React from "react";
import type { Champion, DraftEvaluation, DebateResponse, DraftScenario, DraftState, ActiveSlot, Role } from "../../types";
import { motion } from "motion/react";
import { ChevronRight, RotateCcw, CheckCircle2, XCircle, Brain, Sparkles, Sword, Swords, Shield, Zap, AlertTriangle, Play } from "lucide-react";
import { getChampIconUrl, handleChampIconError } from "../../services/lolService";
import { AnalysisPanel } from "./DraftPanels";
import DecisionInsightCard from "../DecisionInsightCard";
import { EdgeLabelChip, EdgeLabelToggle } from "./EdgeLabelChip";

export interface ScenarioEvaluationPanelProps {
  debateResponse: DebateResponse | null;
  debateText: string;
  draft: DraftState | null;
  evaluating: boolean;
  evaluation: DraftEvaluation | null;
  handleContinueScenarioDraft: () => void;
  handleDebateSubmit: () => void | Promise<void>;
  handleInspectScenarioBoard: () => void;
  handleNewScenarioFromEvaluation: () => void;
  handleRetryDilemma: () => void;
  handleRetryEvaluation: () => void | Promise<void>;
  isDebating: boolean;
  proceedAfterEvaluation: () => void | Promise<void>;
  scenario: DraftScenario | null;
  selectedChamp: Champion | null;
  setDebateText: (v: string) => void;
  setEvaluation: (v: DraftEvaluation | null) => void;
  setSelectedChamp: (v: Champion | null) => void;
  setShowLobby: (v: boolean) => void;
}

export function ScenarioEvaluationPanel({ debateResponse, debateText, draft, evaluating, evaluation, handleContinueScenarioDraft, handleDebateSubmit, handleInspectScenarioBoard, handleNewScenarioFromEvaluation, handleRetryDilemma, handleRetryEvaluation, isDebating, proceedAfterEvaluation, scenario, selectedChamp, setDebateText, setEvaluation, setSelectedChamp, setShowLobby }: ScenarioEvaluationPanelProps) {
  return (
    <>
                {evaluation && (
                  <motion.div
                    initial={{ opacity: 0, y: 30 }}
                    animate={{ opacity: 1, y: 0 }}
                    className="max-w-5xl mx-auto w-full space-y-10 pb-20"
                  >
                    <div className="bg-lo-border/90 border-2 border-lo-gold/30 p-6 lg:p-10 rounded-3xl lg:rounded-[2.5rem] relative overflow-hidden backdrop-blur-2xl shadow-2xl">
                      <div className="flex flex-col md:flex-row gap-6 lg:gap-12 items-start relative z-10">
                        <div className="flex flex-col items-center gap-6 shrink-0 w-full md:w-auto">
                          <div className="relative w-32 h-32 lg:w-48 lg:h-48 flex items-center justify-center scale-100 lg:scale-110">
                            <svg className="w-full h-full transform -rotate-90">
                              <circle
                                cx="64"
                                cy="64"
                                r="60"
                                stroke="currentColor"
                                strokeWidth="6"
                                fill="transparent"
                                className="text-lo-deep/50 lg:hidden"
                              />
                              <circle
                                cx="96"
                                cy="96"
                                r="90"
                                stroke="currentColor"
                                strokeWidth="10"
                                fill="transparent"
                                className="text-lo-deep/50 hidden lg:block"
                              />

                              <circle
                                cx="64"
                                cy="64"
                                r="60"
                                stroke="currentColor"
                                strokeWidth="6"
                                fill="transparent"
                                strokeDasharray={377}
                                strokeDashoffset={
                                  evaluation.isUnavailable
                                    ? 377
                                    : 377 -
                                      (377 *
                                        (debateResponse?.finalScore ??
                                          evaluation.score)) /
                                        100
                                }
                                className={`${evaluation.isUnavailable ? "text-lo-silver/30" : (debateResponse?.finalScore ?? evaluation.score) > 75 ? "text-green-500" : (debateResponse?.finalScore ?? evaluation.score) > 50 ? "text-lo-gold" : "text-lo-red"} transition-all duration-1000 shadow-[0_0_10px_currentColor] lg:hidden`}
                              />
                              <circle
                                cx="96"
                                cy="96"
                                r="90"
                                stroke="currentColor"
                                strokeWidth="10"
                                fill="transparent"
                                strokeDasharray={565}
                                strokeDashoffset={
                                  evaluation.isUnavailable
                                    ? 565
                                    : 565 -
                                      (565 *
                                        (debateResponse?.finalScore ??
                                          evaluation.score)) /
                                        100
                                }
                                className={`${evaluation.isUnavailable ? "text-lo-silver/30" : (debateResponse?.finalScore ?? evaluation.score) > 75 ? "text-green-500" : (debateResponse?.finalScore ?? evaluation.score) > 50 ? "text-lo-gold" : "text-lo-red"} transition-all duration-1000 shadow-[0_0_10px_currentColor] hidden lg:block`}
                              />
                            </svg>
                            <div className="absolute flex flex-col items-center">
                              <span className="text-4xl lg:text-6xl font-bold font-mono tracking-tighter italic tabular-nums">
                                {evaluation.isUnavailable ? "N/A" : (debateResponse?.finalScore ?? evaluation.score)}
                              </span>
                              <span className="text-[8px] lg:text-[10px] font-bold uppercase tracking-[0.3em] text-lo-silver mt-[-5px] whitespace-nowrap">
                                {evaluation.isUnavailable ? "Fuera de línea" : "Valor Global"}
                              </span>
                            </div>
                          </div>

                          {selectedChamp && (
                            <div className="text-center">
                              <div className="w-24 h-24 rounded-2xl overflow-hidden border-2 border-lo-gold/30 mb-3 mx-auto">
                                <img
                                  src={getChampIconUrl(selectedChamp.id)}
                                  alt={selectedChamp.name}
                                  referrerPolicy="no-referrer"
                                  onError={(e) => handleChampIconError(e, selectedChamp.id)}
                                  className="w-full h-full object-cover"
                                />
                              </div>
                              <h4 className="text-lg font-serif italic text-lo-gold">
                                {selectedChamp.name}
                              </h4>
                            </div>
                          )}
                        </div>

                        <div className="flex-1 space-y-6">
                          <div className="flex flex-wrap items-center gap-3">
                            <div className={`px-4 py-1.5 text-lo-deep text-[10px] font-bold uppercase tracking-[0.25em] rounded-lg whitespace-nowrap ${
                              evaluation.isUnavailable ? "bg-lo-silver text-lo-deep" : "bg-lo-gold text-lo-deep"
                            }`}>
                              {evaluation.isUnavailable ? "Evaluación No Disponible" : "Evaluación Táctica"}
                            </div>
                            {!evaluation.isUnavailable && (() => {
                              const origin = evaluation.analysisOrigin || evaluation.evidencePackage?.analysisOrigin || "INTERNAL_ENGINE";
                              const isAi = origin === "AI_ENHANCED";
                              return (
                                <div
                                  className={`px-3 py-1.5 rounded-lg text-[10px] font-mono font-bold uppercase tracking-wider border whitespace-nowrap ${
                                    isAi
                                      ? "bg-lo-blue/10 border-lo-blue/30 text-[#00a3db]"
                                      : "bg-emerald-500/10 border-emerald-500/30 text-emerald-300"
                                  }`}
                                >
                                  {isAi ? "Motor + IA" : "Motor Determinista"}
                                </div>
                              );
                            })()}
                            {(() => {
                              const conf = evaluation.confidence || evaluation.evidencePackage?.confidence;
                              if (!conf || evaluation.isUnavailable) return null;
                              const confStyles = conf.level === "HIGH"
                                ? "bg-emerald-500/10 border-emerald-500/30 text-emerald-300"
                                : conf.level === "MEDIUM"
                                ? "bg-amber-500/10 border-amber-500/30 text-amber-300"
                                : "bg-rose-500/10 border-rose-500/30 text-rose-300";
                              const confLabel = conf.level === "HIGH" ? "Alta" : conf.level === "MEDIUM" ? "Media" : "Baja";
                              return (
                                <div
                                  className={`px-3 py-1.5 rounded-lg text-[10px] font-mono font-bold uppercase tracking-wider border tabular-nums whitespace-nowrap ${confStyles}`}
                                  title={conf.caveats?.join(" ") || conf.factors?.join(" ") || ""}
                                >
                                  Confianza: {confLabel} ({conf.score}%)
                                </div>
                              );
                            })()}
                            {debateResponse && (
                              <div
                                className={`px-4 py-1.5 rounded-lg text-[10px] font-bold uppercase tracking-[0.15em] border whitespace-nowrap ${debateResponse.agreesWithUser ? "bg-green-500/10 border-green-500/30 text-green-400" : "bg-lo-red/10 border-lo-red/30 text-lo-red"}`}
                              >
                                Debate:{" "}
                                {debateResponse.agreesWithUser
                                  ? "Criterio Ajustado"
                                  : "Veredicto Mantenido"}
                              </div>
                            )}
                          </div>

                          {/* Dual-Dimension Strategic Evaluation Panels: Lane Value vs Composition Value */}
                          {!evaluation.isUnavailable && (typeof evaluation.laneValue === "number" || typeof evaluation.compositionValue === "number") && (
                            <div className="flex items-center justify-between text-[9px] text-lo-silver/50 font-mono">
                              <span>Ventaja orientativa de draft, no una probabilidad de ganar.</span>
                              <EdgeLabelToggle />
                            </div>
                          )}
                          {!evaluation.isUnavailable && (typeof evaluation.laneValue === "number" || typeof evaluation.compositionValue === "number") && (
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                              {/* Lane Value Dimension */}
                              <div className="p-4 rounded-2xl bg-lo-deep/60 border border-lo-gray/30 space-y-2 relative overflow-hidden">
                                <div className="flex items-center justify-between">
                                  <div className="flex items-center gap-2">
                                    <Swords className="w-4 h-4 text-amber-400" />
                                    <span className="text-[10px] font-bold uppercase tracking-widest text-amber-400 font-mono">
                                      Valor de Línea
                                    </span>
                                  </div>
                                  <span className={`text-base font-bold font-mono px-2.5 py-0.5 rounded-md border tabular-nums ${
                                    (evaluation.laneValue ?? 0) >= 73
                                      ? "text-emerald-400 bg-emerald-500/10 border-emerald-500/30"
                                      : (evaluation.laneValue ?? 0) >= 56
                                      ? "text-amber-400 bg-amber-500/10 border-amber-500/30"
                                      : "text-rose-400 bg-rose-500/10 border-rose-500/30"
                                  }`}>
                                    {evaluation.laneValue ?? "—"}/100
                                  </span>
                                </div>
                                <div className="flex items-center justify-between gap-2">
                                  <p className="text-[9px] uppercase tracking-wider text-lo-silver/70 font-mono">
                                    Matchup Directo y Fase Temprana
                                  </p>
                                  <EdgeLabelChip value={evaluation.laneValue} />
                                </div>
                                {evaluation.laneAnalysis && (
                                  <p className="text-xs text-lo-beige/90 leading-relaxed font-serif italic pt-1">
                                    {evaluation.laneAnalysis}
                                  </p>
                                )}
                              </div>

                              {/* Composition Value Dimension */}
                              <div className="p-4 rounded-2xl bg-lo-deep/60 border border-lo-gray/30 space-y-2 relative overflow-hidden">
                                <div className="flex items-center justify-between">
                                  <div className="flex items-center gap-2">
                                    <Shield className="w-4 h-4 text-cyan-400" />
                                    <span className="text-[10px] font-bold uppercase tracking-widest text-cyan-400 font-mono">
                                      Valor de Composición
                                    </span>
                                  </div>
                                  <span className={`text-base font-bold font-mono px-2.5 py-0.5 rounded-md border tabular-nums ${
                                    (evaluation.compositionValue ?? 0) >= 73
                                      ? "text-emerald-400 bg-emerald-500/10 border-emerald-500/30"
                                      : (evaluation.compositionValue ?? 0) >= 56
                                      ? "text-cyan-400 bg-cyan-500/10 border-cyan-500/30"
                                      : "text-rose-400 bg-rose-500/10 border-rose-500/30"
                                  }`}>
                                    {evaluation.compositionValue ?? "—"}/100
                                  </span>
                                </div>
                                <div className="flex items-center justify-between gap-2">
                                  <p className="text-[9px] uppercase tracking-wider text-lo-silver/70 font-mono">
                                    Sinergias 5v5 y Condiciones de Victoria
                                  </p>
                                  <EdgeLabelChip value={evaluation.compositionValue} />
                                </div>
                                {evaluation.compositionAnalysis && (
                                  <p className="text-xs text-lo-beige/90 leading-relaxed font-serif italic pt-1">
                                    {evaluation.compositionAnalysis}
                                  </p>
                                )}
                              </div>
                            </div>
                          )}

                          {evaluation.isUnavailable ? (
                            <div className="p-5 rounded-2xl bg-amber-500/10 border border-amber-500/30 text-left space-y-3">
                              <div className="flex items-center gap-2 text-amber-400 font-mono font-bold uppercase tracking-wider text-xs">
                                <AlertTriangle className="w-4 h-4 shrink-0" />
                                Evaluación no disponible temporalmente
                              </div>
                              <p className="text-xs lg:text-sm text-lo-beige/90 leading-relaxed font-sans not-italic">
                                El motor de análisis estratégico no pudo evaluar esta decisión debido a una indisponibilidad temporal del servicio.
                                Esto <span className="text-amber-300 font-semibold">no representa una mala jugada ni una calificación de error</span>.
                                Esta decisión <span className="text-amber-300 font-semibold">no fue registrada como BLUNDER ni afectará tus estadísticas de progreso</span>.
                              </p>
                              {evaluation.explanation && (
                                <p className="text-xs text-lo-silver/70 font-mono italic">
                                  {evaluation.explanation}
                                </p>
                              )}
                              <div className="pt-1">
                                <button
                                  type="button"
                                  onClick={handleRetryEvaluation}
                                  disabled={evaluating}
                                  className="px-4 py-2.5 bg-lo-gold text-lo-deep font-bold uppercase tracking-wider text-[11px] rounded-xl hover:bg-white transition-all flex items-center gap-2 disabled:opacity-50"
                                >
                                  <RotateCcw className={`w-3.5 h-3.5 ${evaluating ? "animate-spin" : ""}`} />
                                  {evaluating ? "Reintentando..." : "Reintentar Evaluación"}
                                </button>
                              </div>
                            </div>
                          ) : (
                            <div className="prose prose-invert max-w-none text-lo-beige/90 text-sm lg:text-lg leading-relaxed font-serif italic space-y-4 whitespace-pre-line text-center lg:text-left">
                              {debateResponse ? (
                                debateResponse.aiVerdict
                              ) : (
                                <div className="space-y-4 not-prose">
                                  {evaluation.overallAnalysis && (
                                    <div className="p-4 rounded-xl bg-lo-gold/5 border border-lo-gold/20 text-xs lg:text-sm font-sans not-italic text-lo-beige/90 space-y-1.5 text-left">
                                      <div className="text-[10px] font-bold uppercase tracking-widest text-lo-gold font-mono">
                                        Síntesis Estratégica Global
                                      </div>
                                      <p className="leading-relaxed">{evaluation.overallAnalysis}</p>
                                    </div>
                                  )}
                                  <div className="text-sm lg:text-base leading-relaxed font-serif italic text-lo-beige/90 text-left">
                                    {evaluation.explanation}
                                  </div>
                                </div>
                              )}
                            </div>
                          )}

                          {/* Debate System */}
                          {!debateResponse && !evaluation.isUnavailable && (
                            <div className="mt-10 pt-8 border-t border-white/5 space-y-4">
                              <div className="flex items-center gap-3">
                                <Brain className="w-4 h-4 text-lo-gold" />
                                <span className="text-[10px] font-bold uppercase tracking-[0.2em] text-lo-gold">
                                  ¿En desacuerdo con el análisis? Defiende tu criterio estratégico.
                                </span>
                              </div>
                              <div className="flex gap-4">
                                <textarea
                                  value={debateText}
                                  onChange={(e) =>
                                    setDebateText(e.target.value)
                                  }
                                  placeholder="Argumenta tu lectura táctica (ej. 'Este pick conserva ambigüedad de líneas para evitar counter directo en mid')..."
                                  className="flex-1 bg-white/5 border border-white/10 rounded-xl p-4 text-sm focus:outline-none focus:ring-1 focus:ring-lo-gold/50 transition-all min-h-[100px] font-serif"
                                />
                                <button
                                  onClick={handleDebateSubmit}
                                  disabled={!debateText || isDebating}
                                  className="self-end px-6 py-4 bg-lo-border border border-lo-gold/30 rounded-xl text-xs font-bold uppercase tracking-widest hover:bg-lo-gold/10 disabled:opacity-30 disabled:grayscale transition-all h-full whitespace-nowrap"
                                >
                                  {isDebating ? "EVALUANDO..." : "DEBATIR"}
                                </button>
                              </div>
                            </div>
                          )}
                        </div>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                      <AnalysisPanel
                        title="Fortalezas Estratégicas"
                        items={evaluation.pros}
                        icon={
                          <CheckCircle2 className="w-5 h-5 text-green-500" />
                        }
                        color="green"
                      />
                      <AnalysisPanel
                        title="Riesgos y Vulnerabilidades"
                        items={evaluation.cons}
                        icon={<XCircle className="w-5 h-5 text-lo-red" />}
                        color="red"
                      />
                    </div>

                    {/* Pedagogical Principle & Learning Insight */}
                    {evaluation.insight && (
                      <DecisionInsightCard
                        insight={evaluation.insight}
                        evidencePackage={evaluation.evidencePackage}
                        confidence={evaluation.confidence}
                        analysisOrigin={evaluation.analysisOrigin}
                        strategicReasoning={evaluation.strategicReasoning}
                        decisionTrace={evaluation.decisionTrace}
                        blindPickBreakdown={evaluation.blindPickBreakdown}
                      />
                    )}

                    <div className="bg-lo-gold/5 border border-lo-gold/20 p-6 lg:p-10 rounded-3xl lg:rounded-[2.5rem] space-y-8">
                      <div className="flex items-center gap-4">
                        <Zap className="w-6 h-6 text-lo-gold" />
                        <h4 className="text-xs lg:text-sm font-bold uppercase tracking-[0.3em] text-lo-gold underline decoration-lo-gold/30 underline-offset-8">
                          Consejos
                        </h4>
                      </div>
                      <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
                        {evaluation.tacticalTips.map((tip, i) => (
                          <div key={i} className="flex flex-col gap-4">
                            <div className="flex items-center justify-center w-10 h-10 rounded-full bg-lo-gold/10 border border-lo-gold/40 text-lo-gold font-mono text-sm font-bold shrink-0">
                              {i + 1}
                            </div>
                            <p className="text-xs lg:text-sm text-lo-beige/80 leading-relaxed font-serif italic">
                              {tip}
                            </p>
                          </div>
                        ))}
                      </div>
                    </div>

                    <div className="flex flex-col md:flex-row gap-8 items-center bg-lo-border/30 p-6 lg:p-10 rounded-3xl lg:rounded-[2.5rem] border border-white/5">
                      {evaluation.alternativeSuggestions && evaluation.alternativeSuggestions.length > 0 && (
                        <div className="flex-1 w-full space-y-4">
                          <div className="flex items-center gap-3 mb-2">
                            <Sword className="w-4 h-4 text-lo-gold" />
                            <div className="text-[10px] font-bold uppercase tracking-widest text-lo-gold">
                              Alternativas Tácticas
                            </div>
                          </div>
                          <div className="flex flex-wrap gap-3">
                            {evaluation.alternativeSuggestions.map((alt, i) => (
                              <div
                                key={i}
                                className="px-5 py-2.5 bg-lo-deep/60 border border-lo-gold/30 rounded-xl text-xs font-bold text-lo-gold uppercase tracking-widest hover:border-lo-gold shadow-lg transition-all cursor-default"
                              >
                                {alt}
                              </div>
                            ))}
                          </div>
                        </div>
                      )}
                      {scenario ? (
                        <div className="flex flex-wrap gap-3 w-full md:w-auto items-center">
                          {evaluation.isUnavailable && (
                            <button
                              onClick={handleRetryEvaluation}
                              disabled={evaluating}
                              className="px-5 py-5 bg-amber-500/20 border border-amber-500/50 text-amber-300 font-bold uppercase tracking-[0.2em] text-xs rounded-2xl hover:bg-amber-500/30 active:scale-95 transition-all shadow-lg flex items-center justify-center gap-2 disabled:opacity-50"
                            >
                              <RotateCcw className={`w-4 h-4 ${evaluating ? "animate-spin" : ""}`} />
                              REINTENTAR EVALUACIÓN
                            </button>
                          )}
                          <button
                            id="retry-scenario-decision-btn"
                            onClick={handleRetryDilemma}
                            className="px-5 py-5 bg-lo-blue/10 border border-lo-blue/40 text-[#00a3db] font-bold uppercase tracking-[0.2em] text-xs rounded-2xl hover:bg-lo-blue/20 active:scale-95 transition-all shadow-lg flex items-center justify-center gap-2"
                            title="Probar otra selección para este mismo dilema táctico"
                          >
                            <RotateCcw className="w-4 h-4" />
                            REINTENTAR DECISIÓN
                          </button>
                          <button
                            onClick={handleNewScenarioFromEvaluation}
                            className="px-6 py-5 bg-lo-gold text-lo-deep font-black uppercase tracking-[0.25em] text-xs rounded-2xl hover:bg-white hover:scale-[1.02] active:scale-95 transition-all shadow-xl flex items-center justify-center gap-2 group"
                          >
                            <Sparkles className="w-4 h-4" />
                            NUEVO ESCENARIO
                            <ChevronRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
                          </button>
                          <button
                            onClick={handleInspectScenarioBoard}
                            className="px-5 py-5 bg-white/5 border border-lo-gold/40 text-lo-gold font-bold uppercase tracking-[0.2em] text-xs rounded-2xl hover:bg-lo-gold/10 hover:border-lo-gold active:scale-95 transition-all shadow-lg flex items-center justify-center gap-2"
                          >
                            <CheckCircle2 className="w-4 h-4" />
                            VER TABLERO
                          </button>
                          <button
                            id="continue-scenario-draft-btn"
                            onClick={handleContinueScenarioDraft}
                            className="px-6 py-5 bg-emerald-500 text-black font-black uppercase tracking-[0.25em] text-xs rounded-2xl hover:bg-emerald-400 hover:scale-[1.02] active:scale-95 transition-all shadow-[0_0_20px_rgba(16,185,129,0.3)] flex items-center justify-center gap-2"
                            title="Continuar jugando el draft completo a partir de esta decisión"
                          >
                            <Play className="w-4 h-4 fill-current" />
                            SEGUIR DRAFT
                          </button>
                          <button
                            onClick={() => {
                              setEvaluation(null);
                              setSelectedChamp(null);
                              setShowLobby(true);
                            }}
                            className="px-4 py-5 bg-white/5 border border-white/10 text-lo-silver font-bold uppercase tracking-widest text-[10px] rounded-2xl hover:bg-white/10 hover:text-white transition-all"
                          >
                            SALA PRINCIPAL
                          </button>
                        </div>
                      ) : (
                        <div className="flex flex-col sm:flex-row gap-3 w-full md:w-auto">
                          {evaluation.isUnavailable && (
                            <button
                              onClick={handleRetryEvaluation}
                              disabled={evaluating}
                              className="px-6 py-5 bg-amber-500/20 border border-amber-500/50 text-amber-300 font-bold uppercase tracking-[0.2em] text-xs rounded-2xl hover:bg-amber-500/30 active:scale-95 transition-all shadow-lg flex items-center justify-center gap-2 disabled:opacity-50"
                            >
                              <RotateCcw className={`w-4 h-4 ${evaluating ? "animate-spin" : ""}`} />
                              REINTENTAR EVALUACIÓN
                            </button>
                          )}
                          <button
                            onClick={proceedAfterEvaluation}
                            className={`w-full ${evaluation.alternativeSuggestions && evaluation.alternativeSuggestions.length > 0 ? "md:w-80" : "w-full"} py-8 bg-lo-gold text-lo-deep font-bold uppercase tracking-[0.4em] text-sm rounded-3xl hover:bg-lo-beige hover:scale-[1.02] active:scale-95 transition-all shadow-2xl flex items-center justify-center gap-4 group`}
                          >
                            CONTINUAR DRAFT
                            <ChevronRight className="w-6 h-6 group-hover:translate-x-2 transition-transform" />
                          </button>
                        </div>
                      )}
                    </div>
                  </motion.div>
                )}
    </>
  );
}
