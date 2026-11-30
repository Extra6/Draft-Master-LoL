import assert from 'node:assert/strict';
import { encodeDraft, decodeDraft, draftSummaryText } from '../src/utils/draftShare';
import type { DraftState } from '../src/types';

const ROLES = ['TOP', 'JUNGLE', 'MID', 'ADC', 'SUPPORT'] as const;
const slots = (ids: (string | null)[]) => ROLES.map((role, i) => ({ championId: ids[i], role, isAssigned: Boolean(ids[i]) }));
const d: DraftState = { bluePicks: slots(['Ahri', 'Vi', null, 'Jinx', 'Lulu']), redPicks: slots(['Aatrox', null, 'Syndra', 'Ezreal', 'Nami']), blueBans: ['Zed'], redBans: ['Yone', 'Karma'], turnIndex: 12, playerSide: 'RED' };
const known = new Set(['ahri', 'vi', 'jinx', 'lulu', 'aatrox', 'syndra', 'ezreal', 'nami', 'zed', 'yone', 'karma']);

const back = decodeDraft(encodeDraft(d), known)!;
assert.ok(back, 'ida y vuelta');
assert.deepEqual(back.bluePicks.map((p) => p.championId), ['Ahri', 'Vi', null, 'Jinx', 'Lulu']);
assert.deepEqual(back.redBans, ['Yone', 'Karma']);
assert.equal(back.turnIndex, 12); assert.equal(back.playerSide, 'RED');
// manipulados / inválidos
assert.equal(decodeDraft('no-es-base64!!', known), null);
const evil = Buffer.from(JSON.stringify({ v: 1, b: ['Hack', null, null, null, null], r: [null, null, null, null, null], bb: [], rb: [], t: 0, s: 'BLUE' })).toString('base64url');
assert.equal(decodeDraft(evil, known), null, 'campeón desconocido');
const dup = Buffer.from(JSON.stringify({ v: 1, b: ['Ahri', null, null, null, null], r: ['Ahri', null, null, null, null], bb: [], rb: [], t: 0, s: 'BLUE' })).toString('base64url');
assert.equal(decodeDraft(dup, known), null, 'repetidos');
const huge = Buffer.from(JSON.stringify({ v: 1, b: [null, null, null, null, null], r: [null, null, null, null, null], bb: [], rb: [], t: 9999, s: 'X' })).toString('base64url');
assert.ok(decodeDraft(huge, known)!.turnIndex <= 20, 'turno acotado');
assert.match(draftSummaryText(d, (x) => x), /Bans rojo: Yone, Karma/);
console.log('✓ draftShare: ida y vuelta, rechazo de datos manipulados/repetidos, turno acotado');
