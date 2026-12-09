/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { Champion } from '../types';
import { resolveDraftmasterChampionId } from '../utils/championNumericKeys';
import { OFFICIAL_173_CHAMPIONS } from '../utils/officialChampionsData';

const DDRAGON_ORIGIN = 'https://ddragon.leagueoflegends.com';
const FALLBACK_VERSION = '16.24.1';
const CACHE_KEY_CHAMPS = 'lol_champs_cache_v16_23_cdn';
const CACHE_KEY_VERSION = 'lol_version_cache_v16_23';
const LEGACY_CACHE_KEY_CHAMPS = 'lol_champs_cache_v16_19';

let championCache: Champion[] | null = null;
let versionCache: string | null = null;
let isUsingFallbackSet = false;
let preferLocalProxy = false;
let inFlightVersion: Promise<string> | null = null;
let inFlightChampions: Promise<Champion[]> | null = null;

export function isRestrictedMode(): boolean {
  return isUsingFallbackSet;
}

export function canonicalizeDdragonChampionId(champId: string): string {
  const trimmed = (champId || '').trim();
  if (!trimmed) return '';
  return resolveDraftmasterChampionId({ riotChampionName: trimmed }) || trimmed;
}

function buildDdragonIconUrl(version: string, champId: string): string {
  const canonicalId = canonicalizeDdragonChampionId(champId);
  const safeVersion = encodeURIComponent(version || FALLBACK_VERSION);
  const safeId = encodeURIComponent(canonicalId);
  if (preferLocalProxy) {
    return `/api/lol/img/champion/${safeVersion}/${safeId}`;
  }
  return `${DDRAGON_ORIGIN}/cdn/${safeVersion}/img/champion/${safeId}.png`;
}

function buildDdragonSplashUrl(champId: string): string {
  const canonicalId = canonicalizeDdragonChampionId(champId);
  const safeId = encodeURIComponent(canonicalId);
  if (preferLocalProxy) {
    return `/api/lol/img/splash/${safeId}`;
  }
  return `${DDRAGON_ORIGIN}/cdn/img/champion/splash/${safeId}_0.jpg`;
}

export function getChampIconFallbackUrl(champId: string): string {
  const canonical = canonicalizeDdragonChampionId(champId) || '?';
  const initials = canonical
    .replace(/[^A-Za-z0-9]/g, '')
    .slice(0, 2)
    .toUpperCase() || '?';
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#16202e"/><stop offset="1" stop-color="#0b121c"/></linearGradient></defs><rect width="64" height="64" fill="url(#g)"/><text x="32" y="38" text-anchor="middle" font-family="Inter,system-ui,sans-serif" font-size="20" font-weight="600" letter-spacing="1" fill="#C8AA6E" fill-opacity="0.8">${initials}</text></svg>`;
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}

export function handleChampIconError(
  event: { currentTarget: HTMLImageElement },
  champId: string
): void {
  const img = event.currentTarget;
  const canonical = canonicalizeDdragonChampionId(champId) || champId;
  if (img.dataset.fallbackAppliedFor === canonical) return;
  img.dataset.fallbackAppliedFor = canonical;
  img.src = getChampIconFallbackUrl(champId);
}

export function handleChampSplashError(event: { currentTarget: HTMLImageElement }): void {
  const img = event.currentTarget;
  img.style.opacity = '0';
}

