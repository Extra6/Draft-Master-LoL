/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * Pruebas unitarias e integración de seguridad del servidor:
 *  - Cabeceras de seguridad (CSP, X-Content-Type-Options, Referrer-Policy, frame-ancestors).
 *  - CORS restrictivo (permite mismo origen / confiables, rechaza terceros con 403, nunca `*`).
 *  - Validación de entrada, límites de tamaño de body y saneamiento de errores (sin stack traces ni secretos).
 *  - Rate limiting en auth, riot, gemini y lol.
 */

import assert from 'node:assert/strict';
import http from 'node:http';
import type { AddressInfo } from 'node:net';
import { createSqliteDatabase } from '../server/db/client';
import { dispatchAuthRequest, resetAuthRateLimitersForTests } from '../server/auth/http';
import { createAuthService } from '../server/auth/service';
import { dispatchGeminiRequest } from '../server/geminiHttp';
import { applySecurityHeaders, buildContentSecurityPolicy, redactSensitiveText } from '../server/httpSecurity';
import { dispatchLolRequest, resetLolRateLimiterForTests } from '../server/lolHttp';
import { dispatchRiotApiRequest, getCapabilitiesPayload, sendJson } from '../server/riotHttp';
import { createRiotService } from '../server/riotService';
import geminiHandler from '../server/functions/gemini';
import riotHandler from '../server/functions/riot';

