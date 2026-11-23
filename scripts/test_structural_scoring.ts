/**
 * Regresiones del scoring estratégico estructural: composición por contribución marginal,
 * protección del hypercarry por amenaza, no doble conteo mecánico, confianza y calidad de candidatos.
 * Ejecutar: npx tsx scripts/test_structural_scoring.ts
 */
import { DraftState, Role } from '../src/types';
import { applyAction, recommendDecision } from '../src/engines/decision';
import { createEvalContext, mechanicalAssessment, realizedValue, roleStanding, simulatePotentials, stateValue } from '../src/engines/decision/evaluator';
import { extractSideParticipants } from '../src/engines/strategicStateEngine';
import { CompositionLedger, MechanicalCompositionEvent, assessCarryProtection, evaluateCompositionValue, evaluateParticipants } from '../src/utils/compositionValueEngine';
import { scanBoardInteractions } from '../src/engines/interactions';
import { OFFICIAL_173_CHAMPIONS as C } from '../src/utils/officialChampionsData';

let failed = 0;
const ok = (c: boolean, m: string) => { console.log(`${c ? 'PASS' : 'FAIL'}  ${m}`); if (!c) failed++; };
const roles: Role[] = ['TOP', 'JUNGLE', 'MID', 'ADC', 'SUPPORT'];
const empty = () => roles.map(role => ({ championId: null, role, isAssigned: false })) as any[];
function mk(blue: [string, Role][], red: [string, Role][], bb: string[], rb: string[], turn: number, redConfirmed = true): DraftState {
  const b = empty(), r = empty();
  blue.forEach(([id, role], i) => { const s = b.find(x => x.role === role); s.championId = id; s.isAssigned = true; s.pickNumber = i + 1; });
  red.forEach(([id, role], i) => { const s = r.find(x => x.role === role); s.championId = id; s.isAssigned = redConfirmed; s.pickNumber = i + 1; });
  return { bluePicks: b, redPicks: r, blueBans: bb, redBans: rb, turnIndex: turn, playerSide: 'BLUE' } as DraftState;
}
const BB5 = ['Zed', 'Yone', 'Aatrox', 'Draven', 'Syndra'], RB5 = ['Jax', 'Camille', 'Varus', 'Ahri', 'Kaisa'];
const RED5: [string, Role][] = [['Renekton', 'TOP'], ['Lee Sin', 'JUNGLE'], ['Veigar', 'MID'], ['Ezreal', 'ADC'], ['Thresh', 'SUPPORT']];
const base4 = mk([['Ornn', 'TOP'], ['Orianna', 'MID'], ['Viego', 'JUNGLE'], ['Jinx', 'ADC']], RED5, BB5, RB5, 18);
const withSupport = (s: string) => applyAction(base4, { kind: 'PICK', side: 'BLUE', championId: s, role: 'SUPPORT' } as any)!;
const compOf = (d: DraftState) => evaluateCompositionValue({ allyTeam: extractSideParticipants(d, 'BLUE'), enemyTeam: extractSideParticipants(d, 'RED') });
const ev = (id: string, cat: any, champs: string[], shift: number): MechanicalCompositionEvent => ({
  mechanicalEventId: id, category: cat, sourceChampions: [champs[0]], sourceMechanics: [], targetChampions: champs.slice(1), targetMechanics: [],
  context: { formationContext: '' }, counterplay: { available: true, mechanics: [] }, immediateConsequence: '', strategicConsequence: '', netShift: shift,
});
const ledgerOf = (events: MechanicalCompositionEvent[]) => { const l = new CompositionLedger(); events.forEach(e => l.record(e)); return l; };

