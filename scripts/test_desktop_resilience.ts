/**
 * Tests de resiliencia de escritorio para T5:
 *  (a) Todos los estados del actualizador (checking/available/downloading/ready/error/offline),
 *      backoff exponencial y diferir reinicio durante champ select / partida hasta salir.
 *  (b) Sanitización de secretos en errores del main process (logCore).
 *  (c) Chequeo de arranque con LCU simulado: cliente cerrado y respuesta con versión/forma inesperada -> DEGRADED_LCU.
 */
import assert from 'node:assert/strict';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { nextRetryDelayMs, nextUpdateState, shouldPromptUpdateRestart, type UpdateState } from '../desktop/src/updateLogic';
import { formatLine, redactSecrets } from '../desktop/src/logCore';
import { isValidLcuSessionPayload, watchChampSelect, type LcuStatus } from '../src/companion/lcuClient';
import { LanguageProvider } from '../src/i18n';
import { OverlayWelcome } from '../src/companion/OverlayWelcome';

// (a) Máquina de estados del actualizador
let s: UpdateState = { kind: 'idle' };
s = nextUpdateState(s, { type: 'checking' });
assert.equal(s.kind, 'checking');
s = nextUpdateState(s, { type: 'available', version: '1.2.3' });
assert.equal(s.kind, 'available');
assert.equal(s.version, '1.2.3');
s = nextUpdateState(s, { type: 'progress', percent: 47.6 });
assert.equal(s.kind, 'downloading');
assert.equal(s.percent, 48);

// Descarga terminada durante champ select -> ready + deferred=true, NO pedir reinicio
s = nextUpdateState(s, { type: 'downloaded', version: '1.2.3', busy: true });
assert.equal(s.kind, 'ready');
assert.equal(s.deferred, true);
assert.equal(shouldPromptUpdateRestart(s, true), false, 'must NOT restart during champ select');

// Al salir de champ select -> busy-cleared, ahora sí permite pedir reinicio
s = nextUpdateState(s, { type: 'busy-cleared' });
assert.equal(s.kind, 'ready');
assert.equal(s.deferred, false);
assert.equal(shouldPromptUpdateRestart(s, false), true, 'should prompt restart after leaving draft');

// No se pisa un estado ready con checking/error posterior
assert.equal(nextUpdateState(s, { type: 'checking' }).kind, 'ready');
assert.equal(nextUpdateState(s, { type: 'error', message: 'ENOTFOUND github.com' }).kind, 'ready');

// Sin conexión -> offline + backoff exponencial
let off: UpdateState = { kind: 'idle' };
off = nextUpdateState(off, { type: 'error', message: new Error('getaddrinfo ENOTFOUND api.github.com') });
assert.equal(off.kind, 'offline');
assert.equal(off.retryAttempt, 1);
off = nextUpdateState(off, { type: 'error', message: 'ERR_INTERNET_DISCONNECTED' });
assert.equal(off.kind, 'offline');
assert.equal(off.retryAttempt, 2);
assert.ok(nextRetryDelayMs(0) < nextRetryDelayMs(1) && nextRetryDelayMs(1) < nextRetryDelayMs(2));
assert.equal(nextRetryDelayMs(99), 30 * 60_000, 'backoff must be capped');

// Error genérico no-red -> error
const errState = nextUpdateState({ kind: 'idle' }, { type: 'error', message: 'Invalid signature mismatch' });
assert.equal(errState.kind, 'error');

// (b) Sanitización de secretos en errores del proceso principal
const fakeSecret = 'RGAPI-12345678-abcd-efgh-ijkl-1234567890ab';
const line = formatLine('error', [new Error(`failed auth=${fakeSecret} Authorization: Bearer supersecrettoken123`)]);
assert.ok(!line.includes(fakeSecret), 'RIOT_API_KEY must be redacted');
assert.ok(!line.includes('supersecrettoken123'), 'Bearer token must be redacted');
assert.ok(redactSecrets('riot:mySecretPass123') === 'riot:[oculto]');

// (c) Validación LCU simulada + OverlayWelcome
assert.equal(isValidLcuSessionPayload(null), false);
assert.equal(isValidLcuSessionPayload('unexpected string'), false);
assert.equal(isValidLcuSessionPayload({ foo: 'bar' }), false);
assert.equal(isValidLcuSessionPayload({ myTeam: 'not-an-array' }), false);
assert.equal(isValidLcuSessionPayload({ myTeam: [], theirTeam: [], actions: [] }), true);

async function runWatcherSim() {
  // 1. Cliente cerrado
  const statusesClosed: LcuStatus[] = [];
  const w1 = watchChampSelect(
    (st) => statusesClosed.push(st),
    () => {},
    50,
    undefined,
    undefined,
    undefined,
    { discover: async () => null, get: async () => ({ ok: false, status: 0 }) },
  );
  await new Promise((r) => setTimeout(r, 80));
  w1.stop();
  assert.ok(statusesClosed.includes('CLIENT_CLOSED'), 'expected CLIENT_CLOSED when LCU missing');

  // 2. Cliente abierto pero responde con payload de versión inesperada -> DEGRADED_LCU
  const statusesDegraded: LcuStatus[] = [];
  const w2 = watchChampSelect(
    (st) => statusesDegraded.push(st),
    () => {},
    50,
    undefined,
    undefined,
    undefined,
    {
      discover: async () => ({ port: 12345, token: 'test-token' }),
      get: async <T,>() => ({ ok: true, status: 200, data: { schemaVersion: 99, unexpected: true } as unknown as T }),
    },
  );
  await new Promise((r) => setTimeout(r, 80));
  w2.stop();
  assert.ok(statusesDegraded.includes('DEGRADED_LCU'), `expected DEGRADED_LCU, got ${statusesDegraded.join(',')}`);
}

await runWatcherSim();

const htmlClosed = renderToStaticMarkup(
  React.createElement(LanguageProvider, null, React.createElement(OverlayWelcome, { status: 'CLIENT_CLOSED', hasAccount: false, demo: false })),
);
assert.ok(htmlClosed.includes('data-status="CLIENT_CLOSED"'));
assert.ok(htmlClosed.includes('overlay-welcome-client'));

const htmlDegraded = renderToStaticMarkup(
  React.createElement(LanguageProvider, null, React.createElement(OverlayWelcome, { status: 'DEGRADED_LCU', hasAccount: false, demo: false })),
);
assert.ok(htmlDegraded.includes('data-status="DEGRADED_LCU"'));
assert.ok(/degradad|degraded/i.test(htmlDegraded), 'expected honest degraded state text');

console.log('test_desktop_resilience: PASS (update states, backoff, defer-on-draft, log redaction, LCU closed & DEGRADED_LCU).');
