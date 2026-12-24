/** Orden de compra / de habilidades: extracción desde eventos del timeline y agregación (fixtures sintéticos). */
import assert from 'node:assert/strict';
import { addOrders, compactOrders, extractOrders, maxOrderOf, newOrdersAcc, ORDERS_MIN_N } from '../src/ladder/orders';
import { extractSnapshot } from '../src/ladder/timeline';
import type { LadderMatch, LadderParticipant } from '../src/ladder/aggregate';

let passed = 0; const check = (n: string, f: () => void) => { f(); passed++; console.log(`  PASS: ${n}`); };

const ev = (type: string, participantId: number, extra: Record<string, unknown>, timestamp: number) => ({ type, participantId, timestamp, ...extra });
const raw = (events: unknown[]) => ({ info: { frameInterval: 60000, frames: [{ events }, ...Array.from({ length: 26 }, () => ({ events: [], participantFrames: {} }))] } });

check('extractOrders: compras en orden, ITEM_UNDO las quita, EVOLVE de habilidades se ignora', () => {
  const o = extractOrders(raw([
    ev('ITEM_PURCHASED', 1, { itemId: 1055 }, 3000), ev('ITEM_PURCHASED', 1, { itemId: 2003 }, 4000),
    ev('ITEM_PURCHASED', 1, { itemId: 3006 }, 600000), ev('ITEM_UNDO', 1, { beforeId: 3006, afterId: 0 }, 601000), ev('ITEM_PURCHASED', 1, { itemId: 3047 }, 650000),
    ev('SKILL_LEVEL_UP', 1, { skillSlot: 1, levelUpType: 'NORMAL' }, 20000), ev('SKILL_LEVEL_UP', 1, { skillSlot: 2, levelUpType: 'NORMAL' }, 90000),
    ev('SKILL_LEVEL_UP', 1, { skillSlot: 1, levelUpType: 'EVOLVE' }, 95000),
  ]))!;
  assert.deepEqual(o[0].b, [[3, 1055], [4, 2003], [650, 3047]]);
  assert.equal(o[0].k, '12');
  assert.equal(extractOrders({ info: { frames: [{ events: [] }] } }), null);
  assert.equal(extractOrders(null), null);
});

check('extractSnapshot: marca v2 y conserva compras/habilidades; sin eventos sigue siendo v2', () => {
  const frames = Array.from({ length: 30 }, () => ({ participantFrames: Object.fromEntries(Array.from({ length: 10 }, (_, i) => [String(i + 1), { totalGold: 500, xp: 10, minionsKilled: 5 }])), events: [] as unknown[] }));
  (frames[0].events as unknown[]).push(ev('ITEM_PURCHASED', 2, { itemId: 1056 }, 5000));
  const s = extractSnapshot('X', { info: { frames, frameInterval: 60000 } } as never)!;
  assert.equal(s.v, 2); assert.deepEqual(s.b![1], [[5, 1056]]);
  const s2 = extractSnapshot('Y', { info: { frames: frames.map((f) => ({ ...f, events: [] })), frameInterval: 60000 } } as never)!;
  assert.equal(s2.v, 2); assert.equal(s2.b, undefined);
});

check('maxOrderOf: orden de maximización Q/W/E; la R no cuenta; null si no maximizó las tres', () => {
  assert.equal(maxOrderOf('1111122222'), null);
  assert.equal(maxOrderOf('11111' + '22222' + '33333' + '444'), 'QWE');
  assert.equal(maxOrderOf('33333' + '1111' + '4' + '1' + '22222'), 'EQW');
});

const mk = (i: number, win: boolean): LadderMatch => ({
  metadata: { matchId: `M${i}` },
  info: { queueId: 420, gameDuration: 1800, participants: Array.from({ length: 10 }, (_, p) => ({
    participantId: p + 1, championId: p + 1, championName: `C${p + 1}`, teamPosition: ['TOP', 'JUNGLE', 'MIDDLE', 'BOTTOM', 'UTILITY'][p % 5], teamId: p < 5 ? 100 : 200, win: p < 5 ? win : !win,
    item0: 3047, item1: 6655, item2: 0,
  } as LadderParticipant)) },
});
const resolve = (p: LadderParticipant) => p.championName ?? null;
const ordersFor = (): ReturnType<typeof extractOrders> => extractOrders(raw(Array.from({ length: 10 }, (_, p) => [
  ev('ITEM_PURCHASED', p + 1, { itemId: 1055 }, 2000), ev('ITEM_PURCHASED', p + 1, { itemId: 3047 }, 420000), ev('ITEM_PURCHASED', p + 1, { itemId: 6655 }, 840000),
  ...[1, 2, 3, 1, 1, 4, 1, 2, 1, 2, 2, 4, 2, 3, 3, 3, 3].map((s, i) => ev('SKILL_LEVEL_UP', p + 1, { skillSlot: s, levelUpType: 'NORMAL' }, 10000 + i * 1000)),
]).flat()));

check('addOrders/compactOrders: agrega por campeón+rol, mediana por ítem, nada bajo ORDERS_MIN_N', () => {
  const acc = newOrdersAcc();
  for (let i = 0; i < ORDERS_MIN_N - 1; i++) addOrders(acc, mk(i, true), ordersFor()!, resolve);
  assert.equal(compactOrders(acc).entries, 0, 'con n < mínimo no se publica nada');
  addOrders(acc, mk(99, false), ordersFor()!, resolve);
  const { orders, entries } = compactOrders(acc);
  assert.equal(entries, 10);
  const e = orders['C1|TOP'];
  assert.equal(e.n, ORDERS_MIN_N);
  assert.equal(e.max?.order, 'QWE'); assert.equal(e.max?.pct, 100);
  assert.equal(e.seq?.s, 'QWEQQRQWQ'); assert.equal(e.seq?.pct, 100);
  assert.deepEqual(e.start?.ids, [1055]);
  assert.deepEqual(e.items.map((x) => [x.id, x.min]), [[3047, 7], [6655, 14]]);
});

check('ítems que no llegan al inventario final no aparecen', () => {
  const acc = newOrdersAcc();
  for (let i = 0; i < ORDERS_MIN_N; i++) addOrders(acc, mk(i, true), ordersFor()!, resolve);
  const ids = compactOrders(acc).orders['C1|TOP'].items.map((x) => x.id);
  assert.ok(!ids.includes(1055));
});

console.log(`\ntest_ladder_orders: ${passed}/${passed} checks passed.`);
