import assert from 'node:assert/strict';
import { parseItemJson } from '../src/builds/itemCatalog';
import { classifyItem, enemyTraits, computeNeeds, buildAdvice } from '../src/builds/buildAdvisor';

const raw = { data: {
  '1': { name: 'Wound Blade', description: '<passive>Grievous Wounds</passive> applies to enemies', gold: { total: 3000, purchasable: true }, tags: [], stats: { FlatPhysicalDamageMod: 50 }, maps: { '11': true } },
  '2': { name: 'Wound Orb', description: 'Deals magic damage. Applies Grievous Wounds', gold: { total: 2800, purchasable: true }, tags: [], stats: { FlatMagicDamageMod: 80 }, maps: { '11': true } },
  '3': { name: 'Plate', description: 'Big armor', gold: { total: 2700, purchasable: true }, tags: [], stats: { FlatArmorMod: 60 }, maps: { '11': true } },
  '4': { name: 'Cloak', description: 'Magic resist', gold: { total: 2700, purchasable: true }, tags: [], stats: { FlatSpellBlockMod: 60 }, maps: { '11': true } },
  '5': { name: 'Lethal Edge', description: '+20 Lethality', gold: { total: 3100, purchasable: true }, tags: [], stats: { FlatPhysicalDamageMod: 55 }, maps: { '11': true } },
  '6': { name: 'Component', description: 'Grievous Wounds', gold: { total: 800, purchasable: true }, tags: [], stats: {}, into: ['1'], maps: { '11': true } },
  '7': { name: 'Aram Only', description: 'Grievous Wounds', gold: { total: 3000, purchasable: true }, tags: [], stats: {}, maps: { '11': false } },
  '8': { name: 'Shield Reaver', description: 'Damaging an enemy reduces the strength of their shields', gold: { total: 2900, purchasable: true }, tags: [], stats: { FlatPhysicalDamageMod: 40 }, maps: { '11': true } },
} };
const cat = parseItemJson('99.1.1', raw);
assert.equal(cat.items.length, 8);
assert.ok(classifyItem(cat.items[0]).needs.includes('ANTI_HEAL'));
assert.ok(classifyItem(cat.items[2]).needs.includes('ARMOR'));
assert.ok(classifyItem(cat.items[4]).needs.includes('ARMOR_PEN'));
assert.ok(classifyItem(cat.items[7]).needs.includes('ANTI_SHIELD'));
assert.equal(classifyItem(cat.items[5]).completed, false, 'componente no es ítem final');
assert.equal(classifyItem(cat.items[6]).completed, false, 'ítem fuera de la Grieta no cuenta');

const tr = enemyTraits(['Soraka', 'Vladimir', 'Malphite', 'Leona', 'Zed']);
assert.equal(tr.size, 5);
assert.ok(tr.healers.some((h) => h.id === 'Soraka'), 'Soraka cura según el kit oficial');
assert.ok(tr.tanks.includes('Malphite'));
const needs = computeNeeds('PHYSICAL', tr);
assert.ok(needs.some((n) => n.need === 'ANTI_HEAL' && n.provenance === 'DATA'));
assert.ok(!needs.some((n) => n.need === 'MAGIC_PEN'), 'un campeón físico no necesita pen. mágica');

const adv = buildAdvice('Jinx', 'ADC', ['Soraka', 'Vladimir', 'Malphite', 'Leona', 'Zed'], cat);
assert.equal(adv.patch, '99.1.1');
const heal = adv.alternatives.ANTI_HEAL ?? [];
assert.ok(heal.length > 0 && heal.every((p) => p.name !== 'Wound Orb'), 'AD no recibe ítem de AP');
assert.ok(adv.picks.every((p, i, a) => a.findIndex((q) => q.id === p.id) === i), 'sin ítems repetidos');
const ap = buildAdvice('Ahri', 'MID', ['Soraka', 'Vladimir', 'Malphite'], cat);
assert.ok((ap.alternatives.ANTI_HEAL ?? []).every((p) => p.name !== 'Wound Blade'), 'AP no recibe ítem de AD');
const none = buildAdvice('Jinx', 'ADC', ['Ashe'], cat);
assert.match(none.summary, /Sin necesidades|Prioridades/);
console.log('builds tests passed');
