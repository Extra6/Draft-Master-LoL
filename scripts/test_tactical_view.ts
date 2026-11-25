/**
 * Regresiones de la interfaz táctica: roles ocultos, ban inicial, equivalencias, riesgo/duplicados,
 * contradicción protección/iniciación y coherencia de la vista táctica.
 */
import { recommendDecision, buildTacticalView, compareCandidates } from '../src/engines/decision';
import { evaluateCompositionValue } from '../src/utils/compositionValueEngine';

let failed = 0;
const ok = (c: boolean, m: string) => { if (!c) { failed++; console.error('✗', m); } else console.log('✓', m); };

const roles: any[] = ['TOP', 'JUNGLE', 'MID', 'ADC', 'SUPPORT'];
const empty = () => roles.map(role => ({ championId: null, role, isAssigned: false })) as any[];
function mk(blue: any[], red: any[], bb: string[], rb: string[], turn: number) {
  const b = empty(), r = empty();
  blue.forEach(([id, role, c]: any, i: number) => { const s = b.find((x: any) => x.role === role); s.championId = id; s.isAssigned = c !== false; s.pickNumber = i + 1; });
  red.forEach(([id, role, c]: any, i: number) => { const s = r.find((x: any) => x.role === role); s.championId = id; s.isAssigned = c !== false; s.pickNumber = i + 1; });
  return { bluePicks: b, redPicks: r, blueBans: bb, redBans: rb, turnIndex: turn, playerSide: 'BLUE' } as any;
}
const BB = ['Zed', 'Yone', 'Aatrox', 'Ahri', 'Leblanc'], RB = ['Syndra', 'Camille', 'Sion', 'Vi', 'Kaisa'];

// 1) Ban inicial: no alfabético, no 50 uniforme disfrazado, declarado como preventivo
{
  const rep = recommendDecision(mk([], [], [], [], 0), undefined, { preset: 'RAPIDO' });
  const v = buildTacticalView(rep)!;
  ok(rep.best!.championName !== 'Aatrox', 'primer ban no cae en Aatrox por orden alfabético');
  const names = rep.all.filter(o => !o.prunedEarly).map(o => o.championName);
  const sorted = [...names].sort((a, b) => a.localeCompare(b));
  ok(JSON.stringify(names) !== JSON.stringify(sorted), 'ranking de bans sin información no es alfabético');
  ok(rep.best!.banKind === 'PRIORIDAD_COMPETITIVA' && Boolean(rep.best!.proData), 'ban inicial respaldado por presencia competitiva real (no "amenaza")');
  ok(/no es una amenaza específica/i.test(v.banNote || ''), 'vista táctica aclara que no es una amenaza específica del draft');
  ok(/partidas pro/.test(v.reasons[0] || ''), 'el motivo cita presencia en partidas profesionales');
  ok(v.evidence.some(e => /Evidencia competitiva real/.test(e.title)), 'la evidencia técnica declara la fuente de los datos competitivos');
}

