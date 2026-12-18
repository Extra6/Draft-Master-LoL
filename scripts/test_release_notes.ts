import assert from 'node:assert/strict';
import { formatNotes, notesFor } from './release_notes.mjs';

const f = formatNotes(['Overlay: arreglo A', 'Merge branch x', 'Overlay: arreglo A', '  ', 'Desktop: B']);
assert.equal(f, '- Overlay: arreglo A\n- Desktop: B');
assert.ok(formatNotes(Array.from({ length: 30 }, (_, i) => `c${i}`)).endsWith('- … y 10 cambios más'));
assert.ok(formatNotes(['x'.repeat(300)]).length < 170);
const fake = (args: string[]) => args[0] === 'tag' ? 'companion-v0.2.10\ncompanion-v0.2.4\ncompanion-v0.2.3\n' : (assert.equal(args[1], 'companion-v0.2.4..companion-v0.2.10'), 'Uno\nDos\n');
const n = notesFor('companion-v0.2.10', fake);
assert.ok(n.includes('- Uno\n- Dos') && n.includes('Qué hay de nuevo'));
const fake2 = (args: string[]) => args[0] === 'tag' ? 'companion-v0.2.0\n' : (assert.equal(args[1], 'companion-v0.2.0'), '');
assert.ok(notesFor('companion-v0.2.0', fake2).includes('Mejoras generales'));
console.log('PASS  notas de release: viñetas, orden numérico de tags, primera versión');
