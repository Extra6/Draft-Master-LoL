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

check('ITEM_UNDO repetido (pociones) y undo de mejora (afterId componente) no duplican compras', () => {
  const o = extractOrders(raw([
    ev('ITEM_PURCHASED', 1, { itemId: 2003 }, 2000),
    ev('ITEM_PURCHASED', 1, { itemId: 2003 }, 3000),
    ev('ITEM_UNDO', 1, { beforeId: 2003, afterId: 0 }, 4000),
    ev('ITEM_UNDO', 1, { beforeId: 2003, afterId: 0 }, 5000),
    ev('ITEM_UNDO', 1, { beforeId: 2003, afterId: 0 }, 6000), // undo extra sin compra previa
    ev('ITEM_PURCHASED', 1, { itemId: 1001 }, 300000),
    ev('ITEM_PURCHASED', 1, { itemId: 3047 }, 600000),
    ev('ITEM_DESTROYED', 1, { itemId: 1001 }, 600000),
    ev('ITEM_UNDO', 1, { beforeId: 3047, afterId: 1001 }, 601000),
  ]))!;
  assert.deepEqual(o[0].b, [[300, 1001]]);
});

check('ITEM_SOLD: quita venta inicial y restaura si hay ITEM_UNDO de la venta; conserva inicio vendido en late; usa recompra tardía', () => {
  const o = extractOrders(raw([
    // Vende Doran's Blade en 0:20 y compra Doran's Shield en 0:22 → solo queda Shield en inicio
    ev('ITEM_PURCHASED', 1, { itemId: 1055 }, 5000),
    ev('ITEM_SOLD', 1, { itemId: 1055 }, 20000),
    ev('ITEM_PURCHASED', 1, { itemId: 1054 }, 22000),
    // Vende poción en 0:25 y deshace la venta en 0:27 → restaura [6, 2003]
    ev('ITEM_PURCHASED', 1, { itemId: 2003 }, 6000),
    ev('ITEM_SOLD', 1, { itemId: 2003 }, 25000),
    ev('ITEM_UNDO', 1, { beforeId: 0, afterId: 2003 }, 27000),
    // Ítem de inicio vendido a los 22:00 → sigue contando como inicio
    ev('ITEM_PURCHASED', 2, { itemId: 1055 }, 4000),
    ev('ITEM_SOLD', 2, { itemId: 1055 }, 1320000),
    // Ítem comprado a los 10:00, vendido a los 12:00 y recomprado a los 25:00 → queda minuto 25
    ev('ITEM_PURCHASED', 2, { itemId: 3047 }, 600000),
    ev('ITEM_SOLD', 2, { itemId: 3047 }, 720000),
    ev('ITEM_PURCHASED', 2, { itemId: 3047 }, 1500000),
  ]))!;
  assert.deepEqual(o[0].b, [[6, 2003], [22, 1054]]);
  assert.deepEqual(o[1].b, [[4, 1055], [1500, 3047]]);
});

check('extractOrders: descarta timestamps negativos', () => {
  const o = extractOrders(raw([
    ev('ITEM_PURCHASED', 1, { itemId: 1055 }, -5000),
    ev('ITEM_PURCHASED', 1, { itemId: 1054 }, 4000),
  ]))!;
  assert.deepEqual(o[0].b, [[4, 1054]]);
});

check('maxOrderOf: ignora dígitos fuera de 1..3 y contempla campeones atípicos (Udyr/Jayce)', () => {
  assert.equal(maxOrderOf('111112222200000'), null);
  assert.equal(maxOrderOf('111112222244444'), null); // R no reemplaza E
  assert.equal(maxOrderOf('111111' + '444444' + '22222' + '3'), null); // Udyr con 6Q/6R/5W/1E
  assert.equal(maxOrderOf('111111' + '222222' + '333333'), 'QWE'); // Jayce 6Q/6W/6E
});

check('extractSnapshot: con frameInterval !== 60000 deja marcas en null pero conserva compras y habilidades v2', () => {
  const frames = [
    { events: [ev('ITEM_PURCHASED', 3, { itemId: 1055 }, 4000), ev('SKILL_LEVEL_UP', 3, { skillSlot: 1, levelUpType: 'NORMAL' }, 15000)], participantFrames: {} },
  ];
  const s = extractSnapshot('Z', { info: { frames, frameInterval: 30000 } } as never)!;
  assert.ok(s, 'no debe devolver null si hay eventos');
  assert.equal(s.v, 2);
  assert.equal(s.s.length, 10);
  assert.ok(s.s.every((x) => x === null));
  assert.deepEqual(s.b![2], [[4, 1055]]);
  assert.equal(s.k![2], '1');
});

