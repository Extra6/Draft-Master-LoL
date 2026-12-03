/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * Observabilidad estructurada, endpoint de salud `/api/health` y recolector
 * seguro de errores del cliente `POST /api/client-errors`.
 */

import type { ServerResponse } from 'node:http';
import {
  getDatabaseConfigurationState,
  getSharedDatabase,
  type DatabaseMode,
  type SqlDatabase,
} from './db/client';
import { applySecurityHeaders, handleApiCors, redactSensitiveText } from './httpSecurity';
import {
  getClientIp,
  type HttpLikeRequest,
  readJsonBody,
  sendJson,
} from './riotHttp';
import { RiotApiError } from './riotService';

class ClientErrorValidationError extends Error {
  readonly status: number;
  readonly code: string;

  constructor(status: number, code: string, message: string) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

export type LogLevel = 'info' | 'warn' | 'error';

export interface StructuredLogInput {
  level: LogLevel;
  event: string;
  route?: string;
  method?: string;
  status?: number;
  durationMs?: number;
  code?: string;
  message?: string;
  meta?: Record<string, string | number | boolean | null | undefined>;
}

export interface StructuredLogRecord {
  ts: string;
  level: LogLevel;
  event: string;
  route?: string;
  method?: string;
  status?: number;
  durationMs?: number;
  code?: string;
  message?: string;
  meta?: Record<string, string | number | boolean>;
}

type LogSink = (record: StructuredLogRecord) => void;

let testLogSink: LogSink | null = null;

export function setStructuredLogSinkForTests(sink: LogSink | null): void {
  testLogSink = sink;
}

function sanitizeLogString(raw: unknown, maxLen: number): string | undefined {
  if (typeof raw !== 'string') return undefined;
  const cleaned = redactSensitiveText(raw.replace(/[\r\n\t]+/g, ' ').trim()).slice(0, maxLen);
  return cleaned || undefined;
}

export function buildStructuredLogRecord(input: StructuredLogInput): StructuredLogRecord {
  const record: StructuredLogRecord = {
    ts: new Date().toISOString(),
    level: input.level,
    event: sanitizeLogString(input.event, 64) || 'app_event',
  };

  const route = sanitizeLogString(input.route, 120);
  if (route) record.route = route;

  const method = sanitizeLogString(input.method, 16);
  if (method) record.method = method.toUpperCase();

  if (typeof input.status === 'number' && Number.isFinite(input.status)) {
    record.status = Math.trunc(input.status);
  }
  if (typeof input.durationMs === 'number' && Number.isFinite(input.durationMs)) {
    record.durationMs = Math.max(0, Math.round(input.durationMs));
  }

  const code = sanitizeLogString(input.code, 64);
  if (code) record.code = code;

  const message = sanitizeLogString(input.message, 320);
  if (message) record.message = message;

  if (input.meta) {
    const cleanMeta: Record<string, string | number | boolean> = {};
    for (const [k, v] of Object.entries(input.meta)) {
      if (v === undefined || v === null) continue;
      const safeKey = k.replace(/[^a-zA-Z0-9_.-]/g, '').slice(0, 40);
      if (!safeKey) continue;
      if (typeof v === 'string') {
        const s = sanitizeLogString(v, 160);
        if (s !== undefined) cleanMeta[safeKey] = s;
      } else if (typeof v === 'number' && Number.isFinite(v)) {
        cleanMeta[safeKey] = v;
      } else if (typeof v === 'boolean') {
        cleanMeta[safeKey] = v;
      }
    }
    if (Object.keys(cleanMeta).length > 0) {
      record.meta = cleanMeta;
    }
  }

  return record;
}

export function logStructured(input: StructuredLogInput): StructuredLogRecord {
  const record = buildStructuredLogRecord(input);
  if (testLogSink) {
    testLogSink(record);
  }
  if (process.env.DM_SILENT_LOGS === '1') {
    return record;
  }
  const line = JSON.stringify(record);
  if (record.level === 'error') {
    console.error(line);
  } else if (record.level === 'warn') {
    console.warn(line);
  } else {
    console.log(line);
  }
  return record;
}

export interface HealthPayload {
  ok: boolean;
  status: 'healthy' | 'degraded';
  version: string;
  uptimeSec: number;
  timestamp: string;
  database: {
    configured: boolean;
    mode: DatabaseMode | 'UNCONFIGURED';
    status: 'ok' | 'unconfigured' | 'error';
    latencyMs?: number;
  };
}

export async function getHealthPayload(options: {
  db?: SqlDatabase | null;
  skipDbResolve?: boolean;
  version?: string;
} = {}): Promise<HealthPayload> {
  const cfg = getDatabaseConfigurationState();
  const version =
    options.version ||
    (process.env.VERCEL_GIT_COMMIT_SHA || process.env.npm_package_version || 'dev').slice(0, 16);

  let dbStatus: 'ok' | 'unconfigured' | 'error' = cfg.configured ? 'ok' : 'unconfigured';
  let latencyMs: number | undefined;
  let ok = true;

  if (cfg.configured) {
    const start = Date.now();
    try {
      const db = options.skipDbResolve ? options.db ?? null : options.db ?? (await getSharedDatabase());
      if (!db) {
        dbStatus = 'error';
        ok = false;
      } else {
        await Promise.race([
          db.queryOne<{ ok: number }>('SELECT 1 AS ok'),
          new Promise<never>((_resolve, reject) => {
            setTimeout(() => reject(new Error('DB_HEALTH_TIMEOUT')), 2500);
          }),
        ]);
        latencyMs = Math.max(0, Date.now() - start);
        dbStatus = 'ok';
      }
    } catch (err) {
      dbStatus = 'error';
      ok = false;
      logStructured({
        level: 'error',
        event: 'health_db_check_failed',
        code: 'DB_HEALTH_ERROR',
        message: err instanceof Error ? err.message : 'Database ping failed',
      });
    }
  }

  return {
    ok,
    status: ok ? 'healthy' : 'degraded',
    version,
    uptimeSec: Math.max(0, Math.round(process.uptime())),
    timestamp: new Date().toISOString(),
    database: {
      configured: cfg.configured,
      mode: cfg.mode,
      status: dbStatus,
      ...(latencyMs !== undefined ? { latencyMs } : {}),
    },
  };
}

export async function dispatchHealthRequest(
  req: HttpLikeRequest,
  res: ServerResponse,
  options: { db?: SqlDatabase | null; skipDbResolve?: boolean; version?: string } = {}
): Promise<void> {
  applySecurityHeaders(res, { isApi: true });
  if (handleApiCors(req, res)) return;

  const method = (req.method || 'GET').toUpperCase();
  if (method !== 'GET' && method !== 'HEAD') {
    res.setHeader('Allow', 'GET, HEAD');
    sendJson(res, 405, { code: 'METHOD_NOT_ALLOWED', error: 'Método no permitido. Usá GET.' });
    return;
  }

  const payload = await getHealthPayload(options);
  if (method === 'HEAD') {
    res.statusCode = payload.ok ? 200 : 503;
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.end();
    return;
  }

  sendJson(res, payload.ok ? 200 : 503, payload);
}

const CLIENT_ERROR_WINDOW_MS = 60_000;
const CLIENT_ERROR_MAX_PER_MIN = 20;
const clientErrorBuckets = new Map<string, number[]>();

export function resetClientErrorRateLimiterForTests(): void {
  clientErrorBuckets.clear();
}

function allowClientErrorReport(ip: string): boolean {
  const now = Date.now();
  const timestamps = (clientErrorBuckets.get(ip) || []).filter(
    (t) => now - t < CLIENT_ERROR_WINDOW_MS
  );
  if (timestamps.length >= CLIENT_ERROR_MAX_PER_MIN) {
    clientErrorBuckets.set(ip, timestamps);
    return false;
  }
  timestamps.push(now);
  clientErrorBuckets.set(ip, timestamps);
  if (clientErrorBuckets.size > 1000) {
    for (const [k, list] of clientErrorBuckets.entries()) {
      if (list.length === 0 || now - list[list.length - 1] >= CLIENT_ERROR_WINDOW_MS) {
        clientErrorBuckets.delete(k);
      }
    }
  }
  return true;
}

const ALLOWED_CLIENT_ERROR_TYPES = new Set(['error', 'unhandledrejection', 'boundary']);

export interface ValidatedClientErrorPayload {
  type: 'error' | 'unhandledrejection' | 'boundary';
  message: string;
  source?: string;
  line?: number;
  col?: number;
  route?: string;
}

export function validateClientErrorPayload(raw: unknown): ValidatedClientErrorPayload {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    throw new ClientErrorValidationError(400, 'INVALID_CLIENT_ERROR_PAYLOAD', 'Payload inválido.');
  }
  const body = raw as Record<string, unknown>;
  const type = typeof body.type === 'string' && ALLOWED_CLIENT_ERROR_TYPES.has(body.type)
    ? (body.type as 'error' | 'unhandledrejection' | 'boundary')
    : null;
  if (!type) {
    throw new ClientErrorValidationError(400, 'INVALID_CLIENT_ERROR_TYPE', 'Tipo de error inválido.');
  }

