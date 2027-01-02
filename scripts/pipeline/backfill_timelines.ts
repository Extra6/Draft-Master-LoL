/**
 * Backfill reanudable de timelines completos vía Match-V5 (/lol/match/v5/matches/{id}/timeline) SOLO para las partidas que lo necesitan.
 * Entrada: índice de calidad (capa `quality`, una fila por partida). Candidatas: tier != X_EXCLUDED y timeline != S2_FULL.
 * Salida: shards `tlfull-<host>-<run>-<n>.jsonl.gz` (formato rico v3) + estado por partida `state-<host>.jsonl` (último registro gana).
 * Estados: TL_COMPLETE · TL_INCOMPLETE · TL_NOT_FOUND (2 × 404 en corridas distintas) · TL_TEMP_UNAVAILABLE · TL_DOWNLOAD_ERROR · TL_NORM_ERROR · TL_PENDING_RETRY.
 * Un error temporal (429/5xx/red) NUNCA marca irrecuperable. El límite de tasa de Riot es por clave y por host regional: se adapta a X-App-Rate-Limit.
 * Uso: RIOT_API_KEY=… npx tsx scripts/pipeline/backfill_timelines.ts --host americas --index q/ --state-dir st/ --out-dir out/ [--max-fetch N] [--max-minutes M] [--rps 0.8]
 */
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import crypto from 'node:crypto';
import { richFromRaw, type RichTimeline } from './timelineRich';

export type TLStatus = 'TL_COMPLETE' | 'TL_INCOMPLETE' | 'TL_NOT_FOUND' | 'TL_TEMP_UNAVAILABLE' | 'TL_DOWNLOAD_ERROR' | 'TL_NORM_ERROR' | 'TL_PENDING_RETRY';
export interface TLState { matchId: string; status: TLStatus; attempts: number; http?: number; nextAfter?: number; note?: string; updated: string; runId?: string }
export const HOST_OF: Record<string, string> = { NA1: 'americas', BR1: 'americas', LA1: 'americas', LA2: 'americas', KR: 'asia', JP1: 'asia', EUW1: 'europe', EUN1: 'europe', TR1: 'europe', RU: 'europe', ME1: 'europe', OC1: 'sea', PH2: 'sea', SG2: 'sea', TH2: 'sea', TW2: 'sea', VN2: 'sea' };
export const hostOfMatch = (id: string) => HOST_OF[id.split('_')[0]] ?? null;
const fnv = (s: string) => { let h = 2166136261; for (const c of s) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619) >>> 0; } return h; };

/** Verificación ESTRUCTURAL al descargar (el veredicto S2 final lo da la etapa quality con las estadísticas de la partida). */
export function structuralStatus(t: RichTimeline, durationSec: number): { complete: boolean; notes: string[] } {
  const notes: string[] = []; const fr = t.frames;
  if (fr.length < 2) notes.push('few_frames');
  else { const last = fr[fr.length - 1].t; if (last < durationSec * 1000 - 75_000) notes.push('truncated'); if (fr.length < Math.floor(durationSec / 60)) notes.push('frames_fewer_than_minutes'); if (fr.some((f) => f.p.some((x) => !x))) notes.push('participant_frame_missing'); }
  if (!t.ev.length) notes.push('no_events');
  return { complete: !notes.length, notes };
}