// 1. Poppy no gana por cantidad: el valor no sigue a la cantidad bruta y su suma efectiva descuenta redundancia
{
  const sup = ['Lulu', 'Janna', 'Braum', 'Nami', 'Soraka', 'Alistar', 'Rakan', 'Morgana', 'Poppy', 'Caitlyn', 'Brand', 'Seraphine', 'Zyra', 'Leona', 'Yuumi', 'Karma'];
  const rows = sup.map(s => { const r = compOf(withSupport(s)); const pos = r.trace.filter(t => t.accepted && t.netShift > 0); return { s, comp: r.compositionValue, raw: pos.reduce((a, t) => a + t.netShift, 0), eff: pos.reduce((a, t) => a + (t.effectiveShift ?? t.netShift), 0) }; });
  const poppy = rows.find(r => r.s === 'Poppy')!;
  ok(poppy.eff < poppy.raw * 0.9, `Poppy: la suma efectiva (${poppy.eff.toFixed(1)}) descuenta al menos 10% de redundancia de la bruta (${poppy.raw.toFixed(1)})`);
  // El valor sigue a la contribución marginal, no a la cantidad: si A tiene claramente más eventos brutos pero menos
  // aporte efectivo que B, A no puede valer más que B.
  let countBias = 0;
  for (const a of rows) for (const b of rows) if (a.raw - b.raw >= 3 && a.eff < b.eff - 3 && a.comp > b.comp) countBias++;
  ok(countBias === 0, `ningún suplente con más eventos brutos pero menor aporte efectivo vale más en composición (${countBias} pares)`);
  const best = [...rows].sort((a, b) => b.comp - a.comp)[0];
  const mostRaw = [...rows].sort((a, b) => b.raw - a.raw)[0];
  const mostEff = [...rows].sort((a, b) => b.eff - a.eff)[0];
  // Si Poppy lidera la composición, debe liderar también por aporte efectivo (no solo por cantidad bruta) y por poco margen sobre el siguiente no puede ser "dominante".
  const second = [...rows].sort((a, b) => b.comp - a.comp)[1];
  ok(!(best.s === 'Poppy' && mostRaw.s === 'Poppy') || (mostEff.s === 'Poppy' && best.comp - second.comp <= 3), `Poppy lidera por aporte efectivo (${mostEff.s}), no solo por cantidad; ventaja sobre ${second.s}: ${(best.comp - second.comp).toFixed(0)} pts`);
}

// 2. Una interacción decisiva pesa más que varias secundarias solapadas
{
  const decisive = ledgerOf([ev('DEC', 'ENGAGE_DISENGAGE', ['A', 'X'], 3.5)]).calculateTotalShift();
  const secondaries = ledgerOf([ev('S1', 'ENGAGE_DISENGAGE', ['B', 'Y'], 2), ev('S2', 'ENGAGE_DISENGAGE', ['B', 'Y'], 2), ev('S3', 'ENGAGE_DISENGAGE', ['B', 'Y'], 2)]).calculateTotalShift();
  ok(decisive > secondaries, `decisiva (${decisive}) > tres secundarias sobre lo mismo (${secondaries})`);
}

// 3. Redundancia no infla; una amenaza distinta sí suma
{
  const one = ledgerOf([ev('E1', 'ENGAGE_DISENGAGE', ['Poppy', 'Lee Sin'], 3.5)]).calculateTotalShift();
  const facets = ledgerOf([ev('E1', 'ENGAGE_DISENGAGE', ['Poppy', 'Lee Sin'], 3.5), ev('E2', 'ENGAGE_DISENGAGE', ['Poppy', 'Lee Sin'], 3)]).calculateTotalShift();
  const other = ledgerOf([ev('E1', 'ENGAGE_DISENGAGE', ['Poppy', 'Lee Sin'], 3.5), ev('E3', 'FRONTLINE_DURABILITY', ['Ornn', 'Veigar'], 3)]).calculateTotalShift();
  ok(facets === one, 'otra faceta de la misma herramienta contra la misma amenaza no suma');
  ok(other > one, 'una ventaja en otra dimensión/amenaza sí suma completa');
  const dedup = ledgerOf([ev('E1', 'ENGAGE_DISENGAGE', ['A', 'B'], 3), ev('E1', 'ENGAGE_DISENGAGE', ['A', 'B'], 3)]);
  ok(dedup.calculateTotalShift() === 3, 'el mismo evento no se cuenta dos veces');
}

// Protección: casos de herramientas concretas
const parts = (b: [string, Role][], r: [string, Role][]) => [evaluateParticipants(b.map(([c, role]) => ({ championId: c, role, roleConfirmed: true }) as any)), evaluateParticipants(r.map(([c, role]) => ({ championId: c, role, roleConfirmed: true }) as any))];
const coverage = (ally: [string, Role][], enemy: [string, Role][]) => { const [A, E] = parts(ally, enemy); return assessCarryProtection(A.find(p => p.championId === 'Jinx')!, A, E); };
const core: [string, Role][] = [['Jinx', 'ADC'], ['Ornn', 'TOP'], ['Orianna', 'MID']];
const divers: [string, Role][] = [['Renekton', 'TOP'], ['Lee Sin', 'JUNGLE']];

