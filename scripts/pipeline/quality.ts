/**
 * Calidad de partidas y especificación de completitud de timelines (validationVersion / timelineSpecVersion).
 * Única fuente de verdad de la elegibilidad: TODO consumidor (core, features, agregación, entrenamiento, evaluación) debe pasar por
 * `isMainEligible` / `isFullEligible`. Nada aquí usa estadísticas finales para "adivinar" AFK: sólo evidencia de partida (timePlayed,
 * flags de rendición) y de timeline (progreso de xp/cs entre marcas, posiciones en frames completos).
 */
export const VALIDATION_VERSION = 2;
export const TIMELINE_SPEC_VERSION = 1;
export const SOLO_QUEUE = 420;
export const MARKS_REQUIRED = [5, 10, 15] as const;
export const ROLE_ORDER = ['TOP', 'JUNGLE', 'MID', 'ADC', 'SUPPORT'] as const;

export type TimelineSpec = 'S2_FULL' | 'S1_SNAPSHOT' | 'PARTIAL' | 'NONE';
export type BansStatus = 'BANS_COMPLETE_10' | 'BANS_SLOTS_FULL_SOME_EMPTY' | 'BANS_INCOMPLETE' | 'BANS_CORRUPT';
export type QualityStatus = 'VALID_FULL' | 'REFERENCE_SNAPSHOT' | 'REFERENCE_NO_TIMELINE' | 'REFERENCE_PARTIAL_TIMELINE' | 'EXCLUDED';
export type ExclusionCategory = 'REMAKE_CONFIRMED' | 'EARLY_SURRENDER_UNEXPLAINED' | 'SHORT_GAME_SUSPICIOUS' | 'ABANDON_OR_AFK_EVIDENCE' | 'ROLE_AMBIGUOUS' | 'DATA_CORRUPT' | 'TIMELINE_INCOMPLETE' | 'OTHER_INTEGRITY';

export interface QMatch { matchId: string; patch: string | null; queueId: number | null; durationSec: number; winTeam: number | null; earlySurrender: boolean; surrender?: boolean | null }
export interface QPart { pid: number; teamId: number; role: string | null; individualPosition?: string | null; championId: number; win: boolean; kills: number; deaths: number; assists: number; cs: number; goldEarned?: number; timePlayed?: number | null; teamEarlySurrendered?: boolean | null }
export interface QBan { teamId: number; championId: number; pickTurn: number }
/** Resumen de timeline por partida (snapshot compacto o completo). */
export interface QTimeline {
  kind: 'snapshot' | 'full';
  /** snapshot: filas [oro,xp,cs]×marcas(5,10,15,20,25) por participante (índice pid-1) o null */
  s?: (number[] | null)[];
  /** full: frames por minuto: t (ms) y, por pid 1..10, [gold,xp,level,cs,jungleCs,dmg,x,y,currentGold] */
  frames?: { t: number; p: (number[] | null)[] }[];
  frameInterval?: number;
  /** full: conteos reconstruidos desde eventos */
  kills?: number[]; deaths?: number[]; assists?: number[]; purchases?: number[]; hasEvents?: boolean; gameEndTs?: number | null;
}
export interface Quality {
  matchId: string; patch: string | null; durationSec: number; validationVersion: number; timelineSpecVersion: number;
  /** true SOLO si: timeline COMPLETO (S2_FULL: frames + eventos) y todos los controles superados. Un snapshot compacto NUNCA es válido. */
  isCompetitiveValid: boolean; qualityStatus: QualityStatus; exclusionReasons: string[]; exclusionCategories: ExclusionCategory[]; exclusionNotes: string[];
  timelineCompleteness: TimelineSpec; timelineNotes: string[]; timelineRecoverable: boolean;
  bansStatus: BansStatus; bansSlots: number; bansReal: number; bansNotes: string[];
  tier: 'A_VALID' | 'B_REFERENCE' | 'X_EXCLUDED';
}
/** Elegibilidad del dataset competitivo principal: únicamente timeline COMPLETO (S2_FULL). */
export const isMainEligible = (q: Pick<Quality, 'isCompetitiveValid' | 'timelineCompleteness'>) => q.isCompetitiveValid === true && q.timelineCompleteness === 'S2_FULL';
const CATEGORY: Record<string, ExclusionCategory> = { remake_confirmed: 'REMAKE_CONFIRMED', early_surrender_long_game_unexplained: 'EARLY_SURRENDER_UNEXPLAINED', short_game_suspicious: 'SHORT_GAME_SUSPICIOUS', afk_timePlayed_below_duration: 'ABANDON_OR_AFK_EVIDENCE', afk_never_played: 'ABANDON_OR_AFK_EVIDENCE', afk_timeline_inactivity: 'ABANDON_OR_AFK_EVIDENCE', roles_ambiguous: 'ROLE_AMBIGUOUS', winner_missing: 'DATA_CORRUPT', winner_inconsistent: 'DATA_CORRUPT', participants_count: 'DATA_CORRUPT', invalid_champion: 'DATA_CORRUPT', duplicate_champion: 'DATA_CORRUPT', negative_values: 'DATA_CORRUPT', duration_impossible: 'DATA_CORRUPT', patch_missing: 'DATA_CORRUPT', queue_not_solo: 'OTHER_INTEGRITY', timeline_missing: 'TIMELINE_INCOMPLETE', timeline_partial: 'TIMELINE_INCOMPLETE', timeline_snapshot_only: 'TIMELINE_INCOMPLETE' };

