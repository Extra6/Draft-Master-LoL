import assert from 'node:assert/strict';
import { nextUpdateState as n, type UpdateState } from '../desktop/src/updateLogic';

let s: UpdateState = { kind: 'idle' };
s = n(s, { type: 'checking' }); assert.equal(s.kind, 'checking');
s = n(s, { type: 'available', version: '0.2.5' }); assert.deepEqual(s, { kind: 'available', version: '0.2.5' });
s = n(s, { type: 'progress', percent: 41.6 }); assert.deepEqual(s, { kind: 'downloading', version: '0.2.5', percent: 42 });
s = n(s, { type: 'progress', percent: 250 }); assert.equal(s.percent, 100, 'el porcentaje se limita a 100');
s = n(s, { type: 'progress', percent: NaN }); assert.equal(s.percent, 0, 'porcentaje inválido → 0');
s = n(s, { type: 'downloaded', version: '0.2.5' }); assert.deepEqual(s, { kind: 'ready', version: '0.2.5' });
// Una vez descargada, ni una búsqueda posterior, ni "sin novedades", ni un error de red la ocultan.
for (const ev of [{ type: 'checking' }, { type: 'not-available' }, { type: 'error', message: 'ENOTFOUND github.com' }, { type: 'available', version: '0.2.6' }] as const) assert.deepEqual(n(s, ev), s, `ready persiste ante ${ev.type}`);
// Sin red al buscar: error con mensaje corto y una nueva búsqueda lo limpia.
let e = n({ kind: 'checking' }, { type: 'error', message: new Error('net::ERR_INTERNET_DISCONNECTED\n   at x') });
assert.equal(e.kind, 'error'); assert.ok(!e.message!.includes('\n'));
assert.equal(n({ kind: 'error', message: 'x' }, { type: 'checking' }).kind, 'checking');
assert.equal(n({ kind: 'checking' }, { type: 'error', message: 'a'.repeat(900) }).message!.length, 200);
assert.equal(n({ kind: 'checking' }, { type: 'error', message: undefined }).message, 'error');
// Ya al día.
assert.equal(n({ kind: 'checking' }, { type: 'not-available' }).kind, 'idle');
// Descarga cortada: error y luego nueva búsqueda vuelve a descargar.
let d = n({ kind: 'downloading', version: '0.2.5', percent: 60 }, { type: 'error', message: 'cut' }); assert.equal(d.kind, 'error');
d = n(d, { type: 'available', version: '0.2.5' }); assert.equal(d.kind, 'available');
// Modo desarrollo no cambia.
assert.equal(n({ kind: 'unsupported' }, { type: 'checking' }).kind, 'unsupported');
console.log('PASS  actualizador: transiciones, ready persistente, errores de red y descarga cortada');
