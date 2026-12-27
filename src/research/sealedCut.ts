/**
 * Corte temporal explícito (evaluación sellada). Semántica ÚNICA y documentada:
 *  - `--cut-ms C` = último milisegundo INCLUIDO en entrenamiento (train: ts <= C).
 *  - La frontera exclusiva que consume el evaluador (`splitTrainTest`: train < cutMs) es C + 1.
 *  - Partidas sin timestamp válido o con id duplicado NUNCA entran al entrenamiento (se cuentan aparte).
 */
export interface CutItem { id: string; t: number }
export interface CutResult {
  trainIdx: number[];            // índices (sobre la entrada) que entrenan, ordenados por tiempo, ids únicos
  exclusiveBoundaryMs: number;   // C + 1
  counts: { input: number; train: number; after: number; missingTs: number; duplicate: number; atBoundary: number };
}
export function splitByInclusiveCut(items: CutItem[], lastTrainMs: number): CutResult {
  if (!Number.isFinite(lastTrainMs) || lastTrainMs <= 0) throw new Error('cut-ms inválido');
  // Duplicados: se excluyen TODAS las copias (quedarse con "la primera" dependería del orden de entrada).
  const freq = new Map<string, number>(); for (const it of items) if (it.id) freq.set(it.id, (freq.get(it.id) ?? 0) + 1);
  const counts = { input: items.length, train: 0, after: 0, missingTs: 0, duplicate: 0, atBoundary: 0 };
  const keep: number[] = [];
  items.forEach((it, i) => {
    if (!Number.isFinite(it.t) || it.t <= 0) { counts.missingTs++; return; }
    if (it.id && (freq.get(it.id) ?? 0) > 1) { counts.duplicate++; return; }
    if (it.t <= lastTrainMs) { keep.push(i); counts.train++; if (it.t === lastTrainMs) counts.atBoundary++; } else counts.after++;
  });
  keep.sort((a, b) => items[a].t - items[b].t || a - b);
  return { trainIdx: keep, exclusiveBoundaryMs: lastTrainMs + 1, counts };
}

import crypto from 'node:crypto';
/**
 * Cohorte de prueba sellada EXACTA: la prueba = entradas cuyo id está en el manifiesto, ni una más ni una menos.
 * Falla (throw) si: hash del manifiesto ≠ ids, ids repetidos, algún id del manifiesto no está en la caché, o hay entradas repetidas.
 * Entrenamiento = entradas con ts < boundary (exclusiva) y fuera del manifiesto. Sin truncado (maxFast) ni muestreo.
 */
export function selectExactSealed<T extends { id: string; timestampMs: number }>(
  entries: readonly T[], matchIds: readonly string[], expectedSha256: string, exclusiveBoundaryMs: number, maxTest: number,
): { trainEntries: T[]; testEntries: T[] } {
  const ids = new Set(matchIds);
  if (ids.size !== matchIds.length) throw new Error('manifiesto sellado con ids repetidos');
  const sha = crypto.createHash('sha256').update([...matchIds].sort().join('\n')).digest('hex');
  if (sha !== expectedSha256) throw new Error('hash del manifiesto sellado no coincide con sus ids');
  const byId = new Map<string, T>();
  for (const e of entries) { if (byId.has(e.id)) throw new Error(`id duplicado en la caché de evaluación: ${e.id}`); byId.set(e.id, e); }
  const missing = matchIds.filter((id) => !byId.has(id));
  if (missing.length) throw new Error(`${missing.length} ids del manifiesto sellado no están en la caché (p.ej. ${missing[0]})`);
  if (maxTest < matchIds.length) throw new Error(`maxFast (${maxTest}) < cohorte sellada (${matchIds.length}): truncaría la prueba`);
  const testEntries = [...matchIds].sort().map((id) => byId.get(id) as T).sort((a, b) => a.timestampMs - b.timestampMs || a.id.localeCompare(b.id));
  const trainEntries = entries.filter((e) => e.timestampMs < exclusiveBoundaryMs && !ids.has(e.id)).sort((a, b) => a.timestampMs - b.timestampMs || a.id.localeCompare(b.id));
  return { trainEntries, testEntries };
}
