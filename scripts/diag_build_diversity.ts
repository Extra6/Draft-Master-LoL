/**
 * Diagnóstico: ¿el build principal que ve el usuario cambia con el contexto (rivales)?
 * Para cada campeón+rol con muestra suficiente se simulan N composiciones rivales aleatorias (de campeones reales del ladder)
 * y se mide qué fracción de veces el build en primer lugar (builds[0]) es distinto del más frecuente.
 * Uso: npx tsx scripts/diag_build_diversity.ts [N=40]
 */
import fs from 'node:fs';
import path from 'node:path';
import { parseItemJson } from '../src/builds/itemCatalog';
import { getLadderBuild } from '../src/builds/ladderBuilds';
import { recommendBuilds } from '../src/builds/draftBuildReasoner';
import { OFFICIAL_173_CHAMPIONS } from '../src/utils/officialChampionsData';
import { ALL_ROLES } from '../src/utils/championRoles';

const N = Number(process.argv[2] ?? 40);
const itemRaw = JSON.parse(fs.readFileSync(path.resolve('public/data/item.fallback.json'), 'utf8'));
const CATALOG = parseItemJson(String(itemRaw.version ?? '16.24.1'), itemRaw);
let seed = 12345; const rnd = () => (seed = (seed * 1664525 + 1013904223) % 4294967296) / 4294967296;
const ids = OFFICIAL_173_CHAMPIONS.map((c) => c.id);
const comp = () => { const s = new Set<string>(); while (s.size < 5) s.add(ids[Math.floor(rnd() * ids.length)]); return [...s]; };

let cells = 0, withAdapted = 0, distinctSum = 0, topSameAsModal = 0, trials = 0, adaptedPrimaryTrials = 0;
for (const champ of OFFICIAL_173_CHAMPIONS) for (const role of ALL_ROLES) {
  const b = getLadderBuild(champ.id, role); if (!b || b.n < 150) continue;
  cells++;
  const freq = new Map<string, number>(); let anyAdapted = false;
  for (let i = 0; i < N; i++) {
    const opts = recommendBuilds(b, CATALOG, champ.id, comp(), { adjustments: [] });
    if (!opts.length) continue;
    trials++;
    const first = opts[0];
    if (first.key === 'adapted') adaptedPrimaryTrials++;
    if (opts.some((o) => o.key === 'adapted')) anyAdapted = true;
    const sig = first.items.map((x) => x.id).sort((a, c) => a - c).join(',');
    freq.set(sig, (freq.get(sig) ?? 0) + 1);
  }
  if (anyAdapted) withAdapted++;
  distinctSum += freq.size;
  topSameAsModal += Math.max(0, ...freq.values());
}
console.log(JSON.stringify({ champRoleCells: cells, cellsWithAdaptedOption: withAdapted, trials,
  meanDistinctPrimaryBuilds: +(distinctSum / cells).toFixed(2),
  shareOfTrialsPrimaryEqualsModal: +(topSameAsModal / trials).toFixed(3),
  shareOfTrialsAdaptedIsPrimary: +(adaptedPrimaryTrials / trials).toFixed(3) }, null, 1));
