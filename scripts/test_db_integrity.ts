/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * Pruebas de integridad de base de datos, migraciones idempotentes (SQLite + PostgreSQL/PGlite),
 * índices de rendimiento, atomicidad de transacciones y consumo concurrente de estados OAuth.
 */

import assert from 'node:assert/strict';
import {
  createSqliteDatabase,
  translatePgParamsToSqlite,
  type SqlDatabase,
} from '../server/db/client';
import { MIGRATIONS, runMigrations, type SqlExecutor } from '../server/db/migrations';
import { createAuthService, AuthError } from '../server/auth/service';

async function createPgliteDb(): Promise<SqlDatabase> {
  const { PGlite } = await import('@electric-sql/pglite');
  const pg = new PGlite({ parsers: { 20: (v: string) => v } });
  const mk = (c: { query: (sql: string, params?: unknown[]) => Promise<any> }): SqlExecutor => ({
    async query(sql, params = []) {
      return (await c.query(sql, params)).rows as any[];
    },
    async queryOne(sql, params = []) {
      return ((await c.query(sql, params)).rows[0] as any) ?? null;
    },
    async execute(sql, params = []) {
      const r = await c.query(sql, params);
      return { rowCount: r.affectedRows ?? 0 };
    },
  });
  const root = mk(pg as any);
  await runMigrations(root, 'postgres');
  return {
    mode: 'POSTGRESQL',
    ...root,
    async transaction(fn) {
      return pg.transaction(async (tx) => fn(mk(tx as any)));
    },
    async close() {
      await pg.close();
    },
  };
}

function testParamTranslator(): void {
  const simple = translatePgParamsToSqlite(
    "SELECT * FROM users WHERE id = $1 AND email_lower = $2 AND note = '$1 ''literal$2''' AND id2 = $1",
    ['u_1', 'a@b.com']
  );
  assert.equal(
    simple.sql,
    "SELECT * FROM users WHERE id = ? AND email_lower = ? AND note = '$1 ''literal$2''' AND id2 = ?"
  );
  assert.deepEqual(simple.values, ['u_1', 'a@b.com', 'u_1']);

  const missingParam = translatePgParamsToSqlite('SELECT $1, $3', ['only-one']);
  assert.equal(missingParam.sql, 'SELECT ?, ?');
  assert.deepEqual(missingParam.values, ['only-one', null]);
}

async function verifyExpectedIndexes(db: SqlDatabase, dialect: 'sqlite' | 'postgres'): Promise<void> {
  const expectedIndexes = [
    'idx_auth_identities_user_id',
    'idx_sessions_user_id',
    'idx_sessions_expires_at',
    'idx_verification_tokens_user_id',
    'idx_claimed_riot_owner',
    'idx_riot_matches_puuid_end',
    'idx_verification_tokens_user_purpose',
    'idx_verification_tokens_expires_at',
    'idx_oauth_states_expires_at',
    'idx_oauth_states_user_id',
    'idx_sessions_user_revoked',
    'idx_riot_matches_puuid_queue',
  ];

  if (dialect === 'sqlite') {
    const rows = await db.query<{ name: string }>(
      `SELECT name FROM sqlite_master WHERE type = 'index' AND name NOT LIKE 'sqlite_%'`
    );
    const names = new Set(rows.map((r) => r.name));
    for (const idx of expectedIndexes) {
      assert.ok(names.has(idx), `Falta índice SQLite esperado: ${idx}`);
    }
  } else {
    const rows = await db.query<{ indexname: string }>(
      `SELECT indexname FROM pg_indexes WHERE schemaname = 'public'`
    );
    const names = new Set(rows.map((r) => r.indexname));
    for (const idx of expectedIndexes) {
      assert.ok(names.has(idx), `Falta índice PostgreSQL esperado: ${idx}`);
    }
  }
}

async function verifyMigrationsAndRollback(
  db: SqlDatabase,
  dialect: 'sqlite' | 'postgres'
): Promise<void> {
  // Idempotencia de migraciones repetidas
  await runMigrations(db, dialect);
  await runMigrations(db, dialect);

  const migs = await db.query<{ version: number; name: string }>(
    'SELECT version, name FROM schema_migrations ORDER BY version ASC'
  );
  assert.equal(migs.length, MIGRATIONS.length);
  assert.deepEqual(
    migs.map((m) => Number(m.version)),
    MIGRATIONS.map((m) => m.version)
  );

  await verifyExpectedIndexes(db, dialect);

  // Rollback transaccional: fallo a mitad de transacción no debe persistir filas
  const nowIso = new Date().toISOString();
  await assert.rejects(
    async () => {
      await db.transaction(async (tx) => {
        await tx.execute(
          `INSERT INTO users (
            id, username, username_lower, email, email_lower,
            email_verified, display_name, settings_json, created_at, updated_at
          ) VALUES ($1, $2, $3, $4, $5, 0, $6, '{}', $7, $8)`,
          ['usr_rollback', 'rollbackuser', 'rollbackuser', 'rb@test.local', 'rb@test.local', 'RB', nowIso, nowIso]
        );
        throw new Error('SIMULATED_TX_FAILURE');
      });
    },
    /SIMULATED_TX_FAILURE/
  );

  const rolledBack = await db.queryOne('SELECT id FROM users WHERE id = $1', ['usr_rollback']);
  assert.equal(rolledBack, null, `Rollback falló en ${dialect}`);

  // Transacciones concurrentes no deben chocar entre sí (mutex SQLite / pool Postgres)
  await Promise.all([
    db.transaction(async (tx) => {
      await tx.execute('SELECT 1');
    }),
    db.transaction(async (tx) => {
      await tx.execute('SELECT 1');
    }),
  ]);
}

