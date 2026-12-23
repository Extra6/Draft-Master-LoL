/** Render SSR de OverlayVs + lógica de celdas: sin datos nunca se inventa un 50%. */
import assert from 'node:assert/strict';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import OverlayVs, { vsCell, vsTone, VS_MIN_RAW } from '../src/companion/OverlayVs';
import type { Champion, Role } from '../src/types';

const none = vsCell('NoExiste', 'TOP', 'TampocoExiste');
assert.equal(none.winRate, null); assert.equal(none.raw, 0); assert.equal(none.scarce, true);
assert.match(vsTone(none), /silver\/50/);
assert.ok(VS_MIN_RAW >= 10);
assert.match(vsTone({ winRate: 55, raw: 100, scarce: false }), /emerald/);
assert.match(vsTone({ winRate: 45, raw: 100, scarce: false }), /rose/);
assert.match(vsTone({ winRate: 55, raw: 5, scarce: true }), /opacity-60/);

const champ = (id?: string | null): Champion | undefined => id ? ({ id, name: id, image: `/x/${id}.png` } as unknown as Champion) : undefined;
const allies: { id: string; role: Role; isMe: boolean }[] = [
  { id: 'Aatrox', role: 'TOP', isMe: true }, { id: 'Jinx', role: 'ADC', isMe: false },
];
const html = renderToStaticMarkup(React.createElement(OverlayVs, { allies, enemyIds: ['Ornn', 'Lulu', 'Zed'], champ }));
assert.match(html, /data-testid="overlay-vs"/);
assert.match(html, /data-testid="overlay-vs-me"/);
assert.equal((html.match(/<tr/g) ?? []).length, 1 + allies.length);
assert.equal((html.match(/<td class="text-center/g) ?? []).length, allies.length * 3);
console.log('OverlayVs render OK');
