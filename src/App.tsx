/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { decodeDraft, shareUrl, draftSummaryText, renderDraftPng } from "./utils/draftShare";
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
import DecisionInsightCard from "./components/DecisionInsightCard";
import StrategicDraftHud, { LivePickEvolutionRecord } from "./components/StrategicDraftHud";
import { DATA_DRAGON_VERSION } from "./engines/interactions/abilityModels";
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
const CompositionBuilderLabModal = lazy(() => import("./components/CompositionBuilderLabModal"));
const DraftReplayModal = lazy(() => import("./components/DraftReplayModal"));
import SecondaryNavDrawer from "./components/SecondaryNavDrawer";
const TeamPrepWorkspace = lazy(() => import("./components/teamPrep/TeamPrepWorkspace"));
import SandboxPrepStrip from "./components/teamPrep/SandboxPrepStrip";
import AccountModal, { AccountModalInitialTab } from "./components/auth/AccountModal";
import MigrationModal from "./components/auth/MigrationModal";
import { loadSavedComps, persistSavedComps } from "./utils/savedCompsStorage";
import {
  CloudWorkspaceBundle,
  fetchCloudWorkspace,
  fetchCurrentSession,
  migrateLocalWorkspaceToCloud,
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
import { ensureScenarioConsistency } from "./utils/scenarioValidationEngine";

export { getChampRoles };

const ROLES: Role[] = ["TOP", "JUNGLE", "MID", "ADC", "SUPPORT"];

export default function App() {
  const [champions, setChampions] = useState<Champion[]>([]);
  const [loading, setLoading] = useState(true);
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
  const [scenario, setScenario] = useState<any>(null);
  const [draft, _rawSetDraft] = useState<DraftState | null>(null);
  const [draftHistory, setDraftHistory] = useState<DraftState[]>([]);
  const [selectedCodexChamp, setSelectedCodexChamp] = useState<Champion | null>(null);

  const setDraft = React.useCallback((updater: React.SetStateAction<DraftState | null>) => {
    _rawSetDraft((prev) => {
      const next = typeof updater === "function" ? (updater as any)(prev) : updater;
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
  const [activeSection, setActiveSection] = useState<AppSection>("SANDBOX");
  const [secondaryMenuOpen, setSecondaryMenuOpen] = useState(false);
  const [initialTeamPrepLoad] = useState(() => loadTeamPrepWorkspaceWithStatus());
  const [teamPrepWorkspace, setTeamPrepWorkspace] = useState<TeamPrepWorkspaceState>(
    () => initialTeamPrepLoad.workspace,
  );
  const [loadNotice, setLoadNotice] = useState<string | null>(() =>
    initialTeamPrepLoad.status === "RECOVERED_CORRUPT"
      ? "Los datos guardados de Team Prep estaban dañados: se conservó una copia aparte y se inició un workspace vacío."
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

  const cloudHydratingRef = useRef(false);
  const cloudRevisionRef = useRef<number | null>(null);
  cloudRevisionRef.current = cloudRevision;
  const lastSyncedWorkspaceJsonRef = useRef<string | null>(null);
  const lastSyncedAuxJsonRef = useRef<string | null>(null);
  const lastSyncedSettingsJsonRef = useRef<string | null>(null);
  const teamPrepRef = useRef(teamPrepWorkspace);
  teamPrepRef.current = teamPrepWorkspace;
  const tacticalHistoryRef = useRef(tacticalHistory);
  tacticalHistoryRef.current = tacticalHistory;
  const savedCompositionsRef = useRef(savedCompositions);
  savedCompositionsRef.current = savedCompositions;

  const recordedScenarioTurnsRef = useRef<Set<string>>(new Set());
  const isEvaluatingRef = useRef(false);
  const [goalValidationError, setGoalValidationError] = useState<string | null>(null);

  const applyCloudBundle = React.useCallback((bundle: CloudWorkspaceBundle) => {
    cloudHydratingRef.current = true;
    lastSyncedWorkspaceJsonRef.current = JSON.stringify(bundle.workspace);
    lastSyncedAuxJsonRef.current = JSON.stringify({
      tacticalHistory: bundle.tacticalHistory,
      savedCompositions: bundle.savedCompositions,
      autonomousOfflineMode: bundle.autonomousOfflineMode,
    });
    setTeamPrepWorkspace(bundle.workspace);
    setTacticalHistory(bundle.tacticalHistory);
    saveTacticalHistory(bundle.tacticalHistory);
    setSavedCompositions(bundle.savedCompositions);
    persistSavedComps(bundle.savedCompositions);
    setOfflineMode(bundle.autonomousOfflineMode);
    setAutonomousOfflineMode(bundle.autonomousOfflineMode);
    setCloudRevision(bundle.revision);
    setCloudUpdatedAt(bundle.updatedAt);
    queueMicrotask(() => {
      cloudHydratingRef.current = false;
    });
  }, []);

  const applyAuthenticatedUserSettings = React.useCallback((user: AuthUser) => {
    if (
      user.settings &&
      (user.settings.preferredRoles.length > 0 ||
        user.settings.comfortChampions.length > 0 ||
        user.settings.autoBanChampions.length > 0)
    ) {
      cloudHydratingRef.current = true;
      lastSyncedSettingsJsonRef.current = JSON.stringify(user.settings);
      setUserSettings(user.settings);
      queueMicrotask(() => {
        cloudHydratingRef.current = false;
      });
    } else if (user.settings) {
      lastSyncedSettingsJsonRef.current = JSON.stringify(user.settings);
    }
  }, []);

  const hydrateCloudAfterLogin = React.useCallback(
    async (user: AuthUser) => {
      setAuthUser(user);
      applyAuthenticatedUserSettings(user);
      try {
        const bundle = await fetchCloudWorkspace();
        const hasLocal = workspaceHasLocalData(
          teamPrepRef.current,
          tacticalHistoryRef.current,
          savedCompositionsRef.current,
        );
        if (hasLocal) {
          setMigrationState({ isOpen: true, cloudBundle: bundle });
          setCloudRevision(bundle.revision);
          setCloudUpdatedAt(bundle.updatedAt);
        } else {
          applyCloudBundle(bundle);
        }
      } catch {
        // Sin conectividad o BD no configurada: mantiene operación local
      }
    },
    [applyAuthenticatedUserSettings, applyCloudBundle],
  );

  // Hidratación inicial de capacidades, sesión y parámetros de URL (OAuth / RSO / verificación / reset)
  useEffect(() => {
    let active = true;
    const bootstrapAuth = async () => {
      try {
        const search = typeof window !== "undefined" ? new URLSearchParams(window.location.search) : null;
        const resetTokenParam = search?.get("resetToken");
        const verifyEmailTokenParam = search?.get("verifyEmailToken");
        const authErrorParam = search?.get("authError");
        const rsoErrorParam = search?.get("rsoError");
        const rsoClaimedParam = search?.get("rsoClaimed");

        if (search && (resetTokenParam || verifyEmailTokenParam || authErrorParam || rsoErrorParam || rsoClaimedParam)) {
          try {
            window.history.replaceState({}, "", window.location.pathname || "/");
          } catch {
            // noop
          }
        }

        if (resetTokenParam) {
          setInitialResetToken(resetTokenParam);
          setAccountModalTab("RESET");
          setShowAccountModal(true);
        } else if (authErrorParam) {
          setAuthBanner(`Error de autenticación externa: ${authErrorParam}.`);
        } else if (rsoErrorParam) {
          setAuthBanner(`No se pudo completar Riot Sign On (RSO): ${rsoErrorParam}.`);
        } else if (rsoClaimedParam) {
          setAuthBanner("Cuenta Riot verificada oficialmente mediante Riot Sign On (RSO).");
        }

        if (verifyEmailTokenParam) {
          try {
            await verifyEmailWithToken(verifyEmailTokenParam);
            if (active) setAuthBanner("Correo electrónico verificado correctamente.");
          } catch (err: any) {
            if (active) setAuthBanner(err?.message || "El enlace de verificación expiró o ya fue utilizado.");
          }
        }

        const [caps, session] = await Promise.all([
          fetchIntegrationCapabilities().catch(() => getIntegrationCapabilities()),
          fetchCurrentSession().catch(() => ({ authenticated: false, user: null })),
        ]);
        if (!active) return;
        setCapabilities(caps);

        if (session.authenticated && session.user) {
          setAuthUser(session.user);
          applyAuthenticatedUserSettings(session.user);
          try {
            const bundle = await fetchCloudWorkspace();
            if (!active) return;
            const hasLocal = workspaceHasLocalData(
              teamPrepRef.current,
              tacticalHistoryRef.current,
              savedCompositionsRef.current,
            );
            if (!bundle.hasMeaningfulCloudData && hasLocal) {
              setMigrationState({ isOpen: true, cloudBundle: bundle });
              setCloudRevision(bundle.revision);
              setCloudUpdatedAt(bundle.updatedAt);
            } else {
              applyCloudBundle(bundle);
            }
          } catch {
            // noop
          }
        }
      } catch {
        // Offline / test environment: mantener modo local sin errores
      }
    };
    void bootstrapAuth();
    return () => {
      active = false;
    };
  }, [applyAuthenticatedUserSettings, applyCloudBundle]);

  // Sincronización automática debounced de Team Prep Workspace hacia la nube
  useEffect(() => {
    if (!authUser || !capabilities.databaseConfigured) return;
    if (cloudHydratingRef.current || migrationState?.isOpen) return;
    const serialized = JSON.stringify(teamPrepWorkspace);
    if (serialized === lastSyncedWorkspaceJsonRef.current) return;
    const timer = setTimeout(() => {
      if (cloudHydratingRef.current) return;
      saveCloudWorkspace({
        workspace: teamPrepWorkspace,
        expectedRevision: cloudRevisionRef.current ?? undefined,
      })
        .then((bundle) => {
          lastSyncedWorkspaceJsonRef.current = JSON.stringify(bundle.workspace);
          setCloudRevision(bundle.revision);
          setCloudUpdatedAt(bundle.updatedAt);
        })
        .catch((err: any) => {
          if (err?.code === "WORKSPACE_REVISION_CONFLICT" && err?.details?.cloudBundle) {
            setAuthBanner("Tu workspace en la nube cambió desde otra sesión. Recargando versión más reciente...");
            applyCloudBundle(err.details.cloudBundle as CloudWorkspaceBundle);
          }
        });
    }, 900);
    return () => clearTimeout(timer);
  }, [authUser, capabilities.databaseConfigured, teamPrepWorkspace, migrationState?.isOpen, applyCloudBundle]);

  // Sincronización debounced de historial táctico, composiciones guardadas y modo autónomo
  useEffect(() => {
    if (!authUser || !capabilities.databaseConfigured) return;
    if (cloudHydratingRef.current || migrationState?.isOpen) return;
    const auxPayload = {
      tacticalHistory,
      savedCompositions,
      autonomousOfflineMode: offlineMode,
    };
    const serialized = JSON.stringify(auxPayload);
    if (serialized === lastSyncedAuxJsonRef.current) return;
    const timer = setTimeout(() => {
      if (cloudHydratingRef.current) return;
      saveCloudUserAuxState({
        ...auxPayload,
        expectedRevision: cloudRevisionRef.current ?? undefined,
      })
        .then((bundle) => {
          lastSyncedAuxJsonRef.current = JSON.stringify({
            tacticalHistory: bundle.tacticalHistory,
            savedCompositions: bundle.savedCompositions,
            autonomousOfflineMode: bundle.autonomousOfflineMode,
          });
          setCloudRevision(bundle.revision);
          setCloudUpdatedAt(bundle.updatedAt);
        })
        .catch((err: any) => {
          if (err?.code === "WORKSPACE_REVISION_CONFLICT" && err?.details?.cloudBundle) {
            setAuthBanner("Tus datos en la nube cambiaron desde otra sesión. Recargando versión más reciente...");
            applyCloudBundle(err.details.cloudBundle as CloudWorkspaceBundle);
          }
        });
    }, 900);
    return () => clearTimeout(timer);
  }, [authUser, capabilities.databaseConfigured, tacticalHistory, savedCompositions, offlineMode, migrationState?.isOpen, applyCloudBundle]);

  // Sincronización de preferencias de usuario (roles/comfort/bans) al perfil autenticado
  useEffect(() => {
    if (!authUser || !capabilities.databaseConfigured) return;
    if (cloudHydratingRef.current) return;
    const serialized = JSON.stringify(userSettings);
    if (serialized === lastSyncedSettingsJsonRef.current || serialized === JSON.stringify(authUser.settings)) return;
    const timer = setTimeout(() => {
      if (cloudHydratingRef.current) return;
      updateUserProfile({ settings: userSettings })
        .then((res) => {
          lastSyncedSettingsJsonRef.current = JSON.stringify(res.user.settings);
          setAuthUser(res.user);
        })
        .catch(() => {});
    }, 900);
    return () => clearTimeout(timer);
  }, [authUser, capabilities.databaseConfigured, userSettings]);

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
  const teammateIds = useMemo(() => {
    const sidePicks =
      draft?.playerSide === "BLUE" ? draft?.bluePicks : draft?.redPicks;
    return (sidePicks || [])
      .map((p) => p.championId)
      .filter(Boolean) as string[];
  }, [draft, draft?.playerSide]);

  const gridChampSynergies = useMemo(() => {
    const mappings: Record<
      string,
      { teammate: Champion; description: string; intensity: number }[]
    > = {};
    if (!showSynergyOverlay || teammateIds.length === 0 || !champions.length)
      return mappings;

    const teammates = teammateIds
      .map((id) => champions.find((c) => c.id === id))
      .filter(Boolean) as Champion[];

    champions.forEach((champ) => {
      const list: {
        teammate: Champion;
        description: string;
        intensity: number;
      }[] = [];
      teammates.forEach((teammate) => {
        const rel = evaluateChampionRelation(champ, teammate, 'ALLY');
        if (rel.type === "SYNERGY") {
          list.push({
            teammate,
            description: rel.description,
            intensity: rel.intensity,
          });
        }
      });
      if (list.length > 0) {
        mappings[champ.id] = list;
      }
    });
    return mappings;
  }, [showSynergyOverlay, teammateIds, champions]);

  // Relation helper for banned champions and the main stage board
  const getBanRelations = useMemo(() => {
    return (
      banChampId: string,
      banSide: "BLUE" | "RED",
    ): {
      champ: Champion;
      side: "BLUE" | "RED";
      impactType: "PROTECTION" | "DENIAL";
      title: string;
      description: string;
    }[] => {
      if (!banChampId || !champions.length || !draft) return [];
      const banChamp = champions.find(
        (c) => c.id.toLowerCase() === banChampId.toLowerCase(),
      );
      if (!banChamp) return [];

      const impacts: {
        champ: Champion;
        side: "BLUE" | "RED";
        impactType: "PROTECTION" | "DENIAL";
        title: string;
        description: string;
      }[] = [];

      const allyPicks = banSide === "BLUE" ? draft.bluePicks : draft.redPicks;
      const enemyPicks = banSide === "BLUE" ? draft.redPicks : draft.bluePicks;
      const enemySide: "BLUE" | "RED" = banSide === "BLUE" ? "RED" : "BLUE";

      // 1. Protective ban: Did this ban eliminate a direct counter or threat to an active ally pick?
      allyPicks.forEach((p) => {
        if (p.championId) {
          const allyChamp = champions.find((c) => c.id === p.championId);
          if (allyChamp) {
            const rel = evaluateChampionRelation(banChamp, allyChamp, {
              relationshipType: "ENEMY",
              roleA: undefined,
              roleB: p.role,
              sideA: enemySide,
              sideB: banSide,
            });
            if (
              rel.type === "COUNTER" &&
              (rel.category === "MATCHUP" || rel.category === "THREAT")
            ) {
              impacts.push({
                champ: allyChamp,
                side: banSide,
                impactType: "PROTECTION",
                title: `Protege a ${allyChamp.name}`,
                description: `Elimina una amenaza directa para ${allyChamp.name}: ${rel.description}`,
              });
            }
          }
        }
      });

      // 2. Denial ban: Did this ban deny a strong synergy with an active enemy pick?
      enemyPicks.forEach((p) => {
        if (p.championId) {
          const enemyChamp = champions.find((c) => c.id === p.championId);
          if (enemyChamp) {
            const rel = evaluateChampionRelation(banChamp, enemyChamp, {
              relationshipType: "ALLY",
              roleA: undefined,
              roleB: p.role,
              sideA: enemySide,
              sideB: enemySide,
            });
            if (rel.type === "SYNERGY" && rel.intensity >= 3) {
              impacts.push({
                champ: enemyChamp,
                side: enemySide,
                impactType: "DENIAL",
                title: `Deniega combo con ${enemyChamp.name}`,
                description: `Impide que el rival combine a ${banChamp.name} con ${enemyChamp.name}: ${rel.description}`,
              });
            }
          }
        }
      });

      return impacts;
    };
  }, [champions, draft]);

  // Lobby Staging States (direct entry into Sandbox by default)
  const [showLobby, setShowLobby] = useState(false);
  const [selectedFormat, setSelectedFormat] = useState<
    "TOURNAMENT" | "SCENARIO" | "BUILDER" | "COMPETITIVE"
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
        const filledCount =
          newDraft.bluePicks.filter((p) => Boolean(p.championId)).length +
          newDraft.redPicks.filter((p) => Boolean(p.championId)).length;
        newDraft[side] = [...newDraft[side]];
        newDraft[side][slotIndex] = {
          ...newDraft[side][slotIndex],
          championId: champ.id,
          isAssigned: true,
          pickNumber: newDraft[side][slotIndex].pickNumber ?? filledCount,
        };
        assignRoleToNewPick(newDraft[side], slotIndex, champ, activeSlot.role);
      }
    } else {
      const side = activeSlot.side === "BLUE" ? "blueBans" : "redBans";
      const newBans = [...(newDraft[side] || [])];
      newBans[activeSlot.index] = champ.id;
      newDraft[side] = newBans;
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

    setDraft((prev) => {
      const targetOurSide: Side = sideOverride || prev?.playerSide || "BLUE";
      const enemySide: Side = targetOurSide === "BLUE" ? "RED" : "BLUE";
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
          blueBans: [],
          redBans: [],
          turnIndex: 0,
          playerSide: targetOurSide,
        };
      }
      const sanitizeEnemySlots = (slots: DraftSlot[]) =>
        slots.map((s) => {
          if (!s.championId) return { ...s, isAssigned: false };
          const prof = getChampionRoleProfile(s.championId);
          return {
            ...s,
            isAssigned: false,
            typicalRoles: [...prof.plausibleRoles],
            actor: "OPPONENT" as DecisionActor,
          };
        });
      const base: DraftState = {
        ...prev,
        playerSide: targetOurSide,
        blueBans: (prev.blueBans || []).filter(Boolean),
        redBans: (prev.redBans || []).filter(Boolean),
        bluePicks: enemySide === "BLUE" ? sanitizeEnemySlots(prev.bluePicks) : prev.bluePicks,
        redPicks: enemySide === "RED" ? sanitizeEnemySlots(prev.redPicks) : prev.redPicks,
        turnIndex: 0,
      };
      return advanceToNextUncompletedTurn(base);
    });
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

    const nextDraft = { ...draft };
    const usedIds = new Set<string>();
    const lockedLower = sandboxPrepContext.fearlessLockedLowerSet;

    // Collect pre-existing picks & Fearless lockouts to preserve legality
    sandboxPrepContext.fearlessLocked.forEach((f) => {
      if (f.championId) usedIds.add(f.championId);
    });
    nextDraft.bluePicks.forEach((p) => {
      if (p.championId) usedIds.add(p.championId);
    });
    nextDraft.redPicks.forEach((p) => {
      if (p.championId) usedIds.add(p.championId);
    });
    nextDraft.blueBans.forEach((b) => {
      if (b) usedIds.add(b);
    });
    nextDraft.redBans.forEach((b) => {
      if (b) usedIds.add(b);
    });

    const getUnusedChampId = (role?: Role): string => {
      let candidates = champions.filter(
        (c) => !usedIds.has(c.id) && !lockedLower.has(c.id.toLowerCase()),
      );
      if (role) {
        // Find champions of that role
        const roleCandidates = candidates.filter((c) =>
          getChampRoles(c).includes(role),
        );
        if (roleCandidates.length > 0) {
          candidates = roleCandidates;
        }
      }
      if (candidates.length === 0) {
        // Fallback to absolute unused champions (still respecting Fearless)
        candidates = champions.filter(
          (c) => !usedIds.has(c.id) && !lockedLower.has(c.id.toLowerCase()),
        );
      }
      if (candidates.length === 0) {
        candidates = champions.filter((c) => !lockedLower.has(c.id.toLowerCase()));
      }
      if (candidates.length === 0) {
        candidates = champions;
      }
      const randomIndex = Math.floor(Math.random() * candidates.length);
      const chosen = candidates[randomIndex];
      usedIds.add(chosen.id);
      return chosen.id;
    };

    const pSide = nextDraft.playerSide || "BLUE";
    // Fill empty bluePicks with their respective roles attributed to AI/OPPONENT (never USER)
    nextDraft.bluePicks = nextDraft.bluePicks.map((p) => {
      if (!p.championId) {
        return {
          ...p,
          championId: getUnusedChampId(p.role || undefined),
          isAssigned: true,
          actor: pSide === "BLUE" ? "AI" : "OPPONENT",
        };
      }
      return p;
    });

    // Fill empty redPicks with their respective roles attributed to AI/OPPONENT (never USER)
    nextDraft.redPicks = nextDraft.redPicks.map((p) => {
      if (!p.championId) {
        return {
          ...p,
          championId: getUnusedChampId(p.role || undefined),
          isAssigned: true,
          actor: pSide === "RED" ? "AI" : "OPPONENT",
        };
      }
      return p;
    });

    const nextBanAttributions = { ...(nextDraft.banAttributions || {}) };

    // Fill draft blueBans to 5 slots
    const newBlueBans = [...nextDraft.blueBans];
    for (let i = 0; i < 5; i++) {
      if (!newBlueBans[i]) {
        const bId = getUnusedChampId();
        newBlueBans[i] = bId;
        nextBanAttributions[bId] = pSide === "BLUE" ? "AI" : "OPPONENT";
      }
    }
    nextDraft.blueBans = newBlueBans;

    // Fill draft redBans to 5 slots
    const newRedBans = [...nextDraft.redBans];
    for (let i = 0; i < 5; i++) {
      if (!newRedBans[i]) {
        const bId = getUnusedChampId();
        newRedBans[i] = bId;
        nextBanAttributions[bId] = pSide === "RED" ? "AI" : "OPPONENT";
      }
    }
    nextDraft.redBans = newRedBans;
    nextDraft.banAttributions = nextBanAttributions;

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



  useEffect(() => {
    async function init() {
      try {
        setLoading(true);
        setIsSyncing(true);
        await getLatestVersion();
        const champs = await getAllChampions();
        setChampions(champs);
        setIsDataRestricted(isRestrictedMode());

        // Initialize Sandbox-ready draft state directly on load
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
        });
      } catch (error) {
        console.warn(
          "Network environment limited, operating in restricted data mode:",
          error,
        );
        setChampions([]);
      } finally {
        setLoading(false);
        setIsSyncing(false);
      }
    }
    init();
  }, []);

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

      const mapPicks = (picks: any[], sidePicks: DraftSlot[], hideRolesForThisSide: boolean) => {
        const ROLE_MAP: Record<string, Role> = {
          BOT: "ADC",
          BOTTOM: "ADC",
          SUPP: "SUPPORT",
          JNG: "JUNGLE",
          JUNGLER: "JUNGLE",
        };

        picks?.forEach((p: any, pickOrderIdx: number) => {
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
              slot.pickNumber = pickOrderIdx;
              slot.actor = 'PRE_REVEALED';
            }
          } else {
            const slot = sidePicks.find((s) => !s.championId);
            if (slot) {
              slot.championId = finalChampId;
              slot.isAssigned = !hideRolesForThisSide;
              slot.pickNumber = pickOrderIdx;
              slot.actor = 'PRE_REVEALED';
            }
          }
        });
      };

      const hideEnemy = Boolean(newScenario?.hideEnemyRoles);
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
    const loaded = decodeDraft(m[1], new Set(champions.map((c) => c.id.toLowerCase())));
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
  }, [champions.length]);

  // Automatic Final Analysis trigger.
  // Se dispara una vez por cada draft completo DISTINTO (huella de picks+bans), no una sola vez por sesión:
  // antes un flag que nunca se reiniciaba dejaba sin resultados a todo draft posterior al primero.
  const finalAnalysisKeyRef = React.useRef<string>("");
  const draftFingerprint = (d: DraftState) =>
    [...d.bluePicks, ...d.redPicks].map((p) => `${p.championId ?? "-"}:${p.role ?? ""}`).join("|") +
    "#" + [...(d.blueBans || []), ...(d.redBans || [])].map((b: any) => (typeof b === "string" ? b : b?.championId ?? "-")).join(",");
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

      const targetIdx = nextPicks.findIndex((p) => p.role === newRole);
      if (targetIdx !== -1) {
        const currentRole = nextPicks[slotIndex].role;
        nextPicks[slotIndex] = { ...nextPicks[slotIndex], role: newRole };
        nextPicks[targetIdx] = { ...nextPicks[targetIdx], role: currentRole };
      } else {
        nextPicks[slotIndex] = { ...nextPicks[slotIndex], role: newRole };
      }

      return { ...prev, [picksKey]: nextPicks };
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
        nextDraft[side] = [...nextDraft[side]];
        nextDraft[side][slotIndex] = {
          ...nextDraft[side][slotIndex],
          championId: champId,
          isAssigned: isGuidedEnemyAi ? false : true,
          pickNumber: nextDraft.turnIndex,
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
      }
      return advanced;
    }

    nextDraft.turnIndex += 1;
    const advanced = advanceToNextUncompletedTurn(nextDraft);
    if (!isBuilderMode && !isCompetitiveMode && advanced.turnIndex >= DRAFT_ORDER.length) {
      const aiSide: Side = advanced.playerSide === "BLUE" ? "RED" : "BLUE";
      const aiKey = aiSide === "BLUE" ? "bluePicks" : "redPicks";
      const playerKey = aiSide === "BLUE" ? "redPicks" : "bluePicks";
      advanced[aiKey] = reconcileGuidedAiRoles(
        advanced[aiKey],
        advanced[playerKey],
        true,
        { teamPrep: decisionTeamPrepContext, teamSide: aiSide },
      ).slots;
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
            newDraft[side] = [...newDraft[side]];
            newDraft[side][slotIndex] = {
              ...newDraft[side][slotIndex],
              championId: champ.id,
              isAssigned: true,
              pickNumber: newDraft[side].filter((p) => p.championId).length,
            };
            assignRoleToNewPick(
              newDraft[side],
              slotIndex,
              champ,
              activeSlot.role,
            );
          }
        } else {
          const side = activeSlot.side === "BLUE" ? "blueBans" : "redBans";
          const newBans = [...newDraft[side]];
          newBans[activeSlot.index] = champ.id;
          newDraft[side] = newBans;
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
          newDraft[side] = [...newDraft[side]];
          newDraft[side][slotIndex] = {
            ...newDraft[side][slotIndex],
            championId: champ.id,
            isAssigned: !isEnemyTurnInComp,
            pickNumber: prev.turnIndex,
            actor: isEnemyTurnInComp ? 'OPPONENT' : 'USER',
          };
          assignRoleToNewPick(
            newDraft[side],
            slotIndex,
            champ,
            !isEnemyTurnInComp ? targetPickRole : undefined,
          );
        }
      }

      newDraft.turnIndex += 1;
      const advanced = advanceToNextUncompletedTurn(newDraft);
      if (!isBuilderMode && !isCompetitiveMode && advanced.turnIndex >= DRAFT_ORDER.length) {
        const aiSide: Side = advanced.playerSide === "BLUE" ? "RED" : "BLUE";
        const aiKey = aiSide === "BLUE" ? "bluePicks" : "redPicks";
        const playerKey = aiSide === "BLUE" ? "redPicks" : "bluePicks";
        advanced[aiKey] = reconcileGuidedAiRoles(
          advanced[aiKey],
          advanced[playerKey],
          true,
          { teamPrep: decisionTeamPrepContext, teamSide: aiSide },
        ).slots;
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
            : evaluateBanDeterministic(draft, previewChamp.id, champions, userSettings)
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
        const result = await evaluateBan(draft, previewChamp.name, champions);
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
    } catch (err: any) {
      console.error("Critical evaluation error:", err);
      let errorMsg = "Our Strategic Analysis Engine encountered a problem.";
      try {
        const data = JSON.parse(err.message);
        if (data.error) errorMsg = data.error;
      } catch (e) {
        errorMsg = err.message || errorMsg;
      }

      const fallbackEval: DraftEvaluation = {
        score: 0,
        isUnavailable: true,
        explanation: `[Live AI Evaluation Unavailable] ${errorMsg}. El motor de análisis no se encuentra disponible temporalmente.`,
        pros: ["Selección confirmada en el tablero"],
        cons: ["Revisión táctica no disponible temporalmente"],
        alternativeSuggestions: [],
        tacticalTips: [
          "Mantener equilibrio de composición.",
          "Verificar cobertura de roles clave.",
        ],
      };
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
        const result = await evaluateBan(draft, selectedChamp.name, champions);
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
    } catch (err: any) {
      console.error("Critical evaluation retry error:", err);
      let errorMsg = "Our Strategic Analysis Engine encountered a problem.";
      try {
        const data = JSON.parse(err.message);
        if (data.error) errorMsg = data.error;
      } catch (e) {
        errorMsg = err.message || errorMsg;
      }

      const fallbackEval: DraftEvaluation = {
        score: 0,
        isUnavailable: true,
        explanation: `[Live AI Evaluation Unavailable] ${errorMsg}. El motor de análisis no se encuentra disponible temporalmente.`,
        pros: ["Selección confirmada en el tablero"],
        cons: ["Revisión táctica no disponible temporalmente"],
        alternativeSuggestions: [],
        tacticalTips: [
          "Mantener equilibrio de composición.",
          "Verificar cobertura de roles clave.",
        ],
      };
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
        setUserDecisionLogs((prev) => [
          ...prev,
          {
            turnIndex: draft.turnIndex,
            type: currentTurn.type,
            side: currentTurn.side,
            championId: selectedChamp.id,
            role,
            score: evaluation.score,
            laneValue: evaluation.laneValue,
            compositionValue: evaluation.compositionValue,
            insight: evaluation.insight,
            actor: 'USER',
          },
        ]);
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

        setUserDecisionLogs((prev) => [
          ...prev,
          {
            turnIndex: draft.turnIndex,
            type: currentTurn.type,
            side: currentTurn.side,
            championId: champToApply.id,
            role: targetRole,
            score: evaluation?.score ?? scenarioEvaluationRecord?.evaluation?.score,
            laneValue: evaluation?.laneValue ?? scenarioEvaluationRecord?.evaluation?.laneValue,
            compositionValue: evaluation?.compositionValue ?? scenarioEvaluationRecord?.evaluation?.compositionValue,
            insight: evaluation?.insight ?? scenarioEvaluationRecord?.evaluation?.insight,
            actor: 'USER',
          },
        ]);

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
      setUserDecisionLogs((prev) => [
        ...prev,
        {
          turnIndex: draft.turnIndex,
          type: currentTurn.type,
          side: currentTurn.side,
          championId: selectedChamp.id,
          role,
          score: evaluation.score,
          laneValue: evaluation.laneValue,
          compositionValue: evaluation.compositionValue,
          insight: evaluation.insight,
          actor: 'USER',
        },
      ]);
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
    } catch (error: any) {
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
    } catch (err: any) {
      console.error("Comp analysis failed:", err);
      let errorMsg = "Strategic Engine encountered a connection error.";
      try {
        const data = JSON.parse(err.message);
        if (data.error) errorMsg = data.error;
      } catch (e) {
        errorMsg = err.message || errorMsg;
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
    return champions.filter((champ) => {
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
  }, [champions, searchTerm, activeTab, activeRoleFilter]);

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
          className="w-16 h-16 border-t-2 border-r-2 border-orange-500 rounded-full mb-4"
        />
        <p className="text-gray-400 font-mono tracking-widest text-sm uppercase">
          Initializing Strategic Engine...
        </p>
      </div>
    );
  }

  const getOrderedPicks = (picks: DraftSlot[], keepPickOrder = false) => {
    const isCompleted = draft ? draft.turnIndex >= DRAFT_ORDER.length : false;

    if (isCompleted && !keepPickOrder) {
      const roleOrder: Role[] = ["TOP", "JUNGLE", "MID", "ADC", "SUPPORT"];
      return [...picks].sort((a, b) => {
        const idxA = a.role ? roleOrder.indexOf(a.role) : 0;
        const idxB = b.role ? roleOrder.indexOf(b.role) : 0;
        return idxA - idxB;
      });
    }

    const filled = picks
      .filter((p) => p.championId)
      .sort((a, b) => {
        const orderA = a.pickNumber ?? 0;
        const orderB = b.pickNumber ?? 0;
        return orderA - orderB;
      });

    const empty = picks.filter((p) => !p.championId);
    return [...filled, ...empty];
  };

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
      <nav className="h-12 lg:h-14 flex flex-row items-center justify-between px-2 sm:px-3 lg:px-6 border-b border-white/10 bg-lo-deep/80 backdrop-blur-xl shadow-[0_1px_0_rgba(200,170,110,0.12)] sticky top-0 z-50 gap-2 shrink-0">
        <div className="flex items-center min-w-0 gap-3">
          <div className="flex items-center gap-2 sm:gap-3 min-w-0">
            <button
              id="secondary-menu-trigger"
              type="button"
              onClick={() => setSecondaryMenuOpen(true)}
              title="Abrir menú de Team Prep y herramientas"
              className="flex items-center gap-1.5 px-2.5 py-1.5 bg-white/[0.04] border border-white/15 rounded-lg text-lo-beige hover:border-lo-gold/50 hover:text-lo-gold transition-colors text-[10px] font-semibold uppercase tracking-wider shrink-0 cursor-pointer"
            >
              <Menu className="w-4 h-4" />
              <span className="hidden sm:inline">Menú</span>
            </button>

            <div className="flex flex-col gap-0.5">
              <div className="text-[11px] lg:text-[14px] font-bold leading-none text-lo-beige">
                Draftmaster
              </div>
              <div className="text-[8px] lg:text-[10px] font-mono text-lo-silver">
                {activeSection === "SANDBOX" && !showLobby
                  ? `Sandbox · Parche ${DATA_DRAGON_VERSION}`
                  : activeSection !== "SANDBOX"
                    ? `Team Prep · ${activeSection}`
                    : `Sala de Draft · Parche ${DATA_DRAGON_VERSION}`}
              </div>
            </div>
          </div>

          <div className="flex flex-col gap-1 flex-1 max-w-[140px] lg:max-w-none">
            {activeSection === "SANDBOX" && !showLobby && !isBuilderMode && (
              <div className="w-full lg:w-56 duo-progress h-1 lg:h-1.5">
                <div
                  className="duo-progress-bar transition-all duration-500"
                  style={{
                    width: `${((draft?.turnIndex || 0) / DRAFT_ORDER.length) * 100}%`,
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
              onClick={() => setActiveSection("SANDBOX")}
              className="flex items-center gap-1.5 px-3 py-1.5 bg-lo-gold text-lo-deep rounded-lg text-[10px] font-bold uppercase tracking-wider hover:bg-white transition-colors cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              Sandbox
            </button>
          )}
          <button
            type="button"
            onClick={() => {
              setAccountModalTab(authUser ? "PROFILE" : "LOGIN");
              setShowAccountModal(true);
            }}
            data-testid="account-trigger-btn"
            className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border text-[9px] lg:text-[10px] font-semibold tracking-wider transition-all shrink-0 cursor-pointer ${
              authUser
                ? "bg-emerald-500/10 border-emerald-500/35 text-emerald-300 hover:bg-emerald-500/20"
                : "bg-white/[0.04] border-white/15 text-lo-silver hover:text-lo-beige hover:border-lo-gold/40"
            }`}
            title={authUser ? `Cuenta conectada: @${authUser.username}` : "Iniciar sesión y sincronizar en la nube"}
          >
            {authUser ? <Cloud className="w-3.5 h-3.5" /> : <User className="w-3.5 h-3.5 text-lo-gold" />}
            <span className="hidden sm:inline max-w-[110px] truncate">{authUser ? `@${authUser.username}` : "Cuenta"}</span>
          </button>
          <button
            onClick={() => setShowConfig(true)}
            className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-white/15 bg-white/[0.04] text-lo-silver hover:text-lo-gold hover:border-lo-gold/50 transition-all shrink-0 cursor-pointer text-[10px] font-semibold uppercase tracking-wider"
            title="Ajustes (modo de motor, deshacer, edición libre, sinergia 5v5…)"
            data-testid="settings-trigger-btn"
          >
            <Settings className="w-4 h-4 text-lo-gold" />
            <span className="hidden sm:inline">Ajustes</span>
          </button>
        </div>
      </nav>

      {authBanner && (
        <div
          role="status"
          className="px-4 py-2 bg-cyan-950/80 border-b border-cyan-400/35 text-xs text-cyan-100 flex items-center justify-between gap-3"
        >
          <span>{authBanner}</span>
          <button type="button" className="underline cursor-pointer" onClick={() => setAuthBanner(null)}>
            Cerrar
          </button>
        </div>
      )}

      {(saveFailure || loadNotice) && (
        <div
          role="alert"
          data-testid="persistence-banner"
          className="px-4 py-2 bg-red-900/70 border-b border-red-400/40 text-xs text-red-100 flex items-center justify-between gap-3"
        >
          <span>{saveFailure || loadNotice}</span>
          {!saveFailure && loadNotice && (
            <button type="button" className="underline cursor-pointer" onClick={() => setLoadNotice(null)}>
              Entendido
            </button>
          )}
        </div>
      )}
      <main className="flex-1 flex flex-col lg:flex-row overflow-hidden relative bg-lo-deep">
        {!showLobby && activeSection !== "SANDBOX" ? (
          <Suspense
            fallback={
              <div className="flex-1 flex items-center justify-center bg-lo-deep text-xs uppercase tracking-[0.2em] text-lo-gold/70 font-mono">
                Cargando Team Prep...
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
            />
          </Suspense>
        ) : showLobby ? (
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
                <div className="inline-flex items-center gap-2 px-3 py-1 bg-lo-gold/5 border border-lo-gold/20 rounded-full mb-3 shadow-[0_0_15px_rgba(200,170,110,0.1)]">
                  <Trophy className="w-3.5 h-3.5 text-lo-gold" />
                  <span className="text-[9px] font-bold uppercase tracking-[0.25em] text-lo-gold">
                    Configuración de Sala
                  </span>
                </div>
                <h2 className="text-2xl lg:text-4xl font-serif italic text-lo-gold tracking-tight mb-2">
                  Sala de Preparación Táctica
                </h2>
                <p className="text-[10px] text-lo-silver/60 uppercase tracking-[0.2em] font-mono">
                  Configura tu modo y lado antes de iniciar el draft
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
                          ? "border-lo-gold bg-lo-gold/10 shadow-[0_0_20px_rgba(200,170,110,0.15)] ring-1 ring-lo-gold/30"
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
                            Tournament Scratch Draft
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
                          ? "border-lo-gold bg-lo-gold/10 shadow-[0_0_20px_rgba(200,170,110,0.15)] ring-1 ring-lo-gold/30"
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
                            Tactical Scenario Challenge
                          </h4>
                          <span className="text-[8px] text-lo-gold uppercase font-mono font-bold">
                            Resolución Situacional
                          </span>
                        </div>
                      </div>
                      <p className="text-[10px] text-lo-silver/70 leading-relaxed font-serif italic">
                        Enfréntate a tableros preconfigurados en momentos críticos para resolver dilemas de counterpick y sinergia.
                      </p>
                      <div className="mt-3 pt-2 border-t border-white/5 flex items-center justify-between">
                        <span className="text-[9px] text-lo-silver/60">
                          {tacticalHistory.length} decisiones registradas
                        </span>
                        <button
                          id="open-tactical-progress-lobby-btn"
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setShowTacticalProgressModal(true);
                          }}
                          className="text-[9px] text-lo-gold hover:text-white font-bold uppercase tracking-wider flex items-center gap-1 transition-colors z-10"
                        >
                          <TrendingUp className="w-3 h-3" />
                          Mi Progreso
                        </button>
                      </div>
                    </div>

                    <button
                      onClick={() => setSelectedFormat("BUILDER")}
                      className={`w-full text-left p-4 rounded-2xl border transition-all relative overflow-hidden group ${
                        selectedFormat === "BUILDER"
                          ? "border-lo-gold bg-lo-gold/10 shadow-[0_0_20px_rgba(200,170,110,0.15)] ring-1 ring-lo-gold/30"
                          : "border-white/5 bg-white/5 hover:border-white/10 hover:bg-white/10"
                      }`}
                    >
                      <div className="flex items-center gap-3 mb-2">
                        <div
                          className={`p-2 rounded-xl transition-colors ${selectedFormat === "BUILDER" ? "bg-lo-gold/20 text-lo-gold" : "bg-white/5 text-lo-silver"}`}
                        >
                          <Sparkles className="w-4 h-4" />
                        </div>
                        <div>
                          <h4 className="text-xs font-bold uppercase tracking-wider text-lo-beige">
                            Constructor Libre (Sandbox)
                          </h4>
                          <span className="text-[8px] text-[#00a3db] uppercase font-mono font-bold">
                            Composición Libre
                          </span>
                        </div>
                      </div>
                      <p className="text-[10px] text-lo-silver/70 leading-relaxed font-serif italic">
                        Arma cualquier alineación libremente, intercambia roles y consulta diagnósticos de sinergia en tiempo real.
                      </p>
                    </button>

                    <button
                      onClick={() => setSelectedFormat("COMPETITIVE")}
                      className={`w-full text-left p-4 rounded-2xl border transition-all relative overflow-hidden group ${
                        selectedFormat === "COMPETITIVE"
                          ? "border-lo-gold bg-lo-gold/10 shadow-[0_0_20px_rgba(200,170,110,0.15)] ring-1 ring-lo-gold/30"
                          : "border-white/5 bg-white/5 hover:border-white/10 hover:bg-white/10"
                      }`}
                    >
                      <div className="flex items-center gap-3 mb-2">
                        <div
                          className={`p-2 rounded-xl transition-colors ${selectedFormat === "COMPETITIVE" ? "bg-lo-gold/20 text-lo-gold" : "bg-white/5 text-lo-silver"}`}
                        >
                          <Shield className="w-4 h-4" />
                        </div>
                        <div>
                          <h4 className="text-xs font-bold uppercase tracking-wider text-lo-beige">
                            Modo Competitivo (En Vivo)
                          </h4>
                          <span className="text-[8px] text-emerald-300 uppercase font-mono font-bold">
                            Asistente de Torneo
                          </span>
                        </div>
                      </div>
                      <p className="text-[10px] text-lo-silver/70 leading-relaxed font-serif italic">
                        Roles rivales ocultos como flex, recomendaciones dinámicas turno a turno, contexto de pools/maestría del equipo y prioridad a picks flex multi-rol.
                      </p>
                    </button>
                  </div>
                </div>

                <div className="space-y-4">
                  <div className="flex items-center gap-2 pb-2 border-b border-lo-border/40">
                    <div className="w-1.5 h-1.5 rounded-full bg-lo-gold" />
                    <label className="text-[10px] font-bold uppercase tracking-widest text-lo-silver">
                      2. Elige Lado y Parámetros
                    </label>
                  </div>
                  {selectedFormat === "BUILDER" ? (
                    <div className="h-[calc(100%-2.5rem)] flex flex-col justify-center items-center text-center p-6 bg-lo-gold/5 border border-lo-gold/10 rounded-2xl relative">
                      <Sparkles className="w-8 h-8 text-lo-gold mb-3 animate-pulse" />
                      <h4 className="text-xs font-bold uppercase tracking-wider text-lo-gold mb-1">
                        Modo Libre Habilitado
                      </h4>
                      <p className="text-[10px] text-lo-silver/60 max-w-xs leading-relaxed font-serif italic">
                        En modo libre el orden y lados están desbloqueados. Puedes seleccionar para ambos equipos y probar composiciones dinámicamente.
                      </p>
                    </div>
                  ) : selectedFormat === "SCENARIO" ? (
                    <div className="flex flex-col gap-4">
                      <div>
                        <label className="block text-[9px] font-bold uppercase tracking-widest text-lo-gold mb-2">
                          Tipo de Dilema
                        </label>
                        <div className="grid grid-cols-3 gap-2">
                          <button
                            onClick={() => setSelectedScenarioType("RANDOM")}
                            className={`p-3 rounded-xl border text-left transition-all ${
                              selectedScenarioType === "RANDOM"
                                ? "border-lo-gold bg-lo-gold/15 shadow-[0_0_15px_rgba(200,170,110,0.2)] ring-1 ring-lo-gold/30"
                                : "border-white/5 bg-white/5 hover:border-white/10 hover:bg-white/10"
                            }`}
                          >
                            <div className="text-[10px] font-bold uppercase text-lo-gold">Cualquiera</div>
                            <div className="text-[8px] text-lo-silver/60 mt-0.5">Dilema de Pick o Ban</div>
                          </button>
                          <button
                            onClick={() => setSelectedScenarioType("PICK")}
                            className={`p-3 rounded-xl border text-left transition-all ${
                              selectedScenarioType === "PICK"
                                ? "border-lo-blue bg-lo-blue/15 shadow-[0_0_15px_rgba(0,163,219,0.2)] ring-1 ring-lo-blue/30"
                                : "border-white/5 bg-white/5 hover:border-white/10 hover:bg-white/10"
                            }`}
                          >
                            <div className="text-[10px] font-bold uppercase text-[#00a3db]">Dilema de Pick</div>
                            <div className="text-[8px] text-lo-silver/60 mt-0.5">Prioridad o counterpick</div>
                          </button>
                          <button
                            onClick={() => setSelectedScenarioType("BAN")}
                            className={`p-3 rounded-xl border text-left transition-all ${
                              selectedScenarioType === "BAN"
                                ? "border-lo-red bg-lo-red/15 shadow-[0_0_15px_rgba(238,90,90,0.2)] ring-1 ring-lo-red/30"
                                : "border-white/5 bg-white/5 hover:border-white/10 hover:bg-white/10"
                            }`}
                          >
                            <div className="text-[10px] font-bold uppercase text-[#ee5a5a]">Dilema de Ban</div>
                            <div className="text-[8px] text-lo-silver/60 mt-0.5">Denegación de amenaza</div>
                          </button>
                        </div>
                      </div>

                      <div className="pt-2 border-t border-white/5">
                        <label className="block text-[9px] font-bold uppercase tracking-widest text-lo-gold mb-2">
                          Lado en Escenario
                        </label>
                        <div className="grid grid-cols-3 gap-2">
                          <button
                            onClick={() => setSelectedSide("BLUE")}
                            className={`p-3 rounded-xl border text-left transition-all ${
                              selectedSide === "BLUE"
                                ? "border-lo-blue bg-lo-blue/15 shadow-[0_0_15px_rgba(0,163,219,0.2)] ring-1 ring-lo-blue/30"
                                : "border-white/5 bg-white/5 hover:border-white/10 hover:bg-white/10"
                            }`}
                          >
                            <div className="text-[10px] font-bold uppercase text-[#00a3db]">Lado Azul</div>
                            <div className="text-[8px] text-lo-silver/60 mt-0.5">Prioridad First Pick</div>
                          </button>
                          <button
                            onClick={() => setSelectedSide("RED")}
                            className={`p-3 rounded-xl border text-left transition-all ${
                              selectedSide === "RED"
                                ? "border-lo-red bg-lo-red/15 shadow-[0_0_15px_rgba(238,90,90,0.2)] ring-1 ring-lo-red/30"
                                : "border-white/5 bg-white/5 hover:border-white/10 hover:bg-white/10"
                            }`}
                          >
                            <div className="text-[10px] font-bold uppercase text-[#ee5a5a]">Lado Rojo</div>
                            <div className="text-[8px] text-lo-silver/60 mt-0.5">Counterpick R5</div>
                          </button>
                          <button
                            onClick={() => setSelectedSide("RANDOM")}
                            className={`p-3 rounded-xl border text-left transition-all ${
                              selectedSide === "RANDOM"
                                ? "border-lo-silver bg-lo-silver/15 shadow-[0_0_15px_rgba(180,180,180,0.2)] ring-1 ring-lo-silver/30"
                                : "border-white/5 bg-white/5 hover:border-white/10 hover:bg-white/10"
                            }`}
                          >
                            <div className="text-[10px] font-bold uppercase text-white">Aleatorio</div>
                            <div className="text-[8px] text-lo-silver/60 mt-0.5">Sorteo competitivo</div>
                          </button>
                        </div>
                      </div>
                    </div>
                  ) : (
                    <div className="flex flex-col gap-4">
                      <button
                        onClick={() => setSelectedSide("BLUE")}
                        className={`w-full text-left p-4 rounded-2xl border transition-all flex items-center justify-between group ${
                          selectedSide === "BLUE"
                            ? "border-lo-blue bg-lo-blue/10 shadow-[0_0_20px_rgba(0,163,219,0.15)] ring-1 ring-lo-blue/30"
                            : "border-white/5 bg-white/5 hover:border-white/10 hover:bg-white/10"
                        }`}
                      >
                        <div className="flex items-center gap-3">
                          <div
                            className={`p-2 rounded-xl transition-all ${selectedSide === "BLUE" ? "bg-lo-blue/20 text-lo-blue shadow-[0_0_15px_rgba(0,163,219,0.3)]" : "bg-white/5 text-lo-silver"}`}
                          >
                            <Zap className="w-4 h-4" />
                          </div>
                          <div>
                            <h4 className="text-xs font-bold uppercase tracking-wider text-lo-beige">
                              Lado Azul (First Pick B1)
                            </h4>
                            <span className="text-[9px] font-mono text-lo-silver/60">
                              Prioridad en la primera selección para asegurar el campeón clave.
                            </span>
                          </div>
                        </div>
                        <ChevronRight className="w-4 h-4 text-lo-silver opacity-0 group-hover:opacity-100 group-hover:translate-x-1 transition-all" />
                      </button>

                      <button
                        onClick={() => setSelectedSide("RED")}
                        className={`w-full text-left p-4 rounded-2xl border transition-all flex items-center justify-between group ${
                          selectedSide === "RED"
                            ? "border-lo-red bg-lo-red/10 shadow-[0_0_20px_rgba(238,90,90,0.15)] ring-1 ring-lo-red/30"
                            : "border-white/5 bg-white/5 hover:border-white/10 hover:bg-white/10"
                        }`}
                      >
                        <div className="flex items-center gap-3">
                          <div
                            className={`p-2 rounded-xl transition-all ${selectedSide === "RED" ? "bg-lo-red/20 text-lo-red shadow-[0_0_15px_rgba(238,90,90,0.3)]" : "bg-white/5 text-lo-silver"}`}
                          >
                            <Shield className="w-4 h-4" />
                          </div>
                          <div>
                            <h4 className="text-xs font-bold uppercase tracking-wider text-lo-beige">
                              Lado Rojo (Counter Pick R5)
                            </h4>
                            <span className="text-[9px] font-mono text-lo-silver/60">
                              Selecciones dobles y la última respuesta táctica en R5.
                            </span>
                          </div>
                        </div>
                        <ChevronRight className="w-4 h-4 text-lo-silver opacity-0 group-hover:opacity-100 group-hover:translate-x-1 transition-all" />
                      </button>

                      <button
                        onClick={() => setSelectedSide("RANDOM")}
                        className={`w-full text-left p-4 rounded-2xl border transition-all flex items-center justify-between group ${
                          selectedSide === "RANDOM"
                            ? "border-lo-silver bg-lo-silver/10 shadow-[0_0_20px_rgba(180,180,180,0.15)] ring-1 ring-lo-silver/30"
                            : "border-white/5 bg-white/5 hover:border-white/10 hover:bg-white/10"
                        }`}
                      >
                        <div className="flex items-center gap-3">
                          <div
                            className={`p-2 rounded-xl transition-all ${selectedSide === "RANDOM" ? "bg-lo-silver/20 text-lo-white" : "bg-white/5 text-lo-silver"}`}
                          >
                            <Shuffle className="w-4 h-4" />
                          </div>
                          <div>
                            <h4 className="text-xs font-bold uppercase tracking-wider text-lo-beige">
                              Asignación Aleatoria
                            </h4>
                            <span className="text-[9px] font-mono text-lo-silver/60">
                              Asignación aleatoria de lado para equilibrio competitivo.
                            </span>
                          </div>
                        </div>
                        <ChevronRight className="w-4 h-4 text-lo-silver opacity-0 group-hover:opacity-100 group-hover:translate-x-1 transition-all" />
                      </button>
                    </div>
                  )}
                </div>
              </div>

              <button
                id="start-sandbox-btn"
                type="button"
                onClick={() => champions.length && startNewDraft(champions, "BUILDER")}
                disabled={loading}
                className="w-full mb-3 py-5 bg-lo-gold text-lo-deep font-black uppercase tracking-[0.2em] text-xs lg:text-sm rounded-2xl hover:bg-white transition-all flex flex-col items-center gap-1 disabled:opacity-50"
              >
                ABRIR SANDBOX COMPETITIVO
                <span className="text-[10px] font-mono font-normal normal-case tracking-normal opacity-80">
                  Armá o editá cualquier draft parcial y obtené la mejor próxima decisión y por qué
                </span>
              </button>
              <button
                onClick={() => champions.length && startNewDraft(champions)}
                disabled={loading}
                className="w-full py-3 bg-white/10 text-lo-beige border border-white/15 font-bold uppercase tracking-[0.2em] text-[11px] rounded-2xl hover:bg-white/20 transition-all active:scale-95 flex items-center justify-center gap-3 group relative overflow-hidden disabled:opacity-50"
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

              {/* Competitive Training Labs */}
              <details className="mt-6 pt-5 border-t border-white/10 space-y-3" id="secondary-labs">
                <summary className="cursor-pointer text-[10px] font-mono font-bold uppercase tracking-[0.2em] text-lo-silver">
                  Herramientas secundarias (laboratorios offline)
                </summary>
                <div className="flex items-center justify-between mt-3">
                  <span className="text-[10px] font-mono font-bold uppercase tracking-[0.2em] text-lo-gold">
                    Laboratorios de Entrenamiento Autónomo (100% Offline)
                  </span>
                  <span className="text-[9px] font-mono text-lo-silver/60">
                    173 Campeones · 5 Roles · Cero Datos Simulados
                  </span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <button
                    id="open-mechanical-lab-btn"
                    type="button"
                    onClick={() => setShowMechanicalLab(true)}
                    disabled={loading}
                    className="p-3.5 rounded-xl bg-white/[0.04] border border-white/10 hover:border-lo-gold/50 text-left transition-all flex items-center gap-3 disabled:opacity-40"
                  >
                    <div className="p-2 rounded-lg bg-lo-gold/15 text-lo-gold shrink-0">
                      <Cpu className="w-4 h-4" />
                    </div>
                    <div>
                      <div className="text-xs font-bold text-lo-beige">Lab. de Mecánicas</div>
                      <div className="text-[10px] text-lo-silver/65">Cadenas causales y estados</div>
                    </div>
                  </button>

                  <button
                    id="open-counterpick-lab-btn"
                    type="button"
                    onClick={() => setShowCounterpickLab(true)}
                    disabled={loading}
                    className="p-3.5 rounded-xl bg-white/[0.04] border border-white/10 hover:border-lo-red/50 text-left transition-all flex items-center gap-3 disabled:opacity-40"
                  >
                    <div className="p-2 rounded-lg bg-lo-red/15 text-[#ee5a5a] shrink-0">
                      <Swords className="w-4 h-4" />
                    </div>
                    <div>
                      <div className="text-xs font-bold text-lo-beige">Lab. de Counterpicks</div>
                      <div className="text-[10px] text-lo-silver/65">Duelos directos por carril</div>
                    </div>
                  </button>

                  <button
                    id="open-comp-builder-lab-btn"
                    type="button"
                    onClick={() => setShowCompBuilderLab(true)}
                    disabled={loading}
                    className="p-3.5 rounded-xl bg-white/[0.04] border border-white/10 hover:border-lo-blue/50 text-left transition-all flex items-center gap-3 disabled:opacity-40"
                  >
                    <div className="p-2 rounded-lg bg-lo-blue/15 text-[#00a3db] shrink-0">
                      <Layers className="w-4 h-4" />
                    </div>
                    <div>
                      <div className="text-xs font-bold text-lo-beige">Constructor 5v5</div>
                      <div className="text-[10px] text-lo-silver/65">Win conditions y comparador</div>
                    </div>
                  </button>
                </div>
              </details>
            </motion.div>
          </div>
        ) : (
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
                          key={slot.championId ? `m-blue-${slot.championId}` : `m-blue-empty-${slot.role || i}-${i}`}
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
                          className={`w-7 h-7 rounded border overflow-hidden flex items-center justify-center transition-all ${activeSlot?.type === "PICK" && activeSlot.role === slot.role && activeSlot.side === "BLUE" ? "border-lo-gold shadow-[0_0_10px_rgba(200,170,110,0.6)] bg-lo-gold/20 scale-110" : "border-white/5 bg-lo-border/20"}`}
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
                            <div className="text-[8px] font-bold text-lo-silver/40">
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
                          key={slot.championId ? `m-red-${slot.championId}` : `m-red-empty-${slot.role || i}-${i}`}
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
                          className={`w-7 h-7 rounded border overflow-hidden flex items-center justify-center transition-all ${activeSlot?.type === "PICK" && activeSlot.role === slot.role && activeSlot.side === "RED" ? "border-lo-gold shadow-[0_0_10px_rgba(200,170,110,0.6)] bg-lo-gold/20 scale-110" : "border-white/5 bg-lo-border/20"}`}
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
                            <div className="text-[8px] font-bold text-lo-silver/40">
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

            <aside className="hidden lg:flex w-64 bg-lo-deep flex-col p-4 h-full border-r border-lo-border/50 shrink-0 overflow-hidden">
              <div className="flex items-center gap-2 mb-2 shrink-0">
                <div className="w-2 h-2 rounded-full bg-lo-blue shadow-[0_0_8px_#00a3db]" />
                <h3 className="text-lo-blue text-[10px] font-bold uppercase tracking-widest">
                  Lado Azul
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
                          key={`blue-ban-${i}`}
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
                          className={`w-7 h-7 lg:w-10 lg:h-10 lol-card overflow-visible border relative group shrink-0 transition-all ${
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
                                    title="Protección táctica para aliado"
                                  />
                                )}
                                {hasDenial && (
                                  <div
                                    className="w-2 h-2 rounded-full bg-lo-gold border border-lo-deep"
                                    title="Denegación de sinergia al rival"
                                  />
                                )}
                              </div>

                              {/* Float-up Tooltip on Hover */}
                              <div className="absolute top-full left-1/2 -translate-x-1/2 mt-2 w-56 bg-lo-border border border-lo-gold/30 rounded-xl p-3 shadow-[0_10px_30px_rgba(0,0,0,0.95)] opacity-0 group-hover:opacity-100 pointer-events-none transition-all duration-300 z-50 text-left backdrop-blur-md">
                                <div className="flex items-center justify-between border-b border-white/5 pb-1 mb-1.5">
                                  <span className="text-[7.5px] font-black text-lo-gold uppercase tracking-[0.2em]">
                                    Impacto del Ban (Hipotético)
                                  </span>
                                  <span className="text-[7px] text-lo-silver/60 uppercase">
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
                                  <p className="text-[8px] text-lo-silver/60 italic font-serif leading-relaxed">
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
                  <div className="text-[10px] font-bold uppercase tracking-[0.5em] text-lo-silver/40">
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
                          key={`red-ban-${i}`}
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
                          className={`w-7 h-7 lg:w-10 lg:h-10 lol-card overflow-visible border relative group shrink-0 transition-all ${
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
                                    title="Protección táctica para aliado"
                                  />
                                )}
                                {hasDenial && (
                                  <div
                                    className="w-2 h-2 rounded-full bg-lo-gold border border-lo-deep"
                                    title="Denegación de sinergia al rival"
                                  />
                                )}
                              </div>

                              {/* Float-up Tooltip on Hover */}
                              <div className="absolute top-full left-1/2 -translate-x-1/2 mt-2 w-56 bg-lo-border border border-lo-gold/30 rounded-xl p-3 shadow-[0_10px_30px_rgba(0,0,0,0.95)] opacity-0 group-hover:opacity-100 pointer-events-none transition-all duration-300 z-50 text-left backdrop-blur-md">
                                <div className="flex items-center justify-between border-b border-white/5 pb-1 mb-1.5">
                                  <span className="text-[7.5px] font-black text-lo-gold uppercase tracking-[0.2em]">
                                    Impacto del Ban (Hipotético)
                                  </span>
                                  <span className="text-[7px] text-lo-silver/60 uppercase">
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
                                  <p className="text-[8px] text-lo-silver/60 italic font-serif leading-relaxed">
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
                            Análisis de Sinergia de Composición
                          </h3>
                        </div>
                        <button
                          onClick={() => setShowCompPanel(false)}
                          className="p-2 hover:bg-white/5 rounded-full"
                        >
                          <XCircle className="w-5 h-5 text-lo-silver" />
                        </button>
                      </div>

                      {isAnalyzingComp && !compositionAnalysis ? (
                        <div className="py-20 flex flex-col items-center gap-4">
                          <div className="w-12 h-12 border-2 border-lo-gold border-t-transparent rounded-full animate-spin" />
                          <span className="text-[10px] font-bold uppercase tracking-widest text-lo-gold/60 animate-pulse">
                            Ejecutando heurísticas de composición...
                          </span>
                        </div>
                      ) : compositionAnalysis ? (
                        <div className="space-y-8">
                          {isAnalyzingComp && (
                            <div className="text-[10px] font-bold uppercase tracking-widest text-lo-gold/60 animate-pulse">
                              Análisis local listo · mejorando con IA…
                            </div>
                          )}
                          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                            <CompSummaryCard
                              team="Azul"
                              data={compositionAnalysis.blueTeam}
                            />
                            <CompSummaryCard
                              team="Rojo"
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
                              Síntesis Estratégica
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
                                <div className="text-[10px] font-mono tracking-widest text-lo-silver/60 uppercase mb-1">
                                  Balance Estratégico del Draft
                                </div>
                                <h4
                                  className={`text-xl lg:text-3xl font-serif italic mb-2 ${
                                    compositionAnalysis.winner === "BLUE"
                                      ? "text-lo-blue"
                                      : "text-lo-red"
                                  }`}
                                >
                                  Ventaja estratégica de {compositionAnalysis.winner === "BLUE" ? "Azul" : "Rojo"}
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
                                  Ver Resumen Pedagógico
                                </button>
                                <button
                                  onClick={() => setShowDraftReplay(true)}
                                  className="px-7 py-3 bg-cyan-500/15 border border-cyan-500/40 text-cyan-300 rounded-full text-xs font-bold uppercase tracking-widest hover:bg-cyan-500/25 transition-all flex items-center gap-2"
                                >
                                  <Clock className="w-4 h-4" />
                                  Replay del Draft
                                </button>
                                <button
                                  onClick={() =>
                                    champions.length && startNewDraft(champions)
                                  }
                                  className="px-8 py-3 bg-lo-gold text-lo-deep rounded-full text-xs font-bold uppercase tracking-widest hover:bg-white transition-colors"
                                >
                                  Iniciar Nuevo Draft
                                </button>
                              </div>
                            </motion.div>
                          )}
                        </div>
                      ) : (
                        <div className="py-10 text-center text-lo-silver text-sm italic">
                          No se pudo generar el análisis. Intenta nuevamente.
                        </div>
                      )}
                    </div>
                  </motion.div>
                )}

                {isBuilderMode && (
                  <div className="mb-6 max-w-4xl mx-auto w-full px-4 lg:px-0">
                    <div className="bg-lo-deep/60 border border-white/10 rounded-2xl p-1 backdrop-blur-md flex flex-col lg:flex-row gap-6">
                      <div className="flex-1 rounded-xl p-4 flex flex-col justify-center">
                        <div className="flex items-center gap-3 mb-3">
                          <Sword className="w-4 h-4 text-lo-gold" />
                          <span className="text-[10px] font-bold uppercase tracking-widest text-lo-gold">
                            Guía del Constructor Libre
                          </span>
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
                              El panel de decisión recomienda el mejor pick o ban para el espacio activo y explica el porqué.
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
                            ? "bg-lo-gold/10 border-lo-gold/40 shadow-[0_0_25px_rgba(200,170,110,0.15)]"
                            : "bg-lo-border/40 border-lo-gray/30"
                        }`}
                      >
                        <div className="flex items-start justify-between gap-4">
                          <div className="flex-1">
                            <div className="flex items-center gap-2 mb-2">
                              <span
                                className={`text-[8px] font-bold uppercase tracking-widest px-2 py-0.5 rounded ${
                                  isScenarioComplete
                                    ? "bg-lo-gold text-lo-deep font-bold"
                                    : "bg-lo-gold/10 border border-lo-gold/30 text-lo-gold"
                                }`}
                              >
                                {isScenarioComplete
                                  ? "Desafío Táctico Completado"
                                  : "Desafío de Escenario Táctico"}
                              </span>
                              <h2 className="text-sm lg:text-xl font-serif italic text-lo-gold tracking-tight">
                                {scenario.title}
                              </h2>
                            </div>
                            <p className="text-lo-silver text-[10px] lg:text-xs leading-relaxed mb-3">
                              {scenario.description}
                            </p>

                            {isScenarioComplete && scenarioEvaluationRecord ? (
                              <div className="space-y-3 mt-3 pt-3 border-t border-lo-gold/20">
                                <div className="flex items-center justify-between bg-black/40 p-3 rounded-lg border border-lo-gold/20">
                                  <div className="flex items-center gap-3">
                                    <img
                                      src={getChampIconUrl(
                                        scenarioEvaluationRecord.champ.id,
                                      )}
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
                                      Valor de Decisión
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
                                    title="Continuar jugando el draft completo a partir de esta decisión"
                                  >
                                    <Play className="w-3 h-3 fill-current" />
                                    Seguir Draft
                                  </button>
                                  <button
                                    onClick={() =>
                                      setEvaluation(
                                        scenarioEvaluationRecord.evaluation,
                                      )
                                    }
                                    className="px-3 py-1.5 bg-lo-gold text-lo-deep text-[9px] font-bold uppercase tracking-wider rounded-lg hover:bg-white transition-all shadow-md"
                                  >
                                    Ver Evaluación Completa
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
                                    Nuevo Escenario
                                  </button>
                                  <button
                                    onClick={() => setShowLobby(true)}
                                    className="px-3 py-1.5 bg-white/5 border border-white/10 text-lo-silver text-[9px] font-bold uppercase tracking-wider rounded-lg hover:bg-white/10 transition-all"
                                  >
                                    Sala Principal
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
                          </div>
                          <div className="flex items-center gap-2">
                            <button
                              id="open-tactical-progress-banner-btn"
                              onClick={() => setShowTacticalProgressModal(true)}
                              className="px-2.5 py-1 bg-white/5 hover:bg-white/10 border border-white/10 text-lo-silver text-[9px] font-bold uppercase tracking-wider rounded-lg transition-all flex items-center gap-1"
                              title="Ver progreso táctico longitudinal"
                            >
                              <TrendingUp className="w-3 h-3 text-lo-gold" />
                              Progreso ({tacticalHistory.length})
                            </button>
                            {!isScenarioComplete && (
                              <button
                                onClick={() => setScenario(null)}
                                className="p-1 hover:bg-white/5 rounded text-lo-silver/50"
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
                        <div className="w-20 h-20 lg:w-28 lg:h-28 rounded-xl overflow-hidden border-2 border-lo-gold shadow-[0_0_25px_rgba(200,170,110,0.35)] shrink-0">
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
                                  Rol rival oculto — Flex plausible:{' '}
                                  {getChampionRoleProfile(previewChamp.id || previewChamp.name).plausibleRoles.join(" / ")}{' '}
                                  (se deducirá al completarse las restricciones del rival)
                                </span>
                              </div>
                            ) : (
                              <div className="mb-3 text-center md:text-left">
                                <div className="flex items-center gap-2 mb-1.5 justify-center md:justify-start">
                                  <span className="text-[9px] font-bold uppercase tracking-widest text-lo-gold/70">
                                    Seleccionar Rol Asignado:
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
                                            ? "bg-lo-gold border-lo-gold text-lo-deep shadow-[0_0_10px_rgba(200,170,110,0.5)]"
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
                                Al confirmar, {previewChamp.name} ocupará {pendingRoleSwap.role} y el aliado actual rotará a {pendingRoleSwap.displacedRole}.
                              </div>
                            )}

                          {goalValidationError && (
                            <div className="mb-3 p-3 bg-lo-red/15 border border-lo-red/40 rounded-xl text-left flex items-start gap-2.5">
                              <AlertTriangle className="w-4 h-4 text-lo-red shrink-0 mt-0.5" />
                              <div className="flex-1 text-[11px] text-lo-beige leading-snug">
                                <span className="font-semibold text-lo-red block mb-0.5">Objetivo demasiado extenso</span>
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
                              {isPickType ? "LOCK IN" : "BAN"}
                              <CheckCircle2 className="w-4 h-4 group-hover:scale-110 transition-transform" />
                            </button>
                            <button
                              onClick={() => {
                                setPreviewChamp(null);
                                setPendingRoleSwap(null);
                              }}
                              className="w-full sm:w-auto px-5 py-2.5 lg:px-6 lg:py-3 bg-lo-gray/20 border border-lo-gray/50 rounded-xl font-bold uppercase tracking-[0.1em] text-[9px] lg:text-xs text-lo-silver hover:bg-lo-gray/40 transition-all font-mono"
                            >
                              CANCELAR
                            </button>
                            <button
                              onClick={() => setSelectedCodexChamp(previewChamp)}
                              className="w-full sm:w-auto px-5 py-2.5 lg:px-6 lg:py-3 bg-lo-gold/10 border border-lo-gold/30 rounded-xl font-bold uppercase tracking-[0.1em] text-[10px] text-lo-gold hover:bg-lo-gold/20 hover:border-lo-gold transition-all flex items-center justify-center gap-1.5 font-mono"
                              title="Ver habilidades, estadísticas completas y consejos estratégicos"
                            >
                              <Info className="w-3.5 h-3.5" />
                              VER CÓDEX
                            </button>
                          </div>
                        </div>
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>

                {!evaluation && !evaluating && (
                  <motion.div
                    initial={{ opacity: 0, scale: 0.98 }}
                    animate={{ opacity: 1, scale: 1 }}
                    className="flex-1 flex flex-col"
                  >
                    {/* Selector de modo del Sandbox */}
                    <div
                      className="flex flex-wrap items-center justify-between gap-2 mb-3 px-3 py-2 rounded-xl bg-lo-deep/70 border border-white/10"
                      data-testid="sandbox-mode-switcher"
                    >
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="text-[10px] font-mono uppercase tracking-wider text-lo-silver/80 mr-1">
                          Modo:
                        </span>
                        <button
                          type="button"
                          onClick={() => {
                            if (!isBuilderMode) void toggleBuilderMode();
                          }}
                          className={`px-2.5 py-1 rounded border text-[10px] font-semibold uppercase tracking-wider cursor-pointer whitespace-nowrap shrink-0 transition-colors ${
                            isBuilderMode && !isCompetitiveMode
                              ? "border-lo-gold bg-lo-gold/15 text-lo-gold"
                              : "border-white/15 text-lo-silver hover:text-white"
                          }`}
                        >
                          Sandbox Libre
                        </button>
                        <button
                          type="button"
                          data-testid="mode-competitive-btn"
                          onClick={() => enterCompetitiveMode()}
                          className={`px-2.5 py-1 rounded border text-[10px] font-semibold uppercase tracking-wider cursor-pointer whitespace-nowrap shrink-0 transition-colors ${
                            isCompetitiveMode
                              ? "border-emerald-400/70 bg-emerald-500/15 text-emerald-200"
                              : "border-white/15 text-lo-silver hover:text-white"
                          }`}
                        >
                          Modo Competitivo
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            if (isBuilderMode || isCompetitiveMode) {
                              setIsCompetitiveMode(false);
                              if (isBuilderMode) {
                                void toggleBuilderMode();
                              } else {
                                setDraft((prev) =>
                                  prev
                                    ? advanceToNextUncompletedTurn({
                                        ...prev,
                                        blueBans: (prev.blueBans || []).filter(Boolean),
                                        redBans: (prev.redBans || []).filter(Boolean),
                                      })
                                    : prev,
                                );
                              }
                            }
                          }}
                          className={`px-2.5 py-1 rounded border text-[10px] font-semibold uppercase tracking-wider cursor-pointer whitespace-nowrap shrink-0 transition-colors ${
                            !isBuilderMode && !isCompetitiveMode
                              ? "border-lo-blue bg-lo-blue/15 text-[#00a3db]"
                              : "border-white/15 text-lo-silver hover:text-white"
                          }`}
                        >
                          Guiado / vs IA
                        </button>
                      </div>

                      {isCompetitiveMode && draft && (
                        <div className="flex flex-wrap items-center gap-2">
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
                            Nuestro lado: {draft.playerSide === "BLUE" ? "AZUL" : "ROJO"}
                          </button>
                          <span className="text-[10px] font-mono text-lo-silver/80">
                            Rival oculto/flex · Maestría activa
                          </span>
                        </div>
                      )}
                    </div>

                    <div className="flex flex-col lg:flex-row gap-3 lg:gap-4 mb-4 lg:mb-8 bg-lo-border/50 border border-lo-border p-3 lg:p-4 rounded-xl lg:rounded-2xl items-center backdrop-blur-sm">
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
                              ? "Torneo en Vivo"
                              : isBuilderMode
                                ? "Composición Libre"
                                : "Fase Táctica"}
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
                                ? `${currentTurn.type === "BAN" ? "BAN" : "PICK"} ${currentTurn.side === "BLUE" ? "AZUL" : "ROJO"}${currentTurn.side === draft?.playerSide ? " (TUYO)" : " (RIVAL)"}`
                                : "DRAFT COMPLETO"
                              : isBuilderMode
                                ? `COMPOSICIÓN ${draft?.playerSide === "BLUE" ? "AZUL" : "ROJA"}`
                                : `${currentTurn?.type === "BAN" ? "BAN" : "PICK"} ${currentTurn?.side === "BLUE" ? "AZUL" : "ROJO"}`}
                          </div>
                        </div>
                      </div>

                      {isAiThinking && (
                        <div className="flex items-center gap-2 px-3 py-1.5 bg-lo-red/5 border border-lo-red/20 rounded-lg shadow-[0_0_15px_rgba(238,90,90,0.1)]">
                          <div className="w-1.5 h-1.5 bg-lo-red rounded-full animate-pulse shadow-[0_0_5px_#ee5a5a]" />
                          <span className="text-[9px] font-bold uppercase tracking-widest text-lo-red italic">
                            Rival pensando...
                          </span>
                        </div>
                      )}

                      {!isCompetitiveMode && isPlayerTurn && !evaluating && !isAiThinking && (
                        <div className="flex items-center gap-2 px-3 py-1.5 bg-lo-gold/10 border border-lo-gold/30 rounded-lg shadow-[0_0_10px_rgba(200,170,110,0.2)]">
                          <div className="w-1.5 h-1.5 bg-lo-gold rounded-full animate-pulse shadow-[0_0_5px_#c8aa6e]" />
                          <span className="text-[9px] font-bold uppercase tracking-widest text-lo-gold">
                            Tu Turno
                          </span>
                        </div>
                      )}

                      {evaluating && (
                        <div className="flex items-center gap-2 px-3 py-1.5 bg-lo-gold/5 border border-lo-gold/20 rounded-lg">
                          <div className="w-1.5 h-1.5 bg-lo-gold rounded-full animate-spin" />
                          <span className="text-[9px] font-bold uppercase tracking-widest text-lo-gold italic">
                            Analizando Estrategia...
                          </span>
                        </div>
                      )}

                      <div className="relative flex-1 w-full">
                        <Search className="absolute left-3 lg:left-4 top-1/2 -translate-y-1/2 w-3 h-3 lg:w-4 lg:h-4 text-lo-silver" />
                        <input
                          type="text"
                          placeholder={
                            isCompetitiveMode
                              ? "Buscar pick/ban propio o rival..."
                              : "Buscar campeón..."
                          }
                          value={searchTerm}
                          onChange={(e) => setSearchTerm(e.target.value)}
                          disabled={!isPlayerTurn && !isBuilderMode && !isCompetitiveMode}
                          className="w-full bg-lo-deep/60 border border-lo-gray/50 rounded-lg lg:rounded-xl py-2 lg:py-3.5 pl-10 lg:pl-12 pr-4 text-[10px] lg:text-sm focus:outline-none focus:ring-2 focus:ring-lo-gold/50 transition-all font-mono placeholder:opacity-30"
                        />
                      </div>

                      <button
                        onClick={() =>
                          setShowSynergyOverlay(!showSynergyOverlay)
                        }
                        disabled={teammateIds.length === 0}
                        title={
                          teammateIds.length === 0
                            ? "Selecciona al menos un compañero para ver mapa de sinergias"
                            : "Resaltar sinergias directas"
                        }
                        className={`flex items-center gap-2 px-4 py-2 lg:py-3.5 rounded-lg lg:rounded-xl border text-[9px] lg:text-xs font-bold uppercase tracking-[0.15em] transition-all shadow-md shrink-0 cursor-pointer ${
                          showSynergyOverlay && teammateIds.length > 0
                            ? "bg-lo-gold/20 border-lo-gold text-lo-gold shadow-[0_0_15px_rgba(200,170,110,0.35)] font-black"
                            : teammateIds.length === 0
                              ? "opacity-40 border-lo-gray/20 text-lo-silver/40 cursor-not-allowed bg-transparent"
                              : "bg-lo-deep/40 border-lo-gray/50 text-lo-silver hover:border-lo-silver hover:bg-lo-gray/5"
                        }`}
                      >
                        <Sparkles
                          className={`w-3.5 h-3.5 ${showSynergyOverlay && teammateIds.length > 0 ? "animate-pulse text-lo-gold" : "text-lo-silver/60"}`}
                        />
                        <span>Mapa de Sinergias</span>
                      </button>
                    </div>

                    <label
                      className="mb-2 flex items-center gap-2 text-xs text-lo-silver cursor-pointer"
                      title="Suma un bono acotado por maestría de por vida, solo a picks que ya son competitivos (no rescata counterpicks ni malas jugadas)."
                    >
                      <input
                        type="checkbox"
                        data-testid="mastery-aware-toggle"
                        checked={isCompetitiveMode || masteryAware}
                        disabled={isCompetitiveMode}
                        onChange={(e) => toggleMasteryAware(e.target.checked)}
                      />
                      {isCompetitiveMode
                        ? "Considerar maestría y experiencia del equipo (siempre activo en Modo Competitivo)"
                        : "Considerar maestría en las recomendaciones"}
                    </label>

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
                    )}

                    {/* Sandbox Libre: sin Decision Center; solo las interacciones causales del tablero */}
                    {draft && !isDraftComplete && isBuilderMode && (
                      <div className="mb-4">
                        <InteractionsPanel draft={draft} perspective="BOTH" />
                      </div>
                    )}

                    <div className="flex flex-col gap-3 mb-6">
                      {/* Lane / Role Filter Row */}
                      <div className="flex items-center gap-2 overflow-x-auto pb-1 no-scrollbar">
                        <span className="text-[9px] font-bold uppercase tracking-wider text-lo-silver/40 shrink-0 select-none mr-2">
                          Líneas:
                        </span>
                        {["all", "TOP", "JUNGLE", "MID", "ADC", "SUPPORT"].map(
                          (role) => (
                            <button
                              key={role}
                              onClick={() => setActiveRoleFilter(role as any)}
                              className={`px-3 py-1.5 rounded-md text-[8px] font-bold uppercase tracking-[0.15em] transition-all whitespace-nowrap border ${
                                activeRoleFilter === role
                                  ? "bg-lo-blue/20 border-lo-blue text-[#00a3db] shadow-[0_0_12px_rgba(0,163,219,0.25)]"
                                  : "bg-transparent border-lo-gray/20 text-lo-silver hover:border-lo-silver hover:bg-lo-gray/5"
                              }`}
                            >
                              {role === "all" ? "Todas" : role}
                            </button>
                          ),
                        )}
                      </div>

                      {/* Class / Type Tag Filter Row */}
                      <div className="flex items-center gap-2 overflow-x-auto pb-1 no-scrollbar">
                        <span className="text-[9px] font-bold uppercase tracking-wider text-lo-silver/40 shrink-0 select-none mr-2">
                          Clases:
                        </span>
                        {[
                          { id: "all", label: "Todas" },
                          { id: "tank", label: "Tanque" },
                          { id: "mage", label: "Mago" },
                          { id: "assassin", label: "Asesino" },
                          { id: "marksman", label: "Tirador" },
                          { id: "support", label: "Soporte" },
                          { id: "fighter", label: "Luchador" },
                        ].map((tab) => (
                          <button
                            key={tab.id}
                            onClick={() => setActiveTab(tab.id as any)}
                            className={`px-3 py-1.5 rounded-md text-[8px] font-bold uppercase tracking-[0.15em] transition-all whitespace-nowrap border ${
                              activeTab === tab.id
                                ? "bg-lo-gold/20 border-lo-gold text-lo-gold shadow-[0_0_12px_rgba(200,170,110,0.25)]"
                                : "bg-transparent border-lo-gray/20 text-lo-silver hover:border-lo-silver hover:bg-lo-gray/5"
                            }`}
                          >
                            {tab.label}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div className="grid grid-cols-4 sm:grid-cols-6 md:grid-cols-8 lg:grid-cols-10 gap-3">
                      {filteredChampions.length === 0 ? (
                        <div className="col-span-full py-10 text-center">
                          <p className="text-lo-silver text-sm italic">
                            No hay campeones que coincidan con la búsqueda.
                          </p>
                          <button
                            onClick={() => {
                              setSearchTerm("");
                              setActiveTab("all");
                              setActiveRoleFilter("all");
                            }}
                            className="mt-4 text-lo-gold text-[10px] font-bold uppercase tracking-widest underline underline-offset-4"
                          >
                            Restablecer Filtros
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
                              onClick={() => !isDisabled && handleChampClick(champ)}
                              className={`group relative aspect-square rounded-xl overflow-hidden border transition-all duration-200 ${
                                isDisabled
                                  ? "opacity-40 grayscale-[0.8] border-transparent cursor-not-allowed"
                                  : previewChamp?.id === champ.id
                                    ? "border-lo-gold ring-2 ring-lo-gold/40 scale-105 z-10 shadow-[0_8px_24px_-6px_rgba(200,170,110,0.45)] cursor-pointer"
                                    : hasGridSynergy
                                      ? "border-lo-gold scale-[1.02] shadow-[0_0_15px_rgba(200,170,110,0.5)] z-10 cursor-pointer"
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
                                  title="Bloqueado por Fearless Draft en esta serie"
                                >
                                  <Lock className="w-2.5 h-2.5" />
                                </div>
                              )}

                              {/* Hover over-layer absolute info click icon */}
                              {!isDisabled && (
                                <button
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    setSelectedCodexChamp(champ);
                                  }}
                                  className="absolute top-1.5 left-1.5 z-40 bg-lo-deep/90 border border-lo-gold/30 hover:border-lo-gold hover:bg-lo-gold hover:text-lo-deep text-lo-gold p-1.5 rounded-md transition-all opacity-0 group-hover:opacity-100 shadow-md"
                                  title={`Ver ficha de ${champ.name} en el Códice`}
                                >
                                  <Info className="w-3 h-3" />
                                </button>
                              )}

                              {/* Synergy indicator sparkle badge */}
                              {hasGridSynergy && !isFearlessLocked && (
                                <div className="absolute top-1 right-1 z-10 bg-lo-gold text-lo-deep p-0.5 rounded-full shadow-[0_0_8px_#c8aa6e]">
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
                                      SINERGIA
                                    </span>
                                    <div className="text-[6px] leading-tight text-lo-silver font-serif italic line-clamp-2">
                                      Combina con{" "}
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
                    </div>
                  </motion.div>
                )}

                {evaluating && (
                  <div className="flex-1 flex flex-col items-center justify-center">
                    <motion.div
                      animate={{ rotate: 360, scale: [1, 1.2, 1] }}
                      transition={{ duration: 3, repeat: Infinity }}
                      className="w-32 h-32 relative flex items-center justify-center p-8 bg-lo-gold/10 border border-lo-gold/30 rounded-full mb-8 shadow-[0_0_50px_rgba(200,170,110,0.2)]"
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
                  <motion.div
                    initial={{ opacity: 0, y: 30 }}
                    animate={{ opacity: 1, y: 0 }}
                    className="max-w-5xl mx-auto w-full space-y-10 pb-20"
                  >
                    <div className="bg-lo-border/90 border-2 border-lo-gold/30 p-6 lg:p-10 rounded-3xl lg:rounded-[2.5rem] relative overflow-hidden backdrop-blur-2xl shadow-2xl">
                      <div className="flex flex-col md:flex-row gap-6 lg:gap-12 items-start relative z-10">
                        <div className="flex flex-col items-center gap-6 shrink-0 w-full md:w-auto">
                          <div className="relative w-32 h-32 lg:w-48 lg:h-48 flex items-center justify-center scale-100 lg:scale-110">
                            <svg className="w-full h-full transform -rotate-90">
                              <circle
                                cx="64"
                                cy="64"
                                r="60"
                                stroke="currentColor"
                                strokeWidth="6"
                                fill="transparent"
                                className="text-lo-deep/50 lg:hidden"
                              />
                              <circle
                                cx="96"
                                cy="96"
                                r="90"
                                stroke="currentColor"
                                strokeWidth="10"
                                fill="transparent"
                                className="text-lo-deep/50 hidden lg:block"
                              />

                              <circle
                                cx="64"
                                cy="64"
                                r="60"
                                stroke="currentColor"
                                strokeWidth="6"
                                fill="transparent"
                                strokeDasharray={377}
                                strokeDashoffset={
                                  evaluation.isUnavailable
                                    ? 377
                                    : 377 -
                                      (377 *
                                        (debateResponse?.finalScore ??
                                          evaluation.score)) /
                                        100
                                }
                                className={`${evaluation.isUnavailable ? "text-lo-silver/30" : (debateResponse?.finalScore ?? evaluation.score) > 75 ? "text-green-500" : (debateResponse?.finalScore ?? evaluation.score) > 50 ? "text-lo-gold" : "text-lo-red"} transition-all duration-1000 shadow-[0_0_10px_currentColor] lg:hidden`}
                              />
                              <circle
                                cx="96"
                                cy="96"
                                r="90"
                                stroke="currentColor"
                                strokeWidth="10"
                                fill="transparent"
                                strokeDasharray={565}
                                strokeDashoffset={
                                  evaluation.isUnavailable
                                    ? 565
                                    : 565 -
                                      (565 *
                                        (debateResponse?.finalScore ??
                                          evaluation.score)) /
                                        100
                                }
                                className={`${evaluation.isUnavailable ? "text-lo-silver/30" : (debateResponse?.finalScore ?? evaluation.score) > 75 ? "text-green-500" : (debateResponse?.finalScore ?? evaluation.score) > 50 ? "text-lo-gold" : "text-lo-red"} transition-all duration-1000 shadow-[0_0_10px_currentColor] hidden lg:block`}
                              />
                            </svg>
                            <div className="absolute flex flex-col items-center">
                              <span className="text-4xl lg:text-6xl font-bold font-mono tracking-tighter italic tabular-nums">
                                {evaluation.isUnavailable ? "N/A" : (debateResponse?.finalScore ?? evaluation.score)}
                              </span>
                              <span className="text-[8px] lg:text-[10px] font-bold uppercase tracking-[0.3em] text-lo-silver mt-[-5px] whitespace-nowrap">
                                {evaluation.isUnavailable ? "Fuera de línea" : "Valor Global"}
                              </span>
                            </div>
                          </div>

                          {selectedChamp && (
                            <div className="text-center">
                              <div className="w-24 h-24 rounded-2xl overflow-hidden border-2 border-lo-gold/30 mb-3 mx-auto">
                                <img
                                  src={getChampIconUrl(selectedChamp.id)}
                                  alt={selectedChamp.name}
                                  referrerPolicy="no-referrer"
                                  onError={(e) => handleChampIconError(e, selectedChamp.id)}
                                  className="w-full h-full object-cover"
                                />
                              </div>
                              <h4 className="text-lg font-serif italic text-lo-gold">
                                {selectedChamp.name}
                              </h4>
                            </div>
                          )}
                        </div>

                        <div className="flex-1 space-y-6">
                          <div className="flex flex-wrap items-center gap-3">
                            <div className={`px-4 py-1.5 text-lo-deep text-[10px] font-bold uppercase tracking-[0.25em] rounded-lg whitespace-nowrap ${
                              evaluation.isUnavailable ? "bg-lo-silver text-lo-deep" : "bg-lo-gold text-lo-deep"
                            }`}>
                              {evaluation.isUnavailable ? "Evaluación No Disponible" : "Evaluación Táctica"}
                            </div>
                            {!evaluation.isUnavailable && (() => {
                              const origin = evaluation.analysisOrigin || evaluation.evidencePackage?.analysisOrigin || "INTERNAL_ENGINE";
                              const isAi = origin === "AI_ENHANCED";
                              return (
                                <div
                                  className={`px-3 py-1.5 rounded-lg text-[10px] font-mono font-bold uppercase tracking-wider border whitespace-nowrap ${
                                    isAi
                                      ? "bg-lo-blue/10 border-lo-blue/30 text-[#00a3db]"
                                      : "bg-emerald-500/10 border-emerald-500/30 text-emerald-300"
                                  }`}
                                >
                                  {isAi ? "Motor + IA" : "Motor Determinista"}
                                </div>
                              );
                            })()}
                            {(() => {
                              const conf = evaluation.confidence || evaluation.evidencePackage?.confidence;
                              if (!conf || evaluation.isUnavailable) return null;
                              const confStyles = conf.level === "HIGH"
                                ? "bg-emerald-500/10 border-emerald-500/30 text-emerald-300"
                                : conf.level === "MEDIUM"
                                ? "bg-amber-500/10 border-amber-500/30 text-amber-300"
                                : "bg-rose-500/10 border-rose-500/30 text-rose-300";
                              const confLabel = conf.level === "HIGH" ? "Alta" : conf.level === "MEDIUM" ? "Media" : "Baja";
                              return (
                                <div
                                  className={`px-3 py-1.5 rounded-lg text-[10px] font-mono font-bold uppercase tracking-wider border tabular-nums whitespace-nowrap ${confStyles}`}
                                  title={conf.caveats?.join(" ") || conf.factors?.join(" ") || ""}
                                >
                                  Confianza: {confLabel} ({conf.score}%)
                                </div>
                              );
                            })()}
                            {debateResponse && (
                              <div
                                className={`px-4 py-1.5 rounded-lg text-[10px] font-bold uppercase tracking-[0.15em] border whitespace-nowrap ${debateResponse.agreesWithUser ? "bg-green-500/10 border-green-500/30 text-green-400" : "bg-lo-red/10 border-lo-red/30 text-lo-red"}`}
                              >
                                Debate:{" "}
                                {debateResponse.agreesWithUser
                                  ? "Criterio Ajustado"
                                  : "Veredicto Mantenido"}
                              </div>
                            )}
                          </div>

                          {/* Dual-Dimension Strategic Evaluation Panels: Lane Value vs Composition Value */}
                          {!evaluation.isUnavailable && (typeof evaluation.laneValue === "number" || typeof evaluation.compositionValue === "number") && (
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                              {/* Lane Value Dimension */}
                              <div className="p-4 rounded-2xl bg-lo-deep/60 border border-lo-gray/30 space-y-2 relative overflow-hidden">
                                <div className="flex items-center justify-between">
                                  <div className="flex items-center gap-2">
                                    <Swords className="w-4 h-4 text-amber-400" />
                                    <span className="text-[10px] font-bold uppercase tracking-widest text-amber-400 font-mono">
                                      Valor de Línea
                                    </span>
                                  </div>
                                  <span className={`text-base font-bold font-mono px-2.5 py-0.5 rounded-md border tabular-nums ${
                                    (evaluation.laneValue ?? 0) >= 73
                                      ? "text-emerald-400 bg-emerald-500/10 border-emerald-500/30"
                                      : (evaluation.laneValue ?? 0) >= 56
                                      ? "text-amber-400 bg-amber-500/10 border-amber-500/30"
                                      : "text-rose-400 bg-rose-500/10 border-rose-500/30"
                                  }`}>
                                    {evaluation.laneValue ?? "—"}/100
                                  </span>
                                </div>
                                <p className="text-[9px] uppercase tracking-wider text-lo-silver/70 font-mono">
                                  Matchup Directo y Fase Temprana
                                </p>
                                {evaluation.laneAnalysis && (
                                  <p className="text-xs text-lo-beige/90 leading-relaxed font-serif italic pt-1">
                                    {evaluation.laneAnalysis}
                                  </p>
                                )}
                              </div>

                              {/* Composition Value Dimension */}
                              <div className="p-4 rounded-2xl bg-lo-deep/60 border border-lo-gray/30 space-y-2 relative overflow-hidden">
                                <div className="flex items-center justify-between">
                                  <div className="flex items-center gap-2">
                                    <Shield className="w-4 h-4 text-cyan-400" />
                                    <span className="text-[10px] font-bold uppercase tracking-widest text-cyan-400 font-mono">
                                      Valor de Composición
                                    </span>
                                  </div>
                                  <span className={`text-base font-bold font-mono px-2.5 py-0.5 rounded-md border tabular-nums ${
                                    (evaluation.compositionValue ?? 0) >= 73
                                      ? "text-emerald-400 bg-emerald-500/10 border-emerald-500/30"
                                      : (evaluation.compositionValue ?? 0) >= 56
                                      ? "text-cyan-400 bg-cyan-500/10 border-cyan-500/30"
                                      : "text-rose-400 bg-rose-500/10 border-rose-500/30"
                                  }`}>
                                    {evaluation.compositionValue ?? "—"}/100
                                  </span>
                                </div>
                                <p className="text-[9px] uppercase tracking-wider text-lo-silver/70 font-mono">
                                  Sinergias 5v5 y Condiciones de Victoria
                                </p>
                                {evaluation.compositionAnalysis && (
                                  <p className="text-xs text-lo-beige/90 leading-relaxed font-serif italic pt-1">
                                    {evaluation.compositionAnalysis}
                                  </p>
                                )}
                              </div>
                            </div>
                          )}

                          {evaluation.isUnavailable ? (
                            <div className="p-5 rounded-2xl bg-amber-500/10 border border-amber-500/30 text-left space-y-3">
                              <div className="flex items-center gap-2 text-amber-400 font-mono font-bold uppercase tracking-wider text-xs">
                                <AlertTriangle className="w-4 h-4 shrink-0" />
                                Evaluación no disponible temporalmente
                              </div>
                              <p className="text-xs lg:text-sm text-lo-beige/90 leading-relaxed font-sans not-italic">
                                El motor de análisis estratégico no pudo evaluar esta decisión debido a una indisponibilidad temporal del servicio.
                                Esto <span className="text-amber-300 font-semibold">no representa una mala jugada ni una calificación de error</span>.
                                Esta decisión <span className="text-amber-300 font-semibold">no fue registrada como BLUNDER ni afectará tus estadísticas de progreso</span>.
                              </p>
                              {evaluation.explanation && (
                                <p className="text-xs text-lo-silver/70 font-mono italic">
                                  {evaluation.explanation}
                                </p>
                              )}
                              <div className="pt-1">
                                <button
                                  type="button"
                                  onClick={handleRetryEvaluation}
                                  disabled={evaluating}
                                  className="px-4 py-2.5 bg-lo-gold text-lo-deep font-bold uppercase tracking-wider text-[11px] rounded-xl hover:bg-white transition-all flex items-center gap-2 disabled:opacity-50"
                                >
                                  <RotateCcw className={`w-3.5 h-3.5 ${evaluating ? "animate-spin" : ""}`} />
                                  {evaluating ? "Reintentando..." : "Reintentar Evaluación"}
                                </button>
                              </div>
                            </div>
                          ) : (
                            <div className="prose prose-invert max-w-none text-lo-beige/90 text-sm lg:text-lg leading-relaxed font-serif italic space-y-4 whitespace-pre-line text-center lg:text-left">
                              {debateResponse ? (
                                debateResponse.aiVerdict
                              ) : (
                                <div className="space-y-4 not-prose">
                                  {evaluation.overallAnalysis && (
                                    <div className="p-4 rounded-xl bg-lo-gold/5 border border-lo-gold/20 text-xs lg:text-sm font-sans not-italic text-lo-beige/90 space-y-1.5 text-left">
                                      <div className="text-[10px] font-bold uppercase tracking-widest text-lo-gold font-mono">
                                        Síntesis Estratégica Global
                                      </div>
                                      <p className="leading-relaxed">{evaluation.overallAnalysis}</p>
                                    </div>
                                  )}
                                  <div className="text-sm lg:text-base leading-relaxed font-serif italic text-lo-beige/90 text-left">
                                    {evaluation.explanation}
                                  </div>
                                </div>
                              )}
                            </div>
                          )}

                          {/* Debate System */}
                          {!debateResponse && !evaluation.isUnavailable && (
                            <div className="mt-10 pt-8 border-t border-white/5 space-y-4">
                              <div className="flex items-center gap-3">
                                <Brain className="w-4 h-4 text-lo-gold" />
                                <span className="text-[10px] font-bold uppercase tracking-[0.2em] text-lo-gold">
                                  ¿En desacuerdo con el análisis? Defiende tu criterio estratégico.
                                </span>
                              </div>
                              <div className="flex gap-4">
                                <textarea
                                  value={debateText}
                                  onChange={(e) =>
                                    setDebateText(e.target.value)
                                  }
                                  placeholder="Argumenta tu lectura táctica (ej. 'Este pick conserva ambigüedad de líneas para evitar counter directo en mid')..."
                                  className="flex-1 bg-white/5 border border-white/10 rounded-xl p-4 text-sm focus:outline-none focus:ring-1 focus:ring-lo-gold/50 transition-all min-h-[100px] font-serif"
                                />
                                <button
                                  onClick={handleDebateSubmit}
                                  disabled={!debateText || isDebating}
                                  className="self-end px-6 py-4 bg-lo-border border border-lo-gold/30 rounded-xl text-xs font-bold uppercase tracking-widest hover:bg-lo-gold/10 disabled:opacity-30 disabled:grayscale transition-all h-full whitespace-nowrap"
                                >
                                  {isDebating ? "EVALUANDO..." : "DEBATIR"}
                                </button>
                              </div>
                            </div>
                          )}
                        </div>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                      <AnalysisPanel
                        title="Fortalezas Estratégicas"
                        items={evaluation.pros}
                        icon={
                          <CheckCircle2 className="w-5 h-5 text-green-500" />
                        }
                        color="green"
                      />
                      <AnalysisPanel
                        title="Riesgos y Vulnerabilidades"
                        items={evaluation.cons}
                        icon={<XCircle className="w-5 h-5 text-lo-red" />}
                        color="red"
                      />
                    </div>

                    {/* Pedagogical Principle & Learning Insight */}
                    {evaluation.insight && (
                      <DecisionInsightCard
                        insight={evaluation.insight}
                        evidencePackage={evaluation.evidencePackage}
                        confidence={evaluation.confidence}
                        analysisOrigin={evaluation.analysisOrigin}
                        strategicReasoning={evaluation.strategicReasoning}
                        decisionTrace={evaluation.decisionTrace}
                        blindPickBreakdown={evaluation.blindPickBreakdown}
                      />
                    )}

                    <div className="bg-lo-gold/5 border border-lo-gold/20 p-6 lg:p-10 rounded-3xl lg:rounded-[2.5rem] space-y-8">
                      <div className="flex items-center gap-4">
                        <Zap className="w-6 h-6 text-lo-gold" />
                        <h4 className="text-xs lg:text-sm font-bold uppercase tracking-[0.3em] text-lo-gold underline decoration-lo-gold/30 underline-offset-8">
                          Consejos
                        </h4>
                      </div>
                      <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
                        {evaluation.tacticalTips.map((tip, i) => (
                          <div key={i} className="flex flex-col gap-4">
                            <div className="flex items-center justify-center w-10 h-10 rounded-full bg-lo-gold/10 border border-lo-gold/40 text-lo-gold font-mono text-sm font-bold shrink-0">
                              {i + 1}
                            </div>
                            <p className="text-xs lg:text-sm text-lo-beige/80 leading-relaxed font-serif italic">
                              {tip}
                            </p>
                          </div>
                        ))}
                      </div>
                    </div>

                    <div className="flex flex-col md:flex-row gap-8 items-center bg-lo-border/30 p-6 lg:p-10 rounded-3xl lg:rounded-[2.5rem] border border-white/5">
                      {evaluation.alternativeSuggestions && evaluation.alternativeSuggestions.length > 0 && (
                        <div className="flex-1 w-full space-y-4">
                          <div className="flex items-center gap-3 mb-2">
                            <Sword className="w-4 h-4 text-lo-gold" />
                            <div className="text-[10px] font-bold uppercase tracking-widest text-lo-gold">
                              Alternativas Tácticas
                            </div>
                          </div>
                          <div className="flex flex-wrap gap-3">
                            {evaluation.alternativeSuggestions.map((alt, i) => (
                              <div
                                key={i}
                                className="px-5 py-2.5 bg-lo-deep/60 border border-lo-gold/30 rounded-xl text-xs font-bold text-lo-gold uppercase tracking-widest hover:border-lo-gold shadow-lg transition-all cursor-default"
                              >
                                {alt}
                              </div>
                            ))}
                          </div>
                        </div>
                      )}
                      {scenario ? (
                        <div className="flex flex-wrap gap-3 w-full md:w-auto items-center">
                          {evaluation.isUnavailable && (
                            <button
                              onClick={handleRetryEvaluation}
                              disabled={evaluating}
                              className="px-5 py-5 bg-amber-500/20 border border-amber-500/50 text-amber-300 font-bold uppercase tracking-[0.2em] text-xs rounded-2xl hover:bg-amber-500/30 active:scale-95 transition-all shadow-lg flex items-center justify-center gap-2 disabled:opacity-50"
                            >
                              <RotateCcw className={`w-4 h-4 ${evaluating ? "animate-spin" : ""}`} />
                              REINTENTAR EVALUACIÓN
                            </button>
                          )}
                          <button
                            id="retry-scenario-decision-btn"
                            onClick={handleRetryDilemma}
                            className="px-5 py-5 bg-lo-blue/10 border border-lo-blue/40 text-[#00a3db] font-bold uppercase tracking-[0.2em] text-xs rounded-2xl hover:bg-lo-blue/20 active:scale-95 transition-all shadow-lg flex items-center justify-center gap-2"
                            title="Probar otra selección para este mismo dilema táctico"
                          >
                            <RotateCcw className="w-4 h-4" />
                            REINTENTAR DECISIÓN
                          </button>
                          <button
                            onClick={handleNewScenarioFromEvaluation}
                            className="px-6 py-5 bg-lo-gold text-lo-deep font-black uppercase tracking-[0.25em] text-xs rounded-2xl hover:bg-white hover:scale-[1.02] active:scale-95 transition-all shadow-xl flex items-center justify-center gap-2 group"
                          >
                            <Sparkles className="w-4 h-4" />
                            NUEVO ESCENARIO
                            <ChevronRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
                          </button>
                          <button
                            onClick={handleInspectScenarioBoard}
                            className="px-5 py-5 bg-white/5 border border-lo-gold/40 text-lo-gold font-bold uppercase tracking-[0.2em] text-xs rounded-2xl hover:bg-lo-gold/10 hover:border-lo-gold active:scale-95 transition-all shadow-lg flex items-center justify-center gap-2"
                          >
                            <CheckCircle2 className="w-4 h-4" />
                            VER TABLERO
                          </button>
                          <button
                            id="continue-scenario-draft-btn"
                            onClick={handleContinueScenarioDraft}
                            className="px-6 py-5 bg-emerald-500 text-black font-black uppercase tracking-[0.25em] text-xs rounded-2xl hover:bg-emerald-400 hover:scale-[1.02] active:scale-95 transition-all shadow-[0_0_20px_rgba(16,185,129,0.3)] flex items-center justify-center gap-2"
                            title="Continuar jugando el draft completo a partir de esta decisión"
                          >
                            <Play className="w-4 h-4 fill-current" />
                            SEGUIR DRAFT
                          </button>
                          <button
                            onClick={() => {
                              setEvaluation(null);
                              setSelectedChamp(null);
                              setShowLobby(true);
                            }}
                            className="px-4 py-5 bg-white/5 border border-white/10 text-lo-silver font-bold uppercase tracking-widest text-[10px] rounded-2xl hover:bg-white/10 hover:text-white transition-all"
                          >
                            SALA PRINCIPAL
                          </button>
                        </div>
                      ) : (
                        <div className="flex flex-col sm:flex-row gap-3 w-full md:w-auto">
                          {evaluation.isUnavailable && (
                            <button
                              onClick={handleRetryEvaluation}
                              disabled={evaluating}
                              className="px-6 py-5 bg-amber-500/20 border border-amber-500/50 text-amber-300 font-bold uppercase tracking-[0.2em] text-xs rounded-2xl hover:bg-amber-500/30 active:scale-95 transition-all shadow-lg flex items-center justify-center gap-2 disabled:opacity-50"
                            >
                              <RotateCcw className={`w-4 h-4 ${evaluating ? "animate-spin" : ""}`} />
                              REINTENTAR EVALUACIÓN
                            </button>
                          )}
                          <button
                            onClick={proceedAfterEvaluation}
                            className={`w-full ${evaluation.alternativeSuggestions && evaluation.alternativeSuggestions.length > 0 ? "md:w-80" : "w-full"} py-8 bg-lo-gold text-lo-deep font-bold uppercase tracking-[0.4em] text-sm rounded-3xl hover:bg-lo-beige hover:scale-[1.02] active:scale-95 transition-all shadow-2xl flex items-center justify-center gap-4 group`}
                          >
                            CONTINUAR DRAFT
                            <ChevronRight className="w-6 h-6 group-hover:translate-x-2 transition-transform" />
                          </button>
                        </div>
                      )}
                    </div>
                  </motion.div>
                )}
              </div>
            </section>

            <aside className="hidden lg:flex w-64 bg-lo-deep flex-col p-4 h-full border-l border-lo-border/50 shrink-0 overflow-hidden">
              <div className="flex items-center justify-between lg:justify-start gap-2 mb-2 shrink-0">
                <div className="flex items-center gap-2">
                  <div className="w-2 h-2 rounded-full bg-lo-red shadow-[0_0_8px_#ee5a5a]" />
                  <h3 className="text-lo-red text-[10px] font-bold uppercase tracking-widest">
                    Lado Rojo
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
        )}
      </main>

      {/* Settings Modal */}
      {showConfig && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm">
          <motion.div
            initial={{ scale: 0.95, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            className="w-full max-w-2xl bg-lo-deep border border-lo-gold/30 p-6 rounded-2xl shadow-2xl overflow-y-auto max-h-[90vh]"
          >
            <div className="flex items-center justify-between mb-6 border-b border-lo-gold/20 pb-4">
              <div className="flex items-center gap-2">
                <Settings className="w-5 h-5 text-lo-gold" />
                <h2 className="text-xl font-serif text-lo-gold italic">
                  Preferencias Tácticas
                </h2>
              </div>
              <button
                onClick={() => setShowConfig(false)}
                className="p-1 hover:bg-white/10 rounded-full transition-colors"
              >
                <X className="w-6 h-6 text-lo-silver" />
              </button>
            </div>

            <div className="space-y-8">
              {/* Acciones del draft (antes en la barra superior) */}
              {activeSection === "SANDBOX" && !showLobby && (
                <div className="p-4 rounded-xl bg-white/[0.03] border border-white/10" data-testid="settings-draft-actions">
                  <h3 className="text-[10px] font-bold uppercase tracking-widest text-lo-gold mb-3 flex items-center gap-2">
                    <Sword className="w-3.5 h-3.5" /> Acciones del draft
                    {shareNote && <span className="ml-auto normal-case tracking-normal text-lo-beige/80">{shareNote}</span>}
                  </h3>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <button
                      type="button"
                      disabled={draftHistory.length === 0}
                      onClick={() => { setShowConfig(false); handleUndo(); }}
                      className="settings-action disabled:opacity-30 disabled:pointer-events-none"
                      title="Atajo: Ctrl+Z"
                    >
                      <RotateCcw className="w-4 h-4" /> Deshacer último pick o bloqueo
                    </button>
                    <button
                      type="button"
                      onClick={() => { setShowConfig(false); void toggleBuilderMode(); }}
                      className="settings-action"
                    >
                      <Sword className="w-4 h-4" /> {isBuilderMode ? "Volver al flujo guiado" : "Edición libre del tablero"}
                    </button>
                    <button
                      type="button"
                      onClick={() => { setShowConfig(false); enterCompetitiveMode(); }}
                      className="settings-action"
                    >
                      <Shield className="w-4 h-4" /> {isCompetitiveMode ? "Reiniciar Modo Competitivo" : "Modo Competitivo (En Vivo)"}
                    </button>
                    {isBuilderMode && (
                      <button
                        type="button"
                        onClick={() => { setShowConfig(false); handleAutoFillRandom(); }}
                        className="settings-action"
                      >
                        <Shuffle className="w-4 h-4" /> Autocompletar espacios vacíos
                      </button>
                    )}
                    <button
                      type="button"
                      data-testid="open-practice"
                      onClick={() => { setShowConfig(false); setShowPractice(true); }}
                      className="settings-action"
                    >
                      <Target className="w-4 h-4" /> Modo práctica (drafts reales)
                    </button>
                    <button
                      type="button"
                      disabled={!draft}
                      data-testid="share-draft-link"
                      onClick={async () => {
                        if (!draft) return;
                        const nm = (id: string) => champions.find((c) => c.id === id)?.name ?? id;
                        const url = shareUrl(draft);
                        try { await navigator.clipboard.writeText(`${draftSummaryText(draft, nm)}\n${url}`); setShareNote("Enlace y resumen copiados"); }
                        catch { setShareNote("No se pudo copiar: " + url); }
                        setTimeout(() => setShareNote(null), 3500);
                      }}
                      className="settings-action disabled:opacity-30 disabled:pointer-events-none"
                    >
                      <Link2 className="w-4 h-4" /> Copiar enlace y resumen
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
                      <Download className="w-4 h-4" /> Descargar imagen del draft
                    </button>
                    <button
                      type="button"
                      onClick={() => { setShowConfig(false); handleAnalyzeComp(); }}
                      className="settings-action"
                    >
                      <Brain className="w-4 h-4" /> Sinergia 5v5
                    </button>
                    {draft && draft.turnIndex > 0 && (
                      <button
                        type="button"
                        onClick={() => { setShowConfig(false); setShowDraftReplay(true); }}
                        className="settings-action"
                      >
                        <Clock className="w-4 h-4" /> Replay del draft
                      </button>
                    )}
                    {draft && draft.turnIndex >= DRAFT_ORDER.length && (
                      <button
                        type="button"
                        onClick={() => { setShowConfig(false); handleFetchLearningSummary(); }}
                        className="settings-action"
                      >
                        <GraduationCap className="w-4 h-4" /> Resumen pedagógico
                      </button>
                    )}
                  </div>
                </div>
              )}

              {/* Autonomous Engine Mode */}
              <div className="p-4 rounded-xl bg-white/[0.03] border border-white/10 flex items-center justify-between gap-4">
                <div>
                  <h3 className="text-[10px] font-bold uppercase tracking-widest text-lo-gold flex items-center gap-2">
                    <Cpu className="w-3.5 h-3.5" /> Modo de Motor Estratégico
                  </h3>
                  <p className="text-[10px] text-lo-silver/70 mt-1">
                    {offlineMode
                      ? "Motor Autónomo Local activo: 100% determinista sin depender de IA externa."
                      : "Modo Híbrido: motor determinista como autoridad + enriquecimiento IA opcional cuando esté disponible."}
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
                  {offlineMode ? "Solo Offline" : "Híbrido IA"}
                </button>
              </div>

              {/* Preferred Roles */}
              <div>
                <h3 className="text-[10px] font-bold uppercase tracking-widest text-lo-gold mb-3 flex items-center gap-2">
                  <Sword className="w-3 h-3" /> Carriles de Especialización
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
                <p className="text-[9px] text-lo-silver/50 mt-2 italic">
                  El motor estratégico priorizará estos roles en sus recomendaciones y derivaciones.
                </p>
              </div>

              {/* Comfort Champions */}
              <div>
                <h3 className="text-[10px] font-bold uppercase tracking-widest text-lo-gold mb-3 flex items-center gap-2">
                  <Star className="w-3 h-3" /> Pool de Comodidad Principal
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
                        <X className="w-3 h-3 text-lo-gold/50 hover:text-lo-gold" />
                      </button>
                    </div>
                  ))}
                  {userSettings.comfortChampions.length === 0 && (
                    <span className="text-[10px] text-lo-silver/30 self-center">
                      Ningún campeón seleccionado...
                    </span>
                  )}
                </div>

                <div className="relative mb-3">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-3 h-3 text-lo-silver" />
                  <input
                    type="text"
                    placeholder="Buscar en pool de comodidad..."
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
                            comfortChampions: [
                              ...userSettings.comfortChampions,
                              c.id,
                            ],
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
                  <XCircle className="w-3 h-3" /> Lista de Exclusión Táctica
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
                        <X className="w-3 h-3 text-lo-red/50 hover:text-lo-red" />
                      </button>
                    </div>
                  ))}
                  {userSettings.autoBanChampions.length === 0 && (
                    <span className="text-[10px] text-lo-silver/30 self-center">
                      Ningún campeón seleccionado...
                    </span>
                  )}
                </div>

                <div className="relative mb-3">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-3 h-3 text-lo-silver" />
                  <input
                    type="text"
                    placeholder="Buscar para lista de bloqueos..."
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
                            autoBanChampions: [
                              ...userSettings.autoBanChampions,
                              c.id,
                            ],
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
                  className="flex-1 py-4 bg-lo-gold text-lo-deep font-black uppercase tracking-[0.2em] text-xs rounded-xl hover:bg-white transition-all shadow-[0_0_30px_rgba(200,170,110,0.2)] active:scale-95"
                >
                  Aplicar Preferencias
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
                  Restablecer
                </button>
              </div>
            </div>
          </motion.div>
        </div>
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
          <Suspense fallback={null}>
            <PracticeChallengeModal isOpen={showPractice} onClose={() => setShowPractice(false)} champions={champions} />
          </Suspense>
        )}

        {/* Post-Draft Learning Summary Modal */}
        {showLearningModal && (
          <DraftLearningSummaryModal
            isOpen={showLearningModal}
            isLoading={isGeneratingSummary && !learningSummary}
            summary={learningSummary}
            history={userDecisionLogs}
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

      <SecondaryNavDrawer
        isOpen={secondaryMenuOpen}
        onClose={() => setSecondaryMenuOpen(false)}
        activeSection={activeSection}
        isLobbyOpen={showLobby}
        onSelectSection={(sec) => {
          setShowLobby(false);
          setActiveSection(sec);
        }}
        onOpenDraftLobby={() => {
          setActiveSection("SANDBOX");
          setShowLobby(true);
        }}
        onOpenMechanicalLab={() => setShowMechanicalLab(true)}
        onOpenCounterpickLab={() => setShowCounterpickLab(true)}
        onOpenCompBuilderLab={() => setShowCompBuilderLab(true)}
        onOpenTacticalProgress={() => setShowTacticalProgressModal(true)}
        onOpenDraftReplay={() => setShowDraftReplay(true)}
        onOpenAccount={() => {
          setAccountModalTab(authUser ? "PROFILE" : "LOGIN");
          setShowAccountModal(true);
        }}
        authUser={authUser}
        canOpenReplay={Boolean(draft && draft.turnIndex > 0)}
        activeSeriesTitle={sandboxPrepContext.activeSeries?.title}
        activeOwnTeamName={sandboxPrepContext.ownTeam?.name}
      />

      <AccountModal
        isOpen={showAccountModal}
        onClose={() => setShowAccountModal(false)}
        user={authUser}
        capabilities={capabilities}
        initialTab={accountModalTab}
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
      />

      {migrationState && (
        <MigrationModal
          isOpen={migrationState.isOpen}
          localWorkspace={teamPrepWorkspace}
          localTacticalCount={tacticalHistory.length}
          localCompositionsCount={savedCompositions.length}
          cloudWorkspace={migrationState.cloudBundle.workspace}
          cloudTacticalCount={migrationState.cloudBundle.tacticalHistory.length}
          cloudCompositionsCount={migrationState.cloudBundle.savedCompositions.length}
          hasMeaningfulCloudData={migrationState.cloudBundle.hasMeaningfulCloudData}
          onChooseStrategy={async (strategy) => {
            const bundle = await migrateLocalWorkspaceToCloud({
              strategy,
              workspace: teamPrepWorkspace,
              tacticalHistory,
              savedCompositions,
              autonomousOfflineMode: offlineMode,
            });
            applyCloudBundle(bundle);
            setMigrationState(null);
          }}
        />
      )}

      <style>{`
        .no-scrollbar::-webkit-scrollbar { display: none; }
        .no-scrollbar { -ms-overflow-style: none; scrollbar-width: none; }
        .custom-scrollbar::-webkit-scrollbar { width: 4px; }
        .custom-scrollbar::-webkit-scrollbar-track { background: transparent; }
        .custom-scrollbar::-webkit-scrollbar-thumb { background: rgba(200,170,110,0.1); border-radius: 10px; }
        .custom-scrollbar::-webkit-scrollbar-thumb:hover { background: rgba(200,170,110,0.2); }
        .animate-spin-slow { animation: spin 10s linear infinite; }
        @keyframes spin { from { transform: rotate(0deg); } to { transform: rotate(360deg); } }
      `}</style>
    </div>
  );
}

function CompSummaryCard({ team, data }: { team: string; data: any }) {
  const isBlue = team === "Azul" || team === "Blue";
  return (
    <div
      className={`p-5 rounded-2xl border ${isBlue ? "bg-lo-blue/5 border-lo-blue/20" : "bg-lo-red/5 border-lo-red/20"}`}
    >
      <div className="flex items-center justify-between mb-4">
        <h4
          className={`text-xs font-bold uppercase tracking-widest ${isBlue ? "text-lo-blue" : "text-lo-red"}`}
        >
          Composición {team}
        </h4>
        <span className="px-2 py-0.5 rounded text-[8px] font-bold uppercase tracking-widest bg-white/5 border border-white/10 text-lo-silver">
          {data.archetype}
        </span>
      </div>

      <p className="text-xs text-lo-beige/80 italic mb-6 leading-relaxed">
        "{data.synergy}"
      </p>

      <div className="grid grid-cols-2 gap-4 mb-6">
        <div>
          <h5 className="text-[9px] font-bold uppercase tracking-widest text-green-400/70 mb-2">
            Fortalezas Clave
          </h5>
          <ul className="space-y-1.5">
            {data.strengths.map((s: string, i: number) => (
              <li key={i} className="text-[10px] text-lo-beige/60 flex gap-2">
                <span className="text-green-500">•</span>
                {s}
              </li>
            ))}
          </ul>
        </div>
        <div>
          <h5 className="text-[9px] font-bold uppercase tracking-widest text-lo-red/70 mb-2">
            Vulnerabilidades
          </h5>
          <ul className="space-y-1.5">
            {data.weaknesses.map((w: string, i: number) => (
              <li key={i} className="text-[10px] text-lo-beige/60 flex gap-2">
                <span className="text-lo-red">•</span>
                {w}
              </li>
            ))}
          </ul>
        </div>
      </div>

      {data.pairSynergies && data.pairSynergies.length > 0 && (
        <div className="border-t border-white/5 pt-4">
          <h5 className="text-[9px] font-bold uppercase tracking-widest text-lo-gold/70 mb-3">
            Interconexión y Sinergias
          </h5>
          <div className="space-y-2">
            {data.pairSynergies.map((synergy: any, i: number) => (
              <div
                key={i}
                className="flex items-center gap-3 bg-white/5 p-2 rounded-lg border border-white/5"
              >
                <div className="flex -space-x-2">
                  <div className="w-6 h-6 rounded-full border border-lo-gold/30 overflow-hidden bg-lo-deep">
                    <img
                      src={getChampIconUrl(synergy.champA)}
                      alt={synergy.champA}
                      referrerPolicy="no-referrer"
                      onError={(e) => handleChampIconError(e, synergy.champA)}
                      className="w-full h-full object-cover"
                    />
                  </div>
                  <div className="w-6 h-6 rounded-full border border-lo-gold/30 overflow-hidden bg-lo-deep">
                    <img
                      src={getChampIconUrl(synergy.champB)}
                      alt={synergy.champB}
                      referrerPolicy="no-referrer"
                      onError={(e) => handleChampIconError(e, synergy.champB)}
                      className="w-full h-full object-cover"
                    />
                  </div>
                </div>
                <div className="flex-1">
                  <div className="flex items-center justify-between">
                    <span className="text-[8px] font-bold uppercase text-lo-gold">
                      {synergy.type}
                    </span>
                    <div className="flex gap-0.5">
                      {Array.from({ length: 5 }).map((_, idx) => (
                        <div
                          key={idx}
                          className={`w-1 h-1 rounded-full ${idx < synergy.intensity ? (synergy.type === "SYNERGY" ? "bg-green-500" : "bg-lo-red") : "bg-white/10"}`}
                        />
                      ))}
                    </div>
                  </div>
                  <p className="text-[8px] text-lo-silver/80 italic line-clamp-1">
                    {synergy.description}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

function AnalysisPanel({
  title,
  items,
  icon,
  color,
}: {
  title: string;
  items: string[];
  icon: React.ReactNode;
  color: "green" | "red";
}) {
  return (
    <div
      className={`bg-lo-border border border-lo-gray/50 p-4 lg:p-6 rounded-2xl space-y-4`}
    >
      <div className="flex items-center gap-3 border-b border-lo-border pb-3">
        {icon}
        <h4 className="text-[9px] lg:text-[10px] font-bold uppercase tracking-widest text-lo-silver">
          {title}
        </h4>
      </div>
      <ul className="space-y-3">
        {items.map((item, i) => (
          <li
            key={i}
            className="text-xs lg:text-sm text-lo-beige/70 flex gap-3 leading-relaxed"
          >
            <div
              className={`w-1 h-1 rounded-full mt-2 shrink-0 ${color === "green" ? "bg-green-500" : "bg-lo-red"}`}
            />
            {item}
          </li>
        ))}
      </ul>
    </div>
  );
}

function DraftCard({
  slot,
  side,
  isActive,
  onClick,
  previewChamp,
  champions,
  isThinking,
  isBuilderMode,
  canClear,
  competitiveEnemyHidden = false,
  roleConstraint,
  onClear,
  isDraftComplete,
  index,
  playerSide,
  revealEnemyRole = false,
  onRoleSwap,
  onToggleRoleConfirmed,
}: {
  slot: DraftSlot;
  side: "blue" | "red";
  isActive?: boolean;
  onClick?: () => void;
  previewChamp?: Champion;
  champions: Champion[];
  isThinking?: boolean;
  isBuilderMode?: boolean;
  canClear?: boolean;
  competitiveEnemyHidden?: boolean;
  roleConstraint?: ResolvedRoleConstraint;
  onClear?: (e: React.MouseEvent) => void;
  isDraftComplete?: boolean;
  index: number;
  playerSide: "BLUE" | "RED";
  revealEnemyRole?: boolean;
  onRoleSwap?: (newRole: Role) => void;
  onToggleRoleConfirmed?: () => void;
}) {
  const isFilled = slot.championId !== null;
  const champId = slot.championId;
  const showPreview = isActive && previewChamp && !isFilled;

  const isOurTeam = side.toUpperCase() === playerSide;
  const canSeeRole = competitiveEnemyHidden && slot.isAssigned === false
    ? false
    : Boolean(
        isBuilderMode ||
        isOurTeam ||
        isDraftComplete ||
        (revealEnemyRole && slot.isAssigned !== false)
      );

  const displayRoleLabel = () => {
    if (competitiveEnemyHidden) {
      if (!isFilled) return `PICK ${index + 1}`;
      if (slot.isAssigned === false) {
        if (roleConstraint?.determinedRole) {
          return `PICK ${index + 1} · DEDUCIDO: ${roleConstraint.determinedRole}`;
        }
        const possible = roleConstraint?.possibleRoles?.length
          ? roleConstraint.possibleRoles
          : slot.typicalRoles || [];
        return possible.length
          ? `PICK ${index + 1} · FLEX (${possible.join(" / ")})`
          : `PICK ${index + 1} · FLEX / OCULTO`;
      }
      return slot.role;
    }
    if (canSeeRole) {
      if (isFilled && slot.isAssigned === false) {
        return `${slot.role} · SIN CONFIRMAR`;
      }
      if (isDraftComplete && !isBuilderMode && !isOurTeam && typeof slot.pickNumber === "number") {
        return `${slot.role} · PICK ${slot.pickNumber + 1}`;
      }
      return slot.role;
    }
    if (isFilled && slot.isAssigned === false) {
      return "FLEX / OCULTO";
    }
    return `PICK ${index + 1}`;
  };

  return (
    <div
      onClick={onClick}
      className={`relative h-12 lg:h-24 xl:h-full min-h-[40px] rounded-lg lg:rounded-xl overflow-hidden border transition-all duration-500 cursor-pointer ${
        isFilled
          ? "border-lo-border bg-lo-border shadow-lg"
          : isActive
            ? "border-lo-gold bg-lo-gold/15 shadow-[0_0_20px_rgba(200,170,110,0.35)] opacity-100 scale-[1.02] ring-2 ring-lo-gold/60 z-10"
            : isThinking
              ? "border-lo-red/50 bg-lo-red/5 shadow-[0_0_15px_rgba(238,90,90,0.2)] opacity-80"
              : "border-lo-border/30 border-dashed bg-transparent opacity-40 hover:opacity-60"
      }`}
    >
      {(isBuilderMode || canClear) && isFilled && onClear && (
        <button
          onClick={(e) => {
            e.stopPropagation();
            onClear(e);
          }}
          className="absolute top-1 right-1 lg:top-2 lg:right-2 z-30 w-4 h-4 lg:w-5 lg:h-5 bg-lo-red/80 hover:bg-lo-red text-white flex items-center justify-center rounded-full transition-all border border-white/20 shadow-md hover:scale-110 active:scale-95"
          title={`Limpiar selección`}
        >
          <X className="w-2.5 h-2.5 lg:w-3" />
        </button>
      )}
      {isThinking && !isFilled && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: [0.2, 0.5, 0.2] }}
          transition={{ duration: 1.5, repeat: Infinity }}
          className="absolute inset-0 bg-lo-red/10 overflow-hidden"
        >
          <motion.div
            animate={{ x: ["-100%", "200%"] }}
            transition={{ duration: 1.5, repeat: Infinity, ease: "linear" }}
            className="absolute inset-0 bg-gradient-to-r from-transparent via-white/5 to-transparent w-1/2 -skew-x-12"
          />
        </motion.div>
      )}

      {isActive && !isFilled && (
        <motion.div
          layoutId="active-bracket"
          className="absolute inset-0 border border-lo-gold/80 ring-1 ring-lo-gold/30 rounded-lg lg:rounded-xl z-20 pointer-events-none"
          animate={{ opacity: [0.5, 1, 0.5] }}
          transition={{ duration: 2, repeat: Infinity }}
        />
      )}

      {((isFilled && champId) || showPreview) && (
        <>
          <motion.img
            initial={{ opacity: 0, x: side === "blue" ? -15 : 15 }}
            animate={{ opacity: isFilled ? 0.4 : 0.2, x: 0 }}
            transition={{ duration: 0.65, ease: "easeOut" }}
            key={isFilled ? champId! : previewChamp!.id}
            src={getChampionSplash(isFilled ? champId! : previewChamp!.id)}
            alt=""
            referrerPolicy="no-referrer"
            className={`absolute inset-0 w-full h-full object-cover object-[center_20%] group-hover:scale-105 transition-transform duration-700`}
            onError={handleChampSplashError}
          />
          <div className="absolute inset-0 bg-gradient-to-r from-lo-deep via-lo-deep/60 to-transparent" />
        </>
      )}

      <div
        className={`relative z-10 h-full flex items-center px-2 lg:px-4 gap-2 lg:gap-4 ${side === "red" ? "flex-row-reverse text-right" : ""}`}
      >
        <div
          className={`w-8 h-8 lg:w-12 lg:h-12 rounded overflow-hidden border shadow-xl ${isFilled ? "border-lo-gold/30" : showPreview ? "border-lo-gold/50" : "border-lo-gray/30 bg-lo-deep/80"} shrink-0`}
        >
          {((isFilled && champId) || showPreview) && (
            <motion.img
              initial={{ scale: 0.1, rotate: -15, opacity: 0 }}
              animate={{ scale: 1, rotate: 0, opacity: 1 }}
              transition={{ type: "spring", stiffness: 220, damping: 14 }}
              key={isFilled ? champId! : previewChamp!.id}
              src={getChampIconUrl(isFilled ? champId! : previewChamp!.id)}
              alt={isFilled ? champId! : previewChamp!.name}
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover"
              onError={(e) => handleChampIconError(e, isFilled ? champId! : previewChamp!.id)}
            />
          )}
        </div>
        <div className="flex-1 min-w-0">
          <div
            className={`text-[7px] lg:text-[9px] font-bold uppercase tracking-[0.15em] ${
              side === "blue"
                ? "text-lo-blue"
                : "text-lo-red"
            }`}
          >
            {displayRoleLabel()}
          </div>
          <div
            className={`font-bold truncate tracking-tight uppercase text-[10px] lg:text-sm ${showPreview ? "text-lo-gold animate-pulse" : isFilled ? "text-lo-beige" : "text-lo-silver/55 font-medium"}`}
          >
            {isFilled && champId
              ? champions.find(
                  (c) => c.id.toLowerCase() === champId.toLowerCase(),
                )?.name || champId
              : showPreview
                ? previewChamp!.name
                : "En espera..."}
          </div>
        </div>
      </div>

      {isFilled && canSeeRole && (isBuilderMode || (!isDraftComplete && isOurTeam)) && (
        <div
          className="absolute bottom-1 right-2 left-2 z-20 flex gap-1 justify-end"
          onClick={(e) => e.stopPropagation()}
        >
          {isBuilderMode && onToggleRoleConfirmed && (
            <button
              onClick={() => onToggleRoleConfirmed()}
              data-testid="toggle-role-confirmed"
              className={`text-[8px] font-bold h-4 px-1 flex items-center justify-center rounded border transition-all ${
                slot.isAssigned === false
                  ? "bg-amber-400 text-lo-deep border-amber-400 font-black"
                  : "bg-lo-deep/80 text-lo-silver/60 hover:bg-lo-deep hover:text-lo-beige hover:border-white/20 border-white/5"
              }`}
              title={slot.isAssigned === false ? "Marcar rol como confirmado" : "Marcar rol como sin confirmar (oculto/flex)"}
            >
              ?
            </button>
          )}
          {(["TOP", "JUNGLE", "MID", "ADC", "SUPPORT"] as Role[]).map((r) => {
            const isCurrent = slot.role === r;
            return (
              <button
                key={r}
                onClick={() => onRoleSwap?.(r)}
                className={`text-[8px] font-bold h-4 w-4 flex items-center justify-center rounded border transition-all ${
                  isCurrent
                    ? "bg-lo-gold text-lo-deep border-lo-gold font-black scale-105"
                    : "bg-lo-deep/80 text-lo-silver/60 hover:bg-lo-deep hover:text-lo-beige hover:border-white/20 border-white/5"
                }`}
                title={`Cambiar rol a ${r}`}
              >
                {r[0]}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
