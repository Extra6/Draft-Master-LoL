import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { brierOf, logLossOf, buildSample, compareAll, pairedDiff, reliability, ece, constantBrier, verdict, EPS, type DumpRow } from './compareMetrics';

const close = (a: number, b: number, e = 1e-9) => assert.ok(Math.abs(a - b) < e, `${a} ≉ ${b}`);

// Casos conocidos
close(brierOf(0.5, 1), 0.25); close(brierOf(1, 1), 0); close(brierOf(0, 1), 1); close(brierOf(0.8, 0), 0.64);
close(logLossOf(0.5, 1), Math.log(2)); close(logLossOf(0.5, 0), Math.log(2)); close(logLossOf(0.9, 1), -Math.log(0.9));
// Probabilidades extremas: finitas gracias al recorte
for (const [p, y] of [[0, 1], [1, 0], [0, 0], [1, 1]] as const) assert.ok(Number.isFinite(logLossOf(p, y)), `log loss finito p=${p} y=${y}`);
close(logLossOf(0, 1), -Math.log(EPS), 1e-6); close(logLossOf(1, 1), 0, 1e-12);
assert.ok(logLossOf(0.01, 1) > logLossOf(0.2, 1), 'la confianza equivocada se penaliza más');

// Fabrica de volcados
const mk = (n: number, f: (i: number) => Partial<DumpRow>): DumpRow[] => Array.from({ length: n }, (_, i) => ({ id: `g${i}`, p: 55, lane: 50, comp: 55, blueWon: i % 2 === 0, prob: 0.55, ...f(i) }));

// Resultados idénticos entre baseline y candidato → diferencia 0, sin significancia
{
  const a = mk(500, (i) => ({ p: i % 3 ? 55 : 45, prob: i % 3 ? 0.55 : 0.45 }));
  const c = compareAll(buildSample(a, a.map((r) => ({ ...r }))).rows);
  for (const m of [c.accuracy, c.brier, c.logloss]) { close(m.diff, 0); close(m.ci95, 0); assert.equal(m.better, 'ninguno'); }
  assert.deepEqual(verdict(c, 'refactor'), { ok: true, text: 'Sin cambios significativos (dentro del IC95%)' });
  assert.equal(verdict(c, 'estrategico').ok, false, 'un cambio estratégico sin mejora no cuenta como mejora');
}
// Misma muestra: se excluyen empates y filas sin probabilidad, de forma idéntica para las tres métricas
{
  const a = mk(10, (i) => (i === 0 ? { p: 50 } : i === 1 ? { prob: undefined } : {}));
  const b = mk(10, () => ({}));
  const s = buildSample(a, b);
  assert.equal(s.common, 10); assert.equal(s.excludedTies, 1); assert.equal(s.excludedNoProb, 1); assert.equal(s.rows.length, 8);
  assert.equal(compareAll(s.rows).n, 8);
}
// Solo se comparan partidas en común
{ const a = mk(10, () => ({})); const b = mk(10, () => ({})).slice(0, 6); assert.equal(buildSample(a, b).common, 6); }
// Candidato claramente mejor (más confianza correcta) → mejora significativa en las tres
{
  const old = mk(2000, (i) => ({ p: 55, prob: 0.51, blueWon: i % 5 !== 0 }));
  const nw = mk(2000, (i) => ({ p: 55, prob: 0.8, blueWon: i % 5 !== 0 }));
  const c = compareAll(buildSample(old, nw).rows);
  assert.equal(c.brier.better, 'nuevo'); assert.equal(c.logloss.better, 'nuevo'); assert.equal(verdict(c, 'estrategico').ok, true);
  const rev = compareAll(buildSample(nw, old).rows);
  assert.equal(rev.brier.better, 'viejo'); assert.equal(verdict(rev, 'refactor').ok, false, 'una regresión significativa rompe la regla de refactor');
}
// Muestra desbalanceada (95 % gana azul): la constante es la referencia; Brier con la tasa observada
{
  const ys = Array.from({ length: 1000 }, (_, i) => (i < 950 ? 1 : 0));
  close(constantBrier(ys), 0.95 * 0.05 ** 2 + 0.05 * 0.95 ** 2, 1e-12);
}
// Una diferencia mínima con ruido no se declara significativa
{
  const d = pairedDiff(Array.from({ length: 400 }, (_, i) => (i % 2 ? 0.25 : 0.26)), Array.from({ length: 400 }, (_, i) => (i % 2 ? 0.2501 : 0.2599)), true);
  assert.equal(d.better, 'ninguno');
}
// Calibración: probabilidades perfectamente calibradas → ECE ≈ 0; sobreconfiadas → ECE alto
{
  const ps: number[] = [], ys: number[] = [];
  for (const p of [0.4, 0.5, 0.6]) for (let i = 0; i < 100; i++) { ps.push(p); ys.push(i < p * 100 ? 1 : 0); }
  assert.ok(ece(reliability(ps, ys, 3)) < 1e-9);
  assert.ok(ece(reliability(ps.map(() => 0.9), ys, 3)) > 0.3);
}

// Integración del CLI: salida con las tres métricas, fila para el registro y código de salida
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'cmp-'));
const w = (n: string, rows: DumpRow[]) => { const f = path.join(tmp, n); fs.writeFileSync(f, JSON.stringify(rows)); return f; };
const base = mk(600, (i) => ({ prob: 0.52, blueWon: i % 2 === 0 }));
const f1 = w('a.json', base), f2 = w('b.json', base), f3 = w('c.json', mk(600, (i) => ({ prob: 0.9, blueWon: i % 2 === 0 })));
const cli = (...args: string[]) => spawnSync('npx', ['tsx', 'scripts/compare_backtests.ts', ...args], { encoding: 'utf8' });
const same = cli(f1, f2, '--tipo', 'refactor', '--milestone', 'M-test', '--base', 'abcdef123', '--nuevo', '1234567890');
assert.equal(same.status, 0, same.stderr + same.stdout);
for (const k of ['Acierto', 'Brier', 'Log loss', 'Calibración', 'VEREDICTO (refactor): OK', '| M-test | abcdef1 | 1234567 | refactor |']) assert.ok(same.stdout.includes(k), `falta "${k}" en la salida`);
const bad = cli(f1, f3, '--tipo', 'refactor');
assert.equal(bad.status, 1, 'una regresión en refactor devuelve código 1\n' + bad.stdout);
// Compatibilidad: volcados viejos sin `prob` → solo accuracy
const noProb = (rows: DumpRow[]) => rows.map(({ prob: _p, ...r }) => r as DumpRow);
const old = cli(w('o.json', noProb(base)), w('n.json', noProb(base)));
assert.equal(old.status, 0); assert.ok(old.stdout.includes('solo se compara accuracy'));
fs.rmSync(tmp, { recursive: true, force: true });
console.log('PASS  engine-compare: Brier, log loss, calibración, muestra común y veredicto');
