/** Robustez del sondeo del cliente de LoL con un cliente simulado: cierre a mitad de draft, token vencido, dodge, errores, sin repeticiones. */
import assert from 'node:assert/strict';
import { watchChampSelect, type LcuCredentials, type LcuFetchResult, type LcuStatus } from '../src/companion/lcuClient';

let n = 0; const ok = (m: string) => { n++; console.log('PASS ', m); };
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
type Step = { discover: LcuCredentials | null; get: LcuFetchResult<unknown> | 'throw' };

async function run(script: Step[], ms = 8, wait = 0) {
  const statuses: LcuStatus[] = []; const sessions: unknown[] = []; let i = 0; const discovered: (LcuCredentials | null)[] = []; const used: number[] = [];
  const cur = () => script[Math.min(i, script.length - 1)];
  const w = watchChampSelect((s) => statuses.push(s), (s) => sessions.push(s), ms, undefined, undefined, undefined, {
    discover: async () => { const c = cur().discover; discovered.push(c); return c; },
    get: async (c, _p) => { used.push(c.port); const st = cur(); i++; if (st.get === 'throw') throw new Error('boom'); return st.get as never; },
  });
  await sleep(wait || ms * (script.length + 6)); w.stop();
  return { statuses, sessions, discovered, used };
}
const C1 = { port: 1111, token: 'a' }, C2 = { port: 2222, token: 'b' };
const S1 = { ok: true as const, status: 200, data: { myTeam: [], phase: 'BAN_PICK', v: 1 } };
const S2 = { ok: true as const, status: 200, data: { myTeam: [], phase: 'BAN_PICK', v: 2 } };
const NF = { ok: false as const, status: 404 };
const DEAD = { ok: false as const, status: 0 };

(async () => {
  let r = await run([{ discover: null, get: DEAD }]);
  assert.deepEqual(r.statuses, ['CLIENT_CLOSED']); assert.equal(r.sessions.length, 0); ok('cliente cerrado: estado CLIENT_CLOSED y sin sesión');

  r = await run([{ discover: C1, get: NF }, { discover: C1, get: NF }]);
  assert.deepEqual(r.statuses, ['IN_CLIENT']); ok('cliente abierto sin draft: IN_CLIENT (una sola notificación)');

  r = await run([{ discover: C1, get: S1 }, { discover: C1, get: S1 }, { discover: C1, get: S1 }, { discover: C1, get: S2 }, { discover: C1, get: S2 }]);
  assert.deepEqual(r.statuses, ['CHAMP_SELECT']); assert.equal(r.sessions.length, 2); ok('sesiones idénticas no se repiten; un cambio sí se notifica');

  r = await run([{ discover: C1, get: S1 }, { discover: C1, get: NF }]);
  assert.deepEqual(r.statuses, ['CHAMP_SELECT', 'IN_CLIENT']); assert.equal(r.sessions.at(-1), null); ok('dodge / fin del draft: la sesión se limpia (null)');

  r = await run([{ discover: C1, get: S1 }, { discover: C1, get: DEAD }, { discover: C1, get: DEAD }]);
  assert.equal(r.statuses.at(-1), 'CLIENT_CLOSED'); assert.equal(r.sessions.at(-1), null); ok('LoL se cierra a mitad de draft: se limpia la sesión y queda CLIENT_CLOSED');

  r = await run([{ discover: C1, get: S1 }, { discover: C2, get: { ok: false, status: 401 } }, { discover: C2, get: S1 }], 100, 3600);
  assert.ok(r.used.includes(1111)); assert.ok(r.discovered.some((c) => c?.port === 2222), 'vuelve a descubrir credenciales'); ok('token vencido / cliente reiniciado: redescubre credenciales y sigue');

  r = await run([{ discover: C1, get: 'throw' }, { discover: C1, get: S1 }, { discover: C1, get: S1 }], 10);
  assert.ok(r.statuses.includes('CHAMP_SELECT'), 'se recupera tras el error'); ok('un error inesperado no mata el sondeo (se reintenta)');

  {
    const statuses: LcuStatus[] = []; let calls = 0;
    const w = watchChampSelect((st) => statuses.push(st), () => {}, 100, undefined, undefined, undefined, {
      discover: async () => (++calls < 2 ? null : C1), get: async () => S1 as never,
    });
    await sleep(3700); w.stop();
    assert.equal(statuses[0], 'CLIENT_CLOSED'); assert.ok(statuses.includes('CHAMP_SELECT')); ok('LoL abre después que la app: la detecta sola');
  }

  {
    let discoverCalls = 0;
    const statuses: LcuStatus[] = [];
    const w = watchChampSelect((st) => statuses.push(st), () => {}, 10, undefined, undefined, undefined, {
      discover: async () => { discoverCalls++; return C1; },
      get: async () => ({ ok: false, status: 500 }) as never,
    });
    await sleep(160); w.stop();
    assert.equal(statuses.at(-1), 'CLIENT_CLOSED');
    assert.ok(discoverCalls <= 3, `esperado backoff tras 500 repetidos (no spam), discoverCalls=${discoverCalls}`);
    ok('fallos 500 repetidos aplican backoff y no saturan discovery');
  }
  console.log(`\n${n} pruebas del sondeo del cliente OK`);
  process.exit(0);
})();

import { discoveryDelayMs } from '../src/companion/lcuClient';
assert.equal(discoveryDelayMs(0), 3000);
assert.equal(discoveryDelayMs(3), 8000);
assert.equal(discoveryDelayMs(99), 15000, 'tope de 15 s con el cliente cerrado');
assert.equal(discoveryDelayMs(-1), 3000);
console.log('PASS  búsqueda del cliente: espaciado progresivo con el cliente cerrado (tope 15 s)');