// 2) Roles ocultos: Zaahen/Taliyah sin confirmar no aparecen con rol en el estado estratégico
{
  const d = mk([['Nocturne', 'JUNGLE']], [['Zaahen', 'TOP', false], ['Taliyah', 'JUNGLE', false]], ['Zed', 'Yone', 'Aatrox'], ['Syndra', 'Jax', 'Camille'], 9);
  const rep: any = recommendDecision(d, undefined, { preset: 'RAPIDO' });
  const sum = JSON.stringify(rep.state.sides.RED.strategic.confirmedPicksSummary);
  ok(!/Taliyah \(JUNGLE\)/.test(sum) && !/Zaahen \(TOP\)/.test(sum), 'roles no confirmados no se muestran como conocidos');
  ok(/sin confirmar/.test(sum), 'se declara "rol sin confirmar"');
  const v = buildTacticalView(rep)!;
  const text = JSON.stringify([v.reasons, v.risk, v.rivalThreat, v.alternatives]);
  ok(!/Taliyah[^"]{0,40}(jungla|JUNGLE)/i.test(text), 'vista táctica no asigna jungla a Taliyah');
}

// 3) Alternativas indistinguibles se colapsan con nota honesta y máx. 2 alternativas
{
  const d = mk([['Nocturne', 'JUNGLE'], ['Jax', 'TOP'], ['Galio', 'MID']], [['Zaahen', 'TOP', false], ['Taliyah', 'JUNGLE', false], ['Rumble', 'TOP', false], ['TwistedFate', 'MID', false]], BB, RB, 17);
  const rep = recommendDecision(d, undefined, { preset: 'RAPIDO' });
  const v = buildTacticalView(rep)!;
  ok(v.alternatives.length <= 2, 'máximo 2 alternativas en la vista táctica');
  ok(v.reasons.length <= 3, 'máximo 3 razones');
  ok(!v.reasons.some(r => /Indeterminada →/.test(r)), 'sin cambios internos de estado ("Indeterminada → Secundaria") como razón');
  const ties = rep.all.filter(o => !o.prunedEarly && Math.abs(o.searchValue - rep.best!.searchValue) < 1.25 && o !== rep.best);
  if (ties.length >= 2) ok(Boolean(v.equivalenceNote), 'varias opciones equivalentes ⇒ nota de equivalencia explícita');
  const all = [...v.reasons, v.risk, ...(v.rivalThreat ? [v.rivalThreat] : [])];
  ok(new Set(all.map(x => x.toLowerCase())).size === all.length, 'sin textos duplicados en la vista táctica');
  ok(!/Sin riesgo estructural destacable dentro del alcance buscado/.test(v.risk), 'sin riesgo auto-genérico');
  if (rep.best!.marginal.remainingNeeds.length) ok(v.risk.includes('sin cubrir'), 'necesidades restantes figuran como riesgo principal');
  ok(v.detail.length > 0 && v.evidence.length > 0, 'niveles 2 y 3 disponibles');
}

// 4) Compare = recommend (coherencia)
{
  const d = mk([['Nocturne', 'JUNGLE'], ['Jax', 'TOP'], ['Galio', 'MID']], [['Zaahen', 'TOP', false], ['Taliyah', 'JUNGLE', false], ['Rumble', 'TOP', false], ['TwistedFate', 'MID', false]], BB, RB, 17);
  const rep = recommendDecision(d, undefined, { preset: 'RAPIDO' });
  const second = rep.alternatives[0] || rep.all.find(o => o !== rep.best && !o.prunedEarly)!;
  const cmp = compareCandidates(d, [rep.best!.action.championId, second.action.championId], undefined, { preset: 'RAPIDO' });
  const cb = cmp.compared.find(c => c.action.championId === rep.best!.action.championId)!;
  ok(Math.abs(cb.searchValue - rep.best!.searchValue) < 0.05, 'comparador coincide con la recomendación');
}

// 5) Protección del hipercarry vs iniciación comprometida: no se presenta como condición principal
{
  const blue: any = [['Jax', 'TOP'], ['Nocturne', 'JUNGLE'], ['Galio', 'MID'], ['Ezreal', 'ADC'], ['Lux', 'SUPPORT']].map(([championId, role]) => ({ championId, role }));
  const red: any = [['Zaahen', 'TOP'], ['Taliyah', 'JUNGLE'], ['TwistedFate', 'MID'], ['Rumble', 'ADC'], ['TahmKench', 'SUPPORT']].map(([championId, role]) => ({ championId, role }));
  const r: any = evaluateCompositionValue({ allyTeam: blue, enemyTeam: red });
  ok(r.primaryWinCondition !== 'PROTECT_THE_HYPERCARRY', 'no se declara "proteger al hipercarry" con iniciadores comprometidos y poco peel dedicado');
  const plan = (r.detailedPlans || []).find((p: any) => p.winCondition === 'PROTECT_THE_HYPERCARRY');
  ok(!plan || !plan.limitations.length || plan.limitations.some((l: string) => /Contradicción interna|insuficientes|Falta/.test(l)), 'plan de protección lista sus limitaciones');
}

// 6) Resumen post-draft ejecutivo: sin inglés crudo, sin crédito retroactivo, honesto sobre plan no respaldado
{
  const { generateDraftLearningSummaryDeterministic } = await import('../src/engines/autonomousDraftEngine');
  const d = mk([['Nocturne', 'JUNGLE'], ['Jax', 'TOP'], ['Galio', 'MID'], ['Ezreal', 'ADC'], ['Lux', 'SUPPORT']], [['Zaahen', 'TOP'], ['Taliyah', 'JUNGLE'], ['Rumble', 'ADC'], ['TwistedFate', 'MID'], ['TahmKench', 'SUPPORT']], BB, RB, 20);
  const hist: any[] = [
    { turnIndex: 6, type: 'PICK', side: 'BLUE', championId: 'Nocturne', role: 'JUNGLE', actor: 'USER' },
    { turnIndex: 17, type: 'PICK', side: 'BLUE', championId: 'Ezreal', role: 'ADC', actor: 'USER' },
  ];
  const sm: any = generateDraftLearningSummaryDeterministic(hist, d);
  const txt = JSON.stringify(sm);
  ok(!/Allied|forward initiation|uncontested|Enemy /.test(txt), 'resumen sin frases en inglés traducidas a medias');
  ok(!/PROTECT_THE_HYPERCARRY/.test(txt), 'resumen no expone claves internas');
  ok(/incompleta|ejecutable/.test(sm.winConditions.blue), 'resumen declara si el plan es ejecutable o incompleto');
  ok(!/sin atribuir jugadas automáticas|Cada decisión debe responder estrictamente/.test(txt), 'sin frases genéricas');
  ok(!sm.whatYouDidWell.some((x: string) => /Ejecución de \d+ decisión/.test(x)), 'sin crédito genérico por mera ejecución');
}

// 7) Comparador honesto sin información + orden de turno
{
  const c0 = compareCandidates(mk([], [], [], [], 0), ['Seraphine', 'Orianna'], undefined, { preset: 'RAPIDO' });
  ok(/no distingue/.test(c0.verdict) && /no significa que sean equivalentes/.test(c0.verdict), 'sin información: "no distingue", no afirma equivalencia');
  ok(c0.differences.some(x => /Diferencias estructurales/.test(x)), 'compare ofrece diferencias estructurales reales');
  const rep = recommendDecision(mk([], [], BB.slice(0, 3), RB.slice(0, 3), 6), undefined, { preset: 'RAPIDO' });
  ok(/Primer pick/.test(rep.best!.turnOrder!.reason), 'primer pick: la razón de turno explica el primer pick');
  const d = mk([['Nocturne', 'JUNGLE']], [['Zaahen', 'TOP', false], ['Taliyah', 'JUNGLE', false]], ['Zed', 'Yone', 'Aatrox'], ['Syndra', 'Jax', 'Camille'], 9);
  const r2 = recommendDecision(d, undefined, { preset: 'RAPIDO' });
  ok(/Doble pick/.test(r2.best!.turnOrder!.reason) || !r2.best!.turnOrder!.hasConsecutiveTurn, 'doble pick explica el combo asegurable y el costo de revelar');
}

if (failed) { console.error(`\n${failed} regresión(es) fallida(s)`); process.exit(1); }
console.log('\nTactical view: todas las regresiones OK');
