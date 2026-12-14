/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * Servicio completo de cuentas, sesiones, perfil, recuperación de contraseña,
 * Google OAuth/OIDC y Riot Sign On (RSO).
 */

import { createHmac } from 'node:crypto';
import { createRemoteJWKSet, jwtVerify } from 'jose';
import type { SqlDatabase, SqlExecutor } from '../db/client';
import { RIOT_REGIONS } from '../teamPrepHelpers';
import type {
  AuthProviderKind,
  AuthProviderLink,
  AuthUser,
  ClaimedRiotAccount,
  RiotRegion,
} from '../../src/teamPrep/types';
import type { Role } from '../../src/types';
import { SESSION_TTL_SEC } from './cookies';
import {
  createEntityId,
  generateOpaqueToken,
  generatePkcePair,
  hashClientIp,
  hashPassword,
  runDummyPasswordCheck,
  sha256Hex,
  timingSafeEqualString,
  verifyPassword,
} from './crypto';
import {
  isEmailDeliveryConfigured,
  sendPasswordResetEmail,
  sendVerificationEmail,
} from './email';

const USERNAME_REGEX = /^[a-zA-Z0-9_.-]{3,24}$/;
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const VALID_ROLES: Role[] = ['TOP', 'JUNGLE', 'MID', 'ADC', 'SUPPORT'];

const GOOGLE_JWKS = createRemoteJWKSet(
  new URL('https://www.googleapis.com/oauth2/v3/certs')
);

export class AuthError extends Error {
  readonly status: number;
  readonly code: string;

  constructor(status: number, code: string, message: string) {
    super(message);
    this.name = 'AuthError';
    this.status = status;
    this.code = code;
  }
}

export interface AuthTokenDebugHooks {
  onEmailVerificationToken?: (info: { userId: string; email: string; token: string }) => void;
  onPasswordResetToken?: (info: { userId: string; email: string; token: string }) => void;
}

export interface GoogleOAuthConfig {
  clientId: string;
  clientSecret: string;
}

export interface RiotRsoConfig {
  clientId: string;
  clientSecret: string;
  redirectUri?: string;
}

export interface AuthServiceOptions {
  nowFn?: () => number;
  fetchFn?: typeof fetch;
  verifyGoogleIdTokenFn?: (
    idToken: string,
    expectedNonce: string,
    clientId: string
  ) => Promise<{
    sub: string;
    email: string;
    emailVerified: boolean;
    name?: string;
    picture?: string;
  }>;
  hooks?: AuthTokenDebugHooks;
}

export function getGoogleOAuthConfig(): GoogleOAuthConfig | null {
  const clientId = (process.env.GOOGLE_CLIENT_ID || '').trim();
  const clientSecret = (process.env.GOOGLE_CLIENT_SECRET || '').trim();
  if (!clientId || !clientSecret) return null;
  return { clientId, clientSecret };
}

export function getRiotRsoConfig(): RiotRsoConfig | null {
  const clientId = (process.env.RIOT_RSO_CLIENT_ID || '').trim();
  const clientSecret = (process.env.RIOT_RSO_CLIENT_SECRET || '').trim();
  if (!clientId || !clientSecret) return null;
  const redirectUri = (process.env.RIOT_RSO_REDIRECT_URI || '').trim() || undefined;
  return { clientId, clientSecret, redirectUri };
}

interface UserRow {
  id: string;
  username: string;
  username_lower: string;
  email: string;
  email_lower: string;
  email_verified: number;
  display_name: string;
  avatar_url: string | null;
  preferred_role: string | null;
  password_hash: string | null;
  settings_json: string;
  created_at: string;
  updated_at: string;
}

function normalizeUserSettings(raw: unknown): AuthUser['settings'] {
  let obj: Record<string, unknown> = {};
  if (typeof raw === 'string') {
    try {
      obj = JSON.parse(raw) || {};
    } catch {
      obj = {};
    }
  } else if (raw && typeof raw === 'object') {
    obj = raw as Record<string, unknown>;
  }

  const filterRoles = (arr: unknown): Role[] =>
    Array.isArray(arr)
      ? Array.from(new Set(arr.filter((r): r is Role => VALID_ROLES.includes(r as Role)))).slice(0, 5)
      : [];

  const filterChamps = (arr: unknown): string[] =>
    Array.isArray(arr)
      ? Array.from(
          new Set(
            arr
              .filter((c): c is string => typeof c === 'string' && c.trim().length > 0 && c.length <= 40)
              .map((c) => c.trim())
          )
        ).slice(0, 25)
      : [];

  return {
    preferredRoles: filterRoles(obj.preferredRoles),
    comfortChampions: filterChamps(obj.comfortChampions),
    autoBanChampions: filterChamps(obj.autoBanChampions),
  };
}

function validateUsername(raw: unknown): { username: string; usernameLower: string } {
  if (typeof raw !== 'string') {
    throw new AuthError(400, 'INVALID_USERNAME', 'Debés ingresar un nombre de usuario válido.');
  }
  const username = raw.trim();
  if (!USERNAME_REGEX.test(username)) {
    throw new AuthError(
      400,
      'INVALID_USERNAME',
      'El usuario debe tener entre 3 y 24 caracteres (letras, números, ".", "_" o "-").'
    );
  }
  return { username, usernameLower: username.toLowerCase() };
}

function validateEmail(raw: unknown): { email: string; emailLower: string } {
  if (typeof raw !== 'string') {
    throw new AuthError(400, 'INVALID_EMAIL', 'Debés ingresar un correo electrónico válido.');
  }
  const email = raw.trim();
  if (email.length < 5 || email.length > 160 || !EMAIL_REGEX.test(email)) {
    throw new AuthError(400, 'INVALID_EMAIL', 'Formato de correo electrónico inválido.');
  }
  return { email, emailLower: email.toLowerCase() };
}

function validatePasswordInput(raw: unknown): string {
  if (typeof raw !== 'string') {
    throw new AuthError(400, 'INVALID_PASSWORD', 'Debés ingresar una contraseña.');
  }
  if (raw.length < 10 || raw.length > 128) {
    throw new AuthError(
      400,
      'WEAK_PASSWORD',
      'La contraseña debe tener entre 10 y 128 caracteres.'
    );
  }
  return raw;
}

function normalizeDisplayName(raw: unknown, fallback: string): string {
  if (typeof raw !== 'string') return fallback;
  const trimmed = raw.trim().slice(0, 48);
  return trimmed || fallback;
}

function sanitizeReturnTo(raw: unknown, popup = false): string {
  let base = '/';
  if (typeof raw === 'string') {
    const trimmed = raw.trim();
    if (trimmed.startsWith('/') && !trimmed.startsWith('//')) {
      base = trimmed.slice(0, 180) || '/';
    }
  }
  if (!popup) return base;
  const sep = base.includes('?') ? '&' : '?';
  return base.includes('dm_oauth_popup=1') ? base : `${base}${sep}dm_oauth_popup=1`;
}

export function isPopupReturnTo(returnTo: string | null | undefined): boolean {
  return typeof returnTo === 'string' && returnTo.includes('dm_oauth_popup=1');
}


/** Íconos de invocador que toda cuenta posee (0–28), usados como desafío de propiedad. */
const ICON_CHALLENGE_IDS = Array.from({ length: 29 }, (_, i) => i);
const ICON_CHALLENGE_TTL_MS = 30 * 60 * 1000;

function iconChallengeKey(): string {
  // Clave derivada de secretos del servidor; nunca se expone al cliente.
  return sha256Hex(`dm-icon-challenge|${process.env.AUTH_SIGNING_SECRET || ''}|${process.env.DATABASE_URL || ''}|${process.env.RIOT_RSO_CLIENT_SECRET || ''}`);
}
function signIconChallenge(payload: Record<string, unknown>): string {
  const body = Buffer.from(JSON.stringify(payload)).toString('base64url');
  const sig = createHmac('sha256', iconChallengeKey()).update(body).digest('base64url');
  return `${body}.${sig}`;
}
function readIconChallenge(token: string): { uid: string; puuid: string; gameName: string; tagLine: string; region: string; icon: number; exp: number } | null {
  const [body, sig] = String(token || '').split('.');
  if (!body || !sig) return null;
  const expected = createHmac('sha256', iconChallengeKey()).update(body).digest('base64url');
  if (!timingSafeEqualString(sig, expected)) return null;
  try { return JSON.parse(Buffer.from(body, 'base64url').toString('utf8')); } catch { return null; }
}

