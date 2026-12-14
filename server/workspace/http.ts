/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * Dispatcher HTTP compartido (sin Express) para `/api/workspace/*` y `/api/user/*`.
 * Todas las rutas requieren sesión autenticada válida y protección CSRF en mutaciones.
 */

import type { ServerResponse } from 'node:http';
import { verifyCsrfAndOrigin } from '../auth/cookies';
import { resolveAuthenticatedSession } from '../auth/http';
import type { AuthServiceInstance } from '../auth/service';
import { handleApiCors, redactSensitiveText } from '../httpSecurity';
import { getSharedDatabase, SqlDatabase } from '../db/client';
import { HttpLikeRequest, readJsonBody, sendJson } from '../riotHttp';
import { RiotApiError, validatePuuidInput } from '../riotService';
import { RIOT_REGIONS } from '../teamPrepHelpers';
import type { RiotRegion } from '../../src/teamPrep/types';
import { createTeamsService, type TeamsServiceInstance } from '../teams/service';
import { createWorkspaceService, WorkspaceError, WorkspaceServiceInstance } from './service';

const MAX_WORKSPACE_BODY_BYTES = 2 * 1024 * 1024;

let cachedDb: SqlDatabase | null = null;
let cachedWorkspaceService: WorkspaceServiceInstance | null = null;

export async function getSharedWorkspaceService(): Promise<WorkspaceServiceInstance | null> {
  const db = await getSharedDatabase();
  if (!db) return null;
  if (cachedWorkspaceService && cachedDb === db) return cachedWorkspaceService;
  cachedDb = db;
  cachedWorkspaceService = createWorkspaceService(db);
  return cachedWorkspaceService;
}

let cachedTeams: { db: SqlDatabase; svc: TeamsServiceInstance } | null = null;
async function getSharedTeamsService(): Promise<TeamsServiceInstance | null> {
  const db = await getSharedDatabase();
  if (!db) return null;
  if (cachedTeams && cachedTeams.db === db) return cachedTeams.svc;
  cachedTeams = { db, svc: createTeamsService(db) };
  return cachedTeams.svc;
}

function sendWorkspaceError(res: ServerResponse, err: unknown): void {
  if (err instanceof WorkspaceError) {
    sendJson(res, err.status, {
      code: err.code,
      error: err.message,
      ...(err.details || {}),
    });
    return;
  }
  if (err instanceof RiotApiError && (err.status === 400 || err.status === 413)) {
    sendJson(res, err.status, { code: err.code, error: err.message });
    return;
  }
  const anyErr = err as { status?: number; code?: string; message?: string };
  if (anyErr && typeof anyErr.status === 'number' && typeof anyErr.code === 'string' && anyErr.status >= 400 && anyErr.status < 500) {
    sendJson(res, anyErr.status, { code: anyErr.code, error: anyErr.message || 'Error de workspace.' });
    return;
  }
  console.error('Unexpected workspace route error:', redactSensitiveText(err instanceof Error ? err.message : 'unknown'));
  sendJson(res, 500, {
    code: 'WORKSPACE_INTERNAL_ERROR',
    error: 'Error interno al guardar o leer tus datos en el servidor.',
  });
}

function resolveWorkspaceRoute(req: HttpLikeRequest): string {
  const url = new URL(req.originalUrl || req.url || '/', 'http://localhost');
  const queryPathRaw = req.query?.__wsPath;
  let subPath = '';
  if (typeof queryPathRaw === 'string' && queryPathRaw.trim()) {
    subPath = queryPathRaw.trim();
  } else if (Array.isArray(queryPathRaw) && queryPathRaw.length > 0) {
    subPath = queryPathRaw.join('/');
  } else if (url.pathname.startsWith('/api/user')) {
    subPath = `user/${url.pathname.replace(/^\/api\/user\/?/, '')}`.replace(/\/+$/, '');
  } else {
    subPath = url.pathname.replace(/^\/api\/workspace\/?/, '').replace(/\/+$/, '');
  }
  return subPath;
}

