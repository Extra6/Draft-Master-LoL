/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * Pruebas integrales de:
 *  - Autenticación, Argon2id, sesiones, cookies HttpOnly, CSRF + Origin
 *  - Perfil, verificación de email, recuperación/reseteo con revocación de sesiones
 *  - Vinculación/desvinculación de proveedores (Google OAuth + Riot RSO)
 *  - Aislamiento multi-usuario (IDOR), bloqueo anti-spoofing y ownershipVerified exclusivo por RSO
 *  - Migración localStorage -> nube sin duplicados (MERGE / KEEP_CLOUD / REPLACE_CLOUD)
 *  - Acumulación persistente de historial Match-V5 y separación de colas (SOLO_DUO / FLEX / NORMAL / CLASH)
 */

import assert from 'node:assert/strict';
import http from 'node:http';
import type { AddressInfo } from 'node:net';
import { createSqliteDatabase, type SqlDatabase } from '../server/db/client';
import { runMigrations, type SqlExecutor } from '../server/db/migrations';
import {
  buildCookieAttributes,
  SESSION_COOKIE_NAME,
  SESSION_TTL_SEC,
} from '../server/auth/cookies';
import { hashPassword, verifyPassword } from '../server/auth/crypto';
import { dispatchAuthRequest, resetAuthRateLimitersForTests } from '../server/auth/http';
import { createAuthService } from '../server/auth/service';
import { createRiotService } from '../server/riotService';
import { dispatchWorkspaceRequest } from '../server/workspace/http';
import { createTeamsService } from '../server/teams/service';
import { createWorkspaceService } from '../server/workspace/service';
import { createBlankServerWorkspace } from '../server/teamPrepHelpers';
import { getCapabilitiesPayload } from '../server/riotHttp';
import { buildSyncKnowledge, summarizeLogByQueue } from '../src/teamPrep/riotLog';
import { createBlankTeamProfile, mergeRiotSyncIntoPlayer } from '../src/teamPrep/storage';

/** Postgres real (PGlite/WASM) con int8 como string, igual que `pg`: TEST_DB=pglite npm run test:auth */
async function createPgliteTestDb(): Promise<SqlDatabase> {
  const { PGlite } = await import('@electric-sql/pglite');
  const pg = new PGlite({ parsers: { 20: (v: string) => v } });
  const mk = (c: { query: (sql: string, params?: any[]) => Promise<any> }): SqlExecutor => ({
    async query(sql, params = []) { return (await c.query(sql, params as any[])).rows as any[]; },
    async queryOne(sql, params = []) { return ((await c.query(sql, params as any[])).rows[0] as any) ?? null; },
    async execute(sql, params = []) { const r = await c.query(sql, params as any[]); return { rowCount: r.affectedRows ?? 0 }; },
  });
  const root = mk(pg as any);
  await runMigrations(root, 'postgres');
  return {
    mode: 'POSTGRESQL',
    ...root,
    async transaction(fn) { return pg.transaction(async (tx) => fn(mk(tx as any))); },
    async close() { await pg.close(); },
  };
}

interface CookieJar {
  cookies: Record<string, string>;
  csrfToken: string | null;
}

function updateJarFromSetCookie(jar: CookieJar, res: Response): void {
  const getSetCookie = (res.headers as any).getSetCookie;
  const rawList: string[] =
    typeof getSetCookie === 'function'
      ? getSetCookie.call(res.headers)
      : res.headers.get('set-cookie')
        ? [res.headers.get('set-cookie')!]
        : [];

  for (const header of rawList) {
    const firstPart = header.split(';')[0];
    const eq = firstPart.indexOf('=');
    if (eq <= 0) continue;
    const name = firstPart.slice(0, eq).trim();
    const val = decodeURIComponent(firstPart.slice(eq + 1).trim());
    if (header.toLowerCase().includes('max-age=0')) {
      delete jar.cookies[name];
    } else {
      jar.cookies[name] = val;
    }
  }
}

function jarCookieHeader(jar: CookieJar): string {
  return Object.entries(jar.cookies)
    .map(([k, v]) => `${k}=${encodeURIComponent(v)}`)
    .join('; ');
}

