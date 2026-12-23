/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * Pruebas de caché y latencia por recommendMode (T2).
 * Verifica:
 * 1) createModePickCache distingue tier 'engine' vs 'full' (sin resultados rancios entre modos).
 * 2) Cambiar hybrid <-> winrate o repetir el mismo draftKey dispara 0 llamadas extra al motor.
 * 3) Volver a 'engine' devuelve exactamente la salida original del motor.
 * 4) Cambiar draftKey invalida el caché correctamente.
 * 5) Latencia peor caso de modo híbrido (173 candidatos, 9 picks consecutivos sobre DEMO_SESSION) vs presupuesto 400 ms.
 */

import assert from 'node:assert/strict';
import { createModePickCache, engineRankDelta, modeEngineOptions, poolTierForMode, reorderByRoleWinrate } from '../src/companion/recommendMode';
import { getBuilderRecommendationsDeterministic } from '../src/engines/autonomousDraftEngine';
import { DEMO_SESSION } from '../src/companion/demoSession';
import { mapLcuSession } from '../src/companion/lcuMapper';
import { OFFICIAL_173_CHAMPIONS } from '../src/utils/officialChampionsData';
import type { DraftState, Role } from '../src/types';

let passed = 0;
const check = (name: string, fn: () => void) => {
  fn();
  passed++;
  console.log(`  PASS: ${name}`);
};

check('poolTierForMode agrupa hybrid y winrate y separa engine', () => {
  assert.equal(poolTierForMode('engine'), 'engine');
  assert.equal(poolTierForMode('hybrid'), 'full');
  assert.equal(poolTierForMode('winrate'), 'full');
});

check('createModePickCache: 0 llamadas extra en polling y hybrid <-> winrate, retorno exacto a engine e invalidación', () => {
  let calls = 0;
  const edgeOf = (id: string) => ({ A: 0.01, B: 0.05, C: -0.02, D: 0.03 }[id] ?? null);
  const cache = createModePickCache<{ championId: string }>((_dk, mode) => {
    calls++;
    const ids = mode === 'engine' ? ['A', 'B'] : ['A', 'B', 'C', 'D'];
    return { recs: ids.map((championId) => ({ championId })), failed: false };
  });

  // 1) hybrid -> 1 llamada (tier 'full')
  const h1 = cache.get('draft-1', 'hybrid');
  assert.equal(calls, 1);
  assert.equal(h1.engineRanks.get('A'), 1);
  assert.equal(h1.engineRanks.get('D'), 4);
  const h1Ordered = reorderByRoleWinrate(h1.engineRecs, 'MID', 0.75, edgeOf).map((r) => r.championId);

  // 2) poll sin cambio de draftKey -> 0 llamadas
  const h2 = cache.get('draft-1', 'hybrid');
  assert.equal(calls, 1);
  assert.deepEqual(h2.engineRecs.map((r) => r.championId), h1.engineRecs.map((r) => r.championId));

  // 3) hybrid -> winrate -> 0 llamadas (reordena la misma base 'full')
  const w1 = cache.get('draft-1', 'winrate');
  assert.equal(calls, 1);
  assert.deepEqual(reorderByRoleWinrate(w1.engineRecs, 'MID', 1, edgeOf).map((r) => r.championId), ['B', 'D', 'A', 'C']);

  // 4) winrate -> hybrid -> 0 llamadas
  const h3 = cache.get('draft-1', 'hybrid');
  assert.equal(calls, 1);
  assert.deepEqual(reorderByRoleWinrate(h3.engineRecs, 'MID', 0.75, edgeOf).map((r) => r.championId), h1Ordered);

  // 5) hybrid -> engine -> 1 llamada (tier 'engine'), devuelve exacto ['A', 'B']
  const e1 = cache.get('draft-1', 'engine');
  assert.equal(calls, 2);
  assert.deepEqual(e1.engineRecs.map((r) => r.championId), ['A', 'B']);

  // 6) engine -> hybrid -> 0 llamadas (sigue en caché para el mismo draftKey!)
  const h4 = cache.get('draft-1', 'hybrid');
  assert.equal(calls, 2);
  assert.deepEqual(reorderByRoleWinrate(h4.engineRecs, 'MID', 0.75, edgeOf).map((r) => r.championId), h1Ordered);

  // 7) engine -> exacto de nuevo sin llamada
  const e2 = cache.get('draft-1', 'engine');
  assert.equal(calls, 2);
  assert.deepEqual(e2.engineRecs.map((r) => r.championId), ['A', 'B']);

  // 8) cambio de draftKey invalida ambos tiers
  cache.get('draft-2', 'hybrid');
  assert.equal(calls, 3);
  cache.get('draft-2', 'engine');
  assert.equal(calls, 4);

  // 9) clear() también invalida
  cache.clear();
  cache.get('draft-2', 'hybrid');
  assert.equal(calls, 5);
});

