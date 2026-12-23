/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { ladderChampionStats, ladderRolePopularity, ladderRoleShare, ladderSummary } from './ladderMeta';
import { Champion, ChampionRoleProfile, DraftSlot, Role, RoleViabilityAssessment, RoleViabilityTier, Side } from '../types';
import { getChampionCapabilities } from './championCapabilities';
import { getChampionLaneProfile } from './championLaneProfiles';
import { getAbilityEffectProfile } from './abilityEffectProfiles';
import { proRoles, proChampion } from './proMeta';
import { expandPlausibleRolesWithLadder } from './ladderFlexRoles';

export const ALL_ROLES: Role[] = ['TOP', 'JUNGLE', 'MID', 'ADC', 'SUPPORT'];

export function normalizeChampionKey(champIdOrName: string): string {
  return (champIdOrName || '').toLowerCase().replace(/[^a-z0-9]/g, '');
}

/**
 * Explicit, curated registry of League of Legends champions with their
 * competitive primary role and plausible roles in high-level/professional play.
 * 
 * Rules:
 * 1. Only include competitive, strategic roles (no troll off-meta like Aatrox ADC or Yuumi Mid).
 * 2. Primary role is the most frequent/standard lane assignment.
 * 3. Plausible roles are genuine competitive flex options.
 */
