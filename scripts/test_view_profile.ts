import assert from 'node:assert/strict';
import { regionFromMatchId, requestViewProfile, VIEW_PROFILE_EVENT, type ViewProfileRequest } from '../src/profile/profileStore';

assert.equal(regionFromMatchId('LA2_123456'), 'LA2');
assert.equal(regionFromMatchId('EUW1_9'), 'EUW1');
assert.equal(regionFromMatchId('KR_77'), 'KR');
assert.equal(regionFromMatchId(''), 'LA2', 'sin id: región por defecto');

// requestViewProfile emite un CustomEvent en window con el detalle exacto
const got: ViewProfileRequest[] = [];
const listeners = new Set<(e: Event) => void>();
class CE<T> { type: string; detail: T; constructor(t: string, i: { detail: T }) { this.type = t; this.detail = i.detail; } }
(globalThis as any).CustomEvent = CE;
(globalThis as any).window = { dispatchEvent: (e: any) => { listeners.forEach((l) => l(e)); return true; }, addEventListener: (_: string, l: any) => listeners.add(l) };
(globalThis as any).window.addEventListener(VIEW_PROFILE_EVENT, (e: any) => got.push(e.detail));
requestViewProfile({ gameName: 'Zeet66', tagLine: 'LAS', region: 'LA2', puuid: 'abc' });
assert.equal(got.length, 1);
assert.deepEqual(got[0], { gameName: 'Zeet66', tagLine: 'LAS', region: 'LA2', puuid: 'abc' });
console.log('PASS  ver perfil (región por id de partida y evento)');