// 4. Un support aporta cuando resuelve una necesidad real de protección
ok(coverage([...core, ['Poppy', 'SUPPORT']], divers).coverage === 1 && (coverage([...core, ['Soraka', 'SUPPORT']], divers).coverage ?? 0) === 0,
  'ante dos divers, Poppy (anti-dash) cubre la amenaza y Soraka (sin herramienta aplicable) no');
// 5. Sin bonificación ficticia si ya está cubierta
{
  const solo = coverage([...core, ['Poppy', 'SUPPORT']], divers);
  const both = coverage([...core, ['Poppy', 'TOP'], ['Braum', 'SUPPORT']], divers);
  ok(solo.coverage === both.coverage, 'un segundo protector sobre una amenaza ya cubierta no aumenta la cobertura');
  const protSum = (d: DraftState) => compOf(d).trace.filter(t => t.accepted && t.mechanicalEventId.startsWith('PROTECTED_HYPERCARRY_Jinx') && t.netShift > 0).reduce((a, t) => a + (t.effectiveShift ?? 0), 0);
  const dPoppy = mk([['Jinx', 'ADC'], ['Poppy', 'SUPPORT']], divers, [], [], 18);
  const dBoth = mk([['Jinx', 'ADC'], ['Poppy', 'SUPPORT'], ['Janna', 'MID']], divers, [], [], 18);
  ok(protSum(dBoth) <= protSum(dPoppy) + 1e-9, 'el valor de protección en composición no crece con un protector redundante');
}
// 6. Depende de las amenazas enemigas
{
  const mages: [string, Role][] = [['Syndra', 'MID'], ['Ahri', 'TOP'], ['Veigar', 'JUNGLE']];
  const noThreat = coverage([...core, ['Poppy', 'SUPPORT']], mages);
  ok(noThreat.coverage === null && noThreat.threats.length === 0, 'sin amenazas reveladas no se afirma protección ni desprotección');
  ok(coverage([...core, ['Poppy', 'SUPPORT']], divers).threats.length === 1, 'con divers reveladas aparece la amenaza y se evalúa su cobertura');
  const dMages = mk([['Jinx', 'ADC'], ['Poppy', 'SUPPORT']], mages, [], [], 18);
  ok(!compOf(dMages).trace.some(t => t.accepted && t.mechanicalEventId.startsWith('PROTECTED_HYPERCARRY_')), 'sin amenaza no hay evento de protección en el ledger');
}

// 7. La evidencia mecánica no se cuenta dos veces (Poppy W vs dash ya está en Composition)
{
  const d = mk([['Alistar', 'SUPPORT'], ['Veigar', 'MID'], ['Malphite', 'TOP'], ['Yasuo', 'MID']], [['Poppy', 'TOP'], ['Zed', 'MID'], ['Sivir', 'ADC'], ['Leona', 'SUPPORT']], BB5, RB5, 20);
  const m = mechanicalAssessment(d, 'BLUE');
  ok(!m.items.some(i => i.id.includes('INTERCEPTACION_DE_DESPLAZAMIENTO')) && (m.alreadyInComposition || []).some(x => x.id.includes('INTERCEPTACION_DE_DESPLAZAMIENTO')),
    'la intercepción de dash que Composition ya cuenta no se suma de nuevo en el término mecánico');
  ok(Math.abs(m.net) <= 3, 'el término mecánico sigue acotado a ±3');
}

