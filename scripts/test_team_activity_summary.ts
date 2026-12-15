import assert from 'node:assert/strict';
import { summarizeDataChange } from '../server/teams/service';

assert.deepEqual(summarizeDataChange({}, {}), {});
assert.deepEqual(summarizeDataChange(null, undefined), {});
const a = { team: { roster: [{ id: 'p1', pool: [] }], notes: 'x' }, series: [{ id: 's1', n: 1 }], matches: [], calendar: [{ id: 'e1' }] };
// Sin cambios
assert.deepEqual(summarizeDataChange(a, JSON.parse(JSON.stringify(a))), {});
// Altas, bajas y modificaciones se cuentan por id; no se guarda contenido
const b = { team: { roster: [{ id: 'p1', pool: ['Ahri'] }], notes: 'y' }, series: [{ id: 's1', n: 2 }, { id: 's2' }], matches: [{ id: 'm1' }], calendar: [] };
const d = summarizeDataChange(a, b);
assert.equal(d.roster, true); assert.equal(d.notes, true);
assert.equal(d.seriesAdded, 1); assert.equal(d.seriesChanged, 1);
assert.equal(d.matchesAdded, 1); assert.equal(d.calendarRemoved, 1);
assert.ok(!JSON.stringify(d).includes('Ahri'), 'el resumen no filtra contenido');
console.log('PASS  resumen de cambios de equipo compartido');
