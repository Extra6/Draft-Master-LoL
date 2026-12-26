import { useCallback, useEffect, useState } from 'react';
import { useTranslation } from '../i18n';
import { getDesktopBridge } from './bridge';

export type UpdateKind = 'idle' | 'checking' | 'available' | 'downloading' | 'ready' | 'error' | 'offline' | 'unsupported';
export interface UpdateInfo { kind: UpdateKind; version?: string; percent?: number; deferred?: boolean; errorReason?: 'network' | 'corrupt' | 'other' }
export interface UpdateApi { info: UpdateInfo; installedVersion: string | null; check: () => void; install: () => void; supported: boolean }

/** Estado de la auto-actualización de la app de escritorio. `?updatedemo=ready|downloading|idle` simula el estado en el navegador. */
export function useUpdateState(): UpdateApi {
  const bridge = getDesktopBridge();
  const demoKind = typeof window !== 'undefined' ? new URLSearchParams(window.location.search).get('updatedemo') : null;
  const [info, setInfo] = useState<UpdateInfo>(demoKind ? { kind: demoKind as UpdateKind, version: '9.9.9', percent: 42 } : { kind: 'unsupported' });
  const [installedVersion, setInstalledVersion] = useState<string | null>(demoKind ? '0.2.2' : null);
  useEffect(() => {
    if (!bridge?.onUpdate) return;
    return bridge.onUpdate((i, v) => { setInfo(i); if (v) setInstalledVersion(v); });
  }, [bridge]);
  const check = useCallback(() => { if (demoKind) { setInfo({ kind: 'idle' }); return; } bridge?.checkUpdate?.(); }, [bridge, demoKind]);
  const install = useCallback(() => { if (!demoKind && !info.deferred) bridge?.installUpdate?.(); }, [bridge, demoKind, info.deferred]);
  return { info, installedVersion, check, install, supported: !!bridge?.onUpdate || !!demoKind };
}

/** Franja visible solo cuando hay una actualización descargándose o lista para instalar. */
export function UpdateBanner({ api }: { api: UpdateApi }) {
  const { t } = useTranslation();
  const { info } = api;
  if (info.kind === 'ready') {
    const isDeferred = Boolean(info.deferred);
    return (
      <div data-testid="overlay-update" data-deferred={isDeferred} role="status" className="flex items-center justify-between gap-2 px-3 py-1.5 bg-emerald-500/15 border-b border-emerald-400/30 text-[11px]">
        <span>{t(isDeferred ? 'ovl.update.deferred' : 'ovl.update.ready', { v: info.version ?? '' })}</span>
        <button type="button" data-testid="overlay-update-install" disabled={isDeferred} onClick={api.install} className="px-2 py-0.5 rounded border border-emerald-300/60 text-emerald-200 font-bold text-[10px] enabled:hover:bg-emerald-400/20 disabled:opacity-40 disabled:cursor-not-allowed focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-emerald-300">{t('ovl.update.restart')}</button>
      </div>
    );
  }
  if (info.kind === 'downloading') {
    return <div data-testid="overlay-update" role="status" className="px-3 py-1 bg-sky-500/10 border-b border-sky-400/20 text-[10px] text-sky-200">{t('ovl.update.downloading', { v: info.version ?? '', p: info.percent ?? 0 })}</div>;
  }
  return null;
}

/** Fila de Ajustes: versión instalada y búsqueda manual de actualizaciones. */
export function UpdateSettingsRow({ api }: { api: UpdateApi }) {
  const { t } = useTranslation();
  if (!api.supported) return null;
  const k = api.info.kind;
  const status = k === 'checking' ? t('ovl.update.checking') : k === 'ready' ? t(api.info.deferred ? 'ovl.update.deferred' : 'ovl.update.ready', { v: api.info.version ?? '' }) : k === 'downloading' ? t('ovl.update.downloading', { v: api.info.version ?? '', p: api.info.percent ?? 0 })
    : k === 'offline' ? t('ovl.update.offline') : k === 'error' ? t(api.info.errorReason === 'corrupt' ? 'ovl.update.errorCorrupt' : 'ovl.update.error') : k === 'unsupported' ? t('ovl.update.unsupported') : t('ovl.update.latest');
  return (
    <div data-testid="set-update" className="flex items-center justify-between gap-2 text-[11px]">
      <div className="min-w-0"><div>{t('ovl.update.version')}: <b>{api.installedVersion ?? '–'}</b></div><div className="text-[10px] text-lo-silver/80 truncate" data-testid="set-update-status" role="status">{status}</div></div>
      <button type="button" data-testid="set-update-check" onClick={api.check} disabled={k === 'checking' || k === 'downloading' || k === 'unsupported'} className="px-2 py-0.5 rounded border border-white/20 text-[10px] enabled:hover:text-lo-gold disabled:opacity-40 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-lo-gold">{t('ovl.update.check')}</button>
    </div>
  );
}
