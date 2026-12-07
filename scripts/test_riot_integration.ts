/**
 * Pruebas unitarias y de contrato para la integración oficial de Riot Games API:
 *  - Enrutamiento oficial por región y cluster (incluyendo SEA vs Asia)
 *  - Mapeo de IDs numéricos y aliases de campeones (Data Dragon -> Draftmaster)
 *  - Validación de parámetros y protección de secretos
 *  - Manejo de HTTP 400, 401, 403, 404, 429 (con Retry-After) y 5xx
 *  - Caché TTL, coalescing de solicitudes y respeto de límites
 *  - Fusión honesta en Team Prep (propiedad no verificada, remakes, ARAM, maestría sin partidas)
 */

import { aggregateRiotLogByChampion } from '../src/teamPrep/riotLog';
import { Readable } from 'node:stream';
import type { ServerResponse } from 'node:http';
import capabilitiesHandler from '../server/functions/capabilities';
import riotHandler from '../server/functions/riot';
import {
  createSlidingWindowRateLimiter,
  dispatchRiotApiRequest,
  getCapabilitiesPayload,
  HttpLikeRequest,
} from '../server/riotHttp';
import { createRiotService, RiotApiError } from '../server/riotService';
import { buildTeamRoleProfiles } from '../src/teamPrep/poolIntelligence';
import { getRiotRoutingForRegion, SUPPORTED_RIOT_REGIONS } from '../src/teamPrep/riotRegions';
import {
  RIOT_REGIONS,
  applyRiotResolveToPlayer,
  createBlankTeamProfile,
  createId,
  createInitialWorkspaceState,
  loadTeamPrepWorkspace,
  mergeRiotSyncIntoPlayer,
  saveTeamPrepWorkspace,
} from '../src/teamPrep/storage';
import {
  buildChampionKeyMapFromDdragonData,
  resolveDraftmasterChampionId,
} from '../src/utils/championNumericKeys';

let failed = 0;
function assert(cond: boolean, msg: string) {
  console.log(`${cond ? 'PASS' : 'FAIL'}  ${msg}`);
  if (!cond) failed++;
}

function makeJsonResponse(status: number, body: unknown, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json', ...headers },
  });
}

