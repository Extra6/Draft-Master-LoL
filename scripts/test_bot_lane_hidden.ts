/**
 * Bot lane con integrante rival oculto: hipótesis ponderadas, valor propio vs valor del dúo,
 * dispersión → confianza, y actualización al revelarse. Ejecutar: npx tsx scripts/test_bot_lane_hidden.ts
 */
import { DraftSlot, DraftState, Role } from '../src/types';
import { applyAction, recommendDecision, compareCandidates } from '../src/engines/decision';
import { hiddenDuoLane, realizedValue } from '../src/engines/decision/evaluator';
import { calculateLaneValue } from '../src/utils/laneValueEngine';
import { getChampionRoleProfile } from '../src/utils/championRoles';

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
const BB = ['Zed', 'Yone', 'Aatrox', 'Lulu', 'Braum'], RB = ['Syndra', 'Jax', 'Camille', 'Varus', 'Ahri'];
const duoLane = (adc: string, sup: string, eAdc: string, eSup: string) => calculateLaneValue({
  ally: { championId: adc, role: 'ADC' }, opponent: { championId: eAdc, role: 'ADC' },
  allySupport: { championId: sup, role: 'SUPPORT' }, opponentSupport: { championId: eSup, role: 'SUPPORT' },
}).laneValue;

// Estado base: nuestro ADC Draven y el ADC rival KogMaw; el soporte rival (R5) está oculto en B5.
const hiddenSup = mk([['Ornn', 'TOP'], ['Viego', 'JUNGLE'], ['Orianna', 'MID'], ['Draven', 'ADC']],
  [['Gnar', 'TOP'], ['Sejuani', 'JUNGLE'], ['Viktor', 'MID'], ['Kog\'Maw', 'ADC']], BB, RB, 18);
const withSup = (d: DraftState, s: string) => applyAction(d, { kind: 'PICK', side: 'BLUE', championId: s, role: 'SUPPORT' })!;

