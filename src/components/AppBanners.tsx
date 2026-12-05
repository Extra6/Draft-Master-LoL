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
}

/** Avisos bajo la barra superior: cuenta, persistencia local y sincronización en la nube. */
export default function AppBanners({ authBanner, onCloseAuthBanner, saveFailure, loadNotice, onDismissLoadNotice, cloudSyncError, onRetryCloudSync, onClearCloudSyncError }: AppBannersProps) {
  const { t } = useTranslation();
  return (
    <>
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
