import { useTranslation } from '../i18n';
import type { CompanionConnectionStatus } from './bridge';

/** Tarjeta de bienvenida del overlay: se ve mientras no hay draft y explica, en pasos, qué falta para empezar. */
export function OverlayWelcome({ status, hasAccount, demo }: { status: CompanionConnectionStatus; hasAccount: boolean; demo: boolean }) {
  const { t } = useTranslation();
  const clientDegraded = status === 'DEGRADED_LCU';
  const clientOk = status !== 'CLIENT_CLOSED' && !clientDegraded;
  const steps: { key: string; done: boolean; label: string }[] = [
    { key: 'app', done: true, label: t('ovl.welcome.app') },
    {
      key: 'client',
      done: clientOk,
      label: clientDegraded
        ? t('ovl.welcome.clientDegraded')
        : clientOk
        ? t('ovl.welcome.clientOk')
        : t('ovl.welcome.clientWait'),
    },
    { key: 'account', done: hasAccount, label: hasAccount ? t('ovl.welcome.accountOk') : t('ovl.welcome.accountWait') },
  ];
  return (
    <section data-testid="overlay-welcome" data-status={status} aria-label={t('ovl.welcome.title')} className="rounded-lg border border-lo-border/60 bg-lo-deep/60 p-3 space-y-2">
      <h2 className="text-[11px] font-bold uppercase tracking-wider text-lo-gold">{t('ovl.welcome.title')}</h2>
      <ol className="space-y-1">
        {steps.map((s) => (
          <li key={s.key} data-testid={`overlay-welcome-${s.key}`} data-done={s.done} className="flex items-center gap-2 text-[11px]">
            <span aria-hidden className={`inline-flex w-4 h-4 items-center justify-center rounded-full text-[9px] font-black ${s.done ? 'bg-emerald-500/80 text-black' : clientDegraded && s.key === 'client' ? 'bg-amber-400/80 text-black' : 'bg-lo-border/60 text-lo-silver'}`}>{s.done ? '✓' : clientDegraded && s.key === 'client' ? '!' : '·'}</span>
            <span className={s.done ? 'text-white' : clientDegraded && s.key === 'client' ? 'text-amber-200' : 'text-lo-silver'}>{s.label}</span>
          </li>
        ))}
      </ol>
      <p className="text-[10px] text-lo-silver leading-snug">{demo ? t('ovl.welcome.demo') : clientDegraded ? t('ovl.welcome.degradedHint') : t('ovl.welcome.hint')}</p>
      <div className="text-[10px] text-lo-silver/90 flex flex-wrap gap-x-3 gap-y-0.5">
        <span><kbd className="px-1 rounded bg-lo-border/50 text-white">Ctrl+Shift+O</kbd> {t('ovl.welcome.keyToggle')}</span>
        <span><kbd className="px-1 rounded bg-lo-border/50 text-white">Ctrl+Shift+C</kbd> {t('ovl.welcome.keyClick')}</span>
      </div>
    </section>
  );
}
