import { useTranslation } from '../i18n';
import type { CompanionConnectionStatus } from './bridge';

export type OverlayEmptyKind = 'closed' | 'noAccount' | 'noHistory' | 'noLadder' | 'offline' | 'demo';

const EMPTY_STYLE: Record<OverlayEmptyKind, { border: string; bg: string; title: string }> = {
  closed: { border: 'border-lo-border/60', bg: 'bg-lo-deep/60', title: 'text-lo-gold' },
  noAccount: { border: 'border-amber-400/40', bg: 'bg-amber-500/10', title: 'text-amber-200' },
  noHistory: { border: 'border-sky-400/30', bg: 'bg-sky-500/10', title: 'text-sky-200' },
  noLadder: { border: 'border-amber-400/40', bg: 'bg-amber-500/10', title: 'text-amber-200' },
  offline: { border: 'border-red-400/40', bg: 'bg-red-500/10', title: 'text-red-200' },
  demo: { border: 'border-sky-400/30', bg: 'bg-sky-500/10', title: 'text-sky-200' },
};

/** Aviso compacto de estado vacío (1–2 líneas: qué falta y cómo resolverlo, sin números inventados). */
export function OverlayEmptyNotice({ kind }: { kind: OverlayEmptyKind }) {
  const { t } = useTranslation();
  const s = EMPTY_STYLE[kind];
  return (
    <div data-testid={`overlay-empty-${kind}`} role="status" className={`rounded border ${s.border} ${s.bg} px-2.5 py-1.5 text-[10px] leading-snug`}>
      <span className={`font-bold ${s.title}`}>{t(`ovl.empty.${kind}.title` as 'ovl.empty.closed.title')}</span>
      {' — '}
      <span className="text-lo-silver">{t(`ovl.empty.${kind}.fix` as 'ovl.empty.closed.fix')}</span>
    </div>
  );
}

export interface OverlayWelcomeProps {
  status: CompanionConnectionStatus;
  hasAccount: boolean;
  demo: boolean;
  hasHistory?: boolean;
  ladderLoaded?: boolean;
  offline?: boolean;
}

/** Tarjeta de bienvenida del overlay: explica los pasos para empezar y el estado vacío concreto (sin listas mudas). */
export function OverlayWelcome({
  status,
  hasAccount,
  demo,
  hasHistory = true,
  ladderLoaded = true,
  offline = false,
}: OverlayWelcomeProps) {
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

  // Prioridad clara del estado vacío principal (un solo bloque compacto para respetar 480×820 sin scroll).
  const primaryEmpty: OverlayEmptyKind | null = demo
    ? 'demo'
    : offline
    ? 'offline'
    : !clientOk && !clientDegraded
    ? 'closed'
    : clientOk && !hasAccount
    ? 'noAccount'
    : !ladderLoaded
    ? 'noLadder'
    : hasAccount && !hasHistory
    ? 'noHistory'
    : null;

  return (
    <section data-testid="overlay-welcome" data-status={status} data-empty={primaryEmpty ?? 'ready'} aria-label={t('ovl.welcome.title')} className="rounded-lg border border-lo-border/60 bg-lo-deep/60 p-3 space-y-2">
      <h2 className="text-[11px] font-bold uppercase tracking-wider text-lo-gold">{t('ovl.welcome.title')}</h2>
      <ol className="space-y-1">
        {steps.map((s) => (
          <li key={s.key} data-testid={`overlay-welcome-${s.key}`} data-done={s.done} className="flex items-center gap-2 text-[11px]">
            <span aria-hidden className={`inline-flex w-4 h-4 items-center justify-center rounded-full text-[9px] font-black ${s.done ? 'bg-emerald-500/80 text-black' : clientDegraded && s.key === 'client' ? 'bg-amber-400/80 text-black' : 'bg-lo-border/60 text-lo-silver'}`}>{s.done ? '✓' : clientDegraded && s.key === 'client' ? '!' : '·'}</span>
            <span className={s.done ? 'text-white' : clientDegraded && s.key === 'client' ? 'text-amber-200' : 'text-lo-silver'}>{s.label}</span>
          </li>
        ))}
      </ol>
      {primaryEmpty && <OverlayEmptyNotice kind={primaryEmpty} />}
      {!demo && !offline && clientOk && !ladderLoaded && primaryEmpty !== 'noLadder' && <OverlayEmptyNotice kind="noLadder" />}
      <p className="text-[10px] text-lo-silver leading-snug">{demo ? t('ovl.welcome.demo') : clientDegraded ? t('ovl.welcome.degradedHint') : t('ovl.welcome.hint')}</p>
      <div className="text-[10px] text-lo-silver/90 flex flex-wrap gap-x-3 gap-y-0.5">
        <span><kbd className="px-1 rounded bg-lo-border/50 text-white">Ctrl+Shift+O</kbd> {t('ovl.welcome.keyToggle')}</span>
        <span><kbd className="px-1 rounded bg-lo-border/50 text-white">Ctrl+Shift+C</kbd> {t('ovl.welcome.keyClick')}</span>
      </div>
    </section>
  );
}
