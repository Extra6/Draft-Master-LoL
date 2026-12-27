/**
 * Adaptador HISTÓRICO: registros por pick del evaluador (`--export-picks`, un registro por pick y por sistema) → vectores pareados por partida
 * para `analyzeSealed` (scripts/sealed_analyze.ts). Función pura; solo valida en memoria.
 *
 * Garantías (cada una con test):
 *  - Emparejado SOLO por matchId; el orden de salida es (timestampMs, matchId), independiente del orden de entrada.
 *  - Clave de pick = (sistema, matchId, side, role). Duplicada ⇒ la partida se invalida (no se elige "la primera").
 *  - Una partida entra SOLO si los TRES sistemas tienen exactamente los mismos 10 picks (5 por lado, 1 por rol y lado), con idéntico
 *    campeón real, resultado y timestamp; si no, se excluye de A, B y C a la vez (nunca exclusión diferencial), con motivo contado.
 *  - Percentiles finitos en [0,1]; ganador/perdedor consistentes (un lado ganó, el otro perdió). Nada se imputa.
 *  - Δpct de la partida = 100·(media pct de los 5 picks ganadores − media pct de los 5 perdedores); por rol = 100·(pct ganador − pct perdedor).
 *  - Guardas anti-sellado: `forbidIds` (manifiesto sellado) y `maxTimestampMs` (corte de entrenamiento del protocolo): cualquier registro
 *    prohibido lanza error (no se filtra en silencio).
 */
import crypto from 'node:crypto';

export interface Slot { role: string; championId: string | null }
/** Formato REAL de `eval_recommender --export-picks` (verificado contra un export real): side BLUE|RED, roles TOP|JUNGLE|MID|ADC|SUPPORT. */
export interface PickRecord {
  ranker: string; matchId: string; side: string; role: string; percentile: number; won: boolean; actualChampionId: string; timestampMs: number;
  visibleBlue?: Slot[]; visibleRed?: Slot[]; blueBans?: string[]; redBans?: string[]; revealK?: number; visiblePicks?: number; scope?: string; pickOrderMode?: string; patch?: string;
}
export const ROLES = ['TOP', 'JUNGLE', 'MID', 'ADC', 'SUPPORT'] as const;
export const SIDES = ['BLUE', 'RED'] as const;
export type ExclusionReason = 'duplicate_pick' | 'incomplete_in_some_system' | 'invalid_value' | 'inconsistent_board' | 'inconsistent_outcome' | 'inconsistent_identity' | 'bad_roster' | 'not_in_expected_cohort';
export interface AdapterOptions { rankers: { a: string; b: string; c: string }; expectedMatchIds?: readonly string[]; forbidIds?: ReadonlySet<string>; maxTimestampMs?: number; maxDropFraction?: number }
export interface Paired3 { a: number[]; b: number[]; c: number[] }
export interface AdapterOutput {
  matchIds: string[]; timestamps: number[]; a: number[]; b: number[]; c: number[]; byRole: Record<string, Paired3>;
  report: { recordsIn: number; matchesSeen: number; matchesKept: number; excluded: Record<ExclusionReason, number>; excludedIds: Record<string, ExclusionReason>; missingExpected: number; dropFraction: number; outputSha256: string };
}
const canon = (x: unknown) => JSON.stringify(x ?? null);
const obsKey = (r: PickRecord) => canon([r.scope, r.pickOrderMode, r.revealK, r.visiblePicks, r.visibleBlue, r.visibleRed, r.blueBans, r.redBans, r.patch]);
const REASONS: ExclusionReason[] = ['duplicate_pick', 'incomplete_in_some_system', 'invalid_value', 'inconsistent_board', 'inconsistent_outcome', 'inconsistent_identity', 'bad_roster', 'not_in_expected_cohort'];

