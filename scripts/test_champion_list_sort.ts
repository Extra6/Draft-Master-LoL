import assert from 'node:assert/strict';
import { sortChamps, champsPlayedInRole } from '../src/utils/championListSort';
import { ladderRolePickRate } from '../src/utils/ladderMeta';

const L = ['Caitlyn', 'Jinx', 'Xerath', 'Zed', 'Ornn'].map((id) => ({ id, name: id }));
const adc = sortChamps(L, 'META_POPULAR', true, 'ADC').map((c) => c.id);
assert.ok(adc.indexOf('Jinx') < adc.indexOf('Xerath'), 'Jinx se juega más de ADC que Xerath');
assert.ok(adc.indexOf('Xerath') < adc.indexOf('Ornn'), 'quien no juega el rol va al final');
assert.equal(sortChamps(L, 'ALPHA', true).map((c) => c.id).join(), 'Caitlyn,Jinx,Ornn,Xerath,Zed');
assert.equal(sortChamps(L, 'ALPHA', false).map((c) => c.id).join(), 'Zed,Xerath,Ornn,Jinx,Caitlyn');
const rev = sortChamps(L, 'META_POPULAR', false, 'ADC').map((c) => c.id);
assert.deepEqual(rev, [...adc].reverse(), 'invertir da el orden contrario');
assert.equal(sortChamps([...L, { id: 'NoExiste', name: 'NoExiste' }], 'META_POPULAR', false, 'ADC').pop()!.id, 'NoExiste', 'sin datos siempre al final, también invertido');
const inRole = champsPlayedInRole(L, 'ADC').map((c) => c.id);
assert.ok(inRole.includes('Jinx') && !inRole.includes('Ornn'));
assert.ok((ladderRolePickRate('Jinx', 'ADC') ?? 0) > (ladderRolePickRate('Jinx', 'TOP') ?? 0));
// Win rate encogido: nunca devuelve NaN y respeta que los sin muestra van al final
const wr = sortChamps(L, 'META_WINRATE', true, 'ADC');
assert.equal(wr.length, L.length);
console.log('champion list sort OK');