export const CHAMPION_ROLE_PROFILES: Record<string, ChampionRoleProfile> = {
  // Top Laners
  aatrox: { primaryRole: 'TOP', plausibleRoles: ['TOP'], isFlex: false },
  ambessa: { primaryRole: 'TOP', plausibleRoles: ['TOP', 'MID', 'JUNGLE'], isFlex: true },
  camille: { primaryRole: 'TOP', plausibleRoles: ['TOP'], isFlex: false },
  chogath: { primaryRole: 'TOP', plausibleRoles: ['TOP', 'MID'], isFlex: true },
  darius: { primaryRole: 'TOP', plausibleRoles: ['TOP'], isFlex: false },
  drmundo: { primaryRole: 'TOP', plausibleRoles: ['TOP'], isFlex: false },
  fiora: { primaryRole: 'TOP', plausibleRoles: ['TOP'], isFlex: false },
  gangplank: { primaryRole: 'TOP', plausibleRoles: ['TOP'], isFlex: false },
  garen: { primaryRole: 'TOP', plausibleRoles: ['TOP'], isFlex: false },
  gnar: { primaryRole: 'TOP', plausibleRoles: ['TOP'], isFlex: false },
  gwen: { primaryRole: 'TOP', plausibleRoles: ['TOP', 'JUNGLE'], isFlex: true },
  illaoi: { primaryRole: 'TOP', plausibleRoles: ['TOP'], isFlex: false },
  irelia: { primaryRole: 'TOP', plausibleRoles: ['TOP', 'MID'], isFlex: true },
  jax: { primaryRole: 'TOP', plausibleRoles: ['TOP', 'JUNGLE'], isFlex: true },
  kayle: { primaryRole: 'TOP', plausibleRoles: ['TOP', 'MID'], isFlex: true },
  kennen: { primaryRole: 'TOP', plausibleRoles: ['TOP', 'MID'], isFlex: true },
  kled: { primaryRole: 'TOP', plausibleRoles: ['TOP'], isFlex: false },
  ksante: { primaryRole: 'TOP', plausibleRoles: ['TOP'], isFlex: false },
  malphite: { primaryRole: 'TOP', plausibleRoles: ['TOP', 'MID'], isFlex: true },
  mordekaiser: { primaryRole: 'TOP', plausibleRoles: ['TOP'], isFlex: false },
  nasus: { primaryRole: 'TOP', plausibleRoles: ['TOP'], isFlex: false },
  olaf: { primaryRole: 'TOP', plausibleRoles: ['TOP', 'JUNGLE'], isFlex: true },
  ornn: { primaryRole: 'TOP', plausibleRoles: ['TOP'], isFlex: false },
  pantheon: { primaryRole: 'SUPPORT', plausibleRoles: ['SUPPORT', 'MID', 'TOP', 'JUNGLE'], isFlex: true },
  quinn: { primaryRole: 'TOP', plausibleRoles: ['TOP', 'ADC'], isFlex: true },
  renekton: { primaryRole: 'TOP', plausibleRoles: ['TOP'], isFlex: false },
  riven: { primaryRole: 'TOP', plausibleRoles: ['TOP'], isFlex: false },
  rumble: { primaryRole: 'TOP', plausibleRoles: ['TOP', 'MID', 'JUNGLE'], isFlex: true },
  sett: { primaryRole: 'TOP', plausibleRoles: ['TOP', 'SUPPORT'], isFlex: true },
  shen: { primaryRole: 'TOP', plausibleRoles: ['TOP', 'SUPPORT'], isFlex: true },
  singed: { primaryRole: 'TOP', plausibleRoles: ['TOP'], isFlex: false },
  sion: { primaryRole: 'TOP', plausibleRoles: ['TOP'], isFlex: false },
  tahmkench: { primaryRole: 'TOP', plausibleRoles: ['TOP', 'SUPPORT'], isFlex: true },
  teemo: { primaryRole: 'TOP', plausibleRoles: ['TOP'], isFlex: false },
  trundle: { primaryRole: 'TOP', plausibleRoles: ['TOP', 'JUNGLE'], isFlex: true },
  tryndamere: { primaryRole: 'TOP', plausibleRoles: ['TOP'], isFlex: false },
  urgot: { primaryRole: 'TOP', plausibleRoles: ['TOP'], isFlex: false },
  volibear: { primaryRole: 'TOP', plausibleRoles: ['TOP', 'JUNGLE'], isFlex: true },
  yorick: { primaryRole: 'TOP', plausibleRoles: ['TOP'], isFlex: false },
  zaahen: { primaryRole: 'TOP', plausibleRoles: ['TOP', 'JUNGLE'], isFlex: true },

  // Junglers
  amumu: { primaryRole: 'JUNGLE', plausibleRoles: ['JUNGLE', 'SUPPORT'], isFlex: true },
  belveth: { primaryRole: 'JUNGLE', plausibleRoles: ['JUNGLE'], isFlex: false },
  briar: { primaryRole: 'JUNGLE', plausibleRoles: ['JUNGLE'], isFlex: false },
  diana: { primaryRole: 'JUNGLE', plausibleRoles: ['JUNGLE', 'MID', 'TOP'], isFlex: true },
  ekko: { primaryRole: 'JUNGLE', plausibleRoles: ['JUNGLE', 'MID'], isFlex: true },
  elise: { primaryRole: 'JUNGLE', plausibleRoles: ['JUNGLE'], isFlex: false },
  evelynn: { primaryRole: 'JUNGLE', plausibleRoles: ['JUNGLE'], isFlex: false },
  fiddlesticks: { primaryRole: 'JUNGLE', plausibleRoles: ['JUNGLE'], isFlex: false },
  gragas: { primaryRole: 'TOP', plausibleRoles: ['TOP', 'JUNGLE', 'MID'], isFlex: true },
  graves: { primaryRole: 'JUNGLE', plausibleRoles: ['JUNGLE'], isFlex: false },
  hecarim: { primaryRole: 'JUNGLE', plausibleRoles: ['JUNGLE'], isFlex: false },
  ivern: { primaryRole: 'JUNGLE', plausibleRoles: ['JUNGLE', 'SUPPORT'], isFlex: true },
  jarvaniv: { primaryRole: 'JUNGLE', plausibleRoles: ['JUNGLE'], isFlex: false },
  karthus: { primaryRole: 'JUNGLE', plausibleRoles: ['JUNGLE', 'ADC'], isFlex: true },
  kayn: { primaryRole: 'JUNGLE', plausibleRoles: ['JUNGLE'], isFlex: false },
  khazix: { primaryRole: 'JUNGLE', plausibleRoles: ['JUNGLE'], isFlex: false },
  kindred: { primaryRole: 'JUNGLE', plausibleRoles: ['JUNGLE'], isFlex: false },
  leesin: { primaryRole: 'JUNGLE', plausibleRoles: ['JUNGLE'], isFlex: false },
  lillia: { primaryRole: 'JUNGLE', plausibleRoles: ['JUNGLE'], isFlex: false },
  maokai: { primaryRole: 'JUNGLE', plausibleRoles: ['JUNGLE', 'SUPPORT', 'TOP'], isFlex: true },
  masteryi: { primaryRole: 'JUNGLE', plausibleRoles: ['JUNGLE'], isFlex: false },
  monkeyking: { primaryRole: 'JUNGLE', plausibleRoles: ['JUNGLE', 'TOP'], isFlex: true },
  wukong: { primaryRole: 'JUNGLE', plausibleRoles: ['JUNGLE', 'TOP'], isFlex: true },
  nidalee: { primaryRole: 'JUNGLE', plausibleRoles: ['JUNGLE'], isFlex: false },
  nocturne: { primaryRole: 'JUNGLE', plausibleRoles: ['JUNGLE'], isFlex: false },
  nunu: { primaryRole: 'JUNGLE', plausibleRoles: ['JUNGLE'], isFlex: false },
  poppy: { primaryRole: 'JUNGLE', plausibleRoles: ['TOP', 'JUNGLE', 'SUPPORT'], isFlex: true },
  rammus: { primaryRole: 'JUNGLE', plausibleRoles: ['JUNGLE'], isFlex: false },
  reksai: { primaryRole: 'JUNGLE', plausibleRoles: ['JUNGLE'], isFlex: false },
  rengar: { primaryRole: 'JUNGLE', plausibleRoles: ['JUNGLE', 'TOP'], isFlex: true },
  sejuani: { primaryRole: 'JUNGLE', plausibleRoles: ['JUNGLE', 'TOP'], isFlex: true },
  shaco: { primaryRole: 'JUNGLE', plausibleRoles: ['JUNGLE', 'SUPPORT'], isFlex: true },
  shyvana: { primaryRole: 'JUNGLE', plausibleRoles: ['JUNGLE'], isFlex: false },
  skarner: { primaryRole: 'JUNGLE', plausibleRoles: ['JUNGLE', 'TOP'], isFlex: true },
  udyr: { primaryRole: 'JUNGLE', plausibleRoles: ['JUNGLE', 'TOP'], isFlex: true },
  vi: { primaryRole: 'JUNGLE', plausibleRoles: ['JUNGLE'], isFlex: false },
  viego: { primaryRole: 'JUNGLE', plausibleRoles: ['JUNGLE', 'MID'], isFlex: true },
  warwick: { primaryRole: 'JUNGLE', plausibleRoles: ['JUNGLE', 'TOP'], isFlex: true },
  xinzhao: { primaryRole: 'JUNGLE', plausibleRoles: ['JUNGLE'], isFlex: false },
  zac: { primaryRole: 'JUNGLE', plausibleRoles: ['JUNGLE', 'TOP'], isFlex: true },

  // Mid Laners
  ahri: { primaryRole: 'MID', plausibleRoles: ['MID'], isFlex: false },
  akali: { primaryRole: 'MID', plausibleRoles: ['MID', 'TOP'], isFlex: true },
  akshan: { primaryRole: 'MID', plausibleRoles: ['MID', 'TOP'], isFlex: true },
  anivia: { primaryRole: 'MID', plausibleRoles: ['MID'], isFlex: false },
  annie: { primaryRole: 'MID', plausibleRoles: ['MID', 'SUPPORT'], isFlex: true },
  aurelionsol: { primaryRole: 'MID', plausibleRoles: ['MID'], isFlex: false },
  aurora: { primaryRole: 'MID', plausibleRoles: ['MID', 'TOP'], isFlex: true },
  azir: { primaryRole: 'MID', plausibleRoles: ['MID'], isFlex: false },
  brand: { primaryRole: 'SUPPORT', plausibleRoles: ['SUPPORT', 'MID', 'JUNGLE'], isFlex: true },
  cassiopeia: { primaryRole: 'MID', plausibleRoles: ['MID'], isFlex: false },
  corki: { primaryRole: 'MID', plausibleRoles: ['MID', 'ADC'], isFlex: true },
  fizz: { primaryRole: 'MID', plausibleRoles: ['MID'], isFlex: false },
  galio: { primaryRole: 'MID', plausibleRoles: ['MID', 'SUPPORT'], isFlex: true },
  heimerdinger: { primaryRole: 'SUPPORT', plausibleRoles: ['SUPPORT', 'MID', 'TOP'], isFlex: true },
  hwei: { primaryRole: 'MID', plausibleRoles: ['MID', 'SUPPORT'], isFlex: true },
  jayce: { primaryRole: 'TOP', plausibleRoles: ['TOP', 'MID', 'JUNGLE'], isFlex: true },
  kassadin: { primaryRole: 'MID', plausibleRoles: ['MID'], isFlex: false },
  katarina: { primaryRole: 'MID', plausibleRoles: ['MID'], isFlex: false },
  leblanc: { primaryRole: 'MID', plausibleRoles: ['MID'], isFlex: false },
  lissandra: { primaryRole: 'MID', plausibleRoles: ['MID'], isFlex: false },
  locke: { primaryRole: 'MID', plausibleRoles: ['MID', 'JUNGLE'], isFlex: true },
  lux: { primaryRole: 'SUPPORT', plausibleRoles: ['SUPPORT', 'MID'], isFlex: true },
  malzahar: { primaryRole: 'MID', plausibleRoles: ['MID'], isFlex: false },
  mel: { primaryRole: 'MID', plausibleRoles: ['MID', 'SUPPORT'], isFlex: true },
  naafiri: { primaryRole: 'MID', plausibleRoles: ['MID', 'JUNGLE'], isFlex: true },
  neeko: { primaryRole: 'MID', plausibleRoles: ['MID', 'SUPPORT'], isFlex: true },
  orianna: { primaryRole: 'MID', plausibleRoles: ['MID'], isFlex: false },
  qiyana: { primaryRole: 'MID', plausibleRoles: ['MID'], isFlex: false },
  ryze: { primaryRole: 'MID', plausibleRoles: ['MID', 'TOP'], isFlex: true },
  swain: { primaryRole: 'SUPPORT', plausibleRoles: ['SUPPORT', 'MID', 'ADC'], isFlex: true },
  sylas: { primaryRole: 'MID', plausibleRoles: ['MID', 'TOP', 'JUNGLE'], isFlex: true },
  syndra: { primaryRole: 'MID', plausibleRoles: ['MID'], isFlex: false },
  taliyah: { primaryRole: 'MID', plausibleRoles: ['MID', 'JUNGLE'], isFlex: true },
  talon: { primaryRole: 'MID', plausibleRoles: ['MID', 'JUNGLE'], isFlex: true },
  twistedfate: { primaryRole: 'MID', plausibleRoles: ['MID', 'TOP', 'ADC'], isFlex: true },
  veigar: { primaryRole: 'MID', plausibleRoles: ['MID', 'SUPPORT'], isFlex: true },
  velkoz: { primaryRole: 'SUPPORT', plausibleRoles: ['SUPPORT', 'MID'], isFlex: true },
  vex: { primaryRole: 'MID', plausibleRoles: ['MID'], isFlex: false },
  viktor: { primaryRole: 'MID', plausibleRoles: ['MID'], isFlex: false },
  vladimir: { primaryRole: 'MID', plausibleRoles: ['MID', 'TOP'], isFlex: true },
  xerath: { primaryRole: 'SUPPORT', plausibleRoles: ['SUPPORT', 'MID'], isFlex: true },
  yasuo: { primaryRole: 'MID', plausibleRoles: ['MID', 'TOP', 'ADC'], isFlex: true },
  yone: { primaryRole: 'MID', plausibleRoles: ['MID', 'TOP'], isFlex: true },
  zed: { primaryRole: 'MID', plausibleRoles: ['MID'], isFlex: false },
  ziggs: { primaryRole: 'MID', plausibleRoles: ['MID', 'ADC'], isFlex: true },
  zoe: { primaryRole: 'MID', plausibleRoles: ['MID'], isFlex: false },

  // AD Carries / Marksmen
  aphelios: { primaryRole: 'ADC', plausibleRoles: ['ADC'], isFlex: false },
  ashe: { primaryRole: 'ADC', plausibleRoles: ['ADC', 'SUPPORT'], isFlex: true },
  caitlyn: { primaryRole: 'ADC', plausibleRoles: ['ADC'], isFlex: false },
  draven: { primaryRole: 'ADC', plausibleRoles: ['ADC'], isFlex: false },
  ezreal: { primaryRole: 'ADC', plausibleRoles: ['ADC'], isFlex: false },
  jhin: { primaryRole: 'ADC', plausibleRoles: ['ADC'], isFlex: false },
  jinx: { primaryRole: 'ADC', plausibleRoles: ['ADC'], isFlex: false },
  kaisa: { primaryRole: 'ADC', plausibleRoles: ['ADC'], isFlex: false },
  kalista: { primaryRole: 'ADC', plausibleRoles: ['ADC'], isFlex: false },
  kogmaw: { primaryRole: 'ADC', plausibleRoles: ['ADC'], isFlex: false },
  lucian: { primaryRole: 'ADC', plausibleRoles: ['ADC', 'MID'], isFlex: true },
  missfortune: { primaryRole: 'ADC', plausibleRoles: ['ADC', 'SUPPORT'], isFlex: true },
  nilah: { primaryRole: 'ADC', plausibleRoles: ['ADC'], isFlex: false },
  samira: { primaryRole: 'ADC', plausibleRoles: ['ADC'], isFlex: false },
  sivir: { primaryRole: 'ADC', plausibleRoles: ['ADC'], isFlex: false },
  smolder: { primaryRole: 'ADC', plausibleRoles: ['ADC', 'MID'], isFlex: true },
  tristana: { primaryRole: 'ADC', plausibleRoles: ['ADC', 'MID'], isFlex: true },
  twitch: { primaryRole: 'ADC', plausibleRoles: ['ADC'], isFlex: false },
  varus: { primaryRole: 'ADC', plausibleRoles: ['ADC', 'MID'], isFlex: true },
  vayne: { primaryRole: 'ADC', plausibleRoles: ['ADC', 'TOP'], isFlex: true },
  xayah: { primaryRole: 'ADC', plausibleRoles: ['ADC'], isFlex: false },
  yunara: { primaryRole: 'ADC', plausibleRoles: ['ADC'], isFlex: false },
  zeri: { primaryRole: 'ADC', plausibleRoles: ['ADC'], isFlex: false },

  // Supports
  alistar: { primaryRole: 'SUPPORT', plausibleRoles: ['SUPPORT'], isFlex: false },
  bard: { primaryRole: 'SUPPORT', plausibleRoles: ['SUPPORT'], isFlex: false },
  blitzcrank: { primaryRole: 'SUPPORT', plausibleRoles: ['SUPPORT'], isFlex: false },
  braum: { primaryRole: 'SUPPORT', plausibleRoles: ['SUPPORT'], isFlex: false },
  janna: { primaryRole: 'SUPPORT', plausibleRoles: ['SUPPORT'], isFlex: false },
  karma: { primaryRole: 'SUPPORT', plausibleRoles: ['SUPPORT', 'MID'], isFlex: true },
  leona: { primaryRole: 'SUPPORT', plausibleRoles: ['SUPPORT'], isFlex: false },
  lulu: { primaryRole: 'SUPPORT', plausibleRoles: ['SUPPORT'], isFlex: false },
  milio: { primaryRole: 'SUPPORT', plausibleRoles: ['SUPPORT'], isFlex: false },
  morgana: { primaryRole: 'SUPPORT', plausibleRoles: ['SUPPORT', 'MID', 'JUNGLE'], isFlex: true },
  nami: { primaryRole: 'SUPPORT', plausibleRoles: ['SUPPORT'], isFlex: false },
  nautilus: { primaryRole: 'SUPPORT', plausibleRoles: ['SUPPORT', 'JUNGLE', 'MID'], isFlex: true },
  pyke: { primaryRole: 'SUPPORT', plausibleRoles: ['SUPPORT'], isFlex: false },
  rakan: { primaryRole: 'SUPPORT', plausibleRoles: ['SUPPORT'], isFlex: false },
  rell: { primaryRole: 'SUPPORT', plausibleRoles: ['SUPPORT'], isFlex: false },
  renata: { primaryRole: 'SUPPORT', plausibleRoles: ['SUPPORT'], isFlex: false },
  renataglasc: { primaryRole: 'SUPPORT', plausibleRoles: ['SUPPORT'], isFlex: false },
  senna: { primaryRole: 'SUPPORT', plausibleRoles: ['SUPPORT', 'ADC'], isFlex: true },
  seraphine: { primaryRole: 'SUPPORT', plausibleRoles: ['SUPPORT', 'ADC', 'MID'], isFlex: true },
  sona: { primaryRole: 'SUPPORT', plausibleRoles: ['SUPPORT'], isFlex: false },
  soraka: { primaryRole: 'SUPPORT', plausibleRoles: ['SUPPORT'], isFlex: false },
  taric: { primaryRole: 'SUPPORT', plausibleRoles: ['SUPPORT'], isFlex: false },
  thresh: { primaryRole: 'SUPPORT', plausibleRoles: ['SUPPORT'], isFlex: false },
  yuumi: { primaryRole: 'SUPPORT', plausibleRoles: ['SUPPORT'], isFlex: false },
  zilean: { primaryRole: 'SUPPORT', plausibleRoles: ['SUPPORT', 'MID'], isFlex: true },
  zyra: { primaryRole: 'SUPPORT', plausibleRoles: ['SUPPORT', 'JUNGLE'], isFlex: true },
};

