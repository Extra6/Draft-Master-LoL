/**
 * Resumen de escenario completado (resultado del dilema y acciones siguientes) (extraído de App.tsx, sin cambios de comportamiento).
 */
import { useTranslation } from "../../i18n";
import React from "react";
import type { Champion, DraftScenario, DraftState, DraftEvaluation, Role, Side, TurnType, TacticalDecisionRecord } from "../../types";
import { Sparkles, TrendingUp, Play } from "lucide-react";
import { getChampIconUrl } from "../../services/lolService";

export interface ScenarioCompleteSummaryProps {
  champions: Champion[];
  draft: DraftState | null;
  handleContinueScenarioDraft: () => void;
  isScenarioComplete: boolean;
  scenario: DraftScenario | null;
  scenarioEvaluationRecord: { evaluation: DraftEvaluation; champ: Champion; role?: Role; type: TurnType; side: Side } | null;
  setEvaluation: (v: DraftEvaluation | null) => void;
  setShowLobby: (v: boolean) => void;
  setShowTacticalProgressModal: (v: boolean) => void;
  startNewDraft: (champs: Champion[], forceFormat?: "TOURNAMENT" | "SCENARIO" | "BUILDER" | "COMPETITIVE", forceSide?: Side | "RANDOM") => void | Promise<void>;
  tacticalHistory: TacticalDecisionRecord[];
}

export function ScenarioCompleteSummary({ champions, draft, handleContinueScenarioDraft, isScenarioComplete, scenario, scenarioEvaluationRecord, setEvaluation, setShowLobby, setShowTacticalProgressModal, startNewDraft, tacticalHistory }: ScenarioCompleteSummaryProps) {
  const { t } = useTranslation();
  return (
    <>
                            {isScenarioComplete && scenarioEvaluationRecord ? (
                              <div className="space-y-3 mt-3 pt-3 border-t border-lo-gold/20">
                                <div className="flex items-center justify-between bg-black/40 p-3 rounded-lg border border-lo-gold/20">
                                  <div className="flex items-center gap-3">
                                    <img
                                      src={getChampIconUrl(
                                        scenarioEvaluationRecord.champ.id,
                                      )}
                                      alt={scenarioEvaluationRecord.champ.name}
                                      className="w-10 h-10 rounded-lg border border-lo-gold/50"
                                    />
                                    <div>
                                      <div className="flex items-center gap-2">
                                        <span className="text-xs font-bold text-lo-beige">
                                          {scenarioEvaluationRecord.champ.name}
                                        </span>
                                        <span
                                          className={`text-[8px] font-bold px-1.5 py-0.5 rounded uppercase ${
                                            scenarioEvaluationRecord.evaluation
                                              .insight?.verdict === "EXCELLENT"
                                              ? "bg-emerald-500/20 text-emerald-400 border border-emerald-500/40"
                                              : scenarioEvaluationRecord
                                                    .evaluation.insight
                                                    ?.verdict === "SOLID"
                                                ? "bg-blue-500/20 text-blue-400 border border-blue-500/40"
                                                : scenarioEvaluationRecord
                                                      .evaluation.insight
                                                      ?.verdict === "RISKY"
                                                  ? "bg-amber-500/20 text-amber-400 border border-amber-500/40"
                                                  : "bg-red-500/20 text-red-400 border border-red-500/40"
                                          }`}
                                        >
                                          {scenarioEvaluationRecord.evaluation
                                            .insight?.verdict ||
                                            "DECISIÓN REGISTRADA"}
                                        </span>
                                      </div>
                                      <span className="text-[9px] text-lo-silver/70">
                                        {scenarioEvaluationRecord.type === "PICK" ? "Pick" : "Ban"} para equipo{" "}
                                        {scenarioEvaluationRecord.side === "BLUE" ? "Azul" : "Rojo"}{" "}
                                        {scenarioEvaluationRecord.role
                                          ? `(${scenarioEvaluationRecord.role})`
                                          : ""}
                                      </span>
                                    </div>
                                  </div>
                                  <div className="text-right">
                                    <div className="text-lg font-mono font-black text-lo-gold">
                                      {scenarioEvaluationRecord.evaluation.score}
                                      <span className="text-[10px] text-lo-silver/50 font-normal">
                                        /100
                                      </span>
                                    </div>
                                    <div className="text-[8px] uppercase tracking-widest text-lo-silver/60">
                                      {t("summary.decisionValue")}
                                    </div>
                                  </div>
                                </div>
                                {scenarioEvaluationRecord.evaluation.insight
                                  ?.keyReason && (
                                  <p className="text-[10px] text-lo-beige/90 italic bg-white/5 p-2.5 rounded border border-white/5">
                                    "
                                    {
                                      scenarioEvaluationRecord.evaluation.insight
                                        .keyReason
                                    }
                                    "
                                  </p>
                                )}
                                <div className="flex flex-wrap gap-2 pt-1">
                                  <button
                                    id="continue-scenario-from-board-btn"
                                    onClick={handleContinueScenarioDraft}
                                    className="px-3 py-1.5 bg-emerald-500 text-black text-[9px] font-black uppercase tracking-wider rounded-lg hover:bg-emerald-400 transition-all flex items-center gap-1 shadow-[0_0_12px_rgba(16,185,129,0.3)]"
                                    title={t("summary.continueTitle")}
                                  >
                                    <Play className="w-3 h-3 fill-current" />
                                    {t("summary.continueDraft")}
                                  </button>
                                  <button
                                    onClick={() =>
                                      setEvaluation(
                                        scenarioEvaluationRecord.evaluation,
                                      )
                                    }
                                    className="px-3 py-1.5 bg-lo-gold text-lo-deep text-[9px] font-bold uppercase tracking-wider rounded-lg hover:bg-white transition-all shadow-md"
                                  >
                                    {t("summary.viewEvaluation")}
                                  </button>
                                  <button
                                    id="open-tactical-progress-btn"
                                    onClick={() => setShowTacticalProgressModal(true)}
                                    className="px-3 py-1.5 bg-lo-gold/20 border border-lo-gold/40 text-lo-gold text-[9px] font-bold uppercase tracking-wider rounded-lg hover:bg-lo-gold/30 transition-all flex items-center gap-1"
                                  >
                                    <TrendingUp className="w-3 h-3" />
                                    Mi Progreso Táctico ({tacticalHistory.length})
                                  </button>
                                  <button
                                    onClick={() =>
                                      startNewDraft(champions, "SCENARIO")
                                    }
                                    className="px-3 py-1.5 bg-white/10 border border-lo-gold/30 text-lo-gold text-[9px] font-bold uppercase tracking-wider rounded-lg hover:bg-lo-gold/20 transition-all flex items-center gap-1"
                                  >
                                    <Sparkles className="w-3 h-3" />
                                    {t("summary.newScenario")}
                                  </button>
                                  <button
                                    onClick={() => setShowLobby(true)}
                                    className="px-3 py-1.5 bg-white/5 border border-white/10 text-lo-silver text-[9px] font-bold uppercase tracking-wider rounded-lg hover:bg-white/10 transition-all"
                                  >
                                    {t("summary.mainLobby")}
                                  </button>
                                </div>
                              </div>
                            ) : (
                              <div className="bg-lo-gold/5 border border-lo-gold/10 px-3 py-2 rounded-lg">
                                <p className="text-lo-beige/70 text-[9px] lg:text-[10px] italic">
                                  Objetivo: {scenario.goal}
                                </p>
                              </div>
                            )}
    </>
  );
}
