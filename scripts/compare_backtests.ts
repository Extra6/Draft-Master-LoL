/**
 * engine-compare: compara dos versiones del motor sobre las MISMAS partidas (archivos de --dump).
 * Accuracy, Brier Score y log loss se calculan sobre exactamente la misma muestra y se comparan de forma pareada (IC95%).
 *   npx tsx scripts/compare_backtests.ts <viejo.json> <nuevo.json> [--tipo refactor|estrategico] [--milestone "M6 ..."]
 *       [--base <sha>] [--nuevo <sha>] [--muestra desarrollo|holdout]
 * Con --tipo, sale con código 1 si el veredicto no cumple la regla de AGENTS.md. Imprime una fila para docs/engine-milestones.md.
 */
import fs from 'node:fs';
import { buildSample, compareAll, reliability, ece, constantBrier, mean, verdict, type DumpRow, type Tipo } from './compareMetrics';

const argv = process.argv.slice(2);
const opt = (n: string, d = '') => { const i = argv.indexOf(`--${n}`); return i >= 0 ? argv[i + 1] ?? d : d; };
const files = argv.filter((a, i) => !a.startsWith('--') && !(i > 0 && argv[i - 1].startsWith('--')));
const [a, b] = files.map((f) => JSON.parse(fs.readFileSync(f, 'utf8')) as DumpRow[]);
if (!a || !b) { console.error('Uso: compare_backtests.ts <viejo.json> <nuevo.json> [--tipo refactor|estrategico]'); process.exit(2); }
const tipo = (opt('tipo') || undefined) as Tipo | undefined;
if (tipo && tipo !== 'refactor' && tipo !== 'estrategico') { console.error('--tipo debe ser refactor o estrategico'); process.exit(2); }
const muestra = opt('muestra', process.env.DM_SAMPLE || 'desarrollo');

const pct = (x: number) => (x * 100).toFixed(2) + '%';
const sg = (x: number, d = 4) => (x >= 0 ? '+' : '') + x.toFixed(d);
const S = buildSample(a, b);
console.log(`Muestra: ${muestra.toUpperCase()}${muestra === 'holdout' ? ' (datos reservados: no usar para ajustar el motor)' : ' (desarrollo: no vale como evidencia predictiva final)'}`);
console.log(`Partidas: viejo ${a.length} · nuevo ${b.length} · en común ${S.common}`);
if (S.common < 100) { console.error('Muy pocas partidas en común.'); process.exit(2); }
const hasProb = S.rows.length > 0;
if (!hasProb) console.log(`AVISO: sin probabilidades (alguno de los dos commits es anterior a winProbability.ts): solo se compara accuracy.`);

