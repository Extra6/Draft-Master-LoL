import { useEffect, useState } from 'react';
import { useTranslation } from '../i18n';
import type { Role } from '../types';
import { itemIconUrl, loadItemCatalog, type ItemCatalog } from '../builds/itemCatalog';
import { ladderOrdersFor, loadLadderOrders } from '../utils/ladderOrders';
import type { OrdersEntry } from '../ladder/orders';
import { SafeImg } from './SafeImg';
import { CARD_CLASS } from './ui';

const fmtMin = (m: number) => {
  if (!Number.isFinite(m) || m < 0) return '0:00';
  const totalSec = Math.round(m * 60);
  return `${Math.floor(totalSec / 60)}:${String(totalSec % 60).padStart(2, '0')}`;
};
const SKILL_TONE: Record<string, string> = { Q: 'bg-sky-500/25 text-sky-200 border-sky-400/40', W: 'bg-emerald-500/25 text-emerald-200 border-emerald-400/40', E: 'bg-amber-500/25 text-amber-200 border-amber-400/40', R: 'bg-rose-500/25 text-rose-200 border-rose-400/40' };

/**
 * Orden de compra y de habilidades de tu campeón durante la partida, tal como lo juega Diamante 4+ (partidas reales).
 * Sin muestra suficiente muestra un aviso explícito: nunca se inventa un orden.
 */
export default function OverlayOrders({ champ, role }: { champ: string; role: Role }) {
  const [ready, setReady] = useState(false);
  const [items, setItems] = useState<ItemCatalog | null>(null);
  useEffect(() => { let on = true; loadLadderOrders().then(() => on && setReady(true)).catch(() => {}); loadItemCatalog().then((c) => on && setItems(c)).catch(() => {}); return () => { on = false; }; }, []);
  return <OrdersView entry={ready ? ladderOrdersFor(champ, role) : null} ready={ready} items={items} />;
}

/** Vista pura (sin efectos): recibe el orden ya resuelto. */
export function OrdersView({ entry: e, ready, items }: { entry: OrdersEntry | null; ready: boolean; items: ItemCatalog | null }) {
  const { t } = useTranslation();
  const icon = (id: number, size = 40) => items
    ? <SafeImg src={itemIconUrl(items.version, String(id))} alt={items.items.find((i) => String(i.id) === String(id))?.name ?? String(id)} title={items.items.find((i) => String(i.id) === String(id))?.name ?? String(id)} width={size} height={size} className="rounded border border-white/20" />
    : <span className="inline-block rounded border border-white/10 bg-white/10" style={{ width: size, height: size }} />;
  if (!e) return <div data-testid="overlay-orders-nodata" className="text-[12px] text-lo-silver/80 rounded-xl border border-white/10 bg-white/[0.03] px-3 py-2.5">{ready ? t('ovl.orders.nodata') : t('ovl.vs.loading')}</div>;
  const hasBuy = e.items.length > 0 || !!e.start;
  const hasSkills = !!(e.max || e.seq);
  if (!hasBuy && !hasSkills) return <div data-testid="overlay-orders-nodata" className="text-[12px] text-lo-silver/80 rounded-xl border border-white/10 bg-white/[0.03] px-3 py-2.5">{t('ovl.orders.nodata')}</div>;
  return (
    <div data-testid="overlay-orders" className={`${CARD_CLASS} space-y-4`}>
      {hasBuy && (
        <div data-testid="overlay-orders-buy">
          <div className="flex items-baseline justify-between"><span className="text-[11px] font-semibold uppercase tracking-[0.12em] text-lo-silver">{t('ovl.orders.buy')}</span><span className="text-[9px] text-lo-silver/60">{t('ovl.orders.n', { n: e.n })}</span></div>
          <div className="flex flex-wrap items-start gap-2 mt-2">
            {e.start && <div className="flex flex-col items-center" title={t('ovl.orders.start')}><div className="flex gap-0.5">{e.start.ids.map((id, i) => <span key={`${id}-${i}`}>{icon(id)}</span>)}</div><span className="text-[9px] text-lo-silver/60">{t('ovl.orders.startShort')}</span></div>}
            {e.items.map((i, k) => (
              <div key={i.id} className="flex flex-col items-center" title={t('ovl.orders.itemTip', { pct: i.pct, min: fmtMin(i.min) })}>
                {icon(i.id)}<span className="text-[10px] tabular-nums text-lo-silver">{k + 1}·{fmtMin(i.min)}</span>
              </div>
            ))}
          </div>
        </div>
      )}
      {hasSkills && (
        <div data-testid="overlay-orders-skills">
          <div className="text-[11px] font-semibold uppercase tracking-[0.12em] text-lo-silver">{t('ovl.orders.skills')}</div>
          {e.max && (
            <div className="flex items-center gap-1 mt-0.5" title={t('ovl.orders.maxTip', { pct: e.max.pct })}>
              <span className="text-[9px] text-lo-silver/60">{t('ovl.orders.max')}</span>
              {[...e.max.order].map((l, i) => <span key={l} className="flex items-center gap-0.5">{i > 0 && <span className="text-lo-silver/50 text-[10px]">›</span>}<span className={`inline-flex w-5 h-5 items-center justify-center rounded border text-[11px] font-bold ${SKILL_TONE[l]}`}>{l}</span></span>)}
              <span className="text-[9px] text-lo-silver/60 tabular-nums">{Math.round(e.max.pct)}%</span>
            </div>
          )}
          {e.seq && (
            <div className="flex items-center gap-0.5 mt-0.5" title={t('ovl.orders.seqTip', { pct: e.seq.pct })}>
              <span className="text-[9px] text-lo-silver/60 mr-0.5">{t('ovl.orders.levels')}</span>
              {[...e.seq.s].map((l, i) => <span key={i} className={`inline-flex w-4 h-4 items-center justify-center rounded border text-[9px] font-bold ${SKILL_TONE[l]}`}>{l}</span>)}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
