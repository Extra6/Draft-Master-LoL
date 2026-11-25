/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * Vercel Serverless Function: /api/riot/*
 * Lee RIOT_API_KEY exclusivamente desde process.env en el servidor,
 * aplica rate limiting, validación, caché TTL y manejo de errores.
 */

import type { ServerResponse } from 'node:http';
import {
  createSlidingWindowRateLimiter,
  dispatchRiotApiRequest,
  getClientIp,
  getSharedRiotService,
  HttpLikeRequest,
  sendJson,
} from '../server/riotHttp';

const riotRateLimiter = createSlidingWindowRateLimiter({
  windowMs: 60 * 1000,
  max: 30,
});

export default async function handler(req: HttpLikeRequest, res: ServerResponse): Promise<void> {
  const ip = getClientIp(req);
  const verdict = riotRateLimiter.check(ip);

  res.setHeader('RateLimit-Limit', String(verdict.limit));
  res.setHeader('RateLimit-Remaining', String(verdict.remaining));
  res.setHeader('RateLimit-Reset', String(verdict.resetSec));

  if (!verdict.allowed) {
    res.setHeader('Retry-After', String(verdict.resetSec));
    sendJson(res, 429, {
      code: 'CLIENT_RATE_LIMITED',
      error: 'Demasiadas solicitudes a Riot API desde este cliente. Esperá un momento.',
      retryAfterSec: verdict.resetSec,
    });
    return;
  }

  await dispatchRiotApiRequest(req, res, getSharedRiotService());
}