export function createAuthService(db: SqlDatabase, opts: AuthServiceOptions = {}) {
  const nowFn = opts.nowFn ?? (() => Date.now());
  const fetchImpl = opts.fetchFn ?? fetch;

  async function defaultVerifyGoogleIdToken(
    idToken: string,
    expectedNonce: string,
    clientId: string
  ) {
    const { payload } = await jwtVerify(idToken, GOOGLE_JWKS, {
      audience: clientId,
      issuer: ['https://accounts.google.com', 'accounts.google.com'],
    });

    const sub = typeof payload.sub === 'string' ? payload.sub : '';
    const email = typeof payload.email === 'string' ? payload.email : '';
    const emailVerified = payload.email_verified === true;
    const nonce = typeof payload.nonce === 'string' ? payload.nonce : '';

    if (!sub || !email) {
      throw new AuthError(401, 'GOOGLE_INVALID_TOKEN', 'Token OIDC de Google incompleto.');
    }
    if (!nonce || nonce !== expectedNonce) {
      throw new AuthError(401, 'GOOGLE_NONCE_MISMATCH', 'Validación nonce de Google OIDC fallida.');
    }

    return {
      sub,
      email,
      emailVerified,
      name: typeof payload.name === 'string' ? payload.name : undefined,
      picture: typeof payload.picture === 'string' ? payload.picture : undefined,
    };
  }

  const verifyGoogleIdToken = opts.verifyGoogleIdTokenFn ?? defaultVerifyGoogleIdToken;

  async function buildAuthUser(executor: SqlExecutor, userRow: UserRow): Promise<AuthUser> {
    const providerRows = await executor.query<{
      provider: string;
      provider_subject: string;
      provider_email: string | null;
      provider_display: string | null;
      linked_at: string;
    }>(
      `SELECT provider, provider_subject, provider_email, provider_display, linked_at
       FROM auth_identities
       WHERE user_id = $1
       ORDER BY linked_at ASC`,
      [userRow.id]
    );

    const claimedRows = await executor.query<{
      puuid: string;
      game_name: string;
      tag_line: string;
      region: string;
      ownership_verified: number;
      verification_method: string;
      verified_at: string | null;
      updated_at: string;
    }>(
      `SELECT puuid, game_name, tag_line, region, ownership_verified, verification_method, verified_at, updated_at
       FROM claimed_riot_accounts
       WHERE owner_user_id = $1
       ORDER BY updated_at DESC`,
      [userRow.id]
    );

    const providers: AuthProviderLink[] = providerRows.map((p) => ({
      provider: p.provider as AuthProviderKind,
      providerSubject: p.provider_subject,
      providerEmail: p.provider_email,
      providerDisplay: p.provider_display,
      linkedAt: p.linked_at,
    }));

    const claimedRiotAccounts: ClaimedRiotAccount[] = claimedRows.map((c) => ({
      puuid: c.puuid,
      gameName: c.game_name,
      tagLine: c.tag_line,
      region: (RIOT_REGIONS.includes(c.region as RiotRegion) ? c.region : 'LA1') as RiotRegion,
      ownershipVerified: Boolean(c.ownership_verified),
      verificationMethod:
        c.verification_method === 'RIOT_RSO' ? 'RIOT_RSO' : c.verification_method === 'ICON_CHALLENGE' ? 'ICON_CHALLENGE' : 'MANUAL_LINK_UNVERIFIED',
      verifiedAt: c.verified_at,
      updatedAt: c.updated_at,
    }));

    return {
      id: userRow.id,
      username: userRow.username,
      email: userRow.email,
      emailVerified: Boolean(userRow.email_verified),
      displayName: userRow.display_name || userRow.username,
      avatarUrl: userRow.avatar_url,
      preferredRole: VALID_ROLES.includes(userRow.preferred_role as Role)
        ? (userRow.preferred_role as Role)
        : null,
      hasPassword: Boolean(userRow.password_hash),
      providers,
      claimedRiotAccounts,
      settings: normalizeUserSettings(userRow.settings_json),
      createdAt: userRow.created_at,
      updatedAt: userRow.updated_at,
    };
  }


  let lastPurgeAt = 0;
  /** Limpieza oportunista (máx. 1 vez/hora por instancia): sesiones vencidas/revocadas, tokens usados/vencidos y estados OAuth vencidos. */
  async function purgeExpiredAuthRecords(now: number): Promise<void> {
    if (now - lastPurgeAt < 60 * 60 * 1000) return;
    lastPurgeAt = now;
    try {
      await db.transaction(async (tx) => {
        await tx.execute('DELETE FROM sessions WHERE expires_at <= $1 OR revoked_at IS NOT NULL', [now]);
        await tx.execute('DELETE FROM verification_tokens WHERE expires_at <= $1 OR used_at IS NOT NULL', [now]);
        await tx.execute('DELETE FROM oauth_states WHERE expires_at <= $1', [now]);
      });
    } catch (err) {
      console.error('Auth purge failed (non fatal):', err instanceof Error ? err.message : err);
    }
  }

  async function createSession(
    executor: SqlExecutor,
    userId: string,
    meta: { ip?: string; userAgent?: string }
  ): Promise<{ sessionToken: string; csrfSecret: string }> {
    const now = nowFn();
    const sessionToken = generateOpaqueToken(32);
    const csrfSecret = generateOpaqueToken(24);
    const tokenHash = sha256Hex(sessionToken);
    const expiresAt = now + SESSION_TTL_SEC * 1000;

    void purgeExpiredAuthRecords(now);

    await executor.execute(
      `INSERT INTO sessions (id, user_id, token_hash, csrf_secret, user_agent, ip_hash, created_at, expires_at, last_seen_at, revoked_at)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, NULL)`,
      [
        createEntityId('ses'),
        userId,
        tokenHash,
        csrfSecret,
        (meta.userAgent || '').slice(0, 200),
        hashClientIp(meta.ip || 'unknown'),
        now,
        expiresAt,
        now,
      ]
    );

    return { sessionToken, csrfSecret };
  }

  async function issueEmailVerification(
    userId: string,
    email: string,
    displayName: string,
    baseUrl: string
  ): Promise<{ delivered: boolean; emailDeliveryConfigured: boolean }> {
    const now = nowFn();
    const token = generateOpaqueToken(32);
    const tokenHash = sha256Hex(token);
    const expiresAt = now + 24 * 60 * 60 * 1000;

    await db.transaction(async (tx) => {
      await tx.execute(
        `UPDATE verification_tokens
         SET used_at = $1
         WHERE user_id = $2 AND purpose = 'EMAIL_VERIFY' AND used_at IS NULL`,
        [now, userId]
      );
      await tx.execute(
        `INSERT INTO verification_tokens (id, user_id, purpose, token_hash, target_email, created_at, expires_at, used_at)
         VALUES ($1, $2, 'EMAIL_VERIFY', $3, $4, $5, $6, NULL)`,
        [createEntityId('vtok'), userId, tokenHash, email.toLowerCase(), now, expiresAt]
      );
    });

    opts.hooks?.onEmailVerificationToken?.({ userId, email, token });

    const verifyUrl = `${baseUrl.replace(/\/+$/, '')}/?verifyToken=${encodeURIComponent(token)}`;
    const sent = await sendVerificationEmail({ to: email, displayName, verifyUrl });
    return {
      delivered: sent.delivered,
      emailDeliveryConfigured: isEmailDeliveryConfigured(),
    };
  }

  async function register(input: {
    username: unknown;
    email: unknown;
    password: unknown;
    displayName?: unknown;
    ip?: string;
    userAgent?: string;
    baseUrl: string;
  }): Promise<{
    user: AuthUser;
    sessionToken: string;
    csrfSecret: string;
    verificationEmailSent: boolean;
    emailDeliveryConfigured: boolean;
  }> {
    const { username, usernameLower } = validateUsername(input.username);
    const { email, emailLower } = validateEmail(input.email);
    const password = validatePasswordInput(input.password);
    const displayName = normalizeDisplayName(input.displayName, username);
    const passwordHash = hashPassword(password);
    const nowIso = new Date(nowFn()).toISOString();
    const userId = createEntityId('usr');

    const { user, sessionToken, csrfSecret } = await db.transaction(async (tx) => {
      const existing = await tx.queryOne<{ id: string }>(
        `SELECT id FROM users WHERE username_lower = $1 OR email_lower = $2`,
        [usernameLower, emailLower]
      );
      if (existing) {
        throw new AuthError(
          409,
          'ACCOUNT_ALREADY_EXISTS',
          'Ese nombre de usuario o correo electrónico ya está en uso.'
        );
      }

      await tx.execute(
        `INSERT INTO users (id, username, username_lower, email, email_lower, email_verified, display_name, avatar_url, preferred_role, password_hash, settings_json, created_at, updated_at)
         VALUES ($1, $2, $3, $4, $5, 0, $6, NULL, NULL, $7, '{}', $8, $9)`,
        [userId, username, usernameLower, email, emailLower, displayName, passwordHash, nowIso, nowIso]
      );

      await tx.execute(
        `INSERT INTO auth_identities (id, user_id, provider, provider_subject, provider_email, provider_display, linked_at)
         VALUES ($1, $2, 'password', $3, $4, $5, $6)`,
        [createEntityId('aid'), userId, usernameLower, email, username, nowIso]
      );

      const userRow = await tx.queryOne<UserRow>('SELECT * FROM users WHERE id = $1', [userId]);
      if (!userRow) throw new AuthError(500, 'USER_CREATE_FAILED', 'No se pudo crear la cuenta.');

      const sess = await createSession(tx, userId, {
        ip: input.ip,
        userAgent: input.userAgent,
      });

      return {
        user: await buildAuthUser(tx, userRow),
        sessionToken: sess.sessionToken,
        csrfSecret: sess.csrfSecret,
      };
    });

    const emailStatus = await issueEmailVerification(user.id, user.email, user.displayName, input.baseUrl);
    return {
      user,
      sessionToken,
      csrfSecret,
      verificationEmailSent: emailStatus.delivered,
      emailDeliveryConfigured: emailStatus.emailDeliveryConfigured,
    };
  }

  async function login(input: {
    identifier: unknown;
    password: unknown;
    ip?: string;
    userAgent?: string;
  }): Promise<{ user: AuthUser; sessionToken: string; csrfSecret: string }> {
    const identifier = typeof input.identifier === 'string' ? input.identifier.trim() : '';
    const password = typeof input.password === 'string' ? input.password : '';
    if (!identifier || !password || identifier.length > 160 || password.length > 128) {
      throw new AuthError(401, 'INVALID_CREDENTIALS', 'Credenciales inválidas.');
    }

    const lowered = identifier.toLowerCase();
    const userRow = await db.queryOne<UserRow>(
      `SELECT * FROM users WHERE username_lower = $1 OR email_lower = $1 LIMIT 1`,
      [lowered]
    );

    if (!userRow || !userRow.password_hash) {
      runDummyPasswordCheck(password);
      throw new AuthError(401, 'INVALID_CREDENTIALS', 'Credenciales inválidas.');
    }

    const valid = verifyPassword(password, userRow.password_hash);
    if (!valid) {
      throw new AuthError(401, 'INVALID_CREDENTIALS', 'Credenciales inválidas.');
    }

    const { sessionToken, csrfSecret } = await createSession(db, userRow.id, {
      ip: input.ip,
      userAgent: input.userAgent,
    });
    const user = await buildAuthUser(db, userRow);

    return { user, sessionToken, csrfSecret };
  }

  async function getSessionContext(sessionToken: string | undefined | null): Promise<{
    user: AuthUser;
    sessionId: string;
    csrfSecret: string;
  } | null> {
    if (!sessionToken || sessionToken.length < 20) return null;
    const tokenHash = sha256Hex(sessionToken);
    const now = nowFn();

    const sessRow = await db.queryOne<{
      id: string;
      user_id: string;
      csrf_secret: string;
      expires_at: number;
      last_seen_at: number;
      revoked_at: number | null;
    }>(
      `SELECT id, user_id, csrf_secret, expires_at, last_seen_at, revoked_at
       FROM sessions
       WHERE token_hash = $1`,
      [tokenHash]
    );

    if (!sessRow || sessRow.revoked_at !== null || Number(sessRow.expires_at) <= now) {
      return null;
    }

    const userRow = await db.queryOne<UserRow>('SELECT * FROM users WHERE id = $1', [sessRow.user_id]);
    if (!userRow) return null;

    if (now - Number(sessRow.last_seen_at) > 5 * 60 * 1000) {
      await db.execute('UPDATE sessions SET last_seen_at = $1 WHERE id = $2', [now, sessRow.id]);
    }

    const user = await buildAuthUser(db, userRow);
    return {
      user,
      sessionId: sessRow.id,
      csrfSecret: sessRow.csrf_secret,
    };
  }

  async function logout(sessionToken: string | undefined | null): Promise<void> {
    if (!sessionToken) return;
    const tokenHash = sha256Hex(sessionToken);
    await db.execute(
      'UPDATE sessions SET revoked_at = $1 WHERE token_hash = $2 AND revoked_at IS NULL',
      [nowFn(), tokenHash]
    );
  }

  async function updateProfile(
    userId: string,
    patch: {
      username?: unknown;
      displayName?: unknown;
      email?: unknown;
      preferredRole?: unknown;
      settings?: unknown;
    },
    baseUrl: string
  ): Promise<{ user: AuthUser; verificationEmailSent: boolean }> {
    const existing = await db.queryOne<UserRow>('SELECT * FROM users WHERE id = $1', [userId]);
    if (!existing) throw new AuthError(404, 'USER_NOT_FOUND', 'Usuario no encontrado.');

    let nextUsername = existing.username;
    let nextUsernameLower = existing.username_lower;
    if (patch.username !== undefined) {
      const parsed = validateUsername(patch.username);
      nextUsername = parsed.username;
      nextUsernameLower = parsed.usernameLower;
    }

    let nextEmail = existing.email;
    let nextEmailLower = existing.email_lower;
    let emailChanged = false;
    if (patch.email !== undefined) {
      const parsed = validateEmail(patch.email);
      if (parsed.emailLower !== existing.email_lower) {
        nextEmail = parsed.email;
        nextEmailLower = parsed.emailLower;
        emailChanged = true;
      }
    }

    const nextDisplayName =
      patch.displayName !== undefined
        ? normalizeDisplayName(patch.displayName, nextUsername)
        : existing.display_name;

    let nextRole: string | null = existing.preferred_role;
    if (patch.preferredRole !== undefined) {
      if (patch.preferredRole === null || patch.preferredRole === '') {
        nextRole = null;
      } else if (VALID_ROLES.includes(patch.preferredRole as Role)) {
        nextRole = patch.preferredRole as Role;
      } else {
        throw new AuthError(400, 'INVALID_ROLE', 'Rol preferido inválido.');
      }
    }

    const nextSettings =
      patch.settings !== undefined
        ? normalizeUserSettings(patch.settings)
        : normalizeUserSettings(existing.settings_json);

    const nowIso = new Date(nowFn()).toISOString();

    const updatedUser = await db.transaction(async (tx) => {
      if (nextUsernameLower !== existing.username_lower) {
        const clash = await tx.queryOne<{ id: string }>(
          'SELECT id FROM users WHERE username_lower = $1 AND id <> $2',
          [nextUsernameLower, userId]
        );
        if (clash) {
          throw new AuthError(409, 'USERNAME_TAKEN', 'Ese nombre de usuario ya está en uso.');
        }
      }
      if (emailChanged) {
        const clash = await tx.queryOne<{ id: string }>(
          'SELECT id FROM users WHERE email_lower = $1 AND id <> $2',
          [nextEmailLower, userId]
        );
        if (clash) {
          throw new AuthError(409, 'EMAIL_TAKEN', 'Ese correo electrónico ya está registrado.');
        }
      }

      await tx.execute(
        `UPDATE users
         SET username = $1,
             username_lower = $2,
             email = $3,
             email_lower = $4,
             email_verified = $5,
             display_name = $6,
             preferred_role = $7,
             settings_json = $8,
             updated_at = $9
         WHERE id = $10`,
        [
          nextUsername,
          nextUsernameLower,
          nextEmail,
          nextEmailLower,
          emailChanged ? 0 : existing.email_verified,
          nextDisplayName,
          nextRole,
          JSON.stringify(nextSettings),
          nowIso,
          userId,
        ]
      );

      if (nextUsernameLower !== existing.username_lower || emailChanged) {
        await tx.execute(
          `UPDATE auth_identities
           SET provider_subject = $1, provider_email = $2, provider_display = $3
           WHERE user_id = $4 AND provider = 'password'`,
          [nextUsernameLower, nextEmail, nextUsername, userId]
        );
      }

      const fresh = await tx.queryOne<UserRow>('SELECT * FROM users WHERE id = $1', [userId]);
      if (!fresh) throw new AuthError(404, 'USER_NOT_FOUND', 'Usuario no encontrado.');
      return buildAuthUser(tx, fresh);
    });

    let verificationEmailSent = false;
    if (emailChanged) {
      const res = await issueEmailVerification(
        updatedUser.id,
        updatedUser.email,
        updatedUser.displayName,
        baseUrl
      );
      verificationEmailSent = res.delivered;
    }

    return { user: updatedUser, verificationEmailSent };
  }

  async function changeOrSetPassword(
    userId: string,
    input: { currentPassword?: unknown; newPassword: unknown; currentSessionId?: string }
  ): Promise<AuthUser> {
    const newPassword = validatePasswordInput(input.newPassword);
    const userRow = await db.queryOne<UserRow>('SELECT * FROM users WHERE id = $1', [userId]);
    if (!userRow) throw new AuthError(404, 'USER_NOT_FOUND', 'Usuario no encontrado.');

    if (userRow.password_hash) {
      const current = typeof input.currentPassword === 'string' ? input.currentPassword : '';
      if (!current || !verifyPassword(current, userRow.password_hash)) {
        throw new AuthError(401, 'INVALID_CURRENT_PASSWORD', 'La contraseña actual es incorrecta.');
      }
    }

    const newHash = hashPassword(newPassword);
    const now = nowFn();
    const nowIso = new Date(now).toISOString();

    return db.transaction(async (tx) => {
      await tx.execute('UPDATE users SET password_hash = $1, updated_at = $2 WHERE id = $3', [
        newHash,
        nowIso,
        userId,
      ]);

      const existingPwdId = await tx.queryOne<{ id: string }>(
        `SELECT id FROM auth_identities WHERE user_id = $1 AND provider = 'password'`,
        [userId]
      );
      if (!existingPwdId) {
        await tx.execute(
          `INSERT INTO auth_identities (id, user_id, provider, provider_subject, provider_email, provider_display, linked_at)
           VALUES ($1, $2, 'password', $3, $4, $5, $6)`,
          [
            createEntityId('aid'),
            userId,
            userRow.username_lower,
            userRow.email,
            userRow.username,
            nowIso,
          ]
        );
      }

      if (input.currentSessionId) {
        await tx.execute(
          `UPDATE sessions SET revoked_at = $1
           WHERE user_id = $2 AND id <> $3 AND revoked_at IS NULL`,
          [now, userId, input.currentSessionId]
        );
      }

      const fresh = await tx.queryOne<UserRow>('SELECT * FROM users WHERE id = $1', [userId]);
      if (!fresh) throw new AuthError(404, 'USER_NOT_FOUND', 'Usuario no encontrado.');
      return buildAuthUser(tx, fresh);
    });
  }

  async function verifyEmailToken(token: unknown): Promise<{ verified: boolean }> {
    if (typeof token !== 'string' || token.trim().length < 20 || token.trim().length > 256) {
      throw new AuthError(400, 'INVALID_TOKEN', 'Token de verificación inválido.');
    }
    const tokenHash = sha256Hex(token.trim());
    const now = nowFn();
    const nowIso = new Date(now).toISOString();

    await db.transaction(async (tx) => {
      const row = await tx.queryOne<{
        id: string;
        user_id: string;
        target_email: string | null;
        expires_at: number;
        used_at: number | null;
      }>(
        `SELECT id, user_id, target_email, expires_at, used_at
         FROM verification_tokens
         WHERE token_hash = $1 AND purpose = 'EMAIL_VERIFY'`,
        [tokenHash]
      );

      if (!row || row.used_at !== null || Number(row.expires_at) <= now) {
        throw new AuthError(400, 'TOKEN_EXPIRED_OR_INVALID', 'El enlace de verificación expiró o ya fue utilizado.');
      }

      const userRow = await tx.queryOne<UserRow>('SELECT * FROM users WHERE id = $1', [row.user_id]);
      if (!userRow || (row.target_email && row.target_email !== userRow.email_lower)) {
        throw new AuthError(400, 'EMAIL_MISMATCH', 'El enlace ya no corresponde al correo actual de la cuenta.');
      }

      await tx.execute('UPDATE users SET email_verified = 1, updated_at = $1 WHERE id = $2', [
        nowIso,
        row.user_id,
      ]);
      await tx.execute('UPDATE verification_tokens SET used_at = $1 WHERE id = $2', [now, row.id]);
    });

    return { verified: true };
  }

  async function resendEmailVerification(
    userId: string,
    baseUrl: string
  ): Promise<{ delivered: boolean; emailDeliveryConfigured: boolean }> {
    const userRow = await db.queryOne<UserRow>('SELECT * FROM users WHERE id = $1', [userId]);
    if (!userRow) throw new AuthError(404, 'USER_NOT_FOUND', 'Usuario no encontrado.');
    if (userRow.email_verified) {
      return { delivered: true, emailDeliveryConfigured: isEmailDeliveryConfigured() };
    }
    return issueEmailVerification(userRow.id, userRow.email, userRow.display_name || userRow.username, baseUrl);
  }

  async function requestPasswordReset(
    rawEmail: unknown,
    baseUrl: string
  ): Promise<{ ok: true; delivered: boolean; emailDeliveryConfigured: boolean }> {
    const { emailLower } = validateEmail(rawEmail);
    const configured = isEmailDeliveryConfigured();

    const userRow = await db.queryOne<UserRow>(
      'SELECT * FROM users WHERE email_lower = $1 LIMIT 1',
      [emailLower]
    );
    if (!userRow) {
      // Respuesta idéntica para mitigar enumeración de cuentas
      return { ok: true, delivered: false, emailDeliveryConfigured: configured };
    }

    const now = nowFn();
    const token = generateOpaqueToken(32);
    const tokenHash = sha256Hex(token);
    const expiresAt = now + 30 * 60 * 1000;

    await db.transaction(async (tx) => {
      await tx.execute(
        `UPDATE verification_tokens
         SET used_at = $1
         WHERE user_id = $2 AND purpose = 'PASSWORD_RESET' AND used_at IS NULL`,
        [now, userRow.id]
      );
      await tx.execute(
        `INSERT INTO verification_tokens (id, user_id, purpose, token_hash, target_email, created_at, expires_at, used_at)
         VALUES ($1, $2, 'PASSWORD_RESET', $3, $4, $5, $6, NULL)`,
        [createEntityId('rtok'), userRow.id, tokenHash, userRow.email_lower, now, expiresAt]
      );
    });

    opts.hooks?.onPasswordResetToken?.({
      userId: userRow.id,
      email: userRow.email,
      token,
    });

    const resetUrl = `${baseUrl.replace(/\/+$/, '')}/?resetToken=${encodeURIComponent(token)}`;
    const sent = await sendPasswordResetEmail({
      to: userRow.email,
      displayName: userRow.display_name || userRow.username,
      resetUrl,
    });

    return { ok: true, delivered: sent.delivered, emailDeliveryConfigured: configured };
  }

  async function resetPassword(input: {
    token: unknown;
    newPassword: unknown;
  }): Promise<{ ok: true }> {
    if (typeof input.token !== 'string' || input.token.trim().length < 20 || input.token.trim().length > 256) {
      throw new AuthError(400, 'INVALID_TOKEN', 'Token de recuperación inválido.');
    }
    const newPassword = validatePasswordInput(input.newPassword);
    const tokenHash = sha256Hex(input.token.trim());
    const newHash = hashPassword(newPassword);
    const now = nowFn();
    const nowIso = new Date(now).toISOString();

    await db.transaction(async (tx) => {
      const row = await tx.queryOne<{
        id: string;
        user_id: string;
        expires_at: number;
        used_at: number | null;
      }>(
        `SELECT id, user_id, expires_at, used_at
         FROM verification_tokens
         WHERE token_hash = $1 AND purpose = 'PASSWORD_RESET'`,
        [tokenHash]
      );

      if (!row || row.used_at !== null || Number(row.expires_at) <= now) {
        throw new AuthError(
          400,
          'TOKEN_EXPIRED_OR_INVALID',
          'El enlace de recuperación expiró o ya fue utilizado.'
        );
      }

      const userRow = await tx.queryOne<UserRow>('SELECT * FROM users WHERE id = $1', [row.user_id]);
      if (!userRow) {
        throw new AuthError(400, 'TOKEN_EXPIRED_OR_INVALID', 'Cuenta asociada no encontrada.');
      }

      await tx.execute('UPDATE users SET password_hash = $1, updated_at = $2 WHERE id = $3', [
        newHash,
        nowIso,
        row.user_id,
      ]);

      const hasPwdIdentity = await tx.queryOne<{ id: string }>(
        `SELECT id FROM auth_identities WHERE user_id = $1 AND provider = 'password'`,
        [row.user_id]
      );
      if (!hasPwdIdentity) {
        await tx.execute(
          `INSERT INTO auth_identities (id, user_id, provider, provider_subject, provider_email, provider_display, linked_at)
           VALUES ($1, $2, 'password', $3, $4, $5, $6)`,
          [
            createEntityId('aid'),
            row.user_id,
            userRow.username_lower,
            userRow.email,
            userRow.username,
            nowIso,
          ]
        );
      }

      await tx.execute('UPDATE verification_tokens SET used_at = $1 WHERE id = $2', [now, row.id]);
      // Revocar todas las sesiones activas tras reseteo de contraseña
      await tx.execute(
        'UPDATE sessions SET revoked_at = $1 WHERE user_id = $2 AND revoked_at IS NULL',
        [now, row.user_id]
      );
    });

    return { ok: true };
  }

  async function unlinkProvider(
    userId: string,
    provider: unknown,
    providerSubject?: string
  ): Promise<AuthUser> {
    if (provider !== 'password' && provider !== 'google' && provider !== 'riot_rso') {
      throw new AuthError(400, 'INVALID_PROVIDER', 'Proveedor de identidad no soportado.');
    }

    return db.transaction(async (tx) => {
      const userRow = await tx.queryOne<UserRow>('SELECT * FROM users WHERE id = $1', [userId]);
      if (!userRow) throw new AuthError(404, 'USER_NOT_FOUND', 'Usuario no encontrado.');

      const identities = await tx.query<{
        id: string;
        provider: string;
        provider_subject: string;
      }>('SELECT id, provider, provider_subject FROM auth_identities WHERE user_id = $1', [userId]);

      const targets = identities.filter(
        (i) => i.provider === provider && (!providerSubject || i.provider_subject === providerSubject)
      );
      if (targets.length === 0) {
        throw new AuthError(404, 'PROVIDER_NOT_LINKED', 'Ese proveedor no está vinculado a tu cuenta.');
      }

      const remaining = identities.filter((i) => !targets.some((t) => t.id === i.id));
      const remainingPrimaryLogin = remaining.filter(
        (i) => i.provider === 'password' || i.provider === 'google'
      );
      if (remainingPrimaryLogin.length === 0) {
        throw new AuthError(
          400,
          'CANNOT_UNLINK_LAST_LOGIN_METHOD',
          'No podés desvincular tu único método de inicio de sesión. Configurá una contraseña o vinculá Google antes.'
        );
      }

      for (const target of targets) {
        await tx.execute('DELETE FROM auth_identities WHERE id = $1', [target.id]);
        if (provider === 'riot_rso') {
          await tx.execute(
            `DELETE FROM claimed_riot_accounts
             WHERE owner_user_id = $1 AND puuid = $2`,
            [userId, target.provider_subject]
          );
        }
      }

      if (provider === 'password') {
        await tx.execute('UPDATE users SET password_hash = NULL, updated_at = $1 WHERE id = $2', [
          new Date(nowFn()).toISOString(),
          userId,
        ]);
      }

      const fresh = await tx.queryOne<UserRow>('SELECT * FROM users WHERE id = $1', [userId]);
      if (!fresh) throw new AuthError(404, 'USER_NOT_FOUND', 'Usuario no encontrado.');
      return buildAuthUser(tx, fresh);
    });
  }

  async function deleteAccount(
    userId: string,
    input: { currentPassword?: unknown; confirmationText?: unknown }
  ): Promise<{ deleted: true }> {
    const userRow = await db.queryOne<UserRow>('SELECT * FROM users WHERE id = $1', [userId]);
    if (!userRow) throw new AuthError(404, 'USER_NOT_FOUND', 'Usuario no encontrado.');

    if (userRow.password_hash) {
      const current = typeof input.currentPassword === 'string' ? input.currentPassword : '';
      if (!current || !verifyPassword(current, userRow.password_hash)) {
        throw new AuthError(
          401,
          'INVALID_PASSWORD_CONFIRMATION',
          'Confirmá tu contraseña actual para eliminar la cuenta.'
        );
      }
    } else {
      const phrase =
        typeof input.confirmationText === 'string' ? input.confirmationText.trim().toUpperCase() : '';
      if (phrase !== 'ELIMINAR') {
        throw new AuthError(
          400,
          'CONFIRMATION_REQUIRED',
          'Escribí ELIMINAR para confirmar la eliminación permanente de la cuenta.'
        );
      }
    }

    await db.transaction(async (tx) => {
      await tx.execute('DELETE FROM oauth_states WHERE user_id = $1', [userId]);
      await tx.execute('DELETE FROM users WHERE id = $1', [userId]);
    });

    return { deleted: true };
  }

  /* ──────────────── Google OAuth / OpenID Connect ──────────────── */

  async function startGoogleOAuth(params: {
    intent: 'login' | 'link';
    userId?: string | null;
    baseUrl: string;
    returnTo?: string;
    popup?: boolean;
    /** App de escritorio: sha256(secreto) en hex; el ticket de sesión se entrega a quien conozca el secreto. */
    desktopChallenge?: string;
  }): Promise<{ authorizationUrl: string }> {
    const cfg = getGoogleOAuthConfig();
    if (!cfg) {
      throw new AuthError(
        503,
        'GOOGLE_OAUTH_NOT_CONFIGURED',
        'El inicio de sesión con Google requiere GOOGLE_CLIENT_ID y GOOGLE_CLIENT_SECRET en el servidor.'
      );
    }

    if (params.intent === 'link' && !params.userId) {
      throw new AuthError(401, 'AUTH_REQUIRED', 'Iniciá sesión antes de vincular Google.');
    }

    const state = generateOpaqueToken(32);
    const nonce = generateOpaqueToken(24);
    const { codeVerifier, codeChallenge } = generatePkcePair();
    const now = nowFn();

    await db.execute(
      `INSERT INTO oauth_states (state_hash, provider, intent, user_id, code_verifier, nonce, return_to, created_at, expires_at)
       VALUES ($1, 'google', $2, $3, $4, $5, $6, $7, $8)`,
      [
        sha256Hex(state),
        params.intent,
        params.userId ?? null,
        codeVerifier,
        nonce,
        params.desktopChallenge && /^[a-f0-9]{64}$/.test(params.desktopChallenge) && params.intent === 'login'
          ? `/?dm_desktop=${params.desktopChallenge}`
          : sanitizeReturnTo(params.returnTo, Boolean(params.popup)),
        now,
        now + 10 * 60 * 1000,
      ]
    );

    const redirectUri = `${params.baseUrl.replace(/\/+$/, '')}/api/auth/google/callback`;
    const query = new URLSearchParams({
      client_id: cfg.clientId,
      redirect_uri: redirectUri,
      response_type: 'code',
      scope: 'openid email profile',
      state,
      nonce,
      code_challenge: codeChallenge,
      code_challenge_method: 'S256',
      prompt: 'select_account',
    });

    return {
      authorizationUrl: `https://accounts.google.com/o/oauth2/v2/auth?${query.toString()}`,
    };
  }

  async function peekOAuthPopupMode(state: string, provider: 'google' | 'riot_rso'): Promise<boolean> {
    if (!state) return false;
    const row = await db.queryOne<{ return_to: string }>(
      'SELECT return_to FROM oauth_states WHERE state_hash = $1 AND provider = $2',
      [sha256Hex(state), provider]
    );
    return isPopupReturnTo(row?.return_to);
  }

  async function completeGoogleOAuth(params: {
    code: string;
    state: string;
    baseUrl: string;
    ip?: string;
    userAgent?: string;
  }): Promise<{
    user: AuthUser;
    sessionToken: string;
    csrfSecret: string;
    returnTo: string;
    popup: boolean;
    desktop: boolean;
  }> {
    const cfg = getGoogleOAuthConfig();
    if (!cfg) {
      throw new AuthError(503, 'GOOGLE_OAUTH_NOT_CONFIGURED', 'Google OAuth no está configurado.');
    }

    const stateHash = sha256Hex(params.state);
    const now = nowFn();
    const stateRow = await db.transaction(async (tx) => {
      const row = await tx.queryOne<{
        state_hash: string;
        provider: string;
        intent: string;
        user_id: string | null;
        code_verifier: string;
        nonce: string;
        return_to: string;
        expires_at: number;
      }>('SELECT * FROM oauth_states WHERE state_hash = $1 AND provider = $2', [stateHash, 'google']);

      if (!row || Number(row.expires_at) <= now) {
        return null;
      }
      const del = await tx.execute(
        'DELETE FROM oauth_states WHERE state_hash = $1 AND provider = $2',
        [stateHash, 'google']
      );
      if (del.rowCount !== 1) {
        return null;
      }
      return row;
    });

    if (!stateRow) {
      throw new AuthError(400, 'OAUTH_STATE_INVALID', 'La sesión OAuth de Google expiró o es inválida.');
    }

    const redirectUri = `${params.baseUrl.replace(/\/+$/, '')}/api/auth/google/callback`;
    const tokenRes = await fetchImpl('https://oauth2.googleapis.com/token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        client_id: cfg.clientId,
        client_secret: cfg.clientSecret,
        code: params.code,
        code_verifier: stateRow.code_verifier,
        grant_type: 'authorization_code',
        redirect_uri: redirectUri,
      }).toString(),
      signal: AbortSignal.timeout(10_000),
    });

    if (!tokenRes.ok) {
      throw new AuthError(502, 'GOOGLE_TOKEN_EXCHANGE_FAILED', 'No se pudo completar el intercambio OAuth con Google.');
    }

    const tokenJson = (await tokenRes.json()) as { id_token?: string };
    if (!tokenJson.id_token) {
      throw new AuthError(502, 'GOOGLE_MISSING_ID_TOKEN', 'Google no devolvió id_token.');
    }

    const claims = await verifyGoogleIdToken(tokenJson.id_token, stateRow.nonce, cfg.clientId);
    if (!claims.emailVerified) {
      throw new AuthError(
        403,
        'GOOGLE_EMAIL_UNVERIFIED',
        'Tu cuenta de Google debe tener el correo verificado para iniciar sesión.'
      );
    }

    const nowIso = new Date(now).toISOString();
    const emailLower = claims.email.toLowerCase();

    const result = await db.transaction(async (tx) => {
      const existingGoogle = await tx.queryOne<{ id: string; user_id: string }>(
        `SELECT id, user_id FROM auth_identities WHERE provider = 'google' AND provider_subject = $1`,
        [claims.sub]
      );

      let targetUserId: string;

      if (stateRow.intent === 'link' && stateRow.user_id) {
        if (existingGoogle && existingGoogle.user_id !== stateRow.user_id) {
          throw new AuthError(
            409,
            'GOOGLE_ALREADY_LINKED_TO_OTHER_USER',
            'Esta cuenta de Google ya está vinculada a otro usuario de Draftmaster.'
          );
        }
        targetUserId = stateRow.user_id;
        if (!existingGoogle) {
          await tx.execute(
            `INSERT INTO auth_identities (id, user_id, provider, provider_subject, provider_email, provider_display, linked_at)
             VALUES ($1, $2, 'google', $3, $4, $5, $6)`,
            [
              createEntityId('aid'),
              targetUserId,
              claims.sub,
              claims.email,
              claims.name || claims.email,
              nowIso,
            ]
          );
        }
      } else if (existingGoogle) {
        targetUserId = existingGoogle.user_id;
      } else {
        const emailOwner = await tx.queryOne<UserRow>(
          'SELECT * FROM users WHERE email_lower = $1 LIMIT 1',
          [emailLower]
        );
        if (emailOwner) {
          if (!emailOwner.email_verified) {
            throw new AuthError(
              409,
              'EMAIL_REQUIRES_SIGNIN_TO_LINK',
              'Ya existe una cuenta con ese correo sin verificar. Iniciá sesión con tu contraseña y vinculá Google desde tu perfil.'
            );
          }
          targetUserId = emailOwner.id;
          await tx.execute(
            `INSERT INTO auth_identities (id, user_id, provider, provider_subject, provider_email, provider_display, linked_at)
             VALUES ($1, $2, 'google', $3, $4, $5, $6)`,
            [
              createEntityId('aid'),
              targetUserId,
              claims.sub,
              claims.email,
              claims.name || claims.email,
              nowIso,
            ]
          );
        } else {
          targetUserId = createEntityId('usr');
          const baseHandle = (claims.email.split('@')[0] || 'coach')
            .replace(/[^a-zA-Z0-9_.-]/g, '')
            .slice(0, 18) || 'coach';
          let candidate = baseHandle.length >= 3 ? baseHandle : `user_${baseHandle}`;
          let suffix = 1;
          while (
            await tx.queryOne<{ id: string }>(
              'SELECT id FROM users WHERE username_lower = $1',
              [candidate.toLowerCase()]
            )
          ) {
            candidate = `${baseHandle.slice(0, 18)}${++suffix}`;
          }

          const displayName = (claims.name || candidate).slice(0, 48);
          await tx.execute(
            `INSERT INTO users (id, username, username_lower, email, email_lower, email_verified, display_name, avatar_url, preferred_role, password_hash, settings_json, created_at, updated_at)
             VALUES ($1, $2, $3, $4, $5, 1, $6, $7, NULL, NULL, '{}', $8, $9)`,
            [
              targetUserId,
              candidate,
              candidate.toLowerCase(),
              claims.email,
              emailLower,
              displayName,
              claims.picture ?? null,
              nowIso,
              nowIso,
            ]
          );
          await tx.execute(
            `INSERT INTO auth_identities (id, user_id, provider, provider_subject, provider_email, provider_display, linked_at)
             VALUES ($1, $2, 'google', $3, $4, $5, $6)`,
            [
              createEntityId('aid'),
              targetUserId,
              claims.sub,
              claims.email,
              displayName,
              nowIso,
            ]
          );
        }
      }

      const userRow = await tx.queryOne<UserRow>('SELECT * FROM users WHERE id = $1', [targetUserId]);
      if (!userRow) throw new AuthError(500, 'USER_NOT_FOUND', 'Error al resolver cuenta Google.');

      const sess = await createSession(tx, targetUserId, {
        ip: params.ip,
        userAgent: params.userAgent,
      });

      return {
        user: await buildAuthUser(tx, userRow),
        sessionToken: sess.sessionToken,
        csrfSecret: sess.csrfSecret,
      };
    });

    const desktopMatch = /[?&]dm_desktop=([a-f0-9]{64})(?:&|$)/.exec(stateRow.return_to || '');
    if (desktopMatch) {
      const nowMs = nowFn();
      await db.execute('DELETE FROM desktop_login_tickets WHERE expires_at <= $1', [nowMs]);
      await db.execute('DELETE FROM desktop_login_tickets WHERE challenge_hash = $1', [desktopMatch[1]]);
      await db.execute(
        `INSERT INTO desktop_login_tickets (challenge_hash, user_id, session_token, csrf_secret, created_at, expires_at)
         VALUES ($1, $2, $3, $4, $5, $6)`,
        [desktopMatch[1], result.user.id, result.sessionToken, result.csrfSecret, nowMs, nowMs + 5 * 60 * 1000]
      );
    }

    return {
      ...result,
      returnTo: stateRow.return_to || '/',
      popup: isPopupReturnTo(stateRow.return_to),
      desktop: Boolean(desktopMatch),
    };
  }

  /** La app de escritorio canjea el ticket (una sola vez) presentando el secreto cuyo hash eligió al iniciar. */
  async function claimDesktopLogin(secret: unknown): Promise<{ user: AuthUser; sessionToken: string; csrfSecret: string } | null> {
    if (typeof secret !== 'string' || !/^[A-Za-z0-9_-]{32,128}$/.test(secret)) {
      throw new AuthError(400, 'INVALID_DESKTOP_SECRET', 'Secreto inválido.');
    }
    const challenge = sha256Hex(secret);
    const row = await db.queryOne<{ user_id: string; session_token: string; csrf_secret: string; expires_at: number | string }>(
      'SELECT user_id, session_token, csrf_secret, expires_at FROM desktop_login_tickets WHERE challenge_hash = $1',
      [challenge]
    );
    if (!row) return null;
    await db.execute('DELETE FROM desktop_login_tickets WHERE challenge_hash = $1', [challenge]);
    if (Number(row.expires_at) <= nowFn()) return null;
    const userRow = await db.queryOne<UserRow>('SELECT * FROM users WHERE id = $1', [row.user_id]);
    if (!userRow) return null;
    return { user: await buildAuthUser(db, userRow), sessionToken: row.session_token, csrfSecret: row.csrf_secret };
  }

  /* ──────────────── Riot Sign On (RSO) Verificación Oficial de Propiedad ──────────────── */

  async function startRiotRso(params: {
    userId: string;
    baseUrl: string;
    region?: RiotRegion;
    returnTo?: string;
    popup?: boolean;
  }): Promise<{ authorizationUrl: string }> {
    const cfg = getRiotRsoConfig();
    if (!cfg) {
      throw new AuthError(
        503,
        'RIOT_RSO_NOT_CONFIGURED',
        'Riot Sign On (RSO) requiere RIOT_RSO_CLIENT_ID y RIOT_RSO_CLIENT_SECRET aprobados por Riot Developer Portal.'
      );
    }

    const state = generateOpaqueToken(32);
    const nonce = generateOpaqueToken(24);
    const { codeVerifier } = generatePkcePair();
    const now = nowFn();
    const region = RIOT_REGIONS.includes(params.region as RiotRegion) ? params.region! : 'LA1';

    await db.execute(
      `INSERT INTO oauth_states (state_hash, provider, intent, user_id, code_verifier, nonce, return_to, created_at, expires_at)
       VALUES ($1, 'riot_rso', $2, $3, $4, $5, $6, $7, $8)`,
      [
        sha256Hex(state),
        `claim:${region}`,
        params.userId,
        codeVerifier,
        nonce,
        sanitizeReturnTo(params.returnTo, Boolean(params.popup)),
        now,
        now + 10 * 60 * 1000,
      ]
    );

    const redirectUri = cfg.redirectUri || `${params.baseUrl.replace(/\/+$/, '')}/api/auth/riot/callback`;
    const query = new URLSearchParams({
      client_id: cfg.clientId,
      redirect_uri: redirectUri,
      response_type: 'code',
      scope: 'openid',
      state,
      nonce,
    });

    return {
      authorizationUrl: `https://auth.riotgames.com/authorize?${query.toString()}`,
    };
  }

  async function completeRiotRso(params: {
    code: string;
    state: string;
    baseUrl: string;
  }): Promise<{ claimed: ClaimedRiotAccount; returnTo: string; popup: boolean }> {
    const cfg = getRiotRsoConfig();
    if (!cfg) {
      throw new AuthError(503, 'RIOT_RSO_NOT_CONFIGURED', 'Riot RSO no está configurado.');
    }

    const stateHash = sha256Hex(params.state);
    const now = nowFn();
    const stateRow = await db.transaction(async (tx) => {
      const row = await tx.queryOne<{
        state_hash: string;
        intent: string;
        user_id: string | null;
        return_to: string;
        expires_at: number;
      }>('SELECT * FROM oauth_states WHERE state_hash = $1 AND provider = $2', [stateHash, 'riot_rso']);

      if (!row || Number(row.expires_at) <= now || !row.user_id) {
        return null;
      }
      const del = await tx.execute(
        'DELETE FROM oauth_states WHERE state_hash = $1 AND provider = $2',
        [stateHash, 'riot_rso']
      );
      if (del.rowCount !== 1) {
        return null;
      }
      return row;
    });

    if (!stateRow || !stateRow.user_id) {
      throw new AuthError(400, 'OAUTH_STATE_INVALID', 'El flujo Riot RSO expiró o es inválido.');
    }

    const redirectUri = cfg.redirectUri || `${params.baseUrl.replace(/\/+$/, '')}/api/auth/riot/callback`;
    const basicAuth = Buffer.from(`${cfg.clientId}:${cfg.clientSecret}`).toString('base64');

    const tokenRes = await fetchImpl('https://auth.riotgames.com/token', {
      method: 'POST',
      headers: {
        Authorization: `Basic ${basicAuth}`,
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      body: new URLSearchParams({
        grant_type: 'authorization_code',
        code: params.code,
        redirect_uri: redirectUri,
      }).toString(),
      signal: AbortSignal.timeout(10_000),
    });

    if (!tokenRes.ok) {
      throw new AuthError(502, 'RIOT_RSO_TOKEN_FAILED', 'Riot RSO rechazó el intercambio de token.');
    }

    const tokenJson = (await tokenRes.json()) as { access_token?: string };
    if (!tokenJson.access_token) {
      throw new AuthError(502, 'RIOT_RSO_MISSING_ACCESS_TOKEN', 'Riot RSO no devolvió access_token.');
    }

    const meRes = await fetchImpl('https://americas.api.riotgames.com/riot/account/v1/accounts/me', {
      method: 'GET',
      headers: { Authorization: `Bearer ${tokenJson.access_token}` },
      signal: AbortSignal.timeout(10_000),
    });
    if (!meRes.ok) {
      throw new AuthError(502, 'RIOT_RSO_ACCOUNT_LOOKUP_FAILED', 'No se pudo verificar la cuenta en /riot/account/v1/accounts/me.');
    }

    const me = (await meRes.json()) as { puuid?: string; gameName?: string; tagLine?: string };
    if (!me.puuid || !me.gameName || !me.tagLine) {
      throw new AuthError(502, 'RIOT_RSO_INVALID_ACCOUNT', 'Respuesta de cuenta RSO incompleta.');
    }

    const regionRaw = stateRow.intent.startsWith('claim:') ? stateRow.intent.slice(6) : 'LA1';
    const region = (RIOT_REGIONS.includes(regionRaw as RiotRegion) ? regionRaw : 'LA1') as RiotRegion;
    const nowIso = new Date(now).toISOString();

    const claimed = await db.transaction(async (tx) => {
      const existingClaim = await tx.queryOne<{
        puuid: string;
        owner_user_id: string;
        ownership_verified: number;
      }>('SELECT puuid, owner_user_id, ownership_verified FROM claimed_riot_accounts WHERE puuid = $1', [
        me.puuid!,
      ]);

      if (existingClaim && existingClaim.owner_user_id !== stateRow.user_id) {
        throw new AuthError(
          409,
          'RIOT_ACCOUNT_ALREADY_CLAIMED',
          'Esta cuenta de Riot ya fue reclamada y verificada por otro usuario en Draftmaster.'
        );
      }

      if (existingClaim) {
        await tx.execute(
          `UPDATE claimed_riot_accounts
           SET game_name = $1, tag_line = $2, region = $3, ownership_verified = 1,
               verification_method = 'RIOT_RSO', verified_at = $4, updated_at = $4
           WHERE puuid = $5`,
          [me.gameName!, me.tagLine!, region, nowIso, me.puuid!]
        );
      } else {
        await tx.execute(
          `INSERT INTO claimed_riot_accounts
            (puuid, owner_user_id, game_name, tag_line, region, ownership_verified, verification_method, verified_at, created_at, updated_at)
           VALUES ($1, $2, $3, $4, $5, 1, 'RIOT_RSO', $6, $6, $6)`,
          [me.puuid!, stateRow.user_id!, me.gameName!, me.tagLine!, region, nowIso]
        );
      }

      const existingRsoId = await tx.queryOne<{ id: string; user_id: string }>(
        `SELECT id, user_id FROM auth_identities WHERE provider = 'riot_rso' AND provider_subject = $1`,
        [me.puuid!]
      );
      if (existingRsoId && existingRsoId.user_id !== stateRow.user_id) {
        throw new AuthError(
          409,
          'RIOT_ACCOUNT_ALREADY_CLAIMED',
          'Esta cuenta Riot RSO ya está vinculada a otro usuario.'
        );
      }
      if (!existingRsoId) {
        await tx.execute(
          `INSERT INTO auth_identities (id, user_id, provider, provider_subject, provider_email, provider_display, linked_at)
           VALUES ($1, $2, 'riot_rso', $3, NULL, $4, $5)`,
          [createEntityId('aid'), stateRow.user_id!, me.puuid!, `${me.gameName}#${me.tagLine}`, nowIso]
        );
      }

      return {
        puuid: me.puuid!,
        gameName: me.gameName!,
        tagLine: me.tagLine!,
        region,
        ownershipVerified: true,
        verificationMethod: 'RIOT_RSO' as const,
        verifiedAt: nowIso,
        updatedAt: nowIso,
      };
    });

    return {
      claimed,
      returnTo: stateRow.return_to || '/',
      popup: isPopupReturnTo(stateRow.return_to),
    };
  }

  /** Paso 1 de la reclamación por ícono: elige un ícono distinto del actual y devuelve un token firmado con vencimiento. */
  function createIconChallenge(userId: string, acct: { puuid: string; gameName: string; tagLine: string; region: RiotRegion; profileIconId: number | null }) {
    const seed = parseInt(sha256Hex(`${userId}|${acct.puuid}|${Math.floor(nowFn() / ICON_CHALLENGE_TTL_MS)}`).slice(0, 8), 16);
    const pool = ICON_CHALLENGE_IDS.filter((i) => i !== acct.profileIconId);
    const icon = pool[seed % pool.length];
    const exp = nowFn() + ICON_CHALLENGE_TTL_MS;
    const token = signIconChallenge({ uid: userId, puuid: acct.puuid, gameName: acct.gameName, tagLine: acct.tagLine, region: acct.region, icon, exp });
    return { token, iconId: icon, expiresAt: new Date(exp).toISOString() };
  }

  /** Datos públicos del desafío (cuenta a verificar e ícono pedido) para consultar a Riot antes de completarlo. */
  function inspectIconChallenge(userId: string, token: string) {
    const c = readIconChallenge(token);
    if (!c || c.uid !== userId) throw new AuthError(400, 'ICON_CHALLENGE_INVALID', 'El desafío no es válido. Empezá de nuevo.');
    return { puuid: c.puuid, region: c.region, iconId: c.icon, expiresAt: new Date(c.exp).toISOString() };
  }

  /** Paso 2: si el ícono actual de la cuenta coincide con el pedido, la cuenta queda reclamada y verificada. */
  async function completeIconChallenge(userId: string, token: string, observedIconId: number | null) {
    const c = readIconChallenge(token);
    if (!c || c.uid !== userId) throw new AuthError(400, 'ICON_CHALLENGE_INVALID', 'El desafío no es válido. Empezá de nuevo.');
    if (c.exp < nowFn()) throw new AuthError(410, 'ICON_CHALLENGE_EXPIRED', 'El desafío venció. Empezá de nuevo.');
    if (observedIconId !== c.icon) throw new AuthError(409, 'ICON_CHALLENGE_MISMATCH', 'Todavía no vemos el ícono pedido en esa cuenta. Cambialo en el cliente de LoL y probá de nuevo en unos segundos.');
    const nowIso = new Date(nowFn()).toISOString();
    const region = (RIOT_REGIONS.includes(c.region as RiotRegion) ? c.region : 'LA1') as RiotRegion;
    return db.transaction(async (tx) => {
      const existing = await tx.queryOne<{ owner_user_id: string }>('SELECT owner_user_id FROM claimed_riot_accounts WHERE puuid = $1', [c.puuid]);
      if (existing && existing.owner_user_id !== userId) {
        throw new AuthError(409, 'RIOT_ACCOUNT_ALREADY_CLAIMED', 'Esta cuenta de Riot ya fue reclamada y verificada por otro usuario en Draftmaster.');
      }
      if (existing) {
        await tx.execute(`UPDATE claimed_riot_accounts SET game_name = $1, tag_line = $2, region = $3, ownership_verified = 1, verification_method = 'ICON_CHALLENGE', verified_at = $4, updated_at = $4 WHERE puuid = $5`, [c.gameName, c.tagLine, region, nowIso, c.puuid]);
      } else {
        await tx.execute(`INSERT INTO claimed_riot_accounts (puuid, owner_user_id, game_name, tag_line, region, ownership_verified, verification_method, verified_at, created_at, updated_at) VALUES ($1, $2, $3, $4, $5, 1, 'ICON_CHALLENGE', $6, $6, $6)`, [c.puuid, userId, c.gameName, c.tagLine, region, nowIso]);
      }
      return { puuid: c.puuid, gameName: c.gameName, tagLine: c.tagLine, region, ownershipVerified: true, verificationMethod: 'ICON_CHALLENGE' as const, verifiedAt: nowIso, updatedAt: nowIso };
    });
  }

  /** Quita la reclamación de una cuenta de Riot del usuario (el perfil queda libre para reclamarse otra vez). */
  async function releaseClaimedAccount(userId: string, puuid: string) {
    await db.execute(`DELETE FROM claimed_riot_accounts WHERE owner_user_id = $1 AND puuid = $2`, [userId, puuid]);
  }

  /** Dueño verificado de un perfil (para mostrar "reclamado"), sin exponer datos privados. */
  async function getProfileClaim(puuid: string) {
    const row = await db.queryOne<{ owner_user_id: string; username: string; verified_at: string | null }>(
      `SELECT c.owner_user_id, u.username, c.verified_at FROM claimed_riot_accounts c JOIN users u ON u.id = c.owner_user_id WHERE c.puuid = $1 AND c.ownership_verified = 1`, [puuid]);
    return row ? { ownerUserId: row.owner_user_id, username: row.username, verifiedAt: row.verified_at } : null;
  }

  return {
    createIconChallenge,
    inspectIconChallenge,
    completeIconChallenge,
    releaseClaimedAccount,
    getProfileClaim,
    register,
    login,
    getSessionContext,
    logout,
    updateProfile,
    changeOrSetPassword,
    verifyEmailToken,
    resendEmailVerification,
    requestPasswordReset,
    resetPassword,
    unlinkProvider,
    deleteAccount,
    peekOAuthPopupMode,
    startGoogleOAuth,
    completeGoogleOAuth,
    claimDesktopLogin,
    startRiotRso,
    completeRiotRso,
  };
}

export type AuthServiceInstance = ReturnType<typeof createAuthService>;
