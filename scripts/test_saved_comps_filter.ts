import assert from 'node:assert/strict';
import { normalizeTags, allTags, filterSavedComps } from '../src/utils/savedCompsFilter';
import type { SavedComposition } from '../src/types';

assert.deepEqual(normalizeTags('Scrim, Dive ,dive,, a,b,c,d'), ['scrim', 'dive', 'a', 'b', 'c']);
assert.deepEqual(normalizeTags(undefined), []);
const mk = (name: string, tags: string[], champ: string): SavedComposition => ({
  id: name, name, createdAt: 0, bluePicks: [{ championId: champ, role: 'TOP' }], redPicks: [], blueBans: [], redBans: [], tags,
} as unknown as SavedComposition);
const list = [mk('Engage Ápice', ['scrim'], 'Malphite'), mk('Poke', ['ranked', 'scrim'], 'Jayce')];
assert.deepEqual(allTags(list), ['ranked', 'scrim']);
assert.equal(filterSavedComps(list, 'apice', null).length, 1);
assert.equal(filterSavedComps(list, '', 'ranked').length, 1);
assert.equal(filterSavedComps(list, 'jayce scrim', null).length, 1);
assert.equal(filterSavedComps(list, 'zzz', null).length, 0);
console.log('saved comps filter OK');