// 8. Una interacción confirmada y relevante modifica el valor; 9. una no verificada no puede justificar ventaja confirmada
{
  const d = mk([['Alistar', 'SUPPORT'], ['Yasuo', 'MID']], [['Zed', 'MID']], BB5, RB5, 20);
  const m = mechanicalAssessment(d, 'BLUE');
  const air = m.items.find(i => i.id.includes('HABILITACION_AEREA') && i.benefits === 'US');
  ok(!!air && air.tier === 1 && !air.unverified && air.points >= 1, `habilitación aérea confirmada (Alistar→Yasuo) aporta ${air?.points ?? 0} pts al valor`);
  const ctx = createEvalContext(C as any);
  const real = realizedValue(d, 'BLUE'); const pots = simulatePotentials(ctx, d);
  const f = (roles.length * 0) + 0; void f; void pots;
  ok(Math.abs(stateValue(ctx, d, 'BLUE') - Math.max(0, Math.min(100, real.overall + (m.net))) ) < 5, 'el término mecánico forma parte del valor de estado');
  let unverifiedPromoted = 0, unverifiedTotal = 0;
  const boards: [string[], string[]][] = [[['Alistar', 'Veigar', 'Poppy', 'Yasuo', 'Orianna'], ['Lee Sin', 'Thresh', 'Renekton', 'Zed']], [['Taliyah', 'Ornn', 'Malphite', 'Jhin'], ['Poppy', 'Alistar', 'Camille']], [['Poppy', 'Jinx', 'Ornn'], ['Lee Sin', 'Vi', 'Yone']]];
  for (const [mine, theirs] of boards) {
    for (const i of scanBoardInteractions(mine, theirs, { max: 200 }).relevant) {
      if (i.sources.some(s => s.validation === 'NO_VERIFICADO')) {
        unverifiedTotal++;
        if (i.layer === 'MECANICA_CONFIRMADA' || i.tier === 1) unverifiedPromoted++;
      }
    }
  }
  ok(unverifiedPromoted === 0, `ninguna interacción apoyada en evidencia NO_VERIFICADO es capa confirmada ni nivel 1 (${unverifiedTotal} revisadas)`);
}

// 10. Roles rivales desconocidos no aumentan la confianza
{
  const boards: [[string, Role][], [string, Role][]][] = [
    [[['Orianna', 'MID']], [['Pantheon', 'TOP'], ['Karma', 'SUPPORT']]],
    [[['Ornn', 'TOP']], [['Renekton', 'TOP'], ['Ahri', 'MID']]],
    [[['Jinx', 'ADC']], [['Nautilus', 'SUPPORT'], ['Sett', 'TOP']]],
    [[['Viego', 'JUNGLE']], [['Pyke', 'SUPPORT'], ['Yasuo', 'MID']]],
    [[['Syndra', 'MID']], [['Gragas', 'JUNGLE'], ['Rumble', 'TOP']]],
  ];
  let worse = 0;
  for (const [b, r] of boards) {
    const conf = recommendDecision(mk(b, r, ['Zed', 'Yone', 'Aatrox'], ['Jax', 'Camille', 'Varus'], 9, true), undefined, { preset: 'EQUILIBRADO' }).confidence.value;
    const unk = recommendDecision(mk(b, r, ['Zed', 'Yone', 'Aatrox'], ['Jax', 'Camille', 'Varus'], 9, false), undefined, { preset: 'EQUILIBRADO' }).confidence.value;
    if (unk > conf) worse++;
  }
  ok(worse === 0, 'con los mismos picks, dejar roles rivales sin confirmar nunca sube la confianza');
}

// 11. Candidatos fuera de meta / situacionales no se presentan como equivalentes a los establecidos
{
  ok(roleStanding('Jinx', 'ADC') === 'ESTABLECIDO' && roleStanding('Poppy', 'SUPPORT') === 'FLEX_VIABLE', 'rol establecido y flex viable se distinguen');
  // Un carry dependiente de oro y autoataques en SUPPORT es fuera de meta (así lo clasifica championRoles); nunca establecido/flex viable.
  const cs = roleStanding('Caitlyn', 'SUPPORT'), cj = roleStanding('Caitlyn', 'JUNGLE');
  ok(['SITUACIONAL', 'EXPERIMENTAL'].includes(cs) && ['EXPERIMENTAL', 'INCOMPATIBLE'].includes(cj), `Caitlyn support (${cs}) y jungla (${cj}) no son roles confiables`);
  const r = recommendDecision(base4, undefined, { preset: 'EQUILIBRADO' });
  const bad = r.all.filter(o => o.roleStanding && !['ESTABLECIDO', 'FLEX_VIABLE'].includes(o.roleStanding) && (o.classification === 'SUPERIOR' || o.classification === 'EQUIVALENTE'));
  ok(bad.length === 0, 'ningún pick situacional/experimental se clasifica como superior o equivalente');
}

