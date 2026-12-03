/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * Utilidades de seguridad HTTP compartidas entre Express (`server.ts`)
 * y las funciones serverless (`api/*.js`):
 *  - Cabeceras de seguridad (CSP con frame-ancestors compatible con preview iframe, nosniff, Referrer-Policy).
 *  - CORS restrictivo (nunca `*`; rechaza orígenes no autorizados con 403).
 *  - Saneamiento de errores y secretos para evitar fugas en logs o respuestas.
 */

import type { ServerResponse } from 'node:http';
import type { HttpLikeRequest } from './riotHttp';

const DEFAULT_FRAME_ANCESTORS = [
  "'self'",
  'https://aistudio.google.com',
  'https://*.aistudio.google.com',
  'https://*.usercontent.goog',
  'https://*.run.app',
];

function parseExtraFrameAncestors(): string[] {
  const raw = (process.env.ALLOWED_FRAME_ANCESTORS || '').trim();
  if (!raw) return [];
  return raw
    .split(/[,\s]+/)
    .map((s) => s.trim())
    .filter((s) => /^(https?:\/\/[a-z0-9.*:-]+|'self')$/i.test(s));
}

export function buildContentSecurityPolicy(isProduction = process.env.NODE_ENV === 'production'): string {
  const frameAncestors = Array.from(
    new Set([...DEFAULT_FRAME_ANCESTORS, ...parseExtraFrameAncestors()])
  ).join(' ');

  const connectSources = isProduction
    ? "'self' https://ddragon.leagueoflegends.com"
    : "'self' https://ddragon.leagueoflegends.com ws: wss:";

  const directives = [
    "default-src 'self'",
    "base-uri 'self'",
    "object-src 'none'",
    "form-action 'self'",
    `frame-ancestors ${frameAncestors}`,
    "script-src 'self' 'unsafe-inline'",
    "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
    "font-src 'self' data: https://fonts.gstatic.com",
    "img-src 'self' data: blob: https://ddragon.leagueoflegends.com https://*.googleusercontent.com",
    `connect-src ${connectSources}`,
    "worker-src 'self'",
    "manifest-src 'self'",
  ];

  return directives.join('; ');
}

export function applySecurityHeaders(
  res: ServerResponse,
  options: { isHtml?: boolean; isApi?: boolean; preserveCacheControl?: boolean } = {}
): void {
  if (!options.preserveCacheControl && options.isApi) {
    res.setHeader('Cache-Control', 'no-store');
  }
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
  // Permite comunicación window.opener con popups de Google/Riot OAuth sin bloquear el flujo.
  res.setHeader('Cross-Origin-Opener-Policy', 'same-origin-allow-popups');
  if (options.isHtml || !res.getHeader('Content-Security-Policy')) {
    res.setHeader('Content-Security-Policy', buildContentSecurityPolicy());
  }
}

function isValidHostString(host: string): boolean {
  return /^[a-z0-9.-]+(:\d{1,5})?$/i.test(host) || /^\[::1\](:\d{1,5})?$/i.test(host);
}

function extractTrustedOriginHosts(req: HttpLikeRequest): Set<string> {
  const hosts = new Set<string>();
  const addUrlOrHost = (raw: string | undefined) => {
    if (!raw) return;
    for (const part of raw.split(',')) {
      const trimmed = part.trim();
      if (!trimmed) continue;
      try {
        const u = trimmed.includes('://') ? new URL(trimmed) : new URL(`https://${trimmed}`);
        if (u.host) hosts.add(u.host.toLowerCase());
      } catch {
        // noop
      }
    }
  };

  addUrlOrHost(process.env.APP_BASE_URL);
  addUrlOrHost(process.env.APP_URL);
  addUrlOrHost(process.env.ALLOWED_HOSTS);
  addUrlOrHost(process.env.ALLOWED_CORS_ORIGINS);
  addUrlOrHost(process.env.VERCEL_PROJECT_PRODUCTION_URL);
  addUrlOrHost(process.env.VERCEL_BRANCH_URL);
  addUrlOrHost(process.env.VERCEL_URL);

  const addHostHeader = (raw: unknown) => {
    if (typeof raw !== 'string') return;
    const h = raw.split(',')[0].trim().toLowerCase();
    if (h && isValidHostString(h)) hosts.add(h);
  };
  addHostHeader(req.headers.host);
  addHostHeader(req.headers['x-forwarded-host']);

  return hosts;
}