/**
 * Returns the champion role profile. If not explicitly registered, derives a safe,
 * conservative single-role profile based on champion tags without inventing false flex roles.
 */
export function getChampionRoleProfile(
  champIdOrName: string,
  tags?: string[]
): ChampionRoleProfile {
  const base = getBaseRoleProfile(champIdOrName, tags);
  return withProEvidence(champIdOrName, base);
}

/**
 * Capa opt-in (apagada por defecto): amplía `plausibleRoles` con evidencia de ladder (`JUGADA_REAL` y,
 * opcionalmente, `FLEX_SECUNDARIO`) sin modificar el registro base ni la salida cuando está apagada.
 */
export function getChampionRoleProfileWithLadderFlex(
  champIdOrName: string,
  tags?: string[],
  opts?: { flexRolesFromLadder?: boolean; flexRolesIncludeSecondary?: boolean }
): ChampionRoleProfile {
  const base = getChampionRoleProfile(champIdOrName, tags);
  if (!opts?.flexRolesFromLadder) return base;
  const expanded = expandPlausibleRolesWithLadder(champIdOrName, base.plausibleRoles, {
    includeSecondary: Boolean(opts.flexRolesIncludeSecondary),
  });
  if (expanded.length === base.plausibleRoles.length) return base;
  return {
    primaryRole: base.primaryRole,
    plausibleRoles: expanded,
    isFlex: expanded.length >= 2,
  };
}

const proProfileCache = new Map<string, ChampionRoleProfile>();
/**
 * Enriquece `plausibleRoles` con tendencias competitivas profesionales (`proMeta.json`)
 * sin que datos pro con muestra débil o contradictorios frente a ladder D4+ sobrescriban `primaryRole`.
 * Cuando ladder está desactivado (`DM_DISABLE_LADDER=1`), conserva el criterio pro histórico para compatibilidad golden;
 * la separación completa sin sobrescritura vive en `getRoleEvidenceBreakdown`. Nunca quita roles.
 */
