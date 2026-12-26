import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { subscribeWithSnapshot, type PreloadIpcLike } from '../desktop/src/preloadLogic';
import { createStaticHandler } from '../desktop/src/securityCore';
import { nextUpdateState } from '../desktop/src/updateLogic';
import { historySignature, orderAlliesByRole, ROLE_ORDER, roleLabel } from '../src/companion/overlayHelpers';
import { buildPlayerProfile, comfortFrom, personalizeRecommendations } from '../src/companion/playerProfile';
import { companionDraftCacheKey, mapLcuSession, type CompanionState, type LcuSession } from '../src/companion/lcuMapper';
import type { BuilderRecommendation, Role } from '../src/types';

function makeMockIpc(invokeImpl: () => Promise<unknown>) {
  const listeners = new Map<string, Array<(_e: unknown, ...args: unknown[]) => void>>();
  const ipc: PreloadIpcLike = {
    on(ch, fn) {
      const list = listeners.get(ch) ?? [];
      list.push(fn);
      listeners.set(ch, list);
    },
    removeListener(ch, fn) {
      const list = listeners.get(ch) ?? [];
      listeners.set(ch, list.filter((x) => x !== fn));
    },
    invoke() {
      return invokeImpl();
    },
  };
  return {
    ipc,
    emit(ch: string, ...args: unknown[]) {
      for (const fn of [...(listeners.get(ch) ?? [])]) fn({}, ...args);
    },
    listenerCount(ch: string) {
      return (listeners.get(ch) ?? []).length;
    },
  };
}

async function testPreloadSubscribeWithSnapshot() {
  // 1) Stale snapshot resolving AFTER a live event must NOT overwrite live state
  let resolveSnap!: (v: unknown) => void;
  const mock1 = makeMockIpc(() => new Promise((res) => { resolveSnap = res; }));
  const seen1: string[] = [];
  const off1 = subscribeWithSnapshot<{ status: string }>(
    mock1.ipc,
    'companion:status',
    'companion:get',
    ([s]) => seen1.push(`live:${String(s)}`),
    (r) => seen1.push(`snap:${r.status}`),
  );
  mock1.emit('companion:status', 'CHAMP_SELECT');
  resolveSnap({ status: 'CLIENT_CLOSED' });
  await Promise.resolve();
  await Promise.resolve();
  assert.deepEqual(seen1, ['live:CHAMP_SELECT'], 'stale snapshot must not overwrite newer live event');
  off1();
  assert.equal(mock1.listenerCount('companion:status'), 0, 'unsubscribe must remove listener');

  // 2) Snapshot resolving AFTER unsubscribe must NOT call onSnapshot
  let resolveSnap2!: (v: unknown) => void;
  const mock2 = makeMockIpc(() => new Promise((res) => { resolveSnap2 = res; }));
  const seen2: string[] = [];
  const off2 = subscribeWithSnapshot<{ status: string }>(
    mock2.ipc,
    'companion:status',
    'companion:get',
    ([s]) => seen2.push(`live:${String(s)}`),
    (r) => seen2.push(`snap:${r.status}`),
  );
  off2();
  resolveSnap2({ status: 'IN_CLIENT' });
  await Promise.resolve();
  await Promise.resolve();
  assert.deepEqual(seen2, [], 'callback must not fire after unsubscribe');

  // 3) Rejected snapshot promise must be handled cleanly (no unhandled rejection)
  const mock3 = makeMockIpc(() => Promise.reject(new Error('ipc disposed')));
  const seen3: string[] = [];
  const off3 = subscribeWithSnapshot<{ status: string }>(
    mock3.ipc,
    'companion:status',
    'companion:get',
    ([s]) => seen3.push(`live:${String(s)}`),
    (r) => seen3.push(`snap:${r.status}`),
  );
  await Promise.resolve();
  await Promise.resolve();
  mock3.emit('companion:status', 'IN_CLIENT');
  assert.deepEqual(seen3, ['live:IN_CLIENT']);
  off3();
}

