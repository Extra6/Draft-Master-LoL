/**
 * Verificación de PRERREQUISITOS de la evaluación sellada (docs/sealed_eval_protocol.md). NO evalúa ningún modelo, NO lee resultados de partidas
 * (solo ids, instantes, parche y cola) y NO escribe en src/. Devuelve PASS o BLOCKED con la lista de bloqueos.
 *
 *   npx tsx scripts/sealed_prereq_check.ts --dir .cache/ladder [--cutoff 2026-12-21T23:59:59Z] [--embargo-hours 24] [--min-patch 26.25]
 *       [--min-sealed 16000] [--out sealed_prereq.json] [--manifest-out sealed_manifest.json]
 *
 * Reglas (todas deben cumplirse; cualquier fallo = BLOCKED, no se ejecuta la evaluación):
 *  1. Ningún matchId duplicado en la caché (ni entre archivos/shards).
 *  2. Entrenamiento = partidas con fin ≤ cutoff. Embargo: nada entre cutoff y cutoff+embargo (se descarta de ambos lados).
 *  3. Sellado = partidas con fin ≥ cutoff+embargo, parche ≥ min-patch, cola 420; train ∩ sellado = ∅ (por id).
 *  4. Todas las partidas tienen instante y parche; el sellado tiene ≥ min-sealed partidas (potencia mínima del protocolo).
 *  5. Todo el sellado es posterior al último instante de entrenamiento (separación temporal estricta).
 * Salida: sealed_manifest.json = ids sellados + SHA-256 (formato `--sealed-manifest` de eval_recommender: bloquea entrenar con ellos).
 */
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { execSync } from 'node:child_process';

export interface MatchStub { id: string; ts: number; patch: string; queue: number | null }
export interface PrereqOptions { cutoffMs: number; embargoMs: number; minPatch: string; minSealed: number }
export interface PrereqReport {
  verdict: 'PASS' | 'BLOCKED'; blockers: string[];
  counts: { total: number; duplicates: number; train: number; embargo: number; sealed: number; sealedAfterCutoffButOldPatch: number; missingFields: number; otherQueue: number; queueMissing: number };
  sealedPatches: Record<string, number>; trainMaxTs: number | null; sealedMinTs: number | null; sealedMaxTs: number | null;
  trainIdsSha256: string; sealedIdsSha256: string; sealedIds: string[];
}
const sha = (ids: string[]) => crypto.createHash('sha256').update([...ids].sort().join('\n')).digest('hex');
// Match-V5 devuelve gameVersion "16.25.x" para la temporada que el protocolo llama 26.25: se normaliza AMBAS formas (mayor >= 20 → mayor-10)
// antes de comparar (misma convención que src/ladder/aggregate.ts `patchForms`/`displayPatch`, la que produce ladderMeta.patches '26.xx'); solo mayores 10–29; antes "16.25" < "26.25" descartaba toda la cohorte sellada como 'parche viejo'. Parche no parseable => NaN => bloquea.
export const patchKey = (v: string): number => { const p = v.split('.'); if (p.length < 2 || !/^\d{1,2}$/.test(p[0]) || !/^\d{1,2}$/.test(p[1])) return NaN; let a = Number(p[0]); if (a < 10 || a > 29) return NaN; if (a >= 20) a -= 10; return a * 100 + Number(p[1]); };

export function validatePrereqOptions(o: PrereqOptions): void {
  if (!Number.isFinite(o.cutoffMs) || o.cutoffMs <= 0) throw new Error('cutoff inválido');
  if (!Number.isFinite(o.embargoMs) || o.embargoMs < 0) throw new Error('embargo inválido');
  if (!Number.isFinite(patchKey(o.minPatch))) throw new Error('min-patch inválido');
  if (!Number.isInteger(o.minSealed) || o.minSealed <= 0) throw new Error('min-sealed inválido');
}
export function checkSealedPrereqs(matches: MatchStub[], o: PrereqOptions): PrereqReport {
  validatePrereqOptions(o);
  const blockers: string[] = [];
  const seen = new Map<string, number>(); let missing = 0;
  for (const m of matches) { if (!m.id || !Number.isFinite(m.ts) || m.ts <= 0 || !Number.isFinite(patchKey(m.patch))) { missing++; continue; } seen.set(m.id, (seen.get(m.id) ?? 0) + 1); }
  const dups = [...seen.values()].filter((c) => c > 1).length;
  const uniq = new Map<string, MatchStub>(); for (const m of matches) if (m.id && Number.isFinite(m.ts) && m.ts > 0 && Number.isFinite(patchKey(m.patch)) && !uniq.has(m.id)) uniq.set(m.id, m);
  const train: string[] = [], sealed: string[] = [], emb: string[] = []; let oldPatch = 0, queueMissing = 0, otherQueue = 0; const patches: Record<string, number> = {};
  let trainMax: number | null = null, sMin: number | null = null, sMax: number | null = null;
  for (const m of uniq.values()) {
    if (m.ts <= o.cutoffMs) { train.push(m.id); trainMax = Math.max(trainMax ?? 0, m.ts); continue; }
    if (m.ts < o.cutoffMs + o.embargoMs) { emb.push(m.id); continue; }
    if (patchKey(m.patch) < patchKey(o.minPatch)) { oldPatch++; continue; }
    if (m.queue === null || m.queue === undefined || !Number.isFinite(m.queue)) { queueMissing++; continue; }
    if (m.queue !== 420) { otherQueue++; continue; }
    sealed.push(m.id); patches[m.patch] = (patches[m.patch] ?? 0) + 1; sMin = Math.min(sMin ?? Infinity, m.ts); sMax = Math.max(sMax ?? 0, m.ts);
  }
  if (dups > 0) blockers.push(`${dups} matchId duplicados en la caché (posible doble ingesta entre shards/refrescos)`);
  if (queueMissing > 0) blockers.push(`${queueMissing} partidas posteriores al embargo sin queueId (no se pueden clasificar: se bloquea en vez de excluir en silencio)`);
  if (missing > 0) blockers.push(`${missing} partidas sin id, instante o parche`);
  const trainSet = new Set(train); const overlap = sealed.filter((id) => trainSet.has(id)).length;
  if (overlap > 0) blockers.push(`${overlap} partidas en entrenamiento Y sellado`);
  if (train.length === 0) blockers.push('sin partidas de entrenamiento anteriores al corte');
  if (sealed.length < o.minSealed) blockers.push(`cohorte sellada insuficiente: ${sealed.length} < ${o.minSealed} (potencia mínima del protocolo)`);
  if (trainMax !== null && sMin !== null && !(sMin > trainMax)) blockers.push('el sellado no es estrictamente posterior al entrenamiento');
  return { verdict: blockers.length ? 'BLOCKED' : 'PASS', blockers,
    counts: { total: matches.length, duplicates: dups, train: train.length, embargo: emb.length, sealed: sealed.length, sealedAfterCutoffButOldPatch: oldPatch, otherQueue, queueMissing, missingFields: missing },
    sealedPatches: patches, trainMaxTs: trainMax, sealedMinTs: sMin, sealedMaxTs: sMax, trainIdsSha256: sha(train), sealedIdsSha256: sha(sealed), sealedIds: sealed.sort() };
}