function withProEvidence(id: string, base: ChampionRoleProfile): ChampionRoleProfile {
  // No cachear entre cambios de disponibilidad de ladder: incluir bandera en la clave.
  const baseLad = ladderRolePopularity(id, base.primaryRole);
  const k = `${normalizeChampionKey(id)}|${base.primaryRole}|${baseLad ? 'L' : 'N'}`;
  const hit = proProfileCache.get(k);
  if (hit) return hit;
  const pro = proRoles(id, 0.08);
  const pc = proChampion(id);
  const proEff = pc?.effectiveGames ?? 0;
  let out = base;
  if (pro && pro.length) {
    const plausible = [...base.plausibleRoles];
    for (const r of pro) if (!plausible.includes(r.role)) plausible.push(r.role);
    let primary = base.primaryRole;
    if (pro[0].share >= 0.6 && pro[0].role !== base.primaryRole) {
      const proLad = ladderRolePopularity(id, pro[0].role);
      const ladderContradictsPro = Boolean(
        baseLad && proLad && (baseLad.games >= 30 && baseLad.games > proLad.games)
      );
      const weakProWithLadder = Boolean(baseLad && baseLad.games >= 30 && proEff < 30);
      if (!ladderContradictsPro && !weakProWithLadder) {
        primary = pro[0].role;
      }
    }
    const ordered = [primary, ...plausible.filter(r => r !== primary)];
    const strong = pro.filter(r => r.share >= 0.15).length;
    const second = pro[1]?.share ?? 0;
    const isFlex = strong >= 2 ? true : base.isFlex && second >= 0.05;
    if (primary !== base.primaryRole || ordered.length !== base.plausibleRoles.length || isFlex !== base.isFlex) {
      out = { primaryRole: primary, plausibleRoles: ordered, isFlex };
    }
  }
  proProfileCache.set(k, out);
  return out;
}

function getBaseRoleProfile(
  champIdOrName: string,
  tags?: string[]
): ChampionRoleProfile {
  const normKey = normalizeChampionKey(champIdOrName);
  if (CHAMPION_ROLE_PROFILES[normKey]) {
    return CHAMPION_ROLE_PROFILES[normKey];
  }

  // Fallback for custom or unmapped champions: derive STRICT singular role from tags
  const lowerTags = (tags || []).map((t) => t.toLowerCase());
  let fallbackRole: Role = 'TOP';

  if (lowerTags.includes('marksman')) {
    fallbackRole = 'ADC';
  } else if (lowerTags.includes('support')) {
    fallbackRole = 'SUPPORT';
  } else if (lowerTags.includes('mage')) {
    fallbackRole = 'MID';
  } else if (lowerTags.includes('assassin')) {
    fallbackRole = 'MID';
  } else if (lowerTags.includes('fighter') || lowerTags.includes('tank')) {
    fallbackRole = 'TOP';
  }

  return {
    primaryRole: fallbackRole,
    plausibleRoles: [fallbackRole],
    isFlex: false,
  };
}

/**
 * Backwards-compatible helper returning all plausible roles for a champion.
 */
export function getChampRoles(
  champ: Champion | { id?: string; name?: string; tags?: string[] }
): Role[] {
  const idOrName = champ.id || champ.name || '';
  const profile = getChampionRoleProfile(idOrName, champ.tags);
  return profile.plausibleRoles;
}

/**
 * Helper to check if a champion is a recognized competitive flex pick.
 */
export function isChampionFlex(champIdOrName: string): boolean {
  const profile = getChampionRoleProfile(champIdOrName);
  return profile.isFlex;
}

/**
 * Evaluates structural viability of ANY champion (173) in ANY of the 5 positions (865 combinations)
 * using factual kit capabilities and lane profile metrics — zero rigid allowlists.
 */
