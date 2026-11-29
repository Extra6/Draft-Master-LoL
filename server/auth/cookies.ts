/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * Gestión de cookies de sesión (HttpOnly), cookie CSRF double-submit legible
 * y validación estricta de Origin / Referer + X-CSRF-Token.
 */

import type { ServerResponse } from 'node:http';
import type { HttpLikeRequest } from '../riotHttp';
import { timingSafeEqualString } from './crypto';

export const SESSION_COOKIE_NAME = 'dm_session';
export const CSRF_COOKIE_NAME = 'dm_csrf';
export const SESSION_TTL_SEC = 60 * 60 * 24 * 30; // 30 días

export function parseCookies(req: HttpLikeRequest): Record<string, string> {
  const rawHeader = req.headers.cookie;
  if (!rawHeader || typeof rawHeader !== 'string') return {};
  const result: Record<string, string> = {};
  for (const part of rawHeader.split(';')) {
    const idx = part.indexOf('=');
    if (idx <= 0) continue;
    const key = part.slice(0, idx).trim();
    const val = part.slice(idx + 1).trim();
    if (!key) continue;
    try {
      result[key] = decodeURIComponent(val);
    } catch {
      result[key] = val;
    }
  }
  return result;
}

function extractTrustedHostSet(): Set<string> {
  const trusted = new Set<string>();
  const addHostOrUrl = (raw: string | undefined) => {
    if (!raw) return;
    for (const part of raw.split(',')) {
      const trimmed = part.trim();
      if (!trimmed) continue;
      try {
        const parsed = trimmed.includes('://') ? new URL(trimmed) : new URL(`https://${trimmed}`);
        if (parsed.host) trusted.add(parsed.host.toLowerCase());
      } catch {
        // noop
      }
    }
  };
  addHostOrUrl(process.env.APP_BASE_URL);
  addHostOrUrl(process.env.APP_URL);
  addHostOrUrl(process.env.ALLOWED_HOSTS);
  addHostOrUrl(process.env.VERCEL_PROJECT_PRODUCTION_URL);
  addHostOrUrl(process.env.VERCEL_BRANCH_URL);
  addHostOrUrl(process.env.VERCEL_URL);
  return trusted;
}

function isLoopbackHost(host: string): boolean {
  const lower = host.toLowerCase();
  return (
    lower === 'localhost' ||
    /^localhost:\d{1,5}$/.test(lower) ||
    lower === '127.0.0.1' ||
    /^127\.0\.0\.1:\d{1,5}$/.test(lower) ||
    lower === '[::1]' ||
    /^\[::1\]:\d{1,5}$/.test(lower)
  );
}

function isValidHostHeader(host: string): boolean {
  return /^[a-z0-9.-]+(:\d{1,5})?$/i.test(host) || /^\[::1\](:\d{1,5})?$/i.test(host);
}

export function isHttpsRequest(req: HttpLikeRequest): boolean {
  const xfp = req.headers['x-forwarded-proto'];
  if (typeof xfp === 'string' && xfp.split(',')[0].trim().toLowerCase() === 'https') {
    return true;
  }
  if ((req.socket as any)?.encrypted) {
    return true;
  }
  const originHeader = typeof req.headers.origin === 'string' ? req.headers.origin : '';
  if (originHeader.startsWith('https://')) {
    return true;
  }
  const refererHeader = typeof req.headers.referer === 'string' ? req.headers.referer : '';
  if (refererHeader.startsWith('https://')) {
    return true;
  }
  const directHost = typeof req.headers.host === 'string' ? req.headers.host.trim() : '';
  if (directHost && isLoopbackHost(directHost)) {
    return false;
  }
  if (process.env.VERCEL === '1' || process.env.VERCEL === 'true') {
    return true;
  }
  return false;
}

export function resolveRequestBaseUrl(req: HttpLikeRequest): string {
  const configured = (process.env.APP_BASE_URL || process.env.APP_URL || '').trim().replace(/\/+$/, '');
  if (configured) {
    try {
      const parsed = new URL(configured);
      if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
        return parsed.origin;
      }
    } catch {
      // fall through to validated host resolution
    }
  }

  const trustedHosts = extractTrustedHostSet();
  const proto = isHttpsRequest(req) ? 'https' : 'http';
  const xfHostRaw =
    typeof req.headers['x-forwarded-host'] === 'string'
      ? req.headers['x-forwarded-host'].split(',')[0].trim()
      : '';
  const directHostRaw = typeof req.headers.host === 'string' ? req.headers.host.trim() : '';

  const candidates = [xfHostRaw, directHostRaw].filter(Boolean);
  for (const candidate of candidates) {
    if (!isValidHostHeader(candidate)) continue;
    const lower = candidate.toLowerCase();
    if (isLoopbackHost(lower) || trustedHosts.has(lower)) {
      return `${proto}://${candidate}`;
    }
  }

  const fallbackProdHost = (
    process.env.VERCEL_PROJECT_PRODUCTION_URL ||
    process.env.VERCEL_URL ||
    ''
  ).trim();
  if (fallbackProdHost && isValidHostHeader(fallbackProdHost)) {
    return `https://${fallbackProdHost}`;
  }

  return 'http://localhost:3000';
}

function appendSetCookie(res: ServerResponse, cookieValue: string): void {
  const existing = res.getHeader('Set-Cookie');
  if (!existing) {
    res.setHeader('Set-Cookie', [cookieValue]);
  } else if (Array.isArray(existing)) {
    res.setHeader('Set-Cookie', [...existing, cookieValue]);
  } else {
    res.setHeader('Set-Cookie', [String(existing), cookieValue]);
  }
}

