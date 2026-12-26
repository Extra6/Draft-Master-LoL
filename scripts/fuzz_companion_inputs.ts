/**
 * Fuzz determinista de los datos que llegan de afuera (cliente de LoL, API en partida, perfil):
 * ninguna combinación de valores raros debe lanzar excepciones ni producir NaN/Infinity en lo que se muestra.
 * Uso: npx tsx scripts/fuzz_companion_inputs.ts [iteraciones]
 */
import { DEMO_SESSION, DEMO_SESSION_DONE, DEMO_PROFILE_RAW } from '../src/companion/demoSession';
import { DEMO_LIVE_CLIENT } from '../src/companion/demoHistory';
import { mapLcuSession } from '../src/companion/lcuMapper';
import { buildPlayerProfile } from '../src/companion/playerProfile';
import { analyzeInGame } from '../src/companion/inGame';
import { isValidLcuSessionPayload } from '../src/companion/lcuClient';

const N = Number(process.argv[2] ?? 1500);
let seed = 123456789;
const rnd = () => { seed ^= seed << 13; seed >>>= 0; seed ^= seed >>> 17; seed ^= seed << 5; seed >>>= 0; return seed / 4294967296; };
const pick = <T,>(a: T[]): T => a[Math.floor(rnd() * a.length)];
// Solo rarezas realistas de una API JSON: campos ausentes/nulos/vacíos y números fuera de rango (nunca un texto donde va un número).
function junkFor(v: unknown): unknown[] {
  if (typeof v === 'number') return [null, undefined, -1, 0, 1e12];
  if (typeof v === 'string') return [null, undefined, ''];
  return [null, undefined]; // objetos y arreglos que faltan
}
function mutate(v: unknown, rate: number, isElement = false): unknown {
  if (!isElement && rnd() < rate) return pick(junkFor(v));
  if (Array.isArray(v)) {
    const out = v.map((x) => mutate(x, rate, true));
    if (rnd() < rate && out.length) out.splice(Math.floor(rnd() * out.length), 1);
    return out;
  }
  if (v && typeof v === 'object') {
    const o: Record<string, unknown> = {};
    for (const [k, x] of Object.entries(v)) { if (rnd() < rate / 2) continue; o[k] = mutate(x, rate); }
    return o;
  }
  return v;
}
function nonFinite(v: unknown, path = '', seen = new Set<unknown>()): string | null {
  if (typeof v === 'number') return Number.isFinite(v) ? null : `${path}=${v}`;
  if (v && typeof v === 'object') {
    if (seen.has(v)) return null; seen.add(v);
    if (v instanceof Map) { for (const [k, x] of v) { const r = nonFinite(x, `${path}[${String(k)}]`, seen); if (r) return r; } return null; }
    for (const [k, x] of Object.entries(v)) { const r = nonFinite(x, `${path}.${k}`, seen); if (r) return r; }
  }
  return null;
}

const targets: Array<[string, unknown, (x: never) => unknown]> = [
  ['mapLcuSession(champ select)', DEMO_SESSION, (x) => mapLcuSession(x)],
  ['mapLcuSession(fin de draft)', DEMO_SESSION_DONE, (x) => mapLcuSession(x)],
  ['buildPlayerProfile', DEMO_PROFILE_RAW, (x) => buildPlayerProfile(x, null, 1_800_000_000_000)],
  ['analyzeInGame', DEMO_LIVE_CLIENT, (x) => analyzeInGame(x)],
];
const failures = new Map<string, { n: number; example: string }>();
const note = (name: string, msg: string) => { const f = failures.get(`${name}: ${msg}`); if (f) f.n++; else failures.set(`${name}: ${msg}`, { n: 1, example: '' }); };

for (const [name, base, fn] of targets) {
  for (let i = 0; i < N; i++) {
    const input = mutate(JSON.parse(JSON.stringify(base)), 0.04 + rnd() * 0.12);
    if (name.startsWith('mapLcuSession') && !isValidLcuSessionPayload(input)) continue; // el cliente real filtra lo inválido antes
    try {
      const out = fn(input as never);
      const bad = nonFinite(out);
      if (bad) note(name, `salida no finita ${bad.replace(/\[\d+\]/g, '[]').slice(0, 80)}`);
    } catch (e) {
      note(name, `lanza ${(e as Error).message.slice(0, 100)}`);
    }
  }
}
if (failures.size === 0) { console.log(`PASS  fuzz de entradas (${targets.length} funciones × ${N} variantes)`); process.exit(0); }
for (const [k, v] of [...failures.entries()].sort((a, b) => b[1].n - a[1].n)) console.log(`FAIL x${v.n}  ${k}`);
process.exit(1);