const EMPTY = (c: number) => !(c > 0);

// ---------------- bans ----------------
export function assessBans(m: { matchId: string }, parts: QPart[], bans: QBan[]): { status: BansStatus; slots: number; real: number; notes: string[] } {
  const notes: string[] = []; const slots = bans.length; const real = bans.filter((b) => !EMPTY(b.championId)).length;
  let corrupt = false; const bad = (s: string) => { corrupt = true; notes.push(s); };
  const teams = new Set(bans.map((b) => b.teamId));
  for (const t of teams) if (t !== 100 && t !== 200) bad('team_association_invalid');
  for (const t of [100, 200]) if (bans.filter((b) => b.teamId === t).length > 5) bad('more_than_5_slots_per_team');
  const turns = bans.map((b) => b.pickTurn).filter((x) => x !== undefined && x !== null);
  if (new Set(turns).size !== turns.length) bad('pickTurn_duplicated');
  const champs = bans.filter((b) => !EMPTY(b.championId)).map((b) => b.championId);
  // Evidencia en 112,486 partidas reales: ambos equipos PUEDEN banear el mismo campeón (duplicado entre equipos legítimo, 0 duplicados dentro de un equipo).
  for (const t of [100, 200]) { const mine = bans.filter((b) => b.teamId === t && !EMPTY(b.championId)).map((b) => b.championId); if (new Set(mine).size !== mine.length) bad('duplicate_ban_within_team'); }
  if (new Set(champs).size !== champs.length) notes.push('same_champion_banned_by_both_teams');
  // Patrón observado sin excepciones en los datos reales: equipo 100 → pickTurn 1..5, equipo 200 → 6..10
  for (const b of bans) if ((b.teamId === 100 && !(b.pickTurn >= 1 && b.pickTurn <= 5)) || (b.teamId === 200 && !(b.pickTurn >= 6 && b.pickTurn <= 10))) { bad('pickTurn_team_pattern_violated'); break; }
  const picked = new Set(parts.map((p) => p.championId));
  if (champs.some((c) => picked.has(c))) bad('banned_champion_was_picked');
  if (bans.some((b) => typeof b.championId !== 'number' || b.championId < -1)) bad('invalid_champion_id');
  if (corrupt) return { status: 'BANS_CORRUPT', slots, real, notes };
  const per = [100, 200].map((t) => bans.filter((b) => b.teamId === t).length);
  if (per[0] !== 5 || per[1] !== 5) { notes.push(`slots_per_team=${per.join('/')}`); return { status: 'BANS_INCOMPLETE', slots, real, notes }; }
  if (real === 10) return { status: 'BANS_COMPLETE_10', slots, real, notes };
  notes.push(`empty_slots=${10 - real}`); return { status: 'BANS_SLOTS_FULL_SOME_EMPTY', slots, real, notes };
}

