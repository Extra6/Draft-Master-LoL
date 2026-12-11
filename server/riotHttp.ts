/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * Capa HTTP compartida (sin dependencias de Express) para las rutas `/api/riot/*`
 * y `/api/capabilities`. Utilizada tanto por `server.ts` (Express) como por las
 * Vercel Serverless Functions (`api/capabilities.ts`, `api/riot.ts`).
 */

import type { IncomingMessage, ServerResponse } from 'node:http';
import { IntegrationCapabilities } from '../src/teamPrep/types';
import { applySecurityHeaders, handleApiCors } from './httpSecurity';
import { isEmailDeliveryConfigured } from './auth/email';
import { getDatabaseConfigurationState } from './db/client';
import { createRiotService, RiotApiError } from './riotService';


export type RiotServiceInstance = ReturnType<typeof createRiotService>;

export type HttpLikeRequest = IncomingMessage & {
  originalUrl?: string;
  body?: unknown;
  query?: Record<string, unknown>;
};

export const MAX_RIOT_BODY_BYTES = 500 * 1024;

let sharedRiotService: RiotServiceInstance | null = null;

export function getSharedRiotService(): RiotServiceInstance {
  if (!sharedRiotService) {
    sharedRiotService = createRiotService();
  }
  return sharedRiotService;
}

export function getCapabilitiesPayload(
  riotService: Pick<RiotServiceInstance, 'isConfigured'> = getSharedRiotService()
): IntegrationCapabilities {
  const dbState = getDatabaseConfigurationState();
  const googleOAuthConfigured = Boolean(
    (process.env.GOOGLE_CLIENT_ID || '').trim() &&
      (process.env.GOOGLE_CLIENT_SECRET || '').trim()
  );
  const riotRsoConfigured = Boolean(
    (process.env.RIOT_RSO_CLIENT_ID || '').trim() &&
      (process.env.RIOT_RSO_CLIENT_SECRET || '').trim()
  );
  const workspaceStorageMode =
    dbState.mode === 'POSTGRESQL'
      ? 'CLOUD_POSTGRES'
      : dbState.mode === 'LOCAL_SQLITE'
        ? 'LOCAL_SERVER_SQLITE'
        : 'LOCAL_BROWSER_STORAGE';

  return {
    googleOAuthConfigured,
    riotApiConfigured: riotService.isConfigured(),
    riotRsoConfigured,
    databaseConfigured: dbState.configured,
    databaseMode: dbState.mode,
    emailDeliveryConfigured: isEmailDeliveryConfigured(),
    roflBinaryParserConfigured: false,
    workspaceStorageMode,
  };
}

export function setSecurityHeaders(
  res: ServerResponse,
  options: { preserveCacheControl?: boolean } = {}
): void {
  applySecurityHeaders(res, {
    isApi: true,
    preserveCacheControl: options.preserveCacheControl,
  });
}

export function sendJson(
  res: ServerResponse,
  status: number,
  payload: unknown,
  options: { preserveCacheControl?: boolean } = {}
): void {
  setSecurityHeaders(res, options);
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.end(JSON.stringify(payload));
}

export function sendRiotError(res: ServerResponse, err: unknown): void {
  if (err instanceof RiotApiError) {
    sendJson(res, err.status, {
      code: err.code,
      error: err.message,
      ...(err.retryAfterSec ? { retryAfterSec: err.retryAfterSec } : {}),
    });
    return;
  }
  console.error('Unexpected Riot API route error');
  sendJson(res, 500, {
    code: 'RIOT_INTERNAL_ERROR',
    error: 'Error interno al procesar la consulta a Riot API.',
  });
}

export function getClientIp(req: HttpLikeRequest): string {
  const xff = req.headers['x-forwarded-for'];
  if (typeof xff === 'string' && xff.trim()) {
    return xff.split(',')[0].trim().slice(0, 80);
  }
  if (Array.isArray(xff) && xff[0]) {
    return xff[0].split(',')[0].trim().slice(0, 80);
  }
  const xRealIp = req.headers['x-real-ip'];
  if (typeof xRealIp === 'string' && xRealIp.trim()) {
    return xRealIp.trim().slice(0, 80);
  }
  return (req.socket?.remoteAddress || 'unknown').slice(0, 80);
}

/**
 * Limitador en ventana deslizante en memoria (sin dependencia externa).
 * Nota: en entornos serverless, cada instancia mantiene su propio contador en memoria.
 */