async function verifyOAuthStateSingleUseAndConcurrency(db: SqlDatabase): Promise<void> {
  const prevId = process.env.GOOGLE_CLIENT_ID;
  const prevSecret = process.env.GOOGLE_CLIENT_SECRET;
  process.env.GOOGLE_CLIENT_ID = 'test-google-client-id';
  process.env.GOOGLE_CLIENT_SECRET = 'test-google-client-secret';

  try {
    let currentNonce = '';
    const fetchMock: typeof fetch = async (input, init) => {
      const url = typeof input === 'string' ? input : input.toString();
      if (url === 'https://oauth2.googleapis.com/token') {
        const bodyParams = new URLSearchParams(String(init?.body || ''));
        const code = bodyParams.get('code');
        assert.ok(code && code.startsWith('code-'));
        return new Response(JSON.stringify({ id_token: `mock-id-token:${currentNonce}` }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        });
      }
      throw new Error(`Unexpected fetch URL: ${url}`);
    };

    const auth = createAuthService(db, {
      fetchFn: fetchMock,
      verifyGoogleIdTokenFn: async (idToken, expectedNonce) => {
        assert.equal(idToken, `mock-id-token:${expectedNonce}`);
        return {
          sub: 'google-sub-race-1',
          email: 'race@draftmaster.local',
          emailVerified: true,
          name: 'Race Tester',
        };
      },
    });
    const started = await auth.startGoogleOAuth({
      intent: 'login',
      baseUrl: 'http://localhost:3111',
      popup: true,
    });
    const authUrl = new URL(started.authorizationUrl);
    const state = authUrl.searchParams.get('state')!;
    currentNonce = authUrl.searchParams.get('nonce')!;
    assert.ok(state && currentNonce);

    // Dos callbacks concurrentes con el mismo state: exactamente uno puede consumirlo
    const results = await Promise.allSettled([
      auth.completeGoogleOAuth({
        code: 'code-1',
        state,
        baseUrl: 'http://localhost:3111',
      }),
      auth.completeGoogleOAuth({
        code: 'code-2',
        state,
        baseUrl: 'http://localhost:3111',
      }),
    ]);

    const fulfilled = results.filter((r) => r.status === 'fulfilled');
    const rejected = results.filter((r): r is PromiseRejectedResult => r.status === 'rejected');
    assert.equal(fulfilled.length, 1, 'Solo una ejecución OAuth debe poder consumir el state');
    assert.equal(rejected.length, 1, 'La segunda ejecución concurrente debe rechazarse');
    assert.ok(rejected[0].reason instanceof AuthError);
    assert.equal(rejected[0].reason.code, 'OAUTH_STATE_INVALID');

    // Replay posterior también falla con OAUTH_STATE_INVALID
    await assert.rejects(
      () =>
        auth.completeGoogleOAuth({
          code: 'code-3',
          state,
          baseUrl: 'http://localhost:3111',
        }),
      (err: unknown) => err instanceof AuthError && err.code === 'OAUTH_STATE_INVALID'
    );
  } finally {
    if (prevId === undefined) delete process.env.GOOGLE_CLIENT_ID;
    else process.env.GOOGLE_CLIENT_ID = prevId;
    if (prevSecret === undefined) delete process.env.GOOGLE_CLIENT_SECRET;
    else process.env.GOOGLE_CLIENT_SECRET = prevSecret;
  }
}

async function verifyPartialUpgradeFromV1OnSqlite(): Promise<void> {
  const sqlite = await createSqliteDatabase(':memory:');
  try {
    // Simulamos una base vieja marcada solo hasta v1 y borramos un índice v3 para verificar re-aplicación v3
    await sqlite.execute('DROP INDEX IF EXISTS idx_riot_matches_puuid_queue');
    await sqlite.execute('DELETE FROM schema_migrations WHERE version >= 2');
    await runMigrations(sqlite, 'sqlite');
    await verifyExpectedIndexes(sqlite, 'sqlite');
    const row = await sqlite.queryOne<{ version: number }>(
      'SELECT version FROM schema_migrations WHERE version = 3'
    );
    assert.equal(Number(row?.version), 3);
  } finally {
    await sqlite.close();
  }
}

async function main(): Promise<void> {
  testParamTranslator();

  const sqlite = await createSqliteDatabase(':memory:');
  try {
    await verifyMigrationsAndRollback(sqlite, 'sqlite');
    await verifyOAuthStateSingleUseAndConcurrency(sqlite);
  } finally {
    await sqlite.close();
  }

  await verifyPartialUpgradeFromV1OnSqlite();

  const pg = await createPgliteDb();
  try {
    await verifyMigrationsAndRollback(pg, 'postgres');
    await verifyOAuthStateSingleUseAndConcurrency(pg);
  } finally {
    await pg.close();
  }

  console.log('✓ Integridad de base de datos, migraciones v1->v3, índices, rollback y OAuth atómico OK (SQLite + PGlite)');
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
