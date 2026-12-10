/**
 * Resultados del selector de campeones (grilla, estados vacíos y sinergias) (extraído de App.tsx, sin cambios de comportamiento).
 */
import React from "react";
import { getChampionRoleProfile } from "../../utils/championRoles";
import type { Champion, DraftState, Role } from "../../types";
import type { buildSandboxTeamPrepContext } from "../../teamPrep/sandboxBridge";
import { Info, Sparkles, Lock } from "lucide-react";
import { handleChampIconError } from "../../services/lolService";
import { useTranslation } from "../../i18n";

export interface ChampionGridResultsProps {
  draft: DraftState | null;
  filteredChampions: Champion[];
  gridChampSynergies: Record<string, { teammate: Champion; description: string; intensity: number }[]>;
  handleChampClick: (champ: Champion) => void;
  isBuilderMode: boolean;
  isCompetitiveMode: boolean;
  isPlayerTurn: unknown;
  previewChamp: Champion | null;
  sandboxPrepContext: ReturnType<typeof buildSandboxTeamPrepContext>;
  setActiveRoleFilter: (v: Role | "all") => void;
  setActiveTab: (v: "all" | "tank" | "mage" | "assassin" | "marksman" | "support" | "fighter") => void;
  setSearchTerm: (v: string) => void;
  setSelectedCodexChamp: (v: Champion | null) => void;
  showSynergyOverlay: boolean;
}

export function ChampionGridResults({ draft, filteredChampions, gridChampSynergies, handleChampClick, isBuilderMode, isCompetitiveMode, isPlayerTurn, previewChamp, sandboxPrepContext, setActiveRoleFilter, setActiveTab, setSearchTerm, setSelectedCodexChamp, showSynergyOverlay }: ChampionGridResultsProps) {
  const { t } = useTranslation();
  return (
    <>
                      {filteredChampions.length === 0 ? (
                        <div className="col-span-full py-10 text-center">
                          <p className="text-lo-silver text-sm italic">
                            {t("board.emptyResults")}
                          </p>
                          <button
                            onClick={() => {
                              setSearchTerm("");
                              setActiveTab("all");
                              setActiveRoleFilter("all");
                            }}
                            className="mt-4 text-lo-gold text-[10px] font-bold uppercase tracking-widest underline underline-offset-4"
                          >
                            {t("board.resetFilters")}
                          </button>
                        </div>
                      ) : (
                        filteredChampions.map((champ) => {
                          const isBanned =
                            (draft?.blueBans || []).includes(champ.id) ||
                            (draft?.redBans || []).includes(champ.id);
                          const isPicked =
                            (draft?.bluePicks || []).some(
                              (p) => p && p.championId === champ.id,
                            ) ||
                            (draft?.redPicks || []).some(
                              (p) => p && p.championId === champ.id,
                            );
                          const isFearlessLocked =
                            sandboxPrepContext.fearlessLockedLowerSet.has(champ.id.toLowerCase());
                          const isDisabled =
                            (!isPlayerTurn && !isBuilderMode && !isCompetitiveMode) ||
                            isBanned ||
                            isPicked ||
                            isFearlessLocked;

                          const hasGridSynergy =
                            showSynergyOverlay && gridChampSynergies[champ.id];

                          return (
                            <div
                              key={champ.id}
                              data-champion-id={champ.id}
                              onClick={() => !isDisabled && handleChampClick(champ)}
                              className={`group relative aspect-square rounded-xl overflow-hidden border transition-all duration-200 ${
                                isDisabled
                                  ? "opacity-40 grayscale-[0.8] border-transparent cursor-not-allowed"
                                  : previewChamp?.id === champ.id
                                    ? "border-lo-gold ring-2 ring-lo-gold/40 scale-105 z-10 shadow-[0_8px_24px_-6px_rgba(155, 140, 255,0.45)] cursor-pointer"
                                    : hasGridSynergy
                                      ? "border-lo-gold scale-[1.02] shadow-[0_0_15px_rgba(155, 140, 255,0.5)] z-10 cursor-pointer"
                                      : "border-white/10 hover:border-lo-gold/60 hover:scale-[1.04] hover:shadow-[0_8px_20px_-8px_rgba(0,0,0,0.8)] cursor-pointer"
                              }`}
                            >
                              {champ.image && (
                                <img
                                  src={champ.image}
                                  alt={champ.name}
                                  decoding="async"
                                  referrerPolicy="no-referrer"
                                  onError={(e) => handleChampIconError(e, champ.id)}
                                  className="w-full h-full object-cover pointer-events-none"
                                />
                              )}

                              {isFearlessLocked && (
                                <div
                                  className="absolute top-1 right-1 z-20 bg-amber-500/90 text-black p-0.5 rounded"
                                  title={t("board.fearlessLockTitle")}
                                >
                                  <Lock className="w-2.5 h-2.5" />
                                </div>
                              )}

                              {/* Hover over-layer absolute info click icon */}
                              {!isDisabled && (
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    setSelectedCodexChamp(champ);
                                  }}
                                  className="absolute top-1.5 left-1.5 z-40 bg-lo-deep/90 border border-lo-gold/30 hover:border-lo-gold hover:bg-lo-gold hover:text-lo-deep text-lo-gold p-1.5 rounded-md transition-all opacity-0 group-hover:opacity-100 focus:opacity-100 focus-visible:opacity-100 shadow-md"
                                  title={t("board.codexBadgeAria", { name: champ.name })}
                                  aria-label={t("board.codexBadgeAria", { name: champ.name })}
                                >
                                  <Info className="w-3 h-3" />
                                </button>
                              )}

                              {/* Synergy indicator sparkle badge */}
                              {hasGridSynergy && !isFearlessLocked && (
                                <div className="absolute top-1 right-1 z-10 bg-lo-gold text-lo-deep p-0.5 rounded-full shadow-[0_0_8px_#9b8cff]">
                                  <Sparkles className="w-2.5 h-2.5 animate-pulse" />
                                </div>
                              )}

                              <div className="absolute inset-0 bg-gradient-to-t from-lo-deep/95 via-lo-deep/80 to-transparent opacity-0 group-hover:opacity-100 transition-opacity flex flex-col justify-end p-2 pb-1.5 backdrop-blur-[1px]">
                                <span className="text-[8px] font-bold uppercase truncate w-full text-center text-lo-gold mb-0.5">
                                  {champ.name}
                                </span>

                                {hasGridSynergy ? (
                                  <div className="text-center">
                                    <span className="text-[6.5px] font-bold text-lo-gold block tracking-wider animate-pulse mb-0.5">
                                      {t("board.synergyBadge")}
                                    </span>
                                    <div className="text-[6px] leading-tight text-lo-silver font-serif italic line-clamp-2">
                                      {t("board.synergyPairsWith")}{" "}
                                      {gridChampSynergies[champ.id]
                                        .map((s) => s.teammate.name)
                                        .join(", ")}
                                    </div>
                                  </div>
                                ) : (
                                  <div className="flex justify-center gap-1.5 opacity-85">
                                    <span className="text-[6.5px] font-mono font-bold text-lo-beige uppercase">
                                      {getChampionRoleProfile(champ.id).primaryRole}
                                    </span>
                                    <span className="text-[6.5px] text-lo-silver truncate">
                                      {champ.tags.slice(0, 1).join("")}
                                    </span>
                                  </div>
                                )}
                              </div>
                            </div>
                          );
                        })
                      )}
    </>
  );
}