export function createSlidingWindowRateLimiter(opts: {
  windowMs: number;
  max: number;
  nowFn?: () => number;
}) {
  const hitsByIp = new Map<string, number[]>();
  const nowFn = opts.nowFn ?? (() => Date.now());

  return {
    check(ip: string): { allowed: boolean; remaining: number; resetSec: number; limit: number } {
      const now = nowFn();
      const windowStart = now - opts.windowMs;

      if (hitsByIp.size > 1000) {
        for (const [k, stamps] of hitsByIp.entries()) {
          if (stamps.length === 0 || stamps[stamps.length - 1] <= windowStart) {
            hitsByIp.delete(k);
          }
        }
      }

      const prev = (hitsByIp.get(ip) || []).filter((ts) => ts > windowStart);
      if (prev.length >= opts.max) {
        const oldest = prev[0] ?? now;
        const resetSec = Math.max(1, Math.ceil((oldest + opts.windowMs - now) / 1000));
        hitsByIp.set(ip, prev);
        return { allowed: false, remaining: 0, resetSec, limit: opts.max };
      }

      prev.push(now);
      hitsByIp.set(ip, prev);
      const oldest = prev[0] ?? now;
      const resetSec = Math.max(1, Math.ceil((oldest + opts.windowMs - now) / 1000));
      return {
        allowed: true,
        remaining: Math.max(0, opts.max - prev.length),
        resetSec,
        limit: opts.max,
      };
    },
    reset() {
      hitsByIp.clear();
    },
  };
}

export async function readJsonBody(
  req: HttpLikeRequest,
  maxBytes = MAX_RIOT_BODY_BYTES
): Promise<Record<string, unknown>> {
  if (req.body !== undefined) {
    if (req.body === null) return {};
    if (typeof req.body === 'string') {
      if (Buffer.byteLength(req.body, 'utf8') > maxBytes) {
        throw new RiotApiError(413, 'PAYLOAD_TOO_LARGE', 'El cuerpo de la solicitud excede el límite permitido.');
      }
      if (!req.body.trim()) return {};
      try {
        const parsed = JSON.parse(req.body);
        if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
          throw new RiotApiError(400, 'RIOT_INVALID_JSON', 'El cuerpo JSON debe ser un objeto válido.');
        }
        return parsed as Record<string, unknown>;
      } catch (err) {
        if (err instanceof RiotApiError) throw err;
        throw new RiotApiError(400, 'RIOT_INVALID_JSON', 'JSON inválido en el cuerpo de la solicitud.');
      }
    }
    if (typeof req.body === 'object' && !Array.isArray(req.body)) {
      const serializedBytes = Buffer.byteLength(JSON.stringify(req.body), 'utf8');
      if (serializedBytes > maxBytes) {
        throw new RiotApiError(413, 'PAYLOAD_TOO_LARGE', 'El cuerpo de la solicitud excede el límite permitido.');
      }
      return req.body as Record<string, unknown>;
    }
    throw new RiotApiError(400, 'RIOT_INVALID_JSON', 'El cuerpo JSON debe ser un objeto válido.');
  }

  return new Promise<Record<string, unknown>>((resolve, reject) => {
    const chunks: Buffer[] = [];
    let total = 0;
    let settled = false;

    const fail = (err: RiotApiError) => {
      if (settled) return;
      settled = true;
      reject(err);
    };

    req.on('data', (chunk: Buffer | string) => {
      if (settled) return;
      const buf = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
      total += buf.length;
      if (total > maxBytes) {
        req.pause?.();
        fail(new RiotApiError(413, 'PAYLOAD_TOO_LARGE', 'El cuerpo de la solicitud excede el límite permitido.'));
        return;
      }
      chunks.push(buf);
    });

    req.on('end', () => {
      if (settled) return;
      settled = true;
      const raw = Buffer.concat(chunks).toString('utf8').trim();
      if (!raw) {
        resolve({});
        return;
      }
      try {
        const parsed = JSON.parse(raw);
        if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
          reject(new RiotApiError(400, 'RIOT_INVALID_JSON', 'El cuerpo JSON debe ser un objeto válido.'));
          return;
        }
        resolve(parsed as Record<string, unknown>);
      } catch {
        reject(new RiotApiError(400, 'RIOT_INVALID_JSON', 'JSON inválido en el cuerpo de la solicitud.'));
      }
    });

    req.on('error', () => {
      fail(new RiotApiError(400, 'RIOT_INVALID_BODY', 'No se pudo leer el cuerpo de la solicitud.'));
    });
  });
}

function decodeSegment(raw: string): string {
  try {
    return decodeURIComponent(raw);
  } catch {
    throw new RiotApiError(400, 'RIOT_INVALID_INPUT', 'Parámetro de ruta mal codificado.');
  }
}

