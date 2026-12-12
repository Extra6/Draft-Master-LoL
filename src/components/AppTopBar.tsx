import React, { useEffect } from "react";
import { LayoutGrid, ArrowLeft, Cloud, User, Settings } from "lucide-react";
import { useTranslation } from "../i18n";
import { DATA_DRAGON_VERSION } from "../engines/interactions/abilityModels";
import { DRAFT_ORDER } from "../types";
import type { AppSection, AuthUser } from "../teamPrep/types";
import type { TranslationKey } from "../i18n/es";

const APP_NAME = "Draftmaster";

interface AppTopBarProps {
  activeSection: AppSection;
  showLobby: boolean;
  isBuilderMode: boolean;
  turnIndex: number;
  authUser: AuthUser | null;
  onOpenMenu: () => void;
  onBackToSandbox: () => void;
  onOpenAccount: () => void;
  onOpenSettings: () => void;
}

/** Barra superior: menú, parche/sección, progreso del draft, cuenta y ajustes. */
const SECTION_LABEL_KEY: Record<string, TranslationKey> = {
  DRAFT_PREP: "drawer.itemDraftPrep",
  TEAM: "drawer.itemTeam",
  ROSTER: "drawer.itemRoster",
  CHAMPION_POOLS: "drawer.itemPools",
  MATCH_HISTORY: "drawer.itemHistory",
  STATS: "drawer.itemStats",
  CALENDAR: "drawer.itemCalendar",
};

export default function AppTopBar({ activeSection, showLobby, isBuilderMode, turnIndex, authUser, onOpenMenu, onBackToSandbox, onOpenAccount, onOpenSettings }: AppTopBarProps) {
  const { t } = useTranslation();
  useEffect(() => {
    const h = (e: KeyboardEvent) => { if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); onOpenMenu(); } };
    window.addEventListener('keydown', h); return () => window.removeEventListener('keydown', h);
  }, [onOpenMenu]);
  return (
    <nav className="h-12 lg:h-14 flex flex-row items-center justify-between px-2 sm:px-3 lg:px-6 border-b border-white/10 bg-lo-deep/80 backdrop-blur-xl shadow-[0_1px_0_rgba(155, 140, 255,0.12)] sticky top-0 z-50 gap-2 shrink-0">
      <div className="flex items-center min-w-0 gap-3">
        <div className="flex items-center gap-2 sm:gap-3 min-w-0">
          <button
            id="secondary-menu-trigger"
            type="button"
            onClick={() => onOpenMenu()}
            aria-label={t("nav.menuAria")}
            title={t("nav.menuAria")}
            className="flex items-center gap-1.5 px-2.5 py-1.5 bg-white/[0.04] border border-white/15 rounded-lg text-lo-beige hover:border-lo-gold/50 hover:text-lo-gold transition-colors text-[10px] font-semibold uppercase tracking-wider shrink-0 cursor-pointer min-h-[36px]"
          >
            <LayoutGrid className="w-4 h-4" />
            <span className="hidden sm:inline">{t("hub.open")}<kbd className="ml-1 rounded border border-white/20 px-1 text-[9px] text-lo-silver/80">Ctrl K</kbd></span>
          </button>

          <div className="flex flex-col gap-0.5">
            <div className="text-[11px] lg:text-[14px] font-bold leading-none text-lo-beige">
              {APP_NAME}
            </div>
            <div className="text-[8px] lg:text-[10px] font-mono text-lo-silver">
              {activeSection === "SANDBOX" && !showLobby
                ? t("nav.patchLabel", { patch: DATA_DRAGON_VERSION })
                : activeSection !== "SANDBOX"
                  ? activeSection === "PROFILE"
                    ? t("nav.profileLabel")
                    : activeSection === "MATCHUPS"
                    ? t("drawer.labMatchups")
                    : t("nav.teamPrepLabel", { section: t(SECTION_LABEL_KEY[activeSection] ?? "drawer.itemTeam") })
                  : t("nav.lobbyLabel", { patch: DATA_DRAGON_VERSION })}
            </div>
          </div>
        </div>

        <div className="flex flex-col gap-1 flex-1 max-w-[140px] lg:max-w-none">
          {activeSection === "SANDBOX" && !showLobby && !isBuilderMode && (
            <div className="w-full lg:w-56 duo-progress h-1 lg:h-1.5">
              <div
                className="duo-progress-bar transition-all duration-500"
                style={{
                  width: `${(turnIndex / DRAFT_ORDER.length) * 100}%`,
                }}
              />
            </div>
          )}
        </div>
      </div>

      <div className="flex items-center justify-end gap-1.5 shrink-0">
        {activeSection !== "SANDBOX" && !showLobby && (
          <button
            type="button"
            onClick={onBackToSandbox}
            className="flex items-center gap-1.5 px-3 py-1.5 bg-lo-gold text-lo-deep rounded-lg text-[10px] font-bold uppercase tracking-wider hover:bg-white transition-colors cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            {t("nav.sandbox")}
          </button>
        )}
        <button
          type="button"
          onClick={onOpenAccount}
          data-testid="account-trigger-btn"
          aria-label={authUser ? t("nav.accountConnectedAria", { username: authUser.username }) : t("nav.accountSignInAria")}
          className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border text-[9px] lg:text-[10px] font-semibold tracking-wider transition-all shrink-0 cursor-pointer min-h-[36px] ${
            authUser
              ? "bg-emerald-500/10 border-emerald-500/35 text-emerald-300 hover:bg-emerald-500/20"
              : "bg-white/[0.04] border-white/15 text-lo-silver hover:text-lo-beige hover:border-lo-gold/40"
          }`}
          title={authUser ? t("nav.accountConnectedAria", { username: authUser.username }) : t("nav.accountSignInAria")}
        >
          {authUser ? <Cloud className="w-3.5 h-3.5" /> : <User className="w-3.5 h-3.5 text-lo-gold" />}
          <span className="hidden sm:inline max-w-[110px] truncate">{authUser ? `@${authUser.username}` : t("nav.account")}</span>
        </button>
        <button
          type="button"
          onClick={onOpenSettings}
          aria-label={t("nav.settingsAria")}
          className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-white/15 bg-white/[0.04] text-lo-silver hover:text-lo-gold hover:border-lo-gold/50 transition-all shrink-0 cursor-pointer text-[10px] font-semibold uppercase tracking-wider min-h-[36px]"
          title={t("nav.settingsTitle")}
          data-testid="settings-trigger-btn"
        >
          <Settings className="w-4 h-4 text-lo-gold" />
          <span className="hidden sm:inline">{t("nav.settings")}</span>
        </button>
      </div>
    </nav>
  );
}
