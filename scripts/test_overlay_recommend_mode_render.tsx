/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * Pruebas SSR de coherencia visual por modo de recomendación en RecList (T1).
 * Verifica:
 * 1) En modo 'engine' (y omitido) el markup es idéntico al histórico (sin shift ni prefijo "Motor ").
 * 2) En 'hybrid' / 'winrate' el chip de WR se destaca, el score numérico lleva "Motor {s}"/"Engine {s}"
 *    y aparecen "↑ por winrate" / "↓ por motor" (con tooltip) cuando el puesto difiere >= 3 del motor.
 * 3) Sin "undefined" ni "NaN" en ES y EN.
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
          cfg: { ...DEFAULT_OVERLAY_SETTINGS, compact: false, showScores: true, showReasons: true },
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

check('modo engine === omitido (markup idéntico, sin indicadores de cambio ni prefijo Motor)', () => {
  const omitted = renderList('es');
  const engine = renderList('es', { recommendMode: 'engine', engineRanks: ENGINE_RANKS });
  assert.equal(engine, omitted);
  assert.ok(!engine.includes('overlay-mode-shift'));
  assert.ok(!engine.includes('Motor 72'));
  assert.ok(!engine.includes('undefined') && !engine.includes('NaN'));
});

check('modo hybrid ES: destaca WR, muestra Motor {s}, ↑ por winrate y ↓ por motor con tooltip', () => {
  const html = renderList('es', { recommendMode: 'hybrid', engineRanks: ENGINE_RANKS });
  assert.ok(html.includes('overlay-role-wr'));
  assert.ok(html.includes('bg-emerald-500/15'), 'WR >= 50% destacado');
  assert.ok(html.includes('bg-red-500/15'), 'WR < 50% destacado');
  assert.ok(html.includes('Motor 72'));
  assert.ok(html.includes('Motor 60'));
  assert.ok(html.includes('↑ por winrate'));
  assert.ok(html.includes('↓ por motor'));
  assert.ok(html.includes('Subió 4'));
  assert.ok(html.includes('Bajó 3'));
  assert.equal((html.match(/data-testid="overlay-mode-shift"/g) ?? []).length, 2, 'solo >= 3 puestos');
  assert.ok(!html.includes('undefined') && !html.includes('NaN'));
});

check('modo winrate EN: textos en inglés, sin undefined ni NaN', () => {
  const html = renderList('en', { recommendMode: 'winrate', engineRanks: ENGINE_RANKS });
  assert.ok(html.includes('Engine 72'));
  assert.ok(html.includes('↑ by win rate'));
  assert.ok(html.includes('↓ by engine'));
  assert.ok(html.includes('Moved up 4'));
  assert.ok(html.includes('Moved down 3'));
  assert.ok(!html.includes('undefined') && !html.includes('NaN'));
});

check('modo hybrid compact: etiqueta Motor {s} y sin undefined/NaN', () => {
  const html = withLocale('es', () =>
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
          cfg: { ...DEFAULT_OVERLAY_SETTINGS, compact: true, showScores: true },
          profile: EMPTY_PROFILE,
          collapsed: false,
          onToggle: () => {},
          role: 'MID',
          ladderByChamp: LADDER_BY_CHAMP as never,
          recommendMode: 'hybrid',
          engineRanks: ENGINE_RANKS,
        }),
      ),
    ),
  );
  assert.ok(html.includes('Motor 72'));
  assert.ok(!html.includes('undefined') && !html.includes('NaN'));
});

