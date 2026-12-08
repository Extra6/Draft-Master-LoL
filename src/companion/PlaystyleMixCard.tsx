import { useMemo } from 'react';
import { useTranslation, type TranslationKey } from '../i18n';
import type { Champion } from '../types';
import { OFFICIAL_173_CHAMPIONS } from '../utils/officialChampionsData';
import type { HistoryEntry } from './historyStore';
import { computePlaystyleMix, type DamageKind, type RangeKind } from './playstyleMix';

const CLASS_COLORS: Record<string, string> = {
  Mage: 'bg-sky-400',
  Assassin: 'bg-rose-400',
  Fighter: 'bg-amber-400',
  Tank: 'bg-emerald-400',
  Marksman: 'bg-orange-400',
  Support: 'bg-teal-300',
};

const DMG_COLORS: Record<DamageKind, string> = {
  AD: 'bg-orange-400',
  AP: 'bg-sky-400',
  MIXED: 'bg-violet-400',
};

const RANGE_COLORS: Record<RangeKind, string> = {
  MELEE: 'bg-amber-400',
  RANGED: 'bg-emerald-400',
};

function BarRow({
  label,
  pct,
  games,
  winRate,
  barClass,
}: {
  key?: string;
  label: string;
  pct: number;
  games: number;
  winRate: number;
  barClass: string;
}) {
  const { t } = useTranslation();
  const wrPct = Math.round(winRate * 100);
  return (
    <div className="space-y-1">
      <div className="flex items-center justify-between gap-2 text-xs">
        <span className="text-lo-beige font-medium truncate">{label}</span>
        <span className="text-lo-silver tabular-nums whitespace-nowrap shrink-0">
          {pct}% · {t('mix.gamesWr', { n: games, wr: wrPct })}
        </span>
      </div>
      <div className="h-2 w-full rounded bg-white/10 overflow-hidden">
        <div className={`h-full ${barClass} transition-transform`} style={{ width: `${Math.max(0, Math.min(100, pct))}%` }} />
      </div>
    </div>
  );
}

export function PlaystyleMixCard({
  entries,
  champs,
}: {
  entries: HistoryEntry[];
  champs: Map<string, Champion>;
}) {
  const { t } = useTranslation();
  const catalog = champs.size > 0 ? champs : OFFICIAL_173_CHAMPIONS;
  const mix = useMemo(() => computePlaystyleMix(entries, catalog), [entries, catalog]);

  const classLabel = (tag: string) => {
    const known = ['Mage', 'Assassin', 'Fighter', 'Tank', 'Marksman', 'Support'];
    return known.includes(tag) ? t(`mix.class.${tag}` as TranslationKey) : tag;
  };

  return (
    <section
      className="rounded-lg border border-white/10 bg-black/30 p-3 space-y-3"
      data-testid="hist-mix"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-xs font-bold text-lo-gold uppercase">{t('mix.title')}</h3>
        <div className="text-[11px] text-lo-silver tabular-nums">
          <span>{t('mix.sample', { n: mix.sample })}</span>
          {mix.unknown > 0 && (
            <>
              <span aria-hidden="true"> · </span>
              <span className="text-amber-300" data-testid="hist-mix-unknown">
                {t('mix.unknown', { n: mix.unknown })}
              </span>
            </>
          )}
        </div>
      </div>

      {mix.total === 0 || (mix.classes.sample === 0 && mix.damage.sample === 0 && mix.range.sample === 0) ? (
        <div className="text-xs text-lo-silver/80">{t('mix.noData')}</div>
      ) : (
        <div className="grid md:grid-cols-3 gap-4">
          <div className="space-y-2">
            <div className="text-[11px] font-bold uppercase text-lo-silver">{t('mix.section.primary')}</div>
            {mix.classes.top.length === 0 ? (
              <div className="text-xs text-lo-silver/70">—</div>
            ) : (
              <div className="space-y-2">
                {mix.classes.top.map((c) => (
                  <BarRow
                    key={c.tag}
                    label={classLabel(c.tag)}
                    pct={c.pct}
                    games={c.games}
                    winRate={c.winRate}
                    barClass={CLASS_COLORS[c.tag] ?? 'bg-lo-gold'}
                  />
                ))}
              </div>
            )}
            {mix.classes.secondary.length > 0 && (
              <div className="pt-1 border-t border-white/10 space-y-1">
                <div className="text-[10px] uppercase text-lo-silver/80">{t('mix.section.secondary')}</div>
                <div className="flex flex-wrap gap-x-3 gap-y-1 text-[11px] text-lo-silver tabular-nums">
                  {mix.classes.secondary.slice(0, 4).map((s) => (
                    <span key={s.tag}>
                      {classLabel(s.tag)} {s.pct}% ({Math.round(s.winRate * 100)}%)
                    </span>
                  ))}
                </div>
              </div>
            )}
          </div>

          <div className="space-y-2">
            <div className="text-[11px] font-bold uppercase text-lo-silver">{t('mix.section.damage')}</div>
            <div className="space-y-2">
              {mix.damage.buckets.map((b) => (
                <BarRow
                  key={b.key}
                  label={t(`mix.dmg.${b.key}` as TranslationKey)}
                  pct={b.pct}
                  games={b.games}
                  winRate={b.winRate}
                  barClass={DMG_COLORS[b.key]}
                />
              ))}
            </div>
          </div>

          <div className="space-y-2">
            <div className="text-[11px] font-bold uppercase text-lo-silver">{t('mix.section.range')}</div>
            <div className="space-y-2">
              {mix.range.buckets.map((b) => (
                <BarRow
                  key={b.key}
                  label={t(`mix.range.${b.key}` as TranslationKey)}
                  pct={b.pct}
                  games={b.games}
                  winRate={b.winRate}
                  barClass={RANGE_COLORS[b.key]}
                />
              ))}
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