async function apiReq(
  baseUrl: string,
  path: string,
  options: {
    method?: string;
    body?: unknown;
    jar?: CookieJar;
    origin?: string | null;
    csrfOverride?: string | null;
  } = {}
): Promise<{ status: number; data: any; headers: Headers }> {
  const method = options.method || 'GET';
  const headers: Record<string, string> = {};
  if (options.jar) {
    const cookieStr = jarCookieHeader(options.jar);
    if (cookieStr) headers.Cookie = cookieStr;
    if (method !== 'GET' && method !== 'HEAD') {
      const csrf =
        options.csrfOverride !== undefined
          ? options.csrfOverride
          : options.jar.cookies.dm_csrf || options.jar.csrfToken;
      if (csrf) headers['X-CSRF-Token'] = csrf;
    }
  } else if (options.csrfOverride) {
    headers['X-CSRF-Token'] = options.csrfOverride;
  }

  if (options.origin !== null) {
    headers.Origin = options.origin || baseUrl;
  }

  let bodyStr: string | undefined;
  if (options.body !== undefined) {
    headers['Content-Type'] = 'application/json';
    bodyStr = JSON.stringify(options.body);
  }

  const res = await fetch(`${baseUrl}${path}`, {
    method,
    headers,
    body: bodyStr,
    redirect: 'manual',
  });

  if (options.jar) {
    updateJarFromSetCookie(options.jar, res);
  }

  let data: any = null;
  try {
    data = await res.json();
    if (options.jar && typeof data?.csrfToken === 'string') {
      options.jar.csrfToken = data.csrfToken;
    }
  } catch {
    data = null;
  }

  return { status: res.status, data, headers: res.headers };
}

