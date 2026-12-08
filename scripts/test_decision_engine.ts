/**
 * Pruebas funcionales del Competitive Draft Decision Engine.
 * Ejecutar: npm run test:decision
 */
import { DraftState, DRAFT_ORDER, Role } from '../src/types';
import {
  analyzeCounterfactual, applyAction, buildCompetitiveState, compareCandidates,
  recommendDecision, validateDraft, SEARCH_PRESETS,
} from '../src/engines/decision';
import { calculateLaneValue } from '../src/utils/laneValueEngine';
import { ladderRoleWeight } from '../src/utils/ladderMeta';
import { OFFICIAL_173_CHAMPIONS as C } from '../src/utils/officialChampionsData';

let failed = 0;
const ok = (c: boolean, m: string) => { console.log(`${c ? 'PASS' : 'FAIL'}  ${m}`); if (!c) failed++; };
const roles: Role[] = ['TOP', 'JUNGLE', 'MID', 'ADC', 'SUPPORT'];
const empty = () => roles.map(role => ({ championId: null, role, isAssigned: false })) as any[];
function mk(blue: [string, Role][], red: [string, Role][], bb: string[], rb: string[], turn: number, hideRed = false): DraftState {
  const b = empty(), r = empty();
  blue.forEach(([id, role], i) => { const s = b.find(x => x.role === role); s.championId = id; s.isAssigned = true; s.pickNumber = i + 1; });
  red.forEach(([id, role], i) => { const s = r.find(x => x.role === role); s.championId = id; s.isAssigned = !hideRed; s.pickNumber = i + 1; });
  return { bluePicks: b, redPicks: r, blueBans: bb, redBans: rb, turnIndex: turn, playerSide: 'BLUE' } as DraftState;
}
const ids = (d: DraftState) => [...d.bluePicks, ...d.redPicks].map(p => p.championId).filter(Boolean).concat(d.blueBans, d.redBans).map(x => String(x).toLowerCase());

const mid = mk([['Ornn', 'TOP'], ['Viego', 'JUNGLE'], ['Orianna', 'MID']], [['Renekton', 'TOP'], ['Lee Sin', 'JUNGLE'], ['Ahri', 'MID']], ['Zed', 'Yone', 'Aatrox', 'Draven'], ['Syndra', 'Jax', 'Camille', 'Varus'], 17);

// 1. Legalidad y duplicados
const rep = recommendDecision(mid, undefined, { preset: 'RAPIDO' });
const taken = new Set(ids(mid));
ok(rep.all.length > 0 && rep.all.every(o => !taken.has(o.action.championId.toLowerCase())), 'candidatos nunca repiten campeones ya usados');
ok(rep.all.every(o => o.action.kind === 'BAN' || ['ADC', 'SUPPORT'].includes(o.action.role!)), 'picks solo en roles abiertos (ADC/SUPPORT)');
ok(rep.all.every(o => applyAction(mid, o.action) !== null), 'toda acción recomendada es aplicable');
ok(validateDraft(mk([['Ornn', 'TOP']], [['Ornn', 'TOP']], [], [], 6)).length >= 1, 'validateDraft detecta campeón duplicado');

// 2. Reproducibilidad
const rep2 = recommendDecision(mid, undefined, { preset: 'RAPIDO' });
ok(JSON.stringify(rep.all.map(o => [o.championName, o.action.role, o.searchValue])) === JSON.stringify(rep2.all.map(o => [o.championName, o.action.role, o.searchValue])), 'misma entrada ⇒ misma recomendación (determinista)');

// 3. El valor depende del estado
const otherRed = mk(mid.bluePicks.filter(p => p.championId).map(p => [p.championId!, p.role as Role]) as any, [['Malphite', 'TOP'], ['Zac', 'JUNGLE'], ['Syndra', 'MID']], ['Zed', 'Yone', 'Aatrox', 'Draven'], ['Jax', 'Camille', 'Varus', 'Ahri'], 17);
const repB = recommendDecision(otherRed, undefined, { preset: 'RAPIDO' });
ok(JSON.stringify(rep.all.slice(0, 4).map(o => o.searchValue)) !== JSON.stringify(repB.all.slice(0, 4).map(o => o.searchValue)), 'estados distintos producen valores distintos');

