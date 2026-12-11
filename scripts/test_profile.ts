import assert from 'node:assert/strict';
import type { HistoryEntry } from '../src/companion/historyStore';
import { championPool, duoPartners, perfOverview, profileScore, radar, recentSummary, rolePreference, styleTags } from '../src/profile/profileStats';
import { loadRankHistory, rankValue, recordRank } from '../src/profile/rankHistory';
import { loadActiveProfile, loadRecentProfiles, parseRiotId, setActiveProfile } from '../src/profile/profileStore';

const mem = () => { const m = new Map<string, string>(); return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v) }; };
const mk = (i: number, o: Partial<HistoryEntry> = {}): HistoryEntry => ({ matchId: `LA2_${i}`, source: 'RIOT_MATCH_V5', ts: 1_000_000 - i * 1000, queueId: 420, win: i % 2 === 0, championId: 'Ahri', role: 'MID', opponentChampionId: null, kills: 6, deaths: 3, assists: 7, cs: 210, durationSec: 1800, gold: 12000, damage: 25000, vision: 30, wardsPlaced: 10, controlWards: 3, hasTimeline: true, ...o });

// resumen y forma
const es = Array.from({ length: 24 }, (_, i) => mk(i));
const rs = recentSummary(es, 20); assert.equal(rs.games, 20); assert.equal(rs.wins, 10); assert.equal(rs.kda, 4.3); assert.equal(rs.form.length, 15); assert.equal(rs.csPerMin, 7);
// roles y campeones
const mix = [...es.slice(0, 6), ...es.slice(6, 9).map((e) => ({ ...e, role: 'TOP' as const, championId: 'Riven' }))];
assert.equal(rolePreference(mix)[0].role, 'MID'); assert.equal(rolePreference(mix)[0].games, 6);
assert.equal(championPool(mix)[0].championId, 'Ahri'); assert.equal(championPool(mix, 'TOP')[0].championId, 'Riven');
// dúos: solo aliados, sin el propio jugador, mínimo 3 juntos
const withMates = es.slice(0, 5).map((e, i) => ({ ...e, card: { level: 18, items: [], spells: [4, 14] as [number, number], keystone: null, subStyle: null, kp: 0.6, soloKills: 1, multi: 0, turretTakedowns: 1, damageToObjectives: 5000, players: [{ champ: 'Ahri', name: 'Yo', puuid: 'me', ally: true, role: 'MID', win: e.win }, { champ: 'Lux', name: 'Tazzo', tag: 'LAS', puuid: i < 4 ? 'tz' : 'zz', ally: true, role: 'SUPPORT', win: e.win }, { champ: 'Zed', name: 'Rival', puuid: 'rv', ally: false, role: 'MID', win: !e.win }] } }));
const duos = duoPartners(withMates, 'me'); assert.equal(duos.length, 1); assert.equal(duos[0].name, 'Tazzo'); assert.equal(duos[0].games, 4); assert.equal(duos[0].winRate, 0.5);
// radar: referencia 50 = promedio del rol; sin referencia/muestra no se inventa
const base = (r: string) => (r === 'MID' ? { cspm: 7, dpm: 600, vpm: 1, d: 5, k: 6, a: 7 } : null);
const ax = radar(es, base); const farm = ax.find((a) => a.id === 'farm')!.value; assert.equal(farm, 50); // 210/30=7 cs/min = referencia
assert.equal(ax.find((a) => a.id === 'presence')!.value, null, 'sin tarjetas no hay presencia');
assert.equal(radar(es, () => null).every((a) => a.value === null || a.id === 'presence' || a.id === 'lane'), true);
assert.equal(profileScore(ax), 73, 'promedio de los 4 ejes con datos');
assert.equal(profileScore(ax.map((a, i) => (i > 1 ? { ...a, value: null } : a))), null, 'menos de 4 ejes con datos → sin puntaje');
const rich = es.map((e) => ({ ...e, vision: 60, card: withMates[0].card, analysis: { laneDiffAt14: 400 } as never }));
const ax2 = radar(rich, base); assert.ok(ax2.find((a) => a.id === 'vision')!.value! > 60); assert.ok(profileScore(ax2) !== null);
assert.ok(styleTags(rich, ax2).includes('visionFocused'));
assert.equal(styleTags(es.slice(0, 5), ax2).length, 0, 'menos de 8 partidas: sin etiquetas');
// rendimiento
const po = perfOverview(rich); assert.equal(po.gd14, 400); assert.equal(po.visionScore, 60); assert.equal(po.soloKills, 1);
// LP: escala y capturas solo si cambian
assert.ok(rankValue('GOLD', 'IV', 0) < rankValue('GOLD', 'I', 99) && rankValue('GOLD', 'I', 99) < rankValue('PLATINUM', 'IV', 0));
const st = mem(); const e = { queueType: 'RANKED_SOLO_5x5', tier: 'GOLD', rank: 'II', leaguePoints: 50, wins: 10, losses: 9 };
recordRank('p1', { solo: e, flex: null }, 1, st); recordRank('p1', { solo: e, flex: null }, 2, st); assert.equal(loadRankHistory('p1', st).length, 1, 'sin cambio no agrega');
recordRank('p1', { solo: { ...e, leaguePoints: 70, wins: 11 }, flex: null }, 3, st); assert.equal(loadRankHistory('p1', st).length, 2);
// perfiles
const ps = mem(); assert.equal(loadActiveProfile(ps), null);
setActiveProfile({ puuid: 'a', gameName: 'Zeet66', tagLine: 'LAS', region: 'LA2' }, ps); setActiveProfile({ puuid: 'b', gameName: 'X', tagLine: 'NA1', region: 'NA1' }, ps); setActiveProfile({ puuid: 'a', gameName: 'Zeet66', tagLine: 'LAS', region: 'LA2' }, ps);
assert.deepEqual(loadRecentProfiles(ps).map((p) => p.puuid), ['a', 'b']); assert.equal(loadActiveProfile(ps)!.puuid, 'a');
assert.deepEqual(parseRiotId(' Zeet66 #LAS '), { gameName: 'Zeet66', tagLine: 'LAS' }); assert.equal(parseRiotId('sinTag'), null); assert.equal(parseRiotId('a#'), null);
console.log('✓ perfil: resumen, roles, pool, dúos, radar vs Diamante 4+, estilo, LP y perfiles');
