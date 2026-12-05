/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { AlertTriangle, RotateCcw } from 'lucide-react';
import { useTranslation, translate, readStoredLocale } from '../i18n';
import { reportClientError } from '../services/clientErrorReporter';

export interface SectionErrorBoundaryProps {
  sectionName: string;
  children: React.ReactNode;
  resetKey?: string | number | boolean;
  onReset?: () => void;
  compact?: boolean;
  fallbackTestId?: string;
}

interface SectionErrorBoundaryState {
  hasError: boolean;
  errorMessage: string;
  retryCount: number;
}

interface TypedReactComponentClass<P, S> {
  new (props: P): {
    readonly props: Readonly<P>;
    state: S;
    setState(
      updater: Partial<S> | ((prevState: Readonly<S>, props: Readonly<P>) => Partial<S> | null),
      callback?: () => void
    ): void;
  };
}

const TypedComponentBase = React.Component as unknown as TypedReactComponentClass<
  SectionErrorBoundaryProps,
  SectionErrorBoundaryState
>;

const SectionErrorFallback: React.FC<{
  sectionName: string;
  errorMessage: string;
  compact?: boolean;
  fallbackTestId?: string;
  onRetry: () => void;
}> = ({ sectionName, errorMessage, compact, fallbackTestId, onRetry }) => {
  const { t } = useTranslation();
  return (
    <div
      role="alert"
      data-testid={fallbackTestId || 'section-error-boundary'}
      className={`flex flex-col items-center justify-center text-center rounded-2xl border border-lo-red/40 bg-lo-deep/95 text-lo-beige shadow-xl ${
        compact ? 'p-4 my-2' : 'flex-1 m-4 lg:m-8 p-6 lg:p-10'
      }`}
    >
      <div className="w-11 h-11 rounded-full bg-lo-red/15 border border-lo-red/40 flex items-center justify-center mb-3 text-lo-red">
        <AlertTriangle className="w-5 h-5" />
      </div>
      <h3 className="text-sm font-bold uppercase tracking-wider text-lo-gold mb-1">
        {t('modals.errorBoundary.title', { section: sectionName })}
      </h3>
      <p className="text-xs text-lo-silver max-w-md mb-4 leading-relaxed">
        {errorMessage || t('modals.errorBoundary.fallbackMessage')}
      </p>
      <button
        type="button"
        onClick={onRetry}
        data-testid="section-error-retry"
        className="px-4 py-2 rounded-xl bg-lo-gold text-lo-deep text-xs font-bold uppercase tracking-wider hover:bg-white transition-colors flex items-center gap-1.5 cursor-pointer"
      >
        <RotateCcw className="w-3.5 h-3.5" />
        {t('common.retry')}
      </button>
    </div>
  );
};

export class SectionErrorBoundary extends TypedComponentBase {
  state: SectionErrorBoundaryState = {
    hasError: false,
    errorMessage: '',
    retryCount: 0,
  };

  static getDerivedStateFromError(error: unknown): Partial<SectionErrorBoundaryState> {
    const msg =
      error instanceof Error && error.message
        ? error.message
        : translate(readStoredLocale(), 'modals.errorBoundary.unexpected');
    return {
      hasError: true,
      errorMessage: msg,
    };
  }

  componentDidCatch(error: unknown, info: React.ErrorInfo): void {
    console.error(`[SectionErrorBoundary:${this.props.sectionName}]`, error, info?.componentStack);
    const message =
      error instanceof Error && error.message
        ? `[${this.props.sectionName}] ${error.message}`
        : `[${this.props.sectionName}] Render error`;
    reportClientError({ type: 'boundary', message });
  }

  componentDidUpdate(prevProps: SectionErrorBoundaryProps): void {
    if (this.state.hasError && prevProps.resetKey !== this.props.resetKey) {
      this.setState({ hasError: false, errorMessage: '' });
    }
  }

  private handleRetry = (): void => {
    this.setState((prev) => ({
      hasError: false,
      errorMessage: '',
      retryCount: prev.retryCount + 1,
    }));
    this.props.onReset?.();
  };

  render(): React.ReactNode {
    if (this.state.hasError) {
      return (
        <SectionErrorFallback
          sectionName={this.props.sectionName}
          errorMessage={this.state.errorMessage}
          compact={this.props.compact}
          fallbackTestId={this.props.fallbackTestId}
          onRetry={this.handleRetry}
        />
      );
    }

    return <React.Fragment key={this.state.retryCount}>{this.props.children}</React.Fragment>;
  }
}

export default SectionErrorBoundary;
