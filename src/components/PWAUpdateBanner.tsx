import React from 'react';
import { Download, RefreshCw, WifiOff, X } from 'lucide-react';
import { useTranslation } from '../i18n';

interface PWAUpdateBannerProps {
  needRefresh: boolean;
  isOnline: boolean;
  canInstall: boolean;
  onUpdate: () => void;
  onDismiss: () => void;
  onInstall: () => void;
}

export function PWAUpdateBanner({
  needRefresh,
  isOnline,
  canInstall,
  onUpdate,
  onDismiss,
}: PWAUpdateBannerProps) {
  const { t } = useTranslation();

  if (!needRefresh && isOnline) {
    return null;
  }

  return (
    <div
      className="fixed bottom-4 right-4 z-[85] flex flex-col gap-2 max-w-xs w-[calc(100vw-2rem)] pointer-events-none"
      aria-live="polite"
    >
      {!isOnline && (
        <div
          data-testid="pwa-offline-banner"
          className="pointer-events-auto flex items-center gap-2.5 px-3.5 py-2.5 rounded-xl bg-[#071320]/95 border border-amber-500/40 text-amber-200 shadow-lg text-xs"
        >
          <WifiOff className="w-4 h-4 shrink-0 text-amber-300" />
          <span className="flex-1 leading-snug">{t('pwa.offlineNotice')}</span>
        </div>
      )}

      {needRefresh && (
        <div
          data-testid="pwa-update-banner"
          role="status"
          className="pointer-events-auto flex items-center gap-2.5 px-3.5 py-3 rounded-xl bg-[#071320]/95 border border-lo-gold/50 text-lo-beige shadow-2xl text-xs"
        >
          <RefreshCw className="w-4 h-4 shrink-0 text-lo-gold" />
          <div className="flex-1 min-w-0">
            <div className="font-semibold text-lo-gold">{t('pwa.updateAvailable')}</div>
            <div className="text-[11px] text-lo-silver/80 leading-snug">
              {t('pwa.updateHint')}
            </div>
          </div>
          <button
            type="button"
            onClick={onUpdate}
            data-testid="pwa-update-apply"
            className="px-2.5 py-1.5 rounded-lg bg-lo-gold text-lo-deep font-bold uppercase tracking-wider text-[10px] hover:bg-white transition-colors shrink-0 cursor-pointer inline-flex items-center gap-1"
          >
            <Download className="w-3 h-3" />
            {t('pwa.updateAction')}
          </button>
          <button
            type="button"
            onClick={onDismiss}
            aria-label={t('common.close')}
            className="p-1 rounded hover:bg-white/10 text-lo-silver hover:text-white transition-colors shrink-0 cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}
      {canInstall && null}
    </div>
  );
}
