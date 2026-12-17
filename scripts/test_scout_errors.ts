import assert from 'node:assert/strict';
import { toPlatformRegion, classifyScoutError } from '../src/companion/ScoutingPanel';

assert.equal(toPlatformRegion('euw'), 'EUW1');
assert.equal(toPlatformRegion('LAS'), 'LA2');
assert.equal(toPlatformRegion('LA2'), 'LA2');
assert.equal(toPlatformRegion('NA'), 'NA1');
assert.equal(toPlatformRegion(null), '');
assert.equal(classifyScoutError({ code: 'RIOT_API_NOT_CONFIGURED', status: 503 }), 'config');
assert.equal(classifyScoutError({ code: 'RIOT_AUTH_ERROR', status: 403 }), 'auth');
assert.equal(classifyScoutError({ status: 429 }), 'rate');
assert.equal(classifyScoutError({ code: 'RIOT_INVALID_PUUID', status: 400 }), 'player');
assert.equal(classifyScoutError(new Error('fetch failed')), 'network');
console.log('PASS  scouting: regiones del cliente y clasificación de errores');
