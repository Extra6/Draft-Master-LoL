/**
 * Pipeline granular, persistente e idempotente de partidas Match-V5 + Timeline.
 * Capas (directorio --store, por defecto .cache/research):
 *   raw/       partidas y timelines crudos (JSONL.gz, sin PII: puuid → playerKey)      [Release assets]
 *   norm/      matches, participants, bans, timeline_frames, timeline_events           [Release assets]
 *   features/  lane_diffs (oro/xp/cs vs rival de línea a 5/10/15/20/25 min) + early    [rama research-data]
 *   core/      subconjunto delgado para investigar sin descargar todo                   [rama research-data]
 *   state.sqlite  estado por partida (DISCOVERED → … → VALIDATED/FAILED) + versiones
 *   manifests/ conteos, sha256, cobertura de campos, procedencia
 * Reglas: dedupe por matchId; no se re-descarga/re-procesa lo ya hecho; si solo cambia FEATURE_VERSION solo se recalculan features.
 * NUNCA se inventa pick order: Match-V5 solo expone el turno de los BANS (pickTurn); el orden de picks queda `null` (no disponible).
 */
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import crypto from 'node:crypto';
import { DatabaseSync } from 'node:sqlite';
import { richFromRaw, countsFromRich, type RichTimeline } from './timelineRich';
import { assessMatch, isMainEligible, VALIDATION_VERSION, type Quality, type QBan, type QMatch, type QPart, type QTimeline } from './quality';

export const NORM_VERSION = 2;
export const FEATURE_VERSION = 3;
export const SCHEMA = 'draftmaster-research/1';
export const MINUTES = [5, 10, 15, 20, 25] as const;
export type State = 'DISCOVERED' | 'DETAILS_FETCHED' | 'TIMELINE_FETCHED' | 'NORMALIZED' | 'FEATURES_BUILT' | 'AGGREGATED' | 'VALIDATED' | 'FAILED';

const sha256 = (b: Buffer | string) => crypto.createHash('sha256').update(b).digest('hex');
const playerKey = (puuid?: string) => (puuid ? sha256('dm-player:' + puuid).slice(0, 16) : null);
const PII = new Set(['puuid', 'summonerName', 'riotIdGameName', 'riotIdTagline', 'summonerId', 'profileIcon', 'summonerLevel']);
export const POSITIONS: Record<string, string> = { TOP: 'TOP', JUNGLE: 'JUNGLE', MIDDLE: 'MID', BOTTOM: 'ADC', UTILITY: 'SUPPORT' };

export interface Ctx { store: string; db: DatabaseSync; ladderDir: string; timelineDir: string; log: (s: string) => void }
export function openCtx(store: string, ladderDir = '.cache/ladder', timelineDir = '.cache/timeline', log = (s: string) => console.log(s)): Ctx {
  for (const d of ['raw', 'norm', 'features', 'core', 'reference', 'quality', 'manifests']) fs.mkdirSync(path.join(store, d), { recursive: true });
  const db = new DatabaseSync(path.join(store, 'state.sqlite'));
  db.exec(`CREATE TABLE IF NOT EXISTS matches (matchId TEXT PRIMARY KEY, region TEXT, state TEXT NOT NULL, rawPath TEXT, rawSha TEXT, tlPath TEXT, tlSha TEXT,
    normVersion INTEGER DEFAULT 0, featVersion INTEGER DEFAULT 0, patch TEXT, queueId INTEGER, error TEXT, attempts INTEGER DEFAULT 0, updated TEXT);
    CREATE TABLE IF NOT EXISTS meta (k TEXT PRIMARY KEY, v TEXT);
    CREATE TABLE IF NOT EXISTS runs (id INTEGER PRIMARY KEY AUTOINCREMENT, stage TEXT, startedAt TEXT, counts TEXT);`);
  return { store, db, ladderDir, timelineDir, log };
}
const now = () => new Date().toISOString();
const loadJson = (p: string) => JSON.parse((p.endsWith('.gz') ? zlib.gunzipSync(fs.readFileSync(p)) : fs.readFileSync(p)).toString('utf8'));
/** Copia comprimida al store propio: la caché de CI se poda (--prune) y no debe borrar el histórico granular. */
const keep = (store: string, layer: string, id: string, buf: Buffer) => { const d = path.join(store, layer); fs.mkdirSync(d, { recursive: true }); const f = path.join(d, `${id.replace(/[^A-Za-z0-9_]/g, '')}.json.gz`); if (!fs.existsSync(f)) fs.writeFileSync(f, zlib.gzipSync(buf, { level: 9 })); return f; };

// ---------- escritura por shards JSONL.gz (determinista, atómica) ----------
export class ShardWriter {
  private rows: string[] = []; private bytes = 0; private n = 0; readonly files: { file: string; rows: number; sha256: string }[] = [];
  constructor(private dir: string, private name: string, private maxBytes = 20 * 1024 * 1024) { fs.mkdirSync(dir, { recursive: true }); }
  write(o: unknown) { const l = JSON.stringify(o); this.rows.push(l); this.bytes += l.length; if (this.bytes >= this.maxBytes * 4) this.flush(); }
  flush() {
    if (!this.rows.length) return;
    const buf = zlib.gzipSync(Buffer.from(this.rows.join('\n') + '\n'), { level: 9, mtime: 0 } as never);
    const file = path.join(this.dir, `${this.name}-${String(this.n++).padStart(4, '0')}.jsonl.gz`);
    fs.writeFileSync(file + '.tmp', buf); fs.renameSync(file + '.tmp', file);
    this.files.push({ file: path.basename(file), rows: this.rows.length, sha256: sha256(buf) }); this.rows = []; this.bytes = 0;
  }
}
export function* readJsonl(file: string): Generator<any> { for (const l of zlib.gunzipSync(fs.readFileSync(file)).toString('utf8').split('\n')) if (l) yield JSON.parse(l); }
const clearLayer = (store: string, layer: string, prefix?: string) => { const d = path.join(store, layer); for (const f of fs.readdirSync(d)) if (!prefix || f.startsWith(prefix)) fs.rmSync(path.join(d, f), { force: true }); };

