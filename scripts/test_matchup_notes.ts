import assert from 'node:assert/strict';
import { normalizeNotes, setNote, noteKey, MAX_NOTE_CHARS, MAX_NOTES } from '../src/companion/matchupNotes';

assert.equal(noteKey('Ahri', 'Zed'), 'Ahri|Zed');
let n = setNote({}, 'Ahri|Zed', 'Zhonya al 2º ítem', 100);
assert.deepEqual(n, { 'Ahri|Zed': { text: 'Zhonya al 2º ítem', updatedAt: 100 } });
const n2 = setNote(n, 'Ahri|Zed', 'x'.repeat(999), 200); assert.equal(n2['Ahri|Zed'].text.length, MAX_NOTE_CHARS); assert.equal(n['Ahri|Zed'].updatedAt, 100, 'no muta el original');
assert.deepEqual(setNote(n, 'Ahri|Zed', '   ', 300), {}, 'texto vacío borra la nota');
// normalización: descarta claves raras, tipos inválidos y vacías
const dirty = normalizeNotes({ 'Ahri|Zed': { text: 'ok', updatedAt: 5 }, '__proto__': { text: 'no' }, 'a<b|c': { text: 'xss' }, 'Ahri|Lux': { text: '   ' }, 'Ahri|Syndra': 'texto', 'Ahri|Yone': { text: 7 }, 'Kai\'Sa|Nami': { text: 'bien', updatedAt: 'x' } });
assert.deepEqual(Object.keys(dirty).sort(), ["Ahri|Zed", "Kai'Sa|Nami"]);
assert.equal(dirty["Kai'Sa|Nami"].updatedAt, 0);
assert.deepEqual(normalizeNotes(null), {}); assert.deepEqual(normalizeNotes('x'), {});
// tope: se conservan las más recientes
let big = {} as ReturnType<typeof normalizeNotes>;
for (let i = 0; i < MAX_NOTES + 20; i++) big = setNote(big, `A${i}|B`, `t${i}`, i);
assert.equal(Object.keys(big).length, MAX_NOTES); assert.ok(!big['A0|B'] && big[`A${MAX_NOTES + 19}|B`]);
console.log('PASS  notas por matchup: guardar, borrar, normalizar y tope');
