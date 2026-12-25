/** Acceso perezoso a src/data/ladderOrders.json (orden de compra y de habilidades observado). Sin datos → null; nunca se inventa un orden. */
import { isLadderDisabledByEnv } from '../engines/evidence/empiricalPolicy';
import type { OrdersEntry } from '../ladder/orders';

type Raw = { meta?: { games?: number; minN?: number }; orders?: Record<string, OrdersEntry> };
let DATA: Raw | null = null; let loading: Promise<void> | null = null;

export function loadLadderOrders(): Promise<void> {
  if (isLadderDisabledByEnv()) return Promise.resolve();
  if (!loading) loading = import('../data/ladderOrders.json').then((m) => { DATA = (m as { default: Raw }).default ?? (m as unknown as Raw); }).catch(() => { DATA = null; loading = null; });
  return loading;
}
export function setLadderOrdersForTest(d: Raw | null) { DATA = d; loading = Promise.resolve(); }
export const ladderOrdersAvailable = () => !isLadderDisabledByEnv() && Object.keys(DATA?.orders ?? {}).length > 0;
/** Orden observado de un campeón en un rol, o null si no hay muestra suficiente. */
export function ladderOrdersFor(champ: string, role: string): OrdersEntry | null {
  if (isLadderDisabledByEnv()) return null;
  return DATA?.orders?.[`${champ}|${role}`] ?? null;
}
