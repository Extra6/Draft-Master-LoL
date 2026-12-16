/**
 * Columna del lado azul (extraído de App.tsx, sin cambios de comportamiento).
 */
import React from "react";
import type { ResolvedRoleConstraint } from "../../engines/decision";
import { DraftCard } from "./DraftPanels";
import type { Champion, DraftScenario, DraftState, DraftSlot, ActiveSlot, Role, Side, DRAFT_ORDER } from "../../types";
import { useTranslation } from "../../i18n";

export interface BlueTeamAsideProps {
  activeSlot: ActiveSlot | null;
  champions: Champion[];
  currentTurn: (typeof DRAFT_ORDER)[number] | undefined;
  draft: DraftState | null;
  enemyConstraintMap: Map<string, ResolvedRoleConstraint>;
  getOrderedPicks: (picks: DraftSlot[], keepPickOrder?: boolean) => DraftSlot[];
  handleClearSlot: (side: "BLUE" | "RED", role: Role) => void;
  isAiThinking: boolean;
  isBuilderMode: boolean;
  isCompetitiveMode: boolean;
  isDraftComplete: boolean;
  previewChamp: Champion | null;
  scenario: DraftScenario | null;
  setActiveSlot: (v: ActiveSlot | null) => void;
  setDraft: (updater: React.SetStateAction<DraftState | null>) => void;
  swapChampionRole: (side: "BLUE" | "RED", slotIndex: number, newRole: Role) => void;
  toggleRoleConfirmed: (side: "BLUE" | "RED", slotIndex: number) => void;
}

export function BlueTeamAside({ activeSlot, champions, currentTurn, draft, enemyConstraintMap, getOrderedPicks, handleClearSlot, isAiThinking, isBuilderMode, isCompetitiveMode, isDraftComplete, previewChamp, scenario, setActiveSlot, setDraft, swapChampionRole, toggleRoleConfirmed }: BlueTeamAsideProps) {
  const { t } = useTranslation();
  return (
    <>
            <aside aria-label={t("board.blueSide")} className="hidden lg:flex w-64 bg-lo-deep flex-col p-4 h-full border-r border-lo-border/50 shrink-0 overflow-hidden">
              <div className="flex items-center gap-2 mb-2 shrink-0">
                <div className="w-2 h-2 rounded-full bg-lo-blue shadow-[0_0_8px_#00a3db]" />
                <h3 className="text-lo-blue text-[10px] font-bold uppercase tracking-widest">
                  {t("board.blueSide")}
                </h3>
              </div>

              <div className="flex flex-col gap-2 flex-1 min-h-0">
                {getOrderedPicks(
                  draft?.bluePicks || [],
                  (isCompetitiveMode || (!isBuilderMode && !isDraftComplete)) &&
                    draft?.playerSide !== "BLUE",
                ).map((slot, i) => {
                  const isHiddenEnemy =
                    (isCompetitiveMode || (!isBuilderMode && !isDraftComplete)) &&
                    draft?.playerSide !== "BLUE";
                  const constraint =
                    isHiddenEnemy && slot.championId
                      ? enemyConstraintMap.get(slot.championId.trim().toLowerCase())
                      : undefined;
                  return (
                    <div key={slot.championId ? `d-blue-${slot.championId}` : `d-blue-empty-${slot.role || i}-${i}`} className="flex-1 min-h-0">
                      <DraftCard
                        isBuilderMode={isBuilderMode}
                        canClear={isBuilderMode || isCompetitiveMode}
                        competitiveEnemyHidden={isHiddenEnemy}
                        roleConstraint={constraint}
                        onClear={() => handleClearSlot("BLUE", slot.role as Role)}
                        slot={slot}
                        side="blue"
                        champions={champions}
                        isThinking={
                          isAiThinking &&
                          currentTurn?.side === "BLUE" &&
                          !slot.championId
                        }
                        isActive={
                          activeSlot?.type === "PICK" &&
                          activeSlot.role === slot.role &&
                          activeSlot.side === "BLUE"
                        }
                        previewChamp={previewChamp || undefined}
                        isDraftComplete={isDraftComplete}
                        index={i}
                        playerSide={draft?.playerSide || "BLUE"}
                        revealEnemyRole={Boolean(scenario && !scenario.hideEnemyRoles && slot.isAssigned !== false)}
                        onRoleSwap={(newRole) =>
                          swapChampionRole(
                            "BLUE",
                            (draft?.bluePicks || []).findIndex(
                              (p) => p.role === slot.role,
                            ),
                            newRole,
                          )
                        }
                        onToggleRoleConfirmed={() =>
                          toggleRoleConfirmed(
                            "BLUE",
                            (draft?.bluePicks || []).findIndex(
                              (p) => p.role === slot.role,
                            ),
                          )
                        }
                        onClick={() => {
                          if (isBuilderMode) {
                            setDraft((prev) =>
                              prev
                                ? { ...prev, playerSide: "BLUE" as Side }
                                : null,
                            );
                            setActiveSlot({
                              type: "PICK",
                              role: slot.role as Role,
                              side: "BLUE",
                            });
                          } else if (
                            draft.playerSide === "BLUE" &&
                            !slot.championId
                          ) {
                            setActiveSlot({
                              type: "PICK",
                              role: slot.role as Role,
                              side: "BLUE",
                            });
                          }
                        }}
                      />
                    </div>
                  );
                })}
              </div>
            </aside>
    </>
  );
}
