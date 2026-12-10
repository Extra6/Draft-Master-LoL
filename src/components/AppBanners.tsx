import React from "react";
import { useTranslation } from "../i18n";

interface AppBannersProps {
  authBanner: string | null;
  onCloseAuthBanner: () => void;
  saveFailure: string | null;
  loadNotice: string | null;
  onDismissLoadNotice: () => void;
  cloudSyncError: string | null;
  onRetryCloudSync: () => void;
  onClearCloudSyncError: () => void;
  /** Abre el Centro de funciones (bienvenida de primer uso). */
  onOpenFeatures?: () => void;
}

/** Avisos bajo la barra superior: cuenta, persistencia local y sincronización en la nube. */
export default function AppBanners({ authBanner, onCloseAuthBanner, saveFailure, loadNotice, onDismissLoadNotice, cloudSyncError, onRetryCloudSync, onClearCloudSyncError, onOpenFeatures }: AppBannersProps) {
  const { t } = useTranslation();
  const [welcome, setWelcome] = React.useState(() => { try { return !!onOpenFeatures && localStorage.getItem('dm_welcome_seen') !== '1'; } catch { return false; } });
  const dismissWelcome = () => { try { localStorage.setItem('dm_welcome_seen', '1'); } catch { /* sin almacenamiento */ } setWelcome(false); };
  return (
    <>
    {welcome && onOpenFeatures && (
      <div role="region" aria-label={t("welcome.title")} data-testid="welcome-banner" className="px-4 py-2.5 bg-lo-gold/10 border-b border-lo-gold/30 text-xs text-lo-beige flex flex-wrap items-center gap-x-4 gap-y-2">
        <span className="font-semibold text-lo-gold">{t("welcome.title")}</span>
        <span className="text-lo-silver flex-1 min-w-[220px]">{t("welcome.body")}</span>
        <button type="button" data-testid="welcome-open" onClick={() => { dismissWelcome(); onOpenFeatures(); }} className="px-3 py-1 rounded-lg bg-lo-gold text-lo-deep font-bold cursor-pointer">{t("welcome.open")}</button>
        <button type="button" data-testid="welcome-dismiss" onClick={dismissWelcome} className="underline text-lo-silver cursor-pointer">{t("welcome.dismiss")}</button>
      </div>
    )}
    {authBanner && (
      <div
        role="status"
        className="px-4 py-2 bg-cyan-950/80 border-b border-cyan-400/35 text-xs text-cyan-100 flex items-center justify-between gap-3"
      >
        <span>{authBanner}</span>
        <button type="button" className="underline cursor-pointer" onClick={onCloseAuthBanner}>
          {t("common.close")}
        </button>
      </div>
    )}

    {(saveFailure || loadNotice) && (
      <div
        role="alert"
        data-testid="persistence-banner"
        className="px-4 py-2 bg-red-900/70 border-b border-red-400/40 text-xs text-red-100 flex items-center justify-between gap-3"
      >
        <span>{saveFailure || loadNotice}</span>
        {!saveFailure && loadNotice && (
          <button type="button" className="underline cursor-pointer" onClick={() => onDismissLoadNotice()}>
            {t("common.understood")}
          </button>
        )}
      </div>
    )}

    {cloudSyncError && (
      <div
        role="alert"
        data-testid="cloud-sync-error-banner"
        className="px-4 py-2 bg-amber-950/80 border-b border-amber-400/40 text-xs text-amber-100 flex flex-wrap items-center justify-between gap-3"
      >
        <span>{cloudSyncError}</span>
        <div className="flex items-center gap-3 shrink-0">
          <button type="button" className="underline font-semibold text-lo-gold cursor-pointer" onClick={onRetryCloudSync}>
            {t("common.retry")}
          </button>
          <button type="button" className="underline cursor-pointer" onClick={onClearCloudSyncError}>
            {t("common.close")}
          </button>
        </div>
      </div>
    )}
    </>
  );
}
