/**
 * Test de render SSR para T1 — Honestidad de la probabilidad de victoria en OverlayWinProbCard.
 * Verifica: (a) badge "orientativo" + tooltip, (b) rango obligatorio con confidence === 'LOW',
 * (c) "Draft incompleto" con <6 picks conocidos, (d) nunca "NaN" ni valores fuera de [0,100].
 */
import assert from 'node:assert/strict';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { LanguageProvider } from '../src/i18n';
import { OverlayWinProbCard } from '../src/companion/OverlayWinProb';
import type { ProbSlot, WinProbEstimate } from '../src/engines/winProbability';

const fullBlue: ProbSlot[] = [
  { championId: 'Ornn', role: 'TOP' },
  { championId: 'Sejuani', role: 'JUNGLE' },
  { championId: 'Orianna', role: 'MID' },
  { championId: 'Jinx', role: 'ADC' },
  { championId: 'Lulu', role: 'SUPPORT' },
];
const fullRed: ProbSlot[] = [
  { championId: 'Aatrox', role: 'TOP' },
  { championId: 'LeeSin', role: 'JUNGLE' },
  { championId: 'Ahri', role: 'MID' },
  { championId: 'Kaisa', role: 'ADC' },
  { championId: 'Nautilus', role: 'SUPPORT' },
];

const render = (el: React.ReactElement) =>
  renderToStaticMarkup(React.createElement(LanguageProvider, null, el));

// 1. Draft incompleto (<6 picks conocidos) -> "Draft incompleto" + "orientativo"
const htmlIncomplete = render(
  React.createElement(OverlayWinProbCard, {
    allies: fullBlue.slice(0, 3),
    enemies: fullRed.slice(0, 2),
  }),
);
assert.ok(htmlIncomplete.includes('data-state="incomplete"'), 'expected incomplete state for 5 picks');
assert.ok(htmlIncomplete.includes('overlay-winprob-incomplete'), 'expected incomplete label');
assert.ok(htmlIncomplete.includes('overlay-winprob-indicative'), 'expected indicative badge');
assert.ok(/no supera al 50|does not beat 50/i.test(htmlIncomplete), 'expected 50% tooltip');
assert.ok(!htmlIncomplete.includes('NaN'), 'unexpected NaN');

// 2. confidence === 'LOW' -> siempre muestra rango (aunque showWinProbRange sea false)
const lowEst: WinProbEstimate = {
  probability: 0.51,
  confidence: 'LOW',
  range: [0.47, 0.55],
  reasons: ['small_edge'],
};
const htmlLow = render(
  React.createElement(OverlayWinProbCard, {
    allies: fullBlue,
    enemies: fullRed,
    estimateOverride: lowEst,
  }),
);
assert.ok(htmlLow.includes('data-state="range"'), 'expected range state when confidence=LOW');
assert.ok(htmlLow.includes('47–55'), 'expected formatted range 47–55');
assert.ok(htmlLow.includes('overlay-winprob-lowconf'), 'expected low confidence note');
assert.ok(htmlLow.includes('overlay-winprob-indicative'), 'expected indicative badge');
assert.ok(!htmlLow.includes('NaN'), 'unexpected NaN');

// 3. confidence === 'MEDIUM' -> punto + badge "orientativo"
const medEst: WinProbEstimate = {
  probability: 0.56,
  confidence: 'MEDIUM',
  range: [0.535, 0.585],
  reasons: [],
};
const htmlMed = render(
  React.createElement(OverlayWinProbCard, {
    allies: fullBlue,
    enemies: fullRed,
    estimateOverride: medEst,
  }),
);
assert.ok(htmlMed.includes('data-state="point"'), 'expected point state when confidence=MEDIUM');
assert.ok(htmlMed.includes('56 %') || htmlMed.includes('56%'), 'expected 56%');
assert.ok(htmlMed.includes('overlay-winprob-indicative'), 'expected indicative badge');
assert.ok(!htmlMed.includes('NaN'), 'unexpected NaN');

// 4. Valores extremos / NaN -> clampeados a [0,100] o fallback incompleto, nunca NaN ni negativos ni >100
const extremeEst: WinProbEstimate = {
  probability: 1.4,
  confidence: 'LOW',
  range: [-0.2, 1.5],
  reasons: ['low_patch_data'],
};
const htmlExtreme = render(
  React.createElement(OverlayWinProbCard, {
    allies: fullBlue,
    enemies: fullRed,
    estimateOverride: extremeEst,
  }),
);
assert.ok(htmlExtreme.includes('0–100'), 'expected clamped range 0–100');
assert.ok(!htmlExtreme.includes('NaN') && !htmlExtreme.includes('-20') && !htmlExtreme.includes('150'), 'unclamped output');

const nanEst: WinProbEstimate = {
  probability: Number.NaN,
  confidence: 'LOW',
  range: [Number.NaN, Number.NaN],
  reasons: ['low_patch_data'],
};
const htmlNan = render(
  React.createElement(OverlayWinProbCard, {
    allies: fullBlue,
    enemies: fullRed,
    estimateOverride: nanEst,
  }),
);
assert.ok(htmlNan.includes('data-state="incomplete"'), 'NaN estimate must fall back to incomplete');
assert.ok(!htmlNan.includes('NaN'), 'unexpected NaN');

// 5. Render real con motor (10 picks, sin override)
const htmlReal = render(
  React.createElement(OverlayWinProbCard, {
    allies: fullBlue,
    enemies: fullRed,
    patchGames: 1200,
  }),
);
assert.ok(!htmlReal.includes('NaN'), 'real render produced NaN');
assert.ok(htmlReal.includes('overlay-winprob-indicative'), 'real render missing indicative badge');
const numMatches = [...htmlReal.matchAll(/(\d+)\s*%/g)].map((m) => Number(m[1]));
assert.ok(numMatches.length > 0, 'real render should display a percentage');
for (const n of numMatches) {
  assert.ok(n >= 0 && n <= 100, `percentage out of [0,100]: ${n}`);
}

console.log('test_overlay_winprob_render: 6/6 checks passed.');
