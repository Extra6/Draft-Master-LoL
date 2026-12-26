import assert from 'node:assert/strict';
import fs from 'node:fs';
import { parseItemJson, parseRunes } from '../src/builds/itemCatalog';
import { getLadderBuild } from '../src/builds/ladderBuilds';
import { recommendBuilds, recommendRunes, situationNeeds, teamProfile } from '../src/builds/draftBuildReasoner';

const runes = parseRunes('x', JSON.parse(fs.readFileSync('public/data/en_US/runesReforged.json', 'utf8')));
const items = parseItemJson('x', JSON.parse(fs.readFileSync('public/data/en_US/item.json', 'utf8')));
const b = getLadderBuild('Udyr', 'JUNGLE')!;
assert.ok(b, 'hay build de Udyr en el ladder');

const squishyEnemy = ['Zed', 'Ahri', 'Jinx', 'Lux', 'Caitlyn'];
const tankyEnemy = ['Malphite', 'Sejuani', 'Ornn', 'Leona', 'Amumu'];
const ally = ['Ahri', 'Jinx', 'Lulu', 'Gragas'];
const run = (en: string[]) => recommendRunes(b, runes, situationNeeds('Udyr', teamProfile(ally), teamProfile(en)));
const a = run(squishyEnemy), t = run(tankyEnemy);
for (const [n, r] of [['frágil', a], ['tanque', t]] as const) console.log(n, r.map((o) => `${o.keystone}(${o.focus},${o.winRate}%,${o.score.toFixed(1)})`).join(' | '));
assert.ok(a.length >= 2, 'al menos dos opciones de runas');
assert.ok(a.every((o) => o.why.length > 0 && o.games > 0));
assert.ok(a.map((o) => o.keystoneId).join() !== t.map((o) => o.keystoneId).join() || a[0].score !== t[0].score, 'la comp rival cambia el razonamiento');

const tr = teamProfile(tankyEnemy), ts = teamProfile(squishyEnemy);
assert.ok(tr.frontline > ts.frontline && ts.burst > tr.burst);

const bl = recommendBuilds(b, items, 'Udyr', ['Soraka', 'Zed', 'Malphite'], { adjustments: [] });
console.log(bl.map((o) => `${o.key}: ${o.items.map((i) => i.name).join(', ')} | ${o.boots?.name} | ${o.summary}`).join('\n'));
assert.ok(bl.some((o) => o.key === 'standard') && bl[0].items.length >= 3);
assert.ok(bl.every((o) => new Set(o.items.map((i) => i.id)).size === o.items.length), 'sin ítems repetidos');
console.log('draft reasoner tests passed');
