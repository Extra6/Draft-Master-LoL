/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * Adaptador SQL unificado para:
 *  - PostgreSQL (`pg`) en Vercel / producción cuando `DATABASE_URL` o `POSTGRES_URL` está definida.
 *  - SQLite nativo de Node 22 (`node:sqlite`) para desarrollo local y pruebas automatizadas.
 *
 * Nunca simula persistencia en Vercel si falta `DATABASE_URL`: en ese caso `getDatabase()`
 * devuelve `null` y `/api/capabilities` informa `databaseMode: 'UNCONFIGURED'`.
 */

import fs from 'node:fs';
import path from 'node:path';
import { Pool } from 'pg';
import { runMigrations, SqlExecutor } from './migrations';

export type { SqlExecutor };
export type DatabaseMode = 'POSTGRESQL' | 'LOCAL_SQLITE';

export interface SqlDatabase extends SqlExecutor {
  readonly mode: DatabaseMode;
  transaction<T>(fn: (tx: SqlExecutor) => Promise<T>): Promise<T>;
  close(): Promise<void>;
}

/**
 * Traduce placeholders `$1, $2...` (incluyendo referencias repetidas como `$1 ... $1`)
 * al formato posicional `?` de SQLite ignorando literales de string con comillas simples.
 */
export function translatePgParamsToSqlite(
  sql: string,
  params: unknown[] = []
): { sql: string; values: unknown[] } {
  const values: unknown[] = [];
  let out = '';
  let inSingleQuote = false;

  for (let i = 0; i < sql.length; i++) {
    const ch = sql[i];
    if (ch === "'") {
      out += ch;
      if (inSingleQuote && sql[i + 1] === "'") {
        out += "'";
        i++;
      } else {
        inSingleQuote = !inSingleQuote;
      }
      continue;
    }

    if (!inSingleQuote && ch === '$') {
      let j = i + 1;
      while (j < sql.length && sql[j] >= '0' && sql[j] <= '9') {
        j++;
      }
      if (j > i + 1) {
        const idx = Number(sql.slice(i + 1, j)) - 1;
        values.push(idx >= 0 && idx < params.length ? params[idx] : null);
        out += '?';
        i = j - 1;
        continue;
      }
    }

    out += ch;
  }

  return { sql: out, values };
}

function normalizeSqliteValue(v: unknown): string | number | bigint | Uint8Array | null {
  if (v === undefined || v === null) return null;
  if (typeof v === 'boolean') return v ? 1 : 0;
  if (typeof v === 'number' || typeof v === 'string' || typeof v === 'bigint') return v;
  if (v instanceof Uint8Array) return v;
  return JSON.stringify(v);
}

function resolvePostgresConnectionString(): string | null {
  const raw =
    process.env.DATABASE_URL ||
    process.env.POSTGRES_URL ||
    process.env.POSTGRES_PRISMA_URL ||
    '';
  const trimmed = raw.trim();
  return trimmed.length > 0 ? trimmed : null;
}

export function isVercelRuntime(): boolean {
  return process.env.VERCEL === '1' || process.env.VERCEL === 'true';
}

export async function createPostgresDatabase(connectionString: string): Promise<SqlDatabase> {
  const isLocalHost =
    connectionString.includes('localhost') ||
    connectionString.includes('127.0.0.1') ||
    connectionString.includes('sslmode=disable');

  const allowSelfSigned =
    process.env.PG_ALLOW_SELF_SIGNED_DB === 'true' ||
    connectionString.includes('sslmode=no-verify');

  const pool = new Pool({
    connectionString,
    max: isVercelRuntime() ? 3 : 8,
    idleTimeoutMillis: 15_000,
    connectionTimeoutMillis: 8_000,
    ssl: isLocalHost ? undefined : { rejectUnauthorized: !allowSelfSigned },
  });

  const execOn = (client: { query: Pool['query'] }): SqlExecutor => ({
    async query<T extends object>(sql: string, params: unknown[] = []): Promise<T[]> {
      const res = await client.query(sql, params);
      return res.rows as T[];
    },
    async queryOne<T extends object>(sql: string, params: unknown[] = []): Promise<T | null> {
      const res = await client.query(sql, params);
      return (res.rows[0] as T | undefined) ?? null;
    },
    async execute(sql: string, params: unknown[] = []): Promise<{ rowCount: number }> {
      const res = await client.query(sql, params);
      return { rowCount: res.rowCount ?? 0 };
    },
  });

  const root = execOn(pool);
  try {
    await runMigrations(root, 'postgres');
  } catch (err) {
    await pool.end().catch(() => {});
    throw err;
  }

  return {
    mode: 'POSTGRESQL',
    ...root,
    async transaction<T>(fn: (tx: SqlExecutor) => Promise<T>): Promise<T> {
      const client = await pool.connect();
      try {
        await client.query('BEGIN');
        const tx = execOn(client);
        const result = await fn(tx);
        await client.query('COMMIT');
        return result;
      } catch (err) {
        await client.query('ROLLBACK').catch(() => {});
        throw err;
      } finally {
        client.release();
      }
    },
    async close(): Promise<void> {
      await pool.end();
    },
  };
}