// ---------- etapa 1: descubrir (DISCOVERED / DETAILS_FETCHED) desde la caché de Match-V5 ----------
export function discover(ctx: Ctx) {
  const ins = ctx.db.prepare(`INSERT INTO matches (matchId, region, state, rawPath, rawSha, updated) VALUES (?,?,?,?,?,?) ON CONFLICT(matchId) DO NOTHING`);
  const find = ctx.db.prepare(`SELECT rawSha, state, rawPath FROM matches WHERE matchId=?`);
  const heal = ctx.db.prepare(`UPDATE matches SET state='DETAILS_FETCHED', rawSha=?, normVersion=0, error=NULL, updated=? WHERE matchId=?`);
  let added = 0, dup = 0, bad = 0;
  if (!fs.existsSync(ctx.ladderDir)) return { added, dup, bad };
  for (const region of fs.readdirSync(ctx.ladderDir)) {
    const dir = path.join(ctx.ladderDir, region); if (!fs.statSync(dir).isDirectory()) continue;
    for (const f of fs.readdirSync(dir).filter((x) => x.endsWith('.json')).sort()) {
      const p = path.join(dir, f);
      try {
        const buf = fs.readFileSync(p); const m = JSON.parse(buf.toString('utf8'));
        const id: string | undefined = m?.metadata?.matchId; if (!id || !m?.info?.participants) { bad++; continue; }
        const known = find.get(id) as any;
        if (known) { if (known.state === 'FAILED') { fs.rmSync(known.rawPath, { force: true }); keep(ctx.store, 'rawstore', id, buf); heal.run(sha256(buf), now(), id); } dup++; continue; } // FAILED + fuente sana ⇒ se repara sin re-descargar
        ins.run(id, region, 'DETAILS_FETCHED', keep(ctx.store, 'rawstore', id, buf), sha256(buf), now()); added++;
      } catch { bad++; }
    }
  }
  ctx.log(`discover: +${added} nuevas · ${dup} ya conocidas · ${bad} inválidas/cortadas`);
  return { added, dup, bad };
}
/** Asocia timelines existentes (solo marca; no re-descarga). */
export function attachTimelines(ctx: Ctx) {
  let n = 0; const upd = ctx.db.prepare(`UPDATE matches SET tlPath=?, tlSha=?, state=CASE WHEN state='DETAILS_FETCHED' THEN 'TIMELINE_FETCHED' ELSE state END, normVersion=0, updated=? WHERE matchId=? AND tlSha IS NULL`);
  if (!fs.existsSync(ctx.timelineDir)) return { attached: 0 };
  for (const region of fs.readdirSync(ctx.timelineDir)) {
    const dir = path.join(ctx.timelineDir, region); if (!fs.statSync(dir).isDirectory()) continue;
    for (const f of fs.readdirSync(dir).filter((x) => x.endsWith('.json'))) {
      const id = f.replace(/\.json$/, ''); const key = ctx.db.prepare(`SELECT 1 FROM matches WHERE matchId=?`).get(id);
      if (!key) continue; const p = path.join(dir, f);
      const tb = fs.readFileSync(p); const r = upd.run(keep(ctx.store, 'tlstore', id, tb), sha256(tb), now(), id); n += Number(r.changes);
    }
  }
  ctx.log(`attachTimelines: ${n} timelines asociados`);
  return { attached: n };
}

/** Importa timelines completos (formato rico v3, shards JSONL.gz del backfill) y reemplaza snapshots compactos. Idempotente por sha. */
export function importFullTimelines(ctx: Ctx, dir: string) {
  let n = 0, skipped = 0, unknown = 0; if (!dir || !fs.existsSync(dir)) return { imported: 0, skipped, unknown };
  const get = ctx.db.prepare(`SELECT tlSha FROM matches WHERE matchId=?`);
  const upd = ctx.db.prepare(`UPDATE matches SET tlPath=?, tlSha=?, state=CASE WHEN state IN ('DETAILS_FETCHED') THEN 'TIMELINE_FETCHED' ELSE state END, normVersion=0, updated=? WHERE matchId=?`);
  for (const f of fs.readdirSync(dir).filter((x) => /^tlfull-.*\.jsonl\.gz$/.test(x)).sort()) for (const t of readJsonl(path.join(dir, f))) {
    if (t?.v !== 3 || !t.matchId) continue; const cur = get.get(t.matchId) as any; if (!cur) { unknown++; continue; }
    const buf = Buffer.from(JSON.stringify(t)); const sh = 'full:' + sha256(buf); if (cur.tlSha === sh) { skipped++; continue; }
    const d = path.join(ctx.store, 'tlfull'); fs.mkdirSync(d, { recursive: true }); const fp = path.join(d, `${String(t.matchId).replace(/[^A-Za-z0-9_]/g, '')}.json.gz`); fs.writeFileSync(fp, zlib.gzipSync(buf, { level: 9 }));
    upd.run(fp, sh, now(), t.matchId); n++;
  }
  ctx.log(`importFull: ${n} timelines completos importados · ${skipped} ya presentes · ${unknown} sin partida`);
  return { imported: n, skipped, unknown };
}

