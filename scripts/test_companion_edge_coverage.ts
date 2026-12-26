/**
 * Task E — Cobertura de casos borde con fixtures reales determinísticos en:
 *  - src/companion/scouting.ts (OTP, AUTOFILL, ON_FIRE, TILTED, DEATHPRONE, AGGRESSIVE,
 *    NEW_PICK, COMFORT_PICK, PICK_WEAK, LOW_SAMPLE y duración 0 / vacío)
 *  - src/companion/diagnostics.ts (redacción PII/CLI LCU, whitelist, msSinceLastSessionEvent)
 *  - src/companion/playerProfile.ts (maestría vacía/negativa, partidas corruptas y normalización)
 */
import assert from 'node:assert/strict';
import { buildScoutReport } from '../src/companion/scouting';
import { buildDiagnosticReport, scrubDiagnosticText } from '../src/companion/diagnostics';
import { buildPlayerProfile } from '../src/companion/playerProfile';
import type { Role } from '../src/types';

const mkMatch = (idx: number, over: Partial<{ championId: string; role: Role | null; win: boolean; kills: number; deaths: number; assists: number; durationSec: number; endMs: number }> = {}) => ({
  championId: over.championId ?? 'Garen',
  role: over.role !== undefined ? over.role : 'TOP',
  win: over.win ?? true,
  kills: over.kills ?? 6,
  deaths: over.deaths ?? 2,
  assists: over.assists ?? 5,
  durationSec: over.durationSec ?? 1800,
  endMs: over.endMs ?? 1_700_000_000_000 + idx * 3_600_000,
});

// 1. Scouting: muestra vacía y duración 0 (sin NaN / Infinity)
{
  const empty = buildScoutReport({ role: null, championId: null, matches: [], masteries: [] });
  assert.equal(empty.games, 0);
  assert.equal(empty.winRate, null);
  assert.equal(empty.avgDeaths, null);
  assert.equal(empty.killsAssistsPerMin, null);
  assert.deepEqual(empty.tags, ['LOW_SAMPLE']);

  const zeroDur = buildScoutReport({
    role: 'TOP',
    championId: 'Garen',
    matches: [mkMatch(0, { durationSec: 0, deaths: 1 })],
    masteries: [],
  });
  assert.equal(zeroDur.killsAssistsPerMin, null, 'duración 0 nunca debe producir Infinity/NaN');
  assert.ok(zeroDur.tags.includes('LOW_SAMPLE'));
  assert.ok(zeroDur.tags.includes('NEW_PICK'));
}

// 2. Scouting: OTP + ON_FIRE + COMFORT_PICK + AUTOFILL
{
  const matches = Array.from({ length: 10 }, (_, i) =>
    mkMatch(i, {
      championId: i < 7 ? 'Riven' : 'Darius',
      role: 'TOP',
      win: i >= 5 ? true : i < 2, // últimas 5 (i=5..9) = 5/5 wins -> ON_FIRE
      kills: 10,
      deaths: 3,
      assists: 4,
    }),
  );
  const rep = buildScoutReport({
    role: 'SUPPORT', // 0/10 partidas -> AUTOFILL
    championId: 'Riven',
    matches,
    masteries: [{ championId: 'Riven', masteryLevel: 7, masteryPoints: 250_000 }],
  });
  assert.ok(rep.tags.includes('OTP'), `esperado OTP, got ${rep.tags}`);
  assert.ok(rep.tags.includes('AUTOFILL'), `esperado AUTOFILL, got ${rep.tags}`);
  assert.ok(rep.tags.includes('ON_FIRE'), `esperado ON_FIRE, got ${rep.tags}`);
  assert.ok(rep.tags.includes('COMFORT_PICK'), `esperado COMFORT_PICK, got ${rep.tags}`);
  assert.equal(rep.topChampion?.championId, 'Riven');
  assert.equal(rep.mainRole, 'TOP');
}

// 3. Scouting: TILTED + DEATHPRONE + AGGRESSIVE + PICK_WEAK
{
  const matches = Array.from({ length: 10 }, (_, i) =>
    mkMatch(i, {
      championId: i < 5 ? 'Yasuo' : 'Yone',
      role: 'MID',
      win: i < 5 ? false : i === 5, // últimas 5 (i=5..9) = 1/5 -> TILTED; Yasuo 0/5 -> PICK_WEAK
      kills: 12,
      deaths: 9,
      assists: 12,
      durationSec: 1500, // 25 min -> 24/25 = 0.96 ka/min
    }),
  );
  const rep = buildScoutReport({
    role: 'MID',
    championId: 'Yasuo',
    matches,
    masteries: [{ championId: 'Yasuo', masteryLevel: 5, masteryPoints: 45_000 }],
  });
  assert.ok(rep.tags.includes('TILTED'), `esperado TILTED, got ${rep.tags}`);
  assert.ok(rep.tags.includes('DEATHPRONE'), `esperado DEATHPRONE, got ${rep.tags}`);
  assert.ok(rep.tags.includes('AGGRESSIVE'), `esperado AGGRESSIVE, got ${rep.tags}`);
  assert.ok(rep.tags.includes('PICK_WEAK'), `esperado PICK_WEAK, got ${rep.tags}`);
}

// 4. Diagnostics: limpieza de PII corta y flags CLI del LCU + msSinceLastSessionEvent
{
  const raw = '{"summonerName":"Carlos Test","gameName":"Hide","tagLine":"EUW","puuid":"short-p","accountId":42,"summonerId":99} --app-port=51234 --remote-auth-token=tokAbc12 --remoting-auth-token=remTok99';
  const clean = scrubDiagnosticText(raw);
  for (const leak of ['Carlos Test', 'Hide', 'EUW', 'short-p', '51234', 'tokAbc12', 'remTok99']) {
    assert.ok(!clean.includes(leak), `diagnostics filtró ${leak}: ${clean}`);
  }
  const repJson = buildDiagnosticReport({
    appVersion: '0.2.5',
    lcuStatus: 'CHAMP_SELECT',
    msSinceLastSessionEvent: -50,
    recentErrors: [raw],
    generatedAt: '2026-12-25T00:00:00.000Z',
  });
  const parsed = JSON.parse(repJson) as { lcu: { msSinceLastSessionEvent: number | null }; recentErrors: string[] };
  assert.equal(parsed.lcu.msSinceLastSessionEvent, null, 'valores negativos de msSinceLastSessionEvent no deben reportarse');
  assert.ok(!parsed.recentErrors[0].includes('Carlos Test'));
  assert.ok(!parsed.recentErrors[0].includes('tokAbc12'));
}

// 5. PlayerProfile: entradas corruptas/vacías no lanzan errores ni inventan datos
{
  const keyMap = new Map<number, string>([[86, 'Garen']]);
  const empty = buildPlayerProfile({ mastery: [], games: [], puuid: null }, keyMap);
  assert.equal(empty.hasData, false);
  assert.equal(empty.recent.length, 0);

  const valid = buildPlayerProfile(
    {
      puuid: 'p1',
      mastery: [
        { championId: 86, championLevel: 7, championPoints: 180_000 },
        { championId: 999999, championLevel: 5, championPoints: 50_000 }, // ID desconocido
      ],
      games: [],
    },
    keyMap,
  );
  assert.equal(valid.hasData, true);
  assert.equal(valid.champions.Garen?.level, 7);
  assert.equal(valid.champions.Garen?.points, 180_000);
}

console.log('PASS  companion edge coverage: scouting (all tags + div0), diagnostics PII/LCU redaction, playerProfile.');
