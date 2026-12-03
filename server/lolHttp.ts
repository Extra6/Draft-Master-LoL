/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * Proxy de Data Dragon compartido por Express (`server.ts`) y la función serverless `api/lol`.
 * Es solo el respaldo del cliente (por defecto el cliente usa el CDN oficial directamente).
 * Sin datos inventados: si el upstream falla, se devuelve el error real.
 */

import type { ServerResponse } from 'node:http';
import { applySecurityHeaders, handleApiCors } from './httpSecurity';
import {
  createSlidingWindowRateLimiter,
  getClientIp,
  HttpLikeRequest,
  sendJson,
} from './riotHttp';

const DDRAGON_ORIGIN = 'https://ddragon.leagueoflegends.com';
const VERSION_REGEX = /^\d+(\.\d+)+$/;
const CHAMP_ID_REGEX = /^[a-zA-Z0-9_-]{1,64}$/;
const UPSTREAM_TIMEOUT_MS = 8000;

const lolLimiter = createSlidingWindowRateLimiter({
  windowMs: 60 * 1000,
  max: 120,
});

export function resetLolRateLimiterForTests(): void {
  lolLimiter.reset();
}

export type LolFetch = (url: string, init?: RequestInit) => Promise<Response>;

function resolveSegments(req: HttpLikeRequest): string[] {
  const url = new URL(req.url || '/', 'http://localhost');
  const q = req.query?.__lolPath;
  const raw =
    typeof q === 'string' && q.trim()
      ? q.trim()
      : Array.isArray(q) && q.length
        ? q.join('/')
        : url.pathname.replace(/^\/api\/lol\/?/, '');
  return raw
    .split('/')
    .filter(Boolean)
    .map((s) => {
      try {
        return decodeURIComponent(s);
      } catch {
        return '\u0000';
      }
    });
}

function sendBinary(res: ServerResponse, contentType: string, body: Buffer): void {
  res.statusCode = 200;
  res.setHeader('Content-Type', contentType);
  res.setHeader('Cache-Control', 'public, max-age=86400');
  applySecurityHeaders(res, { isApi: true, preserveCacheControl: true });
  res.end(body);
}

function sendText(res: ServerResponse, status: number, text: string): void {
  res.statusCode = status;
  res.setHeader('Content-Type', 'text/plain; charset=utf-8');
  applySecurityHeaders(res, { isApi: true });
  res.end(text);
}

export async function dispatchLolRequest(
  req: HttpLikeRequest,
  res: ServerResponse,
  fetchFn: LolFetch = (u, i) => fetch(u, i)
): Promise<void> {
  if (handleApiCors(req, res)) return;

  const method = (req.method || 'GET').toUpperCase();
  if (method !== 'GET' && method !== 'HEAD') {
    res.setHeader('Allow', 'GET, HEAD');
    sendJson(res, 405, { code: 'METHOD_NOT_ALLOWED', error: 'Método no permitido. Usá GET.' });
    return;
  }

  const verdict = lolLimiter.check(getClientIp(req));
  res.setHeader('RateLimit-Limit', String(verdict.limit));
  res.setHeader('RateLimit-Remaining', String(verdict.remaining));
  if (!verdict.allowed) {
    res.setHeader('Retry-After', String(verdict.resetSec));
    sendJson(res, 429, { code: 'LOL_RATE_LIMITED', error: 'Demasiadas solicitudes a Data Dragon.' });
    return;
  }

  const seg = resolveSegments(req);
  const get = (url: string) => fetchFn(url, { signal: AbortSignal.timeout(UPSTREAM_TIMEOUT_MS) });

  try {
    if (seg.length === 1 && seg[0] === 'versions') {
      const r = await get(`${DDRAGON_ORIGIN}/api/versions.json`);
      if (!r.ok) return sendJson(res, r.status, { error: 'Failed to fetch versions from upstream' });
      res.setHeader('Cache-Control', 'public, max-age=300');
      return sendJson(res, 200, await r.json(), { preserveCacheControl: true });
    }
    if (seg.length === 2 && seg[0] === 'champions') {
      if (!VERSION_REGEX.test(seg[1])) return sendJson(res, 400, { error: 'Invalid version format' });
      const r = await get(`${DDRAGON_ORIGIN}/cdn/${seg[1]}/data/en_US/champion.json`);
      if (!r.ok) return sendJson(res, r.status, { error: 'Failed to fetch champions from upstream' });
      res.setHeader('Cache-Control', 'public, max-age=300');
      return sendJson(res, 200, await r.json(), { preserveCacheControl: true });
    }
    if (seg.length === 4 && seg[0] === 'img' && seg[1] === 'champion') {
      if (!VERSION_REGEX.test(seg[2])) return sendText(res, 400, 'Invalid version format');
      if (!CHAMP_ID_REGEX.test(seg[3])) return sendText(res, 400, 'Invalid champion ID format');
      const r = await get(`${DDRAGON_ORIGIN}/cdn/${seg[2]}/img/champion/${seg[3]}.png`);
      if (!r.ok) return sendText(res, 404, 'Image not found');
      return sendBinary(res, r.headers.get('content-type') || 'image/png', Buffer.from(await r.arrayBuffer()));
    }
    if (seg.length === 3 && seg[0] === 'img' && seg[1] === 'splash') {
      if (!CHAMP_ID_REGEX.test(seg[2])) return sendText(res, 400, 'Invalid champion ID format');
      const r = await get(`${DDRAGON_ORIGIN}/cdn/img/champion/splash/${seg[2]}_0.jpg`);
      if (!r.ok) return sendText(res, 404, 'Splash not found');
      return sendBinary(res, r.headers.get('content-type') || 'image/jpeg', Buffer.from(await r.arrayBuffer()));
    }
    return sendJson(res, 404, { code: 'LOL_ROUTE_NOT_FOUND', error: 'Ruta no encontrada.' });
  } catch {
    return sendJson(res, 502, { code: 'LOL_UPSTREAM_ERROR', error: 'No se pudo contactar a Data Dragon.' });
  }
}
