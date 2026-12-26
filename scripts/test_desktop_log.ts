import assert from 'node:assert/strict';
import { redactSecrets, formatLine, shouldRotate, extractRecentErrors, MAX_LOG_BYTES, MAX_ERROR_LINE_CHARS, MAX_RECENT_ERRORS } from '../desktop/src/logCore';

assert.equal(redactSecrets('key RGAPI-12345678-abcd-efgh en uso'), 'key RGAPI-[oculto] en uso');
assert.ok(!redactSecrets('Authorization: Bearer abcdef1234567890xyz').includes('abcdef1234567890xyz'));
assert.ok(!redactSecrets('https://127.0.0.1:5000/x?token=SECRETO123&a=1').includes('SECRETO123'));
assert.ok(redactSecrets('https://127.0.0.1:5000/x?token=SECRETO123&a=1').includes('a=1'));
assert.ok(!redactSecrets('https://riot:p4ssw0rdLCU@127.0.0.1:5000').includes('p4ssw0rdLCU'));
assert.ok(!redactSecrets('{"password":"hunter2pass"}').includes('hunter2pass'));
assert.ok(!redactSecrets('DATABASE_URL=postgresql://u:pw@ep-x.neon.tech/db?sslmode=require').includes('pw@'));
assert.ok(!redactSecrets('x ' + 'A'.repeat(48) + ' y').includes('AAAAAAAAAA'));
assert.equal(redactSecrets('Error normal: ECONNREFUSED 127.0.0.1:2999'), 'Error normal: ECONNREFUSED 127.0.0.1:2999');

// T4: PUUID, Riot ID y rutas de usuario
const puuid = 'a'.repeat(30) + 'B'.repeat(30) + '0123456789_-abcdef';
assert.ok(!redactSecrets(`puuid=${puuid}`).includes(puuid), 'oculta PUUID');
assert.ok(!redactSecrets('Invocador Faker#KR1 desconectado').includes('Faker#KR1'), 'oculta Riot ID');
assert.ok(!redactSecrets('C:\\Users\\Ignacio\\AppData\\Local\\Draftmaster').includes('Ignacio'), 'oculta ruta Windows');
assert.ok(!redactSecrets('/Users/ignacio/Library/Logs/draftmaster').includes('ignacio'), 'oculta ruta macOS');
assert.ok(!redactSecrets('/home/ignacio/.config/draftmaster').includes('ignacio'), 'oculta ruta Linux');

// Campos JSON cortos de cuenta/PII y flags de línea de comandos del LCU
assert.ok(!redactSecrets('{"puuid":"short-id","summonerName":"Juan Perez","gameName":"MiNombre","tagLine":"LA2","displayName":"Display X","accountId":123456,"summonerId":987654}').includes('Juan Perez'), 'oculta summonerName con espacio');
const jsonClean = redactSecrets('{"puuid":"short-id","summonerName":"Juan Perez","gameName":"MiNombre","tagLine":"LA2","displayName":"Display X","accountId":123456,"summonerId":987654}');
for (const leak of ['short-id', 'Juan Perez', 'MiNombre', 'LA2', 'Display X', '123456', '987654']) {
  assert.ok(!jsonClean.includes(leak), `no debe filtrar ${leak}: ${jsonClean}`);
}
const cliClean = redactSecrets('LeagueClientUx.exe --app-port=54321 --remote-auth-token=s3cr3tTok --remoting-auth-token=otherTok');
for (const leak of ['54321', 's3cr3tTok', 'otherTok']) {
  assert.ok(!cliClean.includes(leak), `no debe filtrar ${leak}: ${cliClean}`);
}
assert.equal(redactSecrets(cliClean), cliClean, 'redactSecrets debe ser idempotente');
assert.ok(!redactSecrets('{"remoting-auth-token":"lcuTok12"}').includes('lcuTok12'), 'oculta remoting-auth-token JSON');

// T4: extractRecentErrors (vacío, corrupto, filtrado, límite de líneas y caracteres)
assert.deepEqual(extractRecentErrors(''), []);
assert.deepEqual(extractRecentErrors(null as unknown as string), []);
assert.deepEqual(extractRecentErrors('\u0000\u0001\u0002garbage sin niveles\ninfo normal'), []);
const sampleLog = [
  '2026-12-22T00:00:01Z [info] arranque ok',
  `2026-12-22T00:00:02Z [warn] Faker#KR1 en /home/juan/x ${'Z'.repeat(500)}`,
  `2026-12-22T00:00:03Z [error] RGAPI-12345678-abcd-efgh puuid=${puuid}`,
  '2026-12-22T00:00:04Z [info] todo bien',
].join('\n');
const extracted = extractRecentErrors(sampleLog, 10);
assert.equal(extracted.length, 2);
assert.ok(extracted.every((l) => l.length <= MAX_ERROR_LINE_CHARS), 'recorta líneas largas');
assert.ok(!extracted.join('\n').includes('Faker#KR1'));
assert.ok(!extracted.join('\n').includes('juan'));
assert.ok(!extracted.join('\n').includes('12345678-abcd'));
assert.ok(!extracted.join('\n').includes(puuid));

const manyErrors = Array.from({ length: 50 }, (_, i) => `2026-12-22T00:00:${String(i).padStart(2, '0')}Z [error] fallo ${i}`).join('\n');
const capped = extractRecentErrors(manyErrors, 999);
assert.equal(capped.length, MAX_RECENT_ERRORS, 'respeta tope máximo global');
assert.ok(capped[capped.length - 1].includes('fallo 49'), 'conserva los más recientes');

const line = formatLine('error', ['falló', new Error('boom RGAPI-12345678-abcd')], new Date('2026-12-18T00:00:00Z'));
assert.ok(line.startsWith('2026-12-18T00:00:00.000Z [error] falló '));
assert.ok(line.includes('boom') && !line.includes('12345678-abcd') && line.endsWith('\n'));
assert.equal(shouldRotate(MAX_LOG_BYTES - 1), false);
assert.equal(shouldRotate(MAX_LOG_BYTES), true);
console.log('PASS  registro de errores del escritorio: oculta secretos/PUUID/Riot ID/rutas, formatea, rota y extrae recientes');