/** Reintenta partidas FAILED (máx. 3 intentos) re-leyendo su archivo; reanuda tras fallos sin repetir descargas. */
export function retryFailed(ctx: Ctx) {
  const r = ctx.db.prepare(`UPDATE matches SET state='DETAILS_FETCHED', normVersion=0, updated=? WHERE state='FAILED' AND attempts<3`).run(now());
  if (Number(r.changes)) ctx.log(`retryFailed: ${r.changes} partidas reencoladas`);
  return Number(r.changes);
}
// ---------- normalización ----------
const slimParticipant = (p: any, matchId: string, patch: string | null, win: boolean) => {
  const per = p.perks ?? {}; const styles = per.styles ?? [];
  const pr: Record<string, unknown> = { matchId, patch, playerKey: playerKey(p.puuid), pid: p.participantId, teamId: p.teamId, role: POSITIONS[p.teamPosition] ?? null, individualPosition: p.individualPosition ?? null,
    championId: p.championId, championName: p.championName, win: !!p.win, champLevel: p.champLevel, kills: p.kills, deaths: p.deaths, assists: p.assists,
    cs: (p.totalMinionsKilled ?? 0) + (p.neutralMinionsKilled ?? 0), goldEarned: p.goldEarned, xp: p.champExperience ?? null,
    dmgChamps: p.totalDamageDealtToChampions, dmgTaken: p.totalDamageTaken, dmgObjectives: p.damageDealtToObjectives, dmgTurrets: p.damageDealtToTurrets,
    physDmg: p.physicalDamageDealtToChampions, magicDmg: p.magicDamageDealtToChampions, trueDmg: p.trueDamageDealtToChampions,
    visionScore: p.visionScore, wardsPlaced: p.wardsPlaced, wardsKilled: p.wardsKilled, controlWards: p.visionWardsBoughtInGame,
    items: [p.item0, p.item1, p.item2, p.item3, p.item4, p.item5, p.item6], spells: [p.summoner1Id, p.summoner2Id],
    keystone: styles[0]?.selections?.[0]?.perk ?? null, primaryStyle: styles[0]?.style ?? null, subStyle: styles[1]?.style ?? null,
    runes: styles.flatMap((s: any) => (s.selections ?? []).map((x: any) => x.perk)), statPerks: per.statPerks ?? null,
    goldPerMinute: p.challenges?.goldPerMinute ?? null, laneMinionsFirst10: p.challenges?.laneMinionsFirst10Minutes ?? null, soloKills: p.challenges?.soloKills ?? null,
    firstBlood: !!p.firstBloodKill, turretKills: p.turretKills, inhibitorKills: p.inhibitorKills, dragonKills: p.dragonKills, baronKills: p.baronKills,
    timePlayed: p.timePlayed, teamEarlySurrendered: p.teamEarlySurrendered ?? null, gameWon: win };
  return pr;
};
const stripPII = (o: any): any => { if (Array.isArray(o)) return o.map(stripPII); if (o && typeof o === 'object') { const r: any = {}; for (const [k, v] of Object.entries(o)) { if (k === 'puuid') r.playerKey = playerKey(v as string); else if (!PII.has(k)) r[k] = stripPII(v); } return r; } return o; };

export function normalize(ctx: Ctx, opts: { force?: boolean } = {}) {
  const rows = ctx.db.prepare(`SELECT matchId, region, rawPath, tlPath, state, normVersion FROM matches WHERE state!='FAILED' ORDER BY matchId`).all() as any[];
  const todo = rows.filter((r) => opts.force || r.normVersion !== NORM_VERSION || r.state === 'DETAILS_FETCHED' || r.state === 'TIMELINE_FETCHED');
  if (!todo.length && rows.length) { ctx.log('normalize: nada que hacer (idempotente)'); return { processed: 0, failed: 0 }; }
  // Las capas norm/raw se regeneran completas a partir de TODAS las filas conocidas (determinista), pero solo si hubo trabajo pendiente.
  clearLayer(ctx.store, 'raw'); clearLayer(ctx.store, 'norm');
  const raw = new ShardWriter(path.join(ctx.store, 'raw'), 'matches'), rawTl = new ShardWriter(path.join(ctx.store, 'raw'), 'timelines');
  const nm = new ShardWriter(path.join(ctx.store, 'norm'), 'matches'), np = new ShardWriter(path.join(ctx.store, 'norm'), 'participants'), nb = new ShardWriter(path.join(ctx.store, 'norm'), 'bans');
  const nf = new ShardWriter(path.join(ctx.store, 'norm'), 'timeline_frames'), ne = new ShardWriter(path.join(ctx.store, 'norm'), 'timeline_events');
  const ok = ctx.db.prepare(`UPDATE matches SET state='NORMALIZED', normVersion=?, patch=?, queueId=?, error=NULL, updated=? WHERE matchId=?`);
  const fail = ctx.db.prepare(`UPDATE matches SET state='FAILED', error=?, attempts=attempts+1, updated=? WHERE matchId=?`);
  let processed = 0, failed = 0;
  for (const r of rows) {
    try {
      const m = loadJson(r.rawPath); const info = m.info; const id = m.metadata.matchId;
      const patch = info.gameVersion ? info.gameVersion.split('.').slice(0, 2).join('.') : null;
      raw.write({ matchId: id, region: r.region, metadata: { matchId: id }, info: stripPII(info) });
      const winTeam = info.teams?.find((t: any) => t.win)?.teamId ?? info.participants.find((p: any) => p.win)?.teamId ?? null;
      nm.write({ matchId: id, region: r.region, patch, gameVersion: info.gameVersion, queueId: info.queueId, gameMode: info.gameMode, gameCreation: info.gameCreation, gameStart: info.gameStartTimestamp, gameEnd: info.gameEndTimestamp, durationSec: info.gameDuration, winTeam, earlySurrender: !!info.gameEndedInEarlySurrender, surrender: info.gameEndedInSurrender ?? null,
        pickOrderAvailable: false, pickOrderNote: 'Match-V5 no expone el orden de picks; solo el turno de los bans (pickTurn)', hasTimeline: !!r.tlPath, schema: SCHEMA });
      for (const p of info.participants) np.write(slimParticipant(p, id, patch, !!p.win));
      for (const t of info.teams ?? []) for (const b of t.bans ?? []) nb.write({ matchId: id, teamId: t.teamId, championId: b.championId, pickTurn: b.pickTurn });
      if (r.tlPath) {
        const tl = loadJson(r.tlPath);
        if (Array.isArray(tl?.s)) {
          // Formato compacto de la caché de CI (TimelineSnap v1/v2): oro/xp/cs en los minutos 5/10/15/20/25 + compras [seg, itemId] + habilidades. No hay frames completos.
          rawTl.write({ matchId: id, format: 'snapshot', v: tl.v ?? 1, s: tl.s, b: tl.b ?? null, k: tl.k ?? null });
          tl.s.forEach((row: number[] | null, idx: number) => { if (!row) return; MINUTES.forEach((min, j) => nf.write({ matchId: id, minute: min, ts: min * 60000, pid: idx + 1, gold: row[3 * j], currentGold: null, xp: row[3 * j + 1], level: null, cs: row[3 * j + 2], x: null, y: null, dmgChamps: null, source: 'snapshot' })); });
          (tl.b ?? []).forEach((buys: [number, number][], idx: number) => (buys ?? []).forEach(([sec, itemId]) => ne.write({ matchId: id, ts: sec * 1000, type: 'ITEM_PURCHASED', participantId: idx + 1, itemId, killerId: null, victimId: null, assists: null, monster: null, subType: null, teamId: null, laneType: null, x: null, y: null })));
        } else {
          const rich: RichTimeline | null = tl?.v === 3 ? tl : richFromRaw(id, tl, playerKey);
          if (rich) {
            rawTl.write(rich);
            for (const [i, f] of rich.frames.entries()) f.p.forEach((q, pi) => { if (!q) return; const nn = (x: number) => (Number.isFinite(x) ? x : null); nf.write({ matchId: id, minute: Math.round(f.t / 60000) || i, ts: f.t, pid: pi + 1, gold: q[0], currentGold: nn(q[8]), xp: nn(q[1]), level: nn(q[2]), cs: q[3], jungleCs: q[4], x: nn(q[6]), y: nn(q[7]), dmgChamps: nn(q[5]), source: 'full' }); });
            for (const e of rich.ev) ne.write({ matchId: id, ts: e.ts, type: e.type, killerId: e.killerId ?? null, victimId: e.victimId ?? null, assists: e.assists ?? null, participantId: e.participantId ?? null, itemId: e.itemId ?? null, monster: e.monster ?? null, subType: e.subType ?? null, teamId: e.teamId ?? null, laneType: e.laneType ?? null, x: e.x ?? null, y: e.y ?? null });
          }
        }
      }
      ok.run(NORM_VERSION, patch, info.queueId ?? null, now(), id); processed++;
    } catch (e) { fail.run(String((e as Error).message).slice(0, 300), now(), r.matchId); failed++; }
  }
  for (const w of [raw, rawTl, nm, np, nb, nf, ne]) w.flush();
  ctx.db.prepare(`INSERT INTO runs (stage, startedAt, counts) VALUES ('normalize', ?, ?)`).run(now(), JSON.stringify({ processed, failed }));
  ctx.log(`normalize: ${processed} partidas · ${failed} fallidas`);
  return { processed, failed };
}