// Veredicto de accuracy sin probabilidades (compatibilidad con commits viejos): misma prueba pareada, sobre partidas con predicción en ambos.
const rowsAcc = hasProb ? S.rows : (() => {
  const mb = new Map(b.map((r) => [r.id, r]));
  return a.filter((o) => mb.has(o.id) && Math.abs(o.p - 50) > 0.01 && Math.abs(mb.get(o.id)!.p - 50) > 0.01)
    .map((o) => ({ id: o.id, y: o.blueWon ? 1 : 0, po: o.p > 50 ? 0.6 : 0.4, pn: mb.get(o.id)!.p > 50 ? 0.6 : 0.4, o, n: mb.get(o.id)! }));
})();
const C = compareAll(rowsAcc);
console.log(`Muestra única de las tres métricas: ${C.n} partidas (excluidas: ${S.excludedTies} con empate en 50${hasProb ? `, ${S.excludedNoProb} sin probabilidad` : ''})`);
console.log(`Acierto   viejo ${pct(C.accuracy.old)} · nuevo ${pct(C.accuracy.new)} · dif ${sg(C.accuracy.diff * 100, 2)} pts ± ${(C.accuracy.ci95 * 100).toFixed(2)} → ${C.accuracy.better === 'ninguno' ? 'no significativa' : 'mejor el ' + C.accuracy.better.toUpperCase()}`);
if (hasProb) {
  console.log(`Brier     viejo ${C.brier.old.toFixed(5)} · nuevo ${C.brier.new.toFixed(5)} · dif ${sg(C.brier.diff, 5)} ± ${C.brier.ci95.toFixed(5)} (menor es mejor) → ${C.brier.better === 'ninguno' ? 'no significativa' : 'mejor el ' + C.brier.better.toUpperCase()}`);
  console.log(`Log loss  viejo ${C.logloss.old.toFixed(5)} · nuevo ${C.logloss.new.toFixed(5)} · dif ${sg(C.logloss.diff, 5)} ± ${C.logloss.ci95.toFixed(5)} (menor es mejor) → ${C.logloss.better === 'ninguno' ? 'no significativa' : 'mejor el ' + C.logloss.better.toUpperCase()}`);
  const ys = S.rows.map((r) => r.y), cb = constantBrier(ys);
  console.log(`Referencia: Brier de la constante (siempre la tasa azul ${pct(mean(ys))}) = ${cb.toFixed(5)} · mejora sobre la constante: viejo ${((1 - C.brier.old / cb) * 100).toFixed(2)}% · nuevo ${((1 - C.brier.new / cb) * 100).toFixed(2)}%`);
  console.log('Calibración (cuantiles de probabilidad azul predicha → frecuencia real):');
  for (const [name, ps] of [['viejo', S.rows.map((r) => r.po)], ['nuevo', S.rows.map((r) => r.pn)]] as const) {
    const bins = reliability(ps, ys);
    console.log(`  ${name}: ECE ${pct(ece(bins))} · ` + bins.map((x) => `${pct(x.pred)}→${pct(x.real)} (n=${x.n})`).join(' · '));
  }
}
const flips = rowsAcc.filter((r) => (r.o.p > 50) !== (r.n.p > 50)).length;
console.log(`Cambió el ganador predicho en ${flips} partidas (${pct(flips / rowsAcc.length)})`);
const patches = [...new Set(a.map((r) => r.patch).filter(Boolean))].sort();
const mn = (f: (r: DumpRow) => number) => mean(a.map(f));
console.log(`Parches en la muestra: ${patches.length ? patches.join(', ') : 'sin dato'} · valor medio de composición: viejo ${mn((r) => r.comp).toFixed(2)} · nuevo ${mean(b.map((r) => r.comp)).toFixed(2)}`);
const v = verdict(C, tipo);
console.log(`\nVEREDICTO${tipo ? ` (${tipo})` : ''}: ${v.ok ? 'OK' : 'NO CUMPLE'} — ${v.text}`);
if (!hasProb) console.log('(Veredicto basado solo en accuracy; Brier y log loss no disponibles.)');

const short = (s: string) => (s ? s.slice(0, 7) : '—');
const row = `| ${new Date().toISOString().slice(0, 10)} | ${opt('milestone', '—')} | ${short(opt('base'))} | ${short(opt('nuevo'))} | ${tipo ?? '—'} | ${muestra}, n=${C.n}, parches ${patches.join('/') || '—'} | ${pct(C.accuracy.old)} → ${pct(C.accuracy.new)} (${sg(C.accuracy.diff * 100, 2)} ± ${(C.accuracy.ci95 * 100).toFixed(2)}) | ${hasProb ? `${C.brier.old.toFixed(5)} → ${C.brier.new.toFixed(5)} (${sg(C.brier.diff, 5)} ± ${C.brier.ci95.toFixed(5)})` : '—'} | ${hasProb ? `${C.logloss.old.toFixed(5)} → ${C.logloss.new.toFixed(5)} (${sg(C.logloss.diff, 5)} ± ${C.logloss.ci95.toFixed(5)})` : '—'} | ${v.ok ? 'OK' : 'NO CUMPLE'}: ${v.text} |`;
console.log('\nFila para docs/engine-milestones.md:\n' + row);
if (tipo && !v.ok) process.exit(1);
