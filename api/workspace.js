// GENERADO por scripts/build_api.mjs desde server/functions/workspace.ts. No editar.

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
function isValidHostHeader(host) {
  return /^[a-z0-9.-]+(:\d{1,5})?$/i.test(host) || /^\[::1\](:\d{1,5})?$/i.test(host);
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
  } catch (err2) {
    await pool.end().catch(() => {
    });
    throw err2;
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
      } catch (err2) {
        await client.query("ROLLBACK").catch(() => {
        });
        throw err2;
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
      } catch (err2) {
        try {
          rawDb.exec("ROLLBACK");
        } catch {
        }
        throw err2;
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
  })().catch((err2) => {
    sharedDbPromise = null;
    throw err2;
  });
  return sharedDbPromise;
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
var RiotApiError = class extends Error {
  constructor(status, code, message, retryAfterSec) {
    super(message);
    this.name = "RiotApiError";
    this.status = status;
    this.code = code;
    this.retryAfterSec = retryAfterSec;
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
var PUUID_REGEX = /^[a-zA-Z0-9_-]{30,140}$/;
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
      } catch (err2) {
        if (err2 instanceof RiotApiError) throw err2;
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
    const fail = (err2) => {
      if (settled) return;
      settled = true;
      reject(err2);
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
var VALID_ROLES = ["TOP", "JUNGLE", "MID", "ADC", "SUPPORT"];
function createServerId(prefix) {
  return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
}
function normalizeServerMatchRecord(raw) {
  const source = raw.source || "MANUAL_IMPORT";
  const result = raw.result === "WIN" || raw.result === "LOSS" ? raw.result : "UNKNOWN";
  const participants = Array.isArray(raw.participants) ? raw.participants : [];
  const inferredKind = raw.recordKind || (source === "ROFL_METADATA_ONLY" ? "IMPORTED_REPLAY" : source === "SANDBOX_DRAFT" && result === "UNKNOWN" ? "SAVED_DRAFT" : "PLAYED_MATCH");
  const hasVerifiedMetrics = Boolean(raw.durationSec && raw.durationSec > 0) && participants.some((p) => p.kills !== null && p.kills !== void 0);
  const inferredVerification = raw.verificationStatus || (inferredKind === "IMPORTED_REPLAY" ? "UNPARSED_REPLAY" : inferredKind === "SAVED_DRAFT" ? "DRAFT_ONLY" : result !== "UNKNOWN" && hasVerifiedMetrics ? "VERIFIED_STATS" : "PARTIAL_DATA");
  return {
    id: typeof raw.id === "string" && raw.id ? raw.id : createServerId("match"),
    date: typeof raw.date === "string" ? raw.date : (/* @__PURE__ */ new Date()).toISOString().slice(0, 10),
    tag: raw.tag === "Scrim" || raw.tag === "Official" ? raw.tag : "Untagged",
    source,
    recordKind: inferredKind,
    verificationStatus: inferredVerification,
    result,
    blueTeamName: String(raw.blueTeamName || "Equipo Azul"),
    redTeamName: String(raw.redTeamName || "Equipo Rojo"),
    ownSide: raw.ownSide === "BLUE" || raw.ownSide === "RED" ? raw.ownSide : null,
    durationSec: typeof raw.durationSec === "number" ? raw.durationSec : null,
    participants,
    blueBans: Array.isArray(raw.blueBans) ? raw.blueBans : [],
    redBans: Array.isArray(raw.redBans) ? raw.redBans : [],
    seriesId: raw.seriesId ?? null,
    gameNumber: typeof raw.gameNumber === "number" ? raw.gameNumber : null,
    sandboxSessionId: raw.sandboxSessionId ?? null,
    draftSignature: raw.draftSignature ?? null,
    updatedAt: typeof raw.updatedAt === "string" ? raw.updatedAt : void 0,
    riotMatchId: typeof raw.riotMatchId === "string" ? raw.riotMatchId : null,
    notes: typeof raw.notes === "string" ? raw.notes : void 0,
    roflMeta: raw.roflMeta ?? null
  };
}
function normalizeServerTeamProfile(raw, verifiedRsoByPuuid) {
  if (!raw || typeof raw !== "object" || typeof raw.id !== "string" || !raw.id) return null;
  const sideType = raw.sideType === "RIVAL" ? "RIVAL" : "OWN";
  const roleOk = (r) => VALID_ROLES.includes(r);
  const rosterRaw = Array.isArray(raw.roster) ? raw.roster : [];
  const roster = rosterRaw.filter((p) => p && typeof p === "object" && roleOk(p.position)).map((p) => {
    let riotAccount = p.riotAccount && typeof p.riotAccount === "object" ? { ...p.riotAccount } : null;
    if (riotAccount) {
      const puuid = typeof riotAccount.puuid === "string" ? riotAccount.puuid : null;
      const verifiedRecord = puuid ? verifiedRsoByPuuid?.get(puuid) : void 0;
      riotAccount = {
        ...riotAccount,
        puuid,
        ownershipVerified: Boolean(verifiedRecord),
        verificationMethod: verifiedRecord ? "RIOT_RSO" : puuid ? "PUBLIC_PUUID_LINK" : null,
        verifiedAt: verifiedRecord ? verifiedRecord.verifiedAt : null,
        claimedByUserId: verifiedRecord ? verifiedRecord.ownerUserId : null,
        status: verifiedRecord ? "CLAIMED" : puuid ? "LINKED" : riotAccount.status || "UNLINKED",
        matchLog: Array.isArray(riotAccount.matchLog) ? riotAccount.matchLog.slice(0, MATCH_LOG_CAP) : void 0,
        ignoredMatchIds: Array.isArray(riotAccount.ignoredMatchIds) ? riotAccount.ignoredMatchIds.filter((id) => typeof id === "string").slice(0, IGNORED_IDS_CAP) : void 0,
        masteries: Array.isArray(riotAccount.masteries) ? riotAccount.masteries.slice(0, 120) : void 0,
        masteryHighlights: Array.isArray(riotAccount.masteryHighlights) ? riotAccount.masteryHighlights : void 0
      };
    }
    return {
      ...p,
      id: typeof p.id === "string" && p.id ? p.id : createServerId("plr"),
      displayName: typeof p.displayName === "string" ? p.displayName : "",
      isStarter: p.isStarter !== false,
      flexPositions: Array.from(new Set((Array.isArray(p.flexPositions) ? p.flexPositions : []).filter((r) => roleOk(r) && r !== p.position))),
      riotAccount,
      claimedByMemberId: p.claimedByMemberId ?? null,
      notes: typeof p.notes === "string" ? p.notes : "",
      pool: (Array.isArray(p.pool) ? p.pool : []).filter((e) => e && typeof e.championId === "string" && e.championId).map((e) => ({
        ...e,
        id: typeof e.id === "string" && e.id ? e.id : createServerId("pool"),
        primaryRole: roleOk(e.primaryRole) ? e.primaryRole : p.position,
        plausibleRoles: (Array.isArray(e.plausibleRoles) ? e.plausibleRoles : []).filter(roleOk),
        tier: ["SIGNATURE", "COMFORT", "FLEX", "SITUATIONAL", "LEARNING"].includes(e.tier) ? e.tier : "SITUATIONAL"
      }))
    };
  });
  for (const position of VALID_ROLES) {
    if (!roster.some((p) => p.position === position)) {
      roster.push({
        id: createServerId(`plr_${position.toLowerCase()}`),
        displayName: "",
        position,
        isStarter: true,
        riotAccount: null,
        claimedByMemberId: null,
        pool: [],
        notes: ""
      });
    }
  }
  return {
    ...raw,
    sideType,
    name: typeof raw.name === "string" && raw.name.trim() ? raw.name : sideType === "OWN" ? "Mi Equipo" : "Equipo Rival",
    tag: typeof raw.tag === "string" ? raw.tag : "",
    region: RIOT_REGIONS.includes(raw.region) ? raw.region : "LA1",
    members: Array.isArray(raw.members) ? raw.members : [],
    invitations: Array.isArray(raw.invitations) ? raw.invitations : [],
    staff: Array.isArray(raw.staff) ? raw.staff : [],
    notes: typeof raw.notes === "string" ? raw.notes : "",
    roster
  };
}
function createBlankServerWorkspace() {
  const now = (/* @__PURE__ */ new Date()).toISOString();
  const teamId = createServerId("team_own");
  const ownerMemId = createServerId("mem");
  return {
    version: 1,
    activeOwnTeamId: teamId,
    activeRivalTeamId: null,
    activeSeriesId: null,
    activeGameNumber: 1,
    teams: [
      {
        id: teamId,
        name: "Equipo Principal",
        tag: "MAIN",
        sideType: "OWN",
        region: "LA1",
        ownerMemberId: ownerMemId,
        members: [
          {
            id: ownerMemId,
            displayName: "Propietario",
            role: "Owner",
            authProvider: "LOCAL_WORKSPACE",
            claimedPlayerId: null,
            joinedAt: now
          }
        ],
        invitations: [],
        roster: VALID_ROLES.map((position) => ({
          id: createServerId(`plr_${position.toLowerCase()}`),
          displayName: "",
          position,
          isStarter: true,
          riotAccount: null,
          claimedByMemberId: null,
          pool: [],
          notes: ""
        })),
        staff: [],
        notes: "",
        updatedAt: now
      }
    ],
    series: [],
    matches: [],
    calendar: []
  };
}
function normalizeServerWorkspace(raw, verifiedRsoByPuuid) {
  const fallback = createBlankServerWorkspace();
  if (!raw || typeof raw !== "object") return fallback;
  const parsed = raw;
  if (parsed.version !== 1 || !Array.isArray(parsed.teams)) return fallback;
  const cleanedTeams = parsed.teams.map((t) => normalizeServerTeamProfile(t, verifiedRsoByPuuid)).filter((t) => t !== null);
  const teams = cleanedTeams.length > 0 ? cleanedTeams : fallback.teams;
  return {
    version: 1,
    activeOwnTeamId: teams.some((t) => t.id === parsed.activeOwnTeamId) ? parsed.activeOwnTeamId : teams.find((t) => t.sideType === "OWN")?.id ?? null,
    activeRivalTeamId: teams.some((t) => t.id === parsed.activeRivalTeamId) ? parsed.activeRivalTeamId : teams.find((t) => t.sideType === "RIVAL")?.id ?? null,
    activeSeriesId: typeof parsed.activeSeriesId === "string" ? parsed.activeSeriesId : null,
    activeGameNumber: typeof parsed.activeGameNumber === "number" && parsed.activeGameNumber >= 1 ? parsed.activeGameNumber : 1,
    teams,
    series: Array.isArray(parsed.series) ? parsed.series : [],
    matches: Array.isArray(parsed.matches) ? parsed.matches.map((m) => normalizeServerMatchRecord(m)) : [],
    calendar: Array.isArray(parsed.calendar) ? parsed.calendar : []
  };
}
function mergePlayerPools(basePool, incomingPool) {
  const byChamp = /* @__PURE__ */ new Map();
  for (const e of basePool) {
    byChamp.set(e.championId.toLowerCase(), e);
  }
  for (const e of incomingPool) {
    const key = e.championId.toLowerCase();
    const existing = byChamp.get(key);
    if (!existing) {
      byChamp.set(key, e);
    } else {
      const existingTs = Date.parse(existing.updatedAt || "") || 0;
      const incomingTs = Date.parse(e.updatedAt || "") || 0;
      byChamp.set(key, incomingTs > existingTs ? e : existing);
    }
  }
  return Array.from(byChamp.values());
}
function mergePlayers(base, incoming) {
  const riotAccount = incoming.riotAccount && (!base.riotAccount || !base.riotAccount.puuid) ? incoming.riotAccount : base.riotAccount || incoming.riotAccount || null;
  return {
    ...base,
    displayName: base.displayName.trim() ? base.displayName : incoming.displayName,
    notes: base.notes?.trim() ? base.notes : incoming.notes,
    riotAccount,
    pool: mergePlayerPools(base.pool, incoming.pool)
  };
}
function isBlankDefaultOwnTeam(team) {
  const hasAnyPlayerData = team.roster.some(
    (p) => p.displayName.trim() !== "" || p.riotAccount !== null || p.pool.length > 0
  );
  return team.sideType === "OWN" && team.name === "Equipo Principal" && !hasAnyPlayerData && team.notes.trim() === "";
}
function mergeWorkspaces(cloud, local) {
  const cloudOnlyBlank = cloud.teams.length === 1 && isBlankDefaultOwnTeam(cloud.teams[0]);
  const localHasMeaningfulTeams = local.teams.some((t) => !isBlankDefaultOwnTeam(t));
  let teams;
  if (cloudOnlyBlank && localHasMeaningfulTeams && local.series.length + local.matches.length >= 0) {
    teams = [...local.teams];
  } else {
    const byId = new Map(cloud.teams.map((t) => [t.id, t]));
    for (const lt of local.teams) {
      if (isBlankDefaultOwnTeam(lt) && cloud.teams.length > 0) continue;
      const existing = byId.get(lt.id);
      if (!existing) {
        byId.set(lt.id, lt);
      } else {
        const mergedRoster = existing.roster.map((ep) => {
          const match = lt.roster.find((lp) => lp.id === ep.id || lp.position === ep.position);
          return match ? mergePlayers(ep, match) : ep;
        });
        byId.set(lt.id, {
          ...existing,
          roster: mergedRoster,
          notes: existing.notes?.trim() ? existing.notes : lt.notes,
          updatedAt: Date.parse(lt.updatedAt || "") > Date.parse(existing.updatedAt || "") ? lt.updatedAt : existing.updatedAt
        });
      }
    }
    teams = Array.from(byId.values());
  }
  const matchesByKey = /* @__PURE__ */ new Map();
  const seenRiotIds = /* @__PURE__ */ new Set();
  const seenSigs = /* @__PURE__ */ new Set();
  const addMatchIfNew = (m) => {
    if (matchesByKey.has(m.id)) return;
    if (m.riotMatchId && seenRiotIds.has(m.riotMatchId)) return;
    if (m.draftSignature && seenSigs.has(m.draftSignature)) return;
    matchesByKey.set(m.id, m);
    if (m.riotMatchId) seenRiotIds.add(m.riotMatchId);
    if (m.draftSignature) seenSigs.add(m.draftSignature);
  };
  for (const m of cloud.matches) addMatchIfNew(m);
  for (const m of local.matches) addMatchIfNew(m);
  const seriesMap = new Map(cloud.series.map((s) => [s.id, s]));
  for (const s of local.series) {
    if (!seriesMap.has(s.id)) seriesMap.set(s.id, s);
  }
  const calMap = new Map(cloud.calendar.map((c) => [c.id, c]));
  for (const c of local.calendar) {
    if (!calMap.has(c.id)) calMap.set(c.id, c);
  }
  return {
    version: 1,
    activeOwnTeamId: (cloud.activeOwnTeamId && teams.some((t) => t.id === cloud.activeOwnTeamId) ? cloud.activeOwnTeamId : null) || (local.activeOwnTeamId && teams.some((t) => t.id === local.activeOwnTeamId) ? local.activeOwnTeamId : null) || teams.find((t) => t.sideType === "OWN")?.id || null,
    activeRivalTeamId: (cloud.activeRivalTeamId && teams.some((t) => t.id === cloud.activeRivalTeamId) ? cloud.activeRivalTeamId : null) || (local.activeRivalTeamId && teams.some((t) => t.id === local.activeRivalTeamId) ? local.activeRivalTeamId : null) || null,
    activeSeriesId: cloud.activeSeriesId || local.activeSeriesId || null,
    activeGameNumber: cloud.activeGameNumber || local.activeGameNumber || 1,
    teams,
    series: Array.from(seriesMap.values()),
    matches: Array.from(matchesByKey.values()),
    calendar: Array.from(calMap.values())
  };
}
function mergeTacticalHistory(cloud, local) {
  const byId = /* @__PURE__ */ new Map();
  for (const item of [...cloud, ...local]) {
    if (!item || typeof item.id !== "string" || !item.id) continue;
    const prev = byId.get(item.id);
    if (!prev || Date.parse(item.timestamp || "") > Date.parse(prev.timestamp || "")) {
      byId.set(item.id, item);
    }
  }
  return Array.from(byId.values()).sort((a, b) => Date.parse(b.timestamp || "") - Date.parse(a.timestamp || "")).slice(0, 200);
}
function mergeSavedCompositions(cloud, local) {
  const byId = /* @__PURE__ */ new Map();
  for (const item of [...cloud, ...local]) {
    if (!item || typeof item.id !== "string" || !item.id) continue;
    if (!byId.has(item.id)) {
      byId.set(item.id, item);
    }
  }
  return Array.from(byId.values()).slice(0, 30);
}

// server/auth/service.ts
import { createHmac } from "node:crypto";
import { createRemoteJWKSet, jwtVerify } from "jose";
var USERNAME_REGEX = /^[a-zA-Z0-9_.-]{3,24}$/;
var EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
var VALID_ROLES2 = ["TOP", "JUNGLE", "MID", "ADC", "SUPPORT"];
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
  const filterRoles = (arr) => Array.isArray(arr) ? Array.from(new Set(arr.filter((r) => VALID_ROLES2.includes(r)))).slice(0, 5) : [];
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
      preferredRole: VALID_ROLES2.includes(userRow.preferred_role) ? userRow.preferred_role : null,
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
    } catch (err2) {
      console.error("Auth purge failed (non fatal):", err2 instanceof Error ? err2.message : err2);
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
      } else if (VALID_ROLES2.includes(patch.preferredRole)) {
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
async function resolveAuthenticatedSession(req, authService) {
  const service = authService ?? await getSharedAuthService();
  if (!service) return null;
  const cookies = parseCookies(req);
  const token = cookies[SESSION_COOKIE_NAME];
  return service.getSessionContext(token);
}

// server/teams/service.ts
import { randomBytes, randomUUID } from "node:crypto";

// server/workspace/service.ts
var WorkspaceError = class extends Error {
  constructor(status, code, message, details) {
    super(message);
    this.name = "WorkspaceError";
    this.status = status;
    this.code = code;
    this.details = details;
  }
};
function safeParseJson(raw, fallback) {
  if (!raw) return fallback;
  try {
    return JSON.parse(raw);
  } catch {
    return fallback;
  }
}
function workspaceHasMeaningfulContent(ws) {
  if (ws.matches.length > 0 || ws.series.length > 0 || ws.calendar.length > 0) return true;
  if (ws.teams.length > 1) return true;
  return ws.teams.some(
    (t) => t.name !== "Equipo Principal" || t.notes.trim().length > 0 || t.roster.some((p) => p.displayName.trim() !== "" || p.riotAccount !== null || p.pool.length > 0)
  );
}
function createWorkspaceService(db, nowFn = () => Date.now()) {
  async function loadUserVerifiedRsoMap(executor, userId) {
    const rows = await executor.query(
      `SELECT puuid, owner_user_id, verified_at
       FROM claimed_riot_accounts
       WHERE owner_user_id = $1 AND ownership_verified = 1 AND verification_method = 'RIOT_RSO'`,
      [userId]
    );
    return new Map(
      rows.map((r) => [r.puuid, { ownerUserId: r.owner_user_id, verifiedAt: r.verified_at }])
    );
  }
  async function ensureRow(executor, userId) {
    const existing = await executor.queryOne("SELECT * FROM user_workspaces WHERE user_id = $1", [userId]);
    if (existing) return existing;
    const blank = createBlankServerWorkspace();
    const nowIso = new Date(nowFn()).toISOString();
    const blankJson = JSON.stringify(blank);
    await executor.execute(
      `INSERT INTO user_workspaces
        (user_id, workspace_json, tactical_history_json, saved_compositions_json, autonomous_offline_mode, revision, updated_at)
       VALUES ($1, $2, '[]', '[]', 0, 1, $3)
       ON CONFLICT (user_id) DO NOTHING`,
      [userId, blankJson, nowIso]
    );
    return {
      workspace_json: blankJson,
      tactical_history_json: "[]",
      saved_compositions_json: "[]",
      autonomous_offline_mode: 0,
      revision: 1,
      updated_at: nowIso
    };
  }
  async function hydrateBundle(executor, userId) {
    const row = await ensureRow(executor, userId);
    const verifiedMap = await loadUserVerifiedRsoMap(executor, userId);
    const parsedWs = safeParseJson(row.workspace_json, null);
    const workspace = normalizeServerWorkspace(parsedWs, verifiedMap);
    const tacticalHistoryRaw = safeParseJson(row.tactical_history_json, []);
    const savedCompsRaw = safeParseJson(row.saved_compositions_json, []);
    const tacticalHistory = Array.isArray(tacticalHistoryRaw) ? tacticalHistoryRaw : [];
    const savedCompositions = Array.isArray(savedCompsRaw) ? savedCompsRaw : [];
    return {
      workspace,
      tacticalHistory,
      savedCompositions,
      autonomousOfflineMode: Boolean(row.autonomous_offline_mode),
      revision: Number(row.revision) || 1,
      updatedAt: row.updated_at,
      hasMeaningfulCloudData: workspaceHasMeaningfulContent(workspace) || tacticalHistory.length > 0 || savedCompositions.length > 0
    };
  }
  async function getUserWorkspaceBundle(userId) {
    return db.transaction((tx) => hydrateBundle(tx, userId));
  }
  async function saveWorkspace(userId, input) {
    if (!input.workspace || typeof input.workspace !== "object") {
      throw new WorkspaceError(400, "INVALID_WORKSPACE", "El workspace enviado es inv\xE1lido.");
    }
    return db.transaction(async (tx) => {
      const current = await hydrateBundle(tx, userId);
      if (typeof input.expectedRevision === "number" && Number.isInteger(input.expectedRevision) && input.expectedRevision !== current.revision) {
        throw new WorkspaceError(
          409,
          "WORKSPACE_REVISION_CONFLICT",
          "Tu workspace en la nube fue actualizado desde otra sesi\xF3n o dispositivo.",
          {
            currentRevision: current.revision,
            cloudBundle: current
          }
        );
      }
      const verifiedMap = await loadUserVerifiedRsoMap(tx, userId);
      const normalized = normalizeServerWorkspace(input.workspace, verifiedMap);
      const nextRevision = current.revision + 1;
      const nowIso = new Date(nowFn()).toISOString();
      await tx.execute(
        `UPDATE user_workspaces
         SET workspace_json = $1, revision = $2, updated_at = $3
         WHERE user_id = $4`,
        [JSON.stringify(normalized), nextRevision, nowIso, userId]
      );
      return {
        ...current,
        workspace: normalized,
        revision: nextRevision,
        updatedAt: nowIso,
        hasMeaningfulCloudData: workspaceHasMeaningfulContent(normalized) || current.tacticalHistory.length > 0 || current.savedCompositions.length > 0
      };
    });
  }
  function sanitizeAuxTacticalHistory(raw) {
    if (!Array.isArray(raw)) {
      throw new WorkspaceError(400, "INVALID_AUX_STATE", "El historial t\xE1ctico debe ser una lista v\xE1lida.");
    }
    return raw.filter((item) => Boolean(item && typeof item === "object")).slice(0, 200).map((item) => ({ ...item }));
  }
  function sanitizeAuxSavedCompositions(raw) {
    if (!Array.isArray(raw)) {
      throw new WorkspaceError(400, "INVALID_AUX_STATE", "Las composiciones guardadas deben ser una lista v\xE1lida.");
    }
    return raw.filter((item) => Boolean(item && typeof item === "object")).slice(0, 30).map((item) => ({
      ...item,
      id: typeof item.id === "string" && item.id.trim() ? item.id.trim().slice(0, 80) : `comp_${Date.now()}`,
      name: typeof item.name === "string" ? item.name.trim().slice(0, 120) : "Composici\xF3n"
    }));
  }
  async function updateUserAuxState(userId, patch) {
    if (patch.autonomousOfflineMode !== void 0 && typeof patch.autonomousOfflineMode !== "boolean") {
      throw new WorkspaceError(400, "INVALID_AUX_STATE", "El modo offline aut\xF3nomo debe ser booleano.");
    }
    return db.transaction(async (tx) => {
      const current = await hydrateBundle(tx, userId);
      if (typeof patch.expectedRevision === "number" && Number.isInteger(patch.expectedRevision) && patch.expectedRevision !== current.revision) {
        throw new WorkspaceError(
          409,
          "WORKSPACE_REVISION_CONFLICT",
          "Tu estado en la nube fue actualizado desde otra sesi\xF3n o dispositivo.",
          {
            currentRevision: current.revision,
            cloudBundle: current
          }
        );
      }
      const nextTactical = patch.tacticalHistory !== void 0 ? sanitizeAuxTacticalHistory(patch.tacticalHistory) : current.tacticalHistory;
      const nextComps = patch.savedCompositions !== void 0 ? sanitizeAuxSavedCompositions(patch.savedCompositions) : current.savedCompositions;
      const nextOffline = typeof patch.autonomousOfflineMode === "boolean" ? patch.autonomousOfflineMode : current.autonomousOfflineMode;
      const nextRevision = current.revision + 1;
      const nowIso = new Date(nowFn()).toISOString();
      await tx.execute(
        `UPDATE user_workspaces
         SET tactical_history_json = $1,
             saved_compositions_json = $2,
             autonomous_offline_mode = $3,
             revision = $4,
             updated_at = $5
         WHERE user_id = $6`,
        [
          JSON.stringify(nextTactical),
          JSON.stringify(nextComps),
          nextOffline ? 1 : 0,
          nextRevision,
          nowIso,
          userId
        ]
      );
      return {
        ...current,
        tacticalHistory: nextTactical,
        savedCompositions: nextComps,
        autonomousOfflineMode: nextOffline,
        revision: nextRevision,
        updatedAt: nowIso,
        hasMeaningfulCloudData: workspaceHasMeaningfulContent(current.workspace) || nextTactical.length > 0 || nextComps.length > 0
      };
    });
  }
  async function migrateLocalData(userId, input) {
    if (input.strategy !== "MERGE" && input.strategy !== "KEEP_CLOUD" && input.strategy !== "REPLACE_CLOUD") {
      throw new WorkspaceError(400, "INVALID_MIGRATION_STRATEGY", "Estrategia de migraci\xF3n inv\xE1lida.");
    }
    return db.transaction(async (tx) => {
      const cloud = await hydrateBundle(tx, userId);
      if (input.strategy === "KEEP_CLOUD") {
        return cloud;
      }
      const verifiedMap = await loadUserVerifiedRsoMap(tx, userId);
      const localWs = input.workspace ? normalizeServerWorkspace(input.workspace, verifiedMap) : cloud.workspace;
      const localTactical = Array.isArray(input.tacticalHistory) ? input.tacticalHistory : [];
      const localComps = Array.isArray(input.savedCompositions) ? input.savedCompositions : [];
      const localOffline = Boolean(input.autonomousOfflineMode);
      const finalWorkspace = input.strategy === "REPLACE_CLOUD" ? localWs : mergeWorkspaces(cloud.workspace, localWs);
      const finalTactical = input.strategy === "REPLACE_CLOUD" ? localTactical.slice(0, 200) : mergeTacticalHistory(cloud.tacticalHistory, localTactical);
      const finalComps = input.strategy === "REPLACE_CLOUD" ? localComps.slice(0, 30) : mergeSavedCompositions(cloud.savedCompositions, localComps);
      const finalOffline = input.strategy === "REPLACE_CLOUD" ? localOffline : cloud.autonomousOfflineMode || localOffline;
      const nextRevision = cloud.revision + 1;
      const nowIso = new Date(nowFn()).toISOString();
      await tx.execute(
        `UPDATE user_workspaces
         SET workspace_json = $1,
             tactical_history_json = $2,
             saved_compositions_json = $3,
             autonomous_offline_mode = $4,
             revision = $5,
             updated_at = $6
         WHERE user_id = $7`,
        [
          JSON.stringify(finalWorkspace),
          JSON.stringify(finalTactical),
          JSON.stringify(finalComps),
          finalOffline ? 1 : 0,
          nextRevision,
          nowIso,
          userId
        ]
      );
      return {
        workspace: finalWorkspace,
        tacticalHistory: finalTactical,
        savedCompositions: finalComps,
        autonomousOfflineMode: finalOffline,
        revision: nextRevision,
        updatedAt: nowIso,
        hasMeaningfulCloudData: workspaceHasMeaningfulContent(finalWorkspace) || finalTactical.length > 0 || finalComps.length > 0
      };
    });
  }
  async function checkRiotOwnershipStatus(userId, params) {
    const row = await db.queryOne(
      "SELECT puuid, owner_user_id, ownership_verified, verification_method FROM claimed_riot_accounts WHERE puuid = $1",
      [params.puuid]
    );
    if (row && row.ownership_verified === 1 && row.owner_user_id !== userId) {
      if (params.attemptClaim) {
        throw new WorkspaceError(
          409,
          "RIOT_ACCOUNT_ALREADY_CLAIMED",
          "Esta cuenta de Riot ya fue reclamada y verificada mediante RSO por otro usuario."
        );
      }
      return {
        puuid: params.puuid,
        ownershipVerified: false,
        claimedByCurrentUser: false,
        claimedByOtherUser: true,
        verificationMethod: "PUBLIC_PUUID_LINK"
      };
    }
    const isOwnerVerified = Boolean(
      row && row.owner_user_id === userId && row.ownership_verified === 1 && row.verification_method === "RIOT_RSO"
    );
    return {
      puuid: params.puuid,
      ownershipVerified: isOwnerVerified,
      claimedByCurrentUser: isOwnerVerified,
      claimedByOtherUser: false,
      verificationMethod: isOwnerVerified ? "RIOT_RSO" : "PUBLIC_PUUID_LINK"
    };
  }
  return {
    getUserWorkspaceBundle,
    saveWorkspace,
    updateUserAuxState,
    migrateLocalData,
    checkRiotOwnershipStatus
  };
}

// server/teams/service.ts
var TEAM_ROLES = ["Owner", "Coach", "Assistant Coach", "Analyst", "Manager", "Player", "View Only"];
var MANAGE_MEMBERS = ["Owner", "Coach", "Manager"];
var WRITE_DATA = ["Owner", "Coach", "Assistant Coach", "Analyst", "Manager"];
var MAX_TEAMS_PER_USER = 10;
var MAX_MEMBERS_PER_TEAM = 30;
var INVITE_TTL_MS = 7 * 24 * 60 * 60 * 1e3;
var MAX_DATA_BYTES = 15e5;
var canManageMembers = (r) => MANAGE_MEMBERS.includes(r);
var canWriteTeamData = (r) => WRITE_DATA.includes(r);
var err = (status, code, message, details) => new WorkspaceError(status, code, message, details);
function cleanText(v, max, fallback = "") {
  return typeof v === "string" ? v.replace(/[\u0000-\u001f\u007f]/g, " ").trim().slice(0, max) : fallback;
}
function assertRole(v) {
  if (typeof v !== "string" || !TEAM_ROLES.includes(v)) throw err(400, "INVALID_ROLE", "Rol inv\xE1lido.");
  return v;
}
function newCode() {
  const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  const b = randomBytes(10);
  let s = "";
  for (const x of b) s += alphabet[x % alphabet.length];
  return `DM-${s.slice(0, 5)}-${s.slice(5)}`;
}
function parseData(raw) {
  try {
    return JSON.parse(raw);
  } catch {
    return {};
  }
}
function summarizeDataChange(oldData, newData) {
  const o = oldData && typeof oldData === "object" ? oldData : {};
  const n = newData && typeof newData === "object" ? newData : {};
  const arr = (x) => Array.isArray(x) ? x : [];
  const out = {};
  for (const key of ["series", "matches", "calendar"]) {
    const a = new Map(arr(o[key]).map((x) => [x.id, JSON.stringify(x)]));
    const b = new Map(arr(n[key]).map((x) => [x.id, JSON.stringify(x)]));
    let add = 0, del = 0, chg = 0;
    for (const [id, v] of b) {
      if (!a.has(id)) add++;
      else if (a.get(id) !== v) chg++;
    }
    for (const id of a.keys()) if (!b.has(id)) del++;
    if (add) out[`${key}Added`] = add;
    if (del) out[`${key}Removed`] = del;
    if (chg) out[`${key}Changed`] = chg;
  }
  const ot = o.team ?? {};
  const nt = n.team ?? {};
  if (JSON.stringify(ot.roster ?? null) !== JSON.stringify(nt.roster ?? null)) out.roster = true;
  if (JSON.stringify(ot.notes ?? null) !== JSON.stringify(nt.notes ?? null)) out.notes = true;
  return out;
}
var RSVP_STATUSES = ["YES", "NO", "MAYBE"];
function createTeamsService(db, now = () => Date.now()) {
  async function userLite(id) {
    return db.queryOne("SELECT id, username, username_lower, display_name FROM users WHERE id = $1", [id]);
  }
  async function membership(teamId, userId) {
    return db.queryOne("SELECT * FROM shared_team_members WHERE team_id = $1 AND user_id = $2", [teamId, userId]);
  }
  async function requireMember(teamId, userId) {
    const m = await membership(teamId, userId);
    if (!m) throw err(404, "TEAM_NOT_FOUND", "Equipo no encontrado o no sos miembro.");
    return m;
  }
  async function requireTeam(teamId) {
    const t = await db.queryOne("SELECT * FROM shared_teams WHERE id = $1", [teamId]);
    if (!t) throw err(404, "TEAM_NOT_FOUND", "Equipo no encontrado o no sos miembro.");
    return t;
  }
  async function countMemberships(userId) {
    const r = await db.queryOne("SELECT COUNT(*) AS n FROM shared_team_members WHERE user_id = $1", [userId]);
    return Number(r?.n ?? 0);
  }
  async function addMember(teamId, userId, role) {
    const n = await db.queryOne("SELECT COUNT(*) AS n FROM shared_team_members WHERE team_id = $1", [teamId]);
    if (Number(n?.n ?? 0) >= MAX_MEMBERS_PER_TEAM) throw err(409, "TEAM_FULL", `El equipo ya tiene el m\xE1ximo de ${MAX_MEMBERS_PER_TEAM} miembros.`);
    if (await countMemberships(userId) >= MAX_TEAMS_PER_USER) throw err(409, "TOO_MANY_TEAMS", `Una cuenta puede estar en hasta ${MAX_TEAMS_PER_USER} equipos.`);
    await db.execute("INSERT INTO shared_team_members (team_id, user_id, role, joined_at) VALUES ($1, $2, $3, $4)", [teamId, userId, role, now()]);
  }
  async function logActivity(teamId, userId, kind, detail = "") {
    await db.execute(
      "INSERT INTO shared_team_activity (id, team_id, user_id, kind, detail, created_at) VALUES ($1,$2,$3,$4,$5,$6)",
      [`act_${randomUUID()}`, teamId, userId, kind, typeof detail === "string" ? detail : JSON.stringify(detail), now()]
    );
    await db.execute("DELETE FROM shared_team_activity WHERE team_id = $1 AND created_at < $2", [teamId, now() - 90 * 24 * 3600 * 1e3]);
  }
  function serializeData(data) {
    const json = JSON.stringify(data ?? {});
    if (Buffer.byteLength(json, "utf8") > MAX_DATA_BYTES) throw err(413, "TEAM_DATA_TOO_LARGE", "Los datos del equipo superan el tama\xF1o m\xE1ximo.");
    return json;
  }
  return {
    async listMine(userId) {
      const rows = await db.query(
        `SELECT t.*, m.role AS role, (SELECT COUNT(*) FROM shared_team_members x WHERE x.team_id = t.id) AS members
           FROM shared_teams t JOIN shared_team_members m ON m.team_id = t.id AND m.user_id = $1
          ORDER BY t.name`,
        [userId]
      );
      const inv = await db.query(
        `SELECT i.*, t.name AS team_name, COALESCE(NULLIF(u.display_name, ''), u.username) AS inviter
           FROM shared_team_invites i JOIN shared_teams t ON t.id = i.team_id LEFT JOIN users u ON u.id = i.invited_by
          WHERE i.target_user_id = $1 AND i.status = 'PENDING' AND i.expires_at > $2 ORDER BY i.created_at DESC`,
        [userId, now()]
      );
      return {
        teams: rows.map((t) => ({ id: t.id, name: t.name, tag: t.tag, region: t.region, role: t.role, members: Number(t.members), revision: Number(t.revision), isOwner: t.owner_user_id === userId })),
        invites: inv.map((i) => ({ id: i.id, teamId: i.team_id, teamName: i.team_name, role: i.role, invitedBy: i.inviter, createdAt: Number(i.created_at), expiresAt: Number(i.expires_at) }))
      };
    },
    async createTeam(userId, input) {
      const name = cleanText(input.name, 60);
      if (name.length < 2) throw err(400, "INVALID_TEAM_NAME", "El nombre del equipo debe tener al menos 2 caracteres.");
      if (await countMemberships(userId) >= MAX_TEAMS_PER_USER) throw err(409, "TOO_MANY_TEAMS", `Una cuenta puede estar en hasta ${MAX_TEAMS_PER_USER} equipos.`);
      const id = `st_${randomUUID()}`;
      const t = now();
      await db.transaction(async (tx) => {
        await tx.execute(
          `INSERT INTO shared_teams (id, name, tag, region, owner_user_id, data_json, revision, created_at, updated_at) VALUES ($1,$2,$3,$4,$5,$6,1,$7,$7)`,
          [id, name, cleanText(input.tag, 8), cleanText(input.region, 6, "LA2") || "LA2", userId, serializeData(input.data), t]
        );
        await tx.execute("INSERT INTO shared_team_members (team_id, user_id, role, joined_at) VALUES ($1,$2,$3,$4)", [id, userId, "Owner", t]);
      });
      await logActivity(id, userId, "TEAM_CREATED", { name });
      return { id };
    },
    async getTeam(userId, teamId) {
      const me = await requireMember(teamId, userId);
      const team = await requireTeam(teamId);
      const members = await db.query(
        `SELECT m.*, u.username, u.display_name FROM shared_team_members m LEFT JOIN users u ON u.id = m.user_id WHERE m.team_id = $1 ORDER BY m.joined_at`,
        [teamId]
      );
      const manage = canManageMembers(me.role);
      const invites = manage ? await db.query(
        `SELECT i.*, u.username FROM shared_team_invites i LEFT JOIN users u ON u.id = i.target_user_id
              WHERE i.team_id = $1 AND i.status = 'PENDING' AND i.expires_at > $2 ORDER BY i.created_at DESC`,
        [teamId, now()]
      ) : [];
      return {
        id: team.id,
        name: team.name,
        tag: team.tag,
        region: team.region,
        revision: Number(team.revision),
        myRole: me.role,
        permissions: { manageMembers: manage, writeData: canWriteTeamData(me.role), deleteTeam: team.owner_user_id === userId },
        members: members.map((m) => ({ userId: m.user_id, username: m.username ?? "?", displayName: m.display_name || m.username || "?", role: m.role, joinedAt: Number(m.joined_at), isOwner: m.user_id === team.owner_user_id, isMe: m.user_id === userId })),
        invites: invites.map((i) => ({ id: i.id, kind: i.target_user_id ? "USER" : "LINK", target: i.username ?? null, code: i.target_user_id ? null : i.code, role: i.role, createdAt: Number(i.created_at), expiresAt: Number(i.expires_at) }))
      };
    },
    async getData(userId, teamId) {
      await requireMember(teamId, userId);
      const t = await requireTeam(teamId);
      return { revision: Number(t.revision), name: t.name, tag: t.tag, region: t.region, data: parseData(t.data_json), updatedAt: Number(t.updated_at) };
    },
    async putData(userId, teamId, input) {
      const me = await requireMember(teamId, userId);
      if (!canWriteTeamData(me.role)) throw err(403, "TEAM_READ_ONLY", "Tu rol en este equipo es de solo lectura.");
      const json = serializeData(input.data);
      const cur = await requireTeam(teamId);
      if (typeof input.expectedRevision === "number" && input.expectedRevision !== Number(cur.revision)) {
        throw err(409, "TEAM_REVISION_CONFLICT", "El equipo fue modificado por otro miembro.", { currentRevision: Number(cur.revision) });
      }
      const next = Number(cur.revision) + 1;
      const change = summarizeDataChange(parseData(cur.data_json), input.data);
      const res = await db.execute(
        `UPDATE shared_teams SET data_json = $1, revision = $2, updated_at = $3, name = $4, tag = $5 WHERE id = $6 AND revision = $7`,
        [json, next, now(), cleanText(input.name, 60) || cur.name, input.tag === void 0 ? cur.tag : cleanText(input.tag, 8), teamId, Number(cur.revision)]
      );
      if (res.rowCount === 0) throw err(409, "TEAM_REVISION_CONFLICT", "El equipo fue modificado por otro miembro.");
      if (Object.keys(change).length) await logActivity(teamId, userId, "DATA_UPDATED", change);
      return { revision: next };
    },
    async createInvite(userId, teamId, input) {
      const me = await requireMember(teamId, userId);
      if (!canManageMembers(me.role)) throw err(403, "FORBIDDEN", "No ten\xE9s permiso para invitar en este equipo.");
      const role = assertRole(input.role);
      if (role === "Owner") throw err(400, "INVALID_ROLE", "No se puede invitar como Owner; el due\xF1o puede transferir el equipo despu\xE9s.");
      if (canManageMembers(role) && me.role !== "Owner") throw err(403, "FORBIDDEN", "Solo el Owner puede invitar con un rol que gestiona miembros.");
      const id = `inv_${randomUUID()}`;
      const t = now();
      if (input.link) {
        const code = newCode();
        await db.execute(
          `INSERT INTO shared_team_invites (id, team_id, invited_by, target_user_id, code, role, status, created_at, expires_at) VALUES ($1,$2,$3,NULL,$4,$5,'PENDING',$6,$7)`,
          [id, teamId, userId, code, role, t, t + INVITE_TTL_MS]
        );
        return { id, kind: "LINK", code, role };
      }
      const uname = cleanText(input.username, 40).replace(/^@/, "").toLowerCase();
      if (!uname) throw err(400, "INVALID_USERNAME", "Indic\xE1 el nombre de usuario de Draftmaster a invitar.");
      const target = await db.queryOne("SELECT id, username, username_lower, display_name FROM users WHERE username_lower = $1", [uname]);
      if (!target) throw err(404, "USER_NOT_FOUND", "No existe ning\xFAn usuario de Draftmaster con ese nombre.");
      if (await membership(teamId, target.id)) throw err(409, "ALREADY_MEMBER", "Esa persona ya es miembro del equipo.");
      const dup = await db.queryOne(`SELECT id FROM shared_team_invites WHERE team_id = $1 AND target_user_id = $2 AND status = 'PENDING' AND expires_at > $3`, [teamId, target.id, t]);
      if (dup) throw err(409, "INVITE_EXISTS", "Ya hay una invitaci\xF3n pendiente para esa persona.");
      await db.execute(
        `INSERT INTO shared_team_invites (id, team_id, invited_by, target_user_id, code, role, status, created_at, expires_at) VALUES ($1,$2,$3,$4,NULL,$5,'PENDING',$6,$7)`,
        [id, teamId, userId, target.id, role, t, t + INVITE_TTL_MS]
      );
      return { id, kind: "USER", target: target.username, role };
    },
    async respondInvite(userId, inviteId, accept) {
      const inv = await db.queryOne(`SELECT * FROM shared_team_invites WHERE id = $1`, [inviteId]);
      if (!inv || inv.target_user_id !== userId || inv.status !== "PENDING") throw err(404, "INVITE_NOT_FOUND", "Invitaci\xF3n no encontrada o ya respondida.");
      if (Number(inv.expires_at) <= now()) throw err(410, "INVITE_EXPIRED", "La invitaci\xF3n venci\xF3.");
      if (!accept) {
        await db.execute(`UPDATE shared_team_invites SET status = 'DECLINED' WHERE id = $1`, [inviteId]);
        return { accepted: false };
      }
      await requireTeam(inv.team_id);
      if (!await membership(inv.team_id, userId)) await addMember(inv.team_id, userId, assertRole(inv.role));
      await db.execute(`UPDATE shared_team_invites SET status = 'ACCEPTED' WHERE id = $1`, [inviteId]);
      await logActivity(inv.team_id, userId, "MEMBER_JOINED", { role: inv.role });
      return { accepted: true, teamId: inv.team_id };
    },
    async joinByCode(userId, codeRaw) {
      const code = cleanText(codeRaw, 30).toUpperCase();
      const inv = code ? await db.queryOne(`SELECT * FROM shared_team_invites WHERE code = $1 AND target_user_id IS NULL AND status = 'PENDING'`, [code]) : null;
      if (!inv) throw err(404, "INVITE_NOT_FOUND", "C\xF3digo inv\xE1lido o ya usado.");
      if (Number(inv.expires_at) <= now()) throw err(410, "INVITE_EXPIRED", "El c\xF3digo venci\xF3.");
      if (await membership(inv.team_id, userId)) throw err(409, "ALREADY_MEMBER", "Ya sos miembro de ese equipo.");
      await addMember(inv.team_id, userId, assertRole(inv.role));
      await db.execute(`UPDATE shared_team_invites SET status = 'ACCEPTED' WHERE id = $1`, [inv.id]);
      await logActivity(inv.team_id, userId, "MEMBER_JOINED", { role: inv.role, viaCode: true });
      return { teamId: inv.team_id };
    },
    async revokeInvite(userId, teamId, inviteId) {
      const me = await requireMember(teamId, userId);
      if (!canManageMembers(me.role)) throw err(403, "FORBIDDEN", "No ten\xE9s permiso para gestionar invitaciones.");
      await db.execute(`UPDATE shared_team_invites SET status = 'REVOKED' WHERE id = $1 AND team_id = $2 AND status = 'PENDING'`, [inviteId, teamId]);
      return { ok: true };
    },
    async setMemberRole(userId, teamId, targetUserId, roleRaw) {
      const me = await requireMember(teamId, userId);
      const team = await requireTeam(teamId);
      if (!canManageMembers(me.role)) throw err(403, "FORBIDDEN", "No ten\xE9s permiso para cambiar roles.");
      const role = assertRole(roleRaw);
      const target = await requireMember(teamId, targetUserId);
      if (targetUserId === team.owner_user_id && role !== "Owner") throw err(400, "OWNER_ROLE_LOCKED", "Transfer\xED la propiedad a otro miembro antes de cambiar el rol del Owner.");
      if (role === "Owner") {
        if (userId !== team.owner_user_id) throw err(403, "FORBIDDEN", "Solo el Owner puede transferir el equipo.");
        if (targetUserId === userId) return { ok: true };
        await db.transaction(async (tx) => {
          await tx.execute("UPDATE shared_teams SET owner_user_id = $1 WHERE id = $2", [targetUserId, teamId]);
          await tx.execute("UPDATE shared_team_members SET role = $1 WHERE team_id = $2 AND user_id = $3", ["Owner", teamId, targetUserId]);
          await tx.execute("UPDATE shared_team_members SET role = $1 WHERE team_id = $2 AND user_id = $3", ["Coach", teamId, userId]);
        });
        return { ok: true };
      }
      if (me.role !== "Owner" && (canManageMembers(role) || canManageMembers(target.role))) throw err(403, "FORBIDDEN", "Solo el Owner puede asignar o quitar roles que gestionan miembros.");
      await db.execute("UPDATE shared_team_members SET role = $1 WHERE team_id = $2 AND user_id = $3", [role, teamId, targetUserId]);
      await logActivity(teamId, userId, "ROLE_CHANGED", { target: (await userLite(targetUserId))?.username ?? "?", from: target.role, to: role });
      return { ok: true };
    },
    async removeMember(userId, teamId, targetUserId) {
      const me = await requireMember(teamId, userId);
      const team = await requireTeam(teamId);
      if (targetUserId === team.owner_user_id) throw err(400, "OWNER_CANNOT_LEAVE", "El Owner no puede salir: transfer\xED el equipo a otro miembro o elimin\xE1 el equipo.");
      const target = await requireMember(teamId, targetUserId);
      if (targetUserId !== userId) {
        if (!canManageMembers(me.role)) throw err(403, "FORBIDDEN", "No ten\xE9s permiso para quitar miembros.");
        if (me.role !== "Owner" && canManageMembers(target.role)) throw err(403, "FORBIDDEN", "Solo el Owner puede quitar a un miembro que gestiona el equipo.");
      }
      await db.execute("DELETE FROM shared_team_members WHERE team_id = $1 AND user_id = $2", [teamId, targetUserId]);
      await logActivity(teamId, userId, targetUserId === userId ? "MEMBER_LEFT" : "MEMBER_REMOVED", { target: (await userLite(targetUserId))?.username ?? "?" });
      return { ok: true };
    },
    /** Un Player edita solo el pool de la ficha que tiene reclamada (el resto del equipo es de solo lectura para su rol). */
    async putMyPool(userId, teamId, input) {
      const me = await requireMember(teamId, userId);
      const team = await requireTeam(teamId);
      const playerId = cleanText(input.playerId, 80);
      if (!playerId || !Array.isArray(input.pool)) throw err(400, "INVALID_POOL", "Datos de pool inv\xE1lidos.");
      const data = parseData(team.data_json);
      if (data.team?.memberClaims?.[userId] !== playerId) throw err(403, "NOT_YOUR_PLAYER", "Solo pod\xE9s editar el pool de la ficha que ten\xE9s reclamada.");
      const slot = data.team.roster?.find((p) => p.id === playerId);
      if (!slot) throw err(404, "PLAYER_NOT_FOUND", "Esa ficha ya no existe en el roster.");
      void me;
      slot.pool = input.pool;
      const next = Number(team.revision) + 1;
      const res = await db.execute(
        "UPDATE shared_teams SET data_json = $1, revision = $2, updated_at = $3 WHERE id = $4 AND revision = $5",
        [serializeData(data), next, now(), teamId, Number(team.revision)]
      );
      if (res.rowCount === 0) throw err(409, "TEAM_REVISION_CONFLICT", "El equipo fue modificado por otro miembro: reintent\xE1.");
      await logActivity(teamId, userId, "POOL_UPDATED", { player: playerId });
      return { revision: next };
    },
    async listActivity(userId, teamId, limit = 30) {
      await requireMember(teamId, userId);
      const rows = await db.query(
        `SELECT a.id, a.kind, a.detail, a.created_at, u.username, u.display_name FROM shared_team_activity a LEFT JOIN users u ON u.id = a.user_id
          WHERE a.team_id = $1 ORDER BY a.created_at DESC LIMIT $2`,
        [teamId, Math.max(1, Math.min(100, limit))]
      );
      return { items: rows.map((r) => ({ id: r.id, kind: r.kind, by: r.display_name || r.username || "?", at: Number(r.created_at), detail: parseData(r.detail || "{}") })) };
    },
    async addComment(userId, teamId, input) {
      await requireMember(teamId, userId);
      const body = cleanText(input.body, 1e3);
      if (!body) throw err(400, "EMPTY_COMMENT", "El comentario est\xE1 vac\xEDo.");
      const scope = cleanText(input.scope, 80, "TEAM") || "TEAM";
      const id = `cmt_${randomUUID()}`;
      await db.execute("INSERT INTO shared_team_comments (id, team_id, scope, user_id, body, created_at) VALUES ($1,$2,$3,$4,$5,$6)", [id, teamId, scope, userId, body, now()]);
      return { id };
    },
    async listComments(userId, teamId, scope) {
      const me = await requireMember(teamId, userId);
      const rows = await db.query(
        `SELECT c.*, u.username, u.display_name FROM shared_team_comments c LEFT JOIN users u ON u.id = c.user_id
          WHERE c.team_id = $1 ${scope ? "AND c.scope = $2" : ""} ORDER BY c.created_at DESC LIMIT 100`,
        scope ? [teamId, scope] : [teamId]
      );
      return { items: rows.map((r) => ({ id: r.id, scope: r.scope, by: r.display_name || r.username || "?", mine: r.user_id === userId, canDelete: r.user_id === userId || canManageMembers(me.role), at: Number(r.created_at), body: r.body })) };
    },
    async deleteComment(userId, teamId, commentId) {
      const me = await requireMember(teamId, userId);
      const c = await db.queryOne("SELECT user_id FROM shared_team_comments WHERE id = $1 AND team_id = $2", [commentId, teamId]);
      if (!c) throw err(404, "COMMENT_NOT_FOUND", "Comentario no encontrado.");
      if (c.user_id !== userId && !canManageMembers(me.role)) throw err(403, "FORBIDDEN", "No pod\xE9s borrar este comentario.");
      await db.execute("DELETE FROM shared_team_comments WHERE id = $1", [commentId]);
      return { ok: true };
    },
    async setRsvp(userId, teamId, input) {
      await requireMember(teamId, userId);
      const eventId = cleanText(input.eventId, 80);
      if (!eventId) throw err(400, "INVALID_EVENT", "Evento inv\xE1lido.");
      if (input.status === null || input.status === "NONE") {
        await db.execute("DELETE FROM shared_team_rsvps WHERE team_id = $1 AND event_id = $2 AND user_id = $3", [teamId, eventId, userId]);
        return { ok: true };
      }
      if (!RSVP_STATUSES.includes(input.status)) throw err(400, "INVALID_STATUS", "Estado inv\xE1lido.");
      await db.execute("DELETE FROM shared_team_rsvps WHERE team_id = $1 AND event_id = $2 AND user_id = $3", [teamId, eventId, userId]);
      await db.execute("INSERT INTO shared_team_rsvps (team_id, event_id, user_id, status, updated_at) VALUES ($1,$2,$3,$4,$5)", [teamId, eventId, userId, input.status, now()]);
      return { ok: true };
    },
    async listRsvps(userId, teamId) {
      await requireMember(teamId, userId);
      const rows = await db.query(
        `SELECT r.event_id, r.user_id, r.status, u.username, u.display_name FROM shared_team_rsvps r LEFT JOIN users u ON u.id = r.user_id WHERE r.team_id = $1`,
        [teamId]
      );
      return { items: rows.map((r) => ({ eventId: r.event_id, status: r.status, by: r.display_name || r.username || "?", mine: r.user_id === userId })) };
    },
    async deleteTeam(userId, teamId) {
      const team = await requireTeam(teamId);
      await requireMember(teamId, userId);
      if (team.owner_user_id !== userId) throw err(403, "FORBIDDEN", "Solo el Owner puede eliminar el equipo.");
      await db.transaction(async (tx) => {
        await tx.execute("DELETE FROM shared_team_invites WHERE team_id = $1", [teamId]);
        await tx.execute("DELETE FROM shared_team_activity WHERE team_id = $1", [teamId]);
        await tx.execute("DELETE FROM shared_team_comments WHERE team_id = $1", [teamId]);
        await tx.execute("DELETE FROM shared_team_rsvps WHERE team_id = $1", [teamId]);
        await tx.execute("DELETE FROM shared_team_members WHERE team_id = $1", [teamId]);
        await tx.execute("DELETE FROM shared_teams WHERE id = $1", [teamId]);
      });
      return { ok: true };
    }
  };
}

// server/workspace/http.ts
var MAX_WORKSPACE_BODY_BYTES = 2 * 1024 * 1024;
var cachedDb = null;
var cachedWorkspaceService = null;
async function getSharedWorkspaceService() {
  const db = await getSharedDatabase();
  if (!db) return null;
  if (cachedWorkspaceService && cachedDb === db) return cachedWorkspaceService;
  cachedDb = db;
  cachedWorkspaceService = createWorkspaceService(db);
  return cachedWorkspaceService;
}
var cachedTeams = null;
async function getSharedTeamsService() {
  const db = await getSharedDatabase();
  if (!db) return null;
  if (cachedTeams && cachedTeams.db === db) return cachedTeams.svc;
  cachedTeams = { db, svc: createTeamsService(db) };
  return cachedTeams.svc;
}
function sendWorkspaceError(res, err2) {
  if (err2 instanceof WorkspaceError) {
    sendJson(res, err2.status, {
      code: err2.code,
      error: err2.message,
      ...err2.details || {}
    });
    return;
  }
  if (err2 instanceof RiotApiError && (err2.status === 400 || err2.status === 413)) {
    sendJson(res, err2.status, { code: err2.code, error: err2.message });
    return;
  }
  const anyErr = err2;
  if (anyErr && typeof anyErr.status === "number" && typeof anyErr.code === "string" && anyErr.status >= 400 && anyErr.status < 500) {
    sendJson(res, anyErr.status, { code: anyErr.code, error: anyErr.message || "Error de workspace." });
    return;
  }
  console.error("Unexpected workspace route error:", redactSensitiveText(err2 instanceof Error ? err2.message : "unknown"));
  sendJson(res, 500, {
    code: "WORKSPACE_INTERNAL_ERROR",
    error: "Error interno al guardar o leer tus datos en el servidor."
  });
}
function resolveWorkspaceRoute(req) {
  const url = new URL(req.originalUrl || req.url || "/", "http://localhost");
  const queryPathRaw = req.query?.__wsPath;
  let subPath = "";
  if (typeof queryPathRaw === "string" && queryPathRaw.trim()) {
    subPath = queryPathRaw.trim();
  } else if (Array.isArray(queryPathRaw) && queryPathRaw.length > 0) {
    subPath = queryPathRaw.join("/");
  } else if (url.pathname.startsWith("/api/user")) {
    subPath = `user/${url.pathname.replace(/^\/api\/user\/?/, "")}`.replace(/\/+$/, "");
  } else {
    subPath = url.pathname.replace(/^\/api\/workspace\/?/, "").replace(/\/+$/, "");
  }
  return subPath;
}
async function dispatchWorkspaceRequest(req, res, deps) {
  if (handleApiCors(req, res)) return;
  const method = (req.method || "GET").toUpperCase();
  try {
    const workspaceService = deps?.workspaceService !== void 0 ? deps.workspaceService : await getSharedWorkspaceService();
    if (!workspaceService) {
      sendJson(res, 503, {
        code: "DATABASE_NOT_CONFIGURED",
        error: "El almacenamiento persistente no est\xE1 configurado en este servidor."
      });
      return;
    }
    const sessionCtx = await resolveAuthenticatedSession(req, deps?.authService);
    if (!sessionCtx) {
      sendJson(res, 401, {
        code: "AUTH_REQUIRED",
        error: "Inici\xE1 sesi\xF3n para acceder a tu espacio persistente en Draftmaster."
      });
      return;
    }
    if (method !== "GET" && method !== "HEAD") {
      const csrf = verifyCsrfAndOrigin(req, sessionCtx.csrfSecret);
      if (!csrf.ok) {
        sendJson(res, 403, { code: csrf.code, error: csrf.error });
        return;
      }
    }
    const routeKey = resolveWorkspaceRoute(req);
    if (routeKey === "") {
      if (method === "GET") {
        const bundle = await workspaceService.getUserWorkspaceBundle(sessionCtx.user.id);
        sendJson(res, 200, bundle);
        return;
      }
      if (method === "PUT" || method === "POST") {
        const body = await readJsonBody(req, MAX_WORKSPACE_BODY_BYTES);
        const bundle = await workspaceService.saveWorkspace(sessionCtx.user.id, {
          workspace: body.workspace ?? body,
          expectedRevision: typeof body.expectedRevision === "number" ? body.expectedRevision : void 0
        });
        sendJson(res, 200, bundle);
        return;
      }
      res.setHeader("Allow", "GET, PUT");
      sendJson(res, 405, { code: "METHOD_NOT_ALLOWED", error: "Us\xE1 GET o PUT." });
      return;
    }
    if (routeKey === "migrate") {
      if (method !== "POST") {
        res.setHeader("Allow", "POST");
        sendJson(res, 405, { code: "METHOD_NOT_ALLOWED", error: "Us\xE1 POST." });
        return;
      }
      const body = await readJsonBody(req, MAX_WORKSPACE_BODY_BYTES);
      const bundle = await workspaceService.migrateLocalData(sessionCtx.user.id, {
        strategy: body.strategy || "MERGE",
        workspace: body.workspace,
        tacticalHistory: body.tacticalHistory,
        savedCompositions: body.savedCompositions,
        autonomousOfflineMode: body.autonomousOfflineMode
      });
      sendJson(res, 200, bundle);
      return;
    }
    if (routeKey === "riot/ownership-check") {
      if (method !== "POST") {
        res.setHeader("Allow", "POST");
        sendJson(res, 405, { code: "METHOD_NOT_ALLOWED", error: "Us\xE1 POST." });
        return;
      }
      const body = await readJsonBody(req, 64 * 1024);
      const puuid = validatePuuidInput(body.puuid);
      const region = RIOT_REGIONS.includes(body.region) ? body.region : "LA1";
      const status = await workspaceService.checkRiotOwnershipStatus(sessionCtx.user.id, {
        puuid,
        region,
        attemptClaim: Boolean(body.attemptClaim)
      });
      sendJson(res, 200, status);
      return;
    }
    if (routeKey === "user/state") {
      if (method === "GET") {
        const bundle = await workspaceService.getUserWorkspaceBundle(sessionCtx.user.id);
        sendJson(res, 200, bundle);
        return;
      }
      if (method === "PUT" || method === "PATCH" || method === "POST") {
        const body = await readJsonBody(req, MAX_WORKSPACE_BODY_BYTES);
        const bundle = await workspaceService.updateUserAuxState(sessionCtx.user.id, {
          tacticalHistory: body.tacticalHistory,
          savedCompositions: body.savedCompositions,
          autonomousOfflineMode: body.autonomousOfflineMode,
          expectedRevision: typeof body.expectedRevision === "number" ? body.expectedRevision : void 0
        });
        sendJson(res, 200, bundle);
        return;
      }
      res.setHeader("Allow", "GET, PUT");
      sendJson(res, 405, { code: "METHOD_NOT_ALLOWED", error: "Us\xE1 GET o PUT." });
      return;
    }
    if (routeKey === "teams" || routeKey.startsWith("teams/")) {
      const teams = deps?.teamsService !== void 0 ? deps.teamsService : await getSharedTeamsService();
      if (!teams) {
        sendJson(res, 503, { code: "DATABASE_NOT_CONFIGURED", error: "El almacenamiento persistente no est\xE1 configurado en este servidor." });
        return;
      }
      const uid = sessionCtx.user.id;
      const seg = routeKey.split("/").slice(1).map((x) => decodeURIComponent(x));
      const body = method === "GET" || method === "DELETE" ? {} : await readJsonBody(req, MAX_WORKSPACE_BODY_BYTES);
      const notAllowed = () => {
        sendJson(res, 405, { code: "METHOD_NOT_ALLOWED", error: "M\xE9todo no permitido." });
      };
      if (seg.length === 0) {
        if (method === "GET") {
          sendJson(res, 200, await teams.listMine(uid));
          return;
        }
        if (method === "POST") {
          sendJson(res, 201, await teams.createTeam(uid, body));
          return;
        }
        notAllowed();
        return;
      }
      if (seg[0] === "join" && seg.length === 1) {
        if (method !== "POST") {
          notAllowed();
          return;
        }
        sendJson(res, 200, await teams.joinByCode(uid, body.code));
        return;
      }
      if (seg[0] === "invites" && seg.length === 3) {
        if (method !== "POST" || seg[2] !== "accept" && seg[2] !== "decline") {
          notAllowed();
          return;
        }
        sendJson(res, 200, await teams.respondInvite(uid, seg[1], seg[2] === "accept"));
        return;
      }
      const teamId = seg[0];
      if (seg.length === 1) {
        if (method === "GET") {
          sendJson(res, 200, await teams.getTeam(uid, teamId));
          return;
        }
        if (method === "DELETE") {
          sendJson(res, 200, await teams.deleteTeam(uid, teamId));
          return;
        }
        notAllowed();
        return;
      }
      if (seg[1] === "data" && seg.length === 2) {
        if (method === "GET") {
          sendJson(res, 200, await teams.getData(uid, teamId));
          return;
        }
        if (method === "PUT") {
          sendJson(res, 200, await teams.putData(uid, teamId, body));
          return;
        }
        notAllowed();
        return;
      }
      if (seg[1] === "my-pool" && seg.length === 2) {
        if (method !== "PUT") {
          notAllowed();
          return;
        }
        sendJson(res, 200, await teams.putMyPool(uid, teamId, body));
        return;
      }
      if (seg[1] === "activity" && seg.length === 2) {
        if (method !== "GET") {
          notAllowed();
          return;
        }
        sendJson(res, 200, await teams.listActivity(uid, teamId));
        return;
      }
      if (seg[1] === "comments") {
        if (seg.length === 2 && method === "GET") {
          sendJson(res, 200, await teams.listComments(uid, teamId));
          return;
        }
        if (seg.length === 2 && method === "POST") {
          sendJson(res, 201, await teams.addComment(uid, teamId, body));
          return;
        }
        if (seg.length === 3 && method === "DELETE") {
          sendJson(res, 200, await teams.deleteComment(uid, teamId, seg[2]));
          return;
        }
        notAllowed();
        return;
      }
      if (seg[1] === "rsvps" && seg.length === 2) {
        if (method === "GET") {
          sendJson(res, 200, await teams.listRsvps(uid, teamId));
          return;
        }
        if (method === "PUT") {
          sendJson(res, 200, await teams.setRsvp(uid, teamId, body));
          return;
        }
        notAllowed();
        return;
      }
      if (seg[1] === "invites") {
        if (seg.length === 2 && method === "POST") {
          sendJson(res, 201, await teams.createInvite(uid, teamId, body));
          return;
        }
        if (seg.length === 3 && method === "DELETE") {
          sendJson(res, 200, await teams.revokeInvite(uid, teamId, seg[2]));
          return;
        }
        notAllowed();
        return;
      }
      if (seg[1] === "members" && seg.length === 3) {
        if (method === "PATCH" || method === "PUT") {
          sendJson(res, 200, await teams.setMemberRole(uid, teamId, seg[2] === "me" ? uid : seg[2], body.role));
          return;
        }
        if (method === "DELETE") {
          sendJson(res, 200, await teams.removeMember(uid, teamId, seg[2] === "me" ? uid : seg[2]));
          return;
        }
        notAllowed();
        return;
      }
    }
    sendJson(res, 404, { code: "WORKSPACE_ROUTE_NOT_FOUND", error: "Ruta de workspace no encontrada." });
  } catch (err2) {
    sendWorkspaceError(res, err2);
  }
}

// server/functions/workspace.ts
async function handler(req, res) {
  await dispatchWorkspaceRequest(req, res);
}
export {
  handler as default
};
