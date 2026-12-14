/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * Dispatcher HTTP sin dependencias de Express para `/api/auth/*`.
 * Reutilizable en `server.ts` y `api/auth.ts` (Vercel Serverless).
 */

import { getSharedRiotService } from '../riotHttp';
import type { ServerResponse } from 'node:http';
import { getSharedDatabase, SqlDatabase } from '../db/client';
import { applySecurityHeaders, handleApiCors, redactSensitiveText } from '../httpSecurity';
import {
  createSlidingWindowRateLimiter,
  getClientIp,
  HttpLikeRequest,
  readJsonBody,
  sendJson,
} from '../riotHttp';
import { RiotApiError } from '../riotService';
import { RIOT_REGIONS } from '../teamPrepHelpers';
import type { RiotRegion } from '../../src/teamPrep/types';
import {
  clearSessionCookies,
  parseCookies,
  resolveRequestBaseUrl,
  SESSION_COOKIE_NAME,
  setSessionCookies,
  verifyCsrfAndOrigin,
} from './cookies';
import { AuthError, AuthServiceInstance, createAuthService } from './service';

const MAX_AUTH_BODY_BYTES = 64 * 1024;

const authStrictLimiter = createSlidingWindowRateLimiter({
  windowMs: 5 * 60 * 1000,
  max: 25,
});

const authGeneralLimiter = createSlidingWindowRateLimiter({
  windowMs: 60 * 1000,
  max: 60,
});

let cachedServiceDb: SqlDatabase | null = null;
let cachedAuthService: AuthServiceInstance | null = null;

export async function getSharedAuthService(): Promise<AuthServiceInstance | null> {
  const db = await getSharedDatabase();
  if (!db) return null;
  if (cachedAuthService && cachedServiceDb === db) return cachedAuthService;
  cachedServiceDb = db;
  cachedAuthService = createAuthService(db);
  return cachedAuthService;
}

export function resetAuthRateLimitersForTests(): void {
  authStrictLimiter.reset();
  authGeneralLimiter.reset();
}

export function sendAuthError(res: ServerResponse, err: unknown): void {
  if (err instanceof AuthError) {
    sendJson(res, err.status, { code: err.code, error: err.message });
    return;
  }
  if (err instanceof RiotApiError && (err.status === 400 || err.status === 413)) {
    sendJson(res, err.status, { code: err.code, error: err.message });
    return;
  }
  const anyErr = err as { status?: number; code?: string; message?: string };
  if (anyErr && typeof anyErr.status === 'number' && typeof anyErr.code === 'string' && anyErr.status >= 400 && anyErr.status < 500) {
    sendJson(res, anyErr.status, { code: anyErr.code, error: anyErr.message || 'Error de solicitud.' });
    return;
  }
  console.error('Unexpected auth route error:', redactSensitiveText(err instanceof Error ? err.message : 'unknown'));
  sendJson(res, 500, {
    code: 'AUTH_INTERNAL_ERROR',
    error: 'Error interno del servidor de autenticación.',
  });
}

function redirectResponse(res: ServerResponse, location: string): void {
  res.statusCode = 302;
  applySecurityHeaders(res, { isApi: true });
  res.setHeader('Location', location);
  res.end();
}

function sendOAuthPopupHtml(
  res: ServerResponse,
  payload: {
    type: 'DM_OAUTH_COMPLETE';
    provider: 'google' | 'riot_rso';
    ok: boolean;
    error?: string;
    puuid?: string;
  },
  okText?: string
): void {
  const jsonSafe = JSON.stringify(payload).replace(/</g, '\\u003c');
  const statusText = payload.ok
    ? okText ?? 'Autenticación completada. Podés cerrar esta ventana.'
    : 'No se pudo completar la autenticación. Podés cerrar esta ventana y revisar el mensaje en Draftmaster.';
  res.statusCode = payload.ok ? 200 : 400;
  applySecurityHeaders(res, { isHtml: true, isApi: true });
  res.setHeader('Content-Type', 'text/html; charset=utf-8');
  res.end(`<!doctype html><html lang="es"><head><meta charset="utf-8"><title>Draftmaster Auth</title></head><body style="background:#07111d;color:#f0e6d2;font-family:sans-serif;display:flex;align-items:center;justify-content:center;min-height:100vh;margin:0;padding:24px;text-align:center"><div><p>${statusText}</p><script>(function(){var p=${jsonSafe};try{if(window.opener){window.opener.postMessage(p,window.location.origin);window.close();return;}}catch(e){}${okText ? '' : "window.location.replace('/');"}})();</script></div></body></html>`);
}