// 4. Presupuesto y degradación honesta
const tiny = recommendDecision(mid, undefined, { overrides: { ...SEARCH_PRESETS.PROFUNDO, evalBudget: 25 } });
ok(tiny.coverage.budgetStop !== 'NINGUNO' && tiny.coverage.completedDepth < tiny.coverage.requestedDepth, 'presupuesto agotado ⇒ profundidad parcial informada');
ok(tiny.coverage.exhaustive === false && /no exhaustiva/i.test(tiny.coverage.summary), 'nunca se presenta como búsqueda exhaustiva');
ok(tiny.best !== null, 'degradación progresiva: sigue entregando una recomendación');
const t0 = performance.now(); recommendDecision(mid, undefined, { preset: 'EQUILIBRADO' });
const eqElapsed = performance.now() - t0;
const eqLimit = SEARCH_PRESETS.EQUILIBRADO.timeLimitMs ?? 4500;
ok(eqElapsed < eqLimit, `EQUILIBRADO responde en <${eqLimit}ms (${Math.round(eqElapsed)} ms)`);

// 5. Confianza separada de puntaje; cobertura presente
ok(rep.confidence.value >= 0 && rep.confidence.value <= 100 && rep.coverage.coveragePct >= 0, 'Confidence y Search Coverage reportados por separado');
ok(rep.best!.laneValue >= 0 && rep.best!.compositionValue >= 0 && rep.best!.overallValue >= 0, 'Lane / Composition / Overall disponibles');

// 6. Bans dependientes del estado: un counter duro a mi línea fijada aparece alto
const d6 = mk([['Ornn', 'TOP'], ['Yasuo', 'MID']], [['Renekton', 'TOP']], ['Zed', 'Yone', 'Aatrox'], ['Syndra', 'Jax', 'Camille'], 13);
const counters = C.filter(c => ladderRoleWeight(c.id, 'MID') > 0).map(c => ({ id: c.id, v: calculateLaneValue({ ally: { championId: c.id, role: 'MID' }, opponent: { championId: 'Yasuo', role: 'MID' } }).laneValue })).sort((a, b) => b.v - a.v).slice(0, 15).map(x => x.id);
const r6 = recommendDecision(d6, undefined, { preset: 'EQUILIBRADO' });
ok(r6.turn?.type === 'BAN' && counters.includes(r6.best!.action.championId), `ban recomendado (${r6.best!.championName}) es un counter de línea real de Yasuo`);
const r6b = recommendDecision(mk([['Ornn', 'TOP'], ['Orianna', 'MID']], [['Renekton', 'TOP']], ['Zed', 'Yone', 'Aatrox'], ['Syndra', 'Jax', 'Camille'], 13), undefined, { preset: 'RAPIDO' });
ok(r6.best!.action.championId !== r6b.best!.action.championId || r6.best!.searchValue !== r6b.best!.searchValue, 'el valor del ban cambia con el estado del draft');

// 7. Comparación directa
const cmp = compareCandidates(mid, ['Jinx', 'Lulu', 'Nautilus'], undefined, { preset: 'RAPIDO' });
ok(cmp.compared.length === 3 && cmp.differences.length > 0, 'compareCandidates evalúa los 3 campeones desde el mismo estado');

// 8. Información oculta: roles sin confirmar no rompen y quedan señalados
const hidden = mk(mid.bluePicks.filter(p => p.championId).map(p => [p.championId!, p.role as Role]) as any, [['Renekton', 'TOP'], ['Lee Sin', 'JUNGLE'], ['Ahri', 'MID']], ['Zed', 'Yone', 'Aatrox', 'Draven'], ['Syndra', 'Jax', 'Camille', 'Varus'], 17, true);
const st = buildCompetitiveState(hidden);
ok(st.sides.RED.unknownRoleSlots.length === 3 && st.unknownInformation.length > 0, 'estado marca roles rivales sin confirmar como información desconocida');
const hiddenRep = recommendDecision(hidden, undefined, { preset: 'RAPIDO' });
ok(hiddenRep.best !== null, 'recomienda con información oculta');
ok(
  Boolean(hiddenRep.consequences?.rivalBranches && hiddenRep.consequences.rivalBranches.length > 0),
  'información oculta expone rivalBranches con hipótesis de rol (?)'
);

