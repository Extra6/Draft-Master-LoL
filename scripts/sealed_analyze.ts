/**
 * Análisis estadístico PRE-REGISTRADO de la evaluación sellada (docs/sealed_eval_protocol.md §4–§6). Funciones puras sobre vectores pareados
 * por partida (orden temporal). No lee archivos sellados por sí mismo; se prueba con datos sintéticos.
 * Entrada por sistema: Δpct por partida (media pct picks ganadores − media pct picks perdedores) y, por rol, la diferencia de pct del pick ganador
 * menos el del perdedor en ese rol. Todos los vectores tienen la misma longitud y el mismo orden de partidas para A, B y C.
 */
export interface Paired { a: number[]; b: number[]; c: number[] }
export interface SealedInput extends Paired { byRole: Record<string, Paired>; calib: { eceA: number; eceC: number; logLossC: number; logLossConst: number } }
export type Verdict = 'MEJORA_PRACTICAMENTE_RELEVANTE' | 'MEJORA_RESPALDADA_NO_RELEVANTE' | 'NO_CONCLUYENTE' | 'REGRESION' | 'INVALIDA';
export const SEED = 20261228, BOOT = 2000, PERM = 10000;

function rng(seed: number) { let s = seed >>> 0; return () => ((s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296); }
const mean = (x: number[]) => x.reduce((p, c) => p + c, 0) / (x.length || 1);
const diff = (x: number[], y: number[]) => x.map((v, i) => v - y[i]);
export function pairedBootstrapCI(d: number[], level: number, seed = SEED, B = BOOT): [number, number] {
  const r = rng(seed), n = d.length, m: number[] = [];
  for (let b = 0; b < B; b++) { let t = 0; for (let i = 0; i < n; i++) t += d[Math.floor(r() * n)]; m.push(t / n); }
  m.sort((p, q) => p - q); const lo = (1 - level) / 2;
  return [m[Math.floor(lo * B)], m[Math.min(B - 1, Math.ceil((1 - lo) * B) - 1)]];
}
/** p de dos colas por cambio de signo (permutación pareada). */
export function signFlipP(d: number[], seed = SEED + 1, P = PERM): number {
  const r = rng(seed), obs = Math.abs(mean(d)); let ge = 0;
  for (let p = 0; p < P; p++) { let t = 0; for (const v of d) t += r() < 0.5 ? v : -v; if (Math.abs(t / d.length) >= obs - 1e-12) ge++; }
  return (ge + 1) / (P + 1);
}
export interface SealedResult { n: number; dCA: Stat; dCB: Stat; roles: Record<string, { dCA: number; ci95: [number, number] }>; halves: { dCA: [number, number]; dCB: [number, number] }; verdict: Verdict; reasons: string[] }
interface Stat { est: number; ci975: [number, number]; ci95: [number, number]; p: number }
const stat = (d: number[]): Stat => ({ est: mean(d), ci975: pairedBootstrapCI(d, 0.975), ci95: pairedBootstrapCI(d, 0.95, SEED + 2), p: signFlipP(d) });

export function analyzeSealed(inp: SealedInput, ctx: { prereqPass: boolean; dropped: number; total: number; codeHashesMatch: boolean }): SealedResult {
  const n = inp.a.length; const reasons: string[] = [];
  const dCA = diff(inp.c, inp.a), dCB = diff(inp.c, inp.b);
  const bad = !ctx.prereqPass || !ctx.codeHashesMatch || n === 0 || inp.b.length !== n || inp.c.length !== n || ctx.dropped / Math.max(1, ctx.total) > 0.02;
  const S = { dCA: stat(dCA), dCB: stat(dCB) };
  const roles: SealedResult['roles'] = {}; let posRoles = 0, roleRegress = false;
  for (const [k, v] of Object.entries(inp.byRole)) { const d = diff(v.c, v.a); const ci = pairedBootstrapCI(d, 0.95, SEED + 3); roles[k] = { dCA: mean(d), ci95: ci }; if (mean(d) > 0) posRoles++; if (ci[1] < -0.5) roleRegress = true; }
  const h = Math.floor(n / 2);
  const halves = { dCA: [mean(dCA.slice(0, h)), mean(dCA.slice(h))] as [number, number], dCB: [mean(dCB.slice(0, h)), mean(dCB.slice(h))] as [number, number] };
  if (bad) return { n, ...S, roles, halves, verdict: 'INVALIDA', reasons: [`prerrequisitos=${ctx.prereqPass}`, `hashes=${ctx.codeHashesMatch}`, `descartadas=${ctx.dropped}/${ctx.total}`, `longitudes=${n}/${inp.b.length}/${inp.c.length}`] };
  const supported = S.dCA.ci975[0] > 0 && S.dCB.ci975[0] > 0 && S.dCA.p < 0.025 && S.dCB.p < 0.025;
  const regression = S.dCA.ci975[1] < 0 || S.dCB.ci975[1] < 0 || roleRegress;
  const consistentTime = halves.dCA.every((x) => x > 0) && halves.dCB.every((x) => x > 0);
  const roleOk = posRoles >= 4 && !roleRegress;
  const calibOk = inp.calib.eceA + 0.01 >= inp.calib.eceC && inp.calib.logLossC <= inp.calib.logLossConst;
  let verdict: Verdict;
  if (regression) { verdict = 'REGRESION'; reasons.push('IC superior < 0 en algún contraste o regresión por rol'); }
  else if (supported && S.dCA.est >= 0.5 && S.dCB.est >= 0.3 && roleOk && calibOk && consistentTime) verdict = 'MEJORA_PRACTICAMENTE_RELEVANTE';
  else if (supported) { verdict = 'MEJORA_RESPALDADA_NO_RELEVANTE'; if (S.dCA.est < 0.5) reasons.push('D_CA < 0,50'); if (S.dCB.est < 0.3) reasons.push('D_CB < 0,30'); if (!roleOk) reasons.push('roles'); if (!calibOk) reasons.push('calibración'); if (!consistentTime) reasons.push('consistencia temporal'); }
  else { verdict = 'NO_CONCLUYENTE'; reasons.push('algún IC97,5 % contiene 0'); }
  return { n, ...S, roles, halves, verdict, reasons };
}