async function fetchWithRetry(
  url: string,
  options: RequestInit = {},
  retries = 1,
  backoff = 400
): Promise<Response> {
  const controller = new AbortController();
  const timeoutToken = setTimeout(() => controller.abort(), 7000);

  try {
    const response = await fetch(url, { ...options, signal: controller.signal });
    clearTimeout(timeoutToken);
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    return response;
  } catch (error) {
    clearTimeout(timeoutToken);
    if (retries > 0) {
      await new Promise((resolve) => setTimeout(resolve, backoff));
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
  },
  remove(key: string): void {
    try {
      if (typeof localStorage !== 'undefined') localStorage.removeItem(key);
    } catch {
      // ignore storage errors
    }
  },
};

export async function getLatestVersion(): Promise<string> {
  if (versionCache) return versionCache;
  if (inFlightVersion) return inFlightVersion;

  inFlightVersion = (async () => {
    const savedVersion = safeStorage.get(CACHE_KEY_VERSION);
    if (savedVersion) {
      versionCache = savedVersion;
    }

    try {
      // Primary: official CORS-enabled Data Dragon CDN (works on Vercel static & localhost)
      const response = await fetchWithRetry(`${DDRAGON_ORIGIN}/api/versions.json`, {}, 1, 350);
      const data = (await response.json()) as string[];
      if (Array.isArray(data) && typeof data[0] === 'string' && data[0].trim()) {
        preferLocalProxy = false;
        versionCache = data[0].trim();
        safeStorage.set(CACHE_KEY_VERSION, versionCache);
        return versionCache;
      }
      throw new Error('Empty versions payload from Data Dragon');
    } catch {
      // Fallback: local Express proxy (useful in offline/iframe proxies where external CDN is blocked)
      try {
        const proxyRes = await fetchWithRetry('/api/lol/versions', {}, 0);
        const proxyData = (await proxyRes.json()) as string[];
        if (Array.isArray(proxyData) && typeof proxyData[0] === 'string' && proxyData[0].trim()) {
          preferLocalProxy = true;
          versionCache = proxyData[0].trim();
          safeStorage.set(CACHE_KEY_VERSION, versionCache);
          return versionCache;
        }
      } catch {
        // Static Vercel deployments do not expose /api/lol/versions
      }

      if (versionCache) {
        return versionCache;
      }
      versionCache = FALLBACK_VERSION;
      return versionCache;
    } finally {
      inFlightVersion = null;
    }
  })();

  return inFlightVersion;
}

export const CORE_TACTICAL_CHAMPIONS: Champion[] = OFFICIAL_173_CHAMPIONS;
export const ALL_OFFICIAL_CHAMPIONS: Champion[] = OFFICIAL_173_CHAMPIONS;

function normalizeChampionListImages(list: Champion[], version: string): Champion[] {
  return list.map((c) => {
    const canonicalId = canonicalizeDdragonChampionId(c.id) || c.id;
    return {
      id: canonicalId,
      key: c.key ? String(c.key) : undefined,
      name: c.name,
      title: c.title,
      image: buildDdragonIconUrl(version, canonicalId),
      tags: c.tags || [],
    };
  });
}

export async function getAllChampions(): Promise<Champion[]> {
  if (championCache && championCache.length >= 173) return championCache;
  if (inFlightChampions) return inFlightChampions;

  inFlightChampions = (async () => {
    safeStorage.remove(LEGACY_CACHE_KEY_CHAMPS);

    const savedChamps = safeStorage.get(CACHE_KEY_CHAMPS);
    if (savedChamps) {
      try {
        const parsed = JSON.parse(savedChamps);
        if (Array.isArray(parsed) && parsed.length >= 173) {
          const cachedVer = safeStorage.get(CACHE_KEY_VERSION) || FALLBACK_VERSION;
          championCache = normalizeChampionListImages(parsed as Champion[], cachedVer);
        }
      } catch {
        // ignore corrupted cache
      }
    }

    const v = await getLatestVersion();

    try {
      const targetUrl = preferLocalProxy
        ? `/api/lol/champions/${encodeURIComponent(v)}`
        : `${DDRAGON_ORIGIN}/cdn/${encodeURIComponent(v)}/data/en_US/champion.json`;
      const response = await fetchWithRetry(targetUrl, {}, 1, 350);
      const data = (await response.json()) as {
        data?: Record<string, { id: string; key?: string | number; name: string; title: string; tags?: string[] }>;
      };

      if (data && data.data && Object.keys(data.data).length >= 173) {
        const freshChamps: Champion[] = Object.values(data.data).map((champ) => ({
          id: champ.id,
          key: champ.key ? String(champ.key) : undefined,
          name: champ.name,
          title: champ.title,
          image: buildDdragonIconUrl(v, champ.id),
          tags: champ.tags || [],
        }));

        championCache = freshChamps;
        safeStorage.set(CACHE_KEY_CHAMPS, JSON.stringify(freshChamps));
        isUsingFallbackSet = false;
        return championCache;
      }
      throw new Error('Incomplete champion payload');
    } catch {
      if (championCache && championCache.length >= OFFICIAL_173_CHAMPIONS.length) {
        championCache = normalizeChampionListImages(championCache, v);
        return championCache;
      }

      isUsingFallbackSet = true;
      championCache = normalizeChampionListImages(OFFICIAL_173_CHAMPIONS, v);
      return championCache;
    } finally {
      inFlightChampions = null;
    }
  })();

  return inFlightChampions;
}

export function getActivePatchVersionSync(): string {
  return versionCache || FALLBACK_VERSION;
}

export function getChampionSplash(championId: string): string {
  return buildDdragonSplashUrl(championId);
}

export function getChampIconUrl(champId: string): string {
  return buildDdragonIconUrl(versionCache || FALLBACK_VERSION, champId);
}
