// GENERADO por scripts/build_api.mjs desde server/functions/auth.ts. No editar.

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
    "script-src 'self'",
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

// server/auth/email.ts
function isEmailDeliveryConfigured() {
  const key = (process.env.RESEND_API_KEY || "").trim();
  const from = (process.env.EMAIL_FROM || "").trim();
  return Boolean(key && from);
}
async function sendViaResend(params) {
  const apiKey = (process.env.RESEND_API_KEY || "").trim();
  const from = (process.env.EMAIL_FROM || "").trim();
  if (!apiKey || !from) {
    return {
      delivered: false,
      provider: "UNCONFIGURED",
      reason: "EMAIL_PROVIDER_NOT_CONFIGURED"
    };
  }
  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json"
    },
    body: JSON.stringify({
      from,
      to: [params.to],
      subject: params.subject,
      html: params.html,
      text: params.text
    }),
    signal: AbortSignal.timeout(8e3)
  });
  if (!res.ok) {
    return {
      delivered: false,
      provider: "RESEND",
      reason: `RESEND_HTTP_${res.status}`
    };
  }
  return { delivered: true, provider: "RESEND" };
}
function escapeHtml(value) {
  return value.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");
}
function sanitizePlainTextName(value) {
  return value.replace(/[\r\n<>]/g, "").trim() || "Coach";
}
async function sendVerificationEmail(params) {
  const plainName = sanitizePlainTextName(params.displayName);
  const htmlName = escapeHtml(plainName);
  const htmlUrl = escapeHtml(params.verifyUrl);
  return sendViaResend({
    to: params.to,
    subject: "Verific\xE1 tu email en Draftmaster",
    text: `Hola ${plainName},

Confirm\xE1 tu direcci\xF3n de correo en Draftmaster usando este enlace (v\xE1lido por 24 horas):
${params.verifyUrl}

Si no creaste esta cuenta, ignor\xE1 este mensaje.`,
    html: `<p>Hola <strong>${htmlName}</strong>,</p><p>Confirm\xE1 tu direcci\xF3n de correo en Draftmaster (enlace v\xE1lido por 24 horas):</p><p><a href="${htmlUrl}">${htmlUrl}</a></p><p>Si no creaste esta cuenta, pod\xE9s ignorar este mensaje.</p>`
  });
}
async function sendPasswordResetEmail(params) {
  const plainName = sanitizePlainTextName(params.displayName);
  const htmlName = escapeHtml(plainName);
  const htmlUrl = escapeHtml(params.resetUrl);
  return sendViaResend({
    to: params.to,
    subject: "Recuperaci\xF3n de contrase\xF1a en Draftmaster",
    text: `Hola ${plainName},

Recibimos una solicitud para restablecer tu contrase\xF1a en Draftmaster (enlace v\xE1lido por 30 minutos):
${params.resetUrl}

Si no realizaste esta solicitud, ignor\xE1 este correo.`,
    html: `<p>Hola <strong>${htmlName}</strong>,</p><p>Para restablecer tu contrase\xF1a en Draftmaster (v\xE1lido por 30 minutos), us\xE1 el siguiente enlace:</p><p><a href="${htmlUrl}">${htmlUrl}</a></p><p>Si no realizaste esta solicitud, pod\xE9s ignorar este correo.</p>`
  });
}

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

