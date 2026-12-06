import { contextBridge, ipcRenderer } from 'electron';

type Session = unknown;
type Status = 'CLIENT_CLOSED' | 'IN_CLIENT' | 'CHAMP_SELECT';

contextBridge.exposeInMainWorld('draftmasterDesktop', {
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
  setClickThrough(enabled: boolean) { ipcRenderer.send('overlay:clickthrough', enabled); },
  hide() { ipcRenderer.send('overlay:hide'); },
});
