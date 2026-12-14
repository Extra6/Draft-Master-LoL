// GENERADO por scripts/build_api.mjs desde server/functions/health.ts. No editar.

// server/db/client.ts
import fs from "node:fs";
import path from "node:path";
import { Pool } from "pg";

// server/db/migrations.ts
var MIGRATIONS = [
  {
    version: 1,
    name: "initial_accounts_sessions_workspace_riot",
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
      `CREATE INDEX IF NOT EXISTS idx_riot_matches_puuid_end ON riot_player_matches (puuid, game_end_ms DESC)`
    ]
  },
  {
    version: 2,
    name: "auth_timestamps_bigint",
    only: "postgres",
    // Estas columnas guardan epoch en MILISEGUNDOS (Date.now() ~1.79e12), que desborda INTEGER (int4, máx 2.147e9).
    // ALTER ... TYPE BIGINT es idempotente y conserva todas las filas existentes.
    statements: [
      `ALTER TABLE sessions ALTER COLUMN created_at TYPE BIGINT, ALTER COLUMN expires_at TYPE BIGINT, ALTER COLUMN last_seen_at TYPE BIGINT, ALTER COLUMN revoked_at TYPE BIGINT`,
      `ALTER TABLE verification_tokens ALTER COLUMN created_at TYPE BIGINT, ALTER COLUMN expires_at TYPE BIGINT, ALTER COLUMN used_at TYPE BIGINT`,
      `ALTER TABLE oauth_states ALTER COLUMN created_at TYPE BIGINT, ALTER COLUMN expires_at TYPE BIGINT`
    ]
  },
  {
    version: 3,
    name: "auth_and_riot_query_indexes",
    statements: [
      `CREATE INDEX IF NOT EXISTS idx_verification_tokens_user_purpose ON verification_tokens (user_id, purpose, used_at)`,
      `CREATE INDEX IF NOT EXISTS idx_verification_tokens_expires_at ON verification_tokens (expires_at)`,
      `CREATE INDEX IF NOT EXISTS idx_oauth_states_expires_at ON oauth_states (expires_at)`,
      `CREATE INDEX IF NOT EXISTS idx_oauth_states_user_id ON oauth_states (user_id)`,
      `CREATE INDEX IF NOT EXISTS idx_sessions_user_revoked ON sessions (user_id, revoked_at)`,
      `CREATE INDEX IF NOT EXISTS idx_riot_matches_puuid_queue ON riot_player_matches (puuid, queue_category, game_end_ms DESC)`
    ]
  },
  {
    // Entrega de sesión a la app de escritorio tras iniciar con Google en el navegador del sistema.
    version: 4,
    name: "desktop_login_tickets",
    statements: [
      `CREATE TABLE IF NOT EXISTS desktop_login_tickets (
        challenge_hash TEXT PRIMARY KEY,
        user_id TEXT NOT NULL,
        session_token TEXT NOT NULL,
        csrf_secret TEXT NOT NULL,
        created_at BIGINT NOT NULL,
        expires_at BIGINT NOT NULL
      )`,
      `CREATE INDEX IF NOT EXISTS idx_desktop_login_tickets_expires_at ON desktop_login_tickets (expires_at)`
    ]
  },
  {
    // Equipos compartidos entre cuentas: membresías con rol, invitaciones (por usuario o por código) y datos sincronizados.
    version: 5,
    name: "shared_teams",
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
      `CREATE INDEX IF NOT EXISTS idx_shared_team_invites_code ON shared_team_invites (code)`
    ]
  },
  {
    // Actividad, comentarios y asistencia (RSVP) de equipos compartidos.
    version: 6,
    name: "shared_team_activity_comments_rsvp",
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
      )`
    ]
  }
];
async function runMigrations(db, dialect = "sqlite") {
  await db.execute(
    `CREATE TABLE IF NOT EXISTS schema_migrations (
      version INTEGER PRIMARY KEY,
      name TEXT NOT NULL,
      applied_at TEXT NOT NULL
    )`
  );
  const appliedRows = await db.query(
    "SELECT version FROM schema_migrations"
  );
  const applied = new Set(appliedRows.map((r) => Number(r.version)));
  for (const mig of MIGRATIONS) {
    if (applied.has(mig.version)) continue;
    if (mig.only && mig.only !== dialect) {
      await db.execute(
        `INSERT INTO schema_migrations (version, name, applied_at) VALUES ($1, $2, $3) ON CONFLICT (version) DO NOTHING`,
        [mig.version, mig.name, (/* @__PURE__ */ new Date()).toISOString()]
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
      [mig.version, mig.name, (/* @__PURE__ */ new Date()).toISOString()]
    );
  }
}

// server/db/client.ts
function translatePgParamsToSqlite(sql, params = []) {
  const values = [];
  let out = "";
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
    if (!inSingleQuote && ch === "$") {
      let j = i + 1;
      while (j < sql.length && sql[j] >= "0" && sql[j] <= "9") {
        j++;
      }
      if (j > i + 1) {
        const idx = Number(sql.slice(i + 1, j)) - 1;
        values.push(idx >= 0 && idx < params.length ? params[idx] : null);
        out += "?";
        i = j - 1;
        continue;
      }
    }
    out += ch;
  }
  return { sql: out, values };
}
function normalizeSqliteValue(v) {
  if (v === void 0 || v === null) return null;
  if (typeof v === "boolean") return v ? 1 : 0;
  if (typeof v === "number" || typeof v === "string" || typeof v === "bigint") return v;
  if (v instanceof Uint8Array) return v;
  return JSON.stringify(v);
}
function resolvePostgresConnectionString() {
  const raw = process.env.DATABASE_URL || process.env.POSTGRES_URL || process.env.POSTGRES_PRISMA_URL || "";
  const trimmed = raw.trim();
  return trimmed.length > 0 ? trimmed : null;
}
function isVercelRuntime() {
  return process.env.VERCEL === "1" || process.env.VERCEL === "true";
}
async function createPostgresDatabase(connectionString) {
  const isLocalHost = connectionString.includes("localhost") || connectionString.includes("127.0.0.1") || connectionString.includes("sslmode=disable");
  const allowSelfSigned = process.env.PG_ALLOW_SELF_SIGNED_DB === "true" || connectionString.includes("sslmode=no-verify");
  const pool = new Pool({
    connectionString,
    max: isVercelRuntime() ? 3 : 8,
    idleTimeoutMillis: 15e3,
    connectionTimeoutMillis: 8e3,
    ssl: isLocalHost ? void 0 : { rejectUnauthorized: !allowSelfSigned }
  });
  const execOn = (client) => ({
    async query(sql, params = []) {
      const res = await client.query(sql, params);
      return res.rows;
    },
    async queryOne(sql, params = []) {
      const res = await client.query(sql, params);
      return res.rows[0] ?? null;
    },
    async execute(sql, params = []) {
      const res = await client.query(sql, params);
      return { rowCount: res.rowCount ?? 0 };
    }
  });
  const root = execOn(pool);
  try {
    await runMigrations(root, "postgres");
  } catch (err) {
    await pool.end().catch(() => {
    });
    throw err;
  }
  return {
    mode: "POSTGRESQL",
    ...root,
    async transaction(fn) {
      const client = await pool.connect();
      try {
        await client.query("BEGIN");
        const tx = execOn(client);
        const result = await fn(tx);
        await client.query("COMMIT");
        return result;
      } catch (err) {
        await client.query("ROLLBACK").catch(() => {
        });
        throw err;
      } finally {
        client.release();
      }
    },
    async close() {
      await pool.end();
    }
  };
}
async function createSqliteDatabase(filePath) {
  if (filePath !== ":memory:") {
    const dir = path.dirname(filePath);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
  }
  const sqliteSpec = "node:sqlite";
  const { DatabaseSync } = await import(sqliteSpec);
  const rawDb = new DatabaseSync(filePath);
  rawDb.exec("PRAGMA foreign_keys = ON;");
  if (filePath !== ":memory:") {
    rawDb.exec("PRAGMA journal_mode = WAL;");
    rawDb.exec("PRAGMA busy_timeout = 5000;");
  }
  const executor = {
    async query(sql, params = []) {
      const { sql: sqliteSql, values } = translatePgParamsToSqlite(sql, params);
      const stmt = rawDb.prepare(sqliteSql);
      const rows = stmt.all(...values.map(normalizeSqliteValue));
      return rows.map((row) => ({ ...row }));
    },
    async queryOne(sql, params = []) {
      const { sql: sqliteSql, values } = translatePgParamsToSqlite(sql, params);
      const stmt = rawDb.prepare(sqliteSql);
      const row = stmt.get(...values.map(normalizeSqliteValue));
      return row ? { ...row } : null;
    },
    async execute(sql, params = []) {
      const { sql: sqliteSql, values } = translatePgParamsToSqlite(sql, params);
      const stmt = rawDb.prepare(sqliteSql);
      const info = stmt.run(...values.map(normalizeSqliteValue));
      return { rowCount: Number(info.changes ?? 0) };
    }
  };
  await runMigrations(executor, "sqlite");
  let sqliteTxTail = Promise.resolve();
  return {
    mode: "LOCAL_SQLITE",
    ...executor,
    async transaction(fn) {
      const prev = sqliteTxTail;
      let release;
      sqliteTxTail = new Promise((resolve) => {
        release = resolve;
      });
      await prev;
      rawDb.exec("BEGIN IMMEDIATE");
      try {
        const res = await fn(executor);
        rawDb.exec("COMMIT");
        return res;
      } catch (err) {
        try {
          rawDb.exec("ROLLBACK");
        } catch {
        }
        throw err;
      } finally {
        release();
      }
    },
    async close() {
      await sqliteTxTail.catch(() => {
      });
      rawDb.close();
    }
  };
}
var sharedDbPromise = null;
var lastResolvedConfigKey = null;
function getDatabaseConfigurationState() {
  const pgUrl = resolvePostgresConnectionString();
  if (pgUrl) {
    return { configured: true, mode: "POSTGRESQL" };
  }
  if (isVercelRuntime()) {
    return { configured: false, mode: "UNCONFIGURED" };
  }
  return { configured: true, mode: "LOCAL_SQLITE" };
}
async function getSharedDatabase() {
  const pgUrl = resolvePostgresConnectionString();
  const sqlitePath = process.env.DRAFTMASTER_SQLITE_PATH || path.join(process.cwd(), ".data", "draftmaster.sqlite");
  const configKey = pgUrl ? `pg:${pgUrl}` : isVercelRuntime() ? "vercel:unconfigured" : `sqlite:${sqlitePath}`;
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

// server/httpSecurity.ts
var DEFAULT_FRAME_ANCESTORS = [
  "'self'",
  "https://aistudio.google.com",
  "https://*.aistudio.google.com",
  "https://*.usercontent.goog",
  "https://*.run.app"
];
function parseExtraFrameAncestors() {
  const raw = (process.env.ALLOWED_FRAME_ANCESTORS || "").trim();
  if (!raw) return [];
  return raw.split(/[,\s]+/).map((s) => s.trim()).filter((s) => /^(https?:\/\/[a-z0-9.*:-]+|'self')$/i.test(s));
}
function buildContentSecurityPolicy(isProduction = process.env.NODE_ENV === "production") {
  const frameAncestors = Array.from(
    /* @__PURE__ */ new Set([...DEFAULT_FRAME_ANCESTORS, ...parseExtraFrameAncestors()])
  ).join(" ");
  const connectSources = isProduction ? "'self' https://ddragon.leagueoflegends.com" : "'self' https://ddragon.leagueoflegends.com ws: wss:";
  const directives = [
    "default-src 'self'",
    "base-uri 'self'",
    "object-src 'none'",
    "form-action 'self'",
    `frame-ancestors ${frameAncestors}`,
    "script-src 'self' 'unsafe-inline'",
    "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
    "font-src 'self' data: https://fonts.gstatic.com",
    "img-src 'self' data: blob: https://ddragon.leagueoflegends.com https://*.googleusercontent.com",
    `connect-src ${connectSources}`,
    "worker-src 'self'",
    "manifest-src 'self'"
  ];
  return directives.join("; ");
}
function applySecurityHeaders(res, options = {}) {
  if (!options.preserveCacheControl && options.isApi) {
    res.setHeader("Cache-Control", "no-store");
  }
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("Referrer-Policy", "strict-origin-when-cross-origin");
  res.setHeader("Permissions-Policy", "camera=(), microphone=(), geolocation=()");
  res.setHeader("Cross-Origin-Opener-Policy", "same-origin-allow-popups");
  if (options.isHtml || !res.getHeader("Content-Security-Policy")) {
    res.setHeader("Content-Security-Policy", buildContentSecurityPolicy());
  }
}
function isValidHostString(host) {
  return /^[a-z0-9.-]+(:\d{1,5})?$/i.test(host) || /^\[::1\](:\d{1,5})?$/i.test(host);
}
function extractTrustedOriginHosts(req) {
  const hosts = /* @__PURE__ */ new Set();
  const addUrlOrHost = (raw) => {
    if (!raw) return;
    for (const part of raw.split(",")) {
      const trimmed = part.trim();
      if (!trimmed) continue;
      try {
        const u = trimmed.includes("://") ? new URL(trimmed) : new URL(`https://${trimmed}`);
        if (u.host) hosts.add(u.host.toLowerCase());
      } catch {
      }
    }
  };
  addUrlOrHost(process.env.APP_BASE_URL);
  addUrlOrHost(process.env.APP_URL);
  addUrlOrHost(process.env.ALLOWED_HOSTS);
  addUrlOrHost(process.env.ALLOWED_CORS_ORIGINS);
  addUrlOrHost(process.env.VERCEL_PROJECT_PRODUCTION_URL);
  addUrlOrHost(process.env.VERCEL_BRANCH_URL);
  addUrlOrHost(process.env.VERCEL_URL);
  const addHostHeader = (raw) => {
    if (typeof raw !== "string") return;
    const h = raw.split(",")[0].trim().toLowerCase();
    if (h && isValidHostString(h)) hosts.add(h);
  };
  addHostHeader(req.headers.host);
  addHostHeader(req.headers["x-forwarded-host"]);
  return hosts;
}
function handleApiCors(req, res) {
  res.setHeader("Vary", "Origin");
  const originRaw = typeof req.headers.origin === "string" ? req.headers.origin.trim() : "";
  const method = (req.method || "GET").toUpperCase();
  if (!originRaw) {
    if (method === "OPTIONS") {
      applySecurityHeaders(res, { isApi: true });
      res.statusCode = 204;
      res.setHeader("Allow", "GET, POST, PUT, PATCH, DELETE, OPTIONS");
      res.end();
      return true;
    }
    return false;
  }
  let parsedOrigin = null;
  try {
    parsedOrigin = new URL(originRaw);
  } catch {
    parsedOrigin = null;
  }
  if (!parsedOrigin || parsedOrigin.protocol !== "http:" && parsedOrigin.protocol !== "https:") {
    applySecurityHeaders(res, { isApi: true });
    res.statusCode = 403;
    res.setHeader("Content-Type", "application/json; charset=utf-8");
    res.end(
      JSON.stringify({
        code: "CSRF_INVALID_ORIGIN",
        error: "Encabezado Origin inv\xE1lido."
      })
    );
    return true;
  }
  const allowedHosts = extractTrustedOriginHosts(req);
  if (!allowedHosts.has(parsedOrigin.host.toLowerCase())) {
    applySecurityHeaders(res, { isApi: true });
    res.statusCode = 403;
    res.setHeader("Content-Type", "application/json; charset=utf-8");
    res.end(
      JSON.stringify({
        code: "CSRF_ORIGIN_MISMATCH",
        error: "Origen de solicitud no autorizado."
      })
    );
    return true;
  }
  res.setHeader("Access-Control-Allow-Origin", parsedOrigin.origin);
  res.setHeader("Access-Control-Allow-Credentials", "true");
  res.setHeader("Access-Control-Allow-Methods", "GET, POST, PUT, PATCH, DELETE, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type, X-CSRF-Token, X-Requested-With");
  if (method === "OPTIONS") {
    applySecurityHeaders(res, { isApi: true });
    res.statusCode = 204;
    res.end();
    return true;
  }
  return false;
}
var SECRET_ENV_KEYS = [
  "RIOT_API_KEY",
  "GEMINI_API_KEY",
  "DATABASE_URL",
  "POSTGRES_URL",
  "POSTGRES_PRISMA_URL",
  "GOOGLE_CLIENT_SECRET",
  "RIOT_RSO_CLIENT_SECRET",
  "RESEND_API_KEY"
];
function redactSensitiveText(input) {
  let out = input;
  for (const key of SECRET_ENV_KEYS) {
    const val = (process.env[key] || "").trim();
    if (val && val.length >= 4) {
      out = out.split(val).join("[REDACTED]");
    }
  }
  return out.replace(/RGAPI-[A-Za-z0-9-]+/g, "[REDACTED_RIOT_KEY]").replace(/AIza[0-9A-Za-z_-]{15,}/g, "[REDACTED_API_KEY]").replace(/postgres(?:ql)?:\/\/[^\s"'`]+/gi, "[REDACTED_DB_URL]").replace(/Bearer\s+[A-Za-z0-9._-]+/gi, "Bearer [REDACTED]").replace(/([A-Za-z0-9._%+-]+)@([A-Za-z0-9.-]+\.[A-Za-z]{2,})/g, "[REDACTED_EMAIL]");
}

// src/teamPrep/riotRegions.ts
var REGION_ROUTING_TABLE = {
  LA1: { platform: "la1", accountRouting: "americas", matchRouting: "americas" },
  LA2: { platform: "la2", accountRouting: "americas", matchRouting: "americas" },
  NA1: { platform: "na1", accountRouting: "americas", matchRouting: "americas" },
  BR1: { platform: "br1", accountRouting: "americas", matchRouting: "americas" },
  EUW1: { platform: "euw1", accountRouting: "europe", matchRouting: "europe" },
  EUN1: { platform: "eun1", accountRouting: "europe", matchRouting: "europe" },
  TR1: { platform: "tr1", accountRouting: "europe", matchRouting: "europe" },
  RU: { platform: "ru", accountRouting: "europe", matchRouting: "europe" },
  KR: { platform: "kr", accountRouting: "asia", matchRouting: "asia" },
  JP1: { platform: "jp1", accountRouting: "asia", matchRouting: "asia" },
  OC1: { platform: "oc1", accountRouting: "asia", matchRouting: "sea" },
  PH2: { platform: "ph2", accountRouting: "asia", matchRouting: "sea" },
  SG2: { platform: "sg2", accountRouting: "asia", matchRouting: "sea" },
  TH2: { platform: "th2", accountRouting: "asia", matchRouting: "sea" },
  TW2: { platform: "tw2", accountRouting: "asia", matchRouting: "sea" },
  VN2: { platform: "vn2", accountRouting: "asia", matchRouting: "sea" }
};
var SUPPORTED_RIOT_REGIONS = Object.keys(REGION_ROUTING_TABLE);

// src/utils/officialChampionsData.ts
var OFFICIAL_173_CHAMPIONS = [
  {
    "id": "Aatrox",
    "name": "Aatrox",
    "title": "the Darkin Blade",
    "image": "",
    "tags": [
      "Fighter"
    ]
  },
  {
    "id": "Ahri",
    "name": "Ahri",
    "title": "the Nine-Tailed Fox",
    "image": "",
    "tags": [
      "Mage",
      "Assassin"
    ]
  },
  {
    "id": "Akali",
    "name": "Akali",
    "title": "the Rogue Assassin",
    "image": "",
    "tags": [
      "Assassin"
    ]
  },
  {
    "id": "Akshan",
    "name": "Akshan",
    "title": "the Rogue Sentinel",
    "image": "",
    "tags": [
      "Marksman",
      "Assassin"
    ]
  },
  {
    "id": "Alistar",
    "name": "Alistar",
    "title": "the Minotaur",
    "image": "",
    "tags": [
      "Tank",
      "Support"
    ]
  },
  {
    "id": "Ambessa",
    "name": "Ambessa",
    "title": "Matriarch of War",
    "image": "",
    "tags": [
      "Fighter",
      "Assassin"
    ]
  },
  {
    "id": "Amumu",
    "name": "Amumu",
    "title": "the Sad Mummy",
    "image": "",
    "tags": [
      "Tank",
      "Support"
    ]
  },
  {
    "id": "Anivia",
    "name": "Anivia",
    "title": "the Cryophoenix",
    "image": "",
    "tags": [
      "Mage"
    ]
  },
  {
    "id": "Annie",
    "name": "Annie",
    "title": "the Dark Child",
    "image": "",
    "tags": [
      "Mage",
      "Support"
    ]
  },
  {
    "id": "Aphelios",
    "name": "Aphelios",
    "title": "the Weapon of the Faithful",
    "image": "",
    "tags": [
      "Marksman"
    ]
  },
  {
    "id": "Ashe",
    "name": "Ashe",
    "title": "the Frost Archer",
    "image": "",
    "tags": [
      "Marksman",
      "Support"
    ]
  },
  {
    "id": "AurelionSol",
    "name": "Aurelion Sol",
    "title": "The Star Forger",
    "image": "",
    "tags": [
      "Mage"
    ]
  },
  {
    "id": "Aurora",
    "name": "Aurora",
    "title": "the Witch Between Worlds",
    "image": "",
    "tags": [
      "Mage",
      "Assassin"
    ]
  },
  {
    "id": "Azir",
    "name": "Azir",
    "title": "the Emperor of the Sands",
    "image": "",
    "tags": [
      "Mage",
      "Marksman"
    ]
  },
  {
    "id": "Bard",
    "name": "Bard",
    "title": "the Wandering Caretaker",
    "image": "",
    "tags": [
      "Support",
      "Mage"
    ]
  },
  {
    "id": "Belveth",
    "name": "Bel'Veth",
    "title": "the Empress of the Void",
    "image": "",
    "tags": [
      "Fighter"
    ]
  },
  {
    "id": "Blitzcrank",
    "name": "Blitzcrank",
    "title": "the Great Steam Golem",
    "image": "",
    "tags": [
      "Tank",
      "Support"
    ]
  },
  {
    "id": "Brand",
    "name": "Brand",
    "title": "the Burning Vengeance",
    "image": "",
    "tags": [
      "Mage",
      "Support"
    ]
  },
  {
    "id": "Braum",
    "name": "Braum",
    "title": "the Heart of the Freljord",
    "image": "",
    "tags": [
      "Tank",
      "Support"
    ]
  },
  {
    "id": "Briar",
    "name": "Briar",
    "title": "the Restrained Hunger",
    "image": "",
    "tags": [
      "Fighter",
      "Assassin"
    ]
  },
  {
    "id": "Caitlyn",
    "name": "Caitlyn",
    "title": "the Sheriff of Piltover",
    "image": "",
    "tags": [
      "Marksman"
    ]
  },
  {
    "id": "Camille",
    "name": "Camille",
    "title": "the Steel Shadow",
    "image": "",
    "tags": [
      "Fighter",
      "Assassin"
    ]
  },
  {
    "id": "Cassiopeia",
    "name": "Cassiopeia",
    "title": "the Serpent's Embrace",
    "image": "",
    "tags": [
      "Mage"
    ]
  },
  {
    "id": "Chogath",
    "name": "Cho'Gath",
    "title": "the Terror of the Void",
    "image": "",
    "tags": [
      "Tank",
      "Mage"
    ]
  },
  {
    "id": "Corki",
    "name": "Corki",
    "title": "the Daring Bombardier",
    "image": "",
    "tags": [
      "Marksman",
      "Mage"
    ]
  },
  {
    "id": "Darius",
    "name": "Darius",
    "title": "the Hand of Noxus",
    "image": "",
    "tags": [
      "Fighter",
      "Tank"
    ]
  },
  {
    "id": "Diana",
    "name": "Diana",
    "title": "Scorn of the Moon",
    "image": "",
    "tags": [
      "Fighter",
      "Assassin"
    ]
  },
  {
    "id": "Draven",
    "name": "Draven",
    "title": "the Glorious Executioner",
    "image": "",
    "tags": [
      "Marksman"
    ]
  },
  {
    "id": "DrMundo",
    "name": "Dr. Mundo",
    "title": "the Madman of Zaun",
    "image": "",
    "tags": [
      "Tank",
      "Fighter"
    ]
  },
  {
    "id": "Ekko",
    "name": "Ekko",
    "title": "the Boy Who Shattered Time",
    "image": "",
    "tags": [
      "Assassin",
      "Mage"
    ]
  },
  {
    "id": "Elise",
    "name": "Elise",
    "title": "the Spider Queen",
    "image": "",
    "tags": [
      "Assassin",
      "Mage"
    ]
  },
  {
    "id": "Evelynn",
    "name": "Evelynn",
    "title": "Agony's Embrace",
    "image": "",
    "tags": [
      "Assassin",
      "Mage"
    ]
  },
  {
    "id": "Ezreal",
    "name": "Ezreal",
    "title": "the Prodigal Explorer",
    "image": "",
    "tags": [
      "Marksman",
      "Mage"
    ]
  },
  {
    "id": "Fiddlesticks",
    "name": "Fiddlesticks",
    "title": "the Ancient Fear",
    "image": "",
    "tags": [
      "Mage",
      "Support"
    ]
  },
  {
    "id": "Fiora",
    "name": "Fiora",
    "title": "the Grand Duelist",
    "image": "",
    "tags": [
      "Fighter",
      "Assassin"
    ]
  },
  {
    "id": "Fizz",
    "name": "Fizz",
    "title": "the Tidal Trickster",
    "image": "",
    "tags": [
      "Assassin",
      "Fighter"
    ]
  },
  {
    "id": "Galio",
    "name": "Galio",
    "title": "the Colossus",
    "image": "",
    "tags": [
      "Tank",
      "Mage"
    ]
  },
  {
    "id": "Gangplank",
    "name": "Gangplank",
    "title": "the Saltwater Scourge",
    "image": "",
    "tags": [
      "Fighter"
    ]
  },
  {
    "id": "Garen",
    "name": "Garen",
    "title": "The Might of Demacia",
    "image": "",
    "tags": [
      "Fighter",
      "Tank"
    ]
  },
  {
    "id": "Gnar",
    "name": "Gnar",
    "title": "the Missing Link",
    "image": "",
    "tags": [
      "Fighter",
      "Tank"
    ]
  },
  {
    "id": "Gragas",
    "name": "Gragas",
    "title": "the Rabble Rouser",
    "image": "",
    "tags": [
      "Fighter",
      "Mage"
    ]
  },
  {
    "id": "Graves",
    "name": "Graves",
    "title": "the Outlaw",
    "image": "",
    "tags": [
      "Marksman"
    ]
  },
  {
    "id": "Gwen",
    "name": "Gwen",
    "title": "The Hallowed Seamstress",
    "image": "",
    "tags": [
      "Fighter"
    ]
  },
  {
    "id": "Hecarim",
    "name": "Hecarim",
    "title": "the Shadow of War",
    "image": "",
    "tags": [
      "Fighter",
      "Tank"
    ]
  },
  {
    "id": "Heimerdinger",
    "name": "Heimerdinger",
    "title": "the Revered Inventor",
    "image": "",
    "tags": [
      "Mage",
      "Support"
    ]
  },
  {
    "id": "Hwei",
    "name": "Hwei",
    "title": "the Visionary",
    "image": "",
    "tags": [
      "Mage",
      "Support"
    ]
  },
  {
    "id": "Illaoi",
    "name": "Illaoi",
    "title": "the Kraken Priestess",
    "image": "",
    "tags": [
      "Fighter",
      "Tank"
    ]
  },
  {
    "id": "Irelia",
    "name": "Irelia",
    "title": "the Blade Dancer",
    "image": "",
    "tags": [
      "Fighter",
      "Assassin"
    ]
  },
  {
    "id": "Ivern",
    "name": "Ivern",
    "title": "the Green Father",
    "image": "",
    "tags": [
      "Support",
      "Mage"
    ]
  },
  {
    "id": "Janna",
    "name": "Janna",
    "title": "the Storm's Fury",
    "image": "",
    "tags": [
      "Support",
      "Mage"
    ]
  },
  {
    "id": "JarvanIV",
    "name": "Jarvan IV",
    "title": "the Exemplar of Demacia",
    "image": "",
    "tags": [
      "Fighter",
      "Tank"
    ]
  },
  {
    "id": "Jax",
    "name": "Jax",
    "title": "Grandmaster at Arms",
    "image": "",
    "tags": [
      "Fighter"
    ]
  },
  {
    "id": "Jayce",
    "name": "Jayce",
    "title": "the Defender of Tomorrow",
    "image": "",
    "tags": [
      "Fighter",
      "Marksman"
    ]
  },
  {
    "id": "Jhin",
    "name": "Jhin",
    "title": "the Virtuoso",
    "image": "",
    "tags": [
      "Marksman",
      "Mage"
    ]
  },
  {
    "id": "Jinx",
    "name": "Jinx",
    "title": "the Loose Cannon",
    "image": "",
    "tags": [
      "Marksman"
    ]
  },
  {
    "id": "Kaisa",
    "name": "Kai'Sa",
    "title": "Daughter of the Void",
    "image": "",
    "tags": [
      "Marksman",
      "Mage"
    ]
  },
  {
    "id": "Kalista",
    "name": "Kalista",
    "title": "the Spear of Vengeance",
    "image": "",
    "tags": [
      "Marksman"
    ]
  },
  {
    "id": "Karma",
    "name": "Karma",
    "title": "the Enlightened One",
    "image": "",
    "tags": [
      "Mage",
      "Support"
    ]
  },
  {
    "id": "Karthus",
    "name": "Karthus",
    "title": "the Deathsinger",
    "image": "",
    "tags": [
      "Mage"
    ]
  },
  {
    "id": "Kassadin",
    "name": "Kassadin",
    "title": "the Void Walker",
    "image": "",
    "tags": [
      "Assassin",
      "Mage"
    ]
  },
  {
    "id": "Katarina",
    "name": "Katarina",
    "title": "the Sinister Blade",
    "image": "",
    "tags": [
      "Assassin",
      "Mage"
    ]
  },
  {
    "id": "Kayle",
    "name": "Kayle",
    "title": "the Righteous",
    "image": "",
    "tags": [
      "Marksman",
      "Mage"
    ]
  },
  {
    "id": "Kayn",
    "name": "Kayn",
    "title": "the Shadow Reaper",
    "image": "",
    "tags": [
      "Fighter",
      "Assassin"
    ]
  },
  {
    "id": "Kennen",
    "name": "Kennen",
    "title": "the Heart of the Tempest",
    "image": "",
    "tags": [
      "Mage"
    ]
  },
  {
    "id": "Khazix",
    "name": "Kha'Zix",
    "title": "the Voidreaver",
    "image": "",
    "tags": [
      "Assassin"
    ]
  },
  {
    "id": "Kindred",
    "name": "Kindred",
    "title": "The Eternal Hunters",
    "image": "",
    "tags": [
      "Marksman"
    ]
  },
  {
    "id": "Kled",
    "name": "Kled",
    "title": "the Cantankerous Cavalier",
    "image": "",
    "tags": [
      "Fighter"
    ]
  },
  {
    "id": "KogMaw",
    "name": "Kog'Maw",
    "title": "the Mouth of the Abyss",
    "image": "",
    "tags": [
      "Marksman",
      "Mage"
    ]
  },
  {
    "id": "KSante",
    "name": "K'Sante",
    "title": "the Pride of Nazumah",
    "image": "",
    "tags": [
      "Tank",
      "Fighter"
    ]
  },
  {
    "id": "Leblanc",
    "name": "LeBlanc",
    "title": "the Deceiver",
    "image": "",
    "tags": [
      "Assassin",
      "Mage"
    ]
  },
  {
    "id": "LeeSin",
    "name": "Lee Sin",
    "title": "the Blind Monk",
    "image": "",
    "tags": [
      "Fighter",
      "Assassin"
    ]
  },
  {
    "id": "Leona",
    "name": "Leona",
    "title": "the Radiant Dawn",
    "image": "",
    "tags": [
      "Tank",
      "Support"
    ]
  },
  {
    "id": "Lillia",
    "name": "Lillia",
    "title": "the Bashful Bloom",
    "image": "",
    "tags": [
      "Fighter",
      "Mage"
    ]
  },
  {
    "id": "Lissandra",
    "name": "Lissandra",
    "title": "the Ice Witch",
    "image": "",
    "tags": [
      "Mage"
    ]
  },
  {
    "id": "Locke",
    "name": "Locke",
    "title": "the Ashen Exorcist",
    "image": "",
    "tags": [
      "Assassin",
      "Mage"
    ]
  },
  {
    "id": "Lucian",
    "name": "Lucian",
    "title": "the Purifier",
    "image": "",
    "tags": [
      "Marksman",
      "Assassin"
    ]
  },
  {
    "id": "Lulu",
    "name": "Lulu",
    "title": "the Fae Sorceress",
    "image": "",
    "tags": [
      "Support",
      "Mage"
    ]
  },
  {
    "id": "Lux",
    "name": "Lux",
    "title": "the Lady of Luminosity",
    "image": "",
    "tags": [
      "Mage",
      "Support"
    ]
  },
  {
    "id": "Malphite",
    "name": "Malphite",
    "title": "Shard of the Monolith",
    "image": "",
    "tags": [
      "Tank",
      "Mage"
    ]
  },
  {
    "id": "Malzahar",
    "name": "Malzahar",
    "title": "the Prophet of the Void",
    "image": "",
    "tags": [
      "Mage"
    ]
  },
  {
    "id": "Maokai",
    "name": "Maokai",
    "title": "the Twisted Treant",
    "image": "",
    "tags": [
      "Tank",
      "Support"
    ]
  },
  {
    "id": "MasterYi",
    "name": "Master Yi",
    "title": "the Wuju Bladesman",
    "image": "",
    "tags": [
      "Fighter",
      "Assassin"
    ]
  },
  {
    "id": "Mel",
    "name": "Mel",
    "title": "the Soul's Reflection",
    "image": "",
    "tags": [
      "Mage",
      "Support"
    ]
  },
  {
    "id": "Milio",
    "name": "Milio",
    "title": "The Gentle Flame",
    "image": "",
    "tags": [
      "Support",
      "Mage"
    ]
  },
  {
    "id": "MissFortune",
    "name": "Miss Fortune",
    "title": "the Bounty Hunter",
    "image": "",
    "tags": [
      "Marksman",
      "Mage"
    ]
  },
  {
    "id": "MonkeyKing",
    "name": "Wukong",
    "title": "the Monkey King",
    "image": "",
    "tags": [
      "Fighter",
      "Tank"
    ]
  },
  {
    "id": "Mordekaiser",
    "name": "Mordekaiser",
    "title": "the Iron Revenant",
    "image": "",
    "tags": [
      "Fighter",
      "Mage"
    ]
  },
  {
    "id": "Morgana",
    "name": "Morgana",
    "title": "the Fallen",
    "image": "",
    "tags": [
      "Support",
      "Mage"
    ]
  },
  {
    "id": "Naafiri",
    "name": "Naafiri",
    "title": "the Hound of a Hundred Bites",
    "image": "",
    "tags": [
      "Assassin",
      "Fighter"
    ]
  },
  {
    "id": "Nami",
    "name": "Nami",
    "title": "the Tidecaller",
    "image": "",
    "tags": [
      "Support",
      "Mage"
    ]
  },
  {
    "id": "Nasus",
    "name": "Nasus",
    "title": "the Curator of the Sands",
    "image": "",
    "tags": [
      "Fighter",
      "Tank"
    ]
  },
  {
    "id": "Nautilus",
    "name": "Nautilus",
    "title": "the Titan of the Depths",
    "image": "",
    "tags": [
      "Tank",
      "Support"
    ]
  },
  {
    "id": "Neeko",
    "name": "Neeko",
    "title": "the Curious Chameleon",
    "image": "",
    "tags": [
      "Mage",
      "Support"
    ]
  },
  {
    "id": "Nidalee",
    "name": "Nidalee",
    "title": "the Bestial Huntress",
    "image": "",
    "tags": [
      "Assassin",
      "Mage"
    ]
  },
  {
    "id": "Nilah",
    "name": "Nilah",
    "title": "the Joy Unbound",
    "image": "",
    "tags": [
      "Fighter",
      "Assassin"
    ]
  },
  {
    "id": "Nocturne",
    "name": "Nocturne",
    "title": "the Eternal Nightmare",
    "image": "",
    "tags": [
      "Fighter",
      "Assassin"
    ]
  },
  {
    "id": "Nunu",
    "name": "Nunu & Willump",
    "title": "the Boy and His Yeti",
    "image": "",
    "tags": [
      "Tank",
      "Mage"
    ]
  },
  {
    "id": "Olaf",
    "name": "Olaf",
    "title": "the Berserker",
    "image": "",
    "tags": [
      "Fighter",
      "Tank"
    ]
  },
  {
    "id": "Orianna",
    "name": "Orianna",
    "title": "the Lady of Clockwork",
    "image": "",
    "tags": [
      "Mage",
      "Support"
    ]
  },
  {
    "id": "Ornn",
    "name": "Ornn",
    "title": "The Fire below the Mountain",
    "image": "",
    "tags": [
      "Tank"
    ]
  },
  {
    "id": "Pantheon",
    "name": "Pantheon",
    "title": "the Unbreakable Spear",
    "image": "",
    "tags": [
      "Fighter",
      "Assassin"
    ]
  },
  {
    "id": "Poppy",
    "name": "Poppy",
    "title": "Keeper of the Hammer",
    "image": "",
    "tags": [
      "Tank",
      "Fighter"
    ]
  },
  {
    "id": "Pyke",
    "name": "Pyke",
    "title": "the Bloodharbor Ripper",
    "image": "",
    "tags": [
      "Support",
      "Assassin"
    ]
  },
  {
    "id": "Qiyana",
    "name": "Qiyana",
    "title": "Empress of the Elements",
    "image": "",
    "tags": [
      "Assassin"
    ]
  },
  {
    "id": "Quinn",
    "name": "Quinn",
    "title": "Demacia's Wings",
    "image": "",
    "tags": [
      "Marksman",
      "Assassin"
    ]
  },
  {
    "id": "Rakan",
    "name": "Rakan",
    "title": "The Charmer",
    "image": "",
    "tags": [
      "Support"
    ]
  },
  {
    "id": "Rammus",
    "name": "Rammus",
    "title": "the Armordillo",
    "image": "",
    "tags": [
      "Tank"
    ]
  },
  {
    "id": "RekSai",
    "name": "Rek'Sai",
    "title": "the Void Burrower",
    "image": "",
    "tags": [
      "Fighter",
      "Tank"
    ]
  },
  {
    "id": "Rell",
    "name": "Rell",
    "title": "the Iron Maiden",
    "image": "",
    "tags": [
      "Tank",
      "Support"
    ]
  },
  {
    "id": "Renata",
    "name": "Renata Glasc",
    "title": "the Chem-Baroness",
    "image": "",
    "tags": [
      "Support",
      "Mage"
    ]
  },
  {
    "id": "Renekton",
    "name": "Renekton",
    "title": "the Butcher of the Sands",
    "image": "",
    "tags": [
      "Fighter",
      "Tank"
    ]
  },
  {
    "id": "Rengar",
    "name": "Rengar",
    "title": "the Pridestalker",
    "image": "",
    "tags": [
      "Assassin",
      "Fighter"
    ]
  },
  {
    "id": "Riven",
    "name": "Riven",
    "title": "the Exile",
    "image": "",
    "tags": [
      "Fighter",
      "Assassin"
    ]
  },
  {
    "id": "Rumble",
    "name": "Rumble",
    "title": "the Mechanized Menace",
    "image": "",
    "tags": [
      "Fighter",
      "Mage"
    ]
  },
  {
    "id": "Ryze",
    "name": "Ryze",
    "title": "the Rune Mage",
    "image": "",
    "tags": [
      "Mage"
    ]
  },
  {
    "id": "Samira",
    "name": "Samira",
    "title": "the Desert Rose",
    "image": "",
    "tags": [
      "Marksman",
      "Assassin"
    ]
  },
  {
    "id": "Sejuani",
    "name": "Sejuani",
    "title": "Fury of the North",
    "image": "",
    "tags": [
      "Tank"
    ]
  },
  {
    "id": "Senna",
    "name": "Senna",
    "title": "the Redeemer",
    "image": "",
    "tags": [
      "Support",
      "Marksman"
    ]
  },
  {
    "id": "Seraphine",
    "name": "Seraphine",
    "title": "the Starry-Eyed Songstress",
    "image": "",
    "tags": [
      "Support",
      "Mage"
    ]
  },
  {
    "id": "Sett",
    "name": "Sett",
    "title": "the Boss",
    "image": "",
    "tags": [
      "Fighter",
      "Tank"
    ]
  },
  {
    "id": "Shaco",
    "name": "Shaco",
    "title": "the Demon Jester",
    "image": "",
    "tags": [
      "Assassin"
    ]
  },
  {
    "id": "Shen",
    "name": "Shen",
    "title": "the Eye of Twilight",
    "image": "",
    "tags": [
      "Tank"
    ]
  },
  {
    "id": "Shyvana",
    "name": "Shyvana",
    "title": "the Half-Dragon",
    "image": "",
    "tags": [
      "Fighter",
      "Tank"
    ]
  },
  {
    "id": "Singed",
    "name": "Singed",
    "title": "the Mad Chemist",
    "image": "",
    "tags": [
      "Tank",
      "Mage"
    ]
  },
  {
    "id": "Sion",
    "name": "Sion",
    "title": "The Undead Juggernaut",
    "image": "",
    "tags": [
      "Tank",
      "Fighter"
    ]
  },
  {
    "id": "Sivir",
    "name": "Sivir",
    "title": "the Battle Mistress",
    "image": "",
    "tags": [
      "Marksman"
    ]
  },
  {
    "id": "Skarner",
    "name": "Skarner",
    "title": "the Primordial Sovereign",
    "image": "",
    "tags": [
      "Tank",
      "Fighter"
    ]
  },
  {
    "id": "Smolder",
    "name": "Smolder",
    "title": "the Fiery Fledgling",
    "image": "",
    "tags": [
      "Marksman",
      "Mage"
    ]
  },
  {
    "id": "Sona",
    "name": "Sona",
    "title": "Maven of the Strings",
    "image": "",
    "tags": [
      "Support",
      "Mage"
    ]
  },
  {
    "id": "Soraka",
    "name": "Soraka",
    "title": "the Starchild",
    "image": "",
    "tags": [
      "Support",
      "Mage"
    ]
  },
  {
    "id": "Swain",
    "name": "Swain",
    "title": "the Noxian Grand General",
    "image": "",
    "tags": [
      "Mage",
      "Support"
    ]
  },
  {
    "id": "Sylas",
    "name": "Sylas",
    "title": "the Unshackled",
    "image": "",
    "tags": [
      "Mage",
      "Assassin"
    ]
  },
  {
    "id": "Syndra",
    "name": "Syndra",
    "title": "the Dark Sovereign",
    "image": "",
    "tags": [
      "Mage"
    ]
  },
  {
    "id": "TahmKench",
    "name": "Tahm Kench",
    "title": "The River King",
    "image": "",
    "tags": [
      "Tank",
      "Support"
    ]
  },
  {
    "id": "Taliyah",
    "name": "Taliyah",
    "title": "the Stoneweaver",
    "image": "",
    "tags": [
      "Mage",
      "Support"
    ]
  },
  {
    "id": "Talon",
    "name": "Talon",
    "title": "the Blade's Shadow",
    "image": "",
    "tags": [
      "Assassin"
    ]
  },
  {
    "id": "Taric",
    "name": "Taric",
    "title": "the Shield of Valoran",
    "image": "",
    "tags": [
      "Support",
      "Tank"
    ]
  },
  {
    "id": "Teemo",
    "name": "Teemo",
    "title": "the Swift Scout",
    "image": "",
    "tags": [
      "Marksman",
      "Mage"
    ]
  },
  {
    "id": "Thresh",
    "name": "Thresh",
    "title": "the Chain Warden",
    "image": "",
    "tags": [
      "Support",
      "Tank"
    ]
  },
  {
    "id": "Tristana",
    "name": "Tristana",
    "title": "the Yordle Gunner",
    "image": "",
    "tags": [
      "Marksman",
      "Assassin"
    ]
  },
  {
    "id": "Trundle",
    "name": "Trundle",
    "title": "the Troll King",
    "image": "",
    "tags": [
      "Fighter",
      "Tank"
    ]
  },
  {
    "id": "Tryndamere",
    "name": "Tryndamere",
    "title": "the Barbarian King",
    "image": "",
    "tags": [
      "Fighter",
      "Assassin"
    ]
  },
  {
    "id": "TwistedFate",
    "name": "Twisted Fate",
    "title": "the Card Master",
    "image": "",
    "tags": [
      "Mage",
      "Marksman"
    ]
  },
  {
    "id": "Twitch",
    "name": "Twitch",
    "title": "the Plague Rat",
    "image": "",
    "tags": [
      "Marksman",
      "Assassin"
    ]
  },
  {
    "id": "Udyr",
    "name": "Udyr",
    "title": "the Spirit Walker",
    "image": "",
    "tags": [
      "Fighter",
      "Tank"
    ]
  },
  {
    "id": "Urgot",
    "name": "Urgot",
    "title": "the Dreadnought",
    "image": "",
    "tags": [
      "Fighter",
      "Tank"
    ]
  },
  {
    "id": "Varus",
    "name": "Varus",
    "title": "the Arrow of Retribution",
    "image": "",
    "tags": [
      "Marksman",
      "Mage"
    ]
  },
  {
    "id": "Vayne",
    "name": "Vayne",
    "title": "the Night Hunter",
    "image": "",
    "tags": [
      "Marksman",
      "Assassin"
    ]
  },
  {
    "id": "Veigar",
    "name": "Veigar",
    "title": "the Tiny Master of Evil",
    "image": "",
    "tags": [
      "Mage"
    ]
  },
  {
    "id": "Velkoz",
    "name": "Vel'Koz",
    "title": "the Eye of the Void",
    "image": "",
    "tags": [
      "Mage",
      "Support"
    ]
  },
  {
    "id": "Vex",
    "name": "Vex",
    "title": "the Gloomist",
    "image": "",
    "tags": [
      "Mage"
    ]
  },
  {
    "id": "Vi",
    "name": "Vi",
    "title": "the Piltover Enforcer",
    "image": "",
    "tags": [
      "Fighter",
      "Assassin"
    ]
  },
  {
    "id": "Viego",
    "name": "Viego",
    "title": "The Ruined King",
    "image": "",
    "tags": [
      "Fighter",
      "Assassin"
    ]
  },
  {
    "id": "Viktor",
    "name": "Viktor",
    "title": "the Herald of the Arcane",
    "image": "",
    "tags": [
      "Mage"
    ]
  },
  {
    "id": "Vladimir",
    "name": "Vladimir",
    "title": "the Crimson Reaper",
    "image": "",
    "tags": [
      "Mage",
      "Fighter"
    ]
  },
  {
    "id": "Volibear",
    "name": "Volibear",
    "title": "the Relentless Storm",
    "image": "",
    "tags": [
      "Fighter",
      "Tank"
    ]
  },
  {
    "id": "Warwick",
    "name": "Warwick",
    "title": "the Uncaged Wrath of Zaun",
    "image": "",
    "tags": [
      "Fighter",
      "Tank"
    ]
  },
  {
    "id": "Xayah",
    "name": "Xayah",
    "title": "the Rebel",
    "image": "",
    "tags": [
      "Marksman"
    ]
  },
  {
    "id": "Xerath",
    "name": "Xerath",
    "title": "the Magus Ascendant",
    "image": "",
    "tags": [
      "Mage",
      "Support"
    ]
  },
  {
    "id": "XinZhao",
    "name": "Xin Zhao",
    "title": "the Seneschal of Demacia",
    "image": "",
    "tags": [
      "Fighter",
      "Tank"
    ]
  },
  {
    "id": "Yasuo",
    "name": "Yasuo",
    "title": "the Unforgiven",
    "image": "",
    "tags": [
      "Fighter",
      "Assassin"
    ]
  },
  {
    "id": "Yone",
    "name": "Yone",
    "title": "the Unforgotten",
    "image": "",
    "tags": [
      "Fighter",
      "Assassin"
    ]
  },
  {
    "id": "Yorick",
    "name": "Yorick",
    "title": "Shepherd of Souls",
    "image": "",
    "tags": [
      "Fighter",
      "Tank"
    ]
  },
  {
    "id": "Yunara",
    "name": "Yunara",
    "title": "the Unbroken Faith",
    "image": "",
    "tags": [
      "Marksman"
    ]
  },
  {
    "id": "Yuumi",
    "name": "Yuumi",
    "title": "the Magical Cat",
    "image": "",
    "tags": [
      "Support",
      "Mage"
    ]
  },
  {
    "id": "Zaahen",
    "name": "Zaahen",
    "title": "The Unsundered",
    "image": "",
    "tags": [
      "Fighter"
    ]
  },
  {
    "id": "Zac",
    "name": "Zac",
    "title": "the Secret Weapon",
    "image": "",
    "tags": [
      "Tank",
      "Fighter"
    ]
  },
  {
    "id": "Zed",
    "name": "Zed",
    "title": "the Master of Shadows",
    "image": "",
    "tags": [
      "Assassin"
    ]
  },
  {
    "id": "Zeri",
    "name": "Zeri",
    "title": "The Spark of Zaun",
    "image": "",
    "tags": [
      "Marksman"
    ]
  },
  {
    "id": "Ziggs",
    "name": "Ziggs",
    "title": "the Hexplosives Expert",
    "image": "",
    "tags": [
      "Mage"
    ]
  },
  {
    "id": "Zilean",
    "name": "Zilean",
    "title": "the Chronokeeper",
    "image": "",
    "tags": [
      "Support",
      "Mage"
    ]
  },
  {
    "id": "Zoe",
    "name": "Zoe",
    "title": "the Aspect of Twilight",
    "image": "",
    "tags": [
      "Mage"
    ]
  },
  {
    "id": "Zyra",
    "name": "Zyra",
    "title": "Rise of the Thorns",
    "image": "",
    "tags": [
      "Mage",
      "Support"
    ]
  }
];

// src/utils/championNumericKeys.ts
var CANONICAL_BY_LOWER = new Map(
  OFFICIAL_173_CHAMPIONS.flatMap((c) => [
    [c.id.toLowerCase(), c.id],
    [c.name.toLowerCase(), c.id]
  ])
);

// server/riotService.ts
var TTL_ACCOUNT_MS = 10 * 60 * 1e3;
var TTL_SUMMONER_MS = 10 * 60 * 1e3;
var TTL_LEAGUE_MS = 5 * 60 * 1e3;
var TTL_MASTERY_MS = 10 * 60 * 1e3;
var TTL_LIVE_MS = 15 * 1e3;
var TTL_MATCH_IDS_MS = 3 * 60 * 1e3;
var TTL_MATCH_DETAIL_MS = 24 * 60 * 60 * 1e3;
var TTL_DDRAGON_MAP_MS = 6 * 60 * 60 * 1e3;

// server/riotHttp.ts
var MAX_RIOT_BODY_BYTES = 500 * 1024;
function setSecurityHeaders(res, options = {}) {
  applySecurityHeaders(res, {
    isApi: true,
    preserveCacheControl: options.preserveCacheControl
  });
}
function sendJson(res, status, payload, options = {}) {
  setSecurityHeaders(res, options);
  res.statusCode = status;
  res.setHeader("Content-Type", "application/json; charset=utf-8");
  res.end(JSON.stringify(payload));
}

// server/observability.ts
var testLogSink = null;
function sanitizeLogString(raw, maxLen) {
  if (typeof raw !== "string") return void 0;
  const cleaned = redactSensitiveText(raw.replace(/[\r\n\t]+/g, " ").trim()).slice(0, maxLen);
  return cleaned || void 0;
}
function buildStructuredLogRecord(input) {
  const record = {
    ts: (/* @__PURE__ */ new Date()).toISOString(),
    level: input.level,
    event: sanitizeLogString(input.event, 64) || "app_event"
  };
  const route = sanitizeLogString(input.route, 120);
  if (route) record.route = route;
  const method = sanitizeLogString(input.method, 16);
  if (method) record.method = method.toUpperCase();
  if (typeof input.status === "number" && Number.isFinite(input.status)) {
    record.status = Math.trunc(input.status);
  }
  if (typeof input.durationMs === "number" && Number.isFinite(input.durationMs)) {
    record.durationMs = Math.max(0, Math.round(input.durationMs));
  }
  const code = sanitizeLogString(input.code, 64);
  if (code) record.code = code;
  const message = sanitizeLogString(input.message, 320);
  if (message) record.message = message;
  if (input.meta) {
    const cleanMeta = {};
    for (const [k, v] of Object.entries(input.meta)) {
      if (v === void 0 || v === null) continue;
      const safeKey = k.replace(/[^a-zA-Z0-9_.-]/g, "").slice(0, 40);
      if (!safeKey) continue;
      if (typeof v === "string") {
        const s = sanitizeLogString(v, 160);
        if (s !== void 0) cleanMeta[safeKey] = s;
      } else if (typeof v === "number" && Number.isFinite(v)) {
        cleanMeta[safeKey] = v;
      } else if (typeof v === "boolean") {
        cleanMeta[safeKey] = v;
      }
    }
    if (Object.keys(cleanMeta).length > 0) {
      record.meta = cleanMeta;
    }
  }
  return record;
}
function logStructured(input) {
  const record = buildStructuredLogRecord(input);
  if (testLogSink) {
    testLogSink(record);
  }
  if (process.env.DM_SILENT_LOGS === "1") {
    return record;
  }
  const line = JSON.stringify(record);
  if (record.level === "error") {
    console.error(line);
  } else if (record.level === "warn") {
    console.warn(line);
  } else {
    console.log(line);
  }
  return record;
}
async function getHealthPayload(options = {}) {
  const cfg = getDatabaseConfigurationState();
  const version = options.version || (process.env.VERCEL_GIT_COMMIT_SHA || process.env.npm_package_version || "dev").slice(0, 16);
  let dbStatus = cfg.configured ? "ok" : "unconfigured";
  let latencyMs;
  let ok = true;
  if (cfg.configured) {
    const start = Date.now();
    try {
      const db = options.skipDbResolve ? options.db ?? null : options.db ?? await getSharedDatabase();
      if (!db) {
        dbStatus = "error";
        ok = false;
      } else {
        await Promise.race([
          db.queryOne("SELECT 1 AS ok"),
          new Promise((_resolve, reject) => {
            setTimeout(() => reject(new Error("DB_HEALTH_TIMEOUT")), 2500);
          })
        ]);
        latencyMs = Math.max(0, Date.now() - start);
        dbStatus = "ok";
      }
    } catch (err) {
      dbStatus = "error";
      ok = false;
      logStructured({
        level: "error",
        event: "health_db_check_failed",
        code: "DB_HEALTH_ERROR",
        message: err instanceof Error ? err.message : "Database ping failed"
      });
    }
  }
  return {
    ok,
    status: ok ? "healthy" : "degraded",
    version,
    uptimeSec: Math.max(0, Math.round(process.uptime())),
    timestamp: (/* @__PURE__ */ new Date()).toISOString(),
    database: {
      configured: cfg.configured,
      mode: cfg.mode,
      status: dbStatus,
      ...latencyMs !== void 0 ? { latencyMs } : {}
    }
  };
}
async function dispatchHealthRequest(req, res, options = {}) {
  applySecurityHeaders(res, { isApi: true });
  if (handleApiCors(req, res)) return;
  const method = (req.method || "GET").toUpperCase();
  if (method !== "GET" && method !== "HEAD") {
    res.setHeader("Allow", "GET, HEAD");
    sendJson(res, 405, { code: "METHOD_NOT_ALLOWED", error: "M\xE9todo no permitido. Us\xE1 GET." });
    return;
  }
  const payload = await getHealthPayload(options);
  if (method === "HEAD") {
    res.statusCode = payload.ok ? 200 : 503;
    res.setHeader("Content-Type", "application/json; charset=utf-8");
    res.end();
    return;
  }
  sendJson(res, payload.ok ? 200 : 503, payload);
}

// server/functions/health.ts
async function handler(req, res) {
  await dispatchHealthRequest(req, res);
}
export {
  handler as default
};
