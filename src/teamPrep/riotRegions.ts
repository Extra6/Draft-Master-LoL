/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * Enrutamiento oficial de Riot Games API por plataforma y cluster regional.
 *
 * Regla oficial crítica:
 *  - Endpoints de plataforma (summoner-v4, champion-mastery-v4, league-v4): usan el shard exacto (la1, euw1, oc1, sg2, etc.).
 *  - Account-V1: solo acepta `americas`, `europe`, `asia` (`sea` NO es válido en Account-V1; OC1 y SEA usan `asia`).
 *  - Match-V5: acepta `americas`, `europe`, `asia`, `sea` (OC1 y shards SEA usan `sea`, mientras KR y JP1 usan `asia`).
 */

import { RiotRegion } from './types';

export type RiotAccountRouting = 'americas' | 'europe' | 'asia';
export type RiotMatchRouting = 'americas' | 'europe' | 'asia' | 'sea';

export interface RiotRoutingInfo {
  region: RiotRegion;
  platform: string;
  platformHost: string;
  accountRouting: RiotAccountRouting;
  accountHost: string;
  matchRouting: RiotMatchRouting;
  matchHost: string;
}

const REGION_ROUTING_TABLE: Record<
  RiotRegion,
  {
    platform: string;
    accountRouting: RiotAccountRouting;
    matchRouting: RiotMatchRouting;
  }
> = {
  LA1: { platform: 'la1', accountRouting: 'americas', matchRouting: 'americas' },
  LA2: { platform: 'la2', accountRouting: 'americas', matchRouting: 'americas' },
  NA1: { platform: 'na1', accountRouting: 'americas', matchRouting: 'americas' },
  BR1: { platform: 'br1', accountRouting: 'americas', matchRouting: 'americas' },
  EUW1: { platform: 'euw1', accountRouting: 'europe', matchRouting: 'europe' },
  EUN1: { platform: 'eun1', accountRouting: 'europe', matchRouting: 'europe' },
  TR1: { platform: 'tr1', accountRouting: 'europe', matchRouting: 'europe' },
  RU: { platform: 'ru', accountRouting: 'europe', matchRouting: 'europe' },
  KR: { platform: 'kr', accountRouting: 'asia', matchRouting: 'asia' },
  JP1: { platform: 'jp1', accountRouting: 'asia', matchRouting: 'asia' },
  OC1: { platform: 'oc1', accountRouting: 'asia', matchRouting: 'sea' },
  PH2: { platform: 'ph2', accountRouting: 'asia', matchRouting: 'sea' },
  SG2: { platform: 'sg2', accountRouting: 'asia', matchRouting: 'sea' },
  TH2: { platform: 'th2', accountRouting: 'asia', matchRouting: 'sea' },
  TW2: { platform: 'tw2', accountRouting: 'asia', matchRouting: 'sea' },
  VN2: { platform: 'vn2', accountRouting: 'asia', matchRouting: 'sea' },
};

const REGION_ALIASES: Record<string, RiotRegion> = {
  LAS: 'LA2',
  LAN: 'LA1',
  NA: 'NA1',
  BR: 'BR1',
  EUW: 'EUW1',
  EUNE: 'EUN1',
  JP: 'JP1',
  OCE: 'OC1',
  TR: 'TR1',
};

/** Nombre público de cada servidor (LA1 → LAN, LA2 → LAS...). Los códigos de plataforma de Riot solo se usan internamente. */
const REGION_DISPLAY: Partial<Record<RiotRegion, string>> = {
  LA1: 'LAN', LA2: 'LAS', NA1: 'NA', BR1: 'BR', EUW1: 'EUW', EUN1: 'EUNE', TR1: 'TR', JP1: 'JP', OC1: 'OCE',
  PH2: 'PH', SG2: 'SG', TH2: 'TH', TW2: 'TW', VN2: 'VN',
};
export function regionLabel(region: string | null | undefined): string {
  if (!region) return '';
  const up = String(region).toUpperCase();
  return REGION_DISPLAY[up as RiotRegion] ?? up;
}

export const SUPPORTED_RIOT_REGIONS = Object.keys(REGION_ROUTING_TABLE) as RiotRegion[];

export function normalizeRiotRegion(raw: unknown): RiotRegion | null {
  if (typeof raw !== 'string') return null;
  const upper = raw.trim().toUpperCase();
  if (upper in REGION_ROUTING_TABLE) {
    return upper as RiotRegion;
  }
  if (upper in REGION_ALIASES) {
    return REGION_ALIASES[upper];
  }
  return null;
}

export function getRiotRoutingForRegion(rawRegion: unknown): RiotRoutingInfo | null {
  const region = normalizeRiotRegion(rawRegion);
  if (!region) return null;
  const spec = REGION_ROUTING_TABLE[region];
  return {
    region,
    platform: spec.platform,
    platformHost: `https://${spec.platform}.api.riotgames.com`,
    accountRouting: spec.accountRouting,
    accountHost: `https://${spec.accountRouting}.api.riotgames.com`,
    matchRouting: spec.matchRouting,
    matchHost: `https://${spec.matchRouting}.api.riotgames.com`,
  };
}