function decodeAuthSegment(raw: string): string {
  try {
    return decodeURIComponent(raw);
  } catch {
    throw new AuthError(400, 'AUTH_INVALID_PATH', 'Parámetro de ruta mal codificado.');
  }
}

function resolveAuthSubpath(req: HttpLikeRequest): {
  segments: string[];
  searchParams: URLSearchParams;
} {
  const url = new URL(req.originalUrl || req.url || '/', 'http://localhost');
  const queryPathRaw = req.query?.__authPath;
  let subPath = '';
  if (typeof queryPathRaw === 'string' && queryPathRaw.trim()) {
    subPath = queryPathRaw.trim();
  } else if (Array.isArray(queryPathRaw) && queryPathRaw.length > 0) {
    subPath = queryPathRaw.join('/');
  } else {
    subPath = url.pathname.replace(/^\/api\/auth\/?/, '');
  }
  const segments = subPath
    .split('/')
    .filter(Boolean)
    .map(decodeAuthSegment);
  return { segments, searchParams: url.searchParams };
}

export async function resolveAuthenticatedSession(
  req: HttpLikeRequest,
  authService?: AuthServiceInstance | null
) {
  const service = authService ?? (await getSharedAuthService());
  if (!service) return null;
  const cookies = parseCookies(req);
  const token = cookies[SESSION_COOKIE_NAME];
  return service.getSessionContext(token);
}