  if (typeof body.message !== 'string' || !body.message.trim()) {
    throw new ClientErrorValidationError(400, 'INVALID_CLIENT_ERROR_MESSAGE', 'Mensaje de error requerido.');
  }
  if (body.message.length > 600) {
    throw new ClientErrorValidationError(400, 'CLIENT_ERROR_MESSAGE_TOO_LONG', 'Mensaje demasiado largo.');
  }

  const message = sanitizeLogString(body.message, 300) || 'Unknown client error';
  const source =
    typeof body.source === 'string' ? sanitizeLogString(body.source, 160) : undefined;
  const route =
    typeof body.route === 'string' ? sanitizeLogString(body.route, 120) : undefined;

  const parseCoord = (v: unknown): number | undefined => {
    if (v === undefined || v === null) return undefined;
    if (typeof v !== 'number' || !Number.isFinite(v) || v < 0 || v > 1_000_000) {
      throw new ClientErrorValidationError(400, 'INVALID_CLIENT_ERROR_COORDS', 'Coordenadas inválidas.');
    }
    return Math.trunc(v);
  };

  return {
    type,
    message,
    ...(source ? { source } : {}),
    ...(route ? { route } : {}),
    ...(parseCoord(body.line) !== undefined ? { line: parseCoord(body.line) } : {}),
    ...(parseCoord(body.col) !== undefined ? { col: parseCoord(body.col) } : {}),
  };
}

