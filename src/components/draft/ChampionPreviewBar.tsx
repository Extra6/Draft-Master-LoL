/**
 * Barra de vista previa y confirmación del campeón elegido (extraído de App.tsx, sin cambios de comportamiento).
 */
import React from "react";
import type { Champion, DraftEvaluation, DebateResponse, DraftState, ActiveSlot, Role } from "../../types";
import { getChampionRoleProfile } from "../../utils/championRoles";
import { motion } from "motion/react";
import { Info, CheckCircle2, AlertTriangle, Play } from "lucide-react";
import { getChampionSplash, getChampIconUrl, handleChampIconError, handleChampSplashError } from "../../services/lolService";
import { useTranslation } from "../../i18n";

const ROLES: Role[] = ["TOP", "JUNGLE", "MID", "ADC", "SUPPORT"];

export interface ChampionPreviewBarProps {
  activeSlot: ActiveSlot | null;
  draft: DraftState | null;
  evaluating: boolean;
  evaluation: DraftEvaluation | null;
  goalValidationError: string | null;
  handleLockIn: () => void | Promise<void>;
  isBuilderMode: boolean;
  isCompetitiveMode: boolean;
  isPickType: boolean;
  pendingRoleSwap: { champId: string; role: Role; displacedRole: Role } | null;
  previewChamp: Champion | null;
  previewSide: "BLUE" | "RED";
  previewTurnType: "PICK" | "BAN";
  setActiveSlot: (v: ActiveSlot | null) => void;
  setPendingRoleSwap: (v: { champId: string; role: Role; displacedRole: Role } | null) => void;
  setPreviewChamp: (v: Champion | null) => void;
  setSelectedCodexChamp: (v: Champion | null) => void;
}

