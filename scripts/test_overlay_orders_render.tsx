/** Render SSR de OrdersView: con datos muestra compra y habilidades; sin datos un aviso explícito (nunca un orden inventado). */
import assert from 'node:assert/strict';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { OrdersView } from '../src/companion/OverlayOrders';
import type { OrdersEntry } from '../src/ladder/orders';

const entry: OrdersEntry = { n: 120, max: { order: 'QEW', pct: 61.5 }, seq: { s: 'QWEQQRQWQ', pct: 18 }, start: { ids: [1055, 2003], pct: 70 },
  items: [{ id: 3047, pct: 80, min: 6.5 }, { id: 6655, pct: 55, min: 11.2 }] };
const html = renderToStaticMarkup(React.createElement(OrdersView, { entry, ready: true, items: { version: '16.24.1', items: [{ id: 3047, name: 'Plated Steelcaps' }] } as never }));
assert.match(html, /data-testid="overlay-orders"/);
assert.match(html, /data-testid="overlay-orders-buy"/); assert.match(html, /data-testid="overlay-orders-skills"/);
assert.match(html, /6:30/, 'mediana 6,5 min = 6:30'); assert.match(html, /11:12/);
assert.match(html, /Plated Steelcaps/);
assert.equal((html.match(/>Q</g) ?? []).length >= 2, true);
const empty = renderToStaticMarkup(React.createElement(OrdersView, { entry: null, ready: true, items: null }));
assert.match(empty, /data-testid="overlay-orders-nodata"/); assert.ok(!/overlay-orders-buy/.test(empty));
const loading = renderToStaticMarkup(React.createElement(OrdersView, { entry: null, ready: false, items: null }));
assert.match(loading, /overlay-orders-nodata/);
const emptyEntry = renderToStaticMarkup(React.createElement(OrdersView, { entry: { n: 20, items: [] }, ready: true, items: null }));
assert.match(emptyEntry, /data-testid="overlay-orders-nodata"/, 'entrada con n>=20 pero sin ítems ni habilidades debe mostrar aviso');
const startOnly = renderToStaticMarkup(React.createElement(OrdersView, { entry: { n: 20, start: { ids: [1055, 2003], pct: 80 }, items: [] }, ready: true, items: null }));
assert.match(startOnly, /data-testid="overlay-orders-buy"/, 'ítems iniciales deben mostrarse aunque no haya ítems finales >=15%');
assert.ok(!/data-testid="overlay-orders-nodata"/.test(startOnly));

import { vsCell, VS_MIN_RAW } from '../src/companion/OverlayVs';
import { setLadderRelationsForTest } from '../src/utils/ladderRelations';
setLadderRelationsForTest({ meta: { entries: 0 }, relations: {} }, null);
assert.deepEqual(vsCell('Ahri', 'MID', 'Zed'), { winRate: null, raw: 0, scarce: true }, 'sin datos nunca devuelve 50%');
setLadderRelationsForTest({ meta: { entries: 1 }, relations: { 'Ahri|MID': { E: { MID: [['Zed', VS_MIN_RAW - 1, 10, VS_MIN_RAW - 1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0]] }, A: {} } } }, null);
assert.equal(vsCell('Ahri', 'MID', 'Zed').scarce, true, 'bajo VS_MIN_RAW queda atenuado');
console.log('OverlayOrders render OK');