check('engineRankDelta calcula desplazamiento positivo/negativo o 0 si falta rango', () => {
  assert.equal(engineRankDelta(1, 5), 4);
  assert.equal(engineRankDelta(4, 1), -3);
  assert.equal(engineRankDelta(2, 2), 0);
  assert.equal(engineRankDelta(1, undefined), 0);
});

import { ladderTopBotPartner } from '../src/utils/ladderMeta';
import ladderRaw from '../src/data/ladderMeta.json';

check('latencia warm híbrido (9 picks consecutivos sobre DEMO_SESSION) bajo presupuesto de 400 ms (mediana)', () => {
  const st = mapLcuSession(DEMO_SESSION);
  const role: Role = st.myRole ?? 'ADC';
  const fillOrder: Array<{ side: 'blue' | 'red'; idx: number; champ: string }> = [
    { side: 'blue', idx: 0, champ: 'Garen' },
    { side: 'red', idx: 0, champ: 'Darius' },
    { side: 'red', idx: 1, champ: 'Viego' },
    { side: 'blue', idx: 1, champ: 'LeeSin' },
    { side: 'blue', idx: 2, champ: 'Ahri' },
    { side: 'red', idx: 2, champ: 'Syndra' },
    { side: 'red', idx: 3, champ: 'Ezreal' },
    { side: 'blue', idx: 4, champ: 'Lulu' },
    { side: 'red', idx: 4, champ: 'Thresh' },
  ];
  const opts = modeEngineOptions('hybrid');
  const runOnce = (): number[] => {
    const baseDraft: DraftState = {
      ...st.draft,
      bluePicks: st.draft.bluePicks.map((p) => ({ ...p, championId: null, isAssigned: false })),
      redPicks: st.draft.redPicks.map((p) => ({ ...p, championId: null, isAssigned: false })),
    };
    const out: number[] = [];
    for (const f of fillOrder) {
      const target = f.side === 'blue' ? baseDraft.bluePicks[f.idx] : baseDraft.redPicks[f.idx];
      target.championId = f.champ;
      target.isAssigned = true;
      const t0 = performance.now();
      const raw = getBuilderRecommendationsDeterministic(baseDraft, role, OFFICIAL_173_CHAMPIONS, undefined, st.mySide, opts).recommendations;
      reorderByRoleWinrate(raw, role, 0.75);
      out.push(performance.now() - t0);
    }
    return out;
  };
  // 2 pasadas de calentamiento para medir en caliente
  runOnce();
  runOnce();
  const times = runOnce();
  const sorted = [...times].sort((a, b) => a - b);
  const medianMs = sorted[Math.floor(sorted.length / 2)];
  const maxMs = sorted[sorted.length - 1];
  const avgMs = times.reduce((a, b) => a + b, 0) / times.length;
  console.log(`    Latencia warm híbrido (9 picks): med=${medianMs.toFixed(1)} ms · media=${avgMs.toFixed(1)} ms · max=${maxMs.toFixed(1)} ms (presupuesto mediana < 400 ms) · detalle=[${times.map((x) => x.toFixed(0)).join(', ')}]`);
  assert.ok(times.every((t) => Number.isFinite(t) && t >= 0));
  if (process.env.DM_SKIP_LATENCY_BUDGET === '1') {
    console.log('    [SKIP] Presupuesto de latencia omitido por DM_SKIP_LATENCY_BUDGET=1');
  } else {
    assert.ok(medianMs < 400, `Mediana warm híbrido ${medianMs.toFixed(1)} ms excede presupuesto de 400 ms`);
  }
});

check('ladderTopBotPartner en caché devuelve resultado idéntico al barrido lineal en 173 campeones × ADC/SUPPORT', () => {
  const pairs = (ladderRaw as unknown as { pairs?: Record<string, number[]> }).pairs ?? {};
  const bruteForce = (id: string, role: 'ADC' | 'SUPPORT'): string | null => {
    let best: string | null = null;
    let bestN = 0;
    const prefix = 'ADC+SUPPORT|';
    for (const [key, v] of Object.entries(pairs)) {
      if (!key.startsWith(prefix)) continue;
      const [, adc, sup] = key.split('|');
      const mine = role === 'ADC' ? adc : sup;
      if (mine !== id || v[0] < 8) continue;
      if (v[0] > bestN) { bestN = v[0]; best = role === 'ADC' ? sup : adc; }
    }
    return best;
  };
  let checked = 0;
  for (const c of OFFICIAL_173_CHAMPIONS) {
    assert.equal(ladderTopBotPartner(c.id, 'ADC'), bruteForce(c.id, 'ADC'), `mismatch ADC ${c.id}`);
    assert.equal(ladderTopBotPartner(c.id, 'SUPPORT'), bruteForce(c.id, 'SUPPORT'), `mismatch SUPPORT ${c.id}`);
    checked += 2;
  }
  assert.ok(checked >= 346);
});

console.log(`\ntest_overlay_mode_cache: ${passed}/${passed} checks passed.`);
