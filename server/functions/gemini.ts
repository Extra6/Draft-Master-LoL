/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * Vercel Function: /api/gemini/* (POST). Límite en memoria por instancia (la API de IA tiene costo).
 */

import type { ServerResponse } from 'node:http';
import { dispatchGeminiRequest } from '../geminiHttp';
import { handleApiCors } from '../httpSecurity';
import { createSlidingWindowRateLimiter, getClientIp, HttpLikeRequest, sendJson } from '../riotHttp';

const generalLimiter = createSlidingWindowRateLimiter({ windowMs: 60 * 1000, max: 30 });
const heavyLimiter = createSlidingWindowRateLimiter({ windowMs: 60 * 1000, max: 15 });
const HEAVY_ENDPOINTS = new Set(['analyzeComposition', 'generateScenario', 'handleDebate']);

function resolveEndpointName(req: HttpLikeRequest): string {
  const q = req.query?.__geminiPath;
  if (typeof q === 'string' && q.trim()) return q.trim().replace(/^\/+|\/+$/g, '');
  if (Array.isArray(q) && q[0]) return String(q[0]).replace(/^\/+|\/+$/g, '');
  const pathname = new URL(req.url || '/', 'http://localhost').pathname;
  return pathname.replace(/^\/api\/gemini\/?/, '').replace(/^\/+|\/+$/g, '');
}

export default async function handler(req: HttpLikeRequest, res: ServerResponse): Promise<void> {
  if (handleApiCors(req, res)) return;

  const ip = getClientIp(req);
  const endpointName = resolveEndpointName(req);
  const generalVerdict = generalLimiter.check(ip);
  res.setHeader('RateLimit-Limit', String(generalVerdict.limit));
  res.setHeader('RateLimit-Remaining', String(generalVerdict.remaining));
  if (!generalVerdict.allowed) {
    res.setHeader('Retry-After', String(generalVerdict.resetSec));
    sendJson(res, 429, { error: 'Too many AI requests. Please wait a moment before trying again.' });
    return;
  }

  if (HEAVY_ENDPOINTS.has(endpointName)) {
    const heavyVerdict = heavyLimiter.check(ip);
    if (!heavyVerdict.allowed) {
      res.setHeader('Retry-After', String(heavyVerdict.resetSec));
      sendJson(res, 429, { error: 'Too many complex strategic AI requests. Please wait a moment before trying again.' });
      return;
    }
  }

  await dispatchGeminiRequest(req, res);
}
