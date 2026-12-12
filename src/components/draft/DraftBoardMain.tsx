/**
 * Tablero principal del draft: selector de campeones, filtros, HUD estratégico y barra de preparación (extraído de App.tsx, sin cambios de comportamiento).
 */
import type { TranslationKey } from "../../i18n/es";
import { CHAMP_SORT_KEYS, type ChampSortKey } from "../../utils/championListSort";
import React, { Suspense, lazy } from "react";
import { motion } from "motion/react";
import { Search, Sparkles, Sword } from "lucide-react";
import type { Champion, DraftState, DraftEvaluation, Role, Side, ActiveSlot, DRAFT_ORDER } from "../../types";
import type { AppSection } from "../../teamPrep/types";
import SandboxPrepStrip from "../teamPrep/SandboxPrepStrip";
import { ChampionGridResults } from "./ChampionGridResults";
import type { TeamStrategicState } from "../../types/draftEvidence";
import type { buildSandboxTeamPrepContext, buildSandboxDecisionContext } from "../../teamPrep/sandboxBridge";
import StrategicDraftHud, { type LivePickEvolutionRecord } from "../StrategicDraftHud";
import InteractionsPanel from "../InteractionsPanel";
import { useTranslation } from "../../i18n";

const DecisionCenter = lazy(() => import("../DecisionCenter"));

export interface DraftBoardMainProps {
  competitiveNextTurn: { side: Side; type: "PICK" | "BAN" } | null;
  guidedNextTurn: { side: Side; type: "PICK" | "BAN" } | null;
  activeRoleFilter: Role | "all";
  activeSlot: ActiveSlot | null;
  activeTab: "all" | "tank" | "mage" | "assassin" | "marksman" | "support" | "fighter";
  champions: Champion[];
  currentTurn: (typeof DRAFT_ORDER)[number] | undefined;
  decisionTeamPrepContext: ReturnType<typeof buildSandboxDecisionContext>;
  draft: DraftState | null;
  enterCompetitiveMode: (sideOverride?: Side) => void;
  evaluating: boolean;
  evaluation: DraftEvaluation | null;
  filteredChampions: Champion[];
  gridChampSynergies: Record<string, { teammate: Champion; description: string; intensity: number }[]>;
  handleChampClick: (champ: Champion) => void;
  handleDetachSeriesFromSandbox: () => void;
  handleSaveCurrentDraftToHistory: () => void;
  isAiThinking: boolean;
  isBanPhase: boolean;
  isBuilderMode: boolean;
  isCompetitiveMode: boolean;
  isDraftComplete: boolean;
  isPlayerTurn: unknown;
  justSavedHistoryMsg: string | null;
  lastPickEvolution: LivePickEvolutionRecord | null;
  liveBlueStrategicState: TeamStrategicState | null;
  liveRedStrategicState: TeamStrategicState | null;
  masteryAware: boolean;
  previewChamp: Champion | null;
  sandboxPrepContext: ReturnType<typeof buildSandboxTeamPrepContext>;
  searchTerm: string;
  setActiveRoleFilter: (v: Role | "all") => void;
  setActiveSection: (v: AppSection) => void;
  setActiveSlot: (v: ActiveSlot | null) => void;
  setActiveTab: (v: "all" | "tank" | "mage" | "assassin" | "marksman" | "support" | "fighter") => void;
  setPendingRoleSwap: (v: { champId: string; role: Role; displacedRole: Role } | null) => void;
  setPreviewChamp: (v: Champion | null) => void;
  setSearchTerm: (v: string) => void;
  gridSort: ChampSortKey;
  setGridSort: (v: ChampSortKey) => void;
  gridSortDesc: boolean;
  setGridSortDesc: (v: boolean) => void;
  setSelectedCodexChamp: (v: Champion | null) => void;
  setShowConfig: (v: boolean) => void;
  setShowSynergyOverlay: (v: boolean) => void;
  showSynergyOverlay: boolean;
  teammateIds: string[];
  toggleMasteryAware: (v: boolean) => void;
}