function arg(n: string, d: string) { const i = process.argv.indexOf(`--${n}`); return i >= 0 && process.argv[i + 1] ? process.argv[i + 1] : d; }
function* walk(dir: string): Generator<string> { for (const e of fs.readdirSync(dir, { withFileTypes: true })) { const p = path.join(dir, e.name); if (e.isDirectory()) yield* walk(p); else if (e.name.endsWith('.json')) yield p; } }

if (process.argv[1] && /sealed_prereq_check\.ts$/.test(process.argv[1])) {
  const dir = arg('dir', '.cache/ladder');
  const o: PrereqOptions = { cutoffMs: Date.parse(arg('cutoff', '2026-12-21T23:59:59Z')), embargoMs: Number(arg('embargo-hours', '24')) * 3600_000, minPatch: arg('min-patch', '26.25'), minSealed: Number(arg('min-sealed', '16000')) };
  // Fail-closed: los parámetros preregistrados no se pueden cambiar desde la CLI (salvo --allow-nonprotocol, solo para pruebas; queda registrado).
  try { validatePrereqOptions(o); } catch (e) { console.error(`BLOQUEADO: ${(e as Error).message}`); process.exit(1); }
  const PROTO = o.cutoffMs === 1797897599000 && o.embargoMs === 24 * 3600_000 && o.minPatch === '26.25' && o.minSealed === 16000;
  if (!PROTO && !process.argv.includes('--allow-nonprotocol')) { console.error('BLOQUEADO: parámetros distintos de los preregistrados (cutoff 2026-12-21T23:59:59Z, embargo 24 h, parche 26.25, 16000). Use --allow-nonprotocol solo para pruebas.'); process.exit(1); }
  if (!fs.existsSync(dir)) { console.error(`BLOCKED: no existe ${dir}`); process.exit(2); }
  const ms: MatchStub[] = [];
  for (const f of walk(dir)) {
    try { const m = JSON.parse(fs.readFileSync(f, 'utf8')); ms.push({ id: m?.metadata?.matchId ?? '', ts: m?.info?.gameEndTimestamp ?? m?.info?.gameCreation ?? 0, patch: String(m?.info?.gameVersion ?? '').split('.').slice(0, 2).join('.'), queue: m?.info?.queueId ?? null }); } catch { /* ilegible: cuenta como campo faltante */ ms.push({ id: '', ts: 0, patch: '', queue: null }); }
  }
  const r = checkSealedPrereqs(ms, o);
  let head = ''; try { head = execSync('git rev-parse HEAD', { stdio: ['ignore', 'pipe', 'ignore'] }).toString().trim(); } catch { head = '(sin .git)'; }
  const fileSha = (p: string) => (fs.existsSync(p) ? crypto.createHash('sha256').update(fs.readFileSync(p)).digest('hex') : null);
  const frozen = ['src/research/unifiedRecommender.ts', 'src/research/recommenderEval.ts', 'scripts/eval_recommender.ts', 'src/research/bradleyTerry.ts', 'src/research/pairLogistic.ts', 'src/research/logisticRecommender.ts', 'src/research/playerHistory.ts', 'docs/sealed_eval_protocol.md'];
  const out = { createdAt: new Date().toISOString(), gitHead: head, options: { ...o, cutoffIso: new Date(o.cutoffMs).toISOString() }, ...r, sealedIds: undefined, frozenFileSha256: Object.fromEntries(frozen.map((f) => [f, fileSha(f)])) };
  fs.writeFileSync(arg('out', 'sealed_prereq.json'), JSON.stringify(out, null, 1));
  if (r.verdict === 'PASS') fs.writeFileSync(arg('manifest-out', 'sealed_manifest.json'), JSON.stringify({ manifest: { version: 1, matchIdsSha256: r.sealedIdsSha256, count: r.sealedIds.length, cutoffIso: out.options.cutoffIso }, matchIds: r.sealedIds }));
  console.log(`${r.verdict} · train ${r.counts.train} · embargo ${r.counts.embargo} · sellado ${r.counts.sealed} · duplicados ${r.counts.duplicates}`);
  for (const b of r.blockers) console.log(` - BLOQUEO: ${b}`);
  process.exit(r.verdict === 'PASS' ? 0 : 3);
}
