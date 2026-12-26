/** Máquina de estados pura del actualizador (sin Electron), para poder probarla. */
export type UpdateKind = 'idle' | 'checking' | 'available' | 'downloading' | 'ready' | 'error' | 'offline' | 'unsupported';
export type UpdateErrorReason = 'network' | 'corrupt' | 'other';
export interface UpdateState {
  kind: UpdateKind;
  version?: string;
  percent?: number;
  message?: string;
  errorReason?: UpdateErrorReason;
  retryAttempt?: number;
  /** True cuando la descarga terminó durante un draft o partida y se pospuso el reinicio. */
  deferred?: boolean;
}
export type UpdateEvent =
  | { type: 'checking' }
  | { type: 'available'; version: string }
  | { type: 'not-available' }
  | { type: 'progress'; percent: number }
  | { type: 'downloaded'; version: string; busy?: boolean }
  | { type: 'busy-set' }
  | { type: 'busy-cleared' }
  | { type: 'error'; message: unknown };

const OFFLINE_RE = /\b(ENOTFOUND|EAI_AGAIN|ECONNREFUSED|ECONNRESET|ETIMEDOUT|ERR_INTERNET_DISCONNECTED|ERR_NETWORK_CHANGED|ERR_NAME_NOT_RESOLVED|network|offline|timed?\s*out)\b/i;
const CORRUPT_RE = /\b(checksum|sha512|sha256|corrupt(?:ed)?|invalid\s+signature|integrity|mismatch|digest)\b/i;

/** Backoff exponencial acotado para reintentos tras error o falta de conexión. */
export function nextRetryDelayMs(attempt: number): number {
  const schedule = [30_000, 60_000, 2 * 60_000, 5 * 60_000, 15 * 60_000, 30 * 60_000];
  const idx = Math.min(schedule.length - 1, Math.max(0, Math.floor(Number.isFinite(attempt) ? attempt : 0)));
  return schedule[idx];
}

/** Nunca pedir reinicio ni instalar en mitad de un draft (champ select) o partida activa. */
export function shouldPromptUpdateRestart(state: UpdateState, busy: boolean): boolean {
  return state.kind === 'ready' && !busy;
}

/** Una actualización ya descargada no se pisa con una nueva búsqueda, un "sin novedades" ni un error de red posterior. */
export function nextUpdateState(state: UpdateState, ev: UpdateEvent): UpdateState {
  if (state.kind === 'unsupported') return state;
  if (ev.type === 'busy-set') {
    if (state.kind === 'ready' && !state.deferred) return { ...state, deferred: true };
    return state;
  }
  if (ev.type === 'busy-cleared') {
    if (state.kind === 'ready' && state.deferred) return { ...state, deferred: false };
    return state;
  }
  if (state.kind === 'ready' && ev.type !== 'downloaded') return state;
  switch (ev.type) {
    case 'checking':
      return { kind: 'checking', retryAttempt: state.retryAttempt };
    case 'available':
      return { kind: 'available', version: ev.version, retryAttempt: 0 };
    case 'not-available':
      return { kind: 'idle', retryAttempt: 0 };
    case 'progress':
      return {
        kind: 'downloading',
        version: state.version,
        percent: Math.min(100, Math.max(0, Math.round(Number.isFinite(ev.percent) ? ev.percent : 0))),
        retryAttempt: 0,
      };
    case 'downloaded':
      return { kind: 'ready', version: ev.version, retryAttempt: 0, deferred: Boolean(ev.busy) };
    case 'error': {
      const m = (ev.message instanceof Error ? ev.message.message : String(ev.message ?? 'error'))
        .replace(/\s+/g, ' ')
        .slice(0, 200);
      const retryAttempt = (state.retryAttempt ?? 0) + 1;
      const isOffline = OFFLINE_RE.test(m);
      const errorReason: UpdateErrorReason = isOffline ? 'network' : CORRUPT_RE.test(m) ? 'corrupt' : 'other';
      return { kind: isOffline ? 'offline' : 'error', message: m, errorReason, retryAttempt };
    }
  }
}
