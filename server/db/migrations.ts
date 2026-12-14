/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * Migraciones idempotentes compatibles con PostgreSQL 15+ y SQLite (Node 22 node:sqlite).
 * Evita sintaxis propietaria para garantizar paridad exacta entre local y producción.
 */

export interface SqlExecutor {
  query<T extends object = Record<string, unknown>>(
    sql: string,
    params?: unknown[]
  ): Promise<T[]>;
  queryOne<T extends object = Record<string, unknown>>(
    sql: string,
    params?: unknown[]
  ): Promise<T | null>;
  execute(sql: string, params?: unknown[]): Promise<{ rowCount: number }>;
}

interface MigrationDef {
  version: number;
  name: string;
  statements: string[];
  /** Solo se ejecuta en ese motor (SQLite no soporta ALTER COLUMN TYPE; su INTEGER ya es de 64 bits). */
  only?: SqlDialect;
}

export type SqlDialect = 'postgres' | 'sqlite';

export const MIGRATIONS: MigrationDef[] = [
  {
    version: 1,
    name: 'initial_accounts_sessions_workspace_riot',
    statements: [
      `CREATE TABLE IF NOT EXISTS users (
        id TEXT PRIMARY KEY,
        username TEXT NOT NULL,
        username_lower TEXT NOT NULL UNIQUE,
        email TEXT NOT NULL,
        email_lower TEXT NOT NULL UNIQUE,
        email_verified INTEGER NOT NULL DEFAULT 0,
        display_name TEXT NOT NULL DEFAULT '',
        avatar_url TEXT,
        preferred_role TEXT,
        password_hash TEXT,
        settings_json TEXT NOT NULL DEFAULT '{}',
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL
      )`,
      `CREATE TABLE IF NOT EXISTS auth_identities (
        id TEXT PRIMARY KEY,
        user_id TEXT NOT NULL,
        provider TEXT NOT NULL,
        provider_subject TEXT NOT NULL,
        provider_email TEXT,
        provider_display TEXT,
        linked_at TEXT NOT NULL,
        FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
        UNIQUE (provider, provider_subject)
      )`,
      `CREATE INDEX IF NOT EXISTS idx_auth_identities_user_id ON auth_identities (user_id)`,
      `CREATE TABLE IF NOT EXISTS sessions (
        id TEXT PRIMARY KEY,
        user_id TEXT NOT NULL,
        token_hash TEXT NOT NULL UNIQUE,
        csrf_secret TEXT NOT NULL,
        user_agent TEXT,
        ip_hash TEXT,
        created_at INTEGER NOT NULL,
        expires_at INTEGER NOT NULL,
        last_seen_at INTEGER NOT NULL,
        revoked_at INTEGER,
        FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
      )`,
      `CREATE INDEX IF NOT EXISTS idx_sessions_user_id ON sessions (user_id)`,
      `CREATE INDEX IF NOT EXISTS idx_sessions_expires_at ON sessions (expires_at)`,
      `CREATE TABLE IF NOT EXISTS verification_tokens (
        id TEXT PRIMARY KEY,
        user_id TEXT NOT NULL,
        purpose TEXT NOT NULL,
        token_hash TEXT NOT NULL UNIQUE,
        target_email TEXT,
        created_at INTEGER NOT NULL,
        expires_at INTEGER NOT NULL,
        used_at INTEGER,
        FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
      )`,
      `CREATE INDEX IF NOT EXISTS idx_verification_tokens_user_id ON verification_tokens (user_id)`,
      `CREATE TABLE IF NOT EXISTS oauth_states (
        state_hash TEXT PRIMARY KEY,
        provider TEXT NOT NULL,
        intent TEXT NOT NULL,
        user_id TEXT,
        code_verifier TEXT NOT NULL,
        nonce TEXT NOT NULL,
        return_to TEXT NOT NULL DEFAULT '/',
        created_at INTEGER NOT NULL,
        expires_at INTEGER NOT NULL
      )`,
      `CREATE TABLE IF NOT EXISTS user_workspaces (
        user_id TEXT PRIMARY KEY,
        workspace_json TEXT NOT NULL DEFAULT '{}',
        tactical_history_json TEXT NOT NULL DEFAULT '[]',
        saved_compositions_json TEXT NOT NULL DEFAULT '[]',
        autonomous_offline_mode INTEGER NOT NULL DEFAULT 0,
        revision INTEGER NOT NULL DEFAULT 1,
        updated_at TEXT NOT NULL,
        FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
      )`,
      `CREATE TABLE IF NOT EXISTS claimed_riot_accounts (
        puuid TEXT PRIMARY KEY,
        owner_user_id TEXT NOT NULL,
        game_name TEXT NOT NULL,
        tag_line TEXT NOT NULL,
        region TEXT NOT NULL,
        ownership_verified INTEGER NOT NULL DEFAULT 0,
        verification_method TEXT NOT NULL,
        verified_at TEXT,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL,
        FOREIGN KEY (owner_user_id) REFERENCES users(id) ON DELETE CASCADE
      )`,
      `CREATE INDEX IF NOT EXISTS idx_claimed_riot_owner ON claimed_riot_accounts (owner_user_id)`,
      `CREATE TABLE IF NOT EXISTS riot_player_profiles (
        puuid TEXT PRIMARY KEY,
        game_name TEXT NOT NULL,
        tag_line TEXT NOT NULL,
        region TEXT NOT NULL,
        summoner_level INTEGER,
        profile_icon_id INTEGER,
        ranked_json TEXT,
        masteries_json TEXT,
        last_synced_at TEXT NOT NULL,
        updated_at TEXT NOT NULL
      )`,
      `CREATE TABLE IF NOT EXISTS riot_player_matches (
        puuid TEXT NOT NULL,
        match_id TEXT NOT NULL,
        region TEXT NOT NULL,
        queue_id INTEGER NOT NULL,
        queue_category TEXT NOT NULL,
        champion_id TEXT NOT NULL,
        numeric_champion_id INTEGER NOT NULL,
        role TEXT,
        win INTEGER NOT NULL,
        kills INTEGER NOT NULL DEFAULT 0,
        deaths INTEGER NOT NULL DEFAULT 0,
        assists INTEGER NOT NULL DEFAULT 0,
        duration_sec INTEGER NOT NULL DEFAULT 0,
        game_end_ms BIGINT NOT NULL,
        downloaded_at TEXT NOT NULL,
        PRIMARY KEY (puuid, match_id)
      )`,
      `CREATE INDEX IF NOT EXISTS idx_riot_matches_puuid_end ON riot_player_matches (puuid, game_end_ms DESC)`,
    ],
  },
  {
    version: 2,
    name: 'auth_timestamps_bigint',
    only: 'postgres',
    // Estas columnas guardan epoch en MILISEGUNDOS (Date.now() ~1.79e12), que desborda INTEGER (int4, máx 2.147e9).
    // ALTER ... TYPE BIGINT es idempotente y conserva todas las filas existentes.
    statements: [
      `ALTER TABLE sessions ALTER COLUMN created_at TYPE BIGINT, ALTER COLUMN expires_at TYPE BIGINT, ALTER COLUMN last_seen_at TYPE BIGINT, ALTER COLUMN revoked_at TYPE BIGINT`,
      `ALTER TABLE verification_tokens ALTER COLUMN created_at TYPE BIGINT, ALTER COLUMN expires_at TYPE BIGINT, ALTER COLUMN used_at TYPE BIGINT`,
      `ALTER TABLE oauth_states ALTER COLUMN created_at TYPE BIGINT, ALTER COLUMN expires_at TYPE BIGINT`,
    ],
  },
  {
    version: 3,
    name: 'auth_and_riot_query_indexes',
    statements: [
      `CREATE INDEX IF NOT EXISTS idx_verification_tokens_user_purpose ON verification_tokens (user_id, purpose, used_at)`,
      `CREATE INDEX IF NOT EXISTS idx_verification_tokens_expires_at ON verification_tokens (expires_at)`,
      `CREATE INDEX IF NOT EXISTS idx_oauth_states_expires_at ON oauth_states (expires_at)`,
      `CREATE INDEX IF NOT EXISTS idx_oauth_states_user_id ON oauth_states (user_id)`,
      `CREATE INDEX IF NOT EXISTS idx_sessions_user_revoked ON sessions (user_id, revoked_at)`,
      `CREATE INDEX IF NOT EXISTS idx_riot_matches_puuid_queue ON riot_player_matches (puuid, queue_category, game_end_ms DESC)`,
    ],
  },
  {
    // Entrega de sesión a la app de escritorio tras iniciar con Google en el navegador del sistema.
    version: 4,
    name: 'desktop_login_tickets',
    statements: [
      `CREATE TABLE IF NOT EXISTS desktop_login_tickets (
        challenge_hash TEXT PRIMARY KEY,
        user_id TEXT NOT NULL,
        session_token TEXT NOT NULL,
        csrf_secret TEXT NOT NULL,
        created_at BIGINT NOT NULL,
        expires_at BIGINT NOT NULL
      )`,
      `CREATE INDEX IF NOT EXISTS idx_desktop_login_tickets_expires_at ON desktop_login_tickets (expires_at)`,
    ],
  },
  {
    // Equipos compartidos entre cuentas: membresías con rol, invitaciones (por usuario o por código) y datos sincronizados.
    version: 5,
    name: 'shared_teams',
    statements: [
      `CREATE TABLE IF NOT EXISTS shared_teams (
        id TEXT PRIMARY KEY,
        name TEXT NOT NULL,
        tag TEXT NOT NULL DEFAULT '',
        region TEXT NOT NULL DEFAULT 'LA2',
        owner_user_id TEXT NOT NULL,
        data_json TEXT NOT NULL DEFAULT '{}',
        revision INTEGER NOT NULL DEFAULT 1,
        created_at BIGINT NOT NULL,
        updated_at BIGINT NOT NULL
      )`,
      `CREATE TABLE IF NOT EXISTS shared_team_members (
        team_id TEXT NOT NULL,
        user_id TEXT NOT NULL,
        role TEXT NOT NULL,
        joined_at BIGINT NOT NULL,
        PRIMARY KEY (team_id, user_id)
      )`,
      `CREATE INDEX IF NOT EXISTS idx_shared_team_members_user ON shared_team_members (user_id)`,
      `CREATE TABLE IF NOT EXISTS shared_team_invites (
        id TEXT PRIMARY KEY,
        team_id TEXT NOT NULL,
        invited_by TEXT NOT NULL,
        target_user_id TEXT,
        code TEXT,
        role TEXT NOT NULL,
        status TEXT NOT NULL DEFAULT 'PENDING',
        created_at BIGINT NOT NULL,
        expires_at BIGINT NOT NULL
      )`,
      `CREATE INDEX IF NOT EXISTS idx_shared_team_invites_team ON shared_team_invites (team_id)`,
      `CREATE INDEX IF NOT EXISTS idx_shared_team_invites_target ON shared_team_invites (target_user_id)`,
      `CREATE INDEX IF NOT EXISTS idx_shared_team_invites_code ON shared_team_invites (code)`,
    ],
  },
  {
    // Actividad, comentarios y asistencia (RSVP) de equipos compartidos.
    version: 6,
    name: 'shared_team_activity_comments_rsvp',
    statements: [
      `CREATE TABLE IF NOT EXISTS shared_team_activity (
        id TEXT PRIMARY KEY,
        team_id TEXT NOT NULL,
        user_id TEXT NOT NULL,
        kind TEXT NOT NULL,
        detail TEXT NOT NULL DEFAULT '',
        created_at BIGINT NOT NULL
      )`,
      `CREATE INDEX IF NOT EXISTS idx_shared_team_activity_team ON shared_team_activity (team_id, created_at DESC)`,
      `CREATE TABLE IF NOT EXISTS shared_team_comments (
        id TEXT PRIMARY KEY,
        team_id TEXT NOT NULL,
        scope TEXT NOT NULL DEFAULT 'TEAM',
        user_id TEXT NOT NULL,
        body TEXT NOT NULL,
        created_at BIGINT NOT NULL
      )`,
      `CREATE INDEX IF NOT EXISTS idx_shared_team_comments_team ON shared_team_comments (team_id, scope, created_at DESC)`,
      `CREATE TABLE IF NOT EXISTS shared_team_rsvps (
        team_id TEXT NOT NULL,
        event_id TEXT NOT NULL,
        user_id TEXT NOT NULL,
        status TEXT NOT NULL,
        updated_at BIGINT NOT NULL,
        PRIMARY KEY (team_id, event_id, user_id)
      )`,
    ],
  },
];

