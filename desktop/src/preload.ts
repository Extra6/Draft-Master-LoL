import { contextBridge, ipcRenderer } from 'electron';
import { subscribeWithSnapshot } from './preloadLogic';

type Session = unknown;
type Status = 'CLIENT_CLOSED' | 'IN_CLIENT' | 'CHAMP_SELECT' | 'DEGRADED_LCU';

// El puente con el cliente de LoL solo se expone a la web que la app cargó (producción propia o la copia local).
const allowedOrigins = (process.argv.find((a) => a.startsWith('--dm-origins=')) || '').slice('--dm-origins='.length).split(',').filter(Boolean);
const trusted = allowedOrigins.includes(window.location.origin);

if (trusted) contextBridge.exposeInMainWorld('draftmasterDesktop', {
  onSession(cb: (s: Session | null) => void) {
    return subscribeWithSnapshot<{ session: Session | null }>(
      ipcRenderer,
      'companion:session',
      'companion:get',
      ([s]) => cb((s as Session | null) ?? null),
      (r) => cb(r.session),
    );
  },
  onStatus(cb: (s: Status) => void) {
    return subscribeWithSnapshot<{ status: Status }>(
      ipcRenderer,
      'companion:status',
      'companion:get',
      ([s]) => cb(s as Status),
      (r) => cb(r.status),
    );
  },
  onProfile(cb: (p: unknown) => void) {
    return subscribeWithSnapshot<{ profile: unknown }>(
      ipcRenderer,
      'companion:profile',
      'companion:get',
      ([p]) => cb(p),
      (r) => { if (r.profile) cb(r.profile); },
    );
  },
  onGame(cb: (g: unknown) => void) {
    return subscribeWithSnapshot<{ game: unknown }>(
      ipcRenderer,
      'companion:game',
      'companion:get',
      ([g]) => cb(g),
      (r) => { if (r.game) cb(r.game); },
    );
  },
  onPostGame(cb: (g: unknown) => void) {
    return subscribeWithSnapshot<{ postGame: unknown }>(
      ipcRenderer,
      'companion:postgame',
      'companion:get',
      ([g]) => cb(g),
      (r) => { if (r.postGame) cb(r.postGame); },
    );
  },
  onLive(cb: (g: unknown) => void) {
    return subscribeWithSnapshot<{ live: unknown }>(
      ipcRenderer,
      'companion:live',
      'companion:get',
      ([g]) => cb(g),
      (r) => { if (r.live) cb(r.live); },
    );
  },
  importBuild(kind: 'runes' | 'items', payload: unknown) { return ipcRenderer.invoke('build:import', kind, payload); },
  getRecentErrors(limit?: number) { return ipcRenderer.invoke('diagnostics:recent-errors', typeof limit === 'number' ? limit : 20); },
  getShortcuts() { return ipcRenderer.invoke('shortcuts:get'); },
  setShortcut(id: 'toggle' | 'clickThrough', accelerator: string) { return ipcRenderer.invoke('shortcuts:set', id, accelerator); },
  onUpdate(cb: (info: unknown, installedVersion?: string) => void) {
    return subscribeWithSnapshot<{ state: unknown; version: string }>(
      ipcRenderer,
      'updater:state',
      'updater:get',
      ([info, v]) => cb(info, v as string | undefined),
      (r) => cb(r.state, r.version),
    );
  },
  checkUpdate() { ipcRenderer.send('updater:check'); },
  installUpdate() { ipcRenderer.send('updater:install'); },
  openHistory() { ipcRenderer.send('app:open-history'); },
  setClickThrough(enabled: boolean) { ipcRenderer.send('overlay:clickthrough', enabled); },
  hide() { ipcRenderer.send('overlay:hide'); },
  setExpanded(expanded: boolean) { ipcRenderer.send('overlay:expand', Boolean(expanded)); },
  setHover(over: boolean) { ipcRenderer.send('overlay:hover', over); },
  onClickThrough(cb: (v: boolean) => void) {
    const handler = (_e: unknown, v: boolean) => cb(Boolean(v));
    ipcRenderer.on('overlay:clickthrough-state', handler);
    return () => ipcRenderer.removeListener('overlay:clickthrough-state', handler);
  },
});
