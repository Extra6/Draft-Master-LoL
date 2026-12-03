import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Activity, AlertTriangle, CheckCircle2, RefreshCw, Trash2, Wifi, WifiOff, X } from 'lucide-react';
import { useAccessibleDialog } from '../hooks/useAccessibleDialog';
import { useTranslation } from '../i18n';
import { clearClientErrorLog, useClientErrorLog } from '../services/clientErrorReporter';

interface HealthCheckResult {
  ok: boolean;
  status: string;
  version?: string;
  uptimeSec?: number;
  database?: {
    configured: boolean;
    mode: string;
    status: string;
    latencyMs?: number;
  };
}

interface ClientDiagnosticsModalProps {
  isOpen: boolean;
  onClose: () => void;
  isOnline: boolean;
  isInstalled: boolean;
}

export default function ClientDiagnosticsModal({
  isOpen,
  onClose,
  isOnline,
  isInstalled,
}: ClientDiagnosticsModalProps) {
  const { t } = useTranslation();
  const modalRef = useRef<HTMLDivElement | null>(null);
  const errors = useClientErrorLog();
  const [checking, setChecking] = useState(false);
  const [health, setHealth] = useState<HealthCheckResult | null>(null);
  const [healthUnavailable, setHealthUnavailable] = useState(false);

  useAccessibleDialog({
    isOpen,
    onClose,
    containerRef: modalRef,
  });

  const checkHealth = useCallback(async () => {
    setChecking(true);
    setHealthUnavailable(false);
    try {
      const res = await fetch('/api/health', { cache: 'no-store' });
      const data = (await res.json()) as HealthCheckResult;
      setHealth(data);
    } catch {
      setHealth(null);
      setHealthUnavailable(true);
    } finally {
      setChecking(false);
    }
  }, []);

  useEffect(() => {
    if (isOpen) {
      void checkHealth();
    }
  }, [isOpen, checkHealth]);

  if (!isOpen) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={t('diagnostics.title')}
      data-testid="client-diagnostics-modal"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className="fixed inset-0 z-[110] flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm"
    >
      <div
        ref={modalRef}
        tabIndex={-1}
        className="w-full max-w-xl bg-[#07111d] border border-lo-gold/35 rounded-2xl p-5 shadow-2xl space-y-4 text-xs max-h-[88vh] overflow-y-auto custom-scrollbar"
      >
        <div className="flex items-start justify-between gap-3 border-b border-white/10 pb-3">
          <div>
            <h2 className="text-base font-bold text-lo-gold flex items-center gap-2">
              <Activity className="w-4 h-4" />
              {t('diagnostics.title')}
            </h2>
            <p className="text-[11px] text-lo-silver/80 mt-0.5">{t('diagnostics.subtitle')}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={t('common.close')}
            className="p-1.5 rounded-lg border border-white/10 text-lo-silver hover:text-white hover:border-white/25 transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Network & PWA */}
        <div className="p-3.5 rounded-xl bg-white/[0.03] border border-white/10 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            {isOnline ? (
              <Wifi className="w-4 h-4 text-emerald-300" />
            ) : (
              <WifiOff className="w-4 h-4 text-amber-300" />
            )}
            <div>
              <div className="font-semibold text-lo-beige">{t('diagnostics.pwaStatus')}</div>
              <div className="text-[11px] font-mono text-lo-silver">
                {isOnline ? t('diagnostics.networkOnline') : t('diagnostics.networkOffline')}
                {isInstalled ? ' · Standalone PWA' : ''}
              </div>
            </div>
          </div>
        </div>

        {/* Server Health */}
        <div className="p-3.5 rounded-xl bg-white/[0.03] border border-white/10 space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <span className="font-semibold text-lo-beige">{t('diagnostics.serverHealth')}</span>
            <button
              type="button"
              onClick={() => void checkHealth()}
              disabled={checking}
              data-testid="diagnostics-check-health"
              className="px-2.5 py-1 rounded-lg border border-lo-gold/35 bg-lo-gold/10 text-lo-gold hover:bg-lo-gold/20 text-[11px] font-semibold inline-flex items-center gap-1.5 disabled:opacity-50 cursor-pointer"
            >
              <RefreshCw className={`w-3 h-3 ${checking ? 'animate-spin' : ''}`} />
              {checking ? t('diagnostics.checking') : t('diagnostics.checkHealth')}
            </button>
          </div>

          {health && (
            <div className="flex flex-wrap items-center gap-3 text-[11px] font-mono text-lo-silver">
              <span
                className={`inline-flex items-center gap-1 px-2 py-0.5 rounded border ${
                  health.ok
                    ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-300'
                    : 'border-amber-500/40 bg-amber-500/10 text-amber-200'
                }`}
              >
                {health.ok ? <CheckCircle2 className="w-3 h-3" /> : <AlertTriangle className="w-3 h-3" />}
                {health.ok ? t('diagnostics.statusHealthy') : t('diagnostics.statusDegraded')}
              </span>
              {health.database && (
                <span>
                  {t('diagnostics.dbStatus')}: {health.database.mode} ({health.database.status})
                </span>
              )}
              {typeof health.database?.latencyMs === 'number' && (
                <span>
                  {t('diagnostics.latency')}: {health.database.latencyMs} ms
                </span>
              )}
            </div>
          )}

          {healthUnavailable && (
            <div className="text-[11px] font-mono text-amber-200">
              {t('diagnostics.statusUnavailable')}
            </div>
          )}
        </div>

        {/* Client Error Ring Buffer */}
        <div className="p-3.5 rounded-xl bg-white/[0.03] border border-white/10 space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <span className="font-semibold text-lo-beige">
              {t('diagnostics.clientErrors')} ({errors.length})
            </span>
            {errors.length > 0 && (
              <button
                type="button"
                onClick={clearClientErrorLog}
                className="px-2.5 py-1 rounded-lg border border-white/15 text-lo-silver hover:text-white text-[11px] inline-flex items-center gap-1 cursor-pointer"
              >
                <Trash2 className="w-3 h-3" />
                {t('diagnostics.clearErrors')}
              </button>
            )}
          </div>

          {errors.length === 0 ? (
            <p className="text-[11px] text-lo-silver/75">{t('diagnostics.noErrors')}</p>
          ) : (
            <div className="space-y-1.5 max-h-48 overflow-y-auto custom-scrollbar">
              {errors.map((err) => (
                <div
                  key={err.id}
                  className="p-2 rounded-lg bg-black/30 border border-white/10 text-[11px] font-mono"
                >
                  <div className="flex items-center justify-between gap-2 text-amber-200">
                    <span>{err.type.toUpperCase()}</span>
                    <span className="text-[10px] text-lo-silver/70">
                      {err.timestamp.slice(11, 19)}
                    </span>
                  </div>
                  <div className="text-lo-beige break-words mt-0.5">{err.message}</div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