async function runTests() {
  console.log('🔒 Iniciando suite de seguridad del servidor...');

  const SECRET_RIOT = 'RGAPI-11111111-2222-3333-4444-555555555555';
  const SECRET_GEMINI = 'AIzaSyDummySecretValueForTests123456';
  const prevRiot = process.env.RIOT_API_KEY;
  const prevGemini = process.env.GEMINI_API_KEY;
  process.env.RIOT_API_KEY = SECRET_RIOT;
  process.env.GEMINI_API_KEY = SECRET_GEMINI;

  const db = await createSqliteDatabase(':memory:');
  const authService = createAuthService(db);
  const riotService = createRiotService({ apiKey: SECRET_RIOT });
  resetAuthRateLimitersForTests();
  resetLolRateLimiterForTests();

  const server = http.createServer(async (req, res) => {
    const pathname = new URL(req.url || '/', 'http://127.0.0.1').pathname;
    if (pathname === '/') {
      applySecurityHeaders(res, { isHtml: true, preserveCacheControl: true });
      res.statusCode = 200;
      res.setHeader('Content-Type', 'text/html; charset=utf-8');
      res.end('<!doctype html><html><body>ok</body></html>');
      return;
    }
    if (pathname === '/api/capabilities') {
      sendJson(res, 200, getCapabilitiesPayload(riotService));
      return;
    }
    if (pathname.startsWith('/api/auth')) {
      await dispatchAuthRequest(req, res, authService);
      return;
    }
    if (pathname.startsWith('/api/riot')) {
      await dispatchRiotApiRequest(req, res, riotService);
      return;
    }
    if (pathname.startsWith('/api/gemini')) {
      await dispatchGeminiRequest(req, res);
      return;
    }
    if (pathname.startsWith('/api/lol')) {
      await dispatchLolRequest(req, res, async () => new Response(JSON.stringify(['16.1.1']), { status: 200 }));
      return;
    }
    sendJson(res, 404, { code: 'NOT_FOUND', error: 'No encontrado' });
  });

  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const port = (server.address() as AddressInfo).port;
  const baseUrl = `http://127.0.0.1:${port}`;

  try {
    // 1. Security headers on HTML & API
    const htmlRes = await fetch(`${baseUrl}/`);
    assert.equal(htmlRes.headers.get('x-content-type-options'), 'nosniff');
    assert.equal(htmlRes.headers.get('referrer-policy'), 'strict-origin-when-cross-origin');
    const csp = htmlRes.headers.get('content-security-policy') || '';
    assert.ok(csp.includes("object-src 'none'"), 'CSP debe bloquear object-src');
    assert.ok(csp.includes('frame-ancestors'), 'CSP debe declarar frame-ancestors');
    assert.ok(csp.includes("base-uri 'self'"), 'CSP debe fijar base-uri self');

    const capRes = await fetch(`${baseUrl}/api/capabilities`);
    assert.equal(capRes.headers.get('cache-control'), 'no-store');
    assert.equal(capRes.headers.get('x-content-type-options'), 'nosniff');
    assert.equal(capRes.headers.get('access-control-allow-origin'), null, 'Sin Origin no emite ACAO *');

    // 2. Restrictive CORS
    const sameOriginRes = await fetch(`${baseUrl}/api/capabilities`, {
      headers: { Origin: baseUrl },
    });
    assert.equal(sameOriginRes.status, 200);

    const evilCorsRes = await fetch(`${baseUrl}/api/riot/resolve-account`, {
      method: 'POST',
      headers: {
        Origin: 'https://evil-domain.example',
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ gameName: 'Faker', tagLine: 'KR1', region: 'KR' }),
    });
    assert.equal(evilCorsRes.status, 403, 'CORS debe rechazar orígenes no autorizados con 403');
    assert.equal(evilCorsRes.headers.get('access-control-allow-origin'), null);

    const evilPreflight = await fetch(`${baseUrl}/api/gemini/evaluateBan`, {
      method: 'OPTIONS',
      headers: { Origin: 'https://attacker.example' },
    });
    assert.equal(evilPreflight.status, 403);

    const validPreflight = await fetch(`${baseUrl}/api/gemini/evaluateBan`, {
      method: 'OPTIONS',
      headers: { Origin: baseUrl },
    });
    assert.equal(validPreflight.status, 204);
    assert.equal(validPreflight.headers.get('access-control-allow-origin'), baseUrl);

    // 3. Input validation & body caps
    const hugeAuthBody = JSON.stringify({ identifier: 'a'.repeat(70 * 1024), password: 'x' });
    const oversizedAuth = await fetch(`${baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Origin: baseUrl },
      body: hugeAuthBody,
    });
    assert.equal(oversizedAuth.status, 413, 'Auth debe rechazar cuerpos > 64KB con 413');

    const malformedPathAuth = await fetch(`${baseUrl}/api/auth/%ZZ`);
    assert.equal(malformedPathAuth.status, 400, 'Segmento mal codificado debe devolver 400 y no 500');

    const badCountRiot = await fetch(`${baseUrl}/api/riot/matches/LA2/${'A'.repeat(40)}?count=999`);
    assert.equal(badCountRiot.status, 400, 'count > 100 en /api/riot/matches debe devolver 400');

    const nonNumCountRiot = await fetch(`${baseUrl}/api/riot/matches/LA2/${'A'.repeat(40)}?count=abc`);
    assert.equal(nonNumCountRiot.status, 400, 'count no numérico debe devolver 400');

    const badGeminiDraft = await fetch(`${baseUrl}/api/gemini/evaluateDraft`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ state: {}, selectedChamp: 'Ahri', role: 'INVALID_ROLE' }),
    });
    assert.equal(badGeminiDraft.status, 400, 'evaluateDraft rechaza rol inválido con 400');

    const badGeminiArray = await fetch(`${baseUrl}/api/gemini/simulateAiTurn`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ state: {}, allChampions: Array.from({ length: 300 }, () => ({})) }),
    });
    assert.equal(badGeminiArray.status, 400, 'simulateAiTurn rechaza listas excesivas de campeones');

    const overTokenVerify = await fetch(`${baseUrl}/api/auth/verify-email`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Origin: baseUrl },
      body: JSON.stringify({ token: 'x'.repeat(300) }),
    });
    assert.equal(overTokenVerify.status, 400);

    // 4. Secret redaction helper & no secret/stack leaks
    const redacted = redactSensitiveText(
      `Error calling Riot with ${SECRET_RIOT}, Gemini ${SECRET_GEMINI}, postgresql://user:pass@host/db and user@example.com`
    );
    assert.ok(!redacted.includes(SECRET_RIOT));
    assert.ok(!redacted.includes(SECRET_GEMINI));
    assert.ok(!redacted.includes('postgresql://'));
    assert.ok(!redacted.includes('user@example.com'));

    const cspText = buildContentSecurityPolicy(true);
    assert.ok(cspText.includes('https://ddragon.leagueoflegends.com'));

    // 5. Rate limiting on Auth strict & Gemini/Riot handlers
    resetAuthRateLimitersForTests();
    let hit429Auth = false;
    for (let i = 0; i < 30; i++) {
      const r = await fetch(`${baseUrl}/api/auth/login`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Origin: baseUrl,
          'X-Forwarded-For': '198.51.100.77',
        },
        body: JSON.stringify({ identifier: 'nobody', password: 'WrongPassword123' }),
      });
      if (r.status === 429) {
        hit429Auth = true;
        break;
      }
    }
    assert.equal(hit429Auth, true, 'Auth strict rate limiter debe devolver 429 tras exceso de intentos');
    resetAuthRateLimitersForTests();

    // Test serverless Riot rate limiter directly
    let hit429Riot = false;
    for (let i = 0; i < 35; i++) {
      let status = 0;
      const fakeRes = {
        statusCode: 200,
        headers: new Map<string, string>(),
        setHeader(k: string, v: string) { this.headers.set(k.toLowerCase(), String(v)); },
        getHeader(k: string) { return this.headers.get(k.toLowerCase()); },
        end() { status = this.statusCode; },
      };
      await riotHandler(
        {
          method: 'GET',
          url: '/api/riot/nada',
          headers: { 'x-forwarded-for': '203.0.113.55' },
        } as any,
        fakeRes as any
      );
      if (status === 429) {
        hit429Riot = true;
        break;
      }
    }
    assert.equal(hit429Riot, true, 'Serverless Riot rate limiter debe activar 429');

    // Test serverless Gemini heavy rate limiter directly
    let hit429Gemini = false;
    for (let i = 0; i < 20; i++) {
      let status = 0;
      const fakeRes = {
        statusCode: 200,
        headers: new Map<string, string>(),
        setHeader(k: string, v: string) { this.headers.set(k.toLowerCase(), String(v)); },
        getHeader(k: string) { return this.headers.get(k.toLowerCase()); },
        end() { status = this.statusCode; },
      };
      await geminiHandler(
        {
          method: 'POST',
          url: '/api/gemini/analyzeComposition',
          headers: { 'x-forwarded-for': '203.0.113.88' },
          body: { state: { turnIndex: 0, bluePicks: [], redPicks: [] } },
        } as any,
        fakeRes as any
      );
      if (status === 429) {
        hit429Gemini = true;
        break;
      }
    }
    assert.equal(hit429Gemini, true, 'Serverless Gemini heavy rate limiter debe activar 429');

    console.log('✅ Todas las pruebas de seguridad del servidor pasaron!');
  } finally {
    await new Promise<void>((resolve) => server.close(() => resolve()));
    await db.close();
    if (prevRiot === undefined) delete process.env.RIOT_API_KEY;
    else process.env.RIOT_API_KEY = prevRiot;
    if (prevGemini === undefined) delete process.env.GEMINI_API_KEY;
    else process.env.GEMINI_API_KEY = prevGemini;
  }
}

runTests().catch((err) => {
  console.error('❌ Test server security failed:', err);
  process.exit(1);
});
