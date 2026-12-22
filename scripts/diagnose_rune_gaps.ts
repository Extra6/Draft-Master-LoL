/**
 * T1 — Diagnóstico de los pares "runes.emptyDespiteGames" (build n ≥ 25 pero recommendRunes devolvió [])
 * y de las opciones con pageIds: null (sin página completa en ladderBuilds.json).
 *
 * Clasifica cada par en:
 *  - A: muestra repartida / top keystone < 25 (pero sí está en keystones)
 *  - B: dato presente en pages/runes pero no leído como keystone por recommendRunes
 *  - C: dato ausente (ni keystones ni pages ni runes contienen keystones)
 *
 * No modifica datos ni lógica de producción. Genera docs/rune_gaps.md.
 */
import fs from 'node:fs';
import path from 'node:path';
import { OFFICIAL_173_CHAMPIONS } from '../src/utils/officialChampionsData';
import { ALL_ROLES, getRoleViabilityAssessment } from '../src/utils/championRoles';
import { ladderRoleViable } from '../src/utils/ladderMeta';
import { parseRunes } from '../src/builds/itemCatalog';
import { getLadderBuild } from '../src/builds/ladderBuilds';
import { recommendRunes, situationNeeds, teamProfile } from '../src/builds/draftBuildReasoner';
import type { Role } from '../src/types';

const runesRaw = JSON.parse(fs.readFileSync(path.resolve('public/data/en_US/runesReforged.json'), 'utf8'));
const RUNES = parseRunes('16.24.1', runesRaw);
const ap = teamProfile(['Ornn', 'LeeSin', 'Orianna', 'Jinx', 'Lulu']);
const en = teamProfile(['Aatrox', 'Viego', 'Ahri', 'Kaisa', 'Nautilus']);

type Cause = 'A' | 'B' | 'C';
interface GapRow {
  championId: string;
  role: Role;
  viable: boolean;
  n: number;
  raw: number;
  keystonesCount: number;
  topKsId: number | null;
  topKsName: string;
  topKsN: number;
  topKsShare: number;
  pagesCount: number;
  hasMatchingPage: boolean;
  runesCount: number;
  runesHasKeystone: boolean;
  shardsCount: number;
  cause: Cause;
  qualifiesLowSampleRule: boolean; // n_ks >= 8 && share >= 0.30
  note: string;
}

const rows: GapRow[] = [];
let nullPageOptions = 0;
let nullPageWithRunesArray = 0;
let nullPageNoPageInTop6 = 0;
let nullPageByPrimaryMismatch = 0;
const nullPageSamples: string[] = [];

for (const champ of OFFICIAL_173_CHAMPIONS) {
  for (const role of ALL_ROLES) {
    const b = getLadderBuild(champ.id, role);
    if (!b) continue;
    const isViable = getRoleViabilityAssessment(champ.id, role, champ.tags).tier !== 'NON_VIABLE' || ladderRoleViable(champ.id, role);
    const needs = situationNeeds(champ.id, ap, en);
    const opts = recommendRunes(b, RUNES, needs, 4);

    // Diagnóstico de opciones con pageIds: null (solo viables, igual que test_rune_sanity_all)
    if (getRoleViabilityAssessment(champ.id, role, champ.tags).tier !== 'NON_VIABLE') {
      for (const o of opts) {
        if (!o.pageIds) {
          nullPageOptions++;
          const hasInRunes = (b.runes ?? []).some(([id]) => id === o.keystoneId);
          if (hasInRunes) nullPageWithRunesArray++;
          const pagePrimaries = new Set(b.pages.map((p) => p.main[0]));
          if (b.pages.length >= 6 && !pagePrimaries.has(o.keystoneId)) nullPageNoPageInTop6++;
          else if (!pagePrimaries.has(o.keystoneId)) nullPageByPrimaryMismatch++;
          if (nullPageSamples.length < 15) {
            nullPageSamples.push(`${champ.id}@${role} ${o.keystone} (n=${o.games}, pages=${b.pages.length}, inRunes=${hasInRunes})`);
          }
        }
      }
    }

    if (Math.round(b.n) < 25 || opts.length > 0) continue;

    const topKs = b.keystones[0] ?? null;
    const topKsId = topKs ? topKs[0] : null;
    const topKsN = topKs ? topKs[1] : 0;
    const topKsShare = b.n > 0 ? topKsN / b.n : 0;
    const topKsName = topKsId ? (RUNES.runes.get(topKsId)?.name ?? `#${topKsId}`) : '—';
    const hasMatchingPage = topKsId !== null && b.pages.some((p) => p.main[0] === topKsId);
    const runesKeystones = (b.runes ?? []).filter(([id]) => RUNES.runes.get(id)?.slot === 0);
    const runesHasKeystone = runesKeystones.length > 0;
    const shardsCount = (b.shards ?? []).length;

    let cause: Cause;
    let note: string;
    if (b.keystones.length === 0 && (b.pages.length > 0 || runesHasKeystone)) {
      cause = 'B';
      note = `keystones vacío pero pages=${b.pages.length} / runesKeystones=${runesKeystones.length}`;
    } else if (b.keystones.length === 0) {
      cause = 'C';
      note = 'sin keystones, páginas ni runas de slot 0';
    } else {
      cause = 'A';
      note = `top ${topKsName} n=${topKsN.toFixed(1)} (${(topKsShare * 100).toFixed(1)}%) < 25`;
    }

    rows.push({
      championId: champ.id,
      role,
      viable: isViable,
      n: Math.round(b.n),
      raw: b.raw ?? 0,
      keystonesCount: b.keystones.length,
      topKsId,
      topKsName,
      topKsN: Math.round(topKsN * 10) / 10,
      topKsShare,
      pagesCount: b.pages.length,
      hasMatchingPage,
      runesCount: (b.runes ?? []).length,
      runesHasKeystone,
      shardsCount,
      cause,
      qualifiesLowSampleRule: cause === 'A' && topKsN >= 8 && topKsShare >= 0.3,
      note,
    });
  }
}

