/**
 * Panel de análisis de composición (extraído de App.tsx, sin cambios de comportamiento).
 */
import React from "react";
import { useTranslation } from "../../i18n";
import { CompSummaryCard } from "./DraftPanels";
import type { Champion, CompositionAnalysis, DraftState } from "../../types";
import { motion } from "motion/react";
import { XCircle, Brain, Sparkles, GraduationCap, Compass, Clock } from "lucide-react";
import { SynergyMatchupVisualizer } from "../../components/SynergyMatchupVisualizer";

export interface CompositionAnalysisPanelProps {
  champions: Champion[];
  compositionAnalysis: CompositionAnalysis | null;
  draft: DraftState | null;
  handleFetchLearningSummary: () => unknown;
  isAnalyzingComp: boolean;
  setShowCompPanel: (v: boolean) => void;
  setShowDraftReplay: (v: boolean) => void;
  showCompPanel: boolean;
  startNewDraft: (champs: Champion[]) => unknown;
}

export function CompositionAnalysisPanel({ champions, compositionAnalysis, draft, handleFetchLearningSummary, isAnalyzingComp, setShowCompPanel, setShowDraftReplay, showCompPanel, startNewDraft }: CompositionAnalysisPanelProps) {
  const { t } = useTranslation();
  return (
    <>
                {showCompPanel && (
                  <motion.div
                    initial={{ opacity: 0, height: 0 }}
                    animate={{ opacity: 1, height: "auto" }}
                    className="mb-4 lg:mb-10 max-w-5xl mx-auto"
                  >
                    <div className="bg-lo-border/90 border border-lo-gold/30 rounded-2xl lg:rounded-3xl p-4 lg:p-6 backdrop-blur-xl relative overflow-hidden">
                      <div className="flex items-center justify-between mb-6">
                        <div className="flex items-center gap-3">
                          <Sparkles className="w-5 h-5 text-lo-gold" />
                          <h3 className="text-[12px] font-bold uppercase tracking-[.3em] text-lo-gold">
                            {t('labs.comp.title')}
                          </h3>
                        </div>
                        <button
                          type="button"
                          onClick={() => setShowCompPanel(false)}
                          aria-label={t('labs.comp.close')}
                          className="p-2 hover:bg-white/5 rounded-full"
                        >
                          <XCircle className="w-5 h-5 text-lo-silver" />
                        </button>
                      </div>

                      {isAnalyzingComp && !compositionAnalysis ? (
                        <div className="py-20 flex flex-col items-center gap-4">
                          <div className="w-12 h-12 border-2 border-lo-gold border-t-transparent rounded-full animate-spin" />
                          <span className="text-[10px] font-bold uppercase tracking-widest text-lo-gold/60 animate-pulse">
                            {t('labs.comp.running')}
                          </span>
                        </div>
                      ) : compositionAnalysis ? (
                        <div className="space-y-8">
                          {isAnalyzingComp && (
                            <div className="text-[10px] font-bold uppercase tracking-widest text-lo-gold/60 animate-pulse">
                              {t('labs.comp.localReady')}
                            </div>
                          )}
                          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                            <CompSummaryCard
                              team={t('labs.comp.blue')}
                              data={compositionAnalysis.blueTeam}
                            />
                            <CompSummaryCard
                              team={t('labs.comp.red')}
                              data={compositionAnalysis.redTeam}
                            />
                          </div>

                          {/* Synergy and Cross-Team Matchups Visualizer */}
                          {draft && (
                            <SynergyMatchupVisualizer
                              draft={draft}
                              analysis={compositionAnalysis}
                              champions={champions}
                            />
                          )}

                          <div className="bg-lo-gold/5 border border-lo-gold/20 p-6 rounded-2xl">
                            <h4 className="text-[10px] font-bold uppercase tracking-widest text-lo-gold mb-3 flex items-center gap-2">
                              <Brain className="w-3 h-3" />
                              {t('labs.comp.synthesis')}
                            </h4>
                            <p className="text-sm font-serif italic text-lo-beige/90 leading-relaxed">
                              {compositionAnalysis.overallVerdict}
                            </p>
                          </div>

                          {compositionAnalysis.winner && (
                            <motion.div
                              initial={{ opacity: 0, scale: 0.95 }}
                              animate={{ opacity: 1, scale: 1 }}
                              className={`p-8 rounded-3xl border-2 flex flex-col items-center text-center gap-6 ${
                                compositionAnalysis.winner === "BLUE"
                                  ? "bg-lo-blue/10 border-lo-blue/40 shadow-[0_0_50px_rgba(50,150,255,0.15)]"
                                  : "bg-lo-red/10 border-lo-red/40 shadow-[0_0_50px_rgba(255,50,50,0.15)]"
                              }`}
                            >
                              <div
                                className={`w-16 h-16 lg:w-20 lg:h-20 rounded-full flex items-center justify-center ${
                                  compositionAnalysis.winner === "BLUE"
                                    ? "bg-lo-blue/20 text-lo-blue"
                                    : "bg-lo-red/20 text-lo-red"
                                }`}
                              >
                                <Compass className="w-8 h-8 lg:w-10 lg:h-10" />
                              </div>
                              <div>
                                <div className="text-[10px] font-mono tracking-widest text-lo-silver/75 uppercase mb-1">
                                  {t('labs.comp.balance')}
                                </div>
                                <h4
                                  className={`text-xl lg:text-3xl font-serif italic mb-2 ${
                                    compositionAnalysis.winner === "BLUE"
                                      ? "text-lo-blue"
                                      : "text-lo-red"
                                  }`}
                                >
                                  {t('labs.comp.advantage', { team: compositionAnalysis.winner === "BLUE" ? t('labs.comp.blue') : t('labs.comp.red') })}
                                </h4>
                                <p className="max-w-3xl text-lo-beige/90 text-xs lg:text-sm leading-relaxed font-sans">
                                  {compositionAnalysis.winningReason}
                                </p>
                              </div>
                              <div className="flex flex-wrap items-center justify-center gap-4">
                                <button
                                  onClick={handleFetchLearningSummary}
                                  className="px-8 py-3 bg-emerald-500/20 border border-emerald-500/50 text-emerald-300 rounded-full text-xs font-bold uppercase tracking-widest hover:bg-emerald-500 hover:text-black transition-all flex items-center gap-2 shadow-[0_0_20px_rgba(16,185,129,0.2)]"
                                >
                                  <GraduationCap className="w-4 h-4" />
                                  {t('labs.comp.pedagogical')}
                                </button>
                                <button
                                  onClick={() => setShowDraftReplay(true)}
                                  className="px-7 py-3 bg-cyan-500/15 border border-cyan-500/40 text-cyan-300 rounded-full text-xs font-bold uppercase tracking-widest hover:bg-cyan-500/25 transition-all flex items-center gap-2"
                                >
                                  <Clock className="w-4 h-4" />
                                  {t('labs.comp.replay')}
                                </button>
                                <button
                                  onClick={() =>
                                    champions.length && startNewDraft(champions)
                                  }
                                  className="px-8 py-3 bg-lo-gold text-lo-deep rounded-full text-xs font-bold uppercase tracking-widest hover:bg-white transition-colors"
                                >
                                  {t('labs.comp.newDraft')}
                                </button>
                              </div>
                            </motion.div>
                          )}
                        </div>
                      ) : (
                        <div className="py-10 text-center text-lo-silver text-sm italic">
                          {t('labs.comp.failed')}
                        </div>
                      )}
                    </div>
                  </motion.div>
                )}
    </>
  );
}
