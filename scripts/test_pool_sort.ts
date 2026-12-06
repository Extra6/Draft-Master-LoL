import assert from 'node:assert/strict';
import { filterPool, sortPool, EMPTY_POOL_FILTERS, shrunkWinRate } from '../src/teamPrep/poolSort';
import type { ChampionPoolEntry } from '../src/teamPrep/types';

const mk = (id: string, o: Partial<{ g: number; w: number; kda: string; last: string; mp: number; ml: number; tier: any; roles: any[] }> = {}): ChampionPoolEntry => ({
  id, championId: id, primaryRole: 'TOP', plausibleRoles: o.roles ?? ['TOP'], tier: o.tier ?? 'SITUATIONAL', isFlex: false, updatedAt: '',
  riotStats: o.g === undefined ? null : { source: 'RIOT_API', syncedAt: '', games: o.g, wins: o.w ?? 0, losses: o.g - (o.w ?? 0), kda: o.kda ?? null, lastPlayedAt: o.last ?? null, masteryPoints: o.mp ?? null, masteryLevel: o.ml ?? null, byRole: {} },
});
const list = [
  mk('Fiora', { g: 133, w: 78, kda: '2.08', last: '2026-12-04T00:00:00Z', mp: 852_000, ml: 10, tier: 'COMFORT' }),
  mk('Akali', { g: 18, w: 6, kda: '2.26', last: '2026-11-20T00:00:00Z', mp: 111_000, ml: 7 }),
  mk('Naafiri', { g: 14, w: 11, kda: '4.28', last: '2026-12-01T00:00:00Z', mp: 37_000, ml: 5 }),
  mk('Teemo', { g: 1, w: 1, kda: '9.00', last: '2026-12-05T00:00:00Z', mp: 2_000, ml: 3 }),
  mk('Ornn'), // sin datos
];
const nameOf = (id: string) => id;
const ids = (xs: ChampionPoolEntry[]) => xs.map((e) => e.championId).join(',');

assert.equal(ids(sortPool(list, 'MOST_PLAYED', true, nameOf)), 'Fiora,Akali,Naafiri,Teemo,Ornn');
assert.equal(ids(sortPool(list, 'LEAST_PLAYED', true, nameOf)), 'Ornn,Teemo,Naafiri,Akali,Fiora');
assert.equal(ids(sortPool(list, 'RECENT', true, nameOf)), 'Teemo,Fiora,Naafiri,Akali,Ornn');
assert.equal(ids(sortPool(list, 'RECENT', false, nameOf)), 'Akali,Naafiri,Fiora,Teemo,Ornn', 'sin dato siempre al final, también invertido');
// winrate encogido: Teemo 1-0 NO es el mejor; Naafiri 11-3 sí
assert.equal(sortPool(list, 'WINRATE', true, nameOf)[0].championId, 'Naafiri');
assert.ok(shrunkWinRate(list[3]) < shrunkWinRate(list[2]));
assert.equal(sortPool(list, 'KDA', true, nameOf)[0].championId, 'Teemo');
assert.equal(ids(sortPool(list, 'MASTERY', true, nameOf)), 'Fiora,Akali,Naafiri,Teemo,Ornn');
assert.equal(ids(sortPool(list, 'TIER', true, nameOf)).split(',')[0], 'Fiora');
assert.equal(ids(sortPool(list, 'ALPHA', true, nameOf)), 'Akali,Fiora,Naafiri,Ornn,Teemo');
assert.equal(ids(sortPool(list, 'ALPHA', false, nameOf)), 'Teemo,Ornn,Naafiri,Fiora,Akali');

assert.equal(filterPool(list, { ...EMPTY_POOL_FILTERS, minGames: 5 }, nameOf).length, 3);
assert.equal(filterPool(list, { ...EMPTY_POOL_FILTERS, mastery4: true }, nameOf).length, 3, 'solo maestría 4+');
assert.equal(filterPool(list, { ...EMPTY_POOL_FILTERS, tier: 'COMFORT' }, nameOf).length, 1);
assert.equal(filterPool(list, { ...EMPTY_POOL_FILTERS, role: 'MID' }, nameOf).length, 0);
assert.equal(filterPool(list, { ...EMPTY_POOL_FILTERS, query: 'AK' }, nameOf).length, 1);
console.log('pool sort OK');
