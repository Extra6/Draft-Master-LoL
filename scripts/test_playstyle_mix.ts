import assert from 'node:assert/strict';
import { computePlaystyleMix } from '../src/companion/playstyleMix';
import type { HistoryEntry } from '../src/companion/historyStore';
import type { Champion } from '../src/types';
import { OFFICIAL_173_CHAMPIONS } from '../src/utils/officialChampionsData';

const entry = (i: number, championId: string | null, win = true): HistoryEntry => ({
  matchId: `M_${i}`,
  source: 'RIOT_MATCH_V5',
  ts: 1_700_000_000_000 + i * 60_000,
  queueId: 420,
  win,
  championId,
  role: 'MID',
  opponentChampionId: null,
  kills: 5,
  deaths: 3,
  assists: 4,
  cs: 180,
  durationSec: 1800,
  gold: 11000,
  damage: 20000,
  vision: 18,
  wardsPlaced: 8,
  controlWards: 2,
  hasTimeline: true,
});

// 1. Historial vacío
const empty = computePlaystyleMix([], OFFICIAL_173_CHAMPIONS);
assert.equal(empty.total, 0);
assert.equal(empty.sample, 0);
assert.equal(empty.unknown, 0);
assert.deepEqual(empty.classes.primary, []);
assert.equal(empty.damage.AD.pct + empty.damage.AP.pct + empty.damage.MIXED.pct, 0);
assert.equal(empty.range.MELEE.pct + empty.range.RANGED.pct, 0);

// 2. Clasificación real (primer tag vs secundario, AD/AP/Mixto, Melee/Rango, top de clases con WR)
const mixGames = [
  entry(1, 'Ahri', true),   // Mage / Assassin, AP, Ranged
  entry(2, 'Ahri', false),  // Mage / Assassin, AP, Ranged
  entry(3, 'Aatrox', true), // Fighter, AD, Melee
  entry(4, 'Jinx', true),   // Marksman, AD, Ranged
  entry(5, 'Jax', false),   // Fighter / Assassin, MIXED, Melee
];
const rep = computePlaystyleMix(mixGames, OFFICIAL_173_CHAMPIONS);
assert.equal(rep.total, 5);
assert.equal(rep.sample, 5);
assert.equal(rep.unknown, 0);

// Primarios: Mage (2: 1W/2 = 50%), Fighter (2: 1W/2 = 50%), Marksman (1: 1W/1 = 100%)
const mage = rep.classes.primary.find((c) => c.tag === 'Mage');
const fighter = rep.classes.primary.find((c) => c.tag === 'Fighter');
const marksman = rep.classes.primary.find((c) => c.tag === 'Marksman');
assert.ok(mage && fighter && marksman);
assert.equal(mage.games, 2);
assert.equal(mage.winRate, 0.5);
assert.equal(fighter.games, 2);
assert.equal(marksman.games, 1);
assert.equal(marksman.winRate, 1);

// Tags secundarios contados aparte (Assassin en Ahri x2 = 2; Jax solo tiene Fighter)
const secAssassin = rep.classes.secondary.find((c) => c.tag === 'Assassin');
assert.ok(secAssassin, 'Assassin debe contarse en tags secundarios');
assert.equal(secAssassin.games, 2);
assert.equal(rep.classes.primary.find((c) => c.tag === 'Assassin'), undefined, 'Assassin no era tag primario aquí');

// Daño y alcance exactos
assert.equal(rep.damage.AD.games, 2);
assert.equal(rep.damage.AP.games, 2);
assert.equal(rep.damage.MIXED.games, 1);
assert.equal(rep.range.MELEE.games, 2);
assert.equal(rep.range.RANGED.games, 3);
assert.equal(rep.range.MELEE.pct, 40);
assert.equal(rep.range.RANGED.pct, 60);

// 3. Porcentajes que suman exactamente 100 incluso con división no exacta (3 partidas)
const three = computePlaystyleMix(
  [entry(1, 'Ahri', true), entry(2, 'Jinx', true), entry(3, 'Jax', true)],
  OFFICIAL_173_CHAMPIONS,
);
assert.equal(three.classes.primary.reduce((acc, c) => acc + c.pct, 0), 100);
assert.equal(three.damage.AD.pct + three.damage.AP.pct + three.damage.MIXED.pct, 100);
assert.equal(three.range.MELEE.pct + three.range.RANGED.pct, 100);

// 4. Partidas sin dato van a unknown y nunca se adivinan
const withUnknown = computePlaystyleMix(
  [
    entry(1, 'Ahri', true),
    entry(2, 'Jinx', false),
    entry(3, null, false),
    entry(4, 'CampeonInventadoXYZ', true),
  ],
  OFFICIAL_173_CHAMPIONS,
);
assert.equal(withUnknown.total, 4);
assert.equal(withUnknown.sample, 2);
assert.equal(withUnknown.unknown, 2);
assert.equal(withUnknown.classes.sample, 2);
assert.equal(withUnknown.classes.unknown, 2);
assert.equal(withUnknown.damage.sample, 2);
assert.equal(withUnknown.damage.unknown, 2);
assert.equal(withUnknown.classes.primary.reduce((acc, c) => acc + c.pct, 0), 100);
assert.equal(withUnknown.damage.AD.pct + withUnknown.damage.AP.pct + withUnknown.damage.MIXED.pct, 100);
assert.equal(withUnknown.range.MELEE.pct + withUnknown.range.RANGED.pct, 100);

// 5. Respeta damageType si viene explícito en los datos de campeón y no adivina cuando falta capacidad
const customChamps: Array<Champion & { damageType?: string }> = [
  { id: 'CustomMage', name: 'CustomMage', title: '', image: '', tags: ['Mage'], damageType: 'AP' },
];
const customRep = computePlaystyleMix([entry(1, 'CustomMage', true)], customChamps);
assert.equal(customRep.classes.sample, 1);
assert.equal(customRep.damage.AP.games, 1);
assert.equal(customRep.range.unknown, 1, 'sin rango conocido no debe adivinar melee/rango');
assert.equal(customRep.unknown, 1);

console.log('playstyleMix tests passed');
