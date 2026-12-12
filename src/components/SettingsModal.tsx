/**
 * Modal de Preferencias Tácticas extraído de App.tsx (sin cambios de comportamiento).
 */
import React, { useCallback, useRef, useState } from "react";
import { loadTextSize, saveTextSize } from "../utils/textSize";
import { useAccessibleDialog } from "../hooks/useAccessibleDialog";
import type { Champion, DraftState, Side, UserSettings } from "../types";
import type { AppSection } from "../teamPrep/types";

const ROLES = ["TOP", "JUNGLE", "MID", "ADC", "SUPPORT"] as const;
import { shareUrl, draftSummaryText, renderDraftPng } from "../utils/draftShare";
import { motion } from "motion/react";
import { Search, RotateCcw, XCircle, Brain, Sword, Shield, Settings, Star, Shuffle, X, GraduationCap, Cpu, Clock, Link2, Target, Download, Activity, Globe } from "lucide-react";
import { DRAFT_ORDER } from "../types";
import { getChampIconUrl, handleChampIconError } from "../services/lolService";
import { useTranslation } from "../i18n";

export interface SettingsModalProps {
  activeSection: AppSection;
  autoBanSearchTerm: string;
  champions: Champion[];
  comfortSearchTerm: string;
  draft: DraftState | null;
  draftHistory: DraftState[];
  enterCompetitiveMode: (side?: Side) => void;
  handleAnalyzeComp: () => unknown;
  handleAutoFillRandom: () => unknown;
  handleFetchLearningSummary: () => unknown;
  handleUndo: () => unknown;
  isBuilderMode: boolean;
  isCompetitiveMode: boolean;
  offlineMode: boolean;
  setAutoBanSearchTerm: (v: string) => void;
  setComfortSearchTerm: (v: string) => void;
  setShareNote: (v: string | null) => void;
  setShowConfig: (v: boolean) => void;
  setShowDraftReplay: (v: boolean) => void;
  setShowPractice: (v: boolean) => void;
  setUserSettings: React.Dispatch<React.SetStateAction<UserSettings>>;
  shareNote: string | null;
  showConfig: boolean;
  showLobby: boolean;
  toggleBuilderMode: () => unknown;
  toggleOfflineMode: () => unknown;
  userSettings: UserSettings;
  canInstallApp?: boolean;
  onInstallApp?: () => void;
  onOpenDiagnostics?: () => void;
}

