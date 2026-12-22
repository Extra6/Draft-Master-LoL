/**
 * T6 — Clasificación basada en datos reales de los 69 pares
 * `ladderRoleViable=true && !plausibleRoles` (n total del campeón ≥ 120).
 *
 * Umbrales explícitos y documentados:
 *  - JUGADA_REAL: share ≥ 8.0% y games ≥ 60 (respaldo sólido para proponer en championRoles.ts)
 *  - FLEX_SECUNDARIO: 5.0% ≤ share < 8.0% y games ≥ 30 (existe de forma constante pero menor)
 *  - RUIDO_O_ESCASA: games < 30 o share < 5.0% (no justifica ampliar plausibleRoles)
 *
 * Genera docs/flex_pairs.md. NO modifica championRoles.ts ni engine_golden.json.
 */
import fs from 'node:fs';
import path from 'node:path';
import { OFFICIAL_173_CHAMPIONS } from '../src/utils/officialChampionsData';
import { ALL_ROLES, getChampionRoleProfile, getRoleViabilityAssessment } from '../src/utils/championRoles';
import { ladderRolePopularity, ladderRoleViable } from '../src/utils/ladderMeta';
import type { Role } from '../src/types';

export const FLEX_REAL_MIN_SHARE = 0.08;
export const FLEX_REAL_MIN_GAMES = 60;
export const FLEX_SEC_MIN_SHARE = 0.05;
export const FLEX_SEC_MIN_GAMES = 30;
const MIN_TOTAL_GAMES = 120;

interface FlexRow {
  championId: string;
  role: Role;
  primaryRole: Role;
  currentPlausible: Role[];
  tier: string;
  games: number;
  total: number;
  share: number;
  classification: 'JUGADA_REAL' | 'FLEX_SECUNDARIO' | 'RUIDO_O_ESCASA';
}

const rows: FlexRow[] = [];
for (const c of OFFICIAL_173_CHAMPIONS) {
  const profile = getChampionRoleProfile(c.id);
  for (const r of ALL_ROLES) {
    if (!ladderRoleViable(c.id, r)) continue;
    const pop = ladderRolePopularity(c.id, r);
    if (!pop || pop.total < MIN_TOTAL_GAMES) continue;
    if (profile.plausibleRoles.includes(r)) continue;
    const tier = getRoleViabilityAssessment(c.id, r, c.tags).tier;
    const classification: FlexRow['classification'] =
      pop.share >= FLEX_REAL_MIN_SHARE && pop.games >= FLEX_REAL_MIN_GAMES ? 'JUGADA_REAL'
        : pop.share >= FLEX_SEC_MIN_SHARE && pop.games >= FLEX_SEC_MIN_GAMES ? 'FLEX_SECUNDARIO'
          : 'RUIDO_O_ESCASA';
    rows.push({
      championId: c.id,
      role: r,
      primaryRole: profile.primaryRole,
      currentPlausible: [...profile.plausibleRoles],
      tier,
      games: Math.round(pop.games),
      total: Math.round(pop.total),
      share: pop.share,
      classification,
    });
  }
}

rows.sort((a, b) => b.share - a.share || b.games - a.games);
const real = rows.filter((r) => r.classification === 'JUGADA_REAL');
const sec = rows.filter((r) => r.classification === 'FLEX_SECUNDARIO');
const noise = rows.filter((r) => r.classification === 'RUIDO_O_ESCASA');

const md: string[] = [];
md.push('# Clasificación de los 69 pares `ladderRoleViable && !plausibleRoles` (T6)');
md.push('');
md.push('Generado con `scripts/classify_flex_pairs.ts` sobre `src/data/ladderMeta.json` (solo campeones con `n_total ≥ 120`).');
md.push('');
md.push('## Umbrales explícitos');
md.push('');
md.push(`- **JUGADA_REAL:** \`share ≥ ${(FLEX_REAL_MIN_SHARE * 100).toFixed(0)}%\` y \`games ≥ ${FLEX_REAL_MIN_GAMES}\``);
md.push(`- **FLEX_SECUNDARIO:** \`share ≥ ${(FLEX_SEC_MIN_SHARE * 100).toFixed(0)}%\` y \`games ≥ ${FLEX_SEC_MIN_GAMES}\``);
md.push('- **RUIDO_O_ESCASA:** resto');
md.push('');
md.push('## Conteos');
md.push('');
md.push(`- **Total analizados:** ${rows.length}`);
md.push(`- **JUGADA_REAL:** ${real.length}`);
md.push(`- **FLEX_SECUNDARIO:** ${sec.length}`);
md.push(`- **RUIDO_O_ESCASA:** ${noise.length}`);
md.push('');
md.push('> **Decisión sobre `championRoles.ts`:** NO se aplicó automáticamente porque modificar `plausibleRoles` afecta `engine_golden.json` y el resolvedor de roles rivales. Se deja listado abajo como propuesta de parche separado para medir con `engine-compare` en CI.');
md.push('');
md.push('## Tabla completa');
md.push('');
md.push('| Campeón | Rol faltante | Principal | `plausibleRoles` actual | Tier | Partidas | Total | Share | Clasificación |');
md.push('|---|---|---|---|---|---:|---:|---:|---|');
for (const r of rows) {
  md.push(`| ${r.championId} | ${r.role} | ${r.primaryRole} | [${r.currentPlausible.join(', ')}] | ${r.tier} | ${r.games} | ${r.total} | ${(r.share * 100).toFixed(1)}% | ${r.classification} |`);
}
md.push('');
md.push('## Parche sugerido separado (NO aplicado en esta tanda)');
md.push('');
md.push('Añadir los pares `JUGADA_REAL` a `plausibleRoles` en `src/utils/championRoles.ts` detrás de una auditoría de `engine_golden.json` + CI `engine-compare`:');
md.push('');
for (const r of real) {
  md.push(`- \`${r.championId}\`: agregar \`'${r.role}'\` a \`plausibleRoles\` (${r.games}/${r.total} = ${(r.share * 100).toFixed(1)}%, tier actual \`${r.tier}\`)`);
}
md.push('');

fs.mkdirSync(path.resolve('docs'), { recursive: true });
fs.writeFileSync(path.resolve('docs/flex_pairs.md'), md.join('\n'), 'utf8');

console.log(`classify_flex_pairs: ${rows.length} pares clasificados.`);
console.log(`  JUGADA_REAL: ${real.length} | FLEX_SECUNDARIO: ${sec.length} | RUIDO_O_ESCASA: ${noise.length}`);
console.log(`  Top 8 JUGADA_REAL: ${real.slice(0, 8).map((r) => `${r.championId}@${r.role}(${(r.share * 100).toFixed(1)}%,n=${r.games})`).join(', ')}`);
