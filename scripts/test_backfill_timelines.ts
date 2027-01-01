/** Contratos del backfill con un "Riot" simulado (sin red): estados, backoff, 404 confirmado, clave vencida, reanudación. */
import assert from 'node:assert/strict';
import { backfill, structuralStatus, type TLState } from './pipeline/backfill_timelines';
const tl = (dur: number, cut = false) => ({ info: { frameInterval: 60000, participants: [], frames: Array.from({ length: (cut ? 8 : Math.floor(dur / 60) + 1) }, (_, m) => ({ timestamp: m * 60000, participantFrames: Object.fromEntries(Array.from({ length: 10 }, (_, k) => [String(k + 1), { totalGold: 500 + m * 300, xp: m * 400, level: 1, minionsKilled: m * 7, jungleMinionsKilled: 0, position: { x: m, y: k } }])), events: m === 2 ? [{ type: 'CHAMPION_KILL', timestamp: 120000, killerId: 1, victimId: 6 }] : [] })) } });
const resp = (status: number, body: unknown = {}, h: Record<string, string> = {}) => new Response(JSON.stringify(body), { status, headers: h });
const ids = { ok: 'EUW1_1', cut: 'EUW1_2', nf: 'EUW1_3', t500: 'EUW1_4', r429: 'EUW1_5', bad: 'EUW1_6', na: 'NA1_7' };
const cands = Object.values(ids).map((matchId) => ({ matchId, durationSec: 1800 }));
let calls429 = 0; const seen: string[] = [];
const fetchFn = (async (url: string) => { const id = decodeURIComponent(url.split('/matches/')[1].split('/')[0]); seen.push(id);
  if (id === ids.ok) return resp(200, tl(1800)); if (id === ids.cut) return resp(200, tl(1800, true)); if (id === ids.nf) return resp(404);
  if (id === ids.t500) return resp(503); if (id === ids.r429) return calls429++ === 0 ? resp(429, {}, { 'retry-after': '1' }) : resp(200, tl(1800)); if (id === ids.bad) return resp(418);
  return resp(200, tl(1800)); }) as unknown as typeof fetch;
let clock = 1_000_000; const sleep = async (ms: number) => { clock += ms; };
const recs = new Map<string, TLState>(); const shards: string[] = [];
const run = (runId: string, extra: Partial<Parameters<typeof backfill>[0]> = {}) => backfill({ host: 'europe', candidates: cands, prev: recs, fetchFn, apiKey: 'k', runId, maxFetch: 100, maxMs: 1e12, rps: 100, now: () => clock, sleep, log: () => {}, onRecord: (s, t) => { recs.set(s.matchId, s); if (t) shards.push(s.matchId); }, ...extra });
const r1 = await run('run1');
assert.ok(!seen.includes(ids.na), 'solo procesa su host regional (Riot limita por host)');
assert.equal(recs.get(ids.ok)!.status, 'TL_COMPLETE'); assert.equal(recs.get(ids.cut)!.status, 'TL_INCOMPLETE'); assert.ok(recs.get(ids.cut)!.note!.includes('truncated'));
assert.equal(recs.get(ids.nf)!.status, 'TL_PENDING_RETRY', 'un 404 solo NO es definitivo'); assert.equal(recs.get(ids.t500)!.status, 'TL_TEMP_UNAVAILABLE', 'error temporal ≠ irrecuperable');
assert.equal(recs.get(ids.r429)!.status, 'TL_COMPLETE', '429 se reintenta con Retry-After'); assert.equal(recs.get(ids.bad)!.status, 'TL_DOWNLOAD_ERROR');
assert.equal(shards.length, 3, 'los datos de timelines incompletos también se conservan');
// Reanudación: lo completo no se vuelve a pedir; el 404 y los temporales esperan su backoff
seen.length = 0; const r2 = await run('run1b'); assert.ok(!seen.includes(ids.ok) && !seen.includes(ids.cut) && !seen.includes(ids.nf), 'respeta backoff y no repite'); void r1; void r2;
clock += 2 * 3600_000; seen.length = 0; await run('run2');
assert.equal(recs.get(ids.nf)!.status, 'TL_NOT_FOUND', 'segundo 404 en otra corrida confirma inexistencia');
assert.equal(recs.get(ids.t500)!.attempts, 2); assert.ok(!seen.includes(ids.ok));
// clave vencida: aborta sin marcar nada como irrecuperable
const recs2 = new Map<string, TLState>(); const bad = await backfill({ host: 'europe', candidates: [{ matchId: 'EUW1_9', durationSec: 1800 }], prev: recs2, fetchFn: (async () => resp(403)) as unknown as typeof fetch, apiKey: 'k', runId: 'x', maxFetch: 5, maxMs: 1e12, rps: 100, now: () => clock, sleep, log: () => {}, onRecord: (s) => recs2.set(s.matchId, s) });
assert.ok(bad.aborted && recs2.size === 0);
// estructural
assert.equal(structuralStatus({ v: 3, matchId: 'x', frameInterval: 60000, frames: [{ t: 0, p: [] }, { t: 60000, p: [] }], ev: [], pids: [] }, 1800).complete, false);
console.log('test_backfill_timelines: OK (Riot simulado: contratos de estados/reintentos, sin red)');
