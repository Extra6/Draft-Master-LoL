/**
 * Fuzz de Team Prep / Riot: fusiones de sincronización aleatorias (con solapamientos, caps y re-sincronizaciones)
 * y propiedades del pool, la maestría y el contexto del motor. Semilla fija.
 * Ejecutar: npx tsx scripts/fuzz_team_prep.ts [rondas]
 * Ojo: con las 40 rondas por defecto tarda más de 9 minutos; `npm test` usa 25 y la corrida rápida habitual es con ~10.
 */
import { createBlankTeamProfile, mergeRiotSyncIntoPlayer } from '../src/teamPrep/storage';
import { MATCH_LOG_CAP, IGNORED_IDS_CAP, getKnownRiotMatchIds } from '../src/teamPrep/riotLog';
import { computeMasteryProfile } from '../src/teamPrep/masteryProfile';
import { rankPoolEntries, splitPool } from '../src/teamPrep/poolDisplay';
import { buildTeamRoleProfiles } from '../src/teamPrep/poolIntelligence';
import { resolveRoster } from '../src/engines/decision/draftModel';
import type { RiotMatchLogEntry } from '../src/teamPrep/types';
import type { Role } from '../src/types';

const ROUNDS = Number(process.argv[2]) || 40;
let seed = 777;
const rnd = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296);
const ri = (n: number) => Math.floor(rnd() * n);
const pick = <T,>(a: T[]) => a[ri(a.length)];
const ROLES: Role[] = ['TOP', 'JUNGLE', 'MID', 'ADC', 'SUPPORT'];
const roster = resolveRoster();
const problems: string[] = [];
const bad = (c: string, m: string) => problems.push(`${c}: ${m}`);

const mkMatch = (i: number): RiotMatchLogEntry => ({
  matchId: `LA2_${i}`, endMs: 1_700_000_000_000 + (50_000 - i) * 60_000 + ri(5000),
  queueGroup: pick(['SOLO', 'FLEX', 'NORMAL'] as const), championId: pick(roster).id, role: rnd() < 0.1 ? null : pick(ROLES),
  win: rnd() < 0.5, kills: ri(15), deaths: ri(12), assists: ri(20), durationSec: 900 + ri(2400),
});

