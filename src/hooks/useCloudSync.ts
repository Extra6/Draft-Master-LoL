/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useRef, useState } from "react";

import { persistSavedComps } from "../utils/savedCompsStorage";
import { setAutonomousOfflineMode } from "../services/geminiService";
import { saveTacticalHistory } from "../services/tacticalHistoryService";
import {
  AuthClientError,
  CloudWorkspaceBundle,
  fetchCloudWorkspace,
  fetchCurrentSession,
  saveCloudUserAuxState,
  saveCloudWorkspace,
  updateUserProfile,
  verifyEmailWithToken,
  workspaceHasLocalData,
} from "../services/authClient";
import { fetchIntegrationCapabilities } from "../services/riotClient";
import type { AuthUser, IntegrationCapabilities, TeamPrepWorkspaceState } from "../teamPrep/types";
import type { AccountModalInitialTab } from "../components/auth/AccountModal";
import type { SavedComposition, UserSettings, TacticalDecisionRecord } from "../types";
import { getIntegrationCapabilities } from "../teamPrep/storage";

/** Estado de la app que la sincronización con la nube lee y modifica. */
export interface CloudSyncContext {
  authUser: AuthUser | null;
  setAuthUser: (u: AuthUser | null) => void;
  capabilities: IntegrationCapabilities;
  setCapabilities: (c: IntegrationCapabilities) => void;
  cloudRevision: number | null;
  setCloudRevision: (r: number | null) => void;
  setCloudUpdatedAt: (v: string | null) => void;
  migrationState: { isOpen: boolean; cloudBundle: CloudWorkspaceBundle } | null;
  setMigrationState: (v: { isOpen: boolean; cloudBundle: CloudWorkspaceBundle } | null) => void;
  setAuthBanner: (v: string | null) => void;
  setInitialResetToken: (v: string) => void;
  setAccountModalTab: (v: AccountModalInitialTab) => void;
  setShowAccountModal: (v: boolean) => void;
  teamPrepWorkspace: TeamPrepWorkspaceState;
  setTeamPrepWorkspace: (v: TeamPrepWorkspaceState) => void;
  tacticalHistory: TacticalDecisionRecord[];
  setTacticalHistory: (v: TacticalDecisionRecord[]) => void;
  savedCompositions: SavedComposition[];
  setSavedCompositions: (v: SavedComposition[]) => void;
  offlineMode: boolean;
  setOfflineMode: (v: boolean) => void;
  userSettings: UserSettings;
  setUserSettings: (v: UserSettings) => void;
}