export function ChampionPreviewBar({ activeSlot, draft, evaluating, evaluation, goalValidationError, handleLockIn, isBuilderMode, isCompetitiveMode, isPickType, pendingRoleSwap, previewChamp, previewSide, previewTurnType, setActiveSlot, setPendingRoleSwap, setPreviewChamp, setSelectedCodexChamp }: ChampionPreviewBarProps) {
  const { t } = useTranslation();
  return (
    <>
                  {previewChamp && !evaluation && !evaluating && (
                    <motion.div
                      key={previewChamp.id}
                      initial={{ opacity: 0, y: 15 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -15 }}
                      className="mb-4 lg:mb-6 p-4 lg:p-6 bg-lo-border/90 border border-lo-gold/50 rounded-2xl relative overflow-hidden backdrop-blur-xl max-w-4xl mx-auto w-full shadow-2xl"
                    >
                      <div className="absolute inset-0 bg-gradient-to-r from-lo-deep via-transparent to-lo-deep z-0" />
                      <img
                        src={getChampionSplash(previewChamp.id)}
                        alt=""
                        referrerPolicy="no-referrer"
                        onError={handleChampSplashError}
                        className="absolute inset-0 w-full h-full object-cover object-[center_20%] opacity-30"
                      />

                      <div className="relative z-10 flex flex-col md:flex-row items-center gap-4 lg:gap-6">
                        <div className="w-20 h-20 lg:w-28 lg:h-28 rounded-xl overflow-hidden border-2 border-lo-gold shadow-[0_0_25px_rgba(155, 140, 255,0.35)] shrink-0">
                          <img
                            src={getChampIconUrl(previewChamp.id)}
                            alt={previewChamp.name}
                            referrerPolicy="no-referrer"
                            onError={(e) => handleChampIconError(e, previewChamp.id)}
                            className="w-full h-full object-cover"
                          />
                        </div>

                        <div className="flex-1 text-center md:text-left min-w-0">
                          <div className="flex items-center gap-2 mb-1 justify-center md:justify-start">
                            <span
                              className={`px-1.5 py-0.5 rounded text-[7px] lg:text-[8px] font-bold uppercase tracking-widest ${isPickType ? "bg-lo-blue text-white" : "bg-lo-red text-white"}`}
                            >
                              {previewTurnType}
                            </span>
                            <div className="w-1 h-1 bg-lo-gray rounded-full" />
                            <span className="text-[8px] lg:text-[9px] font-bold uppercase tracking-[0.2em] text-lo-gold">
                              {previewChamp.tags.join(" / ")}
                            </span>
                          </div>
                          <h2 className="text-2xl lg:text-4xl font-serif italic text-lo-gold mb-0.5 tracking-tighter">
                            {previewChamp.name}
                          </h2>
                          <p className="text-lo-silver text-[9px] lg:text-xs uppercase tracking-widest mb-3 font-mono">
                            {previewChamp.title}
                          </p>

                          {/* Rich Strategic Analytics for Competitive Play */}

                          {isPickType && (
                            isCompetitiveMode && previewSide !== draft?.playerSide ? (
                              <div className="mb-3 text-center md:text-left">
                                <span className="text-[10px] font-mono text-amber-200/90">
                                  {t("preview.hiddenEnemyFlex")}{' '}
                                  {getChampionRoleProfile(previewChamp.id || previewChamp.name).plausibleRoles.join(" / ")}{' '}
                                  {t("preview.hiddenEnemyDeduced")}
                                </span>
                              </div>
                            ) : (
                              <div className="mb-3 text-center md:text-left">
                                <div className="flex items-center gap-2 mb-1.5 justify-center md:justify-start">
                                  <span className="text-[9px] font-bold uppercase tracking-widest text-lo-gold/70">
                                    {t("preview.selectAssignedRole")}
                                  </span>
                                </div>
                                <div className="flex flex-wrap gap-2 justify-center md:justify-start">
                                  {ROLES.map((role) => {
                                    const side =
                                      previewSide === "BLUE"
                                        ? "bluePicks"
                                        : "redPicks";
                                    const isTaken = draft[side].some(
                                      (p) => p.role === role && p.championId,
                                    );
                                    return (
                                      <button
                                        key={role}
                                        onClick={() =>
                                          setActiveSlot({
                                            type: "PICK",
                                            role,
                                            side: previewSide,
                                          })
                                        }
                                        disabled={isTaken}
                                        className={`px-3 py-1 rounded-lg text-[9px] font-bold uppercase tracking-widest border transition-all ${
                                          activeSlot?.type === "PICK" &&
                                          activeSlot.role === role &&
                                          activeSlot.side === previewSide
                                            ? "bg-lo-gold border-lo-gold text-lo-deep shadow-[0_0_10px_rgba(155, 140, 255,0.5)]"
                                            : isTaken
                                              ? "bg-lo-gray/10 border-lo-gray/20 text-lo-gray/40 cursor-not-allowed opacity-30 shadow-none"
                                              : "bg-white/5 border-white/10 text-lo-silver hover:border-lo-gold/50"
                                        }`}
                                      >
                                        {role}
                                      </button>
                                    );
                                  })}
                                </div>
                              </div>
                            )
                          )}

                          {!isBuilderMode &&
                            isPickType &&
                            pendingRoleSwap &&
                            pendingRoleSwap.champId === previewChamp.id && (
                              <div className="mb-3 px-3 py-2 rounded-lg bg-cyan-500/10 border border-cyan-400/35 text-[11px] font-mono text-cyan-200 text-left">
                                {t("preview.roleSwapNotice", {
                                  champ: previewChamp.name,
                                  role: pendingRoleSwap.role,
                                  displaced: pendingRoleSwap.displacedRole,
                                })}
                              </div>
                            )}

                          {goalValidationError && (
                            <div className="mb-3 p-3 bg-lo-red/15 border border-lo-red/40 rounded-xl text-left flex items-start gap-2.5">
                              <AlertTriangle className="w-4 h-4 text-lo-red shrink-0 mt-0.5" />
                              <div className="flex-1 text-[11px] text-lo-beige leading-snug">
                                <span className="font-semibold text-lo-red block mb-0.5">{t("preview.goalTooLong")}</span>
                                {goalValidationError}
                              </div>
                            </div>
                          )}

                          <div className="flex flex-col sm:flex-row gap-2.5 justify-center md:justify-start w-full pt-1">
                            <button
                              onClick={handleLockIn}
                              className={`w-full sm:w-auto px-8 py-2.5 lg:px-10 lg:py-3 rounded-xl font-bold uppercase tracking-[0.25em] text-[10px] lg:text-xs transition-all flex items-center justify-center gap-2 group ${
                                isPickType
                                  ? "bg-lo-blue text-white hover:bg-[#00b8f5] shadow-[0_0_25px_rgba(0,163,219,0.35)]"
                                  : "bg-lo-red text-white hover:bg-[#ff7a7a] shadow-[0_0_25px_rgba(238,90,90,0.35)]"
                              }`}
                            >
                              {isPickType ? t("preview.lockIn") : t("preview.ban")}
                              <CheckCircle2 className="w-4 h-4 group-hover:scale-110 transition-transform" />
                            </button>
                            <button
                              onClick={() => {
                                setPreviewChamp(null);
                                setPendingRoleSwap(null);
                              }}
                              className="w-full sm:w-auto px-5 py-2.5 lg:px-6 lg:py-3 bg-lo-gray/20 border border-lo-gray/50 rounded-xl font-bold uppercase tracking-[0.1em] text-[9px] lg:text-xs text-lo-silver hover:bg-lo-gray/40 transition-all font-mono"
                            >
                              {t("common.cancel")}
                            </button>
                            <button
                              onClick={() => setSelectedCodexChamp(previewChamp)}
                              className="w-full sm:w-auto px-5 py-2.5 lg:px-6 lg:py-3 bg-lo-gold/10 border border-lo-gold/30 rounded-xl font-bold uppercase tracking-[0.1em] text-[10px] text-lo-gold hover:bg-lo-gold/20 hover:border-lo-gold transition-all flex items-center justify-center gap-1.5 font-mono"
                              title={t("preview.viewCodexTitle")}
                            >
                              <Info className="w-3.5 h-3.5" />
                              {t("preview.viewCodex")}
                            </button>
                          </div>
                        </div>
                      </div>
                    </motion.div>
                  )}
    </>
  );
}
