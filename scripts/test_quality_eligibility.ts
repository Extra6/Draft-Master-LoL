/** Contratos de elegibilidad, timeline, bans y no-contaminación con partidas SINTÉTICAS (no evidencia predictiva). */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import assert from 'node:assert/strict';
import { openCtx, runAll, readJsonl, qualityRows } from './pipeline/pipeline';
import { assessBans, assessMatch, type QPart } from './pipeline/quality';
import { loadEligibleCore } from './research/eligible';
import { match, timeline } from './fixtures/synthetic';

// ---------- bans (unitarios) ----------
const parts: QPart[] = Array.from({ length: 10 }, (_, k) => ({ pid: k + 1, teamId: k < 5 ? 100 : 200, role: 'TOP', championId: 100 + k, win: k < 5, kills: 0, deaths: 0, assists: 0, cs: 0 }));
const mk = (teamId: number, n: number, off = 0) => Array.from({ length: n }, (_, i) => ({ teamId, championId: 1 + off + i, pickTurn: (teamId === 100 ? 0 : 5) + i + 1 }));
const m0 = { matchId: 'X' };
assert.equal(assessBans(m0, parts, [...mk(100, 5), ...mk(200, 5, 10)]).status, 'BANS_COMPLETE_10');
{ const b = [...mk(100, 5), ...mk(200, 5, 10)]; b[2].championId = -1; const r = assessBans(m0, parts, b); assert.equal(r.status, 'BANS_SLOTS_FULL_SOME_EMPTY', 'slot vacío ≠ partida corrupta'); assert.equal(r.real, 9); }
assert.equal(assessBans(m0, parts, [...mk(100, 5)]).status, 'BANS_INCOMPLETE', 'registros faltantes');
assert.equal(assessBans(m0, parts, []).status, 'BANS_INCOMPLETE');
{ const b = [...mk(100, 5), ...mk(200, 5, 10)]; b[3].championId = b[1].championId; assert.equal(assessBans(m0, parts, b).status, 'BANS_CORRUPT', 'ban duplicado dentro del equipo'); }
{ const b = [...mk(100, 5), ...mk(200, 5, 10)]; b[7].championId = b[1].championId; const r = assessBans(m0, parts, b); assert.equal(r.status, 'BANS_COMPLETE_10', 'mismo campeón baneado por ambos equipos es legítimo'); assert.ok(r.notes.includes('same_champion_banned_by_both_teams')); }
{ const b = [...mk(100, 5), ...mk(200, 5, 10)]; b[0].championId = 100; assert.equal(assessBans(m0, parts, b).status, 'BANS_CORRUPT', 'campeón baneado pero jugado'); }
{ const b = [...mk(100, 5), ...mk(200, 5, 10)]; b[0].championId = -7; assert.equal(assessBans(m0, parts, b).status, 'BANS_CORRUPT', 'id inválido'); }
{ const b = [...mk(100, 5), ...mk(200, 5, 10)]; b[3].teamId = 300; assert.equal(assessBans(m0, parts, b).status, 'BANS_CORRUPT', 'asociación de equipo errónea'); }
{ const b = [...mk(100, 6), ...mk(200, 4, 10)]; assert.notEqual(assessBans(m0, parts, b).status, 'BANS_COMPLETE_10', 'inconsistencia por equipo'); }
{ const b = [...mk(100, 5), ...mk(200, 5, 10)]; b[6].pickTurn = b[0].pickTurn; assert.equal(assessBans(m0, parts, b).status, 'BANS_CORRUPT', 'pickTurn repetido'); }
{ const b = [...mk(100, 5), ...mk(200, 5, 10)]; b[0].pickTurn = 7; b[6].pickTurn = 1; assert.equal(assessBans(m0, parts, b).status, 'BANS_CORRUPT', 'ban asociado al equipo equivocado según pickTurn'); }