function structuralRoleViability(
  champIdOrName: string,
  role: Role,
  tags?: string[]
): RoleViabilityAssessment {
  const profile = getChampionRoleProfile(champIdOrName, tags);
  const caps = getChampionCapabilities(champIdOrName);
  const laneProf = getChampionLaneProfile(champIdOrName);
  const abProf = getAbilityEffectProfile(champIdOrName);

  const isPrimary = profile.primaryRole === role;
  const isPlausible = profile.plausibleRoles.includes(role);
  const hasHardCC = Boolean(
    caps.crowdControl.hasKnockup ||
    caps.crowdControl.hasSuppression ||
    caps.crowdControl.hasHook ||
    caps.crowdControl.hasWallStun ||
    caps.crowdControl.hasPointAndClickCC ||
    abProf.appliesStates.some(s => ['STUN', 'ROOT', 'KNOCKUP', 'SUPPRESSION', 'CHARM', 'TAUNT', 'FEAR', 'SLEEP'].includes(s.state))
  );
  const hasUtilityOrPeel = Boolean(
    caps.utility.hasEnchanterSteroid ||
    caps.crowdControl.hasDisengagePeel ||
    caps.defensive.hasAllyRescue
  );
  const isRanged = !caps.isMelee || Boolean(caps.attackProfile && !caps.attackProfile.isMeleeEarly);
  const hasWaveclear = laneProf?.waveclear === 'HIGH' || laneProf?.waveclear === 'VERY_HIGH' || laneProf?.waveclear === 'MEDIUM';
  const hasSustain = laneProf?.laneSustain === 'HIGH' || laneProf?.laneSustain === 'VERY_HIGH' || laneProf?.laneSustain === 'MEDIUM';
  const hasPoke = laneProf?.poke === 'HIGH' || laneProf?.poke === 'VERY_HIGH' || laneProf?.poke === 'MEDIUM';

  // Tier 1 & Tier 2: Established primary / competitive flex roles
  if (isPrimary && profile.isFlex && profile.plausibleRoles.length >= 2) {
    return {
      tier: 'VIABLE_FLEX',
      label: 'Flex viable',
      flexScore: Math.min(100, 74 + (profile.plausibleRoles.length - 1) * 10),
      isFlexAmbiguityRelevant: true,
      justification: `${role} es posición primaria dentro de un perfil competitivo flexible (${profile.plausibleRoles.join('/')}) que mantiene ambigüedad real en draft.`,
      costSummary: null
    };
  }

  if (isPlausible && !isPrimary) {
    const ambiguityStrong = profile.plausibleRoles.length >= 2;
    return {
      tier: 'VIABLE_FLEX',
      label: 'Flex viable',
      flexScore: ambiguityStrong ? 82 : 70,
      isFlexAmbiguityRelevant: ambiguityStrong,
      justification: `${role} forma parte de las posiciones competitivas establecidas (${profile.plausibleRoles.join('/')}) con base mecánica validada.`,
      costSummary: null
    };
  }

  if (isPrimary) {
    return {
      tier: 'PRIMARY_STANDARD',
      label: 'Posición estándar focalizada',
      flexScore: 52,
      isFlexAmbiguityRelevant: false,
      justification: `${role} es la asignación principal de este campeón; no oculta el rol ante el rival, pero maximiza su economía de kit.`,
      costSummary: null
    };
  }

  // Attached-host enchanters in solo/jungle roles: structurally non-viable
  if (caps.utility.requiresAttachedHost && role !== 'SUPPORT') {
    return {
      tier: 'NON_VIABLE',
      label: 'Pick no viable',
      flexScore: 8,
      isFlexAmbiguityRelevant: false,
      justification: `Requiere aliado anfitrión para operar eficientemente; fuera de SUPPORT pierde presencia de línea, limpieza y control de mapa.`,
      costSummary: `Déficit crítico de waveclear, presión y duelo en ${role}.`
    };
  }

  // Evaluate off-meta feasibility dynamically per role
  if (role === 'TOP' || role === 'MID') {
    const canSoloLane = isRanged || hasWaveclear || hasSustain || caps.offensive.isAutoAttackReliant || caps.mobility.hasDashes;
    if (canSoloLane && (hasWaveclear || hasSustain || hasPoke || caps.mobility.dashIntensity !== 'NONE')) {
      const adjacentSolo = (profile.primaryRole === 'TOP' && role === 'MID') || (profile.primaryRole === 'MID' && role === 'TOP');
      if (adjacentSolo && (hasWaveclear || hasPoke || hasSustain)) {
        return {
          tier: 'SITUATIONAL_FLEX',
          label: 'Flex situacional',
          flexScore: 64,
          isFlexAmbiguityRelevant: true,
          justification: `Puede operar entre líneas solitarias (${profile.primaryRole}/${role}) gracias a su limpieza de oleadas o capacidad de intercambio.`,
          costSummary: `Vulnerabilidad condicional según el alcance o presión de jungla en ${role}.`
        };
      }
      return {
        tier: 'OFF_META_PLAYABLE',
        label: 'Off-meta jugable',
        flexScore: 48,
        isFlexAmbiguityRelevant: false,
        justification: `Asignación no convencional en ${role}, jugable cuando se busca explotar un matchup específico gracias a su presión/limpieza.`,
        costSummary: `Sacrifica funciones clásicas de ${role} (p. ej. rango o prioridad temprana estándar).`
      };
    }
    return {
      tier: 'STRUCTURALLY_COSTLY',
      label: 'Pick estructuralmente costoso',
      flexScore: 26,
      isFlexAmbiguityRelevant: false,
      justification: `Carece de limpieza consistente o herramientas de supervivencia autónoma para estabilizar ${role}.`,
      costSummary: `Alto coste estructural en control de oleada y economía de experiencia en ${role}.`
    };
  }

  if (role === 'JUNGLE') {
    const isEnchanterNonCarry =
      caps.utility.hasEnchanterSteroid &&
      !caps.offensive.isAutoAttackReliant &&
      !caps.utility.inflatedResistancesTank;
    const isFragileLaneCaster =
      caps.utility.lowMobilitySquishy &&
      !hasSustain &&
      !caps.offensive.isAutoAttackReliant;

    if (isEnchanterNonCarry) {
      return {
        tier: 'NON_VIABLE',
        label: 'Pick no viable',
        flexScore: 10,
        isFlexAmbiguityRelevant: false,
        justification: `Perfil de soporte/encantador sin daño sostenido de campamentos ni ritmo autónomo de despeje en JUNGLE.`,
        costSummary: `Despeje inviable y vulnerabilidad crítica frente a invasiones en JUNGLE.`
      };
    }

    const hasClearAndGank =
      !isFragileLaneCaster &&
      (hasWaveclear || caps.offensive.isAutoAttackReliant || caps.utility.inflatedResistancesTank) &&
      (hasHardCC || caps.mobility.hasDashes || hasSustain);

    if (hasClearAndGank) {
      return {
        tier: 'OFF_META_PLAYABLE',
        label: 'Off-meta jugable',
        flexScore: 44,
        isFlexAmbiguityRelevant: false,
        justification: `Posee herramientas mecánicas de limpieza, sostenimiento o control para ejecutar rutas de jungla en contextos específicos.`,
        costSummary: `Ritmo de primer despeje e invasión más frágil que un jungla nativo.`
      };
    }
    if (!hasSustain && caps.utility.lowMobilitySquishy && !hasHardCC) {
      return {
        tier: 'NON_VIABLE',
        label: 'Pick no viable',
        flexScore: 14,
        isFlexAmbiguityRelevant: false,
        justification: `Sin sostenimiento, despeje en área ni movilidad para rotar/contestar campamentos en JUNGLE.`,
        costSummary: `Riesgo severo de invasión y atraso de nivel en jungla.`
      };
    }
    return {
      tier: 'STRUCTURALLY_COSTLY',
      label: 'Pick estructuralmente costoso',
      flexScore: 26,
      isFlexAmbiguityRelevant: false,
      justification: `Despeje o presión de emboscadas insuficiente frente a junglas dedicados.`,
      costSummary: `Cede prioridad en cangrejos y objetivos neutrales tempranos.`
    };
  }

  if (role === 'ADC') {
    const canBotCarry = isRanged && (caps.offensive.isAutoAttackReliant || hasWaveclear || hasPoke);
    if (canBotCarry) {
      return {
        tier: isRanged && !caps.offensive.isAutoAttackReliant ? 'OFF_META_PLAYABLE' : 'SITUATIONAL_FLEX',
        label: !caps.offensive.isAutoAttackReliant ? 'Off-meta jugable' : 'Flex situacional',
        flexScore: !caps.offensive.isAutoAttackReliant ? 54 : 62,
        isFlexAmbiguityRelevant: hasWaveclear && hasPoke,
        justification: !caps.offensive.isAutoAttackReliant
          ? `Aporta despeje seguro y daño de habilidades en botlane (APC), viable si el equipo cubre DPS físico en otro carril.`
          : `Tirador a distancia viable para sostener daño sostenido en carril inferior.`,
        costSummary: !caps.offensive.isAutoAttackReliant ? `Reduce el DPS físico continuo contra objetivos épicos y tanques.` : null
      };
    }
    if (caps.isMelee && caps.defensive.hasBasicAttackImmunity) {
      return {
        tier: 'OFF_META_PLAYABLE',
        label: 'Off-meta jugable',
        flexScore: 44,
        isFlexAmbiguityRelevant: false,
        justification: `Peleador cuerpo a cuerpo con mitigación de ataques capaz de emparejar 2v2 si cuenta con soporte adecuado.`,
        costSummary: `Exige compensar alcance de asedio en otra posición.`
      };
    }
    return {
      tier: caps.utility.inflatedResistancesTank ? 'STRUCTURALLY_COSTLY' : 'NON_VIABLE',
      label: caps.utility.inflatedResistancesTank ? 'Pick estructuralmente costoso' : 'Pick no viable',
      flexScore: caps.utility.inflatedResistancesTank ? 24 : 15,
      isFlexAmbiguityRelevant: false,
      justification: `Carece de rango y escalado de daño sostenido para cumplir la función de acarreador en carril inferior.`,
      costSummary: `Compromete gravemente el DPS sostenido del equipo frente a líneas frontales y torres.`
    };
  }

  // SUPPORT
  const isGoldReliantCarry = Boolean(
    caps.offensive.isAutoAttackReliant &&
    !caps.utility.inflatedResistancesTank &&
    !caps.utility.hasEnchanterSteroid
  );
  if (isGoldReliantCarry) {
    if (hasHardCC || hasPoke || hasUtilityOrPeel) {
      return {
        tier: 'OFF_META_PLAYABLE',
        label: 'Off-meta jugable',
        flexScore: 36,
        isFlexAmbiguityRelevant: false,
        justification: `Acarreador dependiente de oro colocado fuera de rol en SUPPORT; su economía reducida compromete su escalado.`,
        costSummary: `Economía de soporte insuficiente para sostener objetos de acarreador.`
      };
    }
    return {
      tier: 'STRUCTURALLY_COSTLY',
      label: 'Pick estructuralmente costoso',
      flexScore: 22,
      isFlexAmbiguityRelevant: false,
      justification: `Depende de oro y ataques básicos sin control fiable ni protección para funcionar con ingresos de SUPPORT.`,
      costSummary: `Bajo rendimiento sin recursos y escasa utilidad defensiva para el dúo de bot.`
    };
  }
  if (hasHardCC || hasUtilityOrPeel || hasPoke) {
    const validSituationalSupport = (hasHardCC && hasUtilityOrPeel) || (hasHardCC && caps.utility.inflatedResistancesTank);
    return {
      tier: validSituationalSupport ? 'SITUATIONAL_FLEX' : 'OFF_META_PLAYABLE',
      label: validSituationalSupport ? 'Flex situacional' : 'Off-meta jugable',
      flexScore: validSituationalSupport ? 56 : 45,
      isFlexAmbiguityRelevant: profile.plausibleRoles.length >= 2,
      justification: `Puede operar con bajos recursos en SUPPORT mediante ${hasHardCC ? 'control de masas fiable' : (hasUtilityOrPeel ? 'utilidad/protección' : 'presión de poke')}.`,
      costSummary: `Economía reducida de soporte limita su escalado si depende de objetos costosos.`
    };
  }

  return {
    tier: 'STRUCTURALLY_COSTLY',
    label: 'Pick estructuralmente costoso',
    flexScore: 22,
    isFlexAmbiguityRelevant: false,
    justification: `Depende de oro y experiencia sin aportar control fiable ni protección para funcionar con ingresos de SUPPORT.`,
    costSummary: `Bajo rendimiento sin recursos y escasa utilidad defensiva para el dúo de bot.`
  };
}

export function getRoleViabilityTier(champIdOrName: string, role: Role, tags?: string[]): RoleViabilityTier {
  return getRoleViabilityAssessment(champIdOrName, role, tags).tier;
}

/**
 * Evaluates whether picking this champion early preserves real strategic ambiguity
 * given known allied and enemy picks.
 */