async function testSecurityCoreHeadAndErrors() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'dm-sec-test-'));
  try {
    fs.writeFileSync(path.join(dir, 'index.html'), '<html>ok</html>');
    fs.writeFileSync(path.join(dir, 'hello.txt'), 'hello world');
    fs.mkdirSync(path.join(dir, 'subdir'));
    let port = 0;
    const server = http.createServer(
      createStaticHandler(dir, () => port, { '.html': 'text/html', '.txt': 'text/plain' }),
    );
    await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', () => resolve()));
    port = (server.address() as { port: number }).port;
    try {
      const req = (method: 'GET' | 'HEAD', urlPath: string) => new Promise<{ status: number; body: string; contentType: string | undefined }>((resolve, reject) => {
        const r = http.request({ host: '127.0.0.1', port, path: urlPath, method }, (res) => {
          let body = '';
          res.setEncoding('utf8');
          res.on('data', (chunk) => { body += chunk; });
          res.on('end', () => resolve({ status: res.statusCode ?? 0, body, contentType: res.headers['content-type'] }));
        });
        r.on('error', reject);
        r.end();
      });

      const head = await req('HEAD', '/hello.txt');
      assert.equal(head.status, 200);
      assert.equal(head.contentType, 'text/plain');
      assert.equal(head.body, '', 'HEAD response must not include body');

      const get = await req('GET', '/hello.txt');
      assert.equal(get.status, 200);
      assert.equal(get.body, 'hello world');

      const sub = await req('GET', '/subdir');
      assert.equal(sub.status, 200);
      assert.equal(sub.body, '<html>ok</html>');

      const api404 = await req('GET', '/api/missing');
      assert.equal(api404.status, 404);
    } finally {
      server.close();
    }
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
}

function testUpdateBusySet() {
  const ready = { kind: 'ready' as const, version: '2.0.0', retryAttempt: 0, deferred: false };
  const deferred = nextUpdateState(ready, { type: 'busy-set' });
  assert.equal(deferred.kind, 'ready');
  assert.equal(deferred.deferred, true, 'busy-set must defer a ready update');

  const cleared = nextUpdateState(deferred, { type: 'busy-cleared' });
  assert.equal(cleared.kind, 'ready');
  assert.equal(cleared.deferred, false, 'busy-cleared must clear deferred flag');

  const idle = { kind: 'idle' as const };
  assert.deepEqual(nextUpdateState(idle, { type: 'busy-set' }), idle);
  const unsup = { kind: 'unsupported' as const };
  assert.deepEqual(nextUpdateState(unsup, { type: 'busy-set' }), unsup);
}

function testOrderAlliesAndRoleLabel() {
  let nextCellId = 0;
  const make = (champ: string, role: Role | null): CompanionState['allies'][number] => ({
    cellId: nextCellId++,
    championId: champ,
    intentChampionId: null,
    role,
    isMe: champ === 'Ahri',
  });

  // Duplicate role mid-trade: must NOT duplicate Ahri or drop Zed
  const dupTrade = [
    make('Darius', 'TOP'),
    make('Ahri', 'MID'),
    make('Zed', 'MID'),
    make('Jinx', 'ADC'),
    make('Lulu', 'SUPPORT'),
  ];
  const orderedDup = orderAlliesByRole(dupTrade);
  const idsDup = orderedDup.map((a) => a?.championId).filter(Boolean);
  assert.equal(idsDup.length, 5, 'must preserve all 5 allies during duplicate role trade');
  assert.equal(new Set(idsDup).size, 5, 'must never display the same ally twice');
  assert.equal(orderedDup[0]?.championId, 'Darius');
  assert.equal(orderedDup[2]?.championId, 'Ahri');
  assert.equal(orderedDup[3]?.championId, 'Jinx');
  assert.equal(orderedDup[4]?.championId, 'Lulu');
  assert.equal(orderedDup[1]?.championId, 'Zed');

  // Shuffled roles
  const shuffled = [
    make('Lulu', 'SUPPORT'),
    make('Jinx', 'ADC'),
    make('Ahri', 'MID'),
    make('LeeSin', 'JUNGLE'),
    make('Darius', 'TOP'),
  ];
  const orderedShuf = orderAlliesByRole(shuffled);
  assert.deepEqual(orderedShuf.map((a) => a?.role), ROLE_ORDER);

  // ARAM / null roles
  const aram = [make('Ahri', null), make('Lux', null), make('Jinx', null)];
  const orderedAram = orderAlliesByRole(aram);
  assert.deepEqual(orderedAram.map((a) => a?.championId ?? null), ['Ahri', 'Lux', 'Jinx', null, null]);

  // Role label respects translation
  assert.equal(roleLabel('JUNGLE', () => 'Jungle', 'upper'), 'JUNGLE');
  assert.equal(roleLabel('JUNGLE', () => 'Jungla', 'upper'), 'JUNGLA');
  assert.equal(roleLabel('JUNGLE', () => 'Jungle', 'title'), 'Jungle');
  assert.equal(roleLabel('ADC', () => 'Jungle', 'title'), 'ADC');
  assert.equal(roleLabel('TOP', () => 'Jungle', 'title'), 'Top');

  // History signature stability
  const sigA = historySignature([{ matchId: 'M1', ts: 1000 }]);
  const sigB = historySignature([{ matchId: 'M1', ts: 1000 }]);
  const sigC = historySignature([{ matchId: 'M2', ts: 2000 }, { matchId: 'M1', ts: 1000 }]);
  assert.equal(sigA, sigB);
  assert.notEqual(sigA, sigC);
}

