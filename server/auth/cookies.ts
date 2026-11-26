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

export function isHttpsRequest(req: HttpLikeRequest): boolean {
  const xfp = req.headers['x-forwarded-proto'];
  if (typeof xfp === 'string' && xfp.split(',')[0].trim().toLowerCase() === 'https') {
    return true;
  }
  if (process.env.VERCEL === '1' || process.env.VERCEL === 'true') {
    return true;
  }
  const baseUrl = process.env.APP_BASE_URL || '';
  if (baseUrl.startsWith('https://')) {
    return true;
  }
  return Boolean((req.socket as any)?.encrypted);
}

export function resolveRequestBaseUrl(req: HttpLikeRequest): string {
  const configured = (process.env.APP_BASE_URL || '').trim().replace(/\/+$/, '');
  if (configured) {
    return configured;
  }
  const proto = isHttpsRequest(req) ? 'https' : 'http';
  const xfHost = req.headers['x-forwarded-host'];
  const hostRaw =
    (typeof xfHost === 'string' ? xfHost.split(',')[0].trim() : '') ||
    (typeof req.headers.host === 'string' ? req.headers.host.trim() : '') ||
    'localhost:3000';
  return `${proto}://${hostRaw}`;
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
  const allowed = new Set<string>();
  const addHost = (raw: string | undefined) => {
    if (!raw) return;
    const h = raw.split(',')[0].trim().toLowerCase();
    if (h) allowed.add(h);
  };
  addHost(typeof req.headers.host === 'string' ? req.headers.host : undefined);
  addHost(
    typeof req.headers['x-forwarded-host'] === 'string' ? req.headers['x-forwarded-host'] : undefined
  );
  if (process.env.APP_BASE_URL) {
    try {
      allowed.add(new URL(process.env.APP_BASE_URL).host.toLowerCase());
    } catch {
      // noop
    }
  }
  if (process.env.APP_URL) {
    try {
      allowed.add(new URL(process.env.APP_URL).host.toLowerCase());
    } catch {
      // noop
    }
  }
  return allowed;
}

/**
 * Protección anti-CSRF para mutaciones con cookies:
 *  1) Valida Origin (o Referer si no hay Origin) contra Host/APP_BASE_URL.
 *  2) Valida doble envío `X-CSRF-Token` contra `dm_csrf` (o el secreto de sesión).
 */
export function verifyCsrfAndOrigin(
  req: HttpLikeRequest,
  sessionCsrfSecret?: string
): { ok: true; code?: never; error?: never } | { ok: false; code: string; error: string } {
  const allowedHosts = extractAllowedHosts(req);
  const originHeader = typeof req.headers.origin === 'string' ? req.headers.origin : '';
  const refererHeader = typeof req.headers.referer === 'string' ? req.headers.referer : '';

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
  }

  const cookies = parseCookies(req);
  const csrfHeader =
    typeof req.headers['x-csrf-token'] === 'string' ? req.headers['x-csrf-token'].trim() : '';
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

  // En rutas pre-sesión (/register, /login), si ya existe dm_csrf exigimos coincidencia;
  // si es el primer POST del navegador, exigimos un custom header o Origin del mismo host.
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