// ---------- pipeline: cada caso sintético debe caer en su tier ----------
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'dm-qual-'));
const L = path.join(tmp, 'ladder'), T = path.join(tmp, 'timeline'), S = path.join(tmp, 'store');
fs.mkdirSync(path.join(L, 'LA2'), { recursive: true }); fs.mkdirSync(path.join(T, 'LA2'), { recursive: true });
const put = (id: number, m: any, tl?: any) => { fs.writeFileSync(path.join(L, 'LA2', `LA2_${1000 + id}.json`), JSON.stringify(m)); if (tl) fs.writeFileSync(path.join(T, 'LA2', `LA2_${1000 + id}.json`), JSON.stringify(tl)); };
const id = (n: number) => `LA2_${1000 + n}`;
const withBans = (m: any) => { m.info.teams[0].bans = Array.from({ length: 5 }, (_, i) => ({ championId: 900 + i, pickTurn: i + 1 })); m.info.teams[1].bans = Array.from({ length: 5 }, (_, i) => ({ championId: i < 4 ? 910 + i : -1, pickTurn: i + 6 })); return m; };
put(0, withBans(match(0)), timeline(0));                       // válida, timeline completo
put(1, match(1));                                              // sin timeline
{ const m = match(2); m.info.gameEndedInEarlySurrender = true; m.info.gameDuration = 200; put(2, m, timeline(2)); } // remake
{ const m = match(3); m.info.participants[4].timePlayed = 900; put(3, m, timeline(3)); }                            // abandono por timePlayed
{ const t = timeline(4) as any; for (const f of t.info.frames) f.participantFrames['3'].position = { x: 5, y: 5 }; put(4, match(4), t); } // sin movimiento (AFK en timeline)
{ const m = match(5); m.info.participants[1].teamPosition = 'TOP'; put(5, m, timeline(5)); }                        // rol ambiguo
{ const m = match(6); m.info.participants[9].win = !m.info.participants[9].win; put(6, m, timeline(6)); }           // corrupta: ganador inconsistente
{ const t = timeline(7) as any; t.info.frames = t.info.frames.slice(0, 11); put(7, match(7), t); }                   // timeline truncado
put(8, match(8), { id: id(8), v: 2, s: Array.from({ length: 10 }, (_, k) => [1000 + (k < 5 ? 100 : 0), 2000, 50, 3000, 4000, 90, 5000, 6000, 130, 7000, 8000, 170, 9000, 9500, 210]) }); // snapshot completo
{ const m = match(9); m.info.gameDuration = 1080; put(9, m, { id: id(9), v: 2, s: Array.from({ length: 10 }, () => null) }); }             // snapshot vacío (partida < 25 min)
{ const t = timeline(10) as any; for (const f of t.info.frames) for (const k of Object.keys(f.participantFrames)) f.participantFrames[k].xp = 0; put(10, match(10), t); } // xp sin información ⇒ no inventar
{ const m = match(11); m.info.gameDuration = 600; put(11, m, timeline(11)); }
const ctx = openCtx(S, L, T, () => {});
const r = runAll(ctx);
const Q = new Map([...qualityRows(ctx)].map((q) => [q.matchId, q]));
const reasons = (n: number) => Q.get(id(n))!.exclusionReasons;
assert.equal(Q.get(id(0))!.tier, 'A_VALID'); assert.equal(Q.get(id(0))!.qualityStatus, 'VALID_FULL'); assert.ok(Q.get(id(0))!.isCompetitiveValid);
assert.equal(Q.get(id(0))!.bansStatus, 'BANS_SLOTS_FULL_SOME_EMPTY'); assert.equal(Q.get(id(0))!.bansReal, 9);
assert.equal(Q.get(id(1))!.tier, 'B_REFERENCE'); assert.ok(reasons(1).includes('timeline_missing')); assert.equal(Q.get(id(1))!.qualityStatus, 'REFERENCE_NO_TIMELINE');
assert.ok(reasons(2).includes('remake_confirmed') && Q.get(id(2))!.exclusionCategories.includes('REMAKE_CONFIRMED') && Q.get(id(2))!.tier === 'X_EXCLUDED');
assert.ok(reasons(3).includes('afk_timePlayed_below_duration') && Q.get(id(3))!.exclusionCategories.includes('ABANDON_OR_AFK_EVIDENCE') && Q.get(id(3))!.tier === 'X_EXCLUDED');
assert.ok(reasons(4).includes('afk_timeline_inactivity') && Q.get(id(4))!.tier === 'X_EXCLUDED', JSON.stringify(Q.get(id(4))));
assert.ok(reasons(5).includes('roles_ambiguous') && Q.get(id(5))!.tier === 'X_EXCLUDED');
assert.ok(reasons(6).includes('winner_inconsistent') && Q.get(id(6))!.tier === 'X_EXCLUDED');
assert.equal(Q.get(id(7))!.timelineCompleteness, 'PARTIAL'); assert.equal(Q.get(id(7))!.tier, 'B_REFERENCE'); assert.ok(Q.get(id(7))!.timelineNotes.some((n) => n.startsWith('truncated')), 'timeline truncado ≠ partida corta');
assert.equal(Q.get(id(8))!.qualityStatus, 'REFERENCE_SNAPSHOT', 'timeline compacto = referencia, NUNCA válido'); assert.ok(!Q.get(id(8))!.isCompetitiveValid && Q.get(id(8))!.tier === 'B_REFERENCE');
assert.equal(Q.get(id(9))!.tier, 'B_REFERENCE', 'snapshot vacío en partida de 18 min: limitación del formato, recuperable con descarga completa'); assert.equal(Q.get(id(9))!.timelineRecoverable, true);
assert.equal(Q.get(id(11))!.tier, 'X_EXCLUDED', 'partida < 15 min sin flag de remake: no se puede probar un final normal'); assert.ok(reasons(11).includes('short_game_suspicious') && Q.get(id(11))!.exclusionCategories.includes('SHORT_GAME_SUSPICIOUS'));
assert.equal(Q.get(id(10))!.timelineCompleteness, 'PARTIAL', 'xp=0 no se interpola'); assert.equal(Q.get(id(10))!.tier, 'B_REFERENCE');
for (const q of Q.values()) assert.equal(q.validationVersion, 2);
// remake sólo con flag+duración corta; flag en partida larga = causa NO demostrada
{ const mm = { matchId: 'R', patch: '16.24', queueId: 420, durationSec: 1200, winTeam: 100, earlySurrender: true }; const q = assessMatch(mm, parts.map((p) => ({ ...p, role: ['TOP', 'JUNGLE', 'MID', 'ADC', 'SUPPORT'][p.pid % 5] })), [], null); assert.ok(q.exclusionReasons.includes('early_surrender_long_game_unexplained') && !q.exclusionReasons.includes('remake_confirmed')); }