export async function runMigrations(db: SqlExecutor, dialect: SqlDialect = 'sqlite'): Promise<void> {
  await db.execute(
    `CREATE TABLE IF NOT EXISTS schema_migrations (
      version INTEGER PRIMARY KEY,
      name TEXT NOT NULL,
      applied_at TEXT NOT NULL
    )`
  );

  const appliedRows = await db.query<{ version: number }>(
    'SELECT version FROM schema_migrations'
  );
  const applied = new Set(appliedRows.map((r) => Number(r.version)));

  for (const mig of MIGRATIONS) {
    if (applied.has(mig.version)) continue;
    if (mig.only && mig.only !== dialect) {
      // Se registra como aplicada para mantener el historial alineado entre motores.
      await db.execute(
        `INSERT INTO schema_migrations (version, name, applied_at) VALUES ($1, $2, $3) ON CONFLICT (version) DO NOTHING`,
        [mig.version, mig.name, new Date().toISOString()]
      );
      continue;
    }
    for (const stmt of mig.statements) {
      await db.execute(stmt);
    }
    await db.execute(
      `INSERT INTO schema_migrations (version, name, applied_at)
       VALUES ($1, $2, $3)
       ON CONFLICT (version) DO NOTHING`,
      [mig.version, mig.name, new Date().toISOString()]
    );
  }
}