export async function dispatchClientErrorRequest(
  req: HttpLikeRequest,
  res: ServerResponse
): Promise<void> {
  applySecurityHeaders(res, { isApi: true });
  if (handleApiCors(req, res)) return;

  const method = (req.method || 'GET').toUpperCase();
  if (method !== 'POST') {
    res.setHeader('Allow', 'POST');
    sendJson(res, 405, { code: 'METHOD_NOT_ALLOWED', error: 'Método no permitido. Usá POST.' });
    return;
  }

  const ip = getClientIp(req);
  if (!allowClientErrorReport(ip)) {
    sendJson(res, 429, {
      code: 'CLIENT_ERROR_RATE_LIMITED',
      error: 'Demasiados reportes de error desde este cliente.',
    });
    return;
  }

  try {
    const raw = await readJsonBody(req, 16 * 1024);
    const parsed = validateClientErrorPayload(raw);

    logStructured({
      level: 'warn',
      event: 'client_error',
      route: parsed.route,
      code: `CLIENT_${parsed.type.toUpperCase()}`,
      message: parsed.message,
      meta: {
        ...(parsed.source ? { source: parsed.source } : {}),
        ...(parsed.line !== undefined ? { line: parsed.line } : {}),
        ...(parsed.col !== undefined ? { col: parsed.col } : {}),
      },
    });

    sendJson(res, 202, { accepted: true });
  } catch (err) {
    if (err instanceof ClientErrorValidationError || err instanceof RiotApiError) {
      sendJson(res, err.status, { code: err.code, error: err.message });
      return;
    }
    sendJson(res, 400, { code: 'INVALID_CLIENT_ERROR_PAYLOAD', error: 'Payload inválido.' });
  }
}