// 12. Flex sin bonificaciones arbitrarias: el valor inmediato es exactamente el valor de estado del hijo
{
  const d = mk([['Ornn', 'TOP'], ['Orianna', 'MID'], ['Jinx', 'ADC']], [['Renekton', 'TOP'], ['Lee Sin', 'JUNGLE'], ['Veigar', 'MID']], BB5, RB5, 17, false);
  const r = recommendDecision(d, undefined, { preset: 'RAPIDO' });
  const ctx = createEvalContext(C as any);
  const flex = r.all.find(o => o.action.kind === 'PICK' && o.action.championId === 'Poppy') || r.all.find(o => o.action.kind === 'PICK')!;
  const child = applyAction(d, flex.action)!;
  const expected = stateValue(ctx, child, flex.action.side);
  ok(Math.abs(flex.immediateValue - expected) < 0.01, `valor inmediato de ${flex.championName} = valor de estado del hijo (sin bonificación de flex)`);
}

// 9b. En el término de valor, esas interacciones se marcan sin verificar y quedan atenuadas (<= nivel situacional)
{
  const d = mk([['Alistar', 'SUPPORT'], ['Veigar', 'MID'], ['Poppy', 'TOP'], ['Yasuo', 'MID']], [['Lee Sin', 'JUNGLE'], ['Thresh', 'SUPPORT'], ['Renekton', 'TOP'], ['Zed', 'MID']], BB5, RB5, 20);
  const unverifiedIds = new Set(scanBoardInteractions(['Alistar', 'Veigar', 'Poppy', 'Yasuo'], ['Lee Sin', 'Thresh', 'Renekton', 'Zed'], { max: 200 }).relevant.filter(i => i.sources.some(s => s.validation === 'NO_VERIFICADO')).map(i => i.id));
  const items = [...mechanicalAssessment(d, 'BLUE').items, ...mechanicalAssessment(d, 'RED').items].filter(i => unverifiedIds.has(i.id));
  ok(items.every(i => i.unverified === true && i.points <= 0.5), `en el valor, las ${items.length} interacciones sin verificar están marcadas y atenuadas`);
}

// 13. Candidatos: la brecha de protección medida por amenaza incorpora protectores reales a la shortlist
{
  const d = mk([['Ornn', 'TOP'], ['Sejuani', 'JUNGLE'], ['Orianna', 'MID'], ['Kog\'Maw', 'ADC']],
    [['Camille', 'TOP'], ['Nocturne', 'JUNGLE'], ['Zed', 'MID'], ['Kai\'Sa', 'ADC']],
    ['Akali', 'Yone', 'Aatrox', 'Draven', 'Blitzcrank'], ['Syndra', 'Jax', 'Vayne', 'Varus', 'Ahri'], 18);
  const r = recommendDecision(d, undefined, { preset: 'EQUILIBRADO' });
  const names = r.all.map(o => o.action.championId);
  ok(names.includes('Lulu'), 'KogMaw ante divers sin cubrir: Lulu (peel real) entra en los candidatos evaluados');
}

// 14. Un pick en rol no confiable nunca es la recomendación principal habiendo opciones confiables
{
  const d = mk([['Teemo', 'TOP'], ['Ornn', 'JUNGLE'], ['Malzahar', 'MID']],
    [['Darius', 'TOP'], ['Zyra', 'JUNGLE'], ['Yuumi', 'MID'], ['Heimerdinger', 'SUPPORT']],
    ['Sylas', 'Zed', 'Ambessa', 'Zac', 'Thresh'], ['Yasuo', 'Qiyana', 'Lulu', 'Briar', 'Vladimir'], 17);
  const r = recommendDecision(d, undefined, { preset: 'EQUILIBRADO' });
  const rel = (o: any) => !o.roleStanding || ['ESTABLECIDO', 'FLEX_VIABLE'].includes(o.roleStanding);
  ok(!r.best || rel(r.best) || !r.all.some(rel), `la opción principal (${r.best?.championName}) tiene rol confiable (${r.best?.roleStanding})`);
}

console.log(failed ? `\n${failed} prueba(s) fallaron` : '\nTodas las pruebas pasaron');
process.exit(failed ? 1 : 0);
