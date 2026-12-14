/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * Cliente HTTP frontend para autenticación (`/api/auth/*`) y persistencia
 * por usuario en servidor (`/api/workspace/*`, `/api/user/state`).
 * Nunca almacena contraseñas ni tokens de sesión en localStorage.
 */

import type { AuthProviderKind, AuthUser, TeamPrepWorkspaceState } from '../teamPrep/types';
import type { Role, SavedComposition, TacticalDecisionRecord } from '../types';

export class AuthClientError extends Error {
  readonly status: number;
  readonly code: string;
  readonly details?: Record<string, unknown>;

  constructor(
    status: number,
    code: string,
    message: string,
    details?: Record<string, unknown>
  ) {
    super(message);
    this.name = 'AuthClientError';
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

export interface CloudWorkspaceBundle {
  workspace: TeamPrepWorkspaceState;
  tacticalHistory: TacticalDecisionRecord[];
  savedCompositions: SavedComposition[];
  autonomousOfflineMode: boolean;
  revision: number;
  updatedAt: string;
  hasMeaningfulCloudData: boolean;
}

let inMemoryCsrfToken: string | null = null;

function readCsrfCookie(): string | null {
  try {
    if (typeof document === 'undefined' || !document.cookie) return null;
    for (const part of document.cookie.split(';')) {
      const idx = part.indexOf('=');
      if (idx <= 0) continue;
      const key = part.slice(0, idx).trim();
      if (key === 'dm_csrf') {
        return decodeURIComponent(part.slice(idx + 1).trim());
      }
    }
  } catch {
    // noop
  }
  return null;
}

function getCsrfToken(): string | null {
  return readCsrfCookie() || inMemoryCsrfToken;
}

export function setInMemoryCsrfToken(token: string | null | undefined): void {
  inMemoryCsrfToken = token || null;
}

export async function requestJson<T>(
  url: string,
  init: RequestInit = {}
): Promise<T> {
  const method = (init.method || 'GET').toUpperCase();
  const headers: Record<string, string> = {
    ...(init.headers as Record<string, string> | undefined),
  };
  if (init.body && !headers['Content-Type']) {
    headers['Content-Type'] = 'application/json';
  }
  if (method !== 'GET' && method !== 'HEAD') {
    headers['X-Requested-With'] = 'XMLHttpRequest';
    const csrf = getCsrfToken();
    if (csrf) {
      headers['X-CSRF-Token'] = csrf;
    }
  }

  const res = await fetch(url, {
    ...init,
    credentials: 'include',
    headers,
  });

  let data: Record<string, unknown> | null = null;
  try {
    const parsed: unknown = await res.json();
    data = parsed && typeof parsed === 'object' ? (parsed as Record<string, unknown>) : null;
  } catch {
    data = null;
  }

  if (data && typeof data.csrfToken === 'string') {
    inMemoryCsrfToken = data.csrfToken;
  }

  if (!res.ok) {
    throw new AuthClientError(
      res.status,
      typeof data?.code === 'string' ? data.code : `HTTP_${res.status}`,
      typeof data?.error === 'string'
        ? data.error
        : `Error de comunicación con el servidor (HTTP ${res.status}).`,
      data || undefined
    );
  }

  return data as T;
}

export async function fetchCurrentSession(): Promise<{
  authenticated: boolean;
  user: AuthUser | null;
}> {
  return requestJson('/api/auth/me', { method: 'GET' });
}

function randomSecret(): string {
  const b = new Uint8Array(32); crypto.getRandomValues(b);
  return Array.from(b, (x) => x.toString(16).padStart(2, '0')).join('');
}
async function sha256Hex(v: string): Promise<string> {
  const d = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(v));
  return Array.from(new Uint8Array(d), (x) => x.toString(16).padStart(2, '0')).join('');
}

/**
 * Inicio de sesión con Google desde la app de escritorio (Electron): Google no permite webviews embebidos,
 * así que se abre el navegador del sistema y la app canjea la sesión con un secreto que sólo ella conoce.
 */
export async function loginWithGoogleDesktop(opts: { signal?: AbortSignal } = {}): Promise<AuthUser> {
  const secret = randomSecret();
  const challenge = await sha256Hex(secret);
  const data = await requestJson<{ authorizationUrl: string }>(
    `/api/auth/google/start?intent=login&popup=1&format=json&desktop=1&challenge=${challenge}`,
    { method: 'GET' }
  );
  if (!data?.authorizationUrl) throw new AuthClientError(502, 'OAUTH_URL_MISSING', 'No se pudo obtener la URL de autorización.');
  window.open(data.authorizationUrl, '_blank');
  const deadline = Date.now() + 5 * 60 * 1000;
  while (Date.now() < deadline) {
    if (opts.signal?.aborted) throw new AuthClientError(0, 'ABORTED', 'Cancelado.');
    await new Promise((r) => setTimeout(r, 2500));
    const r = await requestJson<{ pending?: boolean; authenticated?: boolean; user?: AuthUser }>(
      '/api/auth/desktop/claim', { method: 'POST', body: JSON.stringify({ secret }) }
    );
    if (r.authenticated && r.user) return r.user;
  }
  throw new AuthClientError(408, 'DESKTOP_LOGIN_TIMEOUT', 'Se agotó el tiempo esperando el inicio de sesión en el navegador.');
}

export interface IconChallenge { token: string; iconId: number; expiresAt: string; gameName: string; tagLine: string; region: string; currentIconId: number | null }
export interface ProfileClaimInfo { claimed: boolean; username: string | null; mine: boolean; verifiedAt: string | null }

/** Reclamar un perfil de Riot sin RSO: se pide poner un ícono concreto y se verifica con la API de Riot. */
export async function startIconChallenge(params: { gameName: string; tagLine: string; region: string }): Promise<IconChallenge> {
  return requestJson('/api/auth/riot/icon-challenge', { method: 'POST', body: JSON.stringify(params) });
}
export async function verifyIconChallenge(token: string): Promise<{ claimed: { puuid: string; gameName: string; tagLine: string; region: string } }> {
  return requestJson('/api/auth/riot/icon-verify', { method: 'POST', body: JSON.stringify({ token }) });
}
export async function releaseProfileClaim(puuid: string): Promise<{ released: true }> {
  return requestJson('/api/auth/riot/release', { method: 'POST', body: JSON.stringify({ puuid }) });
}
export async function fetchProfileClaim(puuid: string): Promise<ProfileClaimInfo> {
  return requestJson(`/api/auth/riot/claim?puuid=${encodeURIComponent(puuid)}`, { method: 'GET' });
}

export async function registerAccount(params: {
  username: string;
  email: string;
  password: string;
  displayName?: string;
}): Promise<{
  user: AuthUser;
  verificationEmailSent: boolean;
  emailDeliveryConfigured: boolean;
}> {
  return requestJson('/api/auth/register', {
    method: 'POST',
    body: JSON.stringify(params),
  });
}

export async function loginAccount(params: {
  identifier: string;
  password: string;
}): Promise<{ user: AuthUser }> {
  return requestJson('/api/auth/login', {
    method: 'POST',
    body: JSON.stringify(params),
  });
}

export async function logoutAccount(): Promise<void> {
  await requestJson('/api/auth/logout', { method: 'POST', body: '{}' });
  inMemoryCsrfToken = null;
}

export async function requestPasswordReset(email: string): Promise<{
  ok: true;
  delivered: boolean;
  emailDeliveryConfigured: boolean;
}> {
  return requestJson('/api/auth/forgot-password', {
    method: 'POST',
    body: JSON.stringify({ email }),
  });
}

export async function resetPasswordWithToken(params: {
  token: string;
  newPassword: string;
}): Promise<{ ok: true }> {
  return requestJson('/api/auth/reset-password', {
    method: 'POST',
    body: JSON.stringify(params),
  });
}

export async function verifyEmailWithToken(token: string): Promise<{ verified: boolean }> {
  return requestJson('/api/auth/verify-email', {
    method: 'POST',
    body: JSON.stringify({ token }),
  });
}

export async function resendVerificationEmail(): Promise<{
  delivered: boolean;
  emailDeliveryConfigured: boolean;
}> {
  return requestJson('/api/auth/resend-verification', {
    method: 'POST',
    body: '{}',
  });
}

export async function updateUserProfile(patch: {
  username?: string;
  displayName?: string;
  email?: string;
  preferredRole?: Role | null;
  settings?: AuthUser['settings'];
}): Promise<{ user: AuthUser; verificationEmailSent: boolean }> {
  return requestJson('/api/auth/profile', {
    method: 'PATCH',
    body: JSON.stringify(patch),
  });
}

export async function changeUserPassword(params: {
  currentPassword?: string;
  newPassword: string;
}): Promise<{ user: AuthUser }> {
  return requestJson('/api/auth/password', {
    method: 'POST',
    body: JSON.stringify(params),
  });
}

export async function unlinkIdentityProvider(params: {
  provider: AuthProviderKind;
  providerSubject?: string;
}): Promise<{ user: AuthUser }> {
  return requestJson('/api/auth/providers/unlink', {
    method: 'POST',
    body: JSON.stringify(params),
  });
}

export async function deleteUserAccount(params: {
  currentPassword?: string;
  confirmationText?: string;
}): Promise<{ deleted: true }> {
  const res = await requestJson<{ deleted: true }>('/api/auth/account', {
    method: 'DELETE',
    body: JSON.stringify(params),
  });
  inMemoryCsrfToken = null;
  return res;
}

export async function fetchCloudWorkspace(): Promise<CloudWorkspaceBundle> {
  return requestJson('/api/workspace', { method: 'GET' });
}

export async function saveCloudWorkspace(params: {
  workspace: TeamPrepWorkspaceState;
  expectedRevision?: number;
}): Promise<CloudWorkspaceBundle> {
  return requestJson('/api/workspace', {
    method: 'PUT',
    body: JSON.stringify(params),
  });
}

export async function saveCloudUserAuxState(params: {
  tacticalHistory?: TacticalDecisionRecord[];
  savedCompositions?: SavedComposition[];
  autonomousOfflineMode?: boolean;
  expectedRevision?: number;
}): Promise<CloudWorkspaceBundle> {
  return requestJson('/api/user/state', {
    method: 'PUT',
    body: JSON.stringify(params),
  });
}

export interface OAuthPopupCompletion {
  type: 'DM_OAUTH_COMPLETE';
  provider: 'google' | 'riot_rso';
  ok: boolean;
  error?: string;
  puuid?: string;
}

/**
 * Inicia un flujo OAuth / RSO compatible con iframes:
 *  1) Solicita la URL directa del proveedor al backend (`popup=1`).
 *  2) Abre la URL del proveedor externo en ventana emergente.
 *  3) Espera el postMessage del callback mismo origen y resuelve.
 */
export async function launchOAuthPopup(
  startEndpoint: string,
  provider: 'google' | 'riot_rso'
): Promise<OAuthPopupCompletion> {
  const sep = startEndpoint.includes('?') ? '&' : '?';
  const data = await requestJson<{ authorizationUrl: string }>(
    `${startEndpoint}${sep}popup=1&format=json`,
    { method: 'GET' }
  );

  if (!data?.authorizationUrl) {
    throw new AuthClientError(502, 'OAUTH_URL_MISSING', 'No se pudo obtener la URL de autorización.');
  }

  // Abrir directamente la URL del proveedor externo (requerido en entornos iframe)
  const popup = window.open(
    data.authorizationUrl,
    `dm_oauth_${provider}`,
    'width=540,height=680,menubar=no,toolbar=no,location=yes,status=no'
  );

  if (!popup) {
    throw new AuthClientError(
      400,
      'POPUP_BLOCKED',
      'El navegador bloqueó la ventana emergente. Permití ventanas emergentes para continuar con la autenticación.'
    );
  }

  return new Promise<OAuthPopupCompletion>((resolve, reject) => {
    let settled = false;
    const cleanup = () => {
      window.removeEventListener('message', onMessage);
      window.clearInterval(pollTimer);
    };

    const onMessage = (event: MessageEvent) => {
      if (event.origin !== window.location.origin) return;
      const msg = event.data as OAuthPopupCompletion | undefined;
      if (!msg || msg.type !== 'DM_OAUTH_COMPLETE' || msg.provider !== provider) return;
      settled = true;
      cleanup();
      if (!msg.ok) {
        reject(new AuthClientError(400, 'OAUTH_FAILED', msg.error || 'No se pudo completar la autenticación.'));
        return;
      }
      resolve(msg);
    };

    const pollTimer = window.setInterval(() => {
      if (popup.closed && !settled) {
        settled = true;
        cleanup();
        reject(new AuthClientError(400, 'OAUTH_CANCELLED', 'Se cerró la ventana de autenticación antes de completarla.'));
      }
    }, 350);

    window.addEventListener('message', onMessage);
  });
}

export async function migrateLocalWorkspaceToCloud(params: {
  strategy: 'MERGE' | 'KEEP_CLOUD' | 'REPLACE_CLOUD';
  workspace?: TeamPrepWorkspaceState;
  tacticalHistory?: TacticalDecisionRecord[];
  savedCompositions?: SavedComposition[];
  autonomousOfflineMode?: boolean;
}): Promise<CloudWorkspaceBundle> {
  return requestJson('/api/workspace/migrate', {
    method: 'POST',
    body: JSON.stringify(params),
  });
}

export function workspaceHasLocalData(
  ws: TeamPrepWorkspaceState,
  tacticalHistory: TacticalDecisionRecord[],
  savedCompositions: SavedComposition[]
): boolean {
  if (tacticalHistory.length > 0 || savedCompositions.length > 0) return true;
  if (ws.matches.length > 0 || ws.series.length > 0 || ws.calendar.length > 0) return true;
  if (ws.teams.length > 1) return true;
  return ws.teams.some(
    (t) =>
      t.name !== 'Equipo Principal' ||
      t.notes.trim().length > 0 ||
      t.roster.some(
        (p) => p.displayName.trim() !== '' || p.riotAccount !== null || p.pool.length > 0
      )
  );
}