export async function dispatchWorkspaceRequest(
  req: HttpLikeRequest,
  res: ServerResponse,
  deps?: {
    authService?: AuthServiceInstance | null;
    workspaceService?: WorkspaceServiceInstance | null;
    teamsService?: TeamsServiceInstance | null;
  }
): Promise<void> {
  if (handleApiCors(req, res)) return;
  const method = (req.method || 'GET').toUpperCase();

  try {
    const workspaceService =
      deps?.workspaceService !== undefined
        ? deps.workspaceService
        : await getSharedWorkspaceService();

    if (!workspaceService) {
      sendJson(res, 503, {
        code: 'DATABASE_NOT_CONFIGURED',
        error: 'El almacenamiento persistente no está configurado en este servidor.',
      });
      return;
    }

    const sessionCtx = await resolveAuthenticatedSession(req, deps?.authService);
    if (!sessionCtx) {
      sendJson(res, 401, {
        code: 'AUTH_REQUIRED',
        error: 'Iniciá sesión para acceder a tu espacio persistente en Draftmaster.',
      });
      return;
    }

    if (method !== 'GET' && method !== 'HEAD') {
      const csrf = verifyCsrfAndOrigin(req, sessionCtx.csrfSecret);
      if (!csrf.ok) {
        sendJson(res, 403, { code: csrf.code, error: csrf.error });
        return;
      }
    }

    const routeKey = resolveWorkspaceRoute(req);

    // GET / PUT /api/workspace
    if (routeKey === '') {
      if (method === 'GET') {
        const bundle = await workspaceService.getUserWorkspaceBundle(sessionCtx.user.id);
        sendJson(res, 200, bundle);
        return;
      }
      if (method === 'PUT' || method === 'POST') {
        const body = await readJsonBody(req, MAX_WORKSPACE_BODY_BYTES);
        const bundle = await workspaceService.saveWorkspace(sessionCtx.user.id, {
          workspace: body.workspace ?? body,
          expectedRevision:
            typeof body.expectedRevision === 'number' ? body.expectedRevision : undefined,
        });
        sendJson(res, 200, bundle);
        return;
      }
      res.setHeader('Allow', 'GET, PUT');
      sendJson(res, 405, { code: 'METHOD_NOT_ALLOWED', error: 'Usá GET o PUT.' });
      return;
    }

    // POST /api/workspace/migrate
    if (routeKey === 'migrate') {
      if (method !== 'POST') {
        res.setHeader('Allow', 'POST');
        sendJson(res, 405, { code: 'METHOD_NOT_ALLOWED', error: 'Usá POST.' });
        return;
      }
      const body = await readJsonBody(req, MAX_WORKSPACE_BODY_BYTES);
      const bundle = await workspaceService.migrateLocalData(sessionCtx.user.id, {
        strategy: (body.strategy as 'MERGE' | 'KEEP_CLOUD' | 'REPLACE_CLOUD') || 'MERGE',
        workspace: body.workspace,
        tacticalHistory: body.tacticalHistory,
        savedCompositions: body.savedCompositions,
        autonomousOfflineMode: body.autonomousOfflineMode,
      });
      sendJson(res, 200, bundle);
      return;
    }

    // POST /api/workspace/riot/ownership-check
    if (routeKey === 'riot/ownership-check') {
      if (method !== 'POST') {
        res.setHeader('Allow', 'POST');
        sendJson(res, 405, { code: 'METHOD_NOT_ALLOWED', error: 'Usá POST.' });
        return;
      }
      const body = await readJsonBody(req, 64 * 1024);
      const puuid = validatePuuidInput(body.puuid);
      const region = (
        RIOT_REGIONS.includes(body.region as RiotRegion) ? body.region : 'LA1'
      ) as RiotRegion;
      const status = await workspaceService.checkRiotOwnershipStatus(sessionCtx.user.id, {
        puuid,
        region,
        attemptClaim: Boolean(body.attemptClaim),
      });
      sendJson(res, 200, status);
      return;
    }

    // PUT /api/user/state  (o GET /api/workspace/user/state)
    if (routeKey === 'user/state') {
      if (method === 'GET') {
        const bundle = await workspaceService.getUserWorkspaceBundle(sessionCtx.user.id);
        sendJson(res, 200, bundle);
        return;
      }
      if (method === 'PUT' || method === 'PATCH' || method === 'POST') {
        const body = await readJsonBody(req, MAX_WORKSPACE_BODY_BYTES);
        const bundle = await workspaceService.updateUserAuxState(sessionCtx.user.id, {
          tacticalHistory: body.tacticalHistory,
          savedCompositions: body.savedCompositions,
          autonomousOfflineMode: body.autonomousOfflineMode,
          expectedRevision:
            typeof body.expectedRevision === 'number' ? body.expectedRevision : undefined,
        });
        sendJson(res, 200, bundle);
        return;
      }
      res.setHeader('Allow', 'GET, PUT');
      sendJson(res, 405, { code: 'METHOD_NOT_ALLOWED', error: 'Usá GET o PUT.' });
      return;
    }

    // Equipos compartidos: /api/workspace/teams/...
    if (routeKey === 'teams' || routeKey.startsWith('teams/')) {
      const teams = deps?.teamsService !== undefined ? deps.teamsService : await getSharedTeamsService();
      if (!teams) { sendJson(res, 503, { code: 'DATABASE_NOT_CONFIGURED', error: 'El almacenamiento persistente no está configurado en este servidor.' }); return; }
      const uid = sessionCtx.user.id;
      const seg = routeKey.split('/').slice(1).map((x) => decodeURIComponent(x));
      const body = method === 'GET' || method === 'DELETE' ? {} : await readJsonBody(req, MAX_WORKSPACE_BODY_BYTES);
      const notAllowed = () => { sendJson(res, 405, { code: 'METHOD_NOT_ALLOWED', error: 'Método no permitido.' }); };
      // /teams
      if (seg.length === 0) {
        if (method === 'GET') { sendJson(res, 200, await teams.listMine(uid)); return; }
        if (method === 'POST') { sendJson(res, 201, await teams.createTeam(uid, body)); return; }
        notAllowed(); return;
      }
      // /teams/join  { code }
      if (seg[0] === 'join' && seg.length === 1) {
        if (method !== 'POST') { notAllowed(); return; }
        sendJson(res, 200, await teams.joinByCode(uid, body.code)); return;
      }
      // /teams/invites/:id/(accept|decline)
      if (seg[0] === 'invites' && seg.length === 3) {
        if (method !== 'POST' || (seg[2] !== 'accept' && seg[2] !== 'decline')) { notAllowed(); return; }
        sendJson(res, 200, await teams.respondInvite(uid, seg[1], seg[2] === 'accept')); return;
      }
      const teamId = seg[0];
      if (seg.length === 1) {
        if (method === 'GET') { sendJson(res, 200, await teams.getTeam(uid, teamId)); return; }
        if (method === 'DELETE') { sendJson(res, 200, await teams.deleteTeam(uid, teamId)); return; }
        notAllowed(); return;
      }
      if (seg[1] === 'data' && seg.length === 2) {
        if (method === 'GET') { sendJson(res, 200, await teams.getData(uid, teamId)); return; }
        if (method === 'PUT') { sendJson(res, 200, await teams.putData(uid, teamId, body as { data: unknown })); return; }
        notAllowed(); return;
      }
      if (seg[1] === 'my-pool' && seg.length === 2) {
        if (method !== 'PUT') { notAllowed(); return; }
        sendJson(res, 200, await teams.putMyPool(uid, teamId, body)); return;
      }
      if (seg[1] === 'activity' && seg.length === 2) {
        if (method !== 'GET') { notAllowed(); return; }
        sendJson(res, 200, await teams.listActivity(uid, teamId)); return;
      }
      if (seg[1] === 'comments') {
        if (seg.length === 2 && method === 'GET') { sendJson(res, 200, await teams.listComments(uid, teamId)); return; }
        if (seg.length === 2 && method === 'POST') { sendJson(res, 201, await teams.addComment(uid, teamId, body)); return; }
        if (seg.length === 3 && method === 'DELETE') { sendJson(res, 200, await teams.deleteComment(uid, teamId, seg[2])); return; }
        notAllowed(); return;
      }
      if (seg[1] === 'rsvps' && seg.length === 2) {
        if (method === 'GET') { sendJson(res, 200, await teams.listRsvps(uid, teamId)); return; }
        if (method === 'PUT') { sendJson(res, 200, await teams.setRsvp(uid, teamId, body)); return; }
        notAllowed(); return;
      }
      if (seg[1] === 'invites') {
        if (seg.length === 2 && method === 'POST') { sendJson(res, 201, await teams.createInvite(uid, teamId, body as { role: unknown })); return; }
        if (seg.length === 3 && method === 'DELETE') { sendJson(res, 200, await teams.revokeInvite(uid, teamId, seg[2])); return; }
        notAllowed(); return;
      }
      if (seg[1] === 'members' && seg.length === 3) {
        if (method === 'PATCH' || method === 'PUT') { sendJson(res, 200, await teams.setMemberRole(uid, teamId, seg[2] === 'me' ? uid : seg[2], body.role)); return; }
        if (method === 'DELETE') { sendJson(res, 200, await teams.removeMember(uid, teamId, seg[2] === 'me' ? uid : seg[2])); return; }
        notAllowed(); return;
      }
    }

    sendJson(res, 404, { code: 'WORKSPACE_ROUTE_NOT_FOUND', error: 'Ruta de workspace no encontrada.' });
  } catch (err) {
    sendWorkspaceError(res, err);
  }
}