export function buildCookieAttributes(req: HttpLikeRequest, httpOnly: boolean, maxAgeSec: number): string[] {
  const secure = isHttpsRequest(req);
  const secFetchSite =
    typeof req.headers['sec-fetch-site'] === 'string' ? req.headers['sec-fetch-site'] : '';
  const isCrossSiteIframe = secure && secFetchSite === 'cross-site';

  const attrs = ['Path=/', `Max-Age=${Math.max(0, Math.floor(maxAgeSec))}`];
  if (httpOnly) attrs.push('HttpOnly');

  if (secure) {
    attrs.push('Secure');
    if (isCrossSiteIframe) {
      attrs.push('SameSite=None', 'Partitioned');
    } else {
      attrs.push('SameSite=Lax');
    }
  } else {
    attrs.push('SameSite=Lax');
  }
  return attrs;
}

export function setSessionCookies(
  req: HttpLikeRequest,
  res: ServerResponse,
  sessionToken: string,
  csrfSecret: string,
  maxAgeSec = SESSION_TTL_SEC
): void {
  const sessionAttrs = buildCookieAttributes(req, true, maxAgeSec);
  const csrfAttrs = buildCookieAttributes(req, false, maxAgeSec);

  appendSetCookie(
    res,
    `${SESSION_COOKIE_NAME}=${encodeURIComponent(sessionToken)}; ${sessionAttrs.join('; ')}`
  );
  appendSetCookie(
    res,
    `${CSRF_COOKIE_NAME}=${encodeURIComponent(csrfSecret)}; ${csrfAttrs.join('; ')}`
  );
}

export function clearSessionCookies(req: HttpLikeRequest, res: ServerResponse): void {
  const sessionAttrs = buildCookieAttributes(req, true, 0);
  const csrfAttrs = buildCookieAttributes(req, false, 0);
  appendSetCookie(res, `${SESSION_COOKIE_NAME}=; ${sessionAttrs.join('; ')}`);
  appendSetCookie(res, `${CSRF_COOKIE_NAME}=; ${csrfAttrs.join('; ')}`);
}

function extractAllowedHosts(req: HttpLikeRequest): Set<string> {
  const allowed = extractTrustedHostSet();
  const addHost = (raw: string | undefined) => {
    if (!raw) return;
    const h = raw.split(',')[0].trim().toLowerCase();
    if (h && isValidHostHeader(h)) allowed.add(h);
  };
  addHost(typeof req.headers.host === 'string' ? req.headers.host : undefined);
  addHost(
    typeof req.headers['x-forwarded-host'] === 'string' ? req.headers['x-forwarded-host'] : undefined
  );
  return allowed;
}

/**
 * Protección anti-CSRF para mutaciones con cookies:
 *  1) Valida Origin (o Referer si no hay Origin) contra Host/APP_BASE_URL.
 *     Si faltan ambos encabezados, exige cabecera explícita CSRF o X-Requested-With.
 *  2) Valida doble envío `X-CSRF-Token` contra `dm_csrf` (o el secreto de sesión).
 */
export function verifyCsrfAndOrigin(
  req: HttpLikeRequest,
  sessionCsrfSecret?: string
): { ok: true; code?: never; error?: never } | { ok: false; code: string; error: string } {
  const allowedHosts = extractAllowedHosts(req);
  const originHeader = typeof req.headers.origin === 'string' ? req.headers.origin : '';
  const refererHeader = typeof req.headers.referer === 'string' ? req.headers.referer : '';
  const csrfHeader =
    typeof req.headers['x-csrf-token'] === 'string' ? req.headers['x-csrf-token'].trim() : '';
  const requestedWithHeader =
    typeof req.headers['x-requested-with'] === 'string'
      ? req.headers['x-requested-with'].trim()
      : '';

  if (originHeader) {
    try {
      const originHost = new URL(originHeader).host.toLowerCase();
      if (!allowedHosts.has(originHost)) {
        return {
          ok: false,
          code: 'CSRF_ORIGIN_MISMATCH',
          error: 'Origen de solicitud no autorizado.',
        };
      }
    } catch {
      return { ok: false, code: 'CSRF_INVALID_ORIGIN', error: 'Encabezado Origin inválido.' };
    }
  } else if (refererHeader) {
    try {
      const refHost = new URL(refererHeader).host.toLowerCase();
      if (!allowedHosts.has(refHost)) {
        return {
          ok: false,
          code: 'CSRF_REFERER_MISMATCH',
          error: 'Referer de solicitud no autorizado.',
        };
      }
    } catch {
      return { ok: false, code: 'CSRF_INVALID_REFERER', error: 'Encabezado Referer inválido.' };
    }
  } else if (!csrfHeader && !requestedWithHeader) {
    return {
      ok: false,
      code: 'CSRF_ORIGIN_MISSING',
      error: 'Faltan encabezados de origen o seguridad CSRF.',
    };
  }

  const cookies = parseCookies(req);
  const csrfCookie = (cookies[CSRF_COOKIE_NAME] || '').trim();

  if (sessionCsrfSecret) {
    if (!csrfHeader || !timingSafeEqualString(csrfHeader, sessionCsrfSecret)) {
      return {
        ok: false,
        code: 'CSRF_TOKEN_INVALID',
        error: 'Token de seguridad CSRF faltante o inválido. Recargá la sesión.',
      };
    }
    return { ok: true };
  }

  if (csrfCookie) {
    if (!csrfHeader || !timingSafeEqualString(csrfHeader, csrfCookie)) {
      return {
        ok: false,
        code: 'CSRF_TOKEN_INVALID',
        error: 'Token CSRF inválido.',
      };
    }
  }

  return { ok: true };
}
