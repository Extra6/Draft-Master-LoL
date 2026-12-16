/**
 * Registra en src/data/backtestHistory.json el resultado del backtest SIN fuga de datos sobre la caché local:
 *   1) reprocess:ladder --train-frac 0.7 (meta solo con el 70% más antiguo, dentro del parche más reciente)
 *   2) backtest:ladder --holdout-dir (prueba con el 30% más nuevo) → resumen JSON
 * Se agrega una fila por corrida (fecha, n, acierto ± IC95%, coeficientes). Sirve para ver si, con más muestra semana a semana,
 * aparece una señal real. NO modifica el motor ni la meta de producción.
 *   npx tsx scripts/record_backtest.ts [--dry-run]
 */
import fs from 'node:fs';
import { execFileSync } from 'node:child_process';

const dry = process.argv.includes('--dry-run');
const mmIdx = process.argv.indexOf('--min-master');
const mm = mmIdx > 0 ? ['--min-master', process.argv[mmIdx + 1]] : []; // por defecto el de los scripts (mayoría Diamante 4+)
const OUT = '.cache/holdout', HIST = 'src/data/backtestHistory.json';
const run = (args: string[], env: NodeJS.ProcessEnv = {}) => execFileSync('npx', ['tsx', ...args], { env: { ...process.env, ...env }, stdio: ['ignore', 'pipe', 'inherit'], encoding: 'utf8' });

if (!fs.existsSync('.cache/ladder')) { console.log('Sin caché de ladder: no hay nada que medir.'); process.exit(0); }
fs.rmSync(OUT, { recursive: true, force: true });
run(['scripts/reprocess_ladder_cache.ts', '--train-frac', '0.7', '--out-dir', OUT, ...mm]);
const bt = run(['scripts/backtest_ladder.ts', '--holdout-dir', OUT, '--json', `${OUT}/summary.json`, '--max', '100000', ...mm], { DM_LADDER_META_FILE: `${OUT}/ladderMeta.json` });
console.log(bt); // salida completa (calibración, mezcla línea/comp, fuerza de campeón) visible en el log de CI
const s = JSON.parse(fs.readFileSync(`${OUT}/summary.json`, 'utf8'));
const cut = JSON.parse(fs.readFileSync(`${OUT}/cut.json`, 'utf8'));
const row = {
  date: new Date().toISOString().slice(0, 10),
  trainMatches: cut.trainMatches, testMatches: s.matches,
  accuracy: Number(s.global.acc.toFixed(4)), ci95: Number(s.global.ci95.toFixed(4)),
  laneAccuracy: Number(s.lanes.acc.toFixed(4)), compAccuracy: Number(s.comp.acc.toFixed(4)),
  blueRate: Number(s.blueRate.toFixed(4)),
  quartileAccuracy: s.quartiles.map((q: { acc: number | null }) => (q.acc == null ? null : Number(q.acc.toFixed(4)))),
  coefLane: Number(s.coef.lane.toFixed(3)), coefLaneCi95: Number(s.coef.laneCi95.toFixed(3)),
  coefComp: Number(s.coef.comp.toFixed(3)), coefCompCi95: Number(s.coef.compCi95.toFixed(3)),
  // Señal real = IC95% del acierto por encima de 50% (o coeficiente con IC95% que excluye 0).
  // Relaciones entre campeones (sinergias/contras de cualquier rol) medidas con meta de entrenamiento: coeficientes ± IC95% y acierto.
  relations: s.relations ? { coefSyn: Number(s.relations.syn.toFixed(3)), coefSynCi95: Number(s.relations.synCi95.toFixed(3)), coefCnt: Number(s.relations.cnt.toFixed(3)), coefCntCi95: Number(s.relations.cntCi95.toFixed(3)), accEngine: Number(s.relations.accEngine.toFixed(4)), accWithRelations: Number(s.relations.accRel.toFixed(4)), n: s.relations.n } : null,
  // ¿Un modelo simple (winrate del campeón en su rol) o reajustar los pesos del motor mejora el acierto de prueba?
  refit: s.refit ? { engine: Number(s.refit.engine.toFixed(4)), refit: Number(s.refit.refit.toFixed(4)), plusStrength: Number(s.refit.plusStrength.toFixed(4)), strengthCoef: Number(s.refit.strengthCoef.toFixed(3)), strengthCi95: Number(s.refit.strengthCi95.toFixed(3)) } : null,
  weightMix: s.weightMix ? s.weightMix.map((w: { lane: number; train: number | null; test: number | null }) => ({ lane: w.lane, train: w.train == null ? null : Number(w.train.toFixed(4)), test: w.test == null ? null : Number(w.test.toFixed(4)) })) : null,
  // Modelo aprendido (fuerza por línea + relaciones + motor) frente al motor recalibrado y a la constante: acierto y log-loss en la prueba.
  learned: s.learned ? { n: s.learned.n, lambda: s.learned.lambda, constant: s.learned.constant, engine: s.learned.engine, learned: s.learned.learned } : undefined,
  significant: s.global.acc - s.global.ci95 > 0.5,
};
const hist: { rows: typeof row[] } = fs.existsSync(HIST) ? JSON.parse(fs.readFileSync(HIST, 'utf8')) : { rows: [] };
hist.rows = hist.rows.filter((r) => r.date !== row.date); hist.rows.push(row); hist.rows.sort((a, b) => a.date.localeCompare(b.date));
console.log(`Backtest sin fuga ${row.date}: acierto ${(row.accuracy * 100).toFixed(1)}% ± ${(row.ci95 * 100).toFixed(1)} (n=${row.testMatches}) · ${row.significant ? 'SEÑAL SIGNIFICATIVA' : 'sin señal significativa'}`);
if (dry) { console.log('(dry-run) no se escribió el historial.'); process.exit(0); }
fs.writeFileSync(HIST, JSON.stringify(hist, null, 1) + '\n');
