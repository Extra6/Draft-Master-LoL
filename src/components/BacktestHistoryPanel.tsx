/**
 * Historial de precisión del motor (backtest sin fuga con partidas reales Diamante 4+), para mostrar con honestidad cuánto predice.
 */
import React from 'react';
import { useTranslation } from '../i18n';
import { backtestRows, backtestVerdict } from '../utils/backtestHistory';

const pct = (v: number, d = 1) => `${(v * 100).toFixed(d)}%`;

export function BacktestHistoryPanel() {
  const { t } = useTranslation();
  const rows = backtestRows();
  const last = rows[rows.length - 1];
  const verdict = backtestVerdict(last);
  return (
    <details data-testid="backtest-history" className="pt-2 border-t border-white/10 text-[10px] text-lo-silver/75">
      <summary className="cursor-pointer uppercase tracking-widest text-[9px] text-lo-silver/75">{t('backtest.title')}</summary>
      {!last ? (
        <div className="mt-1">{t('backtest.empty')}</div>
      ) : (
        <div className="mt-1 space-y-1">
          <div data-testid="backtest-verdict" className={verdict === 'ABOVE_CHANCE' ? 'text-emerald-300/90' : 'text-amber-300/90'}>
            {t(`backtest.verdict.${verdict}` as 'backtest.verdict.INDISTINGUISHABLE')}
          </div>
          <ul className="space-y-0.5 font-mono tabular-nums">
            {[...rows].reverse().slice(0, 6).map((r) => (
              <li key={r.date}>
                {r.date} · {pct(r.accuracy)} ±{pct(r.ci95)} · {t('backtest.sample', { n: r.testMatches.toLocaleString() })}
              </li>
            ))}
          </ul>
          <div>{t('backtest.note')}</div>
        </div>
      )}
    </details>
  );
}
