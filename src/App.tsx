/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { matchDraftToDraftState, type ImportedMatchDraft } from "./utils/matchDraftImport";
import React, { Suspense, lazy, useState, useEffect, useMemo, useRef } from "react";
import { motion, AnimatePresence } from "motion/react";
import {
  Search,
  Trophy,
  ChevronRight,
  Info,
  RotateCcw,
  CheckCircle2,
  XCircle,
  Brain,
  Sparkles,
  Sword,
  Swords,
  Shield,
  Zap,
  Settings,
  Star,
  Shuffle,
  X,
  ArrowLeft,
  GraduationCap,
  TrendingUp,
  AlertTriangle,
  Play,
  Compass,
  Cpu,
  Layers,
  Clock,
  WifiOff,
  Menu,
  Lock,
  Cloud,
  User,
  Link2,
  Target,
  Download,
} from "lucide-react";
import {
  Champion,
  DraftScenario,
  DraftState,
  DraftEvaluation,
  Role,
  DraftSlot,
  Side,
  DRAFT_ORDER,
  DebateResponse,
  TurnType,
  CompositionAnalysis,
  UserSettings,
  ActiveSlot,
  isTurnCompleted,
  advanceToNextUncompletedTurn,
  DraftLearningSummary,
  DraftDecisionHistoryItem,
  DecisionActor,
  TacticalDecisionRecord,
  SavedComposition,
} from "./types";
import {
  getAllChampions,
  getChampionSplash,
  getChampIconUrl,
  getLatestVersion,
  handleChampIconError,
  handleChampSplashError,
  isRestrictedMode,
} from "./services/lolService";
import {
  evaluateDraft,
  evaluateBan,
  generateScenario,
  handleDebate,
  analyzeComposition,
  analyzeCompositionLocal,
  learningSummaryLocal,
  simulateAiTurn as simulateAiTurnService,
  generateDraftLearningSummary,
  isAutonomousOfflineMode,
  setAutonomousOfflineMode,
} from "./services/geminiService";
import {
  generateDraftLearningSummaryDeterministic,
  evaluateDraftDeterministic,
  evaluateBanDeterministic,
} from "./engines/autonomousDraftEngine";
import {
  assignSlotRoleSafely,
  ensureUniqueSlotRoles,
  reconcileGuidedAiRoles,
} from "./utils/dynamicRoleResolver";
import {
  loadTacticalHistory,
  saveTacticalHistory,
  clearTacticalHistory,
  buildTacticalDecisionRecord,
} from "./services/tacticalHistoryService";
import { SynergyMatchupVisualizer } from "./components/SynergyMatchupVisualizer";
import { evaluateChampionRelation } from "./utils/relationshipEngine";
import { useDraftRelations } from "./hooks/useDraftRelations";
import { useCloudSync } from "./hooks/useCloudSync";
import { VIEW_PROFILE_EVENT, type ViewProfileRequest } from "./profile/profileStore";
import { orderDraftPicks } from "./utils/orderDraftPicks";
import { autoFillRandomDraft } from "./utils/autoFillDraft";
import { buildCompetitiveDraft } from "./utils/competitiveDraft";
import DecisionInsightCard from "./components/DecisionInsightCard";
import StrategicDraftHud, { LivePickEvolutionRecord } from "./components/StrategicDraftHud";
import { DATA_DRAGON_VERSION } from "./engines/interactions/abilityModels";
import { sortChamps, type ChampSortKey } from "./utils/championListSort";
import { buildUnavailableEvaluation, buildUserDecisionLog } from "./utils/scenarioHelpers";
import AppTopBar from "./components/AppTopBar";
import AppBanners from "./components/AppBanners";
import { getActivePatchVersionSync } from "./services/lolService";
import DecisionCenter from "./components/DecisionCenter";
import InteractionsPanel from "./components/InteractionsPanel";
import {
  buildCompetitiveState,
  getSideRoleConstraintMap,
  ResolvedRoleConstraint,
} from "./engines/decision";
import {
  computePickEvolutionDelta,
  computeTeamStrategicState,
  extractSideParticipants,
} from "./engines/strategicStateEngine";
import { calculateLaneValue } from "./utils/laneValueEngine";
import { calculateDeterministicBlindPickLaneValue } from "./utils/draftEvidenceBuilder";
import { getChampionCapabilities } from "./utils/championCapabilities";

const CodexModal = lazy(() => import("./components/CodexModal"));
const PracticeChallengeModal = lazy(() => import("./components/PracticeChallengeModal"));
const DraftLearningSummaryModal = lazy(() => import("./components/DraftLearningSummaryModal"));
const TacticalProgressModal = lazy(() =>
  import("./components/TacticalProgressModal").then((m) => ({ default: m.TacticalProgressModal }))
);
const MechanicalLabModal = lazy(() => import("./components/MechanicalLabModal"));
const CounterpickLabModal = lazy(() => import("./components/CounterpickLabModal"));
const LadderMatchupsModal = lazy(() => import("./components/LadderMatchupsModal"));
const CompositionBuilderLabModal = lazy(() => import("./components/CompositionBuilderLabModal"));
const DraftReplayModal = lazy(() => import("./components/DraftReplayModal"));
const ImportMatchModal = lazy(() => import("./components/ImportMatchModal"));
const DataPage = lazy(() => import("./components/DataPage"));
const ProfileView = lazy(() => import("./profile/ProfileView"));
import { useSharedTeamSync, usePendingTeamInvites } from "./teamPrep/useSharedTeamSync";
const TeamPrepWorkspace = lazy(() => import("./components/teamPrep/TeamPrepWorkspace"));
import SandboxPrepStrip from "./components/teamPrep/SandboxPrepStrip";
import type { AccountModalInitialTab } from "./components/auth/AccountModal";
import AuthModalsHost from "./components/auth/AuthModalsHost";
import { loadSavedComps, persistSavedComps } from "./utils/savedCompsStorage";
import {
  CloudWorkspaceBundle,
  fetchCloudWorkspace,
  fetchCurrentSession,
  saveCloudUserAuxState,
  saveCloudWorkspace,
  updateUserProfile,
  verifyEmailWithToken,
  workspaceHasLocalData,
} from "./services/authClient";
import { fetchIntegrationCapabilities } from "./services/riotClient";
import {
  AppSection,
  AuthUser,
  IntegrationCapabilities,
  SeriesPrep,
  TeamPrepWorkspaceState,
} from "./teamPrep/types";
import {
  createId,
  getIntegrationCapabilities,
  saveTeamPrepWorkspace,
  loadTeamPrepWorkspaceWithStatus,
  describeSaveFailure,
} from "./teamPrep/storage";
import {
  buildSandboxDecisionContext,
  buildSandboxTeamPrepContext,
  getFearlessLockedChampions,
  seriesGameToDraftState,
  syncDraftSnapshotToWorkspace,
  upsertSandboxDraftToHistory,
} from "./teamPrep/sandboxBridge";

import {
  getChampRoles,
  getChampionRoleProfile,
  isChampionFlex,
  resolveTeamRoleAssignments,
} from "./utils/championRoles";
import {
  appendTimelineEvent,
  computeSlotRoleConfidence,
  syncTimelineFinalRoles,
} from "./utils/draftTimeline";
import { ensureScenarioConsistency } from "./utils/scenarioValidationEngine";

export { getChampRoles };

const LobbyOptionsPanel = lazy(() =>
  import("./components/draft/LobbyOptionsPanel").then((m) => ({ default: m.LobbyOptionsPanel }))
);
import { BlueTeamAside } from "./components/draft/BlueTeamAside";
import { RedTeamAside } from "./components/draft/RedTeamAside";
import { DraftBoardMain } from "./components/draft/DraftBoardMain";
const ScenarioCompleteSummary = lazy(() =>
  import("./components/draft/ScenarioCompleteSummary").then((m) => ({ default: m.ScenarioCompleteSummary }))
);
import { ChampionGridResults } from "./components/draft/ChampionGridResults";
import { ChampionPreviewBar } from "./components/draft/ChampionPreviewBar";
const ScenarioEvaluationPanel = lazy(() =>
  import("./components/draft/ScenarioEvaluationPanel").then((m) => ({ default: m.ScenarioEvaluationPanel }))
);
const CompositionAnalysisPanel = lazy(() =>
  import("./components/draft/CompositionAnalysisPanel").then((m) => ({ default: m.CompositionAnalysisPanel }))
);
import SectionErrorBoundary from "./components/SectionErrorBoundary";
const SettingsModal = lazy(() =>
  import("./components/SettingsModal").then((m) => ({ default: m.SettingsModal }))
);
const ClientDiagnosticsModal = lazy(() => import("./components/ClientDiagnosticsModal"));
import { PWAUpdateBanner } from "./components/PWAUpdateBanner";
import { usePWA } from "./pwa/usePWA";
import { useTranslation } from "./i18n";

const ROLES: Role[] = ["TOP", "JUNGLE", "MID", "ADC", "SUPPORT"];