export async function dispatchAuthRequest(
  req: HttpLikeRequest,
  res: ServerResponse,
  injectedAuthService?: AuthServiceInstance | null
): Promise<void> {
  if (handleApiCors(req, res)) return;
  const method = (req.method || 'GET').toUpperCase();
  const ip = getClientIp(req);

  try {
    const authService =
      injectedAuthService !== undefined ? injectedAuthService : await getSharedAuthService();
    if (!authService) {
      sendJson(res, 503, {
        code: 'DATABASE_NOT_CONFIGURED',
        error:
          'Las cuentas y el almacenamiento en la nube requieren configurar DATABASE_URL (PostgreSQL) en este entorno.',
      });
      return;
    }

    const { segments, searchParams } = resolveAuthSubpath(req);
    const routeKey = segments.join('/');
    const baseUrl = resolveRequestBaseUrl(req);
    const userAgent = typeof req.headers['user-agent'] === 'string' ? req.headers['user-agent'] : '';

    // Rate limiting estricto en endpoints sensibles de credenciales y verificación
    const isSensitive =
      routeKey === 'login' ||
      routeKey === 'register' ||
      routeKey === 'forgot-password' ||
      routeKey === 'reset-password' ||
      routeKey === 'verify-email' ||
      routeKey === 'resend-verification' ||
      routeKey === 'password' ||
      routeKey === 'account' ||
      routeKey === 'riot/icon-challenge' ||
      routeKey === 'riot/icon-verify';

    const limiter = isSensitive ? authStrictLimiter : authGeneralLimiter;
    const verdict = limiter.check(ip);
    res.setHeader('RateLimit-Limit', String(verdict.limit));
    res.setHeader('RateLimit-Remaining', String(verdict.remaining));
    if (!verdict.allowed) {
      res.setHeader('Retry-After', String(verdict.resetSec));
      sendJson(res, 429, {
        code: 'AUTH_RATE_LIMITED',
        error: 'Demasiados intentos de autenticación. Esperá unos minutos antes de reintentar.',
        retryAfterSec: verdict.resetSec,
      });
      return;
    }

    // GET /api/auth/me
    if (routeKey === 'me') {
      if (method !== 'GET') {
        res.setHeader('Allow', 'GET');
        sendJson(res, 405, { code: 'METHOD_NOT_ALLOWED', error: 'Usá GET.' });
        return;
      }
      const ctx = await resolveAuthenticatedSession(req, authService);
      if (!ctx) {
        sendJson(res, 200, { authenticated: false, user: null });
        return;
      }
      sendJson(res, 200, {
        authenticated: true,
        user: ctx.user,
        csrfToken: ctx.csrfSecret,
      });
      return;
    }

    // POST /api/auth/register
    if (routeKey === 'register') {
      if (method !== 'POST') {
        res.setHeader('Allow', 'POST');
        sendJson(res, 405, { code: 'METHOD_NOT_ALLOWED', error: 'Usá POST.' });
        return;
      }
      const csrf = verifyCsrfAndOrigin(req);
      if (!csrf.ok) {
        sendJson(res, 403, { code: csrf.code, error: csrf.error });
        return;
      }
      const body = await readJsonBody(req, MAX_AUTH_BODY_BYTES);
      const created = await authService.register({
        username: body.username,
        email: body.email,
        password: body.password,
        displayName: body.displayName,
        ip,
        userAgent,
        baseUrl,
      });
      setSessionCookies(req, res, created.sessionToken, created.csrfSecret);
      sendJson(res, 201, {
        authenticated: true,
        user: created.user,
        csrfToken: created.csrfSecret,
        verificationEmailSent: created.verificationEmailSent,
        emailDeliveryConfigured: created.emailDeliveryConfigured,
      });
      return;
    }

    // POST /api/auth/login
    if (routeKey === 'login') {
      if (method !== 'POST') {
        res.setHeader('Allow', 'POST');
        sendJson(res, 405, { code: 'METHOD_NOT_ALLOWED', error: 'Usá POST.' });
        return;
      }
      const csrf = verifyCsrfAndOrigin(req);
      if (!csrf.ok) {
        sendJson(res, 403, { code: csrf.code, error: csrf.error });
        return;
      }
      const body = await readJsonBody(req, MAX_AUTH_BODY_BYTES);
      const logged = await authService.login({
        identifier: body.identifier,
        password: body.password,
        ip,
        userAgent,
      });
      setSessionCookies(req, res, logged.sessionToken, logged.csrfSecret);
      sendJson(res, 200, {
        authenticated: true,
        user: logged.user,
        csrfToken: logged.csrfSecret,
      });
      return;
    }

    // POST /api/auth/logout
    if (routeKey === 'logout') {
      if (method !== 'POST') {
        res.setHeader('Allow', 'POST');
        sendJson(res, 405, { code: 'METHOD_NOT_ALLOWED', error: 'Usá POST.' });
        return;
      }
      const ctx = await resolveAuthenticatedSession(req, authService);
      if (ctx) {
        const csrf = verifyCsrfAndOrigin(req, ctx.csrfSecret);
        if (!csrf.ok) {
          sendJson(res, 403, { code: csrf.code, error: csrf.error });
          return;
        }
        const cookies = parseCookies(req);
        await authService.logout(cookies[SESSION_COOKIE_NAME]);
      }
      clearSessionCookies(req, res);
      sendJson(res, 200, { authenticated: false });
      return;
    }

    // POST /api/auth/forgot-password
    if (routeKey === 'forgot-password') {
      if (method !== 'POST') {
        res.setHeader('Allow', 'POST');
        sendJson(res, 405, { code: 'METHOD_NOT_ALLOWED', error: 'Usá POST.' });
        return;
      }
      const csrf = verifyCsrfAndOrigin(req);
      if (!csrf.ok) {
        sendJson(res, 403, { code: csrf.code, error: csrf.error });
        return;
      }
      const body = await readJsonBody(req, MAX_AUTH_BODY_BYTES);
      const out = await authService.requestPasswordReset(body.email, baseUrl);
      sendJson(res, 200, out);
      return;
    }

    // POST /api/auth/reset-password
    if (routeKey === 'reset-password') {
      if (method !== 'POST') {
        res.setHeader('Allow', 'POST');
        sendJson(res, 405, { code: 'METHOD_NOT_ALLOWED', error: 'Usá POST.' });
        return;
      }
      const csrf = verifyCsrfAndOrigin(req);
      if (!csrf.ok) {
        sendJson(res, 403, { code: csrf.code, error: csrf.error });
        return;
      }
      const body = await readJsonBody(req, MAX_AUTH_BODY_BYTES);
      await authService.resetPassword({ token: body.token, newPassword: body.newPassword });
      clearSessionCookies(req, res);
      sendJson(res, 200, { ok: true });
      return;
    }

    // POST /api/auth/verify-email
    if (routeKey === 'verify-email') {
      if (method !== 'POST') {
        res.setHeader('Allow', 'POST');
        sendJson(res, 405, { code: 'METHOD_NOT_ALLOWED', error: 'Usá POST.' });
        return;
      }
      const csrf = verifyCsrfAndOrigin(req);
      if (!csrf.ok) {
        sendJson(res, 403, { code: csrf.code, error: csrf.error });
        return;
      }
      const body = await readJsonBody(req, MAX_AUTH_BODY_BYTES);
      const out = await authService.verifyEmailToken(body.token);
      sendJson(res, 200, out);
      return;
    }

    // POST /api/auth/resend-verification
    if (routeKey === 'resend-verification') {
      if (method !== 'POST') {
        res.setHeader('Allow', 'POST');
        sendJson(res, 405, { code: 'METHOD_NOT_ALLOWED', error: 'Usá POST.' });
        return;
      }
      const ctx = await resolveAuthenticatedSession(req, authService);
      if (!ctx) {
        sendJson(res, 401, { code: 'AUTH_REQUIRED', error: 'Iniciá sesión para continuar.' });
        return;
      }
      const csrf = verifyCsrfAndOrigin(req, ctx.csrfSecret);
      if (!csrf.ok) {
        sendJson(res, 403, { code: csrf.code, error: csrf.error });
        return;
      }
      const out = await authService.resendEmailVerification(ctx.user.id, baseUrl);
      sendJson(res, 200, out);
      return;
    }

    // PATCH /api/auth/profile
    if (routeKey === 'profile') {
      if (method !== 'PATCH' && method !== 'PUT') {
        res.setHeader('Allow', 'PATCH, PUT');
        sendJson(res, 405, { code: 'METHOD_NOT_ALLOWED', error: 'Usá PATCH.' });
        return;
      }
      const ctx = await resolveAuthenticatedSession(req, authService);
      if (!ctx) {
        sendJson(res, 401, { code: 'AUTH_REQUIRED', error: 'Iniciá sesión para editar tu perfil.' });
        return;
      }
      const csrf = verifyCsrfAndOrigin(req, ctx.csrfSecret);
      if (!csrf.ok) {
        sendJson(res, 403, { code: csrf.code, error: csrf.error });
        return;
      }
      const body = await readJsonBody(req, MAX_AUTH_BODY_BYTES);
      const out = await authService.updateProfile(
        ctx.user.id,
        {
          username: body.username,
          displayName: body.displayName,
          email: body.email,
          preferredRole: body.preferredRole,
          settings: body.settings,
        },
        baseUrl
      );
      sendJson(res, 200, out);
      return;
    }

    // POST /api/auth/password
    if (routeKey === 'password') {
      if (method !== 'POST') {
        res.setHeader('Allow', 'POST');
        sendJson(res, 405, { code: 'METHOD_NOT_ALLOWED', error: 'Usá POST.' });
        return;
      }
      const ctx = await resolveAuthenticatedSession(req, authService);
      if (!ctx) {
        sendJson(res, 401, { code: 'AUTH_REQUIRED', error: 'Iniciá sesión para cambiar tu contraseña.' });
        return;
      }
      const csrf = verifyCsrfAndOrigin(req, ctx.csrfSecret);
      if (!csrf.ok) {
        sendJson(res, 403, { code: csrf.code, error: csrf.error });
        return;
      }
      const body = await readJsonBody(req, MAX_AUTH_BODY_BYTES);
      const user = await authService.changeOrSetPassword(ctx.user.id, {
        currentPassword: body.currentPassword,
        newPassword: body.newPassword,
        currentSessionId: ctx.sessionId,
      });
      sendJson(res, 200, { user });
      return;
    }

    // POST /api/auth/providers/unlink
    if (routeKey === 'providers/unlink') {
      if (method !== 'POST') {
        res.setHeader('Allow', 'POST');
        sendJson(res, 405, { code: 'METHOD_NOT_ALLOWED', error: 'Usá POST.' });
        return;
      }
      const ctx = await resolveAuthenticatedSession(req, authService);
      if (!ctx) {
        sendJson(res, 401, { code: 'AUTH_REQUIRED', error: 'Iniciá sesión primero.' });
        return;
      }
      const csrf = verifyCsrfAndOrigin(req, ctx.csrfSecret);
      if (!csrf.ok) {
        sendJson(res, 403, { code: csrf.code, error: csrf.error });
        return;
      }
      const body = await readJsonBody(req, MAX_AUTH_BODY_BYTES);
      const user = await authService.unlinkProvider(
        ctx.user.id,
        body.provider,
        typeof body.providerSubject === 'string' ? body.providerSubject : undefined
      );
      sendJson(res, 200, { user });
      return;
    }

    // DELETE /api/auth/account
    if (routeKey === 'account') {
      if (method !== 'DELETE' && method !== 'POST') {
        res.setHeader('Allow', 'DELETE');
        sendJson(res, 405, { code: 'METHOD_NOT_ALLOWED', error: 'Usá DELETE.' });
        return;
      }
      const ctx = await resolveAuthenticatedSession(req, authService);
      if (!ctx) {
        sendJson(res, 401, { code: 'AUTH_REQUIRED', error: 'Iniciá sesión primero.' });
        return;
      }
      const csrf = verifyCsrfAndOrigin(req, ctx.csrfSecret);
      if (!csrf.ok) {
        sendJson(res, 403, { code: csrf.code, error: csrf.error });
        return;
      }
      const body = await readJsonBody(req, MAX_AUTH_BODY_BYTES);
      await authService.deleteAccount(ctx.user.id, {
        currentPassword: body.currentPassword,
        confirmationText: body.confirmationText,
      });
      clearSessionCookies(req, res);
      sendJson(res, 200, { deleted: true });
      return;
    }

    // GET /api/auth/google/start
    if (routeKey === 'google/start') {
      if (method !== 'GET') {
        res.setHeader('Allow', 'GET');
        sendJson(res, 405, { code: 'METHOD_NOT_ALLOWED', error: 'Usá GET.' });
        return;
      }
      const intentRaw = searchParams.get('intent');
      const intent = intentRaw === 'link' ? 'link' : 'login';
      const returnTo = searchParams.get('returnTo') || '/';
      const wantsPopup = searchParams.get('popup') === '1' || searchParams.get('format') === 'json';
      const ctx = intent === 'link' ? await resolveAuthenticatedSession(req, authService) : null;
      const { authorizationUrl } = await authService.startGoogleOAuth({
        intent,
        userId: ctx?.user.id ?? null,
        baseUrl,
        returnTo,
        popup: wantsPopup,
        desktopChallenge: searchParams.get('desktop') === '1' ? searchParams.get('challenge') || undefined : undefined,
      });
      if (wantsPopup) {
        sendJson(res, 200, { authorizationUrl });
        return;
      }
      redirectResponse(res, authorizationUrl);
      return;
    }

    // GET /api/auth/google/callback
    if (routeKey === 'google/callback') {
      if (method !== 'GET') {
        res.setHeader('Allow', 'GET');
        sendJson(res, 405, { code: 'METHOD_NOT_ALLOWED', error: 'Usá GET.' });
        return;
      }
      const oauthError = searchParams.get('error');
      const code = searchParams.get('code') || '';
      const state = searchParams.get('state') || '';
      if (code.length > 2048 || state.length > 512) {
        redirectResponse(res, '/?authError=invalid_oauth_params');
        return;
      }
      const isPopup = await authService.peekOAuthPopupMode(state, 'google');
      if (oauthError) {
        if (isPopup) {
          sendOAuthPopupHtml(res, {
            type: 'DM_OAUTH_COMPLETE',
            provider: 'google',
            ok: false,
            error: oauthError,
          });
          return;
        }
        redirectResponse(res, `/?authError=${encodeURIComponent(oauthError)}`);
        return;
      }
      if (!code || !state) {
        if (isPopup) {
          sendOAuthPopupHtml(res, {
            type: 'DM_OAUTH_COMPLETE',
            provider: 'google',
            ok: false,
            error: 'missing_oauth_params',
          });
          return;
        }
        redirectResponse(res, '/?authError=missing_oauth_params');
        return;
      }
      try {
        const done = await authService.completeGoogleOAuth({
          code,
          state,
          baseUrl,
          ip,
          userAgent,
        });
        if (done.desktop) {
          sendOAuthPopupHtml(res, { type: 'DM_OAUTH_COMPLETE', provider: 'google', ok: true }, 'Listo. Volvé a la app Draftmaster: ya vas a estar con la sesión iniciada. Podés cerrar esta pestaña.');
          return;
        }
        setSessionCookies(req, res, done.sessionToken, done.csrfSecret);
        if (done.popup) {
          sendOAuthPopupHtml(res, {
            type: 'DM_OAUTH_COMPLETE',
            provider: 'google',
            ok: true,
          });
          return;
        }
        redirectResponse(res, done.returnTo || '/');
        return;
      } catch (cbErr) {
        if (isPopup) {
          sendOAuthPopupHtml(res, {
            type: 'DM_OAUTH_COMPLETE',
            provider: 'google',
            ok: false,
            error: cbErr instanceof Error ? cbErr.message : 'Google OAuth error',
          });
          return;
        }
        throw cbErr;
      }
    }

    // POST /api/auth/desktop/claim  { secret }  — la app de escritorio canjea el inicio de sesión hecho en el navegador
    if (routeKey === 'desktop/claim') {
      if (method !== 'POST') { res.setHeader('Allow', 'POST'); sendJson(res, 405, { code: 'METHOD_NOT_ALLOWED', error: 'Usá POST.' }); return; }
      const csrf = verifyCsrfAndOrigin(req);
      if (!csrf.ok) { sendJson(res, 403, { code: csrf.code, error: csrf.error }); return; }
      const body = await readJsonBody(req, MAX_AUTH_BODY_BYTES);
      const claimed = await authService.claimDesktopLogin(body.secret);
      if (!claimed) { sendJson(res, 200, { pending: true }); return; }
      setSessionCookies(req, res, claimed.sessionToken, claimed.csrfSecret);
      sendJson(res, 200, { authenticated: true, user: claimed.user, csrfToken: claimed.csrfSecret });
      return;
    }

    // GET /api/auth/riot/claim?puuid=...  (público: ¿este perfil ya tiene dueño verificado?)
    if (routeKey === 'riot/claim') {
      if (method !== 'GET') { res.setHeader('Allow', 'GET'); sendJson(res, 405, { code: 'METHOD_NOT_ALLOWED', error: 'Usá GET.' }); return; }
      const puuid = searchParams.get('puuid') || '';
      if (!/^[A-Za-z0-9_-]{20,100}$/.test(puuid)) { sendJson(res, 400, { code: 'INVALID_PUUID', error: 'puuid inválido.' }); return; }
      const claim = await authService.getProfileClaim(puuid);
      const ctx = await resolveAuthenticatedSession(req, authService);
      sendJson(res, 200, { claimed: !!claim, username: claim && ctx && claim.ownerUserId === ctx.user.id ? claim.username : null, mine: !!(claim && ctx && claim.ownerUserId === ctx.user.id), verifiedAt: claim?.verifiedAt ?? null });
      return;
    }

    // POST /api/auth/riot/icon-challenge  { gameName, tagLine, region }
    if (routeKey === 'riot/icon-challenge' || routeKey === 'riot/icon-verify' || routeKey === 'riot/release') {
      if (method !== 'POST') { res.setHeader('Allow', 'POST'); sendJson(res, 405, { code: 'METHOD_NOT_ALLOWED', error: 'Usá POST.' }); return; }
      const ctx = await resolveAuthenticatedSession(req, authService);
      if (!ctx) { sendJson(res, 401, { code: 'AUTH_REQUIRED', error: 'Iniciá sesión para reclamar un perfil.' }); return; }
      const csrf = verifyCsrfAndOrigin(req, ctx.csrfSecret);
      if (!csrf.ok) { sendJson(res, 403, { code: csrf.code, error: csrf.error }); return; }
      const body = await readJsonBody(req, MAX_AUTH_BODY_BYTES);
      const riot = getSharedRiotService();
      if (routeKey === 'riot/icon-challenge') {
        const acct = await riot.resolveAccount({ gameName: body.gameName, tagLine: body.tagLine, region: body.region, forceRefresh: true });
        const ch = authService.createIconChallenge(ctx.user.id, acct);
        sendJson(res, 200, { ...ch, gameName: acct.gameName, tagLine: acct.tagLine, region: acct.region, currentIconId: acct.profileIconId });
        return;
      }
      if (routeKey === 'riot/icon-verify') {
        const info = authService.inspectIconChallenge(ctx.user.id, String(body.token || ''));
        const acct = await riot.resolveAccount({ puuid: info.puuid, region: info.region, forceRefresh: true });
        const claimed = await authService.completeIconChallenge(ctx.user.id, String(body.token || ''), acct.profileIconId);
        sendJson(res, 200, { claimed });
        return;
      }
      await authService.releaseClaimedAccount(ctx.user.id, String(body.puuid || ''));
      sendJson(res, 200, { released: true });
      return;
    }

    // GET /api/auth/riot/start
    if (routeKey === 'riot/start') {
      if (method !== 'GET') {
        res.setHeader('Allow', 'GET');
        sendJson(res, 405, { code: 'METHOD_NOT_ALLOWED', error: 'Usá GET.' });
        return;
      }
      const ctx = await resolveAuthenticatedSession(req, authService);
      if (!ctx) {
        sendJson(res, 401, {
          code: 'AUTH_REQUIRED',
          error: 'Iniciá sesión en Draftmaster antes de verificar tu cuenta con Riot Sign On (RSO).',
        });
        return;
      }
      const regionParam = searchParams.get('region') || 'LA1';
      const region = (
        RIOT_REGIONS.includes(regionParam as RiotRegion) ? regionParam : 'LA1'
      ) as RiotRegion;
      const returnTo = searchParams.get('returnTo') || '/';
      const wantsPopup = searchParams.get('popup') === '1' || searchParams.get('format') === 'json';
      const { authorizationUrl } = await authService.startRiotRso({
        userId: ctx.user.id,
        baseUrl,
        region,
        returnTo,
        popup: wantsPopup,
      });
      if (wantsPopup) {
        sendJson(res, 200, { authorizationUrl });
        return;
      }
      redirectResponse(res, authorizationUrl);
      return;
    }

    // GET /api/auth/riot/callback
    if (routeKey === 'riot/callback') {
      if (method !== 'GET') {
        res.setHeader('Allow', 'GET');
        sendJson(res, 405, { code: 'METHOD_NOT_ALLOWED', error: 'Usá GET.' });
        return;
      }
      const rsoError = searchParams.get('error');
      const code = searchParams.get('code') || '';
      const state = searchParams.get('state') || '';
      if (code.length > 2048 || state.length > 512) {
        redirectResponse(res, '/?rsoError=invalid_rso_params');
        return;
      }
      const isPopup = await authService.peekOAuthPopupMode(state, 'riot_rso');
      if (rsoError) {
        if (isPopup) {
          sendOAuthPopupHtml(res, {
            type: 'DM_OAUTH_COMPLETE',
            provider: 'riot_rso',
            ok: false,
            error: rsoError,
          });
          return;
        }
        redirectResponse(res, `/?rsoError=${encodeURIComponent(rsoError)}`);
        return;
      }
      if (!code || !state) {
        if (isPopup) {
          sendOAuthPopupHtml(res, {
            type: 'DM_OAUTH_COMPLETE',
            provider: 'riot_rso',
            ok: false,
            error: 'missing_rso_params',
          });
          return;
        }
        redirectResponse(res, '/?rsoError=missing_rso_params');
        return;
      }
      try {
        const done = await authService.completeRiotRso({ code, state, baseUrl });
        if (done.popup) {
          sendOAuthPopupHtml(res, {
            type: 'DM_OAUTH_COMPLETE',
            provider: 'riot_rso',
            ok: true,
            puuid: done.claimed.puuid,
          });
          return;
        }
        const sep = done.returnTo.includes('?') ? '&' : '?';
        redirectResponse(
          res,
          `${done.returnTo}${sep}rsoClaimed=${encodeURIComponent(done.claimed.puuid)}`
        );
        return;
      } catch (cbErr) {
        if (isPopup) {
          sendOAuthPopupHtml(res, {
            type: 'DM_OAUTH_COMPLETE',
            provider: 'riot_rso',
            ok: false,
            error: cbErr instanceof Error ? cbErr.message : 'Riot RSO error',
          });
          return;
        }
        throw cbErr;
      }
    }

    sendJson(res, 404, { code: 'AUTH_ROUTE_NOT_FOUND', error: 'Ruta de autenticación no encontrada.' });
  } catch (err) {
    sendAuthError(res, err);
  }
}