// ---------- calidad: elegibilidad por partida (única puerta hacia core/features/reference) ----------
const loadNorm = (ctx: Ctx, pre: string) => fs.readdirSync(path.join(ctx.store, 'norm')).filter((f) => f.startsWith(pre + '-')).sort().map((f) => path.join(ctx.store, 'norm', f));
export function quality(ctx: Ctx) {
  const ms = new Map<string, QMatch>(); const parts = new Map<string, QPart[]>(); const bans = new Map<string, QBan[]>();
  for (const f of loadNorm(ctx, 'matches')) for (const m of readJsonl(f)) ms.set(m.matchId, { matchId: m.matchId, patch: m.patch, queueId: m.queueId, durationSec: m.durationSec, winTeam: m.winTeam, earlySurrender: !!m.earlySurrender, surrender: m.surrender ?? null });
  for (const f of loadNorm(ctx, 'participants')) for (const p of readJsonl(f)) (parts.get(p.matchId) ?? parts.set(p.matchId, []).get(p.matchId)!).push({ pid: p.pid, teamId: p.teamId, role: p.role, individualPosition: p.individualPosition, championId: p.championId, win: p.win, kills: p.kills, deaths: p.deaths, assists: p.assists, cs: p.cs, timePlayed: p.timePlayed, teamEarlySurrendered: p.teamEarlySurrendered ?? null });
  for (const f of loadNorm(ctx, 'bans')) for (const b of readJsonl(f)) (bans.get(b.matchId) ?? bans.set(b.matchId, []).get(b.matchId)!).push({ teamId: b.teamId, championId: b.championId, pickTurn: b.pickTurn });
  // timelines por partida, reconstruidos desde las filas normalizadas (snapshot o full). Memoria acotada: frames completos como filas planas
  // de números (11 por fila) y eventos reducidos en streaming a contadores (nunca se guardan los eventos).
  const snap = new Map<string, (number[] | null)[]>(); const fullRows = new Map<string, number[]>();
  const evc = new Map<string, { k: number[]; d: number[]; a: number[]; pu: number[]; n: number; end: number | null }>();
  for (const f of loadNorm(ctx, 'timeline_frames')) for (const r of readJsonl(f)) {
    if (r.source === 'snapshot') { const s = snap.get(r.matchId) ?? Array.from({ length: 10 }, () => null as number[] | null); snap.set(r.matchId, s); const row = (s[r.pid - 1] ??= []) as number[]; const j = [5, 10, 15, 20, 25].indexOf(r.minute); row[3 * j] = r.gold; row[3 * j + 1] = r.xp; row[3 * j + 2] = r.cs; }
    else { let a = fullRows.get(r.matchId); if (!a) fullRows.set(r.matchId, (a = [])); a.push(r.ts, r.pid, r.gold, r.xp ?? NaN, r.level ?? NaN, r.cs, r.jungleCs ?? NaN, r.dmgChamps ?? NaN, r.x ?? NaN, r.y ?? NaN, r.currentGold ?? NaN); }
  }
  for (const f of loadNorm(ctx, 'timeline_events')) for (const e of readJsonl(f)) {
    if (!fullRows.has(e.matchId)) continue;
    let c = evc.get(e.matchId); if (!c) evc.set(e.matchId, (c = { k: Array(10).fill(0), d: Array(10).fill(0), a: Array(10).fill(0), pu: Array(10).fill(0), n: 0, end: null }));
    c.n++;
    if (e.type === 'CHAMPION_KILL') { if (e.killerId >= 1 && e.killerId <= 10) c.k[e.killerId - 1]++; if (e.victimId >= 1 && e.victimId <= 10) c.d[e.victimId - 1]++; for (const x of e.assists ?? []) if (x >= 1 && x <= 10) c.a[x - 1]++; }
    else if (e.type === 'ITEM_PURCHASED' && e.participantId >= 1 && e.participantId <= 10) c.pu[e.participantId - 1]++;
    else if (e.type === 'GAME_END') c.end = e.ts;
  }
  const w2 = new ShardWriter(path.join(ctx.store, 'quality'), 'quality');
  const rep: any = { validationVersion: VALIDATION_VERSION, total: 0, tiers: {} as Record<string, number>, status: {} as Record<string, number>, timelineSpec: {} as Record<string, number>, exclusionReasons: {} as Record<string, number>, exclusionCategories: {} as Record<string, number>, bansByPatch: {} as Record<string, any>, bansRealPerTeam: {} as Record<string, number>, bansDuplicateWithinTeam: 0, bansSameChampionBothTeams: 0, bans10Total: 0, bansStatus: {} as Record<string, number>, bansRealDist: {} as Record<string, number>, timelineNotes: {} as Record<string, number>, timelineRecoverable: 0, byPatch: {} as Record<string, any>, byRole: {} as Record<string, any> };
  const inc = (o: Record<string, number>, k: string) => (o[k] = (o[k] ?? 0) + 1);
  const tlOf = (id: string): QTimeline | null => {
    const rows = fullRows.get(id);
    if (rows) {
      const byTs = new Map<number, (number[] | null)[]>();
      for (let i = 0; i < rows.length; i += 11) { const ts = rows[i], pid = rows[i + 1]; let fr = byTs.get(ts); if (!fr) byTs.set(ts, (fr = Array.from({ length: 10 }, () => null as number[] | null))); fr[pid - 1] = [rows[i + 2], rows[i + 3], rows[i + 4], rows[i + 5], rows[i + 6], rows[i + 7], rows[i + 8], rows[i + 9], rows[i + 10]]; }
      const frames = [...byTs.entries()].sort((a, b) => a[0] - b[0]).map(([t, p]) => ({ t, p }));
      fullRows.delete(id); const c = evc.get(id); evc.delete(id);
      return { kind: 'full', frames, frameInterval: frames.length > 1 ? frames[1].t - frames[0].t : 60000, kills: c?.k, deaths: c?.d, assists: c?.a, purchases: c?.pu, gameEndTs: c?.end ?? null, hasEvents: !!c && c.n > 0 };
    }
    if (snap.has(id)) return { kind: 'snapshot', s: snap.get(id)!.map((r) => (r && r.length === 15 && r.every((x) => x !== undefined) ? r : null)) };
    return null;
  };
  const roleRows = new Map<string, number>(); const bans10Valid: string[] = [];
  for (const [id, m] of ms) {
    const ps = (parts.get(id) ?? []).sort((a, b) => a.pid - b.pid);
    // un snapshot compacto sin filas (null) existe pero está vacío: se evalúa como PARTIAL, no como ausente
    let tl = tlOf(id); if (!tl && ctx.db.prepare(`SELECT tlPath FROM matches WHERE matchId=?`).get(id)) { const r = ctx.db.prepare(`SELECT tlPath FROM matches WHERE matchId=?`).get(id) as any; if (r?.tlPath) tl = { kind: 'snapshot', s: [] }; }
    const q = assessMatch(m, ps, bans.get(id) ?? [], tl);
    w2.write(q); rep.total++;
    inc(rep.tiers, q.tier); for (const c of q.exclusionCategories) inc(rep.exclusionCategories, c);
    { const bp = (rep.bansByPatch[m.patch ?? 'null'] ??= {}); inc(bp, q.bansStatus); const bs = bans.get(id) ?? []; for (const t of [100, 200]) { const k = `team${t}_real=${bs.filter((b) => b.teamId === t && b.championId > 0).length}`; inc(rep.bansRealPerTeam, k); } if (q.bansNotes.includes('duplicate_ban_within_team')) rep.bansDuplicateWithinTeam++; if (q.bansNotes.includes('same_champion_banned_by_both_teams')) rep.bansSameChampionBothTeams++; if (q.bansStatus === 'BANS_COMPLETE_10') { rep.bans10Total++; if (q.isCompetitiveValid) bans10Valid.push(id); } } inc(rep.status, q.qualityStatus); inc(rep.timelineSpec, q.timelineCompleteness); inc(rep.bansStatus, q.bansStatus); inc(rep.bansRealDist, String(q.bansReal));
    for (const r of q.exclusionReasons) inc(rep.exclusionReasons, r); for (const n of q.timelineNotes) inc(rep.timelineNotes, n.replace(/\d+/g, 'N')); if (q.timelineRecoverable) rep.timelineRecoverable++;
    const pp = (rep.byPatch[m.patch ?? 'null'] ??= { total: 0, valid: 0, snapshot: 0, partial: 0, none: 0 }); pp.total++; if (q.isCompetitiveValid) pp.valid++; if (q.timelineCompleteness === 'S1_SNAPSHOT') pp.snapshot++; else if (q.timelineCompleteness === 'PARTIAL') pp.partial++; else if (q.timelineCompleteness === 'NONE') pp.none++;
    for (const p of ps) { const rr = (rep.byRole[p.role ?? 'null'] ??= { slots: 0, validSlots: 0 }); rr.slots++; if (q.isCompetitiveValid) rr.validSlots++; }
    void roleRows;
  }
  w2.flush();
  const sha = crypto.createHash('sha256'); for (const f of w2.files) sha.update(f.sha256); const h = sha.digest('hex');
  const prev = (ctx.db.prepare(`SELECT v FROM meta WHERE k='qualityHash'`).get() as any)?.v;
  ctx.db.prepare(`INSERT INTO meta (k,v) VALUES ('qualityHash',?) ON CONFLICT(k) DO UPDATE SET v=excluded.v`).run(h);
  rep.qualityHash = h; rep.generatedAt = now(); rep.bans10Valid = bans10Valid.length;
  fs.writeFileSync(path.join(ctx.store, 'manifests', 'cohort_bans_complete_10.json'), JSON.stringify({ criteria: 'partida con aval competitivo (tier A_VALID) y BANS_COMPLETE_10: 5 slots por equipo (pickTurn 1–5 / 6–10), los 10 con championId > 0, sin duplicados dentro del equipo y sin campeón baneado que haya sido elegido. Un campeón baneado por ambos equipos es legítimo.', validationVersion: VALIDATION_VERSION, n: bans10Valid.length, matchIds: bans10Valid }) + '\n');
  fs.writeFileSync(path.join(ctx.store, 'manifests', 'quality.json'), JSON.stringify(rep, null, 1) + '\n');
  ctx.log(`quality: ${rep.total} partidas · tiers ${JSON.stringify(rep.tiers)} · timeline ${JSON.stringify(rep.timelineSpec)}`);
  return { ...rep, changed: h !== prev };
}
export function* qualityRows(ctx: Ctx): Generator<Quality> { const d = path.join(ctx.store, 'quality'); for (const f of fs.readdirSync(d).filter((x) => x.startsWith('quality-')).sort()) yield* readJsonl(path.join(d, f)); }

