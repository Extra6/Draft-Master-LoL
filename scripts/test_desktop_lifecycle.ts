/**
 * Pruebas de ciclo de vida del watcher LCU (A1) con cliente simulado y mock IO:
 * - cierre y reapertura del cliente (reconexión y limpieza de sesión/partida/post-partida)
 * - cambio de cuenta tras reinicio del cliente y sin reinicio (por puuid)
 * - cancelación / dodge a mitad de champ select y entrada a un draft nuevo
 * - reinicio del cliente durante un draft activo
 * - respuesta lenta de perfil de la sesión anterior descartada (sin sobrescribir la nueva cuenta)
 */
import assert from 'node:assert/strict';
import { watchChampSelect, type LcuCredentials, type LcuFetchResult, type LcuStatus } from '../src/companion/lcuClient';
import type { LcuProfileRaw } from '../src/companion/playerProfile';
import type { LiveGame } from '../src/companion/liveGame';
import type { PostGameMatchInput } from '../src/companion/postGame';
import type { LcuSession } from '../src/companion/lcuMapper';

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
const C1: LcuCredentials = { port: 1111, token: 'tok-a' };
const C2: LcuCredentials = { port: 2222, token: 'tok-b' };

const SESSION_A: LcuSession = { localPlayerCellId: 0, timer: { phase: 'BAN_PICK' }, myTeam: [{ cellId: 0, championId: 86, assignedPosition: 'top', team: 1 }], theirTeam: [] };
const SESSION_B: LcuSession = { localPlayerCellId: 1, timer: { phase: 'BAN_PICK' }, myTeam: [{ cellId: 1, championId: 103, assignedPosition: 'middle', team: 2 }], theirTeam: [] };

const makeProfile = (puuid: string, championId: number): LcuProfileRaw => ({
  puuid,
  mastery: [{ championId, championLevel: 7, championPoints: 120000 }],
  games: [],
});

const makeLiveGameflow = (puuid: string, championId: number) => ({
  phase: 'InProgress',
  gameData: {
    gameId: 9001,
    teamOne: [{ puuid, summonerName: 'Player', championId, selectedPosition: 'TOP' }],
    teamTwo: [{ puuid: 'enemy-1', summonerName: 'Enemy', championId: 122, selectedPosition: 'TOP' }],
  },
});

const makeEog = (gameId: number, puuid: string) => ({
  gameId,
  gameLength: 1800,
  queueType: 'RANKED_SOLO_5x5',
  teams: [
    { teamId: 100, isWinningTeam: true, players: [{ puuid, championId: 86, championName: 'Garen', selectedPosition: 'TOP', stats: { KILLS: 5, DEATHS: 2, ASSISTS: 6 } }] },
    { teamId: 200, isWinningTeam: false, players: [{ puuid: 'enemy-1', championId: 122, championName: 'Darius', selectedPosition: 'TOP', stats: { KILLS: 2, DEATHS: 5, ASSISTS: 1 } }] },
  ],
});

let passed = 0;
async function test(name: string, fn: () => Promise<void>) {
  await fn();
  passed++;
  console.log(`PASS  ${name}`);
}