export function evaluateFlexAmbiguityValue(
  champIdOrName: string,
  assignedRole: Role,
  draftContext?: { openAllyRoles?: Role[]; knownEnemyPicksCount?: number }
): { score: number; preservesAmbiguity: boolean; reason: string } {
  const profile = getChampionRoleProfile(champIdOrName);
  const assessment = getRoleViabilityAssessment(champIdOrName, assignedRole);
  const openRoles = draftContext?.openAllyRoles || [];
  const plausibleOpenMatches = profile.plausibleRoles.filter(r => openRoles.includes(r) || r === assignedRole);
  const earlyPhase = (draftContext?.knownEnemyPicksCount ?? 0) <= 3;

  const preservesAmbiguity = profile.isFlex && plausibleOpenMatches.length >= 2 && earlyPhase;
  const bonus = preservesAmbiguity ? (plausibleOpenMatches.length - 1) * 14 : 0;
  return {
    score: Math.min(100, assessment.flexScore + bonus),
    preservesAmbiguity,
    reason: preservesAmbiguity
      ? `Conserva ambigüedad real entre ${plausibleOpenMatches.join('/')} mientras el rival aún no completa sus asignaciones.`
      : assessment.justification
  };
}

export interface ResolvedRoleAssignment {
  slot: DraftSlot;
  slotIndex: number;
  championId: string | null;
  assignedRole: Role;
  typicalRoles?: Role[];
}

export interface TeamRoleResolution {
  assignments: ResolvedRoleAssignment[];
}

/**
 * Returns the exact role assignment for each slot as chosen in the draft.
 * The slot's selected role is the single truth of the draft.
 * Typical roles are included purely as optional descriptive metadata for context.
 */
export function resolveTeamRoleAssignmentsWithSummary(
  slots: DraftSlot[],
  _isDraftComplete: boolean = false
): TeamRoleResolution {
  const usedRoles = new Set<Role>();
  const assignments: ResolvedRoleAssignment[] = slots.map((slot, index) => {
    let assignedRole = slot.role as Role | null;
    if (!assignedRole || !ALL_ROLES.includes(assignedRole) || usedRoles.has(assignedRole)) {
      if (slot.championId && slot.isAssigned === false) {
        const profile = getChampionRoleProfile(slot.championId);
        assignedRole =
          profile.plausibleRoles.find((r) => !usedRoles.has(r)) ||
          ALL_ROLES.find((r) => !usedRoles.has(r)) ||
          'MID';
      } else {
        assignedRole = ALL_ROLES.find((r) => !usedRoles.has(r)) || 'MID';
      }
    }
    usedRoles.add(assignedRole);

    let typicalRoles: Role[] | undefined;
    if (slot.championId) {
      const profile = getChampionRoleProfile(slot.championId);
      typicalRoles = profile.plausibleRoles;
    }

    return {
      slot,
      slotIndex: index,
      championId: slot.championId,
      assignedRole,
      typicalRoles,
    };
  });

  return {
    assignments,
  };
}

/**
 * Returns role assignments directly representing the drafted positions.
 */
export function resolveTeamRoleAssignments(
  slots: DraftSlot[],
  isDraftComplete: boolean = false
): ResolvedRoleAssignment[] {
  return resolveTeamRoleAssignmentsWithSummary(slots, isDraftComplete).assignments;
}

/**
 * Returns formatted composition string with the exact user-selected roles for AI prompts.
 * Any champion can play any role; typical roles are provided strictly as descriptive context.
 */
export function formatCompositionForPrompt(
  slots: DraftSlot[],
  _side: Side,
  _isDraftComplete: boolean = false
): string {
  const filled = slots.filter((s) => !!s.championId);

  if (filled.length === 0) {
    return 'None drafted yet';
  }

  return filled
    .map((s) => {
      const role = s.role || 'MID';
      const profile = s.championId ? getChampionRoleProfile(s.championId) : null;
      const isTypical = profile ? profile.plausibleRoles.includes(role) : true;
      if (!isTypical && profile) {
        return `${s.championId} — ${role} (Unconventional position; typical: ${profile.plausibleRoles.join('/')})`;
      }
      return `${s.championId} — ${role}`;
    })
    .join(', ');
}


/** Cuota de rol real en competitivo (0..1) o null si no hay muestra suficiente. */
function proRoleShare(champ: string, role: Role): number | null {
  const all = proRoles(champ, 0);
  if (!all) return null;
  return all.find(r => r.role === role)?.share ?? 0;
}

/**
 * Viabilidad de rol = estructura (kit) + evidencia pro. La estructura propone; el juego profesional
 * real corrige: un flex "viable" que casi nadie juega en ese rol baja a situacional, y uno situacional
 * con cuota pro nula baja a off-meta. Al revés, una cuota pro alta sube un situacional a flex viable.
 * Solo toca roles no primarios y solo con muestra pro suficiente.
 */
