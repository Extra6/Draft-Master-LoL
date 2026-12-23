/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * U9 — Pruebas de OverlayErrorBoundary (SSR de estado de error + lógica con componente que lanza + redacción).
 */

import assert from 'node:assert/strict';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { LanguageProvider, LOCALE_STORAGE_KEY, type SupportedLocale } from '../src/i18n';
import { OverlayErrorBoundary, redactOverlayErrorText } from '../src/companion/OverlayErrorBoundary';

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

let passed = 0;
const check = (name: string, fn: () => void) => {
  fn();
  passed++;
  console.log(`  PASS: ${name}`);
};

check('redacta secretos en mensajes de error del overlay (RGAPI, Bearer, riot:, token=)', () => {
  const raw = 'Crash RGAPI-12345678-abcd-efgh-ijkl-1234567890ab Authorization: Bearer supersecret123 riot:myPass123 token=xyz999';
  const clean = redactOverlayErrorText(raw);
  assert.ok(!clean.includes('12345678-abcd'), 'RGAPI debe ocultarse');
  assert.ok(!clean.includes('supersecret123'), 'Bearer debe ocultarse');
  assert.ok(!clean.includes('myPass123'), 'riot: pass debe ocultarse');
  assert.ok(!clean.includes('xyz999'), 'token= debe ocultarse');
  assert.ok(clean.includes('[oculto]'));
});

check('SSR normal: renderiza children cuando no hay error', () => {
  const html = withLocale('es', () =>
    renderToStaticMarkup(
      React.createElement(
        LanguageProvider,
        null,
        React.createElement(OverlayErrorBoundary, null, React.createElement('div', { 'data-testid': 'ok-child' }, 'OK')),
      ),
    ),
  );
  assert.ok(html.includes('ok-child'));
  assert.ok(!html.includes('overlay-error-boundary'));
});

check('SSR estado de recuperación ES/EN: muestra Reintentar y Copiar informe sin undefined/NaN', () => {
  const htmlEs = withLocale('es', () =>
    renderToStaticMarkup(
      React.createElement(
        LanguageProvider,
        null,
        React.createElement(OverlayErrorBoundary, { initialError: new Error('boom') }, React.createElement('div', null, 'hidden')),
      ),
    ),
  );
  assert.ok(htmlEs.includes('overlay-error-boundary'));
  assert.ok(htmlEs.includes('overlay-error-retry'));
  assert.ok(htmlEs.includes('overlay-error-copy'));
  assert.ok(htmlEs.includes('Reintentar'));
  assert.ok(htmlEs.includes('Copiar informe de diagnóstico'));
  assert.ok(!htmlEs.includes('hidden'));
  assert.ok(!htmlEs.includes('undefined') && !htmlEs.includes('NaN'));

  const htmlEn = withLocale('en', () =>
    renderToStaticMarkup(
      React.createElement(
        LanguageProvider,
        null,
        React.createElement(OverlayErrorBoundary, { initialError: new Error('boom') }, React.createElement('div', null, 'hidden')),
      ),
    ),
  );
  assert.ok(htmlEn.includes('Retry'));
  assert.ok(htmlEn.includes('Copy diagnostic report'));
  assert.ok(!htmlEn.includes('undefined') && !htmlEn.includes('NaN'));
});

check('lógica de ciclo de vida: getDerivedStateFromError y componentDidCatch con redacción', () => {
  const boom = new Error('render fail RGAPI-deadbeef-1111-2222-3333-444455556666');
  const derived = OverlayErrorBoundary.getDerivedStateFromError(boom);
  assert.equal(derived.error, boom);
  assert.equal(derived.copyStatus, 'idle');

  let logged = '';
  const inst = new OverlayErrorBoundary({
    children: null,
    onError: (msg) => { logged = msg; },
  });
  (inst.componentDidCatch as (e: Error, info: { componentStack: string }) => void)(boom, { componentStack: '\n    in BrokenPanel\n    in OverlayApp' });
  assert.ok(logged.includes('render fail'));
  assert.ok(!logged.includes('deadbeef-1111'), 'componentDidCatch debe redactar secretos');
  assert.ok(logged.includes('BrokenPanel'));
});

console.log(`\ntest_overlay_error_boundary: ${passed}/${passed} checks passed.`);
