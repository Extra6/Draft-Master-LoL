/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * Vercel Function: /api/gemini/* (POST). Límite en memoria por instancia (la API de IA tiene costo).
 */

import type { ServerResponse } from 'node:http';
import { dispatchGeminiRequest } from '../geminiHttp';
import { createSlidingWindowRateLimiter, getClientIp, HttpLikeRequest, sendJson } from '../riotHttp';

const limiter = createSlidingWindowRateLimiter({ windowMs: 60 * 1000, max: 20 });

export default async function handler(req: HttpLikeRequest, res: ServerResponse): Promise<void> {
  const verdict = limiter.check(getClientIp(req));
  if (!verdict.allowed) {
    res.setHeader('Retry-After', String(verdict.resetSec));
    sendJson(res, 429, { error: 'Too many AI requests. Please wait a moment before trying again.' });
    return;
  }
  await dispatchGeminiRequest(req, res);
}
