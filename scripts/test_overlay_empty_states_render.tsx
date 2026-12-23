/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * Pruebas SSR de estados vacíos y primera ejecución (T6) en OverlayWelcome y OverlayEmptyNotice.
 * Cubre los 6 estados pedidos en ES y EN, con data-testid estables y sin "undefined" ni "NaN".
 */

import assert from 'node:assert/strict';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { LanguageProvider, LOCALE_STORAGE_KEY, type SupportedLocale } from '../src/i18n';
import { OverlayEmptyNotice, OverlayWelcome, type OverlayEmptyKind } from '../src/companion/OverlayWelcome';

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

const render = (locale: SupportedLocale, el: React.ReactElement) =>
  withLocale(locale, () => renderToStaticMarkup(React.createElement(LanguageProvider, null, el)));

const STATES: Array<{ kind: OverlayEmptyKind; props: React.ComponentProps<typeof OverlayWelcome> }> = [
  { kind: 'closed', props: { status: 'CLIENT_CLOSED', hasAccount: false, demo: false, hasHistory: false, ladderLoaded: true, offline: false } },
  { kind: 'noAccount', props: { status: 'IN_CLIENT', hasAccount: false, demo: false, hasHistory: false, ladderLoaded: true, offline: false } },
  { kind: 'noHistory', props: { status: 'IN_CLIENT', hasAccount: true, demo: false, hasHistory: false, ladderLoaded: true, offline: false } },
  { kind: 'noLadder', props: { status: 'IN_CLIENT', hasAccount: true, demo: false, hasHistory: true, ladderLoaded: false, offline: false } },
  { kind: 'offline', props: { status: 'CLIENT_CLOSED', hasAccount: false, demo: false, hasHistory: false, ladderLoaded: true, offline: true } },
  { kind: 'demo', props: { status: 'CLIENT_CLOSED', hasAccount: false, demo: true, hasHistory: false, ladderLoaded: true, offline: false } },
];

let passed = 0;
const check = (name: string, fn: () => void) => {
  fn();
  passed++;
  console.log(`  PASS: ${name}`);
};

for (const locale of ['es', 'en'] as const) {
  for (const s of STATES) {
    check(`OverlayWelcome estado '${s.kind}' (${locale})`, () => {
      const html = render(locale, React.createElement(OverlayWelcome, s.props));
      assert.ok(html.includes('data-testid="overlay-welcome"'));
      assert.ok(html.includes(`data-testid="overlay-empty-${s.kind}"`), `falta overlay-empty-${s.kind}`);
      assert.ok(html.includes('overlay-welcome-app') && html.includes('overlay-welcome-client') && html.includes('overlay-welcome-account'));
      assert.ok(html.includes('Ctrl+Shift+O'));
      assert.ok(!html.includes('undefined') && !html.includes('NaN'));
    });

    check(`OverlayEmptyNotice '${s.kind}' (${locale})`, () => {
      const html = render(locale, React.createElement(OverlayEmptyNotice, { kind: s.kind }));
      assert.ok(html.includes(`data-testid="overlay-empty-${s.kind}"`));
      assert.ok(!html.includes('undefined') && !html.includes('NaN'));
    });
  }
}

console.log(`\ntest_overlay_empty_states_render: ${passed}/${passed} checks passed.`);
