import assert from 'node:assert/strict';
import { CHALLENGERS, type DraftLookups } from '../src/research/challengerEngines';

let n = 0; const ok = (m: string) => { n++; console.log('PASS ', m); };
const keys = ['A|TOP', 'B|JUNGLE', 'C|MID', 'D|ADC', 'E|SUPPORT', 'a|TOP', 'b|JUNGLE', 'c|MID', 'd|ADC', 'e|SUPPORT'];
const mk = (o: Partial<DraftLookups> = {}): DraftLookups => ({ keys, strength: () => 0, vs: () => null, withAlly: () => null, ...o });
const eng = (id: string) => CHALLENGERS.find((e) => e.id === id)!;
const score = (id: string, d: DraftLookups) => eng(id).score(d);

// Sin datos nadie opina.
for (const e of CHALLENGERS) assert.equal(e.score(mk()), 0, e.id);
ok('sin datos, todos los motores devuelven 0 (no opinan)');

// Azul gana todas las líneas con +3 puntos de winrate (y pierde las demás cruces con -1).
const laneBlue = mk({ vs: (a, b) => (b === a + 5 ? 3 : a >= 5 && a - 5 === b ? -3 : -1) });
assert.ok(score('lane-sum', laneBlue) > 0); assert.equal(score('lane-vote', laneBlue), 5);
assert.ok(score('lane-sum', mk({ vs: (a, b) => (b === a + 5 ? -3 : a >= 5 && a - 5 === b ? 3 : 1) })) < 0); ok('suma y mayoría de líneas favorecen a quien gana más cruces de línea');

// Mayoría ≠ suma: el azul gana 3 líneas por poco y pierde 2 por mucho → mayoría azul, suma roja.
const mixed = mk({ vs: (a, b) => { if (a < 5 && b === a + 5) return a < 3 ? 1 : -10; if (a >= 5 && b === a - 5) return a < 8 ? -1 : 10; return null; } });
assert.equal(score('lane-vote', mixed), 1); assert.ok(score('lane-sum', mixed) < 0); ok('la mayoría y la suma pueden discrepar (ideas realmente distintas)');

// Todos los cruces: el azul tiene ventaja contra cualquier rival aunque no sea de su línea.
const cross = mk({ vs: (a, b) => (a < 5 && b >= 5 ? 2 : a >= 5 && b < 5 ? -2 : null) });
assert.ok(score('all-vs', cross) > 0); assert.equal(score('lane-vote', cross), 5); ok('todos los cruces suman los 25 enfrentamientos');
assert.equal(Math.round(score('all-vs', cross)), 50); ok('25 cruces de +2 (promediando las dos observaciones) = +50');

// Sinergias: el azul tiene +4 en cada par aliado, el rojo -4.
const syn = mk({ withAlly: (a, b) => ((a < 5) === (b < 5) ? (a < 5 ? 4 : -4) : null) });
assert.ok(score('all-synergy', syn) > 0); assert.equal(score('all-synergy', syn), 20 * 4 / 2 + 20 * 4 / 2); ok('sinergias: cada par aliado cuenta una vez y gana el equipo que mejor se complementa');

// Winrate de campeón: simétrico.
const st = mk({ strength: (s) => (s < 5 ? 2 : -2) });
assert.equal(score('champ-wr', st), 20); assert.equal(score('champ-wr', mk({ strength: (s) => (s < 5 ? -1 : 1) })), -10); ok('winrate de campeón: suma azul menos suma roja');

// Combinados y log-odds: consistentes en signo con sus componentes.
const all = mk({ strength: (s) => (s < 5 ? 1 : -1), vs: (a, b) => (a < 5 && b >= 5 ? 2 : a >= 5 && b < 5 ? -2 : null), withAlly: (a, b) => ((a < 5) === (b < 5) ? (a < 5 ? 1 : -1) : null) });
for (const id of ['champ-wr-lane', 'everything', 'logit-sum', 'all-relations']) assert.ok(score(id, all) > 0, id);
for (const id of ['champ-wr-lane', 'everything', 'logit-sum', 'all-relations']) assert.ok(score(id, mk({ strength: (s) => (s < 5 ? -1 : 1), vs: (a, b) => (a < 5 && b >= 5 ? -2 : a >= 5 && b < 5 ? 2 : null), withAlly: (a, b) => ((a < 5) === (b < 5) ? (a < 5 ? -1 : 1) : null) })) < 0, id); ok('combinados y log-odds: signo coherente con las ventajas');

// Motores por rol: solo miran los slots que dicen mirar.
const onlySlots = (slots: number[], blueVal: number) => mk({ vs: (a, b) => (slots.includes(a) && slots.includes(b) && ((a < 5 && b === a + 5) || (a >= 5 && b === a - 5)) ? (a < 5 ? blueVal : -blueVal) : null) });
assert.equal(score('jungle-support', onlySlots([1, 6, 4, 9], 3)), 6); assert.equal(score('jungle-support', onlySlots([0, 5, 2, 7], 3)), 0); ok('selva y soporte: solo cuentan esos dos cruces (ignora top, mid y ADC)');
const duo = mk({ withAlly: (a, b) => (a === 3 && b === 4 ? 5 : a === 8 && b === 9 ? -5 : null) });
assert.equal(score('bot-duo', duo), 10); assert.equal(score('bot-duo', mk({ withAlly: (a, b) => (a === 1 && b === 2 ? 9 : null) })), 0); ok('dúo inferior: sinergia ADC+soporte y nada fuera del carril inferior');
assert.equal(score('mid-jungle', mk({ withAlly: (a, b) => (a === 1 && b === 2 ? 4 : a === 6 && b === 7 ? -4 : null) })), 8); ok('eje mid-selva: sinergia mid+selva de ambos equipos');
const core = mk({ withAlly: (a, b) => (a !== 0 && b !== 0 && a < 5 && b < 5 ? 2 : a !== 5 && b !== 5 && a >= 5 && b >= 5 ? -2 : a === 0 && b < 5 ? 100 : null) });
assert.equal(score('teamfight-core', core), 12 * 2 / 2 * 2); ok('núcleo de teamfight: ignora al top (sinergias con top no suman)');

// Simetría: intercambiar los lados invierte el signo.
const swap = (d: DraftLookups): DraftLookups => { const m = (s: number) => (s < 5 ? s + 5 : s - 5); return { keys, strength: (s) => d.strength(m(s)), vs: (a, b) => d.vs(m(a), m(b)), withAlly: (a, b) => d.withAlly(m(a), m(b)) }; };
const asym = mk({ strength: (s) => (s * 0.7) % 3 - 1, vs: (a, b) => ((a * 3 + b * 5) % 7) - 3, withAlly: (a, b) => ((a * 2 + b) % 5) - 2 });
for (const e of CHALLENGERS) assert.ok(Math.abs(e.score(asym) + e.score(swap(asym))) < 1e-6, `${e.id} simétrico`);
ok('todos los motores son simétricos: cambiar de lado invierte la predicción');
console.log(`\n${n} pruebas de motores retadores OK`);