export async function createSqliteDatabase(filePath: string): Promise<SqlDatabase> {
  if (filePath !== ':memory:') {
    const dir = path.dirname(filePath);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
  }

  const sqliteSpec = 'node:sqlite';
  const { DatabaseSync } = (await import(sqliteSpec)) as typeof import('node:sqlite');
  const rawDb = new DatabaseSync(filePath);
  rawDb.exec('PRAGMA foreign_keys = ON;');
  if (filePath !== ':memory:') {
    rawDb.exec('PRAGMA journal_mode = WAL;');
    rawDb.exec('PRAGMA busy_timeout = 5000;');
  }

  const executor: SqlExecutor = {
    async query<T extends object>(sql: string, params: unknown[] = []): Promise<T[]> {
      const { sql: sqliteSql, values } = translatePgParamsToSqlite(sql, params);
      const stmt = rawDb.prepare(sqliteSql);
      const rows = stmt.all(...values.map(normalizeSqliteValue));
      return rows.map((row) => ({ ...(row as Record<string, unknown>) })) as T[];
    },
    async queryOne<T extends object>(sql: string, params: unknown[] = []): Promise<T | null> {
      const { sql: sqliteSql, values } = translatePgParamsToSqlite(sql, params);
      const stmt = rawDb.prepare(sqliteSql);
      const row = stmt.get(...values.map(normalizeSqliteValue));
      return row ? ({ ...(row as Record<string, unknown>) } as T) : null;
    },
    async execute(sql: string, params: unknown[] = []): Promise<{ rowCount: number }> {
      const { sql: sqliteSql, values } = translatePgParamsToSqlite(sql, params);
      const stmt = rawDb.prepare(sqliteSql);
      const info = stmt.run(...values.map(normalizeSqliteValue));
      return { rowCount: Number(info.changes ?? 0) };
    },
  };

  await runMigrations(executor, 'sqlite');

  let sqliteTxTail: Promise<void> = Promise.resolve();

  return {
    mode: 'LOCAL_SQLITE',
    ...executor,
    async transaction<T>(fn: (tx: SqlExecutor) => Promise<T>): Promise<T> {
      const prev = sqliteTxTail;
      let release!: () => void;
      sqliteTxTail = new Promise<void>((resolve) => {
        release = resolve;
      });
      await prev;
      rawDb.exec('BEGIN IMMEDIATE');
      try {
        const res = await fn(executor);
        rawDb.exec('COMMIT');
        return res;
      } catch (err) {
        try {
          rawDb.exec('ROLLBACK');
        } catch {
          // noop
        }
        throw err;
      } finally {
        release();
      }
    },
    async close(): Promise<void> {
      await sqliteTxTail.catch(() => {});
      rawDb.close();
    },
  };
}

let sharedDbPromise: Promise<SqlDatabase | null> | null = null;
let lastResolvedConfigKey: string | null = null;

export function getDatabaseConfigurationState(): {
  configured: boolean;
  mode: DatabaseMode | 'UNCONFIGURED';
} {
  const pgUrl = resolvePostgresConnectionString();
  if (pgUrl) {
    return { configured: true, mode: 'POSTGRESQL' };
  }
  if (isVercelRuntime()) {
    return { configured: false, mode: 'UNCONFIGURED' };
  }
  return { configured: true, mode: 'LOCAL_SQLITE' };
}

export async function getSharedDatabase(): Promise<SqlDatabase | null> {
  const pgUrl = resolvePostgresConnectionString();
  const sqlitePath =
    process.env.DRAFTMASTER_SQLITE_PATH ||
    path.join(process.cwd(), '.data', 'draftmaster.sqlite');

  const configKey = pgUrl
    ? `pg:${pgUrl}`
    : isVercelRuntime()
      ? 'vercel:unconfigured'
      : `sqlite:${sqlitePath}`;

  if (sharedDbPromise && lastResolvedConfigKey === configKey) {
    return sharedDbPromise;
  }

  lastResolvedConfigKey = configKey;
  sharedDbPromise = (async () => {
    if (pgUrl) {
      return createPostgresDatabase(pgUrl);
    }
    if (isVercelRuntime()) {
      return null;
    }
    return createSqliteDatabase(sqlitePath);
  })().catch((err) => {
    sharedDbPromise = null;
    throw err;
  });

  return sharedDbPromise;
}

export async function resetSharedDatabaseForTests(): Promise<void> {
  if (sharedDbPromise) {
    const db = await sharedDbPromise.catch(() => null);
    await db?.close().catch(() => {});
  }
  sharedDbPromise = null;
  lastResolvedConfigKey = null;
}