async function runTests() {
  // 1. Mapeo completo de las 16 regiones oficiales
  assert(
    SUPPORTED_RIOT_REGIONS.length === RIOT_REGIONS.length,
    'Tabla de routing cubre las 16 regiones declaradas en RIOT_REGIONS'
  );
  const la1 = getRiotRoutingForRegion('la1');
  const kr = getRiotRoutingForRegion('KR');
  const sg2 = getRiotRoutingForRegion('SG2');
  const oc1 = getRiotRoutingForRegion('OC1');
  const tr1 = getRiotRoutingForRegion('TR1');

  assert(
    la1?.platformHost === 'https://la1.api.riotgames.com' &&
      la1.accountRouting === 'americas' &&
      la1.matchRouting === 'americas',
    'LA1 enruta a la1 + americas (account-v1 y match-v5)'
  );
  assert(
    kr?.platformHost === 'https://kr.api.riotgames.com' &&
      kr.accountRouting === 'asia' &&
      kr.matchRouting === 'asia',
    'KR enruta a kr + asia (account-v1 y match-v5)'
  );
  assert(
    sg2?.platformHost === 'https://sg2.api.riotgames.com' &&
      sg2.accountRouting === 'asia' &&
      sg2.matchRouting === 'sea' &&
      oc1?.accountRouting === 'asia' &&
      oc1?.matchRouting === 'sea',
    'SEA/OC1 distinguen account-v1 (asia) de match-v5 (sea)'
  );
  assert(
    tr1?.accountRouting === 'europe' && tr1?.matchRouting === 'europe',
    'TR1 enruta a europe para account-v1 y match-v5'
  );
  const lasAlias = getRiotRoutingForRegion('LAS');
  const lanAlias = getRiotRoutingForRegion('lan');
  assert(
    lasAlias?.region === 'LA2' &&
      lasAlias.accountRouting === 'americas' &&
      lanAlias?.region === 'LA1',
    'Alias LAS/LAN normalizan a LA2/LA1 con routing oficial'
  );
  assert(
    getRiotRoutingForRegion('evil.com') === null && getRiotRoutingForRegion('../etc') === null,
    'Regiones no incluidas en allowlist son rechazadas (anti-SSRF)'
  );

  // 2. Asociación de campeones numéricos y aliases
  assert(resolveDraftmasterChampionId({ numericKey: 266 }) === 'Aatrox', 'Clave 266 -> Aatrox');
  assert(resolveDraftmasterChampionId({ numericKey: 62 }) === 'MonkeyKing', 'Clave 62 -> MonkeyKing (Wukong)');
  assert(resolveDraftmasterChampionId({ numericKey: 9 }) === 'Fiddlesticks', 'Clave 9 -> Fiddlesticks');
  assert(resolveDraftmasterChampionId({ numericKey: 897 }) === 'KSante', 'Clave 897 -> KSante');
  assert(
    resolveDraftmasterChampionId({ riotChampionName: 'FiddleSticks' }) === 'Fiddlesticks' &&
      resolveDraftmasterChampionId({ riotChampionName: 'Wukong' }) === 'MonkeyKing',
    'Normalización por nombre/alias resuelve FiddleSticks y Wukong'
  );
  const customMap = buildChampionKeyMapFromDdragonData({
    data: { NewChamp: { id: 'NewChamp', key: '9999' } },
  });
  assert(
    resolveDraftmasterChampionId({ numericKey: 9999, dynamicKeyMap: customMap }) === 'NewChamp',
    'Mapa dinámico de Data Dragon extiende claves numéricas'
  );
  assert(
    resolveDraftmasterChampionId({ numericKey: 999999, riotChampionName: 'UnknownChamp' }) === null,
    'Campeón desconocido devuelve null de forma segura'
  );

  // 3. Falta RIOT_API_KEY -> 503 limpio sin romper
  {
    const unconfigured = createRiotService({ apiKey: '' });
    assert(unconfigured.isConfigured() === false, 'isConfigured() es false cuando falta RIOT_API_KEY');
    let errCaught: RiotApiError | null = null;
    try {
      await unconfigured.resolveAccount({ gameName: 'Test', tagLine: 'LAS', region: 'LA2' });
    } catch (e) {
      errCaught = e as RiotApiError;
    }
    assert(
      errCaught instanceof RiotApiError &&
        errCaught.status === 503 &&
        errCaught.code === 'RIOT_API_NOT_CONFIGURED',
      'Sin RIOT_API_KEY responde 503 RIOT_API_NOT_CONFIGURED'
    );
  }

  // 4. Validación de entrada (anti-inyección de rutas)
  {
    const svc = createRiotService({
      apiKey: 'RGAPI-secret-test-key-never-leak',
      fetchFn: async () => makeJsonResponse(200, {}),
    });
    let badInputCode = '';
    try {
      await svc.getAccountByRiotId('bad/name', 'LAS', 'LA2');
    } catch (e: any) {
      badInputCode = e.code;
    }
    assert(badInputCode === 'RIOT_INVALID_INPUT', 'Rechaza gameName con "/"');

    let badPuuidCode = '';
    try {
      await svc.getSummonerByPuuid('short', 'LA2');
    } catch (e: any) {
      badPuuidCode = e.code;
    }
    assert(badPuuidCode === 'RIOT_INVALID_PUUID', 'Rechaza PUUID inválido');
  }

  // 5. Manejo de errores HTTP (401, 403, 404, 429 con Retry-After, 5xx) y cero fuga de secreto
  {
    const secret = 'RGAPI-super-secret-value-12345';
    const sleeps: number[] = [];

    // 401 sin reintento ni fuga
    const svc401 = createRiotService({
      apiKey: secret,
      fetchFn: async () => makeJsonResponse(401, { status: { message: 'Unauthorized' } }),
    });
    let err401: RiotApiError | null = null;
    try {
      await svc401.getAccountByRiotId('Player', 'LAS', 'LA2');
    } catch (e) {
      err401 = e as RiotApiError;
    }
    assert(
      err401?.status === 401 && err401.code === 'RIOT_AUTH_ERROR' && !err401.message.includes(secret),
      'HTTP 401 devuelve RIOT_AUTH_ERROR sin filtrar RIOT_API_KEY'
    );

    // 404 Summoner no presente en shard tras Account-V1 OK
    const validPuuid = 'a'.repeat(78);
    const svc404Shard = createRiotService({
      apiKey: secret,
      fetchFn: async (url) => {
        if (url.includes('/riot/account/v1/')) {
          return makeJsonResponse(200, { puuid: validPuuid, gameName: 'Player', tagLine: 'NA1' });
        }
        return makeJsonResponse(404, { status: { message: 'Data not found' } });
      },
    });
    let err404: RiotApiError | null = null;
    try {
      await svc404Shard.resolveAccount({ gameName: 'Player', tagLine: 'NA1', region: 'LA1' });
    } catch (e) {
      err404 = e as RiotApiError;
    }
    assert(
      err404?.status === 404 && err404.code === 'RIOT_SUMMONER_NOT_IN_REGION',
      'Distingue Account-V1 válido de Summoner-V4 ausente en la región elegida'
    );

    // 429 con Retry-After -> reintenta respetando espera y luego tiene éxito
    let attempts429 = 0;
    const svc429 = createRiotService({
      apiKey: secret,
      sleepFn: async (ms) => {
        sleeps.push(ms);
      },
      fetchFn: async () => {
        attempts429++;
        if (attempts429 === 1) {
          return makeJsonResponse(429, { status: { message: 'Rate limit exceeded' } }, { 'retry-after': '1' });
        }
        return makeJsonResponse(200, { puuid: validPuuid, gameName: 'RetryOk', tagLine: 'LAS' });
      },
    });
    const okAfter429 = await svc429.getAccountByRiotId('RetryOk', 'LAS', 'LA2');
    assert(
      okAfter429.puuid === validPuuid && attempts429 === 2 && sleeps.includes(1000),
      'HTTP 429 respeta Retry-After y reintenta con éxito'
    );

    // 429 persistente -> devuelve 429 limpio
    const svc429Fail = createRiotService({
      apiKey: secret,
      sleepFn: async () => {},
      fetchFn: async () => makeJsonResponse(429, {}, { 'retry-after': '10' }),
    });
    let err429: RiotApiError | null = null;
    try {
      await svc429Fail.getAccountByRiotId('LimitFail', 'LAS', 'LA2');
    } catch (e) {
      err429 = e as RiotApiError;
    }
    assert(
      err429?.status === 429 && err429.code === 'RIOT_RATE_LIMITED' && err429.retryAfterSec === 10,
      'HTTP 429 persistente propaga retryAfterSec y código RIOT_RATE_LIMITED'
    );

    // 503 persistente -> 502 tras reintentos prudentes
    let attempts5xx = 0;
    const svc5xx = createRiotService({
      apiKey: secret,
      sleepFn: async () => {},
      fetchFn: async () => {
        attempts5xx++;
        return makeJsonResponse(503, {});
      },
    });
    let err5xx: RiotApiError | null = null;
    try {
      await svc5xx.getAccountByRiotId('Down', 'LAS', 'LA2');
    } catch (e) {
      err5xx = e as RiotApiError;
    }
    assert(
      err5xx?.status === 502 && err5xx.code === 'RIOT_UPSTREAM_ERROR' && attempts5xx === 3,
      'Error 5xx reintenta prudentemente y retorna 502 RIOT_UPSTREAM_ERROR'
    );
  }

  // 6. Caché TTL, coalescing de solicitudes y endpoints completos (incluyendo Mastery por campeón)
  {
    const puuid = 'b'.repeat(78);
    let now = 1_000_000;
    const calls: string[] = [];
    const svc = createRiotService({
      apiKey: 'RGAPI-cache-test',
      nowFn: () => now,
      sleepFn: async () => {},
      fetchFn: async (url) => {
        calls.push(url);
        if (url.includes('ddragon.leagueoflegends.com')) {
          return makeJsonResponse(404, {});
        }
        if (url.includes('/riot/account/v1/accounts/by-riot-id/')) {
          return makeJsonResponse(200, { puuid, gameName: 'Keria', tagLine: 'KR1' });
        }
        if (url.includes('/riot/account/v1/accounts/by-puuid/')) {
          return makeJsonResponse(200, { puuid, gameName: 'Keria', tagLine: 'KR1' });
        }
        if (url.includes('/lol/summoner/v4/summoners/by-puuid/')) {
          return makeJsonResponse(200, { puuid, summonerLevel: 512, profileIconId: 29 });
        }
        if (url.includes('/lol/league/v4/entries/by-puuid/')) {
          return makeJsonResponse(200, [
            {
              queueType: 'RANKED_SOLO_5x5',
              tier: 'CHALLENGER',
              rank: 'I',
              leaguePoints: 1120,
              wins: 140,
              losses: 100,
              hotStreak: true,
            },
          ]);
        }
        if (url.includes('/champion-masteries/by-puuid/') && url.includes('/by-champion/412')) {
          return makeJsonResponse(200, { championId: 412, championLevel: 12, championPoints: 450000 });
        }
        if (url.includes('/champion-masteries/by-puuid/')) {
          return makeJsonResponse(200, [
            { championId: 412, championLevel: 12, championPoints: 450000, lastPlayTime: now - 86400000 },
            { championId: 266, championLevel: 10, championPoints: 300000, lastPlayTime: now - 30 * 86400000 },
          ]);
        }
        if (url.includes('/lol/match/v5/matches/by-puuid/')) {
          return makeJsonResponse(200, ['KR_7123456001', 'KR_7123456002', 'KR_7123456003']);
        }
        if (url.endsWith('/KR_7123456001/timeline')) {
          return makeJsonResponse(200, {
            info: {
              frames: [
                {
                  timestamp: 0,
                  participantFrames: {
                    '1': { totalGold: 500, xp: 0, level: 1, minionsKilled: 0, jungleMinionsKilled: 0 },
                  },
                  events: [],
                },
                {
                  timestamp: 600_000,
                  participantFrames: {
                    '1': { totalGold: 3200, xp: 3400, level: 7, minionsKilled: 18, jungleMinionsKilled: 0 },
                  },
                  events: [],
                },
              ],
            },
          });
        }
        if (url.endsWith('/KR_7123456001')) {
          return makeJsonResponse(200, {
            metadata: { matchId: 'KR_7123456001' },
            info: {
              queueId: 420,
              gameDuration: 1850,
              gameEndTimestamp: now - 3600_000,
              participants: [
                {
                  participantId: 1,
                  teamId: 100,
                  puuid,
                  championId: 412,
                  championName: 'Thresh',
                  teamPosition: 'UTILITY',
                  win: true,
                  kills: 2,
                  deaths: 3,
                  assists: 19,
                  totalMinionsKilled: 32,
                  goldEarned: 8100,
                  totalDamageDealtToChampions: 9400,
                  damageDealtToObjectives: 1500,
                  visionScore: 68,
                  wardsPlaced: 31,
                  wardsKilled: 12,
                  visionWardsBoughtInGame: 6,
                },
              ],
              teams: [
                { teamId: 100, win: true, objectives: { dragon: { kills: 3 }, baron: { kills: 1 }, tower: { kills: 7 } } },
                { teamId: 200, win: false, objectives: { dragon: { kills: 1 }, baron: { kills: 0 }, tower: { kills: 3 } } },
              ],
            },
          });
        }
        if (url.endsWith('/KR_7123456002')) {
          // Remake (duración < 300s): debe excluirse
          return makeJsonResponse(200, {
            info: {
              queueId: 420,
              gameDuration: 190,
              gameEndTimestamp: now - 7200_000,
              participants: [
                {
                  puuid,
                  championId: 412,
                  championName: 'Thresh',
                  teamPosition: 'UTILITY',
                  win: false,
                  kills: 0,
                  deaths: 0,
                  assists: 0,
                  gameEndedInEarlySurrender: true,
                },
              ],
            },
          });
        }
        if (url.endsWith('/KR_7123456003')) {
          // ARAM (queue 450): debe excluirse de estadísticas SR
          return makeJsonResponse(200, {
            info: {
              queueId: 450,
              gameDuration: 1100,
              gameEndTimestamp: now - 10800_000,
              participants: [
                {
                  puuid,
                  championId: 266,
                  championName: 'Aatrox',
                  teamPosition: '',
                  win: true,
                  kills: 15,
                  deaths: 8,
                  assists: 12,
                },
              ],
            },
          });
        }
        return makeJsonResponse(404, {});
      },
    });

    // Coalescing simultáneo
    const [p1, p2] = await Promise.all([
      svc.getAccountByPuuid(puuid, 'KR'),
      svc.getAccountByPuuid(puuid, 'KR'),
    ]);
    assert(
      p1.gameName === 'Keria' && p2.gameName === 'Keria' && calls.filter((u) => u.includes('/by-puuid/')).length === 1,
      'Solicitudes simultáneas idénticas hacen coalescing en 1 sola llamada upstream'
    );

    // Champion Mastery por campeón específico
    const threshMastery = await svc.getChampionMasteryByChampion(puuid, 'KR', 412);
    assert(threshMastery?.championPoints === 450000, 'Endpoint Champion-Mastery-V4 por campeón responde correctamente');

    // Sync completo
    const syncRes = await svc.syncPlayer({ gameName: 'Keria', tagLine: 'KR1', region: 'KR' });
    assert(
      syncRes.account.ownershipVerified === false &&
        syncRes.account.rankedSolo?.tier === 'CHALLENGER' &&
        syncRes.analyzedMatchesCount === 1 &&
        syncRes.remakesSkipped === 1 &&
        syncRes.nonSrSkipped === 1,
      'syncPlayer filtra remakes y ARAM, conserva ownershipVerified=false y lee League-V4/Summoner-V4'
    );

    const aggregatedSync = aggregateRiotLogByChampion(syncRes.newMatches, syncRes.masteries, syncRes.syncedAt);
    const threshSummary = aggregatedSync.get('Thresh') && { riotStats: aggregatedSync.get('Thresh')!.stats, observedRoles: aggregatedSync.get('Thresh')!.observedRoles };
    const aatroxSummary = aggregatedSync.get('Aatrox') && { riotStats: aggregatedSync.get('Aatrox')!.stats, observedRoles: aggregatedSync.get('Aatrox')!.observedRoles };
    assert(
      Boolean(threshSummary) &&
        threshSummary!.riotStats.games === 1 &&
        threshSummary!.riotStats.wins === 1 &&
        threshSummary!.riotStats.byRole.SUPPORT?.games === 1 &&
        threshSummary!.observedRoles[0] === 'SUPPORT',
      'Match-V5 mapea UTILITY -> SUPPORT y agrega KDA y partidas reales'
    );
    assert(
      Boolean(aatroxSummary) &&
        aatroxSummary!.riotStats.games === 0 &&
        aatroxSummary!.riotStats.masteryPoints === 300000,
      'Maestría sin partidas SR recientes mantiene games=0 sin inventar partidas'
    );

    // Segunda sincronización dentro de TTL usa caché (no repite llamadas match detail)
    const callsBefore = calls.length;
    await svc.syncPlayer({ puuid, region: 'KR' });
    assert(
      calls.length === callsBefore,
      'Segunda sincronización dentro del TTL responde desde caché sin llamadas extra'
    );

    // 7. Fusión en Team Prep + integridad con poolIntelligence.ts
    const team = createBlankTeamProfile({ name: 'T1 Test', tag: 'T1', sideType: 'OWN', region: 'KR' });
    // Pre-cargar entrada manual en Support (posición 4) y en Top (Aatrox en pool pero 0 partidas)
    const supportPlayer = team.roster[4];
    supportPlayer.displayName = 'Keria';
    supportPlayer.pool.push({
      id: createId('pool'),
      championId: 'Thresh',
      primaryRole: 'SUPPORT',
      plausibleRoles: ['SUPPORT'],
      tier: 'SIGNATURE',
      isFlex: false,
      notes: 'Prioridad manual guardada',
      updatedAt: new Date(now).toISOString(),
      riotStats: null,
    });
    supportPlayer.pool.push({
      id: createId('pool'),
      championId: 'Aatrox',
      primaryRole: 'SUPPORT',
      plausibleRoles: ['SUPPORT'],
      tier: 'LEARNING',
      isFlex: false,
      updatedAt: new Date(now).toISOString(),
      riotStats: null,
    });

    const resolvedOnly = applyRiotResolveToPlayer(supportPlayer, syncRes.account);
    assert(
      resolvedOnly.riotAccount?.status === 'LINKED' &&
        resolvedOnly.riotAccount.ownershipVerified === false,
      'applyRiotResolveToPlayer marca LINKED y ownershipVerified=false (nunca CLAIMED)'
    );

    const merged = mergeRiotSyncIntoPlayer(supportPlayer, syncRes);
    const mergedThresh = merged.pool.find((e) => e.championId === 'Thresh')!;
    const mergedAatrox = merged.pool.find((e) => e.championId === 'Aatrox')!;
    assert(
      mergedThresh.tier === 'SIGNATURE' &&
        mergedThresh.notes === 'Prioridad manual guardada' &&
        mergedThresh.riotStats?.games === 1 &&
        merged.pool.length === 2,
      'mergeRiotSyncIntoPlayer preserva tier/notas manuales y no auto-agrega picks con 0 partidas recientes'
    );
    assert(
      mergedAatrox.riotStats?.games === 0 && mergedAatrox.riotStats?.masteryPoints === 300000,
      'mergeRiotSyncIntoPlayer adjunta masteryPoints con games=0 sin inflar experiencia'
    );

    team.roster[4] = merged;
    const profiles = buildTeamRoleProfiles(team, [], now);
    const aatroxIntel = profiles.byRole.SUPPORT['aatrox'];
    const threshIntel = profiles.byRole.SUPPORT['thresh'];
    assert(
      aatroxIntel.masteryOnlyWarning === true &&
        aatroxIntel.prepDelta === 0 &&
        threshIntel.smallSampleWinRate === true,
      'poolIntelligence mantiene masteryOnlyWarning=true (prepDelta=0) y señala muestra pequeña (n<5)'
    );

    // 8. Persistencia completa al linkear cuenta Riot (nombre, ranked, pool y masteryHighlights en localStorage)
    {
      const memStore = new Map<string, string>();
      const prevStorage = (globalThis as any).localStorage;
      (globalThis as any).localStorage = {
        getItem: (k: string) => memStore.get(k) ?? null,
        setItem: (k: string, v: string) => memStore.set(k, String(v)),
        removeItem: (k: string) => memStore.delete(k),
      };
      try {
        const ws = createInitialWorkspaceState();
        const blankSupport = ws.teams[0].roster[4];
        blankSupport.displayName = '';
        ws.teams[0].roster[4] = mergeRiotSyncIntoPlayer(blankSupport, syncRes);
        const savedOk = saveTeamPrepWorkspace(ws).ok;
        const reloaded = loadTeamPrepWorkspace();
        const persistedSupport = reloaded.teams[0].roster[4];
        assert(
          savedOk &&
            persistedSupport.displayName === 'Keria' &&
            persistedSupport.riotAccount?.puuid === puuid &&
            persistedSupport.riotAccount?.rankedSolo?.tier === 'CHALLENGER' &&
            persistedSupport.pool.some((e) => e.championId === 'Thresh' && e.riotStats?.games === 1) &&
            Boolean(persistedSupport.riotAccount?.masteryHighlights?.length),
          'Linkear cuenta Riot guarda displayName, ranked, champion pool y masteryHighlights tras recargar storage'
        );
      } finally {
        (globalThis as any).localStorage = prevStorage;
      }
    }

    // 9. Capa HTTP compartida y Vercel Serverless Functions (/api/capabilities y /api/riot/*)
    {
      const makeReq = (opts: {
        method: string;
        url: string;
        body?: unknown;
        rawBody?: string;
        query?: Record<string, string | string[] | undefined>;
        ip?: string;
      }): HttpLikeRequest => {
        const stream = opts.rawBody !== undefined ? Readable.from([opts.rawBody]) : Readable.from([]);
        return Object.assign(stream, {
          method: opts.method,
          url: opts.url,
          headers: opts.ip ? { 'x-forwarded-for': opts.ip } : {},
          socket: { remoteAddress: '127.0.0.1' },
          body: opts.body,
          query: opts.query,
        }) as unknown as HttpLikeRequest;
      };

      const makeRes = () => {
        const headers: Record<string, string> = {};
        let body = '';
        const resObj = {
          statusCode: 200,
          setHeader(k: string, v: string) {
            headers[k.toLowerCase()] = String(v);
          },
          getHeader(k: string) {
            return headers[k.toLowerCase()];
          },
          end(chunk?: string | Buffer) {
            if (chunk) body += chunk.toString();
          },
        };
        return {
          res: resObj as unknown as ServerResponse,
          getStatus: () => resObj.statusCode,
          getHeaders: () => headers,
          getJson: () => (body ? JSON.parse(body) : null),
        };
      };

      // Capabilities sin exponer clave y con Cache-Control: no-store
      const prevEnvKey = process.env.RIOT_API_KEY;
      delete process.env.RIOT_API_KEY;
      try {
        const capGet = makeRes();
        capabilitiesHandler(makeReq({ method: 'GET', url: '/api/capabilities' }), capGet.res);
        assert(
          capGet.getStatus() === 200 &&
            capGet.getJson()?.riotApiConfigured === false &&
            capGet.getHeaders()['cache-control'] === 'no-store',
          'Vercel /api/capabilities GET responde 200 no-store y riotApiConfigured=false sin RIOT_API_KEY'
        );

        const capPost = makeRes();
        capabilitiesHandler(makeReq({ method: 'POST', url: '/api/capabilities' }), capPost.res);
        assert(capPost.getStatus() === 405, 'Vercel /api/capabilities rechaza POST con 405');

        const riotNoKey = makeRes();
        await riotHandler(
          makeReq({
            method: 'POST',
            url: '/api/riot?__riotPath=resolve-account',
            query: { __riotPath: 'resolve-account' },
            body: { gameName: 'Keria', tagLine: 'KR1', region: 'KR' },
            ip: '203.0.113.10',
          }),
          riotNoKey.res
        );
        assert(
          riotNoKey.getStatus() === 503 && riotNoKey.getJson()?.code === 'RIOT_API_NOT_CONFIGURED',
          'Vercel /api/riot sin RIOT_API_KEY responde 503 RIOT_API_NOT_CONFIGURED limpio'
        );
      } finally {
        if (prevEnvKey !== undefined) process.env.RIOT_API_KEY = prevEnvKey;
        else delete process.env.RIOT_API_KEY;
      }

      assert(
        getCapabilitiesPayload({ isConfigured: () => true }).riotApiConfigured === true,
        'getCapabilitiesPayload reporta riotApiConfigured=true cuando RIOT_API_KEY está presente'
      );

      // Todas las rutas /api/riot/* vía dispatchRiotApiRequest (tanto path directo como rewrite ?__riotPath=)
      const rResolve = makeRes();
      await dispatchRiotApiRequest(
        makeReq({
          method: 'POST',
          url: '/api/riot?__riotPath=resolve-account',
          query: { __riotPath: 'resolve-account' },
          body: { gameName: 'Keria', tagLine: 'KR1', region: 'KR' },
        }),
        rResolve.res,
        svc
      );
      assert(rResolve.getStatus() === 200 && rResolve.getJson()?.puuid === puuid, 'Serverless rewrite POST /api/riot/resolve-account -> 200');

      const rSync = makeRes();
      await dispatchRiotApiRequest(
        makeReq({
          method: 'POST',
          url: '/api/riot/sync-player',
          body: { gameName: 'Keria', tagLine: 'KR1', region: 'KR', matchCount: 5 },
        }),
        rSync.res,
        svc
      );
      assert(
        rSync.getStatus() === 200 && Array.isArray(rSync.getJson()?.newMatches),
        'POST /api/riot/sync-player -> 200 con newMatches'
      );

      const rAcc = makeRes();
      await dispatchRiotApiRequest(
        makeReq({
          method: 'GET',
          url: `/api/riot?__riotPath=account/by-puuid/KR/${puuid}`,
          query: { __riotPath: `account/by-puuid/KR/${puuid}` },
        }),
        rAcc.res,
        svc
      );
      assert(rAcc.getStatus() === 200 && rAcc.getJson()?.gameName === 'Keria', 'GET /api/riot/account/by-puuid/:region/:puuid -> 200');

      const rMastAll = makeRes();
      await dispatchRiotApiRequest(
        makeReq({ method: 'GET', url: `/api/riot/mastery/KR/${puuid}` }),
        rMastAll.res,
        svc
      );
      assert(rMastAll.getStatus() === 200 && Array.isArray(rMastAll.getJson()?.masteries), 'GET /api/riot/mastery/:region/:puuid -> 200');

      const rMastOne = makeRes();
      await dispatchRiotApiRequest(
        makeReq({ method: 'GET', url: `/api/riot/mastery/KR/${puuid}/412` }),
        rMastOne.res,
        svc
      );
      assert(rMastOne.getStatus() === 200 && rMastOne.getJson()?.championPoints === 450000, 'GET /api/riot/mastery/:region/:puuid/:championId -> 200');

      const rRanked = makeRes();
      await dispatchRiotApiRequest(
        makeReq({ method: 'GET', url: `/api/riot/ranked/KR/${puuid}` }),
        rRanked.res,
        svc
      );
      assert(rRanked.getStatus() === 200 && Array.isArray(rRanked.getJson()?.entries), 'GET /api/riot/ranked/:region/:puuid -> 200');

      const rMatches = makeRes();
      await dispatchRiotApiRequest(
        makeReq({ method: 'GET', url: `/api/riot/matches/KR/${puuid}?count=5&queue=420` }),
        rMatches.res,
        svc
      );
      assert(rMatches.getStatus() === 200 && Array.isArray(rMatches.getJson()?.matchIds), 'GET /api/riot/matches/:region/:puuid -> 200');

      const rAnalysis = makeRes();
      await dispatchRiotApiRequest(
        makeReq({ method: 'GET', url: `/api/riot/match-analysis/KR/KR_7123456001?puuid=${puuid}` }),
        rAnalysis.res,
        svc
      );
      const analysisJson = rAnalysis.getJson();
      assert(
        rAnalysis.getStatus() === 200 &&
          analysisJson?.match?.matchId === 'KR_7123456001' &&
          analysisJson?.match?.source === 'RIOT_MATCH_V5' &&
          Array.isArray(analysisJson?.match?.timeline?.frames) &&
          analysisJson.match.timeline.frames.length === 2,
        'GET /api/riot/match-analysis/:region/:matchId -> 200 con timeline normalizado'
      );

      const rAnalysisNoPuuid = makeRes();
      await dispatchRiotApiRequest(
        makeReq({ method: 'GET', url: '/api/riot/match-analysis/KR/KR_7123456001' }),
        rAnalysisNoPuuid.res,
        svc
      );
      assert(
        rAnalysisNoPuuid.getStatus() === 400 && rAnalysisNoPuuid.getJson()?.code === 'RIOT_INVALID_PUUID',
        'GET /api/riot/match-analysis sin PUUID válido retorna 400'
      );

      // Errores HTTP: 400 JSON inválido, 400 encoding inválido, 404 ruta desconocida, 405 método, 413 payload grande, 429 rate limit
      const rBadJson = makeRes();
      await dispatchRiotApiRequest(
        makeReq({ method: 'POST', url: '/api/riot/resolve-account', rawBody: '{not-json' }),
        rBadJson.res,
        svc
      );
      assert(rBadJson.getStatus() === 400 && rBadJson.getJson()?.code === 'RIOT_INVALID_JSON', 'JSON inválido retorna 400 RIOT_INVALID_JSON');

      const rBig = makeRes();
      await dispatchRiotApiRequest(
        makeReq({ method: 'POST', url: '/api/riot/resolve-account', rawBody: 'x'.repeat(510 * 1024) }),
        rBig.res,
        svc
      );
      assert(rBig.getStatus() === 413 && rBig.getJson()?.code === 'PAYLOAD_TOO_LARGE', 'Cuerpo >500KB retorna 413 PAYLOAD_TOO_LARGE');

      const rBadMethod = makeRes();
      await dispatchRiotApiRequest(makeReq({ method: 'GET', url: '/api/riot/sync-player' }), rBadMethod.res, svc);
      assert(rBadMethod.getStatus() === 405, 'Método inválido en endpoint Riot retorna 405');

      const rUnknown = makeRes();
      await dispatchRiotApiRequest(makeReq({ method: 'GET', url: '/api/riot/unknown/path' }), rUnknown.res, svc);
      assert(rUnknown.getStatus() === 404, 'Ruta Riot desconocida retorna 404');

      const rBadPercent = makeRes();
      await dispatchRiotApiRequest(makeReq({ method: 'GET', url: '/api/riot/ranked/KR/%E0%A4%A' }), rBadPercent.res, svc);
      assert(rBadPercent.getStatus() === 400 && rBadPercent.getJson()?.code === 'RIOT_INVALID_INPUT', 'URI mal codificada retorna 400');

      const limiter = createSlidingWindowRateLimiter({ windowMs: 60_000, max: 30, nowFn: () => 10_000 });
      let allowedCount = 0;
      for (let i = 0; i < 30; i++) {
        if (limiter.check('198.51.100.2').allowed) allowedCount++;
      }
      const blocked = limiter.check('198.51.100.2');
      assert(allowedCount === 30 && blocked.allowed === false && blocked.resetSec >= 1, 'Rate limiter serverless permite 30 req/min y bloquea la 31');
    }
  }

  console.log(failed ? `\n${failed} prueba(s) de Riot API fallaron` : '\nTodas las pruebas de Riot API pasaron');
  process.exit(failed ? 1 : 0);
}

runTests().catch((err) => {
  console.error(err);
  process.exit(1);
});
