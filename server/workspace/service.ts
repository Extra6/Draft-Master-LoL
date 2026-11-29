/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * Servicio de persistencia por usuario autenticado:
 *  - TeamPrepWorkspaceState (aislado por owner_user_id, control de revisión optimista).
 *  - Historial táctico, composiciones guardadas y preferencias autónomas.
 *  - Migración segura localStorage -> nube (MERGE / KEEP_CLOUD / REPLACE_CLOUD).
 *  - Verificación de unicidad / propiedad de cuentas Riot reclamadas por RSO.
 */

import type { SqlDatabase, SqlExecutor } from '../db/client';
import {
  createBlankServerWorkspace,
  mergeSavedCompositions,
  mergeTacticalHistory,
  mergeWorkspaces,
  normalizeServerWorkspace,
} from '../teamPrepHelpers';
import type {
  RiotRegion,
  TeamPrepWorkspaceState,
} from '../../src/teamPrep/types';
import type { SavedComposition, TacticalDecisionRecord } from '../../src/types';

export class WorkspaceError extends Error {
  readonly status: number;
  readonly code: string;
  readonly details?: Record<string, unknown>;

  constructor(
    status: number,
    code: string,
    message: string,
    details?: Record<string, unknown>
  ) {
    super(message);
    this.name = 'WorkspaceError';
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

export interface PersistedUserWorkspaceBundle {
  workspace: TeamPrepWorkspaceState;
  tacticalHistory: TacticalDecisionRecord[];
  savedCompositions: SavedComposition[];
  autonomousOfflineMode: boolean;
  revision: number;
  updatedAt: string;
  hasMeaningfulCloudData: boolean;
}

function safeParseJson<T>(raw: string | null | undefined, fallback: T): T {
  if (!raw) return fallback;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function workspaceHasMeaningfulContent(ws: TeamPrepWorkspaceState): boolean {
  if (ws.matches.length > 0 || ws.series.length > 0 || ws.calendar.length > 0) return true;
  if (ws.teams.length > 1) return true;
  return ws.teams.some(
    (t) =>
      t.name !== 'Equipo Principal' ||
      t.notes.trim().length > 0 ||
      t.roster.some((p) => p.displayName.trim() !== '' || p.riotAccount !== null || p.pool.length > 0)
  );
}

export function createWorkspaceService(db: SqlDatabase, nowFn: () => number = () => Date.now()) {
  async function loadUserVerifiedRsoMap(
    executor: SqlExecutor,
    userId: string
  ): Promise<Map<string, { ownerUserId: string; verifiedAt: string | null }>> {
    const rows = await executor.query<{
      puuid: string;
      owner_user_id: string;
      verified_at: string | null;
    }>(
      `SELECT puuid, owner_user_id, verified_at
       FROM claimed_riot_accounts
       WHERE owner_user_id = $1 AND ownership_verified = 1 AND verification_method = 'RIOT_RSO'`,
      [userId]
    );
    return new Map(
      rows.map((r) => [r.puuid, { ownerUserId: r.owner_user_id, verifiedAt: r.verified_at }])
    );
  }

  async function ensureRow(executor: SqlExecutor, userId: string): Promise<{
    workspace_json: string;
    tactical_history_json: string;
    saved_compositions_json: string;
    autonomous_offline_mode: number;
    revision: number;
    updated_at: string;
  }> {
    const existing = await executor.queryOne<{
      workspace_json: string;
      tactical_history_json: string;
      saved_compositions_json: string;
      autonomous_offline_mode: number;
      revision: number;
      updated_at: string;
    }>('SELECT * FROM user_workspaces WHERE user_id = $1', [userId]);

    if (existing) return existing;

    const blank = createBlankServerWorkspace();
    const nowIso = new Date(nowFn()).toISOString();
    const blankJson = JSON.stringify(blank);

    await executor.execute(
      `INSERT INTO user_workspaces
        (user_id, workspace_json, tactical_history_json, saved_compositions_json, autonomous_offline_mode, revision, updated_at)
       VALUES ($1, $2, '[]', '[]', 0, 1, $3)
       ON CONFLICT (user_id) DO NOTHING`,
      [userId, blankJson, nowIso]
    );

    return {
      workspace_json: blankJson,
      tactical_history_json: '[]',
      saved_compositions_json: '[]',
      autonomous_offline_mode: 0,
      revision: 1,
      updated_at: nowIso,
    };
  }

  async function hydrateBundle(
    executor: SqlExecutor,
    userId: string
  ): Promise<PersistedUserWorkspaceBundle> {
    const row = await ensureRow(executor, userId);
    const verifiedMap = await loadUserVerifiedRsoMap(executor, userId);
    const parsedWs = safeParseJson<unknown>(row.workspace_json, null);
    const workspace = normalizeServerWorkspace(parsedWs, verifiedMap);
    const tacticalHistoryRaw = safeParseJson<unknown>(row.tactical_history_json, []);
    const savedCompsRaw = safeParseJson<unknown>(row.saved_compositions_json, []);
    const tacticalHistory = Array.isArray(tacticalHistoryRaw)
      ? (tacticalHistoryRaw as TacticalDecisionRecord[])
      : [];
    const savedCompositions = Array.isArray(savedCompsRaw)
      ? (savedCompsRaw as SavedComposition[])
      : [];

    return {
      workspace,
      tacticalHistory,
      savedCompositions,
      autonomousOfflineMode: Boolean(row.autonomous_offline_mode),
      revision: Number(row.revision) || 1,
      updatedAt: row.updated_at,
      hasMeaningfulCloudData:
        workspaceHasMeaningfulContent(workspace) ||
        tacticalHistory.length > 0 ||
        savedCompositions.length > 0,
    };
  }

  async function getUserWorkspaceBundle(userId: string): Promise<PersistedUserWorkspaceBundle> {
    return db.transaction((tx) => hydrateBundle(tx, userId));
  }

  async function saveWorkspace(
    userId: string,
    input: {
      workspace: unknown;
      expectedRevision?: number;
    }
  ): Promise<PersistedUserWorkspaceBundle> {
    if (!input.workspace || typeof input.workspace !== 'object') {
      throw new WorkspaceError(400, 'INVALID_WORKSPACE', 'El workspace enviado es inválido.');
    }

    return db.transaction(async (tx) => {
      const current = await hydrateBundle(tx, userId);
      if (
        typeof input.expectedRevision === 'number' &&
        Number.isInteger(input.expectedRevision) &&
        input.expectedRevision !== current.revision
      ) {
        throw new WorkspaceError(
          409,
          'WORKSPACE_REVISION_CONFLICT',
          'Tu workspace en la nube fue actualizado desde otra sesión o dispositivo.',
          {
            currentRevision: current.revision,
            cloudBundle: current,
          }
        );
      }

      const verifiedMap = await loadUserVerifiedRsoMap(tx, userId);
      const normalized = normalizeServerWorkspace(input.workspace, verifiedMap);
      const nextRevision = current.revision + 1;
      const nowIso = new Date(nowFn()).toISOString();

      await tx.execute(
        `UPDATE user_workspaces
         SET workspace_json = $1, revision = $2, updated_at = $3
         WHERE user_id = $4`,
        [JSON.stringify(normalized), nextRevision, nowIso, userId]
      );

      return {
        ...current,
        workspace: normalized,
        revision: nextRevision,
        updatedAt: nowIso,
        hasMeaningfulCloudData:
          workspaceHasMeaningfulContent(normalized) ||
          current.tacticalHistory.length > 0 ||
          current.savedCompositions.length > 0,
      };
    });
  }

  function sanitizeAuxTacticalHistory(raw: unknown): TacticalDecisionRecord[] {
    if (!Array.isArray(raw)) {
      throw new WorkspaceError(400, 'INVALID_AUX_STATE', 'El historial táctico debe ser una lista válida.');
    }
    return raw
      .filter((item): item is Record<string, unknown> => Boolean(item && typeof item === 'object'))
      .slice(0, 200)
      .map((item) => ({ ...item } as unknown as TacticalDecisionRecord));
  }

  function sanitizeAuxSavedCompositions(raw: unknown): SavedComposition[] {
    if (!Array.isArray(raw)) {
      throw new WorkspaceError(400, 'INVALID_AUX_STATE', 'Las composiciones guardadas deben ser una lista válida.');
    }
    return raw
      .filter((item): item is Record<string, unknown> => Boolean(item && typeof item === 'object'))
      .slice(0, 30)
      .map((item) => ({
        ...item,
        id: typeof item.id === 'string' && item.id.trim() ? item.id.trim().slice(0, 80) : `comp_${Date.now()}`,
        name: typeof item.name === 'string' ? item.name.trim().slice(0, 120) : 'Composición',
      } as unknown as SavedComposition));
  }

  async function updateUserAuxState(
    userId: string,
    patch: {
      tacticalHistory?: unknown;
      savedCompositions?: unknown;
      autonomousOfflineMode?: unknown;
      expectedRevision?: number;
    }
  ): Promise<PersistedUserWorkspaceBundle> {
    if (
      patch.autonomousOfflineMode !== undefined &&
      typeof patch.autonomousOfflineMode !== 'boolean'
    ) {
      throw new WorkspaceError(400, 'INVALID_AUX_STATE', 'El modo offline autónomo debe ser booleano.');
    }

    return db.transaction(async (tx) => {
      const current = await hydrateBundle(tx, userId);
      if (
        typeof patch.expectedRevision === 'number' &&
        Number.isInteger(patch.expectedRevision) &&
        patch.expectedRevision !== current.revision
      ) {
        throw new WorkspaceError(
          409,
          'WORKSPACE_REVISION_CONFLICT',
          'Tu estado en la nube fue actualizado desde otra sesión o dispositivo.',
          {
            currentRevision: current.revision,
            cloudBundle: current,
          }
        );
      }

      const nextTactical =
        patch.tacticalHistory !== undefined
          ? sanitizeAuxTacticalHistory(patch.tacticalHistory)
          : current.tacticalHistory;
      const nextComps =
        patch.savedCompositions !== undefined
          ? sanitizeAuxSavedCompositions(patch.savedCompositions)
          : current.savedCompositions;
      const nextOffline =
        typeof patch.autonomousOfflineMode === 'boolean'
          ? patch.autonomousOfflineMode
          : current.autonomousOfflineMode;

      const nextRevision = current.revision + 1;
      const nowIso = new Date(nowFn()).toISOString();
      await tx.execute(
        `UPDATE user_workspaces
         SET tactical_history_json = $1,
             saved_compositions_json = $2,
             autonomous_offline_mode = $3,
             revision = $4,
             updated_at = $5
         WHERE user_id = $6`,
        [
          JSON.stringify(nextTactical),
          JSON.stringify(nextComps),
          nextOffline ? 1 : 0,
          nextRevision,
          nowIso,
          userId,
        ]
      );

      return {
        ...current,
        tacticalHistory: nextTactical,
        savedCompositions: nextComps,
        autonomousOfflineMode: nextOffline,
        revision: nextRevision,
        updatedAt: nowIso,
        hasMeaningfulCloudData:
          workspaceHasMeaningfulContent(current.workspace) ||
          nextTactical.length > 0 ||
          nextComps.length > 0,
      };
    });
  }

  async function migrateLocalData(
    userId: string,
    input: {
      strategy: 'MERGE' | 'KEEP_CLOUD' | 'REPLACE_CLOUD';
      workspace?: unknown;
      tacticalHistory?: unknown;
      savedCompositions?: unknown;
      autonomousOfflineMode?: unknown;
    }
  ): Promise<PersistedUserWorkspaceBundle> {
    if (
      input.strategy !== 'MERGE' &&
      input.strategy !== 'KEEP_CLOUD' &&
      input.strategy !== 'REPLACE_CLOUD'
    ) {
      throw new WorkspaceError(400, 'INVALID_MIGRATION_STRATEGY', 'Estrategia de migración inválida.');
    }

    return db.transaction(async (tx) => {
      const cloud = await hydrateBundle(tx, userId);
      if (input.strategy === 'KEEP_CLOUD') {
        return cloud;
      }

      const verifiedMap = await loadUserVerifiedRsoMap(tx, userId);
      const localWs = input.workspace
        ? normalizeServerWorkspace(input.workspace, verifiedMap)
        : cloud.workspace;
      const localTactical = Array.isArray(input.tacticalHistory)
        ? (input.tacticalHistory as TacticalDecisionRecord[])
        : [];
      const localComps = Array.isArray(input.savedCompositions)
        ? (input.savedCompositions as SavedComposition[])
        : [];
      const localOffline = Boolean(input.autonomousOfflineMode);

      const finalWorkspace =
        input.strategy === 'REPLACE_CLOUD'
          ? localWs
          : mergeWorkspaces(cloud.workspace, localWs);
      const finalTactical =
        input.strategy === 'REPLACE_CLOUD'
          ? localTactical.slice(0, 200)
          : mergeTacticalHistory(cloud.tacticalHistory, localTactical);
      const finalComps =
        input.strategy === 'REPLACE_CLOUD'
          ? localComps.slice(0, 30)
          : mergeSavedCompositions(cloud.savedCompositions, localComps);
      const finalOffline =
        input.strategy === 'REPLACE_CLOUD'
          ? localOffline
          : cloud.autonomousOfflineMode || localOffline;

      const nextRevision = cloud.revision + 1;
      const nowIso = new Date(nowFn()).toISOString();

      await tx.execute(
        `UPDATE user_workspaces
         SET workspace_json = $1,
             tactical_history_json = $2,
             saved_compositions_json = $3,
             autonomous_offline_mode = $4,
             revision = $5,
             updated_at = $6
         WHERE user_id = $7`,
        [
          JSON.stringify(finalWorkspace),
          JSON.stringify(finalTactical),
          JSON.stringify(finalComps),
          finalOffline ? 1 : 0,
          nextRevision,
          nowIso,
          userId,
        ]
      );

      return {
        workspace: finalWorkspace,
        tacticalHistory: finalTactical,
        savedCompositions: finalComps,
        autonomousOfflineMode: finalOffline,
        revision: nextRevision,
        updatedAt: nowIso,
        hasMeaningfulCloudData:
          workspaceHasMeaningfulContent(finalWorkspace) ||
          finalTactical.length > 0 ||
          finalComps.length > 0,
      };
    });
  }

  /**
   * Consulta el estado global de reclamo/verificación de un PUUID antes de asociarlo o intentar reclamarlo.
   * Nunca permite que un usuario reclame propiedad de un PUUID verificado por RSO por otro usuario.
   */
  async function checkRiotOwnershipStatus(
    userId: string,
    params: { puuid: string; region: RiotRegion; attemptClaim?: boolean }
  ): Promise<{
    puuid: string;
    ownershipVerified: boolean;
    claimedByCurrentUser: boolean;
    claimedByOtherUser: boolean;
    verificationMethod: 'RIOT_RSO' | 'PUBLIC_PUUID_LINK';
  }> {
    const row = await db.queryOne<{
      puuid: string;
      owner_user_id: string;
      ownership_verified: number;
      verification_method: string;
    }>(
      'SELECT puuid, owner_user_id, ownership_verified, verification_method FROM claimed_riot_accounts WHERE puuid = $1',
      [params.puuid]
    );

    if (row && row.ownership_verified === 1 && row.owner_user_id !== userId) {
      if (params.attemptClaim) {
        throw new WorkspaceError(
          409,
          'RIOT_ACCOUNT_ALREADY_CLAIMED',
          'Esta cuenta de Riot ya fue reclamada y verificada mediante RSO por otro usuario.'
        );
      }
      return {
        puuid: params.puuid,
        ownershipVerified: false,
        claimedByCurrentUser: false,
        claimedByOtherUser: true,
        verificationMethod: 'PUBLIC_PUUID_LINK',
      };
    }

    const isOwnerVerified = Boolean(
      row && row.owner_user_id === userId && row.ownership_verified === 1 && row.verification_method === 'RIOT_RSO'
    );
    return {
      puuid: params.puuid,
      ownershipVerified: isOwnerVerified,
      claimedByCurrentUser: isOwnerVerified,
      claimedByOtherUser: false,
      verificationMethod: isOwnerVerified ? 'RIOT_RSO' : 'PUBLIC_PUUID_LINK',
    };
  }

  return {
    getUserWorkspaceBundle,
    saveWorkspace,
    updateUserAuxState,
    migrateLocalData,
    checkRiotOwnershipStatus,
  };
}

export type WorkspaceServiceInstance = ReturnType<typeof createWorkspaceService>;
