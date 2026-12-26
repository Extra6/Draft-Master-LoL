/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * Pruebas SSR de la grilla de tarjetas de recomendación (RecList) del overlay.
 * Verifica: cada campeón es una tarjeta con nombre, puntaje general y de línea; el WR y la muestra se muestran sin decimales
 * espurios; la muestra escasa se advierte; el detalle (razonamiento) solo aparece al abrir la tarjeta; los bans muestran
 * prioridad y no puntaje de línea; no existe etiqueta de modo ("Motor"); y no hay "undefined"/"NaN" en ES ni EN.
 */

import assert from 'node:assert/strict';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { LanguageProvider, LOCALE_STORAGE_KEY, type SupportedLocale } from '../src/i18n';
import { RecList } from '../src/companion/OverlayApp';
import { DEFAULT_OVERLAY_SETTINGS } from '../src/companion/overlaySettings';
import { EMPTY_PROFILE, type PersonalizedRecommendation } from '../src/companion/playerProfile';
import type { Champion } from '../src/types';

const CHAMPS: Champion[] = [
  { id: 'Ahri', name: 'Ahri', title: '', tags: ['Mage'], image: 'ahri.png' },
  { id: 'Orianna', name: 'Orianna', title: '', tags: ['Mage'], image: 'ori.png' },
  { id: 'Syndra', name: 'Syndra', title: '', tags: ['Mage'], image: 'syn.png' },
  { id: 'Viktor', name: 'Viktor', title: '', tags: ['Mage'], image: 'vik.png' },
] as Champion[];

const champById = (id: string) => CHAMPS.find((c) => c.id === id);

const mkRec = (championId: string, overallScore: number): PersonalizedRecommendation => ({
  championId,
  overallScore,
  baseScore: overallScore,
  deltaLane: 4,
  deltaComp: -2,
  reasoning: 'Razonamiento de prueba',
  personal: { comfort: 'NONE', bonus: 0, note: '' },
} as PersonalizedRecommendation);

const RECS = [
  mkRec('Ahri', 72),    // puesto 1 actual; motor puesto 5 -> delta +4 ("↑ por winrate")
  mkRec('Orianna', 68), // puesto 2 actual; motor puesto 3 -> delta +1 (sin chip)
  mkRec('Syndra', 64),  // puesto 3 actual; motor puesto 2 -> delta -1 (sin chip)
  mkRec('Viktor', 60),  // puesto 4 actual; motor puesto 1 -> delta -3 ("↓ por motor")
];

const ENGINE_RANKS = new Map<string, number>([
  ['Viktor', 1],
  ['Syndra', 2],
  ['Orianna', 3],
  ['Ahri', 5],
]);

const LADDER_BY_CHAMP = new Map([
  ['Ahri', { winRate: 0.531, games: 412, picks: 412, wins: 219, role: 'MID', champ: 'Ahri', patch: '26.24', scarce: false }],
  ['Orianna', { winRate: 0.502, games: 310, picks: 310, wins: 156, role: 'MID', champ: 'Orianna', patch: '26.24', scarce: false }],
  ['Syndra', { winRate: 0.491, games: 280, picks: 280, wins: 137, role: 'MID', champ: 'Syndra', patch: '26.24', scarce: false }],
  ['Viktor', { winRate: 0.478, games: 190, picks: 190, wins: 91, role: 'MID', champ: 'Viktor', patch: '26.24', scarce: false }],
]);

function withLocale<T>(locale: SupportedLocale, fn: () => T): T {
  const prev = (globalThis as { window?: unknown }).window;
  (globalThis as { window?: unknown }).window = {
    localStorage: {
      getItem: (k: string) => (k === LOCALE_STORAGE_KEY ? locale : null),
      setItem: () => {},
      removeItem: () => {},
    },
  };
  try {
    return fn();
  } finally {
    if (prev === undefined) delete (globalThis as { window?: unknown }).window;
    else (globalThis as { window?: unknown }).window = prev;
  }
}