check('U5 hybrid: desplazamiento >= 3 muestra WR + n, puesto #1 evita penalización negativa y <30 avisa muestra baja', () => {
  const negRecs: PersonalizedRecommendation[] = [
    {
      ...mkRec('Ahri', 72),
      causalReasons: [{ id: 'LANE_VALUE', points: -3, evidence: 'matchup desfavorable', label: 'Mal contra el rival de línea', direction: 'NEGATIVE' }],
    } as PersonalizedRecommendation,
    {
      ...mkRec('Orianna', 68),
      causalReasons: [{ id: 'COMP_VALUE', points: 2, evidence: 'control en área', label: 'Aporta control en área', direction: 'POSITIVE' }],
    } as PersonalizedRecommendation,
    {
      ...mkRec('Syndra', 64),
      causalReasons: [{ id: 'COMP_VALUE', points: 1, evidence: 'daño mágico', label: 'Daño mágico estable', direction: 'POSITIVE' }],
    } as PersonalizedRecommendation,
    {
      ...mkRec('Viktor', 60),
      causalReasons: [{ id: 'COMP_VALUE', points: 1, evidence: 'escalado', label: 'Buen escalado', direction: 'POSITIVE' }],
    } as PersonalizedRecommendation,
  ];
  const lowSampleMap = new Map([
    ['Ahri', { winRate: 0.531, games: 412, picks: 412, wins: 219, role: 'MID', champ: 'Ahri', patch: '26.24', scarce: false }],
    ['Orianna', { winRate: 0.58, games: 19, picks: 19, wins: 11, role: 'MID', champ: 'Orianna', patch: '26.24', scarce: true }],
    ['Syndra', { winRate: 0.491, games: 280, picks: 280, wins: 137, role: 'MID', champ: 'Syndra', patch: '26.24', scarce: false }],
    ['Viktor', { winRate: 0.478, games: 190, picks: 190, wins: 91, role: 'MID', champ: 'Viktor', patch: '26.24', scarce: false }],
  ]);
  const htmlEs = withLocale('es', () =>
    renderToStaticMarkup(
      React.createElement(
        LanguageProvider,
        null,
        React.createElement(RecList, {
          testid: 'overlay-picks',
          title: 'PICKS',
          recs: negRecs,
          champ: champById,
          personal: false,
          hint: '',
          cfg: { ...DEFAULT_OVERLAY_SETTINGS, compact: false, showScores: true, showReasons: true },
          profile: EMPTY_PROFILE,
          collapsed: false,
          onToggle: () => {},
          role: 'MID',
          ladderByChamp: lowSampleMap as never,
          recommendMode: 'hybrid',
          engineRanks: ENGINE_RANKS,
        }),
      ),
    ),
  );
  // (a) Ahri subió 4 puestos -> primera razón visible menciona WR 53.1% y n=412 partidas
  assert.ok(htmlEs.includes('Winrate de rol 53.1% (412 partidas en ladder)'), 'Ahri debe mostrar WR y n real');
  // (b) Ahri (#1) no debe mostrar la penalización negativa en la fila principal
  const firstRowMatch = htmlEs.match(/data-testid="overlay-rec"[\s\S]*?<\/li>/);
  assert.ok(firstRowMatch && !firstRowMatch[0].includes('Mal contra el rival de línea'), '#1 no debe mostrar razón negativa');
  // (c) Orianna tiene n=19 (<30) -> declara muestra baja
  assert.ok(htmlEs.includes('muestra baja n=19'), 'Orianna (<30) debe declarar muestra baja');
  assert.ok(!htmlEs.includes('undefined') && !htmlEs.includes('NaN'));

  // Sin desplazamiento >= 3 en #1 con primera razón negativa: elige la primera razón positiva
  const flatRanks = new Map<string, number>([['Ahri', 1], ['Orianna', 2], ['Syndra', 3], ['Viktor', 4]]);
  const negFirstPositive = [
    {
      ...mkRec('Ahri', 72),
      causalReasons: [
        { id: 'LANE_VALUE', points: -3, evidence: 'matchup desfavorable', label: 'Mal contra el rival de línea', direction: 'NEGATIVE' },
        { id: 'COMP_VALUE', points: 4, evidence: 'iniciación', label: 'Buena iniciación para el equipo', direction: 'POSITIVE' },
      ],
    } as PersonalizedRecommendation,
  ];
  const htmlEn = withLocale('en', () =>
    renderToStaticMarkup(
      React.createElement(
        LanguageProvider,
        null,
        React.createElement(RecList, {
          testid: 'overlay-picks',
          title: 'PICKS',
          recs: negFirstPositive,
          champ: champById,
          personal: false,
          hint: '',
          cfg: { ...DEFAULT_OVERLAY_SETTINGS, compact: false, showScores: true, showReasons: true },
          profile: EMPTY_PROFILE,
          collapsed: false,
          onToggle: () => {},
          role: 'MID',
          ladderByChamp: lowSampleMap as never,
          recommendMode: 'hybrid',
          engineRanks: flatRanks,
        }),
      ),
    ),
  );
  assert.ok(!htmlEn.includes('Mal contra el rival de línea'), '#1 no debe mostrar penalización como primera razón');
  assert.ok(htmlEn.includes('Buena iniciación para el equipo'), '#1 debe promover la primera razón positiva');
  assert.ok(!htmlEn.includes('undefined') && !htmlEn.includes('NaN'));
});

