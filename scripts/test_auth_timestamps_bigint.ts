/**
 * Regresión: "value 1795758847365 is out of range for type integer" en /api/auth/google/start.
 * Usa PGlite (PostgreSQL real en WASM) para reproducir el desbordamiento de int4 y validar la migración 2
 * sobre (a) una base nueva y (b) una base v1 existente con datos, ejecutándola dos veces (idempotencia).
 * NO prueba contra Neon ni contra Google real.
 */
import assert from 'node:assert/strict';
import { PGlite } from '@electric-sql/pglite';
import { MIGRATIONS, runMigrations, type SqlExecutor } from '../server/db/migrations';

const TS = 1795758847365; // valor exacto reportado en producción (ms)

function exec(db: PGlite): SqlExecutor {
  return {
    async query<T = Record<string, unknown>>(sql: string, params: unknown[] = []): Promise<T[]> {
      return (await db.query(sql, params)).rows as T[];
    },
    async queryOne<T = Record<string, unknown>>(sql: string, params: unknown[] = []): Promise<T | null> {
      return ((await db.query(sql, params)).rows[0] as T | undefined) ?? null;
    },
    async execute(sql: string, params: unknown[] = []) {
      const r = await db.query(sql, params);
      return { rowCount: r.affectedRows ?? 0 };
    },
  };
}

const insertState = `INSERT INTO oauth_states (state_hash, provider, intent, user_id, code_verifier, nonce, return_to, created_at, expires_at)
  VALUES ($1,'GOOGLE','LOGIN',NULL,'v','n','/',$2,$3)`;

async function main() {
  // 1) Reproduce el fallo con el esquema v1 (solo migración 1).
  const old = new PGlite();
  const ex0 = exec(old);
  await ex0.execute(`CREATE TABLE schema_migrations (version INTEGER PRIMARY KEY, name TEXT NOT NULL, applied_at TEXT NOT NULL)`);
  for (const s of MIGRATIONS[0].statements) await ex0.execute(s);
  await ex0.execute(`INSERT INTO schema_migrations VALUES (1,'initial','x')`);
  await assert.rejects(() => ex0.execute(insertState, ['h0', TS, TS + 600000]), /out of range for type integer/);
  console.log('PASS  esquema v1 reproduce "out of range for type integer" con 1795758847365');

  // 1b) Datos existentes (usuario + sesión + token) deben sobrevivir a la migración.
  await ex0.execute(`INSERT INTO users (id, username, username_lower, email, email_lower, email_verified, display_name, settings_json, created_at, updated_at) VALUES ('u1','a','a','a@x.com','a@x.com',0,'a','{}','t','t')`);
  await ex0.execute(`INSERT INTO sessions (id,user_id,token_hash,csrf_secret,created_at,expires_at,last_seen_at) VALUES ('s1','u1','th','c',1000,2000000000,1000)`);

  // 2) Migración sobre base existente, dos veces (idempotente).
  await runMigrations(ex0, 'postgres');
  await runMigrations(ex0, 'postgres');
  await ex0.execute(insertState, ['h1', TS, TS + 600000]);
  await ex0.execute(`INSERT INTO sessions (id,user_id,token_hash,csrf_secret,created_at,expires_at,last_seen_at,revoked_at) VALUES ('s2','u1','th2','c',$1,$2,$1,$1)`, [TS, TS + 2592000000]);
  await ex0.execute(`INSERT INTO verification_tokens (id,user_id,purpose,token_hash,created_at,expires_at,used_at) VALUES ('v1','u1','EMAIL_VERIFY','vh',$1,$2,$1)`, [TS, TS + 1]);
  const kept = await ex0.queryOne<{ id: string }>(`SELECT id FROM sessions WHERE id='s1'`);
  assert.equal(kept?.id, 's1');
  const row = await ex0.queryOne<{ expires_at: string }>(`SELECT expires_at FROM oauth_states WHERE state_hash='h1'`);
  assert.equal(Number(row!.expires_at), TS + 600000);
  console.log('PASS  migración 2 sobre base existente: acepta ms, conserva filas, es idempotente');

  // 3) Base nueva.
  const fresh = new PGlite();
  const ex1 = exec(fresh);
  await runMigrations(ex1, 'postgres');
  await ex1.execute(insertState, ['h2', TS, TS + 600000]);
  const vers = await ex1.query<{ version: number }>(`SELECT version FROM schema_migrations ORDER BY version`);
  assert.deepEqual(vers.map((v) => Number(v.version)), MIGRATIONS.map((m) => m.version));
  console.log('PASS  base nueva: migraciones 1..N aplican y aceptan 1795758847365');
  await old.close(); await fresh.close();
}
main().catch((e) => { console.error(e); process.exit(1); });