// 1. Las hipótesis son legales, reales y el valor esperado se reconstruye independientemente
{
  const hd = hiddenDuoLane(withSup(hiddenSup, 'Nautilus'), 'BLUE', 'Draven', 'Nautilus')!;
  const taken = new Set([...BB, ...RB, 'Ornn', 'Viego', 'Orianna', 'Draven', 'Nautilus', 'Gnar', 'Sejuani', 'Viktor', 'Kog\'Maw'].map(x => x.toLowerCase().replace(/'/g, '')));
  const legal = hd.hypotheses.every(h => !taken.has(h.id.toLowerCase().replace(/'/g, '')) && getChampionRoleProfile(h.id).primaryRole === 'SUPPORT');
  ok(hd.missingRole === 'SUPPORT' && legal, `hipótesis (${hd.hypotheses.length}) = soportes de rol principal, sin bans ni picks`);
  ok(Math.abs(hd.hypotheses.reduce((a, h) => a + h.weight, 0) - 1) < 1e-9, 'los pesos de las hipótesis suman 1');
  const rebuilt = hd.hypotheses.reduce((a, h) => a + h.weight * duoLane('Draven', 'Nautilus', 'Kog\'Maw', h.id), 0);
  ok(Math.abs(rebuilt - hd.duoLane) < 1e-6, `el valor esperado (${hd.duoLane.toFixed(2)}) se reconstruye desde el motor de dúo por hipótesis`);
  const lanes = hd.hypotheses.map(h => h.lane);
  ok(hd.duoLane > Math.min(...lanes) + 1 && hd.duoLane < Math.max(...lanes) - 1, 'el valor esperado no colapsa al peor ni al mejor caso (sin penalización arbitraria)');
  ok(Math.max(...hd.hypotheses.map(h => h.weight)) < 0.5, 'ninguna hipótesis concentra la mayoría del peso (no se finge conocer la identidad)');
}

// 2. Valor propio del ADC vs valor adicional del dúo
{
  const hd = hiddenDuoLane(withSup(hiddenSup, 'Nautilus'), 'BLUE', 'Draven', 'Nautilus')!;
  const solo = calculateLaneValue({ ally: { championId: 'Draven', role: 'ADC' }, opponent: { championId: 'Kog\'Maw', role: 'ADC' } }).laneValue;
  ok(Math.abs(hd.soloLane - solo) < 1e-6, `soloLane (${hd.soloLane.toFixed(1)}) = valor 1v1 del ADC, independiente del soporte propio`);
  const soloOf = (s: string) => hiddenDuoLane(withSup(hiddenSup, s), 'BLUE', 'Draven', s)!.soloLane;
  ok(Math.abs(soloOf('Nautilus') - soloOf('Soraka')) < 1e-6, 'el valor propio del ADC no cambia con el soporte aliado');
  const extra = ['Nautilus', 'Leona', 'Yuumi', 'Soraka'].map(s => hiddenDuoLane(withSup(hiddenSup, s), 'BLUE', 'Draven', s)!.duoLane - solo);
  ok(new Set(extra.map(e => e.toFixed(1))).size >= 3, `el aporte del dúo difiere entre soportes aliados (${extra.map(e => e.toFixed(1)).join(', ')})`);
}

// 3. Soportes rivales distintos revelados producen valores distintos de dúo (capacidades, simetría)
{
  const sups = ['Nautilus', 'Leona', 'Yuumi', 'Soraka'];
  const vals = sups.map(s => duoLane('Draven', 'Thresh', 'Kog\'Maw', s));
  ok(Math.max(...vals) - Math.min(...vals) >= 3, `con Draven+Thresh, el soporte rival revelado mueve la línea (${sups.map((s, i) => s + '=' + vals[i].toFixed(1)).join(', ')})`);
  const sym = sups.every(s => Math.abs(duoLane('Draven', 'Thresh', 'Kog\'Maw', s) + duoLane('Kog\'Maw', s, 'Draven', 'Thresh') - 100) <= 2);
  ok(sym, 'el valor del dúo es simétrico: lo que gana un lado lo pierde el otro (±2)');
}

// 4. Incertidumbre → valor global y confianza; ausencia de dúo oculto cuando ya se reveló
{
  const child = withSup(hiddenSup, 'Soraka');
  const rv = realizedValue(child, 'BLUE');
  ok(Boolean(rv.botHidden) && (rv.botHidden!.overallSpread ?? 0) > 0, `soporte rival oculto: la dispersión entre hipótesis mueve el valor global ${rv.botHidden?.overallSpread} pts`);
  const rep = recommendDecision(hiddenSup, undefined, { preset: 'EQUILIBRADO' });
  ok(rep.confidence.reasons.some(r => /aún oculto/.test(r)) || (rep.best && /oculto/.test(JSON.stringify(rep.consequences ?? {}))), 'la confianza o las consecuencias explican la incertidumbre del soporte oculto');
  const revealed = mk([['Ornn', 'TOP'], ['Viego', 'JUNGLE'], ['Orianna', 'MID'], ['Draven', 'ADC'], ['Thresh', 'SUPPORT']],
    [['Gnar', 'TOP'], ['Sejuani', 'JUNGLE'], ['Viktor', 'MID'], ['Kog\'Maw', 'ADC'], ['Soraka', 'SUPPORT']], BB, RB, 20);
  const rr = realizedValue(revealed, 'BLUE');
  ok(!rr.botHidden, 'con el soporte rival revelado no hay hipótesis: se usa el dúo real');
}

// 5. Revelado el soporte, la recomendación de NUESTRO soporte reacciona (ADC rival oculto → hipótesis sobre el ADC)
{
  const mkRevealed = (sup: string) => mk([['Ornn', 'TOP'], ['Viego', 'JUNGLE'], ['Draven', 'ADC']],
    [['Gnar', 'TOP'], ['Sejuani', 'JUNGLE'], ['Viktor', 'MID'], [sup, 'SUPPORT']], BB, RB, 17);
  const cands = ['Nautilus', 'Alistar', 'Soraka', 'Janna', 'Thresh'];
  const table: Record<string, Record<string, number>> = {};
  for (const e of ['Nautilus', 'Leona', 'Yuumi', 'Soraka']) {
    const d = mkRevealed(e);
    const rv = realizedValue(withSup(d, 'Alistar'), 'BLUE');
    ok(rv.botHidden?.missingRole === 'ADC', `soporte rival ${e} revelado y ADC oculto: hipótesis sobre el ADC rival`);
    const cmp = compareCandidates(d, cands, undefined, { preset: 'RAPIDO' });
    table[e] = Object.fromEntries(cmp.compared.map(c => [c.championName, c.laneValue]));
  }
  const laneByEnemy = ['Nautilus', 'Leona', 'Yuumi', 'Soraka'].map(e => table[e]['Alistar']);
  ok(Math.max(...laneByEnemy) - Math.min(...laneByEnemy) >= 1, `el valor de línea de nuestro soporte cambia según el soporte rival revelado (${laneByEnemy.join(', ')})`);
}

console.log(failed ? `\n${failed} prueba(s) fallaron` : '\nTodas las pruebas de bot lane oculto pasaron');
process.exit(failed ? 1 : 0);