// src/teamPrep/masteryProfile.ts
var MASTERY_RELEVANT_MIN_POINTS = 4e4;
var MASTERY_MIN_LEVEL = 4;
var BULK_SHARE = 0.7;
var REL_TO_TOP = 0.1;
function computeMasteryProfile(input) {
  const entries = input.map((x) => typeof x === "number" ? { masteryPoints: x } : x);
  const levelsKnown = entries.length > 0 && entries.every((e) => typeof e.masteryLevel === "number");
  const withLevel4 = levelsKnown ? entries.filter((e) => Number.isFinite(e.masteryPoints) && e.masteryPoints > 0 && e.masteryLevel >= MASTERY_MIN_LEVEL).length : null;
  const points = entries.map((e) => e.masteryPoints);
  const pts = points.filter((p) => Number.isFinite(p) && p > 0).sort((a, b) => b - a);
  const total = pts.reduce((s, p) => s + p, 0);
  if (!pts.length || total <= 0) return { withPoints: 0, relevant: 0, totalPoints: 0, relevantSharePct: 0 };
  const top = pts[0];
  let cum = 0;
  let relevant = 0;
  let relevantPts = 0;
  for (const p of pts) {
    const inBulk = cum / total < BULK_SHARE;
    if (p >= MASTERY_RELEVANT_MIN_POINTS && (inBulk || p >= REL_TO_TOP * top)) {
      relevant++;
      relevantPts += p;
    }
    cum += p;
  }
  return { withPoints: withLevel4 ?? pts.length, relevant, totalPoints: total, relevantSharePct: Math.round(relevantPts / total * 100) };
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
var REGION_ALIASES = {
  LAS: "LA2",
  LAN: "LA1",
  NA: "NA1",
  BR: "BR1",
  EUW: "EUW1",
  EUNE: "EUN1",
  JP: "JP1",
  OCE: "OC1",
  TR: "TR1"
};
var SUPPORTED_RIOT_REGIONS = Object.keys(REGION_ROUTING_TABLE);
function normalizeRiotRegion(raw) {
  if (typeof raw !== "string") return null;
  const upper = raw.trim().toUpperCase();
  if (upper in REGION_ROUTING_TABLE) {
    return upper;
  }
  if (upper in REGION_ALIASES) {
    return REGION_ALIASES[upper];
  }
  return null;
}
function getRiotRoutingForRegion(rawRegion) {
  const region = normalizeRiotRegion(rawRegion);
  if (!region) return null;
  const spec = REGION_ROUTING_TABLE[region];
  return {
    region,
    platform: spec.platform,
    platformHost: `https://${spec.platform}.api.riotgames.com`,
    accountRouting: spec.accountRouting,
    accountHost: `https://${spec.accountRouting}.api.riotgames.com`,
    matchRouting: spec.matchRouting,
    matchHost: `https://${spec.matchRouting}.api.riotgames.com`
  };
}

// src/utils/externalData.ts
var DECIMAL = /^[+-]?\d+(\.\d+)?$/;
function asNum(v) {
  if (typeof v === "number") return Number.isFinite(v) ? v : void 0;
  if (typeof v === "string") {
    const s = v.trim();
    if (!DECIMAL.test(s)) return void 0;
    const n = Number(s);
    return Number.isFinite(n) ? n : void 0;
  }
  return void 0;
}
function asCount(v) {
  const n = asNum(v);
  return n !== void 0 && n >= 0 ? n : void 0;
}
var asStr = (v) => typeof v === "string" ? v : void 0;
var asBool = (v) => typeof v === "boolean" ? v : void 0;
var asTeamId = (v) => {
  const n = asNum(v);
  return n === 100 || n === 200 ? n : void 0;
};
var isRec = (v) => !!v && typeof v === "object" && !Array.isArray(v);
var asRec = (v) => isRec(v) ? v : {};
var asRecs = (v) => Array.isArray(v) ? v.filter(isRec) : [];
var asArr = (v) => Array.isArray(v) ? v : [];
function countReader() {
  const bad = [];
  const cnt = (v, label) => {
    if (v === void 0 || v === null) return 0;
    const n = asCount(v);
    if (n === void 0) {
      bad.push(label);
      return 0;
    }
    return n;
  };
  return { bad, cnt };
}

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
var STATIC_CHAMPION_KEY_TO_ID = {
  1: "Annie",
  2: "Olaf",
  3: "Galio",
  4: "TwistedFate",
  5: "XinZhao",
  6: "Urgot",
  7: "Leblanc",
  8: "Vladimir",
  9: "Fiddlesticks",
  10: "Kayle",
  11: "MasterYi",
  12: "Alistar",
  13: "Ryze",
  14: "Sion",
  15: "Sivir",
  16: "Soraka",
  17: "Teemo",
  18: "Tristana",
  19: "Warwick",
  20: "Nunu",
  21: "MissFortune",
  22: "Ashe",
  23: "Tryndamere",
  24: "Jax",
  25: "Morgana",
  26: "Zilean",
  27: "Singed",
  28: "Evelynn",
  29: "Twitch",
  30: "Karthus",
  31: "Chogath",
  32: "Amumu",
  33: "Rammus",
  34: "Anivia",
  35: "Shaco",
  36: "DrMundo",
  37: "Sona",
  38: "Kassadin",
  39: "Irelia",
  40: "Janna",
  41: "Gangplank",
  42: "Corki",
  43: "Karma",
  44: "Taric",
  45: "Veigar",
  48: "Trundle",
  50: "Swain",
  51: "Caitlyn",
  53: "Blitzcrank",
  54: "Malphite",
  55: "Katarina",
  56: "Nocturne",
  57: "Maokai",
  58: "Renekton",
  59: "JarvanIV",
  60: "Elise",
  61: "Orianna",
  62: "MonkeyKing",
  63: "Brand",
  64: "LeeSin",
  67: "Vayne",
  68: "Rumble",
  69: "Cassiopeia",
  72: "Skarner",
  74: "Heimerdinger",
  75: "Nasus",
  76: "Nidalee",
  77: "Udyr",
  78: "Poppy",
  79: "Gragas",
  80: "Pantheon",
  81: "Ezreal",
  82: "Mordekaiser",
  83: "Yorick",
  84: "Akali",
  85: "Kennen",
  86: "Garen",
  89: "Leona",
  90: "Malzahar",
  91: "Talon",
  92: "Riven",
  96: "KogMaw",
  98: "Shen",
  99: "Lux",
  101: "Xerath",
  102: "Shyvana",
  103: "Ahri",
  104: "Graves",
  105: "Fizz",
  106: "Volibear",
  107: "Rengar",
  110: "Varus",
  111: "Nautilus",
  112: "Viktor",
  113: "Sejuani",
  114: "Fiora",
  115: "Ziggs",
  117: "Lulu",
  119: "Draven",
  120: "Hecarim",
  121: "Khazix",
  122: "Darius",
  126: "Jayce",
  127: "Lissandra",
  131: "Diana",
  133: "Quinn",
  134: "Syndra",
  136: "AurelionSol",
  141: "Kayn",
  142: "Zoe",
  143: "Zyra",
  145: "Kaisa",
  147: "Seraphine",
  150: "Gnar",
  154: "Zac",
  157: "Yasuo",
  161: "Velkoz",
  163: "Taliyah",
  164: "Camille",
  166: "Akshan",
  200: "Belveth",
  201: "Braum",
  202: "Jhin",
  203: "Kindred",
  221: "Zeri",
  222: "Jinx",
  223: "TahmKench",
  233: "Briar",
  234: "Viego",
  235: "Senna",
  236: "Lucian",
  238: "Zed",
  240: "Kled",
  245: "Ekko",
  246: "Qiyana",
  254: "Vi",
  266: "Aatrox",
  267: "Nami",
  268: "Azir",
  350: "Yuumi",
  360: "Samira",
  412: "Thresh",
  420: "Illaoi",
  421: "RekSai",
  427: "Ivern",
  429: "Kalista",
  432: "Bard",
  497: "Rakan",
  498: "Xayah",
  516: "Ornn",
  517: "Sylas",
  518: "Neeko",
  523: "Aphelios",
  526: "Rell",
  555: "Pyke",
  711: "Vex",
  777: "Yone",
  799: "Ambessa",
  800: "Mel",
  804: "Yunara",
  805: "Locke",
  875: "Sett",
  876: "Lillia",
  887: "Gwen",
  888: "Renata",
  893: "Aurora",
  895: "Nilah",
  897: "KSante",
  901: "Smolder",
  902: "Milio",
  904: "Zaahen",
  910: "Hwei",
  950: "Naafiri"
};
var CANONICAL_BY_LOWER = new Map(
  OFFICIAL_173_CHAMPIONS.flatMap((c) => [
    [c.id.toLowerCase(), c.id],
    [c.name.toLowerCase(), c.id]
  ])
);
var RIOT_NAME_ALIASES = {
  fiddlesticks: "Fiddlesticks",
  wukong: "MonkeyKing",
  monkeyking: "MonkeyKing",
  renataglasc: "Renata",
  "renata glasc": "Renata",
  nunuwillump: "Nunu",
  "nunu & willump": "Nunu",
  ksante: "KSante",
  "k'sante": "KSante",
  belveth: "Belveth",
  "bel'veth": "Belveth",
  chogath: "Chogath",
  "cho'gath": "Chogath",
  khazix: "Khazix",
  "kha'zix": "Khazix",
  velkoz: "Velkoz",
  "vel'koz": "Velkoz",
  reksai: "RekSai",
  "rek'sai": "RekSai",
  kaisa: "Kaisa",
  "kai'sa": "Kaisa",
  kogmaw: "KogMaw",
  "kog'maw": "KogMaw",
  leesin: "LeeSin",
  masteryi: "MasterYi",
  missfortune: "MissFortune",
  tahmkench: "TahmKench",
  twistedfate: "TwistedFate",
  xinzhao: "XinZhao",
  aurelionsol: "AurelionSol",
  drmundo: "DrMundo",
  jarvaniv: "JarvanIV"
};
function resolveDraftmasterChampionId(params) {
  const num2 = typeof params.numericKey === "number" ? params.numericKey : typeof params.numericKey === "string" && /^\d+$/.test(params.numericKey.trim()) ? Number(params.numericKey.trim()) : null;
  if (num2 !== null && Number.isInteger(num2) && num2 > 0) {
    const fromDynamic = params.dynamicKeyMap?.get(num2);
    if (fromDynamic) return fromDynamic;
    const fromStatic = STATIC_CHAMPION_KEY_TO_ID[num2];
    if (fromStatic) return fromStatic;
  }
  const rawName = typeof params.riotChampionName === "string" ? params.riotChampionName.trim() : void 0;
  if (rawName) {
    const lower = rawName.toLowerCase();
    const compact = lower.replace(/[^a-z0-9]/g, "");
    return CANONICAL_BY_LOWER.get(lower) || RIOT_NAME_ALIASES[lower] || RIOT_NAME_ALIASES[compact] || null;
  }
  return null;
}
function buildChampionKeyMapFromDdragonData(ddragonJson) {
  const map = /* @__PURE__ */ new Map();
  for (const [k, id] of Object.entries(STATIC_CHAMPION_KEY_TO_ID)) {
    map.set(Number(k), id);
  }
  const entries = ddragonJson?.data ? Object.values(ddragonJson.data) : [];
  for (const champ of entries) {
    const keyNum = champ?.key ? Number(champ.key) : NaN;
    const champId = champ?.id?.trim();
    if (Number.isInteger(keyNum) && keyNum > 0 && champId) {
      map.set(keyNum, champId);
    }
  }
  return map;
}

// src/companion/playerProfile.ts
function laneToRole(lane, role) {
  const l = (typeof lane === "string" ? lane : "").toUpperCase();
  const r = (typeof role === "string" ? role : "").toUpperCase();
  if (l === "TOP") return "TOP";
  if (l === "JUNGLE") return "JUNGLE";
  if (l === "MIDDLE" || l === "MID") return "MID";
  if (l === "BOTTOM" || l === "BOT") {
    if (r.includes("SUPPORT")) return "SUPPORT";
    if (r.includes("CARRY") || r === "SOLO" || r === "NONE" || r === "") return "ADC";
    return "ADC";
  }
  if (l === "UTILITY" || l === "SUPPORT") return "SUPPORT";
  return null;
}

// src/companion/matchDetail.ts
var num = (v, d = 0) => asNum(v) ?? d;
var rec = (v) => isRec(v) ? v : {};
function parsePerks(p) {
  const perks = rec(p.perks);
  const styles = Array.isArray(perks.styles) ? perks.styles.filter(isRec) : [];
  if (styles.length === 0) return null;
  const primary = styles.find((s) => s.description === "primaryStyle") ?? styles[0];
  const sub = styles.find((s) => s.description === "subStyle") ?? styles[1];
  const sel = (s) => Array.isArray(s?.selections) ? s.selections.filter(isRec).map((x) => num(x.perk)).filter((x) => x > 0) : [];
  const sp = rec(perks.statPerks);
  return {
    primaryStyle: num(primary?.style),
    subStyle: num(sub?.style),
    selections: [...sel(primary), ...sel(sub)],
    shards: [num(sp.offense), num(sp.flex), num(sp.defense)]
  };
}
function buildMatchDetail(matchDto, timelineDto, dur) {
  const info = rec(rec(matchDto).info);
  const parts = Array.isArray(info.participants) ? info.participants.filter(isRec) : [];
  if (parts.length === 0) return null;
  const minutes = Math.max(1, dur / 60);
  const teamKills = { 100: 0, 200: 0 };
  for (const p of parts) teamKills[num(p.teamId) === 200 ? 200 : 100] += num(p.kills);
  const tl = rec(timelineDto);
  const rawFrames = (Array.isArray(rec(tl.info).frames) ? rec(tl.info).frames : Array.isArray(tl.frames) ? tl.frames : []).filter(isRec);
  const purchases = [];
  const kills = [];
  const wards = [];
  const skills = /* @__PURE__ */ new Map();
  const seriesMap = /* @__PURE__ */ new Map();
  const bump = (pid) => {
    let s = seriesMap.get(pid);
    if (!s) {
      s = { participantId: pid, gold: [], xp: [], cs: [], level: [] };
      seriesMap.set(pid, s);
    }
    return s;
  };
  rawFrames.forEach((f, idx) => {
    const pf = rec(f.participantFrames);
    for (const [k, v] of Object.entries(pf)) {
      const pid = Number(k);
      if (!Number.isInteger(pid) || pid <= 0) continue;
      const fr = rec(v);
      const s = bump(pid);
      s.gold[idx] = num(fr.totalGold);
      s.xp[idx] = num(fr.xp);
      s.level[idx] = num(fr.level, 1);
      s.cs[idx] = num(fr.minionsKilled) + num(fr.jungleMinionsKilled);
    }
    const evs = Array.isArray(f.events) ? f.events.filter(isRec) : [];
    for (const e of evs) {
      const type = String(e.type ?? "");
      const ts = num(e.timestamp);
      const pid = num(e.participantId);
      if (type === "ITEM_PURCHASED" && pid > 0) purchases.push({ participantId: pid, timestampMs: ts, itemId: num(e.itemId) });
      else if (type === "ITEM_SOLD" && pid > 0) purchases.push({ participantId: pid, timestampMs: ts, itemId: num(e.itemId), sold: true });
      else if (type === "ITEM_UNDO" && pid > 0) {
        const before = num(e.beforeId);
        for (let i = purchases.length - 1; i >= 0; i--) {
          const x = purchases[i];
          if (x.participantId === pid && x.itemId === before && !x.sold) {
            purchases.splice(i, 1);
            break;
          }
        }
      } else if (type === "SKILL_LEVEL_UP" && pid > 0 && String(e.levelUpType ?? "NORMAL") === "NORMAL") {
        const arr = skills.get(pid) ?? [];
        arr.push(num(e.skillSlot));
        skills.set(pid, arr);
      } else if (type === "CHAMPION_KILL") {
        const pos = rec(e.position);
        kills.push({
          timestampMs: ts,
          killerId: num(e.killerId),
          victimId: num(e.victimId),
          assistingIds: Array.isArray(e.assistingParticipantIds) ? e.assistingParticipantIds.map((x) => num(x)).filter((x) => x > 0) : [],
          x: typeof pos.x === "number" ? pos.x : void 0,
          y: typeof pos.y === "number" ? pos.y : void 0,
          bounty: num(e.bounty) + num(e.shutdownBounty) || void 0
        });
      } else if (type === "WARD_PLACED" && num(e.creatorId) > 0) wards.push({ timestampMs: ts, participantId: num(e.creatorId), kind: "PLACED", wardType: String(e.wardType ?? "") });
      else if (type === "WARD_KILL" && num(e.killerId) > 0) wards.push({ timestampMs: ts, participantId: num(e.killerId), kind: "KILLED", wardType: String(e.wardType ?? "") });
    }
  });
  const players = parts.map((p, i) => {
    const pid = num(p.participantId, i + 1);
    const teamId = num(p.teamId) === 200 ? 200 : 100;
    const ch = rec(p.challenges);
    const cs = num(p.totalMinionsKilled) + num(p.neutralMinionsKilled);
    const items = [0, 1, 2, 3, 4, 5, 6].map((n) => num(p[`item${n}`]));
    const tk = teamKills[teamId];
    return {
      participantId: pid,
      teamId,
      championId: null,
      // lo completa el normalizador con el mapeo Draftmaster
      championName: String(p.championName ?? ""),
      role: typeof p.teamPosition === "string" && p.teamPosition ? p.teamPosition : null,
      summonerName: String(p.riotIdGameName || p.summonerName || ""),
      tagLine: typeof p.riotIdTagline === "string" ? p.riotIdTagline : void 0,
      puuid: typeof p.puuid === "string" ? p.puuid : void 0,
      win: p.win === true,
      level: num(p.champLevel, 1),
      kills: num(p.kills),
      deaths: num(p.deaths),
      assists: num(p.assists),
      cs,
      csPerMin: Math.round(cs / minutes * 10) / 10,
      goldEarned: num(p.goldEarned),
      damageToChampions: num(p.totalDamageDealtToChampions),
      damagePhysical: num(p.physicalDamageDealtToChampions),
      damageMagic: num(p.magicDamageDealtToChampions),
      damageTrue: num(p.trueDamageDealtToChampions),
      damageTaken: num(p.totalDamageTaken),
      healing: num(p.totalHeal),
      visionScore: num(p.visionScore),
      wardsPlaced: num(p.wardsPlaced),
      wardsKilled: num(p.wardsKilled),
      controlWards: num(p.visionWardsBoughtInGame),
      killParticipation: tk > 0 ? Math.min(1, (num(p.kills) + num(p.assists)) / tk) : 0,
      soloKills: num(ch.soloKills),
      doubleKills: num(p.doubleKills),
      tripleKills: num(p.tripleKills),
      quadraKills: num(p.quadraKills),
      pentaKills: num(p.pentaKills),
      damageToObjectives: num(p.damageDealtToObjectives),
      turretTakedowns: num(p.turretTakedowns) || num(p.turretKills),
      items,
      spells: [num(p.summoner1Id), num(p.summoner2Id)],
      perks: parsePerks(p),
      skillOrder: skills.get(pid) ?? []
    };
  });
  return {
    version: 1,
    players,
    purchases,
    series: [...seriesMap.values()].sort((a, b) => a.participantId - b.participantId),
    kills,
    wards,
    gameVersion: typeof info.gameVersion === "string" ? info.gameVersion : void 0
  };
}

// src/companion/postGameNormalize.ts
var RIOT_ROLE_MAP = {
  TOP: "TOP",
  JUNGLE: "JUNGLE",
  MIDDLE: "MID",
  MID: "MID",
  BOTTOM: "ADC",
  ADC: "ADC",
  UTILITY: "SUPPORT",
  SUPPORT: "SUPPORT"
};
function normalizeRole(teamPos, lane, role) {
  const tp = (asStr(teamPos) ?? "").trim().toUpperCase();
  if (tp && RIOT_ROLE_MAP[tp]) return RIOT_ROLE_MAP[tp];
  return laneToRole(lane, role);
}
function normalizeEliteKind(raw) {
  const s = (asStr(raw) ?? "").toUpperCase();
  if (s === "DRAGON") return "DRAGON";
  if (s === "BARON_NASHOR" || s === "BARON") return "BARON_NASHOR";
  if (s === "RIFTHERALD" || s === "RIFT_HERALD") return "RIFTHERALD";
  if (s === "HORDE" || s === "VOIDGRUB") return "HORDE";
  if (s === "ATAKHAN") return "ATAKHAN";
  return "OTHER";
}
function normalizeTimeline(raw, participantTeams) {
  const rawFramesAny = raw?.info?.frames ?? raw?.frames;
  if (!Array.isArray(rawFramesAny) || rawFramesAny.length === 0) return null;
  const rawFrames = rawFramesAny.filter(isRec);
  if (rawFrames.length === 0) return null;
  const frames = [];
  const events = [];
  const idOf = (v) => {
    const n = asNum(v);
    return n !== void 0 && Number.isInteger(n) ? n : void 0;
  };
  for (const f of rawFrames) {
    const ts = Math.max(0, asNum(f.timestamp) ?? 0);
    const pfOut = {};
    for (const [key, val] of Object.entries(asRec(f.participantFrames))) {
      const pid = Number(key);
      if (!Number.isInteger(pid) || pid <= 0 || !isRec(val)) continue;
      const gold = asCount(val.totalGold);
      if (gold === void 0) continue;
      const mk = countReader();
      const minions = mk.cnt(val.minionsKilled, "minionsKilled"), jungle = mk.cnt(val.jungleMinionsKilled, "jungleMinionsKilled");
      if (mk.bad.length) continue;
      const lv = asCount(val.level);
      pfOut[pid] = {
        totalGold: gold,
        xp: asCount(val.xp),
        level: lv !== void 0 && lv >= 1 ? lv : void 0,
        minionsKilled: minions,
        jungleMinionsKilled: jungle
      };
    }
    const complete = [...participantTeams.keys()].every((pid) => pfOut[pid] !== void 0);
    if (complete) frames.push({ timestampMs: ts, minute: Math.round(ts / 6e4), participants: pfOut });
    for (const ev of asRecs(f.events)) {
      const evTs = Math.max(0, asNum(ev.timestamp) ?? ts);
      const assists = asArr(ev.assistingParticipantIds).map(idOf).filter((x) => x !== void 0 && x > 0);
      const killerNum = idOf(ev.killerId);
      const victimNum = idOf(ev.victimId);
      const pos = asRec(ev.position);
      if (ev.type === "CHAMPION_KILL" && victimNum !== void 0 && victimNum > 0) {
        events.push({
          type: "CHAMPION_KILL",
          timestampMs: evTs,
          killerId: killerNum ?? 0,
          victimId: victimNum,
          assistingIds: assists,
          ...typeof pos.x === "number" && typeof pos.y === "number" ? { x: pos.x, y: pos.y } : {}
        });
      } else if (ev.type === "ELITE_MONSTER_KILL") {
        const killerId = killerNum ?? 0;
        const kt = asTeamId(ev.killerTeamId);
        const kTeam = kt ?? (participantTeams.get(killerId) ?? null);
        events.push({
          type: "ELITE_MONSTER_KILL",
          timestampMs: evTs,
          monsterType: normalizeEliteKind(ev.monsterType),
          killerTeamId: kTeam,
          killerId,
          assistingIds: assists
        });
      } else if (ev.type === "BUILDING_KILL" && asTeamId(ev.teamId)) {
        const lostTeamId = asTeamId(ev.teamId);
        const killerTeamId = lostTeamId === 100 ? 200 : 100;
        events.push({
          type: "BUILDING_KILL",
          timestampMs: evTs,
          buildingType: ev.buildingType === "INHIBITOR_BUILDING" ? "INHIBITOR_BUILDING" : "TOWER_BUILDING",
          laneType: asStr(ev.laneType),
          towerType: asStr(ev.towerType),
          lostTeamId,
          killerTeamId,
          killerId: killerNum ?? 0,
          assistingIds: assists
        });
      } else if (ev.type === "TURRET_PLATE_DESTROYED" && asTeamId(ev.teamId)) {
        const lostTeamId = asTeamId(ev.teamId);
        events.push({
          type: "TURRET_PLATE_DESTROYED",
          timestampMs: evTs,
          lostTeamId,
          killerTeamId: lostTeamId === 100 ? 200 : 100,
          killerId: killerNum ?? 0
        });
      }
    }
  }
  frames.sort((a, b) => a.timestampMs - b.timestampMs);
  events.sort((a, b) => a.timestampMs - b.timestampMs);
  return { frames, events };
}
function finalizeTeams(raw, participants) {
  const out = [];
  for (const t of raw) {
    let win = t.win;
    if (win === void 0) {
      const ws = new Set(participants.filter((p) => p.teamId === t.teamId).map((p) => p.win));
      if (ws.size === 1) win = [...ws][0];
    }
    if (win !== void 0) out.push({ ...t, win });
  }
  return out;
}
function normalizeRiotMatchToPostGame(matchDto, timelineDto, myPuuid, dynamicKeyMap) {
  const info = matchDto?.info;
  if (!isRec(info) || !Array.isArray(info.participants) || info.participants.length === 0) return null;
  const rawDuration = asNum(info.gameDuration) ?? 0;
  const durationSec = rawDuration > 25e3 ? Math.round(rawDuration / 1e3) : Math.round(rawDuration);
  const { bad, cnt } = countReader();
  const rawTeams = [];
  const teamWinById = /* @__PURE__ */ new Map();
  for (const t of asRecs(info.teams)) {
    const teamId = asTeamId(t.teamId);
    if (!teamId) continue;
    const obj = asRec(t.objectives);
    const kills = (k) => cnt(asRec(obj[k]).kills, `team${teamId}.${k}`);
    const win = asBool(t.win);
    if (win !== void 0) teamWinById.set(teamId, win);
    rawTeams.push({
      teamId,
      win,
      dragons: kills("dragon"),
      barons: kills("baron"),
      heralds: kills("riftHerald"),
      voidgrubs: kills("horde"),
      atakhan: kills("atakhan"),
      towers: kills("tower"),
      inhibitors: kills("inhibitor"),
      firstBlood: asBool(asRec(obj.champion).first)
    });
  }
  const participants = [];
  for (let idx = 0; idx < info.participants.length; idx++) {
    const p = info.participants[idx];
    if (!isRec(p)) return null;
    const pidRaw = asNum(p.participantId);
    const pid = pidRaw !== void 0 && Number.isInteger(pidRaw) && pidRaw > 0 ? pidRaw : idx + 1;
    const teamId = asTeamId(p.teamId);
    if (!teamId) return null;
    const pWin = asBool(p.win), tWin = teamWinById.get(teamId);
    if (pWin !== void 0 && tWin !== void 0 && pWin !== tWin) return null;
    const win = pWin ?? tWin;
    if (win === void 0) return null;
    const ch = asRec(p.challenges);
    participants.push({
      participantId: pid,
      teamId,
      puuid: asStr(p.puuid),
      summonerName: asStr(p.riotIdGameName) || asStr(p.summonerName),
      championId: resolveDraftmasterChampionId({
        numericKey: asNum(p.championId),
        riotChampionName: asStr(p.championName),
        dynamicKeyMap
      }),
      role: normalizeRole(p.teamPosition || p.individualPosition),
      win,
      kills: cnt(p.kills, "kills"),
      deaths: cnt(p.deaths, "deaths"),
      assists: cnt(p.assists, "assists"),
      cs: cnt(p.totalMinionsKilled, "totalMinionsKilled") + cnt(p.neutralMinionsKilled, "neutralMinionsKilled"),
      goldEarned: cnt(p.goldEarned, "goldEarned"),
      damageToChampions: cnt(p.totalDamageDealtToChampions, "totalDamageDealtToChampions"),
      damageToObjectives: cnt(p.damageDealtToObjectives, "damageDealtToObjectives"),
      visionScore: cnt(p.visionScore, "visionScore"),
      wardsPlaced: cnt(p.wardsPlaced, "wardsPlaced"),
      wardsKilled: cnt(p.wardsKilled, "wardsKilled"),
      controlWardsBought: cnt(p.visionWardsBoughtInGame, "visionWardsBoughtInGame"),
      turretKills: cnt(p.turretKills, "turretKills"),
      soloKills: asCount(ch.soloKills),
      // opcionales del modelo: inválido = ausente (undefined), no 0
      timeCcOthers: asCount(p.timeCCingOthers)
    });
  }
  if (bad.length) return null;
  const teams = finalizeTeams(rawTeams, participants);
  const me = participants.find((p) => p.puuid && p.puuid === myPuuid);
  if (!me) return null;
  const teamMap = /* @__PURE__ */ new Map();
  for (const p of participants) teamMap.set(p.participantId, p.teamId);
  const timeline = normalizeTimeline(timelineDto, teamMap);
  const meta = asRec(matchDto?.metadata);
  const endTs = asNum(info.gameEndTimestamp), createTs = asNum(info.gameCreation), queue = asNum(info.queueId);
  const riotMatchId = asStr(meta.matchId) || (createTs !== void 0 ? `MATCH_${createTs}` : void 0);
  if (!riotMatchId) return null;
  return {
    matchId: riotMatchId,
    source: "RIOT_MATCH_V5",
    queueId: queue ?? null,
    createdAtMs: endTs ?? createTs ?? null,
    durationSec,
    myParticipantId: me.participantId,
    myPuuid,
    participants,
    teams,
    timeline,
    detail: (() => {
      const d = buildMatchDetail(matchDto, timelineDto, durationSec);
      if (d) for (const pl of d.players) {
        const px = participants.find((x) => x.participantId === pl.participantId);
        pl.championId = px?.championId ?? null;
        if (px) {
          pl.win = px.win;
          pl.teamId = px.teamId;
        }
      }
      return d;
    })()
  };
}

// server/riotService.ts
var RiotApiError = class extends Error {
  constructor(status, code, message, retryAfterSec) {
    super(message);
    this.name = "RiotApiError";
    this.status = status;
    this.code = code;
    this.retryAfterSec = retryAfterSec;
  }
};
var BoundedTtlCache = class {
  constructor(maxEntries = 2e3) {
    this.map = /* @__PURE__ */ new Map();
    this.maxEntries = maxEntries;
  }
  get(key, now) {
    const entry = this.map.get(key);
    if (!entry) return void 0;
    if (now >= entry.expiresAt) {
      this.map.delete(key);
      return void 0;
    }
    return entry.value;
  }
  set(key, value, ttlMs, now) {
    if (this.map.size >= this.maxEntries && !this.map.has(key)) {
      const oldestKey = this.map.keys().next().value;
      if (oldestKey !== void 0) this.map.delete(oldestKey);
    }
    this.map.set(key, { value, expiresAt: now + ttlMs });
  }
  clear() {
    this.map.clear();
  }
};
var TTL_ACCOUNT_MS = 10 * 60 * 1e3;
var TTL_SUMMONER_MS = 10 * 60 * 1e3;
var TTL_LEAGUE_MS = 5 * 60 * 1e3;
var TTL_MASTERY_MS = 10 * 60 * 1e3;
var TTL_LIVE_MS = 15 * 1e3;
var TTL_MATCH_IDS_MS = 3 * 60 * 1e3;
var TTL_MATCH_DETAIL_MS = 24 * 60 * 60 * 1e3;
var TTL_DDRAGON_MAP_MS = 6 * 60 * 60 * 1e3;
var MAX_RETRY_WAIT_MS = 4500;
var FETCH_TIMEOUT_MS = 1e4;
var PUUID_REGEX = /^[a-zA-Z0-9_-]{30,140}$/;
var MATCH_ID_REGEX = /^[A-Z0-9]{2,8}_\d{1,20}$/;
var QUEUE_GROUP = {
  420: "SOLO",
  // Ranked Solo/Duo
  440: "FLEX",
  // Ranked Flex
  400: "NORMAL",
  // Normal Draft
  430: "NORMAL",
  // Blind Pick
  490: "NORMAL",
  // Quickplay
  700: "CLASH"
};
var ID_QUERIES = [
  { group: "SOLO", params: { queue: 420 } },
  { group: "FLEX", params: { queue: 440 } },
  { group: "NORMAL", params: { type: "normal" } },
  { group: "CLASH", params: { queue: 700 } }
];
var ID_PAGE_SIZE = 100;
var ID_MAX_PAGES = 12;
var DEFAULT_NEW_MATCH_BUDGET = 40;
var MAX_NEW_MATCH_BUDGET = 60;
var MAX_KNOWN_IDS = 5e3;
var SYNC_DISCOVERY_BUDGET_MS = 11e3;
var SYNC_TOTAL_BUDGET_MS = 22e3;
var RIOT_POSITION_TO_ROLE = {
  TOP: "TOP",
  JUNGLE: "JUNGLE",
  MIDDLE: "MID",
  MID: "MID",
  BOTTOM: "ADC",
  ADC: "ADC",
  UTILITY: "SUPPORT",
  SUPPORT: "SUPPORT"
};
function parseMatchDraft(dto, matchId) {
  const info = dto?.info;
  if (!info?.participants?.length) return null;
  const roleMap = { TOP: "TOP", JUNGLE: "JUNGLE", MIDDLE: "MID", BOTTOM: "ADC", UTILITY: "SUPPORT" };
  const side = (teamId) => {
    const team = info.teams?.find((t) => t.teamId === teamId);
    return {
      picks: info.participants.filter((p) => p.teamId === teamId && typeof p.championId === "number").map((p) => ({
        role: roleMap[String(p.teamPosition || p.individualPosition || "").toUpperCase()] ?? null,
        championKey: p.championId,
        championName: String(p.championName ?? "")
      })),
      bans: [...team?.bans ?? []].sort((a, b) => (a.pickTurn ?? 0) - (b.pickTurn ?? 0)).map((b) => typeof b.championId === "number" ? b.championId : -1),
      win: typeof team?.win === "boolean" ? team.win : null
    };
  };
  const v = /^(\d+)\.(\d+)/.exec(String(info.gameVersion ?? ""));
  const blue = side(100), red = side(200);
  if (!blue.picks.length || !red.picks.length) return null;
  return { matchId, patch: v ? `${Number(v[1]) + 10}.${Number(v[2])}` : null, queueId: typeof info.queueId === "number" ? info.queueId : null, durationSec: typeof info.gameDuration === "number" ? info.gameDuration : null, blue, red };
}
function sanitizeSecret(text, secret) {
  if (!secret) return text;
  return text.split(secret).join("[REDACTED]");
}
function normalizeRiotIdInput(rawGameName, rawTagLine) {
  if (typeof rawGameName !== "string" || typeof rawTagLine !== "string") {
    throw new RiotApiError(400, "RIOT_INVALID_INPUT", "Deb\xE9s enviar gameName y tagLine v\xE1lidos.");
  }
  const gameName = rawGameName.trim();
  const tagLine = rawTagLine.trim().replace(/^#+/, "");
  if (gameName.length < 1 || gameName.length > 32) {
    throw new RiotApiError(400, "RIOT_INVALID_INPUT", "gameName debe tener entre 1 y 32 caracteres.");
  }
  if (tagLine.length < 1 || tagLine.length > 10) {
    throw new RiotApiError(400, "RIOT_INVALID_INPUT", "tagLine debe tener entre 1 y 10 caracteres.");
  }
  if (/[/?#\\]/.test(gameName) || /[/?#\\]/.test(tagLine)) {
    throw new RiotApiError(400, "RIOT_INVALID_INPUT", "gameName o tagLine contiene caracteres inv\xE1lidos.");
  }
  return { gameName, tagLine };
}
function validatePuuidInput(rawPuuid) {
  if (typeof rawPuuid !== "string") {
    throw new RiotApiError(400, "RIOT_INVALID_PUUID", "PUUID inv\xE1lido.");
  }
  const puuid = rawPuuid.trim();
  if (!PUUID_REGEX.test(puuid)) {
    throw new RiotApiError(400, "RIOT_INVALID_PUUID", "Formato de PUUID inv\xE1lido.");
  }
  return puuid;
}
function validateMatchIdInput(rawMatchId) {
  if (typeof rawMatchId !== "string") {
    throw new RiotApiError(400, "RIOT_INVALID_MATCH_ID", "matchId inv\xE1lido.");
  }
  const matchId = rawMatchId.trim();
  if (!MATCH_ID_REGEX.test(matchId)) {
    throw new RiotApiError(400, "RIOT_INVALID_MATCH_ID", "Formato de matchId inv\xE1lido.");
  }
  return matchId;
}
function validateNumericChampionId(rawChampId) {
  const num2 = typeof rawChampId === "number" ? rawChampId : typeof rawChampId === "string" && /^\d+$/.test(rawChampId.trim()) ? Number(rawChampId.trim()) : NaN;
  if (!Number.isInteger(num2) || num2 <= 0 || num2 > 99999) {
    throw new RiotApiError(400, "RIOT_INVALID_CHAMPION_ID", "ID num\xE9rico de campe\xF3n inv\xE1lido.");
  }
  return num2;
}
function requireRouting(rawRegion) {
  const routing = getRiotRoutingForRegion(rawRegion);
  if (!routing) {
    throw new RiotApiError(400, "RIOT_INVALID_REGION", "Regi\xF3n de Riot no soportada.");
  }
  return routing;
}
function parseRateLimitHeader(header) {
  if (!header) return [];
  return header.split(",").map((part) => {
    const [c, w] = part.trim().split(":").map(Number);
    return Number.isFinite(c) && Number.isFinite(w) && w > 0 ? { count: c, windowSec: w } : null;
  }).filter((x) => x !== null);
}
function normalizeRiotApiKey(raw) {
  let cleaned = raw.replace(/[\r\n]+/g, "").trim();
  if (cleaned.startsWith('"') && cleaned.endsWith('"') || cleaned.startsWith("'") && cleaned.endsWith("'")) {
    cleaned = cleaned.slice(1, -1).trim();
  }
  cleaned = cleaned.replace(/^(?:RIOT_API_KEY\s*=\s*|X-Riot-Token\s*:\s*)/i, "").trim();
  if (cleaned.startsWith('"') && cleaned.endsWith('"') || cleaned.startsWith("'") && cleaned.endsWith("'")) {
    cleaned = cleaned.slice(1, -1).trim();
  }
  return cleaned;
}
function createRiotService(opts = {}) {
  const cache = new BoundedTtlCache(2500);
  const inFlight = /* @__PURE__ */ new Map();
  let globalCooldownUntilMs = 0;
  const getApiKey = () => normalizeRiotApiKey(opts.apiKey ?? process.env.RIOT_API_KEY ?? "");
  const fetchImpl = opts.fetchFn ?? ((url, init) => fetch(url, init));
  const nowFn = opts.nowFn ?? (() => Date.now());
  const sleepFn = opts.sleepFn ?? ((ms) => new Promise((resolve) => setTimeout(resolve, ms)));
  const isConfigured = () => getApiKey().length > 0;
  async function riotFetchJson(url, cacheKey, ttlMs, options = {}) {
    const apiKey = getApiKey();
    if (!apiKey) {
      throw new RiotApiError(
        503,
        "RIOT_API_NOT_CONFIGURED",
        "La integraci\xF3n con Riot API no est\xE1 configurada en el servidor (falta RIOT_API_KEY)."
      );
    }
    const now = nowFn();
    if (!options.forceRefresh) {
      const cached = cache.get(cacheKey, now);
      if (cached !== void 0) return cached;
    }
    const existingPromise = inFlight.get(cacheKey);
    if (existingPromise) {
      return existingPromise;
    }
    const run = async () => {
      const currentNow = nowFn();
      if (globalCooldownUntilMs > currentNow) {
        const waitMs = globalCooldownUntilMs - currentNow;
        if (waitMs <= MAX_RETRY_WAIT_MS) {
          await sleepFn(waitMs);
        } else {
          throw new RiotApiError(
            429,
            "RIOT_RATE_LIMITED",
            "L\xEDmite de solicitudes de Riot API activo. Esper\xE1 unos segundos antes de reintentar.",
            Math.ceil(waitMs / 1e3)
          );
        }
      }
      const maxAttempts = 3;
      let lastError = null;
      for (let attempt = 0; attempt < maxAttempts; attempt++) {
        let response;
        try {
          response = await fetchImpl(url, {
            method: "GET",
            headers: {
              "X-Riot-Token": apiKey,
              Accept: "application/json"
            },
            signal: AbortSignal.timeout(FETCH_TIMEOUT_MS)
          });
        } catch (err) {
          lastError = new RiotApiError(
            502,
            "RIOT_NETWORK_ERROR",
            sanitizeSecret(`Error de red al conectar con Riot API: ${err?.message || "sin conexi\xF3n"}`, apiKey)
          );
          if (attempt < maxAttempts - 1) {
            await sleepFn(300 * (attempt + 1));
            continue;
          }
          throw lastError;
        }
        const appLimits = parseRateLimitHeader(response.headers?.get?.("x-app-rate-limit") ?? null);
        const appCounts = parseRateLimitHeader(response.headers?.get?.("x-app-rate-limit-count") ?? null);
        for (const lim of appLimits) {
          const used = appCounts.find((c) => c.windowSec === lim.windowSec);
          if (used && used.count >= lim.count) {
            const softWait = Math.min(1e3, lim.windowSec * 100);
            globalCooldownUntilMs = Math.max(globalCooldownUntilMs, nowFn() + softWait);
          }
        }
        if (response.ok) {
          const data = await response.json();
          cache.set(cacheKey, data, ttlMs, nowFn());
          return data;
        }
        const status = response.status;
        if (status === 404 && options.allow404Null) {
          cache.set(cacheKey, null, ttlMs, nowFn());
          return null;
        }
        if (status === 429) {
          const retryRaw = response.headers?.get?.("retry-after");
          const retrySec = retryRaw && /^\d+$/.test(retryRaw.trim()) ? Number(retryRaw.trim()) : 2;
          const waitMs = Math.max(500, retrySec * 1e3);
          globalCooldownUntilMs = Math.max(globalCooldownUntilMs, nowFn() + waitMs);
          if (attempt < maxAttempts - 1 && waitMs <= MAX_RETRY_WAIT_MS) {
            await sleepFn(waitMs);
            continue;
          }
          throw new RiotApiError(
            429,
            "RIOT_RATE_LIMITED",
            `L\xEDmite de solicitudes de Riot API alcanzado (HTTP 429). Reintent\xE1 en ${retrySec}s.`,
            retrySec
          );
        }
        if (status >= 500 && status <= 599) {
          lastError = new RiotApiError(
            502,
            "RIOT_UPSTREAM_ERROR",
            `Riot API devolvi\xF3 un error temporal del servidor (HTTP ${status}).`
          );
          if (attempt < maxAttempts - 1) {
            await sleepFn(350 * (attempt + 1));
            continue;
          }
          throw lastError;
        }
        if (status === 401 || status === 403) {
          let upstreamMsg = "";
          try {
            const errBody = await response.json();
            if (typeof errBody?.status?.message === "string") {
              upstreamMsg = sanitizeSecret(errBody.status.message, apiKey).slice(0, 120);
            }
          } catch {
            upstreamMsg = "";
          }
          const hasRgapiFormat = /^RGAPI-[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
            apiKey
          );
          const formatHint = !hasRgapiFormat ? " El formato de RIOT_API_KEY no coincide con una clave RGAPI-<UUID>." : upstreamMsg ? ` (${upstreamMsg}).` : ".";
          throw new RiotApiError(
            status,
            "RIOT_AUTH_ERROR",
            `Riot API rechaz\xF3 la credencial del servidor (HTTP ${status})${formatHint} Verific\xE1 que RIOT_API_KEY sea v\xE1lida y est\xE9 vigente.`
          );
        }
        if (status === 404) {
          throw new RiotApiError(
            404,
            "RIOT_NOT_FOUND",
            "No se encontr\xF3 el jugador o recurso solicitado en esa regi\xF3n de Riot."
          );
        }
        if (status === 400) {
          throw new RiotApiError(
            400,
            "RIOT_BAD_REQUEST",
            "La solicitud a Riot API contiene par\xE1metros inv\xE1lidos (HTTP 400)."
          );
        }
        throw new RiotApiError(
          status || 502,
          "RIOT_HTTP_ERROR",
          `Riot API devolvi\xF3 un estado inesperado (HTTP ${status}).`
        );
      }
      throw lastError ?? new RiotApiError(502, "RIOT_UPSTREAM_ERROR", "Error al consultar Riot API.");
    };
    const promise = run().finally(() => {
      inFlight.delete(cacheKey);
    });
    inFlight.set(cacheKey, promise);
    return promise;
  }
  async function getChampionKeyMap() {
    const cacheKey = "ddragon:championKeyMap";
    const cached = cache.get(cacheKey, nowFn());
    if (cached) return cached;
    try {
      const versionsRes = await fetchImpl("https://ddragon.leagueoflegends.com/api/versions.json", { signal: AbortSignal.timeout(FETCH_TIMEOUT_MS) });
      if (versionsRes.ok) {
        const versions = await versionsRes.json();
        const latest = Array.isArray(versions) && versions[0] ? versions[0] : null;
        if (latest) {
          const champRes = await fetchImpl(
            `https://ddragon.leagueoflegends.com/cdn/${encodeURIComponent(latest)}/data/en_US/champion.json`,
            { signal: AbortSignal.timeout(FETCH_TIMEOUT_MS) }
          );
          if (champRes.ok) {
            const champJson = await champRes.json();
            const map = buildChampionKeyMapFromDdragonData(champJson);
            cache.set(cacheKey, map, TTL_DDRAGON_MAP_MS, nowFn());
            return map;
          }
        }
      }
    } catch {
    }
    const fallback = buildChampionKeyMapFromDdragonData(null);
    cache.set(cacheKey, fallback, 5 * 60 * 1e3, nowFn());
    return fallback;
  }
  async function getAccountByRiotId(rawGameName, rawTagLine, rawRegion, forceRefresh = false) {
    const { gameName, tagLine } = normalizeRiotIdInput(rawGameName, rawTagLine);
    const routing = requireRouting(rawRegion);
    const url = `${routing.accountHost}/riot/account/v1/accounts/by-riot-id/${encodeURIComponent(
      gameName
    )}/${encodeURIComponent(tagLine)}`;
    const key = `account:riot-id:${routing.accountRouting}:${gameName.toLowerCase()}#${tagLine.toLowerCase()}`;
    return riotFetchJson(url, key, TTL_ACCOUNT_MS, { forceRefresh });
  }
  async function getAccountByPuuid(rawPuuid, rawRegion, forceRefresh = false) {
    const puuid = validatePuuidInput(rawPuuid);
    const routing = requireRouting(rawRegion);
    const url = `${routing.accountHost}/riot/account/v1/accounts/by-puuid/${encodeURIComponent(puuid)}`;
    const key = `account:puuid:${routing.accountRouting}:${puuid}`;
    return riotFetchJson(url, key, TTL_ACCOUNT_MS, { forceRefresh });
  }
  async function getSummonerByPuuid(rawPuuid, rawRegion, forceRefresh = false) {
    const puuid = validatePuuidInput(rawPuuid);
    const routing = requireRouting(rawRegion);
    const url = `${routing.platformHost}/lol/summoner/v4/summoners/by-puuid/${encodeURIComponent(puuid)}`;
    const key = `summoner:puuid:${routing.platform}:${puuid}`;
    return riotFetchJson(url, key, TTL_SUMMONER_MS, { forceRefresh });
  }
  async function getChampionMasteriesByPuuid(rawPuuid, rawRegion, forceRefresh = false) {
    const puuid = validatePuuidInput(rawPuuid);
    const routing = requireRouting(rawRegion);
    const url = `${routing.platformHost}/lol/champion-mastery/v4/champion-masteries/by-puuid/${encodeURIComponent(
      puuid
    )}`;
    const key = `mastery:all:${routing.platform}:${puuid}`;
    return riotFetchJson(url, key, TTL_MASTERY_MS, { forceRefresh });
  }
  async function getChampionMasteryByChampion(rawPuuid, rawRegion, rawChampionId, forceRefresh = false) {
    const puuid = validatePuuidInput(rawPuuid);
    const routing = requireRouting(rawRegion);
    const championId = validateNumericChampionId(rawChampionId);
    const url = `${routing.platformHost}/lol/champion-mastery/v4/champion-masteries/by-puuid/${encodeURIComponent(
      puuid
    )}/by-champion/${championId}`;
    const key = `mastery:one:${routing.platform}:${puuid}:${championId}`;
    return riotFetchJson(url, key, TTL_MASTERY_MS, {
      forceRefresh,
      allow404Null: true
    });
  }
  async function getActiveGameByPuuid(rawPuuid, rawRegion, forceRefresh = false) {
    const puuid = validatePuuidInput(rawPuuid);
    const routing = requireRouting(rawRegion);
    const url = `${routing.platformHost}/lol/spectator/v5/active-games/by-summoner/${encodeURIComponent(puuid)}`;
    const key = `live:${routing.platform}:${puuid}`;
    return riotFetchJson(url, key, TTL_LIVE_MS, { forceRefresh, allow404Null: true });
  }
  async function getLeagueEntriesByPuuid(rawPuuid, rawRegion, forceRefresh = false) {
    const puuid = validatePuuidInput(rawPuuid);
    const routing = requireRouting(rawRegion);
    const url = `${routing.platformHost}/lol/league/v4/entries/by-puuid/${encodeURIComponent(puuid)}`;
    const key = `league:puuid:${routing.platform}:${puuid}`;
    return riotFetchJson(url, key, TTL_LEAGUE_MS, { forceRefresh });
  }
  async function getMatchIdsByPuuid(rawPuuid, rawRegion, options = {}) {
    const puuid = validatePuuidInput(rawPuuid);
    const routing = requireRouting(rawRegion);
    const count = Math.max(1, Math.min(ID_PAGE_SIZE, Math.floor(options.count ?? 15)));
    const start = Math.max(0, Math.floor(options.start ?? 0));
    const params = new URLSearchParams({
      start: String(start),
      count: String(count)
    });
    if (typeof options.queue === "number" && Number.isInteger(options.queue) && options.queue > 0) {
      params.set("queue", String(options.queue));
    }
    if (typeof options.type === "string" && ["ranked", "normal", "tourney", "tutorial"].includes(options.type)) {
      params.set("type", options.type);
    }
    const url = `${routing.matchHost}/lol/match/v5/matches/by-puuid/${encodeURIComponent(
      puuid
    )}/ids?${params.toString()}`;
    const key = `matchIds:${routing.matchRouting}:${puuid}:${params.toString()}`;
    return riotFetchJson(url, key, TTL_MATCH_IDS_MS, {
      forceRefresh: options.forceRefresh
    });
  }
  async function getMatchById(rawMatchId, rawRegion) {
    const matchId = validateMatchIdInput(rawMatchId);
    const routing = requireRouting(rawRegion);
    const url = `${routing.matchHost}/lol/match/v5/matches/${encodeURIComponent(matchId)}`;
    const key = `match:${routing.matchRouting}:${matchId}`;
    return riotFetchJson(url, key, TTL_MATCH_DETAIL_MS, {
      allow404Null: true
    });
  }
  async function getMatchDraft(rawMatchId, rawRegion) {
    const matchId = validateMatchIdInput(rawMatchId);
    return parseMatchDraft(await getMatchById(matchId, rawRegion), matchId);
  }
  async function getMatchTimeline(rawMatchId, rawRegion) {
    const matchId = validateMatchIdInput(rawMatchId);
    const routing = requireRouting(rawRegion);
    const url = `${routing.matchHost}/lol/match/v5/matches/${encodeURIComponent(matchId)}/timeline`;
    const key = `matchTimeline:${routing.matchRouting}:${matchId}`;
    return riotFetchJson(url, key, TTL_MATCH_DETAIL_MS, {
      allow404Null: true
    });
  }
  async function getMatchAnalysis(rawMatchId, rawRegion, rawPuuid) {
    const matchId = validateMatchIdInput(rawMatchId);
    const routing = requireRouting(rawRegion);
    const puuid = validatePuuidInput(rawPuuid);
    const [matchDto, timelineDto, keyMap] = await Promise.all([
      getMatchById(matchId, routing.region),
      getMatchTimeline(matchId, routing.region).catch(() => null),
      getChampionKeyMap()
    ]);
    if (!matchDto) return null;
    return normalizeRiotMatchToPostGame(matchDto, timelineDto, puuid, keyMap);
  }
  function extractRankedSummary(entries) {
    const toEntry = (raw) => {
      if (!raw || !raw.tier) return null;
      return {
        queueType: raw.queueType || "UNKNOWN",
        tier: raw.tier,
        rank: raw.rank || "",
        leaguePoints: typeof raw.leaguePoints === "number" ? raw.leaguePoints : 0,
        wins: typeof raw.wins === "number" ? raw.wins : 0,
        losses: typeof raw.losses === "number" ? raw.losses : 0,
        hotStreak: Boolean(raw.hotStreak)
      };
    };
    const solo = entries.find((e) => e.queueType === "RANKED_SOLO_5x5");
    const flex = entries.find((e) => e.queueType === "RANKED_FLEX_SR");
    return {
      rankedSolo: toEntry(solo),
      rankedFlex: toEntry(flex)
    };
  }
  async function resolveAccount(input) {
    const routing = requireRouting(input.region);
    const force = Boolean(input.forceRefresh);
    const account = input.puuid ? await getAccountByPuuid(input.puuid, routing.region, force) : await getAccountByRiotId(input.gameName, input.tagLine, routing.region, force);
    const puuid = validatePuuidInput(account.puuid);
    let summoner;
    try {
      summoner = await getSummonerByPuuid(puuid, routing.region, force);
    } catch (err) {
      if (err instanceof RiotApiError && err.status === 404) {
        throw new RiotApiError(
          404,
          "RIOT_SUMMONER_NOT_IN_REGION",
          `La cuenta ${account.gameName || ""}#${account.tagLine || ""} existe en Riot, pero no tiene perfil de League of Legends en ${routing.region}. Verific\xE1 la regi\xF3n elegida.`
        );
      }
      throw err;
    }
    const leagueEntries = await getLeagueEntriesByPuuid(puuid, routing.region, force).catch(() => []);
    const { rankedSolo, rankedFlex } = extractRankedSummary(leagueEntries);
    return {
      puuid,
      gameName: account.gameName || String(input.gameName || "").trim(),
      tagLine: account.tagLine || String(input.tagLine || "").trim(),
      region: routing.region,
      accountRouting: routing.accountRouting,
      matchRouting: routing.matchRouting,
      summonerLevel: typeof summoner.summonerLevel === "number" ? summoner.summonerLevel : null,
      profileIconId: typeof summoner.profileIconId === "number" ? summoner.profileIconId : null,
      rankedSolo,
      rankedFlex,
      resolvedAt: new Date(nowFn()).toISOString(),
      ownershipVerified: false
    };
  }
  function sanitizeKnownIds(raw) {
    const out = /* @__PURE__ */ new Set();
    if (!Array.isArray(raw)) return out;
    for (const id of raw.slice(0, MAX_KNOWN_IDS)) {
      if (typeof id === "string" && MATCH_ID_REGEX.test(id.trim())) out.add(id.trim());
    }
    return out;
  }
  async function syncPlayer(input) {
    const resolved = await resolveAccount(input);
    const routing = requireRouting(resolved.region);
    const force = Boolean(input.forceRefresh);
    const budget = Math.max(
      1,
      Math.min(MAX_NEW_MATCH_BUDGET, Math.floor(input.maxNewMatches ?? input.matchCount ?? DEFAULT_NEW_MATCH_BUDGET))
    );
    const syncedAt = new Date(nowFn()).toISOString();
    const known = typeof input.expectedPuuid === "string" && input.expectedPuuid === resolved.puuid ? sanitizeKnownIds(input.knownMatchIds) : /* @__PURE__ */ new Set();
    const [masteries, keyMap] = await Promise.all([
      getChampionMasteriesByPuuid(resolved.puuid, routing.region, force),
      getChampionKeyMap()
    ]);
    const masteryEntries = [];
    const numericByChamp = /* @__PURE__ */ new Map();
    for (const m of [...masteries].sort((a, b) => b.championPoints - a.championPoints)) {
      const champId = resolveDraftmasterChampionId({ numericKey: m.championId, dynamicKeyMap: keyMap });
      if (!champId) continue;
      numericByChamp.set(champId, m.championId);
      masteryEntries.push({
        championId: champId,
        masteryLevel: m.championLevel,
        masteryPoints: m.championPoints,
        lastPlayTime: m.lastPlayTime ? new Date(m.lastPlayTime).toISOString() : null
      });
    }
    const masteryHighlights = masteryEntries.slice(0, 12).map((m) => ({ ...m, numericChampionId: numericByChamp.get(m.championId) ?? 0 }));
    const startedAt = Date.now();
    const pending = [];
    let moreHistoryPossible = false;
    const discovered = await Promise.all(
      ID_QUERIES.map(async (q) => {
        const items = [];
        let more2 = false;
        for (let page = 0; page < ID_MAX_PAGES; page++) {
          if (Date.now() - startedAt > SYNC_DISCOVERY_BUDGET_MS) {
            more2 = true;
            break;
          }
          let ids = [];
          try {
            ids = await getMatchIdsByPuuid(resolved.puuid, routing.region, {
              count: ID_PAGE_SIZE,
              start: page * ID_PAGE_SIZE,
              ...q.params,
              forceRefresh: force
            });
          } catch (err) {
            if (err instanceof RiotApiError && (err.status === 401 || err.status === 403 || err.status === 429)) throw err;
            break;
          }
          const unknown = ids.filter((id) => !known.has(id));
          unknown.forEach((id) => items.push({ id, group: q.group }));
          const fullPage = ids.length >= ID_PAGE_SIZE;
          if (unknown.length > 0) {
            if (fullPage) more2 = true;
            break;
          }
          if (!fullPage) break;
          if (page === ID_MAX_PAGES - 1 && fullPage) more2 = true;
        }
        return { items, more: more2 };
      })
    );
    for (const d of discovered) {
      pending.push(...d.items);
      if (d.more) moreHistoryPossible = true;
    }
    const byGroup = /* @__PURE__ */ new Map();
    for (const p of pending) byGroup.set(p.group, [...byGroup.get(p.group) || [], p.id]);
    const order = [];
    let more = true;
    for (let i = 0; more; i++) {
      more = false;
      for (const q of ID_QUERIES) {
        const list = byGroup.get(q.group) || [];
        if (i < list.length) {
          order.push({ id: list[i] });
          more = true;
        }
      }
    }
    const seen = /* @__PURE__ */ new Set();
    const toFetch = order.filter((o) => seen.has(o.id) ? false : (seen.add(o.id), true));
    const batchIds = toFetch.slice(0, budget).map((o) => o.id);
    const matches = [];
    let matchesFailed = 0;
    let rateLimitError = null;
    let timeBudgetHit = false;
    for (let i = 0; i < batchIds.length; i += 4) {
      if (Date.now() - startedAt > SYNC_TOTAL_BUDGET_MS) {
        timeBudgetHit = true;
        break;
      }
      const settled = await Promise.all(
        batchIds.slice(i, i + 4).map(
          (mid) => getMatchById(mid, routing.region).then((dto) => dto ? { id: mid, dto } : null).catch((err) => {
            matchesFailed++;
            if (err instanceof RiotApiError && err.status === 429 && !rateLimitError) rateLimitError = err;
            return null;
          })
        )
      );
      for (const m of settled) if (m) matches.push(m);
      if (rateLimitError) break;
    }
    if (rateLimitError && matches.length === 0) throw rateLimitError;
    const backlogRemaining = Math.max(0, toFetch.length - matches.length);
    if (timeBudgetHit && backlogRemaining > 0) moreHistoryPossible = true;
    const newMatches = [];
    const ignoredMatchIds = [];
    let remakesSkipped = 0;
    let nonSrSkipped = 0;
    for (const { id: requestedId, dto: match } of matches) {
      const info = match.info;
      const matchId = requestedId;
      if (!info || !Array.isArray(info.participants)) {
        ignoredMatchIds.push(requestedId);
        continue;
      }
      const group = typeof info.queueId === "number" ? QUEUE_GROUP[info.queueId] : void 0;
      if (!group) {
        nonSrSkipped++;
        ignoredMatchIds.push(matchId);
        continue;
      }
      const duration = typeof info.gameDuration === "number" ? info.gameDuration : 0;
      const me = info.participants.find((p) => p.puuid === resolved.puuid);
      if (!me) {
        ignoredMatchIds.push(matchId);
        continue;
      }
      if (duration < 300 || me.gameEndedInEarlySurrender) {
        remakesSkipped++;
        ignoredMatchIds.push(matchId);
        continue;
      }
      const champId = resolveDraftmasterChampionId({
        numericKey: me.championId,
        riotChampionName: me.championName,
        dynamicKeyMap: keyMap
      });
      if (!champId) {
        ignoredMatchIds.push(matchId);
        continue;
      }
      const endMs = typeof info.gameEndTimestamp === "number" ? info.gameEndTimestamp : typeof info.gameCreation === "number" ? info.gameCreation + duration * 1e3 : 0;
      newMatches.push({
        matchId,
        endMs,
        queueGroup: group,
        championId: champId,
        role: RIOT_POSITION_TO_ROLE[(me.teamPosition || "").trim().toUpperCase()] ?? null,
        win: Boolean(me.win),
        kills: typeof me.kills === "number" ? me.kills : 0,
        deaths: typeof me.deaths === "number" ? me.deaths : 0,
        assists: typeof me.assists === "number" ? me.assists : 0,
        durationSec: duration
      });
    }
    return {
      account: resolved,
      analyzedMatchesCount: newMatches.length,
      remakesSkipped,
      nonSrSkipped,
      matchesFailed,
      // Solo campeones distintos que existen en el juego (la API puede devolver ids sin campeón jugable o repetidos).
      // Solo campeones con maestría nivel 4+ (los puntos residuales de niveles 1-3 no cuentan).
      totalMasteryCount: masteryEntries.filter((m) => m.masteryLevel >= MASTERY_MIN_LEVEL).length,
      masteryProfile: computeMasteryProfile(masteryEntries),
      newMatches,
      ignoredMatchIds,
      backlogRemaining,
      moreHistoryPossible,
      masteries: masteryEntries.slice(0, 80),
      masteryHighlights,
      syncedAt
    };
  }
  return {
    isConfigured,
    clearCache: () => cache.clear(),
    getChampionKeyMap,
    getAccountByRiotId,
    getAccountByPuuid,
    getSummonerByPuuid,
    getChampionMasteriesByPuuid,
    getChampionMasteryByChampion,
    getLeagueEntriesByPuuid,
    getActiveGameByPuuid,
    getMatchIdsByPuuid,
    getMatchById,
    getMatchDraft,
    getMatchTimeline,
    getMatchAnalysis,
    resolveAccount,
    syncPlayer
  };
}

// server/riotHttp.ts
var MAX_RIOT_BODY_BYTES = 500 * 1024;
var sharedRiotService = null;
function getSharedRiotService() {
  if (!sharedRiotService) {
    sharedRiotService = createRiotService();
  }
  return sharedRiotService;
}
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
function getClientIp(req) {
  const xff = req.headers["x-forwarded-for"];
  if (typeof xff === "string" && xff.trim()) {
    return xff.split(",")[0].trim().slice(0, 80);
  }
  if (Array.isArray(xff) && xff[0]) {
    return xff[0].split(",")[0].trim().slice(0, 80);
  }
  const xRealIp = req.headers["x-real-ip"];
  if (typeof xRealIp === "string" && xRealIp.trim()) {
    return xRealIp.trim().slice(0, 80);
  }
  return (req.socket?.remoteAddress || "unknown").slice(0, 80);
}
function createSlidingWindowRateLimiter(opts) {
  const hitsByIp = /* @__PURE__ */ new Map();
  const nowFn = opts.nowFn ?? (() => Date.now());
  return {
    check(ip) {
      const now = nowFn();
      const windowStart = now - opts.windowMs;
      if (hitsByIp.size > 1e3) {
        for (const [k, stamps] of hitsByIp.entries()) {
          if (stamps.length === 0 || stamps[stamps.length - 1] <= windowStart) {
            hitsByIp.delete(k);
          }
        }
      }
      const prev = (hitsByIp.get(ip) || []).filter((ts) => ts > windowStart);
      if (prev.length >= opts.max) {
        const oldest2 = prev[0] ?? now;
        const resetSec2 = Math.max(1, Math.ceil((oldest2 + opts.windowMs - now) / 1e3));
        hitsByIp.set(ip, prev);
        return { allowed: false, remaining: 0, resetSec: resetSec2, limit: opts.max };
      }
      prev.push(now);
      hitsByIp.set(ip, prev);
      const oldest = prev[0] ?? now;
      const resetSec = Math.max(1, Math.ceil((oldest + opts.windowMs - now) / 1e3));
      return {
        allowed: true,
        remaining: Math.max(0, opts.max - prev.length),
        resetSec,
        limit: opts.max
      };
    },
    reset() {
      hitsByIp.clear();
    }
  };
}
async function readJsonBody(req, maxBytes = MAX_RIOT_BODY_BYTES) {
  if (req.body !== void 0) {
    if (req.body === null) return {};
    if (typeof req.body === "string") {
      if (Buffer.byteLength(req.body, "utf8") > maxBytes) {
        throw new RiotApiError(413, "PAYLOAD_TOO_LARGE", "El cuerpo de la solicitud excede el l\xEDmite permitido.");
      }
      if (!req.body.trim()) return {};
      try {
        const parsed = JSON.parse(req.body);
        if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
          throw new RiotApiError(400, "RIOT_INVALID_JSON", "El cuerpo JSON debe ser un objeto v\xE1lido.");
        }
        return parsed;
      } catch (err) {
        if (err instanceof RiotApiError) throw err;
        throw new RiotApiError(400, "RIOT_INVALID_JSON", "JSON inv\xE1lido en el cuerpo de la solicitud.");
      }
    }
    if (typeof req.body === "object" && !Array.isArray(req.body)) {
      const serializedBytes = Buffer.byteLength(JSON.stringify(req.body), "utf8");
      if (serializedBytes > maxBytes) {
        throw new RiotApiError(413, "PAYLOAD_TOO_LARGE", "El cuerpo de la solicitud excede el l\xEDmite permitido.");
      }
      return req.body;
    }
    throw new RiotApiError(400, "RIOT_INVALID_JSON", "El cuerpo JSON debe ser un objeto v\xE1lido.");
  }
  return new Promise((resolve, reject) => {
    const chunks = [];
    let total = 0;
    let settled = false;
    const fail = (err) => {
      if (settled) return;
      settled = true;
      reject(err);
    };
    req.on("data", (chunk) => {
      if (settled) return;
      const buf = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
      total += buf.length;
      if (total > maxBytes) {
        req.pause?.();
        fail(new RiotApiError(413, "PAYLOAD_TOO_LARGE", "El cuerpo de la solicitud excede el l\xEDmite permitido."));
        return;
      }
      chunks.push(buf);
    });
    req.on("end", () => {
      if (settled) return;
      settled = true;
      const raw = Buffer.concat(chunks).toString("utf8").trim();
      if (!raw) {
        resolve({});
        return;
      }
      try {
        const parsed = JSON.parse(raw);
        if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
          reject(new RiotApiError(400, "RIOT_INVALID_JSON", "El cuerpo JSON debe ser un objeto v\xE1lido."));
          return;
        }
        resolve(parsed);
      } catch {
        reject(new RiotApiError(400, "RIOT_INVALID_JSON", "JSON inv\xE1lido en el cuerpo de la solicitud."));
      }
    });
    req.on("error", () => {
      fail(new RiotApiError(400, "RIOT_INVALID_BODY", "No se pudo leer el cuerpo de la solicitud."));
    });
  });
}

// src/teamPrep/riotLog.ts
var MATCH_LOG_CAP = 1e3;
var IGNORED_IDS_CAP = 3500;
var KNOWN_IDS_SENT_CAP = MATCH_LOG_CAP + IGNORED_IDS_CAP;

// server/teamPrepHelpers.ts
var RIOT_REGIONS = SUPPORTED_RIOT_REGIONS;

// server/auth/crypto.ts
import crypto from "node:crypto";
import { argon2id } from "@noble/hashes/argon2.js";
var ARGON_MEMORY_KIB = 19456;
var ARGON_ITERATIONS = 2;
var ARGON_PARALLELISM = 1;
var ARGON_DK_LEN = 32;
var cachedDummyHash = null;
function createEntityId(prefix) {
  return `${prefix}_${crypto.randomUUID().replace(/-/g, "")}`;
}
function generateOpaqueToken(byteLength = 32) {
  return crypto.randomBytes(byteLength).toString("base64url");
}
function sha256Hex(value) {
  return crypto.createHash("sha256").update(value, "utf8").digest("hex");
}
function sha256Base64Url(value) {
  return crypto.createHash("sha256").update(value, "utf8").digest("base64url");
}
function generatePkcePair() {
  const codeVerifier = generateOpaqueToken(48);
  const codeChallenge = sha256Base64Url(codeVerifier);
  return { codeVerifier, codeChallenge };
}
function hashClientIp(ip) {
  const salt = process.env.IP_HASH_SALT || "draftmaster-ip-telemetry-v1";
  return sha256Hex(`${salt}:${ip}`).slice(0, 32);
}
function hashPassword(password) {
  const salt = crypto.randomBytes(16);
  const hash = argon2id(Buffer.from(password, "utf8"), salt, {
    m: ARGON_MEMORY_KIB,
    t: ARGON_ITERATIONS,
    p: ARGON_PARALLELISM,
    dkLen: ARGON_DK_LEN
  });
  const saltB64 = Buffer.from(salt).toString("base64").replace(/=+$/, "");
  const hashB64 = Buffer.from(hash).toString("base64").replace(/=+$/, "");
  return `$argon2id$v=19$m=${ARGON_MEMORY_KIB},t=${ARGON_ITERATIONS},p=${ARGON_PARALLELISM}$${saltB64}$${hashB64}`;
}
function decodeBase64Flexible(raw) {
  const padded = raw + "=".repeat((4 - raw.length % 4) % 4);
  return Buffer.from(padded, "base64");
}
function verifyPassword(password, encodedHash) {
  try {
    const parts = encodedHash.split("$");
    if (parts.length !== 6 || parts[1] !== "argon2id") return false;
    const paramPairs = Object.fromEntries(
      parts[3].split(",").map((kv) => {
        const [k, v] = kv.split("=");
        return [k, Number(v)];
      })
    );
    const m = paramPairs.m;
    const t = paramPairs.t;
    const p = paramPairs.p;
    if (!Number.isInteger(m) || !Number.isInteger(t) || !Number.isInteger(p)) return false;
    const salt = decodeBase64Flexible(parts[4]);
    const expected = decodeBase64Flexible(parts[5]);
    if (salt.length < 8 || expected.length < 16) return false;
    const derived = argon2id(Buffer.from(password, "utf8"), salt, {
      m,
      t,
      p,
      dkLen: expected.length
    });
    if (derived.length !== expected.length) return false;
    return crypto.timingSafeEqual(Buffer.from(derived), expected);
  } catch {
    return false;
  }
}
function runDummyPasswordCheck(candidatePassword) {
  if (!cachedDummyHash) {
    cachedDummyHash = hashPassword("draftmaster-dummy-constant-time-barrier");
  }
  verifyPassword(candidatePassword, cachedDummyHash);
}
function timingSafeEqualString(a, b) {
  const bufA = Buffer.from(a, "utf8");
  const bufB = Buffer.from(b, "utf8");
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

// server/auth/cookies.ts
var SESSION_COOKIE_NAME = "dm_session";
var CSRF_COOKIE_NAME = "dm_csrf";
var SESSION_TTL_SEC = 60 * 60 * 24 * 30;
function parseCookies(req) {
  const rawHeader = req.headers.cookie;
  if (!rawHeader || typeof rawHeader !== "string") return {};
  const result = {};
  for (const part of rawHeader.split(";")) {
    const idx = part.indexOf("=");
    if (idx <= 0) continue;
    const key = part.slice(0, idx).trim();
    const val = part.slice(idx + 1).trim();
    if (!key) continue;
    try {
      result[key] = decodeURIComponent(val);
    } catch {
      result[key] = val;
    }
  }
  return result;
}
function extractTrustedHostSet() {
  const trusted = /* @__PURE__ */ new Set();
  const addHostOrUrl = (raw) => {
    if (!raw) return;
    for (const part of raw.split(",")) {
      const trimmed = part.trim();
      if (!trimmed) continue;
      try {
        const parsed = trimmed.includes("://") ? new URL(trimmed) : new URL(`https://${trimmed}`);
        if (parsed.host) trusted.add(parsed.host.toLowerCase());
      } catch {
      }
    }
  };
  addHostOrUrl(process.env.APP_BASE_URL);
  addHostOrUrl(process.env.APP_URL);
  addHostOrUrl(process.env.ALLOWED_HOSTS);
  addHostOrUrl(process.env.VERCEL_PROJECT_PRODUCTION_URL);
  addHostOrUrl(process.env.VERCEL_BRANCH_URL);
  addHostOrUrl(process.env.VERCEL_URL);
  return trusted;
}
function isLoopbackHost(host) {
  const lower = host.toLowerCase();
  return lower === "localhost" || /^localhost:\d{1,5}$/.test(lower) || lower === "127.0.0.1" || /^127\.0\.0\.1:\d{1,5}$/.test(lower) || lower === "[::1]" || /^\[::1\]:\d{1,5}$/.test(lower);
}
function isValidHostHeader(host) {
  return /^[a-z0-9.-]+(:\d{1,5})?$/i.test(host) || /^\[::1\](:\d{1,5})?$/i.test(host);
}
function isHttpsRequest(req) {
  const xfp = req.headers["x-forwarded-proto"];
  if (typeof xfp === "string" && xfp.split(",")[0].trim().toLowerCase() === "https") {
    return true;
  }
  if (req.socket?.encrypted) {
    return true;
  }
  const originHeader = typeof req.headers.origin === "string" ? req.headers.origin : "";
  if (originHeader.startsWith("https://")) {
    return true;
  }
  const refererHeader = typeof req.headers.referer === "string" ? req.headers.referer : "";
  if (refererHeader.startsWith("https://")) {
    return true;
  }
  const directHost = typeof req.headers.host === "string" ? req.headers.host.trim() : "";
  if (directHost && isLoopbackHost(directHost)) {
    return false;
  }
  if (process.env.VERCEL === "1" || process.env.VERCEL === "true") {
    return true;
  }
  return false;
}
function resolveRequestBaseUrl(req) {
  const configured = (process.env.APP_BASE_URL || process.env.APP_URL || "").trim().replace(/\/+$/, "");
  if (configured) {
    try {
      const parsed = new URL(configured);
      if (parsed.protocol === "http:" || parsed.protocol === "https:") {
        return parsed.origin;
      }
    } catch {
    }
  }
  const trustedHosts = extractTrustedHostSet();
  const proto = isHttpsRequest(req) ? "https" : "http";
  const xfHostRaw = typeof req.headers["x-forwarded-host"] === "string" ? req.headers["x-forwarded-host"].split(",")[0].trim() : "";
  const directHostRaw = typeof req.headers.host === "string" ? req.headers.host.trim() : "";
  const candidates = [xfHostRaw, directHostRaw].filter(Boolean);
  for (const candidate of candidates) {
    if (!isValidHostHeader(candidate)) continue;
    const lower = candidate.toLowerCase();
    if (isLoopbackHost(lower) || trustedHosts.has(lower)) {
      return `${proto}://${candidate}`;
    }
  }
  const fallbackProdHost = (process.env.VERCEL_PROJECT_PRODUCTION_URL || process.env.VERCEL_URL || "").trim();
  if (fallbackProdHost && isValidHostHeader(fallbackProdHost)) {
    return `https://${fallbackProdHost}`;
  }
  return "http://localhost:3000";
}
function appendSetCookie(res, cookieValue) {
  const existing = res.getHeader("Set-Cookie");
  if (!existing) {
    res.setHeader("Set-Cookie", [cookieValue]);
  } else if (Array.isArray(existing)) {
    res.setHeader("Set-Cookie", [...existing, cookieValue]);
  } else {
    res.setHeader("Set-Cookie", [String(existing), cookieValue]);
  }
}
function buildCookieAttributes(req, httpOnly, maxAgeSec) {
  const secure = isHttpsRequest(req);
  const secFetchSite = typeof req.headers["sec-fetch-site"] === "string" ? req.headers["sec-fetch-site"] : "";
  const isCrossSiteIframe = secure && secFetchSite === "cross-site";
  const attrs = ["Path=/", `Max-Age=${Math.max(0, Math.floor(maxAgeSec))}`];
  if (httpOnly) attrs.push("HttpOnly");
  if (secure) {
    attrs.push("Secure");
    if (isCrossSiteIframe) {
      attrs.push("SameSite=None", "Partitioned");
    } else {
      attrs.push("SameSite=Lax");
    }
  } else {
    attrs.push("SameSite=Lax");
  }
  return attrs;
}
function setSessionCookies(req, res, sessionToken, csrfSecret, maxAgeSec = SESSION_TTL_SEC) {
  const sessionAttrs = buildCookieAttributes(req, true, maxAgeSec);
  const csrfAttrs = buildCookieAttributes(req, false, maxAgeSec);
  appendSetCookie(
    res,
    `${SESSION_COOKIE_NAME}=${encodeURIComponent(sessionToken)}; ${sessionAttrs.join("; ")}`
  );
  appendSetCookie(
    res,
    `${CSRF_COOKIE_NAME}=${encodeURIComponent(csrfSecret)}; ${csrfAttrs.join("; ")}`
  );
}
function clearSessionCookies(req, res) {
  const sessionAttrs = buildCookieAttributes(req, true, 0);
  const csrfAttrs = buildCookieAttributes(req, false, 0);
  appendSetCookie(res, `${SESSION_COOKIE_NAME}=; ${sessionAttrs.join("; ")}`);
  appendSetCookie(res, `${CSRF_COOKIE_NAME}=; ${csrfAttrs.join("; ")}`);
}
function extractAllowedHosts(req) {
  const allowed = extractTrustedHostSet();
  const addHost = (raw) => {
    if (!raw) return;
    const h = raw.split(",")[0].trim().toLowerCase();
    if (h && isValidHostHeader(h)) allowed.add(h);
  };
  addHost(typeof req.headers.host === "string" ? req.headers.host : void 0);
  addHost(
    typeof req.headers["x-forwarded-host"] === "string" ? req.headers["x-forwarded-host"] : void 0
  );
  return allowed;
}
function verifyCsrfAndOrigin(req, sessionCsrfSecret) {
  const allowedHosts = extractAllowedHosts(req);
  const originHeader = typeof req.headers.origin === "string" ? req.headers.origin : "";
  const refererHeader = typeof req.headers.referer === "string" ? req.headers.referer : "";
  const csrfHeader = typeof req.headers["x-csrf-token"] === "string" ? req.headers["x-csrf-token"].trim() : "";
  const requestedWithHeader = typeof req.headers["x-requested-with"] === "string" ? req.headers["x-requested-with"].trim() : "";
  if (originHeader) {
    try {
      const originHost = new URL(originHeader).host.toLowerCase();
      if (!allowedHosts.has(originHost)) {
        return {
          ok: false,
          code: "CSRF_ORIGIN_MISMATCH",
          error: "Origen de solicitud no autorizado."
        };
      }
    } catch {
      return { ok: false, code: "CSRF_INVALID_ORIGIN", error: "Encabezado Origin inv\xE1lido." };
    }
  } else if (refererHeader) {
    try {
      const refHost = new URL(refererHeader).host.toLowerCase();
      if (!allowedHosts.has(refHost)) {
        return {
          ok: false,
          code: "CSRF_REFERER_MISMATCH",
          error: "Referer de solicitud no autorizado."
        };
      }
    } catch {
      return { ok: false, code: "CSRF_INVALID_REFERER", error: "Encabezado Referer inv\xE1lido." };
    }
  } else if (!csrfHeader && !requestedWithHeader) {
    return {
      ok: false,
      code: "CSRF_ORIGIN_MISSING",
      error: "Faltan encabezados de origen o seguridad CSRF."
    };
  }
  const cookies = parseCookies(req);
  const csrfCookie = (cookies[CSRF_COOKIE_NAME] || "").trim();
  if (sessionCsrfSecret) {
    if (!csrfHeader || !timingSafeEqualString(csrfHeader, sessionCsrfSecret)) {
      return {
        ok: false,
        code: "CSRF_TOKEN_INVALID",
        error: "Token de seguridad CSRF faltante o inv\xE1lido. Recarg\xE1 la sesi\xF3n."
      };
    }
    return { ok: true };
  }
  if (csrfCookie) {
    if (!csrfHeader || !timingSafeEqualString(csrfHeader, csrfCookie)) {
      return {
        ok: false,
        code: "CSRF_TOKEN_INVALID",
        error: "Token CSRF inv\xE1lido."
      };
    }
  }
  return { ok: true };
}

// server/auth/service.ts
import { createHmac } from "node:crypto";
import { createRemoteJWKSet, jwtVerify } from "jose";
var USERNAME_REGEX = /^[a-zA-Z0-9_.-]{3,24}$/;
var EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
var VALID_ROLES = ["TOP", "JUNGLE", "MID", "ADC", "SUPPORT"];
var GOOGLE_JWKS = createRemoteJWKSet(
  new URL("https://www.googleapis.com/oauth2/v3/certs")
);
var AuthError = class extends Error {
  constructor(status, code, message) {
    super(message);
    this.name = "AuthError";
    this.status = status;
    this.code = code;
  }
};
function getGoogleOAuthConfig() {
  const clientId = (process.env.GOOGLE_CLIENT_ID || "").trim();
  const clientSecret = (process.env.GOOGLE_CLIENT_SECRET || "").trim();
  if (!clientId || !clientSecret) return null;
  return { clientId, clientSecret };
}
function getRiotRsoConfig() {
  const clientId = (process.env.RIOT_RSO_CLIENT_ID || "").trim();
  const clientSecret = (process.env.RIOT_RSO_CLIENT_SECRET || "").trim();
  if (!clientId || !clientSecret) return null;
  const redirectUri = (process.env.RIOT_RSO_REDIRECT_URI || "").trim() || void 0;
  return { clientId, clientSecret, redirectUri };
}
function normalizeUserSettings(raw) {
  let obj = {};
  if (typeof raw === "string") {
    try {
      obj = JSON.parse(raw) || {};
    } catch {
      obj = {};
    }
  } else if (raw && typeof raw === "object") {
    obj = raw;
  }
  const filterRoles = (arr) => Array.isArray(arr) ? Array.from(new Set(arr.filter((r) => VALID_ROLES.includes(r)))).slice(0, 5) : [];
  const filterChamps = (arr) => Array.isArray(arr) ? Array.from(
    new Set(
      arr.filter((c) => typeof c === "string" && c.trim().length > 0 && c.length <= 40).map((c) => c.trim())
    )
  ).slice(0, 25) : [];
  return {
    preferredRoles: filterRoles(obj.preferredRoles),
    comfortChampions: filterChamps(obj.comfortChampions),
    autoBanChampions: filterChamps(obj.autoBanChampions)
  };
}
function validateUsername(raw) {
  if (typeof raw !== "string") {
    throw new AuthError(400, "INVALID_USERNAME", "Deb\xE9s ingresar un nombre de usuario v\xE1lido.");
  }
  const username = raw.trim();
  if (!USERNAME_REGEX.test(username)) {
    throw new AuthError(
      400,
      "INVALID_USERNAME",
      'El usuario debe tener entre 3 y 24 caracteres (letras, n\xFAmeros, ".", "_" o "-").'
    );
  }
  return { username, usernameLower: username.toLowerCase() };
}
function validateEmail(raw) {
  if (typeof raw !== "string") {
    throw new AuthError(400, "INVALID_EMAIL", "Deb\xE9s ingresar un correo electr\xF3nico v\xE1lido.");
  }
  const email = raw.trim();
  if (email.length < 5 || email.length > 160 || !EMAIL_REGEX.test(email)) {
    throw new AuthError(400, "INVALID_EMAIL", "Formato de correo electr\xF3nico inv\xE1lido.");
  }
  return { email, emailLower: email.toLowerCase() };
}
function validatePasswordInput(raw) {
  if (typeof raw !== "string") {
    throw new AuthError(400, "INVALID_PASSWORD", "Deb\xE9s ingresar una contrase\xF1a.");
  }
  if (raw.length < 10 || raw.length > 128) {
    throw new AuthError(
      400,
      "WEAK_PASSWORD",
      "La contrase\xF1a debe tener entre 10 y 128 caracteres."
    );
  }
  return raw;
}
function normalizeDisplayName(raw, fallback) {
  if (typeof raw !== "string") return fallback;
  const trimmed = raw.trim().slice(0, 48);
  return trimmed || fallback;
}
function sanitizeReturnTo(raw, popup = false) {
  let base = "/";
  if (typeof raw === "string") {
    const trimmed = raw.trim();
    if (trimmed.startsWith("/") && !trimmed.startsWith("//")) {
      base = trimmed.slice(0, 180) || "/";
    }
  }
  if (!popup) return base;
  const sep = base.includes("?") ? "&" : "?";
  return base.includes("dm_oauth_popup=1") ? base : `${base}${sep}dm_oauth_popup=1`;
}
function isPopupReturnTo(returnTo) {
  return typeof returnTo === "string" && returnTo.includes("dm_oauth_popup=1");
}
var ICON_CHALLENGE_IDS = Array.from({ length: 29 }, (_, i) => i);
var ICON_CHALLENGE_TTL_MS = 30 * 60 * 1e3;
function iconChallengeKey() {
  return sha256Hex(`dm-icon-challenge|${process.env.AUTH_SIGNING_SECRET || ""}|${process.env.DATABASE_URL || ""}|${process.env.RIOT_RSO_CLIENT_SECRET || ""}`);
}
function signIconChallenge(payload) {
  const body = Buffer.from(JSON.stringify(payload)).toString("base64url");
  const sig = createHmac("sha256", iconChallengeKey()).update(body).digest("base64url");
  return `${body}.${sig}`;
}
function readIconChallenge(token) {
  const [body, sig] = String(token || "").split(".");
  if (!body || !sig) return null;
  const expected = createHmac("sha256", iconChallengeKey()).update(body).digest("base64url");
  if (!timingSafeEqualString(sig, expected)) return null;
  try {
    return JSON.parse(Buffer.from(body, "base64url").toString("utf8"));
  } catch {
    return null;
  }
}
function createAuthService(db, opts = {}) {
  const nowFn = opts.nowFn ?? (() => Date.now());
  const fetchImpl = opts.fetchFn ?? fetch;
  async function defaultVerifyGoogleIdToken(idToken, expectedNonce, clientId) {
    const { payload } = await jwtVerify(idToken, GOOGLE_JWKS, {
      audience: clientId,
      issuer: ["https://accounts.google.com", "accounts.google.com"]
    });
    const sub = typeof payload.sub === "string" ? payload.sub : "";
    const email = typeof payload.email === "string" ? payload.email : "";
    const emailVerified = payload.email_verified === true;
    const nonce = typeof payload.nonce === "string" ? payload.nonce : "";
    if (!sub || !email) {
      throw new AuthError(401, "GOOGLE_INVALID_TOKEN", "Token OIDC de Google incompleto.");
    }
    if (!nonce || nonce !== expectedNonce) {
      throw new AuthError(401, "GOOGLE_NONCE_MISMATCH", "Validaci\xF3n nonce de Google OIDC fallida.");
    }
    return {
      sub,
      email,
      emailVerified,
      name: typeof payload.name === "string" ? payload.name : void 0,
      picture: typeof payload.picture === "string" ? payload.picture : void 0
    };
  }
  const verifyGoogleIdToken = opts.verifyGoogleIdTokenFn ?? defaultVerifyGoogleIdToken;
  async function buildAuthUser(executor, userRow) {
    const providerRows = await executor.query(
      `SELECT provider, provider_subject, provider_email, provider_display, linked_at
       FROM auth_identities
       WHERE user_id = $1
       ORDER BY linked_at ASC`,
      [userRow.id]
    );
    const claimedRows = await executor.query(
      `SELECT puuid, game_name, tag_line, region, ownership_verified, verification_method, verified_at, updated_at
       FROM claimed_riot_accounts
       WHERE owner_user_id = $1
       ORDER BY updated_at DESC`,
      [userRow.id]
    );
    const providers = providerRows.map((p) => ({
      provider: p.provider,
      providerSubject: p.provider_subject,
      providerEmail: p.provider_email,
      providerDisplay: p.provider_display,
      linkedAt: p.linked_at
    }));
    const claimedRiotAccounts = claimedRows.map((c) => ({
      puuid: c.puuid,
      gameName: c.game_name,
      tagLine: c.tag_line,
      region: RIOT_REGIONS.includes(c.region) ? c.region : "LA1",
      ownershipVerified: Boolean(c.ownership_verified),
      verificationMethod: c.verification_method === "RIOT_RSO" ? "RIOT_RSO" : c.verification_method === "ICON_CHALLENGE" ? "ICON_CHALLENGE" : "MANUAL_LINK_UNVERIFIED",
      verifiedAt: c.verified_at,
      updatedAt: c.updated_at
    }));
    return {
      id: userRow.id,
      username: userRow.username,
      email: userRow.email,
      emailVerified: Boolean(userRow.email_verified),
      displayName: userRow.display_name || userRow.username,
      avatarUrl: userRow.avatar_url,
      preferredRole: VALID_ROLES.includes(userRow.preferred_role) ? userRow.preferred_role : null,
      hasPassword: Boolean(userRow.password_hash),
      providers,
      claimedRiotAccounts,
      settings: normalizeUserSettings(userRow.settings_json),
      createdAt: userRow.created_at,
      updatedAt: userRow.updated_at
    };
  }
  let lastPurgeAt = 0;
  async function purgeExpiredAuthRecords(now) {
    if (now - lastPurgeAt < 60 * 60 * 1e3) return;
    lastPurgeAt = now;
    try {
      await db.transaction(async (tx) => {
        await tx.execute("DELETE FROM sessions WHERE expires_at <= $1 OR revoked_at IS NOT NULL", [now]);
        await tx.execute("DELETE FROM verification_tokens WHERE expires_at <= $1 OR used_at IS NOT NULL", [now]);
        await tx.execute("DELETE FROM oauth_states WHERE expires_at <= $1", [now]);
      });
    } catch (err) {
      console.error("Auth purge failed (non fatal):", err instanceof Error ? err.message : err);
    }
  }
  async function createSession(executor, userId, meta) {
    const now = nowFn();
    const sessionToken = generateOpaqueToken(32);
    const csrfSecret = generateOpaqueToken(24);
    const tokenHash = sha256Hex(sessionToken);
    const expiresAt = now + SESSION_TTL_SEC * 1e3;
    void purgeExpiredAuthRecords(now);
    await executor.execute(
      `INSERT INTO sessions (id, user_id, token_hash, csrf_secret, user_agent, ip_hash, created_at, expires_at, last_seen_at, revoked_at)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, NULL)`,
      [
        createEntityId("ses"),
        userId,
        tokenHash,
        csrfSecret,
        (meta.userAgent || "").slice(0, 200),
        hashClientIp(meta.ip || "unknown"),
        now,
        expiresAt,
        now
      ]
    );
    return { sessionToken, csrfSecret };
  }
  async function issueEmailVerification(userId, email, displayName, baseUrl) {
    const now = nowFn();
    const token = generateOpaqueToken(32);
    const tokenHash = sha256Hex(token);
    const expiresAt = now + 24 * 60 * 60 * 1e3;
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
        [createEntityId("vtok"), userId, tokenHash, email.toLowerCase(), now, expiresAt]
      );
    });
    opts.hooks?.onEmailVerificationToken?.({ userId, email, token });
    const verifyUrl = `${baseUrl.replace(/\/+$/, "")}/?verifyToken=${encodeURIComponent(token)}`;
    const sent = await sendVerificationEmail({ to: email, displayName, verifyUrl });
    return {
      delivered: sent.delivered,
      emailDeliveryConfigured: isEmailDeliveryConfigured()
    };
  }
  async function register(input) {
    const { username, usernameLower } = validateUsername(input.username);
    const { email, emailLower } = validateEmail(input.email);
    const password = validatePasswordInput(input.password);
    const displayName = normalizeDisplayName(input.displayName, username);
    const passwordHash = hashPassword(password);
    const nowIso = new Date(nowFn()).toISOString();
    const userId = createEntityId("usr");
    const { user, sessionToken, csrfSecret } = await db.transaction(async (tx) => {
      const existing = await tx.queryOne(
        `SELECT id FROM users WHERE username_lower = $1 OR email_lower = $2`,
        [usernameLower, emailLower]
      );
      if (existing) {
        throw new AuthError(
          409,
          "ACCOUNT_ALREADY_EXISTS",
          "Ese nombre de usuario o correo electr\xF3nico ya est\xE1 en uso."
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
        [createEntityId("aid"), userId, usernameLower, email, username, nowIso]
      );
      const userRow = await tx.queryOne("SELECT * FROM users WHERE id = $1", [userId]);
      if (!userRow) throw new AuthError(500, "USER_CREATE_FAILED", "No se pudo crear la cuenta.");
      const sess = await createSession(tx, userId, {
        ip: input.ip,
        userAgent: input.userAgent
      });
      return {
        user: await buildAuthUser(tx, userRow),
        sessionToken: sess.sessionToken,
        csrfSecret: sess.csrfSecret
      };
    });
    const emailStatus = await issueEmailVerification(user.id, user.email, user.displayName, input.baseUrl);
    return {
      user,
      sessionToken,
      csrfSecret,
      verificationEmailSent: emailStatus.delivered,
      emailDeliveryConfigured: emailStatus.emailDeliveryConfigured
    };
  }
  async function login(input) {
    const identifier = typeof input.identifier === "string" ? input.identifier.trim() : "";
    const password = typeof input.password === "string" ? input.password : "";
    if (!identifier || !password || identifier.length > 160 || password.length > 128) {
      throw new AuthError(401, "INVALID_CREDENTIALS", "Credenciales inv\xE1lidas.");
    }
    const lowered = identifier.toLowerCase();
    const userRow = await db.queryOne(
      `SELECT * FROM users WHERE username_lower = $1 OR email_lower = $1 LIMIT 1`,
      [lowered]
    );
    if (!userRow || !userRow.password_hash) {
      runDummyPasswordCheck(password);
      throw new AuthError(401, "INVALID_CREDENTIALS", "Credenciales inv\xE1lidas.");
    }
    const valid = verifyPassword(password, userRow.password_hash);
    if (!valid) {
      throw new AuthError(401, "INVALID_CREDENTIALS", "Credenciales inv\xE1lidas.");
    }
    const { sessionToken, csrfSecret } = await createSession(db, userRow.id, {
      ip: input.ip,
      userAgent: input.userAgent
    });
    const user = await buildAuthUser(db, userRow);
    return { user, sessionToken, csrfSecret };
  }
  async function getSessionContext(sessionToken) {
    if (!sessionToken || sessionToken.length < 20) return null;
    const tokenHash = sha256Hex(sessionToken);
    const now = nowFn();
    const sessRow = await db.queryOne(
      `SELECT id, user_id, csrf_secret, expires_at, last_seen_at, revoked_at
       FROM sessions
       WHERE token_hash = $1`,
      [tokenHash]
    );
    if (!sessRow || sessRow.revoked_at !== null || Number(sessRow.expires_at) <= now) {
      return null;
    }
    const userRow = await db.queryOne("SELECT * FROM users WHERE id = $1", [sessRow.user_id]);
    if (!userRow) return null;
    if (now - Number(sessRow.last_seen_at) > 5 * 60 * 1e3) {
      await db.execute("UPDATE sessions SET last_seen_at = $1 WHERE id = $2", [now, sessRow.id]);
    }
    const user = await buildAuthUser(db, userRow);
    return {
      user,
      sessionId: sessRow.id,
      csrfSecret: sessRow.csrf_secret
    };
  }
  async function logout(sessionToken) {
    if (!sessionToken) return;
    const tokenHash = sha256Hex(sessionToken);
    await db.execute(
      "UPDATE sessions SET revoked_at = $1 WHERE token_hash = $2 AND revoked_at IS NULL",
      [nowFn(), tokenHash]
    );
  }
  async function updateProfile(userId, patch, baseUrl) {
    const existing = await db.queryOne("SELECT * FROM users WHERE id = $1", [userId]);
    if (!existing) throw new AuthError(404, "USER_NOT_FOUND", "Usuario no encontrado.");
    let nextUsername = existing.username;
    let nextUsernameLower = existing.username_lower;
    if (patch.username !== void 0) {
      const parsed = validateUsername(patch.username);
      nextUsername = parsed.username;
      nextUsernameLower = parsed.usernameLower;
    }
    let nextEmail = existing.email;
    let nextEmailLower = existing.email_lower;
    let emailChanged = false;
    if (patch.email !== void 0) {
      const parsed = validateEmail(patch.email);
      if (parsed.emailLower !== existing.email_lower) {
        nextEmail = parsed.email;
        nextEmailLower = parsed.emailLower;
        emailChanged = true;
      }
    }
    const nextDisplayName = patch.displayName !== void 0 ? normalizeDisplayName(patch.displayName, nextUsername) : existing.display_name;
    let nextRole = existing.preferred_role;
    if (patch.preferredRole !== void 0) {
      if (patch.preferredRole === null || patch.preferredRole === "") {
        nextRole = null;
      } else if (VALID_ROLES.includes(patch.preferredRole)) {
        nextRole = patch.preferredRole;
      } else {
        throw new AuthError(400, "INVALID_ROLE", "Rol preferido inv\xE1lido.");
      }
    }
    const nextSettings = patch.settings !== void 0 ? normalizeUserSettings(patch.settings) : normalizeUserSettings(existing.settings_json);
    const nowIso = new Date(nowFn()).toISOString();
    const updatedUser = await db.transaction(async (tx) => {
      if (nextUsernameLower !== existing.username_lower) {
        const clash = await tx.queryOne(
          "SELECT id FROM users WHERE username_lower = $1 AND id <> $2",
          [nextUsernameLower, userId]
        );
        if (clash) {
          throw new AuthError(409, "USERNAME_TAKEN", "Ese nombre de usuario ya est\xE1 en uso.");
        }
      }
      if (emailChanged) {
        const clash = await tx.queryOne(
          "SELECT id FROM users WHERE email_lower = $1 AND id <> $2",
          [nextEmailLower, userId]
        );
        if (clash) {
          throw new AuthError(409, "EMAIL_TAKEN", "Ese correo electr\xF3nico ya est\xE1 registrado.");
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
          userId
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
      const fresh = await tx.queryOne("SELECT * FROM users WHERE id = $1", [userId]);
      if (!fresh) throw new AuthError(404, "USER_NOT_FOUND", "Usuario no encontrado.");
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
  async function changeOrSetPassword(userId, input) {
    const newPassword = validatePasswordInput(input.newPassword);
    const userRow = await db.queryOne("SELECT * FROM users WHERE id = $1", [userId]);
    if (!userRow) throw new AuthError(404, "USER_NOT_FOUND", "Usuario no encontrado.");
    if (userRow.password_hash) {
      const current = typeof input.currentPassword === "string" ? input.currentPassword : "";
      if (!current || !verifyPassword(current, userRow.password_hash)) {
        throw new AuthError(401, "INVALID_CURRENT_PASSWORD", "La contrase\xF1a actual es incorrecta.");
      }
    }
    const newHash = hashPassword(newPassword);
    const now = nowFn();
    const nowIso = new Date(now).toISOString();
    return db.transaction(async (tx) => {
      await tx.execute("UPDATE users SET password_hash = $1, updated_at = $2 WHERE id = $3", [
        newHash,
        nowIso,
        userId
      ]);
      const existingPwdId = await tx.queryOne(
        `SELECT id FROM auth_identities WHERE user_id = $1 AND provider = 'password'`,
        [userId]
      );
      if (!existingPwdId) {
        await tx.execute(
          `INSERT INTO auth_identities (id, user_id, provider, provider_subject, provider_email, provider_display, linked_at)
           VALUES ($1, $2, 'password', $3, $4, $5, $6)`,
          [
            createEntityId("aid"),
            userId,
            userRow.username_lower,
            userRow.email,
            userRow.username,
            nowIso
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
      const fresh = await tx.queryOne("SELECT * FROM users WHERE id = $1", [userId]);
      if (!fresh) throw new AuthError(404, "USER_NOT_FOUND", "Usuario no encontrado.");
      return buildAuthUser(tx, fresh);
    });
  }
  async function verifyEmailToken(token) {
    if (typeof token !== "string" || token.trim().length < 20 || token.trim().length > 256) {
      throw new AuthError(400, "INVALID_TOKEN", "Token de verificaci\xF3n inv\xE1lido.");
    }
    const tokenHash = sha256Hex(token.trim());
    const now = nowFn();
    const nowIso = new Date(now).toISOString();
    await db.transaction(async (tx) => {
      const row = await tx.queryOne(
        `SELECT id, user_id, target_email, expires_at, used_at
         FROM verification_tokens
         WHERE token_hash = $1 AND purpose = 'EMAIL_VERIFY'`,
        [tokenHash]
      );
      if (!row || row.used_at !== null || Number(row.expires_at) <= now) {
        throw new AuthError(400, "TOKEN_EXPIRED_OR_INVALID", "El enlace de verificaci\xF3n expir\xF3 o ya fue utilizado.");
      }
      const userRow = await tx.queryOne("SELECT * FROM users WHERE id = $1", [row.user_id]);
      if (!userRow || row.target_email && row.target_email !== userRow.email_lower) {
        throw new AuthError(400, "EMAIL_MISMATCH", "El enlace ya no corresponde al correo actual de la cuenta.");
      }
      await tx.execute("UPDATE users SET email_verified = 1, updated_at = $1 WHERE id = $2", [
        nowIso,
        row.user_id
      ]);
      await tx.execute("UPDATE verification_tokens SET used_at = $1 WHERE id = $2", [now, row.id]);
    });
    return { verified: true };
  }
  async function resendEmailVerification(userId, baseUrl) {
    const userRow = await db.queryOne("SELECT * FROM users WHERE id = $1", [userId]);
    if (!userRow) throw new AuthError(404, "USER_NOT_FOUND", "Usuario no encontrado.");
    if (userRow.email_verified) {
      return { delivered: true, emailDeliveryConfigured: isEmailDeliveryConfigured() };
    }
    return issueEmailVerification(userRow.id, userRow.email, userRow.display_name || userRow.username, baseUrl);
  }
  async function requestPasswordReset(rawEmail, baseUrl) {
    const { emailLower } = validateEmail(rawEmail);
    const configured = isEmailDeliveryConfigured();
    const userRow = await db.queryOne(
      "SELECT * FROM users WHERE email_lower = $1 LIMIT 1",
      [emailLower]
    );
    if (!userRow) {
      return { ok: true, delivered: false, emailDeliveryConfigured: configured };
    }
    const now = nowFn();
    const token = generateOpaqueToken(32);
    const tokenHash = sha256Hex(token);
    const expiresAt = now + 30 * 60 * 1e3;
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
        [createEntityId("rtok"), userRow.id, tokenHash, userRow.email_lower, now, expiresAt]
      );
    });
    opts.hooks?.onPasswordResetToken?.({
      userId: userRow.id,
      email: userRow.email,
      token
    });
    const resetUrl = `${baseUrl.replace(/\/+$/, "")}/?resetToken=${encodeURIComponent(token)}`;
    const sent = await sendPasswordResetEmail({
      to: userRow.email,
      displayName: userRow.display_name || userRow.username,
      resetUrl
    });
    return { ok: true, delivered: sent.delivered, emailDeliveryConfigured: configured };
  }
  async function resetPassword(input) {
    if (typeof input.token !== "string" || input.token.trim().length < 20 || input.token.trim().length > 256) {
      throw new AuthError(400, "INVALID_TOKEN", "Token de recuperaci\xF3n inv\xE1lido.");
    }
    const newPassword = validatePasswordInput(input.newPassword);
    const tokenHash = sha256Hex(input.token.trim());
    const newHash = hashPassword(newPassword);
    const now = nowFn();
    const nowIso = new Date(now).toISOString();
    await db.transaction(async (tx) => {
      const row = await tx.queryOne(
        `SELECT id, user_id, expires_at, used_at
         FROM verification_tokens
         WHERE token_hash = $1 AND purpose = 'PASSWORD_RESET'`,
        [tokenHash]
      );
      if (!row || row.used_at !== null || Number(row.expires_at) <= now) {
        throw new AuthError(
          400,
          "TOKEN_EXPIRED_OR_INVALID",
          "El enlace de recuperaci\xF3n expir\xF3 o ya fue utilizado."
        );
      }
      const userRow = await tx.queryOne("SELECT * FROM users WHERE id = $1", [row.user_id]);
      if (!userRow) {
        throw new AuthError(400, "TOKEN_EXPIRED_OR_INVALID", "Cuenta asociada no encontrada.");
      }
      await tx.execute("UPDATE users SET password_hash = $1, updated_at = $2 WHERE id = $3", [
        newHash,
        nowIso,
        row.user_id
      ]);
      const hasPwdIdentity = await tx.queryOne(
        `SELECT id FROM auth_identities WHERE user_id = $1 AND provider = 'password'`,
        [row.user_id]
      );
      if (!hasPwdIdentity) {
        await tx.execute(
          `INSERT INTO auth_identities (id, user_id, provider, provider_subject, provider_email, provider_display, linked_at)
           VALUES ($1, $2, 'password', $3, $4, $5, $6)`,
          [
            createEntityId("aid"),
            row.user_id,
            userRow.username_lower,
            userRow.email,
            userRow.username,
            nowIso
          ]
        );
      }
      await tx.execute("UPDATE verification_tokens SET used_at = $1 WHERE id = $2", [now, row.id]);
      await tx.execute(
        "UPDATE sessions SET revoked_at = $1 WHERE user_id = $2 AND revoked_at IS NULL",
        [now, row.user_id]
      );
    });
    return { ok: true };
  }
  async function unlinkProvider(userId, provider, providerSubject) {
    if (provider !== "password" && provider !== "google" && provider !== "riot_rso") {
      throw new AuthError(400, "INVALID_PROVIDER", "Proveedor de identidad no soportado.");
    }
    return db.transaction(async (tx) => {
      const userRow = await tx.queryOne("SELECT * FROM users WHERE id = $1", [userId]);
      if (!userRow) throw new AuthError(404, "USER_NOT_FOUND", "Usuario no encontrado.");
      const identities = await tx.query("SELECT id, provider, provider_subject FROM auth_identities WHERE user_id = $1", [userId]);
      const targets = identities.filter(
        (i) => i.provider === provider && (!providerSubject || i.provider_subject === providerSubject)
      );
      if (targets.length === 0) {
        throw new AuthError(404, "PROVIDER_NOT_LINKED", "Ese proveedor no est\xE1 vinculado a tu cuenta.");
      }
      const remaining = identities.filter((i) => !targets.some((t) => t.id === i.id));
      const remainingPrimaryLogin = remaining.filter(
        (i) => i.provider === "password" || i.provider === "google"
      );
      if (remainingPrimaryLogin.length === 0) {
        throw new AuthError(
          400,
          "CANNOT_UNLINK_LAST_LOGIN_METHOD",
          "No pod\xE9s desvincular tu \xFAnico m\xE9todo de inicio de sesi\xF3n. Configur\xE1 una contrase\xF1a o vincul\xE1 Google antes."
        );
      }
      for (const target of targets) {
        await tx.execute("DELETE FROM auth_identities WHERE id = $1", [target.id]);
        if (provider === "riot_rso") {
          await tx.execute(
            `DELETE FROM claimed_riot_accounts
             WHERE owner_user_id = $1 AND puuid = $2`,
            [userId, target.provider_subject]
          );
        }
      }
      if (provider === "password") {
        await tx.execute("UPDATE users SET password_hash = NULL, updated_at = $1 WHERE id = $2", [
          new Date(nowFn()).toISOString(),
          userId
        ]);
      }
      const fresh = await tx.queryOne("SELECT * FROM users WHERE id = $1", [userId]);
      if (!fresh) throw new AuthError(404, "USER_NOT_FOUND", "Usuario no encontrado.");
      return buildAuthUser(tx, fresh);
    });
  }
  async function deleteAccount(userId, input) {
    const userRow = await db.queryOne("SELECT * FROM users WHERE id = $1", [userId]);
    if (!userRow) throw new AuthError(404, "USER_NOT_FOUND", "Usuario no encontrado.");
    if (userRow.password_hash) {
      const current = typeof input.currentPassword === "string" ? input.currentPassword : "";
      if (!current || !verifyPassword(current, userRow.password_hash)) {
        throw new AuthError(
          401,
          "INVALID_PASSWORD_CONFIRMATION",
          "Confirm\xE1 tu contrase\xF1a actual para eliminar la cuenta."
        );
      }
    } else {
      const phrase = typeof input.confirmationText === "string" ? input.confirmationText.trim().toUpperCase() : "";
      if (phrase !== "ELIMINAR") {
        throw new AuthError(
          400,
          "CONFIRMATION_REQUIRED",
          "Escrib\xED ELIMINAR para confirmar la eliminaci\xF3n permanente de la cuenta."
        );
      }
    }
    await db.transaction(async (tx) => {
      await tx.execute("DELETE FROM oauth_states WHERE user_id = $1", [userId]);
      await tx.execute("DELETE FROM users WHERE id = $1", [userId]);
    });
    return { deleted: true };
  }
  async function startGoogleOAuth(params) {
    const cfg = getGoogleOAuthConfig();
    if (!cfg) {
      throw new AuthError(
        503,
        "GOOGLE_OAUTH_NOT_CONFIGURED",
        "El inicio de sesi\xF3n con Google requiere GOOGLE_CLIENT_ID y GOOGLE_CLIENT_SECRET en el servidor."
      );
    }
    if (params.intent === "link" && !params.userId) {
      throw new AuthError(401, "AUTH_REQUIRED", "Inici\xE1 sesi\xF3n antes de vincular Google.");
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
        params.desktopChallenge && /^[a-f0-9]{64}$/.test(params.desktopChallenge) && params.intent === "login" ? `/?dm_desktop=${params.desktopChallenge}` : sanitizeReturnTo(params.returnTo, Boolean(params.popup)),
        now,
        now + 10 * 60 * 1e3
      ]
    );
    const redirectUri = `${params.baseUrl.replace(/\/+$/, "")}/api/auth/google/callback`;
    const query = new URLSearchParams({
      client_id: cfg.clientId,
      redirect_uri: redirectUri,
      response_type: "code",
      scope: "openid email profile",
      state,
      nonce,
      code_challenge: codeChallenge,
      code_challenge_method: "S256",
      prompt: "select_account"
    });
    return {
      authorizationUrl: `https://accounts.google.com/o/oauth2/v2/auth?${query.toString()}`
    };
  }
  async function peekOAuthPopupMode(state, provider) {
    if (!state) return false;
    const row = await db.queryOne(
      "SELECT return_to FROM oauth_states WHERE state_hash = $1 AND provider = $2",
      [sha256Hex(state), provider]
    );
    return isPopupReturnTo(row?.return_to);
  }
  async function completeGoogleOAuth(params) {
    const cfg = getGoogleOAuthConfig();
    if (!cfg) {
      throw new AuthError(503, "GOOGLE_OAUTH_NOT_CONFIGURED", "Google OAuth no est\xE1 configurado.");
    }
    const stateHash = sha256Hex(params.state);
    const now = nowFn();
    const stateRow = await db.transaction(async (tx) => {
      const row = await tx.queryOne("SELECT * FROM oauth_states WHERE state_hash = $1 AND provider = $2", [stateHash, "google"]);
      if (!row || Number(row.expires_at) <= now) {
        return null;
      }
      const del = await tx.execute(
        "DELETE FROM oauth_states WHERE state_hash = $1 AND provider = $2",
        [stateHash, "google"]
      );
      if (del.rowCount !== 1) {
        return null;
      }
      return row;
    });
    if (!stateRow) {
      throw new AuthError(400, "OAUTH_STATE_INVALID", "La sesi\xF3n OAuth de Google expir\xF3 o es inv\xE1lida.");
    }
    const redirectUri = `${params.baseUrl.replace(/\/+$/, "")}/api/auth/google/callback`;
    const tokenRes = await fetchImpl("https://oauth2.googleapis.com/token", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        client_id: cfg.clientId,
        client_secret: cfg.clientSecret,
        code: params.code,
        code_verifier: stateRow.code_verifier,
        grant_type: "authorization_code",
        redirect_uri: redirectUri
      }).toString(),
      signal: AbortSignal.timeout(1e4)
    });
    if (!tokenRes.ok) {
      throw new AuthError(502, "GOOGLE_TOKEN_EXCHANGE_FAILED", "No se pudo completar el intercambio OAuth con Google.");
    }
    const tokenJson = await tokenRes.json();
    if (!tokenJson.id_token) {
      throw new AuthError(502, "GOOGLE_MISSING_ID_TOKEN", "Google no devolvi\xF3 id_token.");
    }
    const claims = await verifyGoogleIdToken(tokenJson.id_token, stateRow.nonce, cfg.clientId);
    if (!claims.emailVerified) {
      throw new AuthError(
        403,
        "GOOGLE_EMAIL_UNVERIFIED",
        "Tu cuenta de Google debe tener el correo verificado para iniciar sesi\xF3n."
      );
    }
    const nowIso = new Date(now).toISOString();
    const emailLower = claims.email.toLowerCase();
    const result = await db.transaction(async (tx) => {
      const existingGoogle = await tx.queryOne(
        `SELECT id, user_id FROM auth_identities WHERE provider = 'google' AND provider_subject = $1`,
        [claims.sub]
      );
      let targetUserId;
      if (stateRow.intent === "link" && stateRow.user_id) {
        if (existingGoogle && existingGoogle.user_id !== stateRow.user_id) {
          throw new AuthError(
            409,
            "GOOGLE_ALREADY_LINKED_TO_OTHER_USER",
            "Esta cuenta de Google ya est\xE1 vinculada a otro usuario de Draftmaster."
          );
        }
        targetUserId = stateRow.user_id;
        if (!existingGoogle) {
          await tx.execute(
            `INSERT INTO auth_identities (id, user_id, provider, provider_subject, provider_email, provider_display, linked_at)
             VALUES ($1, $2, 'google', $3, $4, $5, $6)`,
            [
              createEntityId("aid"),
              targetUserId,
              claims.sub,
              claims.email,
              claims.name || claims.email,
              nowIso
            ]
          );
        }
      } else if (existingGoogle) {
        targetUserId = existingGoogle.user_id;
      } else {
        const emailOwner = await tx.queryOne(
          "SELECT * FROM users WHERE email_lower = $1 LIMIT 1",
          [emailLower]
        );
        if (emailOwner) {
          if (!emailOwner.email_verified) {
            throw new AuthError(
              409,
              "EMAIL_REQUIRES_SIGNIN_TO_LINK",
              "Ya existe una cuenta con ese correo sin verificar. Inici\xE1 sesi\xF3n con tu contrase\xF1a y vincul\xE1 Google desde tu perfil."
            );
          }
          targetUserId = emailOwner.id;
          await tx.execute(
            `INSERT INTO auth_identities (id, user_id, provider, provider_subject, provider_email, provider_display, linked_at)
             VALUES ($1, $2, 'google', $3, $4, $5, $6)`,
            [
              createEntityId("aid"),
              targetUserId,
              claims.sub,
              claims.email,
              claims.name || claims.email,
              nowIso
            ]
          );
        } else {
          targetUserId = createEntityId("usr");
          const baseHandle = (claims.email.split("@")[0] || "coach").replace(/[^a-zA-Z0-9_.-]/g, "").slice(0, 18) || "coach";
          let candidate = baseHandle.length >= 3 ? baseHandle : `user_${baseHandle}`;
          let suffix = 1;
          while (await tx.queryOne(
            "SELECT id FROM users WHERE username_lower = $1",
            [candidate.toLowerCase()]
          )) {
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
              nowIso
            ]
          );
          await tx.execute(
            `INSERT INTO auth_identities (id, user_id, provider, provider_subject, provider_email, provider_display, linked_at)
             VALUES ($1, $2, 'google', $3, $4, $5, $6)`,
            [
              createEntityId("aid"),
              targetUserId,
              claims.sub,
              claims.email,
              displayName,
              nowIso
            ]
          );
        }
      }
      const userRow = await tx.queryOne("SELECT * FROM users WHERE id = $1", [targetUserId]);
      if (!userRow) throw new AuthError(500, "USER_NOT_FOUND", "Error al resolver cuenta Google.");
      const sess = await createSession(tx, targetUserId, {
        ip: params.ip,
        userAgent: params.userAgent
      });
      return {
        user: await buildAuthUser(tx, userRow),
        sessionToken: sess.sessionToken,
        csrfSecret: sess.csrfSecret
      };
    });
    const desktopMatch = /[?&]dm_desktop=([a-f0-9]{64})(?:&|$)/.exec(stateRow.return_to || "");
    if (desktopMatch) {
      const nowMs = nowFn();
      await db.execute("DELETE FROM desktop_login_tickets WHERE expires_at <= $1", [nowMs]);
      await db.execute("DELETE FROM desktop_login_tickets WHERE challenge_hash = $1", [desktopMatch[1]]);
      await db.execute(
        `INSERT INTO desktop_login_tickets (challenge_hash, user_id, session_token, csrf_secret, created_at, expires_at)
         VALUES ($1, $2, $3, $4, $5, $6)`,
        [desktopMatch[1], result.user.id, result.sessionToken, result.csrfSecret, nowMs, nowMs + 5 * 60 * 1e3]
      );
    }
    return {
      ...result,
      returnTo: stateRow.return_to || "/",
      popup: isPopupReturnTo(stateRow.return_to),
      desktop: Boolean(desktopMatch)
    };
  }
  async function claimDesktopLogin(secret) {
    if (typeof secret !== "string" || !/^[A-Za-z0-9_-]{32,128}$/.test(secret)) {
      throw new AuthError(400, "INVALID_DESKTOP_SECRET", "Secreto inv\xE1lido.");
    }
    const challenge = sha256Hex(secret);
    const row = await db.queryOne(
      "SELECT user_id, session_token, csrf_secret, expires_at FROM desktop_login_tickets WHERE challenge_hash = $1",
      [challenge]
    );
    if (!row) return null;
    await db.execute("DELETE FROM desktop_login_tickets WHERE challenge_hash = $1", [challenge]);
    if (Number(row.expires_at) <= nowFn()) return null;
    const userRow = await db.queryOne("SELECT * FROM users WHERE id = $1", [row.user_id]);
    if (!userRow) return null;
    return { user: await buildAuthUser(db, userRow), sessionToken: row.session_token, csrfSecret: row.csrf_secret };
  }
  async function startRiotRso(params) {
    const cfg = getRiotRsoConfig();
    if (!cfg) {
      throw new AuthError(
        503,
        "RIOT_RSO_NOT_CONFIGURED",
        "Riot Sign On (RSO) requiere RIOT_RSO_CLIENT_ID y RIOT_RSO_CLIENT_SECRET aprobados por Riot Developer Portal."
      );
    }
    const state = generateOpaqueToken(32);
    const nonce = generateOpaqueToken(24);
    const { codeVerifier } = generatePkcePair();
    const now = nowFn();
    const region = RIOT_REGIONS.includes(params.region) ? params.region : "LA1";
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
        now + 10 * 60 * 1e3
      ]
    );
    const redirectUri = cfg.redirectUri || `${params.baseUrl.replace(/\/+$/, "")}/api/auth/riot/callback`;
    const query = new URLSearchParams({
      client_id: cfg.clientId,
      redirect_uri: redirectUri,
      response_type: "code",
      scope: "openid",
      state,
      nonce
    });
    return {
      authorizationUrl: `https://auth.riotgames.com/authorize?${query.toString()}`
    };
  }
  async function completeRiotRso(params) {
    const cfg = getRiotRsoConfig();
    if (!cfg) {
      throw new AuthError(503, "RIOT_RSO_NOT_CONFIGURED", "Riot RSO no est\xE1 configurado.");
    }
    const stateHash = sha256Hex(params.state);
    const now = nowFn();
    const stateRow = await db.transaction(async (tx) => {
      const row = await tx.queryOne("SELECT * FROM oauth_states WHERE state_hash = $1 AND provider = $2", [stateHash, "riot_rso"]);
      if (!row || Number(row.expires_at) <= now || !row.user_id) {
        return null;
      }
      const del = await tx.execute(
        "DELETE FROM oauth_states WHERE state_hash = $1 AND provider = $2",
        [stateHash, "riot_rso"]
      );
      if (del.rowCount !== 1) {
        return null;
      }
      return row;
    });
    if (!stateRow || !stateRow.user_id) {
      throw new AuthError(400, "OAUTH_STATE_INVALID", "El flujo Riot RSO expir\xF3 o es inv\xE1lido.");
    }
    const redirectUri = cfg.redirectUri || `${params.baseUrl.replace(/\/+$/, "")}/api/auth/riot/callback`;
    const basicAuth = Buffer.from(`${cfg.clientId}:${cfg.clientSecret}`).toString("base64");
    const tokenRes = await fetchImpl("https://auth.riotgames.com/token", {
      method: "POST",
      headers: {
        Authorization: `Basic ${basicAuth}`,
        "Content-Type": "application/x-www-form-urlencoded"
      },
      body: new URLSearchParams({
        grant_type: "authorization_code",
        code: params.code,
        redirect_uri: redirectUri
      }).toString(),
      signal: AbortSignal.timeout(1e4)
    });
    if (!tokenRes.ok) {
      throw new AuthError(502, "RIOT_RSO_TOKEN_FAILED", "Riot RSO rechaz\xF3 el intercambio de token.");
    }
    const tokenJson = await tokenRes.json();
    if (!tokenJson.access_token) {
      throw new AuthError(502, "RIOT_RSO_MISSING_ACCESS_TOKEN", "Riot RSO no devolvi\xF3 access_token.");
    }
    const meRes = await fetchImpl("https://americas.api.riotgames.com/riot/account/v1/accounts/me", {
      method: "GET",
      headers: { Authorization: `Bearer ${tokenJson.access_token}` },
      signal: AbortSignal.timeout(1e4)
    });
    if (!meRes.ok) {
      throw new AuthError(502, "RIOT_RSO_ACCOUNT_LOOKUP_FAILED", "No se pudo verificar la cuenta en /riot/account/v1/accounts/me.");
    }
    const me = await meRes.json();
    if (!me.puuid || !me.gameName || !me.tagLine) {
      throw new AuthError(502, "RIOT_RSO_INVALID_ACCOUNT", "Respuesta de cuenta RSO incompleta.");
    }
    const regionRaw = stateRow.intent.startsWith("claim:") ? stateRow.intent.slice(6) : "LA1";
    const region = RIOT_REGIONS.includes(regionRaw) ? regionRaw : "LA1";
    const nowIso = new Date(now).toISOString();
    const claimed = await db.transaction(async (tx) => {
      const existingClaim = await tx.queryOne("SELECT puuid, owner_user_id, ownership_verified FROM claimed_riot_accounts WHERE puuid = $1", [
        me.puuid
      ]);
      if (existingClaim && existingClaim.owner_user_id !== stateRow.user_id) {
        throw new AuthError(
          409,
          "RIOT_ACCOUNT_ALREADY_CLAIMED",
          "Esta cuenta de Riot ya fue reclamada y verificada por otro usuario en Draftmaster."
        );
      }
      if (existingClaim) {
        await tx.execute(
          `UPDATE claimed_riot_accounts
           SET game_name = $1, tag_line = $2, region = $3, ownership_verified = 1,
               verification_method = 'RIOT_RSO', verified_at = $4, updated_at = $4
           WHERE puuid = $5`,
          [me.gameName, me.tagLine, region, nowIso, me.puuid]
        );
      } else {
        await tx.execute(
          `INSERT INTO claimed_riot_accounts
            (puuid, owner_user_id, game_name, tag_line, region, ownership_verified, verification_method, verified_at, created_at, updated_at)
           VALUES ($1, $2, $3, $4, $5, 1, 'RIOT_RSO', $6, $6, $6)`,
          [me.puuid, stateRow.user_id, me.gameName, me.tagLine, region, nowIso]
        );
      }
      const existingRsoId = await tx.queryOne(
        `SELECT id, user_id FROM auth_identities WHERE provider = 'riot_rso' AND provider_subject = $1`,
        [me.puuid]
      );
      if (existingRsoId && existingRsoId.user_id !== stateRow.user_id) {
        throw new AuthError(
          409,
          "RIOT_ACCOUNT_ALREADY_CLAIMED",
          "Esta cuenta Riot RSO ya est\xE1 vinculada a otro usuario."
        );
      }
      if (!existingRsoId) {
        await tx.execute(
          `INSERT INTO auth_identities (id, user_id, provider, provider_subject, provider_email, provider_display, linked_at)
           VALUES ($1, $2, 'riot_rso', $3, NULL, $4, $5)`,
          [createEntityId("aid"), stateRow.user_id, me.puuid, `${me.gameName}#${me.tagLine}`, nowIso]
        );
      }
      return {
        puuid: me.puuid,
        gameName: me.gameName,
        tagLine: me.tagLine,
        region,
        ownershipVerified: true,
        verificationMethod: "RIOT_RSO",
        verifiedAt: nowIso,
        updatedAt: nowIso
      };
    });
    return {
      claimed,
      returnTo: stateRow.return_to || "/",
      popup: isPopupReturnTo(stateRow.return_to)
    };
  }
  function createIconChallenge(userId, acct) {
    const seed = parseInt(sha256Hex(`${userId}|${acct.puuid}|${Math.floor(nowFn() / ICON_CHALLENGE_TTL_MS)}`).slice(0, 8), 16);
    const pool = ICON_CHALLENGE_IDS.filter((i) => i !== acct.profileIconId);
    const icon = pool[seed % pool.length];
    const exp = nowFn() + ICON_CHALLENGE_TTL_MS;
    const token = signIconChallenge({ uid: userId, puuid: acct.puuid, gameName: acct.gameName, tagLine: acct.tagLine, region: acct.region, icon, exp });
    return { token, iconId: icon, expiresAt: new Date(exp).toISOString() };
  }
  function inspectIconChallenge(userId, token) {
    const c = readIconChallenge(token);
    if (!c || c.uid !== userId) throw new AuthError(400, "ICON_CHALLENGE_INVALID", "El desaf\xEDo no es v\xE1lido. Empez\xE1 de nuevo.");
    return { puuid: c.puuid, region: c.region, iconId: c.icon, expiresAt: new Date(c.exp).toISOString() };
  }
  async function completeIconChallenge(userId, token, observedIconId) {
    const c = readIconChallenge(token);
    if (!c || c.uid !== userId) throw new AuthError(400, "ICON_CHALLENGE_INVALID", "El desaf\xEDo no es v\xE1lido. Empez\xE1 de nuevo.");
    if (c.exp < nowFn()) throw new AuthError(410, "ICON_CHALLENGE_EXPIRED", "El desaf\xEDo venci\xF3. Empez\xE1 de nuevo.");
    if (observedIconId !== c.icon) throw new AuthError(409, "ICON_CHALLENGE_MISMATCH", "Todav\xEDa no vemos el \xEDcono pedido en esa cuenta. Cambialo en el cliente de LoL y prob\xE1 de nuevo en unos segundos.");
    const nowIso = new Date(nowFn()).toISOString();
    const region = RIOT_REGIONS.includes(c.region) ? c.region : "LA1";
    return db.transaction(async (tx) => {
      const existing = await tx.queryOne("SELECT owner_user_id FROM claimed_riot_accounts WHERE puuid = $1", [c.puuid]);
      if (existing && existing.owner_user_id !== userId) {
        throw new AuthError(409, "RIOT_ACCOUNT_ALREADY_CLAIMED", "Esta cuenta de Riot ya fue reclamada y verificada por otro usuario en Draftmaster.");
      }
      if (existing) {
        await tx.execute(`UPDATE claimed_riot_accounts SET game_name = $1, tag_line = $2, region = $3, ownership_verified = 1, verification_method = 'ICON_CHALLENGE', verified_at = $4, updated_at = $4 WHERE puuid = $5`, [c.gameName, c.tagLine, region, nowIso, c.puuid]);
      } else {
        await tx.execute(`INSERT INTO claimed_riot_accounts (puuid, owner_user_id, game_name, tag_line, region, ownership_verified, verification_method, verified_at, created_at, updated_at) VALUES ($1, $2, $3, $4, $5, 1, 'ICON_CHALLENGE', $6, $6, $6)`, [c.puuid, userId, c.gameName, c.tagLine, region, nowIso]);
      }
      return { puuid: c.puuid, gameName: c.gameName, tagLine: c.tagLine, region, ownershipVerified: true, verificationMethod: "ICON_CHALLENGE", verifiedAt: nowIso, updatedAt: nowIso };
    });
  }
  async function releaseClaimedAccount(userId, puuid) {
    await db.execute(`DELETE FROM claimed_riot_accounts WHERE owner_user_id = $1 AND puuid = $2`, [userId, puuid]);
  }
  async function getProfileClaim(puuid) {
    const row = await db.queryOne(
      `SELECT c.owner_user_id, u.username, c.verified_at FROM claimed_riot_accounts c JOIN users u ON u.id = c.owner_user_id WHERE c.puuid = $1 AND c.ownership_verified = 1`,
      [puuid]
    );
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
    completeRiotRso
  };
}

