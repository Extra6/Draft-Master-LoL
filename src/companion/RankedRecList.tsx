/** Lista de picks de la arquitectura v2 (vistas Competitiva / Personalizada). Solo presentación: no calcula estadística. */
import { memo, useMemo, useState } from 'react';
import type { Champion } from '../types';
import { useTranslation, type TranslationKey } from '../i18n';
import { CARD_CLASS, Chip, fmtSample } from './ui';
import { SafeImg } from './SafeImg';
import type { FamiliarityState, RankedItem, RecommendView } from '../recommend/types';
import type { ContextSignal } from '../recommend/draftContext';

const BAND_KEY: Record<'ROBUST' | 'MODERATE' | 'LOW', TranslationKey> = { ROBUST: 'ovl.v2.band.ROBUST', MODERATE: 'ovl.v2.band.MODERATE', LOW: 'ovl.v2.band.LOW' };
const FAM_KEY: Record<FamiliarityState, TranslationKey> = { UNKNOWN: 'ovl.v2.fam.UNKNOWN', LOW: 'ovl.v2.fam.LOW', MEDIUM: 'ovl.v2.fam.MEDIUM', HIGH: 'ovl.v2.fam.HIGH' };
const VIEW_KEY: Record<RecommendView, { label: TranslationKey; hint: TranslationKey }> = {
  competitive: { label: 'ovl.v2.view.competitive', hint: 'ovl.v2.hint.competitive' },
  personalized: { label: 'ovl.v2.view.personalized', hint: 'ovl.v2.hint.personalized' },
};
const fmtPp = (n: number) => `${n > 0 ? '+' : ''}${n.toFixed(1)}`;

function Icon({ champ, size = 24 }: { champ?: Champion; size?: number }) {
  if (!champ) return <div style={{ width: size, height: size }} className="rounded bg-white/10 border border-white/10" />;
  return <SafeImg src={champ.image} alt={champ.name} width={size} height={size} className="rounded border border-white/20" />;
}

export interface RankedRecListProps {
  testid: string;
  title: string;
  items: readonly RankedItem[];
  champ: (id: string) => Champion | undefined;
  view: RecommendView;
  onViewChange: (v: RecommendView) => void;
  collapsed: boolean;
  /** Sin `onToggle` el encabezado no es plegable (p. ej. dentro del dashboard). */
  onToggle?: () => void;
  hint?: string;
  emptyText?: string;
  /** Resuelve una búsqueda explícita (puede devolver campeones con poca evidencia). */
  search: (query: string) => RankedItem[];
  /** Evidencia contextual del draft (counters/sinergias). Opcional y SEPARADA del orden. */
  contextFor?: (championId: string) => ContextSignal | null;
}