async function main() {
  // 1. Cierre y reapertura del cliente: limpia sesión, partida en curso y post-partida, y reconecta
  await test('Cierre y reapertura del cliente: limpia sesión/partida/post-partida y reconecta', async () => {
    const origNow = Date.now;
    let fakeNow = origNow();
    Date.now = () => fakeNow;
    try {
      let currentCreds: LcuCredentials | null = C1;
      let phase: 'LIVE' | 'EOG' | 'NONE' = 'LIVE';
      let currentPuuid = 'puuid-A';
      const statuses: LcuStatus[] = [];
      const sessions: Array<LcuSession | null> = [];
      const profiles: LcuProfileRaw[] = [];
      const games: Array<LiveGame | null> = [];
      const postGames: Array<PostGameMatchInput | null> = [];

      const w = watchChampSelect(
        (s) => statuses.push(s),
        (s) => sessions.push(s),
        10,
        (p) => profiles.push(p),
        (g) => games.push(g),
        (pg) => postGames.push(pg),
        {
          discover: async () => currentCreds,
          get: async (c, url) => {
            if (!currentCreds || c.port !== currentCreds.port) return { ok: false, status: 0 };
            if (url === '/lol-champ-select/v1/session') return { ok: false, status: 404 } as LcuFetchResult<never>;
            if (url === '/lol-champion-mastery/v1/local-player/champion-mastery') {
              return { ok: true, status: 200, data: makeProfile(currentPuuid, currentPuuid === 'puuid-A' ? 86 : 103).mastery } as LcuFetchResult<never>;
            }
            if (url.startsWith('/lol-match-history/v1/products/lol/current-summoner/matches')) {
              return { ok: true, status: 200, data: { games: { games: [] } } } as LcuFetchResult<never>;
            }
            if (url === '/lol-summoner/v1/current-summoner') {
              return { ok: true, status: 200, data: { puuid: currentPuuid } } as LcuFetchResult<never>;
            }
            if (url === '/lol-gameflow/v1/gameflow-phase') {
              return { ok: true, status: 200, data: phase === 'LIVE' ? 'InProgress' : phase === 'EOG' ? 'EndOfGame' : 'None' } as LcuFetchResult<never>;
            }
            if (url === '/lol-gameflow/v1/session') {
              return { ok: true, status: 200, data: makeLiveGameflow(currentPuuid, 86) } as LcuFetchResult<never>;
            }
            if (url === '/riotclient/region-locale') {
              return { ok: true, status: 200, data: { region: currentPuuid === 'puuid-A' ? 'LA2' : 'EUW' } } as LcuFetchResult<never>;
            }
            if (url === '/lol-end-of-game/v1/eog-stats-block') {
              return { ok: true, status: 200, data: makeEog(9001, currentPuuid) } as LcuFetchResult<never>;
            }
            return { ok: false, status: 404 } as LcuFetchResult<never>;
          },
        },
      );

      // Entra en partida en curso
      fakeNow += 10_000;
      await sleep(60);
      assert.equal(statuses.at(-1), 'IN_CLIENT');
      assert.equal(profiles.length, 1);
      assert.equal(profiles[0].puuid, 'puuid-A');
      assert.ok(games.length >= 1 && games.at(-1) !== null, 'detecta partida en curso');

      // Cliente se cierra abruptamente
      currentCreds = null;
      await sleep(60);
      assert.equal(statuses.at(-1), 'CLIENT_CLOSED');
      assert.equal(games.at(-1), null, 'limpia partida en curso al desconectarse');

      // Cliente vuelve a abrirse con otra cuenta y otra región
      currentPuuid = 'puuid-B';
      currentCreds = C2;
      phase = 'LIVE';
      fakeNow += 10_000;
      await sleep(80);
      assert.equal(statuses.at(-1), 'IN_CLIENT');
      assert.equal(profiles.at(-1)?.puuid, 'puuid-B', 'recarga el perfil de la cuenta nueva');
      assert.equal(games.at(-1)?.myPuuid, 'puuid-B', 'usa el puuid nuevo en gameCache');
      assert.equal(games.at(-1)?.region, 'EUW', 'resetea y recarga la región en gameCache');

      // Pasa a post-partida (y al cerrar el cliente limpia postGame)
      phase = 'EOG';
      fakeNow += 4_000;
      await sleep(80);
      assert.ok(postGames.some((pg) => pg !== null), 'emite postGame');
      currentCreds = null;
      await sleep(60);
      assert.equal(postGames.at(-1), null, 'limpia postGame al cerrar el cliente');
      assert.equal(sessions.length, 0);

      w.stop();
    } finally {
      Date.now = origNow;
    }
  });

  // 2. Cambio de cuenta sin reiniciar el cliente (mismo puerto/token, distinto puuid)
  await test('Cambio de cuenta sin reiniciar el cliente: detecta nuevo puuid y refresca perfil', async () => {
    const origNow = Date.now;
    let fakeNow = origNow();
    Date.now = () => fakeNow;
    try {
      let currentPuuid = 'puuid-A';
      const profiles: LcuProfileRaw[] = [];
      const games: Array<LiveGame | null> = [];
      let live = true;

      const w = watchChampSelect(
        () => {},
        () => {},
        10,
        (p) => profiles.push(p),
        (g) => games.push(g),
        undefined,
        {
          discover: async () => C1,
          get: async (_c, url) => {
            if (url === '/lol-champ-select/v1/session') return { ok: false, status: 404 } as LcuFetchResult<never>;
            if (url === '/lol-champion-mastery/v1/local-player/champion-mastery') {
              return { ok: true, status: 200, data: makeProfile(currentPuuid, currentPuuid === 'puuid-A' ? 86 : 222).mastery } as LcuFetchResult<never>;
            }
            if (url.startsWith('/lol-match-history/v1/products/lol/current-summoner/matches')) {
              return { ok: true, status: 200, data: { games: { games: [] } } } as LcuFetchResult<never>;
            }
            if (url === '/lol-summoner/v1/current-summoner') {
              return { ok: true, status: 200, data: { puuid: currentPuuid } } as LcuFetchResult<never>;
            }
            if (url === '/lol-gameflow/v1/gameflow-phase') {
              return { ok: true, status: 200, data: live ? 'InProgress' : 'None' } as LcuFetchResult<never>;
            }
            if (url === '/lol-gameflow/v1/session') {
              return { ok: true, status: 200, data: makeLiveGameflow(currentPuuid, 222) } as LcuFetchResult<never>;
            }
            if (url === '/riotclient/region-locale') {
              return { ok: true, status: 200, data: { region: 'NA1' } } as LcuFetchResult<never>;
            }
            return { ok: false, status: 404 } as LcuFetchResult<never>;
          },
        },
      );

      fakeNow += 10_000;
      await sleep(60);
      assert.equal(profiles.at(-1)?.puuid, 'puuid-A');
      assert.equal(games.at(-1)?.myPuuid, 'puuid-A');

      // Cambia de cuenta en el cliente sin cerrarlo
      currentPuuid = 'puuid-C';
      live = false;
      fakeNow += 6_000;
      await sleep(80);
      assert.ok(games.includes(null), 'limpia partida previa al cambiar de cuenta');
      assert.equal(profiles.at(-1)?.puuid, 'puuid-C', 'descarga perfil de la nueva cuenta');

      w.stop();
    } finally {
      Date.now = origNow;
    }
  });

  // 3. Champ select cancelado a mitad de draft / dodge y entrada a draft nuevo
  await test('Cancelación / dodge a mitad de champ select y nuevo draft posterior', async () => {
    const phases: Array<LcuFetchResult<LcuSession>> = [
      { ok: true, status: 200, data: SESSION_A },
      { ok: true, status: 200, data: SESSION_A },
      { ok: false, status: 404 }, // dodge / cancelación
      { ok: false, status: 404 },
      { ok: true, status: 200, data: SESSION_B }, // nuevo draft
    ];
    let idx = 0;
    const statuses: LcuStatus[] = [];
    const sessions: Array<LcuSession | null> = [];
    const w = watchChampSelect(
      (s) => statuses.push(s),
      (s) => sessions.push(s),
      10,
      undefined,
      undefined,
      undefined,
      {
        discover: async () => C1,
        get: async () => phases[Math.min(idx++, phases.length - 1)] as LcuFetchResult<never>,
      },
    );
    await sleep(120);
    w.stop();
    assert.deepEqual(statuses, ['CHAMP_SELECT', 'IN_CLIENT', 'CHAMP_SELECT']);
    assert.deepEqual(sessions, [SESSION_A, null, SESSION_B]);
  });

  // 4. Reinicio del cliente durante un draft activo + respuesta lenta de perfil viejo descartada
  await test('Reinicio durante draft activo: limpia sesión y descarta perfil atrasado de la sesión vieja', async () => {
    let creds: LcuCredentials | null = C1;
    let draft: LcuFetchResult<LcuSession> = { ok: true, status: 200, data: SESSION_A };
    let releaseOldProfile!: () => void;
    const oldProfileGate = new Promise<void>((resolve) => { releaseOldProfile = resolve; });
    const statuses: LcuStatus[] = [];
    const sessions: Array<LcuSession | null> = [];
    const profiles: LcuProfileRaw[] = [];

    const w = watchChampSelect(
      (s) => statuses.push(s),
      (s) => sessions.push(s),
      10,
      (p) => profiles.push(p),
      undefined,
      undefined,
      {
        discover: async () => creds,
        get: async (c, url) => {
          if (!creds || c.port !== creds.port) return { ok: false, status: 0 };
          if (url === '/lol-champ-select/v1/session') return draft as LcuFetchResult<never>;
          if (url === '/lol-champion-mastery/v1/local-player/champion-mastery') {
            if (c.port === C1.port) await oldProfileGate;
            return { ok: true, status: 200, data: makeProfile(c.port === C1.port ? 'puuid-OLD' : 'puuid-NEW', 86).mastery } as LcuFetchResult<never>;
          }
          if (url.startsWith('/lol-match-history/v1/products/lol/current-summoner/matches')) {
            return { ok: true, status: 200, data: { games: { games: [] } } } as LcuFetchResult<never>;
          }
          if (url === '/lol-summoner/v1/current-summoner') {
            return { ok: true, status: 200, data: { puuid: c.port === C1.port ? 'puuid-OLD' : 'puuid-NEW' } } as LcuFetchResult<never>;
          }
          return { ok: false, status: 404 } as LcuFetchResult<never>;
        },
      },
    );

    await sleep(40);
    assert.equal(statuses.at(-1), 'CHAMP_SELECT');
    assert.equal(sessions.at(-1)?.localPlayerCellId, 0);

    // Se reinicia el cliente en mitad del draft (token vencido / puerto nuevo)
    creds = C2;
    draft = { ok: true, status: 200, data: SESSION_B };
    await sleep(80);
    assert.ok(statuses.includes('CLIENT_CLOSED'), 'pasa por CLIENT_CLOSED al perder C1');
    assert.equal(statuses.at(-1), 'CHAMP_SELECT', 'reconecta al nuevo draft');
    assert.ok(sessions.includes(null), 'limpia la sesión vieja antes de mostrar la nueva');
    assert.equal(sessions.at(-1)?.localPlayerCellId, 1);
    assert.deepEqual(profiles.map((p) => p.puuid), ['puuid-NEW']);

    // Ahora llega tarde la respuesta de perfil de C1: debe descartarse
    releaseOldProfile();
    await sleep(50);
    assert.deepEqual(profiles.map((p) => p.puuid), ['puuid-NEW'], 'no sobrescribe la cuenta nueva con la respuesta vieja');

    w.stop();
  });

  console.log(`\ntest_desktop_lifecycle: ${passed}/${passed} checks passed.`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