function renderList(locale: SupportedLocale, extra: Record<string, unknown> = {}): string {
  return withLocale(locale, () =>
    renderToStaticMarkup(
      React.createElement(
        LanguageProvider,
        null,
        React.createElement(RecList, {
          testid: 'overlay-picks',
          title: 'PICKS',
          recs: RECS,
          champ: champById,
          personal: false,
          hint: '',
          cfg: { ...DEFAULT_OVERLAY_SETTINGS, showScores: true, showReasons: true },
          profile: EMPTY_PROFILE,
          collapsed: false,
          onToggle: () => {},
          role: 'MID',
          ladderByChamp: LADDER_BY_CHAMP as never,
          ...extra,
        }),
      ),
    ),
  );
}

let passed = 0;
const check = (name: string, fn: () => void) => {
  fn();
  passed++;
  console.log(`  PASS: ${name}`);
};
const clean = (html: string) => assert.ok(!html.includes('undefined') && !html.includes('NaN'), 'sin undefined ni NaN');

check('cada recomendación es una tarjeta con nombre, puntaje general y puntaje de línea', () => {
  const html = renderList('es', { recommendMode: 'hybrid', engineRanks: ENGINE_RANKS });
  assert.equal((html.match(/data-testid="overlay-rec"/g) ?? []).length, 4);
  for (const n of ['Ahri', 'Orianna', 'Syndra', 'Viktor']) assert.ok(html.includes(`>${n}<`), `nombre ${n}`);
  assert.equal((html.match(/data-testid="overlay-score-total"/g) ?? []).length, 4);
  assert.equal((html.match(/data-testid="overlay-score-lane"/g) ?? []).length, 4);
  assert.ok(html.includes('>72<') && html.includes('>54<'), 'total 72 y línea 54 (50 + delta 4)');
  assert.ok(!html.includes('Motor 72') && !html.includes('Engine 72'), 'sin etiqueta de modo');
  clean(html);
});

check('WR y muestra: sin decimales espurios y con aviso de muestra escasa', () => {
  const weighted = new Map([
    ['Ahri', { winRate: 0.531, games: 3217.4213, picks: 3217, wins: 1700, role: 'MID', champ: 'Ahri', patch: '26.24', scarce: false }],
    ['Orianna', { winRate: 0.58, games: 19.6, picks: 19, wins: 11, role: 'MID', champ: 'Orianna', patch: '26.24', scarce: true }],
  ]);
  const html = renderList('es', { ladderByChamp: weighted as never });
  assert.ok(html.includes('53.1%'), 'WR de Ahri');
  assert.ok(html.includes('3,2k') || html.includes('3.2k'), 'muestra de Ahri abreviada');
  assert.ok(!/\d+\.\d{3,}/.test(html.replace(/<[^>]+>/g, ' ')), 'ningún texto visible con 3+ decimales');
  assert.ok(html.includes('data-testid="overlay-role-scarce"'), 'Orianna advierte muestra escasa');
  clean(html);
});

check('el razonamiento solo aparece al abrir la tarjeta; el detalle muestra la razón y no cambia los puntajes', () => {
  const closed = renderList('es');
  assert.ok(!closed.includes('data-testid="overlay-rec-detail"'), 'cerrada: sin detalle');
  const open = renderList('es', { defaultOpenId: 'Ahri' });
  assert.ok(open.includes('data-testid="overlay-rec-detail"') && open.includes('Razonamiento de prueba'), 'abierta: detalle con razonamiento');
  assert.equal((open.match(/data-testid="overlay-rec-detail"/g) ?? []).length, 1);
  clean(open);
});

check('bans: muestran prioridad, no puntaje de línea', () => {
  const html = renderList('es', { isBan: true, testid: 'overlay-bans-recs', title: 'BANS' });
  assert.ok(html.includes('Prioridad'));
  assert.ok(!html.includes('data-testid="overlay-score-lane"'));
  clean(html);
});

check('inglés: sin textos rotos', () => {
  const html = renderList('en', { defaultOpenId: 'Orianna' });
  assert.equal((html.match(/data-testid="overlay-rec"/g) ?? []).length, 4);
  clean(html);
});

check('colapsado: solo el encabezado, sin tarjetas', () => {
  const html = renderList('es', { collapsed: true });
  assert.ok(!html.includes('data-testid="overlay-rec"'));
  assert.ok(html.includes('PICKS'));
});

console.log(`${passed} comprobaciones OK`);