const byCause = {
  A: rows.filter((r) => r.cause === 'A'),
  B: rows.filter((r) => r.cause === 'B'),
  C: rows.filter((r) => r.cause === 'C'),
};
const qualifyCount = rows.filter((r) => r.qualifiesLowSampleRule).length;
const notQualifyCount = byCause.A.length - qualifyCount;
const withPageCount = byCause.A.filter((r) => r.hasMatchingPage).length;

const viableRows = rows.filter((r) => r.viable);
const md: string[] = [];
md.push('# Diagnóstico de huecos de runas (T1)');
md.push('');
md.push('Generado con `scripts/diagnose_rune_gaps.ts` sobre `src/data/ladderBuilds.json` y `public/data/en_US/runesReforged.json` (sin modificar lógica de producción).');
md.push('');
md.push('## Resumen de los pares `emptyDespiteGames` (`n ≥ 25`, `recommendRunes = []`)');
md.push('');
md.push(`- **Total pares diagnosticados (1:1 con \`audit_coverage.ts\`):** ${rows.length} (${viableRows.length} viables/ladder-viable + ${rows.length - viableRows.length} off-meta en \`ladderBuilds.json\`)`);
md.push(`- **Causa A (muestra repartida / top keystone < 25):** ${byCause.A.length} (${qualifyCount} cumplen \`n_ks ≥ 8 && share ≥ 30%\`; ${notQualifyCount} no la cumplen y deben caer a fallback al rol principal)`);
md.push(`- **Causa B (dato presente en pages/runes pero no leído como keystone):** ${byCause.B.length}`);
md.push(`- **Causa C (dato ausente):** ${byCause.C.length}`);
md.push(`- **Pares de causa A que SÍ tienen una página completa en \`b.pages\`:** ${withPageCount} / ${byCause.A.length}`);
md.push('');
md.push('## Resumen de opciones con `pageIds: null` (en una sola situación representativa)');
md.push('');
md.push(`- **Opciones sin página completa:** ${nullPageOptions}`);
md.push(`- **Por tope top-6 de \`b.pages\` (compacted):** ${nullPageNoPageInTop6}`);
md.push(`- **Por menos de 6 páginas (keystone secundaria sin página guardada ≥ minEff):** ${nullPageByPrimaryMismatch}`);
md.push(`- **Presentes en \`b.runes\` (dato parcial disponible):** ${nullPageWithRunesArray}`);
md.push('');
md.push('Nota técnica: `src/ladder/builds.ts` guarda hasta 6 `pages` (`top(..., 6, ...)`) y hasta 24 `runes`. Cuando un campeón tiene ≥6 variantes de su keystone principal, las keystones secundarias quedan en `b.keystones` (y a veces en `b.runes` / `b.shards`) pero sin página completa en `b.pages`. Es un dato legítimamente ausente en el compactado (Causa C para página completa) con **dato parcial disponible** en `b.runes` / `b.shards` / `b.pages` de otros slots.');
md.push('');
md.push('## Tabla completa de los pares `emptyDespiteGames`');
md.push('');
md.push('| Campeón | Rol | Viable | n | raw | Causa | Top keystone | n_ks | Share | ¿Página? | Shards | ¿Cumple n≥8 & ≥30%? |');
md.push('|---|---|:---:|---:|---:|:---:|---|---:|---:|:---:|---:|:---:|');
for (const r of rows.sort((a, b) => a.championId.localeCompare(b.championId) || a.role.localeCompare(b.role))) {
  md.push(`| ${r.championId} | ${r.role} | ${r.viable ? 'Sí' : 'No'} | ${r.n} | ${r.raw} | ${r.cause} | ${r.topKsName} | ${r.topKsN} | ${(r.topKsShare * 100).toFixed(1)}% | ${r.hasMatchingPage ? 'Sí' : 'No'} | ${r.shardsCount} | ${r.qualifiesLowSampleRule ? 'Sí' : 'No'} |`);
}
md.push('');
md.push('## Muestra de opciones `pageIds: null`');
md.push('');
for (const s of nullPageSamples) md.push(`- ${s}`);
md.push('');

fs.mkdirSync(path.resolve('docs'), { recursive: true });
fs.writeFileSync(path.resolve('docs/rune_gaps.md'), md.join('\n'), 'utf8');

console.log(`diagnose_rune_gaps: ${rows.length} pares emptyDespiteGames diagnosticados (${viableRows.length} viables + ${rows.length - viableRows.length} off-meta).`);
console.log(`  Causa A (muestra repartida / <25): ${byCause.A.length} (califican n≥8 & share≥30%: ${qualifyCount}; no califican: ${notQualifyCount}; con página completa: ${withPageCount})`);
console.log(`  Causa B (dato presente no leído): ${byCause.B.length}`);
console.log(`  Causa C (dato ausente): ${byCause.C.length}`);
console.log(`  pageIds:null (1 situación): ${nullPageOptions} (top-6 truncado: ${nullPageNoPageInTop6}, <6 páginas: ${nullPageByPrimaryMismatch}, presentes en b.runes: ${nullPageWithRunesArray})`);