// ---------- no contaminación: core/features ⊆ válidas; reference ⊆ B; exclusión consistente ----------
const coreIds = new Set<string>(); for (const f of fs.readdirSync(path.join(S, 'core'))) for (const x of readJsonl(path.join(S, 'core', f))) coreIds.add(x.matchId);
const refIds = new Set<string>(); for (const f of fs.readdirSync(path.join(S, 'reference'))) for (const x of readJsonl(path.join(S, 'reference', f))) refIds.add(x.matchId);
const laneIds = new Set<string>(); for (const f of fs.readdirSync(path.join(S, 'features'))) for (const x of readJsonl(path.join(S, 'features', f))) laneIds.add(x.matchId);
assert.deepEqual([...coreIds].sort(), [id(0)], 'core = sólo timeline COMPLETO y sin problemas');
assert.deepEqual([...refIds].sort(), [id(1), id(7), id(8), id(9), id(10)].sort(), 'reference = sólo B (incluye snapshot compacto)');
for (const x of laneIds) assert.ok(coreIds.has(x), `lane_diffs contaminado por ${x}`);
for (const x of coreIds) assert.ok(!refIds.has(x));
const eligible = loadEligibleCore(path.join(S, 'core')); assert.equal(eligible.length, 1);
assert.throws(() => loadEligibleCore(path.join(S, 'reference')), /Contaminación/, 'el cargador de entrenamiento rechaza filas no elegibles');
assert.equal(r.qq.tiers.A_VALID, 1);
// raw conserva todo (incluidas las excluidas)
const rawIds = new Set<string>(); for (const f of fs.readdirSync(path.join(S, 'raw')).filter((x) => x.startsWith('matches-'))) for (const x of readJsonl(path.join(S, 'raw', f))) rawIds.add(x.matchId);
assert.equal(rawIds.size, 12, 'raw histórico intacto');
// unitario: timeline corto legítimo de una partida de 16 min con frames completos NO es truncado
const short = assessMatch({ matchId: 'S', patch: '16.24', queueId: 420, durationSec: 960, winTeam: 100, earlySurrender: false }, parts.map((p) => ({ ...p, role: ['TOP', 'JUNGLE', 'MID', 'ADC', 'SUPPORT'][p.pid % 5] })), [], null);
assert.ok(short.exclusionReasons.includes('timeline_missing'));
fs.rmSync(tmp, { recursive: true, force: true });
console.log('test_quality_eligibility: OK (datos SINTÉTICOS: contratos de elegibilidad/bans/no-contaminación)');
