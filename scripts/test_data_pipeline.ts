/**
 * Contratos del pipeline de datos granulares con partidas SINTÉTICAS (formato Match-V5). Valida idempotencia, reanudación,
 * dedupe, no-reproceso, validación de integridad y que NO se inventa pick order. No es evidencia predictiva.
 */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import assert from 'node:assert/strict';
import { openCtx, runAll, discover, attachTimelines, normalize, buildFeatures, validate, manifest, readJsonl, FEATURE_VERSION } from './pipeline/pipeline';

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'dm-pipe-'));
const L = path.join(tmp, 'ladder'), T = path.join(tmp, 'timeline'), S = path.join(tmp, 'store');
const ROLES = ['TOP', 'JUNGLE', 'MIDDLE', 'BOTTOM', 'UTILITY'];
function match(i: number) {
  const parts = Array.from({ length: 10 }, (_, k) => ({ participantId: k + 1, puuid: `puuid-secret-${i}-${k}`, summonerName: 'Nombre', riotIdGameName: 'X', teamId: k < 5 ? 100 : 200, teamPosition: ROLES[k % 5], championId: 1 + k + (i % 7), championName: 'C' + (k + (i % 7)), win: (k < 5) === (i % 2 === 0),
    kills: k, deaths: 2, assists: 3, totalMinionsKilled: 100 + k, neutralMinionsKilled: 0, goldEarned: 9000 + k, champExperience: 9000, champLevel: 14, totalDamageDealtToChampions: 10000, item0: 3006, item1: 0, perks: { styles: [{ style: 8000, selections: [{ perk: 8005 }] }, { style: 8100, selections: [{ perk: 8139 }] }], statPerks: { offense: 5008 } }, challenges: { goldPerMinute: 380 }, summoner1Id: 4, summoner2Id: 14 }));
  return { metadata: { matchId: `LA2_${1000 + i}`, participants: parts.map((p) => p.puuid) }, info: { gameVersion: '16.24.1.1', queueId: 420, gameDuration: 1800, gameCreation: 1, gameEndTimestamp: 2, participants: parts, teams: [{ teamId: 100, win: i % 2 === 0, bans: [{ championId: 5, pickTurn: 1 }] }, { teamId: 200, win: i % 2 !== 0, bans: [{ championId: 6, pickTurn: 2 }] }] } };
}
function timeline(i: number) {
  return { metadata: { matchId: `LA2_${1000 + i}` }, info: { frameInterval: 60000, participants: [], frames: Array.from({ length: 27 }, (_, m) => ({ timestamp: m * 60000, participantFrames: Object.fromEntries(Array.from({ length: 10 }, (_, k) => [String(k + 1), { totalGold: 500 + m * 300 + (k < 5 ? 40 * m : 0), currentGold: 100, xp: m * 400, level: 1 + Math.floor(m / 2), minionsKilled: m * 7, jungleMinionsKilled: 0, position: { x: 1, y: 2 } }])), events: m === 3 ? [{ type: 'CHAMPION_KILL', timestamp: m * 60000 + 5, killerId: 1, victimId: 6, assistingParticipantIds: [2] }] : [] })) } };
}
fs.mkdirSync(path.join(L, 'LA2'), { recursive: true }); fs.mkdirSync(path.join(T, 'LA2'), { recursive: true });
for (let i = 0; i < 20; i++) fs.writeFileSync(path.join(L, 'LA2', `LA2_${1000 + i}.json`), JSON.stringify(match(i)));
for (let i = 0; i < 8; i++) fs.writeFileSync(path.join(T, 'LA2', `LA2_${1000 + i}.json`), JSON.stringify(timeline(i)));
// Formato compacto real de la caché de CI (TimelineSnap): 2 partidas más
for (let i = 12; i < 14; i++) fs.writeFileSync(path.join(T, 'LA2', `LA2_${1000 + i}.json`), JSON.stringify({ id: `LA2_${1000 + i}`, v: 2, s: Array.from({ length: 10 }, (_, k) => [1000 + (k < 5 ? 100 : 0), 2000, 50, 3000, 4000, 90, 5000, 6000, 130, 7000, 8000, 170, 9000, 9500, 210]), b: Array.from({ length: 10 }, () => [[60, 1055]]) }));
fs.writeFileSync(path.join(L, 'LA2', 'LA2_9999.json'), '{"metadata":{"matchId":"LA2_9999"},"info":{"partici'); // archivo cortado a medias

