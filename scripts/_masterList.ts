/** Listas Diamante 4+ por región (.cache/master/<REGION>.json, fuera de git). Solo Node. */
import fs from 'node:fs';
import path from 'node:path';

/** Mínimo de jugadores Diamante 4+ (de 10) por partida: mayoría de alto rango; 10 sería estricto, 0 desactiva la verificación. */
export const DEFAULT_MIN_MASTER = 6;

export const MASTER_DIR = path.join('.cache', 'master');

export function saveMasterList(region: string, puuids: string[]) {
  fs.mkdirSync(MASTER_DIR, { recursive: true });
  const f = path.join(MASTER_DIR, `${region}.json`), tmp = f + '.tmp';
  fs.writeFileSync(tmp, JSON.stringify({ region, fetchedAt: new Date().toISOString(), puuids }));
  fs.renameSync(tmp, f);
}

/** Une las listas de las regiones pedidas (o todas). Devuelve también qué regiones faltan. */
export function loadMasterUnion(regions?: string[]): { puuids: Set<string>; found: string[]; missing: string[]; oldest: string | null } {
  const set = new Set<string>(); const found: string[] = []; let oldest: string | null = null;
  const want = regions?.map((r) => r.toUpperCase());
  if (fs.existsSync(MASTER_DIR)) for (const f of fs.readdirSync(MASTER_DIR)) {
    if (!f.endsWith('.json')) continue; const region = f.slice(0, -5).toUpperCase();
    if (want && !want.includes(region)) continue;
    try {
      const j = JSON.parse(fs.readFileSync(path.join(MASTER_DIR, f), 'utf8'));
      for (const p of j.puuids ?? []) set.add(p);
      found.push(region); if (!oldest || j.fetchedAt < oldest) oldest = j.fetchedAt;
    } catch { /* lista ilegible: cuenta como faltante */ }
  }
  return { puuids: set, found, missing: (want ?? []).filter((r) => !found.includes(r)), oldest };
}
