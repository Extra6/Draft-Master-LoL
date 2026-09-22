/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { Champion, ChampionRoleProfile, DraftSlot, Role, Side } from '../types';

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
  ambessa: { primaryRole: 'TOP', plausibleRoles: ['TOP'], isFlex: false },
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
  pantheon: { primaryRole: 'SUPPORT', plausibleRoles: ['SUPPORT', 'MID', 'TOP'], isFlex: true },
  quinn: { primaryRole: 'TOP', plausibleRoles: ['TOP', 'ADC'], isFlex: true },
  renekton: { primaryRole: 'TOP', plausibleRoles: ['TOP'], isFlex: false },
  riven: { primaryRole: 'TOP', plausibleRoles: ['TOP'], isFlex: false },
  rumble: { primaryRole: 'TOP', plausibleRoles: ['TOP', 'MID'], isFlex: true },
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
  diana: { primaryRole: 'JUNGLE', plausibleRoles: ['JUNGLE', 'MID'], isFlex: true },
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
  jayce: { primaryRole: 'MID', plausibleRoles: ['MID', 'TOP'], isFlex: true },
  kassadin: { primaryRole: 'MID', plausibleRoles: ['MID'], isFlex: false },
  katarina: { primaryRole: 'MID', plausibleRoles: ['MID'], isFlex: false },
  leblanc: { primaryRole: 'MID', plausibleRoles: ['MID'], isFlex: false },
  lissandra: { primaryRole: 'MID', plausibleRoles: ['MID'], isFlex: false },
  locke: { primaryRole: 'MID', plausibleRoles: ['MID', 'JUNGLE'], isFlex: true },
  lux: { primaryRole: 'SUPPORT', plausibleRoles: ['SUPPORT', 'MID'], isFlex: true },
  malzahar: { primaryRole: 'MID', plausibleRoles: ['MID'], isFlex: false },
  mel: { primaryRole: 'MID', plausibleRoles: ['MID', 'SUPPORT'], isFlex: true },
  naafiri: { primaryRole: 'MID', plausibleRoles: ['MID'], isFlex: false },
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
  const assignments: ResolvedRoleAssignment[] = slots.map((slot, index) => {
    const assignedRole = (slot.role as Role) || 'MID';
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
