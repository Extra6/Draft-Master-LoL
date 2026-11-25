/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { Champion } from '../types';
import { OFFICIAL_173_CHAMPIONS } from '../utils/officialChampionsData';

let championCache: Champion[] | null = null;
let versionCache: string | null = null;
let isUsingFallbackSet = false;

const FALLBACK_VERSION = '16.23.1';
const CACHE_KEY_CHAMPS = 'lol_champs_cache_v16_19';
const CACHE_KEY_VERSION = 'lol_version_cache_v16_23';

export function isRestrictedMode(): boolean {
  return isUsingFallbackSet;
}

async function fetchWithRetry(url: string, options: RequestInit = {}, retries = 2, backoff = 500): Promise<Response> {
  const controller = new AbortController();
  const timeoutToken = setTimeout(() => controller.abort(), 8000);
  
  try {
    const response = await fetch(url, { ...options, signal: controller.signal });
    clearTimeout(timeoutToken);
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    return response;
  } catch (error) {
    clearTimeout(timeoutToken);
    if (retries > 0) {
      await new Promise(resolve => setTimeout(resolve, backoff));
      return fetchWithRetry(url, options, retries - 1, backoff * 2);
    }
    throw error;
  }
}

const safeStorage = {
  get(key: string): string | null {
    try {
      return typeof localStorage !== 'undefined' ? localStorage.getItem(key) : null;
    } catch {
      return null;
    }
  },
  set(key: string, val: string): void {
    try {
      if (typeof localStorage !== 'undefined') localStorage.setItem(key, val);
    } catch {
      // ignore storage errors
    }
  }
};

export async function getLatestVersion(): Promise<string> {
  if (versionCache) return versionCache;
  
  // Try to get from localStorage first
  const savedVersion = safeStorage.get(CACHE_KEY_VERSION);
  if (savedVersion) {
    versionCache = savedVersion;
  }

  try {
    // Query our secure server-side proxy instead of ddragon directly to avoid CORS/sandbox blocks
    const response = await fetchWithRetry('/api/lol/versions');
    const data = await response.json();
    versionCache = data[0];
    safeStorage.set(CACHE_KEY_VERSION, versionCache!);
    return versionCache!;
  } catch (error) {
    if (versionCache) {
      console.info('League metadata connection limited, using cached version:', versionCache);
      return versionCache;
    }
    console.warn('Network restricted, using static fallback version.');
    versionCache = FALLBACK_VERSION;
    return versionCache;
  }
}

export const CORE_TACTICAL_CHAMPIONS: Champion[] = OFFICIAL_173_CHAMPIONS;
export const ALL_OFFICIAL_CHAMPIONS: Champion[] = OFFICIAL_173_CHAMPIONS;

export async function getAllChampions(): Promise<Champion[]> {
  if (championCache && championCache.length >= 173) return championCache;

  // Try to load from localStorage first if valid full roster
  const savedChamps = safeStorage.get(CACHE_KEY_CHAMPS);
  if (savedChamps) {
    try {
      const parsed = JSON.parse(savedChamps);
      if (Array.isArray(parsed) && parsed.length >= 173) {
        // Strip any legacy simulated stats from older cached entries
        championCache = parsed.map((c: Champion) => ({
          id: c.id,
          key: c.key ? String(c.key) : undefined,
          name: c.name,
          title: c.title,
          image: c.image,
          tags: c.tags || []
        }));
      }
    } catch (e) {
      console.error('Failed to parse cached champions', e);
    }
  }

  try {
    const v = await getLatestVersion();
    // Use our secure server-side proxy route instead of directly querying ddragon to prevent sandbox/CORS issues
    const response = await fetchWithRetry(`/api/lol/champions/${v}`);
    const data = await response.json();
    
    if (data && data.data && Object.keys(data.data).length >= 173) {
      const freshChamps: Champion[] = Object.values(data.data).map((champ: any) => ({
        id: champ.id,
        key: champ.key ? String(champ.key) : undefined,
        name: champ.name,
        title: champ.title,
        image: `/api/lol/img/champion/${v}/${champ.id}`,
        tags: champ.tags || []
      }));
      
      championCache = freshChamps;
      safeStorage.set(CACHE_KEY_CHAMPS, JSON.stringify(freshChamps));
      isUsingFallbackSet = false;
      
      return championCache;
    }
    throw new Error('Incomplete data received from server');
  } catch (error) {
    const v = versionCache || FALLBACK_VERSION;
    
    if (championCache && championCache.length >= OFFICIAL_173_CHAMPIONS.length) {
      console.info('Champion database loaded from local cache.');
      return championCache;
    }

    console.info('Network restricted, loading full 173 official champion set.');
    isUsingFallbackSet = true;
    
    championCache = OFFICIAL_173_CHAMPIONS.map(c => ({
      ...c,
      image: `/api/lol/img/champion/${v}/${c.id}`
    }));
    
    return championCache;
  }
}

export function getActivePatchVersionSync(): string {
  return versionCache || FALLBACK_VERSION;
}

export function getChampionSplash(championId: string): string {
  return `/api/lol/img/splash/${championId}`;
}

export function getChampIconUrl(champId: string): string {
  return `/api/lol/img/champion/${versionCache || FALLBACK_VERSION}/${champId}`;
}
