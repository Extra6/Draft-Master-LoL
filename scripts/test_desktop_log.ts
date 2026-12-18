import assert from 'node:assert/strict';
import { redactSecrets, formatLine, shouldRotate, MAX_LOG_BYTES } from '../desktop/src/logCore';

assert.equal(redactSecrets('key RGAPI-12345678-abcd-efgh en uso'), 'key RGAPI-[oculto] en uso');
assert.ok(!redactSecrets('Authorization: Bearer abcdef1234567890xyz').includes('abcdef1234567890xyz'));
assert.ok(!redactSecrets('https://127.0.0.1:5000/x?token=SECRETO123&a=1').includes('SECRETO123'));
assert.ok(redactSecrets('https://127.0.0.1:5000/x?token=SECRETO123&a=1').includes('a=1'));
assert.ok(!redactSecrets('https://riot:p4ssw0rdLCU@127.0.0.1:5000').includes('p4ssw0rdLCU'));
assert.ok(!redactSecrets('{"password":"hunter2pass"}').includes('hunter2pass'));
assert.ok(!redactSecrets('DATABASE_URL=postgresql://u:pw@ep-x.neon.tech/db?sslmode=require').includes('pw@'));
assert.ok(!redactSecrets('x ' + 'A'.repeat(48) + ' y').includes('AAAAAAAAAA'));
assert.equal(redactSecrets('Error normal: ECONNREFUSED 127.0.0.1:2999'), 'Error normal: ECONNREFUSED 127.0.0.1:2999');
const line = formatLine('error', ['falló', new Error('boom RGAPI-12345678-abcd')], new Date('2026-12-18T00:00:00Z'));
assert.ok(line.startsWith('2026-12-18T00:00:00.000Z [error] falló '));
assert.ok(line.includes('boom') && !line.includes('12345678-abcd') && line.endsWith('\n'));
assert.equal(shouldRotate(MAX_LOG_BYTES - 1), false);
assert.equal(shouldRotate(MAX_LOG_BYTES), true);
console.log('PASS  registro de errores del escritorio: oculta secretos, formatea y rota');