// ---------- features (solo se recalcula si cambia FEATURE_VERSION o hay partidas nuevas) ----------
export function buildFeatures(ctx: Ctx, opts: { force?: boolean } = {}) {
  const qh = (ctx.db.prepare(`SELECT v FROM meta WHERE k='qualityHash'`).get() as any)?.v ?? null; const fh = (ctx.db.prepare(`SELECT v FROM meta WHERE k='featQualityHash'`).get() as any)?.v ?? null;
  if (qh !== fh) opts = { ...opts, force: true };
  const pending = ctx.db.prepare(`SELECT COUNT(*) c FROM matches WHERE state='NORMALIZED' OR (state IN ('FEATURES_BUILT','AGGREGATED','VALIDATED') AND featVersion!=?)`).get(FEATURE_VERSION) as any;
  if (!pending.c && !opts.force) { ctx.log('features: nada que hacer (idempotente)'); return { matches: 0 }; }
  const normDir = path.join(ctx.store, 'norm'); clearLayer(ctx.store, 'features'); clearLayer(ctx.store, 'core'); clearLayer(ctx.store, 'reference');
  const qmap = new Map<string, Quality>(); for (const q of qualityRows(ctx)) qmap.set(q.matchId, q);
  const parts = new Map<string, any[]>(); const frames = new Map<string, Map<string, any>>(); const matches = new Map<string, any>();
  const files = (pre: string) => fs.readdirSync(normDir).filter((f) => f.startsWith(pre + '-')).sort();
  for (const f of files('participants')) for (const p of readJsonl(path.join(normDir, f))) (parts.get(p.matchId) ?? parts.set(p.matchId, []).get(p.matchId)!).push(p);
  for (const f of files('matches')) for (const m of readJsonl(path.join(normDir, f))) matches.set(m.matchId, m);
  for (const f of files('timeline_frames')) for (const fr of readJsonl(path.join(normDir, f))) { if (!MINUTES.includes(fr.minute)) continue; (frames.get(fr.matchId) ?? frames.set(fr.matchId, new Map()).get(fr.matchId)!).set(`${fr.minute}|${fr.pid}`, fr); }
  const pt = new ShardWriter(path.join(ctx.store, 'features'), 'player_timeline'), to = new ShardWriter(path.join(ctx.store, 'features'), 'team_objectives'); const mainTeams = new Map<string, Map<number, number>>(); const ptRows = new Map<string, any[]>();
  const ld = new ShardWriter(path.join(ctx.store, 'features'), 'lane_diffs'), core = new ShardWriter(path.join(ctx.store, 'core'), 'drafts'), ref = new ShardWriter(path.join(ctx.store, 'reference'), 'drafts');
  let withLane = 0;
  for (const [id, ps] of [...parts.entries()].sort()) {
    const m = matches.get(id); if (!m) continue;
    const q = qmap.get(id); if (!q) continue;
    const by = (team: number, role: string) => ps.find((p) => p.teamId === team && p.role === role);
    const row = { matchId: id, patch: m.patch, gameStart: m.gameStart ?? null, queueId: m.queueId, durationSec: m.durationSec, winTeam: m.winTeam, pickOrderAvailable: false,
      blue: ['TOP', 'JUNGLE', 'MID', 'ADC', 'SUPPORT'].map((r) => by(100, r)?.championId ?? null), red: ['TOP', 'JUNGLE', 'MID', 'ADC', 'SUPPORT'].map((r) => by(200, r)?.championId ?? null),
      players: ps.map((p) => ({ k: p.playerKey, r: p.role, t: p.teamId, c: p.championId, w: p.win })), tier: q.tier, timelineSpec: q.timelineCompleteness, bansStatus: q.bansStatus, qualityStatus: q.qualityStatus, exclusionReasons: q.exclusionReasons };
    if (q.tier === 'B_REFERENCE') { ref.write(row); continue; }
    if (!isMainEligible(q)) continue; // X_EXCLUDED: sólo queda en raw/norm/quality
    core.write(row);
    const fr = frames.get(id); if (!fr) continue;
    mainTeams.set(id, new Map(ps.map((p) => [p.pid, p.teamId] as [number, number])));
    ptRows.set(id, ps.map((p) => { const r: any = { matchId: id, patch: m.patch, pid: p.pid, teamId: p.teamId, role: p.role, championId: p.championId, win: p.win, playerKey: p.playerKey };
      for (const min of MINUTES) { const f = fr.get(`${min}|${p.pid}`); r[`gold${min}`] = f?.gold ?? null; r[`xp${min}`] = f?.xp ?? null; r[`level${min}`] = f?.level ?? null; r[`cs${min}`] = f?.cs ?? null; r[`jungleCs${min}`] = f?.jungleCs ?? null; r[`dmg${min}`] = f?.dmgChamps ?? null; }
      for (const t of [10, 15, 20]) { r[`kills${t}`] = 0; r[`deaths${t}`] = 0; r[`assists${t}`] = 0; } r.purchases15 = 0; r.teamKills15 = 0; return r; }));
    for (const role of ['TOP', 'JUNGLE', 'MID', 'ADC', 'SUPPORT']) {
      const a = by(100, role), b = by(200, role); if (!a || !b) continue;
      for (const min of MINUTES) {
        const fa = fr.get(`${min}|${a.pid}`), fb = fr.get(`${min}|${b.pid}`); if (!fa || !fb) continue;
        ld.write({ matchId: id, patch: m.patch, role, minute: min, blueChamp: a.championId, redChamp: b.championId, goldDiff: fa.gold - fb.gold, xpDiff: fa.xp - fb.xp, csDiff: fa.cs - fb.cs, levelDiff: fa.level - fb.level, blueGold: fa.gold, redGold: fb.gold, blueWin: m.winTeam === 100 });
      }
      withLane++;
    }
  }
  // eventos (streaming, sólo partidas del dataset principal). Objetivos atribuidos al equipo del asesino; si killerId=0 (súbdito) en estructuras, al contrario del dueño.
  const OBJ = ['dragons', 'heralds', 'grubs', 'barons', 'towers', 'plates', 'firstBloodTeam', 'firstTowerTeam']; const tobj = new Map<string, Map<number, any>>();
  const teamRec = (id: string, t: number) => { let mm = tobj.get(id); if (!mm) tobj.set(id, (mm = new Map())); let r = mm.get(t); if (!r) mm.set(t, (r = { matchId: id, teamId: t, kills15: 0, kills20: 0, kills25: 0, firstBlood: false, firstTower: false })); return r; };
  const seenFB = new Set<string>(), seenFT = new Set<string>(); const bump = (r: any, k: string) => (r[k] = (r[k] ?? 0) + 1);
  const evFiles = fs.readdirSync(normDir).filter((f) => f.startsWith('timeline_events-')).sort(); const evSorted: any[] = [];
  for (const f of evFiles) for (const e of readJsonl(path.join(normDir, f))) { if (!mainTeams.has(e.matchId)) continue; evSorted.push(e); if (evSorted.length >= 2_000_000) { processEv(evSorted.splice(0)); } }
  processEv(evSorted);
  function processEv(list: any[]) {
    list.sort((a, b) => (a.matchId < b.matchId ? -1 : a.matchId > b.matchId ? 1 : a.ts - b.ts));
    for (const e of list) {
      const tm = mainTeams.get(e.matchId)!; const min = e.ts / 60000; const rows = ptRows.get(e.matchId)!;
      if (e.type === 'ITEM_PURCHASED' && min <= 15 && tm.has(e.participantId)) rows[e.participantId - 1].purchases15++;
      else if (e.type === 'CHAMPION_KILL') {
        const kt = tm.get(e.killerId); const byPid = (pid: number) => rows.find((r) => r.pid === pid);
        for (const t of [10, 15, 20]) if (min <= t) { const k = byPid(e.killerId); if (k) k[`kills${t}`]++; const v = byPid(e.victimId); if (v) v[`deaths${t}`]++; for (const a of e.assists ?? []) { const x = byPid(a); if (x) x[`assists${t}`]++; } }
        if (kt) { for (const t of [15, 20, 25]) if (min <= t) bump(teamRec(e.matchId, kt), `kills${t}`); if (min <= 15) for (const r of rows) if (r.teamId === kt) r.teamKills15++; if (!seenFB.has(e.matchId)) { seenFB.add(e.matchId); teamRec(e.matchId, kt).firstBlood = true; } }
      } else if (e.type === 'ELITE_MONSTER_KILL') {
        const kt = tm.get(e.killerId) ?? e.teamId; if (kt !== 100 && kt !== 200) continue;
        const key = e.monster === 'DRAGON' ? 'dragons' : e.monster === 'RIFTHERALD' ? 'heralds' : e.monster === 'HORDE' ? 'grubs' : e.monster === 'BARON_NASHOR' ? 'barons' : null; if (!key) continue;
        const r = teamRec(e.matchId, kt); for (const t of [15, 20, 25]) if (min <= t) bump(r, `${key}${t}`);
      } else if (e.type === 'BUILDING_KILL' || e.type === 'TURRET_PLATE_DESTROYED') {
        const kt = tm.get(e.killerId) ?? (e.teamId === 100 ? 200 : e.teamId === 200 ? 100 : null); if (kt == null) continue;
        const isPlate = e.type === 'TURRET_PLATE_DESTROYED'; const key = isPlate ? 'plates' : 'towers'; if (!isPlate && e.subType && e.subType !== 'TOWER_BUILDING') continue;
        const r = teamRec(e.matchId, kt); for (const t of [15, 20, 25]) if (min <= t) bump(r, `${key}${t}`);
        if (!isPlate && !seenFT.has(e.matchId)) { seenFT.add(e.matchId); r.firstTower = true; }
      }
    }
  }
  for (const [id, rows] of [...ptRows.entries()].sort()) { for (const r of rows) pt.write(r); const mm = tobj.get(id); for (const t of [100, 200]) to.write({ matchId: id, ...teamRec(id, t), ...(mm ? {} : {}) }); }
  void OBJ;
  pt.flush(); to.flush();
  ld.flush(); core.flush(); ref.flush();
  ctx.db.prepare(`INSERT INTO meta (k,v) VALUES ('featQualityHash',?) ON CONFLICT(k) DO UPDATE SET v=excluded.v`).run(qh ?? '');
  ctx.db.prepare(`UPDATE matches SET state='FEATURES_BUILT', featVersion=?, updated=? WHERE state IN ('NORMALIZED','FEATURES_BUILT','AGGREGATED','VALIDATED')`).run(FEATURE_VERSION, now());
  ctx.log(`features: ${matches.size} partidas · ${withLane} líneas con timeline`);
  return { matches: matches.size, withLane };
}

