import type { LcuSession } from './lcuMapper';
import type { LcuProfileRaw } from './playerProfile';
import type { LiveGame } from './liveGame';
import type { PostGameMatchInput } from './postGame';

export type CompanionConnectionStatus = 'CLIENT_CLOSED' | 'IN_CLIENT' | 'CHAMP_SELECT';

/** API que el preload de Electron expone en `window.draftmasterDesktop`. */
export interface DraftmasterDesktopBridge {
  onSession: (cb: (s: LcuSession | null) => void) => () => void;
  onStatus: (cb: (s: CompanionConnectionStatus) => void) => () => void;
  onProfile?: (cb: (p: LcuProfileRaw) => void) => () => void;
  onGame?: (cb: (g: LiveGame | null) => void) => () => void;
  onPostGame?: (cb: (g: PostGameMatchInput | null) => void) => () => void;
  setClickThrough: (enabled: boolean) => void;
  hide: () => void;
}

declare global {
  interface Window { draftmasterDesktop?: DraftmasterDesktopBridge }
}

export const getDesktopBridge = (): DraftmasterDesktopBridge | null =>
  typeof window !== 'undefined' && window.draftmasterDesktop ? window.draftmasterDesktop : null;

/** El overlay se abre con `#overlay` (Electron) o `?overlay=1` (prueba en el navegador). */
export const isOverlayRoute = (): boolean =>
  typeof window !== 'undefined' && (window.location.hash === '#overlay' || new URLSearchParams(window.location.search).get('overlay') === '1');
