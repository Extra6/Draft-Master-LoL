/**
 * Fuzz de invariantes del motor de decisión: drafts aleatorios (semilla fija) y comprobaciones que nunca deben fallar.
 * Ejecutar: npx tsx scripts/fuzz_decision_engine.ts [N]
 */
import { DraftState, Role } from '../src/types';
import { applyAction, availableChampions, getActiveTurn, resolveRoster, takenSet, norm, openRolesOf } from '../src/engines/decision/draftModel';
import { recommendDecision } from '../src/engines/decision';
import { getRoleViabilityAssessment } from '../src/utils/championRoles';

const N = Number(process.argv[2]) || 40;
let seed = 1234567;
const rnd = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296);
const pick = <T,>(a: T[]) => a[Math.floor(rnd() * a.length)];
const ROLES: Role[] = ['TOP', 'JUNGLE', 'MID', 'ADC', 'SUPPORT'];
const roster = resolveRoster();
const empty = (): DraftState => ({
  bluePicks: ROLES.map((role) => ({ championId: null, role, isAssigned: false })),
  redPicks: ROLES.map((role) => ({ championId: null, role, isAssigned: false })),
  blueBans: [], redBans: [], turnIndex: 0, playerSide: 'BLUE',
} as DraftState);

const problems: string[] = [];
const bad = (ctx: string, msg: string) => { problems.push(`${ctx}: ${msg}`); };
const finite = (x: unknown) => typeof x === 'number' && Number.isFinite(x);

for (let g = 0; g < N; g++) {
  let d = empty();
  const stopAt = 1 + Math.floor(rnd() * 18);
  for (let t = 0; t < stopAt; t++) {
    const turn = getActiveTurn(d);
    if (!turn) break;
    const avail = availableChampions(d, roster);
    const c = pick(avail);
    let next: DraftState | null = null;
    if (turn.type === 'BAN') next = applyAction(d, { kind: 'BAN', side: turn.side, championId: c.id });
    else {
      const open = openRolesOf(d, turn.side);
      next = applyAction(d, { kind: 'PICK', side: turn.side, championId: c.id, role: pick(open) });
    }
    if (!next) break;
    d = next;
  }
  const turn = getActiveTurn(d);
  if (!turn) continue;
  const focusRole = pick(ROLES);
  for (const variant of [{ competitive: false }, { competitive: true }, { competitive: false, focus: focusRole }, { competitive: true, focus: focusRole }] as { competitive: boolean; focus?: Role }[]) {
    const competitive = variant.competitive;
    const onlyRoles = variant.focus ? [variant.focus] : undefined;
    const ctx = `g${g} t${d.turnIndex} ${turn.side} ${turn.type} comp=${competitive} foco=${variant.focus ?? '-'}`;
    let rep;
    try {
      rep = recommendDecision(d, roster, { preset: 'RAPIDO', competitiveMode: competitive, onlyRoles } as any);
    } catch (e: any) { bad(ctx, `lanzó excepción: ${e?.message}`); continue; }
    const taken = takenSet(d);
    const all = [rep.best, ...rep.alternatives].filter(Boolean) as NonNullable<typeof rep.best>[];
    if (!rep.best) { bad(ctx, 'sin mejor opción con draft en curso'); continue; }
    for (const o of all) {
      const a = o.action;
      if (a.kind !== turn.type) bad(ctx, `acción ${a.kind} en turno ${turn.type}`);
      if (a.side !== turn.side) bad(ctx, `lado ${a.side} en turno de ${turn.side}`);
      if (taken.has(norm(a.championId))) bad(ctx, `recomienda ${a.championId} ya tomado/baneado`);
      if (a.kind === 'PICK' && (!a.role || !openRolesOf(d, a.side).includes(a.role) && !a.displacedRole)) bad(ctx, `pick ${a.championId} en rol no abierto ${a.role}`);
      for (const k of ['searchValue', 'immediateValue'] as const) if (!finite((o as any)[k])) bad(ctx, `${k} no finito en ${a.championId}`);
      if (o.effectiveValue !== undefined && !finite(o.effectiveValue)) bad(ctx, `effectiveValue no finito`);
    }
    if (rep.best.action.kind === 'PICK' && rep.best.action.role && getRoleViabilityAssessment(rep.best.action.championId, rep.best.action.role, []).tier === 'NON_VIABLE') bad(ctx, `mejor pick NO viable: ${rep.best.action.championId} ${rep.best.action.role}`);
    const key = (o: any) => o.effectiveValue ?? o.searchValue;
    // Diseño: los roles confiables (ESTABLECIDO/FLEX_VIABLE) se ordenan antes que los de rol situacional/fuera de meta aunque estos
    // puntúen más (p. ej. un ADC jugado de MID por el foco de rol); solo se compara contra el mejor entre roles de igual confiabilidad.
    const reliable = (o: any) => !o.roleStanding || o.roleStanding === 'ESTABLECIDO' || o.roleStanding === 'FLEX_VIABLE';
    for (const o of rep.alternatives) if ((reliable(o) || !reliable(rep.best)) && key(o) > key(rep.best) + (turn.type === "BAN" ? 0.26 : 1e-6)) bad(ctx, `alternativa ${o.action.championId} supera al mejor (${key(o)} > ${key(rep.best)})`);
    if (variant.focus && rep.best.action.kind === 'BAN' && getRoleViabilityAssessment(rep.best.action.championId, variant.focus, []).tier === 'NON_VIABLE') bad(ctx, `con foco ${variant.focus}, el ban ${rep.best.action.championId} no es viable en ese rol`);
    const ids = new Set(all.map((o) => `${o.action.championId}|${o.action.role ?? ''}`));
    if (ids.size !== all.length) bad(ctx, 'alternativas duplicadas');
    for (const k of ['lane', 'composition', 'overall'] as const) if (!finite(rep.currentValue[k])) bad(ctx, `currentValue.${k} no finito`);
    const rep2 = recommendDecision(d, roster, { preset: 'RAPIDO', competitiveMode: competitive, onlyRoles } as any);
    if (rep2.best?.action.championId !== rep.best.action.championId || rep2.best?.searchValue !== rep.best.searchValue) bad(ctx, 'no determinista');
  }
}
console.log(problems.length ? `${problems.length} problema(s):\n` + [...new Set(problems)].slice(0, 40).join('\n') : `Fuzz OK (${N} drafts × 4 variantes)`);
process.exit(problems.length ? 1 : 0);