// ---------------- timeline ----------------
export interface TLAssessment { spec: TimelineSpec; notes: string[]; recoverable: boolean; legitimatelyShortForMarks: boolean; inactive: number[] }
/** Evalúa completitud. `recoverable`: un timeline parcial/ausente que una (re)descarga completa de Match-V5 podría resolver. */
export function assessTimeline(tl: QTimeline | null, m: QMatch, parts: QPart[]): TLAssessment {
  const notes: string[] = []; const dur = m.durationSec;
  if (!tl) return { spec: 'NONE', notes: ['no_timeline'], recoverable: true, legitimatelyShortForMarks: false, inactive: [] };
  const inactive: number[] = [];
  if (tl.kind === 'snapshot') {
    const s = tl.s ?? []; const present = s.filter((r) => Array.isArray(r) && r.length >= 15).length;
    if (present === 0) {
      const short = dur < 25 * 60; notes.push(short ? 'snapshot_has_no_rows_game_shorter_than_25min_format_limit' : 'snapshot_rows_missing');
      return { spec: 'PARTIAL', notes, recoverable: true, legitimatelyShortForMarks: false, inactive };
    }
    if (present < 10 || s.length !== 10) { notes.push(`snapshot_rows=${present}/10`); return { spec: 'PARTIAL', notes, recoverable: true, legitimatelyShortForMarks: false, inactive }; }
    let ok = true;
    s.forEach((r, i) => {
      const row = r as number[];
      for (let k = 0; k < row.length; k++) if (!Number.isFinite(row[k]) || row[k] < 0) { ok = false; notes.push(`invalid_value_pid${i + 1}`); }
      for (let k = 1; k < row.length / 3; k++) for (let f = 0; f < 3; f++) if (row[3 * k + f] < row[3 * (k - 1) + f]) { ok = false; notes.push(`non_monotonic_pid${i + 1}`); }
      if (!(row[0] > 0) || !(row[1] > 0)) { ok = false; notes.push(`gold_or_xp_zero_at_5min_pid${i + 1}`); }
      for (let k = 1; k < row.length / 3; k++) if (row[3 * k + 1] === row[3 * (k - 1) + 1] && row[3 * k + 2] === row[3 * (k - 1) + 2]) inactive.push(i + 1);
    });
    return { spec: ok ? 'S1_SNAPSHOT' : 'PARTIAL', notes: [...new Set(notes)], recoverable: !ok, legitimatelyShortForMarks: false, inactive: [...new Set(inactive)] };
  }
  // full
  const fr = tl.frames ?? []; const iv = tl.frameInterval ?? 60000;
  if (iv !== 60000) notes.push(`frame_interval=${iv}`);
  if (fr.length < 2) { notes.push('frames_missing'); return { spec: 'PARTIAL', notes, recoverable: true, legitimatelyShortForMarks: false, inactive }; }
  let bad = iv !== 60000;
  const last = fr[fr.length - 1].t;
  const endMs = dur * 1000;
  const truncated = last < endMs - 75_000; const expectFrames = Math.floor(dur / 60);
  if (truncated) { notes.push(`truncated_last_frame_${Math.round(last / 1000)}s_of_${dur}s`); bad = true; }
  if (fr.length < expectFrames) { notes.push(`frames_${fr.length}_lt_expected_${expectFrames}`); bad = true; }
  for (let i = 0; i < fr.length; i++) {
    if (i && fr[i].t <= fr[i - 1].t) { notes.push('timestamps_not_increasing'); bad = true; break; }
    if (!fr[i].p || fr[i].p.length !== 10 || fr[i].p.some((x) => !x || !Number.isFinite(x[0]) || !Number.isFinite(x[1]) || !Number.isFinite(x[3]))) { notes.push(`frame_${i}_participants_incomplete`); bad = true; break; }
    if (fr[i].t >= 300_000 && fr[i].p.some((x) => !(x![0] > 0) || !(x![1] > 0))) { notes.push('gold_or_xp_zero_after_5min'); bad = true; break; }
    if (i) for (let p = 0; p < 10; p++) { const a = fr[i - 1].p[p]!, b = fr[i].p[p]!; if (b[0] < a[0] || b[1] < a[1]) { notes.push('non_monotonic_gold_or_xp'); bad = true; i = fr.length; break; } }
  }
  if (!tl.hasEvents) { notes.push('events_missing'); bad = true; }
  const cmp = (name: 'kills' | 'deaths' | 'assists') => { const a = tl[name]; if (!a) { notes.push(`${name}_unavailable`); bad = true; return; } parts.forEach((p) => { if (a[p.pid - 1] !== p[name]) { notes.push(`${name}_events_differ_from_final_pid${p.pid}`); bad = true; } }); };
  if (tl.hasEvents) { cmp('kills'); cmp('deaths'); cmp('assists'); if (!tl.purchases || tl.purchases.some((n) => !(n > 0))) { notes.push('purchases_missing_for_some_participant'); bad = true; } }
  // AFK por posición: ≥ 5 frames consecutivos con la misma posición exacta (y sin ser el minuto 0) = sin movimiento
  for (let p = 0; p < 10; p++) { let run = 1, mx = 1; for (let i = 3; i < fr.length; i++) { const a = fr[i - 1].p[p], b = fr[i].p[p]; if (a && b && a[6] !== undefined && a[6] === b[6] && a[7] === b[7]) { run++; mx = Math.max(mx, run); } else run = 1; } if (mx >= 5) inactive.push(p + 1); }
  for (let p = 0; p < 10; p++) { let run = 0, mx = 0; for (let i = 3; i < fr.length; i++) { const a = fr[i - 1].p[p], b = fr[i].p[p]; if (a && b && a[1] === b[1] && a[3] === b[3]) { run++; mx = Math.max(mx, run); } else run = 0; } if (mx >= 4 && !inactive.includes(p + 1)) inactive.push(p + 1); }
  return { spec: bad ? 'PARTIAL' : 'S2_FULL', notes: [...new Set(notes)], recoverable: bad, legitimatelyShortForMarks: !truncated && expectFrames < 15, inactive: [...new Set(inactive)] };
}