for (let g = 0; g < ROUNDS; g++) {
  const team = createBlankTeamProfile({ name: 'F', tag: 'F', sideType: 'OWN' });
  let player: any = { ...team.roster[ri(5)], riotAccount: { gameName: 'X', tagLine: 'LAS', region: 'LA2', status: 'LINKED', puuid: `P${g}`, matchLog: [], ignoredMatchIds: [] } };
  const universe = 200 + ri(2400);
  for (let step = 0; step < 1 + ri(7); step++) {
    const ctx = `g${g} paso${step}`;
    const n = ri(500);
    const ids = new Set<number>(); while (ids.size < n) ids.add(ri(universe)); // solapa con lo ya descargado
    const known = new Set(getKnownRiotMatchIds(player.riotAccount));
    const fresh = [...ids].map(mkMatch).filter((m) => !known.has(m.matchId));
    const masteries = Array.from({ length: ri(60) }, () => ({ championId: pick(roster).id, masteryLevel: 1 + ri(10), masteryPoints: ri(900000), lastPlayTime: rnd() < 0.2 ? null : new Date(Date.now() - ri(900) * 86400000).toISOString() }));
    try {
      player = mergeRiotSyncIntoPlayer(player, {
        account: { puuid: `P${g}`, gameName: 'X', tagLine: 'LAS', region: 'LA2' }, newMatches: fresh,
        ignoredMatchIds: Array.from({ length: ri(40) }, () => `LA2_x${ri(99999)}`), masteries, masteryHighlights: [], totalMasteryCount: masteries.length,
        masteryProfile: computeMasteryProfile(masteries.map((m) => m.masteryPoints)), backlogRemaining: 0, moreHistoryPossible: false, syncedAt: new Date().toISOString(),
      } as any);
    } catch (e: any) { bad(ctx, `merge lanzó: ${e?.message}`); break; }
    const acc = player.riotAccount;
    const log: RiotMatchLogEntry[] = acc.matchLog || [];
    if (new Set(log.map((m) => m.matchId)).size !== log.length) bad(ctx, 'matchLog con ids duplicados');
    if (log.length > MATCH_LOG_CAP) bad(ctx, `matchLog excede el tope (${log.length})`);
    if ((acc.ignoredMatchIds || []).length > IGNORED_IDS_CAP) bad(ctx, 'ignoredMatchIds excede el tope');
    if (acc.analyzedMatchesCount !== log.length) bad(ctx, `analyzedMatchesCount ${acc.analyzedMatchesCount} ≠ registro ${log.length}`);
    for (let i = 1; i < log.length; i++) if (log[i - 1].endMs < log[i].endMs) { bad(ctx, 'matchLog no está ordenado de más reciente a más antiguo'); break; }
    const mp = acc.masteryProfile;
    if (mp && (mp.relevant > mp.withPoints || mp.relevantSharePct < 0 || mp.relevantSharePct > 100)) bad(ctx, `masteryProfile inconsistente ${JSON.stringify(mp)}`);
    // pool: partidas por campeón ≤ partidas del registro de ese campeón; sin duplicados de campeón+rol
    const byChamp = new Map<string, number>(); for (const m of log) byChamp.set(m.championId.toLowerCase(), (byChamp.get(m.championId.toLowerCase()) || 0) + 1);
    const seen = new Set<string>();
    for (const e of player.pool) {
      const games = e.riotStats?.games ?? 0;
      if (games > (byChamp.get(e.championId.toLowerCase()) || 0)) bad(ctx, `${e.championId}: ${games} partidas en pool > ${byChamp.get(e.championId.toLowerCase()) || 0} en el registro`);
      if (e.riotStats && e.riotStats.wins + e.riotStats.losses !== e.riotStats.games) bad(ctx, `${e.championId}: wins+losses ≠ games`);
      const k = `${e.championId.toLowerCase()}|${e.primaryRole}`; if (seen.has(k)) bad(ctx, `entrada duplicada ${k}`); seen.add(k);
    }
    // jerarquía visual: permutación sin pérdida y orden estable
    const ranked = rankPoolEntries(player.pool, acc.masteries);
    if (ranked.length !== player.pool.length || ranked.some((r) => !Number.isFinite(r.score))) bad(ctx, 'rankPoolEntries pierde entradas o produce NaN');
    const lim = 1 + ri(10); const sp = splitPool(ranked, lim);
    if (sp.core.length + sp.secondary.length + sp.rest.length !== ranked.length) bad(ctx, 'splitPool no particiona');
    if (sp.core.length + sp.secondary.length > lim) bad(ctx, 'splitPool excede el límite visible');
  }
  // contexto del motor sobre el equipo: deltas acotados y finitos
  const t2 = createBlankTeamProfile({ name: 'T', tag: 'T', sideType: 'OWN' });
  for (const p of t2.roster) { p.flexPositions = rnd() < 0.5 ? [pick(ROLES)].filter((r) => r !== p.position) as Role[] : []; (p as any).pool = Array.from({ length: ri(12) }, (_, i) => ({ id: `e${i}`, championId: pick(roster).id, primaryRole: p.position, plausibleRoles: [p.position], tier: pick(['SIGNATURE', 'COMFORT', 'FLEX', 'SITUATIONAL', 'LEARNING'] as const), isFlex: false, updatedAt: new Date().toISOString(), riotStats: rnd() < 0.7 ? { source: 'RIOT_API', syncedAt: new Date().toISOString(), lastPlayedAt: new Date(Date.now() - ri(400) * 86400000).toISOString(), games: 1 + ri(60), wins: 0, losses: 0, byRole: {} } : null })); for (const e of (p as any).pool) if (e.riotStats) { e.riotStats.wins = ri(e.riotStats.games + 1); e.riotStats.losses = e.riotStats.games - e.riotStats.wins; } }
  const prof = buildTeamRoleProfiles(t2, [], Date.now(), { masteryAware: true });
  for (const r of ROLES) for (const x of prof.topByRole[r]) if (!Number.isFinite(x.prepDelta) || x.prepDelta < -1.2 - 1e-9 || x.prepDelta > 2.4 + 1e-9) bad(`g${g} ${r}`, `prepDelta fuera de [-1.2, 2.4]: ${x.prepDelta}`);
}
console.log(problems.length ? `${problems.length} problema(s):\n` + [...new Set(problems)].slice(0, 30).join('\n') : `Fuzz Team Prep OK (${ROUNDS} cuentas aleatorias)`);
process.exit(problems.length ? 1 : 0);