export function SettingsModal({ activeSection, autoBanSearchTerm, champions, comfortSearchTerm, draft, draftHistory, enterCompetitiveMode, handleAnalyzeComp, handleAutoFillRandom, handleFetchLearningSummary, handleUndo, isBuilderMode, isCompetitiveMode, offlineMode, setAutoBanSearchTerm, setComfortSearchTerm, setShareNote, setShowConfig, setShowDraftReplay, setShowPractice, setUserSettings, shareNote, showConfig, showLobby, toggleBuilderMode, toggleOfflineMode, userSettings, canInstallApp, onInstallApp, onOpenDiagnostics }: SettingsModalProps) {
  const { locale, setLocale, t } = useTranslation();
  const [textSize, setTextSize] = useState(loadTextSize);
  const modalRef = useRef<HTMLDivElement | null>(null);
  const closeConfig = useCallback(() => setShowConfig(false), [setShowConfig]);
  useAccessibleDialog({
    isOpen: showConfig,
    onClose: closeConfig,
    containerRef: modalRef,
  });

  return (
    <>
      {showConfig && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={t("settings.title")}
          onClick={(e) => {
            if (e.target === e.currentTarget) setShowConfig(false);
          }}
          className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm"
        >
          <motion.div
            ref={modalRef}
            tabIndex={-1}
            initial={{ scale: 0.95, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            className="w-full max-w-2xl bg-lo-deep border border-lo-gold/30 p-6 rounded-2xl shadow-2xl overflow-y-auto max-h-[90vh]"
          >
            <div className="flex items-center justify-between mb-6 border-b border-lo-gold/20 pb-4">
              <div className="flex items-center gap-2">
                <Settings className="w-5 h-5 text-lo-gold" />
                <h2 className="text-xl font-serif text-lo-gold italic">
                  {t("settings.title")}
                </h2>
              </div>
              <button
                type="button"
                aria-label={t("settings.closeAria")}
                onClick={() => setShowConfig(false)}
                className="p-1.5 hover:bg-white/10 rounded-full transition-colors"
              >
                <X className="w-6 h-6 text-lo-silver" />
              </button>
            </div>

            <div className="space-y-8">
              {/* Acciones del draft (antes en la barra superior) */}
              {activeSection === "SANDBOX" && !showLobby && (
                <div className="p-4 rounded-xl bg-white/[0.03] border border-white/10" data-testid="settings-draft-actions">
                  <h3 className="text-[10px] font-bold uppercase tracking-widest text-lo-gold mb-3 flex items-center gap-2">
                    <Sword className="w-3.5 h-3.5" /> {t("settings.draftActions")}
                    {shareNote && <span className="ml-auto normal-case tracking-normal text-lo-beige/80">{shareNote}</span>}
                  </h3>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <button
                      type="button"
                      disabled={draftHistory.length === 0}
                      onClick={() => { setShowConfig(false); handleUndo(); }}
                      className="settings-action disabled:opacity-30 disabled:pointer-events-none"
                      title={t("settings.undoTitle")}
                    >
                      <RotateCcw className="w-4 h-4" /> {t("settings.undoLast")}
                    </button>
                    {isCompetitiveMode && (
                      <button
                        type="button"
                        onClick={() => { setShowConfig(false); enterCompetitiveMode(); }}
                        className="settings-action"
                      >
                        <Shield className="w-4 h-4" /> {t("settings.resetCompetitive")}
                      </button>
                    )}
                    {isBuilderMode && (
                      <button
                        type="button"
                        onClick={() => { setShowConfig(false); handleAutoFillRandom(); }}
                        className="settings-action"
                      >
                        <Shuffle className="w-4 h-4" /> {t("settings.autofill")}
                      </button>
                    )}
                    <button
                      type="button"
                      data-testid="open-practice"
                      onClick={() => { setShowConfig(false); setShowPractice(true); }}
                      className="settings-action"
                    >
                      <Target className="w-4 h-4" /> {t("settings.practice")}
                    </button>
                    <button
                      type="button"
                      disabled={!draft}
                      data-testid="share-draft-link"
                      onClick={async () => {
                        if (!draft) return;
                        const nm = (id: string) => champions.find((c) => c.id === id)?.name ?? id;
                        const url = shareUrl(draft);
                        try { await navigator.clipboard.writeText(`${draftSummaryText(draft, nm)}\n${url}`); setShareNote(t("settings.shareCopied")); }
                        catch { setShareNote(t("settings.shareFailed", { url })); }
                        setTimeout(() => setShareNote(null), 3500);
                      }}
                      className="settings-action disabled:opacity-30 disabled:pointer-events-none"
                    >
                      <Link2 className="w-4 h-4" /> {t("settings.shareLink")}
                    </button>
                    <button
                      type="button"
                      disabled={!draft}
                      data-testid="share-draft-png"
                      onClick={async () => {
                        if (!draft) return;
                        const nm = (id: string) => champions.find((c) => c.id === id)?.name ?? id;
                        const blob = await renderDraftPng(draft, nm);
                        if (!blob) return;
                        const a = document.createElement("a");
                        a.href = URL.createObjectURL(blob); a.download = "draft.png"; a.click();
                        setTimeout(() => URL.revokeObjectURL(a.href), 2000);
                      }}
                      className="settings-action disabled:opacity-30 disabled:pointer-events-none"
                    >
                      <Download className="w-4 h-4" /> {t("settings.sharePng")}
                    </button>
                    <button
                      type="button"
                      onClick={() => { setShowConfig(false); handleAnalyzeComp(); }}
                      className="settings-action"
                    >
                      <Brain className="w-4 h-4" /> {t("settings.synergy5v5")}
                    </button>
                    {draft && draft.turnIndex > 0 && (
                      <button
                        type="button"
                        onClick={() => { setShowConfig(false); setShowDraftReplay(true); }}
                        className="settings-action"
                      >
                        <Clock className="w-4 h-4" /> {t("settings.replayDraft")}
                      </button>
                    )}
                    {draft && draft.turnIndex >= DRAFT_ORDER.length && (
                      <button
                        type="button"
                        onClick={() => { setShowConfig(false); handleFetchLearningSummary(); }}
                        className="settings-action"
                      >
                        <GraduationCap className="w-4 h-4" /> {t("settings.learningSummary")}
                      </button>
                    )}
                  </div>
                </div>
              )}

              {/* Idioma, PWA y Diagnóstico */}
              <div className="p-4 rounded-xl bg-white/[0.03] border border-white/10 flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <Globe className="w-4 h-4 text-lo-gold shrink-0" />
                  <div>
                    <h3 className="text-[10px] font-bold uppercase tracking-widest text-lo-gold">
                      {t("settings.appOptions")}
                    </h3>
                    <div className="mt-1 inline-flex rounded-lg border border-white/15 overflow-hidden">
                      <button
                        type="button"
                        onClick={() => setLocale("es")}
                        aria-pressed={locale === "es"}
                        className={`px-3 py-1 text-[10px] font-mono font-bold cursor-pointer ${
                          locale === "es"
                            ? "bg-lo-gold text-lo-deep"
                            : "bg-transparent text-lo-silver hover:text-white"
                        }`}
                      >
                        Español (ES)
                      </button>
                      <button
                        type="button"
                        onClick={() => setLocale("en")}
                        aria-pressed={locale === "en"}
                        className={`px-3 py-1 text-[10px] font-mono font-bold cursor-pointer ${
                          locale === "en"
                            ? "bg-lo-gold text-lo-deep"
                            : "bg-transparent text-lo-silver hover:text-white"
                        }`}
                      >
                        English (EN)
                      </button>
                    </div>
                    <div className="mt-2 inline-flex rounded-lg border border-white/15 overflow-hidden" role="group" aria-label={t("settings.textSize")} data-testid="text-size-group">
                      {(["normal", "large"] as const).map((sz) => (
                        <button
                          key={sz}
                          type="button"
                          onClick={() => { saveTextSize(sz); setTextSize(sz); }}
                          aria-pressed={textSize === sz}
                          data-testid={`text-size-${sz}`}
                          className={`px-3 py-1 text-[10px] font-mono font-bold cursor-pointer ${textSize === sz ? "bg-lo-gold text-lo-deep" : "bg-transparent text-lo-silver hover:text-white"}`}
                        >
                          {sz === "normal" ? t("settings.textSizeNormal") : t("settings.textSizeLarge")}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  {canInstallApp && onInstallApp && (
                    <button
                      type="button"
                      onClick={() => {
                        setShowConfig(false);
                        onInstallApp();
                      }}
                      className="px-3 py-2 rounded-lg border border-lo-gold/40 bg-lo-gold/10 text-lo-gold text-[10px] font-bold uppercase tracking-wider hover:bg-lo-gold/20 inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <Download className="w-3.5 h-3.5" />
                      {t("drawer.installApp")}
                    </button>
                  )}
                  {onOpenDiagnostics && (
                    <button
                      type="button"
                      onClick={() => {
                        setShowConfig(false);
                        onOpenDiagnostics();
                      }}
                      className="px-3 py-2 rounded-lg border border-white/15 bg-black/30 text-lo-silver hover:text-white hover:border-lo-gold/40 text-[10px] font-bold uppercase tracking-wider inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <Activity className="w-3.5 h-3.5 text-lo-gold" />
                      {t("settings.openDiagnostics")}
                    </button>
                  )}
                </div>
              </div>

              {/* Autonomous Engine Mode */}
              <div className="p-4 rounded-xl bg-white/[0.03] border border-white/10 flex items-center justify-between gap-4">
                <div>
                  <h3 className="text-[10px] font-bold uppercase tracking-widest text-lo-gold flex items-center gap-2">
                    <Cpu className="w-3.5 h-3.5" /> {t("settings.engineModeTitle")}
                  </h3>
                  <p className="text-[10px] text-lo-silver/70 mt-1">
                    {offlineMode
                      ? t("settings.engineOfflineDesc")
                      : t("settings.engineHybridDesc")}
                  </p>
                </div>
                <button
                  onClick={toggleOfflineMode}
                  className={`px-3.5 py-2 rounded-lg text-[10px] font-mono font-bold uppercase border shrink-0 transition-all ${
                    offlineMode
                      ? "bg-emerald-500/20 border-emerald-500/40 text-emerald-300"
                      : "bg-lo-gold/15 border-lo-gold/40 text-lo-gold"
                  }`}
                >
                  {offlineMode ? t("settings.engineOfflineBtn") : t("settings.engineHybridBtn")}
                </button>
              </div>

              {/* Preferred Roles */}
              <div>
                <h3 className="text-[10px] font-bold uppercase tracking-widest text-lo-gold mb-3 flex items-center gap-2">
                  <Sword className="w-3 h-3" /> {t("settings.preferredRoles")}
                </h3>
                <div className="flex flex-wrap gap-2">
                  {ROLES.map((role) => (
                    <button
                      key={role}
                      onClick={() => {
                        const next = userSettings.preferredRoles.includes(role)
                          ? userSettings.preferredRoles.filter(
                              (r) => r !== role,
                            )
                          : [...userSettings.preferredRoles, role];
                        setUserSettings({
                          ...userSettings,
                          preferredRoles: next,
                        });
                      }}
                      className={`px-4 py-2 rounded-lg text-[10px] font-bold uppercase tracking-widest border transition-all ${
                        userSettings.preferredRoles.includes(role)
                          ? "bg-lo-blue border-lo-blue text-white shadow-[0_0_15px_rgba(0,163,219,0.3)]"
                          : "bg-white/5 border-white/10 text-lo-silver hover:border-lo-blue/30"
                      }`}
                    >
                      {role}
                    </button>
                  ))}
                </div>
                <p className="text-[9px] text-lo-silver/75 mt-2 italic">
                  {t("settings.preferredRolesHint")}
                </p>
              </div>

              {/* Comfort Champions */}
              <div>
                <h3 className="text-[10px] font-bold uppercase tracking-widest text-lo-gold mb-3 flex items-center gap-2">
                  <Star className="w-3 h-3" /> {t("settings.comfortPool")}
                </h3>
                <div className="flex flex-wrap gap-2 p-3 bg-white/5 border border-white/10 rounded-xl min-h-[60px] mb-3">
                  {userSettings.comfortChampions.map((champId) => (
                    <div
                      key={champId}
                      className="flex items-center gap-1.5 bg-lo-gold/10 border border-lo-gold/30 rounded px-2 py-1"
                    >
                      <img
                        src={getChampIconUrl(champId)}
                        alt={champId}
                        referrerPolicy="no-referrer"
                        onError={(e) => handleChampIconError(e, champId)}
                        className="w-4 h-4 rounded-sm"
                      />
                      <span className="text-[9px] font-bold text-lo-gold">
                        {champId}
                      </span>
                      <button
                        type="button"
                        aria-label={t("settings.removeComfortAria", { champ: champId })}
                        onClick={() =>
                          setUserSettings({
                            ...userSettings,
                            comfortChampions:
                              userSettings.comfortChampions.filter(
                                (c) => c !== champId,
                              ),
                          })
                        }
                      >
                        <X className="w-3 h-3 text-lo-gold/75 hover:text-lo-gold" />
                      </button>
                    </div>
                  ))}
                  {userSettings.comfortChampions.length === 0 && (
                    <span className="text-[10px] text-lo-silver/75 self-center">
                      {t("settings.noneSelected")}
                    </span>
                  )}
                </div>

                <div className="relative mb-3">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-3 h-3 text-lo-silver" />
                  <input
                    type="text"
                    placeholder={t("settings.comfortSearchPlaceholder")}
                    value={comfortSearchTerm}
                    onChange={(e) => setComfortSearchTerm(e.target.value)}
                    className="w-full bg-white/5 border border-white/10 rounded-lg py-2 pl-9 pr-4 text-[10px] focus:outline-none focus:ring-1 focus:ring-lo-gold/50 transition-all font-mono"
                  />
                </div>

                <div className="mt-3 grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-2 max-h-[200px] overflow-y-auto p-1 custom-scrollbar">
                  {champions
                    .filter(
                      (c) =>
                        !userSettings.comfortChampions.includes(c.id) &&
                        c.name
                          .toLowerCase()
                          .includes(comfortSearchTerm.toLowerCase()),
                    )
                    .slice(0, 50)
                    .map((c) => (
                      <button
                        key={c.id}
                        onClick={() => {
                          setUserSettings({
                            ...userSettings,
                            comfortChampions: Array.from(
                              new Set([...userSettings.comfortChampions, c.id]),
                            ),
                          });
                          setComfortSearchTerm("");
                        }}
                        className="flex items-center gap-2 p-1.5 bg-white/5 border border-white/5 hover:border-lo-gold/30 rounded text-[9px] text-lo-silver transition-all text-left"
                      >
                        <img
                          src={getChampIconUrl(c.id)}
                          alt={c.name}
                          referrerPolicy="no-referrer"
                          onError={(e) => handleChampIconError(e, c.id)}
                          className="w-5 h-5 rounded-sm"
                        />
                        <span className="truncate">{c.name}</span>
                      </button>
                    ))}
                </div>
              </div>

              {/* Auto Ban Targets */}
              <div>
                <h3 className="text-[10px] font-bold uppercase tracking-widest text-lo-red/80 mb-3 flex items-center gap-2">
                  <XCircle className="w-3 h-3" /> {t("settings.exclusionList")}
                </h3>
                <div className="flex flex-wrap gap-2 p-3 bg-white/5 border border-white/10 rounded-xl min-h-[60px] mb-3">
                  {userSettings.autoBanChampions.map((champId) => (
                    <div
                      key={champId}
                      className="flex items-center gap-1.5 bg-lo-red/10 border border-lo-red/30 rounded px-2 py-1"
                    >
                      <img
                        src={getChampIconUrl(champId)}
                        alt={champId}
                        referrerPolicy="no-referrer"
                        onError={(e) => handleChampIconError(e, champId)}
                        className="w-4 h-4 rounded-sm"
                      />
                      <span className="text-[9px] font-bold text-lo-red">
                        {champId}
                      </span>
                      <button
                        type="button"
                        aria-label={t("settings.removeExclusionAria", { champ: champId })}
                        onClick={() =>
                          setUserSettings({
                            ...userSettings,
                            autoBanChampions:
                              userSettings.autoBanChampions.filter(
                                (c) => c !== champId,
                              ),
                          })
                        }
                      >
                        <X className="w-3 h-3 text-lo-red/75 hover:text-lo-red" />
                      </button>
                    </div>
                  ))}
                  {userSettings.autoBanChampions.length === 0 && (
                    <span className="text-[10px] text-lo-silver/75 self-center">
                      {t("settings.noneSelected")}
                    </span>
                  )}
                </div>

                <div className="relative mb-3">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-3 h-3 text-lo-silver" />
                  <input
                    type="text"
                    placeholder={t("settings.exclusionSearchPlaceholder")}
                    value={autoBanSearchTerm}
                    onChange={(e) => setAutoBanSearchTerm(e.target.value)}
                    className="w-full bg-white/5 border border-white/10 rounded-lg py-2 pl-9 pr-4 text-[10px] focus:outline-none focus:ring-1 focus:ring-lo-gold/50 transition-all font-mono"
                  />
                </div>

                <div className="mt-3 grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-2 max-h-[200px] overflow-y-auto p-1 custom-scrollbar">
                  {champions
                    .filter(
                      (c) =>
                        !userSettings.autoBanChampions.includes(c.id) &&
                        c.name
                          .toLowerCase()
                          .includes(autoBanSearchTerm.toLowerCase()),
                    )
                    .slice(0, 50)
                    .map((c) => (
                      <button
                        key={c.id}
                        onClick={() => {
                          setUserSettings({
                            ...userSettings,
                            autoBanChampions: Array.from(
                              new Set([...userSettings.autoBanChampions, c.id]),
                            ),
                          });
                          setAutoBanSearchTerm("");
                        }}
                        className="flex items-center gap-2 p-1.5 bg-white/5 border border-white/5 hover:border-lo-red/30 rounded text-[9px] text-lo-silver transition-all text-left"
                      >
                        <img
                          src={getChampIconUrl(c.id)}
                          alt={c.name}
                          referrerPolicy="no-referrer"
                          onError={(e) => handleChampIconError(e, c.id)}
                          className="w-5 h-5 rounded-sm"
                        />
                        <span className="truncate">{c.name}</span>
                      </button>
                    ))}
                </div>
              </div>

              <div className="pt-4 border-t border-white/5 flex gap-4">
                <button
                  onClick={() => setShowConfig(false)}
                  className="flex-1 py-4 bg-lo-gold text-lo-deep font-black uppercase tracking-[0.2em] text-xs rounded-xl hover:bg-white transition-all shadow-[0_0_30px_rgba(155, 140, 255,0.2)] active:scale-95"
                >
                  {t("settings.apply")}
                </button>
                <button
                  onClick={() => {
                    setUserSettings({
                      preferredRoles: [],
                      comfortChampions: [],
                      autoBanChampions: [],
                    });
                  }}
                  className="px-6 py-4 border border-lo-silver/20 text-lo-silver font-bold uppercase tracking-widest text-[9px] rounded-xl hover:bg-white/5"
                >
                  {t("common.reset")}
                </button>
              </div>
            </div>
          </motion.div>
        </div>
      )}
    </>
  );
}
