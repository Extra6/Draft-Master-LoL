/**
 * Columna del lado rojo (extraído de App.tsx, sin cambios de comportamiento).
 */
import React from "react";
import type { ResolvedRoleConstraint } from "../../engines/decision";
import { DraftCard } from "./DraftPanels";
import type { Champion, DraftScenario, DraftState, DraftSlot, ActiveSlot, Role, Side, DRAFT_ORDER } from "../../types";
import { useTranslation } from "../../i18n";

export interface RedTeamAsideProps {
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

export function RedTeamAside({ activeSlot, champions, currentTurn, draft, enemyConstraintMap, getOrderedPicks, handleClearSlot, isAiThinking, isBuilderMode, isCompetitiveMode, isDraftComplete, previewChamp, scenario, setActiveSlot, setDraft, swapChampionRole, toggleRoleConfirmed }: RedTeamAsideProps) {
  const { t } = useTranslation();
  return (
    <>
            <aside aria-label={t("board.redSide")} className="hidden lg:flex w-64 bg-lo-deep flex-col p-4 h-full border-l border-lo-border/50 shrink-0 overflow-hidden">
              <div className="flex items-center justify-between lg:justify-start gap-2 mb-2 shrink-0">
                <div className="flex items-center gap-2">
                  <div className="w-2 h-2 rounded-full bg-lo-red shadow-[0_0_8px_#ee5a5a]" />
                  <h3 className="text-lo-red text-[10px] font-bold uppercase tracking-widest">
                    {t("board.redSide")}
                  </h3>
                </div>
              </div>

              <div className="flex flex-col gap-2 flex-1 min-h-0">
                {getOrderedPicks(
                  draft?.redPicks || [],
                  (isCompetitiveMode || (!isBuilderMode && !isDraftComplete)) &&
                    draft?.playerSide !== "RED",
                ).map((slot, i) => {
                  const isHiddenEnemy =
                    (isCompetitiveMode || (!isBuilderMode && !isDraftComplete)) &&
                    draft?.playerSide !== "RED";
                  const constraint =
                    isHiddenEnemy && slot.championId
                      ? enemyConstraintMap.get(slot.championId.trim().toLowerCase())
                      : undefined;
                  return (
                    <div key={slot.championId ? `d-red-${slot.championId}` : `d-red-empty-${slot.role || i}-${i}`} className="flex-1 min-h-0">
                      <DraftCard
                        slot={slot}
                        side="red"
                        champions={champions}
                        isThinking={
                          isAiThinking &&
                          currentTurn?.side === "RED" &&
                          !slot.championId
                        }
                        isActive={
                          activeSlot?.type === "PICK" &&
                          activeSlot.role === slot.role &&
                          activeSlot.side === "RED"
                        }
                        previewChamp={previewChamp || undefined}
                        isDraftComplete={isDraftComplete}
                        index={i}
                        playerSide={draft?.playerSide || "BLUE"}
                        revealEnemyRole={Boolean(scenario && !scenario.hideEnemyRoles && slot.isAssigned !== false)}
                        isBuilderMode={isBuilderMode}
                        canClear={isBuilderMode || isCompetitiveMode}
                        competitiveEnemyHidden={isHiddenEnemy}
                        roleConstraint={constraint}
                        onClear={() =>
                          handleClearSlot("RED", slot.role as Role)
                        }
                        onRoleSwap={(newRole) =>
                          swapChampionRole(
                            "RED",
                            (draft?.redPicks || []).findIndex(
                              (p) => p.role === slot.role,
                            ),
                            newRole,
                          )
                        }
                        onToggleRoleConfirmed={() =>
                          toggleRoleConfirmed(
                            "RED",
                            (draft?.redPicks || []).findIndex(
                              (p) => p.role === slot.role,
                            ),
                          )
                        }
                        onClick={() => {
                          if (isBuilderMode) {
                            setDraft((prev) =>
                              prev
                                ? { ...prev, playerSide: "RED" as Side }
                                : null,
                            );
                            setActiveSlot({
                              type: "PICK",
                              role: slot.role as Role,
                              side: "RED",
                            });
                          } else if (
                            draft.playerSide === "RED" &&
                            !slot.championId
                          ) {
                            setActiveSlot({
                              type: "PICK",
                              role: slot.role as Role,
                              side: "RED",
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