export function adaptPickRecords(records: readonly PickRecord[], o: AdapterOptions): AdapterOutput {
  const sys = [o.rankers.a, o.rankers.b, o.rankers.c];
  if (new Set(sys).size !== 3) throw new Error('A, B y C deben ser sistemas distintos');
  for (const r of records) {
    if (o.forbidIds?.has(r.matchId)) throw new Error(`registro de partida SELLADA (${r.matchId}): el adaptador histórico no corre sobre datos sellados`);
    if (o.maxTimestampMs !== undefined && !(r.timestampMs <= o.maxTimestampMs)) throw new Error(`registro posterior al corte histórico (${r.matchId})`);
  }
  const bad = new Map<string, ExclusionReason>(); const mark = (id: string, why: ExclusionReason) => { if (!bad.has(id)) bad.set(id, why); };
  // matchId -> sistema -> "side|role" -> registro
  const idx = new Map<string, Map<string, Map<string, PickRecord>>>();
  let recordsIn = 0;
  for (const r of records) {
    if (!sys.includes(r.ranker)) continue; // otros sistemas del export no participan
    recordsIn++;
    const id = String(r.matchId ?? '');
    if (!id) throw new Error('registro sin matchId');
    if (!Number.isFinite(r.percentile) || r.percentile < 0 || r.percentile > 1 || typeof r.won !== 'boolean' || !Number.isFinite(r.timestampMs) || r.timestampMs <= 0 || !r.actualChampionId || !(ROLES as readonly string[]).includes(r.role) || !(SIDES as readonly string[]).includes(r.side)) { mark(id, 'invalid_value'); }
    const m = idx.get(id) ?? new Map(); idx.set(id, m);
    const s = m.get(r.ranker) ?? new Map(); m.set(r.ranker, s);
    const k = `${r.side}|${r.role}`;
    if (s.has(k)) mark(id, 'duplicate_pick'); else s.set(k, r);
  }
  if (o.expectedMatchIds) { const exp = new Set(o.expectedMatchIds); for (const id of idx.keys()) if (!exp.has(id)) mark(id, 'not_in_expected_cohort'); }
  const keep: { id: string; ts: number; d: [number, number, number]; role: Record<string, [number, number, number]> }[] = [];
  for (const [id, m] of idx) {
    if (bad.has(id)) continue;
    const need = SIDES.flatMap((sd) => ROLES.map((rl) => `${sd}|${rl}`));
    if (sys.some((x) => !m.has(x))) { mark(id, 'incomplete_in_some_system'); continue; }
    if (sys.some((x) => { const s = m.get(x)!; return s.size !== 10 || need.some((k) => !s.has(k)); })) { mark(id, 'incomplete_in_some_system'); continue; }
    const ref = m.get(sys[0])!; let ok = true; let why: ExclusionReason = 'bad_roster';
    const blueWon = ref.get('BLUE|TOP')!.won;
    for (const k of need) { if (ref.get(k)!.won !== (k.startsWith('BLUE') ? blueWon : !blueWon)) { ok = false; why = 'inconsistent_outcome'; } }
    for (const x of sys.slice(1)) for (const k of need) {
      const p = ref.get(k)!, q = m.get(x)!.get(k)!;
      if (p.won !== q.won) { ok = false; why = 'inconsistent_outcome'; }
      if (p.actualChampionId !== q.actualChampionId || p.timestampMs !== q.timestampMs || obsKey(p) !== obsKey(q)) { ok = false; why = 'inconsistent_identity'; }
    }
    // Coherencia interna del tablero (equipo/rol/campeón): los 10 campeones reales son distintos y cada tablero visible coincide con ellos, con el hueco = el pick oculto.
    if (ok) { const champ = new Map<string, string>(); for (const k of need) champ.set(k, ref.get(k)!.actualChampionId);
      if (new Set(champ.values()).size !== 10) { ok = false; why = 'inconsistent_board'; }
      else for (const k of need) { const r = ref.get(k)!; for (const [sd, vb] of [['BLUE', r.visibleBlue], ['RED', r.visibleRed]] as const) {
        if (!vb) continue; if (vb.length !== 5) { ok = false; why = 'inconsistent_board'; break; }
        for (const sl of vb) { const kk = `${sd}|${sl.role}`; const own = kk === k; if (!champ.has(kk) || (own ? sl.championId !== null : sl.championId !== champ.get(kk))) { ok = false; why = 'inconsistent_board'; } } } } }
    if (!ok) { mark(id, why); continue; }
    const per = sys.map((x) => { const s = m.get(x)!; const w: number[] = [], l: number[] = []; const rr: Record<string, number> = {};
      for (const rl of ROLES) { const pb = s.get(`BLUE|${rl}`)!, pr = s.get(`RED|${rl}`)!; const win = pb.won ? pb : pr, lose = pb.won ? pr : pb; w.push(win.percentile); l.push(lose.percentile); rr[rl] = 100 * (win.percentile - lose.percentile); }
      const mw = w.reduce((p, c) => p + c, 0) / 5, ml = l.reduce((p, c) => p + c, 0) / 5; return { d: 100 * (mw - ml), rr }; });
    const role: Record<string, [number, number, number]> = {}; for (const rl of ROLES) role[rl] = [per[0].rr[rl], per[1].rr[rl], per[2].rr[rl]];
    keep.push({ id, ts: ref.get('BLUE|TOP')!.timestampMs, d: [per[0].d, per[1].d, per[2].d], role });
  }
  keep.sort((x, y) => x.ts - y.ts || (x.id < y.id ? -1 : x.id > y.id ? 1 : 0));
  const excluded = Object.fromEntries(REASONS.map((r) => [r, 0])) as Record<ExclusionReason, number>;
  const excludedIds: Record<string, ExclusionReason> = {};
  for (const [id, why] of [...bad.entries()].sort()) { excluded[why]++; excludedIds[id] = why; }
  const missingExpected = o.expectedMatchIds ? o.expectedMatchIds.filter((id) => !idx.has(id)).length : 0;
  const denom = o.expectedMatchIds ? o.expectedMatchIds.length : idx.size;
  const dropFraction = denom ? (bad.size - (o.expectedMatchIds ? excluded.not_in_expected_cohort : 0) + missingExpected) / denom : 0;
  if (o.maxDropFraction !== undefined && dropFraction > o.maxDropFraction) throw new Error(`descarte ${(dropFraction * 100).toFixed(2)}% > máximo ${(o.maxDropFraction * 100).toFixed(2)}%`);
  const out: AdapterOutput = {
    matchIds: keep.map((k) => k.id), timestamps: keep.map((k) => k.ts), a: keep.map((k) => k.d[0]), b: keep.map((k) => k.d[1]), c: keep.map((k) => k.d[2]),
    byRole: Object.fromEntries(ROLES.map((rl) => [rl, { a: keep.map((k) => k.role[rl][0]), b: keep.map((k) => k.role[rl][1]), c: keep.map((k) => k.role[rl][2]) }])),
    report: { recordsIn, matchesSeen: idx.size, matchesKept: keep.length, excluded, excludedIds, missingExpected, dropFraction, outputSha256: '' },
  };
  out.report.outputSha256 = crypto.createHash('sha256').update(JSON.stringify([out.matchIds, out.a, out.b, out.c, out.byRole])).digest('hex');
  return out;
}