check('addOrders: mapeo correcto por participantId desordenado y partida corta sin marcas tardías', () => {
  const acc = newOrdersAcc();
  const base = mk(0, true);
  // Invertimos el orden de participants manteniendo participantId 1..10
  base.info!.participants = [...base.info!.participants!].reverse();
  const ords = extractOrders({ info: { frames: [{ events: [ev('ITEM_PURCHASED', 1, { itemId: 3047 }, 300000)] }] } })!;
  const used = addOrders(acc, base, ords, resolve);
  assert.equal(used, 1);
  assert.ok(acc.has('C1|TOP'));
  assert.equal(acc.has('C10|SUPPORT'), false);
});

check('compactOrders: mediana exacta con muestra pequeña par/impar y umbrales independientes por sección', () => {
  const acc = newOrdersAcc();
  for (let i = 0; i < ORDERS_MIN_N; i++) {
    const mins = i < 2 ? [10, 12][i] : 10; // n=20, para i=0..19 -> usamos un ítem raro con c=3 (15%)
    const item2 = i < 4 ? 6655 : 0; // aparece en 4/20 = 20%
    const t2 = [8, 10, 12, 20][i] ?? 0; // mediana de [8,10,12,20] = 11
    const m = mk(i, true);
    m.info!.participants![0].item0 = 3047;
    m.info!.participants![0].item1 = item2;
    const ords = extractOrders(raw([
      ev('ITEM_PURCHASED', 1, { itemId: 3047 }, mins * 60_000),
      ...(item2 ? [ev('ITEM_PURCHASED', 1, { itemId: item2 }, t2 * 60_000)] : []),
      // Solo 19 partidas tienen maxOrder y seq completos → no deben publicarse
      ...(i < ORDERS_MIN_N - 1 ? [1, 2, 3, 1, 1, 4, 1, 2, 1, 2, 2, 4, 2, 3, 3, 3, 3].map((s, k) => ev('SKILL_LEVEL_UP', 1, { skillSlot: s, levelUpType: 'NORMAL' }, 10000 + k * 1000)) : []),
    ]))!;
    addOrders(acc, m, ords, resolve);
  }
  const e = compactOrders(acc).orders['C1|TOP'];
  assert.equal(e.n, ORDERS_MIN_N);
  assert.equal(e.max, undefined, 'nMax = 19 < ORDERS_MIN_N');
  assert.equal(e.seq, undefined, 'nSeq = 19 < ORDERS_MIN_N');
  assert.equal(e.start, undefined, 'sin compras iniciales no se publica start');
  assert.deepEqual(e.items.find((x) => x.id === 6655), { id: 6655, pct: 20, min: 11 });
});

check('addOrders: excluye trinkets de ítems iniciales y resuelve compras de ítems evolucionados', () => {
  const acc = newOrdersAcc();
  for (let i = 0; i < ORDERS_MIN_N; i++) {
    const m = mk(i, true);
    m.info!.participants![0].item0 = 3042; // Muramana (evolución de Manamune 3004)
    m.info!.participants![0].item1 = 3040; // Seraph's (evolución de Archangel's 3003)
    m.info!.participants![0].item2 = 3121; // Fimbulwinter (evolución de Winter's Approach 3119)
    m.info!.participants![0].item3 = 3870; // Dream Maker (evolución de World Atlas 3865)
    const ords = extractOrders(raw([
      ev('ITEM_PURCHASED', 1, { itemId: 1055 }, 2000),
      ev('ITEM_PURCHASED', 1, { itemId: 3340 }, 3000), // Stealth Ward (trinket)
      ev('ITEM_PURCHASED', 1, { itemId: 3364 }, 4000), // Oracle Lens (trinket)
      ev('ITEM_PURCHASED', 1, { itemId: 3330 }, 5000), // Scarecrow Effigy (trinket)
      ev('ITEM_PURCHASED', 1, { itemId: 3865 }, 6000), // World Atlas
      ev('ITEM_PURCHASED', 1, { itemId: 3004 }, 10 * 60_000), // Manamune
      ev('ITEM_PURCHASED', 1, { itemId: 3003 }, 14 * 60_000), // Archangel's Staff
      ev('ITEM_PURCHASED', 1, { itemId: 3119 }, 18 * 60_000), // Winter's Approach
    ]))!;
    addOrders(acc, m, ords, resolve);
  }
  const e = compactOrders(acc).orders['C1|TOP'];
  assert.deepEqual(e.start?.ids, [1055, 3865], 'sin trinkets en start');
  assert.deepEqual(
    e.items.map((x) => [x.id, x.min]),
    [[3870, 0.1], [3042, 10], [3040, 14], [3121, 18]],
    'ítems evolucionados heredan el minuto de compra de su base',
  );
});

console.log(`\ntest_ladder_orders: ${passed}/${passed} checks passed.`);