export interface BackfillOpts { host: string; candidates: { matchId: string; durationSec: number; prio?: number }[]; prev: Map<string, TLState>; fetchFn: typeof fetch; apiKey: string; runId: string; maxFetch: number; maxMs: number; rps: number; now?: () => number; sleep?: (ms: number) => Promise<void>; onRecord: (s: TLState, t: RichTimeline | null) => void; log?: (s: string) => void }
export async function backfill(o: BackfillOpts) {
  const now = o.now ?? Date.now; const sleep = o.sleep ?? ((ms: number) => new Promise<void>((r) => setTimeout(r, ms))); const log = o.log ?? console.log;
  const t0 = now(); let rps = o.rps; let fetched = 0; const counts: Record<string, number> = {}; let aborted: string | null = null; let lastAt = 0;
  const todo = o.candidates.filter((c) => hostOfMatch(c.matchId) === o.host).filter((c) => { const p = o.prev.get(c.matchId); return !p || !(p.status === 'TL_COMPLETE' || p.status === 'TL_INCOMPLETE' || p.status === 'TL_NOT_FOUND') && (p.nextAfter ?? 0) <= now(); })
    .sort((a, b) => (a.prio ?? 0) - (b.prio ?? 0) || fnv(a.matchId) - fnv(b.matchId)); // prio 0 = partidas de referencia (ganan elegibilidad); 1 = ya válidas S1 (mejoran a S2). Orden pseudoaleatorio determinista: cualquier prefijo es una muestra sin sesgo de parche/región
  for (const c of todo) {
    if (fetched >= o.maxFetch || now() - t0 > o.maxMs) break;
    const wait = lastAt + 1000 / rps - now(); if (wait > 0) await sleep(wait); lastAt = now();
    const prev = o.prev.get(c.matchId); const attempts = (prev?.attempts ?? 0) + 1; fetched++;
    const rec = (status: TLStatus, extra: Partial<TLState> = {}, t: RichTimeline | null = null) => { counts[status] = (counts[status] ?? 0) + 1; o.onRecord({ matchId: c.matchId, status, attempts, updated: new Date(now()).toISOString(), runId: o.runId, ...extra }, t); };
    let res: Response | null = null; let err = '';
    for (let a = 0; a < 4; a++) {
      try { res = await o.fetchFn(`https://${o.host}.api.riotgames.com/lol/match/v5/matches/${encodeURIComponent(c.matchId)}/timeline`, { headers: { 'X-Riot-Token': o.apiKey }, signal: AbortSignal.timeout(45_000) }); } catch (e) { err = String((e as Error).message); res = null; await sleep(1500 * (a + 1)); continue; }
      const lim = res.headers.get('x-app-rate-limit'); if (lim && a === 0 && fetched === 1) { const safe = Math.min(...lim.split(',').map((x) => { const [n, w] = x.split(':').map(Number); return n / w; })) * 0.9; if (Number.isFinite(safe) && safe > 0) rps = Math.min(o.rps > 0 ? Math.max(o.rps, safe) : safe, safe); }
      if (res.status === 429) { const ra = Number(res.headers.get('retry-after')) || 10; await sleep(Math.min(125, ra) * 1000 + 250); res = null; err = '429'; continue; }
      if (res.status >= 500) { await sleep(1500 * (a + 1)); err = String(res.status); res = null; continue; }
      break;
    }
    if (!res) { rec('TL_TEMP_UNAVAILABLE', { http: Number(err) || undefined, note: err.slice(0, 80), nextAfter: now() + Math.min(6 * 3600_000, 600_000 * 2 ** Math.min(attempts, 5)) }); continue; }
    if (res.status === 401 || res.status === 403) { aborted = `Riot rechazó la clave (${res.status}): clave vencida o sin permiso`; break; }
    if (res.status === 404) { if (prev?.status === 'TL_PENDING_RETRY' && prev.runId !== o.runId) rec('TL_NOT_FOUND', { http: 404 }); else rec('TL_PENDING_RETRY', { http: 404, note: 'primer 404; se confirma en otra corrida', nextAfter: now() + 3600_000 }); continue; }
    if (res.status !== 200) { rec('TL_DOWNLOAD_ERROR', { http: res.status, nextAfter: now() + 3600_000 }); continue; }
    let raw: any; try { raw = await res.json(); } catch { rec('TL_DOWNLOAD_ERROR', { http: 200, note: 'json inválido', nextAfter: now() + 3600_000 }); continue; }
    try {
      const t = richFromRaw(c.matchId, raw, (p) => (p ? crypto.createHash('sha256').update('dm-player:' + p).digest('hex').slice(0, 16) : null));
      if (!t) { rec('TL_NORM_ERROR', { http: 200, note: 'sin frames', nextAfter: now() + 86400_000 }); continue; }
      const st = structuralStatus(t, c.durationSec); rec(st.complete ? 'TL_COMPLETE' : 'TL_INCOMPLETE', { http: 200, note: st.notes.join(',') || undefined }, t);
    } catch (e) { rec('TL_NORM_ERROR', { http: 200, note: String((e as Error).message).slice(0, 80), nextAfter: now() + 86400_000 }); }
    if (fetched % 200 === 0) log(`[${o.host}] ${fetched} procesadas · ${JSON.stringify(counts)} · ${rps.toFixed(2)} req/s`);
  }
  return { fetched, counts, aborted, remaining: Math.max(0, todo.length - fetched), rps };
}