export default function App() {
  const { t } = useTranslation();
  const pwa = usePWA();
  const [showDiagnostics, setShowDiagnostics] = useState(false);
  const [champions, setChampions] = useState<Champion[]>([]);
  const [loading, setLoading] = useState(true);
  const [initError, setInitError] = useState<string | null>(null);
  const [masteryAware, setMasteryAware] = useState<boolean>(() => {
    try {
      return localStorage.getItem("draftmaster.masteryAware") === "1";
    } catch {
      return false;
    }
  });
  const toggleMasteryAware = (v: boolean) => {
    setMasteryAware(v);
    try {
      localStorage.setItem("draftmaster.masteryAware", v ? "1" : "0");
    } catch {
      /* preferencia no persistida: solo afecta esta sesión */
    }
  };
  const [scenario, setScenario] = useState<DraftScenario | null>(null);
  const [draft, _rawSetDraft] = useState<DraftState | null>(null);
  const [draftHistory, setDraftHistory] = useState<DraftState[]>([]);
  const [selectedCodexChamp, setSelectedCodexChamp] = useState<Champion | null>(null);

  const setDraft = React.useCallback((updater: React.SetStateAction<DraftState | null>) => {
    _rawSetDraft((prev) => {
      const next =
        typeof updater === "function"
          ? (updater as (prevState: DraftState | null) => DraftState | null)(prev)
          : updater;
      if (prev && next && prev !== next) {
        setDraftHistory((h) => {
          const last = h[h.length - 1];
          if (last && JSON.stringify(last) === JSON.stringify(prev)) {
            return h;
          }
          return [...h, prev].slice(-50);
        });
      }
      return next;
    });
  }, []);

  const handleUndo = React.useCallback(() => {
    if (draftHistory.length === 0) return;
    setDraftHistory((h) => {
      const rest = h.slice(0, -1);
      const lastState = h[h.length - 1];
      _rawSetDraft(lastState || null);
      return rest;
    });
    setEvaluation(null);
    setPreviewChamp(null);
    setSelectedChamp(null);
  }, [draftHistory]);

  // Atajo Ctrl/Cmd+Z para deshacer (fuera de campos de texto).
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (!(e.ctrlKey || e.metaKey) || e.shiftKey || e.key.toLowerCase() !== 'z') return;
      const el = e.target as HTMLElement | null;
      if (el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.isContentEditable)) return;
      e.preventDefault();
      handleUndo();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [handleUndo]);

  const draftRef = React.useRef<DraftState | null>(null);
  draftRef.current = draft;
  const [previewChamp, setPreviewChamp] = useState<Champion | null>(null);
  const [pendingRoleSwap, setPendingRoleSwap] = useState<{
    champId: string;
    role: Role;
    displacedRole: Role;
  } | null>(null);
  const [selectedChamp, setSelectedChamp] = useState<Champion | null>(null);
  const [evaluation, setEvaluation] = useState<DraftEvaluation | null>(null);
  const [evaluating, setEvaluating] = useState(false);
  const [searchTerm, setSearchTerm] = useState("");
  const [gridSort, setGridSort] = useState<ChampSortKey>("ALPHA");
  const [gridSortDesc, setGridSortDesc] = useState(true);
  const [activeTab, setActiveTab] = useState<
    "all" | "tank" | "mage" | "assassin" | "marksman" | "support" | "fighter"
  >("all");
  const [activeRoleFilter, setActiveRoleFilter] = useState<Role | "all">("all");
  const [lastPhaseType, setLastPhaseType] = useState<TurnType | null>(null);
  const [showPhaseBanner, setShowPhaseBanner] = useState(false);
  const [isAiThinking, setIsAiThinking] = useState(false);
  const [isDataRestricted, setIsDataRestricted] = useState(false);
  const [activeSlot, setActiveSlot] = useState<ActiveSlot | null>({
    type: "PICK",
    role: "TOP",
    side: "BLUE",
  });
  const [lastPickEvolution, setLastPickEvolution] = useState<LivePickEvolutionRecord | null>(null);
  const prevEvolutionDraftRef = useRef<DraftState | null>(null);
  const [isSyncing, setIsSyncing] = useState(false);
  const [compositionAnalysis, setCompositionAnalysis] =
    useState<CompositionAnalysis | null>(null);
  const [isAnalyzingComp, setIsAnalyzingComp] = useState(false);
  const [showCompPanel, setShowCompPanel] = useState(false);
  const [isFinalAnalysis, setIsFinalAnalysis] = useState(false);
  const [showPractice, setShowPractice] = useState(false);
  const [shareNote, setShareNote] = useState<string | null>(null);

  // Debate State
  const [debateText, setDebateText] = useState("");
  const [isDebating, setIsDebating] = useState(false);
  const [debateResponse, setDebateResponse] = useState<DebateResponse | null>(
    null,
  );

  const [showConfig, setShowConfig] = useState(false);
  const [comfortSearchTerm, setComfortSearchTerm] = useState("");
  const [autoBanSearchTerm, setAutoBanSearchTerm] = useState("");
  const [isBuilderMode, setIsBuilderMode] = useState(true);
  const [isCompetitiveMode, setIsCompetitiveMode] = useState(false);
  const [showSynergyOverlay, setShowSynergyOverlay] = useState(false);

  // Navigation & Team Prep Workspace (Sandbox is primary, menu is discrete & initially hidden)
  const [builderGuideHidden, setBuilderGuideHidden] = useState<boolean>(() => { try { return localStorage.getItem("dm_builder_guide_hidden") === "1"; } catch { return false; } });
  const [profileRequest, setProfileRequest] = useState<ViewProfileRequest | null>(null);
  const [activeSection, setActiveSection] = useState<AppSection>(() => (typeof window !== "undefined" && !window.location.search && !window.location.hash ? "PROFILE" : "SANDBOX"));
  const [initialTeamPrepLoad] = useState(() => loadTeamPrepWorkspaceWithStatus());
  const [teamPrepWorkspace, setTeamPrepWorkspace] = useState<TeamPrepWorkspaceState>(
    () => initialTeamPrepLoad.workspace,
  );
  const [loadNotice, setLoadNotice] = useState<string | null>(() =>
    initialTeamPrepLoad.status === "RECOVERED_CORRUPT"
      ? t("app.corruptRecovered")
      : null,
  );
  const [saveFailure, setSaveFailure] = useState<string | null>(() =>
    initialTeamPrepLoad.status === "STORAGE_UNAVAILABLE" ? describeSaveFailure("NO_STORAGE") : null,
  );
  const [justSavedHistoryMsg, setJustSavedHistoryMsg] = useState<string | null>(null);
  const [sandboxSessionId, setSandboxSessionId] = useState<string>(() => createId("sbx_sess"));
  const activeSeriesGameKeyRef = useRef<string | null>(null);

  useEffect(() => {
    const res = saveTeamPrepWorkspace(teamPrepWorkspace);
    setSaveFailure("reason" in res ? describeSaveFailure(res.reason) : null);
  }, [teamPrepWorkspace]);

  const sandboxPrepContext = useMemo(
    () => buildSandboxTeamPrepContext(teamPrepWorkspace, draft),
    [teamPrepWorkspace, draft],
  );

  useEffect(() => {
    const nextLocked = sandboxPrepContext.fearlessLocked.map((f) => f.championId);
    _rawSetDraft((prev) => {
      if (!prev) return prev;
      const prevKey = [...(prev.fearlessLockedIds || [])].sort().join(",");
      const nextKey = [...nextLocked].sort().join(",");
      if (prevKey === nextKey) return prev;
      return {
        ...prev,
        fearlessLockedIds: nextLocked.length ? nextLocked : undefined,
      };
    });
  }, [sandboxPrepContext.fearlessLocked]);

  useEffect(() => {
    if (!draft || !teamPrepWorkspace.activeSeriesId) return;
    const key = `${teamPrepWorkspace.activeSeriesId}:${teamPrepWorkspace.activeGameNumber}`;
    if (activeSeriesGameKeyRef.current !== key) return;
    setTeamPrepWorkspace((prev) => syncDraftSnapshotToWorkspace(prev, draft));
  }, [draft, teamPrepWorkspace.activeSeriesId, teamPrepWorkspace.activeGameNumber]);

  // Post-Draft Learning Summary States
  const [learningSummary, setLearningSummary] = useState<DraftLearningSummary | null>(null);
  const [isGeneratingSummary, setIsGeneratingSummary] = useState(false);
  const [showLearningModal, setShowLearningModal] = useState(false);
  const [userDecisionLogs, setUserDecisionLogs] = useState<DraftDecisionHistoryItem[]>([]);
  const userDecisionLogsRef = useRef<DraftDecisionHistoryItem[]>(userDecisionLogs);
  userDecisionLogsRef.current = userDecisionLogs;

  // Longitudinal Tactical Decision History (Persisted across sessions via localStorage)
  const [tacticalHistory, setTacticalHistory] = useState<TacticalDecisionRecord[]>(() => loadTacticalHistory());
  const [showTacticalProgressModal, setShowTacticalProgressModal] = useState(false);
  const [showMechanicalLab, setShowMechanicalLab] = useState(false);
  const [showCounterpickLab, setShowCounterpickLab] = useState(false);
  const [showCompBuilderLab, setShowCompBuilderLab] = useState(false);
  const [showDraftReplay, setShowDraftReplay] = useState(false);
  const [showImportMatch, setShowImportMatch] = useState(false);
  const [offlineMode, setOfflineMode] = useState<boolean>(() => isAutonomousOfflineMode());
  const [userSettings, setUserSettings] = useState<UserSettings>({
    preferredRoles: [],
    comfortChampions: [],
    autoBanChampions: [],
  });

  const decisionTeamPrepContext = useMemo(
    () =>
      buildSandboxDecisionContext(teamPrepWorkspace, draft, undefined, {
        masteryAware: isCompetitiveMode || masteryAware,
        userSettingsFallback: !isBuilderMode ? userSettings : undefined,
      }),
    [teamPrepWorkspace, draft, masteryAware, isCompetitiveMode, isBuilderMode, userSettings],
  );

  const enemyConstraintMap = useMemo(() => {
    if (!draft || isBuilderMode) return new Map<string, ResolvedRoleConstraint>();
    const enemySlots = draft.playerSide === "BLUE" ? draft.redPicks : draft.bluePicks;
    return getSideRoleConstraintMap(enemySlots);
  }, [draft, isBuilderMode]);
  const [capabilities, setCapabilities] = useState<IntegrationCapabilities>(() =>
    getIntegrationCapabilities(),
  );
  const [authUser, setAuthUser] = useState<AuthUser | null>(null);
  const sharedSync = useSharedTeamSync(teamPrepWorkspace, setTeamPrepWorkspace, !!authUser);
  const pendingTeamInvites = usePendingTeamInvites(!!authUser);
  const [cloudRevision, setCloudRevision] = useState<number | null>(null);
  const [cloudUpdatedAt, setCloudUpdatedAt] = useState<string | null>(null);
  const [savedCompositions, setSavedCompositions] = useState<SavedComposition[]>(() =>
    loadSavedComps(),
  );
  const [showAccountModal, setShowAccountModal] = useState(false);
  const [accountModalTab, setAccountModalTab] = useState<AccountModalInitialTab>("LOGIN");
  const [initialResetToken, setInitialResetToken] = useState<string | null>(null);
  const [migrationState, setMigrationState] = useState<{
    isOpen: boolean;
    cloudBundle: CloudWorkspaceBundle;
  } | null>(null);
  const [authBanner, setAuthBanner] = useState<string | null>(null);

  const recordedScenarioTurnsRef = useRef<Set<string>>(new Set());
  const isEvaluatingRef = useRef(false);
  const [goalValidationError, setGoalValidationError] = useState<string | null>(null);

  const {
    applyCloudBundle,
    hydrateCloudAfterLogin,
    cloudSyncError,
    clearCloudSyncError,
    retryCloudSync,
    lastSyncedWorkspaceJsonRef,
    lastSyncedAuxJsonRef,
    lastSyncedSettingsJsonRef,
  } = useCloudSync({
    authUser, setAuthUser, capabilities, setCapabilities, cloudRevision, setCloudRevision, setCloudUpdatedAt,
    migrationState, setMigrationState, setAuthBanner, setInitialResetToken, setAccountModalTab, setShowAccountModal,
    teamPrepWorkspace, setTeamPrepWorkspace, tacticalHistory, setTacticalHistory, savedCompositions, setSavedCompositions,
    offlineMode, setOfflineMode, userSettings, setUserSettings,
  });

  function toggleOfflineMode() {
    const next = !offlineMode;
    setOfflineMode(next);
    setAutonomousOfflineMode(next);
  }

  function handleClearTacticalHistory() {
    clearTacticalHistory();
    setTacticalHistory([]);
    recordedScenarioTurnsRef.current.clear();
  }

  // Synergy overlay memo computation
  const { teammateIds, gridChampSynergies, getBanRelations } = useDraftRelations(draft, champions, showSynergyOverlay);

  // Lobby Staging States (direct entry into Sandbox by default)
  const [showLobby, setShowLobby] = useState(false);
  /** Cierra cualquier pantalla/ventana abierta (ajustes, cuenta, laboratorios…) antes de navegar. */
  const closeOverlays = () => {
    setShowConfig(false); setShowAccountModal(false); setShowMechanicalLab(false); setShowCounterpickLab(false);
    setShowCompBuilderLab(false); setShowDraftReplay(false); setShowImportMatch(false); setShowTacticalProgressModal(false);
    setShowDiagnostics(false); setShowLearningModal(false); setShowPractice(false); setSelectedCodexChamp(null);
  };
  useEffect(() => {
    const onView = (e: Event) => {
      const d = (e as CustomEvent<ViewProfileRequest>).detail;
      if (!d || (!d.puuid && !d.gameName)) return;
      closeOverlays();
      setProfileRequest({ ...d });
      setActiveSection("PROFILE");
    };
    window.addEventListener(VIEW_PROFILE_EVENT, onView);
    return () => window.removeEventListener(VIEW_PROFILE_EVENT, onView);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const [selectedFormat, setSelectedFormat] = useState<
    "TOURNAMENT" | "SCENARIO"
  >("TOURNAMENT");
  const [selectedSide, setSelectedSide] = useState<Side | "RANDOM">("BLUE");
  const [selectedScenarioType, setSelectedScenarioType] = useState<
    "RANDOM" | "PICK" | "BAN"
  >("RANDOM");
  const [isScenarioComplete, setIsScenarioComplete] = useState(false);
  const [isScenarioContinued, setIsScenarioContinued] = useState(false);
  const [scenarioEvaluationRecord, setScenarioEvaluationRecord] = useState<{
    evaluation: DraftEvaluation;
    champ: Champion;
    role?: Role;
    type: TurnType;
    side: Side;
  } | null>(null);

  function handleClearComposition() {
    setDraftHistory([]);
    setDraft({
      bluePicks: ROLES.map((role) => ({
        championId: null,
        role,
        isAssigned: false,
      })),
      redPicks: ROLES.map((role) => ({
        championId: null,
        role,
        isAssigned: false,
      })),
      blueBans: [],
      redBans: [],
      turnIndex: 0,
      playerSide: "BLUE",
    });
    setPreviewChamp(null);
    setEvaluation(null);
    setCompositionAnalysis(null);
    setShowCompPanel(false);
    setActiveSlot(null);
    setIsAiThinking(false);
    setLearningSummary(null);
    setShowLearningModal(false);
    setUserDecisionLogs([]);
  }

  function handleClearSlot(side: "BLUE" | "RED", role: Role) {
    setDraft((prev) => {
      if (!prev) return null;
      const targetSide = side === "BLUE" ? "bluePicks" : "redPicks";
      const newDraft: DraftState = { ...prev };
      newDraft[targetSide] = newDraft[targetSide].map((p) =>
        p.role === role
          ? {
              ...p,
              championId: null,
              isAssigned: false,
              pickNumber: undefined,
              actor: undefined,
              typicalRoles: undefined,
            }
          : p,
      );
      if (isCompetitiveMode) {
        return advanceToNextUncompletedTurn({
          ...newDraft,
          blueBans: (newDraft.blueBans || []).filter(Boolean),
          redBans: (newDraft.redBans || []).filter(Boolean),
          turnIndex: 0,
        });
      }
      return newDraft;
    });
    setPreviewChamp(null);
  }

  function handleClearBan(side: "BLUE" | "RED", index: number) {
    setDraft((prev) => {
      if (!prev) return null;
      const targetSide = side === "BLUE" ? "blueBans" : "redBans";
      const newDraft: DraftState = { ...prev };
      const newBans = [...newDraft[targetSide]];
      if (isCompetitiveMode) {
        const filtered = newBans.filter((_, idx) => idx !== index).filter(Boolean);
        newDraft[targetSide] = filtered;
        return advanceToNextUncompletedTurn({
          ...newDraft,
          blueBans: (newDraft.blueBans || []).filter(Boolean),
          redBans: (newDraft.redBans || []).filter(Boolean),
          turnIndex: 0,
        });
      }
      if (newBans[index]) {
        newBans[index] = "";
        newDraft[targetSide] = newBans;
      }
      return newDraft;
    });
  }

  function selectActiveSlot(
    type: "PICK" | "BAN",
    field: Role | number,
    side: Side,
  ) {
    if (isBuilderMode) {
      setDraft((prev) => (prev ? { ...prev, playerSide: side } : null));
    }
    if (type === "PICK") {
      setActiveSlot({ type: "PICK", role: field as Role, side });
    } else {
      setActiveSlot({ type: "BAN", index: field as number, side });
    }
  }

  function getNextActiveSlotInBuilder(
    currDraft: DraftState,
    currActiveSlot: ActiveSlot,
  ): ActiveSlot | null {
    if (currActiveSlot.type === "PICK") {
      const side = currActiveSlot.side;
      const picks = side === "BLUE" ? currDraft.bluePicks : currDraft.redPicks;
      const nextEmpty = picks.find((p) => !p.championId);
      if (nextEmpty) {
        return { type: "PICK", role: nextEmpty.role as Role, side };
      }

      const otherSide = side === "BLUE" ? "RED" : "BLUE";
      const otherPicks =
        otherSide === "BLUE" ? currDraft.bluePicks : currDraft.redPicks;
      const nextOtherEmpty = otherPicks.find((p) => !p.championId);
      if (nextOtherEmpty) {
        return {
          type: "PICK",
          role: nextOtherEmpty.role as Role,
          side: otherSide,
        };
      }

      const blueBansFilled = (currDraft.blueBans || []).filter(Boolean).length;
      if (blueBansFilled < 5) {
        return { type: "BAN", index: blueBansFilled, side: "BLUE" };
      }
      const redBansFilled = (currDraft.redBans || []).filter(Boolean).length;
      if (redBansFilled < 5) {
        return { type: "BAN", index: redBansFilled, side: "RED" };
      }
    } else {
      const side = currActiveSlot.side;
      const nextBanIdx = currActiveSlot.index + 1;
      if (nextBanIdx < 5) {
        return { type: "BAN", index: nextBanIdx, side };
      }

      const otherSide = side === "BLUE" ? "RED" : "BLUE";
      const otherBansFilled = (
        (otherSide === "BLUE" ? currDraft.blueBans : currDraft.redBans) || []
      ).filter(Boolean).length;
      if (otherBansFilled < 5) {
        return { type: "BAN", index: otherBansFilled, side: otherSide };
      }

      const allPicks = [
        ...currDraft.bluePicks.map((p) => ({ ...p, side: "BLUE" as Side })),
        ...currDraft.redPicks.map((p) => ({ ...p, side: "RED" as Side })),
      ];
      const firstEmptyPick = allPicks.find((p) => !p.championId);
      if (firstEmptyPick) {
        return {
          type: "PICK",
          role: firstEmptyPick.role as Role,
          side: firstEmptyPick.side,
        };
      }
    }
    return null;
  }

  function applyTurnInBuilder(champ: Champion) {
    if (!activeSlot || !draft) return;
    if (sandboxPrepContext.fearlessLockedLowerSet.has(champ.id.toLowerCase())) return;

    const newDraft = { ...draft };
    if (activeSlot.type === "PICK") {
      const side = activeSlot.side === "BLUE" ? "bluePicks" : "redPicks";
      const slotIndex = newDraft[side].findIndex(
        (p) => p.role === activeSlot.role,
      );
      if (slotIndex !== -1) {
        const existingPickNum = newDraft[side][slotIndex].pickNumber;
        const sidePickCount = newDraft[side].filter((p) => Boolean(p.championId)).length;
        newDraft[side] = [...newDraft[side]];
        newDraft[side][slotIndex] = {
          ...newDraft[side][slotIndex],
          championId: champ.id,
          isAssigned: true,
          pickNumber: existingPickNum ?? (sidePickCount + 1),
        };
        assignRoleToNewPick(newDraft[side], slotIndex, champ, activeSlot.role);
        newDraft.timeline = appendTimelineEvent(newDraft.timeline, {
          turnNumber: (newDraft.timeline?.length || 0) + 1,
          actionType: "PICK",
          side: activeSlot.side,
          championId: champ.id,
          provisionalRole: newDraft[side][slotIndex].role,
          finalRole: newDraft[side][slotIndex].role,
          isManualSwap: false,
          confidence: 100,
          actor: "USER",
        });
      }
    } else {
      const side = activeSlot.side === "BLUE" ? "blueBans" : "redBans";
      const newBans = [...(newDraft[side] || [])];
      newBans[activeSlot.index] = champ.id;
      newDraft[side] = newBans;
      newDraft.timeline = appendTimelineEvent(newDraft.timeline, {
        turnNumber: (newDraft.timeline?.length || 0) + 1,
        actionType: "BAN",
        side: activeSlot.side,
        championId: champ.id,
        actor: "USER",
      });
    }

    const nextActiveSlot = getNextActiveSlotInBuilder(newDraft, activeSlot);
    setDraft(newDraft);
    setActiveSlot(nextActiveSlot);
    setPreviewChamp(null);
  }

  function enterCompetitiveMode(sideOverride?: Side) {
    setIsCompetitiveMode(true);
    setIsBuilderMode(false);
    setScenario(null);
    setEvaluation(null);
    setCompositionAnalysis(null);
    setShowCompPanel(false);
    setPreviewChamp(null);
    setPendingRoleSwap(null);
    setSelectedChamp(null);
    setIsAiThinking(false);
    setShowLobby(false);
    setActiveSection("SANDBOX");
    lastSimulatedTurn.current = -1;

    setDraft((prev) => buildCompetitiveDraft(prev, sideOverride));
  }

  async function toggleBuilderMode() {
    const nextMode = !isBuilderMode;
    setIsCompetitiveMode(false);
    setPendingRoleSwap(null);
    setIsBuilderMode(nextMode);

    if (nextMode) {
      // Toggle to Sandbox (Builder Mode)
      setDraft((prev) => {
        if (!prev) {
          return {
            bluePicks: ROLES.map((role) => ({
              championId: null,
              role,
              isAssigned: false,
            })),
            redPicks: ROLES.map((role) => ({
              championId: null,
              role,
              isAssigned: false,
            })),
            blueBans: ROLES.map(() => ""),
            redBans: ROLES.map(() => ""),
            turnIndex: 0,
            playerSide: "BLUE",
          };
        }

        // Convert current picks and bans into builder-friendly 5-slot bans
        const paddedBlueBans = [...prev.blueBans];
        while (paddedBlueBans.length < 5) paddedBlueBans.push("");

        const paddedRedBans = [...prev.redBans];
        while (paddedRedBans.length < 5) paddedRedBans.push("");

        return {
          ...prev,
          blueBans: paddedBlueBans,
          redBans: paddedRedBans,
        };
      });

      // Focus on first empty slot in Sandbox safely
      setTimeout(() => {
        const currentDraft = draftRef.current || draft;
        if (currentDraft) {
          const firstEmpty = currentDraft.bluePicks.find((p) => !p.championId);
          if (firstEmpty) {
            setActiveSlot({
              type: "PICK",
              role: firstEmpty.role as Role,
              side: "BLUE",
            });
          } else {
            setActiveSlot({ type: "BAN", index: 0, side: "BLUE" });
          }
        }
      }, 50);

      setEvaluation(null);
    } else {
      // Toggle back to Guided Draft (Tournament / Challenge Mode)
      setDraft((prev) => {
        if (!prev) return null;

        // Clean out empty string padded bans in sandbox mode
        const cleanedBlueBans = prev.blueBans.filter(Boolean);
        const cleanedRedBans = prev.redBans.filter(Boolean);

        const baseDraft = {
          ...prev,
          blueBans: cleanedBlueBans,
          redBans: cleanedRedBans,
        };

        // Recalibrate turnIndex using order-independent completed turn checking
        const nextState = advanceToNextUncompletedTurn(baseDraft);
        return nextState;
      });

      setEvaluation(null);
    }
  }

  function handleAutoFillRandom() {
    if (!draft || !champions || champions.length === 0) return;

    const nextDraft = autoFillRandomDraft(draft, champions, {
      fearlessLockedIds: sandboxPrepContext.fearlessLocked.map((f) => f.championId).filter(Boolean) as string[],
      fearlessLockedLower: sandboxPrepContext.fearlessLockedLowerSet,
      getRoles: getChampRoles,
    });
    const calibratedDraft = advanceToNextUncompletedTurn(nextDraft);
    setDraft(calibratedDraft);
    setPreviewChamp(null);
    setSelectedChamp(null);
    setEvaluation(null);
    setCompositionAnalysis(null);
    setActiveSlot(null);
  }

  // Sync active slot and auto-fetch recommendations when player turn changes
  useEffect(() => {
    if (!draft || isAiThinking || evaluation || evaluating) return;

    const currentTurn =
      draft.turnIndex < DRAFT_ORDER.length
        ? DRAFT_ORDER[draft.turnIndex]
        : null;
    if (!currentTurn) return;

    if (!isBuilderMode) {
      if (isCompetitiveMode) {
        if (currentTurn.type === "PICK") {
          const sideKey = currentTurn.side === "BLUE" ? "bluePicks" : "redPicks";
          const firstEmpty = draft[sideKey].find((p) => !p.championId);
          setActiveSlot((prev) => {
            if (
              currentTurn.side === draft.playerSide &&
              prev?.type === "PICK" &&
              prev.side === currentTurn.side &&
              draft[sideKey].some((p) => p.role === prev.role && !p.championId)
            ) {
              return prev;
            }
            return {
              type: "PICK",
              role: (firstEmpty?.role as Role) || "MID",
              side: currentTurn.side,
            };
          });
        } else {
          const sideKey = currentTurn.side === "BLUE" ? "blueBans" : "redBans";
          setActiveSlot({
            type: "BAN",
            index: draft[sideKey].length,
            side: currentTurn.side,
          });
        }
      } else if (currentTurn.side === draft.playerSide) {
        if (currentTurn.type === "PICK") {
          const side = draft.playerSide === "BLUE" ? "bluePicks" : "redPicks";
          const firstEmpty = draft[side].find((p) => !p.championId);
          setActiveSlot({
            type: "PICK",
            role: (firstEmpty?.role as Role) || "MID",
            side: draft.playerSide,
          });
        } else {
          const side = draft.playerSide === "BLUE" ? "blueBans" : "redBans";
          setActiveSlot({
            type: "BAN",
            index: draft[side].length,
            side: draft.playerSide,
          });
        }
      } else {
        setActiveSlot(null);
      }
    }
  }, [
    draft?.turnIndex,
    isBuilderMode,
    isCompetitiveMode,
    draft?.playerSide,
    evaluating,
    evaluation,
    isAiThinking,
  ]);



  const loadInitialRoster = React.useCallback(async () => {
    try {
      setLoading(true);
      setInitError(null);
      setIsSyncing(true);
      await getLatestVersion();
      const champs = await getAllChampions();
      setChampions(champs);
      setIsDataRestricted(isRestrictedMode());

      if (!champs.length) {
        setInitError(t("app.catalogLoadFailed"));
      } else {
        setDraft((prev) =>
          prev || {
            bluePicks: ROLES.map((role) => ({
              championId: null,
              role,
              isAssigned: false,
            })),
            redPicks: ROLES.map((role) => ({
              championId: null,
              role,
              isAssigned: false,
            })),
            blueBans: ROLES.map(() => ""),
            redBans: ROLES.map(() => ""),
            turnIndex: 0,
            playerSide: "BLUE",
          },
        );
      }
    } catch (error) {
      console.warn(
        "Network environment limited, operating in restricted data mode:",
        error,
      );
      setChampions([]);
      setInitError(t("app.catalogInitFailed"));
    } finally {
      setLoading(false);
      setIsSyncing(false);
    }
  }, []);

  useEffect(() => {
    void loadInitialRoster();
  }, [loadInitialRoster]);

  // Champion grid mounts portraits directly from Data Dragon CDN (no duplicate prefetch loop).

  useEffect(() => {
    if (!draft) return;
    const currentTurn = DRAFT_ORDER[draft.turnIndex];
    if (currentTurn && currentTurn.type !== lastPhaseType) {
      setLastPhaseType(currentTurn.type);
      setShowPhaseBanner(true);
    }
  }, [draft?.turnIndex, lastPhaseType]);

  useEffect(() => {
    if (showPhaseBanner) {
      const timer = setTimeout(() => {
        setShowPhaseBanner(false);
      }, 2000);
      return () => clearTimeout(timer);
    }
  }, [showPhaseBanner]);

  async function startNewDraft(
    champs: Champion[],
    forceFormat?: "TOURNAMENT" | "SCENARIO" | "BUILDER" | "COMPETITIVE",
    forceSide?: Side | "RANDOM",
  ) {
    setLoading(true);
    setEvaluation(null);
    setCompositionAnalysis(null);
    setShowCompPanel(false);
    setSelectedChamp(null);
    setPreviewChamp(null);
    setDebateResponse(null);
    setDebateText("");
    setIsFinalAnalysis(false);
    setActiveSlot(null);
    setDraftHistory([]);
    setLastPickEvolution(null);
    prevEvolutionDraftRef.current = null;
    setLearningSummary(null);
    setShowLearningModal(false);
    lastSimulatedTurn.current = -1;
    setSandboxSessionId(createId("sbx_sess"));
    activeSeriesGameKeyRef.current = null;

    const format = forceFormat || selectedFormat;
    const sidePref = forceSide || selectedSide;

    // Do not clear decision history when starting or resetting a Tactical Scenario Challenge
    if (format !== "SCENARIO") {
      setUserDecisionLogs([]);
    }

    if (format === "BUILDER") {
      const fearlessIds = sandboxPrepContext.fearlessLocked.map((f) => f.championId);
      setIsCompetitiveMode(false);
      setIsBuilderMode(true);
      setDraft({
        bluePicks: ROLES.map((role) => ({
          championId: null,
          role,
          isAssigned: false,
        })),
        redPicks: ROLES.map((role) => ({
          championId: null,
          role,
          isAssigned: false,
        })),
        blueBans: ROLES.map(() => ""),
        redBans: ROLES.map(() => ""),
        turnIndex: 0,
        playerSide: "BLUE",
        ...(fearlessIds.length ? { fearlessLockedIds: fearlessIds } : {}),
      });
      setScenario(null);
      setEvaluation(null);
      setCompositionAnalysis(null);
      setShowCompPanel(false);
      setActiveSlot({ type: "PICK", role: "TOP", side: "BLUE" });
      setIsAiThinking(false);
      setShowLobby(false);
      setActiveSection("SANDBOX");
      setLoading(false);
      return;
    }

    if (format === "COMPETITIVE") {
      const fearlessIds = sandboxPrepContext.fearlessLocked.map((f) => f.championId);
      const compSide: Side =
        sidePref === "RANDOM" ? (Math.random() > 0.5 ? "BLUE" : "RED") : sidePref;
      setIsBuilderMode(false);
      setIsCompetitiveMode(true);
      setScenario(null);
      setIsScenarioComplete(false);
      setIsScenarioContinued(false);
      setScenarioEvaluationRecord(null);
      setIsAiThinking(false);
      setDraft({
        bluePicks: ROLES.map((role) => ({
          championId: null,
          role,
          isAssigned: false,
        })),
        redPicks: ROLES.map((role) => ({
          championId: null,
          role,
          isAssigned: false,
        })),
        blueBans: [],
        redBans: [],
        turnIndex: 0,
        playerSide: compSide,
        ...(fearlessIds.length ? { fearlessLockedIds: fearlessIds } : {}),
      });
      setActiveSlot({ type: "BAN", index: 0, side: "BLUE" });
      setShowLobby(false);
      setActiveSection("SANDBOX");
      setLoading(false);
      return;
    }

    setIsCompetitiveMode(false);
    setIsBuilderMode(false);
    setIsScenarioComplete(false);
    setIsScenarioContinued(false);
    setScenarioEvaluationRecord(null);

    let finalPlayerSide: Side = "BLUE";
    if (sidePref === "RANDOM") {
      finalPlayerSide = Math.random() > 0.5 ? "BLUE" : "RED";
    } else {
      finalPlayerSide = sidePref;
    }

    let newScenario = null;
    if (format === "SCENARIO") {
      newScenario = await generateScenario(
        champs,
        sidePref,
        selectedScenarioType === "RANDOM" ? undefined : selectedScenarioType
      );
      if (newScenario) {
        newScenario = ensureScenarioConsistency(newScenario, champs);
      }
      setScenario(newScenario);
      if (newScenario?.initialState?.currentTurn) {
        finalPlayerSide = newScenario.initialState.currentTurn;
      }
    } else {
      setScenario(null);
    }

    const fearlessIds = sandboxPrepContext.fearlessLocked.map((f) => f.championId);
    let initialState = {
      bluePicks: ROLES.map((role) => ({
        championId: null,
        role,
        isAssigned: false,
      })),
      redPicks: ROLES.map((role) => ({
        championId: null,
        role,
        isAssigned: false,
      })),
      blueBans: [] as string[],
      redBans: [] as string[],
      turnIndex: 0,
      banAttributions: {} as Record<string, DecisionActor>,
      ...(fearlessIds.length ? { fearlessLockedIds: fearlessIds } : {}),
    };

    if (format === "SCENARIO" && newScenario?.initialState) {
      const is = newScenario.initialState;
      initialState.blueBans = is.blueBans || [];
      initialState.redBans = is.redBans || [];
      is.blueBans?.forEach((b: string) => { initialState.banAttributions[b] = 'PRE_REVEALED'; });
      is.redBans?.forEach((b: string) => { initialState.banAttributions[b] = 'PRE_REVEALED'; });

      const mapPicks = (picks: { championId: string; role: Role }[], sidePicks: DraftSlot[], hideRolesForThisSide: boolean) => {
        const ROLE_MAP: Record<string, Role> = {
          BOT: "ADC",
          BOTTOM: "ADC",
          SUPP: "SUPPORT",
          JNG: "JUNGLE",
          JUNGLER: "JUNGLE",
        };

        picks?.forEach((p, pickOrderIdx: number) => {
          let roleStr = p.role?.toUpperCase();
          if (ROLE_MAP[roleStr]) roleStr = ROLE_MAP[roleStr];

          const targetRole = ROLES.find((r) => r === roleStr);

          const champion = p.championId
            ? champs.find(
                (c) =>
                  c.id.toLowerCase() === p.championId.toLowerCase() ||
                  c.name.toLowerCase() === p.championId.toLowerCase(),
              )
            : null;

          const finalChampId = champion ? champion.id : p.championId;

          if (targetRole) {
            const slot = sidePicks.find((s) => s.role === targetRole);
            if (slot) {
              slot.championId = finalChampId;
              slot.isAssigned = !hideRolesForThisSide;
              if (hideRolesForThisSide && finalChampId) {
                slot.typicalRoles = getChampionRoleProfile(finalChampId, champion?.tags).plausibleRoles;
              }
              slot.pickNumber = pickOrderIdx + 1;
              slot.actor = 'PRE_REVEALED';
            }
          } else {
            const slot = sidePicks.find((s) => !s.championId);
            if (slot) {
              slot.championId = finalChampId;
              slot.isAssigned = !hideRolesForThisSide;
              if (hideRolesForThisSide && finalChampId) {
                slot.typicalRoles = getChampionRoleProfile(finalChampId, champion?.tags).plausibleRoles;
              }
              slot.pickNumber = pickOrderIdx + 1;
              slot.actor = 'PRE_REVEALED';
            }
          }
        });
      };

      // En draft en vivo (no Builder), las asignaciones del rival permanecen ocultas como "Pick N" hasta completar el draft.
      const hideEnemy = true;
      mapPicks(is.bluePicks, initialState.bluePicks, hideEnemy && finalPlayerSide !== 'BLUE');
      mapPicks(is.redPicks, initialState.redPicks, hideEnemy && finalPlayerSide !== 'RED');

      // Calibrate turnIndex using our exact, order-independent completed turn checkers
      const tempState = { ...initialState, playerSide: finalPlayerSide };
      const calibratedState = advanceToNextUncompletedTurn(tempState);
      initialState.turnIndex = calibratedState.turnIndex;

      if (newScenario?.targetRole) {
        setActiveSlot({
          type: "PICK",
          role: newScenario.targetRole,
          side: finalPlayerSide,
        });
      }
    }

    setDraft({
      ...initialState,
      playerSide: finalPlayerSide,
    });
    setLoading(false);
    setShowLobby(false);
    setActiveSection("SANDBOX");
  }

  function handleImportRealMatch(imported: ImportedMatchDraft) {
    setUserDecisionLogs([]);
    setIsCompetitiveMode(false);
    setIsBuilderMode(true);
    setScenario(null);
    setEvaluation(null);
    setCompositionAnalysis(null);
    setShowCompPanel(false);
    setIsAiThinking(false);
    setDraft(matchDraftToDraftState(imported));
    setActiveSlot({ type: "PICK", role: "TOP", side: "BLUE" });
    setShowLobby(false);
    setActiveSection("SANDBOX");
    setLoading(false);
  }

  function handleLaunchSeriesGameInSandbox(series: SeriesPrep, gameNumber: number) {
    const game =
      series.games.find((g) => g.gameNumber === gameNumber) || series.games[0];
    if (!game) return;
    const fearlessIds = getFearlessLockedChampions(
      series,
      game.gameNumber,
      teamPrepWorkspace.matches,
    ).map((f) => f.championId);
    activeSeriesGameKeyRef.current = `${series.id}:${game.gameNumber}`;
    setSandboxSessionId(createId("sbx_sess"));
    setTeamPrepWorkspace((prev) => ({
      ...prev,
      activeSeriesId: series.id,
      activeGameNumber: game.gameNumber,
      activeOwnTeamId: series.ownTeamId || prev.activeOwnTeamId,
      activeRivalTeamId: series.rivalTeamId || prev.activeRivalTeamId,
    }));
    const nextDraft = seriesGameToDraftState(game, fearlessIds);
    setIsCompetitiveMode(false);
    setIsBuilderMode(true);
    setScenario(null);
    setEvaluation(null);
    setCompositionAnalysis(null);
    setShowCompPanel(false);
    setDraftHistory([]);
    _rawSetDraft(nextDraft);
    const firstEmpty =
      (game.ourSide === "BLUE" ? nextDraft.bluePicks : nextDraft.redPicks).find(
        (p) => !p.championId,
      ) || null;
    setActiveSlot({
      type: "PICK",
      role: (firstEmpty?.role as Role) || "TOP",
      side: game.ourSide,
    });
    setShowLobby(false);
    setActiveSection("SANDBOX");
  }

  function handleDetachSeriesFromSandbox() {
    activeSeriesGameKeyRef.current = null;
    setTeamPrepWorkspace((prev) => ({
      ...prev,
      activeSeriesId: null,
      activeGameNumber: 1,
    }));
    _rawSetDraft((prev) =>
      prev ? { ...prev, fearlessLockedIds: undefined } : prev,
    );
  }

  function handleSaveCurrentDraftToHistory() {
    if (!draft) return;
    const res = upsertSandboxDraftToHistory(teamPrepWorkspace, draft, {
      sandboxSessionId,
      tag: "Scrim",
    });
    const wasUpdated = res.updatedExisting;
    setTeamPrepWorkspace(res.workspace);
    setJustSavedHistoryMsg(
      wasUpdated ? "Draft actualizado en Historial" : "Draft guardado en Historial",
    );
    setTimeout(() => setJustSavedHistoryMsg(null), 2500);
  }

  // Effect to auto-select the first empty role when it's the player's turn to pick
  // Redundant - removed in favor of unified auto-selection logic

  // Effect to handle AI turns
  useEffect(() => {
    if (!draft) return;

    const turnIndex = draft.turnIndex;
    const currentTurn = DRAFT_ORDER[turnIndex];
    if (!currentTurn) return;

    const isAiTurn = currentTurn.side !== draft.playerSide;

    console.log(
      `[AI-Check] TurnIndex: ${turnIndex}, Type: ${currentTurn.type}, Side: ${currentTurn.side}, IsAiTurn: ${isAiTurn}, isAiThinking: ${isAiThinking}, isBuilderMode: ${isBuilderMode}, showPhaseBanner: ${showPhaseBanner}, hasEvaluation: ${!!evaluation}, evaluating: ${evaluating}`,
    );

    if (
      isBuilderMode ||
      isCompetitiveMode ||
      isScenarioComplete ||
      turnIndex >= DRAFT_ORDER.length ||
      showPhaseBanner ||
      evaluation ||
      evaluating
    ) {
      console.log(
        `[AI-Check] Aborting AI simulation trigger because of visual blocks, active evaluations, completed scenario, Builder Mode, or Competitive Mode.`,
      );
      return;
    }

    if (isAiTurn && !isAiThinking) {
      console.log(
        `[AI] Turn ${turnIndex} (${currentTurn.type} ${currentTurn.side}) assigned to AI. Scheduling simulation in 1000ms...`,
      );
      const timer = setTimeout(() => {
        const latestDraft = draftRef.current || draft;
        console.log(
          `[AI] Timeout fired! Simulating Turn ${latestDraft.turnIndex}. Expected Turn ${turnIndex}.`,
        );
        simulateAiTurn(latestDraft);
      }, 1000);
      return () => clearTimeout(timer);
    }
  }, [
    draft,
    evaluation,
    evaluating,
    showPhaseBanner,
    isAiThinking,
    isBuilderMode,
    isCompetitiveMode,
    champions,
  ]);

  // Enlace compartido (#d=...): carga el draft en edición libre una sola vez, cuando ya hay campeones.
  const sharedHashApplied = React.useRef(false);
  useEffect(() => {
    if (sharedHashApplied.current || !champions.length) return;
    const m = /^#d=([A-Za-z0-9_-]+)$/.exec(window.location.hash || "");
    if (!m) { sharedHashApplied.current = true; return; }
    sharedHashApplied.current = true;
    const hashPayload = m[1];
    let active = true;
    import("./utils/draftShare").then(({ decodeDraft }) => {
      if (!active) return;
      const loaded = decodeDraft(hashPayload, new Set(champions.map((c) => c.id.toLowerCase())));
      if (!loaded) return;
      setIsCompetitiveMode(false);
      setIsBuilderMode(true);
      setScenario(null);
      setEvaluation(null);
      setCompositionAnalysis(null);
      setShowCompPanel(false);
      _rawSetDraft(loaded);
      setShowLobby(false);
      setActiveSection("SANDBOX");
      history.replaceState(null, "", window.location.pathname + window.location.search);
    });
    return () => {
      active = false;
    };
  }, [champions.length]);

  // Automatic Final Analysis trigger.
  // Se dispara una vez por cada draft completo DISTINTO (huella de picks+bans), no una sola vez por sesión:
  // antes un flag que nunca se reiniciaba dejaba sin resultados a todo draft posterior al primero.
  const finalAnalysisKeyRef = React.useRef<string>("");
  const draftFingerprint = (d: DraftState) =>
    [...d.bluePicks, ...d.redPicks].map((p) => `${p.championId ?? "-"}:${p.role ?? ""}`).join("|") +
    "#" + [...(d.blueBans || []), ...(d.redBans || [])].map((b) => (typeof b === "string" ? b : (b as { championId?: string })?.championId ?? "-")).join(",");
  useEffect(() => {
    if (!draft) return;
    if (draft.turnIndex < DRAFT_ORDER.length) {
      // Draft reabierto (deshacer, nuevo draft, otro modo): se permite un nuevo análisis al completarse.
      finalAnalysisKeyRef.current = "";
      setIsFinalAnalysis(false);
      return;
    }
    if (isAnalyzingComp || scenario) return;
    const key = draftFingerprint(draft);
    if (finalAnalysisKeyRef.current === key) return;
    finalAnalysisKeyRef.current = key;
    setIsFinalAnalysis(true);
    handleAnalyzeComp();
    handleFetchLearningSummary();
  }, [draft, isAnalyzingComp, scenario]);

  const lastSimulatedTurn = React.useRef<number>(-1);
  const isAiThinkingRef = React.useRef(isAiThinking);
  isAiThinkingRef.current = isAiThinking;

  async function simulateAiTurn(targetDraft: DraftState) {
    const activeDraft = draftRef.current || targetDraft;
    if (!activeDraft || !champions.length || isAiThinkingRef.current || isScenarioComplete || (scenario && isScenarioComplete)) {
      console.log(
        "[AI] Blocked: draft exists?",
        !!activeDraft,
        "champs?",
        champions.length,
        "already thinking?",
        isAiThinkingRef.current,
        "isScenarioComplete?",
        isScenarioComplete,
      );
      return;
    }

    const turnIndexToSimulate = activeDraft.turnIndex;
    const currentTurn = DRAFT_ORDER[turnIndexToSimulate];

    if (!currentTurn) {
      console.warn("[AI] Aborting simulation: Draft is already complete.");
      return;
    }

    if (currentTurn?.side === activeDraft.playerSide) {
      console.warn(
        "[AI] Aborting simulation: index",
        turnIndexToSimulate,
        "belongs to player side",
        activeDraft.playerSide,
      );
      return;
    }

    if (lastSimulatedTurn.current === turnIndexToSimulate) {
      console.log(
        "[AI] Already simulated or simulating turn",
        turnIndexToSimulate,
      );
      return;
    }

    try {
      setIsAiThinking(true);
      lastSimulatedTurn.current = turnIndexToSimulate;
      console.log(
        `[AI] >>> Starting simulation for Turn ${turnIndexToSimulate} (${currentTurn?.label} ${currentTurn?.side})`,
      );

      const fearlessIds = sandboxPrepContext.fearlessLocked.map((f) => f.championId);
      const draftWithLocks: DraftState =
        fearlessIds.length > 0
          ? { ...activeDraft, fearlessLockedIds: fearlessIds }
          : activeDraft;
      const result = await simulateAiTurnService(
        draftWithLocks,
        champions,
        scenario,
        userSettings,
        decisionTeamPrepContext,
      );

      if (!result || !result.championId) {
        throw new Error("AI returned invalid result (no championId)");
      }

      console.log(
        `[AI] <<< Received result for Turn ${turnIndexToSimulate}: ${result.championId}`,
      );

      setDraft((currentDraft) => {
        if (!currentDraft) return null;

        // Match check to ensure we are applying to the correct state
        if (currentDraft.turnIndex !== turnIndexToSimulate) {
          console.warn(
            `[AI] State mismatch at Update: Expected turn ${turnIndexToSimulate}, but current draft is at ${currentDraft.turnIndex}. Aborting update and resetting lastSimulatedTurn.`,
          );
          lastSimulatedTurn.current = -1; // Reset to allow retry on next schedule!
          return currentDraft;
        }

        const champ = champions.find(
          (c) =>
            c.id.toLowerCase() === result.championId.toLowerCase() ||
            c.name.toLowerCase() === result.championId.toLowerCase(),
        );

        if (!champ) {
          console.error(
            `[AI] Critical Error: Champion "${result.championId}" not found in master champion list.`,
          );
          // Fallback to first available if something went wrong
          const allTaken = [
            ...currentDraft.bluePicks.map((p) => p.championId),
            ...currentDraft.redPicks.map((p) => p.championId),
            ...currentDraft.blueBans,
            ...currentDraft.redBans,
          ].filter(Boolean);
          const fallback =
            champions.find((c) => !allTaken.includes(c.id)) || champions[0];
          console.log(
            `[AI] Applying emergency fallback pick: ${fallback.name}`,
          );
          return applyPickToDraft(currentDraft, fallback.id);
        }

        console.log(
          `[AI] Successfully applying choice: ${champ.name} for role: ${result.intendedRole || "Default"}`,
        );
        return applyPickToDraft(currentDraft, champ.id, result.intendedRole);
      });
    } catch (error) {
      console.error("[AI] Error during turn simulation:", error);
      lastSimulatedTurn.current = -1; // Allow retry on failure
      // Fail-safe random pick
      setDraft((currentDraft) => {
        if (!currentDraft || currentDraft.turnIndex !== turnIndexToSimulate)
          return currentDraft;
        const allTaken = [
          ...currentDraft.bluePicks.map((p) => p.championId),
          ...currentDraft.redPicks.map((p) => p.championId),
          ...currentDraft.blueBans,
          ...currentDraft.redBans,
        ].filter(Boolean);
        const fallback = champions.find((c) => !allTaken.includes(c.id));
        if (fallback) {
          console.log(
            `[AI] Recovery Mode: Applying random available pick ${fallback.name} to avoid hang.`,
          );
          return applyPickToDraft(currentDraft, fallback.id);
        }
        return currentDraft;
      });
    } finally {
      setIsAiThinking(false);
    }
  }

  // Helper to assign role metadata to a newly picked champion slot safely (without duplicating roles)
  function assignRoleToNewPick(
    picks: DraftSlot[],
    slotIndex: number,
    champ: Champion,
    preferredRole?: Role,
    opts?: { allowAmbiguous?: boolean },
  ) {
    assignSlotRoleSafely(picks, slotIndex, champ, preferredRole, opts);
  }

  function swapChampionRole(
    side: "BLUE" | "RED",
    slotIndex: number,
    newRole: Role,
  ) {
    setDraft((prev) => {
      if (!prev) return prev;
      const picksKey = side === "BLUE" ? "bluePicks" : "redPicks";
      const nextPicks = [...prev[picksKey]];
      const movedSlot = nextPicks[slotIndex];
      if (!movedSlot) return prev;
      const currentRole = movedSlot.role;
      let nextTimeline = prev.timeline;

      const targetIdx = nextPicks.findIndex((p) => p.role === newRole);
      if (targetIdx !== -1 && targetIdx !== slotIndex) {
        const swappedSlot = nextPicks[targetIdx];
        nextPicks[slotIndex] = { ...movedSlot, role: newRole, isAssigned: true };
        nextPicks[targetIdx] = { ...swappedSlot, role: currentRole, isAssigned: swappedSlot.championId ? true : swappedSlot.isAssigned };
        if (movedSlot.championId && currentRole !== newRole) {
          nextTimeline = appendTimelineEvent(nextTimeline, {
            turnNumber: Math.max(1, prev.turnIndex),
            actionType: "ROLE_SWAP",
            side,
            championId: movedSlot.championId,
            provisionalRole: currentRole,
            finalRole: newRole,
            isManualSwap: true,
            confidence: 100,
            actor: "USER",
          });
        }
        if (swappedSlot?.championId && currentRole && currentRole !== newRole) {
          nextTimeline = appendTimelineEvent(nextTimeline, {
            turnNumber: Math.max(1, prev.turnIndex),
            actionType: "ROLE_SWAP",
            side,
            championId: swappedSlot.championId,
            provisionalRole: newRole,
            finalRole: currentRole,
            isManualSwap: true,
            confidence: 100,
            actor: "USER",
          });
        }
      } else {
        nextPicks[slotIndex] = { ...movedSlot, role: newRole, isAssigned: true };
        if (movedSlot.championId && currentRole !== newRole) {
          nextTimeline = appendTimelineEvent(nextTimeline, {
            turnNumber: Math.max(1, prev.turnIndex),
            actionType: "ROLE_SWAP",
            side,
            championId: movedSlot.championId,
            provisionalRole: currentRole,
            finalRole: newRole,
            isManualSwap: true,
            confidence: 100,
            actor: "USER",
          });
        }
      }

      nextTimeline = syncTimelineFinalRoles(nextTimeline, side, nextPicks);
      return { ...prev, [picksKey]: nextPicks, timeline: nextTimeline };
    });
  }

  function toggleRoleConfirmed(side: "BLUE" | "RED", slotIndex: number) {
    setDraft((prev) => {
      if (!prev) return prev;
      const picksKey = side === "BLUE" ? "bluePicks" : "redPicks";
      const nextPicks = [...prev[picksKey]];
      const cur = nextPicks[slotIndex];
      if (!cur || !cur.championId) return prev;
      nextPicks[slotIndex] = { ...cur, isAssigned: cur.isAssigned === false };
      return { ...prev, [picksKey]: nextPicks };
    });
  }

  // Common helper to apply a pick/ban to a draft state
  function applyPickToDraft(
    state: DraftState,
    champId: string,
    intendedRole?: Role,
  ): DraftState {
    const nextDraft = { ...state };
    const turn = DRAFT_ORDER[nextDraft.turnIndex];

    if (!turn) {
      console.warn("[Draft] Cannot apply pick: Draft is already complete.");
      return state;
    }

    const actor: DecisionActor = (turn.side === nextDraft.playerSide) ? 'AI' : 'OPPONENT';
    const isGuidedEnemyAi = !isBuilderMode && !isCompetitiveMode && turn.side !== nextDraft.playerSide;

    if (turn.type === "BAN") {
      const side = turn.side === "BLUE" ? "blueBans" : "redBans";
      nextDraft[side] = [...nextDraft[side], champId];
      nextDraft.banAttributions = { ...(nextDraft.banAttributions || {}), [champId]: actor };
      nextDraft.timeline = appendTimelineEvent(nextDraft.timeline, {
        turnNumber: nextDraft.turnIndex + 1,
        actionType: "BAN",
        side: turn.side,
        championId: champId,
        actor,
      });
    } else {
      const side = turn.side === "BLUE" ? "bluePicks" : "redPicks";
      const enemySideKey = turn.side === "BLUE" ? "redPicks" : "bluePicks";
      nextDraft[side] = ensureUniqueSlotRoles(nextDraft[side]);

      let slotIndex = -1;

      // If AI specified a role, try to put it there first
      if (intendedRole) {
        slotIndex = nextDraft[side].findIndex(
          (p) => p.role === intendedRole && !p.championId,
        );
      }

      // Fallback to first available empty slot
      if (slotIndex === -1) {
        slotIndex = nextDraft[side].findIndex((p) => !p.championId);
      }

      if (slotIndex !== -1) {
        const sidePickCount = nextDraft[side].filter((p) => Boolean(p.championId)).length;
        nextDraft[side] = [...nextDraft[side]];
        nextDraft[side][slotIndex] = {
          ...nextDraft[side][slotIndex],
          championId: champId,
          isAssigned: isGuidedEnemyAi ? false : true,
          pickNumber: sidePickCount + 1,
          actor,
        };
        const champObj = champions.find((c) => c.id === champId);
        if (champObj) {
          assignRoleToNewPick(
            nextDraft[side],
            slotIndex,
            champObj,
            intendedRole,
            { allowAmbiguous: isGuidedEnemyAi },
          );
        }
        const placedSlot = nextDraft[side][slotIndex];
        nextDraft.timeline = appendTimelineEvent(nextDraft.timeline, {
          turnNumber: nextDraft.turnIndex + 1,
          actionType: "PICK",
          side: turn.side,
          championId: champId,
          provisionalRole: placedSlot.role,
          finalRole: placedSlot.isAssigned !== false ? placedSlot.role : null,
          isManualSwap: false,
          confidence: computeSlotRoleConfidence(placedSlot, nextDraft[side]),
          actor,
        });
      }

      nextDraft.turnIndex += 1;
      const advanced = advanceToNextUncompletedTurn(nextDraft);
      if (isGuidedEnemyAi) {
        const reconciled = reconcileGuidedAiRoles(
          advanced[side],
          advanced[enemySideKey],
          advanced.turnIndex >= DRAFT_ORDER.length,
          { teamPrep: decisionTeamPrepContext, teamSide: turn.side },
        );
        advanced[side] = reconciled.slots;
        advanced.timeline = syncTimelineFinalRoles(advanced.timeline, turn.side, reconciled.slots);
      }
      return advanced;
    }

    nextDraft.turnIndex += 1;
    const advanced = advanceToNextUncompletedTurn(nextDraft);
    if (!isBuilderMode && !isCompetitiveMode && advanced.turnIndex >= DRAFT_ORDER.length) {
      const aiSide: Side = advanced.playerSide === "BLUE" ? "RED" : "BLUE";
      const aiKey = aiSide === "BLUE" ? "bluePicks" : "redPicks";
      const playerKey = aiSide === "BLUE" ? "redPicks" : "bluePicks";
      const reconciled = reconcileGuidedAiRoles(
        advanced[aiKey],
        advanced[playerKey],
        true,
        { teamPrep: decisionTeamPrepContext, teamSide: aiSide },
      );
      advanced[aiKey] = reconciled.slots;
      advanced.timeline = syncTimelineFinalRoles(advanced.timeline, aiSide, reconciled.slots);
    }
    return advanced;
  }

  function applyTurn(champ: Champion) {
    if (sandboxPrepContext.fearlessLockedLowerSet.has(champ.id.toLowerCase())) return;
    setDraft((prev) => {
      if (!prev) return prev;

      const newDraft = { ...prev };

      if (isBuilderMode) {
        if (!activeSlot) return prev;

        if (activeSlot.type === "PICK") {
          const side = activeSlot.side === "BLUE" ? "bluePicks" : "redPicks";
          const slotIndex = newDraft[side].findIndex(
            (p) => p.role === activeSlot.role,
          );
          if (slotIndex !== -1) {
            const sidePickCount = newDraft[side].filter((p) => Boolean(p.championId)).length;
            newDraft[side] = [...newDraft[side]];
            newDraft[side][slotIndex] = {
              ...newDraft[side][slotIndex],
              championId: champ.id,
              isAssigned: true,
              pickNumber: newDraft[side][slotIndex].pickNumber ?? (sidePickCount + 1),
            };
            assignRoleToNewPick(
              newDraft[side],
              slotIndex,
              champ,
              activeSlot.role,
            );
            newDraft.timeline = appendTimelineEvent(newDraft.timeline, {
              turnNumber: (newDraft.timeline?.length || 0) + 1,
              actionType: "PICK",
              side: activeSlot.side,
              championId: champ.id,
              provisionalRole: newDraft[side][slotIndex].role,
              finalRole: newDraft[side][slotIndex].role,
              isManualSwap: false,
              confidence: 100,
              actor: "USER",
            });
          }
        } else {
          const side = activeSlot.side === "BLUE" ? "blueBans" : "redBans";
          const newBans = [...newDraft[side]];
          newBans[activeSlot.index] = champ.id;
          newDraft[side] = newBans;
          newDraft.timeline = appendTimelineEvent(newDraft.timeline, {
            turnNumber: (newDraft.timeline?.length || 0) + 1,
            actionType: "BAN",
            side: activeSlot.side,
            championId: champ.id,
            actor: "USER",
          });
        }
        return newDraft;
      }

      if (prev.turnIndex >= DRAFT_ORDER.length) return prev;
      const currentTurn = DRAFT_ORDER[prev.turnIndex];

      if (isCompetitiveMode) {
        const alreadyTaken =
          (newDraft.blueBans || []).includes(champ.id) ||
          (newDraft.redBans || []).includes(champ.id) ||
          (newDraft.bluePicks || []).some((p) => p && p.championId === champ.id) ||
          (newDraft.redPicks || []).some((p) => p && p.championId === champ.id);
        if (alreadyTaken) return prev;
      }

      const isEnemyTurnInComp = isCompetitiveMode && currentTurn.side !== newDraft.playerSide;

      if (currentTurn.type === "BAN") {
        const side = currentTurn.side === "BLUE" ? "blueBans" : "redBans";
        // Verify not already banned
        if (!newDraft[side].includes(champ.id)) {
          newDraft[side] = [...newDraft[side], champ.id];
          newDraft.banAttributions = {
            ...(newDraft.banAttributions || {}),
            [champ.id]: isEnemyTurnInComp ? 'OPPONENT' : 'USER',
          };
          newDraft.timeline = appendTimelineEvent(newDraft.timeline, {
            turnNumber: prev.turnIndex + 1,
            actionType: "BAN",
            side: currentTurn.side,
            championId: champ.id,
            actor: isEnemyTurnInComp ? 'OPPONENT' : 'USER',
          });
        }
      } else {
        const side = currentTurn.side === "BLUE" ? "bluePicks" : "redPicks";
        newDraft[side] = ensureUniqueSlotRoles(newDraft[side]);
        const swapPlan =
          !isEnemyTurnInComp &&
          pendingRoleSwap &&
          pendingRoleSwap.champId === champ.id
            ? pendingRoleSwap
            : null;

        if (swapPlan) {
          const fromIdx = newDraft[side].findIndex((p) => p.role === swapPlan.role && p.championId);
          const toIdx = newDraft[side].findIndex((p) => p.role === swapPlan.displacedRole && !p.championId);
          if (fromIdx !== -1 && toIdx !== -1) {
            newDraft[side] = [...newDraft[side]];
            const displaced = newDraft[side][fromIdx];
            newDraft[side][toIdx] = {
              ...newDraft[side][toIdx],
              championId: displaced.championId,
              isAssigned: displaced.isAssigned !== false,
              pickNumber: displaced.pickNumber,
              typicalRoles: displaced.typicalRoles,
              actor: displaced.actor,
            };
            newDraft[side][fromIdx] = {
              ...newDraft[side][fromIdx],
              championId: null,
              isAssigned: false,
              pickNumber: undefined,
              typicalRoles: undefined,
              actor: undefined,
            };
            if (displaced.championId) {
              newDraft.timeline = appendTimelineEvent(newDraft.timeline, {
                turnNumber: prev.turnIndex + 1,
                actionType: "ROLE_SWAP",
                side: currentTurn.side,
                championId: displaced.championId,
                provisionalRole: swapPlan.role,
                finalRole: swapPlan.displacedRole,
                isManualSwap: true,
                confidence: 100,
                actor: "USER",
              });
              newDraft.timeline = syncTimelineFinalRoles(newDraft.timeline, currentTurn.side, newDraft[side]);
            }
          }
        }

        // Use activeSlot or swap target if it's set and empty on our side (never assign enemy role in Competitive Mode)
        const targetPickRole =
          swapPlan?.role ||
          (!isEnemyTurnInComp && activeSlot?.type === "PICK" && activeSlot.side === currentTurn.side
            ? activeSlot.role
            : undefined);
        let slotIndex = -1;
        if (!isEnemyTurnInComp && targetPickRole) {
          slotIndex = newDraft[side].findIndex(
            (p) => p.role === targetPickRole && !p.championId,
          );
        }

        // Fallback to first empty if activeRole isn't applicable or slot was filled
        if (slotIndex === -1) {
          slotIndex = newDraft[side].findIndex((p) => !p.championId);
        }

        if (slotIndex !== -1) {
          const sidePickCount = newDraft[side].filter((p) => Boolean(p.championId)).length;
          newDraft[side] = [...newDraft[side]];
          newDraft[side][slotIndex] = {
            ...newDraft[side][slotIndex],
            championId: champ.id,
            isAssigned: !isEnemyTurnInComp,
            pickNumber: sidePickCount + 1,
            actor: isEnemyTurnInComp ? 'OPPONENT' : 'USER',
          };
          assignRoleToNewPick(
            newDraft[side],
            slotIndex,
            champ,
            !isEnemyTurnInComp ? targetPickRole : undefined,
          );
          const placedSlot = newDraft[side][slotIndex];
          newDraft.timeline = appendTimelineEvent(newDraft.timeline, {
            turnNumber: prev.turnIndex + 1,
            actionType: "PICK",
            side: currentTurn.side,
            championId: champ.id,
            provisionalRole: placedSlot.role,
            finalRole: placedSlot.isAssigned !== false ? placedSlot.role : null,
            isManualSwap: false,
            confidence: computeSlotRoleConfidence(placedSlot, newDraft[side]),
            actor: isEnemyTurnInComp ? 'OPPONENT' : 'USER',
          });
        }
      }

      newDraft.turnIndex += 1;
      const advanced = advanceToNextUncompletedTurn(newDraft);
      if (!isBuilderMode && !isCompetitiveMode && advanced.turnIndex >= DRAFT_ORDER.length) {
        const aiSide: Side = advanced.playerSide === "BLUE" ? "RED" : "BLUE";
        const aiKey = aiSide === "BLUE" ? "bluePicks" : "redPicks";
        const playerKey = aiSide === "BLUE" ? "redPicks" : "bluePicks";
        const reconciled = reconcileGuidedAiRoles(
          advanced[aiKey],
          advanced[playerKey],
          true,
          { teamPrep: decisionTeamPrepContext, teamSide: aiSide },
        );
        advanced[aiKey] = reconciled.slots;
        advanced.timeline = syncTimelineFinalRoles(advanced.timeline, aiSide, reconciled.slots);
      }
      return advanced;
    });
    setPreviewChamp(null);
    setPendingRoleSwap(null);
  }

  function recordTacticalScenarioDecision(
    evalResult: DraftEvaluation,
    champ: Champion,
    type: "PICK" | "BAN",
    side: Side,
    role?: Role
  ) {
    if (!scenario || !draft || evalResult.isUnavailable) return;

    const record = buildTacticalDecisionRecord({
      scenario,
      draft,
      champ,
      role,
      type,
      side,
      evaluation: evalResult,
    });

    if (!record) return;

    if (recordedScenarioTurnsRef.current.has(record.id)) {
      return;
    }
    recordedScenarioTurnsRef.current.add(record.id);

    setTacticalHistory((prev) => {
      if (prev.some((r) => r.id === record.id)) return prev;
      const updated = [...prev, record];
      saveTacticalHistory(updated);
      return updated;
    });
  }

  function sanitizeDraftForBanEval(d: DraftState): DraftState {
    if (isBuilderMode || d.turnIndex >= DRAFT_ORDER.length) return d;
    const pSide = d.playerSide || 'BLUE';
    const enemyKey = pSide === 'BLUE' ? 'redPicks' : 'bluePicks';
    return {
      ...d,
      [enemyKey]: (d[enemyKey] || []).map((s) => (s.championId ? { ...s, isAssigned: false } : s)),
    };
  }

  async function handleLockIn() {
    if (!previewChamp || evaluation || evaluating || isEvaluatingRef.current || !draft) return;
    if (sandboxPrepContext.fearlessLockedLowerSet.has(previewChamp.id.toLowerCase())) return;

    if (isBuilderMode) {
      applyTurn(previewChamp);
      return;
    }

    const currentTurn = DRAFT_ORDER[draft.turnIndex];
    if (!currentTurn) return;

    // In Guided / Tournament mode (!scenario), evaluate synchronously and advance smoothly
    if (!scenario) {
      const side = currentTurn.side === "BLUE" ? "bluePicks" : "redPicks";
      let targetRole: Role | undefined = undefined;
      if (currentTurn.type === "PICK") {
        if (pendingRoleSwap && pendingRoleSwap.champId === previewChamp.id) {
          targetRole = pendingRoleSwap.role;
        } else if (activeSlot?.type === "PICK" && activeSlot.side === currentTurn.side && activeSlot.role) {
          targetRole = activeSlot.role;
        } else {
          const firstUnfilled = draft[side]?.find((p) => !p.championId);
          targetRole = firstUnfilled?.role || "MID";
        }
      }

      const isUserAction = currentTurn.side === draft.playerSide;
      const syncEval =
        !isCompetitiveMode && isUserAction
          ? currentTurn.type === "PICK"
            ? evaluateDraftDeterministic(
                draft,
                previewChamp.id,
                targetRole || "MID",
                "Construir composición equilibrada, sinergias sólidas y matchups favorables en línea.",
                champions,
                userSettings,
              )
            : evaluateBanDeterministic(sanitizeDraftForBanEval(draft), previewChamp.id, champions, userSettings)
          : null;

      setUserDecisionLogs((prev) => [
        ...prev,
        {
          turnIndex: draft.turnIndex,
          type: currentTurn.type,
          side: currentTurn.side,
          championId: previewChamp.id,
          role: targetRole,
          ...(syncEval
            ? {
                score: syncEval.score,
                laneValue: syncEval.laneValue,
                compositionValue: syncEval.compositionValue,
                insight: syncEval.insight,
              }
            : {}),
          actor: isUserAction ? 'USER' : 'OPPONENT',
        },
      ]);

      applyTurn(previewChamp);
      setPreviewChamp(null);
      return;
    }

    // In Tactical Scenario Challenge, perform immediate evaluation of the dilemma
    setSelectedChamp(previewChamp);
    setEvaluating(true);
    isEvaluatingRef.current = true;

    try {
      if (currentTurn.type === "PICK") {
        const goal = scenario?.goal?.trim() || "Draft a balanced, high-synergy team composition and secure lane matchups.";

        console.log(`[evaluateDraft] Goal source: ${scenario ? "scenario" : "standard"}, length: ${goal.length} chars`);

        if (goal.length > 500) {
          console.warn(`[evaluateDraft] Goal validation failed: ${goal.length} chars exceeds 500 chars limit.`);
          setGoalValidationError(
            `El objetivo supera el límite máximo permitido de 500 caracteres (longitud actual: ${goal.length}). Por favor, reducí el objetivo para poder evaluarlo.`
          );
          setEvaluating(false);
          isEvaluatingRef.current = false;
          return;
        }
        setGoalValidationError(null);
        
        const side = currentTurn.side === "BLUE" ? "bluePicks" : "redPicks";
        let targetRole: Role = "MID";
        if (activeSlot?.type === "PICK" && activeSlot.side === currentTurn.side && activeSlot.role) {
          targetRole = activeSlot.role;
        } else {
          const firstUnfilled = draft[side]?.find(p => !p.championId);
          if (firstUnfilled?.role) {
            targetRole = firstUnfilled.role;
          }
        }

        const result = await evaluateDraft(
          draft,
          previewChamp.name,
          targetRole,
          goal,
          champions,
          userSettings,
        );
        setEvaluation(result);
        if (scenario) {
          setIsScenarioComplete(true);
          setScenarioEvaluationRecord({
            evaluation: result,
            champ: previewChamp,
            role: targetRole,
            type: currentTurn.type,
            side: currentTurn.side,
          });
          if (!result.isUnavailable) {
            recordTacticalScenarioDecision(
              result,
              previewChamp,
              currentTurn.type,
              currentTurn.side,
              targetRole
            );
          }
        }
      } else {
        const result = await evaluateBan(sanitizeDraftForBanEval(draft), previewChamp.name, champions);
        setEvaluation(result);
        if (scenario) {
          setIsScenarioComplete(true);
          setScenarioEvaluationRecord({
            evaluation: result,
            champ: previewChamp,
            type: currentTurn.type,
            side: currentTurn.side,
          });
          if (!result.isUnavailable) {
            recordTacticalScenarioDecision(
              result,
              previewChamp,
              currentTurn.type,
              currentTurn.side
            );
          }
        }
      }
    } catch (err: unknown) {
      console.error("Critical evaluation error:", err);
      const rawMessage = err instanceof Error ? err.message : "";
      let errorMsg = "Our Strategic Analysis Engine encountered a problem.";
      try {
        const data = JSON.parse(rawMessage) as { error?: string };
        if (data.error) errorMsg = data.error;
      } catch {
        errorMsg = rawMessage || errorMsg;
      }

      const fallbackEval: DraftEvaluation = buildUnavailableEvaluation(errorMsg);
      setEvaluation(fallbackEval);
      if (scenario && currentTurn) {
        setIsScenarioComplete(true);
        setScenarioEvaluationRecord({
          evaluation: fallbackEval,
          champ: previewChamp,
          type: currentTurn.type,
          side: currentTurn.side,
        });
      }
    } finally {
      setEvaluating(false);
      isEvaluatingRef.current = false;
    }
  }

  async function handleRetryEvaluation() {
    if (!selectedChamp || evaluating || isEvaluatingRef.current || !draft) return;
    const currentTurn = DRAFT_ORDER[draft.turnIndex];
    if (!currentTurn) return;

    setEvaluating(true);
    isEvaluatingRef.current = true;
    setEvaluation(null);

    try {
      if (currentTurn.type === "PICK") {
        const goal = scenario?.goal?.trim() || "Draft a balanced, high-synergy team composition and secure lane matchups.";

        console.log(`[evaluateDraft] Goal source: ${scenario ? "scenario" : "standard"}, length: ${goal.length} chars`);

        if (goal.length > 500) {
          console.warn(`[evaluateDraft] Goal validation failed: ${goal.length} chars exceeds 500 chars limit.`);
          setGoalValidationError(
            `El objetivo supera el límite máximo permitido de 500 caracteres (longitud actual: ${goal.length}). Por favor, reducí el objetivo para poder evaluarlo.`
          );
          setEvaluating(false);
          isEvaluatingRef.current = false;
          return;
        }
        setGoalValidationError(null);
        
        const side = currentTurn.side === "BLUE" ? "bluePicks" : "redPicks";
        let targetRole: Role = "MID";
        if (activeSlot?.type === "PICK" && activeSlot.side === currentTurn.side && activeSlot.role) {
          targetRole = activeSlot.role;
        } else {
          const firstUnfilled = draft[side]?.find(p => !p.championId);
          if (firstUnfilled?.role) {
            targetRole = firstUnfilled.role;
          }
        }

        const result = await evaluateDraft(
          draft,
          selectedChamp.name,
          targetRole,
          goal,
          champions,
          userSettings,
        );
        setEvaluation(result);
        if (scenario) {
          setIsScenarioComplete(true);
          setScenarioEvaluationRecord({
            evaluation: result,
            champ: selectedChamp,
            role: targetRole,
            type: currentTurn.type,
            side: currentTurn.side,
          });
          if (!result.isUnavailable) {
            recordTacticalScenarioDecision(
              result,
              selectedChamp,
              currentTurn.type,
              currentTurn.side,
              targetRole
            );
          }
        }
      } else {
        const result = await evaluateBan(sanitizeDraftForBanEval(draft), selectedChamp.name, champions);
        setEvaluation(result);
        if (scenario) {
          setIsScenarioComplete(true);
          setScenarioEvaluationRecord({
            evaluation: result,
            champ: selectedChamp,
            type: currentTurn.type,
            side: currentTurn.side,
          });
          if (!result.isUnavailable) {
            recordTacticalScenarioDecision(
              result,
              selectedChamp,
              currentTurn.type,
              currentTurn.side
            );
          }
        }
      }
    } catch (err: unknown) {
      console.error("Critical evaluation retry error:", err);
      const rawMessage = err instanceof Error ? err.message : "";
      let errorMsg = "Our Strategic Analysis Engine encountered a problem.";
      try {
        const data = JSON.parse(rawMessage) as { error?: string };
        if (data.error) errorMsg = data.error;
      } catch {
        errorMsg = rawMessage || errorMsg;
      }

      const fallbackEval: DraftEvaluation = buildUnavailableEvaluation(errorMsg);
      setEvaluation(fallbackEval);
      if (scenario && currentTurn) {
        setIsScenarioComplete(true);
        setScenarioEvaluationRecord({
          evaluation: fallbackEval,
          champ: selectedChamp,
          type: currentTurn.type,
          side: currentTurn.side,
        });
      }
    } finally {
      setEvaluating(false);
      isEvaluatingRef.current = false;
    }
  }

  function handleRetryDilemma() {
    setEvaluation(null);
    setSelectedChamp(null);
    setDebateResponse(null);
    setDebateText("");
    setIsScenarioComplete(false);
    setScenarioEvaluationRecord(null);
    setPreviewChamp(null);
    setGoalValidationError(null);
  }

  function handleInspectScenarioBoard() {
    if (selectedChamp && draft) {
      const currentTurn = DRAFT_ORDER[draft.turnIndex];
      if (currentTurn && evaluation) {
        const side = currentTurn.side === "BLUE" ? "bluePicks" : "redPicks";
        let role: Role | undefined;
        if (currentTurn.type === "PICK") {
          if (activeSlot?.type === "PICK" && activeSlot.side === currentTurn.side && activeSlot.role) {
            role = activeSlot.role;
          } else {
            const firstUnfilled = draft[side]?.find((p) => !p.championId);
            role = firstUnfilled?.role;
          }
        }
        setUserDecisionLogs((prev) => [...prev, buildUserDecisionLog({ turnIndex: draft.turnIndex, type: currentTurn.type, side: currentTurn.side, championId: selectedChamp.id, role, evaluation })]);
      }
      applyTurn(selectedChamp);
    }
    setEvaluation(null);
    setSelectedChamp(null);
    setDebateResponse(null);
    setDebateText("");
    setIsScenarioComplete(true);
  }

  function handleContinueScenarioDraft() {
    if (!draft) return;

    const champToApply = selectedChamp || scenarioEvaluationRecord?.champ;
    if (champToApply) {
      const currentTurn = DRAFT_ORDER[draft.turnIndex];
      const matchesChamp = (val?: string | null) => {
        if (!val) return false;
        const lower = val.toLowerCase();
        return lower === champToApply.id.toLowerCase() || lower === champToApply.name.toLowerCase();
      };
      const isAlreadyPickedOrBanned =
        draft.bluePicks.some((p) => matchesChamp(p.championId)) ||
        draft.redPicks.some((p) => matchesChamp(p.championId)) ||
        draft.blueBans.some((b) => matchesChamp(b)) ||
        draft.redBans.some((b) => matchesChamp(b)) ||
        (draft.fearlessLockedIds || []).some((f) => matchesChamp(f)) ||
        sandboxPrepContext.fearlessLockedLowerSet.has(champToApply.id.toLowerCase());

      if (!isAlreadyPickedOrBanned && currentTurn) {
        const side = currentTurn.side === "BLUE" ? "bluePicks" : "redPicks";
        let targetRole: Role | undefined;
        if (currentTurn.type === "PICK") {
          targetRole =
            scenarioEvaluationRecord?.role ||
            (activeSlot?.type === "PICK" && activeSlot.side === currentTurn.side && activeSlot.role
              ? activeSlot.role
              : draft[side]?.find((p) => !p.championId)?.role);
        }

        setUserDecisionLogs((prev) => [...prev, buildUserDecisionLog({ turnIndex: draft.turnIndex, type: currentTurn.type, side: currentTurn.side, championId: champToApply.id, role: targetRole, evaluation, fallbackEvaluation: scenarioEvaluationRecord?.evaluation })]);

        applyTurn(champToApply);
      }
    }

    setEvaluation(null);
    setSelectedChamp(null);
    setPreviewChamp(null);
    setDebateResponse(null);
    setDebateText("");
    setIsScenarioComplete(false);
    setScenarioEvaluationRecord(null);
    setScenario(null);
    setIsScenarioContinued(true);
    setSelectedFormat("TOURNAMENT");
  }

  function handleNewScenarioFromEvaluation() {
    setEvaluation(null);
    setSelectedChamp(null);
    setDebateResponse(null);
    setDebateText("");
    startNewDraft(champions, "SCENARIO");
  }

  async function proceedAfterEvaluation() {
    if (!selectedChamp) return;

    if (scenario) {
      handleInspectScenarioBoard();
      return;
    }

    // Record decision for post-draft learning summary (only if evaluation was available)
    if (evaluation && !evaluation.isUnavailable && draft) {
      const currentTurn = DRAFT_ORDER[draft.turnIndex];
      const side = currentTurn.side === "BLUE" ? "bluePicks" : "redPicks";
      let role: Role | undefined;
      if (currentTurn.type === "PICK") {
        if (activeSlot?.type === "PICK" && activeSlot.side === currentTurn.side && activeSlot.role) {
          role = activeSlot.role;
        } else {
          const firstUnfilled = draft[side]?.find((p) => !p.championId);
          role = firstUnfilled?.role;
        }
      }
      setUserDecisionLogs((prev) => [...prev, buildUserDecisionLog({ turnIndex: draft.turnIndex, type: currentTurn.type, side: currentTurn.side, championId: selectedChamp.id, role, evaluation })]);
    }

    applyTurn(selectedChamp);
    setEvaluation(null);
    setSelectedChamp(null);
    setDebateResponse(null);
    setDebateText("");
  }

  async function handleFetchLearningSummary() {
    if (!draft || isGeneratingSummary) return;
    setIsGeneratingSummary(true);
    setShowLearningModal(true);
    try {
      const logs = userDecisionLogsRef.current.length > 0 ? userDecisionLogsRef.current : userDecisionLogs;
      try { setLearningSummary(learningSummaryLocal(logs, draft, champions)); } catch { /* espera a la IA */ }
      const summary = await generateDraftLearningSummary(
        logs,
        draft,
        champions
      );
      setLearningSummary(summary);
    } catch (err) {
      console.error("Failed to generate learning summary:", err);
      const logs = userDecisionLogsRef.current.length > 0 ? userDecisionLogsRef.current : userDecisionLogs;
      const fallback = generateDraftLearningSummaryDeterministic(logs, draft, champions);
      setLearningSummary({ ...fallback, isUnavailable: true });
    } finally {
      setIsGeneratingSummary(false);
    }
  }

  async function handleDebateSubmit() {
    if (!selectedChamp || !evaluation || !debateText || isDebating) return;
    setIsDebating(true);
    try {
      const response = await handleDebate(
        draft!,
        selectedChamp.name,
        debateText,
        evaluation,
      );
      setDebateResponse(response);
    } catch (error: unknown) {
      console.error("Debate error:", error);
      setDebateResponse({
        finalScore: evaluation.score,
        aiVerdict:
          "Strategic Debate Offline: Unable to evaluate defense argument at this time. The original score remains unchanged.",
        agreesWithUser: false,
      });
    } finally {
      setIsDebating(false);
    }
  }

  async function handleAnalyzeComp() {
    if (!draft || isAnalyzingComp) return;
    setIsAnalyzingComp(true);
    setShowCompPanel(true);
    try {
      const startedKey = draftFingerprint(draft);
      // Primero lo local (instantáneo, sin red); la IA, si responde, lo mejora después.
      try { setCompositionAnalysis(analyzeCompositionLocal(draft)); } catch { /* sigue esperando a la IA */ }
      const analysis = await analyzeComposition(draft, scenario);
      // Si el draft cambió mientras se analizaba (deshacer/nuevo draft), el resultado viejo se descarta.
      const live = draftRef.current;
      if (live && draftFingerprint(live) !== startedKey) return;
      setCompositionAnalysis(analysis);
    } catch (err: unknown) {
      console.error("Comp analysis failed:", err);
      const rawMessage = err instanceof Error ? err.message : "";
      let errorMsg = "Strategic Engine encountered a connection error.";
      try {
        const data = JSON.parse(rawMessage) as { error?: string };
        if (data.error) errorMsg = data.error;
      } catch {
        errorMsg = rawMessage || errorMsg;
      }
      setCompositionAnalysis({
        blueTeam: {
          synergy: "Limited",
          strengths: ["Analysis Offline"],
          weaknesses: ["Check connection"],
          archetype: "Unknown",
        },
        redTeam: {
          synergy: "Limited",
          strengths: ["Analysis Offline"],
          weaknesses: ["Check connection"],
          archetype: "Unknown",
        },
        overallVerdict: `${errorMsg} Detailed composition synergy is currently unavailable. Using local tactical indicators instead.`,
      });
    } finally {
      setIsAnalyzingComp(false);
    }
  }

  const filteredChampions = useMemo(() => {
    const matching = champions.filter((champ) => {
      const matchesSearch = champ.name
        .toLowerCase()
        .includes(searchTerm.toLowerCase());
      const matchesTab =
        activeTab === "all" ||
        champ.tags.some((tag) => tag.toLowerCase() === activeTab);

      let matchesRole = true;
      if (activeRoleFilter !== "all") {
        const roles = getChampRoles(champ);
        matchesRole = roles.includes(activeRoleFilter);
      }

      return matchesSearch && matchesTab && matchesRole;
    });
    // Orden de la rejilla: A–Z (por defecto) o por datos Diamante 4+ (popularidad / winrate), en el rol filtrado si lo hay.
    return gridSort === "ALPHA" && gridSortDesc
      ? matching
      : sortChamps(matching, gridSort, gridSortDesc, activeRoleFilter === "all" ? null : activeRoleFilter);
  }, [champions, searchTerm, activeTab, activeRoleFilter, gridSort, gridSortDesc]);

  function handleChampClick(champ: Champion) {
    if (evaluation || evaluating || !draft) return;
    if (sandboxPrepContext.fearlessLockedLowerSet.has(champ.id.toLowerCase())) return;
    if (isBuilderMode) {
      if (activeSlot) {
        // Prevent duplicate picks or bans
        const isBanned =
          (draft.blueBans || []).includes(champ.id) ||
          (draft.redBans || []).includes(champ.id);
        const isPicked =
          (draft.bluePicks || []).some((p) => p && p.championId === champ.id) ||
          (draft.redPicks || []).some((p) => p && p.championId === champ.id);
        if (isBanned || isPicked) return;
        applyTurnInBuilder(champ);
      } else {
        setPreviewChamp(champ);
      }
      return;
    }
    if (isCompetitiveMode) {
      const isBanned =
        (draft.blueBans || []).includes(champ.id) ||
        (draft.redBans || []).includes(champ.id);
      const isPicked =
        (draft.bluePicks || []).some((p) => p && p.championId === champ.id) ||
        (draft.redPicks || []).some((p) => p && p.championId === champ.id);
      if (isBanned || isPicked) return;
      setPreviewChamp(champ);
      return;
    }
    const currentTurn = DRAFT_ORDER[draft.turnIndex];
    if (currentTurn?.side !== draft.playerSide) return;
    setPreviewChamp(champ);
  }

  // Hooks: siempre antes de cualquier retorno temprano (orden estable entre renders).
  // Live unified 5v5 Strategic State (computed deterministically from current board)
  // Estado competitivo unificado: única fuente para HUD, Decision Center y motor de búsqueda.
  const competitiveState = useMemo(
    () => (draft ? buildCompetitiveState(draft, champions) : null),
    [draft, champions],
  );
  const liveBlueStrategicState = competitiveState?.sides.BLUE.strategic ?? null;
  const liveRedStrategicState = competitiveState?.sides.RED.strategic ?? null;

  // Automatic per-pick evolution & counterfactual delta tracker (both User and AI picks)
  useEffect(() => {
    if (!draft) {
      prevEvolutionDraftRef.current = null;
      return;
    }
    const prev = prevEvolutionDraftRef.current;
    prevEvolutionDraftRef.current = draft;
    if (!prev) return;

    const findAddedPick = (prevSlots: DraftSlot[], nextSlots: DraftSlot[]) => {
      const prevCount = prevSlots.filter((s) => Boolean(s?.championId)).length;
      const nextCount = nextSlots.filter((s) => Boolean(s?.championId)).length;
      if (nextCount !== prevCount + 1) return null;
      const prevSet = new Set(prevSlots.filter((s) => s?.championId).map((s) => s.championId!));
      return nextSlots.find((s) => s?.championId && !prevSet.has(s.championId)) || null;
    };

    const blueAdded = findAddedPick(prev.bluePicks || [], draft.bluePicks || []);
    const redAdded = !blueAdded ? findAddedPick(prev.redPicks || [], draft.redPicks || []) : null;
    const addedSlot = blueAdded || redAdded;
    const addedSide: Side | null = blueAdded ? "BLUE" : redAdded ? "RED" : null;

    if (!addedSlot || !addedSlot.championId || !addedSide) return;

    const roleConfirmed = addedSlot.isAssigned !== false;
    const role = (addedSlot.role || "MID") as Role;
    const enemySide: Side = addedSide === "BLUE" ? "RED" : "BLUE";
    const allyBefore = extractSideParticipants(prev, addedSide);
    const allyAfter = extractSideParticipants(draft, addedSide);
    const enemyAfter = extractSideParticipants(draft, enemySide);
    const directOpp = roleConfirmed ? enemyAfter.find((e) => e.role === role && e.roleConfirmed !== false) : undefined;
    const cap = getChampionCapabilities(addedSlot.championId);

    const laneScore = !roleConfirmed
      ? 50
      : directOpp
      ? calculateLaneValue({
          ally: { championId: addedSlot.championId, role },
          opponent: { championId: directOpp.championId, role },
        }).laneValue
      : calculateDeterministicBlindPickLaneValue(addedSlot.championId, role, cap).score;

    const delta = computePickEvolutionDelta({
      allyTeamBefore: allyBefore,
      allyTeamAfter: allyAfter,
      enemyTeam: enemyAfter,
      side: addedSide,
      pickedChampId: addedSlot.championId,
      pickedRole: role,
      roleConfirmed,
      laneScore,
      roster: champions,
    });

    const champObj = champions.find(
      (c) => c.id.toLowerCase() === addedSlot.championId!.toLowerCase()
    );

    setLastPickEvolution({
      champId: addedSlot.championId,
      champName: champObj?.name || addedSlot.championId,
      role,
      roleConfirmed,
      side: addedSide,
      delta,
    });
  }, [draft, champions]);

  if (loading && !champions.length) {
    return (
      <div className="min-h-screen bg-[#0a0a0a] text-white flex flex-col items-center justify-center p-8 font-sans">
        <motion.div
          animate={{ rotate: 360 }}
          transition={{ duration: 2, repeat: Infinity, ease: "linear" }}
          className="w-16 h-16 border-t-2 border-r-2 border-lo-gold rounded-full mb-4"
        />
        <p className="text-lo-silver font-mono tracking-widest text-sm uppercase">
          {t("nav.loadingApp")}
        </p>
      </div>
    );
  }

  if (!loading && !champions.length) {
    return (
      <div
        role="alert"
        data-testid="roster-init-error"
        className="min-h-screen bg-lo-deep text-lo-beige flex flex-col items-center justify-center p-8 text-center font-sans"
      >
        <AlertTriangle className="w-10 h-10 text-lo-red mb-3" />
        <h1 className="text-base font-bold uppercase tracking-wider text-lo-gold mb-2">
          {t("app.boardInitFailed")}
        </h1>
        <p className="text-xs text-lo-silver max-w-md mb-5">
          {initError || t("app.catalogBadResponse")}
        </p>
        <button
          type="button"
          onClick={() => void loadInitialRoster()}
          className="px-5 py-2.5 rounded-xl bg-lo-gold text-lo-deep text-xs font-bold uppercase tracking-wider hover:bg-white transition-colors cursor-pointer"
        >
          Reintentar
        </button>
      </div>
    );
  }

  const getOrderedPicks = (picks: DraftSlot[], keepPickOrder = false) =>
    orderDraftPicks(picks, draft ? draft.turnIndex >= DRAFT_ORDER.length : false, keepPickOrder);

  const currentTurn =
    draft && draft.turnIndex < DRAFT_ORDER.length
      ? DRAFT_ORDER[draft.turnIndex]
      : null;
  const isPlayerTurn =
    draft && currentTurn && currentTurn.side === draft.playerSide;
  const isBanPhase = currentTurn?.type === "BAN";
  const isDraftComplete = draft ? draft.turnIndex >= DRAFT_ORDER.length : false;

  const previewTurnType = isBuilderMode
    ? activeSlot?.type || "PICK"
    : currentTurn?.type || "PICK";
  const previewSide = isBuilderMode
    ? activeSlot?.side || "BLUE"
    : currentTurn?.side || "BLUE";
  const isPickType = previewTurnType === "PICK";

  const competitiveNextTurn: { side: Side; type: "PICK" | "BAN" } | null = (() => {
    if (!draft || !isCompetitiveMode) return null;
    if (currentTurn && currentTurn.side === draft.playerSide) {
      return { side: currentTurn.side, type: currentTurn.type };
    }
    for (let idx = draft.turnIndex; idx < DRAFT_ORDER.length; idx++) {
      const t = DRAFT_ORDER[idx];
      if (t.side === draft.playerSide && !isTurnCompleted(draft, idx)) {
        return { side: t.side, type: t.type };
      }
    }
    return { side: draft.playerSide, type: "PICK" };
  })();

  const guidedNextTurn: { side: Side; type: "PICK" | "BAN" } | null = (() => {
    if (!draft || isBuilderMode || isCompetitiveMode) return null;
    if (currentTurn && currentTurn.side === draft.playerSide) {
      return { side: currentTurn.side, type: currentTurn.type };
    }
    for (let idx = draft.turnIndex; idx < DRAFT_ORDER.length; idx++) {
      const t = DRAFT_ORDER[idx];
      if (t.side === draft.playerSide && !isTurnCompleted(draft, idx)) {
        return { side: t.side, type: t.type };
      }
    }
    return { side: draft.playerSide, type: "PICK" };
  })();




  return (
    <div className="h-screen h-[100dvh] bg-lo-deep text-lo-beige font-sans selection:bg-lo-gold/30 flex flex-col overflow-hidden text-xs sm:text-base app-shell">
      <AppTopBar
        activeSection={activeSection}
        showLobby={showLobby}
        isBuilderMode={isBuilderMode}
        turnIndex={draft?.turnIndex || 0}
        authUser={authUser}
        nav={{
          teamInvites: pendingTeamInvites,
          activeSection,
          isLobbyOpen: showLobby,
          isCompetitiveMode,
          canOpenReplay: Boolean(draft && draft.turnIndex > 0),
          onOpenSandbox: () => { closeOverlays(); setShowLobby(false); setActiveSection("SANDBOX"); if (isCompetitiveMode) void toggleBuilderMode(); },
          onOpenCompetitive: () => { closeOverlays(); setShowLobby(false); setActiveSection("SANDBOX"); if (!(isCompetitiveMode && draft)) enterCompetitiveMode(); },
          onSelectSection: (sec) => { closeOverlays(); setShowLobby(false); setActiveSection(sec); },
          onOpenDraftLobby: () => { closeOverlays(); setActiveSection("SANDBOX"); setShowLobby(true); },
          onOpenMechanicalLab: () => { closeOverlays(); setShowMechanicalLab(true); },
          onOpenCounterpickLab: () => { closeOverlays(); setShowCounterpickLab(true); },
          onOpenCompBuilderLab: () => { closeOverlays(); setShowCompBuilderLab(true); },
          onOpenTacticalProgress: () => { closeOverlays(); setShowTacticalProgressModal(true); },
          onOpenImportMatch: () => { closeOverlays(); setShowImportMatch(true); },
          onOpenDraftReplay: () => { closeOverlays(); setShowDraftReplay(true); },
        }}
        onOpenAccount={() => {
          closeOverlays();
          setAccountModalTab(authUser ? "PROFILE" : "LOGIN");
          setShowAccountModal(true);
        }}
        onOpenSettings={() => { closeOverlays(); setShowConfig(true); }}
      />
      <AppBanners
        authBanner={authBanner}
        onCloseAuthBanner={() => setAuthBanner(null)}
        saveFailure={saveFailure}
        loadNotice={loadNotice}
        onDismissLoadNotice={() => setLoadNotice(null)}
        cloudSyncError={cloudSyncError}
        onRetryCloudSync={retryCloudSync}
        onClearCloudSyncError={clearCloudSyncError}
      />
      <main className="flex-1 flex flex-col lg:flex-row overflow-hidden relative bg-lo-deep">
        {!showLobby && activeSection === "PROFILE" ? (
          <SectionErrorBoundary sectionName={t("profile.title")} resetKey="profile" onReset={() => setActiveSection("SANDBOX")}>
            <Suspense fallback={<div className="flex-1 flex items-center justify-center bg-lo-deep text-xs uppercase tracking-[0.2em] text-lo-gold/70 font-mono">{t("profile.loading")}</div>}>
              <ProfileView request={profileRequest} onRequestHandled={() => setProfileRequest(null)} onOpenSandbox={() => setActiveSection("SANDBOX")} authUser={authUser} onOpenAccount={() => { closeOverlays(); setShowAccountModal(true); }} onClaimChanged={() => { void fetchCurrentSession().then((r) => setAuthUser(r.user)).catch(() => {}); }} />
            </Suspense>
          </SectionErrorBoundary>
        ) : !showLobby && activeSection === "DATA" ? (
          <SectionErrorBoundary sectionName={t("hub.data")} resetKey="data" onReset={() => setActiveSection("SANDBOX")}>
            <Suspense fallback={<div className="flex-1 bg-lo-deep" />}>
              <DataPage onClose={() => setActiveSection("SANDBOX")} />
            </Suspense>
          </SectionErrorBoundary>
        ) : !showLobby && activeSection === "MATCHUPS" ? (
          <SectionErrorBoundary sectionName={t("drawer.labMatchups")} resetKey="matchups" onReset={() => setActiveSection("SANDBOX")}>
            <Suspense fallback={<div className="flex-1 flex items-center justify-center bg-lo-deep text-xs uppercase tracking-[0.2em] text-lo-gold/70 font-mono">{t("nav.loadingTeamPrep")}</div>}>
              <LadderMatchupsModal onClose={() => setActiveSection("SANDBOX")} allChampions={champions} />
            </Suspense>
          </SectionErrorBoundary>
        ) : !showLobby && activeSection !== "SANDBOX" ? (
          <SectionErrorBoundary
            sectionName={t("app.teamPrepSection")}
            resetKey={activeSection}
            onReset={() => setActiveSection("SANDBOX")}
          >
            <Suspense
              fallback={
                <div className="flex-1 flex items-center justify-center bg-lo-deep text-xs uppercase tracking-[0.2em] text-lo-gold/70 font-mono">
                  {t("nav.loadingTeamPrep")}
                </div>
              }
            >
              <TeamPrepWorkspace
                activeSection={activeSection}
                workspace={teamPrepWorkspace}
                champions={champions}
                currentSandboxDraft={draft}
                sandboxSessionId={sandboxSessionId}
                onSelectSection={(sec) => setActiveSection(sec)}
                onUpdateWorkspace={setTeamPrepWorkspace}
                onLaunchGameInSandbox={handleLaunchSeriesGameInSandbox}
                onOpenAccount={() => { setAccountModalTab("LOGIN"); setShowAccountModal(true); }}
                sharedSyncStatus={sharedSync.status}
              />
            </Suspense>
          </SectionErrorBoundary>
        ) : showLobby ? (
          <SectionErrorBoundary
            sectionName="Sala de Draft"
            resetKey="lobby"
            onReset={() => setShowLobby(false)}
          >
          <div className="flex-1 overflow-y-auto p-4 lg:p-12 flex items-center justify-center bg-[#0a0a0c] bg-[radial-gradient(ellipse_at_top,_var(--tw-gradient-stops))] from-lo-gold/10 via-[#0a0a0c] to-[#050507]">
            <motion.div
              initial={{ opacity: 0, y: 15 }}
              animate={{ opacity: 1, y: 0 }}
              className="max-w-4xl w-full bg-lo-deep/95 border-2 border-lo-gold/20 p-6 lg:p-12 rounded-3xl backdrop-blur-md shadow-[0_0_50px_rgba(0,0,0,0.8)] relative overflow-hidden"
            >
              <div className="absolute top-0 right-0 w-80 h-80 bg-[radial-gradient(circle_at_top_right,_var(--tw-gradient-stops))] from-lo-gold/10 via-transparent to-transparent pointer-events-none opacity-60" />
              <div className="absolute -bottom-10 -left-10 w-96 h-96 bg-[radial-gradient(circle_at_bottom_left,_var(--tw-gradient-stops))] from-lo-blue/5 via-transparent to-transparent pointer-events-none opacity-40" />

              <div className="absolute top-3 left-3 w-4 h-4 border-t-2 border-l-2 border-lo-gold/25" />
              <div className="absolute top-3 right-3 w-4 h-4 border-t-2 border-r-2 border-lo-gold/25" />
              <div className="absolute bottom-3 left-3 w-4 h-4 border-b-2 border-l-2 border-lo-gold/25" />
              <div className="absolute bottom-3 right-3 w-4 h-4 border-b-2 border-r-2 border-lo-gold/25" />

              <div className="text-center mb-8 relative">
                <div className="inline-flex items-center gap-2 px-3 py-1 bg-lo-gold/5 border border-lo-gold/20 rounded-full mb-3 shadow-[0_0_15px_rgba(155, 140, 255,0.1)]">
                  <Trophy className="w-3.5 h-3.5 text-lo-gold" />
                  <span className="text-[9px] font-bold uppercase tracking-[0.25em] text-lo-gold">
                    Configuración de Sala
                  </span>
                </div>
                <h2 className="text-2xl lg:text-4xl font-serif italic text-lo-gold tracking-tight mb-2">
                  Sala de Preparación Táctica
                </h2>
                <p className="text-[10px] text-lo-silver/80 uppercase tracking-[0.2em] font-mono">
                  {t("app.configureMode")}
                </p>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-6 lg:gap-8 mb-8">
                <div className="space-y-4">
                  <div className="flex items-center gap-2 pb-2 border-b border-lo-border/40">
                    <div className="w-1.5 h-1.5 rounded-full bg-lo-gold" />
                    <label className="text-[10px] font-bold uppercase tracking-widest text-lo-silver">
                      1. Selecciona Modo de Draft
                    </label>
                  </div>
                  <div className="space-y-4">
                    <button
                      onClick={() => setSelectedFormat("TOURNAMENT")}
                      className={`w-full text-left p-4 rounded-2xl border transition-all relative overflow-hidden group ${
                        selectedFormat === "TOURNAMENT"
                          ? "border-lo-gold bg-lo-gold/10 shadow-[0_0_20px_rgba(155, 140, 255,0.15)] ring-1 ring-lo-gold/30"
                          : "border-white/5 bg-white/5 hover:border-white/10 hover:bg-white/10"
                      }`}
                    >
                      <div className="flex items-center gap-3 mb-2">
                        <div
                          className={`p-2 rounded-xl transition-colors ${selectedFormat === "TOURNAMENT" ? "bg-lo-gold/20 text-lo-gold" : "bg-white/5 text-lo-silver"}`}
                        >
                          <Sword className="w-4 h-4" />
                        </div>
                        <div>
                          <h4 className="text-xs font-bold uppercase tracking-wider text-lo-beige">
                            Draft de Torneo
                          </h4>
                          <span className="text-[8px] text-[#00a3db] uppercase font-mono font-bold">
                            Formato Oficial 10 Bans
                          </span>
                        </div>
                      </div>
                      <p className="text-[10px] text-lo-silver/70 leading-relaxed font-serif italic">
                        Flujo competitivo oficial de League of Legends desde el turno 0 contra el Coach IA.
                      </p>
                    </button>

                    <div
                      role="button"
                      tabIndex={0}
                      onClick={() => setSelectedFormat("SCENARIO")}
                      onKeyDown={(e) => {
                        if (e.key === "Enter" || e.key === " ") {
                          e.preventDefault();
                          setSelectedFormat("SCENARIO");
                        }
                      }}
                      className={`w-full text-left p-4 rounded-2xl border transition-all relative overflow-hidden group cursor-pointer select-none ${
                        selectedFormat === "SCENARIO"
                          ? "border-lo-gold bg-lo-gold/10 shadow-[0_0_20px_rgba(155, 140, 255,0.15)] ring-1 ring-lo-gold/30"
                          : "border-white/5 bg-white/5 hover:border-white/10 hover:bg-white/10"
                      }`}
                    >
                      <div className="flex items-center gap-3 mb-2">
                        <div
                          className={`p-2 rounded-xl transition-colors ${selectedFormat === "SCENARIO" ? "bg-lo-gold/20 text-lo-gold" : "bg-white/5 text-lo-silver"}`}
                        >
                          <Trophy className="w-4 h-4" />
                        </div>
                        <div>
                          <h4 className="text-xs font-bold uppercase tracking-wider text-lo-beige">
                            Desafío de Escenarios Tácticos
                          </h4>
                          <span className="text-[8px] text-lo-gold uppercase font-mono font-bold">
                            Resolución Situacional
                          </span>
                        </div>
                      </div>
                      <p className="text-[10px] text-lo-silver/70 leading-relaxed font-serif italic">
                        {t("app.scenarioBlurb")}
                      </p>
                      <div className="mt-3 pt-2 border-t border-white/5 flex items-center justify-between">
                        <span className="text-[9px] text-lo-silver/75">
                          {tacticalHistory.length} decisiones registradas
                        </span>
                      </div>
                    </div>

                  </div>
                </div>

                <div className="space-y-4">
                  <div className="flex items-center gap-2 pb-2 border-b border-lo-border/40">
                    <div className="w-1.5 h-1.5 rounded-full bg-lo-gold" />
                    <label className="text-[10px] font-bold uppercase tracking-widest text-lo-silver">
                      2. Elige Lado y Parámetros
                    </label>
                  </div>
                  <Suspense fallback={<div className="py-6 text-center text-xs text-lo-silver font-mono">Cargando opciones...</div>}>
                    <LobbyOptionsPanel selectedFormat={selectedFormat} selectedScenarioType={selectedScenarioType} selectedSide={selectedSide} setSelectedScenarioType={setSelectedScenarioType} setSelectedSide={setSelectedSide} />
                  </Suspense>
                </div>
              </div>

              <button
                onClick={() => champions.length && startNewDraft(champions)}
                disabled={loading}
                id="start-session-btn" className="w-full py-4 bg-lo-gold text-lo-deep font-black uppercase tracking-[0.2em] text-xs rounded-2xl hover:bg-white transition-all active:scale-95 flex items-center justify-center gap-3 group relative overflow-hidden disabled:opacity-50"
              >
                <div className="absolute inset-0 bg-gradient-to-r from-transparent via-white/25 to-transparent -translate-x-full group-hover:animate-shine" />
                {loading ? (
                  <span className="flex items-center gap-2">
                    <span className="w-4 h-4 border-2 border-lo-deep border-t-transparent rounded-full animate-spin" />
                    INICIANDO SALA DE DRAFT...
                  </span>
                ) : (
                  <>
                    INICIAR SESIÓN DE DRAFT
                    <ChevronRight className="w-4 h-4 lg:w-5 lg:h-5 group-hover:translate-x-1.5 transition-transform" />
                  </>
                )}
              </button>

            </motion.div>
          </div>
          </SectionErrorBoundary>
        ) : (
          <SectionErrorBoundary
            sectionName="Tablero de Draft"
            resetKey={draft?.turnIndex ?? 0}
            onReset={() => {
              setPreviewChamp(null);
              setEvaluation(null);
              setShowCompPanel(false);
            }}
          >
          <>
            {/* Mobile-only Team Status Bar */}
            <div className="lg:hidden flex flex-col border-b border-lo-border/50 bg-lo-deep shadow-lg z-20 shrink-0">
              <div className="flex border-b border-lo-border/30">
                <div
                  className={`flex-1 p-2 border-r border-lo-border/30 transition-colors ${isPlayerTurn && currentTurn?.side === "BLUE" ? "bg-lo-blue/10 shadow-[inner_0_0_10px_rgba(0,163,219,0.2)]" : currentTurn?.side === "BLUE" ? "bg-lo-blue/5" : ""}`}
                >
                  <div className="flex items-center gap-1 mb-1.5">
                    <div
                      className={`w-1 h-1 rounded-full bg-lo-blue ${currentTurn?.side === "BLUE" ? "shadow-[0_0_8px_#00a3db] animate-pulse" : "opacity-20"}`}
                    />
                    <span className="text-[8px] font-black uppercase text-lo-blue tracking-widest">
                      EQUIPO AZUL
                    </span>
                    {isPlayerTurn && currentTurn?.side === "BLUE" && (
                      <span className="text-[6px] font-bold text-lo-gold animate-pulse ml-auto">
                        TU TURNO
                      </span>
                    )}
                    {isAiThinking && currentTurn?.side === "BLUE" && (
                      <span className="text-[6px] font-bold text-lo-red animate-pulse ml-auto">
                        PENSANDO...
                      </span>
                    )}
                  </div>
                  <div className="flex gap-1">
                    {getOrderedPicks(
                      draft?.bluePicks || [],
                      (isCompetitiveMode || (!isBuilderMode && !isDraftComplete)) &&
                        draft?.playerSide !== "BLUE",
                    ).map((slot, i) => {
                      const isHiddenEnemy =
                        (isCompetitiveMode || (!isBuilderMode && !isDraftComplete)) &&
                        draft?.playerSide !== "BLUE";
                      return (
                        <button
                          type="button"
                          key={slot.championId ? `m-blue-${slot.championId}` : `m-blue-empty-${slot.role || i}-${i}`}
                          aria-label={
                            slot.championId
                              ? `Pick Azul ${i + 1}: ${slot.championId}`
                              : `Seleccionar espacio Pick Azul ${i + 1}${slot.role ? ` (${slot.role})` : ""}`
                          }
                          onClick={() => {
                            if (isBuilderMode) {
                              setDraft((prev) =>
                                prev ? { ...prev, playerSide: "BLUE" } : null,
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
                          className={`flex-1 min-w-0 max-w-[36px] h-9 rounded border overflow-hidden flex items-center justify-center transition-all ${activeSlot?.type === "PICK" && activeSlot.role === slot.role && activeSlot.side === "BLUE" ? "border-lo-gold shadow-[0_0_10px_rgba(155, 140, 255,0.6)] bg-lo-gold/20 scale-110" : "border-white/5 bg-lo-border/20"}`}
                        >
                          {slot.championId ? (
                            <img
                              key={slot.championId}
                              src={getChampIconUrl(slot.championId)}
                              alt={slot.championId}
                              referrerPolicy="no-referrer"
                              onError={(e) => handleChampIconError(e, slot.championId!)}
                              className="w-full h-full object-cover"
                            />
                          ) : (
                            <div className="text-[8px] font-bold text-lo-silver/75">
                              {isDraftComplete && !isHiddenEnemy
                                ? slot.role
                                  ? slot.role[0]
                                  : "?"
                                : i + 1}
                            </div>
                          )}
                        </button>
                      );
                    })}
                  </div>
                </div>
                <div
                  className={`flex-1 p-2 transition-colors ${isPlayerTurn && currentTurn?.side === "RED" ? "bg-lo-red/10 shadow-[inner_0_0_10px_rgba(238,90,90,0.2)]" : currentTurn?.side === "RED" ? "bg-lo-red/5" : ""}`}
                >
                  <div className="flex items-center gap-1 mb-1.5 justify-end">
                    {isPlayerTurn && currentTurn?.side === "RED" && (
                      <span className="text-[6px] font-bold text-lo-gold animate-pulse mr-auto">
                        TU TURNO
                      </span>
                    )}
                    {isAiThinking && currentTurn?.side === "RED" && (
                      <span className="text-[6px] font-bold text-lo-red animate-pulse mr-auto">
                        PENSANDO...
                      </span>
                    )}
                    <span className="text-[8px] font-black uppercase text-lo-red tracking-widest">
                      EQUIPO ROJO
                    </span>
                    <div
                      className={`w-1 h-1 rounded-full bg-lo-red ${currentTurn?.side === "RED" ? "shadow-[0_0_8px_#ee5a5a] animate-pulse" : "opacity-20"}`}
                    />
                  </div>
                  <div className="flex gap-1 justify-end">
                    {getOrderedPicks(
                      draft?.redPicks || [],
                      (isCompetitiveMode || (!isBuilderMode && !isDraftComplete)) &&
                        draft?.playerSide !== "RED",
                    ).map((slot, i) => {
                      const isHiddenEnemy =
                        (isCompetitiveMode || (!isBuilderMode && !isDraftComplete)) &&
                        draft?.playerSide !== "RED";
                      return (
                        <button
                          type="button"
                          key={slot.championId ? `m-red-${slot.championId}` : `m-red-empty-${slot.role || i}-${i}`}
                          aria-label={
                            slot.championId
                              ? `Pick Rojo ${i + 1}: ${slot.championId}`
                              : `Seleccionar espacio Pick Rojo ${i + 1}${slot.role ? ` (${slot.role})` : ""}`
                          }
                          onClick={() => {
                            if (isBuilderMode) {
                              setDraft((prev) =>
                                prev ? { ...prev, playerSide: "RED" } : null,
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
                          className={`flex-1 min-w-0 max-w-[36px] h-9 rounded border overflow-hidden flex items-center justify-center transition-all ${activeSlot?.type === "PICK" && activeSlot.role === slot.role && activeSlot.side === "RED" ? "border-lo-gold shadow-[0_0_10px_rgba(155, 140, 255,0.6)] bg-lo-gold/20 scale-110" : "border-white/5 bg-lo-border/20"}`}
                        >
                          {slot.championId ? (
                            <img
                              key={slot.championId}
                              src={getChampIconUrl(slot.championId)}
                              alt={slot.championId}
                              referrerPolicy="no-referrer"
                              onError={(e) => handleChampIconError(e, slot.championId!)}
                              className="w-full h-full object-cover"
                            />
                          ) : (
                            <div className="text-[8px] font-bold text-lo-silver/75">
                              {isDraftComplete && !isHiddenEnemy
                                ? slot.role
                                  ? slot.role[0]
                                  : "?"
                                : i + 1}
                            </div>
                          )}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>

              <div className="h-1 w-full bg-lo-border/20">
                <motion.div
                  className={`h-full ${currentTurn?.side === "BLUE" ? "bg-lo-blue shadow-[0_0_10px_#00a3db]" : "bg-lo-red shadow-[0_0_10px_#ee5a5a]"}`}
                  initial={{ width: 0 }}
                  animate={{
                    width: `${((draft?.turnIndex || 0) / DRAFT_ORDER.length) * 100}%`,
                  }}
                />
              </div>
            </div>

<BlueTeamAside activeSlot={activeSlot} champions={champions} currentTurn={currentTurn} draft={draft} enemyConstraintMap={enemyConstraintMap} getOrderedPicks={getOrderedPicks} handleClearSlot={handleClearSlot} isAiThinking={isAiThinking} isBuilderMode={isBuilderMode} isCompetitiveMode={isCompetitiveMode} isDraftComplete={isDraftComplete} previewChamp={previewChamp} scenario={scenario} setActiveSlot={setActiveSlot} setDraft={setDraft} swapChampionRole={swapChampionRole} toggleRoleConfirmed={toggleRoleConfirmed} />

            <section className="flex-1 flex flex-col min-h-0 overflow-hidden relative bg-[radial-gradient(circle_at_center,_rgba(0,163,219,0.03)_0%,_transparent_70%)]">
              {/* Global Ban Bar */}
              <div className="min-h-[3.5rem] lg:min-h-[4rem] border-b border-lo-border/50 bg-lo-deep/40 backdrop-blur-sm flex flex-col lg:flex-row items-center justify-between px-4 lg:px-8 py-2 lg:py-0 shrink-0 shadow-inner gap-2 lg:gap-0">
                <div className="flex items-center gap-2 w-full lg:w-auto">
                  <span className="text-[7px] lg:text-[9px] font-black uppercase tracking-[0.2em] text-lo-blue px-2 lg:px-3 py-1 bg-lo-blue/10 rounded-full border border-lo-blue/20 whitespace-nowrap shrink-0">
                    Bans Azul
                  </span>
                  <div className="flex items-center gap-1 overflow-x-auto no-scrollbar">
                    {Array.from({ length: 5 }).map((_, i) => {
                      const ban = draft?.blueBans[i];
                      const isActive =
                        (isBuilderMode || isCompetitiveMode) &&
                        activeSlot?.type === "BAN" &&
                        activeSlot.index === i &&
                        activeSlot.side === "BLUE";
                      const relations = ban ? getBanRelations(ban, "BLUE") : [];
                      const hasProtection = relations.some(
                        (r) => r.impactType === "PROTECTION",
                      );
                      const hasDenial = relations.some(
                        (r) => r.impactType === "DENIAL",
                      );

                      return (
                        <button
                          type="button"
                          key={`blue-ban-${i}`}
                          aria-label={
                            ban
                              ? t("app.banFilled", { side: t("app.blue"), n: i + 1, champion: ban }) + ((isBuilderMode || isCompetitiveMode) ? " " + t("app.clickToClear") : "")
                              : t("app.banEmpty", { side: t("app.blue"), n: i + 1 })
                          }
                          onClick={() => {
                            if (isBuilderMode) {
                              if (ban) {
                                handleClearBan("BLUE", i);
                              } else {
                                selectActiveSlot("BAN", i, "BLUE");
                              }
                            } else if (isCompetitiveMode && ban) {
                              handleClearBan("BLUE", i);
                            }
                          }}
                          className={`w-8 h-9 lg:w-10 lg:h-10 lol-card overflow-visible border relative group shrink-0 transition-all ${
                            isActive
                              ? "border-lo-red shadow-[0_0_10px_#ee5a5a] scale-110 z-20"
                              : ban
                                ? "grayscale-[0.4] brightness-90 border-white/10 hover:grayscale-0 hover:border-lo-gold"
                                : "border-dashed border-lo-border/20 rounded-lg flex items-center justify-center"
                          }`}
                        >
                          {ban ? (
                            <div className="relative w-full h-full rounded-md overflow-hidden">
                              <img
                                src={getChampIconUrl(ban)}
                                alt={ban}
                                referrerPolicy="no-referrer"
                                onError={(e) => handleChampIconError(e, ban)}
                                className="w-full h-full object-cover"
                              />
                              <div className="absolute inset-x-0 bottom-0 h-0.5 bg-lo-red shadow-[0_0_10px_#ee5a5a]" />

                              {/* Board relation indicators */}
                              <div className="absolute top-0.5 right-0.5 flex gap-0.5 z-20 pointer-events-none">
                                {hasProtection && (
                                  <div
                                    className="w-2 h-2 rounded-full bg-cyan-400 border border-lo-deep"
                                    title={t("app.allyProtection")}
                                  />
                                )}
                                {hasDenial && (
                                  <div
                                    className="w-2 h-2 rounded-full bg-lo-gold border border-lo-deep"
                                    title={t("app.synergyDenial")}
                                  />
                                )}
                              </div>

                              {/* Float-up Tooltip on Hover */}
                              <div className="absolute top-full left-1/2 -translate-x-1/2 mt-2 w-56 bg-lo-border border border-lo-gold/30 rounded-xl p-3 shadow-[0_10px_30px_rgba(0,0,0,0.95)] opacity-0 group-hover:opacity-100 pointer-events-none transition-all duration-300 z-50 text-left backdrop-blur-md">
                                <div className="flex items-center justify-between border-b border-white/5 pb-1 mb-1.5">
                                  <span className="text-[7.5px] font-black text-lo-gold uppercase tracking-[0.2em]">
                                    Impacto del Ban (Hipotético)
                                  </span>
                                  <span className="text-[7px] text-lo-silver/75 uppercase">
                                    {ban}
                                  </span>
                                </div>
                                {relations.length > 0 ? (
                                  <div className="space-y-2 max-h-44 overflow-y-auto no-scrollbar">
                                    {relations.map((r, rIdx) => (
                                      <div
                                        key={rIdx}
                                        className="text-[9px] leading-tight flex flex-col gap-0.5"
                                      >
                                        <div className="flex items-center gap-1.5">
                                          <span
                                            className={`w-1.5 h-1.5 rounded-full shrink-0 ${
                                              r.impactType === "PROTECTION"
                                                ? "bg-cyan-400"
                                                : "bg-lo-gold"
                                            }`}
                                          />
                                          <span
                                            className={
                                              r.impactType === "PROTECTION"
                                                ? "text-cyan-300 font-bold uppercase text-[7.5px]"
                                                : "text-lo-gold font-bold uppercase text-[7.5px]"
                                            }
                                          >
                                            {r.title}
                                          </span>
                                        </div>
                                        <p className="text-[8px] text-lo-silver leading-relaxed font-serif italic pl-3">
                                          {r.description}
                                        </p>
                                      </div>
                                    ))}
                                  </div>
                                ) : (
                                  <p className="text-[8px] text-lo-silver/75 italic font-serif leading-relaxed">
                                    Bloqueo preventivo de fase (sin amenaza directa o combo activo contra las selecciones actuales).
                                  </p>
                                )}
                              </div>
                            </div>
                          ) : (
                            <div className="w-0.5 h-0.5 bg-lo-border/40 rounded-full" />
                          )}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="hidden 2xl:flex flex-col items-center shrink-0 whitespace-nowrap">
                  <div className="text-[10px] font-bold uppercase tracking-[0.5em] text-lo-silver/75">
                    Fase de Bloqueos / Bans
                  </div>
                  <div className="w-24 h-px bg-gradient-to-r from-transparent via-lo-gold/20 to-transparent mt-1" />
                </div>

                <div className="flex flex-row items-center gap-2 w-full lg:w-auto justify-end">
                  <span className="text-[7px] lg:text-[9px] font-black uppercase tracking-[0.2em] text-lo-red px-2 lg:px-3 py-1 bg-lo-red/10 rounded-full border border-lo-red/20 order-2 lg:order-none whitespace-nowrap shrink-0">
                    Bans Rojo
                  </span>
                  <div className="flex flex-row items-center gap-1 overflow-x-auto no-scrollbar">
                    {Array.from({ length: 5 }).map((_, i) => {
                      const ban = draft?.redBans[i];
                      const isActive =
                        (isBuilderMode || isCompetitiveMode) &&
                        activeSlot?.type === "BAN" &&
                        activeSlot.index === i &&
                        activeSlot.side === "RED";
                      const relations = ban ? getBanRelations(ban, "RED") : [];
                      const hasProtection = relations.some(
                        (r) => r.impactType === "PROTECTION",
                      );
                      const hasDenial = relations.some(
                        (r) => r.impactType === "DENIAL",
                      );

                      return (
                        <button
                          type="button"
                          key={`red-ban-${i}`}
                          aria-label={
                            ban
                              ? t("app.banFilled", { side: t("app.red"), n: i + 1, champion: ban }) + ((isBuilderMode || isCompetitiveMode) ? " " + t("app.clickToClear") : "")
                              : t("app.banEmpty", { side: t("app.red"), n: i + 1 })
                          }
                          onClick={() => {
                            if (isBuilderMode) {
                              if (ban) {
                                handleClearBan("RED", i);
                              } else {
                                selectActiveSlot("BAN", i, "RED");
                              }
                            } else if (isCompetitiveMode && ban) {
                              handleClearBan("RED", i);
                            }
                          }}
                          className={`w-8 h-9 lg:w-10 lg:h-10 lol-card overflow-visible border relative group shrink-0 transition-all ${
                            isActive
                              ? "border-lo-red shadow-[0_0_10px_#ee5a5a] scale-110 z-20"
                              : ban
                                ? "grayscale-[0.4] brightness-90 border-white/10 hover:grayscale-0 hover:border-lo-gold"
                                : "border-dashed border-lo-border/20 rounded-lg flex items-center justify-center"
                          }`}
                        >
                          {ban ? (
                            <div className="relative w-full h-full rounded-md overflow-hidden">
                              <img
                                src={getChampIconUrl(ban)}
                                alt={ban}
                                referrerPolicy="no-referrer"
                                onError={(e) => handleChampIconError(e, ban)}
                                className="w-full h-full object-cover"
                              />
                              <div className="absolute inset-x-0 bottom-0 h-0.5 bg-lo-red shadow-[0_0_10px_#ee5a5a]" />

                              {/* Board relation indicators */}
                              <div className="absolute top-0.5 right-0.5 flex gap-0.5 z-20 pointer-events-none">
                                {hasProtection && (
                                  <div
                                    className="w-2 h-2 rounded-full bg-cyan-400 border border-lo-deep"
                                    title={t("app.allyProtection")}
                                  />
                                )}
                                {hasDenial && (
                                  <div
                                    className="w-2 h-2 rounded-full bg-lo-gold border border-lo-deep"
                                    title={t("app.synergyDenial")}
                                  />
                                )}
                              </div>

                              {/* Float-up Tooltip on Hover */}
                              <div className="absolute top-full left-1/2 -translate-x-1/2 mt-2 w-56 bg-lo-border border border-lo-gold/30 rounded-xl p-3 shadow-[0_10px_30px_rgba(0,0,0,0.95)] opacity-0 group-hover:opacity-100 pointer-events-none transition-all duration-300 z-50 text-left backdrop-blur-md">
                                <div className="flex items-center justify-between border-b border-white/5 pb-1 mb-1.5">
                                  <span className="text-[7.5px] font-black text-lo-gold uppercase tracking-[0.2em]">
                                    Impacto del Ban (Hipotético)
                                  </span>
                                  <span className="text-[7px] text-lo-silver/75 uppercase">
                                    {ban}
                                  </span>
                                </div>
                                {relations.length > 0 ? (
                                  <div className="space-y-2 max-h-44 overflow-y-auto no-scrollbar">
                                    {relations.map((r, rIdx) => (
                                      <div
                                        key={rIdx}
                                        className="text-[9px] leading-tight flex flex-col gap-0.5"
                                      >
                                        <div className="flex items-center gap-1.5">
                                          <span
                                            className={`w-1.5 h-1.5 rounded-full shrink-0 ${
                                              r.impactType === "PROTECTION"
                                                ? "bg-cyan-400"
                                                : "bg-lo-gold"
                                            }`}
                                          />
                                          <span
                                            className={
                                              r.impactType === "PROTECTION"
                                                ? "text-cyan-300 font-bold uppercase text-[7.5px]"
                                                : "text-lo-gold font-bold uppercase text-[7.5px]"
                                            }
                                          >
                                            {r.title}
                                          </span>
                                        </div>
                                        <p className="text-[8px] text-lo-silver leading-relaxed font-serif italic pl-3">
                                          {r.description}
                                        </p>
                                      </div>
                                    ))}
                                  </div>
                                ) : (
                                  <p className="text-[8px] text-lo-silver/75 italic font-serif leading-relaxed">
                                    Bloqueo preventivo de fase (sin amenaza directa o combo activo contra las selecciones actuales).
                                  </p>
                                )}
                              </div>
                            </div>
                          ) : (
                            <div className="w-0.5 h-0.5 bg-lo-border/40 rounded-full" />
                          )}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>

              <div className="flex-1 overflow-y-auto overflow-x-hidden custom-scrollbar p-3 lg:p-8 min-h-0">
                {showCompPanel && (
                  <Suspense fallback={<div className="py-8 text-center text-xs font-mono text-lo-gold/70">{t("app.loadingComp")}</div>}>
                    <CompositionAnalysisPanel champions={champions} compositionAnalysis={compositionAnalysis} draft={draft} handleFetchLearningSummary={handleFetchLearningSummary} isAnalyzingComp={isAnalyzingComp} setShowCompPanel={setShowCompPanel} setShowDraftReplay={setShowDraftReplay} showCompPanel={showCompPanel} startNewDraft={startNewDraft} />
                  </Suspense>
                )}

                {isBuilderMode && !builderGuideHidden && (
                  <div className="mb-6 max-w-4xl mx-auto w-full px-4 lg:px-0">
                    <div className="bg-lo-deep/60 border border-white/10 rounded-2xl p-1 backdrop-blur-md flex flex-col lg:flex-row gap-6">
                      <div className="flex-1 rounded-xl p-4 flex flex-col justify-center">
                        <div className="flex items-center gap-3 mb-3">
                          <Sword className="w-4 h-4 text-lo-gold" />
                          <span className="text-[10px] font-bold uppercase tracking-widest text-lo-gold">
                            Guía del Constructor Libre
                          </span>
                          <button
                            type="button"
                            data-testid="builder-guide-dismiss"
                            onClick={() => { try { localStorage.setItem("dm_builder_guide_hidden", "1"); } catch { /* sin almacenamiento */ } setBuilderGuideHidden(true); }}
                            className="ml-auto text-[10px] text-lo-silver underline cursor-pointer hover:text-white"
                          >
                            {t("app.guideDismiss")}
                          </button>
                        </div>
                        <ul className="space-y-2">
                          <li className="flex items-start gap-2 text-[10px] text-lo-silver/80">
                            <div className="w-1 h-1 rounded-full bg-lo-gold mt-1.5 shrink-0" />
                            <span>
                              Selecciona cualquier espacio{" "}
                              <span className="text-lo-gold">Azul</span> o{" "}
                              <span className="text-lo-red">Rojo</span> en las columnas laterales para enfocarlo.
                            </span>
                          </li>
                          <li className="flex items-start gap-2 text-[10px] text-lo-silver/80">
                            <div className="w-1 h-1 rounded-full bg-lo-gold mt-1.5 shrink-0" />
                            <span>
                              Pulsa en <span className="text-lo-red">Bans</span> en la barra superior para simular bloqueos dirigidos.
                            </span>
                          </li>
                          <li className="flex items-start gap-2 text-[10px] text-lo-silver/80">
                            <div className="w-1 h-1 rounded-full bg-lo-gold mt-1.5 shrink-0" />
                            <span>
                              {t("app.decisionBlurb")}
                            </span>
                          </li>
                        </ul>
                      </div>
                    </div>
                  </div>
                )}

                {scenario &&
                  !previewChamp &&
                  !evaluation &&
                  !evaluating &&
                  !showCompPanel &&
                  !isBuilderMode && (
                    <div className="mb-6 max-w-2xl mx-auto p-4 lg:p-0">
                      <div
                        className={`p-4 rounded-xl backdrop-blur-sm border ${
                          isScenarioComplete
                            ? "bg-lo-gold/10 border-lo-gold/40 shadow-[0_0_25px_rgba(155, 140, 255,0.15)]"
                            : "bg-lo-border/40 border-lo-gray/30"
                        }`}
                      >
                        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                          <div className="flex-1 min-w-0">
                            <div className="flex flex-wrap items-center gap-2 mb-2">
                              <span
                                className={`text-[8px] font-bold uppercase tracking-widest px-2 py-0.5 rounded ${
                                  isScenarioComplete
                                    ? "bg-lo-gold text-lo-deep font-bold"
                                    : "bg-lo-gold/10 border border-lo-gold/30 text-lo-gold"
                                }`}
                              >
                                {isScenarioComplete
                                  ? t("app.challengeDone")
                                  : t("app.challenge")}
                              </span>
                              <h2 className="text-sm lg:text-xl font-serif italic text-lo-gold tracking-tight">
                                {scenario.title}
                              </h2>
                            </div>
                            <p className="text-lo-silver text-[10px] lg:text-xs leading-relaxed mb-3">
                              {scenario.description}
                            </p>

                            <Suspense fallback={null}>
                              <ScenarioCompleteSummary champions={champions} draft={draft} handleContinueScenarioDraft={handleContinueScenarioDraft} isScenarioComplete={isScenarioComplete} scenario={scenario} scenarioEvaluationRecord={scenarioEvaluationRecord} setEvaluation={setEvaluation} setShowLobby={setShowLobby} setShowTacticalProgressModal={setShowTacticalProgressModal} startNewDraft={startNewDraft} tacticalHistory={tacticalHistory} />
                            </Suspense>
                          </div>
                          <div className="flex items-center gap-2 shrink-0">
                            <button
                              id="open-tactical-progress-banner-btn"
                              onClick={() => setShowTacticalProgressModal(true)}
                              className="px-2.5 py-1 bg-white/5 hover:bg-white/10 border border-white/10 text-lo-silver text-[9px] font-bold uppercase tracking-wider rounded-lg transition-all flex items-center gap-1"
                              title={t("app.viewProgress")}
                            >
                              <TrendingUp className="w-3 h-3 text-lo-gold" />
                              {t("app.progress", { n: tacticalHistory.length })}
                            </button>
                            {!isScenarioComplete && (
                              <button
                                type="button"
                                onClick={() => setScenario(null)}
                                aria-label={t("app.closeScenario")}
                                className="p-1.5 hover:bg-white/5 rounded text-lo-silver/75 hover:text-lo-beige"
                                title="Cerrar Escenario"
                              >
                                <XCircle className="w-4 h-4" />
                              </button>
                            )}
                          </div>
                        </div>
                      </div>
                    </div>
                  )}

                <AnimatePresence mode="wait">
<ChampionPreviewBar activeSlot={activeSlot} draft={draft} evaluating={evaluating} evaluation={evaluation} goalValidationError={goalValidationError} handleLockIn={handleLockIn} isBuilderMode={isBuilderMode} isCompetitiveMode={isCompetitiveMode} isPickType={isPickType} pendingRoleSwap={pendingRoleSwap} previewChamp={previewChamp} previewSide={previewSide} previewTurnType={previewTurnType} setActiveSlot={setActiveSlot} setPendingRoleSwap={setPendingRoleSwap} setPreviewChamp={setPreviewChamp} setSelectedCodexChamp={setSelectedCodexChamp} />
                </AnimatePresence>

<DraftBoardMain competitiveNextTurn={competitiveNextTurn} guidedNextTurn={guidedNextTurn} activeRoleFilter={activeRoleFilter} activeSlot={activeSlot} activeTab={activeTab} champions={champions} currentTurn={currentTurn} decisionTeamPrepContext={decisionTeamPrepContext} draft={draft} enterCompetitiveMode={enterCompetitiveMode} evaluating={evaluating} evaluation={evaluation} filteredChampions={filteredChampions} gridChampSynergies={gridChampSynergies} handleChampClick={handleChampClick} handleDetachSeriesFromSandbox={handleDetachSeriesFromSandbox} handleSaveCurrentDraftToHistory={handleSaveCurrentDraftToHistory} isAiThinking={isAiThinking} isBanPhase={isBanPhase} isBuilderMode={isBuilderMode} isCompetitiveMode={isCompetitiveMode} isDraftComplete={isDraftComplete} isPlayerTurn={isPlayerTurn} justSavedHistoryMsg={justSavedHistoryMsg} lastPickEvolution={lastPickEvolution} liveBlueStrategicState={liveBlueStrategicState} liveRedStrategicState={liveRedStrategicState} masteryAware={masteryAware} previewChamp={previewChamp} sandboxPrepContext={sandboxPrepContext} searchTerm={searchTerm} gridSort={gridSort} setGridSort={setGridSort} gridSortDesc={gridSortDesc} setGridSortDesc={setGridSortDesc} setActiveRoleFilter={setActiveRoleFilter} setActiveSection={setActiveSection} setActiveSlot={setActiveSlot} setActiveTab={setActiveTab} setPendingRoleSwap={setPendingRoleSwap} setPreviewChamp={setPreviewChamp} setSearchTerm={setSearchTerm} setSelectedCodexChamp={setSelectedCodexChamp} setShowConfig={setShowConfig} setShowSynergyOverlay={setShowSynergyOverlay} showSynergyOverlay={showSynergyOverlay} teammateIds={teammateIds} toggleMasteryAware={toggleMasteryAware} />

                {evaluating && (
                  <div className="flex-1 flex flex-col items-center justify-center">
                    <motion.div
                      animate={{ rotate: 360, scale: [1, 1.2, 1] }}
                      transition={{ duration: 3, repeat: Infinity }}
                      className="w-32 h-32 relative flex items-center justify-center p-8 bg-lo-gold/10 border border-lo-gold/30 rounded-full mb-8 shadow-[0_0_50px_rgba(155, 140, 255,0.2)]"
                    >
                      <Brain className="w-16 h-16 text-lo-gold" />
                    </motion.div>
                    <div className="text-center">
                      <h3 className="text-2xl font-serif italic text-lo-gold mb-3">
                        Evaluación Táctica de IA
                      </h3>
                      <p className="text-lo-silver font-mono text-xs tracking-[0.3em] uppercase">
                        Calculando Probabilidad Táctica...
                      </p>
                    </div>
                  </div>
                )}

                {evaluation && (
                  <Suspense fallback={<div className="py-12 text-center text-xs font-mono text-lo-gold/70">{t("app.loadingEval")}</div>}>
                    <ScenarioEvaluationPanel debateResponse={debateResponse} debateText={debateText} draft={draft} evaluating={evaluating} evaluation={evaluation} handleContinueScenarioDraft={handleContinueScenarioDraft} handleDebateSubmit={handleDebateSubmit} handleInspectScenarioBoard={handleInspectScenarioBoard} handleNewScenarioFromEvaluation={handleNewScenarioFromEvaluation} handleRetryDilemma={handleRetryDilemma} handleRetryEvaluation={handleRetryEvaluation} isDebating={isDebating} proceedAfterEvaluation={proceedAfterEvaluation} scenario={scenario} selectedChamp={selectedChamp} setDebateText={setDebateText} setEvaluation={setEvaluation} setSelectedChamp={setSelectedChamp} setShowLobby={setShowLobby} />
                  </Suspense>
                )}
              </div>
            </section>

<RedTeamAside activeSlot={activeSlot} champions={champions} currentTurn={currentTurn} draft={draft} enemyConstraintMap={enemyConstraintMap} getOrderedPicks={getOrderedPicks} handleClearSlot={handleClearSlot} isAiThinking={isAiThinking} isBuilderMode={isBuilderMode} isCompetitiveMode={isCompetitiveMode} isDraftComplete={isDraftComplete} previewChamp={previewChamp} scenario={scenario} setActiveSlot={setActiveSlot} setDraft={setDraft} swapChampionRole={swapChampionRole} toggleRoleConfirmed={toggleRoleConfirmed} />
          </>
          </SectionErrorBoundary>
        )}
      </main>

      <SectionErrorBoundary
        sectionName="Ventanas y Laboratorios"
        compact
        onReset={() => {
          setShowConfig(false);
          setSelectedCodexChamp(null);
          setShowPractice(false);
          setShowLearningModal(false);
          setShowTacticalProgressModal(false);
          setShowMechanicalLab(false);
          setShowCounterpickLab(false);
          setShowCompBuilderLab(false);
          setShowDraftReplay(false);
          setShowAccountModal(false);
          setMigrationState(null);
        }}
      >
      {showConfig && (
        <Suspense fallback={null}>
          <SettingsModal
            activeSection={activeSection} autoBanSearchTerm={autoBanSearchTerm} champions={champions} comfortSearchTerm={comfortSearchTerm}
            draft={draft} draftHistory={draftHistory} enterCompetitiveMode={enterCompetitiveMode} handleAnalyzeComp={handleAnalyzeComp}
            handleAutoFillRandom={handleAutoFillRandom} handleFetchLearningSummary={handleFetchLearningSummary} handleUndo={handleUndo}
            isBuilderMode={isBuilderMode} isCompetitiveMode={isCompetitiveMode} offlineMode={offlineMode}
            setAutoBanSearchTerm={setAutoBanSearchTerm} setComfortSearchTerm={setComfortSearchTerm} setShareNote={setShareNote}
            setShowConfig={setShowConfig} setShowDraftReplay={setShowDraftReplay} setShowPractice={setShowPractice} setUserSettings={setUserSettings}
            shareNote={shareNote} showConfig={showConfig} showLobby={showLobby} toggleBuilderMode={toggleBuilderMode} toggleOfflineMode={toggleOfflineMode} userSettings={userSettings}
            canInstallApp={pwa.canInstall}
            onInstallApp={() => void pwa.triggerInstall()}
            onOpenDiagnostics={() => setShowDiagnostics(true)}
          />
        </Suspense>
      )}

      <Suspense fallback={null}>
        <AnimatePresence>
          {selectedCodexChamp && (
            <CodexModal
              champion={selectedCodexChamp}
              allChampions={champions}
              onClose={() => setSelectedCodexChamp(null)}
              onSelectAsDraft={
                (isBuilderMode || isCompetitiveMode) &&
                !sandboxPrepContext.fearlessLockedLowerSet.has(selectedCodexChamp.id.toLowerCase())
                  ? (c) => handleChampClick(c)
                  : undefined
              }
              canDraft={
                (isBuilderMode || isCompetitiveMode) &&
                !sandboxPrepContext.fearlessLockedLowerSet.has(selectedCodexChamp.id.toLowerCase())
              }
            />
          )}
        </AnimatePresence>

        {showPractice && (
          <PracticeChallengeModal isOpen={showPractice} onClose={() => setShowPractice(false)} champions={champions} />
        )}

        {/* Post-Draft Learning Summary Modal */}
        {showLearningModal && (
          <DraftLearningSummaryModal
            isOpen={showLearningModal}
            isLoading={isGeneratingSummary && !learningSummary}
            summary={learningSummary}
            history={userDecisionLogs}
            timeline={draft?.timeline}
            onClose={() => setShowLearningModal(false)}
            onStartNewDraft={() => {
              setShowLearningModal(false);
              if (champions.length) startNewDraft(champions);
            }}
          />
        )}

        {/* Longitudinal Tactical Decision Progress Modal */}
        {showTacticalProgressModal && (
          <TacticalProgressModal
            isOpen={showTacticalProgressModal}
            onClose={() => setShowTacticalProgressModal(false)}
            history={tacticalHistory}
            onClearHistory={handleClearTacticalHistory}
          />
        )}

        {/* Competitive Training Labs & Draft Replay */}
        {showMechanicalLab && (
          <MechanicalLabModal
            isOpen={showMechanicalLab}
            onClose={() => setShowMechanicalLab(false)}
            allChampions={champions}
          />
        )}


        {showCounterpickLab && (
          <CounterpickLabModal
            isOpen={showCounterpickLab}
            onClose={() => setShowCounterpickLab(false)}
            allChampions={champions}
          />
        )}

        {showCompBuilderLab && (
          <CompositionBuilderLabModal
            isOpen={showCompBuilderLab}
            onClose={() => setShowCompBuilderLab(false)}
            allChampions={champions}
            savedCompositions={savedCompositions}
            onSavedCompositionsChange={(list) => {
              setSavedCompositions(list);
              persistSavedComps(list);
            }}
          />
        )}

        {showImportMatch && (
          <ImportMatchModal isOpen={showImportMatch} onClose={() => setShowImportMatch(false)} onImport={handleImportRealMatch} />
        )}
        {showDraftReplay && (
          <DraftReplayModal
            isOpen={showDraftReplay}
            onClose={() => setShowDraftReplay(false)}
            draft={draft}
            decisionLogs={userDecisionLogs}
            allChampions={champions}
          />
        )}
      </Suspense>

      {showDiagnostics && (
        <Suspense fallback={null}>
          <ClientDiagnosticsModal
            isOpen={showDiagnostics}
            onClose={() => setShowDiagnostics(false)}
            isOnline={pwa.isOnline}
            isInstalled={pwa.isInstalled}
          />
        </Suspense>
      )}

      <AuthModalsHost
        showAccountModal={showAccountModal}
        onCloseAccount={() => setShowAccountModal(false)}
        authUser={authUser}
        capabilities={capabilities}
        accountModalTab={accountModalTab}
        initialResetToken={initialResetToken}
        cloudRevision={cloudRevision}
        cloudUpdatedAt={cloudUpdatedAt}
        onAuthenticated={hydrateCloudAfterLogin}
        onUserUpdated={(updated) => setAuthUser(updated)}
        onLoggedOut={() => {
          setAuthUser(null);
          setCloudRevision(null);
          setCloudUpdatedAt(null);
          setMigrationState(null);
          setUserDecisionLogs([]);
          recordedScenarioTurnsRef.current.clear();
          lastSyncedWorkspaceJsonRef.current = null;
          lastSyncedAuxJsonRef.current = null;
          lastSyncedSettingsJsonRef.current = null;
        }}
        migrationState={migrationState}
        teamPrepWorkspace={teamPrepWorkspace}
        tacticalHistory={tacticalHistory}
        savedCompositions={savedCompositions}
        offlineMode={offlineMode}
        onMigrated={(bundle) => {
          applyCloudBundle(bundle);
          setMigrationState(null);
        }}
      />
      </SectionErrorBoundary>

      <PWAUpdateBanner
        needRefresh={pwa.needRefresh}
        isOnline={pwa.isOnline}
        canInstall={pwa.canInstall}
        onUpdate={() => void pwa.updateApp()}
        onDismiss={pwa.dismissUpdate}
        onInstall={() => void pwa.triggerInstall()}
      />

      <style>{`
        .no-scrollbar::-webkit-scrollbar { display: none; }
        .no-scrollbar { -ms-overflow-style: none; scrollbar-width: none; }
        .custom-scrollbar::-webkit-scrollbar { width: 4px; }
        .custom-scrollbar::-webkit-scrollbar-track { background: transparent; }
        .custom-scrollbar::-webkit-scrollbar-thumb { background: rgba(155, 140, 255,0.1); border-radius: 10px; }
        .custom-scrollbar::-webkit-scrollbar-thumb:hover { background: rgba(155, 140, 255,0.2); }
        .animate-spin-slow { animation: spin 10s linear infinite; }
        @keyframes spin { from { transform: rotate(0deg); } to { transform: rotate(360deg); } }
      `}</style>
    </div>
  );
}
