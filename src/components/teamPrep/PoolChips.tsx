/**
 * Pool de campeones legible: núcleo destacado con ícono, partidas y winrate; secundarios compactos;
 * el resto colapsado. La maestría es un indicador (★), no un criterio de pertenencia.
 */
import React, { useMemo, useState } from 'react';
import { ChevronDown } from 'lucide-react';
import { getChampIconUrl, handleChampIconError } from '../../services/lolService';
import { rankPoolEntries, splitPool, type RankedPoolEntry } from '../../teamPrep/poolDisplay';
import type { ChampionPoolEntry, RiotMasteryEntry } from '../../teamPrep/types';
import { useTranslation } from '../../i18n';

const TIER_STYLE: Record<string, string> = {
  SIGNATURE: 'border-lo-gold/60 bg-lo-gold/12 text-lo-gold',
  COMFORT: 'border-lo-gold/35 bg-lo-gold/8 text-lo-gold',
  FLEX: 'border-lo-blue/35 bg-lo-blue/8 text-lo-blue',
  LEARNING: 'border-white/15 bg-white/5 text-lo-silver',
  SITUATIONAL: 'border-white/10 bg-white/[0.03] text-lo-silver',
};
type TFn = ReturnType<typeof useTranslation>['t'];
function tierLabel(t: TFn, tier: string): string {
  switch (tier) {
    case 'SIGNATURE': return t('teamPrep.pool.tier.signature');
    case 'COMFORT': return t('teamPrep.pool.tier.comfort');
    case 'FLEX': return t('teamPrep.pool.tier.flex');
    case 'LEARNING': return t('teamPrep.pool.tier.learning');
    case 'SITUATIONAL': return t('teamPrep.pool.tier.situational');
    default: return tier;
  }
}

function Icon({ id, name, size }: { id: string; name: string; size: number }) {
  return (
    <img
      src={getChampIconUrl(id)}
      alt={name}
      width={size}
      height={size}
      loading="lazy"
      referrerPolicy="no-referrer"
      onError={(e) => handleChampIconError(e, id)}
      className="rounded-md object-cover shrink-0"
      style={{ width: size, height: size }}
    />
  );
}

const CoreChip: React.FC<{ r: RankedPoolEntry; name: string }> = ({ r, name }) => {
  const { t } = useTranslation();
  const wr = r.winRatePct;
  return (
    <div
      className={`flex items-center gap-2 pl-1.5 pr-2.5 py-1.5 rounded-lg border ${TIER_STYLE[r.entry.tier] ?? TIER_STYLE.SITUATIONAL}`}
      title={`${name} · ${tierLabel(t, r.entry.tier)}${r.games ? ` · ${t('teamPrep.pool.gamesCount', { n: r.games })}` : ''}${wr !== null ? ` · ${wr}% WR` : ''}${r.masteryPoints ? ` · ${t('teamPrep.pool.masteryK', { k: Math.round(r.masteryPoints / 1000) })}` : ''}`}
    >
      <Icon id={r.entry.championId} name={name} size={28} />
      <div className="leading-tight min-w-0">
        <div className="text-[12px] font-semibold text-lo-beige truncate">
          {name}
          {r.highMastery && <span className="ml-1 text-lo-gold" aria-label={t('teamPrep.pool.highMastery')}>★</span>}
        </div>
        <div className="text-[10px] text-lo-silver tabular-nums">
          {r.games > 0 ? t('teamPrep.pool.gamesShort', { n: r.games }) : tierLabel(t, r.entry.tier)}
          {wr !== null && r.games >= 3 ? <span className={wr >= 55 ? ' text-emerald-300' : wr < 45 ? ' text-red-300' : ''}> · {wr}%</span> : null}
        </div>
      </div>
    </div>
  );
};

const MiniChip: React.FC<{ r: RankedPoolEntry; name: string }> = ({ r, name }) => {
  const { t } = useTranslation();
  return (
    <span
      className="inline-flex items-center gap-1.5 pl-1 pr-2 py-0.5 rounded-md border border-white/10 bg-white/[0.03] text-[11px] text-lo-beige"
      title={`${name} · ${tierLabel(t, r.entry.tier)}${r.games ? ` · ${t('teamPrep.pool.gamesCount', { n: r.games })}` : ''}${r.masteryOnly ? ` · ${t('teamPrep.pool.masteryOnly')}` : ''}`}
    >
      <Icon id={r.entry.championId} name={name} size={18} />
      {name}
      {r.games > 0 && <span className="text-lo-silver tabular-nums">{r.games}</span>}
      {r.highMastery && <span className="text-lo-gold">★</span>}
    </span>
  );
};

export default function PoolChips({
  entries,
  masteries,
  champNameOf,
  limit = 8,
  emptyText,
}: {
  entries: ChampionPoolEntry[];
  masteries?: RiotMasteryEntry[];
  champNameOf: (id: string) => string;
  limit?: number;
  emptyText?: string;
}) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  const { core, secondary, rest } = useMemo(() => splitPool(rankPoolEntries(entries, masteries), limit), [entries, masteries, limit]);
  if (entries.length === 0) return <div className="text-[11px] text-lo-silver/70">{emptyText ?? t('teamPrep.pool.empty')}</div>;
  return (
    <div className="space-y-2">
      {core.length > 0 && (
        <div className="flex flex-wrap gap-1.5">
          {core.map((r) => <CoreChip key={r.entry.id} r={r} name={champNameOf(r.entry.championId)} />)}
        </div>
      )}
      {secondary.length > 0 && (
        <div className="flex flex-wrap gap-1">
          {secondary.map((r) => <MiniChip key={r.entry.id} r={r} name={champNameOf(r.entry.championId)} />)}
        </div>
      )}
      {rest.length > 0 && (
        <>
          <button
            type="button"
            onClick={() => setOpen((v) => !v)}
            className="inline-flex items-center gap-1 text-[11px] text-lo-silver hover:text-lo-gold"
            aria-expanded={open}
          >
            <ChevronDown className={`w-3 h-3 transition-transform ${open ? 'rotate-180' : ''}`} />
            {open ? t('teamPrep.pool.hide') : t('teamPrep.pool.showMore', { n: rest.length })}
          </button>
          {open && (
            <div className="flex flex-wrap gap-1">
              {rest.map((r) => <MiniChip key={r.entry.id} r={r} name={champNameOf(r.entry.championId)} />)}
            </div>
          )}
        </>
      )}
    </div>
  );
}
