import { useEffect, useMemo, useState } from 'react';
import { useTranslation, type TranslationKey } from '../i18n';
import type { Role } from '../types';
import { loadItemCatalog, itemIconUrl, type ItemCatalog } from './itemCatalog';
import { buildAdvice, type ItemNeed } from './buildAdvisor';
import { resolveBuildSource } from './ladderBuilds';

const PROV_STYLE = { DATA: 'text-emerald-300', READING: 'text-lo-silver' } as const;

export default function BuildAdvisorCard({ champion, role, enemies, catalog: injected, compact = false }: {
  champion: string; role: Role; enemies: string[]; catalog?: ItemCatalog; compact?: boolean;
}) {
  const { t } = useTranslation();
  const [catalog, setCatalog] = useState<ItemCatalog | null>(injected ?? null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    if (injected) { setCatalog(injected); return; }
    let on = true;
    loadItemCatalog().then((c) => { if (on) setCatalog(c); }).catch(() => { if (on) setFailed(true); });
    return () => { on = false; };
  }, [injected]);
  const advice = useMemo(() => (catalog ? buildAdvice(champion, role, enemies, catalog) : null), [catalog, champion, role, enemies.join('|')]);
  const src = useMemo(() => resolveBuildSource(champion, role, undefined, undefined, catalog), [champion, role, catalog]);
  const stateClass =
    src.state === 'DATOS' ? 'border-emerald-400/40 bg-emerald-500/10 text-emerald-200'
      : src.state === 'SIN_BUILD_FIABLE' ? 'border-rose-400/40 bg-rose-500/10 text-rose-200'
        : 'border-amber-400/40 bg-amber-500/10 text-amber-200';
  const stateLabel =
    src.state === 'DATOS' ? t('ovl.state.DATOS', { n: src.games })
      : src.state === 'MUESTRA_BAJA' ? t('ovl.state.MUESTRA_BAJA', { n: src.games })
        : src.state === 'FALLBACK' ? t('ovl.state.FALLBACK', { primary: src.sourceRole, n: src.games })
          : t('ovl.state.SIN_BUILD_FIABLE');
  const needKey = (n: ItemNeed) => `build.need.${n}` as TranslationKey;
  return (
    <div data-testid="build-advisor" className="rounded-2xl border border-white/10 bg-gradient-to-b from-white/[0.055] to-white/[0.02] p-4 space-y-3 shadow-[0_8px_24px_-12px_rgba(0,0,0,0.6)]">
      <div className="flex items-center justify-between gap-2 text-[11px] font-semibold uppercase tracking-[0.12em] text-lo-goldtext">
        <span>{t('build.title')} · {champion}{advice ? ` · ${t('build.patch', { v: advice.patch })}` : ''}</span>
        <span data-testid={`build-advisor-state-${src.state}`} className={`text-[9px] rounded border px-1.5 py-0.5 font-normal ${stateClass}`}>{stateLabel}</span>
      </div>
      {src.patchStatus.hasRecentChange && (
        <div data-testid="build-advisor-patchchange" className="text-[10px] rounded border border-sky-400/35 bg-sky-500/10 text-sky-200 px-1.5 py-0.5">
          {src.patchStatus.hasBigChange
            ? t('ovl.build.patchBig', { patches: src.patchStatus.bigPatches.join(', ') })
            : t('ovl.build.patchChange', { patches: src.patchStatus.changedPatches.join(', ') })}
          {src.patchStatus.hasOlderPatchData ? ` · ${t('ovl.build.patchOlderData')}` : ''}
        </div>
      )}
      {!advice && <div className="text-[11px] text-lo-silver">{failed ? t('build.unavailable') : t('build.loading')}</div>}
      {advice && advice.needs.length === 0 && <div className="text-[12px] text-lo-beige/85">{t('build.noNeeds')}</div>}
      {advice?.needs.map((n) => {
        const alts = advice.alternatives[n.need] ?? [];
        const shown = compact ? alts.slice(0, 1) : alts;
        return (
          <div key={n.need} data-testid={`build-need-${n.need}`} className="text-[12px] leading-snug">
            <div>
              <span className="text-lo-gold font-bold">{t(needKey(n.need))}</span>
              <span className={`ml-1 text-[9px] uppercase ${PROV_STYLE[n.provenance]}`}>[{t(n.provenance === 'DATA' ? 'coach.prov.DATA' : 'coach.prov.READING')}]</span>
              <span className="text-lo-silver"> · {n.reason}</span>
            </div>
            <div className="flex flex-wrap gap-2 mt-1">
              {shown.map((p, i) => (
                <span key={p.id} data-testid="build-item" className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded border ${i === 0 ? 'border-lo-gold/50 text-lo-beige' : 'border-white/10 text-lo-silver'}`}>
                  {catalog && <img src={itemIconUrl(catalog.version, p.id)} alt="" width={18} height={18} className="rounded" draggable={false} />}
                  {p.name}
                </span>
              ))}
            </div>
          </div>
        );
      })}
      {!compact && advice && advice.needs.length > 0 && <div className="text-[9px] text-lo-silver/70">{t('build.note')}</div>}
    </div>
  );
}