// 9. Contrafactual sin información futura
const fin = mk([['Ornn', 'TOP'], ['Viego', 'JUNGLE'], ['Orianna', 'MID'], ['Jinx', 'ADC'], ['Lulu', 'SUPPORT']], [['Renekton', 'TOP'], ['Lee Sin', 'JUNGLE'], ['Ahri', 'MID'], ['Kaisa', 'ADC'], ['Nautilus', 'SUPPORT']], ['Zed', 'Yone', 'Aatrox', 'Draven', 'Kalista'], ['Syndra', 'Jax', 'Camille', 'Varus', 'Ashe'], 20);
const turnIdx = DRAFT_ORDER.findIndex((t, i) => t.type === 'PICK' && t.side === 'BLUE' && i >= 17); // B4
const cf1 = analyzeCounterfactual(fin, turnIdx, undefined, { preset: 'RAPIDO' });
const alteredFuture = JSON.parse(JSON.stringify(fin)) as DraftState;
alteredFuture.redPicks.find(p => p.role === 'SUPPORT')!.championId = 'Thresh'; // info posterior al turno
alteredFuture.bluePicks.find(p => p.role === 'SUPPORT')!.championId = 'Soraka';
const cf2 = analyzeCounterfactual(alteredFuture, turnIdx, undefined, { preset: 'RAPIDO' });
ok(cf1.verdict !== 'NO_EVALUABLE' && cf1.actual !== null, 'contrafactual evalúa la decisión real del turno');
ok(cf1.engineBest?.championName === cf2.engineBest?.championName && cf1.valueGap === cf2.valueGap, 'cambiar información posterior no altera el análisis (sin hindsight)');
ok(ids(cf1.boardAtTurn).length < ids(fin).length, 'tablero reconstruido excluye decisiones posteriores');

// 9b. Tablero vacío y diferencias no significativas
const emptyRep = recommendDecision(mk([], [], [], [], 6), undefined, { preset: 'RAPIDO' });
ok(emptyRep.uninformedBoard && emptyRep.confidence.label === 'BAJA', 'tablero vacío: advertencia y confianza BAJA');
ok(emptyRep.all.every(o => o.classification !== 'SUPERIOR'), 'tablero vacío: ninguna opción se presenta como superior');
ok(rep.best!.explanation.evidence.length >= 3, 'cada recomendación trae evidencia concreta');
const roleCheck = recommendDecision(mk([['Ornn', 'TOP']], [], ['Zed'], [], 9), undefined, { preset: 'RAPIDO' });
ok(roleCheck.all.every(o => o.action.role !== 'TOP'), 'respeta slot.role: no ofrece picks en roles ya asignados');
const sideCheck = recommendDecision(mk([], [['Renekton', 'TOP']], [], [], 8), undefined, { preset: 'RAPIDO' });
ok(sideCheck.turn?.side === 'RED' && sideCheck.all.every(o => o.action.side === 'RED'), 'respeta lado y orden de selección (turno rojo)');

// 9c. Turn-order comparativo: turno consecutivo vs ventana con picks rivales en medio
{
  const b1Gap = mk([], [], ['Zed', 'Yone', 'Aatrox'], ['Syndra', 'Jax', 'Camille'], 6); // B1 antes de R1+R2
  const rB1 = recommendDecision(b1Gap, undefined, { preset: 'RAPIDO' });
  const toB1 = rB1.best?.turnOrder;
  ok(
    Boolean(toB1 && !toB1.hasConsecutiveTurn && toB1.oppPicksBeforeNext === 2 && toB1.hasLaterResponseSlot),
    `B1 modela ventana comparativa correcta (oppPicks=${toB1?.oppPicksBeforeNext}, hasLaterResponseSlot=${toB1?.hasLaterResponseSlot})`
  );

  const consecR1 = mk([['Ornn', 'TOP']], [], ['Zed', 'Yone', 'Aatrox'], ['Syndra', 'Jax', 'Camille'], 7); // R1 antes de R2
  const rR1 = recommendDecision(consecR1, undefined, { preset: 'RAPIDO' });
  const toR1 = rR1.best?.turnOrder;
  ok(
    Boolean(toR1 && toR1.hasConsecutiveTurn && toR1.waitingCost === 0),
    `R1 consecutivo ante R2 tiene waitingCost=0 (${toR1?.waitingCost})`
  );
  ok(
    Boolean(rR1.best?.flexImpact && rR1.best.roleStanding),
    `expone roleStanding (${rR1.best?.roleStanding}) y flexImpact`
  );
}