function resolveRiotSubpath(req: HttpLikeRequest): {
  segments: string[];
  searchParams: URLSearchParams;
} {
  const url = new URL(req.url || '/', 'http://localhost');
  const queryPathRaw = req.query?.__riotPath;
  let subPath = '';

  if (typeof queryPathRaw === 'string' && queryPathRaw.trim()) {
    subPath = queryPathRaw.trim();
  } else if (Array.isArray(queryPathRaw) && queryPathRaw.length > 0) {
    subPath = queryPathRaw.join('/');
  } else {
    subPath = url.pathname.replace(/^\/api\/riot\/?/, '');
  }

  const segments = subPath
    .split('/')
    .filter(Boolean)
    .map(decodeSegment);

  return { segments, searchParams: url.searchParams };
}

function readQueryString(
  req: HttpLikeRequest,
  searchParams: URLSearchParams,
  key: string
): string | undefined {
  const qVal = req.query?.[key];
  if (typeof qVal === 'string') return qVal;
  if (Array.isArray(qVal) && typeof qVal[0] === 'string') return qVal[0];
  return searchParams.get(key) ?? undefined;
}

export async function dispatchRiotApiRequest(
  req: HttpLikeRequest,
  res: ServerResponse,
  riotService: RiotServiceInstance = getSharedRiotService()
): Promise<void> {
  if (handleApiCors(req, res)) return;
  const method = (req.method || 'GET').toUpperCase();

  try {
    const { segments, searchParams } = resolveRiotSubpath(req);

    // POST /api/riot/resolve-account
    if (segments.length === 1 && segments[0] === 'resolve-account') {
      if (method !== 'POST') {
        res.setHeader('Allow', 'POST');
        sendJson(res, 405, { code: 'METHOD_NOT_ALLOWED', error: 'Método no permitido. Usá POST.' });
        return;
      }
      const body = await readJsonBody(req);
      const result = await riotService.resolveAccount({
        gameName: body.gameName,
        tagLine: body.tagLine,
        puuid: body.puuid,
        region: body.region,
        forceRefresh: Boolean(body.forceRefresh),
      });
      sendJson(res, 200, result);
      return;
    }

    // POST /api/riot/sync-player
    if (segments.length === 1 && segments[0] === 'sync-player') {
      if (method !== 'POST') {
        res.setHeader('Allow', 'POST');
        sendJson(res, 405, { code: 'METHOD_NOT_ALLOWED', error: 'Método no permitido. Usá POST.' });
        return;
      }
      const body = await readJsonBody(req);
      const parsedCount =
        typeof body.matchCount === 'number' && Number.isFinite(body.matchCount)
          ? body.matchCount
          : undefined;
      const result = await riotService.syncPlayer({
        gameName: body.gameName,
        tagLine: body.tagLine,
        puuid: body.puuid,
        region: body.region,
        matchCount: parsedCount,
        maxNewMatches:
          typeof body.maxNewMatches === 'number' && Number.isFinite(body.maxNewMatches) ? body.maxNewMatches : undefined,
        knownMatchIds: body.knownMatchIds,
        expectedPuuid: body.expectedPuuid,
        forceRefresh: Boolean(body.forceRefresh),
      });
      sendJson(res, 200, result);
      return;
    }

    // GET /api/riot/account/by-puuid/:region/:puuid
    if (segments.length === 4 && segments[0] === 'account' && segments[1] === 'by-puuid') {
      if (method !== 'GET') {
        res.setHeader('Allow', 'GET');
        sendJson(res, 405, { code: 'METHOD_NOT_ALLOWED', error: 'Método no permitido. Usá GET.' });
        return;
      }
      const [, , region, puuid] = segments;
      const result = await riotService.resolveAccount({ region, puuid });
      sendJson(res, 200, result);
      return;
    }

    // GET /api/riot/mastery/:region/:puuid
    if (segments.length === 3 && segments[0] === 'mastery') {
      if (method !== 'GET') {
        res.setHeader('Allow', 'GET');
        sendJson(res, 405, { code: 'METHOD_NOT_ALLOWED', error: 'Método no permitido. Usá GET.' });
        return;
      }
      const [, region, puuid] = segments;
      const masteries = await riotService.getChampionMasteriesByPuuid(puuid, region);
      sendJson(res, 200, { masteries });
      return;
    }

    // GET /api/riot/mastery/:region/:puuid/:championId
    if (segments.length === 4 && segments[0] === 'mastery') {
      if (method !== 'GET') {
        res.setHeader('Allow', 'GET');
        sendJson(res, 405, { code: 'METHOD_NOT_ALLOWED', error: 'Método no permitido. Usá GET.' });
        return;
      }
      const [, region, puuid, championId] = segments;
      const mastery = await riotService.getChampionMasteryByChampion(puuid, region, championId);
      if (!mastery) {
        sendJson(res, 404, { code: 'RIOT_NOT_FOUND', error: 'Sin maestría para ese campeón.' });
        return;
      }
      sendJson(res, 200, mastery);
      return;
    }

    // GET /api/riot/live/:region/:puuid  (partida en curso; game: null si no está jugando)
    if (segments.length === 3 && segments[0] === 'live') {
      if (method !== 'GET') {
        res.setHeader('Allow', 'GET');
        sendJson(res, 405, { code: 'METHOD_NOT_ALLOWED', error: 'Método no permitido. Usá GET.' });
        return;
      }
      const [, region, puuid] = segments;
      const game = await riotService.getActiveGameByPuuid(puuid, region);
      sendJson(res, 200, { game });
      return;
    }

    // GET /api/riot/ranked/:region/:puuid
    if (segments.length === 3 && segments[0] === 'ranked') {
      if (method !== 'GET') {
        res.setHeader('Allow', 'GET');
        sendJson(res, 405, { code: 'METHOD_NOT_ALLOWED', error: 'Método no permitido. Usá GET.' });
        return;
      }
      const [, region, puuid] = segments;
      const entries = await riotService.getLeagueEntriesByPuuid(puuid, region);
      sendJson(res, 200, { entries });
      return;
    }

    // GET /api/riot/match-draft/:region/:matchId  (solo campeones, roles y bans: sin invocadores ni PUUIDs)
    if (segments.length === 3 && segments[0] === 'match-draft') {
      if (method !== 'GET') {
        res.setHeader('Allow', 'GET');
        sendJson(res, 405, { code: 'METHOD_NOT_ALLOWED', error: 'Método no permitido. Usá GET.' });
        return;
      }
      const [, region, matchId] = segments;
      const draft = await riotService.getMatchDraft(matchId, region);
      if (!draft) {
        sendJson(res, 404, { code: 'RIOT_MATCH_NOT_FOUND', error: 'No se encontró esa partida o no tiene un draft utilizable.' });
        return;
      }
      sendJson(res, 200, { draft });
      return;
    }

    // GET /api/riot/match-analysis/:region/:matchId?puuid=...  (detalle + timeline normalizado para análisis post-partida)
    if (segments.length === 3 && segments[0] === 'match-analysis') {
      if (method !== 'GET') {
        res.setHeader('Allow', 'GET');
        sendJson(res, 405, { code: 'METHOD_NOT_ALLOWED', error: 'Método no permitido. Usá GET.' });
        return;
      }
      const [, region, matchId] = segments;
      const puuid = readQueryString(req, searchParams, 'puuid');
      const match = await riotService.getMatchAnalysis(matchId, region, puuid);
      if (!match) {
        sendJson(res, 404, { code: 'RIOT_MATCH_NOT_FOUND', error: 'No se encontró la partida o el jugador en esa partida.' });
        return;
      }
      sendJson(res, 200, { match });
      return;
    }

    // GET /api/riot/matches/:region/:puuid
    if (segments.length === 3 && segments[0] === 'matches') {
      if (method !== 'GET') {
        res.setHeader('Allow', 'GET');
        sendJson(res, 405, { code: 'METHOD_NOT_ALLOWED', error: 'Método no permitido. Usá GET.' });
        return;
      }
      const [, region, puuid] = segments;
      const countStr = readQueryString(req, searchParams, 'count');
      const queueStr = readQueryString(req, searchParams, 'queue');
      let parsedCount: number | undefined;
      if (countStr !== undefined && countStr.trim() !== '') {
        const n = Number(countStr);
        if (!Number.isInteger(n) || n < 1 || n > 100) {
          sendJson(res, 400, { code: 'RIOT_INVALID_INPUT', error: 'El parámetro count debe ser un entero entre 1 y 100.' });
          return;
        }
        parsedCount = n;
      }
      let parsedQueue: number | undefined;
      if (queueStr !== undefined && queueStr.trim() !== '') {
        const q = Number(queueStr);
        if (!Number.isInteger(q) || q <= 0 || q > 99999) {
          sendJson(res, 400, { code: 'RIOT_INVALID_INPUT', error: 'El parámetro queue debe ser un entero positivo.' });
          return;
        }
        parsedQueue = q;
      }
      const matchIds = await riotService.getMatchIdsByPuuid(puuid, region, {
        count: parsedCount,
        queue: parsedQueue,
      });
      sendJson(res, 200, { matchIds });
      return;
    }

    sendJson(res, 404, {
      code: 'RIOT_ROUTE_NOT_FOUND',
      error: 'Ruta de Riot API no encontrada.',
    });
  } catch (err) {
    sendRiotError(res, err);
  }
}
