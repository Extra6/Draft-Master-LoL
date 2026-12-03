/**
 * Consistencia shortlist / compare / recommend y recall de la búsqueda.
 * Ejecutar: npx tsx scripts/test_search_consistency.ts
 */
import { DraftSlot, DraftState, Role } from '../src/types';
import { compareCandidates, recommendDecision } from '../src/engines/decision';

let failed = 0;
const ok = (c: boolean, m: string) => { console.log(`${c ? 'PASS' : 'FAIL'}  ${m}`); if (!c) failed++; };
const roles: Role[] = ['TOP', 'JUNGLE', 'MID', 'ADC', 'SUPPORT'];
const empty = (): DraftSlot[] => roles.map(role => ({ championId: null, role, isAssigned: false }));
function mk(blue: [string, Role][], red: [string, Role][], bb: string[], rb: string[], turn: number): DraftState {
  const b = empty(), r = empty();
  blue.forEach(([id, role], i) => { const s = b.find(x => x.role === role)!; s.championId = id; s.isAssigned = true; s.pickNumber = i + 1; });
  red.forEach(([id, role], i) => { const s = r.find(x => x.role === role)!; s.championId = id; s.isAssigned = true; s.pickNumber = i + 1; });
  return { bluePicks: b, redPicks: r, blueBans: bb, redBans: rb, turnIndex: turn, playerSide: 'BLUE' } as DraftState;
}

// Estado de rotación temprana (R2) y estado de cierre (B5)
const early = mk([['Ornn', 'TOP']], [['Viego', 'JUNGLE']], ['Zed', 'Yone', 'Aatrox'], ['Syndra', 'Jax', 'Camille'], 8);
const late = mk([['Sejuani', 'JUNGLE'], ['Anivia', 'MID'], ['Sivir', 'ADC'], ['Janna', 'SUPPORT']],
  [['Malphite', 'TOP'], ['Vi', 'JUNGLE'], ['Viktor', 'MID'], ['Ashe', 'ADC']],
  ['Zed', 'Yone', 'Aatrox', 'Camille', 'Jax'], ['Syndra', 'Orianna', 'Ahri', 'Varus', 'Jinx'], 18);

// 1. Un candidato presente en recommend y en compare tiene el mismo valor (mismo problema, misma profundidad)
for (const [name, d] of [['rotación R2', early], ['cierre B5', late]] as const) {
  const rep = recommendDecision(d, undefined, { preset: 'EQUILIBRADO' });
  const top = rep.all.filter(o => !o.prunedEarly).slice(0, 3);
  const cmp = compareCandidates(d, top.map(o => o.action.championId), undefined, { preset: 'EQUILIBRADO' });
  const maxDiff = Math.max(...top.map(o => {
    const c = cmp.report.all.find(x => x.action.championId === o.action.championId && x.action.role === o.action.role && !x.prunedEarly);
    return c ? Math.abs(c.searchValue - o.searchValue) : 99;
  }));
  ok(maxDiff <= 0.75, `${name}: compare reproduce el valor de recommend (dif. máx ${maxDiff.toFixed(2)})`);
  ok(cmp.report.coverage.completedDepth === rep.coverage.completedDepth, `${name}: misma profundidad completada (${cmp.report.coverage.completedDepth}/${rep.coverage.completedDepth})`);
}

// 2. compare elige un rol confiable para cada campeón, no el de mayor puntaje incompatible
{
  const cmp = compareCandidates(early, ['Thresh', 'Trundle'], undefined, { preset: 'RAPIDO' });
  const bad = cmp.compared.filter(c => c.roleStanding && !['ESTABLECIDO', 'FLEX_VIABLE'].includes(c.roleStanding));
  const th = cmp.compared.find(c => c.action.championId === 'Thresh');
  ok(bad.length === 0 && th?.action.role === 'SUPPORT', `compare usa rol confiable (Thresh → ${th?.action.role})`);
}

// 3. Determinismo: mismo estado y configuración → mismo resultado, repetido
{
  const a = recommendDecision(late, undefined, { preset: 'EQUILIBRADO' });
  const b = recommendDecision(late, undefined, { preset: 'EQUILIBRADO' });
  ok(a.best?.championName === b.best?.championName && a.best?.searchValue === b.best?.searchValue && a.coverage.budgetStop === 'NINGUNO',
    `resultado determinista (${a.best?.championName}=${a.best?.searchValue}) sin cortar por tiempo`);
}

// 4. Recall: el cribado de valor inmediato recupera opciones fuertes que la shortlist sola omitía
//    (la propiedad es general; el ejemplo concreto depende de los roles y datos vigentes, por eso no se fija un campeón).
{
  const withScreen = recommendDecision(late, undefined, { preset: 'EQUILIBRADO' });
  const without = recommendDecision(late, undefined, { preset: 'EQUILIBRADO', overrides: { screenExtra: 0 } });
  const ids = (r: typeof withScreen) => new Set(r.all.filter(o => !o.prunedEarly).map(o => `${o.action.championId}@${o.action.role}`));
  const a = ids(withScreen), b = ids(without);
  const recovered = withScreen.all.filter(o => !o.prunedEarly && !b.has(`${o.action.championId}@${o.action.role}`));
  ok(recovered.length > 0, `el cribado incorpora a la búsqueda completa opciones que la shortlist omitía (${recovered.map(o => o.championName).join(', ')})`);
  ok(withScreen.best!.searchValue >= without.best!.searchValue,
    `la recomendación (${withScreen.best?.championName}=${withScreen.best?.searchValue}) no queda por debajo de la de la shortlist sola (${without.best?.championName}=${without.best?.searchValue})`);
  const top = recovered.sort((x, y) => y.searchValue - x.searchValue)[0];
  if (top) {
    const full = compareCandidates(late, [top.action.championId, without.best!.action.championId], undefined, { preset: 'EQUILIBRADO' });
    const t = full.compared.find(c => c.action.championId === top.action.championId)!;
    ok(Math.abs(t.searchValue - top.searchValue) <= 0.75, 'compare reproduce el valor de la opción recuperada por el cribado');
  }
}

console.log(failed ? `\n${failed} prueba(s) fallaron` : '\nTodas las pruebas de consistencia de búsqueda pasaron');
process.exit(failed ? 1 : 0);
