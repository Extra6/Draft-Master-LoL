/**
 * Regresión del "Foco rol propio" (bans y picks) en TODOS los modos (Competitivo y Asistente Guiado).
 * Casos específicos: tablero vacío, tablero parcial con picks, y propiedad: el foco cambia el resultado.
 * Ejecutar: npx tsx scripts/test_focus_roles.ts
 */
import { DraftState, Role } from '../src/types';
import { recommendDecision } from '../src/engines/decision';
import { getRoleViabilityAssessment } from '../src/utils/championRoles';
import { openRolesOf } from '../src/engines/decision/draftModel';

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