const quiet = () => {};
const ctx = openCtx(S, L, T, quiet);
let r = runAll(ctx);
assert.equal(r.v.matches, 20, '20 partidas válidas (la cortada se ignora)');
assert.equal(r.v.matchesWithTimeline, 10, '8 completos + 2 snapshots');
assert.equal(r.v.pickOrder.available, 0, 'pick order NO disponible: no se inventa');
assert.deepEqual(r.v.issues, {}, 'sin incidencias de integridad: ' + JSON.stringify(r.v.issues));
const id1 = r.mf.datasetId;
// PII: ningún puuid ni nombre en las capas publicables
for (const layer of ['raw', 'norm', 'features', 'core']) for (const f of fs.readdirSync(path.join(S, layer)).filter((x) => x.endsWith('.gz'))) for (const row of readJsonl(path.join(S, layer, f))) { const s = JSON.stringify(row); assert.ok(!/puuid-secret|summonerName|riotIdGameName/.test(s), `PII en ${layer}/${f}`); }
// diffs de línea: azul +40/min de oro de ventaja ⇒ a 10 min = 400
const lane = [...readJsonl(path.join(S, 'features', fs.readdirSync(path.join(S, 'features'))[0]))];
assert.ok(lane.length === 10 * 5 * 5, `lane_diffs=${lane.length}`); assert.equal(lane.find((x) => x.minute === 10)!.goldDiff, 400);

// Idempotencia: segunda ejecución = 0 trabajo y mismo datasetId
r = runAll(ctx); assert.equal(r.n.processed, 0, 'no reprocesa'); assert.equal(r.mf.datasetId, id1, 'dataset idéntico');
// Dedupe: reexponer los mismos archivos no duplica
assert.equal(discover(ctx).added, 0);
// Nueva partida: solo se agrega (sin descargar nada) y el dataset cambia
fs.writeFileSync(path.join(L, 'LA2', 'LA2_1020.json'), JSON.stringify(match(20)));
r = runAll(ctx); assert.equal(r.v.matches, 21); assert.notEqual(r.mf.datasetId, id1);
// Solo llega un timeline tardío: no se re-descarga la partida; solo se renormaliza
fs.writeFileSync(path.join(T, 'LA2', 'LA2_1010.json'), JSON.stringify(timeline(10)));
assert.equal(attachTimelines(ctx).attached, 1); r = runAll(ctx); assert.equal(r.v.matchesWithTimeline, 11);
// Solo cambia la versión de features: no se renormaliza
const normBefore = JSON.stringify(manifest(ctx).layers.norm);
ctx.db.prepare(`UPDATE matches SET featVersion=0`).run(); const n0 = normalize(ctx); assert.equal(n0.processed, 0, 'no renormaliza'); const f1 = buildFeatures(ctx); assert.ok((f1.matches ?? 0) >= 21);
assert.equal(JSON.stringify(manifest(ctx).layers.norm), normBefore, 'capa norm intacta');
assert.equal((ctx.db.prepare(`SELECT COUNT(*) c FROM matches WHERE featVersion=?`).get(FEATURE_VERSION) as any).c, 21);
// Reanudación tras fallo: archivo corrupto → FAILED, el resto sigue; al repararlo se recupera
const bad = path.join(L, 'LA2', 'LA2_1021.json'); fs.writeFileSync(bad, JSON.stringify(match(21)));
discover(ctx); fs.writeFileSync(path.join(S, 'rawstore', 'LA2_1021.json.gz'), 'basura'); r = runAll(ctx);
assert.equal((ctx.db.prepare(`SELECT state FROM matches WHERE matchId='LA2_1021'`).get() as any).state, 'FAILED'); assert.equal(r.v.matches, 21, 'las demás siguen intactas');
r = runAll(ctx); // la fuente sana repara la copia dañada
assert.equal((ctx.db.prepare(`SELECT state FROM matches WHERE matchId='LA2_1021'`).get() as any).state, 'VALIDATED');
assert.equal(r.v.matches, 22, 'recuperada tras reparar'); assert.equal((ctx.db.prepare(`SELECT state FROM matches WHERE matchId='LA2_1021'`).get() as any).state, 'VALIDATED');
// Validación detecta problemas reales: partida con cola no deseada y ganador inconsistente
const m22 = match(22); m22.info.queueId = 450; m22.info.participants[9].win = !m22.info.participants[9].win; fs.writeFileSync(path.join(L, 'LA2', 'LA2_1022.json'), JSON.stringify(m22));
r = runAll(ctx); assert.ok(r.v.issues.queue_not_solo === 1 && r.v.issues.inconsistent_winner === 1, JSON.stringify(r.v.issues));
fs.rmSync(tmp, { recursive: true, force: true });
console.log('test_data_pipeline: OK (datos SINTÉTICOS: valida contratos, no precisión predictiva)');