export function DraftBoardMain({ competitiveNextTurn, guidedNextTurn, activeRoleFilter, activeSlot, activeTab, champions, currentTurn, decisionTeamPrepContext, draft, enterCompetitiveMode, evaluating, evaluation, filteredChampions, gridChampSynergies, handleChampClick, handleDetachSeriesFromSandbox, handleSaveCurrentDraftToHistory, isAiThinking, isBanPhase, isBuilderMode, isCompetitiveMode, isDraftComplete, isPlayerTurn, justSavedHistoryMsg, lastPickEvolution, liveBlueStrategicState, liveRedStrategicState, masteryAware, previewChamp, sandboxPrepContext, searchTerm, gridSort, setGridSort, gridSortDesc, setGridSortDesc, setActiveRoleFilter, setActiveSection, setActiveSlot, setActiveTab, setPendingRoleSwap, setPreviewChamp, setSearchTerm, setSelectedCodexChamp, setShowConfig, setShowSynergyOverlay, showSynergyOverlay, teammateIds, toggleMasteryAware }: DraftBoardMainProps) {
  const { t } = useTranslation();
  return (
    <>
                {!evaluation && !evaluating && (
                  <motion.div
                    initial={{ opacity: 0, scale: 0.98 }}
                    animate={{ opacity: 1, scale: 1 }}
                    className="flex-1 flex flex-col"
                  >
                    {/* Modo Competitivo: lado propio (el modo se entra desde la barra lateral) */}
                    {isCompetitiveMode && draft && (
                      <div
                        className="flex flex-wrap items-center gap-2 mb-3 px-3 py-2 rounded-xl bg-lo-deep/70 border border-white/10"
                        data-testid="sandbox-mode-switcher"
                      >
                        <button
                          type="button"
                          data-testid="competitive-side-toggle"
                          onClick={() =>
                            enterCompetitiveMode(draft.playerSide === "BLUE" ? "RED" : "BLUE")
                          }
                          className={`px-2.5 py-1 rounded border text-[10px] font-mono font-semibold cursor-pointer whitespace-nowrap shrink-0 transition-colors ${
                            draft.playerSide === "BLUE"
                              ? "border-lo-blue/60 bg-lo-blue/15 text-[#66d1ff]"
                              : "border-lo-red/60 bg-lo-red/15 text-[#ff8e8e]"
                          }`}
                        >
                          {t("board.ourSide")} {draft.playerSide === "BLUE" ? t("common.blue") : t("common.red")}
                        </button>
                        <span className="text-[10px] font-mono text-lo-silver/80">
                          {t("board.competitiveMeta")}
                        </span>
                      </div>
                    )}

                    <div className="flex flex-col lg:flex-row lg:flex-wrap gap-3 lg:gap-4 mb-4 lg:mb-8 bg-lo-border/50 border border-lo-border p-3 lg:p-4 rounded-xl lg:rounded-2xl items-center backdrop-blur-sm">
                      <div
                        className={`w-full lg:w-auto px-4 py-2 lg:px-5 lg:py-3 rounded-lg lg:rounded-xl border flex items-center gap-3 lg:gap-4 shrink-0 shadow-lg ${
                          isCompetitiveMode
                            ? currentTurn?.side === draft?.playerSide
                              ? "border-emerald-400/60 bg-emerald-500/10"
                              : "border-amber-400/50 bg-amber-500/10"
                            : isBuilderMode
                              ? "border-lo-gold bg-lo-gold/10"
                              : isPlayerTurn
                                ? isBanPhase
                                  ? "border-lo-red bg-lo-red/10"
                                  : "border-lo-gold bg-lo-gold/10"
                                : "border-lo-gray/30 bg-lo-deep/80"
                        }`}
                      >
                        <Sword
                          className={`w-4 h-4 lg:w-5 lg:h-5 ${
                            isCompetitiveMode
                              ? "text-emerald-300"
                              : isBuilderMode
                                ? "text-lo-gold"
                                : isPlayerTurn
                                  ? isBanPhase
                                    ? "text-lo-red"
                                    : "text-lo-gold animate-pulse"
                                  : "text-lo-silver opacity-30"
                          }`}
                        />
                        <div>
                          <div className="text-[8px] lg:text-[9px] font-bold uppercase tracking-widest text-lo-silver mb-0.5">
                            {isCompetitiveMode
                              ? t("board.phaseLive")
                              : isBuilderMode
                                ? t("board.phaseFree")
                                : t("board.phaseTactical")}
                          </div>
                          <div
                            className={`text-[10px] lg:text-sm font-bold uppercase tracking-widest ${
                              isCompetitiveMode
                                ? "text-lo-beige"
                                : isBuilderMode
                                  ? "text-lo-gold"
                                  : isPlayerTurn
                                    ? isBanPhase
                                      ? "text-lo-red"
                                      : "text-lo-gold"
                                    : "text-lo-beige"
                            }`}
                          >
                            {isCompetitiveMode
                              ? currentTurn
                                ? `${currentTurn.type === "BAN" ? "BAN" : "PICK"} ${currentTurn.side === "BLUE" ? t("common.blue") : t("common.red")} ${currentTurn.side === draft?.playerSide ? t("board.yoursTag") : t("board.enemyTag")}`
                                : t("board.draftComplete")
                              : !currentTurn || isDraftComplete
                                ? t("board.draftComplete")
                                : isBuilderMode
                                  ? `${t("board.compositionPrefix")} ${draft?.playerSide === "BLUE" ? t("common.blueFem") : t("common.redFem")}`
                                  : `${currentTurn.type === "BAN" ? "BAN" : "PICK"} ${currentTurn.side === "BLUE" ? t("common.blue") : t("common.red")}`}
                          </div>
                        </div>
                      </div>

                      {isAiThinking && (
                        <div className="flex items-center gap-2 px-3 py-1.5 bg-lo-red/5 border border-lo-red/20 rounded-lg shadow-[0_0_15px_rgba(238,90,90,0.1)]">
                          <div className="w-1.5 h-1.5 bg-lo-red rounded-full animate-pulse shadow-[0_0_5px_#ee5a5a]" />
                          <span className="text-[9px] font-bold uppercase tracking-widest text-lo-red italic">
                            {t("board.rivalThinking")}
                          </span>
                        </div>
                      )}

                      {!isCompetitiveMode && isPlayerTurn && !evaluating && !isAiThinking && (
                        <div className="flex items-center gap-2 px-3 py-1.5 bg-lo-gold/10 border border-lo-gold/30 rounded-lg shadow-[0_0_10px_rgba(155, 140, 255,0.2)]">
                          <div className="w-1.5 h-1.5 bg-lo-gold rounded-full animate-pulse shadow-[0_0_5px_#9b8cff]" />
                          <span className="text-[9px] font-bold uppercase tracking-widest text-lo-gold">
                            {t("board.yourTurn")}
                          </span>
                        </div>
                      )}

                      {evaluating && (
                        <div className="flex items-center gap-2 px-3 py-1.5 bg-lo-gold/5 border border-lo-gold/20 rounded-lg">
                          <div className="w-1.5 h-1.5 bg-lo-gold rounded-full animate-spin" />
                          <span className="text-[9px] font-bold uppercase tracking-widest text-lo-gold italic">
                            {t("board.analyzingStrategy")}
                          </span>
                        </div>
                      )}

                      {!isDraftComplete && (
                        <>
                          <div className="relative flex-1 w-full lg:min-w-[14rem]">
                            <Search className="absolute left-3 lg:left-4 top-1/2 -translate-y-1/2 w-3 h-3 lg:w-4 lg:h-4 text-lo-silver" />
                            <input
                              type="text"
                              placeholder={
                                isCompetitiveMode
                                  ? t("board.searchCompetitive")
                                  : t("board.searchChampion")
                              }
                              value={searchTerm}
                              onChange={(e) => setSearchTerm(e.target.value)}
                              disabled={!isPlayerTurn && !isBuilderMode && !isCompetitiveMode}
                              className="w-full bg-lo-deep/60 border border-lo-gray/50 rounded-lg lg:rounded-xl py-2 lg:py-3.5 pl-10 lg:pl-12 pr-4 text-[10px] lg:text-sm focus:outline-none focus:ring-2 focus:ring-lo-gold/50 transition-all font-mono placeholder:opacity-30"
                            />
                          </div>

                          <div className="flex items-center gap-1 shrink-0" data-testid="grid-sort-controls">
                            <select
                              value={gridSort}
                              onChange={(e) => { setGridSort(e.target.value as ChampSortKey); setGridSortDesc(true); }}
                              aria-label={t("board.sortBy")}
                              title={t("board.sortBy")}
                              data-testid="grid-sort"
                              className="bg-lo-deep/60 border border-lo-gray/50 rounded-lg lg:rounded-xl py-2 lg:py-3.5 px-2 text-[10px] lg:text-xs font-mono text-lo-beige focus:outline-none focus:ring-2 focus:ring-lo-gold/50"
                            >
                              {CHAMP_SORT_KEYS.map((k) => (
                                <option key={k} value={k}>{t(`board.sort.${k}` as TranslationKey)}</option>
                              ))}
                            </select>
                            <button
                              type="button"
                              onClick={() => setGridSortDesc(!gridSortDesc)}
                              title={t("board.reverseOrder")}
                              aria-label={t("board.reverseOrder")}
                              data-testid="grid-sort-dir"
                              className="bg-lo-deep/60 border border-lo-gray/50 rounded-lg lg:rounded-xl py-2 lg:py-3.5 px-2.5 text-[10px] lg:text-xs font-mono text-lo-silver hover:text-lo-beige cursor-pointer"
                            >
                              {gridSortDesc ? "↓" : "↑"}
                            </button>
                          </div>

                          <button
                            onClick={() =>
                              setShowSynergyOverlay(!showSynergyOverlay)
                            }
                            disabled={teammateIds.length === 0}
                            title={
                              teammateIds.length === 0
                                ? t("board.synergyDisabledTitle")
                                : t("board.synergyActiveTitle")
                            }
                            className={`flex items-center gap-2 px-4 py-2 lg:py-3.5 rounded-lg lg:rounded-xl border text-[9px] lg:text-xs font-bold uppercase tracking-[0.15em] transition-all shadow-md shrink-0 cursor-pointer ${
                              showSynergyOverlay && teammateIds.length > 0
                                ? "bg-lo-gold/20 border-lo-gold text-lo-gold shadow-[0_0_15px_rgba(155, 140, 255,0.35)] font-black"
                                : teammateIds.length === 0
                                  ? "opacity-55 border-lo-gray/25 text-lo-silver/75 cursor-not-allowed bg-transparent"
                                  : "bg-lo-deep/40 border-lo-gray/50 text-lo-silver hover:border-lo-silver hover:bg-lo-gray/5"
                            }`}
                          >
                            <Sparkles
                              className={`w-3.5 h-3.5 ${showSynergyOverlay && teammateIds.length > 0 ? "animate-pulse text-lo-gold" : "text-lo-silver/75"}`}
                            />
                            <span>{t("board.synergyMap")}</span>
                          </button>
                        </>
                      )}
                    </div>

                    {!isDraftComplete && (
                      <label
                        className="mb-2 flex items-center gap-2 text-xs text-lo-silver cursor-pointer"
                        title={t("board.masteryTooltip")}
                      >
                        <input
                          type="checkbox"
                          data-testid="mastery-aware-toggle"
                          checked={isCompetitiveMode || masteryAware}
                          disabled={isCompetitiveMode}
                          onChange={(e) => toggleMasteryAware(e.target.checked)}
                        />
                        {isCompetitiveMode
                          ? t("board.masteryCompetitive")
                          : t("board.masteryGuided")}
                      </label>
                    )}

                    {/* Contexto discreto de Team Prep / Serie / Fearless */}
                    <SandboxPrepStrip
                      context={sandboxPrepContext}
                      activeSlotRole={activeSlot?.type === "PICK" ? activeSlot.role : null}
                      onOpenDraftPrep={() => setActiveSection("DRAFT_PREP")}
                      onOpenPools={() => setActiveSection("CHAMPION_POOLS")}
                      onSaveDraftToHistory={handleSaveCurrentDraftToHistory}
                      onDetachSeries={handleDetachSeriesFromSandbox}
                      justSavedMessage={justSavedHistoryMsg}
                    />

                    {/* Live Unified Strategic Draft HUD */}
                    {liveBlueStrategicState && liveRedStrategicState && (
                      <StrategicDraftHud
                        blueState={liveBlueStrategicState}
                        redState={liveRedStrategicState}
                        playerSide={draft?.playerSide || "BLUE"}
                        lastEvolution={lastPickEvolution}
                      />
                    )}

                    {/* Competitive & Guided Draft Decision Engine */}
                    {draft && !isDraftComplete && !isBuilderMode && (
                      <Suspense
                        fallback={
                          <div className="mb-4 rounded-2xl border border-lo-gold/25 bg-lo-deep/60 p-4 text-xs font-mono text-lo-gold/70">
                            {t("board.loadingDecision")}
                          </div>
                        }
                      >
                        <DecisionCenter
                          idle={false}
                          draft={draft}
                          champions={champions}
                          autoRun={
                            isCompetitiveMode ||
                            (!isBuilderMode && !evaluation && !evaluating)
                          }
                          competitiveMode={isCompetitiveMode}
                          guidedMode={!isBuilderMode && !isCompetitiveMode}
                          forcedTurn={
                            isCompetitiveMode
                              ? competitiveNextTurn
                              : guidedNextTurn
                          }
                          onlyRole={null}
                          teamPrep={decisionTeamPrepContext}
                          onSelectChampion={(c, roleMeta) => {
                            setPreviewChamp(c);
                            if (
                              !isBuilderMode &&
                              roleMeta?.role &&
                              currentTurn?.type === "PICK" &&
                              currentTurn.side === draft.playerSide
                            ) {
                              setActiveSlot({
                                type: "PICK",
                                role: roleMeta.role,
                                side: draft.playerSide,
                              });
                              if (roleMeta.displacedRole) {
                                setPendingRoleSwap({
                                  champId: c.id,
                                  role: roleMeta.role,
                                  displacedRole: roleMeta.displacedRole,
                                });
                              } else {
                                setPendingRoleSwap(null);
                              }
                            } else {
                              setPendingRoleSwap(null);
                            }
                          }}
                          onOpenTeamPrep={() => setActiveSection("ROSTER")}
                          onOpenSettings={() => setShowConfig(true)}
                        />
                      </Suspense>
                    )}

                    {/* Sandbox Libre o draft completado: interacciones causales del tablero */}
                    {draft && (isBuilderMode || isDraftComplete) && (
                      <div className="mb-4">
                        <InteractionsPanel draft={draft} perspective="BOTH" />
                      </div>
                    )}

                    {!isDraftComplete && (
                      <>
                        <div className="flex flex-col gap-3 mb-6">
                          {/* Lane / Role Filter Row */}
                          <div className="flex items-center gap-2 overflow-x-auto pb-1 no-scrollbar">
                            <span className="text-[9px] font-bold uppercase tracking-wider text-lo-silver/75 shrink-0 select-none mr-2">
                              {t("board.lanesLabel")}
                            </span>
                            {(["all", "TOP", "JUNGLE", "MID", "ADC", "SUPPORT"] as const).map(
                              (role) => (
                                <button
                                  key={role}
                                  onClick={() => setActiveRoleFilter(role)}
                                  className={`px-3 py-1.5 rounded-md text-[8px] font-bold uppercase tracking-[0.15em] transition-all whitespace-nowrap border ${
                                    activeRoleFilter === role
                                      ? "bg-lo-blue/20 border-lo-blue text-[#00a3db] shadow-[0_0_12px_rgba(0,163,219,0.25)]"
                                      : "bg-transparent border-lo-gray/20 text-lo-silver hover:border-lo-silver hover:bg-lo-gray/5"
                                  }`}
                                >
                                  {role === "all" ? t("common.all") : role}
                                </button>
                              ),
                            )}
                          </div>

                          {/* Class / Type Tag Filter Row */}
                          <div className="flex items-center gap-2 overflow-x-auto pb-1 no-scrollbar">
                            <span className="text-[9px] font-bold uppercase tracking-wider text-lo-silver/75 shrink-0 select-none mr-2">
                              {t("board.classesLabel")}
                            </span>
                            {(
                              [
                                { id: "all", label: t("board.classAll") },
                                { id: "tank", label: t("board.classTank") },
                                { id: "mage", label: t("board.classMage") },
                                { id: "assassin", label: t("board.classAssassin") },
                                { id: "marksman", label: t("board.classMarksman") },
                                { id: "support", label: t("board.classSupport") },
                                { id: "fighter", label: t("board.classFighter") },
                              ] as const
                            ).map((tab) => (
                              <button
                                key={tab.id}
                                onClick={() => setActiveTab(tab.id)}
                                className={`px-3 py-1.5 rounded-md text-[8px] font-bold uppercase tracking-[0.15em] transition-all whitespace-nowrap border ${
                                  activeTab === tab.id
                                    ? "bg-lo-gold/20 border-lo-gold text-lo-gold shadow-[0_0_12px_rgba(155, 140, 255,0.25)]"
                                    : "bg-transparent border-lo-gray/20 text-lo-silver hover:border-lo-silver hover:bg-lo-gray/5"
                                }`}
                              >
                                {tab.label}
                              </button>
                            ))}
                          </div>
                        </div>

                        <div className="grid grid-cols-4 sm:grid-cols-6 md:grid-cols-8 lg:grid-cols-10 gap-3">
                          <ChampionGridResults draft={draft} filteredChampions={filteredChampions} gridChampSynergies={gridChampSynergies} handleChampClick={handleChampClick} isBuilderMode={isBuilderMode} isCompetitiveMode={isCompetitiveMode} isPlayerTurn={isPlayerTurn} previewChamp={previewChamp} sandboxPrepContext={sandboxPrepContext} setActiveRoleFilter={setActiveRoleFilter} setActiveTab={setActiveTab} setSearchTerm={setSearchTerm} setSelectedCodexChamp={setSelectedCodexChamp} showSynergyOverlay={showSynergyOverlay} />
                        </div>
                      </>
                    )}
                  </motion.div>
                )}
    </>
  );
}