function testPlayerProfileNaNGuards() {
  const c = comfortFrom(Number.NaN, Number.POSITIVE_INFINITY, Number.NaN, Number.NaN);
  assert.ok(Number.isFinite(c.score), 'comfortFrom score must be finite');
  assert.equal(c.score, 0);

  const profile = buildPlayerProfile({
    mastery: [{ championId: 103, championLevel: Number.NaN, championPoints: -500, lastPlayTime: Number.NaN }],
    games: [{
      gameDuration: Number.NaN,
      participants: [{ championId: 103, stats: { win: true, kills: 5, deaths: 2, assists: 7 } }],
    }],
  }, new Map([[103, 'Ahri']]));
  assert.ok(Number.isFinite(profile.recent[0].durationMin), 'durationMin must be finite');
  assert.equal(profile.recent[0].durationMin, 1);
  assert.equal(profile.champions.Ahri.level, 0);
  assert.equal(profile.champions.Ahri.points, 0);
  assert.equal(profile.champions.Ahri.daysSincePlayed, null);

  const recs: BuilderRecommendation[] = [
    { championId: 'Ahri', championName: 'Ahri', role: 'MID', overallScore: Number.NaN, reasoning: '' } as BuilderRecommendation,
  ];
  const personalized = personalizeRecommendations(recs, profile, 1);
  assert.ok(Number.isFinite(personalized[0].baseScore), 'baseScore must be finite');
  assert.ok(Number.isFinite(personalized[0].overallScore ?? 0), 'overallScore must be finite');
}

function testDraftStatesAndPollingCacheEfficiency() {
  const keyMap = new Map<number, string>([
    [103, 'Ahri'], [238, 'Zed'], [222, 'Jinx'], [117, 'Lulu'], [122, 'Darius'], [64, 'LeeSin'],
    [157, 'Yasuo'], [84, 'Akali'], [51, 'Caitlyn'], [412, 'Thresh'], [86, 'Garen'], [254, 'Vi'],
  ]);

  const baseSession = (timeLeftMs: number, enemyPicked: number[], phase = 'BAN_PICK', assigned = 'middle'): LcuSession => ({
    localPlayerCellId: 2,
    timer: { phase, adjustedTimeLeftInPhase: timeLeftMs },
    myTeam: [
      { cellId: 0, assignedPosition: 'top', championId: 122 },
      { cellId: 1, assignedPosition: 'jungle', championId: 64 },
      { cellId: 2, assignedPosition: assigned, championId: 103 },
      { cellId: 3, assignedPosition: 'bottom', championId: 222 },
      { cellId: 4, assignedPosition: 'utility', championId: 117 },
    ],
    theirTeam: enemyPicked.map((cid, i) => ({ cellId: 5 + i, championId: cid })),
    actions: [[{ actorCellId: 2, type: 'pick', isInProgress: phase === 'BAN_PICK', completed: phase === 'FINALIZATION', championId: 103 }]],
  });

  // 12 draft changes x 4 timer polls each = 48 snapshots -> only 12 unique cache keys
  const uniqueKeys = new Set<string>();
  let totalPolls = 0;
  const steps: Array<[number[], string, string]> = [
    [[], 'BAN_PICK', 'middle'],
    [[157], 'BAN_PICK', 'middle'],
    [[157, 84], 'BAN_PICK', 'middle'],
    [[157, 84, 51], 'BAN_PICK', 'middle'],
    [[157, 84, 51, 412], 'BAN_PICK', 'middle'],
    [[157, 84, 51, 412, 86], 'BAN_PICK', 'middle'],
    [[157, 84, 51, 412, 86], 'FINALIZATION', 'middle'],
    [[], 'BAN_PICK', ''],            // ARAM / no-role mode
    [[157], 'BAN_PICK', ''],         // Arena / no-role mode
    [[157, 84], 'PLANNING', 'top'],  // mid-draft reconnect
    [[157, 84, 254], 'BAN_PICK', 'jungle'],
    [[157, 84, 254, 51], 'FINALIZATION', 'bottom'],
  ];
  for (const [enemies, phase, pos] of steps) {
    let prevKey = '';
    for (let poll = 0; poll < 4; poll++) {
      totalPolls++;
      const st = mapLcuSession(baseSession(30_000 - poll * 800, enemies, phase, pos), keyMap);
      const dk = companionDraftCacheKey(st);
      uniqueKeys.add(dk);
      if (poll > 0) assert.equal(dk, prevKey, 'timer ticks alone must not invalidate draftKey');
      prevKey = dk;
    }
  }
  assert.equal(totalPolls, 48);
  assert.equal(uniqueKeys.size, 12, 'expected 75% polling recompute elimination (48 polls -> 12 keys)');

  // Partial / empty champ select session must not throw
  const emptyMapped = mapLcuSession({ myTeam: [], theirTeam: [], actions: [] }, keyMap);
  assert.equal(emptyMapped.allies.length, 0);
  assert.equal(emptyMapped.enemyPickCount, 0);
}

