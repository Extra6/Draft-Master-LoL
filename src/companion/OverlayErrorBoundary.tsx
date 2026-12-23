/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * U9 — Error Boundary para el renderer del overlay.
 * Evita una ventana en blanco ante excepciones de render: muestra una vista compacta
 * con "Reintentar" y "Copiar informe de diagnóstico" (redactando cualquier secreto).
 */

import { Component, type ErrorInfo, type ReactNode } from 'react';
import { useTranslation } from '../i18n';
import { buildDiagnosticReport } from './diagnostics';
import { getDesktopBridge, safeGetRecentErrors } from './bridge';

/** Redacta posibles secretos (RGAPI, Bearer, riot:pass, auth=) antes de registrar o copiar. */
export function redactOverlayErrorText(input: string): string {
  return String(input || '')
    .replace(/RGAPI-[A-Za-z0-9-]+/gi, 'RGAPI-[oculto]')
    .replace(/(Authorization\s*:\s*Bearer\s+)[^\s,;"]+/gi, '$1[oculto]')
    .replace(/(Bearer\s+)[A-Za-z0-9._~+/=-]{8,}/gi, '$1[oculto]')
    .replace(/(riot:)[^\s@,;"]+/gi, '$1[oculto]')
    .replace(/((?:token|api_?key|secret|password)\s*[=:]\s*)[^\s&,;"]+/gi, '$1[oculto]')
    .slice(0, 400);
}

function OverlayErrorFallback({
  copyStatus,
  onRetry,
  onCopy,
}: {
  copyStatus: 'idle' | 'ok' | 'err';
  onRetry: () => void;
  onCopy: () => void;
}) {
  const { t } = useTranslation();
  return (
    <div
      data-testid="overlay-error-boundary"
      role="alert"
      className="min-h-screen flex items-center justify-center p-4 bg-[#0a0f18] text-lo-beige"
    >
      <div className="w-full max-w-sm rounded border border-rose-400/40 bg-rose-500/10 p-3 space-y-2 text-[11px]">
        <div className="font-bold text-rose-200 text-xs">{t('ovl.err.title')}</div>
        <p className="text-lo-silver leading-snug">{t('ovl.err.body')}</p>
        <div className="flex flex-wrap gap-2 pt-1">
          <button
            type="button"
            data-testid="overlay-error-retry"
            onClick={onRetry}
            className="px-2.5 py-1 rounded border border-lo-gold/60 bg-lo-gold/10 text-lo-gold font-bold hover:bg-lo-gold/20"
          >
            {t('ovl.err.retry')}
          </button>
          <button
            type="button"
            data-testid="overlay-error-copy"
            onClick={onCopy}
            className="px-2.5 py-1 rounded border border-white/20 bg-white/5 text-lo-beige hover:bg-white/10"
          >
            {t('ovl.err.copy')}
          </button>
        </div>
        {copyStatus !== 'idle' && (
          <div data-testid="overlay-error-copy-msg" className={`text-[10px] ${copyStatus === 'ok' ? 'text-emerald-300' : 'text-amber-300'}`}>
            {t(copyStatus === 'ok' ? 'ovl.err.copied' : 'ovl.err.copyFail')}
          </div>
        )}
      </div>
    </div>
  );
}

interface OverlayErrorBoundaryProps {
  children: ReactNode;
  /** Permite simular estado de error en pruebas SSR sin lanzar durante renderToStaticMarkup. */
  initialError?: Error | null;
  onError?: (redactedMessage: string) => void;
}

interface OverlayErrorBoundaryState {
  error: Error | null;
  copyStatus: 'idle' | 'ok' | 'err';
}

export class OverlayErrorBoundary extends Component<OverlayErrorBoundaryProps, OverlayErrorBoundaryState> {
  // Mantiene compatibilidad de tipos tanto con @types/react instalado como sin él (tsgo/CI).
  declare readonly props: Readonly<OverlayErrorBoundaryProps>;
  declare state: Readonly<OverlayErrorBoundaryState>;
  declare setState: <K extends keyof OverlayErrorBoundaryState>(
    state:
      | ((prevState: Readonly<OverlayErrorBoundaryState>, props: Readonly<OverlayErrorBoundaryProps>) => Pick<OverlayErrorBoundaryState, K> | OverlayErrorBoundaryState | null)
      | (Pick<OverlayErrorBoundaryState, K> | OverlayErrorBoundaryState | null),
    callback?: () => void,
  ) => void;

  constructor(props: OverlayErrorBoundaryProps) {
    super(props);
    this.state = {
      error: props.initialError ?? null,
      copyStatus: 'idle',
    };
  }

  static getDerivedStateFromError(error: Error): Partial<OverlayErrorBoundaryState> {
    return { error, copyStatus: 'idle' };
  }

  componentDidCatch(error: Error, info: ErrorInfo): void {
    const safeMsg = redactOverlayErrorText(`${error?.name ?? 'Error'}: ${error?.message ?? ''}`);
    const safeStack = redactOverlayErrorText((info?.componentStack ?? '').split('\n').slice(0, 4).join(' | '));
    const combined = safeStack ? `${safeMsg} [${safeStack}]` : safeMsg;
    if (this.props.onError) {
      this.props.onError(combined);
    } else if (typeof console !== 'undefined' && typeof console.error === 'function') {
      console.error('[overlay-boundary]', combined);
    }
  }

  private handleRetry = (): void => {
    this.setState({ error: null, copyStatus: 'idle' });
  };

  private handleCopy = async (): Promise<void> => {
    try {
      const bridge = getDesktopBridge();
      const recentErrors = await safeGetRecentErrors(bridge, 10);
      const errMsg = redactOverlayErrorText(this.state.error?.message ?? 'Unknown render error');
      const report = buildDiagnosticReport({
        appVersion: null,
        userAgent: typeof navigator !== 'undefined' ? navigator.userAgent : null,
        platform: typeof navigator !== 'undefined' ? navigator.platform : null,
        lcuStatus: 'UNKNOWN',
        phase: null,
        myRole: null,
        mySide: null,
        clientVersion: null,
        msSinceLastSessionEvent: null,
        update: { kind: 'idle', version: null },
        ladder: null,
        gamePatch: null,
        settings: {},
        draft: null,
        recentErrors: [`overlay-render-error: ${errMsg}`, ...recentErrors],
      });
      if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(report);
        this.setState({ copyStatus: 'ok' });
      } else {
        this.setState({ copyStatus: 'err' });
      }
    } catch {
      this.setState({ copyStatus: 'err' });
    }
  };

  render(): ReactNode {
    if (!this.state.error) return this.props.children;
    return (
      <OverlayErrorFallback
        copyStatus={this.state.copyStatus}
        onRetry={this.handleRetry}
        onCopy={() => void this.handleCopy()}
      />
    );
  }
}

export default OverlayErrorBoundary;
