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
console.log('OverlayOrders render OK');
