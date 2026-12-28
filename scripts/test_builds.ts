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
assert.ok(classifyItem(cat.items[4]).properties.includes('LETHALITY'));
assert.ok(!classifyItem(cat.items[4]).needs.includes('ARMOR_PEN'), 'letalidad plana no se confunde con pen. de armadura %');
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

// --- Builds Diamante 4+ del ladder (ítems finales, runas, hechizos) ---
import { processMatches } from '../src/ladder/process';
import { compactBuilds } from '../src/ladder/builds';
{
  const POS = ['TOP', 'JUNGLE', 'MIDDLE', 'BOTTOM', 'UTILITY'];
  const names = ['A1', 'A2', 'A3', 'A4', 'A5', 'B1', 'B2', 'B3', 'B4', 'B5'];
  const mkMatch = (i: number) => ({
    metadata: { matchId: `X_${i}` },
    info: {
      queueId: 420, gameDuration: 1800, gameEndTimestamp: Date.now(), gameVersion: '26.23.1',
      participants: names.map((n, k) => ({
        championName: n, teamPosition: POS[k % 5], teamId: k < 5 ? 100 : 200, win: (k < 5) === (i % 2 === 0),
        item0: k === 2 ? 3100 : 1055, item1: k === 2 ? (i % 4 === 0 ? 3089 : 3157) : 0, item2: 0, item3: 0, item4: 0, item5: 0,
        summoner1Id: 4, summoner2Id: 14,
        perks: { styles: [
          { description: 'primaryStyle', style: 8100, selections: [{ perk: 8112 }, { perk: 8126 }, { perk: 8138 }, { perk: 8135 }] },
          { description: 'subStyle', style: 8300, selections: [{ perk: 8304 }, { perk: 8347 }] },
        ] },
      })),
    },
  });
  const matches = Array.from({ length: 40 }, (_, i) => mkMatch(i));
  const r = processMatches(matches as any, (p: any) => p.championName ?? null, Date.now(), []);
  assert.equal(r.valid, 40);
  const out = compactBuilds(r.builds);
  const a3 = out.builds['A3|MID'];
  assert.ok(a3, 'hay build para A3 en MID');
  assert.equal(Math.round(a3.n), 40);
  assert.equal(a3.items[0][0], 3100, 'el ítem más usado va primero');
  assert.ok(a3.items.some((x) => x[0] === 3157) && a3.items.some((x) => x[0] === 3089), 'ítems secundarios presentes');
  assert.equal(a3.keystones[0][0], 8112);
  assert.deepEqual(a3.pages[0].main, [8112, 8126, 8138, 8135]);
  assert.deepEqual(a3.pages[0].sub, [8304, 8347]);
  assert.deepEqual(a3.spells[0].ids, [4, 14]);
  assert.ok(a3.items[0][2] <= a3.items[0][1], 'victorias ≤ partidas');
  assert.equal(out.meta.champRoles, Object.keys(out.builds).length);
  // sin muestra suficiente no se publica
  assert.equal(Object.keys(compactBuilds(processMatches(matches.slice(0, 5) as any, (p: any) => p.championName ?? null, Date.now(), []).builds).builds).length, 0);
  console.log('ladder builds tests passed');
}

import { describeLadderBuild } from '../src/builds/ladderBuilds';
import { parseRunes, parseSpells } from '../src/builds/itemCatalog';
{
  const items = parseItemJson('99.1.1', { data: {
    '3100': { name: 'Final Staff', description: 'AP', gold: { total: 3000, purchasable: true }, tags: [], stats: { FlatMagicDamageMod: 90 }, maps: { '11': true } },
    '3089': { name: 'Final Hat', description: 'AP', gold: { total: 3500, purchasable: true }, tags: [], stats: { FlatMagicDamageMod: 120 }, maps: { '11': true } },
    '1055': { name: 'Starter', description: 'x', gold: { total: 450, purchasable: true }, tags: [], stats: {}, into: ['1'], maps: { '11': true } },
    '3020': { name: 'Boots Magic', description: 'boots', gold: { total: 1100, purchasable: true }, tags: ['Boots'], stats: {}, maps: { '11': true } },
  } });
  const runes = parseRunes('99.1.1', [{ id: 8100, name: 'Domination', slots: [{ runes: [{ id: 8112, name: 'Electrocute', icon: 'a.png' }] }] }, { id: 8300, name: 'Inspiration', slots: [{ runes: [{ id: 8304, name: 'Magical Footwear', icon: 'b.png' }] }] }]);
  const spells = parseSpells('99.1.1', { data: { SummonerFlash: { key: '4', name: 'Flash' }, SummonerDot: { key: '14', name: 'Ignite' } } });
  const b = { n: 100, w: 54, items: [[3100, 80, 45], [1055, 90, 49], [3020, 60, 30], [3089, 20, 8]] as [number, number, number][], keystones: [[8112, 70, 40]] as [number, number, number][], pages: [{ primary: 8100, secondary: 8300, main: [8112], sub: [8304], n: 60, w: 33 }], spells: [{ ids: [4, 14] as [number, number], n: 90, w: 50 }] };
  const d = describeLadderBuild(b, items, runes, spells);
  assert.deepEqual(d.coreItems.map((i) => i.name), ['Final Staff', 'Final Hat'], 'solo ítems finales (sin componentes ni botas)');
  assert.equal(d.coreItems[0].pickRate, 80); assert.equal(d.coreItems[0].winRate, 56.3);
  assert.equal(d.boots?.name, 'Boots Magic');
  assert.equal(d.page?.primaryTree, 'Domination'); assert.deepEqual(d.page?.main, ['Electrocute']);
  assert.deepEqual(d.spells[0].names, ['Flash', 'Ignite']);
  const blind = describeLadderBuild(b, null, null, null);
  assert.equal(blind.coreItems.length, 0, 'sin catálogo no se adivinan ítems finales');
  assert.equal(blind.keystones[0].name, '#8112');
  console.log('ladder build display tests passed');
}