/**
 * CORS restrictivo para endpoints `/api/*`:
 * - Nunca emite `Access-Control-Allow-Origin: *`.
 * - Si no hay cabecera `Origin`, permite el paso (mismo origen / servidor / curl).
 * - Si hay `Origin`, valida contra el host actual y la lista explícita de confianza (`APP_BASE_URL`, `ALLOWED_CORS_ORIGINS`, `VERCEL_*`).
 * - Responde `204` a `OPTIONS` válido o `403` `CSRF_ORIGIN_MISMATCH` si el origen no está autorizado.
 *
 * Devuelve `true` si la respuesta ya fue enviada y el dispatcher debe abortar.
 */
export function handleApiCors(req: HttpLikeRequest, res: ServerResponse): boolean {
  res.setHeader('Vary', 'Origin');
  const originRaw = typeof req.headers.origin === 'string' ? req.headers.origin.trim() : '';
  const method = (req.method || 'GET').toUpperCase();

  if (!originRaw) {
    if (method === 'OPTIONS') {
      applySecurityHeaders(res, { isApi: true });
      res.statusCode = 204;
      res.setHeader('Allow', 'GET, POST, PUT, PATCH, DELETE, OPTIONS');
      res.end();
      return true;
    }
    return false;
  }

  let parsedOrigin: URL | null = null;
  try {
    parsedOrigin = new URL(originRaw);
  } catch {
    parsedOrigin = null;
  }

  if (
    !parsedOrigin ||
    (parsedOrigin.protocol !== 'http:' && parsedOrigin.protocol !== 'https:')
  ) {
    applySecurityHeaders(res, { isApi: true });
    res.statusCode = 403;
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.end(
      JSON.stringify({
        code: 'CSRF_INVALID_ORIGIN',
        error: 'Encabezado Origin inválido.',
      })
    );
    return true;
  }

  const allowedHosts = extractTrustedOriginHosts(req);
  if (!allowedHosts.has(parsedOrigin.host.toLowerCase())) {
    applySecurityHeaders(res, { isApi: true });
    res.statusCode = 403;
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.end(
      JSON.stringify({
        code: 'CSRF_ORIGIN_MISMATCH',
        error: 'Origen de solicitud no autorizado.',
      })
    );
    return true;
  }

  res.setHeader('Access-Control-Allow-Origin', parsedOrigin.origin);
  res.setHeader('Access-Control-Allow-Credentials', 'true');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, PATCH, DELETE, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, X-CSRF-Token, X-Requested-With');

  if (method === 'OPTIONS') {
    applySecurityHeaders(res, { isApi: true });
    res.statusCode = 204;
    res.end();
    return true;
  }

  return false;
}

const SECRET_ENV_KEYS = [
  'RIOT_API_KEY',
  'GEMINI_API_KEY',
  'DATABASE_URL',
  'POSTGRES_URL',
  'POSTGRES_PRISMA_URL',
  'GOOGLE_CLIENT_SECRET',
  'RIOT_RSO_CLIENT_SECRET',
  'RESEND_API_KEY',
];

export function redactSensitiveText(input: string): string {
  let out = input;
  for (const key of SECRET_ENV_KEYS) {
    const val = (process.env[key] || '').trim();
    if (val && val.length >= 4) {
      out = out.split(val).join('[REDACTED]');
    }
  }
  return out
    .replace(/RGAPI-[A-Za-z0-9-]+/g, '[REDACTED_RIOT_KEY]')
    .replace(/AIza[0-9A-Za-z_-]{15,}/g, '[REDACTED_API_KEY]')
    .replace(/postgres(?:ql)?:\/\/[^\s"'`]+/gi, '[REDACTED_DB_URL]')
    .replace(/Bearer\s+[A-Za-z0-9._-]+/gi, 'Bearer [REDACTED]')
    .replace(/([A-Za-z0-9._%+-]+)@([A-Za-z0-9.-]+\.[A-Za-z]{2,})/g, '[REDACTED_EMAIL]');
}