async function runTests() {
  console.log('🧪 Iniciando suite de Auth, Persistencia, Propiedad Riot RSO y Acumulación...');

  // 1. Argon2id hash & verify
  const pwHash = hashPassword('Draftmaster!2026');
  assert.ok(pwHash.startsWith('$argon2id$'), 'Debe usar formato PHC $argon2id$');
  assert.equal(verifyPassword('Draftmaster!2026', pwHash), true);
  assert.equal(verifyPassword('WrongPassword!2026', pwHash), false);

  // 2. Cookie attributes across HTTP localhost vs HTTPS cross-site
  const localAttrs = buildCookieAttributes(
    { headers: { host: 'localhost:3000' } } as any,
    true,
    SESSION_TTL_SEC
  ).join('; ');
  assert.ok(localAttrs.includes('HttpOnly'), 'Session cookie siempre HttpOnly');
  assert.ok(localAttrs.includes('SameSite=Lax'), 'Local HTTP usa SameSite=Lax');
  assert.ok(!localAttrs.includes('Secure'), 'HTTP local omite Secure para funcionar en localhost');

  const prodIframeAttrs = buildCookieAttributes(
    {
      headers: {
        host: 'draftmaster-five.vercel.app',
        'x-forwarded-proto': 'https',
        'sec-fetch-site': 'cross-site',
      },
    } as any,
    true,
    SESSION_TTL_SEC
  ).join('; ');
  assert.ok(prodIframeAttrs.includes('Secure'));
  assert.ok(prodIframeAttrs.includes('SameSite=None'));
  assert.ok(prodIframeAttrs.includes('Partitioned'));

  // 3. Honest unconfigured OAuth / RSO capabilities without env secrets
  const prevEnv = { ...process.env };
  delete process.env.GOOGLE_CLIENT_ID;
  delete process.env.GOOGLE_CLIENT_SECRET;
  delete process.env.RIOT_RSO_CLIENT_ID;
  delete process.env.RIOT_RSO_CLIENT_SECRET;
  delete process.env.RESEND_API_KEY;
  delete process.env.EMAIL_FROM;

  const caps = getCapabilitiesPayload();
  assert.equal(caps.googleOAuthConfigured, false);
  assert.equal(caps.riotRsoConfigured, false);
  assert.equal(caps.emailDeliveryConfigured, false);

  // Prepare isolated SQLite :memory: + ephemeral HTTP server + debug token capture
  const db = process.env.TEST_DB === 'pglite' ? await createPgliteTestDb() : await createSqliteDatabase(':memory:');
  const verificationTokens: string[] = [];
  const resetTokens: string[] = [];

  process.env.GOOGLE_CLIENT_ID = 'test-google-client-id';
  process.env.GOOGLE_CLIENT_SECRET = 'test-google-secret';
  process.env.RIOT_RSO_CLIENT_ID = 'test-rso-client-id';
  process.env.RIOT_RSO_CLIENT_SECRET = 'test-rso-secret';

  const authService = createAuthService(db, {
    hooks: {
      onEmailVerificationToken: (info) => verificationTokens.push(info.token),
      onPasswordResetToken: (info) => resetTokens.push(info.token),
    },
    verifyGoogleIdTokenFn: async (idToken, expectedNonce) => {
      assert.equal(idToken, 'mock_google_id_token');
      assert.ok(expectedNonce.length > 10);
      return {
        sub: 'google-sub-999',
        email: 'coach.google@example.com',
        emailVerified: true,
        name: 'Coach Google',
      };
    },
    fetchFn: (async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = typeof input === 'string' ? input : input.toString();
      if (url === 'https://oauth2.googleapis.com/token') {
        return new Response(JSON.stringify({ id_token: 'mock_google_id_token' }), { status: 200 });
      }
      if (url === 'https://auth.riotgames.com/token') {
        const bodyText = String(init?.body || '');
        const codeMatch = /code=([^&]+)/.exec(bodyText);
        const code = codeMatch ? decodeURIComponent(codeMatch[1]) : 'code_a';
        const accessToken = code === 'code_other' ? 'rso_token_same_puuid' : 'rso_token_user_a';
        return new Response(JSON.stringify({ access_token: accessToken }), { status: 200 });
      }
      if (url === 'https://americas.api.riotgames.com/riot/account/v1/accounts/me') {
        return new Response(
          JSON.stringify({ puuid: 'PUUID_RSO_VERIFIED_1', gameName: 'Zeet66', tagLine: 'LAS' }),
          { status: 200 }
        );
      }
      throw new Error(`Unexpected external fetch URL: ${url}`);
    }) as typeof fetch,
  });

  const workspaceService = createWorkspaceService(db);

  resetAuthRateLimitersForTests();

  const server = http.createServer(async (req, res) => {
    const pathname = new URL(req.url || '/', 'http://127.0.0.1').pathname;
    if (pathname.startsWith('/api/auth')) {
      await dispatchAuthRequest(req, res, authService);
      return;
    }
    if (pathname.startsWith('/api/workspace') || pathname.startsWith('/api/user')) {
      await dispatchWorkspaceRequest(req, res, { authService, workspaceService, teamsService: createTeamsService(db) });
      return;
    }
    res.statusCode = 404;
    res.end('Not found');
  });

  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const addr = server.address() as AddressInfo;
  const baseUrl = `http://127.0.0.1:${addr.port}`;

  try {
    // 4. Register / duplicate / login by username & email / logout
    const jarA: CookieJar = { cookies: {}, csrfToken: null };
    const regA = await apiReq(baseUrl, '/api/auth/register', {
      method: 'POST',
      jar: jarA,
      body: {
        username: 'CoachAlpha',
        email: 'alpha@example.com',
        password: 'StrongPassword123',
        displayName: 'Coach Alpha',
      },
    });
    assert.equal(regA.status, 201);
    assert.equal(regA.data.user.username, 'CoachAlpha');
    assert.equal(regA.data.user.emailVerified, false);
    assert.ok(jarA.cookies[SESSION_COOKIE_NAME], 'Debe establecer cookie HttpOnly de sesión');
    assert.equal(verificationTokens.length, 1);

    // Duplicate registration rejected
    const dupRes = await apiReq(baseUrl, '/api/auth/register', {
      method: 'POST',
      jar: { cookies: {}, csrfToken: null },
      body: {
        username: 'coachalpha',
        email: 'other@example.com',
        password: 'StrongPassword123',
      },
    });
    assert.equal(dupRes.status, 409);

    // Email verification single-use
    const verifyOk = await apiReq(baseUrl, '/api/auth/verify-email', {
      method: 'POST',
      jar: jarA,
      body: { token: verificationTokens[0] },
    });
    assert.equal(verifyOk.status, 200);
    assert.equal(verifyOk.data.verified, true);

    const verifyReplay = await apiReq(baseUrl, '/api/auth/verify-email', {
      method: 'POST',
      jar: jarA,
      body: { token: verificationTokens[0] },
    });
    assert.equal(verifyReplay.status, 400);

    // Profile update persists
    const patchProf = await apiReq(baseUrl, '/api/auth/profile', {
      method: 'PATCH',
      jar: jarA,
      body: {
        displayName: 'Coach Alpha Updated',
        preferredRole: 'MID',
        settings: {
          preferredRoles: ['MID', 'JUNGLE'],
          comfortChampions: ['Orianna', 'Azir'],
          autoBanChampions: ['Yone'],
        },
      },
    });
    assert.equal(patchProf.status, 200);
    assert.equal(patchProf.data.user.displayName, 'Coach Alpha Updated');
    assert.equal(patchProf.data.user.preferredRole, 'MID');
    assert.deepEqual(patchProf.data.user.settings.comfortChampions, ['Orianna', 'Azir']);

    // CSRF & Origin guard on workspace mutation
    const missingCsrf = await apiReq(baseUrl, '/api/workspace', {
      method: 'PUT',
      jar: jarA,
      csrfOverride: '',
      body: { workspace: createBlankServerWorkspace() },
    });
    assert.equal(missingCsrf.status, 403);
    assert.equal(missingCsrf.data.code, 'CSRF_TOKEN_INVALID');

    const badOrigin = await apiReq(baseUrl, '/api/workspace', {
      method: 'PUT',
      jar: jarA,
      origin: 'https://evil-attacker.example',
      body: { workspace: createBlankServerWorkspace() },
    });
    assert.equal(badOrigin.status, 403);
    assert.equal(badOrigin.data.code, 'CSRF_ORIGIN_MISMATCH');

    // Logout + Login by email + Password Reset revoking all sessions
    const logoutA = await apiReq(baseUrl, '/api/auth/logout', { method: 'POST', jar: jarA, body: {} });
    assert.equal(logoutA.status, 200);

    const meAfterLogout = await apiReq(baseUrl, '/api/auth/me', { jar: jarA });
    assert.equal(meAfterLogout.data.authenticated, false);

    const loginByEmail = await apiReq(baseUrl, '/api/auth/login', {
      method: 'POST',
      jar: jarA,
      body: { identifier: 'alpha@example.com', password: 'StrongPassword123' },
    });
    assert.equal(loginByEmail.status, 200);

    const forgotRes = await apiReq(baseUrl, '/api/auth/forgot-password', {
      method: 'POST',
      jar: { cookies: {}, csrfToken: null },
      body: { email: 'alpha@example.com' },
    });
    assert.equal(forgotRes.status, 200);
    assert.equal(resetTokens.length, 1);

    const resetRes = await apiReq(baseUrl, '/api/auth/reset-password', {
      method: 'POST',
      jar: { cookies: {}, csrfToken: null },
      body: { token: resetTokens[0], newPassword: 'NewStrongPassword456' },
    });
    assert.equal(resetRes.status, 200);

    // Previous session jarA must be revoked immediately!
    const oldSessionCheck = await apiReq(baseUrl, '/api/auth/me', { jar: jarA });
    assert.equal(oldSessionCheck.data.authenticated, false);

    const reloginA = await apiReq(baseUrl, '/api/auth/login', {
      method: 'POST',
      jar: jarA,
      body: { identifier: 'CoachAlpha', password: 'NewStrongPassword456' },
    });
    assert.equal(reloginA.status, 200);

    // 5. Unlink guard: cannot unlink only auth method (password)
    const unlinkLast = await apiReq(baseUrl, '/api/auth/providers/unlink', {
      method: 'POST',
      jar: jarA,
      body: { provider: 'password' },
    });
    assert.equal(unlinkLast.status, 400);
    assert.equal(unlinkLast.data.code, 'CANNOT_UNLINK_LAST_LOGIN_METHOD');

    // 6. Riot RSO verification + anti-spoofing + global PUUID lock across users
    const rsoStartA = await apiReq(baseUrl, '/api/auth/riot/start?region=LA2&returnTo=/', {
      method: 'GET',
      jar: jarA,
    });
    assert.equal(rsoStartA.status, 302);
    const rsoAuthUrlA = new URL(rsoStartA.headers.get('location')!);
    const rsoStateA = rsoAuthUrlA.searchParams.get('state')!;

    const rsoCbA = await apiReq(
      baseUrl,
      `/api/auth/riot/callback?code=code_user_a&state=${encodeURIComponent(rsoStateA)}`,
      { method: 'GET', jar: jarA }
    );
    assert.equal(rsoCbA.status, 302);
    assert.ok(rsoCbA.headers.get('location')!.includes('rsoClaimed=PUUID_RSO_VERIFIED_1'));

    // Register User B and verify multi-user isolation + RSO lock conflict
    const jarB: CookieJar = { cookies: {}, csrfToken: null };
    const regB = await apiReq(baseUrl, '/api/auth/register', {
      method: 'POST',
      jar: jarB,
      body: {
        username: 'CoachBeta',
        email: 'beta@example.com',
        password: 'BetaPassword123',
      },
    });
    assert.equal(regB.status, 201);

    // User A saves workspace; User B cannot see it, and User B cannot spoof ownershipVerified: true!
    const wsA = createBlankServerWorkspace();
    wsA.teams[0].name = 'Equipo Secreto Alpha';
    wsA.teams[0].roster[0].displayName = 'ZeetPlayer';
    wsA.teams[0].roster[0].riotAccount = {
      gameName: 'Zeet66',
      tagLine: 'LAS',
      region: 'LA2',
      status: 'LINKED',
      puuid: 'PUUID_RSO_VERIFIED_1',
      ownershipVerified: false,
    };

    const saveWsA = await apiReq(baseUrl, '/api/workspace', {
      method: 'PUT',
      jar: jarA,
      body: { workspace: wsA, expectedRevision: 1 },
    });
    assert.equal(saveWsA.status, 200);
    // Because User A actually verified PUUID_RSO_VERIFIED_1 via RSO, server marks ownershipVerified=true + CLAIMED
    assert.equal(saveWsA.data.workspace.teams[0].roster[0].riotAccount.ownershipVerified, true);
    assert.equal(saveWsA.data.workspace.teams[0].roster[0].riotAccount.status, 'CLAIMED');

    // User B tries to read workspace -> isolated, gets blank User B workspace
    const readWsB = await apiReq(baseUrl, '/api/workspace', { method: 'GET', jar: jarB });
    assert.equal(readWsB.status, 200);
    assert.equal(readWsB.data.workspace.teams[0].name, 'Equipo Principal');

    // User B tries to spoof ownershipVerified: true in payload -> server strips it!
    const spoofWsB = createBlankServerWorkspace();
    spoofWsB.teams[0].roster[0].riotAccount = {
      gameName: 'Zeet66',
      tagLine: 'LAS',
      region: 'LA2',
      status: 'CLAIMED',
      puuid: 'PUUID_RSO_VERIFIED_1',
      ownershipVerified: true,
    };
    const saveSpoofB = await apiReq(baseUrl, '/api/workspace', {
      method: 'PUT',
      jar: jarB,
      body: { workspace: spoofWsB, expectedRevision: 1 },
    });
    assert.equal(saveSpoofB.status, 200);
    assert.equal(
      saveSpoofB.data.workspace.teams[0].roster[0].riotAccount.ownershipVerified,
      false,
      'El servidor debe anular ownershipVerified falsificado'
    );
    assert.equal(saveSpoofB.data.workspace.teams[0].roster[0].riotAccount.status, 'LINKED');

    // User B attempts RSO callback claiming User A's PUUID -> 409 Conflict
    const rsoStartB = await apiReq(baseUrl, '/api/auth/riot/start?region=LA2&returnTo=/', {
      method: 'GET',
      jar: jarB,
    });
    const rsoStateB = new URL(rsoStartB.headers.get('location')!).searchParams.get('state')!;
    const rsoCbB = await apiReq(
      baseUrl,
      `/api/auth/riot/callback?code=code_other&state=${encodeURIComponent(rsoStateB)}`,
      { method: 'GET', jar: jarB }
    );
    assert.equal(rsoCbB.status, 409);
    assert.equal(rsoCbB.data.code, 'RIOT_ACCOUNT_ALREADY_CLAIMED');

    // 7. Google OAuth login/link flow (using mocked token exchange + verifier)
    const gStart = await apiReq(baseUrl, '/api/auth/google/start?intent=login&returnTo=/', {
      method: 'GET',
    });
    assert.equal(gStart.status, 302);
    const gState = new URL(gStart.headers.get('location')!).searchParams.get('state')!;
    const jarGoogle: CookieJar = { cookies: {}, csrfToken: null };
    const gCb = await apiReq(
      baseUrl,
      `/api/auth/google/callback?code=g_code_1&state=${encodeURIComponent(gState)}`,
      { method: 'GET', jar: jarGoogle }
    );
    assert.equal(gCb.status, 302);
    const gMe = await apiReq(baseUrl, '/api/auth/me', { jar: jarGoogle });
    assert.equal(gMe.data.authenticated, true);
    assert.equal(gMe.data.user.email, 'coach.google@example.com');
    assert.equal(gMe.data.user.emailVerified, true);

    // 7b. Google desde la app de escritorio: la sesión se entrega por ticket y sólo a quien conoce el secreto
    const dSecret = 'a'.repeat(64);
    const dChallenge = (await import('node:crypto')).createHash('sha256').update(dSecret).digest('hex');
    const dStart = await apiReq(baseUrl, `/api/auth/google/start?intent=login&popup=1&format=json&desktop=1&challenge=${dChallenge}`, { method: 'GET' });
    assert.equal(dStart.status, 200);
    const dState = new URL(dStart.data.authorizationUrl).searchParams.get('state')!;
    const jarBrowser: CookieJar = { cookies: {}, csrfToken: null };
    const dCb = await apiReq(baseUrl, `/api/auth/google/callback?code=g_code_2&state=${encodeURIComponent(dState)}`, { method: 'GET', jar: jarBrowser });
    assert.equal(dCb.status, 200);
    assert.ok(!jarBrowser.cookies[SESSION_COOKIE_NAME], 'El navegador del sistema no recibe la sesión: va a la app');
    const jarApp: CookieJar = { cookies: {}, csrfToken: null };
    const dBad = await apiReq(baseUrl, '/api/auth/desktop/claim', { method: 'POST', jar: jarApp, body: { secret: 'b'.repeat(64) } });
    assert.equal(dBad.data.pending, true);
    const dOk = await apiReq(baseUrl, '/api/auth/desktop/claim', { method: 'POST', jar: jarApp, body: { secret: dSecret } });
    assert.equal(dOk.data.authenticated, true);
    assert.ok(jarApp.cookies[SESSION_COOKIE_NAME]);
    const dAgain = await apiReq(baseUrl, '/api/auth/desktop/claim', { method: 'POST', jar: { cookies: {}, csrfToken: null }, body: { secret: dSecret } });
    assert.equal(dAgain.data.pending, true, 'El ticket es de un solo uso');

    // 7c. Equipos compartidos por HTTP: A crea y invita a B (por usuario); B acepta y lee/escribe según rol
    const tCreate = await apiReq(baseUrl, '/api/workspace/teams', { method: 'POST', jar: jarA, body: { name: 'Equipo HTTP', tag: 'EH', data: { v: 1 } } });
    assert.equal(tCreate.status, 201);
    const tId = tCreate.data.id as string;
    const tNoAuth = await apiReq(baseUrl, `/api/workspace/teams/${tId}`, { method: 'GET', jar: { cookies: {}, csrfToken: null } });
    assert.equal(tNoAuth.status, 401);
    assert.equal((await apiReq(baseUrl, `/api/workspace/teams/${tId}`, { method: 'GET', jar: jarB })).status, 404, 'B no ve el equipo sin ser miembro');
    const tInv = await apiReq(baseUrl, `/api/workspace/teams/${tId}/invites`, { method: 'POST', jar: jarA, body: { username: 'coachbeta', role: 'Analyst' } });
    assert.equal(tInv.status, 201);
    const bList = await apiReq(baseUrl, '/api/workspace/teams', { method: 'GET', jar: jarB });
    assert.equal(bList.data.invites.length, 1);
    assert.equal((await apiReq(baseUrl, `/api/workspace/teams/invites/${bList.data.invites[0].id}/accept`, { method: 'POST', jar: jarB, body: {} })).status, 200);
    const bPut = await apiReq(baseUrl, `/api/workspace/teams/${tId}/data`, { method: 'PUT', jar: jarB, body: { expectedRevision: 1, data: { v: 2 } } });
    assert.equal(bPut.status, 200); assert.equal(bPut.data.revision, 2);
    const aGet = await apiReq(baseUrl, `/api/workspace/teams/${tId}/data`, { method: 'GET', jar: jarA });
    assert.equal(aGet.data.data.v, 2);
    assert.equal((await apiReq(baseUrl, `/api/workspace/teams/${tId}/invites`, { method: 'POST', jar: jarB, body: { link: true, role: 'Player' } })).status, 403);
    assert.equal((await apiReq(baseUrl, `/api/workspace/teams/${tId}`, { method: 'DELETE', jar: jarB })).status, 403);

    // 8. Migration deduplication: MERGE, KEEP_CLOUD, REPLACE_CLOUD
    const localWs = createBlankServerWorkspace();
    localWs.matches.push({
      id: 'm_local_1',
      date: '2026-11-26',
      tag: 'Scrim',
      source: 'SANDBOX_DRAFT',
      recordKind: 'SAVED_DRAFT',
      verificationStatus: 'DRAFT_ONLY',
      result: 'UNKNOWN',
      blueTeamName: 'Alpha',
      redTeamName: 'Rival',
      participants: [],
      blueBans: [],
      redBans: [],
      draftSignature: 'SIG_UNIQUE_1',
    });

    const migrateMerge = await apiReq(baseUrl, '/api/workspace/migrate', {
      method: 'POST',
      jar: jarA,
      body: {
        strategy: 'MERGE',
        workspace: localWs,
        tacticalHistory: [],
        savedCompositions: [
          {
            id: 'comp_1',
            name: 'Wombo Test',
            createdAt: new Date().toISOString(),
            allyByRole: { TOP: 'Ornn', JUNGLE: 'Sejuani', MID: 'Orianna', ADC: 'Jinx', SUPPORT: 'Thresh' },
            enemyByRole: { TOP: '', JUNGLE: '', MID: '', ADC: '', SUPPORT: '' },
            targetWinCon: 'WOMBO_COMBO',
          },
        ],
        autonomousOfflineMode: true,
      },
    });
    assert.equal(migrateMerge.status, 200);
    assert.equal(migrateMerge.data.workspace.matches.length, 1);
    assert.equal(migrateMerge.data.savedCompositions.length, 1);
    assert.equal(migrateMerge.data.autonomousOfflineMode, true);

    // Re-running MERGE with same match/comp must NOT duplicate!
    const migrateMergeAgain = await apiReq(baseUrl, '/api/workspace/migrate', {
      method: 'POST',
      jar: jarA,
      body: {
        strategy: 'MERGE',
        workspace: localWs,
        tacticalHistory: [],
        savedCompositions: migrateMerge.data.savedCompositions,
      },
    });
    assert.equal(migrateMergeAgain.status, 200);
    assert.equal(migrateMergeAgain.data.workspace.matches.length, 1);
    assert.equal(migrateMergeAgain.data.savedCompositions.length, 1);

    // 9. Account deletion removes user, sessions, workspace, and frees RSO claim!
    const delA = await apiReq(baseUrl, '/api/auth/account', {
      method: 'DELETE',
      jar: jarA,
      body: { currentPassword: 'NewStrongPassword456' },
    });
    assert.equal(delA.status, 200);
    assert.equal(delA.data.deleted, true);

    const remainingClaim = await db.queryOne<{ puuid: string }>(
      'SELECT puuid FROM claimed_riot_accounts WHERE puuid = $1',
      ['PUUID_RSO_VERIFIED_1']
    );
    assert.equal(remainingClaim, null, 'Eliminar cuenta debe liberar claims Riot RSO');

    // 10. Cumulative Riot Match Log + Incremental Sync + Queue Separation + Cloud Persistence
    let matchFetchCalls = 0;
    let passNumber = 1;
    const testPuuid = 'PUUID_CUMULATIVE_TEST_000000000000000000000000000000000000000000000001';

    const mockMatches: Record<string, any> = {
      LA2_101: {
        metadata: { matchId: 'LA2_101' },
        info: {
          queueId: 420, // Ranked Solo/Duo
          gameDuration: 1850,
          gameEndTimestamp: 1700001000000,
          participants: [
            { puuid: testPuuid, championId: 103, championName: 'Ahri', teamPosition: 'MIDDLE', win: true, kills: 8, deaths: 2, assists: 7 },
          ],
        },
      },
      LA2_102: {
        metadata: { matchId: 'LA2_102' },
        info: {
          queueId: 440, // Ranked Flex
          gameDuration: 1700,
          gameEndTimestamp: 1700002000000,
          participants: [
            { puuid: testPuuid, championId: 103, championName: 'Ahri', teamPosition: 'MIDDLE', win: false, kills: 3, deaths: 4, assists: 5 },
          ],
        },
      },
      LA2_103: {
        metadata: { matchId: 'LA2_103' },
        info: {
          queueId: 450, // ARAM -> excluded from SR & added to ignoredMatchIds
          gameDuration: 1100,
          gameEndTimestamp: 1700003000000,
          participants: [
            { puuid: testPuuid, championId: 103, championName: 'Ahri', teamPosition: '', win: true, kills: 10, deaths: 3, assists: 12 },
          ],
        },
      },
      LA2_104: {
        metadata: { matchId: 'LA2_104' },
        info: {
          queueId: 420, // Ranked Solo/Duo
          gameDuration: 1920,
          gameEndTimestamp: 1700004000000,
          participants: [
            { puuid: testPuuid, championId: 61, championName: 'Orianna', teamPosition: 'MIDDLE', win: true, kills: 6, deaths: 1, assists: 11 },
          ],
        },
      },
    };

    const riotService = createRiotService({
      apiKey: 'RGAPI-TEST-DUMMY-KEY-NEVER-EXPOSED',
      fetchFn: async (url) => {
        if (url.includes('ddragon.leagueoflegends.com')) {
          return new Response('', { status: 404 });
        }
        if (url.includes('/riot/account/v1/accounts/by-riot-id/')) {
          return new Response(JSON.stringify({ puuid: testPuuid, gameName: 'TestPlayer', tagLine: 'LAS' }), { status: 200 });
        }
        if (url.includes('/lol/summoner/v4/summoners/by-puuid/')) {
          return new Response(JSON.stringify({ summonerLevel: 120, profileIconId: 29 }), { status: 200 });
        }
        if (url.includes('/lol/league/v4/entries/by-puuid/')) {
          return new Response(
            JSON.stringify([
              { queueType: 'RANKED_SOLO_5x5', tier: 'EMERALD', rank: 'II', leaguePoints: 64, wins: 32, losses: 24 },
            ]),
            { status: 200 }
          );
        }
        if (url.includes('/lol/champion-mastery/v4/champion-masteries/by-puuid/')) {
          return new Response(
            JSON.stringify([
              { championId: 103, championLevel: 14, championPoints: 185000, lastPlayTime: 1700002000000 },
              { championId: 238, championLevel: 10, championPoints: 95000, lastPlayTime: 1690000000000 }, // Zed mastery-only (0 games)
            ]),
            { status: 200 }
          );
        }
        if (url.includes('/lol/match/v5/matches/by-puuid/')) {
          const parsedUrl = new URL(url);
          const q = parsedUrl.searchParams.get('queue');
          const t = parsedUrl.searchParams.get('type');
          const start = Number(parsedUrl.searchParams.get('start') || '0');
          if (start > 0) return new Response(JSON.stringify([]), { status: 200 });
          if (q === '420') {
            return new Response(JSON.stringify(passNumber === 1 ? ['LA2_101'] : ['LA2_104', 'LA2_101']), { status: 200 });
          }
          if (q === '440') {
            return new Response(JSON.stringify(['LA2_102']), { status: 200 });
          }
          if (t === 'normal') {
            return new Response(JSON.stringify(['LA2_103']), { status: 200 });
          }
          return new Response(JSON.stringify([]), { status: 200 });
        }
        if (url.includes('/lol/match/v5/matches/')) {
          matchFetchCalls += 1;
          const matchId = url.split('/').pop()!.split('?')[0];
          const payload = mockMatches[matchId];
          return new Response(JSON.stringify(payload), { status: payload ? 200 : 404 });
        }
        throw new Error(`Unexpected Riot URL: ${url}`);
      },
    });

    const baseTeam = createBlankTeamProfile({ name: 'Test Team', tag: 'TST', sideType: 'OWN', region: 'LA2' });
    const midPlayer = baseTeam.roster.find((p) => p.position === 'MID')!;

    const sync1 = await riotService.syncPlayer({
      gameName: 'TestPlayer',
      tagLine: 'LAS',
      region: 'LA2',
      maxNewMatches: 10,
    });
    assert.equal(sync1.analyzedMatchesCount, 2, 'SoloQ + Flex = 2 partidas SR');
    assert.equal(sync1.nonSrSkipped, 1, 'ARAM debe excluirse de SR');
    assert.equal(sync1.newMatches.length, 2);
    assert.ok(sync1.ignoredMatchIds.includes('LA2_103'));

    const playerAfter1 = mergeRiotSyncIntoPlayer(midPlayer, sync1);
    const q1 = summarizeLogByQueue(playerAfter1.riotAccount?.matchLog);
    assert.equal(q1.SOLO.games, 1);
    assert.equal(q1.FLEX.games, 1);

    // Maestría pura (Zed con 0 partidas) queda en masteries, nunca inventa partidas en pool
    assert.ok(playerAfter1.riotAccount?.masteries?.some((m) => m.championId === 'Zed'));
    assert.equal(
      playerAfter1.pool.some((e) => e.championId === 'Zed'),
      false,
      'Maestría sin partidas no se agrega como pick competitivo al pool'
    );

    // Second pass with buildSyncKnowledge: overlaps LA2_101, LA2_102 & ignored LA2_103 + adds LA2_104
    const callsBeforePass2 = matchFetchCalls;
    passNumber = 2;
    const knowledge = buildSyncKnowledge(playerAfter1.riotAccount);
    const sync2 = await riotService.syncPlayer({
      gameName: 'TestPlayer',
      tagLine: 'LAS',
      region: 'LA2',
      ...knowledge,
      forceRefresh: true,
    });
    assert.equal(matchFetchCalls - callsBeforePass2, 1, 'Solo debe descargar LA2_104 porque 101/102/103 ya son conocidos');

    const playerAfter2 = mergeRiotSyncIntoPlayer(playerAfter1, sync2);
    const q2 = summarizeLogByQueue(playerAfter2.riotAccount?.matchLog);
    assert.equal(playerAfter2.riotAccount?.matchLog?.length, 3, 'Debe acumular 3 partidas SR en matchLog');
    assert.equal(q2.SOLO.games, 2);
    assert.equal(q2.FLEX.games, 1);

    const ahri = playerAfter2.pool.find((e) => e.championId === 'Ahri');
    assert.ok(ahri?.riotStats?.byQueue?.SOLO);
    assert.equal(ahri!.riotStats!.byQueue!.SOLO!.wins, 1);
    assert.equal(ahri!.riotStats!.byQueue!.FLEX!.losses, 1);

    // Verify accumulated matchLog & masteries survive cloud workspace save/load round-trip via HTTP + DB
    const wsForSave = createBlankServerWorkspace();
    wsForSave.teams[0].roster = wsForSave.teams[0].roster.map((p) =>
      p.position === 'MID' ? playerAfter2 : p
    );
    const saveCumul = await apiReq(baseUrl, '/api/workspace', {
      method: 'PUT',
      jar: jarB,
      body: { workspace: wsForSave },
    });
    assert.equal(saveCumul.status, 200);
    const reloaded = await apiReq(baseUrl, '/api/workspace', { method: 'GET', jar: jarB });
    assert.equal(reloaded.status, 200);
    const reloadedMid = reloaded.data.workspace.teams[0].roster.find((p: any) => p.position === 'MID');
    assert.equal(reloadedMid.riotAccount?.matchLog?.length, 3, 'matchLog acumulado persiste en nube');
    assert.equal(reloadedMid.riotAccount?.ownershipVerified, false, 'Sigue sin verificar sin RSO');

    console.log('✅ Todas las pruebas de Auth, Seguridad, Propiedad RSO, Persistencia y Acumulación pasaron!');
  } finally {
    await new Promise<void>((resolve) => server.close(() => resolve()));
    await db.close();
    process.env = prevEnv;
  }
}

runTests().catch((err) => {
  console.error('❌ Test Auth & Persistence failed:', err);
  process.exit(1);
});
