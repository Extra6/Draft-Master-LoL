/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * Capa 1 — Patch & Knowledge Provenance Service.
 * Strictly separates official Data Dragon facts, structured mechanical profiles,
 * strategic inferences, and unavailable external competitive telemetry.
 */

import { Champion } from '../types';
import { OFFICIAL_173_CHAMPIONS } from './officialChampionsData';
import { getChampionCapabilities } from './championCapabilities';
import { getChampionLaneProfile } from './championLaneProfiles';
import { getChampionRoleProfile } from './championRoles';
import { getAbilityEffectProfile } from './abilityEffectProfiles';

export const BUNDLED_PATCH_VERSION = '16.19.1';

export interface PatchProvenanceReport {
  bundledPatchVersion: string;
  activePatchVersion: string;
  patchDriftDetected: boolean;
  isOfflineFallback: boolean;
  layers: {
    officialData: {
      source: string;
      patch: string;
      rosterCount: number;
    };
    mechanicalProfiles: {
      source: string;
      coveredCount: number;
      totalCount: number;
      pendingReviewIds: string[];
    };
    strategicInferences: {
      source: string;
      coveredCount: number;
      totalCount: number;
    };
    externalCompetitiveStats: {
      status: 'UNAVAILABLE_NO_VERIFIED_FEED';
      reason: string;
      winRateAvailable: false;
      pickRateAvailable: false;
      banRateAvailable: false;
    };
  };
}

export interface LivePatchDelta {
  liveVersion: string;
  bundledVersion: string;
  patchDriftDetected: boolean;
  newChampions: string[];
  changedTagChampions: string[];
  verifiedAt: string;
}

export function verifyKnowledgeIntegrity(): {
  totalChampions: number;
  capabilitiesCovered: number;
  laneProfilesCovered: number;
  abilityProfilesCovered: number;
  roleProfilesCovered: number;
  pendingReviewIds: string[];
} {
  let capabilitiesCovered = 0;
  let laneProfilesCovered = 0;
  let abilityProfilesCovered = 0;
  let roleProfilesCovered = 0;
  const pendingReviewIds: string[] = [];

  for (const champ of OFFICIAL_173_CHAMPIONS) {
    const cap = getChampionCapabilities(champ.id);
    const lp = getChampionLaneProfile(champ.id);
    const ap = getAbilityEffectProfile(champ.id, champ.name);
    const rp = getChampionRoleProfile(champ.id);

    if (cap && cap.damageProfile) capabilitiesCovered++;
    if (lp && lp.profileStatus !== 'UNKNOWN') laneProfilesCovered++;
    else pendingReviewIds.push(champ.id);

    if (ap && ap.profileCompleteness !== 'NO_RELIABLE_DATA') abilityProfilesCovered++;
    if (rp && rp.plausibleRoles.length > 0) roleProfilesCovered++;
  }

  return {
    totalChampions: OFFICIAL_173_CHAMPIONS.length,
    capabilitiesCovered,
    laneProfilesCovered,
    abilityProfilesCovered,
    roleProfilesCovered,
    pendingReviewIds
  };
}

export function getDataProvenanceReport(
  activePatchVersion: string = BUNDLED_PATCH_VERSION,
  isOfflineFallback: boolean = true
): PatchProvenanceReport {
  const integrity = verifyKnowledgeIntegrity();
  return {
    bundledPatchVersion: BUNDLED_PATCH_VERSION,
    activePatchVersion,
    patchDriftDetected: activePatchVersion !== BUNDLED_PATCH_VERSION,
    isOfflineFallback,
    layers: {
      officialData: {
        source: 'Riot Games Data Dragon (Base canónica local)',
        patch: BUNDLED_PATCH_VERSION,
        rosterCount: OFFICIAL_173_CHAMPIONS.length
      },
      mechanicalProfiles: {
        source: 'ChampionCapabilities + AbilityEffectProfiles (Motor interno)',
        coveredCount: integrity.capabilitiesCovered,
        totalCount: integrity.totalChampions,
        pendingReviewIds: integrity.pendingReviewIds
      },
      strategicInferences: {
        source: 'ChampionLaneProfiles + ChampionRoles (Inferencia determinista)',
        coveredCount: integrity.laneProfilesCovered,
        totalCount: integrity.totalChampions
      },
      externalCompetitiveStats: {
        status: 'UNAVAILABLE_NO_VERIFIED_FEED',
        reason: 'Sin conexión a API externa de partidas clasificatorias; métricas de Win Rate / Pick Rate / Ban Rate omitidas deliberadamente para evitar cifras simuladas.',
        winRateAvailable: false,
        pickRateAvailable: false,
        banRateAvailable: false
      }
    }
  };
}

export function inspectLivePatchDelta(
  liveVersion: string,
  liveChampions: Champion[]
): LivePatchDelta {
  const bundledMap = new Map<string, Champion>();
  for (const c of OFFICIAL_173_CHAMPIONS) {
    bundledMap.set(c.id.toLowerCase(), c);
  }

  const newChampions: string[] = [];
  const changedTagChampions: string[] = [];

  for (const live of liveChampions) {
    const bundled = bundledMap.get(live.id.toLowerCase());
    if (!bundled) {
      newChampions.push(live.id);
    } else {
      const a = [...(bundled.tags || [])].sort().join(',');
      const b = [...(live.tags || [])].sort().join(',');
      if (a !== b) changedTagChampions.push(live.id);
    }
  }

  return {
    liveVersion,
    bundledVersion: BUNDLED_PATCH_VERSION,
    patchDriftDetected: liveVersion !== BUNDLED_PATCH_VERSION || newChampions.length > 0,
    newChampions,
    changedTagChampions,
    verifiedAt: new Date().toISOString()
  };
}
