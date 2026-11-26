import { parseExternalChampionStats, applyExternalStatsToPlayer } from '../src/teamPrep/externalImport';
import { evaluatePlayerChampionProfile } from '../src/teamPrep/poolIntelligence';
import { createBlankTeamProfile } from '../src/teamPrep/storage';

let failed = 0;
const assert = (c: boolean, m: string) => { console.log(`${c ? 'PASS' : 'FAIL'}  ${m}`); if (!c) failed++; };
const champs = [
  { id: 'Ziggs', name: 'Ziggs' }, { id: 'MonkeyKing', name: 'Wukong' }, { id: 'DrMundo', name: 'Dr. Mundo' },
  { id: 'Milio', name: 'Milio' }, { id: 'Velkoz', name: "Vel'Koz" }, { id: 'TwistedFate', name: 'Twisted Fate' },
];
const text = `Ziggs 8 5W 3L
Wukong, 10, 6, 4
Dr. Mundo 62% 13 games
Milio 4 games 4W 0L
Vel'Koz 3 1 2
Twisted Fate\t7\t4\t3
Inventado 5 3W 2L
Ziggs 2 0W 2L
Malformado 5 9W 9L`;
const { rows, rejected } = parseExternalChampionStats(text, champs);
const by = (id: string) => rows.find((r) => r.championId === id);
assert(by('Ziggs')?.games === 10 && by('Ziggs')?.wins === 5 && by('Ziggs')?.losses === 5, 'Mismo campeón repetido se suma');
assert(by('MonkeyKing')?.games === 10 && by('MonkeyKing')?.wins === 6, 'Resuelve por nombre visible (Wukong → MonkeyKing) y formato CSV');
assert(by('DrMundo')?.games === 13 && by('DrMundo')?.wins === 8, 'Winrate + partidas deriva victorias');
assert(by('Milio')?.losses === 0, 'Formato con etiquetas');
assert(by('Velkoz')?.games === 3 && by('TwistedFate')?.games === 7, 'Formato sin etiquetas y con tabs');
assert(rejected.length >= 2 && !by('Inventado' as any), 'Campeón desconocido / números incoherentes se rechazan, no se inventan');

const team = createBlankTeamProfile({ name: 'T', tag: 'T', sideType: 'OWN' });
const pl = team.roster[4];
pl.pool.push({ id: 'z', championId: 'Ziggs', primaryRole: 'SUPPORT', plausibleRoles: ['SUPPORT'], tier: 'COMFORT', isFlex: false, updatedAt: '2026-01-01', riotStats: { source: 'RIOT_API', syncedAt: '2026-01-01', games: 5, wins: 0, losses: 5, byRole: {} } });
const now = '2026-11-26T00:00:00.000Z';
const applied = applyExternalStatsToPlayer(pl, rows, 'op.gg', now);
const zig = applied.pool.find((e) => e.championId === 'Ziggs')!;
assert(zig.riotStats?.games === 5 && zig.externalStats?.games === 10 && zig.tier === 'COMFORT', 'Conserva Riot y tier; guarda la fuente externa aparte');
assert(applied.pool.length === 1 + rows.length - 1, 'Agrega los campeones nuevos al pool');
const prof = evaluatePlayerChampionProfile({ championId: 'Ziggs', role: 'SUPPORT', player: applied, entry: zig, localStats: null, totalPoolGames: 30, nowMs: Date.parse(now) });
assert(prof.gamesCount === 10, 'No duplica: usa el mayor entre Riot (5) y externa (10), no la suma (15)');
const mk = applied.pool.find((e) => e.championId === 'MonkeyKing')!;
const pm = evaluatePlayerChampionProfile({ championId: 'MonkeyKing', role: 'SUPPORT', player: applied, entry: mk, localStats: null, totalPoolGames: 30, nowMs: Date.parse(now) });
assert(pm.evidenceQuality !== 'VERIFIED_HIGH', 'Fuente externa no se presenta como evidencia verificada por Riot');
import { opggProfileUrl, opggMultisearchUrl } from '../src/teamPrep/opggLinks';
assert(opggProfileUrl('LA2', 'Zeet66', 'LAS') === 'https://op.gg/es/lol/summoners/las/Zeet66-LAS', 'Enlace de perfil op.gg se arma con región + nombre + tag');
assert(opggProfileUrl('LA2', 'Äware', 'LAS')?.endsWith('/las/%C3%84ware-LAS') === true, 'Enlace codifica caracteres especiales');
assert(
  opggMultisearchUrl('LA2', [{ gameName: 'Zeet66', tagLine: 'LAS' }, { gameName: 'Äware', tagLine: 'LAS' }]) ===
    'https://op.gg/es/lol/multisearch/las?summoners=Zeet66%23LAS%2C%2C%C3%84ware%23LAS',
  'Multisearch del equipo coincide con el formato de op.gg'
);
assert(opggProfileUrl('XX', 'a', 'b') === null, 'Región desconocida no genera enlace');
console.log(failed ? `\n${failed} fallaron` : '\nTodas las pruebas de importación externa pasaron');
process.exit(failed ? 1 : 0);