// ---------- validación + cobertura + manifiesto ----------
export function validate(ctx: Ctx) {
  const dir = path.join(ctx.store, 'norm'); const issues: Record<string, number> = {}; const bump = (k: string) => (issues[k] = (issues[k] ?? 0) + 1);
  const seen = new Set<string>(); const ms = new Map<string, any>(); const cov: Record<string, { present: number; total: number }> = {};
  const track = (o: any, prefix: string) => { for (const [k, v] of Object.entries(o)) { const c = (cov[`${prefix}.${k}`] ??= { present: 0, total: 0 }); c.total++; if (v !== null && v !== undefined && !(k === 'hasTimeline' && v === false)) c.present++; } };
  const files = (pre: string) => fs.readdirSync(dir).filter((f) => f.startsWith(pre + '-')).sort();
  for (const f of files('matches')) for (const m of readJsonl(path.join(dir, f))) { if (seen.has(m.matchId)) bump('duplicate_match'); seen.add(m.matchId); ms.set(m.matchId, m); track(m, 'matches');
    if (m.queueId !== 420) bump('queue_not_solo'); if (!m.patch) bump('patch_missing'); if (!(m.durationSec > 0 && m.durationSec < 7200)) bump('duration_impossible'); if (m.winTeam !== 100 && m.winTeam !== 200) bump('winner_missing'); }
  const per = new Map<string, any[]>();
  for (const f of files('participants')) for (const p of readJsonl(path.join(dir, f))) { track(p, 'participants'); (per.get(p.matchId) ?? per.set(p.matchId, []).get(p.matchId)!).push(p);
    if (p.kills < 0 || p.deaths < 0 || p.cs < 0) bump('negative_value'); if (!p.role) bump('role_ambiguous'); }
  for (const [id, ps] of per) { if (!ms.has(id)) bump('participants_without_match'); if (ps.length !== 10) bump('participants_missing');
    for (const t of [100, 200]) { const roles = ps.filter((p) => p.teamId === t).map((p) => p.role); if (new Set(roles).size !== 5 || roles.includes(null)) bump('team_roles_incomplete'); }
    const w = ps.filter((p) => p.win).map((p) => p.teamId); if (new Set(w).size !== 1) bump('inconsistent_winner'); else if (ms.get(id) && ms.get(id).winTeam !== w[0]) bump('winner_mismatch_match_vs_participants'); }
  const tlIds = new Set<string>(); let frameRows = 0;
  for (const f of files('timeline_frames')) for (const fr of readJsonl(path.join(dir, f))) { frameRows++; tlIds.add(fr.matchId); if (fr.ts < 0 || fr.gold < 0) bump('timeline_impossible'); if (!ms.has(fr.matchId)) bump('timeline_without_match'); }
  for (const id of tlIds) { const m = ms.get(id); if (m && !m.hasTimeline) bump('timeline_flag_mismatch'); }
  const stateRows = ctx.db.prepare(`SELECT state, COUNT(*) c FROM matches GROUP BY state`).all() as any[];
  const coverage = Object.fromEntries(Object.entries(cov).map(([k, v]) => [k, { present: v.present, total: v.total, pct: +(100 * v.present / Math.max(1, v.total)).toFixed(2) }]));
  const report = { schema: SCHEMA, generatedAt: now(), normVersion: NORM_VERSION, featureVersion: FEATURE_VERSION, matches: ms.size, participants: [...per.values()].reduce((a, b) => a + b.length, 0), matchesWithTimeline: tlIds.size, timelineFrameRows: frameRows, states: Object.fromEntries(stateRows.map((r) => [r.state, r.c])), issues, coverage, pickOrder: { available: 0, total: ms.size, note: 'Match-V5 no expone el pick order; no se infiere de la posición de participantes.' } };
  const bad = Object.keys(issues).filter((k) => !['queue_not_solo'].includes(k)).length;
  if (!bad) ctx.db.prepare(`UPDATE matches SET state='VALIDATED', updated=? WHERE state IN ('FEATURES_BUILT','AGGREGATED')`).run(now());
  fs.writeFileSync(path.join(ctx.store, 'manifests', 'validation.json'), JSON.stringify(report, null, 1) + '\n');
  ctx.log(`validate: ${ms.size} partidas · incidencias ${JSON.stringify(issues)}`);
  return report;
}
export function manifest(ctx: Ctx) {
  const layers: Record<string, { file: string; bytes: number; sha256: string }[]> = {};
  for (const l of ['raw', 'norm', 'features', 'core', 'reference', 'quality']) layers[l] = fs.readdirSync(path.join(ctx.store, l)).filter((f) => f.endsWith('.jsonl.gz')).sort().map((f) => { const b = fs.readFileSync(path.join(ctx.store, l, f)); return { file: f, bytes: b.length, sha256: sha256(b) }; });
  const rowCount = (l: string, pre: string) => layers[l].filter((x) => x.file.startsWith(pre + '-')).reduce((a, x) => a + [...readJsonl(path.join(ctx.store, l, x.file))].length, 0);
  const m = { schema: SCHEMA, generatedAt: now(), normVersion: NORM_VERSION, featureVersion: FEATURE_VERSION, rows: { matches: rowCount('norm', 'matches'), participants: rowCount('norm', 'participants'), bans: rowCount('norm', 'bans'), timeline_frames: rowCount('norm', 'timeline_frames'), timeline_events: rowCount('norm', 'timeline_events'), lane_diffs: rowCount('features', 'lane_diffs'), player_timeline: rowCount('features', 'player_timeline'), team_objectives: rowCount('features', 'team_objectives'), core_drafts: rowCount('core', 'drafts'), reference_drafts: rowCount('reference', 'drafts'), quality: rowCount('quality', 'quality') }, layers,
    datasetId: sha256(Object.values(layers).flat().map((x) => x.sha256).join('')).slice(0, 16) };
  fs.writeFileSync(path.join(ctx.store, 'manifests', 'manifest.json'), JSON.stringify(m, null, 1) + '\n');
  ctx.log(`manifest: dataset ${m.datasetId} · ${JSON.stringify(m.rows)}`);
  return m;
}
export function runAll(ctx: Ctx, fullDir = '') { discover(ctx); attachTimelines(ctx); importFullTimelines(ctx, fullDir); retryFailed(ctx); const n = normalize(ctx); const qq = quality(ctx); const f = buildFeatures(ctx); const v = validate(ctx); const mf = manifest(ctx); return { n, qq, f, v, mf }; }