/** Hidratación de sesión/nube, sincronización debounced de workspace, historial, composiciones y preferencias. */
export function useCloudSync(ctx: CloudSyncContext) {
  const {
    authUser, setAuthUser, capabilities, setCapabilities, cloudRevision, setCloudRevision, setCloudUpdatedAt,
    migrationState, setMigrationState, setAuthBanner, setInitialResetToken, setAccountModalTab, setShowAccountModal,
    teamPrepWorkspace, setTeamPrepWorkspace, tacticalHistory, setTacticalHistory, savedCompositions, setSavedCompositions,
    offlineMode, setOfflineMode, userSettings, setUserSettings,
  } = ctx;

  const [cloudSyncError, setCloudSyncError] = useState<string | null>(null);
  const [syncRetryNonce, setSyncRetryNonce] = useState(0);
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
    // El motor es uno solo: ya no existe el modo "solo offline"; se ignora el valor guardado.
    setOfflineMode(false);
    setAutonomousOfflineMode(false);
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
      setCloudSyncError(null);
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
      } catch (err) {
        const msg =
          err instanceof Error && err.message
            ? err.message
            : "No se pudo cargar tu workspace desde la nube.";
        setCloudSyncError(`No se pudo sincronizar la nube al iniciar sesión (${msg}). Seguís operando en local.`);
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
          } catch (err: unknown) {
            if (active) setAuthBanner(err instanceof Error && err.message ? err.message : "El enlace de verificación expiró o ya fue utilizado.");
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
          } catch (err) {
            if (active && caps.databaseConfigured) {
              const msg =
                err instanceof Error && err.message
                  ? err.message
                  : "Error cargando el workspace de la nube.";
              setCloudSyncError(`No se pudo recuperar el workspace en la nube (${msg}).`);
            }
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
          setCloudSyncError(null);
        })
        .catch((err: unknown) => {
          const authErr = err instanceof AuthClientError ? err : null;
          const conflictBundle = authErr?.details?.cloudBundle as CloudWorkspaceBundle | undefined;
          if (authErr?.code === "WORKSPACE_REVISION_CONFLICT" && conflictBundle) {
            setAuthBanner("Tu workspace en la nube cambió desde otra sesión. Recargando versión más reciente...");
            applyCloudBundle(conflictBundle);
            setCloudSyncError(null);
          } else {
            const msg = err instanceof Error && err.message ? err.message : "Error de red";
            setCloudSyncError(`No se pudo guardar Team Prep en la nube (${msg}). Tus cambios siguen guardados en este navegador.`);
          }
        });
    }, 900);
    return () => clearTimeout(timer);
  }, [authUser, capabilities.databaseConfigured, teamPrepWorkspace, migrationState?.isOpen, applyCloudBundle, syncRetryNonce]);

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
          setCloudSyncError(null);
        })
        .catch((err: unknown) => {
          const authErr = err instanceof AuthClientError ? err : null;
          const conflictBundle = authErr?.details?.cloudBundle as CloudWorkspaceBundle | undefined;
          if (authErr?.code === "WORKSPACE_REVISION_CONFLICT" && conflictBundle) {
            setAuthBanner("Tus datos en la nube cambiaron desde otra sesión. Recargando versión más reciente...");
            applyCloudBundle(conflictBundle);
            setCloudSyncError(null);
          } else {
            const msg = err instanceof Error && err.message ? err.message : "Error de red";
            setCloudSyncError(`No se pudo sincronizar historial y composiciones en la nube (${msg}).`);
          }
        });
    }, 900);
    return () => clearTimeout(timer);
  }, [authUser, capabilities.databaseConfigured, tacticalHistory, savedCompositions, offlineMode, migrationState?.isOpen, applyCloudBundle, syncRetryNonce]);

  // Sincronización de preferencias de usuario (roles/comfort/bans) al perfil autenticado
  useEffect(() => {
    if (!authUser || !capabilities.databaseConfigured) return;
    if (cloudHydratingRef.current) return;
    const serialized = JSON.stringify(userSettings);
    if (serialized === lastSyncedSettingsJsonRef.current || serialized === JSON.stringify(authUser.settings)) {
      return;
    }
    const timer = setTimeout(() => {
      if (cloudHydratingRef.current) return;
      updateUserProfile({ settings: userSettings })
        .then((res) => {
          lastSyncedSettingsJsonRef.current = JSON.stringify(res.user.settings);
          setAuthUser(res.user);
        })
        .catch((err: unknown) => {
          const msg = err instanceof Error && err.message ? err.message : "Error de red";
          setCloudSyncError(`No se pudieron sincronizar tus preferencias (${msg}).`);
        });
    }, 900);
    return () => clearTimeout(timer);
  }, [authUser, capabilities.databaseConfigured, userSettings, syncRetryNonce]);

  const retryCloudSync = React.useCallback(() => {
    setCloudSyncError(null);
    setSyncRetryNonce((n) => n + 1);
  }, []);

  return {
    applyCloudBundle,
    hydrateCloudAfterLogin,
    cloudSyncError,
    clearCloudSyncError: () => setCloudSyncError(null),
    retryCloudSync,
    lastSyncedWorkspaceJsonRef,
    lastSyncedAuxJsonRef,
    lastSyncedSettingsJsonRef,
  };
}
