/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * Cliente frontend para consultar capacidades del servidor y las rutas seguras `/api/riot/*`.
 * Nunca maneja claves ni llama directamente a riotgames.com.
 */

import {
  IntegrationCapabilities,
  RiotRegion,
  RiotResolveAccountResult,
  RiotSyncPlayerResult,
} from '../teamPrep/types';
import { getIntegrationCapabilities } from '../teamPrep/storage';

export class RiotClientError extends Error {
  readonly status: number;
  readonly code: string;
  readonly retryAfterSec?: number;

  constructor(status: number, code: string, message: string, retryAfterSec?: number) {
    super(message);
    this.name = 'RiotClientError';
    this.status = status;
    this.code = code;
    this.retryAfterSec = retryAfterSec;
  }
}

async function parseJsonOrThrow<T>(res: Response): Promise<T> {
  let body: any = null;
  try {
    body = await res.json();
  } catch {
    body = null;
  }

  if (!res.ok) {
    const code = typeof body?.code === 'string' ? body.code : `HTTP_${res.status}`;
    const msg =
      typeof body?.error === 'string'
        ? body.error
        : `Error al consultar el servidor (HTTP ${res.status}).`;
    const retryAfterSec =
      typeof body?.retryAfterSec === 'number' ? body.retryAfterSec : undefined;
    throw new RiotClientError(res.status, code, msg, retryAfterSec);
  }

  return body as T;
}

export async function fetchIntegrationCapabilities(): Promise<IntegrationCapabilities> {
  try {
    const res = await fetch('/api/capabilities', {
      method: 'GET',
      credentials: 'include',
    });
    if (!res.ok) return getIntegrationCapabilities();
    const data = (await res.json()) as Partial<IntegrationCapabilities>;
    return {
      googleOAuthConfigured: Boolean(data.googleOAuthConfigured),
      riotApiConfigured: Boolean(data.riotApiConfigured),
      riotRsoConfigured: Boolean(data.riotRsoConfigured),
      databaseConfigured: Boolean(data.databaseConfigured),
      databaseMode:
        data.databaseMode === 'POSTGRESQL' || data.databaseMode === 'LOCAL_SQLITE'
          ? data.databaseMode
          : 'UNCONFIGURED',
      emailDeliveryConfigured: Boolean(data.emailDeliveryConfigured),
      roflBinaryParserConfigured: Boolean(data.roflBinaryParserConfigured),
      workspaceStorageMode:
        data.workspaceStorageMode === 'CLOUD_POSTGRES' ||
        data.workspaceStorageMode === 'LOCAL_SERVER_SQLITE'
          ? data.workspaceStorageMode
          : 'LOCAL_BROWSER_STORAGE',
    };
  } catch {
    return getIntegrationCapabilities();
  }
}

export async function resolveRiotAccount(params: {
  gameName?: string;
  tagLine?: string;
  puuid?: string;
  region: RiotRegion;
  forceRefresh?: boolean;
}): Promise<RiotResolveAccountResult> {
  const res = await fetch('/api/riot/resolve-account', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(params),
  });
  return parseJsonOrThrow<RiotResolveAccountResult>(res);
}

export async function syncRiotPlayer(params: {
  gameName?: string;
  tagLine?: string;
  puuid?: string;
  region: RiotRegion;
  maxNewMatches?: number;
  knownMatchIds?: string[];
  expectedPuuid?: string;
  forceRefresh?: boolean;
}): Promise<RiotSyncPlayerResult> {
  const res = await fetch('/api/riot/sync-player', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(params),
  });
  return parseJsonOrThrow<RiotSyncPlayerResult>(res);
}

export interface OpggProfileResult {
  source: 'OPGG';
  profileUrl: string;
  fetchedAt: string;
  displayName: string;
  rank: { label: string; lp: number | null; wins: number | null; losses: number | null } | null;
  champions: Array<{ championName: string; games: number; wins: number; losses: number }>;
  notes: string[];
}

/** Segunda fuente (op.gg) vía el servidor: no requiere RIOT_API_KEY; se arma solo con región + nombre + tag. */
export async function fetchOpggProfile(params: {
  gameName: string;
  tagLine: string;
  region: RiotRegion;
  forceRefresh?: boolean;
}): Promise<OpggProfileResult> {
  const res = await fetch('/api/riot/opgg-profile', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(params),
  });
  return parseJsonOrThrow<OpggProfileResult>(res);
}