// ---------------- partida ----------------
export function assessMatch(m: QMatch, parts: QPart[], bans: QBan[], tl: QTimeline | null): Quality {
  const why: string[] = []; const add = (s: string) => { if (!why.includes(s)) why.push(s); };
  if (m.queueId !== SOLO_QUEUE) add('queue_not_solo');
  if (!m.patch) add('patch_missing');
  if (!(m.durationSec > 0) || m.durationSec >= 7200) add('duration_impossible');
  if (m.winTeam !== 100 && m.winTeam !== 200) add('winner_missing');
  if (parts.length !== 10) add('participants_count');
  // remake: SOLO con el flag de early surrender y una duración compatible con la ventana de remake (< 5 min). Si el flag existe en una partida larga
  // la causa NO está demostrada (no es remake): se excluye igualmente por prudencia pero con otra etiqueta. Una partida corta sin flag es sospechosa, no remake ni AFK.
  const notes: string[] = [];
  const flagged = m.earlySurrender || parts.some((p) => p.teamEarlySurrendered === true);
  if (flagged) add(m.durationSec < 300 ? 'remake_confirmed' : 'early_surrender_long_game_unexplained');
  else if (m.durationSec < 900) { add('short_game_suspicious'); notes.push(`surrender_flag=${m.surrender === true ? 'true' : m.surrender === false ? 'false' : 'unknown'}`); }
  // roles / integridad
  for (const t of [100, 200]) { const tp = parts.filter((p) => p.teamId === t); const roles = tp.map((p) => p.role); if (tp.length !== 5 || roles.some((r) => !r) || new Set(roles).size !== 5) add('roles_ambiguous'); }
  if (parts.some((p) => p.individualPosition === 'Invalid')) add('roles_ambiguous');
  const champs = parts.map((p) => p.championId);
  if (champs.some((c) => !(c > 0))) add('invalid_champion'); else if (new Set(champs).size !== champs.length) add('duplicate_champion');
  if (parts.some((p) => p.kills < 0 || p.deaths < 0 || p.assists < 0 || p.cs < 0)) add('negative_values');
  const wt = [...new Set(parts.filter((p) => p.win).map((p) => p.teamId))];
  if (parts.length === 10 && (wt.length !== 1 || (m.winTeam && wt[0] !== m.winTeam))) add('winner_inconsistent');
  // abandono (evidencia: tiempo jugado muy inferior a la partida). Margen de 60 s por granularidad/derrota anticipada
  const left = parts.filter((p) => typeof p.timePlayed === 'number' && p.timePlayed > 0 && p.timePlayed < m.durationSec - 60);
  if (left.length) add('afk_timePlayed_below_duration');
  if (parts.some((p) => p.timePlayed === 0)) add('afk_never_played');
  // timeline
  const ta = assessTimeline(tl, m, parts);
  if (ta.inactive.length && ta.spec !== 'NONE') add('afk_timeline_inactivity');
  const bn = assessBans(m, parts, bans);
  const integrity = why.length > 0;
  const spec: TimelineSpec = ta.spec;
  const hard = why.filter((r) => !r.startsWith('timeline_'));
  if (!hard.length && spec === 'NONE') add('timeline_missing');
  if (!hard.length && spec === 'PARTIAL') add('timeline_partial');
  if (!hard.length && spec === 'S1_SNAPSHOT') add('timeline_snapshot_only'); // compacto: conservado como referencia, nunca como válido
  const valid = !hard.length && spec === 'S2_FULL';
  const status: QualityStatus = hard.length ? 'EXCLUDED' : spec === 'S2_FULL' ? 'VALID_FULL' : spec === 'S1_SNAPSHOT' ? 'REFERENCE_SNAPSHOT' : spec === 'NONE' ? 'REFERENCE_NO_TIMELINE' : 'REFERENCE_PARTIAL_TIMELINE';
  void integrity;
  return { matchId: m.matchId, patch: m.patch, durationSec: m.durationSec, validationVersion: VALIDATION_VERSION, timelineSpecVersion: TIMELINE_SPEC_VERSION,
    isCompetitiveValid: valid, qualityStatus: status, exclusionReasons: why, exclusionCategories: [...new Set(why.map((r) => CATEGORY[r] ?? 'OTHER_INTEGRITY'))], exclusionNotes: notes,
    timelineCompleteness: spec, timelineNotes: ta.notes, timelineRecoverable: ta.recoverable, bansStatus: bn.status, bansSlots: bn.slots, bansReal: bn.real, bansNotes: bn.notes,
    tier: valid ? 'A_VALID' : hard.length ? 'X_EXCLUDED' : 'B_REFERENCE' };
}
