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

export const NORM_VERSION = 1;
export const FEATURE_VERSION = 1;
export const SCHEMA = 'draftmaster-research/1';
export const MINUTES = [5, 10, 15, 20, 25] as const;
export type State = 'DISCOVERED' | 'DETAILS_FETCHED' | 'TIMELINE_FETCHED' | 'NORMALIZED' | 'FEATURES_BUILT' | 'AGGREGATED' | 'VALIDATED' | 'FAILED';

const sha256 = (b: Buffer | string) => crypto.createHash('sha256').update(b).digest('hex');
const playerKey = (puuid?: string) => (puuid ? sha256('dm-player:' + puuid).slice(0, 16) : null);
const PII = new Set(['puuid', 'summonerName', 'riotIdGameName', 'riotIdTagline', 'summonerId', 'profileIcon', 'summonerLevel']);
export const POSITIONS: Record<string, string> = { TOP: 'TOP', JUNGLE: 'JUNGLE', MIDDLE: 'MID', BOTTOM: 'ADC', UTILITY: 'SUPPORT' };

export interface Ctx { store: string; db: DatabaseSync; ladderDir: string; timelineDir: string; log: (s: string) => void }
export function openCtx(store: string, ladderDir = '.cache/ladder', timelineDir = '.cache/timeline', log = (s: string) => console.log(s)): Ctx {
  for (const d of ['raw', 'norm', 'features', 'core', 'manifests']) fs.mkdirSync(path.join(store, d), { recursive: true });
  const db = new DatabaseSync(path.join(store, 'state.sqlite'));
  db.exec(`CREATE TABLE IF NOT EXISTS matches (matchId TEXT PRIMARY KEY, region TEXT, state TEXT NOT NULL, rawPath TEXT, rawSha TEXT, tlPath TEXT, tlSha TEXT,
    normVersion INTEGER DEFAULT 0, featVersion INTEGER DEFAULT 0, patch TEXT, queueId INTEGER, error TEXT, attempts INTEGER DEFAULT 0, updated TEXT);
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
    timePlayed: p.timePlayed, gameWon: win };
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
      nm.write({ matchId: id, region: r.region, patch, gameVersion: info.gameVersion, queueId: info.queueId, gameMode: info.gameMode, gameCreation: info.gameCreation, gameStart: info.gameStartTimestamp, gameEnd: info.gameEndTimestamp, durationSec: info.gameDuration, winTeam, earlySurrender: !!info.gameEndedInEarlySurrender,
        pickOrderAvailable: false, pickOrderNote: 'Match-V5 no expone el orden de picks; solo el turno de los bans (pickTurn)', hasTimeline: !!r.tlPath, schema: SCHEMA });
      for (const p of info.participants) np.write(slimParticipant(p, id, patch, !!p.win));
      for (const t of info.teams ?? []) for (const b of t.bans ?? []) nb.write({ matchId: id, teamId: t.teamId, championId: b.championId, pickTurn: b.pickTurn });
      if (r.tlPath) {
        const tl = loadJson(r.tlPath); const frames = tl?.info?.frames;
        if (Array.isArray(tl?.s)) {
          // Formato compacto de la caché de CI (TimelineSnap v1/v2): oro/xp/cs en los minutos 5/10/15/20/25 + compras [seg, itemId] + habilidades. No hay frames completos.
          rawTl.write({ matchId: id, format: 'snapshot', v: tl.v ?? 1, s: tl.s, b: tl.b ?? null, k: tl.k ?? null });
          tl.s.forEach((row: number[] | null, idx: number) => { if (!row) return; MINUTES.forEach((min, j) => nf.write({ matchId: id, minute: min, ts: min * 60000, pid: idx + 1, gold: row[3 * j], currentGold: null, xp: row[3 * j + 1], level: null, cs: row[3 * j + 2], x: null, y: null, dmgChamps: null, source: 'snapshot' })); });
          (tl.b ?? []).forEach((buys: [number, number][], idx: number) => (buys ?? []).forEach(([sec, itemId]) => ne.write({ matchId: id, ts: sec * 1000, type: 'ITEM_PURCHASED', participantId: idx + 1, itemId, killerId: null, victimId: null, assists: null, monster: null, subType: null, teamId: null, laneType: null, x: null, y: null })));
        }
        if (Array.isArray(frames)) {
          rawTl.write({ matchId: id, info: { frameInterval: tl.info.frameInterval, frames: stripPII(frames), participants: (tl.info.participants ?? []).map((x: any) => ({ participantId: x.participantId, playerKey: playerKey(x.puuid) })) } });
          for (const [i, f] of frames.entries()) {
            for (const [pid, pf] of Object.entries<any>(f.participantFrames ?? {})) nf.write({ matchId: id, minute: Math.round((f.timestamp ?? i * 60000) / 60000), ts: f.timestamp, pid: Number(pid), gold: pf.totalGold, currentGold: pf.currentGold, xp: pf.xp, level: pf.level, cs: (pf.minionsKilled ?? 0) + (pf.jungleMinionsKilled ?? 0), x: pf.position?.x ?? null, y: pf.position?.y ?? null, dmgChamps: pf.damageStats?.totalDamageDoneToChampions ?? null });
            for (const e of f.events ?? []) if (['CHAMPION_KILL', 'ELITE_MONSTER_KILL', 'BUILDING_KILL', 'TURRET_PLATE_DESTROYED', 'ITEM_PURCHASED', 'WARD_PLACED', 'CHAMPION_SPECIAL_KILL', 'DRAGON_SOUL_GIVEN', 'GAME_END'].includes(e.type)) ne.write({ matchId: id, ts: e.timestamp, type: e.type, killerId: e.killerId ?? null, victimId: e.victimId ?? null, assists: e.assistingParticipantIds ?? null, participantId: e.participantId ?? null, itemId: e.itemId ?? null, monster: e.monsterType ?? null, subType: e.monsterSubType ?? e.killType ?? e.buildingType ?? null, teamId: e.teamId ?? e.killerTeamId ?? null, laneType: e.laneType ?? null, x: e.position?.x ?? null, y: e.position?.y ?? null });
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

// ---------- features (solo se recalcula si cambia FEATURE_VERSION o hay partidas nuevas) ----------
export function buildFeatures(ctx: Ctx, opts: { force?: boolean } = {}) {
  const pending = ctx.db.prepare(`SELECT COUNT(*) c FROM matches WHERE state='NORMALIZED' OR (state IN ('FEATURES_BUILT','AGGREGATED','VALIDATED') AND featVersion!=?)`).get(FEATURE_VERSION) as any;
  if (!pending.c && !opts.force) { ctx.log('features: nada que hacer (idempotente)'); return { matches: 0 }; }
  const normDir = path.join(ctx.store, 'norm'); clearLayer(ctx.store, 'features'); clearLayer(ctx.store, 'core');
  const parts = new Map<string, any[]>(); const frames = new Map<string, Map<string, any>>(); const matches = new Map<string, any>();
  const files = (pre: string) => fs.readdirSync(normDir).filter((f) => f.startsWith(pre + '-')).sort();
  for (const f of files('participants')) for (const p of readJsonl(path.join(normDir, f))) (parts.get(p.matchId) ?? parts.set(p.matchId, []).get(p.matchId)!).push(p);
  for (const f of files('matches')) for (const m of readJsonl(path.join(normDir, f))) matches.set(m.matchId, m);
  for (const f of files('timeline_frames')) for (const fr of readJsonl(path.join(normDir, f))) { if (!MINUTES.includes(fr.minute)) continue; (frames.get(fr.matchId) ?? frames.set(fr.matchId, new Map()).get(fr.matchId)!).set(`${fr.minute}|${fr.pid}`, fr); }
  const ld = new ShardWriter(path.join(ctx.store, 'features'), 'lane_diffs'), core = new ShardWriter(path.join(ctx.store, 'core'), 'drafts');
  let withLane = 0;
  for (const [id, ps] of [...parts.entries()].sort()) {
    const m = matches.get(id); if (!m) continue;
    const by = (team: number, role: string) => ps.find((p) => p.teamId === team && p.role === role);
    core.write({ matchId: id, patch: m.patch, queueId: m.queueId, durationSec: m.durationSec, winTeam: m.winTeam, pickOrderAvailable: false,
      blue: ['TOP', 'JUNGLE', 'MID', 'ADC', 'SUPPORT'].map((r) => by(100, r)?.championId ?? null), red: ['TOP', 'JUNGLE', 'MID', 'ADC', 'SUPPORT'].map((r) => by(200, r)?.championId ?? null),
      players: ps.map((p) => ({ k: p.playerKey, r: p.role, t: p.teamId, c: p.championId, w: p.win })) });
    const fr = frames.get(id); if (!fr) continue;
    for (const role of ['TOP', 'JUNGLE', 'MID', 'ADC', 'SUPPORT']) {
      const a = by(100, role), b = by(200, role); if (!a || !b) continue;
      for (const min of MINUTES) {
        const fa = fr.get(`${min}|${a.pid}`), fb = fr.get(`${min}|${b.pid}`); if (!fa || !fb) continue;
        ld.write({ matchId: id, patch: m.patch, role, minute: min, blueChamp: a.championId, redChamp: b.championId, goldDiff: fa.gold - fb.gold, xpDiff: fa.xp - fb.xp, csDiff: fa.cs - fb.cs, levelDiff: fa.level - fb.level, blueGold: fa.gold, redGold: fb.gold, blueWin: m.winTeam === 100 });
      }
      withLane++;
    }
  }
  ld.flush(); core.flush();
  ctx.db.prepare(`UPDATE matches SET state='FEATURES_BUILT', featVersion=?, updated=? WHERE state IN ('NORMALIZED','FEATURES_BUILT','AGGREGATED','VALIDATED')`).run(FEATURE_VERSION, now());
  ctx.log(`features: ${matches.size} partidas · ${withLane} líneas con timeline`);
  return { matches: matches.size, withLane };
}

// ---------- validación + cobertura + manifiesto ----------
export function validate(ctx: Ctx) {
  const dir = path.join(ctx.store, 'norm'); const issues: Record<string, number> = {}; const bump = (k: string) => (issues[k] = (issues[k] ?? 0) + 1);
  const seen = new Set<string>(); const ms = new Map<string, any>(); const cov: Record<string, { present: number; total: number }> = {};
  const track = (o: any, prefix: string) => { for (const [k, v] of Object.entries(o)) { const c = (cov[`${prefix}.${k}`] ??= { present: 0, total: 0 }); c.total++; if (v !== null && v !== undefined) c.present++; } };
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
  for (const l of ['raw', 'norm', 'features', 'core']) layers[l] = fs.readdirSync(path.join(ctx.store, l)).filter((f) => f.endsWith('.jsonl.gz')).sort().map((f) => { const b = fs.readFileSync(path.join(ctx.store, l, f)); return { file: f, bytes: b.length, sha256: sha256(b) }; });
  const rowCount = (l: string, pre: string) => layers[l].filter((x) => x.file.startsWith(pre + '-')).reduce((a, x) => a + [...readJsonl(path.join(ctx.store, l, x.file))].length, 0);
  const m = { schema: SCHEMA, generatedAt: now(), normVersion: NORM_VERSION, featureVersion: FEATURE_VERSION, rows: { matches: rowCount('norm', 'matches'), participants: rowCount('norm', 'participants'), bans: rowCount('norm', 'bans'), timeline_frames: rowCount('norm', 'timeline_frames'), timeline_events: rowCount('norm', 'timeline_events'), lane_diffs: rowCount('features', 'lane_diffs'), core_drafts: rowCount('core', 'drafts') }, layers,
    datasetId: sha256(Object.values(layers).flat().map((x) => x.sha256).join('')).slice(0, 16) };
  fs.writeFileSync(path.join(ctx.store, 'manifests', 'manifest.json'), JSON.stringify(m, null, 1) + '\n');
  ctx.log(`manifest: dataset ${m.datasetId} · ${JSON.stringify(m.rows)}`);
  return m;
}
export function runAll(ctx: Ctx) { discover(ctx); attachTimelines(ctx); retryFailed(ctx); const n = normalize(ctx); const f = buildFeatures(ctx); const v = validate(ctx); const mf = manifest(ctx); return { n, f, v, mf }; }
