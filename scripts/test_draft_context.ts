/** Propiedades/contratos de la capa de contexto de draft (counters/sinergias). NO es validación empírica de win rate. */
import fs from 'node:fs';
import { loadLadderRelations, ladderRelations } from '../src/utils/ladderRelations';
import { ladderRoleCounts } from '../src/utils/ladderMeta';
import { draftContextSignal, DEFAULT_CONTEXT_CONFIG, CONTEXT_ROLES, type ContextRole } from '../src/recommend/draftContext';
import { OFFICIAL_173_CHAMPIONS } from '../src/utils/officialChampionsData';

let fail = 0;
const ok = (c: boolean, m: string) => { if (!c) { fail++; console.error('  FAIL: ' + m); } else console.log('  PASS: ' + m); };
const wr = (id: string, r: string) => { const c = ladderRoleCounts(id, r); return c && c.games >= 200 ? c.wins / c.games : null; };

(async () => {
  await loadLadderRelations();
  const ids = OFFICIAL_173_CHAMPIONS.map((c) => c.id);

  // 1) Contracción: nunca amplifica, conserva signo; desconocido ≠ 0.
  let amplified = 0, signFlip = 0, terms = 0, noDataZero = 0;
  for (const id of ids) for (const role of CONTEXT_ROLES) {
    const s = draftContextSignal(id, role, [{ championId: 'Zed', role: 'MID' }, { championId: 'Jinx', role: 'ADC' }, { championId: 'Garen' }], [{ championId: 'Leona', role: 'SUPPORT' }, { championId: 'Lee Sin', role: 'JUNGLE' }]);
    if (s.state === 'NO_DATA' && s.totalPp !== null) noDataZero++;
    for (const t of s.terms) { terms++; if (Math.abs(t.shrunkPp) > Math.abs(t.rawPp) + 1e-9) amplified++; if (t.rawPp * t.shrunkPp < 0) signFlip++; }
  }
  ok(terms > 500, `hay términos evaluables (${terms})`);
  ok(amplified === 0 && signFlip === 0, 'la contracción nunca amplifica ni invierte el signo');
  ok(noDataZero === 0, 'sin datos ⇒ total nulo (desconocido no se codifica como 0)');

  // 2) Sin doble conteo: un campeón fuerte no "contrarresta" a todos (interacción media ≈ 0, no ∝ su win rate).
  const pts: { w: number; m: number }[] = [];
  for (const id of ids) {
    const w = wr(id, 'MID'); if (w === null) continue;
    const xs: number[] = [];
    for (const e of ids) for (const t of draftContextSignal(id, 'MID', [{ championId: e, role: 'MID' }], []).terms) xs.push(t.rawPp);
    if (xs.length >= 15) pts.push({ w, m: xs.reduce((a, b) => a + b, 0) / xs.length });
  }
  const mw = pts.reduce((a, p) => a + p.w, 0) / pts.length, mm = pts.reduce((a, p) => a + p.m, 0) / pts.length;
  const slope = pts.reduce((a, p) => a + (p.w - mw) * (p.m - mm), 0) / pts.reduce((a, p) => a + (p.w - mw) ** 2, 0) / 100; // pp de interacción por pp de win rate
  ok(pts.length >= 10 && Math.abs(slope) < 0.25, `la interacción media no depende del win rate individual (pendiente pp/pp = ${slope.toFixed(2)}, ${pts.length} campeones con ≥15 cruces): sin doble conteo`);

  // 3) Dirección/simetría enemiga: interacción(A vs B) ≈ −interacción(B vs A) en el mismo carril.
  const diffs: number[] = [];
  for (const a of ids.slice(0, 80)) for (const b of ids.slice(0, 80)) {
    if (a >= b) continue;
    const x = draftContextSignal(a, 'MID', [{ championId: b, role: 'MID' }], []).terms[0];
    const y = draftContextSignal(b, 'MID', [{ championId: a, role: 'MID' }], []).terms[0];
    if (x && y) diffs.push(Math.abs(x.rawPp + y.rawPp));
  }
  diffs.sort((p, q) => p - q);
  ok(diffs.length > 50 && diffs[diffs.length >> 1] < 1.0, `antisimetría enemiga: mediana |x+y| = ${(diffs[diffs.length >> 1] ?? NaN).toFixed(2)} pp (n=${diffs.length})`);

  // 4) Invariancias: orden de picks, propio campeón y mismo rol aliado excluidos.
  const E = [{ championId: 'Zed', role: 'MID' as ContextRole }, { championId: 'Jinx', role: 'ADC' as ContextRole }];
  const A = [{ championId: 'Leona', role: 'SUPPORT' as ContextRole }, { championId: 'Lee Sin', role: 'JUNGLE' as ContextRole }];
  const s1 = draftContextSignal('Ahri', 'MID', E, A), s2 = draftContextSignal('Ahri', 'MID', [...E].reverse(), [...A].reverse());
  ok(s1.totalPp !== null && Math.abs((s1.totalPp as number) - (s2.totalPp as number)) < 1e-9, 'invariante al orden de los picks');
  const selfAlly = draftContextSignal('Ahri', 'MID', [], [{ championId: 'Ahri', role: 'MID' }]);
  ok(selfAlly.coverage.possible === 0 && selfAlly.state === 'NO_DATA', 'el propio campeón no cuenta como aliado');
  const sameRole = draftContextSignal('Ahri', 'MID', [], [{ championId: 'Zed', role: 'MID' }]);
  ok(sameRole.terms.length === 0, 'aliado en el mismo rol no genera sinergia');

  // 5) Magnitud acotada: la señal contextual nunca domina (evidencia incremental pequeña).
  let maxAbs = 0;
  for (const id of ids) { const s = draftContextSignal(id, 'MID', E, A); if (s.totalPp !== null) maxAbs = Math.max(maxAbs, Math.abs(s.totalPp)); }
  ok(maxAbs < 1.0, `señal contextual acotada (<1 pp; máx observado ${maxAbs.toFixed(2)} pp)`);

  // 6) Calidad de muestra: términos respetan umbral y relaciones existen.
  const minOk = ids.every((id) => draftContextSignal(id, 'TOP', E, A).terms.every((t) => t.games >= DEFAULT_CONTEXT_CONFIG.minPairGames));
  ok(minOk, 'todos los términos cumplen el mínimo de partidas del par');

  // 7) Separación: el orquestador competitivo no depende de la capa de contexto.
  const orch = fs.readFileSync('src/recommend/orchestrator.ts', 'utf8') + fs.readFileSync('src/recommend/viabilityEstimator.ts', 'utf8');
  ok(!/draftContext/.test(orch), 'el orden competitivo no importa la capa de contexto');
  void ladderRelations;
  if (fail) { console.error(`test_draft_context: ${fail} fallo(s)`); process.exit(1); }
  console.log('test_draft_context: OK');
})();
