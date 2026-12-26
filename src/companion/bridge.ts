import type { LcuSession } from './lcuMapper';
import type { LcuProfileRaw } from './playerProfile';
import type { LiveGame } from './liveGame';
import type { PostGameMatchInput } from './postGame';

export type CompanionConnectionStatus = 'CLIENT_CLOSED' | 'IN_CLIENT' | 'CHAMP_SELECT' | 'DEGRADED_LCU';

export type ShortcutBridgeId = 'toggle' | 'clickThrough';
export interface ShortcutBridgeState {
  wanted: Record<ShortcutBridgeId, string>;
  ok: { id: ShortcutBridgeId; accelerator: string }[];
  failed: { id: ShortcutBridgeId; accelerator: string; reason: 'in_use' | 'error' }[];
  alternatives: Record<ShortcutBridgeId, readonly string[]>;
}

/** API que el preload de Electron expone en `window.draftmasterDesktop`. */
export interface DraftmasterDesktopBridge {
  onSession: (cb: (s: LcuSession | null) => void) => () => void;
  onStatus: (cb: (s: CompanionConnectionStatus) => void) => () => void;
  onProfile?: (cb: (p: LcuProfileRaw) => void) => () => void;
  onGame?: (cb: (g: LiveGame | null) => void) => () => void;
  onPostGame?: (cb: (g: PostGameMatchInput | null) => void) => () => void;
  onLive?: (cb: (g: unknown | null) => void) => () => void;
  /** Escribe una página de runas o un set de ítems en el cliente de LoL. Solo en versiones nuevas de la app de escritorio. */
  importBuild?: (kind: 'runes' | 'items', payload: unknown) => Promise<{ ok: true; detail: 'created' | 'updated' } | { ok: false; code: 'INVALID' | 'NO_CLIENT' | 'NO_SLOT' | 'FAILED'; reason?: string }>;
  /** Lectura de las últimas líneas de error del registro local (ya saneadas). */
  getRecentErrors?: (limit?: number) => Promise<string[]>;
  /** Estado de los atajos globales registrados por la app de escritorio. */
  getShortcuts?: () => Promise<ShortcutBridgeState>;
  /** Cambia un atajo global a una de las combinaciones fijas permitidas. */
  setShortcut?: (id: ShortcutBridgeId, accelerator: string) => Promise<ShortcutBridgeState>;
  /** Estado de la auto-actualización (y versión instalada). Solo en versiones nuevas de la app de escritorio. */
  onUpdate?: (cb: (info: { kind: 'idle' | 'checking' | 'available' | 'downloading' | 'ready' | 'error' | 'offline' | 'unsupported'; version?: string; percent?: number; deferred?: boolean; errorReason?: 'network' | 'corrupt' | 'other' }, installedVersion?: string) => void) => () => void;
  checkUpdate?: () => void;
  installUpdate?: () => void;
  openHistory?: () => void;
  setClickThrough: (enabled: boolean) => void;
  hide: () => void;
  /** Agranda (panel completo) o reduce la ventana del overlay. Solo en versiones nuevas de la app de escritorio. */
  setExpanded?: (expanded: boolean) => void;
  setHover?: (over: boolean) => void;
  onClickThrough?: (cb: (v: boolean) => void) => () => void;
}

declare global {
  interface Window { draftmasterDesktop?: DraftmasterDesktopBridge }
}

export const getDesktopBridge = (): DraftmasterDesktopBridge | null =>
  typeof window !== 'undefined' && window.draftmasterDesktop ? window.draftmasterDesktop : null;

/** Devuelve siempre un array seguro de errores recientes (vacío fuera de Electron o ante error). */
export async function safeGetRecentErrors(bridge: DraftmasterDesktopBridge | null = getDesktopBridge(), limit = 20): Promise<string[]> {
  if (!bridge?.getRecentErrors) return [];
  try {
    const res = await bridge.getRecentErrors(limit);
    return Array.isArray(res) ? res.filter((x): x is string => typeof x === 'string') : [];
  } catch {
    return [];
  }
}

/** El overlay se abre con `#overlay` (Electron) o `?overlay=1` (prueba en el navegador). */
export const isOverlayRoute = (): boolean =>
  typeof window !== 'undefined' && (window.location.hash === '#overlay' || new URLSearchParams(window.location.search).get('overlay') === '1');

/** Ventana de historial: `#history` (Electron) o `?history=1` (navegador). */
export const isHistoryRoute = (): boolean =>
  typeof window !== 'undefined' && (window.location.hash === '#history' || new URLSearchParams(window.location.search).get('history') === '1');