export function getRoleViabilityAssessment(
  champIdOrName: string,
  role: Role,
  tags?: string[]
): RoleViabilityAssessment {
  const base = structuralRoleViability(champIdOrName, role, tags);
  const proShare = proRoleShare(champIdOrName, role);
  const proGames = proChampion(champIdOrName)?.effectiveGames ?? 0;
  const proStrong = proShare !== null && proGames >= 30;
  const ladPop = ladderRolePopularity(champIdOrName, role);
  const ladShare = ladderRoleShare(champIdOrName, role);
  const activeLad = ladPop ?? (ladShare ? { games: Math.round(ladShare.share * ladShare.total), total: ladShare.total, share: ladShare.share } : null);

  if (getChampionRoleProfile(champIdOrName, tags).primaryRole === role) {
    return {
      ...base,
      structuralScore: base.flexScore,
      empiricalShare: proStrong ? proShare : activeLad ? activeLad.share : proShare,
      empiricalSample: proStrong ? Math.round(proGames) : activeLad ? Math.round(activeLad.total) : Math.round(proGames),
      empiricalSource: proStrong ? 'PRO' : activeLad ? 'LADDER_MASTER_PLUS' : 'STRUCTURAL',
    };
  }

  // Fuente de evidencia combinada: pro (Oracle's Elixir) si hay muestra fuerte; si no, ladder Diamante 4+ (popularidad por rol).
  const ladStrong = Boolean(activeLad && activeLad.total >= 60);
  const share = proStrong || (proShare !== null && !activeLad) ? proShare : activeLad ? activeLad.share : null;
  if (share === null) {
    return {
      ...base,
      structuralScore: base.flexScore,
      empiricalShare: null,
      empiricalSample: 0,
      empiricalSource: 'STRUCTURAL',
    };
  }

  const sample = proStrong ? proGames : activeLad ? activeLad.total : proGames;
  const srcTag = !proStrong && activeLad ? 'LADDER_MASTER_PLUS' : 'PRO';
  const srcLabel = !proStrong && activeLad ? `${activeLad.total.toFixed(0)} partidas de ladder Diamante 4+` : 'partidas profesionales';
  const note = (txt: string) => `${base.justification} Evidencia ${srcTag === 'LADDER_MASTER_PLUS' ? 'ladder' : 'pro'}: ${(share * 100).toFixed(share < 0.1 ? 1 : 0)}% de sus ${srcLabel} en ${role} (${txt}).`;

  // Regla transversal: un pick off-meta en JUNGLE (posición con umbral duro de despeje y sostenimiento)
  // con muestra alta Diamante 4+ (>= 150 partidas) y presencia casi nula (< 0.5%) desciende a costoso/no viable.
  if (
    role === 'JUNGLE' &&
    base.tier === 'OFF_META_PLAYABLE' &&
    activeLad &&
    activeLad.total >= 150 &&
    activeLad.share < 0.005 &&
    (!proShare || proShare < 0.005)
  ) {
    const isZeroJungle = role === 'JUNGLE' && activeLad.games < 1 && activeLad.total >= 300;
    const tier: RoleViabilityTier = isZeroJungle ? 'NON_VIABLE' : 'STRUCTURALLY_COSTLY';
    return {
      ...base,
      tier,
      label: tier === 'NON_VIABLE' ? 'Pick no viable' : 'Pick estructuralmente costoso',
      flexScore: tier === 'NON_VIABLE' ? Math.min(base.flexScore, 14) : Math.min(base.flexScore, 24),
      isFlexAmbiguityRelevant: false,
      justification: note('presencia prácticamente nula en muestra alta'),
      structuralScore: base.flexScore,
      empiricalShare: activeLad.share,
      empiricalSample: Math.round(activeLad.total),
      empiricalSource: srcTag,
    };
  }

  // La ausencia de picks profesionales NO debe bloquear un rol que tiene evidencia real en SoloQ (ladder D4+).
  // Solo bloquea cuando no existe evidencia real suficiente en ladder ni evidencia pro.
  const ladderStatsHere = ladderChampionStats(champIdOrName, role);
  const ladderHasSolidPresence = Boolean(
    activeLad && activeLad.games >= 30 && activeLad.share >= 0.07
  );
  const ladderCI = ladderStatsHere && ladderStatsHere.games >= 30
    ? wilsonInterval95(ladderStatsHere.wins, ladderStatsHere.games)
    : null;
  const ladderNotClearlyNegative = !ladderCI || ladderCI[1] >= 0.48;
  const blockedByProAbsence = proStrong && proShare !== null && proShare < 0.02 && !(ladderHasSolidPresence && ladderNotClearlyNegative);
  if (
    !blockedByProAbsence &&
    (base.tier === 'STRUCTURALLY_COSTLY' || base.tier === 'OFF_META_PLAYABLE') &&
    activeLad &&
    activeLad.total >= 40 &&
    activeLad.games >= 15
  ) {
    const atten = Math.min(1, activeLad.total / 60);
    const effShare = activeLad.share * atten;
    if (effShare >= 0.21) {
      return {
        ...base,
        tier: 'VIABLE_FLEX',
        label: 'Flex viable',
        flexScore: Math.max(base.flexScore, 72),
        isFlexAmbiguityRelevant: true,
        justification: note('cuota alta en Diamante 4+: flex viable'),
        costSummary: null,
        structuralScore: base.flexScore,
        empiricalShare: share,
        empiricalSample: Math.round(sample),
        empiricalSource: srcTag,
      };
    }
    if (effShare >= 0.07) {
      return {
        ...base,
        tier: 'SITUATIONAL_FLEX',
        label: 'Flex situacional',
        flexScore: Math.max(base.flexScore, 56),
        isFlexAmbiguityRelevant: false,
        justification: note('presencia consistente: flex situacional'),
        structuralScore: base.flexScore,
        empiricalShare: share,
        empiricalSample: Math.round(sample),
        empiricalSource: srcTag,
      };
    }
  }

  // Escalera de tiers: la evidencia pro/ladder pone un TECHO (poca cuota) o un PISO (cuota alta); se aplica en cascada.
  const LADDER: RoleViabilityTier[] = ['OFF_META_PLAYABLE', 'SITUATIONAL_FLEX', 'VIABLE_FLEX'];
  const idx = LADDER.indexOf(base.tier);
  if (idx < 0) {
    return {
      ...base,
      structuralScore: base.flexScore,
      empiricalShare: share,
      empiricalSample: Math.round(sample),
      empiricalSource: srcTag,
    };
  }
  const isListedPlausible = getChampionRoleProfile(champIdOrName, tags).plausibleRoles.includes(role);
  const strong = proStrong || ladStrong; // con muestra chica el techo no aplica
  const ceiling = !strong ? 2 : share < 0.02 ? 0 : share < 0.12 ? 1 : !isListedPlausible && share < 0.21 ? 1 : 2;
  const floor = share >= 0.21 && strong ? 2 : share >= 0.07 && strong ? 1 : 0;
  const target = Math.max(floor, Math.min(idx, ceiling));
  if (target === idx) {
    return {
      ...base,
      structuralScore: base.flexScore,
      empiricalShare: share,
      empiricalSample: Math.round(sample),
      empiricalSource: srcTag,
    };
  }
  const tier = LADDER[target];
  const label = tier === 'VIABLE_FLEX' ? 'Flex viable' : tier === 'SITUATIONAL_FLEX' ? 'Flex situacional' : 'Off-meta jugable';
  return {
    ...base, tier, label,
    flexScore: tier === 'VIABLE_FLEX' ? Math.max(base.flexScore, 70) : tier === 'SITUATIONAL_FLEX' ? Math.min(base.flexScore, 55) : Math.min(base.flexScore, 35),
    isFlexAmbiguityRelevant: tier === 'VIABLE_FLEX',
    justification: note(target > idx ? 'cuota alta: se eleva' : tier === 'OFF_META_PLAYABLE' ? 'prácticamente no se juega ahí: off-meta' : 'cuota baja: situacional'),
    structuralScore: base.flexScore,
    empiricalShare: share,
    empiricalSample: Math.round(sample),
    empiricalSource: srcTag,
  };
}

/**
 * Clasificación universal de evidencia de rol (Tanda 4 · U2/U4).
 * Separa cuatro conceptos sin confundir falta de datos con inviabilidad ni popularidad con calidad:
 *  - HABITUAL: rol con presencia consolidada en ladder (n >= 60 y share >= 10%) o rol principal registrado.
 *  - EMPIRICALLY_VIABLE: muestra suficiente en ladder (n >= 30) con intervalo de confianza de Wilson acotado.
 *  - SITUATIONAL: evidencia limitada o cuota secundaria real (n >= 10 o cuota >= 2%).
 *  - UNDEMONSTRATED: faltan datos fiables (n < 10) — NO equivale a inviable.
 *
 * Puro y aditivo: no modifica `getRoleViabilityAssessment` ni el comportamiento baseline del motor.
 */
export type UniversalRoleCategory =
  | 'HABITUAL'
  | 'EMPIRICALLY_VIABLE'
  | 'SITUATIONAL'
  | 'UNDEMONSTRATED';

/**
 * Nivel de confianza / fuerza de la evidencia empírica (expresa incertidumbre, NUNCA permiso ni prohibición).
 *  - STRONG: >= 200 partidas ponderadas sin evidencia negativa concluyente.
 *  - MODERATE: 30..199 partidas ponderadas sin evidencia negativa concluyente.
 *  - SCARCE: < 30 partidas ponderadas (alta incertidumbre).
 *  - NONE: sin partidas en la ventana actual (falta de datos ≠ inviabilidad).
 *  - NEGATIVE_EVIDENCE: >= 30 partidas ponderadas con cota superior IC95 Wilson < 48% (advertencia contextual, no veto).
 */
export type RoleEvidenceConfidence =
  | 'STRONG'
  | 'MODERATE'
  | 'SCARCE'
  | 'NONE'
  | 'NEGATIVE_EVIDENCE';

export interface UniversalRoleEvidence {
  championId: string;
  role: Role;
  category: UniversalRoleCategory;
  /** Nivel de confianza empírica (separado de permiso/viabilidad). */
  confidenceTier: RoleEvidenceConfidence;
  /** Partidas ponderadas observadas en ladder Diamante 4+. */
  games: number;
  /** Total ponderado del campeón entre los 5 roles. */
  totalGames: number;
  /** Cuota dentro de las partidas propias del campeón (0..1). */
  ownRoleShare: number;
  /** Winrate puntual (0..1) o null si no hay muestra mínima de resultados en ladder. */
  winRate: number | null;
  /** Intervalo de confianza de Wilson al 95% sobre `winRate` o null si no hay muestra mínima de resultados. */
  winRateCI95: [number, number] | null;
  /** Ancho del IC95 (0..1) como medida explícita de incertidumbre. */
  uncertaintyWidth: number;
  /** Procedencia de parches y volumen del dataset de ladder activo. */
  patchProvenance: { patches: Record<string, number>; totalGames: number; mainPatch: string | null } | null;
  /** Fuente de evidencia y aclaración de si faltan datos. */
  note: string;
}

export function wilsonInterval95(wins: number, n: number): [number, number] | null {
  if (!Number.isFinite(n) || n <= 0) return null;
  const clampedW = Math.max(0, Math.min(n, wins));
  const z = 1.96;
  const p = clampedW / n;
  const denom = 1 + (z * z) / n;
  const center = (p + (z * z) / (2 * n)) / denom;
  const half = (z * Math.sqrt((p * (1 - p) + (z * z) / (4 * n)) / n)) / denom;
  return [Math.max(0, center - half), Math.min(1, center + half)];
}