// ---------------- CLI ----------------
const readJsonlGz = (f: string) => zlib.gunzipSync(fs.readFileSync(f)).toString('utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l));
if (path.basename(process.argv[1] ?? '') === 'backfill_timelines.ts') {
  const arg = (n: string, d = '') => { const i = process.argv.indexOf(`--${n}`); return i > 0 ? process.argv[i + 1] : d; };
  const host = arg('host'), indexDir = arg('index'), stateDir = arg('state-dir'), outDir = arg('out-dir'); const key = process.env.RIOT_API_KEY;
  if (!host || !indexDir || !stateDir || !outDir) { console.error('faltan --host --index --state-dir --out-dir'); process.exit(2); }
  if (!key) { console.error('RIOT_API_KEY no definido (secreto del repositorio). No se descargó nada.'); process.exit(3); }
  fs.mkdirSync(stateDir, { recursive: true }); fs.mkdirSync(outDir, { recursive: true });
  const cands: { matchId: string; durationSec: number; prio?: number }[] = [];
  for (const f of fs.readdirSync(indexDir).filter((x) => x.startsWith('quality-'))) for (const q of readJsonlGz(path.join(indexDir, f))) if (q.tier !== 'X_EXCLUDED' && q.timelineCompleteness !== 'S2_FULL') cands.push({ matchId: q.matchId, durationSec: q.durationSec ?? 1800, prio: q.tier === 'A_VALID' ? 1 : 0 });
  const stateFile = path.join(stateDir, `state-${host}.jsonl`); const prev = new Map<string, TLState>();
  if (fs.existsSync(stateFile)) for (const l of fs.readFileSync(stateFile, 'utf8').split('\n')) if (l) { const s = JSON.parse(l) as TLState; prev.set(s.matchId, s); }
  const runId = process.env.GITHUB_RUN_ID ?? String(Date.now()); const shard: string[] = []; let n = 0; const out = fs.createWriteStream(stateFile, { flags: 'a' });
  const flush = () => { if (!shard.length) return; fs.writeFileSync(path.join(outDir, `tlfull-${host}-${runId}-${String(n++).padStart(3, '0')}.jsonl.gz`), zlib.gzipSync(shard.join('\n') + '\n', { level: 9 })); shard.length = 0; };
  const res = await backfill({ host, candidates: cands, prev, fetchFn: fetch, apiKey: key, runId, maxFetch: Number(arg('max-fetch', '100000')), maxMs: Number(arg('max-minutes', '300')) * 60_000, rps: Number(arg('rps', process.env.RIOT_RPS ?? '0.8')),
    onRecord: (s, t) => { out.write(JSON.stringify(s) + '\n'); if (t) { shard.push(JSON.stringify(t)); if (shard.length >= 1500) flush(); } } });
  flush(); out.end();
  console.log(JSON.stringify({ host, candidates: cands.filter((c) => hostOfMatch(c.matchId) === host).length, ...res }));
  if (res.aborted) { console.error(res.aborted); process.exit(4); }
}
