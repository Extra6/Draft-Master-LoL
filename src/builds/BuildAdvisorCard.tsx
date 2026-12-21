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
  const src = useMemo(() => resolveBuildSource(champion, role), [champion, role]);
  const needKey = (n: ItemNeed) => `build.need.${n}` as TranslationKey;
  return (
    <div data-testid="build-advisor" className="rounded-xl border border-lo-gold/25 bg-black/30 p-3 space-y-2">
      <div className="text-[10px] font-mono uppercase text-lo-gold font-bold">
        {t('build.title')} · {champion}{advice ? ` · ${t('build.patch', { v: advice.patch })}` : ''}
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
      {advice && advice.needs.length === 0 && <div className="text-[11px] text-lo-beige/85">{t('build.noNeeds')}</div>}
      {advice?.needs.map((n) => {
        const alts = advice.alternatives[n.need] ?? [];
        const shown = compact ? alts.slice(0, 1) : alts;
        return (
          <div key={n.need} data-testid={`build-need-${n.need}`} className="text-[11px] leading-snug">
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
