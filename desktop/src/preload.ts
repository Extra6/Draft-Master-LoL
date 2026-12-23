import { contextBridge, ipcRenderer } from 'electron';

type Session = unknown;
type Status = 'CLIENT_CLOSED' | 'IN_CLIENT' | 'CHAMP_SELECT';

// El puente con el cliente de LoL solo se expone a la web que la app cargó (producción propia o la copia local).
const allowedOrigins = (process.argv.find((a) => a.startsWith('--dm-origins=')) || '').slice('--dm-origins='.length).split(',').filter(Boolean);
const trusted = allowedOrigins.includes(window.location.origin);

if (trusted) contextBridge.exposeInMainWorld('draftmasterDesktop', {
  onSession(cb: (s: Session | null) => void) {
    const handler = (_e: unknown, s: Session | null) => cb(s);
    ipcRenderer.on('companion:session', handler);
    void ipcRenderer.invoke('companion:get').then((r: { session: Session | null }) => cb(r.session));
    return () => ipcRenderer.removeListener('companion:session', handler);
  },
  onStatus(cb: (s: Status) => void) {
    const handler = (_e: unknown, s: Status) => cb(s);
    ipcRenderer.on('companion:status', handler);
    void ipcRenderer.invoke('companion:get').then((r: { status: Status }) => cb(r.status));
    return () => ipcRenderer.removeListener('companion:status', handler);
  },
  onProfile(cb: (p: unknown) => void) {
    const handler = (_e: unknown, p: unknown) => cb(p);
    ipcRenderer.on('companion:profile', handler);
    void ipcRenderer.invoke('companion:get').then((r: { profile: unknown }) => { if (r.profile) cb(r.profile); });
    return () => ipcRenderer.removeListener('companion:profile', handler);
  },
  onGame(cb: (g: unknown) => void) {
    const handler = (_e: unknown, g: unknown) => cb(g);
    ipcRenderer.on('companion:game', handler);
    void ipcRenderer.invoke('companion:get').then((r: { game: unknown }) => { if (r.game) cb(r.game); });
    return () => ipcRenderer.removeListener('companion:game', handler);
  },
  onPostGame(cb: (g: unknown) => void) {
    const handler = (_e: unknown, g: unknown) => cb(g);
    ipcRenderer.on('companion:postgame', handler);
    void ipcRenderer.invoke('companion:get').then((r: { postGame: unknown }) => { if (r.postGame) cb(r.postGame); });
    return () => ipcRenderer.removeListener('companion:postgame', handler);
  },
  onLive(cb: (g: unknown) => void) {
    const handler = (_e: unknown, g: unknown) => cb(g);
    ipcRenderer.on('companion:live', handler);
    void ipcRenderer.invoke('companion:get').then((r: { live: unknown }) => { if (r.live) cb(r.live); });
    return () => ipcRenderer.removeListener('companion:live', handler);
  },
  importBuild(kind: 'runes' | 'items', payload: unknown) { return ipcRenderer.invoke('build:import', kind, payload); },
  getRecentErrors(limit?: number) { return ipcRenderer.invoke('diagnostics:recent-errors', typeof limit === 'number' ? limit : 20); },
  getShortcuts() { return ipcRenderer.invoke('shortcuts:get'); },
  setShortcut(id: 'toggle' | 'clickThrough', accelerator: string) { return ipcRenderer.invoke('shortcuts:set', id, accelerator); },
  onUpdate(cb: (info: unknown, installedVersion?: string) => void) {
    const handler = (_: unknown, info: unknown, v?: string) => cb(info, v);
    ipcRenderer.on('updater:state', handler);
    void ipcRenderer.invoke('updater:get').then((r: { state: unknown; version: string }) => cb(r.state, r.version));
    return () => ipcRenderer.removeListener('updater:state', handler);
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
