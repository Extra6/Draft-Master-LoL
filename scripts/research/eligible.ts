/** Único punto de carga del dataset competitivo principal para entrenamiento/evaluación/agregación. Falla si una fila no es elegible. */
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
export interface CoreRow { matchId: string; patch: string; winTeam: number; blue: number[]; red: number[]; players: { k: string; r: string; t: number; c: number; w: boolean }[]; tier: string; timelineSpec: string; bansStatus: string; qualityStatus: string; durationSec: number; gameStart: number | null }
export function loadEligibleCore(dir: string, opts: { fullOnly?: boolean } = {}): CoreRow[] {
  const out: CoreRow[] = [];
  for (const f of fs.readdirSync(dir).filter((x) => x.startsWith('drafts-') && x.endsWith('.jsonl.gz')).sort()) for (const l of zlib.gunzipSync(fs.readFileSync(path.join(dir, f))).toString().split('\n')) {
    if (!l) continue; const r = JSON.parse(l) as CoreRow;
    if (r.tier !== 'A_VALID' || !(r.timelineSpec === 'S1_SNAPSHOT' || r.timelineSpec === 'S2_FULL')) throw new Error(`Contaminación: ${r.matchId} no es elegible (tier=${r.tier}, timeline=${r.timelineSpec}) en ${f}`);
    if (opts.fullOnly && r.timelineSpec !== 'S2_FULL') continue;
    out.push(r);
  }
  return out;
}