// server/auth/http.ts
var MAX_AUTH_BODY_BYTES = 64 * 1024;
var authStrictLimiter = createSlidingWindowRateLimiter({
  windowMs: 5 * 60 * 1e3,
  max: 25
});
var authGeneralLimiter = createSlidingWindowRateLimiter({
  windowMs: 60 * 1e3,
  max: 60
});
var cachedServiceDb = null;
var cachedAuthService = null;
async function getSharedAuthService() {
  const db = await getSharedDatabase();
  if (!db) return null;
  if (cachedAuthService && cachedServiceDb === db) return cachedAuthService;
  cachedServiceDb = db;
  cachedAuthService = createAuthService(db);
  return cachedAuthService;
}
function sendAuthError(res, err) {
  if (err instanceof AuthError) {
    sendJson(res, err.status, { code: err.code, error: err.message });
    return;
  }
  if (err instanceof RiotApiError && (err.status === 400 || err.status === 413)) {
    sendJson(res, err.status, { code: err.code, error: err.message });
    return;
  }
  const anyErr = err;
  if (anyErr && typeof anyErr.status === "number" && typeof anyErr.code === "string" && anyErr.status >= 400 && anyErr.status < 500) {
    sendJson(res, anyErr.status, { code: anyErr.code, error: anyErr.message || "Error de solicitud." });
    return;
  }
  console.error("Unexpected auth route error:", redactSensitiveText(err instanceof Error ? err.message : "unknown"));
  sendJson(res, 500, {
    code: "AUTH_INTERNAL_ERROR",
    error: "Error interno del servidor de autenticaci\xF3n."
  });
}
function redirectResponse(res, location) {
  res.statusCode = 302;
  applySecurityHeaders(res, { isApi: true });
  res.setHeader("Location", location);
  res.end();
}
function sendOAuthPopupHtml(res, payload, okText) {
  const jsonSafe = JSON.stringify(payload).replace(/</g, "\\u003c");
  const statusText = payload.ok ? okText ?? "Autenticaci\xF3n completada. Pod\xE9s cerrar esta ventana." : "No se pudo completar la autenticaci\xF3n. Pod\xE9s cerrar esta ventana y revisar el mensaje en Draftmaster.";
  res.statusCode = payload.ok ? 200 : 400;
  applySecurityHeaders(res, { isHtml: true, isApi: true });
  res.setHeader("Content-Type", "text/html; charset=utf-8");
  res.end(`<!doctype html><html lang="es"><head><meta charset="utf-8"><title>Draftmaster Auth</title></head><body style="background:#07111d;color:#f0e6d2;font-family:sans-serif;display:flex;align-items:center;justify-content:center;min-height:100vh;margin:0;padding:24px;text-align:center"><div><p>${statusText}</p><script>(function(){var p=${jsonSafe};try{if(window.opener){window.opener.postMessage(p,window.location.origin);window.close();return;}}catch(e){}${okText ? "" : "window.location.replace('/');"}})();</script></div></body></html>`);
}
function decodeAuthSegment(raw) {
  try {
    return decodeURIComponent(raw);
  } catch {
    throw new AuthError(400, "AUTH_INVALID_PATH", "Par\xE1metro de ruta mal codificado.");
  }
}
function resolveAuthSubpath(req) {
  const url = new URL(req.originalUrl || req.url || "/", "http://localhost");
  const queryPathRaw = req.query?.__authPath;
  let subPath = "";
  if (typeof queryPathRaw === "string" && queryPathRaw.trim()) {
    subPath = queryPathRaw.trim();
  } else if (Array.isArray(queryPathRaw) && queryPathRaw.length > 0) {
    subPath = queryPathRaw.join("/");
  } else {
    subPath = url.pathname.replace(/^\/api\/auth\/?/, "");
  }
  const segments = subPath.split("/").filter(Boolean).map(decodeAuthSegment);
  return { segments, searchParams: url.searchParams };
}
async function resolveAuthenticatedSession(req, authService) {
  const service = authService ?? await getSharedAuthService();
  if (!service) return null;
  const cookies = parseCookies(req);
  const token = cookies[SESSION_COOKIE_NAME];
  return service.getSessionContext(token);
}
async function dispatchAuthRequest(req, res, injectedAuthService) {
  if (handleApiCors(req, res)) return;
  const method = (req.method || "GET").toUpperCase();
  const ip = getClientIp(req);
  try {
    const authService = injectedAuthService !== void 0 ? injectedAuthService : await getSharedAuthService();
    if (!authService) {
      sendJson(res, 503, {
        code: "DATABASE_NOT_CONFIGURED",
        error: "Las cuentas y el almacenamiento en la nube requieren configurar DATABASE_URL (PostgreSQL) en este entorno."
      });
      return;
    }
    const { segments, searchParams } = resolveAuthSubpath(req);
    const routeKey = segments.join("/");
    const baseUrl = resolveRequestBaseUrl(req);
    const userAgent = typeof req.headers["user-agent"] === "string" ? req.headers["user-agent"] : "";
    const isSensitive = routeKey === "login" || routeKey === "register" || routeKey === "forgot-password" || routeKey === "reset-password" || routeKey === "verify-email" || routeKey === "resend-verification" || routeKey === "password" || routeKey === "account" || routeKey === "riot/icon-challenge" || routeKey === "riot/icon-verify";
    const limiter = isSensitive ? authStrictLimiter : authGeneralLimiter;
    const verdict = limiter.check(ip);
    res.setHeader("RateLimit-Limit", String(verdict.limit));
    res.setHeader("RateLimit-Remaining", String(verdict.remaining));
    if (!verdict.allowed) {
      res.setHeader("Retry-After", String(verdict.resetSec));
      sendJson(res, 429, {
        code: "AUTH_RATE_LIMITED",
        error: "Demasiados intentos de autenticaci\xF3n. Esper\xE1 unos minutos antes de reintentar.",
        retryAfterSec: verdict.resetSec
      });
      return;
    }
    if (routeKey === "me") {
      if (method !== "GET") {
        res.setHeader("Allow", "GET");
        sendJson(res, 405, { code: "METHOD_NOT_ALLOWED", error: "Us\xE1 GET." });
        return;
      }
      const ctx = await resolveAuthenticatedSession(req, authService);
      if (!ctx) {
        sendJson(res, 200, { authenticated: false, user: null });
        return;
      }
      sendJson(res, 200, {
        authenticated: true,
        user: ctx.user,
        csrfToken: ctx.csrfSecret
      });
      return;
    }
    if (routeKey === "register") {
      if (method !== "POST") {
        res.setHeader("Allow", "POST");
        sendJson(res, 405, { code: "METHOD_NOT_ALLOWED", error: "Us\xE1 POST." });
        return;
      }
      const csrf = verifyCsrfAndOrigin(req);
      if (!csrf.ok) {
        sendJson(res, 403, { code: csrf.code, error: csrf.error });
        return;
      }
      const body = await readJsonBody(req, MAX_AUTH_BODY_BYTES);
      const created = await authService.register({
        username: body.username,
        email: body.email,
        password: body.password,
        displayName: body.displayName,
        ip,
        userAgent,
        baseUrl
      });
      setSessionCookies(req, res, created.sessionToken, created.csrfSecret);
      sendJson(res, 201, {
        authenticated: true,
        user: created.user,
        csrfToken: created.csrfSecret,
        verificationEmailSent: created.verificationEmailSent,
        emailDeliveryConfigured: created.emailDeliveryConfigured
      });
      return;
    }
    if (routeKey === "login") {
      if (method !== "POST") {
        res.setHeader("Allow", "POST");
        sendJson(res, 405, { code: "METHOD_NOT_ALLOWED", error: "Us\xE1 POST." });
        return;
      }
      const csrf = verifyCsrfAndOrigin(req);
      if (!csrf.ok) {
        sendJson(res, 403, { code: csrf.code, error: csrf.error });
        return;
      }
      const body = await readJsonBody(req, MAX_AUTH_BODY_BYTES);
      const logged = await authService.login({
        identifier: body.identifier,
        password: body.password,
        ip,
        userAgent
      });
      setSessionCookies(req, res, logged.sessionToken, logged.csrfSecret);
      sendJson(res, 200, {
        authenticated: true,
        user: logged.user,
        csrfToken: logged.csrfSecret
      });
      return;
    }
    if (routeKey === "logout") {
      if (method !== "POST") {
        res.setHeader("Allow", "POST");
        sendJson(res, 405, { code: "METHOD_NOT_ALLOWED", error: "Us\xE1 POST." });
        return;
      }
      const ctx = await resolveAuthenticatedSession(req, authService);
      if (ctx) {
        const csrf = verifyCsrfAndOrigin(req, ctx.csrfSecret);
        if (!csrf.ok) {
          sendJson(res, 403, { code: csrf.code, error: csrf.error });
          return;
        }
        const cookies = parseCookies(req);
        await authService.logout(cookies[SESSION_COOKIE_NAME]);
      }
      clearSessionCookies(req, res);
      sendJson(res, 200, { authenticated: false });
      return;
    }
    if (routeKey === "forgot-password") {
      if (method !== "POST") {
        res.setHeader("Allow", "POST");
        sendJson(res, 405, { code: "METHOD_NOT_ALLOWED", error: "Us\xE1 POST." });
        return;
      }
      const csrf = verifyCsrfAndOrigin(req);
      if (!csrf.ok) {
        sendJson(res, 403, { code: csrf.code, error: csrf.error });
        return;
      }
      const body = await readJsonBody(req, MAX_AUTH_BODY_BYTES);
      const out = await authService.requestPasswordReset(body.email, baseUrl);
      sendJson(res, 200, out);
      return;
    }
    if (routeKey === "reset-password") {
      if (method !== "POST") {
        res.setHeader("Allow", "POST");
        sendJson(res, 405, { code: "METHOD_NOT_ALLOWED", error: "Us\xE1 POST." });
        return;
      }
      const csrf = verifyCsrfAndOrigin(req);
      if (!csrf.ok) {
        sendJson(res, 403, { code: csrf.code, error: csrf.error });
        return;
      }
      const body = await readJsonBody(req, MAX_AUTH_BODY_BYTES);
      await authService.resetPassword({ token: body.token, newPassword: body.newPassword });
      clearSessionCookies(req, res);
      sendJson(res, 200, { ok: true });
      return;
    }
    if (routeKey === "verify-email") {
      if (method !== "POST") {
        res.setHeader("Allow", "POST");
        sendJson(res, 405, { code: "METHOD_NOT_ALLOWED", error: "Us\xE1 POST." });
        return;
      }
      const csrf = verifyCsrfAndOrigin(req);
      if (!csrf.ok) {
        sendJson(res, 403, { code: csrf.code, error: csrf.error });
        return;
      }
      const body = await readJsonBody(req, MAX_AUTH_BODY_BYTES);
      const out = await authService.verifyEmailToken(body.token);
      sendJson(res, 200, out);
      return;
    }
    if (routeKey === "resend-verification") {
      if (method !== "POST") {
        res.setHeader("Allow", "POST");
        sendJson(res, 405, { code: "METHOD_NOT_ALLOWED", error: "Us\xE1 POST." });
        return;
      }
      const ctx = await resolveAuthenticatedSession(req, authService);
      if (!ctx) {
        sendJson(res, 401, { code: "AUTH_REQUIRED", error: "Inici\xE1 sesi\xF3n para continuar." });
        return;
      }
      const csrf = verifyCsrfAndOrigin(req, ctx.csrfSecret);
      if (!csrf.ok) {
        sendJson(res, 403, { code: csrf.code, error: csrf.error });
        return;
      }
      const out = await authService.resendEmailVerification(ctx.user.id, baseUrl);
      sendJson(res, 200, out);
      return;
    }
    if (routeKey === "profile") {
      if (method !== "PATCH" && method !== "PUT") {
        res.setHeader("Allow", "PATCH, PUT");
        sendJson(res, 405, { code: "METHOD_NOT_ALLOWED", error: "Us\xE1 PATCH." });
        return;
      }
      const ctx = await resolveAuthenticatedSession(req, authService);
      if (!ctx) {
        sendJson(res, 401, { code: "AUTH_REQUIRED", error: "Inici\xE1 sesi\xF3n para editar tu perfil." });
        return;
      }
      const csrf = verifyCsrfAndOrigin(req, ctx.csrfSecret);
      if (!csrf.ok) {
        sendJson(res, 403, { code: csrf.code, error: csrf.error });
        return;
      }
      const body = await readJsonBody(req, MAX_AUTH_BODY_BYTES);
      const out = await authService.updateProfile(
        ctx.user.id,
        {
          username: body.username,
          displayName: body.displayName,
          email: body.email,
          preferredRole: body.preferredRole,
          settings: body.settings
        },
        baseUrl
      );
      sendJson(res, 200, out);
      return;
    }
    if (routeKey === "password") {
      if (method !== "POST") {
        res.setHeader("Allow", "POST");
        sendJson(res, 405, { code: "METHOD_NOT_ALLOWED", error: "Us\xE1 POST." });
        return;
      }
      const ctx = await resolveAuthenticatedSession(req, authService);
      if (!ctx) {
        sendJson(res, 401, { code: "AUTH_REQUIRED", error: "Inici\xE1 sesi\xF3n para cambiar tu contrase\xF1a." });
        return;
      }
      const csrf = verifyCsrfAndOrigin(req, ctx.csrfSecret);
      if (!csrf.ok) {
        sendJson(res, 403, { code: csrf.code, error: csrf.error });
        return;
      }
      const body = await readJsonBody(req, MAX_AUTH_BODY_BYTES);
      const user = await authService.changeOrSetPassword(ctx.user.id, {
        currentPassword: body.currentPassword,
        newPassword: body.newPassword,
        currentSessionId: ctx.sessionId
      });
      sendJson(res, 200, { user });
      return;
    }
    if (routeKey === "providers/unlink") {
      if (method !== "POST") {
        res.setHeader("Allow", "POST");
        sendJson(res, 405, { code: "METHOD_NOT_ALLOWED", error: "Us\xE1 POST." });
        return;
      }
      const ctx = await resolveAuthenticatedSession(req, authService);
      if (!ctx) {
        sendJson(res, 401, { code: "AUTH_REQUIRED", error: "Inici\xE1 sesi\xF3n primero." });
        return;
      }
      const csrf = verifyCsrfAndOrigin(req, ctx.csrfSecret);
      if (!csrf.ok) {
        sendJson(res, 403, { code: csrf.code, error: csrf.error });
        return;
      }
      const body = await readJsonBody(req, MAX_AUTH_BODY_BYTES);
      const user = await authService.unlinkProvider(
        ctx.user.id,
        body.provider,
        typeof body.providerSubject === "string" ? body.providerSubject : void 0
      );
      sendJson(res, 200, { user });
      return;
    }
    if (routeKey === "account") {
      if (method !== "DELETE" && method !== "POST") {
        res.setHeader("Allow", "DELETE");
        sendJson(res, 405, { code: "METHOD_NOT_ALLOWED", error: "Us\xE1 DELETE." });
        return;
      }
      const ctx = await resolveAuthenticatedSession(req, authService);
      if (!ctx) {
        sendJson(res, 401, { code: "AUTH_REQUIRED", error: "Inici\xE1 sesi\xF3n primero." });
        return;
      }
      const csrf = verifyCsrfAndOrigin(req, ctx.csrfSecret);
      if (!csrf.ok) {
        sendJson(res, 403, { code: csrf.code, error: csrf.error });
        return;
      }
      const body = await readJsonBody(req, MAX_AUTH_BODY_BYTES);
      await authService.deleteAccount(ctx.user.id, {
        currentPassword: body.currentPassword,
        confirmationText: body.confirmationText
      });
      clearSessionCookies(req, res);
      sendJson(res, 200, { deleted: true });
      return;
    }
    if (routeKey === "google/start") {
      if (method !== "GET") {
        res.setHeader("Allow", "GET");
        sendJson(res, 405, { code: "METHOD_NOT_ALLOWED", error: "Us\xE1 GET." });
        return;
      }
      const intentRaw = searchParams.get("intent");
      const intent = intentRaw === "link" ? "link" : "login";
      const returnTo = searchParams.get("returnTo") || "/";
      const wantsPopup = searchParams.get("popup") === "1" || searchParams.get("format") === "json";
      const ctx = intent === "link" ? await resolveAuthenticatedSession(req, authService) : null;
      const { authorizationUrl } = await authService.startGoogleOAuth({
        intent,
        userId: ctx?.user.id ?? null,
        baseUrl,
        returnTo,
        popup: wantsPopup,
        desktopChallenge: searchParams.get("desktop") === "1" ? searchParams.get("challenge") || void 0 : void 0
      });
      if (wantsPopup) {
        sendJson(res, 200, { authorizationUrl });
        return;
      }
      redirectResponse(res, authorizationUrl);
      return;
    }
    if (routeKey === "google/callback") {
      if (method !== "GET") {
        res.setHeader("Allow", "GET");
        sendJson(res, 405, { code: "METHOD_NOT_ALLOWED", error: "Us\xE1 GET." });
        return;
      }
      const oauthError = searchParams.get("error");
      const code = searchParams.get("code") || "";
      const state = searchParams.get("state") || "";
      if (code.length > 2048 || state.length > 512) {
        redirectResponse(res, "/?authError=invalid_oauth_params");
        return;
      }
      const isPopup = await authService.peekOAuthPopupMode(state, "google");
      if (oauthError) {
        if (isPopup) {
          sendOAuthPopupHtml(res, {
            type: "DM_OAUTH_COMPLETE",
            provider: "google",
            ok: false,
            error: oauthError
          });
          return;
        }
        redirectResponse(res, `/?authError=${encodeURIComponent(oauthError)}`);
        return;
      }
      if (!code || !state) {
        if (isPopup) {
          sendOAuthPopupHtml(res, {
            type: "DM_OAUTH_COMPLETE",
            provider: "google",
            ok: false,
            error: "missing_oauth_params"
          });
          return;
        }
        redirectResponse(res, "/?authError=missing_oauth_params");
        return;
      }
      try {
        const done = await authService.completeGoogleOAuth({
          code,
          state,
          baseUrl,
          ip,
          userAgent
        });
        if (done.desktop) {
          sendOAuthPopupHtml(res, { type: "DM_OAUTH_COMPLETE", provider: "google", ok: true }, "Listo. Volv\xE9 a la app Draftmaster: ya vas a estar con la sesi\xF3n iniciada. Pod\xE9s cerrar esta pesta\xF1a.");
          return;
        }
        setSessionCookies(req, res, done.sessionToken, done.csrfSecret);
        if (done.popup) {
          sendOAuthPopupHtml(res, {
            type: "DM_OAUTH_COMPLETE",
            provider: "google",
            ok: true
          });
          return;
        }
        redirectResponse(res, done.returnTo || "/");
        return;
      } catch (cbErr) {
        if (isPopup) {
          sendOAuthPopupHtml(res, {
            type: "DM_OAUTH_COMPLETE",
            provider: "google",
            ok: false,
            error: cbErr instanceof Error ? cbErr.message : "Google OAuth error"
          });
          return;
        }
        throw cbErr;
      }
    }
    if (routeKey === "desktop/claim") {
      if (method !== "POST") {
        res.setHeader("Allow", "POST");
        sendJson(res, 405, { code: "METHOD_NOT_ALLOWED", error: "Us\xE1 POST." });
        return;
      }
      const csrf = verifyCsrfAndOrigin(req);
      if (!csrf.ok) {
        sendJson(res, 403, { code: csrf.code, error: csrf.error });
        return;
      }
      const body = await readJsonBody(req, MAX_AUTH_BODY_BYTES);
      const claimed = await authService.claimDesktopLogin(body.secret);
      if (!claimed) {
        sendJson(res, 200, { pending: true });
        return;
      }
      setSessionCookies(req, res, claimed.sessionToken, claimed.csrfSecret);
      sendJson(res, 200, { authenticated: true, user: claimed.user, csrfToken: claimed.csrfSecret });
      return;
    }
    if (routeKey === "riot/claim") {
      if (method !== "GET") {
        res.setHeader("Allow", "GET");
        sendJson(res, 405, { code: "METHOD_NOT_ALLOWED", error: "Us\xE1 GET." });
        return;
      }
      const puuid = searchParams.get("puuid") || "";
      if (!/^[A-Za-z0-9_-]{20,100}$/.test(puuid)) {
        sendJson(res, 400, { code: "INVALID_PUUID", error: "puuid inv\xE1lido." });
        return;
      }
      const claim = await authService.getProfileClaim(puuid);
      const ctx = await resolveAuthenticatedSession(req, authService);
      sendJson(res, 200, { claimed: !!claim, username: claim && ctx && claim.ownerUserId === ctx.user.id ? claim.username : null, mine: !!(claim && ctx && claim.ownerUserId === ctx.user.id), verifiedAt: claim?.verifiedAt ?? null });
      return;
    }
    if (routeKey === "riot/icon-challenge" || routeKey === "riot/icon-verify" || routeKey === "riot/release") {
      if (method !== "POST") {
        res.setHeader("Allow", "POST");
        sendJson(res, 405, { code: "METHOD_NOT_ALLOWED", error: "Us\xE1 POST." });
        return;
      }
      const ctx = await resolveAuthenticatedSession(req, authService);
      if (!ctx) {
        sendJson(res, 401, { code: "AUTH_REQUIRED", error: "Inici\xE1 sesi\xF3n para reclamar un perfil." });
        return;
      }
      const csrf = verifyCsrfAndOrigin(req, ctx.csrfSecret);
      if (!csrf.ok) {
        sendJson(res, 403, { code: csrf.code, error: csrf.error });
        return;
      }
      const body = await readJsonBody(req, MAX_AUTH_BODY_BYTES);
      const riot = getSharedRiotService();
      if (routeKey === "riot/icon-challenge") {
        const acct = await riot.resolveAccount({ gameName: body.gameName, tagLine: body.tagLine, region: body.region, forceRefresh: true });
        const ch = authService.createIconChallenge(ctx.user.id, acct);
        sendJson(res, 200, { ...ch, gameName: acct.gameName, tagLine: acct.tagLine, region: acct.region, currentIconId: acct.profileIconId });
        return;
      }
      if (routeKey === "riot/icon-verify") {
        const info = authService.inspectIconChallenge(ctx.user.id, String(body.token || ""));
        const acct = await riot.resolveAccount({ puuid: info.puuid, region: info.region, forceRefresh: true });
        const claimed = await authService.completeIconChallenge(ctx.user.id, String(body.token || ""), acct.profileIconId);
        sendJson(res, 200, { claimed });
        return;
      }
      await authService.releaseClaimedAccount(ctx.user.id, String(body.puuid || ""));
      sendJson(res, 200, { released: true });
      return;
    }
    if (routeKey === "riot/start") {
      if (method !== "GET") {
        res.setHeader("Allow", "GET");
        sendJson(res, 405, { code: "METHOD_NOT_ALLOWED", error: "Us\xE1 GET." });
        return;
      }
      const ctx = await resolveAuthenticatedSession(req, authService);
      if (!ctx) {
        sendJson(res, 401, {
          code: "AUTH_REQUIRED",
          error: "Inici\xE1 sesi\xF3n en Draftmaster antes de verificar tu cuenta con Riot Sign On (RSO)."
        });
        return;
      }
      const regionParam = searchParams.get("region") || "LA1";
      const region = RIOT_REGIONS.includes(regionParam) ? regionParam : "LA1";
      const returnTo = searchParams.get("returnTo") || "/";
      const wantsPopup = searchParams.get("popup") === "1" || searchParams.get("format") === "json";
      const { authorizationUrl } = await authService.startRiotRso({
        userId: ctx.user.id,
        baseUrl,
        region,
        returnTo,
        popup: wantsPopup
      });
      if (wantsPopup) {
        sendJson(res, 200, { authorizationUrl });
        return;
      }
      redirectResponse(res, authorizationUrl);
      return;
    }
    if (routeKey === "riot/callback") {
      if (method !== "GET") {
        res.setHeader("Allow", "GET");
        sendJson(res, 405, { code: "METHOD_NOT_ALLOWED", error: "Us\xE1 GET." });
        return;
      }
      const rsoError = searchParams.get("error");
      const code = searchParams.get("code") || "";
      const state = searchParams.get("state") || "";
      if (code.length > 2048 || state.length > 512) {
        redirectResponse(res, "/?rsoError=invalid_rso_params");
        return;
      }
      const isPopup = await authService.peekOAuthPopupMode(state, "riot_rso");
      if (rsoError) {
        if (isPopup) {
          sendOAuthPopupHtml(res, {
            type: "DM_OAUTH_COMPLETE",
            provider: "riot_rso",
            ok: false,
            error: rsoError
          });
          return;
        }
        redirectResponse(res, `/?rsoError=${encodeURIComponent(rsoError)}`);
        return;
      }
      if (!code || !state) {
        if (isPopup) {
          sendOAuthPopupHtml(res, {
            type: "DM_OAUTH_COMPLETE",
            provider: "riot_rso",
            ok: false,
            error: "missing_rso_params"
          });
          return;
        }
        redirectResponse(res, "/?rsoError=missing_rso_params");
        return;
      }
      try {
        const done = await authService.completeRiotRso({ code, state, baseUrl });
        if (done.popup) {
          sendOAuthPopupHtml(res, {
            type: "DM_OAUTH_COMPLETE",
            provider: "riot_rso",
            ok: true,
            puuid: done.claimed.puuid
          });
          return;
        }
        const sep = done.returnTo.includes("?") ? "&" : "?";
        redirectResponse(
          res,
          `${done.returnTo}${sep}rsoClaimed=${encodeURIComponent(done.claimed.puuid)}`
        );
        return;
      } catch (cbErr) {
        if (isPopup) {
          sendOAuthPopupHtml(res, {
            type: "DM_OAUTH_COMPLETE",
            provider: "riot_rso",
            ok: false,
            error: cbErr instanceof Error ? cbErr.message : "Riot RSO error"
          });
          return;
        }
        throw cbErr;
      }
    }
    sendJson(res, 404, { code: "AUTH_ROUTE_NOT_FOUND", error: "Ruta de autenticaci\xF3n no encontrada." });
  } catch (err) {
    sendAuthError(res, err);
  }
}

// server/functions/auth.ts
async function handler(req, res) {
  await dispatchAuthRequest(req, res);
}
export {
  handler as default
};