function testSourceRegressionGuards() {
  const root = path.resolve(import.meta.dirname, '..');
  const read = (rel: string) => fs.readFileSync(path.join(root, rel), 'utf8');

  const mainTs = read('desktop/src/main.ts');
  assert.ok(mainTs.includes('stopWatcher'), 'main.ts must store watchChampSelect stop handle');
  assert.ok(mainTs.includes('refreshInterval'), 'main.ts must track refresh interval');
  assert.ok(mainTs.includes('liveTimer'), 'main.ts must track live polling timer');
  assert.ok(mainTs.includes('closeStaticServer'), 'main.ts must close static server on quit');
  assert.ok(mainTs.includes('updater?.dispose()'), 'main.ts must dispose updater on quit');
  assert.ok(mainTs.includes('updater?.onBusyChanged(true)'), 'main.ts must mark updater busy when entering draft');

  const updaterTs = read('desktop/src/updater.ts');
  assert.ok(updaterTs.includes('sawErrorInCheck'), 'updater.ts must prevent double-error bump on check failure');
  assert.ok(updaterTs.includes('dispose'), 'updater.ts must expose dispose()');

  const preloadTs = read('desktop/src/preload.ts');
  assert.ok(preloadTs.includes("'DEGRADED_LCU'"), 'preload.ts Status type must include DEGRADED_LCU');
  assert.ok(preloadTs.includes('subscribeWithSnapshot'), 'preload.ts must use subscribeWithSnapshot');

  for (const rel of ['src/companion/OverlayBuild.tsx', 'src/companion/OverlayVs.tsx', 'src/companion/OverlayOrders.tsx', 'src/companion/OverlayDashboard.tsx']) {
    const src = read(rel);
    const calls = src.match(/loadLadder\w+\(\)\.then\([^;]*;/g) ?? [];
    assert.ok(calls.length > 0, `${rel} expected loadLadder* call`);
    for (const call of calls) {
      assert.ok(call.includes('.catch('), `${rel} must catch loadLadder* rejections: ${call}`);
    }
  }

  for (const rel of ['src/companion/OverlayApp.tsx', 'src/companion/OverlayDashboard.tsx', 'src/companion/PostGamePanel.tsx']) {
    const src = read(rel);
    assert.ok(!src.includes('ROLE_ES'), `${rel} must not use hardcoded ROLE_ES`);
    assert.ok(!src.includes('JUNGLA') && !src.includes('Jungla'), `${rel} must not hardcode Spanish JUNGLA/Jungla`);
  }
}

await testPreloadSubscribeWithSnapshot();
await testSecurityCoreHeadAndErrors();
testUpdateBusySet();
testOrderAlliesAndRoleLabel();
testPlayerProfileNaNGuards();
testDraftStatesAndPollingCacheEfficiency();
testSourceRegressionGuards();
console.log('OK desktop round 2 fixes (preload races, HEAD/TOCTOU, updater busy-set/dispose, duplicate-free ally ordering, i18n roles, NaN guards, polling cache 48->12)');
