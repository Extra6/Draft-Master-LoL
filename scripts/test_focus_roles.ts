/**
 * Regresión del "Foco rol propio" (bans y picks) en TODOS los modos (Competitivo y Asistente Guiado).
 * Casos específicos: tablero vacío, tablero parcial con picks, y propiedad: el foco cambia el resultado.
 * Ejecutar: npx tsx scripts/test_focus_roles.ts
 */
import { DraftState, Role } from '../src/types';
import { recommendDecision } from '../src/engines/decision';
import { classifyUniversalRoleEvidence, getChampionRoleProfile, getRoleViabilityAssessment } from '../src/utils/championRoles';
import { openRolesOf } from '../src/engines/decision/draftModel';
import { proChampion, proRoles } from '../src/utils/proMeta';
import { OFFICIAL_173_CHAMPIONS } from '../src/utils/officialChampionsData';

let failed = 0;
const ok = (c: boolean, m: string) => { console.log(`${c ? 'PASS' : 'FAIL'}  ${m}`); if (!c) failed++; };
const ROLES: Role[] = ['TOP', 'JUNGLE', 'MID', 'ADC', 'SUPPORT'];
const slots = () => ROLES.map((role) => ({ championId: null as string | null, role, isAssigned: false }));
const empty = (): DraftState => ({ bluePicks: slots(), redPicks: slots(), blueBans: [], redBans: [], turnIndex: 0, playerSide: 'BLUE' } as DraftState);
const partial = (): DraftState => {
  const d = empty();
  d.blueBans = ['Zed', 'Yone', 'Aatrox']; d.redBans = ['Varus', 'Orianna', 'Ahri'];
  d.bluePicks[0] = { championId: 'Renekton', role: 'TOP', isAssigned: true } as any;
  d.redPicks[0] = { championId: 'Jax', role: 'TOP', isAssigned: true } as any;
  d.redPicks[2] = { championId: 'Syndra', role: 'MID', isAssigned: true } as any;
  d.turnIndex = 12; // primer ban de la segunda fase
  return d;
};

// Coherencia pro vs SoloQ (Tanda 4B): la ausencia de picks pro (<2%) NO debe bloquear un rol con
// evidencia sólida en SoloQ Diamante 4+ (≥30 partidas, ≥7% cuota propia, sin evidencia negativa),
// pero sigue dejando fuera de flex a los roles con <2% pro y sin evidencia suficiente de ladder.
{
  let checked = 0, violations: string[] = [];
  for (const c of OFFICIAL_173_CHAMPIONS) {
    const pc = proChampion(c.id);
    if (!pc || pc.effectiveGames < 30) continue;
    const prim = getChampionRoleProfile(c.id, c.tags).primaryRole;
    for (const role of ROLES) {
      if (role === prim) continue;
      const share = pc.roleShare[role] ?? 0;
      if (share >= 0.02) continue;
      const ev = classifyUniversalRoleEvidence(c.id, role, c.tags);
      if (ev.games >= 30 && ev.ownRoleShare >= 0.07 && ev.confidenceTier !== 'NEGATIVE_EVIDENCE') continue;
      checked++;
      const tier = getRoleViabilityAssessment(c.id, role, c.tags).tier;
      if (tier === 'VIABLE_FLEX' || tier === 'SITUATIONAL_FLEX') violations.push(`${c.id} ${role} (${(share * 100).toFixed(1)}% pro, ${ev.games.toFixed(1)} ladder) = ${tier}`);
    }
  }
  ok(violations.length === 0, `Ningún campeón con <2% pro y sin respaldo sólido en SoloQ es flex (${checked} casos)${violations.length ? ': ' + violations.slice(0, 8).join('; ') : ''}`);
  ok(getRoleViabilityAssessment('Varus', 'MID', []).tier === 'OFF_META_PLAYABLE' && getRoleViabilityAssessment('Karma', 'MID', []).tier === 'OFF_META_PLAYABLE', 'Varus MID y Karma MID quedan fuera de lo viable');
  for (const competitive of [true, false]) {
    const rep = recommendDecision(empty(), undefined, { preset: 'RAPIDO', competitiveMode: competitive, onlyRoles: ['MID'] } as any);
    const names = [rep.best, ...rep.alternatives].filter(Boolean).map((o) => o!.action.championId);
    const wrong = names.filter((id) => {
      const r = proRoles(id, 0);
      const sh = r?.find((x) => x.role === 'MID')?.share;
      if (sh === undefined || sh >= 0.02) return false;
      const ev = classifyUniversalRoleEvidence(id, 'MID');
      return !(ev.games >= 30 && ev.ownRoleShare >= 0.07 && ev.confidenceTier !== 'NEGATIVE_EVIDENCE');
    });
    ok(wrong.length === 0, `[${competitive ? 'competitivo' : 'guiado'}] foco MID no recomienda bans sin evidencia pro ni SoloQ en MID: ${wrong.join(',') || 'ok'} (${names.join(',')})`);
  }
}

for (const [label, board] of [['tablero vacío', empty], ['tablero parcial', partial]] as const) {
  for (const competitive of [true, false]) {
    const tops = new Map<Role, string[]>();
    for (const role of ROLES) {
      const rep = recommendDecision(board(), undefined, { preset: 'RAPIDO', competitiveMode: competitive, onlyRoles: [role] } as any);
      const list = [rep.best, ...rep.alternatives].filter(Boolean).map((o) => o!.championName);
      tops.set(role, list.slice(0, 5));
      const kind = rep.best?.action.kind;
      if (kind === 'BAN') {
        const viable = [rep.best, ...rep.alternatives].filter(Boolean).every((o) => getRoleViabilityAssessment(o!.action.championId, role, []).tier !== 'NON_VIABLE');
        ok(viable, `[${label} · ${competitive ? 'competitivo' : 'guiado'}] foco ${role}: todos los bans son viables en ${role}`);
      } else if (kind === 'PICK') {
        const open = openRolesOf(board(), rep.best!.action.side);
        ok(!rep.best!.action.role || [role, ...open.filter((r) => r !== role)].includes(rep.best!.action.role), `[${label}] foco ${role}: el pick es de un rol abierto`);
      }
    }
    const distinct = new Set([...tops.values()].map((l) => l.join(',')));
    ok(distinct.size >= 4, `[${label} · ${competitive ? 'competitivo' : 'guiado'}] el foco de rol cambia las recomendaciones (${distinct.size}/5 listas distintas)`);
    const all = recommendDecision(board(), undefined, { preset: 'RAPIDO', competitiveMode: competitive } as any);
    const allList = [all.best, ...all.alternatives].filter(Boolean).slice(0, 5).map((o) => o!.championName).join(',');
    ok([...tops.values()].some((l) => l.join(',') !== allList), `[${label} · ${competitive ? 'competitivo' : 'guiado'}] "Todos" no coincide con todos los focos`);
  }
}
console.log(failed ? `\n${failed} prueba(s) fallaron` : '\nTodas las pruebas de foco de rol pasaron');
process.exit(failed ? 1 : 0);
