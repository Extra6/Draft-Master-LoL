/** El build principal debe responder al contexto: con rivales distintos no puede ser siempre el mismo (regresión: antes 1.00 builds distintos). */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { parseItemJson } from '../src/builds/itemCatalog';
import { getLadderBuild } from '../src/builds/ladderBuilds';
import { recommendBuilds } from '../src/builds/draftBuildReasoner';
import { OFFICIAL_173_CHAMPIONS } from '../src/utils/officialChampionsData';
import { ALL_ROLES } from '../src/utils/championRoles';

const raw = JSON.parse(fs.readFileSync(path.resolve('public/data/item.fallback.json'), 'utf8'));
const CATALOG = parseItemJson(String(raw.version ?? '16.24.1'), raw);
let seed = 7; const rnd = () => (seed = (seed * 1664525 + 1013904223) % 4294967296) / 4294967296;
const ids = OFFICIAL_173_CHAMPIONS.map((c) => c.id);
const comp = () => { const s = new Set<string>(); while (s.size < 5) s.add(ids[Math.floor(rnd() * ids.length)]); return [...s]; };
let cells = 0, distinct = 0, noStd = 0;
for (const champ of OFFICIAL_173_CHAMPIONS.slice(0, 60)) for (const role of ALL_ROLES) {
  const b = getLadderBuild(champ.id, role); if (!b || b.n < 150) continue;
  const sigs = new Set<string>(); cells++;
  for (let i = 0; i < 12; i++) {
    const o = recommendBuilds(b, CATALOG, champ.id, comp(), { adjustments: [] });
    if (!o.length) continue;
    if (!o.some((x) => x.key === 'standard')) noStd++;
    sigs.add(o[0].items.map((x) => x.id).sort((a, c) => a - c).join(','));
  }
  distinct += sigs.size;
}
assert.ok(cells > 30, 'celdas suficientes');
assert.equal(noStd, 0, 'siempre queda el estándar como alternativa');
assert.ok(distinct / cells >= 1.5, `diversidad del build principal: ${(distinct / cells).toFixed(2)} (mínimo 1,5; sin ventajas del ladder, solo necesidades del kit con respaldo)`);
console.log(`test_build_context_diversity OK (${cells} celdas, ${(distinct / cells).toFixed(2)} builds principales distintos de media)`);
