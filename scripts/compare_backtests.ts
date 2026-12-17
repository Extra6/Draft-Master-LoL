/**
 * Compara dos versiones del motor sobre las MISMAS partidas (archivos de --dump). Prueba pareada:
 * ¿cambia el acierto más de lo que explica el azar? (McNemar + IC95% de la diferencia pareada).
 *   npx tsx scripts/compare_backtests.ts <viejo.json> <nuevo.json>
 */
import fs from 'node:fs';

type Row = { id: string; p: number; lane: number; comp: number; blueWon: boolean };
const [a, b] = process.argv.slice(2).map((f) => JSON.parse(fs.readFileSync(f, 'utf8')) as Row[]);
if (!a || !b) { console.error('Uso: compare_backtests.ts <viejo.json> <nuevo.json>'); process.exit(2); }
const mb = new Map(b.map((r) => [r.id, r]));
const pairs = a.filter((r) => mb.has(r.id)).map((r) => ({ o: r, n: mb.get(r.id)! }));
const pct = (x: number) => (x * 100).toFixed(2) + '%';
console.log(`Partidas: viejo ${a.length} · nuevo ${b.length} · en común ${pairs.length}`);
if (pairs.length < 100) { console.error('Muy pocas partidas en común.'); process.exit(2); }
const hit = (p: number, won: boolean) => (p > 50) === won;
// Solo cuentan las partidas donde ambos motores hacen una predicción (no empatan en 50).
const dec = pairs.filter(({ o, n }) => Math.abs(o.p - 50) > 0.01 && Math.abs(n.p - 50) > 0.01);
let bothOk = 0, onlyOld = 0, onlyNew = 0, bothBad = 0, flips = 0;
for (const { o, n } of dec) {
  const ho = hit(o.p, o.blueWon), hn = hit(n.p, n.blueWon);
  if (ho && hn) bothOk++; else if (ho) onlyOld++; else if (hn) onlyNew++; else bothBad++;
  if ((o.p > 50) !== (n.p > 50)) flips++;
}
const N = dec.length, accOld = (bothOk + onlyOld) / N, accNew = (bothOk + onlyNew) / N, d = accNew - accOld;
const seD = Math.sqrt(onlyOld + onlyNew - (onlyNew - onlyOld) ** 2 / N) / N; // error estándar de la diferencia pareada
const z = onlyOld + onlyNew > 0 ? (onlyNew - onlyOld) / Math.sqrt(onlyOld + onlyNew) : 0;
console.log(`Con predicción en ambos: ${N} (${dec.length === pairs.length ? 'todas' : pairs.length - dec.length + ' empates excluidas'})`);
console.log(`Acierto viejo ${pct(accOld)} · nuevo ${pct(accNew)} · diferencia ${(d * 100 >= 0 ? '+' : '') + (d * 100).toFixed(2)} pts ± ${(196 * seD).toFixed(2)} (IC95% pareado)`);
console.log(`Solo acierta el viejo: ${onlyOld} · solo el nuevo: ${onlyNew} · cambió el ganador predicho en ${flips} partidas (${pct(flips / N)})`);
console.log(`McNemar z = ${z.toFixed(2)} → ${Math.abs(z) >= 1.96 ? (z > 0 ? 'el NUEVO es mejor (significativo)' : 'el VIEJO es mejor (significativo)') : 'diferencia NO significativa'}`);
const mean = (f: (r: Row) => number, rs: Row[]) => rs.reduce((s, r) => s + f(r), 0) / rs.length;
console.log(`Valor medio de composición (lado azul): viejo ${mean((r) => r.comp, pairs.map((x) => x.o)).toFixed(2)} · nuevo ${mean((r) => r.comp, pairs.map((x) => x.n)).toFixed(2)}`);