export const RankedRecList = memo(function RankedRecList({ testid, title, items, champ, view, onViewChange, collapsed, onToggle, hint, emptyText, search, contextFor }: RankedRecListProps) {
  const { t } = useTranslation();
  const [query, setQuery] = useState('');
  const results = useMemo(() => (query.trim() ? search(query.trim()) : null), [query, search]);
  const shown = results ?? items;
  const heading = (
    <div className="mb-2 flex flex-wrap items-center justify-between gap-x-2 gap-y-1">
      {onToggle
        ? <button type="button" data-testid={`${testid}-toggle`} aria-expanded={!collapsed} onClick={onToggle} className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.12em] text-lo-silver hover:text-lo-beige"><span className="inline-block w-2">{collapsed ? '▸' : '▾'}</span>{title}<span className="rounded-full bg-white/10 px-1.5 text-[10px] font-medium text-lo-silver/80">({items.length})</span></button>
        : <span className="text-[11px] font-semibold uppercase tracking-[0.12em] text-lo-silver">{title}<span className="ml-2 rounded-full bg-white/10 px-1.5 text-[10px] font-medium text-lo-silver/80">({items.length})</span></span>}
      {!collapsed && hint && <span className="text-[9px] text-amber-300/80">{hint}</span>}
    </div>
  );
  if (collapsed) return <section data-testid={testid} className={`${CARD_CLASS} !py-3`}>{heading}</section>;
  return (
    <section data-testid={testid} className={CARD_CLASS}>
      {heading}
      <div role="tablist" aria-label={title} className="mb-1.5 flex gap-1">
        {(['competitive', 'personalized'] as const).map((v) => (
          <button key={v} type="button" role="tab" data-testid={`rec-view-${v}`} aria-selected={view === v} onClick={() => onViewChange(v)}
            className={`flex-1 min-w-0 truncate px-1 py-0.5 rounded border text-[10px] focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-lo-gold ${view === v ? 'border-lo-gold text-lo-gold bg-lo-gold/10' : 'border-white/15 text-lo-silver hover:text-white'}`}>{t(VIEW_KEY[v].label)}</button>
        ))}
      </div>
      <p data-testid="rec-view-hint" className="mb-1.5 text-[10px] leading-snug text-lo-silver/80">{t(VIEW_KEY[view].hint)}</p>
      <input data-testid="rec-search" type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder={t('ovl.v2.search.placeholder')} aria-label={t('ovl.v2.search.placeholder')}
        className="mb-2 w-full min-w-0 rounded border border-white/15 bg-black/30 px-2 py-0.5 text-[11px] text-lo-beige placeholder:text-lo-silver/50 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-lo-gold" />
      <ol className="grid gap-2" style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(136px, 1fr))' }} data-testid={testid === 'overlay-picks' ? 'overlay-recs' : undefined}>
        {shown.length === 0 && <li className="text-lo-silver text-[11px]">{results ? t('ovl.v2.search.empty') : (emptyText ?? t('overlay.rec.loading'))}</li>}
        {shown.map((it) => {
          const c = champ(it.championId);
          const e = it.estimate;
          const p = it.personal;
          const estimated = e.state === 'ESTIMATED' && e.mean !== null;
          const bandTone = e.band === 'ROBUST' ? 'good' : e.band === 'LOW' ? 'warn' : 'neutral';
          return (
            <li key={it.championId} data-testid="rec-v2-item" data-champion={it.championId} data-state={e.state} className="min-w-0 rounded-lg border border-white/10 bg-black/25 p-1.5">
              <div className="flex items-center gap-1.5 min-w-0">
                <span className="shrink-0 text-[10px] tabular-nums text-lo-silver/70" title={t('ovl.v2.pos', { n: it.position })}>#{it.position}</span>
                <Icon champ={c} />
                <span className="truncate text-[12px] font-bold text-lo-beige">{c?.name ?? it.championId}</span>
              </div>
              <div className="mt-1 flex flex-wrap items-center gap-1 text-[10px]">
                {estimated ? (
                  <>
                    <span data-testid="rec-v2-wr" className="tabular-nums font-semibold text-lo-beige" title={t('ovl.v2.wrTip')}>{((e.mean as number) * 100).toFixed(1)}%</span>
                    <Chip testid="rec-v2-band" tone={bandTone} title={t('ovl.v2.gamesTip')}>{t(BAND_KEY[e.band as 'ROBUST' | 'MODERATE' | 'LOW'])}</Chip>
                  </>
                ) : (
                  <Chip testid="rec-v2-insufficient" tone="warn" title={t('ovl.v2.gamesTip')}>{e.state === 'INSUFFICIENT' ? t('ovl.v2.insufficient') : t('ovl.v2.noData')}</Chip>
                )}
                {e.games !== null && <span className="text-lo-silver/80 tabular-nums" title={t('ovl.v2.gamesTip')}>{t('ovl.v2.games', { n: fmtSample(e.games) })}</span>}
                {it.pinned && <Chip tone="info">{t('ovl.v2.searched')}</Chip>}
              </div>
              {e.viability && (e.viability.kitDependency !== null || e.viability.convention === 'EXPERIMENTAL' || e.viability.convention === 'OCCASIONAL') && (
                <div className="mt-1 flex flex-wrap items-center gap-1 text-[10px]">
                  {e.viability.kitDependency !== null && <Chip testid="rec-v2-kitdoubt" tone="warn" title={t('ovl.v2.kitDoubtTip')}>{t('ovl.v2.kitDoubt')}</Chip>}
                  {e.viability.convention !== 'HABITUAL' && e.viability.convention !== 'UNKNOWN' && <Chip testid="rec-v2-convention" tone="neutral" title={t('ovl.v2.conventionTip')}>{t(e.viability.convention === 'OCCASIONAL' ? 'ovl.v2.conv.OCCASIONAL' : 'ovl.v2.conv.EXPERIMENTAL')}</Chip>}
                </div>
              )}
              {(() => {
                const cx = contextFor?.(it.championId);
                if (!cx || cx.coverage.possible === 0) return null;
                return (
                  <div className="mt-1 flex flex-wrap items-center gap-1 text-[10px]">
                    {cx.state === 'ESTIMATED' && cx.totalPp !== null
                      ? <Chip testid="rec-v2-ctx" tone="neutral" title={t('ovl.v2.ctxTip', { used: cx.coverage.used, possible: cx.coverage.possible })}>{t('ovl.v2.ctx', { pp: `${cx.totalPp > 0 ? '+' : ''}${cx.totalPp.toFixed(2)}` })}</Chip>
                      : <Chip testid="rec-v2-ctx-none" tone="neutral" title={t('ovl.v2.ctxNoneTip')}>{t('ovl.v2.ctxNone')}</Chip>}
                  </div>
                );
              })()}
              {p && (
                <div data-testid="rec-v2-personal" className="mt-1 flex flex-wrap items-center gap-1 text-[10px]">
                  <Chip testid="rec-v2-fam" tone={p.familiarity.state === 'UNKNOWN' ? 'neutral' : 'brand'} title={t('ovl.v2.famTip')}>
                    {t(FAM_KEY[p.familiarity.state])}{p.familiarity.level > 0 ? ` · M${p.familiarity.level}` : ''}
                  </Chip>
                  <span data-testid="rec-v2-perf" title={t('ovl.v2.perfTip')} className={p.performance.state === 'KNOWN' && p.performance.residualPp !== null ? (p.performance.residualPp >= 0.5 ? 'text-emerald-300' : p.performance.residualPp <= -0.5 ? 'text-red-300' : 'text-lo-silver') : 'text-lo-silver/80'}>
                    {p.performance.state === 'KNOWN' && p.performance.residualPp !== null
                      ? t('ovl.v2.perf.known', { pp: fmtPp(p.performance.residualPp), n: Math.round(p.performance.games) })
                      : p.performance.state === 'NO_REFERENCE' && p.performance.observedWinRate !== null
                        ? t('ovl.v2.perf.noRef', { wr: (p.performance.observedWinRate * 100).toFixed(0), n: Math.round(p.performance.games) })
                        : t('ovl.v2.perf.unknown')}
                  </span>
                </div>
              )}
            </li>
          );
        })}
      </ol>
    </section>
  );
});
