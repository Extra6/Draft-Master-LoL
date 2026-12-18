/** Máquina de estados pura del actualizador (sin Electron), para poder probarla. */
export type UpdateKind = 'idle' | 'checking' | 'available' | 'downloading' | 'ready' | 'error' | 'unsupported';
export interface UpdateState { kind: UpdateKind; version?: string; percent?: number; message?: string }
export type UpdateEvent =
  | { type: 'checking' }
  | { type: 'available'; version: string }
  | { type: 'not-available' }
  | { type: 'progress'; percent: number }
  | { type: 'downloaded'; version: string }
  | { type: 'error'; message: unknown };

/** Una actualización ya descargada no se pisa con una nueva búsqueda, un "sin novedades" ni un error de red posterior. */
export function nextUpdateState(state: UpdateState, ev: UpdateEvent): UpdateState {
  if (state.kind === 'unsupported') return state;
  if (state.kind === 'ready' && ev.type !== 'downloaded') return state;
  switch (ev.type) {
    case 'checking': return { kind: 'checking' };
    case 'available': return { kind: 'available', version: ev.version };
    case 'not-available': return { kind: 'idle' };
    case 'progress': return { kind: 'downloading', version: state.version, percent: Math.min(100, Math.max(0, Math.round(Number.isFinite(ev.percent) ? ev.percent : 0))) };
    case 'downloaded': return { kind: 'ready', version: ev.version };
    case 'error': {
      const m = ev.message instanceof Error ? ev.message.message : String(ev.message ?? 'error');
      return { kind: 'error', message: m.replace(/\s+/g, ' ').slice(0, 200) };
    }
  }
}
