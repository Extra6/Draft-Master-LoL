/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * Pruebas unitarias y HTTP de observabilidad:
 *  - GET /api/health (OK con DB real SQLite/mock y 503 degradado si falla SELECT 1)
 *  - POST /api/client-errors (validación, redacción de secretos/PII, 413/400 y rate-limit 429)
 *  - Registro estructurado JSON sin secretos ni emails
 */

import assert from 'node:assert/strict';
import http from 'node:http';
import type { AddressInfo } from 'node:net';
import { createSqliteDatabase, type SqlDatabase } from '../server/db/client';
import {
  dispatchClientErrorRequest,
  dispatchHealthRequest,
  logStructured,
  resetClientErrorRateLimiterForTests,
  setStructuredLogSinkForTests,
  type StructuredLogRecord,
} from '../server/observability';

async function main(): Promise<void> {
  process.env.DM_SILENT_LOGS = '1';
  const capturedLogs: StructuredLogRecord[] = [];
  setStructuredLogSinkForTests((r) => capturedLogs.push(r));

  const sqlite = await createSqliteDatabase(':memory:');
  const fakeBrokenDb: SqlDatabase = {
    mode: 'POSTGRESQL',
    async query() {
      throw new Error('postgres://user:secretpass@host:5432/db connection refused');
    },
    async queryOne() {
      throw new Error('postgres://user:secretpass@host:5432/db connection refused');
    },
    async execute() {
      throw new Error('connection refused');
    },
    async transaction() {
      throw new Error('connection refused');
    },
    async close() {},
  };

  let activeDb: SqlDatabase = sqlite;

  const server = http.createServer(async (req, res) => {
    const pathname = (req.url || '/').split('?')[0];
    if (pathname === '/api/health') {
      await dispatchHealthRequest(req, res, { db: activeDb, skipDbResolve: true, version: 'test-v1' });
      return;
    }
    if (pathname === '/api/client-errors') {
      await dispatchClientErrorRequest(req, res);
      return;
    }
    res.statusCode = 404;
    res.end();
  });

  await new Promise<void>((r) => server.listen(0, '127.0.0.1', r));
  const { port } = server.address() as AddressInfo;
  const base = `http://127.0.0.1:${port}`;

  try {
    // 1. Health OK
    const healthOk = await fetch(`${base}/api/health`);
    assert.equal(healthOk.status, 200);
    assert.equal(healthOk.headers.get('cache-control'), 'no-store');
    const okJson = (await healthOk.json()) as any;
    assert.equal(okJson.ok, true);
    assert.equal(okJson.status, 'healthy');
    assert.equal(okJson.version, 'test-v1');
    assert.equal(okJson.database.status, 'ok');
    assert.ok(typeof okJson.database.latencyMs === 'number');

    // 2. Health degraded cuando la DB falla (sin filtrar URLs ni secretos)
    activeDb = fakeBrokenDb;
    const healthFail = await fetch(`${base}/api/health`);
    assert.equal(healthFail.status, 503);
    const failText = await healthFail.text();
    assert.ok(!failText.includes('secretpass') && !failText.includes('postgres://'));
    const failJson = JSON.parse(failText) as any;
    assert.equal(failJson.ok, false);
    assert.equal(failJson.status, 'degraded');
    assert.equal(failJson.database.status, 'error');

    // 3. Log estructurado redacta secretos, tokens Bearer y correos
    capturedLogs.length = 0;
    logStructured({
      level: 'warn',
      event: 'test_redaction',
      message: 'Token RGAPI-abc-12345 user@example.com Bearer supersecret.jwt.token',
      meta: { db: 'postgres://u:p@db.neon.tech/app' },
    });
    assert.equal(capturedLogs.length, 1);
    const serialized = JSON.stringify(capturedLogs[0]);
    assert.ok(!serialized.includes('RGAPI-abc-12345'));
    assert.ok(!serialized.includes('user@example.com'));
    assert.ok(!serialized.includes('supersecret.jwt.token'));
    assert.ok(!serialized.includes('db.neon.tech'));

    // 4. POST /api/client-errors validación y aceptación
    resetClientErrorRateLimiterForTests();
    const badType = await fetch(`${base}/api/client-errors`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ type: 'hack', message: 'boom' }),
    });
    assert.equal(badType.status, 400);

    const badSize = await fetch(`${base}/api/client-errors`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ type: 'error', message: 'a'.repeat(18 * 1024) }),
    });
    assert.equal(badSize.status, 413);

    capturedLogs.length = 0;
    const accepted = await fetch(`${base}/api/client-errors`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        type: 'unhandledrejection',
        message: 'Falló request para coach@team.org con RGAPI-leak-999',
        route: '/sandbox',
        line: 42,
      }),
    });
    assert.equal(accepted.status, 202);
    const acceptedJson = (await accepted.json()) as any;
    assert.equal(acceptedJson.accepted, true);
    assert.equal(capturedLogs.length, 1);
    assert.equal(capturedLogs[0].event, 'client_error');
    const logLine = JSON.stringify(capturedLogs[0]);
    assert.ok(!logLine.includes('coach@team.org'));
    assert.ok(!logLine.includes('RGAPI-leak-999'));

    // 5. Rate-limit en POST /api/client-errors
    let got429 = false;
    for (let i = 0; i < 25; i++) {
      const r = await fetch(`${base}/api/client-errors`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ type: 'error', message: `err ${i}` }),
      });
      if (r.status === 429) {
        got429 = true;
        break;
      }
    }
    assert.equal(got429, true, 'Debe aplicar rate-limit 429 a /api/client-errors');
  } finally {
    setStructuredLogSinkForTests(null);
    delete process.env.DM_SILENT_LOGS;
    server.close();
    await sqlite.close();
  }

  console.log('✓ Observabilidad (/api/health, /api/client-errors, redacción y rate-limit) OK');
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