export function classifyUniversalRoleEvidence(
  champIdOrName: string,
  role: Role,
  tags?: string[],
): UniversalRoleEvidence {
  const baseProfile = getBaseRoleProfile(champIdOrName, tags);
  const pop = ladderRolePopularity(champIdOrName, role);
  const games = pop?.games ?? 0;
  const totalGames = pop?.total ?? 0;
  const ownRoleShare = pop?.share ?? 0;

  let patchProvenance: UniversalRoleEvidence['patchProvenance'] = null;
  try {
    const sum = ladderSummary();
    if (sum) {
      patchProvenance = { patches: { ...sum.patches }, totalGames: sum.games, mainPatch: sum.mainPatch };
    }
  } catch {
    patchProvenance = null;
  }

  // Sin partidas ponderadas en ladder: nunca marcar como inviable; declarar falta de evidencia.
  if (games <= 0) {
    return {
      championId: champIdOrName,
      role,
      category: baseProfile.primaryRole === role ? 'HABITUAL' : 'UNDEMONSTRATED',
      confidenceTier: 'NONE',
      games: 0,
      totalGames,
      ownRoleShare: 0,
      winRate: null,
      winRateCI95: null,
      uncertaintyWidth: 1,
      patchProvenance,
      note:
        baseProfile.primaryRole === role
          ? 'Rol principal registrado sin muestra suficiente en la ventana actual de ladder.'
          : 'Sin evidencia suficiente en ladder para concluir viabilidad ni inviabilidad.',
    };
  }

  // Obtener winrate real de ladder e intervalo de confianza de Wilson al 95% (sin inventar).
  let winRate: number | null = null;
  let winRateCI95: [number, number] | null = null;
  let statsGames = 0;
  try {
    const stats = ladderChampionStats(champIdOrName, role);
    if (stats && stats.games > 0) {
      statsGames = stats.games;
      winRate = stats.winRate;
      winRateCI95 = wilsonInterval95(stats.wins, stats.games);
    }
  } catch {
    // Sin impacto si el módulo de datos no está cargado o la política lo desactiva.
  }

  const effectiveSample = statsGames > 0 ? statsGames : games;
  const uncertaintyWidth = winRateCI95
    ? winRateCI95[1] - winRateCI95[0]
    : Math.min(1, 1.96 / Math.sqrt(Math.max(1, effectiveSample)));

  const confidenceTier: RoleEvidenceConfidence =
    winRateCI95 && statsGames >= 30 && winRateCI95[1] < 0.48
      ? 'NEGATIVE_EVIDENCE'
      : effectiveSample >= 200
        ? 'STRONG'
        : effectiveSample >= 30
          ? 'MODERATE'
          : 'SCARCE';

  const wrSuffix =
    winRate !== null && winRateCI95 !== null
      ? ` WR ${(winRate * 100).toFixed(1)}% (IC95 ${(winRateCI95[0] * 100).toFixed(1)}–${(winRateCI95[1] * 100).toFixed(1)}%).`
      : '';
  const negSuffix =
    confidenceTier === 'NEGATIVE_EVIDENCE'
      ? ' Evidencia negativa en la ventana actual (señal de cautela, no prohibición).'
      : '';

  if ((games >= 60 && ownRoleShare >= 0.1) || (baseProfile.primaryRole === role && games >= 30)) {
    return {
      championId: champIdOrName,
      role,
      category: 'HABITUAL',
      confidenceTier,
      games,
      totalGames,
      ownRoleShare,
      winRate,
      winRateCI95,
      uncertaintyWidth,
      patchProvenance,
      note: `Presencia consolidada en ladder (${games.toFixed(1)} partidas ponderadas, ${(ownRoleShare * 100).toFixed(1)}% del campeón).${wrSuffix}${negSuffix}`,
    };
  }
  if (games >= 30) {
    return {
      championId: champIdOrName,
      role,
      category: 'EMPIRICALLY_VIABLE',
      confidenceTier,
      games,
      totalGames,
      ownRoleShare,
      winRate,
      winRateCI95,
      uncertaintyWidth,
      patchProvenance,
      note: `Muestra suficiente en ladder (${games.toFixed(1)} partidas ponderadas, ${(ownRoleShare * 100).toFixed(1)}% del campeón).${wrSuffix}${negSuffix}`,
    };
  }
  if (games >= 10 || ownRoleShare >= 0.02) {
    return {
      championId: champIdOrName,
      role,
      category: 'SITUATIONAL',
      confidenceTier,
      games,
      totalGames,
      ownRoleShare,
      winRate,
      winRateCI95,
      uncertaintyWidth,
      patchProvenance,
      note: `Muestra limitada (${games.toFixed(1)} partidas ponderadas); evaluar según matchup y composición.${wrSuffix}${negSuffix}`,
    };
  }
  return {
    championId: champIdOrName,
    role,
    category: 'UNDEMONSTRATED',
    confidenceTier,
    games,
    totalGames,
    ownRoleShare,
    winRate,
    winRateCI95,
    uncertaintyWidth,
    patchProvenance,
    note: `Muestra insuficiente (${games.toFixed(1)} partidas ponderadas); no demuestra inviabilidad.${wrSuffix}${negSuffix}`,
  };
}

export type EvidenceSourceDivergence =
  | 'NO_CONFLICT'
  | 'PRO_ABSENT_LADDER_ACTIVE'
  | 'PRO_ACTIVE_LADDER_SCARCE'
  | 'PRO_PRIMARY_DIFFERS_FROM_LADDER_TOP';

export interface RoleEvidenceBreakdown {
  championId: string;
  role: Role;
  basePrimaryRole: Role;
  pro: {
    share: number | null;
    effectiveGames: number;
    reliable: boolean;
    topProRole: Role | null;
  };
  ladder: {
    games: number;
    totalGames: number;
    ownRoleShare: number;
    winRate: number | null;
    winRateCI95: [number, number] | null;
    topLadderRole: Role | null;
  };
  universal: UniversalRoleEvidence;
  divergence: EvidenceSourceDivergence;
}

/**
 * Separa explícitamente la evidencia profesional (Oracle's Elixir) de la evidencia de SoloQ (ladder D4+)
 * sin que ninguna sobrescriba silenciosamente a la otra. Puro y reutilizable por cualquier capa.
 */
export function getRoleEvidenceBreakdown(
  champIdOrName: string,
  role: Role,
  tags?: string[],
): RoleEvidenceBreakdown {
  const base = getBaseRoleProfile(champIdOrName, tags);
  const proAll = proRoles(champIdOrName, 0);
  const pc = proChampion(champIdOrName);
  const proEffGames = pc?.effectiveGames ?? 0;
  const proReliable = proEffGames >= 30;
  const proShareHere = proAll ? (proAll.find(p => p.role === role)?.share ?? 0) : null;
  const topProRole = proAll && proAll.length > 0 ? proAll[0].role : null;

  const universal = classifyUniversalRoleEvidence(champIdOrName, role, tags);
  let topLadderRole: Role | null = null;
  let bestLadGames = 0;
  for (const r of ALL_ROLES) {
    const p = ladderRolePopularity(champIdOrName, r);
    if (p && p.games > bestLadGames) {
      bestLadGames = p.games;
      topLadderRole = r;
    }
  }

  let divergence: EvidenceSourceDivergence = 'NO_CONFLICT';
  if (proReliable && proShareHere !== null && proShareHere < 0.02 && universal.games >= 30 && universal.ownRoleShare >= 0.07) {
    divergence = 'PRO_ABSENT_LADDER_ACTIVE';
  } else if (proReliable && proShareHere !== null && proShareHere >= 0.15 && universal.games < 10) {
    divergence = 'PRO_ACTIVE_LADDER_SCARCE';
  } else if (proReliable && topProRole && topLadderRole && bestLadGames >= 30 && topProRole !== topLadderRole) {
    divergence = 'PRO_PRIMARY_DIFFERS_FROM_LADDER_TOP';
  }

  return {
    championId: champIdOrName,
    role,
    basePrimaryRole: base.primaryRole,
    pro: {
      share: proShareHere,
      effectiveGames: Math.round(proEffGames),
      reliable: proReliable,
      topProRole,
    },
    ladder: {
      games: universal.games,
      totalGames: universal.totalGames,
      ownRoleShare: universal.ownRoleShare,
      winRate: universal.winRate,
      winRateCI95: universal.winRateCI95,
      topLadderRole,
    },
    universal,
    divergence,
  };
}


