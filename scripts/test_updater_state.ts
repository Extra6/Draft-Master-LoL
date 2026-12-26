import assert from 'node:assert/strict';
import { nextRetryDelayMs, nextUpdateState as n, shouldPromptUpdateRestart, type UpdateState } from '../desktop/src/updateLogic';

let s: UpdateState = { kind: 'idle' };
s = n(s, { type: 'checking' }); assert.equal(s.kind, 'checking');
s = n(s, { type: 'available', version: '0.2.5' }); assert.deepEqual(s, { kind: 'available', version: '0.2.5', retryAttempt: 0 });
s = n(s, { type: 'progress', percent: 41.6 }); assert.deepEqual(s, { kind: 'downloading', version: '0.2.5', percent: 42, retryAttempt: 0 });
s = n(s, { type: 'progress', percent: 250 }); assert.equal(s.percent, 100, 'el porcentaje se limita a 100');
s = n(s, { type: 'progress', percent: NaN }); assert.equal(s.percent, 0, 'porcentaje inválido → 0');
s = n(s, { type: 'downloaded', version: '0.2.5' }); assert.deepEqual(s, { kind: 'ready', version: '0.2.5', retryAttempt: 0, deferred: false });
// Una vez descargada, ni una búsqueda posterior, ni "sin novedades", ni un error de red la ocultan.
for (const ev of [{ type: 'checking' }, { type: 'not-available' }, { type: 'error', message: 'ENOTFOUND github.com' }, { type: 'available', version: '0.2.6' }] as const) assert.deepEqual(n(s, ev), s, `ready persiste ante ${ev.type}`);
// Sin red al buscar: error con mensaje corto y una nueva búsqueda lo limpia.
let e = n({ kind: 'checking' }, { type: 'error', message: new Error('net::ERR_INTERNET_DISCONNECTED\n   at x') });
assert.equal(e.kind, 'offline', 'sin red → estado offline (reintento con backoff)'); assert.equal(e.errorReason, 'network'); assert.ok(!e.message!.includes('\n'));
const httpErr = n({ kind: 'checking' }, { type: 'error', message: 'HTTP 500' });
assert.equal(httpErr.kind, 'error', 'error no de red sigue siendo error'); assert.equal(httpErr.errorReason, 'other');
const corruptErr = n({ kind: 'downloading', version: '0.2.5', percent: 100 }, { type: 'error', message: 'sha512 checksum mismatch' });
assert.equal(corruptErr.kind, 'error'); assert.equal(corruptErr.errorReason, 'corrupt', 'descarga corrupta se distingue claramente');
const sigErr = n({ kind: 'downloading', version: '0.2.5', percent: 100 }, { type: 'error', message: 'Invalid signature in installer' });
assert.equal(sigErr.errorReason, 'corrupt');
assert.equal(n({ kind: 'error', message: 'x' }, { type: 'checking' }).kind, 'checking');
assert.equal(n({ kind: 'offline', message: 'x' }, { type: 'checking' }).kind, 'checking');
assert.equal(n({ kind: 'checking' }, { type: 'error', message: 'a'.repeat(900) }).message!.length, 200);
assert.equal(n({ kind: 'checking' }, { type: 'error', message: undefined }).message, 'error');
// Ya al día.
assert.equal(n({ kind: 'checking' }, { type: 'not-available' }).kind, 'idle');
// Descarga durante draft/partida: diferida hasta salir.
let def = n({ kind: 'downloading', version: '0.2.6', percent: 99 }, { type: 'downloaded', version: '0.2.6', busy: true });
assert.equal(def.deferred, true);
assert.equal(shouldPromptUpdateRestart(def, true), false);
def = n(def, { type: 'busy-cleared' });
assert.equal(def.deferred, false);
assert.equal(shouldPromptUpdateRestart(def, false), true);
// Backoff acotado (sin bucles agresivos).
assert.ok(nextRetryDelayMs(0) < nextRetryDelayMs(2));
assert.equal(nextRetryDelayMs(50), 30 * 60_000);
// Descarga cortada: error y luego nueva búsqueda vuelve a descargar.
let d = n({ kind: 'downloading', version: '0.2.5', percent: 60 }, { type: 'error', message: 'cut' }); assert.equal(d.kind, 'error');
d = n(d, { type: 'available', version: '0.2.5' }); assert.equal(d.kind, 'available');
// Modo desarrollo no cambia.
assert.equal(n({ kind: 'unsupported' }, { type: 'checking' }).kind, 'unsupported');
console.log('PASS  actualizador: transiciones, ready persistente, errores de red/corruptos, diferido y backoff');
