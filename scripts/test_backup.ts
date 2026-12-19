import assert from 'node:assert/strict';
import { buildBackup, parseBackup, applyBackup, backupFileName, BACKUP_MAX_BYTES } from '../src/companion/backup';
import { demoHistory } from '../src/companion/demoHistory';

const hist = demoHistory();
assert.ok(hist.length > 3);
const notes = { 'Ahri|Zed': { text: 'Zhonya', updatedAt: 10 } };
const b = buildBackup(hist, notes, 1_700_000_000_000);
const text = JSON.stringify(b);
const p = parseBackup(text);
assert.ok(p.ok && p.history.length === hist.length && p.skipped === 0 && p.notes['Ahri|Zed'].text === 'Zhonya');
assert.equal(backupFileName(new Date('2026-12-18T10:00:00Z')), 'draftmaster-respaldo-2026-12-18.json');
// archivos inválidos
assert.deepEqual(parseBackup('no json'), { ok: false, error: 'invalid-json' });
assert.deepEqual(parseBackup('{"a":1}'), { ok: false, error: 'not-a-backup' });
assert.deepEqual(parseBackup(JSON.stringify({ ...b, version: 2 })), { ok: false, error: 'newer-version' });
assert.deepEqual(parseBackup('x'.repeat(BACKUP_MAX_BYTES + 1)), { ok: false, error: 'too-big' });
// entradas dañadas se omiten, el resto se importa
const dirty = parseBackup(JSON.stringify({ ...b, history: [...hist.slice(0, 2), { matchId: 5 }, null, { matchId: 'x', ts: 'a', win: true, source: 's' }] }));
assert.ok(dirty.ok && dirty.history.length === 2 && dirty.skipped === 3);
// importar suma sin borrar y es idempotente
const cur = { history: hist.slice(0, 2), notes: { 'Ahri|Lux': { text: 'mía', updatedAt: 5 }, 'Ahri|Zed': { text: 'vieja', updatedAt: 1 } } };
const r = applyBackup(cur, { history: hist, notes });
assert.equal(r.history.length, hist.length); assert.equal(r.addedGames, hist.length - 2);
assert.equal(r.notes['Ahri|Lux'].text, 'mía', 'no borra notas propias'); assert.equal(r.notes['Ahri|Zed'].text, 'Zhonya', 'gana la nota más reciente'); assert.equal(r.addedNotes, 0);
const again = applyBackup({ history: r.history, notes: r.notes }, { history: hist, notes });
assert.equal(again.addedGames, 0); assert.equal(again.history.length, r.history.length);
console.log('PASS  respaldo: exportar, validar, importar sin duplicar ni borrar');