// 9. Auditoría estratégica: regresiones demostradas
{
  const BB5 = ['Zed', 'Yone', 'Aatrox', 'Draven', 'Syndra'], RB5 = ['Jax', 'Camille', 'Varus', 'Ahri', 'Kaisa'];
  const redFour: [string, Role][] = [['Renekton', 'TOP'], ['Lee Sin', 'JUNGLE'], ['Veigar', 'MID'], ['Ezreal', 'ADC']];
  // (a) un "counter" de línea en un rol fuera de meta no entra como candidato destacado (Caitlyn/JUNGLE vs Lee Sin)
  const dJ = mk([['Ornn', 'TOP'], ['Orianna', 'MID'], ['Jinx', 'ADC']], redFour, BB5, RB5, 17);
  const rJ = recommendDecision(dJ, undefined, { preset: 'EQUILIBRADO' });
  ok(rJ.all.filter(o => !o.prunedEarly).every(o => !(['Caitlyn', 'Tristana', 'Quinn'].includes(o.championName) && o.action.role === 'JUNGLE')), 'rol fuera de meta (ADC en JUNGLA) no se recomienda como counter de línea');
  // (b) bans: la etiqueta contextual solo aparece si el motor mide efecto; el mejor ban tiene efecto medible
  const dBan = mk([['Ornn', 'TOP'], ['Orianna', 'MID'], ['Jinx', 'ADC']], [['Renekton', 'TOP'], ['Lee Sin', 'JUNGLE'], ['Veigar', 'MID']], ['Zed', 'Yone', 'Aatrox'], ['Jax', 'Camille', 'Varus'], 13);
  const rBan = recommendDecision(dBan, undefined, { preset: 'EQUILIBRADO' });
  ok(rBan.all.every(o => !o.marginal.banClassification || Math.abs(o.marginal.denialValue || 0) >= 0.2 || Math.abs(o.marginal.selfLoss || 0) >= 0.2 || o.marginal.similarAlternatives !== undefined && o.marginal.banClassification !== undefined && (o.marginal.denialValue || 0) >= 0.2), 'ningún ban sin efecto medible se presenta con clasificación de denegación');
  ok((rBan.best!.marginal.denialValue || 0) >= 0.2, 'el ban recomendado tiene denegación medible (no uno sin efecto)');
  ok(Boolean(rBan.best?.turnOrder && rBan.best.turnOrder.substituteDrop >= 0), 'ban expone turnOrder con substituteDrop comparativo');
  // (c) el contexto rival cambia la recomendación
  const ally3: [string, Role][] = [['Ornn', 'TOP'], ['Orianna', 'MID'], ['Jinx', 'ADC']];
  const rAD = recommendDecision(mk(ally3, [['Renekton', 'TOP'], ['Lee Sin', 'JUNGLE'], ['Zed', 'MID'], ['Draven', 'ADC']], BB5, RB5, 17), undefined, { preset: 'RAPIDO' });
  const rAP = recommendDecision(mk(ally3, [['Karma', 'TOP'], ['Elise', 'JUNGLE'], ['Syndra', 'MID'], ['Brand', 'ADC']], BB5, RB5, 17), undefined, { preset: 'RAPIDO' });
  ok(JSON.stringify(rAD.all.slice(0, 3).map(o => [o.championName, o.action.role, o.searchValue])) !== JSON.stringify(rAP.all.slice(0, 3).map(o => [o.championName, o.action.role, o.searchValue])), 'rival AD vs AP: la recomendación cambia con el contexto');
  // (d) respuestas rivales: se distinguen más probable / más peligrosa / mejor estratégica sin duplicar etiquetas peligrosas
  const withReplies = rJ.all.find(o => o.rivalResponses.length >= 2);
  ok(!withReplies || withReplies.rivalResponses.filter(l => l.kind === 'MEJOR_RESPUESTA_PLAUSIBLE').length === 1, 'exactamente una respuesta rival marcada como la más peligrosa');
}

// 10. Draft completo y funcionamiento sin red
ok(recommendDecision(fin, undefined, { preset: 'RAPIDO' }).best === null, 'draft completo ⇒ sin decisión pendiente');
import('node:fs').then(fs => {
  const src = fs.readdirSync('src/engines/decision').map(f => fs.readFileSync('src/engines/decision/' + f, 'utf8')).join('\n');
  ok(!/geminiService|@google\/genai|fetch\(|XMLHttpRequest|analytics/i.test(src), 'motor local: sin Gemini, red ni analytics en src/engines/decision');
  console.log(failed ? `\n${failed} prueba(s) fallaron` : '\nTodas las pruebas pasaron');
  process.exit(failed ? 1 : 0);
});

