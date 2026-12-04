import { useEffect, useState } from 'react';

export type ClientErrorType = 'error' | 'unhandledrejection' | 'boundary';

export interface ClientErrorEntry {
  id: string;
  timestamp: string;
  type: ClientErrorType;
  message: string;
  source?: string;
  line?: number;
  col?: number;
  route?: string;
}

const MAX_LOG_ENTRIES = 30;
const REPORT_WINDOW_MS = 60_000;
const MAX_REPORTS_PER_WINDOW = 5;

const entries: ClientErrorEntry[] = [];
const listeners = new Set<() => void>();
const sentTimestamps: number[] = [];
let initialized = false;

const RIOT_KEY_PATTERN = new RegExp(['RGAPI', '[A-Za-z0-9-]+'].join('-'), 'g');
const GOOGLE_KEY_PATTERN = new RegExp(['AIza', '[0-9A-Za-z_-]{15,}'].join(''), 'g');

function sanitizeClientText(raw: string, maxLen: number): string {
  return raw
    .replace(/[\r\n\t]+/g, ' ')
    .replace(RIOT_KEY_PATTERN, '[REDACTED_KEY]')
    .replace(GOOGLE_KEY_PATTERN, '[REDACTED_KEY]')
    .replace(/Bearer\s+[A-Za-z0-9._-]+/gi, 'Bearer [REDACTED]')
    .replace(/([A-Za-z0-9._%+-]+)@([A-Za-z0-9.-]+\.[A-Za-z]{2,})/g, '[REDACTED_EMAIL]')
    .trim()
    .slice(0, maxLen);
}

function isIgnorableNoise(message: string): boolean {
  const lower = message.toLowerCase();
  return (
    !lower ||
    lower.includes('resizeobserver loop') ||
    lower.includes('aborterror') ||
    lower.includes('the user aborted a request') ||
    lower.includes('websocket') ||
    lower.includes('failed to fetch') && lower.includes('hmr')
  );
}

function notify(): void {
  for (const fn of listeners) {
    try {
      fn();
    } catch {
      // noop
    }
  }
}

export function getClientErrorLog(): ClientErrorEntry[] {
  return [...entries];
}

export function clearClientErrorLog(): void {
  entries.length = 0;
  notify();
}

export function subscribeClientErrorLog(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function useClientErrorLog(): ClientErrorEntry[] {
  const [snapshot, setSnapshot] = useState<ClientErrorEntry[]>(() => getClientErrorLog());

  useEffect(() => {
    setSnapshot(getClientErrorLog());
    return subscribeClientErrorLog(() => {
      setSnapshot(getClientErrorLog());
    });
  }, []);

  return snapshot;
}

function canSendToServer(): boolean {
  const now = Date.now();
  while (sentTimestamps.length > 0 && now - sentTimestamps[0] >= REPORT_WINDOW_MS) {
    sentTimestamps.shift();
  }
  if (sentTimestamps.length >= MAX_REPORTS_PER_WINDOW) return false;
  sentTimestamps.push(now);
  return true;
}

export function reportClientError(input: {
  type: ClientErrorType;
  message: string;
  source?: string;
  line?: number;
  col?: number;
  sendToServer?: boolean;
}): void {
  const cleanMessage = sanitizeClientText(input.message || '', 300);
  if (isIgnorableNoise(cleanMessage)) return;

  const cleanSource = input.source ? sanitizeClientText(input.source, 160) : undefined;
  const route =
    typeof window !== 'undefined'
      ? sanitizeClientText(window.location.pathname || '/', 120)
      : '/';

  const entry: ClientErrorEntry = {
    id: `cerr_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`,
    timestamp: new Date().toISOString(),
    type: input.type,
    message: cleanMessage,
    ...(cleanSource ? { source: cleanSource } : {}),
    ...(typeof input.line === 'number' && Number.isFinite(input.line) && input.line >= 0
      ? { line: Math.trunc(input.line) }
      : {}),
    ...(typeof input.col === 'number' && Number.isFinite(input.col) && input.col >= 0
      ? { col: Math.trunc(input.col) }
      : {}),
    route,
  };

  entries.unshift(entry);
  if (entries.length > MAX_LOG_ENTRIES) {
    entries.length = MAX_LOG_ENTRIES;
  }
  notify();

  const shouldSend =
    input.sendToServer !== false &&
    typeof window !== 'undefined' &&
    typeof fetch === 'function' &&
    (typeof navigator === 'undefined' || navigator.onLine !== false) &&
    canSendToServer();

  if (shouldSend) {
    fetch('/api/client-errors', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      keepalive: true,
      body: JSON.stringify({
        type: entry.type,
        message: entry.message,
        ...(entry.source ? { source: entry.source } : {}),
        ...(entry.line !== undefined ? { line: entry.line } : {}),
        ...(entry.col !== undefined ? { col: entry.col } : {}),
        ...(entry.route ? { route: entry.route } : {}),
      }),
    }).catch(() => {
      // Silencioso: nunca emitir console.error desde el reportero
    });
  }
}

export function initClientErrorReporter(): () => void {
  if (typeof window === 'undefined' || initialized) {
    return () => {};
  }
  initialized = true;

  const onError = (event: ErrorEvent) => {
    const msg = event.message || (event.error instanceof Error ? event.error.message : '');
    if (!msg) return;
    reportClientError({
      type: 'error',
      message: msg,
      source: event.filename || undefined,
      line: typeof event.lineno === 'number' ? event.lineno : undefined,
      col: typeof event.colno === 'number' ? event.colno : undefined,
    });
  };

  const onUnhandledRejection = (event: PromiseRejectionEvent) => {
    const reason = event.reason;
    const msg =
      reason instanceof Error
        ? reason.message || reason.name
        : typeof reason === 'string'
          ? reason
          : 'Unhandled promise rejection';
    reportClientError({
      type: 'unhandledrejection',
      message: msg,
    });
  };

  window.addEventListener('error', onError);
  window.addEventListener('unhandledrejection', onUnhandledRejection);

  return () => {
    window.removeEventListener('error', onError);
    window.removeEventListener('unhandledrejection', onUnhandledRejection);
    initialized = false;
  };
}
