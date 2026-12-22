/**
 * Etiquetas de daño dominante derivadas de las builds reales de Diamante+ (`ladderBuilds.json`).
 * SOLO CLIENTE / SCRIPTS: no importar desde `server/` ni `autonomousDraftEngine.ts` para no inflar los bundles `api/*.js`.
 */
import type { Role } from '../types';
import type { ItemCatalog } from './itemCatalog';
import { OFFICIAL_173_CHAMPIONS } from '../utils/officialChampionsData';
import { MIN_BUILD_GAMES, resolveBuildSource } from './ladderBuilds';
import { recommendBuilds } from './draftBuildReasoner';

export type LadderDamageLabel = 'PHYSICAL' | 'MAGIC' | 'MIXED';

const ALL_ROLES: Role[] = ['TOP', 'JUNGLE', 'MID', 'ADC', 'SUPPORT'];

export function damageLabelKey(championId: string, role: Role): string {
  return `${championId.toLowerCase()}@${role}`;
}

function ownDamageToCanonical(own: 'AD' | 'AP' | 'MIX' | undefined): LadderDamageLabel | undefined {
  if (own === 'AD') return 'PHYSICAL';
  if (own === 'AP') return 'MAGIC';
  if (own === 'MIX') return 'MIXED';
  return undefined;
}

/**
 * Calcula el tipo de daño dominante real (`PHYSICAL` / `MAGIC` / `MIXED`) de un par campeón×rol
 * cuando tiene build directa de ladder con `n >= MIN_BUILD_GAMES` (30). Devuelve undefined sin muestra suficiente.
 */
export function resolveLadderDamageLabel(
  championId: string,
  role: Role,
  items: ItemCatalog | null,
): LadderDamageLabel | undefined {
  if (!items) return undefined;
  const src = resolveBuildSource(championId, role, undefined, undefined, items);
  if (!src.build || src.isFallbackToPrimary || src.games < MIN_BUILD_GAMES) return undefined;
  const std = recommendBuilds(src.build, items, championId, [], { adjustments: [] })[0];
  if (!std) return undefined;
  return ownDamageToCanonical(std.ownDamage);
}

/**
 * Mapa completo `${champLower}@${role} -> 'PHYSICAL' | 'MAGIC' | 'MIXED'` para alimentar
 * `scenarioContext.ladderDamageLabels` (cuando `useLadderDamageLabel: true`). Sin hardcodear campeones.
 */
export function buildLadderDamageLabelMap(
  items: ItemCatalog | null,
  champions: readonly { id: string }[] = OFFICIAL_173_CHAMPIONS,
): Record<string, LadderDamageLabel> {
  const out: Record<string, LadderDamageLabel> = {};
  if (!items) return out;
  for (const c of champions) {
    for (const role of ALL_ROLES) {
      const lbl = resolveLadderDamageLabel(c.id, role, items);
      if (lbl) out[damageLabelKey(c.id, role)] = lbl;
    }
  }
  return out;
}