check('modo evidence: muestra delta total, desglose expandido, peor counter blind y advertencia de pick cómodo', () => {
  const evRecs = [
    {
      ...mkRec('Ahri', 72),
      personal: { comfort: 'MAIN' as const, bonus: 1.5, note: 'Tu pick principal' },
      evidence: {
        rolePts: 1.4,
        lanePts: -2.1,
        synergyPts: 0.9,
        crossPts: 0.4,
        blindPts: -0.6,
        totalEvidencePts: 2.4,
        roleGames: 412,
        pairCount: 6,
      },
    },
    {
      ...mkRec('Orianna', 68),
      personal: { comfort: 'NONE' as const, bonus: 0, note: '' },
      evidence: {
        rolePts: 0.2,
        lanePts: -2.5,
        synergyPts: 0.0,
        crossPts: 0.0,
        blindPts: 0.0,
        totalEvidencePts: -0.8,
        roleGames: 310,
        pairCount: 2,
      },
    },
  ];
  const blindMap = new Map([
    ['Ahri', {
      score: 40,
      expectedWr: 0.476,
      matchupsUsed: 12,
      tier: 'RISKY' as const,
      worstCounter: { enemyId: 'Syndra', winRate: 0.421, games: 88, pickRate: 7.5 },
    }],
    ['Orianna', {
      score: 58,
      expectedWr: 0.514,
      matchupsUsed: 14,
      tier: 'SAFE' as const,
      worstCounter: { enemyId: 'Viktor', winRate: 0.489, games: 45, pickRate: 4.1 },
    }],
  ]);

  const htmlEs = renderList('es', {
    recs: evRecs,
    personal: true,
    recommendMode: 'evidence',
    engineRanks: ENGINE_RANKS,
    blindByChamp: blindMap,
    defaultOpenId: 'Ahri',
  });
  assert.ok(htmlEs.includes('overlay-evidence-total'));
  assert.ok(htmlEs.includes('+2.4 pp'));
  assert.ok(htmlEs.includes('-0.8 pp'));
  assert.ok(htmlEs.includes('overlay-evidence-breakdown'));
  assert.ok(htmlEs.includes('overlay-winprob-delta'));
  assert.ok(htmlEs.includes('Desglose de evidencia'));
  assert.ok(htmlEs.includes('412 partidas en rol'));
  assert.ok(htmlEs.includes('6 cruces/sinergias'));
  assert.ok(htmlEs.includes('overlay-blind-detail'));
  assert.ok(htmlEs.includes('Syndra (42.1%, n=88)'));
  // Solo Ahri (MAIN + lanePts -2.1 + RISKY blind) dispara advertencia; Orianna (NONE) no
  assert.equal((htmlEs.match(/data-testid="overlay-comfort-warning"/g) ?? []).length, 1);
  assert.ok(htmlEs.includes('overlay-comfort-warning-detail'));
  assert.ok(htmlEs.includes('⚠ Riesgo'));
  assert.ok(!htmlEs.includes('undefined') && !htmlEs.includes('NaN'));

  const htmlEn = renderList('en', {
    recs: evRecs,
    personal: true,
    recommendMode: 'evidence',
    engineRanks: ENGINE_RANKS,
    blindByChamp: blindMap,
    defaultOpenId: 'Ahri',
  });
  assert.ok(htmlEn.includes('Evidence breakdown'));
  assert.ok(htmlEn.includes('overlay-winprob-delta'));
  assert.ok(htmlEn.includes('412 role games'));
  assert.ok(htmlEn.includes('Worst matchup: Syndra (42.1%, n=88)'));
  assert.ok(htmlEn.includes('⚠ Risk'));
  assert.ok(!htmlEn.includes('undefined') && !htmlEn.includes('NaN'));

  // Quick 2-3 pick compare strip renders cleanly when >= 2 picks selected
  const htmlCmpEs = renderList('es', {
    recs: evRecs,
    personal: true,
    recommendMode: 'evidence',
    engineRanks: ENGINE_RANKS,
    blindByChamp: blindMap,
    defaultCompareIds: ['Ahri', 'Orianna'],
    defaultOpenId: 'Ahri',
  });
  assert.ok(htmlCmpEs.includes('overlay-compare-strip'));
  assert.ok(htmlCmpEs.includes('Comparación rápida (2/3)'));
  assert.ok(htmlCmpEs.includes('overlay-compare-toggle'));
  assert.ok(!htmlCmpEs.includes('undefined') && !htmlCmpEs.includes('NaN'));

  const htmlCmpEn = renderList('en', {
    recs: evRecs,
    personal: true,
    recommendMode: 'evidence',
    engineRanks: ENGINE_RANKS,
    blindByChamp: blindMap,
    defaultCompareIds: ['Ahri', 'Orianna'],
  });
  assert.ok(htmlCmpEn.includes('Quick compare (2/3)'));
  assert.ok(!htmlCmpEn.includes('undefined') && !htmlCmpEn.includes('NaN'));

  // En hybrid no aparece ni chip de evidencia ni desglose de evidencia
  const hybridOpen = renderList('es', {
    recs: [mkRec('Ahri', 72)],
    recommendMode: 'hybrid',
    engineRanks: ENGINE_RANKS,
    defaultOpenId: 'Ahri',
  });
  assert.ok(!hybridOpen.includes('overlay-evidence-total'));
  assert.ok(!hybridOpen.includes('overlay-evidence-breakdown'));
  assert.ok(!hybridOpen.includes('overlay-winprob-delta'));
  assert.ok(!hybridOpen.includes('overlay-comfort-warning'));
  assert.ok(!hybridOpen.includes('undefined') && !hybridOpen.includes('NaN'));
});

console.log(`\ntest_overlay_recommend_mode_render: ${passed}/${passed} checks passed.`);

